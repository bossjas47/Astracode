// Kyber Canvas: เอกสารในบัญชีเปิดเป็นหน้ากระดาษข้างแชต · กดย่อหน้าเพื่อแก้ · เลือกข้อความแล้วสั่ง AI แก้เฉพาะส่วน (เห็นว่าเปลี่ยนอะไรก่อนกดใช้)
// โหลดเมื่อเปิดไฟล์เอกสารครั้งแรก (chat.js: loadCanvas) ใช้ตัวช่วยของ app.js / chat.js: $, api, md, esc, ic, toast, chat, ufSave, renderRich
// แบ่ง Markdown เป็นย่อหน้าที่บรรทัดว่าง (ไม่ตัดกลาง ``` )
function cvBlocks(src) {
  const out = []; let cur = [], fence = false;
  for (const l of String(src || '').replace(/\r/g, '').split('\n')) {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    if (!fence && !l.trim()) { if (cur.length) { out.push(cur.join('\n')); cur = []; } } else cur.push(l);
  }
  if (cur.length) out.push(cur.join('\n'));
  return out;
}
const cvTok = s => { try { return [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(s)].map(x => x.segment); } catch { return s.split(/(\s+)/).filter(Boolean); } };
// ต่างกันระดับคำ: [[0, เหมือน], [-1, ลบ], [1, เพิ่ม]] · ภาษาไทยตัดคำด้วย Intl.Segmenter
function cvDiff(a, b) {
  const A = cvTok(String(a)), B = cvTok(String(b)), out = [];
  const push = (t, s) => { if (!s) return; const l = out[out.length - 1]; if (l && l[0] === t) l[1] += s; else out.push([t, s]); };
  let p = 0; while (p < A.length && p < B.length && A[p] === B[p]) p++;
  let q = 0; while (q < A.length - p && q < B.length - p && A[A.length - 1 - q] === B[B.length - 1 - q]) q++;
  const X = A.slice(p, A.length - q), Y = B.slice(p, B.length - q), n = X.length, m = Y.length;
  push(0, A.slice(0, p).join(''));
  if (n * m > 4e6) { push(-1, X.join('')); push(1, Y.join('')); } // ยาวมาก: แสดงเก่า/ใหม่ทั้งก้อน
  else {
    const W = m + 1, T = new Uint32Array((n + 1) * W);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * W + j] = X[i] === Y[j] ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]);
    let i = 0, j = 0;
    while (i < n && j < m) { if (X[i] === Y[j]) { push(0, X[i]); i++; j++; } else if (T[(i + 1) * W + j] >= T[i * W + j + 1]) push(-1, X[i++]); else push(1, Y[j++]); }
    push(-1, X.slice(i).join('')); push(1, Y.slice(j).join(''));
  }
  push(0, A.slice(A.length - q).join(''));
  return out;
}
// ข้อความที่เลือก (ตามที่เห็นบนจอ) ตรงกับต้นฉบับ Markdown ของย่อหน้าเดียวพอดีหนึ่งจุด = แก้เฉพาะจุดนั้น · ไม่ตรง = แก้ทั้งย่อหน้าที่เลือกโดน
function cvTarget(B, i0, i1, txt) {
  const t = String(txt || '').trim(), one = i0 === i1 && t && B[i0].split(t).length === 2, at = one ? B[i0].indexOf(t) : 0;
  const text = one ? t : B.slice(i0, i1 + 1).join('\n\n'), J = a => a.join('\n\n');
  return { one: !!one, text,
    before: J(B.slice(0, i0)) + (one ? '\n\n' + B[i0].slice(0, at) : ''), after: (one ? B[i0].slice(at + t.length) + '\n\n' : '') + J(B.slice(i1 + 1)),
    apply: nt => { const C = B.slice(); C.splice(i0, i1 - i0 + 1, one ? B[i0].slice(0, at) + nt + B[i0].slice(at + t.length) : nt); return C.filter(x => x.trim()).join('\n\n'); } };
}
const CV_ACTS = [['shorter', 'สั้นลง'], ['formal', 'ทางการขึ้น'], ['translate', 'แปล'], ['expand', 'ขยายความ'], ['fix', 'ตรวจคำผิด']];
let cvPick = null;

function cvDoc(box, live) {
  const f = chat.uf, old = f.shown !== f.ver, B = cvBlocks(f.data.md);
  const bar = `<div class="uf-bar">${old ? `<span class="muted">${L4(`กำลังดู v${f.shown} (เก่า)`, `Viewing v${f.shown} (old)`)}</span><button type="button" class="btn blue sm" data-ufrest>${ic('undo', 'sm')} ${L4('ย้อนกลับไปใช้เวอร์ชันนี้', 'Go back to this version')}</button>` : `<span class="muted">${live ? '<b class="uf-live">AI เพิ่งแก้</b> · ' : ''}v${f.ver} · ${L4('กดย่อหน้าเพื่อแก้ · เลือกข้อความเพื่อสั่ง AI', 'click a paragraph to edit · select text to ask the AI')}</span>`}<span class="sp"></span>${old ? '' : `<button type="button" class="btn out sm" data-ufedit>${ic('pen', 'sm')} Markdown</button>`}<button type="button" class="btn out sm" data-cvx="docx">${ic('download', 'sm')} Word</button><button type="button" class="btn out sm" data-cvx="pdf">${ic('download', 'sm')} PDF</button></div>`;
  box.innerHTML = bar + `<div class="cv-desk"><div class="cv-paper b${old ? ' ro' : ''}" id="cvp">${B.map((b, i) => `<div class="cvb" data-i="${i}" data-notr>${md(b)}</div>`).join('') || (old ? '' : '<p class="muted">เอกสารว่าง กด "เพิ่มย่อหน้า" เพื่อเริ่มเขียน</p>')}${old ? '' : '<button type="button" class="cv-add" data-cvadd>+ เพิ่มย่อหน้า</button>'}</div></div>`;
  renderRich(box);
}
const cvSaveMd = (mdNew, note) => { const f = chat.uf; if (mdNew === f.data.md) return; f.data.md = mdNew; chat.ufNote = note || null; ufSave(); };
// แก้ย่อหน้าเดียว: เปลี่ยนเป็นช่องพิมพ์ Markdown ของย่อหน้านั้น · คลิกนอกช่อง = บันทึก · Esc = ยกเลิก
function cvEdit(i) {
  const box = $('#cv-s'), B = cvBlocks(chat.uf.data.md), el = i < B.length ? box.querySelector(`.cvb[data-i="${i}"]`) : box.querySelector('[data-cvadd]'); if (!el) return;
  const ta = Object.assign(document.createElement('textarea'), { className: 'cvb-ta', value: B[i] || '', spellcheck: true }); ta.setAttribute('aria-label', 'แก้ย่อหน้า (Markdown)');
  const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; };
  if (i < B.length) el.replaceWith(ta); else el.before(ta);
  fit(); ta.oninput = fit; ta.focus();
  let dead = false; const done = keep => { if (dead) return; dead = true; if (keep) { B[i] = ta.value.replace(/\s+$/, ''); cvSaveMd(B.filter(x => x.trim()).join('\n\n')); } cvDoc(box); };
  ta.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); done(false); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); done(true); } };
  ta.onblur = () => done(true);
}
function cvBar() {
  const p = $('#cvp'), old = document.querySelector('.cv-ai');
  if (old?.contains(document.activeElement)) return; // กำลังพิมพ์คำสั่งเอง
  const sel = getSelection(), txt = sel?.toString() || '', a = sel?.anchorNode, b = sel?.focusNode;
  const blk = n => (n?.nodeType === 1 ? n : n?.parentElement)?.closest?.('.cvb');
  const A = blk(a), Z = blk(b);
  if (!p || p.classList.contains('ro') || txt.trim().length < 2 || !A || !Z || !p.contains(A) || !p.contains(Z) || p.querySelector('.cv-diff,.cvb.busy')) { old?.remove(); return; }
  cvPick = { i0: Math.min(+A.dataset.i, +Z.dataset.i), i1: Math.max(+A.dataset.i, +Z.dataset.i), txt, md: chat.uf.data.md };
  const bar = old || Object.assign(document.createElement('div'), { className: 'cv-ai' });
  if (!old) { bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'สั่ง AI แก้ส่วนที่เลือก');
    bar.innerHTML = CV_ACTS.map(([k, l]) => `<button type="button" data-cva="${k}">${l}</button>`).join('') + '<form><input type="text" placeholder="สั่งเอง เช่น เขียนให้สุภาพขึ้น" aria-label="สั่ง AI เอง" maxlength="500"><button type="submit" aria-label="ส่งคำสั่ง">' + ic('up', 'sm') + '</button></form>';
    bar.onpointerdown = e => { if (e.target.closest('[data-cva]')) e.preventDefault(); }; // ไม่ให้การเลือกหาย
    bar.onclick = e => { const k = e.target.closest('[data-cva]')?.dataset.cva; if (k) cvRun(k); };
    bar.querySelector('form').onsubmit = e => { e.preventDefault(); const v = e.target.querySelector('input').value.trim(); if (v) cvRun('custom', v); };
    p.append(bar); }
  const r = sel.getRangeAt(0).getBoundingClientRect(), pr = p.getBoundingClientRect(), h = bar.offsetHeight || 44;
  let top = r.top - pr.top - h - 8; if (r.top - h - 8 < (p.closest('.cv-s')?.getBoundingClientRect().top || 0) + 46) top = r.bottom - pr.top + 8;
  bar.style.top = Math.max(0, top) + 'px'; bar.style.left = Math.max(8, Math.min(r.left - pr.left, pr.width - bar.offsetWidth - 8)) + 'px';
}
async function cvRun(action, custom) {
  const f = chat.uf, box = $('#cv-s'), pk = cvPick; document.querySelector('.cv-ai')?.remove(); getSelection()?.removeAllRanges();
  if (!f || !pk || pk.md !== f.data.md) return;
  const B = cvBlocks(f.data.md), t = cvTarget(B, pk.i0, pk.i1, pk.txt), label = custom || CV_ACTS.find(x => x[0] === action)[1];
  const els = []; for (let i = pk.i0; i <= pk.i1; i++) { const e = box.querySelector(`.cvb[data-i="${i}"]`); if (e) { e.classList.add('busy'); els.push(e); } }
  let r; try { r = await api('/canvas/rewrite', { method: 'POST', body: { text: t.text, action, custom, before: t.before, after: t.after, title: f.name, model_id: +curModel()?.id || null } }); }
  catch (x) { els.forEach(e => e.classList.remove('busy')); return toast(x.message, 'bad'); }
  if (chat.uf !== f || f.data.md !== pk.md || !els[0]?.isConnected) return; // เอกสารเปลี่ยนระหว่างรอ: ไม่ทับ
  const oldMd = B.slice(pk.i0, pk.i1 + 1).join('\n\n'), newAll = t.apply(r.text), newPart = t.one ? cvBlocks(newAll).slice(pk.i0, pk.i0 + 1).join('') || r.text : r.text;
  const d = document.createElement('div'); d.className = 'cv-diff';
  d.innerHTML = `<div class="cv-dh"><b>AI: ${esc(label)}</b><small class="muted">${esc(r.model || '')}</small><span class="sp"></span><button type="button" class="btn out sm" data-cvno>ทิ้ง</button><button type="button" class="btn blue sm" data-cvok>ใช้การแก้นี้</button></div><div class="cv-db">${cvDiff(oldMd, newPart).map(([k, s]) => k ? `<${k < 0 ? 'del' : 'ins'}>${esc(s)}</${k < 0 ? 'del' : 'ins'}>` : esc(s)).join('')}</div>`;
  els[0].before(d); els.forEach(e => e.remove());
  d.querySelector('[data-cvno]').onclick = () => cvDoc(box);
  d.querySelector('[data-cvok]').onclick = () => { if (chat.uf === f && f.data.md === pk.md) cvSaveMd(newAll, 'AI: ' + label); d.remove(); cvDoc(box); };
  d.querySelector('[data-cvok]').focus();
}
if (typeof document !== 'undefined') {
  let cvT; document.addEventListener('selectionchange', () => { clearTimeout(cvT); cvT = setTimeout(cvBar, 200); });
  document.addEventListener('click', async e => {
    const p = e.target.closest?.('#cvp'); if (!p) return;
    const x = e.target.closest('[data-cvadd]'); if (x) return cvEdit(cvBlocks(chat.uf.data.md).length);
    const blk = e.target.closest('.cvb'); if (!blk || p.classList.contains('ro') || blk.classList.contains('busy') || p.querySelector('.cv-diff')) return;
    if (!getSelection().isCollapsed || e.target.closest('a,button,summary,input,.cv-ai')) return;
    cvEdit(+blk.dataset.i);
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest?.('#cv-s [data-cvx]'); if (!b || !chat.uf) return; b.disabled = true;
    try { await (b.dataset.cvx === 'pdf' ? mdPdf : mdDocx)(chat.uf.data.md || '', chat.uf.name); } catch (x) { toast('สร้างไฟล์ไม่สำเร็จ: ' + x.message, 'bad'); } b.disabled = false;
  });
}
