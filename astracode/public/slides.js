/* global document, Image, fetch */
// สไลด์จาก Markdown ที่จัดหน้าเอง: ลองขนาดตัวอักษรกับกล่องจริงจนพอดี ยาวเกินก็แบ่งเป็นสไลด์ถัดไป จึงไม่มีข้อความล้นหรือรูปทับข้อความ
// ใช้ที่เดียวกันทั้งสามที่: ภาพตัวอย่างข้างแชต ไฟล์ .pptx ที่ดาวน์โหลด และเครื่องมือ check_slides ในเบราว์เซอร์ของเซิร์ฟเวอร์ (src/slidekit.js)
// "# หัวข้อ" ขึ้นสไลด์ใหม่ · "- ข้อ" = bullet · | ตาราง | · ![คำบรรยาย](ลิงก์รูป) · "> " = โน้ตผู้พูด · หน่วยเป็นนิ้ว 1 นิ้ว = 96 px หน้าละ 13.33 × 7.5
window.SLD = (() => {
  const W = 13.33, H = 7.5, IN = 96, FONT = "Tahoma, 'Noto Sans Thai', Loma, Garuda, sans-serif", INK = '1F2937', BODY = '374151', ACC = 'D97757', GREY = '6B7280';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), plain = s => String(s).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\((?:https?:|\/)[^)]*\)/g, '$1'), PIC = /!\[([^\]\n]*)\]\(\s*<?((?:https?:\/\/|\/(?:api|logo)\/|data:image\/)[^)\s>]+)>?[^)]*\)/g;
  /** ข้อความหนึ่งบรรทัด → ช่วงตัวหนาและตัวธรรมดา */
  const runs = s => String(s).split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(x => ({ t: plain(x), b: /^\*\*[^*]+\*\*$/.test(x) })), spans = r => r.map(x => x.b ? `<b>${esc(x.t)}</b>` : esc(x.t)).join('');

  function parse(src) {
    const out = []; let cur = null, code = false; const add = title => { cur = { title, body: [], notes: [] }; out.push(cur); };
    for (const l of String(src).replace(/\r/g, '').split('\n')) {
      if (/^\s*```/.test(l)) { code = !code; continue; } const h = !code && /^#{1,2}\s+(.*)$/.exec(l); if (h) { add(h[1].trim()); continue; } if (!code && /^---+\s*$/.test(l)) { cur = null; continue; }
      if (!cur) { if (!l.trim()) continue; add(''); } if (!code && /^>\s?/.test(l)) cur.notes.push(l.replace(/^>\s?/, '')); else cur.body.push(l);
    }
    return out.filter(s => s.title || s.body.some(x => x.trim()));
  }
  /** เนื้อของสไลด์ → ข้อความ ตาราง รูป */
  function parts(s) {
    const text = [], rows = [], pics = []; for (const l0 of s.body) {
      const l = l0.replace(PIC, (_, alt, url) => { pics.push({ alt, url }); return ''; }); if (!l.trim()) continue;
      if (/^\s*\|.*\|\s*$/.test(l)) { if (!/^\s*\|[\s:|-]+\|\s*$/.test(l)) rows.push(l.trim().replace(/^\||\|$/g, '').split('|').map(x => plain(x.trim()))); continue; }
      const h = /^#{3,6}\s+(.*)$/.exec(l), m = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(l); text.push(h ? { r: [{ t: plain(h[1]), b: true }], lv: 0 } : { r: runs(m ? m[3] : l.trim()), lv: m ? Math.min(3, m[1].replace(/\t/g, '  ').length >> 1) : 0, dot: !!m, no: m?.[2] });
    }
    const w = Math.max(0, ...rows.map(r => r.length)); return { text, rows: rows.map(r => [...r, ...Array(w - r.length).fill('')]), pics };
  }

  // ---- วัดด้วยกล่องจริงในหน้าเว็บ ----
  let host = null; const box = () => { if (!host?.isConnected) { host = document.createElement('div'); host.setAttribute('aria-hidden', 'true'); host.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none'; document.body.append(host); } return host; };
  /** เครื่องที่ไม่มี Tahoma (โทรศัพท์ เซิร์ฟเวอร์) วัดในกล่องแคบลงเล็กน้อย เผื่อตัวอักษรจริงกว้างกว่า */
  let thin = 0; const tight = () => { if (thin) return thin; const g = document.createElement('canvas').getContext('2d'), w = f => { g.font = '100px ' + f; return g.measureText('mmmiiiWkyber 0123').width; }; return thin = Math.abs(w('Tahoma, monospace') - w('monospace')) > 1 ? .985 : .93; };
  const css = (o, pt) => `font:${o.bold ? 700 : 400} ${pt * 96 / 72}px/1.22 ${FONT};color:#${o.color};text-align:${o.align || 'left'};overflow-wrap:anywhere;white-space:pre-wrap`;
  const list = (items, pt) => items.map(x => { const px = pt * 96 / 72, pad = x.dot ? (x.lv + 1) * 1.35 : x.lv * 1.35; return `<p style="margin:0 0 ${px * .38}px;padding-left:${pad * px}px;${x.dot ? `text-indent:${-1.1 * px}px` : ''}">${x.dot ? `<span style="display:inline-block;width:${1.1 * px}px;text-indent:0">${x.no ? esc(x.no) + '.' : '•'}</span>` : ''}${spans(x.r)}</p>`; }).join('');
  const high = (html, w, o, pt) => { const b = box(); b.style.width = w * IN * tight() + 'px'; b.innerHTML = `<div style="${css(o, pt)}">${html}</div>`; return b.firstChild.getBoundingClientRect().height / IN; };
  const best = (sizes, ok) => sizes.find(ok) || 0, num = s => /^[-+(฿$€£]*\s*[\d,]+(?:\.\d+)?\s*(?:%|บาท|ล้าน|฿)?\)?$/.test(s);
  const tableHtml = (rows, pt, col) => `<table style="border-collapse:collapse;width:100%;table-layout:${col ? 'fixed' : 'auto'}">${col ? `<colgroup>${col.map(w => `<col style="width:${w * IN}px">`).join('')}</colgroup>` : ''}${rows.map((r, i) => `<tr>${r.map(c => `<td style="border:1px solid #D1D5DB;padding:${.05 * IN}px ${.1 * IN}px;vertical-align:middle;${i ? '' : 'font-weight:700;background:#F3F4F6;'}text-align:${num(c) ? 'right' : 'left'}">${esc(c) || '&nbsp;'}</td>`).join('')}</tr>`).join('')}</table>`;
  /** ความกว้างคอลัมน์ตามเนื้อหา แล้ววัดความสูงของแต่ละแถว */
  function table(rows, w, pt) {
    const b = box(); b.style.width = w * IN * tight() + 'px'; b.innerHTML = `<div style="${css({ color: BODY }, pt)}">${tableHtml(rows, pt)}</div>`; const cells = [...b.querySelector('tr').children].map(c => c.getBoundingClientRect().width), sum = cells.reduce((a, x) => a + x, 0), col = cells.map(x => x / sum * w);
    b.innerHTML = `<div style="${css({ color: BODY }, pt)}">${tableHtml(rows, pt, col.map(x => x * tight()))}</div>`; const hs = [...b.querySelectorAll('tr')].map(r => r.getBoundingClientRect().height / IN); return { col, hs, h: hs.reduce((a, x) => a + x, 0), wide: b.firstChild.firstChild.scrollWidth > w * IN + 2 };
  }

  /** รูปจากลิงก์ → data URL กับขนาดจริง · เปิดไม่ได้ = null · หน้าเว็บโหลดได้เฉพาะจากเราเองกับ jsdelivr (CSP) · โลโก้ที่ AI เขียนที่อยู่เอง: ?kept (src/sitelogo.js) */
  async function picture(url) {
    try { let src = url; if (!url.startsWith('data:')) { const u = url.replace(/^https:\/\/kyber\.hypatir\.dev(?=\/)/, ''), logo = /^\/logo\/[^?#]+/.exec(u); if (!/^(?:\/(?!\/)|https:\/\/cdn\.jsdelivr\.net\/)/.test(u)) return null; const r = await fetch(logo ? logo[0] + '?kept' : u); if (!r.ok) return null; const b = await r.blob(); if (!/^image\//.test(b.type) || b.size > 8e6) return null; src = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }); } const im = new Image(); im.src = src; await im.decode(); if (/^data:image\/(?:webp|avif|svg)/.test(src)) { const c = document.createElement('canvas'), z = /^data:image\/svg/.test(src) ? Math.max(1, Math.min(4, 1200 / Math.max(im.naturalWidth, im.naturalHeight, 1))) : 1; c.width = Math.round((im.naturalWidth || 1200) * z); c.height = Math.round((im.naturalHeight || 800) * z); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); src = c.toDataURL('image/png'); } return { src, w: im.naturalWidth || 1200, h: im.naturalHeight || 800 }; } catch { return null; }
  }
  // รูปเล็ก (โลโก้ 128 px) ขยายเต็มช่องแล้วแตกเป็นเหลี่ยม: ใหญ่สุดเท่าที่ยังคม
  const tiny = p => Math.max(p.w, p.h) <= 160, into = (p, x, y, w, h) => { const f = Math.min(w / p.w, h / p.h, 1 / (tiny(p) ? 72 : 40)); return { k: 'pic', src: p.src, alt: p.alt, x: x + (w - p.w * f) / 2, y: y + (h - p.h * f) / 2, w: p.w * f, h: p.h * f }; };

  /** Markdown → สไลด์ที่จัดแล้ว [{ no, from (สไลด์ในต้นฉบับ), title, els, notes, small, more }] */
  async function plan(src, { load = picture } = {}) {
    const out = [], S = parse(src); for (const [k, s] of S.entries()) {
      const P = parts(s), pics = (await Promise.all(P.pics.slice(0, 4).map(async p => { const x = await load(p.url); return x && { ...x, alt: p.alt }; }))), good = pics.filter(Boolean), lost = P.pics.length - good.length, base = { from: k + 1, lost }, X = .6, WW = 12.13, TOP = 1.6, BOT = 6.85;
      if (k === 0 && !P.rows.length && !good.length && P.text.length <= 3 && !P.text.some(t => t.dot)) { // หน้าปก
        const o = { color: INK, bold: true }, T = esc(plain(s.title)), pt = best([44, 40, 36, 32], z => high(T, 11.5, o, z) <= z / 72 * 1.5) || best([44, 40, 36, 32, 28, 24, 20], z => high(T, 11.5, o, z) <= 2.1) || 18, h = high(esc(plain(s.title)), 11.5, o, pt), o2 = { color: GREY }, sub = P.text, p2 = sub.length ? best([22, 20, 18, 16, 14], z => high(list(sub, z), 11.5, o2, z) <= 1.7) || 12 : 0;
        out.push({ ...base, cover: true, title: plain(s.title), notes: s.notes, pt: Math.min(pt, p2 || pt), els: [{ k: 'rect', x: .9, y: 3.95 - h - .4, w: 1.1, h: .09, color: ACC }, { k: 'text', r: [{ r: [{ t: plain(s.title) }], lv: 0 }], x: .9, y: 3.95 - h, w: 11.5, h: h + .05, pt, ...o, anchor: 'b' }, ...(sub.length ? [{ k: 'text', r: sub, x: .9, y: 4.25, w: 11.5, h: 1.8, pt: p2, ...o2 }] : [])] }); continue;
      }
      const o = { color: INK, bold: true }, tp = s.title ? best([28, 26, 24, 22, 20, 18], z => high(esc(plain(s.title)), WW, o, z) <= (z > 22 ? .6 : .95)) || 16 : 0;
      const page = (els, pt, more) => out.push({ ...base, title: plain(s.title), notes: more ? [] : s.notes, more, pt, els: [...(s.title ? [{ k: 'text', r: [{ r: [{ t: plain(s.title) + (more ? /[ก-ฮ]/.test(s.title) ? ' (ต่อ)' : ' (cont.)' : '') }], lv: 0 }], x: X, y: .45, w: WW, h: .98, pt: tp, ...o, anchor: 'm' }] : []), ...els] });
      const y0 = s.title ? TOP : .6, full = BOT - y0, tx = { color: BODY }, side = good.length && (P.text.length || P.rows.length), w = side ? (good.every(tiny) ? 9.6 : 6.5) : WW, room = z => high(list(P.text, z), w, tx, z), nP = good.length, box4 = (x, y, W0, H0) => nP === 1 ? [into(good[0], x, y, W0, H0)] : good.map((p, i) => { const c = side ? 1 : 2, n = side ? nP : Math.ceil(nP / 2), cw = (W0 - .25 * (c - 1)) / c, ch = (H0 - .25 * (n - 1)) / n; return into(p, x + (i % c) * (cw + .25), y + Math.floor(i / c) * (ch + .25), cw, ch); });
      const P1 = good.length ? box4(side ? X + w + .35 : X, y0, side ? WW - w - .35 : WW, full) : [];
      if (!P.rows.length) {
        if (!P.text.length) { page(P1, 0); continue; }
        const one = best([24, 22, 20, 18, 16], z => room(z) <= full); const solo = () => page([{ k: 'text', r: P.text, x: X, y: y0, w, h: full, pt: one, ...tx }, ...P1], one); if (one >= 20) { solo(); continue; }
        // สองคอลัมน์ เมื่อมีหลายข้อสั้น ๆ
        if (!side && P.text.length >= 6) { const cw = 5.9, half = z => { let a = 0, i = 0; const hs = P.text.map(t => high(list([t], z), cw, tx, z)), all = hs.reduce((q, x) => q + x, 0); while (i < hs.length - 1 && a + hs[i] / 2 < all / 2) a += hs[i++]; while (i < P.text.length - 1 && P.text[i].lv > 0) i++; return i; }, z2 = best([20, 18, 16].filter(z => z > one), z => { const i = half(z); return high(list(P.text.slice(0, i), z), cw, tx, z) <= full && high(list(P.text.slice(i), z), cw, tx, z) <= full; }); if (z2) { const i = half(z2); page([{ k: 'text', r: P.text.slice(0, i), x: X, y: y0, w: cw, h: full, pt: z2, ...tx }, { k: 'text', r: P.text.slice(i), x: X + WW - cw, y: y0, w: cw, h: full, pt: z2, ...tx }], z2); continue; } }
        if (one) { solo(); continue; } const z = best([15, 14], q => room(q) <= full); if (z) { page([{ k: 'text', r: P.text, x: X, y: y0, w, h: full, pt: z, ...tx }, ...P1], z); continue; }
        // ยาวเกิน: แบ่งเป็นหลายสไลด์
        let rest = P.text.flatMap(t => high(list([t], 16), w, tx, 16) <= full ? [t] : cutItem(t, x => high(list([x], 16), w, tx, 16) <= full)), n = 0; while (rest.length) { let i = rest.length; while (i > 1 && high(list(rest.slice(0, i), 16), w, tx, 16) > full) i--; while (i > 1 && i < rest.length && rest[i].lv > 0) i--; page([{ k: 'text', r: rest.slice(0, i), x: X, y: y0, w, h: full, pt: 16, ...tx }, ...(n ? [] : P1)], 16, n++); rest = rest.slice(i); } continue;
      }
      // ตาราง (มีข้อความนำได้)
      const lead = P.text.length ? best([18, 16, 14, 12], z => room(z) <= full * .42) || 12 : 0, lh = lead ? Math.min(full * .5, room(lead) + .15) : 0, ty = y0 + lh, th = BOT - ty, L = lead ? [{ k: 'text', r: P.text, x: X, y: y0, w, h: lh, pt: lead, ...tx }] : [];
      const z = best([16, 14, 13, 12], q => { const t = table(P.rows, w, q); return t.h * 1.06 <= th && !t.wide; }); if (z) { const t = table(P.rows, w, z); page([...L, { k: 'table', rows: P.rows, x: X, y: ty, w, h: t.h, col: t.col, hs: t.hs, pt: z }, ...P1], Math.min(z, lead || z)); continue; }
      const t = table(P.rows, w, 12), head = P.rows[0], many = Math.ceil((t.h - t.hs[0]) * 1.06 / (full - t.hs[0])), each = lh ? 1e9 : Math.ceil((P.rows.length - 1) / many) + 1; let i = 1, n = 0; while (i < P.rows.length) { const y = n ? y0 : ty, lim = (BOT - y) / 1.06; let h = t.hs[0], j = i; while (j < P.rows.length && j - i < each && (j === i || h + t.hs[j] <= lim)) h += t.hs[j++]; page([...(n ? [] : L), { k: 'table', rows: [head, ...P.rows.slice(i, j)], x: X, y, w, h, col: t.col, hs: [t.hs[0], ...t.hs.slice(i, j)], pt: 12 }, ...(n ? [] : P1)], 12, n++); i = j; }
      if (P.rows.length === 1) page([...L, { k: 'table', rows: P.rows, x: X, y: ty, w, h: t.h, col: t.col, hs: t.hs, pt: 12 }, ...P1], 12);
    }
    box().innerHTML = ''; return out.map((s, i) => ({ ...s, no: i + 1 }));
  }
  /** ข้อเดียวยาวเกินหนึ่งหน้า: ตัดที่ช่องว่าง */
  function cutItem(t, ok) { const words = t.r.map(x => x.t).join('').match(/[^ ]* +|[^ ]+/g) || [], out = []; let cur = ''; for (const x of words) { if (cur && !ok({ ...t, r: [{ t: cur + x }] })) { out.push({ ...t, r: [{ t: cur.trim() }], dot: t.dot && !out.length }); cur = ''; } cur += x; } if (cur.trim()) out.push({ ...t, r: [{ t: cur.trim() }], dot: t.dot && !out.length }); return out; }

  /** ภาพของสไลด์ (HTML ขนาด 1280 × 720) */
  function node(s) {
    const at = e => `position:absolute;left:${e.x * IN}px;top:${e.y * IN}px;width:${e.w * IN}px;height:${e.h * IN}px`;
    return `<div class="sld" style="position:relative;width:${W * IN}px;height:${H * IN}px;background:#fff;overflow:hidden;font-family:${FONT}">${s.cover ? '' : `<div style="position:absolute;left:0;top:0;width:100%;height:${.12 * IN}px;background:#${ACC}"></div>`}${s.els.map(e => e.k === 'rect' ? `<div style="${at(e)};background:#${e.color}"></div>` : e.k === 'pic' ? `<img style="${at(e)}" src="${esc(e.src)}" alt="${esc(e.alt || '')}">` : e.k === 'table' ? `<div style="${at(e)};${css({ color: BODY }, e.pt)}">${tableHtml(e.rows, e.pt, e.col)}</div>` : `<div style="${at(e)};display:flex;flex-direction:column;justify-content:${{ m: 'center', b: 'flex-end' }[e.anchor] || 'flex-start'};${css(e, e.pt)}"><div>${list(e.r, e.pt)}</div></div>`).join('')}<div style="position:absolute;right:${.4 * IN}px;top:${7 * IN}px;font:${10 * 96 / 72}px ${FONT};color:#9CA3AF">${s.no}</div></div>`;
  }
  /** ใส่ภาพสไลด์ลงในหน้า ย่อให้พอดีกว้าง */
  async function view(el, src) {
    const L = await plan(src); el.innerHTML = L.map(s => `<figure class="uf-slide" data-notr aria-label="${esc(s.title || String(s.no))}"><div class="uf-sld">${node(s)}</div>${s.notes.length ? `<figcaption>${esc(s.notes.join(' '))}</figcaption>` : ''}</figure>`).join('');
    const fit = () => el.querySelectorAll('.uf-sld').forEach(b => { b.firstChild.style.transform = `scale(${b.clientWidth / (W * IN)})`; }); fit(); if (window.ResizeObserver) new ResizeObserver(fit).observe(el); return L;
  }
  /** เขียนลง PptxGenJS */
  function fill(P, L) {
    P.layout = 'LAYOUT_WIDE'; for (const s of L) {
      const sl = P.addSlide(); sl.background = { color: 'FFFFFF' }; if (!s.cover) sl.addShape(P.ShapeType.rect, { x: 0, y: 0, w: W, h: .12, fill: { color: ACC } });
      for (const e of s.els) {
        const at = { x: e.x, y: e.y, w: e.w, h: e.h }; if (e.k === 'rect') sl.addShape(P.ShapeType.rect, { ...at, fill: { color: e.color } }); else if (e.k === 'pic') sl.addImage({ ...at, data: e.src, altText: e.alt || undefined });
        else if (e.k === 'table') sl.addTable(e.rows.map((r, i) => r.map(c => ({ text: c, options: { align: num(c) ? 'right' : 'left', valign: 'middle', ...(i ? {} : { bold: true, fill: { color: 'F3F4F6' } }) } }))), { x: e.x, y: e.y, w: e.w, colW: e.col, rowH: e.hs, fontFace: 'Tahoma', fontSize: e.pt, color: BODY, margin: [.05, .1, .05, .1], border: { type: 'solid', pt: .75, color: 'D1D5DB' } });
        else sl.addText(e.r.flatMap(t => t.r.map((x, i) => ({ text: x.t, options: { ...(x.b && { bold: true }), ...(i === 0 && t.dot && { bullet: t.no ? { type: 'number', numberStartAt: +t.no, indent: e.pt * 1.1 } : { indent: e.pt * 1.1 } }), indentLevel: t.lv, breakLine: i === t.r.length - 1 } }))), { ...at, margin: 0, fontFace: 'Tahoma', fontSize: e.pt, bold: e.bold, color: e.color, valign: { m: 'middle', b: 'bottom' }[e.anchor] || 'top', paraSpaceAfter: e.r.length > 1 ? Math.round(e.pt * .38) : 0, fit: 'none' });
      }
      if (s.notes.length) sl.addNotes(s.notes.join('\n')); sl.addText(String(s.no), { x: 12.3, y: 6.95, w: .65, h: .3, fontSize: 10, color: '9CA3AF', align: 'right', margin: 0 });
    }
    return P;
  }
  /** ไฟล์ .pptx (Uint8Array) · PptxGenJS 3.12 เขียน <a:pPr> ซ้ำในย่อหน้าที่มีตัวหนาบางส่วน PowerPoint จะขอซ่อมไฟล์ จึงเก็บไว้ตัวแรกตัวเดียว */
  async function file(P, Zip, L) {
    const z = await Zip.loadAsync(await fill(P, L).write({ outputType: 'arraybuffer' })); for (const n of Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) z.file(n, (await z.file(n).async('string')).replace(/<a:p>[\s\S]*?<\/a:p>/g, p => { let k = 0; const x = p.replace(/<a:pPr\b(?:[^>]*\/>|[\s\S]*?<\/a:pPr>)/g, m => k++ ? '' : m); return /[ก-ฮ]/.test(x) ? x.replace(/ lang="en-US"/g, ' lang="th-TH" altLang="en-US"') : x; })); return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }
  return { parse, plan, node, view, file, picture };
})();
