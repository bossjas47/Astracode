// หลายงานพร้อมกันในโฟลเดอร์เดียวของลูกค้า: แต่ละงานได้สำเนาของตัวเอง แล้วเอาเฉพาะไฟล์ที่งานนั้นแก้กลับเข้าโฟลเดอร์จริงตอนเสร็จ
// · ไม่เขียนทับสิ่งที่คนอื่นแก้ระหว่างทาง: แก้คนละบรรทัด = รวมกัน · บรรทัดเดียวกัน = โฟลเดอร์จริงคงเดิม เก็บฉบับของงานไว้ข้าง ๆ (.kyber/dex-<id>/)
// · งานไม่จบหรือถูกหยุด = โฟลเดอร์จริงไม่เปลี่ยน · แพ็กเกจที่ติดตั้งแล้วใช้ตัวเดิมผ่านลิงก์ ไม่คัดลอก
'use strict';
const fs = require('fs/promises'), path = require('path'), crypto = require('crypto');
const { execFile } = require('child_process');
const { lineDiff } = require('./codekit');

const LINKED = /^(node_modules|\.venv|venv|vendor)$/, SKIP = /^(\.git|\.next|\.nuxt|\.cache|\.turbo|\.parcel-cache|\.pytest_cache|__pycache__|coverage|target|\.gradle|\.kyber-tmp)$/;
const MAX_FILES = 12000, MAX_BYTES = 3e8, HOLD = '.kyber';
const fwd = p => p.split(path.sep).join('/'), sha = b => crypto.createHash('sha1').update(b).digest('base64');
const own = p => !!p && !p.startsWith('..') && !path.isAbsolute(p) && !p.split('/').some(x => LINKED.test(x) || x === '.git'); // ในแพ็กเกจที่ลิงก์ไว้ = ของจริง ห้ามเขียนผ่านลิงก์
const git = (cwd, args, timeout = 30e3) => new Promise(ok => execFile('git', args, { cwd, timeout, windowsHide: true, maxBuffer: 5e6 }, (e, out) => ok({ code: e ? 1 : 0, out: String(out || '') })));

/** กี่งานพร้อมกันได้บนเครื่องนี้ · เครื่อง 16 GB รายงานจริงราว 15.x */
function howMany(totalBytes, want = 0) { const g = totalBytes / 2 ** 30, top = g < 7 ? 1 : g < 14.5 ? 2 : 3; return want > 0 ? Math.min(3, Math.floor(want)) : top; }
/** งานที่ต้องทำในโฟลเดอร์จริง: commit / push / สลับกิ่ง มีผลเฉพาะ git ของโฟลเดอร์จริง */
const needsFolder = task => /\b(?:git|commit(?:s|ted)?|push(?:es|ed)?|branch(?:es)?|rebase|stash|pull request)\b|คอมมิต|พุช/i.test(String(task || ''));

/** เดินทุกไฟล์ (รวมโฟลเดอร์ที่ขึ้นต้นด้วยจุด) · บอกโฟลเดอร์แพ็กเกจกับลิงก์แยก */
async function scan(root, on, rel = '') {
  for (const it of await fs.readdir(path.join(root, rel), { withFileTypes: true }).catch(() => [])) {
    const p = rel ? path.join(rel, it.name) : it.name;
    if (it.isSymbolicLink()) { if (!LINKED.test(it.name)) await on.link?.(p); continue; }
    if (it.isDirectory()) { if (SKIP.test(it.name) || (rel === HOLD && /^dex-/.test(it.name))) continue; if (LINKED.test(it.name)) { await on.pack?.(p); continue; } if (await scan(root, on, p) === false) return false; } else if (it.isFile() && await on.file(p) === false) return false;
  } return true;
}

/** สร้างสำเนา → lane · โปรเจกต์ใหญ่เกิน = null (คนเรียกให้งานนั้นรอทำในโฟลเดอร์จริง)
 *  before() = Map(พาธ → เนื้อหา | null) ของไฟล์ที่งานในโฟลเดอร์จริงกำลังแก้ค้างอยู่: สำเนาเริ่มจากของก่อนแก้ · ถามหลังคัดลอกเสร็จ เพราะงานนั้นอาจเพิ่งแก้ระหว่างที่คัดลอก */
async function openLane(root, dir, { before = () => new Map(), maxFiles = MAX_FILES, maxBytes = MAX_BYTES } = {}) {
  const lane = { root: path.resolve(root), dir: path.resolve(dir), base: new Map(), before: new Map(), links: [], git: false }; await drop(lane); await fs.mkdir(path.dirname(lane.dir), { recursive: true });
  const top = await git(root, ['rev-parse', '--show-cdup'], 8e3), files = [], packs = [], links = [], modes = new Map(); let size = 0;
  const fits = await scan(lane.root, { link: p => { links.push(p); }, pack: p => { packs.push(p); }, file: async p => { const st = await fs.stat(path.join(lane.root, p)).catch(() => null); if (!st) return; files.push(p); modes.set(p, st.mode); size += st.size; return files.length <= maxFiles && size <= maxBytes; } });
  if (fits === false) return null;
  if (!top.code && !top.out.trim()) lane.git = !(await git(root, ['clone', '--shared', '--no-checkout', '-q', '-c', 'core.longpaths=true', lane.root, lane.dir], 60e3)).code; // ประวัติ git อ่านได้ครบ แต่ commit ในสำเนาไม่แตะ git ของลูกค้า
  await fs.mkdir(lane.dir, { recursive: true });
  try {
    for (let i = 0; i < files.length; i += 40) await Promise.all(files.slice(i, i + 40).map(async p => {
      const to = path.join(lane.dir, p), b = await fs.readFile(path.join(lane.root, p)).catch(() => null); if (!b) return; await fs.mkdir(path.dirname(to), { recursive: true });
      await fs.writeFile(to, b, { mode: modes.get(p) }); lane.base.set(fwd(p), sha(b));
    }));
    lane.before = new Map([...before()].filter(([p]) => own(p))); for (const [p, was] of lane.before) { const to = path.join(lane.dir, p); if (was) { await fs.mkdir(path.dirname(to), { recursive: true }); await fs.writeFile(to, was); lane.base.set(p, sha(was)); } else { await fs.rm(to, { force: true }); lane.base.delete(p); } }
    for (const p of packs) { const to = path.join(lane.dir, p); await fs.mkdir(path.dirname(to), { recursive: true }); await fs.symlink(path.join(lane.root, p), to, 'junction').then(() => lane.links.push(p), () => {}); }
    for (const p of links) { const t = await fs.readlink(path.join(lane.root, p)).catch(() => ''); if (t) { await fs.mkdir(path.dirname(path.join(lane.dir, p)), { recursive: true }); await fs.symlink(t, path.join(lane.dir, p)).catch(() => {}); } }
    if (lane.git) { await fs.copyFile(path.join(lane.root, '.git', 'info', 'exclude'), path.join(lane.dir, '.git', 'info', 'exclude')).catch(() => {}); await git(lane.dir, ['remote', 'set-url', '--push', 'origin', 'the-real-folder-only'], 8e3); await git(lane.dir, ['reset', '-q'], 60e3); }
  } catch (e) { await drop(lane); throw e; }
  return lane;
}

/** รวมสองฉบับที่แก้จากต้นฉบับเดียวกัน · แตะบรรทัดเดียวกันหรือติดกัน = null */
function merge3(base, mine, theirs) {
  const o = base.split('\n'), a = mine.split('\n'), b = theirs.split('\n'), cut = (from, side) => ([x, y, u, v]) => ({ x, y, put: from.slice(u, v), side });
  const all = [...lineDiff(o, a).map(cut(a, 0)), ...lineDiff(o, b).map(cut(b, 1))].sort((p, q) => p.x - q.x || p.y - q.y || p.side - q.side), out = []; let at = 0, last = null;
  for (const h of all) {
    if (last && last.side !== h.side && last.x === h.x && last.y === h.y && last.put.join('\n') === h.put.join('\n')) continue; // แก้เหมือนกัน
    if (last && last.side !== h.side && h.x <= last.y) return null;
    if (h.x < at) return null; out.push(...o.slice(at, h.x), ...h.put); at = h.y; last = h;
  }
  return [...out, ...o.slice(at)].join('\n');
}

/** ไฟล์ที่งานในสำเนาเปลี่ยนไปจากตอนเริ่ม → [{ p, buf | null }] · also = ไฟล์ที่เครื่องมือแก้ (อยู่ในโฟลเดอร์ที่ปกติไม่เดินก็นับ) */
async function changed(lane, also = []) {
  const now = new Map(), bad = new Set(), read = async p => { const rel = fwd(p); if (now.has(rel)) return; const b = await fs.readFile(path.join(lane.dir, p)).catch(e => { if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') bad.add(rel); return null; }); if (b) now.set(rel, b); };
  if (!await fs.stat(lane.dir).then(s => s.isDirectory(), () => false)) return { list: [], gone: 0 };
  const files = []; await scan(lane.dir, { file: p => { files.push(p); } }); for (let i = 0; i < files.length; i += 40) await Promise.all(files.slice(i, i + 40).map(read));
  for (const p of also) if (own(p)) await read(p);
  const list = [], gone = []; for (const [p, buf] of now) if (lane.base.get(p) !== sha(buf)) list.push({ p, buf }); for (const p of lane.base.keys()) if (!now.has(p) && !bad.has(p)) gone.push(p);
  const wild = gone.length > 20 && gone.length > lane.base.size * .3; // หายไปเกือบทั้งโปรเจกต์ = สำเนาพัง ไม่ใช่ความตั้งใจ: ไม่ลบของจริงตาม
  if (!wild) for (const p of gone) list.push({ p, buf: null }); return { list, gone: wild ? gone.length : 0 };
}
const put = async (file, buf, from) => { await fs.mkdir(path.dirname(file), { recursive: true }); if (from) await fs.copyFile(from, file); else await fs.writeFile(file, buf); };
const beside = (lane, id) => path.join(lane.root, HOLD, 'dex-' + id);

/** งานเสร็จ: เอาไฟล์ที่แก้กลับเข้าโฟลเดอร์จริง → { wrote, merged, kept, gone, packs } · hist = ประวัติแก้ไฟล์ของ Workspace ในสำเนา (ต้นฉบับสำหรับรวม) */
async function bring(lane, id, hist = []) {
  const first = new Map(); for (const h of hist) { const p = fwd(path.relative(lane.dir, h.a)); if (!first.has(p)) first.set(p, h.buf); } const { list, gone } = await changed(lane, [...first.keys()]), out = { wrote: [], merged: [], kept: [], clash: [], gone, packs: false }; // clash = ไฟล์ข้อความที่ชนกัน งานเดิมรวมเองต่อได้
  const text = b => b && b.length < 2e6 && !b.includes(0) ? b.toString('utf8') : null;
  for (const { p, buf } of list) {
    const real = path.join(lane.root, p), cur = await fs.readFile(real).catch(e => e.code === 'ENOENT' ? null : undefined), was = lane.base.get(p), now = cur ? sha(cur) : cur === null ? null : undefined;
    if (cur && buf && cur.equals(buf)) { out.wrote.push(p); continue; } if (cur === null && buf === null) continue;
    try {
      if (now === (was ?? null)) { if (buf === null) await fs.rm(real, { force: true }); else await put(real, buf, path.join(lane.dir, p)); out.wrote.push(p); continue; }
      const o = [first.get(p), lane.before.get(p)].find(b => b && sha(b) === was), m = cur && buf && o && [o, buf, cur].every(b => text(b) !== null) ? merge3(text(o), text(buf), text(cur)) : null;
      if (m !== null) { await put(real, Buffer.from(m, 'utf8')); out.wrote.push(p); out.merged.push(p); continue; }
    } catch { /* ไฟล์ถูกโปรแกรมอื่นจับอยู่: เก็บไว้ข้าง ๆ */ }
    if (buf) await put(path.join(beside(lane, id), p), buf).catch(() => {}); out.kept.push(p); if (cur && buf && text(buf) !== null && text(cur) !== null) out.clash.push(p);
  }
  for (const p of lane.links) if (path.basename(p) === 'node_modules' && await fs.lstat(path.join(lane.dir, p)).then(s => s.isDirectory(), () => false)) out.packs = true; // npm เปลี่ยนลิงก์เป็นโฟลเดอร์จริง = งานนี้ติดตั้งแพ็กเกจเพิ่ม
  return out;
}
/** ไฟล์ที่ชนกัน: สำเนาเริ่มใหม่จากโฟลเดอร์จริงตอนนี้ ฉบับของงานอยู่ที่ .kyber/dex-<id>/ ในสำเนาด้วย → งานเดิมรวมเองต่อได้ แล้วเรียก bring อีกรอบ */
async function refresh(lane, id) {
  const real = new Map(), files = []; await scan(lane.root, { file: p => { files.push(p); } });
  for (let i = 0; i < files.length; i += 40) await Promise.all(files.slice(i, i + 40).map(async p => {
    const rel = fwd(p), b = await fs.readFile(path.join(lane.root, p)).catch(() => null); if (!b) return; const h = sha(b); real.set(rel, h); if (lane.base.get(rel) === h) return; // ไม่มีใครแก้
    await put(path.join(lane.dir, p), b); lane.base.set(rel, h); lane.before.set(rel, b);
  }));
  for (const p of [...lane.base.keys()]) if (!real.has(p) && !await fs.access(path.join(lane.root, p)).then(() => true, () => false)) { await fs.rm(path.join(lane.dir, p), { force: true }); lane.base.delete(p); lane.before.delete(p); }
  await fs.cp(beside(lane, id), path.join(lane.dir, HOLD, 'dex-' + id), { recursive: true }).catch(() => {});
}
/** รวมเสร็จแล้ว: ฉบับที่เก็บไว้ข้าง ๆ ไม่ต้องใช้อีก เหลือเฉพาะไฟล์ที่ยังรวมไม่ได้ */
async function clear(lane, id, keep = []) {
  const box = beside(lane, id); if (!keep.length) return fs.rm(box, { recursive: true, force: true }).catch(() => {});
  const old = []; await (async function walk(rel) { for (const it of await fs.readdir(path.join(box, rel), { withFileTypes: true }).catch(() => [])) { const p = rel ? path.join(rel, it.name) : it.name; if (it.isDirectory()) await walk(p); else if (!keep.includes(fwd(p))) old.push(p); } })('');
  for (const p of old) await fs.rm(path.join(box, p), { force: true }).catch(() => {});
}
/** งานไม่จบ: โฟลเดอร์จริงคงเดิม เก็บสิ่งที่ทำค้างไว้ข้าง ๆ → รายชื่อไฟล์ */
async function aside(lane, id, hist = []) {
  const { list } = await changed(lane, hist.map(h => fwd(path.relative(lane.dir, h.a)))), out = []; for (const { p, buf } of list) if (buf) await put(path.join(beside(lane, id), p), buf).then(() => out.push(p), () => {}); return out;
}
/** ทำต่อจากงานที่ไม่จบ: เอาไฟล์ที่เก็บไว้ข้าง ๆ (aside) มาวางในสำเนาใหม่ · นับเป็นของที่งานนี้แก้ จึงเข้าโฟลเดอร์จริงพร้อมกันตอนเสร็จ */
async function pickUp(lane, from) { const box = beside(lane, +from); await fs.cp(box, lane.dir, { recursive: true, filter: s => { const p = fwd(path.relative(box, s)); return !p || own(p); } }).catch(e => { if (e.code !== 'ENOENT') throw e; }); }
/** ลบสำเนา: ถอดลิงก์แพ็กเกจก่อนเสมอ ของจริงต้องไม่หายตาม */
async function drop(lane) {
  for (const p of lane.links) await fs.unlink(path.join(lane.dir, p)).catch(() => fs.rmdir(path.join(lane.dir, p)).catch(() => {}));
  await fs.rm(lane.dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }).catch(() => {}); // Windows: โปรแกรมที่เพิ่งจบยังจับไฟล์อยู่ครู่หนึ่ง
}
/** สำเนาที่ค้างจากแอปที่ปิดกลางงาน */
async function sweepLanes(dir) { for (const n of await fs.readdir(dir).catch(() => [])) { const d = path.join(dir, n), links = []; await (async function find(rel, deep) { for (const it of await fs.readdir(path.join(d, rel), { withFileTypes: true }).catch(() => [])) { const p = path.join(rel, it.name); if (it.isSymbolicLink()) links.push(p); else if (it.isDirectory() && deep < 8 && it.name !== '.git') await find(p, deep + 1); } })('', 0); await drop({ dir: d, links }); } }
/** คำสั่งติดตั้งแพ็กเกจของโฟลเดอร์จริง หลังงานในสำเนาเพิ่มแพ็กเกจ */
async function installer(root) { for (const [f, c] of [['pnpm-lock.yaml', 'pnpm install'], ['yarn.lock', 'yarn install'], ['bun.lock', 'bun install'], ['bun.lockb', 'bun install'], ['package.json', 'npm install --no-audit --no-fund']]) if (await fs.access(path.join(root, f)).then(() => true, () => false)) return c; return ''; }

module.exports = { howMany, needsFolder, openLane, bring, refresh, clear, aside, pickUp, drop, merge3, installer, sweepLanes, changed, fwd };
