// ที่เก็บในเครื่องและรายการแชต กับ Worker ตัวจริง: เปิดซ้ำเร็ว อ่านตอนไม่มีเน็ตได้ และของที่ลบจากเครื่องอื่นหายไปจากเครื่องนี้
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { call, type Fetch } from '../src/core/api.ts';
import { Cache, type Db } from '../src/core/cache.ts';
import { ChatList, grouped, type ChatRow } from '../src/core/chats.ts';
import { Conversation } from '../src/core/chat.ts';
import { makeWorld } from '../tools/world.mjs';

type World = Awaited<ReturnType<typeof makeWorld>>;
let w: World;
before(async () => { w = await makeWorld(); });
after(() => { w.close(); setTimeout(() => process.exit(), 300).unref(); });
const sqlite = (): Db => { const d = new DatabaseSync(':memory:'); return { exec: async s => d.exec(s), run: async (s, a) => d.prepare(s).run(...a), all: async <T>(s: string, a: (string | number | null)[] = []) => d.prepare(s).all(...a) as T[] }; };
const net = { down: false, asked: [] as string[] };
const fetch: Fetch = async (url, init) => { if (net.down) throw new TypeError('offline'); net.asked.push(init.method + ' ' + new URL(url).pathname + new URL(url).search); return w.t.worker.default.fetch(new Request(url, { method: init.method, headers: init.headers, ...(init.body ? { body: init.body } : {}) }), w.t.env, w.t.ctx); };
const api = <T>(path: string, o?: { method?: string; body?: unknown }) => call<T>(fetch, path, { ...o, token: w.token });
const web = (path: string, o: object) => w.t.json(path, { cookie: w.user.cookie, ...o });

test('รายการแชต: ครั้งแรกโหลดหน้าแรก ครั้งต่อไปถามเฉพาะที่เปลี่ยน · ลบ เก็บถาวร และเปลี่ยนชื่อจากเครื่องอื่นมาถึง', async () => {
  const db = sqlite(), a = new ChatList(api, new Cache(db)); await a.start(); assert.equal(a.snapshot().chats.length, 10); assert.equal(a.snapshot().loading, false);
  const id = (t: string) => a.snapshot().chats.find(c => c.title === t)!.id, gone = id('แปลสัญญาเช่า'), kept = id('ตั้งชื่อร้านกาแฟ'), named = id('โจทย์ความน่าจะเป็น');
  await web('/api/chats/' + gone, { method: 'DELETE' }); await web('/api/chats/' + kept, { method: 'PUT', body: { archived: true } }); await web('/api/chats/' + named, { method: 'PUT', body: { title: 'ความน่าจะเป็น บทที่ 2' } });
  net.asked = []; const b = new ChatList(api, new Cache(db)); await b.start(); assert.ok(net.asked.every(x => x.includes('since=')), net.asked.join()); const titles = b.snapshot().chats.map(c => c.title); assert.equal(titles.length, 8); assert.ok(titles.includes('ความน่าจะเป็น บทที่ 2') && !titles.includes('แปลสัญญาเช่า') && !titles.includes('ตั้งชื่อร้านกาแฟ')); assert.equal(b.snapshot().chats[0]!.title, 'ความน่าจะเป็น บทที่ 2', 'เปลี่ยนล่าสุดอยู่บน');
});
test('ไม่มีเน็ต: รายการและแชตที่เคยเปิดอ่านได้ บอกว่าออฟไลน์ · เน็ตกลับมาแล้วเป็นของล่าสุด', async () => {
  const db = sqlite(), cache = new Cache(db), list = new ChatList(api, cache); await list.start(); const id = list.snapshot().chats.find(c => c.title === 'ฟังก์ชันรวมราคา')!.id;
  const deps = { fetch, api, token: () => w.token, shelf: cache }, c = new Conversation(deps, { id }); await c.open(); assert.equal(c.snapshot().messages.length, 2); c.close(); assert.ok((await cache.readable()).has(id));
  net.down = true;
  const l2 = new ChatList(api, new Cache(db)); await l2.start(); assert.equal(l2.snapshot().offline, true); assert.equal(l2.snapshot().chats.length, list.snapshot().chats.length); const d = new Conversation(deps, { id }); await d.open(); assert.equal(d.snapshot().offline, true); assert.match(d.snapshot().messages[1]!.content, /reduce/); assert.equal(d.snapshot().title, 'ฟังก์ชันรวมราคา'); assert.equal(d.snapshot().trouble, null);
  await assert.rejects(l2.rename(id, 'ใหม่')); assert.equal(l2.snapshot().chats.find(x => x.id === id)!.title, 'ฟังก์ชันรวมราคา', 'เปลี่ยนไม่ได้ = กลับเป็นเดิม');
  net.down = false; d.wake(); await new Promise(r => setTimeout(r, 60)); assert.equal(d.snapshot().offline, false); d.close();
  await l2.rename(id, 'รวมราคา v2'); assert.equal((w.db.prepare('SELECT title FROM chats WHERE id=?').get(id) as { title: string }).title, 'รวมราคา v2'); await l2.remove(id); assert.ok(!l2.snapshot().chats.some(x => x.id === id)); assert.equal(await cache.readChat(id), null, 'ลบแล้วไม่เหลือในเครื่อง');
});
test('แชตยาว: โหลดหน้าล่าสุดก่อน เลื่อนขึ้นได้ของเก่า ไม่ซ้ำไม่หาย', async () => {
  const cid = Number(w.db.prepare("INSERT INTO chats (user_id,title,created_at) VALUES (?,'ยาว',?)").run(w.user.id, Date.now()).lastInsertRowid); for (let i = 0; i < 75; i++) w.db.prepare('INSERT INTO messages (chat_id,role,content,created_at) VALUES (?,?,?,?)').run(cid, i % 2 ? 'assistant' : 'user', 'ข้อ ' + i, Date.now());
  w.db.prepare("INSERT INTO messages (chat_id,role,content,created_at) VALUES (?,'assistant','จบ',?)").run(cid, Date.now());
  const c = new Conversation({ fetch, api, token: () => w.token }, { id: cid }); await c.open(); assert.equal(c.snapshot().messages.length, 30); assert.equal(c.snapshot().older, true); await Promise.all([c.loadOlder(), c.loadOlder()]); assert.equal(c.snapshot().messages.length, 60); await c.loadOlder(); assert.equal(c.snapshot().messages.length, 76); assert.equal(c.snapshot().older, false); assert.equal(new Set(c.snapshot().messages.map(m => m.key)).size, 76); assert.equal(c.snapshot().messages[0]!.content, 'ข้อ 0'); c.close();
});
test('เปลี่ยนโครงของที่เก็บ: ของเก่าถูกล้าง ไม่ทำให้แอปล้ม', async () => { const db = sqlite(); await db.exec("CREATE TABLE chats (x); INSERT INTO chats VALUES (1); PRAGMA user_version=99"); const c = new Cache(db); assert.deepEqual(await c.chats(), []); await c.put('a', '1'); assert.equal(await c.get('a'), '1'); await c.put('a', null); assert.equal(await c.get('a'), null); });
test('กลุ่มตามวันในเมนู', () => {
  const now = new Date(2026, 11, 25, 9).getTime(), H = 36e5, row = (id: number, ago: number, pinned = false): ChatRow => ({ id, title: '', folder_id: null, pinned, task: false, created_at: 0, updated_at: now - ago });
  assert.deepEqual(grouped([row(1, H), row(2, 12 * H), row(3, 60 * H), row(4, 24 * 20 * H), row(5, 24 * 90 * H), row(6, 24 * 90 * H, true)], now).map(g => [g.key, g.chats.map(c => c.id)]), [['pinned', [6]], ['today', [1]], ['yesterday', [2]], ['week', [3]], ['month', [4]], ['older', [5]]]);
});
