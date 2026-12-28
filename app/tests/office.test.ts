// การ์ดติวสอบ ไฟล์ที่ทำเสร็จ และต้นฉบับแบบฟอร์ม: เทียบกับโค้ดเว็บ และกับ Worker ตัวจริง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { customer } from './customer.ts';
import { quizTool } from '../../astracode/src/quiz.js';
import { officeCtx } from '../../astracode/src/office.js';
import { isForm, keepMax, kept, ORIG_MAX, wantsFile, wantsForm, wantsShop } from '../src/core/attach.ts';
import { cardsOf } from '../src/core/marks.ts';
import { dueWord, ending, firstOpen, nextOpen, teach, type Quiz } from '../src/core/quiz.ts';

const web = (f: string) => readFileSync(new URL('../../astracode/public/' + f, import.meta.url), 'utf8'), DAY = 864e5;
test('สั่งให้กรอกฟอร์มหรือทำรูปสินค้า: จับคำเดียวกับเว็บ และรู้ว่าเก็บต้นฉบับไว้แล้ว', () => {
  const chat = web('chat.js'), line = (a: string) => { const i = chat.indexOf(a); assert.ok(i >= 0, a); return chat.slice(i, chat.indexOf('\n', i)); }, w: Record<string, any> = {};
  vm.runInNewContext(`${line('const ORIG_MAX')}\n${line('const PIC_RAW')}\n${line('const WORD_ASK')}\n${line('const origAsk')}\n${line('const origNote')}\nout.form = FORM_ASK; out.shop = SHOP_SAY; out.max = ORIG_MAX; out.note = origNote; out.ask = origAsk;`, { out: w, Map });
  for (const t of ['กรอกแบบฟอร์มนี้ให้หน่อย', 'please fill it', 'forms', 'inform me', 'ลบพื้นหลังรูปสินค้า', 'พื้นขาว ลงขาย Shopee', 'cutout', 'a product photo', 'แปลไฟล์นี้', 'ทำเกียรติบัตรให้ทุกคนในรายชื่อ', 'one letter for each customer', 'จัดหน้าตามคู่มือมหาวิทยาลัย', 'fix the margins', 'platform', 'แก้คำผิดให้ด้วย', 'รวมสองไฟล์นี้', 'ลบเลขบัตรออก', 'make it smaller', 'summarise this', 'สรุปให้หน่อย', '']) { for (const f of ['a.pdf', 'b.docx']) assert.equal(wantsFile(f, t), w.ask(f, t), f + ' ' + t); assert.equal(wantsForm(t), w.form.test(t), t); assert.equal(wantsShop(t), w.shop.test(t), t); }
  assert.equal(ORIG_MAX, w.max); assert.deepEqual([keepMax('a.PDF'), keepMax('b.docx'), keepMax('c.pptx')], [20e6, 20e6, w.max]); assert.ok(kept(w.note('0123456789abcdef.pdf', true) + 'เนื้อหา')); assert.ok(kept(w.note('0123456789abcdef.pdf') + 'เนื้อหา')); assert.ok(kept('[ไฟล์นี้บันทึกในบัญชีแล้ว file_id=3]\n' + w.note('0123456789abcdef.docx') + 'x')); assert.ok(!kept('เนื้อหา\n[ไฟล์ต้นฉบับ form_id=1]')); assert.deepEqual(['a.PDF', 'b.docx', 'c.pptx', 'd.txt'].map(isForm), [true, true, false, false]);
});
const D = (o: Partial<Quiz> = {}): Quiz => ({ name: 'ชีววิทยา', ok: 1, left: 0, it: [{ i: 0, t: 'เซลล์', q: 'ไมโทคอนเดรียทำอะไร', c: ['ก1', 'ข1'], v: 1, a: 0, ok: false, due: Date.now() + DAY, src: { file: 'บท1.pdf', page: 4, quote: 'q' } }, { i: 1, t: 'พืช', q: 'x', v: 'ตอบ', a: 'เฉลย', ok: true, due: Date.now() + 3 * DAY }], sum: { topics: [{ t: 'เซลล์', n: 2, pct: 50, all: 4 }, { t: 'พืช', n: 1, pct: 100, all: 2 }], due: 0, fresh: 0, all: 6, next: Date.now() + 3 * DAY, exam: Date.now() + 9 * DAY }, ...o });
test('การ์ดติวสอบ: ข้อที่เปิดอยู่ สรุปท้ายรอบ และข้อความให้สอน ตรงกับเว็บทั้งสองภาษา', async () => {
  for (const lang of ['th', 'en'] as const) for (const d of [D(), D({ sum: { ...D().sum!, due: 3 } }), D({ sum: { ...D().sum!, fresh: 2, exam: 0 } }), D({ sum: { ...D().sum!, topics: [{ t: 'พืช', n: 1, pct: 90, all: 2 }], next: 0, exam: 0 } })]) {
    const on: Record<string, any> = {}, el: any = { dataset: { qz: 'a' }, innerHTML: '' }, box = { value: '', dispatchEvent() {} }, w: Record<string, any> = {};
    vm.runInNewContext(`const L4 = (th, en) => LANG === 'th' ? th : en, V1 = { icon: () => '' }, esc = s => String(s), md = s => String(s), api = async () => D, chat = { busy: false }, curMode = () => 'chat', send = () => {}, toast = () => {}, document = { querySelectorAll: () => [el], querySelector: () => box, addEventListener: (k, f) => { on[k] = f; } };\n${web('quiz.js')}\nwindow.QZ.paint();`, { window: w, LANG: lang, D: JSON.parse(JSON.stringify(d)), el, box, on, Event, setTimeout, matchMedia: () => ({ matches: true }) });
    await new Promise(r => setTimeout(r, 5)); const e = ending(d, lang), html = String(el.innerHTML); assert.ok(html.includes(`<p class="qz-note">${e.note}</p>`), e.note + '\n' + html); assert.deepEqual([...html.matchAll(/<li><span>([^<]*)<\/span>/g)].map(m => m[1]), e.topics.map(t => t.t)); assert.equal(e.wrong, 1); assert.ok(html.includes(lang === 'th' ? 'สอนข้อที่ผิด 1 ข้อ' : 'Explain the 1 I got wrong'));
    const b: any = { dataset: { qzteach: '' }, closest: (q: string) => q === '.qz' ? el : b }; await on.click({ target: b }); assert.equal(box.value, teach(d, lang));
    b.dataset = { qzi: '1' }; await on.click({ target: b }); assert.ok(String(el.innerHTML).includes(dueWord(d.it[1]!, lang)), dueWord(d.it[1]!, lang)); b.dataset = { qzi: '0' }; await on.click({ target: b }); assert.ok(String(el.innerHTML).includes(dueWord(d.it[0]!, lang)));
  }
  const q = D({ it: [{ i: 0, t: '', q: '', ok: true }, { i: 1, t: '', q: '' }, { i: 2, t: '', q: '', ok: false }, { i: 3, t: '', q: '' }] }); assert.deepEqual([firstOpen(q), nextOpen(q, 1), nextOpen(q, 3), firstOpen(D())], [1, 3, 1, 2]);
});
test('ติวสอบกับ Worker ตัวจริง: ตอบทีละข้อจนจบรอบ แล้วเปิดรอบถัดไป · ไฟล์ที่ทำเสร็จดาวน์โหลดได้ด้วยการล็อกอินของแอป', async () => {
  const c = await customer(), ctx = officeCtx(c.t.env, { id: c.u.id }, 1) as any, r = await quizTool({ do: 'add', subject: 'ชีวะ', questions: [{ question: 'ไมโทคอนเดรียทำอะไร', choices: ['สร้างพลังงาน', 'เก็บน้ำ'], answer: 'สร้างพลังงาน', topic: 'เซลล์', why: 'ที่หายใจระดับเซลล์' }, { question: 'สังเคราะห์แสงเกิดที่ไหน', answer: 'คลอโรพลาสต์', topic: 'พืช' }] }, { ...ctx, env: c.t.env, uid: c.u.id }) as any;
  assert.ok(r.ok, r.result); const [card] = cardsOf(r.emit); assert.ok(card?.kind === 'quiz'); if (card?.kind !== 'quiz') return; const url = '/api/quiz/' + card.id; let d = (await c.api<Quiz>(url)).data; assert.equal(d.it.length, card.n); assert.ok(d.it.every(x => x.a === undefined && x.ok === undefined), 'ข้อที่ยังไม่ตอบไม่มีเฉลย');
  for (let k = 0; k < 6 && firstOpen(d) < d.it.length; k++) { const i = firstOpen(d), x = d.it[i]!; d = (await c.api<Quiz>(url, x.c ? { i, v: x.c.indexOf('เก็บน้ำ') } : x.v === undefined ? { i, v: 'ใบไม้' } : { i, self: false })).data; }
  assert.equal(d.left, 0); assert.ok(ending(d, 'th').wrong >= 1); assert.match(teach(d, 'en'), /Mine: เก็บน้ำ · Answer: สร้างพลังงาน/); const nx = (await c.api<Quiz>(url + '/next', undefined, 'POST')).data; assert.ok(nx.id && nx.it.length > 0); assert.equal((await c.api<Quiz>(url)).data.nx, nx.id);
  const M = new Map<string, Uint8Array>(); (c.t.env as any).SLIPS = { put: async (k: string, v: Uint8Array) => void M.set(k, v), get: async (k: string) => M.has(k) ? { body: M.get(k) } : null };
  const f = await (officeCtx(c.t.env, { id: c.u.id }, 1) as any).keepFile('ใบเสนอราคา.pdf', btoa('{"pdf":1}')), [made] = cardsOf(f.emit); assert.deepEqual(made, { kind: 'made', id: f.id, title: 'ใบเสนอราคา.pdf', pic: '' }); assert.equal((await c.api('/api/zipref/' + f.id + '/raw')).status, 200); const other = await customer(); assert.equal((await other.api('/api/zipref/' + f.id + '/raw')).status, 404);
});
