// ข้อความ → แถวของรายการ: คำตอบยาวหนึ่งข้อความเป็นหลายแถว รายการจึงวาดเฉพาะที่เห็น และช่วงที่ปิดแล้วไม่ถูกวาดใหม่ระหว่างที่คำตอบไหล
import type { Message } from './chat.ts';
import { summedUp } from './compact.ts';
import { autoSaid, cardsOf, hideMarks, memNotesOf, paintable, parseAsk, parseFollow, parseImage, saidOf, sourcesOf, splitSummary, taskResults, type Ask, type Card, type MemNote, type PictureSize, type Said, type SourceRow, type TaskResult } from './marks.ts';
import { Blocks, splitBlocks } from './segments.ts';
import { cited, citesOf } from './sites.ts';
import { partsOf, stepsFromThinking, type Step } from './steps.ts';

export type ListRow = { key: string; m: Message } & (
  | { type: 'said'; said: Said } | { type: 'auto'; kind: 'allowed' | 'python' | 'computer'; text: string } | { type: 'results'; tasks: TaskResult[] }
  | { type: 'steps'; steps: Step[]; live: boolean } | { type: 'advice'; step: Step } | { type: 'sum' } | { type: 'text'; text: string; live: boolean; /** ต่อจากช่วงก่อนในข้อความเดียวกัน ต้องเว้นเท่าย่อหน้า */ gap?: boolean } | { type: 'more'; open: boolean } | { type: 'blank' }
  | { type: 'ask'; asks: Ask[]; active: boolean } | { type: 'cards'; cards: Card[] } | { type: 'image'; prompt: string; size?: PictureSize } | { type: 'tryit'; langs: string[] } | { type: 'sources'; sources: SourceRow[] } | { type: 'memory'; notes: MemNote[] } | { type: 'todos' } | { type: 'notes' } | { type: 'follow'; follows: string[] } | { type: 'acts'; last: boolean }
);

/** ข้อความช่วงท้ายที่ยังไหล: ส่งเฉพาะส่วนที่เพิ่มให้ตัวตัดช่วง ไม่ตัดใหม่ทั้งก้อนทุกครั้ง */
class Flow {
  private b = new Blocks();
  private had = '';
  blocks(text: string): string[] {
    if (text === this.had) return this.b.all();
    if (!text.startsWith(this.had)) { this.b = new Blocks(); this.had = ''; } // เซิร์ฟเวอร์ตัดท้ายคำตอบออก หรือคนละคำตอบ
    this.b.push(text.slice(this.had.length));
    this.had = text;
    return this.b.all();
  }
}
const flows = new Map<string, Flow>(), kept = new WeakMap<Message, Map<string, ListRow[]>>();

/** ข้อความที่มีขั้นตอน · แชตเก่าที่ไม่มีขั้นตอนเก็บไว้ ใช้ความคิดที่เก็บไว้แทน */
export const workOf = (m: Message): Step[] => m.work.length || !m.thinking ? m.work : stepsFromThinking(m.thinking, m.streaming, !!m.content);

function answer(m: Message, last: boolean, busy: boolean, open: boolean): ListRow[] {
  const live = !!m.streaming, out: ListRow[] = [], add = (r: object) => { out.push({ key: `${m.key}:${out.length}`, m, ...r } as ListRow); };
  const img = parseImage(hideMarks(m.content, live), live), { text: t1, asks } = parseAsk(img.text, live), { text, follows } = parseFollow(t1, live), work = workOf(m);
  if (m.todos?.length) add({ type: 'todos' });
  const parts = partsOf({ ...m, work }, text), no = /\[\d{1,2}\]/.test(m.content) ? citesOf(m.content, m.sources, work) : {};
  parts.forEach((p, i) => {
    if (p.kind === 'steps') { out.push({ key: `${m.key}:s${i}`, m, type: 'steps', steps: p.steps, live: p.live }); if (!p.live) for (const step of p.steps) if (step.k === 'adv' && step.st === 'ok') out.push({ key: `${m.key}:v${step.id}`, m, type: 'advice', step }); return; }
    const flowing = live && p.last, fold = !live && p.last ? splitSummary(p.text) : null, key = `${m.key}:t${i}`;
    let blocks: string[];
    if (flowing) { let f = flows.get(key); if (!f) { if (flows.size > 8) flows.clear(); flows.set(key, f = new Flow()); } blocks = f.blocks(p.text); } else blocks = splitBlocks(fold ? fold.head : p.text);
    blocks.forEach((b, k) => out.push({ key: `${key}.${k}`, m, type: 'text', ...(flowing && k === blocks.length - 1 ? { text: b, live: true } : { text: cited(b, no), live: false }), ...(k ? { gap: true } : {}) }));
    if (fold) { out.push({ key: key + '.more', m, type: 'more', open }); if (open) splitBlocks(fold.rest).forEach((b, k) => out.push({ key: `${key}.r${k}`, m, type: 'text', text: cited(b, no), live: false, ...(k ? { gap: true } : {}) })); }
  });
  if (!live && !text.trim() && !asks.length && !img.prompt && !cardsOf(m.content).length) add({ type: 'blank' });
  if (asks.length) add({ type: 'ask', asks, active: last && !live });
  if (last && !live && !busy && paintable(img.prompt)) add({ type: 'image', prompt: img.prompt, size: img.size }); // ยังไม่มีรูปตามมา (แอปปิดไปก่อน หรือสร้างไม่สำเร็จ): ให้กดสร้างเอง
  const cards = cardsOf(m.content), memory = memNotesOf(m.content);
  if (cards.length) add({ type: 'cards', cards });
  if (memory.length) add({ type: 'memory', notes: memory });
  if (!live) {
    const langs = [...new Set([...text.matchAll(/^```(html|svg|mermaid|python|py|jsx|csv)\b/gim)].map(x => x[1]!.toLowerCase().replace(/^py$/, 'python')))];
    if (langs.length) add({ type: 'tryit', langs }); // เปิดดูหรือรันในหน้าเว็บของแชตนี้ ซึ่งมีกรอบปิดของมันเอง
    const sources = sourcesOf(m.content, m.sources);
    if (sources.length) add({ type: 'sources', sources });
    if (m.notes?.length || m.stopped) add({ type: 'notes' });
    add({ type: 'acts', last: last && !busy });
    if (follows.length && last && !busy && !asks.length) add({ type: 'follow', follows });
  }
  return out;
}
function said(m: Message): ListRow[] {
  const auto = autoSaid(m.content);
  if (auto === 'tasks') return [{ key: m.key, m, type: 'results', tasks: taskResults(m.content) }, ...(cardsOf(m.content).filter(c => c.kind !== 'task').length ? [{ key: m.key + ':c', m, type: 'cards' as const, cards: cardsOf(m.content).filter(c => c.kind !== 'task') }] : [])];
  if (auto) return [{ key: m.key, m, type: 'auto', kind: auto, text: m.content.slice(m.content.indexOf(']') + 1).trim() }];
  const s = saidOf(m.content, m.files);
  return [{ key: m.key, m, type: 'said', said: m.pictures?.length && !s.pictures.length ? { ...s, pictures: m.pictures } : s }];
}
/** แถวทั้งหมดของแชต · ข้อความที่ไม่เปลี่ยนใช้แถวเดิม (React จึงข้ามได้) */
export function rowsOf(messages: Message[], busy: boolean, open: ReadonlySet<string> = new Set(), sum = 0): ListRow[] {
  const at = summedUp(messages, sum);
  return messages.flatMap((m, i) => {
    const rows = rowsFor(m, i);
    return m === at ? [...rows, { key: 'summed', m, type: 'sum' as const }] : rows;
  });
  function rowsFor(m: Message, i: number): ListRow[] {
    const last = i === messages.length - 1, how = `${last}${last && busy}${open.has(m.key)}`;
    if (m.streaming) return answer(m, last, busy, false);
    let by = kept.get(m);
    if (!by) kept.set(m, by = new Map());
    let rows = by.get(how);
    if (!rows) by.set(how, rows = m.role === 'user' ? said(m) : answer(m, last, busy, open.has(m.key)));
    return rows;
  }
}
