// เทอร์มินัลจริงของหน้า Code บน Kyber Cloud: bash ในเครื่องเสมือนแยกต่อผู้ใช้ (Linux · node · python · git · ต่อเน็ตได้)
// ไฟล์โปรเจกต์อยู่ที่ /term/p<id> ตลอดที่เครื่องยังเปิด (node_modules ที่ npm install ไว้ยังอยู่ในคำสั่งถัดไป)
// หน้าเว็บส่งเฉพาะไฟล์ที่เปลี่ยนจากครั้งก่อน · หลังรัน ส่งไฟล์ที่คำสั่งสร้าง/แก้/ลบกลับไปบันทึกในโปรเจกต์ (ยกเว้น node_modules / dist ฯลฯ)
const { spawn } = require('child_process');
const fs = require('fs/promises');
const path = require('path');

const BASE = process.env.TERM_ROOT || '/term', OUT_CAP = 200e3, MAX_MS = 120e3;
const safe = (root, p) => { const full = path.resolve(root, String(p).replace(/^\/+/, '')); if (full === root || !full.startsWith(root + path.sep)) throw new Error('พาธไฟล์ไม่ถูกต้อง: ' + p); return full; };
const dirOf = pid => { if (!/^\d{1,12}$/.test(String(pid))) throw new Error('project ไม่ถูกต้อง'); return path.join(BASE, 'p' + pid); };

// คำสั่งเดียว: เขียนไฟล์ที่ส่งมา → ลบไฟล์ที่โปรเจกต์ลบไปแล้ว → รัน bash ที่โฟลเดอร์ cwd → เทียบไฟล์ก่อน/หลัง
async function shExec({ pid, cmd, cwd = '', files, full = false, del = [], env = '', timeoutMs = MAX_MS } = {}, { scanFolder }) {
  const root = dirOf(pid), mark = path.join(root, '.kyber-term');
  const fresh = !(await fs.stat(mark).catch(() => null));
  if (fresh && !full) return { need_sync: true }; // เครื่องเพิ่งเปิดใหม่ (ปิดไปตอนว่าง): ขอไฟล์ทั้งโปรเจกต์
  if (full) { for (const n of await fs.readdir(root).catch(() => [])) if (!/^(node_modules|\.git|\.venv|venv)$/.test(n)) await fs.rm(path.join(root, n), { recursive: true, force: true }); }
  await fs.mkdir(root, { recursive: true });
  for (const f of files || []) {
    const p = String(f.path || ''); if (!p) continue;
    const c = f.content ?? '', buf = typeof c === 'string' && /^data:[^,]*;base64,/.test(c) ? Buffer.from(c.slice(c.indexOf(',') + 1), 'base64') : Buffer.from(String(c));
    const abs = safe(root, p); await fs.mkdir(path.dirname(abs), { recursive: true }); await fs.writeFile(abs, buf);
  }
  for (const p of del || []) await fs.rm(safe(root, p), { force: true }).catch(() => {});
  if (env) await fs.writeFile(path.join(root, '.env'), String(env)); else await fs.rm(path.join(root, '.env'), { force: true });
  await fs.writeFile(mark, String(Date.now()));
  if (!String(cmd || '').trim()) return { code: 0, out: '', cwd: '', changed: [], deleted: [] };
  const before = new Map((await scanFolder(root)).files.map(f => [f.path, f.content]));
  let dir = root; try { dir = cwd ? safe(root, cwd) : root; await fs.access(dir); } catch { dir = root; }
  const t0 = Date.now(), ms = Math.min(Math.max(+timeoutMs || MAX_MS, 3e3), MAX_MS), pwdFile = path.join(BASE, `.cwd-${pid}`);
  const r = await new Promise(ok => {
    let out = '', cut = false; const add = d => { if (out.length < OUT_CAP) out += d; else cut = true; };
    // cd ในคำสั่งต้องติดไปคำสั่งถัดไป: จด $PWD ไว้ตอนจบ (ไม่ให้ออกนอกโฟลเดอร์โปรเจกต์)
    const ch = spawn('bash', ['-lc', `${cmd}\n__k=$?; pwd > ${JSON.stringify(pwdFile)}; exit $__k`], { cwd: dir, detached: true, env: { ...process.env, HOME: root, TERM: 'dumb', CI: '1', FORCE_COLOR: '0', NO_COLOR: '1', npm_config_yes: 'true', npm_config_update_notifier: 'false' } });
    const t = setTimeout(() => { add(`\n[หยุด: รันนานเกิน ${Math.round(ms / 1000)} วินาที · คำสั่งที่รันค้าง (เช่น dev server) ใช้ปุ่ม RUN แทน]`); try { process.kill(-ch.pid, 'SIGKILL'); } catch { ch.kill('SIGKILL'); } }, ms);
    ch.stdout.on('data', d => add(d.toString('utf8'))); ch.stderr.on('data', d => add(d.toString('utf8')));
    ch.on('close', code => { clearTimeout(t); ok({ out: out + (cut ? '\n…(ผลลัพธ์ยาวเกิน ตัดท้าย)' : ''), code: code ?? 1 }); });
    ch.on('error', e => { clearTimeout(t); ok({ out: 'Error: ' + e.message, code: 1 }); });
  });
  let now = ''; try { now = (await fs.readFile(pwdFile, 'utf8')).trim(); } catch { /* คำสั่งถูกตัด */ }
  const rel = now && (now === root || now.startsWith(root + path.sep)) ? path.relative(root, now) : path.relative(root, dir);
  const { files: after, skipped } = await scanFolder(root), skip = new Set(skipped), seen = new Set(after.map(f => f.path));
  const changed = after.filter(f => f.path !== '.kyber-term' && before.get(f.path) !== f.content).map(f => ({ path: f.path, content: f.content }));
  const deleted = [...before.keys()].filter(p => !seen.has(p) && !skip.has(p));
  return { code: r.code, out: r.out, ms: Date.now() - t0, cwd: rel.split(path.sep).join('/'), changed, deleted };
}
module.exports = { shExec };
