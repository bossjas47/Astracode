// คัดลอกจาก astracode/src/logs.js (แอปคอมและเครื่องคลาวด์ใช้ CommonJS): แก้ที่ไฟล์นั้นแล้วสร้างใหม่ เทสต์ใน test/shared.test.js บอกคำสั่ง
// ย่อ log ยาว (ผลเทส ติดตั้ง build) ก่อนส่งให้โมเดล: เหลือ error คำเตือน สรุป ต้นและท้าย · ลูกค้าเปลืองลิมิตน้อยลงและโมเดลไม่ต้องหาเข็มในกองฟาง
// กติกา: 1) ทำเฉพาะผลของคำสั่งที่พ่น log ห้ามแตะผลที่เป็นเนื้อไฟล์ (cat, sed, git diff) เพราะโมเดลต้องคัดลอกไปแก้ไฟล์ให้ตรงตัว
//        2) ข้อความเดิมต้องได้ผลเดิมทุกครั้ง ไม่มีเวลาหรือสุ่ม: ประวัติถูกส่งซ้ำทุกรอบและ prompt cache ต้องยังใช้ได้
//        3) ไม่คุ้ม (เหลือเกิน 70%) = ส่งของเดิม
const LOG_MIN = 6000, LOG_MAX = 11000; // ตัวอักษร: สั้นกว่านี้ไม่ย่อ · ย่อแล้วยาวได้ประมาณนี้

// พ่น log แน่ ๆ: ย่อได้เลย
const NOISY = /(?:^|[\s;&|(/])(?:(?:npm|pnpm|yarn|bun)\s+(?:-\S+\s+)*(?:test|t|i|ci|install|add|update|upgrade|audit|publish|pack|rebuild|run|run-script|build|lint|start|dev|typecheck|check|e2e|\S*:\S+)|yarn(?=\s*(?:$|&&|;|2>))|pip3?\s+(?:install|download|wheel|uninstall)|uv\s+(?:pip\s+install|sync|add|lock)|poetry\s+(?:install|add|update|build)|pipenv\s+install|conda\s+(?:install|create|update|env)|pytest|tox|nox|ruff|mypy|(?:python3?|py)\s+-m\s+(?:pytest|unittest|pip\s+install|build)|node\s+(?:-\S+\s+)*--test|deno\s+test|bun\s+test|jest|vitest|mocha|ava|cypress|playwright|tsc|vue-tsc|eslint|biome|webpack|vite|rollup|esbuild|turbo|nx|next|nuxt|astro|expo|gradlew?|mvnw?|sbt|cargo|rustc|go\s+(?:test|build|vet|mod|get|install)|dotnet|msbuild|swift|xcodebuild|flutter|dart|composer|phpunit|php\s+artisan|bundle|rspec|rake|rails|make|cmake|ninja|meson|bazel|docker(?:-compose|\s+compose)?\s+(?:build|pull|push|up|buildx)|podman\s+(?:build|pull)|terraform\s+(?:init|apply)|ansible-playbook|apt|apt-get|yum|dnf|apk|brew|choco|winget|(?:wrangler|vercel|netlify|firebase)\s+(?:deploy|build|publish)|prisma\s+(?:migrate|generate|db)|alembic|ctest|g\+\+|gcc|clang|gh\s+run\s+(?:watch|view\b[^;&|]*\s--log(?:-failed)?)|gh\s+api\b[^;&|]*\/logs|glab\s+(?:ci\s+(?:trace|view)|job\s+trace))(?=$|[\s.;&|)'"])/;
// อาจเป็นข้อมูลที่โมเดลขอดูเอง (สคริปต์ รายการเครื่อง ค่าตั้ง): ย่อเฉพาะเมื่อเนื้อผลเป็น log จริง (looksLog)
const MAYBE = /(?:^|[\s;&|(/])(?:node|python3?|py|deno|bun|bunx|npx|uv|uvx|poetry|pipenv|php|ruby|java|npm|pnpm|yarn|pip3?|conda|docker|docker-compose|podman|kubectl|helm|terraform|ansible|wrangler|vercel|netlify|firebase|gcloud|aws|supabase|drizzle-kit|prisma|mix|go\s+run|bash|sh|\.\/[\w./-]+)(?=$|[\s.;&|)])/;
// โมเดลขอฉบับเต็ม: ต่อท้ายคำสั่งด้วย # full
const FULL = /(?:#|\brem|::)\s*full\s*['"]?\s*$/im;
// เนื้อไฟล์หรือผลที่ต้องตรงตัว · อยู่ในคำสั่งเดียวกับ log ก็ไม่ย่อ
const EXACT = /(?:^|[\s;&|(])(?:cat|bat|less|more|sed\s+-n|awk|jq|diff|git\s+(?:diff|show|blame|log|status|grep)|xxd|hexdump|base64|curl|wget|psql|mysql|sqlite3|rg|grep|find|ls|tree|get-content|type|gc)(?=$|\s)/i, PIPE = /\|\s*(?:tail|head|grep|egrep|rg|less|tee|cat|sort|uniq)\b[^|;&]*/g;
const SHELL = /bash|shell|exec|command|terminal|^run$|run_(?:in|cmd|script|tests?)|powershell|cmd$/i;
/** คำสั่งที่โมเดลรัน จากการเรียกเครื่องมือหนึ่งครั้ง · '' = ไม่ใช่การรันคำสั่ง */
function cmdOf(name, args) {
  if (!SHELL.test(String(name || ''))) return ''; let a = args; if (typeof a === 'string') try { a = JSON.parse(a); } catch { return ''; }
  const c = a?.command ?? a?.cmd ?? a?.script ?? a?.input ?? a?.code; return Array.isArray(c) ? c.join(' ') : typeof c === 'string' ? c : '';
}
/** 2 = คำสั่งที่พ่น log · 1 = ต้องดูเนื้อผลก่อน · 0 = ห้ามย่อ */
const isLog = cmd => { const c = String(cmd || '').replace(PIPE, ' '); return FULL.test(c) || EXACT.test(c) ? 0 : NOISY.test(c) ? 2 : MAYBE.test(c) ? 1 : 0; };

const ANSI = /\u001b(?:\[[\d;?]*[A-Za-z]|\][^\u0007]*\u0007|[()][A-Z0-9])/g;
const BAD = /\b(?:error|errors|exception|traceback|panic(?:ked)?|fatal|segfault|undefined reference|unresolved|cannot|can't|couldn't|unable to|not found|denied|refused|failed|failure|failures|FAIL|ERR!|assert(?:ion)?(?:error)?|timed? ?out|killed|oom|unexpected|invalid|missing|mismatch)\b|\bE\s{2,}|error\[E\d|error TS\d|^\s*[✗✕✖×⨯●]\s|^not ok\b|^\s*[-+]\s*(?:expected|received|actual)\b|\b(?:Expected|Received|Actual)\b:/i;
// บรรทัดที่บอกตรง ๆ ว่าอะไรพัง (ต่างจากบรรทัดที่แค่มีคำว่า error อยู่ในประโยค): log ยาวแค่ไหนก็ต้องเหลือไว้ก่อน
const SURE = /^\s*(?:FAIL(?:ED|URE)?\b|not ok\b|[✗✕✖×●]\s|##\[error\]|(?:fatal|panic|error|ERROR)(?:\[[^\]]*\])?\s*:|\[?ERROR\]?\b|npm (?:ERR!|error)|E\s{2,}\S|Traceback|(?:[\w.]+\.)?[A-Z]\w*(?:Error|Exception)\b|--- FAIL|ไม่ผ่าน)|\S+[:(]\d+[:,]\d+\)?:? (?:- )?(?:fatal )?error\b|\b[1-9]\d* (?:\S+ ){0,2}fail(?:ed|ing|ures?)\b|# fail [1-9]|\bexit(?:ed)?(?: with)?(?: code)?:? [1-9]/;
// เวลาหน้าบรรทัด (GitHub Actions, docker logs) และชื่องานกับขั้นที่ gh run view --log ใส่ไว้หน้าทุกบรรทัด
const STAMP = /^(?:([^\t]{1,80})\t([^\t]{1,80})\t)?\uFEFF?\[?(?:\d{4}-\d\d-\d\d[T ])?\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|\s?[+-]\d\d:?\d\d)?\]?(?:\s|$)/;
const FINE = /\b0 (?:errors?|failed|failures?|problems)\b|\bno (?:errors?|failures?|problems|issues)\b|\berrors?:\s*0\b|\bfailed:\s*0\b|error[-_ ]?(?:handler|handling|boundary|page|codes?)\b.*(?:✓|√|PASS|ok\b)/i;
const WARN = /\bwarn(?:ing)?s?\b|\bdeprecat/i, SUM = /^\s*(?:=+ .* =+$|(?:Tests?|Test Suites|Test Files|Snapshots|Suites|Time|Duration|Ran|Total|Result|Found|Done|Finished|Built|Build|Successfully|added|removed|changed|audited|# (?:pass|fail|tests|skipped)|\d+ (?:passing|failing|pending|passed|failed|problems?|errors?|warnings?|vulnerabilities|tests?)|exit(?:ed)?\b|process exited|coverage|All files))/i;
const FRAME = /^\s*(?:at\s.+[:(]|File ".*", line \d+|\d+:\s+0x|from .*:\d+:in )/, LIB = /node_modules|site-packages|node:internal|\/usr\/lib|\/rustc\/|internal\/|<anonymous>|<frozen/;
const KINDS = [['passed tests', /^\s*(?:[✓✔√]|ok (?:\d+\b|\s+\S)|ok\t|---$|\.\.\.$|duration_ms:|type: '(?:test|suite)'|# Subtest:|1\.\.\d+$|PASS\b|--- PASS|\S.*\bPASSED\b|test .* \.\.\. ok$|\[\s*OK\s*\])/], ['download and install lines', /^\s*(?:Downloading|Downloaded|Fetching|Fetched|Collecting|Using cached|Requirement already|Installing|Installed|Preparing|Unpacking|Selecting|Setting up|Get:\d|Hit:\d|Resolving|Progress|Receiving|Compressing|Pulling|Extracting|Verifying|Waiting|[0-9a-f]{12}: |npm (?:http|verb(?:ose)?|sill(?:y)?|info|timing)\b|Linking|Already)/i], ['build steps', /^\s*(?:Compiling|Building|Bundling|Generating|Copying|Processing|Checking|Running|Created|Creating|\[\d+\/\d+\]|\[\s*\d+%\]|\d+%|> Task|CC |CXX |modules? transformed|transforming)/i]];
const TAP = /^\s*(?:---|\.\.\.|duration_ms:.*|type: '(?:test|suite)'|1\.\.\d+)$/, NAMES = /@?[\w./-]+@(?:https?:|\^?~?\d)\S*|https?:\/\/\S+/g, OPTIONAL = /optional dep|optionalDependenc|\bnpm (?:verb|sill|info|timing)/i; // รายละเอียดของเทสต์ที่ผ่าน · npm บ่นเรื่องที่ไม่ใช่ปัญหา
const ENDS = /^\s*(?:Traceback \(most recent call last\)|(?:[A-Z]\w*)?(?:Error|Exception)\b.*:|at .+:\d+:\d+\)?$)/, RESULT = /^\s*(?:# tests \d|Tests?:\s+\d|Test Files\s+\d|\d+ (?:passing|failing)|=+ .*\b(?:passed|failed)\b.* =+$|Ran \d+ tests?)/;
/** ผลของสคริปต์เป็น log ไหม: มีผลเทส ล้มตอนท้าย หรือเป็นบรรทัดติดตั้ง/build/ผ่าน ตั้งแต่ 3 ใน 10 */
function looksLog(text) {
  const ls = String(text || '').replace(ANSI, '').split('\n').filter(l => l.trim()); if (ls.length < 25) return false;
  return ls.slice(-60).some(l => ENDS.test(l) || RESULT.test(l)) || ls.filter(l => KINDS.some(k => k[1].test(l))).length >= ls.length * .3;
}
const shape = l => l.replace(/\d+(?:\.\d+)?/g, '#').replace(/\b[0-9a-f]{7,}\b/gi, '#').trim();
const ROAD = /(?:\w+:\/\/)?(?:[\w.@~-]*\/)+[\w.@~-]*/g; // คำเตือนเดียวกันของหลายไฟล์นับเป็นแบบเดียวกัน
const wide = (l, n = 600) => (l.length > n ? `${l.slice(0, n * .7)} … ${l.slice(-n * .25)}` : l);

/** log ยาว → ฉบับย่อ · คืนข้อความเดิมถ้าสั้นอยู่แล้วหรือย่อไม่คุ้ม · more = วิธีดูส่วนที่ตัดออก */
function squeeze(text, { min = LOG_MIN, max = LOG_MAX, more = 'If you need what was left out, run the same command again with " # full" at the end, or write its output to a file and read that part.' } = {}) {
  const raw = String(text ?? ''); if (raw.length < min) return raw;
  const ls = raw.replace(ANSI, '').split('\n').map(l => { const i = l.replace(/\r$/, ''); return (i.includes('\r') ? i.slice(i.lastIndexOf('\r') + 1) || i.split('\r').filter(Boolean).at(-1) || '' : i).trimEnd(); }), n = ls.length; // แถบความคืบหน้าเขียนทับบรรทัดเดิม: เอาครั้งสุดท้าย
  if (n < 25) return raw;
  let at = null, stamped = false; { const l = ls.filter(x => x.trim()); if (l.length && l.filter(x => STAMP.test(x)).length >= l.length * .6) { stamped = true; at = []; for (let i = 0; i < n; i++) { const m = STAMP.exec(ls[i]); at[i] = m ? (m[1] ? `[${m[1].trim()} > ${m[2].trim()}]` : '') : at[i - 1] || ''; if (m) ls[i] = ls[i].slice(m[0].length); } } }
  // น้ำหนักของแต่ละบรรทัด: 5 = บอกตรง ๆ ว่าอะไรพัง 3 = พูดถึงปัญหา 2 = สรุป 1 = คำเตือน หรือต้นกับท้าย
  const w = new Uint8Array(n), kind = new Int8Array(n).fill(-1), HEAD = 12, TAIL = 30, LAST = 12;
  for (let i = 0; i < n; i++) { const l = ls[i]; if (!l.trim()) continue; const k = KINDS.findIndex(x => x[1].test(l)); kind[i] = k; if (k === 0) continue; if (SURE.test(l) && !FINE.test(l)) w[i] = 5; else if (BAD.test(l.replace(NAMES, ' ')) && !FINE.test(l) && !OPTIONAL.test(l) && !(FRAME.test(l) && LIB.test(l))) w[i] = 3; else if (SUM.test(l)) w[i] = 2; else if (WARN.test(l)) w[i] = 1; }
  const keep = new Uint8Array(n), put = (i, v) => { if (i >= 0 && i < n && keep[i] < v) keep[i] = v; };
  for (let i = 0; i < Math.min(HEAD, n); i++) put(i, 1); for (let i = Math.max(0, n - TAIL); i < n; i++) put(i, i >= n - LAST ? 6 : 3);
  const times = new Map(); let frames = 0, dup = 0;
  for (let i = 0; i < n; i++) {
    if (!w[i]) continue; const s = shape(w[i] === 1 ? ls[i].replace(ROAD, '/') : ls[i]), c = (times.get(s) || 0) + 1; times.set(s, c); if (c > (w[i] >= 3 ? 6 : w[i] === 2 ? 4 : 2)) { dup++; continue; } // บรรทัดแบบเดียวกันซ้ำ ๆ ต่างกันแค่ตัวเลข
    put(i, w[i] + 1); if (w[i] < 3) continue; put(i - 1, 2); put(i - 2, 2); frames = 0;
    for (let j = i + 1; j < Math.min(n, i + 14); j++) { if (!ls[j].trim()) { if (j > i + 6) break; continue; } if (kind[j] === 0 && !TAP.test(ls[j])) break; if (FRAME.test(ls[j])) { if (LIB.test(ls[j]) ? frames >= 2 : frames >= 6) continue; frames++; } put(j, j <= i + 5 ? (w[i] === 5 ? 5 : 3) : 2); }
  }
  const size = lv => { let a = 0; for (let i = 0; i < n; i++) if (keep[i] >= lv) a += Math.min(ls[i].length, 600) + 1; return a; };
  let lv = 1; while (lv < 6 && size(lv) > max) lv++;
  if (size(lv) > max) { // ปัญหาเยอะเกิน: error แรก ๆ บอกต้นเหตุ ท้าย ๆ บอกผลรวม ตัดตรงกลาง
    let a = 0, b = 0; const cost = i => (keep[i] >= lv ? Math.min(ls[i].length, 600) + 1 : 0), out = new Uint8Array(n); for (let i = 0; i < n && a <= max * .6; i++) { a += cost(i); if (a <= max * .6) out[i] = 1; } for (let i = n - 1; i >= 0 && b <= max * .4; i--) { b += cost(i); if (b <= max * .4) out[i] = 1; } for (let i = 0; i < n; i++) if (!out[i]) keep[i] = 0;
  } else if (lv > 1) { // เหลือที่ว่าง: เติมระดับถัดไปจากต้นจนเต็ม
    let room = max - size(lv); for (let i = 0; i < n; i++) if (keep[i] === lv - 1) { room -= Math.min(ls[i].length, 600) + 1; if (room < 0) break; keep[i] = lv; }
  }
  const out = []; let where = '', gap = 0, why = {}, last = '', same = 0; const close = () => { if (same > 0) { out.push(`   (the line above ${same + 1} times)`); same = 0; } if (!gap) return; const t = Object.entries(why).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k, v]) => `${v} ${k}`).join(', '); out.push(`… ${gap} line${gap > 1 ? 's' : ''} left out${t ? ` (${t})` : ''} …`); gap = 0; why = {}; };
  for (let i = 0; i < n; i++) {
    if (keep[i] < lv || (!ls[i].trim() && gap)) { if (ls[i].trim()) { gap++; if (kind[i] >= 0) why[KINDS[kind[i]][0]] = (why[KINDS[kind[i]][0]] || 0) + 1; } continue; }
    const l = wide(ls[i]); if (l === last && l.trim() && !gap) { same++; continue; } close(); if (at?.[i] && at[i] !== where) out.push(where = at[i]); out.push(l); last = l;
  }
  close(); const got = out.join('\n'), kept = out.length;
  if (got.length > raw.length * .7) return raw;
  return `${got}\n\n[Shortened by Kyber: ${n} lines to ${kept}. Problems, summaries and the end were kept${dup ? '; lines that repeat a problem already shown were left out' : ''}${stamped ? '; the time in front of each line was removed' : ''}. ${more}]`;
}

/** วิธีดูส่วนที่ตัดออก เมื่อ log มาจากแอปหรือ API ที่ต่อไว้ (OpenDex) */
const LOG_MORE = 'If you need what was left out, ask the same tool for a narrower part.';
/** ย่อผลหนึ่งอัน · lv = isLog(คำสั่ง) */
const squeezeOut = (text, lv, opt) => (lv === 2 || (lv === 1 && String(text).length >= (opt?.min || LOG_MIN) && looksLog(text)) ? squeeze(text, opt) : text);
/** ย่อผลเครื่องมือในประวัติของคำขอ (รูปแบบ chat completions) · คืนจำนวนตัวอักษรที่ลดได้ทั้งหมดและเฉพาะรอบล่าสุด (fresh นับครั้งเดียวต่อผลหนึ่งอัน) */
function squeezeTools(msgs, opt) {
  const cmds = new Map(); let saved = 0, fresh = 0, lastA = -1;
  msgs.forEach((m, i) => { if (m?.role !== 'assistant') return; lastA = i; for (const t of m.tool_calls || []) { const c = isLog(cmdOf(t.function?.name, t.function?.arguments)); if (c) cmds.set(t.id, c); } });
  if (cmds.size) msgs.forEach((m, i) => {
    const lv = m?.role === 'tool' && cmds.get(m.tool_call_id); if (!lv) return; const one = t => { const s = squeezeOut(t, lv, opt), d = t.length - s.length; if (d > 0) { saved += d; if (i > lastA) fresh += d; } return d > 0 ? s : t; };
    if (typeof m.content === 'string') m.content = one(m.content); else if (Array.isArray(m.content)) m.content = m.content.map(p => (p?.type === 'text' && typeof p.text === 'string' ? { ...p, text: one(p.text) } : p));
  });
  return { saved, fresh };
}
/** แบบเดียวกันกับข้อความดิบของ Claude (tool_use / tool_result) → รายการใหม่ ไม่แก้ของเดิม */
function squeezeRaw(msgs, opt) {
  const cmds = new Map(); for (const m of msgs) if (m?.role === 'assistant' && Array.isArray(m.content)) for (const p of m.content) if (p?.type === 'tool_use') { const c = isLog(cmdOf(p.name, p.input)); if (c) cmds.set(p.id, c); }
  if (!cmds.size) return msgs; let any = false;
  const out = msgs.map(m => {
    if (m?.role !== 'user' || !Array.isArray(m.content)) return m; let hit = false;
    const content = m.content.map(p => {
      const lv = p?.type === 'tool_result' && cmds.get(p.tool_use_id); if (!lv) return p; const one = t => { const s = squeezeOut(t, lv, opt); if (s.length < t.length) hit = true; return s; };
      return typeof p.content === 'string' ? { ...p, content: one(p.content) } : Array.isArray(p.content) ? { ...p, content: p.content.map(x => (x?.type === 'text' && typeof x.text === 'string' ? { ...x, text: one(x.text) } : x)) } : p;
    });
    if (hit) any = true; return hit ? { ...m, content } : m;
  });
  return any ? out : msgs;
}
/** ข้อความที่หน้า Code ส่งผลรันกลับมา ("$ คำสั่ง" + "(exit N)" + ผล หลายคำสั่งต่อกันได้): log เหลือ error กับสรุป ผลอื่นยาวเกินตัดกลางเหมือนเดิม */
function squeezeRuns(text, max = 6000) {
  const parts = String(text).split(/^(?=\$ .+\n\(exit [^)\n]*\)\n)/m); if (parts.length < 2) return text;
  return parts.map((p, i) => {
    if (!i) return p; const m = /^\$ (.+)\n\(exit [^)\n]*\)\n/.exec(p), end = i === parts.length - 1 ? /\n\n(?:เทสต์ไม่ผ่าน|ดูผลแล้ว)[^\n]*$/.exec(p)?.index ?? p.length : p.length, all = p.slice(m[0].length, end), body = all.trimEnd(); if (body.length <= max) return p;
    const s = squeezeOut(body, isLog(m[1]) || 1, { min: max, max: max * 1.3, more: 'To see a part that was left out, run only that test or file.' });
    return m[0] + (s.length <= max * 2 ? s : `${s.slice(0, max / 3)}\n…(ตัดกลาง)…\n${s.slice(-max * 2 / 3)}`) + all.slice(body.length) + p.slice(end);
  }).join('');
}
module.exports = { LOG_MIN, cmdOf, isLog, looksLog, squeeze, LOG_MORE, squeezeOut, squeezeTools, squeezeRaw, squeezeRuns };
