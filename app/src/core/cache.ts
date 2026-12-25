import type { Message, Shelf } from './chat.ts';
import type { ChatRow } from './chats.ts';

/** SQLite ของเครื่อง (expo-sqlite) หรือของ Node ในเทสต์ */
export type Db = { exec(sql: string): Promise<unknown>; run(sql: string, args: (string | number | null)[]): Promise<unknown>; all<T>(sql: string, args?: (string | number | null)[]): Promise<T[]> };

const KEEP_CHATS = 200; // แชตที่เปิดอ่านออฟไลน์ได้ เก็บเฉพาะที่เปิดล่าสุด

/** แชตที่เคยเปิด เก็บแยกไฟล์ตามผู้ใช้ และล้างเมื่อออกจากระบบ · ทุกอย่างในนี้โหลดใหม่จากเซิร์ฟเวอร์ได้ จึงลบทิ้งแล้วสร้างใหม่เมื่อเปลี่ยนโครง (VER) */
export class Cache implements Shelf {
  static VER = 1;
  private db: Db;
  private ready: Promise<void> | null = null;
  constructor(db: Db) { this.db = db; }
  private init(): Promise<void> {
    return this.ready ??= (async () => {
      const [v] = await this.db.all<{ user_version: number }>('PRAGMA user_version');
      if (v?.user_version !== Cache.VER) await this.db.exec('DROP TABLE IF EXISTS chats; DROP TABLE IF EXISTS bodies; DROP TABLE IF EXISTS kv;');
      await this.db.exec(`CREATE TABLE IF NOT EXISTS chats (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, json TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS bodies (id INTEGER PRIMARY KEY, opened INTEGER NOT NULL, title TEXT NOT NULL, older INTEGER NOT NULL, json TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
        PRAGMA user_version = ${Cache.VER};`);
    })();
  }

  async chats(): Promise<ChatRow[]> { await this.init(); return (await this.db.all<{ json: string }>('SELECT json FROM chats ORDER BY at DESC')).map(r => JSON.parse(r.json) as ChatRow); }
  async putChats(rows: ChatRow[], drop: number[] = []): Promise<void> {
    await this.init();
    for (const c of rows) await this.db.run('INSERT INTO chats (id,at,json) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET at=excluded.at, json=excluded.json', [c.id, c.updated_at, JSON.stringify(c)]);
    for (const id of drop) { await this.db.run('DELETE FROM chats WHERE id=?', [id]); await this.db.run('DELETE FROM bodies WHERE id=?', [id]); }
  }
  async clearChats(): Promise<void> { await this.init(); await this.db.run('DELETE FROM chats', []); }

  async readChat(id: number): Promise<{ title: string; messages: Message[]; older: boolean } | null> {
    await this.init();
    const [r] = await this.db.all<{ title: string; older: number; json: string }>('SELECT title,older,json FROM bodies WHERE id=?', [id]);
    if (!r) return null;
    await this.db.run('UPDATE bodies SET opened=? WHERE id=?', [Date.now(), id]);
    return { title: r.title, older: !!r.older, messages: JSON.parse(r.json) as Message[] };
  }
  async saveChat(id: number, title: string, messages: Message[], older: boolean): Promise<void> {
    await this.init();
    const last = messages.slice(-60).map(({ pictures: _pictures, streaming: _streaming, start: _start, ...m }) => m); // รูปในเครื่องใหญ่มาก เซิร์ฟเวอร์เก็บไว้แล้ว
    await this.db.run('INSERT INTO bodies (id,opened,title,older,json) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET opened=excluded.opened, title=excluded.title, older=excluded.older, json=excluded.json', [id, Date.now(), title, older || messages.length > 60 ? 1 : 0, JSON.stringify(last)]);
    await this.db.run('DELETE FROM bodies WHERE id NOT IN (SELECT id FROM bodies ORDER BY opened DESC LIMIT ?)', [KEEP_CHATS]);
  }
  /** แชตที่อ่านได้ตอนไม่มีเน็ต */
  async readable(): Promise<Set<number>> { await this.init(); return new Set((await this.db.all<{ id: number }>('SELECT id FROM bodies')).map(r => r.id)); }

  async get(k: string): Promise<string | null> { await this.init(); return (await this.db.all<{ v: string }>('SELECT v FROM kv WHERE k=?', [k]))[0]?.v ?? null; }
  async put(k: string, v: string | null): Promise<void> { await this.init(); if (v == null || v === '') await this.db.run('DELETE FROM kv WHERE k=?', [k]); else await this.db.run('INSERT INTO kv (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', [k, v]); }
}
