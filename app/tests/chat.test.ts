// แชตของแอปกับ Worker ตัวจริง (ฐานข้อมูลจำลอง โมเดลปลอม): ส่ง หยุด แก้ ตอบใหม่ คิว สายหลุด และงานเบื้องหลัง
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, call, type Fetch } from '../src/core/api.ts';
import { Conversation, type Choice, type Deps, type Snapshot } from '../src/core/chat.ts';
import { Inbox, reversible, type Item } from '../src/core/inbox.ts';
import { sourcesOf } from '../src/core/marks.ts';
import { autoModel, laneOf, lanesOf, type Me } from '../src/core/models.ts';
import { rowsOf } from '../src/core/rows.ts';
import { readFileSync } from 'node:fs';
import { makeWorld, WEB } from '../tools/world.mjs';

process.env.SLOW_MS = '40';
type World = Awaited<ReturnType<typeof makeWorld>>;
let w: World;
before(async () => { w = await makeWorld(); });
after(() => { w.close(); setTimeout(() => process.exit(), 300).unref(); });

const pause = (ms: number) => new Promise(r => setTimeout(r, ms));
async function until(what: string, f: () => unknown, ms = 15e3) { for (const t = Date.now() + ms; Date.now() < t; await pause(15)) if (f()) return; throw new Error('รอนานเกินไป: ' + what); }
/** เครือข่ายของเทสต์: ตัดสายได้ทุกเมื่อ */
function line() {
  const n = { down: false, posts: 0, resumes: [] as Record<string, unknown>[], cuts: new Set<() => void>(), dropReply: false, /** เน็ตเก่าที่ตายแล้ว: คำขอค้างจนกว่าจะถูกยกเลิก */ hang: false, hung: 0 };
  const fetch: Fetch = async (url, init) => {
    if (n.down) throw new TypeError('Network request failed');
    if (n.hang) { n.hung++; return new Promise((_, no) => init.signal?.addEventListener('abort', () => { n.hung--; no(new Error('aborted')); })); }
    const body = init.body ? JSON.parse(init.body) as Record<string, unknown> : null;
    if (url.endsWith('/api/chat')) { if (body?.resume) n.resumes.push(body); else if (!body?.stop) n.posts++; }
    const res = await w.t.worker.default.fetch(new Request(url, { method: init.method, headers: init.headers, ...(init.body ? { body: init.body } : {}) }), w.t.env, w.t.ctx) as Response;
    if (n.dropReply && url.endsWith('/api/chat')) { n.dropReply = false; throw new TypeError('Network request failed'); } // เซิร์ฟเวอร์ได้รับแล้ว แต่คำตอบไม่ถึงเครื่อง
    if (!/event-stream/.test(res.headers.get('content-type') ?? '')) return res;
    const rd = res.body!.getReader();
    return { ok: res.ok, status: res.status, headers: res.headers, json: () => res.json(), body: { getReader: () => {
      let cut: () => void = () => {};
      const gone = new Promise<never>((_, no) => { cut = () => no(new TypeError('connection lost')); });
      gone.catch(() => {}); n.cuts.add(cut);
      init.signal?.addEventListener('abort', cut);
      return { read: () => Promise.race([rd.read() as Promise<{ done: boolean; value?: Uint8Array }>, gone]), cancel: () => rd.cancel() };
    } } };
  };
  return { ...n, n, fetch, cut() { n.cuts.forEach(c => c()); n.cuts.clear(); } };
}
type Line = ReturnType<typeof line>;
const pick = (over: Partial<Choice> = {}): Choice => ({ model: w.models[1]!, effort: 'medium', ...over });
function talk(l: Line, o: { id?: number } = {}, more: Partial<Deps> = {}) {
  const c = new Conversation({ fetch: l.fetch, token: () => w.token, api: (path, x) => call(l.fetch, path, { ...x, token: w.token }), waits: { retry: [30, 60, 120], silent: 2500, stop: 1500, poll: 60, sum: [150, 300, 600, 1200, 2400] }, ...more }, o);
  return c;
}
const s = (c: Conversation): Snapshot => c.snapshot(), last = (c: Conversation) => s(c).messages.at(-1)!;
const settled = (c: Conversation) => until('ตอบจบ', () => s(c).phase === 'idle' && s(c).messages.length && s(c).messages.every(m => m.id));
const stored = (id: number) => w.db.prepare("SELECT role, content FROM messages WHERE chat_id=? ORDER BY id").all(id) as { role: string; content: string }[];

test('ข้อความแรก: เห็นคำตอบไหลเข้ามา ได้เลขแชต และตรงกับที่เซิร์ฟเวอร์เก็บ', async () => {
  const l = line(), c = talk(l), seen: number[] = [];
  c.subscribe(() => { const m = last(c); if (m?.role === 'assistant' && m.streaming) seen.push(m.content.length); });
  assert.equal(await c.send({ text: 'ช่วยร่างอีเมล' }, pick()), null);
  await settled(c);
  assert.ok(s(c).id); assert.equal(s(c).messages.length, 2); assert.ok(seen.length > 3 && new Set(seen).size > 3, 'วาดระหว่างทาง ' + seen.length);
  const db = stored(s(c).id!); assert.equal(last(c).content, db[1]!.content); assert.equal(s(c).messages[0]!.content, 'ช่วยร่างอีเมล'); assert.ok(s(c).messages[0]!.id, 'ข้อความผู้ใช้ได้เลขแล้ว แก้ได้');
  assert.equal(last(c).model, 'Nova 5 Mini'); assert.equal(last(c).streaming, undefined); assert.equal(s(c).trouble, null); assert.equal(l.n.posts, 1); c.close();
});

test('ค้นเว็บ: มีขั้นตอน แหล่งที่มา และข้อความครบ ไม่ว่าเซิร์ฟเวอร์จะส่งขั้นตอนแบบใหม่หรือเก่า', async () => {
  const c = talk(line()); await c.send({ text: 'ค้นราคาเสื้อยืด' }, pick()); await settled(c);
  const m = last(c), kinds = m.work.map(x => x.k); assert.ok(kinds.includes('search') && kinds.filter(k => k === 'open').length === 2 && kinds.includes('think'), kinds.join());
  assert.equal(m.work.find(x => x.k === 'search')!.q, 'ราคาเสื้อยืดสั่งทำ 50 ตัว'); assert.ok(m.work.every(x => x.st === 'ok')); assert.equal(sourcesOf(m.content, m.sources).length, 3); assert.deepEqual(sourcesOf(m.content, m.sources).map(x => x.used), [true, false, false]); assert.match(m.content, /Loom House \| ฿129/); c.close();
});

test('สายหลุดกลางคำตอบ สองครั้ง: ต่อจากตำแหน่งเดิม ข้อความไม่ซ้ำไม่หาย ไม่ส่งคำถามซ้ำ', async () => {
  const l = line(), c = talk(l); void c.send({ text: 'นับช้า ๆ' }, pick());
  await until('ได้สักสิบบรรทัด', () => /บรรทัดที่ 10 /.test(last(c)?.content ?? '')); const before = last(c).content, key = last(c).key;
  l.n.down = true; l.cut(); await until('บอกว่ากำลังต่อใหม่', () => s(c).phase === 'reconnecting'); await pause(80); const held = last(c).content; assert.ok(held.startsWith(before), 'ของที่ได้มาแล้วอยู่ครบ (ที่รับไว้แต่ยังไม่วาดขึ้นจอตามมาได้)'); await pause(150); assert.equal(last(c).content, held, 'ไม่มีเน็ต = ไม่มีอะไรเพิ่ม');
  l.n.down = false; await until('มาต่อ', () => /บรรทัดที่ 25 /.test(last(c).content)); assert.equal(last(c).key, key, 'ข้อความเดิม ไม่ใช่ข้อความใหม่');
  l.cut(); await settled(c); assert.equal(l.n.posts, 1); assert.ok(l.n.resumes.length >= 2 && l.n.resumes.every(r => Number(r.from) > 5 && r.run));
  assert.equal(last(c).content, stored(s(c).id!)[1]!.content); assert.equal([...last(c).content.matchAll(/บรรทัดที่ (\d+) /g)].map(x => x[1]).join(), Array.from({ length: 60 }, (_, i) => i + 1).join()); c.close();
});

test('สลับจาก 4G เป็น Wi-Fi: คำขอที่ค้างบนเน็ตเก่าถูกทิ้ง แล้วต่อใหม่ทันที ไม่รอจนหมดเวลา', async () => {
  const l = line(), c = talk(l, {}, { waits: { retry: [30, 4000], silent: 2500, stop: 1500, poll: 60 } }); void c.send({ text: 'นับช้า ๆ' }, pick()); await until('ได้ห้าบรรทัด', () => /บรรทัดที่ 5 /.test(last(c)?.content ?? ''));
  l.n.hang = true; l.cut(); await until('คำขอค้าง', () => l.n.hung === 1); await pause(200); assert.equal(s(c).phase, 'reconnecting');
  l.n.hang = false; const t = Date.now(); c.wake(); await until('มาต่อ', () => s(c).phase === 'answering'); assert.ok(Date.now() - t < 1000, `รอ ${Date.now() - t} ms`); assert.equal(l.n.hung, 0, 'คำขอเก่าถูกยกเลิก');
  await settled(c); assert.equal(l.n.posts, 1); assert.equal(last(c).content, stored(s(c).id!)[1]!.content); c.close();
});

test('แอปถูกปิดกลางคำตอบ: เปิดแชตเดิมแล้วเห็นคำตอบต่อจนจบ', async () => {
  const l = line(), a = talk(l); void a.send({ text: 'นับช้า ๆ อีกที' }, pick()); await until('เริ่มตอบ', () => /บรรทัดที่ 5 /.test(last(a)?.content ?? '')); const id = s(a).id!; a.close(); l.cut();
  const b = talk(l, { id }); await b.open(); await until('ต่อสตรีม', () => /บรรทัดที่ 8 /.test(last(b)?.content ?? '')); assert.equal(last(b).streaming, true); await settled(b); assert.equal(l.n.posts, 1); assert.equal(last(b).content, stored(id)[1]!.content); b.close();
});

test('เซิร์ฟเวอร์ได้รับแล้วแต่คำตอบแรกไม่ถึงเครื่อง: ไม่ส่งซ้ำ ต่อคำตอบเดิม', async () => {
  const l = line(), c = talk(l); l.n.dropReply = true; assert.equal(await c.send({ text: 'ช่วยร่างอีเมล ฉบับสายหลุด' }, pick()), null); await settled(c);
  assert.equal(l.n.posts, 1); assert.equal(stored(s(c).id!).length, 2); assert.equal(s(c).messages.length, 2); c.close();
});

test('ไม่มีเน็ตตอนกดส่ง: ข้อความกลับมาเป็นร่าง ไม่มีฟองค้าง ไม่ส่งเองทีหลัง', async () => {
  const l = line(), c = talk(l); l.n.down = true; const p = c.send({ text: 'ยังไม่ได้ส่ง' }, pick()); setTimeout(() => { l.n.down = false; }, 60);
  assert.deepEqual(await p, { text: 'ยังไม่ได้ส่ง' }); assert.equal(s(c).messages.length, 0); assert.equal(s(c).trouble?.code, 'offline'); await pause(300); assert.equal(l.n.posts, 0); assert.equal((w.db.prepare("SELECT COUNT(*) n FROM messages WHERE content='ยังไม่ได้ส่ง'").get() as { n: number }).n, 0); c.close();
});

test('หยุด: ข้อความหยุดขยับทันที ส่วนที่ได้แล้วอยู่ครบ และส่งข้อความต่อได้', async () => {
  const c = talk(line()); void c.send({ text: 'นับช้า ๆ แล้วหยุด' }, pick()); await until('เริ่มตอบ', () => /บรรทัดที่ 6 /.test(last(c)?.content ?? ''));
  const p = c.stop(), frozen = last(c).content; assert.equal(last(c).streaming, false); await p; await settled(c); await until('อ่านของที่บันทึก', () => last(c).stopped && stored(s(c).id!).length === 2);
  assert.ok(last(c).content.startsWith(frozen.trimEnd().slice(0, 100))); assert.ok(!/บรรทัดที่ 40 /.test(stored(s(c).id!)[1]!.content), 'โมเดลหยุดจริง'); assert.equal(s(c).trouble, null);
  await c.send({ text: 'ช่วยร่างอีเมลต่อ' }, pick()); await settled(c); assert.equal(s(c).messages.length, 4); c.close();
});

test('แก้ข้อความเก่า: ของหลังจากนั้นหายไปและตอบใหม่ · ตอบใหม่: คำตอบเดียวถูกแทน', async () => {
  const c = talk(line()); await c.send({ text: 'ช่วยร่างอีเมล' }, pick()); await settled(c); await c.send({ text: 'เขียนโค้ดรวมราคา' }, pick()); await settled(c); assert.equal(s(c).messages.length, 4);
  const first = s(c).messages[0]!; assert.equal(await c.edit(first, 'เขียนโค้ดรวมราคาแทน'), true); await settled(c); assert.deepEqual(s(c).messages.map(m => m.role), ['user', 'assistant']); assert.equal(s(c).messages[0]!.content, 'เขียนโค้ดรวมราคาแทน'); assert.match(last(c).content, /reduce/); assert.equal(stored(s(c).id!).length, 2);
  const old = last(c).id; await c.regenerate(); await settled(c); assert.equal(s(c).messages.length, 2); assert.notEqual(last(c).id, old); assert.equal(stored(s(c).id!).length, 2); c.close();
});

test('พิมพ์ระหว่างที่ AI ตอบ: เข้าคิว แล้วส่งให้เองทีละข้อตามลำดับ · แก้และลบในคิวได้', async () => {
  const c = talk(line()); void c.send({ text: 'ช่วยร่างอีเมล' }, pick()); await until('กำลังตอบ', () => s(c).phase === 'answering');
  await c.send({ text: 'คิวหนึ่ง' }, pick()); await c.send({ text: 'คิวสอง' }, pick()); await c.send({ text: 'คิวสาม' }, pick()); assert.equal(s(c).queue.length, 3);
  c.editQueued(s(c).queue[1]!.key, 'คิวสองแก้แล้ว'); c.dropQueued(s(c).queue[2]!.key);
  await until('ครบทุกข้อ', () => s(c).phase === 'idle' && !s(c).queue.length && s(c).messages.length === 6 && last(c).id); assert.deepEqual(s(c).messages.filter(m => m.role === 'user').map(m => m.content), ['ช่วยร่างอีเมล', 'คิวหนึ่ง', 'คิวสองแก้แล้ว']); c.close();
});

test('โมเดลล่ม: บอกเหตุผล คำถามยังอยู่ กดลองใหม่ได้ · ลิมิตเต็ม: ได้ข้อความกลับมา', async () => {
  const c = talk(line()); await c.send({ text: 'ล่ม' }, pick({ model: w.models[3]! })); await until('จบ', () => s(c).phase === 'idle' && s(c).trouble); assert.equal(s(c).trouble!.retry, true); assert.ok(['model', 'crowded', 'paused'].includes(s(c).trouble!.code), s(c).trouble!.code); assert.equal(last(c).role, 'user'); c.close();
  w.db.prepare('UPDATE plans SET limit_4h=0.0000001, limit_week=0.0000001 WHERE id=?').run(w.plan.id); w.db.prepare("UPDATE users SET balance=0 WHERE id=?").run(w.user.id);
  try { const d = talk(line()), back = await d.send({ text: 'เกินลิมิต' }, pick()); assert.equal(back?.text, 'เกินลิมิต'); assert.equal(s(d).trouble?.code, 'limit'); assert.equal(s(d).trouble?.usage?.pctWeek, 100); assert.equal(s(d).messages.length, 0); d.close(); }
  finally { w.db.prepare('UPDATE plans SET limit_4h=1000, limit_week=4000 WHERE id=?').run(w.plan.id); w.db.prepare("UPDATE users SET balance=120 WHERE id=?").run(w.user.id); }
});

test('แนบไฟล์และรูป: เซิร์ฟเวอร์ได้ครบ และข้อความที่โหลดกลับมามีชื่อไฟล์กับที่อยู่รูปจริง', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const c = talk(line()); await c.send({ text: 'ดูให้หน่อย', pictures: [png], files: [{ name: 'รายการ.txt', text: 'แถวหนึ่ง\nแถวสอง' }] }, pick()); assert.deepEqual(s(c).messages[0]!.pictures ?? s(c).messages[0]!.files?.map(f => f.name), s(c).messages[0]!.pictures ? [png] : ['รายการ.txt']);
  await settled(c); assert.equal(s(c).messages.length, 2); const db = stored(s(c).id!)[0]!.content; assert.match(db, /\[\[file:รายการ\.txt\]\]\nแถวหนึ่ง/); assert.deepEqual(s(c).messages[0]!.files, [{ name: 'รายการ.txt', chars: 15 }]); c.close();
});

test('AI สั่งสร้างรูป: เครื่องที่ถามสั่งต่อเองครั้งเดียว ได้รูปในแชต · เครื่องที่แค่เปิดดูไม่สั่งซ้ำ · กดหยุดระหว่างรอแล้วแชตใช้ต่อได้', async () => {
  const paints = () => w.fake.hits.filter((h: { url: string }) => /images/.test(h.url)).length, before = paints(), c = talk(line());
  await c.send({ text: 'วาดรูปเสื้อให้หน่อย' }, pick()); const other = talk(line(), { id: s(c).id! }); await other.open();
  await until('ได้รูป', () => s(c).phase === 'idle' && /\]\(\/api\/img\//.test(last(c).content)); await until('เก็บแล้ว', () => stored(s(c).id!).length === 3);
  assert.equal(paints() - before, 1); assert.equal(w.fake.hits.findLast((h: { url: string }) => /images/.test(h.url)).body.size, '1536x1024'); assert.equal(s(c).messages.length, 3); assert.equal(s(c).trouble, null); other.close();
  process.env.PAINT_MS = '400'; const p = c.paint('รูปเสื้อสีแดง บนโต๊ะไม้'); assert.equal(s(c).phase, 'answering'); await c.stop(); assert.equal(s(c).phase, 'idle'); await p; delete process.env.PAINT_MS; await until('รูปที่เลิกรอขึ้นเอง', () => s(c).messages.length === 5); c.close();
});

const appGets = !/const bgOn = [^\n]*!u\.viaApp/.test(readFileSync(WEB + 'src/ai.js', 'utf8')); // เซิร์ฟเวอร์ยังไม่ให้เครื่องมือนี้กับแอป (รอ session หลักแก้ ai.js)
test('งานเบื้องหลัง: การ์ดในคำตอบ สถานะจากเซิร์ฟเวอร์ แล้ว AI ตอบต่อเองในแชตเดิม', { skip: !appGets && 'รอ ai.js' }, async () => {
  const c = talk(line()); await c.send({ text: 'หาชื่อร้านแบบเบื้องหลัง' }, pick()); await until('มีงาน', () => s(c).tasks.length === 1, 8000); assert.match(s(c).messages[1]!.content, /\[\[bg:\d+\|/);
  await until('งานเสร็จและ AI ตอบต่อ', () => s(c).tasks[0]!.status === 'done' && s(c).messages.length >= 4 && s(c).phase === 'idle' && last(c).role === 'assistant', 30e3); assert.match(s(c).messages[2]!.content, /^\[ผลงานเบื้องหลัง\]/); c.close();
});

test('สองเครื่องส่งในแชตเดียวกันพร้อมกัน: เครื่องที่สองเห็นคำตอบที่กำลังมา แล้วข้อความของตัวเองส่งต่อให้เอง ไม่ปนกัน ไม่หาย', async () => {
  w.db.exec('DELETE FROM rate'); // เทสต์ก่อนหน้าส่งถี่จนชนลิมิตต่อนาทีของเซิร์ฟเวอร์
  const a = talk(line()); await a.send({ text: 'สวัสดี' }, pick()); await settled(a); const b = talk(line(), { id: s(a).id! }); await b.open();
  const sent = a.send({ text: 'ตอบช้า ๆ' }, pick()); await until('เครื่องแรกเริ่มได้คำตอบ', () => /บรรทัดที่ 2 /.test(last(a).content)).catch(e => { throw new Error(e.message + JSON.stringify([s(a).phase, s(a).trouble, s(a).queue.length, s(a).messages.map(m => [m.role, m.content.slice(0, 40)])])); }); await b.send({ text: 'โค้ดรวมราคา' }, pick());
  await until('เครื่องที่สองเห็นคำตอบของเครื่องแรก', () => /บรรทัดที่ 3 /.test(last(b).content)); assert.equal(s(b).trouble, null); assert.equal(s(b).queue.length, 1); await sent;
  await until('ข้อความในคิวได้คำตอบ', () => !s(b).queue.length && s(b).phase === 'idle' && /reduce/.test(last(b).content), 40e3);
  const db = stored(s(a).id!); assert.deepEqual(db.map(m => m.role), ['user', 'assistant', 'user', 'assistant', 'user', 'assistant']); assert.equal(db[2]!.content, 'ตอบช้า ๆ'); assert.equal((db[3]!.content.match(/บรรทัดที่ \d+ /g) ?? []).length, 60); assert.equal(db[4]!.content, 'โค้ดรวมราคา'); assert.ok(!/บรรทัด/.test(db[5]!.content)); a.close(); b.close();
});

test('Deep research จากแอป: ถามก่อนเริ่ม สั่งงาน แล้วรายงานมาเป็นแชตใหม่ที่เปิดอ่านได้พร้อมแหล่งที่มา', async () => {
  w.db.exec('DELETE FROM rate'); const n = line(), api = <T>(path: string, body?: unknown) => call<T>(n.fetch, path, { token: w.token, ...(body ? { body } : {}) });
  const { questions } = await api<{ questions: { q: string; options: string[] }[] }>('/api/clarify', { kind: 'research', text: 'เทียบร้านทำเสื้อยืด 50 ตัว', project_id: null }); assert.equal(questions[0]!.options.length, 3);
  await api('/api/agent', { model_id: w.models[0], prompt: `เทียบร้านทำเสื้อยืด 50 ตัว\n\n[คำตอบก่อนเริ่มงาน]\n- ${questions[0]!.q}: Price`, research: true, effort: '' });
  let job: { status: string; chat_id: number | null } | undefined; for (const t = Date.now() + 15e3; Date.now() < t && job?.status !== 'done'; await pause(50)) job = (await api<{ status: string; chat_id: number | null }[]>('/api/agent?research=1'))[0];
  assert.equal(job?.status, 'done'); const c = talk(n, { id: job!.chat_id! }); await c.open(); assert.match(last(c).content, /## สรุป[\s\S]*Loom House/); assert.equal(sourcesOf(last(c).content, last(c).sources ?? []).length, 3); c.close();
});

test('ปุ่มในการ์ดส่งไม่ได้เพราะไม่มีเน็ต: ข้อความรอในคิว กดลองใหม่แล้วไปถึง AI · แชตที่ไม่ได้เก็บไว้เปิดตอนไม่มีเน็ต: บอกตรง ๆ และลองใหม่ได้', async () => {
  w.db.exec('DELETE FROM rate'); const l = line(), c = talk(l); await c.send({ text: 'ช่วยร่างอีเมล' }, pick()); await settled(c); await pause(80); const id = s(c).id!;
  l.n.down = true; assert.equal(await c.tell('สั้นกว่านี้'), false); assert.equal(s(c).trouble?.code, 'held'); assert.equal(s(c).trouble?.retry, true); assert.deepEqual(s(c).queue.map(q => q.draft.text), ['สั้นกว่านี้']); assert.equal(s(c).messages.length, 2); assert.equal(c.settled, false);
  const cold = talk(l, { id }); await cold.open(); assert.equal(s(cold).trouble?.code, 'unread'); assert.equal(s(cold).trouble?.retry, true);
  l.n.down = false; await cold.retry(); assert.equal(s(cold).trouble, null); assert.equal(s(cold).messages.length, 2); cold.close();
  await c.retry(); await until('ส่งแล้ว', () => c.settled && s(c).messages.length === 4); assert.equal(stored(id)[2]!.content, 'สั้นกว่านี้'); assert.equal(s(c).trouble, null); c.close();
});

test('อนุญาตเครื่องมือจากหน้างาน: ได้ข้อความที่ต้องส่งกลับให้ AI และส่งเข้าแชตที่ไม่ได้เปิดอยู่ได้ · กดซ้ำจากอีกเครื่อง: บอกว่าตอบไปแล้ว', async () => {
  w.db.exec('DELETE FROM rate'); const l = line(), a = talk(l); await a.send({ text: 'ช่วยร่างอีเมล' }, pick()); await settled(a); const id = s(a).id!; a.close();
  const item = (n: number): Item => ({ id: 'tool:' + n, kind: 'tool', from: 'x', app: 'Gmail', action: 'send_email', chat_id: id, url: '', at: 0, expires: null, allow: { path: '/api/connectors/approve/' + n, body: { decision: 'once' } } }), calls: string[] = [];
  const inbox = new Inbox(async <T>(path: string) => { calls.push(path); if (calls.length > 1) throw new ApiError(409, 'http', 'ทำไปแล้ว'); return { status: 'done', server: 'Gmail', tool: 'send_email', result: 'sent' } as T; });
  const r = await inbox.answer(item(1), true); assert.equal(r.result, 'done'); assert.equal(r.tell, '[ผลจากเครื่องมือที่อนุญาต]\nGmail · send_email\nsent'); assert.deepEqual(await inbox.answer(item(2), true), { result: 'taken', text: 'ทำไปแล้ว' });
  const far = talk(l, { id }), sent = far.tell(r.tell!, pick()); void far.open(); assert.equal(await sent, true); await until('จบ', () => far.settled); assert.deepEqual(stored(id).map(m => m.role), ['user', 'assistant', 'user', 'assistant']); assert.deepEqual(s(far).messages.map(m => m.role), ['user', 'assistant', 'user', 'assistant']); far.close();
});

test('Dex เสนอให้จำ: ลบได้ภายหลัง จึงไม่ใช่งานที่ย้อนไม่ได้ · ชื่อเหมือนอย่างเดียวไม่นับ · ความจำเต็ม การ์ดยังอยู่ให้ตัดสินใหม่', async () => {
  const card: Item = { id: 'dex:7', kind: 'dex', from: 'Scout', app: 'Kyber', action: 'Remember', detail: 'ชอบคำตอบสั้น', remember: true, chat_id: null, url: '/dex?item=7', at: 0, expires: null, allow: { path: '/api/dex/item/7', body: { action: 'approve' } }, deny: { path: '/api/dex/item/7', body: { action: 'discard' } } };
  assert.equal(reversible(card), true); assert.equal(reversible({ ...card, remember: undefined }), false);
  let full = true; const sent: unknown[] = [], inbox = new Inbox(async <T>(path: string, o?: { body?: unknown }) => { if (path === '/api/app/inbox') return { items: [card] } as T; sent.push([path, o?.body]); if (full) throw new ApiError(409, 'http', 'ความจำเต็มแล้ว ลบเรื่องเก่าในหน้าความจำก่อน'); return { ok: true } as T; });
  await inbox.refresh(); assert.equal((await inbox.answer(card, true)).result, 'full'); assert.equal(inbox.snapshot().count, 1);
  full = false; assert.deepEqual(await inbox.answer(card, true), { result: 'done' }); await inbox.refresh(); assert.equal(inbox.snapshot().count, 0); assert.deepEqual(sent.at(-1), ['/api/dex/item/7', { action: 'approve' }]); inbox.close();
});

test('แชตถูกลบจากเครื่องอื่น: บอก ไม่ค้าง', async () => {
  const c = talk(line(), { id: 999999 }); await c.open(); assert.equal(s(c).trouble?.code, 'gone'); assert.equal(s(c).loading, false); c.close();
});

test('แพลนที่เลือกและ Smart ไปกับทุกข้อความ และไม่ส่งเมื่อไม่ได้เลือก', async () => {
  const l = line(), sent: Record<string, unknown>[] = [], real = l.fetch; l.fetch = (u, i) => { if (u.endsWith('/api/chat')) sent.push(JSON.parse(i.body!)); return real(u, i); };
  const c = talk(l); await c.send({ text: 'ช่วยร่างอีเมล' }, pick({ sub: 7, smart: true })); await settled(c); await c.regenerate(pick({ sub: 7, smart: true })); await settled(c); await c.send({ text: 'ช่วยร่างอีเมล' }, pick()); await settled(c); c.close();
  const asked = sent.filter(b => !b.resume); assert.deepEqual(asked.map(b => [b.sub_id, b.smart]), [[7, true], [7, true], [undefined, undefined]]); assert.equal(s(c).trouble, null);
});

test('ช่องพิเศษของโมเดล: ข้อความไปแถวของช่องนั้น คิดลิมิตตามแถวนั้น · รุ่นที่ไม่มีช่องไม่ส่งไป', async () => {
  w.db.prepare('UPDATE models SET fast_id=? WHERE id=?').run(w.models[3]!, w.models[1]!);
  try {
    const me = await call<Me>(line().fetch, '/api/me', { token: w.token }), m = me.models.find(x => x.id === w.models[1])!, plain = me.models.find(x => x.id === w.models[0])!;
    assert.deepEqual(lanesOf(m).map(x => x[0]), ['fast']); assert.ok(+m.fast_mult! > 0); assert.equal(laneOf(m, 'fast'), 'fast'); assert.equal(laneOf(m, 'lax'), undefined); assert.equal(laneOf(plain, 'fast'), undefined); assert.equal(laneOf(autoModel, 'fast'), undefined);
    const c = talk(line()); await c.send({ text: 'ช่วยร่างอีเมล' }, pick({ lane: 'fast' })); await settled(c); assert.equal(s(c).trouble, null); assert.equal(last(c).model, 'River Flash'); c.close();
  } finally { w.db.prepare('UPDATE models SET fast_id=NULL WHERE id=?').run(w.models[1]!); }
});

test('ที่ปรึกษา: เปิดแล้วโมเดลถามเอง ได้คำแนะนำกับค่าใช้จ่ายในขั้นตอน และแชตจำว่าถามไปกี่ครั้ง · /advisor นำหน้างาน = ถามก่อนเริ่ม · เปิดแชตเก่ายังเห็นการ์ดคำแนะนำ', async () => {
  w.db.exec('DELETE FROM rate'); w.db.prepare("UPDATE models SET name='Nova Astra', cost_in=5000, cost_out=25000 WHERE id=?").run(w.models[0]!);
  try {
    const l = line(), c = talk(l), seen: (string | number)[] = [], id = w.models[0]!; c.subscribe(() => { const a = s(c).advisor; if (a) seen.push(a.ask ? 'ask' : a.n); });
    await c.send({ text: 'ทำระบบจองห้อง' }, pick({ advisor: { id, max: 3 } })); await settled(c); assert.equal(s(c).trouble, null);
    const a = s(c).advisor!, step = last(c).work.find(x => x.k === 'adv')!; assert.deepEqual([a.name, a.max, a.n, a.ask], ['Nova Astra', 3, 1, 0]); assert.ok(a.pct > 0 || a.b > 0); assert.deepEqual([...new Set(seen)], [0, 'ask', 1]);
    assert.equal(step.st, 'ok'); assert.equal(step.app, 'Nova Astra'); const log = await call<Record<string, { r?: string }>>(l.fetch, `/api/messages/${last(c).id}/steps`, { token: w.token }); assert.match(log[step.id]!.r ?? '', /unique index/); assert.match(last(c).content, /พร้อมใช้แล้ว/);
    const rows = rowsOf(s(c).messages, false), at = rows.findIndex(r => r.type === 'advice'); assert.ok(at > 0 && rows[at - 1]!.type === 'steps'); c.close();
    const old = talk(line(), { id: s(c).id! }); await old.open(); assert.ok(rowsOf(s(old).messages, false).some(r => r.type === 'advice')); assert.equal(s(old).advisor, null); old.close();
    const d = talk(line()); await d.send({ text: 'ช่วยร่างอีเมล', advisor: { id, max: 1, first: true } }, pick()); await settled(d); assert.equal(last(d).work[0]!.k, 'adv'); assert.equal(stored(s(d).id!)[0]!.content, 'ช่วยร่างอีเมล'); assert.equal(s(d).advisor?.n, 1);
    await d.send({ text: 'สั้นกว่านี้' }, pick()); await settled(d); assert.equal(s(d).advisor, null, 'ข้อความถัดไปไม่ได้เปิดที่ปรึกษา'); d.close();
    const strong = talk(line()); await strong.send({ text: 'ช่วยร่างอีเมล' }, pick({ model: id, effort: 'medium', advisor: { id, max: 3 } })); await settled(strong); assert.equal(s(strong).advisor?.off, 'strong'); strong.close();
  } finally { w.db.prepare("UPDATE models SET name='Nova 5' WHERE id=?").run(w.models[0]!); }
});
test('AI เปิดเว็บดูและเช็กแพ็กเกจ: ขั้นตอนมีจุดผิด ตัวที่ต้องแก้ และที่อยู่ภาพหน้าจอ', async () => {
  w.db.exec('DELETE FROM rate'); const l = line(), c = talk(l); await c.send({ text: 'ช่วยดูหน้าจอร้านนี้' }, pick()); await settled(c); const see = last(c).work.find(x => x.k === 'see')!, pkg = last(c).work.find(x => x.k === 'pkg')!;
  assert.deepEqual([see.st, see.n, see.q], ['ok', 1, 'loom-house.example/price']); const log = await call<Record<string, { p?: [string, string][] }>>(l.fetch, `/api/messages/${last(c).id}/steps`, { token: w.token }), p = log[see.id]!.p!; assert.equal(p.length, 2); assert.ok(p.every(([v, u]) => /^(?:pc|phone)$/.test(v) && /^\/api\/img\//.test(u))); assert.deepEqual([pkg.st, pkg.n, pkg.bad], ['ok', 2, 1]); c.close();
});
test('ย่อแชตเอง: ตั้งจำนวนแล้วแชตที่ยาวถึงถูกย่อหลังคำตอบ แอปรู้ว่าสรุปถึงไหนและบอกครั้งเดียว · เปิดแชตใหม่ยังเห็นเส้น', async () => {
  w.db.exec('DELETE FROM rate'); const l = line(), told: number[] = [], c = talk(l, {}, { onSummed: at => told.push(at) }); await call(l.fetch, '/api/me', { token: w.token, method: 'PUT', body: { compact_at: 50e3 } });
  try {
    const me = await call<Me>(l.fetch, '/api/me', { token: w.token }); assert.deepEqual([me.auto_compact, me.compact_at], [true, 50e3]);
    await c.send({ text: 'ช่วยร่างอีเมล' }, pick()); await settled(c); const id = s(c).id!; assert.equal(s(c).sum, 0);
    const q = w.db.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at) VALUES (?,?,?,?,?)'); for (let i = 0; i < 40; i++) q.run(id, i % 2 ? 'assistant' : 'user', `m${i} ` + 'x'.repeat(6000), w.models[1]!, Date.now());
    await c.send({ text: 'สั้นกว่านี้' }, pick()); await until('ย่อแชตเสร็จ', () => s(c).sum > 0); await settled(c); assert.deepEqual(told, [50e3]);
    const rows = rowsOf(s(c).messages, false, new Set(), s(c).sum), at = rows.findIndex(r => r.type === 'sum'); assert.ok(at > 0); assert.ok(rows[at - 1]!.m.id! <= s(c).sum && rows[at + 1]!.m.id! > s(c).sum); c.close();
    const again = talk(line(), { id }); await again.open(); assert.equal(s(again).sum, s(c).sum); again.close();
  } finally { await call(l.fetch, '/api/me', { token: w.token, method: 'PUT', body: { compact_at: null } }); }
});
