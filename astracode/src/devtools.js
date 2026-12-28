// เครื่องมือสำหรับคนเขียนโค้ดและทำเว็บ: รายการเดียวที่แชต หน้า Code, MCP (/v1/mcp) และ OpenDex ใช้ร่วมกัน
// เพิ่มเครื่องมือ = เพิ่มนิยามใน DEFS และตัวทำงานใน RUN ที่เดียว · ผลลัพธ์รูปเดียวกันทุกตัว:
//   { ok, result (ข้อความที่ AI อ่าน), label (บรรทัดสั้นในประวัติ), pics: [{ view, b64 }], q (ชื่อขั้น), n (จำนวนที่เจอ), sources: [{ title, url }], step: { ช่องเพิ่มของบรรทัดขั้นตอน } }
// ctx = { env, who: ตัวนับลิมิต เช่น 'u12' หรือ 'k34', uid, paid, sees: โมเดลอ่านรูปได้, files: Map path → ข้อความ (โปรเจกต์หรือไฟล์ที่ AI ทำ) หรือ null, pictures: [dataURL] รูปที่ผู้ใช้แนบ เก่าไปใหม่,
//         before: ไฟล์ก่อนแก้ (compare_pages), store: { get, put } เก็บฉบับก่อนแก้ข้ามการเรียก, pid: โปรเจกต์ที่เปิดอยู่ }
import { apiDocs } from './apidoc.js';
import { checkSources } from './citecheck.js';
import { MAP_TOOL, codeMap } from './codekit.js';
import { findFix } from './findfix.js';
import { shrinkModel } from './glbtool.js';
import { findModel } from './lib3d.js';
import { matchPicture } from './matchpic.js';
import { OFFICE_RUN } from './office.js';
import { OFFICE_NEEDS, OFFICE_TOOLS } from './officetools.js';
import { comparePages, pageSpeed } from './pagecheck.js';
import { versionDocs } from './pkgdocs.js';
import { printFile } from './print3d.js';
import { checkScene } from './scenecheck.js';
import { checkSecurity } from './seccheck.js';
import { siteErrorsTool } from './siteerrs.js';
import { siteStyle } from './sitestyle.js';
import { stressPage } from './stresspage.js';
import { tryApi } from './tryapi.js';
import { tryMigration } from './trymigrate.js';
import { trySql } from './trysql.js';
import { usePage } from './usepage.js';
import { webhookBox } from './webhookbox.js';
import { THREE_TOOLS, SITE_TOOLS } from './workkit.js';

const S = d => ({ type: 'string', description: d }), N = d => ({ type: 'number', description: d });
const def = (name, description, properties, required = []) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });

const DEFS = {
  find_fix: def('find_fix', 'Look up an error message: GitHub issues and official docs, solved ones for the same version first. Use it when an error comes from a library, framework or tool and the cause is not plain from the code, before a second guess.', { error: S('The exact error text, most telling lines only'), package: S('Package it comes from, with the version in use, e.g. "next@16.1.0" or "pypi:pydantic==2.9"'), context: S('What was being done, in a few words') }, ['error']),
  version_docs: def('version_docs', 'Read the documentation of a package for the exact version the project uses, or what breaks when moving from one version to another. Use it before writing code against a library that changes often.', { package: S('With the version in use, e.g. "react-router@7", "pypi:sqlalchemy==2.0"'), question: S('What to find: the function, option or task'), from: S('For an upgrade: the version used now. The result then lists breaking changes up to the version in package') }, ['package', 'question']),
  use_page: def('use_page', 'Use a page like a person: click, fill in forms and go through the steps in a real browser, then get a picture, the errors and where it got stuck. Works on the page you made here and on sites of the user. Never pays or deletes.', { url: S('Page to open. Leave out to use the page made here'), steps: { type: 'array', description: 'In order, up to 15', items: { type: 'object', properties: { do: { type: 'string', enum: ['click', 'fill', 'choose', 'press', 'expect', 'wait', 'open'] }, on: S('Visible text, label, placeholder or CSS selector'), text: S('Text to type, option to choose, key to press, text to expect, or address to open') }, required: ['do'] } }, device: { type: 'string', enum: ['pc', 'phone'] } }, ['steps']),
  match_picture: def('match_picture', 'Compare the page you made with the picture the user wants it to look like: score, marked differences, and which element is off by how much. Call it after building from a picture, fix what it lists, and call it again until it is close. With measure: true it only measures the picture (exact positions, sizes, colours, every line of text enlarged): do that once before you build.', { measure: { type: 'boolean', description: 'true = measure the picture, compare nothing' }, url: S('Page to compare. Leave out to use the page made here'), picture: N('Which attached picture, 1 = the first (default: the latest)'), picture_url: S('Address of the picture, when it is not attached'), part: S('CSS selector, when the picture shows only this part of the page'), width: N('Screen width the picture was made at, only when the result says the size is wrong') }),
  check_security: def('check_security', 'Check code for leaked keys, injection, unlocked pages and unsafe settings, with file and line. Use it before publishing and after writing login, payment, upload or database code.', { path: S('Only this file or folder. Leave out for everything') }),
  code_map: MAP_TOOL,
  try_sql: def('try_sql', 'Try SQL on a throwaway database filled with sample rows before it touches the real one: what comes back, which statements are slow and need an index, which would change or delete everything. SQLite, and most PostgreSQL and MySQL.', { sql: S('Statements to try, in order'), schema: S('CREATE TABLE statements. Leave out to use the .sql files here'), rows: N('Sample rows for each table (default 200)'), params: { type: 'array', items: {}, description: 'Values for ? or $1' } }),
  try_api: def('try_api', 'Start the API you wrote in a closed test box and call it: checks every answer, also tries empty and wrong input, and keeps the requests as a test file. JavaScript and TypeScript servers (Express, Hono, Next.js routes, Workers, plain Node).', { requests: { type: 'array', description: 'In order, up to 25. {{name}} uses a value kept from an earlier answer', items: { type: 'object', properties: { method: S('GET when left out'), path: S('e.g. /api/todos?done=1'), headers: { type: 'object' }, body: { description: 'JSON or text' }, expect: { type: 'object', description: '{"status":201,"json":{"title":"milk"}}' }, keep: { type: 'object', description: '{"id":"data.id"}' } }, required: ['path'] } }, file: S('File that starts the server, when it is not plain'), env: { type: 'object', description: 'Environment values the server needs (made up ones)' }, rows: N('Sample rows for each table when the server uses a database'), save: S('File for the test, e.g. "test/api.test.js"') }, ['requests']),
  compare_pages: def('compare_pages', 'Take pictures of every page before and after your change and list the pages that look different although nobody asked, with what moved, new errors and pages that now scroll sideways. Use it after changing shared CSS, a layout or a component.', { meant: { type: 'array', items: { type: 'string' }, description: 'Pages that were supposed to change' }, page: S('Start page, when it is not index.html'), device: { type: 'string', enum: ['pc', 'phone'] } }),
  page_speed: def('page_speed', 'Measure how fast a page loads on a phone, say what makes it slow with the biggest gain first, and compare with the last measurement after a fix.', { url: S('Page to measure. Leave out to use the page made here') }),
  site_errors: def('site_errors', 'Errors that real visitors ran into on the sites this user published on Kyber: message, file and line, how often, which device.', { site: S('Only this site (the name after /s/)') }),
  check_sources: def('check_sources', 'Open every link you cite and check that the numbers in each sentence are really on that page. Use it before sending an answer or report with figures.', { text: S('The text with its links, as you would send it') }, ['text']),
  ...THREE_TOOLS,
  site_style: def('site_style', 'Measure the look of a site the user likes: colours by role, fonts (and a free one when it needs a licence), text sizes, spacing, corners, shadows and buttons, as CSS variables to start their own page from, plus pictures. Use it before you design when the user names or links a site as the style to follow.', { url: S('The page to take the style from') }, ['url']),
  ...SITE_TOOLS,
  webhook_box: def('webhook_box', 'A real address on the web that receives webhooks (LINE, Stripe, Omise, GitHub, Slack and others) while a site is being built: see exactly what was sent, then send the same request again into the code until it answers right. The box deletes itself within 24 hours.', { action: { type: 'string', enum: ['new', 'wait', 'list', 'show', 'replay', 'close'], description: 'wait = until the next request arrives; replay = into the server of this project' }, sender: { type: 'string', enum: ['line', 'stripe', 'omise', 'github', 'slack', 'meta', 'shopify', 'telegram'] }, box: S('Its address; left out = the newest'), request: N('For show and replay: number of the request, default the latest'), route: S('For replay: route of the webhook, e.g. /api/line'), name: S('For new'), reply: { type: 'object', description: 'For new, when the sender needs a special answer: {"status":200,"json":{}}' }, seconds: N('For wait, up to 50') }, ['action']),
  api_docs: def('api_docs', 'Write the manual of an API from the real thing: reads every route in the code, calls each one in a closed test box and puts the real answers in docs/API.md and openapi.json. Use it instead of writing API documentation by hand, and again after routes change.', { only: S('Only routes under this path'), about: { type: 'object', description: 'One line on what each route is for, in the language of the user: {"POST /api/orders":"สร้างคำสั่งซื้อ"}' }, requests: { type: 'array', items: { type: 'object' }, description: 'Good requests for routes it could not fill in, as in try_api' }, headers: { type: 'object', description: 'For all calls, e.g. a made-up login' }, title: { type: 'string' }, lang: { type: 'string', enum: ['th', 'en'] }, base_url: S('Address of the finished API'), env: { type: 'object', description: 'Made-up settings the server needs' }, file: S('File that starts the server, when it is not plain') }),
  ...OFFICE_TOOLS,
};
const NEEDS = { use_page: 'BROWSER', match_picture: 'BROWSER', compare_pages: 'BROWSER', page_speed: 'BROWSER', site_style: 'BROWSER', check_scene: 'BROWSER', find_model: 'SLIPS', shrink_model: 'SLIPS', print_file: 'SLIPS', try_sql: 'SCRATCH', try_api: 'LOADER', stress_page: 'BROWSER', try_migration: 'SCRATCH', api_docs: 'LOADER', ...OFFICE_NEEDS };
const mapTool = async (a, { files }) => { const no = r => ({ ok: false, result: r, label: 'code map' }); if (!files?.size) return no('Error: there are no project files here yet.'); const r = codeMap(files, { find: a.find, path: a.path }); return { ok: r.ok, result: r.ok ? r.text.slice(0, 24000) + (r.text.length > 24000 ? '\n…(cut: narrow it with path)' : '') : 'Error: ' + r.text, n: r.n, label: 'code map', q: String(a.find || a.path || '').slice(0, 80) }; };
/** use_page ฉบับเปิดได้เฉพาะหน้าที่เพิ่งทำ (OpenDex ให้มาเอง ไม่ต้องติ๊ก use_page ใน Studio): ไม่มีช่อง url จึงไปเว็บอื่นไม่ได้ */
export const TRY_PAGE = (({ url: _, ...rest }) => def('try_page', 'Try the page you wrote in this reply like a person: click, fill in forms and go through the steps in a real browser, then get a picture, the errors and where it got stuck. Nothing is sent to the outside. Use it once the page has buttons, forms or menus that must work.', rest, ['steps']))(DEFS.use_page.function.parameters.properties);
export const DEV_NAMES = Object.keys(DEFS);
/** ระบบมีของที่เครื่องมือนี้ต้องใช้ไหม (เบราว์เซอร์ ฐานข้อมูลจำลอง กล่องปิด) */
export const canRun = (env, n) => !NEEDS[n] || !!env[NEEDS[n]];
/** นิยามเครื่องมือที่ใช้ได้ตอนนี้ · want = ชื่อที่ต้องการ (ไม่ใส่ = ทั้งหมด) · ที่ต้องใช้เบราว์เซอร์จะหายไปเมื่อไม่มี */
export const devTools = (env, want = DEV_NAMES) => DEV_NAMES.filter(n => want.includes(n) && canRun(env, n)).map(n => DEFS[n]);

const RUN = { find_fix: findFix, version_docs: versionDocs, use_page: usePage, match_picture: matchPicture, check_security: checkSecurity, code_map: mapTool, try_sql: trySql, try_api: tryApi, compare_pages: comparePages, page_speed: pageSpeed, site_errors: siteErrorsTool, check_sources: checkSources, site_style: siteStyle, check_scene: checkScene, find_model: findModel, shrink_model: shrinkModel, print_file: printFile, stress_page: stressPage, webhook_box: webhookBox, try_migration: tryMigration, api_docs: apiDocs };
/** ทำเครื่องมือหนึ่งตัว · ไม่โยน error ออกไป: ล้มเหลว = ok:false พร้อมข้อความให้ AI ทำงานต่อได้ */
// บางโมเดลส่งช่องที่เป็นออบเจกต์หรือรายการมาเป็นข้อความ JSON ("{\"days\":…}"): เปิดให้ตามชนิดที่ประกาศไว้ ไม่งั้นมันจะลองซ้ำจนหมดเวลา
export function openJson(name, args) {
  const P = DEFS[name]?.function.parameters.properties || {}, out = { ...args };
  for (const [k, v] of Object.entries(out)) { const T = P[k]?.type; if (typeof v !== 'string' || T !== 'object' && T !== 'array') continue; let x = v.trim(); if (!/^[[{]/.test(x)) continue; try { x = JSON.parse(x); } catch { continue; } if (Array.isArray(x) === (T === 'array')) out[k] = x; }
  return out;
}
export async function runDevTool(name, args, ctx) {
  const run = RUN[name] || OFFICE_RUN[name]; if (!run) return { ok: false, result: 'Error: this tool is not available here.', label: name };
  try { return await run(args && typeof args === 'object' ? openJson(name, args) : {}, ctx); }
  catch (e) { console.log('devtool', name, String(e?.message || e).slice(0, 200)); return { ok: false, result: 'Error: the tool failed just now. Go on without it.', label: name }; }
}
