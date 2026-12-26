// try_sql: ลอง SQL บนฐานข้อมูลใช้ครั้งเดียว (ในเทสต์ใช้ node:sqlite แทน Durable Object)
import './helpers.mjs';
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite';
const { lab, splitSql, toLite, schemaIn, trySql } = await import('../src/trysql.js');
const fresh = () => { const d = new DatabaseSync(':memory:'); d.exec('PRAGMA foreign_keys=ON'); return { run: (s, p = []) => { const st = d.prepare(s), rows = /^\s*(?:select|pragma|explain|with)|\breturning\b/i.test(s) ? st.all(...p) : (st.run(...p), []); return { rows, read: 0, wrote: 0 }; } }; };
const go = (schema, sql, o = {}) => lab(fresh(), { schema, sql, rows: 50, params: null, ...o });
const SHOP = 'CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT, role TEXT CHECK (role IN (\'user\',\'admin\')));\nCREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, total REAL NOT NULL, status TEXT, created_at TIMESTAMP);';

test('statements are split outside of strings, comments and trigger bodies', () => {
  assert.deepEqual(splitSql("INSERT INTO a VALUES ('x;y'); -- no; \nSELECT 1;;"), ["INSERT INTO a VALUES ('x;y')", '-- no; \nSELECT 1']); assert.equal(splitSql('CREATE TRIGGER t AFTER INSERT ON a BEGIN UPDATE a SET n=1; DELETE FROM b; END; SELECT 2').length, 2); assert.equal(splitSql('CREATE FUNCTION f() AS $$ a; b; $$; SELECT 1').length, 2);
});
test('sample rows follow the types, the links between tables and the allowed values', () => {
  const r = go(SHOP, "SELECT COUNT(*) n FROM users WHERE role NOT IN ('user','admin'); SELECT o.total, u.email FROM orders o JOIN users u ON u.id=o.user_id LIMIT 3"); assert.equal(r.bad, 0); assert.match(r.text, /users 50, orders 50/); assert.match(r.text, /user\d+@example\.com/);
});
test('it names what fails, what deletes data and what is slow', () => {
  const r = go(SHOP, 'ALTER TABLE users ADD COLUMN phone TEXT NOT NULL; DELETE FROM users WHERE id < 11; UPDATE orders SET status=\'x\'; DROP TABLE orders; SELECT nope FROM users');
  assert.equal(r.bad, 2); assert.match(r.text, /1\. ALTER[^]*FAILED:[^]*add a DEFAULT/); assert.match(r.text, /10 rows deleted of 50[^]*ON DELETE CASCADE: \d+ rows of orders/); assert.match(r.text, /NO WHERE: this changes every row of orders/); assert.match(r.text, /DELETES DATA: the whole table orders/); assert.match(r.text, /FAILED: no such column: nope/);
  const s = go(SHOP, "SELECT * FROM orders WHERE user_id = ? AND status = 'paid' ORDER BY created_at DESC LIMIT 5"); assert.equal(s.slow, 0, 'node:sqlite does not count rows, so no gain is claimed'); assert.match(s.text, /values used for \?: \d+/);
});
test('Postgres and MySQL are translated, and what cannot be tried is named', () => {
  const pg = go(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"; CREATE TYPE mood AS ENUM ('sad','ok'); CREATE TABLE public.people (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), feels mood NOT NULL, tags TEXT[], meta JSONB DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now()); CREATE TABLE posts (id BIGSERIAL PRIMARY KEY, person UUID REFERENCES people(id), body VARCHAR(20)); ALTER TABLE people ENABLE ROW LEVEL SECURITY; CREATE INDEX CONCURRENTLY i ON posts USING btree (person);`, "SELECT id::text FROM people WHERE feels ILIKE 'OK' AND created_at > now() - interval '7 days'; INSERT INTO posts(person, body) VALUES ($1, $2) RETURNING id");
  assert.equal(pg.bad, 0, pg.text); assert.match(pg.text, /people 50, posts 50/); assert.match(pg.text, /Translated for this try:[^\n]*SERIAL/); assert.match(pg.text, /Not tried[^\n]*CREATE EXTENSION[^\n]*ROW LEVEL/);
  const my = go("CREATE TABLE `items` (`id` int unsigned NOT NULL AUTO_INCREMENT, `name` varchar(50) COLLATE utf8mb4_bin NOT NULL COMMENT 'the name', `kind` enum('a','b') DEFAULT 'a', PRIMARY KEY (`id`), KEY `k` (`name`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;", 'SELECT kind, COUNT(*) FROM items GROUP BY kind; TRUNCATE TABLE items'); assert.equal(my.bad, 0, my.text); assert.match(my.text, /DELETES DATA: the whole table items \(50 rows\)/); assert.match(my.text, /\n\s+a \| 2\d/);
  assert.equal(toLite(['BEGIN', 'COMMIT', "SELECT 'a::b now()'"]).list[0].s, "SELECT 'a::b now()'");
});
test('the tables come from the files of the project when they are not given', async () => {
  const files = new Map([['db/migrations/0002_b.sql', 'CREATE TABLE b(id INTEGER)'], ['db/migrations/0001_a.sql', 'CREATE TABLE a(id INTEGER)'], ['seed.sql', 'INSERT INTO a VALUES (1)']]); assert.deepEqual(schemaIn(files).from, ['db/migrations/0001_a.sql', 'db/migrations/0002_b.sql']);
  const env = { SCRATCH: { newUniqueId: () => 1, get: () => ({ fetch: async (_, r) => Response.json(lab(fresh(), JSON.parse(r.body))) }) } }, r = await trySql({ sql: 'SELECT COUNT(*) FROM a' }, { env, files }); assert.ok(r.ok); assert.match(r.result, /^Tables from db\/migrations\/0001_a\.sql/); assert.match((await trySql({ sql: 'SELECT 1 FROM a' }, { env })).result, /the tables are missing/); assert.equal((await trySql({ sql: 'x' }, { env: {} })).ok, false);
});
