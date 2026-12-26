// ค้นเว็บของ Kyber ในโปรแกรมที่ต่อด้วย API key (ไม่เรียกโมเดล ไม่คิดเงิน จำกัดต่อ key)
// 1) Claude Code: เครื่องมือ WebSearch ของมันส่งคำขอแยกมาที่ /v1/messages มีแต่ tool web_search_* กับข้อความ "Perform a web search for the query: …" → ค้นแล้วตอบเองในรูปแบบเดิมของมัน ลูกค้าไม่ต้องตั้งอะไร
// 2) โปรแกรมอื่น (Codex, OpenCode, Cursor, Cline …) และ Claude Code: MCP แบบ Streamable HTTP ที่ /v1/mcp มีเครื่องมือ web_search, web_fetch, check_package, see_page กับ find_fix, version_docs, use_page, match_picture, check_security (devtools.js; สามตัวหลังทำงานกับไฟล์ที่โปรแกรมส่งมาทาง upfiles.js) · ต่อที่ /v1/mcp?advisor=1 = ได้ ask_advisor ด้วย (คิดเงินตามโมเดลที่ถาม) · ไม่มี session ไม่มีสตรีม ตอบ JSON ก้อนเดียว
import { limited, rand } from './core.js';
import { SEARCH_DOWN, readLinks, webSearch } from './ai.js';
import { event } from './billing.js';
import { SEE_HOUR, seePage, seeTool } from './browser.js';
import { checkPackages, pkgTool } from './pkgcheck.js';
import { devTools, runDevTool } from './devtools.js';
import { upHow, upLink, upOf } from './upfiles.js';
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
  return { list, note: found.note || (found.length && !list.length ? 'Pages were found, but none on the domains you asked for.' : '') };
}
export const asText = ({ list, note, error }) => error || [note, ...list.map((x, i) => `[${i + 1}] ${x.title || x.url}\n${x.url}\n${String(x.content || '').trim()}`)].filter(Boolean).join('\n\n') || 'Nothing was found for this query. Try other words, the exact name, or English.';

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
const TITLE = { find_fix: 'Find the fix for an error', version_docs: 'Docs for the exact version', use_page: 'Use a page like a person', match_picture: 'Compare the page with a picture', check_security: 'Security check' };
const SEND = 'For files on this computer, call it once: the result gives one command that sends the folder (Kyber keeps it for 2 hours).';
const LOCAL = { // ในโปรแกรมบนเครื่องลูกค้า: ไฟล์อยู่ที่เครื่องนั้น ไม่ได้อยู่กับเรา
  use_page: `Use a page like a person: click, fill in forms and go through the steps in a real browser, then get a picture, the errors and where it got stuck. Works on HTML files of this project and on sites of the user. Never pays or deletes. ${SEND}`,
  match_picture: `Compare a page of this project with the picture it should look like: score, marked differences, and which element is off by how much. Fix what it lists, send the files again and call it again until it is close. With measure: true it only measures the picture (exact positions, sizes, colours, every line of text enlarged): do that once before you build. ${SEND}`,
  check_security: `Check the code of this project for leaked keys, injection, unlocked pages and unsafe settings, with file and line. Use it before publishing and after writing login, payment, upload or database code. ${SEND}`,
};
let tools = null; // สร้างตอนใช้ครั้งแรก: โมดูลเหล่านี้ import วนกัน อ่าน seeTool กับ pkgTool ตอนโหลดไฟล์ไม่ได้
const TOOLS = () => tools ||= [
  { name: 'web_search', title: 'Search the web', description: 'Search the web (Kyber\'s own index plus live official sources, Thai and English). Use it for anything newer than your training or that you are not sure of: library versions, API changes, error messages, documentation, prices, news. Returns the best pages with the passages that match, so one search is often enough. Cite the pages you used.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What to look for. Name the library, version, product or place.' }, domains: { type: 'array', items: { type: 'string' }, description: 'Only pages from these sites, e.g. ["docs.python.org"]' } }, required: ['query'] } },
  { name: 'web_fetch', title: 'Read a web page', description: 'Open a web page or PDF (http or https) and return its text, e.g. a search result you need in full. Long pages come in parts: the result says how to read on with start.',
    inputSchema: { type: 'object', properties: { url: { type: 'string' }, start: { type: 'integer', description: 'Character to continue from (default 0)' } }, required: ['url'] } },
  { name: 'check_package', title: 'Check packages', description: pkgTool.function.description, inputSchema: pkgTool.function.parameters },
  { name: 'see_page', title: 'See a web page', description: seeTool.function.description, inputSchema: seeTool.function.parameters },
  ...devTools({ BROWSER: 1 }).map(({ function: f }) => ({ name: f.name, title: TITLE[f.name], description: LOCAL[f.name] || f.description, inputSchema: f.parameters })),
].map(t => ({ ...t, annotations: { title: t.title, readOnlyHint: t.name !== 'use_page', destructiveHint: false, idempotentHint: t.name !== 'use_page', openWorldHint: t.name !== 'check_security' } }));
/** ask_advisor: มีเฉพาะเมื่อลูกค้าต่อด้วย ?advisor=1 (หรือ ?advisor=ชื่อโมเดล) เพราะคิดเงินตามโมเดลที่ถาม */
const advTool = name => ({ name: 'ask_advisor', title: 'Ask a stronger model', annotations: { title: 'Ask a stronger model', readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  description: `Ask ${name}, a stronger model, one question about a hard point; you still do the work. Use it before you commit to an approach on a task with real difficulty (tricky algorithm, concurrency, data model, security, unclear bug), when a fix has failed once, and when you are not sure your result is right. It sees only what you send, so put the code and errors in context. Each question costs the user money: at most 3 per task.`,
  inputSchema: { type: 'object', properties: { question: { type: 'string', description: 'One specific question, with your current idea and what you tried' }, context: { type: 'string', description: 'The task, the relevant code (whole functions or files), exact errors. Up to 60,000 characters' } }, required: ['question', 'context'] } });
const advisorOf = async (env, k, want, slug) => { const ok = String(k.kmodels || '').split(',').map(s => s.trim()).filter(Boolean), l = (await env.DB.prepare("SELECT id,name,provider,aka,key_name FROM models WHERE active=1 AND public=1 AND provider<>'embedding' ORDER BY sort,id").all()).results.filter(m => canAdvise(m) && (!ok.length || ok.includes(slug(m)))), a = l.find(m => slug(m) === want) || pickAdvisor(l); if (!a) return null;
  const id = await standIn(env, a.id, a.key_name, l), alt = l.find(m => m.id === id); return alt && await mute(env, a.id) ? [alt] : alt ? [a, alt] : [a]; }; // [ตัวที่ถาม, ตัวแทนเมื่อตัวแรกไม่ตอบ]
/** find_fix, version_docs, use_page, match_picture, check_security · สามตัวหลังต้องมีไฟล์: ยังไม่ได้ส่งมา = ตอบคำสั่งส่งไฟล์ให้โปรแกรมรัน */
async function devTool(env, k, name, a) {
  const local = !!LOCAL[name], web = name !== 'check_security' && /^https?:\/\//i.test(String(a.url || '')), up = local ? await upOf(env, k.kid) : { files: null, pictures: [] }, link = local ? await upLink(env, k.kid) : '';
  const folder = local && !web && !(name === 'match_picture' && a.measure === true), pic = name === 'match_picture' && !a.picture_url, lack = [folder && !up.files && 'the files', pic && !up.pictures.length && 'the picture'].filter(Boolean);
  if (lack.length) return link ? { text: `Nothing was checked yet: ${lack.join(' and ')} ${lack.length > 1 || folder && !up.files ? 'are' : 'is'} on this computer. This sends ${lack.join(' and ')} to Kyber, which keeps them for 2 hours.\n${folder && !up.files ? 'C' + upHow(link, pic).slice(1) : `curl -sS --data-binary @picture.png '${link}'`}\nThen call ${name} again with the same arguments.`, bad: true } : { text: 'Sending files is not available now. Give a public url instead.', bad: true };
  const r = await runDevTool(name, a, { env, who: 'k' + k.kid, uid: k.id, paid: k.balance > 0 || !!k.plan_id && k.plan_expires > Date.now(), sees: true, files: folder ? up.files : null, pictures: up.pictures });
  const age = Math.round((Date.now() - up.at) / 60e3); return { text: r.result + (folder ? `\n\nThis was done on the ${up.files.size} files sent ${age < 1 ? 'just now' : age === 1 ? '1 minute ago' : age + ' minutes ago'}. After you change files, send them again before the next call, in the same folder:\ntar czf - --exclude=node_modules --exclude=.git --exclude='.env*' . | curl -sS --data-binary @- '${link}'` : ''), pics: r.pics, bad: !r.ok };
}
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
  if (name === 'see_page') { const r = await seePage(env, a, { who: 'k' + k.kid, max: SEE_HOUR }); return { text: r.result, pics: r.pics, bad: !r.ok }; }
  if (TITLE[name]) return devTool(env, k, name, a);
  if (name === 'web_search') { const r = await searchFor(env, k, a.query, { only: (Array.isArray(a.domains) ? a.domains : []).filter(x => typeof x === 'string').slice(0, 5) }); return { text: asText(r), bad: !!r.error }; }
  if (name === 'web_fetch') {
    if (await limited(env, 'vwf:' + k.kid, FETCH_HOUR, 3600e3)) return { text: `Page limit reached: ${FETCH_HOUR} pages an hour for this API key.`, bad: true };
    const p = (await readLinks(String(a.url || ''), { max: 30000, start: Math.max(0, Math.floor(+a.start) || 0) }))[0];
    return p?.text ? { text: `${p.title ? p.title + '\n' : ''}${p.url}\n\n${p.text}` } : { text: 'This page could not be read (blocked, empty without a browser, or not a page). Try web_search or another address.', bad: true };
  }
  return null;
}
const ok = (id, result) => ({ jsonrpc: '2.0', id, result }), no = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
async function answer(env, k, m, adv) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.method !== 'string') return m && typeof m === 'object' && ('result' in m || 'error' in m) ? null : no(m?.id, -32600, 'Invalid request');
  if (m.id === undefined || m.id === null) return null; // การแจ้ง (notifications/*): ไม่ต้องตอบ
  const p = m.params && typeof m.params === 'object' ? m.params : {};
  if (m.method === 'initialize') return ok(m.id, { protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'kyber', title: 'Kyber tools', version: '1.2.0' }, instructions: `web_search finds current pages and returns the matching passages; web_fetch reads one page in full. Search before you guess about anything newer than your training. check_package asks npm and PyPI before you add a dependency. see_page opens a public page in a real browser and returns pictures and JavaScript errors. find_fix looks up an error message, version_docs reads the docs of the exact version in use. After building a page: use_page goes through it step by step, match_picture compares it with a design picture. check_security goes over the code before it is published.${adv?.m ? ` ask_advisor puts one hard question to ${adv.m.name}.` : ''}` });
  if (m.method === 'ping') return ok(m.id, {});
  if (m.method === 'tools/list') return ok(m.id, { tools: [...TOOLS().filter(t => !['see_page', 'use_page', 'match_picture'].includes(t.name) || env.BROWSER), ...(adv?.m ? [advTool(adv.m.name)] : [])] });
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
