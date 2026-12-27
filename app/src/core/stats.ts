// สถิติการใช้แอป: นับในเครื่อง ส่งยอดรวมวันละครั้ง ไม่มีเนื้อหา ชื่อแชต หรือรหัสผู้ใช้ (เซิร์ฟเวอร์เก็บแค่ยอดต่อวันต่อรุ่น) · ปิดแล้วล้างที่นับไว้ทันที
export type Count = 'open' | 'send' | 'notice' | 'crash';
type Kept = { n: Partial<Record<Count, number>>; sent: number; /** แอปอยู่หน้าจอ · เปิดมาแล้วยังเป็น true = รอบก่อนล้มหรือถูกตัดกลางคัน */ front: boolean };
type Shelf = { get(): string | null; set(v: string): void };
const DAY = 20 * 3600e3, AGAIN = 30 * 60e3;

export class Stats {
  private shelf: Shelf;
  private on: () => boolean;
  private now: () => number;
  private left = 0;
  private k: Kept;
  constructor(shelf: Shelf, on: () => boolean, now: () => number = Date.now) {
    this.shelf = shelf; this.on = on; this.now = now;
    let k: Partial<Kept> = {};
    try { k = JSON.parse(shelf.get() ?? '{}') as Partial<Kept>; } catch { /* เสียแล้วเริ่มใหม่ */ }
    this.k = { n: k.n ?? {}, sent: k.sent ?? 0, front: !!k.front };
  }
  private save(): void { this.shelf.set(JSON.stringify(this.k)); }
  add(c: Count): void { if (!this.on()) return; this.k.n[c] = Math.min(1000, (this.k.n[c] ?? 0) + 1); this.save(); }
  /** เรียกครั้งเดียวตอนแอปเริ่มทำงาน */
  start(): void { if (this.k.front) this.add('crash'); this.add('open'); this.k.front = true; this.save(); }
  front(yes: boolean): void { if (yes === this.k.front) return; if (yes && this.left && this.now() - this.left > AGAIN) this.add('open'); if (!yes) this.left = this.now(); this.k.front = yes; this.save(); }
  off(): void { this.k.n = {}; this.save(); }
  /** ส่งไม่ได้ = เก็บไว้ส่งรอบหน้า ไม่ลองซ้ำรัว ๆ */
  async flush(send: (n: Partial<Record<Count, number>>) => Promise<unknown>): Promise<void> {
    const n = this.k.n;
    if (!this.on() || !Object.keys(n).length || this.now() - this.k.sent < DAY) return;
    this.k = { ...this.k, n: {}, sent: this.now() }; this.save();
    try { await send(n); } catch { for (const [c, x] of Object.entries(n) as [Count, number][]) this.k.n[c] = Math.min(1000, (this.k.n[c] ?? 0) + x); this.save(); }
  }
}
