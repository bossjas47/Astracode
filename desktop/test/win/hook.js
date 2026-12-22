// ใช้เฉพาะตอนเทสต์ (electron -r hook.js .) ไม่อยู่ในตัวติดตั้ง · KYBER_FAKE=1 = โมเดลจำลองแทนเซิร์ฟเวอร์จริง
// บันทึกสถานะแถบให้ตัวเทสต์อ่าน (bar.json) · ภาพแถบทุกครั้งที่เปลี่ยน (film/) ไว้ซ้อนในคลิป เพราะแถบไม่ติดในภาพหน้าจอ · สั่งแอปรุ่นเก่าที่ยังไม่มีแถบผ่านหน้าเว็บ (cmd.json)
const fs = require('fs'), path = require('path'), out = process.env.KYBER_SHOTS, real = global.fetch; let n = 0;
const put = (f, d) => { const p = path.join(out, f); fs.writeFileSync(p + '.tmp', JSON.stringify(d)); try { fs.renameSync(p + '.tmp', p); } catch { /* ตัวเทสต์กำลังอ่านอยู่ */ } };
const log = (f, d) => fs.appendFileSync(path.join(out, f), JSON.stringify(d) + '\n');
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
    if (imgs.length) fs.writeFileSync(path.join(out, `ai-sees-${n}.jpg`), Buffer.from(imgs.at(-1).image_url.url.split(',')[1], 'base64'));
    log('hook.jsonl', { t: Date.now(), round: n, model: b.model, effort: b.reasoning_effort, last: String(tools.at(-1)?.content || '').slice(0, 600) });
    const d = (PLAN[n++] || PLAN.at(-1))(), chunk = x => 'data: ' + JSON.stringify(x) + '\n\n';
    return new Response(chunk({ choices: [{ index: 0, delta: { role: 'assistant', ...d }, finish_reason: null }] }) + chunk({ choices: [{ index: 0, delta: {}, finish_reason: d.tool_calls ? 'tool_calls' : 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  }
  return json({});
};
else global.fetch = async (u, o = {}) => { // โมเดลจริง: จดเวลา โทเคน และคำสั่งของแต่ละรอบ
  if (!String(u).endsWith('/v1/chat/completions')) return real(u, o);
  let saw = ''; try { saw = String(JSON.parse(o.body).messages.filter(m => m.role === 'tool').at(-1)?.content || '').replace(/\s+/g, ' ').slice(0, 500); } catch { /* อ่านไม่ได้ */ }
  const t0 = Date.now(), r = await real(u, o), [a, b] = r.body ? r.body.tee() : [null, null];
  if (b) new Response(b).text().then(t => {
    let args = '', text = '', use = null; for (const l of t.split('\n')) { if (!l.startsWith('data: {')) continue; try { const j = JSON.parse(l.slice(6)), d = j.choices?.[0]?.delta || {}; use = j.usage || use; text += d.content || ''; for (const c of d.tool_calls || []) args += (c.function?.name || '') + (c.function?.arguments || ''); } catch { /* บรรทัดไม่ครบ */ } }
    log('usage.jsonl', { t: t0, ms: Date.now() - t0, status: r.status, tin: use?.prompt_tokens, tout: use?.completion_tokens, saw, act: (args || text || t).slice(0, 700) });
  }).catch(() => {});
  return a ? new Response(a, { status: r.status, headers: r.headers }) : r;
};
const { app, BrowserWindow, dialog, screen } = require('electron'), byUrl = re => BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && re.test(w.webContents.getURL()));
dialog.showMessageBox = async (...a) => { const o = a.at(-1); log('dialogs.jsonl', { t: Date.now(), message: o.message, detail: String(o.detail || '').slice(0, 200) }); return { response: 0, checkboxChecked: false }; }; // ผู้ใช้กดตกลง
const { ipcMain } = require('electron'), handle = ipcMain.handle.bind(ipcMain); ipcMain.handle = (c, f) => handle(c, !/^bar:(answer|stop|send)/.test(c) ? f : async (...a) => { const v = await f(...a); log('ipc.jsonl', { t: Date.now(), c, a: a.slice(1), v }); return v; });
const READ = `(() => { if (!window.evs) { window.evs = []; for (const n of ['pointerdown', 'click']) document.addEventListener(n, e => window.evs.push([n, e.target.id || e.target.className, Math.round(e.clientX), Math.round(e.clientY)]), true); } const r = id => { const e = document.getElementById(id), b = e && e.getBoundingClientRect(); return b && b.width ? [b.x + b.width / 2, b.y + b.height / 2] : null; }; return { phase: document.getElementById('bar').dataset.phase, line: document.getElementById('line').textContent, q: document.getElementById('askq').textContent, out: document.getElementById('out').textContent, val: document.getElementById('t').value, yes: r('yes'), no: r('no'), stop: r('stop'), x: r('x'), fresh: r('fresh'), typing: document.hasFocus() && document.activeElement?.id === 't', evs: window.evs.slice(-6) }; })()`;
let last = '', busy = false, done = 0, signed = !process.env.KYBER_SID;
app.whenReady().then(() => { fs.mkdirSync(path.join(out, 'film'), { recursive: true }); setInterval(async () => {
  if (busy) return; busy = true;
  try {
    const w = byUrl(/bar\.html/), web = byUrl(/^https:\/\/(kyber\.hypatir\.dev|astracode\.panderx\.xyz)\//), s = w ? await w.webContents.executeJavaScript(READ).catch(() => null) : null;
    if (web && !signed && !web.webContents.isLoading()) { signed = true; await web.webContents.session.cookies.set({ url: 'https://kyber.hypatir.dev', name: 'sid', value: process.env.KYBER_SID, httpOnly: true, secure: true, sameSite: 'lax' }); await web.webContents.executeJavaScript("try { localStorage.setItem('kyberWhatsNew', K4_WN); } catch { /* หน้าไม่มีป๊อปอัป */ }").catch(() => {}); web.loadURL('https://kyber.hypatir.dev/chat').catch(() => {}); return; } // ล็อกอินบัญชีทดสอบ
    if (!s || w.isDestroyed()) put('bar.json', { web: !!web && signed });
    else {
      const b = w.getBounds(), vis = w.isVisible(), k = screen.getPrimaryDisplay().scaleFactor, sig = JSON.stringify([s.phase, s.line, s.q, s.out, s.val, vis, b]); put('bar.json', { ...s, b, k, vis, web: !!web && signed });
      if (sig !== last) { last = sig; const t = Date.now(), f = `film/${t}.png`, i = vis ? await w.webContents.capturePage().catch(() => null) : null; if (i) fs.writeFileSync(path.join(out, f), i.toPNG()); log('film.jsonl', { t, b, vis, phase: s.phase, f: i ? f : '' }); }
    }
    let c = null; try { c = JSON.parse(fs.readFileSync(path.join(out, 'cmd.json'), 'utf8')); } catch { /* ยังไม่มีคำสั่ง */ }
    if (c && c.id !== done && web) { // รุ่นเก่า: สั่งจากหน้าแชตของเว็บ ทางเดียวกับที่ผู้ใช้ใช้ (โหมด Agent)
      done = c.id; web.webContents.executeJavaScript(`(async () => { const sid = 'cmp-${c.id}'; let final = '', err = ''; const off = astraDesktop.agent.onEvent?.(d => { if (d.sid !== sid) return; if (d.type === 'done') final = d.final || final; if (d.type === 'error') err = d.text || 'error'; }); const r = await astraDesktop.agent.run({ ...${JSON.stringify(c.run)}, sid }).catch(e => { err = e.message; }); return { final: final || r?.final || '', err }; })()`).then(r => put('res.json', { id: c.id, t: Date.now(), ...r }), e => put('res.json', { id: c.id, t: Date.now(), err: String(e.message || e) }));
    }
  } catch (e) { log('hook-err.jsonl', { t: Date.now(), e: String(e.stack || e) }); } finally { busy = false; }
}, 100); });
