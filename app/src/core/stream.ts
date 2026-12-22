// สตรีมคำตอบจาก POST /api/chat (runChat ใน astracode/src/ai.js) · ไฟล์นี้ไม่พึ่ง React จึงเทสต์ด้วย Node ได้

/** เหตุการณ์หนึ่งบรรทัด `data:` · ฟิลด์ที่แอปไม่รู้จักให้ข้าม */
export type StreamEvent = {
  chat_id?: number | null;
  model?: string;
  t?: string;
  th?: string;
  /** โมเดลพิมพ์คำเดิมวน: ลบท้ายคำตอบออกเท่านี้ตัวอักษร แล้วคำตอบใหม่จะตามมา */
  cut?: number;
  round?: number;
  of?: number;
  doing?: string;
  mcp?: { server: string; tool: string; ok: boolean };
  sources?: { title: string; url: string }[];
  fallback?: string;
  error?: string;
  done?: boolean;
  mid?: number | null;
  cost?: number;
  [other: string]: unknown;
};

/** แยกข้อความ SSE เป็นเหตุการณ์ · รับข้อมูลที่ขาดกลางบรรทัดได้ · บรรทัด `: ping` ไม่นับ */
export class SseReader {
  private rest = '';
  /** จำนวนเหตุการณ์ที่รับครบแล้ว ส่งกลับเป็น `from` ตอนต่อสตรีมหลังเน็ตหลุด */
  count: number;

  constructor(from = 0) {
    this.count = from;
  }

  push(chunk: string): StreamEvent[] {
    this.rest += chunk;
    const out: StreamEvent[] = [];
    let start = 0;
    for (let nl = this.rest.indexOf('\n'); nl >= 0; nl = this.rest.indexOf('\n', start)) {
      const line = this.rest.slice(start, nl);
      start = nl + 1;
      if (!line.startsWith('data:')) continue;
      this.count++; // นับแม้อ่านไม่ออก: ตำแหน่งต้องตรงกับที่เซิร์ฟเวอร์เก็บ
      try {
        out.push(JSON.parse(line.slice(5)) as StreamEvent);
      } catch {
        /* เหตุการณ์เสียหนึ่งบรรทัด ข้าม */
      }
    }
    this.rest = this.rest.slice(start);
    return out;
  }
}

/** ตัวคั่นมองไม่เห็นในข้อความ ตรงจุดที่โมเดลกลับไปคิดรอบใหม่ (ฝั่งความคิดใช้ \u0001) */
export const SEG_MARK = '\u2063\u2063';

export type Answer = {
  content: string;
  thinking: string;
  model: string;
  /** เวลาที่เริ่มคิด (ms) และจำนวนวินาทีที่คิดก่อนคำแรก */
  t0: number;
  thinkSec: number;
  chatId: number | null;
  messageId: number | null;
  doing: string;
  steps: { server: string; tool: string; ok: boolean }[];
  sources: { title: string; url: string }[];
  error: string;
  done: boolean;
};

export const newAnswer = (): Answer => ({ content: '', thinking: '', model: '', t0: 0, thinkSec: 0, chatId: null, messageId: null, doing: '', steps: [], sources: [], error: '', done: false });

/** รวมเหตุการณ์เข้าคำตอบ · ข้อความและความคิดต้องได้ผลเท่ากับ onStreamEvent ใน astracode/public/app.js ทุกตัวอักษร */
export function applyEvent(a: Answer, d: StreamEvent, now = Date.now()): void {
  if (d.th) {
    a.thinking += d.th;
    a.t0 ||= now;
  }
  if (d.cut) a.content = a.content.slice(0, -d.cut);
  if (d.t) {
    if (a.t0 && !a.thinkSec) a.thinkSec = Math.max(1, Math.round((now - a.t0) / 1000));
    a.content += d.t;
    // เซิร์ฟเวอร์ส่งตัวคั่นมาในข้อความเท่านั้น ฝั่งความคิดต้องเติมเอง
    if (a.thinking) a.thinking += '\u0001'.repeat(d.t.split(SEG_MARK).length - 1);
    a.doing = '';
  }
  if (d.chat_id) a.chatId = d.chat_id;
  if (d.model) a.model = d.model;
  if (d.fallback) a.model = d.fallback;
  if (d.doing) a.doing = d.doing;
  if (d.mcp) a.steps.push(d.mcp);
  if (d.sources) a.sources = d.sources;
  if (d.error) a.error = d.error;
  if (d.mid) a.messageId = d.mid;
  if (d.done) {
    a.done = true;
    a.doing = '';
  }
}

/** เรียก flush ไม่เกิน `hz` ครั้งต่อวินาที ไม่ว่าเหตุการณ์จะเข้ามาถี่แค่ไหน */
export class Pacer {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private last = 0;
  private flush: () => void;
  private gap: number;

  constructor(flush: () => void, hz = 20) {
    this.flush = flush;
    this.gap = 1000 / hz;
  }

  touch(): void {
    if (this.timer) return;
    const wait = Math.max(0, this.last + this.gap - Date.now());
    this.timer = setTimeout(() => this.now(), wait);
  }

  /** เปลี่ยนจังหวะระหว่างทาง · เร็วขึ้น = ของที่ค้างวาดตามจังหวะใหม่เลย ไม่รอรอบเดิม */
  rate(hz: number): void {
    this.gap = 1000 / hz;
    if (this.timer) { this.stop(); this.touch(); }
  }

  /** วาดทันที (ใช้ตอนจบคำตอบ) */
  now(): void {
    this.stop();
    this.last = Date.now();
    this.flush();
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
