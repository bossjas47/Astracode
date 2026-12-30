// งานหนึ่งงานบนบัญชีของลูกค้าเอง: เปิดโปรแกรมตัวจริงของค่ายนั้น ส่งคำสั่งทาง stdin อ่านเหตุการณ์ที่มันพิมพ์ แล้วแปลงเป็นรูปเดียวกับ Agent ของเรา (dexjobs.js ใช้ความคืบหน้า ข้อความสุดท้าย และปุ่มหยุดชุดเดิมได้)
// · สิ่งที่โปรแกรมขออนุญาต: ตัดสินด้วยกติกาเดียวกับ Agent ของเรา (ในโฟลเดอร์งาน = ทำได้ · คำสั่งอันตราย/นอกโฟลเดอร์ = ถามเจ้าของเครื่อง) · งานแบบไฟล์อย่างเดียวไม่มีคำสั่งและไม่ออกนอกโฟลเดอร์
// · คำสั่งของลูกค้าไม่อยู่ในบรรทัดคำสั่งเสมอ (Windows ตีความ % ! " และโปรแกรมอื่นในเครื่องเห็นได้)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { connect, open, lines, pick, hello } = require('./acp');
const { isDanger } = require('./tools');
const { lastCodex, codexLimits } = require('./accounts');

const HOURS = 3, QUIET = 45 * 60e3, FULL = /usage limit|rate.?limit|quota|limit (?:was |has been )?(?:reached|exceeded|hit)|hit your .{0,24}limit|resource.?exhausted|too many requests|insufficient (?:credit|balance|quota)|credit balance is too low|\b429\b/i, SIGNIN = /not (?:logged|signed) in|(?:please |need to |must )(?:log|sign) ?in|authentication (?:required|failed)|\b401\b|unauthorized|(?:refresh|access) token (?:is |has |was )?(?:expired|revoked|invalid)|login (?:has )?expired/i;
/** ที่อยู่จริงของโฟลเดอร์งาน (คลายชื่อย่อแบบ RUNNER~1, junction, symlink): กล่องทรายของ Codex เทียบที่อยู่ตรงตัว ถ้าไม่ตรงจะไม่ยอมรันคำสั่งเลย · โฟลเดอร์บนเครือข่ายใช้ชื่อเดิม เพราะ cmd.exe เปิดใน \\server\share ไม่ได้ */
const real = p => { const q = fs.realpathSync.native(p); return /^\\\\/.test(q) ? p : q; }, realDir = d => { const p = path.resolve(d); try { return real(p); } catch { return p; } };
/** ที่อยู่จริงของไฟล์ที่อาจยังไม่มี: คลายเฉพาะโฟลเดอร์ที่มีอยู่แล้ว · โปรแกรมเรียกไฟล์เดียวกันได้หลายชื่อ และลิงก์ในโฟลเดอร์งานอาจพาออกไปข้างนอก */
const realFile = f => { const p = path.resolve(f); for (let a = p, rest = []; ; rest.unshift(path.basename(a)), a = path.dirname(a)) { try { return path.join(real(a), ...rest); } catch { if (path.dirname(a) === a) return p; } } };
const inside = (root, p) => { const r = path.relative(realFile(root), realFile(path.resolve(root, String(p)))); return !r || (!r.startsWith('..') && !path.isAbsolute(r)); };
// ลบ/ย้ายไฟล์ด้วยชื่อที่อยู่ในสำเนาของงานเอง = แค่ทำงาน ไม่ต้องเรียกเจ้าของเครื่องมากด · มีพาธเต็ม ~ .. หรือตัวแปรอยู่ในคำสั่ง = ไม่รู้ว่าไปถึงไหน ถามเหมือนเดิม
const FILES_ONLY = /(?<![\w.\\/-])(rm|rmdir|rd|del|erase|move|mv|chmod|truncate)(?![\w.\\/-])|remove-item|move-item|rename-item|clear-content|clear-item/gi, REACH = /(?:^|[\s"'=(<>|;&])(?:\/(?!dev\/null\b)|~|[A-Za-z]:[\\/]|\\[\\\w]|\.\.(?:[\\/]|\s|$))|\$[\w{(]|%\w+%/;
const risky = (cmd, copy) => { const c = String(cmd || '').replace(/(?<![\w.\\/-])(del|erase|rd|rmdir)((?:\s+\/[sqfap]\b(?![\\/]))+)/gi, '$1'); return isDanger(c) && (!copy || REACH.test(c) || isDanger(c.replace(FILES_ONLY, 'x'))); };

/** x: { accounts, approve(agent, req) → bool, agents: Map, tmp, report(e) } */
function createCliRuns(x) {
  const runs = new Map(); let gate = null;
  /** ผลตัดสินคำขออนุญาตหนึ่งครั้ง → null = ให้ทำ · ข้อความ = ไม่ให้ พร้อมเหตุผลที่โมเดลอ่านแล้วไปต่อได้ */
  async function decide(r, q) {
    if (r.over || r.agent.ac.signal.aborted) return 'This job was stopped.';
    if (q.ask) return 'The user is not watching. Decide yourself, and say in the final reply what you assumed.';
    const out = !!q.path && !inside(r.cwd, q.path) && !(q.kind === 'read' && r.own.some(d => inside(d, path.resolve(r.cwd, String(q.path)))));
    if (r.tools === 'files') return q.kind === 'bash' ? 'This job works with files only: commands are not available.' : out ? 'Stay inside the job folder.' : null;
    r.asking++; try { return await x.approve(r.agent, { kind: q.kind, name: q.name, args: { command: q.command, path: q.path, url: q.url }, outside: out, danger: q.kind === 'bash' && risky(q.command, r.copy), cwd: r.cwd }) ? null : 'The user did not allow this. Find another way, or say in the final reply what you could not do.'; } finally { r.asking--; r.at = Date.now(); }
  }
  /** Claude Code ถามผ่านเครื่องมือ MCP ที่ระบุใน --permission-prompt-tool: เซิร์ฟเวอร์เล็กในแอป ฟังเฉพาะเครื่องนี้ แต่ละงานมีรหัสของตัวเอง */
  const openGate = () => gate ||= new Promise((ok, no) => {
    const s = http.createServer((q, w) => { let b = ''; q.on('data', d => { b += d; if (b.length > 3e7) q.destroy(); }); q.on('end', async () => {
      const r = runs.get(String(q.headers.authorization || '').replace(/^Bearer /, '')), send = (code, o) => { w.writeHead(code, { 'content-type': 'application/json' }); w.end(o === undefined ? '' : JSON.stringify(o)); }; if (!r) return send(401, { error: 'no' }); if (q.method !== 'POST') return send(405);
      let m; try { m = JSON.parse(b); } catch { return send(400); } if (m.id === undefined) return send(202); const say = result => send(200, { jsonrpc: '2.0', id: m.id, result });
      if (m.method === 'initialize') return say({ protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'kyber', version: '1' } });
      if (m.method === 'tools/list') return say({ tools: [{ name: 'approve', description: 'Decides whether a tool call may run', inputSchema: { type: 'object', properties: { tool_name: { type: 'string' }, input: { type: 'object' }, tool_use_id: { type: 'string' } } } }] });
      if (m.method !== 'tools/call') return say({});
      const no = await decide(r, asked(m.params?.arguments?.tool_name, m.params?.arguments?.input)).catch(e => { x.report?.(e); return 'Could not ask the user.'; }); say({ content: [{ type: 'text', text: JSON.stringify(no ? { behavior: 'deny', message: no } : { behavior: 'allow' }) }] });
    }); });
    s.requestTimeout = 0; s.on('error', e => { gate = null; no(e); }); s.listen(0, '127.0.0.1', () => { s.unref(); ok(s.address().port); });
  });
  const asked = (name, i = {}) => { const n = String(name || ''); i ||= {}; if (n === 'AskUserQuestion') return { ask: true }; if (/^(?:Bash|PowerShell)$/.test(n)) return { kind: 'bash', name: n, command: i.command }; if (/^(?:Write|Edit|MultiEdit|NotebookEdit)$/.test(n)) return { kind: 'edit', name: n, path: i.file_path || i.notebook_path }; if (/^(?:Read|Glob|Grep|LS)$/.test(n)) return { kind: 'read', name: n, path: i.file_path || i.path }; if (/^Web(?:Fetch|Search)$/.test(n)) return { kind: 'net', name: n, url: i.url || i.query }; return { kind: 'none', name: n }; };

  /** บันทึกลงรูปเดียวกับ Agent ของเรา · text = สิ่งที่มันพูด · did = สิ่งที่มันทำ (เส้นทางบอกแบบสั้นในโฟลเดอร์งาน) */
  // ชื่อเดียวกับเครื่องมือของ Agent เรา: หน้าเว็บมีคำแปลของชื่อชุดนี้อยู่แล้ว (RUN_DO ใน dex.js)
  const OURS = { bash: 'bash', powershell: 'bash', write: 'write_file', edit: 'edit_file', multiedit: 'edit_file', notebookedit: 'edit_file', read: 'read_file', ls: 'list_dir', glob: 'glob', grep: 'grep', search: 'grep', websearch: 'web_search', webfetch: 'web_fetch', todowrite: 'todo_write', delete: 'delete_file', move: 'move_file' };
  const short = (r, p) => { const s = String(p || ''); if (!s || !path.isAbsolute(s)) return s; return inside(r.cwd, s) ? path.relative(realFile(r.cwd), realFile(s)) || '.' : s; };
  function saw(r) {
    const a = r.agent; return {
      text(t) { r.at = Date.now(); if (String(t || '').trim()) a.messages.push({ role: 'assistant', content: String(t).trim() }); },
      did(tool, o = {}) { const name = OURS[String(tool).toLowerCase()] || String(tool); r.at = Date.now(); a.ws.step++; const arg = { ...(o.command ? { command: String(o.command).slice(0, 400) } : {}), ...(o.path ? { path: short(r, o.path) } : {}), ...(o.url ? { url: String(o.url).slice(0, 300) } : {}), ...(o.pattern ? { pattern: String(o.pattern).slice(0, 200) } : {}) }; a.messages.push({ role: 'assistant', content: '', tool_calls: [{ function: { name, arguments: JSON.stringify(arg) } }] }); r.log.push(`${name} ${arg.command || arg.path || arg.pattern || arg.url || ''}`.trim().replace(/\s+/g, ' ').slice(0, 160)); if (r.log.length > 400) r.log.splice(0, 100); },
      wrote(p) { if (p) { const s = short(r, p); if (!path.isAbsolute(s) && !s.startsWith('..')) r.files.add(s.split(path.sep).join('/')); } },
    };
  }

  // ---------- Claude Code: โหมดไม่มีหน้าจอของโปรแกรมเอง (claude -p) ----------
  async function viaClaude(r, see) {
    const port = await openGate(), dir = fs.mkdtempSync(path.join(x.tmp(), 'cc-')), mcp = path.join(dir, 'mcp.json'), set = path.join(dir, 'settings.json');
    fs.writeFileSync(mcp, JSON.stringify({ mcpServers: { kyber: { type: 'http', url: `http://127.0.0.1:${port}/mcp`, headers: { Authorization: 'Bearer ' + r.key }, timeout: HOURS * 36e5 } } }), { mode: 0o600 }); fs.writeFileSync(set, '{"disableAllHooks":true}'); // hook ของโปรเจกต์รันคำสั่งโดยไม่ผ่านการถาม: งานที่ไม่มีคนดูต้องไม่มี
    const args = ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--permission-prompt-tool', 'mcp__kyber__approve', '--mcp-config', mcp, '--strict-mcp-config', '--settings', set, ...(r.model ? ['--model', r.model] : []), ...(r.tools === 'files' ? ['--tools', 'Read,Write,Edit,Glob,Grep,WebSearch,WebFetch'] : ['--disallowedTools', 'AskUserQuestion,CronCreate,ScheduleWakeup,EnterWorktree,EnterPlanMode,SendMessage'])];
    let last = null, why = null, hit = null; const lim = new Map();
    const done = await program(r, args, m => {
      if (m.type === 'assistant') { const own = !m.parent_tool_use_id; for (const c of Array.isArray(m.message?.content) ? m.message.content : []) if (c.type === 'text' && own && !m.error) see.text(c.text); else if (c.type === 'tool_use') { const i = c.input || {}; see.did(c.name, { command: i.command, path: i.file_path || i.notebook_path || i.path, pattern: i.pattern, url: i.url || i.query }); if (/^(?:Write|Edit|MultiEdit|NotebookEdit)$/.test(c.name)) see.wrote(i.file_path || i.notebook_path); } if (m.error) { why = m.error; if (m.usage_limit) hit = { until: ms(m.usage_limit.resets_at), k: span(m.usage_limit.rate_limit_type) }; } }
      else if (m.type === 'rate_limit_event') { const i = m.rate_limit_info || {}, k = span(i.rateLimitType || i.rate_limit_type), until = ms(i.resetsAt ?? i.resets_at); if (i.status === 'rejected') hit = { until, k }; if (k && Number.isFinite(+i.utilization)) lim.set(k, { k, used: Math.min(100, Math.round(+i.utilization * (+i.utilization <= 1 ? 100 : 1))), reset: until }); }
      else if (m.type === 'result') last = m;
    }).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
    const text = String(last?.result || '').trim(), bad = !last || last.is_error;
    if (!bad && text && lastSaid(r) !== text) see.text(text);
    if (!bad) return { ok: true, seen: [...lim.values()] };
    if (why === 'rate_limit' || why === 'billing_error') return { failed: text || 'The limit of this account is full.', limit: hit || { until: null, k: null } };
    if (why === 'authentication_failed' || (!last && SIGNIN.test(done.err))) return { failed: text || 'Claude Code is signed out.', signedOut: true };
    return { failed: text || clean(done.err) || `Claude Code ended without an answer (code ${done.code}).` };
  }
  // ---------- Codex: codex exec (คำสั่งในกล่องทรายของมันเอง ตั้งไว้ใน config.toml ของบัญชี) ----------
  async function viaCodex(r, see) {
    let bad = '', ended = false; const args = ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'workspace-write', ...(r.model ? ['-m', r.model] : []), ...(r.tools === 'files' ? ['-c', 'sandbox_workspace_write.network_access=false'] : []), '-'];
    const done = await program(r, args, m => {
      const i = m.item || {}; if (m.type === 'item.started' && i.type === 'command_execution') see.did('Bash', { command: String(i.command || '').replace(/^\S*(?:ba|z|)sh -l?c '([\s\S]*)'$/, '$1') }); else if (m.type === 'item.started' && i.type === 'web_search') see.did('WebSearch', { url: i.query });
      else if (m.type === 'item.completed' && i.type === 'file_change') { for (const c of i.changes || []) { see.did(c.kind === 'delete' ? 'Delete' : c.kind === 'add' ? 'Write' : 'Edit', { path: c.path }); if (i.status !== 'failed') see.wrote(c.path); } } else if (m.type === 'item.completed' && i.type === 'mcp_tool_call') see.did(i.tool || 'tool'); else if (m.type === 'item.completed' && i.type === 'agent_message') see.text(i.text);
      else if (m.type === 'error') bad = m.message || bad; else if (m.type === 'turn.failed') { bad = m.error?.message || bad || 'Codex stopped.'; } else if (m.type === 'turn.completed') { ended = true; bad = ''; }
    });
    const seen = codexLimits(await lastCodex(path.join(x.accounts.homeOf(r.acct), 'sessions')).catch(() => null)); if (ended && !bad) return { ok: true, seen };
    const err = bad || clean(done.err) || `Codex ended without an answer (code ${done.code}).`; if (SIGNIN.test(err) && !/usage limit/i.test(err)) return { failed: err, signedOut: true }; if (!FULL.test(err)) return { failed: err, seen };
    const full = (seen || []).filter(w => w.used >= 99.5 && w.reset > Date.now()).sort((a, b) => b.reset - a.reset)[0]; return { failed: err, seen, limit: { until: full?.reset || clock(err), k: full?.k || null } };
  }
  // ---------- โปรแกรมที่พูดมาตรฐานกลาง (Agent Client Protocol) ----------
  async function viaAcp(r, see) {
    let buf = '', tail = 0; const flush = () => { const t = buf; buf = ''; see.text(t); }, open = new Map(), seenTool = u => ({ command: u.rawInput?.command || (u.kind === 'execute' ? u.title : undefined), path: u.locations?.[0]?.path || u.rawInput?.path || u.rawInput?.file_path, url: u.rawInput?.url || u.rawInput?.query });
    const NAMES = { read: 'Read', edit: 'Edit', delete: 'Delete', move: 'Move', search: 'Search', execute: 'Bash', fetch: 'WebFetch' };
    const c = connect({ file: x.accounts.binOf(r.acct.prog), args: x.accounts.PROGRAMS[r.acct.prog].acp, env: r.env, cwd: r.cwd, on: {
      update(u) {
        r.at = Date.now(); if (u.sessionUpdate === 'agent_message_chunk') { if (u.content?.type === 'text') buf += u.content.text; return; } if (u.sessionUpdate !== 'tool_call' && u.sessionUpdate !== 'tool_call_update') return;
        const was = open.get(u.toolCallId) || {}, now = { ...was, ...Object.fromEntries(Object.entries(u).filter(([, v]) => v != null)) }; open.set(u.toolCallId, now); if (!was.told && (now.kind || now.title)) { flush(); if (now.kind !== 'think') { see.did(NAMES[now.kind] || String(now.title || 'tool').slice(0, 60), seenTool(now)); tail = r.agent.messages.length; } now.told = true; }
        if (now.status === 'completed' && !now.counted) { now.counted = true; for (const d of now.content || []) if (d.type === 'diff') see.wrote(d.path); if (/^(?:edit|delete|move)$/.test(now.kind)) for (const l of now.locations || []) see.wrote(l.path); }
      },
      async ask(p) { const t = { ...open.get(p.toolCall?.toolCallId), ...p.toolCall }, s = seenTool(t), kind = t.kind === 'execute' || (!t.kind && s.command) ? 'bash' : /^(?:edit|delete|move)$/.test(t.kind) ? 'edit' : /^(?:read|search)$/.test(t.kind) ? 'read' : t.kind === 'fetch' ? 'net' : 'none'; return pick(p.options, !await decide(r, { kind, name: String(t.title || t.kind || 'tool').slice(0, 80), ...s })); },
    } });
    r.stop = () => { if (r.sess) c.tell('session/cancel', { sessionId: r.sess }); setTimeout(() => c.stop(), r.sess ? 1500 : 0).unref(); };
    try {
      await c.call('initialize', hello, 60e3); const s = await c.call('session/new', { cwd: r.cwd, mcpServers: [] }, 60e3); r.sess = s.sessionId;
      const o = await c.call('session/prompt', { sessionId: s.sessionId, prompt: [{ type: 'text', text: r.text }] }, HOURS * 36e5); flush(); const said = r.agent.messages.length > tail ? lastSaid(r) : '';
      if (o.stopReason === 'cancelled') return { failed: 'Stopped.' }; if (o.stopReason === 'refusal') return { failed: said || 'The model declined this job.' }; if (/^max_/.test(o.stopReason || '')) return { failed: `${said}\n\nThe program stopped before the end (${o.stopReason.replace(/_/g, ' ')}).`.trim() };
      if (said.length < 400 && !/summary/i.test(said) && FULL.test(said)) return { failed: said, limit: { until: clock(said), k: null } }; // บางโปรแกรมบอกลิมิตเต็มเป็นคำตอบธรรมดา
      return { ok: true };
    } catch (e) {
      flush(); const err = clean(`${e.message || ''}${typeof e.data === 'string' ? ' ' + e.data : e.data ? ' ' + JSON.stringify(e.data).slice(0, 400) : ''}`) || clean(c.stderr()); if (e.auth) return { failed: err, signedOut: true }; const all = `${err} ${c.stderr().slice(-1500)}`;
      if (FULL.test(all)) return { failed: err, limit: { until: clock(all), k: null } }; return SIGNIN.test(err) ? { failed: err, signedOut: true } : { failed: err };
    } finally { await c.finish(); }
  }

  /** เปิดโปรแกรม ส่งข้อความเข้า stdin แล้วอ่าน JSON ทีละบรรทัด */
  const program = (r, args, each) => new Promise(ok => {
    let err = '', end = false; const p = open(x.accounts.binOf(r.acct.prog), args, { cwd: r.cwd, env: r.env }), fin = code => { if (end) return; end = true; ok({ code, err }); }; r.stop = () => p.stop();
    lines(p.stdout, l => { r.at = Date.now(); let m; try { m = JSON.parse(l); } catch { return; } try { each(m); } catch (e) { x.report?.(e); } }); p.stderr.setEncoding('utf8'); p.stderr.on('data', d => { err = (err + d).slice(-8000); }); p.once('error', e => { err += e.message; fin(-1); }); p.once('close', fin); p.stdin.on('error', () => {}); p.stdin.end(r.text);
  });

  /** o: { sid, acct, text, cwd, copy, tools, model } → { ok, final, failed, limit, signedOut, log, files } */
  async function run(o) {
    const acct = x.accounts.get(o.acct); if (!acct) return { ok: false, failed: 'This account is not on this computer any more.', gone: true, log: [], files: [] }; if (!x.accounts.binOf(acct.prog)) return { ok: false, failed: `${x.accounts.PROGRAMS[acct.prog].name} is not installed on this computer any more.`, signedOut: true, log: [], files: [] };
    const via = x.accounts.PROGRAMS[acct.prog].via, was = x.agents.get(o.sid), r = { acct, text: o.text, cwd: realDir(o.cwd), copy: !!o.copy, tools: o.tools === 'files' ? 'files' : 'all', model: /^[\w.:/[\]-]{1,60}$/.test(o.model || '') && !/^-/.test(o.model) ? o.model : null, env: x.accounts.envOf(acct), key: crypto.randomBytes(24).toString('hex'), own: [path.join(x.accounts.homeOf(acct), 'projects')], n0: was?.cli ? was.messages.length : 0, log: was?.cli ? was.cli.log : [], files: was?.cli ? was.cli.files : new Set(), at: Date.now(), asking: 0, stop() {}, over: false };
    const agent = r.agent = { sid: o.sid, cli: r, mode: 'auto', messages: was?.cli ? was.messages : [], inbox: [], ac: new AbortController(), failed: null, ws: { root: r.cwd, step: was?.cli ? was.ws.step : 0, hist: [], stopAll: () => r.stop(), changed: () => [...r.files] } };
    x.agents.set(o.sid, agent); runs.set(r.key, r); let late = ''; const halt = why => { late ||= why; r.stop(); }; agent.ac.signal.addEventListener('abort', () => halt('Stopped.'), { once: true });
    const from = Date.now(), watch = setInterval(() => { if (Date.now() - from > HOURS * 36e5) halt(`Stopped after ${HOURS} hours.`); else if (!r.asking && Date.now() - r.at > (x.quiet || QUIET)) halt(`No sign of life from ${x.accounts.PROGRAMS[acct.prog].name} for ${Math.round((x.quiet || QUIET) / 60e3)} minutes, so it was stopped.`); }, Math.min(30e3, (x.quiet || QUIET) / 3)); watch.unref?.();
    let out; try { out = await { claude: viaClaude, codex: viaCodex, acp: viaAcp }[via](r, saw(r)); } catch (e) { x.report?.(e); out = { failed: e.message }; } finally { clearInterval(watch); r.over = true; runs.delete(r.key); }
    if (out.limit && !out.limit.until && !late) { const l = await x.accounts.limitsOf(acct).catch(() => null), w = (l || []).filter(v => v.used >= 99.5 && v.reset > Date.now()).sort((a, b) => b.reset - a.reset)[0]; if (l?.length) out.seen = l; if (w) out.limit = { until: w.reset, k: w.k, ...(w.name ? { name: w.name } : {}) }; } // โปรแกรมไม่บอกเวลารีเซ็ตมากับข้อผิดพลาด: ถามจากหน้าลิมิตของมันเอง (ไม่เรียกโมเดล)
    if (late) out = { failed: late, seen: out.seen }; if (out.seen?.length) x.accounts.seen(acct.id, out.seen); if (out.limit) x.accounts.full(acct.id, out.limit.until); else if (out.signedOut) x.accounts.out(acct.id); else if (out.ok) x.accounts.ok(acct.id);
    const final = lastSaid(r); if (!out.ok) agent.failed = out.failed || 'The program stopped.'; else if (!final) { out.ok = false; agent.failed = out.failed = 'The program ended without an answer.'; } agent.ac = null;
    return { ok: !!out.ok, final, failed: out.ok ? '' : String(out.failed || '').split(r.cwd).join('.').split(path.resolve(o.cwd)).join('.').slice(0, 1500), limit: out.limit || null, signedOut: !!out.signedOut, log: r.log.slice(-40), files: [...r.files] };
  }
  return { run, decide, size: () => runs.size, stop: () => { for (const r of runs.values()) r.stop(); } };
}
const lastSaid = r => r.agent.messages.slice(r.n0).filter(m => m.role === 'assistant' && typeof m.content === 'string' && m.content.trim()).at(-1)?.content || '';
const clean = s => String(s || '').replace(/\x1b\[[0-9;]*m/g, '').split('\n').map(l => l.trim()).filter(l => l && !/^(?:WARNING|- To |at )/.test(l)).slice(-6).join('\n').slice(0, 1200);
const ms = t => { if (t == null || t === '') return null; const n = typeof t === 'number' ? (t < 1e12 ? t * 1000 : t) : Date.parse(t); return Number.isFinite(n) ? n : null; };
const span = t => { const s = String(t || ''); return !s ? null : /five_hour|session|5h/i.test(s) ? '5h' : /seven_day|week/i.test(s) ? 'week' : /month/i.test(s) ? 'month' : /day/i.test(s) ? 'day' : null; };
/** เวลาที่บอกเป็นข้อความ: "try again at 2:35 PM" (เวลาเครื่อง) · "in 3h 20m" · "in 45 minutes" · "retryAfterMs":3889000 (OpenCode) · "retryDelay":"37s" (Google) · อ่านไม่ออก = null */
function clock(text, now = Date.now()) {
  const s = String(text || ''), num = /\bretry[-_]?(?:after|delay|in)[-_]?(ms|millis\w*|s|secs?|seconds)?"?\s*[:=]\s*"?(\d+(?:\.\d+)?)\s*(ms|s)?\b/i.exec(s); if (+num?.[2] > 0) return Math.round(now + num[2] * (/^m/i.test(num[1] || num[3] || '') ? 1 : 1e3));
  const rel = /\b(?:in|after)\s+((?:\d+\s*(?:d(?:ays?)?|h(?:ours?|rs?)?|m(?:in(?:ute)?s?)?|s(?:ec(?:ond)?s?)?)\b[\s,and]*)+)/i.exec(s); if (rel) { let t = 0; for (const [, n, u] of rel[1].matchAll(/(\d+)\s*([dhms])/gi)) t += n * { d: 864e5, h: 36e5, m: 6e4, s: 1e3 }[u.toLowerCase()]; if (t) return now + t; }
  const at = /\b(?:at|resets?)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(s) || /\b(?:at|resets?)\s+(\d{1,2}):(\d{2})\b()/i.exec(s); if (!at) return null; const d = new Date(now); d.setHours(+at[1] % (at[3] ? 12 : 24) + (/pm/i.test(at[3] || '') ? 12 : 0), +(at[2] || 0), 0, 0); if (d <= now) d.setDate(d.getDate() + 1); return +d;
}
module.exports = { createCliRuns, risky, clock, inside, FULL, SIGNIN };
