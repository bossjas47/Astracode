// Kyber: หน้า API นักพัฒนา, ติดต่อเรา, บล็อก, สถานะระบบ, ใบเสร็จ
const pre = code => `<div class="code"><div class="code-h"><span>${code[0]}</span><button class="cp-code">Copy</button></div><pre><code>${esc(code[1])}</code></pre></div>`;
const bindCopy = () => app.querySelectorAll('.cp-code').forEach(b => b.onclick = () => copy(b.closest('.code').querySelector('code').textContent, b));
// Kyber 4 ledger: heading column left, content right
const k4Sec = (h, sub, body, at = '') => `<section class="k4-sec k4-t"${at}><div><h2 class="k4-h2">${h}</h2>${sub ? `<div class="k4-sub">${sub}</div>` : ''}</div><div>${body}</div></section>`;

// หน้าสาธารณะ: คนที่ยังไม่ล็อกอินได้แถบหัว/ท้ายแบบ 4.0 (k4Head/k4Foot ใน app.js) · ล็อกอินแล้วใช้แถบข้างเดิม

// ---------- API สำหรับนักพัฒนา ----------
// ใกล้เต็ม/เต็ม/เงินใกล้หมด: บอกก่อนงานใน Codex หรือ Claude Code หยุดกลางทาง
const devNote = keys => {
  if (!me || !keys?.length) return '';
  const u = me.usage || {}, most = limMost(u), p = me.plan?.api_limit ? most.pct : 0, at = most.reset, over = me.wallet_overflow && me.balance >= 1;
  const box = (cls, text, btn) => `<div class="dv-note ${cls}" role="status"><span>${text}</span>${btn ? `<a class="btn blue sm" href="/plans?topup=1&amt=100">${btn}</a>` : ''}</div>`;
  if (p >= 100) return box('full', L4(`<b>${most.k === 'mo' ? 'ลิมิตแพลน' : limName(most.k)}เต็มแล้ว</b>${at ? ` · รีเซ็ต ${when(at)}` : ''}${over ? ` · กำลังใช้เครดิตต่อ (฿${baht(me.balance)})` : ''}`, `<b>${most.k === 'mo' ? 'Your plan limit' : limName(most.k)} is full</b>${at ? ` · resets ${when(at)}` : ''}${over ? ` · using your credit (฿${baht(me.balance)})` : ''}`), over ? '' : L4('ใช้เครดิตต่อ', 'Keep going with credit'));
  if (p >= 80) return box('hi', L4(`<b>ใช้ลิมิตแพลนไป ${Math.floor(p)}%</b>${at ? ` · รีเซ็ต ${when(at)}` : ''}`, `<b>${Math.floor(p)}% of your plan limit used</b>${at ? ` · resets ${when(at)}` : ''}`), over ? '' : L4('เตรียมเครดิตไว้', 'Add credit'));
  if (!me.plan?.api_limit && me.balance < 20) return box(me.balance < 1 ? 'full' : 'hi', L4(`<b>เครดิตเหลือ ฿${baht(me.balance)}</b> · API หยุดเมื่อเงินหมด`, `<b>฿${baht(me.balance)} of credit left</b> · the API stops at zero`), L4('เติมเงิน', 'Top up'));
  return '';
};
PAGES.developers = async () => {
  await Promise.all([k4Need(), UI1 && v1Need()]); const V = UI1 && window.V1P;
  const [pr, keys, kstats] = await Promise.all([api('/pricing'), me ? api('/keys') : null, me ? api('/keys/stats').catch(() => []) : []]);
  const base = location.origin + '/v1', slug = n => n.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');
  const m1 = pr.models.find(isPick) || pr.models[0], first = m1 ? slug(m1.name) : 'model-name';
  // โมเดลที่ใช้ได้จริงของผู้ใช้ (ล็อกอิน) · wallet = หักจากเครดิตไม่ใช้ลิมิตแพลน (โมเดลนอกแพลน / Uncen)
  const cms = (me ? pickOrder(me.models).filter(m => !m.locked && !['image', 'embedding'].includes(m.provider)) : pr.models).map(m => ({ name: m.name, slug: slug(m.name), wallet: !!m.wallet, pick: isPick(m) })); // ตามแพลนจริง: Uncen ที่อยู่ในแพลนหักลิมิตแพลนเหมือนโมเดลอื่น (เดิมติดป้าย Wallet ทุกตัว)
  const planMs = cms.filter(m => !m.wallet), pick0 = (planMs.find(m => /sonnet 5\.5/i.test(m.name)) || planMs[0] || cms[0])?.slug || first;
  let tab = me ? 'keys' : 'connect', ctool = 'Codex', cmodel = pick0, cos = /Win/i.test(navigator.platform || navigator.userAgent) ? 'win' : 'unix', setupRes = null;
  const canUse = !!me && (me.plan.paid || me.balance >= 1);
  const fld = (label, val, id = '') => `<label>${label}</label><div class="row" style="flex-wrap:nowrap"><input readonly value="${esc(val)}" ${id ? `id="${id}"` : ''} data-select><button type="button" class="btn out sm" data-cp="${esc(val)}">Copy</button></div>`;
  const TOOLS = { // วิธีใส่ค่าในแต่ละโปรแกรม: k = key (หรือ placeholder), m = model id
    'Cline / Roo': (k, m) => ['ตั้งค่าใน VS Code', `API Provider: OpenAI Compatible\nBase URL: ${base}\nAPI Key: ${k}\nModel ID: ${m}`],
    'OpenBot': (k, m) => ['แอป OpenBot → Add custom provider', `Base URL: ${base}\nAPI key: ${k}\nModels → Add model\n  ช่องซ้าย (Model ID): ${String(m).replace(/\./g, '-')}\n  ช่องขวา (ชื่อที่แสดง): ตั้งชื่ออะไรก็ได้\nHeaders: ไม่ต้องใส่ ถ้ามีแถวว่างให้กด X ลบออก (แถวว่างทำให้กดบันทึกไม่ได้)\n\nช่อง Model ID ใช้ตัวพิมพ์เล็กกับขีด - เท่านั้น ห้ามเว้นวรรคและห้ามมีจุด (OpenBot ไม่รับจุด เช่น 6.2 ให้พิมพ์ 6-2)`],
    'Cursor': (k, m) => ['Settings → Models', `เปิด "Override OpenAI Base URL" ใส่: ${base}\nOpenAI API Key: ${k}\nกด "+ Add model" ใส่: ${m}`],
    'Claude Code': (k, m) => ['terminal', `export ANTHROPIC_BASE_URL=${location.origin}\nexport ANTHROPIC_AUTH_TOKEN=${k}\nexport ANTHROPIC_MODEL=${m}\nclaude`],
    'Codex': (k, m) => ['~/.codex/config.toml (Windows: C:\\Users\\ชื่อ\\.codex\\config.toml) · ใส่ key ตรงๆ ไม่ต้องตั้งตัวแปร · แก้แล้วปิด Codex ให้หมดแล้วเปิดใหม่', `model = "${m}"\nmodel_provider = "astra"\n\n[model_providers.astra]\nname = "Kyber"\nbase_url = "${base}"\nexperimental_bearer_token = "${k}"\nwire_api = "responses"\n\n# ${L4('สลับโมเดล', 'Switch model')}: codex -m ${cms.find(x => x.slug !== m)?.slug || m}`],
    'OpenCode': (k, m) => ['opencode.json', `{\n  "provider": {\n    "astra": {\n      "npm": "@ai-sdk/openai-compatible",\n      "options": { "baseURL": "${base}", "apiKey": "${k}" },\n      "models": { "${m}": { "limit": { "context": 160000, "output": 32000 } } }\n    }\n  }\n}`],
    'Python': (k, m) => ['python (pip install openai)', `from openai import OpenAI\n\nclient = OpenAI(base_url="${base}", api_key="${k}")\nr = client.chat.completions.create(\n    model="${m}",\n    messages=[{"role": "user", "content": "สวัสดี"}],\n)\nprint(r.choices[0].message.content)`],
    'JavaScript': (k, m) => ['node (npm i openai)', `import OpenAI from "openai";\n\nconst client = new OpenAI({ baseURL: "${base}", apiKey: "${k}" });\nconst r = await client.chat.completions.create({\n  model: "${m}",\n  messages: [{ role: "user", content: "สวัสดี" }],\n});\nconsole.log(r.choices[0].message.content);`],
    'curl': (k, m) => ['curl', `curl ${base}/chat/completions \\\n  -H "Authorization: Bearer ${k}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"${m}","messages":[{"role":"user","content":"สวัสดี"}]}'`],
  };
  const draw = (newKey = '') => {
    pubPage('/developers', `<div class="wrap k4-pg k4-dev k4m k4m-dev k4d">${V ? V.apiTop({ base, model: pick0, stats: me ? kstats : [] }) : `<section class="k4d-hero"><div><p class="k4d-eye"><span aria-hidden="true">{ }</span> Kyber API · by Hypatia</p><h1>One API for every <em>frontier model.</em></h1>
      <p class="k4-lead">Call every model through an OpenAI-style API. It works right away with OpenAI-compatible SDKs and tools, and you pay as you go from your credit.</p>
      <div class="k4-copy"><span>${esc(base)}</span><button type="button" data-cp="${esc(base)}">Copy</button></div>
      <div class="k4d-act"><a class="k-btn primary" href="${me ? '#' : '/login?next=/developers'}"${me ? ' data-goto="keys"' : ''}>Get an API key ${k4i('arrow')}</a><a class="k-btn secondary" href="/pricing">See model prices</a></div>
      <p class="k4d-fine">Change the base URL and keep the code you already have.</p></div>
      <div class="k4 k4m-art k4d-art" aria-hidden="true">${k4Art('horizon')}<div class="k4d-term"><div class="k4d-term-h">&gt;_ curl</div><pre>$ curl ${esc(base)}/chat/completions \\
  -H <i>"Authorization: Bearer sk-astra-..."</i> \\
  -d <i>'{"model":"${esc(pick0)}", ...}'</i></pre></div></div></section>`}
      <div class="seg devtabs" role="tablist">${[['keys', 'API Key ของฉัน'], ...(me ? [['live', 'Live']] : []), ['connect', 'เชื่อมต่อโปรแกรม'], ['docs', 'คู่มือและราคา']].map(([k, l]) => `<button type="button" role="tab" data-dt="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${devNote(keys)}
      <div data-pane="keys" ${tab === 'keys' ? '' : 'hidden'}>${me ? `
        ${k4Sec('API Key ของฉัน', `<p><span class="k4-badge ${canUse ? 'ok' : 'warn'}">${canUse ? 'พร้อมใช้ API' : 'ยังใช้ API ไม่ได้'}</span></p>
          <p>${me.plan.api_limit ? L4(`หักจาก<b>ลิมิตแพลน ${esc(me.plan.name)}</b> ก่อน (${limRounds(me.usage).map(r => `${limName(r.k)} ${r.pct}%`).join(' · ')}) ลิมิตเต็มแล้วหักจากเครดิต`, `Uses your <b>${esc(me.plan.name)} plan limit</b> first (${limRounds(me.usage).map(r => `${limName(r.k)} ${r.pct}%`).join(', ')}), then your credit once it is full`) : L4('หักจาก<b>เครดิต</b>ตามที่ใช้จริง', 'Paid from your <b>credit</b> for what you use')} · ${L4('เครดิตคงเหลือ', 'Credit left')} <b>฿${baht(me.balance)}</b></p>
          ${canUse ? '' : '<p>เติมเครดิตอย่างน้อย ฿1 หรือสมัครแพลนที่รองรับ API ก่อน</p>'}<a class="btn out sm k4-side" href="/plans?topup=1">เติมเครดิต</a>`, `
        ${newKey ? `<div class="dv-new">${h3k('API Key ใหม่ของคุณ')}<p class="warn" style="margin:0 0 8px">คัดลอกเก็บไว้ตอนนี้ ระบบจะไม่แสดงอีก</p>
          ${fld('API Key', newKey, 'nk')}${fld('Base URL', base)}<p class="muted" style="font-size:13px;margin:6px 0 0">ใส่ 2 ค่านี้ในโปรแกรมที่ใช้ แล้วเลือกโมเดล · ดูวิธีใส่ในแต่ละโปรแกรมที่แท็บ <a href="#" data-goto="connect">เชื่อมต่อโปรแกรม</a></p></div>` : ''}
          ${canUse ? `<form id="kf" class="stack-m"><input name="name" placeholder="ตั้งชื่อ key เช่น cline, my-app" maxlength="40" aria-label="ชื่อ key"><button class="btn blue">+ สร้าง API Key</button></form>
            <details><summary>ตัวเลือกเพิ่ม</summary><label style="margin-top:0">อายุ key</label><select name="days" form="kf" style="width:auto;margin-bottom:12px"><option value="0">ไม่หมดอายุ</option><option value="7">7 วัน</option><option value="30">30 วัน</option><option value="90">90 วัน</option></select></details><div class="err" id="ke"></div>` : ''}
          ${keys.length ? `<div class="klist">${keys.map(k => `<div class="krow"><div class="kinfo"><b>${esc(k.name)}</b><code>${esc(k.prefix)}…</code><span class="muted">เดือนนี้ ฿${money(k.spent)}${k.budget != null ? ` / งบ ฿${baht(k.budget)}` : ''} · ใช้ล่าสุด ${k.last_used ? when(k.last_used) : 'ยังไม่เคยใช้'}</span></div>
            <div class="kbtn"><button type="button" class="btn out sm" data-ks="${k.id}">ตั้งค่า</button><button type="button" class="btn out sm" data-lg="${k.id}">ประวัติ</button><button type="button" class="btn out sm danger" data-rk="${k.id}" aria-label="ลบ key ${esc(k.name)}">ลบ</button></div></div>`).join('')}</div>` : '<p class="k4-note">ยังไม่มี key กดสร้างด้านบนได้เลย</p>'}
          ${kstats.length && !V ? `<h3 class="k4-sh">ยอดใช้ API 14 วันล่าสุด</h3><div class="ubars">${kstats.map(r => { const mx = Math.max(...kstats.map(x => x.n), 1); return `<div class="ubar" title="${r.d}: ${r.n} ครั้ง · ฿${baht(r.spent)}"><i style="height:${Math.max(4, Math.round(r.n / mx * 100))}%"></i><span>${r.d.slice(8)}</span></div>`; }).join('')}</div>` : ''}
          <details style="margin-top:20px"><summary>แจ้งเตือนผ่าน Webhook (ไม่บังคับ)</summary><form id="whf" class="row stack-m" style="flex-wrap:nowrap;margin-bottom:12px"><input name="webhook_url" type="url" value="${esc(me.webhook_url || '')}" placeholder="https://... แจ้งเมื่อ key ใช้งบถึง 80% และ 100%" aria-label="Webhook URL"><button class="btn out sm">Save</button></form></details>`)}
        ${k4Sec('ทดสอบ API (Playground)', '', `<form id="pg" class="form2">
          <div><label>API Key</label><input id="pgk" placeholder="sk-astra-..." value="${esc(newKey)}" required></div>
          <div><label>โมเดล</label><select id="pgm">${pr.models.map(m => `<option value="${esc(slug(m.name))}">${esc(m.name)} (${esc(slug(m.name))})</option>`).join('')}</select></div>
        </form>
        <label for="pgt">ข้อความทดสอบ</label><div class="row" style="flex-wrap:nowrap"><input id="pgt" value="สวัสดี ตอบสั้นๆ 1 ประโยค"><button type="button" class="btn blue sm" id="pgrun">Test</button></div>
        <div id="pgo" class="muted" style="margin-top:10px;font-size:13px"></div>`)}
        ${k4Sec('Kyber Harness', 'Windows · Linux', `<p class="k4-tx">เว็บนี้ในหน้าต่างแอป ล็อกอินบัญชีเดียวกัน แล้วให้ AI แก้ไฟล์จริงในเครื่อง (โหมด Code → โฟลเดอร์ในเครื่อง) รันคำสั่ง และคุมโปรแกรมอย่าง Blender ผ่าน MCP (แชต → + → ใช้คอมเครื่องนี้)</p><div class="k4-cta" style="margin-top:20px"><a class="btn blue sm" href="/download/desktop">Windows (.exe)</a><a class="btn out sm" href="/download/desktop?os=linux">Linux (.AppImage)</a><a class="btn out sm" href="/download/cli">CLI (เทอร์มินัล / VS Code)</a></div><p class="k4-note">ยังไม่เซ็นรับรอง · Windows เตือน: More info → Run anyway · Linux: chmod +x แล้วเปิด · ติดตั้งแล้วอัปเดตเอง · เปิดแอปแล้วกด <a href="astracode://open?path=/chat">เปิดในแอป</a>${L4(' ได้', '')}</p>`)}`
        : k4Sec('API Key ของฉัน', '', '<p class="k4-tx">เข้าสู่ระบบเพื่อสร้าง API key</p><div class="k4-cta" style="margin-top:20px"><a class="btn blue" href="/login?next=/developers">Log in</a></div>')}</div>
      <div data-pane="live" ${tab === 'live' ? '' : 'hidden'}>${k4Sec('Live', '', '<div id="livebox"><p class="muted">กำลังโหลด…</p></div>')}</div>
      <div data-pane="connect" ${tab === 'connect' ? '' : 'hidden'}>${k4Sec(L4('ต่อกับโปรแกรมใน 3 ขั้น', 'Connect a tool in three steps'), L4('เลือกโปรแกรมและโมเดล คำสั่งด้านล่างเปลี่ยนตามทันที', 'Pick your tool and a model. The snippet updates as you choose.'), `
        <div class="cstep"><b>1</b><span>เลือกโปรแกรม</span></div>
        <div class="vchips" id="ctools">${Object.keys(TOOLS).map(t => `<button type="button" data-ct="${t}" class="${t === ctool ? 'on' : ''}">${t}</button>`).join('')}</div>
        <div class="cstep"><b>2</b><span>เลือกโมเดลหลัก</span></div>
        <div class="vchips k4d-ms" id="cmchips">${leadModels(planMs.length ? planMs : cms, 6).map(m => `<button type="button" data-cm="${esc(m.slug)}" class="${m.slug === cmodel ? 'on' : ''}">${k4Logo(m.name)}${esc(m.name)}</button>`).join('')}</div>
        <select id="cm" aria-label="โมเดลหลัก"${cms.length > 6 ? '' : ' hidden'}>${planMs.length ? `<optgroup label="ใช้ลิมิตแพลน">${planMs.map(m => `<option value="${esc(m.slug)}" ${m.slug === cmodel ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</optgroup>` : ''}${cms.some(m => m.wallet) ? `<optgroup label="หักจากเครดิต (นอกแพลน / Uncen)">${cms.filter(m => m.wallet).map(m => `<option value="${esc(m.slug)}" ${m.slug === cmodel ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</optgroup>` : ''}</select>
        <div id="cmwarn"></div>
        <div class="cstep"><b>3</b><span>ติดตั้ง</span></div>
        <div id="csnip"></div>`)}</div>
      <div data-pane="docs" ${tab === 'docs' ? '' : 'hidden'}>
      ${k4Sec('เริ่มใช้', `Base URL: <code>${esc(base)}</code> · ส่ง key ใน header <code>Authorization: Bearer sk-astra-...</code>`, `
        ${pre(['curl', `curl ${base}/chat/completions \\\n  -H "Authorization: Bearer $ASTRA_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"${first}","messages":[{"role":"user","content":"สวัสดี"}]}'`])}
        ${pre(['python', `from openai import OpenAI\n\nclient = OpenAI(base_url="${base}", api_key="sk-astra-...")\nr = client.chat.completions.create(\n    model="${first}",\n    messages=[{"role": "user", "content": "สวัสดี"}],\n    stream=True,\n)\nfor chunk in r:\n    print(chunk.choices[0].delta.content or "", end="")`])}
        ${pre(['javascript', `import OpenAI from "openai";\n\nconst client = new OpenAI({ baseURL: "${base}", apiKey: process.env.ASTRA_KEY });\nconst r = await client.chat.completions.create({\n  model: "${first}",\n  messages: [{ role: "user", content: "สวัสดี" }],\n});\nconsole.log(r.choices[0].message.content);`])}`)}
      ${k4Sec('โมเดลและราคา', 'ราคาเป็นบาทต่อ 1M token · ส่ง <code>reasoning_effort</code> = low / high / max เพื่อให้โมเดลที่รองรับคิดก่อนตอบ', `
        <div class="tw"><table class="tbl"><tr><th>model</th><th>Input</th><th>Output</th><th>Cache</th></tr>${pr.models.map(m => `<tr><td><code>${esc(slug(m.name))}</code>${m.promo ? ` <span class="pill sale">-${m.promo.pct}%</span>` : ''}${m.long ? `<br><small class="muted">input ตั้งแต่ ${m.long.k}K token ต่อคำขอ: Input/Cache ×${m.long.in} · Output ×${m.long.out}</small>` : ''}</td>${['in', 'out', 'cache'].map(k => `<td>${m.promo ? `<s class="muted">฿${money(m.promo[k])}</s> ` : ''}฿${money(m[k])}</td>`).join('')}</tr>`).join('')}</table></div>`)}
      ${k4Sec('OpenDex API', `Run and configure your Dexes from your own code · spec: <a href="${esc(base)}/dex/openapi.json"><code>/v1/dex/openapi.json</code></a>`, `
        <p class="k4-tx">The same key works for OpenDex. Each call acts as you, with your plan, each Dex's daily cap, job caps and approval rules. Anything that changes or sends data still waits for your approval in OpenDex unless a rule you set allows it. Limit: 120 requests a minute per key.</p>
        ${pre(['curl', `# list your Dexes\ncurl ${base}/dex -H "Authorization: Bearer $ASTRA_KEY"\n\n# give a Dex a task\ncurl ${base}/dex/12/run \\\n  -H "Authorization: Bearer $ASTRA_KEY" -H "Content-Type: application/json" \\\n  -d '{"text":"Summarise new issues from today"}'\n\n# read its thread\ncurl ${base}/dex/12/thread -H "Authorization: Bearer $ASTRA_KEY"`])}
        ${pre(['javascript', `// Verify an outbound event (Dex → your endpoint)\nimport { createHmac, timingSafeEqual } from "node:crypto";\nconst t = req.headers["x-dex-time"], id = req.headers["x-dex-id"];\nconst want = "sha256=" + createHmac("sha256", SECRET).update(t + "." + id + "." + rawBody).digest("hex");\nconst ok = Math.abs(Date.now() / 1000 - t) < 300 && timingSafeEqual(Buffer.from(want), Buffer.from(req.headers["x-dex-signature"]));`])}`)}
      ${k4Sec('Kyber Boost', '', `
        <p class="k4-tx">เปิดต่อ key ได้ที่แท็บ API Key ของฉัน → ตั้งค่า → Kyber Boost เมื่อเปิด ระบบจะต่อท้าย system prompt ของคุณด้วยกฎการทำงาน เช่น บอกวันที่ปัจจุบัน ให้คิดทีละขั้นก่อนตอบเรื่องคำนวณและโค้ด และให้ทำตามที่ขอเท่านั้น คำสั่งใน system prompt ของคุณยังมีลำดับสำคัญกว่าเสมอ</p>
        <p class="k4-tx">ถ้าข้อความผู้ใช้เป็นงานออกแบบหน้าเว็บหรือภาพ ระบบจะเพิ่มแนวทางการออกแบบให้อัตโนมัติ ข้อความที่ต่อท้ายยาวประมาณ 700 ตัวอักษรในงานทั่วไป และประมาณ 3,200 ตัวอักษรเมื่อเป็นงานออกแบบ คิดเป็น input token ตามราคาปกติ ไม่ต้องแก้โค้ดฝั่งคุณ</p>`)}
      ${k4Sec('ตัวอย่างอื่นๆ', 'สร้างรูป, JSON mode, tools และพารามิเตอร์ที่รองรับ', `
        <p class="k4-tx">สร้างรูป (<code>POST /v1/images/generations</code>): ใช้ได้กับโมเดลประเภทสร้างรูปเท่านั้น คิดเงินต่อรูป ตอบกลับเป็น <code>b64_json</code> (หรือ <code>url</code> ถ้าผู้ให้บริการส่งลิงก์มา) รองรับ <code>n=1</code>, <code>size</code>, <code>quality</code></p>
        ${pre(['curl', `curl ${base}/images/generations \\\n  -H "Authorization: Bearer $ASTRA_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"IMAGE_MODEL","prompt":"a red fox in the snow","size":"1024x1024"}'`])}
        <p class="k4-tx" style="margin-top:24px">JSON mode, tools และพารามิเตอร์ที่รองรับ: <code>temperature</code> (0–2), <code>top_p</code> (0–1), <code>presence_penalty</code> / <code>frequency_penalty</code> (-2–2), <code>seed</code>, <code>stop</code> (สูงสุด 4), <code>max_tokens</code>, <code>response_format</code> (<code>json_object</code> / <code>json_schema</code>), <code>tools</code> + <code>tool_choice</code>, <code>reasoning_effort</code>, <code>stream</code> (usage อยู่ใน chunk สุดท้ายเสมอ) · โมเดลที่กำลังคิด (ใส่ <code>reasoning_effort</code>) จะไม่รับ <code>temperature</code>/<code>top_p</code>/<code>stop</code> และโมเดลที่ไม่รองรับ JSON mode โดยตรงจะได้คำสั่งให้ตอบเป็น JSON แทน ค่าผิดรูปแบบตอบ 400</p>
        ${pre(['python', `r = client.chat.completions.create(\n    model="${first}",\n    messages=[{"role": "user", "content": "List 3 fruits as JSON"}],\n    response_format={"type": "json_object"},\n    temperature=0.2,\n    seed=7,\n)\nprint(r.choices[0].message.content)`])}`)}
      ${k4Sec('เครื่องมือที่ใช้ได้เลย', '', `
        <p class="k4-tx">นอกจาก <code>/v1/chat/completions</code> ยังรองรับ <code>POST /v1/responses</code> (OpenAI Responses API), <code>POST /v1/messages</code> + <code>/v1/messages/count_tokens</code> (Anthropic Messages API ใช้กับ Claude Code และ SDK ของ Anthropic ได้ ส่ง key ทาง <code>x-api-key</code> หรือ <code>Authorization</code>), <code>POST /v1/embeddings</code> (เมื่อแอดมินเปิดโมเดลเวกเตอร์) และ <code>GET /v1/usage?days=30</code> (ประวัติรายวันและแยกโมเดล)</p>
        <p class="k4-tx">${L4('ชุดเครื่องมือในเครื่อง สำหรับ Claude Code, Codex และ OpenCode ที่ต่อกับ Kyber แล้ว: รันคำสั่งเดียว (ต้องมี Node 18 ขึ้นไป) AI จะเปลี่ยนชื่อทั้งโปรเจกต์ในคำสั่งเดียว รันเฉพาะเทสต์ที่เกี่ยว และดูค่าจริงของตัวแปรตอนโค้ดพังได้ งานพวกนี้ทำในเครื่องคุณ AI เห็นเฉพาะผลที่เครื่องมือตอบ และโปรแกรมจะถามคุณก่อนใช้เครื่องมือที่แก้ไฟล์หรือรันคำสั่ง', 'The local tool set, for Claude Code, Codex and OpenCode that already use Kyber: run one command (needs Node 18 or later). The AI can then rename across the whole project in one call, run only the tests that belong to a change, and see the real values of variables where the code breaks. This work stays on your computer, the AI sees only what a tool answers, and the program asks you before it uses a tool that changes files or runs commands.')}</p>
        ${pre(['mac / linux', `curl -fsSL ${location.origin}/tools/install.js | node -`])}
        ${pre(['windows', `powershell -c "irm ${location.origin}/tools/install.js | node -"`])}
        <ul class="k4-ls">${[
    ['change_all', 'เปลี่ยนชื่อ ย้ายไฟล์ หรือแทนข้อความทั้งโปรเจกต์ โดยตามสาย import และบอกที่ที่ตั้งใจไม่แตะ', 'renames, moves or replaces across the project, follows the imports and lists what it left alone'],
    ['run_tests', 'รันเฉพาะเทสต์ของไฟล์ที่แก้ แล้วแยกให้ว่าอะไรพังเพราะการแก้ครั้งนี้', 'runs only the tests of the changed files and separates what this change broke'],
    ['debug_run', 'รันจุดที่พังแล้วบอกค่าของตัวแปรตรงบรรทัดนั้น ไม่ต้องใส่ print เอง (Node และ Python)', 'runs the failing code and shows the values of the variables at that line, without adding prints (Node and Python)'],
    ['check_done', 'แยกคำสั่งของคุณเป็นข้อ แล้วรันหลักฐานของแต่ละข้อก่อนบอกว่าเสร็จ', 'splits your request into points and runs a proof for each one before saying it is done'],
    ['project_notes', 'จดว่างานถึงไหน ตกลงอะไรไว้ และเหลืออะไร เปิดแชตใหม่หรือย้ายจาก Claude Code ไป Codex ก็ทำต่อได้', 'keeps where the work is, what was decided and what is left, so a new chat, or Codex after Claude Code, can go on'],
    ['find_break', 'ไล่หาว่าโค้ดพังตั้งแต่ commit ไหน ในสำเนาแยกจากงานของคุณ', 'finds the commit that broke something, in a copy apart from your work'],
    ['race_check', 'ส่งคำขอเดิมพร้อมกันหลายสิบครั้งเข้าเซิร์ฟเวอร์ในเครื่อง หาการจองซ้ำและตัดเงินซ้ำ', 'sends the same request many times at once to a server on your computer to find double bookings and double payments'],
    ['try_ways', 'ลองแก้ 2 ถึง 4 แบบในสำเนา แล้วเก็บแบบที่เทสต์ผ่าน ใช้เมื่อคุณสั่งเท่านั้น', 'tries 2 to 4 fixes in copies and keeps the one that passes, only when you ask for it'],
    ['reach_goal', 'ปรับจนถึงตัวเลขที่ตั้ง เช่น บิลด์ต่ำกว่า 10 วินาที วัดทุกรอบ เก็บรอบที่ดีที่สุด และหยุดเมื่อครบจำนวนรอบที่คุณให้', 'improves something until a number is reached, such as a build under 10 seconds: measures every round, keeps the best one and stops at the number of rounds you allow'],
    ['same_results', 'ย้ายโค้ดไปอีกภาษา เช่น PHP เป็น Node โดยบันทึกผลของระบบเก่าไว้ แล้วเทียบของใหม่ทีละกรณีจนตรงกัน', 'moves code to another language, such as PHP to Node: records what the old program answers and compares the new one case by case until they match'],
    ['recipes', 'จำวิธีแก้ที่ตรวจแล้วว่าผ่าน เจออาการเดิมอีกก็หยิบมาใช้ได้ทุกโมเดล เห็นเฉพาะบัญชีคุณ ดูและลบได้ที่หน้าความจำ', 'keeps a fix that passed its check, so any model can use it when the same trouble comes back. Only your account sees it; view and delete it on the Memory page'],
    ['test_gaps', 'หาโค้ดที่ยังไม่มีเทสต์ตัวไหนรันถึง พอเขียนเทสต์แล้วก็ลองทำโค้ดพังทีละจุดในสำเนา ดูว่าเทสต์จับได้ไหม', 'finds the code no test reaches, then breaks the code on purpose in a copy to see whether the new tests notice'],
    ['upgrade_packages', 'อัปเกรดแพ็กเกจทีละตัว รันเทสต์หลังแต่ละตัว ตัวที่ทำพังถอยกลับให้พร้อมบอกสาเหตุ', 'upgrades packages one at a time, runs the tests after each, and rolls back the one that breaks, with the reason'],
    ['setup_project', 'ทำโปรเจกต์ที่โหลดมาให้รันได้: หารุ่นของภาษา ลงแพ็กเกจ ทำไฟล์ตั้งค่าและฐานข้อมูลในเครื่อง แล้วลองเปิดหน้าเว็บจริง', 'makes a downloaded project run: finds the right version, installs packages, makes the settings file and a database on your computer, then opens the page'],
    ['remove_unused', 'หาไฟล์ ฟังก์ชัน และแพ็กเกจที่ไม่มีใครใช้ เอาออกทีละชุดพร้อมรันเทสต์ ตัวที่ทำพังใส่กลับให้ และย้อนทั้งหมดได้', 'finds files, functions and packages nobody uses, takes them out in batches with the tests running, puts back what breaks, and can undo it all'],
    ['webhook_box', 'รับ webhook จาก LINE หรือระบบจ่ายเงินด้วยที่อยู่จริง แล้วส่งต่อเข้าเซิร์ฟเวอร์ในเครื่องคุณพร้อมลายเซ็นเดิม', 'receives webhooks from LINE or a payment system at a real address and passes them on to the server on your computer, signature included'],
    ['api_docs', 'เขียนคู่มือ API จากเซิร์ฟเวอร์ที่รันอยู่ในเครื่อง เรียกเฉพาะเส้นทางที่อ่านข้อมูล และแทนชื่อกับเบอร์ของคนด้วยตัวอย่าง', 'writes the API manual from the server on your computer, calls only routes that read, and replaces names and phone numbers of people with examples'],
  ].map(([n, th, en]) => `<li><code>${n}</code> ${L4(th, en)}</li>`).join('')}</ul>
        <p class="k4-tx">${L4('ชุดนี้มีเครื่องมือออนไลน์ข้างล่างมาด้วย เครื่องมือที่ต้องใช้เบราว์เซอร์ของเราจะส่งโฟลเดอร์มาเฉพาะตอนที่เรียกใช้ ถ้าจะถอดออก ให้รันคำสั่งเดิมโดยตั้ง <code>KYBER_REMOVE=1</code> ก่อน <code>node</code>', 'The set also brings the online tools below. The ones that need our browser send the folder only when they are used. To take it out, run the same command with <code>KYBER_REMOVE=1</code> set before <code>node</code>.')}</p>
        <p class="k4-tx">${L4(`เครื่องมือออนไลน์ สำหรับ Cline และโปรแกรมอื่นที่รับ MCP แบบ HTTP: ต่อมาที่ <code>${base}/mcp</code> ใส่ header <code>Authorization: Bearer sk-astra-...</code> ทุกตัวไม่คิดเงินเพิ่ม มีเพดานต่อชั่วโมงต่อ key ส่วน WebSearch ใน Claude Code ใช้ได้โดยไม่ต้องตั้งอะไร`, `The online tools, for Cline and any other program that takes MCP over HTTP: connect to <code>${base}/mcp</code> with the header <code>Authorization: Bearer sk-astra-...</code>. None of them costs extra, and each key has an hourly limit. WebSearch in Claude Code works without any setup.`)}</p>
        <ul class="k4-ls">${[
    ['web_search, web_fetch', 'ค้นเว็บและอ่านหน้าเว็บ', 'search the web and read a page'],
    ['find_fix', 'เอาข้อความ error ไปหาปัญหาเดียวกันที่มีคนแก้แล้วใน GitHub, Stack Overflow และคู่มือ โดยดูรุ่นที่ใช้อยู่ก่อน', 'takes an error message and looks for the same problem, already solved, on GitHub, Stack Overflow and in the docs, for the version in use first'],
    ['version_docs', 'เปิดคู่มือของแพ็กเกจให้ตรงรุ่น และบอกว่าอัปรุ่นแล้วอะไรจะพัง', 'reads the docs of a package for the exact version, and lists what an upgrade breaks'],
    ['check_package', 'เช็กว่าแพ็กเกจ npm หรือ PyPI มีจริงและรุ่นล่าสุดคืออะไร', 'checks that an npm or PyPI package exists and what its latest version is'],
    ['see_page', 'เปิดหน้าเว็บจริงแล้วได้รูปจอคอม มือถือ และ error ของหน้า', 'opens a page in a real browser and returns pictures for PC and phone plus its errors'],
    ['use_page', 'กดปุ่ม กรอกฟอร์ม และไปทีละขั้นเหมือนคนใช้ แล้วบอกว่าติดตรงไหน ใช้กับเว็บของคุณเองเท่านั้นและไม่กดจ่ายเงิน', 'clicks, fills in forms and goes step by step like a visitor, then says where it got stuck. Only on your own sites, and it never pays'],
    ['match_picture', 'เทียบหน้าเว็บกับรูปต้นแบบ ให้คะแนนความเหมือนและบอกจุดที่ต่าง', 'compares a page with a design picture, gives a likeness score and lists the differences'],
    ['check_security', 'หาคีย์ที่หลุด ช่องฉีดคำสั่งฐานข้อมูล และหน้าที่ลืมล็อกในโค้ด', 'looks for leaked keys, database injection and pages left unlocked in your code'],
    ['code_map', 'บอกว่าฟังก์ชันหรือคลาสอยู่บรรทัดไหนและใครเรียกใช้ โดยไม่ต้องเปิดอ่านทุกไฟล์', 'shows the line where a function or class is defined and who uses it, without reading every file'],
    ['try_api', 'เปิดเซิร์ฟเวอร์ที่เพิ่งเขียนแล้วเรียกดูจริง ลองส่งค่าผิดให้ด้วย และเก็บเป็นไฟล์เทสต์ไว้ใช้ซ้ำ', 'starts the server you just wrote, calls it, sends it bad input too, and saves the calls as a test file'],
    ['try_sql', 'ลอง SQL กับข้อมูลตัวอย่างบนฐานข้อมูลที่ใช้แล้วทิ้ง เตือนคำสั่งที่ช้าหรือลบข้อมูลทั้งตาราง', 'runs SQL against sample rows on a throwaway database and warns about slow statements and ones that wipe a table'],
    ['compare_pages', 'ถ่ายทุกหน้าก่อนและหลังแก้ แล้วชี้หน้าที่เปลี่ยนไปทั้งที่ไม่ได้สั่ง', 'takes pictures of every page before and after a change and points at the ones nobody asked to change'],
    ['page_speed', 'วัดว่าหน้าโหลดเร็วแค่ไหนบนมือถือ บอกว่าอะไรถ่วง แล้ววัดซ้ำเทียบให้หลังแก้', 'measures how fast a page loads on a phone, says what holds it back, and compares after the fix'],
    ['stress_page', 'เปิดหน้าเว็บตอนเน็ตช้า เซิร์ฟเวอร์ล่ม ข้อมูลว่าง และข้อความยาวผิดปกติ แล้วส่งรูปว่ารอบไหนค้างหรือพัง', 'opens the page with a slow net, a dead server, empty lists and very long text, and sends a picture of each one that hangs or breaks'],
    ['try_people', 'ให้คน 8 แบบทำงานเดียวกันบนหน้าเว็บ เช่น ผู้สูงอายุ เน็ตช้า ใช้แต่คีย์บอร์ด ใช้โปรแกรมอ่านจอ แล้วบอกว่าใครติดขั้นไหนเพราะอะไร พร้อมรูป', 'lets eight kinds of people do the same job on a page (older, weak signal, keyboard only, screen reader and more), then says who gets stuck where and why, with pictures'],
    ['webhook_box', 'เปิดที่อยู่จริงไว้รับ webhook จาก LINE หรือระบบจ่ายเงินตอนพัฒนา ดูว่าส่งอะไรมา แล้วส่งซ้ำเข้าเครื่องคุณได้ ลบเองภายใน 24 ชั่วโมง', 'opens a real address for webhooks from LINE or a payment system while you build, shows what was sent and sends it again to your machine. It deletes itself within 24 hours'],
    ['try_migration', 'ซ้อมเปลี่ยนโครงสร้างฐานข้อมูลทั้งขึ้นและถอยกลับบนฐานที่ใช้แล้วทิ้ง บอกว่าข้อมูลไหนจะหายและคำสั่งไหนจะพัง', 'rehearses a database change up and down on a throwaway copy and says which data would be lost and which statement would fail'],
    ['api_docs', 'อ่านทุกเส้นทางในโค้ด เรียกจริงทีละเส้น แล้วเขียนคู่มือ API กับไฟล์ OpenAPI จากคำตอบที่ได้', 'reads every route in the code, calls each one and writes the API manual and an OpenAPI file from the real answers'],
    ['site_errors', 'เปิดดู error ที่คนใช้จริงเจอในเว็บที่คุณเผยแพร่บน Kyber', 'lists the errors real visitors ran into on sites you published on Kyber'],
    ['site_style', 'วัดสี ฟอนต์ ขนาด ระยะ และปุ่มของเว็บที่คุณชอบ แล้วให้เป็นตัวแปร CSS ไว้เริ่มเว็บของคุณเอง', 'measures the colours, fonts, sizes, spacing and buttons of a site you like and gives them as CSS variables to start your own site from'],
    ['tools_3d', 'งาน 3 มิติด้วย three.js: ตรวจฉากหาชิ้นที่ลอย จม หรือทะลุ หาโมเดลและพื้นผิวฟรี ย่อไฟล์ .glb และทำไฟล์สำหรับพิมพ์ 3 มิติ', 'three.js work: finds floating, sunk and crossing parts, looks up free models and textures, shrinks .glb files and makes files for 3D printing'],
    ['check_sources', 'เปิดทุกลิงก์ที่อ้างในข้อความแล้วเช็กว่าตัวเลขอยู่ในหน้านั้นจริง', 'opens every link a text cites and checks that the numbers are really on that page'],
  ].map(([n, th, en]) => `<li>${n.split(', ').map(x => `<code>${x}</code>`).join(' ')} ${L4(th, en)}</li>`).join('')}</ul>
        <p class="k4-tx">${L4('use_page, match_picture, check_security, code_map, try_api, api_docs, compare_pages, stress_page, try_people และ page_speed ทำงานกับไฟล์ในเครื่องคุณได้ AI จะขอรันคำสั่งส่งโฟลเดอร์มาที่ Kyber ก่อน เราเก็บไฟล์ไว้ 2 ชั่วโมงแล้วลบ ไม่รับ .env, .git และ node_modules', 'use_page, match_picture, check_security, code_map, try_api, api_docs, compare_pages, stress_page, try_people and page_speed can work on files on your computer. The AI first asks to run a command that sends the folder to Kyber. We keep the files for 2 hours, then delete them, and never keep .env, .git or node_modules.')}</p>
        ${pre(['claude code', `claude mcp add --transport http kyber ${base}/mcp --header "Authorization: Bearer sk-astra-..."`])}
        <p class="k4-tx">${L4(`ที่ปรึกษา: ใช้ที่อยู่ <code>${base}/mcp?advisor=1</code> แทน แล้ว AI จะมี <code>ask_advisor</code> ไว้ถามโมเดลที่เก่งกว่าเฉพาะจุดยาก เลือกโมเดลเองได้ เช่น <code>?advisor=claude-opus-5.6</code> คิดเงินตามราคาโมเดลที่ปรึกษากับ key เดิม และขึ้นเป็นรายการแยกในหน้าการใช้งาน`, `Advisor: use the address <code>${base}/mcp?advisor=1</code> instead and the AI also has <code>ask_advisor</code>, to ask a stronger model about a hard point only. You can name the model, for example <code>?advisor=claude-opus-5.6</code>. Questions are billed to the same key at that model’s price and appear as separate lines in your usage.`)}</p>
        <p class="k4-tx">${L4('log ยาวจากการเทส ติดตั้ง และ build ถูกย่อก่อนถึงโมเดล เหลือ error คำเตือน และสรุป จึงใช้ลิมิตน้อยลง เนื้อไฟล์และ diff ส่งครบเหมือนเดิม ปิดได้ที่ตั้งค่าของ key หรือใส่ header <code>x-kyber-full-context: 1</code> ในคำขอ', 'Long output from tests, installs and builds is shortened before it reaches the model. Errors, warnings and the summary stay, so it uses less of your limit. File contents and diffs are sent in full. Turn it off in the key’s settings, or send the header <code>x-kyber-full-context: 1</code>.')}</p>
        ${pre(['claude code', `export ANTHROPIC_BASE_URL=${location.origin}\nexport ANTHROPIC_AUTH_TOKEN=sk-astra-...\nexport ANTHROPIC_MODEL=${first}`])}
        ${pre(['python', `import anthropic\nc = anthropic.Anthropic(base_url="${location.origin}", api_key="sk-astra-...")\nm = c.messages.create(model="${first}", max_tokens=512, messages=[{"role": "user", "content": "สวัสดี"}])\nprint(m.content[0].text)`])}`)}
      ${k4Sec('ใช้กับ Agent บนคอมพิวเตอร์', 'ให้ AI แก้โค้ดในเครื่อง รันคำสั่ง และคุมโปรแกรมอื่นผ่าน MCP โดยใช้โมเดลและเครดิตของ Kyber', `<p class="k4-tx">แนะนำให้สร้าง key แยกและตั้งงบรายเดือนของ key ไว้ เพราะ Agent ใช้ token มาก</p>
        <p class="k4-tx"><b>Cline / Roo Code / Kilo Code (VS Code)</b>: Settings → API Provider = <code>OpenAI Compatible</code> · Base URL = <code>${base}</code> · API Key = <code>sk-astra-...</code> · Model ID = <code>${first}</code></p>
        ${pre(['codex ~/.codex/config.toml', `model = "${first}"\nmodel_provider = "astra"\n\n[model_providers.astra]\nname = "Kyber"\nbase_url = "${base}"\nexperimental_bearer_token = "sk-astra-..."\nwire_api = "responses"\n\n[mcp_servers.kyber]\nurl = "${base}/mcp"\nhttp_headers = { Authorization = "Bearer sk-astra-..." }`])}
        ${pre(['opencode opencode.json', `{\n  "provider": {\n    "astra": {\n      "npm": "@ai-sdk/openai-compatible",\n      "options": { "baseURL": "${base}", "apiKey": "{env:ASTRA_KEY}" },\n      "models": { "${first}": { "limit": { "context": 160000, "output": 32000 } } }\n    }\n  }\n}`])}
        <p class="k4-tx" style="margin-top:20px"><b>Claude Code</b>: ตั้ง <code>ANTHROPIC_BASE_URL</code> ตามตัวอย่างด้านบน แล้วเพิ่ม MCP ได้ตามปกติ</p>
        ${pre(['MCP: Blender / Unity', `# Blender: ลง add-on blender-mcp ใน Blender แล้วกด Connect\nclaude mcp add blender -- uvx blender-mcp\n\n# Unity: ลงแพ็กเกจ Unity MCP ผ่าน Package Manager แล้วเพิ่ม server ตามคู่มือของแพ็กเกจ`])}
        <p class="k4-note">เลือกโมเดลที่เรียก tool เก่ง (เช่นรุ่นใหญ่ของ Claude/ChatGPT) งานที่ส่งภาพหน้าจอ เช่น Blender ต้องใช้โมเดลที่อ่านรูปได้ · ถ้าเครื่องมือไหนต่อไม่ได้ แจ้งเราที่หน้า <a href="/support">ติดต่อเรา</a></p>`, ' id="agents"')}
      ${k4Sec('รหัสข้อผิดพลาด', 'รูปแบบ <code>{"error": {"message": "...", "message_th": "...", "type": "..."}}</code> · <code>message</code> เป็นภาษาอังกฤษ ส่วน <code>message_th</code> เป็นไทย', `
        <div class="tw"><table class="tbl"><tr><th>HTTP</th><th>type</th><th>ความหมาย</th></tr>
          <tr><td>400</td><td><code>invalid_request_error</code></td><td>พารามิเตอร์ผิด เช่น temperature เกินช่วง, messages ว่าง, ส่งรูปให้โมเดลที่ไม่รองรับ</td></tr>
          <tr><td>401</td><td><code>invalid_api_key</code></td><td>key ผิด ถูกเพิกถอน หรือบัญชีถูกระงับ</td></tr>
          <tr><td>402</td><td><code>insufficient_quota</code></td><td>เครดิตไม่พอ</td></tr>
          <tr><td>404</td><td><code>invalid_request_error</code></td><td>ไม่พบโมเดล หรือ key นี้ไม่ได้รับอนุญาตให้ใช้โมเดลนี้</td></tr>
          <tr><td>413</td><td><code>invalid_request_error</code></td><td>คำขอยาวเกินไป</td></tr>
          <tr><td>403</td><td><code>permission_error</code></td><td>IP นี้ไม่อยู่ในรายการที่อนุญาตของ key</td></tr>
          <tr><td>429</td><td><code>rate_limit_error</code></td><td>เกิน 60 ครั้ง/นาที หรือมีคำขอที่ใช้เครดิตค้างอยู่ — ดู <code>retry-after</code></td></tr>
          <tr><td>429</td><td><code>insufficient_quota</code></td><td>งบรายเดือนของ key หมด หรือลิมิตแพลนเต็ม (ไม่มี retry-after)</td></tr>
          <tr><td>502</td><td><code>api_error</code></td><td>โมเดลต้นทางตอบไม่ได้ (ระบบลองโมเดลสำรองให้แล้ว)</td></tr></table></div>
        <p class="k4-note">ทุกคำตอบของ <code>/v1/chat/completions</code> / <code>/v1/images/generations</code> : <code>x-ratelimit-limit-requests</code>, <code>x-ratelimit-remaining-requests</code>, <code>x-ratelimit-reset-requests</code>, <code>x-astracode-billing</code> (plan / wallet · ชื่อใหม่ <code>x-kyber-billing</code> ค่าเดียวกัน)</p>`)}
      ${k4Sec('ข้อจำกัด', '', '<ul class="k4-ls"><li>60 คำขอต่อนาทีต่อ key</li><li>ต้องมีเครดิตมากกว่า 0 ก่อนเรียก (คำขอสุดท้ายอาจทำให้ยอดติดลบเล็กน้อย)</li><li>ตั้งงบต่อเดือนและจำกัดโมเดลแยกแต่ละ key ได้ (เกินงบ = ตอบ 429)</li><li>รองรับ <code>/v1/models</code>, <code>/v1/usage</code> (เช็ก % ลิมิตและยอดเครดิต), <code>/v1/chat/completions</code> (ข้อความ, รูปภาพ, tools, stream), <code>/v1/images/generations</code></li></ul>')}
      </div>
      ${pubFoot()}</div>`);
    if (V) { document.querySelector('#app > .view').insertAdjacentHTML('beforeend', V.apiDock(base, canUse)); V.apiBind(); }
    bindCopy();
    $('#pgrun')?.addEventListener('click', async () => {
      const k = $('#pgk').value.trim(), mdl = $('#pgm').value, msg = $('#pgt').value.trim(), out = $('#pgo');
      if (!k || !msg) return toast('ใส่ API Key และข้อความก่อน', 'bad');
      out.textContent = 'กำลังส่งคำขอ...'; const t0 = performance.now();
      try {
        const r = await fetch('/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + k }, body: JSON.stringify({ model: mdl, messages: [{ role: 'user', content: msg }] }) });
        const d = await r.json(), ms = Math.round(performance.now() - t0), bill = r.headers.get('x-astracode-billing') || '-';
        if (!r.ok) { out.innerHTML = `<span class="bad">${esc(d.error?.message || 'HTTP ' + r.status)}</span>`; return; }
        const ans = d.choices?.[0]?.message?.content || '';
        out.innerHTML = `<div class="ok" style="margin-bottom:6px">HTTP 200 · ${ms} ms · หักจาก: <b>${esc(bill)}</b> · ${d.usage ? `${d.usage.total_tokens} tokens` : ''}</div><div class="code" style="padding:12px">${esc(ans)}</div>`;
      } catch (x) { out.innerHTML = `<span class="bad">${esc(x.message)}</span>`; }
    });
    $('#cpk')?.addEventListener('click', e => copy($('#nk').value, e.target));
    $('#whf')?.addEventListener('submit', async e => { e.preventDefault(); try { await api('/me', { method: 'PUT', body: { webhook_url: new FormData(e.target).get('webhook_url') } }); await loadMe(); toast('บันทึก Webhook แล้ว', 'ok'); } catch (x) { toast(x.message, 'bad'); } });
    $('#kf')?.addEventListener('submit', async e => {
      e.preventDefault();
      try { const r = await api('/keys', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); keys.splice(0, keys.length, ...await api('/keys')); draw(r.key); app.querySelector('.dv-new')?.scrollIntoView({ block: 'center' }); }
      catch (x) { $('#ke').textContent = x.message; }
    });
    const liveDraw = async () => { const box = $('#livebox'); if (!box || !me) return;
      const d = await api('/keys/live').catch(x => ({ error: x.message })); if (d.error) return box.innerHTML = `<p class="bad">${esc(d.error)}</p>`;
      if (!d.keys.length) return box.innerHTML = '<p class="muted">ยังไม่มี API key</p>';
      const mx = Math.max(0.1, ...d.hourly.map(h => h.pct || 0)), pc = v => v == null ? '-' : (v < 0.1 && v > 0 ? '<0.1' : v) + '%';
      box.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><b>ลิมิตเดือนที่ API ใช้ · 24 ชม.ล่าสุด (รายชั่วโมง)</b><span class="muted" style="font-size:12px">อัปเดตทุก 30 วินาที${d.heals_24h ? ` · ซ่อมคำตอบพังให้อัตโนมัติ ${d.heals_24h} ครั้ง` : ''}</span></div>
        <div class="lv-bars">${d.hourly.map(h => `<i title="${h.n} คำขอ · ${pc(h.pct)}" style="height:${Math.max(2, (h.pct || 0) / mx * 100)}%;${(h.pct || 0) >= d.burn_pct ? 'background:#c25b3a' : ''}"></i>`).join('')}</div>
        <p class="muted" style="font-size:12px;margin:4px 0 0">ถ้าชั่วโมงไหนใช้เกิน ${d.burn_pct}% ของลิมิตเดือน แท่งจะเป็นสีส้ม และระบบอีเมลเตือน (วันละครั้ง) · ไม่ตัดการทำงาน</p></div>
        ${d.keys.map(k => `<div class="card${k.hot ? ' lv-hot' : ''}"><div class="row" style="justify-content:space-between"><b>${esc(k.name)}</b><span class="muted" style="font-size:12px">${k.last ? 'ล่าสุด ' + new Date(k.last).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : 'ยังไม่ได้ใช้ใน 24 ชม.'}${k.memory ? ' · Memory' : ''}</span></div>
          ${k.hot ? `<p class="lv-warn">${ic('alert', 'sm')} 1 ชม.ที่ผ่านมาใช้ไป ${pc(k.pct1)} ของลิมิตเดือน เร็วผิดปกติ · เช็กว่ามี agent/MCP วนทำงานอยู่ไหม</p>` : ''}
          <div class="lv-grid"><div><small>1 ชม.</small><b>${k.n1}</b><span>คำขอ · ${pc(k.pct1)}</span></div><div><small>24 ชม.</small><b>${k.n24}</b><span>คำขอ · ${pc(k.pct24)}</span></div><div><small>คำขอใหญ่สุด</small><b>${k.peak_k}K</b><span>${k.peak_k >= 200 ? 'token · ใหญ่มาก: สั่ง /compact หรือเริ่มแชตใหม่ ลิมิตจะอยู่นานขึ้น' : 'token'}</span></div><div><small>error</small><b>${k.err24}</b><span>เฉลี่ย ${(k.ms / 1000).toFixed(1)} วิ</span></div></div>
          ${k.models.length ? `<div class="tw"><table class="tbl"><tr><th>โมเดล</th><th>คำขอ</th><th>ลิมิต</th><th>เฉลี่ยต่อคำขอ</th></tr>${k.models.map(m => `<tr><td>${esc(m.model)}</td><td>${m.n}</td><td>${pc(m.pct)}</td><td>${m.tin_k}K token</td></tr>`).join('')}</table></div>` : ''}</div>`).join('')}`;
    };
    let liveT = null;
    const setTab = t => { clearInterval(liveT); if (t === 'live') { liveDraw(); liveT = setInterval(() => { if (!document.hidden && $('#livebox')) liveDraw(); else if (!$('#livebox')) clearInterval(liveT); }, 30e3); }
      tab = t; app.querySelectorAll('[data-dt]').forEach(x => x.classList.toggle('on', x.dataset.dt === t)); app.querySelectorAll('[data-pane]').forEach(x => x.hidden = x.dataset.pane !== t); };
    app.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => setTab(b.dataset.dt));
    app.querySelectorAll('[data-goto]').forEach(b => b.onclick = e => { e.preventDefault(); setTab(b.dataset.goto); scrollTo(0, 0); });
    app.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => copy(b.dataset.cp, b));
    const ONE = ['Codex', 'Claude Code', 'OpenCode'], isWallet = s => cms.find(m => m.slug === s)?.wallet;
    const warn = () => { const w = $('#cmwarn'); if (w) w.innerHTML = isWallet(cmodel) ? `<p class="cwarn">${ic('alert', 'sm')} โมเดลนี้<b>หักจากเครดิต</b> ตามราคา ไม่ใช้ลิมิตแพลน · ถ้าจะใช้ลิมิตแพลน เลือกโมเดลในกลุ่ม "ใช้ลิมิตแพลน"</p>` : ''; };
    const manual = k => { const [t, code] = TOOLS[ctool](k || 'sk-astra-...', cmodel); return pre([t, code]); };
    const snip = () => { const box = $('#csnip'); if (!box) return; warn();
      if (!me) { box.innerHTML = `<p class="muted">เข้าสู่ระบบเพื่อสร้างคำสั่งติดตั้งพร้อม key ของคุณ</p><a class="btn blue" href="/login?next=/developers">เข้าสู่ระบบ</a>${manual('')}`; bindCopy(); return; }
      if (ONE.includes(ctool)) {
        const cmd = setupRes && setupRes.tool === ctool && setupRes.model === cmodel ? (cos === 'win' ? setupRes.windows : setupRes.unix) : '';
        box.innerHTML = `<div class="seg" style="margin:0 0 10px" role="group" aria-label="ระบบ"><button type="button" data-os="win" class="${cos === 'win' ? 'on' : ''}">Windows</button><button type="button" data-os="unix" class="${cos === 'unix' ? 'on' : ''}">Mac / Linux</button></div>
          ${cmd ? `${pre([cos === 'win' ? L4('PowerShell หรือ Command Prompt · วางแล้วกด Enter', 'PowerShell or Command Prompt · paste, then press Enter') : L4('Terminal · วางแล้วกด Enter', 'Terminal · paste, then press Enter'), cmd])}<p class="muted" style="font-size:13px;margin:6px 0 0">${L4(`คำสั่งนี้มี key ของคุณอยู่ ใช้ได้ 15 นาที · ไฟล์ตั้งค่าเดิมสำรองไว้เป็น .bak · เปิดโปรแกรมค้างอยู่ให้ปิดแล้วเปิดใหม่ · สลับโมเดลด้วย <code>${ctool === 'Codex' ? 'codex -m ชื่อโมเดล' : ctool === 'Claude Code' ? '/model ชื่อโมเดล' : '/models'}</code>`, `This command holds your key and works for 15 minutes · your old settings file is kept as .bak · close and reopen the tool if it is running · switch models with <code>${ctool === 'Codex' ? 'codex -m MODEL' : ctool === 'Claude Code' ? '/model MODEL' : '/models'}</code>`)}</p>`
            : `<button type="button" class="btn blue" id="mkcmd">${ic('terminal', 'sm')} ${L4(`สร้างคำสั่งตั้งค่า ${esc(ctool)}`, `Create the ${esc(ctool)} setup command`)}</button><p class="muted" style="font-size:13px;margin:6px 0 0">${L4(`ระบบสร้าง API key ใหม่และใส่ไว้ในคำสั่งให้ ยังไม่มี ${esc(ctool)} ในเครื่อง ดูวิธีติดตั้งที่หน้า <a href="/coding">ใช้กับเครื่องมือเขียนโค้ด</a>`, `This makes a new API key and puts it in the command. No ${esc(ctool)} on your computer yet? See <a href="/coding">coding tools</a> for how to install it.`)}</p>`}
          <details style="margin-top:12px"><summary class="muted">ตั้งค่าเองแบบเดิม (คัดลอกไฟล์ตั้งค่า)</summary>${manual(setupRes?.key || newKey)}</details>`;
        box.querySelectorAll('[data-os]').forEach(b => b.onclick = () => { cos = b.dataset.os; snip(); });
        box.querySelector('#mkcmd')?.addEventListener('click', async e => { e.target.disabled = true;
          try { const r = await api('/setup-cmd', { method: 'POST', body: { tool: ctool, model: cmodel, models: (planMs.length ? planMs : cms).map(m => m.slug).slice(0, 40), lang: window.LANG } }); setupRes = { ...r, tool: ctool, model: cmodel }; snip(); toast(L4('สร้างคำสั่งแล้ว กด Copy แล้ววางใน ', 'Command ready. Copy it and paste it in ') + (cos === 'win' ? 'PowerShell' : 'Terminal'), 'ok'); }
          catch (x) { toast(x.message, 'bad'); e.target.disabled = false; } });
      } else {
        box.innerHTML = `${newKey ? '' : `<button type="button" class="btn blue" id="mkkey">${ic('plus', 'sm')} สร้าง key และใส่ให้ในตัวอย่าง</button>`}${manual(newKey)}`;
        box.querySelector('#mkkey')?.addEventListener('click', async e => { e.target.disabled = true; try { newKey = (await api('/keys', { method: 'POST', body: { name: ctool } })).key; snip(); toast('สร้าง key แล้ว คัดลอกเก็บไว้ ระบบจะไม่แสดงอีก', 'ok'); } catch (x) { toast(x.message, 'bad'); e.target.disabled = false; } });
      }
      bindCopy(); };
    const cmSync = () => { app.querySelectorAll('[data-cm]').forEach(x => x.classList.toggle('on', x.dataset.cm === cmodel)); const sel = $('#cm'); if (sel) sel.value = cmodel; };
    $('#cm')?.addEventListener('change', e => { cmodel = e.target.value; cmSync(); snip(); });
    app.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { cmodel = b.dataset.cm; cmSync(); snip(); });
    app.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { ctool = b.dataset.ct; app.querySelectorAll('[data-ct]').forEach(x => x.classList.toggle('on', x === b)); snip(); });
    snip();
    app.querySelectorAll('[data-ks]').forEach(b => b.onclick = () => { // ตั้งค่า key (งบ / โมเดล / IP) ในหน้าต่างแยก ไม่รกหน้าหลัก
      const k = keys.find(x => x.id === +b.dataset.ks); if (!k) return;
      sheet('ตั้งค่า ' + esc(k.name), `<form class="kset sheet-form"><label>งบต่อเดือน (บาท) เว้นว่าง = ไม่จำกัด</label><input name="budget" type="number" min="0" step="any" value="${k.budget ?? ''}" placeholder="ไม่จำกัด">
        <label class="sw-row"><span class="sw"><input type="checkbox" name="use_plan" ${k.use_plan !== 0 ? 'checked' : ''}><span></span></span>หักจากลิมิตแพลนก่อน (ถ้าแพลนรองรับ)</label>
        <label>โมเดลที่ key นี้ใช้ได้ (ไม่เลือก = ทุกโมเดล)</label><div class="chips-sel">${pr.models.map(m => `<label><input type="checkbox" name="m" value="${slug(m.name)}" ${k.models?.split(',').includes(slug(m.name)) ? 'checked' : ''}><span>${esc(m.name)}</span></label>`).join('')}</div>
        <label class="sw-row" style="margin-top:10px"><span class="sw"><input type="checkbox" id="kmem" ${k.memory ? 'checked' : ''}><span></span></span>Kyber Memory: จำโปรเจกต์ข้ามเซสชัน</label>
        <p class="muted" style="font-size:12.5px;margin:2px 0 6px">AI จำโครงสร้าง การตัดสินใจ และบั๊กที่เคยแก้ของแต่ละโปรเจกต์ (แยกตามโฟลเดอร์ที่เปิด Claude Code/OpenCode) เปิดใหม่ไม่ต้องอ่านทั้งโปรเจกต์ซ้ำ · ไม่เก็บรหัสผ่าน/คีย์ · <a href="#" id="kmemv">ดู/ล้างความจำ</a></p>
        <label class="sw-row" style="margin-top:10px"><span class="sw"><input type="checkbox" id="kboost" ${k.boost ? 'checked' : ''}><span></span></span>Kyber Boost: ให้ AI ทำงานรอบคอบขึ้น</label>
        <p class="muted" style="font-size:12.5px;margin:2px 0 6px">เพิ่มกฎของ Kyber ต่อท้าย prompt ของโปรแกรมคุณ: รู้วันที่ปัจจุบัน คิดทีละขั้นและตรวจก่อนตอบ บอกตรงๆ เมื่อยังไม่ได้ทดสอบ และสกิลดีไซน์เมื่อขอทำหน้าเว็บหรือแอนิเมชัน · ใช้ token เพิ่มเล็กน้อยต่อคำขอ</p>
        <label class="sw-row" style="margin-top:10px"><span class="sw"><input type="checkbox" id="kflex" ${k.flex ? 'checked' : ''}><span></span></span>${L4('โมเดลล่ม ใช้โมเดลใกล้เคียงแทน', 'Use a similar model when mine is down')}</label>
        <p class="muted" style="font-size:12.5px;margin:2px 0 6px">${L4('เลือกจากโมเดลที่ key นี้ใช้ได้ ตระกูลเดียวกันก่อน ราคาใกล้กันแต่ไม่แพงกว่าตัวที่ขอ · ชื่อโมเดลที่ตอบจริงอยู่ในคำตอบทุกครั้ง', 'Picks from the models this key can use, same family first, at a similar but never higher price. The reply always names the model that answered.')}</p>
        <label class="sw-row" style="margin-top:10px"><span class="sw"><input type="checkbox" id="klog" ${k.full_log ? '' : 'checked'}><span></span></span>${L4('ย่อ log ยาวก่อนส่งให้ AI', 'Shorten long logs before the AI reads them')}</label>
        <p class="muted" style="font-size:12.5px;margin:2px 0 6px">${L4('ผลเทส ติดตั้ง และ build ที่ยาวเหลือเฉพาะ error คำเตือน และสรุป จึงใช้ลิมิตน้อยลง · เนื้อไฟล์และ diff ไม่ถูกแตะ · AI ขอฉบับเต็มเองได้ด้วยการเติม # full ท้ายคำสั่ง', 'Long test, install and build output keeps its errors, warnings and summary, so it uses less of your limit. File contents and diffs are never touched. The AI can ask for the full text by adding # full to the command.')}</p>
        <details style="margin-top:10px"><summary class="muted">จำกัด IP (สำหรับเซิร์ฟเวอร์)</summary><input name="ip_allow" value="${esc(k.ip_allow || '')}" placeholder="203.0.113.7, 198.51.100.0/24" style="margin-top:6px"></details>
        <button class="btn blue" style="margin-top:14px">บันทึก</button></form>`, (d, close) => {
        d.querySelector('#kboost').onchange = async e => { try { await api('/keys/' + k.id, { method: 'PUT', body: { boost: e.target.checked } }); k.boost = e.target.checked ? 1 : null; toast(e.target.checked ? 'เปิด Kyber Boost แล้ว' : 'ปิด Kyber Boost แล้ว', 'ok'); } catch (x) { toast(x.message, 'bad'); e.target.checked = !e.target.checked; } };
        d.querySelector('#kflex').onchange = async e => { try { await api('/keys/' + k.id, { method: 'PUT', body: { flex: e.target.checked } }); k.flex = e.target.checked ? 1 : null; toast(e.target.checked ? L4('เปิดแล้ว', 'On') : L4('ปิดแล้ว', 'Off'), 'ok'); } catch (x) { toast(x.message, 'bad'); e.target.checked = !e.target.checked; } };
        d.querySelector('#klog').onchange = async e => { try { await api('/keys/' + k.id, { method: 'PUT', body: { full_log: !e.target.checked } }); k.full_log = e.target.checked ? null : 1; toast(e.target.checked ? L4('เปิดแล้ว', 'On') : L4('ปิดแล้ว', 'Off'), 'ok'); } catch (x) { toast(x.message, 'bad'); e.target.checked = !e.target.checked; } };
        d.querySelector('#kmem').onchange = async e => { try { await api('/keys/' + k.id, { method: 'PUT', body: { memory: e.target.checked } }); k.memory = e.target.checked ? 1 : null; toast(e.target.checked ? 'เปิด Kyber Memory แล้ว' : 'ปิด Kyber Memory แล้ว', 'ok'); } catch (x) { toast(x.message, 'bad'); e.target.checked = !e.target.checked; } };
        d.querySelector('#kmemv').onclick = async e => { e.preventDefault(); const rows = await api('/keys/' + k.id + '/memory').catch(() => []);
          sheet('ความจำของ ' + esc(k.name), (rows.length ? rows.map(r => `<div class="card"><b>${esc(r.name || 'project')}</b> <span class="muted">· ${r.reqs} คำขอ</span><pre style="white-space:pre-wrap;font-size:12.5px;margin-top:6px">${esc(r.summary || 'ยังไม่ได้สรุป (สรุปครั้งแรกหลังคำขอที่ 3)')}</pre></div>`).join('') : '<p class="muted">ยังไม่มีความจำ · เปิดสวิตช์แล้วใช้งานผ่าน Claude Code/OpenCode สักพัก</p>') + (rows.length ? '<button class="btn red sm" id="kmemx">ล้างความจำทั้งหมดของ key นี้</button>' : ''),
            (d2, c2) => d2.querySelector('#kmemx')?.addEventListener('click', async () => { if (await confirmSheet('ล้างความจำทั้งหมดของ key นี้?', { title: 'ล้างความจำ', ok: 'ล้าง', danger: true })) { await api('/keys/' + k.id + '/memory', { method: 'DELETE' }); c2(); toast('ล้างแล้ว', 'ok'); } })); };
        d.querySelector('form').onsubmit = async e => {
        e.preventDefault(); const fd = new FormData(e.target);
        try { await api('/keys/' + k.id, { method: 'PUT', body: { budget: fd.get('budget'), models: fd.getAll('m'), use_plan: fd.get('use_plan') ? 1 : 0, ip_allow: fd.get('ip_allow') } }); keys.splice(0, keys.length, ...await api('/keys')); close(); toast('บันทึกแล้ว', 'ok'); draw(); }
        catch (x) { toast(x.message, 'bad'); }
      }; });
    });
    app.querySelectorAll('[data-lg]').forEach(b => b.onclick = async () => { // คำขอล่าสุดของ key
      try { const rows = await api('/keys/' + b.dataset.lg + '/log'); sheet('ประวัติคำขอล่าสุด', rows.length ? `<div class="tw"><table class="tbl"><tr><th>เวลา</th><th>endpoint</th><th>model</th><th>status</th><th>in/out</th><th>cache</th><th title="token ที่หักจากแพ็กเหมา token จริง · โมเดลที่แพงกว่าโมเดลอ้างอิงของแพ็กจะหักมากกว่า token ดิบ">หักแพ็ก</th><th>TTFT</th><th>฿</th><th>ms</th></tr>${rows.map(r => { const cp = r.tin > 0 && r.tcr > 0 ? Math.round(r.tcr / r.tin * 100) : 0; return `<tr><td>${new Date(r.created_at).toLocaleString(LOC)}</td><td><code>${esc(r.path)}</code></td><td>${esc(r.model || '-')}</td><td class="${r.status < 400 ? 'ok' : 'bad'}" title="${esc(r.err || '')}">${r.status}</td><td>${r.tin}/${r.tout}</td><td class="${cp >= 50 ? 'ok' : 'muted'}" title="${r.tcr ? r.tcr.toLocaleString() + ' tokens' : ''}">${cp ? cp + '%' : '-'}</td><td title="${r.pack_tok ? r.pack_tok.toLocaleString() + ' token ของแพ็ก' : ''}">${r.pack_tok ? (r.pack_tok >= 1e6 ? (r.pack_tok / 1e6).toFixed(2) + 'M' : r.pack_tok >= 1e3 ? (r.pack_tok / 1e3).toFixed(1) + 'K' : r.pack_tok) : '-'}</td><td class="muted">${r.ttft ? r.ttft + 'ms' : '-'}</td><td>${r.charge}</td><td>${r.ms}</td></tr>`; }).join('')}</table></div>` : 'ยังไม่มีคำขอ (เก็บ 30 วัน)'); }
      catch (x) { toast(x.message, 'bad'); }
    });
    app.querySelectorAll('[data-rk]').forEach(b => b.onclick = async () => {
      if (!await confirmSheet('ยกเลิก API key นี้? แอปที่ใช้อยู่จะเรียกไม่ได้ทันที', { title: 'ยกเลิก API key', ok: 'Revoke key', danger: true })) return;
      await api('/keys/' + b.dataset.rk, { method: 'DELETE' }); keys.splice(0, keys.length, ...await api('/keys')); draw();
    });
  };
  draw();
};
const h3k = t => `<div style="font:600 19px var(--display);margin-bottom:8px">${t}</div>`;

// ---------- อนุญาตแอป Kyber Harness: สร้าง key ชื่อ Desktop แล้วส่งกลับไปที่ 127.0.0.1 ของเครื่องผู้ใช้ ----------
PAGES['desktop-auth'] = async () => {
  const q = qs(), port = +q.get('port'), state = q.get('state') || '';
  const ok = port >= 1024 && port <= 65535 && /^[0-9a-f]{32}$/.test(state);
  const box = body => page(nav() + `<div class="wrap" style="max-width:560px"><section class="hero" style="padding:56px 0 20px"><h1>เชื่อมต่อ Kyber Harness</h1></section><div class="card">${body}</div>${footer()}</div>`);
  if (!ok) return box('<p>ลิงก์ไม่ถูกต้อง กลับไปกด "เข้าสู่ระบบ" ในแอปอีกครั้ง</p>');
  if (!me) return box(`<p>เข้าสู่ระบบก่อน แล้วกลับมาที่หน้านี้</p><a class="btn blue" href="/login?next=${encodeURIComponent(location.pathname + location.search)}">Log in</a>`);
  box(`<p>อนุญาตให้แอป <b>Kyber Harness</b> ในเครื่องนี้ใช้บัญชี <b>${esc(me.email)}</b>?</p>
    <p class="muted" style="font-size:13.5px">ระบบจะสร้าง API key ชื่อ "Desktop" ให้แอป ค่าใช้งานหักจากแพลนหรือเครดิตของคุณ ลบ key ได้ทุกเมื่อที่หน้า <a href="/developers">API</a></p>
    <div class="row" style="margin-top:12px"><button class="btn blue" id="dok">อนุญาต</button><a class="btn out" href="/">ยกเลิก</a></div><div class="err" id="derr"></div>`);
  $('#dok').onclick = async e => {
    e.target.disabled = true;
    try { const r = await api('/keys', { method: 'POST', body: { name: 'Desktop' } }); location.href = `http://127.0.0.1:${port}/cb?key=${encodeURIComponent(r.key)}&state=${state}`; }
    catch (x) { $('#derr').textContent = x.message; e.target.disabled = false; }
  };
};

// ---------- ติดต่อเรา (ticket) ----------
const TK = { open: '<span class="k4-s warn">รอตอบ</span>', answered: '<span class="k4-s ok">ตอบแล้ว</span>', closed: '<span class="k4-s off">ปิดแล้ว</span>' };
// ช่วยตอบเรื่องบัญชีทันที (ไม่ใช้ AI ไม่เสียลิมิต): คำถามที่เจอบ่อย ตอบจาก /api/me, /api/pay, /api/status ของบัญชีนั้นจริง
const HELP_Q = [['limit', 'ทำไมใช้ไม่ได้ / ลิมิตเต็ม'], ['plan', 'แพลนหมดเมื่อไหร่ ต่ออายุยังไง'], ['pay', 'โอนเงินแล้วยังไม่เข้า'], ['model', 'โมเดลตอบไม่ได้']];
async function helpAnswer(k) {
  const fresh = await api('/me').catch(() => me), u = fresh.usage || {}, pl = fresh.plan || {}, li = t => `<li>${t}</li>`, ul = xs => `<ul style="margin:0;padding-left:20px;line-height:1.7">${xs.join('')}</ul>`;
  if (k === 'limit') {
    const rs = limRounds(u), full = limMost(u).pct >= 100;
    const xs = [li(`แพลน <b>${esc(pl.name || 'Free')}</b> · ใช้ไปแล้ว ${rs.map(r => `${limName(r.k)} <b>${r.pct}%</b>`).join(' · ')}`)];
    for (const r of rs) if (r.pct >= 100) xs.push(li(`${limName(r.k)}เต็มแล้ว ใช้ต่อได้ ${when(r.reset)}`));
    if (!full) xs.push(li('ลิมิตยังไม่เต็ม ถ้าส่งไม่ได้ อาจเป็นที่โมเดล ลองกดเรื่อง "โมเดลตอบไม่ได้"'));
    if (full && fresh.balance >= 1) xs.push(li(fresh.wallet_overflow ? `เปิดใช้เครดิตต่อแล้ว (เหลือ ฿${baht(fresh.balance)})` : `มีเครดิต ฿${baht(fresh.balance)} เปิด "ใช้เครดิตเมื่อลิมิตเต็ม" ในหน้าบัญชีเพื่อใช้ต่อได้ทันที`));
    if (full && fresh.next_plan) xs.push(li(`ถ้าใช้เต็มบ่อย ${esc(fresh.next_plan.name)} ลิมิตมากกว่า ${fresh.next_plan.x} เท่า <a href="/plans?plan=${fresh.next_plan.id}">ดูแพลน</a>`));
    return { html: ul(xs), ctx: `แพลน ${pl.name} · ${rs.map(r => `${limName(r.k)} ${r.pct}%`).join(' · ')}` };
  }
  if (k === 'plan') {
    if (!pl.paid) return { html: ul([li('ตอนนี้ใช้แพลนฟรีอยู่ ไม่มีวันหมดอายุ'), li('<a href="/plans">ดูแพลนทั้งหมด</a>')]) };
    const xs = [li(`<b>${esc(pl.name)}</b> หมดอายุ ${pl.expires ? when(pl.expires) : '-'}`)];
    if (pl.once) xs.push(li('แพลนนี้ซื้อได้ครั้งเดียว ไม่ต่ออายุอัตโนมัติ ใช้ต่อได้ด้วยการเลือกแพลนรายเดือน'));
    else xs.push(li(fresh.auto_renew ? (fresh.balance >= 1 ? `เปิดต่ออายุอัตโนมัติจากเครดิตแล้ว (เครดิต ฿${baht(fresh.balance)} ต้องพอค่าแพลนก่อนวันหมดอายุ)` : 'เปิดต่ออายุอัตโนมัติไว้ แต่ยังไม่มีเครดิต เติมก่อนวันหมดอายุ') : 'ยังไม่ได้เปิดต่ออายุอัตโนมัติ ต่อเองได้ที่หน้าแพลน หรือเปิดในหน้าบัญชี'));
    if (fresh.upsell_year) xs.push(li(`ต่อแบบรายปีประหยัด ฿${fresh.upsell_year.save.toLocaleString()} <a href="/plans?plan=${fresh.upsell_year.plan_id}&period=year">ดูรายปี</a>`));
    xs.push(li('<a href="/plans">ไปหน้าแพลน</a>'));
    return { html: ul(xs), ctx: `แพลน ${pl.name} หมดอายุ ${pl.expires ? new Date(pl.expires).toLocaleString('th-TH') : '-'}` };
  }
  if (k === 'pay') {
    const ps = (await api('/pay').catch(() => [])).slice(0, 3), ST = { pending: 'รอตรวจสลิป', approved: 'เข้าแล้ว', rejected: 'ไม่ผ่าน' };
    if (!ps.length) return { html: ul([li('ยังไม่พบรายการชำระเงินในบัญชีนี้ ถ้าโอนแล้วให้อัปโหลดสลิปที่หน้าแพลน'), li('<a href="/plans">ไปหน้าแพลน</a>')]) };
    const xs = ps.map(p => li(`${when(p.created_at)} · ฿${baht(p.amount)} · ${esc(p.plan_name || (p.kind === 'topup' ? 'เติมเครดิต' : p.kind))} · <b>${ST[p.status] || esc(p.status)}</b>`));
    if (ps.some(p => p.status === 'pending')) xs.push(li('สลิปที่รอตรวจ ปกติระบบตรวจให้อัตโนมัติไม่กี่นาที ถ้าเกิน 30 นาที ส่งเรื่องถึงทีมได้เลย'));
    if (ps.some(p => p.status === 'rejected')) xs.push(li('สลิปที่ไม่ผ่าน มักเป็นสลิปซ้ำ ยอดไม่ตรง หรือรูปไม่ชัด ส่งสลิปใหม่หรือส่งเรื่องถึงทีม'));
    return { html: ul(xs), ctx: ps.map(p => `#${p.id} ฿${p.amount} ${p.status}`).join(', ') };
  }
  const st = await api('/status').catch(() => null), bad = (st?.models || []).filter(m => m.state !== 'ok' || m.routed), off = bad.filter(m => m.paused).length, part = bad.filter(m => m.part).length, xs = [];
  if (off) xs.push(li(L4(`ตอนนี้หยุดพักชั่วคราว ${off} โมเดล เป็นปัญหาฝั่งเรา คำขอที่ตอบไม่ได้ไม่ถูกคิดเงิน ลองใหม่ได้ในอีกสักพัก`, `${off} model${off > 1 ? 's are' : ' is'} paused for now. The problem is on our side and you are not charged. Please try again a little later.`)));
  if (part) xs.push(li(L4(`ตอนนี้ ${part} โมเดลตอบได้แค่บางคำขอ เป็นปัญหาฝั่งเรา คำขอที่ตอบไม่ได้ไม่ถูกคิดเงิน ลองข้อความสั้นลงหรือโมเดลที่เล็กกว่า หรือรอสักพักแล้วส่งใหม่`, `${part} model${part > 1 ? 's' : ''} can answer only some requests right now. The problem is on our side and you are not charged. Try a shorter message or a smaller model, or send it again a little later.`)));
  xs.push(...bad.filter(m => !m.paused && !m.part).slice(0, 8).map(m => li(`${esc(m.name)} · ${m.routed || m.state === 'down' ? L4('ใช้ตัวสำรองชั่วคราว', 'a backup answers for now') : L4('ไม่เสถียรใน 15 นาทีล่าสุด', 'unstable in the last 15 minutes')}`)));
  if (!bad.length) xs.push(li(L4('ตอนนี้ทุกโมเดลทำงานปกติ', 'All models are running normally')));
  if (!off && !part) xs.push(li('ถ้าโมเดลที่ใช้อยู่มีปัญหา เลือก "อัตโนมัติ" ในตัวเลือกโมเดล ระบบจะเลือกโมเดลที่ใช้ได้ให้ · คำตอบที่ล้มเหลวไม่ถูกหักลิมิต'));
  xs.push(li('<a href="/status">ดูหน้าสถานะระบบ</a>'));
  return { html: ul(xs), ctx: bad.length ? 'โมเดลที่มีปัญหาตอนนั้น: ' + bad.map(m => m.name).join(', ') : '' };
}
PAGES.support = async () => {
  await k4Need();
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const id = qs().get('id');
  if (id) {
    const t = await api('/tickets/' + id);
    page(appNav('/support') + `<div class="wrap k4-pg k4-sup k4m" style="max-width:760px"><a class="k4-back" href="/support">← เรื่องทั้งหมด</a><section class="k4-th" style="padding-top:20px"><h1>${esc(t.subject)}</h1><p>${TK[t.status] || ''}</p></section>
      <div class="thread">${t.msgs.map(m => `<div class="tmsg ${m.admin ? 'adm' : ''}"><div class="muted" style="font-size:12px">${m.admin ? 'ทีมงาน Kyber' : 'คุณ'} · ${when(m.created_at)}</div><div>${esc(m.body).replace(/\n/g, '<br>')}</div></div>`).join('')}</div>
      <form id="rf"><textarea name="body" rows="3" maxlength="5000" placeholder="พิมพ์ข้อความ" required></textarea><div class="err" id="e"></div><button class="btn blue">Send</button></form>${footer()}</div>`);
    $('#rf').onsubmit = async e => { e.preventDefault(); e.submitter.disabled = true; try { await api('/tickets/' + id, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); boot(); } catch (x) { $('#e').textContent = x.message; e.submitter.disabled = false; } };
    return;
  }
  const list = await api('/tickets'), about = String(qs().get('about') || '').slice(0, 60); // ปุ่ม "ติดต่อเรา" ของแพลนองค์กร
  page(appNav('/support') + `<div class="wrap k4-pg k4-sup k4m"><section class="k4-ph"><div><h1 class="k4-h1">ติดต่อเรา</h1><p class="k4-lead">ปัญหาการใช้งาน การชำระเงิน หรือข้อเสนอแนะ ทีมงานจะตอบกลับที่นี่${me.email_verified ? ' และทางอีเมล' : ''}</p>
    <div class="k4-cta"><a class="btn blue k4-pri fb-admin" href="${FB_PAGE}" target="_blank" rel="noopener">${ic('msg', 'sm')} แชตกับแอดมินทางเพจ Facebook</a></div><p class="k4-hint">ตอบเร็วที่สุด · หรือส่งเรื่องด้านล่าง</p></div></section>
    ${k4Sec('ตอบจากข้อมูลบัญชีของคุณ', 'เลือกเรื่องที่สงสัย ระบบตอบจากบัญชีของคุณทันที ถ้ายังไม่ตรง ส่งเรื่องถึงทีมด้านล่างได้', `<div class="chips">${HELP_Q.map(([k, l]) => `<button type="button" class="btn out sm" data-hq="${k}">${l}</button>`).join('')}</div><div id="hla"></div>`, ' id="hlp"')}
    ${k4Sec('ส่งเรื่องถึงทีม', '', `<form id="nf"><label for="nfs">หัวข้อ</label><input id="nfs" name="subject" maxlength="120" value="${esc(about ? L4(`สนใจแพลน ${about}`, `About the ${about} plan`) : '')}" required><label for="nfb">รายละเอียด</label><textarea id="nfb" name="body" rows="5" maxlength="5000" required></textarea>
      <div class="err" id="e"></div><button class="btn blue">Submit</button></form>`)}
    ${list.length ? k4Sec('เรื่องของคุณ', '', list.map(t => `<a class="row tk" href="/support?id=${t.id}"><span>${esc(t.subject)}</span><span class="sp"></span>${TK[t.status] || ''}<span class="muted">${when(t.updated_at)}</span></a>`).join('')) : ''}${footer()}</div>`);
  if (about) $('#nfb').focus();
  document.querySelectorAll('[data-hq]').forEach(b => b.onclick = async () => {
    document.querySelectorAll('[data-hq]').forEach(x => { x.classList.toggle('blue', x === b); x.classList.toggle('out', x !== b); }); const box = $('#hla'); box.innerHTML = '<p class="muted">กำลังดู…</p>';
    let a; try { a = await helpAnswer(b.dataset.hq); } catch (x) { a = { html: esc(x.message) }; }
    box.innerHTML = `<div class="hla">${a.html}</div><button type="button" class="btn out sm" id="hlno">ยังไม่ตรง ส่งเรื่องถึงทีม</button>`;
    $('#hlno').onclick = () => { const f = $('#nf'); f.subject.value = b.textContent; f.body.value = (a.ctx ? a.ctx + '\n\n' : '') + 'รายละเอียดเพิ่มเติม: '; f.body.focus(); f.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  });
  $('#nf').onsubmit = async e => { e.preventDefault(); e.submitter.disabled = true; try { const r = await api('/tickets', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); go('/support?id=' + r.id); } catch (x) { $('#e').textContent = x.message; e.submitter.disabled = false; } };
};

// ---------- บล็อก: /blog = รายการ, /blog/<slug> = บทความ ----------
// /bot: หน้าสำหรับเจ้าของเว็บที่เห็นชื่อ KyberBot ใน log · ที่อยู่นี้อยู่ในชื่อที่บอตแจ้งทุกคำขอ · เขียนเฉพาะสิ่งที่ src/searchbot.js ทำจริง
const botPage = () => {
  const S = (th, en, items) => k4Sec(L4(th, en), '', `<ul class="k4-ls">${items.map(([a, b]) => `<li>${L4(a, b)}</li>`).join('')}</ul>`);
  pubPage('/bot', `<div class="wrap k4-pg k4m k4m-sec"><section class="k4-ph"><h1 class="k4-h1">KyberBot</h1><p class="k4-lead">${L4('KyberBot อ่านหน้าเว็บสาธารณะ เพื่อให้ AI ใน Kyber ค้นเจอเว็บของคุณตอนมีคนถาม และแนบลิงก์กลับไปที่หน้านั้น', 'KyberBot reads public web pages so the AI in Kyber can find your site when someone asks a question, and link back to the page it used.')}</p></section>
    ${S('บอตเก็บอะไร', 'What it keeps', [['คำในหน้า ชื่อหน้า คำอธิบายสั้น วันที่ และที่อยู่ของหน้า ไม่เก็บสำเนาทั้งหน้า', 'The words on the page, its title, a short description, the date and the address. It does not keep a full copy.'], ['เมื่อหน้าไหนอาจตอบคำถามได้ ระบบเปิดหน้านั้นอีกครั้งในตอนนั้น AI จึงอ่านเนื้อหาล่าสุด และคำตอบมีลิงก์ไปที่หน้าของคุณ', 'When a page may answer a question, it is opened again at that moment. The AI reads the current text and the answer links to your page.'], ['ถ้ามีคนถามถึงเว็บของคุณโดยตรง ระบบเปิดเว็บนั้นตอนที่ถาม ราว 10 หน้าเป็นอย่างมาก และอาจใช้ช่องค้นหาที่เว็บประกาศไว้ให้โปรแกรมใช้ (schema.org SearchAction)', 'When someone asks about your site by name, it is opened at that moment, about 10 pages at most. The search address your site publishes for programs (schema.org SearchAction) may be used too.'], ['ไอคอนของเว็บขนาดเล็ก แสดงข้างลิงก์ที่พากลับไปหน้าของคุณ ดึงใหม่ราวเดือนละครั้ง', 'A small copy of your site icon, shown next to the link back to your page. It is fetched again about once a month.'], ['Kyber ไม่ได้เทรนโมเดล AI เอง และไม่ขายเนื้อหาที่เก็บมา', 'Kyber does not train AI models, and does not sell what the bot collects.']])}
    ${S('บอตทำตัวอย่างไร', 'How it behaves', [['รู้จักเว็บใหม่จากลิงก์ในหน้าที่อ่าน เมื่อเว็บของเจ้าของต่างกันอย่างน้อย 3 รายลิงก์ไปหาเว็บเดียวกัน ลิงก์ที่ใส่ <code>nofollow</code> ไม่นับ', 'It learns about new sites from links on the pages it reads, once sites of at least 3 different owners link to the same place. Links marked <code>nofollow</code> do not count.'], ['แจ้งชื่อ <b>KyberBot/1.0</b> พร้อมลิงก์มาหน้านี้ทุกคำขอ', 'It sends the name <b>KyberBot/1.0</b> and a link to this page with every request.'], ['อ่าน robots.txt วันละครั้ง และทำตามทุกกฎ รวมถึง Crawl-delay', 'It reads robots.txt once a day and follows every rule, including Crawl-delay.'], ['ตอนเก็บหน้า บอตขอจากเว็บหนึ่งไม่เกินวินาทีละ 1 หน้า ถ้าเว็บตอบว่ารับไม่ไหว บอตหยุดแล้วค่อยกลับมาใหม่', 'While collecting, it asks one site for at most one page a second. If the site says it is busy, the bot stops and comes back later.'], ['ข้ามหน้าที่ใส่ <code>noindex</code> หรือ <code>noai</code> และข้ามเว็บที่แจ้งใน robots.txt ว่าไม่ให้ AI ค้น', 'It skips pages marked <code>noindex</code> or <code>noai</code>, and sites whose robots.txt says no to AI search.'], ['ไม่ล็อกอิน ไม่กรอกฟอร์ม และไม่หาทางผ่านหน้าตรวจว่าเป็นคนหรือหน้าที่ปฏิเสธบอต', 'It does not sign in or fill in forms, and it does not try to get past a robot check or a refusal.']])}
    ${k4Sec(L4('ถ้าไม่อยากให้บอตอ่านเว็บของคุณ', 'If you do not want it on your site'), '', `<p class="k4-tx">${L4('เพิ่มสองบรรทัดนี้ใน robots.txt จะปิดทั้งเว็บหรือบางส่วนก็ได้ บอตเห็นภายในราว 1 วัน แล้วเอาหน้าที่ห้ามอ่านออกจากผลค้น', 'Add these two lines to robots.txt, for the whole site or a part of it. The bot sees them within about a day and takes the pages you closed out of our results.')}</p>${pre(['robots.txt', 'User-agent: KyberBot\nDisallow: /'])}`)}
    ${S('ชื่ออื่นที่อาจเห็น', 'Another name you may see', [['<b>KyberReader/1.0</b> เปิดหน้าเดียวตามลิงก์ที่ผู้ใช้ส่งให้ AI อ่านเอง ไม่ได้ไล่เก็บทั้งเว็บ', '<b>KyberReader/1.0</b> opens a single page when a person gives its link to the AI. It does not go through a whole site.']])}
    <section class="k4-end k4-end-sm"><h2>${L4('มีคำถามเรื่องบอต', 'Questions about the bot?')}</h2><div class="k4-cta"><a class="btn blue k4-pri" href="${FB_PAGE}" target="_blank" rel="noopener">${L4('แชตกับแอดมิน', 'Chat with us')}</a></div></section>${pubFoot()}</div>`);
};
PAGES.security = async () => { // หน้าความปลอดภัยสำหรับองค์กร: เขียนเฉพาะสิ่งที่ระบบทำจริง
  await k4Need(); if (/^\/bot\/?$/.test(curl().pathname)) return botPage();
  let n = 0; const S = (t, items) => k4Sec(`<i>${++n}</i><span>${t}</span>`, '', `<ul class="k4-ls">${items.map(x => `<li>${x}</li>`).join('')}</ul>`);
  pubPage('/security', `<div class="wrap k4-pg k4m k4m-sec"><section class="k4-ph"><p class="k4-kick">Kyber สร้างโดย Hypatia</p><h1 class="k4-h1">ความปลอดภัยของข้อมูล</h1><p class="k4-lead">สรุปสั้น ๆ ว่าเราเก็บ ใช้ และลบข้อมูลของคุณอย่างไร สำหรับคนทำงานและทีม</p></section>
    <div class="k4-key"><div><b>ไม่นำแชตหรือไฟล์ของคุณไปเทรนโมเดล</b><span>ไม่ขายหรือแชร์ให้บุคคลอื่นเพื่อการตลาด</span></div><div><b>แชตที่ลบอยู่ในถังขยะ 30 วัน แล้วถูกลบถาวร</b><span>แชตเก็บไว้จนกว่าคุณจะลบ</span></div><div><b>ไม่มีใครเห็นแชตส่วนตัวของคนอื่น</b><span>รวมถึงหัวหน้าทีมและสมาชิก</span></div></div>
    ${S('ข้อมูลของคุณถูกใช้อย่างไร', ['Kyber <b>ไม่นำแชตหรือไฟล์ของคุณไปเทรนโมเดล</b> และไม่ขายหรือแชร์ให้บุคคลอื่นเพื่อการตลาด', 'ข้อความและไฟล์ที่คุณส่ง ถูกส่งต่อไปยังผู้ให้บริการโมเดลที่คุณเลือก (เช่น Claude, ChatGPT, Gemini, DeepSeek) เพื่อประมวลผลคำตอบเท่านั้น การเก็บข้อมูลฝั่งผู้ให้บริการเป็นไปตามนโยบายของผู้ให้บริการนั้น', 'งานที่เป็นความลับสูง แนะนำให้ตัดข้อมูลส่วนบุคคล (เลขบัตร รหัสผ่าน ข้อมูลลูกค้า) ออกก่อนส่ง'])}
    ${S('การเก็บและการลบ', ['แชตเก็บไว้จนกว่าคุณจะลบ · แชตที่ลบอยู่ในถังขยะ 30 วัน แล้วถูกลบถาวร', 'รูปที่ AI สร้างในแชตถูกลบอัตโนมัติหลัง 30 วัน (ดาวน์โหลดเก็บไว้ได้)', 'ระบบสำรองข้อมูลวันละครั้ง และเก็บไฟล์สำรองย้อนหลัง 14 วัน', 'ต้องการลบบัญชีและข้อมูลทั้งหมด ติดต่อแอดมินได้ที่หน้า <a href="/support">ติดต่อเรา</a>'])}
    ${S('การเข้ารหัสและบัญชี', ['เชื่อมต่อผ่าน HTTPS ทุกหน้า', 'โทเคนที่คุณเชื่อมต่อ (เช่น GitHub, Connector) ถูกเข้ารหัสด้วย AES-GCM ก่อนเก็บ', 'รหัสผ่านไม่ถูกเก็บในระบบของเรา (ใช้ระบบยืนยันตัวตนของ Firebase) · รองรับยืนยันตัวตน 2 ขั้น (แอป Authenticator) และ Passkey', 'ดูอุปกรณ์ที่ล็อกอินอยู่และสั่งออกจากระบบทุกเครื่องได้ที่หน้าบัญชี'])}
    ${S('สำหรับทีมและบริษัท', ['หัวหน้าทีมเห็นสัดส่วนการใช้งานของสมาชิก ส่งออกเป็น Excel ได้ และตั้งเพดานการใช้รายคนได้', 'หัวหน้าทีมปิดสิทธิ์ใช้ API ของสมาชิก และเพิกถอน API key ได้ทันที', 'มีประวัติการจัดการทีม (เพิ่ม/ลบสมาชิก เปลี่ยนสิทธิ์) ให้หัวหน้าทีมตรวจสอบ', 'หัวหน้าทีมและสมาชิก<b>ไม่เห็นแชตส่วนตัวของกันและกัน</b> · แชร์เฉพาะ Workspace ที่เลือกแชร์ให้ทีม'])}
    ${S('หน้าเว็บที่ AI สร้าง (Artifact)', ['เป็นส่วนตัวจนกว่าเจ้าของกดแชร์ · ปิดแชร์แล้วลิงก์ใช้ไม่ได้ทันที', 'โค้ดในหน้านั้นรันแยกจากบัญชีของคุณ (sandbox) อ่าน cookie หรือเรียกบัญชีของคุณไม่ได้', 'เว็บที่เผยแพร่ด้วย Kyber Sites (/s/...) รันแบบ sandbox เหมือนกัน คนเข้าชมไม่เสี่ยงโดนขโมยบัญชี Kyber · เว็บที่มีช่องรหัสผ่านเผยแพร่ไม่ได้ · ทุกเว็บมีปุ่มรายงาน'])}
    <section class="k4-end k4-end-sm"><h2>มีคำถามเรื่องความปลอดภัย <span>หรือต้องการเอกสารสำหรับฝ่ายจัดซื้อ</span></h2><div class="k4-cta"><a class="btn blue k4-pri" href="${FB_PAGE}" target="_blank" rel="noopener">แชตกับแอดมิน</a><a class="btn out" href="/support">ส่งเรื่อง</a></div></section>${pubFoot()}</div>`);
};
PAGES.gallery = async () => { // แกลเลอรีสาธารณะ: Artifact ที่เจ้าของเลือกโชว์
  const list = await api('/gallery').catch(() => []);
  await k4Need();
  pubPage('/gallery', `<div class="wrap k4-pg k4m k4m-gal"><section class="k4-ph"><div><h1 class="k4-h1">แกลเลอรีผลงาน AI</h1><p class="k4-lead">หน้าเว็บ แอป และเกม ที่ผู้ใช้สร้างด้วยการพิมพ์บอก AI · แตะเพื่อเปิดลองใช้</p>
    <div class="k4-cta"><a class="btn blue k4-pri" href="${me ? '/chat' : '/login?next=/chat'}">${ic('sparkles', 'sm')} สร้างของคุณเอง</a></div></div>
    <div class="k4-gfig"><div class="k4-how"><div><i>1</i><span>สร้าง <b>Artifact</b> ในแชต</span></div><div><i>2</i><span>เลือก <b>"แสดงในแกลเลอรี"</b> ตอนแชร์</span></div><div><i>3</i><span>เป็นส่วนตัวจนกว่าเจ้าของกดแชร์ · ปิดแชร์แล้วลิงก์ใช้ไม่ได้ทันที</span></div></div></div></section>
    ${k4Sec('ผลงานล่าสุด', `<p>Artifact ที่เจ้าของเลือกโชว์</p><p class="k4-cnt">${list.length} ชิ้น</p>`, list.length ? `<div class="gal">${list.map(a => `<a class="gal-card" href="/a/${encodeURIComponent(a.token)}" target="_blank" rel="noopener"><span class="gal-ic">${ic('code')}</span><b>${esc(a.title)}</b><small class="muted">${when(a.updated_at)}</small></a>`).join('')}</div>` : '<p class="k4-tx">ยังไม่มีผลงานในแกลเลอรี · สร้าง Artifact ในแชตแล้วเลือก "แสดงในแกลเลอรี" ตอนแชร์</p>')}${pubFoot()}</div>`);
};
const dayOf = t => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: 'numeric' });
const blogHead = (h, lead, c) => `<section class="k4-ph"><div><h1 class="k4-h1">${h}</h1><p class="k4-lead">${lead}</p><div class="seg"><a href="/blog" class="${c ? '' : 'on'}">บทความ</a><a href="/blog?c=1" class="${c ? 'on' : ''}">มีอะไรใหม่</a></div></div></section>`;
// เนื้อบทความ: เพิ่มจากในแชต 3 อย่าง คือรูปที่อยู่บรรทัดเดียวล้วน ![คำบรรยาย](/posts/x.webp) ลิงก์ในเว็บเรา [ข้อความ](/plans) และหัวข้อเป็น h2-h4 จริง
const postHTML = s => String(s).split(/^!\[([^\]\n]*)\]\((\/[\w./-]+\.(?:webp|png|jpg))\)$/m).reduce((o, x, i, a) => i % 3 ? o : o + md(x.replace(/\]\((\/[^)\s]*)\)/g, `](${location.origin}$1)`)).replaceAll(`href="${location.origin}/`, 'href="/').replace(/(href="\/[^"]*") target="_blank" rel="noopener"/g, '$1').replace(/<div class="h h([2-4])">(.*?)<\/div>/g, '<h$1 class="h h$1">$2</h$1>')
  + (a[i + 2] ? `<figure class="post-fig"><img src="${esc(a[i + 2])}" alt="${esc(a[i + 1])}" loading="lazy">${a[i + 1] ? `<figcaption>${esc(a[i + 1])}</figcaption>` : ''}</figure>` : ''), '');
PAGES.blog = async () => {
  const slugQ = decodeURIComponent(curl().pathname.split('/')[2] || '');
  await k4Need();
  if (slugQ) {
    const p = await api('/blog/' + encodeURIComponent(slugQ));
    document.title = p.title + ' · Kyber';
    pubPage('/blog', `<article class="wrap post-body k4-pg k4-post k4m"><p style="margin-top:24px"><a href="/blog">← บทความทั้งหมด</a></p>
      <h1 class="k4-h1" data-notr>${esc(p.title)}</h1><p class="k4-dt">${when(p.created_at)}</p>${p.cover?.startsWith('/') && !/^!\[/m.test(p.body) /* บทความที่มีรูปของตัวเอง: ปกใช้กับหน้าแรกและตอนแชร์พอ */ ? `<img class="cover" src="${esc(p.cover)}" alt="">` : ''}
      <div class="msg ai"><div class="b" data-notr>${postHTML(p.body)}</div></div><p style="margin:32px 0">${p.body.includes('](/coding)') ? `<a class="btn blue" href="/coding">${L4('ต่อเครื่องมือเขียนโค้ด', 'Connect your coding tool')}</a>` : `<a class="btn blue" href="/login">${L4('ลองใช้ Kyber', 'Try Kyber')}</a>`}</p></article>${pubFoot()}`);
    bindCopy(); return;
  }
  if (qs().get('c')) { // มีอะไรใหม่: โพสต์ที่ติ๊ก changelog เรียงใหม่สุดก่อน เปิดแล้วถือว่าเห็นแล้ว (ลบจุดแดง)
    const [list, rm] = await Promise.all([api('/changelog').catch(() => []), api('/roadmap').catch(() => [])]);
    try { localStorage.setItem('clSeen', String(list[0]?.created_at || Date.now())); } catch { /* ไม่มีที่เก็บ */ }
    pubPage('/blog', `<div class="wrap k4-pg k4m k4m-blog">${blogHead('มีอะไรใหม่', 'ฟีเจอร์และการปรับปรุงล่าสุดของ Kyber', 1)}
      ${rm.length ? k4Sec('กำลังจะมา · โหวตได้', 'กดโหวตฟีเจอร์ที่อยากได้ ทีมจะทำตามเสียงส่วนใหญ่ก่อน', rm.map(r => `<div class="k4-rm"><div><b>${esc(r.title)}</b><span class="k4-badge${r.status === 'done' ? ' ok' : ''}">${{ idea: 'ไอเดีย', planned: 'วางแผนแล้ว', doing: 'กำลังทำ', done: 'เสร็จแล้ว' }[r.status] || ''}</span>${r.body ? `<small>${esc(r.body)}</small>` : ''}</div><button type="button" class="btn ${r.mine ? 'blue' : 'out'} sm" data-rv="${r.id}" data-on="${r.mine ? 1 : 0}" ${r.status === 'done' ? 'disabled' : ''} aria-pressed="${r.mine}">${ic('up', 'sm')} ${r.votes}</button></div>`).join('')) : ''}
      ${k4Sec('อัปเดตล่าสุด', '', list.map(p => p.v ? `<article class="k4-cl" data-notr><p class="k4-dt" style="margin:0">${dayOf(p.created_at)}<span class="k4-ver">Kyber ${esc(p.v)}</span></p><h3>${esc(L4(p.t.th, p.t.en))}</h3><div class="msg ai"><div class="b"><ul>${p.d.map(i => `<li>${esc(L4(i.th, i.en))}</li>`).join('')}</ul></div></div></article>` : `<article class="k4-cl"><p class="k4-dt" style="margin:0">${dayOf(p.created_at)}</p><h3>${esc(p.title)}</h3><div class="msg ai"><div class="b">${md(p.body || p.summary || '')}</div></div></article>`).join('') || '<p class="k4-tx">ยังไม่มีอัปเดต</p>')}${pubFoot()}</div>`);
    app.querySelectorAll('[data-rv]').forEach(b => b.onclick = async () => { if (!me) return go('/login?next=' + encodeURIComponent(here())); try { await api(`/roadmap/${b.dataset.rv}/vote`, { method: 'POST', body: { on: b.dataset.on !== '1' } }); PAGES.blog(); } catch (x) { toast(x.message, 'bad'); } });
    bindCopy(); return;
  }
  const posts = await api('/blog');
  pubPage('/blog', `<div class="wrap k4-pg k4m k4m-blog">${blogHead('บล็อก', 'ข่าวสาร วิธีใช้ และเทคนิคการใช้ AI', 0)}
    ${k4Sec('บทความทั้งหมด', '', posts.length ? posts.map(p => `<a class="k4-po" href="/blog/${encodeURIComponent(p.slug)}"><time>${dayOf(p.created_at)}</time><div data-notr><b>${esc(p.title)}</b><span>${esc(p.summary || '')}</span></div></a>`).join('') : '<p class="k4-tx">ยังไม่มีบทความ</p>')}${pubFoot()}</div>`);
};

// ---------- สถานะระบบ ----------
const ST_FIRST = 10;
PAGES.status = async () => {
  const d = await api('/status'), down = d.models.filter(m => m.down), off = d.models.filter(m => m.paused).length, part = d.models.filter(m => m.part).length;
  await k4Need();
  const ms = d.models, okNow = ms.filter(m => m.state === 'ok').length, up = ms.length ? ms.reduce((a, m) => a + (+m.uptime || 0), 0) / ms.length : null;
  const g = ms.filter(m => m.ok24 != null), ok24 = g.length ? g.reduce((a, m) => a + m.ok24 * (m.n24 || 0), 0) / Math.max(1, g.reduce((a, m) => a + (m.n24 || 0), 0)) : null;
  pubPage('/status', `<div class="wrap k4-pg k4-st k4m"><section class="k4-ph"><p class="k4-kick">สถานะระบบ</p>
    <div class="k4-now${down.length ? ' warn' : ''}"><i></i><h1 class="k4-h1">${off ? L4(`หยุดพักชั่วคราว ${off} โมเดล`, `${off} model${off > 1 ? 's' : ''} paused for now`) : part ? L4(`${part} โมเดล<span class="v-nw">ตอบได้แค่บางคำขอ</span>`, `${part} model${part > 1 ? 's' : ''} can answer only some requests`) : down.length ? L4('บางโมเดลมีปัญหา', 'Some models have issues') : 'ระบบทำงานปกติ'}</h1></div>
    <div class="k4-up"><span>${off ? L4('เป็นปัญหาฝั่งเรา คำขอที่ตอบไม่ได้ไม่ถูกคิดเงิน', 'The problem is on our side. Requests that get no answer are not charged.') : part ? L4('เป็นปัญหาฝั่งเรา ข้อความสั้นกับโมเดลเล็กยังตอบได้ คำขอที่ตอบไม่ได้ไม่ถูกคิดเงิน', 'The problem is on our side. Short messages to small models still work. Requests that get no answer are not charged.') : down.length ? down.map(m => esc(m.name)).join(', ') : 'คำนวณจากการใช้งานจริงของลูกค้าทุกคน'}</span><span class="k4-badge">อัปเดต ${when(d.updated)}</span></div>
    ${ms.length ? `<div class="k4-stats"><div class="k4-stat"><b>${okNow}/${ms.length}</b><span>ทำงานปกติตอนนี้</span></div><div class="k4-stat"><b>${up.toFixed(1)}%</b><span>uptime เฉลี่ย 30 วัน</span></div>${ok24 != null ? `<div class="k4-stat"><b>${ok24.toFixed(1)}%</b><span>คำตอบสำเร็จ 24 ชม.</span></div>` : ''}</div>` : ''}</section>
    <section class="k4-sec k4m-full"><div class="k4m-bar"><div><h2 class="k4-h2">โมเดล</h2><p class="k4-sub">อัตราสำเร็จรายวันย้อนหลัง 30 วัน</p></div>
      ${ms.length > ST_FIRST ? `<label class="k4m-search">${ic('search', 'sm')}<input type="search" id="stq" placeholder="Find a model" aria-label="Find a model" autocomplete="off"></label>` : ''}</div>
      <div class="k4-lg"><span><i></i>ปกติ</span><span><i class="mid"></i>ผิดพลาดบางส่วน</span><span><i class="bad"></i>ผิดพลาดมาก</span><span><i class="none"></i>ไม่มีการใช้งานวันนั้น</span></div>
    <div class="k4m-models" id="stl">${d.models.map((m, i) => `<div class="card st" data-n="${esc(m.name.toLowerCase())}"${i >= ST_FIRST ? ' hidden' : ''}><div class="row"><b>${esc(m.name)}</b><span class="sp"></span><span class="k4-s ${m.state === 'down' ? 'bad' : m.down ? 'warn' : 'ok'}">${m.paused ? L4('หยุดพักชั่วคราว', 'Paused for now') : m.part ? L4('ตอบได้บางคำขอ', 'Some requests only') : m.routed || m.state === 'down' ? L4('ต้นทางขัดข้อง · ใช้ตัวสำรองให้อัตโนมัติ', 'Source is down · a backup answers automatically') : m.down ? 'ไม่เสถียร' : 'ปกติ'}</span><span class="muted">${m.uptime}% ใน 30 วัน</span></div>
      <div class="st-meta muted">${m.ok24 != null ? `<span>สำเร็จ 24 ชม. <b>${m.ok24}%</b></span>` : '<span>24 ชม.: ยังไม่มีการใช้งาน</span>'}${m.ttft ? `<span>เริ่มตอบเฉลี่ย <b>${(m.ttft / 1000).toFixed(1)} วิ</b></span>` : ''}${m.n24 ? `<span>${m.n24.toLocaleString(LOC)} ข้อความ</span>` : ''}</div>
      <div class="bars">${m.days.map(x => { const t = x.ok + x.err, r = t ? x.err / t : 0; return `<i class="${!t ? 'none' : r > 0.2 ? 'bad' : r > 0 ? 'mid' : 'good'}" title="${new Date(x.d).toLocaleDateString(LOC)} · สำเร็จ ${x.ok} · ผิดพลาด ${x.err}"></i>`; }).join('')}</div>
      <div class="row muted" style="font-size:12.5px"><span>30 วันก่อน</span><span class="sp"></span><span>วันนี้</span></div></div>`).join('')}</div>
      <p class="k4-tx" id="stn" hidden>ไม่พบโมเดลที่ค้นหา</p>
      ${ms.length > ST_FIRST ? `<div class="k4m-more"><button type="button" class="btn out" id="stall">Show all ${ms.length} models</button></div>` : ''}
      <p class="k4-note">มีปัญหา? <a href="/support">แจ้งเรา</a></p></section>
    ${k4Sec('ผลทดสอบจริงที่เราเปิดเผย', 'ทดสอบผ่าน API จริงของ Kyber ด้วย Kyber Harness ตัวเดียวกับแอปบนคอม · ตรวจผลด้วยเบราว์เซอร์จริงที่โมเดลมองไม่เห็น', `<div class="tw"><table class="st-tbl"><tr><th>งาน</th><th>โมเดล</th><th>ผลตรวจ</th><th>เวลา</th><th>ต้นทุน</th><th>Cache</th></tr>
        <tr><td rowspan="2">แอป Kanban 4 ไฟล์ แก้ต่อ 3 รอบ</td><td>Opus 5.5 Agent</td><td>16/16</td><td>5.1 นาที</td><td>฿8.82</td><td>62%</td></tr>
        <tr><td>Opus 5.5 Eco</td><td>16/16</td><td>8.4 นาที</td><td>฿10.33</td><td>20%</td></tr>
        <tr><td rowspan="2">เว็บร้านกาแฟ (เฉลี่ย 2 รอบ)</td><td>Opus 5.5 Agent</td><td>6/6</td><td>2.4 นาที</td><td>฿3.61</td><td>57%</td></tr>
        <tr><td>Opus 5.5 Eco</td><td>6/6</td><td>4.9 นาที</td><td>฿4.61</td><td>25%</td></tr></table></div>
      <p class="k4-note">ทดสอบ 27 พ.ย. 2026 · ต้นทุน = token ที่ผู้ให้บริการรายงาน × ราคาต้นทุน · ผลของงานอื่นอาจต่างจากนี้</p>`)}
    ${k4Sec('สิ่งที่เราทำเพื่อให้ตรวจสอบได้', '', `<ul class="k4-ls k4-num">
      <li>ทุกคำตอบแสดง token และลิมิตที่ใช้จริงใต้ข้อความ</li>
      <li>ถ้าโมเดลที่เลือกขัดข้อง ระบบสลับไปตัวสำรองอัตโนมัติ และบอกในแชตว่าตอบด้วยตัวไหน</li>
      <li>สถานะและอัตราสำเร็จในหน้านี้ คำนวณจากการใช้งานจริงของลูกค้าทุกคน ไม่ได้ใส่ตัวเลขเอง</li>
      <li>โมเดลที่ต้นทางเลิกให้บริการ เราซ่อนจากรายการทันที ไม่ปล่อยให้ลูกค้าเลือกแล้วเจอ error</li></ul>`)}${pubFoot()}</div>`);
  // รายการโมเดล: โชว์ 10 ตัวแรก · ค้นหาหรือกด Show all เพื่อดูทั้งหมด
  const cards = [...app.querySelectorAll('#stl .st')], q = $('#stq'), all = $('#stall'); let open = false;
  const draw = () => { const t = (q?.value || '').trim().toLowerCase(); let n = 0; cards.forEach((c, i) => { const on = t ? c.dataset.n.includes(t) : open || i < ST_FIRST; c.hidden = !on; if (on) n++; }); $('#stn').hidden = n > 0; if (all) all.parentNode.hidden = open || !!t; };
  if (q) q.oninput = draw; if (all) all.onclick = () => { open = true; draw(); };
};

// ---------- ใบเสร็จ (พิมพ์ / บันทึกเป็น PDF) ----------
PAGES.receipt = async () => {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const r = await api('/receipt/' + (+qs().get('id') || 0)), b = r.business;
  page(`<div class="receipt k4-rcpt k4m k4m-rcpt"><div class="row no-print k4-rcpt-bar"><a href="/plans">← กลับ</a><span class="sp"></span><button class="btn blue sm" id="pr">Print / Save PDF</button></div>
    <div class="paper"><div class="row"><div><h1>${esc(b.business_name || 'Kyber')}</h1>${b.business_address ? `<p>${esc(b.business_address).replace(/\n/g, '<br>')}</p>` : ''}${b.business_tax_id ? `<p>เลขประจำตัวผู้เสียภาษี ${esc(b.business_tax_id)}</p>` : ''}</div>
      <span class="sp"></span><div style="text-align:right"><h2>ใบเสร็จรับเงิน</h2><p>เลขที่ ${esc(r.no)}</p></div></div>
      <div class="k4-rcpt-meta"><div><small class="muted">ลูกค้า</small><p>${r.buyer?.name ? `${esc(r.buyer.name)}<br>${r.buyer.address ? esc(r.buyer.address).replace(/\n/g, '<br>') + '<br>' : ''}${r.buyer.tax_id ? 'เลขประจำตัวผู้เสียภาษี ' + esc(r.buyer.tax_id) + '<br>' : ''}<span class="muted">${esc(r.email)}</span>` : esc(r.email)}</p></div>
        <div><small class="muted">วันที่</small><p>${new Date(r.date).toLocaleDateString(LOC, { dateStyle: 'long' })}</p></div></div>
      <table><tr><th>รายการ</th><th style="text-align:right">จำนวนเงิน</th></tr>
        <tr><td>${esc(r.item)}</td><td style="text-align:right">฿${baht(r.amount + (r.discount || 0))}</td></tr>
        ${r.discount ? `<tr><td>ส่วนลด${r.coupon ? ` (${esc(r.coupon)})` : ''}</td><td style="text-align:right">-฿${baht(r.discount)}</td></tr>` : ''}
        <tr class="tot"><td>รวมทั้งสิ้น</td><td style="text-align:right">฿${baht(r.amount)}</td></tr></table>
      <div class="k4-rcpt-f"><p class="muted">ชำระแล้ว · ขอบคุณที่ใช้บริการ</p><p class="muted" style="font-size:12px">Kyber สร้างโดย Hypatia · © 2026 Hypatia</p></div></div>
    ${r.mine ? `<details class="card no-print" style="margin-top:16px"><summary><b>ออกในนามบริษัท</b> <span class="muted">ใส่ชื่อ ที่อยู่ และเลขผู้เสียภาษีของผู้ซื้อ (ใช้กับใบเสร็จทุกใบ)</span></summary>
      <form id="bif" class="sheet-form" style="margin-top:10px"><input name="name" maxlength="120" placeholder="ชื่อบริษัท / ผู้ซื้อ" value="${esc(r.buyer?.name || '')}"><textarea name="address" rows="2" maxlength="400" placeholder="ที่อยู่">${esc(r.buyer?.address || '')}</textarea><input name="tax_id" inputmode="numeric" maxlength="20" placeholder="เลขประจำตัวผู้เสียภาษี 13 หลัก" value="${esc(r.buyer?.tax_id || '')}"><button class="btn blue sm">บันทึก</button></form>
      <p class="muted" style="font-size:12.5px">เอกสารนี้เป็นใบเสร็จรับเงิน ไม่ใช่ใบกำกับภาษี</p></details>` : ''}</div>`);
  $('#pr').onclick = () => print();
  $('#bif')?.addEventListener('submit', async e => { e.preventDefault(); try { await api('/bill-info', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); toast('บันทึกแล้ว', 'ok'); PAGES.receipt(); } catch (x) { toast(x.message, 'bad'); } });
};

// ปัญหาที่คนใช้จริงเจอบนเว็บที่เผยแพร่: ข้อความ error ไฟล์ บรรทัด และโค้ดตรงนั้น · กดให้ AI แก้ = ส่งงานเข้าโปรเจกต์
async function siteErrSheet(s) {
  let d; try { d = await api(`/sites/${s.id}/errors`); } catch (x) { return toast(x.message, 'bad'); }
  const now = d.errors.filter(e => !e.old), old = d.errors.filter(e => e.old), at = e => (e.file ? `${e.file}:${e.line}` : e.page), row = e => `<article class="serr${e.old ? ' old' : ''}" data-e="${e.id}"><header><b data-notr>${esc(e.msg)}</b><button type="button" class="icon-btn sm ghost" data-ehide="${e.id}" aria-label="${L4('ซ่อนรายการนี้', 'Hide this one')}">${ic('x', 'sm')}</button></header>
    <p class="muted"><span data-notr>${esc(at(e))}</span> · ${L4(`${e.n.toLocaleString(LOC)} ครั้ง`, `${e.n.toLocaleString(LOC)} time${e.n > 1 ? 's' : ''}`)} · ${L4('ล่าสุด', 'last')} ${when(e.last_at)} · <span data-notr>${esc(e.ua)}</span></p>${e.code ? `<pre data-notr><code>${esc(e.code)}</code></pre>` : ''}</article>`;
  const ask = l => L4(`คนที่ใช้เว็บจริง (${s.slug}) เจอปัญหาพวกนี้ ช่วยหาสาเหตุแล้วแก้ให้หน่อย`, `People using the live site (${s.slug}) ran into these problems. Find the cause and fix them.`) + '\n\n' + l.slice(0, 8).map((e, i) => `${i + 1}. ${e.msg} · ${at(e)} · ${e.n}x · ${e.ua}${e.code ? '\n```\n' + e.code + '\n```' : ''}`).join('\n');
  sheet(L4('ปัญหาที่คนใช้เจอ', 'Problems visitors ran into'), `<div class="serrs">${now.length ? now.map(row).join('') : `<p class="muted">${L4('เวอร์ชันที่เปิดอยู่ยังไม่มีใครเจอปัญหา', 'Nobody has had a problem with the live version.')}</p>`}
    ${now.length ? `<div class="row"><button type="button" class="btn blue" id="sefix">${ic('sparkles', 'sm')} ${L4('ให้ AI แก้', 'Let the AI fix it')}</button><button type="button" class="btn ghost" id="seall">${L4('ซ่อนทั้งหมด', 'Hide all')}</button></div>` : ''}
    ${old.length ? `<h3>${L4('ก่อนอัปเดตล่าสุด และยังไม่เกิดอีก', 'Before the last update, not seen since')}</h3>${old.map(row).join('')}` : ''}
    <small class="muted">${L4('เก็บเฉพาะข้อความ error ตำแหน่งในโค้ด และชนิดเบราว์เซอร์ ไม่เก็บ IP หรือสิ่งที่คนพิมพ์ และลบเองใน 30 วัน', 'We keep the error text, the place in the code and the kind of browser. No IP addresses, nothing people type, and it is deleted after 30 days.')}</small></div>`, (dd, close) => {
    const gone = (n = 0) => { s.errs = n; const b = app.querySelector(`[data-errs="${s.id}"]`); if (!b) return; if (n) b.querySelector('.site-badge').textContent = n; else b.remove(); };
    dd.querySelectorAll('[data-ehide]').forEach(b => b.onclick = async () => { try { await api(`/sites/${s.id}/errors/${b.dataset.ehide}`, { method: 'DELETE' }); b.closest('.serr').remove(); gone(dd.querySelectorAll('.serr:not(.old)').length); } catch (e) { toast(e.message, 'bad'); } });
    const all = dd.querySelector('#seall'); if (all) all.onclick = async () => { try { await api(`/sites/${s.id}/errors`, { method: 'DELETE' }); gone(); close(); } catch (e) { toast(e.message, 'bad'); } };
    const fix = dd.querySelector('#sefix'); if (fix) fix.onclick = async () => { close(); if (d.src === 'project') { try { sessionStorage.setItem('kHandoff', JSON.stringify({ id: d.src_id, prompt: ask(now) })); } catch { /* ไม่มีที่เก็บ */ } return go('/code?p=' + d.src_id); } await copy(ask(now)); toast(L4('คัดลอกรายละเอียดแล้ว วางในแชตที่ทำเว็บนี้ได้เลย', 'Details copied. Paste them in the chat that made this site.'), 'ok'); go('/chat?open=art:' + d.src_id); };
  });
}
// ---------- Kyber Sites: เว็บของฉัน ----------
PAGES.sites = async () => {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const [d] = await Promise.all([api('/sites'), UI1 && v1Need()]), link = s => location.origin + '/s/' + s.slug + '/';
  const ST = { live: ['ok', L4('ออนไลน์', 'Live')], off: ['muted', L4('ปิดอยู่', 'Offline')], banned: ['bad', L4('ถูกระงับ', 'Suspended')] };
  const card = s => `<article class="card site-card" data-site="${s.id}">
    <div class="site-top"><span class="site-ic">${ic('globe')}</span><div class="site-name"><b>${esc(s.title)}</b><a href="${esc(link(s))}" target="_blank" rel="noopener">${esc(location.host)}/s/${esc(s.slug)}/</a></div><span class="pill ${ST[s.status]?.[0] || ''}">${ST[s.status]?.[1] || esc(s.status)}</span></div>
    <div class="site-meta muted"><span>v${s.live}${s.live !== s.ver ? ` (latest v${s.ver})` : ''}</span><span>${ic('eye', 'sm')} ${Number(s.views).toLocaleString(LOC)} ${L4('ครั้ง', 'views')}</span><span>${L4('อัปเดต', 'Updated')} ${when(s.updated_at)}</span><span>${s.src === 'project' ? L4('จากหน้า Code', 'From Code project') : L4('จาก Artifact', 'From Artifact')}</span></div>
    <div class="site-act"><button type="button" class="btn out sm" data-cp="${esc(link(s))}">${ic('copy', 'sm')} ${L4('คัดลอกลิงก์', 'Copy link')}</button><button type="button" class="btn out sm" data-pub="${s.id}" ${s.status === 'banned' ? 'disabled' : ''}>${ic('refresh', 'sm')} ${L4('อัปเดตจากงานล่าสุด', 'Update from source')}</button><button type="button" class="btn out sm" data-inbox="${s.id}">${ic('inbox', 'sm')} ${L4('ข้อความ', 'Messages')}${s.unread ? ` <span class="site-badge">${s.unread}</span>` : ''}</button>${s.errs ? `<button type="button" class="btn out sm site-errb" data-errs="${s.id}">${ic('alert', 'sm')} ${L4('ปัญหาจากคนใช้', 'Visitor errors')} <span class="site-badge">${s.errs}</span></button>` : ''}<button type="button" class="btn out sm" data-app="${s.id}">${ic('sparkles', 'sm')} ${L4('AI และข้อมูล', 'AI and data')}</button><button type="button" class="btn out sm" data-man="${s.id}">${ic('settings', 'sm')} ${L4('จัดการ', 'Manage')}</button></div></article>`;
  page(nav() + `<div class="wrap k4-pg k4-tool sites-wrap"><header class="shop-hero k4-phf"><div><h1>${L4('เว็บของฉัน', 'My sites')}</h1><p class="muted">${L4('เว็บที่เผยแพร่จากหน้า Code หรือ Artifact ใครมีลิงก์ก็เปิดดูได้', 'Anyone with the link can open a site you publish from Code or an Artifact.')}</p>
    ${d.paid ? `<p class="site-quota">${L4(`ใช้ <b>${d.sites.length}</b> จาก <b>${d.quota}</b> เว็บ`, `Using <b>${d.sites.length}</b> of <b>${d.quota}</b> sites`)}</p>` : ''}</div>${k4Fig('site')}</header>
    ${!d.paid ? `<div class="card k4-gate"><p>${L4('เผยแพร่เว็บได้ตั้งแต่แพลน Lite ขึ้นไป', 'Publishing a site is available from the Lite plan up')}</p><a class="btn blue k4-pri" href="/plans">${L4('ดูแพลน', 'View plans')}</a></div>`
      : d.sites.length ? d.sites.map(card).join('')
      : `<div class="card site-empty k4-gate"><h2>${L4('ยังไม่มีเว็บ', 'No sites yet')}</h2><p class="muted">${L4('สั่ง AI ให้ทำเว็บ แล้วกด <b>Publish</b> ในหน้า Code หรือกดแชร์ที่ Artifact ในแชต', 'Ask AI to build a site, then select <b>Publish</b> in Code or <b>Share</b> on an Artifact in Chat.')}</p><div class="row"><a class="btn blue k4-pri" href="/code">${ic('code', 'sm')} ${L4('เปิดหน้า Code', 'Open Code')}</a><a class="btn out" href="/chat">${ic('sparkles', 'sm')} ${L4('สั่งในแชต', 'Create in Chat')}</a></div></div>`}
    <details class="card site-help k4-open" open><summary><b>${L4('ใส่ฟอร์มติดต่อในเว็บอย่างไร', 'How do I add a contact form?')}</b></summary><p class="muted">${L4('ฟอร์มที่ส่งไปที่ <code>__form</code> จะเข้ากล่องข้อความของเว็บนั้น ลองใช้ตัวอย่างนี้', 'Forms that post to <code>__form</code> send messages to that site’s inbox. Try this example.')}</p><pre><code>${esc('<form method="post" action="__form">\n  <input name="email" type="email" required>\n  <textarea name="message"></textarea>\n  <input name="_gotcha" style="display:none">\n  <input type="hidden" name="_next" value="thanks.html">\n  <button>Send</button>\n</form>')}</code></pre><p class="muted">${L4('หรือสั่ง AI ให้เพิ่มฟอร์มติดต่อที่ส่งไปที่ __form เว็บทำงานแยกจากบัญชี Kyber ของคุณ คุกกี้และข้อมูลที่เว็บเก็บในเบราว์เซอร์จะหายเมื่อปิดหน้า และห้ามมีช่องรหัสผ่าน', 'You can also ask AI to add a contact form that posts to __form. Sites run in a sandbox separate from your Kyber account. Cookies and local storage disappear when the page closes. Password fields are prohibited.')}</p></details>
    ${footer()}</div>`);
  if (UI1) window.V1P?.sites(d.sites);
  const find = id => d.sites.find(s => s.id === +id);
  app.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => copy(b.dataset.cp, b));
  app.querySelectorAll('[data-pub]').forEach(b => b.onclick = async () => { b.disabled = true; try { const r = await pubSafe(`/sites/${b.dataset.pub}/publish`); if (!r) { b.disabled = false; return; } toast(L4(`อัปเดตเป็น v${r.ver} แล้ว · ${r.files} ไฟล์`, `Updated to v${r.ver} · ${r.files} files`), 'ok'); PAGES.sites(); } catch (x) { b.disabled = false; toast(x.message, 'bad'); } });
  app.querySelectorAll('[data-inbox]').forEach(b => b.onclick = async () => {
    const s = find(b.dataset.inbox); let list; try { list = await api(`/sites/${s.id}/forms`); } catch (x) { return toast(x.message, 'bad'); }
    sheet(L4('ข้อความจาก ', 'Messages from ') + s.title, list.length ? `<div class="site-inbox">${list.map(f => `<div class="card site-msg${f.seen ? '' : ' new'}" data-f="${f.id}"><div class="row"><small class="muted">${when(f.created_at)}</small><span class="sp"></span><button type="button" class="icon-btn sm ghost" data-fdel="${f.id}" aria-label="${L4('ลบข้อความ', 'Delete message')}">${ic('trash', 'sm')}</button></div>${Object.entries(f.data).map(([k, v]) => `<p><b>${esc(k)}</b> ${esc(v)}</p>`).join('')}</div>`).join('')}</div>` : `<p class="muted">${L4('ยังไม่มีข้อความ ฟอร์มที่ส่งเข้า <code>__form</code> จะมาอยู่ที่นี่', 'No messages yet. Forms submitted to <code>__form</code> will appear here.')}</p>`, dd => {
      dd.querySelectorAll('[data-fdel]').forEach(x => x.onclick = async () => { try { await api(`/sites/${s.id}/forms/${x.dataset.fdel}`, { method: 'DELETE' }); x.closest('.site-msg').remove(); } catch (e) { toast(e.message, 'bad'); } });
    });
    if (s.unread) { await api(`/sites/${s.id}/forms/seen`, { method: 'POST' }).catch(() => {}); s.unread = 0; b.querySelector('.site-badge')?.remove(); }
  });
  app.querySelectorAll('[data-app]').forEach(b => b.onclick = () => siteAppSheet(find(b.dataset.app)));
  app.querySelectorAll('[data-errs]').forEach(b => b.onclick = () => siteErrSheet(find(b.dataset.errs)));
  { const e = qs().get('e'), x = e && find(e); if (x) { history.replaceState(null, '', '/sites'); siteErrSheet(x); } } // จากการแจ้งเตือน
  const apiSite = location.hash.match(/^#apis-(\d+)$/);
  if (apiSite && find(apiSite[1])) siteAppSheet(find(apiSite[1]), true);
  app.querySelectorAll('[data-man]').forEach(b => b.onclick = async () => {
    const s = find(b.dataset.man); let x; try { x = await api('/sites/' + s.id); } catch (e) { return toast(e.message, 'bad'); }
    const max = Math.max(1, ...x.days.map(v => v.n)), days = x.days.slice().reverse();
    sheet(L4('จัดการเว็บ', 'Manage site'), `<div class="sheet-form"><label>${L4('ชื่อที่แสดง', 'Display name')}<input id="smt" maxlength="80" value="${esc(s.title)}"></label><button type="button" class="btn out sm" id="sms">${L4('บันทึกชื่อ', 'Save name')}</button>
      ${s.status !== 'banned' ? `<label class="sw-row"><span class="sw"><input type="checkbox" id="smo" ${s.status === 'live' ? 'checked' : ''}><span></span></span> ${L4('เปิดเว็บให้คนทั่วไปเข้าดู', 'Make site public')}</label>` : `<p class="bad">${L4('ผู้ดูแลระงับเว็บนี้ไว้ ติดต่อ<a href="/support">ฝ่ายช่วยเหลือ</a>', 'An administrator suspended this site. Contact <a href="/support">support</a>')}</p>`}
      ${x.site.dex_made ? `<label class="sw-row"><span class="sw"><input type="checkbox" id="smg" ${x.site.gallery ? 'checked' : ''}><span></span></span> ${L4('แสดงในแกลเลอรีของ OpenDex', 'Show in OpenDex gallery')}</label>` : ''}
      <b>${L4('คนเข้าดู 14 วันล่าสุด', 'Views in the last 14 days')}</b>${days.length ? `<div class="site-chart" role="img" aria-label="${L4('คนเข้าดูรายวัน', 'Daily views')}">${days.map(v => `<i style="height:${Math.max(4, v.n / max * 100)}%" title="${esc(v.day)} · ${v.n} ${L4('ครั้ง', 'views')}"></i>`).join('')}</div>` : `<small class="muted">${L4('ยังไม่มีคนเข้าดู', 'No views yet')}</small>`}
      <b>${L4('เวอร์ชัน', 'Versions')}</b><div class="site-vers">${x.versions.map(v => `<div class="row"><span>v${v.ver}</span><small class="muted">${when(v.created_at)} · ${Math.max(1, Math.round(v.size / 1024))}KB</small><span class="sp"></span><button type="button" class="btn out sm" data-rb="${v.ver}">${L4('ใช้เวอร์ชันนี้', 'Use this version')}</button></div>`).join('')}</div>
      <button type="button" class="btn red" id="smd">${ic('trash', 'sm')} ${L4('ลบเว็บนี้', 'Delete this site')}</button></div>`, (dd, close) => {
      dd.querySelector('#sms').onclick = async () => { try { await api('/sites/' + s.id, { method: 'PATCH', body: { title: dd.querySelector('#smt').value } }); toast(L4('บันทึกแล้ว', 'Saved'), 'ok'); close(); PAGES.sites(); } catch (e) { toast(e.message, 'bad'); } };
      const g = dd.querySelector('#smg'); if (g) g.onchange = async () => { g.disabled = true; try { await api('/sites/' + s.id, { method: 'PATCH', body: { gallery: g.checked } }); toast(L4('บันทึกแล้ว', 'Saved'), 'ok'); } catch (e) { g.checked = !g.checked; toast(e.message, 'bad'); } finally { g.disabled = false; } };
      const o = dd.querySelector('#smo'); if (o) o.onchange = async () => { try { await api('/sites/' + s.id, { method: 'PATCH', body: { status: o.checked ? 'live' : 'off' } }); toast(o.checked ? L4('เปิดเว็บแล้ว', 'Site is live') : L4('ปิดเว็บแล้ว ลิงก์ยังเป็นของคุณ', 'Site is offline. Your link is reserved.'), 'ok'); PAGES.sites(); } catch (e) { o.checked = !o.checked; toast(e.message, 'bad'); } };
      dd.querySelectorAll('[data-rb]').forEach(r => r.onclick = async () => { try { await api(`/sites/${s.id}/rollback`, { method: 'POST', body: { ver: +r.dataset.rb } }); toast(L4(`เว็บแสดง v${r.dataset.rb} แล้ว`, `Site now shows v${r.dataset.rb}`), 'ok'); close(); } catch (e) { toast(e.message, 'bad'); } });
      dd.querySelector('#smd').onclick = async () => { if (!confirm(L4(`ลบ ${s.slug} ถาวรไหม ลิงก์จะใช้ไม่ได้ทันที และข้อความจากฟอร์มจะถูกลบทั้งหมด`, `Permanently delete ${s.slug}? The link will stop working immediately and all form messages will be deleted.`))) return; try { await api('/sites/' + s.id, { method: 'DELETE' }); toast(L4('ลบเว็บแล้ว', 'Site deleted'), 'ok'); close(); PAGES.sites(); } catch (e) { toast(e.message, 'bad'); } };
    });
  });
};

// ---------- AI ประชุม ----------
const meetT = t => { t = Math.floor(t || 0); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
const meetDur = t => { t = Math.round(t || 0); return t >= 3600 ? `${Math.floor(t / 3600)} ชม. ${Math.round(t % 3600 / 60)} นาที` : t >= 60 ? `${Math.round(t / 60)} นาที` : `${t} วินาที`; };
const MEET_ST = { recording: ['warn', 'กำลังอัด'], processing: ['', 'กำลังถอดเสียง'], summarizing: ['', 'กำลังสรุป'], done: ['ok', 'เสร็จแล้ว'] };
let meetRec = null;
PAGES.meetings = async () => {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const id = +qs().get('id');
  if (id) return meetDetail(id);
  const d = await api('/meetings');
  const row = m => `<a class="card meet-row" href="/meetings?id=${m.id}"><span class="site-ic">${ic('mic')}</span><span class="meet-name"><b>${esc(m.title)}</b><small class="muted">${when(m.created_at)} · ${meetDur(m.dur)}</small></span><span class="pill ${MEET_ST[m.status]?.[0] || ''}">${MEET_ST[m.status]?.[1] || esc(m.status)}</span></a>`;
  page(nav() + `<div class="wrap k4-pg k4-tool sites-wrap"><header class="shop-hero k4-phf"><div><h1>AI ประชุม</h1><p class="muted">อัดเสียงหรืออัปไฟล์ประชุม ได้บทถอดความแยกคนพูด สรุป ข้อตกลง และงานที่ต้องทำ</p></div>${k4Fig('wave')}</header>
    ${d.ready === false ? '<div class="card k4-gate"><p class="muted">ยังไม่เปิดใช้ AI ประชุม (รอผู้ดูแลตั้งค่า)</p></div>' : `<div class="meet-start">
      <button type="button" class="btn blue k4-pri meet-big" id="mrec">${ic('mic')} เริ่มอัดประชุม</button>
      <label class="btn out meet-big">${ic('clip')} อัปไฟล์เสียง/วิดีโอ<input type="file" id="mfile" accept="audio/*,video/mp4,video/quicktime,.m4a,.mp3,.wav" hidden></label>
      <input id="mtitle" maxlength="100" placeholder="ชื่อการประชุม (ไม่ใส่ก็ได้ AI ตั้งให้)" aria-label="ชื่อการประชุม"></div>
      <div id="mrecbox"></div>`}
    <div class="row meet-search"><input type="search" id="mq" placeholder="ค้นหาในทุกการประชุม เช่น ชื่อคน หัวข้อ" aria-label="ค้นหาการประชุม"></div>
    <div id="mlist">${d.items.length ? d.items.map(row).join('') : '<p class="muted k4-empty">ยังไม่มีการประชุม</p>'}</div>
    <p class="muted meet-note">หักลิมิตแพลนตามความยาวเสียง · ไฟล์เสียงเก็บ 30 วัน บทถอดความเก็บจนกว่าคุณจะลบ</p>${footer()}</div>`);
  let tq; $('#mq').oninput = e => { clearTimeout(tq); tq = setTimeout(async () => { const q = e.target.value.trim(); const r = q ? await api('/meetings?q=' + encodeURIComponent(q)) : d; $('#mlist').innerHTML = r.items.map(row).join('') || '<p class="muted k4-empty">ไม่พบ</p>'; }, 300); };
  if (d.ready === false) return;
  $('#mfile').onchange = e => { const f = e.target.files[0]; if (f) meetFileSheet(f); e.target.value = ''; };
  $('#mrec').onclick = () => meetStartRec();
  if (qs().get('rec') === '1') history.replaceState(null, '', '/meetings');
};
async function meetStartRec() {
  if (!navigator.mediaDevices?.getUserMedia) return toast('เบราว์เซอร์นี้อัดเสียงไม่ได้ ลองอัปไฟล์แทน', 'bad');
  let m; try { m = await api('/meetings', { method: 'POST', body: { title: $('#mtitle')?.value || '' } }); } catch (x) { return toast(x.message, 'bad'); }
  const box = $('#mrecbox'); $('.meet-start').hidden = true;
  box.innerHTML = `<div class="card meet-live"><div class="meet-dot" aria-hidden="true"></div><div class="meet-clock" id="mclock" aria-live="off">0:00</div><div class="meet-lvl"><i id="mlvl"></i></div>
    <small class="muted" id="mst" aria-live="polite">กำลังอัด · ส่งเสียงขึ้นทุก 3 นาที</small><div class="row" style="justify-content:center;gap:8px"><button type="button" class="btn out" id="mpause">หยุดชั่วคราว</button><button type="button" class="btn red" id="mstop">${ic('stop', 'sm')} จบและสรุป</button></div>
    <small class="muted">วางมือถือใกล้คนพูด อย่าล็อกจอหรือสลับแอปนานระหว่างอัด</small></div>`;
  try { meetRec = await meetRecorder(m.id, { onLevel: v => { const l = $('#mlvl'); if (l) l.style.width = Math.min(100, v * 160) + '%'; }, onState: s => { const e = $('#mst'); if (e && !s.idle) e.textContent = `ส่งแล้ว ${s.sent} ช่วง${s.left ? ` · รอส่ง ${s.left}` : ''}${s.failed ? ` · ส่งไม่สำเร็จ ${s.failed}` : ''}`; } }); }
  catch { box.innerHTML = ''; $('.meet-start').hidden = false; await api('/meetings/' + m.id, { method: 'DELETE' }).catch(() => {}); return toast('เปิดไมค์ไม่ได้ อนุญาตไมค์ในเบราว์เซอร์ก่อน', 'bad'); }
  const tick = setInterval(() => { const c = $('#mclock'); if (!c || !meetRec) return clearInterval(tick); c.textContent = meetT(meetRec.seconds); }, 500);
  const guard = e => { e.preventDefault(); e.returnValue = ''; }; addEventListener('beforeunload', guard);
  let paused = false; $('#mpause').onclick = e => { paused = !paused; meetRec.pause(paused); e.target.textContent = paused ? 'อัดต่อ' : 'หยุดชั่วคราว'; box.querySelector('.meet-live').classList.toggle('paused', paused); };
  $('#mstop').onclick = async e => {
    e.target.disabled = true; $('#mpause').disabled = true; $('#mst').textContent = 'กำลังส่งเสียงช่วงสุดท้าย…';
    const up = meetRec.up; await meetRec.stop(); meetRec = null; clearInterval(tick); removeEventListener('beforeunload', guard);
    $('#mst').textContent = 'กำลังถอดเสียงและสรุป… (ปิดหน้านี้ได้ ระบบทำต่อให้)';
    meetFinish(m.id, up).finally(() => go('/meetings?id=' + m.id));
  };
}
async function meetDetail(id) {
  let m; try { m = await api('/meetings/' + id); } catch (x) { return page(nav() + `<div class="wrap k4-pg k4-tool"><p class="bad">${esc(x.message)}</p><a href="/meetings">← การประชุมทั้งหมด</a></div>`); }
  const sp = m.speakers || {}, name = s => sp[s] || s, sum = m.summary, busy = ['processing', 'summarizing', 'recording'].includes(m.status);
  const spk = [...new Set(m.lines.map(l => l.s))], hue = s => (spk.indexOf(s) * 67 + 200) % 360;
  const failed = m.seg_list.filter(s => s.status === 'error'), done = m.seg_list.filter(s => s.status === 'done').length;
  const sumHTML = sum ? `<section class="card meet-sum"><h2>สรุป</h2><div class="msg ai"><div class="b">${md(sum.summary || '')}</div></div>
    ${sum.decisions?.length ? `<h3>ข้อตกลง</h3><ul>${sum.decisions.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${sum.actions?.length ? `<h3>งานที่ต้องทำ</h3><div class="tw"><table class="tbl meet-act"><tr><th>ใคร</th><th>ทำอะไร</th><th>ภายใน</th></tr>${sum.actions.map(a => `<tr><td>${esc(name(a.who))}</td><td>${esc(a.what)}</td><td>${esc(a.when || '-')}</td></tr>`).join('')}</table></div>` : ''}</section>` : '';
  page(nav() + `<div class="wrap k4-pg k4-tool sites-wrap meet-detail"><p><a href="/meetings">← การประชุมทั้งหมด</a></p>
    <header class="meet-h"><h1 id="mt" title="แตะเพื่อแก้ชื่อ">${esc(m.title)}</h1><p class="muted">${when(m.created_at)} · ${meetDur(m.dur)} · ${spk.length} คนพูด <span class="pill ${MEET_ST[m.status]?.[0] || ''}">${MEET_ST[m.status]?.[1] || ''}</span></p></header>
    ${busy ? `<div class="card meet-prog k4-live"><div class="meter"><div class="fill" style="width:${m.status === 'summarizing' ? 92 : Math.round(done / Math.max(1, m.seg_list.length) * 85)}%"></div></div><small class="muted">${m.status === 'recording' ? 'ยังอัดอยู่ หรือปิดหน้าไประหว่างอัด · ' : ''}ถอดแล้ว ${done}/${m.seg_list.length} ช่วง · หน้านี้อัปเดตเอง</small>${m.status === 'recording' ? '<button type="button" class="btn out sm" id="mfin">จบการอัดและสรุปเลย</button>' : ''}</div>` : ''}
    ${m.error ? `<p class="bad">${esc(m.error)}</p>` : ''}${failed.length ? `<div class="card"><p class="bad">ถอดไม่สำเร็จ ${failed.length} ช่วง: ${esc(failed[0].error || '')}</p><button type="button" class="btn out sm" id="mretry">${ic('refresh', 'sm')} ลองใหม่</button></div>` : ''}
    <div class="site-act meet-tools">${sum ? `<button type="button" class="btn blue sm" id="mchat">${ic('msg', 'sm')} ถามเกี่ยวกับประชุมนี้</button>` : ''}<button type="button" class="btn out sm" id="mdoc">${ic('download', 'sm')} Word</button><button type="button" class="btn out sm" id="mcopy">${ic('copy', 'sm')} คัดลอกสรุป</button><button type="button" class="btn out sm" id="mspk">${ic('users', 'sm')} ตั้งชื่อคนพูด</button><button type="button" class="btn ghost sm" id="mdel">${ic('trash', 'sm')} ลบ</button></div>
    ${sumHTML}
    <section class="card meet-tr"><h2>บทถอดความ</h2>${m.audio ? '<audio id="maud" controls preload="none" hidden></audio>' : '<p class="muted">ไฟล์เสียงถูกลบแล้ว (เก็บ 30 วัน)</p>'}
      ${m.lines.length ? m.lines.map(l => `<p class="meet-line"><button type="button" class="meet-ts" data-n="${l.n}" data-o="${l.o}" ${m.audio ? '' : 'disabled'} aria-label="เล่นจาก ${meetT(l.t)}">${meetT(l.t)}</button><b style="--h:${hue(l.s)}">${esc(name(l.s))}</b><span>${esc(l.x)}</span></p>`).join('') : '<p class="muted">ยังไม่มีข้อความ</p>'}</section>${footer()}</div>`);
  const aud = $('#maud');
  app.querySelectorAll('.meet-ts').forEach(b => b.onclick = () => { if (!aud) return; const src = `/api/meetings/${id}/audio/${b.dataset.n}`; aud.hidden = false; const seek = () => { aud.currentTime = +b.dataset.o; aud.play().catch(() => {}); }; if (!aud.src.endsWith(src)) { aud.src = src; aud.addEventListener('loadedmetadata', seek, { once: true }); aud.load(); } else seek(); app.querySelectorAll('.meet-line.on').forEach(x => x.classList.remove('on')); b.parentElement.classList.add('on'); });
  const text = () => `${m.title}\n${when(m.created_at)} · ${meetDur(m.dur)}\n\n${sum ? `สรุป\n${(sum.summary || '').replace(/[*#_`]/g, '')}\n\n${sum.decisions?.length ? 'ข้อตกลง\n' + sum.decisions.map(x => '• ' + x).join('\n') + '\n\n' : ''}${sum.actions?.length ? 'งานที่ต้องทำ\n' + sum.actions.map(a => `• ${name(a.who)}: ${a.what}${a.when ? ' (ภายใน ' + a.when + ')' : ''}`).join('\n') : ''}` : ''}`;
  $('#mcopy').onclick = e => copy(text(), e.target);
  $('#mdoc').onclick = () => { // Word เปิดไฟล์ HTML นามสกุล .doc ได้ตรงๆ
    const h = `<html><head><meta charset="utf-8"><title>${esc(m.title)}</title></head><body style="font-family:Tahoma,sans-serif"><h1>${esc(m.title)}</h1><p>${when(m.created_at)} · ${meetDur(m.dur)}</p>${sum ? `<h2>สรุป</h2>${md(sum.summary || '')}${sum.decisions?.length ? `<h2>ข้อตกลง</h2><ul>${sum.decisions.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${sum.actions?.length ? `<h2>งานที่ต้องทำ</h2><table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>ใคร</th><th>ทำอะไร</th><th>ภายใน</th></tr>${sum.actions.map(a => `<tr><td>${esc(name(a.who))}</td><td>${esc(a.what)}</td><td>${esc(a.when || '-')}</td></tr>`).join('')}</table>` : ''}` : ''}<h2>บทถอดความ</h2>${m.lines.map(l => `<p><b>[${meetT(l.t)}] ${esc(name(l.s))}:</b> ${esc(l.x)}</p>`).join('')}</body></html>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + h], { type: 'application/msword' })); a.download = m.title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) + '.doc'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $('#mchat')?.addEventListener('click', async e => { e.target.disabled = true; try { const r = await api(`/meetings/${id}/chat`, { method: 'POST' }); go('/chat?id=' + r.chat_id); } catch (x) { e.target.disabled = false; toast(x.message, 'bad'); } });
  $('#mt').onclick = () => sheet('แก้ชื่อการประชุม', `<div class="sheet-form"><input id="mtn" maxlength="100" value="${esc(m.title)}"><button type="button" class="btn blue" id="mts">บันทึก</button></div>`, (dd, close) => { dd.querySelector('#mts').onclick = async () => { await api('/meetings/' + id, { method: 'PATCH', body: { title: dd.querySelector('#mtn').value } }); close(); meetDetail(id); }; });
  $('#mspk').onclick = () => sheet('ตั้งชื่อคนพูด', spk.length ? `<div class="sheet-form">${spk.map(s => `<label>${esc(s)}<input data-sp="${esc(s)}" maxlength="40" value="${esc(sp[s] || '')}" placeholder="ชื่อจริง"></label>`).join('')}<button type="button" class="btn blue" id="msps">บันทึก</button></div>` : '<p class="muted">ยังไม่มีคนพูด</p>', (dd, close) => {
    dd.querySelector('#msps')?.addEventListener('click', async () => { const o = {}; dd.querySelectorAll('[data-sp]').forEach(i => { o[i.dataset.sp] = i.value; }); await api('/meetings/' + id, { method: 'PATCH', body: { speakers: o } }); close(); meetDetail(id); });
  });
  $('#mdel').onclick = async () => { if (!confirm('ลบการประชุมนี้ถาวร? ทั้งเสียงและบทถอดความจะหาย')) return; await api('/meetings/' + id, { method: 'DELETE' }); go('/meetings'); };
  $('#mretry')?.addEventListener('click', async e => { e.target.disabled = true; e.target.textContent = 'กำลังถอดใหม่…'; await api(`/meetings/${id}/retry`, { method: 'POST' }).catch(x => toast(x.message, 'bad')); meetDetail(id); });
  $('#mfin')?.addEventListener('click', async e => { e.target.disabled = true; await api(`/meetings/${id}/finish`, { method: 'POST' }).catch(x => toast(x.message, 'bad')); meetDetail(id); });
  if (busy) setTimeout(() => { if (+qs().get('id') === id && document.body.dataset.page === 'meetings' && !document.querySelector('.sheet-bg')) meetDetail(id); }, 6000);
}

// แอป AI: เปิดให้เว็บเรียก AI (หักลิมิตของคุณ) + ดูข้อมูลที่เว็บเก็บ
// บันทึกทีละสิทธิ์ ไม่เปิดทั้ง API พร้อมกัน
async function connectedApis(box, id, focus) {
  const path = `/sites/${id}/apis`, save = body => api(path, { method: 'POST', body });
  let a;
  try { a = await api(path); } catch (e) { box.textContent = e.status === 403 ? 'Connected APIs require OpenDex access.' : 'Could not load connected APIs.'; return; }
  const { cfg, specs, usage } = a;
  const toggle = (attr, on, label) => `<label class="sw-row"><span class="sw"><input type="checkbox" ${attr} ${on ? 'checked' : ''}><span></span></span>${label}</label>`;
  box.innerHTML = `<b>Connected APIs</b>
    <button type="button" class="btn red" data-stop>Turn off all API access</button>
    ${toggle('data-cfg="on"', cfg.on, 'Let this site use connected APIs')}
    <small class="muted">Anyone visiting this public site can run enabled operations with your account. Never put keys in site code.</small>
    ${toggle('data-cfg="origin_lock"', cfg.origin_lock, 'Block calls from other websites')}
    <div class="row"><label>Calls per minute<input type="number" min="1" required value="${cfg.per_min}"></label><label>Calls per day<input type="number" min="1" required value="${cfg.per_day}"></label></div>
    <small class="muted">Each IP can make up to 10 calls per minute within these limits.</small>
    <button type="button" class="btn out sm" data-limits>Save limits</button>
    ${specs.map(s => `<details class="site-help" open><summary><b>${esc(s.name)}</b> · #${s.id}</summary>${s.operations.map(o => {
      const write = o.method !== 'GET';
      return `<label class="row"><input type="checkbox" data-spec="${s.id}" data-op="${esc(o.id)}" ${write ? 'data-write' : ''} ${o.enabled ? 'checked' : ''}><span>${esc(o.method)} ${esc(o.path)} ${write ? '<small class="api-write">changes data</small>' : ''}</span></label>
        <pre><code>${esc(`await kyber.api(${s.id}, '${o.id}', ${JSON.stringify(o.example)})`)}</code></pre>`;
    }).join('')}</details>`).join('') || '<small class="muted">Connect an API in <a href="/dex">OpenDex</a> to choose operations here.</small>'}
    <b>Last 7 days</b><table><thead><tr><th>Operation</th><th>Calls</th><th>Errors</th></tr></thead><tbody>
    ${usage.map(r => `<tr><td>#${r.spec_id} · ${esc(r.op_id)}</td><td>${r.calls}</td><td>${r.errors}</td></tr>`).join('') || '<tr><td colspan="3">No calls yet</td></tr>'}</tbody></table>
    <div class="row"><b>Recent calls</b><button type="button" class="btn out sm" data-refresh>Refresh</button></div>
    <div class="tw"><table><thead><tr><th>Time</th><th>Operation</th><th>Status</th><th>Duration</th></tr></thead><tbody data-calls></tbody></table></div>`;
  const refresh = box.querySelector('[data-refresh]'), calls = box.querySelector('[data-calls]');
  refresh.onclick = async () => {
    refresh.disabled = true;
    try {
      const rows = await api(path + '/log');
      calls.innerHTML = rows.map(r => `<tr><td>${new Date(r.at).toLocaleString('en-GB')}</td><td>#${r.spec_id} · ${esc(r.op_id)}</td><td>${r.status}</td><td>${r.ms} ms</td></tr>`).join('') || '<tr><td colspan="4">No calls yet</td></tr>';
    } catch { calls.innerHTML = '<tr><td colspan="4">Could not load recent calls.</td></tr>'; }
    finally { refresh.disabled = false; }
  };
  refresh.onclick();
  const stop = box.querySelector('[data-stop]'), switches = box.querySelectorAll('[type=checkbox]');
  stop.onclick = async () => {
    if (!confirm('Turn off all API access for this site? You will need to enable each operation again.')) return;
    stop.disabled = true; switches.forEach(c => c.disabled = true);
    try {
      await save({ stop_all: true });
      box.querySelectorAll('[data-cfg="on"],[data-op]').forEach(c => c.checked = false);
      toast('All API access is off', 'ok');
    } catch { toast('Could not turn off API access', 'bad'); }
    finally { stop.disabled = false; switches.forEach(c => c.disabled = false); }
  };
  switches.forEach(c => c.onchange = async () => {
    if (c.checked && c.hasAttribute('data-write') && !confirm(`Allow public visitors to run ${c.dataset.op}? This can change data in your account.`)) { c.checked = false; return; }
    c.disabled = stop.disabled = true;
    try { await save(c.dataset.cfg ? { [c.dataset.cfg]: c.checked } : { spec_id: +c.dataset.spec, op_id: c.dataset.op, enabled: c.checked }); }
    catch { c.checked = !c.checked; toast('Could not save API access', 'bad'); }
    finally { c.disabled = false; stop.disabled = !!box.querySelector('[type=checkbox]:disabled'); }
  });
  box.querySelector('[data-limits]').onclick = async () => {
    const [min, day] = box.querySelectorAll('[type=number]');
    if (!min.reportValidity() || !day.reportValidity()) return;
    try { await save({ per_min: +min.value, per_day: +day.value }); toast('Limits saved', 'ok'); } catch { toast('Could not save limits', 'bad'); }
  };
  if (focus) box.scrollIntoView({ block: 'start' });
}

async function siteAppSheet(s, focusApis = false) {
  let a; try { a = await api(`/sites/${s.id}/app`); } catch (x) { return toast(x.message, 'bad'); }
  const csv = rows => { const keys = [...new Set(rows.flatMap(r => Object.keys(r.data)))], q = v => { const t = String(v ?? ''); return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; }; return '﻿' + ['Time', ...keys].map(q).join(',') + '\n' + rows.map(r => [new Date(r.created_at).toLocaleString(LOC), ...keys.map(k => typeof r.data[k] === 'object' ? JSON.stringify(r.data[k]) : r.data[k])].map(q).join(',')).join('\n'); };
  sheet(L4('AI กับข้อมูล · ', 'AI and data · ') + s.title, `<div class="sheet-form">
    <label class="sw-row"><span class="sw"><input type="checkbox" id="aon" ${a.ai_on ? 'checked' : ''}><span></span></span> ${L4('ให้เว็บนี้ใช้ AI ได้ (หักจากลิมิตแพลนของคุณ)', 'Allow this site to use AI (counts toward your plan limits)')}</label>
    <label>${L4('โมเดล', 'Model')}<select id="amod"><option value="">${L4('ถูกที่สุดในแพลนของคุณ (แนะนำ)', 'Lowest cost on your plan (recommended)')}</option>${a.models.map(m => `<option value="${m.id}" ${m.id === a.ai_model ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
    <label>${L4('จำนวนครั้งต่อวัน · ผู้ชมแต่ละคนเรียกได้ 20 ครั้งต่อชั่วโมง', 'Daily call limit · Each visitor can make 20 calls per hour')}<input id="aday" type="number" min="1" max="5000" value="${a.ai_day}"></label>
    <button type="button" class="btn blue" id="asave">${L4('บันทึก', 'Save')}</button>
    <details class="site-help"><summary><b>${L4('วิธีใช้ AI กับข้อมูลในโค้ด', 'How to use AI and data in your code')}</b></summary><pre><code>${esc("const reply = await kyber.ai('Recommend a coffee', { system: 'You are a barista' });\nconst data = await kyber.ai('Rate it from 1 to 10', { json: true });\nawait kyber.db.add('orders', { name: 'Sam', qty: 2 });\nconst list = await kyber.db.list('guestbook');  // Requires public read access")}</code></pre><p class="muted">${L4('หรือสั่ง AI ในหน้า Code ว่า ทำแชตบอตร้านด้วย kyber.ai', 'Or ask AI in Code to build a shop chatbot using kyber.ai.')}</p></details>
    <section class="site-apis"></section>
    <b>${L4('ข้อมูลของเว็บ', 'Site data')}</b>${a.colls.length ? `<div class="site-vers">${a.colls.map(c => `<div class="row"><span><b>${esc(c.coll)}</b> <small class="muted">${c.n} ${L4('แถว', 'rows')}</small></span><span class="sp"></span><label class="sw-row" title="${L4('ผู้ชมอ่านตารางนี้ได้ เช่น สมุดเยี่ยม หรือตารางคะแนน', 'Visitors can read this table, such as a guestbook or leaderboard')}"><span class="sw"><input type="checkbox" data-pubc="${esc(c.coll)}" ${c.public ? 'checked' : ''}><span></span></span><small>${L4('ให้คนทั่วไปอ่านได้', 'Public read access')}</small></label><button type="button" class="btn out sm" data-view="${esc(c.coll)}">${L4('ดู', 'View')}</button></div>`).join('')}</div>` : `<small class="muted">${L4('ยังไม่มีข้อมูล ใช้ kyber.db.add() เพื่อเก็บข้อมูล', 'No data yet. Use kyber.db.add() to save data.')}</small>`}
    <small class="muted">${L4('ตารางเป็นส่วนตัวตั้งแต่แรก ผู้ชมเพิ่มแถวได้แต่อ่านไม่ได้ เว็บละไม่เกิน 5,000 แถว', 'Tables are private by default. Visitors can add rows but cannot read them. Each site can store up to 5,000 rows.')}</small></div>`, (d, close) => {
    connectedApis(d.querySelector('.site-apis'), s.id, focusApis);
    d.querySelector('#asave').onclick = async () => { try { await api(`/sites/${s.id}/app`, { method: 'PATCH', body: { ai_on: d.querySelector('#aon').checked, ai_model: +d.querySelector('#amod').value || null, ai_day: +d.querySelector('#aday').value } }); toast(L4('บันทึกแล้ว', 'Saved'), 'ok'); close(); } catch (x) { toast(x.message, 'bad'); } };
    d.querySelectorAll('[data-pubc]').forEach(c => c.onchange = async () => { const list = [...d.querySelectorAll('[data-pubc]:checked')].map(x => x.dataset.pubc); try { await api(`/sites/${s.id}/app`, { method: 'PATCH', body: { db_public: list } }); toast(c.checked ? L4('ผู้ชมอ่านตารางนี้ได้แล้ว', 'Visitors can now read this table') : L4('ตารางนี้เป็นส่วนตัวแล้ว', 'This table is now private'), 'ok'); } catch (x) { c.checked = !c.checked; toast(x.message, 'bad'); } });
    d.querySelectorAll('[data-view]').forEach(v => v.onclick = async () => {
      const coll = v.dataset.view; let rows; try { rows = await api(`/sites/${s.id}/data?coll=${encodeURIComponent(coll)}`); } catch (x) { return toast(x.message, 'bad'); }
      const keys = [...new Set(rows.flatMap(r => Object.keys(r.data)))].slice(0, 8);
      sheet(coll + ` (${rows.length})`, `<div class="row" style="gap:8px;margin-bottom:8px"><button type="button" class="btn out sm" id="dcsv">${ic('download', 'sm')} Excel (CSV)</button><button type="button" class="btn ghost sm" id="dclr">${ic('trash', 'sm')} ${L4('ล้างตาราง', 'Clear table')}</button></div>
        <div class="tw"><table class="tbl"><tr><th>${L4('เวลา', 'Time')}</th>${keys.map(k => `<th>${esc(k)}</th>`).join('')}<th></th></tr>${rows.map(r => `<tr><td class="muted">${when(r.created_at)}</td>${keys.map(k => `<td>${esc(typeof r.data[k] === 'object' ? JSON.stringify(r.data[k]) : r.data[k] ?? '')}</td>`).join('')}<td><button type="button" class="icon-btn sm ghost" data-rdel="${r.id}" aria-label="Delete">${ic('trash', 'sm')}</button></td></tr>`).join('')}</table></div>`, (dd, cl) => {
        dd.querySelector('#dcsv').onclick = () => { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' })); x.download = `${s.slug}-${coll}.csv`; x.click(); };
        dd.querySelector('#dclr').onclick = async () => { if (!confirm(L4(`ลบทุกแถวใน ${coll} ไหม`, `Delete all rows in ${coll}?`))) return; await api(`/sites/${s.id}/data?coll=${encodeURIComponent(coll)}`, { method: 'DELETE' }); cl(); toast(L4('ล้างตารางแล้ว', 'Table cleared'), 'ok'); };
        dd.querySelectorAll('[data-rdel]').forEach(x => x.onclick = async () => { await api(`/sites/${s.id}/data/${x.dataset.rdel}`, { method: 'DELETE' }); x.closest('tr').remove(); });
      });
    });
  });
}

// ---------- บอทตอบแชตลูกค้าแทนร้าน ----------
PAGES.bots = async () => {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const id = +qs().get('id');
  if (id) return botEdit(id);
  const d = await api('/bots');
  page(nav() + `<div class="wrap k4-pg k4-tool sites-wrap"><header class="shop-hero k4-phf"><div><h1>บอทตอบแชตร้าน</h1><p class="muted">AI ตอบลูกค้าบนเว็บของคุณ 24 ชม. จากข้อมูลร้านที่คุณสอน ไม่แน่ใจก็ขอเบอร์ลูกค้าส่งให้คุณทางอีเมล</p></div>${k4Fig('talk')}</header>
    ${!d.paid ? `<div class="card k4-gate"><p>บอทตอบแชตใช้ได้ตั้งแต่แพลน Lite ขึ้นไป</p><a class="btn blue k4-pri" href="/plans">ดูแพลน</a></div>`
      : `${d.bots.map(b => `<a class="card meet-row" href="/bots?id=${b.id}"><span class="site-ic" style="background:${esc(b.color)};color:#fff">${ic('msg')}</span><span class="meet-name"><b>${esc(b.name)}</b><small class="muted">${b.chats.toLocaleString(LOC)} บทสนทนา${b.leads ? ` · <b class="bad">${b.leads} ลูกค้ารอติดต่อกลับ</b>` : ''}</small></span><span class="pill ${b.on ? 'ok' : ''}">${b.on ? 'เปิด' : 'ปิด'}</span></a>`).join('')}
      ${d.bots.length < d.max ? `<button type="button" class="btn blue k4-pri meet-big" id="bnew" style="width:100%;margin-top:12px">${ic('plus')} สร้างบอทใหม่</button>` : ''}`}
    <p class="muted meet-note">หักลิมิตแพลนของคุณตามที่บอทตอบ · ลูกค้าแต่ละคนถามได้ 30 ข้อความ/ชม.</p>${footer()}</div>`);
  $('#bnew')?.addEventListener('click', () => sheet('สร้างบอท', `<div class="sheet-form"><label>ชื่อร้าน<input id="bnn" maxlength="60" placeholder="เช่น ร้านกาแฟบ้านนก"></label><label>ข้อมูลร้าน (เวลาเปิด ราคา เมนู ที่อยู่ การจัดส่ง นโยบายคืนของ)<textarea id="bnk" rows="6" placeholder="เปิดทุกวัน 8:00-18:00&#10;ลาเต้ 60 บาท อเมริกาโน่ 50 บาท&#10;ส่งฟรีในระยะ 3 กม."></textarea></label><button type="button" class="btn blue" id="bns">สร้าง</button></div>`, (dd, close) => {
    dd.querySelector('#bns').onclick = async e => { e.target.disabled = true; try { const b = await api('/bots', { method: 'POST', body: { name: dd.querySelector('#bnn').value, knowledge: dd.querySelector('#bnk').value } }); close(); go('/bots?id=' + b.id); } catch (x) { e.target.disabled = false; toast(x.message, 'bad'); } };
  }));
};
async function botEdit(id) {
  const [b, list] = await Promise.all([api('/bots/' + id), api('/bots')]), convos = await api(`/bots/${id}/convos`);
  const code = `<script src="${location.origin}/w/${b.token}.js" async></script>`, leads = convos.filter(c => c.lead);
  page(nav() + `<div class="wrap k4-pg k4-tool sites-wrap"><p><a href="/bots">← บอททั้งหมด</a></p><header class="meet-h"><h1>${esc(b.name)}</h1></header>
    <section class="card meet-sum"><h2>ติดตั้งบนเว็บ</h2><p class="muted">วางโค้ดนี้ก่อน &lt;/body&gt; ในเว็บของคุณ (WordPress, Wix, Shopify, เว็บที่ทำด้วย Kyber ฯลฯ)</p>
      <div class="row" style="flex-wrap:nowrap;gap:8px"><input readonly value="${esc(code)}" aria-label="โค้ดติดตั้ง"><button type="button" class="btn out sm" id="bcp">คัดลอก</button></div>
      <div class="row" style="gap:8px;margin-top:10px"><a class="btn out sm" href="/w/${esc(b.token)}" target="_blank" rel="noopener">${ic('msg', 'sm')} ลองคุยกับบอท</a></div></section>
    <section class="card meet-sum"><h2>ตั้งค่า</h2><form class="sheet-form" id="bf">
      <label class="sw-row"><span class="sw"><input type="checkbox" name="on" ${b.on ? 'checked' : ''}><span></span></span> เปิดบอท</label>
      <label>ชื่อร้าน<input name="name" maxlength="60" value="${esc(b.name)}"></label>
      <label>ข้อความทักทาย<input name="greeting" maxlength="300" value="${esc(b.greeting)}"></label>
      <label>ข้อมูลร้านที่บอทใช้ตอบ <small class="muted">(ยิ่งละเอียด ยิ่งตอบได้มาก · บอทจะไม่แต่งข้อมูลที่ไม่มีในนี้)</small><textarea name="knowledge" rows="10" maxlength="40000">${esc(b.knowledge)}</textarea></label>
      <label>ช่องทางติดต่อพนักงานที่บอทบอกลูกค้าได้ (ไม่บังคับ)<input name="contact" maxlength="200" value="${esc(b.contact)}" placeholder="LINE @myshop · โทร 02-xxx-xxxx"></label>
      <div class="form2"><div><label>สีหลัก<input name="color" type="color" value="${esc(b.color)}"></label></div><div><label>เพดานข้อความต่อวัน<input name="day_cap" type="number" min="1" max="5000" value="${b.day_cap}"></label></div></div>
      <label>โมเดล<select name="model_id"><option value="">ถูกที่สุดในแพลน (แนะนำ)</option>${list.models.map(m => `<option value="${m.id}" ${m.id === b.model_id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
      <button class="btn blue">บันทึก</button></form></section>
    <section class="card meet-sum"><h2>ลูกค้ารอติดต่อกลับ (${leads.length})</h2>${leads.length ? leads.map(c => `<div class="site-msg card${c.seen ? '' : ' new'}"><div class="row"><b>${esc(c.lead.name || 'ไม่ระบุชื่อ')}</b><span class="sp"></span><small class="muted">${when(c.updated_at)}</small></div><p><a href="${/^[0-9+\-\s]{6,}$/.test(c.lead.contact) ? 'tel:' + esc(c.lead.contact.replace(/\s/g, '')) : '#'}">${esc(c.lead.contact)}</a></p>${c.msgs.slice(-4).map(x => `<p class="muted"><b>${x.role === 'user' ? 'ลูกค้า' : 'บอท'}:</b> ${esc(x.content)}</p>`).join('')}</div>`).join('') : '<p class="muted">ยังไม่มี · เมื่อบอทตอบไม่ได้ จะขอเบอร์ลูกค้าแล้วส่งมาที่นี่และอีเมลคุณ</p>'}</section>
    <section class="card meet-sum"><h2>บทสนทนาล่าสุด</h2>${convos.length ? convos.slice(0, 50).map(c => `<details class="bot-cv"><summary><b>${esc((c.msgs.find(x => x.role === 'user')?.content || '(ทิ้งเบอร์อย่างเดียว)').slice(0, 60))}</b> <small class="muted">${when(c.updated_at)} · ${c.msgs.length} ข้อความ${c.handoff ? ' · ส่งต่อพนักงาน' : ''}</small></summary>${c.msgs.map(x => `<p><b>${x.role === 'user' ? 'ลูกค้า' : 'บอท'}:</b> ${esc(x.content)}</p>`).join('')}</details>`).join('') : '<p class="muted">ยังไม่มี</p>'}</section>
    <button type="button" class="btn red" id="bdel">${ic('trash', 'sm')} ลบบอทนี้</button>${footer()}</div>`);
  $('#bcp').onclick = e => copy(code, e.target);
  $('#bf').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), body = Object.fromEntries(f); body.on = f.has('on'); body.model_id = +body.model_id || null; body.day_cap = +body.day_cap; try { await api('/bots/' + id, { method: 'PATCH', body }); toast('บันทึกแล้ว', 'ok'); } catch (x) { toast(x.message, 'bad'); } };
  $('#bdel').onclick = async () => { if (!confirm('ลบบอทนี้? โค้ดที่ติดตั้งไว้จะหยุดทำงาน และบทสนทนาจะหายทั้งหมด')) return; await api('/bots/' + id, { method: 'DELETE' }); go('/bots'); };
  if (leads.some(c => !c.seen)) api(`/bots/${id}/leads`, { method: 'POST' }).catch(() => {});
}

// ---------- ดึงข้อมูลเอกสารทีละเยอะ → Excel ----------
async function exImages(f) { // ไฟล์ → รูป JPEG (ย่อไม่เกิน 1600px) · PDF = 2 หน้าแรก
  const toJpeg = async src => { const s = Math.min(1, 1600 / Math.max(src.width, src.height)), c = document.createElement('canvas'); c.width = Math.round(src.width * s); c.height = Math.round(src.height * s); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.85); };
  if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
    const pdf = await (await pdfLib()).getDocument({ data: await f.arrayBuffer() }).promise, out = [];
    for (let i = 1; i <= Math.min(2, pdf.numPages); i++) { const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 1.6 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; out.push(await toJpeg(c)); }
    return out;
  }
  if (!f.type.startsWith('image/')) throw new Error('รองรับรูปและ PDF');
  return [await toJpeg(await createImageBitmap(f))];
}
async function exXlsx(job) {
  await lib('xlsxStyle'); const X = window.XLSX, cols = ['ไฟล์', ...job.fields];
  const num = v => /^-?\d+(\.\d+)?$/.test(String(v).trim()) ? +v : v;
  const ws = X.utils.aoa_to_sheet([cols, ...job.rows.map(r => [r._file, ...job.fields.map(f => num(r[f] ?? ''))])]);
  ws['!cols'] = cols.map(c => ({ wch: Math.min(40, Math.max(10, c.length * 2, ...job.rows.map(r => String((c === 'ไฟล์' ? r._file : r[c]) ?? '').length))) }));
  cols.forEach((c, i) => { const a = X.utils.encode_cell({ r: 0, c: i }); if (ws[a]) ws[a].s = { font: { bold: true }, fill: { fgColor: { rgb: 'EEF0F6' } } }; });
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'ข้อมูล'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = job.title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) + '.xlsx'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
PAGES.extract = async () => {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const id = +qs().get('id'); if (id) return exJob(id);
  const d = await api('/extract');
  page(nav() + `<div class="wrap k4-pg k4-tool sites-wrap"><header class="shop-hero k4-phf"><div><h1>ดึงข้อมูลเอกสาร</h1><p class="muted">ใส่ใบเสร็จ สลิป ใบแจ้งหนี้ หรือนามบัตรทีละเยอะ (สูงสุด 200 ไฟล์) ได้ตาราง Excel ที่แยกช่องให้ครบ</p></div>${k4Fig('scan')}</header>
    ${!d.ready ? '<div class="card k4-gate"><p class="muted">แพลนของคุณยังไม่มีโมเดลที่อ่านรูปได้</p><a class="btn blue k4-pri" href="/plans">ดูแพลน</a></div>' : `<section class="card meet-sum"><h2>งานใหม่</h2><div class="sheet-form">
      <label>ชนิดเอกสาร<select id="xk">${Object.entries(d.kinds).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}<option value="custom">กำหนดช่องเอง</option></select></label>
      <small class="muted k4-fields" id="xf"></small><label id="xcl" hidden>ชื่อช่อง (คั่นด้วย , )<input id="xc" placeholder="ชื่อสินค้า, ราคา, จำนวน"></label>
      <label class="ex-drop k4-drop" id="xdrop"><b>${ic('clip')} เลือกไฟล์ หรือลากมาวางที่นี่</b><small>รูปและ PDF · PDF อ่าน 2 หน้าแรก</small><input type="file" id="xfile" multiple accept="image/*,application/pdf" hidden></label></div></section>`}
    <section class="card meet-sum"><h2>งานก่อนหน้า</h2>${d.jobs.length ? d.jobs.map(j => `<a class="meet-row ex-row" href="/extract?id=${j.id}"><span class="meet-name"><b>${esc(j.title)}</b><small class="muted">${when(j.created_at)} · ${j.n} ไฟล์</small></span>${ic('right', 'sm')}</a>`).join('') : '<p class="muted">ยังไม่มี</p>'}</section>
    <p class="muted meet-note">หักลิมิตแพลนตามจำนวนไฟล์ · ตรวจตัวเลขสำคัญก่อนใช้งานจริงเสมอ</p>${footer()}</div>`);
  if (!d.ready) return;
  const k = $('#xk'), show = () => { const c = k.value === 'custom'; $('#xcl').hidden = !c; $('#xf').innerHTML = c ? '' : '<span>ช่องที่ได้</span>' + d.kinds[k.value].fields.map(f => `<i>${esc(f)}</i>`).join(''); }; k.onchange = show; show();
  const start = async files => {
    files = [...files].filter(f => f.type.startsWith('image/') || /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)).slice(0, 200); if (!files.length) return toast('เลือกรูปหรือ PDF', 'bad');
    try { const j = await api('/extract', { method: 'POST', body: { kind: k.value, fields: k.value === 'custom' ? $('#xc').value.split(/[,\n]/) : undefined } }); exPending = files; history.pushState(null, '', '/extract?id=' + j.id); exJob(j.id); /* ไม่โหลดหน้าใหม่: ไฟล์ที่เลือกยังอยู่ในหน่วยความจำ */ } catch (x) { toast(x.message, 'bad'); }
  };
  $('#xfile').onchange = e => start(e.target.files);
  const z = $('#xdrop'); z.ondragover = e => { e.preventDefault(); z.classList.add('on'); }; z.ondragleave = () => z.classList.remove('on'); z.ondrop = e => { e.preventDefault(); z.classList.remove('on'); start(e.dataTransfer.files); };
};
let exPending = null;
async function exJob(id) {
  let job = await api('/extract/' + id); const files = exPending; exPending = null;
  const render = () => {
    const done = job.rows.length, err = job.rows.filter(r => r._err).length;
    $('#xbody').innerHTML = job.rows.map((r, i) => `<tr class="${r._err ? 'ex-err' : ''}"><td class="muted" title="${esc(r._err || '')}">${esc(r._file)}${r._err ? ` ${ic('alert', 'sm')}` : ''}</td>${job.fields.map(f => `<td contenteditable="true" data-i="${i}" data-f="${esc(f)}">${esc(r[f] ?? '')}</td>`).join('')}<td><button type="button" class="icon-btn sm ghost" data-del="${i}" aria-label="ลบแถว">${ic('trash', 'sm')}</button></td></tr>`).join('');
    $('#xsum').textContent = `${done} แถว${err ? ` · อ่านไม่ได้ ${err}` : ''}`;
    app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { job.rows.splice(+b.dataset.del, 1); save(); render(); });
  };
  let tm; const save = () => { clearTimeout(tm); tm = setTimeout(() => api('/extract/' + id, { method: 'PUT', body: { rows: job.rows } }).catch(x => toast(x.message, 'bad')), 600); };
  page(nav() + `<div class="wrap ex-wrap k4-pg k4-tool"><p><a href="/extract">← ดึงข้อมูลเอกสาร</a></p><header class="meet-h"><h1>${esc(job.title)}</h1><p class="muted" id="xsum"></p></header>
    <div class="meet-prog card" id="xprog" hidden><div class="meter"><div class="fill" style="width:0%"></div></div><small class="muted" aria-live="polite"></small></div>
    <div class="site-act"><button type="button" class="btn blue sm" id="xdl">${ic('download', 'sm')} ดาวน์โหลด Excel</button><label class="btn out sm">${ic('plus', 'sm')} เพิ่มไฟล์<input type="file" id="xmore" multiple accept="image/*,application/pdf" hidden></label><button type="button" class="btn ghost sm" id="xrm">${ic('trash', 'sm')} ลบงาน</button></div>
    <p class="muted" style="font-size:13px">แตะช่องในตารางเพื่อแก้ได้เลย · บันทึกอัตโนมัติ</p>
    <div class="tw ex-tw"><table class="tbl ex-tbl"><thead><tr><th>ไฟล์</th>${job.fields.map(f => `<th>${esc(f)}</th>`).join('')}<th></th></tr></thead><tbody id="xbody"></tbody></table></div>${footer()}</div>`);
  render();
  $('#xbody').addEventListener('input', e => { const c = e.target.closest('[data-i]'); if (!c) return; job.rows[+c.dataset.i][c.dataset.f] = c.textContent; save(); });
  $('#xdl').onclick = () => exXlsx(job).catch(x => toast(x.message, 'bad'));
  $('#xrm').onclick = async () => { if (!confirm('ลบงานนี้?')) return; await api('/extract/' + id, { method: 'DELETE' }); go('/extract'); };
  const run = async list => {
    const pg = $('#xprog'), bar = pg.querySelector('.fill'), lab = pg.querySelector('small'); pg.hidden = false; pg.classList.add('k4-live'); let n = 0, bad = 0, stop = false;
    const guard = e => { e.preventDefault(); e.returnValue = ''; }; addEventListener('beforeunload', guard);
    const q = [...list], worker = async () => { while (q.length && !stop) { const f = q.shift();
      try { const images = await exImages(f); const r = await api(`/extract/${id}/file`, { method: 'POST', body: { name: f.name, images } }); job.rows.push(r.row); }
      catch (x) { if (/ลิมิตเต็ม/.test(x.message)) { stop = true; toast('ลิมิตเต็ม หยุดไว้ก่อน ไฟล์ที่เหลือยังไม่ได้อ่าน', 'bad'); } bad++; job.rows.push({ _file: f.name, _err: x.message, ...Object.fromEntries(job.fields.map(k => [k, ''])) }); }
      n++; bar.style.width = Math.round(n / list.length * 100) + '%'; lab.textContent = `อ่านแล้ว ${n}/${list.length}${bad ? ` · ไม่สำเร็จ ${bad}` : ''}`; render(); } };
    await Promise.all([worker(), worker(), worker()]); // ทีละ 3 ไฟล์
    removeEventListener('beforeunload', guard); pg.classList.remove('k4-live'); if (bad) save(); lab.textContent = `เสร็จแล้ว ${n} ไฟล์${bad ? ` · ไม่สำเร็จ ${bad} (แถวสีแดง)` : ''}`;
  };
  $('#xmore').onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) run(l); };
  if (files?.length) run(files);
}

// ---------- แปลทั้งไฟล์คงรูปแบบ: Word / PowerPoint / Excel ----------
// แตกไฟล์ (zip ของ XML) → รวมข้อความต่อย่อหน้า (<w:p>/<a:p>) → แปลเป็นชุด → ใส่คำแปลในชิ้นแรกของย่อหน้า ชิ้นอื่นว่าง (คงตัวหนา/สี/ตาราง/รูปเดิม)
const TR_PARTS = { docx: /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/, pptx: /^ppt\/(slides\/slide\d+|notesSlides\/notesSlide\d+)\.xml$/, xlsx: /^xl\/sharedStrings\.xml$/ };
const trXmlEsc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const trXmlUn = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
function trSegments(xml, kind) { // คืน [{ text, runs:[{start,end}] }] ต่อย่อหน้า
  const P = kind === 'docx' ? /<w:p[ >][\s\S]*?<\/w:p>/g : kind === 'pptx' ? /<a:p>[\s\S]*?<\/a:p>/g : /<si>[\s\S]*?<\/si>/g;
  const T = kind === 'docx' ? /(<w:t(?: [^>]*)?>)([^<]*)(<\/w:t>)/g : kind === 'pptx' ? /(<a:t>)([^<]*)(<\/a:t>)/g : /(<t(?: [^>]*)?>)([^<]*)(<\/t>)/g;
  const out = [];
  for (const p of xml.matchAll(P)) { const runs = []; for (const t of p[0].matchAll(T)) runs.push({ start: p.index + t.index + t[1].length, end: p.index + t.index + t[1].length + t[2].length, raw: t[2] });
    const text = runs.map(r => trXmlUn(r.raw)).join(''); if (text.trim() && /\p{L}/u.test(text)) out.push({ text, runs }); }
  return out;
}
function trApply(xml, segs, outs, kind) { // แทนจากท้ายไปหน้า ตำแหน่งไม่เลื่อน
  const edits = [];
  segs.forEach((s, i) => s.runs.forEach((r, j) => edits.push({ ...r, v: j === 0 ? trXmlEsc(outs[i]) : '' })));
  edits.sort((a, b) => b.start - a.start);
  for (const e of edits) xml = xml.slice(0, e.start) + e.v + xml.slice(e.end);
  return kind === 'docx' ? xml.replace(/<w:t>/g, '<w:t xml:space="preserve">') : xml;
}
async function trFile(file, opt, onProg) {
  const kind = (/\.(docx|pptx|xlsx)$/i.exec(file.name)?.[1] || '').toLowerCase(); if (!kind) throw new Error('รองรับ .docx .pptx .xlsx');
  await lib('jszip'); const z = await JSZip.loadAsync(file);
  const parts = Object.keys(z.files).filter(n => TR_PARTS[kind].test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const docs = []; for (const n of parts) { const xml = await z.file(n).async('string'); docs.push({ n, xml, segs: trSegments(xml, kind) }); }
  const all = docs.flatMap(d => d.segs), total = all.length; if (!total) throw new Error('ไม่พบข้อความที่แปลได้ในไฟล์นี้');
  const outs = new Array(total); let done = 0;
  const batches = []; for (let i = 0, cur = [], len = 0; i <= total; i++) { const t = all[i]?.text; if (i === total || cur.length >= 60 || len + (t?.length || 0) > 9000) { if (cur.length) batches.push(cur); cur = []; len = 0; } if (i < total) { cur.push(i); len += t.length; } }
  const q = [...batches], worker = async () => { while (q.length) { const b = q.shift();
    const r = await api('/translate', { method: 'POST', body: { texts: b.map(i => all[i].text), to: opt.to, glossary: opt.glossary, model_id: opt.model_id, context: file.name } });
    b.forEach((i, k) => { outs[i] = r.texts[k]; }); done += b.length; onProg?.(done, total); } };
  await Promise.all([worker(), worker(), worker()]);
  let k = 0; for (const d of docs) { const o = outs.slice(k, k + d.segs.length); k += d.segs.length; if (d.segs.length) z.file(d.n, trApply(d.xml, d.segs, o, kind)); }
  const blob = await z.generateAsync({ type: 'blob', mimeType: file.type || 'application/octet-stream' });
  return { blob, name: file.name.replace(/(\.\w+)$/, `-${opt.to}$1`), count: total };
}
PAGES.translate = async () => {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const d = await api('/translate'); let gl = ''; try { gl = localStorage.getItem('trGloss') || ''; } catch { /* ไม่มีที่เก็บ */ }
  page(nav() + `<div class="wrap k4-pg k4-tool sites-wrap"><header class="shop-hero k4-phf"><div><h1>แปลทั้งไฟล์</h1><p class="muted">แปล Word, PowerPoint และ Excel ทั้งไฟล์ ได้ไฟล์เดิมที่หน้าตาเหมือนเดิม (ตาราง รูป ตัวหนา สี อยู่ครบ)</p></div>${k4Fig('swap')}</header>
    <section class="card meet-sum"><div class="sheet-form">
      <div class="form2"><div><label>แปลเป็น<select id="tto">${Object.entries(d.langs).map(([k, v]) => `<option value="${k}" ${k === (LOC.startsWith('th') ? 'en' : 'th') ? 'selected' : ''}>${{ th: 'ไทย', en: 'อังกฤษ', zh: 'จีน', ja: 'ญี่ปุ่น', ko: 'เกาหลี', vi: 'เวียดนาม', lo: 'ลาว', my: 'พม่า', km: 'เขมร', ms: 'มาเลย์', id: 'อินโดนีเซีย', fr: 'ฝรั่งเศส', de: 'เยอรมัน', es: 'สเปน', ru: 'รัสเซีย', ar: 'อาหรับ', hi: 'ฮินดี' }[k] || v}</option>`).join('')}</select></label></div>
      <div><label>โมเดล<select id="tmod"><option value="">ถูกที่สุดในแพลน</option>${d.models.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label></div></div>
      <label>คลังคำศัพท์ของคุณ (ไม่บังคับ · บรรทัดละคำ คำเดิม=คำแปล)<textarea id="tgl" rows="3" placeholder="ร้านนก=Nok Shop&#10;ใบเสนอราคา=Quotation">${esc(gl)}</textarea></label>
      <label class="btn blue k4-pri meet-big ex-drop" id="tdrop">${ic('clip')} เลือกไฟล์ .docx .pptx .xlsx<input type="file" id="tfile" multiple accept=".docx,.pptx,.xlsx" hidden></label>
      <div id="tlist"></div></div></section>
    <p class="muted meet-note">หักลิมิตแพลนตามความยาวเอกสาร · ไฟล์ไม่ถูกเก็บบนเซิร์ฟเวอร์ (แปลในเบราว์เซอร์ ส่งไปแค่ข้อความ) · PDF: แปลงเป็น Word ก่อน</p>${footer()}</div>`);
  const go1 = async files => {
    const opt = { to: $('#tto').value, model_id: +$('#tmod').value || null, glossary: $('#tgl').value }; try { localStorage.setItem('trGloss', opt.glossary); } catch { /* ไม่มีที่เก็บ */ }
    for (const f of [...files]) {
      const row = document.createElement('div'); row.className = 'card site-msg k4-live'; row.innerHTML = `<b>${esc(f.name)}</b><div class="meter"><div class="fill" style="width:0%"></div></div><small class="muted">กำลังอ่านไฟล์…</small>`; $('#tlist').prepend(row);
      const bar = row.querySelector('.fill'), lab = row.querySelector('small');
      try { const r = await trFile(f, opt, (a, b) => { bar.style.width = Math.round(a / b * 100) + '%'; lab.textContent = `แปลแล้ว ${a}/${b} ย่อหน้า`; });
        const url = URL.createObjectURL(r.blob); lab.innerHTML = `เสร็จแล้ว ${r.count} ย่อหน้า · <a href="${url}" download="${esc(r.name)}">ดาวน์โหลด ${esc(r.name)}</a>`; const a = document.createElement('a'); a.href = url; a.download = r.name; document.body.append(a); a.click(); a.remove(); }
      catch (x) { lab.textContent = x.message; lab.className = 'bad'; }
      row.classList.remove('k4-live');
    }
  };
  $('#tfile').onchange = e => { go1(e.target.files); e.target.value = ''; };
  const z = $('#tdrop'); z.ondragover = e => { e.preventDefault(); z.classList.add('on'); }; z.ondragleave = () => z.classList.remove('on'); z.ondrop = e => { e.preventDefault(); z.classList.remove('on'); go1(e.dataTransfer.files); };
};

// ---------- หน้าเปิดตัว Kyber 2.5 ----------
PAGES.kyber25 = async () => {
  const f = (t, d) => `<div class="k4-row"><b>${t}</b><span>${d}</span></div>`, sec = (h, body) => k4Sec(h, '', `<div class="k4-rows">${body}</div>`);
  page(nav() + `<div class="wrap k4-pg k4-rel">
  <section class="k4-ph k4-relh k4-floor"><div>
    <h1 class="k4-h1"><span class="k4-split">Kyber 2.5</span><span class="k4-sub1">เร็วขึ้น เสถียรขึ้น โปร่งใสกว่าเดิม</span></h1>
    <p class="k4-lead">อัปเดตใหญ่ทั้งเว็บ แอปบนคอม และ API: Agent ที่ฟังคุณทันที งานไม่หยุดแม้สลับแชต และโมเดลขัดข้องเมื่อไหร่ ระบบสลับตัวสำรองให้ก่อนคุณจะเห็น error</p>
    <div class="k4-cta"><a class="btn blue k4-pri" href="/chat">เริ่มใช้ Kyber 2.5</a><a class="btn out" href="/status">ดูสถานะระบบแบบสด</a></div></div>
  <div class="k25-shot"><img src="/img/k25-agent.png" alt="การ์ดงาน Agent ของ Kyber 2.5 แสดงแผนงาน ขั้นตอน และโค้ดที่แก้แบบสด" width="1532" height="880" loading="lazy"></div></section>
  ${sec('Agent ที่ทำงานเหมือนเพื่อนร่วมทีม', `
    ${f('เห็นทุกขั้นตอนแบบสด', 'แผนงาน ขั้นตอนที่ทำ โค้ดที่เพิ่งแก้ เวลาที่ใช้ และลิมิตที่กิน อยู่ในการ์ดเดียว')}
    ${f('พิมพ์แทรกแล้วมีผลทันที', 'สั่งเปลี่ยนกลางทาง AI หยุดสิ่งที่กำลังพิมพ์แล้วอ่านคำสั่งใหม่ทันที แนบรูปไปด้วยได้')}
    ${f('สั่งงานถัดไปไว้ในคิว', 'พิมพ์ระหว่างที่ AI ทำงาน ข้อความเข้าคิวและส่งให้เองเมื่องานเสร็จ')}
    ${f('สลับแชตได้ งานไม่หยุด', 'เปิดหลายงานพร้อมกัน งานเดิมทำต่อเบื้องหลัง เสร็จแล้วแจ้งเตือน')}
    ${f('หลุดกลางทาง ทำต่อเอง', 'การเชื่อมต่อกับโมเดลขาด ระบบทำต่อจากจุดเดิมให้อัตโนมัติ ไม่ต้องกดทำต่อ')}
    ${f('ถามเฉพาะที่ควรถาม', 'โหมดทำเองทั้งหมดถามเฉพาะคำสั่งที่อันตรายจริง เช่น ลบไฟล์ ไม่ถามรัวๆ อีกต่อไป')}`)}
  ${sec('แชตที่จำได้และอ่านง่ายขึ้น', `
    ${f('สลับโมเดลกลางแชต หัวข้อไม่หาย', 'แชตยาวแค่ไหน ระบบก็สรุปเรื่องที่คุยไว้ก่อนเสมอ เปลี่ยนจาก ChatGPT ไป Claude กลางทาง โมเดลใหม่ยังรู้ว่าคุยเรื่องอะไรอยู่')}
    ${f('กราฟในคำตอบ', 'ถามเรื่องตัวเลข AI วาดกราฟแท่ง เส้น หรือวงกลมให้ในแชตเลย ไม่ต้องคัดลอกไปทำต่อ')}
    ${f('กล่องเน้นสิ่งสำคัญ', 'คำเตือน เคล็ดลับ และสรุป แยกเป็นกล่องสีให้เห็นทันที ไม่จมอยู่ในย่อหน้ายาว')}
    ${f('ปุ่มถามต่อ', 'ท้ายคำตอบมีคำถามต่อที่น่าจะอยากรู้ กดครั้งเดียวถามได้เลย')}
    ${f('คำตอบยาวมีสรุปด้านบน', 'คำตอบยาวจะโชว์สรุปก่อน รายละเอียดพับไว้ อยากอ่านค่อยกดเปิด')}`)}
  ${k4Sec('ตัวเลขสดจากระบบตอนนี้', '', '<div class="k4-stats" id="k25ls"></div><p class="k4-note">ดึงจาก <a href="/status">หน้าสถานะระบบ</a> ตอนเปิดหน้านี้ · คำนวณจากคำขอจริงของลูกค้า 30 วันล่าสุด</p>', ' id="k25live" hidden')}
  ${sec('เสถียรขึ้นในจุดที่คุณไม่ต้องเห็น', `
    ${f('สลับตัวสำรองตั้งแต่ครั้งแรก', 'ถ้าต้นทางปิดช่องทางหรือเครดิตหมด คำขอถัดไปไปตัวสำรองทันที ไม่ต้องรอ error ซ้ำ')}
    ${f('API ใช้กับโปรแกรมเขียนโค้ดได้ครบ', 'Cline, OpenCode, Claude Code และโปรแกรมที่ส่งค่า temperature ใช้ได้ทุกโมเดล')}
    ${f('งานใหญ่ไม่โดนตัดกลางทาง', 'โมเดลรุ่น Agent รอคิดได้นานขึ้นสำหรับงานใหญ่ เช่น เขียนบอทเทรดทั้งไฟล์')}`)}
  ${k4Sec('ทดสอบจริง เปิดเผยตัวเลข', 'Opus 5.5 Agent เทียบ Opus 5.5 Eco ทำแอป Kanban 4 ไฟล์ แล้วสั่งแก้ต่อ 3 รอบ ผ่าน Kyber Harness ตรวจด้วยเบราว์เซอร์จริง 16 ข้อ', `
    <div class="k4-stats"><div class="k4-stat"><b>16/16</b><small>ผ่านการตรวจทั้งคู่</small></div><div class="k4-stat"><b>1.6 เท่า</b><small>Agent เร็วกว่า (5.1 เทียบ 8.4 นาที)</small></div><div class="k4-stat"><b>62%</b><small>cache ติด เทียบกับ 20%</small></div><div class="k4-stat"><b>−15%</b><small>ต้นทุนรวมต่องาน</small></div></div>
    <p class="k4-note">ดูตัวเลขทั้งหมดและอัตราสำเร็จของทุกโมเดลแบบสดได้ที่ <a href="/status">หน้าสถานะระบบ</a> ซึ่งคำนวณจากการใช้งานจริงของลูกค้าทุกคน</p>`)}
  <section class="k4-end"><h2 class="k4-h1">ลอง Kyber 2.5 วันนี้</h2><p>แอปบนคอมจะอัปเดตเอง หรือโหลดรุ่นล่าสุดได้เลย</p><div class="k4-cta"><a class="btn blue" href="/chat">เปิดแชต</a><a class="btn out" href="/download/desktop?os=win">ดาวน์โหลดแอปคอม</a><a class="btn out" href="/plans">ดูแพลน</a></div></section>
  ${footer()}</div>`);
  // ตัวเลขสดจาก /api/status (ของจริง ไม่ใช่ตัวเลขตั้งไว้): โมเดลที่เปิดอยู่, ปกติตอนนี้, uptime 30 วันเฉลี่ย, คำตอบสำเร็จ 24 ชม.
  api('/status').then(st => {
    const ms = st?.models || []; if (!ms.length) return;
    const okNow = ms.filter(m => m.state === 'ok').length, up = ms.reduce((a, m) => a + (+m.uptime || 0), 0) / ms.length;
    const g = ms.filter(m => m.ok24 != null), ok24 = g.length ? g.reduce((a, m) => a + m.ok24 * (m.n24 || 0), 0) / Math.max(1, g.reduce((a, m) => a + (m.n24 || 0), 0)) : null;
    const el = $('#k25ls'); if (!el) return;
    el.innerHTML = `<div class="k4-stat"><b>${ms.length}</b><small>โมเดลที่เปิดให้ใช้</small></div><div class="k4-stat"><b>${okNow}/${ms.length}</b><small>ทำงานปกติตอนนี้</small></div><div class="k4-stat"><b>${up.toFixed(1)}%</b><small>uptime เฉลี่ย 30 วัน</small></div>${ok24 != null ? `<div class="k4-stat"><b>${ok24.toFixed(1)}%</b><small>คำตอบสำเร็จ 24 ชม.</small></div>` : ''}`;
    $('#k25live').hidden = false;
  }).catch(() => {});
};

// ---------- สรุปปีของฉัน: ตัวเลขจริงของบัญชีนี้ (/api/recap) · บันทึกเป็นรูป 1080×1350 หรือแชร์พร้อมลิงก์ชวนเพื่อน ----------
PAGES.recap = async () => {
  if (!me) return go('/login?next=/recap');
  const r = await api('/recap' + (qs().get('year') ? '?year=' + encodeURIComponent(qs().get('year')) : '')), n = x => (+x || 0).toLocaleString('en-US');
  const tok = r.tokens >= 1e9 ? (r.tokens / 1e9).toFixed(1) + L4(' พันล้าน', 'B') : r.tokens >= 1e6 ? (r.tokens / 1e6).toFixed(1) + L4(' ล้าน', 'M') : n(r.tokens);
  const link = `${location.origin}/login?ref=${encodeURIComponent(r.ref || me.ref_code || '')}`;
  const stats = [[n(r.requests), 'ครั้งที่ใช้ AI'], [tok, 'token ที่ประมวลผล'], [n(r.active_days), 'วันที่เข้ามาใช้'], [n(r.streak), 'วันติดกันมากสุด'],
    ...(r.chats ? [[n(r.chats), 'แชต']] : []), ...(r.images ? [[n(r.images), 'รูปที่สร้าง']] : []), ...(r.agent_tasks ? [[n(r.agent_tasks), 'งาน Agent']] : []), ...(r.videos ? [[n(r.videos), 'วิดีโอ']] : [])].slice(0, 6);
  if (!r.requests) return page(nav() + `<div class="wrap k4-rc k4-rc-empty"><section><h1 class="k4-h1">${L4('สรุปปี ' + r.year, 'Your ' + r.year)}</h1><p class="k4-lead">ยังไม่มีการใช้งานในปีนี้ ลองเริ่มแชตแรกแล้วกลับมาดูใหม่</p><a class="btn blue k4-rc-go k4-pri" href="/chat">เริ่มแชต</a></section></div>`);
  page(nav() + `<div class="wrap rc k4-rc"><div class="k4-rc-g">
    <section class="k4-rc-l"><h1 class="k4-h1">${L4(`สรุปปี ${r.year} <span class="mut">ของคุณ</span>`, `Your ${r.year} <span class="mut">with Kyber</span>`)}</h1><p class="k4-lead">${L4('นับจากการใช้งานจริงของบัญชีนี้', 'Counted from what this account really used')}${r.first ? L4(' ตั้งแต่ ', ' since ') + new Date(r.first).toLocaleDateString(LOC, { day: 'numeric', month: 'short' }) : ''}</p>
    <div class="row k4-rc-act"><button class="btn blue k4-rc-go k4-pri" id="rcimg">บันทึกเป็นรูป</button><button class="btn out" id="rcsh">แชร์พร้อมลิงก์ชวนเพื่อน</button></div>
    <p class="muted k4-rc-note">เพื่อนที่สมัครผ่านลิงก์ของคุณนับเป็นการแนะนำตามโปรแนะนำเพื่อนที่เปิดอยู่</p></section>
    <div class="rc-card"><div class="rc-g">${stats.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    ${r.top_models.length ? `<div class="rc-m"><small>โมเดลที่ใช้บ่อย</small>${r.top_models.map((m, i) => `<div><i>${i + 1}</i>${esc(m.name)}<em>${n(m.n)} ครั้ง</em></div>`).join('')}</div>` : ''}</div></div></div>`);
  const draw = async () => {
    await document.fonts?.ready; const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    const glow = (cx, cy, rad, col) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); };
    glow(120, 80, 620, 'rgba(127,227,242,.16)'); glow(1000, 420, 640, 'rgba(242,163,207,.13)');
    const foil = x.createLinearGradient(80, 0, 1000, 0); ['#7fe3f2', '#a9adff', '#f2a3cf', '#f6dca0'].forEach((cl, i) => foil.addColorStop(i / 3, cl));
    const F = (w, s) => `${w} ${s}px Anuphan, sans-serif`;
    x.fillStyle = '#e8e8e8'; x.font = F(600, 30); x.fillText('Kyber', 80, 110);
    x.fillStyle = '#fff'; x.font = F(700, 92); const big = L4('ปี ', 'My ') + r.year; x.fillText(big, 80, 250); x.fillStyle = foil; x.fillText(L4('ของฉัน', 'with Kyber'), 80 + x.measureText(big + ' ').width, 250);
    stats.forEach(([v, l], i) => { const cx = 80 + (i % 2) * 470, cy = 400 + Math.floor(i / 2) * 190; x.fillStyle = '#fff'; x.font = F(700, 76); x.fillText(v, cx, cy); x.fillStyle = '#a8a8a8'; x.font = F(500, 30); x.fillText(window.LANG === 'en' ? window.I18N_EN?.[l] || l : l, cx, cy + 48); });
    let y = 400 + Math.ceil(stats.length / 2) * 190 + 20;
    if (r.top_models.length) { x.fillStyle = '#8d8d8d'; x.font = F(600, 28); x.fillText(L4('โมเดลที่ใช้บ่อย', 'Most used models'), 80, y); r.top_models.forEach((m, i) => { x.fillStyle = '#fff'; x.font = F(600, 36); x.fillText(`${i + 1}. ${m.name}`, 80, y + 60 + i * 56); }); }
    x.fillStyle = foil; x.beginPath(); x.roundRect?.(80, H - 150, 920, 80, 40); x.fill(); x.fillStyle = '#000'; x.font = F(700, 32); x.textAlign = 'center'; x.fillText(L4('ลองใช้ที่ ', 'Try it at ') + location.host, W / 2, H - 98);
    return new Promise(res => c.toBlob(res, 'image/png'));
  };
  $('#rcimg').onclick = async () => { const b = await draw(), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `kyber-${r.year}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); };
  $('#rcsh').onclick = async () => {
    const text = L4(`ปี ${r.year} ฉันใช้ AI ใน Kyber ไป ${n(r.requests)} ครั้ง ลองดูได้ที่`, `In ${r.year} I asked the AI on Kyber ${n(r.requests)} times. Try it at`);
    try { const b = await draw(), f = new File([b], `kyber-${r.year}.png`, { type: 'image/png' }); if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f], text, url: link }); if (navigator.share) return await navigator.share({ text, url: link }); } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text + ' ' + link); toast('คัดลอกข้อความพร้อมลิงก์แล้ว'); } catch { prompt('คัดลอกลิงก์', link); }
  };
};

// ---------- Kyber Cut: ตัดต่อวิดีโอพูด (add-on) · ตัดช่องเงียบในเบราว์เซอร์ → ตัวตัดต่อ · AI ตัดคลิปใน Cowork · panel Premiere Pro ----------
// ตัดเงียบใช้แกนเดียวกับ panel ใน Premiere (/cutcore.js) · เสียงถอดในเครื่อง (WebAudio) ไม่อัปโหลดวิดีโอ
PAGES.cut = async () => {
  ICONS.scissors ||= '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4 19.5 18M8.6 15.6 19.5 6"/>';
  let s = null, off = false;
  if (me) { try { s = await api('/cut'); } catch (x) { if (/ไม่พบ|404/.test(x.message)) off = true; else throw x; } }
  if (off) return page(nav() + `<div class="wrap k4-pg k4-tool"><header class="shop-hero"><h1>Kyber Cut</h1><p class="muted">ยังไม่เปิดให้บริการ</p></header>${footer()}</div>`);
  const day = t => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }), baht = n => '฿' + (+n).toLocaleString('en-US');
  const ok = !!s?.active, planName = { trial: 'ทดลองใช้', month: 'รายเดือน', year: 'รายปี' };
  const pill = ok ? `<span class="kc-pill ${s.plan === 'trial' ? 'amber' : 'green'}">${planName[s.plan]} · ถึง ${day(s.until)}</span>` : '';
  const AI_PROMPT = 'ตัดคลิปสั้นแนวตั้ง 9:16 จากวิดีโอที่แนบ: เลือกช่วงที่น่าสนใจที่สุด 3 คลิป คลิปละ 30–60 วินาที ใส่ซับไทย ตัดคำ เอ่อ อ่า และช่วงเงียบออก';
  const access = !me ? `<div class="kc-card"><b>เข้าสู่ระบบเพื่อเริ่มใช้</b><p class="muted">ทดลองฟรี 7 วัน ไม่ต้องใช้เครดิต</p><a class="btn blue" href="/login?next=/cut">เข้าสู่ระบบ</a></div>`
    : ok ? '' : `<div class="kc-card" id="kcAccess">
      ${s.trialUsed ? `<b>${s.until ? 'สิทธิ์ใช้ Kyber Cut หมดเมื่อ ' + day(s.until) : 'เลือกแพ็กเกจ Kyber Cut'}</b>` : `<b>ทดลองฟรี 7 วัน</b><p class="muted">ใช้ได้ครบทุกเครื่องมือ ถอดเสียงได้ 3 ชม. ใช้ได้ครั้งเดียวต่อบัญชี ไม่ต้องใช้เครดิต</p><button class="btn blue" id="kcTrial">เริ่มทดลองฟรี</button>`}
      <div class="kc-buy">
        <button class="kc-p" data-buy="month"><b>${baht(s.prices.month)}</b><span>ต่อ 30 วัน</span></button>
        <button class="kc-p" data-buy="year"><b>${baht(s.prices.year)}</b><span>ต่อ 365 วัน · ถูกกว่ารายเดือน ${baht(s.prices.month * 12 - s.prices.year)}</span></button>
      </div>
      <p class="muted kc-sm">จ่ายจากเครดิต (มี ${baht(Math.floor((s.balance || 0) * 100) / 100)}) · <a href="/plans?topup=1">เติมเครดิต</a> · รวม AI 60 ชม./เดือน</p></div>`;
  const renew = ok && s.plan !== 'trial' ? `<p class="muted kc-sm">ต่ออายุ: <button class="kc-link" data-buy="month">${baht(s.prices.month)} / 30 วัน</button> · <button class="kc-link" data-buy="year">${baht(s.prices.year)} / 365 วัน</button> (ต่อจากวันหมดเดิม)</p>` : '';
  const PS = window.CutCore?.PRESETS || {};
  page(nav() + `<div class="wrap kc k4-pg k4-tool">
    <header class="kc-top"><div><h1>Kyber Cut</h1><p class="muted">ตัดต่อวิดีโอพูดให้กระชับ: ตัดช่องเงียบอัตโนมัติ ให้ AI ทำคลิปสั้น และใช้ใน Premiere Pro ได้</p></div>${pill}</header>
    ${access}${renew}
    <section class="kc-tools">
      <button class="kc-tool" id="kcSil" type="button"><span class="kc-ic">${ic('scissors')}</span><b>ตัดช่องเงียบ</b><span>เลือกวิดีโอในเครื่อง ตัดช่วงเงียบออกอัตโนมัติ แล้วแก้ต่อในตัวตัดต่อ</span><em>ประมวลผลในเครื่อง ไม่อัปโหลด</em></button>
      <a class="kc-tool" id="kcAi" href="/chat?mode=cowork&text=${encodeURIComponent(AI_PROMPT)}"><span class="kc-ic">${ic('sparkles')}</span><b>AI ตัดคลิปอัตโนมัติ</b><span>AI ดูวิดีโอ เลือกช่วงเด็ด ทำคลิปสั้น 9:16 พร้อมซับไทย แล้วแก้ในตัวตัดต่อได้</span><em>ใช้ Kyber Harness</em></a>
      <a class="kc-tool" href="#kcPr"><span class="kc-ic">${ic('layers')}</span><b>Premiere Pro</b><span>panel ตัดช่องเงียบทั้ง Sequence ทุกแทร็ก ได้ Sequence ใหม่ ของเดิมไม่ถูกแตะ</span><em>Windows · Premiere 2020+</em></a>
    </section>
    <input type="file" id="kcFile" accept="video/*,audio/*" hidden>
    <section class="kc-work" id="kcWork" hidden>
      <div class="kc-head"><div><small>กำลังตัด</small><b id="kcName"></b></div><button class="kc-link" id="kcOther" type="button">เลือกไฟล์อื่น</button></div>
      <p class="muted" id="kcStatus" role="status"></p>
      <div id="kcRes" hidden>
        <div class="kc-stage"><video id="kcVid" playsinline controls></video></div>
        <label class="kc-chk"><input type="checkbox" id="kcSkip" checked> ข้ามช่วงที่จะตัดตอนเล่น (ฟังผลลัพธ์ก่อนส่งออก)</label>
        <canvas id="kcWave" height="88" aria-label="ระดับเสียงของทั้งไฟล์ ช่วงสีแดงคือช่วงที่จะตัด"></canvas>
        <div class="kc-legend"><span><i class="k"></i>เก็บ</span><span><i class="r"></i>ตัดออก</span><span class="sp">แตะกราฟเพื่อตั้งเกณฑ์เสียง · แตะสองครั้งเพื่อกระโดดไปเวลานั้น</span></div>
        <div class="kc-stats"><div><small>จุดตัด</small><b id="kcCuts">0</b></div><div><small>ความยาว</small><b id="kcLen">0:00</b></div><div><small>สั้นลง</small><b id="kcSaved" class="g">0:00</b></div></div>
        <div class="kc-seg" id="kcPresets" role="radiogroup" aria-label="สไตล์งาน">${Object.keys(PS).map(k => { const l = PS[k].label.split(' · '); return `<button type="button" role="radio" data-p="${k}"><b>${esc(l[0])}</b><small>${esc(l[1] || 'เงียบเกิน ' + PS[k].minSilence + ' วิ')}</small></button>`; }).join('')}</div>
        <details class="kc-fine"><summary>ปรับละเอียด</summary>
          <label>เกณฑ์เสียง <span id="kvDb"></span><span class="kc-row"><input type="range" id="kfDb" min="-60" max="-15" step="1"><button class="kc-link" id="kcAuto" type="button">อัตโนมัติ</button></span></label>
          <label>ตัดช่องเงียบที่ยาวกว่า <span id="kvSil"></span><input type="range" id="kfSil" min="0.1" max="3" step="0.05"></label>
          <label>เผื่อหัวท้ายเสียงพูด <span id="kvPad"></span><input type="range" id="kfPad" min="0" max="0.5" step="0.01"></label>
          <label>ไม่นับเสียงที่สั้นกว่า <span id="kvMin"></span><input type="range" id="kfMin" min="0" max="0.6" step="0.01"></label>
        </details>
        <div class="kc-act"><button class="btn blue" id="kcEdit" type="button">เปิดในตัวตัดต่อ</button><span class="muted kc-sm">ใส่ซับ ข้อความ เพลง แล้วส่งออกเป็นวิดีโอได้ในตัวตัดต่อ</span></div>
      </div>
    </section>
    <h2>กำลังพัฒนา</h2>
    <ul class="kc-l soon"><li>ถอดเสียงภาษาไทย และตัดคำ "เอ่อ อ่า อืม" ในหน้านี้และใน Premiere</li><li>ตัดต่อด้วยการลบข้อความใน transcript</li><li>ซับไทยลง Timeline ของ Premiere · Marker แบ่งบท · AI เลือกช่วงทำคลิปสั้น 9:16 ใน Premiere</li></ul>
    <h2 id="kcPr">ใช้ใน Premiere Pro</h2>
    <ol class="kc-l"><li>ต้องใช้ Windows และ Premiere Pro 2020 ขึ้นไป</li><li>ติดตั้ง <a href="/#download">แอป Kyber บนคอม</a> แล้วเข้าสู่ระบบ</li><li>ปิด Premiere คลิกขวาไอคอน Kyber ที่ถาดมุมจอ เลือก "ติดตั้ง Kyber Cut ใน Premiere Pro"</li><li>เปิด Premiere ไปที่ Window → Extensions → Kyber Cut</li></ol>
    <style>
    .kc{max-width:760px;padding-bottom:64px}.kc h2{font:600 17px/1.3 var(--display);margin:36px 0 10px}.kc-sm{font-size:13px}
    .kc-top{display:flex;gap:16px;align-items:flex-start;justify-content:space-between;padding:40px 0 16px}.kc-top h1{font:700 clamp(32px,5vw,48px)/1.05 var(--display);letter-spacing:-.025em;margin:0 0 8px}.kc-top p{margin:0;max-width:520px}
    .kc-pill{flex:none;border:1px solid var(--hair);border-radius:999px;padding:4px 12px;font-size:12.5px;white-space:nowrap;margin-top:8px}.kc-pill.green{color:#3ccf8e;border-color:rgba(60,207,142,.35)}.kc-pill.amber{color:#f3b45a;border-color:rgba(243,180,90,.4)}
    .kc-card{border:1px solid var(--hair);border-radius:18px;padding:20px;margin:8px 0 12px}.kc-card>b{display:block;font-size:16px;margin-bottom:4px}.kc-card p{margin:0 0 12px}
    .kc-buy{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0 8px}.kc-p{text-align:left;border:1px solid var(--hair);background:none;border-radius:14px;padding:14px;cursor:pointer;color:inherit;font:inherit}.kc-p:hover{border-color:rgba(var(--ov),.35)}.kc-p b{display:block;font:700 22px/1.2 var(--display)}.kc-p span{font-size:13px;color:rgba(var(--ov),.6)}
    .kc-link{background:none;border:0;padding:0;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(var(--ov),.3);cursor:pointer}
    .kc-tools{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:16px}.kc-tool{display:flex;flex-direction:column;gap:6px;text-align:left;border:1px solid var(--hair);border-radius:18px;padding:18px;background:none;color:inherit;font:inherit;cursor:pointer;text-decoration:none;min-height:180px}
    .kc-tool:hover{border-color:rgba(var(--ov),.35)}.kc-tool b{font-size:16px}.kc-tool span{font-size:13.5px;color:rgba(var(--ov),.65);line-height:1.5}.kc-tool em{margin-top:auto;font-style:normal;font-size:12px;color:rgba(var(--ov),.45)}.kc-ic{width:34px;height:34px;border-radius:999px;border:1px solid var(--hair);display:grid;place-items:center;margin-bottom:4px}
    .kc-work{border:1px solid var(--hair);border-radius:18px;padding:18px;margin-top:12px}.kc-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.kc-head small{display:block;font-size:12px;color:rgba(var(--ov),.5)}.kc-head b{display:block;word-break:break-all}
    .kc-stage{background:#000;border:1px solid var(--hair);border-radius:14px;overflow:hidden;margin-top:12px}.kc-stage video{display:block;width:100%;max-height:52vh;background:#000}
    .kc-chk{display:flex;gap:8px;align-items:center;font-size:13px;color:rgba(var(--ov),.7);margin:10px 0}
    #kcWave{display:block;width:100%;height:88px;border:1px solid var(--hair);border-radius:12px;background:rgba(var(--ov),.02);cursor:crosshair}
    .kc-legend{display:flex;gap:12px;align-items:center;font-size:11.5px;color:rgba(var(--ov),.5);margin-top:6px}.kc-legend i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:4px}.kc-legend .k{background:rgb(var(--ov))}.kc-legend .r{background:#ff5a4e;opacity:.6}.kc-legend .sp{margin-left:auto}
    .kc-stats{display:flex;border-top:1px solid var(--hair);margin-top:12px;padding-top:10px}.kc-stats div{flex:1}.kc-stats small{display:block;font-size:12px;color:rgba(var(--ov),.5)}.kc-stats b{font:600 17px/1.3 'JetBrains Mono',monospace}.kc-stats .g{color:#3ccf8e}
    .kc-seg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px}.kc-seg button{text-align:left;border:1px solid var(--hair);background:none;color:inherit;font:inherit;border-radius:12px;padding:9px 11px;cursor:pointer}.kc-seg button b{display:block;font-size:13.5px}.kc-seg button small{font-size:11.5px;color:rgba(var(--ov),.5)}.kc-seg button[aria-checked=true]{border-color:rgb(var(--ov));background:rgba(var(--ov),.05)}
    .kc-fine{margin-top:12px}.kc-fine summary{cursor:pointer;font-size:13px;color:rgba(var(--ov),.6)}.kc-fine label{display:grid;grid-template-columns:1fr auto;gap:2px 8px;font-size:13px;color:rgba(var(--ov),.65);margin-top:10px}.kc-fine label>input,.kc-fine .kc-row{grid-column:1/-1}.kc-row{display:flex;gap:10px;align-items:center}.kc-fine input[type=range]{width:100%;accent-color:rgb(var(--ov))}
    .kc-act{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:16px}
    .kc-l{padding-left:20px;line-height:1.75;margin:0}.kc-l.soon{color:rgba(var(--ov),.6)}
    @media(max-width:640px){.kc-tools{grid-template-columns:1fr}.kc-tool{min-height:0}.kc-seg{grid-template-columns:1fr 1fr}.kc-buy{grid-template-columns:1fr}.kc-top{flex-direction:column;gap:4px}.kc-legend .sp{display:none}}
    </style>
  </div>`);

  // ── ซื้อ / ทดลอง
  $('#kcTrial')?.addEventListener('click', async e => { e.target.disabled = true; try { await api('/cut/trial', { method: 'POST' }); toast('เริ่มทดลอง Kyber Cut แล้ว', 'ok'); PAGES.cut(); } catch (x) { e.target.disabled = false; toast(x.message, 'bad'); } });
  app.querySelectorAll('[data-buy]').forEach(b => b.onclick = async () => {
    const k = b.dataset.buy, price = s.prices[k];
    if (!await confirmSheet(`จ่าย ${baht(price)} จากเครดิตเพื่อใช้ Kyber Cut ${k === 'year' ? '365' : '30'} วัน?`, { title: 'ซื้อ Kyber Cut', ok: 'จ่ายเลย', cancel: 'ยกเลิก' })) return;
    b.disabled = true;
    try { const r = await api('/cut/buy', { method: 'POST', body: { plan: k } }); toast('ใช้ได้ถึง ' + day(r.until), 'ok'); PAGES.cut(); }
    catch (x) { b.disabled = false; toast(x.message, 'bad'); if (/ไม่พอ/.test(x.message)) setTimeout(() => go('/plans?topup=1'), 1200); }
  });
  const need = e => { if (ok) return false; e?.preventDefault(); toast(me ? 'เริ่มทดลองหรือซื้อ Kyber Cut ก่อน' : 'เข้าสู่ระบบก่อน', 'bad'); $('#kcAccess, .kc-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return true; };
  $('#kcAi').onclick = e => need(e);

  // ── ตัดช่องเงียบ
  const C = window.CutCore, st = { file: null, url: '', db: null, dur: 0, w: 0, h: 0, preset: 'vlog', auto: true, keep: [], sum: null, wave: null };
  try { st.preset = localStorage.getItem('kc.preset') || 'vlog'; } catch { /* ไม่มีที่เก็บ */ }
  const F = { db: $('#kfDb'), sil: $('#kfSil'), pad: $('#kfPad'), min: $('#kfMin') };
  const say = t => { $('#kcStatus').textContent = t; };
  $('#kcSil').onclick = () => { if (!need()) $('#kcFile').click(); };
  $('#kcOther').onclick = () => $('#kcFile').click();
  $('#kcFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > 1.5 * 1024 ** 3) return toast('ไฟล์ใหญ่เกิน 1.5 GB สำหรับเบราว์เซอร์ ใช้ panel ใน Premiere Pro หรือแบ่งไฟล์ก่อน', 'bad');
    if (st.url) URL.revokeObjectURL(st.url);
    Object.assign(st, { file: f, url: URL.createObjectURL(f), db: null, keep: [] });
    $('#kcWork').hidden = false; $('#kcRes').hidden = true; $('#kcName').textContent = f.name; say('กำลังอ่านเสียงในเครื่อง… (ไฟล์ยาวอาจใช้เวลาสักครู่)');
    $('#kcWork').scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      const v = $('#kcVid'); v.src = st.url;
      const meta = new Promise(r => { v.onloadedmetadata = () => r(); v.onerror = () => r(); setTimeout(r, 8000); });
      const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new AC(1, 8000, 8000);
      let ab; try { ab = await f.arrayBuffer(); } catch { throw new Error('mem'); }
      const buf = await new Promise((r, j) => { const p = ctx.decodeAudioData(ab, r, j); if (p?.then) p.then(r, j); }); ab = null;
      await meta; st.w = v.videoWidth || 0; st.h = v.videoHeight || 0;
      const n = buf.numberOfChannels, len = buf.length, mono = new Float32Array(len);
      for (let c = 0; c < n; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) mono[i] += d[i] / n; }
      st.db = C.envelope(mono, buf.sampleRate); st.dur = buf.duration; st.autoDb = C.autoThreshold([st.db]); st.wave = C.bins(st.db, 900);
      say(''); $('#kcRes').hidden = false; applyPreset(st.preset);
    } catch (x) { say(x.message === 'mem' ? 'อ่านไฟล์ไม่ได้ (หน่วยความจำไม่พอ) ลองไฟล์ที่เล็กลง หรือใช้ panel ใน Premiere Pro' : 'อ่านเสียงจากไฟล์นี้ไม่ได้ (ไฟล์อาจไม่มีเสียง หรือเบราว์เซอร์ไม่รองรับชนิดไฟล์) ลองแปลงเป็น MP4 ก่อน'); }
  };
  const markPreset = () => app.querySelectorAll('#kcPresets [data-p]').forEach(b => b.setAttribute('aria-checked', b.dataset.p === st.preset ? 'true' : 'false'));
  function applyPreset(k) { const p = C.PRESETS[k]; if (!p) return; st.preset = k; try { localStorage.setItem('kc.preset', k); } catch { /* ไม่เป็นไร */ } F.sil.value = p.minSilence; F.pad.value = p.pad; F.min.value = p.minSpeech; st.auto = true; markPreset(); replan(); }
  app.querySelectorAll('#kcPresets [data-p]').forEach(b => b.onclick = () => applyPreset(b.dataset.p));
  const sec = v => (+v).toFixed(2).replace(/0$/, '') + ' วิ';
  function replan() {
    if (!st.db) return;
    const th = st.auto ? st.autoDb : +F.db.value; if (st.auto) F.db.value = th;
    st.keep = C.speech(st.db, { threshold: th, minSilence: +F.sil.value, pad: +F.pad.value, minSpeech: +F.min.value }); st.sum = C.summary(st.keep, st.dur); st.th = th;
    $('#kvDb').textContent = th + ' dB' + (st.auto ? ' · อัตโนมัติ' : ''); $('#kcAuto').hidden = st.auto;
    $('#kvSil').textContent = sec(F.sil.value); $('#kvPad').textContent = sec(F.pad.value); $('#kvMin').textContent = sec(F.min.value);
    $('#kcCuts').textContent = st.sum.cuts; $('#kcLen').textContent = C.fmt(st.dur) + ' → ' + C.fmt(st.sum.after); $('#kcSaved').textContent = C.fmt(st.sum.saved);
    $('#kcEdit').disabled = !st.keep.length; draw();
  }
  F.db.oninput = () => { st.auto = false; replan(); };
  [F.sil, F.pad, F.min].forEach(el => el.oninput = () => { st.preset = ''; markPreset(); replan(); });
  $('#kcAuto').onclick = () => { st.auto = true; replan(); };
  const LO = -70, HI = -6;
  function draw() {
    const c = $('#kcWave'), dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight; if (!w || !st.sum) return;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ink = getComputedStyle(document.body).color || '#f2f2f2', x = t => t / st.dur * w, rm = st.sum.removed;
    g.fillStyle = 'rgba(255,90,78,.14)'; rm.forEach(r => g.fillRect(x(r[0]), 0, Math.max(1, x(r[1]) - x(r[0])), h));
    const n = st.wave.length, bw = w / n; let ri = 0;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * st.dur; while (ri < rm.length && rm[ri][1] <= t) ri++; const off = ri < rm.length && rm[ri][0] <= t, v = Math.max(0, Math.min(1, (st.wave[i] - LO) / (HI - LO))), bh = Math.max(1, v * (h - 8));
      g.fillStyle = off ? 'rgba(255,90,78,.6)' : ink; g.fillRect(i * bw, (h - bh) / 2, Math.max(1, bw - 0.3), bh); }
    const ty = (1 - (st.th - LO) / (HI - LO)) * (h - 8) / 2; g.strokeStyle = 'rgba(243,180,90,.9)'; g.setLineDash([3, 3]);
    [ty, h - ty].forEach(y => { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke(); });
    const v = $('#kcVid'); if (v.duration) { g.setLineDash([]); g.strokeStyle = ink; g.beginPath(); g.moveTo(x(v.currentTime) + 0.5, 0); g.lineTo(x(v.currentTime) + 0.5, h); g.stroke(); }
  }
  $('#kcWave').onclick = e => { if (!st.sum) return; const r = e.currentTarget.getBoundingClientRect(), y = Math.abs(e.clientY - r.top - r.height / 2); st.auto = false; F.db.value = Math.max(-60, Math.min(-15, Math.round(HI - y / ((r.height - 8) / 2) * (HI - LO)))); replan(); };
  $('#kcWave').ondblclick = e => { const r = e.currentTarget.getBoundingClientRect(), v = $('#kcVid'); if (st.dur) v.currentTime = (e.clientX - r.left) / r.width * st.dur; };
  // เล่นแบบข้ามช่วงที่จะตัด: ฟังผลลัพธ์จริงก่อนเปิดตัวตัดต่อ
  const v = $('#kcVid'); let raf = 0;
  const tick = () => { if (st.sum && $('#kcSkip').checked && !v.paused) { const t = v.currentTime, r = st.sum.removed.find(q => t >= q[0] && t < q[1] - 0.02); if (r) v.currentTime = Math.min(st.dur, r[1]); } draw(); raf = v.paused ? 0 : requestAnimationFrame(tick); };
  v.onplay = () => { if (!raf) raf = requestAnimationFrame(tick); }; v.onseeked = draw;
  addEventListener('resize', draw);

  // ── เปิดในตัวตัดต่อเดิม (ClipEditor): ช่วงที่เก็บ = ชิ้นวิดีโอบนไทม์ไลน์ · บันทึกงานในเบราว์เซอร์ตามชื่อ+ขนาดไฟล์
  const loadJs = src => document.querySelector(`script[src="${src}"]`) ? Promise.resolve() : new Promise((r, j) => { const el = document.createElement('script'); el.src = src; el.onload = r; el.onerror = () => j(new Error('โหลดตัวตัดต่อไม่สำเร็จ')); document.head.append(el); });
  $('#kcEdit').onclick = async () => {
    if (!st.keep.length) return;
    try { for (const f of ['/clipkit.js', '/clipcanvas.js', '/clipeditor.js']) await loadJs(f); } catch (x) { return toast(x.message, 'bad'); }
    const key = 'kc.proj:' + st.file.name + ':' + st.file.size;
    let proj = null; try { proj = JSON.parse(localStorage.getItem(key) || 'null'); } catch { proj = null; }
    const fresh = () => ClipKit.normalize ? ClipKit.normalize(base()) : base();
    function base() {
      const W = st.w || 1920, H = st.h || 1080, k = Math.min(1, 1920 / Math.max(W, H));
      return { v: 2, w: Math.round(W * k / 2) * 2, h: Math.round(H * k / 2) * 2, fps: 30, title: st.file.name.replace(/\.[^.]+$/, '') + ' · ตัดเงียบ',
        sources: [{ id: 's1', path: st.file.name, kind: 'video', duration: st.dur, width: st.w, height: st.h }],
        video: st.keep.map(r => ({ src: 's1', in: Math.round(r[0] * 1000) / 1000, out: Math.round(r[1] * 1000) / 1000, speed: 1, fit: 'contain', crop: { x: 0.5, y: 0.5, zoom: 1 }, transition: { type: 'none', dur: 0 } })),
        filter: 'none', captions: { on: false, style: 'pop', words: [] }, texts: [], overlays: [], zooms: [], audio: { voice: 1, music: null, sfx: [] } };
    }
    if (proj && !await confirmSheet('มีงานที่แก้ค้างไว้ของไฟล์นี้ เปิดงานเดิมต่อ หรือเริ่มใหม่จากจุดตัดตอนนี้?', { title: 'เปิดงานเดิม?', ok: 'เปิดงานเดิม', cancel: 'เริ่มใหม่' })) proj = null;
    ClipEditor.open({ projects: [{ id: 'cut', title: st.file.name, proj: proj || fresh() }],
      resolve: p => p === st.file.name ? st.url : null,
      pickLocal: (name, kind) => new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = kind === 'audio' ? 'audio/*' : kind === 'video' ? 'video/*' : 'image/*,video/*'; i.onchange = () => { const f = i.files[0]; if (!f) return r(null); const u = URL.createObjectURL(f); r(kind === 'video' ? u : { url: u, name: f.name, type: f.type }); }; i.click(); }),
      save: (id, p) => { try { localStorage.setItem(key, JSON.stringify(p)); } catch { /* เต็ม: ไม่บันทึก */ } },
    });
  };
};

// ---------- Arena: ถามครั้งเดียว เทียบคำตอบ 2-3 โมเดลพร้อมกัน (/api/chat แบบ ephemeral: ไม่บันทึกแชต หักลิมิตตามจริงของแต่ละโมเดล) ----------
// ปิดชื่อโมเดลได้ (โหวตก่อนแล้วค่อยเฉลย) · ผลโหวตเก็บในเครื่องนี้เท่านั้น
PAGES.arena = async () => {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const ms = pickOrder(me.models || []).filter(m => !m.locked && m.provider !== 'image' && m.provider !== 'embedding');
  const wins = () => { try { return JSON.parse(localStorage.getItem('arenaWins') || '{}'); } catch { return {}; } };
  let n = 2, runs = [], ctrl = null, busy = false, voted = false;
  const pickIds = () => { try { return JSON.parse(localStorage.getItem('arenaPick') || '[]'); } catch { return []; } }, base = [...new Set([...ms.filter(m => isPick(m) && !isUncen(m)), ...ms])]; // ยังไม่เคยเลือก = ตัวแนะนำของแต่ละค่าย
  const sel = i => `<label class="ar-pk">โมเดลที่ ${i + 1}<select class="ar-sel" data-i="${i}" aria-label="โมเดลที่ ${i + 1}">${ms.map(m => `<option value="${m.id}" ${String(pickIds()[i] ?? base[Math.min(i, ms.length - 1)]?.id) === String(m.id) ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>`;
  page(nav() + `<div class="wrap arena k4-pg k4-ar"><header class="k4-th"><h1>Arena</h1><p>ถามครั้งเดียว ดูคำตอบจากหลายโมเดลพร้อมกัน แล้วเลือกตัวที่เหมาะกับงานของคุณ</p></header>
    ${ms.length < 2 ? `<section class="card"><p>แพลนนี้มีโมเดลให้เทียบไม่ถึง 2 ตัว</p><a class="btn blue" href="/plans">ดูแพลน</a></section>` : `
    <section class="card ar-form">
      <div class="ar-left"><div class="ar-picks" id="arp"></div>
      <div class="ar-opts"><button type="button" class="btn out" id="arn"></button><label class="ar-blind sw-row"><span class="sw"><input type="checkbox" id="arb"><span></span></span> ปิดชื่อโมเดล (โหวตก่อนค่อยเฉลย)</label></div></div>
      <div class="ar-q"><label for="art">คำถาม</label><div class="ar-box"><textarea id="art" rows="3" placeholder="พิมพ์คำถามหรืองานที่อยากให้ลอง เช่น เขียนแคปชันขายกาแฟ 3 แบบ"></textarea>
      <div class="ar-go"><button type="button" class="btn blue k4-pri" id="arg">เทียบเลย</button><small class="muted">หักลิมิตตามการใช้จริงของแต่ละโมเดล · ไม่บันทึกเป็นแชต</small></div></div>
      <p class="bad" id="are" role="alert"></p></div>
    </section>
    <section class="ar-cols" id="arc" aria-live="polite"></section>
    <section class="ar-tally" id="arw"></section>`}${footer()}</div>`);
  if (ms.length < 2) return; if (UI1) await v1Need();
  const blind = () => $('#arb').checked;
  const drawPicks = () => { $('#arp').innerHTML = Array.from({ length: n }, (_, i) => sel(i)).join(''); $('#arn').textContent = n === 2 ? 'เพิ่มโมเดลที่ 3' : 'เหลือ 2 โมเดล'; $('#arn').hidden = ms.length < 3; };
  const drawTally = () => { const w = Object.entries(wins()).sort((a, b) => b[1] - a[1]).slice(0, 6); $('#arw').innerHTML = w.length ? `<h2>โมเดลที่คุณเลือกบ่อย</h2><div class="ar-wins">${w.map(([k, v]) => `<span><b>${esc(k)}</b> ${v} ครั้ง</span>`).join('')}</div>` : ''; };
  const label = (r, i) => blind() && !voted ? 'โมเดล ' + 'ABC'[i] : r.name;
  const stat = r => r.err ? '' : [r.tf ? `เริ่มตอบใน ${((r.tf - r.t0) / 1000).toFixed(1)} วิ` : '', r.t1 ? `รวม ${((r.t1 - r.t0) / 1000).toFixed(1)} วิ` : '', r.out ? `${r.out.toLocaleString()} token` : '', r.t1 && r.tf && r.out && r.t1 - r.tf > 500 ? `${Math.round(r.out / ((r.t1 - r.tf) / 1000))} token/วิ` : ''].filter(Boolean).join(' · ');
  const draw = () => {
    $('#arc').style.setProperty('--n', runs.length);
    $('#arc').innerHTML = runs.map((r, i) => `<article class="ar-col${r.win ? ' win' : ''}${r.t1 ? '' : ' k4-live'}"><h3>${esc(label(r, i))}${r.win ? ' <span class="tag">คุณเลือก</span>' : ''}${r.err ? '' : `<span class="k4-badge${r.t1 ? ' ok' : ''}">${r.t1 ? 'ตอบเสร็จ' : 'กำลังตอบ'}</span>`}</h3>
      <div class="ar-body">${r.err ? `<p class="bad">${esc(r.err)}</p>` : r.text ? md(r.text) : `<p class="muted">${r.thinking ? 'กำลังคิด…' : 'กำลังรอคำตอบ…'}</p>`}</div>
      <footer><small class="muted">${esc(stat(r))}</small>${r.t1 && !r.err && !busy ? `<div class="ar-acts">${voted ? '' : `<button type="button" class="btn out sm" data-vote="${i}">คำตอบนี้ดีกว่า</button>`}${voted || !blind() ? `<button type="button" class="btn out sm" data-use="${i}">คุยต่อด้วยโมเดลนี้</button>` : ''}</div>` : ''}</footer></article>`).join('');
  };
  const one = async r => {
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctrl.signal, body: JSON.stringify({ ephemeral: true, model_id: r.id, text: r.q }) });
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(res.status === 429 && 'pct4h' in d ? 'ลิมิตเต็มแล้ว' : d.error || 'ผิดพลาด'); }
      const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let i; while ((i = buf.indexOf('\n\n')) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 2); if (!line.startsWith('data: ')) continue;
          const d = JSON.parse(line.slice(6));
          if (d.th) r.thinking = true;
          if (d.cut) r.text = r.text.slice(0, -d.cut);
          if (d.t) { r.tf ||= Date.now(); r.text += d.t; }
          if (d.fallback) r.name = d.fallback;
          if (d.tok) r.out = d.tok.out;
          if (d.error) r.err = d.error;
        }
        if (!r.raf) r.raf = requestAnimationFrame(() => { r.raf = 0; draw(); });
      }
      if (!r.text && !r.err) r.err = 'ไม่ได้คำตอบจากโมเดล';
    } catch (x) { r.err = x.name === 'AbortError' ? 'หยุดแล้ว' : x.message; }
    r.t1 = Date.now();
  };
  const run = async () => {
    if (busy) { ctrl?.abort(); return; }
    const q = $('#art').value.trim(); if (!q) return $('#art').focus();
    const ids = [...document.querySelectorAll('.ar-sel')].map(s => s.value);
    if (new Set(ids).size < ids.length) { $('#are').textContent = 'เลือกโมเดลที่ต่างกัน'; return; }
    try { localStorage.setItem('arenaPick', JSON.stringify(ids)); } catch { /* ไม่มีที่เก็บ */ }
    $('#are').textContent = ''; voted = false; busy = true; ctrl = new AbortController(); $('#arg').textContent = 'หยุด';
    runs = ids.map(id => ({ id: +id, name: ms.find(m => String(m.id) === id).name, q, text: '', t0: Date.now() }));
    if (blind()) runs.sort(() => Math.random() - 0.5); // ปิดชื่อ: สลับลำดับคอลัมน์ เดาจากตำแหน่งไม่ได้
    draw(); await Promise.all(runs.map(one));
    busy = false; $('#arg').textContent = 'เทียบเลย'; draw();
  };
  $('#arn').onclick = () => { n = n === 2 ? 3 : 2; drawPicks(); };
  $('#arg').onclick = run;
  $('#art').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(); };
  $('#arc').onclick = e => {
    const v = e.target.closest('[data-vote]'), u = e.target.closest('[data-use]');
    if (v) { const r = runs[+v.dataset.vote]; r.win = true; voted = true; const w = wins(); w[r.name] = (w[r.name] || 0) + 1; try { localStorage.setItem('arenaWins', JSON.stringify(w)); } catch { /* ไม่มีที่เก็บ */ } draw(); drawTally(); }
    if (u) { const r = runs[+u.dataset.use]; try { localStorage.setItem('model', String(r.id)); sessionStorage.setItem('draft:new', r.q); } catch { /* ไม่มีที่เก็บ */ } go('/chat'); }
  };
  drawPicks(); drawTally(); if (UI1) window.V1P?.arena(ms);
};

// ---------- หน้าเปิดตัว Kyber 3.5 Extra (เฉพาะสิ่งที่ปล่อยจริงในรุ่นนี้ ไม่มีตัวเลขที่ไม่ได้วัด) ----------
PAGES.kyber35 = async () => {
  const f = (t, d) => `<div class="k4-row"><b>${t}</b><span>${d}</span></div>`, sec = (h, body) => k4Sec(h, '', `<div class="k4-rows">${body}</div>`);
  let i = 0; const nw = (t, d, go = '') => `<div class="k4-nw"><i>0${++i}</i><div><b>${t} <span class="k4-tag">ใหม่</span></b><p>${d}</p>${go}</div></div>`;
  page(nav() + `<div class="wrap k4-pg k4-rel">
  <section class="k4-ph k4-floor">
    <h1 class="k4-h1"><span class="k4-split">Kyber 3.5 Extra</span><span class="k4-sub1">เลือกโมเดลได้ถูกตัว งานไม่หาย ระบบนิ่งกว่าเดิม</span></h1>
    <p class="k4-lead">อัปเดตใหญ่ที่สุดตั้งแต่เปิดบริการ: เทียบคำตอบหลายโมเดลในหน้าเดียว และแก้จุดที่ทำให้งานหายหรือค้างทั้งในหน้า Code, Agent บนคลาวด์ และ API</p>
    <div class="k4-cta"><a class="btn blue k4-pri" href="/arena">ลอง Arena</a><a class="btn out" href="/chat">เปิดแชต</a></div></section>
  ${k4Sec('ของใหม่ที่ใช้ได้วันนี้', '', `
    ${nw('Arena: เทียบโมเดลในหน้าเดียว', 'ถามครั้งเดียว ดูคำตอบ 2 หรือ 3 โมเดลพร้อมกัน เห็นว่าตัวไหนเริ่มตอบเร็วและตอบจบเร็วกว่า ปิดชื่อโมเดลแล้วโหวตก่อนเฉลยได้ เจอตัวที่ชอบก็กดคุยต่อได้เลย', '<a class="k4-go" href="/arena">ลอง Arena →</a>')}`)}
  ${sec('หน้า Code: งานที่ทำไว้ไม่หาย', `
    ${f('ปิดแท็บหรือสลับโปรเจกต์ งานยังอยู่', 'ข้อความที่เพิ่งพิมพ์ถูกบันทึกก่อนเสมอ แม้ปิดแท็บทันทีหรือเปิดโปรเจกต์อื่นระหว่างบันทึก')}
    ${f('คำสั่งไม่ข้ามโปรเจกต์', 'คำสั่งที่รันค้างอยู่ในโปรเจกต์หนึ่ง จะไม่ไปเขียนหรือลบไฟล์ในอีกโปรเจกต์ที่เปิดทีหลัง')}
    ${f('ไฟล์ฟอนต์ รูป และ PDF ปลอดภัย', 'แทนที่คำทั้งโปรเจกต์ และการ push ขึ้น GitHub ข้ามไฟล์ไบนารี ไม่ทำให้ไฟล์เสีย')}`)}
  ${sec('Agent บนคลาวด์: ไม่ค้าง ไม่ทิ้งผลงาน', `
    ${f('งานยาวไม่พังกลางทาง', 'งานที่มีขั้นตอนมากและบันทึกความคืบหน้ายาว จบงานและส่งไฟล์กลับได้ครบ')}
    ${f('เครื่องสะดุด รู้ทันที', 'ถ้าเครื่องเสมือนรีสตาร์ตกลางงาน ระบบจบงานและแจ้งทันที พิมพ์ "ทำต่อ" เพื่อเริ่มต่อได้ ไม่ต้องรอจนหมดเวลา')}
    ${f('คุยต่อแล้วเครื่องมือครบ', 'ข้อความที่สองเป็นต้นไป ค้นเว็บและผู้ช่วยย่อยทำงานได้เหมือนข้อความแรก')}`)}
  ${sec('API: เร็วขึ้นและคิดเงินตรงขึ้น', `
    ${f('เริ่มตอบเร็วขึ้น', 'ลดขั้นตอนตรวจสิทธิ์ที่เคยทำเรียงกันก่อนส่งคำขอไปที่โมเดล ให้ทำพร้อมกัน')}
    ${f('ไม่ได้คำตอบ ไม่คิดเงิน', 'คำขอแบบไม่สตรีมที่ต้นทางพังกลางทางและคุณไม่ได้ข้อความกลับ จะไม่ถูกหักเงินหรือลิมิต')}
    ${f('คนอื่นส่งผิด ไม่กระทบคุณ', 'คำขอที่ผิดรูปแบบของผู้ใช้คนหนึ่ง ไม่ทำให้โมเดลถูกสลับไปตัวสำรองสำหรับทุกคนอีกต่อไป')}`)}
  ${k4Sec('ตัวเลขสดจากระบบตอนนี้', '', '<div class="k4-stats" id="k25ls"></div><p class="k4-note">ดึงจาก <a href="/status">หน้าสถานะระบบ</a> ตอนเปิดหน้านี้ · คำนวณจากคำขอจริงของลูกค้า 30 วันล่าสุด</p>', ' id="k25live" hidden')}
  <section class="k4-end"><h2 class="k4-h1">ลอง Kyber 3.5 Extra วันนี้</h2><p>ใช้ได้ทันทีบนเว็บ ไม่ต้องติดตั้งอะไรเพิ่ม</p><div class="k4-cta"><a class="btn blue" href="/arena">เปิด Arena</a><a class="btn out" href="/chat">เปิดแชต</a><a class="btn out" href="/plans">ดูแพลน</a></div></section>
  ${footer()}</div>`);
  api('/status').then(st => {
    const ms = st?.models || []; if (!ms.length) return;
    const okNow = ms.filter(m => m.state === 'ok').length, up = ms.reduce((a, m) => a + (+m.uptime || 0), 0) / ms.length, el = $('#k25ls'); if (!el) return;
    el.innerHTML = `<div class="k4-stat"><b>${ms.length}</b><small>โมเดลที่เปิดให้ใช้</small></div><div class="k4-stat"><b>${okNow}/${ms.length}</b><small>ทำงานปกติตอนนี้</small></div><div class="k4-stat"><b>${up.toFixed(1)}%</b><small>uptime เฉลี่ย 30 วัน</small></div>`;
    $('#k25live').hidden = false;
  }).catch(() => {});
};
