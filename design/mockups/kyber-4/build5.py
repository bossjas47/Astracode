#!/usr/bin/env python3
"""Chat page: sidebar, conversation, composer, model picker and canvas. Full-screen app layout."""
import json, pathlib
import build as B

HERE = pathlib.Path(__file__).parent
CSS = (HERE / 'extra5.css').read_text()


def ico(d, cls=''):
    return f'<svg class="icon {cls}" viewBox="0 0 24 24" aria-hidden="true">{d}</svg>'


I = {
    'side': '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
    'search': '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    'new': '<path d="M20 12.5V17a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h4.5"/><path d="m10 14 .6-3.1 7.2-7.2a1.800 1.800 0 0 1 2.500 2.500l-7.200 7.200z"/>',
    'msg': '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.500 2.500 0 0 1 20 6.500v8a2.500 2.500 0 0 1-2.500 2.500H10l-4.500 3.500V17A1.500 1.500 0 0 1 4 15.500z"/>',
    'code': '<path d="m8.5 7.5-4.5 4.5 4.500 4.500M15.500 7.500l4.500 4.500-4.500 4.500"/>',
    'folder': '<path d="M3.5 7.5a3 3 0 0 1 3-3h2.600a2 2 0 0 1 1.500.700l1.300 1.600h5.600a3 3 0 0 1 3 3v6.700a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3z"/>',
    'braces': '<path d="M8.5 4C6.6 4 6 5 6 6.800v2.400c0 1.400-.700 2.300-2 2.800 1.300.500 2 1.400 2 2.800v2.400C6 19 6.600 20 8.500 20M15.500 4c1.900 0 2.500 1 2.500 2.800v2.400c0 1.400.700 2.300 2 2.800-1.300.500-2 1.400-2 2.800v2.400c0 1.800-.600 2.800-2.500 2.800"/>',
    'download': '<path d="M12 4v10.500"/><path d="m7.500 10 4.500 4.500 4.500-4.500"/><path d="M5 16v1a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-1"/>',
    'layers': '<path d="m12 4 8.500 4.300L12 12.600 3.500 8.300z"/><path d="m3.500 12.300 8.500 4.300 8.500-4.300"/><path d="m3.500 16 8.500 4.300 8.500-4.300"/>',
    'pin': '<path d="M12 16v4.500"/><path d="M8.500 4h7l-1 5.200 3 3.800h-11l3-3.800z"/>',
    'gear': '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2.200"/><circle cx="9" cy="16" r="2.200"/>',
    'menu': '<path d="M4 7.500h16M4 12h16M4 16.500h10"/>',
    'down': '<path d="m6.500 9.500 5.500 5.500 5.500-5.500"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'globe': '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.300 2.400 3.500 5.200 3.500 8.500s-1.200 6.100-3.500 8.500c-2.300-2.400-3.500-5.200-3.500-8.500S9.700 5.900 12 3.500z"/>',
    'agent': '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9.500 3v3M14.500 3v3M9.500 18v3M14.500 18v3M3 9.500h3M3 14.500h3M18 9.500h3M18 14.500h3"/>',
    'bulb': '<path d="M9 17.500h6M10 20.500h4"/><path d="M9 14.500c-1.800-1.300-3-3.200-3-5.500a6 6 0 0 1 12 0c0 2.300-1.200 4.200-3 5.500z"/>',
    'mic': '<rect x="8.500" y="3" width="7" height="11.500" rx="3.500"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0"/><path d="M12 18v3"/>',
    'up': '<path d="M12 19V5.500"/><path d="m6.500 11 5.500-5.500 5.500 5.500"/>',
    'stop': '<rect x="7" y="7" width="10" height="10" rx="2.500" fill="currentColor" stroke="none"/>',
    'copy': '<rect x="8.500" y="8.500" width="11.500" height="11.500" rx="3"/><path d="M15.500 5.500V5a1.500 1.500 0 0 0-1.500-1.500H6.500a3 3 0 0 0-3 3V14A1.500 1.500 0 0 0 5 15.500h.500"/>',
    'good': '<path d="M7.500 10.500v9.500"/><path d="M7.500 10.500 11 4a2.300 2.300 0 0 1 2.600 2.800l-.600 3.200h5a2 2 0 0 1 2 2.400l-1.200 5.800a2.200 2.200 0 0 1-2.200 1.800H4.500v-9.500z"/>',
    'bad': '<path d="M16.500 13.500V4"/><path d="M16.500 13.500 13 20a2.300 2.300 0 0 1-2.600-2.800l.600-3.200H6a2 2 0 0 1-2-2.400l1.200-5.800A2.200 2.200 0 0 1 7.400 4h12.100v9.500z"/>',
    'volume': '<path d="M4 9.500v5h3.500l4.500 4V5.500l-4.500 4z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>',
    'retry': '<path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9"/><path d="M19.500 4.500V9H15"/>',
    'x': '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
    'pen': '<path d="M4 20l1-4.200L15.600 5.200a2.300 2.300 0 0 1 3.200 3.200L8.200 19z"/>',
    'clock': '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
    'activity': '<path d="M3.500 12h3.500l2.500-6 5 12 2.500-6h3.500"/>',
    'phone': '<rect x="6.500" y="3" width="11" height="18" rx="3"/><path d="M11 17.500h2"/>',
    'monitor': '<rect x="3" y="4" width="18" height="12.500" rx="3"/><path d="M9 20.500h6M12 16.500v4"/>',
    'moon': '<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>',
    'logout': '<path d="M14 4.500H7.500a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3H14"/><path d="M10.500 12H20M16.500 8.500 20 12l-3.500 3.500"/>',
    'grid': '<rect x="3.500" y="3.500" width="7.500" height="9" rx="2.500"/><rect x="13" y="3.500" width="7.500" height="5" rx="2.500"/><rect x="13" y="11" width="7.500" height="9.500" rx="2.500"/><rect x="3.500" y="15" width="7.500" height="5.500" rx="2.500"/>',
    'cube': '<path d="M12 3.500 4.500 7.500v9L12 20.500l7.500-4v-9z"/><path d="M4.500 7.500 12 11.500l7.500-4M12 11.500v9"/>',
    'canvas': '<rect x="3.500" y="4" width="17" height="16" rx="3.500"/><path d="M12 4v16"/>',
}
i = lambda k, cls='': ico(I[k], cls)

MODELS = [('auto', 'Auto', 'Kyber picks a model for each message', ''), ('ChatGPT 6.2 Sol', 'ChatGPT 6.2 Sol', '', 'openai'), ('ChatGPT 6.1 Sol', 'ChatGPT 6.1 Sol', '', 'openai'), ('ChatGPT 6.2 Astra', 'ChatGPT 6.2 Astra', '', 'openai'),
          ('Claude Sonnet 5.5', 'Claude Sonnet 5.5', '', 'claude'), ('Claude Opus 5.5', 'Claude Opus 5.5', '', 'claude'), ('Gemini 3.8 Flash', 'Gemini 3.8 Flash', '', 'gemini'), ('Gemini 4 Carbon', 'Gemini 4 Carbon', '', 'gemini'),
          ('DeepSeek 4.1 Flash', 'DeepSeek 4.1 Flash', '', 'deepseek'), ('DeepSeek 4 Pro', 'DeepSeek 4 Pro', '', 'deepseek'), ('MiniMax M4', 'MiniMax M4', '', ''), ('GLM 5.4', 'GLM 5.4', '', '')]
EFFORTS = ['Instant', 'Minimal', 'Low', 'Medium', 'High', 'Extra High', 'Max']
SUGGEST = [('pen', 'Write a sales post', 'Help me write a post to sell a product on Facebook. Ask me up to 3 questions about the product first, then write 2 versions.'),
           ('globe', 'Translate or polish text', 'Help me translate or polish some text so it reads naturally. Ask which languages first, then wait for my text.'),
           ('clock', 'Plan this week\'s work', 'Help me plan my work for this week. Ask what I have to get done first.'),
           ('code', 'Build a one-page website', 'Build me a one-page website. Ask what it is for and what style I want first.')]
CHATS = [('Pinned', [('Pomodoro timer app', True)]), ('Recent', [('Debounce a search box', False), ('Sales post for cold brew', False), ('Translate the supplier email', False), ('Plan for week 51', False), ('Unit converter', False)])]


def logo(v):
    return f'<svg class="vlogo" aria-hidden="true"><use href="#{v}"/></svg>' if v else '<span class="vlogo dot" aria-hidden="true"></span>'


def chat_item(t, pinned, current=False):
    cur = ' aria-current="page"' if current else ''
    return f'<a class="chat-item" href="#"{cur} data-chat>{i("pin") if pinned else i("msg")}<span>{t}</span></a>'


side_chats = ''.join(f'<p class="side-sub">{g}</p>' + ''.join(chat_item(t, p, n == 0 and g == 'Pinned') for n, (t, p) in enumerate(items)) for g, items in CHATS)
quick = lambda k, label, sub='': f'<a class="quick" href="#">{i(k)}<span>{label}</span>{f"<small>{sub}</small>" if sub else ""}</a>'
tool = lambda id, k, label: f'<button type="button" class="tool" id="{id}" aria-pressed="false">{i(k)}<span>{label}</span></button>'
act = lambda k, label, extra='': f'<button type="button" class="act" aria-label="{label}" title="{label}" {extra}>{i(k)}</button>'

ACTIONS = f'<div class="acts">{act("copy", "Copy message", "data-copy-msg")}{act("good", "Good answer", "data-rate aria-pressed=false")}{act("bad", "Bad answer", "data-rate aria-pressed=false")}{act("volume", "Read aloud")}{act("retry", "Try again")}'

COMPOSER = f'''
<form class="composer" id="composer">
  <label class="sr-only" for="input">Message</label>
  <textarea id="input" rows="1" placeholder="Ask anything"></textarea>
  <div class="composer-row">
    <button type="button" class="tool round" aria-label="Attach a file" title="Attach a file">{i('plus')}</button>
    {tool('web', 'globe', 'Web search')}
    {tool('agent', 'agent', 'Agent')}
    <div class="menu-wrap">
      <button type="button" class="tool" id="effort-btn" aria-haspopup="listbox" aria-expanded="false">{i('bulb')}<span id="effort-label">Instant</span>{i('down', 'chev')}</button>
      <ul class="pop up" id="effort-list" role="listbox" aria-label="Thinking level" hidden>{''.join(f'<li role="option" tabindex="-1" aria-selected="{"true" if e == "Instant" else "false"}" data-effort="{e}">{e}{"<small>Fastest, uses the least limit</small>" if e == "Instant" else "<small>Uses the most limit</small>" if e == "Max" else ""}</li>' for e in EFFORTS)}</ul>
    </div>
    <span class="grow"></span>
    <button type="button" class="tool round" aria-label="Voice mode" title="Voice mode">{i('mic')}</button>
    <button class="send" id="send" aria-label="Send" disabled>{i('up', 'i-send')}{i('stop', 'i-stop')}</button>
  </div>
</form>'''

PAGE = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fdfcf9">
<title>Chat · Kyber</title>
<meta name="description" content="Kyber chat design preview.">
{B.fonts}
<style>{B.css}
{CSS}</style>
</head>
<body class="chat-app" data-state="new">
<a class="skip" href="#input">Skip to message box</a>
{B.symbols}
<div class="scrim" id="scrim" hidden></div>
<aside class="side" id="side" aria-label="Chats and tools">
  <div class="side-top">
    <a class="brand" href="landing.html" aria-label="Kyber home"><svg class="logo mark" aria-hidden="true"><use href="#mark"/></svg>Kyber</a>
    <button type="button" class="ib" id="search-btn" aria-label="Search chats" aria-expanded="false">{i('search')}</button>
    <button type="button" class="ib" id="side-off" aria-label="Hide sidebar">{i('side')}</button>
  </div>
  <div class="side-search" id="side-search" hidden><label class="sr-only" for="q">Search chats</label><input id="q" type="search" placeholder="Search chats" autocomplete="off"></div>
  <div class="mode" role="group" aria-label="Mode"><button type="button" aria-pressed="true">{i('msg')}Chat</button><button type="button" aria-pressed="false">{i('code')}Code</button></div>
  <nav class="quicks" aria-label="Shortcuts"><a class="quick" href="#" data-new>{i('new')}<span>New chat</span></a>{quick('grid', 'Workspace')}{quick('cube', 'Artifacts')}</nav>
  <div class="side-list" id="side-list">{side_chats}<p class="side-none" id="side-none" hidden>No chat matches.</p></div>
  <div class="menu-wrap me-wrap">
    <div class="pop up me-pop" id="me-pop" role="menu" aria-label="Account" hidden>
      <a class="limit-row" href="account.html#limit" role="menuitem"><span>Limit used this cycle<b>8%</b></span><i style="--p:8"></i></a>
      <a role="menuitem" href="billing.html">{i('layers')}<span>Plans and top-up</span><small>Wallet ฿0</small></a>
      <a role="menuitem" href="developers.html">{i('braces')}<span>Developer API</span></a>
      <a role="menuitem" href="landing.html#desktop">{i('download')}<span>Desktop app</span><small>Windows · Linux</small></a>
      <hr>
      <a role="menuitem" href="account.html">{i('gear')}<span>Settings</span></a>
      <a role="menuitem" href="support.html">{i('msg')}<span>Contact us</span></a>
      <a role="menuitem" href="login.html">{i('logout')}<span>Log out</span></a>
    </div>
    <button type="button" class="me" id="me-btn" aria-haspopup="menu" aria-expanded="false"><span class="avatar" aria-hidden="true">U</span><span><b>uicheck</b><small>Pro · limit 8% used</small></span>{i('down', 'chev')}</button>
  </div>
</aside>

<div class="main">
  <header class="bar">
    <button type="button" class="ib" id="side-on" aria-label="Show sidebar">{i('menu')}</button>
    <div class="menu-wrap">
      <button type="button" class="model-pill" id="model-btn" aria-haspopup="dialog" aria-expanded="false"><span id="model-logo">{logo('')}</span><span id="model-name">Auto</span>{i('down', 'chev')}</button>
      <div class="pop model-pop" id="model-pop" role="dialog" aria-label="Choose a model" hidden>
        <label class="pop-search">{i('search')}<span class="sr-only">Find a model</span><input id="model-q" type="search" placeholder="Find a model" autocomplete="off"></label>
        <ul id="model-list">{''.join(f'<li><button type="button" data-model="{m[0]}" data-vendor="{m[3]}" aria-pressed="{"true" if m[0] == "auto" else "false"}">{logo(m[3])}<span>{m[1]}{f"<small>{m[2]}</small>" if m[2] else ""}</span><svg class="icon tick" aria-hidden="true"><use href="#check"/></svg></button></li>' for m in MODELS)}</ul>
        <p class="pop-foot"><a href="pricing.html#api">See all models and prices</a></p>
      </div>
    </div>
    <span class="grow"></span>
    <div class="preview-seg" role="group" aria-label="Design preview: screen"><button type="button" data-set="new" aria-pressed="true">New</button><button type="button" data-set="talk" aria-pressed="false">Chat</button><button type="button" data-set="canvas" aria-pressed="false">Canvas</button></div>
    <button type="button" class="ib" id="theme" aria-label="Use dark theme">{i('moon')}</button>
    <a class="ib" href="#" data-new aria-label="New chat">{i('new')}</a>
  </header>

  <div class="stage">
    <section class="pane talk-pane" aria-label="Conversation">
      <div class="scroll" id="scroll">
        <div class="hello" id="hello">
          <h1>What are we <em>making</em> today?</h1>
          <div class="suggest">{''.join(f'<button type="button" data-prompt="{s[2]}">{i(s[0])}<span>{s[1]}</span></button>' for s in SUGGEST)}</div>
        </div>
        <div class="thread" id="thread" aria-live="polite">
          <div class="bubble"><p>Build me a Pomodoro timer I can open on my phone. 25 minutes of work, 5 of rest, and a count of how many rounds I have done today.</p></div>
          <article class="answer">
            <p>Here it is. One page, no install. It keeps today's count on your phone, so closing the tab does not lose it.</p>
            <button type="button" class="art-card" data-set="canvas"><span class="art-ico">{i('cube')}</span><span><b>Pomodoro timer</b><small>Artifact · HTML · tap to open</small></span>{i('canvas')}</button>
            <ul><li><b>Start</b> runs 25 minutes, then switches to a 5-minute rest by itself.</li><li>The ring fills as time passes, and the page title shows the time left.</li><li>The count resets at midnight.</li></ul>
            <p>Want a sound when a round ends, or a longer rest after every fourth round?</p>
            {ACTIONS}<span class="use">ChatGPT 6.2 Sol · 2,140 tokens · 0.2% of limit</span></div>
          </article>
        </div>
      </div>
      <div class="dock">
        {COMPOSER}
        <div class="rail" id="rail"><span title="Speed while answering">{i('activity')}<b id="tps">–</b> tok/s</span><span title="Tokens in this chat">{i('layers')}<b id="tok">2.1k</b> tok</span><span>Cache <b>62%</b></span><span class="ctx" title="Context 2.1k of 400k"><i style="--p:1"></i>Context</span><span class="sample">Sample data</span></div>
        <p class="fine">AI can be wrong. Check answers that matter.</p>
      </div>
    </section>

    <aside class="pane canvas" id="canvas" aria-label="Canvas preview">
      <header class="canvas-bar">
        <b>Pomodoro timer</b>
        <div class="tabs2" role="group" aria-label="View"><button type="button" data-tab="preview" aria-pressed="true">Preview</button><button type="button" data-tab="code" aria-pressed="false">Code</button></div>
        <span class="grow"></span>
        <button type="button" class="ib" data-device="phone" aria-pressed="true" aria-label="Phone size">{i('phone')}</button>
        <button type="button" class="ib" data-device="wide" aria-pressed="false" aria-label="Desktop size">{i('monitor')}</button>
        <button type="button" class="ib" aria-label="Download .html">{i('download')}</button>
        <button type="button" class="ib" id="canvas-close" aria-label="Close Canvas">{i('x')}</button>
      </header>
      <div class="canvas-body" id="canvas-body" data-device="phone">
        <div class="device" data-tab-panel="preview">
          <div class="pomo">
            <p class="pomo-mode" id="pomo-mode">Work</p>
            <div class="pomo-ring" id="pomo-ring" style="--p:0"><span id="pomo-time">25:00</span></div>
            <button type="button" class="btn primary" id="pomo-go">Start</button>
            <p class="pomo-count">Rounds today <b>3</b></p>
          </div>
        </div>
        <pre class="canvas-code" data-tab-panel="code" hidden><code>&lt;main class="pomo"&gt;
  &lt;p id="mode"&gt;Work&lt;/p&gt;
  &lt;div class="ring"&gt;&lt;span id="time"&gt;25:00&lt;/span&gt;&lt;/div&gt;
  &lt;button id="go"&gt;Start&lt;/button&gt;
  &lt;p&gt;Rounds today &lt;b id="count"&gt;0&lt;/b&gt;&lt;/p&gt;
&lt;/main&gt;

&lt;script&gt;
  const WORK = 25 * 60, REST = 5 * 60;
  let left = WORK, timer = null, resting = false;
  // ...
&lt;/script&gt;</code></pre>
      </div>
    </aside>
  </div>
</div>
<script>
"use strict";
const one = (s) => document.querySelector(s), all = (s) => document.querySelectorAll(s);
const SAMPLE = "This is a design preview, so no model was called. In the real app the answer streams in here word by word, and you can stop it with the square button. Under each answer you see the model that wrote it, the tokens it used and how much of your limit that was.";
const body = document.body, input = one("#input"), send = one("#send"), thread = one("#thread"), scroll = one("#scroll");
let model = "Auto", streaming = null;

// Screens
function setState(name) {{
  body.dataset.state = name;
  for (const b of all(".preview-seg [data-set]")) b.setAttribute("aria-pressed", b.dataset.set === name);
  if (name !== "new") scroll.scrollTop = scroll.scrollHeight;
}}
for (const b of all("[data-set]")) b.addEventListener("click", () => setState(b.dataset.set));
one("#canvas-close").addEventListener("click", () => setState("talk"));
for (const a of all("[data-new]")) a.addEventListener("click", (e) => {{ e.preventDefault(); setState("new"); closeSide(); input.focus(); }});
for (const a of all("[data-chat]")) a.addEventListener("click", (e) => {{
  e.preventDefault(); for (const x of all("[data-chat]")) x.removeAttribute("aria-current"); a.setAttribute("aria-current", "page"); setState("talk"); closeSide();
}});

// Theme
one("#theme").addEventListener("click", (e) => {{
  const root = document.documentElement, dark = root.dataset.theme !== "dark";
  root.dataset.theme = dark ? "dark" : "light";
  e.currentTarget.setAttribute("aria-label", dark ? "Use light theme" : "Use dark theme");
  one('meta[name="theme-color"]').content = dark ? "#171817" : "#fdfcf9";
}});

// Sidebar: stays open on wide screens, a drawer on phones
const narrow = matchMedia("(max-width: 900px)");
function closeSide() {{ body.classList.remove("side-open"); one("#scrim").hidden = true; }}
one("#side-off").addEventListener("click", () => {{ if (narrow.matches) closeSide(); else body.classList.add("side-off"); one("#side-on").focus(); }});
one("#side-on").addEventListener("click", () => {{
  if (narrow.matches) {{ body.classList.add("side-open"); one("#scrim").hidden = false; one("#side-off").focus(); }} else body.classList.remove("side-off");
}});
one("#scrim").addEventListener("click", closeSide);
one("#search-btn").addEventListener("click", (e) => {{
  const box = one("#side-search"); box.hidden = !box.hidden; e.currentTarget.setAttribute("aria-expanded", !box.hidden);
  if (!box.hidden) one("#q").focus(); else {{ one("#q").value = ""; filterChats(); }}
}});
function filterChats() {{
  const q = one("#q").value.trim().toLowerCase(); let n = 0;
  for (const a of all("[data-chat]")) {{ const hit = a.textContent.toLowerCase().includes(q); a.hidden = !hit; n += hit; }}
  for (const s of all(".side-sub")) s.hidden = !!q;
  one("#side-none").hidden = n > 0;
}}
one("#q").addEventListener("input", filterChats);
for (const b of all(".mode button")) b.addEventListener("click", () => {{ for (const x of all(".mode button")) x.setAttribute("aria-pressed", x === b); }});

// Popovers
function pop(button, panel, open) {{ panel.hidden = !open; button.setAttribute("aria-expanded", open); }}
const pops = [[one("#model-btn"), one("#model-pop")], [one("#effort-btn"), one("#effort-list")], [one("#me-btn"), one("#me-pop")]];
for (const [button, panel] of pops) button.addEventListener("click", () => {{
  const open = panel.hidden; for (const [b, p] of pops) pop(b, p, false); pop(button, panel, open);
  if (open) (panel.querySelector("input") || panel.querySelector('[aria-selected="true"]') || panel.querySelector("a")).focus();
}});
document.addEventListener("pointerdown", (e) => {{ for (const [b, p] of pops) if (!p.hidden && !p.contains(e.target) && !b.contains(e.target)) pop(b, p, false); }});
document.addEventListener("keydown", (e) => {{
  if (e.key !== "Escape") return;
  for (const [b, p] of pops) if (!p.hidden) {{ pop(b, p, false); b.focus(); return; }}
  if (body.classList.contains("side-open")) {{ closeSide(); one("#side-on").focus(); }}
}});
for (const b of all("[data-model]")) b.addEventListener("click", () => {{
  model = b.dataset.model === "auto" ? "Auto" : b.dataset.model;
  for (const x of all("[data-model]")) x.setAttribute("aria-pressed", x === b);
  one("#model-name").textContent = model; one("#model-logo").innerHTML = b.querySelector(".vlogo").outerHTML;
  pop(...pops[0], false); one("#model-btn").focus();
}});
one("#model-q").addEventListener("input", (e) => {{ const q = e.target.value.trim().toLowerCase(); for (const b of all("[data-model]")) b.parentElement.hidden = !b.textContent.toLowerCase().includes(q); }});
function pickEffort(li) {{
  for (const x of all("[data-effort]")) x.setAttribute("aria-selected", x === li);
  one("#effort-label").textContent = li.dataset.effort; one("#effort-btn").classList.toggle("on", li.dataset.effort !== "Instant");
  pop(...pops[1], false); one("#effort-btn").focus();
}}
for (const li of all("[data-effort]")) {{
  li.addEventListener("click", () => pickEffort(li));
  li.addEventListener("keydown", (e) => {{
    if (e.key === "Enter" || e.key === " ") {{ e.preventDefault(); pickEffort(li); }}
    const next = e.key === "ArrowDown" ? li.nextElementSibling : e.key === "ArrowUp" ? li.previousElementSibling : null;
    if (next) {{ e.preventDefault(); next.focus(); }}
  }});
}}
for (const id of ["#web", "#agent"]) one(id).addEventListener("click", (e) => e.currentTarget.setAttribute("aria-pressed", e.currentTarget.getAttribute("aria-pressed") !== "true"));

// Composer
function grow() {{ input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 200) + "px"; send.disabled = !streaming && !input.value.trim(); }}
input.addEventListener("input", grow);
input.addEventListener("keydown", (e) => {{ if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {{ e.preventDefault(); one("#composer").requestSubmit(); }} }});
for (const b of all("[data-prompt]")) b.addEventListener("click", () => {{ input.value = b.dataset.prompt; grow(); input.focus(); }});
function finish(el) {{
  clearInterval(streaming); streaming = null; body.classList.remove("streaming"); send.setAttribute("aria-label", "Send"); one("#tps").textContent = "–";
  el.querySelector(".typing")?.remove();
  el.insertAdjacentHTML("beforeend", {json.dumps(ACTIONS)} + `<span class="use">${{model === "Auto" ? "ChatGPT 6.2 Sol (Auto)" : model}} · sample · no limit used</span></div>`);
  bindActs(el); grow();
}}
one("#composer").addEventListener("submit", (e) => {{
  e.preventDefault();
  const last = thread.lastElementChild;
  if (streaming) return finish(last);
  const text = input.value.trim(); if (!text) return;
  if (body.dataset.state === "new") {{ thread.innerHTML = ""; setState("talk"); }}
  const b = document.createElement("div"); b.className = "bubble"; const p = document.createElement("p"); p.textContent = text; b.append(p);
  const a = document.createElement("article"); a.className = "answer"; a.innerHTML = '<p></p><span class="typing" aria-label="Answering"><i></i><i></i><i></i></span>';
  thread.append(b, a); input.value = ""; grow();
  const words = SAMPLE.split(" "), out = a.firstElementChild; let n = 0;
  body.classList.add("streaming"); send.disabled = false; send.setAttribute("aria-label", "Stop");
  streaming = setInterval(() => {{
    out.textContent += (n ? " " : "") + words[n++]; one("#tps").textContent = 38 + (n % 7); scroll.scrollTop = scroll.scrollHeight;
    if (n >= words.length) finish(a);
  }}, 45);
  scroll.scrollTop = scroll.scrollHeight;
}});
function bindActs(root) {{
  for (const b of root.querySelectorAll("[data-rate]")) b.onclick = () => {{ const on = b.getAttribute("aria-pressed") !== "true"; for (const x of root.querySelectorAll("[data-rate]")) x.setAttribute("aria-pressed", false); b.setAttribute("aria-pressed", on); }};
  for (const b of root.querySelectorAll("[data-copy-msg]")) b.onclick = async () => {{
    const text = [...b.closest(".answer").querySelectorAll(":scope > p, :scope > ul")].map((x) => x.innerText).join("\\n\\n");
    try {{ await navigator.clipboard.writeText(text); b.classList.add("done"); setTimeout(() => b.classList.remove("done"), 1400); }} catch {{ /* clipboard blocked */ }}
  }};
}}
bindActs(document);

// Canvas
for (const b of all("[data-tab]")) b.addEventListener("click", () => {{
  for (const x of all("[data-tab]")) x.setAttribute("aria-pressed", x === b);
  for (const p of all("[data-tab-panel]")) p.hidden = p.dataset.tabPanel !== b.dataset.tab;
}});
for (const b of all("[data-device]")) if (b.tagName === "BUTTON") b.addEventListener("click", () => {{
  for (const x of all("button[data-device]")) x.setAttribute("aria-pressed", x === b);
  one("#canvas-body").dataset.device = b.dataset.device;
}});
let left = 1500, tick = null;
one("#pomo-go").addEventListener("click", (e) => {{
  if (tick) {{ clearInterval(tick); tick = null; e.currentTarget.textContent = "Start"; return; }}
  e.currentTarget.textContent = "Pause";
  tick = setInterval(() => {{
    left = Math.max(0, left - 1);
    one("#pomo-time").textContent = String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");
    one("#pomo-ring").style.setProperty("--p", (1 - left / 1500) * 100);
  }}, 1000);
}});
grow();
</script>
</body>
</html>
'''
(HERE / 'chat.html').write_text(PAGE)
print('built 5: chat.html')
