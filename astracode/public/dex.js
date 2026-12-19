// OpenDex: หน้า Today / Approvals / Dexes / New Dex ตาม design/mockups/kyber-4/opendex.html
// ข้อมูลจริงจาก /api/dex · ปุ่มอนุมัติสั่งให้เซิร์ฟเวอร์ทำตามคำขอเดิมของ Dex (หน้าเว็บแก้อาร์กิวเมนต์ไม่ได้)
const DEX_CSS = `
/* Base and shared controls */
:host {
  color-scheme: light;
  --paper: #fdfcf9;
  --ink: #191a18;
  --body: #464743;
  --muted: #62635e;
  --line: #e3e2dc;
  --line-hi: #d8d8d3;
  --surface: #fff;
  --wash: #f5f4ef;
  --accent: #c3441e;
  --sun: #ee5a27;
  --green: #237353;
  --nav: rgba(253, 252, 249, 0.85);
  --serif: "Newsreader", "Times New Roman", Times, serif;
  --sans: "Inter", "Helvetica Neue", Arial, sans-serif;
  --mono: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
  --depth: 0 12px 48px -22px rgba(42, 35, 21, 0.16), 0 2px 7px rgba(35, 32, 16, 0.035);
  --btn-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.15), 0 2px 4px rgba(30, 28, 20, 0.075);
  --width: 1248px;
  --bar: 80px;
  --space: clamp(76px, 8vw, 122px);
}
:host([data-theme=dark]) {
  color-scheme: dark;
  --paper: #171817;
  --ink: #fcfaf4;
  --body: #d4d4ce;
  --muted: #acaca7;
  --line: #383a37;
  --line-hi: #454844;
  --surface: #21221f;
  --wash: #1d1f1d;
  --accent: #ff885d;
  --sun: #ff7543;
  --green: #79d5a7;
  --nav: rgba(23, 24, 23, 0.85);
  --depth: 0 15px 54px -20px rgba(0, 0, 0, 0.55);
}
*{box-sizing:border-box}
[hidden]{display:none!important}
.app{height:100dvh;display:flex;background:var(--paper);color:var(--ink);font:14px/1.5 var(--sans);letter-spacing:-.014em;overflow:hidden}
button,input,textarea,select{font:inherit;color:inherit;letter-spacing:inherit;border:none;background:none;min-width:0}
button,.row{display:flex;align-items:center;gap:9px}
button{cursor:pointer;padding:8px;border-radius:9px;text-align:left;justify-content:center;line-height:1.4;transition:background .15s}
button:hover,summary:hover{background:var(--wash);color:var(--ink)}
button:disabled{opacity:.5;cursor:default}
:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
svg{width:18px;height:18px;flex:none;stroke:currentColor;fill:none;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}
.logo{width:29px;height:29px;stroke:none}
.grow,main,#thread,#scroll,.history{flex:1;min-width:0;min-height:0}
.col,main,#thread,aside{display:flex;flex-direction:column;min-height:0}
small,.small,summary{font-size:12px;color:var(--muted);font-weight:400}
strong,b{font-weight:600}
.accent,.on{color:var(--accent)}
.on,#lists .active{background:color-mix(in srgb,var(--accent) 9%,transparent);color:var(--accent)}
.pill,.chip,.primary{border:1px solid var(--line);border-radius:30px;padding:7px 13px;font-size:13px;font-weight:500}
.primary{background:var(--ink);color:var(--paper);border-color:transparent}
.primary:hover{background:var(--accent);color:var(--paper)}
main{container-type:inline-size}
aside{width:257px;background:var(--wash);border-right:1px solid var(--line);padding:0 14px;flex:none;font-size:13px}
aside button:hover,#lists>div:hover{background:var(--line)}
header,.brand{height:66px;flex:none}
.brand{padding:0 4px;gap:2px}
.brand b{font-size:21px;letter-spacing:-.055em;margin-left:7px}
.switch{background:var(--line);padding:3px;border-radius:11px;gap:2px;margin:7px 1px 16px}
.switch button{flex:1;font-weight:500;padding:6px}
.switch .chosen,.new{background:var(--surface);box-shadow:0 1px 4px #0000000d}
nav button,.menu button,.wide{justify-content:flex-start;width:100%;gap:12px;padding:10px 11px;font-weight:500}
.new{border:1px solid var(--line);margin-bottom:5px}
.new svg{color:var(--accent)}
.history,#scroll,#screen,.menu{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line-hi) transparent}
.history{margin:13px 0 0;border-top:1px solid var(--line)}
#lists h4{margin:17px 9px 6px;color:var(--muted);font-size:12px;font-weight:500;height:24px}
#lists h4 svg,small svg,.chip svg,.small svg,summary svg{width:15px;height:15px}
#lists>div{border-radius:9px;gap:0}
#account{border-top:1px solid var(--line);border-radius:0;padding:15px 4px;margin-top:8px}
.avatar{display:grid;place-items:center;border-radius:50%;background:#eadccb;color:#664b39;width:35px;height:35px;font-weight:600}
header{padding:0 24px;border-bottom:1px solid var(--line);font-size:13px}
header .model{font-size:15px;font-weight:600}
#expand,.collapsed aside{display:none}
.collapsed #expand{display:flex}
#scroll{padding:40px 26px 90px}
.wrap{max-width:820px;margin:auto;overflow-wrap:anywhere}
h1{font:500 40px/1.1 var(--serif);letter-spacing:-.04em;margin:8px 0}
h2{font-size:17px;letter-spacing:-.03em;margin:6px 0}
h3{font-size:14px;margin:0}
p{margin:5px 0;color:var(--body)}
.lead{font-size:16px}
.overline,time,.cost{font:12px var(--mono);color:var(--muted)}
.overline{text-transform:uppercase;letter-spacing:.08em}
.bar,.line{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bar{justify-content:space-between}
.section{margin:26px 0 12px}
.section h2{font-size:15px}
article,.panel{border:1px solid var(--line);background:var(--surface);border-radius:17px;padding:19px 22px;margin-bottom:13px;min-width:0}
article:focus{outline:2px solid var(--accent)}
.mark{width:30px;height:30px;display:inline-grid;place-items:center;border-radius:9px;color:var(--dye);background:color-mix(in srgb,currentColor 11%,var(--surface));flex:none}
:host([data-theme=dark]) .mark{color:color-mix(in srgb,var(--dye) 52%,white)}
.mark svg{stroke-width:1.85}
.source{font-size:13px;font-weight:600;padding:0;overflow-wrap:anywhere}
.source:hover{text-decoration:underline}
.history .source{padding:7px 10px;width:100%;justify-content:start;font-weight:500}
.history .mark{width:25px;height:25px}
.history h3{margin:19px 10px 9px;font-size:12px;color:var(--muted)}
#account{display:flex;align-items:center;gap:10px}
nav .chosen{background:var(--line)}
nav .count{margin-left:auto;font:12px var(--mono)}
.actions{margin-top:15px;gap:7px;font-size:13px}
.actions button:last-child{margin-left:auto;color:var(--muted)}
.actions button:last-child:hover{color:var(--ink)}
.status{font-size:12px;display:inline-flex;align-items:center;gap:6px;color:var(--muted)}
.status:before{content:"";width:6px;height:6px;background:currentColor;border-radius:50%}
.hot{color:var(--accent)}
.live{color:var(--green)}
.live:before{animation:pulse 1.8s infinite}
@keyframes pulse{50%{opacity:.28}}
.track{margin:22px 0 0;padding:0 16px}
.axis{position:relative;height:42px;background:repeating-linear-gradient(90deg,var(--line-hi) 0 1px,transparent 1px 2.08333%) left center/100% 10px no-repeat;border-right:0}
.axis:before{content:"";position:absolute;inset:50% 0 auto;border-top:1px solid var(--line-hi)}
.axis button{position:absolute;top:5px;padding:1px;background:var(--paper);transform:translateX(-50%);border-radius:10px}
.axis button:hover{outline:1px solid var(--line-hi)}
.track time{font-size:11px}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.grid article{margin:0;display:flex;flex-direction:column}
.grid p{flex:1;margin:14px 0}
progress{width:100%;height:5px;margin:9px 0;appearance:none;border:0;border-radius:4px;overflow:hidden;background:var(--line)}
progress::-webkit-progress-bar{background:var(--line)}
progress::-webkit-progress-value{background:var(--muted)}
progress::-moz-progress-bar{background:var(--muted)}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.8 var(--mono);padding:13px;background:var(--wash);border-radius:9px}
input,select{border:1px solid var(--line-hi);border-radius:10px;background:var(--surface);padding:9px 11px;max-width:100%}
select{cursor:pointer}
header select{padding:6px;width:125px;font-size:12px}
form label{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;font-size:13px;font-weight:500;margin:7px 0}
form .line label{flex:1;min-width:115px;grid-template-columns:minmax(0,1fr)}
.rule{font-size:13px;justify-content:space-between;width:100%;border-bottom:1px solid var(--line);border-radius:0;padding:7px 3px}
summary{cursor:pointer;font-size:14px}
.log{padding-left:12px;list-style:none}
.log li{position:relative;border-left:1px solid var(--line-hi);padding:0 0 22px 21px;display:flex;gap:15px}
.log li:last-child{border:0;padding-bottom:0}
.log li:before{content:"";position:absolute;left:-5px;top:4px;border-radius:50%;width:9px;height:9px;background:var(--line-hi);box-shadow:0 0 0 4px var(--surface)}
.log li:last-child:before{background:var(--accent)}
.log time{line-height:21px;white-space:nowrap}
dialog{padding:24px;width:min(420px,92vw);background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:18px}
dialog::backdrop{background:#1116}
#notice{position:fixed;bottom:85px;left:50%;transform:translateX(-50%);background:var(--ink);color:var(--paper);border-radius:13px;padding:10px 18px;width:max-content;max-width:90vw;pointer-events:none}
#notice:empty,#bottom{display:none}
@media(max-width:900px){
aside,#expand,.collapsed #expand,.desktop{display:none}
#bottom{display:flex;background:var(--surface);border-top:1px solid var(--line);padding:4px 6px max(5px,env(safe-area-inset-bottom))}
#bottom button{flex:1;flex-direction:column;gap:3px;font-size:12px;position:relative}
#bottom .count{position:absolute;top:4px;left:64%}
#bottom .chosen{color:var(--accent);background:none}
header{height:56px;padding:0 13px}
#scroll{padding:24px 15px 40px}
h1{font-size:33px}
.grid{grid-template-columns:1fr}
article,.panel{padding:15px}
.actions{gap:6px}
.actions button{min-height:41px}
.actions button:last-child{margin:0}
.actions .delegate{width:100%;background:var(--wash);border-radius:22px}
.track{margin-top:12px}
.line input{min-width:0}
input,form select{font-size:16px}
#setup .panel .line:first-child label:first-child{flex-basis:75%!important}
header select{width:117px}
.rule{min-height:42px}
}
@media(prefers-reduced-motion:reduce){*,:before,:after{animation:none!important;transition:none!important}}
[tabindex="-1"]:focus-visible{outline:0}

/* Additions for the real page */
:host{display:block}
a{color:inherit;text-decoration:none}
a.pill,a.wide,a.row{display:inline-flex;align-items:center;gap:9px}
a.pill:hover,a.wide:hover{background:var(--wash);color:var(--ink)}
.brand a{font-size:21px;letter-spacing:-.055em;gap:9px}
aside .back{width:100%;padding:10px 11px;border-radius:9px;font-weight:500;color:var(--muted)}
aside .back:hover{background:var(--line)}
#account:hover b{text-decoration:underline}
a.phone{display:none}
hr{width:100%;border:0;border-top:1px solid var(--line);margin:15px 0}
.done{margin-top:30px}
.done summary{margin-bottom:12px}
.done article{background:none}
.log li span{min-width:0}
.bad{color:var(--accent);font-size:13px;min-height:0;margin:0}
.lead .source{display:inline-flex;color:var(--accent)}
.actions [data-act^=dismiss]{color:var(--muted)}
h1 .mark{vertical-align:middle;margin-right:6px}
@media(max-width:900px){a.phone{display:inline-flex}#direct input{flex-basis:100%}}
`;
const DEX_LOGO = `<symbol id="mark" viewBox="0 0 512 512">      <rect width="512" height="512" rx="112" fill="#0e1116"/><defs><linearGradient id="kg" gradientUnits="userSpaceOnUse" x1="160" y1="316" x2="400" y2="76"><stop offset="0" stop-color="#14b8d9"/><stop offset=".5" stop-color="#4b4fe0"/><stop offset="1" stop-color="#d9409a"/></linearGradient><clipPath id="kc"><rect x="0" y="120" width="512" height="272"/></clipPath><clipPath id="ka"><rect x="160" y="120" width="400" height="272"/></clipPath></defs><g transform="translate(256 256) scale(1) translate(-256 -256) translate(-34 0)"><g clip-path="url(#kc)"><line x1="250" y1="236" x2="430" y2="446" stroke="#eef0f6" stroke-width="58"/><line x1="140" y1="336" x2="400" y2="76" stroke="url(#kg)" stroke-width="58" clip-path="url(#ka)"/><rect x="148" y="0" width="58" height="512" fill="#eef0f6"/></g></g>    </symbol>`;
PAGES.dex = async function dexPage() {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const P = {
    feather: 'M3 21 16 8M6 18v-6l8-8a4.25 4.25 0 0 1 6 6l-3 3h-4l2 2-3 3Z', bolt: 'M14 2 4 14h7l-1 8 10-12h-7z', side: 'M3 4h18v16H3z M9 4v16',
    chat: 'M21 11a9 8 0 0 1-12 7.6L3 21l1.6-5.5A9 8 0 1 1 21 11Z', code: 'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16', plus: 'M12 4v16M4 12h16',
    grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z', edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4', select: 'M3 3h18v18H3zM7 12l3 3 7-7',
    clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2', web: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
    rotate: 'M4 10a8 8 0 1 1 1 7M4 4v6h6', moon: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z', lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
    trash: 'M3 6h18M9 3h6M6 6l1 15h10l1-15', plug: 'M7 8l9 9M10 11l5-5 4 4-5 5M15 6l4-4M19 10l4-4M7 12l-4 4 5 5 4-4M5 19l-3 3', check: 'M4 12l5 5L20 6',
  };
  const icon = k => k ? `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${P[k]}"/></svg>` : '';
  const btn = (a, k, t = '', c = '', label = '') => `<button type="button" data-act="${a}" class="${c}" ${label ? `title="${esc(label)}" aria-label="${esc(label)}"` : ''}>${icon(k)}${t}</button>`;
  const GLYPHS = { web: 'Globe', code: 'Code', feather: 'Feather', bolt: 'Bolt' }, COLORS = { '#347469': 'Pine', '#526697': 'Slate', '#855890': 'Plum', '#926731': 'Ochre' };
  const EVERY = { 1: 'Every hour', 3: 'Every 3 hours', 6: 'Every 6 hours', 24: 'Once a day' };
  const SEV = { urgent: 'Urgent', security: 'Security', fix: 'Fix ready', info: 'To review', ok: 'Recovered' }, RANK = { urgent: 0, security: 1, fix: 2, info: 3, ok: 4 };
  const TEMPLATES = [
    { name: 'Site keeper', goal: 'Keep the site online and catch broken pages and forms.', kind: 'url', glyph: 'web', color: '#347469', every: 1, alone: [0, 1, 5, 6, 7] },
    { name: 'Inbox keeper', goal: 'Watch my connected apps and tell me what needs me today.', kind: 'apps', glyph: 'feather', color: '#855890', every: 24, alone: [7] },
    { name: 'Repo keeper', goal: 'Keep main green, review open pull requests and flag dependency risks.', kind: 'apps', glyph: 'code', color: '#526697', every: 6, alone: [0, 2, 3, 4, 5, 7], watch: 'GitHub repo owner/name' },
    { name: 'Release writer', goal: 'Draft release notes from merged pull requests.', kind: 'apps', glyph: 'bolt', color: '#926731', every: 24, alone: [0, 5, 7], watch: 'GitHub repo owner/name' },
  ];
  let D = await api('/dex'), view = qs().get('v') || 'today', cur = +qs().get('id') || 0, draft = null, editing = false, detail = null, busy = new Set();
  const dexOf = id => D.dexes.find(d => d.id === id) || { id, name: 'Dex', glyph: 'web', color: '#347469' };
  const mark = d => `<span class="mark" style="--dye:${esc(d.color)}">${icon(P[d.glyph] ? d.glyph : 'web')}</span>`;
  const source = id => btn('open:' + id, '', mark(dexOf(id)) + esc(dexOf(id).name), 'source');
  const status = s => `<span class="status ${/^Working/.test(s) ? 'live' : ['Urgent', 'Run failed', 'Over budget', 'Security'].includes(s) ? 'hot' : ''}">${esc(s)}</span>`;
  const title = (t, extra = '') => `<div class="bar"><h1 tabindex="-1">${t}</h1>${extra}</div>`;
  const hm = t => new Date(t).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit', hour12: false });
  const money = n => '฿' + (n >= 10 ? Math.round(n) : Math.round(n * 100) / 100);
  const sample = i => { const t = TEMPLATES[i] || { name: '', goal: '', kind: 'url', glyph: 'web', color: '#347469', every: 1, alone: [0, 1, 7] }; return { ...t, alone: t.alone.map(n => D.rules[n]).filter(Boolean), watch: t.watch || '', budget: 40, hour: 8, model: 'auto' }; };

  let sr = null;
  function shell() { // Shadow DOM: CSS ของเว็บหลักไม่ไหลเข้ามา จึงใช้ CSS ของ mockup ได้ตรงตัว
    page('<div id="dx"></div>');
    const host = document.getElementById('dx'), sync = () => { host.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'; };
    sync(); new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML = `<style>${DEX_CSS}</style><svg style="position:absolute;width:0;height:0" aria-hidden="true">${DEX_LOGO}</svg><div class="app"><aside><div class="brand row"><a class="row grow" href="/chat" aria-label="Kyber home"><svg class="logo" aria-hidden="true"><use href="#mark"/></svg><b>Kyber</b></a></div>
      <nav aria-label="OpenDex"></nav><div class="history"></div>
      <a class="row back" href="/chat">${icon('chat')}Back to chat</a>
      <a id="account" href="/account"><span class="avatar">${esc((me.name || me.email || '?').slice(0, 2).toUpperCase())}</span><span><b>${esc(me.name || me.email.split('@')[0])}</b><br><small>${esc(me.plan?.name || '')}</small></span></a></aside>
      <main><header class="row"><b class="model">OpenDex</b><span class="desktop small">/ &nbsp; Preview</span><span class="grow"></span><a class="pill phone" href="/chat">Chat</a>${btn('theme', 'moon', '', '', 'Toggle theme')}</header>
      <div id="scroll"><div class="wrap"></div></div><nav id="bottom" aria-label="OpenDex"></nav></main>
      <dialog aria-labelledby="decision"></dialog></div>`;
  }
  const $w = s => sr?.querySelector(s), html = (s, v) => { const el = $w(s); if (el) el.innerHTML = v; };
  function render() {
    if (!$w('.wrap')) shell();
    const active = ['detail', 'new', 'dexes'].includes(view) ? 'dexes' : view === 'approvals' ? view : 'today', q = D.approvals.length;
    const nav = D.allowed ? ['today', 'approvals', 'dexes'].map((p, i) => btn('go:' + p, ['clock', 'select', 'grid'][i], ['Today', 'Approvals', 'Dexes'][i] + (i === 1 && q ? `<span class="count">${q}</span>` : ''), p === active ? 'chosen' : '')).join('') : '';
    html('aside nav', (D.allowed ? btn('new', 'plus', 'New Dex', 'new') : '') + nav); html('#bottom', nav);
    sr.querySelectorAll('nav .chosen').forEach(b => b.setAttribute('aria-current', 'page'));
    html('.history', D.dexes.length ? '<h3>My Dexes</h3>' + D.dexes.map(d => source(d.id)).join('') : '');
    html('.wrap', !D.allowed ? closed() : view === 'new' ? setup() : view === 'detail' ? detailView() : view === 'approvals' ? approvals() : !D.dexes.length ? welcome() : view === 'dexes' ? directory() : today());
    document.title = 'OpenDex · Kyber';
  }
  function show(v, id = cur, keep) {
    view = v; cur = id; if (v === 'new' && !keep) { draft = sample(0); editing = false; }
    setUrl('/dex' + (v === 'today' ? '' : '?v=' + v + (v === 'detail' ? '&id=' + id : '')), true); render();
    $w('#scroll').scrollTop = 0; $w('.wrap h1')?.focus({ preventScroll: true });
  }
  const reload = async () => { D = await api('/dex'); if (view === 'detail') detail = await api('/dex/' + cur).catch(() => null); render(); };

  const closed = () => title('OpenDex') + `<p class="lead">${L4('Dex คือผู้ช่วยที่ทำงานตอนคุณไม่อยู่ เฝ้าเว็บหรือแอปที่คุณเชื่อมไว้ สรุปให้ทุกเช้า และถามก่อนทำสิ่งที่ย้อนกลับไม่ได้', 'A Dex works while you are away. It watches your site or the apps you connected, briefs you each morning and asks before doing anything irreversible.')}</p><p>${L4('ตอนนี้เปิดให้ทดลองเฉพาะบางบัญชี', 'It is in preview for selected accounts right now.')}</p><br><a class="pill" href="/chat">Back to chat</a>`;
  function welcome() {
    return title('Meet your first Dex') + `<p class="lead">${L4('Dex ตรวจเว็บหรือแอปที่คุณเชื่อมไว้ตอนคุณไม่อยู่ แล้วสรุปให้ทุกเช้า มันเตรียมงานไว้ให้ และถามก่อนทำสิ่งที่ย้อนกลับไม่ได้', 'A Dex checks your site or your connected apps while you’re away and briefs you each morning. It prepares the work and asks before doing anything irreversible.')}</p><br><div class="grid">` +
      TEMPLATES.map((t, i) => `<article><div class="row">${mark(t)}<b>${t.name}</b></div><p>${t.goal}</p>${btn('template:' + i, 'plus', 'Use ' + t.name, 'pill')}</article>`).join('') + '</div>';
  }
  function today() {
    const open = D.items.filter(i => i.status !== 'done').sort((a, b) => (RANK[a.sev] ?? 3) - (RANK[b.sev] ?? 3) || b.at - a.at), done = D.items.filter(i => i.status === 'done');
    const now = new Date(), h = now.getHours(), q = D.approvals.length, t0 = Date.now() - 12 * 3600e3;
    const ticks = [0, 3, 6, 9, 12].map(n => `<time>${hm(t0 + n * 3600e3)}</time>`).join('');
    const track = D.log.length ? `<div class="track"><div class="axis">${D.log.slice(0, 14).map(l => btn('open:' + l.dex_id, '', mark(dexOf(l.dex_id)), '', hm(l.at) + ' · ' + l.title).replace('<button', `<button style="left:${Math.max(2, Math.min(98, (l.at - t0) / (12 * 36e3)))}%"`)).join('')}</div><div class="bar">${ticks}</div></div>` : '';
    const head = `<div class="overline">${now.toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' })} · ${hm(now)}</div>`;
    if (!open.length && !q) return head + title('Nothing needs you today') + `<p class="lead">${L4('Dex ของคุณยังเฝ้าอยู่ มีอะไรจะขึ้นที่นี่', 'Your Dexes are still watching. Anything new will show up here.')}</p>${track}<br>${btn('go:dexes', 'grid', 'View Dexes', 'pill')}${doneList(done)}`;
    return head + title(h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.') +
      `<p class="lead">${q ? `${q} awaiting approval` : 'Nothing awaiting approval'}, ${open.length} to look at.${q ? ' ' + btn('go:approvals', '', 'Review approvals', 'source') : ''}</p>${track}
      <div class="bar section"><h2>Needs attention · ${open.length}</h2><small>Most urgent first</small></div>${open.map(card).join('') || `<p>${L4('ไม่มีเรื่องค้าง', 'Nothing open.')}</p>`}${doneList(done)}`;
  }
  const doneList = done => done.length ? `<details class="done"><summary>Done in the last day · ${done.length}</summary>${done.map(i => `<article><div class="bar">${source(i.dex_id)}<span class="row">${status('Done')}<time>${hm(i.done_at || i.at)}</time></span></div><h2>${esc(i.title)}</h2><p>${esc(i.report || i.body || '')}</p></article>`).join('')}</details>` : '';
  function card(i) {
    const working = i.status === 'working' || busy.has(i.id);
    return `<article id="item${i.id}" tabindex="-1"><div class="bar">${source(i.dex_id)}<span class="row">${status(working ? 'Working now' : i.status === 'failed' ? 'Run failed' : SEV[i.sev] || 'To review')}<time>${hm(i.at)}</time></span></div>
      <h2>${esc(i.title)}</h2><p>${esc(i.body || '')}</p>
      ${working ? `<small>${L4('กำลังตรวจหลักฐาน ขั้นที่ย้อนกลับไม่ได้จะรอคุณก่อน', 'Checking the evidence. Any irreversible step will wait for you.')}</small>` : i.status === 'failed' ? `<p>${esc(i.report || '')}</p><div class="line actions">${btn('work:' + i.id, 'rotate', 'Try again', 'pill')}${btn('dismiss:' + i.id, '', 'Dismiss')}</div>` :
      `<div class="line actions">${i.next ? btn('work:' + i.id, '', esc(i.next), 'primary') : ''}${btn('change:' + i.id, 'edit', 'Change', 'pill')}${btn('work:' + i.id, '', 'Handle it and report back', 'delegate')}${btn('dismiss:' + i.id, '', 'Dismiss')}</div>`}</article>`;
  }
  function approvals() {
    return title('Waiting for approval') + `<p>${L4('Dex หยุดไว้ก่อนทำ ดูทีละรายการ กดอนุมัติแล้วระบบจะทำตามคำขอนี้ทันที', 'Each Dex stopped before acting. Review each change separately; approving runs exactly this request.')}</p><br>` + (D.approvals.map(a =>
      `<article id="review${a.id}" tabindex="-1"><div class="bar">${source(a.dex_id)}<time>${hm(a.at)}</time></div><h2>${esc(a.server)} · ${esc(a.tool)}</h2>${a.body ? `<p>${esc(a.body)}</p>` : ''}<pre>${esc(JSON.stringify(a.args, null, 1).slice(0, 2500))}</pre>
      <div class="line actions">${btn('approve:' + a.id, 'lock', 'Approve · ' + esc(a.tool), 'primary')}${btn('back:' + a.id, '', 'Send back with a note', 'pill')}${btn('discard:' + a.id, '', 'Discard')}</div></article>`).join('') || `<p>${L4('ไม่มีรายการรออนุมัติ', 'No decisions waiting.')}</p>`);
  }
  const spend = d => `<div class="bar"><small>Today</small><span class="cost">${money(d.spent)} / ${money(d.budget)}</span></div><progress aria-label="Daily spend" value="${Math.min(d.spent, d.budget)}" max="${d.budget}"></progress>${d.spent >= d.budget ? `<p class="hot">${L4('ถึงงบแล้ว งานหยุดจนถึงเที่ยงคืนหรือจนกว่าคุณจะเพิ่มงบ', 'Budget reached. Work stops until midnight or you raise the limit.')}</p>` : ''}`;
  const controls = d => `<div class="line actions">${btn('pause:' + d.id, '', d.active ? 'Pause' : 'Resume', 'pill')}${btn('edit:' + d.id, 'edit', 'Edit', 'pill')}</div>`;
  const watchOf = d => d.kind === 'url' ? d.watch : 'Connected apps' + (d.watch ? ' · ' + d.watch : '');
  function directory() {
    return title('Dexes', D.dexes.length < D.max ? btn('new', 'plus', 'New Dex', 'primary') : '') + `<p>${L4('เลือก Dex เพื่อดูกิจกรรมหรือสั่งงาน', 'Choose a Dex to see its activity or give it an instruction.')}</p><br><div class="grid">` + D.dexes.map(d =>
      `<article><div class="bar">${source(d.id)}${status(d.status)}</div><p>${esc(d.goal)}</p><small>${esc(watchOf(d))} · ${d.last_run ? 'checked ' + hm(d.last_run) : 'not run yet'}</small><hr>${spend(d)}${controls(d)}</article>`).join('') + '</div>';
  }
  function permissions(d, edit) {
    return '<div class="grid">' + ['Does alone', 'Asks first'].map((label, c) => `<div><h3>${label}</h3>` + D.rules.map((r, i) => d.alone.includes(r) === !!c ? '' :
      edit ? btn('move:' + i, '', r + `<span aria-hidden="true">${c ? '←' : '→'}</span>`, 'rule', 'Move ' + r + ' to ' + (c ? 'Does alone' : 'Asks first')) : `<div class="rule">${r}</div>`).join('') + '</div>').join('') +
      `</div><p class="small">${L4('เครื่องมือที่แก้หรือส่งข้อมูลจะหยุดรออนุมัติที่เซิร์ฟเวอร์เสมอ ย้ายมาฝั่ง Does alone ได้แค่ให้เตรียมงาน', 'Tools that change or send data always stop for approval on the server. Moving a rule to Does alone allows preparation only.')}</p>`;
  }
  const opts = (map, v) => Object.entries(map).map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('');
  function setup() {
    const d = draft, models = (me.models || []).filter(m => !m.locked && m.provider !== 'image' && m.provider !== 'embedding');
    const watchSel = d.kind === 'apps' ? 'apps' : D.sites.some(s => s.url === d.watch) ? d.watch : 'url';
    return title(editing ? 'Edit Dex' : 'New Dex') + `<form id="setup">
      ${editing ? '' : `<div class="line section">${[0, 1, 2, 3, 4].map(i => btn('template:' + i, '', TEMPLATES[i]?.name || 'Blank', d.name === (TEMPLATES[i]?.name || '') ? 'pill on' : 'pill')).join('')}</div>`}
      <div class="panel"><div class="line"><label style="flex:2">Name<input required maxlength="36" name="name" value="${esc(d.name)}"></label><span id="swatch">${mark(d)}</span>
        <label>Glyph<select name="glyph">${opts(GLYPHS, d.glyph)}</select></label><label>Colour<select name="color">${opts(COLORS, d.color)}</select></label></div>
        <label>Goal<input required maxlength="300" name="goal" value="${esc(d.goal)}" placeholder="What should this Dex look after?"></label>
        <div class="line"><label>Watches<select name="watchsel">${opts({ ...Object.fromEntries(D.sites.map(s => [s.url, 'Kyber Site · ' + s.title])), url: 'Website URL', apps: 'Connected apps' }, watchSel)}</select></label>
        <label id="url" ${watchSel === 'url' ? '' : 'hidden'}>Website URL<input name="url" type="url" pattern="https?://.+" ${watchSel === 'url' ? 'required' : 'disabled'} value="${esc(d.kind === 'url' ? d.watch : '')}" placeholder="https://example.com"></label>
        <label id="focus" ${watchSel === 'apps' ? '' : 'hidden'}>Focus on (optional)<input name="focus" maxlength="200" ${watchSel === 'apps' ? '' : 'disabled'} value="${esc(d.kind === 'apps' ? d.watch : '')}" placeholder="GitHub repo owner/name, a Gmail label, a sheet"></label></div>
        <p class="small" id="apps" ${watchSel === 'apps' ? '' : 'hidden'}>${icon('plug')} ${D.connectors.length ? L4('แอปที่เชื่อมไว้', 'Connected apps') + ': ' + esc(D.connectors.join(', ')) + ' · ' : L4('ยังไม่ได้เชื่อมแอปใดเลย Dex แบบนี้จะค้นเว็บได้อย่างเดียว', 'No apps connected yet, so this Dex can only search the web.') + ' '}<a href="/chat?open=conn">Manage connectors</a></p></div>
      <div class="panel"><h2>Rules & tools</h2><p class="small">Select a rule to move it across.</p><div id="rules">${permissions(d, true)}</div></div>
      <div class="line"><label>Daily budget (฿)<input required name="budget" type="number" min="1" max="100000" step="1" value="${d.budget}"></label>
        <label>Checks<select name="every">${opts(EVERY, d.every)}</select></label>
        <label>Morning brief<select name="hour">${opts(Object.fromEntries([...Array(24)].map((_, i) => [i, String(i).padStart(2, '0') + ':00'])), d.hour)}</select></label>
        <label>Model<select name="model">${opts({ auto: 'Auto', ...Object.fromEntries(models.map(m => [m.id, m.name])) }, d.model)}</select></label></div>
      <p class="small">${L4('งบนับจากลิมิตแพลนของคุณ งานจะหยุดเมื่อถึงงบของวันนั้น การเฝ้าเว็บไม่ใช้งบ งบถูกใช้เมื่อ Dex เรียกโมเดลเท่านั้น', 'The budget counts against your plan limit and work pauses when it is reached. Watching a website costs nothing; the budget is spent only when the Dex uses a model.')}</p>
      <p class="bad" id="dxe" role="alert"></p>
      <div class="line section"><button class="primary">${editing ? 'Save changes' : 'Start watching'}</button>${btn(editing ? 'open:' + cur : 'go:dexes', '', 'Cancel')}${editing ? btn('delete:' + cur, 'trash', 'Delete Dex') : ''}</div></form>`;
  }
  function detailView() {
    const d = detail?.dex; if (!d) return title('Dex') + '<p>Not found.</p>';
    const log = (detail.log || []).slice().sort((x, y) => x.at - y.at);
    return title(mark(d) + ' ' + esc(d.name), status(d.status)) + `<p>${esc(d.goal)}</p><small>${esc(watchOf(d))} · ${EVERY[d.every] || ''} · ${d.model === 'auto' ? 'Auto' : esc((me.models || []).find(m => String(m.id) === String(d.model))?.name || 'Model')}</small>
      ${controls(d)}<h2 class="section">Activity</h2><article><ol class="log">${log.map(l => `<li><time>${hm(l.at)}</time><span>${l.kind === 'card' ? '<b>' + esc(SEV[l.sev] || 'Card') + '</b> · ' : ''}${esc(l.title)}</span></li>`).join('') || '<li><time></time>No activity yet.</li>'}</ol>
      ${D.approvals.some(a => a.dex_id === d.id) ? btn('go:approvals', 'lock', 'Review change', 'pill') : ''}${d.chat_id ? ` <a class="pill" href="/chat?id=${d.chat_id}">${icon('chat')}Open the full conversation</a>` : ''}</article>
      <form id="direct" class="line panel"><input class="grow" aria-label="Instruction" required maxlength="2000" placeholder="Give this Dex an instruction"><button class="primary">Send</button>${btn('run:' + d.id, 'rotate', 'Check now', 'pill')}</form>
      <article>${spend(d)}<details open><summary>Rules & tools</summary><br>${permissions(d)}</details></article>`;
  }
  const dialog = () => $w('dialog');
  function ask(html) { dialog().innerHTML = html; dialog().showModal(); }
  function note(id, back) {
    ask(`<form id="note" data-id="${id}" data-back="${+back}"><h2 id="decision">${back ? 'Send back with a note' : 'Change the suggestion'}</h2>
      <label>Instruction<input autofocus required maxlength="2000" placeholder="What should the Dex do?"></label>
      <div class="line actions"><button class="primary">${back ? 'Send back' : 'Send instruction'}</button>${btn('cancel', '', 'Cancel')}</div></form>`);
  }
  async function work(id, text) { // สั่ง Dex จัดการการ์ด: คำขอค้างจนเสร็จ ระหว่างนั้นการ์ดขึ้น Working now
    busy.add(id); render(); sr.getElementById('item' + id)?.scrollIntoView({ block: 'center' });
    try { const r = await api('/dex/item/' + id, { method: 'POST', body: { action: 'work', text } }); if (r.status === 'budget') toast(L4('ถึงงบของวันนี้แล้ว', 'Daily budget reached.'), 'bad'); }
    catch (x) { toast(x.message, 'bad'); }
    busy.delete(id); await reload();
  }
  const act = async (fn, okMsg) => { try { await fn(); if (okMsg) toast(okMsg, 'good'); } catch (x) { toast(x.message, 'bad'); } await reload(); };

  shell();
  const root = sr;
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return; e.preventDefault();
    const [a, n] = b.dataset.act.split(':'), i = +n;
    if (a === 'theme') { const dark = document.documentElement.dataset.theme !== 'dark'; try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* ไม่มีที่เก็บ */ } window.applyTheme?.(); }
    else if (a === 'go') show(n);
    else if (a === 'new') show('new');
    else if (a === 'open') { detail = await api('/dex/' + i).catch(() => null); show('detail', i); }
    else if (a === 'template') { draft = sample(i); editing = false; show('new', cur, true); $w('#setup input').focus(); }
    else if (a === 'edit') { draft = structuredClone(D.dexes.find(d => d.id === i)); editing = true; show('new', i, true); }
    else if (a === 'move') { const r = D.rules[i]; draft.alone = draft.alone.includes(r) ? draft.alone.filter(x => x !== r) : draft.alone.concat(r); html('#rules', permissions(draft, true)); $w(`[data-act="move:${i}"]`)?.focus(); }
    else if (a === 'pause') act(() => api('/dex/' + i, { method: 'PUT', body: { active: !D.dexes.find(d => d.id === i).active } }));
    else if (a === 'delete') ask(`<h2 id="decision">Delete this Dex?</h2><p>${L4('การ์ดและบันทึกกิจกรรมของ Dex ตัวนี้จะถูกลบด้วย', 'Its cards and activity log are removed too.')}</p><div class="line actions">${btn('cancel', '', 'Cancel', 'pill')}${btn('drop:' + i, '', 'Delete Dex', 'primary')}</div>`);
    else if (a === 'drop') { dialog().close(); await api('/dex/' + i, { method: 'DELETE' }).catch(x => toast(x.message, 'bad')); D = await api('/dex'); show('dexes'); }
    else if (a === 'work') work(i);
    else if (a === 'change') note(i, false);
    else if (a === 'back') note(i, true);
    else if (a === 'dismiss') act(() => api('/dex/item/' + i, { method: 'POST', body: { action: 'dismiss' } }));
    else if (a === 'run') { b.disabled = true; act(() => api('/dex/' + i + '/run', { method: 'POST', body: {} }), 'Checked.'); }
    else if (a === 'approve' || a === 'discard') {
      const ap = D.approvals.find(x => x.id === i); if (!ap) return;
      ask(`<h2 id="decision">${a === 'discard' ? 'Discard this request' : 'Approve · ' + esc(ap.tool)}?</h2><p>${a === 'discard' ? L4('ลบคำขอนี้โดยไม่ทำอะไร', 'Remove this request without doing it?') : esc(ap.server) + ' · ' + L4('ระบบจะทำตามคำขอนี้ทันที ย้อนกลับไม่ได้', 'This runs the request now and cannot be undone.')}</p><div class="line actions">${btn('cancel', '', 'Cancel', 'pill')}${btn('decide:' + i + ':' + a, '', a === 'discard' ? 'Discard' : 'Approve', 'primary')}</div>`);
    }
    else if (a === 'decide') { const what = b.dataset.act.split(':')[2]; dialog().close(); act(() => api('/dex/item/' + i, { method: 'POST', body: { action: what } }), what === 'approve' ? 'Approved.' : 'Discarded.'); }
    else if (a === 'cancel') dialog().close();
  });
  root.addEventListener('change', e => {
    const el = e.target; if (el.form?.id !== 'setup') return;
    if (el.name === 'glyph' || el.name === 'color') { draft[el.name] = el.value; html('#swatch', mark(draft)); }
    if (el.name === 'watchsel') { const v = el.value; for (const [id, on] of [['url', v === 'url'], ['focus', v === 'apps'], ['apps', v === 'apps']]) { const box = $w('#' + id); box.hidden = !on; const inp = box.querySelector('input'); if (inp) { inp.disabled = !on; if (id === 'url') inp.required = on; } } }
  });
  root.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target;
    if (f.id === 'setup') {
      const v = Object.fromEntries(new FormData(f)), kind = v.watchsel === 'apps' ? 'apps' : 'url';
      const body = { name: v.name, goal: v.goal, glyph: v.glyph, color: v.color, kind, watch: kind === 'apps' ? v.focus || '' : v.watchsel === 'url' ? v.url : v.watchsel, alone: draft.alone, budget: +v.budget, every: +v.every, hour: +v.hour, model: v.model };
      Object.assign(draft, body); const sb = f.querySelector('button.primary'); sb.disabled = true;
      try { const r = await api(editing ? '/dex/' + cur : '/dex', { method: editing ? 'PUT' : 'POST', body }); const id = editing ? cur : r.id; D = await api('/dex'); detail = await api('/dex/' + id); show('detail', id); toast(editing ? 'Changes saved' : 'Dex created', 'good'); }
      catch (x) { $w('#dxe').textContent = x.message; sb.disabled = false; }
    } else if (f.id === 'direct') {
      const inp = f.querySelector('input'), text = inp.value.trim(); if (!text) return; f.querySelectorAll('button').forEach(b => b.disabled = true); inp.disabled = true;
      toast(L4('Dex กำลังทำงาน อาจใช้เวลาสักครู่', 'The Dex is working. This can take a moment.'));
      act(() => api('/dex/' + cur + '/run', { method: 'POST', body: { text } }));
    } else if (f.id === 'note') {
      const id = +f.dataset.id, text = f.querySelector('input').value.trim(); if (!text) return; dialog().close();
      if (+f.dataset.back) act(() => api('/dex/item/' + id, { method: 'POST', body: { action: 'back', text } }), 'Sent back.'); else work(id, text);
    }
  });
  if (view === 'detail' && cur) detail = await api('/dex/' + cur).catch(() => null);
  if (view === 'new') { draft = sample(0); }
  render();
};
