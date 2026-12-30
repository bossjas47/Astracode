// ตัวเชื่อมกลางกับโปรแกรม AI ของค่ายอื่น (Agent Client Protocol รุ่น 1): JSON-RPC ทีละบรรทัดทาง stdin/stdout
// เปิดโปรแกรมตัวจริงของค่ายนั้น คุยตามมาตรฐานเปิด ไม่แตะไฟล์ล็อกอินของมัน · ขออนุญาตทำอะไร เรียก ask() ให้แอปตัดสิน
'use strict';
const { spawn, exec } = require('child_process');

const win = process.platform === 'win32';
/** Windows: โปรแกรมที่ติดตั้งด้วย npm เป็นไฟล์ .cmd ต้องเปิดผ่าน cmd.exe · อักขระที่ cmd แปลความหมายเองห้ามอยู่ในค่าที่ส่ง */
const launch = (file, args) => win && /\.(cmd|bat)$/i.test(file) ? { file: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', `"${[file, ...args].map(quoteWin).join(' ')}"`], raw: true } : { file, args, raw: false };
const quoteWin = s => { const t = String(s); if (/["%!\r\n]/.test(t)) throw new Error('This text cannot be passed on a Windows command line'); return /^[\w.:\\/=@,+-]+$/.test(t) ? t : `"${t.replace(/\\$/, '\\\\')}"`; };
/** เปิดโปรแกรมเป็นกลุ่มของตัวเอง: หยุดแล้วลูกของมันต้องหยุดด้วย · gone = ปิดสนิทแล้ว (Windows ลบโฟลเดอร์ที่โปรแกรมยังเปิดอยู่ไม่ได้) */
function open(file, args, { cwd, env }) {
  const l = launch(file, args), p = spawn(l.file, l.args, { cwd, env, windowsHide: true, detached: !win, stdio: ['pipe', 'pipe', 'pipe'], windowsVerbatimArguments: l.raw });
  p.gone = new Promise(ok => { p.once('close', ok); p.once('error', () => { if (p.pid === undefined) ok(); }); });
  /** จบแบบสุภาพ: ปิดทางเข้าให้โปรแกรมเก็บงานเอง (อาจกำลังเขียนไฟล์ล็อกอินที่เพิ่งต่ออายุ) เกิน wait จึงสั่งหยุด แล้วรอจนปิดจริง */
  p.finish = async (wait = 3000) => { try { p.stdin.end(); } catch { /* ปิดไปแล้ว */ } if (await soon(p.gone, wait)) return; p.stop(); await soon(p.gone, 6000); };
  p.stdin.on('error', () => {}); p.on('error', () => {});
  p.stop = () => { if (p.exitCode != null || p.signalCode) return; try { if (win) exec(`taskkill /pid ${p.pid} /T /F`, () => {}); else process.kill(-p.pid, 'SIGTERM'); } catch { /* จบไปแล้ว */ } setTimeout(() => { if (p.exitCode == null && !p.signalCode) try { win ? p.kill() : process.kill(-p.pid, 'SIGKILL'); } catch { /* จบไปแล้ว */ } }, 4000).unref?.(); };
  return p;
}
const soon = (done, ms) => new Promise(ok => { const t = setTimeout(() => ok(false), ms); done.then(() => { clearTimeout(t); ok(true); }); });
/** อ่านทีละบรรทัด: ตัวอักษรไทยที่ถูกตัดกลางท่อนต้องไม่เพี้ยน */
function lines(stream, each) { let buf = ''; stream.setEncoding('utf8'); stream.on('data', d => { buf += d; for (let i; (i = buf.indexOf('\n')) >= 0;) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) each(l); } if (buf.length > 2e7) buf = ''; }); stream.on('end', () => { const l = buf.trim(); buf = ''; if (l) each(l); }); }

const AUTH = -32000; // auth_required
class AcpError extends Error { constructor(e, method) { super(String(e?.message || 'The program refused the request').slice(0, 600)); this.code = e?.code; this.data = e?.data; this.method = method; this.auth = e?.code === AUTH; } }

/** on: { update(u), ask(req) → optionId | null, call(method, params) → ผล (fs/*, terminal/*) } */
function connect({ file, args, env, cwd, on = {} }) {
  const p = open(file, args, { cwd, env }), wait = new Map(); let n = 0, err = '', gone = null;
  const end = why => { if (gone) return; gone = why; for (const w of wait.values()) w.no(why); wait.clear(); };
  const send = m => { if (!gone) p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n'); };
  const closed = new Promise(ok => { p.once('error', e => { end(new Error(e.code === 'ENOENT' ? 'The program was not found on this computer' : e.message)); ok(null); }); p.once('close', c => { end(new Error((err.trim().split('\n').slice(-6).join('\n') || `The program closed (${c})`).slice(0, 800))); ok(c); }); });
  p.stderr.setEncoding('utf8'); p.stderr.on('data', d => { err = (err + d).slice(-6000); });
  lines(p.stdout, async l => {
    let m; try { m = JSON.parse(l); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.method === undefined) { const w = wait.get(m.id); if (!w) return; wait.delete(m.id); return m.error ? w.no(new AcpError(m.error, w.method)) : w.ok(m.result ?? {}); }
    if (m.id === undefined) { if (m.method === 'session/update') try { on.update?.(m.params?.update || {}, m.params); } catch { /* หน้าจอพังต้องไม่ล้มงาน */ } return; }
    try {
      if (m.method === 'session/request_permission') { const id = await on.ask?.(m.params || {}); return send({ id: m.id, result: { outcome: id ? { outcome: 'selected', optionId: id } : { outcome: 'cancelled' } } }); }
      const r = await on.call?.(m.method, m.params || {}); if (r === undefined) return send({ id: m.id, error: { code: -32601, message: 'Method not found' } }); send({ id: m.id, result: r });
    } catch (e) { send({ id: m.id, error: { code: -32603, message: String(e.message || e).slice(0, 300) } }); }
  });
  const call = (method, params = {}, ms = 0) => gone ? Promise.reject(gone) : new Promise((ok, no) => {
    const id = ++n, t = ms && setTimeout(() => { wait.delete(id); no(new Error(`The program did not answer in ${Math.round(ms / 1000)} s (${method})`)); }, ms);
    wait.set(id, { method, ok: v => { clearTimeout(t); ok(v); }, no: e => { clearTimeout(t); no(e); } }); send({ id, method, params });
  });
  return { p, call, tell: (method, params) => send({ method, params }), stop: () => p.stop(), finish: w => p.finish(w), closed, stderr: () => err };
}
const hello = { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }, clientInfo: { name: 'kyber-desktop', title: 'Kyber', version: '1' } };

/** ตัวเลือกที่ตรงกับการตัดสินของแอป: อนุญาตครั้งนี้ก่อนเสมอ ไม่เลือก "อนุญาตตลอด" แทนลูกค้า */
const pick = (options, yes) => { const l = Array.isArray(options) ? options : [], by = k => l.find(o => o.kind === k)?.optionId; return yes ? by('allow_once') ?? by('allow_always') ?? null : by('reject_once') ?? by('reject_always') ?? null; };

module.exports = { connect, open, lines, launch, pick, hello, AcpError, AUTH };
