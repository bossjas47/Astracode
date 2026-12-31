// ค้นเว็บของ Kyber ในโปรแกรมที่ต่อด้วย API key (ไม่เรียกโมเดล ไม่คิดเงิน จำกัดต่อ key)
// 1) Claude Code: เครื่องมือ WebSearch ของมันส่งคำขอแยกมาที่ /v1/messages มีแต่ tool web_search_* กับข้อความ "Perform a web search for the query: …" → ค้นแล้วตอบเองในรูปแบบเดิมของมัน ลูกค้าไม่ต้องตั้งอะไร
// 2) โปรแกรมอื่น (Codex, OpenCode, Cursor, Cline …) และ Claude Code: MCP แบบ Streamable HTTP ที่ /v1/mcp มีเครื่องมือ web_search, web_fetch, check_package, see_page กับ find_fix, version_docs, use_page, match_picture, check_security (devtools.js; สามตัวหลังทำงานกับไฟล์ที่โปรแกรมส่งมาทาง upfiles.js) · ต่อที่ /v1/mcp?advisor=1 = ได้ ask_advisor ด้วย (คิดเงินตามโมเดลที่ถาม) · ไม่มี session ไม่มีสตรีม ตอบ JSON ก้อนเดียว
import { limited, rand } from './core.js';
import { LOGO_NOTE, SEARCH_DOWN, noPage, readLinks, webSearch } from './ai.js';
import { event } from './billing.js';
import { fence, shieldList, shieldWeb } from './shield.js';
import { SEE_HOUR, seePage, seeTool } from './browser.js';
import { checkPackages, pkgTool } from './pkgcheck.js';
import { canRun, devTools, runDevTool } from './devtools.js';
import { OFFICE_NAMES } from './officetools.js'; // งานเอกสารใช้ไฟล์และข้อมูลที่อยู่ในแชต จึงไม่อยู่ในชุดของโปรแกรมเขียนโค้ด
import { recipeTool } from './recipes.js';
import { THREE_TOOLS } from './workkit.js';
import { upBefore, upHow, upLink, upOf } from './upfiles.js';
import { ADVISOR_SYS, ADV_OUT, advisorBrief, canAdvise, mute, pickAdvisor, standIn } from './advisor.js';

export const SEARCH_HOUR = 60, FETCH_HOUR = 200, PKG_HOUR = 200, ASK_HOUR = 30; // ต่อ key ต่อชั่วโมง · ค้นเว็บใช้ตัวนับเดียวกับ /v1/web_search
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const inside = (u, list) => { const h = hostOf(u); return list.some(d => { d = String(d).replace(/^(?:https?:\/\/)?(?:www\.)?/i, '').replace(/\/.*$/, '').toLowerCase(); return d && (h === d || h.endsWith('.' + d)); }); };

/** ค้นหนึ่งครั้ง: { list: [{title, url, content}], note, error } · only/not = โดเมนที่ให้ใช้หรือห้ามใช้ */
export async function searchFor(env, k, query, { only = [], not = [] } = {}) {
  const q = String(query || '').trim().slice(0, 400); if (!q) return { list: [], error: 'The query is empty.' };
  if (await limited(env, 'vws:' + k.kid, SEARCH_HOUR, 3600e3)) return { list: [], error: `Web search limit reached: ${SEARCH_HOUR} searches an hour for this API key. Try again later or work with what you have.` };
  const found = await webSearch(env, only.length ? `${q} ${only.slice(0, 2).join(' ')}` : q, false, { uid: k.id, src: 'api' });
  if (found.down) return { list: [], error: SEARCH_DOWN };
  const list = found.filter(x => (!only.length || inside(x.url, only)) && !(not.length && inside(x.url, not)));
  return { list: await shieldList(env, list, { uid: k.id, door: 'api' }), note: found.note || (found.length && !list.length ? 'Pages were found, but none on the domains you asked for.' : '') };
}
export const asText = ({ list, note, error }, wrap = x => x) => error || [note, list.length && wrap(list.map((x, i) => `[${i + 1}] ${x.title || x.url}\n${x.url}\n${String(x.content || '').trim()}`).join('\n\n')), list.length && LOGO_NOTE].filter(Boolean).join('\n\n') || 'Nothing was found for this query. Try other words, the exact name, or English.';

// ---------- WebSearch ของ Claude Code ----------
const ASK = /^\s*Perform a web search for the query:\s*/i;
const said = c => typeof c === 'string' ? c : (Array.isArray(c) ? c : []).filter(x => x?.type === 'text').map(x => x.text).join('\n');
/** คำค้น เมื่อคำขอนี้คือการค้นเว็บของ Claude Code ไม่ใช่บทสนทนา · ไม่ใช่ = null */
export function claudeSearch(b) {
  if (!Array.isArray(b.tools) || !b.tools.length || !b.tools.every(t => /^web_search_\d/.test(String(t?.type || '')))) return null;
  const t = said((b.messages || []).findLast(m => m?.role === 'user')?.content); if (!ASK.test(t)) return null;
  const arr = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []); return { query: t.replace(ASK, '').trim(), only: arr(b.tools[0].allowed_domains), not: arr(b.tools[0].blocked_domains) };
}
/** เนื้อคำตอบแบบ Anthropic: ค้นแล้ว + รายการเว็บ + ข้อความจากหน้าเหล่านั้น (Claude Code ส่งสองส่วนหลังให้โมเดลหลักอ่าน) */
export function claudeBlocks(q, r) {
  const id = 'srvtoolu_' + rand(12);
  return [{ type: 'server_tool_use', id, name: 'web_search', input: { query: q.query } },
    { type: 'web_search_tool_result', tool_use_id: id, content: r.list.map(x => ({ type: 'web_search_result', title: x.title || x.url, url: x.url, encrypted_content: '', page_age: null })) },
    { type: 'text', text: asText(r) }];
}

/** คำตอบทั้งก้อนเป็นสตรีมแบบ Anthropic (รู้เนื้อหาครบแล้ว) */
export function claudeStream(msg, content, usage) {
  const ev = (type, d) => `event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`, out = [ev('message_start', { message: { ...msg, content: [], stop_reason: null, usage } })];
  content.forEach((b, index) => {
    const start = b.type === 'text' ? { ...b, text: '' } : b.input ? { ...b, input: {} } : b, delta = b.type === 'text' ? { type: 'text_delta', text: b.text } : b.input ? { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } : null;
    out.push(ev('content_block_start', { index, content_block: start }), ...(delta ? [ev('content_block_delta', { index, delta })] : []), ev('content_block_stop', { index }));
  });
  return out.join('') + ev('message_delta', { delta: { stop_reason: msg.stop_reason, stop_sequence: null }, usage }) + ev('message_stop', {});
}

// ---------- MCP ----------
const TITLE = { find_fix: 'Find the fix for an error', version_docs: 'Docs for the exact version', use_page: 'Use a page like a person', match_picture: 'Compare the page with a picture', check_security: 'Security check', code_map: 'Map of the code', try_sql: 'Try SQL on a test database', try_api: 'Call the API you wrote', compare_pages: 'Pages before and after a change', page_speed: 'Page speed', site_errors: 'Errors from real visitors', check_sources: 'Check the sources', site_style: 'Style of a site', check_scene: 'Check a 3D scene', find_model: 'Free 3D models', shrink_model: 'Shrink a 3D model', print_file: 'File for 3D printing', stress_page: 'Page when things go wrong', try_people: 'Different people try the page', webhook_box: 'Address that receives webhooks', try_migration: 'Rehearse a database change', api_docs: 'API manual from the real thing' };
const IN_3D = ['check_scene', 'find_model', 'shrink_model', 'print_file']; // อยู่ใต้ tools_3d ตัวเดียว: คนที่ไม่ทำงาน 3 มิติไม่ต้องจ่ายค่านิยามสี่ตัวในทุกคำขอ
const SEND = 'For files on this computer, call it once: the result gives one command that sends the folder (Kyber keeps it for 2 hours).', NO_OPEN = new Set(['check_security', 'code_map', 'try_sql', 'try_api', 'compare_pages', 'find_model', 'try_migration', 'api_docs', 'webhook_box']);
const LOCAL = { // ในโปรแกรมบนเครื่องลูกค้า: ไฟล์อยู่ที่เครื่องนั้น ไม่ได้อยู่กับเรา
  use_page: `Use a page like a person: click, fill in forms and go through the steps in a real browser, then get a picture, the errors and where it got stuck. Works on HTML files of this project and on sites of the user. Never pays or deletes. ${SEND}`,
  match_picture: `Compare a page of this project with the picture it should look like: score, marked differences, and which element is off by how much. Fix what it lists, send the files again and call it again until it is close. With measure: true it only measures the picture (exact positions, sizes, colours, every line of text enlarged): do that once before you build. ${SEND}`,
  check_security: `Check the code of this project for leaked keys, injection, unlocked pages and unsafe settings, with file and line. Use it before publishing and after writing login, payment, upload or database code. ${SEND}`,
  code_map: `Where a function, class, route or CSS class is defined and every place that uses it, with line numbers; or the outline of one file; or of the whole project. Worth it on a big project before changing something others call. ${SEND}`,
  try_sql: `Try SQL on a throwaway database filled with sample rows before it touches the real one: what comes back, which statements are slow and need an index, which would change or delete everything. SQLite, and most PostgreSQL and MySQL. Put the CREATE TABLE statements in schema.`,
  try_api: `Start the API of this project in a closed test box and call it: checks every answer, also tries empty and wrong input, and gives the requests back as a test file. JavaScript and TypeScript servers (Express, Hono, Next.js routes, Workers, plain Node). ${SEND}`,
  compare_pages: `Pictures of every page before and after a change, and the pages that look different although nobody asked: what moved, new errors, pages that now scroll sideways. Call it once BEFORE you change shared CSS, a layout or a component (it keeps the state), then again after. HTML pages; for a project with a build step send the build output. ${SEND}`,
  check_scene: THREE_TOOLS.check_scene.function.description + ' ' + SEND, shrink_model: THREE_TOOLS.shrink_model.function.description + ' ' + SEND, print_file: THREE_TOOLS.print_file.function.description + ' ' + SEND,
  page_speed: `Measure how fast a page loads on a phone, say what makes it slow with the biggest gain first, and compare with the last measurement after a fix. Give url for a site, or leave it out for the HTML files of this project. ${SEND}`,
  stress_page: `Try a page of this project when things go wrong: slow net, server down, no connection, empty lists, very long text, 200 rows, missing fields. Gives a picture of each and says which one hangs, breaks or tells the visitor nothing. Use it before a page that loads data is called finished. Nothing is written for real. ${SEND}`,
  try_people: `Let eight kinds of people do the same job on a page of this project, in a real browser: an older person, a weak mobile signal, a 320 px phone, keyboard only, a screen reader, colour-blind, someone who reads no Thai, someone in a hurry. Says who gets stuck at which step and why, with pictures. Give the steps of the job and end with expect. Nothing is written for real. ${SEND}`,
  try_migration: 'Rehearse a change of the database structure on a throwaway copy with rows in it: up, down, up again. Says which statement fails once there is data, which data is lost for good, what the way back does not restore and what locks a big table. Use it before any migration is run for real. Put the CREATE TABLE statements of today in schema and the change in up and down.',
  api_docs: `Write the manual of an API from the real thing: reads every route in the code, calls each one in a closed test box and gives docs/API.md and openapi.json with the real answers. Use it instead of writing API documentation by hand. ${SEND}`,
};
const MORE = { compare_pages: { reset: { type: 'boolean', description: 'Keep the files as they are now as the new state before the change' } } };
// ชุดเครื่องมือในเครื่องลูกค้า (desktop/localmcp.js) ถามรายการนี้: บรรทัดสั้นที่โมเดลเห็นทุกคำขอ กับชนิดไฟล์ที่ต้องส่ง · เครื่องมือที่ทำในเครื่องได้เอง (code_map, try_api) ไม่อยู่ในนี้
const LINE = {
  web_search: '', web_fetch: '', check_package: 'does it exist on npm or PyPI, latest version, deprecated; before you add a dependency', see_page: 'pictures of a public page on a phone and a computer, its text and JavaScript errors', find_fix: 'solved issues and official docs for an error message', version_docs: 'docs of the exact version in use, and what breaks when upgrading',
  site_errors: 'errors real visitors got on a site published on Kyber', check_sources: 'opens every link of a text and checks that the numbers are really there', site_style: 'colours, fonts, sizes, spacing and buttons of a site the user likes, as CSS variables; before you design',
  find_model: 'free 3D models, textures and skies with an address that loads at once',
  check_scene: ['pages', 'three.js scene: parts that float, sink or cross, with the line and the fix; phone view and speed'], shrink_model: ['model', '.glb or .gltf: what is broken, smaller file, standing on the ground'], print_file: ['print', 'STL or 3MF in mm for a 3D printer, from a scene or a .glb'],
  use_page: ['pages', 'click, type and go through steps in a real browser: pictures, errors, where it got stuck'], match_picture: ['pages', 'how far the page is from the picture it should look like, and what is off by how much; picture is a file here'], check_security: ['code', 'leaked keys, injection, unlocked pages, with file and line; before publishing'],
  try_sql: ['sql', 'run SQL on a throwaway database with sample rows: result, slow queries, dangerous statements'], compare_pages: ['pages', 'pictures of every page before (git) and after your change; names the pages that changed without being asked'], page_speed: ['pages', 'what makes the page slow on a phone, biggest gain first'], stress_page: ['pages', 'the page with a slow net, a dead server, empty, very long or missing data: a picture of each, what hangs or breaks'], try_people: ['pages', 'eight kinds of people (older, weak signal, small phone, keyboard only, screen reader, colour-blind, no Thai, in a hurry) do the job you give in steps: who gets stuck where and why, with pictures'], try_migration: ['sql', 'rehearse a migration up and down on a copy with rows: what fails, what data is lost, what locks'], webhook_box: 'a real address that receives webhooks (LINE, Stripe, Omise, GitHub), shows them and sends them again to your local server',
};
const FOLDER = { type: 'string', description: 'Folder with the files, default the whole project. For a project with a build step: build it first and give dist, build or out' };
const localList = env => [...TOOLS().filter(t => t.name !== 'tools_3d'), ...IN_3D.map(name => ({ name, inputSchema: {} }))].filter(t => t.name in LINE && canRun(env, t.name) && (t.name !== 'see_page' || env.BROWSER)).map(t => { const l = LINE[t.name], f = Array.isArray(l), p = { ...(DEV().get(t.name)?.parameters || t.inputSchema) }; if (f && t.name !== 'try_sql') p.properties = { ...p.properties, folder: l[0] === 'code' ? { type: 'string', description: 'Only this folder of the project' } : FOLDER, ...(t.name === 'match_picture' && { picture: { type: 'string', description: 'Image file in this project the page should look like' } }) };
  return { name: t.name, description: DEV().get(t.name)?.description || t.description, inputSchema: p, line: f ? l[1] : l, ...(f && { needs: l[0] }), ...(t.name === 'match_picture' && { picture: true }) }; });
let dev = null; const DEV = () => dev ||= new Map(devTools({ BROWSER: 1, SCRATCH: 1, LOADER: 1, SLIPS: 1 }).map(t => [t.function.name, t.function]));
let tools = null; // สร้างตอนใช้ครั้งแรก: โมดูลเหล่านี้ import วนกัน อ่าน seeTool กับ pkgTool ตอนโหลดไฟล์ไม่ได้
const TOOLS = () => tools ||= [
  { name: 'web_search', title: 'Search the web', description: 'Search the web (Kyber\'s own index plus live official sources, Thai and English). Use it for anything newer than your training or that you are not sure of: library versions, API changes, error messages, documentation, prices, news. Returns the best pages with the passages that match, so one search is often enough. Cite the pages you used.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What to look for. Name the library, version, product or place.' }, domains: { type: 'array', items: { type: 'string' }, description: 'Only pages from these sites, e.g. ["docs.python.org"]' } }, required: ['query'] } },
  { name: 'web_fetch', title: 'Read a web page', description: 'Open a web page or PDF (http or https) and return its text, e.g. a search result you need in full. Long pages come in parts: the result says how to read on with start.',
    inputSchema: { type: 'object', properties: { url: { type: 'string' }, start: { type: 'integer', description: 'Character to continue from (default 0)' } }, required: ['url'] } },
  { name: 'check_package', title: 'Check packages', description: pkgTool.function.description, inputSchema: pkgTool.function.parameters },
  { name: 'see_page', title: 'See a web page', description: seeTool.function.description, inputSchema: seeTool.function.parameters },
  ...devTools({ BROWSER: 1, SCRATCH: 1, LOADER: 1 }).filter(t => !IN_3D.includes(t.function.name) && !OFFICE_NAMES.includes(t.function.name)).map(({ function: f }) => ({ name: f.name, title: TITLE[f.name], description: LOCAL[f.name] || f.description, inputSchema: MORE[f.name] ? { ...f.parameters, properties: { ...f.parameters.properties, ...MORE[f.name] } } : f.parameters })),
  { name: 'tools_3d', title: 'Tools for 3D work', description: `For three.js scenes, .glb models and 3D printing. Leave args out to get the full instructions of a tool.\n${IN_3D.map(n => `- ${n}: ${[LINE[n]].flat().at(-1)}`).join('\n')}`, inputSchema: { type: 'object', properties: { tool: { type: 'string', enum: IN_3D }, args: { type: 'object' } }, required: ['tool'] } },
].map(t => ({ ...t, annotations: { title: t.title, readOnlyHint: !/^(?:use_page|webhook_box)$/.test(t.name), destructiveHint: false, idempotentHint: !/^(?:use_page|webhook_box)$/.test(t.name), openWorldHint: !NO_OPEN.has(t.name) } }));
/** ask_advisor: มีเฉพาะเมื่อลูกค้าต่อด้วย ?advisor=1 (หรือ ?advisor=ชื่อโมเดล) เพราะคิดเงินตามโมเดลที่ถาม */
const advTool = name => ({ name: 'ask_advisor', title: 'Ask a stronger model', annotations: { title: 'Ask a stronger model', readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  description: `Ask ${name}, a stronger model, one question about a hard point; you still do the work. Use it before you commit to an approach on a task with real difficulty (tricky algorithm, concurrency, data model, security, unclear bug), when a fix has failed once, and when you are not sure your result is right. It sees only what you send, so put the code and errors in context. Each question costs the user money: at most 3 per task.`,
  inputSchema: { type: 'object', properties: { question: { type: 'string', description: 'One specific question, with your current idea and what you tried' }, context: { type: 'string', description: 'The task, the relevant code (whole functions or files), exact errors. Up to 60,000 characters' } }, required: ['question', 'context'] } });
const advisorOf = async (env, k, want, slug) => { const ok = String(k.kmodels || '').split(',').map(s => s.trim()).filter(Boolean), l = (await env.DB.prepare("SELECT id,name,provider,aka,key_name FROM models WHERE active=1 AND public=1 AND provider<>'embedding' ORDER BY sort,id").all()).results.filter(m => canAdvise(m) && (!ok.length || ok.includes(slug(m)))), a = l.find(m => slug(m) === want) || pickAdvisor(l); if (!a) return null;
  const id = await standIn(env, a.id, a.key_name, l), alt = l.find(m => m.id === id); return alt && await mute(env, a.id) ? [alt] : alt ? [a, alt] : [a]; }; // [ตัวที่ถาม, ตัวแทนเมื่อตัวแรกไม่ตอบ]
/** เครื่องมือใน devtools.js · ตัวที่อยู่ใน LOCAL ต้องมีไฟล์: ยังไม่ได้ส่งมา = ตอบคำสั่งส่งไฟล์ให้โปรแกรมรัน */
async function devTool(env, k, name, a, via = '') {
  const local = !!LOCAL[name], web = !NO_OPEN.has(name) && [a.url, /^(?:shrink_model|print_file)$/.test(name) && a.file].some(x => /^https?:\/\//i.test(String(x || ''))), up = local ? await upOf(env, k.kid) : { files: null, pictures: [] }, link = local ? await upLink(env, k.kid) : '';
  const folder = local && !web && !(name === 'match_picture' && a.measure === true) && !(name === 'webhook_box' && String(a.action) !== 'replay') && !(name === 'try_migration' && a.up && (a.schema || a.data)) && !(name === 'try_sql' && (a.schema || /\bcreate\s+table\b/i.test(String(a.sql || '')))), pic = name === 'match_picture' && !a.picture_url, lack = [folder && !up.files && 'the files', pic && !up.pictures.length && 'the picture'].filter(Boolean);
  if (lack.length) return link ? { text: `Nothing was checked yet: ${lack.join(' and ')} ${lack.length > 1 || folder && !up.files ? 'are' : 'is'} on this computer. This sends ${lack.join(' and ')} to Kyber, which keeps them for 2 hours.\n${folder && !up.files ? 'C' + upHow(link, pic).slice(1) : `curl -sS --data-binary @picture.png '${link}'`}\nThen call ${via || name} again with the same arguments.`, bad: true } : { text: 'Sending files is not available now. Give a public url instead.', bad: true };
  const r = await runDevTool(name, a, { env, who: 'k' + k.kid, uid: k.id, paid: k.balance > 0 || !!k.plan_id && k.plan_expires > Date.now(), sees: true, files: folder ? up.files : null, pictures: up.pictures, ...(name === 'compare_pages' && { store: upBefore(env, k.kid) }) }); for (const f of [r.save || []].flat()) r.result += `\n\nWrite it to ${f.path}:\n\`\`\`${/\.(\w+)$/.exec(f.path)?.[1] || ''}\n${f.text}\n\`\`\``;
  const age = Math.round((Date.now() - up.at) / 60e3); return { text: r.result + (folder ? `\n\nThis was done on the ${up.files.size} files sent ${age < 1 ? 'just now' : age === 1 ? '1 minute ago' : age + ' minutes ago'}. After you change files, send them again before the next call, in the same folder:\ntar czf - --exclude=node_modules --exclude=.git --exclude='.env*' . | curl -sS --data-binary @- '${link}'` : ''), pics: r.pics, bad: !r.ok };
}
const OUTSIDE = new Set(['use_page', 'find_fix', 'version_docs', 'check_sources', 'site_errors', 'webhook_box', 'site_style']); // ผลมีข้อความที่คนนอกเขียนปนอยู่ (shield.js)
async function useTool(env, k, name, a, adv) {
  if (name === 'ask_advisor' && adv?.m) {
    if (await limited(env, 'vadv:' + k.kid, ASK_HOUR, 3600e3)) return { text: `Advisor limit reached: ${ASK_HOUR} questions an hour for this API key. Decide yourself.`, bad: true };
    const brief = advisorBrief({ request: String(a.context || '').slice(0, 60000), question: String(a.question || ''), room: 60000 });
    let why = ''; for (const m of [adv.m, adv.alt].filter(Boolean)) {
      const r = await adv.ask({ model: adv.slug(m), stream: false, max_tokens: ADV_OUT, reasoning_effort: 'medium', messages: [{ role: 'system', content: ADVISOR_SYS }, { role: 'user', content: brief }] }), d = await r.json().catch(() => ({})), t = String(d.choices?.[0]?.message?.content || '').trim();
      if (t) return { text: `Advice from ${m.name}:\n${t}\n\n(Check it against the facts you have, then do the work.)` };
      why = d.error?.message || ''; if (r.status === 402 || r.status === 429) break; await event(env, 'advmute', m.id, 'ที่ปรึกษาไม่ตอบ (API)').catch(() => {}); // เงินหรือลิมิตของลูกค้า: ถามตัวอื่นก็ไม่ผ่าน
    }
    return { text: `The advisor gave no answer${why ? ': ' + why : ''}. Decide yourself and go on.`, bad: true };
  }
  if (name === 'check_package') { if (await limited(env, 'vpk:' + k.kid, PKG_HOUR, 3600e3)) return { text: `Package check limit reached: ${PKG_HOUR} an hour for this API key.`, bad: true }; const r = await checkPackages(a); return { text: r.text, bad: !r.list.length }; }
  if (name === 'see_page') { const r = await seePage(env, a, { who: 'k' + k.kid, max: SEE_HOUR }); return { text: await shieldWeb(env, r.result, { uid: k.id, url: a.url, bare: true }), pics: r.pics, bad: !r.ok }; }
  if (name === 'tools_3d') {
    const pick = String(a.tool || ''), d = IN_3D.includes(pick) && DEV().get(pick); if (!d) return { text: `Error: tool must be one of ${IN_3D.join(', ')}.`, bad: true }; let args = a.args; if (typeof args === 'string') try { args = JSON.parse(args); } catch { args = null; } if (!args) { const { tool: _, args: __, ...flat } = a; args = Object.keys(flat).length ? flat : null; }
    if (!args || (d.parameters.required || []).some(x => args[x] === undefined)) return { text: `How to use ${pick}: ${LOCAL[pick] || d.description}\nargs: ${JSON.stringify(d.parameters.properties)}${d.parameters.required?.length ? `\nrequired: ${d.parameters.required.join(', ')}` : ''}`, bad: !!args }; if (!canRun(env, pick)) return { text: 'Error: this tool is not available now.', bad: true }; return devTool(env, k, pick, args, 'tools_3d');
  }
  if (name === 'recipes') { if (await limited(env, 'vrec:' + k.kid, 240, 3600e3)) return { text: 'Error: too many calls to recipes this hour.', bad: true }; const { proof, ...rest } = a, r = await recipeTool(env, k.id, rest, { proof: String(proof || ''), src: 'program' }); return { text: r.result, bad: !r.ok }; } // เรียกจากแอปคอม Cloud และชุดในเครื่อง ซึ่งรันหลักฐานเองก่อนส่งมา (deeptools.js) · ไม่อยู่ในรายการเครื่องมือของคนที่ต่อตรง
  if (TITLE[name]) { const r = await devTool(env, k, name, a); return OUTSIDE.has(name) && r.text ? { ...r, text: await shieldWeb(env, r.text, { uid: k.id, url: a.url, bare: true }) } : r; }
  if (name === 'web_search') { const r = await searchFor(env, k, a.query, { only: (Array.isArray(a.domains) ? a.domains : []).filter(x => typeof x === 'string').slice(0, 5) }); return { text: asText(r, fence), bad: !!r.error }; }
  if (name === 'web_fetch') {
    if (await limited(env, 'vwf:' + k.kid, FETCH_HOUR, 3600e3)) return { text: `Page limit reached: ${FETCH_HOUR} pages an hour for this API key.`, bad: true };
    const p = (await readLinks(String(a.url || ''), { max: 30000, start: Math.max(0, Math.floor(+a.start) || 0) }))[0];
    return p?.text ? { text: `${p.title ? p.title + '\n' : ''}${p.url}\n\n${await shieldWeb(env, p.text, { uid: k.id, url: p.url })}` } : { text: 'Error: ' + noPage(a.url), bad: true };
  }
  return null;
}
const ok = (id, result) => ({ jsonrpc: '2.0', id, result }), no = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
async function answer(env, k, m, adv) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.method !== 'string') return m && typeof m === 'object' && ('result' in m || 'error' in m) ? null : no(m?.id, -32600, 'Invalid request');
  if (m.id === undefined || m.id === null) return null; // การแจ้ง (notifications/*): ไม่ต้องตอบ
  const p = m.params && typeof m.params === 'object' ? m.params : {};
  if (m.method === 'initialize') return ok(m.id, { protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'kyber', title: 'Kyber tools', version: '1.3.0' }, instructions: `web_search finds current pages and returns the matching passages; web_fetch reads one page in full. Search before you guess about anything newer than your training. check_package asks npm and PyPI before you add a dependency. see_page opens a public page in a real browser and returns pictures and JavaScript errors. find_fix looks up an error message, version_docs reads the docs of the exact version in use. After building a page: use_page goes through it step by step, match_picture compares it with a design picture. check_security goes over the code before it is published. code_map finds where a name is defined and used. try_api starts the server you wrote and calls it, try_sql runs SQL on a throwaway database. compare_pages shows which pages a change touched, page_speed what makes a page slow, site_errors what broke for visitors of sites on Kyber. check_sources opens the links you cite and checks the numbers.${adv?.m ? ` ask_advisor puts one hard question to ${adv.m.name}.` : ''}` });
  if (m.method === 'ping') return ok(m.id, {});
  if (m.method === 'kyber/upload') return ok(m.id, { url: await upLink(env, k.kid) }); // แอปคอมและ Kyber Cloud ส่งไฟล์เองโดยไม่ต้องให้โมเดลรันคำสั่ง
  if (m.method === 'kyber/local') return ok(m.id, { tools: localList(env) });
  if (m.method === 'tools/list') return ok(m.id, { tools: [...TOOLS().filter(t => (t.name !== 'see_page' || env.BROWSER) && canRun(env, t.name)), ...(adv?.m ? [advTool(adv.m.name)] : [])] });
  if (m.method === 'resources/list') return ok(m.id, { resources: [] });
  if (m.method === 'resources/templates/list') return ok(m.id, { resourceTemplates: [] });
  if (m.method === 'prompts/list') return ok(m.id, { prompts: [] });
  if (m.method === 'tools/call') { const r = await useTool(env, k, String(p.name || ''), p.arguments && typeof p.arguments === 'object' ? p.arguments : {}, adv); return r ? ok(m.id, { content: [{ type: 'text', text: r.text }, ...(r.pics || []).map(x => ({ type: 'image', data: x.b64, mimeType: 'image/jpeg' }))], isError: !!r.bad }) : no(m.id, -32602, 'Unknown tool: ' + String(p.name).slice(0, 80)); }
  return no(m.id, -32601, 'Method not found');
}
/** POST /v1/mcp · GET (สตรีมจากเซิร์ฟเวอร์) และ DELETE (ปิด session) ไม่มีให้: ตอบ 405 ตามสเปก */
export async function mcpHttp(req, env, k, out, { ask, slug } = {}) { // ask = เรียกโมเดลด้วย key นี้ (งบ ลิมิต และการคิดเงินเหมือนคำขอปกติ)
  if (req.method !== 'POST') return out({ error: { message: 'This MCP endpoint answers POST requests only.', type: 'invalid_request_error' } }, 405, { allow: 'POST' });
  const b = await req.json().catch(() => undefined); if (b === undefined) return out(no(null, -32700, 'Parse error'), 400);
  const want = new URL(req.url).searchParams.get('advisor'), am = want && !/^(?:0|off|false)$/i.test(want) && ask ? await advisorOf(env, k, want, slug) : null, adv = am ? { m: am[0], alt: am[1], slug, ask } : null;
  if (Array.isArray(b)) { const l = (await Promise.all(b.slice(0, 10).map(m => answer(env, k, m, adv)))).filter(Boolean); return l.length ? out(l) : new Response(null, { status: 202 }); }
  const r = await answer(env, k, b, adv); return r ? out(r) : new Response(null, { status: 202 });
}
