/** ของที่แอปอื่นแชร์เข้ามา (expo-sharing) · ส่วนที่ตัดสินใจได้โดยไม่ต้องมีเครื่องจริง */
export type Payload = { value: string; shareType: string; mimeType?: string };
export const PASTE = 20000; // ช่องพิมพ์รับได้เท่านี้ ยาวกว่านี้แนบเป็นไฟล์

export const isShare = (path: string): boolean => /^[a-z][\w.+-]*:\/\/expo-sharing\/?(?:[?#].*)?$/i.test(path);
/** ข้อความและลิงก์ → ข้อความเดียว · ลิงก์ไม่ถูกเปิดอ่านจากเครื่อง ผู้ใช้เป็นคนกดส่งเอง */
export const textOf = (list: Payload[]): string => list.filter(p => p.shareType === 'text' || p.shareType === 'url').map(p => p.value.trim()).filter((v, i, a) => v && a.indexOf(v) === i).join('\n\n');
export const filesOf = (list: Payload[]): Payload[] => list.filter(p => p.shareType !== 'text' && p.shareType !== 'url');
/** Android: แอปอื่นใส่ที่อยู่ไฟล์ในเครื่องของเราเองมาได้ (file:// หรือ provider ของแอปเรา) เพื่อหลอกให้เราแนบไฟล์ส่วนตัวออกไป รับเฉพาะ content:// ของแอปอื่น */
export const foreign = (p: Payload, app: string): boolean => { const m = p.value.match(/^content:\/\/([^/?#]+)/i); return !!m && !m[1]!.replace(/^.*@/, '').toLowerCase().startsWith(app.toLowerCase()); };
