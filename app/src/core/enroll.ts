/**
 * ลงทะเบียนรับแจ้งเตือนกับเซิร์ฟเวอร์: ของเดิมไม่ส่งซ้ำ ที่กำลังส่งอยู่ไม่ส่งซ้อน
 * Android บอกว่า "ได้โทเคนใหม่" ทุกครั้งที่เราถามโทเคน แม้เป็นตัวเดิม ถ้าถามซ้ำเมื่อได้ยิน จะวนยิงเซิร์ฟเวอร์ไม่หยุด
 */
export class Enroll {
  private done = '';
  private going: { key: string; p: Promise<void> } | null = null;
  /** key = ทุกอย่างที่เซิร์ฟเวอร์ต้องรู้ (บัญชี โทเคน ภาษา ชนิดที่ปิด) เปลี่ยนเมื่อไรจึงส่งใหม่ */
  send(key: string, post: () => Promise<unknown>): Promise<void> {
    if (this.going?.key === key) return this.going.p;
    if (key === this.done) return Promise.resolve();
    const p = post().then(() => { if (this.going?.p === p) this.done = key; }).finally(() => { if (this.going?.p === p) this.going = null; });
    this.going = { key, p };
    return p;
  }
  /** ออกจากระบบแล้ว: เข้าใหม่ต้องลงทะเบียนใหม่ */
  reset(): void { this.done = ''; this.going = null; }
}
