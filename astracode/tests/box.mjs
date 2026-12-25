// ตัวแทน binding LOADER (Dynamic Workers ของ Cloudflare) สำหรับทดสอบ src/toolbox.js ใน Node: โค้ดในกล่องรันใน worker thread แยก คุยกันด้วยข้อความ
// จำลองเท่าที่โค้ดเราใช้: จำกล่องตาม id · โค้ดผิด = Failed to start Worker · เกินเวลาคำนวณ = หยุด thread · ฟังก์ชันที่ส่งเข้าไปเรียกกลับออกมาได้
import { Worker } from 'node:worker_threads';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dirs = []; process.once('exit', () => { for (const d of dirs) try { rmSync(d, { recursive: true, force: true }); } catch { /* ลบไม่ได้ก็ข้าม */ } });
const BOOT = `import { parentPort } from 'node:worker_threads';
const wait = new Map(); let n = 0, box;
delete globalThis.process; delete globalThis.Buffer; // ใน Dynamic Worker ไม่มี
const net = (...args) => new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no }); parentPort.postMessage({ net: id, args }); });
parentPort.on('message', async m => {
  if (m.net) { const w = wait.get(m.net); wait.delete(m.net); return m.error ? w.no(new Error(m.error)) : w.ok(m.value); }
  parentPort.postMessage({ start: m.id });
  try { const v = await box[m.fn](...m.args, ...(m.withNet ? [net] : [])); parentPort.postMessage({ id: m.id, value: v }); } catch (e) { parentPort.postMessage({ id: m.id, error: String(e.message) }); }
});
import('./index.js').then(M => { box = new M.default(); parentPort.postMessage({ ready: 1 }); }, e => parentPort.postMessage({ ready: 1, error: 'Failed to start Worker: Uncaught ' + e.name + ': ' + e.message }));`;

/** สร้าง LOADER · made = กล่องที่ถูกสร้างจริง [{ id, code }] */
export function makeLoader() {
  const boxes = new Map(), made = [];
  const start = async (id, load) => {
    const w = await load(), dir = mkdtempSync(join(tmpdir(), 'box-')); dirs.push(dir); made.push({ id, code: w });
    if (w.globalOutbound !== null || Object.keys(w.env || {}).length) throw new Error('the box must have no network and no bindings');
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}'); writeFileSync(join(dir, 'boot.js'), BOOT); writeFileSync(join(dir, 'cf.js'), 'export class WorkerEntrypoint {}');
    for (const [name, code] of Object.entries(w.modules)) writeFileSync(join(dir, name), code.replace("'cloudflare:workers'", "'./cf.js'"));
    const th = new Worker(join(dir, 'boot.js')), calls = new Map(); let ready; const up = new Promise((ok, no) => { ready = { ok, no }; }); up.catch(() => {});
    const end = msg => { boxes.delete(id); for (const c of calls.values()) { clearInterval(c.timer); c.no(new Error(msg)); } calls.clear(); th.terminate(); };
    th.on('error', e => { ready.no(e); end(e.message); });
    th.on('message', async m => {
      if (m.ready) return m.error ? (ready.no(new Error(m.error)), boxes.delete(id), th.terminate()) : (th.unref(), ready.ok()); // พร้อมแล้วไม่ค้างไฟล์เทสต์ · ระหว่างเรียก ตัวจับเวลาของ call ถือไว้ให้
      if (m.net) { const net = [...calls.values()].find(c => c.net)?.net; try { th.postMessage({ net: m.net, value: await net(...m.args) }); } catch (e) { th.postMessage({ net: m.net, error: e.message }); } return; }
      const c = calls.get(m.id); if (!c) return;
      if (m.start) return;
      clearInterval(c.timer); calls.delete(m.id); m.error ? c.no(new Error(m.error)) : c.ok(m.value);
    });
    let n = 0;
    return { up, call: (fn, args) => new Promise((ok, no) => {
      const mid = ++n, net = args.find(a => typeof a === 'function'), t0 = th.performance.eventLoopUtilization().active;
      // เวลาคำนวณจริงของกล่อง: วนไม่จบ = event loop ทำงานตลอด
      const timer = setInterval(() => { if (th.performance.eventLoopUtilization().active - t0 > w.limits.cpuMs) end('Worker exceeded CPU time limit.'); }, 50);
      calls.set(mid, { ok, no, net, timer }); th.postMessage({ id: mid, fn, args: args.filter(a => typeof a !== 'function'), withNet: !!net });
    }) };
  };
  return { made, get(id, load) {
    if (!boxes.has(id)) boxes.set(id, start(id, load));
    const call = fn => async (...args) => { let b; try { b = await boxes.get(id); await b.up; } catch (e) { boxes.delete(id); throw e; } return b.call(fn, args); };
    return { getEntrypoint: () => ({ spec: call('spec'), run: call('run') }) };
  } };
}
