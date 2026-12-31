// กติกาที่แอปเขียนซ้ำจากเว็บ (เครื่องหมายในข้อความ ขั้นตอน โมเดล ระดับการคิด): เทียบผลกับโค้ดเว็บตัวจริงทีละตัวอย่าง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as marks from '../src/core/marks.ts';
import { adviserOf, advisorCommand, advisorSkip, canAdvise, maxOf, money, waysCommand } from '../src/core/advisor.ts';
import { compactCommand, parseSize, short } from '../src/core/compact.ts';
import { EFFORTS, effortFor, effortsOf, laneUse, unlaned, type Effort, type Model } from '../src/core/models.ts';
import { FIELDS, KINDS, allRows, info, now, partsOf, span, summary, word, type Step, type Working } from '../src/core/steps.ts';
import { codeOf } from '../src/core/errors.ts';
import { cited, citesOf, siteLetter, siteOf, sitesOf } from '../src/core/sites.ts';
import { applyEvent, newAnswer, type StreamEvent } from '../src/core/stream.ts';

const file = (f: string) => readFileSync(new URL('../../astracode/' + f, import.meta.url), 'utf8');
const adv = file('public/advisor.js'), auto = file('public/autocompact.js'), app = file('public/app.js'), chat = file('public/chat.js'), steps = file('public/steps.js');
const grab = (s: string, a: string, b: string) => { const i = s.indexOf(a); assert.ok(i >= 0, 'หาโค้ดเว็บไม่เจอ: ' + a); const j = s.indexOf(b, i + a.length); assert.ok(j > i, 'หาจุดจบไม่เจอ: ' + b); return s.slice(i, j); };
type Web = Record<string, (...a: any[]) => any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const web = (lang: 'th' | 'en', saved: string | null = null): Web => {
  const box = vm.createContext({ URL, atob, TextDecoder, Uint8Array, console, window: { LANG: lang }, localStorage: { getItem: () => saved, setItem() {} } });
  vm.runInContext(`const esc = s => String(s ?? ''), ic = () => '', md = t => t, num = String, me = { models: [] }, isUncen = m => /uncen/i.test(m?.name || '');
${grab(app, 'const acK', '\n')}
${grab(app, 'let CITE = null', 'const cells = ')}
${grab(app, 'const LOGOS = ', 'logoWatch(document)')}
${grab(app, 'const L4 = ', '\n')}\n${grab(app, 'const thinkTopic = ', '\n')}\n${grab(app, 'const thinkText = ', '\nconst thinkHTML')}\n${grab(app, 'const SEG_MARK', '\n')}\n${grab(app, 'const BG_RES', '\n')}\n${grab(app, 'const MEM_ASK', '\n')}\n${grab(app, 'const hideMarks', '\n')}\n${grab(app, 'function bgParts', '\n}')}\n}
${grab(app, 'function parseFollow', '\nconst followHTML')}\n${grab(app, 'const FOLD_MIN', '\n// แยกบล็อก')}\n${grab(app, "if (typeof globalThis.parseAsk", '\n}\n')}\n}\n${grab(app, 'function askOpt', '\nfunction askHTML')}
${grab(adv, 'const ADV = ', '\n/** แถบเหนือ').replaceAll('localStorage', 'store')}\nvar store = { getItem: k => me.store?.[k] ?? null, setItem() {} };\n${auto.replace('window.ACOMP =', 'var ACOMP =')}
${grab(app, 'const EFFORT_INFO', '\n// แผ่นเลือก')}\n${grab(app, 'function onStreamEvent', '\n}')}\n}\nconst IMG_SIZES = {};\n${grab(chat, 'function parseImg', '\n}')}\n}\n${steps.replace(/if \(typeof document[\s\S]*$/, '')}\n${grab(chat, 'const srcHost', 'const sourcesHTML')}
${grab(chat, 'const laneUse', '\n')}
globalThis.X = { siteOf, siteLetter, wkSites, wkSite, citesOf, inline, hideMarks, bgParts, parseFollow, splitSummary, parseAsk, askOpt, parseImg, modelEfforts, effortFor, wkSum, wkInfo, wkWord, wkSec, wkAll, wkNow, onStreamEvent, sourcesUsed, kinds: () => WK_K, fields: () => WK_A, info: () => EFFORT_INFO, laneUse, advCan, advSkip, advPick, advMoney, advBody, parse: s => ACOMP.parse(s), acK, set: v => Object.assign(me, v) };`, box);
  return (box as unknown as { X: Web }).X;
};
const T = web('th'), E = web('en'), same = (a: unknown, b: unknown, msg?: string) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), msg);

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');
const SAMPLE = `ได้แล้ว\n\n[[bg:4|รวมรายชื่อร้าน]]\n[[mem:7|ชอบตาราง]][[memdel:9]] [[tool:3|2|คิดค่าส่ง]] [[art:5|1|หน้าร้าน]] [[art:5|2|หน้าร้านใหม่]] [[uf:8|1|งบ.xlsx]] [[dl:a.csv|${b64('ก,ข')}]] [[py:${b64('print(1)')}]] [[vid:12]] [[approve:21|My tools · ส่งอีเมล]] [[adult-consent]] [[gf:0123456789abcdef|ใบเสนอราคา.pdf|]] [[gf:1123456789abcdef|ใบเสนอราคา.pdf|/api/img/1/ab-c.jpg]] [[gf:2123456789abcdef|x.zip|https://evil.example/a.png]] [[qz:3123456789abcdef|ชีววิทยา|5]] โหลด[ที่นี่](sandbox:/mnt/data/a.pdf)\n\`\`\`remember 3\nทำเว็บด้วย React\n\`\`\`\nจบ`;

test('เครื่องหมายภายในไม่หลุดขึ้นจอ ทั้งข้อความเต็มและทุกจังหวะที่กำลังพิมพ์', () => {
  assert.equal(marks.hideMarks(SAMPLE), T.hideMarks!(SAMPLE)); assert.ok(!/\[\[|remember/.test(marks.hideMarks(SAMPLE)));
  for (let i = 1; i <= SAMPLE.length; i++) { const p = SAMPLE.slice(0, i), got = marks.hideMarks(p, true); assert.equal(got, T.hideMarks!(p, true)); assert.ok(!/\[\[(?:bg|mem|tool|art|uf|gf|qz|dl|py|vid|app)/.test(got), got.slice(-60)); }
});
test('การ์ดใต้คำตอบ: ครบทุกชนิด ของชิ้นเดียวเหลือรุ่นล่าสุด', () => {
  assert.deepEqual(marks.cardsOf(SAMPLE), [{ kind: 'task', id: 4, title: 'รวมรายชื่อร้าน' }, { kind: 'tool', id: 3, v: 2, title: 'คิดค่าส่ง' }, { kind: 'art', id: 5, v: 2, title: 'หน้าร้านใหม่' }, { kind: 'file', id: 8, v: 1, title: 'งบ.xlsx' }, { kind: 'download', title: 'a.csv', body: 'ก,ข' }, { kind: 'python', code: 'print(1)' }, { kind: 'video', id: 12 }, { kind: 'approve', id: 21, label: 'ส่งอีเมล' }, { kind: 'adult' }, { kind: 'made', id: '1123456789abcdef', title: 'ใบเสนอราคา.pdf', pic: '/api/img/1/ab-c.jpg' }, { kind: 'made', id: '2123456789abcdef', title: 'x.zip', pic: '' }, { kind: 'quiz', id: '3123456789abcdef', title: 'ชีววิทยา', n: 5 }]);
  assert.deepEqual(marks.memNotesOf(SAMPLE), [{ kind: 'saved', id: 7, text: 'ชอบตาราง' }, { kind: 'gone', id: 9, text: '' }, { kind: 'ask', id: 3, text: 'ทำเว็บด้วย React' }]); assert.deepEqual(marks.cardsOf('ไม่มีอะไร [[ลิงก์]]'), []);
});
test('คำถามของ AI คำถามต่อ รูปที่สั่งสร้าง และสรุปที่พับได้ แยกได้เหมือนเว็บ', () => {
  const asks = ['ก่อนเริ่ม\n```ask\nอยากได้แบบไหน\n- หน้าเดียว (Recommended) — เร็ว\n- หลายหน้า\n```', '```ask\nสี\n1. แดง\n2) เขียว\n```\n```ask\nขนาด\n- S\n```', '```ask\nค้างกลางทาง\n- ก', 'x {"questions":[{"question":"ไหน","options":[{"label":"A"},"B"]}]}', '```json\n{"question":"หนึ่ง","choices":["ก"]}\n```', 'โค้ดปกติ\n```js\n1\n```', '{"question": พัง'];
  for (const a of asks) for (const live of [false, true]) { const w = T.parseAsk!(a, live), g = marks.parseAsk(a, live); same(g, w, a); }
  for (const o of ['หน้าเดียว (Recommended) — เร็วและแก้ง่าย', 'A - b', 'ราคา: 100', '**หนา** (แนะนำ)', 'เฉย ๆ']) { const [label, hint, best] = T.askOpt!(o); assert.deepEqual(marks.optionOf(o), { label, hint, best }); }
  for (const f of ['จบ\n```followups\n- ต่อไหม\n2. "ราคาล่ะ"\n```', 'จบ\n```follow-up\n- ค้าง', 'ไม่มี']) for (const live of [false, true]) same(marks.parseFollow(f, live), T.parseFollow!(f, live));
  for (const p of ['```image wide\nแมวบนโต๊ะไม้\n```\nจบ', 'x\n```image\nค้าง', 'x ``', 'ไม่มี']) for (const live of [false, true]) { const { text, prompt } = T.parseImg!(p, live); assert.deepEqual(marks.parseImage(p, live), { text, prompt }); }
  const long = '> [!SUMMARY]\n> สั้น ๆ\n\n' + 'ยาว '.repeat(800); same(marks.splitSummary(long), T.splitSummary!(long)); assert.equal(marks.splitSummary('> [!SUMMARY]\n> x\n\nสั้น'), null); assert.equal(marks.splitSummary('ธรรมดา'), null);
});
test('ผลงานเบื้องหลังแยกงานละส่วนเหมือนเว็บ', () => {
  const c = '[ผลงานเบื้องหลัง]\n[[bgres:3|done|75|หาร้าน]]\nเจอ 3 ร้าน\n…(cut; background check id=3 gives the full result)\n[[bgres:4|failed|5|แปล]]\nProblem: โมเดลไม่ตอบ\nChanged files: a.js, b.js\n(no result)';
  same(marks.taskResults(c), T.bgParts!(c)); assert.equal(marks.taskResults(c)[0]!.cut, true); assert.equal(marks.autoSaid(c), 'tasks'); assert.equal(marks.autoSaid('ถามปกติ'), null);
});
test('ข้อความผู้ใช้: รูป ไฟล์ และเสียงแยกออกจากตัวหนังสือ', () => {
  assert.deepEqual(marks.saidOf('ดูนี่\n\n[[file:ก.txt]]\nเนื้อหา\n[[/file]]\n\n![รูปที่แนบ](/api/img/1/ab-c.png)\n\n[แนบเสียง: x.wav]', [{ name: 'เก่า.pdf', chars: 9 }]), { text: 'ดูนี่', pictures: ['/api/img/1/ab-c.png'], files: [{ name: 'เก่า.pdf', chars: 9 }, { name: 'ก.txt', chars: 7 }], sounds: ['x.wav'] });
});
test('แหล่งที่มา: หน้าที่ใช้จริงมาก่อน เหมือนเว็บ · หน้าซ้ำเหลือหนึ่ง', () => {
  const sources = ['https://www.zub.dev/', 'https://b.dev/x', 'https://c.dev/'].map((url, i) => ({ url, title: 'S' + i }));
  for (const c of ['ดูที่ [Zub](https://www.zub.dev/)', 'ตาม [2] ครับ', '```\na[1]\n```', '[1](https://c.dev/)', 'ไม่รู้', 'จาก b.dev และ notb.dev']) assert.deepEqual(marks.sourcesOf(c, sources).filter(x => x.used).map(x => x.host), T.sourcesUsed!({ content: c, sources }).filter((x: { used: boolean }) => x.used).map((x: { host: string }) => x.host), c);
  assert.equal(marks.sourcesOf('', [...sources, sources[0]!]).length, 3); assert.deepEqual(marks.sourcesOf('', [{ url: 'javascript:alert(1)', title: 'x' }]), []);
});

const NEW: Step[] = [{ id: 21, k: 'adv', app: 'Astra', q: 'พอไหม', g: 2, st: 'ok', pct: 0.42, at: 1, ms: 5 }, { id: 22, k: 'adv', app: 'Astra', q: 'พอไหม', g: 2, st: 'run', at: 1 }, { id: 23, k: 'adv', app: 'Astra', g: 2, st: 'bad', b: 0.05, at: 1, ms: 5 }, { id: 24, k: 'adv', g: 2, st: 'bad', full: 1, at: 1, ms: 5 }, { id: 25, k: 'see', q: 'a.dev', g: 2, st: 'ok', n: 2, at: 1, ms: 5 }, { id: 26, k: 'see', q: 'a.dev', g: 2, st: 'bad', at: 1, ms: 5 }, { id: 27, k: 'pkg', q: 'a, b', g: 2, st: 'ok', n: 2, bad: 1, err: 0, at: 1, ms: 5 }, { id: 28, k: 'pkg', q: 'a', g: 2, st: 'ok', n: 1, bad: 0, err: 1, at: 1, ms: 5 }, { id: 29, k: 'pkg', q: 'a', g: 2, st: 'ok', n: 1, bad: 0, err: 0, at: 1, ms: 5 },
  ...['chk', 'mend'].flatMap((k, i): Step[] => ([{ app: 'Sol' }, { app: 'Sol', n: 1, pct: 0.3 }, { app: 'Sol', n: 3, again: 1, b: 0.05 }, { n: 2 }, { app: 'Sol', st: 'bad' }, { app: 'Sol', st: 'run' }, { app: 'Sol', st: 'run', again: 1 }, { st: 'run' }, { app: 'Sol', st: 'off' }] as Partial<Step>[]).map((x, j): Step => ({ id: 240 + i * 10 + j, k, g: 2, at: 1, ms: 5, st: 'ok', ...x }))),
  { id: 60, k: 'many', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', n: 7 }, { id: 61, k: 'many', q: 'x', g: 2, at: 1, ms: 5, st: 'bad', n: 1 }, { id: 62, k: 'many', q: 'x', g: 2, at: 1, ms: 5, st: 'bad' }, { id: 63, k: 'many', q: 'x', g: 2, at: 1, st: 'run', n: 2 }, { id: 64, k: 'helper', q: 'x', g: 2, at: 1, ms: 5, st: 'ok' }, { id: 65, k: 'helper', q: 'x', g: 2, at: 1, ms: 5, st: 'bad' },
  ...['map', 'all', 'tests', 'api', 'sql', 'pics', 'speed', 'errs', 'cite'].flatMap((k, i): Step[] => ([{ n: 0, of: 4 }, { n: 1, of: 4 }, { n: 3, of: 4, was: 5.2, fx: 2 }, { n: 0, of: 4, fx: 1 }, { n: 2, of: 0 }, { st: 'bad', n: 1 }, { st: 'bad' }, { st: 'run' }, { st: 'off' }, { st: 'ask' }] as Partial<Step>[]).map((x, j): Step => ({ id: 100 + i * 10 + j, k, q: 'x', g: 2, at: 1, ms: 5, st: 'ok', ...x }))),
  ...['sheet', 'cmp', 'form', 'bill', 'money', 'law', 'quiz', 'deck', 'photo', 'rota'].flatMap((k, i): Step[] => ([{}, { n: 0 }, { n: 1, bad: 1, sizes: 1 }, { n: 4, bad: 1, sizes: 3, done: 1 }, { n: 4, bad: 0, sizes: 2 }, { n: 3, of: 1, left: 2 }, { n: 3, of: 6 }, { n: 5, add: 8, what: 'ask' }, { n: 5, what: 'mark' }, { n: 5, what: 'sum' }, { bad: 2 }, { st: 'bad', n: 1 }, { st: 'run' }] as Partial<Step>[]).map((x, j): Step => ({ id: 300 + i * 20 + j, k, q: 'x', g: 2, at: 1, ms: 5, st: 'ok', ...x }))),
  ...([{ font: 'Inter', cols: ['#111', '#c3441e'] }, { font: 'Inter', cols: [] }, { cols: ['#111'] }, {}, { st: 'bad' }, { st: 'run' }] as Partial<Step>[]).map((x, j): Step => ({ id: 220 + j, k: 'style', q: 'a.dev', g: 2, at: 1, ms: 5, st: 'ok', ...x })),
  { id: 70, k: 'map', q: 'x', g: 2, at: 1, ms: 5, st: 'ok' }, { id: 39, k: 'rule', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', n: 12, of: 8 }, { id: 40, k: 'fix', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', hosts: ['github.com', 'a.dev'] }, { id: 41, k: 'fix', q: 'x', g: 2, at: 1, ms: 5, st: 'bad' }, { id: 42, k: 'fix', q: 'x', g: 2, at: 1, ms: 5, st: 'run' }, { id: 43, k: 'docs', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', hosts: ['b.dev'] }, { id: 44, k: 'docs', q: 'x', g: 2, at: 1, ms: 5, st: 'bad' }, { id: 45, k: 'use', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', of: 4 }, { id: 46, k: 'use', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', of: 4, halt: 2 }, { id: 47, k: 'use', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', of: 4, held: 3 }, { id: 48, k: 'use', q: 'x', g: 2, at: 1, ms: 5, st: 'bad' }, { id: 49, k: 'match', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', n: 87 }, { id: 50, k: 'match', q: 'x', g: 2, at: 1, ms: 5, st: 'bad' }, { id: 51, k: 'sec', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', n: 0 }, { id: 52, k: 'sec', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', n: 1 }, { id: 53, k: 'sec', q: 'x', g: 2, at: 1, ms: 5, st: 'ok', n: 3 }];
test('ขั้นตอน: ชนิด ป้าย บรรทัดรอง สรุป และเวลา ตรงกับเว็บทั้งสองภาษา', () => {
  const K = T.kinds!() as Record<string, string[]>; assert.deepEqual(Object.keys(KINDS), Object.keys(K), 'เว็บมีชนิดใหม่: เพิ่มใน KINDS');
  for (const [k, v] of Object.entries(K)) { const m = KINDS[k]!; assert.deepEqual([m.icon, m.doing[0], m.done[0], m.doing[1], m.done[1], ...(m.many ?? [])], [...v], k); }
  same(FIELDS, T.fields!());
  const list: Step[] = [{ id: 1, k: 'think', q: 'ดูก่อน', g: 0, st: 'ok', at: 0, ms: 900 }, { id: 2, k: 'search', q: 'a', g: 0, st: 'ok', n: 3, hosts: ['a.dev', 'b.dev'], at: 900, ms: 3000 }, { id: 3, k: 'search', q: 'b', g: 0, st: 'bad', at: 1, ms: 5 }, { id: 4, k: 'open', q: 'a.dev', g: 1, st: 'run', at: 1 }, { id: 5, k: 'write', q: 'x.js', g: 1, st: 'ok', n: 40, at: 1, ms: 64e3 }, { id: 6, k: 'app', app: 'Gmail', q: 'send', g: 2, st: 'ask', at: 1, ms: 1 }, { id: 7, k: 'test', q: 'HTML', g: 2, st: 'ok', n: 1, at: 1, ms: 1 }, { id: 8, k: 'edit', q: 'x', g: 2, st: 'off', at: 1, ms: 1 }, { id: 9, k: 'words', g: 2, st: 'ok', at: 1 }, ...NEW, { id: 10, k: 'ชนิดใหม่', q: 'x', g: 2, st: 'ok', at: 1 }, { id: 11, k: 'search', q: 'c', g: 2, st: 'run', hosts: ['c.dev'], at: 1 }], moved: Step[] = [{ id: 1, k: 'pass', q: 'River Large', g: 0, st: 'ok', at: 0, ms: 1 }, { id: 2, k: 'swap', q: 'Nova 5', g: 0, st: 'ok', at: 1, ms: 1 }];
  const m: Working = { content: 'ข้อความหนึ่ง\u2063\u2063สอง **หนา**\u2063\u2063จบ', thinking: '**ดูก่อน**\u0001\u0001', work: list, streaming: false };
  for (const [lang, X] of [['th', T], ['en', E]] as const) {
    for (const s of list) { assert.equal(word(s, lang), X.wkWord!(s), s.k); assert.equal(info(s, lang), X.wkInfo!(m, s), s.k); }
    for (const l of [list, list.slice(0, 2), list.slice(1, 3), [list[5]!], [list[5]!, list[5]!], moved, [moved[0]!]]) assert.equal(summary(l, lang), X.wkSum!(l));
    for (const ms of [0, 999, 59.4e3, 60e3, 65e3, 3600e3]) assert.equal(span(ms, lang), X.wkSec!(ms));
    assert.equal(now(m, lang), X.wkNow!(m));
  }
  same(allRows(m).map(r => [r.id, r.k, r.q ?? '']), T.wkAll!(m).map((r: Step) => [r.id, r.k, r.q ?? '']));
  assert.deepEqual(partsOf(m).map(p => p.kind === 'text' ? p.text : p.steps.map(s => s.id).join()), ['1,2,3', 'ข้อความหนึ่ง', '4,5', 'สอง **หนา**', '6,7,8,9,' + NEW.map(x => x.id).join() + ',10,11', 'จบ']);
});
test('ที่ปรึกษาและจุดย่อแชต: เลือกโมเดล คำสั่ง เงิน และจำนวนที่พิมพ์ อ่านได้ตรงกับเว็บ', () => {
  const M = (id: number, name: string, o: object = {}): Model => ({ id, name, provider: 'openai', effort: 'openai', effort_levels: null, ...o }), models = [M(1, 'Small One'), M(2, 'Test Opus'), M(3, 'Chat 9 Astra'), M(4, 'Opus Fast'), M(5, 'Astra Uncen'), M(6, 'Opus Paint', { provider: 'image' }), M(7, 'Astra Eco'), M(8, 'Old Opus', { locked: true })];
  for (const m of models) { assert.equal(canAdvise(m), T.advCan!(m), m.name); assert.equal(advisorSkip(m), T.advSkip!(m), m.name); }
  assert.equal(advisorSkip({ ...M(0, 'Auto'), provider: 'auto' }), '');
  for (const id of [undefined, 2, 3, 1, 8]) { T.set!({ models, store: id ? { advM: String(id) } : {} }); assert.equal(adviserOf(models, id)?.id, T.advPick!()?.id, String(id)); }
  T.set!({ models, store: { adv: '1', advN: '9', advM: '2' } }); assert.deepEqual({ id: adviserOf(models, 2)!.id, max: maxOf(9) }, JSON.parse(JSON.stringify(T.advBody!()))); T.set!({ models: [], store: {} });
  for (const o of [{}, { b: 0.05 }, { b: 1.2 }, { pct: 0.04 }, { pct: 3.14 }, { b: 0, pct: 0 }]) { assert.equal(money(o, 'th'), T.advMoney!(o)); assert.equal(money(o, 'en'), E.advMoney!(o)); }
  for (const [text, want] of [['/advisor', { do: 'on' }], ['/ADVISOR off', { do: 'off' }], ['/advisor ปิด', { do: 'off' }], ['/advisor ออกแบบ\nระบบจอง', { do: 'task', task: 'ออกแบบ\nระบบจอง' }], ['/advisors', null], ['ถาม /advisor', null]] as const) assert.deepEqual(advisorCommand(text), want, text);
  for (const t of ['400k', '400', '400 K', '200,000', '0.5m', '1M', '4 แสน', '400k tokens', '250000', '', 'abc', 'k', '4x']) assert.equal(parseSize(t), T.parse!(t), t);
  for (const n of [50e3, 128e3, 400e3, 1e6, 1.25e6, 12345]) assert.equal(short(n), T.acK!(n));
  const me = { compact_at: 200e3 }; for (const [text, want] of [['/autocompact', { open: true }], ['/autocompact 400k', { save: { compact_at: 400e3 } }], ['/autocompact 10', { open: true, bad: true }], ['/autocompact off', { save: { auto_compact: false } }], ['/autocompact ปกติ', { save: { compact_at: null } }], ['/autocompact on', { save: { compact_at: 200e3 } }], ['autocompact', null]] as const) assert.deepEqual(compactCommand(text, me), want, text);
});
test('สวิตช์ช่องพิเศษ: แถวที่เปิดได้จากสวิตช์ไม่ขึ้นซ้ำเป็นอีกรุ่น ยกเว้นตัวที่เลือกอยู่', () => {
  const M = (id: number, o: object = {}): Model => ({ id, name: 'M' + id, provider: 'openai', effort: 'openai', effort_levels: null, ...o }), l = [M(1, { fast_id: 2, lax_id: 3 }), M(2), M(3), M(4, { fast_id: 4 })];
  assert.deepEqual(unlaned(l, 'auto').map(m => m.id), [1, 4]); assert.deepEqual(unlaned(l, 2).map(m => m.id), [1, 2, 4]);
  const x = M(9, { fast_id: 2, fast_x: 5.3 }); for (const m of [x, { ...x, wallet: true }, M(9, { fast_id: 2 })]) for (const k of ['fast', 'lax'] as const) { assert.equal(laneUse(m, k, true), T.laneUse!(m, k)); assert.equal(laneUse(m, k, false), E.laneUse!(m, k)); } assert.deepEqual([laneUse(x, 'fast', true), laneUse(x, 'fast', false), laneUse(x, 'lax', false), laneUse({ ...x, wallet: true }, 'fast', false)], ['ใช้ลิมิตราว\u00a05.3\u00a0เท่า', '~5.3×\u00a0limit use', 'uses more of your limit', 'billed at its own price']);
});
test('/ways: อ่านคำสั่งเหมือนเว็บ และลืมพิมพ์งานต้องบอก', () => {
  const re = /const x = (\/\^\\s\*\\\/ways.*?\/i)\.exec/.exec(adv)![1]!, web = new RegExp(re.slice(1, -2), 'i');
  for (const t of ['/ways แก้ตะกร้า', '/WAYS  fix\nthe cart ', '/ways', ' /ways ', '/wayside x', 'ลอง /ways x', '']) { const x = web.exec(t); assert.equal(waysCommand(t), x ? (x[1] || '').trim() : null, t); }
});
test('สตรีมที่มีขั้นตอน: ข้อความและความคิดตรงกับเว็บทุกตัว', () => {
  const ev: StreamEvent[] = [{ step: { id: 1, k: 'search', q: 'x', g: 0, st: 'run', at: 0 } }, { mcp: { server: 'เว็บ', tool: 'ค้นเว็บ x', ok: true } }, { step: { id: 1, k: 'search', q: 'x', g: 0, st: 'ok', at: 0, ms: 5 } }, { t: 'ก่อน' }, { t: '\u2063\u2063' }, { step: { id: 2, k: 'think', g: 1, st: 'run', at: 9 } }, { th: 'คิด' }, { th: 'ต่อ' }, { step: { id: 2, k: 'think', q: 'คิดต่อ', g: 1, st: 'ok', at: 9, ms: 3 } }, { t: 'วน วน วน' }, { cut: 7 }, { t: 'จบ' }, { done: true, mid: 5 }];
  const a = newAnswer(), w: Record<string, unknown> = { content: '' }; for (const e of ev) { applyEvent(a, e); T.onStreamEvent!(w, structuredClone(e)); }
  assert.equal(a.content, w.content); assert.equal(a.thinking, w.thinking); same(a.work, w.work); assert.equal(a.content, 'ก่อน\u2063\u2063วจบ'); assert.equal(a.thinking.split('\u0001')[1], 'คิดต่อ');
});
test('เซิร์ฟเวอร์รุ่นเก่าไม่ส่งขั้นตอน: แอปสร้างเส้นเวลาเดียวกันจากความคิดและเครื่องมือ', () => {
  const a = newAnswer(); let t = 1000; const put = (e: StreamEvent) => applyEvent(a, e, t += 500);
  put({ model: 'M' }); put({ th: '**เลือกคำค้น**\n' }); put({ mcp: { server: 'เว็บ', tool: 'ค้นเว็บ ราคาเสื้อ', ok: true } }); put({ mcp: { server: 'เว็บ', tool: 'เปิด https://www.a.dev/x/', ok: false } }); put({ t: 'พบแล้ว' }); put({ t: '\u2063\u2063' }); put({ th: 'คิดอีกรอบ' }); assert.equal(a.work.at(-1)!.st, 'run'); put({ t: 'จบ' }); put({ mcp: { server: 'Gmail', tool: 'send_email', ok: true } }); put({ done: true });
  assert.deepEqual(a.work.map(s => [s.k, s.q ?? '', s.g, s.st]), [['think', 'เลือกคำค้น', 0, 'ok'], ['search', 'ราคาเสื้อ', 0, 'ok'], ['open', 'a.dev/x', 0, 'bad'], ['think', 'คิดอีกรอบ', 1, 'ok'], ['app', 'send_email', 1, 'ok']]); assert.equal(a.work[4]!.app, 'Gmail'); assert.equal(a.modern, false);
});

test('ระดับการคิดที่เลือกได้ และระดับที่ใช้เมื่อสลับโมเดล ตรงกับเว็บทุกแบบ', () => {
  same(Object.fromEntries(Object.entries(EFFORTS).map(([k, v]) => [k, [v.name, v.th, v.en]])), T.info!());
  const kinds = ['none', 'openai', 'anthropic', 'deepseek', 'kimi', 'qwen', 'gemini', 'auto', 'อื่น'], levels = [null, '', 'high', 'low,high,max', 'none,low', 'low,medium,high,xhigh,max', 'เพี้ยน', 'instant, medium'], saved = [null, '', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'on'];
  for (const v of saved) { const X = web('th', v); for (const effort of kinds) for (const effort_levels of levels) { const m = { effort, effort_levels } as unknown as Model; same(effortsOf(m), X.modelEfforts!(m)); if (effortsOf(m).length) assert.equal(effortFor(m, v as Effort | null), X.effortFor!(m, v ?? ''), JSON.stringify([m, v])); } }
});
test('เหตุผลที่ส่งไม่ได้: ข้อความของเซิร์ฟเวอร์ทุกข้อใน chat() มีรหัสให้แอปแปล', () => {
  const src = file('src/ai.js'), fn = (grab(src, 'export async function chat(', '\nexport async function runChat') + grab(src, 'export async function runChat', '\n}\n')).replace(/(?:doing|why|result): (?:`[^`]*`|'[^']*'|\w+(?: === '\w+')? \? '[^']*' : '[^']*')/g, '');
  const texts = [...fn.matchAll(/(?:err|fail)\(\s*(?:b\.project_id \? )?'([^']*[ก-๙][^']*)'/g), ...fn.matchAll(/error: (?:ephemeral \? )?['`]([^'`]*[ก-๙][^'`]*)['`]/g), ...fn.matchAll(/[?:] ['`]([^'`]*[ก-๙][^'`]*)['`] \}\);/g)].map(m => m[1]!); assert.ok(texts.length > 18, String(texts.length));
  const lost = texts.filter(t => codeOf(t) === 'other' && !/ข้อความว่าง|vote|^Not run/.test(t)); assert.deepEqual(lost, []);
  const core = readFileSync(new URL('../../astracode/src/core.js', import.meta.url), 'utf8'), plain = core.slice(core.indexOf('export const plainErr'), core.indexOf('\n};', core.indexOf('export const plainErr'))), said = [...plain.matchAll(/return '([^']+)'/g)].map(m => m[1]!); // ประโยคที่ลูกค้าเห็นแทนข้อความดิบของผู้ให้บริการ
  assert.ok(said.length >= 6); assert.deepEqual(said.map(codeOf), ['refused', 'paused', 'crowded', 'model', 'unfit', 'model']);
});
test('โลโก้ของเว็บ: ชื่อเว็บ ตัวอักษรแทนโลโก้ และเว็บของแต่ละขั้นตรงกับหน้าเว็บ', () => {
  for (const u of ['https://www.Zub.dev/a?b', 'docs.zub.dev/x', 'zub.co.th', 'http://localhost:3000/', '127.0.0.1/a', 'index.html', 'src/app.js', 'worker.ts', 'หน้าแรก', '', null, 'a b.dev', 'm.co', 'ธนาคาร.ไทย']) { const h = siteOf(u); assert.equal(h, T.siteOf!(u), String(u)); if (h) assert.equal(siteLetter(h), T.siteLetter!(h)); }
  const step = (o: object) => ({ id: 1, q: '', g: 0, st: 'ok', at: 0, ...o }) as Step, hosts = ['a.dev', 'docs.b.dev'];
  for (const k of Object.keys(KINDS)) for (const st of ['run', 'ok', 'bad'] as const) for (const q of ['a.dev/x', 'index.html', 'ค้นอะไรสักอย่าง']) { const s = step({ k, st, q, hosts }), one = T.wkSite!(s), many = [...T.wkSites!(s).matchAll(/<\/i>([^<]+)<\/span>/g)].map((x: string[]) => x[1]); assert.deepEqual(sitesOf(s), one ? [one] : many, `${k} ${st} ${q}`); }
});
test('เลขอ้างอิงแตะเปิดหน้าเดียวกับหน้าเว็บ และไม่ทำลิงก์เมื่อเลขเดียวหมายถึงได้หลายหน้า', () => {
  const sources = ['https://a.dev/1', 'https://b.dev/2', 'https://c.dev/3?x=1&y=(2)'].map((url, i) => ({ url, title: 'T' + i })), find = (id: number, o: object = {}) => ({ id, k: 'search', g: 0, st: 'ok', q: 'q' + id, n: 2, hosts: ['a.dev'], at: 0, ...o }) as Step;
  const texts = ['ก [2] ข [3][1] ค [9] `a[1]` x[2](y)', 'ก [1]\n\n[1] [Own](https://own.dev/z)\n[2] https://b.dev/2', 'ก [[4]](https://d.dev/4) ข [5](https://e.dev/5) [ชื่อ](https://a.dev/1) [2]', '| ร้าน | ราคา |\n|---|---|\n| ก | 1.45% [2] |', '```\na[1]\n```\nจบ [1]'];
  for (const work of [[find(1)], [find(1), find(2)], [find(1, { no: 1 }), find(2, { no: 1 })], []]) for (const text of texts) {
    const no = citesOf(text, sources, work), web = T.citesOf!({ content: text, sources, work }); same(no, Object.fromEntries(Object.entries((web?.no ?? {}) as Record<string, { url: string }>).map(([n, x]) => [n, x.url])), text);
    const got = [...cited(text, no).matchAll(/\[\\\[(\d+)\\\]\]\(([^)]+)\)/g)].map(x => [x[1], decodeURIComponent(x[2]!)]), plain = text.replace(/```[\s\S]*?```|`[^`]*`/g, '');
    const want = [...plain.matchAll(/\[(?:\[(\d)\]|(\d))\]\((https?:[^)\s]+)\)|\[(\d)\](?!\(|:?\s*(?:\[[A-Zก]|https?:))/g)].map(x => [x[1] || x[2] || x[4]!, x[3] || no[x[4]!]]).filter(x => x[1]); assert.deepEqual(got, want, text);
  }
  assert.equal(cited('ก [1] `[1]`', {}), 'ก [1] `[1]`'); assert.equal(cited('ก [1]', { 1: 'https://a.dev/(x)' }), 'ก [\\[1\\]](https://a.dev/%28x%29)');
});
