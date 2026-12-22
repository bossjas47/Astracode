import { SEG_MARK } from './stream.ts';

export type Segment = { kind: 'think' | 'text'; text: string };

/** เรียง ความคิด · ข้อความ · ความคิด · ข้อความ ตามลำดับที่โมเดลทำจริง (เทียบ segHTML ใน astracode/public/app.js) */
export function segmentsOf(content: string, thinking: string): Segment[] {
  const out: Segment[] = [];
  if (!thinking.includes('\u0001')) {
    if (thinking) out.push({ kind: 'think', text: thinking });
    const body = content.replaceAll('\u2063', '');
    if (body.trim()) out.push({ kind: 'text', text: body });
    return out;
  }
  const th = thinking.split('\u0001'), parts = content.split(SEG_MARK);
  for (let i = 0; i < Math.max(th.length, parts.length); i++) {
    const body = (parts[i] ?? '').trim();
    if (th[i]) out.push({ kind: 'think', text: th[i]! });
    if (body) out.push({ kind: 'text', text: body });
  }
  return out;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/, LIST = /^([-*+]|\d{1,9}[.)])(\s|$)/, MAYBE_LIST = /^([-*+]|\d{1,9}[.)]?)$/;

/**
 * ตัด Markdown ที่กำลังไหลเข้ามาเป็นช่วง ช่วงที่ปิดแล้วไม่เปลี่ยนอีก จึงวาดใหม่เฉพาะช่วงท้าย
 * ตัดที่บรรทัดว่างเท่านั้น และไม่ตัดกลางบล็อกโค้ด สมการ หรือรายการ · ต่อทุกช่วงกลับแล้วได้ข้อความเดิมทุกตัวอักษร
 */
export class Blocks {
  /** ช่วงที่ปิดแล้ว */
  readonly done: string[] = [];
  /** ช่วงที่ยังยาวขึ้นได้ */
  tail = '';
  private min: number;
  private at = 0; // ต้นบรรทัดถัดไปที่ยังไม่ได้อ่าน (นับใน tail)
  private fence = '';
  private math = false;
  private list = false;
  private blank = false;

  /** min = ความยาวขั้นต่ำของช่วง กันช่วงเล็ก ๆ จำนวนมาก */
  constructor(min = 600) {
    this.min = min;
  }

  push(text: string): void {
    this.tail += text;
    for (;;) {
      const nl = this.tail.indexOf('\n', this.at), whole = nl >= 0;
      const line = whole ? this.tail.slice(this.at, nl) : this.tail.slice(this.at);
      const inside = !!this.fence || this.math;
      if (!inside && this.blank && line.trim()) {
        if (!whole && MAYBE_LIST.test(line)) return; // ยังบอกไม่ได้ว่าเป็นข้อถัดไปของรายการไหม
        if (this.at >= this.min && !/^\s/.test(line) && !(this.list && LIST.test(line))) this.cut();
        this.blank = false;
        if (!whole) return;
        continue;
      }
      if (!whole) return;
      this.read(line);
      this.at = nl + 1;
    }
  }

  private cut(): void {
    this.done.push(this.tail.slice(0, this.at));
    this.tail = this.tail.slice(this.at);
    this.at = 0;
    this.list = false;
  }

  private read(line: string): void {
    const mark = FENCE.exec(line)?.[1];
    if (this.fence) {
      if (mark && mark[0] === this.fence[0] && mark.length >= this.fence.length && !line.trim().slice(mark.length).trim()) this.fence = '';
      return;
    }
    if (this.math) {
      if (/\$\$\s*$/.test(line)) this.math = false;
      return;
    }
    if (mark) this.fence = mark;
    else if (/^\s*\$\$/.test(line) && !/^\s*\$\$.*\S.*\$\$\s*$/.test(line)) this.math = true;
    if (!line.trim()) this.blank = true;
    else {
      this.blank = false;
      if (LIST.test(line)) this.list = true;
      else if (!/^\s/.test(line)) this.list = false;
    }
  }

  all(): string[] {
    return this.tail ? [...this.done, this.tail] : [...this.done];
  }
}

export function splitBlocks(text: string, min?: number): string[] {
  const b = new Blocks(min);
  b.push(text);
  return b.all();
}
