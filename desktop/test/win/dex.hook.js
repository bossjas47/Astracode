// ใช้เฉพาะตอนเทสต์: แอปตัวจริงกับเว็บและโมเดลจำลอง · OpenDex ส่งงานมาสามงานพร้อมกัน (ดู dex.app.test.js)
const fs = require('fs'), path = require('path'), out = process.env.KYBER_SHOTS, PAGE = process.env.KYBER_PAGE, real = global.fetch;
const log = (f, d) => fs.appendFileSync(path.join(out, f), JSON.stringify(d) + '\n'), json = d => new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } });
const queue = [{ id: 1, dex: 'One', task: 'JOB1 change a.txt' }, { id: 2, dex: 'Two', task: 'JOB2 change b.txt' }, { id: 3, dex: 'Three', task: 'JOB3 add c.txt' }].map(r => ({ ...r, model: 'gpt-6.1-terra' }));
const call = (name, args) => ({ tool_calls: [{ index: 0, id: 'c' + Math.random().toString(36).slice(2), type: 'function', function: { name, arguments: JSON.stringify(args) } }] }), reached = new Set(), seen = {};
const meet = async (n, k) => { reached.add(n + k); for (let i = 0; i < 300 && ['1', '2', '3'].some(x => !reached.has(x + k)); i++) await new Promise(r => setTimeout(r, 100)); }; // ทั้งสามงานต้องมาถึงจุดเดียวกันก่อน จึงไปต่อ = ทำพร้อมกันจริง
const PLAN = { 1: ['a.txt', 'one\n'], 2: ['b.txt', 'two\n'], 3: ['c.txt', 'three\n'] };
async function answer(n) {
  const k = seen[n] = (seen[n] || 0) + 1, [f, s] = PLAN[n];
  if (k === 1) return n === '3' ? call('write_file', { path: f, content: s }) : call('read_file', { path: f });
  if (k === 2) { await meet(n, 'a'); return n === '3' ? call('bash', { command: 'node -e "console.log(process.cwd())"' }) : call('write_file', { path: f, content: s }); }
  if (k === 3) return call('browser', { action: 'open', url: PAGE + '/' + n });
  if (k === 4) { await meet(n, 'b'); await new Promise(r => setTimeout(r, 9000)); return { content: `Summary: job ${n} is done.` }; }
  return { content: `Summary: job ${n} is done.` };
}
global.fetch = async (u, o = {}) => {
  u = String(u); if (!/^https:\/\/kyber\.hypatir\.dev\/(v1|api)\//.test(u)) return real(u, o); const p = u.split('/v1/')[1] || '', b = (() => { try { return JSON.parse(o.body); } catch { return {}; } })();
  if (p === 'models') return json({ data: [{ id: 'gpt-6.1-terra', vision: true, multiplier: 1, cost: 1, ok: 99 }] });
  if (p === 'dex/next') { log('next.jsonl', b); return json({ stop: [], runs: queue.splice(0, b.free || 0), look: true }); }
  if (p === 'dex/shot') { fs.writeFileSync(path.join(out, `shot-${b.id}.jpg`), Buffer.from(b.img.split(',')[1], 'base64')); log('shots.jsonl', { id: b.id, n: b.img.length }); return json({ ok: true }); }
  if (p === 'dex/done') { log('done.jsonl', b); return json({ ok: true }); }
  if (p === 'chat/completions') {
    const said = JSON.stringify(b.messages.filter(m => m.role === 'user')), n = /JOB(\d)/.exec(said)?.[1]; log('rounds.jsonl', { n, tools: b.messages.filter(m => m.role === 'tool').map(m => String(typeof m.content === 'string' ? m.content : JSON.stringify(m.content)).slice(0, 300)).at(-1) });
    const d = n ? await answer(n) : { content: 'ok' }, chunk = x => 'data: ' + JSON.stringify(x) + '\n\n';
    return new Response(chunk({ choices: [{ index: 0, delta: { role: 'assistant', ...d }, finish_reason: null }] }) + chunk({ choices: [{ index: 0, delta: {}, finish_reason: d.tool_calls ? 'tool_calls' : 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  }
  return json({});
};
const { dialog } = require('electron'); dialog.showMessageBox = async (...a) => { const m = a.at(-1); log('dialogs.jsonl', { message: m.message, detail: String(m.detail || '').slice(0, 300) }); return { response: 0, checkboxChecked: false }; };
