import { claudeCreditLeft, creditIds, creditLeft, creditRows, easyCredit, isClaudeEco, packTokensOf, payModelCredit } from './credits.js';
import { limitFull, limitBack, fullRound, roundAdd, ctxMax, pickBucket, BKK, DAY, flat, FREE_CTX, freeCap, isFreeModel, capHit, reqCapHit, estTokens, histTokens, lostUsage, ip, limited, limitedInfo, planOf, rand, sha, takeSlot, unlimit, usageStatus, WALLET_MIN } from './core.js';
import { kyberBoost } from './skills.js';
import { BAD_GATEWAY, CODE_SAID, FB_HOPS, SSE, UPSTREAM_DEAD, callModel, costWatch, fallbackFor, modelDown, logFallback, logUsage, slimSteps, slimTools, usageBill, webSearch, SEARCH_DOWN } from './ai.js';
import { takeUp } from './upfiles.js';
import { squeezeRaw, squeezeTools } from './logs.js';
import { claudeBlocks, claudeSearch, claudeStream, mcpHttp, searchFor } from './apisearch.js';
import { HEAL_TRIES, MEM_SYS, bumpMemory, burnCheck, healReason, loadMemory, memoryBlock, projectOf, toolBad } from './apiplus.js';
import { connCall, connTools } from './connectors.js';
import { shieldApp, shieldList } from './shield.js';
import { blockedText, dayCapHit, event, getSetting, mail, mailBox, priceOf, siteUrl } from './billing.js';
import { readJson } from './bigbody.js';
import { canReroute, guardOn, outOfCredit, RESERVED_RE } from './supply.js';
import { maskNames, providers } from './provider.js';
import { book, runItems } from './bill.js';
import { apiKey, KEY_SQL, RPM, RPM_MS, v1Path } from './prefetch.js';
import { bkkMidnight, codexLimit, codexUsage, findModel, freeLeft, isCodex, limitAlert, near, nextMonth, quotaText, similarModel, walletAlert } from './apihelp.js';
// ---------- API สำหรับนักพัฒนา: /v1/models, /v1/chat/completions (แบบ OpenAI) คิดเงินจาก wallet ----------
// ถามยอด/ลิมิตของบัญชี: ตอบแบบเดียวกันหมด
export const INFO_PATHS = new Set(['/v1/usage', '/v1/credits', '/v1/key', '/v1/auth/key', '/v1/keys', '/v1/me', '/v1/account', '/v1/balance', '/v1/wallet', '/v1/plan', '/v1/limits', '/v1/model/info', '/v1/dashboard/billing/subscription', '/v1/dashboard/billing/usage', '/v1/usage/summary']);
export const monthKey = () => new Date(Date.now() + BKK).toISOString().slice(0, 7); // เดือนตามเวลาไทย เช่น 2026-11
export const WALLET_SLOTS = 8;
const slotKeys = (name, uid, n) => Array.from({ length: n }, (_, i) => name + uid + (i ? ':' + i : ''));
const ASK_MAX = 20000; // รายละเอียดของคำขออนุญาตจาก Agent บนคอมที่มือถือเห็นได้
// ต้นทุน input โดยประมาณของคำขอ (บาท): ตัวอักษร ÷ 4 = token แบบไม่เกินจริง (ภาษาไทย/โค้ดได้ token มากกว่านี้)
export const estInCost = (m, b) => { const n = histChars(b?.messages ?? b?.input ?? '') + String(b?.system ?? '').length; return (n / 4) * (+m?.cost_in || 0) / 1e6; };
export const CREDIT_SLOTS = 6; // คำขอพร้อมกันต่อคีย์ที่หักเครดิต/เครดิตโมเดล (เดิม 3 · ลูกค้าเปิดหลาย session แล้วเจอ 429)
// ความยาวบทสนทนาแบบไม่นับข้อมูลรูป (base64): รูปหน้าจอ 1 รูป = 1-3 ล้านตัวอักษร แต่ใช้ ~1-2K token · นับรูปละ 8,000 ตัวอักษรแทน
const isPic = v => typeof v === 'string' && v.length > 20000 && v.startsWith('data:image/');
export const histChars = h => JSON.stringify(h, function (k, v) { return typeof v === 'string' && v.length > 20000 && (v.startsWith('data:image/') || (k === 'data' && this?.type === 'base64')) ? 'x'.repeat(8000) : v; }).length;
// รูปในผลเครื่องมือ (view_image ของ Codex · Read ของ Claude Code · MCP): chat completions รับรูปได้เฉพาะในข้อความ user
// → ผลเครื่องมือเก็บเฉพาะตัวหนังสือ แล้วแนบรูปในข้อความ user ถัดจากผลเครื่องมือชุดนั้น · เดิมรูปกลายเป็น base64 หลายแสนตัวอักษร (Codex) หรือหายไป (Claude Code) โมเดลมองไม่เห็นและลูกค้าเสีย token
const picUrl = p => { const u = p?.type === 'image_url' || p?.type === 'input_image' ? p.image_url?.url || p.image_url : p?.type === 'image' ? (p.source?.data ? `data:${p.source.media_type};base64,${p.source.data}` : p.source?.url || (p.data ? `data:${p.mimeType || 'image/png'};base64,${p.data}` : '')) : ''; return typeof u === 'string' ? u : ''; };
const docText = p => p.source?.type === 'text' ? String(p.source.data || '') : `[A file was attached${p.title || p.filename ? ` (${p.title || p.filename})` : ''}, but this model cannot open it here. Read it with a command instead, for example pdftotext.]`;
const partText = p => typeof p === 'string' ? p : typeof p?.text === 'string' ? p.text : p?.type === 'tool_reference' ? `Ready to call: ${p.tool_name}` : ['document', 'file', 'input_file'].includes(p?.type) ? docText(p) : JSON.stringify(p ?? '').slice(0, 4000);
const partsText = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x?.type === 'text').map(x => x.text).join('\n') : '';
export function toolPics(msgs, vision = true) {
  const out = []; let pics = [];
  const flush = x => { // รูปต้องมาหลังผลเครื่องมือครบทุกตัวของรอบนั้น · มีข้อความ user ต่อท้ายอยู่แล้ว = รวมเข้าด้วยกัน (ยังนับเป็นรอบเดิม)
    const own = x?.role === 'user', head = [{ type: 'text', text: 'Images returned by the tool calls above:' }, ...pics.map(url => ({ type: 'image_url', image_url: { url } }))]; pics = [];
    out.push(own ? { ...x, content: [...head, ...(Array.isArray(x.content) ? x.content : [{ type: 'text', text: String(x.content ?? '') }])] } : { role: 'user', content: head }); return own;
  };
  for (const x of msgs) {
    if (x.role !== 'tool') { if (!pics.length || !flush(x)) out.push(x); continue; }
    if (!Array.isArray(x.content)) { out.push(x); continue; }
    const urls = x.content.map(picUrl).filter(Boolean), t = x.content.filter(p => !picUrl(p)).map(partText).filter(Boolean);
    if (urls.length) t.push(vision ? `[${urls.length === 1 ? 'The image is' : urls.length + ' images are'} in the next message]` : '[The tool returned an image, but this model cannot see images.]');
    if (vision) pics.push(...urls);
    out.push({ ...x, content: t.join('\n') });
  }
  if (pics.length) flush();
  return out;
}
// ข้อความ system/developer ที่โปรแกรมแทรกกลางงานต้องอยู่ที่เดิม: ต่อท้ายผลเครื่องมือหรือข้อความก่อนหน้า · Codex แทรก <command_sessions> ทุกครั้งที่คำสั่งเบื้องหลังเริ่มหรือจบ
// เดิมย้ายไปรวมกับคำสั่งระบบบนสุด ต้นบทสนทนาจึงเปลี่ยนและ prompt cache หลุดทั้งก้อน คำขอนั้นแพงขึ้นราว 10 เท่า (งานจริงสามรอบ: หลุด 32 ครั้ง มาจากข้อความนี้ทั้ง 32 ครั้ง)
const isSys = x => x?.role === 'system' || x?.role === 'developer';
export function sysInPlace(msgs) {
  const from = msgs.findIndex(x => !isSys(x)); if (from < 0 || !msgs.some((x, i) => i > from && isSys(x))) return msgs;
  const out = msgs.slice(0, from), str = c => typeof c === 'string' ? c : c == null ? '' : JSON.stringify(c); let held = '';
  const join = (x, t, first) => { const c = x.content, p = { type: 'text', text: t }; return { ...x, content: Array.isArray(c) ? (first ? [p, ...c] : [...c, p]) : (first ? [t, str(c)] : [str(c), t]).filter(Boolean).join('\n\n') }; };
  for (const x of msgs.slice(from)) {
    const last = out.at(-1);
    if (isSys(x)) { const t = partsText(x.content).trim(); if (!t) continue; if (last?.role === 'tool' || last?.role === 'user') out[out.length - 1] = join(last, t); else held = held ? `${held}\n\n${t}` : t; continue; }
    if (held && x?.role === 'tool') { out.push(join(x, held)); held = ''; continue; }
    if (held && x?.role === 'user') { out.push(join(x, held, true)); held = ''; continue; }
    if (held && !last?.tool_calls?.length) { out.push({ role: 'user', content: held }); held = ''; } // คำสั่งเครื่องมือที่ยังรอผล: ห้ามมีข้อความคั่น
    out.push(x);
  }
  if (held && !out.at(-1)?.tool_calls?.length) out.push({ role: 'user', content: held });
  return out;
}
export const slug = m => m.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');
// ชื่อสำรอง (models.aka คั่นด้วย ,): เปลี่ยนชื่อโมเดลแล้วชื่อ API เดิมยังใช้ได้ (ลูกค้าตั้งค่าโปรแกรมไว้ / key ที่จำกัดโมเดลด้วยชื่อเดิม)
const bare = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); // เทียบแบบตัดขีด จุด เว้นวรรคออกหมด
export const slugIs = (m, s) => !!s && (slug(m) === s || String(m.aka || '').split(',').some(a => a.trim() === s));
// รายชื่อโมเดลที่ key จำกัดไว้ (คั่น ,) → ชื่อปัจจุบัน: หน้าตั้งค่า key ติ๊กตามชื่อปัจจุบัน ถ้าส่งชื่อเก่าไป ช่องจะว่าง แล้วโมเดลหลุดจาก key ตอนกดบันทึก · ชื่อที่ไม่เจอคงไว้ตามเดิม
export const currentNames = (list, models) => [...new Set(String(list).split(',').map(s => { const m = models.find(x => slug(x) === s) || models.find(x => slugIs(x, s)); return m ? slug(m) : s; }))].join(',');
export const V1_CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, x-api-key, anthropic-version, anthropic-beta', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-expose-headers': 'retry-after, x-request-id, x-ratelimit-limit-requests, x-ratelimit-remaining-requests, x-ratelimit-reset-requests, x-astracode-billing, x-kyber-billing, x-astracode-model, x-kyber-model' };
// อ่าน body: JSON ปกติ · /v1/images/edits จาก OpenAI SDK ส่งเป็น multipart (image / image[] เป็นไฟล์) → แปลงเป็น data URL
async function readBody(req, path) {
  if (path === '/v1/images/edits' && /multipart\/form-data/i.test(req.headers.get('content-type') || '')) {
    const f = await req.formData().catch(() => null); if (!f) return null;
    const b = {}; for (const [k, v] of f.entries()) if (typeof v === 'string') b[k] = v;
    const files = [...f.getAll('image'), ...f.getAll('image[]')].filter(x => x && typeof x === 'object' && x.size > 0 && x.size <= 8e6).slice(0, 16);
    b.images = await Promise.all(files.map(async x => { const a = new Uint8Array(await x.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return `data:${/^image\/(png|jpeg|webp)$/.test(x.type) ? x.type : 'image/png'};base64,${btoa(s)}`; }));
    if (b.n) b.n = +b.n; return b;
  }
  return readJson(req).catch(() => null);
}
export const CTX_GUARD = 480000, CTX_GUARD_ECO = 240000; // ตัวอักษร (~120K / ~60K token)
// คำขอ context ใหญ่ (เช่น Claude Code 1M ที่ไม่ได้ /compact) กินลิมิตมากสุด: บอกลูกค้าใน usage.astra.tip
export const BIG_CTX = 200000;
export const BIG_RETRY_CHARS = 300000, BIG_RETRY_MAX = 2, BIG_RETRY_MS = 600e3; // ~100K token · ล้ม 2 ครั้ง · ภายใน 10 นาที
export const ctxTip = u => { const t = (u?.fresh || 0) + (u?.read || 0) + (u?.write || 0); return t >= BIG_CTX ? `This request used ${Math.round(t / 1000)}K input tokens, so it costs much more of your limit. Run /compact or start a new chat per task to make the limit last longer.` : null; };
const GO_ON = 'Continue from where you stopped. Do not repeat what you already wrote.';
export async function v1core(req, env, ctx, path, lg = {}) {
  const cors = V1_CORS, rid = 'req_' + rand(12);
  let rl = {}; // x-ratelimit-* ของคำขอนี้ (ใส่ในทุกคำตอบหลังผ่านการตรวจ key)
  // รีแบรนด์เป็น Kyber: ส่ง header ชื่อเดิม (x-astracode-*) คู่กับชื่อใหม่ (x-kyber-*) เสมอ ลูกค้าที่อ่าน header เดิมไม่พัง
  const dual = (h = {}) => { const o = { ...h }; for (const k of ['billing', 'model']) if (o['x-astracode-' + k] != null) o['x-kyber-' + k] = o['x-astracode-' + k]; return o; };
  const out = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json', 'x-request-id': rid, ...cors, ...rl, ...dual(h) } });
  const EN = [ // ข้อความ error เป็นอังกฤษ (SDK ต่างชาติแสดงให้ผู้ใช้เห็น) เก็บข้อความไทยไว้ใน message_th
    [/^ลิมิตเต็มแล้ว$/, () => 'Your plan limit is used up for now'], [/^คำสั่งเสียงยาวได้/, () => 'A voice command can be up to 1 minute long'], [/^ถอดเสียงไม่สำเร็จ/, () => 'Could not turn the audio into text, please try again'], [/^ยังไม่ได้ตั้งโมเดลถอดเสียง/, () => 'Speech to text is not available right now'],
    [/^API key ไม่ถูกต้อง/, () => 'Invalid API key.'],
    [/^ส่งคำขอเร็วเกินไป/, () => 'Rate limit reached: 60 requests per minute per key.'],
    [/^ไม่พบโมเดล "(.*)"/, (_, n) => `The model "${n}" does not exist or is not available to this key. List models at /v1/models.`],
    [/^(.*) ใช้ถึงเพดานรายเดือนแล้ว/, (_, n) => `${n} has reached its monthly cap on your plan.`],
    [/^ลิมิตแพลนเต็มแล้ว/, () => 'Plan limit reached.'],
    [/^แพลน (.*) ยังไม่รวมโหมด Agent/, (_, n) => `Plan ${n} does not include Agent mode (Pro and above, or an Agent pack). Turn Agent mode off to chat on your plan limits, or top up credit to use Agent pay-as-you-go.`],
    [/^แพลน (.*) ไม่รวมโมเดลนี้/, (_, n) => `Plan ${n} does not include this model and there is not enough credit.`],
    [/^เครดิตไม่พอสำหรับ/, () => 'Not enough credit for this request.'],
    [/^เครดิตไม่พอ/, () => 'Not enough credit.'],
    [/^key นี้ใช้ครบงบเดือนนี้แล้ว \(฿(.*)\)/, (_, b) => `This key has used its monthly budget (THB ${b}).`],
    [/^messages ต้องลงท้าย/, () => 'The last message must have role "user" or "tool".'],
    [/^โมเดล "(.*)" ไม่รองรับการส่งรูปภาพ/, (_, n) => `The model "${n}" does not accept images.`],
    [/^ข้อความยาวเกินไป/, () => 'The request is too long.'],
    [/^มีคำขอที่ใช้เครดิตค้างอยู่/, () => 'Another request paid from credit is still running on this account. Wait for it to finish.'],
    [/^โมเดลตอบไม่ได้ตอนนี้/, () => 'The model could not answer right now.'],
    [/^โมเดลนี้หยุดพักชั่วคราว.*?(หรือเลือกโมเดลอื่น)?$/, (_, alt) => 'This model is paused for a short time because of a problem on our side, not with your request. You were not charged. Please try again in a few minutes' + (alt ? ' or pick another model.' : '.')],
    [/^เซิร์ฟเวอร์ผิดพลาด/, () => 'Internal server error.'],
  ];
  const en = m => { for (const [r, f] of EN) { const g = m.match(r); if (g) return f(...g); } return m; };
  const fail = (m, s = 400, type = 'invalid_request_error', h = {}) => { lg.err = en(m); return out({ error: { message: en(m), message_th: m, type } }, s, h); };
  // ลิมิต/เงินไม่พอ: บอกเวลารีเซ็ตและลิงก์จ่ายเงิน · x-should-retry: false = Claude Code แสดงข้อความทันที (เดิมลองซ้ำเงียบๆ เกิน 1 นาที ดูเหมือนค้าง) · lg.quota ให้ตัวห่อ Codex ใช้ต่อ
  const quota = (th, s, o = {}, type = 'insufficient_quota') => {
    const q = lg.quota = quotaText(env, { head: [en(th), th], ...o }); lg.err = q.en;
    // paid_from: แอปคอมถึงรุ่น 0.24.1 หาคำว่า wallet ในคำตอบ 402 เพื่อรู้ว่าเงินของลูกค้าหมด (ไม่มีคำนี้ = นึกว่าผู้ให้บริการเงินหมด แล้วสลับโมเดลเอง)
    return out({ error: { message: q.en, message_th: q.th, type, ...(s === 402 ? { paid_from: 'wallet' } : {}), ...(q.resets_at ? { resets_at: q.resets_at } : {}), ...(q.url ? { url: q.url } : {}) } }, s, { 'x-should-retry': 'false' });
  };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (path === '/v1/dex/openapi.json' && req.method === 'GET') { const { DEX_OPENAPI } = await import('./dexspec.js'); return out(DEX_OPENAPI, 200, { 'cache-control': 'public, max-age=300' }); } // สเปก OpenDex Public API: ไม่ต้องใช้ key
  if (path.startsWith('/v1/up/')) return takeUp(req, env, path.slice(7)); // ไฟล์ที่ Claude Code, Codex ฯลฯ ส่งให้เครื่องมือใน MCP: ลิงก์มีลายเซ็น ไม่ใช้ key (upfiles.js)
  let walletKey = null; // ล็อก Wallet ทีละคำขอ: ต้องปลดทุกทางออก (สำเร็จ/ผิดพลาด) ไม่งั้นผู้ใช้ติดล็อก 3 นาที
  try {
    const isCall = req.method === 'POST' && ['/v1/chat/completions', '/v1/images/generations', '/v1/images/edits', '/v1/embeddings'].includes(path);
    const read = () => (lg.parsed ? Promise.resolve(lg.parsed) : readBody(req, path)).then(x => { lg.body ??= Date.now() - lg.t0; return x; });
    const size = +req.headers.get('content-length'), early = isCall && size > 0 && size <= 4e6 ? read().catch(() => null) : null; // รับข้อมูลไปพร้อมกับอ่านฐานข้อมูล · ก้อนใหญ่หรือไม่บอกขนาดรอให้ key ผ่านก่อน (คนไม่มี key ส่งก้อนยักษ์มาให้อ่านไม่ได้)
    const P = await lg.pre || null, key = apiKey(req); // P = ทุกอย่างที่ต้องรู้ อ่านมาแล้วในรอบเดียว (prefetch.js) · null = อ่านทีละเรื่องข้างล่าง
    const later = p => P ? ctx.waitUntil(p) : p; // งานเขียนฐานข้อมูล: ลูกค้าไม่ต้องรอ · ปิด api2_fast = รอให้เขียนเสร็จก่อนแบบเดิม
    const k = P ? P.key : key && await env.DB.prepare(KEY_SQL).bind(await sha(key), Date.now()).first();
    if (!k || k.banned) return fail('API key ไม่ถูกต้อง', 401, 'invalid_api_key');
    lg.kid = k.kid; lg.uid = k.id;
    if (k.ip_allow && !ipAllowed(k.ip_allow, ip(req, env))) return fail('This IP address is not allowed for this API key.', 403, 'permission_error');
    if ((path === '/v1/dex' || path.startsWith('/v1/dex/')) && path !== '/v1/dex/next' && path !== '/v1/dex/done' && path !== '/v1/dex/shot' && path !== '/v1/dex/file') return (await import('./dexpublic.js')).dexPublic(req, env, k, path, out, fail); // OpenDex Public API (สิทธิ์เท่าเจ้าของ key)
    if (path.startsWith('/v1/cut/')) { const { cutV1 } = await import('./cut.js'); return cutV1(req, env, k, path, out, fail); } // Kyber Cut (Premiere): ก่อนเช็ก Wallet เพราะคนทดลองอาจไม่มีเครดิต
    if (path === '/v1/agent/prompts' && req.method === 'GET') return (await import('./agentprompts.js')).agentPrompts(req, env, out); // ข้อความระบบที่แก้จากหลังบ้าน: ใช้ได้แม้ไม่มีแพลนหรือเครดิต
    // คำขอเรียกโมเดล: อ่านแพลน, นับ rate limit (คำสั่งเดียวได้ทั้งตัวนับและเวลารีเซ็ต), อ่าน body, แพ็ก Agent, เพดาน Wallet ต่อวัน, เครดิตเฉพาะโมเดล พร้อมกัน · เดิมรอทีละคำสั่ง
    const isAgentKey = /^(Desktop|Cloud) Agent/.test(k.kname || '');
    let [plan, packUsed, rate, b0, dayCapped, credits] = await Promise.all([planOf(env, k, P),
      isAgentKey && k.agent_pack_until > Date.now() ? env.DB.prepare('SELECT COALESCE(SUM(pack),0) x FROM usage WHERE user_id=? AND created_at>=?').bind(k.id, k.agent_pack_from || 0).first().then(r => r.x) : null,
      !isCall ? null : P?.rate || limitedInfo(env, 'api:' + k.kid, RPM, RPM_MS), isCall ? early || read() : null,
      isCall && k.wallet_day_cap > 0 && k.balance >= WALLET_MIN ? dayCapHit(env, k.id) : false,
      P ? P.credits : creditRows(env, k.id).catch(() => [])]);
    // แอป Desktop / Agent บนคลาวด์ ใช้ key ชื่อ "Desktop Agent" / "Cloud Agent": แพลนที่รวม Agent (Plus ขึ้นไป) ใช้ลิมิตแพลน · แพลนอื่นใช้แพ็ก Agent ก่อน แล้วค่อย Wallet
    if (path === '/v1/usage/summary' && req.method === 'GET') { const r = new URL(req.url).searchParams.get('range'), { usageSummary } = await import('./usagesum.js'); return out(await usageSummary(env, k, plan, ['7', '30', 'all'].includes(r) ? r : '7')); } // /usage ใน CLI / แอป Desktop (ใช้ API key)
    const packLeft = packUsed == null ? 0 : (k.agent_pack_units || 0) - packUsed;
    const quotaWal = th => quota(th, 402, { balance: 0 }); // ไม่ส่งเตือนตรงนี้: คนที่ไม่เคยใช้ Wallet จะได้อีเมล "เงินหมด" (เตือนตอนหักเงินจริงใน finish)
    // อ่านอย่างเดียว (รายชื่อโมเดล ยอดเงิน การใช้งาน) ใช้ได้แม้ไม่มีเงิน: โปรแกรมจะได้บอกยอดจริงแทน error
    const readOnly = req.method === 'GET' && (path === '/v1/models' || path.startsWith('/v1/models/') || INFO_PATHS.has(path));
    if (!readOnly && !(plan?.price > 0) && !(k.balance >= WALLET_MIN) && !(packLeft > 0) && !credits.length) return quotaWal('เครดิตไม่พอ'); // ไม่มีแพลนเสียเงิน: ใช้ได้ทุกโมเดลจาก Wallet ตามราคาขาย
    const canPlan = !!plan?.api_limit && k.use_plan !== 0 && !plan._team?.api_off; // หัวหน้าทีมปิด API ของสมาชิก = ใช้งบทีมไม่ได้ (ยังใช้ Wallet ของตัวเองได้)
    const allow = k.kmodels ? k.kmodels.split(',') : null; // key ที่จำกัดโมเดลไว้
    const mcIds = creditIds(credits), planSet = id => P?.planModels.get(id) || planModelsCached(env, id); // mcIds = โมเดลที่มีเครดิตเฉพาะโมเดล
    const [allPublic, planIds] = await Promise.all([P ? P.models.filter(m => env[m.key_name]) : modelsCached(env), !canPlan ? null : plan._planIds?.length > 1 ? Promise.all(plan._planIds.map(planSet)).then(a => new Set(a.flatMap(x => [...x]))) : planSet(plan.id)]);
    const models = allPublic.filter(m => (!allow || allow.some(a => slugIs(m, a))) && (m.public ? (!canPlan || k.balance >= WALLET_MIN || planIds.has(m.id) || mcIds.has(m.id)) : mcIds.has(m.id))); // โมเดลไม่สาธารณะ (ทดสอบ): ใช้ได้เฉพาะคนที่มีเครดิตของโมเดลนั้น
    if (path === '/v1/models') { const st = await import('./context.js').then(c => c.modelStatsApi(env)).then(r => r.json()).catch(() => ({})); return out({ object: 'list', data: models.map(m => ({ id: slug(m), object: 'model', created: 0, owned_by: m.provider, vision: !!m.vision, multiplier: m.multiplier ?? 1, cost: (m.cost_in || 0) + (m.cost_out || 0), ...(m.fallback_id && models.find(x => x.id === m.fallback_id) ? { fallback: slug(models.find(x => x.id === m.fallback_id)) } : {}), ...(st[m.id]?.ok != null ? { ok: st[m.id].ok } : {}) })) }); } // ok = % ตอบสำเร็จ 7 วัน: แอปใช้เลือกผู้ช่วยที่เสถียร // vision/multiplier: แอป Desktop ใช้เลือก "ตาช่วย" ให้โมเดลที่อ่านรูปไม่ได้
    if (path.startsWith('/v1/models/')) { const m = models.find(x => slugIs(x, decodeURIComponent(path.slice(11)))); return m ? out({ id: slug(m), object: 'model', created: 0, owned_by: m.provider }) : fail(`ไม่พบโมเดล "${decodeURIComponent(path.slice(11)).slice(0, 80)}" ดูรายชื่อที่ /v1/models`, 404); }
    // สั่ง Agent จากมือถือ: แอป Desktop ส่งความคืบหน้า/คำถามขออนุญาตของแชตนี้ขึ้นมา แล้วรับคำตอบ/ข้อความที่พิมพ์จากมือถือกลับไป
    if (path === '/v1/cowork/file' || path === '/v1/cowork/memory' || path === '/v1/cowork/usage' || path === '/v1/transcribe') { const { coworkV1 } = await import('./cowork.js'); return coworkV1(req, env, k, path, new URL(req.url), out, fail); } // Kyber Harness: ไฟล์ใหญ่ (วิดีโอ) ตรงกับ R2 · ถอดเสียงพร้อมเวลา (ตัดคลิป)
    if ((path === '/v1/dex/next' || path === '/v1/dex/done' || path === '/v1/dex/shot' || path === '/v1/dex/file') && req.method === 'POST') { // OpenDex ใช้เครื่องผู้ใช้: แอปเดสก์ท็อปรับงานที่ผู้ใช้อนุมัติแล้ว
      if (!/^Desktop Agent/.test(k.kname || '')) return fail('This endpoint is only for the Kyber desktop app.', 403, 'permission_error');
      return (await import('./dex.js')).dexV1(req, env, k, path, out, fail);
    }
    if (path === '/v1/remote/push' && req.method === 'POST') {
      if (!isAgentKey) return fail('This endpoint is only for Kyber Desktop and Kyber Cloud keys.', 403, 'permission_error');
      const b = await req.json().catch(() => ({})), cid = +b.chat_id;
      if (!await env.DB.prepare('SELECT 1 FROM chats WHERE id=? AND user_id=?').bind(cid, k.id).first()) { lg.logged = true; return fail('ไม่พบแชต', 404); } // แชตถูกลบ: แอปคอมรุ่นเก่าส่งซ้ำทุก 3-5 วินาทีไม่เลิก ไม่ต้องลง api_log
      await ensureRemote(env);
      const row = await env.DB.prepare('SELECT events,ask,answer,inbox FROM agent_remote WHERE chat_id=?').bind(cid).first();
      const parse = (t, d) => { try { return JSON.parse(t) ?? d; } catch { return d; } }; // แถวเก่าที่ JSON พัง (บั๊กตัดสตริงเดิม) ไม่ทำให้แชตนี้ error ถาวร
      const ev = [...(row ? parse(row.events || '[]', []) : []), ...(Array.isArray(b.events) ? b.events.slice(0, 200) : [])].slice(-300);
      let evJson = JSON.stringify(ev); // เกิน 400KB: ทิ้งเหตุการณ์เก่าสุดทีละชุด (เดิมตัดท้ายสตริง JSON → อ่านกลับไม่ได้)
      while (evJson.length > 400000 && ev.length) { ev.splice(0, Math.max(1, Math.ceil(ev.length / 10))); evJson = JSON.stringify(ev); }
      const full = String(b.ask?.detail || ''), cut = full.length > ASK_MAX; // ตัดที่ข้อความ ไม่ใช่ที่ JSON (เดิมตัดท้าย JSON ที่ 5,000 ตัว: คำสั่งยาวทำให้มือถืออ่านไม่ออก เลยไม่เห็นปุ่มอนุญาต) · ตัดแล้วต้องบอก ไม่งั้นผู้ใช้อนุญาตสิ่งที่มองไม่เห็น
      const ask = b.ask?.id ? JSON.stringify({ id: +b.ask.id, title: String(b.ask.title || '').slice(0, 300), detail: cut ? `${full.slice(0, ASK_MAX)}\n… ยังมีอีก ${full.length - ASK_MAX} ตัวอักษร ดูทั้งหมดที่คอม` : full, allowAll: !!b.ask.allowAll && !cut, ...(cut ? { cut: true } : {}) }) : null;
      await env.DB.prepare('INSERT OR REPLACE INTO agent_remote (chat_id,user_id,events,ask,answer,inbox,running,updated_at) VALUES (?,?,?,?,NULL,NULL,?,?)').bind(cid, k.id, evJson, ask, b.running ? 1 : 0, Date.now()).run();
      // คำถามใหม่: บอกแอปมือถือครั้งเดียว · แอปคอมส่งคำถามเดิมซ้ำทุก 3 วินาที และส่งมาอีกครั้งหลังตอบแล้ว จึงจำด้วยเนื้อหา
      if (ask && row?.ask !== ask && !await limited(env, `askpush:${cid}:${(await sha(ask)).slice(0, 16)}`, 1, 3600e3)) ctx.waitUntil(import('./push.js').then(p => p.pushApp(env, k.id, { kind: 'needs_you', chat_id: cid, url: '/chat?id=' + cid, en: ['Your computer needs your OK', 'The Agent is waiting. Tap to see what it wants to do'], th: ['คอมของคุณรอให้อนุญาต', 'Agent รออยู่ แตะดูว่าจะทำอะไร'] })));
      return out({ answer: row?.answer ? parse(row.answer, null) : null, inbox: row?.inbox ? parse(row.inbox, []) : [] });
    }
    // แอปบนคอม: Agent ทำงานเสร็จ/หยุด → แจ้งเตือนเข้ามือถือ (Web Push ของบัญชีนี้ ทุกเครื่องที่เปิดแจ้งเตือนไว้) · แตะแล้วเปิดแชตนั้น
    if (path === '/v1/agent/notify' && req.method === 'POST') {
      const b = await req.json().catch(() => ({})), cid = +b.chat_id || 0;
      if (await limited(env, 'anotify:' + k.id, 30, 3600e3)) return out({ ok: false, sent: 0 });
      if (cid && !await env.DB.prepare('SELECT 1 FROM chats WHERE id=? AND user_id=?').bind(cid, k.id).first()) return fail('ไม่พบแชต', 404);
      const { sendPush } = await import('./push.js');
      const sent = await sendPush(env, k.id, { title: String(b.ok === false ? 'Agent บนคอมหยุดก่อนเสร็จ' : 'Agent บนคอมทำงานเสร็จแล้ว').slice(0, 80), body: String(b.body || '').replace(/\s+/g, ' ').slice(0, 200), url: cid ? '/chat?id=' + cid : '/chat', kind: 'job_done', chat_id: cid || undefined });
      return out({ ok: true, sent });
    }
    // สถิติ Agent ในแอป Desktop (ไม่มีเนื้อหางาน): สำเร็จไหม กี่รอบ ใช้เงินเท่าไร → หลังบ้านเลือกโมเดลเริ่มต้นจากข้อมูลจริง
    if (path === '/v1/agent/stat' && req.method === 'POST') {
      const b = await req.json().catch(() => ({})), n = (v, mx) => Math.max(0, Math.min(mx, +v || 0));
      await env.DB.prepare('CREATE TABLE IF NOT EXISTS agent_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, model TEXT, mode TEXT, rounds INTEGER, tools INTEGER, ok INTEGER, ms INTEGER, charge REAL, pct REAL, error TEXT, version TEXT, os TEXT, created_at INTEGER)').run();
      if (await limited(env, 'astat:' + k.id, 200, 3600e3)) return out({ ok: false });
      await env.DB.prepare('INSERT INTO agent_runs (user_id,model,mode,rounds,tools,ok,ms,charge,pct,error,version,os,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(k.id, String(b.model || '').slice(0, 80), String(b.mode || '').slice(0, 10), n(b.rounds, 1000), n(b.tools, 5000), b.ok ? 1 : 0, n(b.ms, 864e5), n(b.charge, 1e4), n(b.pct, 1e4), b.error ? String(b.error).slice(0, 300) : null, String(b.version || '').slice(0, 20), String(b.os || '').slice(0, 30), Date.now()).run();
      // Kyber Harness telemetry (แอป 0.10+): ลองใหม่กี่ครั้ง วนซ้ำกี่ครั้ง cache hit % TTFT และสถิติต่อเครื่องมือ (ไม่มีเนื้อหางาน) · ตารางแยก ไม่แตะ agent_runs
      const h = b.harness && typeof b.harness === 'object' ? b.harness : null;
      if (h) {
        const tools = Object.fromEntries(Object.entries(h.perTool || {}).slice(0, 40).map(([t, v]) => [String(t).slice(0, 60), { calls: n(v?.calls, 5000), errors: n(v?.errors, 5000) }]));
        await env.DB.prepare('CREATE TABLE IF NOT EXISTS agent_harness (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, model TEXT, retries INTEGER, stuck INTEGER, tool_errors INTEGER, cache_hit REAL, ttft_ms INTEGER, tools TEXT, created_at INTEGER)').run();
        await env.DB.prepare('INSERT INTO agent_harness (user_id,model,retries,stuck,tool_errors,cache_hit,ttft_ms,tools,created_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(k.id, String(b.model || '').slice(0, 80), n(h.retries, 1000), n(h.stuck, 1000), n(h.toolErrors, 5000), n(h.cacheHit, 100), n(h.ttftMs, 6e5), JSON.stringify(tools).slice(0, 4000), Date.now()).run().catch(() => {});
      }
      return out({ ok: true });
    }
    // Connector (Remote MCP ที่ลูกค้าเชื่อมไว้บนเว็บ เช่น Gmail/Notion ผ่าน Zapier/Composio): Agent ในแอปเรียกผ่านเซิร์ฟเวอร์ token ไม่ออกจากเซิร์ฟเวอร์
    if (path === '/v1/adult') { const { adultV1 } = await import('./redhot.js'); return adultV1(req, env, k); } // รูป/คลิป 18+ จาก Kyber Harness (เฉพาะ key Cloud Agent ของงานที่ใช้โมเดล Uncen)
    if (path.startsWith('/v1/videos')) { const { videoV1 } = await import('./video.js'); const r = await videoV1(req, env, k, path); if (r) return r; } // สร้างวิดีโอผ่าน API (Kyber Harness บนคลาวด์ / ลูกค้า API)
    // connector, ปลั๊กอิน และ remote เป็นของแอป Kyber: key ที่ผู้ใช้เอาไปใส่เครื่องมืออื่นเข้าไม่ได้ (key หลุด = ไม่ถึงอีเมล/ไดรฟ์)
    if (!isAgentKey && (path.startsWith('/v1/mcp/') || (path === '/v1/plugins' && req.method !== 'GET'))) return fail('This endpoint is only for Kyber Desktop and Kyber Cloud keys.', 403, 'permission_error');
    if (path === '/v1/mcp/tools' || (path === '/v1/mcp/call' && req.method === 'POST')) {
      const ct = await connTools(env, k.id, { askOk: false, ids: (await env.DB.prepare('SELECT id FROM mcp_servers WHERE user_id=0 AND enabled=1').all().catch(() => ({ results: [] }))).results.map(x => x.id), prefix: 'rmcp_' });
      const tools = ct.tools.map(t => { const x = ct.map.get(t.function.name); return { name: t.function.name, description: t.function.description, parameters: t.function.parameters, sv: x.sv, tool: x.name }; }); // ไม่รวมเครื่องมือที่ผู้ใช้ตั้ง "ห้ามใช้" · แอปถามผู้ใช้เองก่อนใช้
      if (path === '/v1/mcp/tools') return out({ tools: tools.map(({ name, description, parameters }) => ({ name, description, parameters })) });
      if (await limited(env, 'vmcp:' + k.kid, 300, 3600e3)) return fail('เรียก connector บ่อยเกินไป', 429, 'rate_limit_error');
      const b = await req.json().catch(() => ({})), t = tools.find(x => x.name === b.name); if (!t) return fail('ไม่พบเครื่องมือ ' + String(b.name || '').slice(0, 80), 404);
      try { return out({ text: await shieldApp(env, String(await connCall(env, t.sv, t.tool, b.args && typeof b.args === 'object' ? b.args : {})).slice(0, 100000), { uid: k.id, name: String(t.sv.name || '').replace(/ · .*/, ''), door: 'api' }) }); }
      catch (e) { return out({ text: 'Error: ' + String(e.message).slice(0, 500) }); }
    }
    // ปลั๊กอินที่ Harness สร้างให้ตัวเอง: เก็บเป็น Skill / คำสั่งลัดของผู้ใช้ (ป้าย ai:<ชื่อ>) ใช้ได้ทั้งแชต แอปคอม และ Harness · ไม่มีส่วนที่รันโปรแกรม (MCP อยู่ในแอปคอมและต้องยืนยัน)
    if (path.startsWith('/v1/tiktok/')) { const { tiktokV1 } = await import('./tiktok.js'); return tiktokV1(req, env, k, plan, path); } // TikTok Auto (Beta) ของแอป Desktop
    if (path === '/v1/plugins') {
      const rows = async () => (await env.DB.prepare("SELECT name, description, content, COALESCE(as_text,0) t, plugin FROM skills WHERE user_id=? AND enabled=1 AND plugin LIKE 'ai:%' ORDER BY id").bind(k.id).all()).results;
      if (req.method === 'GET') {
        const by = new Map(); for (const r of await rows()) { const p = by.get(r.plugin) || { name: r.plugin.slice(3), title: r.plugin.slice(3), skills: [], commands: [] }; if (r.t) p.commands.push({ name: r.name, text: r.content }); else p.skills.push({ name: r.name, description: r.description, content: r.content }); by.set(r.plugin, p); }
        return out({ plugins: [...by.values()] });
      }
      if (req.method !== 'POST') return fail('method not allowed', 405);
      if (await limited(env, 'vplug:' + k.kid, 20, 3600e3)) return fail('สร้างปลั๊กอินบ่อยเกินไป', 429, 'rate_limit_error');
      const b = await req.json().catch(() => ({})), name = String(b.name || '').trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9-]{1,38}$/.test(name)) return fail('name ต้องเป็น a-z 0-9 -', 400);
      const label = 'ai:' + name, title = String(b.title || name).slice(0, 60);
      const sk = (Array.isArray(b.skills) ? b.skills : []).filter(x => x?.name && x?.content).slice(0, 6), cm = (Array.isArray(b.commands) ? b.commands : []).filter(x => x?.name && x?.text).slice(0, 8);
      if (!sk.length && !cm.length) return fail('ต้องมี skills หรือ commands', 400);
      if (/\b(sk-[\w-]{12,}|ghp_\w{20,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16}|xox[abp]-[\w-]{10,})\b/.test(JSON.stringify([sk, cm]))) return fail('ห้ามใส่ key/token ลับในปลั๊กอิน', 400);
      const have = (await env.DB.prepare('SELECT COUNT(*) n FROM skills WHERE user_id=? AND COALESCE(plugin,\'\')<>?').bind(k.id, label).first()).n;
      if (have + sk.length + cm.length > 30) return fail('Skill และคำสั่งลัดของผู้ใช้เต็ม 30 อันแล้ว ให้ผู้ใช้ลบของเดิมบางส่วนก่อน', 409);
      const ins = (n, d, c, t) => env.DB.prepare('INSERT INTO skills (user_id,name,description,content,enabled,created_at,as_text,plugin) VALUES (?,?,?,?,1,?,?,?)').bind(k.id, String(n).slice(0, 60), String(d).slice(0, 200), String(c).slice(0, 6000), Date.now(), t, label);
      await env.DB.batch([env.DB.prepare('DELETE FROM skills WHERE user_id=? AND plugin=?').bind(k.id, label), ...sk.map(x => ins(x.name, x.description || `จากปลั๊กอิน ${title} (AI สร้าง)`, x.content, 0)), ...cm.map(x => ins(String(x.name).replace(/^\//, ''), `คำสั่งลัดจากปลั๊กอิน ${title} (AI สร้าง)`, x.text, 1))]);
      return out({ ok: true, plugin: label, skills: sk.length, commands: cm.length });
    }
    if (path === '/v1/mcp') return mcpHttp(req, env, k, out, { slug, ask: body => innerChat(req, env, ctx, { t0: Date.now(), path: '/v1/chat/completions' }, body) }); // ค้นเว็บของ Kyber ใน Codex, OpenCode, Cursor, Cline (MCP แบบ HTTP)
    if (path === '/v1/web_search' && lg.search) return out(await searchFor(env, k, lg.search.query, lg.search)); // WebSearch ของ Claude Code (anthropicApi ข้างล่าง)
    // ค้นเว็บให้ agent ในแอป Desktop (ไม่คิดเงิน จำกัด 60 ครั้ง/ชม. ต่อ key)
    if (path === '/v1/web_search' && req.method === 'POST') {
      if (await limited(env, 'vws:' + k.kid, 60, 3600e3)) return fail('ค้นเว็บบ่อยเกินไป (60 ครั้ง/ชม.)', 429, 'rate_limit_error');
      const q = String((await req.json().catch(() => ({}))).query || '').trim(); if (!q) return fail('ไม่มีคำค้น', 400);
      const found = await webSearch(env, q, false, { uid: k.id, src: 'api' });
      // แอปคอม คลาวด์ และ CLI ที่ติดตั้งไปแล้วอ่านแค่ results: ตอนค้นไม่ได้จึงบอกผ่านผลหนึ่งรายการ ไม่งั้น AI จะเข้าใจว่าค้นแล้วไม่เจอ
      if (found.down) return out({ results: [{ title: 'Web search is out of service', url: '', content: SEARCH_DOWN }], down: true });
      // เว็บที่ถามถึงเปิดอ่านไม่ได้ (ไม่ให้บอทเข้า วาดหน้าด้วยสคริปต์): บอกเหตุผลกับที่อยู่ของเว็บนั้นเป็นรายการแรก ไม่อย่างนั้น AI เดา
      const site = /^((?:[a-z0-9-]+\.)+[a-z]{2,})\b/.exec(found.note || '')?.[1] || '';
      return out({ results: [...(found.note ? [{ title: `About ${site || 'this search'}`, url: site && `https://${site}/`, content: found.note }] : []), ...await shieldList(env, [...found], { uid: k.id, door: 'api' })], ...(found.note && { note: found.note }), ...(found.weak && { weak: true }) });
    }
    // แบบ OpenRouter: Cline / Kilo / Roo เรียกดูเครดิตที่เหลือทุกไม่กี่วินาที (เดิมตอบ 404 เต็มหน้าแอดมิน) · หน่วยเป็นบาทของ Wallet
    // แบบ one-api / LiteLLM: หลายโปรแกรมถามยอดเงินหรือข้อมูลโมเดลที่ path พวกนี้ (เดิมตอบ 404)
    if (path === '/v1/dashboard/billing/subscription' || path === '/v1/dashboard/billing/usage') {
      const used = k.spent_month === monthKey() ? +k.spent || 0 : 0, total = +(Math.max(0, +k.balance || 0) + used).toFixed(4);
      return out(path.endsWith('usage') ? { object: 'list', total_usage: +(used * 100).toFixed(2) } : { object: 'billing_subscription', has_payment_method: true, soft_limit_usd: total, hard_limit_usd: total, system_hard_limit_usd: total, access_until: Math.floor((k.plan_expires > Date.now() ? k.plan_expires : Date.now() + 30 * DAY) / 1000) });
    }
    if (path === '/v1/model/info' && req.method === 'GET') return out({ data: models.filter(m => m.provider !== 'embedding').map(m => ({ model_name: slug(m), litellm_params: { model: slug(m) }, model_info: { id: slug(m), mode: m.provider === 'image' ? 'image_generation' : 'chat', max_input_tokens: ctxMax(m), supports_vision: !!m.vision, supports_function_calling: m.provider !== 'image' } })) });
    if (path === '/v1/credits' || path === '/v1/key' || path === '/v1/auth/key' || path === '/v1/keys') {
      const used = k.spent_month === monthKey() ? +k.spent || 0 : 0, bal = Math.max(0, +k.balance || 0);
      return out(path === '/v1/credits' ? { data: { total_credits: +(bal + used).toFixed(4), total_usage: +used.toFixed(4) } } : { data: { label: k.kname || 'key', usage: +used.toFixed(4), limit: k.budget || null, limit_remaining: k.budget ? +Math.max(0, k.budget - used).toFixed(4) : null, is_free_tier: !(plan?.price > 0), balance: bal } });
    }
    if (INFO_PATHS.has(path) && req.method === 'GET') { // /v1/usage และชื่ออื่นที่โปรแกรมลูกค้าเดา (balance, wallet, plan …)
      const st = await usageStatus(env, k, plan);
      const month = monthKey(), keySpent = k.spent_month === month ? k.spent : 0;
      const days = Math.min(90, Math.max(0, Math.floor(+new URL(req.url).searchParams.get('days')) || 0)), extra = {};
      if (days) { // ประวัติจาก api_log ของ key นี้ (มีข้อมูลเมื่อเริ่มบันทึกแล้วเท่านั้น)
        const from = Date.now() - days * DAY;
        extra.history = (await env.DB.prepare("SELECT date((created_at+25200000)/1000,'unixepoch') date, COUNT(*) requests, SUM(status<400) ok, COALESCE(SUM(tin),0) tokens_in, COALESCE(SUM(tout),0) tokens_out, ROUND(COALESCE(SUM(charge),0),4) charge FROM api_log WHERE key_id=? AND created_at>=? GROUP BY date ORDER BY date").bind(k.kid, from).all()).results;
        extra.by_model = (await env.DB.prepare("SELECT model, COUNT(*) requests, COALESCE(SUM(tin),0) tokens_in, COALESCE(SUM(tout),0) tokens_out, ROUND(COALESCE(SUM(charge),0),4) charge FROM api_log WHERE key_id=? AND created_at>=? AND model IS NOT NULL GROUP BY model ORDER BY charge DESC").bind(k.kid, from).all()).results;
      }
      return out({ plan: plan.name, api_limit_enabled: !!plan.api_limit, key_use_plan: k.use_plan !== 0, wallet_balance: k.balance, key_spent_month: keySpent, key_budget: k.budget, usage: st, ...extra });
    }
    const isImg = path === '/v1/images/generations' || path === '/v1/images/edits', isEmb = path === '/v1/embeddings';
    if ((path !== '/v1/chat/completions' && !isImg && !isEmb) || req.method !== 'POST') return fail('not found', 404);
    const over = rate.over, rrow = rate;
    const secs = Math.max(1, Math.ceil(((rrow?.reset || 0) - Date.now()) / 1e3));
    rl = { 'x-ratelimit-limit-requests': '60', 'x-ratelimit-remaining-requests': String(Math.max(0, 60 - (rrow?.n || 0))), 'x-ratelimit-reset-requests': secs + 's' };
    if (over) return fail('ส่งคำขอเร็วเกินไป (60 ครั้ง/นาที)', 429, 'rate_limit_error', { 'retry-after': String(secs) });
    const b = isImg || isEmb ? b0 || {} : chatShape(b0 || {}), pool = allPublic.filter(x => (!allow || allow.some(a => slugIs(x, a))) && (isImg ? x.provider === 'image' : isEmb ? x.provider === 'embedding' : x.provider !== 'embedding'));
    const ask = String(b.model ?? '').slice(0, 80), seen = x => (x.public || mcIds.has(x.id)) && (!canPlan || k.balance >= WALLET_MIN || planIds.has(x.id) || mcIds.has(x.id)), shown = pool.filter(seen); // shown = ที่ลูกค้าคนนี้เรียกได้จริง (ไม่หลุดชื่อโมเดลทดสอบ)
    // หาไม่เจอ: บอกชื่อที่ใกล้เคียง · key ที่จำกัดโมเดล บอกว่าใช้ตัวไหนได้ · ไม่ใส่ชื่อ บอกให้เลือก
    const noModel = (sug = near(ask, shown), gone = false, next = null) => {
      const list = (allow ? shown : sug).slice(0, 4).map(slug).join(', '), blocked = allow && allPublic.some(x => x.public && slugIs(x, ask));
      const e = !ask.trim() ? ['No model was set in the request.', 'คำขอนี้ไม่ได้ใส่ชื่อโมเดล'] : blocked ? [`This API key is not allowed to use "${ask}".`, `key นี้ไม่ได้เปิดให้ใช้ "${ask}"`] : gone ? [`The model "${ask}" has been retired.`, `โมเดล "${ask}" เลิกให้บริการแล้ว`] : [`The model "${ask}" does not exist or is not available to this key.`, `ไม่พบโมเดล "${ask}"`];
      if (next) { lg.err = e[0]; lg.req ||= ask; return out({ error: { message: `${e[0]} This API key does not allow its replacement yet: ${slug(next)}. Allow it in the key settings: ${siteUrl(env)}/developers`, message_th: `${e[1]} ตัวที่มาแทนคือ ${slug(next)} แต่ key นี้ยังไม่ได้เปิดให้ใช้ · เปิดได้ในตั้งค่า key: ${siteUrl(env)}/developers`, type: 'invalid_request_error' } }, 404); } // key จำกัดโมเดลไว้: ลูกค้าเป็นคนเปิดเอง ไม่ขยายสิทธิ์ให้
      const names = list || (ask.trim() ? '' : shown.slice(0, 3).map(slug).join(', '));
      lg.err = e[0]; lg.req ||= ask || null; return out({ error: { message: `${e[0]}${names ? ` ${allow ? 'It can use' : ask.trim() ? 'Did you mean' : 'Try'}: ${names}${allow || !ask.trim() ? '.' : '?'}` : ''} List models at /v1/models.`, message_th: `${e[1]}${names ? ` ${allow ? 'ใช้ได้' : 'ลองใช้'}: ${names}` : ''} ดูรายชื่อที่ /v1/models`, type: 'invalid_request_error' } }, 404);
    };
    let m = (pool.find(x => slug(x) === b.model || x.api_model === b.model) || pool.find(x => slugIs(x, b.model)) || pool.find(x => slug(x) === slug({ name: String(b.model || '') })) || (bare(b.model) && pool.find(x => bare(slug(x)) === bare(b.model)))) || ((isImg || isEmb) && !b.model ? pool[0] : null); // ชื่อที่พิมพ์ต่างจาก ID เล็กน้อย (ตัวพิมพ์ใหญ่ เว้นวรรค _ เช่น "ChatGPT 6.2 Sol Uncen" จากแอปอย่าง OpenBot) ก็หาเจอ · OpenBot ห้ามจุดใน Model ID: chatgpt-6-2-sol-uncen / chatgpt-62-sol-uncen ก็ได้
    if (!m && ask.trim() && !isImg && !isEmb) { // ชื่อเก่า/มีส่วนที่โปรแกรมเติม: ใช้ตัวที่มาแทนในตระกูลเดียวกันถ้าไม่แพงกว่า ไม่งั้นแนะนำชื่อ (apihelp.js)
      const f = await findModel(env, ask, shown.filter(x => x.provider !== 'image'), { wide: allPublic.filter(x => seen(x) && !['image', 'embedding'].includes(x.provider)), plans: canPlan ? await Promise.all((plan._planIds?.length ? plan._planIds : [plan.id]).map(planSet)) : null, packs: mcIds, agentPack: packLeft > 0, uid: k.id, plan });
      if (f.m) m = f.m; else return noModel(f.near, f.retired, f.next);
    }
    if (!m) return noModel();
    // อ่านค่าล่าสุดของโมเดล + เพดานคำขอ/สัปดาห์ + ลิมิตแพลน + คำต้องห้าม + ส่วนบวกราคา พร้อมกัน · เพดานใช้ค่าจากรายการโมเดลที่จำไว้ (ค้างได้ไม่เกิน 30 วิ)
    if (canPlan && plan._subs?.length && planIds.has(m.id)) { const feats = { agent: plan.agent, api_limit: plan.api_limit, _planIds: plan._planIds }; plan = Object.assign(await pickBucket(env, k, plan, m.id), feats); } // หลายแพลน: ใบหลักก่อน เต็มแล้วสลับใบถัดไป
    const onPlan = canPlan && planIds.has(m.id) && (!isAgentKey || plan.agent); // Agent ใช้ลิมิตแพลนได้เฉพาะแพลนที่รวม Agent
    const Q = P && Date.now() - P.at < 2e3 ? P : null; // เนื้อหาคำขอมาช้ากว่า 2 วินาที: ยอดใช้ที่อ่านไว้เก่าแล้ว อ่านใหม่ (ไม่งั้นเปิดค้างไว้หลายคำขอตอนลิมิตเหลือ แล้วส่งเนื้อหาตอนลิมิตเต็ม ผ่านหมดทุกอัน)
    // เครดิต Claude, โควตาโมเดลฟรี และตัวตัดวงจร อ่านพร้อมชุดนี้ (เดิมรอทีละคำสั่ง 2-4 รอบก่อนยิงต้นทาง) · มี P แล้ว = แทบไม่ต้องถามฐานข้อมูลอีก
    const [fresh, reqCapped, capped, st, blockWords, markup, ccLeft, freeUsed] = await Promise.all([Q ? m : env.DB.prepare('SELECT * FROM models WHERE id=?').bind(m.id).first(), reqCapHit(env, k, m),
      onPlan ? capHit(env, k, plan, m) : false, onPlan ? usageStatus(env, k, plan, Q) : null, P ? P.set.block_words : getSetting(env, 'block_words'), P ? P.set.price_markup : getSetting(env, 'price_markup'),
      !onPlan || !isClaudeEco(m) ? 0 : Q ? Q.cc : claudeCreditLeft(env, k.id).then(r => r.left),
      onPlan && isFreeModel(plan, m.id) ? env.DB.prepare('SELECT COUNT(*) n FROM usage WHERE user_id=? AND model_id=? AND created_at>? AND units<=1e-9').bind(k.id, m.id, Date.now() - DAY).first().then(r => r.n) : null,
      isEmb ? null : modelDown(env, m.id).catch(() => false)]); // modelDown: อุ่น memo ไว้ให้ตัวตัดวงจรข้างล่าง
    // รายการโมเดลค้างจาก memo ได้ 30 วิ: ถ้าแอดมินเพิ่งปิด/ซ่อนโมเดล ต้องปฏิเสธทันที (เดิมเรียกโมเดลที่ปิดแล้วได้อีกนานสุด 30 วิ)
    if (!fresh || !fresh.active || (!fresh.public && !mcIds.has(fresh.id))) return noModel(near(ask, shown.filter(x => x.id !== m.id)));
    Object.assign(m, fresh); // ราคา/ตั้งค่าล่าสุดเสมอ
    if (reqCapped) return fail(`${m.name} reached its request cap (${m.req_cap} per 4 hours).`, 429, 'rate_limit_error', { 'x-should-retry': 'false' });
    let billingMode = 'wallet';
    // เครดิตเฉพาะโมเดล: ใช้ก่อนแพลน/Wallet · คำขอที่ค่า input อย่างเดียวเกินเครดิตที่เหลือ ไปใช้แพลน/Wallet แทน (กันใช้เกินแพ็ก)
    if (mcIds.has(m.id) && creditLeft(credits, m.id) >= estInCost(m, b)) billingMode = 'mcredit';
    const ccOk = ccLeft > 0 && ccLeft >= estInCost(m, b); // คำขอที่ค่า input เกินเครดิตที่เหลือ ไม่ใช้เครดิต (กันใช้เกิน) // เครดิต Claude ที่แถม (Pro X2 ขึ้นไป)
    if (billingMode === 'mcredit') { /* ไม่ตรวจลิมิตแพลน/Wallet */ }
    else if (freeUsed != null && freeUsed < freeCap(plan)) billingMode = 'free'; // โมเดลฟรีของแพลน: ไม่หักลิมิต ใช้ได้แม้ลิมิตเต็ม (ครบโควตาวันแล้วหักลิมิตตามปกติ)
    else if (onPlan) {
      if (capped && !ccOk) return quota(`${m.name} ใช้ถึงเพดานรายเดือนแล้ว`, 429, { reset: st.resetWeek, link: null, action: null, free: (await freeLeft(env, k.id, plan, shown.filter(x => planIds.has(x.id)), m.id)).map(slug) });
      if (ccOk && (k.cc_first === 1 || capped || limitFull(st))) billingMode = 'credit';
      else if (!limitFull(st)) { billingMode = 'plan'; lg.st = st; } // lg.st: บอก % ให้ Codex (codexUsage)
      else if (k.wallet_overflow && k.balance >= WALLET_MIN) billingMode = 'wallet';
      else {
        ctx.waitUntil(limitAlert(env, k, plan, st).catch(() => {}));
        return quota('ลิมิตแพลนเต็มแล้ว', 429, { reset: limitBack(st), round: fullRound(st), balance: k.balance || 0, free: (await freeLeft(env, k.id, plan, shown.filter(x => planIds.has(x.id)), m.id)).map(slug) });
      }
    } else if (packLeft > 0) billingMode = 'pack';
    else if (!(k.balance >= WALLET_MIN)) {
      // โมเดลอยู่ในแพลน แต่เรียกจากโหมด Agent และแพลนไม่รวม Agent: บอกตรงๆ (เดิมขึ้นว่า "แพลนไม่รวมโมเดลนี้" ทำให้ลูกค้างง)
      if (canPlan && isAgentKey && !plan.agent && planIds.has(m.id)) return quotaWal(`แพลน ${plan.name} ยังไม่รวมโหมด Agent (มีในแพลน Plus ขึ้นไป หรือซื้อแพ็ก Agent) · ปิดโหมด Agent เพื่อแชตตามปกติด้วยลิมิตแพลน หรือเติมเครดิตเพื่อใช้ Agent แบบจ่ายตามใช้`);
      return quotaWal(canPlan ? `แพลน ${plan.name} ไม่รวมโมเดลนี้ และเครดิตไม่พอ` : 'เครดิตไม่พอ');
    }
    if (billingMode === 'wallet' && dayCapped) return quota('Daily credit limit reached (set on the account page).', 429, { reset: bkkMidnight(), link: '/account', action: ['Change the daily limit', 'แก้เพดานต่อวัน'] });
    const month = monthKey(), spent = k.spent_month === month ? k.spent : 0;
    if (k.budget != null && spent >= k.budget) return quota(`key นี้ใช้ครบงบเดือนนี้แล้ว (฿${k.budget})`, 429, { reset: nextMonth(), link: '/developers', action: ['Raise the budget of this key', 'เพิ่มงบของ key นี้'] });
    // พารามิเตอร์แบบ OpenAI: ตรวจแล้วส่งต่อให้โมเดล (ค่าผิดรูปแบบ = 400 ไม่ทิ้งเงียบๆ)
    const extra = {}, imageOpts = {};
    for (const [k, lo, hi] of [['temperature', 0, 2], ['top_p', 0, 1], ['presence_penalty', -2, 2], ['frequency_penalty', -2, 2]]) if (b[k] != null) { if (typeof b[k] !== 'number' || !(b[k] >= lo && b[k] <= hi)) return fail(`${k} must be a number between ${lo} and ${hi}.`, 400); extra[k] = b[k]; }
    if (b.seed != null) { if (!Number.isInteger(b.seed)) return fail('seed must be an integer.', 400); extra.seed = b.seed; }
    if (b.stop != null) { const st = typeof b.stop === 'string' ? [b.stop] : b.stop; if (!Array.isArray(st) || st.length > 4 || st.some(x => typeof x !== 'string' || !x || x.length > 64)) return fail('stop must be a string or up to 4 strings.', 400); extra.stop = st; }
    const rf = b.response_format;
    if (rf != null) { if (!['text', 'json_object', 'json_schema'].includes(rf.type)) return fail('response_format.type must be text, json_object or json_schema.', 400); if (rf.type !== 'text') extra.response_format = rf; }
    if (isImg) {
      if (b.n != null && b.n !== 1) return fail('Only n=1 is supported.', 400);
      if (b.size != null) { if (!/^(auto|\d{3,4}x\d{3,4})$/.test(b.size)) return fail('size must be auto or WIDTHxHEIGHT, for example 1024x1024.', 400); imageOpts.size = b.size; }
      if (b.quality != null) { if (!['auto', 'low', 'medium', 'high', 'standard', 'hd'].includes(b.quality)) return fail('quality must be auto, low, medium, high, standard or hd.', 400); imageOpts.quality = b.quality; }
      b.stream = false;
    }
    let embIn = null;
    if (isEmb) {
      embIn = typeof b.input === 'string' ? [b.input] : Array.isArray(b.input) && b.input.every(x => typeof x === 'string') ? b.input : null;
      if (!embIn?.length || embIn.length > 128 || embIn.some(x => !x)) return fail('input must be a string or an array of up to 128 non-empty strings.', 400);
      if (embIn.join('').length > 400000) return fail('ข้อความยาวเกินไป', 413);
      b.stream = false;
    }
    const refImgs = isImg ? (Array.isArray(b.images) ? b.images : b.image ? [].concat(b.image) : []).map(x => typeof x === 'string' ? x : x?.image_url?.url || x?.url).filter(x => typeof x === 'string' && /^(data:image\/(png|jpeg|webp);base64,|https:\/\/)/.test(x)).slice(0, 16) : [];
    if (path === '/v1/images/edits' && !refImgs.length) return fail('image is required (1-16 reference images).', 400);
    const msgs = isEmb ? [{ role: 'user', content: embIn.join('\n') }] : isImg ? [{ role: 'user', content: refImgs.length ? [{ type: 'text', text: String(b.prompt || '').trim().slice(0, 4000) }, ...refImgs.map(url => ({ type: 'image_url', image_url: { url } }))] : String(b.prompt || '').trim().slice(0, 4000) }] : Array.isArray(b.messages) ? b.messages : [];
    if (isImg && !String(b.prompt || '').trim()) return fail('prompt is required.', 400);
    const text = partsText, flow = b.tools?.length || msgs.some(x => x?.role === 'tool') ? sysInPlace(msgs) : msgs; // flow: แชตที่ไม่มีเครื่องมือยังรวมข้อความ system ไว้บนสุดเหมือนเดิม
    const hasImg = c => Array.isArray(c) && c.some(x => x?.type === 'image_url');
    const normContent = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x?.type === 'text' || x?.type === 'image_url') : '';
    let system = [m.sys_prompt?.trim(), ...flow.filter(isSys).map(x => text(x.content))].filter(Boolean).join('\n\n'); // sys_prompt = บุคลิกประจำโมเดล (เช่นโมเดลการเงิน) มาก่อนคำสั่งของผู้เรียก
    let systemBlocks = Array.isArray(b._sys_blocks) && b._sys_blocks.length ? [...(m.sys_prompt?.trim() ? [{ type: 'text', text: m.sys_prompt.trim() }] : []), ...b._sys_blocks] : null;
    const hist = toolPics(flow.filter(x => ['user', 'assistant', 'tool'].includes(x?.role)), !!m.vision).map(x => x.role === 'tool'
      ? { role: 'tool', tool_call_id: String(x.tool_call_id || ''), content: typeof x.content === 'string' ? x.content : JSON.stringify(x.content ?? '') }
      : x.role === 'assistant' && Array.isArray(x.tool_calls) && x.tool_calls.length
        ? { role: 'assistant', content: text(x.content) || null, tool_calls: x.tool_calls, ...(typeof x.reasoning_content === 'string' && x.reasoning_content ? { reasoning_content: x.reasoning_content.slice(0, 60000), ...(typeof x.reasoning_signature === 'string' && x.reasoning_signature && x.reasoning_content.length <= 60000 ? { reasoning_signature: x.reasoning_signature.slice(0, 20000) } : {}) } : {}) }
        : { role: x.role, content: normContent(x.content), ...(x.role === 'assistant' && typeof x.reasoning_content === 'string' && x.reasoning_content ? { reasoning_content: x.reasoning_content.slice(0, 60000) } : {}) }).filter(x => x.role === 'tool' || (x.tool_calls?.length) || (Array.isArray(x.content) ? x.content.length : x.content));
    if (await blockedText(env, () => hist.map(x => text(x.content)).join('\n'), blockWords)) return fail('This request contains content that is not accepted.', 400, 'invalid_request_error');
    if (extra.response_format && m.provider !== 'openai') { // Claude/Responses ไม่มี JSON mode แบบ chat/completions: สั่งผ่านคำสั่งระบบ
      const jsonHint = 'Respond with a single valid JSON value only: no prose, no code fences.' + (extra.response_format.json_schema?.schema ? ' It must match this JSON Schema: ' + JSON.stringify(extra.response_format.json_schema.schema).slice(0, 4000) : '');
      system += (system ? '\n\n' : '') + jsonHint; if (systemBlocks) systemBlocks.push({ type: 'text', text: jsonHint });
      delete extra.response_format;
    }
    // จบด้วยข้อความของ AI เอง (Codex ต่อใหม่หลังสายหลุดกลางคำตอบ · โปรแกรมที่ให้เขียนต่อ): ต้นทางหลายเจ้าไม่รับ เดิมตอบ 400 งานจึงล้มทั้งงาน → ต่อท้ายว่าให้ทำต่อ
    if (hist.at(-1)?.role === 'assistant' && !hist.at(-1).tool_calls?.length) { hist.push({ role: 'user', content: GO_ON }); const r = b._raw?.messages; if (Array.isArray(r) && r.at(-1)?.role === 'assistant') b._raw = { ...b._raw, messages: [...r, { role: 'user', content: GO_ON }] }; }
    if (!hist.length || !['user', 'tool'].includes(hist.at(-1).role)) return fail('messages ต้องลงท้ายด้วยข้อความของ user หรือ tool', 400);
    let visionFb = null; // โมเดลที่ขออ่านรูปไม่ได้: ส่งไปตัวสำรองที่อ่านรูปได้แทน (ไม่ต้องให้ต้นทางตอบ 400 ก่อน) · ไม่มีตัวสำรองที่อ่านรูปได้ = แจ้งลูกค้าเหมือนเดิม
    if (hist.some(x => hasImg(x.content)) && !m.vision && m.provider !== 'image' && !(visionFb = await fallbackFor(env, m, { vision: true }).catch(() => null))) return fail(`โมเดล "${slug(m)}" ไม่รองรับการส่งรูปภาพ`, 400);
    // ผลเทส ติดตั้ง และ build ยาว ๆ: ย่อเหลือ error กับสรุป (logs.js) ก่อนถึงโมเดล · ปิดได้ต่อ key หรือด้วย header เดียวกับข้างล่าง · โมเดลขอฉบับเต็มเองได้ด้วย # full
    const logs = isImg || isEmb || k.kfull || req.headers.get('x-kyber-full-context') === '1' ? null : squeezeTools(hist);
    if (logs?.saved && Array.isArray(b._raw?.messages)) b._raw = { ...b._raw, messages: squeezeRaw(b._raw.messages) };
    if (logs?.fresh) ctx.waitUntil(env.DB.prepare('INSERT INTO settings (key,value) VALUES (?1,?2) ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+?2').bind('log_saved:' + monthKey(), logs.fresh).run().catch(() => {})); // ตัวอักษรที่ลดได้ รวมทั้งเดือน (log ละครั้ง) ไม่เก็บว่าเป็นของใคร
    // กันลิมิตหมดไว: เครื่องมืออย่าง OpenCode ที่ตั้ง context ไว้ใหญ่ (เดิมเราแนะนำ 1M) ส่งบทสนทนา 300K+ token ทุกรอบ · ประวัติยาวเกิน ~150K token = ย่อผลเครื่องมือเก่า (เก็บ 6 รอบล่าสุดเต็ม)
    // จุดย่อเลื่อนทีละช่วง (slimSteps) → prompt cache ส่วนต้นยังใช้ได้ · ปิดได้ด้วย header x-kyber-full-context: 1
    // Claude Eco: ผู้ให้บริการแคชได้แค่ ~21% (วัดจริง) ส่งบริบทยาวซ้ำ = จ่ายเกือบเต็มทุกรอบ → ย่อผลเก่าตั้งแต่ ~60K token
    const guard = isClaudeEco(m) ? CTX_GUARD_ECO : CTX_GUARD;
    let anchors = [];
    if (req.headers.get('x-kyber-full-context') !== '1' && histChars(hist) > guard) { if (isClaudeEco(m)) slimTools(hist, 6, 4000); else anchors = slimSteps(hist); }
    // Kyber Memory (เปิดต่อ key): แนบโน้ตของโปรเจกต์นี้จากเซสชันก่อนท้าย system · โปรเจกต์ = working directory ที่โปรแกรมใส่ใน system prompt
    if (k.kboost && !isImg && !isEmb) { const bt = kyberBoost(msgs); system += bt; if (systemBlocks) systemBlocks.push({ type: 'text', text: bt.trim() }); } // Kyber Boost (เปิดต่อ key): กฎคุณภาพ + สกิลดีไซน์เมื่อของานภาพ
    const proj = k.kmem && !isImg && !isEmb ? await projectOf(system, msgs).catch(() => null) : null;
    if (proj) { const mem = memoryBlock(await loadMemory(env, k.kid, proj).catch(() => '')); if (mem) { system += mem; if (systemBlocks) systemBlocks.push({ type: 'text', text: mem.trim() }); } }
    const histLen = histChars(hist); lg.req ||= String(b.model ?? '').slice(0, 80) || null;
    if (histLen > 4e6) return fail('ข้อความยาวเกินไป', 413); // ~1M token: ทุกโมเดล context 1.05M (เดิม 800K ตัวอักษร = เครื่องมือแบบ Claude Code / OpenCode ชนเร็ว)
    // กันส่ง prompt ใหญ่ชุดเดิมซ้ำ: คำขอ ~100K+ token ที่ล้มเหลว (ตอบว่าง/พังกลางทาง) ต้นทางยังคิดค่า input เต็มทุกครั้ง · โปรแกรมลูกค้าบางตัว retry รัว (เคยเจอ 913K token × 4 ครั้งใน 37 วินาที)
    // ยอมให้ลองซ้ำได้ 1 ครั้ง · ส่งไปแล้วล้มครบ 2 ครั้งใน 10 นาที (นับรวม Self-Heal) = ครั้งถัดไปตอบ 400 ทันทีโดยไม่ส่งต่อ (400 = โปรแกรมส่วนใหญ่ไม่ retry ต่อ)
    const bigFp = !isImg && !isEmb && histLen + system.length >= BIG_RETRY_CHARS ? 'bigfail:' + k.id + ':' + m.id + ':' + (await sha(system + '\n' + JSON.stringify(hist, (_, v) => isPic(v) ? v.length + v.slice(-64) : v))).slice(0, 24) : null;
    if (bigFp && (Q ? Q.big.get(bigFp) : (await env.DB.prepare('SELECT n FROM rate WHERE key=? AND reset>?').bind(bigFp, Date.now()).first())?.n) >= BIG_RETRY_MAX) return fail(`This exact large request (~${Math.round((histLen + system.length) / 3000)}K tokens) already failed ${BIG_RETRY_MAX} times in the last 10 minutes, so it was not sent again (each attempt is billed in full by the provider). Run /compact or start a new session, or switch model, then try again.`, 400, 'invalid_request_error');
    const healMax = bigFp ? 1 : HEAL_TRIES; // prompt ใหญ่: Self-Heal ลองซ้ำได้ครั้งเดียว (ทุกครั้งต้นทางคิด input เต็ม)
    const cacheTtl = (histLen + system.length) >= 80000 ? '1h' : null; // context ยาว (~25K+ token): ใช้ cache 1 ชม. กันหมดอายุตอนหยุดอ่านโค้ดเกิน 5 นาที (ถ้า upstream ไม่รองรับ ai.js ถอยกลับ 5 นาทีเอง)
    const effort = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'on'].includes(b.reasoning_effort) ? b.reasoning_effort : null, id = 'chatcmpl-' + rand(12), created = Math.floor(Date.now() / 1000);
    const tools = Array.isArray(b.tools) && b.tools.length ? b.tools : undefined, toolChoice = b.tool_choice; lg.effort = effort; lg.stream = b.stream ? 1 : 0;
    let maxTokens = +b.max_tokens || +b.max_completion_tokens || undefined;
    if (billingMode === 'wallet') { // ตัดเงินหลังตอบ: จำกัดผลลัพธ์ไม่ให้เกินยอดที่เหลือ และให้ใช้ Wallet ทีละคำขอต่อผู้ใช้ กันยิงขนานจนยอดติดลบ
      const pr = await priceOf(env, m, false, markup), need = Math.ceil((histLen + system.length) / 2) * pr.in / 1e6, room = k.balance - need;
      if (pr.req > 0 ? k.balance < pr.req : (!(room > 0) || (isImg && room < pr.out))) return quota('เครดิตไม่พอสำหรับคำขอนี้', 402, { amt: Math.max(100, Math.ceil((need + (pr.req || 0)) / 50) * 50) });
      // ยิงพร้อมกันได้ WALLET_SLOTS คำขอต่อบัญชี (OpenCode/Claude Code มี sub-agent + หลาย session) · ช่องแรกได้งบครึ่งหนึ่ง ช่องที่เหลือแบ่งอีกครึ่งเท่ากัน รวมไม่เกินยอดที่เหลือ · (เครื่องมือเขียนโค้ดยิงขนาน) · ช่องที่ k ได้งบ 1/2^(k+1) ของยอดที่เหลือ รวมทุกช่องไม่เกินยอดจริง Wallet จึงไม่ติดลบ
      const slots = slotKeys('walletlock:', k.id, WALLET_SLOTS), slot = await takeSlot(env, slots); walletKey = slots[slot] || null;
      if (walletKey && !(pr.req > 0)) maxTokens = Math.min(maxTokens || Infinity, Math.max(1, Math.floor(room * (slot ? 1 / (2 * (WALLET_SLOTS - 1)) : 0.5) * 1e6 / Math.max(pr.out, 1e-9)))); // คิดเหมาต่อ request ไม่ต้องจำกัดความยาวตามยอดที่เหลือ
      if (!walletKey) return fail(`Too many requests paid from credit at once (max ${WALLET_SLOTS}). Wait for one to finish.`, 429, 'rate_limit_error', { 'retry-after': '5' });
    } else if (billingMode === 'credit' || billingMode === 'mcredit') { // ยิงขนานได้สูงสุด CREDIT_SLOTS ช่อง (หลาย session + sub-agent ของ Claude Code/OpenCode แต่กันยิงรัว 60 ครั้งตอนเครดิตใกล้หมด)
      const slots = slotKeys('creditlock:', k.id, CREDIT_SLOTS); walletKey = slots[await takeSlot(env, slots)] || null;
      if (!walletKey) return fail(`Too many credit-billed requests at once (max ${CREDIT_SLOTS}). Wait for one to finish.`, 429, 'rate_limit_error', { 'retry-after': '3' });
    }
    let activeModel = m; if (visionFb) { await later(logFallback(env, m, visionFb, 'อ่านรูปไม่ได้', 'api', k.id)); activeModel = visionFb; } lg.model = slug(m); lg.req = String(b.model ?? '').slice(0, 80) || slug(m); // req = โมเดลที่ลูกค้าขอ · model = โมเดลที่ตอบจริง (ต่างกัน = สลับไปโมเดลสำรอง)
    const fbInfo = () => activeModel.id !== m.id ? { requested: slug(m), answered_by: slug(activeModel) } : undefined; // บอกลูกค้าตรงๆ เมื่อโมเดลที่ขอล่มแล้วตอบด้วยโมเดลสำรอง
    const usageOut = u => ({ prompt_tokens: u.fresh + u.read + u.write, completion_tokens: u.out, total_tokens: u.fresh + u.read + u.write + u.out, prompt_tokens_details: { cached_tokens: u.read }, ...(u.astra ? { astra: u.astra } : {}) });
    const estUsage = (outChars) => ({ fresh: Math.ceil((histChars(hist) + system.length) / 2), read: 0, write: 0, out: Math.ceil(outChars / 2), flag: 'est' });
    let answerText = null; // คำตอบล่าสุด (ใช้อัปเดต Kyber Memory)
    const memSummarize = async prompt => { // โมเดลที่ถูกที่สุดที่มีคีย์สรุปโน้ตโปรเจกต์ · ต้นทุนของเรา ไม่หักลิมิตลูกค้า
      const cm = (await env.DB.prepare("SELECT * FROM models WHERE active=1 AND provider NOT IN ('image','embedding') AND (req_cost IS NULL OR req_cost=0) ORDER BY cost_in+cost_out LIMIT 5").all()).results.find(x => env[x.key_name]);
      if (!cm) return ''; let s0 = '', us = null;
      for await (const e of callModel(env, cm, [{ role: 'user', content: prompt }], { system: MEM_SYS, maxTokens: 700 })) { if (e.back) s0 = ''; if (e.t) s0 += e.t; if (e.usage) us = e.usage; }
      if (us) await logUsage(env, k.id, cm, us, { units: false, src: 'system' }).catch(() => {});
      return s0;
    };
    let badReq = null; // error 400 แรกจากต้นทาง: ใช้ตอบลูกค้า แม้ fallback ถัดไปจะพังด้วยเหตุอื่น
    let healN = 0; const healLog = (why, u0) => { healN++; return later(Promise.all([bigFp && limited(env, bigFp, 1e9, BIG_RETRY_MS), event(env, 'heal', activeModel.id, JSON.stringify({ uid: k.id, kid: k.kid, why, n: healN })), u0 && logUsage(env, k.id, activeModel, u0, { units: false, src: 'system' })]).catch(() => {})); }; // คำตอบที่พังไม่คิดเงินลูกค้า (เราจ่ายเอง)
    const finish = async (u, outChars, flag = null, chat = false) => { // flag: gone = ลูกค้าตัดกลางทาง · part = ผู้ให้บริการพังกลางคำตอบ (โชว์ในหลังบ้าน)
      const f0 = u || (outChars > 0 ? estUsage(outChars) : null);
      // ไม่คิดเงินลูกค้าเมื่อเป็นความผิดของผู้ให้บริการ: พังกลางคำตอบ (part) หรือตอบว่างเปล่า · ยังบันทึกต้นทุนไว้ให้หลังบ้านเห็น (flag มี +refund)
      // พังกลางคำตอบแต่ลูกค้าได้ข้อความไปแล้ว: คิดเฉพาะ output ที่ส่งถึง (ไม่คิด input) · เดิมคืนทั้งหมดทั้งที่ผู้ให้บริการเก็บเงินเรา (รั่ว ~฿235/7 วัน, 3 ธ.ค. 2569)
      const partOut = flag === 'part' && f0?.out > 0 && outChars > 0 && !flat(activeModel);
      const failed = (flag === 'part' && !partOut) || (chat && !flag && outChars === 0 && f0 && !(f0.out > 0)); // chat: คำตอบแชตที่ว่างจริง (ไม่ใช่ embeddings/รูป)
      const finalU = f0 && (flag || failed) ? { ...f0, flag: [flag, f0.flag && flag ? 'est' : f0.flag, failed && 'refund', partOut && 'outonly'].filter(Boolean).join('+') } : f0;
      if (bigFp && (failed || (f0 && !(f0.out > 1) && outChars <= 2))) await later(limited(env, bigFp, 1e9, BIG_RETRY_MS).catch(() => {})); // นับครั้งที่ prompt ใหญ่ชุดนี้ล้ม (ต้นทางคิดเงินไปแล้ว)
      const billU = partOut ? { fresh: 0, read: 0, write: 0, out: Math.min(f0.out, Math.ceil(outChars / 2)) } : null; // out ไม่เกินตัวอักษรที่ส่งจริง/2
      const on = !!finalU && !failed, now = Date.now(), pack = billingMode === 'pack', opt = { plan, set: P?.set, src: pack ? 'agent' : 'api', units: false };
      if (on) Object.assign(opt, { billU, pack, wallet: billingMode === 'wallet' ? 'api' : null, units: billingMode === 'plan' || (billingMode === 'free' && ((activeModel.id !== m.id && !freeSub.has(activeModel.id)) || finalU.fresh + finalU.read + finalU.write >= FREE_CTX)) });
      const bill = finalU ? await usageBill(env, k.id, activeModel, finalU, opt) : { charge: 0, real: 0, items: [] }, items = bill.items, cost = on ? finalU._cost || 0 : 0; let charge = bill.charge;
      if (on && billingMode === 'credit') items.push(['claude', cost, k.id, now]); // หักจากเครดิตที่แถมแทนลิมิต · อยู่ในชุดเดียวกับบิล คำขอถัดไปจึงเห็นยอดที่หักแล้ว
      const payPack = async () => { const pay = await payModelCredit(env, k.id, [activeModel, m], cost).catch(() => ({ taken: [], charge: 0 })); lg.pack_tok = packTokensOf(pay.taken); if (pay.charge > 0) bill.row.charge = lg.charge = charge += pay.charge; };
      let easy = P && on && billingMode === 'mcredit' ? easyCredit(credits, [activeModel, m], cost) : null; // pack_tok ใน log = token ที่หักจากแพ็กจริง (โมเดลแพงหักมากกว่า token ดิบ)
      if (easy) lg.pack_tok = packTokensOf([{ ...easy, take: cost }]); else if (on && billingMode === 'mcredit') await payPack(); // เครดิตใกล้หมด: ต้องรู้ก่อนว่าขาดเท่าไรจึงบอกลูกค้าได้
      if (finalU) finalU.astra = { charge_thb: charge, week_pct: plan?.limit_week > 0 && finalU._units ? +(finalU._units / plan.limit_week * 100).toFixed(4) : 0, ...(ctxTip(finalU) ? { tip: ctxTip(finalU) } : {}), ...(finalU._pack ? { pack_pct: +(finalU._pack / (k.agent_pack_units || 1) * 100).toFixed(4) } : {}) }; // ค่าใช้จ่ายคำขอนี้: บาทจาก Wallet / % ลิมิตเดือน (แอป Desktop ใช้คุมเพดานต่องาน)
      lg.units = finalU?._units || 0; lg.model = slug(activeModel); lg.tin = finalU ? finalU.fresh + finalU.read + finalU.write : 0; lg.tout = finalU?.out || 0; lg.tcr = finalU?.read || 0; lg.charge = charge; lg.logged = true; if (flag) lg.finish = flag; if (lg.endAt) lg.end = Date.now() - lg.endAt;
      const all = () => [...items, ...(easy ? [['credit', cost, easy.id]] : []), ['key', month, charge, now, k.kid], ['api_log', logRow(lg, 200, now)], ...(walletKey ? [['free', walletKey]] : [])];
      const done = book(env, rid, all(), { short: async () => { easy = null; await payPack(); return all(); } }); // short: คำตอบยาว แพ็กถูกคำขออื่นใช้หมดระหว่างนั้น
      await later(done); ctx.waitUntil(done.then(() => Promise.all([ // งานตามหลัง: อ่านยอดที่เพิ่งลง จึงต้องมาหลังลงบัญชี
        costWatch(env, k.id, activeModel, bill.real),
        billingMode === 'plan' && lg.units > 0 && plan.limit_week > 0 && limitAlert(env, k, plan, st, roundAdd(plan, st, lg.units)), // เตือนที่ 80% และตอนเต็ม (push + อีเมล)
        billingMode === 'wallet' && walletAlert(env, k, (k.balance || 0) - charge),
        billingMode === 'plan' && lg.units > 0 && burnCheck(env, k, plan, (pct, n, top) => mail(env, k.email, `Kyber: API ใช้ลิมิตเร็วผิดปกติ (${pct.toFixed(0)}% ใน 1 ชม.)`, mailBox(`ใช้ลิมิตเดือนไป ${pct.toFixed(1)}% ภายใน 1 ชั่วโมง`, `${n} คำขอใน 1 ชม.ที่ผ่านมา · กินเยอะสุด: ${top.map(t => `${t.model} (${t.n} ครั้ง, เฉลี่ย ${Math.round((t.tin || 0) / 1000)}K token)`).join(', ')} · ${top.some(t => (t.tin || 0) >= BIG_CTX) ? `คำขอเฉลี่ยใหญ่เกิน ${BIG_CTX / 1000}K token: ทุกคำขอต้องส่งบทสนทนาทั้งหมดซ้ำ ลิมิตจึงหมดเร็ว แนะนำสั่ง /compact (Claude Code) หรือเริ่มแชตใหม่ทุกงาน และใช้ Sonnet/DeepSeek กับงานทั่วไป` : 'ถ้าไม่ได้ตั้งใจ ให้เช็กว่ามี agent/MCP วนทำงานอยู่ไหม หรือเปิด Kyber Memory/ย่อ context'}`, 'ดู Live Dashboard', siteUrl(env) + '/developers'))),
        proj && answerText != null && bumpMemory(env, k, proj, hist, answerText, memSummarize),
        k.budget > 0 && budgetAlert(charge),
      ].map(p => Promise.resolve(p).catch(() => {})))));
      return finalU;
    };
    const budgetAlert = async charge => { for (const [pct, label] of [[1, 'ใช้ครบงบแล้ว'], [0.8, 'ใช้ไป 80% ของงบแล้ว']]) { // เตือนครั้งเดียวตอนข้ามเส้น (งบรีเซ็ตทุกเดือน)
      if (!(spent < k.budget * pct && spent + charge >= k.budget * pct)) continue;
      if (k.webhook_url) await fetch(k.webhook_url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event: 'api_key_budget', threshold: pct, key: k.kname || 'key', spent: +(spent + charge).toFixed(4), budget: k.budget, month }), signal: AbortSignal.timeout(4000), redirect: 'manual' }).catch(() => {}); // ปลายทางที่ผู้ใช้ตั้งเอง: https เท่านั้น ไม่ตามรีไดเรกต์
      return mail(env, k.email, `Kyber: API key "${k.kname || 'key'}" ${label}`, mailBox('งบ API key ' + label, `ใช้ไปแล้ว ฿${(spent + charge).toFixed(2)} จากงบ ฿${k.budget} ของเดือนนี้`, 'จัดการ key', siteUrl(env) + '/developers'));
    } };
    // นาฬิกาเฝ้าโมเดล (/v1): ไม่มี token แรกภายใน first_token_s หรือเงียบกลางทางเกิน idle_s (ตั้งต่อโมเดลในหลังบ้าน · ค่าเริ่มต้นของ API หลวมกว่าแชต เพราะ context ยาว) → ตัดแล้วสลับโมเดลสำรองได้ แทนที่ลูกค้าจะค้างจน timeout
    const watch = (mod, outer = null) => {
      const ac = new AbortController(), first = (mod.first_token_s > 0 ? mod.first_token_s * (['high', 'xhigh', 'max'].includes(effort) ? 2 : 1) : ['high', 'xhigh', 'max'].includes(effort) ? 300 : 180) * 1000, idle = (mod.idle_s > 0 ? mod.idle_s : 120) * 1000;
      let stalled = 0, t; const arm = ms => { clearTimeout(t); t = setTimeout(() => { stalled = ms; ac.abort(); }, ms); }, onOuter = () => ac.abort();
      outer?.addEventListener('abort', onOuter, { once: true }); arm(first);
      return { signal: ac.signal, tick: () => arm(idle), done: () => { clearTimeout(t); outer?.removeEventListener('abort', onOuter); }, err: e => stalled ? new Error(`no response from the model within ${Math.round(stalled / 1000)} s`) : e };
    };
    const fbTried = new Set(), flex = !!k.kflex && !isImg && !isEmb && billingMode !== 'mcredit', hops = FB_HOPS + (flex ? 1 : 0), fbVision = hist.some(x => hasImg(x.content)); // ไล่ได้ FB_HOPS ชั้น + รุ่นเดียวกันช่องอื่น (ai.js) · key ที่เปิด "สลับไปโมเดลใกล้เคียง" ได้อีก 1 ชั้น
    // โมเดลใกล้เคียง: อยู่ในสิทธิ์และวิธีคิดเงินเดิมของคำขอนี้เท่านั้น (แพลนใบที่หัก เพดานโมเดล โควตาฟรี เครดิต Claude) · เข้าทางนี้แล้วไม่กลับไปใช้ fallback_id ของตัวแทน เพราะตัวนั้นไม่ผ่านเงื่อนไขพวกนี้
    let viaFlex = false; const freeSub = new Set(), way = billingMode === 'wallet' ? 'wallet' : billingMode === 'credit' ? 'cost' : 'units';
    const flexOk = async x => (!['plan', 'free', 'credit'].includes(billingMode) || (await planSet(plan.id)).has(x.id)) && !await reqCapHit(env, k, x) && (billingMode !== 'plan' || !await capHit(env, k, plan, x)) && (billingMode !== 'credit' || isClaudeEco(x)) && (ctxMax(x) >= ctxMax(m) || (histLen + system.length) / 2 < ctxMax(x)) && (billingMode !== 'free' || (await freeLeft(env, k.id, plan, [x])).length > 0);
    const nextFallback = async cur => {
      if (!viaFlex) { const f = await fallbackFor(env, cur, { base: m, tried: fbTried, vision: fbVision }); if (f || !flex) return f; }
      fbTried.add(cur.id); const x = await similarModel(env, m, { pool: shown, tried: fbTried, vision: fbVision, way, who: { uid: k.id, plan }, ok: flexOk }).catch(() => null);
      if (x) { viaFlex = true; if (billingMode === 'free') freeSub.add(x.id); } return x;
    };
    // เครดิตของเราที่ต้นทางถูกคำขออื่นจองไว้ชั่วครู่: รอ 3 วิแล้วลองตัวเดิมอีกครั้งเดียว (เดิมสลับไปตัวสำรองที่ใช้เงินก้อนเดียวกันแล้วล้มซ้ำ)
    let held = false; const waitHeld = async e => { if (held || !RESERVED_RE.test(e.message) || !await guardOn(env)) return false; held = true; await later(event(env, 'heal', activeModel.id, JSON.stringify({ uid: k.id, kid: k.kid, why: 'held', n: healN })).catch(() => {})); await new Promise(r => setTimeout(r, 3000)); return true; };
    // ต้นทางแน่น: ตัวสำรองเป็นโมเดลเดียวกันคนละช่อง ต้นทุนไม่สูงกว่า และคำถามสั้น (ไม่เสีย prompt cache) → รอรอบแรกรอบเดียวแล้วไปช่องนั้น
    const leave429 = async x => { const f = x.fallback_id && histLen + system.length < 24e3 && allPublic.find(y => y.id === x.fallback_id); return !!f && f.api_model === x.api_model && f.provider === x.provider && f.cost_in <= x.cost_in && f.cost_out <= x.cost_out && !!env[f.key_name] && await guardOn(env); };
    // ตัวสำรองเป็นรุ่นก่อนของโมเดลเดิม (ช่องและต้นทุนเดียวกัน) และคำถามสั้น: ต้นทางล่มหลังลองครบหนึ่งรอบแล้ว ไปรุ่นก่อนเลย (เดิมวนกับรุ่นที่ล่มอีก 2 รอบ ลูกค้ารอเกือบนาที)
    const twin = x => { const f = x.fallback_id && histLen + system.length < 24e3 && allPublic.find(y => y.id === x.fallback_id); return !!f && !!env[f.key_name] && ['provider', 'key_name', 'base_url', 'cost_in', 'cost_out'].every(c => f[c] === x[c]); };
    // ข้อความสุดท้ายเมื่อไม่มีตัวไหนตอบได้ [ข้อความไทย, status, type, headers]: คำขอผิด = 400 พร้อมเหตุผล · เงินของเราที่ต้นทางไม่พอ = บอกตรงๆ ว่าเป็นที่เรา ไม่คิดเงิน และไม่ให้โปรแกรมลองซ้ำรัวๆ
    const lastWord = async (msg, clean = true) => { await providers(env); const bad = upstreamBadRequest(badReq || (viaFlex ? '' : msg)); return bad ? [bad, 400, 'invalid_request_error'] : clean && (outOfCredit(msg) || RESERVED_RE.test(msg)) && await guardOn(env) ? ['โมเดลนี้หยุดพักชั่วคราว เป็นปัญหาฝั่งเรา ไม่ใช่คำขอของคุณ และไม่คิดเงินคำขอนี้ ลองใหม่ในอีกไม่กี่นาที' + (await canReroute(env) ? 'หรือเลือกโมเดลอื่น' : ''), 503, 'api_error', { 'retry-after': '120', 'x-should-retry': 'false' }] : ['โมเดลตอบไม่ได้ตอนนี้', 502, 'api_error']; };
    if (!isEmb && await modelDown(env, activeModel.id)) { // ตัวตัดวงจร (/v1): ตัวที่ขอล่มอยู่ → ไปตัวสำรองเลย ไม่ต้องรอ error ก่อน
      const fb = await nextFallback(activeModel);
      if (fb && env[fb.key_name] && !await modelDown(env, fb.id) && (!hist.some(x => hasImg(x.content)) || fb.vision)) { await later(logFallback(env, activeModel, fb, 'ล่ม (ตัวตัดวงจร)', 'api', k.id)); activeModel = fb; }
    }
    if (isEmb) {
      const key = env[m.key_name];
      if (billingMode === 'wallet' && k.balance < Math.ceil(embIn.join('').length / 2) * (await priceOf(env, m)).in / 1e6) { if (walletKey) await unlimit(env, walletKey); return quota('เครดิตไม่พอสำหรับคำขอนี้', 402); }
      const body = { model: m.api_model, input: embIn, encoding_format: b.encoding_format === 'base64' ? 'base64' : 'float' };
      if (Number.isInteger(b.dimensions) && b.dimensions > 0) body.dimensions = b.dimensions;
      lg.call = Date.now(); const r = key && await fetch(m.base_url.replace(/\/$/, '') + '/embeddings', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify(body) }).catch(() => null);
      const d = r?.ok ? await r.json().catch(() => null) : null;
      if (!Array.isArray(d?.data)) { await event(env, 'error', m.id, 'api: embeddings ' + (r?.status || 'no response')); if (walletKey) await unlimit(env, walletKey); return fail('โมเดลตอบไม่ได้ตอนนี้', 502, 'api_error'); }
      const tokens = d.usage?.prompt_tokens ?? Math.ceil(embIn.join('').length / 2); lg.endAt = Date.now(); lg.wait = lg.endAt - lg.call;
      await finish({ fresh: tokens, read: 0, write: 0, out: 0 }, 0);
      return out({ object: 'list', data: d.data, model: slug(m), usage: { prompt_tokens: tokens, total_tokens: tokens } }, 200, { 'x-astracode-billing': billingMode });
    }
    if (!b.stream) { // ทำใน waitUntil: ลูกค้าตัดการเชื่อมต่อระหว่างรอ ยังทำต่อจนคิดเงินได้ (ผู้ให้บริการคิดเงินเราแล้ว)
      let content = '', reasoning = '', reasoningSig = '', usage = null, finishReason = 'stop', tcs = new Map(), anthIdx = new Map();
      const job0 = async () => {
      for (let attempt = 0; attempt <= hops; attempt++) { if (attempt) lg.retries = (lg.retries || 0) + 1; // telemetry: ลองใหม่/สลับตัวสำรองกี่ครั้ง
        const wd = watch(activeModel), at = Date.now(); lg.call ||= at; // at = เริ่มรอบนี้ (wait_ms นับเฉพาะรอบที่ได้คำตอบ)
        try {
          for await (const e of callModel(env, activeModel, hist, { system, systemBlocks, effort, maxTokens, tools, toolChoice, userId: k.id, extra, imageOpts, api: true, ownPrompt: isCodex(req), cacheTtl, anchors, rawAnthropic: b._raw || null, signal: wd.signal, leave429: await leave429(activeModel) })) {
            wd.tick(); if (e.ka) continue; // สัญญาณว่ายังทำงาน: แค่รีเซ็ตนาฬิกา
            if (!lg.ttft && (e.t || e.th || e.tc_start || e.tc)) { lg.ttft = Date.now() - lg.t0; lg.wait = Date.now() - at; }
            if (e.back) { reasoning += (reasoning && '\n\n') + content; content = ''; } // ความคิดที่หลุดมาเป็นคำตอบ (ai.js)
            if (e.t) content += e.t;
            if (e.th) reasoning += e.th;
            if (e.sig) reasoningSig += e.sig;
            if (e.tc_start) { const idx = tcs.size; anthIdx.set(e.tc_start.index, idx); tcs.set(idx, { id: e.tc_start.id, type: 'function', function: { name: e.tc_start.name, arguments: '' } }); }
            if (e.tc_delta) { const idx = anthIdx.get(e.tc_delta.index); if (idx != null) tcs.get(idx).function.arguments += e.tc_delta.args; }
            if (e.tc) for (const d of e.tc) {
              const idx = d.index ?? 0;
              if (!tcs.has(idx)) tcs.set(idx, { id: d.id || 'call_' + rand(8), type: 'function', function: { name: '', arguments: '' } }); // ชื่อต่อท้ายบรรทัดถัดไปครั้งเดียว (ไม่ใส่ซ้ำสองรอบ)
              const c = tcs.get(idx); if (d.id) c.id = d.id; if (d.function?.name) c.function.name += d.function.name; if (d.function?.arguments) c.function.arguments += d.function.arguments;
            }
            if (e.stop_reason) finishReason = e.stop_reason;
            if (e.usage) usage = e.usage;
          }
          wd.done(); if (finishReason === 'length' && !content && !reasoning && !tcs.size) throw new Error(EMPTY_AT_LENGTH); break;
        } catch (e0) {
          wd.done(); const e = wd.err(e0); if (e.wall) { if (walletKey) await unlimit(env, walletKey); return fail(e.message, e.status, e.status === 503 ? 'api_error' : 'content_policy_violation', { 'x-should-retry': 'false' }); } // กำแพงกันสื่อ 18+: ไม่ลองซ้ำ ไม่คิดเงิน
          if (!content && !reasoning && !tcs.size && await waitHeld(e)) { attempt--; continue; }
          if (/^no response from the model/.test(e.message) && !content && !reasoning && !tcs.size) await later(logUsage(env, k.id, activeModel, lostUsage(estUsage(0).fresh), { units: false, src: 'system' }).catch(() => {})); // รอบที่ตัดทิ้ง: ผู้ให้บริการคิดเงินเราแล้ว
          await later(event(env, e.message.includes(CODE_SAID) ? 'empty' : 'error', activeModel.id, 'api: ' + (/^upstream 400\b/.test(e.message) ? reqShape(hist, tools, maxTokens) + ' ' : '') + e.message.slice(0, 200))); if (!badReq && !viaFlex && /^upstream 400\b/.test(e.message)) badReq = e.message;
          if (!content && !reasoning && !tcs.size && healN < healMax && healable(e.message, activeModel, twin(activeModel))) { await healLog(/no response/.test(e.message) ? 'timeout' : 'error'); attempt--; continue; } // Self-Heal: ลองโมเดลเดิมซ้ำก่อน
          const fb = attempt < hops && !content && !reasoning && !tcs.size ? await nextFallback(activeModel) : null;
          if (fb && (!hist.some(x => hasImg(x.content)) || fb.vision)) { await later(logFallback(env, activeModel, fb, 'error: ' + e.message.slice(0, 120), 'api', k.id)); activeModel = fb; continue; }
          if (content || reasoning || tcs.size) await finish(usage, 0, 'part'); // ไม่สตรีม: ลูกค้าได้ 502 ไม่ได้ข้อความเลย จึงไม่คิดเงิน (ต้นทุนยังบันทึก) // พังกลางคำตอบ: ผู้ให้บริการคิดเงินส่วนที่ทำไปแล้ว
          else if (walletKey) await unlimit(env, walletKey);
          return fail(...await lastWord(e.message));
        }
      }
      if (!isImg) { // Self-Heal: คำตอบที่ได้ครบแต่พัง (ว่าง / tool JSON พัง / หลุดภาษาจีน) → ลองโมเดลเดิมใหม่ ไม่คิดเงินรอบที่พัง
        const why = healReason({ content, reasoning, toolCalls: [...tcs.values()], hist, finish: finishReason });
        if (why && healN < healMax) { await healLog(why, usage); content = ''; reasoning = ''; reasoningSig = ''; usage = null; finishReason = 'stop'; tcs = new Map(); anthIdx = new Map(); return await job0(); }
      }
      answerText = content; lg.endAt = Date.now();
      if (isImg) {
        const src = content.match(/\]\((data:[^)]+|https?:[^)]+)\)/)?.[1];
        await finish(src ? usage : null, 0);
        if (!src) return fail('The image model returned no image.', 502, 'api_error');
        return out({ created, data: [src.startsWith('data:') ? { b64_json: src.slice(src.indexOf(',') + 1) } : { url: src }] }, 200, { 'x-astracode-billing': billingMode });
      }
      const toolCalls = [...tcs.values()]; if (toolCalls.length) { finishReason = 'tool_calls'; lg.tool_bad = toolBad(toolCalls, tools); } lg.finish = finishReason;
      const used = await finish(usage, content.length + reasoning.length + (toolCalls.length ? JSON.stringify(toolCalls).length : 0), null, true);
      return out({ id, object: 'chat.completion', created, model: slug(activeModel), choices: [{ index: 0, message: { role: 'assistant', content: content || (toolCalls.length ? null : ''), ...(reasoning ? { reasoning_content: reasoning } : {}), ...(reasoningSig ? { reasoning_signature: reasoningSig } : {}), ...(toolCalls.length ? { tool_calls: toolCalls } : {}) }, finish_reason: finishReason }], usage: used ? usageOut(used) : undefined, astra_fallback: fbInfo(), ...(healN ? { kyber_heal: { retries: healN } } : {}) }, 200, { 'x-astracode-billing': billingMode, 'x-astracode-model': slug(activeModel), ...(healN ? { 'x-kyber-heal': String(healN) } : {}) });
      };
      const job = job0();
      ctx.waitUntil(job.catch(() => {}));
      return await job;
    }
    const { readable, writable } = new TransformStream(), w = writable.getWriter(), enc = new TextEncoder();
    // ลูกค้าตัดการเชื่อมต่อกลางคำตอบ (กดหยุด / timeout / ส่งซ้ำ): ผู้ให้บริการยังคิดเงินเรา → อ่านต่อเงียบๆ จนได้ token จริงแล้วคิดเงินตามจริง
    // อ่านต่อได้ไม่เกิน 25 วินาที (Cloudflare ให้งานเบื้องหลังหลังลูกค้าหลุดราว 30 วินาที) เกินนั้นตัดแล้วคิดตามประมาณ
    let gone = false; const upstream = new AbortController();
    const lost = () => { if (!gone) { gone = true; setTimeout(() => upstream.abort(), 25e3); } };
    const chunk = async (delta, extra = {}, fin = null) => { if (gone) return; try { await w.write(enc.encode('data: ' + JSON.stringify({ id, object: 'chat.completion.chunk', created, model: slug(activeModel), choices: [{ index: 0, delta, finish_reason: fin }], ...extra }) + '\n\n')); } catch { lost(); } };
    // keepalive: comment ของ SSE ทุก 15 วินาทีระหว่างโมเดลคิด/อ่าน context ยาว · proxy/ตัวกลาง/SDK ของลูกค้าไม่ตัดเพราะเงียบนาน (client ทุกตัวข้ามบรรทัดที่ขึ้นต้นด้วย :)
    const ka = setInterval(() => { if (!gone) w.write(enc.encode(': ping\n\n')).catch(lost); }, +env.SSE_PING_MS || 15e3); // SSE_PING_MS: ใช้ในเทสต์เท่านั้น
    // โมเดล error ก่อนตอบ: ต้องคืนช่อง Wallet ด้วย (เดิมค้าง 3 นาที → OpenCode ลองซ้ำจนช่องเต็ม 8 ช่อง)
    ctx.waitUntil((async () => {
      let usage = null, outChars = 0, finishReason = 'stop', sentAny = false, anthIdx = new Map(), tcCount = 0, streamText = ''; let kaAt = Date.now(); const calls = new Map(); // calls = คำสั่งเครื่องมือที่ประกอบครบแล้ว (นับที่พังลง api_log)
      const callAt = (i, name, args) => { const c = calls.get(i) || { function: { name: '', arguments: '' } }; c.function.name += name || ''; c.function.arguments += args || ''; calls.set(i, c); };
      // กันโมเดลวนลูป (เคสจริง: 6.2 Sol Uncen พ่นซ้ำ 15 นาที ~850K token กินลิมิตแพลน 17 หน่วย): ตัดเมื่อข้อความวนซ้ำ / ยาวเกิน / นานเกิน แล้วจบด้วย finish_reason=length
      let tail = '', runaway = null; const t0s = Date.now(), outCap = maxTokens ? maxTokens * 8 + 4000 : (+env.API_OUT_CAP || 600000), timeCap = +env.API_TIME_CAP_MS || 600e3;
      let wroteAt = 0, wrote = 0; // เวลาที่เขียนจริง: ช่วงที่โมเดลคิดเงียบ ๆ ไม่นับ (Opus คิด 7 นาทีแล้วส่งความคิดมาก้อนเดียว เดิมถูกตัดทิ้งตอนกำลังจะเริ่มตอบ 2 ม.ค. 2570)
      const guard = s => { if (!s) return; const now = Date.now(); if (wroteAt) wrote += Math.min(now - wroteAt, timeCap / 20); wroteAt = now; tail = (tail + s).slice(-12000); if (outChars > outCap) runaway = 'length'; else if (wrote > timeCap) runaway = 'time'; else if (tail.length >= 6000 && loopy(tail)) runaway = 'loop'; };
      try {
        for (let attempt = 0; attempt <= hops; attempt++) { if (attempt) lg.retries = (lg.retries || 0) + 1;
          const wd = watch(activeModel, upstream.signal), at = Date.now(); lg.call ||= at;
          try {
            for await (const e of callModel(env, activeModel, hist, { system, systemBlocks, effort, maxTokens, tools, toolChoice, userId: k.id, extra, imageOpts, api: true, ownPrompt: isCodex(req), cacheTtl, anchors, rawAnthropic: b._raw || null, signal: wd.signal, leave429: await leave429(activeModel) })) {
              wd.tick(); if (e.ka) { if (Date.now() - kaAt > 15000) { kaAt = Date.now(); try { await w.write(enc.encode(': keep-alive\n\n')); } catch { /* ลูกค้าปิดไปแล้ว */ } } continue; } // โมเดลคิดเงียบ: ส่ง keep-alive ให้โปรแกรมลูกค้าไม่ตัดเอง
              if (!sentAny && (e.t || e.th || e.sig || e.tc_start || e.tc_delta || e.tc)) { sentAny = true; if (!lg.ttft) { lg.ttft = Date.now() - lg.t0; lg.wait = Date.now() - at; } await chunk({ role: 'assistant', content: '' }, fbInfo() ? { astra_fallback: fbInfo() } : {}); } // สตรีม: header ส่งไปก่อนรู้ว่าสลับไหม จึงบอกใน chunk แรก
              if (e.back) { streamText = ''; await chunk({ content: '\n\n' }); } // ส่งออกไปแล้วดึงกลับไม่ได้: เว้นบรรทัดก่อนคำตอบจริงแทนแท็ก </think>
              if (e.t) { outChars += e.t.length; streamText += e.t; await chunk({ content: e.t }); guard(e.t); }
              if (e.th) { outChars += e.th.length; await chunk({ reasoning_content: e.th }); guard(e.th); }
              if (e.sig) await chunk({ reasoning_signature: e.sig });
              if (e.tc_start) { const idx = tcCount++; anthIdx.set(e.tc_start.index, idx); callAt(idx, e.tc_start.name); await chunk({ tool_calls: [{ index: idx, id: e.tc_start.id, type: 'function', function: { name: e.tc_start.name, arguments: '' } }] }); }
              if (e.tc_delta) { const idx = anthIdx.get(e.tc_delta.index); if (idx != null) { outChars += e.tc_delta.args.length; callAt(idx, '', e.tc_delta.args); await chunk({ tool_calls: [{ index: idx, function: { arguments: e.tc_delta.args } }] }); guard(e.tc_delta.args); } }
              if (e.tc) { outChars += JSON.stringify(e.tc).length; tcCount = Math.max(tcCount, e.tc.length); for (const d of e.tc) callAt(d.index ?? 0, d.function?.name, d.function?.arguments); await chunk({ tool_calls: e.tc }); }
              if (e.stop_reason) finishReason = e.stop_reason;
              if (e.usage) usage = e.usage;
              if (runaway) break;
            }
            wd.done();
            if (runaway) { finishReason = 'length'; upstream.abort(); await event(env, 'error', activeModel.id, `api: ตัดคำตอบ (${runaway}) ${outChars} ตัวอักษร ${Math.round((Date.now() - t0s) / 1000)} s`).catch(() => {}); break; }
            if (!sentAny && !gone && finishReason === 'length') throw new Error(EMPTY_AT_LENGTH); // ต้นทางทิ้งคำตอบที่ชนเพดาน (เคส Pure: เนื้อไฟล์ใน write_file หายทั้งก้อน) → ตัวสำรอง ไม่ลองตัวเดิมซ้ำ (เสียเวลาอีกรอบละ ~12 นาที)
            if (!sentAny && !gone && finishReason !== 'content_filter' && healN < healMax) { await healLog('empty', usage); usage = null; attempt--; continue; } // สตรีมจบโดยไม่มีอะไรเลย = ตอบว่าง
            break;
          } catch (e0) {
            wd.done(); const e = wd.err(e0); if (e.wall) throw e;
            if (!sentAny && !gone && await waitHeld(e)) { attempt--; continue; }
            if (/^no response from the model/.test(e.message) && !sentAny) await later(logUsage(env, k.id, activeModel, lostUsage(estUsage(0).fresh), { units: false, src: 'system' }).catch(() => {})); // รอบที่ตัดทิ้ง: ผู้ให้บริการคิดเงินเราแล้ว
            if (gone) break;
            await later(event(env, e.message.includes(CODE_SAID) ? 'empty' : 'error', activeModel.id, 'api: ' + (/^upstream 400\b/.test(e.message) ? reqShape(hist, tools, maxTokens) + ' ' : '') + e.message.slice(0, 200))); if (!badReq && !viaFlex && /^upstream 400\b/.test(e.message)) badReq = e.message;
            if (!sentAny && healN < healMax && healable(e.message, activeModel, twin(activeModel))) { await healLog(/no response/.test(e.message) ? 'timeout' : 'error'); attempt--; continue; } // Self-Heal: ลองโมเดลเดิมซ้ำก่อน
            const fb = attempt < hops && !sentAny ? await nextFallback(activeModel) : null;
            if (fb && (!hist.some(x => hasImg(x.content)) || fb.vision)) { await later(logFallback(env, activeModel, fb, 'error: ' + e.message.slice(0, 120), 'api', k.id)); activeModel = fb; continue; }
            throw e;
          }
        }
        if (tcCount > 0 && finishReason === 'stop') finishReason = 'tool_calls';
        lg.endAt = Date.now(); lg.finish = runaway ? 'cut' : finishReason; if (calls.size && !gone && !runaway) lg.tool_bad = toolBad(calls.values(), tools);
        answerText = streamText.slice(0, 4000); const used = await finish(usage, gone ? Math.max(outChars, 2) : outChars, gone ? 'gone' : null, true);
        if (!gone) await chunk({}, { usage: used ? usageOut(used) : null }, finishReason);
      } catch (e) { if (sentAny && !lg.logged) await finish(usage, Math.max(outChars, 2), 'part').catch(() => {}); else if (walletKey && !lg.logged) await unlimit(env, walletKey).catch(() => {}); const [th, st, type, h] = e?.wall ? [e.message, e.status, 'content_policy_violation'] : await lastWord(String(e?.message), !sentAny), msg = en(th); if (!lg.logged) { lg.logged = true; lg.err = msg; ctx.waitUntil(apiLog(env, lg, st)); } // สตรีมที่ล้มก่อนมีคำตอบ: เดิมไม่ลง api_log เลย หลังบ้านจึงเห็น error น้อยกว่าจริง
        await w.write(enc.encode('data: ' + JSON.stringify({ error: { message: msg, message_th: th, type, ...(st >= 500 ? { retry_after: h ? 30 : 10 } : {}) } }) + '\n\n')).catch(() => {}); }
      clearInterval(ka); await w.write(enc.encode('data: [DONE]\n\n')).catch(() => {}); await w.close().catch(() => {});
    })().finally(() => clearInterval(ka)));
    return new Response(readable, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'x-astracode-billing': billingMode, 'x-kyber-billing': billingMode, ...cors, ...rl } });
  } catch (e) { console.log('v1 error', e.stack); if (walletKey) await unlimit(env, walletKey).catch(() => {}); return fail(e.user ? e.message : 'เซิร์ฟเวอร์ผิดพลาด', e.user ? 400 : 500, 'api_error'); }
}

// ---------- ตัวช่วย /v1: บันทึกคำขอ, IP allowlist, ตัวห่อและตัวแปลง Anthropic Messages / OpenAI Responses ----------
// ตารางสั่ง Agent จากมือถือ (สร้างเองครั้งแรก) · events = ความคืบหน้าล่าสุด 300 รายการ, ask = คำถามขออนุญาตที่รอ, answer/inbox = จากมือถือ รอแอปมารับ
// คุณภาพงาน Agent ต่อโมเดล (สถิติที่แอป Desktop ส่งกลับ ไม่มีเนื้อหางาน): agent_runs + agent_harness
// flagged = งาน ≥ 10 แล้วสำเร็จ < 60% หรือวนซ้ำ (stuck) ≥ 30% ของงาน → หน้าเว็บเตือนก่อนใช้โมเดลนั้นทำงาน Agent
export async function agentQuality(env, days = 14) {
  const since = Date.now() - days * DAY;
  const [runs, h] = await Promise.all([
    env.DB.prepare('SELECT model, COUNT(*) n, SUM(ok) ok, AVG(rounds) rounds, AVG(tools) tools, AVG(ms) ms, AVG(charge) charge FROM agent_runs WHERE created_at>? GROUP BY model').bind(since).all().then(r => r.results).catch(() => []),
    env.DB.prepare('SELECT model, COUNT(*) n, SUM(stuck>0) stuck_runs, AVG(tool_errors) tool_err, AVG(retries) retries, AVG(cache_hit) cache_hit, AVG(ttft_ms) ttft_ms FROM agent_harness WHERE created_at>? GROUP BY model').bind(since).all().then(r => r.results).catch(() => [])]);
  const hm = new Map(h.map(x => [x.model, x]));
  return runs.map(r => {
    const x = hm.get(r.model) || {}, okRate = r.n ? (r.ok || 0) / r.n : 0, stuckRate = x.n ? (x.stuck_runs || 0) / x.n : null, why = [];
    if (r.n >= 10 && okRate < 0.6) why.push(`งานสำเร็จแค่ ${Math.round(okRate * 100)}%`);
    if (x.n >= 10 && stuckRate >= 0.3) why.push(`ทำงานวนซ้ำใน ${Math.round(stuckRate * 100)}% ของงาน`);
    return { model: r.model, n: r.n, ok_rate: okRate, rounds: r.rounds, tools: r.tools, ms: r.ms, charge: r.charge, harness_n: x.n || 0, stuck_rate: stuckRate, tool_err: x.tool_err ?? null, retries: x.retries ?? null, cache_hit: x.cache_hit ?? null, ttft_ms: x.ttft_ms ?? null, flagged: why.length > 0, reason: why.join(' · ') };
  }).sort((a, b) => b.n - a.n);
}
export const ensureRemote = env => env.DB.prepare('CREATE TABLE IF NOT EXISTS agent_remote (chat_id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, events TEXT, ask TEXT, answer TEXT, inbox TEXT, running INTEGER, updated_at INTEGER)').run();
// error 400 จากต้นทาง = คำขอของลูกค้าผิด (รูปเสีย / พารามิเตอร์ผิด): ส่งเหตุผลกลับเป็น 400 แทน 502 · ตัดชื่อผู้ให้บริการออก
// รูปแบบคำขอแบบย่อ (ไม่มีเนื้อหา): ใส่ใน error 400 จากต้นทาง เพื่อหาสาเหตุได้โดยไม่ต้องเก็บข้อความของลูกค้า
// เช่น [m14 u5 a4 tc3 t2 img1 tools9 mt8000 92k] = 14 ข้อความ (user 5 · assistant 4 · เรียกเครื่องมือ 3 · ผลเครื่องมือ 2) รูป 1 เครื่องมือ 9 max_tokens 8000 ยาว ~92k ตัวอักษร
export const reqShape = (hist, tools, mt) => {
  const h = Array.isArray(hist) ? hist : [], c = r => h.filter(x => x?.role === r).length;
  const img = h.reduce((a, x) => a + (Array.isArray(x?.content) ? x.content.filter(p => /image/.test(p?.type || '')).length : 0), 0);
  const len = h.reduce((a, x) => a + (typeof x?.content === 'string' ? x.content.length : JSON.stringify(x?.content ?? '').length), 0);
  const tc = h.reduce((a, x) => a + (x?.tool_calls?.length || 0), 0);
  return `[m${h.length} u${c('user')} a${c('assistant')} tc${tc} t${c('tool')}${img ? ' img' + img : ''}${tools?.length ? ' tools' + tools.length : ''}${mt ? ' mt' + mt : ''} ${Math.round(len / 1000)}k]`;
};
export const upstreamBadRequest = msg => {
  const m = /^upstream 400: (.*)$/s.exec(String(msg || '')); if (!m) return null;
  const t = (/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(m[1])?.[1] || '').replace(/\\"/g, '"');
  return (maskNames(t).trim() || 'The request was rejected by the model.').slice(0, 300);
};
// Self-Heal (ลองโมเดลเดิมซ้ำ) เฉพาะ error ที่ลองซ้ำแล้วมีโอกาสหาย · 400–404/413/422 และ channel ปิด = ไม่ลองซ้ำ
// 429 (ต้นทางเต็ม) และไม่ตอบภายในเวลา: ถ้ามีตัวสำรอง ไปตัวสำรองเลย ไม่ต้องรอซ้ำกับตัวเดิม (เดิม Uncen Lite รอได้หลายนาทีก่อนสลับ)
export const EMPTY_AT_LENGTH = 'upstream returned an empty reply at the length limit';
export const healable = (msg, mod, twin = false) => msg !== EMPTY_AT_LENGTH && !/upstream 4(0[0-3]|04|13|22)\b/.test(msg) && !UPSTREAM_DEAD.test(msg) && !(mod?.fallback_id && (/upstream 429\b|^no response from the model/.test(msg) || BAD_GATEWAY.test(msg))) && !(twin && /upstream 5(00|03|29)\b/.test(msg));
// เวลาของคำขอ (แยกว่าช้าที่ใคร): body_ms = รับข้อมูลจากลูกค้า · prep_ms = งานของเราหลังได้ข้อมูลครบจนยิงต้นทาง · wait_ms = รอคำแรกจากต้นทางในรอบที่ได้คำตอบ · end_ms = ต้นทางจบแล้ว ลูกค้ายังรอเราอีกเท่าไร
export const logRow = (lg, status, now = Date.now()) => ({ key_id: lg.kid, user_id: lg.uid, path: lg.path, model: lg.model || null, req_model: lg.req || null, status, tin: lg.tin || 0, tout: lg.tout || 0, tcr: lg.tcr || 0, ttft: lg.ttft || null, charge: lg.charge || 0, units: lg.units || 0, ms: now - lg.t0, err: status >= 400 ? (lg.err || '').slice(0, 200) || null : null, created_at: now, retries: lg.retries || 0, pack_tok: lg.pack_tok || null,
  effort: lg.effort || null, stream: lg.stream, body_ms: lg.body, prep_ms: lg.call ? Math.max(0, lg.call - lg.t0 - (lg.body || 0)) : null, wait_ms: lg.wait, end_ms: lg.end, finish: lg.finish ? String(lg.finish).slice(0, 20) : null, tool_bad: lg.tool_bad });
export const apiLog = (env, lg, status) => runItems(env, [['api_log', logRow(lg, status)]]).catch(() => {});
export const v4 = x => { const p = String(x).split('.'); return p.length === 4 && p.every(n => /^\d{1,3}$/.test(n) && +n < 256) ? p.reduce((a, n) => a * 256 + +n, 0) : null; };
// IPv6 เป็น BigInt 128 บิต (รองรับ :: ย่อ) · null = ไม่ใช่ IPv6
export const v6 = x => {
  x = String(x).toLowerCase(); if (!x.includes(':') || x.includes('.')) return null;
  const [h, t, extra] = x.split('::'); if (extra != null) return null;
  const a = h ? h.split(':') : [], b = t != null ? (t ? t.split(':') : []) : null, parts = b ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a;
  if (parts.length !== 8 || !parts.every(p => /^[0-9a-f]{1,4}$/.test(p))) return null;
  return parts.reduce((n, p) => (n << 16n) + BigInt(parseInt(p, 16)), 0n);
};
// list = IP หรือ CIDR (IPv4 และ IPv6) คั่นด้วย ,
export const ipAllowed = (list, addr) => list.split(',').some(e => {
  e = e.trim(); if (!e) return false;
  const [base, n] = e.split('/'), bits = n == null ? null : +n;
  const a4 = v4(addr), c4 = v4(base);
  if (a4 != null && c4 != null) { const b = bits ?? 32; if (!(b >= 0 && b <= 32)) return false; const mask = b === 0 ? 0 : (~0 << (32 - b)) >>> 0; return ((a4 & mask) >>> 0) === ((c4 & mask) >>> 0); }
  const a6 = v6(addr), c6 = v6(base);
  if (a6 != null && c6 != null) { const b = bits ?? 128; if (!(b >= 0 && b <= 128)) return false; const sh = BigInt(128 - b); return a6 >> sh === c6 >> sh; }
  return n == null && e === addr;
});
// รายการโมเดล/โมเดลในแพลน เปลี่ยนไม่บ่อย: จำไว้ใน isolate 30 วินาที (แก้ในหลังบ้านมีผลภายใน 30 วิ)
const memo = new Map();
const cached = async (key, ms, load) => { const h = memo.get(key); if (h && h.exp > Date.now()) return h.v; const v = await load(); memo.set(key, { v, exp: Date.now() + ms }); return v; };
const modelsCached = env => cached('models', 30e3, async () => (await env.DB.prepare('SELECT * FROM models WHERE active=1 ORDER BY sort').all()).results.filter(m => env[m.key_name])); // ไม่มีคีย์ใน Worker = เรียกไปก็ error (missing key): ไม่แสดงใน /v1/models เหมือนหน้าเว็บ
const planModelsCached = (env, pid) => cached('pm:' + pid, 30e3, async () => new Set((await env.DB.prepare('SELECT model_id FROM plan_models WHERE plan_id=?').bind(pid).all()).results.map(x => x.model_id)));
export async function v1(req, env, ctx, path, pre = null) { // pre = คำสัญญาของ preload (prefetch.js) ที่ worker.js เริ่มไว้แล้ว
  path = v1Path(path); const lg = { t0: Date.now(), path, pre };
  const res = path.startsWith('/v1/messages') ? await anthropicApi(req, env, ctx, path, lg) : path === '/v1/responses' ? await responsesApi(req, env, ctx, lg) : await v1core(req, env, ctx, path, lg);
  if (lg.kid && !lg.logged && res.status >= 400) ctx.waitUntil(apiLog(env, lg, lg.status || res.status));
  return res;
}
// เรียก chat/completions ภายในด้วยเนื้อความที่แปลงแล้ว (key มาจาก Authorization หรือ x-api-key)
export const innerChat = (req, env, ctx, lg, body) => {
  const h = new Headers(req.headers);
  h.set('authorization', 'Bearer ' + apiKey(req)); h.set('content-type', 'application/json'); h.delete('content-length');
  lg.parsed = Object.fromEntries(Object.entries(body).filter(e => e[1] !== undefined)); // ส่งต่อทั้งก้อนที่อ่านแล้ว · เดิมแปลงเป็นข้อความแล้วอ่านใหม่ บทสนทนาที่มีรูปหลายรูปใช้หน่วยความจำเกินเพดานของ Worker (128 MB)
  return v1core(new Request(new URL('/v1/chat/completions', req.url), { method: 'POST', headers: h, body: '{}' }), env, ctx, '/v1/chat/completions', lg);
};
/** เรียกเส้นทาง /v1 อื่นด้วย key เดิมของคำขอนี้ */
const innerCall = (req, env, ctx, lg, path) => { const h = new Headers(req.headers); h.set('authorization', 'Bearer ' + apiKey(req)); h.set('content-type', 'application/json'); h.delete('content-length'); return v1core(new Request(new URL(path, req.url), { method: 'POST', headers: h, body: '{}' }), env, ctx, path, lg); };
export async function* chatChunks(res, gone) { // อ่าน SSE ของ chat/completions ทีละก้อน JSON
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
  try {
    for (;;) {
      const { done, value } = await (gone ? Promise.race([rd.read(), gone]) : rd.read()); if (done) break; // gone = ping ส่งไม่ออก (ลูกค้าตัดช่วงโมเดลคิดเงียบ ๆ): หยุดอ่านทันที ให้ด้านในปิดและคิดเงินตามจริง
      buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line.startsWith('data:') && !line.includes('[DONE]')) { try { yield JSON.parse(line.slice(5)); } catch { /* ข้าม */ } } }
    }
    buf = (buf + dec.decode()).trim(); if (buf.startsWith('data:') && !buf.includes('[DONE]')) { try { yield JSON.parse(buf.slice(5)); } catch { /* ข้าม */ } } // ก้อนสุดท้ายที่ไม่มี \n
  } finally { rd.cancel().catch(() => {}); } // ลูกค้าของ /v1/messages, /v1/responses ตัดกลางทาง: ยกเลิกสตรีมด้านใน ไม่งั้นด้านในค้างรอไม่จบและไม่คิดเงิน
}
// ping = keepalive ทุก 15 วินาที (Anthropic: event ping ตามสเปก · Responses: comment ของ SSE) · close() ล้างตัวจับเวลาเสมอ
export const sseOut = (ping = ': ping\n\n', every = 15e3) => {
  const { readable, writable } = new TransformStream(), w = writable.getWriter(), enc = new TextEncoder();
  let lost; const gone = new Promise(r => { lost = () => r({ done: true }); });
  const ka = ping ? setInterval(() => { w.write(enc.encode(ping)).catch(() => { clearInterval(ka); lost(); }); }, every) : null;
  return { readable, w, gone, send: (name, data) => w.write(enc.encode(`event: ${name}\ndata: ${JSON.stringify({ type: name, ...data })}\n\n`)), close: () => { clearInterval(ka); return w.close().catch(() => {}); } };
};
export const passHeaders = res => { const h = {}; for (const k of ['retry-after', 'x-should-retry', 'x-request-id', 'x-ratelimit-limit-requests', 'x-ratelimit-remaining-requests', 'x-ratelimit-reset-requests', 'x-astracode-billing', 'x-kyber-billing', 'x-astracode-model', 'x-kyber-model']) { const v = res.headers.get(k); if (v) h[k] = v; } return { ...V1_CORS, ...h }; };
export const usageIn = u => ({ cached: u?.prompt_tokens_details?.cached_tokens || 0, input: (u?.prompt_tokens || 0) - (u?.prompt_tokens_details?.cached_tokens || 0), output: u?.completion_tokens || 0 });

// --- Anthropic Messages API: POST /v1/messages, /v1/messages/count_tokens ---
export const aText = c => typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x?.type === 'text').map(x => x.text).join('\n') : '';
export function anthropicToChat(b) {
  const msgs = [], sysBlocks = Array.isArray(b.system) ? b.system.filter(x => x && typeof x.text === 'string' && x.text).map(x => ({ type: 'text', text: x.text, ...(x.cache_control ? { cache_control: x.cache_control } : {}) })) : (typeof b.system === 'string' && b.system ? [{ type: 'text', text: b.system }] : []);
  const sys = sysBlocks.map(x => x.text).join('\n');
  if (sys) msgs.push({ role: 'system', content: sys });
  for (const m of Array.isArray(b.messages) ? b.messages : []) {
    const blocks = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : Array.isArray(m.content) ? m.content : [];
    if (m.role === 'assistant') {
      const tc = blocks.filter(x => x.type === 'tool_use').map(x => ({ id: x.id, type: 'function', function: { name: x.name, arguments: JSON.stringify(x.input ?? {}) } })), text = blocks.filter(x => x.type === 'text').map(x => x.text).join('');
      const th = blocks.filter(x => x.type === 'thinking' && typeof x.thinking === 'string'), rc = th.map(x => x.thinking).join(''), sig = th.length === 1 ? String(th[0].signature || '') : ''; // ความคิด + ลายเซ็นที่ client (เช่น Claude Code) ส่งกลับ: เก็บไว้ส่งต่อให้ Claude คิดต่อเนื่อง
      msgs.push({ role: 'assistant', content: text || (tc.length ? null : ''), ...(tc.length ? { tool_calls: tc } : {}), ...(rc ? { reasoning_content: rc, ...(sig ? { reasoning_signature: sig } : {}) } : {}) });
    } else {
      for (const x of blocks.filter(x => x.type === 'tool_result')) msgs.push({ role: 'tool', tool_call_id: x.tool_use_id, content: Array.isArray(x.content) && x.content.some(p => p?.type !== 'text') ? x.content : aText(x.content) || (x.is_error ? 'error' : '') }); // มีรูป: ส่งต่อทั้งชุด ให้ toolPics แยกรูปออก
      const parts = blocks.flatMap(x => x.type === 'text' ? [{ type: 'text', text: x.text }] : x.type === 'image' ? [{ type: 'image_url', image_url: { url: x.source?.type === 'base64' ? `data:${x.source.media_type};base64,${x.source.data}` : x.source?.url || '' } }] : x.type === 'document' ? [{ type: 'text', text: docText(x) }] : []);
      if (parts.length) msgs.push({ role: 'user', content: parts.length === 1 && parts[0].type === 'text' ? parts[0].text : parts });
    }
  }
  const o = { model: b.model, messages: msgs, stream: !!b.stream, ...(sysBlocks.length > 1 ? { _sys_blocks: sysBlocks } : {}), _raw: { messages: b.messages, tools: b.tools, tool_choice: b.tool_choice, ...(typeof b.metadata?.user_id === 'string' ? { metadata: { user_id: b.metadata.user_id } } : {}) } }; // _raw = ต้นฉบับ ส่งตรงเมื่อ upstream เป็น Anthropic
  if (b.max_tokens) o.max_tokens = b.max_tokens;
  if (b.temperature != null) o.temperature = b.temperature; if (b.top_p != null) o.top_p = b.top_p;
  if (b.stop_sequences?.length) o.stop = b.stop_sequences.slice(0, 4);
  if (Array.isArray(b.tools)) o.tools = b.tools.filter(t => t?.name && t.name !== 'DeferredToolPlaceholder').map(t => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: t.input_schema || { type: 'object', properties: {} } } }));
  const tc = b.tool_choice?.type; if (tc === 'any') o.tool_choice = 'required'; else if (tc === 'auto' || tc === 'none') o.tool_choice = tc; else if (tc === 'tool') o.tool_choice = { type: 'function', function: { name: b.tool_choice.name } };
  if (b.thinking?.type === 'adaptive') o.reasoning_effort = ['low', 'medium', 'high', 'max'].includes(b.output_config?.effort) ? b.output_config.effort : 'high'; // Claude Code รุ่นใหม่ส่งแบบ adaptive + effort
  if (b.thinking?.type === 'enabled') { const bt = +b.thinking.budget_tokens || 0; o.reasoning_effort = bt <= 2048 ? 'low' : bt <= 8192 ? 'medium' : 'high'; }
  return o;
}
// ข้อความท้ายวนซ้ำ: ชิ้นท้าย 200 ตัวอักษรโผล่ซ้ำ ≥8 ครั้งใน 12K ตัวท้าย หรือครึ่งหลังซ้ำครึ่งก่อนเป๊ะ
export const loopy = t => { const n = t.slice(-200); if (n.trim().length < 40) return false; let c = 0, i = -1; while ((i = t.indexOf(n, i + 1)) !== -1) if (++c >= 8) return true; const h = t.slice(-3000); return h === t.slice(-6000, -3000); };
export const aStop = r => ({ stop: 'end_turn', length: 'max_tokens', tool_calls: 'tool_use', max_tokens: 'max_tokens', content_filter: 'refusal' })[r] || 'end_turn';
export async function anthropicErr(res) { // error ของ chat/completions → รูปแบบ error ของ Anthropic
  const d = await res.json().catch(() => ({})), t = d.error?.type, st = res.status;
  const type = t === 'invalid_api_key' ? 'authentication_error' : t === 'permission_error' ? 'permission_error' : t === 'rate_limit_error' || (t === 'insufficient_quota' && st === 429) ? 'rate_limit_error' : t === 'insufficient_quota' ? 'billing_error' : st === 404 ? 'not_found_error' : st === 413 ? 'request_too_large' : t === 'api_error' ? 'api_error' : 'invalid_request_error';
  return new Response(JSON.stringify({ type: 'error', error: { type, message: d.error?.message || 'error', message_th: d.error?.message_th } }), { status: st, headers: { 'content-type': 'application/json', ...passHeaders(res) } });
}
export async function anthropicApi(req, env, ctx, path, lg) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: V1_CORS });
  if (req.method !== 'POST') return new Response(JSON.stringify({ type: 'error', error: { type: 'not_found_error', message: 'not found' } }), { status: 404, headers: { 'content-type': 'application/json', ...V1_CORS } });
  const b = await readJson(req).catch(() => null); lg.body = Date.now() - lg.t0;
  if (!b || typeof b !== 'object') return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Invalid JSON body.' } }), { status: 400, headers: { 'content-type': 'application/json', ...V1_CORS } });
  lg.search = path === '/v1/messages' ? claudeSearch(b) : null;
  if (lg.search) { // Claude Code กำลังค้นเว็บ: ค้นให้เลย ไม่เรียกโมเดล ไม่คิดเงิน
    const res = await innerCall(req, env, ctx, lg, '/v1/web_search'); if (!res.ok) return anthropicErr(res);
    const q = lg.search, r = await res.json(), id = 'msg_' + rand(12), content = claudeBlocks(q, r), usage = { input_tokens: 0, output_tokens: 0, server_tool_use: { web_search_requests: 1 } };
    const msg = { id, type: 'message', role: 'assistant', model: b.model, stop_reason: 'end_turn', stop_sequence: null };
    if (!b.stream) return new Response(JSON.stringify({ ...msg, content, usage }), { headers: { 'content-type': 'application/json', ...passHeaders(res) } });
    return new Response(claudeStream(msg, content, usage), { headers: { ...SSE.headers, ...passHeaders(res) } });
  }
  const chat = anthropicToChat(b);
  if (path === '/v1/messages/count_tokens') { // ประมาณ (shortcut: ไม่ใช่ tokenizer จริง คลาดได้ ~20%) · ต้องมี key ที่ใช้ได้
    const probe = await v1core(new Request(new URL('/v1/models', req.url), { headers: (() => { const h = new Headers(req.headers); h.set('authorization', 'Bearer ' + ((h.get('authorization') || '').replace(/^Bearer\s+/i, '') || h.get('x-api-key') || '')); return h; })() }), env, ctx, '/v1/models', lg);
    if (!probe.ok) return anthropicErr(probe);
    return new Response(JSON.stringify({ input_tokens: histTokens(toolPics(chat.messages)) + estTokens(chat.tools ? JSON.stringify(chat.tools) : '') }), { headers: { 'content-type': 'application/json', ...V1_CORS } });
  }
  const res = await innerChat(req, env, ctx, lg, chat);
  if (!res.ok) return anthropicErr(res);
  const wantThink = ['enabled', 'adaptive'].includes(b.thinking?.type); // ลูกค้าเปิด extended thinking: ส่งความคิดของโมเดล (reasoning_content) เป็นบล็อก thinking
  if (!chat.stream) {
    const d = await res.json(), c = d.choices?.[0], msg = c?.message || {}, content = [], u = usageIn(d.usage);
    if (wantThink && msg.reasoning_content) content.push({ type: 'thinking', thinking: msg.reasoning_content, signature: msg.reasoning_signature || '' });
    if (msg.content) content.push({ type: 'text', text: msg.content });
    for (const t of msg.tool_calls || []) { let input = {}; try { input = JSON.parse(t.function.arguments || '{}'); } catch { /* ว่าง */ } content.push({ type: 'tool_use', id: t.id, name: t.function.name, input }); }
    return new Response(JSON.stringify({ id: 'msg_' + String(d.id || rand(12)).replace(/^chatcmpl-/, ''), type: 'message', role: 'assistant', model: d.model, content: content.length ? content : [{ type: 'text', text: '' }], stop_reason: aStop(c?.finish_reason), stop_sequence: null, usage: { input_tokens: u.input, output_tokens: u.output, cache_read_input_tokens: u.cached } }), { headers: { 'content-type': 'application/json', ...passHeaders(res) } });
  }
  const o = sseOut('event: ping\ndata: {"type": "ping"}\n\n', +env.SSE_PING_MS || 15e3), id = 'msg_' + rand(12);
  ctx.waitUntil((async () => {
    let idx = -1, open = false, started = false, stop = 'end_turn', usage = null, model = chat.model; const tools = new Map();
    const start = async () => { if (!started) { started = true; await o.send('message_start', { message: { id, type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } } }); } };
    const close = async () => { if (open) { await o.send('content_block_stop', { index: idx }); open = false; } };
    try {
      for await (const j of chatChunks(res, o.gone)) {
        if (j.error) { await o.send('error', { error: { type: 'api_error', message: j.error.message } }); return; }
        model = j.model || model; if (j.usage) usage = j.usage;
        const ch = j.choices?.[0], dl = ch?.delta || {};
        if (wantThink && typeof dl.reasoning_content === 'string' && dl.reasoning_content) {
          await start(); if (open !== 'thinking') { await close(); idx++; open = 'thinking'; await o.send('content_block_start', { index: idx, content_block: { type: 'thinking', thinking: '', signature: '' } }); }
          await o.send('content_block_delta', { index: idx, delta: { type: 'thinking_delta', thinking: dl.reasoning_content } });
        }
        if (wantThink && open === 'thinking' && typeof dl.reasoning_signature === 'string' && dl.reasoning_signature) await o.send('content_block_delta', { index: idx, delta: { type: 'signature_delta', signature: dl.reasoning_signature } }); // ลายเซ็นความคิดให้ client แบบ Anthropic (Claude Code) ส่งกลับได้
        if (typeof dl.content === 'string' && dl.content) {
          await start(); if (!open || open !== 'text') { await close(); idx++; open = 'text'; await o.send('content_block_start', { index: idx, content_block: { type: 'text', text: '' } }); }
          await o.send('content_block_delta', { index: idx, delta: { type: 'text_delta', text: dl.content } });
        }
        for (const t of dl.tool_calls || []) {
          await start();
          if (t.id) { await close(); idx++; open = 'tool'; tools.set(t.index ?? 0, idx); await o.send('content_block_start', { index: idx, content_block: { type: 'tool_use', id: t.id, name: t.function?.name || '', input: {} } }); }
          if (t.function?.arguments && tools.has(t.index ?? 0)) await o.send('content_block_delta', { index: tools.get(t.index ?? 0), delta: { type: 'input_json_delta', partial_json: t.function.arguments } });
        }
        if (ch?.finish_reason) stop = aStop(ch.finish_reason);
      }
      await start(); await close(); const u = usageIn(usage);
      await o.send('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { input_tokens: u.input, output_tokens: u.output, cache_read_input_tokens: u.cached } });
      await o.send('message_stop', {});
    } catch { await o.send('error', { error: { type: 'api_error', message: 'stream failed' } }).catch(() => {}); }
  })().finally(() => o.close())); // ทุกทางออก (รวม error ระหว่างทาง) ปิดสตรีมและหยุด keepalive
  return new Response(o.readable, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', ...passHeaders(res) } });
}

// --- OpenAI Responses API: POST /v1/responses ---
// Codex รุ่นใหม่ส่งเครื่องมือ MCP ของลูกค้าเป็นกลุ่ม { type: 'namespace', name: 'mcp__<ชื่อ>', tools: […] } โมเดลอื่นรู้จักแต่ function เดี่ยว: คลี่เป็น mcp__<ชื่อ>__<เครื่องมือ> แล้วแยกคืนตอนตอบ
// กลุ่มที่ Codex มีมาเอง (multi_agent, goals …) ไม่ส่งต่อเหมือนเดิม: คำขอจะยาวขึ้นทุกครั้งโดยที่ลูกค้าไม่ได้ขอ
const flatName = (ns, name) => { const n = `${ns}__${name}`.replace(/[^\w-]/g, '_'); return n.length <= 64 ? n : n.slice(0, 55) + '_' + hash36(n); };
const hash36 = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36).padStart(7, '0').slice(-8); };
export const nsTools = tools => (Array.isArray(tools) ? tools : []).filter(t => t?.type === 'namespace' && /^mcp__/.test(t.name || '')).flatMap(g => (Array.isArray(g.tools) ? g.tools : []).filter(t => t?.type === 'function' && t.name).map(t => ({ ...t, namespace: g.name, flat: flatName(g.name, t.name) })));
// ชื่อโมเดลที่ Codex รู้จักเอง (เช่น gpt-6.2-sol) ส่งเครื่องมือมาใน input เป็น { type: 'additional_tools', tools: [กลุ่ม] } และตัวหลัก exec เป็นชนิด custom (ข้อความล้วน)
// โมเดลปลายทางรู้จักแต่ function: ห่อเป็น { input: string } แล้วคืนเป็น custom_tool_call ตอนตอบ · เดิมทิ้งทั้งก้อน AI จึงบอกว่าไม่มีเครื่องมือเขียนไฟล์
const RAW_IN = { type: 'object', properties: { input: { type: 'string', description: 'The raw text this tool takes, exactly as its description says.' } }, required: ['input'] };
export const extraTools = b => { const g = (Array.isArray(b?.input) ? b.input : []).filter(it => it?.type === 'additional_tools' && Array.isArray(it.tools)).flatMap(it => it.tools), own = g.flatMap(x => x?.type === 'namespace' ? x.name === 'functions' && Array.isArray(x.tools) ? x.tools : [] : [x]).filter(t => t?.name && (t.type === 'function' || t.type === 'custom'));
  return [...new Map([...own.map(t => t.type === 'custom' ? { ...t, custom: true, flat: t.name, parameters: RAW_IN } : { ...t, flat: t.name }), ...nsTools(g)].map(t => [t.flat, t])).values()]; };
const rawIn = a => { try { const v = JSON.parse(a); if (typeof v?.input === 'string') return v.input; } catch { /* โมเดลส่งข้อความล้วนมาเอง */ } return String(a || ''); };
/** รายการเรียกเครื่องมือที่ส่งกลับให้ Codex (function_call หรือ custom_tool_call ตามชนิดเดิมของเครื่องมือ) */
const callItem = (t, id, name, args, status) => t?.custom ? { id: 'ctc_' + rand(10), type: 'custom_tool_call', call_id: id, name, input: rawIn(args), status } : { id: 'fc_' + rand(10), type: 'function_call', call_id: id, name: t?.name || name, ...(t?.namespace ? { namespace: t.namespace } : {}), arguments: args, status };
export function responsesToChat(b) {
  const msgs = []; if (b.instructions) msgs.push({ role: 'system', content: String(b.instructions) });
  const items = typeof b.input === 'string' ? [{ role: 'user', content: b.input }] : Array.isArray(b.input) ? b.input : [];
  for (const it of items) {
    if (it.type === 'function_call' || it.type === 'custom_tool_call') {
      const args = it.type === 'custom_tool_call' ? { input: String(it.input ?? '') } : it.arguments, tc = { id: it.call_id, type: 'function', function: { name: it.namespace && it.namespace !== 'functions' ? flatName(it.namespace, it.name) : it.name, arguments: typeof args === 'string' ? args : JSON.stringify(args || {}) } }, last = msgs.at(-1);
      if (last?.role === 'assistant' && last.tool_calls) last.tool_calls.push(tc); else msgs.push({ role: 'assistant', content: null, tool_calls: [tc] });
    } else if (it.type === 'function_call_output' || it.type === 'custom_tool_call_output') msgs.push({ role: 'tool', tool_call_id: it.call_id, content: typeof it.output === 'string' || Array.isArray(it.output) ? it.output : JSON.stringify(it.output ?? '') });
    else if (it.role) {
      const role = it.role === 'developer' ? 'system' : it.role;
      const parts = typeof it.content === 'string' ? [{ type: 'text', text: it.content }] : (Array.isArray(it.content) ? it.content : []).flatMap(c => ['input_text', 'output_text', 'text'].includes(c?.type) ? [{ type: 'text', text: c.text }] : c?.type === 'input_image' ? [{ type: 'image_url', image_url: { url: c.image_url?.url || c.image_url || '' } }] : []);
      if (role === 'system' || role === 'assistant') msgs.push({ role, content: parts.map(p => p.text || '').join('') });
      else msgs.push({ role: 'user', content: parts.length === 1 && parts[0].type === 'text' ? parts[0].text : parts });
    }
  }
  const o = { model: b.model, messages: msgs, stream: !!b.stream };
  if (b.max_output_tokens) o.max_tokens = b.max_output_tokens;
  if (b.temperature != null) o.temperature = b.temperature; if (b.top_p != null) o.top_p = b.top_p;
  const extra = extraTools(b); if (Array.isArray(b.tools) || extra.length) o.tools = [...(Array.isArray(b.tools) ? b.tools : []).filter(t => t?.type === 'function' && t.name), ...nsTools(b.tools), ...extra].map(t => ({ type: 'function', function: { name: t.flat || t.name, description: t.description || '', parameters: t.parameters || { type: 'object', properties: {} } } }));
  if (typeof b.tool_choice === 'string') o.tool_choice = b.tool_choice; else if (b.tool_choice?.name) o.tool_choice = { type: 'function', function: { name: b.tool_choice.name } };
  if (b.reasoning?.effort) o.reasoning_effort = b.reasoning.effort;
  const f = b.text?.format; if (f?.type === 'json_object') o.response_format = { type: 'json_object' }; else if (f?.type === 'json_schema') o.response_format = { type: 'json_schema', json_schema: { name: f.name || 'schema', schema: f.schema || {} } };
  return o;
}
// Cursor (โหมด Agent กับโมเดลที่เพิ่มเอง) ส่งเนื้อความแบบ Responses มาที่ /v1/chat/completions แต่รอคำตอบแบบ chat completions: จัดให้เป็นรูปแบบของ chat completions ก่อน
// tool ชนิด custom มีแต่ใน Responses ของ OpenAI โมเดลอื่นเรียกไม่ได้ จึงตัดออก (เดิมส่งต่อทั้งก้อน ต้นทางตอบ 400)
export function chatShape(b) {
  const nest = t => ({ type: 'function', function: { name: t.name, description: t.description || '', parameters: t.parameters || { type: 'object', properties: {} } } });
  if (!Array.isArray(b.messages) && b.input != null) { const { input: _i, instructions: _n, reasoning: _r, text: _t, ...rest } = b; return { ...rest, ...responsesToChat(b) }; }
  const o = { ...b };
  if (Array.isArray(b.tools) && b.tools.some(t => !t?.function)) o.tools = b.tools.flatMap(t => t?.function ? [t] : t?.type === 'function' && t.name ? [nest(t)] : []);
  if (b.tool_choice?.name && !b.tool_choice.function) o.tool_choice = { type: 'function', function: { name: b.tool_choice.name } };
  return o;
}
const DECLINED = 'The safety filter of this model declined the request. Reword it or choose another model.';
export const respObj = (id, created, model, output, status, usage) => ({ id, object: 'response', created_at: created, status, model, output, ...(usage ? { usage: { input_tokens: usage.input + usage.cached, output_tokens: usage.output, total_tokens: usage.input + usage.cached + usage.output, input_tokens_details: { cached_tokens: usage.cached } } } : {}) });
export async function responsesApi(req, env, ctx, lg) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: V1_CORS });
  const b = req.method === 'POST' ? await readJson(req).catch(() => null) : null; lg.body = Date.now() - lg.t0;
  if (!b || typeof b !== 'object') return new Response(JSON.stringify({ error: { message: req.method === 'POST' ? 'Invalid JSON body.' : 'not found', type: 'invalid_request_error' } }), { status: req.method === 'POST' ? 400 : 404, headers: { 'content-type': 'application/json', ...V1_CORS } });
  const chat = responsesToChat(b), res = await innerChat(req, env, ctx, lg, chat), grp = new Map([...nsTools(b.tools), ...extraTools(b)].map(t => [t.flat, t]));
  if (!res.ok && lg.quota && isCodex(req)) { lg.status = res.status; return codexLimit(lg.quota, passHeaders(res)); }
  if (!res.ok) return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json', ...passHeaders(res) } });
  const hd = { ...passHeaders(res), ...(isCodex(req) ? codexUsage(lg.st) : {}) }, id = 'resp_' + rand(12), created = Math.floor(Date.now() / 1000);
  if (!chat.stream) {
    const d = await res.json(), msg = d.choices?.[0]?.message || {}, output = [];
    if (msg.content) output.push({ id: 'msg_' + rand(10), type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: msg.content, annotations: [] }] });
    for (const t of msg.tool_calls || []) output.push(callItem(grp.get(t.function.name), t.id, t.function.name, t.function.arguments || '{}', 'completed'));
    return new Response(JSON.stringify(respObj(id, created, d.model, output, 'completed', usageIn(d.usage))), { headers: { 'content-type': 'application/json', ...hd } });
  }
  const o = sseOut(': ping\n\n', +env.SSE_PING_MS || 15e3);
  ctx.waitUntil((async () => {
    // เครื่องมือหลายตัวพร้อมกัน (parallel tool calls): argument ของแต่ละตัวผูกกับ index ของมันเอง (ชิ้นอาจมาสลับกัน) · ปิดเครื่องมือทุกตัวตอนจบหรือก่อนข้อความถัดไป
    let seq = 0, oi = -1, cur = null, usage = null, fin = '', model = chat.model; const output = [], tools = new Map();
    const send = (name, data) => o.send(name, { sequence_number: seq++, ...data });
    // Codex ไม่อ่าน event "error" ฟังแค่ response.failed · เดิมจึงขึ้นแค่ "stream closed" แล้วลองใหม่ครบ 5 ครั้งใน 7 วินาที งานยาวหยุดเพราะโมเดลสะดุดนาทีเดียว
    // rate_limit_exceeded + "try again in 30s" = Codex แสดงเหตุผลแล้วรอตามนั้นก่อนลองใหม่ · invalid_prompt = คำขอผิด แสดงเหตุผลแล้วหยุด ไม่ลองซ้ำเปล่า ๆ
    const failed = async e => {
      const bad = e.type === 'invalid_request_error', code = bad ? 'invalid_prompt' : 'rate_limit_exceeded', wait = `again in ${e.retry_after || 10}s`;
      const message = bad ? e.message : /again in a few minutes/.test(e.message) ? e.message.replace('again in a few minutes', wait) : `${e.message} Please try ${wait}.`;
      await send('error', { message, code, param: null }); await send('response.failed', { response: { ...respObj(id, created, model, output.filter(Boolean), 'failed'), error: { code, message } } });
    };
    const closeTools = async () => {
      for (const [k, t] of [...tools].sort((a, b) => a[1].oi - b[1].oi)) { const cus = t.item.type === 'custom_tool_call', val = cus ? rawIn(t.args) : t.args, item = { ...t.item, [cus ? 'input' : 'arguments']: val, status: 'completed' }; await (cus ? send('response.custom_tool_call_input.done', { item_id: t.item.id, output_index: t.oi, input: val }) : send('response.function_call_arguments.done', { item_id: t.item.id, output_index: t.oi, arguments: val })); output[t.oi] = item; await send('response.output_item.done', { output_index: t.oi, item }); tools.delete(k); }
    };
    const close = async () => {
      if (cur?.kind === 'text') { const item = { ...cur.item, status: 'completed', content: [{ type: 'output_text', text: cur.text, annotations: [] }] }; await send('response.output_text.done', { item_id: cur.item.id, output_index: cur.oi, content_index: 0, text: cur.text }); await send('response.content_part.done', { item_id: cur.item.id, output_index: cur.oi, content_index: 0, part: item.content[0] }); output[cur.oi] = item; await send('response.output_item.done', { output_index: cur.oi, item }); }
      cur = null; await closeTools();
    };
    try {
      await send('response.created', { response: respObj(id, created, model, [], 'in_progress') });
      for await (const j of chatChunks(res, o.gone)) {
        if (j.error) return await failed(j.error);
        model = j.model || model; if (j.usage) usage = j.usage; fin = j.choices?.[0]?.finish_reason || fin;
        const dl = j.choices?.[0]?.delta || {};
        if (typeof dl.content === 'string' && dl.content) {
          if (cur?.kind !== 'text') { await close(); oi++; const item = { id: 'msg_' + rand(10), type: 'message', role: 'assistant', status: 'in_progress', content: [] }; cur = { kind: 'text', item, text: '', oi }; await send('response.output_item.added', { output_index: oi, item }); await send('response.content_part.added', { item_id: item.id, output_index: oi, content_index: 0, part: { type: 'output_text', text: '', annotations: [] } }); }
          cur.text += dl.content; await send('response.output_text.delta', { item_id: cur.item.id, output_index: oi, content_index: 0, delta: dl.content });
        }
        for (const t of dl.tool_calls || []) {
          const k = t.index ?? 0;
          if (t.id && !(tools.get(k)?.item.call_id === t.id)) { if (cur?.kind === 'text') await close(); if (tools.has(k)) await closeTools(); oi++; const item = callItem(grp.get(t.function?.name || ''), t.id, t.function?.name || '', '', 'in_progress'); tools.set(k, { item, args: '', oi }); await send('response.output_item.added', { output_index: oi, item }); }
          const tl = tools.get(k); // เครื่องมือชนิด custom ส่ง delta ว่าง: ข้อความเต็มมาตอนจบ ระหว่างนี้ Codex จะได้รู้ว่ายังไม่เงียบ
          if (t.function?.arguments && tl) { tl.args += t.function.arguments; await (tl.item.type === 'custom_tool_call' ? send('response.custom_tool_call_input.delta', { item_id: tl.item.id, output_index: tl.oi, delta: '' }) : send('response.function_call_arguments.delta', { item_id: tl.item.id, output_index: tl.oi, delta: t.function.arguments })); }
        }
      }
      if (fin === 'content_filter' && oi < 0) return await failed({ type: 'invalid_request_error', message: DECLINED }); // ตัวกรองของโมเดลไม่รับคำขอ: บอกเหตุผล ไม่จบเงียบ ๆ
      await close(); await send('response.completed', { response: respObj(id, created, model, output, 'completed', usageIn(usage)) });
    } catch { await failed({ message: 'The answer was cut off.', type: 'api_error', retry_after: 5 }).catch(() => {}); }
  })().finally(() => o.close())); // ทุกทางออก (รวม error ระหว่างทาง) ปิดสตรีมและหยุด keepalive
  return new Response(o.readable, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', ...hd } });
}

