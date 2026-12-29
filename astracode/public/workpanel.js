/* global $, APPR, APPR_RES, ART_RE, BG_RES, FILE_RE, GF_RE, GF_T, KD_CHECK, KD_RE, L4, LOC, PC_RES, PY_RES, REF_RE, UF_RE, UI1, V1, WKS:writable, agArg, agDiffN, agName, api, approveHTML, artMark, askAnswer, askHTML, attImgsOf, bgIcon, bgTime, bgWord, chat, colL, copy, curMode, esc, fileSheet, hideAsks, ic, me, memorySheet, noAttImgs, num, openArtifact, parseAsk, parseTools, send, site, siteList, siteOf, sitePublish, siteStack, sourcesUsed, tok, toast, ufDownload, ufIcon, ufLabel, ufOpen, wkAll, wkDetail, wkDraw, wkInfo, wkLog, wkNo, wkOf, wkRow, wkSec, wkSpan, wkWait, wkWord */
// แถบงาน: แผงด้านขวาของหน้าแชต (แผงเดียวกับที่เปิด Artifact และไฟล์) มี 4 แท็บ คือ ผลงาน ไฟล์ แผน แหล่งข้อมูล
// ทุกอย่างอ่านจาก chat.msgs ที่หน้านี้มีอยู่แล้ว ไม่มี API ใหม่ · แท็บที่ยังไม่มีของไม่ขึ้น คุยธรรมดาจึงไม่มีทั้งแผงและปุ่ม
// โครงประกอบตอน mount() โดยย้ายของเดิมใน #canvas ไปไว้ในแท็บผลงาน · หน้าตาเดิม (?ui=4) ไม่มีแถบนี้ ทุกฟังก์ชันจึงไม่ทำอะไร
window.WP = (() => {
  const TABS = { out: ['ผลงาน', 'Output'], files: ['ไฟล์', 'Files'], plan: ['แผน', 'Plan'], src: ['แหล่งข้อมูล', 'Sources'] }, KEYS = Object.keys(TABS);
  const WIDE = matchMedia('(min-width: 1200px)'), DESK = matchMedia('(min-width: 900px)'), calm = matchMedia('(prefers-reduced-motion: reduce)'), OUT = 'cubic-bezier(.2, .8, .2, 1)';
  /** ขั้นที่เป็นงานจริง = แผงเปิดเอง · คิด ค้นเว็บ อ่าน จำ และใช้แอป ไม่นับ: ถามคำตอบเดียวต้องไม่มีแผงเด้ง */
  const WORK = /^(?:page|file|write|edit|del|all|python|test|tests|see|use|match|api|sql|sec|pics|speed|stress|mig|manual|hook|scene|lib3d|glb|print3d|make3d|sheet|cmp|form|bill|deck|word|dash|refs|merge|stats|join|thesis|pdf|photo|rota)$/;
  const TEST = /^(?:test|tests|use|match|api|sql|sec|pics|speed|stress|mig|scene|glb|errs|chk|cite|sheet|deck|refs|thesis|rota)$/, QUIET = /^(?:think|words)$/, EDITS = /^(?:edit_file|write_file|multi_edit)$/;
  const LANG = { js: 'JavaScript', javascript: 'JavaScript', mjs: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript', jsx: 'React', tsx: 'React', py: 'Python', python: 'Python', html: 'HTML', svg: 'SVG', css: 'CSS', scss: 'CSS', sql: 'SQL', sh: 'Shell', bash: 'Shell', json: 'JSON', java: 'Java', kt: 'Kotlin', kotlin: 'Kotlin', swift: 'Swift', go: 'Go', rs: 'Rust', rust: 'Rust', php: 'PHP', rb: 'Ruby', ruby: 'Ruby', c: 'C', cpp: 'C++', 'c++': 'C++', cs: 'C#', csharp: 'C#', dart: 'Dart', yaml: 'YAML', yml: 'YAML', xml: 'XML', vue: 'Vue', svelte: 'Svelte', lua: 'Lua', r: 'R' };
  const blank = () => ({ tab: 'out', pick: false, shut: false, live: '', cv: null, mark: '', top: null, jobs: 0, run: 0, open: new Set(), more: new Set(), full: new Map(), base: new Map(), cell: null, from: null, shown: false });
  let S = blank(), T = 0, MEMS = null, memAt = 0;
  let RN = 0, PIECES = {}, linkAt = 0; const memo = new WeakMap(), D = new Map(), GOT = new Map(), KIN = new Map();
  const on = () => typeof UI1 !== 'undefined' && UI1 && !!$('#canvas > .wp-body'), lines = t => String(t ?? '').replace(/\r/g, '').split('\n');

  // ---------- อ่านแชต ----------
  const isAuto = m => { const c = m.content || ''; return [BG_RES, PY_RES, APPR_RES, PC_RES].some(p => c.startsWith(p)) || KD_CHECK.test(c); };
  /** งาน = คำสั่งของลูกค้าหนึ่งข้อความ กับทุกคำตอบ (ans) และผลที่ระบบส่งกลับให้ AI (res) จนถึงคำสั่งถัดไป */
  function jobs() {
    const out = []; let j = null;
    chat.msgs.forEach((m, i) => { const you = m.role === 'user' && !m.steer && !isAuto(m); if (you || !j) out.push(j = { i, m: you ? m : null, ans: [], res: [] }); if (!you) (m.role === 'user' ? j.res : j.ans).push({ m, i }); });
    return out;
  }
  /** ของที่อยู่ในข้อความเดียว · จำไว้จนกว่าข้อความจะยาวขึ้น */
  function read(m) {
    const c = String(m.content || ''), key = c.length + (m.streaming ? 's' : ''), had = memo.get(m); if (had?.key === key) return had;
    const r = { key, n: ++RN, arts: [], ufs: [], gfs: [], dls: [], made: [], code: [], asks: [], approves: [], py: [], att: [], pics: [], say: '' }; memo.set(m, r);
    if (c.includes('[[')) {
      for (const x of c.matchAll(ART_RE)) r.arts.push({ id: +x[1], v: +x[2], name: x[3] }); for (const x of c.matchAll(UF_RE)) r.ufs.push({ id: +x[1], v: +x[2], name: x[3] });
      for (const x of c.matchAll(GF_RE)) r.gfs.push({ ref: x[1], name: x[2], pic: /^\/api\/img\/[\w/.-]+$/.test(x[3]) ? x[3] : '' });
    }
    if (m.role === 'user') {
      const all = [...c.matchAll(FILE_RE)].map((f, k) => ({ k, name: f[1], text: f[2], ref: REF_RE.exec(f[2])?.[1] }));
      if (isAuto(m)) { r.made = all.filter(f => f.ref); return r; }
      r.att = all; r.pics = m.imgs || attImgsOf(c); r.say = noAttImgs(c).replace(KD_RE, '').replace(FILE_RE, '').replace(/^🎨 /, '').trim(); if (r.say.includes('```')) r.code = fences(r.say); return r;
    }
    const p = parseTools(c); r.dls = p.files.map((f, k) => ({ name: f.name, k })); r.approves = p.approves; r.py = p.py; r.code = fences(p.text); if (/```ask/.test(p.text)) r.asks = parseAsk(hideAsks(p.text, m.streaming), m.streaming).asks || [];
    return r;
  }
  /** หน้าเว็บเต็มหน้าหรือภาพ SVG ที่มาเป็นก้อนโค้ดในคำตอบ (แพลนที่ไม่มี Artifact ได้แบบนี้): เป็นผลงานหนึ่งชิ้น · ไม่นับตัวอย่างโค้ดสั้น ๆ แบบให้เลือกของ Kyber Design (version=) หน้าที่ต้องให้เซิร์ฟเวอร์เติมก่อน (PHP, Jinja, EJS) และหน้าที่ import ไฟล์ข้างเคียง */
  const TPL = /\{%|<\?(?:php\b|=)|<%|\{\{\s*(?:url_for|asset|route|csrf\w*|block|super)\b/, NEARIN = /<script\b[^>]*\bmodule\b[^>]*>[^<]*?\b(?:from|import)\s*\(?\s*["']\.{0,2}\//i;
  const pageOf = (lang, t, info) => /\bversion=\d/.test(info) ? '' : /^(?:svg|xml)$/.test(lang) ? (/^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(t) ? 'svg' : '') : lang === 'html' && /<(?:!doctype\s+html|html|body)[\s>]/i.test(t) && !TPL.test(t) && !NEARIN.test(t) ? 'web' : '';
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' }, flat = t => String(t ?? '').replace(/\u2063/g, '').trim();
  const titleOf = t => { const w = re => (re.exec(t)?.[1] || '').replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, k) => ENT[k]).replace(/\s+/g, ' ').trim(), a = w(/<title[^>]*>([^<]{1,90})/i); return /^(?:document|untitled)?$/i.test(a) ? w(/<h1[^>]*>([^<]{1,90})/i) : a; };
  const pageWord = k => k === 'svg' ? L4('ภาพ SVG', 'SVG picture') : L4('หน้าเว็บ', 'Web page'), pageKey = f => 'cv:' + (f.path || f.title || f.page), isIndex = f => /(?:^|\/)index\.html?$/i.test(f.path || '');
  const CSS_AT = /<link\b[^>]*?\bhref\s*=\s*["']?(?!https?:|\/\/|data:)([^"'\s>?#]+\.css)\b[^>]*>/gi, JS_AT = /<script\b([^>]*?)\bsrc\s*=\s*["']?(?!https?:|\/\/|data:)([^"'\s>?#]+\.(?:[mc]?js|jsx|tsx?))\b[^"'\s>]*["']?([^>]*)>\s*<\/script\s*>/gi, PIC_AT = /(<img\b[^>]*?\bsrc\s*=\s*)(?:"([^"?#:]+\.svg)"|'([^'?#:]+\.svg)')/gi;
  const NEAR = /\b(?:from|import)\s*\(?\s*["']\.{0,2}\//, refsOf = t => [...[...t.matchAll(CSS_AT)].map(x => x[1]), ...[...t.matchAll(JS_AT)].map(x => x[2])], picsOf = t => [...t.matchAll(PIC_AT)].map(x => x[2] || x[3]), base = p => p.split('/').pop();
  /** ชื่อไฟล์ที่หน้าอ้างถึง นับจากโฟลเดอร์ของหน้านั้น */
  const at = (from, ref) => { const out = []; for (const s of (ref[0] === '/' ? ref : (from || '').replace(/[^/]*$/, '') + ref).split('/')) if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); return out.join('/'); };
  /** หน้าที่แยก .css .js มาเป็นก้อนอื่นในแชต (disk = ไฟล์ล่าสุดของแชต ชื่อ → เนื้อหา): ได้หน้าเดียวที่เปิดดูได้ (t) กับชื่อไฟล์ที่รวมเข้ามา (used) วิธีเดียวกับ bundleProject ฝั่งเซิร์ฟเวอร์ · null = ไฟล์ที่ต้องใช้ยังไม่ครบ (รูป .svg ที่ไม่มีไม่ถือว่าขาด) */
  function whole(f, disk) {
    if (!f.near) return { t: f.text, used: [] }; const all = [...f.refs, ...f.pics], keys = all.map(ref => { const p = at(f.path, ref); return disk.has(p) ? p : [...disk.keys()].find(k => k.endsWith('/' + p) || p.endsWith('/' + k)); });
    if (keys.slice(0, f.refs.length).includes(undefined)) return null; const src = keys.map(k => disk.get(k)), was = (f.was ||= []).find(w => w.src.every((x, i) => x === src[i])); if (was) return was.t ? was : null; // ไฟล์ที่ใช้ยังเหมือนเดิม: ไม่รวมใหม่ทุกครั้งที่วาดแถบ
    const late = [], text = ref => src[all.indexOf(ref)]; let bad = false;
    let t = f.text.replace(PIC_AT, (m, a, x, y) => text(x || y) ? `${a}"data:image/svg+xml,${encodeURIComponent(text(x || y))}"` : m).replace(CSS_AT, (m, ref) => `<style${/\smedia\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i.exec(m)?.[0] || ''}>\n${text(ref)}\n</style>`).replace(JS_AT, (_, a, ref, b) => {
      const c = text(ref), attr = a + b; if (NEAR.test(c) || (/(?:x|ts)$/i.test(ref) && !/babel/i.test(attr))) bad = true; // สคริปต์ที่ import ไฟล์ข้างเคียง TypeScript และ JSX: เปิดในหน้าเดียวไม่ได้
      const tag = `<script${attr.replace(/\s+(?:defer|async)\b(?:=["']?[^"'\s>]*["']?)?/gi, '').trimEnd()}>\n${c.replace(/<\/script/gi, '<\\/script')}\n</script>`; if (!/\bdefer\b/i.test(attr) || /\bmodule\b/i.test(attr)) return tag; late.push(tag); return ''; // defer ใช้กับสคริปต์ฝังไม่ได้ → ท้าย body
    });
    if (late.length) { const k = t.toLowerCase().lastIndexOf('</body>'), l = late.join('\n') + '\n'; t = k < 0 ? t + l : t.slice(0, k) + l + t.slice(k); }
    const r = { src, used: [...new Set(keys.filter(Boolean))], t: bad ? '' : t }; f.was.push(r); return bad ? null : r;
  }
  function fences(t) {
    const l = [...String(t).matchAll(/```([^\n`]*)\n([\s\S]*?)```/g)].map(x => { const path = /\bfile=["']?([^\s"']+)/.exec(x[1])?.[1]?.replace(/^\/+|\.\.\//g, ''), lang = x[1].trim().split(/\s/)[0].toLowerCase(), text = x[2].replace(/\n$/, ''), page = pageOf(lang, text, x[1]); return { path, lang, text, page, title: page && titleOf(text), refs: page === 'web' ? refsOf(text) : [], pics: page === 'web' ? picsOf(text) : [] }; });
    for (const f of l) f.near = f.refs.length + f.pics.length > 0; const pg = l.filter(f => f.refs.length); if (pg.length === 1) for (const re of [/^css$/, /^(?:js|javascript)$/]) { // AI ลืมใส่ชื่อไฟล์: หน้านี้เรียกไฟล์ที่ไม่มีใครชื่อตรงอยู่ไฟล์เดียว และมีก้อนไม่มีชื่อก้อนเดียว = ไฟล์นั้น
      const want = pg[0].refs.filter(r => re.test(base(r).split('.').pop()) && !l.some(f => f.path && base(f.path) === base(r))), free = l.filter(f => !f.path && re.test(f.lang)); if (want.length === 1 && free.length === 1) free[0].path = at(pg[0].path, want[0]);
    }
    return l.filter(x => x.path || x.page || (LANG[x.lang] && lines(x.text).length >= 8));
  }
  const stepsOf = j => j.ans.flatMap(({ m }) => wkOf(m) || []), todosOf = j => j.ans.findLast(a => a.m.todos?.length)?.m.todos || null, bg = () => window.BGW?.list?.(chat.id) || [];
  const hasPlan = j => j.ans.some(({ m }) => m.todos?.length || m.agent || wkOf(m)?.some(s => !QUIET.test(s.k)));
  const nameOf = j => (j.m && (read(j.m).say || read(j.m).att[0]?.name)) || L4('เริ่มแชต', 'Start of the chat');
  /** เรื่องที่ต้องรอลูกค้า: คำถาม การขออนุญาต และคำถามของ Agent บนคอม */
  function waits(js = jobs()) {
    const j = js.at(-1), a = j?.ans.at(-1), w = { asks: [], approves: [], agent: null, n: 0 }; if (!a) return w;
    if (a.m.agent && a.m.ask) w.agent = a.m.ask; if (!chat.busy && !a.m.streaming && a.i === chat.msgs.length - 1) w.asks = read(a.m).asks;
    w.approves = j.ans.flatMap(x => read(x.m).approves).filter(x => APPR.get(x.id)?.status === 'pending'); w.n = w.asks.length + w.approves.length + (w.agent ? 1 : 0); return w;
  }
  /** ชิ้นงานที่เปิดในแท็บผลงานได้ ใหม่สุดก่อน · คิดใหม่เมื่อข้อความในแชตเปลี่ยนเท่านั้น */
  function pieces() {
    const mark = [chat.id, L4('ก', 'a'), ...chat.msgs.map(m => read(m).n)].join(); if (mark === PIECES.mark) return PIECES.l;
    const l = new Map(), put = (key, o) => { l.delete(key); l.set(key, { key, ...o }); }, disk = new Map(), pages = new Map();
    for (const m of chat.msgs) {
      const r = read(m); for (const a of r.arts) put('art:' + a.id, { k: 'art', ...a }); for (const u of r.ufs) put('uf:' + u.id, { k: 'uf', ...u }); for (const g of [...r.gfs, ...r.made]) put('gf:' + g.name, { k: 'gf', ...g });
      if (m.role === 'user' || !r.code.length) continue; const own = r.code.filter(f => f.page), key = own.map(pageKey), part = r.code.some(f => f.path && !f.page); for (const f of r.code) if (f.path) disk.set(f.path, f.text);
      for (const f of [...(part ? [...pages.values()].filter(f => f.near && !key.includes(pageKey(f))) : []), ...own].sort((a, b) => isIndex(a) - isIndex(b))) { // หน้าที่ส่งมาใหม่ หรือหน้าเดิมที่รอบนี้แก้แค่ .css .js = รุ่นถัดไปของชิ้นเดิม
        const h = l.get(pageKey(f)), w = whole(f, disk); if (w && w.t !== h?.all.at(-1)) put(pageKey(f), { k: 'cv', page: f.page, path: f.path, used: w.used, title: f.title, name: f.title || f.path || pageWord(f.page), by: m, all: [...(h?.all || []), w.t], raw: [...(h?.raw || []), f.text], v: (h?.v || 0) + 1 });
      }
      for (const f of own) pages.set(pageKey(f), f);
    }
    PIECES = { mark, disk, l: [...l.values()].reverse() }; return PIECES.l;
  }
  /** ชิ้นที่แท็บผลงานแสดงอยู่ตอนนี้ */
  const shown = () => S.live === 'gf' ? 'gf:' + chat.gf?.name : S.live === 'uf' && chat.uf ? 'uf:' + chat.uf.id : isArt() ? 'art:' + chat.art.id : S.live === 'canvas' && S.cv ? S.cv.key : S.live;
  const isArt = () => /^(?:art|canvas)$/.test(S.live) && !!chat.art?.id; // หน้าจากก้อนโค้ดที่ลูกค้าแก้แล้วเก็บ กลายเป็น Artifact ทั้งที่แผงเปิดค้างอยู่
  function have(js) {
    const h = { out: pieces().length > 0 || (!!S.live && !$('#canvas').hidden), files: false, plan: waits(js).n > 0 || bg().length > 0, src: false };
    for (const j of js) {
      if (j.m) { const r = read(j.m); if (r.att.length || r.pics.length) h.src = true; }
      for (const { m } of [...j.ans, ...j.res]) { const r = read(m), w = wkOf(m); if (r.arts.length || r.ufs.length || r.gfs.length || r.dls.length || r.made.length || (m.role !== 'user' && r.code.length) || r.py.length || w?.some(s => TEST.test(s.k) || s.k === 'python') || (m.agent && m.steps?.length)) h.files = true; if (m.sources?.length || w?.some(s => s.k === 'app' && s.app)) h.src = true; }
      if (!h.plan && hasPlan(j)) h.plan = true;
    }
    return h;
  }

  // ---------- เทียบก่อนและหลังแก้ ----------
  /** Myers: คืนแถว [ชนิด, บรรทัดเดิม, บรรทัดใหม่] · ต่างกันเกิน cap บรรทัด = เปลี่ยนเกือบทั้งไฟล์ คืน null */
  function cmp(A, B, cap = 1500) {
    let s = 0, x = A.length, y = B.length; while (s < x && s < y && A[s] === B[s]) s++; while (x > s && y > s && A[x - 1] === B[y - 1]) { x--; y--; }
    const n = x - s, m = y - s, max = Math.min(n + m, cap), off = max + 1, V = new Int32Array(2 * max + 3), trace = []; let d = 0, hit = !n && !m;
    for (; !hit && d <= max; d++) {
      trace.push(V.slice(off - d - 1, off + d + 2));
      for (let k = -d; k <= d; k += 2) { let i = k === -d || (k !== d && V[off + k - 1] < V[off + k + 1]) ? V[off + k + 1] : V[off + k - 1] + 1; while (i < n && i - k < m && A[s + i] === B[s + i - k]) i++; V[off + k] = i; if (i >= n && i - k >= m) { hit = true; break; } }
      if (hit) break;
    }
    if (!hit) return null; const mid = []; let i = n, j = m;
    for (; d > 0; d--) {
      const v = trace[d], o = d + 1, k = i - j, up = k === -d || (k !== d && v[o + k - 1] < v[o + k + 1]), pk = up ? k + 1 : k - 1, pi = v[o + pk], ai = up ? pi : pi + 1;
      while (i > ai) mid.push([' ', s + --i, s + --j]); if (up) mid.push(['+', -1, s + --j]); else mid.push(['-', s + --i, -1]);
    }
    while (i > 0) mid.push([' ', s + --i, s + --j]); const rows = []; for (let t = 0; t < s; t++) rows.push([' ', t, t]); rows.push(...mid.reverse()); for (let t = 0; t < A.length - x; t++) rows.push([' ', x + t, y + t]); return rows;
  }
  /** รวมบรรทัดที่ติดกันเป็นช่วง: { same: [...] } หรือ { del: [...], add: [...] } */
  function blocks(rows) { const out = []; for (const r of rows) { let b = out.at(-1); if (r[0] === ' ') { if (!b?.same) out.push(b = { same: [] }); b.same.push(r); } else { if (!b?.del) out.push(b = { del: [], add: [] }); (r[0] === '-' ? b.del : b.add).push(r); } } return out; }
  const JOIN = /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e\u0300-\u036f\u200d\ufe0f\udc00-\udfff]/; // สระบน ล่าง และวรรณยุกต์ต้องอยู่กับตัวหน้า
  /** สองบรรทัดที่แก้จากกัน: ขีดเฉพาะช่วงที่เปลี่ยน · ต่างกันมากไป = null */
  function pair(a, b) {
    let s = 0, x = a.length, y = b.length; while (s < x && s < y && a[s] === b[s]) s++; while (s && (JOIN.test(a[s] || '') || JOIN.test(b[s] || ''))) s--;
    while (x > s && y > s && a[x - 1] === b[y - 1]) { x--; y--; } while (x < a.length && (JOIN.test(a[x]) || JOIN.test(b[y] || ''))) { x++; y++; }
    if (a.slice(0, s).trim().length + a.slice(x).trim().length < Math.max(a.trim().length, b.trim().length) * .35) return null;
    const cut = (t, e) => esc(t.slice(0, s)) + (e > s ? `<mark>${esc(t.slice(s, e))}</mark>` : '') + esc(t.slice(e)); return [cut(a, x), cut(b, y)];
  }
  function textDiff(was, now) {
    const B = lines(now); if (was == null) return { B, fresh: true, a: B.length, d: 0 };
    const A = lines(was), rows = cmp(A, B); if (!rows) return { B, big: true, a: B.length, d: A.length }; let a = 0, d = 0; for (const r of rows) { if (r[0] === '+') a++; else if (r[0] === '-') d++; } return { A, B, rows, a, d };
  }
  const val = v => v == null || v === '' ? L4('ว่าง', 'empty') : typeof v === 'number' ? v.toLocaleString(LOC, { maximumFractionDigits: 6 }) : String(v);
  // สูตรอ้างถึงช่องไหน และช่องนั้นย้ายไปอยู่ที่ใดเมื่อมีแถวหรือคอลัมน์แทรก
  const CELL = /(^|[^A-Za-z0-9_$.])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![\w(!])/g, isF = v => typeof v === 'string' && v[0] === '=', none = v => v == null || v === '', colN = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const mark = v => none(v) ? '' : isF(v) ? v.replace(CELL, '$1#') : String(v), moved = (f, cm, rm, i, j) => f.replace(CELL, (x, pre, a, c, b, r) => { const C = cm[colN(c)] ?? colN(c), R = r - 1 === i ? j : rm[r - 1] ?? r - 1; return pre === '!' || C < 0 || R < 0 ? x : pre + a + colL(C) + b + (R + 1); });
  /** จับคู่ของเดิมกับของใหม่โดยไม่สลับลำดับ ให้คู่ที่เหมือนกันที่สุดอยู่ด้วยกัน · ไม่มีคู่ = null */
  function couple(A, B, like) {
    const n = A.length, m = B.length, by = () => Array.from({ length: Math.max(n, m) }, (_, i) => [A[i] ?? null, B[i] ?? null]); if (!n || !m || n * m > 4e4 || (n === 1 && m === 1)) return by();
    const w = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), g = A.map(a => B.map(b => like(a, b)));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) w[i][j] = Math.max(w[i + 1][j], w[i][j + 1], g[i][j] >= .3 ? g[i][j] + w[i + 1][j + 1] : 0);
    if (n === m && !w[0][0]) return by(); const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (g[i][j] >= .3 && w[i][j] === g[i][j] + w[i + 1][j + 1]) out.push([A[i++], B[j++]]); else if (w[i][j] === w[i + 1][j]) out.push([A[i++], null]); else out.push([null, B[j++]]); }
    while (i < n) out.push([A[i++], null]); while (j < m) out.push([null, B[j++]]); return out;
  }
  /** ตาราง: จับคู่คอลัมน์กับแถวก่อน แล้วบอกเป็นช่อง (B4: 120 → 150) แถวหรือคอลัมน์ที่เพิ่ม ที่ลบ และที่ย้าย · สูตรที่เลื่อนตามแถวที่แทรกไม่นับว่าแก้ */
  function sheetDiff(was, now) {
    const old = new Map((was?.sheets || []).map(s => [s.name, s])), out = []; let n = 0; const wide = L => { let m = 0; for (const r of L) { let k = r.length; while (k > m && none(r[k - 1])) k--; m = Math.max(m, k); } return m; }, idx = k => [...Array(k).keys()];
    for (const s of now.sheets || []) {
      const o = old.get(s.name), list = []; old.delete(s.name); if (!o) { out.push({ name: s.name, fresh: true, n: s.rows.length }); n += was ? 1 : 0; continue; }
      const A = o.rows.map(r => r || []), B = s.rows.map(r => r || []), wa = wide(A), wb = wide(B), even = wa === wb || !wa || !wb, head = L => L.find(r => r.filter(v => !none(v)).length > 1) || [], na = head(A), nb = head(B), ha = na.map(mark), hb = nb.map(mark), set = (L, c) => new Set(L.slice(0, 200).map(r => mark(r[c])).filter(Boolean));
      const ca = even ? [] : idx(wa).map(c => set(A, c)), cb = even ? [] : idx(wb).map(c => set(B, c)), cols = even ? idx(Math.max(wa, wb)).map(c => [c, c]) : couple(idx(wa), idx(wb), (a, b) => { if (ha[a] && ha[a] === hb[b]) return 1; let k = 0; for (const v of ca[a]) if (cb[b].has(v)) k++; return ha[a] && hb[b] ? k / Math.max(ca[a].size, cb[b].size, 1) * .8 : 0; });
      const cm = [], rm = [], keep = cols.filter(([a, b]) => { if (a != null) cm[a] = b ?? -1; return a != null && b != null; }), ra = A.map(r => keep.map(([a]) => mark(r[a]))), rb = B.map(r => keep.map(([, b]) => mark(r[b])));
      const ka = ra.map(r => r.join('\u0001')), kb = rb.map(r => r.join('\u0001')), rich = r => r.filter(Boolean).length > 1, rows = cmp(ka, kb, 800), dels = rows ? rows.filter(r => r[0] === '-').map(r => r[1]) : idx(A.length), adds = rows ? rows.filter(r => r[0] === '+').map(r => r[2]) : idx(B.length);
      const spot = new Map(), to = new Map(), from = new Map(); for (const y of adds) if (rich(rb[y])) spot.set(kb[y], [...(spot.get(kb[y]) || []), y]); for (const x of dels) { const y = rich(ra[x]) ? spot.get(ka[x])?.shift() : null; if (y != null) { to.set(x, y); from.set(y, x); } } const swap = [...to].filter(([x, y]) => rows || x !== y).length; // แถวที่ย้ายที่ (เรียงลำดับใหม่) เนื้อหาเดิม
      if (swap) { const by = (L, k, t) => { const m = new Map(); for (const i of L) if (!t.has(i)) { const v = k[i].find(Boolean); if (v && isNaN(v)) m.set(v, m.has(v) ? -1 : i); } return m; }, q = by(adds, rb, from); for (const [v, x] of by(dels, ra, to)) { const y = q.get(v); if (x >= 0 && y >= 0) { to.set(x, y); from.set(y, x); } } } // ย้ายที่แล้วแก้ด้วย: จำจากช่องแรกของแถว
      if ((!keep.length && A.length && B.length) || (!rows && to.size < Math.max(A.length, B.length) / 2)) { out.push({ name: s.name, big: true }); n++; continue; }
      const likeRow = (x, y) => { const p = ra[x], q = rb[y]; let k = 0, all = 0; p.forEach((v, c) => { if (v || q[c]) { all++; if (v === q[c]) k++; } }); const f = p.findIndex(Boolean); return all ? k / all + (f >= 0 && p[f] === q[f] && isNaN(p[f]) ? .3 : 0) : 0; };
      const mix = (del, add) => couple(del.filter(x => !to.has(x)), add.filter(y => !from.has(y)), likeRow).concat(add.filter(y => from.has(y)).map(y => [from.get(y), y])).sort((p, q) => (p[1] ?? p[0]) - (q[1] ?? q[0]));
      const pairs = rows ? blocks(rows).flatMap(b => b.same ? b.same.map(r => [r[1], r[2]]) : mix(b.del.map(r => r[1]), b.add.map(r => r[2]))) : mix(dels, adds); for (const [i, j] of pairs) if (i != null) rm[i] = to.has(i) ? -1 : j ?? -1;
      if (swap) list.push({ swap });
      for (const [a, b] of cols) if (a == null || b == null) list.push({ at: colL(a ?? b), col: true, t: a == null ? '+' : '-', text: [a == null ? nb[b] : na[a]].filter(v => !none(v) && !isF(v)).map(val).join('') });
      const said = r => r.filter(v => !none(v)).map(val).join(' · ');
      for (const [i, j] of pairs) {
        if (i == null || j == null) { const r = i == null ? B[j] : A[i], text = said(r); if (text) list.push({ at: (j ?? i) + 1, t: i == null ? '+' : '-', text }); continue; }
        for (const [a, b] of keep) { const p = A[i][a], u = isF(p) ? moved(p, cm, rm, i, j) : p, v = B[j][b]; if ((none(u) && none(v)) || u === v || (swap && isF(p) && moved(p, cm, [], i, j) === v)) continue; list.push({ at: colL(b) + (j + 1), a: u, b: v, kind: !none(u) && !none(v) && typeof u !== typeof v && String(u) === String(v) }); }
      }
      if (list.length) out.push({ name: s.name, list }); n += list.length;
    }
    for (const name of old.keys()) { out.push({ name, gone: true }); n++; } return { sheets: out, cells: n, fresh: !was };
  }
  const get = url => { if (!GOT.has(url)) { if (GOT.size > 40) GOT.delete(GOT.keys().next().value); const p = api(url); GOT.set(url, p); p.catch(() => GOT.delete(url)); } return GOT.get(url); };
  const words = t => new Set(lines(t).map(x => x.trim()).filter(x => x.length > 2)), alike = (a, b) => { const A = words(a), B = words(b); let n = 0; for (const x of A) if (B.has(x)) n++; return A.size && B.size ? 2 * n / (A.size + B.size) : 0; };
  /** โค้ดที่ไม่มีชื่อไฟล์: ตัวก่อนแก้คือโค้ดที่ลูกค้าวางหรือแนบ หรือโค้ดในคำตอบก่อนหน้า ที่เหมือนกันเกินครึ่ง */
  function kin(i, k, text) {
    const key = [chat.id, i, k, text.length].join(':'); if (KIN.has(key)) return KIN.get(key); let best = null, top = .5;
    for (let q = i - 1, seen = 0; q >= 0 && seen < 16; q--) { const m = chat.msgs[q], r = read(m), l = [...r.code.map(c => c.text), ...r.att.map(f => f.text)]; if (m.role === 'user' && r.say && !r.code.length && lines(r.say).length >= 8) l.push(r.say); for (const t of l) { seen++; const v = alike(t, text); if (v > top) { top = v; best = t; } } }
    KIN.set(key, best); return best;
  }
  /** ไฟล์ที่ลูกค้าแนบ (รวมที่อยู่ใน zip) หรือวางมาพร้อมชื่อไฟล์: ใช้เป็นตัวก่อนแก้ของไฟล์ชื่อเดียวกัน */
  function handed(path, i) {
    const same = p => p === path || p.endsWith('/' + path) || path.endsWith('/' + p);
    for (let q = i - 1; q >= 0; q--) {
      const r = read(chat.msgs[q]); if (chat.msgs[q].role === 'user') { const c = r.code.find(x => x.path && same(x.path)); if (c) return c.text; }
      for (const f of r.att) { if (!f.text.startsWith('[zip:')) { if (same(f.name)) return f.text; continue; } const l = f.text.split(/(?:^|\n\n)===== (.+?) =====\n/); for (let x = 1; x < l.length; x += 2) if (same(l[x])) return l[x + 1]; }
    }
    return null;
  }

  // ---------- ไฟล์ของแชตนี้ ----------
  function files(js) {
    const l = new Map(), put = (key, job, o) => { const h = l.get(key), same = h?.job === job; l.delete(key); l.set(key, { ...h, ...o, key, job, first: o.v ? (same ? h.first : o.v) : undefined }); };
    js.forEach((j, n) => { for (const { m, i } of [...j.ans, ...j.res].sort((a, b) => a.i - b.i)) {
      const r = read(m); for (const a of r.arts) put('art:' + a.id, n, { kind: 'art', ...a }); for (const u of r.ufs) put('uf:' + u.id, n, { kind: 'uf', ...u }); for (const g of [...r.gfs, ...r.made]) put('gf:' + g.name, n, { kind: 'gf', pic: '', ...g }); for (const d of r.dls) put('dl:' + d.name, n, { kind: 'dl', name: d.name, at: `${i}:${d.k}` });
      if (m.role !== 'user') r.code.forEach((c, k) => {
        if (!c.path && !c.page) return put(`x:${i}:${k}`, n, { kind: 'code', name: L4(`โค้ด ${LANG[c.lang]}`, `${LANG[c.lang]} code`), lang: LANG[c.lang], text: c.text, was: kin(i, k, c.text) });
        const key = c.path ? 'c:' + c.path : pageKey(c), h = l.get(key); put(key, n, { kind: 'code', name: c.path || c.title || pageWord(c.page), page: c.page, title: c.title, out: c.page && pageKey(c), lang: LANG[c.lang] || LANG[(c.path || '').split('.').pop().toLowerCase()] || '', text: c.text, was: h ? (h.job === n ? h.was : h.text) : (c.path && handed(c.path, i)) || kin(i, k, c.text) });
      });
      if (m.agent) for (const s of m.steps || []) if (EDITS.test(s.name) && s.preview && s.st === 'ok') { const p = String(agArg(s)), h = l.get('ag:' + p); put('ag:' + p, n, { kind: 'ag', name: p, prev: [...(h?.job === n ? h.prev : []), s.preview] }); }
    } });
    return [...l.values()].reverse();
  }
  const pageText = x => x.html ?? x.data?.md ?? '';
  /** ผลเทียบของไฟล์หนึ่ง · Artifact กับไฟล์ในบัญชีต้องขอรุ่นก่อนจากเซิร์ฟเวอร์ จึงคืนสถานะ wait แล้ววาดซ้ำเมื่อมาถึง */
  function diffOf(f, start = true) {
    const pick = S.base.get(f.key), key = `${chat.id}|${f.key}|${pick ?? 'a' + f.first}|${f.v ?? ''}|${f.text?.length ?? ''}|${f.prev?.length ?? ''}`, had = D.get(key); if (had && (f.kind !== 'code' || (had.now === f.text && had.old === f.was)) || !start) return had; if (f.kind === 'gf' || f.kind === 'dl') return null;
    const d = { st: 'wait', key }; if (D.size > 80) D.delete(D.keys().next().value); D.set(key, d);
    if (f.kind === 'code') return Object.assign(d, { st: 'ok', now: f.text, old: f.was }, textDiff(f.was, f.text)); // ความยาวเท่าเดิมแต่เนื้อหาเปลี่ยน (เช่น รหัสสี) ต้องเทียบใหม่
    if (f.kind === 'ag') { const L = f.prev.flatMap(p => lines(p)), a = L.filter(x => /^\+ /.test(x)).length; return Object.assign(d, { st: 'ok', raw: L, a, d: L.filter(x => /^- /.test(x)).length }); }
    const url = v => (f.kind === 'art' ? '/artifacts/' : '/files/') + f.id + '?v=' + v;
    (async () => { const now = await get(url(f.v)), vs = (now.versions || []).map(x => x.ver).filter(v => v < f.v).sort((a, b) => b - a), from = pick ?? vs.find(v => v < f.first) ?? 0, was = from ? await get(url(from)) : null; Object.assign(d, { vs, from }, now.kind === 'sheet' ? sheetDiff(was?.data, now.data) : textDiff(was && pageText(was), pageText(now)), { st: 'ok', now }); })()
      .catch(x => { d.st = 'bad'; d.err = x.message; }).finally(soon);
    return d;
  }
  const line = (t, no, html) => `<div class="wp-l"${t === ' ' ? '' : ` data-t="${t === '+' ? 'a' : 'd'}"`}><i>${no}</i>${t === '+' ? `<ins>${html || ' '}</ins>` : t === '-' ? `<del>${html || ' '}</del>` : `<span>${html || ' '}</span>`}</div>`;
  /** โค้ดก่อนและหลังแก้: บรรทัดที่ไม่เปลี่ยนพับไว้ แตะเพื่อกาง */
  function diffHTML(f, d) {
    const id = f.key, all = S.more.has('all:' + id), MAX = all ? 4000 : 260, out = []; let n = 0; const add = (t, no, h) => { if (n++ < MAX) out.push(line(t, no, h)); };
    if (d.sheets) return cellsHTML(f, d);
    if (d.raw) { for (const x of d.raw) add(/^\+ /.test(x) ? '+' : /^- /.test(x) ? '-' : ' ', '', esc(x.replace(/^[+-] /, ''))); }
    else if (!d.rows) { const cut = all ? 4000 : 24; d.B.slice(0, cut).forEach((x, k) => out.push(line(' ', k + 1, esc(x)))); n = d.B.length > cut ? MAX + d.B.length - cut : 0; }
    else if (!d.a && !d.d) return `<p class="wp-note">${L4('เนื้อหาเหมือนรุ่นก่อนทุกบรรทัด', 'Every line is the same as the version before.')}</p>`;
    else {
      const bs = blocks(d.rows); bs.forEach((b, k) => {
        if (b.same) {
          const L = b.same, head = k ? 3 : 0, tail = k < bs.length - 1 ? 3 : 0, key = `gap:${id}:${k}`; const show = r => add(' ', r[2] + 1, esc(d.B[r[2]]));
          if (L.length <= head + tail + 3 || S.more.has(key)) return L.forEach(show); L.slice(0, head).forEach(show); if (n < MAX) out.push(`<button type="button" class="wp-gap" data-wpmore="${esc(key)}">${L4(`ไม่เปลี่ยน ${num(L.length - head - tail)} บรรทัด`, `${num(L.length - head - tail)} unchanged lines`)}${ic('down', 'sm')}</button>`); return tail ? L.slice(-tail).forEach(show) : 0;
        }
        const P = b.del.map((x, q) => b.add[q] ? pair(d.A[x[1]], d.B[b.add[q][2]]) : null); b.del.forEach((x, q) => add('-', x[1] + 1, P[q]?.[0] ?? esc(d.A[x[1]]))); b.add.forEach((x, q) => add('+', x[2] + 1, P[q]?.[1] ?? esc(d.B[x[2]])));
      });
    }
    return `${d.big ? `<p class="wp-note">${L4('เปลี่ยนเกือบทั้งไฟล์ แสดงรุ่นใหม่', 'Almost every line changed. This is the new version.')}</p>` : ''}<div class="wp-code${f.kind === 'uf' ? ' txt' : ''}" data-notr tabindex="0">${out.join('')}</div>${n > MAX ? `<button type="button" class="wp-btn" data-wpmore="${esc('all:' + id)}">${L4(`แสดงอีก ${num(n - MAX)} บรรทัด`, `Show ${num(n - MAX)} more lines`)}</button>` : ''}`;
  }
  function cellsHTML(f, d) {
    const all = S.more.has('all:' + f.key), MAX = all ? 2000 : 40; let n = 0;
    if (d.fresh) return `<p class="wp-note">${L4('ไฟล์ใหม่ ยังไม่มีรุ่นก่อนให้เทียบ', 'A new file, so there is no earlier version to compare.')}</p>`; if (!d.cells) return `<p class="wp-note">${L4('ทุกช่องเหมือนรุ่นก่อน', 'Every cell is the same as the version before.')}</p>`;
    const row = x => n++ >= MAX ? '' : x.swap ? `<li><b></b><span>${L4(`ย้ายตำแหน่ง ${num(x.swap)} แถว เนื้อหาเหมือนเดิม`, `${num(x.swap)} ${x.swap === 1 ? 'row' : 'rows'} moved, same content`)}</span></li>` : x.t ? `<li data-t="${x.t === '+' ? 'a' : 'd'}"><b>${x.at}</b><span><small>${x.col ? (x.t === '+' ? L4('เพิ่มคอลัมน์', 'Column added') : L4('ลบคอลัมน์', 'Column removed')) : x.t === '+' ? L4('เพิ่มแถว', 'Row added') : L4('ลบแถว', 'Row removed')}</small>${x.t === '+' ? `<ins>${esc(x.text)}</ins>` : `<del>${esc(x.text)}</del>`}</span></li>` : `<li><b>${x.at}</b><span>${x.kind ? `<small>${typeof x.b === 'number' ? L4('จากข้อความเป็นตัวเลข', 'Text became a number') : L4('จากตัวเลขเป็นข้อความ', 'Number became text')}</small>` : ''}<del>${esc(val(x.a))}</del> ${ic('right', 'sm')} <ins>${esc(val(x.b))}</ins></span></li>`;
    return d.sheets.map(s => (d.sheets.length > 1 || s.fresh || s.gone ? `<h4 class="wp-sh" data-notr>${esc(s.name)}</h4>` : '') + (s.fresh ? `<p class="wp-note">${L4(`แผ่นงานใหม่ ${num(s.n)} แถว`, `New sheet, ${num(s.n)} rows`)}</p>` : s.gone ? `<p class="wp-note">${L4('แผ่นงานนี้ถูกลบ', 'This sheet was removed')}</p>` : s.big ? `<p class="wp-note">${L4('เปลี่ยนเกือบทุกแถว', 'Almost every row changed')}</p>` : `<ul class="wp-cells" data-notr>${s.list.map(row).join('')}</ul>`)).join('') + (n > MAX ? `<button type="button" class="wp-btn" data-wpmore="${esc('all:' + f.key)}">${L4(`แสดงอีก ${num(n - MAX)} จุด`, `Show ${num(n - MAX)} more`)}</button>` : '');
  }
  const ext = n => (/\.(\w{1,5})$/.exec(n)?.[1] || '').toLowerCase(), iconOf = f => f.page === 'svg' ? 'image' : f.kind === 'art' || f.k === 'art' || f.page ? 'web' : f.kind === 'uf' || f.k === 'uf' ? ufIcon(f.name) : f.kind === 'code' || f.kind === 'ag' ? 'filecode' : /^(?:png|jpe?g|webp|gif|svg)$/.test(ext(f.name)) ? 'image' : /^(?:xlsx?|csv)$/.test(ext(f.name)) ? 'sheet' : ext(f.name) === 'pptx' ? 'layers' : 'filetext';
  const typeOf = f => f.page ? (f.title ? pageWord(f.page) : f.page === 'svg' ? 'SVG' : 'HTML') : f.kind === 'art' || f.k === 'art' ? L4('หน้าเว็บ', 'Web page') : f.kind === 'uf' || f.k === 'uf' ? ufLabel(f.name) : f.kind === 'code' ? f.lang : f.kind === 'ag' ? L4('ไฟล์บนคอม', 'File on your computer') : GF_T[ext(f.name)] || ext(f.name).toUpperCase() || L4('ไฟล์', 'File');
  const delta = d => !d || d.st !== 'ok' ? '' : d.fresh ? `<em>${L4('ใหม่', 'New')}</em>` : d.sheets ? `<em>${L4(`${num(d.cells)} จุด`, `${num(d.cells)} ${d.cells === 1 ? 'change' : 'changes'}`)}</em>` : `${d.a ? `<em data-t="a">+${num(d.a)}</em>` : ''}${d.d ? `<em data-t="d">−${num(d.d)}</em>` : ''}` || `<em>${L4('ไม่เปลี่ยน', 'No change')}</em>`;
  function fileRow(f, near) {
    const got = f.kind === 'gf' || f.kind === 'dl', open = !got && S.open.has('f:' + f.key), d = got ? null : diffOf(f, near || open), dl = f.kind === 'gf' ? `data-ref="${f.ref}" data-name="${esc(f.name)}"` : `data-dl="${f.at}"`;
    const name = `<i class="wp-ic">${ic(iconOf(f))}</i><span class="wp-fm"><b data-notr>${esc(f.name)}</b><small>${[typeOf(f), f.v ? `v${f.v}` : ''].filter(Boolean).join(' · ')}</small></span>`;
    if (got) return `<li class="wp-f"><div class="wp-fr">${f.kind === 'gf' && f.pic ? `<button type="button" class="wp-fo" data-wpout="${esc(f.key)}">${name}</button>` : `<span class="wp-fo">${name}</span>`}<button type="button" class="wp-ib" ${dl} aria-label="${L4('ดาวน์โหลด', 'Download')} ${esc(f.name)}">${ic('download')}</button></div></li>`;
    const from = d?.from ? `<button type="button" class="wp-btn" data-wpbase="${esc(f.key)}" aria-haspopup="menu">${L4(`เทียบกับ v${d.from}`, `Compared with v${d.from}`)}${d.vs.length > 1 ? ic('down', 'sm') : ''}</button>` : f.kind === 'code' && d?.rows ? `<span class="wp-cap">${L4('เทียบกับโค้ดเดิม', 'Compared with the code before')}</span>` : `<span class="wp-cap">${d?.st === 'ok' && f.kind !== 'ag' ? L4('ไฟล์ใหม่', 'New file') : ''}</span>`;
    const acts = `<div class="wp-fa">${d?.st === 'ok' ? from : '<span class="wp-cap"></span>'}${f.kind === 'art' || f.kind === 'uf' || (f.page && pieces().some(p => p.key === f.out)) ? `<button type="button" class="wp-btn" data-wpout="${esc(f.out || f.key)}">${L4('เปิดดู', 'Open')}</button>` : ''}${f.kind === 'art' || f.kind === 'code' ? `<button type="button" class="wp-ib" data-wpcopy="${esc(f.key)}" aria-label="${L4('คัดลอกทั้งไฟล์', 'Copy the whole file')}">${ic('copy')}</button>` : ''}${f.kind !== 'ag' ? `<button type="button" class="wp-ib" data-wpsave="${esc(f.key)}" aria-label="${L4('ดาวน์โหลด', 'Download')}">${ic('download')}</button>` : ''}</div>`;
    return `<li class="wp-f"><button type="button" class="wp-fr" data-wpf="${esc(f.key)}" aria-expanded="${open}">${name}<span class="wp-n">${delta(d)}</span>${ic('right', 'sm')}</button>${open ? `<div class="wp-fd">${acts}${!d || d.st === 'wait' ? `<p class="wp-note" role="status">${L4('กำลังเทียบกับรุ่นก่อน…', 'Comparing with the version before…')}</p>` : d.st === 'bad' ? `<p class="wp-note">${L4('โหลดรุ่นก่อนไม่ได้', 'The earlier version could not be loaded.')} <button type="button" class="linkish" data-wpredo="${esc(d.key)}">${L4('ลองใหม่', 'Try again')}</button></p>` : diffHTML(f, d)}</div>` : ''}</li>`;
  }
  /** จุดที่ต้องแก้ซึ่งขั้นตรวจนั้นเจอ (0 = ผ่าน) */
  const faults = s => s.k === 'stress' ? s.broke || 0 : s.k === 'use' ? (s.halt ? 1 : 0) : s.k === 'mig' ? (s.fail || 0) + (s.lost || 0) : s.k === 'thesis' ? s.fail || 0 : s.k === 'refs' ? (s.fix || 0) + (s.none || 0) : /^(?:sheet|deck|rota)$/.test(s.k) ? s.bad || 0 : /^(?:test|api|sql|sec|chk|errs|pics|speed|cite)$/.test(s.k) ? s.n || 0 : 0;
  function testRows(j) {
    return j.ans.flatMap(({ m }) => (wkOf(m) || []).filter(s => TEST.test(s.k) && s.st !== 'off').map(s => { const run = s.st === 'run', st = run ? 'run' : s.st === 'bad' ? 'bad' : faults(s) ? 'warn' : 'ok'; return `<li><button type="button" class="wp-tr" data-wpgo="${wkNo(m)}:${s.id}" data-st="${st}"><i class="wp-ic">${run ? '<i class="bgw-dots" aria-hidden="true"></i>' : ic(st === 'ok' ? 'check' : 'alert')}</i><span class="wp-fm"><b>${wkWord(s)}${s.q ? ` <q data-notr>${esc(s.q)}</q>` : ''}</b><small>${esc(wkInfo(m, s))}</small></span>${ic('right', 'sm')}</button></li>`; }));
  }
  /** เทอร์มินัล: ผลรัน Python (ในเบราว์เซอร์หรือบนเซิร์ฟเวอร์) และคำสั่งที่ Agent รันบนคอม */
  function shellRows(j) {
    const out = [], first = c => lines(c).map(x => x.trim()).find(x => x && !/^(?:import|from)\b/.test(x)) || '';
    for (const { m } of j.ans) {
      const r = read(m); r.py.forEach((c, k) => { const res = !k && j.res.find(x => x.i > chat.msgs.indexOf(m) && x.m.content.startsWith(PY_RES)); out.push({ cmd: 'python', q: first(c).replace(/^#\s*/, ''), text: m.pyOut?.text ?? (res ? res.m.content.slice(PY_RES.length).replace(FILE_RE, '').trim() : ''), pics: m.pyOut?.imgs || res?.m?.imgs || [] }); });
      for (const s of (wkOf(m) || []).filter(x => x.k === 'python' && x.st !== 'run')) { if (!m._log && !s.r) wkLog(m).then?.(soon); const t = s.r || m._log?.[s.id]?.r; if (t) out.push({ cmd: 'python', q: s.q || '', text: t, bad: s.st === 'bad', pics: [] }); }
      if (m.agent) for (const s of m.steps || []) if (s.name === 'bash') out.push({ cmd: '', q: String(agArg(s)), text: s.preview || '', bad: s.st === 'bad', run: s.st === 'run', pics: [] });
    }
    return out;
  }
  const shellHTML = (l, n) => l.map((x, k) => { const key = `sh:${n}:${k}`, L = lines(x.text), long = L.length > 14, all = S.more.has(key); return `<div class="wp-sho"><p data-notr><b>${x.cmd || '$'}</b> ${esc(x.q)}</p>${x.text ? `<pre data-notr tabindex="0"${x.bad ? ' data-st="bad"' : ''}>${esc((long && !all ? L.slice(-12) : L).join('\n'))}</pre>` : x.run ? '' : `<small>${L4('ไม่มีข้อความออกมา', 'No output')}</small>`}${x.pics.map(p => `<img src="${esc(p)}" alt="${L4('กราฟจากโค้ด', 'Chart from the code')}">`).join('')}${long && !all ? `<button type="button" class="wp-btn" data-wpmore="${key}">${L4(`ดูทั้งหมด ${num(L.length)} บรรทัด`, `Show all ${num(L.length)} lines`)}</button>` : ''}</div>`; }).join('');
  const h3 = (th, en, n = '') => `<h3 class="wp-t">${L4(th, en)}${n !== '' ? ` <small>${n}</small>` : ''}</h3>`;
  /** สร้างขึ้นในงานนี้เอง ไม่มีของเดิมให้เทียบ → อยู่ใต้ไฟล์ที่ถูกแก้ */
  const isNew = f => f.kind === 'code' ? f.was == null : f.kind !== 'ag' && !(f.first > 1);
  function filesPane(js) {
    const l = files(js), top = l[0]?.job ?? -1, now = l.filter(f => f.job === top).sort((a, b) => isNew(a) - isNew(b)), past = l.filter(f => f.job !== top), tj = js.findLast(j => testRows(j).length), T1 = tj ? testRows(tj) : [], sj = js.findLast(j => shellRows(j).length), sh = sj ? shellRows(sj) : [];
    const comp = now.filter(f => f.kind !== 'gf' && f.kind !== 'dl'); if (comp.length && !S.seenF?.has(comp[0].key + comp[0].v)) { (S.seenF ||= new Set()).add(comp[0].key + comp[0].v); S.open.add('f:' + comp[0].key); } // ไฟล์ที่เพิ่งแก้: กางให้เห็นเลย
    const rows = now.map((f, k) => fileRow(f, k < 6)), ds = comp.map(f => diffOf(f, false)).filter(d => d?.st === 'ok' && !d.sheets && !d.fresh), sum = k => ds.reduce((n, d) => n + (d[k] || 0), 0), a = sum('a'), d = sum('d');
    return [['f', now.length ? `<p class="wp-sum">${L4(`${now.length} ไฟล์จากงานล่าสุด`, `${now.length} ${now.length === 1 ? 'file' : 'files'} from the latest job`)}${a && ds.length > 1 ? ` <em data-t="a">+${num(a)}</em>` : ''}${d && ds.length > 1 ? ` <em data-t="d">−${num(d)}</em>` : ''}</p><ul class="wp-list">${rows.join('')}</ul>` : ''],
      ['t', T1.length ? h3('ผลทดสอบ', 'Test results', T1.length) + `<ul class="wp-list">${T1.join('')}</ul>` : ''], ['s', sh.length ? h3('เทอร์มินัล', 'Terminal', sh.length > 1 ? sh.length : '') + shellHTML(sh, js.indexOf(sj)) : ''],
      ['p', past.length ? h3('ก่อนหน้านี้ในแชตนี้', 'Earlier in this chat', past.length) + `<ul class="wp-list">${past.slice(0, S.more.has('past') ? 200 : 6).map(f => fileRow(f, false)).join('')}</ul>${past.length > 6 && !S.more.has('past') ? `<button type="button" class="wp-btn" data-wpmore="past">${L4(`ดูอีก ${past.length - 6} ไฟล์`, `${past.length - 6} more files`)}</button>` : ''}` : ''],
      ['z', pieces().some(p => p.k === 'cv') && !have(js).plan ? selfRow(L4('เปิดแถบนี้เองเมื่อหน้าเว็บเสร็จ', 'Open this panel when a page is finished')) : '']];
  }

  // ---------- แผนและความคืบหน้า ----------
  const stateOf = (j, js, w) => j !== js.at(-1) ? 'ok' : w.n ? 'ask' : chat.busy ? 'run' : j.ans.some(a => a.m.error || wkOf(a.m)?.some(s => s.st === 'off')) ? 'off' : 'ok';
  const stateWord = st => ({ run: L4('กำลังทำ', 'Working'), ask: L4('รอคุณตอบ', 'Waiting for you'), off: L4('หยุดก่อนเสร็จ', 'Stopped before it finished'), ok: L4('เสร็จแล้ว', 'Finished') })[st];
  const spanOf = j => j.ans.reduce((n, { m }) => { const w = wkOf(m); return n + (m.agent ? m.dur || 0 : w?.length ? Math.max(0, wkSpan(w)) : 0); }, 0), countOf = j => j.ans.reduce((n, { m }) => n + (m.agent ? (m.steps || []).filter(s => !['info', 'sub', 'check'].includes(s.name)).length : (wkOf(m) || []).length), 0);
  const detail = (m, s, key) => { const keep = WKS; WKS = { full: S.full.get(key) || new Set() }; try { return wkDetail(m, s); } finally { WKS = keep; } }; // กล่องยาวในรายละเอียดอ่านสถานะกางจาก WKS
  function stepRow(m, s) {
    const key = wkNo(m) + ':' + s.id, open = S.open.has(key);
    return wkRow(m, s).replace('<button type="button"', `<button type="button" aria-expanded="${open}"`).replace(/<\/li>$/, open ? `<div class="wp-det">${detail(m, s, key)}</div></li>` : '</li>');
  }
  const agentRow = (m, i, s, k) => { const key = `ag:${i}:${k}`, open = S.open.has(key), st = s.st === 'run' ? 'run' : s.st === 'bad' ? 'bad' : 'ok'; return `<li class="wk-r" data-st="${st}"><button type="button" data-wpag="${key}" aria-expanded="${open}"><i class="wk-i">${st === 'run' ? '<i class="bgw-dots" aria-hidden="true"></i>' : ic(st === 'bad' ? 'alert' : EDITS.test(s.name) ? 'pen' : s.name === 'bash' ? 'terminal' : 'check', 'sm')}</i><span class="wk-m"><b>${esc(agName(s.name))} <q data-notr>${esc(String(agArg(s)).slice(0, 160))}</q></b>${EDITS.test(s.name) && agDiffN(s.preview) ? `<small>${agDiffN(s.preview)}</small>` : ''}</span>${ic('right', 'sm')}</button>${open ? `<div class="wp-det">${s.preview ? `<div class="wk-code" data-notr tabindex="0"><pre>${esc(s.preview)}</pre></div>` : `<p class="wk-none">${L4('ขั้นนี้ไม่มีผลเป็นข้อความ', 'This step has no written result.')}</p>`}</div>` : ''}</li>`; };
  function stepList(j) {
    const rows = j.ans.flatMap(({ m, i }) => m.agent ? (m.steps || []).map((s, k) => ['info', 'sub', 'check'].includes(s.name) ? null : [`ag:${i}:${k}`, () => agentRow(m, i, s, k)]).filter(Boolean) : [...wkAll(m).map(s => [wkNo(m) + ':' + s.id, () => stepRow(m, s)]), ...(m.streaming && wkOf(m)?.length && !wkOf(m).some(s => s.st === 'run') ? [['w', () => wkWait(m)]] : [])]), key = 'job:' + j.i, SHOW = 12;
    const cut = rows.length <= SHOW + 2 || S.more.has(key) || rows.slice(0, -SHOW).some(r => S.open.has(r[0])) ? 0 : rows.length - SHOW; if (!rows.length) return '';
    return `${cut ? `<button type="button" class="wp-btn" data-wpmore="${key}">${L4(`ดูขั้นก่อนหน้า ${cut} ขั้น`, `Show ${cut} earlier steps`)}</button>` : ''}<ol class="wk-l">${rows.slice(cut).map(r => r[1]()).join('')}</ol>`;
  }
  const todoSt = t => t.status === 'completed' ? 'ok' : t.status === 'in_progress' ? 'run' : 'left';
  function dots(j, st) { // ความคืบหน้าเป็นจุดแสง: ข้อในรายการที่ต้องทำ หรือขั้นที่ทำไปแล้ว
    const t = todosOf(j), l = t ? t.map(todoSt) : stepsOf(j).filter(s => !QUIET.test(s.k)).map(s => s.st === 'run' ? 'run' : s.st === 'bad' ? 'bad' : 'ok'), done = l.filter(x => x === 'ok').length; if (l.length < 2 || (!t && st !== 'run')) return '';
    return `<div class="wp-dots"${st === 'run' ? ' data-live' : st === 'off' ? ' data-off' : ''} role="img" aria-label="${t ? L4(`เสร็จ ${done} จาก ${l.length}`, `${done} of ${l.length} done`) : L4(`ทำไปแล้ว ${l.length} ขั้น`, `${l.length} steps so far`)}">${l.slice(-60).map(x => `<i data-st="${x}"></i>`).join('')}</div>`;
  }
  function planPane(js) {
    const w = waits(js), last = js.at(-1), j = w.n || (chat.busy && last) ? last : js.findLast(hasPlan) || last; if (!j) return []; const st = stateOf(j, js, w), t = todosOf(j), n = countOf(j), ms = spanOf(j), live = j.ans.at(-1)?.m, B = bg(), past = js.filter(x => x !== j && hasPlan(x)).reverse();
    const time = st === 'run' && live?._w0 ? `<span class="wk-s" data-t0="${live._w0}">${wkSec(Math.max(0, Date.now() - live._w0))}</span>` : ms >= 950 ? wkSec(ms) : '';
    const ask = w.n ? `<div class="wp-ask">${w.agent ? `<div class="wp-q"><b data-notr>${esc(w.agent.question)}</b><div>${w.agent.options.map(o => `<button type="button" class="wp-btn" data-agans="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>` : ''}${w.approves.map(a => approveHTML(a)).join('')}${askHTML(w.asks, true)}</div>` : '', steps = stepList(j);
    return [['h', `<h2 class="wp-h" data-notr>${esc(nameOf(j).replace(/\s+/g, ' ').slice(0, 220))}</h2><p class="wp-sum" data-st="${st}"><i class="wp-pt" aria-hidden="true"></i><b>${stateWord(st)}</b>${n ? `<span>${L4(`${n} ขั้น`, `${n} ${n === 1 ? 'step' : 'steps'}`)}</span>` : ''}${time ? `<span>${time}</span>` : ''}</p>${dots(j, st)}`], ['a', ask],
      ['t', t ? h3('รายการที่ต้องทำ', 'To do', L4(`เสร็จ ${t.filter(x => x.status === 'completed').length} จาก ${t.length}`, `${t.filter(x => x.status === 'completed').length} of ${t.length} done`)) + `<ul class="wp-todo"${st === 'run' ? ' data-live' : st === 'off' ? ' data-off' : ''} data-notr>${t.map(x => `<li data-st="${todoSt(x)}"><i>${x.status === 'completed' ? ic('check', 'sm') : ''}</i><span>${esc(x.content)}</span></li>`).join('')}</ul>` : ''],
      ['s', steps ? h3('ขั้นตอน', 'Steps') + steps : ''],
      ['b', B.length ? h3('งานเบื้องหลัง', 'Background work', B.length) + `<ul class="wp-list">${B.map(x => { const s = x.started_at ? Math.round(((x.finished_at || Date.now()) - x.started_at) / 1000) : 0; return `<li><button type="button" class="wp-tr" data-bgw="${x.id}"><i class="wp-ic">${bgIcon(x.status)}</i><span class="wp-fm"><b data-notr>${esc(x.title)}</b><small>${bgWord(x.status)}${s > 0 && x.finished_at ? ` · ${bgTime(s)}` : ''}</small></span>${ic('right', 'sm')}</button></li>`; }).join('')}</ul>` : ''],
      ['p', past.length ? h3('งานก่อนหน้านี้ในแชต', 'Earlier jobs in this chat', past.length) + `<ul class="wp-list">${past.slice(0, S.more.has('jobs') ? 100 : 5).map(x => { const key = 'j:' + x.i, open = S.open.has(key), c = countOf(x), q = spanOf(x); return `<li class="wp-f"><button type="button" class="wp-tr" data-wpjob="${x.i}" aria-expanded="${open}"><span class="wp-fm"><b data-notr>${esc(nameOf(x).replace(/\s+/g, ' ').slice(0, 160))}</b><small>${[c && L4(`${c} ขั้น`, `${c} ${c === 1 ? 'step' : 'steps'}`), q >= 950 && wkSec(q)].filter(Boolean).join(' · ')}</small></span>${ic('right', 'sm')}</button>${open ? `<div class="wp-fd">${stepList(x)}</div>` : ''}</li>`; }).join('')}</ul>${past.length > 5 && !S.more.has('jobs') ? `<button type="button" class="wp-btn" data-wpmore="jobs">${L4(`ดูอีก ${past.length - 5} งาน`, `${past.length - 5} more jobs`)}</button>` : ''}` : ''],
      ['z', selfRow(L4('เปิดแถบนี้เองเมื่อ AI เริ่มทำงาน', 'Open this panel when the AI starts working'))]];
  }
  /** สวิตช์ให้แถบเปิดเองหรือไม่ (จอกว้างเท่านั้น) · อยู่ท้ายแท็บแผน แชตที่ไม่มีแผนอยู่ท้ายแท็บไฟล์ */
  const selfRow = say => WIDE.matches ? `<label class="wp-auto"><span>${say}</span><span class="sw"><input type="checkbox" data-wpauto ${localStorage.getItem('wpAuto') !== '0' ? 'checked' : ''}><span></span></span></label>` : '';

  // ---------- แหล่งข้อมูล ----------
  const NEED = () => { if (Date.now() - memAt > 60000 && me?.auto_memory !== -1) { memAt = Date.now(); api('/memories').then(l => { MEMS = Array.isArray(l) ? l : []; soon(); }, () => { memAt = Date.now() - 50000; }); } return MEMS || []; };
  /** เรื่องที่จำไว้ซึ่งส่งให้ AI ในแชตนี้: ไม่เกิน 4,000 ตัวอักษร เรื่องตัวตนกับความชอบก่อน แล้วเรื่องใหม่กว่า (ลำดับเดียวกับ src/memory.js) */
  function sent(l) { const rank = r => r.kind === 'you' || r.kind === 'like' ? 1 : 0, at = r => r.updated_at || r.created_at, out = []; let left = 4000; for (const r of [...l].sort((a, b) => rank(b) - rank(a) || at(b) - at(a) || b.id - a.id)) { if ((left -= r.text.length + 8) < 0) break; out.push(r); } return out; }
  function srcPane(js) {
    const W = js.map((j, n) => ({ j, n, l: j.ans.flatMap(({ m }) => m.sources?.length ? sourcesUsed(m) : []) })).filter(x => x.l.length).reverse(), web = l => siteList(l.map(x => ({ title: x.title, url: x.url, no: x.k + 1 }))), out = [];
    W.forEach(({ j, n, l }, q) => {
      const used = l.filter(x => x.used), rest = l.filter(x => !x.used), key = 'src:' + n, open = !q || S.open.has(key), body = (used.length ? web(used) : '') + (rest.length ? (used.length ? `<p class="wp-note">${L4(`อ่านแล้วแต่ไม่ได้ใช้ในคำตอบ ${rest.length} หน้า`, `${rest.length} more read, not used in the answer`)}</p>` : '') + web(rest) : '');
      if (!q) out.push(['w', h3('เว็บที่ค้น', 'Websites', used.length ? L4(`ใช้ ${used.length} จาก ${l.length} หน้าที่อ่าน`, `${used.length} of ${l.length} pages used`) : L4(`อ่าน ${l.length} หน้า`, `${l.length} pages read`)) + body]);
      else out.push(['w' + n, `${q === 1 ? h3('จากคำถามก่อนหน้า', 'From earlier questions') : ''}<div class="wp-f"><button type="button" class="wp-tr" data-wpsrc="${n}" aria-expanded="${open}"><span class="wp-fm"><b data-notr>${esc(nameOf(j).replace(/\s+/g, ' ').slice(0, 160))}</b><small class="wp-st">${siteStack(l.map(x => x.host))}${L4(`${l.length} หน้า`, `${l.length} pages`)}</small></span>${ic('right', 'sm')}</button>${open ? `<div class="wp-fd">${body}</div>` : ''}</div>`]);
    });
    const att = [], pics = [], apps = new Map(); chat.msgs.forEach((m, i) => { const r = read(m); r.att.forEach(f => att.unshift({ ...f, i })); if (!isAuto(m)) r.pics.forEach(p => pics.unshift(p)); for (const s of wkOf(m) || []) if (s.k === 'app' && s.app) apps.set(s.app, (apps.get(s.app) || 0) + 1); });
    out.push(['f', att.length || pics.length ? h3('ไฟล์และรูปที่แนบ', 'Attached files and pictures', att.length + pics.length) + (att.length ? `<ul class="wp-list">${att.map(f => `<li><button type="button" class="wp-tr" data-wpatt="${f.i}:${f.k}"><i class="wp-ic">${ic(iconOf(f))}</i><span class="wp-fm"><b data-notr>${esc(f.name)}</b><small>${[GF_T[ext(f.name)] || ext(f.name).toUpperCase(), tok(f.text.length)].filter(Boolean).join(' · ')}</small></span>${ic('right', 'sm')}</button></li>`).join('')}</ul>` : '') + (pics.length ? `<div class="wp-pics">${pics.slice(0, 24).map(p => `<a href="${esc(p)}" target="_blank" rel="noopener"><img src="${esc(p)}" alt="${L4('รูปที่แนบ', 'Attached picture')}" loading="lazy"></a>`).join('')}</div>` : '') : '']);
    out.push(['a', apps.size ? h3('แอปที่ใช้', 'Apps used', apps.size) + `<ul class="wp-list wp-apps">${[...apps].map(([n, c]) => `<li><span class="wp-tr"><i class="wp-ic">${ic('server')}</i><span class="wp-fm"><b data-notr>${esc(n)}</b><small>${L4(`${c} ครั้ง`, `${c} ${c === 1 ? 'time' : 'times'}`)}</small></span></span></li>`).join('')}</ul>` : '']);
    const off = me?.auto_memory === -1, l = off ? [] : sent(NEED()), all = S.more.has('mem'); if (off || l.length) out.push(['m', h3('ความจำที่ AI เห็น', 'Memories the AI sees', off ? '' : l.length) + (off ? `<p class="wp-note">${L4('ปิดความจำอยู่ AI จึงไม่เห็นเรื่องที่เคยจำไว้', 'Memory is off, so the AI does not see what was saved before.')}</p>` : `<ul class="wp-mem" data-notr>${l.slice(0, all ? 200 : 5).map(x => `<li>${esc(x.text)}</li>`).join('')}</ul>`) + `<div class="wp-row">${!off && l.length > 5 && !all ? `<button type="button" class="wp-btn" data-wpmore="mem">${L4(`ดูอีก ${l.length - 5} เรื่อง`, `${l.length - 5} more`)}</button>` : ''}<button type="button" class="wp-btn" data-wpmem>${L4('จัดการความจำ', 'Manage memory')}</button></div>`]);
    return out;
  }

  // ---------- วาด ----------
  /** วาดเฉพาะส่วนที่เปลี่ยน: คำตอบที่เลือกค้างไว้ ส่วนที่กางอยู่ และตำแหน่งเลื่อนจึงไม่หาย */
  function paint(pane, list) {
    const old = new Map([...pane.children].map(e => [e.dataset.sec, e])); let at = 0;
    for (const [k, h] of list) { if (!h) continue; let e = old.get(k); if (!e) { e = document.createElement('section'); e.className = 'wp-sec'; e.dataset.sec = k; } old.delete(k); if (pane.children[at] !== e) pane.insertBefore(e, pane.children[at] || null); at++; if (e._h !== h) { e._h = h; wkDraw(e, h); } }
    for (const e of old.values()) e.remove();
  }
  function counts(js, h) {
    const w = waits(js), n = {}; if (h.files) { const l = files(js); n.files = l.length || ''; } if (h.src) n.src = js.reduce((s, j) => s + j.ans.reduce((q, a) => q + (a.m.sources?.length || 0), 0) + (j.m ? read(j.m).att.length + read(j.m).pics.length : 0), 0) || '';
    if (h.out) { const p = pieces().length; n.out = p > 1 ? p : ''; } const t = js.at(-1) && todosOf(js.at(-1)); if (t) n.plan = `${t.filter(x => x.status === 'completed').length}/${t.length}`; return { n, w };
  }
  function tabs(js, h) {
    const c = $('#canvas'), { n, w } = counts(js, h), l = KEYS.filter(k => h[k]); c.toggleAttribute('data-one', l.length < 2);
    wkDraw(c.querySelector('.wp-tabs'), l.map(k => { const st = k === 'plan' ? (w.n ? 'ask' : chat.busy ? 'run' : '') : k === 'out' && S.mark ? 'new' : '', word = st === 'ask' ? L4('รอคุณตอบ', 'waiting for you') : st === 'run' ? L4('กำลังทำ', 'working') : st === 'new' ? L4('มีของใหม่', 'something new') : ''; return `<button type="button" role="tab" id="wpt-${k}" data-wpt="${k}" aria-controls="wp-${k}" aria-selected="${k === S.tab}" tabindex="${k === S.tab ? 0 : -1}">${st ? `<i class="wp-pt" data-st="${st}" aria-hidden="true"></i>` : ''}<span>${L4(...TABS[k])}</span>${n[k] ? ` <b>${n[k]}</b>` : ''}${word ? ` <span class="sr-only">${word}</span>` : ''}</button>`; }).join(''));
  }
  function button(js, h) {
    const b = $('#wpb'); if (!b) return; const c = $('#canvas'), any = KEYS.some(k => h[k]), open = !c.hidden, st = open ? '' : waits(js).n ? 'ask' : S.mark ? 'new' : chat.busy && h.plan ? 'run' : ''; b.hidden = !any && !open; b.dataset.st = st; b.setAttribute('aria-expanded', open);
    b.setAttribute('aria-label', (open ? L4('ปิดแถบงาน', 'Close the work panel') : L4('เปิดแถบงาน', 'Open the work panel')) + (st === 'ask' ? L4(' มีเรื่องรอคุณตอบ', ', something waits for you') : st === 'new' ? L4(' มีผลงานใหม่', ', something new') : '')); b.title = open ? L4('ปิดแถบงาน', 'Close the work panel') : L4('แถบงาน', 'Work panel');
  }
  const best = (h, js) => waits(js).n ? 'plan' : chat.busy && h.plan ? 'plan' : ['out', 'files', 'src', 'plan'].find(k => h[k]) || 'out';
  function draw() {
    clearTimeout(T); T = 0; if (!on()) return; const c = $('#canvas'), js = jobs(), h = have(js), top = pieces()[0], id = top ? `${top.key}@${top.v || top.ref}` : '';
    if (js.length !== S.jobs) { S.jobs = js.length; S.pick = false; } // คำสั่งใหม่: แถบกลับไปตามงานเอง
    if (S.top != null && id && id !== S.top && !(top.key === shown() && !c.hidden && S.tab === 'out')) S.mark = top.key; S.top = id;
    follow(js); button(js, h); if (c.hidden) return; if (!h[S.tab]) S.tab = best(h, js);
    if (S.mark && top?.k === 'gf' && !chat.busy && !S.pick && S.tab === 'plan') { S.mark = ''; gf(top, true); return; } // ไฟล์สำเร็จรูปเสร็จพร้อมคำตอบ: ไปแท็บผลงาน
    c.dataset.tab = S.tab; tabs(js, h); head(); if (S.tab !== 'out') { const p = $('#wp-' + S.tab), low = S.tab === 'plan' && chat.busy && p.scrollHeight - p.scrollTop - p.clientHeight < 60 && p.scrollTop > 0; paint(p, S.tab === 'files' ? filesPane(js) : S.tab === 'plan' ? planPane(js) : srcPane(js)); if (low) p.scrollTop = p.scrollHeight; }
  }
  const soon = () => { if (!T && on()) T = setTimeout(draw, document.hidden ? 1200 : 200); };
  /** AI เริ่มทำงานจริง: จอกว้างเปิดแถบให้เองที่แท็บแผน · ลูกค้าเคยปิดในแชตนี้ หรือปิดสวิตช์ไว้ = ไม่เปิด */
  function follow() {
    const a = chat.msgs.at(-1), c = $('#canvas'); if (!c.hidden || !chat.busy || !a?.streaming || !able() || !WIDE.matches || curMode() !== 'chat' || $('.chat > .main')?.hidden) return;
    if (a.agent ? !a.steps?.some(s => EDITS.test(s.name) || s.name === 'bash') : !wkOf(a)?.some(s => WORK.test(s.k))) return; S.tab = 'plan'; S.from = null; c.hidden = false;
  }
  const auto = () => localStorage.getItem('wpAuto') !== '0' && !window.DEMO, able = () => !S.shut && auto();
  /** ของที่ AI เพิ่งทำเสร็จเปิดในแผงเองได้ไหม · null = ไม่มีแถบงาน (หน้าตาเดิม) ให้ผู้เรียกตัดสินแบบเดิม */
  function may(key) {
    if (!on()) return null; const uf = key.startsWith('uf:'); if (!$('#canvas').hidden) return S.tab !== 'out' ? !S.pick : uf || !S.live || shown() === key; // ดูหน้าอื่นอยู่ในแท็บผลงาน: ไม่สลับให้ ขึ้นจุดบอก
    return uf && !DESK.matches ? auto() : able() && (uf || WIDE.matches); // มือถือ: แผงบังช่องพิมพ์ ลูกค้าต้องปิดก่อนสั่งต่อเสมอ การปิดจึงไม่ได้แปลว่าไม่อยากให้เปิดอีก
  }
  /** หน้าเว็บของลูกค้าที่แพลนยังเผยแพร่ไม่ได้ (Free, Go): ปุ่มบอกชื่อแพลนแรกที่ทำได้ กดแล้วไปหน้าแพลน เหมือนปุ่มบนกล่องโค้ด */
  const needs = () => piece()?.page === 'web' && !me?.plan?.artifacts;
  /** หัวแท็บผลงาน: ปุ่ม Publish ของหน้าเว็บ และตัวเลือกเมื่อแชตนี้มีหลายชิ้น */
  function head() { const p = $('#cv-pub'), l = pieces(), b = $('#cv-p'), m = $('#cv-m'), up = needs(); if (m) m.hidden = !!chat.uf || !!chat.gf || !chat.cvCode; if (p) { p.hidden = !(isArt() || up) || (typeof site !== 'undefined' && site?.sites === '0'); const k = L4('ก', 'a') + up; if (p.dataset.k !== k) { // เขียนใหม่เฉพาะเมื่อเปลี่ยน: วาดทุก 200 ms ระหว่าง AI ตอบ การกดต้องไม่หาย
    p.dataset.k = k; p.classList.toggle('ink', !up); p.innerHTML = `${ic('rocket')}<span>Publish${up ? ' (Lite)' : ''}</span>${up ? '<b aria-hidden="true">Lite</b>' : ''}`; p.setAttribute('aria-label', `Publish${up ? ' (Lite)' : ''} ${L4('เผยแพร่เป็นเว็บ', 'as a website')}`);
    p.title = up ? L4('ตั้งแต่แพลน Lite ขึ้นไป: เก็บหน้านี้ไว้ในบัญชี แชร์ลิงก์ และเผยแพร่เป็นเว็บได้', 'From the Lite plan up: keep this page in your account, share its link and publish it as a website') : '';
  } } if (b) { b.hidden = !(l.length > 1 || (l.length === 1 && S.live && l[0].key !== shown())); b.setAttribute('aria-label', L4(`เลือกชิ้นอื่น มี ${l.length} ชิ้น`, `Choose another piece, ${l.length} in this chat`)); } }

  // ---------- เปิด ปิด สลับแท็บ ----------
  const rectOf = e => { const r = e?.getBoundingClientRect?.(); return r?.width ? r : null; };
  function show(tab, { from, pick } = {}) {
    if (!on()) return; const c = $('#canvas'), js = jobs(), h = have(js), was = c.hidden; S.tab = tab && h[tab] ? tab : best(h, js); if (was) { S.shut = false; S.pick = false; S.from = rectOf(from); } if (pick) S.pick = true;
    c.hidden = false; if (S.tab === 'out') load(); draw();
  }
  /** openArtifact, ufOpen และ openCanvas เรียกเมื่อของขึ้นในแผงแล้ว · self = เปิดเองตามงาน ลูกค้าไม่ได้กด */
  function out(kind, self) {
    if (!on()) return; const c = $('#canvas'); S.live = kind; S.cv = null; if (kind === 'canvas') fromCode(); c.removeAttribute('data-wait'); if (kind !== 'gf' && $('#cv-g')) $('#cv-g').hidden = true; if (kind !== 'uf') S.cell = null; unpick();
    if (!self) { S.tab = 'out'; S.shut = false; } else if (!S.pick) S.tab = 'out'; if (S.mark === shown() && S.tab === 'out') S.mark = ''; draw();
  }
  /** หน้าจากก้อนโค้ดขึ้นในแผงแล้ว: ใช้ชื่อของหน้า และให้เลือกรุ่นได้เมื่อ AI ส่งหน้าเดิมมาหลายรอบ */
  function fromCode() {
    const t = flat(chat.cvCode), p = pieces().find(x => x.k === 'cv' && x.all.some(y => flat(y) === t)), v = $('#cv-v'); if (!p) return; const at = p.all.map(flat).lastIndexOf(t) + 1; S.cv = { key: p.key, last: p.all.at(-1) }; $('#cv-t').textContent = p.name;
    v.hidden = p.v < 2; if (p.v > 1) v.innerHTML = p.all.map((_, i) => `<option value="${i + 1}" ${i + 1 === at ? 'selected' : ''}>v${i + 1}</option>`).reverse().join('');
  }
  /** หน้าที่คำตอบนี้ทำหรือแก้ · แก้พร้อมกันหลายหน้า (เช่น แก้ style.css) = หน้าที่เปิดอยู่ก่อน */
  function made(m) { const l = on() ? pieces().filter(p => p.k === 'cv' && p.by === m) : []; return l.find(p => p.key === S.cv?.key) || l[0]; }
  /** คำตอบจบแล้วมีหน้าเว็บเป็นก้อนโค้ด: เปิดให้ดูเองตามกติกาเดียวกับ Artifact (จอกว้าง และลูกค้าไม่ได้ปิดไว้) */
  function page(m) { const p = made(m); if (p && may(p.key)) openCanvas(p.all.at(-1), true); }
  /** design.js เอาไปแทนหน้าที่เปิดค้างอยู่ */
  const fresh = m => made(m)?.all.at(-1);
  /** หน้าจากก้อนโค้ดที่เปิดอยู่: ชื่อไฟล์ของหน้า (path) กับไฟล์ที่รวมเข้ามา (used) */
  const piece = () => on() && S.live === 'canvas' && S.cv ? pieces().find(p => p.key === S.cv.key) : null;
  /** ไฟล์แยกของเว็บที่เปิดอยู่ (ปุ่มทำต่อใน Code): ทุกหน้าที่มีชื่อไฟล์ในแชตนี้ กับ .css .js ที่หน้าเหล่านั้นใช้ · null = หน้าเดียวจบ หรือลูกค้าแก้เองหรือเลือกรุ่นเก่าไว้ (ใช้หน้าที่เห็นอยู่) */
  function parts(code) {
    const c = piece(), l = c?.path && c.all.at(-1) === code ? pieces().filter(p => p.k === 'cv' && p.path) : [], k = [...new Set(l.flatMap(p => [p.path, ...p.used]))];
    return k.length > 1 && k.length <= 20 && k.includes('index.html') && k.every(x => !/[\\<>:"|?*]/.test(x)) ? Object.fromEntries(k.map(x => [x, PIECES.disk.get(x)])) : null;
  }
  /** ลูกค้ากดลิงก์ไปหน้าอื่นของเว็บเดียวกันในหน้าตัวอย่าง: เปิดหน้านั้นในแถบ · AI ยังไม่ได้ทำหน้านั้นก็บอกตรง ๆ */
  function link(h) {
    const c = piece(), ref = String(h).slice(0, 200).split(/[?#]/)[0]; if (!c || !ref || Date.now() - linkAt < 400) return; linkAt = Date.now(); const to = at(c.path, ref), want = [to, to + '.html', (to && to + '/') + 'index.html'].filter(x => /\w/.test(x) && x !== '.html');
    const l = pieces().filter(p => p.k === 'cv' && p.path), p = want.map(x => l.find(p => p.path === x) || l.find(p => p.path.endsWith('/' + x))).find(Boolean); if (p) bring(p); else toast(L4(`แชตนี้ยังไม่มีหน้า ${to.slice(0, 60) || '/'} สั่ง AI ทำเพิ่มได้`, `This chat has no ${to.slice(0, 60) || '/'} page yet. You can ask the AI to make it.`));
  }
  /** ปุ่ม Preview ของก้อนโค้ด: ได้หน้าที่รวมไฟล์อื่นแล้ว · ไม่ใช่หน้าเว็บที่ครบ = โค้ดเดิม */
  function join(text) { const t = flat(text); for (const p of on() ? pieces() : []) { const i = p.k === 'cv' ? p.raw.map(flat).lastIndexOf(t) : -1; if (i >= 0) return p.all[i]; } return text; }
  /** แท็บผลงานเปิดอยู่: ถ้ามีของใหม่ ของข้างในเก่ากว่าในแชต หรือยังว่าง ให้โหลดชิ้นนั้น (รุ่นเก่าที่ลูกค้าเลือกดูเองอยู่ ไม่ไปแตะ) */
  function load() {
    const l = pieces(), p = l.find(x => x.key === S.mark) || (!S.live && l[0]) || l.find(x => x.key === shown()); if (!p) return;
    if (p.key === shown() && (p.k === 'gf' || (p.k === 'cv' ? S.cv.last === p.all.at(-1) : (p.k === 'art' ? chat.art : chat.uf).ver >= p.v))) S.mark = ''; else bring(p);
  }
  async function bring(p) {
    const c = $('#canvas'), run = ++S.run; S.mark = ''; S.tab = 'out'; if (p.k === 'gf') return gf(p); if (p.k === 'cv') return openCanvas(p.all.at(-1)); $('#cv-t').textContent = p.name; S.live = ''; c.dataset.wait = 'on'; c.hidden = false; draw(); await (p.k === 'art' ? openArtifact(p.id) : ufOpen(p.id)); if (run === S.run && c.dataset.wait) { c.dataset.wait = 'bad'; S.again = p; }
  }
  /** ไฟล์สำเร็จรูป (PDF ใบเสนอราคา ชุดรูป …): ภาพหน้าแรกกับปุ่มดาวน์โหลด */
  function gf(p, self) {
    const c = $('#canvas'); let g = $('#cv-g'); if (!g) { g = document.createElement('div'); g.id = 'cv-g'; g.className = 'wp-gf'; $('#cv-stage').after(g); } window.KD?.close(); Object.assign(chat, { art: null, uf: null, gf: p, cvCode: '' }); for (const q of ['#cv-f', '#cv-c', '#cv-stage', '#cv-s', '#cv-sh', '#cv-v']) if ($(q)) $(q).hidden = true;
    c.classList.remove('is-art'); c.classList.add('is-file'); $('#cv-t').textContent = p.name; g.innerHTML = `${p.pic ? `<img src="${esc(p.pic)}" alt="${L4('ตัวอย่างไฟล์', 'Preview of the file')}">` : `<i class="wp-big">${ic(iconOf(p))}</i><p data-notr>${esc(p.name)}</p>`}<button type="button" class="v-btn ink" data-ref="${p.ref}" data-name="${esc(p.name)}">${ic('download', 'sm')} ${L4('ดาวน์โหลด', 'Download')} ${typeOf(p)}</button>`; g.hidden = false; c.hidden = false; artMark(); out('gf', self);
  }
  /** ปุ่มปิด (#cv-x) เรียกก่อนซ่อนแผง: จำว่าลูกค้าปิดเอง และให้แผ่นเปล่าหดกลับเข้าปุ่ม ของจริงปิดทันที */
  function shut() {
    if (!on()) return; const c = $('#canvas'), r = rectOf(c), inside = c.contains(document.activeElement); S.shut = true; if (S.live !== 'uf') S.live = ''; unpick();
    queueMicrotask(() => { const b = $('#wpb'); draw(); if (inside && b && !b.hidden) b.focus({ preventScroll: true }); const to = rectOf(b); if (!r || !to || calm.matches || !c.animate) return; const g = document.createElement('div'); g.className = 'wp-ghost'; Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); document.body.append(g); g.animate([{ clipPath: 'inset(0 round 28px)', opacity: 1 }, { opacity: .85, offset: .6 }, { clipPath: inset(r, to), opacity: 0 }], { duration: 250, easing: 'cubic-bezier(.4, 0, .2, 1)' }).onfinish = () => g.remove(); });
  }
  const inset = (r, b) => `inset(${[b.top - r.top, r.right - b.right, r.bottom - b.bottom, b.left - r.left].map(n => Math.max(0, Math.round(n)) + 'px').join(' ')} round 22px)`;
  /** จอ 900 ถึง 1199px: รายการแชตหลบให้ระหว่างที่แผงเปิด ไม่อย่างนั้นบทสนทนาเหลือ 300px · ปิดแผงแล้วกลับมาตามที่ลูกค้าตั้งไว้ */
  function room(open) { const v = $('.chat.view'); if (!v) return; if (open && DESK.matches && !WIDE.matches && !v.classList.contains('side-off')) { S.side = true; v.classList.add('side-off'); } else if (S.side && (!open || WIDE.matches)) { S.side = false; v.classList.toggle('side-off', !!localStorage.getItem('sideOff')); } }
  function sync() { // แผงเปิดหรือปิดจากทางไหนก็ตาม (การ์ดในแชต ปุ่ม สลับโหมด): ปุ่มและแท็บตามเสมอ
    const c = $('#canvas'), open = !!c && !c.hidden; if (!on() || open === S.shown) return; S.shown = open; room(open); const from = S.from; S.from = null; draw(); if (!open || calm.matches || !c.animate) return; const r = c.getBoundingClientRect();
    if (from) c.animate([{ clipPath: inset(r, from), opacity: .6 }, { opacity: 1, offset: .3 }, { clipPath: 'inset(0 round 28px)', opacity: 1 }], { duration: 440, easing: OUT }); else c.animate([{ transform: 'translateX(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: OUT });
    if (!DESK.matches && from) c.querySelector('.wp-tabs [aria-selected=true]')?.focus({ preventScroll: true });
  }
  /** คลิกที่ขั้นตอน (steps.js ถามก่อนเปิดแผ่น) · true = จัดการในแถบแล้ว */
  function step(m, b) {
    if (!on()) return false; const c = $('#canvas'); if (c.contains(b)) { const key = wkNo(m) + ':' + b.dataset.wks; flip(S.open, key); if (S.open.has(key)) wkLog(m).then?.(soon); draw(); return true; }
    if (c.hidden || !DESK.matches || !chat.msgs.includes(m)) return false; goStep(m, b.dataset.wks ?? b.dataset.wkat, b.dataset.wks != null); return true;
  }
  function goStep(m, id, open) {
    const js = jobs(), j = js.find(x => x.ans.some(a => a.m === m)); if (!j) return; S.pick = true; S.tab = 'plan'; if (open && id != null) { S.open.add(wkNo(m) + ':' + id); wkLog(m).then?.(soon); } S.open.add('j:' + j.i); if (js.filter(hasPlan).length > 5) S.more.add('jobs'); if (id != null) S.more.add('job:' + j.i); draw();
    const row = id != null && $(`#wp-plan [data-wk="${wkNo(m)}"][data-wks="${CSS.escape(String(id))}"]`); if (row) { row.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); row.focus({ preventScroll: true }); } else $('#wp-plan').scrollTop = 0;
  }
  const flip = (s, k) => s.has(k) ? s.delete(k) : s.add(k);

  // ---------- เลือกช่องหรือสไลด์แล้วสั่ง AI ----------
  /** ใส่ข้อความลงช่องพิมพ์ให้พิมพ์ต่อได้เลย */
  function tell(text) { const t = $('#t'); if (!t) return; if (!DESK.matches) $('#cv-x').click(); t.value = (t.value.trim() ? t.value.trimEnd() + '\n' : '') + text; t.oninput?.(); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
  function unpick() { S.cell = null; $('#canvas .wp-pick')?.remove(); document.querySelectorAll('#cv-s .wp-on').forEach(x => x.classList.remove('wp-on')); }
  function bar(label, text) {
    let p = $('#canvas .wp-pick'); if (!p) { p = document.createElement('div'); p.className = 'wp-pick'; $('#canvas .cv-b').append(p); } p.dataset.t = text;
    p.innerHTML = `<span data-notr>${label}</span><button type="button" class="v-btn ink" data-wptell>${ic('sparkles', 'sm')} ${L4('สั่ง AI แก้', 'Ask the AI to change it')}</button><button type="button" class="wp-ib" data-wpun aria-label="${L4('เลิกเลือก', 'Clear the selection')}">${ic('x')}</button>`;
  }
  function pickCell(e) {
    const f = chat.uf, box = $('#cv-s'); if (S.live !== 'uf' || !f || f.shown !== f.ver || !box || e.target.closest('input, textarea, button, a, [contenteditable=true]')) return;
    const s = e.target.closest('.uf-slide'); if (s) { const k = [...box.querySelectorAll('.uf-slide')].indexOf(s) + 1, name = s.getAttribute('aria-label') || ''; unpick(); s.classList.add('wp-on'); return bar(`<b>${L4('สไลด์', 'Slide')} ${k}</b> ${esc(name === String(k) ? '' : name)}`, L4(`แก้สไลด์ที่ ${k}${name && name !== String(k) ? ` "${name}"` : ''} ในไฟล์ "${f.name}": `, `Change slide ${k}${name && name !== String(k) ? ` "${name}"` : ''} in "${f.name}": `)); }
    const td = e.target.closest('td[data-r]'), th = e.target.closest('.uf-grid th'); if (!td && !th) return; const sh = f.data.sheets?.[chat.ufSheet || 0], H = sh?.rows.length || 0, wide = Math.max(1, ...(sh?.rows || []).map(r => r.length)); if (!H) return;
    let a; if (td) { const r = +td.dataset.r, c = +td.dataset.c, o = e.shiftKey && S.cell?.o; a = o ? { r0: Math.min(o.r, r), r1: Math.max(o.r, r), c0: Math.min(o.c, c), c1: Math.max(o.c, c), o } : { r0: r, r1: r, c0: c, c1: c, o: { r, c } }; }
    else { const col = th.closest('thead'), k = col ? th.cellIndex - 1 : +th.textContent - 1; if (k < 0) return; a = col ? { r0: 0, r1: H - 1, c0: k, c1: k, o: { r: 0, c: k }, all: 'c' } : { r0: k, r1: k, c0: 0, c1: wide - 1, o: { r: k, c: 0 }, all: 'r' }; }
    unpick(); S.cell = a; let left = 6000; for (const x of box.querySelectorAll('td[data-r]')) { const r = +x.dataset.r, c = +x.dataset.c; if (r > a.r1 || !left) break; if (r >= a.r0 && c >= a.c0 && c <= a.c1) { x.classList.add('wp-on'); left--; } }
    const one = a.r0 === a.r1 && a.c0 === a.c1, ref = one ? colL(a.c0) + (a.r0 + 1) : `${colL(a.c0)}${a.r0 + 1}:${colL(a.c1)}${a.r1 + 1}`, now = one ? sh.rows[a.r0]?.[a.c0] ?? '' : '', where = f.data.sheets.length > 1 ? L4(` แผ่นงาน "${sh.name}"`, ` on sheet "${sh.name}"`) : '';
    const what = a.all === 'c' ? L4(`คอลัมน์ ${colL(a.c0)}`, `column ${colL(a.c0)}`) : a.all === 'r' ? L4(`แถวที่ ${a.r0 + 1}`, `row ${a.r0 + 1}`) : L4(`ช่อง ${ref}`, `cell${one ? '' : 's'} ${ref}`), txt = one && now !== '' ? String(td.textContent || val(now)).trim().slice(0, 60) : '';
    bar(`<b>${what[0].toUpperCase() + what.slice(1)}</b> ${esc(txt)}`, L4(`แก้${what}${where} ในไฟล์ "${f.name}"${txt ? ` (ตอนนี้ ${txt})` : ''}: `, `Change ${what}${where} in "${f.name}"${txt ? ` (now ${txt})` : ''}: `));
  }

  // ---------- ประกอบ ----------
  const saved = () => Math.round(+localStorage.getItem('wpW') || 0), widen = w => { const r = document.documentElement.style; if (w > 0) r.setProperty('--wp-w', w + 'px'); else r.removeProperty('--wp-w'); }, keepW = () => { const g = $('.wp-grip'), w = $('#canvas').offsetWidth; localStorage.setItem('wpW', w); widen(w); g?.setAttribute('aria-valuenow', w); };
  function grip(c) {
    const g = document.createElement('div'); g.className = 'wp-grip'; g.tabIndex = 0; for (const [k, v] of Object.entries({ role: 'separator', 'aria-orientation': 'vertical', 'aria-label': L4('ปรับความกว้างของแถบงาน', 'Width of the work panel'), 'aria-valuemin': 380, 'aria-valuemax': 1400, 'aria-valuenow': saved() || 540 })) g.setAttribute(k, v);
    g.onpointerdown = e => { if (e.button) return; e.preventDefault(); g.setPointerCapture(e.pointerId); const r = c.getBoundingClientRect().right, off = e.clientX - c.getBoundingClientRect().left; c.dataset.drag = ''; g.onpointermove = v => widen(Math.max(380, Math.round(r - v.clientX + off))); g.onpointerup = g.onpointercancel = () => { g.onpointermove = g.onpointerup = g.onpointercancel = null; c.removeAttribute('data-drag'); keepW(); }; };
    g.ondblclick = () => { localStorage.removeItem('wpW'); widen(0); }; g.onkeydown = e => { const d = { ArrowLeft: 24, ArrowRight: -24 }[e.key]; if (!d) return; e.preventDefault(); widen(Math.max(380, c.offsetWidth + d)); requestAnimationFrame(keepW); }; return g;
  }
  function clicks(e) {
    if (e.target.closest('[data-askown]') && !DESK.matches) $('#cv-x').click(); // มือถือ: แถบเต็มจอ ปิดก่อนช่องพิมพ์จึงเห็น
    const a = askAnswer(e); if (a != null) { if (!chat.busy) { e.preventDefault(); const t = $('#t'); t.value = a; t.oninput?.(); send(); } return; }
    const b = e.target.closest('button, input, a'); if (e.target.closest('#cv-s')) { if (b) unpick(); else pickCell(e); } if (!b) return; const d = b.dataset, js = () => files(jobs()), file = k => js().find(f => f.key === k);
    if (d.wpt) return show(d.wpt, { pick: true });
    if (d.wpf != null) { flip(S.open, 'f:' + d.wpf); return draw(); } if (d.wpmore != null) { S.more.add(d.wpmore); return draw(); } if (d.wpjob != null) { flip(S.open, 'j:' + d.wpjob); return draw(); } if (d.wpsrc != null) { flip(S.open, 'src:' + d.wpsrc); return draw(); } if (d.wpag != null) { flip(S.open, d.wpag); return draw(); }
    if (d.wpout != null) { const p = pieces().find(x => x.key === d.wpout); return p && bring(p); } if (d.wpredo != null) { D.delete(d.wpredo); return draw(); } if (d.wpmem != null) return memorySheet(); if (d.wptell != null) { const t = $('#canvas .wp-pick').dataset.t; unpick(); return tell(t); } if (d.wpun != null) return unpick(); if (d.wpagain != null) return S.again && bring(S.again);
    if (d.wpatt != null) { const [i, k] = d.wpatt.split(':').map(Number), f = read(chat.msgs[i]).att[k]; return f && fileSheet(f.name, f.text); }
    if (d.wpgo != null) { const [n, id] = d.wpgo.split(':'), m = chat.msgs.find(x => x._wk === +n); return m && goStep(m, id, true); }
    if (d.wkfull != null || d.wkretry != null) { const r = b.closest('li')?.querySelector('[data-wks]'), m = r && chat.msgs.find(x => x._wk === +r.dataset.wk); if (!m) return; if (d.wkretry != null) { wkLog(m).then?.(soon); return draw(); } const key = r.dataset.wk + ':' + r.dataset.wks, s = S.full.get(key) || new Set(); flip(s, d.wkfull); S.full.set(key, s); return draw(); }
    if (d.wpbase != null) { const f = file(d.wpbase), x = diffOf(f); return x?.vs?.length > 1 && V1.menu(b, x.vs.slice(0, 30).map(v => [v, null, 'v' + v, '', v === x.from ? ic('check', 'sm') : '']), v => { V1.close(); S.base.set(f.key, +v); draw(); }, { w: 180, label: L4('เทียบกับรุ่น', 'Compare with version') }); }
    if (d.wpcopy != null || d.wpsave != null) { const f = file(d.wpcopy ?? d.wpsave); if (!f) return; (async () => { const x = f.kind === 'code' ? null : await get((f.kind === 'art' ? '/artifacts/' : '/files/') + f.id + '?v=' + f.v), t = x ? pageText(x) : f.text; if (d.wpcopy != null) return copy(t, b); if (f.kind === 'uf') return ufDownload(x); const l = document.createElement('a'), name = f.kind === 'art' || (f.page && f.key === f.out) ? f.name.replace(/[\\/:*?"<>|]+/g, '_') + (f.page === 'svg' ? '.svg' : '.html') : f.name.includes('.') ? f.name.split('/').pop() : 'code.txt'; l.href = URL.createObjectURL(new Blob([t], { type: f.kind === 'art' ? 'text/html' : 'text/plain' })); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 4000); })().catch(x => toast(x.message, 'bad')); }
  }
  /** เรียกทุกครั้งที่วาดหน้าแชต ก่อนมีอะไรเปิดในแผง */
  function mount() {
    const c = $('#canvas'); S = blank(); if (typeof UI1 === 'undefined' || !UI1 || !c || c.querySelector('.wp-body')) return; Object.assign(chat, { art: null, uf: null, gf: null }); widen(saved());
    const el = (cls, id, html = '') => Object.assign(document.createElement('div'), { className: cls, ...(id && { id }), innerHTML: html }), top = el('wp-top'), list = el('wp-tabs'), body = el('wp-body'), o = el('wp-out', 'wp-out'), kids = [...c.children]; c.setAttribute('aria-label', L4('แถบงาน', 'Work panel')); list.setAttribute('role', 'tablist'); list.setAttribute('aria-label', L4('แถบงาน', 'Work panel'));
    top.append(list, c.querySelector('#cv-x')); o.append(...kids); body.append(o); for (const k of ['files', 'plan', 'src']) body.append(el('wp-pane', 'wp-' + k)); for (const p of body.children) { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', 'wpt-' + p.id.slice(3)); if (p !== o) p.tabIndex = 0; } c.append(top, body, grip(c));
    c.querySelector('#cv-t').insertAdjacentHTML('afterend', `<button type="button" class="wp-ib" id="cv-p" aria-haspopup="menu" hidden>${ic('down', 'sm')}</button>`); c.querySelector('#cv-sh').insertAdjacentHTML('beforebegin', `<button type="button" class="v-btn ink" id="cv-pub" hidden></button><button type="button" class="icon-btn" id="cv-m" hidden aria-haspopup="menu" aria-label="${L4('คำสั่งอื่น', 'More')}">${V1.icon('dots')}</button>`);
    c.querySelector('.cv-b').insertAdjacentHTML('beforeend', `<div class="wp-wait" role="status"><i class="bgw-dots" aria-hidden="true"></i><p>${L4('กำลังเปิด…', 'Opening…')}</p><p>${L4('เปิดชิ้นนี้ไม่ได้', 'This piece could not be opened')}</p><button type="button" class="wp-btn" data-wpagain>${L4('ลองใหม่', 'Try again')}</button></div>`);
    c.addEventListener('click', clicks); c.addEventListener('change', e => { if (e.target.dataset.wpauto != null) localStorage.setItem('wpAuto', e.target.checked ? '1' : '0'); }); c.addEventListener('dblclick', e => { if (e.target.closest('#cv-s td')) unpick(); });
    list.onkeydown = e => { const l = [...list.children], i = l.indexOf(document.activeElement), k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[e.key]; if (k == null || i < 0) return; e.preventDefault(); const b = l[(k + l.length) % l.length]; show(b.dataset.wpt, { pick: true }); $('#wpt-' + b.dataset.wpt)?.focus(); };
    c.querySelector('#cv-p').onclick = e => { const now = shown(); V1.menu(e.currentTarget, pieces().map(p => [esc(p.key), iconOf(p), `<span data-notr>${esc(p.name)}</span>`, [p.path && p.path !== p.name ? p.path : typeOf(p), p.v && 'v' + p.v].filter(Boolean).join(' · '), p.key === now ? ic('check', 'sm') : '']), v => { V1.close(); const p = pieces().find(x => x.key === v); if (p) bring(p); }, { w: 320, label: L4('ผลงานในแชตนี้', 'Results in this chat') }); };
    c.querySelector('#cv-v').addEventListener('change', e => { const h = !chat.art && S.live === 'canvas' && pieces().find(x => x.key === S.cv?.key)?.all[e.target.value - 1]; if (h) openCanvas(h); });
    c.querySelector('#cv-pub').onclick = () => { const a = chat.art; if (a?.id) sitePublish({ src: 'artifact', src_id: a.id, title: a.title }); else if (needs()) location.href = '/plans?from=artifact'; };
    c.querySelector('#cv-m').onclick = e => V1.menu(e.currentTarget, [['cv-pub', 'rocket'], ['cv-sh', 'share'], ['cv-dl', 'download'], ['cv-tc', 'code']].filter(([id]) => !$('#' + id).hidden && (id !== 'cv-pub' || getComputedStyle($('#cv-pub')).display === 'none')).map(([id, i]) => id === 'cv-pub' ? [id, i, 'Publish (Lite)', L4('ใช้ได้ตั้งแต่แพลน Lite', 'From the Lite plan up')] : [id, i, $('#' + id).getAttribute('aria-label')]), id => { V1.close(); $('#' + id).click(); }, { w: 240, label: L4('คำสั่งอื่น', 'More') }); // แผงแคบ: แชร์ ดาวน์โหลด และทำต่อใน Code อยู่ในเมนูนี้ · Publish (Lite) ด้วยเมื่อหัวแผงมีทั้งตัวเลือกหน้าและตัวเลือกรุ่น
    new MutationObserver(sync).observe(c, { attributes: true, attributeFilter: ['hidden'] });
  }
  /** ปุ่มในแถวบนของแชต (v1.js วางก่อนวงลิมิต) */
  function btn() {
    if (!on()) return null; const b = document.createElement('button'); b.type = 'button'; b.id = 'wpb'; b.className = 'v-isle v-rnd'; b.hidden = true; b.setAttribute('aria-controls', 'canvas'); b.innerHTML = `${V1.plate()}${V1.icon('side')}<i class="wp-pt" aria-hidden="true"></i>`;
    b.onclick = () => { if ($('#canvas').hidden) show('', { from: b }); else $('#cv-x').click(); }; return b;
  }
  WIDE.addEventListener('change', () => { if (on()) room(S.shown); });
  return { mount, btn, soon, show, out, page, fresh, join, piece, parts, link, may, shut, step, cmp, sheets: sheetDiff, get state() { return S; } };
})();
