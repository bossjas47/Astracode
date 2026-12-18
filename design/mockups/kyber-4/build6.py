#!/usr/bin/env python3
"""Code page: project start screen and a working editor (files, tabs, editing, run, search, Git, history, terminal, AI tools)."""
import json, pathlib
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
    'more': '<circle cx="5.500" cy="12" r="1.400" fill="currentColor"/><circle cx="12" cy="12" r="1.400" fill="currentColor"/><circle cx="18.500" cy="12" r="1.400" fill="currentColor"/>',
    'undo': '<path d="M8.500 5 4 9.500 8.500 14"/><path d="M4 9.500h10a6 6 0 0 1 0 12h-3"/>',
    'redo': '<path d="M15.500 5 20 9.500 15.500 14"/><path d="M20 9.500H10a6 6 0 0 0 0 12h3"/>',
    'alert': '<path d="M12 4 3 19.500h18z"/><path d="M12 10v4.500M12 17.200v.100"/>',
    'clip': '<path d="m19.500 11.500-7.800 7.800a4.500 4.500 0 0 1-6.400-6.400l8-8a3 3 0 0 1 4.300 4.300l-8 8a1.500 1.500 0 0 1-2.100-2.100l7.300-7.300"/>',
    'camera': '<path d="M4 8.500a2.500 2.500 0 0 1 2.500-2.500H8l1.500-2h5L16 6h1.500A2.500 2.500 0 0 1 20 8.500v8a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 16.500z"/><circle cx="12" cy="12.500" r="3.300"/>',
    'server': '<rect x="3.500" y="4" width="17" height="7" rx="2.500"/><rect x="3.500" y="13" width="17" height="7" rx="2.500"/><path d="M7.500 7.500v.100M7.500 16.500v.100"/>',
    'text': '<path d="M14 3.500H8a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8.500z"/><path d="M9 12h6M9 15.500h6"/>',
    'tablet': '<rect x="4.500" y="3" width="15" height="18" rx="3"/><path d="M11 17.500h2"/>',
    'expand': '<path d="M9 4H5.500A1.500 1.500 0 0 0 4 5.500V9M15 4h3.500A1.500 1.500 0 0 1 20 5.500V9M9 20H5.500A1.500 1.500 0 0 1 4 18.500V15M15 20h3.500a1.500 1.500 0 0 0 1.500-1.500V15"/>',
    'rotate': '<rect x="8" y="3" width="8" height="13" rx="2" transform="rotate(-30 12 9.500)"/><path d="M4 16c1.500 3 4.500 4.500 8 4.500 2.500 0 4.700-.900 6.300-2.500"/><path d="m18.500 14.500-.200 3.500-3.500-.200"/>',
    'pl': '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
    'pb': '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 14h18"/>',
    'pr': '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/>',
    'inbox': '<path d="M4 13.500 6.300 6a2 2 0 0 1 1.900-1.500h7.600A2 2 0 0 1 17.700 6L20 13.500V17a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 17z"/><path d="M4 13.500h4.500l1 2.500h5l1-2.500H20"/>',
    'trash': '<path d="M4.500 7h15M9.500 7V5a1.500 1.500 0 0 1 1.500-1.500h2A1.500 1.500 0 0 1 14.500 5v2M6.500 7l.800 11a2.500 2.500 0 0 0 2.500 2.300h4.400a2.500 2.500 0 0 0 2.500-2.300l.800-11"/>',
}
x = lambda k, cls='': C.ico(X[k], cls)
do = lambda act, icon, label, cls='tool', extra='': f'<button type="button" class="{cls}" data-do="{act}" {extra}>{icon}<span>{label}</span></button>'
ib = lambda act, icon, label, extra='', cls='ib sm': f'<button type="button" class="{cls}" data-do="{act}" aria-label="{label}" title="{label}" {extra}>{icon}</button>'

APP_JS = '''const WORK = 25 * 60;
const REST = 5 * 60;
const LONG_REST = 15 * 60;

let left = WORK;
let resting = false;
let timer = null;
let rounds = 0;

const $ = (id) => document.getElementById(id);

function draw() {
  const m = String(Math.floor(left / 60)).padStart(2, "0");
  const s = String(left % 60).padStart(2, "0");
  $("time").textContent = m + ":" + s;
  $("mode").textContent = resting ? "Rest" : "Work";
  $("count").textContent = rounds;
}

function nextPhase() {
  resting = !resting;
  if (resting) rounds += 1;
  // A longer rest after every fourth round
  const rest = rounds % 4 === 0 ? LONG_REST : REST;
  left = resting ? rest : WORK;
  console.log("phase", resting ? "rest" : "work", left);
}

function tick() {
  left -= 1;
  if (left <= 0) nextPhase();
  draw();
}

$("go").addEventListener("click", () => {
  if (timer) { clearInterval(timer); timer = null; }
  else timer = setInterval(tick, 1000);
  $("go").textContent = timer ? "Pause" : "Start";
});

draw();
console.log("ready");
'''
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
    <p class="count">Rounds today <b id="count">0</b></p>
  </main>
  <script src="app.js"></script>
</body>
</html>
''',
    'style.css': '''body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: #fdfcf9;
  color: #191a18;
}

.pomo {
  display: grid;
  justify-items: center;
  gap: 22px;
  padding: 24px;
}

#mode {
  margin: 0;
  font: italic 28px Georgia, serif;
  color: #c3441e;
}

.ring {
  display: grid;
  place-items: center;
  width: 200px;
  height: 200px;
  border: 8px solid #ddd;
  border-radius: 50%;
  font-size: 44px;
  font-weight: 600;
}

#go {
  padding: 14px 44px;
  border: 0;
  border-radius: 99px;
  background: #191a18;
  color: #fff;
  font-size: 16px;
  cursor: pointer;
}

.count {
  margin: 0;
  color: #666;
}
''',
    'app.js': APP_JS,
    'data/quotes.json': '''{
  "quotes": [
    "One round at a time.",
    "Rest is part of the work."
  ]
}
''',
    'README.md': '''# Pomodoro

A one-page timer. 25 minutes of work, 5 of rest,
and 15 after every fourth round.

Open index.html to run it.
''',
}
HL_FROM = APP_JS.split('\n').index('  // A longer rest after every fourth round') + 1
TEMPLATES = ['Blank', 'Web page', 'Dashboard', 'Game', 'Discord Bot', 'Python script']
PROJECTS = [('pomodoro', '5 files · edited 2 hours ago'), ('storefront-landing', '9 files · edited yesterday'), ('line-bot-orders', '12 files · edited 14 Dec')]
SKILLS = [('Frontend design', 'Layout, type and colour rules for web pages'), ('Test writer', 'Adds tests for the code it changes'), ('Thai copy', 'Writes Thai interface text in a plain tone'), ('SQL helper', 'Writes and explains database queries')]
MCPS = [('GitHub', 'Read issues and pull requests'), ('Docs search', 'Search library documentation'), ('Your own server', 'Any remote MCP address')]
MKEYS = [('Tab', '  ', 0), ('{ }', '{}', 1), ('( )', '()', 1), ('[ ]', '[]', 1), ('=>', ' => ', 0), (';', ';', 0), ('" "', '""', 1), ("' '", "''", 1), ('< >', '<>', 1), ('/', '/', 0), ('=', ' = ', 0), (':', ':', 0), ('.', '.', 0), (',', ',', 0), ('!', '!', 0), ('&', '&', 0), ('|', '|', 0), ('+', '+', 0), ('-', '-', 0), ('*', '*', 0), ('$', '$', 0), ('#', '#', 0)]
esc = lambda s: s.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')

PICKS = f'''<button type="button" class="tool sel" data-do="sheet:model">{C.logo('')}<span data-model-label>Auto</span>{i('down', 'chev')}</button><button type="button" class="tool sel" data-do="sheet:effort">{i('bulb')}<span data-effort-label>Medium</span>{i('down', 'chev')}</button>'''

SIDE = f'''
<aside class="side" id="side" aria-label="Projects">
  <div class="side-top">
    <a class="brand" href="landing.html" aria-label="Kyber home"><svg class="logo mark" aria-hidden="true"><use href="#mark"/></svg>Kyber</a>
    <button type="button" class="ib" id="side-off" aria-label="Hide sidebar">{i('side')}</button>
  </div>
  <nav class="mode" aria-label="Mode"><a href="chat.html">{i('msg')}Chat</a><a href="code.html" aria-current="page">{i('code')}Code</a></nav>
  <nav class="quicks" aria-label="Shortcuts"><a class="quick" href="#" data-set="home">{i('new')}<span>New project</span></a><a class="quick" href="#" data-do="sheet:projects">{i('folder')}<span>All projects</span></a></nav>
  <div class="side-list"><p class="side-sub">Projects</p>{''.join(f'<a class="chat-item" href="#" data-set="ide"{" aria-current=page" if n == 0 else ""}>{i("folder")}<span>{p[0]}</span></a>' for n, p in enumerate(PROJECTS))}</div>
  <a class="me" href="account.html"><span class="avatar" aria-hidden="true">U</span><span><b>uicheck</b><small>Pro · limit 8% used</small></span>{i('gear')}</a>
</aside>'''

HOME = f'''
<section class="code-home" data-screen="home">
  <h1>What should we <em>build?</em></h1>
  <form class="composer" id="start">
    <label class="sr-only" for="idea">Describe the project</label>
    <textarea id="idea" rows="2" maxlength="4000" placeholder="A booking page for my barber shop, with a calendar and a LINE button"></textarea>
    <div class="flags" id="home-flags"></div>
    <div class="composer-row">
      {ib('sheet:tools', i('plus'), 'Tools and options', cls='tool round')}{PICKS}
      <span class="grow"></span>
      <button class="send" id="start-go" aria-label="Start building" disabled>{i('up')}</button>
    </div>
  </form>
  <p class="home-foot"><button type="button" class="repo-chip" data-do="sheet:repo">{x('github')}<span id="repo-label">Start from a GitHub repo</span></button><button type="button" class="linkish" data-do="empty">Start with an empty editor</button><button type="button" class="linkish" data-do="sheet:projects">All projects</button></p>
  <div class="suggest" role="group" aria-label="Start from a template">{''.join(f'<button type="button" data-template="{t}">{t}</button>' for t in TEMPLATES)}</div>
  <div class="recent">
    <h2>Recent projects <span class="pill">Sample</span></h2>
    {''.join(f'<a class="proj" href="#" data-set="ide">{i("folder")}<span><b>{p[0]}</b><small>{p[1]}</small></span>{i("down", "go")}</a>' for p in PROJECTS)}
  </div>
</section>'''

LTABS = [('explorer', x('file'), 'Explorer'), ('search', i('search'), 'Search'), ('git', x('branch'), 'Git'), ('history', i('clock'), 'History')]
IDE = f'''
<section class="ide" data-screen="ide" data-pane="code" data-left="explorer" data-right="ai" data-panel="1" data-files="1" hidden>
  <div class="ide-body">
    <nav class="actbar" aria-label="Activity bar">
      {''.join(ib('left:' + k, ic, t, cls='ib') for k, ic, t in LTABS[:3])}{ib('right:preview', x('play'), 'Preview', cls='ib')}{ib('left:history', i('clock'), 'History', cls='ib')}
      <span class="grow"></span>{ib('sheet:settings', i('gear'), 'Editor settings', cls='ib')}
    </nav>
    <aside class="lpane" aria-label="Side panel">
      <div class="ltabs" role="group" aria-label="Side panel view">{''.join(ib('left:' + k, ic, t, cls='ib') for k, ic, t in LTABS)}{ib('sheet:settings', i('gear'), 'Editor settings', cls='ib')}</div>
      <div class="lview" data-view="explorer">
        <header><b>Explorer</b>{ib('sheet:new', i('plus'), 'New file, folder or upload')}</header>
        <label class="lfind">{i('search')}<span class="sr-only">Filter files by name</span><input id="tfilter" type="search" placeholder="Filter files" autocomplete="off"></label>
        <div id="recent-files" class="recent-files"></div>
        <ul id="tree" class="tree"></ul>
        <div class="ftools">{do('newfile', '', '+ File', 'chip')}{do('newfolder', '', '+ Folder', 'chip')}{do('upload', '', 'Upload', 'chip')}{do('zipin', '', 'Import zip', 'chip')}{do('zipout', '', 'Export zip', 'chip')}<input type="file" id="upl" multiple hidden></div>
      </div>
      <div class="lview" data-view="search" hidden>
        <header><b>Search the project</b></header>
        <div class="lform"><input id="gf-q" type="search" placeholder="Word or function name" aria-label="Search the project" autocomplete="off"><div class="lrow"><input id="gf-r" placeholder="Replace with" aria-label="Replace with" autocomplete="off"><button type="button" class="chip" id="gf-go" data-do="replaceall" disabled>Replace all</button></div></div>
        <div id="gf-out" class="lscroll"><p class="hint">Type a word to search every file.</p></div>
      </div>
      <div class="lview" data-view="git" hidden>
        <header><b>GitHub</b><span class="pill">Sample</span></header>
        <div class="lscroll">
          <div class="gitrepo">{x('github')}<span><b>uicheck/pomodoro</b><small>Connected as @uicheck</small></span></div>
          <label class="lbl" for="git-branch">Branch</label>
          <div class="lrow"><select id="git-branch"><option>main</option><option>longer-rest</option></select>{do('gitbranch', '', '+ New branch', 'chip')}</div>
          <p class="lbl">Changes <b id="git-n">0</b></p>
          <ul id="git-files" class="gitfiles"></ul>
          <label class="lbl" for="git-msg">Commit message</label>
          <textarea id="git-msg" rows="2" placeholder="Describe what changed"></textarea>
          <div class="lrow"><button type="button" class="btn primary small" data-do="gitpush">Commit and push</button>{do('gitpr', '', 'Open Pull Request', 'chip')}</div>
          <label class="onoff"><input type="checkbox" id="git-auto"><span>Push automatically when the AI finishes</span></label>
          <p class="lrow">{do('gitoff', '', 'Disconnect repo', 'linkish')}</p>
        </div>
      </div>
      <div class="lview" data-view="history" hidden>
        <header><b>History</b></header>
        <p class="hint">Every save is kept. Restore puts all files back to that point.</p>
        <ul id="hist" class="lscroll hist"></ul>
      </div>
    </aside>
    <div class="edcol">
      <div class="tabs-row" id="tabs" role="tablist" aria-label="Open files"></div>
      <div class="edtools" role="toolbar" aria-label="Editor tools">
        {do('split', i('layers'), 'Split', 'et', 'aria-pressed="false" id="split"')}{ib('undo', x('undo'), 'Undo', cls='et')}{ib('redo', x('redo'), 'Redo', cls='et')}{ib('find', i('search'), 'Find in this file (Ctrl+F)', cls='et')}{do('format', i('code'), 'Format', 'et')}{do('wrap', x('text'), 'Wrap', 'et', 'aria-pressed="false" id="wrap"')}{do('ghost', x('spark'), 'AI suggest', 'et', 'aria-pressed="true" id="ghost"')}{do('left:history', i('activity'), 'History', 'et')}
        <span class="grow"></span>{do('save', x('check'), 'Save', 'et save', 'id="save"')}
      </div>
      <form class="findbar" id="findbar" hidden><input id="find-q" type="search" placeholder="Find in this file" aria-label="Find in this file" autocomplete="off"><span id="find-n"></span><button class="chip">Next</button>{ib('findclose', i('x'), 'Close find')}</form>
      <div class="editor" id="editor"><pre id="hl" aria-hidden="true"></pre><textarea id="ta" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Code editor"></textarea>
        <button type="button" class="askai" id="askai" data-do="askai">{x('spark')}<span>Ask AI</span></button>
      </div>
      <form class="cmdbar" id="cmdbar"><label class="sr-only" for="cmdi">Tell the AI to change this file</label><input id="cmdi" placeholder="Tell the AI to change this file, for example: add a reset button" autocomplete="off"><button class="send" aria-label="Send">{i('up')}</button></form>
      <div class="mkeys" role="group" aria-label="Code keys">{''.join(f'<button type="button" data-ins="{esc(v)}" data-off="{o}">{esc(l)}</button>' for l, v, o in MKEYS)}</div>
      <div class="panel">
        <div class="panel-tabs" role="group" aria-label="Run panel">
          {''.join(f'<button type="button" data-do="ptab:{k}" data-ptab="{k}" aria-pressed="{"true" if k == "out" else "false"}">{t}</button>' for k, t in [('out', 'Output'), ('con', 'Console <b id="con-n" hidden>0</b>'), ('term', 'Terminal'), ('prob', 'Problems <b id="prob-n">0</b>')])}
          <span class="grow"></span><span id="run-status" class="run-status"></span>{ib('stop', i('stop'), 'Stop')}{do('clear', '', 'Clear', 'chip')}{ib('toggle:panel', i('x'), 'Close the run panel')}
        </div>
        <div class="panel-body" id="p-out" data-pbody="out"><p class="muted">Press Run to see the result.</p></div>
        <div class="panel-body" id="p-con" data-pbody="con" hidden></div>
        <div class="panel-body term" data-pbody="term" hidden><pre id="term-o">Type help to see what this terminal can do.
</pre><form id="term-f"><span>$</span><input id="term-i" placeholder="ls / cat app.js / node --check app.js" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Command"></form></div>
        <div class="panel-body" id="p-prob" data-pbody="prob" hidden></div>
      </div>
    </div>
    <aside class="rpane" aria-label="AI and preview">
      <div class="ai" data-right-panel="ai">
        <header class="rhead"><b>{x('spark')}AI</b><button type="button" class="ctx" data-do="sheet:context" title="Context in use">Context 18%</button><span class="grow"></span>{ib('sheet:chats', i('clock'), 'Chat history')}{ib('newchat', i('new'), 'New chat')}{ib('right:', i('x'), 'Close the AI panel')}</header>
        <div class="ai-scroll" id="ai-scroll">
          <div class="bubble"><p>Add a longer rest after every fourth round.</p></div>
          <article class="answer">
            <ol class="did"><li>{x('check')}<span>Read <code>app.js</code></span></li><li>{x('check')}<span>Edited <code>app.js</code></span></li><li>{x('check')}<span>Ran the project</span><small>no errors</small></li></ol>
            <p>Done. Every fourth round now gives a 15-minute rest. The change is in <code>nextPhase()</code>.</p>
            <div class="chg"><button type="button" data-do="open:app.js">{x('file')}app.js</button><span><b class="add">+3</b> <b class="del">−1</b></span><span class="pill" id="chg-st">Applied</span></div>
            <div class="acts">{do('sheet:review', '', 'Review changes', 'chip')}{do('revert', '', 'Undo this change', 'chip', 'id="revert"')}<span class="use">Claude Opus 5.5 · 3 rounds · sample</span></div>
          </article>
        </div>
        <form class="composer" id="ai-form">
          <div class="atts" id="atts" hidden></div><input type="file" id="att" multiple hidden accept="image/*,.md,.txt,.csv,.json,.html,.css,.js,.ts,.py">
          <label class="sr-only" for="ai-input">Message the AI</label><textarea id="ai-input" rows="1" placeholder="Tell the AI what to change"></textarea>
          <div class="flags" id="ai-flags"></div>
          <div class="composer-row">{ib('sheet:tools', i('plus'), 'AI tools', cls='tool round')}{ib('attach', x('clip'), 'Attach an image or a file for the AI to read', cls='tool round')}{PICKS}<span class="grow"></span><button class="send" id="ai-send" aria-label="Send" disabled>{i('up')}</button></div>
        </form>
        <button type="button" class="limbar" data-do="sheet:limit"><span>Limit used</span><i style="--p:8"></i><b>8%</b></button>
      </div>
      <div class="pv" data-right-panel="preview" hidden>
        <header class="rhead"><b>{x('play')}Preview</b><span class="grow"></span>{ib('run', i('retry'), 'Run again')}{ib('prevfull', x('expand'), 'Full screen')}{ib('right:ai', i('x'), 'Close Preview')}</header>
        <div class="dvbar"><div class="seg" role="group" aria-label="Preview screen size">{''.join(f'<button type="button" data-do="dev:{k}" data-dev="{k}" aria-pressed="{"true" if k == "fit" else "false"}" title="{t}">{ic}<span>{t}</span></button>' for k, ic, t in [('fit', x('expand'), 'Fit'), ('phone', i('phone'), 'Phone'), ('tablet', x('tablet'), 'Tablet'), ('desktop', i('monitor'), 'Desktop')])}</div>{ib('rotate', x('rotate'), 'Rotate', 'id="rot" hidden')}<small id="dvsize"></small></div>
        <div class="pv-body" id="pv-body"><p class="muted">Press Run to see the result.</p></div>
      </div>
    </aside>
  </div>
  <footer class="statusbar"><button type="button" data-do="left:git">{x('branch')}<span id="sb-branch">main</span></button><button type="button" data-do="ptab:prob" title="Problems">{x('alert')}<span id="sb-prob">0</span></button><span class="grow"></span><span id="pos">Ln 1, Col 1</span><span id="lang">JavaScript</span><button type="button" data-do="sheet:limit">Limit 8%</button></footer>
  <nav class="panes" aria-label="Panels">{''.join(f'<button type="button" data-do="pane:{k}" data-pane-btn="{k}" aria-pressed="{"true" if k == "code" else "false"}">{ic}{label}</button>' for k, ic, label in [('ai', x('spark'), 'AI'), ('files', i('folder'), 'Files'), ('code', i('code'), 'Code'), ('preview', x('play'), 'Preview')])}</nav>
</section>'''

opt = lambda act, icon, title, desc, extra='': f'<button type="button" class="opt" data-do="{act}" {extra}>{icon}<span><b>{title}</b><small>{desc}</small></span></button>'
tpl = lambda name, title, body: f'<template id="s-{name}" data-title="{title}">{body}</template>'
check = lambda name, val, title, desc: f'<label class="pickrow"><input type="checkbox" name="{name}" value="{val}"><span><b>{title}</b><small>{desc}</small></span></label>'
SHEETS = ''.join([
    tpl('tools', 'AI tools',
        opt('look', x('camera'), 'Let the AI look at the result', 'Runs the project, takes a screenshot and sends it to the AI to check')
        + opt('sheet:skills', x('spark'), 'Skills', 'Turn skills on or off for Code (up to 3)')
        + opt('sheet:team', x('server'), 'Sub-agent team <span class="pill">New</span>', 'A lead and its workers edit files on the server for up to 20 rounds. You can close the app and get an email when it ends')
        + opt('sheet:cloud', x('undo'), 'Kyber Cloud job history', 'See past jobs and their full logs')
        + opt('agentmode', i('agent'), 'Agent mode for long tasks', 'The AI keeps working for up to 20 rounds per message. Uses more of your limit', 'id="opt-agent" aria-pressed="true"')
        + opt('sheet:mcp', x('server'), 'Remote MCP', 'Connect GitHub or your own MCP server (up to 3)')
        + opt('sheet:rules', x('text'), 'Project rules', 'A stack or rules the AI follows in every chat of this project')
        + opt('sheet:audit', i('activity'), 'Page audit', 'Scores speed, SEO and accessibility, with a list of fixes the AI can apply')
        + opt('left:history', x('undo'), 'Project history', 'Put every file back to an earlier point')
        + opt('exporthtml', i('download'), 'Export one HTML file', 'Joins the HTML, CSS and JS into one file you can open anywhere')
        + opt('openterm', x('term'), 'Open the terminal', 'Type npm and node commands yourself')
        + opt('local', i('folder'), 'Link a folder on this computer', 'Desktop app only. The AI edits the real files and Run uses your own terminal')),
    tpl('model', 'Choose a model', ''.join(f'<button type="button" class="opt slim" data-do="model:{esc(m[1])}">{C.logo(m[3])}<span><b>{m[1]}</b>{f"<small>{m[2]}</small>" if m[2] else ""}</span></button>' for m in C.MODELS) + '<p class="hint"><a href="pricing.html#api">See all models and prices</a></p>'),
    tpl('effort', 'Thinking level', ''.join(f'<button type="button" class="opt slim" data-do="effort:{e}"><span><b>{e}</b></span></button>' for e in C.EFFORTS) + '<p class="hint">Higher levels think longer and use more of your limit.</p>'),
    tpl('skills', 'Skills', '<form id="f-skills">' + ''.join(check('sk', s[0], s[0], s[1]) for s in SKILLS) + '<p class="hint">Sample skills. Pick up to 3.</p><div class="dlg-acts"><button class="btn primary small">Use these</button></div></form>'),
    tpl('mcp', 'Remote MCP', '<form id="f-mcp">' + ''.join(check('mc', s[0], s[0], s[1]) for s in MCPS) + '<p class="hint">Sample servers. Pick up to 3.</p><div class="dlg-acts"><button class="btn primary small">Connect</button></div></form>'),
    tpl('rules', 'Project rules', '<form id="f-rules"><p class="hint">The AI reads these rules every time you ask for something in this project. A file named <code>ASTRA.md</code> in the project is read the same way.</p><textarea id="rules-t" rows="5" maxlength="3000" placeholder="Use plain JavaScript and Tailwind CSS. Keep answers short."></textarea><div class="dlg-acts"><button class="btn primary small">Save rules</button></div></form>'),
    tpl('team', 'Sub-agent team', '<form id="f-team"><p class="hint">Describe the whole job. A lead splits it into parts, workers edit the files and a reviewer checks the result. You confirm the plan before it starts.</p><textarea rows="4" maxlength="4000" placeholder="Build a Contact page with a form, link it from the menu and match the home page style"></textarea><label class="lbl">Workers</label><div class="seg wide" role="group" aria-label="Workers"><button type="button" aria-pressed="false">2</button><button type="button" aria-pressed="true">3</button><button type="button" aria-pressed="false">4</button></div><div class="dlg-acts"><button class="btn primary small">Plan the job</button></div></form>'),
    tpl('cloud', 'Kyber Cloud job history', '<p class="empty">No jobs yet. Jobs you send to Kyber Cloud show up here with their full log.</p>'),
    tpl('audit', 'Page audit', '<div class="scores"><div><b>92</b><span>Speed</span></div><div><b>78</b><span>SEO</span></div><div><b>85</b><span>Accessibility</span></div></div><ul class="fixes"><li>The page has no meta description.</li><li>The Start button has low contrast in the pressed state.</li><li>The timer text is not announced to screen readers.</li></ul><p class="hint">Sample scores. The real audit reads your project files.</p><div class="dlg-acts"><button type="button" class="btn primary small" data-do="auditfix">Send the fixes to the AI</button></div>'),
    tpl('review', 'Review changes · app.js', '<div class="diff"><span>   if (resting) rounds += 1;</span><span class="del">−  left = resting ? REST : WORK;</span><span class="add">+  // A longer rest after every fourth round</span><span class="add">+  const rest = rounds % 4 === 0 ? LONG_REST : REST;</span><span class="add">+  left = resting ? rest : WORK;</span></div><div class="dlg-acts"><button type="button" class="chip" data-do="revert">Undo this change</button><button type="button" class="btn primary small" data-do="close">Keep</button></div>'),
    tpl('context', 'Context in use', '<ul class="ctxlist"><li><span>Project files</span><b>11%</b></li><li><span>This chat</span><b>5%</b></li><li><span>Project rules and skills</span><b>2%</b></li></ul><p class="hint">Sample numbers. When the context is nearly full, start a new chat to keep answers sharp.</p>'),
    tpl('chats', 'Chat history', ''.join(f'<button type="button" class="opt slim" data-do="close"><span><b>{t}</b><small>{d}</small></span></button>' for t, d in [('Longer rest after four rounds', 'Today · 2 messages'), ('Make the ring fill as time passes', 'Yesterday · 6 messages'), ('First version of the timer', '15 Dec · 4 messages')]) + '<p class="hint">Sample chats of this project.</p>'),
    tpl('limit', 'Usage limit', '<div class="limit-row"><span>5-hour limit <b>8%</b></span><i style="--p:8"></i></div><div class="limit-row"><span>Weekly limit <b>21%</b></span><i style="--p:21"></i></div><p class="hint">Sample numbers. Agent mode and higher thinking levels use the limit faster.</p><div class="dlg-acts"><a class="btn secondary small" href="billing.html">Plans and top-up</a></div>'),
    tpl('publish', 'Publish as a website', '<form id="f-pub"><p class="hint">Anyone with the link can open the page. Publishing again replaces the old version.</p><label class="lbl" for="pub-name">Address</label><div class="lrow addr"><input id="pub-name" value="pomodoro" autocomplete="off"><span>.kyber.site</span></div><div class="dlg-acts"><button class="btn primary small">Publish</button></div></form>'),
    tpl('settings', 'Editor settings', '<label class="lbl" for="fs">Text size <b id="fs-v">13px</b></label><input type="range" id="fs" min="10" max="18" step="1" value="13"><label class="onoff"><input type="checkbox" id="set-wrap"><span>Wrap long lines</span></label><label class="onoff"><input type="checkbox" id="set-ghost" checked><span>AI suggests code while you type</span></label>'),
    tpl('new', 'New', '<div class="seg wide" role="group" aria-label="Kind"><button type="button" data-kind="file" aria-pressed="true">File</button><button type="button" data-kind="dir" aria-pressed="false">Folder</button></div><form id="f-new" class="lrow"><input id="new-name" placeholder="File name, for example app.js" aria-label="Name" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn primary small" disabled>Create</button></form><div class="chips" id="new-ext">' + ''.join(f'<button type="button" class="chip" data-ext="{e}">.{e}</button>' for e in ['html', 'css', 'js', 'json', 'md', 'py']) + '</div><p class="lbl">Create in</p><div class="chips" id="new-dir"></div><div class="three">' + opt('upload', i('up'), 'Upload', 'Files from this device') + opt('zipin', x('inbox'), 'Import zip', 'Unpack a zip') + opt('zipout', i('download'), 'Export zip', 'Download as zip') + '</div>'),
    tpl('file', 'File', '<form id="f-ren" class="lrow"><input id="ren-name" aria-label="File name" autocomplete="off" spellcheck="false"><button class="btn primary small">Rename</button></form>' + opt('dup', i('copy'), 'Duplicate', 'Make a copy next to this file') + opt('del', x('trash'), 'Delete', 'Removes the file from the project', 'class="opt danger"'.replace('class="opt danger"', ''))),
    tpl('quick', 'Find a file', '<input id="q-in" type="search" placeholder="Type part of a file name" aria-label="File name" autocomplete="off"><div id="q-out"></div>'),
    tpl('projects', 'All projects', '<input id="pj-q" type="search" placeholder="Search projects" aria-label="Search projects" autocomplete="off"><div id="pj-out">' + ''.join(f'<button type="button" class="opt slim" data-do="project:{p[0]}">{i("folder")}<span><b>{p[0]}</b><small>{p[1]}</small></span></button>' for p in PROJECTS) + '</div><p class="hint">Sample projects.</p>'),
    tpl('repo', 'Start from a GitHub repo', '<form id="f-repo"><label class="lbl" for="repo-in">Repository</label><input id="repo-in" placeholder="owner/repo or a GitHub link" autocomplete="off"><label class="lbl" for="repo-br">Branch</label><input id="repo-br" placeholder="main" autocomplete="off"><p class="hint">A private repo needs a GitHub connection with Contents: Read and write. Connect it in the Git panel.</p><div class="dlg-acts"><button type="button" class="chip" data-do="norepo">No repo</button><button class="btn primary small">Use this repo</button></div></form>'),
    tpl('more', 'pomodoro', opt('left:git', x('branch'), 'Git', 'Branch, commit and pull request') + opt('sheet:publish', i('globe'), 'Publish', 'Put the project on a public address') + opt('left:history', i('clock'), 'History', 'Restore an earlier save') + opt('sheet:settings', i('gear'), 'Editor settings', 'Text size and line wrap') + opt('zipout', i('download'), 'Export zip', 'Download every file') + '<a class="opt" href="chat.html">' + i('logout') + '<span><b>Exit Code mode</b><small>Back to chat</small></span></a>'),
])

JS = r'''
"use strict";
const one = (s, r = document) => r.querySelector(s), all = (s, r = document) => r.querySelectorAll(s);
const FILES = __FILES__, HL_FROM = __HL__;
const body = document.body, ide = one(".ide"), narrow = matchMedia("(max-width: 900px)");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const LANG = { html: "HTML", css: "CSS", js: "JavaScript", json: "JSON", md: "Markdown", py: "Python", txt: "Plain text" };
const ext = (p) => (p.includes(".") ? p.split(".").pop().toLowerCase() : "txt");
const ICON = __ICON__;

// ---- State ----
const F = new Map(Object.entries(FILES)), saved = new Map(F), base = new Map(F), dirs = new Set(["data"]), shut = new Set();
let open = ["index.html", "app.js", "style.css"], active = null, hlOn = true, agent = true, skills = [], mcps = [], rules = "", sheetFile = null, frame = null;
const dirty = new Set(), recent = [], logs = [], snaps = [{ t: "Project opened", at: new Date(), files: new Map(F) }];

function toast(text) { const t = one("#toast"); t.textContent = text; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3200); }
const preview = (what) => toast("Design preview: " + what);

// ---- Screens and sidebar ----
function setState(name) {
  body.dataset.state = name;
  for (const s of all("[data-screen]")) s.hidden = s.dataset.screen !== name;
  for (const b of all(".preview-seg [data-set]")) b.setAttribute("aria-pressed", b.dataset.set === name);
  one("#crumb").textContent = name === "ide" ? "pomodoro" : "Code";
  for (const el of all(".ide-only")) el.hidden = name !== "ide";
  for (const el of all(".home-only")) el.hidden = name === "ide";
  body.classList.toggle("side-off", name === "ide" && !narrow.matches);
  closeSide(); if (name === "ide") { render(); if (narrow.matches) pane("ai"); }
}
function closeSide() { body.classList.remove("side-open"); one("#scrim").hidden = true; }
for (const b of all("[data-set]")) b.addEventListener("click", (e) => { e.preventDefault(); setState(b.dataset.set); });
one("#side-off").addEventListener("click", () => { if (narrow.matches) closeSide(); else body.classList.add("side-off"); one("#side-on").focus(); });
one("#side-on").addEventListener("click", () => { if (narrow.matches) { body.classList.add("side-open"); one("#scrim").hidden = false; } else body.classList.toggle("side-off"); });
one("#scrim").addEventListener("click", closeSide);
one("#theme").addEventListener("click", (e) => {
  const root = document.documentElement, dark = root.dataset.theme !== "dark";
  root.dataset.theme = dark ? "dark" : "light"; e.currentTarget.setAttribute("aria-label", dark ? "Use light theme" : "Use dark theme");
});

// ---- Start screen ----
const idea = one("#idea");
idea.addEventListener("input", () => (one("#start-go").disabled = !idea.value.trim()));
for (const b of all("[data-template]")) b.addEventListener("click", () => { idea.value = b.dataset.template === "Blank" ? "An empty project" : "A " + b.dataset.template.toLowerCase() + " that "; idea.dispatchEvent(new Event("input")); idea.focus(); });
one("#start").addEventListener("submit", (e) => { e.preventDefault(); const v = idea.value.trim(); if (!v) return; setState("ide"); aiSend(v); idea.value = ""; one("#start-go").disabled = true; });
idea.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); one("#start").requestSubmit(); } });

// ---- Highlighting and the editor ----
const KW = "const|let|var|function|return|if|else|for|while|new|true|false|null|undefined|class|import|export|from|async|await|try|catch|throw|def|print";
const RE = {
  js: new RegExp("(\\/\\/.*$|^\\s*#.*$)|(\"(?:[^\"\\\\]|\\\\.)*\"|'(?:[^'\\\\]|\\\\.)*'|`[^`]*`)|\\b(" + KW + ")\\b|\\b(\\d+(?:\\.\\d+)?)\\b", "g"),
  html: /(&lt;!--.*?--&gt;)|("[^"]*")|(&lt;\/?[a-zA-Z!][\w-]*|\/?&gt;)/g,
};
function paint(kind, line) {
  const t = esc(line);
  if (kind === "js" || kind === "json" || kind === "py") return t.replace(RE.js, (m, c, s, k) => `<span class="${c ? "c-com" : s ? "c-str" : k ? "c-key" : "c-num"}">${m}</span>`);
  if (kind === "html") return t.replace(RE.html, (m, c, s) => `<span class="${c ? "c-com" : s ? "c-str" : "c-key"}">${m}</span>`);
  if (kind === "css") return t.replace(/^(\s*)([a-z-]+)(:)/, '$1<span class="c-key">$2</span>$3').replace(/^([.#]?[\w-]+)(?= \{)/, '<span class="c-num">$1</span>');
  if (kind === "md") return /^#/.test(line) ? `<span class="c-key">${t}</span>` : t;
  return t;
}
const ta = one("#ta"), hl = one("#hl");
function render() {
  if (!active) { hl.innerHTML = ""; return; }
  const kind = ext(active), mark = hlOn && active === "app.js";
  hl.innerHTML = ta.value.split("\n").map((l, n) => `<span class="ln${mark && n + 1 >= HL_FROM && n + 1 < HL_FROM + 3 ? " hl" : ""}"><i>${n + 1}</i>${paint(kind, l) || " "}</span>`).join("");
  hl.style.right = ta.offsetWidth - ta.clientWidth + "px"; hl.style.bottom = ta.offsetHeight - ta.clientHeight + "px";
  hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft;
}
ta.addEventListener("scroll", () => { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; });
function pos() {
  const before = ta.value.slice(0, ta.selectionStart).split("\n");
  one("#pos").textContent = `Ln ${before.length}, Col ${before[before.length - 1].length + 1}`;
  one("#askai span").textContent = ta.selectionStart === ta.selectionEnd ? "Ask AI" : "Ask about the selection";
}
function edited() {
  if (!active) return;
  F.set(active, ta.value); if (active === "app.js") hlOn = false;
  dirty[ta.value === saved.get(active) ? "delete" : "add"](active);
  render(); pos(); drawTabs(); status(); clearTimeout(edited.t); edited.t = setTimeout(lint, 500);
}
ta.addEventListener("input", edited);
for (const ev of ["keyup", "click", "select"]) ta.addEventListener(ev, pos);
function insert(text, back = 0) { ta.focus(); if (!document.execCommand("insertText", false, text)) { ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end"); edited(); } if (back) { ta.selectionStart = ta.selectionEnd = ta.selectionEnd - back; pos(); } }
ta.addEventListener("keydown", (e) => {
  if (e.key === "Tab") { e.preventDefault(); insert("  "); }
  if (e.key === "Enter") { const line = ta.value.slice(0, ta.selectionStart).split("\n").pop(), pad = line.match(/^\s*/)[0] + (/[{([]\s*$/.test(line) ? "  " : ""); e.preventDefault(); insert("\n" + pad); }
});
document.addEventListener("keydown", (e) => {
  if (body.dataset.state !== "ide") return;
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod && k === "s") { e.preventDefault(); DO.save(); }
  if (mod && k === "p") { e.preventDefault(); sheet("quick"); }
  if (mod && k === "f") { e.preventDefault(); DO.find(); }
  if (mod && k === "enter") { e.preventDefault(); DO.run(); }
});
function status() { const n = dirty.size, s = one("#status"); s.textContent = n ? `${n} unsaved` : "Saved"; s.classList.toggle("warn", !!n); one("#save").disabled = !n; gitDraw(); }
function gotoLine(path, line) {
  openFile(path); const lines = ta.value.split("\n"), at = lines.slice(0, line - 1).join("\n").length + (line > 1 ? 1 : 0);
  ta.focus(); ta.setSelectionRange(at, at + (lines[line - 1] || "").length); ta.scrollTop = Math.max(0, (line - 4) * parseFloat(getComputedStyle(ta).lineHeight)); pos();
}

// ---- Files, tabs, tree ----
function openFile(path) {
  if (!F.has(path)) return;
  if (!open.includes(path)) open.push(path);
  active = path; ta.value = F.get(path); ta.scrollTop = ta.scrollLeft = 0; ta.setSelectionRange(0, 0);
  const at = recent.indexOf(path); if (at >= 0) recent.splice(at, 1); recent.unshift(path); recent.length = Math.min(recent.length, 4);
  one("#lang").textContent = LANG[ext(path)] || "Plain text";
  one("#editor").classList.remove("none"); render(); pos(); drawTabs(); drawTree(); if (narrow.matches && ide.dataset.pane === "files") pane("code");
}
function closeTab(path) {
  open = open.filter((p) => p !== path);
  if (active === path) { active = null; if (open.length) openFile(open[open.length - 1]); else { ta.value = ""; one("#editor").classList.add("none"); render(); } }
  drawTabs(); drawTree();
}
function drawTabs() {
  one("#tabs").innerHTML = open.map((p) => `<span class="tab" role="tab" aria-selected="${p === active}"><button type="button" data-do="open:${esc(p)}">${ICON.file}${esc(p.split("/").pop())}${dirty.has(p) ? '<i class="dirty" title="Unsaved"></i>' : ""}</button><button type="button" class="tx" data-do="closetab:${esc(p)}" aria-label="Close ${esc(p)}">${ICON.x}</button></span>`).join("");
}
function drawTree() {
  const q = one("#tfilter").value.trim().toLowerCase(), rows = [], seen = new Set();
  const paths = [...F.keys()].filter((p) => !q || p.toLowerCase().includes(q));
  const folders = new Set([...dirs]); for (const p of F.keys()) { const a = p.split("/").slice(0, -1); a.forEach((_, n) => folders.add(a.slice(0, n + 1).join("/"))); }
  const walk = (dir, depth) => {
    for (const d of [...folders].filter((f) => f.split("/").slice(0, -1).join("/") === dir).sort()) {
      if (q && !paths.some((p) => p.startsWith(d + "/"))) continue;
      rows.push(`<li><button type="button" class="row dir" style="--d:${depth}" data-do="fold:${esc(d)}" aria-expanded="${!shut.has(d)}">${ICON.down}${ICON.folder}<span>${esc(d.split("/").pop())}</span></button></li>`);
      if (!shut.has(d) || q) walk(d, depth + 1);
    }
    for (const p of paths.filter((f) => f.split("/").slice(0, -1).join("/") === dir).sort()) {
      if (seen.has(p)) continue; seen.add(p);
      rows.push(`<li><button type="button" class="row" style="--d:${depth}" data-do="open:${esc(p)}" aria-current="${p === active}">${ICON.file}<span>${esc(p.split("/").pop())}</span>${dirty.has(p) ? '<i class="dirty"></i>' : ""}</button><button type="button" class="rowm" data-do="filemenu:${esc(p)}" aria-label="Options for ${esc(p)}">${ICON.more}</button></li>`);
    }
  };
  walk("", 0);
  one("#tree").innerHTML = rows.join("") || '<li class="hint">No file matches.</li>';
  one("#recent-files").innerHTML = !q && recent.length > 1 ? "<small>Recent</small>" + recent.filter((p) => F.has(p)).slice(0, 3).map((p) => `<button type="button" class="chip" data-do="open:${esc(p)}">${esc(p.split("/").pop())}</button>`).join("") : "";
}
one("#tfilter").addEventListener("input", drawTree);
function addFile(path, text = "") { if (F.has(path)) return toast("A file with that name already exists"); F.set(path, text); saved.set(path, text); openFile(path); gitDraw(); toast("Created " + path); }
one("#upl").addEventListener("change", async (e) => { for (const f of e.target.files) { if (f.size > 300000) { toast(f.name + " is too large for this preview"); continue; } addFile(f.name, await f.text()); } e.target.value = ""; });

// ---- Problems ----
let problems = [];
function lint() {
  problems = [];
  for (const [p, src] of F) {
    try { if (ext(p) === "json") JSON.parse(src); if (ext(p) === "js" && !/^\s*(import|export)\b/m.test(src)) new Function(src); }
    catch (x) { const m = /position (\d+)/.exec(x.message), line = m ? src.slice(0, +m[1]).split("\n").length : 1; problems.push({ p, line, msg: x.message }); }
  }
  one("#prob-n").textContent = one("#sb-prob").textContent = problems.length; one("#prob-n").classList.toggle("bad", !!problems.length);
  one("#p-prob").innerHTML = problems.length ? problems.map((x) => `<button type="button" class="prob" data-do="goto:${x.line}:${esc(x.p)}">${ICON.alert}<b>${esc(x.p)}</b><span>${esc(x.msg)}</span></button>`).join("") : '<p class="ok-line">No problems in this project.</p>';
}

// ---- Run, console, preview ----
function buildDoc() {
  const entry = F.has("index.html") ? "index.html" : ext(active || "") === "html" ? active : null;
  if (!entry) return null;
  const hook = `<script>(()=>{const s=(t,a)=>parent.postMessage({kp:1,t,m:a.map(x=>{try{return typeof x==="string"?x:JSON.stringify(x)}catch{return String(x)}}).join(" ")},"*");for(const t of["log","warn","error","info"]){const o=console[t];console[t]=(...a)=>{s(t,a);o.apply(console,a)}}addEventListener("error",e=>s("error",[e.message+(e.lineno?" (line "+e.lineno+")":"")]))})()<\/script>`;
  return hook + F.get(entry).replace(/<link[^>]+href="([^"]+\.css)"[^>]*>/g, (m, p) => (F.has(p) ? `<style>${F.get(p)}</style>` : m)).replace(/<script[^>]+src="([^"]+)"[^>]*><\/script>/g, (m, p) => (F.has(p) ? `<script>${F.get(p)}<\/script>` : m));
}
function out(html) { one("#p-out").innerHTML = html; }
function drawCon() {
  one("#p-con").innerHTML = logs.length ? logs.map((l) => `<p class="con-${l.t}"><span class="c-dim">${l.t}</span> ${esc(l.m)}</p>`).join("") : '<p class="muted">Nothing logged yet.</p>';
  const n = one("#con-n"); n.textContent = logs.length; n.hidden = !logs.length; n.classList.toggle("bad", logs.some((l) => l.t === "error"));
  one("#p-con").scrollTop = 1e6;
}
addEventListener("message", (e) => { if (!e.data || !e.data.kp || !frame || e.source !== frame.contentWindow) return; logs.push({ t: e.data.t, m: e.data.m }); drawCon(); if (e.data.t === "error") { one("#run-status").textContent = "Error"; ptab("con"); } });
function run() {
  if (ext(active || "") === "py") { out('<p class="muted">Design preview: the real app runs Python in the browser and prints the result here.</p>'); return ptab("out"); }
  const doc = buildDoc();
  if (!doc) { out('<p class="con-error">Nothing to run. Add an index.html file.</p>'); return ptab("out"); }
  logs.length = 0; drawCon(); stop(true);
  frame = document.createElement("iframe"); frame.setAttribute("sandbox", "allow-scripts"); frame.title = "Preview"; frame.srcdoc = doc;
  one("#pv-body").replaceChildren(frame); dev(one("#pv-body").dataset.dev || "fit");
  out(`<p><span class="c-dim">▶</span> Running index.html</p><p class="ok-line">Opened in Preview at ${new Date().toLocaleTimeString("en-GB")}.</p>`);
  one("#run-status").textContent = "Running"; ide.dataset.panel = "1"; right("preview"); if (narrow.matches) pane("preview");
}
function stop(quiet) { if (frame) { frame.remove(); frame = null; if (!quiet) { one("#pv-body").innerHTML = '<p class="muted">Stopped. Press Run to start again.</p>'; one("#run-status").textContent = "Stopped"; } } }
const DEV = { fit: null, phone: [390, 844], tablet: [820, 1180], desktop: [1280, 800] };
function dev(k, turn) {
  const box = one("#pv-body"); if (turn) box.dataset.land = box.dataset.land ? "" : "1"; box.dataset.dev = k;
  for (const b of all("[data-dev]")) b.setAttribute("aria-pressed", b.dataset.dev === k);
  one("#rot").hidden = k === "fit" || k === "desktop"; let d = DEV[k]; if (d && box.dataset.land && !one("#rot").hidden) d = [d[1], d[0]];
  one("#dvsize").textContent = d ? `${d[0]} × ${d[1]}` : "";
  if (!frame) return;
  if (!d) { frame.style.cssText = ""; return; }
  const z = Math.min(1, (box.clientWidth - 24) / d[0], (box.clientHeight - 24) / d[1]);
  frame.style.cssText = `width:${d[0]}px;height:${d[1]}px;flex:none;transform:scale(${z});margin:${-(d[1] * (1 - z)) / 2}px ${-(d[0] * (1 - z)) / 2}px;border:1px solid var(--line-hi);border-radius:14px`;
  one("#dvsize").textContent += z < 1 ? ` · ${Math.round(z * 100)}%` : "";
}

// ---- Panels ----
function ptab(name) { ide.dataset.panel = "1"; for (const b of all("[data-ptab]")) b.setAttribute("aria-pressed", b.dataset.ptab === name); for (const p of all("[data-pbody]")) p.hidden = p.dataset.pbody !== name; if (name === "term") one("#term-i").focus({ preventScroll: true }); if (narrow.matches) pane("code"); tg(); }
function right(name) {
  ide.dataset.right = name; ide.classList.remove("prev-full");
  for (const p of all("[data-right-panel]")) p.hidden = p.dataset.rightPanel !== name;
  one("#split").setAttribute("aria-pressed", name === "preview"); tg(); render();
}
function left(name) {
  if (!narrow.matches && ide.dataset.left === name && ide.dataset.files) { ide.dataset.files = ""; tg(); return render(); }
  ide.dataset.left = name; ide.dataset.files = "1";
  for (const v of all("[data-view]")) v.hidden = v.dataset.view !== name;
  for (const b of all('[data-do^="left:"]')) b.setAttribute("aria-pressed", b.dataset.do === "left:" + name);
  if (narrow.matches) pane("files", true); if (name === "history") histDraw(); if (name === "git") gitDraw(); if (name === "search") one("#gf-q").focus();
  tg(); render();
}
function pane(name, keep) {
  ide.dataset.pane = name; for (const b of all("[data-pane-btn]")) b.setAttribute("aria-pressed", b.dataset.paneBtn === name);
  if (name === "ai") right("ai"); if (name === "preview") { if (!frame) run(); else right("preview"); }
  if (name === "files" && !keep) left(ide.dataset.left); render();
}
function tg() { one("#tg-files").setAttribute("aria-pressed", !!ide.dataset.files); one("#tg-panel").setAttribute("aria-pressed", !!ide.dataset.panel); one("#tg-right").setAttribute("aria-pressed", !!ide.dataset.right); }

// ---- Terminal ----
function term(text, cls) { const o = one("#term-o"), s = document.createElement("span"); if (cls) s.className = cls; s.textContent = text + "\n"; o.append(s); o.parentElement.scrollTop = 1e6; }
one("#term-f").addEventListener("submit", (e) => {
  e.preventDefault(); const cmd = one("#term-i").value.trim(); if (!cmd) return; one("#term-i").value = ""; term("$ " + cmd, "c-dim");
  const [a, b, c] = cmd.split(/\s+/);
  if (a === "help") term("ls            list the files\ncat <file>    print a file\nnode --check <file>   check a JS file\nclear         empty this window\nThe real app also runs npm and node here, or bash on Kyber Cloud.");
  else if (a === "ls") term([...F.keys()].sort().join("\n"));
  else if (a === "cat") term(F.has(b) ? F.get(b) : "cat: " + b + ": No such file", F.has(b) ? "" : "con-error");
  else if (a === "clear") one("#term-o").textContent = "";
  else if (a === "node" && b === "--check") { if (!F.has(c)) return term("Cannot find " + c, "con-error"); try { new Function(F.get(c)); term("ok", "ok-line"); } catch (x) { term("SyntaxError: " + x.message, "con-error"); } }
  else term("Design preview: this terminal only knows ls, cat, node --check and clear. Type help.", "c-dim");
});

// ---- Search the project ----
function search() {
  const q = one("#gf-q").value.trim().toLowerCase(), box = one("#gf-out"); one("#gf-go").disabled = !q;
  if (!q) { box.innerHTML = '<p class="hint">Type a word to search every file.</p>'; return; }
  const hits = [];
  for (const [p, src] of F) src.split("\n").forEach((l, n) => { if (hits.length < 80 && l.toLowerCase().includes(q)) hits.push([p, n + 1, l.trim()]); });
  box.innerHTML = hits.length ? `<p class="hint">${hits.length} result${hits.length > 1 ? "s" : ""}</p>` + hits.map(([p, n, l]) => `<button type="button" class="hit" data-do="goto:${n}:${esc(p)}"><b>${esc(p)}:${n}</b><span>${esc(l.slice(0, 90))}</span></button>`).join("") : '<p class="hint">Nothing found.</p>';
}
one("#gf-q").addEventListener("input", search);

// ---- Git and history ----
function gitDraw() {
  const changed = [...F.keys()].filter((p) => F.get(p) !== base.get(p)).concat([...base.keys()].filter((p) => !F.has(p)));
  one("#git-n").textContent = changed.length;
  one("#git-files").innerHTML = changed.length ? changed.map((p) => `<li><button type="button" data-do="open:${esc(p)}">${ICON.file}<span>${esc(p)}</span><b class="${base.has(p) ? (F.has(p) ? "mod" : "del") : "add"}">${base.has(p) ? (F.has(p) ? "M" : "D") : "A"}</b></button></li>`).join("") : '<li class="hint">No changes since the last push.</li>';
}
function histDraw() {
  one("#hist").innerHTML = snaps.map((s, n) => `<li><span><b>${esc(s.t)}</b><small>${s.at.toLocaleTimeString("en-GB")} · ${s.files.size} files</small></span><button type="button" class="chip" data-do="restore:${n}">Restore</button></li>`).reverse().join("");
}

// ---- Sheets ----
const dlg = one("#sheet");
const INIT = {
  quick(b) {
    const draw = () => { const q = one("#q-in", b).value.trim().toLowerCase(); one("#q-out", b).innerHTML = [...F.keys()].filter((p) => !q || p.toLowerCase().includes(q)).sort().map((p) => `<button type="button" class="opt slim" data-do="open:${esc(p)}">${ICON.file}<span><b>${esc(p)}</b></span></button>`).join("") || '<p class="hint">No file matches.</p>'; };
    one("#q-in", b).addEventListener("input", draw); one("#q-in", b).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); one("#q-out .opt", b)?.click(); } }); draw();
  },
  settings(b) {
    const fs = one("#fs", b); fs.value = parseInt(getComputedStyle(ide).getPropertyValue("--efs")) || 13; one("#fs-v", b).textContent = fs.value + "px";
    fs.addEventListener("input", () => { ide.style.setProperty("--efs", fs.value + "px"); one("#fs-v", b).textContent = fs.value + "px"; render(); });
    one("#set-wrap", b).checked = ide.classList.contains("softwrap"); one("#set-wrap", b).addEventListener("change", () => DO.wrap());
    one("#set-ghost", b).checked = one("#ghost").getAttribute("aria-pressed") === "true"; one("#set-ghost", b).addEventListener("change", () => DO.ghost());
  },
  new(b, arg) {
    let kind = arg === "dir" ? "dir" : "file", dir = "";
    const name = one("#new-name", b), go = one("#f-new button", b);
    const kinds = () => { for (const k of all("[data-kind]", b)) k.setAttribute("aria-pressed", k.dataset.kind === kind); one("#new-ext", b).hidden = kind === "dir"; name.placeholder = kind === "dir" ? "Folder name, for example assets" : "File name, for example app.js"; };
    for (const k of all("[data-kind]", b)) k.addEventListener("click", () => { kind = k.dataset.kind; kinds(); name.focus(); });
    name.addEventListener("input", () => (go.disabled = !name.value.trim()));
    for (const x of all("[data-ext]", b)) x.addEventListener("click", () => { name.value = (name.value.replace(/\.[^.]*$/, "") || "untitled") + "." + x.dataset.ext; go.disabled = false; name.focus(); });
    const folders = ["", ...new Set([...dirs, ...[...F.keys()].filter((p) => p.includes("/")).map((p) => p.split("/").slice(0, -1).join("/"))])];
    one("#new-dir", b).innerHTML = folders.map((d, n) => `<button type="button" class="chip" data-dir="${esc(d)}" aria-pressed="${!n}">${d ? esc(d) : "Project (top)"}</button>`).join("");
    for (const d of all("[data-dir]", b)) d.addEventListener("click", () => { dir = d.dataset.dir; for (const o of all("[data-dir]", b)) o.setAttribute("aria-pressed", o === d); });
    one("#f-new", b).addEventListener("submit", (e) => { e.preventDefault(); const n = name.value.trim().replace(/^\/+|\/+$/g, ""); if (!n) return; const path = (dir ? dir + "/" : "") + n; dlg.close(); if (kind === "dir") { dirs.add(path); drawTree(); toast("Created folder " + path); } else addFile(path); });
    kinds();
  },
  file(b) {
    one("#sheet-t").textContent = sheetFile; const name = one("#ren-name", b); name.value = sheetFile;
    one("#f-ren", b).addEventListener("submit", (e) => { e.preventDefault(); const to = name.value.trim(); if (!to || to === sheetFile) return dlg.close(); if (F.has(to)) return toast("A file with that name already exists"); F.set(to, F.get(sheetFile)); saved.set(to, saved.get(sheetFile) ?? ""); const was = sheetFile; drop(was); open = open.map((p) => (p === was ? to : p)); dlg.close(); openFile(to); toast("Renamed to " + to); });
  },
  skills(b) { pick(b, "#f-skills", "sk", skills, (v) => { skills = v; flags(); toast(v.length ? "Skills on: " + v.join(", ") : "No skills on"); }); },
  mcp(b) { pick(b, "#f-mcp", "mc", mcps, (v) => { mcps = v; flags(); toast(v.length ? "Connected: " + v.join(", ") : "No MCP server connected"); }); },
  rules(b) { one("#rules-t", b).value = rules; one("#f-rules", b).addEventListener("submit", (e) => { e.preventDefault(); rules = one("#rules-t", b).value; dlg.close(); toast("Project rules saved"); }); },
  team(b) { for (const s of all(".seg button", b)) s.addEventListener("click", () => { for (const o of all(".seg button", b)) o.setAttribute("aria-pressed", o === s); }); one("#f-team", b).addEventListener("submit", (e) => { e.preventDefault(); dlg.close(); preview("the real app shows the lead's plan here for you to confirm"); }); },
  publish(b) { one("#f-pub", b).addEventListener("submit", (e) => { e.preventDefault(); const n = one("#pub-name", b).value.trim() || "pomodoro"; dlg.close(); preview("the real app publishes to " + n + ".kyber.site"); }); },
  repo(b) { one("#f-repo", b).addEventListener("submit", (e) => { e.preventDefault(); const r = one("#repo-in", b).value.trim().replace(/^https?:\/\/github\.com\//, ""); if (!r) return; one("#repo-label").textContent = r + " · " + (one("#repo-br", b).value.trim() || "main"); dlg.close(); }); },
  projects(b) { one("#pj-q", b).addEventListener("input", (e) => { const q = e.target.value.trim().toLowerCase(); for (const o of all("#pj-out .opt", b)) o.hidden = !o.textContent.toLowerCase().includes(q); }); },
  tools(b) { one("#opt-agent", b).setAttribute("aria-pressed", agent); },
  model(b) { for (const o of all("[data-do]", b)) o.setAttribute("aria-pressed", o.dataset.do === "model:" + one("[data-model-label]").textContent); },
  effort(b) { for (const o of all("[data-do]", b)) o.setAttribute("aria-pressed", o.dataset.do === "effort:" + one("[data-effort-label]").textContent); },
};
function pick(b, form, name, cur, done) {
  for (const c of all(`[name=${name}]`, b)) { c.checked = cur.includes(c.value); c.addEventListener("change", () => { if (all(`[name=${name}]:checked`, b).length > 3) { c.checked = false; toast("Up to 3 at a time"); } }); }
  one(form, b).addEventListener("submit", (e) => { e.preventDefault(); done([...all(`[name=${name}]:checked`, b)].map((c) => c.value)); dlg.close(); });
}
function sheet(name, arg) {
  const t = one("#s-" + name); if (!t) return;
  one("#sheet-t").innerHTML = t.dataset.title; const b = one("#sheet-b"); b.replaceChildren(t.content.cloneNode(true)); dlg.dataset.name = name;
  if (dlg.open) dlg.close(); dlg.showModal(); INIT[name]?.(b, arg); (one("input:not([type=checkbox]):not([type=range]), textarea", b) || one("#sheet-x")).focus();
}
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
function drop(path) { F.delete(path); saved.delete(path); dirty.delete(path); if (open.includes(path)) closeTab(path); drawTree(); status(); }

// ---- AI panel ----
function flags() {
  const html = (agent ? `<button type="button" class="flag on" data-do="agentmode" title="Agent mode is on: up to 20 rounds per message. Click to turn off">${ICON.agent}Agent ON</button>` : "")
    + skills.map((s) => `<button type="button" class="flag" data-do="unskill:${esc(s)}">${ICON.spark}${esc(s)}${ICON.x}</button>`).join("") + mcps.map((s) => `<button type="button" class="flag" data-do="unmcp:${esc(s)}">${ICON.server}${esc(s)}${ICON.x}</button>`).join("");
  for (const f of all(".flags")) f.innerHTML = html;
}
function say(html, who = "answer") { const el = document.createElement(who === "answer" ? "article" : "div"); el.className = who; el.innerHTML = html; one("#ai-scroll").append(el); one("#ai-scroll").scrollTop = 1e6; return el; }
function aiSend(text, note) {
  say(`<p>${esc(text)}</p>` + (atts.length ? `<p class="att-line">${atts.map((a) => esc(a)).join(", ")}</p>` : ""), "bubble"); atts.length = 0; attDraw();
  say(`<p>${note || "This is a design preview, so the AI did not run. In the real app it reads the files, edits them, runs the project and reports each step here."}</p><p class="use">${esc(one("[data-model-label]").textContent)} · ${esc(one("[data-effort-label]").textContent)}${agent ? " · Agent" : ""}</p>`);
  right("ai"); if (narrow.matches && ide.dataset.pane !== "ai") pane("ai");
}
const ai = one("#ai-input"), atts = [];
function attDraw() { const a = one("#atts"); a.hidden = !atts.length; a.innerHTML = atts.map((n, k) => `<span class="flag">${ICON.clip}${esc(n)}<button type="button" data-do="unatt:${k}" aria-label="Remove ${esc(n)}">${ICON.x}</button></span>`).join(""); }
one("#att").addEventListener("change", (e) => { for (const f of e.target.files) atts.push(f.name); e.target.value = ""; attDraw(); });
ai.addEventListener("input", () => { ai.style.height = "auto"; ai.style.height = Math.min(ai.scrollHeight, 160) + "px"; one("#ai-send").disabled = !ai.value.trim(); });
ai.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); one("#ai-form").requestSubmit(); } });
one("#ai-form").addEventListener("submit", (e) => { e.preventDefault(); const text = ai.value.trim(); if (!text) return; ai.value = ""; ai.dispatchEvent(new Event("input")); aiSend(text); });
one("#cmdbar").addEventListener("submit", (e) => { e.preventDefault(); const v = one("#cmdi").value.trim(); if (!v) return; one("#cmdi").value = ""; aiSend(`In ${active || "this project"}: ${v}`); });
function compose(text) { right("ai"); if (narrow.matches) pane("ai"); ai.value = text; ai.dispatchEvent(new Event("input")); ai.focus(); }

// ---- Find in file ----
one("#findbar").addEventListener("submit", (e) => {
  e.preventDefault(); const q = one("#find-q").value; if (!q) return;
  const src = ta.value.toLowerCase(), n = src.split(q.toLowerCase()).length - 1; let at = src.indexOf(q.toLowerCase(), ta.selectionEnd); if (at < 0) at = src.indexOf(q.toLowerCase());
  one("#find-n").textContent = n ? `${src.slice(0, at).split(q.toLowerCase()).length} of ${n}` : "No match"; if (at < 0) return;
  ta.focus(); ta.setSelectionRange(at, at + q.length); ta.scrollTop = Math.max(0, (ta.value.slice(0, at).split("\n").length - 4) * parseFloat(getComputedStyle(ta).lineHeight)); pos(); one("#find-q").focus();
});

// ---- Actions ----
const OLD = "  left = resting ? REST : WORK;", NEW = "  // A longer rest after every fourth round\n  const rest = rounds % 4 === 0 ? LONG_REST : REST;\n  left = resting ? rest : WORK;";
const DO = {
  close: () => dlg.close(),
  sheet: (v) => sheet(v),
  open: (v) => { if (dlg.open) dlg.close(); if (body.dataset.state !== "ide") setState("ide"); openFile(v); if (narrow.matches) pane("code"); },
  closetab: (v) => closeTab(v),
  fold: (v) => { shut[shut.has(v) ? "delete" : "add"](v); drawTree(); },
  filemenu: (v) => { sheetFile = v; sheet("file"); },
  dup: () => { const p = sheetFile, at = p.lastIndexOf("."), to = at > 0 ? p.slice(0, at) + "-copy" + p.slice(at) : p + "-copy"; dlg.close(); addFile(to, F.get(p)); },
  del: () => { const p = sheetFile; dlg.close(); drop(p); toast("Deleted " + p + ". History can bring it back."); },
  newfile: () => sheet("new"), newfolder: () => sheet("new", "dir"),
  upload: () => { if (dlg.open) dlg.close(); one("#upl").click(); },
  zipin: () => preview("the real app unpacks a zip into the project"),
  zipout: () => preview("the real app downloads every file as a zip"),
  left: (v) => { if (dlg.open) dlg.close(); left(v); },
  right: (v) => { if (v === "preview" && !frame) return run(); right(v); },
  pane: (v) => pane(v),
  toggle: (v) => { const k = v === "panel" ? "panel" : v; ide.dataset[k] = ide.dataset[k] ? "" : k === "right" ? "ai" : "1"; if (k === "right") right(ide.dataset.right); tg(); render(); },
  ptab: (v) => ptab(v),
  run, stop: () => stop(),
  clear: () => { logs.length = 0; drawCon(); out('<p class="muted">Press Run to see the result.</p>'); one("#term-o").textContent = ""; one("#run-status").textContent = ""; },
  dev: (v) => dev(v), rotate: () => dev(one("#pv-body").dataset.dev, true),
  prevfull: () => { ide.classList.toggle("prev-full"); setTimeout(() => dev(one("#pv-body").dataset.dev || "fit"), 30); },
  split: () => { if (ide.dataset.right === "preview") right("ai"); else run(); },
  undo: () => { ta.focus(); document.execCommand("undo"); }, redo: () => { ta.focus(); document.execCommand("redo"); },
  find: () => { const f = one("#findbar"); f.hidden = false; const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd); if (sel && !sel.includes("\n")) one("#find-q").value = sel; one("#find-q").focus(); one("#find-q").select(); render(); },
  findclose: () => { one("#findbar").hidden = true; ta.focus(); render(); },
  format: () => { if (!active) return; const next = ta.value.split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").replace(/\n*$/, "\n"); if (next !== ta.value) { ta.value = next; edited(); } toast("Tidied spaces. The real app formats with Prettier."); },
  wrap: () => { const on = ide.classList.toggle("softwrap"); one("#wrap").setAttribute("aria-pressed", on); render(); },
  ghost: () => { const b = one("#ghost"), on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); toast(on ? "AI suggest on. The real app proposes code while you type." : "AI suggest off"); },
  save: () => { if (!dirty.size) return; const names = [...dirty]; for (const p of names) saved.set(p, F.get(p)); dirty.clear(); snaps.push({ t: "Saved " + names.join(", "), at: new Date(), files: new Map(F) }); status(); drawTabs(); drawTree(); lint(); if (ide.dataset.left === "history") histDraw(); toast("Saved"); },
  restore: (v) => { const s = snaps[+v]; for (const p of [...F.keys()]) if (!s.files.has(p)) drop(p); for (const [p, c] of s.files) { F.set(p, c); saved.set(p, c); } dirty.clear(); if (active && F.has(active)) openFile(active); else openFile([...F.keys()][0]); status(); lint(); toast("Restored: " + s.t); },
  goto: (v) => { const [n, p] = v.split(/:(.*)/); if (dlg.open) dlg.close(); gotoLine(p, +n); if (narrow.matches) pane("code"); },
  replaceall: () => {
    const q = one("#gf-q").value.trim(), rep = one("#gf-r").value; if (!q) return; const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"); let n = 0, files = 0;
    for (const [p, src] of F) { const c = (src.match(re) || []).length; if (c) { n += c; files++; } }
    if (!n) return toast("Nothing found"); if (!confirm(`Replace "${q}" with "${rep}" in ${n} place${n > 1 ? "s" : ""} across ${files} file${files > 1 ? "s" : ""}?`)) return;
    for (const [p, src] of F) { const next = src.replace(re, () => rep); if (next !== src) { F.set(p, next); dirty.add(p); } }
    if (active) { ta.value = F.get(active); render(); } hlOn = false; status(); drawTabs(); drawTree(); search(); lint(); toast(`Replaced ${n} place${n > 1 ? "s" : ""}`);
  },
  gitpush: () => { if (!one("#git-n").textContent.trim() || one("#git-n").textContent === "0") return toast("Nothing to commit"); if (dirty.size) return toast("Save your files first"); if (!one("#git-msg").value.trim()) { one("#git-msg").focus(); return toast("Write a commit message"); } for (const p of [...base.keys()]) base.delete(p); for (const [p, c] of F) base.set(p, c); one("#git-msg").value = ""; gitDraw(); preview("the real app pushes this commit to " + one("#git-branch").value); },
  gitpr: () => preview("the real app opens a pull request on GitHub"),
  gitbranch: () => { const n = prompt("New branch name"); if (!n) return; const o = new Option(n.trim().replace(/\s+/g, "-")); one("#git-branch").add(o); one("#git-branch").value = o.value; one("#git-branch").dispatchEvent(new Event("change")); },
  gitoff: () => preview("the real app disconnects the repo from this project"),
  agentmode: () => { agent = !agent; flags(); const o = one("#opt-agent"); if (o) o.setAttribute("aria-pressed", agent); toast(agent ? "Agent mode on: up to 20 rounds per message" : "Agent mode off"); },
  unskill: (v) => { skills = skills.filter((s) => s !== v); flags(); }, unmcp: (v) => { mcps = mcps.filter((s) => s !== v); flags(); },
  unatt: (v) => { atts.splice(+v, 1); attDraw(); }, attach: () => one("#att").click(),
  model: (v, b) => { for (const l of all("[data-model-label]")) { l.textContent = v; l.previousElementSibling.outerHTML = one(".vlogo", b).outerHTML; } dlg.close(); },
  effort: (v) => { for (const l of all("[data-effort-label]")) l.textContent = v; dlg.close(); },
  look: () => { dlg.close(); run(); right("ai"); aiSend("Look at the result and check it.", "Design preview: the real app takes a screenshot of the running project and the AI checks it for layout and script errors."); },
  auditfix: () => { dlg.close(); compose("Fix these audit findings:\n- add a meta description\n- raise the contrast of the pressed Start button\n- announce the timer text to screen readers"); },
  exporthtml: () => { const doc = buildDoc(); dlg.close(); if (!doc) return toast("Needs an index.html file"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([doc.replace(/^<script>[\s\S]*?<\/script>/, "")], { type: "text/html" })); a.download = "pomodoro.html"; a.click(); toast("Exported pomodoro.html"); },
  openterm: () => { dlg.close(); ptab("term"); },
  local: () => { dlg.close(); preview("linking a folder works in the desktop app only"); },
  newchat: () => { one("#ai-scroll").innerHTML = '<p class="empty">New chat. The AI still sees the project files and rules.</p>'; },
  revert: () => { if (dlg.open) dlg.close(); const src = F.get("app.js") || ""; if (!src.includes(NEW)) return toast("app.js has changed since, so this cannot be undone here"); F.set("app.js", src.replace(NEW, OLD)); dirty.add("app.js"); hlOn = false; openFile("app.js"); status(); lint(); one("#chg-st").textContent = "Undone"; one("#revert").disabled = true; toast("Change undone in app.js. Save to keep it."); },
  askai: () => { const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd); if (!sel) return compose(`About ${active}: `); const l1 = ta.value.slice(0, ta.selectionStart).split("\n").length, l2 = l1 + sel.split("\n").length - 1; compose(`From ${active}, line${l2 > l1 ? "s " + l1 + " to " + l2 : " " + l1}:\n${sel}\n\nPlease `); },
  empty: () => { setState("ide"); toast("Opened the sample project. The real app opens an empty editor."); },
  project: () => { dlg.close(); setState("ide"); },
  norepo: () => { one("#repo-label").textContent = "Start from a GitHub repo"; dlg.close(); },
  quick: () => sheet("quick"),
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]"); if (!b || b.disabled) return; if (b.tagName === "A") e.preventDefault();
  const [k, v] = b.dataset.do.split(/:(.*)/); DO[k]?.(v ?? "", b);
});
one(".mkeys").addEventListener("click", (e) => { const b = e.target.closest("[data-ins]"); if (b) insert(b.dataset.ins, +b.dataset.off); });
one("#git-branch").addEventListener("change", (e) => { one("#sb-branch").textContent = one("#bar-branch").textContent = e.target.value; });
new ResizeObserver(() => { if (body.dataset.state === "ide") render(); }).observe(one("#editor"));

openFile("app.js"); flags(); status(); lint(); drawCon(); tg(); for (const b of all('[data-do="left:explorer"]')) b.setAttribute("aria-pressed", "true");
setState(location.hash === "#ide" ? "ide" : "home");
'''
ICONS = {'file': x('file'), 'x': i('x'), 'folder': i('folder'), 'down': i('down', 'chev'), 'more': x('more'), 'alert': x('alert'), 'spark': x('spark'), 'server': x('server'), 'agent': i('agent'), 'clip': x('clip')}
JS = JS.replace('__FILES__', json.dumps(FILES).replace('</', '<\\/')).replace('__HL__', str(HL_FROM)).replace('__ICON__', json.dumps(ICONS).replace('</', '<\\/'))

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
    <a class="ib sm back ide-only" href="#" data-set="home" aria-label="Back to projects" hidden>{i('down')}</a>
    <b class="crumb" id="crumb">Code</b>
    <span class="save-st ide-only" id="status" hidden>Saved</span>
    <span class="grow"></span>
    <button type="button" class="cmdk ide-only" data-do="quick" title="Find a file (Ctrl+P)" hidden>{i('search')}<span>Find a file</span><kbd>Ctrl P</kbd></button>
    <span class="grow"></span>
    <span class="tgs ide-only" hidden>{ib('toggle:files', x('pl'), 'Show or hide the file panel', 'id="tg-files" aria-pressed="true"')}{ib('toggle:panel', x('pb'), 'Show or hide the run panel', 'id="tg-panel" aria-pressed="true"')}{ib('toggle:right', x('pr'), 'Show or hide the AI panel', 'id="tg-right" aria-pressed="true"')}</span>
    <button type="button" class="barbtn ide-only" data-do="left:git" hidden>{x('branch')}<span id="bar-branch">main</span></button>
    <button type="button" class="barbtn ide-only" data-do="sheet:publish" title="Publish as a website anyone can open" hidden>{i('globe')}<span>Publish</span></button>
    <button type="button" class="btn primary small ide-only" id="run" data-do="run" title="Run (Ctrl+Enter)" hidden>{x('play')}Run</button>
    {ib('sheet:more', x('more'), 'Project menu', 'hidden', 'ib ide-only')}
    <button type="button" class="barbtn home-only" data-do="sheet:limit">Limit 8%</button>
    <div class="preview-seg" role="group" aria-label="Design preview: screen"><button type="button" data-set="home" aria-pressed="true">Start</button><button type="button" data-set="ide" aria-pressed="false">Editor</button></div>
    <button type="button" class="ib" id="theme" aria-label="Use dark theme">{i('moon')}</button>
  </header>
  {HOME}
  {IDE}
</div>
<dialog class="dlg" id="sheet" aria-labelledby="sheet-t"><header><b id="sheet-t"></b><button type="button" class="ib sm" id="sheet-x" data-do="close" aria-label="Close">{i('x')}</button></header><div id="sheet-b"></div></dialog>
<div class="toast" id="toast" role="status" hidden></div>
{SHEETS}
<script>{JS}</script>
</body>
</html>
'''
(HERE / 'code.html').write_text(PAGE)
print('built 6: code.html')
