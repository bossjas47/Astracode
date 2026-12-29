// เว็บที่ AI ค้นเจอหรือเปิดอ่าน: ชื่อเว็บ ที่อยู่โลโก้ และเลขอ้างอิงที่แตะเปิดหน้าต้นทางได้
// กติกาเดียวกับหน้าเว็บ (siteOf, siteLetter ใน public/app.js · citesOf, wkSites, wkSite ใน public/steps.js)
import { BASE } from './api.ts';
import type { Step } from './steps.ts';

/** ชื่อเว็บจากที่อยู่ มี https:// หรือไม่ก็ได้ · '' = ไม่ใช่เว็บ เช่นชื่อไฟล์ */
export function siteOf(s: unknown): string {
  const h = String(s || '').trim().toLowerCase().replace(/^https?:\/\//, '').split(/[/?#\s]/)[0]!.replace(/^www\./, '');
  return /^(?:[^.\s:@]+\.)+[^.\s:@\d]{2,}$/.test(h) && !/\.(?:html?|[cm]?[jt]sx?|css|php|py|vue|svelte|md|json|txt|pdf|csv|xlsx?|docx?)$/.test(h) ? h : '';
}
/** ตัวอักษรแทนโลโก้: docs.zub.dev = Z */
export function siteLetter(h: string): string {
  const p = h.split('.'), i = p.length > 2 && /^(?:docs?|m|en|th|blog|help|support|developers?|api|app|shop|news)$/.test(p[0]!) ? 1 : 0;
  return (p[i]![0] || '?').toUpperCase();
}
/** โลโก้มาจากเซิร์ฟเวอร์ของ Kyber เท่านั้น เครื่องของผู้ใช้จึงไม่ได้ติดต่อเว็บเหล่านั้น · ไม่มีโลโก้ = 204 */
export const logoOf = (h: string): string => `${BASE}/logo/${encodeURIComponent(h)}?png`;

/** เว็บที่ขั้นนี้เปิด */
export const sitesOf = (s: Step): string[] => {
  if (/^(?:open|see|use|style)$/.test(s.k)) { const h = siteOf(s.q); return h ? [h] : []; }
  return s.st !== 'bad' && /^(?:search|fix|docs)$/.test(s.k) ? (s.hosts ?? []).filter(h => !!siteOf(h)) : [];
};

/**
 * เลขอ้างอิง → หน้าที่มันหมายถึง: เลขในรายการท้ายคำตอบมาก่อน ไม่มีจึงใช้ผลค้น
 * คำตอบเก่าที่ค้นหลายครั้งเริ่มนับ [1] ใหม่ทุกครั้ง (ไม่มี no) เลขเดียวหมายถึงได้หลายหน้า จึงไม่ทำลิงก์
 */
export function citesOf(content: string, sources: { url: string }[], work: Step[]): Record<string, string> {
  const no: Record<string, string> = {}, found = work.filter(s => s.k === 'search' && s.st === 'ok');
  for (const x of content.matchAll(/^[ \t]*(?:[-*][ \t]*)?\[(\d{1,2})\]:?[ \t]*(?:\[([^\n]*?)\]\()?(https?:\/\/[^\s)]+)/gm)) no[x[1]!] ??= x[3]!;
  if (found.length && (found.length === 1 || found.every(s => s.no))) sources.filter(x => /^https?:/i.test(x?.url)).forEach((x, k) => { no[k + 1] ??= x.url; });
  return no;
}
/** [4] ในข้อความ → ลิงก์ที่ยังอ่านว่า [4] · ไม่แตะโค้ด ลิงก์อื่น และบรรทัดรายการแหล่งที่มา ([1] ชื่อหน้า https://…) */
export function cited(text: string, no: Record<string, string>): string {
  if (!/\[\d{1,2}\]/.test(text)) return text;
  const link = (n: string, url: string) => `[\\[${n}\\]](${url.replace(/[()]/g, c => (c === '(' ? '%28' : '%29'))})`;
  return text.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/).map((part, i) => i % 2 ? part : part.replace(
    /\[(?:\[(\d{1,2})\]|(\d{1,2}))\]\((https?:\/\/[^)\s]+)\)|\[[^\]\n]*\]\([^)\n]*\)|\[(\d{1,2})\](?!:?[ \t]*(?:\[[^\]\n]*\]\(|https?:))/g,
    (all, a?: string, b?: string, url?: string, n?: string) => url ? link((a || b)!, url) : n && no[n] ? link(n, no[n]!) : all)).join('');
}
