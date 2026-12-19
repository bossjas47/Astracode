// OpenDex: ทีม Dex แบบ Chat / Tasks / Create / Computer ตาม design/mockups/kyber-4/opendex-v2.html
// ข้อมูลจริงจาก /api/dex · งานที่ต้องเรียกโมเดลเข้าคิวที่เซิร์ฟเวอร์ หน้านี้คอยดึงผลจนเสร็จ · ปุ่มอนุมัติสั่งเซิร์ฟเวอร์ทำตามคำขอเดิมของ Dex
const DEX_CSS = `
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
.switch .chosen,.new{background:var(--surface);box-shadow:0 1px 4px #0000000d}
nav button,.menu button,.wide{justify-content:flex-start;width:100%;gap:12px;padding:10px 11px;font-weight:500}
.new{border:1px solid var(--line);margin-bottom:5px}
.avatar{display:grid;place-items:center;border-radius:50%;background:#eadccb;color:#664b39;width:35px;height:35px;font-weight:600}
.app{overflow-wrap:anywhere}
aside{width:252px;overflow:auto}
aside nav{flex:1}
aside .wide{margin:3px 0}
.account{border-top:1px solid var(--line);padding:16px 8px;border-radius:0}
.mark .bot{width:100%;height:100%;stroke:none}
.mark img.bot{display:block;object-fit:cover}
.mark:has(img.bot){outline:2px solid var(--tone);outline-offset:-2px}
.run{margin-top:8px;border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.full{margin-top:6px}.full summary{cursor:pointer;color:var(--muted);font-size:13px}.full>div,.full>p{margin-top:6px}
.files{font:12px/1.5 ui-monospace,monospace;color:var(--muted);margin-top:6px;word-break:break-all}
.machine{display:grid;grid-template-columns:auto 1fr minmax(0,220px);gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}
.machine select{width:100%}
@media (max-width:560px){.machine{grid-template-columns:auto 1fr}.machine select{grid-column:1/-1}}
.mark{display:inline-grid;overflow:hidden;place-items:center;width:34px;height:34px;border-radius:11px;background:var(--tone,var(--body));color:white;flex:none}
.dot{display:inline-block;width:7px;height:7px;background:var(--sun);border-radius:50%}
.live{background:var(--green);box-shadow:0 0 0 4px color-mix(in srgb,var(--green) 11%,transparent);margin:0 5px}
#title{min-width:0;max-width:26vw}
@media(max-width:960px){#title{max-width:42vw}}
#title span:last-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
header{padding:0 22px;justify-content:space-between;border-bottom:1px solid var(--line)}
#tabs{display:flex;background:var(--wash);border:1px solid var(--line);padding:3px;border-radius:30px}
#tabs button{width:auto;justify-content:center;border-radius:24px;padding:8px 15px;color:var(--muted);font-size:13px}
#tabs .chosen{background:var(--surface);box-shadow:0 1px 4px #0001;color:var(--ink);font-weight:600}
#preview{font-size:12px;color:var(--muted);max-width:120px;cursor:pointer}
#meter{position:relative;justify-content:center;padding:7px;border-bottom:1px solid var(--line)}
.track{height:5px;background:var(--line);border-radius:8px;overflow:hidden}
.track i{display:block;height:100%;background:var(--tone,var(--accent))}
#meter .track{width:86px;height:3px}
#scroll{overflow:auto;scrollbar-width:thin}
.wrap{max-width:750px;margin:auto;padding:22px 24px 42px;position:relative}
h1,h2,h3,p{margin:0}
h1,.headline{font:normal 32px/1.14 var(--serif);letter-spacing:-.035em}
h2{font-size:16px;letter-spacing:-.025em;margin:26px 0 12px}
h3{font-size:15px}
p{color:var(--body);margin:5px 0 10px}
.day{font-size:12px;color:var(--muted);display:flex;gap:15px;align-items:center;margin-bottom:20px}
.day:before,.day:after{content:"";height:1px;background:var(--line);flex:1}
article{display:grid;grid-template-columns:34px minmax(0,1fr);gap:12px;margin-bottom:24px;font-size:15px}
.by{font-size:14px;margin:2px 0 5px}
.by small{margin-left:6px}
.headline{font-size:26px;margin:6px 0}
.evidence,.diff{background:var(--wash);padding:10px 13px;border-radius:10px;font:12px/1.7 var(--mono);margin:10px 0;color:var(--body)}
.diff span,.good{color:var(--green)}
.actions{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.card,dialog,.composer{border:1px solid var(--line);border-radius:18px;background:var(--surface);box-shadow:var(--depth);padding:20px}
.card+.card{margin-top:14px}
.approve{padding:16px 18px;margin-top:9px}
.kicker{color:var(--accent);font-size:12px;font-weight:600;margin-bottom:7px}
.approve h3{font-size:18px;letter-spacing:-.025em}
.mine{width:fit-content;margin:0 0 20px auto;padding:10px 16px;background:var(--wash);border-radius:18px}
#dock .wrap{padding-block:8px 20px}
.composer{border-radius:28px;padding:7px 9px;border-color:var(--line-hi)}
.composer input{flex:1;font-size:15px}
.composer:focus-within{border-color:var(--accent)}
.composer input:focus{outline:none}
.round{width:38px;height:38px;padding:0;border-radius:50%}
.item{padding:14px 0;border-bottom:1px solid var(--line);gap:14px}
.item small,.wide small{display:block}
.reason{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.item:last-child{border:0}
.empty{text-align:center;padding:20px;border:1px dashed var(--line-hi);border-radius:18px}
.empty svg{display:block;width:108px;height:64px;margin:0 auto 8px}
summary{cursor:pointer;line-height:44px;font-weight:600;font-size:14px}
details{margin-top:16px}
.filters{margin:22px 0 10px;gap:4px}
.filters select{max-width:36%;cursor:pointer}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.grid button{display:block;padding:4px}
.thumb{width:100px;aspect-ratio:1.7;border-radius:10px;display:grid;place-items:center;background:var(--bg);color:#252824;flex:none;overflow:hidden}
.thumb svg{width:100%;height:auto;stroke:none}
.grid .thumb{width:100%;margin-bottom:8px}
.carousel{display:flex;overflow:auto;gap:10px;padding:3px 2px 16px}
.carousel button{display:block;min-width:154px}
.carousel .thumb{width:100%;margin-bottom:6px}
.fab{position:absolute;bottom:24px;right:24px;width:54px;height:54px;border-radius:50%;box-shadow:var(--depth)}
main{position:relative}
dialog{width:min(440px,96vw);color:var(--ink);max-height:90dvh}
dialog::backdrop,#shade{background:#12141155;backdrop-filter:blur(3px)}
dialog h1{font-size:26px}
dialog form,dialog .menu{margin-top:16px}
label{display:block;font-size:13px;font-weight:500;margin:12px 0}
label input:not([type=checkbox]),label select,textarea,.field{display:block;background:var(--paper);width:100%;border:1px solid var(--line-hi);border-radius:10px;padding:10px;margin:5px 0;font-size:14px}
input[type=checkbox]{accent-color:var(--accent)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.choice{border:1px solid var(--line);padding:7px;border-radius:14px}
.choice[aria-pressed=true]{border-color:var(--accent);background:var(--wash)}
.templates{margin:18px 0}
.welcome{max-width:480px;margin:8vh auto}
.phone,#shade{display:none}
@media(max-width:1110px){.previewLabel{display:none}#tabs button{padding:7px;gap:4px}header{padding:0 10px;gap:4px!important}}
@media(max-width:960px){
aside{display:none;position:fixed;inset:0 auto 0 0;z-index:5;width:min(82vw,330px)}
.app.drawer aside,.app.drawer #shade{display:flex}
#shade{position:fixed;inset:0;z-index:4;border-radius:0}
.phone{display:flex}
header{height:58px}
#tabs{position:absolute;bottom:0;left:0;right:0;z-index:2;border-radius:0;border-width:1px 0 0;background:var(--paper);padding:5px 6px calc(5px + env(safe-area-inset-bottom))}
#tabs button{flex:1;flex-direction:column;font-size:11px;gap:3px;padding:5px;border-radius:14px}
#tabs .chosen{color:var(--accent);background:var(--wash);box-shadow:none}
main:has(#tabs:not([hidden])){padding-bottom:calc(64px + env(safe-area-inset-bottom))}
.fab{bottom:calc(80px + env(safe-area-inset-bottom));right:16px}
button,select,.round,label:has(input[type=checkbox]){min-height:44px;min-width:44px}
label:has(input[type=checkbox]){display:flex;align-items:center;margin:0}
.wrap{padding:18px 16px 70px}
#dock .wrap{padding:6px 12px 10px}
.composer{padding:4px;gap:4px}
article{gap:9px;grid-template-columns:30px minmax(0,1fr)}
.mark{width:30px;height:30px}
article .approve{margin-left:-39px;padding:14px}
.item{gap:9px}
.filters .pill{padding:5px}
dialog{margin:auto auto 0;width:100%;border-radius:22px 22px 0 0;padding-bottom:26px}
#preview{max-width:94px}
input:not([type=checkbox]),textarea{font-size:16px!important}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
#title small,aside small.model{display:block;font-size:11px;line-height:1.4}
aside nav .wide{padding-block:7px}
.mini .mark,.handoff .mark,#mentions .mark{width:22px;height:22px;border-radius:7px;vertical-align:middle}
.mini svg,.handoff svg,#mentions svg{width:14px;height:14px}
.handoff{padding:10px 12px;background:var(--wash);border-radius:12px;margin-top:9px;font-size:13px;gap:6px}
.plan{margin-top:12px;font-size:14px}
.plan .item{gap:10px;padding:12px 0}
.plan .estimate{text-align:right;font-variant-numeric:tabular-nums;flex:none}
.plan .estimate small{margin-top:2px}
.plan .item:has(.estimate .accent){border-left:2px solid var(--accent);padding-left:10px}
.plan h3{font:normal 22px/1.3 var(--serif);letter-spacing:-.03em}
#files button>span:last-child,.pair>*{min-width:0}
#files button>span:last-child{flex:1}
#files .mini .mark{margin-right:3px}
.item .mini{flex:none}
.plan footer,.plan .actions{margin-top:14px}
#mentions{position:absolute;bottom:100%;left:16px;width:min(300px,90%);max-height:36dvh;overflow:auto;padding:6px;z-index:3}
#mentions:empty{display:none}
#files .mini{margin:5px 0 2px}
#maker{max-width:100%}
.safety{padding:12px;border-top:1px solid var(--line);font-size:13px}
.safety small{display:block}
@media(max-width:960px){
 #title{max-width:46vw;gap:6px}
 #title small{font-size:10px}
 article .plan{margin-left:-39px;padding:14px}
 .pair{grid-template-columns:repeat(2,minmax(0,1fr))}
}
:host{display:block}
.app a{color:inherit;text-decoration:none}
.thumb svg.ic{width:30px;height:30px;stroke:currentColor;fill:none;opacity:.7}
a.pill{display:inline-flex;text-decoration:none}
.mine small{display:block}
.mark>svg:not(.bot){color:#fff}
#hright{gap:2px}
.filters .field{margin:0}
.step{padding:12px 14px;margin-top:10px;box-shadow:none}
.step textarea{min-height:64px;resize:vertical}
.step label{margin:8px 0}
.shot{display:block;width:min(100%,360px);height:auto;border-radius:12px;margin-top:10px;border:1px solid var(--line)}
.run .progress{display:block;margin-top:6px;font:12px/1.5 var(--mono);color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
`;
const DEX_LOGO = `<symbol id="mark" viewBox="0 0 512 512">      <rect width="512" height="512" rx="112" fill="#0e1116"/><defs><linearGradient id="kg" gradientUnits="userSpaceOnUse" x1="160" y1="316" x2="400" y2="76"><stop offset="0" stop-color="#14b8d9"/><stop offset=".5" stop-color="#4b4fe0"/><stop offset="1" stop-color="#d9409a"/></linearGradient><clipPath id="kc"><rect x="0" y="120" width="512" height="272"/></clipPath><clipPath id="ka"><rect x="160" y="120" width="400" height="272"/></clipPath></defs><g transform="translate(256 256) scale(1) translate(-256 -256) translate(-34 0)"><g clip-path="url(#kc)"><line x1="250" y1="236" x2="430" y2="446" stroke="#eef0f6" stroke-width="58"/><line x1="140" y1="336" x2="400" y2="76" stroke="url(#kg)" stroke-width="58" clip-path="url(#ka)"/><rect x="148" y="0" width="58" height="512" fill="#eef0f6"/></g></g>    </symbol>`;
const BOT_EYES = {
 web:'<circle cx="12.6" cy="17" r="1.9"/><circle cx="19.4" cy="17" r="1.9"/>',
 code:'<path d="M14 14.6 11.6 17l2.4 2.4M18 14.6l2.4 2.4-2.4 2.4" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
 feather:'<path d="M10.8 17.6q1.8-2.2 3.6 0M17.6 17.6q1.8-2.2 3.6 0" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>',
 bolt:'<rect x="10.8" y="15.8" width="3.6" height="2.4" rx="1.2"/><rect x="17.6" y="15.8" width="3.6" height="2.4" rx="1.2"/>',
 spark:'<circle cx="12.6" cy="17.4" r="1.7"/><circle cx="19.4" cy="17.4" r="1.7"/><path d="M10.6 14.4l3.4.6M21.4 14.4l-3.4.6" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>',
 book:'<circle cx="12.6" cy="17" r="1.3"/><circle cx="19.4" cy="17" r="1.3"/><circle cx="12.6" cy="17" r="2.9" fill="none" stroke="#fff" stroke-width="1.2"/><circle cx="19.4" cy="17" r="2.9" fill="none" stroke="#fff" stroke-width="1.2"/><path d="M15.5 17h1" stroke="#fff" stroke-width="1.2"/>',
 photo:'<circle cx="12.4" cy="17" r="2.9" fill="none" stroke="#fff" stroke-width="1.4"/><circle cx="12.4" cy="17" r="1.1"/><circle cx="19.6" cy="17" r="1.6"/>',
 grid:'<circle cx="12.6" cy="17" r="1.7"/><circle cx="19.4" cy="17" r="1.7"/>'}
const BOT_TOP = {
 web:'<path d="M16 9V5.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="16" cy="4.6" r="1.8" fill="#fff"/>',
 code:'<path d="M13 9l-1.6-3.6M19 9l1.6-3.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="11.2" cy="4.8" r="1.4" fill="#fff"/><circle cx="20.8" cy="4.8" r="1.4" fill="#fff"/>',
 feather:'<path d="M6.2 16a9.8 9.8 0 0 1 19.6 0" fill="none" stroke="#fff" stroke-width="1.6"/><rect x="3.6" y="14" width="3.4" height="6" rx="1.4" fill="#fff"/><rect x="25" y="14" width="3.4" height="6" rx="1.4" fill="#fff"/>',
 bolt:'<path d="M17 2.6 13.6 7.4h2.8L15 10.4l3.6-5h-2.8z" fill="#fff"/>',
 spark:'<path d="M16 2.4l1.1 2.4 2.4 1.1-2.4 1.1L16 9.4l-1.1-2.4-2.4-1.1 2.4-1.1z" fill="#fff"/>',
 book:'<path d="M16 9V6" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><path d="M12.4 5.6h7.2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
 photo:'<path d="M9 10.2c0-3.4 3.2-5.6 7.4-5.6 3.6 0 6.6 1.8 6.6 4.4l-1.2 1.2z" fill="#fff"/><circle cx="21.4" cy="5.8" r="1.1" fill="#fff"/>',
 grid:'<path d="M16 9V5.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="16" cy="4.6" r="1.8" fill="#fff"/>'};
PAGES.dex = async function dexPage() {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  const P = {
    chat: 'M21 11a9 8 0 0 1-12 7.6L3 21l1.6-5.5A9 8 0 1 1 21 11Z', select: 'M3 3h18v18H3zM7 12l3 3 7-7', copy: 'M9 9h12v12H9zM15 6V3H3v12h3', computer: 'M2 4h20v13H2zM8 21h8M12 17v4',
    plus: 'M12 4v16M4 12h16', grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z', edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4', check: 'M4 12l5 5L20 6',
    lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3', moon: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z', sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    list: 'M4 6h16M4 12h16M4 18h16', back: 'M20 12H4m7-7-7 7 7 7', more: 'M5 12h.2m6.7 0h.2m6.7 0h.2', up: 'M12 20V4m-7 7 7-7 7 7', x: 'M6 6l12 12M18 6 6 18',
    spark: 'M10 3Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 3ZM19 2v6m-3-3h6', bolt: 'M14 2 4 14h7l-1 8 10-12h-7z', open: 'M6 18 18 6M7 6h11v11', down: 'M6 9l6 6 6-6',
    plug: 'M7 8l9 9M10 11l5-5 4 4-5 5M15 6l4-4M19 10l4-4M7 12l-4 4 5 5 4-4M5 19l-3 3', clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2', search: 'M17 17l5 5 M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    web: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20', file: 'M5 2h9l5 5v15H5zM14 2v6h5', trash: 'M3 6h18M9 3h6M6 6l1 15h10l1-15', stop: 'M6 6h12v12H6z',
  };
  const icon = k => k ? `<svg aria-hidden="true" viewBox="0 0 24 24"${k === 'more' ? ' style="stroke-width:3"' : ''}><path d="${P[k]}"/></svg>` : '';
  const btn = (a, k, t = '', c = '', label = '') => `<button type="button" data-act="${a}" class="${c}" ${label ? `title="${esc(label)}" aria-label="${esc(label)}"` : ''}>${icon(k)}${t}</button>`;
  const logo = '<svg class="logo" aria-hidden="true"><use href="#mark"/></svg>';
  const BOT_IMG = ['web', 'code', 'feather', 'bolt', 'spark', 'book', 'photo'];
  const bot = k => BOT_IMG.includes(k) ? `<img class="bot" src="/img/dex/${k}.webp" alt="" width="64" height="64" decoding="async">` : svgBot(k);
  const svgBot = k => `<svg class="bot" aria-hidden="true" viewBox="0 0 32 32">${BOT_TOP[k] || BOT_TOP.web}<rect x="6" y="9" width="20" height="17" rx="6.5" fill="#fff"/><rect x="8.6" y="12.2" width="14.8" height="10" rx="5" fill="var(--tone,#333)"/><g fill="#fff">${BOT_EYES[k] || BOT_EYES.web}</g><rect x="13.6" y="23.4" width="4.8" height="1.2" rx=".6" fill="var(--tone,#333)" opacity=".35"/></svg>`;
  const GLYPHS = { web: 'Globe', code: 'Code', feather: 'Headset', bolt: 'Bolt', spark: 'Lead', book: 'Reader', photo: 'Artist' };
  const COLORS = { '#347469': 'Pine', '#526697': 'Slate', '#855890': 'Plum', '#926731': 'Ochre', '#b55031': 'Rust', '#386f87': 'Sea', '#a54e6b': 'Rose' };
  const EVERY = { 1: 'Every hour', 3: 'Every 3 hours', 6: 'Every 6 hours', 24: 'Once a day' };
  // แม่แบบตามบทบาท · โมเดลเริ่มต้นเลือกจากชื่อโมเดลที่แพลนนี้ใช้ได้ (ไม่เจอ = Auto)
  const TEMPLATES = [
    { role: 'lead', name: 'Lead', goal: 'Split bigger requests into steps for the team and collect the results.', kind: 'apps', glyph: 'spark', color: '#b55031', every: 24, alone: [7], budget: 60, pick: /opus/i },
    { role: 'site', name: 'Site keeper', goal: 'Keep the site online and catch broken pages and links.', kind: 'url', glyph: 'web', color: '#347469', every: 1, alone: [0, 1, 5, 6, 7], pick: /sonnet/i },
    { role: 'repo', name: 'Repo keeper', goal: 'Keep main green, review pull requests and fix code.', kind: 'github', glyph: 'code', color: '#526697', every: 6, alone: [0, 2, 3, 4, 5, 7], pick: /opus/i },
    { role: 'inbox', name: 'Inbox keeper', goal: 'Watch my connected apps and draft replies to what needs me.', kind: 'apps', glyph: 'feather', color: '#855890', every: 24, alone: [7], pick: /haiku/i },
    { role: 'release', name: 'Release writer', goal: 'Turn merged changes into release notes.', kind: 'apps', glyph: 'bolt', color: '#926731', every: 24, alone: [0, 5, 7], pick: /sonnet/i },
    { role: 'research', name: 'Researcher', goal: 'Find sources and summarise what matters.', kind: 'apps', glyph: 'book', color: '#386f87', every: 24, alone: [7], budget: 20, pick: /gemini.*pro/i },
    { role: 'design', name: 'Designer', goal: 'Make images and visual assets.', kind: 'apps', glyph: 'photo', color: '#a54e6b', every: 24, alone: [7], budget: 30, pick: /image/i },
    { role: 'custom', name: 'Blank', goal: '', kind: 'apps', glyph: 'web', color: '#347469', every: 24, alone: [7] },
  ];
  const ROLE_HINT = { lead: 'Plans and hands out work', site: 'Web fixes and checks', repo: 'Code and pull requests', inbox: 'Email and short replies', release: 'Writing', research: 'Search and reading', design: 'Images', custom: 'General help' };
  const models = (me.models || []).filter(m => !m.locked && m.provider !== 'embedding');
  const modelName = id => id === 'auto' || !id ? 'Auto' : models.find(m => String(m.id) === String(id))?.name || (me.models || []).find(m => String(m.id) === String(id))?.name || 'Auto';
  const pickModel = re => re ? models.find(m => re.test(m.name) && (re.source === 'image' ? m.provider === 'image' : m.provider !== 'image'))?.id || 'auto' : 'auto';
  const hm = t => new Date(t).toLocaleTimeString(LOC, { hour: 'numeric', minute: '2-digit' });
  const when = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? hm(t) : d.toLocaleDateString(LOC, { day: 'numeric', month: 'short' }); };
  const money = n => '฿' + (n >= 10 ? Math.round(n) : Math.round((n || 0) * 100) / 100);
  const text = s => esc(s || '').replace(/\n/g, '<br>');

  let D = await api('/dex'), cur = qs().has('id') ? +qs().get('id') : -1, tab = ['Chat', 'Tasks', 'Create', 'Computer'].includes(qs().get('tab')) ? qs().get('tab') : 'Chat', pageV = '';
  let thread = { msgs: [], busy: false }, made = null, comp = null, draft = '', taskView = 0, maker = -1, query = '', timer = 0, editing = null, tpl = 1, sending = false, pe = null;
  const dexOf = id => D.dexes.find(d => d.id === id);
  const order = () => [...D.dexes].sort((a, b) => (b.role === 'lead') - (a.role === 'lead') || a.id - b.id);
  const name = id => id < 0 ? 'All Dexes' : esc(dexOf(id)?.name || 'Dex');
  const mark = id => { const d = id < 0 ? null : dexOf(id); return d ? `<span class="mark" style="--tone:${esc(d.color)}">${bot(d.glyph)}</span>` : `<span class="mark">${id < 0 ? icon('grid') : bot('web')}</span>`; };
  const youMark = () => `<span class="mark" style="--tone:var(--muted)">${esc((me.name || me.email || '?').slice(0, 1).toUpperCase())}</span>`;
  const matches = id => cur < 0 || cur === id;
  const capped = d => d && d.spent >= d.budget;
  const track = (v, c, color = 'var(--accent)') => `<div class="track"><i style="width:${c > 0 ? Math.min(100, v / c * 100) : 0}%;--tone:${color}"></i></div>`;
  const waitingFor = id => D.approvals.some(a => a.dex_id === id) || D.jobs.some(j => j.lead_id === id && (j.status === 'planned' || (j.status === 'stopped' && j.note === 'cap')));

  let sr = null;
  function shell() { // Shadow DOM: CSS ของเว็บหลักไม่ไหลเข้ามา จึงใช้ CSS ของ mockup ได้ตรงตัว
    page('<div id="dx"></div>');
    const host = document.getElementById('dx'), sync = () => { host.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'; };
    sync(); new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML = `<style>${DEX_CSS}</style><svg style="position:absolute;width:0;height:0" aria-hidden="true">${DEX_LOGO}</svg><div class="app"><button id="shade" aria-label="Close drawer" data-act="drawer"></button><aside></aside><main>
      <header class="row"><button class="phone" aria-label="Open drawer" data-act="drawer">${icon('list')}</button><b id="title" class="row"></b><nav id="tabs" aria-label="Workspace"></nav><div class="row" id="hright"></div></header>
      <div id="meter" class="row small"></div><div id="scroll"><div class="wrap" id="page"></div></div><div id="dock"></div></main><dialog aria-labelledby="modal"></dialog></div>`;
  }
  const $w = s => sr?.querySelector(s), html = (s, v) => { const el = $w(s); if (el) el.innerHTML = v; };
  const app = () => $w('.app'), dlg = () => $w('dialog');

  function sidebar() {
    const row = id => { const d = dexOf(id); return btn('pick:' + id, '', mark(id) + `<span class="grow"><b>${name(id)}</b><small>${id < 0 ? 'Combined feed' : esc(capped(d) ? "Over today's cap" : d.status)}</small>${id < 0 ? '' : `<small class="model">${esc(modelName(d.model))}</small>`}</span>` + (id >= 0 && waitingFor(id) ? '<i class="dot" aria-label="Needs you"></i>' : ''), 'wide ' + (id === cur && !pageV ? 'on' : '')); };
    html('aside', `<div class="brand row"><a class="row grow" href="/chat" aria-label="Kyber home">${logo}<b>Kyber</b></a><small>OpenDex</small></div><nav>${D.dexes.length ? row(-1) + '<h2 class="small">Your Dexes</h2>' + order().map(d => row(d.id)).join('') : ''}</nav>`
      + (D.dexes.length < D.max ? btn('new', 'plus', 'New Dex', 'wide new') : '') + btn('settings', '', `<span class="avatar">${esc((me.name || me.email || '?').slice(0, 2).toUpperCase())}</span><span class="grow">${esc(me.name || me.email.split('@')[0])}<small>Settings</small></span>` + icon('more'), 'wide account'));
  }
  function render(keep = false) {
    const sc = $w('#scroll'), y = sc?.scrollTop || 0, atEnd = !!sc && sc.scrollHeight - y - sc.clientHeight < 80; // อยู่ท้ายเธรด = ตามข้อความใหม่
    sidebar();
    if (!D.dexes.length && !pageV) pageV = 'welcome';
    const d = cur >= 0 ? dexOf(cur) : null;
    if (cur >= 0 && !d) cur = -1;
    html('#title', pageV ? logo + ' OpenDex' : mark(cur) + '<span>' + name(cur) + (d ? '<small>' + esc(modelName(d.model)) + '</small>' : '') + '</span>');
    $w('#tabs').hidden = !!pageV;
    html('#tabs', ['Chat', 'Tasks', 'Create', 'Computer'].map((t, i) => btn('tab:' + t, ['chat', 'select', 'copy', 'computer'][i], t, t === tab ? 'chosen' : '')).join(''));
    html('#hright', (d && !pageV ? btn('dexmenu', 'more', '', '', 'Dex options') : '') + btn('theme', document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', '', '', 'Toggle theme'));
    const spent = d ? d.spent : D.dexes.reduce((a, x) => a + x.spent, 0), cap = d ? d.budget : D.dexes.filter(x => x.active).reduce((a, x) => a + x.budget, 0);
    $w('#meter').hidden = !!pageV || tab !== 'Chat';
    html('#meter', track(spent, cap) + money(spent) + ' of ' + money(cap) + ' today');
    html('#page', pageV ? { welcome, new: builder, usage }[pageV]() : { Chat: chat, Tasks: tasks, Create: create, Computer: computer }[tab]());
    html('#dock', pageV || tab === 'Create' || tab === 'Computer' ? '' : composer());
    if (sc) sc.scrollTop = keep && !(atEnd && tab === 'Chat' && !pageV) ? y : tab === 'Chat' && !pageV ? sc.scrollHeight : 0;
  }

  // ---------- Chat ----------
  function composer() {
    const t = tab === 'Tasks', d = cur >= 0 ? dexOf(cur) : null;
    if (d && capped(d)) return `<div class="wrap"><div class="composer row"><small class="grow" style="padding-left:8px">${L4('หยุดจนเที่ยงคืน หรือเพิ่มเพดานวันนี้', 'Paused until midnight or until you raise the cap')}</small>${btn('edit:' + d.id, '', 'Raise cap', 'pill')}</div></div>`;
    return `<div class="wrap"><div class="card" id="mentions"></div><form class="composer row" id="compose"><input aria-label="${t ? 'Add a task' : 'Message'}" value="${esc(draft)}" maxlength="2000" placeholder="${t ? 'Add a task…' : cur < 0 ? 'Message @ a Dex' : 'Message ' + name(cur)}">${btn('send', 'up', '', 'primary round', 'Send')}</form></div>`;
  }
  const post = (who, at, body) => `<article>${who ? mark(who) : youMark()}<div><div class="by"><b>${who ? name(who) : 'You'}</b><small>${when(at)}</small></div>${body}</div></article>`;
  function approvalCard(a) {
    if (a.publish) return `<div class="card approve"><div class="row kicker mini">${mark(a.dex_id)} ${name(a.dex_id)} · ${icon('web')} Ready to publish</div><h3>${esc(a.title)}</h3><p>${esc((a.body || '').replace(/\s*Preview: \S+/, ''))}</p><div class="actions">${a.preview ? `<a class="pill row" href="${esc(a.preview)}" target="_blank" rel="noopener">${icon('open')} Open preview</a>` : ''}${btn('approve:' + a.id, 'check', 'Publish', 'primary') + btn('sendback:' + a.id, '', 'Send back with a note', 'pill') + btn('discard:' + a.id, '', 'Not now', 'small')}</div></div>`;
    const args = a.run_id ? (a.args?.project ? 'Project: ' + esc(a.args.project) : 'In the folder you chose in the desktop app') : Object.entries(a.args || {}).slice(0, 6).map(([k, v]) => `${esc(k)}: ${esc(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 160)}`).join('<br>');
    return `<div class="card approve"><div class="row kicker mini">${mark(a.dex_id)} ${name(a.dex_id)} · ${icon('lock')} Approval needed</div><h3>${esc(a.title)}</h3><p>${esc(a.body || '')}</p>${args ? `<div class="diff">${a.run_id ? icon(a.place === 'cloud' ? 'bolt' : 'computer') + ' ' : esc(a.server || '') + ' · '}${esc(a.tool || '')}<br>${args}</div>` : ''}<div class="actions">${btn('approve:' + a.id, 'check', 'Approve', 'primary') + btn('sendback:' + a.id, '', 'Send back with a note', 'pill') + btn('discard:' + a.id, '', 'Discard', 'small')}</div></div>`;
  }
  function planCard(j) {
    if (!j) return '';
    const rows = j.steps.filter(s => !s.summary).map(s => { const st = { planned: 'Queued', queued: 'Queued', working: 'Working', waiting: 'On a computer', done: 'Done', failed: 'Failed', stopped: j.note === 'cap' ? 'Needs you' : 'Stopped' }[s.status] || s.status;
      return `<div class="row item">${mark(s.dex_id)}<div class="grow">${esc(s.title)}<small>${name(s.dex_id)} · ${esc(modelName(dexOf(s.dex_id)?.model))}</small></div><div class="estimate">${s.cost ? money(s.cost) : s.est ? '~' + money(s.est) : ''}<small class="${st === 'Done' ? 'good' : st === 'Queued' ? '' : 'accent'}">${st}</small></div></div>`; }).join('');
    const foot = j.status === 'planned' ? '<div class="actions">' + btn('jstart:' + j.id, 'bolt', 'Start plan', 'primary') + btn('jplan:' + j.id, 'edit', 'Edit plan', 'pill') + btn('jstop:' + j.id, '', 'Discard', 'small') + '</div>'
      : j.status === 'stopped' && j.note === 'cap' ? `<p>${L4('งานถัดไปจะเกินเพดาน เพิ่มเพดานเพื่อให้ทีมทำต่อ', 'The team stopped at the cap. Raise it to continue.')}</p><div class="actions">${btn('jraise:' + j.id, 'bolt', 'Raise cap', 'primary') + btn('jplan:' + j.id, 'edit', 'Edit plan', 'pill') + btn('jstop:' + j.id, '', 'Stop job', 'small')}</div>`
        : j.status === 'running' ? '<div class="actions">' + btn('jstop:' + j.id, 'stop', 'Stop job', 'pill') + '</div>' : j.status === 'done' ? '<p class="good">Finished.</p>' : '<p class="small">Stopped.</p>';
    return `<section class="card plan"><div class="row kicker">${icon('spark')} ${j.lead_id ? 'Lead’s plan' : 'Team job'}</div><h3>${esc(j.title)}</h3>${rows}<footer><div class="row"><b class="grow">${j.status === 'planned' ? 'Total estimate' : 'Spent'}</b><b>${money(j.status === 'planned' ? j.est : j.spent)}</b></div><small>Stops at ${money(j.cap)} for this job</small>${foot}</footer></section>`;
  }
  function msg(m) {
    const by = m.who;
    if (!by && m.kind === 'handoff') return '';
    if (!by) return `<div class="mine">${cur < 0 ? '<small>to ' + name(m.dex_id) + '</small><br>' : ''}${text(m.body)}</div>`;
    const x = m.data || {};
    if (m.kind === 'brief') return post(by, m.at, `<div class="row kicker">${icon('sun')} Morning brief</div><div class="headline">${esc(m.body)}</div>`);
    if (m.kind === 'plan') return post(by, m.at, planCard(D.jobs.find(j => j.id === x.job_id)) || '<small>Plan · ' + esc(m.body) + '</small>');
    if (m.kind === 'handoff') { const t = D.tasks.find(t => t.id === x.item_id), st = !t ? 'Handed off' : { queued: 'Handed off', working: 'Picked up', done: 'Done', failed: 'Failed', stopped: 'Stopped' }[t.status] || t.status;
      return post(by, m.at, `<b class="accent">@${name(x.to)}</b> ${text(m.body)}<div class="row handoff">${mark(x.from)} → ${mark(x.to)}<span class="grow">${esc((t?.title || m.body).slice(0, 90))}<small style="display:block">${st === 'Done' ? '<span class="good">Done</span>' : st}</small></span></div>`); }
    if (m.kind === 'approval') { const a = D.approvals.find(a => a.id === x.item_id); return post(by, m.at, a ? approvalCard(a) : `<small>${icon('lock')} ${esc(m.body)} · decided</small>`); }
    if (m.kind === 'finding') { const c = D.items.find(i => i.id === x.item_id);
      return post(by, m.at, `${esc(m.body)}${c?.body ? `<div class="evidence">${esc(c.body)}</div>` : ''}${c && c.status === 'new' ? '<div class="actions">' + btn('work:' + c.id, 'edit', esc(c.next || 'Fix it'), 'pill') + btn('dismiss:' + c.id, '', 'Not now', 'pill') + '</div>' : c ? `<small>${esc(c.status === 'working' ? 'Working on it' : c.report || c.status)}</small>` : ''}`); }
    if (m.kind === 'note') return post(by, m.at, `<small>${text(m.body)}</small>`);
    if (m.kind === 'computer') return post(by, m.at, runCard((thread.runs || []).find(r => r.id === x.run_id), m.body));
    if (m.kind === 'report' && x.run_id) { const r = (thread.runs || []).find(r => r.id === x.run_id); return post(by, m.at, text(m.body) + (r?.final && r.final.length > m.body.length ? `<details class="full"><summary>Full report</summary>${text(r.final)}</details>` : '') + (r?.changed?.length ? `<div class="files">${r.changed.slice(0, 12).map(esc).join('<br>')}${r.changed.length > 12 ? '<br>+' + (r.changed.length - 12) + ' more' : ''}</div>` : '')); }
    return post(by, m.at, text(m.body) + (m.kind === 'report' && /^\/api\/img\//.test(x.image || '') ? `<a href="${esc(x.image)}" target="_blank" rel="noopener"><img class="shot" src="${esc(x.image)}" alt="Image made by ${esc(name(by))}" loading="lazy"></a>` : ''));
  }
  const RUN_ST = { queued: 'Waiting for your computer', running: 'Running', done: 'Done', failed: 'Failed', stopped: 'Stopped', denied: 'Discarded' };
  const runSt = r => r.status === 'queued' && r.place === 'cloud' ? 'Waiting for Kyber Cloud' : RUN_ST[r.status] || esc(r.status);
  const PLACE = { cloud: 'Kyber Cloud', desktop: 'My computer' };
  function runCard(r, task) {
    if (!r) return `<small>${icon('computer')} ${esc((task || '').slice(0, 160))}</small>`;
    const live = r.status === 'queued' || r.status === 'running';
    return `<div class="run"><div class="row kicker mini">${icon(r.place === 'cloud' ? 'bolt' : 'computer')} ${PLACE[r.place]} · <span class="${r.status === 'done' ? 'good' : live ? 'accent' : ''}">${runSt(r)}</span>${r.done_at ? ' · ' + hm(r.done_at) : ''}</div><div>${esc(r.task.slice(0, 400))}</div>${live && r.progress ? `<small class="progress" title="${esc(r.progress)}">${esc(r.progress)}</small>` : ''}${live ? '<div class="actions">' + btn('rstop:' + r.id, 'stop', 'Stop', 'pill') + '</div>' : ''}</div>`;
  }
  function chat() {
    const d = cur >= 0 ? dexOf(cur) : null, ms = thread.msgs;
    let body = ms.map(msg).join('');
    if (!ms.length) body = d ? post(d.id, Date.now(), esc(d.role === 'lead' ? L4('สั่งงานใหญ่มาได้เลย ผมจะแบ่งงานให้ทีมแล้วรวมผลกลับมา', 'Give me a bigger request and I will plan it with the team.') : d.goal)) : `<p>${L4('ข้อความจาก Dex ทุกตัวจะอยู่ที่นี่ พิมพ์ @ เพื่อส่งถึง Dex ตัวไหนก็ได้', 'Messages from every Dex show up here. Type @ to message one.')}</p>`;
    const bd = thread.busy_dex && dexOf(thread.busy_dex) ? thread.busy_dex : d?.id ?? -1;
    if (thread.busy) body += `<article>${mark(bd)}<div><div class="by"><b>${bd >= 0 ? name(bd) : 'Your team'}</b></div><small>Working…</small></div></article>`;
    return (d && capped(d) ? `<div class="card" style="margin-bottom:20px">${L4('ถึงเพดานวันนี้แล้ว งานจะเริ่มใหม่ตอนเที่ยงคืน', 'Daily cap reached. Work resumes at midnight.')}</div>` : '') + '<div class="day">Recent</div>' + body;
  }

  // ---------- Tasks ----------
  function tasks() {
    const head = '<h1>Tasks</h1><div class="actions templates">' + ['All', 'Mine', "Lead's plan"].map((t, j) => btn('view:' + j, '', t, 'chip ' + (taskView === j ? 'on' : ''))).join('') + '</div>';
    const jobs = D.jobs.filter(j => matches(j.lead_id ?? j.thread) || j.steps.some(s => matches(s.dex_id)));
    if (taskView === 2) return head + (jobs.filter(j => j.lead_id).map(planCard).join('') || `<p>${L4('ยังไม่มีแผนของ Lead สั่งงานใหญ่ในแชตของ Lead ได้เลย', 'No plan yet. Ask Lead for something bigger in its chat.')}</p>`);
    const aps = D.approvals.filter(a => matches(a.dex_id)), stuck = jobs.filter(j => j.status === 'planned' || (j.status === 'stopped' && j.note === 'cap'));
    const needs = aps.map(approvalCard).join('') + stuck.map(planCard).join('');
    const run = t => `<div class="row item"><span class="mini">${mark(t.dex_id)}</span><div class="grow">${esc(t.title)}<small>${name(t.dex_id)}${t.from_dex ? ' · from ' + name(t.from_dex) : ''}${t.job_id ? ' · team job' : ''}</small></div>${t.status === 'queued' || t.status === 'working' ? `<small>${t.status === 'working' ? 'Working' : 'Queued'}</small>` : ''}</div>`;
    const mine = t => !t.from_dex && !t.job_id;
    const ts = D.tasks.filter(t => matches(t.dex_id) && !t.summary && (taskView !== 1 || mine(t)));
    const sug = taskView === 1 ? [] : D.items.filter(i => i.status === 'new' && matches(i.dex_id));
    const done = ts.filter(t => ['done', 'failed', 'stopped'].includes(t.status));
    const empty = `<div class="empty"><svg viewBox="0 0 110 64" aria-hidden="true"><circle cx="54" cy="32" r="19" fill="var(--sun)" stroke="none"/><path fill="var(--paper)" d="M6 44Q28 19 55 40T105 35V60H6" stroke="none"/><path d="M6 44Q28 19 55 40T105 35M17 51Q34 39 51 48T91 49M75 12l4 3 5-5"/></svg>Nothing urgent right now</div>`;
    return head + `<h2>Needs you</h2>${needs || empty}`
      + (taskView === 1 ? '' : `<h2>Suggested · ${sug.length}</h2>` + (sug.map(i => `<div class="item row"><span class="mini">${mark(i.dex_id)}</span><div class="grow">${esc(i.title)}<small class="reason" title="${esc(i.body || '')}">${esc(i.body || '')}</small></div>${btn('work:' + i.id, '', 'Start', 'pill') + btn('dismiss:' + i.id, 'x', '', '', 'Dismiss')}</div>`).join('') || '<p class="small">Nothing suggested.</p>'))
      + `<h2>In progress</h2>${ts.filter(t => t.status === 'queued' || t.status === 'working').map(run).join('') || '<p class="small">Nothing running.</p>'}`
      + (done.length ? `<details><summary>Done · ${done.length}</summary>${done.map(t => run(t) + (t.report ? `<p class="small">${esc(t.report.slice(0, 280))}</p>` : '')).join('')}</details>` : '');
  }

  // ---------- Create ----------
  const THUMB = { artifact: ['#e9c9af', 'web'], note: ['#d2d6df', 'file'], site: ['#b7cbc9', 'web'] };
  const thumb = t => `<span class="thumb" style="--bg:${THUMB[t][0]};color:#252824">${icon(THUMB[t][1]).replace('<svg', '<svg class="ic"')}</span>`;
  function files() {
    const rows = (made?.items || []).filter(w => (maker < 0 || w.dex_id === maker) && (cur < 0 || maker >= 0 || !w.dex_id || w.dex_id === cur || (w.used_by || []).includes(cur)) && w.title.toLowerCase().includes(query.toLowerCase()));
    return rows.map((w, i) => btn('work-open:' + (made.items.indexOf(w)), '', thumb(w.type) + `<span>${esc(w.title)}<small>${{ artifact: 'Web page', note: 'Note', site: 'Kyber Site' }[w.type]} · ${when(w.at)}</small>${w.dex_id ? `<small class="mini">${mark(w.dex_id)} Made by ${name(w.dex_id)}</small><small>${w.used_by?.length ? 'Used by ' + w.used_by.map(name).join(', ') : ''}</small>` : ''}</span>`, 'wide')).join('')
      || `<p>${made ? L4('ยังไม่มีงาน งานที่ Dex ทำเสร็จ หน้าเว็บที่สร้างในแชตของ Dex และ Kyber Site จะขึ้นที่นี่', 'Nothing yet. Finished work, pages made in a Dex chat and your Kyber Sites show up here.') : 'Loading…'}</p>`;
  }
  function create() {
    if (!made) api('/dex/create').then(r => { made = r; if (tab === 'Create' && !pageV) html('#files', files()); }).catch(x => toast(x.message, 'bad'));
    return `<div class="row"><h1 class="grow">Create</h1><select class="pill" id="maker" aria-label="Filter by Dex"><option value="-1">All Dexes</option>${order().map(d => `<option value="${d.id}" ${maker === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></div><p>${L4('งานที่ทีม Dex ทำ ใช้ร่วมกันได้ทุกตัว', 'Shared by your team of Dexes')}</p>
      <div class="row filters"><input class="field grow" id="search" placeholder="Search" aria-label="Search" value="${esc(query)}"></div><div id="files">${files()}</div>`;
  }

  // ---------- Computer ----------
  function computer() {
    if (!comp) { comp = { loading: true }; api('/dex/computer').then(async r => { comp = r; if (window.astraDesktop?.dex) comp.here = await window.astraDesktop.dex.state().catch(() => null); if (tab === 'Computer' && !pageV) html('#page', computer()); }).catch(x => { comp = null; toast(x.message, 'bad'); }); }
    if (comp.loading) return `<h1>Computer</h1><p class="small">Checking…</p>`;
    const dk = comp.desktop, here = comp.here, team = D.dexes.filter(d => d.role !== 'lead');
    const deskLine = here ? (here.on ? `${L4('เปิดอยู่บนเครื่องนี้', 'On for this computer')} · ${esc(here.folder || '')}${here.busy ? ' · ' + L4('กำลังทำงานให้', 'working for') + ' ' + esc(here.busy.dex) : ''}` : L4('ยังไม่ได้เปิดบนเครื่องนี้', 'Off on this computer'))
      : dk?.online ? `${L4('โฟลเดอร์', 'Folder')}: ${esc(dk.folder || '')}` : dk ? `${L4('ออฟไลน์', 'Offline')} · ${L4('เห็นล่าสุด', 'last seen')} ${when(dk.seen)}` : L4('ยังไม่ได้เปิด', 'Not set up');
    const deskAct = here ? btn('desk:' + (here.on ? 0 : 1), here.on ? '' : 'computer', here.on ? 'Turn off' : 'Allow this computer', here.on ? 'pill' : 'primary')
      : `<p class="small">${L4('เปิดในแอป Kyber บนคอม: คลิกขวาที่ไอคอนถาด แล้วเลือก "ให้ OpenDex ใช้เครื่องนี้"', 'In the Kyber desktop app, right-click the tray icon and choose "Let OpenDex use this computer".')}</p><a class="pill" href="/download">Get the desktop app</a>`;
    const opt = d => { const c = d.computer, v = !c ? '' : c.place === 'desktop' ? 'desktop' : 'cloud:' + c.project_id;
      return `<option value="" ${v === '' ? 'selected' : ''}>No computer</option><option value="desktop" ${v === 'desktop' ? 'selected' : ''}>My computer</option>${(comp.projects || []).map(p => `<option value="cloud:${p.id}" ${v === 'cloud:' + p.id ? 'selected' : ''}>Kyber Cloud · ${esc(p.name)}</option>`).join('')}`; };
    const runs = (comp.runs || []).map(r => `<div class="row item">${mark(r.dex_id)}<div class="grow">${esc(r.task.slice(0, 120))}<small>${name(r.dex_id)} · ${PLACE[r.place]} · ${runSt(r)} · ${when(r.at)}</small>${r.progress ? `<small>${esc(r.progress)}</small>` : ''}${r.final && !['queued', 'running'].includes(r.status) ? `<small>${esc(r.final.slice(0, 200))}</small>` : ''}</div>${['queued', 'running'].includes(r.status) ? btn('rstop:' + r.id, 'stop', 'Stop', 'pill') : ''}</div>`).join('');
    return `<h1>Computer</h1><p>${L4('ให้ Dex ทำงานบนเครื่องจริง: แก้ไฟล์ รันคำสั่ง รันเทสต์ ทุกครั้งต้องกดอนุมัติก่อน', 'Let your Dexes work on a real machine: change files, run commands and tests. Every run waits for your approval.')}</p><br>
      <div class="card"><div class="row">${icon('computer')}<h3 class="grow">My computer</h3><small class="${here?.on || dk?.online ? 'good' : ''}">${here?.on || dk?.online ? 'Online' : ''}</small></div><p>${deskLine}</p><div class="row small">${icon('lock')} ${L4('Dex ใช้ได้เฉพาะโฟลเดอร์ที่คุณเลือกในแอป คำสั่งอันตรายยังถามบนเครื่อง', 'Dexes only work in the folder you chose in the app. Risky commands still ask on the computer.')}</div><br>${deskAct}</div><br>
      <div class="card"><div class="row">${icon('bolt')}<h3 class="grow">Kyber Cloud</h3><small>${comp.cloud ? '' : 'Not available yet'}</small></div><p>${L4('เครื่องบนคลาวด์ที่ทำงานกับโปรเจกต์ในโหมด Code แยกเครื่องต่องาน ไฟล์ที่แก้กลับเข้าโปรเจกต์เป็นเวอร์ชันใหม่', 'A fresh cloud machine per run, working on a project from Code. Changed files come back as a new project version.')}</p>${(comp.projects || []).length ? '' : `<p class="small">${L4('ยังไม่มีโปรเจกต์', 'No projects yet.')}</p>`}<a class="pill" href="/code">Open Code</a></div><br>
      <div class="card"><h3>${L4('Dex ตัวไหนใช้เครื่องไหน', 'Which Dex can use what')}</h3>${team.map(d => `<div class="machine">${mark(d.id)}<div>${esc(d.name)}<small style="display:block">${esc(modelName(d.model))}</small></div><select data-machine="${d.id}" aria-label="Computer for ${esc(d.name)}">${opt(d)}</select></div>`).join('') || `<p class="small">${L4('ยังไม่มี Dex', 'No Dexes yet.')}</p>`}</div><br>
      <div class="card"><h3>Recent runs</h3>${runs || `<p class="small">${L4('ยังไม่มีงานบนเครื่อง', 'No runs yet.')}</p>`}</div>`;
  }

  // ---------- Usage / Settings ----------
  function usage() {
    const sp = D.dexes.reduce((a, d) => a + d.spent, 0), cap = D.dexes.filter(d => d.active).reduce((a, d) => a + d.budget, 0);
    return btn('back', 'back', 'Back', 'small') + `<h1>Usage</h1><p>${L4('ค่าใช้ของ Dex หักจากลิมิตแพลน Kyber ของคุณ', 'Dex spending counts against your Kyber plan limit.')}</p><div class="card"><p>Today · All Dexes</p><div class="headline">${money(sp)} of ${money(cap)}</div>${track(sp, cap)}<br>${D.usage.plan_pct != null ? `Plan limit used ${Math.round(D.usage.plan_pct)}% this period` : ''}<br><small>This week · ${money(D.usage.week)}</small></div>
      <h2>Today by Dex</h2>${order().map(d => `<div class="row item">${mark(d.id)}<div class="grow"><div class="row"><b class="grow">${esc(d.name)}</b>${money(d.spent)} of ${money(d.budget)}</div>${track(d.spent, d.budget, d.color)}<small>Daily cap ${money(d.budget)} · resets at midnight</small></div>${btn('edit:' + d.id, 'edit', '', '', 'Change cap')}</div>`).join('')}
      <h2>How it is counted</h2>${[['Messages and tasks', 'Model calls you asked for or a teammate handed over'], ['Watching', 'Website checks use no model'], ['Team jobs', 'Each job stops at its cap and asks you']].map(([t, r]) => `<div class="row item"><div class="grow">${t}<small>${r}</small></div></div>`).join('')}`;
  }
  // แก้แผนของ Lead ก่อนเริ่ม: ลบ/เพิ่ม/สลับขั้น เปลี่ยนคนทำ ประมาณการ และเพดาน
  function planEditor() {
    const team = order().filter(d => d.role !== 'lead' && d.active);
    const who = s => team.map(d => `<option value="${d.id}" ${d.id === s.dex_id ? 'selected' : ''}>${esc(d.name)}</option>`).join('');
    sheet('Edit plan', `<form id="planf">${pe.steps.map((s, k) => `<div class="card step"><div class="row"><b class="grow">Step ${k + 1}</b>${k ? btn('pmove:' + k + ':-1', 'up', '', '', 'Move up') : ''}${k < pe.steps.length - 1 ? btn('pmove:' + k + ':1', 'down', '', '', 'Move down') : ''}${pe.steps.length > 1 ? btn('pdel:' + k, 'trash', '', '', 'Remove step') : ''}</div>
      <div class="pair"><label>Who<select name="who${k}">${who(s)}</select></label><label>Estimate (฿)<input name="est${k}" type="number" min="0" max="500" step="1" value="${Math.round(s.est || 0)}"></label></div><label>Task<textarea name="task${k}" maxlength="600" required>${esc(s.task)}</textarea></label></div>`).join('')}
      <div class="actions" style="margin-top:12px">${pe.steps.length < (D.step_max || 10) ? btn('padd', 'plus', 'Add step', 'pill') : ''}</div>
      <label>Cap for this job (฿)<input name="cap" type="number" min="1" max="100000" value="${pe.cap}" required></label><p class="small" id="pee" role="alert"></p><button class="primary">Save plan</button></form>`);
  }
  function readPlan() { const f = $w('#planf'); if (!f) return; const v = Object.fromEntries(new FormData(f)); pe.steps = pe.steps.map((s, k) => ({ dex_id: +v['who' + k] || s.dex_id, task: v['task' + k] ?? s.task, est: +v['est' + k] || 0 })); pe.cap = +v.cap || pe.cap; }
  function sheet(title, body) {
    html('dialog', `<div class="row"><h1 id="modal" class="grow">${title}</h1>${btn('close', 'x', '', '', 'Close')}</div>${body}`);
    if (!dlg().open) dlg().showModal();
  }
  function settings() {
    const row = (a, k, t, v, href) => href ? `<a class="wide row" href="${href}" style="padding:10px 11px;text-decoration:none">${icon(k)}<span class="grow">${t}<small>${v}</small></span>${icon('open')}</a>` : btn(a, k, `<span class="grow">${t}<small>${v}</small></span>` + icon('open'), 'wide');
    sheet('Settings', `<p>${esc(me.name || me.email)} · ${esc(me.plan?.name || '')}</p><div class="menu">${row('usage', 'bolt', 'Usage', 'Spending and daily caps')}${row('', 'plug', 'Connected apps', (D.connectors.length ? D.connectors.length + ' connected' : 'None yet') + ' · Manage', '/chat?connectors=1')}
      <div class="safety">Job spending caps<small>${L4('ทุกงานมีเพดาน ถึงแล้ว Dex หยุดและถามคุณ', 'Each job has a cap. Dexes stop and ask you when they reach it.')}</small></div>
      <div class="safety">Approval<small>${L4('ทุกอย่างที่ย้อนกลับไม่ได้ต้องให้คุณอนุมัติก่อน', 'Anything irreversible needs your approval.')}</small></div>
      <div class="safety">Hand-offs<small>A job can pass between Dexes at most ${D.hops} times</small></div></div>`);
  }
  function dexMenu(d) {
    sheet(esc(d.name), `<p>${esc(d.goal)}</p><p class="small">${esc(d.kind === 'url' ? d.watch : d.kind === 'github' ? 'GitHub · ' + d.watch : 'Connected apps')} · ${EVERY[d.every] || ''} · ${esc(modelName(d.model))} · ${money(d.budget)} a day</p><div class="menu">${btn('edit:' + d.id, 'edit', 'Edit', 'wide')}${btn('toggle:' + d.id, d.active ? 'stop' : 'bolt', d.active ? 'Pause' : 'Resume', 'wide')}${d.kind !== 'apps' ? btn('check:' + d.id, 'web', d.kind === 'github' ? 'Check the repo now' : 'Check the site now', 'wide') : ''}${btn('del:' + d.id, 'trash', 'Delete', 'wide')}</div>`);
  }

  // ---------- New Dex / Edit ----------
  const templatesRow = () => '<div class="actions templates">' + TEMPLATES.map((t, i) => btn('tpl:' + i, '', `<span class="mark" style="--tone:${t.color}">${bot(t.glyph)}</span>${t.name}`, 'choice ' + (!editing && tpl === i ? 'on' : ''))).join('') + '</div>';
  function welcome() {
    return `<div class="welcome">${logo}<h1>Welcome to OpenDex</h1><p>${L4('เริ่มจาก Dex หนึ่งตัว ให้เฝ้าเว็บหรือแอปของคุณตอนคุณไม่อยู่ สรุปให้ทุกเช้า และถามก่อนทำสิ่งที่ย้อนไม่ได้ เพิ่ม Lead ทีหลังเพื่อให้ทีมช่วยกันทำงานใหญ่', 'Start with one Dex. It watches your site or apps while you are away, briefs you each morning and asks before anything irreversible. Add a Lead later to plan bigger jobs with the team.')}</p><h2>Choose a starting point</h2>${templatesRow()}</div>`;
  }
  function builder() {
    const t = TEMPLATES[tpl], d = editing ? dexOf(editing) : { ...t, name: t.role === 'custom' ? '' : t.name, budget: t.budget || 40, hour: 8, model: pickModel(t.pick), alone: t.alone.map(n => D.rules[n]), watch: '' };
    const site = d.kind === 'url', opts = (o, v) => Object.entries(o).map(([k, x]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const watchSel = site ? (D.sites.some(s => s.url === d.watch) ? d.watch : 'url') : d.kind === 'github' ? 'github' : 'apps';
    return btn('back', 'back', 'Back', 'small') + `<h1>${editing ? 'Edit ' + esc(d.name) : 'New Dex'}</h1>${editing ? '' : templatesRow()}<form id="builder">
      <label>Name<input required name="name" maxlength="36" value="${esc(d.name)}"></label>
      <p class="small">Bot and colour</p><div class="actions" id="marks">${Object.entries(GLYPHS).map(([k, v]) => btn('glyph:' + k, '', `<span class="mark" style="--tone:${esc(d.color)}">${bot(k)}</span>`, 'choice', v).replace('<button', `<button aria-pressed="${k === d.glyph}"`)).join('')}<input type="hidden" name="glyph" value="${esc(d.glyph)}"><input type="hidden" name="color" value="${esc(d.color)}"></div>
      <div class="actions" style="margin-top:8px">${Object.entries(COLORS).map(([k, v]) => btn('color:' + k, '', `<span class="mark" style="--tone:${k}"></span>`, 'choice', v).replace('<button', `<button aria-pressed="${k === d.color}"`)).join('')}<span class="grow"></span><span class="mark" id="sample" style="--tone:${esc(d.color)}">${bot(d.glyph)}</span></div>
      <input type="hidden" name="role" value="${esc(d.role || 'custom')}">
      <label>Goal<input required name="goal" maxlength="300" value="${esc(d.goal)}"></label>
      ${d.role === 'lead' ? '' : `<label>Watches<select name="watchsel">${opts({ url: 'Website URL', ...Object.fromEntries(D.sites.map(s => [s.url, 'Kyber Site · ' + s.title])), github: 'GitHub repo', apps: 'Connected apps' + (D.connectors.length ? ' (' + D.connectors.join(', ').slice(0, 60) + ')' : '') }, watchSel)}</select></label>
      <div id="url" ${watchSel === 'url' ? '' : 'hidden'}><label>Website URL<input name="url" type="url" placeholder="https://" value="${esc(site ? d.watch : '')}" ${watchSel === 'url' ? 'required' : 'disabled'}></label></div>
      <div id="gh" ${watchSel === 'github' ? '' : 'hidden'}><label>Repo<input name="gh" placeholder="owner/name" value="${esc(d.kind === 'github' ? d.watch : '')}" ${watchSel === 'github' ? 'required' : 'disabled'}></label><small>${D.github ? L4('เช็กด้วย GitHub ที่เชื่อมไว้ในโหมด Code ไม่เรียกโมเดล', 'Checked with the GitHub connection from Code. No model calls.') : L4('เชื่อม GitHub ในโหมด Code ก่อน', 'Connect GitHub in Code first.') + ' <a class="accent" href="/code">Open Code</a>'}</small></div>
      <div id="focus" ${watchSel === 'apps' ? '' : 'hidden'}><label>Focus<input name="focus" maxlength="300" placeholder="${L4('เช่น repo owner/name หรือชื่อกล่องจดหมาย', 'For example a repo owner/name or an inbox label')}" value="${esc(site ? '' : d.watch || '')}"></label></div>`}
      <h2>Rules</h2><div class="pair"><div><b>Does alone</b>${D.rules.slice(0, 8).map(r => `<label><input type="checkbox" name="alone" value="${esc(r)}" ${(d.alone || []).includes(r) ? 'checked' : ''}> ${esc(r)}</label>`).join('')}</div><div><b>Asks first</b>${D.rules.slice(8).map(r => `<label><input type="checkbox" checked disabled> ${esc(r)}</label>`).join('')}<div class="row small">${icon('lock')} Anything irreversible</div></div></div>
      <label>Model<select name="model">${opts({ auto: 'Auto', ...Object.fromEntries(models.map(m => [m.id, m.name])) }, d.model)}</select></label><small>${esc(ROLE_HINT[d.role || 'custom'])} · ${L4('นับจากลิมิตแพลน Kyber ของคุณ', 'Counts against your Kyber plan limit')}</small>
      <div class="pair"><label>Daily cap (฿)<input required name="budget" type="number" min="1" max="100000" step="1" value="${d.budget}"></label><label>Check frequency<select name="every">${opts(EVERY, d.every)}</select></label><label>Morning brief<select name="hour">${opts(Object.fromEntries([...Array(24)].map((_, h) => [h, String(h).padStart(2, '0') + ':00'])), d.hour)}</select></label></div>
      <p class="small" id="dxe" role="alert"></p><button class="primary">${editing ? 'Save changes' : 'Create Dex'}</button></form>`;
  }

  // ---------- data ----------
  async function load(keep = true) {
    try { D = await api('/dex'); } catch (x) { toast(x.message, 'bad'); }
    if (tab === 'Chat' && !pageV && D.dexes.length) { const r = await api('/dex/thread/' + Math.max(0, cur)).catch(() => null); if (Array.isArray(r?.msgs)) thread = r; }
    render(keep);
    clearTimeout(timer);
    const running = thread.busy || D.tasks.some(t => t.status === 'queued' || t.status === 'working');
    const onMachine = (thread.runs || []).some(r => r.status === 'queued' || r.status === 'running') || D.jobs.some(j => j.status === 'running'); // งานบนเครื่อง/job ที่ยังไม่จบ: เช็กห่างขึ้น
    if ((running || onMachine) && document.getElementById('dx')) timer = setTimeout(() => load(true), running ? 3500 : 8000);
  }
  const show = (o = {}) => { if ('cur' in o) cur = o.cur; if ('tab' in o) tab = o.tab; pageV = o.page || ''; editing = o.editing || null; made = tab === 'Create' ? made : null; dlg()?.open && dlg().close(); app()?.classList.remove('drawer'); history.replaceState(null, '', '/dex' + (cur >= 0 ? '?id=' + cur + (tab !== 'Chat' ? '&tab=' + tab : '') : tab !== 'Chat' ? '?tab=' + tab : '')); thread = { msgs: [], busy: false }; load(false); };
  async function act(fn, ok) { try { await fn(); if (ok) toast(ok); } catch (x) { toast(x.message, 'bad'); } made = null; await load(true); }
  async function send() {
    const v = draft.trim(); if (!v || sending) return;
    let target = cur;
    if (cur < 0) { const m = v.match(/^@([^\s@]+(?:\s[^\s@]+)?)/); const d = m && order().find(d => v.toLowerCase().startsWith('@' + d.name.toLowerCase())); if (!d) return pick(); target = d.id; }
    sending = true; draft = '';
    try { await api('/dex/' + target + '/run', { method: 'POST', body: { text: v } }); } catch (x) { draft = v; toast(x.message, 'bad'); }
    sending = false; await load(false);
  }
  const pick = () => sheet(tab === 'Tasks' ? 'Who takes this task?' : 'Message a Dex', '<div class="menu">' + order().map(d => btn('to:' + d.id, '', mark(d.id) + esc(d.name) + (capped(d) ? ' · Over cap' : ''), 'wide').replace('<button', capped(d) || !d.active ? '<button disabled' : '<button')).join('') + '</div>');

  shell();
  const root = sr;
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const [a, v] = b.dataset.act.split(/:(.*)/s), i = +v;
    switch (a) {
      case 'drawer': app().classList.toggle('drawer'); return;
      case 'theme': { const dark = document.documentElement.dataset.theme !== 'dark'; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* ไม่มีที่เก็บ */ } render(true); return; }
      case 'pick': return show({ cur: i, tab: tab });
      case 'tab': return show({ tab: v });
      case 'new': tpl = D.dexes.some(d => d.role === 'lead') ? 1 : 0; return show({ page: 'new' });
      case 'tpl': tpl = i; pageV = 'new'; editing = null; render(); return;
      case 'back': return show({});
      case 'settings': app().classList.remove('drawer'); settings(); return;
      case 'usage': return show({ page: 'usage' });
      case 'close': dlg().close(); return;
      case 'dexmenu': dexMenu(dexOf(cur)); return;
      case 'edit': return show({ page: 'new', editing: i });
      case 'toggle': { const d = dexOf(i); dlg().close(); return act(() => api('/dex/' + i, { method: 'PUT', body: { active: !d.active } }), d.active ? 'Paused' : 'Resumed'); }
      case 'check': dlg().close(); return act(() => api('/dex/' + i + '/run', { method: 'POST', body: {} }), 'Checked');
      case 'del': if (!confirm(L4('ลบ Dex ตัวนี้และประวัติทั้งหมด?', 'Delete this Dex and its history?'))) return; dlg().close(); await act(() => api('/dex/' + i, { method: 'DELETE' }), 'Deleted'); return show({ cur: -1 });
      case 'view': taskView = i; render(true); return;
      case 'work': return act(() => api('/dex/item/' + i, { method: 'POST', body: { action: 'work' } }));
      case 'dismiss': return act(() => api('/dex/item/' + i, { method: 'POST', body: { action: 'dismiss' } }));
      case 'approve': case 'discard': b.disabled = true; return act(() => api('/dex/item/' + i, { method: 'POST', body: { action: a } }), a === 'approve' ? 'Approved' : 'Discarded');
      case 'jstart': case 'jraise': case 'jedit': { const j = D.jobs.find(j => j.id === i);
        if (a === 'jstart') return act(() => api('/dex/job/' + i, { method: 'POST', body: { action: 'start' } }), 'The team started');
        sheet(a === 'jraise' ? 'Raise the job cap' : 'Job cap', `<form id="capf" data-id="${i}" data-act2="${a === 'jraise' ? 'raise' : 'start'}"><label>Cap for this job (฿)<input name="cap" type="number" min="${Math.max(1, Math.ceil(j.spent || 0) + 1)}" max="100000" value="${Math.max(j.cap, Math.ceil(j.est || 0), Math.ceil((j.spent || 0) * 1.5))}" required></label><p class="small">Estimate ${money(j.est)} · spent ${money(j.spent)}</p><button class="primary">${a === 'jraise' ? 'Raise and continue' : 'Start with this cap'}</button></form>`); return; }
      case 'sendback': sheet('Send back with a note', `<form id="note" data-id="${i}"><label>${L4('ควรแก้อะไร', 'What should change?')}<textarea name="note" required maxlength="2000"></textarea></label><button class="primary">Send note</button></form>`); return;
      case 'rstop': b.disabled = true; comp = null; return act(() => api('/dex/run/' + i, { method: 'POST', body: {} }), 'Stopped');
      case 'desk': { const st = await window.astraDesktop?.dex?.setup(!!i).catch(x => { toast(x.message, 'bad'); return null; }); if (st && comp) { comp.here = st; html('#page', computer()); } return; }
      case 'jplan': { const j = D.jobs.find(j => j.id === i), team = order().filter(d => d.role !== 'lead' && d.active); if (!j) return;
        pe = { id: j.id, cap: j.cap, steps: j.steps.filter(s => !s.summary && (s.status === 'planned' || (s.status === 'stopped' && !s.report))).map(s => ({ dex_id: s.dex_id, task: s.text || s.title, est: s.est || 0 })) };
        if (!pe.steps.length) pe.steps.push({ dex_id: team[0]?.id, task: '', est: 5 });
        planEditor(); return; }
      case 'pmove': { readPlan(); const [k, dlt] = v.split(':').map(Number), n = k + dlt; if (n < 0 || n >= pe.steps.length) return; [pe.steps[k], pe.steps[n]] = [pe.steps[n], pe.steps[k]]; planEditor(); return; }
      case 'pdel': readPlan(); pe.steps.splice(i, 1); planEditor(); return;
      case 'padd': { readPlan(); const last = pe.steps.at(-1); pe.steps.push({ dex_id: last?.dex_id || order().find(d => d.role !== 'lead' && d.active)?.id, task: '', est: 5 }); planEditor(); $w('#planf')?.querySelectorAll('textarea')?.[pe.steps.length - 1]?.focus(); return; }
      case 'jstop': return act(() => api('/dex/job/' + i, { method: 'POST', body: { action: 'stop' } }), 'Stopped');
      case 'send': return tab === 'Tasks' && cur < 0 ? (draft.trim() ? pick() : null) : send();
      case 'to': { dlg().close(); const d = dexOf(i); if (!draft.trim()) { draft = '@' + d.name + ' '; render(true); $w('#compose input')?.focus(); return; } const v0 = draft.trim(); draft = ''; return act(() => api('/dex/' + i + '/run', { method: 'POST', body: { text: v0 } }), tab === 'Tasks' ? 'Task added' : ''); }
      case 'mention': { const d = dexOf(i); draft = draft.slice(0, draft.lastIndexOf('@')) + '@' + d.name + ' '; render(true); const inp = $w('#compose input'); inp?.focus(); inp?.setSelectionRange(draft.length, draft.length); return; }
      case 'work-open': { const w = made.items[i]; if (w.url) { location.href = w.url; return; } sheet(esc(w.title), `<p class="small">${w.dex_id ? 'Made by ' + name(w.dex_id) + ' · ' : ''}${when(w.at)}</p><p>${text(w.body)}</p>`); return; }
      case 'glyph': case 'color': { const f = $w('#builder').elements; f[a].value = v; b.parentElement.querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', el === b)); html('#sample', bot(f.glyph.value)); $w('#sample').style.setProperty('--tone', f.color.value); $w('#marks').querySelectorAll('.mark').forEach(m => m.style.setProperty('--tone', f.color.value)); return; }
    }
  });
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'search') { query = t.value; html('#files', files()); }
    if (t.matches('#compose input')) {
      draft = t.value; const at = draft.lastIndexOf('@'), suf = at < 0 ? null : draft.slice(at + 1).toLowerCase();
      html('#mentions', suf == null || /\s\S*\s/.test(draft.slice(at)) ? '' : order().filter(d => d.id !== cur && d.name.toLowerCase().startsWith(suf)).map(d => btn('mention:' + d.id, '', mark(d.id) + esc(d.name), 'wide')).join(''));
    }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'maker') { maker = +t.value; html('#files', files()); }
    if (t.dataset.machine) { const v = t.value, c = !v ? null : v === 'desktop' ? { place: 'desktop' } : { place: 'cloud', project_id: +v.split(':')[1] }; t.disabled = true;
      api('/dex/' + t.dataset.machine, { method: 'PUT', body: { computer: c } }).then(() => { toast('Saved'); const d = dexOf(+t.dataset.machine); if (d) d.computer = c; }).catch(x => toast(x.message, 'bad')).finally(() => { t.disabled = false; }); }
    if (t.name === 'watchsel') { const v = t.value; for (const [id, on] of [['url', v === 'url'], ['gh', v === 'github'], ['focus', v === 'apps']]) { const box = $w('#' + id); box.hidden = !on; const inp = box.querySelector('input'); inp.disabled = !on; if (id !== 'focus') inp.required = on; } }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { html('#mentions', ''); app()?.classList.remove('drawer'); } });
  root.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f));
    if (f.id === 'compose') return tab === 'Tasks' && cur < 0 ? (draft.trim() ? pick() : null) : send();
    if (f.id === 'builder') {
      const kind = v.role === 'lead' || v.watchsel === 'apps' ? 'apps' : v.watchsel === 'github' ? 'github' : 'url';
      const body = { name: v.name, goal: v.goal, role: v.role, glyph: v.glyph, color: v.color, kind, watch: kind === 'apps' ? v.focus || '' : kind === 'github' ? v.gh : v.watchsel === 'url' ? v.url : v.watchsel, alone: new FormData(f).getAll('alone'), budget: +v.budget, every: +v.every, hour: +v.hour, model: v.model };
      const sb = f.querySelector('button.primary'); sb.disabled = true;
      try { const r = await api(editing ? '/dex/' + editing : '/dex', { method: editing ? 'PUT' : 'POST', body }); toast(editing ? 'Changes saved' : 'Dex created'); return show({ cur: editing || r.id, tab: 'Chat' }); }
      catch (x) { $w('#dxe').textContent = x.message; sb.disabled = false; }
    }
    if (f.id === 'note') { dlg().close(); return act(() => api('/dex/item/' + f.dataset.id, { method: 'POST', body: { action: 'back', text: v.note } }), 'Sent back'); }
    if (f.id === 'planf') {
      readPlan(); const sb = f.querySelector('button.primary'); sb.disabled = true;
      try { await api('/dex/job/' + pe.id, { method: 'POST', body: { action: 'edit', cap: pe.cap, steps: pe.steps } }); dlg().close(); toast('Plan saved'); made = null; return load(true); }
      catch (x) { $w('#pee').textContent = x.message; sb.disabled = false; }
      return;
    }
    if (f.id === 'capf') { dlg().close(); return act(() => api('/dex/job/' + f.dataset.id, { method: 'POST', body: { action: f.dataset.act2, cap: +v.cap } }), 'The team continues'); }
  });
  load(false);
};
