import { schemaOnce, limited, err, json, rand, esc } from './core.js';
import { clean, DEX_MAX, ROLES } from './dex.js';
import { brainOf, configOf, modelOf } from './dexcreative.js';
import { bounded } from './dexassets.js';
import { dexSettings } from './ai.js';
import { TOOL_NAMES, TOOLSET } from './dextools.js';

const sql = ['CREATE TABLE IF NOT EXISTS dex_teams(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL,title TEXT NOT NULL,snapshot TEXT NOT NULL,copies INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS dex_teams_owner ON dex_teams(user_id,created_at)'];
const ensureTeams = env => schemaOnce(env, 'dexteams', sql.join(';'), () => env.DB.batch(sql.map(s => env.DB.prepare(s))));
const gone = 'This team link is no longer shared';
const link = token => '/dex/team/' + token;
const lookup = (db, token) => db.prepare('SELECT title,snapshot FROM dex_teams WHERE token=?').bind(token).first();

// ข้อความที่ผู้ใช้พิมพ์เองอาจมีเป้าหมายหรือข้อมูลลับปนอยู่ด้วย
function scrub(s, targets, max) {
  if (typeof s !== 'string') return '';
  s = s.replace(/\bfolder\s*=\s*"(?:\\.|[^"\\])*"/gi, '[removed]')
    .replace(/\b(?:site[_ -]?id|project[_ -]?id|site #)\W*\d+/gi, '[removed]')
    .replace(/(?:api[_ -]?key|authorization|password|secret|token|bearer)\b["']?\s*[:=]?\s*["']?(?:(?:bearer|basic)\s+)?\S+|\b(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|AIza|eyJ)\S+|[\w-]{32,}/gi, '[removed]')
    .replace(/\S+/g, word => /@|https?:\/\//i.test(word) ? '[removed]' : word);
  for (const pattern of targets) s = s.replace(pattern, '[removed]');
  return s.trim().slice(0, max);
}
const level = v => ['minimal','low','medium','high','xhigh','max','on'].includes(v) ? v : null;
function snapshot(row, targets) {
  const c = configOf(row), text = (k, n) => scrub(c[k], targets, n);
  // ระบุเฉพาะค่าที่พกไปได้ ไม่ส่ง extra_json หรือ binding ทั้งก้อน
  const v = clean({ name: text('name', 36) || 'Dex', goal: text('goal', 300) || 'Help the team', glyph: c.glyph, color: c.color,
    role: Object.hasOwn(ROLES, c.role) ? c.role : 'custom', model: c.model, alone: c.alone, hour: c.hour, every: c.every, budget: c.budget, kind: 'apps' });
  const kind = ['url','github','watch'].includes(c.kind) ? c.kind : 'apps', h = c.check;
  let check = null;
  if (kind === 'watch' && h?.type === 'release') check = { type: 'release', mode: h.mode === 'tag' ? 'tag' : 'release', prerelease: !!h.prerelease };
  if (kind === 'watch' && ['text','price'].includes(h?.type)) {
    check = { type: h.type, selector: /^[.#]?[a-z_][\w-]{0,99}$/i.test(h.selector) && scrub(h.selector, targets, 101) === h.selector ? h.selector : 'body' };
    if (h.type === 'price') Object.assign(check, { currency: /^[A-Z]{3}$/.test(h.currency) ? h.currency : 'USD', direction: ['up','down'].includes(h.direction) ? h.direction : 'either', percent: h.percent > 0 && h.percent <= 100 ? +h.percent : 1 });
  }
  let language = text('language', 64) || 'auto';
  try { Intl.getCanonicalLocales(language); } catch { language = 'auto'; }
  const rules = c.rules.filter(r => !r.server && !r.channel && !r.binding && ['ask','deny'].includes(r.effect) && typeof r.tool === 'string' && /^[\w.*-]{1,120}$/.test(r.tool) && scrub(r.tool, targets, 120) === r.tool).map(r => ({ effect: r.effect, tool: r.tool }));
  return { name: v.name, goal: v.goal, role: v.role, glyph: v.glyph, color: v.color, kind, watch: '', alone: v.alone, budget: v.budget, model: v.model, hour: v.hour, every: v.every,
    extra: { custom: text('custom', 8000), personality: text('personality', 500), tone: text('tone', 80), language,
      format: ['markdown','json'].includes(c.format) ? c.format : 'text', temperature: Number.isFinite(c.temperature) ? c.temperature : null,
      effort: level(c.effort), subEffort: level(c.subEffort), subagents: Number.isInteger(c.subagents) && c.subagents >= 0 && c.subagents <= 4 ? c.subagents : 4,
      tools: c.tools.filter(k => k === 'search' || (!['ask_advisor', 'second_check'].includes(k) && TOOL_NAMES.includes(k))), toolset: TOOLSET, rules, scheduled: !!c.scheduled, memoryEnabled: !!c.memoryEnabled, check } };
}

export async function teamApi(req, env, uid, path, allowed) {
  const db = env.DB, m = path.match(/^\/api\/dex\/teams\/([a-f0-9]{48})(\/copy)?$/), method = req.method;
  await ensureTeams(env);
  // เจ้าของยังยกเลิกลิงก์ได้หลังแพลนหมด
  if (path === '/api/dex/teams' && method === 'GET') return json({ links: (await db.prepare('SELECT token,title,copies FROM dex_teams WHERE user_id=? ORDER BY created_at DESC').bind(uid).all()).results });
  if (m && !m[2] && method === 'DELETE') return await db.prepare('DELETE FROM dex_teams WHERE token=? AND user_id=? RETURNING token').bind(m[1], uid).first() ? json({ ok: true }) : err(gone, 404);
  if (!allowed) return err('OpenDex is unavailable on this account.', 403);
  if (method !== 'POST') return err(gone, 404);
  if (m?.[2]) return copyTeam(env, uid, m[1]);
  if (path !== '/api/dex/teams') return err(gone, 404);
  const b = await bounded(req, 4096).then(async blob => JSON.parse(await blob.text())).catch(() => null), ids = b?.ids;
  if (b?.title != null && typeof b.title !== 'string') return err('Enter a team title.');
  if (!Array.isArray(ids) || !ids.length || ids.length > DEX_MAX || !ids.every(Number.isSafeInteger)) return err('Select at least one Dex.');
  const rows = (await db.prepare(`SELECT * FROM dexes WHERE user_id=? AND id IN (${ids.map(() => '?')}) ORDER BY id`).bind(uid, ...ids).all()).results;
  if (rows.length !== ids.length) return err('Check your selection.', 404);
  for (const d of rows) d.model = await brainOf(env, d.model);
  const targets = rows.flatMap(d => {
    if (!d.watch) return [];
    if (/^https?:\/\//i.test(d.watch) && URL.canParse(d.watch)) return [new URL(d.watch).hostname];
    return [d.watch];
  }).map(t => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'));
  const title = scrub(b.title, targets, 80) || 'OpenDex team', token = rand(24);
  const data = JSON.stringify(rows.map(d => snapshot(d, targets)));
  const saved = await db.prepare('INSERT INTO dex_teams(token,user_id,title,snapshot,created_at) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM dex_teams WHERE user_id=?)<20 RETURNING token').bind(token, uid, title, data, Date.now(), uid).first();
  return saved ? json({ token, url: link(token) }) : err('Stop sharing a link first. You can have up to 20.', 403);
}

async function copyTeam(env, uid, token) {
  const db = env.DB;
  if (await limited(env, 'dexcopy:' + uid, 10, 3600e3)) return err('Too many copies. Try again later.', 429);
  const row = await lookup(db, token);
  if (!row) return err(gone, 404);
  const team = JSON.parse(row.snapshot), fallbacks = [], models = new Map();
  const allowedModel = id => {
    if (!models.has(id)) models.set(id, modelOf(env, uid, id).catch(e => { if (e.studio?.field === 'model') return null; throw e; }));
    return models.get(id);
  };
  let fallback;
  for (const d of team) {
    let model = await allowedModel(d.model);
    if (!model) {
      if (!fallback) {
        const def = (await db.prepare('SELECT model FROM dex_workspace WHERE user_id=?').bind(uid).first())?.model || 'auto';
        fallback = await allowedModel(def) ? def : 'auto';
      }
      d.model = fallback;
      model = await allowedModel(d.model);
      fallbacks.push({ name: d.name, model: model.name || 'Auto' });
    }
    for (const key of ['effort','subEffort']) d.extra[key] = dexSettings(model, { effort: d.extra[key] }).effort;
  }
  // ตรวจเพดานและสถานะลิงก์ในคำสั่งเดียว เพิ่มทั้งทีมพร้อมกันและเริ่มแบบหยุดพัก
  const fields = 'name goal role glyph color kind watch alone budget model hour every'.split(' ');
  const [insert] = await db.batch([
    db.prepare(`INSERT INTO dexes(user_id,created_at,active,${fields},extra_json)
      SELECT ?,?,0,${fields.map(k => "json_extract(value,'$." + k + "')")},json_extract(value,'$.extra') FROM json_each(?)
      WHERE EXISTS(SELECT 1 FROM dex_teams WHERE token=?) AND (SELECT count(*) FROM dexes WHERE user_id=?)<=? RETURNING id`)
      .bind(uid, Date.now(), JSON.stringify(team), token, uid, DEX_MAX - team.length),
    db.prepare('UPDATE dex_teams SET copies=copies+1 WHERE token=? AND changes()=?').bind(token, team.length)
  ]);
  if (!insert.results.length) return await lookup(db, token) ? err(`Make room for ${team.length} Dexes. Your limit is ${DEX_MAX}.`, 403) : err(gone, 404);
  return json({ ids: insert.results.map(d => d.id), fallbacks });
}

export async function teamPage(env, token) {
  await ensureTeams(env);
  const row = /^[a-f0-9]{48}$/.test(token) && await lookup(env.DB, token), title = esc(row ? row.title : gone);
  let body = '<p>Ask the owner for a new link.</p><a href="/dex">Open OpenDex</a>';
  if (row) {
    const team = JSON.parse(row.snapshot), ids = team.map(d => +d.model || 0);
    const models = (await env.DB.prepare(`SELECT id,CASE WHEN provider IN ('image','embedding') THEN 'Auto' ELSE name END name FROM models WHERE id IN (${ids.map(() => '?')})`).bind(...ids).all()).results;
    body = team.map(d => `<article class="card"><div class="row"><span class="mark" data-face="${esc(d.glyph)}" data-tone="${esc(d.color)}"></span><b>${esc(d.name)}</b></div>
      <p>${esc(d.goal)}</p><small>${esc(models.find(m => m.id === +d.model)?.name || (d.model === 'auto' ? 'Auto' : 'Unavailable model'))} · Effort ${esc(d.extra.effort || 'default')} · Helpers ${d.extra.subagents}</small></article>`).join('')
      + '<p>Copies start paused. Review their instructions and add your own watch targets before resuming.</p><button class="primary">Copy this team</button><p role="alert"></p>';
  }
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="same-origin"><title>${title} · OpenDex</title>
    <body><main class="preview"><strong>Kyber · OpenDex</strong><h1>${title}</h1>${body}</main><script src="/dots.js"></script><script src="/dex.js"></script></body></html>`,
  { status: row ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
