// หลังบ้าน → System prompt: ดู แก้ ปิด ย้อนกลับ และดูข้อความที่โมเดลได้รับจริง (เฉพาะแอดมินหลัก)
// บันทึกผ่าน savePiece (promptstore.js) ทางเดียว กฎทุกข้อตรวจที่นั่น · ตัวอย่างใช้ compose() ตัวเดียวกับที่แชตใช้ ที่เห็นจึงเป็นที่ส่งจริง (tests/promptadmin.test.mjs เทียบกับคำขอจริง)
import { AGENT_NOTE, LEAD_NOTE, TEAM_MAX } from './agent.js';
import { slug } from './api.js';
import { IMG_NOTE, TASK_SYS, TUTOR_SYS, familyHint, imagePrompt, isAbliterated, isUncenAny, localOf, localSys, localVars } from './ai.js';
import { ZIP_SYS } from './attach.js';
import { PLAN_NOTE, nativeTools } from './codetools.js';
import { CHAT_DISPLAY, SYSTEM_CODE, chatSystem, dayLine, err, estTokens, json } from './core.js';
import { HARD_LINE, LAYERS, PIECES, PLACES, baseText, compose, joined, pieceOf } from './layers.js';
import { MAX_TEXT, baseMoved, keyOf, loadPrompts, logCounts, logRow, pieceLog, savePiece, setUncen, strays } from './promptstore.js';
import { oldAgent } from './oldagent.js';
import { CODE_IMAGE, buildPrompt, chatPrompt, codePrompt, isUncen, writePrompt } from './prompts.js';
import { webSkills } from './skills.js';

// ---------- คำอธิบายบนหน้า ----------
const CHATS = ['chat', 'typed'], CODES = ['code', 'codetyped'], MODEL_CODE = [...CODES, 'lead'];
/** เครื่องมือที่ทำให้ข้อความเปลี่ยน (ทุกชื่อที่ชิ้นไหนก็ตามอ้างใน need ยกเว้นชิ้นที่ใช้เฉพาะใน Agent: ดู agentTools) · g = พวกที่ใช้ข้อความชิ้นเดียวกัน หน้าเว็บรวมเป็นช่องเดียว */
export const TOOLS = [
  ['web_search', 'ค้นเว็บ'], ['web_fetch', 'เปิดลิงก์'], ['run_python', 'รัน Python'], ['create_file', 'ทำไฟล์เอกสาร'], ['artifact', 'หน้าเว็บในแชต (Artifact)'], ['generate_image', 'สร้างรูป'], ['save_memory', 'จำเรื่องของลูกค้า'], ['search_chats', 'ค้นแชตเก่า'], ['try_sql', 'ลอง SQL'],
  ['check_sheet', 'ตรวจไฟล์ Excel', 1], ['compare_docs', 'เทียบเอกสาร', 1], ['thai_money', 'ภาษีและสินเชื่อ', 1], ['make_bill', 'ใบเสนอราคาและใบเสร็จ', 1], ['make_schedule', 'ตารางเวร', 1], ['best_plan', 'แผนที่คุ้มที่สุด', 1], ['pdf_kit', 'จัดการ PDF', 1], ['make_dashboard', 'แดชบอร์ดจาก Excel', 1], ['check_refs', 'ตรวจบรรณานุกรม', 1], ['survey_stats', 'สถิติแบบสอบถาม', 1], ['join_sheets', 'รวมไฟล์ Excel', 1], ['mail_merge', 'เอกสารหลายฉบับจากแม่แบบ', 1], ['format_thesis', 'จัดรูปเล่ม', 1],
].map(([id, n, g]) => ({ id, n, ...(g ? { g } : {}) }));
/** เครื่องมือที่สถานที่นั้นมีตามปกติ (ที่ไม่อยู่ในนี้ = ข้อความไม่ขึ้นกับเครื่องมือ) */
export const USUAL = { chat: ['web_search', 'web_fetch', 'run_python', 'create_file', 'artifact', 'save_memory', 'search_chats'], dex: ['web_search', 'web_fetch'], write: ['web_search'] };
/** สถานการณ์ที่ลองได้ · plain = มีผลเฉพาะโมเดลทั่วไป (สาย Uncen ไม่มีที่ปรึกษาและไม่ได้กฎที่เก็บไว้) */
export const SITS = [
  { id: 'pics', n: 'เปิดระบบสร้างรูป', at: ['typed', ...CODES, 'dex'] }, { id: 'three', n: 'งาน 3 มิติ', at: CODES }, { id: 'linked', n: 'ลูกค้าต่อแอปไว้', at: ['typed'] },
  { id: 'local', n: 'เปิดในแอปคอม', at: ['typed', ...CODES] }, { id: 'zip', n: 'แนบโปรเจกต์เป็น zip', at: CHATS }, { id: 'srv', n: 'พูดถึงเซิร์ฟเวอร์หรือฐานข้อมูล', at: ['chat', 'typed'] }, { id: 'plan', n: 'โหมดวางแผน', at: CODES }, { id: 'task', n: 'โหมดงาน', at: CHATS }, { id: 'tutor', n: 'โหมดติวเตอร์', at: CHATS },
  { id: 'alone', n: 'งาน Agent เบื้องหลัง', at: ['codetyped'] }, { id: 'advisor', n: 'เปิดที่ปรึกษา', at: ['chat', 'code'], plain: 1 }, { id: 'rules', n: 'มีกฎที่ลูกค้าเก็บไว้', at: [...CHATS, ...CODES], plain: 1 },
  { id: 'cloud', n: 'เครื่องคลาวด์', at: ['agent'] }, { id: 'papers', n: 'งานเอกสาร ไม่ใช่โค้ด', at: ['agent'] }, { id: 'helper', n: 'ผู้ช่วยค้น', at: ['agent'] },
];
export const KINDS = [['', 'คุยทั่วไป'], ['visual', 'สร้างหน้าเว็บ เกม งานภาพ'], ['program', 'เขียนโปรแกรม'], ['fix', 'แก้โค้ดที่ใช้ไม่ได้'], ['write', 'เขียนโพสต์ อีเมล บทความ'], ['story', 'แต่งนิยายและเรื่องสั้น'], ['translate', 'แปลภาษา'], ['learn', 'ทำโจทย์ อธิบาย']].map(([id, n]) => ({ id, n }));
/** ส่งเมื่อไร: ของชิ้นที่มีเงื่อนไขใน when (ชิ้นที่ดูจากเครื่องมือเขียนจาก need ให้เอง) */
export const WHEN = {
  'place.agent.where': 'Agent ทำงานบนคอมของลูกค้า (แอปคอมและโปรแกรมในเทอร์มินัล)', 'place.agent.blind': 'Agent ที่ไม่มีเบราว์เซอร์ให้เปิดหน้าเว็บดู (โปรแกรมในเทอร์มินัล)', 'place.agent.cloud': 'Agent ทำงานบนเครื่องคลาวด์', 'place.agent.team': 'Agent ตัวหลักในที่ที่ส่งผู้ช่วยได้ (แอปคอม และงานเอกสารบนคลาวด์)', 'place.agent.code': 'Agent ตัวหลักในงานโค้ด', 'core.reader': 'ทุกคำตอบที่ลูกค้าเป็นคนอ่าน (ผู้ช่วยค้นของ Agent ไม่ได้รับ)',
  'core.now': 'คำขอที่ค้นเว็บไม่ได้', 'place.code.run': 'มีคนนั่งดูอยู่ (ไม่ใช่งาน Agent เบื้องหลัง)', 'place.code.ask': 'มีคนนั่งดูอยู่ (ไม่ใช่งาน Agent เบื้องหลัง)', 'place.code.image': 'เปิดระบบสร้างรูปไว้ในหลังบ้าน',
  'tools.use': 'คำขอนั้นมีเครื่องมืออย่างน้อยหนึ่งตัว', 'tools.now': 'มีเครื่องมืออย่างน้อยหนึ่งตัว และข้อความเฉพาะรุ่นยังไม่ได้พูดเรื่องนี้', 'tools.none.job': 'งานที่ไม่ได้เครื่องมือเลย', 'tools.pic.typed': 'เปิดระบบสร้างรูปไว้ แต่คำขอนั้นไม่มีเครื่องมือสร้างรูป',
  'tools.none': 'โมเดลไม่มีเครื่องมือ และลูกค้าไม่ได้ต่อแอปหรือเปิดในแอปคอม', 'tools.linked': 'โมเดลเรียกเครื่องมือเองไม่ได้ แต่ลูกค้าต่อแอปหรือเปิดในแอปคอมอยู่',
  'model.claude.code': 'โมเดล Claude ที่ช่อง Code prompt ว่าง', 'model.gemini.code': 'โมเดล Gemini ที่ช่อง Code prompt ว่าง', 'model.gpt.code': 'โมเดล ChatGPT ที่ช่อง Code prompt ว่าง', 'model.open.code': 'โมเดลเปิด (DeepSeek, Qwen, Kimi, GLM) ที่ช่อง Code prompt ว่าง', 'model.any.code': 'Grok และตระกูลอื่นที่ช่อง Code prompt ว่าง', 'model.typed.code': 'ช่อง Code prompt ของโมเดลว่าง',
  'model.opus.agent': 'โมเดลที่ชื่อมีคำว่า Opus หรือ Fable', 'model.sonnet.agent': 'โมเดลที่ชื่อมีคำว่า Sonnet', 'model.gpt.agent': 'โมเดล ChatGPT', 'model.gemini.agent': 'โมเดล Gemini', 'model.open.agent': 'โมเดลเปิด (DeepSeek, Qwen, Kimi, GLM) และ Grok',
  'model.lang': 'ทุกคำขอที่ไปโมเดลหมวด uncen หรือรุ่นที่ถอดตัวกรอง รวม API และงานเบื้องหลัง', 'model.own': 'โมเดลที่กรอกช่อง System prompt หรือ Code prompt ไว้',
  'task.visual': 'ลูกค้าสั่งให้สร้างหน้าเว็บ เกม แอนิเมชัน หรือแดชบอร์ด', 'task.write': 'ลูกค้าสั่งให้เขียนโพสต์ อีเมล บทความ หรือเรียงความ', 'task.story': 'ลูกค้าสั่งให้แต่งนิยาย เรื่องสั้น นิทาน ฉาก หรือบทละคร', 'task.translate': 'ลูกค้าสั่งให้แปล', 'task.learn': 'ลูกค้าถามโจทย์ การบ้าน หรือขอให้อธิบาย', 'task.fix': 'ลูกค้าส่งโค้ดที่ใช้ไม่ได้หรือข้อความ error', 'task.program': 'ลูกค้าสั่งให้เขียนโปรแกรมหรือสคริปต์', 'task.three': 'ข้อความของลูกค้าพูดถึงงาน 3 มิติ', 'task.three.check': 'ข้อความของลูกค้าพูดถึงงาน 3 มิติ',
  'task.page.server': 'สั่งทำหน้าเว็บ และพูดถึงเซิร์ฟเวอร์ ฐานข้อมูล หรือภาษาฝั่งเซิร์ฟเวอร์ด้วย', 'note.zip': 'ลูกค้าแนบโปรเจกต์เป็นไฟล์ zip', 'note.plan': 'ลูกค้าเปิดโหมดวางแผน', 'note.local.chat': 'แชตที่เปิดในแอปคอมและผูกโฟลเดอร์ไว้', 'note.local.code': 'โปรเจกต์ที่ผูกกับโฟลเดอร์ในแอปคอม', 'note.task': 'ลูกค้าเปิดโหมดงาน', 'note.tutor': 'ลูกค้าเปิดโหมดติวเตอร์', 'note.alone': 'งาน Agent เบื้องหลัง', 'note.advisor': 'ลูกค้าเปิด /advisor', 'note.rules': 'ลูกค้ามีกฎที่เก็บไว้จากงานก่อน',
};
/** ช่องที่ระบบใส่ค่าจริงให้ */
export const VARS = { day: 'วันที่ของวันนี้ตามเวลาไทย', root: 'โฟลเดอร์ที่ลูกค้าเลือก', os: 'ระบบของเครื่องลูกค้า', max: 'จำนวนลูกทีมสูงสุด', own: 'ข้อความจากหน้าโมเดล', exact: 'ชื่อเครื่องมือเฉพาะงานที่คำขอนั้นมี', eg: 'ตัวอย่างชื่อไฟล์', deliver: 'วิธีส่งหน้าเว็บให้ลูกค้า (Artifact หรือบล็อก html)', folder: 'โฟลเดอร์ที่ผูกไว้', local: 'คำสั่ง MCP และคำสั่งหน้าจอที่เครื่องนั้นมี', screen: 'กติกาควบคุมหน้าจอ (ว่างเมื่อไม่ได้เปิด)', apps: 'รายชื่อเครื่องมือ MCP ในเครื่อง (ว่างเมื่อไม่มี)', advisor: 'ชื่อโมเดลที่ปรึกษา', first: 'สิ่งที่ต้องทำก่อนถามที่ปรึกษา', rules: 'กฎของลูกค้า บรรทัดละข้อ' };
const LOCKED = { 'core.adult': 'ประโยคนี้มีกฎเรื่องเด็กอยู่ด้วย เป็นคำที่เจ้าของอนุมัติไว้ จึงแก้และปิดจากหลังบ้านไม่ได้', 'core.hard': 'กฎเรื่องเด็กต้องไปกับทุกคำขอของโมเดล Uncen จึงแก้และปิดไม่ได้', 'model.own': 'ข้อความนี้มาจากช่อง System prompt และ Code prompt ของแต่ละโมเดล แก้ที่หน้าโมเดล' };
const APP_NOTE = 'Agent ในแอปคอมและเครื่องคลาวด์รับข้อความที่แก้ตอนเริ่มงานใหม่ ช้าสุดประมาณ 10 นาทีหลังบันทึก แอปคอมรุ่นเก่าใช้ข้อความที่มากับแอปจนกว่าจะอัปเดต'; // promptsync.js ถามไม่เกินทุก 10 นาที
const whenOf = p => WHEN[p.id] || (p.need && String(p.at) === 'agent' ? 'Agent ตัวหลัก (ผู้ช่วยค้นมีแค่เครื่องมืออ่าน จึงไม่ได้รับ)' : p.need ? 'คำขอนั้นมีเครื่องมือ ' + (p.need.length > 3 ? 'เฉพาะงานอย่างน้อยหนึ่งตัว' : p.need.map(n => TOOLS.find(t => t.id === n)?.n || n).join(' หรือ ')) : '');

/** หนึ่งฉบับของชิ้น (โมเดลทั่วไป หรือ Uncen): ค่าเดิม และที่แก้ไว้ */
const side = (p, edits, uncen, n) => { const base = baseText(p, uncen), k = keyOf(p, uncen), e = p.lock ? null : edits[k]; return { key: k, base: base || '', tok: estTokens(e ? (e.off ? '' : e.text) : base), base_tok: estTokens(base), ...(e ? { edit: { ...(e.off ? { off: 1 } : { text: e.text }), at: e.at || 0 }, ...(baseMoved(p, e, uncen) ? { moved: 1 } : {}) } : {}), ...(n[k] ? { log: n[k] } : {}) }; };
const pieceRow = (p, edits, n) => ({ id: p.id, l: p.l, n: p.n, ...(p.h ? { h: p.h } : {}), ...(p.d ? { d: p.d } : {}), at: p.at, when: whenOf(p), ...(p.late ? { late: 1 } : {}), ...(p.need ? { need: p.need } : {}), ...(p.lock ? { lock: LOCKED[p.id] || 'ชิ้นนี้ล็อกไว้' } : {}), vars: (p.v || []).map(v => ({ v, n: VARS[v] || v })),
  // a = โมเดลทั่วไป (null = ไม่มีฉบับนี้) · u = Uncen (ไม่มี = ใช้ข้อความเดียวกันทุกโมเดล)
  a: p.t == null ? null : side(p, edits, false, n), ...(p.u !== undefined ? { u: side(p, edits, true, n) } : {}) });

async function list(env) {
  const [P, n, ms, pics] = await Promise.all([loadPrompts(env, Date.now(), true), logCounts(env), env.DB.prepare("SELECT id,name,api_model,provider,tools,cats,active,sys_prompt,code_prompt FROM models WHERE provider NOT IN ('image','embedding') ORDER BY active DESC, sort, id").all().then(r => r.results), imagePrompt(env, true)]);
  return { layers: LAYERS, places: PLACES.map(p => (p.id === 'agent' ? { ...p, note: APP_NOTE } : p)), pieces: PIECES.map(p => pieceRow(p, P.edits, n)), max: MAX_TEXT, tools: TOOLS, usual: USUAL, sits: SITS, kinds: KINDS, pics: !!pics, uncen: P.uncen, strays: strays(P.edits),
    models: ms.map(m => ({ id: m.id, name: m.name, uncen: isUncenAny(m), native: nativeTools(m), sys: !!m.sys_prompt?.trim(), code: !!m.code_prompt?.trim(), ...(m.active ? {} : { off: 1 }) })) }; // บอกแค่ว่ามีข้อความของตัวเองหรือไม่ ไม่ส่งตัวข้อความ
}

// ---------- ข้อความที่โมเดลได้รับจริง ----------
const LOCAL = localOf({ os: 'win32', folder: 'งานของลูกค้า' });
/** Agent เลือกเครื่องมือเองไม่ได้: ตัวหลักมีครบทุกตัว · ผู้ช่วยค้นมีแค่เครื่องมืออ่าน (SUB_TOOLS ใน desktop/agenttools.js) · งานโค้ดบนคลาวด์ส่งผู้ช่วยไม่ได้ */
export const READS = ['read_file', 'code_map', 'list_dir', 'glob', 'grep', 'git_inspect', 'check_syntax', 'web_fetch', 'web_search', 'script'];
const agentTools = sit => new Set(sit.helper ? READS : [...READS, ...PIECES.filter(p => p.at.includes('agent')).flatMap(p => p.need || [])].filter(n => n !== 'task' || !sit.cloud || sit.papers));
/** ชุดเดิมของสาย Uncen → [ก่อนส่วนของลูกค้า, หลังส่วนของลูกค้า] · ทุกท่อนมาจากฟังก์ชันเดียวกับที่ buildSystem (ai.js) และ agent.js ใช้ */
function oldUncen(place, m, { day, have, kind, sit, local, vars }) {
  if (place === 'agent') return oldAgent({ ...vars, model: slug(m), code: !sit.papers, helper: sit.helper });
  const say = sit.three ? 'three.js' : '', uncen = isUncen(m), own = m.sys_prompt?.trim() ? '\n\n' + m.sys_prompt.trim() : '', pic = k => (sit.pics ? IMG_NOTE[k] : '');
  const modes = code => (code && sit.plan ? PLAN_NOTE : '') + localSys(local, code) + (!code && sit.task ? TASK_SYS : '') + (!code && sit.tutor && !m.sys_prompt ? TUTOR_SYS : ''), zip = sit.zip ? ZIP_SYS : '';
  if (place === 'write' || place === 'talk') return [writePrompt({ day, kind: place, have, uncen }) + own, ''];
  if (place === 'lead') return [SYSTEM_CODE + '\n\n' + LEAD_NOTE, ''];
  if (place === 'code') return [codePrompt(m, say), (sit.pics ? CODE_IMAGE : '') + modes(true)];
  if (place === 'codetyped') return [SYSTEM_CODE + '\n\n' + (m.code_prompt?.trim() || familyHint(m)) + webSkills(say), pic('code') + (sit.alone ? '\n\n' + AGENT_NOTE : modes(true))];
  if (place === 'dex' && !nativeTools(m)) return [chatSystem(m, { tools: false }) + own, pic('chat')];
  if (place === 'typed') return [chatSystem(m, { tools: !!sit.linked || (!!local && nativeTools(m)) }) + own + buildPrompt(kind, { art: false }), pic('chat') + zip + modes(false)];
  return [chatPrompt({ day, have, dex: place === 'dex', display: CHAT_DISPLAY, uncen }) + own + (place === 'dex' ? '' : buildPrompt(kind, { art: have.has('artifact') })), place === 'dex' ? pic('chat') : zip + modes(false)];
}
/** b = { place, model_id, tools, kind, sit, drafts: [{ id, uncen, text | off | reset }] } → ข้อความเรียงตามที่ส่ง พร้อมชั้นและ token (ประมาณ) */
export async function preview(env, b = {}) {
  const place = b.place, m = await env.DB.prepare('SELECT * FROM models WHERE id=?').bind(+b.model_id || 0).first();
  if (!PLACES.some(p => p.id === place)) return { error: 'ไม่พบสถานที่นี้' }; if (!m) return { error: 'ไม่พบโมเดลนี้' };
  const agent = place === 'agent', P = await loadPrompts(env, Date.now(), true), uncen = agent ? /uncen|abliterat/i.test(slug(m)) : isUncenAny(m), sit = Object.fromEntries(SITS.filter(s => b.sit?.[s.id] && s.at.includes(place) && !(uncen && s.plain)).map(s => [s.id, true])), have = agent ? agentTools(sit) : new Set((Array.isArray(b.tools) ? b.tools : []).map(String).filter(n => TOOLS.some(t => t.id === n))), kind = CHATS.includes(place) && KINDS.some(k => k.id === b.kind) ? b.kind : '', day = dayLine(Date.now()), local = sit.local ? LOCAL : null, edits = { ...P.edits };
  if (!agent && !(place in USUAL)) have.clear();
  for (const d of Array.isArray(b.drafts) ? b.drafts.slice(0, PIECES.length * 2) : []) { // ร่างที่ยังไม่บันทึก: ใช้เฉพาะในตัวอย่าง
    const p = pieceOf(d?.id); if (!p || p.lock || (d.uncen && p.u === undefined)) continue; const k = keyOf(p, d.uncen);
    if (d.reset) delete edits[k]; else edits[k] = d.off ? { off: 1 } : { text: String(d.text ?? '').slice(0, MAX_TEXT) };
  }
  const vars = { max: TEAM_MAX, root: sit.cloud ? '(โฟลเดอร์ของงาน)' : '(โฟลเดอร์ที่ลูกค้าเลือก)', os: sit.cloud ? '(เครื่อง Linux บนคลาวด์)' : '(ระบบของเครื่องลูกค้า)' };
  const c = { uncen, m: agent ? { name: sit.helper ? '' : slug(m) } : m, cloud: sit.cloud, helper: sit.helper, code: !sit.papers, day, have, edits, own: MODEL_CODE.includes(place) ? m.code_prompt : m.sys_prompt, kind, srv: sit.srv, three: sit.three, pics: sit.pics && CODES.includes(place), picBlock: sit.pics && !have.has('generate_image') && !CODES.includes(place), linked: sit.linked || !!local, alone: sit.alone, vars };
  const late = compose(place, { ...c, ...sit, local, vars: { ...localVars(local), advisor: '(โมเดลที่ปรึกษา)', first: CODES.includes(place) ? 'Read the files you need, think briefly, then ask before you write the solution' : 'Think briefly, then ask before you work everything out', rules: '- (กฎที่ลูกค้าเก็บไว้)' } }, true);
  const top = compose(place, c), say = joined(top) + (late.length ? '\n\n' + joined(late) : ''), end = lastly(m, say, edits), part = x => ({ id: x.id, l: x.l, text: x.text, tok: estTokens(x.text) }), sum = l => l.reduce((n, x) => n + x.tok, 0);
  const now = { top: top.map(part), late: [...late, ...end].map(part), text: [say, ...end.map(x => x.text)].join('\n\n') }; now.tok = sum(now.top) + sum(now.late);
  let old = null;
  if (uncen) { const [a, z] = oldUncen(place, m, { day, have, kind, sit, local, vars }), tail = lastly(m, a + z, P.edits).map(x => '\n\n' + x.text).join(''); old = { a, z: (z + tail).trim(), text: a + z + tail, tok: estTokens(a + z + tail) }; }
  return { place, model: { id: m.id, name: m.name, uncen }, sit: Object.keys(sit), now, old, uncen_on: P.uncen, ...(agent ? { note: APP_NOTE + (!uncen && isUncenAny(m) ? ' · แอปดูจากชื่อว่าโมเดลไหนเป็น Uncen ชื่อของโมเดลนี้ไม่มีคำว่า Uncen จึงได้ข้อความของโมเดลทั่วไป บวกกฎเรื่องเด็ก' : '') } : {}) };
}
/** ที่ callModelRaw (ai.js) เติมตอนส่งถึงผู้ให้บริการ: กฎเรื่องเด็กของ Uncen เมื่อยังไม่มี และกฎภาษาของโมเดลที่ถอดตัวกรอง */
function lastly(m, say, edits) {
  const out = []; if (isUncenAny(m) && !say.includes(HARD_LINE)) out.push({ id: 'core.hard', l: 'core', text: HARD_LINE });
  const p = pieceOf('model.lang'), e = edits[p.id], t = e ? (e.off ? '' : e.text) : p.t; if (isAbliterated(m) && !['anthropic', 'responses'].includes(m.provider) && t) out.push({ id: p.id, l: p.l, text: t });
  return out;
}

// ---------- เส้นทาง ----------
export async function promptAdmin(req, env, path, url, M, me, audit) {
  const op = path.slice('/api/admin/prompts'.length).replace(/^\//, ''), b = M === 'POST' ? await req.json().catch(() => null) || {} : null;
  if (!op && M === 'GET') return json(await list(env));
  if (op === 'log' && M === 'GET') return json(await pieceLog(env, String(url.searchParams.get('piece') || '')));
  if (M !== 'POST') return err('not found', 404);
  if (op === 'preview') { const r = await preview(env, b); return r.error ? err(r.error) : json(r); }
  if (op === 'uncen') { await setUncen(env, me.id, !!b.on); await audit('uncen prompt set', { on: !!b.on }); return json({ ok: true, uncen: !!b.on }); }
  if (op !== 'save' && op !== 'back') return err('not found', 404);
  let { id, uncen } = b, o = { text: b.text, off: !!b.off, reset: !!b.reset };
  if (op === 'back') { // ย้อนกลับไปใช้ฉบับที่เคยบันทึก: ผ่านการตรวจชุดเดียวกับการแก้
    const r = await logRow(env, +b.log || 0); if (!r || !['edit', 'off', 'reset'].includes(r.act)) return err('ไม่พบฉบับนี้ในประวัติ', 404);
    uncen = r.piece.endsWith('@uncen'); id = r.piece.replace(/@uncen$/, ''); o = { text: r.text, off: r.act === 'off', reset: r.act === 'reset' };
  }
  const p = pieceOf(id); uncen = !!uncen;
  if (p && b.seen !== undefined) { const at = (await loadPrompts(env, Date.now(), true)).edits[keyOf(p, uncen)]?.at || 0; if (at !== +b.seen) return json({ error: 'ชิ้นนี้ถูกแก้จากที่อื่นหลังจากที่เปิดหน้านี้ ข้อความที่พิมพ์ไว้ยังอยู่ โหลดฉบับล่าสุดก่อนบันทึก', stale: true }, 409); }
  const r = await savePiece(env, me.id, id, o, uncen); if (r.error) return err(r.error);
  await audit('edit system prompt', { piece: keyOf(p, uncen), act: r.act });
  const [P, n] = await Promise.all([loadPrompts(env, Date.now(), true), logCounts(env)]);
  return json({ ok: true, act: r.act, piece: pieceRow(p, P.edits, n) });
}
