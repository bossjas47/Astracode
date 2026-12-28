// เครื่องมือ try_sql: ลอง SQL บนฐานข้อมูลจำลองก่อนถึงของจริง · สร้างตาราง ใส่ข้อมูลตัวอย่าง รันทีละคำสั่ง แล้วบอกคำสั่งที่พัง ช้า หรือจะลบข้อมูล
// ฐานข้อมูล = SQLite ใน Durable Object ที่สร้างใหม่ทุกครั้งและลบทิ้งทันที (ScratchDb ใน worker.js) · คำสั่งแบบ Postgres/MySQL แปลงให้เท่าที่ทำได้และบอกว่าแปลงอะไร
import { limited } from './core.js';
import { rehearse } from './trymigrate.js';

export const SQL_HOUR = 60; const MAX_STMT = 60, MAX_ROWS = 5000, SHOW = 8;

// ---------- แยกคำสั่ง ----------
/** SQL ยาว → คำสั่งทีละตัว · รู้จักข้อความ คอมเมนต์ $$…$$ และ BEGIN…END ของ trigger */
export function splitSql(t) {
  const out = []; let from = 0, i = 0, trig = false; t = String(t || '');
  while (i < t.length) {
    const c = t[i], two = t.slice(i, i + 2);
    if (two === '--' || (c === '#' && /(?:^|\n)\s*$/.test(t.slice(Math.max(0, i - 40), i)))) { const e = t.indexOf('\n', i); i = e < 0 ? t.length : e; }
    else if (two === '/*') { const e = t.indexOf('*/', i + 2); i = e < 0 ? t.length : e + 2; }
    else if (c === "'" || c === '"' || c === '`') { i++; while (i < t.length) { if (t[i] === c) { if (t[i + 1] === c) { i += 2; continue; } break; } i++; } i++; }
    else if (c === '$') { const m = /^\$(\w*)\$/.exec(t.slice(i, i + 40)); if (m) { const e = t.indexOf(m[0], i + m[0].length); i = e < 0 ? t.length : e + m[0].length; } else i++; }
    else if (c === ';') { const s = t.slice(from, i); trig = /^\s*(?:--[^\n]*\n\s*)*create\s+(?:temp(?:orary)?\s+)?trigger\b/i.test(s) && /\bbegin\b/i.test(s) && !/\bend\s*$/i.test(s); if (!trig) { out.push(s); from = i + 1; } i++; }
    else i++;
  }
  out.push(t.slice(from)); return out.map(s => s.trim()).filter(s => bare(s));
}
export const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*--[^\n]*$/gm, ' ').trim();
/** ปิดบังข้อความในเครื่องหมายคำพูดไว้ก่อนแก้ แล้วใส่คืน */
export function outside(s, f) { const keep = []; const t = s.replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\//g, x => { keep.push(x); return `\u0001${keep.length - 1}\u0001`; }); return f(t, n => keep[n]).replace(/\u0001(\d+)\u0001/g, (_, n) => keep[+n]); }

// ---------- Postgres / MySQL → SQLite ----------
export function toLite(list) {
  const did = new Set(), skipped = [], enums = new Map(), out = [];
  for (const s0 of list) { const m = /^create\s+type\s+["\w.]+\s+as\s+enum\s*\(([\s\S]*)\)\s*$/i.exec(bare(s0)); if (m) { enums.set(/type\s+["]?(?:\w+\.)?(\w+)/i.exec(s0)[1].toLowerCase(), m[1].trim()); did.add('ENUM types (checked as a list of allowed values)'); } }
  for (const s0 of list) {
    const b = bare(s0); if (/^create\s+type\b/i.test(b)) continue;
    if (/^(?:begin|commit|end|start\s+transaction|rollback|savepoint|release)\b[^;]{0,60}$/i.test(b)) continue;
    if (/^(?:set|use|show|grant|revoke|comment\s+on|create\s+(?:extension|schema|role|user|database|policy|(?:or\s+replace\s+)?function|sequence|publication)|alter\s+(?:default|role|sequence|publication|function)|do\s|lock|unlock|analyze|vacuum|delimiter)\b/i.test(b) || /^alter\s+table\s+\S+\s+(?:enable|force|disable)\s+row\s+level/i.test(b) || /^alter\s+table\s+(?:only\s+)?\S+\s+(?:add\s+constraint|owner|replica)/i.test(b)) { skipped.push(b.replace(/\s+/g, ' ').slice(0, 70)); continue; }
    let s = outside(s0, (t, keep) => {
      const r = (re, to, note) => { const n = t.replace(re, to); if (n !== t && note) did.add(note); t = n; };
      r(/\b(?:small|big)?serial(?:8|4|2)?\s+(?:not\s+null\s+)?primary\s+key\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT', 'SERIAL'); r(/\b(?:small|big)?serial(?:8|4|2)?\b/gi, 'INTEGER', 'SERIAL');
      r(/\b(?:small|big|integer|int)\w*(?:\s*\(\d+\))?(?:\s+unsigned)?(?:\s+not\s+null)?\s+generated\s+(?:always|by\s+default)\s+as\s+identity(?:\s*\([^)]*\))?\s+primary\s+key\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT', 'IDENTITY'); r(/\s+generated\s+(?:always|by\s+default)\s+as\s+identity(?:\s*\([^)]*\))?/gi, '', 'IDENTITY');
      r(/\b(?:tiny|small|medium|big)?int(?:eger)?(?:\s*\(\d+\))?(?:\s+unsigned)?((?:\s+not\s+null)?)\s+auto_increment\s+primary\s+key\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT', 'AUTO_INCREMENT');
      const own = /((?:^|[(,])\s*(`?\w+`?)\s+)(?:tiny|small|medium|big)?int(?:eger)?(?:\s*\(\d+\))?(?:\s+unsigned)?(?:\s+not\s+null)?\s+auto_increment/i.exec(t); if (own) { t = t.replace(own[0], own[1] + 'INTEGER PRIMARY KEY AUTOINCREMENT').replace(new RegExp(',\\s*primary\\s+key\\s*\\(\\s*`?' + own[2].replace(/`/g, '') + '`?\\s*\\)', 'i'), ''); did.add('AUTO_INCREMENT'); }
      if (/^\s*create\s+table/i.test(t)) { r(/\)\s*(?:engine|default\s+charset|charset|collate|auto_increment|comment|row_format|with|tablespace|partition\s+by)\b[^)]*$/i, ')', 'table options'); r(/,\s*(?:fulltext\s+|spatial\s+)?(?:key|index)\s+`?\w+`?\s*\([^)]*\)(?:\s*using\s+\w+)?/gi, '', 'indexes written inside CREATE TABLE (left out: create them separately to test them)'); r(/\bunique\s+key\s+`?\w+`?\s*\(/gi, 'UNIQUE ('); r(/\s+(?:character\s+set|collate)\s+["\w]+/gi, ''); r(/\s+on\s+update\s+current_timestamp(?:\(\d*\))?/gi, ''); r(/\s+comment\s+\u0001\d+\u0001/gi, ''); }
      r(/\benum\s*\(([^)]*)\)/gi, (_, l) => { did.add('ENUM columns (any text is accepted here)'); return `TEXT /* enum ${l.replace(/\u0001(\d+)\u0001/g, (_x, n) => keep(+n))} */`; });
      for (const [n, l] of enums) t = t.replace(new RegExp('(["`]?(\\w+)["`]?\\s+)(?:\\w+\\.)?"?' + n + '"?(?=[\\s,)])', 'gi'), (_, a, col) => `${a}TEXT CHECK (${col} IN (${l}))`);
      r(/\b(?:gen_random_uuid|uuid_generate_v4|uuid)\s*\(\s*\)/gi, '(lower(hex(randomblob(16))))', 'UUID functions'); r(/\bdefault\s+(?:\(\s*now\s*\(\s*\)\s*\)|now\s*\(\s*\))/gi, 'DEFAULT CURRENT_TIMESTAMP', 'NOW()'); r(/\bnow\s*\(\s*\)/gi, 'CURRENT_TIMESTAMP', 'NOW()'); r(/\bcurrent_timestamp\s*\(\d*\)/gi, 'CURRENT_TIMESTAMP');
      r(/((?:CURRENT_TIMESTAMP|CURRENT_DATE))\s*([-+])\s*interval\s+(?:\u0001(\d+)\u0001|(\d+)\s+(day|hour|minute|month|year|week)s?)/gi, (_, a, sign, q, n, u) => { let v = q != null ? keep(+q).slice(1, -1) : `${n} ${u}`; const w = /^(\d+)\s*weeks?$/i.exec(v); if (w) v = w[1] * 7 + ' days'; did.add('INTERVAL'); return `datetime('now','${sign}${v.replace(/\s+/g, ' ')}')`; });
      r(/::\s*(?:"?\w+"?\.)?(?:double precision|character varying|timestamp with(?:out)? time zone|\w+)(?:\s*\(\d+(?:,\s*\d+)?\))?(?:\[\])?/gi, '', '::type casts'); r(/\bilike\b/gi, 'LIKE', 'ILIKE'); r(/\btimestamp\s+with(?:out)?\s+time\s+zone\b|\btimestamptz(?:\(\d\))?/gi, 'TIMESTAMP'); r(/\bjsonb\b/gi, 'JSON'); r(/\bdouble\s+precision\b/gi, 'REAL'); r(/\b(text|integer|int|uuid|varchar)\s*\[\]/gi, 'TEXT', 'array columns');
      r(/\bcreate\s+(unique\s+)?index\s+concurrently\b/gi, (_, u) => `CREATE ${u || ''}INDEX`); if (/^\s*create\s+(?:unique\s+)?index/i.test(t)) r(/\s+using\s+(?:btree|hash|gin|gist|brin)\b/gi, '', 'index types (USING …)');
      r(/\btruncate(?:\s+table)?\s+(["`\w.]+)(?:\s+(?:cascade|restrict|restart\s+identity))*/gi, 'DELETE FROM $1', 'TRUNCATE'); r(/\bpublic\./gi, ''); r(/\s+for\s+(?:no\s+key\s+)?update(?:\s+(?:skip\s+locked|nowait))?\s*$/i, '', 'FOR UPDATE'); r(/\bdrop\s+table\s+([\s\S]*?)\s+cascade\s*$/i, 'DROP TABLE $1'); r(/\binsert\s+ignore\b/gi, 'INSERT OR IGNORE', 'INSERT IGNORE');
      if (/^\s*alter\s+table/i.test(t)) r(/\b(add\s+column)\s+if\s+not\s+exists\b/gi, '$1'); return t;
    });
    s = s.replace(/\$(\d+)\b/g, '?$1'); out.push({ s, was: s0 });
  }
  return { list: out, did: [...did], skipped };
}

// ---------- รันบนฐานข้อมูล · db.run(sql, params) → { rows, read, wrote } ----------
export const q = n => '"' + String(n).replace(/"/g, '""') + '"', num = n => Number(n).toLocaleString('en-US');
const FIRST = ['Somchai', 'Malee', 'Anan', 'Ploy', 'Nina', 'Ken', 'Dao', 'Art', 'Fah', 'Beam'], LAST = ['Jaidee', 'Suksan', 'Thongdee', 'Rattana', 'Wong', 'Srisuk', 'Chai', 'Boonmee'], THING = ['Coffee mug', 'Desk lamp', 'Notebook', 'Blue shirt', 'Phone case', 'Backpack', 'Wall clock', 'Green tea'];
export const tables = db => db.run("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND substr(name,1,4)<>'_cf_'").rows;
export function shapeOf(db, t) {
  const cols = db.run(`PRAGMA table_xinfo(${q(t.name)})`).rows.filter(c => !c.hidden), fks = db.run(`PRAGMA foreign_key_list(${q(t.name)})`).rows, uniq = new Set(), pk = cols.filter(c => c.pk);
  for (const x of db.run(`PRAGMA index_list(${q(t.name)})`).rows) if (x.unique) { const l = db.run(`PRAGMA index_info(${q(x.name)})`).rows; if (l.length === 1) uniq.add(l[0].name); }
  return { name: t.name, sql: t.sql || '', cols, fks, uniq, pk, auto: pk.length === 1 && /^integer$/i.test(pk[0].type) ? pk[0].name : '' };
}
/** ค่าตัวอย่างของหนึ่งช่อง ตามชนิด ชื่อ และเงื่อนไข CHECK */
function sample(c, i, sh) {
  const n = c.name.toLowerCase(), ty = String(c.type || '').toUpperCase(), one = sh.uniq.has(c.name) || c.pk === 1 && sh.pk.length === 1, esc = c.name.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&'), chk = new RegExp('["`\\[]?\\b' + esc + '\\b["`\\]]?\\s+IN\\s*\\(([^)]*)\\)', 'i').exec(sh.sql) || new RegExp('["`]?\\b' + esc + '\\b["`]?\\s+TEXT\\s*/\\* enum ([^*]*)\\*/', 'i').exec(sh.sql);
  if (chk) { const l = [...chk[1].matchAll(/'((?:[^']|'')*)'|(-?\d+(?:\.\d+)?)/g)].map(m => m[2] != null ? +m[2] : m[1].replace(/''/g, "'")); if (l.length) return l[i % l.length]; }
  const isNum = /INT|REAL|FLOA|DOUB|NUMERIC|DECIMAL|MONEY/.test(ty), when = 1767225600000 - i * 7.3 * 36e5;
  if (/BOOL/.test(ty) || /^TINYINT\(1\)$/.test(ty) || (/^(?:is|has|can)_|_(?:enabled|flag)$|^(?:active|done|deleted|published|enabled|archived|completed)$/.test(n) && (isNum || !ty))) return +(i % 3 !== 0);
  if (/DATE|TIME/.test(ty) || /(?:_at|_on|date|time)$/.test(n) && !/INT/.test(ty)) { const d = new Date(when).toISOString(); return ty === 'DATE' ? d.slice(0, 10) : d.slice(0, 19).replace('T', ' '); }
  if (isNum || (!ty && /count|qty|amount|price|total|age|_id$|^id$/.test(n))) {
    if (/(?:_at|_ms|time|date|expires)$/.test(n)) return Math.round(when); if (one) return i + 1; const range = new RegExp('\\b' + esc + '\\b["`]?\\s+BETWEEN\\s+(-?\\d+)\\s+AND\\s+(-?\\d+)', 'i').exec(sh.sql); if (range) return +range[1] + i % (range[2] - range[1] + 1);
    return /rating|stars|score/.test(n) ? 1 + i % 5 : /percent|pct/.test(n) ? i % 101 : /price|amount|total|cost|balance|sum/.test(n) ? (/INT/.test(ty) ? 100 + (i * 37) % 9900 : +(10 + (i * 13.37) % 990).toFixed(2)) : /qty|quantity|stock|count/.test(n) ? 1 + i % 20 : /year/.test(n) ? 2020 + i % 7 : /age$/.test(n) ? 18 + i % 50 : 1 + i % 100;
  }
  if (/JSON/.test(ty)) return '{}'; if (/BLOB|BYTEA/.test(ty)) return 'x' + i; const h = x => (Math.imul(x + 1, 2654435761) >>> 0).toString(16).padStart(8, '0'), k = one ? ` ${i + 1}` : '';
  if (/UUID/.test(ty) || /uuid|guid/.test(n)) return `${h(i)}-0000-4000-8000-${h(i + 9)}${h(i + 5).slice(0, 4)}`; if (/e?mail/.test(n)) return `user${i + 1}@example.com`; if (/phone|mobile|tel$/.test(n)) return '08' + String(10000000 + i); if (/url|link|image|avatar|photo/.test(n)) return `https://example.com/${n}/${i + 1}`; if (/slug|username|handle|login|code|sku|token|key|hash/.test(n) || (one && /^id$/.test(n))) return `${n}-${i + 1}`;
  if (/^(?:first|full|last)?_?name$|customer|author|user_?name/.test(n) && /user|customer|member|people|person|author|staff|employee|contact|student|patient/i.test(sh.name)) return `${FIRST[i % 10]} ${LAST[(i >> 1) % 8]}${k}`; if (/name|title|label|subject/.test(n)) return THING[i % 8] + k; if (/status|state/.test(n)) return ['new', 'paid', 'done'][i % 3]; if (/role/.test(n)) return i % 9 ? 'user' : 'admin'; if (/currency/.test(n)) return 'THB'; if (/country/.test(n)) return ['TH', 'JP', 'US'][i % 3]; if (/city|province/.test(n)) return ['Bangkok', 'Chiang Mai', 'Khon Kaen'][i % 3];
  const max = +/\((\d+)\)/.exec(ty)?.[1] || 80; return `${n} sample ${i + 1}`.slice(0, max);
}
/** ใส่ข้อมูลตัวอย่างในตารางที่ยังว่าง เรียงตามตารางแม่ก่อน → { ชื่อตาราง: จำนวนแถว } และเหตุผลที่ใส่ไม่ได้ */
export function fill(db, rows, full) {
  const shapes = tables(db).map(t => shapeOf(db, t)), by = new Map(shapes.map(s => [s.name.toLowerCase(), s])), done = new Set(), order = [], out = {}, bad = [];
  const visit = (s, path) => { if (done.has(s) || path.has(s)) return; path.add(s); for (const f of s.fks) { const p = by.get(f.table.toLowerCase()); if (p && p !== s) visit(p, path); } done.add(s); order.push(s); }; for (const s of shapes) visit(s, new Set());
  for (const s of order) {
    if (db.run(`SELECT 1 x FROM ${q(s.name)} LIMIT 1`).rows.length) { out[s.name] = db.run(`SELECT COUNT(*) n FROM ${q(s.name)}`).rows[0].n; continue; }
    const cols = s.cols.filter(c => c.name !== s.auto), parent = new Map(); let why = '', n = 0;
    for (const f of s.fks) { const p = by.get(f.table.toLowerCase()), to = f.to || p?.pk[0]?.name; if (!p || p === s || !to) { parent.set(f.from, []); continue; } parent.set(f.from, db.run(`SELECT ${q(to)} v FROM ${q(p.name)} LIMIT ${MAX_ROWS}`).rows.map(r => r.v)); }
    const keys = s.pk.length > 1 ? s.pk.map(c => c.name) : [], ins = `INSERT INTO ${q(s.name)} ${cols.length ? `(${cols.map(c => q(c.name)).join(',')}) VALUES (${cols.map(() => '?').join(',')})` : 'DEFAULT VALUES'}`;
    for (let i = 0; i < rows; i++) {
      const v = cols.map(c => { const p = parent.get(c.name); if (p) { if (!p.length) return null; const second = keys.indexOf(c.name) > 0; return p[(second ? i + Math.floor(i / p.length) : s.uniq.has(c.name) || keys.length ? i : (i * 7) % Math.max(1, Math.ceil(p.length * .8))) % p.length]; } if (!full && !c.notnull && !c.pk && i % 10 === 9 && !s.uniq.has(c.name)) return null; return sample(c, i, s); });
      try { db.run(ins, v); n++; } catch (e) { why = msg(e); if (i > 20 && !n) break; }
    }
    out[s.name] = n; if (!n && why) bad.push(`${s.name}: ${why}`);
  }
  return { rows: out, bad };
}
export const msg = e => String(e?.message || e).replace(/: SQLITE_\w+(?: \(extended: \w+\))?$|\s+at offset \d+(?=:|$)/g, '').slice(0, 300);
const counts = db => new Map(tables(db).map(t => [t.name, db.run(`SELECT COUNT(*) n FROM ${q(t.name)}`).rows[0].n]));
/** ค่าของ ? ที่ไม่ได้ให้มา: ใช้ค่าที่มีอยู่จริงในช่องนั้น */
function guess(db, s, given) {
  const l = outsideMarks(s); if (!l.length || given?.length >= l.length) return given || []; const cols = tables(db).flatMap(t => shapeOf(db, t).cols.map(c => [c.name.toLowerCase(), t.name, c])), ins = /insert\s+(?:or\s+\w+\s+)?into\s+["`]?(\w+)["`]?\s*\(([^)]*)\)\s*values/i.exec(s), names = ins ? ins[2].split(',').map(x => x.trim().replace(/["`]/g, '')) : [];
  return l.map((at, i) => { if (given?.[i] !== undefined) return given[i]; const before = s.slice(0, at), m = /["`]?(\w+)["`]?\s*(?:=|<>|!=|[<>]=?|\blike\b|\bin\s*\((?:[^()]*,)?)\s*$/i.exec(before), n = (m?.[1] || names[i] || '').toLowerCase(), hit = cols.find(c => c[0] === n && (!ins || m || c[1].toLowerCase() === ins[1].toLowerCase()));
    if (/\b(?:limit|offset)\s*$/i.test(before)) return /offset\s*$/i.test(before) ? 0 : 20; if (!hit) return 1; if (ins && !m) { const sh = shapeOf(db, tables(db).find(t => t.name === hit[1])), f = sh.fks.find(x => x.from.toLowerCase() === n); if (f) return db.run(`SELECT ${q(f.to || 'id')} v FROM ${q(f.table)} LIMIT 1`).rows[0]?.v ?? 1; return sample(hit[2], 90001 + i, sh); } return db.run(`SELECT ${q(hit[2].name)} v FROM ${q(hit[1])} WHERE ${q(hit[2].name)} IS NOT NULL LIMIT 1 OFFSET 3`).rows[0]?.v ?? 1; });
}
const outsideMarks = s => { const t = s.replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\//g, x => ' '.repeat(x.length)); return [...t.matchAll(/\?\d*/g)].map(m => m.index); };
/** ดัชนีที่น่าจะช่วยคำสั่งที่อ่านทั้งตาราง: ลองสร้างจริง รันซ้ำ เทียบจำนวนแถวที่อ่าน แล้วลบออก */
function indexFor(db, s, p, table, read) {
  const alias = new RegExp('["`]?\\b' + table + '\\b["`]?(?:\\s+(?:as\\s+)?["`]?(\\w+)["`]?)?', 'i').exec(s)?.[1], names = new Set([table.toLowerCase(), ...(alias && !/^(?:where|join|left|inner|on|order|group|limit|set|using)$/i.test(alias) ? [alias.toLowerCase()] : [])]), sh = shapeOf(db, tables(db).find(t => t.name.toLowerCase() === table.toLowerCase()) || { name: table }), has = n => sh.cols.find(c => c.name.toLowerCase() === n.toLowerCase())?.name;
  const tail = s.slice(Math.max(0, s.search(/\b(?:where|on)\b/i))), eq = [], range = [], sort = []; if (/\b(?:where|on)\b/i.test(s)) for (const m of tail.matchAll(/(?:["`]?(\w+)["`]?\.)?["`]?(\w+)["`]?\s*(=|<=?|>=?|\bin\b|\bbetween\b|\bis\b)/gi)) { const c = has(m[2]); if (c && (!m[1] || names.has(m[1].toLowerCase()))) (/^(?:=|in|is)$/i.test(m[3]) ? eq : range).push(c); }
  for (const m of tail.matchAll(/=\s*(?:["`]?(\w+)["`]?\.)["`]?(\w+)["`]?/g)) if (names.has(m[1].toLowerCase()) && has(m[2])) eq.push(has(m[2])); const o = /\border\s+by\s+([^)]*?)(?:\blimit\b|$)/i.exec(s); if (o) for (const x of o[1].split(',')) { const m = /(?:["`]?(\w+)["`]?\.)?["`]?(\w+)["`]?/.exec(x); if (m && has(m[2]) && (!m[1] || names.has(m[1].toLowerCase()))) sort.push(has(m[2])); }
  const cols = [...new Set([...eq, ...(range.length ? range.slice(0, 1) : sort)])].slice(0, 3); if (!cols.length) return null; const name = 'idx_' + table + '_' + cols.join('_'); try { db.run(`CREATE INDEX ${q(name)} ON ${q(table)}(${cols.map(q).join(',')})`); } catch { return null; }
  try { const used = db.run('EXPLAIN QUERY PLAN ' + s, p).rows.some(r => String(r.detail).includes(name)); if (!used) return null; const r = /^\s*(?:select|with)\b/i.test(s) ? db.run(s, p) : null; return { sql: `CREATE INDEX ${name} ON ${table}(${cols.join(', ')});`, from: read, to: r ? r.read : null }; } catch { return null; } finally { db.run(`DROP INDEX IF EXISTS ${q(name)}`); }
}
const cell = v => v === null ? 'NULL' : typeof v === 'object' ? '(binary)' : String(v).replace(/\s+/g, ' ').slice(0, 40);
const grid = rows => { const h = Object.keys(rows[0]).slice(0, 12); return [h.join(' | '), ...rows.slice(0, SHOW).map(r => h.map(k => cell(r[k])).join(' | '))].join('\n') + (rows.length > SHOW ? `\n… ${num(rows.length - SHOW)} more` : ''); };

/** ทำทั้งหมดบนฐานข้อมูลเปล่าหนึ่งก้อน → { text, bad, warn, slow, n } */
export function lab(db, { schema, sql, rows, params }) {
  const S = toLite(splitSql(schema)), Q = toLite(splitSql(sql)), setup = []; for (const x of S.list) try { db.run(x.s); } catch (e) { setup.push(`${bare(x.was).replace(/\s+/g, ' ').slice(0, 110)}\n  ${msg(e)}`); }
  if (setup.length && !tables(db).length) return { fail: `Error: the schema itself does not run:\n${setup.slice(0, 6).join('\n')}` };
  const seeded = tables(db).length ? fill(db, rows) : { rows: {}, bad: [] }, out = []; let bad = 0, warn = 0, slow = 0, n = 0, topped = false;
  for (const x of Q.list.slice(0, MAX_STMT)) {
    n++; const b = bare(x.s), kind = /^(\w+)/.exec(b)?.[1].toLowerCase() || '', w = [], ex = []; let r = null, err = '', p = [];
    if (!topped && !Object.keys(seeded.rows).length && !/^(?:create|alter|pragma)$/.test(kind)) { topped = true; const f = fill(db, rows); Object.assign(seeded.rows, f.rows); seeded.bad.push(...f.bad); } // ตารางถูกสร้างในคำสั่งที่ให้มาเอง
    try { p = guess(db, x.s, params); } catch { p = params || []; } const change = /^(?:insert|update|delete|replace|drop|alter|create)$/.test(kind) || (kind === 'with' && /\b(?:insert|update|delete)\b/i.test(b)), was = change ? counts(db) : null; let plan = [];
    if (/^(?:select|update|delete|with|insert|replace)$/.test(kind)) try { plan = db.run('EXPLAIN QUERY PLAN ' + x.s, p).rows.map(y => String(y.detail)); } catch { /* บอกจาก error ตอนรัน */ }
    try { r = db.run(x.s, p); } catch (e) { err = msg(e); }
    const target = /^(?:update|delete\s+from|truncate(?:\s+table)?|drop\s+table(?:\s+if\s+exists)?|alter\s+table(?:\s+if\s+exists)?)\s+["`]?(?:\w+\.)?(\w+)/i.exec(bare(x.was))?.[1], had = target && was ? [...was].find(([k]) => k.toLowerCase() === target.toLowerCase())?.[1] : null;
    if (!err && change) {
      const now = counts(db), hit = /^(?:insert|update|delete|replace|with)$/.test(kind) ? db.run('SELECT changes() n').rows[0].n : 0; if (hit || /^(?:update|delete|insert)$/.test(kind)) ex.push(`${num(hit)} row${hit === 1 ? '' : 's'} ${kind === 'insert' || kind === 'replace' ? 'added' : kind === 'delete' ? 'deleted' : 'changed'}${had != null && kind !== 'insert' ? ` of ${num(had)}` : ''}`);
      if (/^(?:truncate|drop\s+table)\b/i.test(bare(x.was))) w.push(`DELETES DATA: the whole table ${target}${had != null ? ` (${num(had)} rows)` : ''} is gone after this. Take a backup first`); else if (/^(?:update|delete)$/.test(kind) && !/\bwhere\b/i.test(b)) w.push(`NO WHERE: this ${kind === 'delete' ? 'deletes' : 'changes'} every row of ${target}`); else if (/^(?:update|delete)$/.test(kind) && had > 5 && hit === had) w.push(`the WHERE matches every row of ${target} here`);
      if (kind === 'alter' && /\bdrop\s+(?:column\s+)?/i.test(b) && !/\bdrop\s+(?:default|not\s+null|constraint)/i.test(b)) w.push('DELETES DATA: the values in the dropped column cannot be brought back');
      const lost = [...was].filter(([k, v]) => k.toLowerCase() !== target?.toLowerCase() && (now.get(k) ?? 0) < v && !(kind === 'drop' && !now.has(k))); if (lost.length) w.push(`also deletes through ON DELETE CASCADE: ${lost.map(([k, v]) => `${num(v - now.get(k))} rows of ${k}`).join(', ')}`);
    }
    const scans = plan.map(d => /^SCAN (?:TABLE )?(\w+)(?! USING (?:COVERING )?INDEX)/.exec(d)?.[1]).filter(Boolean); let tip = '';
    if (!err && scans.length && r) for (const t0 of scans.slice(0, 3)) { const t = tables(db).find(y => y.name.toLowerCase() === t0.toLowerCase())?.name || new RegExp('\\b(\\w+)["`]?\\s+(?:as\\s+)?["`]?' + t0 + '\\b', 'i').exec(x.s)?.[1], sh = t && tables(db).some(y => y.name.toLowerCase() === t.toLowerCase()); if (!sh || !/\b(?:where|on|order\s+by)\b/i.test(b) || (kind === 'insert')) continue; const i = kind === 'delete' ? null : indexFor(db, x.s, p, t, r.read); if (i && (i.to == null || i.to < i.from * .7)) { slow++; tip = `SLOW ON A BIG TABLE: reads all of ${t}. ${i.sql}${i.to != null ? ` With it: ${num(i.to)} rows read, now ${num(i.from)}` : ''}`; break; } if (kind === 'delete' && target && t.toLowerCase() !== target.toLowerCase()) { const f = shapeOf(db, tables(db).find(y => y.name === t)).fks.find(y => y.table.toLowerCase() === target.toLowerCase()); if (f) { slow++; tip = `SLOW ON A BIG TABLE: ${t}.${f.from} has no index, so every deleted row reads all of ${t}. CREATE INDEX idx_${t}_${f.from} ON ${t}(${f.from});`; break; } } if (kind === 'delete' || kind === 'update') { slow++; tip = `reads all of ${t} to find the rows`; break; } if (/\blike\s+(?:\u0001|'%)/i.test(b)) { slow++; tip = `SLOW ON A BIG TABLE: LIKE '%…' reads all of ${t}; an index does not help, use full text search`; break; } }
    if (!err && kind === 'select' && r.rows.length >= rows && !/\blimit\b/i.test(b) && !/\b(?:count|sum|avg|min|max)\s*\(/i.test(b)) w.push('no LIMIT: on real data this returns everything'); if (/\bnot\s+in\s*\(\s*select\b/i.test(b)) w.push('NOT IN (SELECT …) returns nothing when the inner list has a NULL; NOT EXISTS is safer');
    if (err) { bad++; if (/NOT NULL column with default value NULL/i.test(err)) err += '. The table has rows already: add a DEFAULT, or add the column as NULL, fill it, then set NOT NULL'; } if (w.length) warn++;
    out.push([`${n}. ${bare(x.was).replace(/\s+/g, ' ').slice(0, 160)}`, err ? `   FAILED: ${err}` : `   ok${r.rows.length ? `, ${num(r.rows.length)} row${r.rows.length > 1 ? 's' : ''}` : ''}${ex.length ? ', ' + ex.join(', ') : ''}${r.read > 0 && /^(?:select|with|update|delete)$/.test(kind) ? `, read ${num(r.read)} rows` : ''}`, ...w.map(y => '   WARNING: ' + y), tip && '   ' + tip, p.length && !params?.length && `   (values used for ?: ${p.map(cell).join(', ')})`, r?.rows.length && n <= 12 && grid(r.rows).replace(/^/gm, '   ')].filter(Boolean).join('\n'));
  }
  const over = Q.list.length - MAX_STMT, tr = [...new Set([...S.did, ...Q.did])], sk = [...S.skipped, ...Q.skipped];
  return { bad, warn, slow, n, text: [`Tried on a throwaway SQLite database (deleted already). ${Object.keys(seeded.rows).length ? `Made-up rows: ${Object.entries(seeded.rows).map(([k, v]) => `${k} ${num(v)}`).join(', ')}.` : ''} ${n} statement${n === 1 ? '' : 's'}: ${n - bad} ran, ${bad} failed${warn ? `, ${warn} with a warning` : ''}${slow ? `, ${slow} slow on big tables` : ''}.`, out.join('\n'), over > 0 && `(${over} more statements were not run: at most ${MAX_STMT} a call.)`, setup.length && `Schema statements that did not run:\n${setup.slice(0, 6).join('\n')}`, seeded.bad.length && `No sample rows could be made for:\n${seeded.bad.slice(0, 5).join('\n')}`, tr.length && `Translated for this try: ${tr.join('; ')}. Your real database can behave differently there.`, sk.length && `Not tried (the test database has no such thing): ${sk.slice(0, 8).join(' · ')}`].filter(Boolean).join('\n\n') };
}

/** ฐานข้อมูลใช้ครั้งเดียว */
export class ScratchDb {
  constructor(state) { this.ctx = state; }
  async alarm() { await this.ctx.storage.deleteAll(); }
  async fetch(req) {
    if (req.method === 'DELETE') { await this.ctx.storage.deleteAll(); return new Response('ok'); }
    const o = await req.json(), sql = this.ctx.storage.sql, db = { run: (s, p = []) => { const c = sql.exec(s, ...p), rows = []; for (const r of c) { rows.push(r); if (rows.length >= 20000) break; } return { rows, read: c.rowsRead, wrote: c.rowsWritten }; } };
    if (o.keep) { // เปิดค้างไว้ให้ try_api: คนเรียกสั่งลบเมื่อจบ ลืมลบ = ลบเองใน 3 นาที
      await this.ctx.storage.setAlarm(Date.now() + 180e3); const bad = []; for (const x of toLite(splitSql(o.schema)).list) try { db.run(x.s); } catch (e) { bad.push(msg(e)); } if (o.rows > 0 && tables(db).length) fill(db, o.rows); return Response.json({ bad });
    }
    if (o.q != null) { try { const l = toLite(splitSql(o.q)).list; let r = { rows: [] }; for (const x of l) r = db.run(x.s, l.length === 1 ? o.p || [] : []); return Response.json({ rows: r.rows, changes: db.run('SELECT changes() n').rows[0].n, last: db.run('SELECT last_insert_rowid() n').rows[0].n }); } catch (e) { return Response.json({ error: msg(e) }); } }
    try { return Response.json(o.migrate ? rehearse(db, o) : lab(db, o)); } catch (e) { return Response.json({ fail: 'Error: ' + msg(e) }); } finally { await this.ctx.storage.deleteAll().catch(() => {}); }
  }
}
/** ไฟล์ SQL ที่สร้างตารางในโปรเจกต์: schema ก่อน ไม่มีก็ migrations เรียงตามชื่อ */
export function schemaIn(files) {
  const l = [...files || []].filter(([p, t]) => /\.sql$/i.test(p) && /\bcreate\s+table\b/i.test(t)), one = l.filter(([p]) => /(?:^|\/)(?:schema|init|tables|structure|database|db)[\w.-]*\.sql$/i.test(p)), mig = l.filter(([p]) => /migrat/i.test(p)).sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })), use = one.length ? one.slice(0, 3) : mig.length ? mig : l.slice(0, 3); return { sql: use.map(x => x[1]).join(';\n'), from: use.map(x => x[0]) };
}
export async function trySql(a, { env, who, files }) {
  const no = result => ({ ok: false, result, label: 'try SQL' }), own = String(a.schema || '').trim(), found = own ? { sql: own, from: [] } : schemaIn(files), sql = String(a.sql || '').trim();
  if (!env.SCRATCH) return no('Error: the test database is not available now.'); if (!sql && !found.sql) return no('Error: give sql (the statements to try) and schema (the CREATE TABLE statements they need).');
  if (sql.length > 80000 || found.sql.length > 300000) return no('Error: too long. Send only the tables and statements this is about.'); if (/\bcreate\s+table\b/i.test(sql) === false && !found.sql) return no('Error: the tables are missing. Put the CREATE TABLE statements in schema.');
  if (who && await limited(env, 'sql:' + who, SQL_HOUR, 3600e3)) return no(`Error: limit reached (${SQL_HOUR} tries an hour).`);
  const p = (Array.isArray(a.params) ? a.params : []).slice(0, 100).map(v => (v === null || typeof v === 'number' || typeof v === 'string' ? v : typeof v === 'boolean' ? +v : JSON.stringify(v))), rows = Math.min(MAX_ROWS, Math.max(1, Math.floor(+a.rows) || 200));
  let r; try { r = await (await env.SCRATCH.get(env.SCRATCH.newUniqueId()).fetch('https://scratch/', { method: 'POST', body: JSON.stringify({ schema: found.sql, sql: sql || 'SELECT 1', rows, params: p.length ? p : null }) })).json(); } catch (e) { return no(`Error: it was stopped: ${/cpu|limit|reset|exceeded/i.test(String(e?.message)) ? 'the statements take too long even on small sample data (an endless recursion or a join without a condition?)' : String(e?.message || e).slice(0, 200)}`); }
  if (r.fail) return no(r.fail); return { ok: true, result: (found.from.length ? `Tables from ${found.from.slice(0, 6).join(', ')}. ` : '') + r.text, label: `try SQL: ${r.n - r.bad} of ${r.n} ran`, q: '', n: r.bad + r.warn + r.slow, step: { of: r.n } };
}
