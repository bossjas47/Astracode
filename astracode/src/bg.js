// งานเบื้องหลังของแชตและ Code: AI ปล่อยงานไปทำพร้อมกันได้หลายงาน ผู้ใช้คุยต่อหรือปิดหน้าไปได้ ครบทุกงานแล้วผลกลับเข้าแชตเดิมและ AI ทำต่อเอง
// งานหนึ่ง = แชตซ่อน (ชื่อขึ้นต้น ◆ แบบเดียวกับงานของ Dex) ที่รันผ่าน chat() ตัวเดียวกับข้อความปกติ: แพลน ลิมิต Wallet โมเดลสำรอง และการคิดเงินจึงเหมือนกันทุกอย่าง
// ลำดับ: startTask (เครื่องมือ background) → kick จองงานถัดไป → launch → runChat ใน Durable Object ของแชตซ่อน → afterRun → deliver ส่งผลเข้าแชตแม่เป็นข้อความเดียว
import { DAY, LOCK_MS, err, json, limited, projectFor, schemaOnce, stopRun, unlimit } from './core.js';
import { NO_ANSWER, NO_ROOM, chat, runName, runStub } from './ai.js';
import { olderFiles, olderSQL } from './attach.js';
import { applyChanges } from './agent.js';

export const BG_RUN = 3, BG_OPEN = 6, BG_PER_ANSWER = 4, BG_DAY = 100; // ทำพร้อมกันต่อคน · ค้างในคิวรวม · เริ่มได้ต่อคำตอบ · ต่อวัน
export const BG_DEPTH = 5; // คำตอบต่อจากผลงานปล่อยงานใหม่ได้กี่ชั้นโดยผู้ใช้ไม่ได้พิมพ์อะไรเลย
export const BG_ROUNDS = 40, BG_RUNS = 3; // รอบเครื่องมือต่อการรันหนึ่งครั้ง · งานที่ยังไม่จบรันต่อได้รวมกี่ครั้ง
const BG_MS = 11 * 60e3, BG_END = 13.5 * 60e3; // Durable Object ทำงานหนึ่งครั้งได้ไม่เกิน 15 นาที: 11 นาทีเลิกใช้เครื่องมือแล้วให้เขียนผล · 13.5 นาทีตัดจบ เก็บเท่าที่มี
const DEAD = 2 * 60e3, TURN_MS = 15 * 60e3, SHOW = 8000, KEEP = 30000; // ไม่มีสัญญาณเกินนี้ = ตัวรันหายไป · ผลต่องานที่ใส่ในข้อความผลงาน · ผลเต็มที่เก็บ
export const BG_RES = '[ผลงานเบื้องหลัง]';

const SQL = [`CREATE TABLE IF NOT EXISTS bg_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, chat_id INTEGER NOT NULL, run_chat INTEGER, project_id INTEGER, title TEXT NOT NULL, prompt TEXT NOT NULL, opts TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'queued', told INTEGER NOT NULL DEFAULT 0, runs INTEGER NOT NULL DEFAULT 1, depth INTEGER NOT NULL DEFAULT 0, step TEXT, result TEXT, made TEXT, files TEXT, error TEXT, cost REAL NOT NULL DEFAULT 0, beat INTEGER, wait INTEGER, created_at INTEGER NOT NULL, started_at INTEGER, finished_at INTEGER)`,
  'CREATE INDEX IF NOT EXISTS bg_user ON bg_tasks(user_id, status)', 'CREATE INDEX IF NOT EXISTS bg_chat ON bg_tasks(chat_id, id)', 'CREATE INDEX IF NOT EXISTS bg_told ON bg_tasks(told, chat_id)'];
export const ensureBg = env => schemaOnce(env, 'bg', SQL.join(';'), async () => { for (const s of SQL) await env.DB.prepare(s).run(); });
const noTable = e => { if (!/no such table/i.test(e.message)) throw e; return { results: [] }; }; // ยังไม่มีใครใช้งานเบื้องหลังเลย

export const bgSlots = uid => Array.from({ length: BG_RUN }, (_, i) => 'chatlock:' + uid + ':b' + i); // ชื่อล็อกต้องตรงกับ busyKeys ใน core.js
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const line = s => String(s || '').replace(/[[\]|\s]+/g, ' ').trim();
const secs = t => Math.max(0, Math.round(((t.finished_at || Date.now()) - (t.started_at || t.created_at)) / 1000));

// ---------- เครื่องมือของ AI ----------
const toolDef = can => ({ type: 'function', function: { name: 'background',
  description: `Hand a self-contained task to a background worker and stay free to talk with the user. Use it when the user asks for background work, when several independent tasks can run side by side (one start per task, all in the same turn), or for long work the user need not watch. Do small tasks, and anything you need right now, yourself; a question the user is waiting on is answered now, never handed over. The worker ${can} It sees nothing of this chat: put every fact, requirement and file name into instructions. After starting, end your reply in a sentence or two; when all tasks of this chat are done their results come to you by themselves in a new message. check = progress or full result of a task, stop = cancel it.`,
  parameters: { type: 'object', properties: { action: { type: 'string', enum: ['start', 'check', 'stop'] }, title: { type: 'string', description: 'start: short name of the task, in the user\'s language' }, instructions: { type: 'string', description: 'start: the complete brief for the worker' }, id: { type: 'integer', description: 'check, stop: task number' } }, required: ['action'] } } });
const TOOL = toolDef('can search the web, open links, use the connected apps and make files, but cannot run Python or make pictures.'), TOOL_CODE = toolDef('reads and changes the files of this project itself; never let two tasks change the same file.');
export const bgToolDef = pid => pid ? TOOL_CODE : TOOL;

const bad = (msg, label = 'งานเบื้องหลัง') => ({ result: 'Error: ' + msg, ok: false, label });
// J = งานของคำตอบที่เรียกเครื่องมือ · st.pending = งานที่ต้องรอก่อนปิดตัวรัน (เฉพาะตอนไม่มี Durable Object)
export async function bgTool(env, J, a, st) {
  await ensureBg(env);
  if (a.action === 'check') return checkTask(env, J, a);
  if (a.action === 'stop') {
    const t = await stopTask(env, J.u.id, +a.id || 0, { chat: J.cid });
    return t ? { result: `Task ${t.id} "${t.title}" is stopped.`, ok: true, label: 'หยุดงานเบื้องหลัง ' + t.title } : bad('no running task with that number in this chat');
  }
  if (a.action !== 'start') return bad('action must be start, check or stop');
  const title = line(a.title).slice(0, 80), prompt = String(a.instructions || '').trim().slice(0, 30000), label = 'เริ่มงานเบื้องหลัง ' + title;
  if (!title || prompt.length < 20) return bad('title and complete instructions are required; the worker sees nothing of this chat', label);
  if ((st.bgN = (st.bgN || 0) + 1) > BG_PER_ANSWER) return bad(`at most ${BG_PER_ANSWER} background tasks per answer. Do the rest yourself or combine tasks.`, label);
  const open = (await env.DB.prepare("SELECT COUNT(*) n FROM bg_tasks WHERE user_id=? AND status IN ('queued','running')").bind(J.u.id).first()).n;
  if (open >= BG_OPEN) return bad(`the user already has ${open} unfinished background tasks. Do this yourself now, or tell the user to wait.`, label);
  if (await limited(env, 'bgday:' + J.u.id, BG_DAY, DAY)) return bad('no more background tasks today. Do the work yourself in this answer.', label);
  const opts = { model_id: J.m.id, effort: J.effort || undefined, sub_id: J.sub_id || undefined, skill_ids: J.skill_ids, mcp_ids: J.mcp_ids, mcp_off: J.mcp_off, ...(J.pid && J.perm === 'ask' ? { ro: 1 } : {}) };
  const row = await env.DB.prepare('INSERT INTO bg_tasks (user_id,chat_id,project_id,title,prompt,opts,depth,created_at) VALUES (?,?,?,?,?,?,?,?) RETURNING id')
    .bind(J.u.id, J.cid, J.pid || null, title, prompt, JSON.stringify(opts), J.bgTurn?.depth || 0, Date.now()).first();
  st.bg = true; // ตัวรันจะเรียก deliver เมื่อคำตอบนี้จบ (งานอาจเสร็จก่อน)
  await kick(env, J.u.id, p => (st.pending ||= []).push(p));
  const t = await env.DB.prepare('SELECT status, error FROM bg_tasks WHERE id=?').bind(row.id).first();
  if (t.status === 'failed') {
    await env.DB.prepare('UPDATE bg_tasks SET told=1 WHERE id=?').bind(row.id).run(); // บอก AI ไปแล้วตรงนี้ ไม่ต้องส่งเป็นผลงานอีก
    return bad(`the task could not start: ${t.error}. Do the work yourself in this answer, or tell the user why it cannot be done.`, label);
  }
  // เว็บและแอปมือถือวาดเครื่องหมายนี้เป็นการ์ดงานเบื้องหลัง
  return { ok: true, label, emit: `\n\n[[bg:${row.id}|${title}]]\n`, result: t.status === 'queued' ? `Task ${row.id} is waiting in line (${BG_RUN} tasks already run) and starts by itself. Do not wait for it.` : `Task ${row.id} is running in the background. Do not wait for it or check on it now.` };
}
async function checkTask(env, J, a) {
  const rows = (await env.DB.prepare(`SELECT * FROM bg_tasks WHERE user_id=? AND chat_id=? ${a.id ? 'AND id=?' : ''} ORDER BY id DESC LIMIT 10`).bind(...[J.u.id, J.cid, ...(a.id ? [+a.id] : [])]).all()).results;
  if (!rows.length) return bad(a.id ? 'no task with that number in this chat' : 'no background tasks in this chat', 'ดูงานเบื้องหลัง');
  const head = t => `Task ${t.id} "${t.title}": ${t.status} (${secs(t)} s)`;
  if (rows.length > 1) return { result: rows.map(head).join('\n'), ok: true, label: 'ดูงานเบื้องหลัง' };
  const t = rows[0], s = parse(t.step, {}), over = !['queued', 'running'].includes(t.status);
  if (over) await env.DB.prepare('UPDATE bg_tasks SET told=1 WHERE id=? AND told=0').bind(t.id).run(); // AI อ่านผลเต็มแล้ว ไม่ส่งซ้ำ
  return { ok: true, label: 'ดูงานเบื้องหลัง ' + t.title, result: head(t) + (over ? `${t.error ? '\nProblem: ' + t.error : ''}${filesLine(t)}\n\n${t.result || '(no result)'}` : `${s.todo?.length ? '\nChecklist:\n' + s.todo.map(x => `- [${x.status === 'completed' ? 'x' : x.status === 'in_progress' ? '>' : ' '}] ${x.content}`).join('\n') : ''}${s.steps?.length ? '\nLast steps: ' + s.steps.map(x => x.t).join(' · ') : ''}\nIt is still working. Do not check again now.`) };
}
const filesLine = t => { const f = parse(t.files, []); return f.length ? `\nChanged files: ${f.slice(0, 60).join(', ')}` : ''; };

// ---------- เริ่มงาน ----------
// จองงานถัดไปของผู้ใช้ในคำสั่งเดียว: สองตัวรันจบพร้อมกันก็ไม่ได้งานเดียวกัน และไม่เกิน BG_RUN งาน
const claim = (env, uid) => env.DB.prepare(`UPDATE bg_tasks SET status='running', started_at=?2, beat=?2 WHERE id=(SELECT id FROM bg_tasks WHERE user_id=?1 AND status='queued' ORDER BY id LIMIT 1) AND (SELECT COUNT(*) FROM bg_tasks WHERE user_id=?1 AND status='running')<${BG_RUN} RETURNING *`).bind(uid, Date.now()).first();
export async function kick(env, uid, wait) {
  for (let t; (t = await claim(env, uid));) {
    const why = await launch(env, t, wait).catch(e => e.message || 'error');
    if (why === 'busy') { await env.DB.prepare("UPDATE bg_tasks SET status='queued', started_at=NULL WHERE id=? AND status='running'").bind(t.id).run(); return; } // ล็อกของงานก่อนหน้ายังไม่หมดอายุ: ตัวกวาดทุก 5 นาทีหรืองานที่จบถัดไปจะปล่อยเอง
    if (why) await env.DB.prepare("UPDATE bg_tasks SET status='failed', error=?, finished_at=? WHERE id=? AND status='running'").bind(why.slice(0, 300), Date.now(), t.id).run();
  }
}
const GUIDE = (pid, ro) => `[Background task]
You are working in the background for another assistant, who receives your final message and passes it on to the user. Nobody reads along and nobody can answer: ask nothing, decide sensibly and say what you assumed.
- Do the whole job now with your tools. With three or more steps, keep a checklist with todo_write.
- Only your final message is handed over. Write the complete result there (findings with numbers and sources, decisions, file names), not a story of what you did.
${!pid ? '- Python and picture generation are not available here.' : ro ? '- You can read the project but not change it. Say exactly what should be changed, in which file and where.' : '- Files you write or edit are saved in the project at once. Others may be working in the same project, so change only the files this job needs. RUN and IMAGE lines do nothing here.'}
- If something cannot be done, say what and why.`;
const AGAIN = (n, pid) => `[Background task, run ${n} of ${BG_RUNS}]
The time of the last run was over before the job was finished. Go on from where you stopped; your last message says what is done and what is missing${pid ? ', and the files you wrote are saved' : ''}. Do not repeat finished work. The same rules apply: ask nothing, and your final message must hold the complete result, including what you found before.`;
const tree = async (env, pid) => { const rows = (await env.DB.prepare('SELECT path, length(content) n FROM project_files WHERE project_id=? ORDER BY path').bind(pid).all()).results; return `\n\n[ไฟล์ทั้งหมดในโปรเจกต์]\n${rows.map(r => `${r.path} (${r.n})`).join('\n').slice(0, 15000)}`; };
// คืน '' = เริ่มแล้ว · 'busy' = ช่องเต็ม ลองใหม่ทีหลัง · อย่างอื่น = เหตุผลที่เริ่มไม่ได้ · again: 'more' = ทำต่อจากรอบก่อน 'restart' = ระบบรีสตาร์ตกลางทาง ตอบข้อความเดิมใหม่
async function launch(env, t, wait, again = '') {
  const [u, parent] = await Promise.all([env.DB.prepare('SELECT * FROM users WHERE id=? AND banned=0').bind(t.user_id).first(), env.DB.prepare('SELECT folder_id, instructions, deleted_at FROM chats WHERE id=? AND user_id=?').bind(t.chat_id, t.user_id).first()]);
  if (!u || !parent || parent.deleted_at) return 'ไม่พบแชตของงานนี้แล้ว';
  const o = parse(t.opts, {}), pid = t.project_id;
  const text = again === 'more' || (!again && t.run_chat && t.runs > 1) ? AGAIN(t.runs, pid) : `${t.prompt}${parent.instructions ? '\n\nInstructions the user set for this conversation (follow them):\n' + parent.instructions : ''}${pid ? '' : await pastImages(env, t)}\n\n${GUIDE(pid, o.ro)}`;
  const body = { model_id: o.model_id, effort: o.effort, sub_id: o.sub_id, skill_ids: o.skill_ids, mcp_ids: o.mcp_ids, mcp_off: o.mcp_off, project_id: pid || undefined, folder_id: parent.folder_id || undefined,
    ...(again === 'restart' && t.run_chat ? { regenerate: true } : { text: text + (pid ? await tree(env, pid) : '') }), ...(t.run_chat ? { chat_id: t.run_chat } : {}) };
  return settle(await chat(post(body), env, u, { waitUntil: wait, bg: { id: t.id, chat: t.chat_id, title: t.title, run: t.runs, ro: !!o.ro } }), wait);
}
const post = body => new Request('https://internal/api/chat', { method: 'POST', body: JSON.stringify(body) });
// รูปที่ผู้ใช้แนบล่าสุดในแชตแม่ (เช่น "ทำเว็บแบบรูปนี้"): อ้างถึงด้วยลิงก์เดิม ai.js โหลดให้โมเดลที่อ่านรูปได้
async function pastImages(env, t) {
  const m = await env.DB.prepare("SELECT content FROM messages WHERE chat_id=? AND role='user' AND content LIKE '%](/api/img/%' ORDER BY id DESC LIMIT 1").bind(t.chat_id).first();
  return m ? [...String(m.content).matchAll(/!\[รูปที่แนบ\]\(\/api\/img\/\d+\/[\w-]+\.(?:png|jpg)\)/g)].slice(0, 4).map(x => '\n\n' + x[0]).join('') : '';
}
// คำตอบเริ่มแล้วหรือไม่ · รันใน Durable Object ของแชตนั้น (มีหัว x-kyber-run) = ไม่ต้องอ่านเอง · รันในคำขอนี้ = ต้องอ่านจนจบ ไม่งั้นตัวเขียนค้าง
async function settle(res, wait) {
  if (!res.ok || !(res.headers.get('content-type') || '').includes('event-stream')) { const d = await res.json().catch(() => ({})); return d.busy ? 'busy' : String(d.error || 'HTTP ' + res.status); }
  if (res.headers.get('x-kyber-run') != null) await res.body?.cancel().catch(() => {});
  else wait((async () => { const rd = res.body.getReader(); while (!(await rd.read()).done); })());
  return '';
}
// ไฟล์ที่ผู้ใช้แนบไว้ในแชตแม่: งานเบื้องหลังเห็นรายชื่อและเปิดอ่านเองได้ (attach.js)
export const parentFiles = async (env, cid) => olderFiles((await env.DB.prepare(olderSQL('9007199254740991')).bind(cid).all()).results);

// ---------- ระหว่างทำ ----------
const RUNS = new Map(); // งานที่รันในโปรเซสนี้: กดหยุดแล้วตัดได้ทันที
// ห่อ send ของ runChat: จดขั้นตอนล่าสุดลง D1 (หน้าเว็บอ่านไปแสดง) ส่งสัญญาณว่ายังอยู่ ต่ออายุล็อก และหยุดเองเมื่อแถวไม่ใช่ 'running' ของรอบนี้แล้ว
export function watchRun(env, J, send, st) {
  const { id, run } = J.bg, t0 = Date.now(), P = { steps: [], todo: null, doing: '' }; let dirty = true, last = 0, busy = false;
  st.late = () => Date.now() - t0 > (+env.BG_MS || BG_MS);
  const halt = () => { st.gone = true; try { st.abort?.(); } catch { /* จบไปแล้ว */ } };
  const tick = async () => {
    if (busy) return; const now = Date.now();
    if (now - t0 > (+env.BG_END || BG_END)) { st.timeup = true; halt(); }
    if (!dirty && now - last < 20e3) return;
    busy = true; dirty = false; last = now;
    try {
      const [r] = await env.DB.batch([env.DB.prepare("UPDATE bg_tasks SET step=?, beat=? WHERE id=? AND runs=? AND status='running'").bind(JSON.stringify(P), now, id, run), env.DB.prepare('UPDATE rate SET reset=? WHERE key=?').bind(now + LOCK_MS, J.lock)]);
      if (!r.meta.changes) halt();
    } catch (e) { console.log('bg beat', e.message); } finally { busy = false; }
  };
  const timer = setInterval(tick, +env.BG_TICK || 4000);
  RUNS.set(id, halt); st.unwatch = () => { clearInterval(timer); RUNS.delete(id); };
  return async o => {
    if (o.mcp) { P.steps = [...P.steps, { at: Date.now(), t: String(o.mcp.tool || '').slice(0, 120), ok: o.mcp.ok !== false }].slice(-12); P.doing = ''; dirty = true; }
    else if (o.todo) { P.todo = o.todo; dirty = true; }
    else if (o.doing) { P.doing = String(o.doing).slice(0, 120); dirty = true; }
    else if (o.t && P.doing !== 'w') { P.doing = 'w'; dirty = true; } // กำลังเขียนคำตอบ
    else if (o.th && P.doing !== 't') { P.doing = 't'; dirty = true; } // กำลังคิด
    if (o.error) st.err = String(o.error).slice(0, 300);
    await send(o);
  };
}
// งานในโปรเจกต์ Code เขียนไฟล์ลงฐานข้อมูลเลย (ไม่มีหน้าเว็บคอยกดใช้) · ก่อนแต่ละรอบอ่านไฟล์ที่คนอื่นแก้ระหว่างนั้น: หน้าเว็บของผู้ใช้ คำตอบหลัก หรืองานเบื้องหลังตัวอื่น
export function liveFiles(env, pid, ws, read, touched) {
  let seen = Date.now(); const dirty = new Set(), others = new Set(); // dirty = งานนี้แก้แล้วยังไม่ได้บันทึก · others = คนอื่นแก้หลังจากที่งานนี้เห็นล่าสุด
  return {
    dirty, others, mine: () => new Set([...touched].filter(p => !others.has(p))), // ไฟล์ที่เขียนทับได้เลยโดยไม่ต้องอ่านใหม่
    async save() {
      const ch = [...dirty].map(path => ws.files.has(path) ? { path, content: ws.files.get(path) } : { path, del: true }); dirty.clear();
      return ch.length ? (await applyChanges(env, pid, ch, true)).problems : [];
    },
    async pull() { // คืนรายชื่อไฟล์ที่งานนี้เคยเห็นแล้วแต่มีคนแก้ทีหลัง
      const from = seen; seen = Date.now();
      const [ch, all] = await env.DB.batch([env.DB.prepare('SELECT path, content FROM project_files WHERE project_id=? AND updated_at>=?').bind(pid, from - 2000), env.DB.prepare('SELECT path FROM project_files WHERE project_id=?').bind(pid)]);
      const there = new Set(all.results.map(r => r.path)), stale = [], known = p => read.delete(p) || touched.has(p);
      for (const r of ch.results) if (ws.files.get(r.path) !== r.content) { ws.files.set(r.path, r.content); if (known(r.path)) { others.add(r.path); stale.push(r.path); } }
      for (const p of [...ws.files.keys()]) if (!there.has(p)) { ws.files.delete(p); if (known(p)) stale.push(p + ' (deleted)'); }
      return stale;
    },
  };
}

// ---------- จบงาน ----------
const MADE = /\[\[(?:uf:\d+\|\d+\|[^\]\n]{0,120}|gf:[0-9a-f]{16}\|[^\]\n]{0,200}|qz:[0-9a-f]{16}\|[^\]\n]{0,90}|art:\d+\|\d+\|[^\]\n]{0,120}|dl:[^|\]\n]{1,120}\|[A-Za-z0-9+/=]+)\]\]/g;
const tidy = (t, pid) => (pid ? String(t || '').replace(/```[^\n]*\bpath=[^\n]*\n[\s\S]*?\n```/g, '').replace(/^DELETE path=.*$/gm, '') : String(t || '')).replace(/\u2063/g, '').replace(MADE, '').replace(/\n{3,}/g, '\n\n').trim();
// ผลที่ส่งต่อ = ข้อความรอบสุดท้าย · สั้นผิดปกติ (โมเดลเขียนผลไว้ก่อนแล้วปิดท้ายด้วยประโยคเดียว) = เอาทั้งคำตอบ
export function resultOf({ out = '', part = '' }, pid) {
  const last = tidy(part, pid), all = tidy(out, pid), again = last.length > 40 && all.indexOf(last) !== all.lastIndexOf(last), t = last.length >= 400 || again || last.length >= all.length * .6 ? last : all; // again = เขียนผลเดิมซ้ำหลังถูกถามให้ตรวจงาน
  return t.length > KEEP ? '…' + t.slice(-KEEP) : t;
}
export function madeOf(out) { // ไฟล์และ Artifact ที่งานสร้าง (แก้หลายครั้งเอาเวอร์ชันล่าสุด) · ปุ่มเดียวกันนี้ไปอยู่ในแชตแม่
  const m = new Map(); let left = 700e3;
  for (const [x] of String(out || '').matchAll(MADE)) m.set(x.split('|')[0], x);
  return [...m.values()].filter(x => (left -= x.length) > 0).join('\n');
}
// ตัวรัน (ChatRun หรือ chat() ตอนไม่มี Durable Object) เรียกเมื่อคำตอบจบ: งานเบื้องหลังเอง · คำตอบต่อจากผลงาน · คำตอบที่เริ่มงานหรือมีงานค้างอยู่
export const needsAfter = (J, st) => !!(J.bg || J.bgTurn || J.bgOpen || st.bg);
export async function afterRun(env, J, st) {
  const pending = [], wait = p => { pending.push(Promise.resolve(p).catch(() => {})); };
  try {
    st.unwatch?.();
    if (J.bg) await finish(env, J, st, wait);
    else { if (J.bgTurn || J.bgOpen) await endTurn(env, J.cid); await deliver(env, J.u.id, J.cid, wait); }
  } catch (e) { console.log('bg after', e.message); }
  await Promise.all([...pending, ...(st.pending || [])]);
}
async function finish(env, J, st, wait) {
  const { id, run, chat: parent } = J.bg, r = st.fin || {}, now = Date.now(), full = resultOf(r, J.pid), none = [NO_ANSWER, NO_ROOM].includes(full), text = none ? '' : full, made = madeOf(r.out), mine = [id, run];
  if (none) st.err ||= 'โมเดลไม่ได้เขียนผลงานกลับมา';
  const t = await env.DB.prepare('SELECT * FROM bg_tasks WHERE id=? AND runs=?').bind(...mine).first(); if (!t) return; // รอบเก่าที่ระบบเริ่มใหม่ให้แล้ว
  const files = [...new Set([...parse(t.files, []), ...(r.files || [])])].slice(0, 200), keep = [text || t.result || null, [t.made, made].filter(Boolean).join('\n') || null, files.length ? JSON.stringify(files) : null, +r.cost || 0];
  if (J.cid) await env.DB.batch([ // ไฟล์ที่งานสร้างอยู่ในโฟลเดอร์ของแชตแม่ · บล็อกแก้ไฟล์ในแชตซ่อนถือว่าใช้ไปแล้ว
    env.DB.prepare('UPDATE user_files SET chat_id=? WHERE user_id=? AND chat_id=?').bind(parent, J.u.id, J.cid),
    env.DB.prepare('UPDATE artifacts SET chat_id=? WHERE user_id=? AND chat_id=?').bind(parent, J.u.id, J.cid),
    ...(r.mid && J.pid ? [env.DB.prepare('UPDATE messages SET applied=? WHERE id=?').bind(JSON.stringify(r.files || []), r.mid)] : [])]).catch(e => console.log('bg files', e.message));
  if (t.status === 'running' && (r.more || st.timeup) && text && run < BG_RUNS) { // หมดเวลาหรือครบรอบทั้งที่ยังไม่เสร็จ: ทำต่อในแชตซ่อนเดิม
    const next = await env.DB.prepare("UPDATE bg_tasks SET runs=runs+1, beat=?, result=?, made=?, files=?, cost=cost+? WHERE id=? AND runs=? AND status='running' RETURNING *").bind(now, ...keep, ...mine).first();
    const why = next && await launch(env, next, wait, 'more').catch(e => e.message || 'error');
    if (next && !why) return;
    if (why === 'busy') { await env.DB.prepare("UPDATE bg_tasks SET status='queued' WHERE id=? AND status='running'").bind(id).run(); return kick(env, J.u.id, wait); } // ช่องเต็มชั่วขณะ: เข้าคิวรอทำต่อ
    if (next) { mine[1]++; keep[3] = 0; }
  }
  const okay = !!(text || made) && !st.err;
  await env.DB.prepare(`UPDATE bg_tasks SET status=CASE WHEN status='running' THEN ? ELSE status END, result=?, made=?, files=?, cost=cost+?, error=COALESCE(error,?), finished_at=COALESCE(finished_at,?), beat=? WHERE id=? AND runs=?`)
    .bind(okay ? 'done' : 'failed', ...keep, okay ? null : st.err || 'งานหยุดกลางทาง', now, now, ...mine).run();
  await kick(env, J.u.id, wait);
  await deliver(env, J.u.id, parent, wait);
}

// ---------- ส่งผลเข้าแชตแม่ ----------
// แชตที่มีงานเบื้องหลังตอบได้ทีละคำตอบ: ข้อความใหม่ของผู้ใช้กับคำตอบต่อจากผลงานต้องไม่เริ่มพร้อมกัน (จองในตาราง rate ปลดเมื่อคำตอบจบ)
const LIVE = new Map(); // แชตที่กำลังตอบในโปรเซสนี้ (ไม่มี Durable Object)
export const liveChat = cid => { LIVE.set(+cid, (LIVE.get(+cid) || 0) + 1); return () => { const n = LIVE.get(+cid) - 1; if (n > 0) LIVE.set(+cid, n); else LIVE.delete(+cid); }; };
/** live = มีคำตอบที่ยังส่งข้อความอยู่จริง (ไม่นับรอบที่ผู้ใช้กดหยุด หรือที่ตอบจบแล้วแต่ยังเก็บงาน) */
export const answering = async (env, uid, cid, live) => {
  if (LIVE.has(+cid)) return !live; if (!env.CHATRUN) return false;
  let t; const r = await Promise.race([runStub(env, uid, cid).fetch('https://run/busy' + (live ? '?live=1' : '')).then(x => x.text()).catch(() => ''), new Promise(ok => { t = setTimeout(() => ok(''), 3000); })]); clearTimeout(t); return r === '1';
};
const turnKey = cid => 'bgturn:' + cid;
export async function takeTurn(env, uid, cid) {
  const now = Date.now(), got = await env.DB.prepare('INSERT INTO rate (key,n,reset) VALUES (?1,1,?2) ON CONFLICT(key) DO UPDATE SET n=1, reset=?2 WHERE reset<?3 RETURNING n').bind(turnKey(cid), now + TURN_MS, now).first();
  if (got) return true; if (await answering(env, uid, cid)) return false;
  return !!await env.DB.prepare('UPDATE rate SET reset=?2 WHERE key=?1 AND reset<?3 RETURNING n').bind(turnKey(cid), now + TURN_MS, now + TURN_MS - 10e3).first(); // คนจองไม่ได้ตอบอยู่จริง (ระบบรีสตาร์ต) · ให้เวลา 10 วินาทีเผื่อกำลังจะเริ่มพอดี
}
export const endTurn = (env, cid) => unlimit(env, turnKey(cid)).catch(() => {});
const over = "status IN ('done','failed','stopped')";
const HEAD = `${BG_RES}\nWritten by Kyber, not by the user. The background tasks you started in this chat are finished; their results are below. Go on from them: tell the user the outcome in their language without pasting everything again, and do the next step if there is one. Start more background tasks only if the user's request still needs them.`;
// [[bgres:เลขงาน|สถานะ|วินาที|ชื่อ]] หน้าเว็บวาดเป็นหัวข้อของแต่ละงาน · stripMarkers แปลงให้โมเดลอ่าน
export const reportText = rows => HEAD + rows.map(t => `\n\n[[bgres:${t.id}|${t.status}|${secs(t)}|${t.title}]]${t.error ? '\nProblem: ' + t.error : ''}${filesLine(t)}\n${(t.result || '').length > SHOW ? t.result.slice(0, SHOW) + `\n…(cut; background check id=${t.id} gives the full result)` : t.result || (t.status === 'stopped' ? '(stopped by the user)' : '(no result)')}${t.made ? '\n' + t.made : ''}`).join('');
const READY = `chat_id=?1 AND user_id=?2 AND told=0 AND ${over} AND NOT EXISTS (SELECT 1 FROM bg_tasks o WHERE o.chat_id=?1 AND o.status IN ('queued','running'))`;
export async function deliver(env, uid, cid, wait) {
  let rows;
  for (let i = 0; ; i++) {
    if (await answering(env, uid, cid) || !await takeTurn(env, uid, cid)) return false; // ยังตอบข้อความอื่นอยู่: ตัวรันนั้นเรียกเราอีกครั้งเมื่อจบ
    rows = (await env.DB.prepare(`UPDATE bg_tasks SET told=1 WHERE ${READY} RETURNING *`).bind(cid, uid).all()).results.sort((a, b) => a.id - b.id);
    if (rows.length) break;
    await endTurn(env, cid); // งานสุดท้ายอาจจบระหว่างที่เราจองคิวไว้ (มันจองไม่ได้จึงไม่ได้ส่ง): ดูอีกครั้งหลังปล่อย
    if (i > 2 || !await env.DB.prepare(`SELECT 1 x FROM bg_tasks WHERE ${READY} LIMIT 1`).bind(cid, uid).first()) return false;
  }
  let why = 'none';
  if (rows.some(r => r.status !== 'stopped')) { // ผู้ใช้หยุดเองทุกงาน = ไม่ต้องตอบอะไรต่อ
    const o = parse(rows.at(-1).opts, {}), [u, c] = await Promise.all([env.DB.prepare('SELECT * FROM users WHERE id=? AND banned=0').bind(uid).first(), env.DB.prepare('SELECT deleted_at FROM chats WHERE id=? AND user_id=?').bind(cid, uid).first()]);
    if (u && c && !c.deleted_at) try {
      why = await settle(await chat(post({ text: reportText(rows), chat_id: cid, project_id: rows[0].project_id || undefined, perm: rows.some(r => parse(r.opts, {}).ro) ? 'ask' : undefined, model_id: o.model_id, effort: o.effort, sub_id: o.sub_id, skill_ids: o.skill_ids, mcp_ids: o.mcp_ids, mcp_off: o.mcp_off }), env, u, { waitUntil: wait, bgTurn: { depth: Math.max(...rows.map(r => r.depth)) + 1, title: rows[0].title, n: rows.length } }), wait);
    } catch (e) { why = e.message || 'error'; }
    if (why && why !== 'none') { // ลิมิตเต็มหรือช่องตอบเต็ม: เก็บผลไว้ ส่งใหม่ภายหลัง หรือแนบไปกับข้อความถัดไปของผู้ใช้
      const first = !rows[0].wait; await env.DB.prepare(`UPDATE bg_tasks SET told=0, wait=? WHERE id IN (${rows.map(r => r.id).join(',')})`).bind(Date.now()).run();
      if (first && why !== 'busy') await import('./push.js').then(p => p.sendPush(env, uid, { title: 'งานเบื้องหลังเสร็จแล้ว', body: `${rows[0].title}${rows.length > 1 ? ` และอีก ${rows.length - 1} งาน` : ''} · ${why}`, url: chatUrl(rows[0]), kind: 'job_done', chat_id: cid })).catch(() => {});
    }
  }
  if (why) await endTurn(env, cid); // ตอบต่ออยู่ (why ว่าง) = afterRun ของคำตอบนั้นปลดให้
  return !why;
}
export const chatUrl = t => t.project_id ? '/code?p=' + t.project_id : '/chat?id=' + t.chat_id;

// ---------- ข้อความใหม่ของผู้ใช้ ----------
// อ่านก่อนตอบทุกข้อความ (สองคำสั่งที่มีดัชนี ขนานกับการตรวจอื่น) · null = แชตนี้ไม่มีงานเบื้องหลังค้าง ซึ่งเป็นกรณีเกือบทั้งหมด
export async function bgState(env, cid) {
  const [t, r] = await env.DB.batch([env.DB.prepare('SELECT id, title, status, created_at, started_at FROM bg_tasks WHERE told=0 AND chat_id=? ORDER BY id').bind(cid), env.DB.prepare('SELECT 1 x FROM rate WHERE key=? AND reset>?').bind(turnKey(cid), Date.now())]).catch(e => [noTable(e), { results: [] }]);
  return t.results.length || r.results.length ? t.results : null;
}
export const claimDone = async (env, cid) => (await env.DB.prepare(`UPDATE bg_tasks SET told=1 WHERE chat_id=? AND told=0 AND ${over} RETURNING *`).bind(cid).all()).results.sort((a, b) => a.id - b.id);
export const openNote = rows => rows.length ? `[Kyber: background tasks of this chat still at work: ${rows.map(t => `${t.id} "${t.title}" (${t.status}, ${secs(t)} s)`).join('; ')}. Their results come by themselves; do not start them again.]` : '';

// ---------- หยุด / ลบ ----------
export async function stopTask(env, uid, id, { chat: cid, wait } = {}) {
  const t = await env.DB.prepare(`UPDATE bg_tasks SET status='stopped', finished_at=? WHERE id=? AND user_id=?${cid ? ' AND chat_id=' + +cid : ''} AND status IN ('queued','running') RETURNING *`).bind(Date.now(), id, uid).first(); if (!t) return null;
  RUNS.get(t.id)?.(); if (t.run_chat && env.CHATRUN) await stopRun(env, runName(uid, t.run_chat));
  if (wait) wait(kick(env, uid, wait).then(() => deliver(env, uid, t.chat_id, wait)).catch(e => console.log('bg stop', e.message)));
  return t;
}
// แก้ข้อความเดิมหรือสั่งตอบใหม่: งานที่คำตอบซึ่งถูกลบไปเริ่มไว้ ไม่ต้องทำต่อและไม่ต้องส่งผล
export async function stopSince(env, uid, cid, since) {
  const rows = (await env.DB.prepare('UPDATE bg_tasks SET told=1 WHERE chat_id=? AND user_id=? AND told=0 AND created_at>=? RETURNING id').bind(cid, uid, since).all()).results;
  for (const r of rows) await stopTask(env, uid, r.id);
}
// ลบแชตหรือโปรเจกต์: หยุดงานที่ยังทำ · purge = ลบแชตซ่อนและแถวงานด้วย
export async function dropTasks(env, uid, { chat: cid, project }, purge) {
  const col = cid ? 'chat_id' : 'project_id', rows = (await env.DB.prepare(`SELECT id, user_id, run_chat, status FROM bg_tasks WHERE ${col}=?${uid ? ' AND user_id=' + +uid : ''}`).bind(cid || project).all().catch(noTable)).results;
  for (const r of rows) if (['queued', 'running'].includes(r.status)) await stopTask(env, r.user_id, r.id);
  if (!rows.length) return; const ids = rows.map(r => r.id).join(','), hid = rows.map(r => r.run_chat).filter(Boolean).join(',') || '0';
  await env.DB.batch(purge ? [`DELETE FROM messages WHERE chat_id IN (${hid})`, `DELETE FROM chats WHERE id IN (${hid})`, `DELETE FROM bg_tasks WHERE id IN (${ids})`].map(q => env.DB.prepare(q)) : [env.DB.prepare(`UPDATE bg_tasks SET told=1 WHERE id IN (${ids})`)]);
}

// ---------- ตัวกวาดทุก 5 นาที ----------
export async function sweepBg(env, now = Date.now()) {
  const pending = [], wait = p => { pending.push(Promise.resolve(p).catch(() => {})); };
  // ตัวรันหายไปกลางทาง (เช่น ขึ้นเวอร์ชันใหม่): เริ่มรอบใหม่จากข้อความเดิม ไฟล์ที่เขียนไปแล้วยังอยู่ · ครบ BG_RUNS แล้วยังไม่รอด = ไม่สำเร็จ
  const dead = (await env.DB.prepare(`UPDATE bg_tasks SET runs=runs+1, beat=?1, status=CASE WHEN runs>=${BG_RUNS} THEN 'failed' ELSE status END, error=CASE WHEN runs>=${BG_RUNS} THEN 'ระบบรีสตาร์ตกลางทาง งานนี้จึงไม่เสร็จ' END, finished_at=CASE WHEN runs>=${BG_RUNS} THEN ?1 END WHERE status='running' AND beat<?2 RETURNING *`).bind(now, now - DEAD).all().catch(noTable)).results;
  for (const t of dead) if (t.status === 'running') {
    const why = await launch(env, t, wait, 'restart').catch(e => e.message || 'error');
    if (why && why !== 'busy') await env.DB.prepare("UPDATE bg_tasks SET status='failed', error=?, finished_at=? WHERE id=? AND status='running'").bind(why.slice(0, 300), now, t.id).run();
  }
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a).all().then(r => r.results, e => noTable(e).results);
  for (const r of await q("SELECT DISTINCT user_id FROM bg_tasks WHERE told=0 AND status='queued' LIMIT 100")) await kick(env, r.user_id, wait);
  // ผลที่ยังส่งไม่ได้ (ลิมิตเต็ม): ลองใหม่ทุก 30 นาที ไม่เกิน 1 วัน หลังจากนั้นรอไปกับข้อความถัดไปของผู้ใช้
  for (const r of await q(`SELECT user_id, chat_id FROM bg_tasks WHERE told=0 GROUP BY user_id, chat_id HAVING SUM(status IN ('queued','running'))=0 AND MAX(finished_at)>? AND COALESCE(MAX(wait),0)<? LIMIT 50`, now - DAY, now - 30 * 60e3)) await deliver(env, r.user_id, r.chat_id, wait);
  await Promise.all(pending);
}
export async function cleanBg(env) { // วันละครั้ง: แชตแม่ถูกลบถาวรแล้ว (ครบ 30 วันในถังขยะ) ลบแชตซ่อนและแถวงานตาม
  const rows = (await env.DB.prepare('SELECT id, run_chat FROM bg_tasks t WHERE NOT EXISTS (SELECT 1 FROM chats c WHERE c.id=t.chat_id) LIMIT 500').all().catch(noTable)).results; if (!rows.length) return;
  const hid = rows.map(r => r.run_chat).filter(Boolean).join(',') || '0';
  await env.DB.batch([`DELETE FROM messages WHERE chat_id IN (${hid})`, `DELETE FROM chats WHERE id IN (${hid})`, `DELETE FROM bg_tasks WHERE id IN (${rows.map(r => r.id).join(',')})`].map(s => env.DB.prepare(s)));
}

// ---------- API ของหน้าเว็บ ----------
const view = t => ({ id: t.id, chat_id: t.chat_id, title: t.title, status: t.status, runs: t.runs, step: parse(t.step, null), files: parse(t.files, []), error: t.error || null, cost: t.cost, created_at: t.created_at, started_at: t.started_at, finished_at: t.finished_at, told: t.told, wait: t.wait ? 1 : 0 });
export async function bgApi(req, env, u, path, url, ctx) {
  await ensureBg(env);
  const M = req.method, wait = p => ctx.waitUntil(p); let r;
  if (path === '/api/tasks' && M === 'GET') { // last = ข้อความล่าสุดของแชต (หน้าเว็บโหลดใหม่เมื่อมี AI ตอบต่อ) · turn = กำลังตอบต่อจากผลงานอยู่ · ago, n = หน้า Code: เห็นไฟล์ล่าสุดกี่มิลลิวินาทีก่อน และมีกี่ไฟล์
    const cid = +url.searchParams.get('chat') || 0; if (!cid) return err('ไม่พบแชต', 404);
    const [t, l, k] = await env.DB.batch([env.DB.prepare('SELECT * FROM (SELECT id,chat_id,project_id,title,status,runs,step,files,error,cost,created_at,started_at,finished_at,told,wait FROM bg_tasks WHERE chat_id=? AND user_id=? ORDER BY id DESC LIMIT 20) ORDER BY id').bind(cid, u.id),
      env.DB.prepare('SELECT MAX(m.id) id FROM messages m JOIN chats c ON c.id=m.chat_id WHERE m.chat_id=? AND c.user_id=?').bind(cid, u.id), env.DB.prepare('SELECT 1 x FROM rate WHERE key=? AND reset>?').bind(turnKey(cid), Date.now())]);
    const ago = url.searchParams.get('ago'), pid = ago && t.results.find(x => x.project_id)?.project_id, out = { tasks: t.results.map(view), last: l.results[0]?.id || 0, turn: !!t.results.length && !!k.results.length, now: Date.now() };
    if (pid && await projectFor(env, pid, u.id)) { // ไฟล์ที่เปลี่ยนตั้งแต่นั้น · จำนวนไฟล์ไม่ตรง = มีไฟล์ถูกลบ ส่งรายชื่อให้ด้วย
      const [f, c] = await env.DB.batch([env.DB.prepare('SELECT path, content FROM project_files WHERE project_id=? AND updated_at>=? ORDER BY path LIMIT 200').bind(pid, out.now - Math.max(0, +ago || 0) - 3000), env.DB.prepare('SELECT path FROM project_files WHERE project_id=?').bind(pid)]);
      out.files = f.results; if (c.results.length !== +url.searchParams.get('n')) out.paths = c.results.map(x => x.path);
    }
    return json(out);
  }
  if ((r = path.match(/^\/api\/tasks\/(\d+)$/)) && M === 'GET') {
    const t = await env.DB.prepare('SELECT * FROM bg_tasks WHERE id=? AND user_id=?').bind(+r[1], u.id).first();
    return t ? json({ ...view(t), prompt: t.prompt, result: t.result || '', made: t.made || '' }) : err('ไม่พบงาน', 404);
  }
  if ((r = path.match(/^\/api\/tasks\/(\d+)\/stop$/)) && M === 'POST') { const t = await stopTask(env, u.id, +r[1], { wait }); return t ? json({ ok: true }) : err('งานนี้จบไปแล้ว', 409); }
  return err('not found', 404);
}
