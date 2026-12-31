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
  --accent: var(--ac, #c3441e); /* --ac = สีที่ผู้ใช้เลือกใน Settings (style.css) */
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
  --accent: var(--ac, #ff885d);
  --sun: #ff7543;
  --green: #79d5a7;
  --nav: rgba(23, 24, 23, 0.85);
  --depth: 0 15px 54px -20px rgba(0, 0, 0, 0.55);
}
*{box-sizing:border-box}
.preview{max-width:620px;margin:auto;padding:clamp(24px,6vw,64px) 16px;color:var(--ink);font:16px/1.5 var(--sans);overflow-wrap:anywhere}
.preview strong{color:var(--accent)}
.preview h1{font:normal clamp(34px,6vw,48px)/1.1 var(--serif);margin:16px 0 28px}
.preview .primary{width:100%;padding:14px;font-size:16px}
.preview .mark{width:44px;height:44px}
.preview small,.preview>p{color:var(--muted);font-size:14px}
[hidden]{display:none!important}
.app{height:100dvh;display:flex;background:var(--paper);color:var(--ink);font:14px/1.5 var(--sans);letter-spacing:-.014em;overflow:hidden}
button,input,textarea,select{font:inherit;color:inherit;letter-spacing:inherit;border:none;background:none;min-width:0}
button,.row{display:flex;align-items:center;gap:9px}
button{cursor:pointer;padding:8px;border-radius:9px;text-align:left;justify-content:center;line-height:1.4;transition:background .15s}
button:hover,summary:hover{background:var(--wash);color:var(--ink)}
button:disabled{opacity:.5;cursor:default}
:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
svg{width:18px;height:18px;flex:none;stroke:currentColor;fill:none;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}
.logo{width:24px;height:32px;stroke:none;shape-rendering:crispEdges}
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
.mark:has(.dface){background:none;outline:1px solid color-mix(in srgb,var(--ink) 9%,transparent);outline-offset:-1px}
.mark.gone .dface{--c:#a3a29a!important}
.run{margin-top:8px;border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.full{margin-top:6px}.full summary{cursor:pointer;color:var(--muted);font-size:13px}.full>div,.full>p{margin-top:6px}
.files{font:12px/1.5 ui-monospace,monospace;color:var(--muted);margin-top:6px;word-break:break-all}
.machine{display:grid;grid-template-columns:auto 1fr minmax(0,220px);gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}
.machine select{width:100%}.machine.many{grid-template-columns:1fr minmax(0,220px);margin-top:12px}
@media (max-width:560px){.machine,.machine.many{grid-template-columns:auto 1fr}.machine select{grid-column:1/-1}}
.mark{display:inline-grid;overflow:hidden;place-items:center;width:40px;height:40px;border-radius:12px;background:var(--tone,var(--body));color:white;flex:none}
.dot{display:inline-block;width:7px;height:7px;background:var(--sun);border-radius:50%}
.live{background:var(--green);box-shadow:0 0 0 4px color-mix(in srgb,var(--green) 11%,transparent);margin:0 5px}
#title{min-width:0;max-width:26vw}
.skel{display:block;padding:8px 0}.skel i{display:block;height:14px;margin:0 0 12px;border-radius:7px;background:var(--line);animation:skel 1.2s ease-in-out infinite alternate}.skel i:nth-child(2){width:72%}.skel i:nth-child(3){width:48%}.skel small{color:var(--muted)}@keyframes skel{to{opacity:.45}}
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
#costBody{font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
#costBody .item{width:100%;flex-wrap:wrap}
#costBody .item:last-child{border:0}
#costBody small{display:block;margin:3px 0}
#costBody .track{height:4px}
.costSum{text-align:right}
.costStats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}
.costStats b{font-size:22px}
#costBody .costEdit input{width:94px;padding:7px 9px;border:1px solid var(--line);border-radius:9px}
.costScroll{overflow-x:auto;scrollbar-width:thin;display:flex}
.costAxis{position:sticky;left:0;background:var(--surface);font-size:11px;line-height:50px;padding:0 8px 0 0;margin-top:-7px;color:var(--muted);text-align:right;flex:none}
.costScroll svg{display:block;width:100%;height:198px;flex:1;stroke:none;fill:var(--muted);font-size:11px}
.costScroll .hit{fill:transparent}
.costScroll g{cursor:pointer}
.costScroll g:hover .hit,.costScroll g:focus .hit{fill:var(--wash)}
#costTip{padding:9px 12px;background:var(--wash);border-radius:9px;margin-top:8px}
@container (max-width:640px){
  .costEdit{width:100%;justify-content:flex-end}
  .costEdit label{margin:0}
  .costStats b{font-size:18px}
  #costBody .card{padding:12px}
}
#scroll{overflow:auto;scrollbar-width:thin}
.wrap{max-width:750px;margin:auto;padding:22px 24px 42px;position:relative}
h1,h2,h3,p{margin:0}
h1,.headline{font:normal 32px/1.14 var(--serif);letter-spacing:-.035em}
h2{font-size:16px;letter-spacing:-.025em;margin:26px 0 12px}
h3{font-size:15px}
p{color:var(--body);margin:5px 0 10px}
.day{font-size:12px;color:var(--muted);display:flex;gap:15px;align-items:center;margin-bottom:20px}
.day:before,.day:after{content:"";height:1px;background:var(--line);flex:1}
article{display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;margin-bottom:24px;font-size:15px}article.card{display:block}
.by{font-size:14px;margin:2px 0 5px}
.by small{margin-left:6px}
.dfiles{font-size:13px;margin:8px 0 0}
.memline{margin:8px 0 0;font-size:13px}
.memline small{overflow-wrap:anywhere}
.checked{margin:12px 0 0;padding:12px 14px;border-radius:16px;background:var(--v-fill);display:grid;gap:10px}
.checked p{margin:0;display:flex;gap:9px;align-items:flex-start;font-size:14.5px;line-height:1.5}
.checked p>.ic{width:18px;height:18px;flex:none;margin-top:2px;color:var(--v-green)}
.checked:not([data-st=ok]) p>.ic{color:var(--v-red)}
.checkedRule{display:grid;gap:6px;padding-top:10px;border-top:1px solid var(--v-line)}
.checkedRule b{font-weight:500;overflow-wrap:anywhere}
.checkedRule .actions{margin:4px 0 0}
.dfiles button{margin-left:5px;padding:3px 8px;font-size:12px;border:1px solid currentColor;border-radius:9px}
.app .dfiles a{text-decoration:underline;text-underline-offset:3px}
.headline{font-size:26px;margin:6px 0}
.evidence,.diff{background:var(--wash);padding:10px 13px;border-radius:10px;font:12px/1.7 var(--mono);margin:10px 0;color:var(--body)}
.diff span,.good{color:var(--green)}.diff .aaMine{color:inherit}
.actions{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.card,dialog,.composer{border:1px solid var(--line);border-radius:18px;background:var(--surface);box-shadow:var(--depth);padding:20px}
.connection{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;overflow-wrap:anywhere;margin-top:12px}
.connection .row{padding:10px 0;border-top:1px solid var(--line);gap:8px}
.connection .pill{font-size:11px;padding:4px 7px;white-space:nowrap}
.connection code,.connection small{display:block}
.connection .grow{min-width:0}
.sched{overflow-wrap:anywhere}
.sdots{gap:0;margin:0 0 12px}
.sdots button,.sdots>span{display:grid;place-items:center;width:24px;height:28px;padding:0}
.sdot{width:10px;height:10px;border-radius:50%;background:var(--accent)}
.sdot.done{background:var(--green)}
.sdot.failed{background:#bd5234}
.sdot.skipped,.sdot.stopped{background:var(--muted)}
#schedform .pill{position:relative;cursor:pointer;margin:4px 0;padding:6px 10px}
#schedform .pill input{position:absolute;opacity:0;width:1px;height:1px;padding:0}
#schedform .pill:has(:checked){background:var(--wash);color:var(--accent);border-color:var(--accent)}
#schedform .pill:focus-within{outline:2px solid var(--accent)}
#schedform:not(:has([value=pick]:checked)) .pickdays{display:none}
.card+.card{margin-top:14px}
.approve{padding:16px 18px;margin-top:9px}
.kicker{color:var(--accent);font-size:12px;font-weight:600;margin-bottom:7px}
.approve h3{font-size:18px;letter-spacing:-.025em}
.mine{width:fit-content;margin:0 0 20px auto;padding:10px 16px;background:var(--wash);border-radius:18px}
#dock .wrap{padding-block:8px 20px}
.composer{border-radius:28px;padding:7px 9px;border-color:var(--line-hi)}
.composer:focus-within{border-color:var(--accent)}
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
#needs{border-radius:16px;padding:1px 8px;background:var(--accent);color:white}#needs:empty{display:none}
.inboxCard,#inspect,#notify{margin-top:16px;overflow-wrap:anywhere}
.inboxCard .wide{padding:0;text-align:left;white-space:normal}
.inboxCard button,#inspect button,#notify button{min-height:48px}
#inspect .actions{position:sticky;bottom:0;background:var(--surface);padding-top:12px}
#inspect button,.inboxCard .actions button,#notify button{flex:1;justify-content:center}
#inspect .wide{flex-basis:100%}
#notify input{width:20px;height:20px}
dialog form,dialog .menu{margin-top:16px}
label{display:block;font-size:13px;font-weight:500;margin:12px 0}
label input:not([type=checkbox]),label select,textarea,.field{display:block;background:var(--paper);width:100%;border:1px solid var(--line-hi);border-radius:10px;padding:10px;margin:5px 0;font-size:14px}
input[type=checkbox]{accent-color:var(--accent)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.choice{border:1px solid var(--line);padding:7px;border-radius:14px}
.choice[aria-pressed=true]{border-color:var(--accent);background:var(--wash)}
.look{display:flex;gap:20px;align-items:flex-start;margin:8px 0 4px}
.look>.mark{width:100px;height:100px;border-radius:26px}
.look>div{flex:1;min-width:0;max-width:560px}
.faces{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:6px}
.faces button{padding:5px;border-radius:16px;border:1.5px solid transparent;min-width:0}
.faces .mark{width:100%;height:auto;aspect-ratio:1}
.faces button:hover{background:var(--wash)}
.faces button[aria-pressed=true]{border-color:var(--accent)}
.tones{display:grid;grid-template-columns:repeat(8,44px);justify-content:start;column-gap:2px;margin:10px 0 0 -4px}
.tones button{width:44px;height:44px;padding:0;justify-content:center;border-radius:50%}
.tones i{width:26px;height:26px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px #0000001a}
.tones button[aria-pressed=true] i{outline:2px solid var(--ink);outline-offset:3px}
@media(max-width:680px){.look{flex-direction:column;align-items:stretch;gap:14px}.look>.mark{align-self:center}.tones{justify-content:space-between;column-gap:0;margin-left:0}.faces{grid-template-columns:repeat(6,minmax(0,1fr))}}
@media(max-width:390px){.tones{grid-template-columns:repeat(8,minmax(0,1fr))}.tones button{width:100%}}
.now{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;min-height:20px}
.now .dstrip{display:block;flex:none;width:120px;height:20px}
@media(max-width:560px){.now .dstrip{width:80px}}
.templates{margin:18px 0}
.welcome{max-width:480px;margin:8vh auto}
.welcome .card{margin:22px 0}
.welcome .primary{width:100%;padding:12px;font-size:15px}
.intro{height:100dvh;overflow:auto;background:var(--paper);color:var(--ink);font:16px/1.5 var(--sans);text-align:center;padding:clamp(24px,5vh,64px) 18px}
.intro h1{font-size:clamp(36px,5vw,54px);margin:14px 0}
.intro .actions{justify-content:center;gap:12px 22px;margin:22px auto 30px;font-size:14px}
.intro a{color:inherit;text-underline-offset:4px}
.intro a.primary{color:var(--paper);padding:12px 20px;text-decoration:none;font-size:15px}
.clips{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px 16px;max-width:830px;margin:auto}
.clips figure{margin:0;font-size:14px;font-weight:500}
.clips video{display:block;width:100%;aspect-ratio:9/16;border:1px solid var(--line);border-radius:16px;margin-bottom:10px;background:var(--surface)}
@media(max-width:680px){.clips{grid-template-columns:1fr;max-width:300px}.intro .actions{flex-direction:column}}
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
article{gap:9px;grid-template-columns:32px minmax(0,1fr)}
.mark{width:32px;height:32px}
article .approve{margin-left:-41px;padding:14px}
.item{gap:9px}
.filters .pill{padding:5px}
dialog{margin:auto auto 0;width:100%;border-radius:22px 22px 0 0;padding-bottom:26px}
#preview{max-width:94px}
input:not([type=checkbox]),textarea{font-size:16px!important}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}.skel i{animation:none}}
#title small,aside small.model{display:block;font-size:11px;line-height:1.4}
aside nav .wide{padding-block:7px}
.mini .mark,.handoff .mark,#mentions .mark{width:20px;height:20px;border-radius:6px;vertical-align:middle}
.mini svg:not(.dface),.handoff svg:not(.dface),#mentions svg:not(.dface){width:14px;height:14px}
.handoff{padding:10px 12px;background:var(--wash);border-radius:12px;margin-top:9px;font-size:13px;gap:6px}
.plan{margin-top:12px;font-size:14px}
.plan .item{gap:10px;padding:12px 0}
.plan .estimate{text-align:right;font-variant-numeric:tabular-nums;flex:none}
.plan .estimate small{margin-top:2px}
.plan .item:has(.estimate .accent){position:relative}
.plan .item:has(.estimate .accent)::before{content:"";position:absolute;left:-12px;top:12px;bottom:12px;width:2px;border-radius:2px;background:var(--accent)}
.plan h3{font:normal 22px/1.3 var(--serif);letter-spacing:-.03em}
#files button>span:last-child,.pair>*{min-width:0}
#files button>span:last-child{flex:1}
#files .mini .mark{margin-right:3px}
.item .mini{flex:none}
.plan footer,.plan .actions{margin-top:14px}
#mentions{position:absolute;bottom:100%;left:16px;width:min(300px,90%);max-height:36dvh;overflow:auto;padding:6px;z-index:3}
#mentions:empty{display:none}
.keyBox{margin:10px 0;flex-wrap:nowrap}
.keyBox input{min-width:0;width:0}
#keyFix{margin-bottom:8px;max-height:48dvh;overflow:auto}
#compose.keyWarning{outline:2px solid #c43a36}
#files .mini{margin:5px 0 2px}
#maker{max-width:100%}
.safety{padding:12px;border-top:1px solid var(--line);font-size:13px}
.safety small{display:block}
@media(max-width:960px){
 #title{max-width:46vw;gap:6px}
 #title small{font-size:10px}
 article .plan{margin-left:-41px;padding:14px}
 .pair{grid-template-columns:repeat(2,minmax(0,1fr))}
}
:host{display:block}
.app a{color:inherit;text-decoration:none}
.thumb svg.ic{width:30px;height:30px;stroke:currentColor;fill:none;opacity:.7}
a.pill{display:inline-flex;text-decoration:none}
.mine small{display:block}
.mark>svg:not(.dface){color:#fff}
#hright{gap:2px}
.filters .field{margin:0}
.step{padding:12px 14px;margin-top:10px;box-shadow:none}
.step textarea{min-height:64px;resize:vertical}
.step label{margin:8px 0}
.shot{display:block;width:min(100%,360px);height:auto;border-radius:12px;margin-top:10px;border:1px solid var(--line)}
.run .progress{display:block;margin-top:6px;font:12px/1.5 var(--mono);color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* Studio */
.seg{display:flex;gap:4px;overflow-x:auto;border-bottom:1px solid var(--line);margin:18px 0 6px;scrollbar-width:none}
.seg button{flex:none;border-radius:9px 9px 0 0;padding:9px 12px;font-weight:500;color:var(--muted);border-bottom:2px solid transparent}
.seg .chosen{color:var(--ink);border-bottom-color:var(--accent);background:none}
#studioConnections{overflow-wrap:anywhere}
#studioConnections .connIcon{display:grid;place-items:center;border-radius:10px;width:32px;height:32px;color:white}
#studioConnections summary{cursor:pointer;margin-top:10px;font-size:13px;color:var(--muted)}
#studioConnections [role=switch]{appearance:none;width:38px;height:22px;cursor:pointer;border-radius:20px;background:var(--line-hi);padding:3px}
#studioConnections [role=switch]:before{content:"";display:block;width:16px;height:16px;background:white;border-radius:50%}
#studioConnections [role=switch]:checked{background:var(--green)}
#studioConnections [role=switch]:checked:before{transform:translateX(16px)}
.connTool{flex-wrap:wrap;margin-top:10px;font-size:13px}
.connTool .grow{min-width:120px}
.connTool small{display:inline-block;background:var(--wash);padding:2px 6px;border-radius:6px}
.connPerm{display:flex;gap:2px;padding:3px;border:1px solid var(--line);border-radius:12px}
.connPerm button{font-size:12px;padding:7px;border-radius:9px}
.connPerm [aria-pressed=true]{background:var(--ink);color:var(--paper)}
.studio .pair:has(>:nth-child(3)){grid-template-columns:repeat(3,minmax(0,1fr))}
.tick{display:flex;gap:10px;align-items:flex-start;margin:8px 0;font-weight:500;cursor:pointer}
.tick input{margin-top:3px;flex:none}
.tick small{display:block;font-weight:400}
.ticks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}
.item .tick{margin:0;flex:1;min-width:0}
.toolSet{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 18px;margin:0 0 12px;padding:4px 14px 8px;border:1px solid var(--line);border-radius:14px;min-width:0}
.toolSet legend{padding:0 6px;margin-left:-6px;font-size:13px;font-weight:600;color:var(--muted)}
.toolSet label.tick{margin:0;padding:10px 0;min-height:44px;align-items:flex-start}
/* ขั้นตอนที่ Dex ทำ (หน้างาน) */
.did{list-style:none;margin:0;padding:0}
.did:empty{display:none}
.did>li{border-top:1px solid var(--line);font-size:14px;padding:2px 0}
.did>li:first-child{border-top:0}
.did details{margin:0}
.did summary,.stepHead{display:flex;align-items:flex-start;gap:10px;min-height:44px;padding:11px 0;color:var(--ink);font-size:14px;font-weight:400;line-height:1.5;list-style:none}
.did summary{cursor:pointer;border-radius:9px}
.did summary::-webkit-details-marker{display:none}
.did summary>small,.stepHead>small{line-height:21px;white-space:nowrap}
.did summary>span,.stepHead>span{flex:1;min-width:0}
.did span small{display:block}
.did svg{margin-top:1px;color:var(--muted)}
.did summary>svg:last-child{width:14px;height:14px;margin:4px 0 0 -4px;transition:transform .15s}
.did [open]>summary>svg:last-child{transform:rotate(90deg)}
.did [data-st=bad] svg:first-child{color:var(--accent)}
.did q{quotes:none;color:var(--body)}
.did q:before,.did q:after{content:""}
.did small{font-variant-numeric:tabular-nums}
.did details>div{padding:0 0 10px 28px}
.did .shots{display:flex;gap:8px;padding:0 0 12px 28px}
.did .shots a{display:block;height:132px;border:1px solid var(--line);border-radius:10px;overflow:hidden}
.did .shots img{display:block;height:100%;width:auto;max-width:100%;object-fit:cover;object-position:top}
.did pre.code{height:auto;max-height:260px;margin:0 0 6px}
.did .pulse{width:8px;height:8px;margin:7px 5px;flex:none;border-radius:50%;background:var(--accent)}
/* โลโก้เว็บ: สำเนาจากหัวข้อ "โลโก้ของเว็บที่ค้นเจอ" ใน style.css แก้สองที่พร้อมกัน (เทสต์เช็ก) */
.s-lg { position: relative; flex: none; display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 5px; overflow: hidden; vertical-align: 1px; background: var(--v-fill2, var(--steel)); color: var(--v-quiet, var(--ash)); font: 600 10.5px/1 var(--v-sans, var(--font)); font-style: normal; }
.s-lg::before { content: attr(data-l); } .s-lg::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px var(--v-line, var(--hair)); } .s-lg img { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; border-radius: 0; object-fit: contain; opacity: 0; transition: opacity .2s ease-out; }
.s-lg[data-ok] { background: #fff; color: transparent; } .s-lg[data-ok] img { opacity: 1; }
.s-h { margin-right: 9px; white-space: nowrap; } .s-h .s-lg { margin-right: 5px; } .s-st { flex: none; display: inline-flex; gap: 4px; }
.s-list { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr)); gap: 0 16px; margin: 6px 0 0 -8px; padding: 0; } .s-list > li { min-width: 0; margin: 0; } .s-list a { display: flex; align-items: flex-start; gap: 11px; min-height: 44px; padding: 6px 8px; border-radius: 14px; color: var(--v-ink, var(--porcelain)); text-decoration: none; } .s-list a > span { min-width: 0; display: grid; }
.s-list .s-lg { width: 24px; height: 24px; margin-top: 1px; border-radius: 7px; font-size: 12.5px; } .s-list b { font: 500 15px/1.5 var(--v-sans, var(--font)); } .s-list small { font: 400 13.5px/1.5 var(--v-sans, var(--font)); color: var(--v-muted, var(--ash)); } .s-list :is(b, small) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .s-list em { margin-right: 6px; font-style: normal; font-variant-numeric: tabular-nums; }
:is(.msg .b, .prose) a.s-c { display: inline-flex; align-items: center; margin: 0 1px; padding: 0 6px 0 3px; border-radius: 7px; background: var(--v-fill, rgba(var(--ov), .07)); color: var(--v-quiet, var(--ash)); font: 500 13px/21px var(--v-sans, var(--font)); font-variant-numeric: tabular-nums; text-decoration: none; white-space: nowrap; vertical-align: 1px; } .s-c > i:not(.s-lg) { font-size: 0; } .s-c .s-lg { width: 15px; height: 15px; border-radius: 4.5px; font-size: 9.5px; } :is(.msg .b, .prose) a > .s-lg { margin-right: 5px; } :is(.msg .b, .prose) a.s-c > .s-lg { margin: 0 4px 0 0; }
:is(.msg .b, .prose) a.s-c:focus-visible { outline: 2px solid var(--v-focus, currentColor); outline-offset: 1px; } @media (hover: hover) { :is(.msg .b, .prose) a.s-c:hover { background: var(--v-fill2, rgba(var(--ov), .12)); color: var(--v-ink, var(--porcelain)); } }
.s-list a:focus-visible { outline: 2px solid var(--v-focus, currentColor); outline-offset: -2px; } @media (hover: hover) { .s-list a:hover { background: var(--v-fill, rgba(var(--ov), .06)); } } @media (prefers-reduced-motion: no-preference) { .wk-live .s-h { animation: s-in .34s cubic-bezier(.2, .8, .2, 1) both; } } @keyframes s-in { from { opacity: 0; transform: translateY(4px); filter: blur(3px); } }
.did summary>.s-lg,.stepHead>.s-lg{margin-top:2px}.did .s-h{line-height:1.75}
.lanes .did>li{font-size:13px}
.studio-inline{gap:8px;margin:10px 0}
.studio-inline input,.studio-inline select{border:1px solid var(--line-hi);border-radius:10px;padding:9px 10px;background:var(--paper)}
.studio-inline input{flex:1}
.sticky{position:sticky;bottom:0;background:var(--paper);padding:12px 0;border-top:1px solid var(--line);margin-top:20px}
.once{border-color:var(--accent);margin:14px 0}
.once input{font:12px var(--mono)}
pre.code{white-space:pre-wrap;word-break:break-word;background:var(--wash);border-radius:10px;padding:12px 14px;font:12px/1.6 var(--mono);max-height:420px;overflow:auto;color:var(--body)}
details.card{margin-top:18px}
details.card summary{cursor:pointer;font-size:14px;color:var(--ink)}
dialog:has(#pv){width:min(1380px,96vw);height:94dvh;max-height:94dvh}
dialog[open]:has(#pv),#pv{display:flex;flex-direction:column;gap:12px}
#pv{flex:1;min-height:0}
#pv select{max-width:220px;font-weight:600}
#pv [aria-pressed=true]{color:var(--accent);border-color:currentColor;background:var(--wash)}
#pv [role=status]{overflow-wrap:anywhere;max-height:4.5em;overflow:auto}
.pvStage,.pvDiff{border:1px solid var(--line);border-radius:14px;background:var(--wash);overflow:auto;min-height:160px}
.pvStage iframe{display:block;width:100%;height:100%;border:none;background:white;margin:auto}
.pvStage.narrow iframe{max-width:390px}
.spendHead{flex-wrap:wrap}.spendHead h1{min-width:10ch;overflow-wrap:normal}
.pvEdit{display:flex;align-items:center;gap:12px}
.pvEdit label{flex:1}
.pvDiff{font:13px/1.6 ui-monospace,monospace;background:white;color:#272c2a;white-space:pre-wrap;overflow-wrap:anywhere}
.pvDiff div{padding:0 12px 0 38px;min-height:1.6em}
.pvDiff b{display:inline-block;margin-left:-28px;width:28px;text-align:center}
.pvDiff .plus{background:#e1f6ec;color:#195b43}
.pvDiff .minus{background:#ffece8;color:#8a3028}
.pvDiff summary{padding:6px 14px;color:#52605b;background:#f4f6f5}
@media(max-width:680px){dialog:has(#pv){width:100vw;height:100dvh;max-width:100vw;max-height:100dvh;margin:0;border:0;border-radius:0;padding:12px 12px max(12px,env(safe-area-inset-bottom))}#pv .pill{padding:6px 9px}#pv [role=status]{flex-basis:100%}#pv select{max-width:140px}.pvStage:not(.narrow) iframe{min-width:1024px}}
.runActions{margin-top:9px}
.runActions .pill{padding:6px 11px}
dialog:has(#room){width:min(1120px,96vw)}
#room,.review,.replay,.runTitle{overflow-wrap:anywhere}
.rail{display:flex;margin:20px 0 16px;gap:4px;padding:0;list-style:none}
.rail li{flex:1;border-top:3px solid var(--line);padding-top:6px;text-align:center;font-size:12px;color:var(--muted)}
.rail .past{border-color:var(--green)}
.rail [aria-current]{border-color:currentColor;color:var(--accent);font-weight:600}
.rail .complete{color:var(--green)}
.lanes{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px;margin-top:12px}
.lane{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:14px;padding:14px;min-width:0}
.lane .meta{font-variant-numeric:tabular-nums;justify-content:space-between}
.lane pre.code{margin:0;height:116px;overscroll-behavior:contain}
.lanes pre.code{height:166px}
.lane pre:empty,.lanes:empty{display:none}
.result:not(:empty){margin:0 0 16px;padding:12px 14px;background:var(--wash);border-radius:12px}
.result .runActions{margin:0}
.result{flex-wrap:wrap}.result>b{flex:1 0 max-content;max-width:100%}
.result .why{flex-basis:100%;margin:0}
.away{margin:8px 0 0}
.overview>.row{margin-top:8px;align-items:baseline}
.overview .away{margin:0 0 14px}
.result button{background:var(--surface)}
.review,.replay{margin-top:16px}
.review h2{margin:14px 0 4px}
.review ul{padding-left:18px;margin:4px 0}
.review .rule{border-top:1px solid var(--line);padding:12px 0}
.rule small{display:block;margin:4px 0 8px}
.replay .actions{margin-top:10px}
@media(max-width:900px){.lanes{grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.lanes{grid-template-columns:1fr}dialog:has(#room){width:100%;padding:16px}.rail li{font-size:11px}}
@media(prefers-reduced-motion:no-preference){.lane pre span{animation:arrive .45s ease-out}.did .pulse{animation:skel .8s ease-in-out infinite alternate}}
@keyframes arrive{from{color:var(--accent);opacity:.45}}
hr{border:none;border-top:1px solid var(--line);margin:18px 0}
@media(max-width:640px){.studio .pair:has(>:nth-child(3)),.ticks,.toolSet{grid-template-columns:1fr}}
/* งานเขียน: ช่องพิมพ์ แถบคำสั่ง ข้อความยาว และหน้าอ่าน */
#compose{align-items:flex-end}
.composer textarea{flex:1;width:auto;margin:0;padding:8px 6px;border:0;background:none;resize:none;font-size:15px;line-height:1.5;max-height:38dvh;overflow:auto;scrollbar-width:thin}
.composer textarea:focus{outline:none}
.composer textarea::placeholder{color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#strip,#doc{display:flex;flex-wrap:wrap;align-items:center;gap:7px}
#strip:empty,#doc:empty{display:none}
#strip{margin-bottom:9px}
#strip select{cursor:pointer;padding:7px 10px;background:var(--paper)}
#doc{margin:0 8px 8px}
.docChip{display:flex;align-items:center;gap:8px;min-width:0;max-width:100%;padding:5px 5px 5px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface);font-size:13px;line-height:1.4}
.docChip small{display:block}
.docChip .docName{display:block;max-width:100%;min-height:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.docChip .docName:hover{text-decoration:underline;text-underline-offset:3px}
.docChip img{width:36px;height:36px;object-fit:cover;border-radius:7px}
.minePics{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.minePics img{display:block;height:84px;max-width:180px;object-fit:cover;border-radius:10px}
#doc .over{color:var(--accent);font-weight:600}
.work{display:block;width:100%;margin-top:4px;padding:16px 18px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}
.work:hover{background:var(--surface);border-color:var(--muted)}
.work b,.chapters b{display:block;font:500 20px/1.4 "Newsreader","Noto Serif Thai",serif;letter-spacing:-.012em}
.workLead{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden;margin-top:6px;color:var(--body);font:16px/1.75 "Newsreader","Noto Serif Thai",serif;letter-spacing:0}
.workFoot{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;justify-content:space-between;margin-top:12px}
.workFoot .accent{display:inline-flex;align-items:center;gap:3px;font-size:13px;font-weight:500}
.workFoot svg{width:15px;height:15px}
.liveHead{position:sticky;top:0;z-index:1;padding:4px 0;background:var(--paper)}
#liveBar .track{max-width:260px;margin:6px 0 8px}
.prose{line-height:1.7;letter-spacing:0;overflow-wrap:anywhere}
.prose p{margin:0 0 .85em;color:inherit}
.prose>:last-child{margin-bottom:0}
.prose .h{font-weight:600;line-height:1.45;margin:1.3em 0 .45em}
.prose>.h:first-child{margin-top:0}
.prose .h1,.prose .h2{font:500 1.35em/1.4 "Newsreader","Noto Serif Thai",serif}
.prose .h2{font-size:1.2em}
.prose ul,.prose ol{margin:0 0 .85em;padding-left:1.4em}
.prose li{margin:.25em 0}
.prose li.sub{margin-left:1.2em}
.prose blockquote{margin:0 0 .85em;padding-left:14px;border-left:1px solid var(--line-hi);color:var(--body)}
.prose a{color:var(--accent);text-decoration:underline;text-underline-offset:3px}
.prose code{font:.88em/1.5 var(--mono);background:var(--wash);padding:1px 5px;border-radius:5px}
.prose .code{margin:0 0 .85em;border:1px solid var(--line);border-radius:12px;background:var(--wash);overflow:hidden}
.prose .code-h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 6px 2px 12px;font-size:12px;color:var(--muted);border-bottom:1px solid var(--line)}
.prose .code-h button:not(.cp-code),.prose .img-dl{display:none}
.prose .code-h svg{width:14px;height:14px}
.prose pre{margin:0;padding:10px 12px;overflow:auto;scrollbar-width:thin;font:12px/1.6 var(--mono)}
.prose pre code{padding:0;background:none;font:inherit}
.prose .tw{margin:0 0 .85em;overflow-x:auto;scrollbar-width:thin}
.prose table{border-collapse:collapse;font-size:.93em}
.prose th,.prose td{padding:7px 14px 7px 0;border-bottom:1px solid var(--line);text-align:left;vertical-align:top;overflow-wrap:normal}
.prose figure{margin:0 0 .85em}
.prose img{display:block;max-width:100%;height:auto;border-radius:12px}
.prose .callout{margin:0 0 .85em;padding:12px 14px;border-radius:12px;background:var(--wash)}
.prose .callout svg{width:15px;height:15px;vertical-align:-2px;margin-right:6px}
dialog:has(#read){width:min(820px,96vw);height:94dvh;max-height:94dvh}
dialog[open]:has(#read),#read{display:flex;flex-direction:column}
#read{flex:1;min-height:0;gap:10px}
dialog:has(#read) h1{font:500 23px/1.4 "Newsreader","Noto Serif Thai",serif;letter-spacing:-.015em}
.readBar{min-height:40px;font-variant-numeric:tabular-nums}
.readText{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:0 4px;border-block:1px solid var(--line);scrollbar-width:thin}
.readText:focus-visible{outline-offset:-2px}
.readText>.prose{max-width:66ch;margin:0 auto;padding:26px 0 34px;font:18px/1.85 "Newsreader","Noto Serif Thai",serif}
.readText .prose p{margin-bottom:1em}
.readNext{justify-content:center;padding-bottom:36px}
textarea.readEdit{min-height:0;margin:8px 0 0;padding:18px 20px;resize:none;font:17px/1.8 "Newsreader","Noto Serif Thai",serif}
.chapters .wide{align-items:flex-start;padding:13px 6px;border-bottom:1px solid var(--line);border-radius:0;font-weight:400}
.chapters b{font-size:17px}
.chapters small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;margin-top:2px;line-height:1.6}
#notesform textarea{line-height:1.65;resize:vertical}
#notesform .actions,.storyFoot{margin-top:14px}
.chapters button:last-child{border-bottom:0}
.composer textarea:first-child{padding-left:12px}
.tplHead{margin:16px 0 8px}
@media(max-width:960px){
.composer textarea{padding:10px 4px}
.composer textarea:first-child{padding-left:12px}
#strip{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-inline:-12px;padding:2px 12px}
#strip>*{flex:none}
}
@media(max-width:680px){
dialog:has(#read){width:100vw;height:100dvh;max-width:100vw;max-height:100dvh;margin:0;border:0;border-radius:0;padding:10px 16px max(10px,env(safe-area-inset-bottom))}
.readText>.prose{font-size:17px;padding-top:18px}
.readFoot{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-inline:-16px;padding-inline:16px}
.readFoot>.pill,.readFoot>.primary{flex:none}
}
/* บัญชี AI ของลูกค้าเอง (dexaccts.js): จุดไฟหนึ่งจุดคือ 1% ที่ยังเหลือ */
.aaTop{display:flex;flex-wrap:wrap;gap:14px 24px;align-items:flex-start;justify-content:space-between}
.aaTop>div:first-child{flex:1 1 320px}
.aaTop h1{margin:0}
.aaIntro{max-width:64ch;margin:8px 0 0}
.aaNote{margin:18px 0 0}
.aaNote h3,.aaNote p{margin:0}
.aaNote p{margin-top:4px}
.aaNote .actions{margin-top:14px}
.aaFrom{margin:14px 0 0}
.aaChips{margin:20px 0 0}
.aaChips b{font-weight:500;font-variant-numeric:tabular-nums}
.aaBy{margin:26px 0 0}
.aaBy small{margin-left:4px;font-weight:400}
.aaList{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,318px),1fr));gap:14px;margin:18px 0 0;padding:0;list-style:none}
.aaBy+.aaList{margin-top:12px}
.aaIt{display:flex;flex-direction:column;min-width:0;margin:0!important}
.aaHead{display:flex;align-items:flex-start}
.aaHead>div{flex:1;min-width:0}
.aaHead h3{margin:0;font-size:17px;line-height:1.4}
.aaHead p{margin:0;overflow-wrap:anywhere;line-height:1.5}
.aaHead button{flex:none;justify-content:center;width:44px;height:44px;margin-top:-9px;padding:0;color:var(--muted)}
.aaHead button:last-child{margin-right:-11px}
.aaHead .busy svg{animation:aaspin 1.1s linear infinite}
@keyframes aaspin{to{transform:rotate(1turn)}}
.aaSt{display:flex;align-items:flex-start;gap:8px;margin:8px 0 0;font-size:14px;line-height:1.5;font-weight:500}
.aaSt>span>span{white-space:nowrap}
.aaSq{flex:none;width:8px;height:8px;margin-top:6.5px;background:var(--green)}
[data-st=out] .aaSq,[data-st=missing] .aaSq,[data-st=ask] .aaSq{background:none;box-shadow:inset 0 0 0 1.5px var(--muted)}
.aaIt[data-st=full]>.aaSt{color:var(--v-red,#ae2318)}
[data-st=full] .aaSq{background:currentColor}
.aaRun{flex:none;display:inline-grid;grid-template:repeat(2,4px)/repeat(2,4px);gap:2px;margin:6px 0 0;vertical-align:1px}
.aaRun u{background:var(--v-dot,var(--sun));opacity:.24;animation:aarun 1.2s linear infinite}
.aaRun u:nth-child(2){animation-delay:.3s}.aaRun u:nth-child(4){animation-delay:.6s}.aaRun u:nth-child(3){animation-delay:.9s}
@keyframes aarun{0%,60%,to{opacity:.24}20%{opacity:1}}
.aaLim{display:flex;gap:18px;align-items:flex-start;margin:16px 0 0}
.aaLim ul{flex:1;align-self:center;min-width:0;display:grid;gap:12px;margin:0;padding:0;list-style:none}
.aaLim li{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 10px;font-size:14px;line-height:1.5}
.aaLim li b{flex:1 1 auto;min-width:0;font-weight:600;overflow-wrap:anywhere}
.aaLim li em{flex:none;font-style:normal;font-variant-numeric:tabular-nums}
.aaLim li em:is([data-lv=low],[data-lv=none]){font-weight:600}
.aaLim li div{flex:0 0 100%;margin:4px 0 2px}
.aaLim li small{flex:0 0 100%;font-variant-numeric:tabular-nums}
.aaWhen{display:flex;flex-wrap:wrap;margin-left:-13px;clip-path:inset(0 0 0 13px)}
.aaWhen>span{position:relative;box-sizing:border-box;max-width:100%;padding-left:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:host(.v1) .v-it .aaWhen{display:flex}
.aaWhen>span:before{content:"·";position:absolute;left:4px}
.aaDial{position:relative;flex:none;width:112px;height:112px}
.aaDial svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-89.4deg);stroke-width:3.4}
.aaBar{display:block;width:100%;height:auto;stroke-width:4}
:is(.aaDial svg,.aaBar)>*{fill:none;stroke:var(--v-dot-off,var(--line-hi));stroke-linecap:butt}
:is(.aaDial svg,.aaBar)>.on{stroke:var(--v-dot,var(--sun))}
:is([data-lv=low],[data-lv=none])>:is(svg,.aaBar)>.on{stroke:var(--v-red,#ae2318)}
.aaDial p{position:absolute;inset:0;display:grid;place-content:center;margin:0;text-align:center;font-size:13px;line-height:1.35}
.aaDial b{display:block;color:var(--ink);font-size:27px;font-weight:600;line-height:1.15;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.aaDial b i{font-size:15px;font-style:normal;font-weight:500;letter-spacing:0}
.aaNone{margin:14px 0 0;font-size:14px;line-height:1.55}
.aaIt>.actions{margin:14px 0 0}
.aaIt>p.small{margin:10px 0 0}
.aaFoot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px;margin-top:auto;padding-top:14px}
.aaDex{display:flex;align-items:center;min-width:0;max-width:100%;font-size:13px;line-height:1.4;color:var(--body)}
.aaDex .mark{width:22px;height:22px;border-radius:7px;margin-right:-5px;box-shadow:0 0 0 2px var(--surface)}
.aaDex>span:last-child{min-width:0;margin-left:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aaHow{margin-top:26px}
.aaHow summary{cursor:pointer;min-height:44px;align-content:center;font-weight:600}
.aaHow ul,.aaTerms{margin:0;padding-left:18px}
.aaHow ul{max-width:70ch}
.aaHow li,.aaTerms li{margin:0 0 7px;line-height:1.6}
.aaProgs{margin:10px 0 0;padding:0;list-style:none}
.aaProgs li+li{border-top:1px solid var(--line)}
.aaProgs button{min-height:56px;text-align:left}
.aaProgs button>small{flex:none;text-align:right}
.aaProgs button>svg{color:var(--muted)}
.aaProgs b,.aaProgs .grow small{display:block}
.aaProgs button:disabled{cursor:default}
#accts>.aaProgs{max-width:640px}
.aaCmd{margin:12px 0;padding:12px 14px;border-radius:14px;background:var(--wash);font:13px/1.6 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;user-select:all}
.aaWait{display:flex;align-items:flex-start;gap:9px}
:is(#accts,#brain,.aaSheet) :is(.aaErr,.aaRisk),.aaLim li em:is([data-lv=low],[data-lv=none]){color:var(--v-red,#ae2318)}
.aaErr:empty{display:none}#brain p.accent{color:var(--accent)}
.aaSheet p{margin:10px 0}
.aaSheet form>.primary,.aaSheet form>.pill{width:100%;justify-content:center;margin-top:8px;white-space:normal}
.aaSheet form>.primary:disabled,.aaSheet form>.pill:disabled{opacity:.45;cursor:default}
.aaSheet .tick{margin:16px 0 6px}
.aaSheet .menu small{display:block}
.aaStop h3{margin:0;overflow-wrap:anywhere}
.aaStop>p{margin:4px 0 0}
.aaGo{margin-top:14px}
.aaGo>button{max-width:100%}
.aaGo>.pill,.aaGo>.primary{white-space:normal;text-align:left}
:is(#page,.aaStop,.aaSheet) :is(#aaTerms .tick,.aaMem){align-items:flex-start;margin-top:16px}
time[data-aa]{white-space:nowrap}
.inboxStop+*{margin-top:12px}
small>.aaMine{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}
.bkWho>span>.aaMine{display:block;overflow:hidden;text-overflow:ellipsis}
#brain .small{margin:8px 0 0}
@media(max-width:640px){#brain .pair{grid-template-columns:1fr}}
.aaPast{display:flex;align-items:flex-start;gap:8px;line-height:1.6}
.aaPast svg{flex:none;margin-top:.05em}
.aaLog{margin:10px 0 0;font-size:14px}
.aaLog summary{cursor:pointer;min-height:44px;align-content:center;font-weight:600;border-radius:8px}.aaLog summary:hover{background:none;text-decoration:underline;text-underline-offset:3px}
.aaLog ol{margin:0 0 12px;padding-left:26px;max-height:260px;overflow:auto;line-height:1.7}
.aaLog li{overflow-wrap:anywhere}
.aaUnit{display:inline-block}
.run>.aaHalt{overflow:hidden}.aaHalt>.aaMine{margin-right:9px}.aaHalt>.aaNow{position:relative;margin-left:-18px;padding-left:18px}.aaHalt>.aaNow::before{content:'·';position:absolute;left:7px;color:var(--v-quiet,var(--muted))}
#brain .small+.pair{margin-top:6px}
@container (max-width:340px){.aaLim{gap:14px}.aaDial{width:92px;height:92px}.aaDial b{font-size:22px}}
@media(max-width:640px){.aaTop .actions{width:100%}.aaTop .actions>*{flex:1;justify-content:center}.aaChips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-inline:-16px;padding-inline:16px}.aaChips>*{flex:none}}
@media(prefers-reduced-motion:reduce){.aaHead .busy svg,.aaRun u{animation:none}.aaRun u{opacity:.7}}
`;
const DEX_LOGO = `<symbol id="mark" viewBox="2 0 12 16">${DOTS.logoPaths()}</symbol>`;
// ช่องลับอยู่ใน input เท่านั้น · ผู้เรียกคืนเฉพาะข้อมูลที่แสดงได้
function secretBox({ label, onSave, onRemove, saved }) {
  const box = document.createElement('div');
  box.className = 'keyBox actions';
  function show(row) {
    box.innerHTML = '<span class="grow"></span><button type="button" class="pill">Replace</button><button type="button" class="pill">Remove</button>';
    box.firstChild.textContent = 'Saved' + (row.credential_hint ? ' · ends\u00a0with\u00a0…' + row.credential_hint : '');
    const [replace, remove] = box.querySelectorAll('button');
    replace.onclick = edit;
    remove.onclick = async () => {
      remove.disabled = replace.disabled = true;
      try { if (onRemove) await onRemove(); else await onSave(null); edit(); }
      catch { remove.disabled = replace.disabled = false; tell('Could not remove the key.', 'bad'); }
    };
  }
  function edit() {
    box.innerHTML = '<input type="password" class="grow" autocomplete="off" spellcheck="false" data-lpignore="true" maxlength="4000"><button type="button" aria-label="Show key"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button><button type="button" class="primary">Save</button>';
    const [input, eye, save] = box.children;
    input.placeholder = label; input.setAttribute('aria-label', label);
    eye.onclick = () => { input.type = input.type === 'password' ? 'text' : 'password'; eye.setAttribute('aria-label', input.type === 'password' ? 'Show key' : 'Hide key'); };
    input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); save.click(); } };
    save.onclick = async () => {
      if (!input.value.trim()) return input.focus();
      save.disabled = eye.disabled = input.disabled = true;
      try {
        const pending = onSave(input.value);
        input.value = ''; input.blur();
        show(await pending || {});
      } catch { edit(); tell('Could not save the key. Check the name and key, then try again.', 'bad'); }
    };
  }
  if (saved) show(saved); else edit();
  return box;
}
// ── V1 (หน้าตาใหม่) ── แก้วชุดเดียวกับหัวข้อ Kyber V1 ใน style.css เพราะ CSS ของเว็บไม่ไหลเข้า Shadow DOM
const DEX_V1 = `:host(.v1) .v-isle { position: relative; isolation: isolate; border-radius: 22px; color: var(--v-ink); }
:host(.v1) .v-plate { position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: var(--v-glass); -webkit-backdrop-filter: blur(var(--v-blur)) var(--v-tune); backdrop-filter: blur(var(--v-blur)) var(--v-full,) var(--v-tune); pointer-events: none;
box-shadow: 0 0 0 .5px var(--v-rim), 0 1px 2px -.5px var(--v-cast), 0 7px 16px -9px var(--v-cast), inset 0 -4px 7px -3px var(--v-lit), inset 0 1.5px 1px -1px var(--v-gleam2), inset 0 -1.5px 1px -1px var(--v-gleam2), inset 0 -5px 9px -5px var(--v-inner), inset 0 4px 7px -5px var(--v-inner), inset 5px 0 8px -6px var(--v-inner), inset -5px 0 8px -6px var(--v-inner); }
:host(.v1) .v-plate::before { content: ''; position: absolute; inset: 0; border-radius: inherit; padding: 1.25px; --cr: 46px;
background: radial-gradient(circle var(--cr) at 5px 5px, color-mix(in srgb, var(--v-c1) var(--v-rainbow), transparent) 10%, color-mix(in srgb, var(--v-c2) calc(var(--v-rainbow) * .45), transparent) 58%, transparent), radial-gradient(circle var(--cr) at calc(100% - 5px) calc(100% - 5px), color-mix(in srgb, var(--v-c3) var(--v-rainbow), transparent) 10%, color-mix(in srgb, var(--v-c2) calc(var(--v-rainbow) * .45), transparent) 60%, transparent), linear-gradient(135deg, var(--v-gleam), var(--v-gleam2) 34%, transparent 50%, var(--v-gleam2) 66%, var(--v-gleam));
-webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
:host(.v1) .v-plate::after { content: ''; position: absolute; inset: 11px; border-radius: inherit; background: var(--v-mist); box-shadow: 0 0 9px 7px var(--v-mist); }
:host(.v1) .v-plate[data-tall] { --v-glass: color-mix(in srgb, var(--v-open) 55%, transparent); --v-mist: color-mix(in srgb, var(--v-open) 66%, transparent); --v-blur: 16px; }
:host(.v1[data-vmood=clear]) :is(.v-pickc, .v-rnd) > .v-plate { --v-mist: transparent; }
:host(.v1[data-theme=light][data-vmood=clear]) :is(.v-pickc, .v-rnd) > .v-plate { --v-glass: rgba(255, 255, 255, .34); --v-inner: rgba(92, 46, 20, .13); }
:host(.v1[data-vmood=clear]) #f > .v-plate { --v-cast: rgba(116, 33, 10, .34); --v-lit: transparent; }
:host(.v1) .v-rnd > .v-plate::before { --cr: 28px; } :host(.v1) .v-big > .v-plate::before, :host(.v1) .v-open > .v-plate::before { --cr: 120px; }
:host(.v1) .v-open > .v-plate { background: var(--v-open); -webkit-backdrop-filter: blur(22px) saturate(1.5); backdrop-filter: blur(22px) var(--v-full,) saturate(1.5); }
:host(.v1[data-vglass=solid]) .v-plate { background: var(--v-solid); -webkit-backdrop-filter: none; backdrop-filter: none; }
@media (prefers-contrast: more) { :host(.v1) { --v-rim: var(--v-ink); --v-muted: var(--v-quiet); --v-line: var(--v-muted); } :host(.v1) .v-plate { background: var(--v-solid) !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; } :host(.v1) .v-plate::after { display: none; } }
:host(.v1) .v-ic, :host(.v1) .v-isle .ic { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; flex: none; display: block; }
:host(.v1) .v-rb { width: 44px; height: 44px; min-height: 0; padding: 0; border: 0; border-radius: 50%; background: none; display: grid; place-items: center; color: var(--v-quiet); position: relative; flex: none; cursor: pointer; transition: background .16s, color .16s, scale .22s var(--v-spring); }
:host(.v1) .v-rnd { width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: none; display: grid; place-items: center; color: var(--v-quiet); cursor: pointer; flex: none; transition: scale .22s var(--v-spring); }
:host(.v1) :is(.v-rb, .v-it, .v-mrow, .v-me, .v-quad button):active { background: var(--v-fill2); scale: .98; }
:host(.v1) .v-rnd:active { scale: .96; }
@media (hover: hover) { :host(.v1) :is(.v-rb, .v-it, .v-mrow, .v-me, .v-quad button):hover { background: var(--v-fill); color: var(--v-ink); } }
:host(.v1) .v-btn { flex: 1; min-height: 44px; padding: 0 18px; border: 0; border-radius: 22px; background: var(--v-fill2); color: var(--v-ink); font: 600 14.5px/1.3 var(--v-sans); text-align: center; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 8px; white-space: nowrap; cursor: pointer; transition: scale .22s var(--v-spring), background .16s; }
:host(.v1) .v-btn.ink { background: var(--v-ink); color: var(--v-ground); }
:host(.v1) .v-btn:active { scale: .97; } :host(.v1) .v-btn[disabled] { opacity: .45; cursor: default; }
:host(.v1) .v-duo { display: flex; gap: 8px; padding: 6px 12px 8px; }
:host(.v1) .v-it { display: flex; align-items: center; gap: 12px; width: 100%; min-height: var(--v-row); padding: 5px 12px; border: 0; border-radius: 16px; background: none; font: 400 14.5px/1.45 var(--v-sans); letter-spacing: 0; color: var(--v-ink); text-align: start; text-decoration: none; cursor: pointer; transition: background .16s; }
:host(.v1) .v-it > .ic { color: var(--v-quiet); }
:host(.v1) .v-it .tx, :host(.v1) .v-mrow .tx, :host(.v1) .v-me .tx, :host(.v1) .v-who .tx { flex: 1; min-width: 0; }
:host(.v1) .v-it .sub, :host(.v1) .v-mrow .sub { display: block; font-size: 13px; line-height: 1.45; color: var(--v-quiet); font-weight: 400; }
:host(.v1) .v-it .end { color: var(--v-quiet); font-size: 13.5px; white-space: nowrap; }
:host(.v1) .v-it.on { background: var(--v-fill2); } :host(.v1) .v-it.danger, :host(.v1) .v-it.danger > .ic { color: var(--v-red); }
:host(.v1) .v-sep { height: 1px; background: var(--v-line); margin: 6px 14px; flex: none; }
:host(.v1) .v-lbl { font-size: 13px; font-weight: 600; color: var(--v-quiet); padding: 10px 12px 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
:host(.v1) .v-tag { flex: none; font-size: 13px; line-height: 1.5; font-weight: 500; padding: 0 7px; border-radius: 7px; background: var(--v-fill2); color: var(--v-quiet); }
:host(.v1) .v-tag.hot { background: var(--v-wash); color: var(--v-accent-text); }
:host(.v1) .v-fine { margin: 0; padding: 4px 14px 10px; font-size: 13.5px; line-height: 1.6; color: var(--v-quiet); }
:host(.v1) .v-empty { padding: 26px 16px; margin: 0; text-align: center; color: var(--v-quiet); font-size: 14.5px; text-wrap: balance; }
:host(.v1) .v-seg { display: flex; padding: 3px; gap: 2px; border-radius: 16px; background: var(--v-fill); }
:host(.v1) .v-seg button { position: relative; flex: 1; height: 38px; border: 0; border-radius: 13px; background: none; text-align: center; font: 500 14px/1 var(--v-sans); color: var(--v-quiet); padding: 0 8px; white-space: nowrap; cursor: pointer; }
:host(.v1) .v-seg button::after { content: ''; position: absolute; inset: -3px 0; }
:host(.v1) .v-seg :is([aria-pressed=true], [aria-selected=true]) { background: var(--v-pill); color: var(--v-ink); font-weight: 600; box-shadow: 0 0 0 .5px var(--v-line), 0 1px 3px var(--v-drop2); }
:host(.v1) .v-chip9 { display: block; flex: none; } :host(.v1) .v-chip9 rect, :host(.v1) .v-gauge rect { fill: var(--v-dot-off); transition: fill .3s; } :host(.v1) :is(.v-chip9, .v-gauge) .on { fill: var(--v-dot); } :host(.v1) .v-gauge.low .on { fill: var(--v-red); }
:host(.v1) .v-pips { display: inline-flex; gap: 3px; vertical-align: 1px; } :host(.v1) .v-pips i { width: 5px; height: 5px; background: var(--v-dot-off); transition: background .2s; } :host(.v1) .v-pips i.on { background: var(--v-dot); }
:host(.v1) .v-dots { display: flex; gap: 2px; height: 9px; margin: 5px 0 4px; } :host(.v1) .v-dots i { flex: 1; background: var(--v-dot-off); } :host(.v1) .v-dots i.on { background: var(--v-dot); } :host(.v1) .low .v-dots i.on { background: var(--v-red); }
:host(.v1) .v-ring .v-gauge { position: absolute; inset: 0; } :host(.v1) .v-ring .pc { display: block; padding: 0; background: none; border-radius: 0; font: 600 13px/1 var(--v-sans); color: var(--v-red); letter-spacing: -.02em; }
:host(.v1) .v-ring.low { background: radial-gradient(closest-side, var(--v-wash) 87%, transparent 90%); }
:host(.v1) .v-av { width: 34px; height: 34px; flex: none; border-radius: 50%; background: var(--v-ink); color: var(--v-ground); display: grid; place-items: center; font: 600 15px/1 var(--v-sans); }
:host(.v1){--paper:var(--v-ground);--ink:var(--v-ink);--body:var(--v-body);--muted:var(--v-quiet);--line:var(--v-line);--line-hi:var(--v-fill2);--surface:var(--v-solid);--wash:var(--v-fill);--accent:var(--v-accent-text);--sun:var(--v-accent);--green:var(--v-green);--nav:var(--v-ground);--serif:var(--v-sans);--sans:var(--v-sans);--mono:var(--v-mono);--depth:0 0 0 .5px var(--v-line),0 20px 44px -30px var(--v-drop);--btn-shadow:none;--dl:0px}
@media(min-width:961px){:host(.v1){--dl:284px}}
:host(.v1) .app{display:block;position:relative;height:100dvh;background:var(--v-ground);color:var(--v-ink);font:400 15px/1.6 var(--v-sans);letter-spacing:0}
:host(.v1) .glow{position:absolute;inset:0;pointer-events:none;overflow:hidden}
:host(.v1) .glow canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
:host(.v1) main{position:absolute;inset:0;display:block;padding:0!important;container-type:normal}
:host(.v1) svg.ic,:host(.v1) .v-ic{width:20px;height:20px;stroke-width:1.75}
:host(.v1) .v-isle>.v-plate{z-index:-1}
:host(.v1) button:hover{color:inherit}
/* เกาะซ้าย */
:host(.v1) aside.v-isle{display:flex;position:absolute;border-radius:28px;z-index:6;left:12px;top:12px;bottom:12px;width:272px;padding:0;border:0;background:none;overflow:visible;font-size:14.5px}
:host(.v1) .sidein{display:flex;flex-direction:column;flex:1;min-height:0;min-width:0;padding:6px 8px 8px}
:host(.v1) .shead{display:flex;align-items:center;height:44px;flex:none;margin:0 -2px 4px}
:host(.v1) .shead a{flex:1;min-width:0;height:44px;display:flex;align-items:center;gap:9px;padding:0 4px;color:var(--v-ink);text-decoration:none;font-size:16px}
:host(.v1) .list{flex:1;min-height:0;overflow:hidden auto;scrollbar-width:none;margin:0 -2px;padding:0 2px 24px;display:block;-webkit-mask-image:linear-gradient(to top,transparent,#000 26px);mask-image:linear-gradient(to top,transparent,#000 26px)}
:host(.v1) aside .v-it,:host(.v1) aside .v-it:hover{justify-content:flex-start}
:host(.v1) aside .v-it.on{background:var(--v-fill2);color:var(--v-ink)}
:host(.v1) .v-it small{display:block;font-size:13px;line-height:1.35;color:var(--v-quiet)}
:host(.v1) small.hot{color:var(--v-accent-text)}
:host(.v1) .v-it.mate{min-height:50px;padding:4px 10px 4px 7px;gap:10px;font-weight:500;line-height:1.35}
:host(.v1) .v-it .mark{width:34px;height:34px;border-radius:11px}
:host(.v1) .v-it .dstrip{display:block;flex:none;width:44px;height:16px}
:host(.v1) .trio{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;margin:2px 0}
:host(.v1) .trio button{position:relative;display:grid;justify-items:center;align-content:center;gap:4px;min-height:58px;padding:4px 2px;border-radius:16px;font:400 13px/1.3 var(--v-sans);color:var(--v-ink);text-align:center}
:host(.v1) .trio button:hover{background:var(--v-fill)}
:host(.v1) .trio .on{background:var(--v-fill2);color:var(--v-ink);font-weight:600}
:host(.v1) .trio .ic{color:var(--v-quiet)}
:host(.v1) .trio .dot{position:absolute;top:9px;left:calc(50% + 9px)}
:host(.v1) .dot{width:8px;height:8px;background:var(--v-accent)}
:host(.v1) h2.v-lbl{font-size:13px;letter-spacing:0;margin:0}
:host(.v1) #needs{background:var(--v-accent);color:var(--v-on);font-size:13px;line-height:20px;border-radius:10px;padding:0 7px}
:host(.v1) .v-it.who{position:relative;flex:none;border-radius:20px;margin-top:7px;padding:4px 10px;min-height:52px;font-weight:600;gap:11px}
:host(.v1) .v-it.who::before{content:'';position:absolute;inset:-7px -8px auto;border-top:1px solid var(--v-line)}
:host(.v1) .v-it.who small{font-weight:400}
/* แถวบน */
:host(.v1) header{position:absolute;z-index:5;left:calc(var(--dl) + var(--v-edge));right:var(--v-edge);top:calc(var(--v-edge) + var(--v-st));height:44px;padding:0;border:0;display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;gap:8px;pointer-events:none}
:host(.v1) header>*{pointer-events:none;min-width:0}
:host(.v1) header button{pointer-events:auto}
:host(.v1) #title{grid-column:2;display:flex;justify-content:center;max-width:none}
:host(.v1) #hright{grid-column:3;display:block}
:host(.v1) .phone{grid-column:1}
:host(.v1) .v-rnd{padding:0;width:44px;height:44px;position:relative}
:host(.v1) .v-rnd:hover,:host(.v1) .v-cap2:hover{background:none}
:host(.v1) .v-cap2{display:flex;align-items:center;gap:9px;max-width:100%;height:44px;min-height:0;padding:0 7px 0 7px;border-radius:22px;background:none;color:var(--v-ink);font:600 15px/1.3 var(--v-sans)}
:host(.v1) .v-cap2 .mark{width:30px;height:30px;border-radius:10px}
:host(.v1) .v-cap2 b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
:host(.v1) .chip2{display:block;height:32px;line-height:32px;padding:0 12px;border-radius:16px;background:var(--v-fill);color:var(--v-quiet);font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px}
:host(.v1) .app.talk:has(#scroll article)::before{content:'';position:absolute;z-index:4;inset:0 0 auto var(--dl);height:calc(100px + var(--v-st));pointer-events:none;background:linear-gradient(var(--v-ground) 30%,color-mix(in srgb,var(--v-ground) 86%,transparent) 50%,color-mix(in srgb,var(--v-ground) 38%,transparent) 74%,transparent)}:host(.v1) .app.talk:has(#scroll article)::after{content:'';position:absolute;z-index:3;inset:auto 0 0 var(--dl);height:calc(var(--v-dockh,58px) + var(--v-edge) + 26px + var(--v-sb));pointer-events:none;background:var(--v-low)}
/* เนื้อหา */
:host(.v1) #scroll{position:absolute;inset:0;z-index:1;overflow:hidden auto;padding:0;scrollbar-width:thin;scrollbar-color:var(--v-fill2) transparent}
:host(.v1) .wrap{max-width:1040px;margin:0 auto 0 var(--dl);padding:calc(84px + var(--v-st)) 28px calc(120px + var(--v-sb))}
@media(min-width:1360px){:host(.v1) .app:not(.talk) #scroll .wrap{margin-inline:auto;padding-left:calc(var(--dl) + 28px);max-width:1340px}}
:host(.v1) .talk #scroll .wrap{max-width:calc(720px + var(--dl) + 36px);margin:0 auto;padding:calc(76px + var(--v-st)) 18px calc(var(--v-dockh,58px) + 72px + var(--v-sb)) calc(var(--dl) + 18px)}
:host(.v1) h1{font:600 clamp(28px,4vw,38px)/1.3 var(--v-sans);letter-spacing:-.014em;text-wrap:balance}
:host(.v1) h2{font:600 18px/1.45 var(--v-sans);letter-spacing:-.005em;margin:34px 0 12px}
:host(.v1) h3{font:600 16.5px/1.5 var(--v-sans);letter-spacing:0}
:host(.v1) p{color:var(--v-body);text-wrap:pretty}
:host(.v1) small,:host(.v1) .small{font-size:13.5px;color:var(--v-quiet)}
:host(.v1) .day{font-size:13px;color:var(--v-quiet);margin:0 0 22px}
:host(.v1) article{grid-template-columns:36px minmax(0,1fr);gap:12px;margin-bottom:28px;font-size:16px;line-height:1.75}
:host(.v1) article>.mark{width:36px;height:36px;border-radius:12px}
:host(.v1) .by{font-size:15px;margin:6px 0 4px;display:flex;align-items:baseline;gap:8px}
:host(.v1) .by small{margin:0}
:host(.v1) .mine{max-width:82%;padding:10px 17px;border-radius:22px;background:var(--v-fill2);font-size:16px;line-height:1.7;margin-bottom:26px}
:host(.v1) .mine small{display:block}
:host(.v1) .prose{font:400 16.5px/1.78 var(--v-sans)}
:host(.v1) .card,:host(.v1) dialog{background:var(--v-solid);border:0;border-radius:24px;box-shadow:0 0 0 .5px var(--v-line),0 20px 44px -32px var(--v-drop);padding:18px 20px}
:host(.v1) article .approve{margin-left:0}
:host(.v1) .kicker{font-size:13.5px;color:var(--v-quiet);font-weight:500;margin-bottom:6px;flex-wrap:wrap}
:host(.v1) .kicker .mark{width:24px;height:24px;border-radius:8px}
:host(.v1) .approve h3,:host(.v1) .plan h3{font:600 17px/1.5 var(--v-sans);letter-spacing:0}
:host(.v1) .evidence,:host(.v1) .diff,:host(.v1) .handoff,:host(.v1) .run{background:var(--v-fill);border:0;border-radius:16px;padding:12px 14px;font-size:13.5px}
:host(.v1) .pill,:host(.v1) .chip,:host(.v1) .primary,:host(.v1) .actions>button,:host(.v1) .actions>a{min-height:44px;padding:0 17px;border:0;border-radius:22px;background:var(--v-fill2);color:var(--v-ink);font:600 14.5px/1.3 var(--v-sans);text-decoration:none;white-space:nowrap}
:host(.v1) .actions>button.small{background:none;color:var(--v-quiet);font-weight:500;padding:0 12px}
:host(.v1) .actions>button:not(.pill,.chip,.primary,.small){background:none;padding:0 12px;color:var(--v-quiet)}
:host(.v1) .primary,:host(.v1) .actions>.primary{background:var(--v-ink);color:var(--v-ground)}
:host(.v1) .primary:hover{background:var(--v-ink);color:var(--v-ground)}
:host(.v1) .chip.on,:host(.v1) .actions>.chip.on,:host(.v1) .spendHead .pill.on{background:var(--v-ink);color:var(--v-ground)}
:host(.v1) span.chip{min-height:0;line-height:26px;padding:0 11px;border-radius:13px;font-size:13.5px;font-weight:500}
:host(.v1) .item{border-color:var(--v-line)}
:host(.v1) .needs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:14px;align-items:start}
:host(.v1) .needs .card{margin:0}
:host(.v1) .card+.card{margin-top:12px}
:host(.v1) .needs .card+.card{margin-top:0}
:host(.v1) .empty{border:0;background:var(--v-fill);border-radius:22px;padding:26px 20px;color:var(--v-quiet)}
:host(.v1) .filters .field,:host(.v1) .field,:host(.v1) label input:not([type=checkbox],[type=radio]),:host(.v1) label select,:host(.v1) textarea,:host(.v1) select.pill{background:var(--v-fill);border:0;border-radius:16px;min-height:48px;padding:10px 15px;font:400 16px/1.5 var(--v-sans);color:var(--v-ink)}
:host(.v1) select.pill{border-radius:22px;min-height:44px;font-size:14.5px}
:host(.v1) label{font-size:14px;font-weight:600}
:host(.v1) label:has(input[type=checkbox]){font-weight:400}
:host(.v1) summary{font-size:15px}
/* งานของคุณ: แชต Code และ Cloud ในแถบข้าง (ชุดเดียวกับหน้าอื่น style.css) */
:host(.v1) .yw { flex: none; max-height: 46vh; overflow: auto; scrollbar-width: thin; padding: 0 8px 6px; } :host(.v1) .yw[hidden] { display: none; } :host(.v1) .list > .yw { max-height: none; padding: 0 0 6px; }
:host(.v1) .yw-h { display: flex; align-items: center; min-height: 34px; padding: 0 4px 0 12px; } :host(.v1) .yw-h h2 { flex: 1; margin: 0; font: 600 13px/1.4 var(--v-sans); letter-spacing: 0; color: var(--v-quiet); }
:host(.v1) .yw-h button, :host(.v1) .yw-more { min-height: 34px; padding: 0 8px; border: 0; border-radius: 12px; background: none; font: 500 13px/1.4 var(--v-sans); color: var(--v-quiet); cursor: pointer; } :host(.v1) .yw-more { width: 100%; padding: 0 12px; text-align: start; }
:host(.v1) .yw-i { display: flex; align-items: center; border-radius: 16px; } :host(.v1) .yw-i.on { background: var(--v-fill2); }
:host(.v1) .yw-i a { flex: 1; min-width: 0; display: flex; align-items: flex-start; gap: 11px; min-height: 48px; padding: 5px 12px; box-sizing: border-box; color: var(--v-ink); text-decoration: none; }
:host(.v1) .yw-i .tx { flex: 1; min-width: 0; } :host(.v1) .yw-i :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } :host(.v1) .yw-i b { font: 500 14.5px/1.4 var(--v-sans); letter-spacing: 0; } :host(.v1) .yw-i small { font: 400 13px/1.4 var(--v-sans); color: var(--v-quiet); } :host(.v1) .yw-i em { font-style: normal; font-weight: 600; }
:host(.v1) .yw-i[data-st=ask] em { color: var(--v-accent-text); } :host(.v1) .yw-i[data-st=fail] em { color: var(--v-red); } :host(.v1) .yw-i[data-st=done] b { font-weight: 600; }
:host(.v1) .yw-i .tx > span { display: flex; align-items: baseline; gap: 8px; } :host(.v1) .yw-i .tx > span b { flex: 1; min-width: 0; } :host(.v1) .yw-i time { flex: none; font: 400 13px/1.4 var(--v-sans); color: var(--v-quiet); font-variant-numeric: tabular-nums; }
:host(.v1) .yw-i:has(> button) a { padding-inline-end: 0; } :host(.v1) .yw-i button { flex: none; display: grid; place-items: center; width: 40px; height: 44px; border: 0; border-radius: 14px; background: none; color: var(--v-quiet); cursor: pointer; }
:host(.v1) .yw-m { flex: none; display: inline-grid; grid-template: repeat(2, 4px) / repeat(2, 4px); gap: 2px; width: 10px; height: 10px; margin-top: 5px; } :host(.v1) .yw-m u { background: var(--v-dot); opacity: .24; animation: ywrun 1.2s linear infinite; }
:host(.v1) .yw-m u:nth-child(2) { animation-delay: .3s; } :host(.v1) .yw-m u:nth-child(4) { animation-delay: .6s; } :host(.v1) .yw-m u:nth-child(3) { animation-delay: .9s; } @keyframes ywrun { 0%, 60%, 100% { opacity: .24; } 20% { opacity: 1; } }
:host(.v1) .yw-m[data-st=ask] { background: var(--v-accent); } :host(.v1) .yw-m[data-st=done] { background: var(--v-ink); } :host(.v1) .yw-m[data-st=fail] { background: var(--v-red); }
@media (hover: hover) { :host(.v1) .yw-i:not(.on):hover, :host(.v1) .yw :is(button):hover { background: var(--v-fill); } } @media (max-width: 899px) { :host(.v1) .yw-h button, :host(.v1) .yw-more { min-height: 44px; } :host(.v1) .yw-i button { width: 44px; } }
@media (prefers-reduced-motion: reduce) { :host(.v1) .yw-m u { animation: none; opacity: .75; } }
/* กระดานงาน: ห้าช่อง การ์ดย้ายช่องเอง */
:host(.v1) .srOnly{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
:host(.v1) .app.board:not(.talk) #scroll .wrap{max-width:none;margin:0;padding-left:calc(var(--dl) + 28px)}
:host(.v1) .bdTop{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 24px;margin-bottom:18px}
:host(.v1) .bdTop :is(h1,.actions){margin:0}
:host(.v1) .bdStrip{display:none}
:host(.v1) .bd{display:flex;align-items:flex-start;gap:12px;margin:0 -10px;padding:0 10px 40px;overflow-x:auto;scrollbar-width:thin}
:host(.v1) .bdCol{flex:1 1 220px;min-width:176px;scroll-margin-top:calc(140px + var(--v-st))}
:host(.v1) .bdCol[data-n="0"]{flex:0 0 116px;min-width:0}
:host(.v1) .bdCol h2{display:flex;align-items:center;gap:9px;margin:0 0 12px;padding:0 2px 9px;border-bottom:1px solid var(--v-line);font:600 14.5px/1.45 var(--v-sans);white-space:nowrap}
:host(.v1) .bdCol h2 b{margin-inline-start:auto;font:500 14px/1.45 var(--v-sans);color:var(--v-quiet);font-variant-numeric:tabular-nums}
:host(.v1) .bdCol[data-n="0"] h2{color:var(--v-quiet);font-weight:500}
:host(.v1) .bdDot{flex:none;display:grid;grid-template:repeat(2,4px)/repeat(2,4px);gap:2px;width:10px;height:10px;box-sizing:border-box}
:host(.v1) [data-col=todo] .bdDot{border:1.5px solid var(--v-quiet)}
:host(.v1) [data-col=need]:not([data-n="0"]) .bdDot{background:var(--v-accent)}
:host(.v1) [data-col=need][data-n="0"] .bdDot{border:1.5px solid var(--v-quiet)}
:host(.v1) [data-col=done] .bdDot{background:var(--v-quiet)}
:host(.v1) .bdDot u{background:var(--v-dot);opacity:.24}
:host(.v1) .bdCol:not([data-n="0"]) .bdDot u{animation:ywrun 1.2s linear infinite}
:host(.v1) .bdDot u:nth-child(2){animation-delay:.3s}
:host(.v1) .bdDot u:nth-child(4){animation-delay:.6s}
:host(.v1) .bdDot u:nth-child(3){animation-delay:.9s}
:host(.v1) .bdBody{display:grid;gap:10px}
:host(.v1) .bk{position:relative;display:block;margin:0;padding:13px 14px;border-radius:18px;background:var(--v-solid);box-shadow:0 0 0 .5px var(--v-line),0 14px 30px -26px var(--v-drop);font-size:14px;line-height:1.55;min-width:0}
:host(.v1) .bkOpen{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;width:100%;overflow:hidden;padding:0;border:0;background:none;font:600 14.5px/1.5 var(--v-sans);color:var(--v-ink);text-align:start;overflow-wrap:anywhere;cursor:pointer}
:host(.v1) .bk:has(>.bkX)>:is(.bkOpen,.bkJob:first-child){width:calc(100% - 26px)}
:host(.v1) .bkOpen::after{content:'';position:absolute;inset:0;border-radius:18px}
:host(.v1) .bkOpen:focus-visible{outline:none}
:host(.v1) .bkOpen:focus-visible::after{outline:2px solid var(--v-ink);outline-offset:2px}
:host(.v1) .bkX{position:absolute;z-index:1;top:0;right:0;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;background:none;color:var(--v-quiet);cursor:pointer}
:host(.v1) .bkX svg{width:14px;height:14px}
:host(.v1) .bk p{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;margin:5px 0 0;font-size:13.5px;line-height:1.55;overflow-wrap:anywhere}
:host(.v1) .bk pre{max-height:88px;overflow:auto;margin:9px 0 0;padding:8px 10px;border-radius:10px;background:var(--v-fill);font:400 13px/1.5 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;position:relative;z-index:1}
:host(.v1) .bkJob{display:block;overflow:hidden;margin-top:2px;font-size:13px;line-height:1.5;color:var(--v-quiet);text-overflow:ellipsis;white-space:nowrap}
:host(.v1) .bkJob:first-child{margin:0}
:host(.v1) .bkWho{display:flex;align-items:center;gap:7px;margin-top:11px;font-size:13px;line-height:1.4;color:var(--v-body)}
:host(.v1) .bkWho>span:not(.mark){flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:host(.v1) .bkWho :is(small,time){flex:none;font-size:13px;color:var(--v-quiet);font-variant-numeric:tabular-nums}
:host(.v1) .bkWho .bad{color:var(--v-red)}
:host(.v1) :is(.bkWho,.bkFaces) .mark{flex:none;width:22px;height:22px;border-radius:7px}
:host(.v1) .bkFaces{display:flex;gap:4px;margin-top:10px}
:host(.v1) .bk .actions{position:relative;z-index:1;gap:6px;margin-top:11px}
:host(.v1) .bk .actions>button{min-height:44px;padding:0 14px;font-size:14px}
:host(.v1) .bkSee{--h:112px;position:relative;display:flex;flex-direction:column-reverse;height:var(--h);margin-top:10px;overflow:hidden;border-radius:12px;background:var(--v-fill)}
:host(.v1) .bkSee p{display:block;flex:none;margin:0 0 auto;padding:9px 11px;font-size:13px;line-height:1.5;color:var(--v-body);white-space:pre-wrap;-webkit-line-clamp:none}
:host(.v1) .bkSee p.bkCode{font-family:var(--mono)}
:host(.v1) .bkSee[data-long] p{-webkit-mask-image:linear-gradient(to top,#000 calc(var(--h) - 34px),transparent var(--h));mask-image:linear-gradient(to top,#000 calc(var(--h) - 34px),transparent var(--h))}
:host(.v1) .bkSee img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}
:host(.v1) .bkIdle{margin:auto}
:host(.v1) .bkStep{display:block;overflow:hidden;margin-top:8px;font-size:13px;line-height:1.5;color:var(--v-quiet);text-overflow:ellipsis;white-space:nowrap}
:host(.v1) .bkChk{display:flex;align-items:center;gap:5px;margin-top:8px;font-size:13px;color:var(--v-body)}
:host(.v1) .bkChk svg{width:15px;height:15px}
:host(.v1) .bkBare{padding:0;background:none;box-shadow:none}
:host(.v1) .bkMore{width:100%;min-height:44px;border:0;border-radius:14px;background:none;font:500 14px/1.4 var(--v-sans);color:var(--v-quiet);cursor:pointer}
:host(.v1) .bdNone{max-width:46ch;margin:36px auto 0;text-align:center;color:var(--v-quiet)}
:host(.v1) .bkFull .bkWho{margin:0 0 14px}
@media(hover:hover){:host(.v1) .bk:has(>.bkOpen):hover{box-shadow:0 0 0 1px var(--v-fill2),0 18px 34px -24px var(--v-drop)}:host(.v1) :is(.bkMore,.bkX):hover{color:var(--v-ink)}}
@media(max-width:960px){
:host(.v1) .app.board:not(.talk) #scroll .wrap{padding-left:16px}
:host(.v1) .bdTop{margin-bottom:12px}
:host(.v1) .bdStrip{position:sticky;z-index:4;top:calc(58px + var(--v-st));display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0 -8px 18px;padding:4px;border-radius:18px;background:color-mix(in srgb,var(--v-ground) 92%,transparent);box-shadow:0 0 0 .5px var(--v-line);backdrop-filter:blur(14px)}
:host(.v1) .bdStrip button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;min-width:0;min-height:52px;padding:5px 2px;border:0;border-radius:14px;background:none;font:500 13px/1.35 var(--v-sans);letter-spacing:-.02em;color:var(--v-quiet);white-space:nowrap;overflow:hidden}
:host(.v1) .bdStrip b{display:block;font:600 17px/1.3 var(--v-sans);color:var(--v-ink);font-variant-numeric:tabular-nums}
:host(.v1) .bdStrip [data-n="0"] b{color:var(--v-quiet);font-weight:500}
:host(.v1) .bdStrip [data-to=need]:not([data-n="0"]) b{color:var(--v-accent-text)}
:host(.v1) .bd{flex-direction:column;align-items:stretch;gap:26px;margin:0;padding:0;overflow:visible}
:host(.v1) .bdCol{flex:none;min-width:0}
:host(.v1) .bdCol[data-n="0"]{display:none}
:host(.v1) [data-col=need]{order:1}:host(.v1) [data-col=check]{order:2}:host(.v1) [data-col=work]{order:3}:host(.v1) [data-col=todo]{order:4}:host(.v1) [data-col=done]{order:5}
:host(.v1) .bkSee{--h:128px}
:host(.v1) .bk .bkOpen{min-height:0}
:host(.v1) .bdTop .actions{flex-wrap:nowrap;gap:5px;margin-inline:-6px}
:host(.v1) .bdTop .actions>button{padding:0 12px;font-size:14px}
}
@media(prefers-reduced-motion:reduce){:host(.v1) .bdCol:not([data-n="0"]) .bdDot u{animation:none;opacity:.75}}
/* ผลงาน */
:host(.v1) #files{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,232px),1fr));gap:14px}
:host(.v1) #files>button{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:0 0 12px;border-radius:22px;background:var(--v-solid);box-shadow:0 0 0 .5px var(--v-line),0 18px 40px -32px var(--v-drop);overflow:hidden;text-align:start;transition:translate .3s var(--v-spring)}
:host(.v1) #files .thumb{width:100%;aspect-ratio:1.72;border-radius:0;background:var(--v-fill);margin:0 0 12px;display:block}
:host(.v1) #files .thumb canvas{width:100%;height:100%;display:block}
:host(.v1) #files>button>span:last-child{padding:0 16px;font-weight:600;font-size:15px;line-height:1.5}
:host(.v1) #files small{font-weight:400}
:host(.v1) #files .mini{display:flex;align-items:center;gap:6px;margin:6px 0 0}
@media(hover:hover){:host(.v1) #files>button:hover{translate:0 -3px;background:var(--v-solid)}}
/* ตารางเวลา */
:host(.v1) .week{margin:22px 0 30px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 14px;max-width:920px}
:host(.v1) .wdays{display:flex;flex-direction:column;justify-content:space-between;font-size:13px;color:var(--v-quiet);line-height:1}
:host(.v1) .week svg{width:100%;height:auto;stroke:none;display:block}
:host(.v1) .week rect:not([fill]){fill:var(--v-dot-off);opacity:.5}
:host(.v1) .week rect.nowc{fill:var(--v-ink);opacity:1}
:host(.v1) .wh{grid-column:2;display:flex;justify-content:space-between;font-size:13px;color:var(--v-quiet);font-variant-numeric:tabular-nums}
/* หน้าเริ่มงาน */
:host(.v1) .start #scroll{overflow:hidden}
:host(.v1) .start #scroll .wrap{max-width:none;margin:0;min-height:100%;padding:calc(64px + var(--v-st)) 16px calc(var(--v-dockh,187px) + 49px + var(--v-sb)) calc(var(--dl) + 16px);display:grid;place-items:center;box-sizing:border-box;height:100dvh}
:host(.v1) .hello{display:grid;justify-items:center;text-align:center;gap:8px;min-width:0;width:100%}
:host(.v1) .start #face{--room:calc(100dvh - var(--v-dockh,187px) - 245px)}
:host(.v1) :is(#face,#faceNew){--fh:min(clamp(150px,30vh,250px),var(--room,999px),max(0px,(var(--room,999px) - 80px)*4));width:min(400px,100%);height:calc(var(--fh)*1.5 + 28px);margin:calc(var(--fh)*-.25 - 14px) 0;display:block;pointer-events:none;-webkit-mask:linear-gradient(90deg,transparent,#000 12% 88%,transparent);mask:linear-gradient(90deg,transparent,#000 12% 88%,transparent)}
:host(.v1) .hello h1{font-size:clamp(28px,5vw,43px);line-height:1.34;padding:0 10px}
:host(.v1) .pills{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:8px}
:host(.v1) .pills button{min-height:44px;padding:0 16px 0 13px;gap:8px;border-radius:22px;background:var(--v-solid);box-shadow:0 0 0 .5px var(--v-line),0 4px 14px -8px var(--v-drop);font-size:14.5px;color:var(--v-ink)}
:host(.v1) .crew{width:fit-content;max-width:100%;margin:0 auto 14px;border-radius:28px}
:host(.v1) .crewin{display:flex;gap:4px;overflow:auto hidden;padding:7px;scrollbar-width:none;border-radius:28px}
:host(.v1) .crewin button{position:relative;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:2px;width:78px;min-height:92px;padding:9px 4px 7px;border-radius:21px;text-align:center;color:var(--v-ink);transition:background .2s}
:host(.v1) .crewin button:hover{background:var(--v-fill)}
:host(.v1) .crewin button[aria-pressed=true]{background:var(--v-pill);box-shadow:0 0 0 .5px var(--v-line),0 6px 16px -8px var(--v-drop)}
:host(.v1) .crewin .mark{width:42px;height:42px;border-radius:14px;margin-bottom:3px}
:host(.v1) .crewin .add .mark{background:var(--v-fill);color:var(--v-ink);outline:1px dashed var(--v-muted);outline-offset:-1px}
:host(.v1) .crewin b{font-size:14px;line-height:1.35;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:host(.v1) .crewin small{font-size:13px;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--v-ink)}
:host(.v1) .crewin small.hot{color:var(--v-accent-text)}
:host(.v1) .crewin .dot{position:absolute;top:6px;right:16px;width:10px;height:10px;box-shadow:0 0 0 2px var(--v-ground)}
/* ช่องพิมพ์ */
:host(.v1) #dock{position:absolute;z-index:4;left:var(--dl);right:0;bottom:calc(var(--v-edge) + var(--v-sb));pointer-events:none}
:host(.v1) #dock .wrap{max-width:776px;margin:0 auto;padding:0 12px;pointer-events:none}
:host(.v1) #dock .wrap>*{pointer-events:auto}
:host(.v1) .composer{border:0;border-radius:29px;background:none;box-shadow:none;padding:7px;gap:2px;min-height:58px;align-items:flex-end}
:host(.v1) .composer:focus-within{border:0}
:host(.v1) .composer>small{align-self:center}
:host(.v1) .composer textarea{flex:1;min-width:0;min-height:44px;margin:0;padding:9px 10px;border:0;border-radius:0;background:none;font:400 16.5px/26px var(--v-sans);color:var(--v-ink);caret-color:var(--v-accent);outline:0;resize:none}
:host(.v1) .composer textarea::placeholder{color:var(--v-quiet);opacity:1}
:host(.v1) .composer .round{width:44px;height:44px;min-height:0;border-radius:50%;padding:0;background:none;color:var(--v-quiet)}
:host(.v1) .composer .primary.round{background:var(--v-ink);color:var(--v-ground)}
:host(.v1) .v-rim{position:absolute;left:-12px;top:-12px;z-index:-2;pointer-events:none}
:host(.v1) #strip:not(:empty){display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px;justify-content:center}
:host(.v1) #strip .pill{background:var(--v-solid);box-shadow:0 0 0 .5px var(--v-line),0 4px 14px -8px var(--v-drop)}
:host(.v1) .docChip{background:var(--v-solid);border:0;border-radius:18px;box-shadow:0 0 0 .5px var(--v-line)}
/* เพิ่มและแก้ Dex */
:host(.v1) #builder{max-width:720px}
:host(.v1) .look{flex-direction:column;align-items:stretch;gap:14px}
:host(.v1) #sample{display:none}
:host(.v1) #faceNew{--fh:210px;width:100%}
:host(.v1) .look>div{max-width:none}
:host(.v1) .choice,:host(.v1) .carousel button{border:0;border-radius:20px;background:var(--v-solid);box-shadow:0 0 0 .5px var(--v-line);padding:12px}
/* แผ่นที่เปิดทับ */
:host(.v1) .card.sched{margin-bottom:22px}
:host(.v1) dialog::backdrop{background:var(--v-veil);backdrop-filter:none}
:host(.v1) dialog{border-radius:28px;padding:20px 22px}
:host(.v1) dialog h1{font-size:21px;line-height:1.4}
:host(.v1) .rail li,:host(.v1) .lane pre.code{font-size:13px}
:host(.v1) dialog:has(#read) h1,:host(.v1) .readText>.prose{font-family:var(--v-sans)}
:host(.v1) .welcome{margin:4vh auto;max-width:560px}
:host(.v1) .intro{font-family:var(--v-sans)}
:host(.v1) .intro a.primary{border-radius:24px;padding:13px 24px}
@media(max-width:960px){
:host(.v1) aside.v-isle{display:flex;position:fixed;left:calc(var(--v-edge) + var(--v-sl));top:calc(var(--v-edge) + var(--v-st));bottom:calc(var(--v-edge) + var(--v-sb));width:min(326px,calc(100vw - 44px - var(--v-edge)));inset-inline-end:auto;translate:calc(-100% - 24px) 0;visibility:hidden;transition:translate .42s var(--v-spring),visibility .3s}
:host(.v1) aside>.v-plate{--v-glass:var(--v-sglass);--v-mist:var(--v-smist);--v-blur:28px}
:host(.v1) .drawer aside.v-isle{translate:0 0;visibility:visible}
:host(.v1) #shade{background:var(--v-veil);backdrop-filter:none;-webkit-backdrop-filter:none}
:host(.v1) .phone{display:grid}
:host(.v1) .spendHead h1{flex-basis:100%}
:host(.v1) .wrap{margin:0;padding:calc(76px + var(--v-st)) 16px calc(110px + var(--v-sb))}
:host(.v1) .talk #scroll .wrap{padding:calc(70px + var(--v-st)) 16px calc(var(--v-dockh,58px) + 58px + var(--v-sb))}
:host(.v1) .start #scroll .wrap{padding:calc(56px + var(--v-st)) 12px calc(var(--v-dockh,187px) + 21px + var(--v-sb))}
:host(.v1) #dock .wrap{padding:0 8px}
:host(.v1) article{grid-template-columns:32px minmax(0,1fr);gap:10px}
:host(.v1) article>.mark{width:32px;height:32px}
:host(.v1) article .approve,:host(.v1) article .plan{margin-left:-42px}
:host(.v1) .crewin button{width:74px}
:host(.v1) #files{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
:host(.v1) #files>button>span:last-child{padding:0 12px;font-size:14.5px}
:host(.v1) dialog{border-radius:28px;margin:auto 8px calc(8px + var(--v-sb));width:calc(100% - 16px);max-width:none;padding-bottom:22px}
:host(.v1) dialog:has(#room){width:calc(100% - 16px);padding:18px 16px 22px}
:host(.v1) .chip2{max-width:38vw}
}
@media(max-width:380px){:host(.v1) .chip2{display:none}}
@media(max-height:640px){:host(.v1) .hello canvas{display:none}}
@media(min-width:961px){:host(.v1) .phone{display:none}}
:host(.v1) .v-ring{display:grid;place-items:center}
:host(.v1) .v-ring .v-gauge{position:absolute;inset:0;width:44px;height:44px;stroke:none}
:host(.v1) .trio{grid-template-columns:repeat(3,minmax(0,1fr))}
:host(.v1) .trio button{width:auto;justify-content:center;gap:4px;padding:4px 0;font-weight:400;white-space:nowrap}
:host(.v1) .talk .day{display:none}
:host(.v1) a.pill,:host(.v1) a.primary,:host(.v1) .pill,:host(.v1) .actions>a{display:inline-flex;align-items:center;justify-content:center;gap:8px}
:host(.v1) .item{align-items:flex-start;gap:12px}
:host(.v1) .item>.mini .mark,:host(.v1) .item>.mark{width:34px;height:34px;border-radius:11px}
:host(.v1) .runTitle{font-weight:500;font-size:15.5px}
:host(.v1) .runTitle .actions{margin-top:10px}
:host(.v1) .calm { display: grid; justify-items: center; text-align: center; max-width: 440px; margin: 9vh auto 0; } :host(.v1) .calm #face { --fh: 240px; } :host(.v1) .calm h2 { margin: 0; font-size: 24px; line-height: 1.4; } :host(.v1) .calm p { margin: 8px 0 0; color: var(--v-quiet); text-wrap: balance; }
:host(.v1) .dface .bang{transform:translate(-1.4px,2px);paint-order:stroke;stroke:#12120f;stroke-width:1.2px}
:host(.v1) .crewin .bang{display:none}
@media (max-height: 460px){:host(.v1) .start #face{display:none}}`; // จบ DEX_V1
// ชิ้นส่วนของกรอบหน้าที่ไม่ต้องรู้ข้อมูลบัญชี
const DEX_PARTS = () => {
  const logo = '<svg class="logo" aria-hidden="true"><use href="#mark"/></svg>';
  return { logo, brand: `<div class="brand row"><a class="row grow" href="/chat" aria-label="Kyber home">${logo}<b>Kyber</b></a><small>OpenDex</small></div>`,
    skel: '<span class="skel" role="status"><i></i><i></i><i></i><small>' + L4('กำลังโหลด…', 'Loading…') + '</small></span>' };
};
// กรอบเดียวกันในหน้าตา V1: ชิ้นส่วนและ id ชุดเดิม วางใหม่เป็นเกาะแก้วลอยบนฉากแสง · --v-full ใน Shadow DOM ต้องมีตัวกรองของตัวเอง
function dexFrameV1(sr, skel) {
  sr.innerHTML = `<style>${DEX_CSS + DOTS.css + DEX_V1}</style><svg style="position:absolute;width:0;height:0" aria-hidden="true">${DEX_LOGO}<filter id="v-full" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1"/></filter></svg>${DOTS.sprite()}<div class="app v"><div class="glow" aria-hidden="true"></div><button id="shade" aria-label="Close drawer" data-act="drawer"></button><aside class="v-isle v-big">${V1.plate(24)}<div class="sidein"><span class="skel" aria-hidden="true"><i></i><i></i><i></i></span></div></aside><main>
    <header><button class="phone v-isle v-rnd" aria-label="Open drawer" data-act="drawer">${V1.plate()}${V1.icon('side')}</button><div id="title"></div><nav id="tabs" aria-label="Workspace" hidden></nav><div class="row" id="hright"></div></header>
    <div id="meter" hidden></div><div id="scroll"><div class="wrap" id="page">${skel}</div></div><div id="dock"></div></main><dialog aria-labelledby="modal"></dialog></div>`;
  V1.scan(); return sr;
}
// กรอบหน้ากับโครงโหลด อยู่ใน Shadow DOM: CSS ของเว็บหลักไม่ไหลเข้ามา จึงใช้ CSS ของ mockup ได้ตรงตัว · มีกรอบที่วาดไว้ก่อนแล้ว (data-early) = ใช้ต่อ
function dexFrame() {
  const old = document.getElementById('dx'); if (old?.shadowRoot && 'early' in old.dataset) { delete old.dataset.early; return old.shadowRoot; }
  page('<div id="dx"></div>');
  const host = document.getElementById('dx'), sr = host.attachShadow({ mode: 'open' }), { logo, brand, skel } = DEX_PARTS(), v1 = typeof UI1 !== 'undefined' && UI1, sync = () => { const d = document.documentElement.dataset; host.dataset.theme = d.theme === 'dark' ? 'dark' : 'light'; if (v1) { host.dataset.vglass = d.vglass || ''; host.dataset.vmood = d.vmood || ''; } };
  if (typeof followEnd === 'function') followEnd(sr, '#scroll'); if (typeof logoWatch === 'function') logoWatch(sr); // เหตุการณ์ของรูปไม่ข้าม shadow root
  host.classList.toggle('v1', v1); sync(); new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-vglass', 'data-vmood'] });
  if (v1) return dexFrameV1(sr, skel);
  sr.innerHTML = `<style>${DEX_CSS + DOTS.css}</style><svg style="position:absolute;width:0;height:0" aria-hidden="true">${DEX_LOGO}</svg>${DOTS.sprite()}<div class="app"><button id="shade" aria-label="Close drawer" data-act="drawer"></button><aside>${brand}<span class="skel" aria-hidden="true"><i></i><i></i><i></i></span></aside><main>
    <header class="row"><button class="phone" aria-label="Open drawer" data-act="drawer"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button><b id="title" class="row">${logo} OpenDex</b><nav id="tabs" aria-label="Workspace" hidden></nav><div class="row" id="hright"></div></header>
    <div id="meter" class="row small" hidden></div><div id="scroll"><div class="wrap" id="page">${skel}</div></div><div id="dock"></div></main><dialog aria-labelledby="modal"></dialog></div>`;
  return sr;
}
if (document.querySelector('main.preview') && location.pathname.startsWith('/dex/team/')) {
  const main = document.querySelector('main.preview'), root = document.body.attachShadow({ mode: 'open' }), button = main.querySelector('button');
  root.innerHTML = '<style>' + DEX_CSS + DOTS.css + ':host{background:var(--paper)}</style>';
  root.append(main);
  for (const m of main.querySelectorAll('[data-face]')) m.innerHTML = DOTS.face(m.dataset.face, m.dataset.tone, 'idle');
  if (button) button.onclick = async () => {
    button.disabled = true;
    try {
      const res = await fetch('/api/dex/teams/' + location.pathname.split('/').pop() + '/copy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      if (res.status === 401) return location.assign('/login?next=' + encodeURIComponent(location.pathname));
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      try { sessionStorage.setItem('dexCopied', JSON.stringify(result.fallbacks)); } catch { /* ที่เก็บถูกปิด */ }
      location.assign('/dex');
    } catch (e) { main.querySelector('[role=alert]').textContent = e.message; button.disabled = false; }
  };
} else try { // เครื่องที่เคยเปิด OpenDex ได้แล้ว: กรอบหน้าขึ้นทันทีที่สคริปต์พร้อม ไม่ต้องรอข้อมูลบัญชี แล้วหน้าจริงใช้กรอบเดิมต่อ ไม่กะพริบ
  if (location.pathname === '/dex' && !window.DEMO && localStorage.getItem('li') === '1' && localStorage.getItem('dexok') === '1') dexFrame().host.dataset.early = '';
} catch { /* ที่เก็บถูกปิด: รอข้อมูลบัญชีตามปกติ */ }
if (typeof PAGES !== 'undefined') PAGES.dex = async function dexPage() {
  if (!me) return go('/login?next=' + encodeURIComponent(here()));
  if (typeof DXA !== 'object') await loadOnce('/dexaccts.js'); // หน้าที่เบราว์เซอร์จำไว้ก่อนมีไฟล์นี้
  const P = {
    chat: 'M21 11a9 8 0 0 1-12 7.6L3 21l1.6-5.5A9 8 0 1 1 21 11Z', select: 'M3 3h18v18H3zM7 12l3 3 7-7', copy: 'M9 9h12v12H9zM15 6V3H3v12h3', computer: 'M2 4h20v13H2zM8 21h8M12 17v4',
    plus: 'M12 4v16M4 12h16', grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z', edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4', check: 'M4 12l5 5L20 6',
    lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3', moon: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z', sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    list: 'M4 6h16M4 12h16M4 18h16', back: 'M20 12H4m7-7-7 7 7 7', more: 'M5 12h.2m6.7 0h.2m6.7 0h.2', up: 'M12 20V4m-7 7 7-7 7 7', x: 'M6 6l12 12M18 6 6 18',
    spark: 'M10 3Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 3ZM19 2v6m-3-3h6', bolt: 'M14 2 4 14h7l-1 8 10-12h-7z', open: 'M6 18 18 6M7 6h11v11', down: 'M6 9l6 6 6-6',
    plug: 'M7 8l9 9M10 11l5-5 4 4-5 5M15 6l4-4M19 10l4-4M7 12l-4 4 5 5 4-4M5 19l-3 3', clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2', search: 'M17 17l5 5 M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    web: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20', file: 'M5 2h9l5 5v15H5zM14 2v6h5', trash: 'M3 6h18M9 3h6M6 6l1 15h10l1-15', stop: 'M6 6h12v12H6z',
    clip: 'M21.4 11 12.200 20.200a6 6 0 0 1-8.500-8.500l9.200-9.200a4 4 0 0 1 5.700 5.700l-9.200 9.200a2 2 0 0 1-2.900-2.900l8.500-8.500', redo: 'M20 11a8 8 0 1 0-2 6M20 4v7h-7', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', book: 'M12 6v14M12 6C10 4 6 4 3 5v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1z',
  };
  const icon = k => k === 'rocket' ? ic(k) : k ? `<svg aria-hidden="true" viewBox="0 0 24 24"${k === 'more' ? ' style="stroke-width:3"' : ''}><path d="${P[k]}"/></svg>` : '';
  const btn = (a, k, t = '', c = '', label = '') => `<button type="button" data-act="${a}" class="${c}" ${label ? `title="${esc(label)}" aria-label="${esc(label)}"` : ''}>${icon(k)}${t}</button>`;
  const { logo, brand, skel } = DEX_PARTS();
  const bot = (k, c, st = '') => st ? DOTS.face(k, c, st) : DOTS.stamp(k, c); // หน้า Dex (public/dots.js) · มีสถานะ = ขยับ · ไม่มี = ภาพนิ่ง
  const barOf = c => { const t = DOTS.toneOf(c); return document.documentElement.dataset.theme === 'dark' ? t : DOTS.inkOf(t); }; // สีของ Dex บนแท่งและกราฟ: พื้นสว่างใช้เฉดเข้ม
  const EVERY = { 1: 'Every hour', 3: 'Every 3 hours', 6: 'Every 6 hours', 24: 'Once a day' };
  // แม่แบบตามบทบาท · โมเดลเริ่มต้นเลือกจากชื่อโมเดลที่แพลนนี้ใช้ได้ (ไม่เจอ = Auto)
  const TEMPLATES = [
    { role: 'lead', name: 'Lead', goal: 'Split bigger requests into steps for the team and collect the results.', kind: 'apps', glyph: 'crystal', color: '#ff7a45', every: 24, alone: [7], budget: 60, pick: /opus/i },
    { role: 'site', name: 'Site keeper', goal: 'Keep the site online and catch broken pages and links.', kind: 'url', glyph: 'screen', color: '#3fd6a0', every: 1, alone: [0, 1, 5, 6, 7], pick: /sonnet/i },
    { role: 'repo', name: 'Repo keeper', goal: 'Keep main green, review pull requests and fix code.', kind: 'github', glyph: 'robot', color: '#8f8bff', every: 6, alone: [0, 2, 3, 4, 5, 7], pick: /opus/i },
    { role: 'inbox', name: 'Inbox keeper', goal: 'Watch my connected apps and draft replies to what needs me.', kind: 'apps', glyph: 'penguin', color: '#d98cff', every: 24, alone: [7], pick: /haiku/i },
    { role: 'release', name: 'Release writer', goal: 'Turn merged changes into release notes.', kind: 'apps', glyph: 'dragon', color: '#f5b73b', every: 24, alone: [0, 5, 7], pick: /sonnet/i },
    { role: 'research', name: 'Researcher', goal: 'Find sources and summarise what matters.', kind: 'apps', glyph: 'owl', color: '#58b7ff', every: 24, alone: [7], budget: 20, pick: /gemini.*pro/i },
    { role: 'design', name: 'Designer', goal: 'Design pages and visuals, and make the images they need.', kind: 'apps', glyph: 'fox', color: '#ff7aa2', every: 24, alone: [7], budget: 30 },
    { role: 'custom', name: 'Blank', goal: '', kind: 'apps', glyph: 'cat', color: '#a6e14c', every: 24, alone: [7] },
    // งานเขียน แปล ตัวละคร และค้นคว้าเรื่องอ่อนไหว: เลือกโมเดล Uncen ที่แอดมินตั้งไว้ให้ก่อน (แพลนนี้ใช้ได้เท่านั้น) ผู้ใช้เปลี่ยนได้
    { w: 1, uncen: 1, role: 'writer', name: 'Story writer', goal: 'Write my story in chapters and remember every character and detail.', kind: 'apps', glyph: 'wizard', color: '#ff7aa2', every: 24, alone: [], pick: /sonnet/i },
    { w: 1, uncen: 1, role: 'translator', name: 'Translator', goal: 'Translate and rewrite long texts in full, with the same names and terms throughout.', kind: 'apps', glyph: 'octopus', color: '#8f8bff', every: 24, alone: [], pick: /sonnet/i },
    { w: 1, uncen: 1, role: 'character', name: 'Character', goal: 'Stay in character and talk with me.', kind: 'apps', glyph: 'ghost', color: '#d98cff', every: 24, alone: [], pick: /sonnet/i },
    { w: 1, uncen: 1, role: 'research', name: 'Open researcher', goal: 'Research sensitive topics in full, with sources and a plain answer.', kind: 'apps', glyph: 'astronaut', color: '#58b7ff', every: 24, alone: [7], budget: 20, pick: /gemini.*pro/i },
  ];
  const ROLE_HINT = { lead: 'Plans and hands out work', site: 'Web fixes and checks', repo: 'Code and pull requests', inbox: 'Email and short replies', release: 'Writing', research: 'Search and reading', design: L4('คิดและเขียนด้วยโมเดลนี้ รูปใช้โมเดลรูปให้เอง', 'Thinks and writes with this model, makes pictures with the image model'), custom: 'General help', writer: 'Stories in chapters', translator: 'Translation and rewriting', character: 'Talks in character' };
  const models = pickOrder(me.models || []).filter(m => !m.locked && !['embedding', 'image'].includes(m.provider)); // โมเดลที่ Dex ใช้คิดได้ · โมเดลรูปวาดได้อย่างเดียว ตัวรูปทำด้วยเครื่องมือของ Dex อยู่แล้ว
  const modelName = id => id === 'auto' || !id ? 'Auto' : models.find(m => String(m.id) === String(id))?.name || (me.models || []).find(m => String(m.id) === String(id))?.name || 'Auto';
  const brain = d => d?.acct ? DXA.title(acctOf(d.acct.id) || d.acct) + (d.acct.gone || axGone.has(d.acct.id) ? L4(' (เอาออกแล้ว)', ' (removed)') : '') : modelName(d?.model); // ชื่อล่าสุดจากแอปบนเครื่องนี้มาก่อน เซิร์ฟเวอร์รู้ช้ากว่า
  const pickModel = re => re ? models.find(m => re.test(m.name))?.id || 'auto' : 'auto';
  const hm = t => new Date(t).toLocaleTimeString(LOC, { hour: 'numeric', minute: '2-digit' });
  const when = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? hm(t) : d.toLocaleDateString(LOC, { day: 'numeric', month: 'short' }); };
  const money = n => '฿' + (n >= 10 ? Math.round(n) : Math.round((n || 0) * 100) / 100);
  const text = s => esc(s || '').replace(/\n/g, '<br>');

  let writes = 0; const api = (p, o) => { if (o?.method && o.method !== 'GET') { dAt = 0; writes++; } return window.api(p, o).catch(x => { if (window.i18nText && x?.message) x.message = window.i18nText(x.message); throw x; }); }; // แก้ข้อมูลแล้ว: ห้ามใช้ D ที่จำไว้ต่อ (เช่นเพิ่งสร้างทีมแรก)
  let dAt = 0, D = { dexes: [], tasks: [], approvals: [], jobs: [] }; const first = api('/dex'); let cur = qs().has('id') ? +qs().get('id') : -1, tab = ['Chat', 'Tasks', 'Create', 'Computer', 'Schedule', 'Accounts'].includes(qs().get('tab')) ? qs().get('tab') : 'Chat', pageV = qs().get('view') === 'spending' ? 'spending' : '';
  let thread = { msgs: [], busy: false }, loading = false, making = null, made = null, comp = null, draft = (qs().get('text') || '').slice(0, 4000), taskView = (v => UI1 && !['0', '1', '2'].includes(v) ? 3 : +v || 0)((() => { try { return localStorage.getItem('dexview'); } catch { return null; } })()), maker = -1, query = '', timer = 0, editing = null, tpl = 1, sending = false, pe = null, start = UI1 && !['id', 'tab', 'view', 'item', 'task'].some(k => qs().has(k));
  const dexOf = id => D.dexes.find(d => d.id === id);
  const order = () => [...D.dexes].sort((a, b) => (b.role === 'lead') - (a.role === 'lead') || a.id - b.id);
  const name = id => id < 0 ? 'All Dexes' : esc(dexOf(id)?.name || 'Dex');
  const mark = (id, st = '') => { const d = id < 0 ? null : dexOf(id); return d ? `<span class="mark">${bot(d.glyph, d.color, st)}</span>` : `<span class="mark${id < 0 ? '' : ' gone'}">${id < 0 ? icon('grid') : bot('ghost')}</span>`; };
  const youMark = () => `<span class="mark" style="--tone:var(--muted)">${esc((me.name || me.email || '?').slice(0, 1).toUpperCase())}</span>`;
  const matches = id => cur < 0 || cur === id;
  const capped = d => d && d.spent >= d.budget;
  // อารมณ์บนใบหน้า: ใช้ที่แถบข้าง หัวเรื่อง และแถวที่กำลังทำงาน · แถวข้อความเก่าเป็นภาพนิ่ง
  const JUST = 5 * 6e4, justDone = id => D.tasks.some(t => t.dex_id === id && t.status === 'done' && Date.now() - t.done_at < JUST);
  const busyDex = d => d.status === 'Working' || (thread.busy && (thread.busy_dex || cur) === d.id);
  const moodOf = d => capped(d) || !d.active ? 'sleep' : busyDex(d) ? workMood(d) : waitingFor(d.id) || d.status === 'Waiting for you' ? 'ask' : d.status === 'Run failed' ? 'fail' : justDone(d.id) ? 'done' : 'idle';
  const workMood = d => isWriter(d) && cur === d.id && !live.chars ? 'think' : 'work'; // งานเขียนรู้ว่ากำลังคิดหรือกำลังเขียน (ข้อความสด)
  const track = (v, c, color = 'var(--accent)') => `<div class="track"><i style="width:${c > 0 ? Math.min(100, v / c * 100) : 0}%;--tone:${color}"></i></div>`;
  const waitingFor = id => D.approvals.some(a => a.dex_id === id && !a.remember) || stops().some(c => c.dex_id === id) || D.jobs.some(j => j.lead_id === id && (j.status === 'planned' || (j.status === 'stopped' && j.note === 'cap')));

  // คำไทยของหน้า OpenDex (เดิมเป็นอังกฤษล้วน): แปลเฉพาะข้อความที่ตรงทั้งคำ ไม่แตะข้อความของผู้ใช้ รายงาน และโค้ด · แปลก่อนหน้าจอวาด จึงไม่กะพริบ
  function speakThai(r) {
    const TH = {"This file is not here any more.":"ไฟล์นี้ไม่อยู่แล้ว","Unknown company":"ไม่รู้จักค่ายนี้","Turn off":"ปิด","This account is not on your computer any more.":"บัญชีนี้ไม่อยู่ในคอมของคุณแล้ว","Waiting for you":"รอคุณ","Checking…":"กำลังตรวจ…","Allow this computer":"ให้ใช้เครื่องนี้","Online":"ออนไลน์","No computer":"ไม่ใช้เครื่อง","Waiting for your computer":"รอคอมของคุณ","Waiting for Kyber Cloud":"รอ Kyber Cloud","Select the text and copy it":"เลือกข้อความแล้วคัดลอกเอง","Removed":"เอาออกแล้ว","Deleted":"ลบแล้ว","Checked":"ตรวจแล้ว","Sent back":"ส่งกลับไปแก้แล้ว","The team continues":"ทีมทำต่อแล้ว","The team started":"ทีมเริ่มทำแล้ว","Daily budget saved":"บันทึกงบแล้ว","Webhook saved":"บันทึก webhook แล้ว","Task added":"เพิ่มงานแล้ว","Saved":"บันทึกแล้ว","Remembered":"จำไว้แล้ว","Reload Tools and APIs before saving.":"โหลดหน้าเครื่องมือและ API ใหม่ก่อนบันทึก","Queued again":"เข้าคิวใหม่แล้ว","Plan saved":"บันทึกแผนแล้ว","Pick up to 5 APIs for one Dex.":"เลือก API ได้ไม่เกิน 5 รายการต่อ Dex","Pick up to 10 connections for one Dex.":"เลือกการเชื่อมต่อได้ไม่เกิน 10 รายการต่อ Dex","Notifications saved":"บันทึกการแจ้งเตือนแล้ว","Note added":"เพิ่มโน้ตแล้ว","Duplicated. The copy starts paused.":"ทำสำเนาแล้ว ตัวใหม่ยังพักอยู่","Dex created":"สร้าง Dex แล้ว","Could not update connections. Reload to check.":"อัปเดตการเชื่อมต่อไม่สำเร็จ โหลดหน้าใหม่เพื่อตรวจ","Could not save the key. Check the name and key, then try again.":"บันทึกคีย์ไม่สำเร็จ ตรวจชื่อกับคีย์แล้วลองอีกครั้ง","Could not remove the key.":"ลบคีย์ไม่สำเร็จ","Could not load connections.":"โหลดการเชื่อมต่อไม่สำเร็จ","Could not connect. Check your details and try again.":"เชื่อมต่อไม่สำเร็จ ตรวจข้อมูลแล้วลองอีกครั้ง","Connected":"เชื่อมต่อแล้ว","API saved":"บันทึก API แล้ว","Changes saved":"บันทึกการแก้ไขแล้ว","Task queued":"งานเข้าคิวแล้ว","The action failed. Check the thread.":"ทำไม่สำเร็จ ดูรายละเอียดในแชต","Approved":"อนุมัติแล้ว","Discarded":"ทิ้งแล้ว","Task started":"เริ่มงานแล้ว","Dismissed":"ซ่อนแล้ว","Imported. It starts paused.":"นำเข้าแล้ว ตัวใหม่ยังพักอยู่","Something went wrong.":"มีบางอย่างผิดพลาด ลองอีกครั้ง","Tasks":"งานของทีม","All":"ทั้งหมด","Mine":"ที่ฉันสั่ง","Lead's plan":"แผนของ Lead","Lead’s plan":"แผนของ Lead","Team job":"งานทีม","Needs you":"รอคุณ","Nothing urgent right now":"ตอนนี้ไม่มีเรื่องด่วน","Total estimate":"ประมาณรวม","Spent":"ใช้ไป","Start plan":"เริ่มตามแผน","Edit plan":"แก้แผน","Discard":"ไม่เอา","Raise cap":"เพิ่มเพดาน","Stop job":"หยุดงาน","Finished.":"เสร็จแล้ว","Stopped.":"หยุดแล้ว","Nothing suggested.":"ยังไม่มีเรื่องที่ทีมเสนอ","In progress":"กำลังทำ","Nothing running.":"ไม่มีงานที่กำลังทำ","Working":"กำลังทำ","Queued":"ต่อคิว","Waiting for budget":"รองบ","On a computer":"ทำบนคอม","Done":"เสร็จ","Failed":"ไม่สำเร็จ","Stopped":"หยุดแล้ว","Handed off":"ส่งต่อแล้ว","Picked up":"รับงานแล้ว","Watch live":"ดูสด","Daily cap (฿)":"เพดานต่อวัน (฿)","Preview":"ดูตัวอย่าง","Files:":"ไฟล์:","Share replay":"แชร์งานนี้","Review run":"ทบทวนงานนี้","Try again":"ลองใหม่","Start":"เริ่ม","Dismiss":"ไม่เอา","Not now":"ไว้ก่อน","Approve":"อนุมัติ","Publish":"เผยแพร่","Open preview":"เปิดดูตัวอย่าง","Send back with a note":"ส่งกลับพร้อมข้อความ","Approval needed":"ต้องให้คุณอนุมัติ","Ready to publish":"พร้อมเผยแพร่","Morning brief":"สรุปเช้านี้","Recent":"ล่าสุด","Your team":"ทีมของคุณ","Create":"ผลงาน","All Dexes":"Dex ทุกตัว","Web page":"หน้าเว็บ","Note":"โน้ต","Search":"ค้นหา","Computer":"คอมพิวเตอร์","My computer":"คอมของฉัน","Get the desktop app":"โหลดแอปคอม","Not available yet":"ยังใช้ไม่ได้","Open Code":"เปิด Code","Recent runs":"งานล่าสุดบนเครื่อง","Schedule":"ตารางเวลา","New schedule":"ตั้งเวลาใหม่","Bangkok time (UTC+7) · Up to 10 schedules across your Dexes":"เวลาไทย · ตั้งได้ 10 ตารางรวมทุก Dex","No schedules yet. Choose a task and a time for your Dex.":"ยังไม่มีตาราง เลือกงานกับเวลาให้ Dex ได้เลย","Run now":"ทำตอนนี้","Pause":"พัก","Resume":"ทำต่อ","Edit":"แก้","Delete":"ลบ","Active":"ทำงานอยู่","Paused":"พักอยู่","Resume this Dex to run tasks.":"ปลุก Dex ตัวนี้ก่อน งานจึงจะเริ่ม","Edit schedule":"แก้ตารางเวลา","Choose a Dex":"เลือก Dex","Title":"ชื่อ","What to do":"ให้ทำอะไร","Days":"วัน","Every day":"ทุกวัน","Weekdays":"จันทร์ถึงศุกร์","Pick days":"เลือกวัน","Sun":"อา","Mon":"จ","Tue":"อ","Wed":"พ","Thu":"พฤ","Fri":"ศ","Sat":"ส","Time in Bangkok (UTC+7)":"เวลาไทย","Create schedule":"ตั้งเวลา","Save changes":"บันทึก","Back":"กลับ","Spending":"ค่าใช้จ่าย","7 days":"7 วัน","30 days":"30 วัน","90 days":"90 วัน","Team spending in baht · Bangkok time":"ค่าใช้จ่ายของทีม หน่วยบาท เวลาไทย","Last 7 days":"7 วันล่าสุด","Last 30 days":"30 วันล่าสุด","Last 90 days":"90 วันล่าสุด","This month":"เดือนนี้","Projected month":"คาดว่าทั้งเดือน","Daily spending in baht, Bangkok time":"ค่าใช้จ่ายรายวัน หน่วยบาท","Hover or tap a day for the breakdown.":"ชี้หรือแตะวันเพื่อดูรายละเอียด","Daily budgets":"งบต่อวัน","Daily budget":"งบต่อวัน","Save":"บันทึก","Most expensive runs":"งานที่ใช้มากสุด","Notifications":"การแจ้งเตือน","No approvals waiting.":"ไม่มีเรื่องรออนุมัติ","New Dex":"Dex ตัวใหม่","More templates":"แบบสำเร็จเพิ่มเติม","Import a Dex card":"นำเข้าการ์ด Dex","Name":"ชื่อ","Goal":"หน้าที่","Watches":"เฝ้าดู","Website URL":"ลิงก์เว็บ","GitHub repo":"GitHub repo","Connected apps":"แอปที่เชื่อมไว้","Focus":"เรื่องที่ให้ดู","Rules":"กติกา","Does alone":"ทำเองได้เลย","Asks first":"ถามก่อนทุกครั้ง","Read code":"อ่านโค้ด","Read the site":"อ่านเว็บ","Run tests":"รันเทสต์","Open a branch":"เปิด branch","Open a draft PR":"เปิด PR ฉบับร่าง","Write a draft fix":"ร่างวิธีแก้","Build a preview":"ทำตัวอย่างให้ดู","Summarise":"สรุป","Merge":"Merge","Push to main":"Push ขึ้น main","Publish to the live site":"เผยแพร่ขึ้นเว็บจริง","Change a domain":"เปลี่ยนโดเมน","Send messages or email":"ส่งข้อความหรืออีเมล","Anything irreversible":"ทุกอย่างที่ย้อนไม่ได้","Model":"โมเดล","Check frequency":"ตรวจทุก","Create Dex":"สร้าง Dex","Every hour":"ทุกชั่วโมง","Every 3 hours":"ทุก 3 ชั่วโมง","Every 6 hours":"ทุก 6 ชั่วโมง","Once a day":"วันละครั้ง","Start from a template":"เริ่มจากแบบสำเร็จ","Or bring a Dex someone exported.":"หรือนำ Dex ที่คนอื่นส่งออกมาใช้","Dex card file":"ไฟล์การ์ด Dex","Or paste it":"หรือวางเนื้อหา","Import":"นำเข้า","Settings":"ตั้งค่า OpenDex","Push alerts and quiet hours":"แจ้งเตือนและช่วงเวลาเงียบ","Usage":"การใช้งาน","Spending and daily caps":"ค่าใช้จ่ายและงบต่อวัน","Job spending caps":"เพดานต่องาน","Approval":"การอนุมัติ","Hand-offs":"การส่งต่องาน","Today by Dex":"วันนี้แยกตาม Dex","How it is counted":"นับอย่างไร","Messages and tasks":"ข้อความและงาน","Model calls you asked for or a teammate handed over":"ทุกครั้งที่เรียกโมเดลตามที่คุณสั่งหรือเพื่อนในทีมส่งต่อ","Watching":"การเฝ้าดู","Website checks use no model":"ตรวจเว็บไม่ใช้โมเดล","Team jobs":"งานทีม","Each job stops at its cap and asks you":"ทุกงานหยุดเมื่อถึงเพดานแล้วถามคุณ","Approvals and alerts":"เรื่องรออนุมัติและเรื่องด่วน","Finished tasks":"งานที่เสร็จ","Failed tasks":"งานที่ไม่สำเร็จ","Quiet hours · Bangkok":"ช่วงเวลาเงียบ (เวลาไทย)","From":"ตั้งแต่","To":"ถึง","Only urgent and security approvals come through. Other updates arrive in one summary. Matching hours turn quiet hours off.":"ช่วงนี้ส่งเฉพาะเรื่องด่วนและเรื่องความปลอดภัย ที่เหลือรวมส่งครั้งเดียว ตั้งเวลาเท่ากัน = ปิดช่วงเงียบ","Send a test":"ลองส่ง","Shared replays":"ลิงก์ย้อนดูงาน","No shared replays.":"ยังไม่มีงานที่แชร์","Open Studio":"เปิด Studio","Edit basics":"แก้ข้อมูลหลัก","Duplicate":"ทำสำเนา","Export card":"ส่งออกเป็นการ์ด","Suggested instructions":"คำสั่งที่แนะนำ","Who takes this task?":"ให้ใครทำงานนี้","Message a Dex":"ส่งถึง Dex","Behavior":"นิสัยและวิธีทำงาน","Tools and APIs":"เครื่องมือและ API","Rules and memory":"กติกาและความจำ","Versions":"เวอร์ชัน","Test":"ทดสอบ","Export":"ส่งออก","Custom instructions":"คำสั่งเฉพาะตัว","Personality":"บุคลิก","Tone":"น้ำเสียง","Language":"ภาษา","Reply format":"รูปแบบคำตอบ","Helpers per run":"ผู้ช่วยต่องาน","Helper effort":"Effort ของผู้ช่วย","Check on its own":"ตรวจเองตามรอบ","Run reviews":"ทบทวนงาน","Review each run automatically":"ทบทวนทุกงานอัตโนมัติ","After each task, the Dex suggests up to 3 new instructions. Uses a little of its budget.":"จบงานแล้ว Dex เสนอคำสั่งใหม่ได้ถึง 3 ข้อ ใช้งบเล็กน้อย","Memory":"ความจำ","Remember notes between tasks":"จำโน้ตข้ามงาน","Up to 20 short notes you can read and edit under Rules and memory. The Dex also gets what Kyber remembers about you.":"โน้ตสั้นไม่เกิน 20 ข้อ อ่านและแก้ได้ที่ Rules and memory และ Dex ตัวนี้ได้อ่านเรื่องที่ Kyber จำเกี่ยวกับคุณด้วย","Welcome to OpenDex":"ยินดีต้อนรับสู่ OpenDex","Start with a ready team":"เริ่มด้วยทีมสำเร็จ","Or create one Dex":"หรือสร้าง Dex ทีละตัว","Add a task…":"เพิ่มงาน…","Message @ a Dex":"พิมพ์ @ชื่อ เพื่อสั่งงาน","Competitor news":"ข่าวคู่แข่ง","Summarize competitor news and link to the sources.":"สรุปข่าวคู่แข่งพร้อมลิงก์ที่มา","Default":"ค่าเริ่มต้น","auto":"อัตโนมัติ","Remove":"เอาออก","Close":"ปิด","Copied":"คัดลอกแล้ว","Copy link":"คัดลอกลิงก์","Full report":"รายงานเต็ม","Upcoming":"ที่จะถึง","Bangkok time":"เวลาไทย","Today":"วันนี้","No model":"ไม่มีโมเดล","This program is not supported":"ยังไม่รองรับโปรแกรมนี้","This account is not here any more":"บัญชีนี้ไม่อยู่ในคอมเครื่องนี้แล้ว","No terminal program was found on this computer":"คอมเครื่องนี้ไม่มีโปรแกรมเทอร์มินัล","Only Codex takes an API key here":"ใส่ API key ได้เฉพาะ Codex","Codex did not accept the key":"Codex ไม่รับคีย์นี้","Wait for the reset":"รอลิมิตรีเซ็ต","Decided.":"ตัดสินใจแล้ว","Waits for the reset.":"รอลิมิตรีเซ็ต","Goes on.":"ทำต่อแล้ว","Goes on with a Kyber model.":"ทำต่อด้วยโมเดล Kyber","The job was stopped.":"งานถูกหยุดไว้","This job was stopped.":"งานนี้ถูกหยุดไปแล้ว","This job is not waiting any more.":"งานนี้ทำต่อหรือหยุดไปแล้ว","The Dex was removed.":"Dex ตัวนี้ถูกลบไปแล้ว","Sign in again first, then press Try again.":"ล็อกอินใหม่ก่อน แล้วกดลองใหม่","Choose how to go on.":"เลือกว่าจะทำต่ออย่างไร","This model name cannot be used.":"ชื่อโมเดลนี้ใช้ไม่ได้","Too many checks. Try again in a few minutes.":"ตรวจถี่เกินไป ลองใหม่ในอีกไม่กี่นาที","Stopped by you.":"คุณกดหยุด"};
    const DN = { Sun: 'อา', Mon: 'จ', Tue: 'อ', Wed: 'พ', Thu: 'พฤ', Fri: 'ศ', Sat: 'ส' }, dn = x => x.replace(/Sun|Mon|Tue|Wed|Thu|Fri|Sat/g, m => DN[m]).replace(/, /g, ' ');
    const RE = [[/^No page (.+) in this work$/, 'งานนี้ไม่มีหน้า $1'], [/^Use (My computer|Kyber Cloud): /, (_, p) => p === 'My computer' ? 'ขอใช้คอมของคุณ: ' : 'ขอใช้ Kyber Cloud: '], [/^Every ((?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)(?:, \w{3})*) at (.+)$/, (_, d, t) => `ทุกวัน ${dn(d)} เวลา ${t}`], [/^Next Today (.+)$/, 'ครั้งต่อไป วันนี้ $1'], [/^Next Tomorrow (.+)$/, 'ครั้งต่อไป พรุ่งนี้ $1'], [/^Next ((?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)),? (.+)$/, (_, d, t) => `ครั้งต่อไป ${DN[d]} ${t}`], [/^Restored version (\d+)$/, 'ย้อนกลับเป็นเวอร์ชัน $1 แล้ว'], [/^Skipped · (.+)$/, 'ข้ามไป · $1'], [/^You have (\d+) Dexes, the most one account can have\..*$/, 'มี Dex ครบ $1 ตัวแล้ว ลบตัวที่ไม่ใช้จากเมนู ··· ก่อน'], [/^Could not create ([^.]+)\. (.*)$/, 'สร้าง $1 ไม่สำเร็จ $2'], [/^Imported\. Some parts need you: (.+)$/, 'นำเข้าแล้ว บางส่วนรอคุณตั้งค่า: $1'], [/^Suggested · (\d+)$/, 'ที่ทีมเสนอ · $1'], [/^Finished · (\d+)$/, 'เสร็จแล้ว · $1'], [/^Other finished runs · (\d+)$/, 'งานอื่นที่เสร็จแล้ว · $1'], [/^(\d+) runs?$/, '$1 งาน'], [/^Today · (.+) of (.+)$/, 'วันนี้ $1 จาก $2'], [/^Projection adds.*$/, 'คาดจากค่าเฉลี่ย 7 วันล่าสุด คูณจำนวนวันที่เหลือของเดือน'], [/^Plan limit used (.+) this period$/, 'รอบนี้ใช้ลิมิตแพลนไป $1'], [/^Today · All Dexes$/, 'วันนี้ · ทุกตัว'], [/^(.+) · version (\d+)$/, '$1 · เวอร์ชัน $2'], [/^Stops at (.+) for this job$/, 'หยุดเมื่อถึง $1'], [/^Message (.+)$/, 'สั่งงาน $1'], [/^Ask your Lead.*$/, 'สั่งงานใหญ่ให้ Lead เช่น ทำหน้าร้านเบเกอรี่หน้าเดียว'], [/^Back to (.+)$/, 'กลับไปหา $1'], [/^New Dex · (.+)$/, 'Dex ครบแล้ว · $1'], [/^(\d+) connected · Manage$/, 'เชื่อมแล้ว $1 · จัดการ'], [/^None yet · Manage$/, 'ยังไม่มี · จัดการ'], [/^(.+) · done$/, '$1 · เสร็จ'], [/^(.+) · failed$/, '$1 · ไม่สำเร็จ'], [/^(.+) · stopped$/, '$1 · หยุดแล้ว'], [/^A job can pass between Dexes at most (\d+) times$/, 'งานหนึ่งส่งต่อกันได้ไม่เกิน $1 ครั้ง'], [/^Next (.+)$/, 'ครั้งต่อไป $1'], [/^Made by (.+)$/, 'ทำโดย $1'], [/^Today (\d.+)$/, 'วันนี้ $1'], [/^Tomorrow (\d.+)$/, 'พรุ่งนี้ $1'], [/^Every day at (.+)$/, 'ทุกวัน เวลา $1'], [/^Every weekday at (.+)$/, 'จันทร์ถึงศุกร์ เวลา $1'], [/^(.+) is not installed on this computer yet$/, 'คอมเครื่องนี้ยังไม่มี $1'], [/^(.+) keeps one sign-in per computer user, so it can hold one account here$/, '$1 เก็บล็อกอินไว้ชุดเดียวต่อผู้ใช้คอมหนึ่งคน จึงมีได้บัญชีเดียวในเครื่องนี้'], [/^(.+) needs Node\.js\. Install it from nodejs\.org, then try again\.$/, '$1 ต้องใช้ Node.js ติดตั้งจาก nodejs.org แล้วลองใหม่'], [/^The limit of (.+) is full too\.$/, 'ลิมิตของ $1 ก็เต็มเหมือนกัน'], [/^The limit of (.+) is full$/, 'ลิมิตของ $1 เต็ม'], [/^(.+) is not on your computer any more\.?$/, '$1 ไม่อยู่ในคอมของคุณแล้ว'], [/^(.+) is not installed on your computer any more$/, 'คอมของคุณไม่มี $1 แล้ว'], [/^(.+) is not installed on your computer\. Install it first\.$/, 'คอมของคุณยังไม่มี $1 ติดตั้งก่อน'], [/^(.+) is still signed out\. Sign in on your computer first\.$/, '$1 ยังไม่ได้ล็อกอิน ล็อกอินบนคอมของคุณก่อน'], [/^(.+) is signed out$/, '$1 หลุดล็อกอิน'], [/^(.+) is paused\. Resume it first\.$/, '$1 พักอยู่ เปิดให้ทำงานก่อน'], [/^Read and accept the terms for (.+) accounts first\.$/, 'อ่านและยอมรับเงื่อนไขของบัญชี $1 ก่อน'], [/^Goes on with (?:(a Kyber model)|(.+ \([^()]+\))): (.+)$/, (_, k, a, t) => `ทำต่อด้วย${k ? 'โมเดล Kyber' : ' ' + a}: ${t}`], [/^Goes on: (.+)$/, 'ทำต่อ: $1'], [/^(Finished|Stopped|Failed) with (.+?): (.+)$/, (_, a, b, t) => `${{ Finished: 'ทำเสร็จด้วย', Stopped: 'หยุดงานของ', Failed: 'ทำไม่สำเร็จด้วย' }[a]} ${b}: ${t}`], [/^The limit of (.+?) is full: (.+)$/, 'ลิมิตของ $1 เต็ม: $2'], [/^(.+?) cannot be used: (.+)$/, 'ใช้ $1 ไม่ได้: $2'], [/^The Kyber app on your computer did not pick this up within (\d+) days\. Open the app on the computer that has this account, then ask again\.$/, 'แอป Kyber ในคอมไม่ได้รับงานนี้ภายใน $1 วัน เปิดแอปบนเครื่องที่มีบัญชีนี้แล้วสั่งใหม่'], [/^(\d+) files? changed: (.+?)(?: and (\d+) more)?\.$/, (_, n, f, m) => `แก้ ${n} ไฟล์: ${f}${m ? ` และอีก ${m} ไฟล์` : ''}`], [/^Files: (.+?)(?: and (\d+) more)?\.$/, (_, f, m) => `ไฟล์: ${f}${m ? ` และอีก ${m} ไฟล์` : ''}`], [/^Not kept because of the size limit \((\d+) files, 300 KB each, 1\.2 MB together\): (.+?)(?: and (\d+) more)?\.$/, (_, n, f, m) => `ไม่ได้เก็บเพราะเกินขนาด (ไม่เกิน ${n} ไฟล์ ไฟล์ละ 300 KB รวม 1.2 MB): ${f}${m ? ` และอีก ${m} ไฟล์` : ''}`], [/^Image: (.+)$/, 'รูป: $1'], [/^Goes on with (.+)\.$/, 'ทำต่อด้วย $1'], [/^(.+) stopped and waits for you$/, '$1 หยุดและรอคุณ'], [/^(.+) stopped in the middle of "(.+)"\. What it made so far is kept\. Choose how to go on\.$/, '$1 หยุดกลางงาน “$2” ของที่ทำแล้วยังอยู่ครบ เลือกว่าจะทำต่ออย่างไร'], [/^(.+) has not started "(.+)" yet\. Choose how to go on\.$/, '$1 ยังไม่ได้เริ่มงาน “$2” เลือกว่าจะทำต่ออย่างไร'], [/^Choose another way to go on\. (.+) waits with "(.+)"\.$/, 'เลือกทางอื่นเพื่อทำต่อ $1 รออยู่กับงาน “$2”'], [/^Install it again, then press Try again\. (.+) waits with "(.+)"\.$/, 'ติดตั้งใหม่ แล้วกดลองใหม่ $1 รออยู่กับงาน “$2”'], [/^Sign in again in the Kyber app on your computer, then press Try again\. (.+) waits with "(.+)"\.$/, 'ล็อกอินในแอป Kyber บนคอมของคุณ แล้วกดลองใหม่ $1 รออยู่กับงาน “$2”']];
    const say = s => { const t = s.trim(); if (!t || !/[a-z]/i.test(t)) return s; if (Object.hasOwn(TH, t)) return s.replace(t, TH[t]); for (const [re, to] of RE) if (re.test(t)) return s.replace(t, t.replace(re, to)); return s; }; thai = say;
    const own = '.mine,.prose,.evidence,.diff,.mate,.crewin,.by,.aaMine,textarea,code,pre,style,.templates b,.carousel b';
    const walk = n => { if (n.nodeType === 3) { if (!n.parentElement?.closest(own)) { const v = say(n.data); if (v !== n.data) n.data = v; } return; } if (n.nodeType !== 1 || n.matches('style,svg,canvas')) return; for (const el of [n, ...n.querySelectorAll('[placeholder]')]) if (el.placeholder) el.placeholder = say(el.placeholder); const w = document.createTreeWalker(n, 4), ts = []; while (w.nextNode()) ts.push(w.currentNode); ts.forEach(walk); };
    new MutationObserver(ms => { for (const m of ms) if (m.type === 'attributes') { const v = say(m.target.placeholder || ''); if (v !== m.target.placeholder) m.target.placeholder = v; } else m.addedNodes.forEach(walk); }).observe(r, { childList: true, subtree: true, attributes: true, attributeFilter: ['placeholder'] });
  }
  let thai = null, sr = null;
  const tell = (m, ...a) => toast(thai ? thai(String(m)) : m, ...a); // ข้อความสั้นขึ้นนอกกรอบของ Dex จึงแปลตรงนี้
  function shell() { sr = dexFrame(); if (UI1 && window.LANG !== 'en') speakThai(sr); }
  const $w = s => sr?.querySelector(s), html = (s, v) => { const el = $w(s); if (el) { el.innerHTML = v; if (v.includes('data-aa=')) DXA.tick(el, Date.now()); } }; // <time data-aa> = เวลาที่เดินเอง (dexaccts.js)
  const drawn = {}, once = (s, v) => { if (drawn[s] === v && $w(s)?.firstChild) return; drawn[s] = v; html(s, v); }; // หน้าตาเหมือนเดิม = ไม่วาดซ้ำ (รอบเช็กงานทุก 3.5 วิ ใบหน้าจึงขยับต่อเนื่อง และโฟกัสไม่หลุด)
  const app = () => $w('.app'), dlg = () => $w('dialog');

  function intro() {
    const clips = [['plan', 'A Lead plans the job'], ['subs', 'Helpers build in parallel'], ['site', 'Publish a real site']];
    sr.innerHTML = `<style>${DEX_CSS + (UI1 ? DEX_V1 : '')}</style><svg style="position:absolute;width:0;height:0" aria-hidden="true">${DEX_LOGO}</svg>
      <div class="intro" role="main"><a href="/chat" aria-label="Kyber home">${logo}</a>
      <h1>OpenDex is your AI team</h1><p>A Lead plans the job, helpers split the work and run in parallel, and Kyber assembles the result for you to approve.</p>
      <div class="actions">${D.paid ? '<span>OpenDex is not available on your account yet. <a href="/support">Support</a></span>' : '<a class="primary" href="/plans">Upgrade to use OpenDex</a>'}
        ${D.demo_replay ? `<a href="${esc(D.demo_replay)}">Watch a real run</a>` : ''}<a href="/dex/gallery">See sites made with OpenDex</a></div>
      <div class="clips">${clips.map(([key, caption]) => `<figure><video playsinline muted loop preload="none" controls aria-label="${caption}" poster="/vid/opendex-${key}.jpg" src="/vid/opendex-${key}.mp4"></video><figcaption>${caption}</figcaption></figure>`).join('')}</div></div>`;
    const videos = sr.querySelectorAll('video'), hover = matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
    for (const video of videos) {
      video.onmouseenter = () => { if (hover.matches && video.muted) video.play().catch(() => {}); };
      video.onmouseleave = () => { if (video.muted) video.pause(); };
      video.onplay = () => { for (const other of videos) if (other !== video) other.pause(); };
    }
  }

  function sidebar() {
    if (UI1) return sideV1();
    const row = id => { const d = dexOf(id); return btn('pick:' + id, '', mark(id, d ? moodOf(d) : '') + `<span class="grow"><b>${name(id)}</b><small>${id < 0 ? 'Combined feed' : esc(capped(d) ? "Over today's cap" : busyDex(d) ? 'Working' : d.status)}</small>${id < 0 ? '' : `<small class="model">${esc(brain(d))}</small>`}</span>` + (id >= 0 && waitingFor(id) ? '<i class="dot" aria-label="Needs you"></i>' : ''), 'wide ' + (id === cur && !pageV ? 'on' : '')); };
    once('aside', brand + `<nav>${D.dexes.length ? row(-1) + '<h2 class="small">Your Dexes</h2>' + order().map(d => row(d.id)).join('') : ''}</nav>`
      + btn('inbox', 'select', '<span class="grow">Inbox</span><span id="needs">' + (pending?.needs || '') + '</span>', 'wide' + (pageV === 'inbox' ? ' on' : ''))
      + btn('spending', 'grid', 'Spending', 'wide' + (pageV === 'spending' ? ' on' : '')) + btn('team:Accounts', 'plug', L4('บัญชี AI', 'AI accounts'), 'wide' + (tab === 'Accounts' && !pageV ? ' on' : '')) + btn('replays', 'clock', 'Shared replays', 'wide') + btn('shareteam', 'copy', 'Share team', 'wide') + (D.dexes.length < D.max ? btn('new', 'plus', 'New Dex', 'wide new') : btn('newmax', 'plus', `New Dex · ${D.dexes.length}/${D.max}`, 'wide new')) + btn('settings', '', `<span class="avatar">${esc((me.name || me.email || '?').slice(0, 2).toUpperCase())}</span><span class="grow">${esc(me.name || me.email.split('@')[0])}<small>Settings</small></span>` + icon('more'), 'wide account'));
  }
  // ---------- หน้าตา V1: เกาะซ้าย แคปซูลบน หน้าเริ่มงานที่มีโฮโลแกรม และแผงของ Dex แต่ละตัว (CSS คือ DEX_V1 · ปุ่มใช้ data-act ชุดเดิมทั้งหมด) ----------
  const stText = d => capped(d) ? L4('ถึงเพดานวันนี้', "Over today's cap") : busyDex(d) ? L4('กำลังทำ', 'Working') : waitingFor(d.id) ? L4('รอคุณ', 'Waiting for you') : ({ Ready: L4('พร้อม', 'Ready'), Working: L4('กำลังทำ', 'Working'), 'Waiting for you': L4('รอคุณ', 'Waiting for you'), Paused: L4('พักอยู่', 'Paused'), 'Run failed': L4('ติดปัญหา', 'Run failed') })[d.status] || esc(d.status);
  const hot = d => waitingFor(d.id) || d.status === 'Waiting for you' || capped(d), plansDue = () => (D?.jobs || []).filter(j => j.status === 'planned' || (j.status === 'stopped' && j.note === 'cap')), needN = () => +(pending?.needs || 0) + plansDue().length + loose().length, leadId = () => order()[0]?.id ?? -1;
  const teamDay = () => [D.dexes.reduce((a, x) => a + x.spent, 0), D.dexes.filter(x => x.active).reduce((a, x) => a + x.budget, 0)];
  const fire = act => { const b = document.createElement('button'); b.hidden = true; b.dataset.act = act; sr.append(b); b.click(); b.remove(); }; // แผงแก้วอยู่นอก Shadow DOM: ส่งต่อให้ตัวรับคลิกตัวเดิม
  const itm = (a, i, t, cls = '', end = '') => `<button type="button" class="v-it ${cls}" data-act="${a}">${V1.icon(i)}<span class="tx">${t}</span>${end}</button>`;
  function sideV1() {
    const at = (t, p) => pageV ? pageV === p : !start && cur < 0 && tab === t, n = needN(), dot = n ? '<i class="dot"></i>' : '';
    const row = d => `<button type="button" class="v-it mate${d.id === cur && !pageV && !start ? ' on' : ''}" data-act="pick:${d.id}">${mark(d.id, moodOf(d))}<span class="tx">${name(d.id)}<small class="${hot(d) ? 'hot' : ''}${d.acct ? ' aaWhen' : ''}">${d.acct ? `<span>${stText(d)}</span> <span class="aaMine">${esc(brain(d))}</span>` : stText(d)}</small></span>${busyDex(d) ? lights(d) : hot(d) ? '<i class="dot" aria-label="Needs you"></i>' : ''}</button>`;
    const trio = (t, i, l, b = '') => `<button type="button" class="${at(t) ? 'on' : ''}" data-act="team:${t}">${V1.icon(i)}${b}<span>${l}</span></button>`, some = D.dexes.length;
    once('aside', V1.plate(24) + `<div class="sidein"><div class="shead"><button type="button" class="v-rb" data-act="drawer" aria-label="${L4('ปิดเมนู', 'Close menu')}">${V1.icon('side')}</button><a href="/chat" aria-label="Kyber home">${logo}<b>Kyber</b></a><button type="button" class="v-rb" data-act="find" aria-label="${L4('ค้นหา', 'Search')}">${V1.icon('search')}</button></div>
      <nav class="list">${typeof Work === 'object' ? (h => h && `<div class="yw">${h}</div>`)(Work.html(r => r.src !== 'dex')) : ''}<a class="v-it" href="/chat">${V1.icon('msg')}<span class="tx">Chat</span></a><a class="v-it" href="/code">${V1.icon('code')}<span class="tx">Code</span></a><a class="v-it on" href="/dex" aria-current="page">${V1.icon('users')}<span class="tx">Dex</span></a><div class="v-sep"></div>
      ${some ? itm('start', 'plus', L4('งานใหม่', 'New job'), start && !pageV ? 'on' : '') + `<div class="trio">${trio('Tasks', 'check', L4('งาน', 'Tasks'), dot)}${trio('Create', 'layers', L4('ผลงาน', 'Created'))}${trio('Schedule', 'clock', L4('ตารางเวลา', 'Schedule'))}</div><h2 class="v-lbl">${L4('ทีม', 'Your Dexes')}</h2>` + order().map(row).join('') : ''}
      ${itm(some < D.max ? 'new' : 'newmax', 'plus', some < D.max ? L4('เพิ่ม Dex', 'New Dex') : `New Dex · ${some}/${D.max}`, pageV === 'new' ? 'on' : '')}<div class="v-sep"></div>
      ${some ? itm('pick:-1', 'msg', L4('ข้อความทั้งหมด', 'All Dexes'), at('Chat') ? 'on' : '') : ''}${itm('inbox', 'inbox', L4('เรื่องที่รอคุณ', 'Inbox'), pageV === 'inbox' ? 'on' : '', `<span id="needs">${n || ''}</span>`)}${itm('spending', 'wallet', L4('ค่าใช้จ่าย', 'Spending'), pageV === 'spending' ? 'on' : '')}${itm('team:Computer', 'laptop', L4('คอมพิวเตอร์', 'Computer'), at('Computer') ? 'on' : '')}${itm('team:Accounts', 'terminal', L4('บัญชี AI', 'AI accounts'), at('Accounts') ? 'on' : '')}${itm('replays', 'play', L4('ลิงก์ย้อนดูงาน', 'Shared replays'))}${itm('shareteam', 'share', L4('แชร์ทีม', 'Share team'))}</nav>
      <button type="button" class="v-it who" data-act="settings"><span class="v-av">${esc((me.name || me.email || '?').slice(0, 1).toUpperCase())}</span><span class="tx">${esc(me.name || me.email.split('@')[0])}<small>${esc(me.plan?.name || '')} · ${L4('ตั้งค่า OpenDex', 'OpenDex settings')}</small></span></button></div>`);
    DOTS.mount($w('aside'));
    if (!workOn && !window.DEMO) { workOn = true; addEventListener('kyber-work', () => { if ($w('aside') && D?.allowed) sideV1(); }); (typeof Work === 'object' ? Promise.resolve() : loadOnce('/work.js')).then(() => Work.start()).catch(() => {}); } // งานของคุณจากแชต Code และ Cloud
  }
  let workOn = false;
  function headV1(d) { // แคปซูลบน = Dex ที่คุยอยู่ (แตะแล้วแผงของตัวนั้นงอกลงมา) · ปุ่มกลมขวา = ลิมิตและเรื่องของทีม
    once('#title', d && !['spending', 'inbox', 'usage', 'welcome', 'new'].includes(pageV) ? `<button type="button" class="v-isle v-cap2" data-act="mate" aria-label="${esc(d.name)}">${V1.plate()}${mark(d.id, moodOf(d))}<b>${name(d.id)}</b><span class="chip2">${esc(brain(d))}</span></button>` : '');
    if (!$w('#dxring')) html('#hright', `<button type="button" id="dxring" class="v-isle v-rnd v-ring" data-act="ring" aria-label="${L4('ลิมิตและทีม', 'Limit and team')}">${V1.ringHTML()}</button>`);
  }
  const hello = d => d.role === 'lead' ? L4('ให้ทีมทำอะไรดี?', 'What should the team do?') : isWriter(d) ? hint(d) : L4(`ให้ ${esc(d.name)} ทำอะไรดี?`, `What should ${esc(d.name)} do?`);
  function startPage() {
    const d = dexOf(cur), [spent, cap] = teamDay(), n = needN(); if (!d) return skel;
    return `<section class="hello"><canvas id="face" aria-hidden="true"></canvas><h1 id="hi">${hello(d)}</h1><div class="pills"><button type="button" data-act="spending">${V1.icon('wallet', 18)}<span>${L4('วันนี้ใช้', 'Today')} <b>${money(spent)}</b> ${L4('จาก', 'of')} ${money(cap)}</span></button>${n ? `<button type="button" data-act="inbox">${V1.icon('bell', 18)}<span><b>${n}</b> ${L4('เรื่องรอคุณ', n === 1 ? 'thing needs you' : 'things need you')}</span></button>` : ''}</div></section>`;
  }
  const crew = () => `<div class="crew v-isle">${V1.plate()}<div class="crewin" role="group" aria-label="${L4('ทีม', 'Team')}">${order().map(d => `<button type="button" data-act="who:${d.id}" aria-pressed="${d.id === cur}">${mark(d.id, moodOf(d))}${hot(d) ? '<i class="dot"></i>' : ''}<b>${name(d.id)}</b><small class="${hot(d) ? 'hot' : ''}">${stText(d)}</small></button>`).join('')}${D.dexes.length < D.max ? `<button type="button" class="add" data-act="new"><span class="mark">${V1.icon('plus', 22)}</span><b>${L4('เพิ่ม', 'Add')}</b><small>Dex</small></button>` : ''}</div></div>`;
  let hol = null, lit = null, rimOf = null, way = 1;
  const eyes = () => { const s = performance.now() / 1000; return s % 4.7 < .14 ? 'shut' : s % 9 < 1.1 ? 'L' : s % 9 > 4 && s % 9 < 5.1 ? 'R' : 'open'; };
  const figOf = d => `face:${d.glyph}:${d.color}`;
  function paintV1() { // หลังวาดหน้า: โฮโลแกรมของ Dex ฉากแสงจากช่องพิมพ์ และแผ่นแก้วใหม่
    const f = $w('#compose'), g = $w('.glow'), b = $w('#builder'), sample = $w('#sample'); let c = $w('#face'), d = dexOf(cur) || (pageV === 'inbox' && (D?.dexes?.find(x => x.role === 'lead') || D?.dexes?.[0])), key = d && figOf(d);
    app().classList.toggle('start', start && !pageV); app().classList.toggle('talk', !start && !pageV && tab === 'Chat'); app().classList.toggle('board', !start && !pageV && tab === 'Tasks' && taskView === 3);
    if (b && sample) { c = $w('#faceNew'); key = `face:${b.elements.glyph.value}:${b.elements.color.value}`; if (!c) { sample.insertAdjacentHTML('beforebegin', '<canvas id="faceNew" aria-hidden="true"></canvas>'); c = $w('#faceNew'); } }
    if (c && key) { if (hol?.cv !== c) hol = { cv: c, key, h: V1.holo(c, key, { get y() { return c.clientHeight * .5; }, get size() { return Math.min((c.clientHeight - 28) / 1.5 * .74, 190); }, power: .7, eyes }) }; else if (hol.key !== key) { hol.key = key; hol.h.show(key, way); } }
    if (start && !pageV && f && g) { if (lit !== f || !g.firstChild) { lit = f; V1.glow(g, f, [$w('#hi'), $w('.pills')], .62); } } else if (g?.firstChild) { g.innerHTML = ''; lit = null; }
    if (f && !(start && !pageV) && !f.querySelector('.v-rim')) rimOf = V1.rim(f); if (f && rimOf) rimOf.work(!!thread.busy && !start && tab === 'Chat');
    { const dk = $w('#dock'); if (dk && !dk._ro) { dk._ro = new ResizeObserver(() => requestAnimationFrame(() => { if (dk.offsetHeight) app()?.style.setProperty('--v-dockh', dk.offsetHeight + 'px'); })); dk._ro.observe(dk); } } // ที่ว่างท้ายเธรดเท่าความสูงจริงของช่องพิมพ์
    figs(); V1.scan();
  }
  // แผงของ Dex หนึ่งตัว: หน้าโฮโลแกรม งบต่อวัน โมเดล และทางไปทุกเรื่องของตัวนั้น
  function matePanel(btn) {
    let id = cur, h = null, p = null;
    const caps = d => [...new Set([20, 40, 80, 150, 300, d.budget])].sort((a, b) => a - b);
    const body = () => { const d = dexOf(id); return `<h2>${esc(d.name)}</h2><p>${esc(d.goal)}</p><div class="v-mcap"><b>${L4('งบต่อวัน', 'Daily budget')}</b><span>${L4('วันนี้ใช้ไป', 'Used today')} ${money(d.spent)}</span></div>${V1.bar(d.budget ? d.spent / d.budget : 0)}<div class="v-caps" role="group" aria-label="${L4('งบต่อวัน', 'Daily budget')}">${caps(d).map(n => `<button type="button" data-cap="${n}" aria-pressed="${n === d.budget}">฿${n}</button>`).join('')}</div>
      ${V1.item('studio:' + d.id, 'settings', esc(brain(d)), d.acct ? d.acct.gone ? L4('เลือกโมเดลหรือบัญชีใหม่', 'Choose another model or account') : d.acct.st === 'out' || d.acct.st === 'missing' ? L4('บัญชีนี้ยังไม่ได้ล็อกอิน', 'This account is signed out') : d.acct.online === false ? L4('คอมที่มีบัญชีนี้ปิดอยู่', 'The computer with this account is off') : L4('บัญชี AI บนคอมของคุณ', 'AI account on your computer') : L4('โมเดล หน้าที่ และกติกา', 'Model, role and rules'), V1.icon('right', 18))}<div class="v-quad">${[['Tasks', 'check', L4('งาน', 'Tasks')], ['Create', 'layers', L4('ผลงาน', 'Created')], ['Schedule', 'clock', L4('เวลา', 'Schedule')], ['Computer', 'laptop', L4('คอม', 'Computer')]].map(([t, i, l]) => `<button type="button" data-v="tab:${t}">${V1.icon(i)}${l}</button>`).join('')}</div>${V1.item('dexmenu', 'dots', L4('ตัวเลือกเพิ่มเติม', 'More options'))}`; };
    const crewP = () => `<div class="v-mcrew">${order().map(d => `<button type="button" data-id="${d.id}" aria-pressed="${d.id === id}" aria-label="${esc(d.name)}"><span class="v-face">${bot(d.glyph, d.color, 'still')}</span></button>`).join('')}</div>`;
    V1.open(btn, { w: 412, align: 'center', cover: true, cls: 'v-matep', label: name(cur), html: `<button type="button" class="v-rb v-mx" aria-label="${L4('ปิด', 'Close')}">${V1.icon('x')}</button><canvas class="v-mface" aria-hidden="true"></canvas><div class="v-scroll v-mbody">${body()}</div>${crewP()}`, bind(panel, api1) {
      p = panel; const cv = panel.querySelector('canvas'); h = V1.holo(cv, figOf(dexOf(id)), { y: 84, size: 128, power: .74, eyes });
      panel.addEventListener('click', async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.classList.contains('v-mx')) return api1.close();
        if (b.dataset.id) { const to = +b.dataset.id, w2 = order().findIndex(d => d.id === to) >= order().findIndex(d => d.id === id) ? 1 : -1; id = to; h.show(figOf(dexOf(id)), w2); p.querySelector('.v-mbody').innerHTML = body(); p.querySelectorAll('[data-id]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.id === id)); return; }
        if (b.dataset.cap) { const d = dexOf(id), was = d.budget; d.budget = +b.dataset.cap; p.querySelector('.v-mbody').innerHTML = body(); try { await api('/dex/' + id, { method: 'PUT', body: { budget: d.budget } }); tell(L4('บันทึกงบแล้ว', 'Daily budget saved')); load(true); } catch (x) { d.budget = was; tell(x.message, 'bad'); if (p.isConnected) p.querySelector('.v-mbody').innerHTML = body(); } return; }
        if (b.dataset.v) { const v = b.dataset.v; api1.close(); if (id !== cur) cur = id; start = false; fire(v); }
      });
    } });
  }
  function ringV1(btn) {
    V1.ring(btn, () => { const [s, c] = teamDay(), top = Math.max(1, ...D.dexes.map(d => d.budget)), n = needN(); return { html: `<div class="v-lbl">${L4('งบทีมวันนี้', 'Team budget today')}</div><div class="v-tday"><b>${money(s)}</b> ${L4('จาก', 'of')} ${money(c)}</div>${V1.bar(c ? s / c : 0)}<div class="v-tuse">${order().map(d => `<button type="button" class="v-it" data-v="pick:${d.id}"><span class="v-face">${bot(d.glyph, d.color, 'still')}</span><span class="tx">${name(d.id)}</span><span class="end">${money(d.spent)} / ${money(d.budget)}</span></button>`).join('')}</div>${V1.item('inbox', 'inbox', L4('เรื่องที่รอคุณ', 'Needs you'), '', n ? String(n) : '')}${V1.item('spending', 'wallet', L4('ค่าใช้จ่ายของทีม', 'Team spending'))}${V1.item('settings', 'settings', L4('ตั้งค่า OpenDex', 'OpenDex settings'))}`, act: (v, a) => { a?.close?.(); fire(v); } }; });
  }
  // สัปดาห์ของตารางเวลา: หนึ่งช่องไฟ = 30 นาที สีของ Dex ที่ทำ
  function weekField(rows) {
    const act = rows.filter(s => s.active && dexOf(s.dex_id)); if (!act.length) return '';
    const D7 = [1, 2, 3, 4, 5, 6, 0], dn = L4('จ อ พ พฤ ศ ส อา', 'Mon Tue Wed Thu Fri Sat Sun').split(' '), W = 48, now = new Date(Date.now() + 7 * 36e5), nd = D7.indexOf(now.getUTCDay()), nx = now.getUTCHours() * 2 + (now.getUTCMinutes() >= 30 ? 1 : 0), dark = document.documentElement.dataset.theme === 'dark';
    const has = (s, k) => s.days === 'daily' || (s.days === 'weekdays' ? k > 0 && k < 6 : s.days.split(',').includes(schedDays[k])); let out = '';
    D7.forEach((k, r) => { for (let i = 0; i < W; i++) for (let j = 0; j < 2; j++) { const s = act.find(s => has(s, k) && (x => i >= x && i < x + 2)(s.hour * 2 + (s.minute >= 30 ? 1 : 0))), d = s && dexOf(s.dex_id), t = d && DOTS.toneOf(d.color); out += `<rect x="${i * 10}" y="${r * 26 + j * 10}" width="8" height="8"${s ? ` fill="${dark ? t : DOTS.inkOf(t)}"` : r === nd && i === nx ? ' class="nowc"' : ''}/>`; } });
    return `<figure class="week" aria-label="${L4('ตารางของสัปดาห์', 'The week')}"><div class="wdays">${dn.map(x => `<span>${x}</span>`).join('')}</div><svg viewBox="0 0 ${W * 10 - 2} ${7 * 26 - 8}" aria-hidden="true">${out}</svg><div class="wh"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></figure>`;
  }
  function up(b) { return typeof isAway === 'function' && isAway(b); } function down(b) { if (typeof toEnd === 'function') toEnd(b); else b.scrollTop = b.scrollHeight; } // เลื่อนขึ้นไปอ่านเอง = หยุดตามข้อความใหม่ (followEnd ใน app.js)
  function render(keep = false) {
    const sc = $w('#scroll'), y = sc?.scrollTop || 0, atEnd = !!sc && !up(sc) && sc.scrollHeight - y - sc.clientHeight < 80; // อยู่ท้ายเธรด = ตามข้อความใหม่
    sidebar();
    if (!D.dexes.length && !pageV && tab !== 'Accounts') pageV = 'welcome'; else if (D.dexes.length && pageV === 'welcome') pageV = '';
    const d = cur >= 0 ? dexOf(cur) : null;
    if (cur >= 0 && !d) cur = -1;
    if (UI1) headV1(d); else once('#title', pageV ? logo + ' OpenDex' : mark(cur, d ? moodOf(d) : '') + '<span>' + name(cur) + (d ? '<small>' + esc(brain(d)) + '</small>' : '') + '</span>');
    $w('#tabs').hidden = UI1 || !!pageV;
    if (!UI1) html('#tabs', ['Chat', 'Tasks', 'Create', 'Computer', 'Schedule'].map((t, i) => btn('tab:' + t, ['chat', 'select', 'copy', 'computer', 'clock'][i], t, t === tab ? 'chosen' : '')).join(''));
    if (!UI1) html('#hright', (d && !pageV ? btn('dexmenu', 'more', '', '', 'Dex options') : '') + btn('theme', document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', '', '', 'Toggle theme'));
    const spent = d ? d.spent : D.dexes.reduce((a, x) => a + x.spent, 0), cap = d ? d.budget : D.dexes.filter(x => x.active).reduce((a, x) => a + x.budget, 0);
    $w('#meter').hidden = UI1 || !!pageV || tab !== 'Chat';
    html('#meter', track(spent, cap) + money(spent) + ' of ' + money(cap) + ' today');
    if (UI1 && start && !pageV) once('#page', startPage()); else if (tab === 'Tasks' && taskView === 3 && !pageV) { if (drawn['#page'] !== 'board' + cur || !$w('#board')) { drawn['#page'] = 'board' + cur; bdAll = false; html('#page', boardShell()); } paintBoard(); if (!bdT) boardLook(); } else if (tab === 'Accounts' && !pageV) paintAccts(); else { delete drawn['#page']; html('#page', pageV ? { welcome, new: builder, usage, spending, studio, inbox }[pageV]() : { Chat: chat, Tasks: tasks, Create: create, Computer: computer, Schedule: schedulePage }[tab]()); }
    if (pageV === 'spending') loadCosts();
    DOTS.mount($w('#page'));
    if ($w('#studioConnections')) studioConnections($w('#studioConnections'));
    if ($w('#studioKeys') && S.keys && S.apis) studioKeys($w('#studioKeys'));
    const dockHtml = pageV || ['Create', 'Computer', 'Schedule', 'Accounts'].includes(tab) ? '' : composer(), dock = $w('#dock');
    // รอบเช็กงาน (ทุก 3.5 วิ) ห้ามสร้างช่องพิมพ์ใหม่ถ้าหน้าตาเหมือนเดิม: เดิมเคอร์เซอร์เด้งไปต้นบรรทัด ข้อความที่พิมพ์ต่อไปอยู่ข้างหน้า
    if (!(keep && $w('#keyFix') && !pageV && ['Chat','Tasks'].includes(tab))) {
      const box = dock?.dataset.sig === dockHtml && $w('#compose textarea'); // draft ตามช่องพิมพ์ทุกตัวอักษร: เขียนทับเฉพาะตอนต่างกัน (เช่นส่งแล้วล้าง)
      const live = !box && $w('#compose textarea'), typing = live && live.getRootNode().activeElement === live && dockHtml.includes('id="compose"');
      if (box) { if (box.value !== draft) box.value = draft; }
      else if (typing) { // กำลังพิมพ์อยู่แต่ป้ายในช่องเปลี่ยน: แก้ป้ายในที่เดิม ไม่สร้างช่องใหม่
        const t = document.createElement('template'); t.innerHTML = dockHtml; const ni = t.content.querySelector('#compose textarea');
        for (const a of ['placeholder', 'aria-label']) live.setAttribute(a, ni.getAttribute(a));
        if (live.value !== draft) live.value = draft;
        dock.dataset.sig = dockHtml;
      } else { html('#dock', dockHtml); if (dock) dock.dataset.sig = dockHtml; if ($w('#compose textarea')) $w('#compose textarea').value = draft; }
    }
    dockParts(); if (UI1) paintV1();
    if (sc) { const talk = tab === 'Chat' && !pageV; if (talk && (!keep || atEnd)) down(sc); else { if (!talk && typeof AWAY !== 'undefined') AWAY.delete(sc); sc.scrollTop = keep ? y : 0; } }
  }

  // ---------- งานเขียน: นิยายเป็นตอน แปลและเขียนใหม่ ตัวละคร (ฝั่งเซิร์ฟเวอร์ src/dexwrite.js) ----------
  const TAKES = { writer: [80000, 80000], translator: [120000, 160000], character: [8000, 0] }, takes = d => TAKES[d?.role] || [8000, 40000]; // [ข้อความ, ไฟล์แนบ] ต่อครั้ง ตรงกับ takes() ฝั่งเซิร์ฟเวอร์
  const isWriter = d => !!TAKES[d?.role], num = n => (+n || 0).toLocaleString('en-US'), chars = n => num(n) + L4(' ตัวอักษร', ' characters');
  const prose = s => `<div class="prose">${md(String(s || '').replace(/^```(?:chart|mermaid)\b.*$/gm, '```text'))}</div>`, liveTask = t => ['queued', 'working'].includes(t.status) && !t.held;
  const partly = w => !!w?.parts && w.done < w.parts, partsText = w => L4(`เสร็จ ${w.done} จาก ${w.parts} ท่อน`, `${w.done} of ${w.parts} parts done`);
  const workName = w => (w.kind === 'chapter' ? L4('ตอนที่ ', 'Chapter ') + w.n + ': ' : '') + w.title;
  const workKind = w => ({ chapter: L4('ตอนของนิยาย', 'Chapter'), translation: L4('ฉบับเต็ม', 'Full text'), report: L4('รายงาน', 'Report') })[w.kind] || L4('งานเขียน', 'Text');
  let story = null, storyAsk = ''; // ความจำและรายชื่อตอนของ Dex ที่เปิดอยู่
  const lastChapter = id => story?.id === id ? story.chapters.at(-1)?.n || 0 : 0;
  async function loadStory(id, force = false) {
    const key = id + ':' + thread.msgs.at(-1)?.id + ':' + D.tasks.filter(t => t.dex_id === id).map(t => t.id + t.status).join();
    if (!force && storyAsk === key) return story;
    storyAsk = key; const r = await api('/dex/' + id + '/story').catch(() => null); if (!r || (cur !== id && !force)) return null;
    story = { ...r, id }; if (cur === id && tab === 'Chat' && !pageV) render(true); return story;
  }
  function workCard(id, w, lead = '') {
    const t = D.tasks.find(t => t.id === id), now = w.kind === 'chapter' && story?.chapters.find(c => c.n === w.n && story.id === t?.dex_id);
    const state = t?.status === 'stopped' && !w.parts ? L4('ทิ้งแล้ว', 'discarded') : now && now.task_id !== id ? L4('ฉบับก่อน', 'earlier version') : '';
    return `<button type="button" class="work" data-act="read:${id}"><b>${esc(workName(w))}</b>${lead ? `<span class="workLead">${esc(lead)}</span>` : ''}<span class="workFoot"><small>${partly(w) ? partsText(w) : chars(w.chars)}${state ? ' · ' + state : ''}</small><span class="accent">${L4('อ่านเต็มฉบับ', 'Read it')}${icon('next')}</span></span></button>`;
  }
  // ข้อความสดในเธรด: ถามเฉพาะงานที่กำลังเขียน (เบากว่าโหลดทั้งหน้า) จบแล้วค่อยโหลดผลจริง
  let live = { id: 0, tail: '', chars: 0 }, liveT = 0;
  const livePart = () => /^Part (\d+) of (\d+)$/.exec(live.note || '');
  const liveText = () => live.tail ? (live.chars > live.tail.length ? '…' : '') + text(live.tail) : '';
  function liveNote(d) {
    const p = livePart(), wait = D.tasks.filter(t => t.dex_id === d.id && t.status === 'queued' && !t.held && t.id !== live.id).length;
    return [live.stage === 'check' ? L4('กำลังตรวจคำ…', 'Checking the words…') : d.role === 'character' ? L4('กำลังพิมพ์…', 'Typing…') : p ? L4(`ท่อน ${p[1]} จาก ${p[2]}`, `Part ${p[1]} of ${p[2]}`) : live.chars ? L4('กำลังเขียน…', 'Writing…') : L4('กำลังคิด…', 'Thinking…'), live.chars && d.role !== 'character' ? chars(live.chars) : '', wait && d.role !== 'character' ? L4(`รออีก ${wait} งาน`, `${wait} more waiting`) : ''].filter(Boolean).join(' · ');
  }
  const liveBar = () => { const p = livePart(); return p ? track(p[1] - 1, +p[2]) : ''; };
  const lights = d => DOTS.stripHTML(d?.effort || 'medium'); // แถบไฟตอนกำลังทำงาน แน่นตามระดับความคิดของ Dex
  const writingNow = d => `<article aria-busy="true">${mark(d.id, workMood(d))}<div><div class="liveHead"><div class="by"><b>${name(d.id)}</b><div class="now">${lights(d)}<small id="liveNote">${liveNote(d)}</small></div></div><div id="liveBar">${liveBar()}</div></div><div class="prose" id="live">${liveText()}</div></div></article>`;
  function follow(id) {
    clearTimeout(liveT); if (live.id !== id) live = { id, tail: '', chars: 0 };
    const gap = dexOf(cur)?.role === 'character' ? 900 : 1500, mine = () => live.id === id && tab === 'Chat' && !pageV && document.getElementById('dx');
    async function look() {
      if (!mine()) return;
      if (document.hidden) { liveT = setTimeout(look, gap); return; }
      const r = await api('/dex/live/' + id).catch(() => null); if (!mine()) return;
      if (r && !['working', 'queued'].includes(r.task.status)) { live = { id: 0, tail: '', chars: 0 }; return load(true); }
      if (r?.main && $w('#live')) {
        const sc = $w('#scroll'), end = !up(sc) && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 90;
        live = { id, tail: r.main.tail || '', chars: r.main.chars || 0, note: r.main.note, stage: r.stage };
        html('#live', liveText()); html('#liveNote', liveNote(dexOf(cur))); html('#liveBar', liveBar()); if (end) down(sc);
      }
      liveT = setTimeout(look, gap);
    }
    liveT = setTimeout(look, 500);
  }
  function afterLoad() { // หลังโหลดเธรดของงานเขียน: ดึงรายชื่อตอนกับความจำ และตามงานที่กำลังเขียน
    const d = cur >= 0 && !pageV && tab === 'Chat' ? dexOf(cur) : null; if (!isWriter(d)) { live.id = 0; return false; }
    loadStory(d.id);
    const ts = D.tasks.filter(t => t.dex_id === d.id && liveTask(t)).sort((a, b) => (b.status === 'working') - (a.status === 'working') || a.id - b.id);
    if (ts[0]) follow(ts[0].id); else live.id = 0;
    return !!ts[0];
  }
  // แถบเหนือช่องพิมพ์: สิ่งที่กดบ่อยของงานเขียนแต่ละแบบ
  function strip() {
    const d = cur >= 0 && !pageV && tab === 'Chat' && !start ? dexOf(cur) : null; if (!isWriter(d) || loading) return '';
    const busy = thread.busy || D.tasks.some(t => t.dex_id === d.id && liveTask(t)), n = lastChapter(d.id), from = thread.msgs.reduce((a, m, i) => m.data?.reset ? i : a, -1), said = thread.msgs.some((m, i) => i > from && m.who === d.id && m.kind === 'report'), can = !busy && !capped(d) && d.active;
    return (D.tasks.some(t => t.dex_id === d.id && liveTask(t) && !t.job_id) ? btn('halt:' + d.id, 'stop', L4('หยุด', 'Stop'), 'pill') : '')
      + (d.role === 'writer' && n && can ? btn('next:' + d.id, 'edit', L4('เขียนตอนที่ ', 'Write chapter ') + (n + 1), 'primary') + `<select id="howmany" class="pill" aria-label="${L4('เขียนกี่ตอน', 'How many chapters')}">${[1, 2, 3, 4, 5].map(k => `<option value="${k}">${k === 1 ? L4('1 ตอน', '1 chapter') : L4(k + ' ตอนรวด', k + ' in a row')}</option>`).join('')}</select>` : '')
      + (d.role === 'character' && said && can ? btn('sayagain:' + d.id, 'redo', L4('ตอบใหม่', 'Answer again'), 'pill') : '')
      + (d.role === 'writer' && n ? btn('story', 'book', L4('ทุกตอน', 'Chapters') + ' · ' + story.chapters.length, 'pill') : '')
      + btn('notes', 'list', { writer: L4('ความจำของเรื่อง', 'Story notes'), translator: L4('ชื่อและคำที่ใช้', 'Names and terms'), character: L4('สิ่งที่จำได้', 'What it remembers') }[d.role], 'pill')
      + (d.role === 'character' && said && !busy ? btn('newstory', 'plus', L4('เริ่มคุยใหม่', 'Start over'), 'pill') : '');
  }
  const hint = d => ({ writer: lastChapter(d.id) ? L4('อยากให้เกิดอะไรต่อ', 'What happens next?') : L4('เล่าเรื่องที่อยากอ่าน', 'Describe the story you want'),
    translator: L4('วางข้อความหรือแนบไฟล์', 'Paste a text or attach a file'), character: L4('พูดกับ ', 'Say something to ') + name(d.id) })[d.role];

  // ---------- ช่องพิมพ์: ขยายตามข้อความ · ไฟล์ต้นฉบับอ่านในเบราว์เซอร์ ส่งเฉพาะข้อความ ----------
  let doc = null, docBusy = false;
  const box = () => $w('#compose textarea');
  // วางข้อความยาว: แนบเป็นไฟล์ทันที เมื่อเกิน 20,000 ตัวอักษร หรือเกินที่ Dex ตัวนี้รับเป็นข้อความได้ · แนบได้ทีละไฟล์ จึงไม่ทับไฟล์ที่แนบอยู่
  const pasteDoc = t => { const d = cur >= 0 ? dexOf(cur) : null; if (!d || docBusy || doc?.dex === d.id && doc.text || t.length > takes(d)[1]) return false; doc = { ...(doc?.dex === d.id && doc.pics && { pics: doc.pics }), name: pasteName(), text: t, dex: d.id, paste: true }; dockParts(); return true; };
  function docChip() {
    const d = cur >= 0 ? dexOf(cur) : null, [max, file] = takes(d), n = draft.trim().length;
    return (docBusy ? `<span class="docChip" role="status">${icon('file')}${L4('กำลังอ่านไฟล์…', 'Reading the file…')}</span>` : doc && doc.dex === cur ? `<span class="docChip">${(doc.pics || []).map(u => `<img src="${u}" alt="${L4('รูปที่แนบ', 'Attached picture')}">`).join('') || icon('file')}<span class="grow">${doc.text ? `<button type="button" class="docName" data-act="viewdoc" title="${L4('ดูข้อความในไฟล์', 'See the text')}">${esc(doc.name)}</button><small>${chars(doc.text.length)}</small>` : L4(`${doc.pics.length} รูป`, `${doc.pics.length} picture${doc.pics.length > 1 ? 's' : ''}`)}</span>${btn('undoc', 'x', '', '', L4('เอาไฟล์ออก', 'Remove the file'))}</span>` : '')
      + (n > max * .85 ? `<small class="${n > max ? 'over' : ''}" role="status">${num(n)} / ${num(max)}</small>` : '') + (n > max && d && !doc && file >= n ? btn('asdoc', 'clip', L4('แนบเป็นไฟล์แทน', 'Attach it as a file instead'), 'pill') : '');
  }
  const tooLong = (d, n) => L4(`ข้อความยาว ${num(n)} ตัวอักษร ${d.name} รับได้ครั้งละ ${num(takes(d)[0])} แบ่งส่ง${takes(d)[1] ? 'หรือแนบเป็นไฟล์' : ''}`, `This message has ${num(n)} characters and ${d.name} takes ${num(takes(d)[0])} at a time. Send it in parts${takes(d)[1] ? ' or attach it as a file' : ''}.`);
  const unwrap = items => { // PDF ตัดบรรทัดตามหน้ากระดาษ: ต่อกลับเป็นย่อหน้า · ย่อหน้าใหม่ = เว้นบรรทัดกว้างกว่าปกติ หรือบรรทัดถัดไปย่อเข้า
    const L = []; let t = '', at = null;
    for (const x of [...items, { str: '', hasEOL: true }]) { if (!at && x.str?.trim()) at = x.transform; t += x.str || ''; if (x.hasEOL) { if (t.trim()) L.push([t.trim(), at[4], at[5]]); t = ''; at = null; } }
    const seen = {}; for (const l of L) { const x = Math.round(l[1]); seen[x] = (seen[x] || 0) + 1; }
    const left = +Object.keys(seen).sort((p, q) => seen[q] - seen[p])[0], gaps = L.slice(1).map((l, i) => L[i][2] - l[2]).filter(g => g > 1).sort((p, q) => p - q), step = gaps[gaps.length >> 2] || 0, wide = Math.max(0, ...L.map(l => l[0].length)) * .75;
    return L.map(([l, x, y], i) => {
      const next = L[i + 1]; if (!next) return l + '\n';
      if (y - next[2] > step * 1.35 || (next[1] - left > 6 && Math.abs(next[1] - x) > 3)) return l + '\n\n';
      return l + (l.length < wide ? '\n' : /[\u0E00-\u0E7F]$/.test(l) && /^[\u0E00-\u0E7F]/.test(next[0]) ? '' : ' ');
    }).join('');
  };
  async function readDoc(f) {
    const n = f.name.toLowerCase(), only = () => new Error(L4('ใช้ไฟล์ข้อความ, Word (.docx) หรือ PDF', 'Use a text file, Word (.docx) or PDF.')); let t = '';
    if (f.size > RAW_MAX) throw new Error(L4('ไฟล์ใหญ่เกิน 20 MB', 'The file is larger than 20 MB.'));
    if (n.endsWith('.pdf')) {
      const pdf = await (await pdfLib()).getDocument({ data: await f.arrayBuffer(), cMapUrl: PDFJS + 'cmaps/', cMapPacked: true }).promise, pages = [];
      for (let i = 1; i <= Math.min(pdf.numPages, 400); i++) pages.push(unwrap((await (await pdf.getPage(i)).getTextContent()).items));
      t = pages.join('\n').replaceAll('\0', ''); if (!t.trim()) throw new Error(L4('PDF นี้เป็นภาพสแกน ไม่มีข้อความให้อ่าน', 'This PDF is a scan, so there is no text to read.'));
    } else if (n.endsWith('.docx')) {
      await lib('mammoth'); const arrayBuffer = await f.arrayBuffer();
      t = (await mammoth.convertToMarkdown?.({ arrayBuffer }).then(r => r.value.replace(/!\[[^\]]*\]\(data:[^)]*\)/g, '').replace(/<a id="[^"]*"><\/a>/g, '').replace(/__/g, '**').replace(/\\([^\w\s])/g, '$1')).catch(() => '')) || (await mammoth.extractRawText({ arrayBuffer })).value;
    } else if (/\.(docm?|rtf|odt|xls\w?|ppt\w?|zip|rar|7z|epub|mobi|png|jpe?g|webp|gif|heic|mp[34]|m4a|mov|wav)$/.test(n)) throw only();
    else {
      const b = new Uint8Array(await f.arrayBuffer()), wide = b[0] === 0xFF && b[1] === 0xFE ? 'utf-16le' : b[0] === 0xFE && b[1] === 0xFF ? 'utf-16be' : '';
      t = new TextDecoder(wide || 'utf-8').decode(b); if (!wide && t.includes('\ufffd')) t = new TextDecoder('windows-874').decode(b); // ไฟล์ .txt ไทยรุ่นเก่า
      if (t.includes('\u0000')) throw only();
    }
    return t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim();
  }
  const PIC = /^image\/(?:png|jpeg|webp|gif)$/, PICS = 3;
  async function shrinkPic(f) { // ด้านยาวไม่เกิน 1,600 พิกเซล: พอให้โมเดลอ่านรายละเอียด และไม่เกินเพดานของเซิร์ฟเวอร์
    const im = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(im.width * k), height: Math.round(im.height * k) }), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); im.close?.();
    for (const q of [.86, .7, .5]) { const u = picData(c, q, f.type); if (u.length < 19e5) return u; } throw new Error(L4('รูปนี้ใหญ่เกินไป', 'This picture is too large.'));
  }
  async function attachPic(f, d) {
    if (docBusy) return; if (isWriter(d)) return tell(L4(`${d.name} รับเฉพาะไฟล์ข้อความ`, `${d.name} takes text files only.`), 'bad');
    const had = doc?.dex === d.id ? doc : null; if (had?.pics?.length >= PICS) return tell(L4(`แนบได้ครั้งละ ${PICS} รูป`, `Attach up to ${PICS} pictures at a time.`), 'bad');
    docBusy = true; dockParts(); try { const u = await shrinkPic(f); doc = { ...had, dex: d.id, pics: [...(had?.pics || []), u] }; } catch (x) { tell(x.name === 'InvalidStateError' ? L4('เปิดรูปนี้ไม่ได้', 'This picture could not be opened.') : x.message, 'bad'); }
    docBusy = false; dockParts(); box()?.focus();
  }
  async function attachDoc(f) {
    const d = dexOf(cur), max = takes(d)[1]; if (!f || !d || docBusy) return; if (PIC.test(f.type)) return attachPic(f, d);
    docBusy = true; if (!doc?.pics) doc = null; dockParts();
    try {
      const t = await readDoc(f); if (!t) throw new Error(L4('ไฟล์นี้ไม่มีข้อความ', 'There is no text in this file.'));
      if (t.length > max) throw new Error(L4(`ไฟล์นี้ยาว ${num(t.length)} ตัวอักษร ${d.name} รับได้ครั้งละ ${num(max)} แบ่งไฟล์แล้วส่งทีละส่วน`, `This file has ${num(t.length)} characters and ${d.name} takes ${num(max)} at a time. Split it and send the parts one by one.`));
      doc = { ...(doc?.dex === d.id && doc.pics && { pics: doc.pics }), name: f.name.slice(0, 120), text: t, dex: d.id };
    } catch (x) { tell(x.message, 'bad'); }
    docBusy = false; dockParts(); box()?.focus();
  }
  function fit() { const t = box(); if (!t || t.dataset.fit === t.value.length + ':' + t.clientWidth) return; const y = t.scrollTop; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, innerHeight * .38) + 'px'; t.scrollTop = y; t.dataset.fit = t.value.length + ':' + t.clientWidth; }
  function dockParts() { // แถบคำสั่งกับไฟล์แนบวาดแยกจากช่องพิมพ์: ช่องพิมพ์ไม่ถูกสร้างใหม่ระหว่างพิมพ์ · แถบสูงขึ้นแล้วท้ายเธรดยังอยู่ในจอ
    const sc = $w('#scroll'), end = sc && !up(sc) && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 60;
    for (const [id, v] of [['#strip', strip()], ['#doc', docChip()]]) { const el = $w(id); if (el && el.dataset.sig !== v) { el.innerHTML = v; el.dataset.sig = v; } }
    fit(); if (end) down(sc);
  }
  // ขึ้นจอทันทีที่กด: ข้อความของผู้ใช้กับ "กำลังคิด…" ไม่ต้องรอเซิร์ฟเวอร์ · คืนฟังก์ชันไว้ใช้ตอนส่งไม่ผ่าน (ได้ข้อความที่พิมพ์กลับมา)
  function soon(id, body, data = null) {
    const was = { thread, draft, doc }; if (tab !== 'Chat' || pageV || (cur >= 0 && cur !== id)) return () => {};
    seq++; clearTimeout(timer); clearTimeout(liveT); live = { id: 0, tail: '', chars: 0 }; draft = ''; if (doc?.dex === id) doc = null;
    const msgs = body == null ? thread.msgs.filter((m, i, a) => i !== a.reduce((x, m, k) => m.who === id && m.kind === 'report' ? k : x, -1)) : [...thread.msgs, { id: 0, dex_id: id, who: 0, kind: 'text', body, data, at: Date.now() }]; // body ว่าง = ตอบใหม่: คำตอบล่าสุดหายไปก่อน
    thread = { ...thread, busy: true, busy_dex: id, msgs }; render();
    return () => { const typed = draft; ({ thread, draft, doc } = was); if (typed) draft += '\n' + typed; render(true); };
  }
  // กดส่งอีกข้อความระหว่างที่ข้อความก่อนยังไปไม่ถึงเซิร์ฟเวอร์: ส่งต่อให้เองทันทีที่ว่าง (เดิมเงียบ ต้องกดซ้ำ)
  let queued = null; const flush = () => { const q = queued; queued = null; return !!q && q.cur === cur && tab === 'Chat' && !pageV && !!draft.trim() && (send(q.chosen), true); };
  async function command(id, body, b) { // สั่งงานจากปุ่ม: ตอนถัดไป ตอบใหม่ เขียนใหม่ตามที่บอก
    if (sending) return false; sending = true; queued = null; if (b) b.disabled = true;
    const n = body.chapters, wait = dlg().open ? null : soon(id, body.again ? null : body.text || (n > 1 ? `Write the next ${n} chapters.` : 'Write the next chapter.'));
    try { await api('/dex/' + id + '/run', { method: 'POST', body }); } catch (x) { sending = false; if (b) b.disabled = false; tell(x.message, 'bad'); if (wait) { wait(); load(true); } return false; }
    sending = false; if (dlg().open) dlg().close();
    if (flush()) { if (b?.isConnected) b.disabled = false; return true; }
    if (cur === id && tab === 'Chat' && !pageV) await load(up($w('#scroll'))); else show({ cur: id, tab: 'Chat' });
    if (b?.isConnected) b.disabled = false;
    return true;
  }

  // ---------- อ่านเต็มฉบับ ----------
  let R = null; // ที่เปิดอ่านอยู่ { id, d, w, text, done }
  const fileName = s => s.replace(/[\\/:*?"<>|\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'text';
  async function plainText(url) { const r = await fetch(url); if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'HTTP ' + r.status); return r.text(); }
  const saveText = (title, t) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain;charset=utf-8' })); a.download = fileName(title) + '.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  async function readSheet(id) {
    const t = D.tasks.find(t => t.id === id), m = thread.msgs.find(m => m.data?.task_id === id && m.data.work), note = made?.items.find(i => i.type === 'note' && i.id === id), c = story?.chapters.find(c => c.task_id === id);
    const w = c ? { kind: 'chapter', ...c } : t?.work || m?.data.work || note?.work; if (!w) return;
    const mine = R = { id, d: dexOf(t?.dex_id ?? m?.who ?? note?.dex_id ?? story?.id), w, text: null, done: t ? t.status === 'done' : !partly(w) };
    sheet(esc(workName(w)), `<div id="read">${skel}</div>`);
    try { mine.text = await plainText('/api/dex/item/' + id + '/file?name=' + encodeURIComponent(w.name)); } catch (x) { if (R === mine) html('#read', `<p role="alert">${esc(x.message)}</p>`); return; }
    if (w.kind === 'chapter' && mine.d?.role === 'writer' && story?.id !== mine.d.id) await loadStory(mine.d.id, true);
    if (R === mine && dlg().open) paintRead();
  }
  function paintRead() {
    const { id, d, w, text: full } = R, list = w.kind === 'chapter' && story?.id === d?.id ? story.chapters : [], at = list.findIndex(c => c.task_id === id), last = at >= 0 && at === list.length - 1;
    const first = /^\s*#{1,3}\s+(.+)\n?/.exec(full), body = first && first[1].replace(/[*_`#]/g, '').trim() === w.title ? full.slice(first[0].length) : full; // ชื่อตอนอยู่บนหัวหน้าต่างแล้ว
    const go = (c, k, label) => c ? btn('read:' + c.task_id, k, '', 'round', label) : `<button type="button" class="round" disabled aria-label="${label}">${icon(k)}</button>`, fix = d?.active && R.done && (w.kind === 'chapter' ? at >= 0 : full.length <= takes(d)[1]);
    html('#read', `<div class="row readBar"><small class="grow">${[at >= 0 ? L4(`${at + 1} จาก ${list.length} ตอน`, `${at + 1} of ${list.length}`) : '', partly(w) ? partsText(w) : '', chars(full.length)].filter(Boolean).join(' · ')}</small>${at >= 0 && list.length > 1 ? go(list[at - 1], 'prev', L4('ตอนก่อนหน้า', 'Previous chapter')) + go(list[at + 1], 'next', L4('ตอนถัดไป', 'Next chapter')) : ''}</div>
      <div class="readText" tabindex="0" role="document" aria-labelledby="modal">${prose(body)}${last && d.active && !capped(d) && !thread.busy ? `<div class="actions readNext">${btn('next:' + d.id, 'edit', L4('เขียนตอนที่ ', 'Write chapter ') + (list[at].n + 1), 'primary')}</div>` : ''}</div>
      <div class="actions readFoot">${fix ? btn('readfix', 'redo', L4('ให้แก้ตามที่บอก', 'Ask for changes'), 'pill') : ''}${R.done ? btn('readedit', 'edit', L4('แก้เอง', 'Edit'), 'pill') : ''}${btn('readcopy', 'copy', L4('คัดลอก', 'Copy'), 'pill') + btn('readword', 'file', 'Word', 'pill') + btn('readtxt', 'file', L4('ไฟล์ข้อความ', 'Text file'), 'pill')}${last ? btn('readdrop', 'trash', L4('ทิ้งตอนนี้', 'Discard'), 'pill') : ''}</div>`);
    $w('.readText').focus({ preventScroll: true });
  }
  function readEdit() {
    html('#read', `<textarea class="readEdit grow" aria-label="${L4('แก้ข้อความ', 'Edit the text')}" maxlength="300000" spellcheck="false"></textarea><div class="actions readFoot">${btn('readsave', 'check', L4('บันทึก', 'Save'), 'primary') + btn('readback', '', L4('ยกเลิก', 'Cancel'), 'pill')}<small>${R.w.kind === 'chapter' ? L4('ตอนถัดไปจะเขียนต่อจากฉบับที่แก้', 'The next chapter continues from your version.') : ''}</small></div>`);
    const t = $w('.readEdit'); t.value = R.text; t.focus({ preventScroll: true }); t.setSelectionRange(0, 0); t.scrollTop = 0;
  }
  function readFix() {
    html('.readFoot', `<form id="fixform" class="grow"><label>${L4('อยากให้แก้อะไร', 'What should change?')}<textarea name="note" rows="3" maxlength="6000" required placeholder="${L4('เช่น ให้ช้าลง เพิ่มบทสนทนา เปลี่ยนตอนจบ', 'For example: slow it down, more dialogue, a different ending')}"></textarea></label><div class="actions"><button class="primary">${L4('เขียนใหม่', 'Write it again')}</button>${btn('readback', '', L4('ยกเลิก', 'Cancel'), 'pill')}<small>${L4('ฉบับนี้ยังเปิดอ่านได้จากแชต', 'You can still open this version from the chat.')}</small></div></form>`);
    $w('#fixform textarea').focus();
  }
  async function readAct(a, b) {
    const { id, d, w } = R, title = workName(w);
    if (a === 'readback') return paintRead();
    if (a === 'readedit') return readEdit();
    if (a === 'readfix') return readFix();
    if (a === 'readtxt') return saveText(title, R.text);
    if (a === 'readcopy') { try { await navigator.clipboard.writeText(R.text); tell(L4('คัดลอกแล้ว', 'Copied')); } catch { tell(L4('คัดลอกไม่ได้ ดาวน์โหลดเป็นไฟล์แทน', 'Could not copy. Download the file instead.'), 'bad'); } return; }
    if (a === 'readdrop' && !confirm(L4('ทิ้งตอนนี้? ความจำของเรื่องจะย้อนกลับไปก่อนตอนนี้', 'Discard this chapter? The story notes go back to how they were before it.'))) return;
    b.disabled = true;
    try {
      if (a === 'readword') await mdDocx(R.text, fileName(title));
      if (a === 'readsave') {
        const v = $w('.readEdit').value.trim(); if (v !== R.text) { const r = await api('/dex/item/' + id + '/text', { method: 'POST', body: { text: v } }); R.text = v; R.w = { ...w, chars: r.chars }; }
        storyAsk = ''; tell(L4('บันทึกแล้ว', 'Saved')); paintRead(); load(true);
      }
      if (a === 'readdrop') { await api('/dex/item/' + id, { method: 'POST', body: { action: 'dismiss' } }); storyAsk = ''; story = null; dlg().close(); made = null; tell(L4('ทิ้งแล้ว', 'Discarded')); await load(true); }
    } catch (x) { tell(x.message, 'bad'); } finally { b.disabled = false; }
  }
  // ---------- ทุกตอนของเรื่อง และความจำที่แก้เองได้ ----------
  async function storySheet() {
    const d = dexOf(cur); sheet(name(d.id), skel);
    const s = await loadStory(d.id, true); if (!dlg().open) return; if (!s) { dlg().close(); return tell(L4('โหลดไม่สำเร็จ ลองอีกครั้ง', 'Could not load the chapters. Try again.'), 'bad'); }
    sheet(name(d.id), `<p class="small">${L4(`${s.chapters.length} ตอน`, `${s.chapters.length} chapter${s.chapters.length === 1 ? '' : 's'}`)} · ${chars(s.chars)}</p>
      <div class="menu chapters">${s.chapters.map(c => btn('read:' + c.task_id, '', `<span class="grow"><b>${esc(workName({ kind: 'chapter', ...c }))}</b><small>${chars(c.chars)}${c.summary ? ' · ' + esc(c.summary) : ''}</small></span>`, 'wide')).join('')}</div>
      <div class="actions storyFoot">${btn('storyword', 'file', L4('ทั้งเรื่องเป็น Word', 'Whole story as Word'), 'pill') + btn('storytxt', 'file', L4('ทั้งเรื่องเป็นไฟล์ข้อความ', 'Whole story as text'), 'pill') + btn('newstory', 'plus', L4('เริ่มเรื่องใหม่', 'New story'), 'pill')}</div>`);
  }
  async function notesSheet() {
    const d = dexOf(cur), [title, about, ph] = { writer: [L4('ความจำของเรื่อง', 'Story notes'), L4('Dex จดเองหลังเขียนแต่ละตอน และยึดตามนี้ทุกครั้งที่เขียนต่อ แก้หรือเพิ่มได้', 'The Dex writes these after each chapter and keeps to them every time. Change or add anything.'), L4('ตัวละคร อายุ หน้าตา ความสัมพันธ์ สถานที่ เรื่องที่ค้างไว้', 'Characters, ages, looks, relations, places, open threads')],
      translator: [L4('ชื่อและคำที่ใช้', 'Names and terms'), L4('ใช้ชื่อ คำเรียก และโทนชุดนี้ทุกงาน ใส่คำที่ต้องการไว้ก่อนได้', 'The same names, terms and tone in every job. You can fill this in before the first one.'), L4('ชื่อต้นฉบับ = คำที่ใช้', 'original name = the wording to use')],
      character: [L4('สิ่งที่จำได้', 'What it remembers'), L4('ใช้แทนข้อความเก่าที่ยาวเกินกว่าจะส่งซ้ำ แก้ได้ถ้าจำผิด', 'This stands in for older messages. Correct it if something is wrong.'), L4('เรื่องของคุณ ความสัมพันธ์ เกิดอะไรขึ้นแล้วบ้าง', 'About you, the relation, what has happened')] }[d.role];
    sheet(title, skel); const s = await loadStory(d.id, true); if (!dlg().open) return; if (!s) { dlg().close(); return tell(L4('โหลดไม่สำเร็จ ลองอีกครั้ง', 'Could not load the notes. Try again.'), 'bad'); }
    sheet(title, `<p class="small">${about}</p><form id="notesform"><textarea name="notes" aria-label="${title}" rows="13" maxlength="${s.max}" spellcheck="false" placeholder="${ph}">${esc(s.notes)}</textarea><div class="actions"><button class="primary">${L4('บันทึก', 'Save')}</button><small id="notesleft">${num(s.notes.length)} / ${num(s.max)}</small></div></form>`);
  }
  async function wholeStory(a, b) {
    const d = dexOf(cur); b.disabled = true;
    try { const t = await plainText('/api/dex/' + d.id + '/story.md'); if (a === 'storyword') await mdDocx(t, fileName(d.name)); else saveText(d.name, t); } catch (x) { tell(x.message, 'bad'); } finally { b.disabled = false; }
  }

  // ---------- Chat ----------
  function composer() {
    const t = tab === 'Tasks', d = cur >= 0 ? dexOf(cur) : null;
    if (d && capped(d)) return `<div class="wrap"><div id="strip"></div><div class="composer row"><small class="grow" style="padding-left:8px">${L4('หยุดจนเที่ยงคืน หรือเพิ่มเพดานวันนี้', 'Paused until midnight or until you raise the cap')}</small>${btn('edit:' + d.id, '', 'Raise cap', 'pill')}</div></div>`;
    const reads = d && takes(d)[1]; // ตัวละครไม่รับไฟล์ · รวมทุก Dex ยังไม่รู้ว่าส่งถึงใคร
    return `<div class="wrap"><div class="card" id="mentions"></div><div id="strip"></div>${UI1 && start ? crew() : ''}<div id="doc"></div><form class="composer row${UI1 ? ' v-isle' : ''}" id="compose">${UI1 ? V1.plate() : ''}${reads ? btn('attach', 'clip', '', 'round', isWriter(d) ? L4('แนบไฟล์ข้อความ Word หรือ PDF', 'Attach a text file, Word or PDF') : L4('แนบไฟล์หรือรูป', 'Attach a file or picture')) : ''}<textarea rows="1" aria-label="${t ? 'Add a task' : 'Message'}" autocomplete="off" spellcheck="false" placeholder="${t ? 'Add a task…' : cur < 0 ? 'Message @ a Dex' : isWriter(d) ? hint(d) : cur === starterLead && !thread.msgs.some(m => !m.who) ? 'Ask your Lead for something bigger, e.g. Build a one-page store for my bakery' : 'Message ' + name(cur)}"></textarea>${btn('send', 'up', '', 'primary round', 'Send')}</form>${reads ? `<input type="file" id="docfile" hidden aria-label="${L4('เลือกไฟล์', 'Choose a file')}" accept=".txt,.md,.markdown,.csv,.srt,.vtt,.html,.json,${'.docx,.pdf,text/plain,application/pdf' + (isWriter(d) ? '' : ',image/png,image/jpeg,image/webp')}">` : ''}</div>`;
  }
  const post = (who, at, body) => `<article>${who ? mark(who) : youMark()}<div><div class="by"><b>${who ? name(who) : 'You'}</b><small>${when(at)}</small></div>${body}</div></article>`;
  function approvalCard(a) {
    if (a.full || a.signin) return stopCard(a);
    if (a.remember) return `<div class="card approve"><div class="row kicker mini">${mark(a.dex_id)} ${name(a.dex_id)} · ${icon('spark')} ${L4('ความจำ', 'Memory')}</div><h3>${L4('ให้ Kyber จำเรื่องนี้ไหม', 'Should Kyber remember this?')}</h3><p data-notr>${esc(a.body || '')}</p><div class="actions">${btn('approve:' + a.id, 'check', L4('จำไว้', 'Remember'), 'primary') + btn('discard:' + a.id, '', L4('ไม่ต้อง', 'No'), 'small')}</div></div>`;
    if (a.publish) return `<div class="card approve"><div class="row kicker mini">${mark(a.dex_id)} ${name(a.dex_id)} · ${icon('web')} Ready to publish</div><h3>${esc(a.title)}</h3><p>${esc((a.body || '').replace(/\s*Preview: \S+/, ''))}</p><div class="actions">${a.preview ? `<a class="pill row" href="${esc(a.preview)}" target="_blank" rel="noopener">${icon('open')} Open preview</a>` : ''}${btn('approve:' + a.id, 'rocket', 'Publish', 'primary') + btn('sendback:' + a.id, '', 'Send back with a note', 'pill') + btn('discard:' + a.id, '', 'Not now', 'small')}</div></div>`;
    const args = a.run_id ? (a.args?.project ? 'Project: ' + esc(a.args.project) : 'In the folder you chose in the desktop app') : Object.entries(a.args || {}).slice(0, 6).map(([k, v]) => `${esc(k)}: ${esc(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 160)}`).join('<br>');
    return `<div class="card approve"><div class="row kicker mini">${mark(a.dex_id)} ${name(a.dex_id)} · ${icon('lock')} Approval needed</div><h3>${esc(a.title)}</h3><p>${esc(a.body || '')}</p>${args ? `<div class="diff">${a.run_id ? icon(a.place === 'cloud' ? 'bolt' : 'computer') + ' ' : esc(a.server || '') + ' · '}${esc(a.tool || '')}${a.acct ? ` · <span class="aaMine">${esc(DXA.title(a.acct))}</span>` : ''}<br>${args}</div>` : ''}<div class="actions">${btn('approve:' + a.id, 'check', 'Approve', 'primary') + btn('sendback:' + a.id, '', 'Send back with a note', 'pill') + btn('discard:' + a.id, '', 'Discard', 'small')}</div></div>`;
  }
  // ปิดหน้าแล้วงานหยุดไหม: ไม่หยุด (งานอยู่บนเซิร์ฟเวอร์) บอกไว้ตรงที่งานกำลังทำ
  const GOES_ON = L4('ปิดหน้านี้หรือปิดแอปได้ งานทำต่อเอง', 'You can close this page or the app. The work goes on.');
  const STAGE = { queued: L4('ต่อคิว', 'Queued'), think: L4('คิด', 'Think'), split: L4('แบ่งงาน', 'Split'), assemble: L4('รวมผล', 'Merge'), check: L4('ตรวจ', 'Check'), working: L4('กำลังทำ', 'Working'), done: L4('เสร็จ', 'Done'), failed: L4('ไม่สำเร็จ', 'Failed'), stopped: L4('หยุดแล้ว', 'Stopped'), waiting: L4('รออยู่', 'Waiting') };
  const DOING = { think: L4('กำลังคิด…', 'Thinking…'), split: L4('กำลังแบ่งงาน…', 'Splitting the work…'), assemble: L4('กำลังรวมผล…', 'Putting it together…'), check: L4('กำลังตรวจ…', 'Checking…') };
  // เหตุที่งานล้มเป็นคำง่าย ๆ ตามภาษาของหน้า: รับทั้งประโยคที่เซิร์ฟเวอร์เก็บ (enErr) และข้อความดิบที่เก็บไว้ก่อนหน้านั้น
  // เหตุที่งานบนคอมจบ: แอป (desktop/cliruns.js, dexjobs.js) และเซิร์ฟเวอร์ส่งเป็นอังกฤษ
  const ENDS = [[/(?:Timed out|Stopped) after (\d+) hours\./, 'ทำเกิน $1 ชั่วโมงแล้วยังไม่เสร็จ จึงหยุด'], [/The desktop app did not pick this up within a day\.(?: Turn on "[^"]+" in the Kyber desktop app\.)?/, 'แอป Kyber ในคอมไม่ได้รับงานนี้ภายในหนึ่งวัน เปิด "ให้ OpenDex ใช้เครื่องนี้" ในแอปแล้วสั่งใหม่'], [/The Kyber app on your computer did not pick this up within a day\. Open the app on the computer that has this account, then ask again\./, 'แอป Kyber ในคอมไม่ได้รับงานนี้ภายในหนึ่งวัน เปิดแอปบนเครื่องที่มีบัญชีนี้แล้วสั่งใหม่'],
    [/The Kyber app on your computer did not pick this up within (\d+) days\. Open the app on the computer that has this account, then ask again\./, 'แอป Kyber ในคอมไม่ได้รับงานนี้ภายใน $1 วัน เปิดแอปบนเครื่องที่มีบัญชีนี้แล้วสั่งใหม่'], [/The files of this job could not be sent to your computer\. Check the connection and ask again\./, 'ส่งไฟล์ของงานนี้ไปที่คอมไม่ได้ ตรวจอินเทอร์เน็ตแล้วสั่งใหม่'], [/The Kyber app on the computer was closed before this job finished\. Ask again to run it from the start\./, 'แอป Kyber ในคอมถูกปิดก่อนงานเสร็จ สั่งใหม่เพื่อเริ่มตั้งแต่ต้น'], [/This version of the Kyber app cannot use AI accounts\. Update the app and ask again\./, 'แอป Kyber รุ่นนี้ยังใช้บัญชี AI ไม่ได้ อัปเดตแอปแล้วสั่งใหม่'],
    [/No sign of life from (.{1,40}?) for (\d+) minutes, so it was stopped\./, '$1 เงียบไป $2 นาที จึงหยุด'], [/^The program ended without an answer\.$/, 'โปรแกรมจบโดยไม่มีคำตอบ ลองใหม่ได้'], [/^(.{1,40}?) ended without an answer \(code \S+\)\.$/, '$1 จบโดยไม่มีคำตอบ ลองใหม่ได้'], [/^The program stopped\.$/, 'โปรแกรมหยุดกลางคัน ลองใหม่ได้'], [/^The program refused the request/, 'โปรแกรมไม่รับคำสั่งนี้'], [/^The program was not found on this computer/, 'ไม่พบโปรแกรมในคอมเครื่องนั้น'],
    [/^The model declined this job\.$/, 'โมเดลไม่รับทำงานนี้'], [/^no answer$/, 'ไม่มีคำตอบกลับมา ลองใหม่ได้'], [/^This account is not on this computer any more\.$/, 'บัญชีนี้ไม่อยู่ในคอมเครื่องนั้นแล้ว'], [/^(.{1,40}?) is not installed on this computer any more\.$/, 'คอมเครื่องนั้นไม่มี $1 แล้ว'], [/^(.{1,40}?) is signed out\.$/, '$1 หลุดล็อกอิน'], [/^The limit of this account is full\.$/, 'ลิมิตของบัญชีนี้เต็ม'], [/^This job was stopped\.$/, 'งานนี้ถูกหยุดไปแล้ว'], [/^This job contains words that are not allowed on Kyber\.$/, 'งานนี้มีคำที่ Kyber ไม่อนุญาต']];
  const WHY = [ // # = ที่ใส่รหัสจากผู้ให้บริการ (ถ้ามี) · ไม่มีคำอังกฤษ = ใช้ประโยคเดิม
    [/took too long to answer|did not answer within|(?:upstream|HTTP) (?:408|504|524)|โมเดลไม่ตอบภายใน/, 'ผู้ให้บริการโมเดลตอบช้าเกินไป# ลองใหม่ได้เลย', 'The model provider took too long to answer#. Try again.'],
    [/model is busy|(?:upstream|HTTP) (?:429|529)|มีคนใช้โมเดลนี้เยอะ/, 'ตอนนี้มีคนใช้โมเดลนี้เยอะ# ลองใหม่อีกครั้ง หรือเลือกโมเดลอื่น', 'This model is busy right now#. Try again or pick another model.'],
    [/could not answer right now|โมเดลตอบไม่ได้ตอนนี้/, 'โมเดลตอบไม่ได้ตอนนี้# ลองใหม่อีกครั้ง', 'The model could not answer right now#. Try again.'],
    [/out of credit|(?:upstream|HTTP) 402/, 'เครดิตที่ผู้ให้บริการโมเดลหมด# เลือกโมเดลอื่นก่อน', 'The provider account is out of credit#. Pick another model.'],
    [/AI is paused for now/, 'AI หยุดพักชั่วคราว เป็นปัญหาฝั่งเรา ลองใหม่ได้ในอีกสักพัก', 'The AI is paused for now. The problem is on our side. Try again later.'],
    [/cannot answer this request for now/, 'โมเดลนี้ตอบคำขอนี้ไม่ได้ชั่วคราว เป็นปัญหาฝั่งเรา ลองโมเดลที่เล็กกว่า หรือลองใหม่ในอีกสักพัก', 'This model cannot answer this request for now. The problem is on our side. Try a smaller model, or try again later.'],
    [/temporarily unavailable at the provider/, 'โมเดลนี้ใช้ไม่ได้ชั่วคราว# เลือกโมเดลอื่นก่อน', 'This model is temporarily unavailable#. Pick another model.'],
    [/provider had a problem|(?:upstream|HTTP) 5\d\d/, 'ระบบของผู้ให้บริการโมเดลมีปัญหา# ลองใหม่อีกครั้ง', 'The model provider had a problem#. Try again.'],
    [/would not make this image/, 'ผู้ให้บริการไม่ยอมทำรูปนี้ มักเป็นตัวละคร แบรนด์ หรือคนดัง ลองบรรยายเป็นสไตล์ของคุณเอง', 'The provider would not make this image, often a famous character, brand or person. Describe your own style instead.'],
    [/because of its content filter/, 'ผู้ให้บริการไม่ตอบคำขอนี้ เพราะติดตัวกรองเนื้อหา ลองปรับคำขอ หรือเลือกโมเดลอื่น', 'The provider declined this request because of its content filter. Rephrase it or pick another model.'],
    [/sent an empty reply/, 'โมเดลส่งคำตอบว่างกลับมา ลองปรับคำขอ หรือเลือกโมเดลอื่น', 'The model sent an empty reply. Rephrase the request or pick another model.'],
    [/used all its room for thinking/, 'โมเดลคิดจนเต็มพื้นที่ จึงไม่ได้เขียนคำตอบ ลดระดับความคิด หรือสั่งให้น้อยลงในครั้งเดียว', 'The model used all its room for thinking. Lower the effort or ask for less at once.'],
    [/used every step for tools/, 'โมเดลใช้เครื่องมือจนครบจำนวนครั้ง จึงไม่ได้เขียนคำตอบ ลองใหม่ หรือเลือกโมเดลอื่น', 'The model used every step for tools and wrote no answer. Try again or pick another model.'],
    [/provider refused the request|(?:upstream|HTTP) 4\d\d/, 'ผู้ให้บริการโมเดลไม่รับคำขอนี้# ลองปรับคำขอ หรือเลือกโมเดลอื่น', 'The model provider refused the request#. Rephrase it or pick another model.'],
    [/^Paused\.$/, 'Dex พักอยู่ตอนถึงงานนี้', 'The Dex was paused.'], [/^The Dex was removed\.$/, 'Dex ตัวนี้ถูกลบไปแล้ว', 'The Dex was removed.'], [/^The job was stopped\.$/, 'งานถูกหยุดไว้', 'The job was stopped.'],
    [/^Job cap reached\.$/, 'งานถึงเพดานที่ตั้งไว้', 'The job reached its cap.'], [/^The model sent no text\./, 'โมเดลไม่ได้เขียนอะไรกลับมา ลองใหม่ หรือเลือกโมเดลอื่น', 'The model sent no text. Try again or pick another model.'],
    [/^Read and accept the terms for /, 'ยังไม่ได้ยอมรับเงื่อนไขของค่ายนี้ เปิดหน้าบัญชี AI เพื่ออ่านก่อน', 'The terms of this company are not accepted yet. Open AI accounts and read them first.'], [/^The instructions and the text are too long for one run\./, 'คำสั่งกับข้อความยาวเกินไปสำหรับงานเดียว ย่อแล้วลองใหม่', 'The instructions and the text are too long for one run. Shorten them and try again.'],
    [/^\d+ requests of .+ still waiting for your answer/, 'Dex ตัวนี้ขอใช้คอมของคุณค้างไว้เต็มจำนวนแล้ว ตัดสินคำขอเดิมก่อน', 'This Dex already has as many open requests to use your computer as it can have. Decide on them first.'], [/ is not allowed to use your computer\.$/, 'Dex ตัวนี้ไม่ได้รับอนุญาตให้ใช้คอมของคุณ', 'This Dex is not allowed to use your computer.'],
    [/^There is no text to work on\.$/, 'ยังไม่มีข้อความให้ทำ วางข้อความหรือแนบไฟล์ก่อน', 'There is no text to work on. Paste a text or attach a file.'], ...ENDS,
  ];
  const reason = s => { const t = String(s || '').trim(), cut = /^Part (\d+) of (\d+) failed: ([\s\S]*?) The parts before it are saved/.exec(t); // งานแปลยาว: ท่อนก่อนหน้าเก็บไว้แล้ว
    if (cut) return L4(`ติดที่ท่อน ${cut[1]} จาก ${cut[2]} ท่อนก่อนหน้าเก็บไว้แล้ว กดทำต่อได้ · ${reason(cut[3])}`, `Part ${cut[1]} of ${cut[2]} did not work. The parts before it are saved, so you can continue from there. ${reason(cut[3])}`);
    const hit = WHY.find(w => w[0].test(t)), code = t.match(/(?:upstream |HTTP |\()(\d{3})\b/)?.[1]; return hit ? hit[2] ? L4(hit[1], hit[2]).replace('#', code ? `\u00a0(${code})` : '') : L4(t.replace(hit[0], hit[1]), t) : window.i18nText?.(t) || t; };
  // ประโยคที่ระบบเขียนลงเธรดเอง (ไม่ใช่คำของผู้ใช้หรือของ Dex)
  const SAID = [[/^The limit of (.+) \(([^()]+)\) is full, so (.+) waits\. It goes on by itself when the limit resets\.$/, 'ลิมิตของ $1 ($2) เต็ม $3 จึงรอ และจะทำต่อเองเมื่อลิมิตรีเซ็ต'], [/^The limit of (.+) \(([^()]+)\) is full, so (.+) waits\. (.+) did not say when it resets, so .+ tries again in about (\d+) hours?\.$/, 'ลิมิตของ $1 ($2) เต็ม $3 จึงรอ $4 ไม่ได้บอกว่ารีเซ็ตเมื่อไร จึงจะลองใหม่ในอีกราว $5 ชั่วโมง'],
    [/^The limit of (.+) \(([^()]+)\) is full, so (.+) goes on with a Kyber model\.$/, 'ลิมิตของ $1 ($2) เต็ม $3 จึงทำต่อด้วยโมเดล Kyber'], [/^The limit of (.+) \(([^()]+)\) is full, so (.+) goes on with (.+)\.$/, 'ลิมิตของ $1 ($2) เต็ม $3 จึงทำต่อด้วย $4'], [/^The limit of (.+) \(([^()]+)\) has reset, so (.+) goes on\.$/, 'ลิมิตของ $1 ($2) รีเซ็ตแล้ว $3 ทำต่อแล้ว'],
    [/^Stopped by you\.$/, 'คุณกดหยุด'], [/^Stopped\.$/, 'หยุดแล้ว'], [/^Nobody answered for (\d+) days, so this job was stopped\.$/, 'ไม่มีคำตอบมา $1 วัน งานนี้จึงหยุด'], [/^Start the plan\.$/, 'เริ่มตามแผน'], [/^Stop this job\.$/, 'หยุดงานนี้'], [/^Continue this job\.$/, 'ทำงานนี้ต่อ'], [/^Try the failed steps again\.$/, 'ลองขั้นที่ไม่สำเร็จใหม่'], [/^Try this step again: (.+)$/, 'ลองขั้นนี้ใหม่: $1'],
    [/^Raise the cap to ฿(\S+) and continue\.$/, 'เพิ่มเพดานเป็น ฿$1 แล้วทำต่อ'], [/^I changed the plan: (\d+) steps?\.$/, 'แก้แผนแล้ว เหลือ $1 ขั้น'], [/^This job reached its cap of ฿(\S+), so the team stopped\. Raise the cap to continue\.$/, 'งานนี้ถึงเพดาน ฿$1 ทีมจึงหยุดไว้ เพิ่มเพดานเพื่อทำต่อ'],
    [/^(.+) reached today's cap of ฿(\S+)\. The task waits until midnight or until you raise the cap\.$/, '$1 ใช้ครบเพดานวันนี้ ฿$2 แล้ว งานรอถึงเที่ยงคืน หรือจนกว่าจะเพิ่มเพดาน'], [/^(.+) is paused, so this task did not run\.$/, '$1 พักอยู่ จึงยังไม่ได้ทำงานนี้'],
    [/^(.+) is paused, so this step stopped after (\d+) of (\d+) parts\.$/, '$1 พักอยู่ ขั้นนี้จึงหยุดหลังทำไป $2 จาก $3 ท่อน'], [/^(.+) is paused, so this task stopped where it was\. Resume it, then press Continue\.$/, '$1 พักอยู่ งานจึงค้างไว้ เปิดให้ทำงานแล้วกดทำต่อ'],
    [/^I split this into (\d+) sub-agents working in parallel: /, 'แบ่งงานให้ผู้ช่วย $1 ตัวทำพร้อมกัน: '], [/^Kyber assembled (.+?) from (\d+) parts\. Checking it now\.$/, 'ประกอบ $1 จาก $2 ส่วนแล้ว กำลังตรวจ'], [/^Kyber assembled (.+?) from (\d+) parts; still missing: (.+?)\. Checking it now\.$/, 'ประกอบ $1 จาก $2 ส่วนแล้ว ยังขาด $3 กำลังตรวจ']];
  const ASIDE = / (?:Your folder was not changed\.|Most of the files disappeared from the working copy|New packages: run )| (?:was|were) also changed by (?:someone else|another job) meanwhile/; // ประโยคเรื่องโฟลเดอร์ที่ต่อท้ายเหตุ (laneNote ใน src/dex.js)
  const said = s => { const m = ASIDE.exec(s), at = !m ? 0 : m[0].includes('also') ? s.lastIndexOf('. ', m.index) + 1 : m.index, why = at > 0 && s.slice(0, at), head = why && said(why); if (why && head !== why) return head + ' ' + noteTalk(s.slice(at + 1));
    const bad = /^(This run failed|I could not create the image): ([\s\S]*)$/.exec(s); if (bad) return (bad[1][0] === 'T' ? L4('ทำไม่สำเร็จ: ', 'This run failed: ') : L4('ทำรูปไม่ได้: ', 'I could not create the image: ')) + reason(bad[2]);
    const hit = window.LANG === 'en' ? 0 : SAID.find(x => x[0].test(s)); return hit ? s.replace(hit[0], hit[1]) : s; };

  /** รายงานของงานที่ไม่สำเร็จหรือถูกหยุด: มีคำนำของระบบก็แปลทั้งประโยค ไม่มีก็คือตัวเหตุเอง */
  const endSaid = s => { const t = String(s || ''), x = said(t); return x === t ? noteTalk(reason(t)) : x; };

  function planCard(j) {
    if (!j) return '';
    // ขั้นที่ยังไม่ได้ผล (เงื่อนไขเดียวกับ redoSteps ใน src/dex.js) · again = ทำเฉพาะขั้นพวกนี้ใหม่
    const left = j.steps.filter(s => s.status === 'failed' || (s.status === 'stopped' && (!s.report || ['Paused.', 'The job was stopped.'].includes(s.report)))), n = left.length, why = [...left].reverse().find(s => s.report);
    const again = left.some(s => dexOf(s.dex_id)?.active) ? btn('jretry:' + j.id, 'redo', j.status === 'stopped' ? L4('ทำงานนี้ต่อ', 'Continue job') : n > 1 ? L4(`ลอง ${n} ขั้นที่ไม่สำเร็จใหม่`, `Retry ${n} failed steps`) : L4('ลองขั้นที่ไม่สำเร็จใหม่', 'Retry the failed step'), 'pill') : '';
    const rows = j.steps.filter(s => !s.summary).map(s => { const st = { held: 'Waiting for budget', planned: 'Queued', queued: 'Queued', working: 'Working', waiting: haltOf(s) ? 'Needs you' : [...(thread.runs || []), ...bdata.runs].some(r => r.task_id === s.id && r.status === 'paused') ? 'Paused' : 'On a computer', done: 'Done', failed: 'Failed', stopped: j.note === 'cap' ? 'Needs you' : 'Stopped' }[s.held ? 'held' : s.status] || s.status;
      return `<div class="row item">${mark(s.dex_id)}<div class="grow">${esc(s.title)}<small>${name(s.dex_id)} · <span class="aaMine">${esc(brain(dexOf(s.dex_id)))}</span></small></div><div class="estimate">${s.cost || ['done', 'failed'].includes(s.status) ? money(s.cost || 0) : s.est ? '~' + money(s.est) : ''}<small class="${st === 'Done' ? 'good' : st === 'Queued' ? '' : 'accent'}">${st}</small></div></div>`; }).join('');
    const foot = j.status === 'planned' ? `<p class="small">${L4('ทีมเริ่มเมื่อคุณกดเริ่มตามแผน', 'The team starts when you press Start plan.')}</p><div class="actions">` + btn('jstart:' + j.id, 'bolt', 'Start plan', 'primary') + btn('jplan:' + j.id, 'edit', 'Edit plan', 'pill') + btn('jstop:' + j.id, '', 'Discard', 'small') + '</div>'
      : j.status === 'stopped' && j.note === 'cap' ? `<p>${L4('งานถัดไปจะเกินเพดาน เพิ่มเพดานเพื่อให้ทีมทำต่อ', 'The team stopped at the cap. Raise it to continue.')}</p><div class="actions">${btn('jraise:' + j.id, 'bolt', 'Raise cap', 'primary') + btn('jplan:' + j.id, 'edit', 'Edit plan', 'pill') + btn('jstop:' + j.id, '', 'Stop job', 'small')}</div>`
        : j.status === 'running' ? `<p class="small">${GOES_ON}</p><div class="actions">` + (n ? again : '') + btn('jstop:' + j.id, 'stop', 'Stop job', 'pill') + '</div>'
          : (j.status !== 'done' ? '<p class="small">Stopped.</p>' : n ? `<p>${L4(`จบแล้ว แต่ไม่สำเร็จ ${n} ขั้น`, `Finished, but ${n} step${n > 1 ? 's' : ''} did not work.`)}${why ? `<br><small>${text(endSaid(why.report))}</small>` : ''}</p>` : '<p class="good">Finished.</p>') + (n && again ? `<div class="actions">${again}</div>` : '');
    return `<section class="card plan"><div class="row kicker">${icon('spark')} ${j.lead_id ? 'Lead’s plan' : 'Team job'}</div><h3>${esc(j.title)}</h3>${rows}<footer><div class="row"><b class="grow">${j.status === 'planned' ? 'Total estimate' : 'Spent'}</b><b>${money(j.status === 'planned' ? j.est : j.spent)}</b></div><small>Stops at ${money(j.cap)} for this job</small>${foot}</footer></section>`;
  }
  // โมเดลอีกตัวตรวจงานนี้แล้ว (src/dexcheck.js) · จุดที่น่าจะพลาดซ้ำ: กดรับ = ต่อท้ายคำสั่งประจำใน Studio · ruled = กดไปแล้วในหน้านี้
  const ruled = new Map();
  function checkedLine(task, dex, c) {
    const n = +c.n || 0, left = +c.left || 0, app = esc(c.app || L4('ผู้ตรวจ', 'The checker')), st = c.bad ? 'bad' : left ? 'left' : 'ok', rs = ruled.get(task) || c.rs;
    const say = c.bad ? L4(`${app} ตรวจไม่สำเร็จ งานนี้ยังไม่ได้ตรวจ`, `${app}: the check did not work, so this work is unchecked`) : !n ? L4(`${app} ตรวจแล้ว ไม่พบจุดผิด`, `${app} checked it and found no faults`) : left ? L4(`${app} พบ ${n} จุด แก้แล้ว ยังเหลือ ${left} จุดที่ควรดูเอง`, `${app} found ${n} ${n === 1 ? 'fault' : 'faults'}. After the fix, ${left} ${left === 1 ? 'is' : 'are'} left for you to look at`) : L4(`${app} พบ ${n} จุด แก้แล้ว`, `${app} found ${n} ${n === 1 ? 'fault' : 'faults'}, now fixed`);
    return `<div class="checked" data-st="${st}"><p>${ic(st === 'ok' ? 'shield' : 'alert')}<span>${say}</span></p>${!c.rule ? '' : rs ? `<small>${rs === 'added' ? L4(`${name(dex)} จะทำตามข้อนี้ทุกครั้ง`, `${name(dex)} will follow this every time`) : L4('ไม่เก็บข้อนี้', 'Not kept')}: <span data-notr>${esc(c.rule)}</span></small>`
      : `<div class="checkedRule"><small>${L4(`ให้ ${name(dex)} จำไว้ จะได้ไม่พลาดซ้ำไหม`, `Have ${name(dex)} keep this, so it does not happen again?`)}</small><b data-notr>${esc(c.rule)}</b><div class="actions"><button type="button" class="pill" data-act="rule:${task}" data-do="add">${ic('check')}${L4('จำไว้', 'Keep it')}</button><button type="button" class="pill" data-act="rule:${task}" data-do="skip">${L4('ไม่ต้อง', 'No')}</button></div></div>`}</div>`;
  }
  async function keepRule(b, task) {
    const box = b.closest('.checkedRule'), want = box.querySelector('b').textContent; box.querySelectorAll('button').forEach(x => { x.disabled = true; });
    try {
      const { retro } = await api('/dex/item/' + task + '/retro'), idx = (retro?.rules || []).findIndex(r => r.rule === want), now = retro?.rules[idx]?.state;
      if (idx < 0) throw new Error(L4('ไม่พบข้อนี้แล้ว', 'This suggestion is gone.'));
      if (now === 'new') await api('/dex/retro/' + retro.id, { method: 'POST', body: { idx, action: b.dataset.do } });
      ruled.set(task, now === 'new' ? b.dataset.do === 'add' ? 'added' : 'skipped' : now); render();
    } catch (x) { tell(x.message, 'bad'); box.querySelectorAll('button').forEach(x => { x.disabled = false; }); }
  }
  // เรื่องที่ Dex จำไว้จากงานนี้ (src/memory.js): เอาออกได้ตรงนี้ · forgot = กดไปแล้วในหน้านี้
  const forgot = new Set(), memLines = list => (Array.isArray(list) ? list : []).map(n => { const off = forgot.has(n.id); return `<div class="row memline"><small class="grow">${off ? L4('เอาออกแล้ว', 'Removed') : L4('จำไว้แล้ว', 'Remembered')} · <span data-notr>${esc(n.text)}</span></small>${off ? '' : `<button type="button" class="pill" data-act="memundo:${+n.id}" data-text="${esc(n.text)}">${L4('เอาออก', 'Undo')}</button>`}</div>`; }).join('');
  const STOPPED = /^The limit of .+ is full$| is signed out$| is not (?:installed )?on your computer any more$/; // หัวการ์ดจาก src/dexaccts.js
  function msg(m) {
    const by = m.who;
    if (!by && m.kind === 'handoff') return '';
    const x = m.data || {};
    if (!by) return `<div class="mine">${cur < 0 ? '<small>' + L4('ถึง ', 'to ') + name(m.dex_id) + '</small>' : ''}${text(said(m.body))}${x.chars > m.body.length ? '…' : ''}${x.doc ? `<small>${esc(x.doc.name)} · ${chars(x.doc.chars)}</small>` : x.chars ? `<small>${chars(x.chars)}</small>` : ''}${x.pics?.length ? `<div class="minePics">${x.pics.filter(u => /^(?:\/api\/img\/|data:image\/jpeg;)/.test(u)).map(u => `<img src="${esc(u)}" alt="${L4('รูปที่แนบ', 'Attached picture')}" loading="lazy">`).join('')}</div>` : ''}</div>`;
    if (m.kind === 'connect') return post(by, m.at, connectionCard(thread.connections?.find(a => a.id === x.spec_id)));
    if (m.kind === 'brief') return post(by, m.at, `<div class="row kicker">${icon('sun')} Morning brief</div><div class="headline">${esc(m.body)}</div>`);
    if (m.kind === 'plan') return post(by, m.at, planCard(D.jobs.find(j => j.id === x.job_id)) || '<small>Plan · ' + esc(m.body) + '</small>');
    if (m.kind === 'handoff') { const t = D.tasks.find(t => t.id === x.item_id), st = !t ? 'Handed off' : { queued: 'Handed off', working: 'Picked up', done: 'Done', failed: 'Failed', stopped: 'Stopped' }[t.status] || t.status;
      return post(by, m.at, `<b class="accent">@${name(x.to)}</b> ${text(m.body)}<div class="row handoff">${mark(x.from)} → ${mark(x.to)}<span class="grow">${esc((t?.title || m.body).slice(0, 90))}<small style="display:block">${st === 'Done' ? '<span class="good">Done</span>' : st}</small></span></div>`); }
    if (m.kind === 'approval') { const a = D.approvals.find(a => a.id === x.item_id); return post(by, m.at, a ? approvalCard(a) : `<small>${icon('lock')} ${esc(m.body)} · decided</small>`); }
    if (m.kind === 'finding') { const c = D.items.find(i => i.id === x.item_id);
      const open = stops().find(c => c.id === x.item_id); if (open) return post(by, m.at, stopCard(open));
      if (STOPPED.test(m.body)) return post(by, m.at, `<small class="aaPast">${icon(/^The limit/.test(m.body) ? 'clock' : 'lock')}<span><span>${esc(m.body)}</span>${c?.report ? ` · <span>${esc(c.report)}</span>` : ''}</span></small>`);
      return post(by, m.at, `${esc(m.body)}${c?.body ? `<div class="evidence">${esc(c.body)}</div>` : ''}${c && c.status === 'new' ? '<div class="actions">' + btn('work:' + c.id, 'edit', esc(c.next || 'Fix it'), 'pill') + btn('dismiss:' + c.id, '', 'Not now', 'pill') + '</div>' : c ? `<small>${esc(c.status === 'working' ? 'Working on it' : c.status === 'done' && (c.report || '').length > 120 ? 'Done · the full reply is in this thread' : c.report || c.status)}</small>` : ''}`); } // รายงานยาวมีเป็นข้อความของ Dex อยู่แล้ว ไม่ซ้ำใต้การ์ด
    if (m.kind === 'note') { const t = x.task_id && !thread.msgs.some(o => o.id > m.id && o.kind === 'note' && o.data?.task_id === x.task_id) && D.tasks.find(t => t.id === x.task_id); return post(by, m.at, `<small>${text(said(m.body))}</small>` + (t && finished(t) && t.status !== 'done' ? (partly(t.work) ? workCard(t.id, t.work) : '') + redo(t) : '')); }
    if (m.kind === 'computer') return post(by, m.at, runCard((thread.runs || []).find(r => r.id === x.run_id), m.body));
    if (m.kind === 'report' && x.run_id) { const r = (thread.runs || []).find(r => r.id === x.run_id); return post(by, m.at, text(runTalk(m.body)) + (r?.final && r.final.length > m.body.length ? `<details class="full"><summary>Full report</summary>${text(r.final)}</details>` : '') + (r?.changed?.length ? `<div class="files">${r.changed.slice(0, 12).map(esc).join('<br>')}${r.changed.length > 12 ? '<br>+' + (r.changed.length - 12) + ' more' : ''}</div>` : '')); }
    const left = Array.isArray(x.files) ? x.files.filter(f => f !== x.work?.name) : [], made = madeOf(x.made), body = x.run ? runBody(m.body, made) : m.body; // left: ตัวฉบับเปิดจากการ์ดแล้ว ไม่ซ้ำในบรรทัดไฟล์ · made: ไฟล์ที่ไม่ใช่ข้อความจากงานบนบัญชีของลูกค้า
    return post(by, m.at, (x.work && x.task_id ? workCard(+x.task_id, x.work, body) : m.kind === 'report' ? prose(body) : text(body)) + (m.kind === 'report' && /^\/api\/img\//.test(x.image || '') ? `<a href="${esc(x.image)}" target="_blank" rel="noopener"><img class="shot" src="${esc(x.image)}" alt="Image made by ${esc(name(by))}" loading="lazy"></a>` : '') + (m.kind === 'report' && x.task_id && left.length + made.length ? `<p class="dfiles">Files: ${[...left.map(f => `<a href="/api/dex/item/${+x.task_id}/file?name=${encodeURIComponent(f)}" download="${esc(f)}">${esc(f)}</a>${/\.html$/i.test(f) ? `<button type="button" data-act="publish-file:${+x.task_id}" data-name="${esc(f)}">Publish</button>` : ''}`), ...madeLinks(made)].join(' · ')}</p>` : '') + (m.kind === 'report' && x.task_id ? runActions({ ...(D.tasks.find(t => t.id === x.task_id) || { id: +x.task_id, dex_id: by, status: 'done', html: x.files?.filter(n => /\.html$/i.test(n)) }), steps: Date.now() - m.at < 14 * 864e5 ? +x.steps || 0 : 0 }) : '') + (m.kind === 'report' && x.chk ? checkedLine(+x.task_id, by, x.chk) : '') + memLines(x.mem));
  }
  const madeOf = l => (Array.isArray(l) ? l : []).filter(f => f?.name && /^\/api\/(?:img\/|dex\/run\/\d+\/file\?)/.test(f.url || '')), madeLinks = l => l.map(f => `<a href="${esc(f.url)}" download="${esc(f.name)}">${esc(f.name)}</a>`);
  const runBody = (s, made) => { const names = made.filter(f => !f.url.startsWith('/api/img/')).map(f => f.name), last = `Files: ${names.slice(0, 12).join(', ')}${names.length > 12 ? ` and ${names.length - 12} more` : ''}.`; if (names.length && s.endsWith(last)) s = s.slice(0, -last.length);
    return noteTalk(s.replace(/(^|\s)Image: https?:\/\/[^\s/]+(\/api\/img\/\S+)/g, (all, a, u) => made.some(f => f.url === u) ? a : all).trim()); };
  const RUN_ST = { ask: ['รออนุมัติ', 'Waiting for your approval'], queued: ['รอคอมของคุณ', 'Waiting for your computer'], running: ['กำลังทำ', 'Running'], done: ['เสร็จแล้ว', 'Done'], failed: ['ไม่สำเร็จ', 'Failed'], stopped: ['หยุดแล้ว', 'Stopped'], denied: ['ไม่อนุมัติ', 'Discarded'], paused: ['พักไว้', 'Paused'] };
  const wentOn = r => !r.went ? '' : r.went < 0 ? L4('ทำต่อด้วยโมเดล Kyber', 'Went on with a Kyber model') : (a => a && a.id !== r.acct?.id ? `${L4('ทำต่อด้วย', 'Went on with')} <span class="aaMine">${esc(DXA.title(a))}</span>` : L4('ทำต่อแล้ว', 'Went on'))(runBy(r.went)?.acct);
  const runSt = r => wentOn(r) || (r.status === 'queued' && r.place === 'cloud' ? L4('รอ Kyber Cloud', 'Waiting for Kyber Cloud') : RUN_ST[r.status] ? L4(...RUN_ST[r.status]) : esc(r.status));
  const placeOf = r => r.acct ? `<span class="aaMine">${esc(DXA.title(r.acct))}</span>` : r.place === 'cloud' ? 'Kyber Cloud' : L4('คอมของฉัน', 'My computer'); // งานบนบัญชีของลูกค้า: ชื่อบัญชี
  // ข้อความที่ระบบเขียนเองเรื่องงานบนเครื่อง (ไม่ใช่คำของ Dex): แอปบนคอมและเซิร์ฟเวอร์ส่งเป็นอังกฤษ หน้าเว็บไทยแปลให้
  const few = f => f.replace(/ and (\d+) more$/, ' และอีก $1 ไฟล์');
  const RUN_TH = [[/^(Finished|Stopped|Failed) on (My computer|Kyber Cloud)(?: · (\d+) files? changed| \((\d+) files? changed\))?\. */, (_, a, b, m, n) => `${{ Finished: 'ทำเสร็จ', Stopped: 'หยุดแล้ว', Failed: 'ทำไม่สำเร็จ' }[a]}บน${b === 'My computer' ? 'คอมของคุณ' : ' Kyber Cloud'}${m || n ? ` แก้ ${m || n} ไฟล์` : ''} · `], [/^Stopped by you\.|(· )Stopped by you\./, '$1คุณกดหยุด'],
    [/Your folder was not changed\. The unfinished files are in (\S+)\./, 'โฟลเดอร์ของคุณไม่เปลี่ยน งานที่ทำค้างไว้อยู่ใน $1'], [/Your folder was not changed\./, 'โฟลเดอร์ของคุณไม่เปลี่ยน'],
    [/(\S[^.]*(?:\.\w[^.]*)*?) (?:was|were) also changed by someone else meanwhile, so your version stays and this job's version is in (\S+)\./, '$1 ถูกแก้จากที่อื่นระหว่างทำด้วย จึงเก็บฉบับของคุณไว้ ส่วนฉบับของงานนี้อยู่ใน $2'], [/(\S[^.]*(?:\.\w[^.]*)*?) (?:was|were) also changed by another job meanwhile, and both changes are in now\./, '$1 ถูกแก้จากอีกงานพร้อมกัน รวมให้ครบทั้งสองฝั่งแล้ว'], [/ and (\d+) more ถูกแก้/g, ' และอีก $1 ไฟล์ ถูกแก้'], [/New packages: run (.+?) in the folder\./, 'มีแพ็กเกจใหม่: รัน $1 ในโฟลเดอร์'], [/Most of the files disappeared from the working copy, so nothing was deleted in your folder\./, 'ไฟล์ส่วนใหญ่หายไปจากสำเนาที่ใช้ทำงาน จึงไม่ได้ลบอะไรในโฟลเดอร์ของคุณ'],
    [/(^|\s)(\d+) files? changed: ([^\n]+?)\.(?=\s|$)/, (_, a, n, f) => `${a}แก้ ${n} ไฟล์: ${few(f)}`], [/(^|\s)Not kept because of the size limit \((\d+) files, 300 KB each, 1\.2 MB together\): ([^\n]+?)\.(?=\s|$)/, (_, a, n, f) => `${a}ไม่ได้เก็บเพราะเกินขนาด (ไม่เกิน ${n} ไฟล์ ไฟล์ละ 300 KB รวม 1.2 MB): ${few(f)}`],
    [/(^|\s)Files: ([^\n]+?)\.$/, (_, a, f) => `${a}ไฟล์: ${few(f)}`], [/(^|\s)Image: (?=https?:\/\/)/g, '$1รูป: '],
    [/^Waiting for its turn in the folder$/, 'รอคิวใช้โฟลเดอร์จริง'], [/^Making its own copy of the folder$/, 'กำลังทำสำเนาของโฟลเดอร์'], [/^Joining its changes with another job$/, 'กำลังรวมกับงานที่แก้ไฟล์เดียวกัน'], [/^Putting the changed files into the folder$/, 'กำลังเอาไฟล์ที่แก้กลับเข้าโฟลเดอร์'], [/^Starting$/, 'กำลังเริ่ม'], [/^Step (\d+) · /, 'ขั้นที่ $1 · '], ...ENDS];
  // เครื่องมือล่าสุดของงานบนเครื่อง: ชื่อที่คนอ่านรู้เรื่อง ไม่ใช่ชื่อในโค้ด · ตัวที่ไม่มีในรายการบอกแค่ขั้นที่เท่าไร
  const RUN_DO = { todo_write: ['วางแผนงาน', 'Planning'], read_file: ['อ่าน', 'Reading'], write_file: ['เขียน', 'Writing'], edit_file: ['แก้', 'Editing'], multi_edit: ['แก้', 'Editing'], apply_patch: ['แก้ไฟล์', 'Editing files'], change_all: ['แก้ทั้งโปรเจกต์', 'Changing the whole project'], list_dir: ['ดูโฟลเดอร์', 'Looking through the folder'], glob: ['หาไฟล์', 'Finding files'], grep: ['ค้นในไฟล์', 'Searching the files'], delete_file: ['ลบ', 'Deleting'], move_file: ['ย้าย', 'Moving'], bash: ['รัน', 'Running'], run_tests: ['รันเทสต์', 'Running the tests'], browser: ['เปิดดู', 'Looking at'], check_page: ['ตรวจหน้าเว็บ', 'Checking the page'], web_search: ['ค้นเว็บ', 'Searching the web'], web_fetch: ['อ่านหน้าเว็บ', 'Reading a web page'] };
  const doTalk = (k, a) => { const w = Object.hasOwn(RUN_DO, k) && RUN_DO[k], x = String(a || '').replace(/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/?/, '').replace(/^\.\/?$/, '') || (k === 'browser' ? L4('หน้าเว็บ', 'the page') : ''); return w ? L4(...w) + (x ? ' ' + x : '') : ''; };
  const stepTalk = t => String(t || '').replace(/^Step (\d+) · ([a-z]\w*)(?: ([^]*))?$/, (_, n, k, a) => { const w = doTalk(k, a); return `Step ${n}${w ? ' · ' + w : ''}`; });
  const logTalk = l => { const m = /^([a-z]\w*)(?: ([^]*))?$/.exec(l); return m && doTalk(m[1], m[2]) || l; }; // บรรทัดที่ไม่ใช่เครื่องมือของเรา = คำของโปรแกรมนั้นเอง แสดงตามเดิม
  const logBox = r => { const l = (Array.isArray(r.log) ? r.log : []).filter(x => typeof x === 'string' && x.trim()); return l.length ? `<details class="aaLog"><summary>${L4(`ทำอะไรไปบ้าง · ${l.length}`, `What it did · ${l.length}`)}</summary><ol data-notr>${l.map(x => `<li>${esc(logTalk(x))}</li>`).join('')}</ol></details>` : ''; };
  const noteTalk = s => { const t = String(s || ''); return L4(RUN_TH.reduce((x, [re, to]) => x.replace(re, to), t), t); }, runTalk = s => noteTalk(stepTalk(s)); // noteTalk = รายงานทั้งฉบับ ("Step 1 · …" ในนั้นเป็นคำของ Dex)
  const soFar = r => { const l = madeOf(r.made); return l.length ? `<p class="dfiles">${L4('ไฟล์ที่ทำไว้แล้ว: ', 'Files made so far: ')}${madeLinks(l).join(' · ')}</p>` : ''; };
  function runCard(r, task) {
    if (!r) return `<small>${icon('computer')} ${esc((task || '').slice(0, 160))}</small>`;
    const live = r.status === 'queued' || r.status === 'running', off = r.status === 'paused', open = off && stops().some(c => stopOf(c).run === r.id); // open = การ์ดให้เลือกยังค้างอยู่ในเธรดนี้ ไม่ซ้ำปุ่ม
    if (off) return `<div class="run"><div class="row kicker mini aaHalt">${icon('clock')} ${placeOf(r)} <span class="aaNow accent">${DXA.paused(r, Date.now())}</span></div><div>${esc(r.task.slice(0, 400))}</div>${soFar(r)}${logBox(r)}${open ? '' : `<div class="actions">${btn('aachange:' + r.id, '', L4('เปลี่ยนวิธี', 'Change'), 'pill') + btn(`aago:${r.id}:stop`, 'stop', L4('หยุด', 'Stop'), 'pill')}</div>`}</div>`;
    const st = `<span class="${r.status === 'done' ? 'good' : live ? 'accent' : ''}">${runSt(r)}</span>${r.done_at ? ' · ' + hm(r.done_at) : ''}`;
    return `<div class="run"><div class="row kicker mini${r.acct ? ' aaHalt' : ''}">${icon(r.place === 'cloud' ? 'bolt' : 'computer')} ${placeOf(r)} ${r.acct ? `<span class="aaNow">${st}</span>` : '· ' + st}</div><div>${esc(r.task.slice(0, 400))}</div>${live && r.progress ? `<small class="progress" title="${esc(runTalk(r.progress))}">${esc(runTalk(r.progress))}</small>` : ''}${live ? '<div class="actions">' + btn('rstop:' + r.id, 'stop', L4('หยุด', 'Stop'), 'pill') + '</div>' : (r.status === 'done' ? '' : soFar(r)) + logBox(r)}</div>`;
  }
  function chat() {
    const d = cur >= 0 ? dexOf(cur) : null, ms = thread.msgs;
    if (loading) return skel;
    const local = D.tasks.filter(t => matches(t.thread || t.dex_id)), w = isWriter(d), reported = new Set(ms.filter(m => ['report', 'note'].includes(m.kind)).map(m => m.data?.task_id)); // มีบรรทัดในเธรดแล้ว (ผลงาน หรือเหตุที่ไม่สำเร็จ) ไม่ต้องซ้ำในรายการอื่น ๆ
    const task = +qs().get('task');
    let body = ms.map(m => task && m.data?.task_id === task ? '<div id="taskTarget">' + msg(m) + '</div>' : msg(m)).join('');
    if (!ms.length) body = d ? post(d.id, Date.now(), esc(d.role === 'lead' ? L4('สั่งงานใหญ่มาได้เลย ผมจะแบ่งงานให้ทีมแล้วรวมผลกลับมา', 'Give me a bigger request and I will plan it with the team.') : d.goal)) : `<p>${L4('ข้อความจาก Dex ทุกตัวจะอยู่ที่นี่ พิมพ์ @ เพื่อส่งถึง Dex ตัวไหนก็ได้', 'Messages from every Dex show up here. Type @ to message one.')}</p>`;
    const bd = thread.busy_dex && dexOf(thread.busy_dex) ? thread.busy_dex : d?.id ?? -1;
    const other = local.filter(t => finished(t) && !reported.has(t.id) && !t.summary && !(t.status === 'waiting' && (thread.runs || []).some(r => r.task_id === t.id))); // งานที่ยังอยู่บนเครื่องมีการ์ดในเธรดแล้ว ยังไม่ใช่งานที่จบ
    if (w) { // หยุดกลางคัน: บอกในเธรดเลยว่าหยุดแล้วและทำต่อได้ (งานอื่นที่จบไปอยู่ในแท็บ Tasks)
      const t = other.reduce((a, t) => t.id > (a?.id || 0) ? t : a, null);
      if (t?.status === 'stopped' && !thread.busy && (!t.work || partly(t.work)) && !ms.some(m => m.data?.task_id > t.id)) body += post(d.id, t.done_at || t.at, `<small>${L4('หยุดแล้ว', 'Stopped.')}</small>` + (partly(t.work) ? workCard(t.id, t.work) : '') + redo(t));
    } else if (other.length) body += `<details><summary>Other finished runs · ${other.length}</summary>${other.map(t => `<div class="item runTitle">${esc(t.title)} · ${STAGE[t.status] || esc(t.status)}${runActions(t)}</div>`).join('')}</details>`;
    const active = local.find(t => t.status === 'working' && (!thread.busy_dex || t.dex_id === bd));
    if (thread.busy && w) body += writingNow(d);
    else if (thread.busy) body += `<article>${mark(bd, bd >= 0 ? 'work' : '')}<div><div class="by"><b>${bd >= 0 ? name(bd) : 'Your team'}</b></div><div class="now">${lights(dexOf(bd))}<small>${L4('กำลังทำงาน…', 'Working…')}</small></div>${active?.job_id ? '' : `<p class="small away">${GOES_ON}</p>`}${active ? runActions(active) : ''}</div></article>`;
    return (!d ? upcoming() : '') + (d && capped(d) ? `<div class="card" style="margin-bottom:20px">${L4('ถึงเพดานวันนี้แล้ว งานจะเริ่มใหม่ตอนเที่ยงคืน', 'Daily cap reached. Work resumes at midnight.')}</div>` : '') + '<div class="day">Recent</div>' + body;
  }

  // ---------- กระดานงาน ----------
  // ต้องทำ → กำลังทำ → กำลังตรวจ → รอคุณ → เสร็จแล้ว · การ์ดย้ายช่องเองตามสถานะจริง · จอเล็กถามเซิร์ฟเวอร์ทุก 2.5 วิ เฉพาะตอนเปิดดูอยู่และมีงานวิ่ง (src/dexboard.js)
  const LANES = [['todo', L4('ต้องทำ', 'To do')], ['work', L4('กำลังทำ', 'Working')], ['check', L4('กำลังตรวจ', 'Checking')], ['need', L4('รอคุณ', 'Needs you')], ['done', L4('เสร็จแล้ว', 'Done')]];
  const VIEWS = [[3, L4('กระดาน', 'Board')], [0, L4('รายการ', 'List')], [1, 'Mine'], [2, "Lead's plan"]].slice(UI1 ? 0 : 1);
  const viewChips = () => `<div class="actions templates">${VIEWS.map(([n, t]) => btn('view:' + n, '', t, 'chip ' + (taskView === n ? 'on' : ''))).join('')}</div>`;
  let bdata = { live: {}, runs: [], done: {} }, bdT = 0, bdAt = 0, bdAsk = false, bdTick = 0, bdDone = '', bdAll = false;
  const boardOn = () => tab === 'Tasks' && taskView === 3 && !pageV && !start && !!$w('#board');
  const boardShell = () => `<div class="bdTop"><h1>Tasks</h1>${viewChips()}</div>
    <div class="bdStrip" role="group" aria-label="${L4('ไปที่ช่อง', 'Go to a column')}">${LANES.map(([k, t]) => `<button type="button" data-act="bdgo:${k}" data-to="${k}"><b>0</b>${t}</button>`).join('')}</div>
    <div class="bd" id="board">${LANES.map(([k, t]) => `<section class="bdCol" data-col="${k}" data-n="0" aria-label="${t}"><h2><i class="bdDot" aria-hidden="true">${k === 'work' || k === 'check' ? '<u></u><u></u><u></u><u></u>' : ''}</i>${t}<b>0</b></h2><div class="bdBody"></div></section>`).join('')}</div>
    <p class="bdNone" hidden>${L4('ยังไม่มีงาน สั่งงานที่ช่องด้านล่าง แล้วการ์ดจะย้ายช่องเองจนเสร็จ', 'No tasks yet. Give one below and its card moves by itself until it is done.')}</p><p class="srOnly" id="bdsay" role="status"></p>`;
  const since = at => at ? `<time data-since="${at}">${elapsed(Date.now() - at)}</time>` : '';
  const openBtn = (a, t) => `<button type="button" class="bkOpen" data-act="${a}">${esc(t)}</button>`;
  const whoRow = (id, extra = '', r) => { const a = r ? r.acct : dexOf(id)?.acct; return `<div class="bkWho">${mark(id)}<span>${name(id)}${a ? `<small class="aaMine">${esc(DXA.title(a))}</small>` : ''}</span>${extra}</div>`; }; // ทำบนบัญชีของลูกค้า: บอกชื่อบัญชี
  /** การ์ดทุกใบกับช่องที่ควรอยู่ตอนนี้: คำขอและแผนที่รอตัดสิน งานทุกสถานะ และเรื่องที่ Dex แนะนำ */
  function boardCards() {
    const out = [], put = (col, k, h, more = {}) => out.push({ col, k, h, ...more }), jobs = D.jobs.filter(j => matches(j.lead_id ?? j.thread) || j.steps.some(s => matches(s.dex_id)));
    for (const c of stops().filter(c => matches(c.dex_id))) { const f = stopOf(c), t = c.task_id || runBy(f.run)?.task_id, title = c.full ? DXA.fullTitle(f) : DXA.outTitle(f), o = stopTools(c, { brief: true });
      put('need', t ? 't' + t : 'f' + f.run, `${openBtn('aalist:' + f.run, title)}<p data-notr>${c.full ? DXA.fullWhen(f, o.now) : DXA.outDo(f, o.here)}</p>${whoRow(c.dex_id, '', {})}${c.full ? DXA.choices(f, o) : DXA.outActs(f, o)}`, { say: title }); }
    for (const a of D.approvals.filter(a => matches(a.dex_id) && !stopOf(a))) { // กดอนุมัติจากการ์ดได้ต่อเมื่อเห็นรายละเอียดครบบนการ์ดแล้ว ไม่งั้นต้องเปิดดูก่อน
      const args = a.run_id ? '' : Object.entries(a.args || {}).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join('\n'), body = a.publish ? String(a.body || '').replace(/\s*Preview: \S+/, '') : a.body || '', whole = body.length + args.length <= 170 && !a.preview;
      const title = a.remember ? L4('ให้ Kyber จำเรื่องนี้ไหม', 'Should Kyber remember this?') : a.title, tool = a.remember || a.publish ? '' : [a.server, a.tool].filter(Boolean).join(' · ');
      put('need', a.task_id ? 't' + a.task_id : 'a' + a.id, `${openBtn('need:' + a.id, title)}${body ? `<p data-notr>${esc(body.slice(0, 170))}${body.length > 170 ? '…' : ''}</p>` : ''}${whole && (tool || args) ? `<pre data-notr>${esc([tool, args].filter(Boolean).join('\n'))}</pre>` : ''}${whoRow(a.dex_id)}<div class="actions">${whole ? btn('approve:' + a.id, 'check', a.remember ? L4('จำไว้', 'Remember') : a.publish ? 'Publish' : 'Approve', 'primary') : ''}${btn('need:' + a.id, '', whole ? L4('ดูเต็ม', 'Details') : L4('ดูแล้วตัดสิน', 'Review'), whole ? 'pill' : 'primary')}</div>`, { say: title });
    }
    for (const j of jobs.filter(j => j.status === 'planned' || (j.status === 'stopped' && j.note === 'cap'))) {
      const n = j.steps.filter(s => !s.summary).length, cap = j.status !== 'planned';
      put('need', 'j' + j.id, `${openBtn('needjob:' + j.id, j.title)}<p>${cap ? L4(`ถึงเพดาน ${money(j.cap)} ทีมจึงหยุดไว้`, `The team stopped at the cap of ${money(j.cap)}`) : L4(`แผน ${n} ขั้น · ประมาณ ${money(j.est)}`, `Plan of ${n} step${n === 1 ? '' : 's'} · about ${money(j.est)}`)}</p><div class="bkFaces">${[...new Set(j.steps.map(s => s.dex_id))].slice(0, 6).map(id => mark(id)).join('')}</div><div class="actions">${cap ? btn('jraise:' + j.id, 'bolt', 'Raise cap', 'primary') : btn('jstart:' + j.id, 'bolt', 'Start plan', 'primary')}${btn('needjob:' + j.id, '', L4('ดูแผน', 'See plan'), 'pill')}</div>`, { say: j.title });
    }
    const asked = new Set(D.approvals.map(a => a.run_id).filter(Boolean)), done = [], job = t => t.job_id && D.jobs.find(j => j.id === t.job_id), team = t => job(t) ? `<small class="bkJob">${esc(job(t).title)}</small>` : t.from_dex ? `<small class="bkJob">${L4('จาก ', 'from ') + name(t.from_dex)}</small>` : '';
    for (const t of D.tasks.filter(t => matches(t.dex_id)).reverse()) {
      const drop = !t.job_id && ['queued', 'working'].includes(t.status) ? btn('tstop:' + t.id, 'x', '', 'bkX', L4('หยุดงานนี้', 'Stop this task')) : '', more = { t, say: t.title };
      if (t.status === 'queued') { if (job(t)?.status === 'stopped') continue; put('todo', 't' + t.id, `${openBtn('bkopen:' + t.id, t.title)}${drop}${team(t)}${whoRow(t.dex_id, `<small>${t.held ? L4('รองบของพรุ่งนี้', 'Waiting for budget') : waitsFor(t) ? L4('รอขั้นก่อนหน้า', 'After the step before') : L4('รอคิว', 'In line')}</small>`)}`, more); }
      else if (t.status === 'working') { const l = bdata.live[t.id]; put(l?.stage === 'check' ? 'check' : 'work', 't' + t.id, `${openBtn('watch:' + t.id, t.title)}${drop}${team(t)}<div class="bkSee" aria-hidden="true"></div><small class="bkStep" data-notr></small>${whoRow(t.dex_id, since(l?.at))}`, { ...more, live: l || {} }); }
      else if (t.status === 'waiting') { const r = bdata.runs.find(r => r.task_id === t.id); if (haltOf(t)) continue; if (!r && !bdata.now || D.approvals.some(a => a.run_id && a.dex_id === t.dex_id) && !r) continue;
        put('work', 't' + t.id, `${openBtn('bkopen:' + t.id, t.title)}${team(t)}${r?.status === 'paused' ? `<p data-notr>${DXA.paused(r, Date.now())}</p>` : '<div class="bkSee" aria-hidden="true"></div><small class="bkStep" data-notr></small>'}${whoRow(t.dex_id, since(r?.status === 'paused' ? 0 : r?.started_at), r)}${r ? `<div class="actions">${r.status === 'paused' ? btn('aachange:' + r.id, '', L4('เปลี่ยนวิธี', 'Change'), 'pill') + btn(`aago:${r.id}:stop`, 'stop', L4('หยุด', 'Stop'), 'pill') : btn('rstop:' + r.id, 'stop', L4('หยุด', 'Stop'), 'pill')}</div>` : ''}`, { ...more, run: r || {} }); }
      else if (!t.summary && ['done', 'failed'].includes(t.status)) done.push(t);
    }
    for (const r of bdata.runs) if (!r.task_id && r.title && matches(r.dex_id) && !stops().some(c => stopOf(c).run === r.id)) put('work', 'r' + r.id, `${openBtn('inthread:' + r.dex_id, r.title)}<div class="bkSee" aria-hidden="true"></div><small class="bkStep" data-notr></small>${whoRow(r.dex_id, since(r.started_at))}<div class="actions">${btn('rstop:' + r.id, 'stop', L4('หยุด', 'Stop'), 'pill')}</div>`, { t: r, say: r.title, run: r }); // Dex ขอใช้เครื่องจากรอบเฝ้าเอง ไม่มีงานต้นทาง
    const sug = D.items.filter(i => i.status === 'new' && matches(i.dex_id) && !stopOf(i));
    for (const i of sug.slice(0, 3)) put('todo', 's' + i.id, `<small class="bkJob">${L4('แนะนำ', 'Suggested')}</small>${openBtn('inspect:' + i.id, i.title)}${btn('dismiss:' + i.id, 'x', '', 'bkX', 'Dismiss')}${whoRow(i.dex_id)}<div class="actions">${btn('work:' + i.id, '', 'Start', 'pill')}</div>`);
    if (sug.length > 3) put('todo', 'smore', btn('view:0', '', L4(`คำแนะนำอีก ${sug.length - 3} เรื่อง`, `${sug.length - 3} more suggestions`), 'bkMore'), { bare: true });
    done.sort((a, b) => (b.done_at || b.at) - (a.done_at || a.at)); const some = bdAll ? done : done.slice(0, 5);
    for (const t of some) {
      const x = bdata.done?.[t.id], bad = t.status === 'failed', body = bad ? endSaid(t.report) : t.work ? workName(t.work) : noteTalk(t.report);
      put('done', 't' + t.id, `${openBtn((t.work ? 'read:' : 'bkopen:') + t.id, t.title)}${team(t)}${x?.pic && !bad ? `<div class="bkSee"><img src="${esc(x.pic.u)}" loading="lazy" alt=""></div>` : body ? `<p data-notr>${esc(plainly(body).slice(0, 150))}</p>` : ''}${x?.chk ? `<small class="bkChk">${ic('shield')}${L4('ตรวจแล้ว', 'Checked')}</small>` : ''}${whoRow(t.dex_id, `<small${bad ? ' class="bad"' : ''}>${bad ? STAGE.failed : when(t.done_at || t.at)}</small>`)}${bad && redoBtn(t) ? `<div class="actions">${redoBtn(t)}</div>` : ''}`, { ...more1(t), bad });
    }
    if (done.length > some.length || bdAll && done.length > 5) put('done', 'dmore', btn('bdall', '', bdAll ? L4('ย่อรายการ', 'Show fewer') : L4(`ดูทั้งหมด ${done.length} งาน`, `Show all ${done.length}`), 'bkMore'), { bare: true });
    return out;
  }
  const more1 = t => ({ t, say: t.title }), plainly = s => String(s || '').replace(/```[\s\S]*?(```|$)/g, ' ').replace(/^\s*[#>|-]+\s*/gm, '').replace(/[*_`|]+/g, '').replace(/\s+/g, ' ').trim();
  /** จอเล็กในการ์ด: รูปที่ Dex เห็นอยู่ หรือท้ายข้อความที่กำลังเขียน และบรรทัดบอกว่าทำขั้นไหน */
  function boardScreen(e, c) {
    const see = e.querySelector('.bkSee'), line = e.querySelector('.bkStep'); if (!see || !line) return; const l = c.live, r = c.run;
    const pic = l ? (l.fresh || !l.tail) && l.pic?.u : r.shot_at ? `/api/dex/run/${r.id}/shot?t=${r.shot_at}` : '', text = l ? l.code ? String(l.tail || '') : String(l.tail || '').replace(/[*_`#|]+/g, '') : runTalk(r.progress);
    const h = pic ? `<img src="${esc(pic)}" alt="">` : text ? `<p class="${l?.code ? 'bkCode' : ''}">${esc(text)}</p>` : `<span class="bkIdle">${lights(dexOf(c.t.dex_id))}</span>`;
    if (see._h !== h) { const was = see.querySelector('p'), now = text && !pic && was; if (now) now.textContent = text; else see.innerHTML = h; see._h = h; see.toggleAttribute('data-long', !pic && !!text && see.firstElementChild.offsetHeight > see.clientHeight); }
    const s = l?.step, say = l ? s?.st === 'run' && typeof wkWord === 'function' && s.k !== 'think' ? wkWord(s) + (s.q ? ' ' + s.q : '') : l.help && l.help[0] < l.help[1] ? L4(`ผู้ช่วย ${l.help[1]} ตัวกำลังทำ เสร็จ ${l.help[0]}`, `${l.help[1]} helpers working, ${l.help[0]} done`) : l.chars && l.stage !== 'check' ? L4('กำลังเขียน…', 'Writing…') : DOING[l.stage] || DOING.think
      : r.status === 'running' ? r.acct ? L4(`กำลังทำใน ${r.acct.name} บนคอมของคุณ`, `Working in ${r.acct.name} on your computer`) : r.place === 'desktop' ? L4('กำลังทำบนคอมของคุณ', 'Working on your computer') : L4('กำลังทำบนเครื่องคลาวด์', 'Working on a cloud machine') : r.id ? r.place === 'desktop' ? L4('รอคอมของคุณว่าง', 'Waiting for your computer') : L4('รอเครื่องบนคลาวด์', 'Waiting for a cloud machine') : L4('รอผลจากเครื่อง', 'Waiting for the computer');
    if (line.textContent !== say) line.textContent = say;
  }
  function paintBoard() {
    const root = $w('#board'); if (!root) return; const first = !root.dataset.on, calm = first || matchMedia('(prefers-reduced-motion: reduce)').matches, cards = boardCards(), keys = new Set(cards.map(c => c.k));
    const had = new Map([...root.querySelectorAll('.bk')].map(e => [e.dataset.k, e])), was = new Map(), focus = sr.activeElement?.closest?.('.bk') && sr.activeElement; root.dataset.on = 1;
    if (!calm) for (const [k, e] of had) was.set(k, [e.getBoundingClientRect(), e.dataset.in]);
    for (const [k, e] of had) if (!keys.has(k)) e.remove();
    const said = [];
    for (const [id, title] of LANES) {
      const col = root.querySelector(`[data-col=${id}]`), box = col.querySelector('.bdBody'), mine = cards.filter(c => c.col === id), n = mine.filter(c => !c.bare).length + (id === 'done' && !bdAll ? Math.max(0, D.tasks.filter(t => matches(t.dex_id) && !t.summary && ['done', 'failed'].includes(t.status)).length - 5) : 0); let at = box.firstElementChild;
      col.dataset.n = n; col.querySelector('h2 b').textContent = n; const tile = $w(`.bdStrip [data-to=${id}]`); tile.dataset.n = n; tile.querySelector('b').textContent = n;
      for (const c of mine) {
        let e = had.get(c.k); if (!e) { e = document.createElement('article'); e.className = 'bk' + (c.bare ? ' bkBare' : ''); e.dataset.k = c.k; }
        if (e._h !== c.h) { e._h = c.h; e.innerHTML = c.h; DOTS.mount(e); if (c.h.includes('data-aa=')) DXA.tick(e, Date.now()); }
        if (e.dataset.in && e.dataset.in !== id && c.say) said.push(`${c.say}: ${title}`);
        e.dataset.in = id; e.toggleAttribute('data-bad', !!c.bad); if (c.live || c.run) boardScreen(e, c);
        if (e === at) at = at.nextElementSibling; else box.insertBefore(e, at);
      }
    }
    $w('.bdNone').hidden = cards.length > 0; if (said.length) $w('#bdsay').textContent = said.join(' · '); if (focus?.isConnected && sr.activeElement !== focus) focus.focus({ preventScroll: true });
    if (calm) return;
    for (const e of root.querySelectorAll('.bk')) { // ย้ายช่อง = ลอยจากที่เดิมไปที่ใหม่ · ใบใหม่ค่อย ๆ ขึ้น
      const [a, col] = was.get(e.dataset.k) || [], b = e.getBoundingClientRect(); if (!a) { e.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); continue; }
      const dx = a.left - b.left, dy = a.top - b.top, moved = col !== e.dataset.in; if (Math.abs(dx) + Math.abs(dy) < 1) continue;
      if (moved) { e.style.zIndex = 3; e.animate([{ boxShadow: '0 0 0 2px var(--v-accent), 0 24px 50px -24px var(--v-drop)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1500, easing: 'ease-out' }); }
      e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: moved ? 620 : 360, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(() => { e.style.zIndex = ''; }, () => {});
    }
  }
  /** รอบถามของกระดาน: งานวิ่งอยู่เท่านั้น · งานเริ่มหรือจบแล้ว = โหลดหน้าใหม่ทันที ไม่รอรอบใหญ่ */
  async function boardLook() {
    clearTimeout(bdT); bdT = 0; if (!boardOn() || bdAsk) return; const run = () => bdata.runs.length || D.tasks.some(t => ['working', 'waiting'].includes(t.status)), ends = D.tasks.filter(t => t.status === 'done').map(t => t.id).join(), want = ends !== bdDone;
    clearInterval(bdTick); bdTick = setInterval(() => { if (!boardOn()) return clearInterval(bdTick); for (const x of sr.querySelectorAll('#board [data-since]')) x.textContent = elapsed(Date.now() - x.dataset.since); }, 1000);
    if (!document.hidden && (run() || want || Date.now() - bdAt > 15e3)) {
      bdAsk = true; bdAt = Date.now(); const ran = bdata.runs.map(r => r.id); const r = await api('/dex/board' + (want ? '?done=1' : '')).catch(() => null); bdAsk = false;
      if (r?.live) { if (want) bdDone = ends; const skew = Date.now() - r.now; for (const l of Object.values(r.live)) l.at += skew; bdata = { ...r, done: r.done || bdata.done }; if (!boardOn()) return; paintBoard(); const now = Object.keys(r.live).sort().join(), had = D.tasks.filter(t => t.status === 'working').map(t => String(t.id)).sort().join(); if ((now !== had || ran.some(id => !r.runs.some(x => x.id === id))) && Date.now() - dAt > 1500) load(true); }
    }
    if (boardOn() && run()) bdT = setTimeout(boardLook, 2500);
  }
  function boardOpen(id) { // งานที่ยังไม่เริ่มหรือเสร็จแล้ว: คำสั่ง ผล และปุ่มของงาน
    const t = D.tasks.find(t => t.id === id); if (!t) return; const bad = t.status === 'failed';
    sheet(esc(t.title), `<div class="bkFull">${whoRow(t.dex_id, `<small>${STAGE[t.status] || esc(t.status)} · ${when(t.done_at || t.at)}${t.cost ? ' · ' + money(t.cost) : ''}</small>`)}${t.text && t.text !== t.title ? `<p class="small" data-notr>${text(t.text.slice(0, 600))}</p>` : ''}${t.report && finished(t) ? bad ? `<p>${text(endSaid(t.report))}</p>` : prose(noteTalk(t.report)) : ''}${runActions(t, true)}<div class="actions">${btn('inthread:' + (t.thread || t.dex_id), 'chat', L4('เปิดในแชต', 'Open in chat'), 'pill')}</div></div>`);
  }

  // ---------- Tasks ----------
  function tasks() {
    const head = '<h1>Tasks</h1>' + viewChips();
    const jobs = D.jobs.filter(j => matches(j.lead_id ?? j.thread) || j.steps.some(s => matches(s.dex_id)));
    if (taskView === 2) return head + (jobs.filter(j => j.lead_id).map(planCard).join('') || `<p>${L4('ยังไม่มีแผนของ Lead สั่งงานใหญ่ในแชตของ Lead ได้เลย', 'No plan yet. Ask Lead for something bigger in its chat.')}</p>`);
    const aps = D.approvals.filter(a => matches(a.dex_id) && !stopOf(a)), halts = stops().filter(c => matches(c.dex_id)), stuck = jobs.filter(j => j.status === 'planned' || (j.status === 'stopped' && j.note === 'cap'));
    const needs = halts.map(stopCard).join('') + aps.map(approvalCard).join('') + stuck.map(planCard).join('');
    const run = t => `<div class="row item"><span class="mini">${mark(t.dex_id)}</span><div class="grow runTitle">${esc(t.title)}<small>${name(t.dex_id)}${t.from_dex ? L4(' · จาก ', ' · from ') + name(t.from_dex) : ''}${t.job_id ? L4(' · งานทีม', ' · team job') : ''}${finished(t) ? ' · ' + (STAGE[t.status] || esc(t.status)) : ''}</small>${runActions(t, true)}</div>${going(t) ? `<small>${t.held ? 'Waiting for budget' : t.status === 'working' ? 'Working' : t.status === 'waiting' ? haltOf(t) || aps.some(a => a.task_id === t.id) ? 'Waiting for you' : 'On a computer' : 'Queued'}</small>` : ''}</div>`;
    const mine = t => !t.from_dex && !t.job_id;
    const ts = D.tasks.filter(t => matches(t.dex_id) && !t.summary && (taskView !== 1 || mine(t)));
    const sug = taskView === 1 ? [] : D.items.filter(i => i.status === 'new' && matches(i.dex_id) && !stopOf(i));
    const going = t => ['queued', 'working', 'waiting'].includes(t.status), done = ts.filter(t => !going(t) && finished(t)); // waiting = ทำบนเครื่อง หรือรอคุณตัดสิน
    const empty = `<div class="empty"><svg viewBox="0 0 110 64" aria-hidden="true"><circle cx="54" cy="32" r="19" fill="var(--sun)" stroke="none"/><path fill="var(--paper)" d="M6 44Q28 19 55 40T105 35V60H6" stroke="none"/><path d="M6 44Q28 19 55 40T105 35M17 51Q34 39 51 48T91 49M75 12l4 3 5-5"/></svg>Nothing urgent right now</div>`;
    return head + `<h2>Needs you</h2>${needs ? `<div class="needs">${needs}</div>` : empty}`
      + (taskView === 1 ? '' : `<h2>Suggested · ${sug.length}</h2>` + (sug.map(i => `<div class="item row"><span class="mini">${mark(i.dex_id)}</span><div class="grow">${esc(i.title)}<small class="reason" title="${esc(i.body || '')}">${esc(i.body || '')}</small></div>${btn('work:' + i.id, '', 'Start', 'pill') + btn('dismiss:' + i.id, 'x', '', '', 'Dismiss')}</div>`).join('') || '<p class="small">Nothing suggested.</p>'))
      + `<h2>In progress</h2>${ts.filter(going).map(run).join('') || '<p class="small">Nothing running.</p>'}`
      + (done.length ? `<details><summary>Finished · ${done.length}</summary>${done.map(t => run(t) + (t.report && !t.work ? `<p class="small">${esc((t.status === 'done' ? noteTalk : endSaid)(t.report).slice(0, 280))}</p>` : '')).join('')}</details>` : '');
  }

  // ---------- Create ----------
  const THUMB = { artifact: ['#e9c9af', 'web'], note: ['#d2d6df', 'file'], site: ['#b7cbc9', 'web'] };
  const thumb = t => UI1 ? `<span class="thumb"><canvas data-fig="${{ artifact: 'web', site: 'web' }[t] || t}" aria-hidden="true"></canvas></span>` : `<span class="thumb" style="--bg:${THUMB[t][0]};color:#252824">${icon(THUMB[t][1]).replace('<svg', '<svg class="ic"')}</span>`;
  function files() {
    const rows = (made?.items || []).filter(w => (maker < 0 || w.dex_id === maker) && (cur < 0 || maker >= 0 || !w.dex_id || w.dex_id === cur || (w.used_by || []).includes(cur)) && w.title.toLowerCase().includes(query.toLowerCase()));
    return rows.map((w, i) => btn('work-open:' + (made.items.indexOf(w)), '', thumb(w.type) + `<span>${esc(w.work ? workName(w.work) : w.title)}<small>${w.work ? workKind(w.work) + ' · ' + chars(w.work.chars) : { artifact: 'Web page', note: 'Note', site: 'Kyber Site' }[w.type]} · ${when(w.at)}</small>${w.dex_id ? `<small class="mini">${mark(w.dex_id)} Made by ${name(w.dex_id)}</small><small>${w.used_by?.length ? 'Used by ' + w.used_by.map(name).join(', ') : ''}</small>` : ''}</span>`, 'wide')).join('')
      || `<p>${made ? L4('ยังไม่มีงาน งานที่ Dex ทำเสร็จ หน้าเว็บที่สร้างในแชตของ Dex และ Kyber Site จะขึ้นที่นี่', 'Nothing yet. Finished work, pages made in a Dex chat and your Kyber Sites show up here.') : skel}</p>`;
  }
  const figs = () => sr.querySelectorAll('canvas[data-fig]').forEach(c => { if (!c.done) { c.done = 1; V1.thumb(c, c.dataset.fig); } }), drawFiles = () => { html('#files', files()); if (UI1) figs(); };
  function create() {
    if (!made && !making) making = api('/dex/create').then(r => { made = r; if (tab === 'Create' && !pageV) drawFiles(); }).catch(x => tell(x.message, 'bad')).finally(() => { making = null; }); // วาดซ้ำระหว่างรอ: ไม่ถามซ้ำ
    return `<div class="row"><h1 class="grow">Create</h1><select class="pill" id="maker" aria-label="Filter by Dex"><option value="-1">All Dexes</option>${order().map(d => `<option value="${d.id}" ${maker === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></div><p>${L4('งานที่ทีม Dex ทำ ใช้ร่วมกันได้ทุกตัว', 'Shared by your team of Dexes')}</p>
      <div class="row filters"><input class="field grow" id="search" placeholder="Search" aria-label="Search" value="${esc(query)}"></div><div id="files">${files()}</div>`;
  }

  // ---------- Computer ----------
  function computer() {
    if (!comp) { comp = { loading: true }; api('/dex/computer').then(async r => { comp = r; if (window.astraDesktop?.dex) comp.here = await window.astraDesktop.dex.state().catch(() => null); if (tab === 'Computer' && !pageV) html('#page', computer()); }).catch(x => { comp = null; tell(x.message, 'bad'); }); }
    if (comp.loading) return `<h1>Computer</h1><p class="small">Checking…</p>`;
    const dk = comp.desktop, here = comp.here, team = D.dexes.filter(d => d.role !== 'lead');
    const deskLine = here ? (here.on ? `${L4('เปิดอยู่บนเครื่องนี้', 'On for this computer')} · ${esc(here.folder || '')}${here.busy ? ' · ' + L4('กำลังทำงานให้', 'working for') + ' ' + esc([...new Set((here.jobs || [here.busy]).map(j => j.dex))].join(', ')) : ''}` : L4('ยังไม่ได้เปิดบนเครื่องนี้', 'Off on this computer'))
      : dk?.online ? `${L4('โฟลเดอร์', 'Folder')}: ${esc(dk.folder || '')}` : dk ? `${L4('ออฟไลน์', 'Offline')} · ${L4('เห็นล่าสุด', 'last seen')} ${when(dk.seen)}` : L4('ยังไม่ได้เปิด', 'Not set up');
    const deskAct = here ? btn('desk:' + (here.on ? 0 : 1), here.on ? '' : 'computer', here.on ? 'Turn off' : 'Allow this computer', here.on ? 'pill' : 'primary')
      : `<p class="small">${L4('เปิดในแอป Kyber บนคอม: คลิกขวาที่ไอคอนถาด แล้วเลือก "ให้ OpenDex ใช้เครื่องนี้"', 'In the Kyber desktop app, right-click the tray icon and choose "Let OpenDex use this computer".')}</p>${window.Capacitor?.isNativePlatform?.() ? '' : '<a class="pill" href="/#download">Get the desktop app</a>'}`;
    // หลายงานพร้อมกัน: แต่ละงานได้สำเนาของโฟลเดอร์ แล้วเอาเฉพาะไฟล์ที่แก้กลับเข้ามา · เลือกจำนวนได้เฉพาะบนเครื่องนั้น (แอป 0.24 ขึ้นไป)
    const slots = here?.on ? here.slots : dk?.slots, many = !slots ? '' : `<div class="machine many"><div>${L4('ทำพร้อมกันได้', 'Jobs at the same time')}<small style="display:block">${slots > 1 ? L4('แต่ละงานมีสำเนาของโฟลเดอร์ เทอร์มินัล และเบราว์เซอร์ของตัวเอง ไฟล์ที่แก้กลับเข้าโฟลเดอร์จริงเมื่องานเสร็จ', 'Each job gets its own copy of the folder, its own terminal and its own browser. Changed files go back into the real folder when it is done.') : L4('ทำทีละงานในโฟลเดอร์จริง', 'One job at a time, in the real folder.')}</small></div>${here?.on && window.astraDesktop.dex.slots ? `<select data-slots aria-label="${L4('จำนวนงานพร้อมกัน', 'Jobs at the same time')}">${[0, 1, 2, 3].map(n => `<option value="${n}" ${(here.want || 0) === n ? 'selected' : ''}>${n || L4('ตามแรมของเครื่อง', 'By memory')}${n ? '' : here.want ? '' : ` (${slots})`}</option>`).join('')}</select>` : `<b>${slots}</b>`}</div>`;
    const opt = d => { const c = d.computer, v = !c ? '' : c.place === 'desktop' ? 'desktop' : 'cloud:' + c.project_id;
      return `<option value="" ${v === '' ? 'selected' : ''}>No computer</option><option value="desktop" ${v === 'desktop' ? 'selected' : ''}>My computer</option>${(comp.projects || []).map(p => `<option value="cloud:${p.id}" ${v === 'cloud:' + p.id ? 'selected' : ''}>Kyber Cloud · ${esc(p.name)}</option>`).join('')}`; };
    const runs = (comp.runs || []).map(r => `<div class="row item">${mark(r.dex_id)}<div class="grow">${esc(r.task.slice(0, 120))}<small>${name(r.dex_id)} · ${placeOf(r)} · <span class="aaUnit">${runSt(r)} · ${when(r.at)}</span></small>${r.progress ? `<small>${esc(runTalk(r.progress))}</small>` : ''}${r.final && !['queued', 'running'].includes(r.status) ? `<small>${esc((r.status === 'done' ? r.final : endSaid(r.final)).slice(0, 200))}</small>` : ''}</div>${['queued', 'running'].includes(r.status) ? btn('rstop:' + r.id, 'stop', L4('หยุด', 'Stop'), 'pill') : r.status === 'paused' ? btn('aachange:' + r.id, '', L4('เปลี่ยนวิธี', 'Change'), 'pill') : ''}</div>`).join('');
    return `<h1>Computer</h1><p>${L4('ให้ Dex ทำงานบนเครื่องจริง: แก้ไฟล์ รันคำสั่ง รันเทสต์ ทุกครั้งต้องกดอนุมัติก่อน', 'Let your Dexes work on a real machine: change files, run commands and tests. Every run waits for your approval.')}</p><br>
      <div class="card"><div class="row">${icon('computer')}<h3 class="grow">My computer</h3><small class="${here?.on || dk?.online ? 'good' : ''}">${here?.on || dk?.online ? 'Online' : ''}</small></div><p>${deskLine}</p><div class="row small">${icon('lock')} ${L4('Dex ใช้ได้เฉพาะโฟลเดอร์ที่คุณเลือกในแอป คำสั่งอันตรายยังถามบนเครื่อง', 'Dexes only work in the folder you chose in the app. Risky commands still ask on the computer.')}</div>${many}<br>${deskAct}</div><br>
      <div class="card"><div class="row">${icon('bolt')}<h3 class="grow">Kyber Cloud</h3><small>${comp.cloud ? '' : 'Not available yet'}</small></div><p>${L4('เครื่องบนคลาวด์ที่ทำงานกับโปรเจกต์ในโหมด Code แยกเครื่องต่องาน ไฟล์ที่แก้กลับเข้าโปรเจกต์เป็นเวอร์ชันใหม่', 'A fresh cloud machine per run, working on a project from Code. Changed files come back as a new project version.')}</p>${(comp.projects || []).length ? '' : `<p class="small">${L4('ยังไม่มีโปรเจกต์', 'No projects yet.')}</p>`}<a class="pill" href="/code">Open Code</a></div><br>
      <div class="card"><div class="row">${icon('plug')}<h3 class="grow">${L4('บัญชี AI', 'AI accounts')}</h3></div><p>${L4('ใช้ Claude Code, Codex และโปรแกรม AI อื่นของคุณเองบนคอมเครื่องนี้เป็นสมองของ Dex', 'Use your own Claude Code, Codex and other AI programs on your computer as the brain of a Dex.')}</p>${btn('team:Accounts', '', L4('ดูบัญชี AI', 'See AI accounts'), 'pill')}</div><br>
      <div class="card"><h3>${L4('Dex ตัวไหนใช้เครื่องไหน', 'Which Dex can use what')}</h3>${team.map(d => `<div class="machine">${mark(d.id)}<div>${esc(d.name)}<small style="display:block">${esc(brain(d))}</small></div><select data-machine="${d.id}" aria-label="Computer for ${esc(d.name)}">${opt(d)}</select></div>`).join('') || `<p class="small">${L4('ยังไม่มี Dex', 'No Dexes yet.')}</p>`}</div><br>
      <div class="card"><h3>Recent runs</h3>${runs || `<p class="small">${L4('ยังไม่มีงานบนเครื่อง', 'No runs yet.')}</p>`}</div>`;
  }

  // ---------- บัญชี AI ของลูกค้า: Claude Code, Codex และโปรแกรมอื่นบนคอมของเขาเอง ----------
  // เลขและ HTML อยู่ใน dexaccts.js · เพิ่ม ล็อกอิน และเอาออกทำได้เฉพาะในแอปคอม (astraDesktop.accts) ที่อื่นอ่านจากเซิร์ฟเวอร์ · หน้านี้ไม่มีช่องรหัสผ่านหรือคีย์
  let ax = null, axHere = null, axErr = '', axAt = 0, axAsk = null, axOff = null, axShow = 'all', axPoll = 0, add = null, brainV = null;
  const axGone = new Set(), axBusy = new Set(), axWait = new Map(), axMem = new Set(), axDrawn = new Map(); // axWait = เปิดหน้าต่างล็อกอินไว้ รอถึงเวลาไหน · axMem = งานที่ติ๊ก "ทำแบบนี้ทุกครั้ง"
  const bridge = () => window.astraDesktop?.accts, good = r => { if (r?.error) throw new Error(r.error); return r; }; // ทุกคำสั่งของแอปตอบกลับเสมอ ไม่สำเร็จ = { error }
  const acctList = () => DXA.merge(ax, axHere, axGone).map(a => axBusy.has(a.id) && !a.busy ? { ...a, busy: true } : a), acctOf = id => acctList().find(a => a.id === id), progList = () => axHere?.progs || ax?.progs || [];
  const canAcct = d => !!d && d.role !== 'lead' && d.role !== 'design' && !isWriter(d); // Lead งานเขียน และ Dex ทำรูปใช้โมเดล Kyber เท่านั้น
  const acctTools = list => ({ btn, icon, pcs: DXA.pcs(list), say: t => thai ? thai(t) : t, signing: id => axWait.has(id), face: d => `<span class="mark">${bot(d.glyph, d.color)}</span>`, dexes: dexPick });
  const acctView = () => { const list = acctList(); return { list, progs: progList(), desktop: ax?.desktop || null, here: !!axHere, old: !!window.astraDesktop && !bridge(), phone: !!window.Capacitor?.isNativePlatform?.(), loading: !axAt, err: axErr, filter: axShow }; };
  const acctOn = () => tab === 'Accounts' && !pageV;
  function loadAccts() { // เซิร์ฟเวอร์ (ทุกเครื่อง) กับแอปบนเครื่องนี้พร้อมกัน ได้อย่างเดียวก็วาดได้
    if (axAsk) return axAsk;
    if (!axOff && bridge()?.on) axOff = bridge().on(st => { if (!sr.host.isConnected) { if (typeof axOff === 'function') axOff(); } else if (st && !st.error) { axHere = st; acctMoved(); } }) || true;
    return axAsk = Promise.all([api('/dex/accounts').then(r => { ax = r; axErr = ''; }, x => { if (!ax) axErr = x.message; }), bridge()?.state().then(st => { if (st && !st.error) axHere = st; }, () => {})]).then(() => { axAsk = null; axAt = Date.now(); acctMoved(); });
  }
  /** สถานะเปลี่ยน: ปิดการรอที่ล็อกอินเสร็จ เดินแผ่นเพิ่มบัญชีต่อเอง แล้ววาดเฉพาะที่เห็นอยู่ */
  function acctMoved() {
    for (const [id, end] of axWait) { const a = acctOf(id); if (a?.st !== 'in') { if (Date.now() > end) axWait.delete(id); continue; } axWait.delete(id); if (add?.id === id && add.step === 'wait') { add = { step: 'done', id, acct: a }; drawAdd(); } else tell(L4(`${DXA.title(a)} ล็อกอินแล้ว`, `${DXA.title(a)} is signed in`)); }
    const p = add?.step === 'install' && progList().find(p => p.id === add.prog.id); if (p?.has) { if (add.only) { dlg().close(); tell(L4(`ติดตั้ง ${p.name} แล้ว`, `${p.name} is installed`)); } else addProg(p.id); }
    if (acctOn()) paintAccts(); else if ($w('#brain')) brainOpts(); else if ((pageV === 'inbox' || !pageV && ['Chat', 'Tasks'].includes(tab)) && !dlg().open && stops().some(c => c.signin)) render(true);
  }
  /** วาดทีละใบ: เปลือกหน้าเหมือนเดิม = แตะเฉพาะการ์ดที่เปลี่ยน โฟกัสและตำแหน่งเลื่อนจึงอยู่ที่เดิม */
  function paintAccts() {
    if (!axAt) loadAccts();
    const v = acctView(), now = Date.now(), o = acctTools(v.list), shape = 'accts' + DXA.page(v, now, { ...o, card: a => `<li data-id="${a.id}"></li>` }), at = sr.activeElement?.closest?.('#accts') && sr.activeElement.dataset.act, cards = v.list.map(a => [a.id, DXA.card(a, now, o)]);
    if (drawn['#page'] !== shape || !$w('#accts')) { const how = $w('.aaHow'), open = how?.open; drawn['#page'] = shape; html('#page', `<div id="accts">${DXA.page(v, now, o)}</div>`); if (how && $w('.aaHow')) $w('.aaHow').open = open; DOTS.mount($w('#accts')); }
    else for (const [id, h] of cards) { if (axDrawn.get(id) === h) continue; const li = $w(`#accts li[data-id="${id}"]`); if (!li) continue; li.insertAdjacentHTML('afterend', h); const fresh = li.nextElementSibling; li.remove(); DXA.tick(fresh, now); DOTS.mount(fresh); }
    axDrawn.clear(); for (const [id, h] of cards) axDrawn.set(id, h);
    if (at && !sr.activeElement) $w(`#accts [data-act="${at}"]`)?.focus({ preventScroll: true });
  }
  /** อ่านลิมิตใหม่ · เครื่องนี้ถามโปรแกรมตรง เครื่องอื่นฝากเซิร์ฟเวอร์บอกแอปแล้วรอไม่เกิน 45 วินาที */
  async function acctCheck(id) {
    const l = acctList().filter(a => !id || a.id === id), own = l.filter(a => a.here), far = l.filter(a => !a.here && a.online), at = new Map(far.map(a => [a.id, a.at])), t0 = Date.now(), end = list => { for (const a of list) axBusy.delete(a.id); acctMoved(); };
    if (!own.length && !far.length) return; for (const a of [...own, ...far]) axBusy.add(a.id); acctMoved();
    if (own.length) { try { good(await bridge().check(id || undefined)); axHere = good(await bridge().state()); } catch (x) { tell(x.message, 'bad'); } end(own); }
    if (!far.length) return;
    try {
      await api('/dex/accounts/check', { method: 'POST', body: id ? { id } : {} });
      while (Date.now() - t0 < 45e3 && far.some(a => axBusy.has(a.id))) {
        await new Promise(ok => setTimeout(ok, 3000)); if (!sr.host.isConnected) return; await loadAccts();
        end(far.filter(a => { const n = acctList().find(x => x.id === a.id), raw = ax?.list?.find(x => x.id === a.id); return !n || !raw?.busy && (n.at !== at.get(a.id) || n.tells === false && ax.desktop?.seen > t0 + 5000); }));
      }
      if (far.some(a => axBusy.has(a.id))) tell(L4('คอมของคุณยังไม่ตอบ ตัวเลขยังเป็นของเดิม', 'Your computer has not answered yet. The numbers are the earlier ones.'), 'bad');
    } catch (x) { tell(x.message, 'bad'); }
    end(far);
  }
  // ---------- เพิ่มบัญชี: เลือกโปรแกรม → ติดตั้ง → ตั้งชื่อ → เงื่อนไขของค่าย → หน้าต่างล็อกอินของค่าย → ใช้กับ Dex ----------
  const aaSheet = (t, b, k = '') => { sheet(t, `<div class="aaSheet"${k ? ` data-step="${k}"` : ''}>${b}</div>`); DOTS.mount(dlg()); };
  function drawAdd() { if (!add) return; const v = acctView(), [t, b] = DXA.step(add, v, acctTools(v.list)), was = $w('.aaSheet')?.dataset.step; aaSheet(t, b, add.step); if (add.step === 'name' && was !== 'name') $w('#aaName input').select(); }
  function addProg(id, only) {
    const p = progList().find(p => p.id === id); if (!p) return; const n = acctList().filter(a => a.here && a.prog === id).length + 1;
    add = { step: p.has ? 'name' : 'install', prog: p, by: p.by, only, label: p.one ? p.name : L4(`บัญชี ${n}`, `Account ${n}`), agreed: !!ax?.agreed?.[p.by], key: id === 'codex' }; drawAdd(); if (!p.has) addLook();
  }
  function addLook() { // แผ่นติดตั้งเปิดอยู่: ถามแอปทุก 4 วินาทีว่ามีโปรแกรมแล้วหรือยัง
    clearTimeout(axPoll); if (add?.step !== 'install' || !bridge()) return;
    bridge().state().then(st => { if (st && !st.error) { axHere = st; acctMoved(); } }).catch(() => {}).finally(() => { clearTimeout(axPoll); if (add?.step === 'install') axPoll = setTimeout(addLook, 4000); });
  }
  const agree = async by => { const r = await api('/dex/accounts/agree', { method: 'POST', body: { by } }); ax = { list: [], progs: [], desktop: null, ...ax, agreed: { ...ax?.agreed, [by]: r?.at || Date.now() } }; };
  const appKey = async () => { const g = window.astraDesktop?.agent; if (axHere?.key === false && g?.needKey && await g.needKey()) { await g.setKey((await api('/keys', { method: 'POST', body: { name: 'Desktop Agent' } })).key); axHere = { ...axHere, key: true }; } }; // แอปที่ยังไม่มีคีย์ของ Kyber รับงานไม่ได้ (ชุดเดียวกับ Agent ใน chat.js)
  const signIn = async (id, how) => { const on = acctOf(id)?.st === 'in'; await appKey(); if (!on) axWait.set(id, Date.now() + 6e5); try { good(await (how === 'key' ? bridge().key(id) : bridge().login(id))); } catch (x) { axWait.delete(id); throw x; } return on; };
  async function addGo(how) {
    const s = add, p = s.prog; if (s.busy) return; s.busy = true; s.err = ''; s.how = how; drawAdd();
    try {
      if (!s.agreed) { await agree(p.by); s.agreed = true; }
      if (!s.id) s.id = good(await bridge().add(p.id, s.label)).id; else if (acctOf(s.id)?.label !== s.label) good(await bridge().rename(s.id, s.label)); // ล็อกอินรอบก่อนไม่สำเร็จ: บัญชีเดิม ไม่เพิ่มซ้ำ
      await signIn(s.id, how); s.step = 'wait';
    } catch (x) { s.err = x.message; if (s.agreed) s.step = 'name'; }
    s.busy = false; if (add === s) drawAdd(); loadAccts();
  }
  function askTerms(by, then) { add = { step: 'terms', by, save: true, then }; drawAdd(); }
  async function acctLogin(id, how) {
    try { if (await signIn(id, how)) tell(L4('เปิดหน้าต่างของโปรแกรมแล้ว', 'The program window is open')); if (add?.id === id) add.err = ''; } catch (x) { if (add?.id === id) add.err = x.message; else tell(x.message, 'bad'); }
    if (add?.id === id) drawAdd(); acctMoved(); if (dlg().open && $w('.aaSheet .aaStop')) dlg().close();
  }
  // ---------- ตัวเลือกของบัญชี ----------
  const who = a => `<span class="aaMine">${esc(DXA.title(a))}</span>`;
  function acctMenu(id) {
    const a = acctOf(id); if (!a) return; const it = (act, i, t) => btn(act, i, t, 'wide');
    aaSheet(who(a), `<p class="small">${esc(a.by)}${a.pc ? ` · <span class="aaMine">${esc(a.pc)}</span>` : ''}</p><div class="menu">${it('aause:' + id, 'bolt', L4('ให้ Dex ใช้', 'Use with a Dex'))}${!a.here ? '' : it('aaname:' + id, 'edit', L4('เปลี่ยนชื่อ', 'Rename')) + (a.st === 'missing' ? it('aainstall:' + a.prog, 'down', L4(`ติดตั้ง ${esc(a.name)}`, `Install ${esc(a.name)}`)) : it('aaopen:' + id, 'open', L4(`เปิด ${esc(a.name)}`, `Open ${esc(a.name)}`)) + it('aalogin:' + id, 'lock', a.st === 'in' ? L4('ล็อกอินใหม่', 'Sign in again') : L4('ล็อกอิน', 'Sign in')))}${it('aaterms:' + a.by, 'file', L4(`เงื่อนไขของ ${esc(a.by)}`, `Terms for ${esc(a.by)}`))}${a.here ? it('aadrop:' + id, 'trash', L4('เอาออกจากเครื่องนี้', 'Remove from this computer')) : ''}</div>${a.here ? '' : `<p class="small">${L4('เปลี่ยนชื่อ ล็อกอิน และเอาออก ทำในแอป Kyber บนคอมเครื่องนั้น', 'Rename, sign in and remove it in the Kyber app on that computer.')}</p>`}`);
  }
  function acctDrop(id) {
    const a = acctOf(id); if (!a) return; const on = D.dexes.filter(d => d.acct?.id === id).map(d => name(d.id));
    aaSheet(L4('เอาบัญชีนี้ออก?', 'Remove this account?'), `<p><b>${who(a)}</b></p><p>${L4(`${esc(a.name)} จะออกจากระบบ และโฟลเดอร์ของบัญชีนี้ในคอมเครื่องนี้จะถูกลบ บัญชีของคุณที่ ${esc(a.by)} ยังอยู่เหมือนเดิม`, `${esc(a.name)} signs out, and the folder of this account on this computer is deleted. Your account at ${esc(a.by)} stays as it is.`)}</p>${on.length ? `<p>${L4('Dex ที่ใช้บัญชีนี้อยู่: ', 'Used by: ')}<b data-notr>${on.join(', ')}</b></p><p class="small">${L4('เลือกโมเดลหรือบัญชีใหม่ให้ Dex ก่อนสั่งงานครั้งต่อไป', 'Give it another model or account before its next job.')}</p>` : ''}<div class="actions">${btn('aadropgo:' + id, 'trash', L4('เอาออก', 'Remove'), 'primary')}${btn('close', '', L4('ยกเลิก', 'Cancel'), 'pill')}</div>`);
  }
  /** Dex ที่ใช้บัญชีได้ พร้อมสมองที่ใช้อยู่ · แตะแล้วเปลี่ยนให้ทันที */
  function dexPick(a) {
    const l = order().filter(canAcct);
    return (l.length ? `<div class="menu">${l.map(d => { const on = d.acct?.id === a.id; return btn(`${on ? 'studio' : 'aaset:' + a.id}:${d.id}`, '', `${mark(d.id)}<span class="grow">${name(d.id)}<small>${on ? L4('ใช้บัญชีนี้อยู่ แตะเพื่อตั้งค่า', 'Uses this account. Tap for its settings') : `<span class="aaMine">${esc(brain(d))}</span>`}</small></span>${on ? icon('check') : ''}`, 'wide'); }).join('')}</div>` : `<p>${L4('ยังไม่มี Dex ที่ใช้บัญชีได้', 'No Dex here can use an account yet.')}</p><div class="actions">${btn('new', 'plus', L4('เพิ่ม Dex', 'New Dex'), 'pill')}</div>`)
      + `<p class="small">${L4('Lead งานเขียน และ Designer ใช้โมเดล Kyber เท่านั้น', 'Lead, writing Dexes and the Designer stay on a Kyber model.')}</p>`;
  }
  async function setBrain(aid, did) {
    const a = acctOf(aid), d = dexOf(did); if (!a || !d) return;
    try { const r = await api('/dex/' + did + '/studio'); await api('/dex/' + did + '/studio', { method: 'PUT', body: { baseRev: r.rev, config: { acct: { id: aid, model: d.acct?.prog === a.prog ? d.acct.model || null : null, full: d.acct?.full || 'ask' } } } }); }
    catch (x) { if (x.data?.need_agree) return askTerms(x.data.need_agree, () => setBrain(aid, did)); return tell(studioErr(x), 'bad'); }
    if (dlg().open) dlg().close(); tell(L4(`${d.name} ใช้ ${DXA.title(a)} แล้ว`, `${d.name} now uses ${DXA.title(a)}`)); await load(true); loadAccts();
  }
  // ---------- ช่องเลือกสมองใน Studio และหน้าเพิ่ม Dex: โมเดล Kyber หรือบัญชีของลูกค้า ----------
  const kyberModels = () => ({ auto: 'Auto', ...Object.fromEntries(models.map(m => [m.id, m.name])) });
  const brainList = v => `<optgroup label="${L4('โมเดล Kyber', 'Kyber models')}">${Object.entries(kyberModels()).map(([k, x]) => `<option value="${esc(k)}"${!v.acct && String(k) === String(v.model) ? ' selected' : ''}>${esc(x)}</option>`).join('')}</optgroup>${DXA.options(acctList(), progList(), Date.now(), v.acct)}`;
  /** v = brainV: { model, acct, effort, temperature, can, tools (มี effort และ temperature = Studio), pc (Dex ใช้คอมของฉันอยู่), note } */
  function brainBox() {
    const v = brainV, a = v.acct && (acctOf(v.acct.id) || v.acct), eff = v.tools ? `<label>Effort${sel('effort', effortOpts(v.model), v.effort, levelsOf(v.model).length ? '' : 'disabled')}</label><label>Temperature<input name="temperature" type="number" min="0" max="1" step="0.05" value="${v.temperature ?? ''}" placeholder="Default"></label>` : '';
    const pick = `<label>Model<select name="model">${v.can ? brainList(v) : Object.entries(kyberModels()).map(([k, x]) => `<option value="${esc(k)}"${String(k) === String(v.model) ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
    if (!v.can || !a) return (eff ? `<div class="pair">${pick}${eff}</div>` : pick) + (v.note ? `<small>${v.note}</small>` : '') + (v.can && axAt && !acctList().length ? `<p class="small">${L4('มี Claude Code หรือ Codex อยู่แล้ว ใช้เป็นสมองของ Dex ตัวนี้ได้', 'Already have Claude Code or Codex? It can be the brain of this Dex.')} ${btn('team:Accounts', '', L4('บัญชี AI', 'AI accounts'), 'small')}</p>` : '');
    const st = v.acct.gone ? L4('บัญชีนี้ถูกเอาออกแล้ว เลือกตัวใหม่', 'This account was removed. Choose another one.') : a.st === 'out' || a.st === 'missing' ? L4('บัญชีนี้ยังไม่พร้อม งานจะรอจนกว่าจะล็อกอิน', 'This account is not ready. Jobs wait until it is signed in.') : a.online === false ? L4('คอมที่มีบัญชีนี้ปิดอยู่ งานจะเริ่มเมื่อเปิดแอป', 'The computer with this account is off. Jobs start when its app is open.') : '', fu = !st && DXA.full(a, Date.now()), wait = !fu ? '' : (f => f.until && f.known ? L4(`ลิมิตของบัญชีนี้เต็มอยู่ กลับมา ${DXA.clock(f.until, Date.now())}`, `The limit of this account is full. It is back at ${DXA.clock(f.until, Date.now())}.`) : L4('ลิมิตของบัญชีนี้เต็มอยู่', 'The limit of this account is full.'))(fu), m = v.acct.model || '';
    return `<div class="pair">${pick}${a.prog === 'claude' ? `<label>${L4('โมเดลใน Claude Code', 'Model in Claude Code')}${sel('amodel', { ...DXA.AMODEL(), ...(m && !(m in DXA.AMODEL()) ? { [m]: m } : {}) }, m)}</label>` : a.prog === 'codex' ? `<label>${L4('โมเดลใน Codex', 'Model in Codex')}<input name="amodel" maxlength="60" autocomplete="off" spellcheck="false" value="${esc(m)}" placeholder="${L4('ตามที่ตั้งไว้ในโปรแกรม', 'As set in the program')}"></label>` : ''}<label>${L4('เมื่อลิมิตเต็ม', 'When the limit is full')}${sel('afull', DXA.FULL(), v.acct.full || 'ask')}</label></div>
      ${st || wait ? `<p class="small ${st ? 'aaErr' : 'accent'}">${st || wait}</p>` : ''}<p class="small">${L4(`งานที่คุณหรือทีมสั่งรันใน ${esc(a.name || L4('โปรแกรมของบัญชีนี้', 'its own program'))} บนคอมของคุณ และไม่หักลิมิต Kyber ส่วนการวางแผนทีม รอบเฝ้า และงานรูปยังใช้โมเดล Kyber`, `Jobs from you and the team run in ${esc(a.name || L4('โปรแกรมของบัญชีนี้', 'its own program'))} on your computer and take nothing from your Kyber limit. Team planning, watching rounds and pictures still use the Kyber model.`)} ${v.pc ? L4('Dex ตัวนี้ใช้โฟลเดอร์และรันคำสั่งในคอมของคุณได้', 'This Dex can use your folder and run commands on your computer.') : L4('ตอนนี้ใช้ได้แค่ไฟล์ในโฟลเดอร์ของตัวเองกับเว็บ เปิดคอมให้ตัวนี้ในหน้าคอมพิวเตอร์ถ้าจะให้แก้โฟลเดอร์ของคุณ', 'For now it works with files in its own folder and the web. Allow your computer for it under Computer to let it change your folder.')}</p>
      <div class="pair"><label>${L4('โมเดล Kyber สำหรับงานที่เหลือ', 'Kyber model for the rest')}${sel('kmodel', kyberModels(), v.model)}</label>${eff}</div>`;
  }
  /** ค่าจากฟอร์ม → { model, acct } ที่ส่งให้เซิร์ฟเวอร์ */
  const brainFrom = v => { const m = /^acct:(.+)$/.exec(v.model || ''); return m ? { model: v.kmodel || brainV.model, acct: { id: m[1], model: String(v.amodel || '').trim() || null, full: v.afull || 'ask' } } : { model: v.model, acct: null }; };
  function brainMoved(t) { // เปลี่ยนตัวเลือกใน #brain: จำค่าที่กรอกไว้ แล้ววาดช่องที่ต้องมีใหม่
    const f = t.form, v = Object.fromEntries(new FormData(f)), b = brainFrom(v), was = brainV.acct, a = b.acct && acctOf(b.acct.id), swap = b.acct?.id !== was?.id;
    brainV = { ...brainV, model: b.model, effort: v.effort ?? brainV.effort, temperature: v.temperature ?? brainV.temperature, acct: b.acct ? { ...(a || was), ...b.acct, model: swap && a?.prog !== was?.prog ? null : b.acct.model } : null };
    if (swap) { html('#brain', brainBox()); $w('#brain select').focus(); }
    const model = brainV.model; for (const [n, label] of [['effort', 'Default'], ['subEffort', 'Same as Dex']]) { const e = f.elements[n]; if (!e) continue; const keep = e.value, o = { ...effortOpts(model), '': label }; e.innerHTML = Object.entries(o).map(([k, x]) => `<option value="${k}" ${k === keep ? 'selected' : ''}>${x}</option>`).join(''); if (!(keep in o)) e.value = ''; e.disabled = Object.keys(o).length < 2; }
  }
  function brainOpts() { // รายการบัญชีเพิ่งมาถึงระหว่างที่ฟอร์มเปิดอยู่: เติมในช่องเดิม ไม่ล้างที่กรอกไว้
    if (!brainV?.can) return; const s = $w('#brain select[name=model]'), h = brainList(brainV); if (!s) return; if (!brainV.acct && !acctList().length && !$w('#brain [data-act="team:Accounts"]') && sr.activeElement !== s) return html('#brain', brainBox()); if (s._h !== h) { const v = s.value; s.innerHTML = h; s.value = v; s._h = h; }
  }
  // ---------- งานที่หยุดเพราะลิมิตเต็มหรือหลุดล็อกอิน ----------
  const stopOf = c => c?.full ? (n => n && !c.full.name ? { ...c.full, name: n } : c.full)(runBy(c.full.run)?.lim?.name) : c?.signin || null, stops = () => [...(D?.approvals || []), ...(D?.items || []).filter(i => i.status === 'new')].filter(stopOf);
  const stopBy = run => stops().find(c => stopOf(c).run === run) || (pending?.items || []).find(c => stopOf(c)?.run === run), runBy = id => [...(thread.runs || []), ...bdata.runs, ...(comp?.runs || [])].find(r => r.id === id), haltBy = run => stopBy(run) || (r => r?.acct ? { dex_id: r.dex_id, full: stopFrom(r) } : null)(runBy(run)); // haltBy = การ์ดที่ยังเปิด หรืองานที่พักอยู่หลังการ์ดปิดแล้ว
  const haltOf = t => stops().find(c => c.task_id ? c.task_id === t.id : c.dex_id === t.dex_id && !bdata.runs.some(r => r.task_id === t.id && r.status !== 'paused'));
  const stopTools = (c, more) => { const f = stopOf(c); if (c.signin && bridge() && !axAt) loadAccts(); return { btn, icon, who: `${mark(c.dex_id)} ${name(c.dex_id)}`, now: Date.now(), always: axMem.has(String(f.run)), here: !!bridge() && !!acctOf(f.acct.id)?.here, prog: acctOf(f.acct.id)?.prog, signing: axWait.has(f.acct.id), ...more }; };
  const stopCard = c => DXA.stop(c.full ? { ...c, full: stopOf(c) } : c, stopTools(c)), loose = () => stops().filter(c => !(pending?.items || []).some(i => i.id === c.id)); // loose = การ์ดที่กล่องเรื่องรอยังไม่มี
  /** งานที่ยังพักอยู่แต่การ์ดปิดไปแล้ว (เลือกรอไว้): ทางเลือกคิดจากบัญชีที่มีตอนนี้ */
  function stopFrom(r) {
    const l = r.lim || {}; return { run: r.id, acct: r.acct, until: r.resume_at || l.until || null, known: l.known !== false, k: l.k || null, ...waysOf(r.acct, r.dex_id) };
  }
  const waysOf = (acct, dex) => { const d = dexOf(dex), now = Date.now(); return { kyber: d ? modelName(d.model) : null, others: acctList().filter(a => a.id !== acct?.id && DXA.state(a, now) === 'in').map(a => ({ id: a.id, label: a.label, name: a.name, by: a.by, agreed: a.agreed, online: a.online, same: a.by === acct?.by })) }; };
  async function stopChange(id) { const r = runBy(id); if (!r?.acct) return; if (!axAt) await loadAccts(); const c = { dex_id: r.dex_id, full: stopFrom(r) }, f = c.full; aaSheet(L4('เปลี่ยนวิธี', 'Change what happens'), `<div class="aaStop"><h3 class="aaMine">${esc(DXA.title(r.acct))}</h3><p>${DXA.paused(r, Date.now())}</p>${DXA.choices(f, stopTools(c, { waits: true }))}</div>`); }
  async function goOn(b, v) { // v = งาน:วิธี[:บัญชี]
    const [run, how, acct] = v.split(':'), f = stopOf(haltBy(+run)), to = acct && (f?.others?.find(a => a.id === acct) || acctOf(acct)), always = axMem.has(run) && (how === 'wait' || how === 'kyber' || to && !to.same); // จำได้เฉพาะรอ โมเดล Kyber และบัญชีของค่ายอื่น
    const box = b.closest('.aaStop,.aaSheet,.bk,.run,.inboxCard') || b.parentElement; for (const x of box.querySelectorAll('button')) x.disabled = true;
    try {
      await api('/dex/run/' + run + '/go', { method: 'POST', body: { how, ...(acct ? { acct } : {}), ...(always ? { remember: true } : {}) } });
      axMem.delete(run); if (dlg().open) dlg().close();
      tell({ wait: L4('งานจะทำต่อเองเมื่อลิมิตกลับมา', 'The job goes on by itself when the limit is back.'), acct: L4(`ทำต่อด้วย ${DXA.title(to)}`, `Going on with ${DXA.title(to)}`), kyber: L4('ทำต่อด้วยโมเดล Kyber', 'Going on with the Kyber model'), again: L4('ทำงานต่อแล้ว', 'The job goes on'), stop: L4('หยุดงานแล้ว', 'The job was stopped') }[how]);
    } catch (x) {
      if (x.data?.need_agree) return askTerms(x.data.need_agree, () => goOn(b, v));
      tell(x.message, 'bad'); for (const y of box.querySelectorAll('button')) y.disabled = false;
      if (!/not waiting any more|was stopped|was removed|not found/.test(x.message)) return; if (dlg().open) dlg().close(); // เรื่องนี้จบไปแล้ว: ปิดแผ่นแล้วโหลดใหม่
    }
    comp = null; pending = null; await load(true);
  }

  // ---------- Usage / Settings ----------
  // ---------- Spending ----------
  let costPeriod = 7;
  const baht = n => '฿' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dayTxt = day => new Date(day + 'T00:00:00Z').toLocaleDateString(L4('th-TH', 'en-GB'), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  function costChart(days, dexes) {
    const slim = days.length === 7 && innerWidth < 700, step = days.length === 7 ? slim ? Math.floor((innerWidth - 118) / 7) : 76 : 25, width = step * days.length; // มือถือ: 7 วันพอดีจอ ไม่ต้องเลื่อน
    const unit = Math.max(1, Math.ceil(Math.max(...days.map(d => d.total)) * 100 / 3)) / 100;
    const axis = [3, 2, 1].map(i => baht(unit * i)).join('<br>');
    const grid = [1, 2, 3].map(i => `<path stroke="var(--line)" d="M0 ${168 - i * 50}H${width}"/>`).join('');
    const bars = days.map(({ day, by, total }, i) => {
      const x = i * step, active = dexes.filter(d => by[d.id] > 0);
      const label = [dayTxt(day), baht(total), ...active.map(d => d.name + ' ' + baht(by[d.id]))].join(' · ');
      let y = 168;
      const stack = active.map(d => {
        const h = by[d.id] * 50 / unit; y -= h;
        return `<rect x="${step * .18}" y="${y}" width="${step * .64}" height="${h}" fill="${barOf(d.color)}"/>`;
      }).join('');
      return `<g transform="translate(${x} 0)" tabindex="0" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title><rect class="hit" width="${step}" height="170"/>${stack}${days.length === 7 || i % 3 === 1 ? `<text x="${step / 2}" y="188" text-anchor="middle">${slim && i && !day.endsWith('-01') ? +day.slice(8) : dayTxt(day)}</text>` : ''}</g>`;
    }).join('');
    return `<div class="costScroll"><div class="costAxis">${axis}</div><svg viewBox="0 0 ${width} 198" preserveAspectRatio="none" style="min-width:${width}px" aria-label="Daily spending by Dex"><title>Daily spending in baht, Bangkok time</title>${grid}${bars}</svg></div><div id="costTip" role="tooltip" class="small">Hover or tap a day for the breakdown.</div>`;
  }
  function costBody({ days, dexes, top, month }) {
    const total = dexes.reduce((sum, d) => sum + d.period_total, 0);
    const stats = [['Last ' + days.length + ' days', total], ['This month', month.to_date], ['Projected month', month.projected]];
    const rows = dexes.map(d => {
      const ratio = d.spent_today / d.budget;
      return `<form class="item row" data-budget="${d.id}">${mark(d.id)}<div class="grow"><b>${esc(d.name)}</b><small>Today · ${baht(d.spent_today)} of ${baht(d.budget)}</small>${track(d.spent_today, d.budget, ratio >= 1 ? '#c83232' : ratio >= .8 ? '#c18419' : barOf(d.color))}</div>
        <div class="costSum"><b>${baht(d.period_total)}</b><small>${d.runs} run${d.runs === 1 ? '' : 's'}</small></div>
        <div class="row costEdit"><label class="row">Daily budget <input name="budget" type="number" min="1" max="100000" step=".01" required value="${d.budget}"></label><button class="pill">Save</button></div></form>`;
    }).join('');
    return `<div class="card"><div class="costStats">${stats.map(([title, amount]) => `<div><small>${title}</small><b>${baht(amount)}</b></div>`).join('')}</div>
      <p class="small">Projection adds the last 7 full days’ average × ${month.days_left} remaining days to this month’s spend.</p>
      ${total ? costChart(days, dexes) : '<p role="status">No spending in this period yet.</p>'}</div>
      ${rows ? '<h2>Daily budgets</h2><div class="card">' + rows + '</div>' : ''}
      ${top.length ? '<h2>Most expensive runs</h2><div class="card">' + top.map(t => btn('watch:' + t.task_id, '', mark(t.dex_id) + `<span class="grow">${esc(t.title)}<small>${name(t.dex_id)} · ${dayTxt(new Date(t.at + 7 * 3600e3).toISOString().slice(0, 10))}</small></span><b>${baht(t.cost)}</b>` + icon('open'), 'item wide')).join('') + '</div>' : ''}`;
  }
  let costs = null; // คำขอล่าสุดของช่วงวันนี้: วาดหน้าซ้ำใช้ตัวเลขเดิมต่อ ไม่กะพริบกลับไป Loading และไม่ถามซ้ำ (แก้ข้อมูลแล้วถามใหม่)
  async function loadCosts() {
    const node = $w('#costBody'), period = costPeriod;
    if (costs?.data && costs.n === period) drawCosts(costs.data);
    try {
      if (costs?.n !== period || costs.w !== writes || Date.now() - costs.at > 15e3) { const c = { n: period, w: writes, at: Date.now(), data: costs?.n === period ? costs.data : null }; costs = c; c.p = api('/dex/costs?days=' + period).then(d => c.data = d, x => { if (costs === c) costs = null; throw x; }); }
      const data = await costs.p;
      if (node?.isConnected && period === costPeriod) drawCosts(data);
    } catch (x) { if (node?.isConnected) node.textContent = x.message; }
  }
  function drawCosts(data) {
    html('#costBody', costBody(data));
    const chart = $w('.costScroll');
    if (!chart) return;
    chart.scrollLeft = chart.scrollWidth;
    for (const type of ['pointerover', 'focusin', 'click']) chart.addEventListener(type, e => {
      const bar = e.target.closest('g');
      if (bar) $w('#costTip').textContent = bar.getAttribute('aria-label');
    });
  }
  function spending() {
    return btn('back', 'back', 'Back', 'small') + `<div class="actions spendHead"><h1 class="grow">Spending</h1>${[7, 30, 90].map(n => btn('period:' + n, '', n + ' days', 'pill' + (costPeriod === n ? ' on' : ''))).join('')}</div><p>Team spending in baht · Bangkok time</p><div id="costBody"><p role="status">Loading…</p></div>`;
  }

  function usage() {
    const sp = D.dexes.reduce((a, d) => a + d.spent, 0), cap = D.dexes.filter(d => d.active).reduce((a, d) => a + d.budget, 0);
    return btn('back', 'back', 'Back', 'small') + `<h1>Usage</h1><p>${L4('ค่าใช้ของ Dex หักจากลิมิตแพลน Kyber ของคุณ', 'Dex spending counts against your Kyber plan limit.')}</p><div class="card"><p>Today · All Dexes</p><div class="headline">${money(sp)} of ${money(cap)}</div>${track(sp, cap)}<br>${D.usage.plan_pct != null ? `Plan limit used ${Math.round(D.usage.plan_pct)}% this period` : ''}<br><small>This week · ${money(D.usage.week)}</small></div>
      <h2>Today by Dex</h2>${order().map(d => `<div class="row item">${mark(d.id)}<div class="grow"><div class="row"><b class="grow">${esc(d.name)}</b>${money(d.spent)} of ${money(d.budget)}</div>${track(d.spent, d.budget, barOf(d.color))}<small>Daily cap ${money(d.budget)} · resets at midnight</small></div>${btn('edit:' + d.id, 'edit', '', '', 'Change cap')}</div>`).join('')}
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
  // ---------- พรีวิวและแก้เฉพาะจุด ----------
  function lineDiff({ before, after }) {
    const lines = s => s.split(/\r?\n/, 4001), a = lines(before), b = lines(after);
    const capped = a.length > 4000 || b.length > 4000;
    if (a.length > 4000) a.pop();
    if (b.length > 4000) b.pop();
    // LCS เก็บความยาวแถวเดียว และทิศย้อนกลับหนึ่งไบต์ต่อช่อง
    const row = new Uint16Array(b.length + 1), down = new Uint8Array(a.length * b.length);
    for (let i = a.length - 1; i >= 0; i--) {
      let diag = 0;
      for (let j = b.length - 1; j >= 0; j--) {
        const old = row[j];
        if (a[i] === b[j]) row[j] = diag + 1;
        else if (old >= row[j + 1]) down[i * b.length + j] = 1;
        else row[j] = row[j + 1];
        diag = old;
      }
    }
    const out = [], line = (s, sign = ' ') => '<div class="' + (sign === '+' ? 'plus' : sign === '-' ? 'minus' : '') + '"><b>' + sign + '</b>' + esc(s) + '</div>';
    for (let i = 0, j = 0; i < a.length || j < b.length;) {
      if (a[i] === b[j]) {
        const start = i;
        while (i < a.length && a[i] === b[j]) { i++; j++; }
        const same = a.slice(start, i).map(s => line(s));
        if (same.length > 6) same.splice(3, same.length - 6, '<details><summary>' + (same.length - 6) + ' unchanged lines</summary>' + same.slice(3, -3).join('') + '</details>');
        out.push(...same);
      } else if (j === b.length || down[i * b.length + j]) out.push(line(a[i++], '-'));
      else out.push(line(b[j++], '+'));
    }
    return (capped ? '<p>Showing the first 4,000 lines of each file.</p>' : '') + out.join('');
  }
  async function previewSheet(id) {
    const base = '/dex/item/' + id;
    sheet('Preview', '<div id="pv">Loading…</div>');
    const box = $w('#pv'), dialog = dlg();
    let info;
    try { info = await api(base + '/files'); } catch (x) { box.textContent = x.message; return; }
    if (!box.isConnected || !dialog.open) return;
    const names = info.files.map(f => f.name).filter(n => /\.html$/i.test(n));
    if (!names.length) { box.textContent = 'No HTML file found.'; return; }
    html('#pv', `<div class="actions"><select aria-label="File">${names.map(n => '<option>' + esc(n) + '</option>').join('')}</select>
      ${btn('desktop', 'computer', 'Desktop', 'pill') + btn('narrow', '', 'Phone', 'pill') + (info.rev_of ? btn('compare', '', 'Compare', 'pill') : '')}
      <span class="grow"></span><a class="pill" download>Download</a>${btn('publish-file:' + id, 'rocket', 'Publish', 'pill')}</div>
      <div class="pvStage grow"><iframe title="Page preview" sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals"></iframe></div><div class="pvDiff grow" hidden></div>
      <div class="actions">${btn('point', 'select', 'Point to fix', 'pill') + btn('whole', '', 'Fix whole page', 'pill')}<span class="grow small" role="status"></span></div>
      <div class="pvEdit" hidden><label>What should change?<textarea rows="2" maxlength="600" required></textarea></label>${btn('fix', '', 'Fix this', 'primary')}</div>`);
    const el = s => box.querySelector(s), control = a => el('[data-act="' + a + '"]'), frame = el('iframe'), stage = el('.pvStage'), diff = el('.pvDiff'), edit = el('.pvEdit'), msg = el('[role=status]'), field = el('textarea'), file = el('select');
    let picking = false, target = {}, comparing = false;
    const query = () => '?name=' + encodeURIComponent(file.value);
    function device(phone) { // จอแคบ: โหมด Desktop วาดหน้ากว้าง 1280 แล้วย่อให้พอดีกรอบ ไม่ตัดขอบ
      stage.classList.toggle('narrow', phone);
      const w = stage.clientWidth, k = !phone && w && w < 1000 ? w / 1280 : 0;
      Object.assign(frame.style, k ? { width: '1280px', maxWidth: 'none', height: Math.round(stage.clientHeight / k) + 'px', transform: `scale(${k})`, transformOrigin: '0 0' } : { width: '', maxWidth: '', height: '', transform: '', transformOrigin: '' });
      stage.style.overflow = k ? 'hidden' : '';
      control('desktop').setAttribute('aria-pressed', !phone);
      control('narrow').setAttribute('aria-pressed', phone);
    }
    const load = () => { frame.src = '/api' + base + '/preview' + query() + (picking ? '&pick=1' : ''); };
    function point(on) {
      picking = on; target = {}; edit.hidden = true;
      msg.textContent = on ? 'Click an element in the preview. Esc cancels.' : '';
      control('point').setAttribute('aria-pressed', on);
      load();
    }
    function selectFile() {
      el('a').href = '/api' + base + '/file' + query();
      el('a').download = file.value;
      control('publish-file:' + id).dataset.name = file.value;
      field.value = ''; point(false); compare(false);
    }
    async function compare(on) {
      comparing = on; stage.hidden = on; diff.hidden = !on;
      control('compare')?.setAttribute('aria-pressed', on);
      if (!on) return;
      const q = query();
      diff.textContent = 'Loading…';
      try { const data = await api(base + '/revision' + q); if (comparing && q === query()) diff.innerHTML = lineDiff(data); }
      catch (x) { diff.textContent = x.message; }
    }
    function picked(e) {
      const d = e.data;
      if (!picking || comparing || !dialog.open || !frame.isConnected || e.source !== frame.contentWindow) return;
      if (d?.kyberPick === 0) return point(false);
      if (d?.kyberPick !== 1 || typeof d.selector !== 'string' || !d.selector || typeof d.html !== 'string' || typeof d.text !== 'string') return;
      if (d.selector.length > 1500) { msg.textContent = 'Choose a smaller element or fix the whole page.'; return; }
      point(false);
      target = { selector: d.selector, html: d.html.slice(0, 1500) };
      msg.textContent = target.selector + ' · ' + d.text.slice(0, 200);
      edit.hidden = false; field.focus();
    }
    // หน้าข้างในกดลิงก์ไปไฟล์อื่นของงานนี้ หรือโหลดตัวเองใหม่: public/preview.html บอกที่อยู่มา เลือกไฟล์นั้นให้ (เดิมขึ้น refused to connect) · ไปมาไม่หยุด = เลิกตาม
    let hops = [];
    function moved(e) {
      const d = e.data; if (!d?.empty || !dialog.open || e.source !== frame.contentWindow) return; const t = Date.now(); hops = hops.filter(x => t - x < 5000); if (hops.push(t) > 6) return;
      const at = String(d.at || '').replace('api' + base + '/', ''), dir = file.value.replace(/[^/]*$/, ''), last = n => n.split('/').pop(), l = [dir + at, at].flatMap(p => [p, p + '.html', (p && p.replace(/\/$/, '') + '/') + 'index.html']), to = at === 'preview' ? file.value : l.find(n => names.includes(n)) || (last(at) && names.find(n => last(n) === last(at) || last(n) === last(at) + '.html'));
      if (to && to !== file.value) { file.value = to; return selectFile(); } load(); if (!to) msg.textContent = 'No page ' + (at.slice(0, 60) || '/') + ' in this work';
    }
    // ปิด iframe และถอด listener เมื่อปิดหรือเปลี่ยน sheet
    const stop = () => { window.removeEventListener('message', moved); window.removeEventListener('message', picked); dialog.removeEventListener('close', stop); obs.disconnect(); box.remove(); };
    const obs = new MutationObserver(() => { if (!box.isConnected) stop(); });
    obs.observe(dialog, { childList: true });
    dialog.addEventListener('close', stop); window.addEventListener('message', picked); window.addEventListener('message', moved);
    file.onchange = selectFile; device(innerWidth < 700); selectFile();
    box.onclick = async e => {
      const b = e.target.closest('button'), a = b?.dataset.act;
      if (!a || a.startsWith('publish-file:')) return;
      e.stopPropagation();
      if (a === 'compare') return compare(!comparing);
      if (a === 'desktop' || a === 'narrow') { compare(false); return device(a === 'narrow'); }
      if (a === 'point') { compare(false); point(!picking); frame.focus(); }
      if (a === 'whole') { compare(false); point(false); msg.textContent = 'Whole page'; edit.hidden = false; field.focus(); }
      if (a === 'fix' && field.reportValidity()) {
        b.disabled = true;
        try {
          const r = await api(base + '/revise', { method: 'POST', body: { name: file.value, ...target, note: field.value } });
          if (box.isConnected && dialog.open) watch(r.task_id);
          load(true);
        } catch (x) { msg.textContent = x.message; } finally { b.disabled = false; }
      }
    };
  }

  // ---------- Inbox · ใช้คำขอเดิมที่เซิร์ฟเวอร์เก็บไว้เท่านั้น ----------
  let pending = null;
  const decisions = (id, ask = true, mem = false) => btn((ask ? 'accept:' : 'handle:') + id, 'check', mem ? L4('จำไว้', 'Remember') : ask ? 'Approve' : 'Start task', 'primary') + btn((ask ? 'reject:' : 'ignore:') + id, '', mem ? L4('ไม่ต้อง', 'No') : ask ? 'Discard' : 'Dismiss', 'pill');
  function inbox() { // V1: แผนที่รอให้กดเริ่มนับเป็นเรื่องที่รอคุณด้วย (หน้าเดิมบอกว่าไม่มีอะไรรอ ทั้งที่ Lead ขึ้นว่ารอคุณ)
    const plans = UI1 ? plansDue().map(planCard).join('') : '';
    return `<div class="row"><h1 class="grow">${L4('เรื่องที่รอคุณ', 'Inbox')}</h1>${btn('notifications', 'clock', 'Notifications', 'pill')}</div>` +
      (!pending ? (loading ? skel : '<p>Could not load the inbox.</p>') : !pending.needs && !loose().length ? plans || (UI1 ? `<section class="calm"><canvas id="face" aria-hidden="true"></canvas><h2>${L4('ไม่มีเรื่องรออนุมัติ', 'Nothing needs you')}</h2><p>${L4('เมื่อ Dex ต้องให้คุณตัดสินใจ เช่น ส่งอีเมลหรือรวมโค้ด เรื่องจะมาอยู่ที่นี่', 'When a Dex needs your decision, such as sending an email or merging code, it shows up here.')}</p></section>` : '<p>No approvals waiting.</p>') :
        (n => `<p>${L4(`รอคุณ ${n} เรื่อง`, `${n} waiting for you`)}</p>`)(+pending.needs + loose().length) + loose().map(c => `<div class="inboxStop">${stopCard(c)}</div>`).join('') + (pending.items || []).map(i => stopOf(i) || stops().some(c => c.id === i.id) ? `<div class="inboxStop">${stopCard(stopOf(i) ? i : stops().find(c => c.id === i.id))}</div>` : `<div class="card inboxCard">
          <button class="wide" data-act="inspect:${i.id}">${mark(i.dex_id)}<span class="grow"><small>${esc(i.dex_name)} · ${when(i.created_at)}</small><b>${esc(i.title)}</b></span>${icon('open')}</button>
          <p>${text(i.body)}</p><div class="actions">${decisions(i.id, true, i.remember)}</div></div>`).join('') + plans);
  }
  function clearItem() {
    if (!qs().has('item')) return;
    const url = new URL(location.href);
    url.searchParams.delete('item');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }
  async function inspect(id) {
    sheet('Approval', '<div id="inspect" role="status">Loading…</div>');
    const el = $w('#inspect');
    try {
      const i = await api('/dex/inbox/' + id); if (stopOf(i)) { el.innerHTML = stopCard(i) + `<div class="actions">${btn('inthread:' + i.thread, 'chat', 'Open in thread', 'wide')}</div>`; DXA.tick(el, Date.now()); return; }
      const effect = i.remember ? L4('Kyber จำเรื่องนี้ไว้ใช้ในแชต Code และ OpenDex', 'Kyber keeps this and uses it in Chat, Code and OpenDex') : i.publish ? 'Publish the preview to ' + i.args.site : i.ask ? [i.server, i.tool, i.acct && DXA.title(i.acct)].filter(Boolean).join(' · ') : i.next || 'Ask this Dex to handle the finding';
      const args = i.args && !i.publish ? Object.entries(i.args).map(([k,v]) => `<div>${esc(k)} · ${text(typeof v === 'string' ? v : JSON.stringify(v))}</div>`).join('') : '';
      el.innerHTML = `<div class="row">${mark(i.dex_id)}<b>${name(i.dex_id)}</b></div><h3>${esc(i.title)}</h3><p>${text(i.body)}</p>
        <div class="diff"><b>${i.ask ? 'On approval' : 'Next step · uses your plan'}</b><br>${text(effect || i.next || i.title)}${args}</div>
        <div class="actions">${decisions(id, i.ask, i.remember)}${btn('inthread:' + i.thread, 'chat', 'Open in thread', 'wide')}</div>`;
    } catch (x) { el.textContent = x.message; clearItem(); }
  }
  async function resolveCard(b, id, action) {
    const box = b.closest('.inboxCard,#inspect'), buttons = box.querySelectorAll('button');
    buttons.forEach(el => el.disabled = true);
    try {
      const r = await api('/dex/item/' + id, { method: 'POST', body: { action } });
      clearItem();
      if (box.id && box.isConnected) dlg().close();
      tell(r.status === 'failed' ? 'The action failed. Check the thread.' : { approve: 'Approved', discard: 'Discarded', work: 'Task started', dismiss: 'Dismissed' }[action], r.status === 'failed' ? 'bad' : 'ok');
      pending = null; await load(true);
    } catch (x) {
      buttons.forEach(el => el.disabled = false);
      if (box.id) { let error = box.querySelector('[role=alert]'); if (!error) { error = document.createElement('p'); error.role = 'alert'; box.append(error); } error.textContent = x.message; }
      else tell(x.message, 'bad');
      if (x.status === 409 || x.status === 404) { clearItem(); await load(true); }
    }
  }
  async function notifications() {
    sheet('Notifications', '<div id="notify">Loading…</div>');
    const el = $w('#notify');
    try {
      const p = await api('/dex/prefs');
      const hour = (k, title) => `<label class="grow">${title}<select name="${k}"><option value="">Off</option>${Array.from({ length: 24 }, (_, h) => `<option value="${h}"${p[k] === h ? ' selected' : ''}>${String(h).padStart(2,'0')}:00</option>`).join('')}</select></label>`;
      el.innerHTML = Object.entries({ approvals: 'Approvals and alerts', finished: 'Finished tasks', failed: 'Failed tasks', site_write: 'Site API writes' }).map(([k,t]) => `<label class="row item"><span class="grow">${t}</span><input type="checkbox" name="${k}" ${p[k] ? 'checked' : ''}></label>`).join('') +
        `<h3>Quiet hours · Bangkok</h3><div class="row">${hour('quiet_from','From')}${hour('quiet_to','To')}</div><p>Only urgent and security approvals come through. Other updates arrive in one summary. Matching hours turn quiet hours off.</p>
        <div class="actions">${btn('testpush', '', 'Send a test', 'pill')}${btn('savepush', 'check', 'Save', 'primary')}</div><p role="status"></p>`;
    } catch (x) { el.textContent = x.message; }
  }
  async function savePush(b, test) {
    const el = $w('#notify'), note = el.querySelector('[role=status]'), body = {};
    el.querySelectorAll('[name]').forEach(f => body[f.name] = f.type === 'checkbox' ? +f.checked : f.value === '' ? null : +f.value);
    b.disabled = true;
    try {
      await api(test ? '/push/test' : '/dex/prefs', { method: 'POST', body: test ? {} : body });
      if (test) note.textContent = 'Test sent.';
      else if (el.isConnected) { dlg().close(); tell('Notifications saved'); }
    } catch (x) { note.textContent = test ? 'Could not send. Check push permissions in Account.' : x.message; }
    finally { b.disabled = false; }
  }

  // ---------- War Room ----------
  const finished = t => ['done', 'failed', 'stopped', 'waiting'].includes(t.status);
  const redoBtn = t => ['failed', 'stopped'].includes(t.status) && !t.rev_of && (!t.job_id || ['running', 'done'].includes(D.jobs.find(j => j.id === t.job_id)?.status)) && dexOf(t.dex_id)?.active && (!t.work || partly(t.work)) ? btn('redo:' + t.id, 'redo', partly(t.work) ? L4('ทำต่อ', 'Continue') : L4('ลองใหม่', 'Try again'), 'pill') : '';
  const redo = t => redoBtn(t) && `<div class="actions runActions">${redoBtn(t)}</div>`;
  function runActions(t, read = false) { // read = รายการที่ไม่มีการ์ดของงานให้กดอ่าน (แท็บ Tasks)
    const actions = t.status === 'working' ? btn('watch:' + t.id, 'bolt', 'Watch live', 'pill accent') : finished(t) ?
      redoBtn(t) + (t.steps ? btn('watch:' + t.id, 'check', L4(`ทำอะไรไปบ้าง · ${t.steps} ขั้น`, `What it did · ${t.steps} step${t.steps > 1 ? 's' : ''}`), 'pill') : '') + (read && t.work ? btn('read:' + t.id, 'book', L4('อ่าน', 'Read'), 'pill') : '') + (t.status === 'done' && t.html?.length ? btn('preview:' + t.id, 'web', 'Preview', 'pill') : '')
      + (t.status === 'waiting' || isWriter(dexOf(t.dex_id)) ? '' : btn('replay:' + t.id, '', 'Share replay', 'pill') + btn('review:' + t.id, '', 'Review run', 'pill', 'Review run · A new review uses a little of this Dex’s budget.')) : ''; // waiting = ยังทำบนเครื่องหรือรอคำตอบ ยังไม่จบ · งานเขียนเป็นเรื่องส่วนตัว: ไม่ชวนแชร์เป็นลิงก์สาธารณะ
    return actions ? `<div class="actions runActions">${actions}</div>` : '';
  }
  // ขั้นตอนที่ Dex ทำจริง: คำเดียวกับหน้าแชต (WK_K ใน steps.js) · รายละเอียดเต็มขอเมื่อกดเปิด
  const stepCost = s => s.b > 0 ? money(s.b) : s.pct > 0 ? L4(`${s.pct}% ของลิมิตเดือน`, `${s.pct}% of the monthly limit`) : '';
  const stepRow = (s, who) => {
    const info = [esc([wkInfo({}, s), s.k === 'adv' || s.k === 'chk' ? stepCost(s) : ''].filter(Boolean).join(' · ')), wkSites(s)].filter(Boolean).join('&ensp;'), site = s.st === 'ok' ? wkSite(s) : '';
    const row = `${s.st === 'run' ? '<i class="pulse"></i>' : site ? siteLogo(site) : ic(s.st === 'bad' ? 'alert' : (WK_K[s.k] || WK_K.app)[0])}<span><b>${wkWord(s)}</b>${s.q ? ` <q data-notr>${esc(s.q)}</q>` : ''}${info ? `<small>${info}</small>` : ''}</span><small>${s.ms >= 950 ? wkSec(s.ms) : ''}</small>`;
    return `<li data-st="${esc(s.st)}">${s.more ? `<details data-step="${who}:${s.id}"><summary>${row}${ic('right')}</summary><div></div></details>` : `<div class="stepHead">${row}</div>`}
      ${s.p?.length ? `<div class="shots">${s.p.filter(([, u]) => /^\/api\/img\//.test(u)).map(([v, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" loading="lazy" alt="${v === 'phone' ? L4('หน้าจอบนมือถือ', 'On a phone') : v === 'pc' ? L4('หน้าจอบนคอม', 'On a computer') : L4('ภาพจากเครื่องมือ', 'Picture from the tool')}"></a>`).join('')}</div>` : ''}</li>`;
  };
  const stepMore = s => s ? (s.l?.length ? siteList(s.l.map(([title, url]) => ({ title, url }))) : '') + (s.a ? `<pre class="code" data-notr tabindex="0">${esc(Object.entries(s.a).map(([k, v]) => k + ': ' + v).join('\n'))}</pre>` : '') + (s.r ? `<pre class="code" data-notr tabindex="0">${esc(s.r)}</pre>` : '') : empty(L4('ไม่มีรายละเอียดของขั้นนี้แล้ว', 'The details of this step are gone.'));
  function paintSteps(box, steps, who, task) {
    const sig = JSON.stringify(steps || []); if (box.dataset.sig === sig || typeof wkWord !== 'function') return; box.dataset.sig = sig;
    const open = new Map([...box.querySelectorAll('details[open]')].map(d => [d.dataset.step, d.querySelector('div').innerHTML])); // วาดใหม่แล้วที่เปิดอ่านอยู่ยังเปิด
    box.innerHTML = (steps || []).map(s => stepRow(s, who)).join('');
    for (const d of box.querySelectorAll('details')) {
      if (open.has(d.dataset.step)) { d.querySelector('div').innerHTML = open.get(d.dataset.step); d.open = true; }
      d.addEventListener('toggle', async () => { const to = d.querySelector('div'); if (!d.open || to.childElementCount) return; to.innerHTML = `<small role="status">${L4('กำลังโหลด…', 'Loading…')}</small>`; try { const all = (await api('/dex/live/' + task + '?steps=1')).steps[who] || []; to.innerHTML = stepMore(all.find(s => s.id === +d.dataset.step.split(':')[1])); } catch (x) { to.innerHTML = `<small role="alert">${esc(x.message)}</small>`; } });
    }
  }
  const elapsed = ms => Math.floor(Math.max(0, ms) / 60000) + ':' + String(Math.floor(Math.max(0, ms) / 1000) % 60).padStart(2, '0');
  function paintRoom(room, { task, stage, stages = [], main, steps: did = [], lanes, now }) {
    const end = finished(task), fail = task.status === 'failed' || stage === 'failed';
    const state = fail ? 'failed' : end ? task.status : stage;
    const steps = ['think', 'split', 'assemble', 'check', end || fail ? state : 'done'], pos = steps.indexOf(state);
    const time = task.started_at != null ? elapsed((task.done_at ?? now) - task.started_at) : '—';
    room.querySelector('.overview').innerHTML = `<div class="row"><b class="grow">${esc(task.title)}</b><small>${time}${lanes.length ? ' · ' + L4(`ผู้ช่วย ${lanes.length} ตัว`, `${lanes.length} helper${lanes.length === 1 ? '' : 's'}`) : ''}</small></div>
      <ol class="rail" aria-label="${L4('ความคืบหน้า', 'Run progress')}">${steps.map((s, j) => `<li ${j === pos ? 'aria-current="step"' : ''} class="${j < pos && stages.some(([, key]) => key === s) ? 'past' : s === 'done' && end ? 'complete' : ''}">${STAGE[s]}</li>`).join('')}</ol>${end ? '' : `<p class="small away">${task.held ? L4('ถึงเพดานวันนี้แล้ว งานทำต่อเองตอนเที่ยงคืน', 'Daily cap reached. Work resumes at midnight.') : GOES_ON}</p>`}`;
    const helpers = room.querySelector('.lanes');
    for (const node of [...helpers.children]) if (!lanes.some(l => l.idx === +node.dataset.idx)) node.remove();
    function lane(l, lead) {
      const parent = lead ? room : helpers;
      let node = parent.querySelector(lead ? '.leadLane' : `[data-idx="${l.idx}"]`);
      if (!node) {
        node = document.createElement('div'); node.className = 'lane' + (lead ? ' leadLane' : ''); if (!lead) node.dataset.idx = l.idx;
        node.innerHTML = '<div class="row"></div><div class="grow"></div><div class="actions small meta"></div><ol class="did"></ol><pre class="code"></pre>';
        if (lead) room.insertBefore(node, helpers); else parent.append(node);
      }
      const [head, part, meta, list, pre] = node.children, label = [l.slot, l.file].filter(Boolean).map(esc).join(' · ');
      const status = lead ? state : l.status;
      head.innerHTML = `${lead ? mark(task.dex_id) : ''}<b class="grow">${lead ? name(task.dex_id) : L4('ผู้ช่วย ', 'Helper ') + (l.idx + 1)}</b><small class="${status === 'done' ? 'good' : 'accent'}">${(lead && !end && DOING[status]) || STAGE[status] || esc(status)}</small>`;
      part.hidden = lead; part.innerHTML = text(l.task) + (label ? `<div class="small">${label}</div>` : '');
      meta.innerHTML = `<span>${lead ? L4('ตัวหลัก', 'Main Dex') : elapsed(l.ms)}</span><span>${l.chars ? chars(l.chars) : ''}</span>`;
      list.setAttribute('aria-label', L4('สิ่งที่ทำ', 'What it did')); paintSteps(list, lead ? did : l.steps, lead ? 'main' : String(l.idx), task.id);
      // tail เลื่อนได้เมื่อยาวเกิน 900 ตัว เทียบส่วนท้ายเดิมก่อนเน้นเฉพาะข้อความใหม่
      const old = pre.textContent, tail = l.status === 'failed' ? reason(l.tail) : l.tail;
      const delta = l.chars - Number(pre.dataset.chars || 0);
      pre.dataset.chars = l.chars;
      if (tail !== old || delta > 0) {
        let n = Math.min(old.length, Math.max(0, tail.length - Math.max(0, delta)));
        while (n && !tail.startsWith(old.slice(-n))) n--;
        pre.textContent = tail.slice(0, n);
        if (n < tail.length) { const fresh = document.createElement('span'); fresh.textContent = tail.slice(n); pre.append(fresh); }
        pre.scrollTop = pre.scrollHeight;
      }
    }
    lane(main || { chars: 0, tail: '' }, true);
    lanes.slice(0, 4).forEach(l => lane(l, false));
    const result = room.querySelector('.result');
    if (end && !result.children.length) result.innerHTML = `<b class="grow">${STAGE[task.status]} · ${L4('ใช้เวลา ' + time, time + ' total')}</b>${task.why && !/^(Stopped|Dismissed)\.$/.test(task.why) ? `<p class="why">${text(reason(task.why))}</p>` : ''}` + runActions(task);
  }
  function watch(id) {
    sheet(L4('ดูงานสด', 'War Room'), '<div id="room"><p class="small" role="status">' + L4('กำลังเชื่อมต่อ…', 'Connecting…') + '</p><div class="overview"></div><div class="result actions" role="status"></div><div class="lanes"></div></div>');
    const room = $w('#room'), note = room.querySelector('p');
    let tick, busy = false, last = false;
    const visible = () => dlg().open && room.isConnected && !document.hidden;
    const stop = () => { clearInterval(tick); document.removeEventListener('visibilitychange', resume); dlg().removeEventListener('close', stop); };
    const resume = () => { clearInterval(tick); if (visible()) { tick = setInterval(poll, 1500); poll(); } };
    async function poll() {
      if (!room.isConnected || !dlg().open) return stop();
      if (document.hidden || busy) return;
      busy = true;
      try {
        const data = await api('/dex/live/' + id);
        if (!visible()) return;
        note.hidden = true; paintRoom(room, data);
        if (last || !['working', 'queued'].includes(data.task.status)) {
          if (last || !finished(data.task)) return stop();
          last = true; clearInterval(tick); // อ่านอีกครั้งหลังเขียนขั้นสุดท้าย
          const final = await api('/dex/live/' + id);
          if (final.task.status === 'done') {
            const list = await api('/dex/item/' + id + '/files').catch(() => null);
            final.task.html = list?.files.filter(f => /\.html$/i.test(f.name));
          }
          if (visible()) { room.querySelector('.result').replaceChildren(); paintRoom(room, final); stop(); }
        }
      } catch (x) {
        note.hidden = false; note.textContent = x.message;
        if (last || [401, 403, 404].includes(x.status)) return stop();
      } finally { busy = false; }
    }
    dlg().addEventListener('close', stop); document.addEventListener('visibilitychange', resume); resume();
  }

  // ---------- Replay / Retro ----------
  function replayCard(r) {
    const url = esc(new URL(r.url, location.origin).href);
    return `<div class="card replay">${r.created_at != null ? `<b>${esc(r.title)}</b><div class="small">${when(r.created_at)} · ${r.views} view${r.views === 1 ? '' : 's'}</div>` : ''}
      <input class="field" aria-label="Public replay link" readonly value="${url}">
      <div class="actions">${btn('copyreplay', 'copy', 'Copy', 'pill')}<a class="pill row" href="${url}" target="_blank" rel="noopener">${icon('open')}Open</a>${btn('unshare:' + esc(r.token), '', 'Stop sharing', 'pill')}</div><small role="alert"></small></div>`;
  }
  function reviewCard(r, pending = false, decided = -1) {
    const task = D.tasks.find(t => t.id === r.task_id);
    const intro = pending ? '' : `<h2>What went well</h2>${text(r.went_well) || '—'}<h2>Issues</h2>${r.issues.length ? '<ul>' + r.issues.map(x => '<li>' + text(x) + '</li>').join('') + '</ul>' : 'None reported.'}<h2>Suggested instructions</h2>`;
    const rules = r.rules.map((x, idx) => {
      if (pending && idx !== decided && x.state !== 'new') return '';
      const controls = x.state === 'new' ? btn('add:' + idx, 'plus', 'Add to Studio', 'pill') + btn('skip:' + idx, '', 'Skip', 'pill') : x.state === 'added' ? '<b class="good">Added to Studio</b>' : 'Skipped';
      return `<div class="rule"><b>${text(x.rule)}</b><small>${x.by ? L4(`${esc(x.by)} พบตอนตรวจงานนี้`, `Found by ${esc(x.by)} when it checked this work`) : text(x.why)}</small><div class="actions">${controls}</div></div>`;
    }).join('');
    return `<div class="card review" data-id="${r.id}" data-task="${r.task_id}"><div class="small">${name(r.dex_id)} · ${esc(task?.title || 'Run #' + r.task_id)}</div>
      ${r.status === 'failed' ? '<p>Review failed. ' + text(r.went_well) + '</p>' + btn('retry:' + r.task_id, '', 'Retry review', 'pill') + rules : intro + (rules || (pending ? 'All suggestions decided.' : 'No changes suggested.'))}<small role="alert"></small></div>`;
  }
  const reviewing = new Map();
  async function runSheet(action, id) {
    app().classList.remove('drawer');
    sheet(action === 'replays' ? 'Shared replays' : action === 'replay' ? 'Share replay' : 'Run review', '<div id="runBody"><p role="status">Loading…</p></div>');
    dlg().scrollTop = 0;
    const box = $w('#runBody');
    try {
      if (action === 'replays') {
        const { replays } = await api('/dex/replays');
        box.innerHTML = replays.map(replayCard).join('') || empty('No shared replays.');
      } else if (action === 'replay') {
        const r = await api('/dex/item/' + id + '/replay', { method: 'POST' });
        box.innerHTML = '<p>This link is public. Detected emails, links, phone numbers and keys are removed. Check the replay before sending it.</p>' + replayCard(r);
      } else {
        const path = '/dex/item/' + id + '/retro';
        if (!reviewing.has(id)) reviewing.set(id, api(path).then(({ retro }) => {
          if (retro && retro.status !== 'check' && (retro.status !== 'failed' || action !== 'retry')) return { retro }; // check = มีแค่กฎจากผู้ตรวจ ยังไม่เคยทบทวน
          if (!box.isConnected || !dlg().open) return {};
          box.innerHTML = empty('Reviewing this run… This uses a little of the Dex’s budget.');
          return api(path, { method: 'POST' });
        }).finally(() => reviewing.delete(id)));
        const { retro } = await reviewing.get(id);
        if (retro) box.innerHTML = reviewCard(retro);
      }
    } catch (x) { box.innerHTML = '<p role="alert">' + text(x.message) + '</p>'; }
  }
  async function decide(card, idx, action) {
    const buttons = card.querySelectorAll('button'), error = card.querySelector('[role=alert]');
    buttons.forEach(b => { b.disabled = true; });
    try {
      const { retro } = await api('/dex/retro/' + card.dataset.id, { method: 'POST', body: { idx, action } });
      card.outerHTML = reviewCard(retro, !!card.closest('#pending'), idx);
    } catch (x) {
      error.textContent = x.message;
      if (x.status === 409) {
        const r = await api('/dex/item/' + card.dataset.task + '/retro').catch(() => null);
        if (r?.retro?.rules[idx]?.state && r.retro.rules[idx].state !== 'new') {
          card.outerHTML = reviewCard(r.retro, !!card.closest('#pending')) + '<small>Already decided.</small>';
        }
      }
    } finally { buttons.forEach(b => { b.disabled = false; }); }
  }

  async function shareTeam() {
    const { links } = await api('/dex/teams');
    sheet('Share team', (D.dexes.length ? `<p>Anyone with the link can copy these settings, including Studio instructions. Remove private details first.</p>
      <label>Title (optional)<input id="teamtitle" maxlength="80" placeholder="OpenDex team"></label>
      ${order().map(d => `<label class="row"><input type="checkbox" name="teamdex" value="${d.id}" checked>${mark(d.id)}${name(d.id)}</label>`).join('')}
      ${btn('maketeam', 'plus', 'Create link', 'primary')}` : '<p>Create a Dex to share a team.</p>') +
      `<p id="teamerror" role="alert"></p><h2>Your links · ${links.length}/20</h2>` + links.map(l => `<div class="card">
        <a href="/dex/team/${l.token}" target="_blank" rel="noopener">${esc(l.title)}</a><small>Copied ${l.copies} times</small>
        <input class="field" aria-label="Team link" readonly value="${esc(location.origin)}/dex/team/${l.token}">
        <div class="row">${btn('copyteam:' + l.token, 'copy', 'Copy link', 'pill')}${btn('stopteam:' + l.token, '', 'Stop sharing', 'pill')}</div></div>`).join(''));
  }
  function settings() {
    const row = (a, k, t, v, href) => href ? `<a class="wide row" href="${href}" style="padding:10px 11px;text-decoration:none">${icon(k)}<span class="grow">${t}<small>${v}</small></span>${icon('open')}</a>` : btn(a, k, `<span class="grow">${t}<small>${v}</small></span>` + icon('open'), 'wide');
    sheet('Settings', `<p>${esc(me.name || me.email)} · ${esc(me.plan?.name || '')}</p><div class="menu">${row('notifications', 'clock', 'Notifications', 'Push alerts and quiet hours')}${row('usage', 'bolt', 'Usage', 'Spending and daily caps')}${row('', 'plug', 'Connected apps', (D.connectors.length ? D.connectors.length + ' connected' : 'None yet') + ' · Manage', '/chat?connectors=1')}
      <div class="safety">Job spending caps<small>${L4('ทุกงานมีเพดาน ถึงแล้ว Dex หยุดและถามคุณ', 'Each job has a cap. Dexes stop and ask you when they reach it.')}</small></div>
      <div class="safety">Approval<small>${L4('ทุกอย่างที่ย้อนกลับไม่ได้ต้องให้คุณอนุมัติก่อน', 'Anything irreversible needs your approval.')}</small></div>
      <div class="safety">Hand-offs<small>A job can pass between Dexes at most ${D.hops} times</small></div></div>`);
  }
  function dexMenu(d) {
    sheet(esc(d.name), `<p>${esc(d.goal)}</p><p class="small">${esc(isWriter(d) ? ROLE_HINT[d.role] : d.kind === 'url' ? d.watch : d.kind === 'github' ? 'GitHub · ' + d.watch : 'Connected apps')} · ${d.role === 'lead' || d.self === false ? 'Works when you ask' : EVERY[d.every] || ''} · ${esc(brain(d))} · ${money(d.budget)} a day</p><div class="menu">${btn('studio:' + d.id, 'spark', 'Open Studio', 'wide')}${btn('edit:' + d.id, 'edit', 'Edit basics', 'wide')}${btn('dup:' + d.id, 'copy', 'Duplicate', 'wide')}${btn('export:' + d.id, 'file', 'Export card', 'wide')}${btn('toggle:' + d.id, d.active ? 'stop' : 'bolt', d.active ? 'Pause' : d.kind !== 'apps' && !d.watch ? 'Set watch target' : 'Resume', 'wide')}${d.kind !== 'apps' && d.watch ? btn('check:' + d.id, 'web', d.kind === 'github' ? 'Check the repo now' : 'Check the site now', 'wide') : ''}${btn('del:' + d.id, 'trash', 'Delete', 'wide')}</div>`);
    dlg().insertAdjacentHTML('beforeend', '<div id="pending"></div>');
    const box = $w('#pending');
    api('/dex/retros?dex=' + d.id).then(({ retros }) => {
      const cards = retros.filter(r => r.rules.some(x => x.state === 'new')).map(r => reviewCard(r, true)).join('');
      if (cards) box.innerHTML = '<h2>Suggested instructions</h2>' + cards;
    }).catch(x => { box.textContent = x.message; });
  }

  // ---------- New Dex / Edit ----------
  const uncenFor = t => !t.uncen ? null : t.role === 'character' ? D.uncen_talk || D.uncen_model : D.uncen_model; // โมเดลที่ตั้งไว้ให้แม่แบบนี้
  const uncenOn = t => models.some(m => m.id === uncenFor(t));
  function templatesRow() {
    const row = w => '<div class="actions">' + TEMPLATES.map((t, i) => !!t.w === w ? btn('tpl:' + i, '', `<span class="mark">${bot(t.glyph, t.color)}</span>${t.name}`, 'choice ' + (!editing && tpl === i ? 'on' : '')) : '').join('') + '</div>';
    return `<div class="templates">${row(false)}<p class="small tplHead">${uncenOn({ uncen: 1 }) ? L4('งานเขียนและค้นคว้า ตั้งโมเดลแบบไม่เซ็นเซอร์ไว้ให้', 'Writing and research, set to an uncensored model') : L4('งานเขียนและค้นคว้า', 'Writing and research')}</p>${row(true)}</div>`;
  }
  const briefOf = role => ({ writer: [L4('รายละเอียดของเรื่อง', 'Story brief'), L4('เช่น โลกของเรื่อง ตัวละครและอายุ ใครเป็นคนเล่า ตอนละยาวแค่ไหน อะไรห้ามเปลี่ยน', 'For example: the world, the characters and their ages, who tells the story, how long a chapter is, what must not change')],
    translator: [L4('แนวทางการแปล', 'Style brief'), L4('เช่น จากภาษาอะไรเป็นอะไร ใครเป็นคนอ่าน โทน คำที่ไม่ต้องแปล', 'For example: from which language to which, who reads it, the tone, words to leave as they are')],
    character: [L4('ตัวละครเป็นใคร', 'Who they are'), L4('เช่น ชื่อ อายุ นิสัย วิธีพูด เรื่องที่ผ่านมา และเป็นอะไรกับคุณ', 'For example: name, age, personality, way of speaking, their past, and what you are to each other')] })[role];
  let starterLead = null;
  const defaults = ({ name, goal, role, glyph, color, kind, alone, budget, every, pick, uncen }) => ({
    name, goal, role, glyph, color, kind, watch: '', alone: alone.map(n => D.rules[n]), budget: budget || 40, every, hour: 8, model: String(uncenOn({ uncen, role }) ? uncenFor({ uncen, role }) : pickModel(pick)),
  });
  function welcome() {
    return `<div class="welcome">${logo}<h1>Welcome to OpenDex</h1>
      <div class="card"><h3>Lead, Coder and Designer</h3><p>Your Lead plans the job. Your Coder builds the pages and your Designer creates the visuals.</p>
      ${btn('starter', 'spark', 'Start with a ready team', 'primary')}<div role="status" class="small" id="progress"></div></div>
      <h2>Or create one Dex</h2>${templatesRow()}</div>`;
  }
  async function startTeam() {
    const template = role => TEMPLATES.find(t => t.role === role);
    const team = [template('lead'), { ...template('custom'), name: 'Coder', glyph: 'robot', color: '#8f8bff', goal: 'Write and fix code and web pages. Split bigger builds across helpers.' }, template('design')];
    // สร้างทีละตัว ถ้าพลาดให้เปิด Lead ที่สร้างสำเร็จไว้แล้ว
    for (const button of sr.querySelectorAll('aside button, header button, .welcome button')) button.disabled = true;
    delete drawn.aside; delete drawn['#title']; // วาดใหม่หลังสร้างเสร็จ ปุ่มจึงกดได้อีก
    let done = 0;
    try {
      for (const t of team) {
        $w('#progress').textContent = `Creating ${t.name} (${done + 1} of ${team.length})…`;
        const r = await api('/dex', { method: 'POST', body: defaults(t) });
        if (!done) starterLead = r.id;
        done++;
      }
    } catch (x) {
      tell(`Could not create ${team[done].name}. ${x.message}`, 'bad');
    }
    show({ cur: starterLead || -1, tab: 'Chat' });
  }
  function builder() {
    const t = TEMPLATES[tpl], d = editing ? dexOf(editing) : { ...defaults(t), name: t.role === 'custom' ? '' : t.name }, w = isWriter(d), brief = w && briefOf(d.role);
    const site = d.kind === 'url' || (d.kind === 'watch' && !d.release), opts = (o, v) => Object.entries(o).map(([k, x]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const watchSel = site ? (D.sites.some(s => s.url === d.watch) ? d.watch : 'url') : d.kind === 'github' || d.release ? 'github' : 'apps';
    brainV = { model: d.model, acct: d.acct || null, can: canAcct(d), pc: d.computer?.place === 'desktop', note: `${!editing && uncenOn(t) ? L4('เลือกโมเดลแบบไม่เซ็นเซอร์ไว้ให้ เปลี่ยนได้', 'Set to an uncensored model. You can pick another.') : esc(ROLE_HINT[d.role || 'custom'])} · ${L4('นับจากลิมิตแพลน Kyber ของคุณ', 'Counts against your Kyber plan limit')}` }; if (brainV.can && !axAt) loadAccts();
    return btn('back', 'back', 'Back', 'small') + `<h1>${editing ? 'Edit ' + esc(d.name) : 'New Dex'}</h1>${editing ? `<p class="small">${btn('studio:' + editing, 'spark', w ? L4('แก้รายละเอียดและ effort ใน Studio', 'Open Studio for the brief, effort and versions') : 'Open Studio for instructions, effort, sub-agents, tools, APIs and webhooks', 'pill')}</p>` : templatesRow() + `<div class="actions">${btn('tpls', 'grid', 'More templates', 'pill')}${btn('importcard', 'file', 'Import a Dex card', 'pill')}</div>`}<form id="builder">
      <label>Name<input required name="name" maxlength="36" value="${esc(d.name)}"></label>
      <p class="small" id="lookLb">${L4('หน้าและสี', 'Face and colour')}</p><div class="look"><span class="mark" id="sample">${bot(d.glyph, d.color, 'idle')}</span><div>
      <div class="faces" role="group" aria-labelledby="lookLb">${Object.entries(DOTS.FACES).map(([k, v]) => btn('glyph:' + k, '', `<span class="mark">${bot(k, d.color)}</span>`, '', v).replace('<button', `<button aria-pressed="${k === DOTS.faceOf(d.glyph)}"`)).join('')}</div>
      <div class="tones" role="group" aria-label="${L4('สี', 'Colour')}">${Object.entries(DOTS.COLORS).map(([k, v]) => btn('color:' + k, '', `<i style="--c:${k}"></i>`, '', v).replace('<button', `<button aria-pressed="${k === DOTS.toneOf(d.color)}"`)).join('')}</div>
      <small>${L4('ใบหน้าบอกเองว่ากำลังทำงาน รอคุณตอบ หรือพักอยู่', 'The face shows when it is working, waiting for you or resting.')}</small></div></div>
      <input type="hidden" name="glyph" value="${esc(DOTS.faceOf(d.glyph))}"><input type="hidden" name="color" value="${esc(DOTS.toneOf(d.color))}">
      <input type="hidden" name="role" value="${esc(d.role || 'custom')}">
      <label>Goal<input required name="goal" maxlength="300" value="${esc(d.goal)}"></label>
      ${brief && !editing ? `<label>${brief[0]}<textarea name="custom" rows="6" maxlength="8000" placeholder="${brief[1]}"></textarea></label><small>${L4('ใส่ทีหลังหรือแก้ได้ใน Studio', 'You can fill this in or change it later in Studio.')}</small>` : ''}
      ${d.role === 'lead' || w ? '' : `<label>Watches<select name="watchsel" ${d.kind === 'watch' ? 'disabled' : ''}>${opts({ url: 'Website URL', ...Object.fromEntries(D.sites.map(s => [s.url, 'Kyber Site · ' + s.title])), github: 'GitHub repo', apps: 'Connected apps' + (D.connectors.length ? ' (' + D.connectors.join(', ').slice(0, 60) + ')' : '') }, watchSel)}</select></label>
      <div id="url" ${watchSel === 'url' ? '' : 'hidden'}><label>Website URL<input name="url" type="url" placeholder="https://" value="${esc(site ? d.watch : '')}" ${watchSel === 'url' ? 'required' : 'disabled'}></label></div>
      <div id="gh" ${watchSel === 'github' ? '' : 'hidden'}><label>Repo<input name="gh" placeholder="owner/name" value="${esc(d.kind === 'github' || d.release ? d.watch : '')}" ${watchSel === 'github' ? 'required' : 'disabled'}></label><small>${D.github ? L4('เช็กด้วย GitHub ที่เชื่อมไว้ในโหมด Code ไม่เรียกโมเดล', 'Checked with the GitHub connection from Code. No model calls.') : L4('เชื่อม GitHub ในโหมด Code ก่อน', 'Connect GitHub in Code first.') + ' <a class="accent" href="/code">Open Code</a>'}</small></div>
      <div id="focus" ${watchSel === 'apps' ? '' : 'hidden'}><label>Focus<input name="focus" maxlength="300" placeholder="${L4('เช่น repo owner/name หรือชื่อกล่องจดหมาย', 'For example a repo owner/name or an inbox label')}" value="${esc(site ? '' : d.watch || '')}"></label><small>${L4('กรอกช่องนี้และเชื่อมแอปไว้ = ตรวจเองตามรอบ · เว้นว่าง = ทำงานเฉพาะตอนสั่ง (ปรับได้ใน Studio)', 'With a focus and a connected app, it checks on its own. Leave this empty and it works only when you ask. You can change this in Studio.')}</small></div>`}
      ${w ? '' : `<h2>Rules</h2><div class="pair"><div><b>Does alone</b>${D.rules.slice(0, 8).map(r => `<label><input type="checkbox" name="alone" value="${esc(r)}" ${(d.alone || []).includes(r) ? 'checked' : ''}> ${esc(r)}</label>`).join('')}</div><div><b>Asks first</b>${D.rules.slice(8).map(r => `<label><input type="checkbox" checked disabled> ${esc(r)}</label>`).join('')}<div class="row small">${icon('lock')} Anything irreversible</div></div></div>`}
      <div id="brain">${brainBox()}</div>
      <div class="pair"><label>Daily cap (฿)<input required name="budget" type="number" min="1" max="100000" step="1" value="${d.budget}"></label>${w ? '' : `<label>Check frequency<select name="every">${opts(EVERY, d.every)}</select></label><label>Morning brief<select name="hour">${opts(Object.fromEntries([...Array(24)].map((_, h) => [h, String(h).padStart(2, '0') + ':00'])), d.hour)}</select></label>`}</div>
      <p class="small" id="dxe" role="alert"></p><button class="primary">${editing ? 'Save changes' : 'Create Dex'}</button></form>`;
  }

  // ---------- Studio: ปรับแต่ง Dex ทุกส่วน (คำสั่ง, โมเดล, effort, sub-agent, เครื่องมือ, API, กฎ, ความจำ, webhook, เวอร์ชัน, ทดสอบ) ----------
  const EFFORTS = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'on'];
  const DEX_LEVELS = { openai: 'low,medium,high,xhigh', anthropic: 'low,medium,high,max', deepseek: 'low,medium,high,max', kimi: 'on', qwen: 'on', gemini: 'minimal,low,medium,high', auto: 'low,medium,high,max' }; // ตรงกับ dexSettings ฝั่งเซิร์ฟเวอร์
  const levelsOf = id => { const m = (me.models || []).find(x => String(x.id) === String(id)); const l = id === 'auto' ? DEX_LEVELS.auto : (m?.effort_levels || '').trim() || DEX_LEVELS[m?.effort] || ''; return EFFORTS.filter(e => l.split(',').map(x => x.trim()).includes(e)); };
  const effortOpts = (id, v) => ({ '': 'Default', ...Object.fromEntries(levelsOf(id).map(e => [e, e === 'on' ? 'Thinking on' : e === 'xhigh' ? 'Extra high' : e[0].toUpperCase() + e.slice(1)])) });
  const SECS = [['behavior', 'Behavior'], ['tools', 'Tools and APIs'], ['memory', 'Rules and memory'], ['triggers', 'Webhooks'], ['versions', 'Versions'], ['test', 'Test']];
  const TOOL_SETS = [ // เครื่องมือในตัวเป็นหมวด · อันเดียวกับ TOOL_NAMES ใน src/dextools.js
    [L4('เว็บ', 'Web'), { web_search: [L4('ค้นเว็บ', 'Web search'), L4('ค้นเว็บเมื่องานต้องใช้ข้อมูล', 'Searches the web when a task needs facts')], web_fetch: [L4('อ่านหน้าเว็บ', 'Read web pages'), L4('เปิดหน้าเว็บสาธารณะจากลิงก์', 'Opens a public page by its link')],
      see_page: [L4('ดูหน้าเว็บจริง', 'See web pages'), L4('ดูภาพหน้าเว็บบนคอมและมือถือ และตรวจหน้าที่ตัวเองทำก่อนส่ง', 'Looks at a page on PC and phone, and checks its own page before handing it in')], use_page: [L4('ลองใช้หน้าเว็บ', 'Try out web pages'), L4('กดปุ่มและกรอกฟอร์มจริงในเบราว์เซอร์ ไม่จ่ายเงินและไม่ลบอะไร', 'Clicks and fills in forms in a real browser. Never pays or deletes')] }],
    [L4('เขียนโค้ด', 'Coding'), { find_fix: [L4('หาวิธีแก้ error', 'Look up errors'), L4('หาคนที่เจอ error เดียวกันและวิธีแก้', 'Finds others who had the same error, and the fix')], version_docs: [L4('อ่านคู่มือตามเวอร์ชัน', 'Docs for your version'), L4('อ่านคู่มือของไลบรารีเวอร์ชันที่ใช้จริง', 'Reads the docs of the exact version in use')],
      check_package: [L4('เช็กแพ็กเกจ', 'Check packages'), L4('ดูว่ามีจริง ยังดูแลอยู่ และไม่มีช่องโหว่', 'Checks that packages exist, are kept up and are safe')], check_security: [L4('ตรวจความปลอดภัย', 'Security check'), L4('หาคีย์ที่หลุดและจุดเสี่ยงในโค้ดที่เขียน', 'Looks for leaked keys and weak spots in its code')] }],
    [L4('รูปภาพ', 'Pictures'), { generate_image: [L4('สร้างรูป', 'Make images'), L4('สร้างรูปด้วยโมเดลรูปของคุณ', 'Creates images with your image model')], match_picture: [L4('เทียบกับรูปต้นแบบ', 'Match a picture'), L4('เทียบหน้าเว็บที่ทำกับรูปที่คุณแนบ', 'Compares its page with the picture you attach')] }],
    [L4('ตัวช่วยที่มีค่าใช้จ่าย', 'Extra help, costs more'), { ask_advisor: [L4('ถามโมเดลที่เก่งกว่า', 'Ask a stronger model'), L4('ถามเฉพาะจุดยาก ไม่เกิน 3 ครั้งต่องาน คิดเงินเท่ากับใช้โมเดลนั้นเอง ใช้กับ Dex ที่ใช้โมเดล Uncen ไม่ได้', 'Asks about hard points, up to 3 times a job. Each question is charged like using that model. Not for a Dex on an Uncen model')], second_check: [L4('ให้โมเดลอีกตัวตรวจก่อนส่งงาน', 'Another model checks the work first'), L4('โมเดลอีกตัวอ่านงานเทียบกับคำสั่ง พบจุดผิดแล้ว Dex แก้ก่อนส่ง ตรวจไม่เกิน 2 รอบ คิดเงินเท่ากับใช้โมเดลนั้นเอง ใช้กับ Dex ที่ใช้โมเดล Uncen ไม่ได้', 'Another model reads the work next to your request, and the Dex fixes what it finds before you get it. Up to 2 checks, each charged like using that model. Not for a Dex on an Uncen model')] }],
  ], TOOLS = Object.assign({}, ...TOOL_SETS.map(x => x[1])), toolName = k => TOOLS[k]?.[0] || AUTO_TOOLS[k] || k;
  const AUTO_TOOLS = { compare_docs: L4('เทียบเอกสารสองฉบับ', 'Compare two documents'), thai_money: L4('คำนวณภาษีและเงินกู้', 'Tax and loan figures'), thai_law: L4('เปิดตัวบทกฎหมายไทย', 'Look up Thai law'), make_schedule: L4('จัดตารางเวรและตารางสอน', 'Make a rota or timetable'), best_plan: L4('คำนวณแผนที่คุ้มที่สุด', 'Compute the best plan'), check_refs: L4('ตรวจบรรณานุกรม', 'Check a reference list'), save_memory: L4('จำเรื่องของคุณ', 'Remember facts about you'), search_chats: L4('ค้นแชตเก่า', 'Search earlier chats'), try_page: L4('ลองกดหน้าที่ตัวเองทำ', 'Try out its own page'), run_steps: L4('ค้นหลายอย่างในครั้งเดียว', 'Many look-ups at once'), start_helper: L4('เรียกผู้ช่วย', 'Start a helper'), code_map: L4('ดูแผนที่โค้ด', 'Map the code'), try_api: L4('ลองเรียก API ที่เขียน', 'Call the API it wrote'), try_sql: L4('ลอง SQL บนฐานข้อมูลจำลอง', 'Try SQL on a test database'), try_migration: L4('ซ้อมเปลี่ยนฐานข้อมูล', 'Rehearse a database change'), api_docs: L4('เขียนคู่มือ API จากของจริง', 'Write the API manual'), page_speed: L4('วัดความเร็วหน้าเว็บ', 'Measure page speed'), site_errors: L4('ดูปัญหาที่คนใช้เว็บเจอ', 'See what broke for visitors'), site_style: L4('ดึงสไตล์จากเว็บที่ชอบ', 'Take the style of a site'), check_scene: L4('ตรวจฉาก 3 มิติ', 'Check a 3D scene'), find_model: L4('หาโมเดล 3 มิติฟรี', 'Find free 3D models'), print_file: L4('ทำไฟล์พิมพ์ 3 มิติ', 'Make a file for 3D printing') }; // มาเองตามงานและสวิตช์อื่น ไม่มีติ๊กของตัวเอง (AUTO_KIT และ MEM_KIT ใน src/dextools.js) แต่ตั้งกฎห้ามได้
  const toolTicks = (c, list) => list.map(([k, [t, h]]) => chk('tool', k, c.tools.includes(k) || (k === 'web_search' && c.tools.includes('search')), t, h)).join('');
  const EVENT_NAME = { 'task.done': 'Task finished', 'task.failed': 'Task failed', 'job.planned': 'Job planned', 'job.done': 'Job finished', 'job.stopped': 'Job stopped', 'card.created': 'Card created', 'card.decided': 'Card decided', 'watch.changed': 'Watched page changed' };
  const FIELD_MSG = { custom: 'Custom instructions can be up to 8,000 characters.', personality: 'Personality can be up to 500 characters.', tone: 'Tone can be up to 80 characters.', language: 'Use a language code such as en or th, or auto.', effort: 'This model does not support that effort level. Pick another level or Default.', temperature: 'Temperature must be between 0 and 1.', subagents: 'Sub-agents must be between 0 and 4.', subEffort: 'This model does not support that helper effort. Pick another level or Same as Dex.', baseRev: 'A newer version was saved somewhere else. Studio reloaded it; make your change again.', model: 'That model is not available on your plan.', api: 'One of the chosen APIs no longer exists.', connectors: 'A connection is no longer available. Reconnect it or turn it off here.', rules: 'Each rule needs a tool name.', skills: 'One of the chosen skills is no longer available.', budget: "This Dex has used today's cap.", studio: 'Too many Studio requests. Wait a minute and try again.', prompt: 'The prompt is too long. Shorten the custom instructions.', blocked: 'The instructions contain text Kyber does not allow.', text: 'Notes are 1 to 240 characters.', memory: 'A Dex keeps up to 20 notes. Delete one first.', spec: 'Kyber could not read that spec. It must be OpenAPI 3.0 or 3.1 as JSON, up to 512 KB.', hash: 'The spec changed after the preview. Preview it again.', card: 'That is not a Dex card exported from Kyber.', name: 'Give it a name.', goal: 'Give it a goal.' };
  const studioErr = x => FIELD_MSG[x?.data?.field || x?.message] || x?.message || 'Something went wrong.';
  // การ์ดเดียวกันใน Studio กับเธรด · ไม่เก็บค่าช่องรหัสใน state หรือ FormData
  function connectionCard(a) {
    if (!a) return '<small>Connection removed</small>';
    const active = a.status === 'active', key = a.auth !== 'none', saved = a.has_credential;
    const rows = a.operations.map(o => `<div class="row"><b class="pill">${esc(o.method)}</b><div class="grow"><code>${esc(o.path)}</code><small>${esc(o.summary)}</small></div><span class="pill ${o.risk === 'read' ? 'good' : ''}">${o.risk === 'read' ? 'reads' : 'changes data'}</span></div>`).join('');
    return `<div class="card connection" data-spec="${a.id}" data-auth="${esc(a.auth)}" data-header="${esc(a.header || '')}">
      <div><b>${esc(a.name)}</b> · ${name(a.dex_id)}</div>
      <code>${esc(a.origin)}</code><small>Authentication · ${a.auth === 'header' ? 'API key in ' + esc(a.header) : key ? 'Bearer token' : 'None'}</small>
      ${active ? `<strong class="good">Connected · ${a.operations.length} actions${saved ? ' · key saved' : ''}</strong>` : ''}
      <details ${active ? '' : 'open'}><summary>${a.operations.length} actions</summary>${rows}</details>
      ${a.warnings.map(w => `<small>${esc(w)}</small>`).join('')}
      ${saved ? `<small>Saved${a.credential_hint ? ' · ends with …' + esc(a.credential_hint) : ''}</small>` : !active && key ? '<label>Check the server above before entering your API key<input type="password" autocomplete="off" maxlength="4000" required></label>' : ''}
      <div class="actions">${active ? a.can_test ? btn('ctest:' + a.id, '', 'Test') : '' : btn('cactivate:' + a.id, 'plug', 'Connect', 'primary') + btn('cdiscard:' + a.id, '', 'Discard')}<small role="status"></small></div></div>`;
  }
  function reviewConnection(a) {
    sheet('Review connection', connectionCard(a));
    const input = $w('dialog .connection input');
    if (input) dlg().addEventListener('close', () => { input.value = ''; }, { once: true });
  }
  async function requestConnection(f, values) {
    const b = f.querySelector('button');
    b.disabled = true; b.textContent = 'Drafting…';
    try {
      const r = await api('/dex/connect', { method: 'POST', body: { dex_id: +f.dataset.dex, docs: values.docs, about: values.about } });
      if (f.isConnected && dlg().open) reviewConnection(r.api);
      if (pageV === 'studio' && S.id === r.api.dex_id) await studioSec('tools');
    } catch (x) { tell(x.message, 'bad'); }
    finally { b.disabled = false; b.textContent = 'Draft connection'; }
  }
  async function connectionAction(b, action, id) {
    const card = b.closest('.connection'), input = card.querySelector('input'), status = card.querySelector('[role=status]'), base = '/dex/apis/' + id;
    if (action === 'activate' && input && !input.reportValidity()) return;
    card.querySelectorAll('button').forEach(el => { el.disabled = true; });
    try {
      if (input && action === 'activate') {
        const pending = api(base + '/credential', { method: 'PUT', body: { auth: { type: card.dataset.auth, header: card.dataset.header, value: input.value } } });
        input.value = ''; input.disabled = true;
        const saved = await pending;
        if (card.isConnected) card.querySelector('label').textContent = 'Saved' + (saved.api.credential_hint ? ' · ends with …' + saved.api.credential_hint : '');
      }
      if (input) input.value = '';
      const r = await api(base + '/' + action, { method: 'POST' });
      if (action === 'test') { status.textContent = 'HTTP ' + r.http + (r.preview ? ' · ' + r.preview : ''); return; }
      if (card.isConnected && card.closest('dialog')) {
        if (r.api) reviewConnection(r.api); else dlg().close();
      }
      if (pageV === 'studio') await studioLoad(S.id, 'tools'); else await load();
    } catch (x) { status.textContent = x.data?.error || 'Connection request failed.'; }
    finally { if (input) input.disabled = false; card.querySelectorAll('button').forEach(el => { el.disabled = false; }); }
  }

  let S = null;
  async function studioLoad(id, sec = 'behavior') {
    try { const r = await api('/dex/' + id + '/studio'); S = { id, rev: r.rev, c: { ...r.config, connectors: r.autoConnectors ?? r.config.connectors }, sec: '', once: null, test: null, preview: null }; }
    catch (x) { tell(studioErr(x), 'bad'); return show({ cur: id }); }
    return studioSec(sec);
  }
  async function studioSec(sec) {
    const id = S.id, my = S, moved = pageV === 'studio' && S.sec && S.sec !== sec; S.sec = sec;
    if (moved && ['tools', 'memory', 'triggers', 'versions'].includes(sec)) { S.loading = true; render(); } // แตะหมวดแล้วเห็นหมวดใหม่ทันที
    try {
      if (sec === 'tools') [S.apis, S.lib, S.keys] = await Promise.all([api('/dex/apis').then(r => r.apis), api('/dex/library').catch(() => null), api('/dex/vault').then(r => r.keys)]);
      if (sec === 'memory') [S.notes, S.decisions] = await Promise.all([api(`/dex/${id}/memory`).then(r => r.items), api(`/dex/${id}/decisions`).then(r => r.items).catch(() => [])]);
      if (sec === 'triggers') [S.hook, S.subs, S.dels] = await Promise.all([api(`/dex/${id}/hook`), api(`/dex/${id}/subscriptions`), api(`/dex/${id}/deliveries`).then(r => r.deliveries).catch(() => [])]);
      if (sec === 'versions') S.versions = (await api(`/dex/${id}/versions`)).items;
    } catch (x) { tell(studioErr(x), 'bad'); }
    if (S !== my || S.sec !== sec || (moved && pageV !== 'studio')) return; // ไปหมวดหรือหน้าอื่นแล้ว
    S.loading = false; pageV = 'studio'; render();
  }
  async function studioSave(patch, ok = 'Saved') {
    try { const r = await api('/dex/' + S.id + '/studio', { method: 'PUT', body: { baseRev: S.rev, config: patch } }); S.rev = r.rev ?? S.rev + 1; tell(ok); }
    catch (x) { if (x.data?.need_agree) { askTerms(x.data.need_agree, () => studioSave(patch, ok)); return false; } tell(studioErr(x), 'bad'); if (x.status === 409 && x.data?.field === 'baseRev') { const r = await api('/dex/' + S.id + '/studio').catch(() => null); if (r) { S.rev = r.rev; S.c = r.config; render(true); } } return false; }
    const r = await api('/dex/' + S.id + '/studio').catch(() => null); if (r) { S.rev = r.rev; S.c = r.config; }
    D = await api('/dex').catch(() => D); render(true); return true;
  }
  const sel = (name, o, v, extra = '') => `<select name="${name}" ${extra}>${Object.entries(o).map(([k, x]) => `<option value="${esc(k)}" ${String(k) === String(v ?? '') ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  const chk = (name, value, on, label, hint = '', dis = false) => `<label class="tick"><input type="checkbox" name="${name}" value="${esc(value)}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}><span>${label}${hint ? `<small>${hint}</small>` : ''}</span></label>`;
  const empty = t => `<p class="small">${t}</p>`;
  function studio() {
    if (!S) return empty('Loading Studio…');
    const d = dexOf(S.id) || { name: 'Dex' }, c = S.c;
    const tabs = `<div class="seg" role="tablist" aria-label="Studio sections">${SECS.filter(([k]) => k !== 'memory' || !isWriter(d)).map(([k, t]) => `<button type="button" role="tab" data-act="ssec:${k}" aria-selected="${S.sec === k}" class="${S.sec === k ? 'chosen' : ''}">${t}</button>`).join('')}</div>`;
    const once = S.once ? `<div class="card once" role="status"><div class="row"><b class="grow">${esc(S.once.title)}</b>${btn('sonce', 'x', '', '', 'Hide')}</div><p class="small">Copy these now. Kyber shows them only once.</p>${S.once.rows.map(([k, v], n) => `<label>${k}<div class="row"><input readonly value="${esc(v)}">${btn('scopy:' + n, 'copy', '', 'pill', 'Copy ' + k)}</div></label>`).join('')}</div>` : '';
    const body = S.loading ? skel : { behavior: sBehavior, tools: sTools, memory: sMemory, triggers: sTriggers, versions: sVersions, test: sTest }[S.sec || 'behavior'](c, d);
    return btn('pick:' + S.id, 'back', 'Back to ' + esc(d.name), 'small') + `<div class="row"><span class="mark">${bot(d.glyph, d.color, d.id ? moodOf(d) : 'idle')}</span><div class="grow"><h1>Studio</h1><small>${esc(d.name)} · version ${S.rev}</small></div>${btn('sexport', 'file', 'Export', 'pill')}</div>${tabs}${once}${body}`;
  }
  function sWriter(c, d) { // งานเขียนใช้แค่นี้: บรีฟ โมเดล และงบ (ความจำของเรื่องแก้ในแชต)
    const [label, ph] = briefOf(d.role);
    return `<form id="sbeh" class="studio">
      <label>${label}<textarea name="custom" maxlength="8000" rows="12" placeholder="${ph}">${esc(c.custom)}</textarea></label><small id="ccount">${(c.custom || '').length} / 8,000</small>
      <h2>Model</h2><div class="pair"><label>Model${sel('model', { auto: 'Auto', ...Object.fromEntries(models.map(m => [m.id, m.name])) }, c.model)}</label><label>Effort${sel('effort', effortOpts(c.model), c.effort, levelsOf(c.model).length ? '' : 'disabled')}</label><label>Temperature<input name="temperature" type="number" min="0" max="1" step="0.05" value="${c.temperature ?? ''}" placeholder="Default"></label></div>
      <div class="pair"><label>Daily cap (฿)<input name="budget" type="number" min="1" max="100000" step="1" value="${c.budget}" required></label></div>
      ${d.role === 'writer' ? `<h2>Schedule</h2>${chk('scheduled', '1', c.scheduled, L4('เขียนตอนถัดไปเอง', 'Write the next chapter on its own'), L4('วันละตอน นับในเพดานรายวัน ตั้งเวลาเองได้ในแท็บ Schedule', 'One chapter a day, within the daily cap. Pick an exact time under Schedule instead if you like.'))}` : ''}
      <div class="actions sticky"><button class="primary">Save changes</button></div></form>`;
  }
  function sBehavior(c, d) {
    if (isWriter(d)) return sWriter(c, d);
    const v = dexOf(S.id); brainV = { model: c.model, acct: c.acct ? { ...v?.acct, ...c.acct } : null, effort: c.effort, temperature: c.temperature, can: canAcct(v), tools: true, pc: v?.computer?.place === 'desktop', note: L4('แต่ละโมเดลแสดงเฉพาะระดับที่รองรับ · effort สูงขึ้น = คิดนานและแพงขึ้น', 'Effort sets how long the model thinks before it answers. Higher effort costs more. Each model lists only the levels it supports.') }; if (brainV.can && !axAt) loadAccts();
    return `<form id="sbeh" class="studio">
      <label>Custom instructions<textarea name="custom" maxlength="8000" rows="9" placeholder="${L4('สิ่งที่ Dex ตัวนี้ต้องรู้หรือทำเสมอ', 'What this Dex should always know or do. Kyber adds its own safety rules after yours.')}">${esc(c.custom)}</textarea></label><small id="ccount">${(c.custom || '').length} / 8,000</small>
      <label>Personality<input name="personality" maxlength="500" value="${esc(c.personality)}" placeholder="For example: a careful editor who explains each change"></label>
      <div class="pair"><label>Tone<input name="tone" maxlength="80" value="${esc(c.tone)}" placeholder="Plain and friendly"></label><label>Language<input name="language" maxlength="64" value="${esc(c.language)}" placeholder="auto"></label><label>Reply format${sel('format', { text: 'Plain text', markdown: 'Markdown', json: 'JSON' }, c.format)}</label></div>
      <h2>Model</h2><div id="brain">${brainBox()}</div>
      <h2>Sub-agents</h2><div class="pair"><label>Helpers per run${sel('subagents', { 0: 'Off', 1: '1', 2: '2', 3: '3', 4: '4' }, c.subagents)}</label><label>Helper effort${sel('subEffort', { ...effortOpts(c.model), '': 'Same as Dex' }, c.subEffort || '', levelsOf(c.model).length ? '' : 'disabled')}</label><label>Daily cap (฿)<input name="budget" type="number" min="1" max="100000" step="1" value="${c.budget}" required></label></div>
      <small>${L4('ผู้ช่วยชั่วคราวใช้โมเดลและ effort เดียวกับ Dex ช่วยทำงานย่อยพร้อมกัน หรือหาข้อมูลให้ระหว่างที่ Dex ทำงานอยู่ แล้ว Dex รวมผล ค่าใช้นับในเพดานรายวันของ Dex', 'Short-lived helpers on this Dex\'s model and effort. The Dex splits a task, or asks a helper to look something up while it works, then merges their results. Their cost counts toward this Dex\'s daily cap.')}</small>
      ${(dexOf(S.id)?.role || c.role) === 'lead' ? '' : `<h2>Schedule</h2>${chk('scheduled', '1', c.scheduled, 'Check on its own', c.kind === 'apps' ? 'Runs without being asked, ' + (EVERY[c.every] || 'once a day').toLowerCase() + '. Each check calls the model and counts toward its daily cap.' : 'Checks its site or repo ' + (EVERY[c.every] || '').toLowerCase() + '. No model calls.')}`}
      <h2>Run reviews</h2>${chk('retro', '1', c.retro, 'Review each run automatically', 'After each task, the Dex suggests up to 3 new instructions. Uses a little of its budget.')}
      <h2>Memory</h2>${chk('memoryEnabled', '1', c.memoryEnabled, 'Remember notes between tasks', L4('โน้ตสั้น ๆ ได้ 20 เรื่อง อ่านและแก้ได้ในแท็บ Rules and memory · Dex รู้เรื่องที่ Kyber จำเกี่ยวกับคุณ จำเพิ่มได้ และค้นแชตเก่าของคุณได้เมื่องานพูดถึง', 'Up to 20 short notes you can read and edit under Rules and memory. The Dex also knows what Kyber remembers about you, can add to it, and can look up your earlier chats when a task mentions them.'))}
      <div class="actions sticky"><button class="primary">Save changes</button></div></form>`;
  }
  function sTools(c, d) {
    const lib = S.lib || { skills: [], connectors: [] }, apis = S.apis || [], w = isWriter(d);
    const skills = (lib.skills || []).filter(s => s.enabled !== false).slice(0, 40).map(s => chk('skill', s.id, c.skills.includes(s.id), esc(s.name), esc((s.description || '').slice(0, 90)))).join('');
    const apiRows = apis.filter(a => a.status !== 'draft').map(a => { const writes = a.operations.filter(o => o.risk !== 'read').length; return `<div class="row item">${chk('api', a.id, c.api.includes(a.id), esc(a.name), `${esc(a.origin)} · ${a.operations.length} operations${writes ? ` · ${writes} ask first` : ''}${a.auth !== 'none' ? ' · ' + (a.has_credential ? 'credential saved' : 'no credential') : ''}`)}<span class="grow"></span>${btn('apidel:' + a.id, 'trash', '', '', 'Remove ' + a.name)}</div>`; }).join('');
    const pv = S.apiPreview;
    if (w) return `<form id="stools" class="studio"><h2>Built-in tools</h2><fieldset class="toolSet">${toolTicks(c, [...Object.entries(TOOL_SETS[0][1]).slice(0, 2), ...(d.role === 'character' ? [] : [['ask_advisor', TOOLS.ask_advisor], ['second_check', TOOLS.second_check]])])}</fieldset><h2>Skills</h2>${skills || empty('No skills yet.')}<div class="actions sticky"><button class="primary">Save tools</button></div></form>`;
    return `<form id="stools" class="studio"><h2>Built-in tools</h2><p class="small">${L4('แต่ละงานได้เฉพาะเครื่องมือที่เข้ากับงานนั้น ตัวที่อ่านอย่างเดียวไม่ต้องขออนุญาต · ค้นหลายอย่างในครั้งเดียว และลองกดหน้าที่ตัวเองทำ มาให้เองเมื่องานต้องใช้', 'Each job gets only the tools that fit it. Tools that only read never ask first. Looking up many things in one go and trying out its own page come by themselves when a job needs them.')}</p>
      ${TOOL_SETS.map(([title, set]) => `<fieldset class="toolSet"><legend>${title}</legend>${toolTicks(c, Object.entries(set))}</fieldset>`).join('')}
      ${(own => own ? `<fieldset class="toolSet"><legend>${L4('เครื่องมือที่คุณสร้าง', 'Tools you made')}</legend>${own.tools.map(t => chk('own', t, !!c.connectors.find(x => x.id === own.id)?.tools.includes(t), esc(own.titles?.[t] || t))).join('')}</fieldset>` : '')((lib.connectors || []).find(s => s.own))}
      <h2>This Dex can use</h2><div id="dexAccess">${dexAccess(lib, c)}</div>
      <h2>Skills</h2>${skills || empty('No skills yet.')}
      <h2>Your APIs</h2><p class="small">${L4('อ่านข้อมูลได้ทันที คำขอที่แก้หรือส่งข้อมูลต้องให้คุณอนุมัติทุกครั้ง', 'Reads run right away. Calls that change or send data wait for your approval every time.')} Up to 5 per Dex.</p>${apiRows || empty('No APIs imported yet.')}
      <div class="actions sticky"><button class="primary">Save tools</button></div></form>
      <div class="actions">${btn('cdocs', 'plug', 'Connect from docs')}${apis.filter(a => a.status === 'draft' && a.dex_id === S.id).map(a => btn('creview:' + a.id, '', 'Review · ' + esc(a.name))).join('')}</div>
      <section class="card" id="studioConnections"></section>
      <section class="card" id="studioKeys"></section>
      <details class="card" ${pv ? 'open' : ''}><summary><b>Import an API</b> · OpenAPI 3.0 or 3.1 JSON</summary><form id="sapi" class="studio">
        <label>Spec (JSON)<textarea name="spec" rows="6" placeholder='{"openapi":"3.1.0", ...}' required>${esc(S.apiSpec || '')}</textarea></label><label>Server URL (if the spec has more than one)<input name="origin" type="url" placeholder="https://api.example.com" value="${esc(S.apiOrigin || '')}"></label>
        ${pv ? `<div class="diff"><b>${esc(pv.title || 'API')}</b> · ${esc(pv.origin)}<br>${pv.operations.map(o => `${esc(o.method)} ${esc(o.path)}${o.risk !== 'read' ? ' · asks first' : ''}`).slice(0, 40).join('<br>')}${pv.warnings?.length ? '<br><small>' + pv.warnings.map(esc).join('<br>') + '</small>' : ''}</div>
          <div class="pair"><label>Name<input name="name" maxlength="60" value="${esc(pv.title || '')}"></label><label>Sign-in${sel('auth', { none: 'None', bearer: 'Bearer token', header: 'API key header' }, 'none')}</label></div><div class="pair"><label>Header name<input name="header" placeholder="X-Api-Key"></label><label>Credential<input name="value" type="password" spellcheck="false" data-lpignore="true" maxlength="4000" autocomplete="off" placeholder="Stored encrypted, never shown again"></label></div>
          <div class="actions"><button class="primary" name="go" value="save">Save API</button>${btn('apiclear', '', 'Start over', 'small')}</div>` : '<div class="actions"><button class="pill" name="go" value="preview">Check spec</button></div>'}
      </form></details>`;
  }
  function sMemory(c) {
    const notes = S.notes || [], dec = S.decisions || [];
    const rules = (c.rules || []).map((r, n) => `<div class="row item"><span class="chip">${esc(r.effect === 'allow' ? 'Does alone' : r.effect === 'deny' ? 'Never' : 'Asks first')}</span><span class="grow">${esc(toolName(r.tool || r.operation))}${r.server ? ` <small>connection ${r.server}</small>` : ''}</span>${btn('rdel:' + n, 'trash', '', '', 'Remove rule')}</div>`).join('');
    return `<h2>Rules</h2><p class="small">${L4('กฎของ Dex ตัวนี้ใช้ร่วมกับกฎของทั้ง workspace · Never ชนะเสมอ เครื่องมือในตัวรอคำตอบกลางงานไม่ได้ ตั้งให้ถามก่อน = Dex ข้ามเครื่องมือนั้น', 'Rules for this Dex add to your workspace rules. "Never" always wins. Anything irreversible still asks first unless you allow it here. A built-in tool cannot wait for an answer in the middle of a job, so "Asks first" makes the Dex skip it.')}</p>${rules || empty('No rules for this Dex yet.')}
      <form id="srule" class="row studio-inline">${sel('effect', { ask: 'Asks first', allow: 'Does alone', deny: 'Never' }, 'ask')}<input name="tool" maxlength="120" required list="toolNames" placeholder="Tool name, for example send_email or *" aria-label="Tool name"><datalist id="toolNames">${[...Object.entries(TOOLS).map(([k, [t]]) => [k, t]), ...Object.entries(AUTO_TOOLS)].map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</datalist><button class="pill">Add rule</button></form>
      <h2>Memory</h2>${c.memoryEnabled ? '' : `<p class="small">Memory is off for this Dex. Turn it on under Behavior.</p>`}
      ${notes.map(n => `<div class="row item"><span class="grow">${esc(n.text)}<small>${esc(n.source || 'manual')}</small></span>${btn('ndel:' + n.id + ':' + n.rev, 'trash', '', '', 'Delete note')}</div>`).join('') || empty('No notes yet.')}
      ${notes.length < 20 ? `<form id="snote" class="row studio-inline"><input name="text" maxlength="240" required placeholder="Add a note this Dex should remember" aria-label="New note"><button class="pill">Add note</button></form>` : ''}
      <h2>Decision history</h2>${dec.length ? dec.slice(0, 40).map(x => `<div class="row item"><span class="chip">${esc(x.effect)}</span><span class="grow">${esc(toolName(x.operation))}${x.target && x.target !== '•••' ? ' · ' + esc(String(x.target).slice(0, 80)) : ''}<small>${when(x.at)} · ${esc(x.result || '')}${x.reason ? ' · ' + esc(x.reason) : ''}</small></span>${x.suggestion && c.memoryEnabled ? btn('nsugg:' + x.cardId, 'plus', 'Remember', 'small') : ''}</div>`).join('') : empty('Nothing decided yet.')}`;
  }
  function sTriggers() {
    const h = S.hook || { enabled: false, recent: [] }, subs = S.subs || { events: [], subscriptions: [] }, dels = S.dels || [];
    return `<h2>Inbound webhook</h2><p class="small">${L4('ให้ระบบอื่นส่งงานหรือข้อมูลเข้ามาที่ Dex นี้ ข้อมูลที่ได้รับถือเป็นข้อมูลเท่านั้น ไม่ใช่คำสั่ง', 'Let another service send work to this Dex. What it sends is treated as data, never as instructions. Up to 10 deliveries a minute, 64 KB each.')}</p>
      <form id="shook" class="studio">${chk('enabled', '1', h.enabled, 'Accept webhooks')}
        <div class="pair"><label>Verify with${sel('verify', { signed: 'Kyber signature', github: 'GitHub signature', none: 'Nothing (URL only)' }, h.verify || 'signed')}</label><label>When one arrives${sel('mode', { card: 'Show a card', task: 'Start a task' }, h.mode || 'card')}</label></div>
        <label>Instruction for each delivery (task mode)<textarea name="instruction" maxlength="2000" rows="3" placeholder="For example: Triage this GitHub issue and draft a reply">${esc(h.instruction || '')}</textarea></label>
        <div class="actions"><button class="primary">Save webhook</button>${h.enabled ? btn('hrot', '', 'New URL and secret', 'pill') + btn('hdel', 'trash', 'Remove', 'small') : ''}</div></form>
      ${(h.recent || []).length ? '<h3>Recent deliveries</h3>' + h.recent.map(r => `<div class="row item"><span class="chip">${esc(r.status)}</span><span class="grow small">${when(r.at)}${r.reason ? ' · ' + esc(r.reason) : ''}${r.expired ? ' · payload deleted after 7 days' : ''}</span></div>`).join('') : ''}
      <h2>Send events</h2><p class="small">${L4('ส่งเหตุการณ์ที่ลงชื่อไว้ไปยัง endpoint ของคุณ', 'Kyber sends signed events to your HTTPS endpoint and retries after 1, 4 and 12 hours.')} <a class="accent" href="/developers?tab=docs">How to verify</a></p>
      ${subs.subscriptions.map(s => `<div class="row item"><span class="grow">${esc(s.url)}<small>${s.events.map(e => esc(EVENT_NAME[e] || e)).join(', ')}</small></span>${btn('srot:' + s.id, '', 'New secret', 'small')}${btn('sdel:' + s.id, 'trash', '', '', 'Delete subscription')}</div>`).join('') || empty('No subscriptions yet.')}
      ${subs.subscriptions.length < 5 ? `<form id="ssub" class="studio"><label>Endpoint<input name="url" type="url" required placeholder="https://example.com/kyber-events"></label><div class="ticks">${subs.events.map(e => chk('ev', e, ['task.done', 'card.created'].includes(e), esc(EVENT_NAME[e] || e))).join('')}</div><button class="pill">Add subscription</button></form>` : ''}
      ${dels.length ? '<h3>Delivery log</h3>' + dels.slice(0, 20).map(x => `<div class="row item"><span class="chip">${esc(x.status)}</span><span class="grow small">${esc(EVENT_NAME[x.type] || x.type)} · ${when(x.at)}${x.http ? ' · HTTP ' + x.http : ''}${x.attempt ? ' · try ' + x.attempt : ''}</span>${x.status === 'failed' ? btn('dretry:' + x.id, '', 'Retry', 'small') : ''}</div>`).join('') : ''}`;
  }
  function sVersions() {
    const v = S.versions || [];
    return `<p class="small">${L4('ทุกครั้งที่บันทึกจะเก็บเวอร์ชันไว้ ย้อนกลับได้', 'Every save keeps a version. Restoring one saves it again as the newest version.')}</p>` + (v.map(x => `<div class="row item"><span class="chip">v${x.rev}</span><span class="grow">${esc(x.reason || 'edit')}<small>${when(x.at)} · ${esc(x.actor || 'you')}</small></span>${x.rev === S.rev ? '<small>Current</small>' : btn('vback:' + x.rev, '', 'Restore', 'small')}</div>`).join('') || empty('No versions yet.'));
  }
  function sTest() {
    const t = S.test, p = S.preview;
    return `<form id="stest" class="studio"><label>Sample message<textarea name="sample" rows="4" maxlength="4000" placeholder="Write what you would ask this Dex">${esc(S.sample || '')}</textarea></label>
      <div class="actions">${btn('tprev', 'file', 'Show the prompt', 'pill')}<button class="primary">Run a test</button></div><small>${L4('ทดสอบเรียกโมเดลจริง (คิดเงิน) เครื่องมือที่อ่านอย่างเดียวทำงานจริง ที่เหลือเป็นแบบจำลอง ไม่มีอะไรถูกแก้หรือส่งออกไป', 'A test calls the real model, which is billed. Tools that only read run for real, the others are simulated: nothing is changed or sent.')}</small></form>
      ${p ? `<h2>Prompt</h2><pre class="code">${esc(p.systemAppend || '')}${p.userText ? '\n\n— message —\n' + esc(p.userText) : ''}</pre>${(p.warnings || []).length ? `<p class="small">${p.warnings.map(esc).join(' · ')}</p>` : ''}` : ''}
      ${t ? `<h2>Result</h2><div class="card"><p>${text(typeof t.output === 'string' ? t.output : JSON.stringify(t.output, null, 2))}</p><small>${t.cost ? money(t.cost) + ' · ' : ''}${(t.tools || []).map(x => esc(toolName(x.name)) + (x.decision === 'simulated' ? L4(' (จำลอง)', ' (simulated)') : x.decision === 'did not work' ? L4(' (ไม่สำเร็จ)', ' (did not work)') : '')).join(', ')}${(t.warnings || []).length ? ' · ' + t.warnings.map(esc).join(' · ') : ''}</small></div>` : ''}`;
  }
  async function exportDex(id) {
    try { const card = await api('/dex/' + id + '/export'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(card, null, 2)], { type: 'application/json' })); a.download = (dexOf(id)?.name || 'dex').replace(/[^\w-]+/g, '-').toLowerCase() + '.dex.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    catch (x) { tell(studioErr(x), 'bad'); }
  }
  async function templateSheet() {
    let items = []; try { items = (await api('/dex/templates')).items; } catch (x) { return tell(studioErr(x), 'bad'); }
    S = S || {}; S.tpls = items;
    sheet('Start from a template', `<div class="menu">${items.map((t, n) => btn('tpick:' + n, '', `<span class="mark">${bot(t.glyph, t.color)}</span><span class="grow">${esc(t.title)}<small>${esc(t.description)}</small></span>`, 'wide')).join('')}</div><hr><p class="small">Or bring a Dex someone exported.</p>${btn('importcard', 'file', 'Import a Dex card', 'pill')}`);
  }
  async function templateForm(n) {
    const t = S.tpls[n]; let conns = [];
    if (t.fields.some(f => f.type === 'connector')) conns = (await api('/dex/library').catch(() => ({ connectors: [] }))).connectors || [];
    sheet(esc(t.title), `<p>${esc(t.description)}</p><form id="tplf" data-n="${n}">${t.fields.map(f => `<label>${esc(f.label)}${f.type === 'connector' ? sel('v_' + f.key, Object.fromEntries(conns.map(c => [c.id, c.name || 'Connection ' + c.id])), '', 'required') : f.type === 'boolean' ? `<input type="checkbox" name="v_${esc(f.key)}" value="1">` : f.options?.length ? sel('v_' + f.key, Object.fromEntries(f.options.map(o => [o, o])), '') : `<input name="v_${esc(f.key)}" type="${f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'}" ${f.required ? 'required' : ''} maxlength="300">`}</label>`).join('')}<p class="small" id="tple" role="alert"></p><button class="primary">Create Dex</button></form>`);
  }

  // ---------- Schedule · แสดงวันและเวลาไทยให้ตรงกับ cron แม้เครื่องอยู่ต่างประเทศ ----------
  let schedules = [], schedError = '';
  const schedDays = 'sun mon tue wed thu fri sat'.split(' '), dayName = x => x[0].toUpperCase() + x.slice(1);
  const schedTime = (h, m) => [h, m].map(x => String(x).padStart(2, '0')).join(':');
  function schedWhen(at) {
    const bkk = 7 * 3600e3, d = new Date(at + bkk), gap = Math.floor(+d / 864e5) - Math.floor((Date.now() + bkk) / 864e5);
    const day = gap === 0 ? 'Today' : gap === 1 ? 'Tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    return day + ' ' + schedTime(d.getUTCHours(), d.getUTCMinutes());
  }
  async function loadSchedules() {
    const view = tab, id = cur;
    schedError = '';
    try {
      const r = await api('/dex/schedules' + (view === 'Chat' ? '?upcoming=1' : id >= 0 ? '?dex=' + id : ''));
      if (view === tab && id === cur) schedules = Array.isArray(r?.schedules) ? r.schedules : [];
    } catch (x) { if (view === tab && id === cur) { schedules = []; schedError = x.message; } }
  }
  function upcoming() {
    const rows = (schedules || []).filter(s => s.active && dexOf(s.dex_id)?.active).slice(0, 5);
    return rows.length ? '<div class="card sched"><div class="row">' + icon('clock') + '<b class="grow">Upcoming</b><small>Bangkok time</small></div>' + rows.map(s => btn('schedgo:' + s.dex_id, '', mark(s.dex_id) + '<span class="grow">' + name(s.dex_id) + ' · ' + esc(s.title) + '</span><small>' + schedWhen(s.next_run) + '</small>', 'wide')).join('') + '</div>' : '';
  }
  function schedDot(r) {
    const st = r.task_status || r.status, label = schedWhen(r.at) + ' · ' + st + (r.note ? ' · ' + r.note : '');
    const dot = '<i class="sdot ' + esc(st) + '"></i>';
    return r.task_id ? btn('watch:' + r.task_id, '', dot, '', label) : '<span title="' + esc(label) + '" aria-label="' + esc(label) + '">' + dot + '</span>';
  }
  function schedulePage() {
    const rows = (schedules || []).filter(s => s.id && matches(s.dex_id));
    const hn = UI1 && cur < 0 ? 'h1' : 'h2', top = `<div class="row"><${hn} class="grow">Schedule</${hn}>` + btn('schednew', 'plus', 'New schedule', 'primary') + '</div><p class="small">Bangkok time (UTC+7) · Up to 10 schedules across your Dexes</p>';
    if (loading) return top + skel;
    if (schedError) return top + '<p role="alert">' + esc(schedError) + '</p>';
    return top + (UI1 ? weekField(rows) : cur < 0 ? upcoming() : '') + (rows.map(s => {
      const days = s.days === 'daily' ? 'Every day' : s.days === 'weekdays' ? 'Every weekday' : 'Every ' + s.days.split(',').map(dayName).join(', ');
      const status = s.active ? 'Active' : 'Paused' + (s.paused_reason ? ': ' + esc(s.paused_reason) : '');
      return `<div class="card sched"><div class="actions"><h3 class="grow">${cur < 0 ? name(s.dex_id) + ' · ' : ''}${esc(s.title)}</h3><span class="chip ${s.active ? 'good' : ''}">${status}</span></div>
        <p>${days} at ${schedTime(s.hour, s.minute)}${s.active ? ' · <span class="accent">Next ' + schedWhen(s.next_run) + '</span>' : ''}</p>
        ${!dexOf(s.dex_id)?.active ? '<p class="small">Resume this Dex to run tasks.</p>' : ''}
        ${s.history?.length ? '<div class="actions sdots"><small>Recent runs</small>' + s.history.map(schedDot).join('') + '</div>' : ''}
        <div class="actions">${btn('schedrun:' + s.id, '', 'Run now', 'pill')}${btn('schedpause:' + s.id, '', s.active ? 'Pause' : 'Resume', 'pill')}${btn('schedit:' + s.id, 'edit', 'Edit')}${btn('scheddel:' + s.id, 'trash', 'Delete')}</div></div>`;
    }).join('') || '<p class="empty">No schedules yet. Choose a task and a time for your Dex.</p>');
  }
  function scheduleEditor(s, dex = cur) {
    if (!s && dex < 0) return sheet('Choose a Dex', order().map(d => btn('schedpick:' + d.id, '', mark(d.id) + name(d.id), 'wide')).join(''));
    const d = dexOf(s?.dex_id || dex), days = s?.days || 'daily', picked = !['daily','weekdays'].includes(days);
    const chip = (value, label, checked, day = false) => `<label class="pill"><input type="${day ? 'checkbox' : 'radio'}" name="${day ? 'day' : 'days'}" value="${value}" ${checked ? 'checked' : ''}>${label}</label>`;
    sheet(s ? 'Edit schedule' : 'New schedule', `<form id="schedform" data-dex="${d.id}" data-id="${s?.id || ''}">
      <label>Title<input name="title" maxlength="120" required value="${esc(s?.title || '')}" placeholder="Competitor news"></label>
      <label>What to do<textarea name="prompt" rows="4" maxlength="2000" required placeholder="Summarize competitor news and link to the sources.">${esc(s?.prompt || '')}</textarea></label>
      Days<div class="actions">${chip('daily','Every day',days === 'daily')}${chip('weekdays','Weekdays',days === 'weekdays')}${chip('pick','Pick days',picked)}</div>
      <div class="actions pickdays">${schedDays.map(x => chip(x, dayName(x), days.split(',').includes(x), true)).join('')}</div>
      <label>Time in Bangkok (UTC+7)<select name="slot">${Array.from({ length: 96 }, (_, k) => '<option value="' + k + '"' + (k === (s ? s.hour * 4 + s.minute / 15 : 36) ? ' selected' : '') + '>' + schedTime(Math.floor(k / 4), k % 4 * 15) + '</option>').join('')}</select></label>
      <p class="small">${name(d.id)} has spent ${money(d.spent)} of ${money(d.budget)} today. Each run uses this daily budget.</p>
      <p role="alert"></p><button class="primary">${s ? 'Save changes' : 'Create schedule'}</button></form>`);
  }
  async function saveSchedule(f, v) {
    const days = v.days === 'pick' ? new FormData(f).getAll('day').join(',') : v.days;
    const sb = f.querySelector('button'), error = f.querySelector('[role=alert]');
    if (!days) { error.textContent = 'Choose at least one day.'; return; }
    sb.disabled = true;
    try {
      await api('/dex/schedules' + (f.dataset.id ? '/' + f.dataset.id : ''), { method: 'POST', body: { dex_id: +f.dataset.dex, title: v.title, prompt: v.prompt, days, hour: Math.floor(v.slot / 4), minute: v.slot % 4 * 15 } });
      dlg().close(); await load(true);
    } catch (x) { error.textContent = x.message; sb.disabled = false; }
  }
  async function scheduleAction(a, id, b) {
    const s = schedules.find(x => x.id === id);
    if (a === 'schedpick') return scheduleEditor(null, id);
    if (a === 'schedgo') return show({ cur: id, tab: 'Schedule' });
    if (a === 'schednew' || a === 'schedit') return scheduleEditor(s);
    if (!s || (a === 'scheddel' && !confirm('Delete this schedule and its run history?'))) return;
    b.disabled = true;
    return act(async () => {
      const r = await api('/dex/schedules/' + id, a === 'scheddel' ? { method: 'DELETE' } : { method: 'POST', body: a === 'schedrun' ? { run_now: true } : { active: !s.active } });
      if (a === 'schedrun') tell(r.note ? 'Skipped · ' + r.note : 'Task queued');
    });
  }

  // ---------- data ----------
  let seq = 0; // รอบโหลดล่าสุด: รอบเก่าที่เพิ่งกลับมาทับของใหม่ไม่ได้ (เช่นข้อความที่เพิ่งส่งหายไปชั่วครู่)
  async function load(keep = true, have = false) { // have = ใช้ D ที่มีอยู่ (เพิ่งโหลดตอนเปิดหน้า หรือสลับแท็บไม่นาน) ไม่ต้องเรียก /dex ซ้ำ
    // เรียกพร้อมกันทีเดียว: เดิมรอ /dex → ตาราง → เธรด → inbox ทีละตัว สลับแท็บทีรอ 7–10 วินาที
    const mine = ++seq, view = tab, id = cur, ok = () => mine === seq && view === tab && id === cur, has = D?.allowed && D.dexes?.length;
    const inboxFirst = !keep || pageV === 'inbox' || !pending;
    const [nd, th, inb] = await Promise.all([
      have ? D : api('/dex').then(r => { dAt = Date.now(); return r; }).catch(x => { tell(x.message, 'bad'); return D; }),
      tab === 'Chat' && !pageV && has ? api('/dex/thread/' + Math.max(0, cur)).catch(() => null) : null,
      inboxFirst ? api('/dex/inbox').catch(() => null) : undefined,
      !pageV && has && (tab === 'Schedule' || (tab === 'Chat' && cur < 0)) ? loadSchedules() : null]);
    if (!ok()) return; loading = false; // ผู้ใช้สลับไปหน้าอื่นระหว่างรอ: ให้รอบของหน้าใหม่วาดเอง
    D = nd;
    if (Array.isArray(th?.msgs)) thread = th;
    else if (!has && D.dexes?.length && tab === 'Chat' && !pageV) { const t = await api('/dex/thread/' + Math.max(0, cur)).catch(() => null); if (!ok()) return; if (Array.isArray(t?.msgs)) thread = t; } // Dex ตัวแรกเพิ่งสร้าง
    if (D.allowed === false) return intro();
    if (inb !== undefined) pending = inb;
    else if ((pending.items || []).slice(0, 20).map(i => i.id).join() !== (D.approvals || []).map(i => i.id).join()) pending = await api('/dex/inbox').catch(() => null);
    // ระหว่างพิมพ์ key อย่าสร้าง input ใหม่ทุกครั้งที่เช็กงาน
    if (keep && ['new', 'studio'].includes(pageV)) sidebar(); // ฟอร์มที่กรอกค้างอยู่ห้ามวาดทับ: เดิมโมเดลที่เพิ่งเลือกหายเมื่อมีงานวิ่ง
    else if (!keep || !sr.activeElement?.matches('.connection input')) render(keep);
    const following = afterLoad(); // งานเขียน: ข้อความสดถามเองทุก 1–1.5 วิ ทั้งหน้าจึงโหลดห่างได้
    clearTimeout(timer);
    const running = sr.activeElement?.matches('.connection input') || thread.busy || D.tasks.some(t => (t.status === 'queued' && !t.held && !waitsFor(t)) || t.status === 'working');
    const onMachine = (thread.runs || []).some(r => r.status === 'queued' || r.status === 'running') || D.jobs.some(j => j.status === 'running'); // งานบนเครื่อง/job ที่ยังไม่จบ: เช็กห่างขึ้น
    if (!document.getElementById('dx')) return;
    if (pageV !== 'spending' && (running || onMachine)) timer = setTimeout(() => load(true), following ? 12000 : running ? 3500 : 8000);
    else if (boardOn()) timer = setTimeout(() => { if (!document.hidden && boardOn()) load(true); }, 20000); // กระดานที่เปิดทิ้งไว้: งานที่สั่งจากมือถือ ตารางเวลา หรือ API ต้องโผล่เอง
  }
  const woke = () => { if (!sr.host.isConnected) document.removeEventListener('visibilitychange', woke); else if (!document.hidden && boardOn()) load(true); }; document.addEventListener('visibilitychange', woke); // กลับมาที่แท็บนี้: กระดานต้องเป็นของตอนนี้
  const waitsFor = t => !!t.job_id && D.tasks.some(p => p.job_id === t.job_id && p.id < t.id && (p.held || p.status === 'waiting')); // รอขั้นก่อนหน้าของแผน: ไม่ต้องเช็กทุก 3.5 วิ
  const show = (o = {}) => { start = UI1 && !!o.start; if ('cur' in o) cur = o.cur; if ('tab' in o) tab = o.tab; pageV = o.page || ''; editing = o.editing || null; made = tab === 'Create' ? made : null; dlg()?.open && dlg().close(); app()?.classList.remove('drawer'); history.replaceState(null, '', '/dex' + (start ? '' : pageV === 'spending' ? '?view=spending' : cur >= 0 ? '?id=' + cur + (tab !== 'Chat' ? '&tab=' + tab : '') : tab !== 'Chat' ? '?tab=' + tab : '')); thread = { msgs: [], busy: false }; const cached = Date.now() - dAt < 20e3; loading = true;
    if (cached && D.allowed !== false && D.dexes.length && (cur < 0 || dexOf(cur))) render(); // เปลี่ยนหน้าทันทีที่แตะ แล้วค่อยเติมข้อมูล (เดิมจอนิ่ง 1–3 วินาที)
    load(false, cached).then(() => cached && load(true)); };
  async function act(fn, ok) { try { await fn(); if (ok) tell(ok); } catch (x) { tell(x.message, 'bad'); } made = null; await load(true); }
  // เก็บแค่ id หลังบันทึก · ไม่คัดลอกข้อความจากแชตเข้าแอตทริบิวต์
  function addKey(host, changed) {
    host.innerHTML = '<label>Key name<input maxlength="60" value="API key" autocomplete="off" spellcheck="false"></label>';
    const name = host.querySelector('input');
    let id;
    host.append(secretBox({ label: 'Paste key here', onSave: value => api('/dex/vault' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: id ? { value } : { name: name.value, value } }).then(row => {
      id = row.id; name.disabled = true; changed(row); return row;
    }), onRemove: async () => { await api('/dex/vault/' + id, { method: 'DELETE' }); changed(null, id); id = null; name.disabled = false; } }));
  }
  function keyWarning({ spans }) {
    const form = $w('#compose'); if (!form) return;
    form.classList.add('keyWarning');
    form.insertAdjacentHTML('beforebegin', '<section class="card" id="keyFix"><b>This looks like a key</b><p class="small">Save it here to keep it out of chat and away from the AI.</p><div id="keyEntry"></div><div class="actions"><button type="button" class="pill">Remove it from my message</button><button type="button">Cancel</button></div></section>');
    const fix = $w('#keyFix'), [remove, cancel] = fix.lastChild.children;
    const close = () => { fix.remove(); form.classList.remove('keyWarning'); };
    const strip = () => {
      if (!fix.isConnected || remove.disabled) return;
      for (const { start, end } of spans.slice().reverse()) draft = draft.slice(0, start) + draft.slice(end);
      form.querySelector('textarea').value = draft;
      remove.disabled = true; cancel.textContent = 'Done'; form.classList.remove('keyWarning');
    };
    addKey($w('#keyEntry'), row => { if (row) strip(); });
    remove.onclick = () => { strip(); close(); };
    cancel.onclick = close;
  }
  function dexAccess(lib, c, checks) {
    return (lib.connectors || []).filter(s => !s.own).map(s => chk('conn', s.id, checks?.get(s.id) ?? c.connectors.some(x => x.id === s.id), esc(s.name || 'Connection ' + s.id), s.tools.length <= 4 ? esc(s.tools.join(', ')) : s.tools.length + ' tools')).join('') || empty('Add or enable a connection below to use its tools.');
  }
  function studioConnections(host) {
    const state = S;
    const badge = s => /^#[0-9a-f]{6}$/i.test(s.icon) ? `<b class="connIcon" style="background:${s.icon}">${esc(s.name.slice(0,1))}</b>` : icon('plug');
    const choices = [['allow','Allow'],['ask','Ask first'],['deny','Never']];
    async function refresh(initial = false) {
      const [data, lib] = await Promise.all([api('/connectors?studio=1'), initial && state.lib ? state.lib : api('/dex/library')]);
      if (state !== S || !host.isConnected) return;
      if (!state.lib) { state.lib = lib; return render(true); }
      const checks = new Map([...$w('#dexAccess').querySelectorAll('input')].map(x => [+x.value,x.checked]));
      state.lib = lib;
      html('#dexAccess', dexAccess(lib, state.c, checks));
      const open = new Set([...host.querySelectorAll('details[open]')].map(x => x.dataset.id));
      const rows = data.mine.filter(s => !s.global);
      host.innerHTML = '<div class="row"><h2 class="grow">Connections</h2>' + btn('addconn','plus','Add connection','pill') + '</div><p class="small">Switches and tool permissions apply across your account. Dex rules can still require approval.</p><div class="directory"></div>' +
        rows.map(s => `<div class="item"><div class="row">${badge(s)}<div class="grow"><b>${esc(s.name)}</b><small>${esc(s.host)} · ${!s.enabled ? 'Disabled' : s.status === 'ok' ? 'Connected' : 'Needs attention'}${s.has_token ? ' · Saved' + (s.credential_hint ? ' · ends with …' + esc(s.credential_hint) : '') : ''}</small></div>
          <input role="switch" aria-label="Enable ${esc(s.name)}" type="checkbox" ${s.enabled ? 'checked' : ''}></div>
          <details data-id="${s.id}" ${open.has(String(s.id)) ? 'open' : ''}><summary>${s.tools.length} tools</summary>${s.tools.map(t => `<div class="row connTool"><span class="grow">${esc(t.name)} ${t.ro ? '' : '<small>changes data</small>'}</span><div class="connPerm" role="group" aria-label="${esc(t.name)}">${choices.map(([k,label]) => `<button type="button" value="${k}" aria-pressed="${t.perm === k}">${label}</button>`).join('')}</div></div>`).join('')}</details></div>`).join('');
      host.querySelectorAll('.item').forEach((line,i) => {
        const s = rows[i], toggle = line.querySelector('input');
        const patch = async body => {
          host.inert = true;
          try { await api('/connectors/mine/' + s.id, { method: 'PATCH', body }); await refresh(); }
          catch { toggle.checked = s.enabled; tell('Could not update connections. Reload to check.', 'bad'); }
          finally { host.inert = false; }
        };
        toggle.onchange = () => patch({ enabled: toggle.checked });
        line.querySelectorAll('.connPerm').forEach((group,j) => {
          for (const b of group.children) b.onclick = () => patch({ perms: { [s.tools[j].name]: b.value } });
        });
      });
      const dir = host.querySelector('.directory');
      host.querySelector('button').onclick = async () => {
        if (dir.childElementCount) return dir.replaceChildren();
        try { if (!window.connectorPopup) await import('/connectors-ui.js'); }
        catch { return tell('Could not load connections.', 'bad'); }
        const entries = [{ name: 'Custom MCP server', auth: 'custom' }, ...data.directory];
        dir.innerHTML = '<p class="small">New connections are also available in chat. Select them above and save tools for this Dex.</p>' + entries.map(c => {
          const custom = c.auth === 'custom', token = c.auth === 'token' || (c.auth === 'github' && !data.github);
          return `<form class="studio item"><div class="row">${badge(c)}<b class="grow">${esc(c.name)}</b><button class="pill" ${c.auth === 'google' && !data.google ? 'disabled' : ''}>${c.auth === 'google' && !data.google ? 'Unavailable' : 'Connect'}</button></div>
            ${custom || c.auth === 'url' ? '<label>Public MCP URL<input name="url" type="url" placeholder="https://example.com/mcp" autocomplete="off" required></label>' : ''}
            ${custom || token ? `<label>Bearer token${custom ? ' (optional)' : ''}<input type="password" name="token" autocomplete="off" spellcheck="false" ${token ? 'required' : ''}></label>` : ''}</form>`;
        }).join('');
        dir.querySelectorAll('form').forEach((f,i) => {
          f.onsubmit = async e => {
            e.preventDefault(); e.stopPropagation(); // ไม่ส่ง token ไปตัวจัดการฟอร์มรวม
            const c = entries[i], go = f.querySelector('button'), popup = q => window.connectorPopup('/api/connectors/go?studio=1&' + new URLSearchParams(q));
            go.disabled = true;
            try {
              let result;
              if (['google','oauth'].includes(c.auth)) result = await popup({ slug: c.slug });
              else {
                const url = f.elements.url?.value.trim(), github = c.auth === 'github' && !data.github;
                const path = '/connectors/' + (c.slug ? 'add/' + encodeURIComponent(c.slug) : 'custom') + '?studio=1';
                const request = api(github ? '/github' : path, { method: github ? 'PUT' : 'POST', body: { url, token: f.elements.token?.value.trim() } });
                f.reset();
                result = await request;
                if (github) result = await api(path, { method: 'POST', body: {} });
                if (result.oauth) result = await popup({ url });
              }
              if (!result) return;
              if (!result.ok) throw new Error();
              await refresh(); tell('Connected');
            } catch { tell('Could not connect. Check your details and try again.', 'bad'); }
            finally { go.disabled = false; }
          };
        });
      };
    }
    host.textContent = 'Loading connections…';
    refresh(true).catch(() => { host.innerHTML = btn('retryconn','','Retry loading connections'); host.querySelector('button').onclick = () => studioConnections(host); });
  }
  function studioKeys(host) {
    const list = S.keys, apis = S.apis;
    host.innerHTML = '<div class="row"><h2 class="grow">Keys</h2>' + btn('addkey', 'plus', 'Add a key', 'pill') + '</div><div class="newKey"></div>';
    host.querySelector('button').onclick = () => addKey(host.querySelector('.newKey'), () => studioSec('tools'));
    for (const row of [...list, ...apis]) {
      const spec = apis.includes(row), line = document.createElement('div');
      line.className = 'item';
      line.innerHTML = '<b>' + esc(row.name) + '</b><small>' + (spec ? 'Imported API' : 'Vault') + ' · ' + (row.last_used_at ? 'Last used ' + new Date(row.last_used_at).toLocaleDateString(LOC) : 'Never used') + '</small>';
      const path = spec ? '/dex/apis/' + row.id + '/credential' : '/dex/vault/' + row.id;
      line.append(secretBox({ label: 'API key', saved: !spec || row.has_credential ? row : null,
        onSave: value => api(path, { method: 'PUT', body: spec ? { auth: { type: row.auth === 'header' ? 'header' : 'bearer', header: row.header, value } } : { value } }).then(r => { Object.assign(row, r.api || r); return row; }),
        onRemove: async () => { await api(path, spec ? { method: 'PUT', body: { auth: { type: 'none' } } } : { method: 'DELETE' }); await studioSec('tools'); }
      }));
      host.append(line);
    }
  }
  async function send(chosen) {
    const has = doc && doc.dex === (chosen ?? cur) ? doc : null; if ((!draft.trim() && !has) || docBusy) return;
    if (sending) { queued = { chosen, cur }; return; }
    let target = chosen ?? cur;
    if (target < 0) { const v = draft.trim(), m = v.match(/^@([^\s@]+(?:\s[^\s@]+)?)/); const d = m && order().find(d => v.toLowerCase().startsWith('@' + d.name.toLowerCase())); if (!d) return pick(); target = d.id; }
    const d = dexOf(target); let text = draft.trim() || (!isWriter(d) && has?.paste ? pasteAsk([has]) : ''); if (text.length > takes(d)[0]) return tell(tooLong(d, text.length), 'bad'); // ไม่ตัดข้อความเงียบ ๆ
    sending = true; queued = null; if (start) { start = false; cur = target; thread = { msgs: [], busy: false }; history.replaceState(null, '', '/dex?id=' + cur); render(); }
    const input = box(); if (input) input.readOnly = true;
    let undo = () => {};
    try {
      if (!isWriter(d) && !has && (tab === 'Tasks' || text.length >= 120) && text.length <= 1600 && typeof clarifyAsk === 'function') { // งานใหญ่: ถามตัวเลือกที่ขาดก่อน Dex ลงมือ (ทำเองจนจบ ถามกลางทางไม่ได้)
        const t = await clarifyAsk('dex', text, { en: true }); if (t === null) return;
        text = t;
      }
      if (input && tab === 'Chat') input.readOnly = false; // พิมพ์ข้อความถัดไปรอได้เลย
      undo = soon(target, text.length > 1500 ? text.slice(0, 600) : text, has ? { ...(has.text && { doc: { name: has.name, chars: has.text.length } }), ...(has.pics && { pics: has.pics }) } : text.length > 1500 ? { chars: text.length } : null);
      const typed = draft; await api('/dex/' + target + '/run', { method: 'POST', body: { text, ...(has?.text ? { source: { name: has.name, text: has.text } } : {}), ...(has?.pics ? { pictures: has.pics } : {}) } });
      if (draft === typed) draft = ''; if (has && doc === has) doc = null; if (chosen && tab === 'Tasks') tell('Task added');
    } catch (x) {
      undo();
      if (x.data?.secret) { load(true); $w('#keyFix')?.remove(); keyWarning(x.data); return; }
      tell(x.message, 'bad');
    } finally { sending = false; if (input) input.readOnly = false; }
    if (!flush()) await load(up($w('#scroll'))); // เลื่อนขึ้นไปอ่านระหว่างรอคำตอบ: อยู่ที่เดิม
  }
  const pick = () => sheet(tab === 'Tasks' ? 'Who takes this task?' : 'Message a Dex', '<div class="menu">' + order().map(d => btn('to:' + d.id, '', mark(d.id) + esc(d.name) + (capped(d) ? ' · Over cap' : ''), 'wide').replace('<button', capped(d) || !d.active ? '<button disabled' : '<button')).join('') + '</div>');

  // กรอบหน้ากับโครงโหลดขึ้นก่อน ข้อมูลตามมา (เดิมรอ /dex ตอบก่อนถึงเห็นหน้า) · บัญชีที่ยังใช้ไม่ได้รอคำตอบก่อน เพราะจะได้หน้าแนะนำแทน
  if (dexOpen() || document.getElementById('dx')) shell(); // กรอบที่วาดไว้ก่อนแล้วใช้ต่อเสมอ
  const late = setTimeout(() => { html('#page', skel + `<p>${L4('โหลดนานผิดปกติ', 'This is taking longer than usual.')}</p><button type="button" class="pill">${L4('ลองใหม่', 'Try again')}</button>`); const b = $w('#page button'); if (b) b.onclick = () => location.reload(); }, 8000);
  try { D = await first; dAt = Date.now(); } finally { clearTimeout(late); }
  if (!sr) shell();
  try { if (D.allowed === false) localStorage.removeItem('dexok'); else localStorage.setItem('dexok', '1'); } catch { /* ที่เก็บถูกปิด */ }
  if (D.allowed === false) return intro();
  const root = sr;
  root.addEventListener('click', async e => {
    const cp = e.target.closest('.cp-code'); if (cp) { try { await navigator.clipboard.writeText(cp.closest('.code').querySelector('code').textContent); tell('Copied'); } catch { tell('Select the text and copy it', 'bad'); } return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const [a, v] = b.dataset.act.split(/:(.*)/s), i = +v;
    switch (a) {
      case 'preview': return previewSheet(i);
      case 'read': return readSheet(i);
      case 'readcopy': case 'readword': case 'readtxt': case 'readedit': case 'readfix': case 'readdrop': case 'readsave': case 'readback': return readAct(a, b);
      case 'story': return storySheet();
      case 'notes': return notesSheet();
      case 'storyword': case 'storytxt': return wholeStory(a, b);
      case 'attach': $w('#docfile').click(); return;
      case 'undoc': doc = null; dockParts(); box()?.focus(); return;
      case 'viewdoc': if (doc?.text) fileSheet(doc.name, doc.text); return;
      case 'asdoc': doc = { name: pasteName(), text: draft.trim(), dex: cur, paste: true }; draft = ''; box().value = ''; dockParts(); box().focus(); return;
      case 'next': { // ตอนถัดไป · ข้อความที่พิมพ์ค้างไว้ = สิ่งที่อยากให้เกิดในตอนนั้น
        const say = dlg().open ? '' : draft.trim();
        if (!dlg().open && doc?.dex === i) { if (!say) draft = L4('เขียนตอนถัดไป', 'Write the next chapter.'); return send(); }
        if (say.length > 8000) return send();
        return command(i, { chapters: dlg().open ? 1 : +$w('#howmany')?.value || 1, ...(say ? { text: say } : {}) }, b);
      }
      case 'sayagain': return command(i, { again: true }, b);
      case 'halt': { b.disabled = true; const ts = D.tasks.filter(t => t.dex_id === i && liveTask(t) && !t.job_id).sort((x, y) => (x.status === 'working') - (y.status === 'working')); // คิวก่อน แล้วค่อยงานที่กำลังเขียน
        return act(async () => { for (const t of ts) await api('/dex/item/' + t.id, { method: 'POST', body: { action: 'stop' } }); }); }
      case 'redo': { b.disabled = true; const room = dlg().open && $w('#room'); return act(() => api('/dex/item/' + i, { method: 'POST', body: { action: 'retry' } })).then(() => { if (room?.isConnected && dlg().open) watch(i); }); } // กดจากหน้าดูสด: ดูรอบใหม่ต่อเลย
      case 'jretry': b.disabled = true; return act(() => api('/dex/job/' + i, { method: 'POST', body: { action: 'retry' } }), 'The team continues');
      case 'newstory': {
        if (!confirm(dexOf(cur).role === 'writer' ? L4('เริ่มเรื่องใหม่? ความจำของเรื่องนี้จะถูกล้าง ตอนที่เขียนแล้วยังอยู่ในแท็บ Tasks และ Create', 'Start a new story? This clears the story notes. Finished chapters stay under Tasks and Create.') : L4('เริ่มคุยใหม่? ตัวละครจะลืมเรื่องที่คุยมาทั้งหมด', 'Start over? The character forgets this conversation.'))) return;
        if (dlg().open) dlg().close(); story = null; storyAsk = ''; return act(() => api('/dex/' + cur + '/story', { method: 'POST', body: { reset: true } }));
      }
      case 'inbox': return show({ page: 'inbox' });
      case 'inspect': return inspect(i);
      case 'inthread': return show({ cur: i, tab: 'Chat' });
      case 'accept': case 'reject': case 'handle': case 'ignore': return resolveCard(b, i, { accept: 'approve', reject: 'discard', handle: 'work', ignore: 'dismiss' }[a]);
      case 'notifications': return notifications();
      case 'savepush': case 'testpush': return savePush(b, a === 'testpush');
      case 'schednew': case 'schedpick': case 'schedit': case 'schedgo': case 'schedrun': case 'schedpause': case 'scheddel': return scheduleAction(a, i, b);
      case 'spending': return show({ page: 'spending' });
      case 'period': costPeriod = i; return render(true);
      case 'watch': return watch(i);
      case 'review': case 'retry': case 'replay': case 'replays': return runSheet(a, i);
      case 'add': case 'skip': return decide(b.closest('.review'), i, a);
      case 'copyreplay': case 'unshare': {
        const card = b.closest('.replay'), field = card.querySelector('input');
        b.disabled = true;
        try {
          if (a === 'copyreplay') { await navigator.clipboard.writeText(field.value); b.textContent = 'Copied'; return; }
          await api('/dex/replays/' + v, { method: 'DELETE' });
          card.innerHTML = 'Sharing stopped. The public link no longer works.';
        } catch (x) { card.querySelector('[role=alert]').textContent = x.message; if (a === 'copyreplay') field.select(); }
        finally { b.disabled = false; }
        return;
      }
      case 'shareteam': case 'maketeam': case 'stopteam': case 'copyteam':
        b.disabled = true;
        try {
          app().classList.remove('drawer');
          if (a === 'copyteam') { await navigator.clipboard.writeText(location.origin + '/dex/team/' + v); b.textContent = 'Copied'; return; }
          if (a === 'stopteam') await api('/dex/teams/' + v, { method: 'DELETE' });
          if (a === 'maketeam') await api('/dex/teams', { method: 'POST', body: { title: $w('#teamtitle').value, ids: [...dlg().querySelectorAll('[name=teamdex]:checked')].map(x => +x.value) } });
          await shareTeam();
          if (a === 'maketeam') $w('dialog input[readonly]')?.select();
          else dlg().scrollTop = 0;
        } catch (x) { if (dlg().open && $w('#teamerror')) $w('#teamerror').textContent = x.message; else tell(x.message, 'bad'); }
        finally { b.disabled = false; }
        return;
      case 'publish-file': {
        if (!confirm('Publish ' + b.dataset.name + ' publicly? This replaces any site previously published from this task.')) return;
        b.disabled = true;
        try {
          const r = await api('/dex/item/' + i + '/publish?name=' + encodeURIComponent(b.dataset.name), { method: 'POST', body: {} });
          sheet('Site published', `<p><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a></p><a href="/sites">Manage sites</a><p class="mini"><a href="/sites#apis-${r.site.id}">Let this site use your APIs</a></p>`);
        } catch (x) { tell(x.message, 'bad'); } finally { b.disabled = false; }
        return;
      }
      case 'drawer': app().classList.toggle('drawer'); return;
      case 'theme': { const dark = document.documentElement.dataset.theme !== 'dark'; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* ไม่มีที่เก็บ */ } render(true); return; }
      case 'pick': return show({ cur: i, tab: UI1 ? 'Chat' : tab });
      case 'start': return show({ cur: leadId(), tab: 'Chat', start: true });
      case 'who': way = order().findIndex(d => d.id === i) >= order().findIndex(d => d.id === cur) ? 1 : -1; cur = i; thread = { msgs: [], busy: false }; render(true); if (matchMedia('(pointer:fine)').matches) box()?.focus(); return;
      case 'team': return show({ cur: -1, tab: v });
      case 'mate': return matePanel(b);
      case 'ring': return ringV1(b);
      case 'find': openCmdk(); return;
      case 'tab': return show({ tab: v });
      case 'newmax': return tell(`You have ${D.max} Dexes, the most one account can have. Delete one from its ··· menu to add another.`);
      case 'new': tpl = D.dexes.some(d => d.role === 'lead') ? 1 : 0; return show({ page: 'new' });
      case 'starter': return startTeam();
      case 'tpl': tpl = i; pageV = 'new'; editing = null; render(); return;
      case 'back': return show({});
      case 'settings': app().classList.remove('drawer'); settings(); return;
      case 'usage': return show({ page: 'usage' });
      case 'close': dlg().close(); return;
      case 'dexmenu': dexMenu(dexOf(cur)); return;
      case 'edit': return show({ page: 'new', editing: i });
      case 'toggle': { const d = dexOf(i); if (!d.active && d.kind !== 'apps' && !d.watch) return show({ page: 'new', editing: i }); dlg().close(); return act(() => api('/dex/' + i, { method: 'PUT', body: { active: !d.active } }), d.active ? 'Paused' : 'Resumed'); }
      case 'check': dlg().close(); return act(() => api('/dex/' + i + '/run', { method: 'POST', body: {} }), 'Checked');
      case 'del': if (!confirm(L4('ลบ Dex ตัวนี้และประวัติทั้งหมด?', 'Delete this Dex and its history?'))) return; dlg().close(); await act(() => api('/dex/' + i, { method: 'DELETE' }), 'Deleted'); return show({ cur: -1 });
      case 'view': taskView = i; try { localStorage.setItem('dexview', i); } catch { /* ไม่มีที่เก็บ */ } if (i === 3) { clearTimeout(bdT); bdT = 0; } render(true); return;
      case 'bdgo': $w(`[data-col="${v}"]`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return;
      case 'bdall': bdAll = !bdAll; paintBoard(); return;
      case 'bkopen': return boardOpen(i);
      case 'need': { const x = D.approvals.find(x => x.id === i); if (x) sheet(L4('รอคุณ', 'Needs you'), approvalCard(x)); return; }
      case 'needjob': { const j = D.jobs.find(j => j.id === i); if (j) sheet(L4('รอคุณ', 'Needs you'), planCard(j)); return; }
      case 'tstop': if (D.tasks.find(t => t.id === i)?.status === 'working' && !confirm(L4('หยุดงานนี้? ส่วนที่ทำไปแล้วคิดตามที่ใช้จริง', 'Stop this task? You pay for the part already done.'))) return; b.disabled = true; return act(() => api('/dex/item/' + i, { method: 'POST', body: { action: 'stop' } }), L4('หยุดแล้ว', 'Stopped'));
      case 'work': return act(() => api('/dex/item/' + i, { method: 'POST', body: { action: 'work' } }));
      case 'rule': return keepRule(b, i);
      case 'memundo': b.disabled = true; return act(async () => { await api('/memories/' + i + '/undo', { method: 'POST', body: { text: b.dataset.text } }); forgot.add(i); }, L4('เอาออกแล้ว', 'Removed'));
      case 'dismiss': return act(() => api('/dex/item/' + i, { method: 'POST', body: { action: 'dismiss' } }));
      case 'approve': case 'discard': b.disabled = true; if (b.closest('dialog')) dlg().close(); return act(() => api('/dex/item/' + i, { method: 'POST', body: { action: a } }), a === 'approve' ? 'Approved' : 'Discarded');
      case 'jstart': case 'jraise': case 'jedit': { const j = D.jobs.find(j => j.id === i);
        if (a === 'jstart') { if (b.closest('dialog')) dlg().close(); return act(() => api('/dex/job/' + i, { method: 'POST', body: { action: 'start' } }), 'The team started'); }
        sheet(a === 'jraise' ? 'Raise the job cap' : 'Job cap', `<form id="capf" data-id="${i}" data-act2="${a === 'jraise' ? 'raise' : 'start'}"><label>Cap for this job (฿)<input name="cap" type="number" min="${Math.max(1, Math.ceil(j.spent || 0) + 1)}" max="100000" value="${Math.max(j.cap, Math.ceil(j.est || 0), Math.ceil((j.spent || 0) * 1.5))}" required></label><p class="small">Estimate ${money(j.est)} · spent ${money(j.spent)}</p><button class="primary">${a === 'jraise' ? 'Raise and continue' : 'Start with this cap'}</button></form>`); return; }
      case 'sendback': sheet('Send back with a note', `<form id="note" data-id="${i}"><label>${L4('ควรแก้อะไร', 'What should change?')}<textarea name="note" required maxlength="2000"></textarea></label><button class="primary">Send note</button></form>`); return;
      case 'aaadd': add = { step: 'prog' }; return drawAdd();
      case 'aaprog': return addProg(v);
      case 'aainstall': return addProg(v, true);
      case 'aainstallgo': { const s = add; if (!s) return; s.busy = true; s.err = ''; drawAdd(); try { if (good(await bridge().install(s.prog.id))?.ok !== false) s.sent = true; } catch (x) { s.err = x.message; } s.busy = false; if (add === s) { drawAdd(); addLook(); } return; }
      case 'aacopy': try { await navigator.clipboard.writeText(add.prog.install); tell('Copied'); } catch { tell('Select the text and copy it', 'bad'); } return;
      case 'aakeygo': { const f = $w('#aaName'); if (!f.reportValidity()) return; add.label = f.elements.label.value.trim(); return addGo('key'); }
      case 'aalogin': return acctLogin(v);
      case 'aakey': return acctLogin(v, 'key');
      case 'aaterms': return aaSheet(L4(`เงื่อนไขของ ${esc(v)}`, `Terms for ${esc(v)}`), DXA.terms(v) + (ax?.agreed?.[v] ? `<p class="small">${L4('คุณยอมรับแล้วเมื่อ', 'You accepted this on')} ${new Date(ax.agreed[v]).toLocaleDateString(L4('th-TH', 'en-GB'), { day: 'numeric', month: 'short', year: 'numeric' })}</p>` : ''));
      case 'aacheck': return acctCheck(v || null);
      case 'aaagain': axErr = ''; axAt = 0; return paintAccts();
      case 'aashow': axShow = v; return paintAccts();
      case 'aamenu': return acctMenu(v);
      case 'aause': { const a = acctOf(v); if (a) aaSheet(L4('ให้ Dex ตัวไหนใช้', 'Which Dex should use it?'), `<p>${who(a)}</p>${dexPick(a)}`); return; }
      case 'aaset': { const [aid, did] = v.split(':'); b.disabled = true; await setBrain(aid, +did); b.disabled = false; return; }
      case 'aaopen': try { good(await bridge().openProgram(v)); dlg().close(); tell(L4('เปิดหน้าต่างของโปรแกรมแล้ว', 'The program window is open')); } catch (x) { tell(x.message, 'bad'); } return;
      case 'aaname': { const a = acctOf(v); if (a) aaSheet(L4('เปลี่ยนชื่อบัญชี', 'Rename this account'), `<form id="aaRename" data-id="${esc(v)}"><label>${L4('ชื่อที่คุณใช้เรียก', 'Your name for it')}<input name="label" required maxlength="40" autocomplete="off" value="${esc(a.label)}"></label><button class="primary">${L4('บันทึก', 'Save')}</button></form>`); return; }
      case 'aadrop': return acctDrop(v);
      case 'aadropgo': { b.disabled = true; try { good(await bridge().remove(v)); axGone.add(v); dlg().close(); tell(L4('เอาบัญชีออกแล้ว', 'The account was removed')); acctMoved(); load(true); } catch (x) { b.disabled = false; tell(x.message, 'bad'); } return; }
      case 'aago': return goOn(b, v);
      case 'aaothers': { const c = haltBy(i), f = stopOf(c); if (!f) return; if (c.signin && !axAt) await loadAccts(); return aaSheet(c.signin ? L4('ทำงานนี้ต่อด้วย', 'Go on with') : L4('ทำต่อด้วยบัญชีอื่น', 'Go on with another account'), DXA.others(c.signin ? { ...f, ...waysOf(f.acct, c.dex_id) } : f, { btn, out: !!c.signin })); }
      case 'aalist': { const c = stopBy(i); if (c) aaSheet(L4('รอคุณ', 'Needs you'), stopCard(c)); return; }
      case 'aachange': return stopChange(i);
      case 'rstop': b.disabled = true; comp = null; return act(() => api('/dex/run/' + i, { method: 'POST', body: {} }), 'Stopped');
      case 'desk': { const st = await window.astraDesktop?.dex?.setup(!!i).catch(x => { tell(x.message, 'bad'); return null; }); if (st && comp) { comp.here = st; html('#page', computer()); } return; }
      case 'jplan': { const j = D.jobs.find(j => j.id === i), team = order().filter(d => d.role !== 'lead' && d.active); if (!j) return;
        pe = { id: j.id, cap: j.cap, steps: j.steps.filter(s => !s.summary && (s.status === 'planned' || (s.status === 'stopped' && !s.report))).map(s => ({ dex_id: s.dex_id, task: s.text || s.title, est: s.est || 0 })) };
        if (!pe.steps.length) pe.steps.push({ dex_id: team[0]?.id, task: '', est: 5 });
        planEditor(); return; }
      case 'pmove': { readPlan(); const [k, dlt] = v.split(':').map(Number), n = k + dlt; if (n < 0 || n >= pe.steps.length) return; [pe.steps[k], pe.steps[n]] = [pe.steps[n], pe.steps[k]]; planEditor(); return; }
      case 'pdel': readPlan(); pe.steps.splice(i, 1); planEditor(); return;
      case 'padd': { readPlan(); const last = pe.steps.at(-1); pe.steps.push({ dex_id: last?.dex_id || order().find(d => d.role !== 'lead' && d.active)?.id, task: '', est: 5 }); planEditor(); $w('#planf')?.querySelectorAll('textarea')?.[pe.steps.length - 1]?.focus(); return; }
      case 'jstop': if (b.closest('dialog')) dlg().close(); return act(() => api('/dex/job/' + i, { method: 'POST', body: { action: 'stop' } }), 'Stopped');
      case 'send': return tab === 'Tasks' && cur < 0 ? (draft.trim() ? pick() : null) : send();
      case 'to': { dlg().close(); const d = dexOf(i); if (!draft.trim()) { draft = '@' + d.name + ' '; render(true); box()?.focus(); return; } return send(i); }
      case 'mention': { const d = dexOf(i); draft = draft.slice(0, draft.lastIndexOf('@')) + '@' + d.name + ' '; render(true); const inp = box(); inp?.focus(); inp?.setSelectionRange(draft.length, draft.length); return; }
      case 'work-open': { const w = made.items[i]; if (w.url) { location.href = w.url; return; } if (w.work) return readSheet(w.id); sheet(esc(w.title), `<p class="small">${w.dex_id ? 'Made by ' + name(w.dex_id) + ' · ' : ''}${when(w.at)}</p><p>${text(w.body)}</p>`); return; }
      case 'studio': dlg()?.open && dlg().close(); S = null; cur = i; pageV = 'studio'; editing = null; render(); return studioLoad(i);
      case 'ssec': S.once = null; S.test = null; S.preview = null; return studioSec(v);
      case 'sonce': S.once = null; render(true); return;
      case 'scopy': try { await navigator.clipboard.writeText(S.once.rows[i][1]); tell('Copied'); } catch { tell('Select the text and copy it', 'bad'); } return;
      case 'sexport': return exportDex(S.id);
      case 'export': return exportDex(i);
      case 'dup': { dlg().close(); try { const r = await api('/dex/' + i + '/duplicate', { method: 'POST' }); const c = await api('/dex/studio', { method: 'POST', body: { config: r.config } }); tell('Duplicated. The copy starts paused.'); return show({ cur: c.id }); } catch (x) { return tell(studioErr(x), 'bad'); } }
      case 'cdocs': return sheet('Connect from docs', `<form id="cdocs" data-dex="${S.id}"><label>Public docs URL (optional)<input name="docs" type="url" maxlength="2048" placeholder="https://docs.example.com/api"></label><label>What do you want to do?<textarea required name="about" maxlength="2000" rows="4" placeholder="List orders and check delivery dates"></textarea></label><p class="small">Leave out keys and passwords. You can add a key after reviewing the server and actions.</p><button class="primary">Draft connection</button></form>`);
      case 'creview': return reviewConnection(S.apis.find(x => x.id === i));
      case 'cactivate': case 'cdiscard': case 'ctest': return connectionAction(b, a.slice(1), i);
      case 'apidel': if (!confirm(L4('ลบ API นี้? Dex ที่ใช้จะเรียกไม่ได้อีก', 'Remove this API? Dexes that use it can no longer call it, and its pending calls are cancelled.'))) return; try { await api('/dex/apis/' + i, { method: 'DELETE' }); tell('Removed'); } catch (x) { tell(studioErr(x), 'bad'); } { const r = await api('/dex/' + S.id + '/studio').catch(() => null); if (r) { S.rev = r.rev; S.c = r.config; } } return studioSec('tools');
      case 'apiclear': S.apiPreview = null; S.apiSpec = ''; S.apiOrigin = ''; render(true); return;
      case 'rdel': { const rules = S.c.rules.filter((_, n) => n !== i); return studioSave({ rules }, 'Rule removed'); }
      case 'ndel': { const [nid, rev] = v.split(':').map(Number); try { await api(`/dex/${S.id}/memory/${nid}`, { method: 'DELETE', body: { rev } }); tell('Deleted'); } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('memory'); }
      case 'nsugg': try { await api(`/dex/${S.id}/memory`, { method: 'POST', body: { cardId: i } }); tell('Remembered'); } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('memory');
      case 'hrot': if (!confirm(L4('URL เดิมจะใช้ไม่ได้ทันที', 'The current URL stops working right away. Continue?'))) return; try { const r = await api(`/dex/${S.id}/hook/rotate`, { method: 'POST' }); S.once = { title: 'New webhook URL and secret', rows: [['URL', r.url], ['Signing secret', r.secret]] }; } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('triggers');
      case 'hdel': if (!confirm('Remove the webhook? Its URL stops working.')) return; try { await api(`/dex/${S.id}/hook`, { method: 'DELETE' }); tell('Removed'); } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('triggers');
      case 'srot': try { const r = await api(`/dex/${S.id}/subscriptions/${i}/rotate`, { method: 'POST' }); S.once = { title: 'New signing secret', rows: [['Signing secret', r.secret]] }; } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('triggers');
      case 'sdel': if (!confirm('Delete this subscription? Pending deliveries are cancelled.')) return; try { await api(`/dex/${S.id}/subscriptions/${i}`, { method: 'DELETE' }); tell('Deleted'); } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('triggers');
      case 'dretry': try { await api(`/dex/${S.id}/deliveries/${v}/retry`, { method: 'POST' }); tell('Queued again'); } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('triggers');
      case 'vback': { const send = confirm => api(`/dex/${S.id}/rollback`, { method: 'POST', body: { baseRev: S.rev, rev: i, ...(confirm ? { confirm: true } : {}) } });
        try { await send(false); } catch (x) { if (x.data?.field !== 'confirm') { tell(studioErr(x), 'bad'); return; } if (!confirm(L4('เวอร์ชันนี้เปลี่ยนสิ่งที่ Dex ทำเองได้ ยืนยันย้อนกลับ?', 'This version changes what the Dex may do on its own (tools, rules or connections). Restore it anyway?'))) return; try { await send(true); } catch (y) { tell(studioErr(y), 'bad'); return; } }
        tell('Restored version ' + i); return studioLoad(S.id, 'versions'); }
      case 'tprev': { const f = $w('#stest'); S.sample = f?.elements.sample.value || ''; b.disabled = true; try { S.preview = await api('/dex/studio/preview', { method: 'POST', body: { id: S.id, baseRev: S.rev, config: {}, sample: S.sample } }); } catch (x) { tell(studioErr(x), 'bad'); } render(true); return; }
      case 'tpls': return templateSheet();
      case 'tpick': return templateForm(i);
      case 'importcard': sheet('Import a Dex card', `<form id="impf"><label>Dex card file<input type="file" name="file" accept="application/json,.json"></label><label>Or paste it<textarea name="card" rows="6" placeholder='{"schema":"kyber.dex/1", ...}'></textarea></label><p class="small">${L4('Dex ที่นำเข้าเริ่มแบบหยุดไว้ ตรวจก่อนเปิดใช้', 'Imported Dexes start paused so you can check them first. Cards never carry secrets, history or memory.')}</p><p class="small" id="impe" role="alert"></p><button class="primary">Import</button></form>`); return;
      case 'glyph': case 'color': { const f = $w('#builder').elements; f[a].value = v; b.parentElement.querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', el === b)); html('#sample', bot(f.glyph.value, f.color.value, 'idle')); if (a === 'color') sr.querySelectorAll('.faces .dface').forEach(x => x.style.setProperty('--c', v)); if (UI1) paintV1(); return; }
    }
  });
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'search') { query = t.value; drawFiles(); }
    if (t.name === 'custom' && t.closest('#sbeh')) html('#ccount', t.value.length + ' / 8,000');
    if (t.name === 'notes' && t.closest('#notesform')) html('#notesleft', num(t.value.length) + ' / ' + num(t.maxLength));
    if (t.matches('#compose textarea')) {
      $w('#keyFix')?.remove(); t.form.classList.remove('keyWarning');
      draft = t.value; dockParts(); const at = draft.lastIndexOf('@'), suf = at < 0 ? null : draft.slice(at + 1).toLowerCase();
      html('#mentions', suf == null || /\s\S*\s/.test(draft.slice(at)) ? '' : order().filter(d => d.id !== cur && d.name.toLowerCase().startsWith(suf)).map(d => btn('mention:' + d.id, '', mark(d.id) + esc(d.name), 'wide')).join(''));
    }
  });
  longPaste(root, pasteDoc, t => t.matches('#compose textarea') && cur >= 0 ? Math.min(PASTE_MAX, takes(dexOf(cur))[0]) : 0);
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'maker') { maker = +t.value; drawFiles(); }
    if (t.id === 'docfile') { const f = t.files[0]; t.value = ''; attachDoc(f); }
    if ('slots' in t.dataset) { window.astraDesktop.dex.slots(+t.value).then(st => { if (st && comp) { comp.here = st; html('#page', computer()); } }).catch(() => {}); return; }
    if (t.dataset.machine) { const v = t.value, c = !v ? null : v === 'desktop' ? { place: 'desktop' } : { place: 'cloud', project_id: +v.split(':')[1] }; t.disabled = true;
      api('/dex/' + t.dataset.machine, { method: 'PUT', body: { computer: c } }).then(() => { tell('Saved'); const d = dexOf(+t.dataset.machine); if (d) d.computer = c; }).catch(x => tell(x.message, 'bad')).finally(() => { t.disabled = false; }); }
    if (t.dataset.aamem) { axMem[t.checked ? 'add' : 'delete'](t.dataset.aamem); return; }
    if (t.name === 'ok' && t.closest('#aaTerms')) { for (const b of t.form.querySelectorAll('button')) b.disabled = !t.checked; return; }
    if (t.closest('#brain') && t.form) { if (['model', 'kmodel', 'amodel', 'afull', 'effort', 'temperature'].includes(t.name)) brainMoved(t); return; }
    if (t.name === 'model' && t.closest('#sbeh')) for (const [f, label] of [['effort', 'Default'], ['subEffort', 'Same as Dex']]) { const e = t.form.elements[f]; if (!e) continue; const keep = e.value, o = { ...effortOpts(t.value), '': label }; e.innerHTML = Object.entries(o).map(([k, x]) => `<option value="${k}" ${k === keep ? 'selected' : ''}>${x}</option>`).join(''); if (!(keep in o)) e.value = ''; e.disabled = Object.keys(o).length < 2; }
    if (t.name === 'watchsel') { const v = t.value; for (const [id, on] of [['url', v === 'url'], ['gh', v === 'github'], ['focus', v === 'apps']]) { const box = $w('#' + id); box.hidden = !on; const inp = box.querySelector('input'); inp.disabled = !on; if (id !== 'focus') inp.required = on; } }
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') { html('#mentions', ''); app()?.classList.remove('drawer'); }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.matches?.('#compose textarea') && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } // มือถือ: Enter ขึ้นบรรทัดใหม่เหมือนหน้าแชต
  });
  addEventListener('resize', () => document.getElementById('dx') && fit());
  root.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f));
    if (f.id === 'aaName') { add.label = v.label.trim(); if (!add.label) return; if (add.agreed) return addGo('login'); add.step = 'terms'; return drawAdd(); }
    if (f.id === 'aaTerms') { const s = add, how = e.submitter?.value || 'login'; if (!s.save) return addGo(how);
      for (const b of f.querySelectorAll('button')) b.disabled = true; try { await agree(s.by); } catch (x) { s.err = x.message; if (add === s) drawAdd(); return; }
      dlg().close(); return s.then?.(); }
    if (f.id === 'aaRename') { const t = v.label.trim(); if (!t) return; try { good(await bridge().rename(f.dataset.id, t)); axHere = good(await bridge().state()); dlg().close(); acctMoved(); load(true); } catch (x) { tell(x.message, 'bad'); } return; }
    if (f.id === 'cdocs') return requestConnection(f, v);
    if (f.id === 'schedform') return saveSchedule(f, v);
    if (f.dataset.budget) {
      f.querySelector('button').disabled = true;
      return act(() => api('/dex/' + f.dataset.budget, { method: 'PUT', body: { budget: +v.budget } }), 'Daily budget saved');
    }
    if (f.id === 'compose') return tab === 'Tasks' && cur < 0 ? (draft.trim() ? pick() : null) : send();
    if (f.id === 'builder') {
      if (editing && dexOf(editing).kind === 'watch') v.watchsel = f.elements.watchsel.value;
      const old = editing ? dexOf(editing) : null, w = isWriter(v), kind = v.role === 'lead' || w || v.watchsel === 'apps' ? 'apps' : v.watchsel === 'github' ? 'github' : 'url';
      const body = { name: v.name, goal: v.goal, role: v.role, glyph: v.glyph, color: v.color, kind, watch: kind === 'apps' ? v.focus || '' : kind === 'github' ? v.gh : v.watchsel === 'url' ? v.url : v.watchsel, alone: new FormData(f).getAll('alone'), budget: +v.budget, every: +(v.every ?? old?.every ?? 24), hour: +(v.hour ?? old?.hour ?? 8), model: brainFrom(v).model, ...(brainFrom(v).acct || old?.acct ? { acct: brainFrom(v).acct } : {}), ...(v.custom?.trim() ? { custom: v.custom } : {}) };
      if (editing && dexOf(editing).kind === 'watch') body.kind = 'watch';
      const sb = f.querySelector('button.primary'); sb.disabled = true;
      try { const r = await api(editing ? '/dex/' + editing : '/dex', { method: editing ? 'PUT' : 'POST', body }); tell(editing ? 'Changes saved' : 'Dex created'); return show({ cur: editing || r.id, tab: 'Chat' }); }
      catch (x) { sb.disabled = false; if (x.data?.need_agree) return askTerms(x.data.need_agree, () => f.isConnected && f.requestSubmit()); $w('#dxe').textContent = x.message; }
    }
    if (f.id === 'sbeh') { const sb = f.querySelector('button.primary'); sb.disabled = true;
      const b = $w('#brain') ? brainFrom(v) : { model: v.model }, patch = { custom: v.custom, model: b.model, ...(b.acct || S.c.acct ? { acct: b.acct || null } : {}), effort: v.effort || null, temperature: v.temperature === '' ? null : +v.temperature, budget: +v.budget,
        ...(f.elements.personality ? { personality: v.personality, tone: v.tone, language: v.language.trim() || 'auto', format: v.format, subagents: +v.subagents, subEffort: v.subEffort || null, memoryEnabled: !!v.memoryEnabled, retro: !!v.retro } : {}), ...(f.elements.scheduled ? { scheduled: !!v.scheduled } : {}) };
      await studioSave(patch); sb.disabled = false; return; }
    if (f.id === 'stools') {
      if (!S.lib) return tell('Reload Tools and APIs before saving.', 'bad');
      const fd = new FormData(f), lib = S.lib;
      const connectors = fd.getAll('conn').map(Number).map(id => { const tools = lib.connectors.find(x => x.id === id)?.tools || []; return { id, tools: S.c.connectors.find(x => x.id === id)?.tools.filter(t => tools.includes(t)) ?? tools }; });
      const own = lib.connectors.find(x => x.own), mine = fd.getAll('own'); if (own && mine.length) connectors.push({ id: own.id, tools: mine });
      if (connectors.length > 10) return tell('Pick up to 10 connections for one Dex.', 'bad');
      const api0 = fd.getAll('api').map(Number); if (api0.length > 5) return tell('Pick up to 5 APIs for one Dex.', 'bad');
      return studioSave({ tools: fd.getAll('tool'), connectors, skills: fd.getAll('skill'), api: api0 }, 'Tools saved'); }
    if (f.id === 'sapi') { const go = e.submitter?.value || 'preview', sb = e.submitter; if (sb) sb.disabled = true; S.apiSpec = v.spec; S.apiOrigin = v.origin;
      try {
        if (go === 'preview' || !S.apiPreview) S.apiPreview = await api('/dex/apis/preview', { method: 'POST', body: { spec: v.spec, ...(v.origin ? { origin: v.origin } : {}) } });
        else { const auth = v.auth === 'none' ? { type: 'none' } : { type: v.auth, value: v.value, ...(v.auth === 'header' ? { header: v.header } : {}) };
          const r = await api('/dex/apis', { method: 'POST', body: { spec: v.spec, origin: S.apiPreview.origin, hash: S.apiPreview.hash, name: v.name || S.apiPreview.title || 'API', auth } });
          f.elements.value.value = ''; f.elements.value.blur(); delete auth.value; delete v.value;
          S.apiPreview = null; S.apiSpec = ''; S.apiOrigin = ''; tell('API saved');
          if (S.c.api.length < 5) await studioSave({ api: [...S.c.api, r.id] }, 'API saved and turned on for this Dex'); }
      } catch (x) { tell(studioErr(x), 'bad'); }
      return studioSec('tools'); }
    if (f.id === 'srule') return studioSave({ rules: [...(S.c.rules || []), { effect: v.effect, tool: v.tool.trim() }] }, 'Rule added');
    if (f.id === 'snote') { try { await api(`/dex/${S.id}/memory`, { method: 'POST', body: { text: v.text.trim() } }); tell('Note added'); } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('memory'); }
    if (f.id === 'shook') { try { const r = await api(`/dex/${S.id}/hook`, { method: 'PUT', body: { enabled: !!v.enabled, verify: v.verify, mode: v.mode, instruction: v.instruction } }); if (r.url) S.once = { title: 'Webhook URL and secret', rows: [['URL', r.url], ...(r.verify === 'none' ? [] : [['Signing secret', r.secret]])] }; tell('Webhook saved'); } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('triggers'); }
    if (f.id === 'ssub') { try { const r = await api(`/dex/${S.id}/subscriptions`, { method: 'POST', body: { url: v.url, events: new FormData(f).getAll('ev') } }); S.once = { title: 'Signing secret for ' + r.url, rows: [['Signing secret', r.secret]] }; } catch (x) { tell(studioErr(x), 'bad'); } return studioSec('triggers'); }
    if (f.id === 'stest') { const sb = f.querySelector('button.primary'); sb.disabled = true; sb.textContent = 'Running…'; S.sample = v.sample;
      try { S.test = await api('/dex/studio/test', { method: 'POST', body: { id: S.id, baseRev: S.rev, config: {}, sample: v.sample } }); } catch (x) { tell(studioErr(x), 'bad'); }
      render(true); return; }
    if (f.id === 'tplf') { const t = S.tpls[+f.dataset.n], values = {}, sb = f.querySelector('button.primary'); sb.disabled = true;
      for (const fl of t.fields) { const x = v['v_' + fl.key]; values[fl.key] = fl.type === 'boolean' ? !!x : fl.type === 'number' || fl.type === 'connector' ? +x : String(x || '').trim(); }
      try { const r = await api('/dex/templates/' + t.slug, { method: 'POST', body: { version: t.version, values, activate: true } }); tell('Dex created'); return show({ cur: r.id, tab: 'Chat' }); }
      catch (x) { $w('#tple').textContent = (FIELD_MSG[x.data?.field] || (x.data?.field ? 'Check "' + (t.fields.find(fl => fl.key === x.data.field)?.label || x.data.field) + '".' : x.message)); sb.disabled = false; } return; }
    if (f.id === 'impf') { const sb = f.querySelector('button.primary'); sb.disabled = true;
      try { const raw = f.elements.file.files[0] ? await f.elements.file.files[0].text() : v.card; let card; try { card = JSON.parse(raw); } catch { throw new Error('card'); }
        const r = await api('/dex/import', { method: 'POST', body: { card } }); const c = await api('/dex/studio', { method: 'POST', body: { config: r.config } });
        dlg().close(); tell(r.unresolved?.length ? 'Imported. Some parts need you: ' + r.unresolved.map(u => u.name).join(', ') : 'Imported. It starts paused.'); return show({ cur: c.id }); }
      catch (x) { $w('#impe').textContent = studioErr(x); sb.disabled = false; } return; }
    if (f.id === 'notesform') { const sb = f.querySelector('button'); sb.disabled = true;
      try { await api('/dex/' + story.id + '/story', { method: 'PUT', body: { notes: v.notes } }); storyAsk = ''; dlg().close(); tell(L4('บันทึกแล้ว', 'Saved')); loadStory(cur); } catch (x) { tell(x.message, 'bad'); sb.disabled = false; } return; }
    if (f.id === 'fixform') { const { d, w, text: full } = R, say = v.note.trim(); if (!say) return;
      return command(d.id, w.kind === 'chapter' ? { text: L4(`เขียนตอนที่ ${w.n} ใหม่ทั้งตอน: `, `Write chapter ${w.n} again in full: `) + say } : { text: say, source: { name: w.title, text: full } }, f.querySelector('button.primary')); }
    if (f.id === 'note') { dlg().close(); return act(() => api('/dex/item/' + f.dataset.id, { method: 'POST', body: { action: 'back', text: v.note } }), 'Sent back'); }
    if (f.id === 'planf') {
      readPlan(); const sb = f.querySelector('button.primary'); sb.disabled = true;
      try { await api('/dex/job/' + pe.id, { method: 'POST', body: { action: 'edit', cap: pe.cap, steps: pe.steps } }); dlg().close(); tell('Plan saved'); made = null; return load(true); }
      catch (x) { $w('#pee').textContent = x.message; sb.disabled = false; }
      return;
    }
    if (f.id === 'capf') { dlg().close(); return act(() => api('/dex/job/' + f.dataset.id, { method: 'POST', body: { action: f.dataset.act2, cap: +v.cap } }), 'The team continues'); }
  });
  dlg().addEventListener('close', clearItem); dlg().addEventListener('close', () => { add = null; });
  const beat = setInterval(() => { // เวลาทุกจุดในหน้าเดินเอง · หน้าบัญชีที่เปิดดูอยู่อ่านใหม่ทุก 25 วินาที
    if (!root.host.isConnected) return clearInterval(beat); if (document.hidden) return;
    const over = DXA.tick(root, Date.now()); if (acctOn()) { if (over) paintAccts(); if (Date.now() - axAt > 25e3) loadAccts(); } else if (over && !pageV && !dlg().open && !sr.activeElement?.matches?.('input,textarea,select')) render(true);
  }, 15e3);
  const back = () => { if (!root.host.isConnected) return removeEventListener('focus', back); if (add?.step === 'install') addLook(); else if (acctOn() && Date.now() - axAt > 8e3) loadAccts(); }; addEventListener('focus', back); // กลับมาจากหน้าต่างติดตั้งหรือล็อกอิน
  if (start) { if (D.dexes.length) cur = leadId(); else start = false; }
  if (D.dexes.length) { loading = true; render(); } // วาดจากข้อมูลที่มีแล้วทันที เธรดค่อยเติม (เดิมเห็นกรอบว่างจนทุกคำขอกลับมา)
  load(false, true).then(() => {
    $w('#taskTarget')?.scrollIntoView({ block: 'center' });
  });
  if (qs().has('item')) {
    const id = +qs().get('item');
    if (Number.isSafeInteger(id) && id > 0) return inspect(id);
    clearItem();
  }
  try {
    const changes = JSON.parse(sessionStorage.getItem('dexCopied'));
    if (changes) {
      sessionStorage.removeItem('dexCopied');
      sheet('Team copied', '<p>Your Dexes are paused. Review their instructions and watch targets before resuming.</p>' + (changes.length ? '<p>Some models weren’t available on your plan. We used your default instead.</p>' + changes.map(d => `<p>${esc(d.name)} → ${esc(d.model)}</p>`).join('') : ''));
    }
  } catch { /* ที่เก็บถูกปิด */ }
};
