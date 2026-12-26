// สตรีมคำตอบจาก POST /api/chat (runChat ใน astracode/src/ai.js) · ไฟล์นี้ไม่พึ่ง React จึงเทสต์ด้วย Node ได้
import { follow, type AdvisorLive } from './advisor.ts';
import { SEG_MARK } from './mark.ts';
import type { Usage } from './models.ts';
import { putStep, stepFromMcp, topicOf, type Step } from './steps.ts';

export { SEG_MARK };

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
  /** ขั้นที่ AI ทำ (astracode/src/steps.js) เซิร์ฟเวอร์รุ่นเก่าไม่ส่ง ใช้ mcp / th / doing แทน */
  step?: Step;
  todo?: Todo[];
  /** เรื่องที่ AI เพิ่งลืม (ให้กดเอากลับได้) */
  forgot?: Forgot;
  /** ตัดจาก Wallet: โมเดลนอกแพลน หรือลิมิตเต็ม */
  wallet?: boolean;
  overflow?: boolean;
  smart?: { planner: string; executor: string };
  bon?: string[];
  mcp?: { server: string; tool: string; ok: boolean };
  sources?: { title: string; url: string }[];
  fallback?: string;
  /** ตัวกรองของโมเดลไม่รับคำขอ (ไม่ใช่โมเดลล่ม) มากับ fallback */
  declined?: boolean;
  error?: string;
  done?: boolean;
  mid?: number | null;
  cost?: number;
  tok?: { in: number; out: number };
  trimmed?: boolean;
  compacted?: boolean;
  /** กำลังย่อแชตหลังคำตอบนี้: สตรีมปิดก่อนย่อเสร็จ */
  squeeze?: boolean;
  /** ที่ปรึกษาของคำตอบนี้ หรือเหตุที่ไม่ใช้ (off) */
  advisor?: { id?: number; name?: string; max?: number; off?: string };
  pctWeek?: number;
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

export type Todo = { content: string; status: 'pending' | 'in_progress' | 'completed' };
export type Forgot = { id: number; text: string; kind?: string | null };
/** เรื่องที่ต้องบอกใต้คำตอบ */
export type Note = { kind: 'wallet' | 'overflow' | 'trimmed' | 'compacted' } | { kind: 'fallback'; model: string; declined?: boolean } | { kind: 'smart'; planner: string; executor: string } | { kind: 'bon'; models: string[] };

export type Answer = {
  content: string;
  thinking: string;
  model: string;
  /** เวลาที่เริ่มคิด (ms) และจำนวนวินาทีที่คิดก่อนคำแรก */
  t0: number;
  thinkSec: number;
  /** เวลาที่คำตอบเริ่ม ใช้นับเวลาของขั้นที่กำลังทำ */
  start: number;
  chatId: number | null;
  messageId: number | null;
  doing: string;
  work: Step[];
  /** เซิร์ฟเวอร์ส่งขั้นตอนมาเอง (ไม่ต้องสร้างจากเหตุการณ์แบบเก่า) */
  modern: boolean;
  todos: Todo[];
  forgot: Forgot[];
  notes: Note[];
  advisor: AdvisorLive | null;
  squeeze: boolean;
  sources: { title: string; url: string }[];
  cost: number;
  tokens: { in: number; out: number } | null;
  usage: Usage | null;
  error: string;
  done: boolean;
};

export const newAnswer = (): Answer => ({ content: '', thinking: '', model: '', t0: 0, thinkSec: 0, start: 0, chatId: null, messageId: null, doing: '', work: [], modern: false, todos: [], forgot: [], notes: [], advisor: null, squeeze: false, sources: [], cost: 0, tokens: null, usage: null, error: '', done: false });

/** จบขั้นคิดที่สร้างเอง (เซิร์ฟเวอร์รุ่นเก่า) */
const endThink = (a: Answer, now: number) => { if (!a.modern) a.work = a.work.map(s => s.st === 'run' ? { ...s, st: 'ok', q: topicOf(a.thinking.split('\u0001')[s.g] ?? ''), ms: now - a.start - s.at } : s); };

/** รวมเหตุการณ์เข้าคำตอบ · ข้อความและความคิดต้องได้ผลเท่ากับ onStreamEvent ใน astracode/public/app.js ทุกตัวอักษร */
export function applyEvent(a: Answer, d: StreamEvent, now = Date.now()): void {
  a.start ||= now;
  if (d.step) {
    if (!a.modern) { a.modern = true; a.work = []; } // ขั้นจริงมาแล้ว: ทิ้งขั้นที่เดาจากเหตุการณ์เก่า
    a.work = putStep(a.work, d.step);
    a.start = Math.min(a.start, now - d.step.at - (d.step.ms ?? 0)); // ต่อสตรีมกลางทาง: ขั้นเก่ามาพร้อมกันหมด ใช้ค่าที่เร็วสุด
  }
  if (d.advisor || d.step || d.done) a.advisor = follow(a.advisor, d, now);
  if (d.th) {
    a.thinking += d.th;
    a.t0 ||= now;
    if (!a.modern) { const g = a.content.split(SEG_MARK).length - 1, id = 'th' + g; if (!a.work.some(s => s.id === id)) a.work = [...a.work, { id, k: 'think', g, at: now - a.start, st: 'run' }]; }
  }
  if (d.cut) a.content = a.content.slice(0, -d.cut);
  if (d.t) {
    if (a.t0 && !a.thinkSec) a.thinkSec = Math.max(1, Math.round((now - a.t0) / 1000));
    endThink(a, now);
    a.content += d.t;
    // เซิร์ฟเวอร์ส่งตัวคั่นมาในข้อความเท่านั้น ฝั่งความคิดต้องเติมเอง
    if (a.thinking || a.modern) a.thinking += '\u0001'.repeat(d.t.split(SEG_MARK).length - 1);
    a.doing = '';
  }
  if (d.chat_id) a.chatId = d.chat_id;
  if (d.model) a.model = d.model;
  if (d.fallback) { a.model = d.fallback; a.notes = [...a.notes.filter(n => n.kind !== 'fallback'), { kind: 'fallback', model: d.fallback, ...(d.declined ? { declined: true } : {}) }]; }
  if (d.smart) { a.model = d.smart.executor; a.notes = [...a.notes, { kind: 'smart', ...d.smart }]; }
  if (d.bon) a.notes = [...a.notes, { kind: 'bon', models: d.bon }];
  for (const kind of ['wallet', 'overflow', 'trimmed', 'compacted'] as const) if (d[kind] === true && !a.notes.some(n => n.kind === kind)) a.notes = [...a.notes, { kind }];
  if (d.doing) a.doing = d.doing;
  if (d.todo) a.todos = d.todo;
  if (d.forgot) a.forgot = [...a.forgot, d.forgot];
  if (d.mcp && !a.modern) { endThink(a, now); a.work = [...a.work, stepFromMcp(d.mcp, 'm' + a.work.length, a.content.split(SEG_MARK).length - 1, now - a.start)]; }
  if (d.sources) a.sources = d.sources;
  if (d.tok) a.tokens = { in: d.tok.in, out: d.tok.out };
  if (d.cost) a.cost = d.cost;
  if (d.error) a.error = d.error;
  if (d.mid) a.messageId = d.mid;
  if (d.done) {
    endThink(a, now);
    a.done = true;
    a.squeeze = d.squeeze === true;
    a.doing = '';
    if (typeof d.pctWeek === 'number') a.usage = d as unknown as Usage;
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
