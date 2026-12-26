// ย่อ log ยาว (ผลเทส ติดตั้ง build) ก่อนส่งให้โมเดล: เหลือ error คำเตือน สรุป ต้นและท้าย · ลูกค้าเปลืองลิมิตน้อยลงและโมเดลไม่ต้องหาเข็มในกองฟาง
// กติกา: 1) ทำเฉพาะผลของคำสั่งที่พ่น log ห้ามแตะผลที่เป็นเนื้อไฟล์ (cat, sed, git diff) เพราะโมเดลต้องคัดลอกไปแก้ไฟล์ให้ตรงตัว
//        2) ข้อความเดิมต้องได้ผลเดิมทุกครั้ง ไม่มีเวลาหรือสุ่ม: ประวัติถูกส่งซ้ำทุกรอบและ prompt cache ต้องยังใช้ได้
//        3) ไม่คุ้ม (เหลือเกิน 70%) = ส่งของเดิม
export const LOG_MIN = 6000, LOG_MAX = 11000; // ตัวอักษร: สั้นกว่านี้ไม่ย่อ · ย่อแล้วยาวได้ประมาณนี้

const NOISY = /(?:^|[\s;&|(/])(?:npm|npx|pnpm|yarn|bun|bunx|deno|node|pip3?|uv|uvx|poetry|pipenv|conda|python3?|pytest|tox|nox|ruff|mypy|jest|vitest|mocha|ava|cypress|playwright|tsc|vue-tsc|eslint|biome|webpack|vite|rollup|esbuild|turbo|nx|next|nuxt|astro|expo|gradlew?|mvnw?|sbt|cargo|rustc|go\s+(?:test|build|vet|mod|get|install|run)|dotnet|msbuild|swift|xcodebuild|flutter|dart|composer|phpunit|php\s+artisan|bundle|rspec|rake|rails|mix|make|cmake|ninja|meson|bazel|docker|docker-compose|podman|kubectl|helm|terraform|ansible(?:-playbook)?|apt|apt-get|yum|dnf|apk|brew|choco|winget|wrangler|vercel|netlify|firebase|gcloud|aws|prisma|drizzle-kit|alembic|supabase|ctest|g\+\+|gcc|clang)(?=$|[\s.;&|)])/;
// เนื้อไฟล์หรือผลที่ต้องตรงตัว · อยู่ในคำสั่งเดียวกับ log ก็ไม่ย่อ
const EXACT = /(?:^|[\s;&|(])(?:cat|bat|less|more|sed\s+-n|awk|jq|diff|git\s+(?:diff|show|blame|log|status|grep)|xxd|hexdump|base64|curl|wget|psql|mysql|sqlite3|rg|grep|find|ls|tree|get-content|type|gc)(?=$|\s)/i, PIPE = /\|\s*(?:tail|head|grep|egrep|rg|less|tee|cat|sort|uniq)\b[^|;&]*/g;
const SHELL = /bash|shell|exec|command|terminal|^run$|run_(?:in|cmd|script|tests?)|powershell|cmd$/i;
/** คำสั่งที่โมเดลรัน จากการเรียกเครื่องมือหนึ่งครั้ง · '' = ไม่ใช่การรันคำสั่ง */
export function cmdOf(name, args) {
  if (!SHELL.test(String(name || ''))) return ''; let a = args; if (typeof a === 'string') try { a = JSON.parse(a); } catch { return ''; }
  const c = a?.command ?? a?.cmd ?? a?.script ?? a?.input ?? a?.code; return Array.isArray(c) ? c.join(' ') : typeof c === 'string' ? c : '';
}
export const isLog = cmd => { const c = String(cmd || '').replace(PIPE, ' '); return NOISY.test(c) && !EXACT.test(c); };

const ANSI = /\u001b(?:\[[\d;?]*[A-Za-z]|\][^\u0007]*\u0007|[()][A-Z0-9])/g;
const BAD = /\b(?:error|errors|exception|traceback|panic(?:ked)?|fatal|segfault|undefined reference|unresolved|cannot|can't|couldn't|unable to|not found|denied|refused|failed|failure|failures|FAIL|ERR!|assert(?:ion)?(?:error)?|timed? ?out|killed|oom|unexpected|invalid|missing|mismatch)\b|\bE\s{2,}|error\[E\d|error TS\d|^\s*[✗✕✖×⨯●]\s|^not ok\b|^\s*[-+]\s*(?:expected|received|actual)\b|\b(?:Expected|Received|Actual)\b:/i;
const FINE = /\b0 (?:errors?|failed|failures?|problems)\b|\bno (?:errors?|failures?|problems|issues)\b|\berrors?:\s*0\b|\bfailed:\s*0\b|error[-_ ]?(?:handler|handling|boundary|page|codes?)\b.*(?:✓|√|PASS|ok\b)/i;
const WARN = /\bwarn(?:ing)?s?\b|\bdeprecat/i, SUM = /^\s*(?:=+ .* =+$|(?:Tests?|Test Suites|Test Files|Snapshots|Suites|Time|Duration|Ran|Total|Result|Found|Done|Finished|Built|Build|Successfully|added|removed|changed|audited|# (?:pass|fail|tests|skipped)|\d+ (?:passing|failing|pending|passed|failed|problems?|errors?|warnings?|vulnerabilities|tests?)|exit(?:ed)?\b|process exited|coverage|All files))/i;
const FRAME = /^\s*(?:at\s.+[:(]|File ".*", line \d+|\d+:\s+0x|from .*:\d+:in )/, LIB = /node_modules|site-packages|node:internal|\/usr\/lib|\/rustc\/|internal\/|<anonymous>|<frozen/;
const KINDS = [['passed tests', /^\s*(?:[✓✔√]|ok \d+|PASS\b|--- PASS|\S.*\bPASSED\b|test .* \.\.\. ok$|\[\s*OK\s*\])/], ['download and install lines', /^\s*(?:Downloading|Downloaded|Fetching|Fetched|Collecting|Using cached|Requirement already|Installing|Installed|Preparing|Unpacking|Selecting|Setting up|Get:\d|Hit:\d|Resolving|Progress|Receiving|Compressing|Pulling|Extracting|Verifying|Waiting|[0-9a-f]{12}: |npm http|Linking|Already)/i], ['build steps', /^\s*(?:Compiling|Building|Bundling|Generating|Copying|Processing|Checking|Running|Created|Creating|\[\d+\/\d+\]|\[\s*\d+%\]|\d+%|> Task|CC |CXX |modules? transformed|transforming)/i]];
const shape = l => l.replace(/\d+(?:\.\d+)?/g, '#').replace(/\b[0-9a-f]{7,}\b/gi, '#').trim();
const wide = (l, n = 600) => (l.length > n ? `${l.slice(0, n * .7)} … ${l.slice(-n * .25)}` : l);

/** log ยาว → ฉบับย่อ · คืนข้อความเดิมถ้าสั้นอยู่แล้วหรือย่อไม่คุ้ม */
export function squeeze(text, { min = LOG_MIN, max = LOG_MAX } = {}) {
  const raw = String(text ?? ''); if (raw.length < min) return raw;
  const ls = raw.replace(ANSI, '').split('\n').map(l => { const i = l.replace(/\r$/, ''); return (i.includes('\r') ? i.slice(i.lastIndexOf('\r') + 1) || i.split('\r').filter(Boolean).at(-1) || '' : i).trimEnd(); }), n = ls.length; // แถบความคืบหน้าเขียนทับบรรทัดเดิม: เอาครั้งสุดท้าย
  if (n < 25) return raw;
  // น้ำหนักของแต่ละบรรทัด: 3 = ปัญหา 2 = สรุป 1 = คำเตือน หรือต้นกับท้าย
  const w = new Uint8Array(n), kind = new Int8Array(n).fill(-1), HEAD = 12, TAIL = 30;
  for (let i = 0; i < n; i++) { const l = ls[i]; if (!l.trim()) continue; const k = KINDS.findIndex(x => x[1].test(l)); kind[i] = k; if (k === 0) continue; if (BAD.test(l) && !FINE.test(l) && !(FRAME.test(l) && LIB.test(l))) w[i] = 3; else if (SUM.test(l)) w[i] = 2; else if (WARN.test(l)) w[i] = 1; }
  const keep = new Uint8Array(n), put = (i, v) => { if (i >= 0 && i < n && keep[i] < v) keep[i] = v; };
  for (let i = 0; i < Math.min(HEAD, n); i++) put(i, 1); for (let i = Math.max(0, n - TAIL); i < n; i++) put(i, 3);
  const times = new Map(); let frames = 0, dup = 0;
  for (let i = 0; i < n; i++) {
    if (!w[i]) continue; const s = shape(ls[i]), c = (times.get(s) || 0) + 1; times.set(s, c); if (c > (w[i] === 3 ? 6 : w[i] === 2 ? 4 : 2)) { dup++; continue; } // บรรทัดแบบเดียวกันซ้ำ ๆ ต่างกันแค่ตัวเลข
    put(i, w[i] + 1); if (w[i] < 3) continue; put(i - 1, 2); put(i - 2, 2); frames = 0;
    for (let j = i + 1; j < Math.min(n, i + 14); j++) { if (!ls[j].trim()) { if (j > i + 6) break; continue; } if (kind[j] === 0) break; if (FRAME.test(ls[j])) { if (LIB.test(ls[j]) ? frames >= 2 : frames >= 6) continue; frames++; } put(j, j <= i + 5 ? 3 : 2); }
  }
  const size = lv => { let a = 0; for (let i = 0; i < n; i++) if (keep[i] >= lv) a += Math.min(ls[i].length, 600) + 1; return a; };
  let lv = 1; while (lv < 4 && size(lv) > max) lv++;
  if (size(lv) > max) { // ปัญหาเยอะเกิน: error แรก ๆ บอกต้นเหตุ ส่วนท้ายบอกผลรวม
    let a = 0; const tail = n - TAIL; for (let i = 0; i < tail; i++) if (keep[i] >= lv) { a += Math.min(ls[i].length, 600) + 1; if (a > max * .7) keep[i] = 0; }
  }
  const out = []; let gap = 0, why = {}, last = '', same = 0; const close = () => { if (same > 0) { out.push(`   (the line above ${same + 1} times)`); same = 0; } if (!gap) return; const t = Object.entries(why).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k, v]) => `${v} ${k}`).join(', '); out.push(`… ${gap} line${gap > 1 ? 's' : ''} left out${t ? ` (${t})` : ''} …`); gap = 0; why = {}; };
  for (let i = 0; i < n; i++) {
    if (keep[i] < lv || (!ls[i].trim() && gap)) { if (ls[i].trim()) { gap++; if (kind[i] >= 0) why[KINDS[kind[i]][0]] = (why[KINDS[kind[i]][0]] || 0) + 1; } continue; }
    const l = wide(ls[i]); if (l === last && l.trim() && !gap) { same++; continue; } close(); out.push(l); last = l;
  }
  close(); const got = out.join('\n'), kept = out.length;
  if (got.length > raw.length * .7) return raw;
  return `${got}\n\n[Shortened by Kyber: ${n} lines to ${kept}. Problems, summaries and the end were kept${dup ? '; lines that repeat a problem already shown were left out' : ''}. If you need a part that was left out, run the command again with its output written to a file and read that part.]`;
}

/** ย่อผลเครื่องมือในประวัติของคำขอ (รูปแบบ chat completions) · คืนจำนวนตัวอักษรที่ลดได้ทั้งหมดและเฉพาะรอบล่าสุด */
export function squeezeTools(msgs, opt) {
  const cmds = new Map(); let saved = 0, fresh = 0, lastA = -1;
  msgs.forEach((m, i) => { if (m?.role !== 'assistant') return; lastA = i; for (const t of m.tool_calls || []) { const c = cmdOf(t.function?.name, t.function?.arguments); if (c && isLog(c)) cmds.set(t.id, 1); } });
  if (!cmds.size) return { saved, fresh };
  msgs.forEach((m, i) => {
    if (m?.role !== 'tool' || !cmds.has(m.tool_call_id)) return; const one = t => { const s = squeeze(t, opt), d = t.length - s.length; if (d > 0) { saved += d; if (i > lastA) fresh += d; } return d > 0 ? s : t; };
    if (typeof m.content === 'string') m.content = one(m.content); else if (Array.isArray(m.content)) m.content = m.content.map(p => (p?.type === 'text' && typeof p.text === 'string' ? { ...p, text: one(p.text) } : p));
  });
  return { saved, fresh };
}
