// ใช้เฉพาะตอนเทสต์: แอปตัวจริง + เว็บจำลอง + โปรแกรมของค่ายจำลอง · ขับสะพาน astraDesktop.accts จากหน้าเว็บเหมือนลูกค้ากด (ดู accts.app.test.js)
const fs = require('fs'), path = require('path'), out = process.env.KYBER_SHOTS, real = global.fetch, { app, BrowserWindow, dialog, shell } = require('electron');
const log = (f, d) => fs.appendFileSync(path.join(out, f), JSON.stringify(d) + '\n'), json = d => new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } }), wait = ms => new Promise(r => setTimeout(r, ms)), queue = [];
global.fetch = async (u, o = {}) => {
  u = String(u); if (!/^https:\/\/kyber\.hypatir\.dev\/(v1|api)\//.test(u)) return real(u, o); const p = u.split('/v1/')[1] || '', b = (() => { try { return JSON.parse(o.body); } catch { return {}; } })();
  if (p === 'dex/next') { log('next.jsonl', b); return json({ acctv: 1, who: '0123456789ab', stop: [], runs: b.acct_ids?.length ? queue.splice(0, b.free || 0) : [] }); }
  if (p.startsWith('dex/file')) { log('files.jsonl', { p, n: o.body.length }); return json({ ok: 1 }); } if (p === 'dex/done') { log('done.jsonl', b); return json({ ok: true }); } return json({ data: [] });
};
dialog.showMessageBox = async (...a) => { log('dialogs.jsonl', { message: a.at(-1).message, detail: String(a.at(-1).detail || '') }); return { response: 1, checkboxChecked: false }; }; // ทุกคำถาม = ยกเลิก
shell.openPath = async f => { log('open.jsonl', { f, text: fs.readFileSync(f, 'utf8') }); return ''; };
const tell = (step, v) => log('steps.jsonl', { step, v });
app.whenReady().then(async () => {
  try {
    let web; for (let i = 0; i < 300 && !web; i++) { web = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && /^https:\/\/kyber\.hypatir\.dev\//.test(w.webContents.getURL())); await wait(200); } if (!web) throw new Error('the site did not load');
    const js = c => web.webContents.executeJavaScript(`(async () => { const A = window.astraDesktop.accts; ${c} })()`), until = async f => { for (let i = 0; i < 100; i++) { const v = await f(); if (v) return v; await wait(200); } return null; };
    tell('state', await js('return A.state();')); const a = await js("return A.add('claude', 'งาน')"), b = await js("return A.add('codex', 'Key')"); tell('add', [a, b]); tell('missing', await js("return A.add('qwen', 'x')")); tell('rename', await js(`return A.rename('${a.id}', 'Work')`));
    tell('in', await until(() => js(`const s = await A.state(); return s.list.find(x => x.id === '${a.id}' && x.st === 'in')`))); tell('login', await js(`return A.login('${a.id}')`)); tell('install', await js("return A.install('qwen')"));
    const asked = js(`return A.key('${b.id}')`), win = await until(() => BrowserWindow.getAllWindows().find(w => /key\.html/.test(w.webContents.getURL()) && !w.webContents.isLoading())); await asked; await wait(600); fs.writeFileSync(path.join(out, 'key.png'), (await win.webContents.capturePage()).toPNG());
    await win.webContents.executeJavaScript("document.getElementById('k').value = 'sk-test-0123456789abcdef'; document.getElementById('f').requestSubmit()"); tell('keyClosed', await until(() => win.isDestroyed())); tell('key', await js(`return (await A.state()).list.find(x => x.id === '${b.id}')`));
    queue.push({ id: 41, dex: 'Ann', acct: a.id, tools: 'files', prompt: 'Write the report', task: 'Write the report' }); tell('done', await until(() => fs.existsSync(path.join(out, 'done.jsonl')))); await js('window.evs = 0; A.on(s => { window.evs++; window.evl = s.list.length; }); return 1;'); tell('remove', await js(`return A.remove('${b.id}')`)); await until(() => js('return window.evl === 1')); // หน้าเว็บอาจโหลดใหม่ระหว่างทาง (หน้าแรก → ล็อกอิน) จึงเริ่มฟังตรงก่อนลบ
    tell('end', [await js('return window.evs'), (await js('return A.state()')).list]);
  } catch (e) { tell('error', String(e.stack || e)); tell('end', null); }
});
