// ค้นเว็บของ Kyber ในโปรแกรมที่ต่อด้วย API key (ไม่เรียกโมเดล ไม่คิดเงิน จำกัดต่อ key)
// 1) Claude Code: เครื่องมือ WebSearch ของมันส่งคำขอแยกมาที่ /v1/messages มีแต่ tool web_search_* กับข้อความ "Perform a web search for the query: …" → ค้นแล้วตอบเองในรูปแบบเดิมของมัน ลูกค้าไม่ต้องตั้งอะไร
// 2) โปรแกรมอื่น (Codex, OpenCode, Cursor, Cline …): MCP แบบ Streamable HTTP ที่ /v1/mcp มีเครื่องมือ web_search กับ web_fetch · ไม่มี session ไม่มีสตรีม ตอบ JSON ก้อนเดียว
import { limited, rand } from './core.js';
import { SEARCH_DOWN, readLinks, webSearch } from './ai.js';

export const SEARCH_HOUR = 60, FETCH_HOUR = 200; // ต่อ key ต่อชั่วโมง · ค้นเว็บใช้ตัวนับเดียวกับ /v1/web_search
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
const TOOLS = [
  { name: 'web_search', title: 'Search the web', description: 'Search the web (Kyber\'s own index plus live official sources, Thai and English). Use it for anything newer than your training or that you are not sure of: library versions, API changes, error messages, documentation, prices, news. Returns the best pages with the passages that match, so one search is often enough. Cite the pages you used.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What to look for. Name the library, version, product or place.' }, domains: { type: 'array', items: { type: 'string' }, description: 'Only pages from these sites, e.g. ["docs.python.org"]' } }, required: ['query'] } },
  { name: 'web_fetch', title: 'Read a web page', description: 'Open a web page or PDF (http or https) and return its text, e.g. a search result you need in full. Long pages come in parts: the result says how to read on with start.',
    inputSchema: { type: 'object', properties: { url: { type: 'string' }, start: { type: 'integer', description: 'Character to continue from (default 0)' } }, required: ['url'] } },
].map(t => ({ ...t, annotations: { title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } }));
async function useTool(env, k, name, a) {
  if (name === 'web_search') { const r = await searchFor(env, k, a.query, { only: (Array.isArray(a.domains) ? a.domains : []).filter(x => typeof x === 'string').slice(0, 5) }); return { text: asText(r), bad: !!r.error }; }
  if (name === 'web_fetch') {
    if (await limited(env, 'vwf:' + k.kid, FETCH_HOUR, 3600e3)) return { text: `Page limit reached: ${FETCH_HOUR} pages an hour for this API key.`, bad: true };
    const p = (await readLinks(String(a.url || ''), { max: 30000, start: Math.max(0, Math.floor(+a.start) || 0) }))[0];
    return p?.text ? { text: `${p.title ? p.title + '\n' : ''}${p.url}\n\n${p.text}` } : { text: 'This page could not be read (blocked, empty without a browser, or not a page). Try web_search or another address.', bad: true };
  }
  return null;
}
const ok = (id, result) => ({ jsonrpc: '2.0', id, result }), no = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
async function answer(env, k, m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.method !== 'string') return m && typeof m === 'object' && ('result' in m || 'error' in m) ? null : no(m?.id, -32600, 'Invalid request');
  if (m.id === undefined || m.id === null) return null; // การแจ้ง (notifications/*): ไม่ต้องตอบ
  const p = m.params && typeof m.params === 'object' ? m.params : {};
  if (m.method === 'initialize') return ok(m.id, { protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'kyber', title: 'Kyber web search', version: '1.0.0' }, instructions: 'web_search finds current pages and returns the matching passages; web_fetch reads one page in full. Search before you guess about anything newer than your training.' });
  if (m.method === 'ping') return ok(m.id, {});
  if (m.method === 'tools/list') return ok(m.id, { tools: TOOLS });
  if (m.method === 'resources/list') return ok(m.id, { resources: [] });
  if (m.method === 'resources/templates/list') return ok(m.id, { resourceTemplates: [] });
  if (m.method === 'prompts/list') return ok(m.id, { prompts: [] });
  if (m.method === 'tools/call') { const r = await useTool(env, k, String(p.name || ''), p.arguments && typeof p.arguments === 'object' ? p.arguments : {}); return r ? ok(m.id, { content: [{ type: 'text', text: r.text }], isError: !!r.bad }) : no(m.id, -32602, 'Unknown tool: ' + String(p.name).slice(0, 80)); }
  return no(m.id, -32601, 'Method not found');
}
/** POST /v1/mcp · GET (สตรีมจากเซิร์ฟเวอร์) และ DELETE (ปิด session) ไม่มีให้: ตอบ 405 ตามสเปก */
export async function mcpHttp(req, env, k, out) {
  if (req.method !== 'POST') return out({ error: { message: 'This MCP endpoint answers POST requests only.', type: 'invalid_request_error' } }, 405, { allow: 'POST' });
  const b = await req.json().catch(() => undefined); if (b === undefined) return out(no(null, -32700, 'Parse error'), 400);
  if (Array.isArray(b)) { const l = (await Promise.all(b.slice(0, 10).map(m => answer(env, k, m)))).filter(Boolean); return l.length ? out(l) : new Response(null, { status: 202 }); }
  const r = await answer(env, k, b); return r ? out(r) : new Response(null, { status: 202 });
}
