// AI ทดสอบโปรแกรมที่ตัวเองเพิ่งเขียนในแชต ก่อนลูกค้าเอาไปรัน: เขียนชุดทดสอบสั้น ๆ → รันจริงบนเครื่องคลาวด์ของลูกค้าคนนั้น → ข้อที่ไม่ผ่านแก้ในคำตอบเดิม (เห็นโค้ดฉบับเดียว คือฉบับที่แก้แล้ว)
// ทำไม่ได้ (เครื่องไม่พร้อม · โค้ดต้องมีหน้าจอหรือบริการของคนอื่น) = คืน null แล้วแชตใช้การอ่านทวนแบบเดิม · ข้อความระหว่างทดสอบไม่ขึ้นจอและไม่เก็บในบทสนทนา
import { applyEdits, isEditBody, syntaxWarning } from './edits.js';

const PYL = /^(?:python3?|py)$/i, JSL = /^(?:js|javascript|mjs|cjs|node|ts|typescript)$/i, FENCE = /```([\w+#-]*)([^\n]*)\n([\s\S]*?)\n?```/g;
const SQL = /^sql$/i, MIN_LINES = 12, MAX_LINES = 1500, MAX_CHARS = 120e3, FIXES = 4;
// ต้องมีหน้าจอ อุปกรณ์ หรือบริการข้างนอก: รันในเครื่องเปล่าแล้วได้แต่ error ที่ไม่ใช่บั๊กของโค้ด
const OUTSIDE = /\b(?:tkinter|pygame|turtle|PyQt\d|PySide\d|kivy|customtkinter|flet|streamlit|gradio|discord|telebot|telegram|linebot|selenium|playwright|puppeteer|pyautogui|pynput|serial\.Serial|RPi\.GPIO|machine\.Pin|electron)\b|\b(?:SpreadsheetApp|GmailApp|DriveApp|DocumentApp|UrlFetchApp|CalendarApp)\b|from\s+['"](?:react|vue|svelte|next|@angular)\b|cv2\.(?:imshow|VideoCapture)/;
const SCREEN = /\b(?:document|window|localStorage|navigator)\.\w/, SERVER = /\bcreateServer\s*\(|\bexpress\s*\(|\bfastify\s*\(|\bnew\s+(?:Hono|Koa|Elysia)\b|\bBun\.serve\b|\bDeno\.serve\b|\bFlask\s*\(|\bFastAPI\s*\(|\bhttp\.server\b|\bHTTPServer\b/; // โค้ดของหน้าเว็บรันในเครื่องเปล่าไม่ได้ · เซิร์ฟเวอร์ที่ส่งหน้าเว็บมีโค้ดของหน้านั้นอยู่ในข้อความ แต่ตัวมันรันได้
const NODE = /^(?:node:.*|assert|async_hooks|buffer|child_process|cluster|console|constants|crypto|dgram|dns|events|fs|http|http2|https|module|net|os|path|perf_hooks|process|punycode|querystring|readline|repl|stream|string_decoder|timers|tls|tty|url|util|v8|vm|worker_threads|zlib)(?:\/\w+)?$/;
const ESM = /^\s*(?:import\s*[\w*{"']|export\s+(?:default|const|let|function|async|class|\{|\*))/m;
const blocks = t => [...String(t || '').matchAll(FENCE)].map(m => ({ at: m.index, all: m[0], lang: m[1], info: m[2], code: m[3], name: (/\b(?:file|path)=["']?([\w][\w./-]{0,120})/.exec(m[2])?.[1] || '').replace(/^\.\//, '') }));
const linesOf = s => s.split('\n').filter(x => x.trim()).length;
/** ชุดทดสอบที่ถูกตัดกลางทาง (หมดเวลาหรือหมดความยาว): เก็บเท่าที่จบเป็นคำสั่งครบ แล้วปิดบล็อกให้ · ครบอยู่แล้ว = คืนข้อความเดิม */
const HELD = `console.log('FAIL the test script: got ' + (e && e.message) + ', expected no error')`, TQ = ['"""', "'''"];
const SHUT = [ // บรรทัดที่ครอบข้อตรวจทั้งหมดไว้ → วิธีปิดและเรียกมัน
  [true, /^try\s*\{\s*$/, () => `} catch (e) { ${HELD}; }`], [true, /^(?:await\s+)?\(\s*async\s*(?:function\s*)?\(\)\s*(?:=>\s*)?\{\s*$/, () => '})();'],
  [true, /^async function (\w+)\s*\(\)\s*\{\s*$/, n => `}\nawait ${n}();`], [true, /^const (\w+)\s*=\s*async\s*\(\)\s*=>\s*\{\s*$/, n => `};\nawait ${n}();`],
  [false, /^try\s*:\s*$/, () => 'finally:\n    pass'], [false, /^def (\w+)\(\)\s*(?:->\s*\w+\s*)?:\s*$/, n => `${n}()`], [false, /^async def (\w+)\(\)\s*(?:->\s*\w+\s*)?:\s*$/, n => `__import__('asyncio').run(${n}())`],
];
export function closeCut(t, js) {
  const rest = String(t || '').replace(FENCE, m => ' '.repeat(m.length)), at = rest.indexOf('```'), nl = at < 0 ? -1 : t.indexOf('\n', at); if (nl < 0) return t;
  const L = t.slice(nl + 1).split('\n'), odd = s => TQ.some(q => !(s.split(q).length % 2)), step = js ? /^(?: {2}| {4}|\t)?[^\s)\]}]/ : /^(?: {4}|\t)?[^\s)\]}]/;
  for (let i = L.length - 1; i > 8; i--) { // ตัดก่อนคำสั่งที่เขียนไม่จบ (ชั้นนอกสุด หรือชั้นแรกในกรอบที่ครอบไว้)
    if (!step.test(L[i]) || /^\s*(?:else|elif|except|finally|catch)\b/.test(L[i]) || (js && !/[;}]\s*$/.test(L.slice(0, i).findLast(x => x.trim()) || ''))) continue;
    let s = L.slice(0, i).join('\n'); if (/^\s/.test(L[i])) { const o = L.slice(0, i).findLast(x => /^[^\s)\]}]/.test(x)) || '', w = SHUT.find(x => x[0] === js && x[1].test(o)); if (!w) continue; s += '\n' + w[2](w[1].exec(o)[1]); }
    if (js ? syntaxWarning('t.mjs', s) : odd(s)) continue;
    return t.slice(0, nl + 1) + s + (js ? '\nprocess.exit(0);' : '') + '\n```';
  }
  return t;
}

/** โปรแกรมในคำตอบ → { files: Map ชื่อ → โค้ด, main, js, own: [ชื่อไฟล์ของแต่ละบล็อก], sure } หรือ null = ไม่ต้องทดสอบ · said = ข้อความของผู้ใช้ (หาชื่อไฟล์ที่เขาตั้งไว้) */
export function programOf(part, said = '') {
  const all = blocks(part), code = all.filter(b => (PYL.test(b.lang) || JSL.test(b.lang)) && !isEditBody(b.code)); if (!code.length) return sqlOf(all, part, said);
  const named = code.filter(b => b.name), big = code.reduce((a, b) => (b.code.length > a.code.length ? b : a)), js = JSL.test((named.length ? named.reduce((a, b) => (b.code.length > a.code.length ? b : a)) : big).lang), use = (named.length ? named : [big]).filter(b => (js ? JSL : PYL).test(b.lang)), text = use.map(b => b.code).join('\n');
  const n = linesOf(text); if (n < MIN_LINES || n > MAX_LINES || text.length > MAX_CHARS || OUTSIDE.test(text) || SCREEN.test(text) && !SERVER.test(text)) return null;
  if (!/\bdef\s+\w+|\bclass\s+\w+|\bfunction\b|=>|^\s*(?:async\s+)?\w+\s*\([^)]*\)\s*\{/m.test(text) && n < 25) return null;
  const want = [...String(said).matchAll(/(?<![\w./-])[\w-]+\.(py|[cm]?js|ts)\b(?!\.)/g)].map(m => m[0]).filter(x => /\.py$/.test(x) !== js && !/^(?:node|next|vue|three|express|react)\.js$/i.test(x)), files = new Map(), own = new Map();
  for (const b of use) { const name = b.name || want[0] || (js ? (/^t/i.test(b.lang) ? 'program.ts' : ESM.test(b.code) ? 'program.mjs' : 'program.cjs') : 'program.py'); files.set(name, b.code); own.set(b, name); }
  for (const b of all) if (b.name && !files.has(b.name) && !own.has(b) && b.code.length < 60e3 && !/(?:^|\/)\.env/.test(b.name) && !isEditBody(b.code)) files.set(b.name, b.code);
  const main = [...own.values()].reduce((a, x) => (files.get(x).length > files.get(a).length ? x : a)); return { files, main, js, own: [...own.values()], sure: named.length > 0 && n >= 25 };
}

// คำตอบที่เป็น SQL ล้วน: ลองกับฐานข้อมูลจริงผ่าน sqlite3 ของ Python · ภาษาถิ่นอื่น (Postgres, MySQL …) รันในนี้ไม่ได้ จึงไม่ลอง
const OTHER_DB = /\b(?:postgres\w*|psql|plpgsql|supabase|mysql|mariadb|sql ?server|mssql|t-?sql|oracle|bigquery|snowflake)\b/i, SQLITE = /\bsqlite3?\b|\bcloudflare d1\b|\bturso\b|\blibsql\b/i;
function sqlOf(all, part, said) {
  const use = all.filter(b => SQL.test(b.lang) && !isEditBody(b.code)), text = use.map(b => b.code).join('\n'), n = linesOf(text), both = said + '\n' + part; if (!use.length || n < MIN_LINES || n > MAX_LINES || OTHER_DB.test(both) || !SQLITE.test(both) || !/\bcreate\s+(?:temp\w*\s+)?(?:view|table|trigger)\b/i.test(text)) return null;
  const files = new Map(), own = []; for (const b of use) { const name = b.name || (own.length ? `program-${own.length + 1}.sql` : 'program.sql'); if (files.has(name)) return null; files.set(name, b.code); own.push(name); }
  return { files, main: own.reduce((a, x) => (files.get(x).length > files.get(a).length ? x : a)), js: false, sql: true, own, sure: use.some(b => b.name) };
}
/** โค้ดเดิมของผู้ใช้ก่อนให้แก้ (อยู่ในข้อความก่อนหน้า): เก็บไว้ข้างกันชื่อ before_… ชุดทดสอบเทียบได้ว่าส่วนที่ไม่ได้ขอให้แก้ยังให้ผลเท่าเดิม · texts = ข้อความในแชตเรียงจากเก่าไปใหม่ */
export function withBefore(P, texts = []) {
  if (P.sql || P.own.length !== 1) return P; const now = P.files.get(P.main), re = P.js ? JSL : PYL; let was = null;
  for (const t of [].concat(texts)) { const l = blocks(inFences(t)).filter(b => re.test(b.lang) && !isEditBody(b.code) && linesOf(b.code) >= 8), hit = l.find(b => b.name === P.main) || (l.length === 1 && (!l[0].name || !blocksNamed(P.main)) ? l[0] : null); if (hit) was = hit.code; else if (String(t).includes('file=' + P.main) && !blocks(t).some(b => b.name === P.main)) was = null; } // ฉบับล่าสุดในประวัติถูกตัดกลางทาง: ไม่เอาฉบับเก่ากว่ามาเทียบ
  if (!was || was.trim() === now.trim() || !/\bdef\s|\bfunction\b|=>|\bclass\s/.test(was) || !shares(was, now)) return P; const name = 'before_' + P.main.split('/').pop().replace(/-(?=[^.]*\.py$)/g, '_');
  return { ...P, files: new Map([...P.files, [name, was]]), before: name };
}
const blocksNamed = n => !/^program\./.test(n), inFences = t => String(t || '').replace(/\[\[file:([^\]\n|]+)[^\]\n]*\]\]\n([\s\S]*?)\n?\[\[\/file\]\]/g, (m, n, c) => (/\.(?:py|[cm]?js|ts)$/i.test(n) && !c.includes('```') ? `\n\`\`\`${n.split('.').pop().toLowerCase()} file=${n.trim()}\n${c}\n\`\`\`\n` : m)); // ไฟล์แนบก็นับ
const namesIn = t => new Set([...t.matchAll(/\b(?:def|function\*?|class|const|let|var)\s+([A-Za-z_]\w*)/g)].map(m => m[1])), shares = (a, b) => { const x = namesIn(a), y = namesIn(b); let n = 0; for (const k of x) if (y.has(k)) n++; return n >= 1 && n >= x.size * .4; };

const SUFFIX = { python: 'py', python3: 'py', py: 'py', js: '[cm]?js', javascript: '[cm]?js', ts: 'ts', typescript: 'ts', tsx: 'tsx', jsx: 'jsx', html: 'html?', css: 'css', sql: 'sql', sh: 'sh', bash: 'sh', php: 'php', ruby: 'rb', rb: 'rb', go: 'go', java: 'java', kotlin: 'kt', rust: 'rs', c: 'c', cpp: 'cpp', csharp: 'cs', powershell: 'ps1', yaml: 'ya?ml', yml: 'ya?ml', json: 'json' };
/** โค้ดเต็มไฟล์ที่โมเดลลืมบอกชื่อ ทั้งที่ในคำตอบเรียกชื่อนั้นอยู่แล้ว ("รันด้วย python rename.py"): ใส่ชื่อให้ ปุ่มดาวน์โหลดจะได้ไฟล์ชื่อถูก · ไม่ตั้งชื่อเอง และไม่เดาเมื่อมีหลายบล็อกหรือหลายชื่อที่เป็นไปได้ */
export function nameBlocks(part, said = '') {
  const all = blocks(part), taken = new Set(all.map(b => b.name)), lone = new Map(); let words = part, out = part; for (const b of all) { words = words.replace(b.all, linesOf(b.code) < 8 ? b.code : '\n'); const x = SUFFIX[b.lang.toLowerCase()]; if (x && !b.name && linesOf(b.code) >= 8 && !isEditBody(b.code)) lone.set(x, [...lone.get(x) || [], b]); }
  const names = (t, x) => [...String(t).matchAll(new RegExp(`(?<![\\w./\\\\-])[A-Za-z_][\\w-]*\\.(?:${x})\\b(?![\\w.(])`, 'g'))].map(m => m[0]).filter(n => !taken.has(n) && !/^(?:node|next|nuxt|vue|three|express|react|chart|d3|p5|alpine|index\.d)\.js$/i.test(n));
  for (const b of [...lone].filter(([, l]) => l.length === 1).map(([x, [b]]) => ({ ...b, x })).sort((p, q) => q.at - p.at)) { const near = names(words, b.x), own = names(b.code, b.x), pick = new Set(near.length ? near : own.length ? own : names(said, b.x)); if (pick.size !== 1) continue; out = out.slice(0, b.at) + '```' + b.lang + ` file=${[...pick][0]}` + out.slice(b.at + 3 + b.lang.length); }
  return out;
}

const EXT = { html: 'index.html', htm: 'index.html', css: 'style.css', js: 'script.js', javascript: 'script.js', python: 'program.py', py: 'program.py', sql: 'schema.sql', json: 'data.json', ts: 'program.ts', typescript: 'program.ts' };
/** โค้ดทุกบล็อกในคำตอบ (ภาษาไหนก็ได้) สำหรับแก้จุดผิดในที่เดิม · บล็อกที่ไม่มีชื่อได้ชื่อตามภาษา */
export function allCode(part) {
  const files = new Map(), own = []; let k = 1; for (const b of blocks(part)) { if (isEditBody(b.code) || !b.code.trim() || (!b.name && linesOf(b.code) < 3)) continue; let n = b.name || EXT[b.lang.toLowerCase()] || `code.${b.lang.toLowerCase() || 'txt'}`; while (files.has(n)) n = n.replace(/(?:-\d+)?(\.\w+)$/, `-${++k}$1`); files.set(n, b.code); own.push(n); }
  if (!own.length) return null; const main = own.reduce((a, x) => (files.get(x).length > files.get(a).length ? x : a)); return { files, own, main, js: false, any: true };
}
/** ให้แก้จุดที่ตรวจเจอในโค้ดของคำตอบ โดยส่งเฉพาะจุดที่เปลี่ยน (ลูกค้าเห็นแค่โค้ดที่ถูกแล้ว) */
export const askMend = (P, why) => `[Automatic check] ${why}
Correct it now, in every place that has the same fault. Your corrections are put into your answer, and the user sees only the corrected code, never this message. Reply with only the changed places, one block per file (${P.own.join(', ')}), one SEARCH/REPLACE pair per change; SEARCH copies the lines exactly as they are in your answer:
\`\`\` file=${P.main}
<<<<<<< SEARCH
old lines
=======
new lines
>>>>>>> REPLACE
\`\`\`
A file that changes almost completely is sent whole in one block with the same file=. This is an automatic check and it can be mistaken: if the code is right as it is, reply with exactly ✓`;
export const testName = js => (js ? 'selftest.mjs' : 'selftest.py');
/** จุดที่โปรแกรมแบบนี้พลาดกันบ่อย เลือกตามสิ่งที่โค้ดทำจริง (ไม่เกิน 4 เรื่อง) บอกตอนเขียนชุดทดสอบ */
const TRAPS = [
  [/\b(?:urllib|http\.client|requests|httpx|aiohttp)\b|\bfetch\s*\(|\bhttps?\.(?:get|request)\s*\(/, 'It loads addresses. Start a real server on 127.0.0.1 in a thread and let the program load from it for real: a plain page sent with Content-Length and "Connection: close", a redirect, 404, another content type, a very large body, one byte at a time. If the program refuses inside addresses, replace only the name lookup or that one check for these cases, never the connection or the answer; then check separately that inside addresses are refused, also after a redirect.'],
  [/\b(?:createServer|express|fastify|Hono|Flask|FastAPI|HTTPServer|http\.server)\b/, 'It answers requests: broken JSON, no body, a body far too large, an unknown path, the wrong method, the id of something that belongs to somebody else, keys such as "__proto__" and "constructor", six wrong passwords or codes in a row, a change sent from another site (Origin), the same request twice at the same moment, two alike orders that are both meant, and a name, phone number and note with quotes, line breaks and an emoji that have to come back exactly as they were sent.'],
  [/\b(?:redact|mask|scrub|censor|anonymi[sz]e|obfuscat)\w*|ปิดบัง|เซ็นเซอร์/i, 'It hides private things: the same secret inside a longer sentence, a link, JSON text, an "Authorization: Bearer …" line, the name of a field, and an error text with its traceback; a phone number with spaces, with dashes and as +66; the names a secret goes by (access_token, apiKey, x-api-key, new_password, Set-Cookie).'],
  [/\b(?:zipfile|tarfile|multipart|formidable|busboy|shutil\.copyfileobj)\b|\b(?:writeFile|createWriteStream|writeFileSync)\b|\bopen\([^)\n]*['"][wax]b/, 'It keeps files that come from outside: names like "../x", "/tmp/x", ".htaccess", "a.php", "a.svg" and "a.png.html", one name twice and in other capitals, a Thai name, content that is not what the name says, an empty and a very large file; an archive with one folder around everything, or made on Windows with Thai names.'],
  [/\b(?:sqlite3|better-sqlite3|node:sqlite|DatabaseSync|executescript|cursor)\b|\bcreate\s+(?:view|table|trigger)\b/i, 'It works with a database: a real temporary one with the tables from the request; empty tables, text with a quote, "%" and "_", rows that tie, amounts such as 0.1 + 0.2, and a bill paid in three parts that has to come out as settled.'],
  [/\bre\.(?:compile|search|match|findall|finditer|sub|split|fullmatch)\b|\bnew RegExp\b|\.(?:match|matchAll|replace|replaceAll|search)\(\s*\//, 'It looks for patterns in text: a match with Thai letters touching it on both sides, as in "เบอร์0812345678ครับ"; two in one text; one at the very start and one at the very end; and something that only looks like a match and has to stay.'],
  [/\bcsv\b|\.csv\b|\bopenpyxl\b/i, 'It reads tables: a BOM at the start, "1,250" in quotes, a comma and a line break inside quotes, a blank last line, columns in another order, Thai text saved by old Windows (cp874), Thai digits, a zero-width space pasted into a number; and in a file it writes for Excel, a cell that starts with "=".'],
  [/\bnew Date\b|\bDate\.|\bdatetime\b|\bdate\.(?:today|fromisoformat)\b|\bstrftime\b/, 'It works with days: 29 February, the last day of a month, one minute before and after midnight in Thailand, and the same results with TZ=UTC as with TZ=Asia/Bangkok.'],
];
export const trapsOf = P => { const t = P.own.map(n => P.files.get(n)).join('\n'); return TRAPS.filter(([re]) => re.test(t)).slice(0, 4).map(x => x[1]); };
/** ข้อความที่ให้โมเดลเขียนชุดทดสอบ */
export function askTest(P) {
  const names = P.own.join(', '), mod = P.main.replace(/\.\w+$/, ''), esm = ESM.test(P.files.get(P.main));
  const how = P.sql ? 'write it in Python with the sqlite3 module: make a temporary database, create the tables the request describes, put rows in, run the file on it with executescript, then check what comes out of every view, trigger and query' : P.js ? `import it in an ES module with ${esm ? `import { … } from './${P.main}'` : `import it from './${P.main}'`}, and use top-level await` : /^[A-Za-z_]\w*$/.test(mod) ? `import it with "from ${mod} import …"` : 'load it with importlib';
  return `[Automatic check] Your program is saved as ${names} and is tried now, before the user runs it. Write one short test script for it: ${how}. A command-line program is started as its own process, with sample files made in a temporary folder.
- Go through the request sentence by sentence: every rule, example, error text and limit in it gets a check of its own. Then the awkward cases: nothing given, one item, duplicates and ties, exactly at a limit, wrong input that has to be refused, odd input that does no harm and must not stop the program (a blank line, spaces, "1,200", a date outside the range), rounding, month ends, the same thing twice at once; and where a stranger can reach the program, what an attacker would send.
- Where a rule can be checked on any result, make 30 to 100 random inputs (fixed seed), check every rule on each, and compare with a slow and simple way of working it out when one exists. Include the largest size the user would have, and one case where the conditions are tight and pull against each other; each must finish within a few seconds.
- Decide what must always hold (no balance or stock below zero, totals that add up, nobody reaching another person's things) and check it after every kind of step, also after a cancel, refund, delete or undo of something that was already used or spent. For a server, also check that others are answered while one client stalls.
- Work out every expected value from the user's request, never from what the code does.
${trapsOf(P).map(x => '- ' + x + '\n').join('')}${P.before ? `- The code as the user had it before is saved as ${P.before}. What the user did not ask to change must still give the same result: call both versions with inputs the request does not touch, odd ones too (empty, zero, negative, too little, too many), and compare.\n` : ''}- Try the real thing, never a stand-in you made up for it: real files, a real database, a small real server started by the script. A stand-in only agrees with the program.
- Each check prints one line, "ok <what>" or "FAIL <what>: got <value>, expected <value>". A check that throws counts as FAIL and does not stop the others. At most 40 checks and 20 seconds, no internet, no package the program does not use; end the process at the end.
Reply with only the script in one \`\`\`${P.js ? 'js' : 'python'} block and no other words. The user does not see it.`;
}
/** ผลรัน + ให้ตัดสินว่าโปรแกรมหรือชุดทดสอบผิด */
export function askFix(P, v, sec = []) {
  const l = P.sql ? 'sql' : P.js ? 'js' : 'python';
  return `[Automatic check] I ran your script. ${v.crash && !v.ok && !v.fails.length ? 'It stopped before any check finished.' : `${v.ok} passed, ${v.fails.length} failed${v.crash ? ', and it stopped with an error' : ''}.`}
<output>
${v.show}
</output>${sec.length ? `\nA security scan of the program also found:\n${sec.map(x => '- ' + x).join('\n')}\nThe scan reads the code by rules and can be mistaken: correct what is real, leave the rest.` : ''}
For each point, go back to the user's request and decide which side is wrong.
- The program is wrong: correct the cause for every input of that kind, not only for this example. One block per file, with one SEARCH/REPLACE pair per change; SEARCH copies the lines exactly as they are now:
\`\`\`${l} file=${P.main}
<<<<<<< SEARCH
old lines
=======
new lines
>>>>>>> REPLACE
\`\`\`
- The script is wrong: send the whole corrected script in one block with file=${testName(P.js)}.
- The program needs no change: reply with exactly ✓
Reply with only the blocks and no other words. The user does not see this message.`;
}
const askWhole = P => `[Automatic check] Nothing in that reply could be used: the SEARCH lines have to be exactly the lines of the file, and a file has to be whole. Send the COMPLETE corrected ${P.main} in one block with file=${P.main}, or, if the script was the mistake, the complete script with file=${testName(P.js)}. No other words.`;
/** อ่านผลรัน → { ok, fails: [บรรทัด], crash, show } */
export function readRun(r) {
  const out = String(r?.out || '').replace(/\r/g, ''), L = out.split('\n'), fails = L.filter(x => /^\s*(?:FAIL(?:ED)?|not ok|✗|✘)\b/i.test(x)).map(x => x.trim().slice(0, 400)), ok = L.filter(x => /^\s*(?:ok|pass(?:ed)?|✓|✔)\b/i.test(x) && !/^\s*pass(?:ed)?\s*[:=]?\s*\d+\s*$/i.test(x)).length;
  const late = /\[(?:stopped|หยุด)[^\]\n]*\]\s*$/.test(out.trim()), crash = !fails.length && !ok ? 'none' : +r?.code && !fails.length && !(late && ok) ? 'error' : '', rest = L.filter(x => x.trim() && !/^\s*(?:ok|pass(?:ed)?|✓|✔)\b/i.test(x) && !/^\s*(?:FAIL(?:ED)?|not ok|✗|✘)\b/i.test(x)).join('\n');
  return { ok, fails, crash, show: (fails.join('\n').slice(0, 5000) + (rest ? '\n' + (rest.length > 2500 ? rest.slice(0, 700) + '\n…\n' + rest.slice(-1700) : rest) : '')).trim() || '(no output)' };
}
const npmOf = files => [...new Set([...files.values()].flatMap(t => [...String(t).matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"'./][^"'\n]*)["']/g)].map(m => m[1]).filter(x => !NODE.test(x)).map(x => /^(@[\w.-]+\/[\w.-]+|[\w.-]+)/.exec(x)?.[1]).filter(Boolean)))].slice(0, 8);
/** ไฟล์ที่ส่งเข้าเครื่อง: Python รันตรง ๆ (ขาดแพ็กเกจ เครื่องติดตั้งให้เอง) · JavaScript เรียก node ผ่าน main.py */
export function boxFiles(P, test) {
  const files = [...P.files].map(([path, content]) => ({ path, content })), name = testName(P.js); files.push({ path: name, content: test }); if (!P.js) return { files, main: name };
  if (!P.files.has('package.json')) files.push({ path: 'package.json', content: JSON.stringify({ private: true, type: P.own.some(n => /\.[jt]s$/.test(n) && ESM.test(P.files.get(n))) ? 'module' : 'commonjs' }) });
  const need = npmOf(new Map([...P.own.map(n => [n, P.files.get(n)]), [name, test]]));
  files.push({ path: 'run_selftest.py', content: `import subprocess, sys\nneed = ${JSON.stringify(need)}\nif need:\n    subprocess.run(['npm', 'install', '--no-audit', '--no-fund', '--ignore-scripts', '--silent', *need], timeout=60)\ntry:\n    r = subprocess.run(['node', '--no-warnings', '${name}'], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=25)\n    sys.stdout.write(r.stdout.decode('utf8', 'replace')); sys.stdout.flush(); sys.exit(1 if r.returncode else 0)\nexcept subprocess.TimeoutExpired as e:\n    print((e.stdout or b'').decode('utf8', 'replace')); print('[stopped after 25 seconds]'); sys.exit(1)\n` });
  return { files, main: 'run_selftest.py' };
}
/** ใช้คำตอบของรอบแก้ → { P, test, n } หรือ null = โมเดลบอกว่าโปรแกรมไม่ต้องแก้ หรือใช้ไม่ได้ */
export function useFix(P, test, text) {
  const files = new Map(P.files); let n = 0, script = test; const tn = testName(P.js);
  for (const b of blocks(text)) {
    const name = b.name || (P.own.length === 1 ? P.main : ''); if (name === tn || /selftest\.(?:py|mjs)$/.test(name)) { if (isEditBody(b.code)) { const r = applyEdits(script, b.code); if (!r.error) script = r.content; } else if (b.code.trim()) script = b.code; continue; }
    const cur = files.get(name); if (cur == null || !P.own.includes(name)) continue; let next = b.code;
    if (isEditBody(b.code)) { const r = applyEdits(cur, b.code); if (r.error) continue; next = r.content.replace(/\n$/, ''); } else if (linesOf(next) < linesOf(cur) * .6 || /^\s*(?:#|\/\/)?\s*(?:\.\.\.|…)\s*(?:$|\()/m.test(next)) continue; // ส่งมาแค่ท่อนเดียว: ไม่เอาไปแทนทั้งไฟล์
    if (next.trim() && next !== cur) { files.set(name, next); n++; }
  }
  return n || script !== test ? { P: { ...P, files }, test: script, n } : null;
}
/** ใส่โค้ดฉบับล่าสุดแทนบล็อกเดิมในคำตอบ */
export function putBack(part, P0, P) {
  let out = part; const code = blocks(part).filter(b => P0.any || (P0.sql ? SQL : P0.js ? JSL : PYL).test(b.lang)); // ไล่จากท้าย ตำแหน่งของบล็อกก่อนหน้าไม่ขยับ
  for (const name of P0.own) { const was = P0.files.get(name), now = P.files.get(name); if (was === now) continue; const b = code.find(x => x.code === was); if (b) { const i = out.indexOf(b.all); if (i >= 0) out = out.slice(0, i) + b.all.slice(0, b.all.indexOf('\n') + 1) + now + '\n```' + out.slice(i + b.all.length); } }
  return out;
}
/** ทั้งขั้น: ask(ข้อความต่อท้ายบทสนทนา) → คำตอบของโมเดล · run(ไฟล์, ไฟล์หลัก) → { out, code } · คืน { part, ok, left, fixed, log } หรือ null = ไม่ได้ทดสอบ */
export async function selfTest(part, P0, { ask, run, scan = () => [], stop = () => false, note = () => {} }) {
  const more = [{ role: 'assistant', content: part }, { role: 'user', content: askTest(P0) }], a = await ask(more); if (!a || stop()) { note(a ? 'late' : 'no answer'); return null; }
  const made = blocks(closeCut(a, !!P0.js)).filter(b => (P0.js ? JSL : PYL).test(b.lang) || !b.lang), first = made.length ? made.reduce((x, b) => (b.code.length > x.code.length ? b : x)).code : ''; if (linesOf(first) < 3) { note(`no script: ${made.length} blocks, ${a.length} letters, ${(a.match(/```/g) || []).length} fences`); return null; } more.push({ role: 'assistant', content: a });
  const go = async (P, test) => { const x = boxFiles(P, test), r = await run(x.files, x.main); return r && readRun(r); }; let P = P0, test = first, v = await go(P, test); if (!v) { note('no run'); return null; } let fixed = 0, calm = false, sec = scan(P0.files); const log = [v.show], told = new Set();
  let junk = 0, stuck = 0;
  for (let k = 0; k < FIXES && (v.fails.length || v.crash || sec.length) && !stop(); k++) {
    more.push({ role: 'user', content: askFix(P, v, sec) }); for (const x of sec) told.add(x.replace(/ line \d+/, '')); let b = await ask(more), x = b && useFix(P, test, b);
    if (b && !x && !/✓/.test(b) && !junk++ && !stop()) { more.push({ role: 'assistant', content: b }, { role: 'user', content: askWhole(P) }); b = await ask(more); x = b && useFix(P, test, b); } // จุดที่แก้ไม่ตรงกับไฟล์ หรือส่งมาแค่ท่อนเดียว: ขอทั้งไฟล์ครั้งเดียว
    if (!b) break; more.push({ role: 'assistant', content: b }); if (!x) { calm = /✓/.test(b); break; }
    const w = await go(x.P, x.test); if (!w) break; const worse = w.crash === 'none' && v.ok || (x.n && x.test === test && w.fails.length > v.fails.length);
    if (worse) { if (stuck++) break; more.push({ role: 'user', content: `[Automatic check] With that change ${w.crash ? 'the program stopped with an error' : w.fails.length + ' checks fail instead of ' + v.fails.length}, so it was taken back; the files are as they were before it.\n<output>\n${w.show.slice(0, 2500)}\n</output>` }, { role: 'assistant', content: 'Understood.' }); continue; } // แก้แล้วแย่ลง: ใช้ฉบับเดิม ลองอีกทางหนึ่งครั้ง
    if (w.fails.length >= v.fails.length && !w.crash === !v.crash && x.test === test && !sec.length && stuck++) { P = x.P; v = w; break; } // แก้สองรอบแล้วจำนวนที่ไม่ผ่านไม่ลด
    P = x.P; test = x.test; v = w; fixed += x.n; log.push(w.show); sec = scan(P.files).filter(s => !told.has(s.replace(/ line \d+/, ''))); // บอกเรื่องเดิมครั้งเดียว
  }
  return { part: putBack(part, P0, P), ok: v.ok, left: calm ? 0 : v.fails.length + (v.crash ? 1 : 0), fixed, log: log.at(-1), test };
}
