// คำขอที่มีรูปเยอะ (งานเขียนโค้ดที่ถ่ายหน้าจอบ่อย): โปรแกรมส่งรูปเก่าทุกรูปมาใหม่ทุกคำขอ รวมกันได้หลายสิบ MB แต่ Worker มีหน่วยความจำ 128 MB
// และข้อความ JSON ที่มีภาษาไทยปนแม้ตัวเดียวกินหน่วยความจำสองเท่าของไบต์ → แยกรูปออกจากข้อความทั้งขาเข้า (readJson) และขาออก (wire) รูปจึงอยู่ในหน่วยความจำชุดเดียว
const LONG = 20000, SMALL = 4e6, SAFE = /^[\w+/=:;,.-]*$/, GONE = 'kyber:removed';
export const PIC_KEEP = 24e6, GONE_NOTE = '[An earlier image was removed to keep this request small]'; // รูปรวมในหนึ่งคำขอ (ไบต์ของ base64) · เกินแล้วเอารูปเก่าสุดออก
const nonce = () => 'kyber:pic:' + crypto.randomUUID() + ':';
const dropGone = list => { if (Array.isArray(list)) list.forEach((p, i) => { if (!p || typeof p !== 'object') return; if (Object.values(p).some(v => v === GONE || v?.url === GONE || v?.data === GONE)) list[i] = { type: /^input_/.test(p.type || '') ? 'input_text' : 'text', text: GONE_NOTE }; else { dropGone(p.content); dropGone(p.output); } }); };
// อ่าน body ทีละก้อน จำตำแหน่งรูปไว้ในไบต์ดิบ · เกิน keep เอารูปเก่าสุดออกทีละครึ่งของ keep: ส่วนต้นของบทสนทนาจะได้ไม่เปลี่ยนทุกครั้งที่มีรูปเพิ่ม (prompt cache) และหน่วยความจำไม่โตตามขนาดคำขอ
export async function readJson(req, keep = PIC_KEEP) {
  const size = +req.headers.get('content-length'); if ((size && size <= SMALL) || !req.body) return req.json();
  const mark = new TextEncoder().encode(GONE), runs = [], step = keep / 2; let a = new Uint8Array(Math.min(size || 1e6, keep + 4e6)), n = 0, q = -1, all = 0, gone = 0, rd, view = null;
  try { rd = req.body.getReader({ mode: 'byob' }); view = new Uint8Array(1 << 18); } catch { rd = req.body.getReader(); }
  const at = (i, s) => { for (let k = 0; k < s.length; k++) if (a[i + k] !== s.charCodeAt(k)) return false; return true; };
  // เริ่มหลังเครื่องหมายคำพูดตัวที่ q: data URL หรือช่อง "data" ของ Anthropic · \" = รูปอยู่ในข้อความซ้อนข้อความ ปล่อยไว้ตามเดิม
  const pic = j => a[q - 1] !== 92 && a[j - 1] !== 92 && (at(q + 1, 'data:image/') || /"data"\s*:\s*$/.test(String.fromCharCode(...a.subarray(Math.max(0, q - 12), q))));
  for (;;) {
    const { done, value } = await (view ? rd.read(view) : rd.read()); if (done || !value) break;
    if (n + value.length > a.length) { const o = new Uint8Array(Math.max(n + value.length, Math.min(a.length * 2, a.length + 8e6))); o.set(a.subarray(0, n)); a = o; }
    a.set(value, n); const seen = a.subarray(0, n + value.length), from = n; n += value.length; if (view) view = new Uint8Array(value.buffer.byteLength > 65535 ? value.buffer : 1 << 18);
    for (let j = seen.indexOf(34, from); j >= 0; j = seen.indexOf(34, j + 1)) { if (j - q > LONG && q >= 0 && pic(j)) { runs.push([q + 1, j]); all += j - q - 1; } q = j; }
    const cut = all > keep ? Math.ceil((all - keep) / step) * step : 0, drop = []; while (gone < cut && runs.length > 1) { const r = runs.shift(); drop.push(r); gone += r[1] - r[0]; }
    if (drop.length) {
      let w = drop[0][0]; drop.forEach((r, k) => { a.set(mark, w); w += mark.length; const end = drop[k + 1]?.[0] ?? n; a.copyWithin(w, r[1], end); w += end - r[1]; });
      const d = n - w; n = w; q -= d; for (const r of runs) { r[0] -= d; r[1] -= d; }
    }
  }
  const dec = new TextDecoder(), id = nonce(), pics = [], text = []; let last = 0;
  for (const [i, j] of runs) { text.push(dec.decode(a.subarray(last, i)), id + pics.length); const s = dec.decode(a.subarray(i, j)); pics.push(s.includes('\\') ? JSON.parse('"' + s + '"') : s); last = j; }
  text.push(dec.decode(a.subarray(last, n))); a = null;
  const b = JSON.parse(text.join(''), pics.length ? (k, v) => typeof v === 'string' && v.startsWith(id) ? pics[+v.slice(id.length)] : v : undefined);
  if (gone) { dropGone(b?.messages); dropGone(b?.input); } return b;
}
const heavy = list => Array.isArray(list) && list.some(p => p && typeof p === 'object' && ([p.image_url, p.image_url?.url, p.source?.data].some(v => typeof v === 'string' && v.length > LONG) || heavy(p.content) || heavy(p.output)));
// ส่งต่อไปผู้ให้บริการ: ไบต์เดียวกับ JSON.stringify(body) ทุกตัว แต่ไม่สร้างข้อความก้อนใหญ่ที่มีรูปทั้งหมดอยู่ข้างใน
export function wire(body) {
  if (!heavy(body.messages) && !heavy(body.input)) return JSON.stringify(body);
  const id = nonce(), pics = [], enc = new TextEncoder(), text = JSON.stringify(body, (k, v) => typeof v === 'string' && v.length > LONG && SAFE.test(v) ? id + (pics.push(v) - 1) + ':' : v);
  const parts = text.split(new RegExp(id + '(\\d+):')).map((s, i) => i % 2 ? pics[+s] : enc.encode(s)), out = new Uint8Array(parts.reduce((k, p) => k + p.length, 0)); let at = 0;
  for (const p of parts) { if (typeof p === 'string') enc.encodeInto(p, out.subarray(at)); else out.set(p, at); at += p.length; }
  return out;
}
