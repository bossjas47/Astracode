// งานของคุณในแอป: แถวจาก Worker ตัวจริง คำบนจอตรงกับเว็บ และเรื่องที่เปิดแล้วไม่เด้งกลับ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { customer } from './customer.ts';
import { stateOf, where, Work, type Job } from '../src/core/work.ts';

test('งานที่กำลังทำ เสร็จ และรอคุณ ขึ้นในเมนูของแอป · เปิดแล้วหายจากทุกเครื่อง จบรอบใหม่ขึ้นอีก', async () => {
  const c = await customer(), w = new Work(async <T>(path: string, o?: { method?: string; body?: unknown }) => { const r = await c.api<T>(path, o?.body as object | undefined, o?.method); return r.data; }), now = Date.now();
  await w.refresh(); assert.deepEqual(w.snapshot(), []);
  const chat = (title: string) => Number(c.db.prepare('INSERT INTO chats (user_id,title,created_at,updated_at) VALUES (?,?,?,?)').run(c.u.id, title, now, now).lastInsertRowid);
  const put = (id: number, st: string, at: number) => c.db.prepare('INSERT OR REPLACE INTO work_state (user_id,k,st,at) VALUES (?,?,?,?)').run(c.u.id, 'c' + id, st, at), a = chat('กำลังตอบ'), b = chat('ตอบเสร็จแล้ว'), d = chat('ตอบไม่สำเร็จ');
  put(a, 'run', now - 1000); put(b, 'done', now - 5000); put(d, 'fail', now - 9000); await w.refresh();
  assert.deepEqual(w.snapshot().map(j => [j.title, j.st, j.chat_id]), [['ตอบเสร็จแล้ว', 'done', b], ['ตอบไม่สำเร็จ', 'fail', d], ['กำลังตอบ', 'run', a]]);
  w.seen(w.snapshot()); assert.deepEqual(w.snapshot().map(j => j.st), ['run'], 'เรื่องที่กำลังทำไม่หาย'); await new Promise(r => setTimeout(r, 60)); await w.refresh(); assert.deepEqual(w.snapshot().map(j => j.st), ['run']);
  assert.equal((c.db.prepare("SELECT COUNT(*) n FROM work_state WHERE st<>'run'").get() as { n: number }).n, 0, 'เซิร์ฟเวอร์รู้แล้ว เครื่องอื่นก็ไม่เห็น');
  put(b, 'done', now + 1000); await w.refresh(); assert.deepEqual(w.snapshot().map(j => j.title), ['ตอบเสร็จแล้ว', 'กำลังตอบ'], 'แชตเดิมจบรอบใหม่');
});
test('คำตอบที่ถามไว้ก่อนกดเอาออก ไม่พาเรื่องนั้นกลับมา', async () => {
  const row: Job = { k: 'c1', src: 'chat', st: 'done', at: 5, title: 'x', url: '/chat?id=1', chat_id: 1 }; let let_go = () => {}; let slow = false;
  const w = new Work(async <T>(p: string) => { if (p === '/api/work' && slow) await new Promise<void>(r => { let_go = r; }); return { items: [row] } as T; });
  await w.refresh(); assert.equal(w.snapshot().length, 1); slow = true; const late = w.refresh(); await new Promise(r => setTimeout(r, 5)); w.seen([row]); assert.equal(w.snapshot().length, 0); let_go(); await late; assert.equal(w.snapshot().length, 0);
});
test('คำของสถานะและเหตุที่รอตรงกับเว็บทั้งสองภาษา', () => {
  const src = readFileSync(new URL('../../astracode/public/work.js', import.meta.url), 'utf8'), word = /const word = (\{.*\});/.exec(src)![1]!, what = /const what = (n => \{.*\});?\n/.exec(src)![1]!.replace(/;$/, '');
  for (const [i, lang] of (['th', 'en'] as const).entries()) {
    const web = new Function('L4', `return { word: ${word}, what: ${what} }`)((...x: string[]) => x[i]) as { word: Record<string, () => string>; what: (n?: string) => string };
    for (const st of ['ask', 'run', 'done', 'fail'] as const) assert.equal(stateOf({ st } as Job, lang === 'th'), web.word[st]!());
    for (const note of [undefined, 'ok:Google Calendar', 'pc', 'plan', 'cap', 'bg:2']) assert.equal(where({ src: 'chat', note } as Job, lang), web.what(note), String(note));
    assert.equal(where({ src: 'dex', project: 'Lead', note: 'plan' } as Job, lang), web.what('plan') + ' · Lead');
  }
});
