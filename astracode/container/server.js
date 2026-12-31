// โปรแกรมในเครื่องเสมือนของ Agent บนคลาวด์: รับงาน 1 งาน → วาง ไฟล์โปรเจกต์ใน /work → วน Agent ผ่าน /v1 ด้วย key ของลูกค้า → ส่งความคืบหน้า/ผลลัพธ์ให้ Durable Object มาดึง
// ไม่มีหน้าต่างขออนุญาต (ทำเองทั้งหมด) เพราะรันในเครื่องแยกที่ทิ้งหลังจบงาน · เครื่องมือชุดเดียวกับแอป ยกเว้นจับภาพหน้าเว็บ/ผู้ช่วยค้น
const http = require('http');
const fs = require('fs/promises');
const path = require('path');
const lib = process.env.AGENT_LIB || path.join(__dirname, 'app');
const { runAgent, newWatch } = require(path.join(lib, 'agent')), { doubtText } = require(path.join(lib, 'outside'));
const { parseSwarm, runSwarm } = require(path.join(lib, 'swarm'));
const { promptSync } = require(path.join(lib, 'promptsync'));
const { oldRules, SUB_ROLE, AGENT_TOOLS, SUB_TOOLS, Workspace, agentSystem, layered, projectRules, wantsAndroid, toolsFor, toolFit, orderOf, projectMap, makeReviewer, makeChecker, rulesText } = require(path.join(lib, 'agenttools'));
const { scanFolder } = require(path.join(lib, 'localfs'));
const { CONNECTORS_TOOL, makeHub } = require(path.join(lib, 'hub'));
const { MAKE_PLUGIN_TOOL, normalizePlugin, pluginPrompt, pluginSummary } = require(path.join(lib, 'plugmake'));
const { skillIndex, VISUAL_RE, makeVisualReviewer, builtinSkills, pickHelper, pickStrong, THREE_RE, THREE_SKILL, memoryRead, memoryBlock, memoryLearn, makeAdvisor } = require(path.join(lib, 'skills'));
const COWORK_SYS = `\n\nCOWORK MODE: you are working for a non-programmer on an office task. First call todo_write with a short plan, then do the work yourself until it is done. Make deliverables as real files with make_document (.docx/.xlsx with live formulas/.pptx/.pdf) or with python (pandas, matplotlib → PNG). Use web_search / web_fetch / browser for information from the web. Use the user's connectors (tools named rmcp_..., e.g. Gmail, Google Drive/Sheets/Calendar) when the task involves their email, files or calendar; save_to_drive / email_files send finished files; look_at_image reads photos and scans; generate_image makes pictures for slides or posts. Explain progress in plain Thai when the user writes Thai; do not show code unless asked. Before deleting or overwriting the user's own uploaded files, ask with ask_user. For big research (many files or many web pages) hand parts to helpers with the task tool; several task calls in one reply run in parallel. Finish with a short summary listing the files you made.
QUALITY BAR (the user judges you by the files):
- Research: for facts and numbers, open at least 3-5 good sources (web_search then web_fetch/browser), prefer primary/official ones, note the date of each number, and cross-check numbers that matter. If sources disagree, say so.
- Reports (.docx/.pdf): a clear title (do not repeat it as the first heading), an executive summary of 3-5 bullets first, then sections with headings, short paragraphs and tables. Give tables 'widths' when one column holds long text. Put a 'note' block for disclaimers/key takeaways. Make at least one chart with python (matplotlib, Thai-safe labels or English labels, dpi 150, saved as PNG in charts/) when there are numbers over time or comparisons, and embed it with an 'image' block. End with a 'Sources' section listing title + URL + date for every source.
- Slides (.pptx): pick a theme that fits (clean, midnight, ocean, sunset, forest, mono; or the user's brand color), open with a title slide, mix layouts (section, stat for key numbers, two for comparisons, table, image for charts, quote), 3-6 short bullets per slide, details in notes.
- Spreadsheets: real formulas, a header row, sensible number formats; a summary sheet first when there are several sheets.
- Language: natural, polished Thai when the user writes Thai; keep company names, tickers and units correct.
- Video clips: when the user uploads a video and wants short clips/highlights, use video_clip (analyze → write clips/edit.json → render). Choose moments with a strong hook, keep each clip one complete idea, write captions and hashtags in the user's language, and tell the user they can open the clip editor to change times, subtitles or style.
- Before you finish, open your own output with read_document and fix anything wrong, missing or ugly. Never deliver placeholder text.`;
const ROOT = process.env.WORK || '/work';
const DRIVE = process.env.DRIVE || ''; // Kyber Box (VPS): ไดรฟ์ส่วนตัวของผู้ใช้ อยู่ถาวรทุกงาน
const DRIVE_NOTE = DRIVE ? `\n\nPERSISTENT MACHINE: this task runs on the user's own Kyber Box. Files in this task folder stay on disk between messages (including node_modules and other large folders). The user's personal drive is ${DRIVE}: it is shared by all of their tasks and kept permanently, so save things the user will want again (datasets, templates, cloned repos, virtualenvs, notes) there when it helps, and read from it when they refer to earlier work. Deliverables for this task still go in the task folder.` : '';
let OFFICE = null, BROWSER = null; // Kyber Harness: ไฟล์ออฟฟิศ + เบราว์เซอร์ (โหลดเมื่อใช้ · ถ้าไม่มีแพ็กเกจก็ทำงานต่อได้แบบไม่มีเครื่องมือนั้น)
try { OFFICE = require(path.join(lib, 'office')); } catch {}
try { BROWSER = require('./browser'); } catch {}
let CLIP = null; try { CLIP = require(path.join(lib, 'clip')); } catch {} // AI ตัดคลิป (ffmpeg) · โค้ดเดียวกับแอป Desktop
const { shExec } = require('./shexec'); let shBusy = Promise.resolve(); // เทอร์มินัลหน้า Code: ทีละคำสั่งต่อเครื่อง
const { pyExec } = require('./pyexec'); let pyBusy = Promise.resolve(); // รัน Python บนคลาวด์ (แชต/หน้า Code): ทีละงานต่อเครื่อง
const S = d => ({ type: 'string', description: d }), fnT = (name, description, properties, required = []) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });
// เครื่องมือเพิ่มของ Kyber Harness: สร้างรูป · อ่านรูป/สแกน (OCR) · ส่งไฟล์ขึ้น Drive · ส่งอีเมลแนบไฟล์ (2 อย่างหลังใช้ Google ที่ลูกค้าเชื่อมไว้บนเว็บ)
const asks = new Map(); // คำถามที่รอลูกค้าตอบ (ปุ่ม/พิมพ์ในหน้าเว็บ) id → resolve
const COWORK_TOOLS = [
  fnT('ask_user', 'Ask the user ONE question when the task is unclear or a decision is theirs (which file, which option, missing info, permission to delete/overwrite). Give 2-4 short options when you can. Waits for the answer (up to 20 minutes).', { question: S('The question, in the user\'s language'), options: { type: 'array', items: { type: 'string' }, description: '2-4 short choices (optional)' } }, ['question']),
  fnT('generate_image', 'Create a picture (illustration, banner, product shot, slide image) with the image generator and save it as a PNG in the task folder.', { prompt: S('Detailed English description'), path: S('Where to save, e.g. images/cover.png') }, ['prompt']),
  fnT('generate_video', 'Create a video clip (1080p, 4-30 s) and save it as an MP4 in the task folder. Costs a flat price per clip from the user\'s Wallet (refunded if it fails), so only when the user asked for a video. Takes 1-5 minutes.', { prompt: S('Detailed English scene description: subject, action, camera, lighting, mood'), duration: { type: 'integer', description: '4-30 seconds' }, aspect: { type: 'string', enum: ['16:9', '9:16'] }, images: { type: 'array', items: { type: 'string' }, description: 'Up to 9 reference image paths in the task folder' }, audios: { type: 'array', items: { type: 'string' }, description: 'Up to 3 reference audio paths' }, path: S('Where to save, e.g. videos/ad.mp4') }, ['prompt']),
  fnT('adult_media', 'Create an 18+ adult image or short video clip (Red Hot) and save it in the task folder, only when the user asked for adult visual content. Paid per job from the user\'s Wallet (refunded if it fails); the price depends on quality, resolution and seconds. Everyone shown must be a clearly adult fictional person: never minors, school settings or childlike looks, never a real or famous person, never non-consensual acts.', { kind: { type: 'string', enum: ['image', 'video'] }, prompt: S('Detailed English visual description'), quality: { type: 'string', enum: ['eco', 'standard', 'pro'] }, resolution: { type: 'string', enum: ['480p', '720p', '1080p'] }, duration: { type: 'integer' }, aspect: { type: 'string', enum: ['16:9', '9:16', '1:1'] }, path: S('Where to save, e.g. media/scene.mp4') }, ['kind', 'prompt']),
  fnT('remember', 'Save ONE lasting fact about this user for future Harness tasks (brand name/colors, company info, preferred style, recurring recipients, things they liked or disliked). Not for one-off task details. Never save secrets or sensitive personal data (passwords, ID/bank numbers, health, finances, religion, politics) or anything the user asked you to forget. Keep it short.', { fact: S('One short fact in the user\'s language') }, ['fact']),
  fnT('look_at_image', 'Look at an image or scanned document in the task folder (receipt, photo of a form, chart, screenshot) and get its text and description. Use it for OCR before working with the numbers.', { path: S('Image path (.png .jpg .jpeg .webp)'), question: S('What to extract, e.g. "all line items and totals as a table"') }, ['path']),
  fnT('save_to_drive', 'Upload a file from the task folder to the user\'s Google Drive (needs Google connected on the website). Office files can be converted to Google Docs/Sheets/Slides.', { path: S('File path'), convert: { type: 'boolean' } }, ['path']),
  fnT('email_files', 'Email files from the task folder as real attachments through the user\'s Gmail. Creates a DRAFT unless send=true; only send when the user clearly asked to send.', { to: S('Recipient emails, comma separated'), subject: S('Subject'), body: S('Plain text body'), paths: { type: 'array', items: { type: 'string' } }, send: { type: 'boolean' } }, ['to', 'subject', 'body']),
];
if (CLIP) COWORK_TOOLS.push(CLIP.CLIP_TOOL);
const MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', csv: 'text/csv', txt: 'text/plain', md: 'text/markdown', html: 'text/html' };
const mimeOf = p => MIME[String(p).split('.').pop().toLowerCase()] || 'application/octet-stream';
// ชื่อเครื่องมือซ้ำ = ผู้ให้บริการ AI ปฏิเสธทั้งคำขอ (400): เก็บตัวหลังสุด (เครื่องมือเฉพาะของเครื่องนี้มาทีหลัง)
const uniqueTools = list => [...new Map(list.map(t => [t.function.name, t])).values()];
const TEXTS = { site: '', key: '', get: null }; // ข้อความระบบที่แก้จากหลังบ้าน (promptsync.js): เครื่องเดียวรับได้หลายงาน แต่ละงานมี key ของตัวเอง
const prompts = o => { if (TEXTS.site !== o.site) Object.assign(TEXTS, { site: o.site, get: promptSync({ site: o.site, key: () => TEXTS.key }) }); TEXTS.key = o.key; return TEXTS.get(); };
let session = null; // Kyber Harness: บทสนทนาต่อเนื่องหลายข้อความในเครื่องเดียว { messages, ws, cowork }

let job = null; // { status: running|done|error, events, final, error, ac, before: Map }
const json = (res, code, d) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(d)); };
const body = req => new Promise((ok, no) => { const chunks = []; let len = 0, done = false; req.on('data', d => { if (done) return; len += d.length; if (len > 30e6) { done = true; no(new Error('ใหญ่เกิน')); req.destroy(); return; } chunks.push(d); }); req.on('error', e => { if (!done) { done = true; no(e); } }); req.on('end', () => { if (done) return; done = true; try { ok(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { no(e); } }); });

async function putFiles(files, before, dl) {
  for (const f of (files || []).slice(0, 1000)) {
    const p = path.resolve(ROOT, String(f.path)); if (!p.startsWith(ROOT + path.sep)) continue;
    await fs.mkdir(path.dirname(p), { recursive: true });
    if (f.url && dl) { const st = await fs.stat(p).catch(() => null); if (st && st.size === f.size) continue; const r = await fetch(f.url, { headers: { authorization: 'Bearer ' + dl } }); if (!r.ok || !r.body) continue; await require('stream/promises').pipeline(require('stream').Readable.fromWeb(r.body), require('fs').createWriteStream(p)); continue; } // สตรีมลงดิสก์ (ไฟล์ระดับ GB ไม่ต้องอยู่ในหน่วยความจำ) // ไฟล์ใหญ่ (วิดีโอ): โหลดตรงจาก R2 · มีอยู่แล้วขนาดเท่าเดิม = ข้าม
    const m = /^data:[\w/.+-]+;base64,(.*)$/s.exec(f.content || ''); await fs.writeFile(p, m ? Buffer.from(m[1], 'base64') : String(f.content ?? '')); before?.set(String(f.path), String(f.content ?? ''));
  }
}
async function start(o) {
  const follow = o.cowork && o.follow && session; // ข้อความถัดไปของงานเดิม: ใช้ไฟล์และบทสนทนาเดิมในเครื่อง
  if (!follow && !process.env.KEEP_WORK) { await fs.rm(ROOT, { recursive: true, force: true }); await fs.mkdir(ROOT, { recursive: true }); } // Kyber Box (VPS): โฟลเดอร์งานอยู่ถาวรบนดิสก์ ไม่ล้าง
  const before = new Map();
  if (follow) { await putFiles(o.files, null, o.key); return turn(o, before); }
  await putFiles(o.files, before, o.key);
  return turn(o, before);
}
let helperSeq = 0; // นับทั้งอายุเครื่อง: งาน Harness คุยต่อหลายรอบในเครื่องเดิม id ผู้ช่วยต้องไม่ชนกับรอบก่อน
async function turn(o, before) {
  const ac = new AbortController(), events = []; job = { status: 'running', events, before, ac, final: '', error: null, cowork: !!o.cowork };
  const replay = async () => { if (!o.cowork || !BROWSER) return; BROWSER.takeEnd(); const rp = await BROWSER.replayMake(ROOT).catch(() => null); if (rp) events.push({ type: 'video', path: rp, t: Date.now() }); }; // วิดีโอย้อนหลังของสิ่งที่ AI ทำในเบราว์เซอร์
  let text = ''; // รวมตัวหนังสือที่สตรีมมาเป็นก้อนเดียว ไม่ให้เหตุการณ์บวม
  let th = ''; const flushTh = () => { if (th) { events.push({ type: 'think', text: th.slice(0, 6000), t: Date.now() }); th = ''; } };
  // ระหว่างโมเดลคิดนานหรือสตรีมคำสั่งเขียนไฟล์ใหญ่ หน้าจอต้องเห็นว่ายังทำอยู่ · ความคิดส่งเป็นช่วง ๆ และขั้นเขียนไฟล์ขึ้นตั้งแต่รู้ชื่อไฟล์ (หน้าเว็บรวมความคิดที่ติดกันและแทนขั้นร่างด้วยตัวจริงที่ id เดียวกัน)
  const open = new Set(), closeDrafts = () => { for (const id of open) events.push({ type: 'tool_result', id, ok: false, preview: 'คำสั่งนี้ถูกตัดกลางทาง AI จะเขียนใหม่', t: Date.now() }); open.clear(); };
  const thTimer = setInterval(flushTh, o.cowork ? 15000 : 4000); // Harness เก็บเหตุการณ์แบบต่อท้ายอย่างเดียว (มีเพดานจำนวน) จึงส่งห่างกว่า ac.signal.addEventListener('abort', () => clearInterval(thTimer));
  const onEvent = e => { if (e.type === 'think') { th += e.text; return; } flushTh();
    if (e.type === 'draft') { open.add(e.id); events.push({ type: 'tool', id: e.id, name: e.name, args: { path: e.arg }, t: Date.now() }); return; }
    if (e.type === 'tool') open.delete(e.id); if (e.type === 'delta') { text += e.text; return; } if (e.type === 'text_end' && text) { events.push({ type: 'text', text: text.slice(0, 4000), t: Date.now() }); job.final = text; text = ''; return; } if (['tool', 'tool_result', 'todos', 'usage', 'info', 'check'].includes(e.type)) events.push({ ...e, preview: e.preview?.slice(0, 1500), t: Date.now() }); };
  // ผู้ช่วย (sub-agent): งานค้น/อ่านแยกบทสนทนา อ่านอย่างเดียว ทำพร้อมกันได้หลายตัว (เรียก task หลายครั้งในคำตอบเดียว)
  const watch = (o.follow && session?.watch) || newWatch(), doubt = o.cowork ? async (h, n, a) => { const d = doubtText(h, n, a); return /The user answered: อนุญาต/.test(await call('ask_user', { question: `${d.title}\n\n${d.detail}`, options: ['อนุญาต', 'ไม่อนุญาต'] })); } : null; // กันข้อความจากคนนอกสั่ง AI (outside.js)
  let helperId = null, strongId = null, hasConn = false; const hub = makeHub({ site: o.site, key: o.key }); // โมเดลประหยัดสำหรับงานเสริม (ผู้ช่วยค้น, ย่อบทสนทนา, บทเรียนโปรเจกต์)
  const subagent = o.cowork ? async (title, prompt, type = 'explore') => {
    events.push({ type: 'info', text: 'ผู้ช่วย: ' + title, t: Date.now() });
    const sub = [{ role: 'system', content: agentSystem({ helper: true, cloud: true, prompts: await prompts(o), root: ROOT, os: 'Linux cloud sandbox', rules: '', old: oldRules(helperId || o.model) }) + '\n\n' + (SUB_ROLE[type] || SUB_ROLE.general) }, { role: 'user', content: prompt.slice(0, 20000) }];
    const sws = new Workspace(ROOT, { ask: async () => true, search: async q => { const r = await fetch(o.site + '/v1/web_search', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + o.key }, body: JSON.stringify({ query: q }) }); return (await r.json()).results || []; } });
    await runAgent({ base: o.site + '/v1', key: o.key, model: helperId || o.model, agent: { id: 'helper-' + ++helperSeq, name: title, role: 'helper' }, onEvent: e => { if (e.type === 'usage') onEvent(e); }, messages: sub, watch, doubt, tools: AGENT_TOOLS.filter(x => SUB_TOOLS.has(x.function.name)), callTool: (n, x) => SUB_TOOLS.has(n) ? sws.call(n, x) : 'Error: read-only helper', signal: ac.signal, maxRounds: 25, depth: 1, spill: (t, i) => sws.spill(t, i) }).catch(e => sub.push({ role: 'assistant', content: 'ผู้ช่วยหยุด: ' + e.message }));
    return sub.filter(m => m.role === 'assistant' && m.content).at(-1)?.content || '(ผู้ช่วยไม่ได้รายงานอะไร)';
  } : null;
  const ws = session?.ws && o.follow ? session.ws : new Workspace(ROOT, { subagent, kyber: { site: o.site, key: o.key }, ask: async () => true, pageCheck: BROWSER ? (u, w) => BROWSER.pageCheck(u, w) : null, onTodos: t => events.push({ type: 'todos', todos: t, t: Date.now() }),
    search: async q => { const r = await fetch(o.site + '/v1/web_search', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + o.key }, body: JSON.stringify({ query: q }) }); return (await r.json()).results || []; } });
  ws.signal = ac.signal;
  if (o.follow && session?.ws === ws) { ws.kyber = { site: o.site, key: o.key }; // คุยต่อบนเครื่องเดิม: ผูกกับ key/เหตุการณ์ของรอบนี้ (key รอบก่อนถูกยกเลิกแล้ว)
    ws.subagent = subagent; ws.onTodos = t => events.push({ type: 'todos', todos: t, t: Date.now() });
    ws.search = async q => { const r = await fetch(o.site + '/v1/web_search', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + o.key }, body: JSON.stringify({ query: q }) }); return (await r.json()).results || []; };
  }
  let pmap = { text: '', checks: [] }; // แผนที่โปรเจกต์ (โหมดโค้ด) + คำสั่งตรวจงาน
  const deps = await fs.readFile(path.join(ROOT, 'package.json'), 'utf8').catch(() => ''), mem = o.cowork ? '' : await memoryRead(ROOT);
  const P = o.follow && session?.messages ? null : await prompts(o), code = !o.cowork || THREE_RE.test(String(o.prompt || '')), table = layered(o.model, P); // คุยต่อ = ใช้ข้อความระบบเดิมของบทสนทนา
  const skillText = builtinSkills({ text: String(o.prompt || ''), deps, code, table }) + '\n\n' + skillIndex(table) + memoryBlock(mem); // วินัยโค้ด + Three.js (งาน 3D) + ความจำโปรเจกต์
  const cwMem = o.cowork && o.memory ? `\n\nWHAT YOU KNOW ABOUT THIS USER (saved from earlier Harness tasks; follow it unless the user says otherwise, and use remember to add new lasting facts):\n${String(o.memory).slice(0, 4000)}` : '';
  const sys = o.cowork ? agentSystem({ model: o.model, prompts: P, cloud: true, code, extra: skillText + cwMem, root: ROOT, os: 'Linux cloud sandbox (node, npm, python3 + pip, git, Chromium). This is the user\'s Kyber Harness task folder: put every deliverable (reports, spreadsheets, slides, PDFs, charts) as real files in this folder; the user sees and downloads them from the Artifacts panel', rules: '' }) + COWORK_SYS + DRIVE_NOTE + (o.skills ? '\n\nThe user\'s Skills (follow them whenever they apply):\n' + String(o.skills).slice(0, 30000) : '')
    : agentSystem({ model: o.model, prompts: P, cloud: true, code, without: ['task'], extra: skillText, root: ROOT, os: 'Linux (cloud sandbox: node, npm, python3, pip, git available; changes to files under the working folder are saved back to the user\'s project)', rules: await projectRules(ROOT), map: (pmap = await projectMap(ROOT).catch(() => ({ text: '', checks: [] }))).text });
  const messages = o.follow && session?.messages ? session.messages : (o.history?.length ? [{ role: 'system', content: sys }, ...o.history.slice(-40)] : [{ role: 'system', content: sys }]);
  const sysText = String(messages[0]?.content || '');
  if (!ws.heard) for (const m of o.history || []) if (m?.role === 'user' && typeof m.content === 'string' && !m.content.startsWith('[')) ws.hear(m.content); ws.hear(o.prompt); const fit = await toolFit(ROOT, String(o.prompt || ''), session?.fit).catch(() => session?.fit || {}); // /ways <งาน>: ลองหลายทางแล้วเก็บทางที่ผ่าน
  messages.push({ role: 'user', content: orderOf(o.prompt).text.slice(0, 100000) + (o.follow && THREE_RE.test(String(o.prompt || '')) && !sysText.includes('Skill: Three.js') && !messages.some(m => String(m.content || '').includes('Skill: Three.js')) ? '\n\n[Kyber skill]\n' + THREE_SKILL : '') });
  const t0 = Date.now(), rules = Array.isArray(o.rules) ? o.rules.map(String).slice(0, 40) : [], said = rulesText(rules), saidWas = o.follow && session?.messages === messages ? session.rulesSaid || '' : ''; // กฎที่ผู้ใช้เก็บไว้ (workrules.js): บอกครั้งแรกและเมื่อเปลี่ยน
  if (said !== saidWas) messages.at(-1).content += '\n\n[Kyber rules]' + (said || '\nThe user removed all saved rules. Do not follow the earlier ones.');
  const android = !!session?.android || await wantsAndroid(ROOT, o.prompt).catch(() => false); // android_tools เฉพาะงาน Android
  if (o.cowork) session = { messages, ws, android, fit, rulesSaid: said, watch };
  const api = (p, init = {}) => fetch(o.site + p, { ...init, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + o.key, ...(init.headers || {}) } });
  if (o.cowork) upload = async (rel, abs, size) => { const r = await fetch(o.site + '/v1/cowork/file?path=' + encodeURIComponent(rel), { method: 'PUT', headers: { authorization: 'Bearer ' + o.key, 'content-length': String(size) }, body: require('fs').createReadStream(abs), duplex: 'half' }); return r.ok || null; };
  let conn = []; // Connectors ที่ลูกค้าเชื่อมไว้บนเว็บ (Gmail, Drive, Sheets, Calendar, MCP อื่น ๆ) ผ่าน /v1/mcp · token อยู่ที่เซิร์ฟเวอร์ ไม่ลงเครื่องนี้
  if (o.cowork) try { const d = await (await api('/v1/mcp/tools')).json(); conn = (d.tools || []).slice(0, 60).map(x => ({ type: 'function', function: { name: x.name, description: x.description, parameters: x.parameters || { type: 'object', properties: {} } } })); } catch { conn = []; }
  if (o.cowork && conn.length) events.push({ type: 'info', text: 'Connectors: ' + [...new Set(conn.map(x => x.function.name.replace(/^rmcp_\d+_/, '').split('_')[0]))].slice(0, 8).join(', '), t: Date.now() });
  const gTool = suffix => conn.find(x => x.function.name.endsWith('_' + suffix))?.function.name;
  const mcpCall = async (name, args) => { const d = await (await api('/v1/mcp/call', { method: 'POST', body: JSON.stringify({ name, args }) })).json().catch(() => ({})); return String(d.text ?? d.error?.message ?? 'Error: no answer'); };
  const readB64 = async p => { const f = ws.abs(p); if (!ws.inside(f)) throw new Error('path must be inside the task folder'); const b = await fs.readFile(f); if (b.length > 15e6) throw new Error('file is over 15MB'); return b.toString('base64'); };
  const extra = o.cowork ? [...(OFFICE ? OFFICE.OFFICE_TOOLS : []), ...(BROWSER ? [BROWSER.BROWSER_TOOL] : []), ...COWORK_TOOLS.filter(t => o.adult || t.function.name !== 'adult_media'), ...conn] : [];
  const call = async (n, a, c) => { // c.agent = ตัวที่เรียก (ทีม AI ส่งมา) ใช้ระบุเมาส์ของใครในเบราว์เซอร์
    if (o.cowork && OFFICE && (n === 'make_document' || n === 'read_document')) { const f = ws.abs(a.path); if (!ws.inside(f)) return 'Error: path must be inside the task folder'; return n === 'read_document' ? OFFICE.readDocument(f) : OFFICE.makeDocument(f, a, { pdf: BROWSER?.htmlToPdf, root: ROOT }); }
    if (o.cowork && n.startsWith('rmcp_')) return mcpCall(n, a);
    if (o.cowork && n === 'ask_user') {
      const id = 'q' + Date.now(), question = String(a.question || '').slice(0, 1000), options = (Array.isArray(a.options) ? a.options : []).map(String).slice(0, 6);
      events.push({ type: 'ask', id, question, options, t: Date.now() });
      const ans = await new Promise(ok => { const tm = setTimeout(() => { asks.delete(id); ok(null); }, 20 * 60e3); asks.set(id, x => { clearTimeout(tm); ok(x); }); ac.signal.addEventListener('abort', () => { clearTimeout(tm); ok(null); }, { once: true }); });
      events.push({ type: 'answered', id, text: ans ?? '(ไม่มีคำตอบ)', t: Date.now() });
      if (ans != null) ws.hear(ans); return ans == null ? 'The user did not answer in time. Make a sensible choice, say what you assumed, and continue.' : 'The user answered: ' + ans;
    }
    if (o.cowork && n === 'generate_image') {
      const r = await api('/v1/images/generations', { method: 'POST', body: JSON.stringify({ prompt: String(a.prompt || '').slice(0, 2000), n: 1, size: '1536x1024' }) }), d = await r.json().catch(() => ({}));
      if (!r.ok) return 'Error: ' + (d.error?.message_th || d.error?.message || 'HTTP ' + r.status);
      const it = d.data?.[0] || {}, buf = it.b64_json ? Buffer.from(it.b64_json, 'base64') : it.url ? Buffer.from(await (await fetch(it.url.startsWith('/') ? o.site + it.url : it.url)).arrayBuffer()) : null; if (!buf) return 'Error: no image returned';
      const rel = String(a.path || `images/image-${Date.now()}.png`).replace(/^\/+/, ''), f = ws.abs(rel); if (!ws.inside(f)) return 'Error: path must be inside the task folder';
      await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f, buf); events.push({ type: 'shot', path: rel, t: Date.now() }); return `Saved image ${rel}`;
    }
    if (o.cowork && n === 'generate_video') {
      const asData = async (list, max) => { const out = []; for (const p of (Array.isArray(list) ? list : []).slice(0, max)) out.push(`data:${mimeOf(p)};base64,${await readB64(p)}`); return out; };
      const r = await api('/v1/videos', { method: 'POST', body: JSON.stringify({ prompt: a.prompt, duration: a.duration, aspect_ratio: a.aspect, images: await asData(a.images, 9), audios: await asData(a.audios, 3) }) }), d = await r.json().catch(() => ({}));
      if (!r.ok) return 'Error: ' + (d.error?.message || 'HTTP ' + r.status);
      events.push({ type: 'info', text: `กำลังสร้างวิดีโอ #${d.id} (${d.duration} วินาที) · ฿${d.charged_thb}`, t: Date.now() });
      for (let i = 0; i < 100; i++) {
        await new Promise((ok, no) => { const tm = setTimeout(ok, 10000); ac.signal.addEventListener('abort', () => { clearTimeout(tm); no(new Error('หยุดแล้ว')); }, { once: true }); });
        const s = await (await api('/v1/videos/' + d.id)).json().catch(() => ({}));
        if (s.status === 'failed') return 'Error: video failed (refunded): ' + (s.error?.message || '');
        if (s.status === 'completed') {
          const f = await api('/v1/videos/' + d.id + '/content'); if (!f.ok) continue;
          const rel = String(a.path || `videos/video-${d.id}.mp4`).replace(/^\/+/, ''), abs = ws.abs(rel); if (!ws.inside(abs)) return 'Error: path must be inside the task folder';
          await fs.mkdir(path.dirname(abs), { recursive: true }); await fs.writeFile(abs, Buffer.from(await f.arrayBuffer()));
          events.push({ type: 'video', path: rel, t: Date.now() }); return `Saved video ${rel}`;
        }
      }
      return 'Error: the video is still processing after ~16 minutes; it will appear in the website\'s video list when done';
    }
    if (o.cowork && o.adult && n === 'adult_media') { // รูป/คลิป 18+ (เฉพาะงานที่ใช้โมเดล Uncen) · ต้องยอมรับเงื่อนไข 18+ บนเว็บครั้งแรก
      const r = await api('/v1/adult', { method: 'POST', body: JSON.stringify({ kind: a.kind, prompt: a.prompt, quality: a.quality, resolution: a.resolution, duration: a.duration, aspect: a.aspect, user_text: String(o.prompt || '').slice(0, 2000) }) }), d = await r.json().catch(() => ({}));
      if (d.error?.type === 'consent_required') { events.push({ type: 'text', text: 'ต้องยอมรับเงื่อนไข 18+ ก่อนสร้างรูปหรือคลิป\n\n[[adult-consent]]', t: Date.now() }); return 'Error: the user has not accepted the 18+ terms. A card with an accept button is now shown to them; tell them to press it and send the request again. Do not retry now.'; }
      if (!r.ok) return 'Error: ' + (d.error?.message || 'HTTP ' + r.status);
      const img = d.object === 'image'; events.push({ type: 'info', text: `กำลังสร้าง${img ? 'รูป' : 'คลิป'} 18+ #${d.id}${img ? '' : ` (${d.duration} วินาที ${d.resolution})`} · ฿${d.charged_thb}`, t: Date.now() });
      for (let i = 0; i < 100; i++) {
        await new Promise((ok, no) => { const tm = setTimeout(ok, 10000); ac.signal.addEventListener('abort', () => { clearTimeout(tm); no(new Error('หยุดแล้ว')); }, { once: true }); });
        const s = await (await api('/v1/videos/' + d.id)).json().catch(() => ({}));
        if (s.status === 'failed') return 'Error: generation failed (refunded): ' + (s.error?.message || '');
        if (s.status === 'completed') {
          const f = await api('/v1/videos/' + d.id + '/content'); if (!f.ok) continue;
          const ext = img ? ((f.headers.get('content-type') || '').split('/')[1] || 'png').replace('jpeg', 'jpg') : 'mp4';
          const rel = String(a.path || `media/${img ? 'image' : 'video'}-${d.id}.${ext}`).replace(/^\/+/, ''), abs = ws.abs(rel); if (!ws.inside(abs)) return 'Error: path must be inside the task folder';
          await fs.mkdir(path.dirname(abs), { recursive: true }); await fs.writeFile(abs, Buffer.from(await f.arrayBuffer()));
          events.push({ type: img ? 'shot' : 'video', path: rel, t: Date.now() }); return `Saved ${img ? 'image' : 'video'} ${rel}`;
        }
      }
      return 'Error: still processing after ~16 minutes; it will appear in the website\'s media list when done';
    }
    if (o.cowork && n === 'remember') { const r = await api('/v1/cowork/memory', { method: 'POST', body: JSON.stringify({ fact: a.fact }) }); return r.ok ? 'Saved to the user\'s Harness memory.' : 'Error: could not save memory'; }
    if (o.cowork && CLIP && n === 'video_clip') { const t0 = Date.now(); try { return await CLIP.clipTool(a, { root: ROOT, api, signal: ac.signal, events }); } catch (e) { return 'Error: ' + e.message; } finally { if (a.action !== 'probe') api('/v1/cowork/usage', { method: 'POST', body: JSON.stringify({ seconds: Math.round((Date.now() - t0) / 1000) }) }).catch(() => {}); } } // เวลาเครื่องที่ใช้ตัดคลิป หักลิมิตตามต้นทุนจริง
    if (o.cowork && n === 'look_at_image') {
      const b64 = await readB64(a.path), type = mimeOf(a.path); if (!type.startsWith('image/')) return 'Error: use read_document for PDF/Office files';
      const r = await api('/v1/chat/completions', { method: 'POST', body: JSON.stringify({ model: o.model, stream: false, max_tokens: 4000, messages: [{ role: 'user', content: [{ type: 'text', text: String(a.question || 'Transcribe all text in this image exactly (keep numbers and table layout), then describe anything else important.') }, { type: 'image_url', image_url: { url: `data:${type};base64,${b64}` } }] }] }) });
      const d = await r.json().catch(() => ({})); return r.ok ? String(d.choices?.[0]?.message?.content || '(no text)') : 'Error: ' + (d.error?.message || 'HTTP ' + r.status);
    }
    if (o.cowork && n === 'save_to_drive') { const t = gTool('drive_upload_file'); if (!t) return 'Error: Google is not connected. Ask the user to connect Google on the website (Settings → Connectors), or give them the file from the Artifacts panel.'; return mcpCall(t, { name: path.basename(String(a.path)), b64: await readB64(a.path), mime: mimeOf(a.path), convert: !!a.convert }); }
    if (o.cowork && n === 'email_files') {
      const t = gTool(a.send ? 'gmail_send' : 'gmail_draft'); if (!t) return 'Error: Gmail is not connected. Ask the user to connect Google on the website (Settings → Connectors).';
      const attachments = []; for (const p of (Array.isArray(a.paths) ? a.paths : []).slice(0, 10)) attachments.push({ name: path.basename(String(p)), b64: await readB64(p), mime: mimeOf(p) });
      return mcpCall(t, { to: a.to, subject: a.subject, body: a.body, attachments });
    }
    if (o.cowork && BROWSER && n === 'browser' && a.action === 'handoff') { // ส่งเบราว์เซอร์ให้ผู้ใช้ทำเอง แล้วรอจนกดเสร็จ (สูงสุด 15 นาที)
      const id = 'h' + Date.now(), reason = String(a.reason || 'ทำขั้นตอนนี้ในเบราว์เซอร์').slice(0, 500); await BROWSER.browserTool({ action: 'read' }, ROOT).catch(() => {});
      BROWSER.liveStart(id, 15 * 60e3); events.push({ type: 'handoff', id, reason, t: Date.now() });
      const ans = await new Promise(ok => { const tm = setTimeout(() => { asks.delete(id); ok(null); }, 15 * 60e3); asks.set(id, x => { clearTimeout(tm); ok(x); }); ac.signal.addEventListener('abort', () => { clearTimeout(tm); ok(null); }, { once: true }); });
      BROWSER.liveEnd(); events.push({ type: 'answered', id, text: ans == null ? '(ไม่ได้ทำต่อ)' : 'ทำเสร็จแล้ว', t: Date.now() });
      if (ans == null) return 'The user did not take over the browser in time. Continue without it if you can, or explain what the user must do.';
      return 'The user finished in the browser (e.g. logged in). Current page:\n' + await BROWSER.browserTool({ action: 'read' }, ROOT).catch(e => 'Error: ' + e.message);
    }
    if (o.cowork && BROWSER && n === 'browser') return BROWSER.browserTool(a, ROOT, rel => events.push({ type: 'shot', path: rel, t: Date.now() }), c?.agent);
    if (n === 'connectors') return hub.run(a);
    if (n === 'make_plugin') { // ปลั๊กอินที่ AI สร้าง: สกิล/คำสั่งลัดเข้าบัญชีผู้ใช้ (งานถัดไปใช้ได้เลย) · MCP ทำได้เฉพาะแอปคอม
      let p; try { p = normalizePlugin(a); } catch (x) { return 'Error: ' + x.message; }
      if (Object.keys(p.mcpServers).length) return 'Error: mcpServers ติดตั้งได้เฉพาะในแอป Kyber บนคอม (ต้องให้ผู้ใช้ยืนยัน) ลบ mcpServers ออกแล้วบันทึกเฉพาะ skills/commands';
      const r = await api('/v1/plugins', { method: 'POST', body: JSON.stringify(p) }).catch(() => null), d = r ? await r.json().catch(() => ({})) : {};
      if (!r?.ok) return 'Error: บันทึกปลั๊กอินไม่สำเร็จ: ' + (d.error?.message_th || d.error?.message || 'เชื่อมต่อไม่ได้');
      events.push({ type: 'info', text: `AI สร้างปลั๊กอิน "${p.title}" ให้แล้ว`, t: Date.now() }); return pluginSummary(p);
    } // Connector ของผู้ใช้ (Google, GitHub, Notion ฯลฯ) ผ่านเซิร์ฟเวอร์ Kyber
    return ws.call(n, a);
  };
  const post = body => api('/v1/chat/completions', { method: 'POST', signal: ac.signal, body: JSON.stringify(body) }), advisorModel = typeof o.advisor === 'string' && o.advisor && o.advisor !== o.model ? o.advisor : null;
  // browser ของแอป Desktop (เบราว์เซอร์ซ่อนใน Electron) ใช้ในเครื่องนี้ไม่ได้ และชื่อชนกับ browser ของ Kyber Harness: ชื่อซ้ำ = ต้นทางตอบ 400 ทั้งคำขอ
  const toolList = () => uniqueTools([...toolsFor({ android, ...fit, notebook: false }).filter(t => !['screenshot_url', 'browser', ...(o.cowork ? [] : ['task'])].includes(t.function.name)), ...extra, ...(hasConn ? [CONNECTORS_TOOL] : []), MAKE_PLUGIN_TOOL]);
  // /swarm [2-5] งาน: ทีม AI แบ่งงานทำพร้อมกันก่อน แล้วตัวหลักรวมงาน+ตรวจในรอบปกติ (แบ่งไม่ได้ = ทำตัวเดียว)
  const swarmStep = async () => {
    const sw = parseSwarm(String(o.prompt || '')); if (!sw?.task) return;
    const r = await runSwarm({ task: sw.task, n: sw.n, root: ROOT, runAgent, agent: { base: o.site + '/v1', key: o.key, model: o.model, effort: o.effort || (/opus/i.test(String(o.model)) ? 'high' : null), spill: (t, i) => ws.spill(t, i), watch, doubt }, system: String(messages[0]?.content || ''), tools: toolList(), readTools: SUB_TOOLS, callTool: call, onEvent: e => { if (e.type === 'sub' && /^(read_file|list_dir|glob|grep|git_inspect|team_board|todo_write|notes|bash_output)$/.test(e.name)) return; onEvent(e.type === 'sub' ? { type: 'info', text: `${e.title}: ${e.name} ${String(e.args?.path || e.args?.command || e.args?.pattern || e.args?.url || '').slice(0, 80)}` } : e); }, signal: ac.signal });
    if (r) messages.push({ role: 'user', content: r.report });
  };
  Promise.all([api('/v1/plugins').then(r => r.json()).then(d => { const t = pluginPrompt(d.plugins || []); if (t && messages[0]?.role === 'system') messages[0].content += t; }).catch(() => {}), api('/v1/models').then(r => r.json()).then(d => { helperId = pickHelper(d.data || [], o.model); strongId = pickStrong(d.data || [], o.model); }).catch(() => {}), hub.has().then(h => { hasConn = h; }).catch(() => {})]).then(swarmStep).then(() => runAgent({ watch, doubt, drafts: true, notices: () => ws.drainNotices(), holes: () => ws.holes(), recall: oldRules(o.model) ? null : t => require(path.join(lib, 'deeptools')).recallRecipe(ws, t), advisor: advisorModel ? makeAdvisor({ post, model: advisorModel }) : null, pinned: () => ws.pinnedNotes(), base: o.site + '/v1', key: o.key, model: o.model, messages, tools: toolList(), callTool: call, onEvent, signal: ac.signal, maxRounds: Math.min(o.cowork ? 2000 : 150, +o.maxRounds || 80), onStep: () => ++ws.step, effort: o.effort || null, spill: (t, i) => ws.spill(t, i),
    visualReview: o.review !== false && !o.cowork && strongId && strongId !== o.model && VISUAL_RE.test(String(o.prompt || '')) ? makeVisualReviewer({ post, model: strongId }) : null,
    checks: pmap.checks, review: o.checker?.model ? makeChecker({ ws, post, model: o.checker.model, name: o.checker.name, task: String(o.prompt || ''), rules, since: t0 }) : o.review === false ? null : makeReviewer({ ws, model: advisorModel || strongId || o.model, task: String(o.prompt || '').slice(0, 4000), post: body => api('/v1/chat/completions', { method: 'POST', signal: ac.signal, body: JSON.stringify(body) }) }) }))
    .then(async () => { if (text) { events.push({ type: 'text', text: text.slice(0, 4000), t: Date.now() }); job.final = text; } if (!o.cowork && o.memory !== false && ws.changed().length) { const l = await memoryLearn({ post, model: helperId || o.model, root: ROOT, task: String(o.prompt || ''), messages }).catch(() => null); if (l?.length) events.push({ type: 'info', text: `จำบทเรียนของโปรเจกต์ไว้ ${l.length} ข้อ (.kyber/memory.md)`, t: Date.now() }); } await replay(); job.status = 'done'; })
    .catch(async e => { job.error = ac.signal.aborted ? 'หยุดแล้ว' : String(e.message).slice(0, 500); await replay(); job.status = 'error'; })
    .finally(() => { clearInterval(thTimer); closeDrafts(); if (!o.cowork) ws.stopAll(); });
}

// ไฟล์ที่เปลี่ยน: สแกนโฟลเดอร์ (กฎเดียวกับแอป: ข้าม node_modules/dist/ไบนารี) แล้วเทียบกับตอนเริ่ม
const SKIPDIR = /^(node_modules|\.git|__pycache__|\.venv|venv|\.cache|\.kyber-tmp)$/; // .kyber-tmp = ผลเครื่องมือยาวที่ตัวคุมรอบเก็บไว้ ไม่ใช่ไฟล์งาน
const BIG = 2e6, sent = new Map(); let upload = null; // ไฟล์ที่อัปขึ้น R2 แล้ว (path → size:mtime)
async function allFiles(dir = ROOT, out = []) { // Kyber Harness: ทุกไฟล์ในโฟลเดอร์งาน (ไฟล์ไบนารีเป็น base64) ไม่เกิน 300 ไฟล์ / ไฟล์ละ 15MB
  for (const it of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (out.length >= 300) break; const a = path.join(dir, it.name);
    if (it.isDirectory()) { if (!SKIPDIR.test(it.name)) await allFiles(a, out); continue; }
    const st = await fs.stat(a).catch(() => null); if (!st) continue;
    const rel = path.relative(ROOT, a).split(path.sep).join('/');
    if (st.size > BIG && upload) { // ไฟล์ใหญ่ (วิดีโอ/คลิป): อัปตรงเข้า R2 ไม่ฝังใน JSON · ไม่เปลี่ยน = ไม่อัปซ้ำ
      const sig = st.size + ':' + st.mtimeMs; if (sent.get(rel) !== sig) { if (st.size > 300e6) continue; const r = await upload(rel, a, st.size).catch(() => null); if (!r) continue; sent.set(rel, sig); }
      out.push({ path: rel, size: st.size, mtime: st.mtimeMs, uploaded: true }); continue;
    }
    if (st.size > 15e6) continue;
    const buf = await fs.readFile(a), bin = buf.includes(0) || !/\.(txt|md|csv|json|html?|css|js|py|xml|ya?ml|tsv|log|sql)$/i.test(it.name);
    out.push({ path: path.relative(ROOT, a).split(path.sep).join('/'), size: st.size, mtime: st.mtimeMs, content: bin ? 'data:application/octet-stream;base64,' + buf.toString('base64') : buf.toString('utf8') });
  }
  return out;
}
async function result() {
  if (session && job.cowork) return { status: job.status, error: job.error, final: job.final, files: await allFiles() };
  const { files, skipped } = await scanFolder(ROOT), now = new Map(files.map(f => [f.path, f.content])), skip = new Set(skipped);
  const changed = files.filter(f => job.before.get(f.path) !== f.content), gone = [...job.before.keys()].filter(p => !now.has(p) && !skip.has(p)), deleted = [];
  for (const p of gone) if (!await fs.access(path.join(ROOT, p)).then(() => true, () => false)) deleted.push(p); // scanFolder ข้ามบางโฟลเดอร์ (.github, vendor, build): ไฟล์ยังอยู่ = ไม่ได้ลบ
  return { status: job.status, error: job.error, final: job.final, changed, deleted };
}

http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/answer' && req.method === 'POST') { const b = await body(req), f = asks.get(String(b.id)); if (f) { asks.delete(String(b.id)); f(String(b.text || '').slice(0, 4000)); } return json(res, f ? 200 : 404, { ok: !!f }); }
    if (u.pathname === '/live' && req.method === 'GET') { const s = BROWSER && await BROWSER.liveShot(String(u.searchParams.get('id') || '')).catch(() => null); if (!s) return json(res, 404, { error: 'not live' }); res.writeHead(200, { 'content-type': 'image/jpeg', 'x-url': encodeURIComponent(s.url).slice(0, 1500), 'x-cursors': encodeURIComponent(JSON.stringify(s.cursors || [])), 'cache-control': 'no-store' }); return res.end(s.img); }
    if (u.pathname === '/live' && req.method === 'POST') { const b = await body(req); const ok = BROWSER && await BROWSER.liveInput(String(b.id || ''), b).catch(() => false); return json(res, ok ? 200 : 404, { ok: !!ok }); }
    if (u.pathname === '/takeover' && req.method === 'POST') { // ลูกค้ากด "ให้ฉันทำเอง" / "AI ทำต่อ" ระหว่างดูจอสด
      const b = await body(req); if (!BROWSER || job?.status !== 'running' || !job.cowork) return json(res, 409, { error: 'not running' });
      if (b.on) { if (!await BROWSER.liveShot('watch').catch(() => null)) return json(res, 409, { error: 'no browser' }); BROWSER.takeStart(15 * 60e3); job.events.push({ type: 'takeover', on: true, t: Date.now() }); }
      else if (BROWSER.takeEnd()) job.events.push({ type: 'takeover', on: false, t: Date.now() });
      return json(res, 200, { ok: true, taking: BROWSER.taking() });
    }
    if (u.pathname === '/reset' && req.method === 'POST') { session = null; await BROWSER?.closeBrowser(); return json(res, 200, { ok: true }); }
    if (u.pathname === '/run' && req.method === 'POST') { if (job?.status === 'running') return json(res, 409, { error: 'มีงานทำอยู่' }); await start(await body(req)); return json(res, 200, { ok: true }); }
    if (u.pathname === '/events') { const from = +u.searchParams.get('from') || 0; return json(res, 200, { status: job?.status || 'idle', events: job ? job.events.slice(from) : [] }); }
    if (u.pathname === '/result') return json(res, 200, job ? await result() : { status: 'idle' });
    if (u.pathname === '/stop' && req.method === 'POST') { BROWSER?.takeEnd(); job?.ac.abort(); return json(res, 200, { ok: true }); }
    if (u.pathname === '/exec' && req.method === 'POST') { const b = await body(req); const run = pyBusy.then(() => pyExec(b)); pyBusy = run.catch(() => {}); return json(res, 200, await run); }
    if (u.pathname === '/sh' && req.method === 'POST') { const b = await body(req); const run = shBusy.then(() => shExec(b, { scanFolder })); shBusy = run.catch(() => {}); return json(res, 200, await run); }
    if (u.pathname === '/health') return json(res, 200, { ok: true });
    json(res, 404, { error: 'not found' });
  } catch (e) { json(res, 500, { error: e.message }); }
}).listen(+process.env.PORT || 8080, () => console.log('agent box ready'));
