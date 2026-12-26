// เครื่องมือ run_steps: โมเดลเขียนโปรแกรมสั้น ๆ เรียกเครื่องมืออ่านหลายตัวในครั้งเดียว แล้วส่งกลับเฉพาะสิ่งที่ต้องใช้ (งานเดิม 10 รอบเหลือรอบเดียว ผลดิบไม่เข้า context)
// โค้ดรันในกล่องปิดของ toolbox.js: ไม่มีเน็ต ไม่มี binding · fetch ที่กล่องได้ไปคือฟังก์ชันของเรา ชื่อเครื่องมืออยู่ในช่อง url ทุกครั้งที่เรียกจึงผ่านกฎและบันทึกการตัดสินเดียวกับเรียกตรง (ai.js)
import { limited } from './core.js';
import { boxRun } from './toolbox.js';

/** ตัวที่เรียกจากในโปรแกรมได้ นอกจากแอปและ API ที่อ่านอย่างเดียว */
export const STEP_READS = ['web_search', 'web_fetch', 'check_package', 'find_fix', 'version_docs'];
const CALLS = 30, AT_ONCE = 4, OUT = 16000, STEPS_MS = 120e3, MONTH = 30 * 864e5;
// โค้ดที่ไม่ซ้ำกัน 1,000 ชุดต่อเดือนอยู่ในค่าบริการแล้ว: หยุดก่อนถึง โมเดลยังเรียกทีละตัวได้
const PER_HOUR = 40, PER_MONTH = 900;
const word = n => String(n).replace(/\W/g, '_');

/** @param {string[]} names เครื่องมือที่เรียกได้ในรอบนี้ */
export const stepsDef = names => ({ type: 'function', function: { name: 'run_steps',
  description: `Do many look-ups in ONE call: write a short JavaScript program that calls the tools as async functions and returns only what you need. Use it when the same thing must be looked up for several items, or when one result decides the next call. Functions: ${names.map(word).join(', ')}. Each takes one object with the arguments of that tool and gives the result itself, not a response object, or throws when it fails. web_search gives [{title, url, text}]; web_fetch gives {title, url, text}, plus json (already parsed) when the page is JSON, always the whole page; the others give a string, or parsed data when the app answers with JSON. Loops, filters and Promise.all work; there is no other network. Up to ${CALLS} calls. End with return.`,
  parameters: { type: 'object', properties: { code: { type: 'string', description: 'Body of an async function, e.g. const r = await Promise.all(["A","B"].map(n => web_search({ query: n + " price 2026" }))); return r.map(x => x.slice(0, 2));' }, title: { type: 'string', description: 'What it does, in a few words, in the language of the user' } }, required: ['code'] } } });

const wrap = (code, names) => `export const tool = { name: 'run_steps' };
const soft = v => { if (v?.isJson) { delete v.isJson; v.json = JSON.parse(v.text); Object.defineProperty(v, 'text', { enumerable: false }); }
  if (v && typeof v.text === 'string' && !Array.isArray(v)) for (const [k, get] of Object.entries({ ok: () => true, status: () => 200, data: () => v.json ?? v.text, content: () => v.text, body: () => v.text })) if (!(k in v)) Object.defineProperty(v, k, { get }); return v; };
const use = (fetch, name) => async args => soft(await (await fetch(name, { method: 'POST', body: JSON.stringify(args ?? {}) })).json());
export async function run(input, { fetch: go }) {
  const fetch = undefined, ${names.map(n => `${word(n)} = use(go, ${JSON.stringify(n)})`).join(', ')};
  ${code}
}`;
const bare = code => String(code || '').replace(/^\s*```\w*\n/, '').replace(/\n```\s*$/, '');
const data = v => { if (typeof v !== 'string' || !/^\s*[[{]/.test(v)) return v; try { return JSON.parse(v); } catch { return v; } };

/** หน้าที่เปิดจากในโปรแกรม: ทั้งหน้า (ไม่เข้า context จึงไม่ต้องตัด) · JSON แปลงให้ในกล่อง (soft ด้านบน) · โมเดลชอบเขียน r.data กับ r.ok เหมือน fetch จึงอ่านได้ด้วย แต่ไม่ติดไปกับสิ่งที่ส่งกลับ */
export const PAGE_ALL = 1e6;
export function pageOut({ title, url, text, more }) {
  if (!/^\s*[[{]/.test(text)) return { title, url, text };
  if (more) throw new Error(`this JSON is longer than ${PAGE_ALL} characters. Ask for a smaller address, for example one item or one page of it`);
  try { JSON.parse(text); return { title, url, text, isJson: true }; } catch { return { title, url, text }; }
}

/** @param {(name: string, args: object) => Promise<any>} call ทำเครื่องมือหนึ่งครั้ง · โยน error = ไม่ได้ผล
 *  @param {(n: number) => void} [tick] จำนวนครั้งที่เรียกแล้ว */
export async function runSteps(env, uid, code, names, call, tick = () => {}) {
  code = bare(code); if (!code.trim()) return { ok: false, result: 'Error: code is empty.', n: 0 };
  if (await limited(env, 'steps:' + uid, PER_HOUR, 3600e3) || await limited(env, 'steps:all', PER_MONTH, MONTH)) return { ok: false, result: 'Error: run_steps is not available right now. Call the tools one by one.', n: 0 };
  const done = [], wait = []; let n = 0, busy = 0;
  const turn = async () => { if (busy < AT_ONCE) busy++; else await new Promise(r => wait.push(r)); }, free = () => { const next = wait.shift(); if (next) next(); else busy--; };
  const net = async (op, json) => {
    let q = {}; try { q = JSON.parse(json); } catch { /* ตอบ error ด้านล่าง */ }
    if (op !== 'fetch' || !names.includes(q.url)) return JSON.stringify({ error: 'this tool is not available here' });
    if (n >= CALLS) return JSON.stringify({ error: `more than ${CALLS} calls in one program` });
    n++; tick(n); let args = {}; try { args = JSON.parse(q.body || '{}'); } catch { /* ไม่มีอาร์กิวเมนต์ */ }
    const brief = `${q.url}(${JSON.stringify(args).slice(0, 120)})`; await turn();
    try { const v = data(await call(q.url, args && typeof args === 'object' ? args : {})); done.push(brief); return JSON.stringify({ status: 200, type: 'application/json', text: JSON.stringify(v ?? null) }); }
    catch (e) { return JSON.stringify({ error: `${brief}: ${String(e?.message || e).slice(0, 400)}` }); }
    finally { free(); }
  };
  const r = await boxRun(env, uid, wrap(code, names), {}, net, STEPS_MS).catch(e => ({ ok: false, error: e.message })), logs = r.logs?.length ? `\nPrinted:\n${r.logs.join('\n')}` : '';
  if (!r.ok) return { ok: false, n, result: `Error: ${r.error}\n${done.length ? `Calls that worked before it: ${done.slice(0, 12).join('; ')}` : 'No call worked before it.'}${logs}`.slice(0, 6000) };
  if (r.v == null && !logs) return { ok: false, n, result: 'Error: the program returned nothing. End it with return.' };
  const text = typeof r.v === 'string' ? r.v : r.v == null ? '' : JSON.stringify(r.v, null, 1);
  return { ok: true, n, result: (text.length > OUT ? text.slice(0, OUT) + `\n[cut: ${text.length - OUT} more characters. Return less: only the fields and lines you need.]` : text) + logs };
}
