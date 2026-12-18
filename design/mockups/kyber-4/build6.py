#!/usr/bin/env python3
"""Code page: project start screen and the editor (files, tabs, code, run panel, AI agent, preview)."""
import html, json, pathlib, re
import build as B
import build5 as C

HERE = pathlib.Path(__file__).parent
CSS = (HERE / 'extra5.css').read_text() + (HERE / 'extra6.css').read_text()
i = C.i
X = {
    'play': '<path d="M8 5.600v12.800a1 1 0 0 0 1.500.900l10-6.400a1 1 0 0 0 0-1.700l-10-6.400A1 1 0 0 0 8 5.600z" fill="currentColor" stroke="none"/>',
    'file': '<path d="M14 3.500H8a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.500z"/><path d="M14 3.500v5h5"/>',
    'branch': '<circle cx="7" cy="18" r="2.200"/><circle cx="7" cy="6" r="2.200"/><circle cx="17" cy="7.500" r="2.200"/><path d="M7 8.200v7.600M17 9.700c0 3.600-4 4-8.500 6.500"/>',
    'check': '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    'term': '<rect x="3.500" y="4.500" width="17" height="15" rx="3.500"/><path d="m8 9.500 2.500 2.500L8 14.500M12.500 15h3.500"/>',
    'eye': '<path d="M2.800 12C4.700 8 8 5.500 12 5.500S19.300 8 21.200 12c-1.900 4-5.200 6.500-9.200 6.500S4.700 16 2.800 12z"/><circle cx="12" cy="12" r="2.800"/>',
    'spark': '<path d="M11 3.500c.600 4.200 2.300 5.900 6.500 6.500-4.200.600-5.900 2.300-6.500 6.500-.600-4.200-2.300-5.900-6.500-6.500 4.200-.600 5.900-2.300 6.500-6.500z"/>',
    'github': '<path d="M9 19c-4 1.300-4-2-6-2.500M15 21v-3.200c0-1 .100-1.400-.500-2 2.800-.300 5.500-1.400 5.500-6a4.600 4.600 0 0 0-1.300-3.200 4.200 4.200 0 0 0-.100-3.200s-1-.300-3.400 1.300a11.700 11.700 0 0 0-6 0C6.800 3.100 5.800 3.400 5.800 3.400a4.200 4.200 0 0 0-.100 3.200A4.600 4.600 0 0 0 4.400 9.800c0 4.600 2.700 5.700 5.500 6-.600.600-.600 1.200-.500 2V21"/>',
}
x = lambda k, cls='': C.ico(X[k], cls)

FILES = {
    'index.html': '''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Pomodoro</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="pomo">
    <p id="mode">Work</p>
    <div class="ring"><span id="time">25:00</span></div>
    <button id="go">Start</button>
    <p>Rounds today <b id="count">0</b></p>
  </main>
  <script src="app.js"></script>
</body>
</html>''',
    'style.css': '''.pomo {
  display: grid;
  justify-items: center;
  gap: 22px;
  padding: 24px;
}

.ring {
  width: 200px;
  height: 200px;
  border-radius: 50%;
  background: conic-gradient(#c3441e var(--p), #ddd 0);
}''',
    'app.js': '''const WORK = 25 * 60;
const REST = 5 * 60;
const LONG_REST = 15 * 60;

let left = WORK;
let resting = false;
let timer = null;
let rounds = Number(localStorage.getItem("rounds") || 0);

function nextPhase() {
  resting = !resting;
  if (resting) rounds += 1;
  // A longer rest after every fourth round
  const rest = rounds % 4 === 0 ? LONG_REST : REST;
  left = resting ? rest : WORK;
  localStorage.setItem("rounds", rounds);
  draw();
}

function tick() {
  left -= 1;
  if (left <= 0) nextPhase();
  draw();
}

document.querySelector("#go").addEventListener("click", () => {
  timer = timer ? clearInterval(timer) : setInterval(tick, 1000);
});''',
    'README.md': '''# Pomodoro

A one-page timer. 25 minutes of work, 5 of rest,
and 15 after every fourth round.

Open index.html to run it.''',
}
LANG = {'html': 'HTML', 'css': 'CSS', 'js': 'JavaScript', 'md': 'Markdown'}
KW = r'\b(const|let|function|return|if|else|new|true|false|null)\b'


def paint(name, src):
    ext = name.rsplit('.', 1)[1]
    out = []
    for n, line in enumerate(src.split('\n'), 1):
        t = html.escape(line, quote=False)
        if ext == 'js':
            t = re.sub(r'(//.*$)|("[^"]*")|' + KW + r'|\b(\d+)\b', lambda m: f'<span class="{"c-com" if m.group(1) else "c-str" if m.group(2) else "c-key" if m.group(3) else "c-num"}">{m.group(0)}</span>', t)
        elif ext == 'html':
            t = re.sub(r'(&lt;/?[a-z!]+)|("[^"]*")|(&gt;)', lambda m: f'<span class="{"c-str" if m.group(2) else "c-key"}">{m.group(0)}</span>', t)
        elif ext == 'css':
            t = re.sub(r'^(\s*)([a-z-]+)(:)', r'\1<span class="c-key">\2</span>\3', t)
            t = re.sub(r'^([.#][\w-]+)', r'<span class="c-num">\1</span>', t)
        hl = ' class="hl"' if name == 'app.js' and 13 <= n <= 15 else ''
        out.append(f'<span{hl}><i>{n}</i>{t or " "}</span>')
    return ''.join(out)


CODE = {k: paint(k, v) for k, v in FILES.items()}
TEMPLATES = ['Blank', 'Web page', 'Dashboard', 'Game', 'Discord Bot', 'Python script']
PROJECTS = [('pomodoro', '4 files · edited 2 hours ago'), ('storefront-landing', '9 files · edited yesterday'), ('line-bot-orders', '12 files · edited 14 Dec')]

SIDE = f'''
<aside class="side" id="side" aria-label="Projects">
  <div class="side-top">
    <a class="brand" href="landing.html" aria-label="Kyber home"><svg class="logo mark" aria-hidden="true"><use href="#mark"/></svg>Kyber</a>
    <button type="button" class="ib" id="side-off" aria-label="Hide sidebar">{i('side')}</button>
  </div>
  <nav class="mode" aria-label="Mode"><a href="chat.html">{i('msg')}Chat</a><a href="code.html" aria-current="page">{i('code')}Code</a></nav>
  <nav class="quicks" aria-label="Shortcuts"><a class="quick" href="#" data-set="home">{i('new')}<span>New project</span></a><a class="quick" href="#">{i('folder')}<span>All projects</span></a></nav>
  <div class="side-list"><p class="side-sub">Projects</p>{''.join(f'<a class="chat-item" href="#" data-set="ide"{" aria-current=page" if n == 0 else ""}>{i("folder")}<span>{p[0]}</span></a>' for n, p in enumerate(PROJECTS))}</div>
  <a class="me" href="account.html"><span class="avatar" aria-hidden="true">U</span><span><b>uicheck</b><small>Pro · limit 8% used</small></span>{i('gear')}</a>
</aside>'''

HOME = f'''
<section class="code-home" data-screen="home">
  <h1>What do you want to <em>build?</em></h1>
  <form class="composer" id="start">
    <label class="sr-only" for="idea">Describe the project</label>
    <textarea id="idea" rows="2" placeholder="A booking page for my barber shop, with a calendar and a LINE button"></textarea>
    <div class="composer-row">
      <button type="button" class="tool" id="repo">{x('github')}<span>Clone a GitHub repo</span></button>
      <button type="button" class="tool on" id="agent" aria-pressed="true">{i('agent')}<span>Agent</span></button>
      <span class="grow"></span>
      <span class="tool static">{C.logo('')}Auto</span>
      <button class="send" id="start-go" aria-label="Start building" disabled>{i('up')}</button>
    </div>
  </form>
  <div class="suggest" role="group" aria-label="Start from a template">{''.join(f'<button type="button" data-template="{t}">{t}</button>' for t in TEMPLATES)}</div>
  <div class="recent">
    <h2>Recent projects <span class="pill">Sample</span></h2>
    {''.join(f'<a class="proj" href="#" data-set="ide">{i("folder")}<span><b>{p[0]}</b><small>{p[1]}</small></span>{i("down", "go")}</a>' for p in PROJECTS)}
  </div>
</section>'''

tab = lambda f, on: f'<button type="button" role="tab" data-file="{f}" aria-selected="{"true" if on else "false"}">{x("file")}{f}{"<i class=dirty title=Unsaved></i>" if f == "app.js" else ""}</button>'
STEP = lambda k, text, meta='': f'<li>{x("check")}<span>{text}</span>{f"<small>{meta}</small>" if meta else ""}</li>'
IDE = f'''
<section class="ide" data-screen="ide" data-pane="code" hidden>
  <aside class="tree" aria-label="Files">
    <header><b>Files</b><button type="button" class="ib sm" aria-label="New file">{i('plus')}</button><button type="button" class="ib sm" aria-label="Find a file (Ctrl+P)">{i('search')}</button></header>
    <ul>{''.join(f'<li><button type="button" data-file="{f}" aria-current="{"true" if f == "app.js" else "false"}">{x("file")}{f}</button></li>' for f in FILES)}</ul>
    <footer><button type="button" class="tool">{i('download')}<span>Export .zip</span></button></footer>
  </aside>
  <div class="edcol">
    <div class="tabs-row" role="tablist" aria-label="Open files">{''.join(tab(f, f == 'app.js') for f in ['index.html', 'app.js', 'style.css'])}</div>
    <pre class="editor" id="editor" tabindex="0" aria-label="Editor"><code id="src"></code></pre>
    <div class="panel">
      <div class="panel-tabs" role="group" aria-label="Run panel">
        <button type="button" data-ptab="out" aria-pressed="true">Output</button><button type="button" data-ptab="con" aria-pressed="false">Console</button><button type="button" data-ptab="prob" aria-pressed="false">Problems <b>0</b></button><button type="button" data-ptab="term" aria-pressed="false">Terminal</button>
      </div>
      <div class="panel-body" id="panel-body" aria-live="polite"></div>
    </div>
    <footer class="statusbar"><span class="ok">{x('check')}Saved</span><span id="pos">Ln 13, Col 3</span><span id="lang">JavaScript</span><span class="grow"></span><span>{x('branch')}main</span><span>Spaces: 2</span></footer>
  </div>
  <aside class="rpane" aria-label="Agent and preview">
    <div class="right-tabs" role="group" aria-label="Right panel"><button type="button" data-right="ai" aria-pressed="true">{x('spark')}Agent</button><button type="button" data-right="preview" aria-pressed="false">{x('eye')}Preview</button></div>
    <div class="ai" data-right-panel="ai">
      <div class="ai-scroll" id="ai-scroll">
        <div class="bubble"><p>Add a longer rest after every fourth round.</p></div>
        <article class="answer">
          <ol class="steps">{STEP('check', 'Read <code>app.js</code>')}{STEP('check', 'Edited <code>app.js</code>', '<b class="add">+4</b> <b class="del">−1</b>')}{STEP('check', 'Ran the check', 'passed')}</ol>
          <p>Done. Every fourth round now gives a 15-minute rest. The change is in <code>nextPhase()</code>, lines 13 to 15.</p>
          <div class="diff"><span class="del">−  left = resting ? REST : WORK;</span><span class="add">+  const rest = rounds % 4 === 0 ? LONG_REST : REST;</span><span class="add">+  left = resting ? rest : WORK;</span></div>
          <div class="acts"><button type="button" class="tool" id="undo">{i('retry')}<span>Undo this change</span></button><span class="use">Claude Opus 5.5 · 3 rounds · sample</span></div>
        </article>
      </div>
      <form class="composer" id="ai-form"><label class="sr-only" for="ai-input">Message the agent</label><textarea id="ai-input" rows="1" placeholder="Ask the agent to change something"></textarea>
        <div class="composer-row"><button type="button" class="tool round" aria-label="Attach a file">{i('plus')}</button><button type="button" class="tool on" aria-pressed="true" id="ai-agent">{i('agent')}<span>Agent</span></button><span class="grow"></span><button class="send" id="ai-send" aria-label="Send" disabled>{i('up')}</button></div></form>
    </div>
    <div class="pv" data-right-panel="preview" hidden>
      <div class="pv-bar"><span class="url">index.html</span><button type="button" class="ib sm" aria-label="Reload preview">{i('retry')}</button></div>
      <div class="pv-body"><div class="pomo"><p class="pomo-mode">Work</p><div class="pomo-ring" style="--p:0"><span>25:00</span></div><button type="button" class="btn primary">Start</button><p class="pomo-count">Rounds today <b>3</b></p></div></div>
    </div>
  </aside>
  <nav class="panes" aria-label="Panels">{''.join(f'<button type="button" data-pane-btn="{k}" aria-pressed="{"true" if k == "code" else "false"}">{ic}{label}</button>' for k, ic, label in [('files', i('folder'), 'Files'), ('code', i('code'), 'Code'), ('ai', x('spark'), 'Agent'), ('preview', x('eye'), 'Preview')])}</nav>
</section>'''

PANELS = {
    'out': '<p class="muted">Press Run to open the page in Preview.</p>',
    'con': '<p><span class="c-dim">log</span> rounds 3</p><p><span class="c-dim">log</span> phase rest 300</p>',
    'prob': '<p class="ok-line">No problems in this project.</p>',
    'term': '<p><span class="c-dim">$</span> node --check app.js</p><p class="ok-line">ok</p><p><span class="c-dim">$</span> <span class="caret"></span></p>',
}

JS = r'''
"use strict";
const one = (s) => document.querySelector(s), all = (s) => document.querySelectorAll(s);
const CODE = __CODE__, LANG = __LANG__, PANELS = __PANELS__;
const body = document.body;
function setState(name) {
  body.dataset.state = name;
  for (const s of all("[data-screen]")) s.hidden = s.dataset.screen !== name;
  for (const b of all(".preview-seg [data-set]")) b.setAttribute("aria-pressed", b.dataset.set === name);
  one("#crumb").textContent = name === "ide" ? "pomodoro" : "New project";
  for (const el of all(".ide-only")) el.hidden = name !== "ide";
  body.classList.toggle("side-off", name === "ide" && !narrow.matches);
  closeSide();
}
const narrow = matchMedia("(max-width: 900px)");
function closeSide() { body.classList.remove("side-open"); one("#scrim").hidden = true; }
for (const b of all("[data-set]")) b.addEventListener("click", (e) => { e.preventDefault(); setState(b.dataset.set); });
one("#side-off").addEventListener("click", () => { if (narrow.matches) closeSide(); else body.classList.add("side-off"); one("#side-on").focus(); });
one("#side-on").addEventListener("click", () => { if (narrow.matches) { body.classList.add("side-open"); one("#scrim").hidden = false; } else body.classList.remove("side-off"); });
one("#scrim").addEventListener("click", closeSide);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && body.classList.contains("side-open")) { closeSide(); one("#side-on").focus(); } });
one("#theme").addEventListener("click", (e) => {
  const root = document.documentElement, dark = root.dataset.theme !== "dark";
  root.dataset.theme = dark ? "dark" : "light"; e.currentTarget.setAttribute("aria-label", dark ? "Use light theme" : "Use dark theme");
});

// Start screen
const idea = one("#idea");
idea.addEventListener("input", () => (one("#start-go").disabled = !idea.value.trim()));
for (const b of all("[data-template]")) b.addEventListener("click", () => { idea.value = b.dataset.template === "Blank" ? "An empty project" : "A " + b.dataset.template.toLowerCase() + " that "; idea.dispatchEvent(new Event("input")); idea.focus(); });
one("#start").addEventListener("submit", (e) => { e.preventDefault(); if (idea.value.trim()) setState("ide"); });
idea.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); one("#start").requestSubmit(); } });
one("#agent").addEventListener("click", (e) => { const on = e.currentTarget.getAttribute("aria-pressed") !== "true"; e.currentTarget.setAttribute("aria-pressed", on); e.currentTarget.classList.toggle("on", on); });

// Editor
function openFile(name) {
  one("#src").innerHTML = CODE[name];
  let tab = one(`.tabs-row [data-file="${name}"]`);
  if (!tab) { tab = one(".tabs-row button").cloneNode(true); tab.dataset.file = name; tab.lastChild.textContent = name; tab.querySelector(".dirty")?.remove(); tab.addEventListener("click", () => openFile(name)); one(".tabs-row").append(tab); }
  for (const t of all(".tabs-row [data-file]")) t.setAttribute("aria-selected", t === tab);
  for (const t of all(".tree [data-file]")) t.setAttribute("aria-current", t.dataset.file === name);
  one("#lang").textContent = LANG[name.split(".").pop()]; one("#pos").textContent = name === "app.js" ? "Ln 13, Col 3" : "Ln 1, Col 1";
  one("#editor").scrollTop = 0; if (narrow.matches) pane("code");
}
for (const b of all("[data-file]")) b.addEventListener("click", () => openFile(b.dataset.file));
function ptab(name) { for (const b of all("[data-ptab]")) b.setAttribute("aria-pressed", b.dataset.ptab === name); one("#panel-body").innerHTML = PANELS[name]; }
for (const b of all("[data-ptab]")) b.addEventListener("click", () => ptab(b.dataset.ptab));
function right(name) { for (const b of all("[data-right]")) b.setAttribute("aria-pressed", b.dataset.right === name); for (const p of all("[data-right-panel]")) p.hidden = p.dataset.rightPanel !== name; }
for (const b of all("[data-right]")) b.addEventListener("click", () => right(b.dataset.right));
function pane(name) {
  one(".ide").dataset.pane = name; for (const b of all("[data-pane-btn]")) b.setAttribute("aria-pressed", b.dataset.paneBtn === name);
  if (name === "ai" || name === "preview") right(name);
}
for (const b of all("[data-pane-btn]")) b.addEventListener("click", () => pane(b.dataset.paneBtn));
one("#run").addEventListener("click", () => {
  PANELS.out = '<p><span class="c-dim">▶</span> Running index.html</p><p class="ok-line">Opened in Preview. No errors.</p>';
  ptab("out"); right("preview"); if (narrow.matches) pane("preview");
});
one("#undo").addEventListener("click", (e) => { e.currentTarget.disabled = true; e.currentTarget.querySelector("span").textContent = "This design preview does not undo"; });
const ai = one("#ai-input");
ai.addEventListener("input", () => { ai.style.height = "auto"; ai.style.height = Math.min(ai.scrollHeight, 140) + "px"; one("#ai-send").disabled = !ai.value.trim(); });
ai.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); one("#ai-form").requestSubmit(); } });
one("#ai-form").addEventListener("submit", (e) => {
  e.preventDefault(); const text = ai.value.trim(); if (!text) return;
  const b = document.createElement("div"); b.className = "bubble"; const p = document.createElement("p"); p.textContent = text; b.append(p);
  const a = document.createElement("article"); a.className = "answer"; a.innerHTML = "<p>This is a design preview, so the agent did not run. In the real app it reads the files, edits them, runs the check and reports each step here.</p>";
  one("#ai-scroll").append(b, a); ai.value = ""; ai.dispatchEvent(new Event("input")); one("#ai-scroll").scrollTop = 1e6;
});
openFile("app.js"); ptab("out"); setState(location.hash === "#ide" ? "ide" : "home");
'''.replace('__CODE__', json.dumps(CODE)).replace('__LANG__', json.dumps(LANG)).replace('__PANELS__', json.dumps(PANELS))

PAGE = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fdfcf9">
<title>Code · Kyber</title>
<meta name="description" content="Kyber Code design preview.">
{B.fonts}
<style>{B.css}
{CSS}</style>
</head>
<body class="chat-app code-app" data-state="home">
<a class="skip" href="#idea">Skip to project box</a>
{B.symbols}
<div class="scrim" id="scrim" hidden></div>
{SIDE}
<div class="main">
  <header class="bar">
    <button type="button" class="ib" id="side-on" aria-label="Show sidebar">{i('menu')}</button>
    <b class="crumb" id="crumb">New project</b>
    <span class="ide-only branch" hidden>{x('branch')}main</span>
    <span class="grow"></span>
    <button type="button" class="btn primary small ide-only" id="run" hidden>{x('play')}Run</button>
    <div class="preview-seg" role="group" aria-label="Design preview: screen"><button type="button" data-set="home" aria-pressed="true">Start</button><button type="button" data-set="ide" aria-pressed="false">Editor</button></div>
    <button type="button" class="ib" id="theme" aria-label="Use dark theme">{i('moon')}</button>
  </header>
  {HOME}
  {IDE}
</div>
<script>{JS}</script>
</body>
</html>
'''
(HERE / 'code.html').write_text(PAGE)
print('built 6: code.html')
