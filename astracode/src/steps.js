// ขั้นตอนที่ AI ทำจริงระหว่างตอบ: ส่งให้หน้าเว็บทั้งตอนเริ่มและตอนจบของทุกขั้น แล้วเก็บไว้กับคำตอบ
// { id, k, q, g, st: run|ok|bad|ask|off, n, hosts, app, at, ms } · k = ชนิดของขั้น ป้ายไทย/อังกฤษอยู่ฝั่งหน้าเว็บ (public/steps.js) → messages.work
// รายละเอียดที่เปิดดูได้: a = คำสั่งที่ AI ส่ง { ช่อง: ค่า } · r = ผลที่ AI ได้กลับมา (rn = ความยาวเต็มเมื่อตัด) · l = หน้าเว็บที่เจอ [[ชื่อ, ลิงก์]] · p = ภาพหน้าจอ → messages.work_log
// g = ลำดับช่วงข้อความ (จำนวนตัวคั่น \u2063\u2063 ก่อนหน้า) หน้าเว็บจึงวางขั้นตอนไว้ถูกที่ระหว่างข้อความ
export const SEG = '\u2063\u2063';
const MAX = 120, clip = (s, n = 160) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const hostName = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
export const hostsOf = list => [...new Set((list || []).map(x => hostName(x.url)).filter(Boolean))].slice(0, 8);
// หัวข้อของความคิด: หัวข้อตัวหนาล่าสุด หรือบรรทัดล่าสุด (แบบเดียวกับ thinkTopic ในหน้าเว็บ)
export const topicOf = s => { const t = String(s || ''), h = [...t.matchAll(/\*\*([^*\n]{3,90})\*\*/g)]; if (h.length) return h.at(-1)[1].trim(); return t.replace(/\*\*/g, '').split(/\n+/).map(x => x.trim()).filter(x => x.length > 3).at(-1)?.slice(0, 120) || ''; };

const T = {
  web_search: ['search', 'query'], web_fetch: ['open', 'url'], read_file: ['read', 'path'], list_dir: ['list', 'path'], glob: ['find', 'pattern'], grep: ['find', 'pattern'], grep_files: ['find', 'pattern'],
  edit_file: ['edit', 'path'], write_file: ['write', 'path'], delete_file: ['del', 'path'], code_map: ['map', 'find'], run_tests: ['tests'], change_all: ['all'], artifact: ['page', 'title'], create_file: ['file', 'filename'], run_python: ['python'], generate_image: ['image', 'prompt'],
  generate_video: ['video', 'prompt'], make_model: ['make3d', 'name'], check_scene: ['scene', 'url'], find_model: ['lib3d', 'find'], shrink_model: ['glb', 'file'], print_file: ['print3d', 'part'], adult_media: ['image'], save_memory: ['mem', 'text'], search_chats: ['chats', 'query'], list_account_files: ['list'], read_account_file: ['read'], edit_account_file: ['edit', 'note'], make_tool: ['tool'], background: ['bg', 'title'], ask_advisor: ['adv', 'question'], see_page: ['see', 'url'], check_package: ['pkg'], find_fix: ['fix', 'error'], version_docs: ['docs', 'package'], use_page: ['use', 'url'], try_page: ['use'], run_steps: ['many', 'title'], start_helper: ['helper', 'task'], match_picture: ['match', 'url'], check_security: ['sec', 'path'], try_sql: ['sql'], try_api: ['api'], compare_pages: ['pics'], page_speed: ['speed', 'url'], site_errors: ['errs', 'site'], check_sources: ['cite'], site_style: ['style', 'url'], stress_page: ['stress', 'url'], try_people: ['people', 'url'], webhook_box: ['hook', 'name'], try_migration: ['mig'], api_docs: ['manual'], connectors: ['app'],
  check_sheet: ['sheet'], compare_docs: ['cmp', 'new'], fill_form: ['form', 'form'], make_bill: ['bill'], thai_money: ['money'], thai_law: ['law', 'law'], make_schedule: ['rota', 'title'], best_plan: ['best', 'title'], quiz: ['quiz', 'subject'], product_photo: ['photo', 'title'], check_slides: ['deck', 'file'], edit_word: ['word', 'file'], pdf_kit: ['pdf'], make_dashboard: ['dash', 'title'], check_refs: ['refs', 'file'], mail_merge: ['merge', 'template'], survey_stats: ['stats'], join_sheets: ['join', 'title'], format_thesis: ['thesis', 'file'],
};
const cut = (v, n) => { const s = typeof v === 'string' ? v : JSON.stringify(v, null, 1) ?? ''; return s.length > n ? s.slice(0, n) + '…' : s; };
/** คำสั่งที่ AI ส่งให้เครื่องมือ ย่อให้พออ่าน (ไฟล์ยาวเก็บเฉพาะช่วงต้น) */
export const askedOf = (args = {}) => { const e = Object.entries(args && typeof args === 'object' ? args : {}).filter(([, v]) => v != null && v !== '').slice(0, 8); return e.length ? Object.fromEntries(e.map(([k, v]) => [k.slice(0, 60), cut(v, 2000)])) : undefined; };
export const pagesOf = list => (list || []).slice(0, 12).map(x => [clip(x.title || hostName(x.url), 120), String(x.url || '').slice(0, 500)]);
const RES = 4000, LOG = 160000; // ผลต่อขั้น · รวมต่อคำตอบ
/** ชนิดและรายละเอียดของเครื่องมือหนึ่งครั้ง · null = ไม่ขึ้นเป็นขั้น (รายการงานมีที่ของมันเอง) */
export function toolStep(name, args = {}) {
  if (name === 'todo_write') return null;
  if (name === 'recipes') return { k: args.action === 'save' ? 'keep' : 'recipe', q: clip(args.title || args.q || '') };
  const [k, a] = T[name] || ['app']; let q = a ? args[a] : k === 'app' && name !== 'connectors' ? name : '';
  if (/^(?:open|see|use|match|speed|scene|stress|people)$/.test(k)) q = String(q || '').replace(/^https?:\/\/(?:www\.)?/, '').replace(/\/$/, '');
  if (k === 'list' && a) q ||= '/'; if (k === 'map') q ||= args.path || ''; if (k === 'all') q = `${args.from || ''} → ${args.to || ''}`; if (k === 'pkg' && Array.isArray(args.packages)) q = args.packages.filter(x => typeof x === 'string').join(', ');
  return { k, q: clip(q) };
}
// ชื่อไฟล์หรือหัวข้อจากอาร์กิวเมนต์ที่ยังมาไม่ครบ · จำนวนบรรทัดที่เขียนไปแล้ว
const LONG = /^(?:write_file|edit_file|artifact|create_file|run_python|make_tool|edit_account_file|make_bill|make_schedule|best_plan|fill_form|quiz|product_photo|check_slides|edit_word|pdf_kit|make_dashboard|check_refs|mail_merge|survey_stats|join_sheets|format_thesis)$/;
export function writing(name, json) {
  if (!LONG.test(name) || json.length < 160) return null;
  const m = /"(?:path|title|filename|subject)"\s*:\s*"((?:[^"\\]|\\.){1,200})"/.exec(json); let q = '';
  if (m) try { q = JSON.parse(`"${m[1]}"`); } catch { /* อักขระหนีไม่ครบ */ }
  return { ...toolStep(name), q: clip(q), n: (json.match(/\\n/g) || []).length + 1 };
}

export function stepper(send, on = true, now = Date.now) {
  const all = [], log = new Map(), t0 = now(), sent = new Map(), fresh = new Map();
  const say = s => { sent.set(s.id, now()); const d = fresh.get(s.id); fresh.delete(s.id); return on ? send({ step: { ...s, ...d } }) : undefined; }; // รายละเอียดส่งครั้งเดียวตอนที่เพิ่งได้มา
  const fit = ({ a, r, l, p, ...more } = {}, s) => { // p = ภาพหน้าเว็บที่เปิดดู [[ขนาดจอ, ที่อยู่รูป]]
    const d = { ...(a && { a }), ...(l?.length && { l }), ...(p?.length && { p }), ...(r && { r: String(r).slice(0, RES), ...(String(r).length > RES && { rn: String(r).length }) }) };
    if (Object.keys(d).length) { log.set(s.id, { ...log.get(s.id), ...d }); fresh.set(s.id, { ...fresh.get(s.id), ...d }); }
    return { ...more, ...(more.q != null && { q: clip(more.q) }), ...(more.hosts && { hosts: more.hosts.slice(0, 8) }) };
  };
  return {
    all, on,
    async start(k, q = '', more = {}) { const s = { id: all.length + 1, k, q: clip(q), g: 0, st: 'run', at: now() - t0 }; Object.assign(s, fit(more, s)); if (all.length < MAX) { all.push(s); await say(s); } return s; },
    async grow(s, more, gap = 800) { if (s?.st !== 'run') return; Object.assign(s, fit(more, s)); if (s.id <= MAX && now() - (sent.get(s.id) || 0) >= gap) await say(s); },
    /** ok: true | false | 'ask' (รอผู้ใช้อนุญาต) */
    async end(s, ok = true, more = {}) { if (!s || s.st !== 'run') return; Object.assign(s, fit(more, s), { st: ok === 'ask' ? 'ask' : ok ? 'ok' : 'bad', ms: Math.max(0, now() - t0 - s.at) }); if (all.includes(s)) await say(s); },
    /** เก็บลงฐานข้อมูล: ขั้นที่ค้างอยู่ = ถูกหยุดกลางทาง */
    save: () => (on && all.length ? JSON.stringify(all.map(s => (s.st === 'run' ? { ...s, st: 'off', ms: Math.max(0, now() - t0 - s.at) } : s))) : null),
    /** รายละเอียดของทุกขั้น { เลขขั้น: { a, r, l } } · ยาวเกิน = ทิ้งผลของขั้นแรก ๆ ก่อน */
    log() {
      if (!on) return null; const o = Object.fromEntries([...log].filter(([id]) => id <= MAX)); let s = JSON.stringify(o);
      for (const id of Object.keys(o)) { if (s.length <= LOG) break; if (o[id].r) { delete o[id].r; o[id].gone = 1; s = JSON.stringify(o); } }
      return s.length > 2 ? s : null;
    },
  };
}
/** รายละเอียดที่ส่งให้หน้าเว็บและแอป: คำตอบก่อน 30 ธ.ค. 2569 เก็บข้อความที่เขียนถึง AI ("รอผู้ใช้กด" "จะขึ้นใต้คำตอบ") ไว้เป็นผลของขั้น ตัดออกตอนอ่าน · ans = ผลจริงอยู่ในคำตอบ */
const NOTE = /^(?:Sent to run in the browser\.|The image is being created and |Not run yet: Python ends |Not done yet: )/;
export function logOut(s) {
  if (!/"r":"(?:Sent to run|The image is|Not run yet|Not done yet)/.test(s || '')) return s || '{}';
  try { const d = JSON.parse(s); for (const x of Object.values(d)) if (NOTE.test(x?.r)) { if (/^(?:Sent|The)/.test(x.r)) x.ans = 1; delete x.r; delete x.rn; } return JSON.stringify(d); } catch { return '{}'; }
}
