/**
 * ตามท้ายแชตไหม · เลิกตามเฉพาะเมื่อผู้ใช้เลื่อนขึ้นเอง ไม่ใช่เมื่อความสูงเปลี่ยนเพราะคีย์บอร์ดปิดหรือข้อความมาก้อนใหญ่
 * หน่วยเป็นจุดบนจอ (dp) ตามเหตุการณ์เลื่อนของรายการ
 */
const FAR = 320, NEAR = 120, GAP = 60;
export class Follow {
  private height = 0;
  private layout = 0;
  private offset = 0;
  /** ผู้ใช้เลื่อนขึ้นไปอ่านเองอยู่ */
  held = false;
  /** นิ้วเริ่มลาก */
  drag(): void { this.held = true; }
  /** คืน true = อยู่ไกลจากท้ายเพราะเลื่อนขึ้นเอง ต้องมีปุ่มไปท้ายแชต */
  scroll(height: number, layout: number, offset: number): boolean {
    if (offset < this.offset - 8 && height >= this.height - 1) this.held = true; // เลื่อนขึ้นโดยไม่มีนิ้วลาก (โปรแกรมอ่านจอ คีย์บอร์ดจริง)
    this.height = height; this.layout = layout; this.offset = offset;
    const far = height - layout - offset;
    if (far <= NEAR) this.held = false;
    return this.held && far > FAR;
  }
  /** เนื้อหาสูงขึ้น: ต้องเลื่อนตามไปท้ายไหม */
  grew(height: number): boolean { this.height = height; return !this.held && this.layout > 0 && height - this.layout - this.offset > GAP; }
  /** ไปท้ายแชตแล้ว (ส่งข้อความ หรือกดปุ่ม) */
  end(): void { this.held = false; }
}
