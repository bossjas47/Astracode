// เครื่องมือของคนเขียนโค้ดและทำเว็บ (devtools.js) ในแชตและหน้า Code: เสนอตัวไหน และไฟล์กับรูปที่เครื่องมือเปิดได้มาจากไหน
// เสนอเฉพาะที่เข้ากับบทสนทนา: ดูจากข้อความที่มีแต่จะยาวขึ้น เสนอแล้วจึงไม่หายไปกลางแชต (ต้นคำสั่งคงที่ prompt cache ใช้ต่อได้) · OpenDex มีกติกาของตัวเองใน dextools.js
import { loadImage } from './ai.js';
import { CODE, DOCS, MIGRATE, PAGE, PIC_URL, filesIn } from './dextools.js';
import { fitOffice } from './office.js';
import { THREE_IN, threeKit, wantsStyle } from './workkit.js';

const PIC = /\[แนบรูป \d+ รูป\]|\(รูปที่แนบ\)|!\[รูปที่แนบ\]\(\/api\/img\//, ART = /\[\[art:(\d+)\|/g, HTML = /```html|<!doctype html|\[\[art:\d+\|/i, SRC = /```[\w+#-]+|\[\[file:[^\]\n]+\.(?:m?[jt]sx?|py|php|rb|go|java|cs|rs|sql|vue|svelte|html?|env|ya?ml|json)\]\]/i;
// SQL ที่วางมาในข้อความตรง ๆ ไม่มีกรอบโค้ด
const BARE_SQL = /\bcreate\s+(?:temp(?:orary)?\s+)?table\s+[\w"`.]+\s*\(|\binsert\s+into\s+[\w"`.]+\s*\(|\bupdate\s+[\w"`.]+\s+set\s+[\w"`]+\s*=|\bdelete\s+from\s+[\w"`.]+\s*(?:where\b|;)|\bselect\s[^;]{1,300}?\sfrom\s+[\w"`.]+[^;]{0,300};/i;
const plain = x => typeof x.content === 'string' ? x.content : (Array.isArray(x.content) ? x.content : []).filter(p => p?.type === 'text').map(p => p.text).join('\n'), pic = x => Array.isArray(x.content) && x.content.some(p => p?.type === 'image_url');

const SQL = /\bcreate\s+table\b|```sql|\b(?:insert\s+into|select\s[\s\S]{1,200}?\sfrom)\b|\b(?:sql|postgres\w*|mysql|sqlite|migrations?|database)\b|ฐานข้อมูล|มิเกรชัน/i, SERVER = /\bapp\.(?:get|post|put|patch|delete)\s*\(|\.listen\s*\(|new\s+Hono\b|createServer\s*\(|export\s+(?:async\s+)?function\s+(?:GET|POST|PUT|PATCH|DELETE)\b|export\s+default\s*\{[^}]{0,80}\bfetch\b/, SLOW = /\b(?:slow|speed|fast(?:er)?|performance|lighthouse|core web vitals|lcp|page ?speed|load(?:ing)? time)\b|โหลดช้า|ช้า|ความเร็ว|เร็วขึ้น|โหลดนาน|ลื่น/i, VISITORS = /\b(?:visitors?|real users?|in production|live site|published)\b|คนใช้|ลูกค้า|ผู้เข้าชม|เว็บที่เผยแพร่|เว็บของฉัน|ใช้งานจริง/i, HOOK = /\bweb ?hooks?\b|เว็บฮุก|x-line-signature|stripe-signature|\bcallback url\b/i, LOADS = /\bfetch\s*\(|\baxios\b|XMLHttpRequest|\buseSWR\b|\buseQuery\b/, TROUBLE = /ค้าง|เน็ต(?:ช้า|หลุด|ไม่ดี)|เซิร์ฟเวอร์ล่ม|โหลดไม่(?:ขึ้น|ได้|เสร็จ)|หน้าว่าง|ไม่มีข้อมูล|ข้อความยาว|\b(?:offline|slow (?:net|network|connection)|loading state|empty state|error state|server (?:is )?down|edge cases?|hangs?)\b/i, WRONG = /\b(?:errors?|bugs?|broken|crash\w*|fail\w*|problems?)\b|บั๊ก|บัค|พัง|ผิดพลาด|ปัญหา|ใช้ไม่ได้/i;
/** โปรเจกต์ในหน้า Code มีอะไรบ้าง → เครื่องมือที่ใช้ได้กับโปรเจกต์นี้ */
export function fitCode(files, { live = 0, asked = '' } = {}) {
  let sql = false, api = false, pages = 0, three = '', loads = false, migs = false, hooks = HOOK.test(asked); for (const [p, t] of files) { if (/\.html?$/i.test(p)) pages++; if (/(?:^|\/)node_modules\//.test(p) || typeof t !== 'string' || t.startsWith('data:')) continue; if (!three && /\.(?:html?|[cm]?[jt]sx?|vue|svelte)$/i.test(p)) three = THREE_IN.exec(t)?.[0] || ''; if (!sql && (/\.sql$/i.test(p) || /\.(?:[cm]?[jt]sx?|py|php)$/i.test(p) && /\bcreate\s+table\b/i.test(t))) sql = true; if (!api && /\.[cm]?[jt]sx?$/i.test(p) && SERVER.test(t)) api = true; if (!loads && /\.(?:html?|[cm]?[jt]sx?|vue|svelte)$/i.test(p) && LOADS.test(t)) loads = true; if (!migs && /(?:^|\/)(?:migrations?|migrate|drizzle|alembic)\//i.test(p)) migs = true; if (!hooks && api && HOOK.test(t)) hooks = true; }
  return [...(sql ? ['try_sql'] : []), ...(migs || sql && MIGRATE.test(asked) ? ['try_migration'] : []), ...(api ? ['try_api'] : []), ...(api && DOCS.test(asked) ? ['api_docs'] : []), ...(hooks ? ['webhook_box'] : []), ...(pages && (loads || TROUBLE.test(asked)) ? ['stress_page'] : []), ...(pages > 1 ? ['compare_pages'] : []), ...(pages && SLOW.test(asked) ? ['page_speed'] : []), ...(wantsStyle(asked) ? ['site_style'] : []), ...threeKit({ code: three, asked, names: [...files.keys()] }), ...(live || VISITORS.test(asked) && WRONG.test(asked) ? ['site_errors'] : [])];
}
/** ชื่อเครื่องมือที่เข้ากับบทสนทนานี้ · code = อยู่ในโปรเจกต์ (หน้า Code) · files = ไฟล์ของโปรเจกต์ · live = จำนวนปัญหาจากคนใช้เว็บที่เผยแพร่ · kind = งานที่ผู้ใช้สั่ง (buildKind) */
export function fitChat({ hist, images = [], code = false, kind = '', files = null, live = 0 }) {
  const mine = hist.filter(x => x.role === 'user').map(plain), asked = mine.join('\n'), all = hist.map(plain).join('\n'), pics = images.length > 0 || hist.some(x => x.role === 'user' && (pic(x) || PIC.test(plain(x)))) || PIC_URL.test(asked);
  if (code) return ['find_fix', 'version_docs', 'use_page', ...(pics ? ['match_picture'] : []), 'check_security', ...(files ? fitCode(files, { live, asked }) : [])];
  const page = kind === 'visual' || HTML.test(all), src = SRC.test(all), sql = BARE_SQL.test(all), work = page || src || sql || !!kind || CODE.test(asked);
  return [...(work ? ['find_fix', 'version_docs'] : []), ...(page || /https?:\/\//i.test(asked) && PAGE.test(asked) ? ['use_page'] : []), ...(pics && (page || PAGE.test(asked)) ? ['match_picture'] : []), ...(page || src ? ['check_security'] : []),
    ...(sql || src && SQL.test(all) ? ['try_sql'] : []), ...(src && SERVER.test(all) ? ['try_api'] : []), ...((sql || src) && MIGRATE.test(asked) ? ['try_migration'] : []), ...(src && SERVER.test(all) && DOCS.test(asked) ? ['api_docs'] : []), ...(work && HOOK.test(asked) ? ['webhook_box'] : []), ...(page && TROUBLE.test(asked) ? ['stress_page'] : []), ...(SLOW.test(asked) && (page || PAGE.test(asked)) ? ['page_speed'] : []), ...(VISITORS.test(asked) && WRONG.test(asked) && (page || PAGE.test(asked)) ? ['site_errors'] : []), ...((page || PAGE.test(asked)) && wantsStyle(asked) ? ['site_style'] : []), ...threeKit({ code: all, asked }), ...fitOffice({ asked, all, pics })];
}

const EXT = { js: 'js', javascript: 'js', mjs: 'js', ts: 'ts', typescript: 'ts', tsx: 'tsx', jsx: 'jsx', py: 'py', python: 'py', php: 'php', sql: 'sql', go: 'go', java: 'java', ruby: 'rb', rb: 'rb', csharp: 'cs', cs: 'cs', rust: 'rs', vue: 'vue', svelte: 'svelte', env: 'env', yaml: 'yml', yml: 'yml' };
/** ไฟล์ที่เครื่องมือเปิดได้ในแชต: ไฟล์ที่แนบ โค้ดในบทสนทนา และ Artifact ฉบับล่าสุด (= index.html) → Map */
export async function chatWork(env, uid, cid, hist, out, attached = {}) {
  let files = new Map(Object.entries(attached).filter(([, t]) => typeof t === 'string')), n = 0; const said = [...hist.map(plain), out];
  for (const t of said) {
    files = filesIn(t, files);
    for (const m of t.matchAll(/```([\w+#-]+)[ \t]*\n([\s\S]*?)```/g)) { const e = EXT[m[1].toLowerCase()]; if (e && m[2].split('\n').length > 3) files.set(e === 'env' ? '.env' : `snippet-${++n}.${e}`, m[2]); }
  }
  // Artifact ใหม่กว่าโค้ดที่พิมพ์ในแชตเสมอ ยกเว้นคำตอบนี้พิมพ์หน้าเว็บไว้หลังการ์ด
  const at = Math.max(out.lastIndexOf('```html'), out.search(/```[^\n]*\n\s*<!doctype html/i)), ids = said.flatMap(t => [...t.matchAll(ART)].map(m => +m[1]));
  if (at < 0 || out.lastIndexOf('[[art:') > at) {
    const q = 'SELECT v.html FROM artifacts a JOIN artifact_versions v ON v.artifact_id=a.id AND v.ver=a.ver WHERE a.user_id=? AND ', row = await (ids.length ? env.DB.prepare(q + 'a.id=?').bind(uid, ids.at(-1)) : cid ? env.DB.prepare(q + 'a.chat_id=? ORDER BY a.updated_at DESC LIMIT 1').bind(uid, cid) : null)?.first().catch(() => null);
    if (row?.html) files.set('index.html', row.html);
  }
  return files;
}

/** ที่อยู่รูปที่ผู้ใช้แนบไว้ทั้งแชต เก่าไปใหม่ (เรียกก่อน withPastImages ซึ่งเปลี่ยนที่อยู่เป็นป้าย) */
export const picRefs = (uid, hist) => hist.filter(x => x.role === 'user' && typeof x.content === 'string').flatMap(x => [...x.content.matchAll(/!\[รูปที่แนบ\]\(\/api\/img\/(\d+)\/([\w-]+)\.(png|jpg)\)/g)].filter(m => +m[1] === uid).map(m => [m[2], m[3]])).slice(-8);
/** รูปทั้งหมดที่เทียบได้ เก่าไปใหม่ (data URL) · now = รูปของข้อความล่าสุด (อยู่ท้ายเสมอ) */
export async function picturesOf(env, uid, refs, now) {
  const old = await Promise.all((refs || []).slice(0, now.length ? -now.length : undefined).map(([k, e]) => loadImage(env, uid, k, e).catch(() => null)));
  return [...old.filter(Boolean), ...now];
}
