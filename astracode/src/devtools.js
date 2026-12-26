// เครื่องมือสำหรับคนเขียนโค้ดและทำเว็บ: รายการเดียวที่แชต หน้า Code, MCP (/v1/mcp) และ OpenDex ใช้ร่วมกัน
// เพิ่มเครื่องมือ = เพิ่มนิยามใน DEFS และตัวทำงานใน RUN ที่เดียว · ผลลัพธ์รูปเดียวกันทุกตัว:
//   { ok, result (ข้อความที่ AI อ่าน), label (บรรทัดสั้นในประวัติ), pics: [{ view, b64 }], q (ชื่อขั้น), n (จำนวนที่เจอ), sources: [{ title, url }], step: { ช่องเพิ่มของบรรทัดขั้นตอน } }
// ctx = { env, who: ตัวนับลิมิต เช่น 'u12' หรือ 'k34', uid, paid, sees: โมเดลอ่านรูปได้, files: Map path → ข้อความ (โปรเจกต์หรือไฟล์ที่ AI ทำ) หรือ null, pictures: [dataURL] รูปที่ผู้ใช้แนบ เก่าไปใหม่ }
import { findFix } from './findfix.js';
import { matchPicture } from './matchpic.js';
import { versionDocs } from './pkgdocs.js';
import { checkSecurity } from './seccheck.js';
import { usePage } from './usepage.js';

const S = d => ({ type: 'string', description: d }), N = d => ({ type: 'number', description: d });
const def = (name, description, properties, required = []) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });

const DEFS = {
  find_fix: def('find_fix', 'Look up an error message: GitHub issues and official docs, solved ones for the same version first. Use it when an error comes from a library, framework or tool and the cause is not plain from the code, before a second guess.', { error: S('The exact error text, most telling lines only'), package: S('Package it comes from, with the version in use, e.g. "next@16.1.0" or "pypi:pydantic==2.9"'), context: S('What was being done, in a few words') }, ['error']),
  version_docs: def('version_docs', 'Read the documentation of a package for the exact version the project uses, or what breaks when moving from one version to another. Use it before writing code against a library that changes often.', { package: S('With the version in use, e.g. "react-router@7", "pypi:sqlalchemy==2.0"'), question: S('What to find: the function, option or task'), from: S('For an upgrade: the version used now. The result then lists breaking changes up to the version in package') }, ['package', 'question']),
  use_page: def('use_page', 'Use a page like a person: click, fill in forms and go through the steps in a real browser, then get a picture, the errors and where it got stuck. Works on the page you made here and on sites of the user. Never pays or deletes.', { url: S('Page to open. Leave out to use the page made here'), steps: { type: 'array', description: 'In order, up to 15', items: { type: 'object', properties: { do: { type: 'string', enum: ['click', 'fill', 'choose', 'press', 'expect', 'wait', 'open'] }, on: S('Visible text, label, placeholder or CSS selector'), text: S('Text to type, option to choose, key to press, text to expect, or address to open') }, required: ['do'] } }, device: { type: 'string', enum: ['pc', 'phone'] } }, ['steps']),
  match_picture: def('match_picture', 'Compare the page you made with the picture the user wants it to look like: score, marked differences, and which element is off by how much. Call it after building from a picture, fix what it lists, and call it again until it is close. With measure: true it only measures the picture (exact positions, sizes, colours, every line of text enlarged): do that once before you build.', { measure: { type: 'boolean', description: 'true = measure the picture, compare nothing' }, url: S('Page to compare. Leave out to use the page made here'), picture: N('Which attached picture, 1 = the first (default: the latest)'), picture_url: S('Address of the picture, when it is not attached'), part: S('CSS selector, when the picture shows only this part of the page'), width: N('Screen width the picture was made at, only when the result says the size is wrong') }),
  check_security: def('check_security', 'Check code for leaked keys, injection, unlocked pages and unsafe settings, with file and line. Use it before publishing and after writing login, payment, upload or database code.', { path: S('Only this file or folder. Leave out for everything') }),
};
/** use_page ฉบับเปิดได้เฉพาะหน้าที่เพิ่งทำ (OpenDex ให้มาเอง ไม่ต้องติ๊ก use_page ใน Studio): ไม่มีช่อง url จึงไปเว็บอื่นไม่ได้ */
export const TRY_PAGE = (({ url: _, ...rest }) => def('try_page', 'Try the page you wrote in this reply like a person: click, fill in forms and go through the steps in a real browser, then get a picture, the errors and where it got stuck. Nothing is sent to the outside. Use it once the page has buttons, forms or menus that must work.', rest, ['steps']))(DEFS.use_page.function.parameters.properties);
export const DEV_NAMES = Object.keys(DEFS);
/** นิยามเครื่องมือที่ใช้ได้ตอนนี้ · want = ชื่อที่ต้องการ (ไม่ใส่ = ทั้งหมด) · ที่ต้องใช้เบราว์เซอร์จะหายไปเมื่อไม่มี */
export const devTools = (env, want = DEV_NAMES) => DEV_NAMES.filter(n => want.includes(n) && (env.BROWSER || !['use_page', 'match_picture'].includes(n))).map(n => DEFS[n]);

const RUN = { find_fix: findFix, version_docs: versionDocs, use_page: usePage, match_picture: matchPicture, check_security: checkSecurity };
/** ทำเครื่องมือหนึ่งตัว · ไม่โยน error ออกไป: ล้มเหลว = ok:false พร้อมข้อความให้ AI ทำงานต่อได้ */
export async function runDevTool(name, args, ctx) {
  if (!RUN[name]) return { ok: false, result: 'Error: this tool is not available here.', label: name };
  try { return await RUN[name](args && typeof args === 'object' ? args : {}, ctx); }
  catch (e) { console.log('devtool', name, String(e?.message || e).slice(0, 200)); return { ok: false, result: 'Error: the tool failed just now. Go on without it.', label: name }; }
}
