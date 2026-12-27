/**
 * ของที่ยังไม่ส่งของแต่ละแชต (ของแนบ) อยู่ในหน่วยความจำจนปิดแอป · แยกตามบัญชีที่ล็อกอินอยู่
 * คำขอที่ค้างอยู่ตอนออกจากระบบกลับมาทีหลังได้: ของของบัญชีเดิมต้องไม่ถูกเก็บหรือแสดงให้บัญชีถัดไป
 */
export class Kept<T> {
  private map = new Map<string, T>();
  private owner: () => number | null;
  /** owner = เลขบัญชีที่ล็อกอินอยู่ตอนนี้ null = ออกจากระบบแล้ว */
  constructor(owner: () => number | null) { this.owner = owner; }
  get(key: string): T | undefined { const o = this.owner(); return o === null ? undefined : this.map.get(`${o}:${key}`); }
  /** undefined = เอาออก · by = บัญชีที่เป็นเจ้าของของชิ้นนี้ · คืน false = เจ้าของไม่ได้ล็อกอินอยู่แล้ว ไม่เก็บ */
  put(key: string, v: T | undefined, by: number | null = this.owner()): boolean {
    if (by === null || by !== this.owner()) return false;
    if (v === undefined) this.map.delete(`${by}:${key}`); else this.map.set(`${by}:${key}`, v);
    return true;
  }
  clear(): void { this.map.clear(); }
}
