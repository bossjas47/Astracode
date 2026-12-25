/**
 * ช่องเดียวที่หน้าเว็บของเราในแอปบอกแอปได้: มีไฟล์ให้บันทึก และกดย้อนกลับแล้วไม่มีอะไรให้ปิด
 * WebView ไม่ดาวน์โหลดลิงก์ blob ให้ และหน้าเว็บย่อย (iframe ของลูกค้า) เรียก postMessage ของแอปได้ด้วย จึงรับเฉพาะข้อความที่มีรหัสสุ่มของรอบนั้น
 * แอปไม่ทำอะไรเองจากข้อความนี้: ผู้ใช้เลือกที่เก็บไฟล์เองทุกครั้ง และไม่มีคำสั่งอื่น
 */
export const MAX_SAVE = 40e6;
export type Said = { do: 'file'; name: string; mime: string; data: string } | { do: 'big'; name: string } | { do: 'end' };

/** ใส่ก่อนหน้าโหลด (เฟรมหลักเท่านั้น) */
export const install = (key: string): string => `(() => {
  if (window.__kyberApp) return; const post = window.ReactNativeWebView && window.ReactNativeWebView.postMessage.bind(window.ReactNativeWebView); if (!post) return;
  const say = o => post(JSON.stringify({ key: ${JSON.stringify(key)}, ...o })), blobs = new Map(), make = URL.createObjectURL, drop = URL.revokeObjectURL;
  URL.createObjectURL = o => { const u = make.call(URL, o); if (o instanceof Blob) blobs.set(u, o); return u; };
  URL.revokeObjectURL = u => { setTimeout(() => blobs.delete(u), 60000); drop.call(URL, u); };
  const save = async a => { const name = a.getAttribute('download') || 'kyber-file', b = blobs.get(a.href) || await (await fetch(a.href)).blob(); if (b.size > ${MAX_SAVE}) return say({ do: 'big', name }); const r = new FileReader(); r.onload = () => say({ do: 'file', name, mime: b.type || '', data: String(r.result).split(',')[1] || '' }); r.readAsDataURL(b); };
  const mine = a => { try { return !!a && a.hasAttribute('download') && (/^(blob|data):/.test(a.href) || new URL(a.href, location.href).origin === location.origin); } catch { return false; } };
  const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { return mine(this) ? void save(this) : click.call(this); };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[download]'); if (mine(a)) { e.preventDefault(); save(a); } }, true);
  const esc = to => to.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  window.__kyberApp = { back(can) {
    const g = [...document.querySelectorAll('dialog[open]')].pop(); if (g) { if (g.dispatchEvent(new Event('cancel', { cancelable: true })) && g.open) g.close(); return; }
    const s = [...document.querySelectorAll('.sheet-bg:not(.out)')].pop(); if (s) { const x = s.querySelector('.x'); return x ? x.click() : esc(s); }
    const k = document.querySelector('#cmdk'); if (k) return esc(k); const o = document.querySelector('.v-catch'); if (o) return o.click();
    if (document.querySelector('#side.open') && typeof closeSide === 'function') return closeSide(); if (document.querySelector('.nav.open')) return document.querySelector('.nav.open').classList.remove('open');
    if (can) history.back(); else say({ do: 'end' });
  } };
})(); true;`;
export const BACK = (can: boolean): string => `window.__kyberApp ? window.__kyberApp.back(${can}) : history.back(); true;`;

const clean = (s: unknown): string => String(s ?? '').replace(/[\\/:*?"<>|\u0000-\u001f\u202a-\u202e\u2066-\u2069]+/g, '_').replace(/^\.+/, '').trim().slice(0, 100) || 'kyber-file'; // ตัวกลับทิศทางข้อความทำให้ exe ดูเหมือน pdf ได้
export function heard(raw: string, key: string): Said | null {
  let d: Record<string, unknown>;
  try { d = JSON.parse(raw) as Record<string, unknown>; } catch { return null; }
  if (!d || !key || d.key !== key) return null;
  if (d.do === 'end') return { do: 'end' };
  if (d.do === 'big') return { do: 'big', name: clean(d.name) };
  if (d.do !== 'file' || typeof d.data !== 'string' || d.data.length > MAX_SAVE * 1.4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(d.data)) return null;
  return { do: 'file', name: clean(d.name), mime: /^[\w.+-]+\/[\w.+-]+$/.test(String(d.mime).split(';')[0]!) ? String(d.mime).split(';')[0]! : 'application/octet-stream', data: d.data };
}
/** เชื่อมบัญชีของบริการอื่น: Google ไม่ให้ล็อกอินใน WebView และรหัสผ่านของบริการอื่นไม่ควรพิมพ์ในแอปเรา → ทำในเบราว์เซอร์ของเครื่อง */
export const outside = (url: string): boolean => /^https:\/\/[^/]+\/api\/(?:connectors\/go|google\/connect|oauth\/(?:google|line))(?:[/?#]|$)/i.test(url);
