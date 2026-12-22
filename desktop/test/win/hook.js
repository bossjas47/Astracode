// ใช้เฉพาะตอนเทสต์ (electron -r hook.js .): โมเดลจำลองแทนเซิร์ฟเวอร์จริง + บันทึกสถานะแถบให้ตัวเทสต์อ่าน · ไม่อยู่ในตัวติดตั้ง
const fs = require('fs'), path = require('path'), out = process.env.KYBER_SHOTS, real = global.fetch; let n = 0, seen = 0;
const log = d => fs.appendFileSync(path.join(out, 'hook.jsonl'), JSON.stringify(d) + '\n');
const call = (id, actions) => ({ tool_calls: [{ index: 0, id: 'c' + id, type: 'function', function: { name: 'computer', arguments: JSON.stringify({ actions }) } }] });
const PLAN = [
  () => call(1, [{ action: 'elements' }]),
  () => call(2, [{ action: 'click', name: 'Memo' }, { action: 'type', text: 'สวัสดีจาก Kyber' }, { action: 'click', name: 'Save' }]),
  () => call(3, [{ action: 'click', name: 'Under' }]), // ปุ่มที่อยู่ใต้แถบพอดี: คลิกต้องทะลุแถบ
  () => call(4, [{ action: 'click', name: 'Delete' }]),
  () => ({ content: 'พิมพ์ข้อความและบันทึกให้แล้ว ลบรายการตามที่อนุญาตแล้ว' }),
];
if (process.env.KYBER_FAKE === '1') global.fetch = async (u, o = {}) => {
  u = String(u); if (!/^https:\/\/(kyber\.hypatir\.dev|astracode\.panderx\.xyz)\/(v1|api)\//.test(u)) return real(u, o);
  const json = d => new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } });
  if (u.endsWith('/v1/models')) return json({ data: [{ id: 'gpt-6.1-terra', vision: true, multiplier: 1, cost: 1, ok: 99 }] });
  if (u.endsWith('/v1/chat/completions')) {
    const b = JSON.parse(o.body), imgs = b.messages.flatMap(m => Array.isArray(m.content) ? m.content : []).filter(p => p.type === 'image_url'), tools = b.messages.filter(m => m.role === 'tool');
    if (imgs.length && imgs.length !== seen) { seen = imgs.length; } if (imgs.length) fs.writeFileSync(path.join(out, `ai-sees-${n}.jpg`), Buffer.from(imgs.at(-1).image_url.url.split(',')[1], 'base64'));
    log({ t: Date.now(), round: n, model: b.model, effort: b.reasoning_effort, last: String(tools.at(-1)?.content || '').slice(0, 600), user: n ? undefined : String(b.messages.findLast(m => m.role === 'user')?.content || '').slice(0, 200) });
    const d = (PLAN[n++] || PLAN.at(-1))(), chunk = x => 'data: ' + JSON.stringify(x) + '\n\n';
    return new Response(chunk({ choices: [{ index: 0, delta: { role: 'assistant', ...d }, finish_reason: null }] }) + chunk({ choices: [{ index: 0, delta: {}, finish_reason: d.tool_calls ? 'tool_calls' : 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  }
  return json({});
};
const { app, BrowserWindow, ipcMain } = require('electron');
const isBar = w => /bar\.html$/.test(w.webContents.getURL());
app.whenReady().then(() => setInterval(async () => {
  const w = BrowserWindow.getAllWindows().find(isBar); if (!w || w.isDestroyed()) { fs.writeFileSync(path.join(out, 'bar.json'), '{}'); return; }
  const s = await w.webContents.executeJavaScript(`(() => { const r = id => { const e = document.getElementById(id), b = e && e.getBoundingClientRect(); return b && b.width ? [b.x + b.width / 2, b.y + b.height / 2] : null; }; return { phase: document.getElementById('bar').dataset.phase, line: document.getElementById('line').textContent, q: document.getElementById('askq').textContent, out: document.getElementById('out').textContent, val: document.getElementById('t').value, yes: r('yes'), no: r('no'), stop: r('stop'), x: r('x') }; })()`).catch(() => null);
  if (s && !w.isDestroyed()) { const { screen } = require('electron'), b = w.getBounds(), k = screen.getPrimaryDisplay().scaleFactor; fs.writeFileSync(path.join(out, 'bar.json.tmp'), JSON.stringify({ ...s, b, k, vis: w.isVisible() })); fs.renameSync(path.join(out, 'bar.json.tmp'), path.join(out, 'bar.json')); if (s.phase !== global.lastPhase) { global.lastPhase = s.phase; w.webContents.capturePage().then(i => fs.writeFileSync(path.join(out, `bar-${s.phase}-${Date.now() % 1e6}.png`), i.toPNG())).catch(() => {}); } }
}, 120));
void ipcMain;
