// เช็กแพ็กเกจก่อนเขียนโค้ด: ถาม npm และ PyPI ตรง ๆ ว่ามีจริงไหม รุ่นล่าสุดคืออะไร เลิกดูแลหรือยัง มีช่องโหว่ไหม ใช้ด้วยกันได้ไหม · ไม่เรียกโมเดล ไม่คิดเงิน
// 1) เครื่องมือ check_package ให้ AI เรียกเอง (แชต หน้า Code และ MCP ที่ /v1/mcp)
// 2) ตรวจเองหลัง AI แก้ package.json / requirements.txt หรือใส่ลิงก์ CDN: ตรวจเฉพาะเรื่องที่ผิดแน่ ๆ (ไม่มีแพ็กเกจ ไม่มีรุ่นนั้น ลิงก์ 404) · เว็บปลายทางไม่ตอบ = ไม่ตัดสิน
const UA = { 'user-agent': 'KyberBot/1.0 (+https://kyber.hypatir.dev/bot)' }, NPM = 'https://registry.npmjs.org/', PYPI = 'https://pypi.org/pypi/';
export const PKG_MAX = 10;
const hit = (url, init = {}, ms = 6000) => fetch(url, { ...init, headers: { ...UA, ...init.headers }, signal: AbortSignal.timeout(ms) });
const J = async (url, init, ms) => { const r = await hit(url, init, ms); if (r.status === 404) { await r.body?.cancel(); return null; } if (!r.ok) { await r.body?.cancel(); throw new Error('status ' + r.status); } return r.json(); };
const day = t => { const d = new Date(t); return Number.isNaN(+d) ? '' : d.toISOString().slice(0, 10); };
const short = (n, one = 'download') => `${n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : n} ${one}s a week`;
const years = t => (t ? (Date.now() - Date.parse(t)) / 31557600e3 : 0); // ปีที่ผ่านมาตั้งแต่ออกรุ่นล่าสุด
const line = (s, n = 160) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// ---------- รุ่น (semver เท่าที่ package.json ใช้) ----------
export const V = v => { const m = /^[v=\s]*(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([\w.-]+))?/.exec(String(v)); return m ? [+m[1], +(m[2] || 0), +(m[3] || 0), m[4] || ''] : null; };
export function cmp(a, b) {
  a = V(a); b = V(b); if (!a || !b) return 0;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  if (!a[3] || !b[3]) return a[3] ? -1 : b[3] ? 1 : 0; return a[3].localeCompare(b[3], 'en', { numeric: true });
}
/** รุ่น v อยู่ในช่วง r ไหม · อ่านช่วงไม่ออก (git, file, workspace, tag) = null */
export function satisfies(v, r) {
  r = String(r ?? '').trim(); if (!r || r === '*' || r === 'x' || r === 'latest') return true;
  if (/[:/]/.test(r)) return null; const at = V(v); if (!at) return null;
  const one = t => {
    const m = /^(\^|~|>=|<=|>|<|=)?\s*v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(-[\w.-]+)?(?:\+[\w.-]+)?$/.exec(t); if (!m) return null;
    const x = p => p === undefined || /[xX*]/.test(p), [, op = '', A, B, C, pre = ''] = m; if (x(A)) return true;
    const lo = `${A}.${x(B) ? 0 : B}.${x(C) ? 0 : C}${pre}`, up = op === '^' ? (+A || x(B) ? `${+A + 1}.0.0` : +B || x(C) ? `0.${+B + 1}.0` : `0.0.${+C + 1}`) : x(B) ? `${+A + 1}.0.0` : op === '~' || x(C) ? `${A}.${+B + 1}.0` : '';
    if (op === '>=') return cmp(v, lo) >= 0; if (op === '<') return cmp(v, lo) < 0; if (op === '>') return up && x(C) ? cmp(v, up) >= 0 : cmp(v, lo) > 0; if (op === '<=') return up && x(C) ? cmp(v, up) < 0 : cmp(v, lo) <= 0;
    return up ? cmp(v, lo) >= 0 && cmp(v, up) < 0 && !(at[3] && !pre && cmp(v, up.replace(/\d+$/, '') + '0-0') >= 0) : cmp(v, lo) === 0;
  };
  let known = false;
  for (const part of r.split('||')) {
    const t = part.trim().replace(/^(\S+)\s+-\s+(\S+)$/, '>=$1 <=$2').replace(/(\^|~|>=|<=|>|<|=)\s+/g, '$1').split(/\s+/).filter(Boolean), l = t.map(one);
    if (l.every(x => x === true)) return true; if (!l.includes(null)) known = true;
  }
  return known ? false : null;
}

// ---------- ชื่อที่ขอมา ----------
// ชื่อที่ import ไม่ตรงกับชื่อที่ติดตั้ง (Python): โมเดลมักสั่งติดตั้งชื่อที่ import
const PY = { cv2: 'opencv-python', pil: 'pillow', sklearn: 'scikit-learn', skimage: 'scikit-image', yaml: 'pyyaml', bs4: 'beautifulsoup4', dotenv: 'python-dotenv', jwt: 'pyjwt', crypto: 'pycryptodome', dateutil: 'python-dateutil', serial: 'pyserial', telegram: 'python-telegram-bot', discord: 'discord.py', docx: 'python-docx', pptx: 'python-pptx', fitz: 'pymupdf', googleapiclient: 'google-api-python-client', mysqldb: 'mysqlclient', magic: 'python-magic', git: 'gitpython', attr: 'attrs', usb: 'pyusb', slugify: 'python-slugify', multipart: 'python-multipart', jose: 'python-jose' };
const STD = new Set('os sys re json math random time datetime pathlib typing asyncio subprocess collections itertools functools logging sqlite3 csv hashlib threading unittest dataclasses enum io shutil tempfile urllib http socket uuid argparse contextlib decimal statistics string struct copy glob pickle secrets inspect abc base64 zipfile configparser html xml email queue multiprocessing concurrent traceback warnings textwrap heapq bisect operator platform signal ssl zoneinfo tomllib'.split(' '));
const NODE = new Set('fs path os http https crypto url util stream events child_process buffer net tls dns zlib readline querystring cluster worker_threads assert perf_hooks async_hooks timers vm v8 tty dgram string_decoder process module punycode'.split(' '));
/** 'npm:zod@^4' · 'pypi:fastapi==0.110' · '@tanstack/react-query@5' → { reg, name, want } · null = ไม่ใช่ชื่อแพ็กเกจ */
export function askedPkg(s, reg = '') {
  s = String(s ?? '').trim(); const m = /^(npm|pypi|pip|python|node|js)\s*:\s*/i.exec(s); if (m) { reg = /^(?:pypi|pip|python)$/i.test(m[1]) ? 'pypi' : 'npm'; s = s.slice(m[0].length); }
  const py = /^([A-Za-z0-9][\w.-]*)\s*(?:\[[\w,\s-]*\])?\s*((?:===?|>=|<=|~=|!=|<|>)[^;#]+)$/.exec(s); if (py && reg !== 'npm') return { reg: 'pypi', name: py[1], want: py[2].trim() };
  const n = /^((?:@[a-z0-9~-][\w.~-]*\/)?[A-Za-z0-9_][\w.-]*)(?:@(.+))?$/.exec(s.replace(/\[[\w,\s-]*\]$/, '')); if (!n || n[1].length > 200) return null;
  return { reg: n[1].startsWith('@') ? 'npm' : reg || 'npm', name: n[1], want: (n[2] || '').trim() };
}
const kept = new Map(), KEEP = 10 * 60e3; // ถามแพ็กเกจเดิมซ้ำในคำตอบเดียวกันบ่อย
export async function once(key, f) { const at = kept.get(key); if (at && Date.now() - at.t < KEEP) return at.v; const v = await f(); if (kept.size > 300) kept.clear(); kept.set(key, { t: Date.now(), v }); return v; }
export const forget = () => kept.clear();

// ---------- npm ----------
const npmPath = n => n.replace('/', '%2f'); export const npmDoc = (n, v = 'latest') => once(`n:${n}@${v}`, () => J(NPM + npmPath(n) + '/' + encodeURIComponent(v)));
/** รุ่นทั้งหมดที่ยังมีคนใช้ (รายการเล็กกว่าเอกสารเต็มของแพ็กเกจมาก) */
const npmVersions = n => once('nv:' + n, async () => Object.keys((await J('https://api.npmjs.org/versions/' + npmPath(n) + '/last-week').catch(() => null))?.downloads || {}).filter(v => /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(v)));
/** รุ่นที่ช่วงนี้จะติดตั้งจริง · null = ไม่มีรุ่นที่ตรง · undefined = บอกไม่ได้ */
export async function npmPick(name, want, latest) {
  if (!want || satisfies(latest, want)) return latest;
  if (/^[\w-]+$/.test(want) && !/^\d/.test(want)) return (await npmDoc(name, want))?.version ?? null; // แท็ก เช่น next, beta
  if (/^[v=]?\d+\.\d+\.\d+/.test(want)) return (await npmDoc(name, want.replace(/^[v=]+/, '')))?.version ?? null;
  const all = await npmVersions(name); if (!all.length || satisfies(latest, want) === null) return undefined;
  const fit = all.filter(v => satisfies(v, want) && (want.includes('-') || !V(v)?.[3])).sort(cmp); return fit.at(-1) ?? null;
}
async function npmOne({ name, want }) {
  const d = await npmDoc(name);
  if (!d) {
    const near = await J(`${NPM}-/v1/search?size=8&text=${encodeURIComponent(name.replace(/^@[^/]+\//, ''))}`).catch(() => null);
    return { name, ok: false, why: NODE.has(name) ? 'is built into Node.js: import it as node:' + name + ', do not install it' : 'does not exist on npm', near: (near?.objects || []).map(o => ({ n: o.package.name, w: o.downloads?.weekly || 0, d: line(o.package.description, 90) })).sort((a, b) => b.w - a.w).slice(0, 3) };
  }
  if (/-security/.test(d.version)) return { name, ok: false, why: NODE.has(name) ? `is built into Node.js: import it as node:${name}, do not install it` : 'is only an empty placeholder on npm (the real package was removed)', near: [] };
  const v = await npmPick(name, want, d.version), at = v && v !== d.version ? await npmDoc(name, v) : d;
  const [dl, when] = await Promise.all([J('https://api.npmjs.org/downloads/point/last-week/' + name).catch(() => null), d.dist?.tarball?.startsWith(NPM) ? hit(d.dist.tarball, { method: 'HEAD' }).then(r => day(r.headers.get('last-modified'))).catch(() => '') : '']);
  return { name, ok: v !== null, why: v === null ? `has no version that matches ${want}` : '', latest: d.version, use: v || d.version, want, when, old: line(at?.deprecated || (v !== null && d.deprecated), 260), week: dl?.downloads, node: at?.engines?.node || '', esm: at?.type === 'module' && !JSON.stringify(at.exports || '').includes('"require"'), types: !!(at?.types || at?.typings || JSON.stringify(at?.exports || '').includes('"types"')), peers: at?.peerDependencies || {}, opt: Object.keys(at?.peerDependenciesMeta || {}).filter(k => at.peerDependenciesMeta[k]?.optional), about: line(d.description, 110) };
}
/** ช่องโหว่ที่ประกาศแล้วของรุ่นที่จะใช้ (รายการของ npm เอง) */
async function npmHoles(list) {
  const l = list.filter(p => p.ok && p.use); if (!l.length) return {};
  return await J(NPM + '-/npm/v1/security/advisories/bulk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(l.map(p => [p.name, [p.use]]))) }).catch(() => null) || {};
}

// ---------- PyPI ----------
export const pyDoc = (n, v) => once(`p:${n.toLowerCase()}@${v || ''}`, () => J(`${PYPI}${encodeURIComponent(n)}/${v ? encodeURIComponent(v) + '/' : ''}json`, undefined, 9000).then(d => d && { info: { ...d.info, description: '' }, at: day(d.urls?.[0]?.upload_time_iso_8601), holes: (d.vulnerabilities || []).filter(x => !x.withdrawn).map(x => ({ id: (x.aliases || []).find(a => /^CVE/.test(a)) || x.id, fix: x.fixed_in || [] })), vers: v ? null : Object.entries(d.releases || {}).filter(([, f]) => f?.some(x => !x.yanked)).map(([k]) => k) }));
export const pyCmp = (a, b) => { const p = s => String(s).split(/[.+-]/).map(x => parseInt(x, 10) || 0), x = p(a), y = p(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
export function pySatisfies(v, want) {
  return String(want || '').split(',').map(s => s.trim()).filter(Boolean).every(s => {
    const m = /^(===?|>=|<=|~=|!=|<|>|)\s*([\w.*+-]+)$/.exec(s); if (!m) return true; const [, op, w] = m, base = w.replace(/\.\*$/, ''), under = (`${v}.`).startsWith(base + '.');
    if (w.endsWith('.*')) return op === '!=' ? !under : under; const c = pyCmp(v, w);
    return op === '>=' ? c >= 0 : op === '<=' ? c <= 0 : op === '<' ? c < 0 : op === '>' ? c > 0 : op === '!=' ? c !== 0 : op === '~=' ? c >= 0 && (`${v}.`).startsWith(w.split('.').slice(0, -1).join('.') + '.') : c === 0;
  });
}
async function pyOne({ name, want }) {
  const low = name.toLowerCase().replaceAll('_', '-'), real = PY[name.toLowerCase()];
  if (STD.has(name) && !real) return { name, ok: false, why: 'is part of the Python standard library: import it, do not install it', near: [] };
  if (real && real !== low) return { name, ok: false, why: `is the import name; the package to install is ${real}`, near: [{ n: real, w: 0, d: '' }] };
  const d = await pyDoc(name); if (!d) return { name, ok: false, why: 'does not exist on PyPI', near: [] };
  const i = d.info, pre = v => /(?:a|b|rc|dev)\d*/i.test(v), fit = want ? d.vers.filter(v => pySatisfies(v, want) && (!pre(v) || want.includes(v))).sort(pyCmp) : [i.version], use = fit.at(-1) || null, at = use && use !== i.version ? await pyDoc(name, use).catch(() => null) : d;
  const dead = (i.classifiers || []).some(c => /Inactive/.test(c)) ? 'marked inactive by its author' : '';
  return { name: i.name || name, ok: !!use, why: use ? '' : `has no version that matches ${want}`, latest: i.version, use: use || i.version, want, when: d.at, old: at?.info?.yanked ? 'this version was withdrawn: ' + line(at.info.yanked_reason || 'no reason given') : dead, py: at?.info?.requires_python || '', holes: (at?.holes || []).map(h => ({ id: h.id, fix: h.fix.find(v => v.split('.')[0] === String(use).split('.')[0]) || h.fix.at(-1) || '' })), about: line(i.summary, 110) };
}

// ---------- รวมคำตอบ ----------
/** peerDependencies ของแพ็กเกจหนึ่งไม่ตรงกับอีกตัวที่ถามมาพร้อมกัน */
export function clashes(list) {
  const by = new Map(list.filter(p => p.reg === 'npm' && p.ok).map(p => [p.name, p])), out = [];
  for (const p of by.values()) for (const [dep, range] of Object.entries(p.peers || {})) { const x = by.get(dep); if (x && satisfies(x.use, range) === false) out.push(`${p.name}@${p.use} needs ${dep} ${range}, but ${dep} here is ${x.use}`); }
  return out;
}
export function pkgText(p) {
  const at = p.reg === 'npm' ? 'npm' : 'PyPI';
  if (p.err) return `- ${at} ${p.name}: could not be checked now (${at} did not answer)`;
  if (!p.ok) return `- ${at} ${p.name}: NOT USABLE, it ${p.why}${p.latest ? `; latest is ${p.latest}${p.when ? ` (${p.when})` : ''}` : ''}${p.near?.length ? '. Closest: ' + p.near.map(x => `${x.n}${x.w ? ` (${short(x.w)})` : ''}${x.d ? ': ' + x.d : ''}`).join(' | ') : ''}`;
  const o = [`latest ${p.latest}${p.when ? ` (${p.when})` : ''}`, p.use !== p.latest && `${p.want} installs ${p.use}`, p.week != null && short(p.week), p.py && `Python ${p.py}`, p.node && `Node ${p.node}`, p.esm && 'ESM only (import, not require)', p.reg === 'npm' && !p.types && 'no bundled types'].filter(Boolean);
  const peers = Object.entries(p.peers || {}).filter(([k]) => !p.opt?.includes(k)).slice(0, 6).map(([k, v]) => `${k} ${v}`);
  return `- ${at} ${p.name}: ${o.join(', ')}${peers.length ? `; needs ${peers.join(', ')}` : ''}${p.old ? `\n  DEPRECATED: ${p.old}` : years(p.when) >= 2 ? `\n  NOT MAINTAINED? No release for ${Math.floor(years(p.when))} years: look for its successor before using it in new code.` : ''}${p.holes?.length ? `\n  KNOWN SECURITY HOLES in ${p.use}: ${p.holes.slice(0, 3).map(h => `${h.id}${h.fix ? ` (fixed in ${h.fix})` : ''}`).join('; ')}${p.holes.length > 3 ? ` and ${p.holes.length - 3} more` : ''}` : ''}${p.week != null && p.week < 200 ? '\n  Hardly anyone uses this package: make sure it is the one you mean.' : ''}${p.about ? `\n  ${p.about}` : ''}`;
}
/** เช็กหลายแพ็กเกจพร้อมกัน → { text, list, bad } */
export async function checkPackages({ packages, registry } = {}) {
  const raw = (Array.isArray(packages) ? packages : String(packages || '').split(/[\s,]+/)).map(x => typeof x === 'string' ? x : x?.name ? `${x.name}${x.version ? '@' + x.version : ''}` : '').filter(Boolean), reg = /py|pip/i.test(String(registry || '')) ? 'pypi' : 'npm';
  const ask = [...new Map(raw.map(s => askedPkg(s, reg)).filter(Boolean).map(p => [`${p.reg}:${p.name}@${p.want}`, p])).values()].slice(0, PKG_MAX);
  if (!ask.length) return { text: 'Error: give at least one package name, for example ["react@19", "pypi:fastapi"].', list: [], bad: 0 };
  const list = await Promise.all(ask.map(p => (p.reg === 'npm' ? npmOne : pyOne)(p).then(r => ({ ...r, reg: p.reg }), e => ({ reg: p.reg, name: p.name, err: String(e.message || e).slice(0, 80) }))));
  const holes = await npmHoles(list.filter(p => p.reg === 'npm')); for (const p of list) if (p.reg === 'npm' && holes[p.name]) p.holes = holes[p.name].map(h => ({ id: `${line(h.title, 90)} (${h.severity})`, fix: /<=?\s*([\d.]+)$/.exec(h.vulnerable_versions)?.[0].startsWith('<=') ? '' : /<\s*([\d.]+)$/.exec(h.vulnerable_versions)?.[1] || '' }));
  const fight = clashes(list), bad = list.filter(p => !p.err && (!p.ok || p.old)).length;
  return { list, bad, text: `Checked just now with the registries (${day(Date.now())}):\n${list.map(pkgText).join('\n')}${fight.length ? `\nDO NOT FIT TOGETHER: ${fight.join('; ')}. Pick versions that match.` : ''}${raw.length > ask.length && ask.length === PKG_MAX ? `\nOnly the first ${PKG_MAX} were checked.` : ''}` };
}
export const pkgTool = { type: 'function', function: { name: 'check_package', description: 'Ask npm or PyPI right now about packages: do they exist, latest version, deprecated, known security holes, required Node/Python, and whether they fit together. Call it once with all names before you add dependencies or write install commands for packages you are not certain about. A plain pip install of a well-known one (requests, pillow) needs no check.', parameters: { type: 'object', properties: { packages: { type: 'array', items: { type: 'string' }, description: `Up to ${PKG_MAX} names, version optional: "react@19", "@tanstack/react-query", "pypi:fastapi==0.115"` }, registry: { type: 'string', enum: ['npm', 'pypi'], description: 'For names without a prefix (default npm)' } }, required: ['packages'] } } };

// ---------- ตรวจเองหลัง AI แก้ไฟล์ ----------
const LINK = /https:\/\/(?:cdn\.jsdelivr\.net\/(?:npm|gh)|unpkg\.com|cdnjs\.cloudflare\.com\/ajax\/libs|esm\.sh)\/[^\s"'`<>)\\]+/g;
/** ลิงก์ CDN ที่ปลายทางตอบว่าไม่มี (404) */
export async function deadLinks(text, max = 10) {
  const l = [...new Set(String(text || '').match(LINK) || [])].filter(u => !/[${}]/.test(u)).slice(0, max);
  return (await Promise.all(l.map(u => once('l:' + u, () => hit(u, { method: 'HEAD', redirect: 'follow' }, 4000).then(r => r.status)).then(s => (s === 404 ? u : ''), () => '')))).filter(Boolean);
}
export function depsOf(path, text) {
  if (/(^|\/)package\.json$/.test(path)) { try { const p = JSON.parse(text); return Object.entries({ ...p.dependencies, ...p.devDependencies }).filter(([, v]) => typeof v === 'string' && !/[:/]/.test(v)).map(([name, want]) => ({ reg: 'npm', name, want })); } catch { return []; } }
  if (/(^|\/)requirements[\w.-]*\.txt$/.test(path)) return text.split('\n').map(s => s.replace(/\s+#.*$|^#.*$/, '').split(';')[0].trim()).filter(s => s && !/^-|:\/\/|@/.test(s)).map(s => askedPkg(s, 'pypi')).filter(Boolean);
  return [];
}
/** ปัญหาแพ็กเกจของไฟล์ที่ AI แก้ในคำตอบนี้ · before = รายการเดิมของไฟล์ (ตรวจเฉพาะที่เพิ่มหรือเปลี่ยน) */
export async function wrongDeps(files, touched, before = new Map()) {
  const out = [], jobs = [];
  for (const p of touched) {
    const t = files.get(p); if (typeof t !== 'string' || t.startsWith('data:')) continue;
    const had = new Set(depsOf(p, before.get(p) || '').map(d => d.name + '@' + d.want));
    for (const d of depsOf(p, t).filter(x => !had.has(x.name + '@' + x.want)).slice(0, 25)) jobs.push(depWrong(d).then(w => w && out.push(`${p}: ${w}`), () => 0));
    if (/\.(?:html?|m?jsx?|tsx?|vue|svelte)$/i.test(p)) jobs.push(deadLinks(t, 8).then(l => out.push(...l.map(u => `${p}: this link answers 404 (no such file or version): ${u}`))));
  }
  await Promise.all(jobs); return out.slice(0, 8);
}
async function depWrong({ reg, name, want }) {
  if (reg === 'npm') { const d = await npmDoc(name); if (!d) return `the package "${name}" does not exist on npm`; return want && await npmPick(name, want, d.version) === null ? `"${name}" has no version that matches "${want}" (latest is ${d.version})` : ''; }
  const p = await pyOne({ name, want }); return p.ok ? '' : `"${name}" ${p.why}${p.latest ? ` (latest is ${p.latest})` : ''}`;
}
