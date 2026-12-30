// ---------- ติดตั้งโปรแกรมเขียนโค้ดด้วยคำสั่งเดียว (Codex / Claude Code / OpenCode) ----------
// หน้าเว็บขอคำสั่ง → สร้าง API key ใหม่ + ลิงก์ 15 นาที → ลูกค้าวาง `curl -fsSL <ลิงก์>.sh | sh` (Windows: `powershell -c "irm <ลิงก์>.ps1 | iex"`)
// มี Node 18 ขึ้นไป: ใส่ชุดเครื่องมือในเครื่องให้ด้วย (public/tools/install.js) · ไม่มี: ใช้เครื่องมือออนไลน์ที่ /v1/mcp เหมือนเดิม
// ไม่ต้องมี Node ในเครื่อง: ตัวติดตั้งทางการของทั้งสามโปรแกรมไม่แถม Node มาแล้ว · สำรองไฟล์ตั้งค่าเดิมเป็น .bak ก่อนเขียน
import { err, json, rand, sha } from './core.js';
import { seal, unseal } from './projects.js';
// payload มี API key ตัวเต็ม: เข้ารหัสด้วย SECRET_KEY ก่อนเก็บ (ขึ้นต้น s: ) ถ้าไม่ได้ตั้ง SECRET_KEY เก็บแบบเดิม แต่ cron ลบทิ้งเมื่อหมดอายุ
const pack = async (env, p) => env.SECRET_KEY ? 's:' + await seal(env, JSON.stringify(p)) : JSON.stringify(p);
const unpack = async (env, t) => JSON.parse(t.startsWith('s:') ? await unseal(env, t.slice(2)) : t);

export const SETUP_TOOLS = ['Codex', 'Claude Code', 'OpenCode'], SETUP_TTL = 15 * 60e3, SETUP_USES = 3;
const TABLE = 'CREATE TABLE IF NOT EXISTS setup_tokens (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, payload TEXT NOT NULL, uses INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL)';
const slugRe = /^[a-z0-9][a-z0-9.\-]{0,80}$/;

export async function setupApi(req, env, u, base) {
  await env.DB.prepare(TABLE).run();
  const b = await req.json().catch(() => ({})), tool = SETUP_TOOLS.includes(b.tool) ? b.tool : null;
  if (!tool) return err('เลือกโปรแกรม Codex / Claude Code / OpenCode');
  const model = String(b.model || ''); if (!slugRe.test(model)) return err('เลือกโมเดลก่อน');
  const models = [...new Set([model, ...(Array.isArray(b.models) ? b.models : []).map(String).filter(x => slugRe.test(x))])].slice(0, 40);
  // key ใหม่ต่อการติดตั้ง (ชื่อ "Setup <โปรแกรม>") · ของเก่าชื่อเดียวกันถูกเพิกถอน กัน key รก
  await env.DB.prepare("UPDATE api_keys SET revoked=1 WHERE user_id=? AND name=? AND revoked=0").bind(u.id, 'Setup ' + tool).run();
  if ((await env.DB.prepare('SELECT COUNT(*) n FROM api_keys WHERE user_id=? AND revoked=0').bind(u.id).first()).n >= 10) return err('มี API key ครบ 10 อันแล้ว ลบ key ที่ไม่ใช้ในแท็บ API Key ก่อน');
  const key = 'sk-astra-' + rand(24), now = Date.now();
  await env.DB.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').bind(u.id, 'Setup ' + tool, await sha(key), key.slice(0, 14), now).run();
  const token = rand(24);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM setup_tokens WHERE expires_at<?').bind(now),
    env.DB.prepare('INSERT INTO setup_tokens (token,user_id,payload,expires_at) VALUES (?,?,?,?)').bind(token, u.id, await pack(env, { tool, model, models, key, site: base, lang: b.lang === 'en' ? 'en' : 'th' }), now + SETUP_TTL),
  ]);
  const url = `${base}/setup/${token}`;
  return json({ key, url, unix: `curl -fsSL ${url}.sh | sh`, windows: `powershell -c "irm ${url}.ps1 | iex"`, expires_at: now + SETUP_TTL }); // คำสั่งของ Windows วางได้ทั้งใน PowerShell และ CMD
}

// GET /setup/:token(.sh|.ps1) → สคริปต์ตั้งค่า (ใช้ได้ 3 ครั้งภายใน 15 นาที) · ไม่มีนามสกุล = JavaScript สำหรับ `| node` (คำสั่งแบบเดิม)
// ลิงก์หมดอายุตอบ 200 พร้อมสคริปต์ที่บอกเหตุผล: curl -f และ irm ไม่แสดงเนื้อความเมื่อสถานะเป็น 4xx ลูกค้าจะเห็นแค่จอเงียบ
const OVER = 'This setup link has expired or was already used. Create a new command on the Kyber website.\nลิงก์ติดตั้งหมดอายุหรือถูกใช้ครบแล้ว กลับไปสร้างคำสั่งใหม่ที่เว็บ Kyber';
export async function setupScript(env, token, kind = 'js') {
  await env.DB.prepare(TABLE).run();
  const row = await env.DB.prepare('UPDATE setup_tokens SET uses=uses+1 WHERE token=? AND expires_at>? AND uses<? RETURNING payload').bind(String(token), Date.now(), SETUP_USES).first();
  const [make, over] = { sh: [shScript, `printf '%s\\n' '${OVER}' >&2; exit 1\n`], ps1: [psScript, `Write-Host (ConvertFrom-Json '${ascii({ m: OVER })}').m\n`] }[kind] || [jsScript, `console.error(${ascii(OVER)}); process.exit(1);\n`];
  return new Response(row ? make(setupPlan(await unpack(env, row.payload))) : over, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' } });
}

export const INSTALL = { // คำสั่งติดตั้งทางการของแต่ละโปรแกรม บอกเมื่อหาโปรแกรมในเครื่องไม่เจอ (หน้า /coding ใช้ชุดเดียวกัน: public/coding.js · tests/coding.test.mjs เทียบ)
  'Claude Code': { bin: 'claude', unix: 'curl -fsSL https://claude.ai/install.sh | bash', win: 'powershell -c "irm https://claude.ai/install.ps1 | iex"', dir: '.local/bin', win_dir: '%USERPROFILE%\\.local\\bin' },
  Codex: { bin: 'codex', unix: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh', win: 'powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"', dir: '.local/bin', win_dir: '%LOCALAPPDATA%\\Programs\\OpenAI\\Codex\\bin' },
  OpenCode: { bin: 'opencode', unix: 'curl -fsSL https://opencode.ai/v2/install | bash', win: 'npm install -g @opencode/cli', dir: '.opencode/bin', win_dir: '%USERPROFILE%\\.opencode\\bin' },
}; // dir = โฟลเดอร์ที่ตัวติดตั้งวางโปรแกรมไว้ · ตัวติดตั้งของ Claude Code ไม่เพิ่มโฟลเดอร์นี้ใน PATH ให้ (พิมพ์ claude แล้วเครื่องบอกไม่รู้จักคำสั่ง) สคริปต์ของเราจึงเพิ่มให้
// แผนการเขียนไฟล์ คิดที่เซิร์ฟเวอร์ที่เดียว · สคริปต์ทุกภาษา (Node, Python, PowerShell, sh) แค่ทำตามแผน จึงไม่ต้องรู้จักโปรแกรมใดเป็นพิเศษ
export function setupPlan(p) {
  const L = (th, en) => p.lang === 'en' ? en : th, q = s => JSON.stringify(String(s)), ins = INSTALL[p.tool], other = p.models.find(m => m !== p.model) || p.model;
  const o = { site: p.site, lang: p.lang === 'en' ? 'en' : 'th', bin: ins.bin,
    ok: L(`ตั้งค่า ${p.tool} ให้ใช้ Kyber แล้ว`, `${p.tool} now uses Kyber`), f: L('ไฟล์: ', 'File: '), bak: L('ไฟล์เดิมสำรองไว้ที่: ', 'Your old file is kept at: '),
    lost: L('อ่านไฟล์เดิมไม่ออก จึงเขียนใหม่ ค่าเดิมอยู่ในไฟล์สำรอง', 'Your old file could not be read, so a new one was written. The old settings are in the backup.'),
    hand: L('เครื่องนี้มีไฟล์ตั้งค่าอยู่แล้ว แต่ไม่มี Node.js หรือ Python ไว้แก้ให้ เพิ่มค่าเหล่านี้ลงในไฟล์เอง: ', 'This computer already has a settings file, and no Node.js or Python to edit it with. Add these settings to the file yourself: '),
    none: L(`ยังไม่พบ ${p.tool} ในเครื่องนี้ ติดตั้งด้วยคำสั่งนี้`, `${p.tool} was not found on this computer. Install it with this command`), get: ins.unix, get_win: ins.win, dir: ins.dir, win_dir: ins.win_dir,
    path: L('เพิ่มใน PATH: ', 'Added to PATH: '), again: L(`เปิดเทอร์มินัลหน้าต่างใหม่ก่อนใช้ ${p.tool} หน้าต่างนี้ยังไม่รู้จักคำสั่ง ${ins.bin}`, `Open a new terminal window before you use ${p.tool}. This window does not know the ${ins.bin} command yet.`),
    tips: [L('โมเดลหลัก: ', 'Main model: ') + p.model, L('สลับโมเดล: ', 'Switch model: ') + (p.tool === 'Codex' ? `codex -m ${other}` : p.tool === 'Claude Code' ? `/model ${other}` : '/models'), L(`ถ้าเปิด ${p.tool} ค้างอยู่ ให้ปิดแล้วเปิดใหม่`, `If ${p.tool} is open, close it and start it again.`)] };
  if (p.tool === 'Codex') { // ไม่สร้าง [profiles.*]: Codex 0.134 ขึ้นไปไม่อ่านแล้ว และหยุดทำงานเมื่อสั่ง --profile ชื่อเดียวกัน · ของเดิมที่เราเคยสร้างลบให้
    const head = `model = ${q(p.model)}\nmodel_provider = "astra"\n`, tail = `\n[model_providers.astra]\nname = "Kyber"\nbase_url = ${q(p.site + '/v1')}\nexperimental_bearer_token = ${q(p.key)}\nwire_api = "responses"\n\n[mcp_servers.kyber]\nurl = ${q(p.site + '/v1/mcp')}\nhttp_headers = { Authorization = ${q('Bearer ' + p.key)} }\n`; // mcp_servers.kyber = ค้นเว็บของ Kyber (src/apisearch.js)
    return { ...o, env: 'CODEX_HOME', def: ['.codex'], sub: ['config.toml'], kind: 'toml', head, tail, fresh: head + tail,
      table: '^\\s*\\[\\[?[^\\[\\],]+\\]\\]?\\s*(#.*)?$', cut: '^\\s*\\[(model_providers\\.astra(\\.[^\\]]+)?|mcp_servers\\.kyber(\\.[^\\]]+)?|profiles\\.astra-[^\\]]+)\\]\\s*(#.*)?$', top: '^\\s*(model|model_provider)\\s*=' };
  }
  const claude = p.tool === 'Claude Code', set = claude
    ? [{ p: ['env', 'ANTHROPIC_BASE_URL'], v: p.site }, { p: ['env', 'ANTHROPIC_AUTH_TOKEN'], v: p.key }, { p: ['env', 'ANTHROPIC_MODEL'], v: p.model },
      { p: ['autoCompactWindow'], v: 200000, keep: 1 }] // ย่อบทสนทนาเองที่ 200K token: ทุกคำขอส่งของเก่าไปด้วย ยิ่งยาวลิมิตยิ่งหมดไว (จุดเดียวกับแอปคอมของเรา: desktop/agent.js) · keep = ผู้ใช้ตั้งไว้แล้วไม่แก้
    : [{ p: ['provider', 'astra'], v: { npm: '@ai-sdk/openai-compatible', name: 'Kyber', options: { baseURL: p.site + '/v1', apiKey: p.key }, models: Object.fromEntries(p.models.map(m => [m, { limit: { context: 160000, output: 32000 } }])) } }, { p: ['model'], v: 'astra/' + p.model },
      { p: ['mcp', 'kyber'], v: { type: 'remote', url: p.site + '/v1/mcp', oauth: false, codemode: false, headers: { Authorization: 'Bearer ' + p.key } } }]; // ค้นเว็บของ Kyber · รูปแบบนี้ใช้ได้ทั้ง OpenCode 1 และ 2 (ลองกับตัวจริงแล้ว) · codemode: false = โมเดลเห็นเป็นเครื่องมือตรง ๆ
  const j = {}; for (const s of set) { let x = j; for (const k of s.p.slice(0, -1)) x = x[k] ||= {}; x[s.p.at(-1)] = s.v; }
  return { ...o, ...(claude ? { env: 'CLAUDE_CONFIG_DIR', def: ['.claude'], sub: ['settings.json'] } : { env: 'XDG_CONFIG_HOME', def: ['.config'], sub: ['opencode', 'opencode.json'] }), kind: 'json', set, fresh: JSON.stringify(j, null, 2) + '\n',
    rx: ['("(?:\\\\.|[^"\\\\])*")|//[^\\n]*|/\\*[\\s\\S]*?\\*/', '("(?:\\\\.|[^"\\\\])*")|,(?=\\s*[}\\]])'] }; // ไฟล์ที่มีคอมเมนต์หรือลูกน้ำเกิน (OpenCode รับได้): ตัดออกก่อนอ่าน
}
// JSON ที่มีแต่ ASCII: PowerShell 5.1 ส่งข้อความไทยเข้าโปรแกรมอื่นเป็น ??? และบางเครื่องอ่านไฟล์ที่โหลดมาผิดรหัส
const ascii = x => JSON.stringify(x).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

// กติกาเดียวกันทุกภาษา: คงค่าอื่นของผู้ใช้ไว้ แก้เฉพาะของ Kyber · สำรองเป็น .bak เฉพาะไฟล์ที่ยังไม่เคยมี Kyber (รันซ้ำจึงไม่ทับต้นฉบับ)
const jsScript = P => `// Kyber setup
const P = ${ascii(P)};
const fs = require('fs'), path = require('path'), os = require('os');
const file = path.join(process.env[P.env] || path.join(os.homedir(), ...P.def), ...P.sub), had = fs.existsSync(file), old = had ? fs.readFileSync(file, 'utf8').replace(/^\\ufeff/, '') : '';
let text, lost = false;
if (P.kind === 'toml') {
  const out = []; let top = true, skip = false;
  for (const l of old.split(/\\r?\\n/)) { if (new RegExp(P.table).test(l)) { top = false; skip = new RegExp(P.cut).test(l); } if (!skip && !(top && new RegExp(P.top).test(l))) out.push(l); }
  const body = out.join('\\n').replace(/^\\n+|\\n+$/g, ''); text = P.head + (body ? body + '\\n' : '') + P.tail;
} else {
  let j = {}; if (old.trim()) try { j = JSON.parse(P.rx.reduce((s, r) => s.replace(new RegExp(r, 'g'), (m, a) => a || ''), old)); } catch (e) { lost = true; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) j = {};
  for (const s of P.set) { let o = j; for (const k of s.p.slice(0, -1)) { if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {}; o = o[k]; } const k = s.p[s.p.length - 1]; if (!s.keep || !(k in o)) o[k] = s.v; }
  text = JSON.stringify(j, null, 2) + '\\n';
}
fs.mkdirSync(path.dirname(file), { recursive: true }); if (had && !old.includes(P.site)) fs.copyFileSync(file, file + '.bak'); fs.writeFileSync(file, text, { mode: 0o600 });
console.log(['', P.ok, '   ' + P.f + file, ...(fs.existsSync(file + '.bak') ? ['   ' + P.bak + file + '.bak'] : []), ...(lost ? ['   ' + P.lost] : []), ...P.tips.map(t => '   ' + t)].join('\\n'));
if (P.none && !(process.env.PATH || '').split(path.delimiter).some(d => d && ['', '.exe', '.cmd', '.bat'].some(x => fs.existsSync(path.join(d, P.bin + x))))) console.log('\\n' + P.none + '\\n   ' + (process.platform === 'win32' ? P.get_win : P.get));
console.log('');
`;
const pyScript = P => `import json, os, re, shutil
P = json.loads(r'''${ascii(P)}''')
f = os.path.join(os.environ.get(P['env']) or os.path.join(os.path.expanduser('~'), *P['def']), *P['sub'])
had = os.path.exists(f); old = open(f, encoding='utf-8-sig').read() if had else ''; lost = False
if P['kind'] == 'toml':
    out, top, skip = [], True, False
    for l in re.split(r'\\r?\\n', old):
        if re.search(P['table'], l): top = False; skip = bool(re.search(P['cut'], l))
        if not skip and not (top and re.search(P['top'], l)): out.append(l)
    body = '\\n'.join(out).strip('\\n'); text = P['head'] + (body + '\\n' if body else '') + P['tail']
else:
    j = {}
    if old.strip():
        s = old
        for r in P['rx']: s = re.sub(r, lambda m: m.group(1) or '', s)
        try: j = json.loads(s)
        except ValueError: lost = True
    if not isinstance(j, dict): j = {}
    for s in P['set']:
        o = j
        for k in s['p'][:-1]:
            if not isinstance(o.get(k), dict): o[k] = {}
            o = o[k]
        if not s.get('keep') or s['p'][-1] not in o: o[s['p'][-1]] = s['v']
    text = json.dumps(j, indent=2, ensure_ascii=False) + '\\n'
os.makedirs(os.path.dirname(f), exist_ok=True)
if had and P['site'] not in old: shutil.copyfile(f, f + '.bak')
with open(f, 'w', encoding='utf-8', newline='\\n') as h: h.write(text)
print('\\n'.join(['', P['ok'], '   ' + P['f'] + f] + (['   ' + P['bak'] + f + '.bak'] if os.path.exists(f + '.bak') else []) + (['   ' + P['lost']] if lost else []) + ['   ' + t for t in P['tips']]))
if P['none'] and not shutil.which(P['bin']): print('\\n' + P['none'] + '\\n   ' + P['get'])
print('')
`;
// Mac / Linux: มี Node ใช้ Node · ไม่มีใช้ Python (Mac ที่ยังไม่ลง Command Line Tools: python3 เป็นแค่ตัวเปิดหน้าต่างติดตั้ง จึงข้าม) · ไม่มีทั้งคู่ sh เขียนไฟล์ใหม่ได้แต่ไม่แก้ไฟล์ที่มีอยู่
const sq = s => `'${String(s).replace(/'/g, `'\\''`)}'`;
const shScript = P => { const Q = { ...P, none: '' }; return `#!/bin/sh
# Kyber setup
umask 077
if command -v node >/dev/null 2>&1; then
node - <<'KYBER_END'
${jsScript(Q)}KYBER_END
curl -fsSL -m 90 ${sq(P.site + '/tools/install.js')} 2>/dev/null | KYBER_LANG=${P.lang} KYBER_SITE=${sq(P.site)} node - || true
elif command -v python3 >/dev/null 2>&1 && { [ "$(uname)" != Darwin ] || xcode-select -p >/dev/null 2>&1; }; then
PYTHONIOENCODING=utf-8 python3 - <<'KYBER_END'
${pyScript(Q)}KYBER_END
else
f="\${${P.env}:-$HOME/${P.def.join('/')}}/${P.sub.join('/')}"
if [ -s "$f" ]; then
printf '\\n%s\\n%s\\n\\n' ${sq(P.hand)} "$f"
cat <<'KYBER_END'
${P.fresh}KYBER_END
exit 1
fi
mkdir -p "$(dirname "$f")" && cat > "$f" <<'KYBER_END'
${P.fresh}KYBER_END
printf '\\n%s\\n   %s%s\\n' ${sq(P.ok)} ${sq(P.f)} "$f"
printf '   %s\\n' ${P.tips.map(sq).join(' ')}
printf '\\n'
fi
if ! command -v ${P.bin} >/dev/null 2>&1; then
if [ -x "$HOME/${P.dir}/${P.bin}" ]; then
case "\${SHELL##*/}" in zsh) r="\${ZDOTDIR:-$HOME}/.zshrc";; bash) r="$HOME/.bashrc"; [ "$(uname)" != Darwin ] || r="$HOME/.bash_profile";; *) r="$HOME/.profile";; esac
if ! grep -qsF '${P.dir}' "$r"; then printf '\\nexport PATH="$HOME/${P.dir}:$PATH"\\n' >> "$r"; printf '%s%s (%s)\\n' ${sq(P.path)} "$HOME/${P.dir}" "$r"; fi
printf '%s\\n\\n' ${sq(P.again)}
else
printf '%s\\n   %s\\n\\n' ${sq(P.none)} ${sq(P.get)}
fi
fi
`; };
// Windows: เขียนให้ PowerShell 5.1 ที่มากับเครื่องรันได้ (ไม่ใช้ Set-Content เพราะใส่ BOM ทำให้โปรแกรมอ่าน JSON ไม่ได้)
// PATH ของผู้ใช้: อ่านและเขียนแบบไม่แปลง %ตัวแปร% ที่มีอยู่ · สั่งตั้งตัวแปรว่างต่อท้าย เพื่อให้ Windows แจ้งหน้าต่างใหม่ว่า PATH เปลี่ยน
const psScript = P => `# Kyber setup
$ErrorActionPreference = 'Stop'
$P = ConvertFrom-Json @'
${ascii(P)}
'@
$b = [Environment]::GetEnvironmentVariable($P.env)
if (-not $b) { $b = $env:USERPROFILE; if (-not $b) { $b = $HOME }; foreach ($x in @($P.def)) { $b = Join-Path $b $x } }
$f = $b; foreach ($x in @($P.sub)) { $f = Join-Path $f $x }
$had = Test-Path -LiteralPath $f; $old = ''; if ($had) { $old = [IO.File]::ReadAllText($f) }
$lost = $false; $obj = [System.Management.Automation.PSCustomObject]
if ($P.kind -eq 'toml') {
  $out = New-Object System.Collections.ArrayList; $top = $true; $skip = $false
  foreach ($l in ($old -split "\`r?\`n")) {
    if ($l -cmatch $P.table) { $top = $false; $skip = $l -cmatch $P.cut }
    if (-not $skip -and -not ($top -and ($l -cmatch $P.top))) { [void]$out.Add($l) }
  }
  $body = ($out -join "\`n").Trim("\`n"); if ($body) { $body += "\`n" }
  $text = $P.head + $body + $P.tail
} else {
  $j = $null
  if ($old.Trim()) {
    $s = $old; foreach ($r in @($P.rx)) { $s = [regex]::Replace($s, $r, { param($m) $m.Groups[1].Value }) }
    try { $j = ConvertFrom-Json $s } catch { $lost = $true }
  }
  if (-not ($j -is $obj)) { $j = New-Object psobject }
  foreach ($s in @($P.set)) {
    $o = $j; $keys = @($s.p); $n = $keys.Count - 1
    for ($i = 0; $i -lt $n; $i++) { $k = $keys[$i]; if (-not ($o.$k -is $obj)) { $o | Add-Member -NotePropertyName $k -NotePropertyValue (New-Object psobject) -Force }; $o = $o.$k }
    if ($o.PSObject.Properties[$keys[$n]]) { if (-not $s.keep) { $o.($keys[$n]) = $s.v } } else { $o | Add-Member -NotePropertyName $keys[$n] -NotePropertyValue $s.v }
  }
  $text = (ConvertTo-Json $j -Depth 50) + "\`n"
}
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $f) | Out-Null
if ($had -and -not $old.Contains($P.site)) { Copy-Item -LiteralPath $f "$f.bak" -Force }
[IO.File]::WriteAllText($f, $text)
Write-Host ''; Write-Host $P.ok -ForegroundColor Green; Write-Host ('   ' + $P.f + $f)
if (Test-Path -LiteralPath "$f.bak") { Write-Host ('   ' + $P.bak + $f + '.bak') }
if ($lost) { Write-Host ('   ' + $P.lost) }
foreach ($t in @($P.tips)) { Write-Host ('   ' + $t) }
if (-not (Get-Command $P.bin -ErrorAction SilentlyContinue)) {
  Write-Host ''; $d = [Environment]::ExpandEnvironmentVariables($P.win_dir)
  if (Test-Path -LiteralPath (Join-Path $d ($P.bin + '.exe'))) {
    try {
      $k = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
      $u = [string]$k.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
      if (([Environment]::ExpandEnvironmentVariables($u) -split ';') -notcontains $d) {
        $k.SetValue('Path', ($u.TrimEnd(';') + ';' + $d).TrimStart(';'), [Microsoft.Win32.RegistryValueKind]::ExpandString)
        [Environment]::SetEnvironmentVariable('KYBER_SETUP', $null, 'User')
        Write-Host ($P.path + $d)
      }
    } catch { Write-Host ('PATH += ' + $d) }
    Write-Host $P.again
  } else { Write-Host $P.none; Write-Host ('   ' + $P.get_win) }
}
if (Get-Command node -ErrorAction SilentlyContinue) {
  $env:KYBER_LANG = $P.lang; $env:KYBER_SITE = $P.site
  try { Invoke-RestMethod ($P.site + '/tools/install.js') -TimeoutSec 90 | node - } catch { }
  $env:KYBER_LANG = $null; $env:KYBER_SITE = $null
}
Write-Host ''
`;
