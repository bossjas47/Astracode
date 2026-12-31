// Kyber Harness · ตัวคุมรอบ (Loop Controller) แบบ Claude Code: ส่งงานให้โมเดลผ่าน /v1 → โมเดลขอใช้เครื่องมือ → ทำในเครื่อง → ส่งผลกลับ → วนจนโมเดลตอบโดยไม่ขอเครื่องมือ
// ใช้ร่วมกันทั้งแอป Desktop (main.js) และเครื่องเสมือนบนคลาวด์ (astracode/container/server.js) · ไม่ผูก Electron จึงทดสอบด้วย node ได้ (fetchImpl / callTool / onEvent ฉีดเข้ามา)
// ส่วนที่คุมให้ทำงานได้นานโดยไม่เปลือง: ลองใหม่แบบ backoff+jitter · ตรวจวนซ้ำ · เพดานรอบ/เวลา/token · ตรวจ argument กับ schema · อ่านพร้อมกัน/เขียนทีละอัน · ผลยาวเก็บลงไฟล์ · ย่อบทสนทนาแบบไม่ทิ้งงาน · บันทึก checkpoint
const { manyPoints, fixFiles } = require('./workkit');
const { agentWatch, outsideGuard } = require('./outside');
const newWatch = (known = []) => agentWatch(outsideGuard({ known, mark: Math.random().toString(16).slice(2, 6) })); // กันข้อความจากคนนอกสั่ง AI (outside.js)
const TOOL_OUT_MAX = 60000; // ผลเครื่องมือยาวสุดที่ส่งเข้า context (กรณีไม่มีที่เก็บไฟล์)
const SPILL_AT = 12000; // ผลยาวกว่านี้: เก็บเต็มลงไฟล์ (.kyber-tmp) แล้วส่งให้โมเดลแค่หัว + ท้าย + path
// จุดย่อบทสนทนา นับเป็น token จริง (ดูจาก usage ของคำตอบล่าสุด) · เดิมนับตัวอักษร: ภาษาไทยใช้ราว 1 token ต่อตัวอักษร งานจึงยาวเกินที่ตั้งใจหลายเท่า ส่วนรูป (base64 หลักแสนตัวอักษร แต่ใช้แค่พันกว่า token) ทำให้ย่อซ้ำทุกรอบ
// ทุกรอบส่งของเก่าไปใหม่ทั้งหมด: Claude อ่านของเก่าแพงกว่าค่ายอื่นหลายเท่า จึงย่อที่ 200K · รุ่นที่ขึ้นราคาเมื่อคำขอยาว (272K · Grok 200K) ย่อก่อนถึง · ที่เหลือ 300K ย่อเร็วกว่านี้ไม่ประหยัด
const POINTS = [[/claude|opus|sonnet|haiku/i, 200e3], [/grok/i, 180e3], [/gpt|gemini/i, 250e3]], POINT = 300e3, PIC = 5000;
const compactPoint = model => (POINTS.find(([re]) => re.test(String(model))) || [null, POINT])[1];
const flat = x => JSON.stringify(x, (k, v) => typeof v === 'string' && v.length > PIC && v.startsWith('data:image/') ? 'x'.repeat(PIC) : v), charsOf = x => flat(x).length;
const rates = new WeakMap(); // บทสนทนา → token ต่อตัวอักษร ที่วัดจากคำตอบล่าสุด (ใช้ต่อในคำสั่งถัดไปของบทสนทนาเดียวกัน)
const guessRate = x => { const s = flat(x), th = s.replace(/[^\u0e00-\u0e7f]+/g, '').length; return (th * 0.6 + (s.length - th) * 0.28) / s.length; }; // ยังไม่มีคำตอบให้วัด: เดาไว้ต่ำ ย่อช้าไปหนึ่งรอบดีกว่าย่อเร็วเกิน
// ผู้สรุปส่วนเก่า เรียงตามลำดับที่ลอง: รุ่นเก่งที่อ่านยาวได้เร็วและถูกก่อน (เดิม Sonnet คิดเต็มที่ รอหลายนาที) · ตัวหลักเป็นรุ่น Uncen = สรุปเอง รุ่นปกติอาจไม่รับสรุปแล้วงานเก่าหายทั้งก้อน
const SUMMARY = ['chatgpt-6.2-sol', 'claude-sonnet-5.6', 'claude-sonnet-5.5'];
const RETRY_STATUS = new Set([429, 500, 502, 503, 504, 529]);
const HARD_STATUS = new Set([400, 402, 403, 404]), HARD_RE = /insufficient[ _]?(credit|balance|funds)|out of credit|credit (exhausted|balance)|quota exceeded|unavailable on the selected|model (is )?(not available|unavailable|not found|does not exist)|no available channel/i;
// เครื่องมือที่อ่านอย่างเดียว: รันพร้อมกันได้ในรอบเดียว · ที่เหลือ (แก้ไฟล์/รันคำสั่ง/ถามผู้ใช้) รันทีละอันตามลำดับ กันไฟล์ชนกัน
const READ_TOOLS = new Set(['read_file', 'code_map', 'list_dir', 'glob', 'grep', 'git_inspect', 'check_syntax', 'web_search', 'web_fetch', 'task', 'read_document', 'screenshot_url']);
const EDIT_TOOLS = new Set(['write_file', 'edit_file', 'multi_edit', 'apply_patch', 'make_document']);
const NO_SPILL = new Set(['read_file', 'read_document', 'task', 'ask_user']); // ผลที่โมเดลขอดูเต็ม ๆ (เนื้อไฟล์ที่จะแก้ / รายงานผู้ช่วย): ไม่เก็บลงไฟล์
const STUCK_N = 3;
// คำสั่งสำรวจเครื่อง / error ที่มาจากเครื่องไม่พร้อม (ไม่ใช่โค้ดของงาน)
const ENV_CMD_RE = /^\s*(which|command -v|type|ls|find|whereis|echo|cat|env|printenv|npm\s+ls|pip\s+(show|list)|uname)\b/;
const ENV_ERR_RE = /command not found|not found in PATH|Executable doesn't exist|Looks like Playwright|playwright install|Cannot find module '(playwright|puppeteer)|ms-playwright|not a git repository|EAI_AGAIN|ENOTFOUND|getaddrinfo|Could not resolve host|permission denied.*\/(usr|opt|root)\//i;
// ตรวจงานก่อนจบ: ไฟล์โค้ด · คำสั่งที่นับว่า "ตรวจแล้ว" (เทสต์/บิลด์/lint/รันสคริปต์) · ข้อความที่อ้างว่าผ่าน
const CODE_RE = /\.(m?[jt]sx?|cjs|py|go|rs|java|kt|cs|cpp|cc|c|h|rb|php|swift|vue|svelte|sh|sql|html?|css|scss|lua|luau|svg)$/i;
const WEB_RE = /\.(html?|css|scss|vue|svelte|jsx|tsx|svg)$/i; // หน้าเว็บ: ตรวจด้วย check_page (เปิดเบราว์เซอร์จริง)
const NO_RE = /^\s*(?:git\s+(?:diff|grep)|diff|cmp|e?grep|rg)\b/, saysNo = c => String(c || '').split(/&&|\|\||;|\n/).filter(x => x.trim()).every(x => NO_RE.test(x.split('|').at(-1))); // diff/grep จบด้วย 1 = "ต่างกัน" หรือ "ไม่พบ" ไม่ใช่งานพัง (เดิมตีกลับให้แก้สิ่งที่ไม่ได้เสีย)
const VERIFY_RE = /\b(test|tests|pytest|jest|vitest|mocha|tsc|lint|eslint|build|compile|py_compile|cargo\s+(test|build|check)|go\s+(test|build|vet)|mvn|gradle|make|ruff|mypy|flake8)\b|\b(node|python3?|deno|bun|php|ruby)\s+[^|;&]*\.(m?js|py|ts|php|rb)\b|\b(node|python3?|deno|bun)\s+(-e|-c|--eval|-p)\s/i;
// "รับปากแล้วไม่ลงมือ": โมเดลถูก (เช่น DeepSeek Flash) ตอบว่าจะทำ/ทำเลย แต่ไม่เรียกเครื่องมือแล้วจบ → เตือนให้ลงมือจริง
const PROMISE_RE = /(ไม่ถามแล้ว|ทำเลย|จะ(ทำ|แก้|ตัด|ลบ|เพิ่ม|เขียน|สร้าง|รัน|ห่อ|ย้าย|เปลี่ยน|ปรับ)|เดี๋ยว(ผม|จะ)?(ทำ|แก้)|ขั้นต่อไป|ต่อไปผมจะ|กำลัง(ทำ|แก้)|เข้าใจแล้ว|\bI(?:'| wi)ll\b|\blet me\b|\bnow I\b|\bnext,? I\b|\bI am going to\b|\bgoing to (?:edit|fix|update|remove|add|write|run)\b)/i;
const CLAIM_RE = /(tests?|เทสต์|ทดสอบ|build|บิลด์|รัน)[^.\n]{0,40}(pass|ผ่าน|สำเร็จ|succeed|green|เรียบร้อย)/i; // เรียกเครื่องมือเดิมด้วย argument เดิม / error เดิม ติดกันเท่านี้ = วนซ้ำ

const { runScript } = require('./script');
const { cmdOf, isLog, squeezeOut } = require('./logs');
const { reread } = require('./codekit');
const sleep = (ms, signal) => new Promise((ok, no) => {
  if (signal?.aborted) return no(new Error('หยุดแล้ว'));
  const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); no(new Error('หยุดแล้ว')); }, { once: true });
});
// Retry-After: วินาที หรือวันที่แบบ HTTP · ไม่มี = null
function retryAfterMs(r) {
  const v = r?.headers?.get?.('retry-after'); if (!v) return null;
  const s = Number(v); if (Number.isFinite(s)) return Math.max(0, s * 1000);
  const d = Date.parse(v); return Number.isFinite(d) ? Math.max(0, d - Date.now()) : null;
}
// รอแบบทวีคูณ + สุ่ม (กันลูกค้าหลายคนยิงซ้ำพร้อมกันตอนผู้ให้บริการกลับมา) · เพดาน 30 วินาที
const backoffMs = (i, base = 2000, cap = 30000) => Math.min(cap, base * 2 ** i) + Math.floor(Math.random() * 1000);

// ปิดบังความลับที่หลุดมาในผลเครื่องมือ (stdout ของคำสั่ง, ไฟล์ .env ฯลฯ) ก่อนส่งให้โมเดล/บันทึก
const SECRET_RE = /\b(sk-(?:ant-|proj-|astra-|kyber-)?[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z_-]{30,}|xox[baprs]-[A-Za-z0-9-]{10,})/g;
const maskSecrets = s => String(s ?? '').replace(SECRET_RE, m => m.slice(0, Math.min(8, m.indexOf('-') + 4 || 6)) + '…[ซ่อน]');

// ตรวจ argument กับ JSON schema ของเครื่องมือ (required + ชนิด + enum) · คืนข้อความ error ที่บอกพารามิเตอร์ที่ถูกต้อง หรือ null
const typeOk = (t, v) => t === 'integer' ? Number.isInteger(v) : t === 'number' ? typeof v === 'number' && Number.isFinite(v) : t === 'array' ? Array.isArray(v) : t === 'object' ? v !== null && typeof v === 'object' && !Array.isArray(v) : typeof v === t;
function describeParams(p) {
  const req = new Set(p?.required || []);
  return Object.entries(p?.properties || {}).map(([k, s]) => `${k} (${s.type || 'any'}${s.enum ? ': ' + s.enum.join('|') : ''}${req.has(k) ? ', required' : ''})`).join(', ') || '(no parameters)';
}
function validateArgs(params, args) {
  if (!params || params.type !== 'object') return null;
  if (!args || typeof args !== 'object' || Array.isArray(args)) return 'arguments must be a JSON object';
  const bad = [];
  for (const k of params.required || []) if (args[k] === undefined || args[k] === null || args[k] === '') bad.push(`missing "${k}"`);
  for (const [k, v] of Object.entries(args)) {
    const s = params.properties?.[k]; if (!s || v === undefined || v === null) continue;
    if (s.type && !typeOk(s.type, v)) bad.push(`"${k}" must be ${s.type}`);
    else if (s.enum && !s.enum.includes(v)) bad.push(`"${k}" must be one of ${s.enum.join(', ')}`);
    else if (s.type === 'array' && s.items?.type === 'object' && s.items.required) v.forEach((x, i) => { for (const r of s.items.required) if (x?.[r] === undefined) bad.push(`"${k}[${i}].${r}" is missing`); });
  }
  return bad.length ? bad.slice(0, 6).join('; ') : null;
}

// ประวัติที่ค้างจากแอป/เครื่องเสมือนรีสตาร์ตกลางรอบ: assistant ขอเครื่องมือแต่ไม่มีผลตอบ → เติมผลบอกว่าถูกขัดจังหวะ (ไม่งั้น API ปฏิเสธ และโมเดลอาจเขียนไฟล์ซ้ำ)
function repairHistory(messages) {
  let fixed = 0;
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]; if (m.role !== 'assistant' || !m.tool_calls?.length) continue;
    const have = new Set(); let j = i + 1;
    for (; j < messages.length && messages[j].role === 'tool'; j++) have.add(messages[j].tool_call_id);
    const miss = m.tool_calls.filter(tc => !have.has(tc.id));
    if (miss.length) { messages.splice(j, 0, ...miss.map(tc => ({ role: 'tool', tool_call_id: tc.id, content: `Error: interrupted before ${tc.function?.name || 'this tool'} finished (the user pressed stop, or the app restarted). Earlier results in this conversation are still valid; reuse them. Redo this one call only if it is still needed; for file edits, check the file first.` }))); fixed += miss.length; }
  }
  return fixed;
}

// inbox(): ข้อความที่ผู้ใช้พิมพ์แทรกระหว่างทำงาน · effort: ระดับการคิด · onStep(tc): เลขขั้นตอนก่อนเรียกเครื่องมือ (ใช้ย้อนไฟล์)
// ตัวเลือกใหม่ (ไม่ส่ง = พฤติกรรมเดิม): maxDurationMs · maxTokens (token รวมทั้งงาน) · depth (ผู้ช่วย = 1: ห้าม task ซ้อน) · toolKind(name) → 'read'|อื่นๆ
//   spill(text, info) → path ของไฟล์ที่เก็บผลเต็ม · onCheckpoint({ round, messages, state }) · retryWaits (ระบุเอง = ไม่สุ่ม ใช้ในเทสต์)
//   agent { id, name, role }: ป้ายบนเหตุการณ์ usage ทุกครั้ง (main · lead · worker · helper) ให้หน้าจอแยกว่าตัวไหนใช้เท่าไร
async function runAgent({ base, key, model, messages, tools = [], callTool, onEvent = () => {}, drafts = false, signal, maxRounds = 80, fetchImpl = fetch, compactAt = 0, inbox = () => [], effort = null, onStep = () => {},
  retryWaits = null, segment = false, maxDurationMs = 0, maxTokens = 0, depth = 0, toolKind = null, spill = null, onCheckpoint = null, firstByteMs = 300000, stallMs = 180000,
  verifyGate = true, checks = [], review = null, visualReview = null, planGate = false, notices = null, advisor = null, pinned = null, seeImages = true, holes = null, recall = null, slimOld = true, steer = null, fallbackOf = null, backupModels = [], failSwitchMs = 240000, agent = null, watch: guard = null, doubt = null }) {
  const url = base.replace(/\/$/, '') + '/chat/completions', t0 = Date.now();
  const post = (body, sig = signal) => fetchImpl(url, { method: 'POST', signal: sig, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
  // นาฬิกาเฝ้าคำขอ: ไม่ได้คำตอบเลยภายใน firstByteMs หรือสตรีมเงียบ (ไม่มีข้อมูลแม้แต่ ping) เกิน stallMs → ตัดการเชื่อมต่อ
  // เดิมรอไม่มีวันจบ: งานค้าง "Agent กำลังทำงานอยู่" ตลอดจนต้องปิดแอป · ตัดก่อนได้ข้อความ = ลองใหม่ได้ · ตัดกลางคำตอบ = จบงานพร้อมบอกผู้ใช้
  const watch = () => {
    const ac = new AbortController(), w = { signal: ac.signal, stalled: 0, t: null }, out = () => ac.abort(), sec = ms => Math.round(ms / 1000);
    signal?.addEventListener('abort', out, { once: true });
    w.arm = ms => { clearTimeout(w.t); w.t = setTimeout(() => { w.stalled = ms; ac.abort(); }, ms); };
    w.stop = () => { clearTimeout(w.t); signal?.removeEventListener('abort', out); };
    w.kill = () => { clearTimeout(w.t); ac.abort(); }; // ผู้ใช้พิมพ์แทรก: ตัดคำตอบปัจจุบันทิ้ง แล้วเริ่มรอบใหม่พร้อมข้อความนั้น
    w.err = () => new Error(`โมเดลไม่ตอบภายใน ${sec(w.stalled)} วินาที`);
    w.arm(firstByteMs); return w;
  };
  // โมเดลล่มนาน (ลองใหม่หลายครั้ง/เกิน failSwitchMs): สลับไปโมเดลสำรองที่ตั้งไว้ในหลังบ้าน (ช่อง fallback ของ /v1/models) ครั้งเดียว แทนการค้างนานแล้วจบงาน
  // เพิ่ม (Kyber 3.0): ช่องเครดิตหมด/โมเดลใช้ไม่ได้ (402, "unavailable on the selected channel") = ลองซ้ำก็ไม่หาย → สลับทันทีไม่ต้องรอ
  // ตัวสำรองไม่มีใน /v1/models → ใช้ backupModels (เช่นโมเดลผู้ช่วยที่เสถียร) · สลับได้ 2 ชั้น ไม่วนกลับตัวที่ลองแล้ว (วัดจริง: Gemini/Uncen Lite เครดิตหมดกลางงาน = งานค้างครึ่งทาง)
  let modelNow = model, switches = 0; const triedModels = new Set([model]);
  const nextModel = async cur => { const fb = await findFallback(cur).catch(() => null); return [fb, ...(backupModels || [])].find(x => x && !triedModels.has(x)) || null; };
  const listModels = async () => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 8000); try { return (await (await fetchImpl(base.replace(/\/$/, '') + '/models', { signal: ac.signal, headers: { authorization: 'Bearer ' + key } })).json())?.data || []; } catch { return []; } finally { clearTimeout(t); } };
  const findFallback = fallbackOf || (async m => (await listModels()).find(x => x.id === m)?.fallback || null);
  const summarizers = async () => { if (/uncen|abliterat/i.test(modelNow)) return [modelNow]; const ms = await listModels(); return [...new Set([...SUMMARY.filter(id => ms.some(m => m.id === id && !(m.ok != null && m.ok < 95))), modelNow])]; };
  const toolChars = tools.length ? charsOf(uniqueTools(tools)) : 0, tokensOf = ms => Math.round((charsOf(replayView(ms)) + toolChars) * (rates.get(messages) || guessRate(ms)));
  const schemas = new Map(tools.map(t => [t.function?.name, t.function?.parameters]));
  const kindOf = name => toolKind?.(name) || (READ_TOOLS.has(name) ? 'read' : 'write');
  // สถานะที่ต้องคงไว้เสมอแม้ย่อบทสนทนา: รายการงานล่าสุด · ไฟล์ที่แก้แล้ว · error ที่ยังไม่หาย
  const state = { pageTool: tools.some(t => t.function?.name === 'check_page'), todos: null, changed: new Set(), errors: new Map(), round: 0, codeEditRound: -1, verifyRound: -1, gated: false, reviewed: false };
  const stats = { rounds: 0, toolCalls: 0, toolErrors: 0, perTool: {}, ttft: [], promptTokens: 0, cachedTokens: 0, outTokens: 0, stuck: 0, retries: 0 };
  const last = [...messages].reverse().find(m => m.role === 'user' && !String(Array.isArray(m.content) ? m.content.find(c => c.type === 'text')?.text : m.content || '').startsWith('[Kyber')); state.asked = String((Array.isArray(last?.content) ? last.content.find(c => c.type === 'text')?.text : last?.content) || '').split(/\n\n\[(?:Kyber skill|Kyber rules|ไฟล์ |โหมด)/)[0]; // คำขอรอบนี้ (ไม่รวมไฟล์และสกิลที่ระบบแนบ)
  const recentSig = [], recentErr = [], hinted = new Set(), W = guard || newWatch(); if (depth === 0) W.hear(messages); // doubt(h) = ถามผู้ใช้เมื่อ AI จะส่งข้อมูลออกหลังอ่านข้อความที่สั่ง AI · ไม่มี = ไม่ทำ แล้วให้ AI บอกผู้ใช้
  const fixed = repairHistory(messages); if (fixed) onEvent({ type: 'info', text: `ทำต่อจากงานที่ค้าง (เครื่องมือ ${fixed} รายการถูกขัดจังหวะ)` });
  const stop = text => { onEvent({ type: 'delta', text: `\n\n(หยุด: ${text} สั่ง "ทำต่อ" ได้)` }); };
  const finish = () => { stats.ms = Date.now() - t0; stats.cacheHit = stats.promptTokens ? Math.round(stats.cachedTokens / stats.promptTokens * 1000) / 10 : 0; onEvent({ type: 'stats', stats }); return messages; };
  const tag = agent || { id: 'main', name: String(model || 'main'), role: 'main' };
  const claude = /claude|opus|sonnet/i.test(String(model)); // โปรไฟล์ตระกูล Claude
  for (let round = 0; round < maxRounds; round++) {
    if (signal?.aborted) throw new Error('หยุดแล้ว'); state.round = round;
    if (maxDurationMs && Date.now() - t0 > maxDurationMs) { stats.capped = 'time'; if (!segment) stop(`ทำงานครบเวลา ${Math.round(maxDurationMs / 60000)} นาทีแล้ว`); return finish(); }
    if (maxTokens && stats.promptTokens + stats.outTokens > maxTokens) { stop(`ใช้ token ครบเพดาน ${maxTokens.toLocaleString()} แล้ว`); return finish(); }
    for (const m of inbox()) { // ข้อความที่ผู้ใช้พิมพ์แทรก (แนบรูปได้: โมเดลที่อ่านรูปได้จะเห็นรูปด้วย)
      const text = typeof m === 'string' ? m : String(m?.text || ''), imgs = typeof m === 'string' ? [] : (m?.images || []).filter(u => /^data:image\//.test(u)).slice(0, 4);
      messages.push({ role: 'user', content: imgs.length && seeImages ? [{ type: 'text', text }, ...imgs.map(url => ({ type: 'image_url', image_url: { url } }))] : text + (imgs.length ? `\n(แนบรูป ${imgs.length} รูป แต่โมเดลนี้อ่านรูปไม่ได้)` : '') });
      onEvent({ type: 'steer' });
    }
    for (const n of (notices?.() || [])) { messages.push({ role: 'user', content: '[Kyber Harness] ' + n }); onEvent({ type: 'info', text: /^Team message/.test(n) ? 'ได้ข้อความจากเพื่อนร่วมทีม' : 'งานเบื้องหลังเสร็จแล้ว' }); } // งานเบื้องหลังจบ: บอกเองรอบถัดไป ไม่ต้องวนเช็ก
    if (round === 0 && depth === 0 && claude && !segment && tools.length) { // ช่อง Claude บางช่องไม่คิดก่อนตอบ: ให้เขียนแผนสั้นเป็นข้อความก่อนลงมือ (แทนการคิด) งานใหญ่ได้ผลดีกว่าลงมือทันที
      const ask = [...messages].reverse().find(m => m.role === 'user' && typeof m.content === 'string' && !m.content.startsWith('['))?.content || '';
      if (ask.length >= 160 && !messages.some(m => typeof m.content === 'string' && m.content.startsWith('[Kyber Harness] Plan first'))) messages.push({ role: 'user', content: '[Kyber Harness] Plan first: before your first tool call, write a short plan in plain text (what you will look at, what you will change, how you will verify it). Then work through it, explore before editing, and verify before you finish.' });
    }
    if (round === 0 && depth === 0 && planGate && tools.some(t => t.function?.name === 'propose_plan')) { // งานใหญ่: สำรวจก่อน → เสนอแผนให้ผู้ใช้อนุมัติ → ค่อยแก้ (แบบ plan mode ของ Claude Code)
      const ask = [...messages].reverse().find(m => m.role === 'user' && typeof m.content === 'string' && !m.content.startsWith('['))?.content || '';
      if (ask.length >= 600 || (ask.match(/^\s*(\d+[.)]|[-*•])\s+\S/gm) || []).length >= 3) { state.planNeeded = true; messages.push({ role: 'user', content: '[Kyber Harness] This is a big task. First explore with read-only tools (or task helpers), then call propose_plan with a short plan (goal, numbered steps with the files you will change, how you will verify) and wait for the user\'s approval before changing anything.' }); onEvent({ type: 'info', text: 'งานใหญ่: ให้ AI เสนอแผนให้อนุมัติก่อนแก้' }); }
    }
    const size = tokensOf(messages), point = compactAt || compactPoint(modelNow);
    if (size > point && size > (state.longer || 0)) {
      const K = n => Math.round(n / 1000) + 'K token', lean = structuredClone(messages), cut = slimOld ? slim(lean, state.changed) : 0; // slimOld=false: ใช้วัดเทียบกับโปรแกรม AI ทั่วไปที่ไม่ย่อ
      const useLean = () => { messages.splice(0, messages.length, ...lean); unsign(messages); stats.slimmed = (stats.slimmed || 0) + cut; };
      let ok = cut > 0 && tokensOf(lean) <= point / 2; // ตัดผลเครื่องมือเก่าแล้วเหลือไม่ถึงครึ่ง = พอแล้ว ไม่ต้องสรุป (คำพูดของผู้ใช้และ AI ยังอยู่ครบ)
      if (ok) useLean();
      else {
        ok = await compact({ post: async b => post(b, AbortSignal.any([signal, AbortSignal.timeout(150000)].filter(Boolean))), models: summarizers, messages, state, pinned, keepChars: point / 4 * charsOf(messages) / size, onEvent, save: spill && (t => spill(t, { name: 'history', id: 'history-' + Date.now().toString(36) })), note: `บทสนทนายาว ${K(size)} แล้ว กำลังย่อส่วนเก่าให้รอบต่อไปเปลืองน้อยลง…` });
        if (signal?.aborted) continue;
        if (ok === false) { state.longer = size * 1.1; if (cut) useLean(); } // ไม่มีโมเดลไหนสรุปให้ได้: ตัดผลเครื่องมือเก่าแทน แล้วค่อยลองใหม่เมื่อยาวขึ้นอีก ไม่ใช่ทุกรอบ
      }
      const now = tokensOf(messages); if (now < size) onEvent({ type: 'info', text: `ย่อแล้ว เหลือ ${K(now)}` });
    }
    // ที่ปรึกษาโมเดลแรง: วางแผนให้ครั้งเดียวต่อคำสั่งผู้ใช้ (ก่อนรอบแรก) · เรียกไม่ได้ = ทำงานต่อตามปกติ
    if (round === 0 && advisor?.plan && depth === 0) {
      const lastUser = [...messages].reverse().find(m => m.role === 'user'), task = typeof lastUser?.content === 'string' ? lastUser.content : JSON.stringify(lastUser?.content || '');
      // ประหยัดลิมิต: วางแผนเฉพาะคำสั่งแรกของบทสนทนา (ที่ไม่สั้นมาก) หรือคำสั่งยาว/งานใหญ่ · "ทำต่อ", "แก้สีปุ่ม" ไม่เรียกโมเดลแรง
      const firstAsk = messages.filter(m => m.role === 'user' && !String(typeof m.content === 'string' ? m.content : '').startsWith('[')).length <= 1;
      if (lastUser && !String(task).startsWith('[Kyber Harness') && ((firstAsk && String(task).length >= 300) || String(task).length >= 1200)) { // คำสั่งแรกของบทสนทนาที่ไม่สั้นมาก หรือคำสั่งยาว (เดิมคำนวณ firstAsk แต่ไม่ได้ใช้ = แทบไม่เคยวางแผน) // วัดจริง: Opus = 75% ของค่าใช้จ่ายในงานแก้บั๊กหลายไฟล์ โดยคุณภาพไม่ต่าง → วางแผนเฉพาะคำสั่งใหญ่ (ที่เหลือใช้ตอนติด/ตรวจไม่ผ่าน)
        onEvent({ type: 'info', text: 'ที่ปรึกษากำลังวางแผนงาน (AI เริ่มสำรวจไปพร้อมกัน)…' });
        // ไม่ให้โมเดลหลักนั่งรอ (Opus ใช้ ~25 วินาที): เริ่มงานเลย แผนมาเมื่อไหร่ค่อยแทรกก่อนรอบถัดไป
        state.planP = Promise.resolve(advisor.plan(task, messages[0]?.role === 'system' ? String(messages[0].content).match(/Project map[\s\S]{0,3500}/)?.[0] || '' : '')).catch(() => null).then(p => { state.plan = p || ''; });
        await Promise.race([state.planP, new Promise(r => setTimeout(r, 0))]);
      }
    }
    if (state.plan && !state.planIn) { // แผนมาแล้ว: แทรกครั้งเดียว (ต่อท้ายผลเครื่องมือล่าสุด)
      state.planIn = true; messages.push({ role: 'user', content: `[Kyber Harness · advisor plan] A senior engineer (${advisor.model}) suggests this plan. Use it as guidance, verify against the real files, and adapt if the code says otherwise:\n${state.plan.slice(0, 4000)}` }); stats.advised = (stats.advised || 0) + 1; onEvent({ type: 'info', text: 'ที่ปรึกษาวางแผนให้แล้ว' });
    }
    // 1) ใกล้ครบรอบ: บอกให้สรุป (เดิมวนจนครบแล้วจบเงียบ ๆ ผู้ใช้ไม่ได้สรุปว่าทำอะไรไป)
    if (depth === 0 && !segment && maxRounds >= 8 && round === maxRounds - 3) { messages.push({ role: 'user', content: '[Kyber Harness] Only 3 rounds left in this run. Finish now: make only the last essential fix (if any), then give the final summary (what changed, how it was verified, what is left). Do not start new work.' }); onEvent({ type: 'info', text: 'ใกล้ครบรอบ: ให้ AI สรุปงาน' }); }
    // 1) หยุดเมื่องานเสร็จจริง: ตรวจผ่านหลังแก้ล่าสุด + ไม่มี error ค้าง + ไม่มี todo ค้าง → 3 รอบที่ไม่แก้อะไร = เตือนให้สรุป · 6 รอบ = ปิดเครื่องมือให้สรุปเลย
    // (วัดจริง: งานเสร็จตั้งแต่ราวครึ่งทาง แต่โมเดลวนตรวจซ้ำจนครบ 60 รอบ ทุกรอบส่งบทสนทนาทั้งหมดใหม่)
    const quiet = state.codeEditRound >= 0 && state.verifyRound >= state.codeEditRound && !state.pageBad && !state.moving && !openErrors(state) && !(state.todos || []).some(t => t.status && t.status !== 'completed') ? round - Math.max(state.codeEditRound, state.workAgain ?? -1) : 0; // workAgain = ผู้ตรวจเพิ่งสั่งงานเพิ่ม: นับรอบเงียบใหม่ (เดิมผู้ตรวจภาพพูดตอนปิดเครื่องมือแล้ว AI แก้ไม่ได้)
    if (depth === 0 && !state.doneHint && quiet >= (claude ? 5 : 3)) {
      state.doneHint = true; messages.push({ role: 'user', content: '[Kyber Harness] Your last checks passed and you have not changed anything since. If every part of the request is done, give the final summary now. If something is still missing, make that change next (more checking alone is not needed).' }); onEvent({ type: 'info', text: 'ตรวจผ่านแล้ว: ให้ AI สรุปงาน' });
    }
    const doneStop = depth === 0 && quiet >= (claude ? 10 : 6) && round < maxRounds - 1; // Claude ตรวจงานละเอียดกว่า: ให้เวลามากกว่าก่อนบังคับสรุป
    const lastTurn = depth === 0 && ((!segment && maxRounds >= 8 && round === maxRounds - 1) || doneStop); // segment = งานยาว: ครบรอบแล้วระบบต่อช่วงใหม่ให้ ไม่ต้องรีบสรุป // รอบสุดท้าย / งานเสร็จแล้ว: ไม่ส่งเครื่องมือ = โมเดลต้องตอบสรุปเป็นข้อความ
    if (lastTurn) { messages.push({ role: 'user', content: doneStop ? '[Kyber Harness] The work is verified and nothing has changed for several rounds, so tools are off now. Write the final summary for the user: what you changed, how you checked it, and anything left to do.' : '[Kyber Harness] This is the last round: tools are off now. Write the final summary for the user: what you changed, how you checked it, and anything left to do.' }); if (doneStop) { stats.doneStop = 1; onEvent({ type: 'info', text: 'งานผ่านการตรวจแล้ว: ให้ AI สรุปและจบงาน' }); } }
    const body = { model: modelNow, messages: replayView(messages), stream: true, ...(tools.length && !lastTurn ? { tools: uniqueTools(tools) } : {}), ...(effort ? { reasoning_effort: effort } : {}) };
    const tReq = Date.now(); let r, attempt = 0, msg = null, stalls = 0, failAt = 0;
    const sent = charsOf(body.messages) + (body.tools ? toolChars : 0);
    const onEv = e => { if (e.type === 'draft' && !drafts) return; if (e.type === 'usage') { const u = usageOf(e.usage); if (u.prompt_tokens) rates.set(messages, Math.min(1.6, Math.max(0.1, u.prompt_tokens / sent))); stats.promptTokens += u.prompt_tokens; stats.outTokens += u.completion_tokens; stats.cachedTokens += u.cached_tokens; e = { type: 'usage', agent: tag, usage: u }; } onEvent(e); };
    for (;;) { // ผู้ให้บริการล่ม/คนเยอะชั่วคราว/โมเดลเงียบ: รอแล้วลองรอบเดิมใหม่ ไม่ทิ้งงานที่ทำมาแล้ว · เคารพ Retry-After
      let netErr = null, got = false; const wd = watch(); let steered = false; if (steer) steer.cut = false; if (steer) steer.now = () => { steered = true; steer.cut = true; wd.kill(); };
      try { r = await post(body, wd.signal); } catch (e) { wd.stop(); if (signal?.aborted) throw new Error('หยุดแล้ว'); if (steered) break; netErr = wd.stalled ? wd.err() : e; }
      if (!netErr && r.ok) {
        try { msg = await readStream(r, onEv, () => { got = true; stats.ttft.push(Date.now() - tReq); }, () => wd.arm(stallMs)); wd.stop(); break; }
        catch (e) {
          wd.stop(); if (signal?.aborted) throw new Error('หยุดแล้ว'); if (steered) { msg = null; break; }
          // ผู้ให้บริการตัดสตรีมกลางคำสั่งเขียนไฟล์ใหญ่ (เช่น EA ทั้งไฟล์ในครั้งเดียว): ไม่จบงาน · ทำเหมือนชนเพดานความยาว ให้ AI แบ่งเขียนเป็นส่วน
          if (got && (stats.midcut || 0) < 2 && e.partial?.tool_calls?.some(tc => (tc.function?.arguments || '').length > 4000)) { stats.midcut = (stats.midcut || 0) + 1; msg = { ...e.partial, finish: 'length' }; onEvent({ type: 'text_end' }); break; }
          if (!wd.stalled) { if (got) throw e; netErr = e; netErr.soft = true; r = null; } // error กลางสตรีมก่อนได้คำตอบใด ๆ (เช่น "โมเดลตอบไม่ได้ตอนนี้"): ลองใหม่ ไม่ทิ้งทั้งงาน
          else {
          if (got) throw new Error(`${wd.err().message} (หยุดกลางคำตอบ สั่ง "ทำต่อ" ได้)`); // ส่งข้อความไปแล้วบางส่วน: ลองใหม่จะซ้ำ จึงจบงานแทนการค้าง
          netErr = wd.err(); r = null; }
        }
      } else if (!netErr) wd.stop();
      const n = retryWaits ? retryWaits.length : 4;
      let hard = !!(netErr?.soft && HARD_RE.test(netErr.message));
      if (!netErr && !r.ok && HARD_STATUS.has(r.status)) { const txt = (r.text ? await r.text().catch(() => '') : JSON.stringify(await r.json?.().catch(() => ({})) || {})) || '', h = r.headers, st = r.status; r = { ok: false, status: st, headers: h, json: async () => JSON.parse(txt || '{}'), body: null }; hard = st === 402 ? !/wallet|เครดิตไม่พอ|not enough credit/i.test(txt) : HARD_RE.test(txt); }
      if (!netErr && !hard && !RETRY_STATUS.has(r.status)) break;
      const stall = netErr && /ไม่ตอบภายใน/.test(netErr.message); if (stall) stalls++; if (!failAt) failAt = Date.now();
      if (switches < 2 && (hard || attempt >= n || stalls > 1 || (failAt && Date.now() - failAt > failSwitchMs))) {
        const fb = await nextModel(modelNow);
        if (fb) { switches++; triedModels.add(fb); stats.switched = switches; onEvent({ type: 'info', text: `${modelNow} ${hard ? 'ใช้ไม่ได้ตอนนี้' : 'ไม่ตอบหลายครั้ง'} สลับไปใช้ ${fb} ทำงานต่อให้ (งานที่ทำมาแล้วยังอยู่ครบ)` }); onEvent({ type: 'model_switch', from: modelNow, to: fb }); modelNow = body.model = fb; attempt = 0; stalls = 0; failAt = 0; try { await r?.body?.cancel?.(); } catch { /* */ } continue; }
      }
      if (hard) { if (netErr) throw new Error(netErr.message + ' (ไม่มีโมเดลสำรอง ลองเปลี่ยนโมเดลแล้วสั่ง "ทำต่อ")'); break; } // ลองซ้ำไม่ช่วย: แจ้งเลย ไม่รอ
      if (attempt >= n || stalls > 1) { if (netErr) throw new Error(stall ? netErr.message + ' (ลองแล้ว 2 ครั้ง ลองสลับโมเดล หรือสั่ง "ทำต่อ")' : netErr.soft ? netErr.message + ' (ลองใหม่แล้วหลายครั้ง สั่ง "ทำต่อ" ได้)' : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้: ' + netErr.message); break; } // โมเดลเงียบ: ลองใหม่แค่ครั้งเดียว ไม่รอเป็นสิบนาที
      const ra = netErr ? null : retryAfterMs(r), w = ra != null ? Math.min(ra, 60000) : retryWaits ? retryWaits[attempt] : backoffMs(attempt);
      onEvent({ type: 'info', text: `${stall ? netErr.message : `โมเดลไม่ว่างชั่วคราว (${netErr ? 'เครือข่าย' : r.status})`} ลองใหม่ใน ${Math.max(1, Math.round(w / 1000))} วินาที…` });
      stats.retries++; attempt++;
      try { await r?.body?.cancel?.(); } catch { /* ไม่มี body */ }
      await sleep(w, signal);
    }
    if (steer) steer.now = null;
    if (!msg && steer?.cut) { steer.cut = false; onEvent({ type: 'text_end' }); onEvent({ type: 'info', text: 'หยุดคำตอบเดิมไว้ แล้วอ่านข้อความที่คุณแทรกก่อน' }); round--; continue; }
    if (!msg) { const d = await r.json().catch(() => ({})); throw new Error(d.error?.message_th || d.error?.message || 'HTTP ' + r.status); }
    stats.rounds++;
    if (!msg.tool_calls.length && tools.length && !lastTurn) { const tc = textToolCalls(msg.content, tools); if (tc) { msg.tool_calls = tc.calls; msg.content = tc.rest; stats.textCalls = (stats.textCalls || 0) + 1; onEvent({ type: 'info', text: 'โมเดลส่งคำสั่งเป็นข้อความ: แปลงกลับเป็นคำสั่งจริงให้' }); } } // บางช่อง (เช่น claude-secret) ส่ง <tool_calls>[...] มาเป็นข้อความแทนคำสั่งจริง
    // ตัวกรองของโมเดลไม่รับหรือตัดคำตอบกลางทาง: ไม่ใช่งานเสร็จ และส่งคำขอเดิมซ้ำก็ไม่ช่วย → หยุดแล้วบอกตรง ๆ (เดิมจบเงียบ หรือสั่งโมเดลเดิมตรวจงานต่อ)
    if (msg.finish === 'content_filter' && !msg.tool_calls.length) {
      if (msg.content) messages.push({ role: 'assistant', content: msg.content });
      stats.declined = true; stop(msg.content ? 'ตัวกรองของโมเดลตัดคำตอบกลางทาง เปลี่ยนโมเดลแล้ว' : 'ตัวกรองของโมเดลไม่รับคำขอนี้ เปลี่ยนโมเดลแล้ว');
      onEvent({ type: 'text_end' }); onCheckpoint?.({ round, messages, state: snapshot(state) }); return finish();
    }
    // คำตอบชนเพดานความยาว (finish_reason=length): ไม่ทิ้งงานแล้วให้โมเดลเขียนใหม่ทั้งก้อน (เปลือง token ซ้ำๆ)
    if (msg.finish === 'length') {
      stats.cut = (stats.cut || 0) + 1;
      const broken = msg.tool_calls.filter(tc => { try { JSON.parse(tc.function?.arguments || '{}'); return false; } catch { return true; } });
      if (broken.length) { // คำสั่งเครื่องมือถูกตัดกลาง (เช่น write_file ไฟล์ใหญ่): ไม่รัน · บอกให้แบ่งเขียนเป็นส่วน
        messages.push({ role: 'assistant', content: msg.content || '(cut off)' });
        messages.push({ role: 'user', content: `[Kyber Harness] Your last reply hit the output length limit and the ${broken.map(tc => tc.function?.name).join(', ')} call was cut off, so it was NOT run (about ${Math.round(broken.reduce((n, tc) => n + (tc.function?.arguments || '').length, 0) / 1000)}K characters). Do not resend it whole. Split the work: write a big file in parts (write_file for the first ~250 lines, then write_file with append=true for each next part), or change existing files with edit_file. Keep every single tool call well under the limit.` });
        onEvent({ type: 'info', text: 'คำตอบยาวเกินเพดาน คำสั่งถูกตัด: ให้ AI แบ่งเขียนเป็นส่วนแทนการเขียนใหม่ทั้งก้อน' }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
      }
      if (!msg.tool_calls.length && !(msg.content || '').trim() && (stats.emptyCut || 0) < 2) { // ชนเพดานแต่ไม่ได้อะไรกลับมาเลย (บางต้นทางทิ้งคำสั่ง write_file ที่ถูกตัดทั้งก้อน): บอกให้แบ่งเขียน
        stats.emptyCut = (stats.emptyCut || 0) + 1;
        messages.push({ role: 'user', content: '[Kyber Harness] Your last reply hit the output length limit and came back empty, so nothing was written. Keep every reply small: write a big file in parts (write_file with the first part, then write_file with append=true for each next part), at most about 300 lines per call.' });
        onEvent({ type: 'info', text: 'คำตอบยาวเกินเพดานจนว่างเปล่า: ให้ AI แบ่งเขียนเป็นส่วน' }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
      }
      if (!msg.tool_calls.length && (stats.cont || 0) < 3) { // ข้อความยาวถูกตัด: ให้เขียนต่อจากจุดที่ค้าง (ไม่เริ่มใหม่)
        stats.cont = (stats.cont || 0) + 1;
        messages.push({ role: 'assistant', content: msg.content || '' }, { role: 'user', content: '[Kyber Harness] Your reply was cut off by the length limit. Continue exactly where it stopped, without repeating anything already written.' });
        onEvent({ type: 'info', text: 'คำตอบยาวเกินเพดาน: ให้ AI เขียนต่อจากจุดที่ค้าง' }); continue;
      }
    }
    messages.push({ role: 'assistant', content: msg.content || null, ...(msg.tool_calls.length ? { tool_calls: msg.tool_calls } : {}), ...(msg.reasoning && msg.tool_calls.length ? (msg.sig ? { reasoning_content: msg.reasoning, reasoning_signature: msg.sig } : { reasoning_content: msg.reasoning.slice(-RC_MAX) }) : {}) /* มีลายเซ็น (Claude): เก็บความคิดเต็ม ไม่ตัด เพราะลายเซ็นใช้ได้กับข้อความเต็มเท่านั้น */ }); // เก็บความคิดของรอบที่เรียกเครื่องมือไว้ส่งกลับ (งานเดียวกัน)
    if (msg.content) onEvent({ type: 'text_end' });
    if (!msg.tool_calls.length) {
      // รับปากแล้วจบโดยไม่เรียกเครื่องมือ (ได้สูงสุด 2 ครั้งต่องาน): สั่งให้ลงมือแก้ไฟล์จริงตอนนี้
      if (depth === 0 && tools.length && !lastTurn && (state.promised || 0) < 2 && round < maxRounds - 1 && PROMISE_RE.test(msg.content || '') && (msg.content || '').length < 3000) {
        state.promised = (state.promised || 0) + 1; stats.promised = (stats.promised || 0) + 1;
        messages.push({ role: 'user', content: '[Kyber Harness] You said what you will do but did not call any tool, so nothing was changed. Do it now: call the tools (read the exact lines, then edit_file/write_file, run commands). Do not answer with text only and do not ask for permission again. When the work is really done, give a short summary of what changed.' });
        onEvent({ type: 'info', text: 'AI บอกว่าจะทำแต่ยังไม่ลงมือ: สั่งให้แก้ไฟล์จริง' }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
      }
      // ตรวจงานก่อนจบ (ครั้งเดียว): แก้โค้ดแล้วยังไม่ได้รันเทสต์/บิลด์หลังแก้ครั้งล่าสุด หรืออ้างว่า "ผ่าน" ทั้งที่ไม่ได้รันอะไรเลย → ให้ตรวจจริงก่อน
      const unverified = state.codeEditRound >= 0 && state.verifyRound < state.codeEditRound, claim = CLAIM_RE.test(msg.content || '') && state.verifyRound < 0;
      const stillBad = state.pageBad || [...state.errors.keys()].some(k => /^(bash|check_page|run_tests|try_api|race_check|check_done|setup_project|webhook_box|same_results):/.test(k)); // ตรวจแล้วยังพัง (เทสต์/บิลด์ exit ≠ 0 หรือหน้าเว็บมี error/จอว่าง)
      if (verifyGate && depth === 0 && (state.badGates || 0) < 2 && stillBad && state.verifyRound >= 0 && round < maxRounds - 1) {
        state.badGates = (state.badGates || 0) + 1; stats.gated = (stats.gated || 0) + 1;
        let adv = null; if (advisor?.unstuck) { onEvent({ type: 'info', text: 'ตรวจไม่ผ่าน: ถามที่ปรึกษา…' }); adv = await Promise.resolve(advisor.unstuck(messages)).catch(() => null); } // เรียกโมเดลแรงตอนที่ช่วยได้จริง
        messages.push({ role: 'user', content: `[Kyber Harness] The last checks still fail:\n${[...state.errors.values()].slice(-4).join('\n') || 'check_page reported errors or a blank page'}\nFix the cause and run the check again. Only finish when it passes; if it truly cannot pass, explain exactly why.${adv ? `\n\n[advisor ${advisor.model}] ${adv.slice(0, 2000)}` : ''}` });
        onEvent({ type: 'info', text: 'ตรวจงานยังไม่ผ่าน: ให้ AI แก้ก่อนสรุป' }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
      }
      // ตั้งเป้าเป็นตัวเลขไว้ (reach_goal) ยังไม่ถึงและยังมีรอบเหลือ: เตือนครั้งเดียว ทำต่อ หรือจบด้วย stop ให้ผู้ใช้เห็นตาราง
      if (state.goal && depth === 0 && !state.goalTold && round < maxRounds - 1) {
        state.goalTold = 1; messages.push({ role: 'user', content: `[Kyber Harness] The goal you set with reach_goal is still open and ${state.goal.left} ${state.goal.left === 1 ? 'round is' : 'rounds are'} left. Go on with the next idea, or call reach_goal with action stop when nothing useful is left to try, then tell the user the numbers.` });
        onEvent({ type: 'info', text: `ยังไม่ถึงเป้า เหลือ ${state.goal.left} รอบ: ให้ AI ทำต่อ` }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
      }
      // ย้ายภาษายังไม่ครบทุกส่วน: เตือนได้สองครั้ง
      if (state.moving && depth === 0 && (state.moveTold || 0) < 2 && round < maxRounds - 1) {
        state.moveTold = (state.moveTold || 0) + 1; messages.push({ role: 'user', content: `[Kyber Harness] Not moved yet: ${state.moving}. If the user asked for it, go on now: write the new code for it and run same_results compare. If it was not asked for or cannot be done, say so in the final summary.` });
        onEvent({ type: 'info', text: 'ยังย้ายไม่ครบทุกส่วน: ให้ AI ทำต่อ' }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
      }
      // ช่องโหว่ร้ายแรงที่งานนี้เพิ่งเพิ่ม (seccheck.js): บอกครั้งเดียวก่อนจบ รวมกับด่านตรวจงานถ้าถึงคิวพร้อมกัน
      const sec = holes && verifyGate && depth === 0 && !state.secTold && (state.changed.size || state.codeEditRound >= 0) && round < maxRounds - 1 ? await Promise.resolve(holes()).catch(() => []) || [] : []; if (sec.length) { state.secTold = 1; stats.holes = sec.length; onEvent({ type: 'info', text: `ตรวจช่องโหว่ในไฟล์ที่แก้: เจอ ${sec.length} จุด ให้ AI ดูก่อนจบ` }); }
      const secNote = sec.length ? `A security scan of the files you changed found:\n${sec.map(x => '- ' + x).join('\n')}\nRead each line and correct what is really wrong. The scan can be mistaken: leave a line that is right as it is, or that the user asked for, and say so in one line.` : '';
      const parts = state.doneRan || !schemas.has('check_done') || !(state.changed.size || state.codeEditRound >= 0) ? [] : manyPoints(state.asked); // คำขอหลายข้อ: ให้พิสูจน์ทีละข้อก่อนจบ (รวมกับด่านตรวจงาน เตือนครั้งเดียว)
      if (verifyGate && depth === 0 && !state.gated && (unverified || claim || parts.length) && round < maxRounds - 1) {
        state.gated = 1; stats.gated = (stats.gated || 0) + 1;
        const web = [...state.changed].some(p => WEB_RE.test(p)) && schemas.has('check_page'), how = (checks.length ? `The project's checks: ${checks.slice(0, 4).map(c => '`' + c + '`').join(', ')}.` : web ? '' : 'Find the project\'s test/build command (package.json scripts, Makefile, pytest, etc.); if there is none, run the code on a small real example (node/python) to see that it works.') + (web ? ' Open every page you changed with check_page and fix what it reports.' : '');
        const each = parts.length ? `The user asked for ${parts.length} things. Call check_done with one point for each (from = the user's exact words) and a proof it can check itself, finish what is missing, then give the final summary.` : '';
        if (!unverified && !claim) { messages.push({ role: 'user', content: '[Kyber Harness] ' + each + (secNote ? '\n' + secNote : '') }); onEvent({ type: 'info', text: `ตรวจให้ครบ ${parts.length} ข้อก่อนจบ` }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue; }
        messages.push({ role: 'user', content: `[Kyber Harness] ${claim && !unverified ? 'You said it passes, but you have not run any test or build in this task.' : 'You changed code but have not run any test or build since your last change.'} Before finishing, verify your work: ${how} Run the relevant check now with bash, fix real failures, then give the final summary. If there is genuinely nothing to run (no tests, no build step), say that plainly instead of claiming it passes.${each ? ' ' + each : ''}${secNote ? '\n' + secNote : ''}` });
        onEvent({ type: 'info', text: 'ตรวจงานก่อนจบ: ให้ AI รันเทสต์/บิลด์ก่อนสรุป' }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
      }
      if (secNote) { messages.push({ role: 'user', content: `[Kyber Harness] ${secNote} Run the related check again after a change, then give the final summary.` }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue; }
      // ผู้ตรวจงานภาพ (ครั้งเดียว): งานภาพ/สร้างสรรค์ที่มีภาพหน้าจอจาก check_page แล้ว → โมเดลที่ดูรูปเก่งชี้จุดที่ควรเพิ่ม/แก้ ให้ Agent ทำอีกรอบก่อนจบ
      if (visualReview && depth === 0 && !state.visualDone && state.lastShot && round < maxRounds - 2) {
        state.visualDone = true; onEvent({ type: 'info', text: 'ผู้ตรวจงานภาพกำลังดูหน้าจอ…' });
        const task = String(messages.find(m => m.role === 'user' && typeof m.content === 'string' && !m.content.startsWith('['))?.content || '');
        const notes = await Promise.resolve(visualReview({ task, image: state.lastShot })).catch(() => null);
        if (notes && !/^\s*LGTM/i.test(notes)) {
          stats.visualReviewed = 1;
          messages.push({ role: 'user', content: `[Kyber Harness · visual review] An art director looked at your latest screenshot and suggests:\n${String(notes).slice(0, 3000)}\n\nMake these improvements with focused edits (keep everything that already works), check the page again with check_page, then give the final summary.` });
          state.workAgain = round + 1; state.doneHint = false; onEvent({ type: 'info', text: 'ผู้ตรวจงานภาพแนะนำจุดที่ควรเพิ่ม: ให้ AI ปรับก่อนจบ' }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
        }
      }
      // ผู้ใช้เปิด "ตรวจงานก่อนส่ง" (agenttools.makeChecker): โมเดลอีกค่ายตรวจแทนผู้ตรวจรอบสองปกติ แม้เทสต์ผ่านแล้ว เจอจุดผิด = แก้แล้วตรวจซ้ำหนึ่งครั้ง
      if (review?.check && depth === 0 && (state.edits || state.changed.size) && (state.checks || 0) < 2 && state.edits !== state.checkedAt && round < maxRounds - 1) {
        const who = review.check, again = !!state.checks, id = 'chk' + ((state.checks || 0) + 1); onEvent({ type: 'check', id, st: 'run', app: who, ...(again && { again: 1 }) });
        const v = await Promise.resolve(review({ changed: [...state.changed], final: msg.content || '', before: state.found || '' })).catch(() => null), us = v?.usage; state.checks = (state.checks || 0) + 1; state.checkedAt = state.edits; stats.checked = state.checks;
        if (us) onEvent({ type: 'usage', agent: { id: 'check', name: who, role: 'checker' }, usage: us });
        onEvent(v === undefined ? { type: 'check', id, st: 'off', app: who } : { type: 'check', id, st: v ? 'ok' : 'bad', app: who, ...(again && { again: 1 }), ...(v && { n: v.n, r: v.ok ? 'OK' : v.faults.slice(0, 4000), ...(!again && v.rule && { rule: v.rule }) }), ...(us?.astra?.charge_thb > 0 && { b: us.astra.charge_thb }), ...(us?.astra?.week_pct > 0 && { pct: us.astra.week_pct }) });
        if (v && !v.ok && !again) {
          state.found = v.faults; messages.push({ role: 'user', content: `[Kyber Harness · check] ${fixFiles(who, v.faults)}` });
          state.workAgain = round + 1; state.doneHint = false; onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
        }
      }
      // ผู้ตรวจรอบสอง (ครั้งเดียว): โมเดลอีกตัวอ่านสิ่งที่แก้หาบั๊ก/จุดที่ไม่ตรงคำสั่ง → ให้ Agent แก้ก่อนจบ
      const small = state.verifyRound >= 0 && state.verifyRound >= state.codeEditRound && !openErrors(state) && !state.pageBad; // เทสต์/ตรวจหน้าเว็บผ่านหลังแก้ล่าสุดแล้ว: เชื่อผลตรวจ ข้ามผู้ตรวจ Opus (วัดจริง: แพงแต่ไม่เพิ่มคุณภาพ) · ผู้ตรวจใช้เมื่อไม่มีอะไรให้ตรวจ
      if (small && review && !review.check && depth === 0 && !state.reviewed && state.changed.size) { state.reviewed = true; stats.reviewSkipped = 1; }
      if (review && !review.check && depth === 0 && !state.reviewed && state.changed.size && round < maxRounds - 1) {
        state.reviewed = true; onEvent({ type: 'info', text: 'ผู้ตรวจรอบสองกำลังอ่านสิ่งที่แก้…' });
        const notes = await Promise.resolve(review({ changed: [...state.changed], final: msg.content || '', messages })).catch(() => null);
        if (notes && !/^\s*(LGTM|ไม่พบปัญหา)/i.test(notes)) {
          stats.reviewed = (stats.reviewed || 0) + 1;
          messages.push({ role: 'user', content: `[Kyber Harness · review] A second reviewer read your changes and flagged:\n${String(notes).slice(0, 4000)}\n\nCheck each point against the actual files. Fix the real problems (and re-run the checks); if a point is wrong, say why in one line. Then give the final summary.` });
          state.workAgain = round + 1; state.doneHint = false; onEvent({ type: 'info', text: 'ผู้ตรวจรอบสองพบจุดที่ควรแก้: ให้ AI แก้ก่อนจบ' }); onCheckpoint?.({ round, messages, state: snapshot(state) }); continue;
        }
      }
      onCheckpoint?.({ round, messages, state: snapshot(state) }); return finish();
    }
    const images = [];
    // เรียกเครื่องมือจริงหนึ่งครั้ง (ใช้ทั้งการเรียกตรงและขั้นใน script)
    const gate = async (name, args, tc) => {
      if (depth > 0 && name === 'task') return 'Error: a helper agent cannot start another helper (no nested task). Do the research yourself.';
      if (state.planNeeded && !state.planApproved && (EDIT_TOOLS.has(name) || (name === 'bash' && !ENV_CMD_RE.test(String(args.command || ''))))) return 'Error: big task: explore with read-only tools first, then call propose_plan and wait for the user\'s approval before changing files or running commands.';
      if (name === 'check_done') { state.doneRan = true; args = { ...args, asked: state.asked || args.asked }; }
      if (depth === 0) W.hear(messages); const h = W.before(name, args); if (h?.stop) { onEvent({ type: 'info', text: `กันไว้: ไม่ส่งข้อมูลไปที่ ${h.to} เพราะที่อยู่นี้มาจากข้อความของคนนอก` }); return h.stop; }
      if (h && !(h.soft && !doubt)) { if (!doubt || !await Promise.resolve(doubt(h, name, args)).catch(() => false)) { onEvent({ type: 'info', text: h.why === 'run' ? `ยังไม่รันสคริปต์จาก ${h.to}` : h.why === 'to' ? `กันไว้: ปลายทาง ${h.to} มาจากข้อความของคนนอก` : `กันไว้: ${h.from} มีข้อความที่สั่ง AI` }); return 'Error: ' + h.say; } W.allow(h); }
      try { return await callTool(name, args, tc); } catch (e) { return 'Error: ' + e.message; }
    };
    const run1 = async tc => {
      if (signal?.aborted) throw new Error('หยุดแล้ว');
      const name = tc.function?.name || '', raw = tc.function?.arguments || '';
      let args = {}, parseErr = null;
      try { args = raw.trim() ? JSON.parse(raw) : {}; } catch (e) { parseErr = e.message; }
      const step = onStep(tc) ?? null;
      onEvent({ type: 'tool', id: tc.id, name, args, step });
      stats.toolCalls++; stats.perTool[name] = stats.perTool[name] || { calls: 0, errors: 0 }; stats.perTool[name].calls++;
      // argument ผิดรูป/ขาด: ตอบโมเดลทันทีพร้อมพารามิเตอร์ที่ถูกต้อง (ไม่ส่ง {} เข้าไปพังในเครื่องมือ)
      const invalid = parseErr ? `arguments are not valid JSON (${parseErr})` : schemas.has(name) ? validateArgs(schemas.get(name), args) : null;
      let out;
      if (invalid) out = `Error: invalid arguments for ${name}: ${invalid}. Expected parameters: ${describeParams(schemas.get(name))}. Call it again with corrected arguments.`;
      else if (name === 'propose_plan') {
        if (!state.planNeeded || state.planApproved) out = 'Plan noted. Carry on.';
        else { const ans = String(await Promise.resolve(callTool('ask_user', { question: 'แผนงาน (อนุมัติก่อนเริ่มแก้)\n\n' + String(args.plan || '').slice(0, 6000), options: ['อนุมัติแผน', 'ให้แก้แผน'] }, tc)).catch(e => 'Error: ' + e.message));
          if (/^Error/.test(ans) || /อนุมัติแผน|approve|^\s*(ok|yes|ได้|ตกลง)/i.test(ans)) { state.planApproved = true; out = 'The user approved the plan. Carry it out now, step by step, and verify.'; }
          else out = `The user wants changes to the plan: ${ans.slice(0, 2000)}\nRevise the plan and call propose_plan again.`; }
      }
      else if (name === 'script' && schemas.has('script')) { // หลายขั้นในคำขอเดียว: แต่ละขั้นผ่านด่านเดียวกับการเรียกตรง และนับเข้าสถานะงาน (ไฟล์ที่แก้ ผลเทสต์) เหมือนกัน
        let shown = 0; const r = await runScript(args.code, { signal, isRead: n => kindOf(n) === 'read', onStep: s => { stats.scriptSteps = (stats.scriptSteps || 0) + 1; if (shown++ < 60) onEvent({ type: 'sub', title: String(args.title || 'script').slice(0, 60), name: s.name, args: { ...s.args, content: undefined, raw: undefined } }); },
          call: async (n, a) => { if (!schemas.has(n)) return `Error: unknown tool ${n}`; const bad = validateArgs(schemas.get(n), a), o = bad ? `Error: invalid arguments for ${n}: ${bad}. Expected parameters: ${describeParams(schemas.get(n))}` : await gate(n, a, tc); const t = typeof o === 'string' ? o : String(o?.text ?? ''); track(state, n, a, maskSecrets(t), !t.startsWith('Error')); W.after(n, a, t); return o; } });
        out = { text: r.text, images: r.images }; stats.scripts = (stats.scripts || 0) + 1;
      }
      else { delete args.raw; out = await gate(name, args, tc); } // raw = แบบล้วนสำหรับ script เท่านั้น
      if (out && typeof out === 'object') { images.push(...(out.images || [])); out = out.text ?? ''; } // MCP / ภาพหน้าเว็บ ที่ส่งรูปมา
      out = maskSecrets(out);
      const ok = !out.startsWith('Error');
      if (!ok) { stats.toolErrors++; stats.perTool[name].errors++; }
      if (ok && name === 'read_file' && !args.full && args.offset == null && args.limit == null) { const t = again(messages, args.path, out); if (t) { stats.rereads = (stats.rereads || 0) + 1; stats.rereadSaved = (stats.rereadSaved || 0) + out.length - t.length; out = t; } }
      const n0 = W.G.seen.length; out = W.after(name, args, out); for (const x of W.G.seen.slice(n0)) if (x.level > 1) onEvent({ type: 'info', text: `กันข้อความที่สั่ง AI จาก ${x.from.replace(/^the (?:app|file) /, '')}` });
      // ผลยาว: เก็บเต็มลงไฟล์ ส่งแค่หัว/ท้าย (ประหยัด context และให้โมเดลเจาะอ่านเฉพาะบรรทัดที่ต้องการ)
      if (out.length > SPILL_AT && spill && !NO_SPILL.has(name)) {
        const p = await Promise.resolve(spill(out, { name, id: tc.id })).catch(() => null);
        const lv = isLog(cmdOf(name, args)), log = p && lv ? squeezeOut(out, lv, { more: `Everything is in ${p}: read parts of it with read_file (offset/limit) or grep.` }) : out; // ผลเทสและ build: error กลาง log ต้องไม่ถูกตัด
        if (p && log.length < out.length) out = log;
        else if (p) out = `${out.slice(0, 6000)}\n\n…(ตัดกลาง: ผลเต็ม ${out.length.toLocaleString()} ตัวอักษร ${out.split('\n').length.toLocaleString()} บรรทัด เก็บไว้ที่ ${p} · อ่านเฉพาะส่วนด้วย read_file (offset/limit) หรือ grep)…\n\n${out.slice(-3000)}`;
      }
      if (out.length > TOOL_OUT_MAX) out = out.slice(0, TOOL_OUT_MAX / 2) + '\n…(ตัดกลาง เหลือ ' + TOOL_OUT_MAX + ' ตัวอักษร)…\n' + out.slice(-TOOL_OUT_MAX / 2);
      const seen = track(state, name, args, out, ok), note = recall && depth === 0 && schemas.has('recipes') ? await recipeNote(state, { ...seen, failed: seen.failed || name === 'bash' && BROKE.test(out) }, out, recall) : '';
      onEvent({ type: 'tool_result', id: tc.id, name, ok, preview: out.slice(0, 3000) });
      return { role: 'tool', tool_call_id: tc.id, content: (out || '(ไม่มีผลลัพธ์)') + note, _sig: name + '|' + raw, _err: ok ? null : name + '|' + out.slice(0, 200) };
    };
    // อ่าน/ค้นที่ติดกันรันพร้อมกัน · แก้ไฟล์/รันคำสั่ง/ถามผู้ใช้ รันทีละอันตามลำดับ · ผลเรียงตาม tool_calls เดิมเสมอ
    const results = new Array(msg.tool_calls.length); let batch = [];
    const flush = async () => { await Promise.all(batch.map(async ([i, tc]) => { results[i] = await run1(tc); })); batch = []; };
    const seenCall = new Map(); // โมเดลบางตัว (เช่น DeepSeek) ส่งคำสั่งเดิมซ้ำในคำตอบเดียว: รันครั้งเดียว (เครื่องมือมีสถานะ เช่น browser คลิกซ้ำ = กดสองที)
    for (let i = 0; i < msg.tool_calls.length; i++) {
      const tc = msg.tool_calls[i], sig = (tc.function?.name || '') + '|' + (tc.function?.arguments || '');
      if (seenCall.has(sig)) { results[i] = { role: 'tool', tool_call_id: tc.id, content: 'Duplicate of an identical call earlier in this reply: not run again (its result is above).', _sig: sig, _err: null }; stats.dupCalls = (stats.dupCalls || 0) + 1; continue; }
      seenCall.set(sig, i);
      if (kindOf(tc.function?.name) === 'read') batch.push([i, tc]); else { await flush(); results[i] = await run1(tc); }
    }
    await flush();
    // ตัวตรวจวนซ้ำ: เรียกเครื่องมือเดิม argument เดิม หรือได้ error เดิม ติดกัน STUCK_N ครั้ง → เตือนให้เปลี่ยนวิธี (ครั้งเดียวต่อรูปแบบ)
    for (const m of results) { recentSig.push(m._sig); if (m._err) recentErr.push(m._err); else recentErr.length = 0; }
    const sameTail = (a, k) => a.length >= STUCK_N && a.slice(-STUCK_N).every(x => x === a[a.length - 1]) ? a[a.length - 1] : null;
    const loop = sameTail(recentSig, STUCK_N), errLoop = sameTail(recentErr, STUCK_N);
    let hint = '';
    if (loop && !hinted.has('s:' + loop)) { hinted.add('s:' + loop); hint = `You have called ${loop.split('|')[0]} with the same arguments ${STUCK_N} times in a row and keep getting the same result. Stop repeating it: read the result above, then change your approach (different arguments, another tool, or ask the user).`; }
    else if (errLoop && !hinted.has('e:' + errLoop)) { hinted.add('e:' + errLoop); hint = `The same error has happened ${STUCK_N} times in a row (${errLoop.split('|')[0]}). Do not retry the same thing: find the root cause (read the file/output again, check paths and exact text) or try a different method.`; }
    // ยกระดับเมื่อเทสต์/ตรวจไม่ผ่านซ้ำ: รันตรวจแล้วล้ม 2 รอบติด (ไม่ใช่แค่วนเครื่องมือเดิม) → ถามที่ปรึกษาโมเดลแรงครั้งละรอบ แล้วโมเดลหลักทำต่อ · สูงสุด 3 ครั้งต่องาน
    const vRan = results.map((m, i) => ({ m, tc: msg.tool_calls[i] })).filter(({ tc }) => tc?.function?.name === 'bash' && VERIFY_RE.test((() => { try { return JSON.parse(tc.function.arguments || '{}').command || ''; } catch { return ''; } })()));
    if (vRan.length) { if (vRan.some(({ m }) => m._err)) state.vfail = (state.vfail || 0) + 1; else state.vfail = 0; }
    if (!hint && state.vfail >= 2 && advisor?.unstuck && depth === 0 && (stats.escalated || 0) < 3) {
      state.vfail = 0; stats.escalated = (stats.escalated || 0) + 1; onEvent({ type: 'info', text: 'ตรวจไม่ผ่าน 2 รอบติด: ถามที่ปรึกษา…' });
      const adv = await Promise.resolve(advisor.unstuck([...messages, ...results.map(({ _sig, _err, ...m }) => m)])).catch(() => null);
      if (adv) { results.at(-1).content += `\n\n[Kyber Harness] Your checks failed twice in a row. A senior engineer (${advisor.model}) looked at the log:\n${adv.slice(0, 2000)}`; onEvent({ type: 'info', text: 'ที่ปรึกษาแนะนำทางแก้แล้ว' }); }
    }
    if (hint) {
      stats.stuck++; let adv = null;
      if (advisor?.unstuck && depth === 0) { onEvent({ type: 'info', text: 'ติดวนซ้ำ: ถามที่ปรึกษา…' }); adv = await Promise.resolve(advisor.unstuck([...messages, ...results.map(({ _sig, _err, ...m }) => m)])).catch(() => null); }
      results.at(-1).content += `\n\n[Kyber Harness] ${hint}${adv ? `\n\n[advisor ${advisor.model}] ${adv.slice(0, 2000)}` : ''}`; onEvent({ type: 'info', text: adv ? 'ที่ปรึกษาแนะนำทางแก้แล้ว' : 'ตรวจพบการวนซ้ำ: เตือนโมเดลให้เปลี่ยนวิธี' });
    }
    messages.push(...results.map(({ _sig, _err, ...m }) => m));
    for (const [i, m] of results.entries()) if (msg.tool_calls[i]?.function?.name === 'check_page' && images.length) state.lastShot = images[images.length - 1]; // ภาพหน้าเว็บล่าสุด (ให้ผู้ตรวจงานภาพดู)
    if (images.length && !seeImages) { messages.push({ role: 'user', content: `[Kyber Harness] เครื่องมือส่งรูปมา ${images.length} รูป แต่โมเดลนี้อ่านรูปไม่ได้ จึงไม่ได้แนบ (ใช้ผลที่เป็นข้อความแทน)` }); images.length = 0; } // เดิมแนบไป → เซิร์ฟเวอร์ตอบ 400 งานพัง
    if (images.length && seeImages) capImages(messages, Math.min(4, images.length)); // ผู้ให้บริการบางรายรับรูปรวมทั้งบทสนทนาไม่เกิน 8 รูป: ลบรูปเก่าสุดก่อน (ภาพล่าสุดสำคัญที่สุด)
    if (images.length) messages.push({ role: 'user', content: [{ type: 'text', text: SHOT }, ...images.slice(0, 4).map(url => ({ type: 'image_url', image_url: { url } }))] }); // tool message ส่งรูปไม่ได้ จึงแนบเป็นข้อความถัดไป
    onCheckpoint?.({ round, messages, state: snapshot(state) }); // บันทึกทุกรอบ: แอป/เครื่องเสมือนรีสตาร์ตแล้วทำต่อได้
  }
  stats.capped = 'rounds'; if (!segment) stop(`ทำงานครบ ${maxRounds} รอบแล้ว`);
  return finish();
}
// ส่งความคิดกลับ (แบบ DeepSeek Harness): ความคิดของรอบที่เรียกเครื่องมือหลังคำสั่งจริงล่าสุดของผู้ใช้ส่งไปด้วย โมเดลคิดต่อจากเดิมได้ ไม่ต้องคิดใหม่ทุกรอบ
// ของคำสั่งก่อนหน้าตัดออก (DeepSeek แนะนำ · ประหยัด token) · ข้อความ [Kyber Harness] ที่ระบบแทรกนับเป็นคำสั่งเดิม
// คำสั่งเครื่องมือที่หลุดมาเป็นข้อความ: <tool_calls>[{"name":..,"arguments":{..}}]</tool_calls> (หรือไม่มีแท็กปิด) → คำสั่งจริง (เฉพาะชื่อที่มีในชุดเครื่องมือ)
function textToolCalls(content, tools) {
  const s = String(content || ''), m = s.match(/<tool_calls>\s*(\[[\s\S]*\])\s*(?:<\/tool_calls>|$)/); if (!m) return null;
  let arr; try { arr = JSON.parse(m[1]); } catch { return null; }
  const names = new Set(tools.map(t => t.function?.name)), calls = (Array.isArray(arr) ? arr : []).filter(c => c && names.has(c.name)).slice(0, 20).map((c, i) => ({ id: 'txt' + Date.now().toString(36) + i, type: 'function', function: { name: c.name, arguments: typeof c.arguments === 'string' ? c.arguments : JSON.stringify(c.arguments ?? c.input ?? {}) } }));
  return calls.length ? { calls, rest: s.replace(m[0], '').trim() } : null;
}
const RC_MAX = 12000;
const MAX_IMGS = 6; // รูปรวมในบทสนทนาที่ส่งต่อคำขอ (บางผู้ให้บริการรับได้ 8 · เผื่อรูปที่ผู้ใช้แนบ)
const SHOT = 'ภาพจากเครื่องมือด้านบน', picsOf = m => Array.isArray(m?.content) ? m.content.filter(p => p?.type === 'image_url') : [], textOf = m => typeof m?.content === 'string' ? m.content : (m?.content || []).map(p => p?.text || '').join('\n').trim();
// เกินเพดาน = ลบภาพจากเครื่องมือทีเดียวหลายรูป (ลบทีละรูปทำให้แคชของทุกอย่างหลังรูปนั้นหลุดทุกครั้งที่ถ่ายใหม่) · รูปที่ผู้ใช้แนบเป็นแบบให้ทำตาม ลบทีหลังสุดและเท่าที่จำเป็น
function capImages(messages, incoming = 0, max = MAX_IMGS) {
  const over = messages.reduce((n, m) => n + picsOf(m).length, 0) + incoming - max; if (over <= 0) return 0; let gone = 0;
  for (const own of [false, true]) for (const m of messages) { const goal = own ? over : over + Math.floor(max / 2); if (gone >= goal) break;
    if (m.role === 'system' || !picsOf(m).length || own === textOf(m).startsWith(SHOT)) continue;
    m.content = m.content.filter(p => p?.type !== 'image_url' || gone >= goal || !++gone);
    if (!picsOf(m).length) m.content = (textOf(m).replace(/\n/g, ' ') + ' (รูปเก่าถูกลบเพื่อให้อยู่ในจำนวนรูปที่ส่งได้)').trim(); }
  unsign(messages); return gone;
}
// ความคิดของ Claude มีลายเซ็นที่ผูกกับข้อความทั้งหมดก่อนหน้า: แก้ของเก่าแล้วต้องเอาความคิดนั้นออก ไม่งั้นต้นทางไม่รับ ต้องส่งใหม่ทุกรอบ
const unsign = messages => { for (const m of messages) if (m.reasoning_signature) { delete m.reasoning_content; delete m.reasoning_signature; } };
function replayView(messages) {
  let last = -1; messages.forEach((m, i) => { if (m.role === 'user' && typeof m.content === 'string' && !m.content.startsWith('[')) last = i; });
  if (!messages.some((m, i) => i < last && m.reasoning_content)) return messages;
  return messages.map((m, i) => i < last && m.reasoning_content ? (({ reasoning_content, reasoning_signature, ...rest }) => rest)(m) : m);
}
// ลดขนาดบริบทโดยไม่เรียกโมเดล: ของเก่าที่โมเดลไม่ต้องเห็นซ้ำทุกรอบ
// 1) เนื้อหาไฟล์ใน write_file/edit_file ที่เขียนไปแล้ว (ไฟล์อยู่บนดิสก์ อ่านใหม่ได้) 2) ผลเครื่องมือยาว ๆ ของรอบเก่า 3) ภาพหน้าเว็บเก่า (เหลือภาพล่าสุด)
// ทำครั้งเดียวเมื่อถึงจุดย่อ: แก้ของเก่าทุกครั้งแคชหลังจุดที่แก้หลุดหมด ตัดทีละนิดทุกไม่กี่รอบ (แบบเดิม) จึงแพงกว่าปล่อยไว้
const SLIM_KEEP = 4, SLIM_OUT = 1500, SLIM_ARG = 400, BIG_ARGS = ['content', 'new_string', 'old_string', 'edits', 'patch', 'input'], CODE_ARGS = ['code', 'script', 'source', 'command', 'luau', 'lua', 'python', 'query']; // CODE_ARGS: โค้ดที่ส่งไปรันแล้ว (เช่น MCP Roblox run_code, bash)
function slim(messages, editing = null) { // editing = ไฟล์ที่งานนี้แก้อยู่: ผลอ่านไฟล์เหล่านี้ไม่ตัด (โมเดลต้องเห็นข้อความจริงเพื่อแก้ต่อ ไม่งั้นต้องอ่านซ้ำทุกไม่กี่รอบ)
  const readOf = new Map(); for (const m of messages) if (m.role === 'assistant' && m.tool_calls) for (const tc of m.tool_calls) if (tc.function?.name === 'read_file') { try { readOf.set(tc.id, String(JSON.parse(tc.function.arguments || '{}').path || '')); } catch { /* */ } }
  const latestRead = new Map(); messages.forEach((m, i) => { if (m.role === 'tool' && readOf.has(m.tool_call_id)) latestRead.set(readOf.get(m.tool_call_id), i); }); // เก็บเฉพาะครั้งล่าสุดที่อ่านแต่ละไฟล์
  const asst = messages.map((m, i) => m.role === 'assistant' ? i : -1).filter(i => i >= 0);
  const cut = asst.length > SLIM_KEEP ? asst[asst.length - SLIM_KEEP] : -1; let n = 0, lastImg = -1; // เก็บเต็ม SLIM_KEEP รอบล่าสุด
  for (let i = messages.length - 1; i >= 0; i--) if (Array.isArray(messages[i].content) && messages[i].content.some(p => p.type === 'image_url')) { lastImg = i; break; }
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (i !== lastImg && picsOf(m).length && textOf(m).startsWith(SHOT)) { m.content = '(ภาพหน้าเว็บรอบก่อน: ลบออกเพื่อประหยัด context · ภาพล่าสุดยังอยู่)'; n++; continue; } // รูปที่ผู้ใช้แนบเก็บไว้
    if (cut < 0 || i >= cut) continue;
    if (m.role === 'assistant' && m.tool_calls) for (const tc of m.tool_calls) {
      const raw = tc.function?.arguments || ''; if (raw.length <= SLIM_ARG * 2) continue;
      let a; try { a = JSON.parse(raw); } catch { continue; }
      let hit = false;
      for (const k of BIG_ARGS) if (a[k] != null) { const v = typeof a[k] === 'string' ? a[k] : JSON.stringify(a[k]); if (v.length > SLIM_ARG) { a[k] = `«${v.length.toLocaleString()} chars, already applied to the file; read_file to see the current text»`; hit = true; } }
      for (const k of CODE_ARGS) if (typeof a[k] === 'string' && a[k].length > SLIM_ARG * 2) { a[k] = a[k].slice(0, SLIM_ARG) + `\n…«${(a[k].length - SLIM_ARG).toLocaleString()} more chars, already run»`; hit = true; }
      if (hit) { tc.function.arguments = JSON.stringify(a); n++; }
    }
    if (m.role === 'tool' && editing?.size && readOf.has(m.tool_call_id) && editing.has(readOf.get(m.tool_call_id)) && latestRead.get(readOf.get(m.tool_call_id)) === i) continue;
    if (m.role === 'tool' && typeof m.content === 'string' && m.content.length > SLIM_OUT && !m.content.startsWith('[old]')) { m.content = `[old] ${m.content.slice(0, 900)}\n…(older output trimmed; re-run or read_file if you need it again)…\n${m.content.slice(-400)}`; n++; }
  }
  return n;
}
const openErrors = s => [...s.errors.keys()].some(k => /^(bash|run_tests|try_api|race_check|check_done|setup_project|webhook_box|same_results|check_page|write_file|edit_file|multi_edit|roblox):/.test(k)); // error ที่แปลว่างานยังไม่เสร็จ (อ่าน/ค้นพลาดไม่นับ)
const snapshot = s => ({ todos: s.todos, changed: [...s.changed], errors: [...s.errors.values()], verified: s.verifyRound >= s.codeEditRound });
// เก็บสถานะงานจากผลเครื่องมือ: todo ล่าสุด · ไฟล์ที่แก้สำเร็จ · error ที่ยังไม่หาย (หายเมื่อเครื่องมือเดียวกันกับไฟล์/คำสั่งเดียวกันสำเร็จ)
function track(state, name, args, out, ok) {
  if (name === 'todo_write' && ok && Array.isArray(args.todos)) state.todos = args.todos.slice(0, 30).map(t => ({ content: String(t.content || '').slice(0, 200), status: t.status }));
  const target = String(args.path || args.command || args.url || (name === 'same_results' ? args.part : '') || '').slice(0, 200), k = name + ':' + target;
  if (EDIT_TOOLS.has(name) && ok) state.editChars = (state.editChars || 0) + String(args.content ?? args.new_string ?? args.input ?? JSON.stringify(args.edits ?? '')).length;
  if (ok && (EDIT_TOOLS.has(name) || ['apply_patch', 'change_all', 'script', 'bash', 'make_document'].includes(name))) state.edits = (state.edits || 0) + 1; // มีอะไรให้ตรวจซ้ำไหม
  if (EDIT_TOOLS.has(name) && ok && args.path) { state.changed.add(String(args.path)); if (CODE_RE.test(String(args.path))) state.codeEditRound = state.round; }
  if (name === 'change_all' && ok) state.codeEditRound = state.round;
  if (name === 'try_ways' && /^Way \d+ \(.*\) is now in the project/.test(out)) state.codeEditRound = state.verifyRound = state.round; if (name === 'upgrade_packages' && ok && /\bupgraded\b.*each checked with|is now in the project/.test(out)) { state.codeEditRound = state.round; if (!args.keep_broken) state.verifyRound = state.round; } if (name === 'remove_unused' && /^REMOVED: /.test(out)) state.codeEditRound = state.verifyRound = state.round; // ทางที่ผ่านถูกใส่ลงโปรเจกต์แล้ว และคำสั่งตรวจผ่าน
  if (name === 'reach_goal') { // จบหนึ่งรอบ = วัดแล้ว ของในโปรเจกต์คือรอบที่ดีที่สุดซึ่งผ่านการตรวจ
    if (/^(?:BETTER|REACHED|BROKEN|NOT BETTER|STOPPED|Round \d+ could)/.test(out)) state.codeEditRound = state.verifyRound = state.round; else if (args.action === 'use' && ok) state.codeEditRound = state.round;
    if (/^(?:REACHED|STOPPED|ALREADY THERE)/.test(out) || /^STOP: the /m.test(out)) state.goal = null; else { const l = /^(?:STARTED|GOES ON|BETTER|NOT BETTER|BROKEN|NOT COUNTED|Round \d+ could)/.test(out) && /(\d+) (?:more )?rounds?(?: at most| left| for)/.exec(out); if (l) state.goal = { left: +l[1] }; }
  }
  if (name === 'same_results' && /^SAME/.test(out)) { state.verifyRound = state.round; if (!args.part) for (const key of [...state.errors.keys()]) if (key.startsWith('same_results:')) state.errors.delete(key); }
  if (name === 'same_results' && /^(?:RECORDED|SAME|DIFFERENT)/.test(out)) { const l = /^RECORDED (.+?): \d/.exec(out) || /^(?:Recorded, new program not compared yet|Files of the old program without a recording): (.+?)\.(?:\s|$)/m.exec(out); state.moving = l ? l[1].slice(0, 300) : null; state.workAgain = state.round; state.doneHint = false; } // ยังมีส่วนที่ไม่ได้ย้าย: ผ่านส่วนเดียวไม่ใช่งานเสร็จ
  if (name === 'apply_patch' && ok) for (const m of String(args.input || '').matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)) { state.changed.add(m[1].trim()); if (CODE_RE.test(m[1].trim())) state.codeEditRound = state.round; } // patch หลายไฟล์
  const webPaths = name === 'apply_patch' ? [...String(args.input || '').matchAll(/^\*\*\* (?:Add|Update) File: (.+)$/gm)].map(m => m[1].trim()) : EDIT_TOOLS.has(name) && args.path ? [String(args.path)] : [];
  if (ok && state.pageTool && webPaths.some(p => /\.(html?|css|scss)$/i.test(p))) state.needPage = true; // งานหน้าเว็บ: ตรวจผ่านต้องเปิดหน้าจริง (สคริปต์ที่แค่แก้ไฟล์ไม่นับ)
  if (name === 'check_page') state.pageRound = state.round;
  if ((name === 'bash' && VERIFY_RE.test(String(args.command || ''))) || name === 'check_page' || ((name === 'run_tests' || name === 'try_api' || name === 'race_check' || (name === 'test_gaps' && args.action === 'break') || (name === 'setup_project' && /^IT RUNS/.test(out)) || (name === 'webhook_box' && /: answer 2\d\d, /.test(out)) || (name === 'check_done' && (args.points || []).some?.(p => p?.run))) && ok)) state.verifyRound = state.needPage && name !== 'check_page' ? state.verifyRound : state.round;
  if (name === 'roblox' && ok) { // Roblox Studio: แก้ = write/edit/create/set/delete/run · ตรวจ = play (ใช้ระบบเตือนให้จบเหมือนงานโค้ดปกติ)
    if (['write', 'edit', 'create', 'set', 'delete', 'run'].includes(args.op)) state.codeEditRound = state.round;
    if (args.op === 'play') { state.verifyRound = state.round; state.pageBad = /\[error\]/.test(out); }
  } // check_page = เปิดหน้าเว็บจริงตรวจ
  if (name === 'check_page') { state.pageBad = !ok || /พบ error|ดูเหมือนว่าง|พบปัญหาการจัดวาง/.test(out); } // รันตรวจแล้ว (ผ่านหรือไม่ผ่านก็นับ: โมเดลเห็นผลจริงแล้ว)
  const envOnly = name === 'bash' && (ENV_CMD_RE.test(String(args.command || '')) || ENV_ERR_RE.test(out)); // หาโปรแกรม/เครื่องไม่พร้อม ≠ งานพัง: ไม่ใช้ตีกลับตอนจบ (เดิมทำให้ AI ไปนั่งแก้เครื่องแทนงาน)
  const answer1 = name === 'bash' && /^exit 1\b/.test(out) && saysNo(args.command);
  const failed = !ok || (name === 'bash' && !envOnly && !answer1 && /^exit [1-9]\d*/.test(out)) || (name === 'run_tests' && /^(?:\d+ new failures?:|It stopped with an error:)/m.test(out)) || (name === 'try_api' && /^\d+\. WRONG:/m.test(out)) || (name === 'race_check' && /^PROBLEM in/.test(out)) || (name === 'check_done' && /^NOT DONE \d/m.test(out)) || (name === 'test_gaps' && /^The tests must pass before/.test(out)) || (name === 'setup_project' && /^(?:NOT RUNNING YET|STOP:)/.test(out)) || (name === 'webhook_box' && /was sent again to [^\n]*: (?:no answer|answer [45]\d\d)/.test(out)) || (name === 'same_results' && /^DIFFERENT/m.test(out)); // คำสั่งที่ exit ไม่ใช่ 0 (เทสต์/บิลด์พัง) = error ที่ยังค้าง
  const t = (state.tries ||= new Map()).get(k), res = { failed: failed && !ANSWERS.has(name), healed: !failed && t && state.edits > t.edits ? t.n : 0 }; if (failed) state.tries.set(k, { n: (t?.n || 0) + 1, edits: t ? t.edits : state.edits || 0 }); else state.tries.delete(k);
  if (failed) state.errors.set(k, `${name} ${target}: ${out.slice(0, 300)}`); else state.errors.delete(k);
  if (!failed && name === 'bash' && VERIFY_RE.test(String(args.command || ''))) for (const key of [...state.errors.keys()]) if (key.startsWith('bash:') && VERIFY_RE.test(key.slice(5))) state.errors.delete(key); // รันตรวจใหม่ผ่าน (เช่น npm test หลัง npm test -- --foo พัง): error เก่าของคำสั่งตรวจไม่ค้างตีกลับ
  if (!failed && name === 'bash' && state.codeEditRound < 0 && !state.changed.size) for (const key of [...state.errors.keys()]) if (key.startsWith('bash:')) state.errors.delete(key); // ยังไม่ได้แก้ไฟล์ = กำลังสำรวจ: คำสั่งก่อนหน้าที่เขียนผิดแล้วลองใหม่ได้ ไม่ใช่งานที่พัง
  if (state.errors.size > 8) state.errors.delete(state.errors.keys().next().value);
  return res;
}
const ANSWERS = new Set([...READ_TOOLS, 'ask_user', 'recipes', 'project_notes', 'reach_goal', 'try_ways', 'edit_file', 'multi_edit', 'apply_patch']); // ล้มเพราะหาไม่เจอหรือใส่ค่าผิด ไม่ใช่อาการของโค้ด
/** คลังวิธีแก้: ตรวจแล้วล้ม = ดูว่าเคยแก้แบบนี้ไหม (ไม่เกิน 3 ครั้งต่องาน เฉพาะที่เข้ากันชัด) · ล้มหลายรอบแล้วผ่าน = ชวนเก็บไว้ (ครั้งเดียว) · ต่อท้ายผลเครื่องมือ จึงไม่กระทบแคช */
// คำสั่งที่ต่อท้ายด้วย | head หรือ ; echo ออกมาเป็น 0 ทั้งที่ข้างในพัง: ดูจากบรรทัดพังแทน (ใช้กับการค้นสูตรเท่านั้น ไม่นับเป็นงานค้าง)
const BROKE = /^(?:Uncaught )?(?:[\w.]*(?:Error|Exception)(?: \[[^\]\n]+\])?: \S|Traceback \(most recent call last\)|npm (?:ERR!|error) |panic: |fatal: |error(?:\[\w+\])?: |not ok \d|FAIL(?:ED)?\b|PHP (?:Fatal|Parse) error)/m;
async function recipeNote(state, seen, out, recall) {
  if (seen.failed && (state.recalls || 0) < 3) { state.recalls = (state.recalls || 0) + 1; const r = await Promise.race([Promise.resolve(recall(out)).catch(() => 'NONE'), new Promise(ok => setTimeout(ok, 6000, '').unref?.())]); if (r === 'NONE') state.recalls = 3; else if (r) return `\n\n[Kyber Harness] ${r}`; }
  if (seen.healed >= 2 && !state.saveTold) { state.saveTold = 1; return `\n\n[Kyber Harness] This failed ${seen.healed} times and passes now. If the cause was not plain and can come up again in other work, keep the way with recipes (action save, run = the command that passes now). If it was a slip of your own, go on without it.`; }
  return '';
}

// usage ของทุกผู้ให้บริการเป็นรูปเดียว · ไม่มีข้อความ (เหตุการณ์ถูกเก็บและดึงซ้ำ ต้องเล็ก) · astra (ลิมิต/เงินที่หักจริง) ส่งต่อตามเดิม
const usageOf = (u = {}) => ({ prompt_tokens: u.prompt_tokens || 0, completion_tokens: u.completion_tokens || 0, cached_tokens: u.prompt_tokens_details?.cached_tokens ?? u.cache_read_input_tokens ?? u.prompt_cache_hit_tokens ?? 0, ...(u.astra ? { astra: u.astra } : {}) });

// อ่านไฟล์เดิมซ้ำ: ถ้าเนื้อหาเต็มที่เคยส่งยังอยู่ในบทสนทนา (ไม่ถูกย่อหรือตัด) ส่งเฉพาะบรรทัดที่เปลี่ยน · ถามซ้ำอีกทั้งที่ไม่เปลี่ยน = ให้ทั้งไฟล์
const LINE_NO = /^ *\d+\t/, plainOf = t => { const l = String(t).split('\n'); return l.length > 1 && l.every(x => LINE_NO.test(x)) ? l.map(x => x.replace(LINE_NO, '')).join('\n') : null; };
function again(messages, p, out) {
  const now = plainOf(out); if (now === null) return ''; const norm = x => String(x || '').replace(/^\.[\\/]/, ''), ids = new Set(); for (const m of messages) for (const c of m.role === 'assistant' && m.tool_calls || []) if (c.function?.name === 'read_file') { let a; try { a = JSON.parse(c.function.arguments || '{}'); } catch { continue; } if (norm(a.path) === norm(p) && a.offset == null && a.limit == null) ids.add(c.id); }
  let told = false; for (let i = messages.length - 1; i >= 0; i--) { const m = messages[i]; if (m.role !== 'tool' || !ids.has(m.tool_call_id) || typeof m.content !== 'string') continue; if (/ has not changed since you read it /.test(m.content.slice(0, 400))) { told = true; continue; } const was = plainOf(m.content); if (was === null) continue; return told && was === now ? '' : reread(norm(p), was, now); } return '';
}

// ย่อบทสนทนา: ให้โมเดลสรุปงานส่วนเก่า แล้วเก็บ system + คำสั่งแรกและสามคำสั่งล่าสุดของผู้ใช้ (คำต่อคำ พร้อมรูปที่แนบ) + สรุป + สถานะงานที่บังคับคง (todo / ไฟล์ที่แก้ / error ค้าง) + รอบล่าสุดเต็มข้อความ
// save(text) → path: เก็บส่วนเก่าทั้งหมดคำต่อคำลงไฟล์ให้โมเดลเปิดดูเองได้ · คืน true = ย่อแล้ว · null = ส่วนเก่าสั้นเกินกว่าจะคุ้ม · false = ไม่มีโมเดลไหนสรุปให้ได้ (บทสนทนาเดิมยังอยู่ครบ)
const GOAL = '[คำสั่งแรกของผู้ใช้ (ตัวจริง)]\n', SUM = '[สรุปงานก่อนหน้า]\n', NOW = '[คำสั่งต่อมาของผู้ใช้ (ตัวจริง)]\n', NEXT = '\n\n[ถัดมา]\n', KEPT = '[สถานะงานที่ต้องคงไว้]\n', NO_SUM = /^\W*(?:i['’]?m sorry|sorry\b|i (?:can['’]?t|cannot|am unable to)\b|ขออภัย|ขอโทษ)/i;
const PARTS = new RegExp('\\n\\n(?=' + [SUM, NOW, KEPT].map(h => h.replace(/[[\]()]/g, '\\$&')).join('|') + ')'); // แยกข้อความที่ย่อไว้รอบก่อนตามหัวข้อ
const typed = m => m.role === 'user' && !textOf(m).startsWith('[') && !textOf(m).startsWith(SHOT); // ข้อความที่ผู้ใช้พิมพ์เอง (ไม่ใช่ข้อความของตัวคุมรอบหรือภาพจากเครื่องมือ)
const clip = (t, n) => t.length > n ? t.slice(0, Math.round(n * 0.65)) + '\n…\n' + t.slice(-Math.round(n * 0.35)) : t;
const logLine = (m, n) => `[${m.role}] ` + clip(textOf(m), m.role === 'user' ? Math.max(n, 3000) : n) + (picsOf(m).length ? ` (${picsOf(m).length} picture)` : '') + (m.tool_calls || []).map(c => `\n→ ${c.function?.name} ${clip(String(c.function?.arguments || ''), n / 4)}`).join('');
async function compact({ post, model, models = [model], messages, onEvent = () => {}, state = null, pinned = null, keepChars = Infinity, note = 'บทสนทนายาวแล้ว กำลังย่อส่วนเก่า…', save = null }) {
  const sys = messages[0]?.role === 'system' ? messages[0] : null, body = messages.slice(sys ? 1 : 0);
  const asst = body.map((m, i) => m.role === 'assistant' ? i : -1).filter(i => i >= 0);
  if (!asst.length) return null; // ข้อความที่โมเดลยังไม่ได้อ่าน (หลังคำตอบล่าสุด) ห้ามสรุปแทน
  let start = Math.min(asst.length >= 6 ? asst.at(-6) : Math.max(1, body.length - 8), asst.at(-1)); // เก็บถึง 6 รอบล่าสุดเต็ม ๆ: ลูกค้าหยุดแล้วสั่งต่อบ่อย ส่วนที่เพิ่งทำต้องยังอยู่ครบ
  for (const i of asst) if (i > start && charsOf(body.slice(start)) > keepChars) start = i; // แต่รวมไม่เกิน keepChars (อย่างน้อยรอบล่าสุด): เดิม 6 รอบที่อ่านไฟล์ใหญ่ทำให้ย่อแล้วแทบไม่สั้นลง
  let keep = body.slice(start); while (keep[0]?.role === 'tool') keep = keep.slice(1);
  const old = body.slice(0, body.length - keep.length); if (!old.length || (keepChars < Infinity && charsOf(old) < keepChars)) return null;
  const past = old[0].role === 'user' && [GOAL, SUM].some(h => textOf(old[0]).startsWith(h)) ? textOf(old[0]) : ''; // เคยย่อมาแล้ว: คำสั่งแรกและสรุปรอบก่อนอยู่ในข้อความนี้ ส่งให้ผู้สรุปทั้งก้อน
  const part = h => past.split(PARTS).find(x => x.startsWith(h))?.slice(h.length) || '', said = old.filter(typed); // said = ที่ผู้ใช้พิมพ์ในส่วนที่จะหายไป
  const goal = past ? part(GOAL) : clip(textOf(said[0]), 6000), later = [...part(NOW).split(NEXT), ...said.slice(past ? 0 : 1).map(m => clip(textOf(m), 4000))].filter(Boolean).slice(-3).join(NEXT);
  const all = old.filter(m => m.role === 'user' && !textOf(m).startsWith(SHOT)).flatMap(picsOf), pics = all.length > 4 ? [...all.slice(0, 2), ...all.slice(-2)] : all;
  let log = ''; for (const n of [4000, 2000, 1000, 500]) { log = (past ? old.slice(1) : old).map(m => logLine(m, n)).join('\n'); if (log.length <= 200000) break; } // ยาวเกิน = ตัดแต่ละข้อความให้สั้นลง ไม่ทิ้งต้นงาน
  onEvent({ type: 'info', text: note });
  const req = [{ role: 'system', content: 'Summarize this agent work log so the agent can continue WITHOUT redoing any work: the user goal and every later instruction or correction from the user (short ones word for word); what was already found (search results, sources with URLs, facts, numbers, answers, conclusions); files read and changed (with paths); commands run and their results; decisions and why; and what is left to do. If it starts with an earlier summary, carry over everything in it that still matters. Keep concrete findings verbatim enough to reuse them. Bullet points, at most 1200 words, same language as the user.' }, { role: 'user', content: (past ? past + '\n\n[Log since then]\n' : '') + log.slice(-200000) }];
  let sum = '';
  for (const id of typeof models === 'function' ? await models() : models) { // รุ่นแรกไม่ว่าง ตอบว่าง หรือไม่รับสรุป: ลองรุ่นถัดไป · Claude คิดเบา ๆ พอ (ปล่อยตามค่าเริ่มต้นใช้เวลาหลายนาที)
    const r = await post({ model: id, stream: false, max_tokens: 8000, ...(/claude/i.test(id) ? { reasoning_effort: 'low' } : {}), messages: req }).catch(() => null), c = r?.ok ? (await r.json().catch(() => ({}))).choices?.[0] : null, t = String(c?.message?.content || '').trim();
    if (t && c.finish_reason !== 'content_filter' && !(t.length < 600 && NO_SUM.test(t))) { sum = t; break; }
  }
  if (!sum) return false;
  const file = save ? await Promise.resolve(save((past ? old.slice(1) : old).map(m => logLine(m, Infinity)).join('\n\n'))).catch(() => null) : null, files = [...new Set([...past.matchAll(/[^\s,]*out-history-[\w-]+\.txt/g)].map(x => x[0]))].concat(file || []).slice(-4);
  const s = state ? snapshot(state) : null;
  const facts = s ? [s.todos?.length ? 'Current todo list:\n' + s.todos.map(t => `- [${t.status}] ${t.content}`).join('\n') : '', s.changed.length ? 'Files already changed in this task: ' + s.changed.join(', ') : '', s.errors.length ? 'Unresolved errors:\n' + s.errors.map(e => '- ' + e).join('\n') : '', pinned?.() || ''] : [];
  if (files.length) facts.push(`Everything before this point, word for word: ${files.join(', ')} · when you need exact text, code or output from it, grep it or read a part with read_file (offset/limit), never the whole file`);
  const text = [goal && GOAL + goal, SUM + sum, later && NOW + later, facts.some(Boolean) && KEPT + facts.filter(Boolean).join('\n\n')].filter(Boolean).join('\n\n');
  messages.splice(0, messages.length, ...(sys ? [sys] : []), { role: 'user', content: pics.length ? [{ type: 'text', text }, ...pics] : text }, { role: 'assistant', content: 'รับทราบ ทำงานต่อจากสรุปนี้' }, ...keep);
  unsign(messages); return true;
}

// อ่าน SSE แบบ OpenAI: ต่อข้อความและ tool_calls ที่มาเป็นชิ้น ๆ (ชิ้นแรกมี id/name ชิ้นต่อไปมีแต่ arguments) · onFirst = ได้ token/เครื่องมือแรก (วัด TTFT)
async function readStream(r, onEvent, onFirst = () => {}, onChunk = () => {}) { // onChunk: ได้ข้อมูลทุกครั้ง (รวม ping) ใช้รีเซ็ตนาฬิกาเฝ้าสตรีม
  const out = { content: '', reasoning: '', sig: '', tool_calls: [], finish: null }, dec = new TextDecoder(); let buf = '', first = false; const drafted = new Set();
  const hit = () => { if (!first) { first = true; onFirst(); } };
  const take = line => {
    if (!line.startsWith('data:')) return; const data = line.slice(5).trim(); if (!data || data === '[DONE]') return;
    let e; try { e = JSON.parse(data); } catch { return; }
    if (e.error) throw new Error(e.error.message_th || e.error.message || 'error');
    if (e.usage) onEvent({ type: 'usage', usage: e.usage });
    if (e.choices?.[0]?.finish_reason) out.finish = e.choices[0].finish_reason;
    const d = e.choices?.[0]?.delta || {};
    if (typeof d.content === 'string' && d.content) { hit(); out.content += d.content; onEvent({ type: 'delta', text: d.content }); }
    if (typeof d.reasoning_content === 'string' && d.reasoning_content) { hit(); out.reasoning += d.reasoning_content; onEvent({ type: 'think', text: d.reasoning_content }); }
    if (typeof d.reasoning_signature === 'string' && d.reasoning_signature) out.sig += d.reasoning_signature; // ลายเซ็นความคิดของ Claude
    for (const tc of d.tool_calls || []) {
      hit(); const i = tc.index ?? out.tool_calls.length, c = out.tool_calls[i] ||= { id: '', type: 'function', function: { name: '', arguments: '' } };
      if (tc.id) c.id = tc.id; if (tc.function?.name) c.function.name += tc.function.name; if (tc.function?.arguments) c.function.arguments += tc.function.arguments;
      if (c.id && c.function.name && !drafted.has(c.id)) { // คำสั่งเขียนไฟล์ใหญ่ใช้เวลาสตรีมเป็นนาที: บอกผู้ฟังตั้งแต่รู้ชื่อไฟล์ ไม่ให้หน้าจอเงียบ
        const p = /"(?:path|command|url|query)"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(c.function.arguments);
        if (p || c.function.arguments.length > 200) { drafted.add(c.id); onEvent({ type: 'draft', id: c.id, name: c.function.name, arg: p ? p[1].slice(0, 200) : '' }); }
      }
    }
  };
  try {
    for await (const chunk of r.body) { onChunk(); buf += dec.decode(chunk, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { take(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } }
    buf += dec.decode(); take(buf.trim());
  } catch (e) { e.partial = { ...out, tool_calls: out.tool_calls.filter(Boolean) }; throw e; } // ให้ผู้เรียกเห็นว่าพังตอนเขียนอะไรค้างอยู่ // บรรทัดสุดท้ายที่ไม่มี \n ปิดท้าย (usage / stop) ไม่หล่นหาย
  out.tool_calls = out.tool_calls.filter(Boolean).map(c => ({ ...c, id: c.id || 'call_' + Math.random().toString(36).slice(2, 10) }));
  return out;
}

// ชื่อเครื่องมือซ้ำ = ผู้ให้บริการ AI ปฏิเสธทั้งคำขอ (400 invalid request): เก็บตัวหลังสุด
function uniqueTools(list) { const m = new Map(); for (const t of list) m.set(t.function?.name ?? t.name, t); return m.size === list.length ? list : [...m.values()]; }
module.exports = { newWatch, usageOf, uniqueTools, capImages, textToolCalls, replayView, PROMISE_RE, runAgent, readStream, compact, slim, again, repairHistory, validateArgs, describeParams, maskSecrets, retryAfterMs, backoffMs, TOOL_OUT_MAX, SPILL_AT, READ_TOOLS };
