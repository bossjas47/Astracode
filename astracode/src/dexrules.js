import { secretGate } from './dexvault.js';
import { err, json, planOf, schemaOnce } from './core.js';
import { bounded, digest, fail } from './dexassets.js';
import { ensureCreative, read } from './dexcreative.js';
import { dexAllowed, stepUpdate } from './dex.js';
import { connectorFetch } from './dexconn.js';
import { ensureApprovals, askApproval, connCall, connToken, connTools } from './connectors.js';
import { GOOGLE_URL, GOOGLE_TOOLS } from './google.js';
import { OWN_URL } from './mytools.js';
import { FOLLOW, READS, toolOff } from './dextools.js';
import { LOG_MORE, squeezeOut } from './logs.js';
import { shieldApp } from './shield.js';

const RULES_SQL = [`CREATE TABLE IF NOT EXISTS dex_decisions(id INTEGER PRIMARY KEY,user_id INTEGER,dex_id INTEGER,
      exec_id TEXT,call_id TEXT,step_id INTEGER,approval_id INTEGER UNIQUE,card_id INTEGER,kind TEXT,operation TEXT,target TEXT,
      resource_rev TEXT,args_hash TEXT,rule_id TEXT,rule_rev INTEGER,effect TEXT,reason TEXT,status TEXT,at INTEGER,
      UNIQUE(exec_id,call_id))`,
  'CREATE INDEX IF NOT EXISTS decisions_owner ON dex_decisions(user_id,dex_id,id)',
  'CREATE INDEX IF NOT EXISTS decisions_due ON dex_decisions(status,at)',
  'CREATE TABLE IF NOT EXISTS dex_notes(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER,dex_id INTEGER,text TEXT,source TEXT,card_id INTEGER,rev INTEGER,at INTEGER)',
  'CREATE INDEX IF NOT EXISTS notes_owner ON dex_notes(user_id,dex_id,id)'];
export function ensureRules(env) {
  return ensureCreative(env).then(() => schemaOnce(env, 'dexrules', RULES_SQL.join(';'), () => env.DB.batch(RULES_SQL.map(s => env.DB.prepare(s)))));
}

const hash = value => digest(new TextEncoder().encode(JSON.stringify(value)));
const object = x => !!x && typeof x === 'object' && !Array.isArray(x);
function valid(v, s, depth = 0) {
  if (!s || depth > 16 || (s.enum && !s.enum.includes(v))) return false;
  if (object(v)) {
    const props = s.properties || {};
    return (!s.type || s.type === 'object') && (s.required || []).every(k => Object.hasOwn(v, k)) &&
      Object.keys(v).every(k => Object.hasOwn(props, k) && valid(v[k], props[k], depth + 1));
  }
  if (Array.isArray(v)) return s.type === 'array' && v.every(x => valid(x, s.items, depth + 1));
  if (typeof v === 'number') return Number.isFinite(v) && (s.type === 'number' || (s.type === 'integer' && Number.isInteger(v))) &&
    !(v < s.minimum || v > s.maximum);
  return v !== null && typeof v === s.type && !(v.length < s.minLength || v.length > s.maxLength);
}

// Only the fixed Slack adapter can attest to a private destination.
const slack = sv => sv.connector === 'slack' && sv.url === 'https://mcp.slack.com/mcp';
async function destination(env, sv, channel) {
  if (!slack(sv) || !/^([CG][A-Z0-9]+|#[a-z0-9_-]+)$/.test(channel)) return null;
  const token = await connToken(env, sv);
  if (!token) return null;
  async function query(method, params = {}) {
    const res = await fetch('https://slack.com/api/' + method + '?' + new URLSearchParams(params), {
      headers: { Authorization: 'Bearer ' + token }, redirect: 'manual', signal: AbortSignal.timeout(5000)
    });
    if (!res.ok || +res.headers.get('content-length') > 400000) return null;
    const data = await new Response(await bounded(res, 400000)).json();
    return data.ok ? data : null;
  }
  const account = await query('auth.test');
  if (!account?.team_id || !account.user_id) return null;
  const c = channel.startsWith('#')
    ? (await query('conversations.list', { types: 'private_channel,public_channel', limit: 200 }))?.channels?.find(x => x.name === channel.slice(1))
    : (await query('conversations.info', { channel }))?.channel;
  if (!c?.id || (!channel.startsWith('#') && c.id !== channel) || c.is_archived) return null;
  return { channel: c.id, private: c.is_private === true && c.is_shared === false,
    binding: await hash([sv.id, sv.url, sv.tools_json, account.team_id, account.user_id, c.id]) };
}

export async function bindRules(env, uid, rules) {
  const ids = new Set();
  for (const r of rules) {
    if ((r.server !== undefined && r.server < 1) || (r.id && ids.has(r.id)) || (r.operation && r.tool) || (r.channel && (!r.server || !r.tool))) fail('rules');
    ids.add(r.id);
    if (r.effect === 'allow' && (!r.id || !r.channel || r.tool !== 'post_message')) fail('rules');
    if (!r.channel) { if (r.binding) fail('rules'); continue; }
    const sv = await env.DB.prepare('SELECT * FROM mcp_servers WHERE user_id=? AND id=? AND enabled=1').bind(uid, r.server).first();
    const tool = sv && JSON.parse(sv.tools_json).find(t => t.name === r.tool);
    if (!tool) fail('rules', 404);
    if (r.effect !== 'allow' && !r.channel.startsWith('#')) continue;
    const dest = await destination(env, sv, r.channel).catch(() => null);
    if (!dest || (r.effect === 'allow' && !dest.private) || (r.binding && dest.binding !== r.binding)) fail('channel', 409);
    if (r.effect === 'allow' && !valid({ channel: dest.channel, text: 'Sample' }, tool.inputSchema)) fail('rules');
    r.channel = dest.channel;
    r.binding = dest.binding;
  }
}

export function decide(ctx, meta, args) {
  const result = (effect, reason, rule) => ({ effect, ruleId: rule?.id || null, reason });
  if (!meta || meta.denied || meta.permission === 'deny' || !object(args) || (meta.schema && !valid(args, meta.schema)) ||
      JSON.stringify(args).length > 20000) return result('deny', 'Unavailable tool or invalid arguments');
  const operation = meta.operation || meta.name;
  const matches = r => (!r.server || r.server === meta.server) && (!r.channel || r.channel === args.channel) &&
    ([operation, '*', ...(operation === 'web_search' ? ['search'] : operation === 'try_page' ? ['use_page', 'see_page'] : FOLLOW[operation] ? [FOLLOW[operation]] : [])].includes(r.operation || r.tool) ||
      (r.operation === 'publish' && meta.public !== false && r.effect === 'deny'));
  const rules = [ctx.rules, ctx.workspaceRules].flatMap(rs => (rs || []).filter(matches).sort((a,b) => String(a.id).localeCompare(String(b.id))));
  const deny = rules.find(r => r.effect === 'deny');
  if (deny) return result('deny', 'Denied by policy', deny);
  if (['computer','publish'].includes(operation) || meta.permission === 'ask' || meta.public === true) return result('ask', 'Manual approval required');
  const ask = rules.find(r => r.effect === 'ask');
  if (ask) return result('ask', 'Review requested', ask);
  const allow = rules.find(r => r.effect === 'allow' && r.server === meta.server && r.tool === operation && r.channel === args.channel && r.binding && r.binding === meta.binding);
  if (allow && meta.verified && meta.public === false && operation === 'post_message' && typeof args.text === 'string' &&
      Object.keys(args).every(k => ['text','channel'].includes(k))) return result('allow', 'Verified private channel', allow);
  if (meta.kind === 'native' && ['plan','handoff','generate_image','edit_preview','use_page','try_page','try_api','try_sql','try_migration','api_docs','ask_advisor','save_memory','run_steps','start_helper'].includes(operation)) return result('allow', 'Built-in action');
  return meta.read === true ? result('allow', 'Verified read') : result('ask', 'Unverified effect');
}

async function policy(env, ctx) {
  const d = await env.DB.prepare(`SELECT d.*,w.rules_json,w.rev workspace_rev FROM dexes d LEFT JOIN dex_workspace w ON w.user_id=d.user_id
    WHERE d.user_id=? AND d.id=?`).bind(ctx.uid, ctx.dexId).first();
  if (!d) return { denied: true };
  const cfg = JSON.parse(d.extra_json || '{}');
  const stopped = ctx.step && !await env.DB.prepare(`SELECT 1 FROM dex_items i JOIN dex_jobs j ON j.id=i.job_id AND j.user_id=i.user_id
    WHERE i.user_id=? AND i.dex_id=? AND i.id=? AND j.status='running' AND i.status IN ('working','waiting')`).bind(ctx.uid, ctx.dexId, ctx.step).first();
  return { rules: cfg.rules || [], workspaceRules: JSON.parse(d.rules_json || '[]'), rev: d.rev, workspaceRev: d.workspace_rev || 0,
    connectors: cfg.connectors, off: name => toolOff(cfg, name), denied: !d.active || stopped || (ctx.rev != null && ctx.rev !== d.rev) };
}

/** เครื่องมือของแอปที่เรารู้แน่ว่าอ่านอย่างเดียว: ทำได้เลยโดยไม่ถาม · เครื่องมือของฉันแบบอ่าน: กล่องปิดส่งได้แค่ GET ไปโดเมนที่ผู้ใช้กดยอมแล้ว */
export const sureRead = (sv, name) => (sv.url === GOOGLE_URL && ['drive_read','drive_search','sheets_read','calendar_list','gmail_search','gmail_read'].includes(name)) ||
  (sv.url === OWN_URL && JSON.parse(sv.tools_json || '[]').some(t => t.name === name && t.ro === true));
async function inspect(env, ctx, server, name, args) {
  const p = await policy(env, ctx);
  const { map } = await connTools(env, ctx.uid, { ids: p.connectors?.map(s => s.id), strict: true, selected: p.connectors });
  const live = [...map.values()].find(m => m.sv.id === server && m.name === name && m.sv.user_id === ctx.uid);
  if (!live || p.denied) return { p, meta: { denied: true, operation: name } };
  const { sv, schema, permission } = live;
  const google = sv.url === GOOGLE_URL && GOOGLE_TOOLS.find(t => t.name === name);
  const read = sureRead(sv, name);
  const exactPost = name === 'post_message' && typeof args?.channel === 'string' && /^[CG][A-Z0-9]+$/.test(args.channel) &&
    typeof args.text === 'string' && Object.keys(args).every(k => ['text','channel'].includes(k));
  const dest = exactPost && JSON.stringify(args).length <= 20000 && valid(args, schema)
    ? await destination(env, sv, args.channel).catch(() => null) : null;
  const resource = await hash([sv.id, sv.created_at, sv.url, sv.connector, sv.token_enc, sv.oauth_enc, schema, permission, dest]);
  return { p, live, resource, meta: { operation: name, server, permission, schema: google?.inputSchema || schema || {},
    read, public: read ? false : dest ? !dest.private : undefined, verified: !!dest, binding: dest?.binding } };
}

export async function recordDecision(env, ctx, p, meta, args, resource, approval = null) {
  await ensureRules(env);
  const choice = decide(p, { ...meta, denied: p.denied || meta.denied }, args);
  const { effect, ruleId, reason } = choice;
  const rev = ruleId && !p.rules?.some(r => r.id === ruleId && r.effect === effect) ? p.workspaceRev : p.rev;
  const target = meta.binding ? '•••' + args.channel.slice(-2) : meta.server ? 'Connector ' + meta.server : '•••';
  const stmt = env.DB.prepare(`INSERT INTO dex_decisions(user_id,dex_id,exec_id,call_id,step_id,approval_id,kind,operation,
    target,resource_rev,args_hash,rule_id,rule_rev,effect,reason,status,at) VALUES(?,?,?,?,?,${approval && effect === 'ask' ? 'last_insert_rowid()' : 'NULL'},?,?,?,?,?,?,?,?,?,?,?) RETURNING id,approval_id`)
    .bind(ctx.uid, ctx.dexId, ctx.execId, ctx.callId, ctx.step || null, meta.kind || 'connector', meta.operation, target, resource || null,
      await hash(args), ruleId, rev ?? null, effect, reason, effect === 'ask' ? 'pending' : effect === 'allow' ? 'running' : 'denied', Date.now());
  const row = approval && effect === 'ask' ? (await env.DB.batch([await approval(), stmt]))[1].results[0] : await stmt.first();
  return { ...choice, ...row };
}

export async function dispatchConnector(env, ctx, cid, original, raw) {
  let args = null;
  try { args = JSON.parse(raw); } catch { /* denied below */ }
  const { p, meta, live, resource } = await inspect(env, ctx, original.sv.id, original.name, args);
  if (live && (original.sv.url !== live.sv.url || original.sv.tools_json !== live.sv.tools_json)) meta.denied = true;
  if (original.doubt) meta.permission = 'ask'; // อ่านข้อความที่สั่ง AI มา หรือส่งไปที่อยู่ที่คนนอกเขียน: กฎที่อนุญาตไว้ล่วงหน้าใช้ไม่ได้ ต้องให้คนกด (shield.js)
  const r = await recordDecision(env, ctx, p, meta, args, resource, () => askApproval(env, ctx.uid, cid, live, args, true));
  if (r.effect !== 'allow') return r;
  let result, status = 'done';
  try { result = squeezeOut(String(await connCall(env, live.sv, live.name, args, false, connectorFetch(env))), /log/i.test(live.name) ? 2 : 1, { more: LOG_MORE }).slice(0, 20000); }
  catch (e) { status = 'failed'; result = live.sv.url === OWN_URL ? 'Error: ' + String(e.message).slice(0, 500) : 'Connector failed'; } // เครื่องมือของลูกค้าเอง: โมเดลต้องรู้ว่าค่าไหนผิดจึงแก้ได้
  await env.DB.batch([
    env.DB.prepare('UPDATE dex_decisions SET status=? WHERE user_id=? AND id=?').bind(status, ctx.uid, r.id),
    ...(ctx.quiet ? [] : [env.DB.prepare("INSERT INTO dex_msgs(user_id,dex_id,who,kind,body,data,created_at) VALUES(?,?,?,'note',?,?,?)")
      .bind(ctx.uid, ctx.thread || ctx.dexId, ctx.dexId, live.name + ' · ' + status + (r.ruleId ? ' · ' + r.ruleId : ''), JSON.stringify({ decisionId: r.id, ruleId: r.ruleId }), Date.now())]) // quiet = เรียกจากใน run_steps: นับเป็นขั้นเดียว ไม่ขึ้นบรรทัดในเธรดทีละครั้ง
  ]);
  return { ...r, result, status };
}

export async function pendingCalls(env, ctx) {
  await ensureRules(env);
  await ensureApprovals(env);
  return (await env.DB.prepare(`SELECT a.id,a.server||' · '||a.tool label FROM dex_decisions d JOIN tool_approvals a
    ON a.id=d.approval_id AND a.user_id=d.user_id WHERE d.user_id=? AND d.dex_id=? AND d.exec_id=? AND d.status='pending'`)
    .bind(ctx.uid, ctx.dexId, ctx.execId).all()).results;
}

async function finish(env, row, status, result = '') {
  const { user_id: uid, approval_id: aid } = row;
  const report = status === 'denied' ? 'The user did not approve "' + row.title + '".' :
    'Decided in chat: ' + status + '.' + (result ? ' ' + result.slice(0,600) : '');
  await env.DB.batch([
    env.DB.prepare('UPDATE tool_approvals SET status=?,result=? WHERE user_id=? AND id=?').bind(status, result, uid, aid),
    env.DB.prepare('UPDATE dex_decisions SET status=? WHERE user_id=? AND id=?').bind(status, uid, row.id),
    env.DB.prepare("UPDATE dex_items SET status=?,report=?,done_at=? WHERE user_id=? AND dex_id=? AND approval_id=? AND status='new'")
      .bind(status === 'failed' ? 'failed' : 'done', report, Date.now(), uid, row.dex_id, aid)
  ]);
  await stepUpdate(env, row.step_id, uid, status === 'done', report);
}

export async function settleApproval(env, u, a, decision) {
  const db = env.DB;
  if (!await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='dex_items'").first()) return null;
  await ensureRules(env);
  const row = await db.prepare(`SELECT d.*,i.title,i.status card_status FROM dex_decisions d LEFT JOIN dex_items i
    ON i.user_id=d.user_id AND i.dex_id=d.dex_id AND i.id=d.card_id AND i.approval_id=d.approval_id WHERE d.user_id=? AND d.approval_id=?`).bind(u.id, a.id).first();
  if (!row) {
    // Pre-migration cards have no immutable policy binding. They can only be discarded.
    if (!['deny','view'].includes(decision) && await db.prepare('SELECT 1 FROM dex_items WHERE user_id=? AND approval_id=?').bind(u.id,a.id).first()) return err('Request needs renewal',409);
    return null;
  }
  if (!await dexAllowed(env, u, await planOf(env, u))) return err('Approval unavailable', 403);
  if (decision === 'view') return null;
  if (!['once','deny'].includes(decision)) return err('Approval unavailable', 403);
  if (row.status !== 'pending' || row.card_status !== 'new') return err('Unavailable', 409);
  let status = 'denied', result = '', live, args;
  if (Date.now() - Math.min(row.at, a.created_at) >= 864e5) status = 'expired';
  else if (decision === 'once') {
    args = JSON.parse(a.args_json);
    const check = await inspect(env, { uid: u.id, dexId: row.dex_id, step: row.step_id }, a.server_id, a.tool, args);
    if (check.resource !== row.resource_rev || a.tool !== row.operation || await hash(args) !== row.args_hash ||
        decide(check.p, check.meta, args).effect === 'deny') status = 'blocked';
    else { live = check.live; status = 'running'; }
  }
  const [claim] = await db.batch([
    db.prepare("UPDATE tool_approvals SET status=? WHERE user_id=? AND id=? AND status='pending' RETURNING id")
      .bind(status, u.id, a.id),
    db.prepare("UPDATE dex_decisions SET status=? WHERE user_id=? AND id=? AND changes()=1").bind(status, u.id, row.id)
  ]);
  if (!claim.results.length) return err('Already claimed', 409);
  if (live) {
    try { result = await shieldApp(env, String(await connCall(env, live.sv, a.tool, args, false, connectorFetch(env))).slice(0, 20000), { uid: u.id, name: a.server, door: 'dex', bare: true }); status = 'done'; }
    catch { status = 'failed'; result = 'Connector failed'; }
  }
  await finish(env, row, status, result);
  if (status === 'blocked' || status === 'expired') return err(status, status === 'expired' ? 410 : 409);
  return json({ id: a.id, status, result, settled: true });
}

export async function expireRules(env, now) {
  await ensureRules(env);
  const rows = (await env.DB.prepare("SELECT * FROM dex_decisions WHERE status='pending' AND at<=? AND kind IN ('connector','native') ORDER BY at LIMIT 50").bind(now - 864e5).all()).results;
  for (const r of rows) {
    if (r.kind === 'native') {
      const [claim, , run] = await env.DB.batch([
        env.DB.prepare("UPDATE dex_decisions SET status='expired' WHERE user_id=? AND id=? AND status='pending' RETURNING id").bind(r.user_id,r.id),
        env.DB.prepare("UPDATE dex_items SET status='done',report='Expired',done_at=? WHERE user_id=? AND dex_id=? AND id=? AND status='new' AND changes()=1").bind(now,r.user_id,r.dex_id,r.card_id),
        env.DB.prepare("UPDATE dex_runs SET status='denied',done_at=?,prompt=NULL,inp=NULL WHERE user_id=? AND dex_id=? AND item_id=? AND status='ask' AND changes()=1 RETURNING task_id").bind(now,r.user_id,r.dex_id,r.card_id)
      ]);
      if (claim.results.length) await stepUpdate(env,r.step_id || run.results[0]?.task_id,r.user_id,false,'Approval expired.'); // งานเดี่ยวไม่มีขั้น: ปิดตัวงานเอง ไม่งั้นค้าง "รอ" ตลอด
      continue;
    }
    const claimed = await env.DB.prepare("UPDATE tool_approvals SET status='expired' WHERE user_id=? AND id=? AND status='pending' RETURNING id")
      .bind(r.user_id, r.approval_id).first();
    if (claimed) await finish(env, r, 'expired');
    else await env.DB.prepare(`UPDATE dex_decisions SET status=COALESCE((SELECT status FROM tool_approvals WHERE user_id=? AND id=?),'expired')
      WHERE user_id=? AND id=? AND status='pending'`).bind(r.user_id,r.approval_id,r.user_id,r.id).run();
  }
}

export async function notes(env, uid, id) {
  await ensureRules(env);
  return (await env.DB.prepare('SELECT id,text,rev,source FROM dex_notes WHERE user_id=? AND dex_id=? ORDER BY id LIMIT 20').bind(uid,id).all()).results;
}

function suggestion(operation, approved) {
  return (approved ? 'I approved ' : 'I declined ') + operation.slice(0,120) + '.';
}

export async function rulesApi(req, env, uid, path) {
  const [, dex, section, note] = path.match(/^\/(\d+)\/(memory|decisions)(?:\/(\d+))?$/);
  const db = env.DB, id = +dex, method = req.method;
  const d = await db.prepare('SELECT extra_json FROM dexes WHERE user_id=? AND id=?').bind(uid,id).first();
  if (!d) fail('id',404);
  await ensureRules(env);
  if (section === 'decisions') {
    if (method !== 'GET' || note) fail('method',405);
    const items = (await db.prepare(`SELECT id,card_id cardId,operation,target,effect,reason,rule_id ruleId,rule_rev ruleRev,at,status result
      FROM dex_decisions WHERE user_id=? AND dex_id=? ORDER BY id DESC LIMIT 100`).bind(uid,id).all()).results;
    if (JSON.parse(d.extra_json).memoryEnabled) for (const item of items) {
      if (item.effect === 'ask' && ['done','denied'].includes(item.result)) item.suggestion = suggestion(item.operation, item.result === 'done');
    }
    return json({ items });
  }
  if (!note && method === 'GET') return json({ items: await notes(env, uid, id) });
  if (note ? !['PATCH','DELETE'].includes(method) : method !== 'POST') fail('method',405);
  const b = await read(req, method === 'DELETE' ? ['rev'] : note ? ['text','rev'] : ['text','rev','cardId']);
  let source = 'manual';
  if (b.cardId !== undefined) {
    if (!Number.isSafeInteger(b.cardId) || !JSON.parse(d.extra_json).memoryEnabled) fail('cardId');
    const choice = await db.prepare(`SELECT operation,status FROM dex_decisions WHERE user_id=? AND dex_id=? AND card_id=?
      AND effect='ask' AND status IN ('done','denied') ORDER BY id DESC LIMIT 1`).bind(uid,id,b.cardId).first();
    if (!choice) fail('cardId',404);
    const approved = choice.status === 'done';
    b.text ??= suggestion(choice.operation, approved);
    source = approved ? 'approval' : 'rejection';
  }
  if (note && (!Number.isSafeInteger(b.rev) || b.rev < 1)) fail('rev');
  if (!note && b.rev != null && b.rev !== 0) fail('rev',409);
  const text = typeof b.text === 'string' && b.text.trim();
  const blocked = secretGate(b.text); if (blocked) return blocked;
  if (method !== 'DELETE' && (!text || text.length > 240)) fail('text');
  const ret = ' RETURNING id,text,rev,source';
  const stmt = !note ? db.prepare(`INSERT INTO dex_notes(user_id,dex_id,text,source,card_id,rev,at) SELECT ?,?,?,?,?,1,?
    WHERE (SELECT count(*) FROM dex_notes WHERE user_id=? AND dex_id=?)<20 AND EXISTS(SELECT 1 FROM dexes WHERE user_id=? AND id=?)` + ret)
    .bind(uid,id,text,source,b.cardId ?? null,Date.now(),uid,id,uid,id)
    : db.prepare((method === 'DELETE' ? 'DELETE FROM dex_notes' : "UPDATE dex_notes SET text=?,source='manual',card_id=NULL,rev=rev+1,at=?") +
      ' WHERE user_id=? AND dex_id=? AND id=? AND rev=?' + ret).bind(...(method === 'DELETE' ? [] : [text,Date.now()]),uid,id,+note,b.rev);
  const [change] = await db.batch([stmt, db.prepare('UPDATE dexes SET chat_id=NULL WHERE user_id=? AND id=? AND changes()=1').bind(uid,id)]);
  if (!change.results.length) {
    if (note && !await db.prepare('SELECT 1 FROM dex_notes WHERE user_id=? AND dex_id=? AND id=?').bind(uid,id,+note).first()) fail('id',404);
    fail(note ? 'rev' : 'memory',409);
  }
  return json(change.results[0], note ? 200 : 201);
}

// Built-in tools without a resumable approval adapter fail closed on an ask.
export async function beginNative(env, ctx, operation, args, schema) {
  const p = await policy(env, ctx);
  const read = READS.has(operation), denied = !!p.off?.(operation);
  const r = await recordDecision(env, { ...ctx, callId: crypto.randomUUID() }, p,
    { kind: 'native', operation, public: false, read, schema, denied }, args);
  if (r.effect === 'ask') await completeNative(env, ctx, r, 'blocked');
  return r.effect === 'allow' ? r : null;
}

export async function completeNative(env, ctx, choice, status) {
  await env.DB.prepare('UPDATE dex_decisions SET status=? WHERE user_id=? AND dex_id=? AND id=?')
    .bind(status,ctx.uid,ctx.dexId,choice.id).run();
}

export async function runNative(env, ctx, operation, args, execute) {
  const choice = await beginNative(env, ctx, operation, args);
  if (!choice) return null;
  let result;
  try { result = await execute(); return result; }
  finally { await completeNative(env,ctx,choice,result && result.ok !== false ? 'done' : 'failed'); }
}

async function nativeResource(env, d, operation, args) {
  if (operation === 'computer') return hash([d.computer, d.watch, args]);
  const site = await env.DB.prepare('SELECT src,src_id,slug,preview,ver FROM sites WHERE user_id=? AND id=?').bind(d.user_id, args.site).first();
  if (!site) return null;
  const source = site.src === 'artifact'
    ? await env.DB.prepare('SELECT ver FROM artifacts WHERE user_id=? AND id=?').bind(d.user_id, site.src_id).first()
    : (await env.DB.prepare('SELECT f.path,f.content FROM project_files f JOIN projects p ON p.id=f.project_id WHERE p.user_id=? AND p.id=? ORDER BY f.path').bind(d.user_id, site.src_id).all()).results;
  return hash([site, source]);
}

export async function manualRequest(env, d, operation, args, step, createCard) {
  const ctx = { uid: d.user_id, dexId: d.id, rev: d.rev, step, execId: crypto.randomUUID(), callId: operation };
  const p = await policy(env, ctx);
  const meta = { operation, kind: 'native', public: operation === 'publish', denied: p.denied };
  const r = await recordDecision(env, ctx, p, meta, args, null);
  if (r.effect !== 'ask') return false;
  let card;
  try { card = await createCard(); }
  catch (e) { await completeNative(env,ctx,r,'failed'); throw e; }
  const resource = card && await nativeResource(env, d, operation, args);
  await env.DB.batch([
    env.DB.prepare("UPDATE dex_decisions SET status='superseded' WHERE user_id=? AND dex_id=? AND card_id=? AND status='pending'").bind(d.user_id,d.id,card || null),
    env.DB.prepare('UPDATE dex_decisions SET card_id=?,resource_rev=?,status=? WHERE user_id=? AND id=?')
      .bind(card || null,resource || null,resource ? 'pending' : 'failed',d.user_id,r.id)
  ]);
  return !!resource;
}

export async function claimManual(env, d, card, approve, run) {
  await ensureRules(env);
  const row = await env.DB.prepare("SELECT * FROM dex_decisions WHERE user_id=? AND dex_id=? AND card_id=? AND status='pending'")
    .bind(d.user_id,d.id,card.id).first();
  if (!row) return !approve && !await env.DB.prepare('SELECT 1 FROM dex_decisions WHERE user_id=? AND card_id=?').bind(d.user_id,card.id).first();
  const args = run ? { task: run.task, place: run.place, project: run.project_id } : { site: +card.key.split(':')[1] };
  if (approve) {
    const p = await policy(env, { uid: d.user_id, dexId: d.id, step: row.step_id });
    if (Date.now() - row.at >= 864e5 || p.denied || row.resource_rev !== await nativeResource(env, d, row.operation, args) ||
        decide(p, { operation: row.operation, public: !run }, args).effect !== 'ask') return false;
  }
  return env.DB.prepare("UPDATE dex_decisions SET status=? WHERE user_id=? AND id=? AND status='pending' RETURNING id")
    .bind(approve ? 'running' : 'denied', d.user_id, row.id).first();
}

export async function manualResult(env, uid, card, status) {
  await ensureRules(env);
  await env.DB.prepare("UPDATE dex_decisions SET status=? WHERE user_id=? AND card_id=? AND status='running'").bind(status,uid,card).run();
}
