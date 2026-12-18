#!/usr/bin/env python3
"""Public pages: blog, article, status, support, security, terms, gallery, shared chat, 404."""
import json, pathlib, datetime
import build as B
import build2 as B2

HERE = pathlib.Path(__file__).parent
CSS34 = (HERE / 'extra3.css').read_text() + (HERE / 'extra4.css').read_text()
CSS2 = (HERE / 'extra2.css').read_text()

MORE = '''<nav class="footer-more" aria-label="More">
    <a href="blog.html">Blog</a><a href="blog.html#new">What's new</a><a href="gallery.html">Gallery</a><a href="status.html">Status</a><a href="support.html">Contact us</a><a href="security.html">Data security</a><a href="terms.html">Terms and privacy</a>
  </nav>
  <div class="footer-bottom">'''


def finish(html, css):
    html = html.replace('</style>', css + '</style>', 1)
    html = html.replace('<div class="footer-bottom">', MORE, 1)
    return html.replace('<span><i class="status-dot"></i>All models running normally</span>', '<a href="status.html"><i class="status-dot"></i>All models running normally</a>')


def public(title, desc, page, main, script=''):
    return finish(B.shell(title, desc, page, main, script), CSS2 + CSS34)


def signed(title, desc, page, main, script=''):
    return finish(B2.shell(title, desc, page, main, script), CSS34)


def ico(d):
    return f'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">{d}</svg>'


I_MSG = ico('<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.500 2.500 0 0 1 20 6.500v8a2.500 2.500 0 0 1-2.500 2.500H10l-4.500 3.500V17A1.500 1.500 0 0 1 4 15.500z"/>')
I_UP = ico('<path d="M12 19V5.5"/><path d="m6.500 11 5.500-5.500 5.500 5.500"/>')
I_SPARK = ico('<path d="M11 3.5c.6 4.2 2.3 5.9 6.5 6.500-4.200.600-5.900 2.300-6.500 6.500-.600-4.200-2.300-5.900-6.500-6.500 4.200-.600 5.900-2.300 6.500-6.500z"/>')
ARROW = '<svg class="icon arrow" aria-hidden="true"><use href="#arrow"/></svg>'
BACK = lambda href, label: f'<a class="back" href="{href}"><svg class="icon arrow flip" aria-hidden="true"><use href="#arrow"/></svg>{label}</a>'
SAMPLE = '<span class="pill">Sample</span>'


def head(h1, lede, extra='', kicker=''):
    k = f'<p class="kicker">{kicker}</p>' if kicker else ''
    return f'<section class="wrap pub-head">{k}<h1>{h1}</h1><p class="lede">{lede}</p>{extra}</section>'


def preview(label, options):
    btns = ''.join(f'<button type="button" data-set="{k}" aria-pressed="{"true" if i == 0 else "false"}">{v}</button>' for i, (k, v) in enumerate(options))
    return f'<div class="wrap"><div class="preview-bar" role="group" aria-label="Design preview: {label}"><span>Design preview · {label}</span>{btns}</div></div>'


PREVIEW_JS = r'''
function setState(name) {
  for (const el of all("[data-state]")) el.hidden = !el.dataset.state.split(" ").includes(name);
  for (const b of all(".preview-bar [data-set]")) b.setAttribute("aria-pressed", b.dataset.set === name);
}
for (const b of all(".preview-bar [data-set]")) b.addEventListener("click", () => setState(b.dataset.set));
'''
COPY_JS = r'''
for (const b of all("[data-copy-code]")) b.addEventListener("click", async () => {
  const text = b.closest(".snippet").querySelector("code").textContent;
  try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch { b.textContent = "Press Ctrl+C"; }
  setTimeout(() => (b.textContent = "Copy"), 1600);
});
'''

# ------------------------------------------------------------------ blog
POSTS = [
    ('18 Dec 2026', 'Team chats: let your team read a chat without copying it', 'Open a chat to your workspace and teammates can read it. They cannot edit it, and your private chats stay private.'),
    ('18 Dec 2026', 'Kyber 4.0 is here', 'A lighter look, English by default, and one place for plans, token packs and Wallet top-ups.'),
    ('27 Nov 2026', 'How we test models before you pay for them', 'We run real tasks through the Kyber API, check the result in a real browser, and publish time, cost and cache rate.'),
    ('11 Nov 2026', 'Which model should you pick for which job', 'A short guide to choosing between fast, careful and low-cost models, and when thinking mode is worth the limit it uses.'),
]
ROADMAP = [
    ('Team lead can switch who leads the team', 'Planned', '', 41, False),
    ('Edit a shared team chat together', 'Idea', 'Today a team chat is read only.', 29, True),
    ('Yearly plans on the plans page', 'In progress', '', 17, False),
    ('Team chats', 'Done', 'Shipped on 18 Dec 2026.', 63, False),
]
CHANGES = [
    ('18 Dec 2026', 'Team chats', ['Open a chat to your team from the share menu.', 'Teammates in the same workspace can read it. Nobody else can.', 'Close it at any time and the link stops working.']),
    ('18 Dec 2026', 'Kyber 4.0', ['New light theme, with dark still one tap away.', 'The site now opens in English. Thai is in the language menu.', 'Plans, token packs and Wallet top-up share one page.']),
]


def post_row(p):
    return f'<a class="post-row" href="post.html"><time>{p[0]}</time><span><b>{p[1]}</b><span>{p[2]}</span></span>{ARROW}</a>'


def road_row(r):
    title, status, body, votes, mine = r
    done = status == 'Done'
    return (f'<div class="road-row"><div><b>{title}</b> <span class="pill{" ok" if done else ""}">{status}</span>' + (f'<small>{body}</small>' if body else '') + '</div>'
            f'<button type="button" class="vote" data-votes="{votes}" aria-pressed="{"true" if mine else "false"}"{" disabled" if done else ""} aria-label="Vote for {title}">{I_UP}<span>{votes}</span></button></div>')


def change(c):
    return f'<article class="change"><time>{c[0]}</time><div><h3>{c[1]}</h3><ul>{"".join(f"<li>{x}</li>" for x in c[2])}</ul></div></article>'


SEG = '<div class="seg" role="group" aria-label="Blog section"><button type="button" data-view="posts" aria-pressed="true">Articles</button><button type="button" data-view="new" aria-pressed="false">What\'s new</button></div>'
BLOG = f'''
<section class="wrap pub-head"><h1 id="blog-h1">Blog</h1><p class="lede" id="blog-lede">News, how-to guides and ways to get more out of AI.</p>{SEG}</section>
<div data-view-panel="posts">
  <section class="wrap pub-sec" aria-labelledby="posts-h">
    <h2 id="posts-h">All articles {SAMPLE}</h2>
    <div data-state="full"><div class="post-list">{''.join(post_row(p) for p in POSTS)}</div></div>
    <p class="empty" data-state="empty" hidden>No articles yet.</p>
  </section>
</div>
<div data-view-panel="new" hidden>
  <section class="wrap pub-sec" aria-labelledby="road-h" data-state="full">
    <h2 id="road-h">Coming next · vote {SAMPLE}</h2>
    <p class="sub">Vote for what you want. We build the most-voted features first.</p>
    <div class="road">{''.join(road_row(r) for r in ROADMAP)}</div>
  </section>
  <section class="wrap pub-sec" aria-labelledby="changes-h">
    <h2 id="changes-h">Latest updates {SAMPLE}</h2>
    <div data-state="full">{''.join(change(c) for c in CHANGES)}</div>
    <p class="empty" data-state="empty" hidden>No updates yet.</p>
  </section>
</div>
{preview('content', [('full', 'With content'), ('empty', 'Empty (live site today)')])}
'''
BLOG_JS = PREVIEW_JS + r'''
const COPY = { posts: ["Blog", "News, how-to guides and ways to get more out of AI."], new: ["What's new", "The latest features and improvements in Kyber."] };
function view(name, push) {
  for (const p of all("[data-view-panel]")) p.hidden = p.dataset.viewPanel !== name;
  for (const b of all("[data-view]")) b.setAttribute("aria-pressed", b.dataset.view === name);
  one("#blog-h1").textContent = COPY[name][0]; one("#blog-lede").textContent = COPY[name][1];
  if (push) history.replaceState(null, "", name === "new" ? "#new" : location.pathname + location.search);
}
for (const b of all("[data-view]")) b.addEventListener("click", () => view(b.dataset.view, true));
addEventListener("hashchange", () => view(location.hash === "#new" ? "new" : "posts"));
view(location.hash === "#new" ? "new" : "posts");
for (const v of all(".vote")) v.addEventListener("click", () => {
  const on = v.getAttribute("aria-pressed") !== "true";
  v.setAttribute("aria-pressed", on);
  const n = +v.dataset.votes + (on ? 1 : -1); v.dataset.votes = n; v.querySelector("span").textContent = n;
});
'''

POST = f'''
<article class="wrap post">
  {BACK('blog.html', 'All articles')}
  <h1>Team chats: let your team read a chat without copying it</h1>
  <p class="post-meta"><time>18 December 2026</time> {SAMPLE}</p>
  <div class="prose">
    <p>Until now, showing a teammate what an AI model told you meant copying the answer into another app. Team chats remove that step. You open one chat to your workspace, and everyone in the workspace can read it.</p>
    <h2>How to open a chat to your team</h2>
    <ol><li>Open the chat you want to show.</li><li>Open the share menu and choose your team.</li><li>Send the link, or let teammates find it in the workspace.</li></ol>
    <h2>What teammates can do</h2>
    <p>A team chat is read only. Teammates see every message and which model answered it. They cannot add messages or change the chat.</p>
    <blockquote>Team leads and members cannot see each other's private chats. Only chats you choose to open are visible.</blockquote>
    <h2>Send the link from a script</h2>
    <p>The link uses the team's id, so you can build it yourself.</p>
    <div class="snippet"><div class="snippet-head"><span>link</span><button type="button" class="copy" data-copy-code>Copy</button></div><pre><code>https://kyber.hypatir.dev/share?team=&lt;team chat id&gt;</code></pre></div>
    <p>Readers must be logged in and belong to the same team. Anyone else is sent to the login page.</p>
  </div>
  <div class="post-end"><a class="btn primary" href="login.html?mode=signup">Try Kyber free {ARROW}</a></div>
</article>
'''

# ------------------------------------------------------------------ status
ST = json.loads((HERE / 'status.json').read_text())
MS = ST['models']
ok_now = sum(1 for m in MS if m['state'] == 'ok')
down = [m for m in MS if m['down']]
up = sum(m['uptime'] or 0 for m in MS) / len(MS)
g = [m for m in MS if m['ok24'] is not None]
ok24 = sum(m['ok24'] * m['n24'] for m in g) / max(1, sum(m['n24'] for m in g))
updated = datetime.datetime.fromtimestamp(ST['updated'] / 1000, datetime.timezone(datetime.timedelta(hours=7))).strftime('%-d %b %Y, %H:%M')
TESTS = [('Kanban app, 4 files, 3 rounds of fixes', [('Opus 5.5 Agent', '16/16', '5.1 min', '฿8.82', '62%'), ('Opus 5.5 Eco', '16/16', '8.4 min', '฿10.33', '20%')]),
         ('Coffee shop website (average of 2 runs)', [('Opus 5.5 Agent', '6/6', '2.4 min', '฿3.61', '57%'), ('Opus 5.5 Eco', '6/6', '4.9 min', '฿4.61', '25%')])]
test_rows = ''.join(''.join(f'<tr>{f"""<th scope="rowgroup" rowspan="{len(rows)}">{task}</th>""" if i == 0 else ""}<td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td><td>{r[4]}</td></tr>' for i, r in enumerate(rows)) for task, rows in TESTS)

STATUS = f'''
<section class="wrap pub-head status-head">
  <p class="kicker">System status</p>
  <h1 class="now{' warn' if down else ''}"><i aria-hidden="true"></i>{'Some models have problems' if down else 'All systems normal'}</h1>
  <p class="lede">{', '.join(m['name'] for m in down) if down else 'Worked out from the real use of every customer.'} <span class="pill">Updated {updated}</span></p>
  <dl class="stats">
    <div><dt>Working now</dt><dd>{ok_now}/{len(MS)}</dd></div>
    <div><dt>Average uptime, 30 days</dt><dd>{up:.1f}%</dd></div>
    <div><dt>Answers that succeeded, 24 hours</dt><dd>{ok24:.1f}%</dd></div>
  </dl>
</section>
<section class="wrap pub-sec" aria-labelledby="models-h">
  <div class="sec-bar"><div><h2 id="models-h">Models</h2><p class="sub">Daily success rate for the last 30 days.</p></div>
    <label class="search"><span class="sr-only">Find a model</span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/></svg><input id="find" type="search" placeholder="Find a model" autocomplete="off"></label></div>
  <ul class="legend" aria-label="Bar colours"><li><i class="good"></i>Normal</li><li><i class="mid"></i>Some errors</li><li><i class="bad"></i>Many errors</li><li><i class="none"></i>Not used that day</li></ul>
  <div id="models" class="model-list"></div>
  <p class="empty" id="none" hidden>No model matches that name.</p>
  <button type="button" class="btn secondary" id="more">Show all {len(MS)} models</button>
  <p class="fineprint block">Something wrong? <a href="support.html">Tell us</a>.</p>
</section>
<section class="wrap pub-sec" aria-labelledby="tests-h">
  <h2 id="tests-h">Real test results we publish</h2>
  <p class="sub">Run through the real Kyber API with Kyber Harness, the same one the desktop app uses. Results are checked in a real browser the model cannot see.</p>
  <div class="table-scroll"><table class="simple tests"><thead><tr><th scope="col">Task</th><th scope="col">Model</th><th scope="col">Checks passed</th><th scope="col">Time</th><th scope="col">Cost</th><th scope="col">Cache</th></tr></thead><tbody>{test_rows}</tbody></table></div>
  <p class="fineprint block">Tested 27 Nov 2026 · Cost = tokens reported by the provider × cost price · Other tasks may give different results.</p>
</section>
<section class="wrap pub-sec" aria-labelledby="open-h">
  <h2 id="open-h">What we do so you can check us</h2>
  <ol class="numbered">
    <li>Every answer shows the tokens and limit it used, right under the message.</li>
    <li>If the model you chose is down, Kyber switches to a backup and says in the chat which model answered.</li>
    <li>The status and success rates on this page come from the real use of every customer. We do not type the numbers in.</li>
    <li>When a provider retires a model, we hide it from the list at once, so nobody picks it and gets an error.</li>
  </ol>
</section>
'''
STATUS_JS = 'const DATA = ' + json.dumps(ST, separators=(',', ':')) + r''';
const FIRST = 10; let showAll = false;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const day = (i, n) => new Date(DATA.updated - (n - 1 - i) * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
function card(m) {
  const state = m.routed || m.state === "down" ? ["bad", "Provider down · backup in use"] : m.down ? ["warn", "Unstable"] : ["ok", "Normal"];
  const meta = [m.ok24 != null ? `Succeeded in 24 hours <b>${m.ok24}%</b>` : "24 hours: not used yet", m.ttft ? `Starts answering in <b>${(m.ttft / 1000).toFixed(1)} s</b>` : "", m.n24 ? `${m.n24.toLocaleString("en-US")} messages` : ""].filter(Boolean);
  const bars = m.days.map(([ok, err], i) => { const t = ok + err, r = t ? err / t : 0; return `<i class="${!t ? "none" : r > 0.2 ? "bad" : r > 0 ? "mid" : "good"}" title="${day(i, m.days.length)} · ${ok} succeeded · ${err} failed"></i>`; }).join("");
  return `<article class="model"><header><h3>${esc(m.name)}</h3><span class="state ${state[0]}">${state[1]}</span><span class="uptime">${m.uptime}% in 30 days</span></header>
    <p class="model-meta">${meta.map((x) => `<span>${x}</span>`).join("")}</p><div class="bars" role="img" aria-label="${esc(m.name)}: ${m.uptime}% success over 30 days">${bars}</div>
    <div class="bars-ends"><span>30 days ago</span><span>Today</span></div></article>`;
}
function paint() {
  const q = one("#find").value.trim().toLowerCase();
  const list = DATA.models.filter((m) => m.name.toLowerCase().includes(q));
  const shown = q || showAll ? list : list.slice(0, FIRST);
  one("#models").innerHTML = shown.map(card).join("");
  one("#none").hidden = list.length > 0;
  one("#more").hidden = !!q || showAll || list.length <= FIRST;
}
one("#find").addEventListener("input", paint);
one("#more").addEventListener("click", () => { showAll = true; paint(); });
paint();
'''

# ------------------------------------------------------------------ support
HELP = {
    'limit': ("Why can't I use it / my limit is full", 'You have used <b>8%</b> of this cycle\'s limit, so the limit is not what is stopping you. If one model will not answer, look at the <a href="status.html">status page</a> or try another model.'),
    'plan': ('When does my plan end, and how do I renew', 'You are on <b>Pro</b>. To renew, pay for Pro again on <a href="billing.html">Plans and top-up</a>. The new 30 days are added after your current end date, so you lose nothing by renewing early.'),
    'pay': ('I transferred money but it has not arrived', 'No payment is waiting on your account. If you have transferred, upload the slip on the <a href="checkout.html">payment page</a> within 15 minutes of the transfer. The amount must match to the baht.'),
    'model': ('A model will not answer', f'All {len(MS)} models are working right now. When a model is down, Kyber switches to a backup and tells you in the chat which model answered.'),
}
TICKETS = [('Slip approved but plan still shows Free', 'answered', 'Answered', '12 Dec 2026'), ('Can I get a receipt in my company name', 'closed', 'Closed', '2 Dec 2026')]
TK = {'open': 'warn', 'answered': 'ok', 'closed': 'off'}
SUPPORT = f'''
<div data-screen="list">
{head('Contact us', 'Trouble using Kyber, a payment question or an idea. The team answers here and by email.', f'<div class="actions"><a class="btn primary" href="#" rel="noopener">{I_MSG}Chat with an admin on Facebook</a></div><p class="fineprint block">The fastest way to get an answer. Or send a request below.</p>')}
<section class="wrap pub-sec" aria-labelledby="help-h">
  <h2 id="help-h">Answers from your account</h2>
  <p class="sub">Pick a question and Kyber answers from your account right away. If that does not solve it, send it to the team below.</p>
  <div class="chips">{''.join(f'<button type="button" class="chip" data-hq="{k}" aria-pressed="false">{v[0]}</button>' for k, v in HELP.items())}</div>
  <div class="answer" id="answer" hidden><p id="answer-text" role="status"></p><p class="answer-foot">{SAMPLE}<button type="button" class="text-btn" id="not-solved">Not solved. Send to the team {ARROW}</button></p></div>
</section>
<section class="wrap pub-sec" aria-labelledby="new-h">
  <h2 id="new-h">Send a request to the team</h2>
  <form id="new" class="form" novalidate>
    <div class="field"><label for="subject">Subject</label><input id="subject" maxlength="120" aria-describedby="subject-error"><p class="field-error" id="subject-error" hidden>Add a subject.</p></div>
    <div class="field"><label for="body">Details</label><textarea id="body" rows="5" maxlength="5000" aria-describedby="body-error"></textarea><p class="field-error" id="body-error" hidden>Tell us what happened.</p></div>
    <button class="btn primary">Submit</button>
    <p class="notice left" role="status" id="new-note"></p>
  </form>
</section>
<section class="wrap pub-sec" aria-labelledby="mine-h">
  <h2 id="mine-h">Your requests {SAMPLE}</h2>
  <div class="post-list">{''.join(f'<a class="post-row ticket" href="#ticket" data-open><span><b>{t[0]}</b></span><span class="state {TK[t[1]]}">{t[2]}</span><time>{t[3]}</time></a>' for t in TICKETS)}</div>
</section>
</div>
<div data-screen="ticket" hidden>
<section class="wrap thread">
  <a class="back" href="#" data-close><svg class="icon arrow flip" aria-hidden="true"><use href="#arrow"/></svg>All requests</a>
  <h1>Slip approved but plan still shows Free</h1>
  <p class="post-meta"><span class="state ok">Answered</span> {SAMPLE}</p>
  <div class="msgs" id="msgs">
    <div class="tmsg"><p class="who">You · 12 Dec 2026, 14:02</p><p>I paid for Pro and the slip shows as approved, but the chat page still says Free.</p></div>
    <div class="tmsg team"><p class="who">Kyber team · 12 Dec 2026, 14:20</p><p>Thanks for telling us. Your Pro plan is active now. Reload the chat page and you will see it. Sorry for the wait.</p></div>
  </div>
  <form id="reply" class="form" novalidate>
    <div class="field"><label for="reply-body">Your reply</label><textarea id="reply-body" rows="3" maxlength="5000" aria-describedby="reply-error"></textarea><p class="field-error" id="reply-error" hidden>Write a message first.</p></div>
    <button class="btn primary">Send</button>
  </form>
</section>
</div>
'''
SUPPORT_JS = 'const HELP = ' + json.dumps(HELP) + r''';
let asked = null;
for (const b of all("[data-hq]")) b.addEventListener("click", () => {
  asked = b.dataset.hq;
  for (const x of all("[data-hq]")) x.setAttribute("aria-pressed", x === b);
  one("#answer-text").innerHTML = HELP[asked][1]; one("#answer").hidden = false;
});
one("#not-solved").addEventListener("click", () => {
  one("#subject").value = HELP[asked][0]; one("#body").value = one("#answer-text").textContent + "\n\nMore details: ";
  one("#body").focus(); one("#new").scrollIntoView({ behavior: "smooth", block: "center" });
});
function need(id) { const el = one("#" + id), bad = !el.value.trim(); el.setAttribute("aria-invalid", bad); one(`#${el.getAttribute("aria-describedby")}`).hidden = !bad; return bad ? el : null; }
one("#new").addEventListener("submit", (e) => {
  e.preventDefault();
  const bad = [need("subject"), need("body")].filter(Boolean);
  if (bad.length) return bad[0].focus();
  one("#new-note").textContent = "This design preview does not send requests.";
});
function screen(name) { for (const s of all("[data-screen]")) s.hidden = s.dataset.screen !== name; scrollTo(0, 0); }
for (const a of all("[data-open]")) a.addEventListener("click", (e) => { e.preventDefault(); screen("ticket"); });
one("[data-close]").addEventListener("click", (e) => { e.preventDefault(); screen("list"); });
one("#reply").addEventListener("submit", (e) => {
  e.preventDefault();
  const bad = need("reply-body"); if (bad) return bad.focus();
  const div = document.createElement("div"); div.className = "tmsg";
  const who = document.createElement("p"); who.className = "who"; who.textContent = "You · just now";
  const p = document.createElement("p"); p.textContent = one("#reply-body").value.trim();
  div.append(who, p); one("#msgs").append(div); one("#reply-body").value = "";
});
'''

# ------------------------------------------------------------------ security
SEC = [
    ('How your data is used', ['Kyber <b>does not train models on your chats or files</b>, and does not sell or share them with anyone for marketing.', 'The messages and files you send go to the provider of the model you chose (for example Claude, ChatGPT, Gemini or DeepSeek), only to produce the answer. What the provider keeps follows that provider\'s own policy.', 'For highly confidential work, remove personal data (card numbers, passwords, customer data) before you send it.']),
    ('Storage and deletion', ['Chats are kept until you delete them. Deleted chats stay in the trash for 30 days, then they are deleted for good.', 'Images the AI makes in a chat are deleted automatically after 30 days. You can download them to keep.', 'The system is backed up once a day, and backups are kept for 14 days.', 'To delete your account and all your data, ask an admin on the <a href="support.html">Contact us</a> page.']),
    ('Encryption and accounts', ['Every page is served over HTTPS.', 'Tokens you connect (for example GitHub or a Connector) are encrypted with AES-GCM before they are stored.', 'We do not store your password. Sign-in runs on Firebase Authentication. Two-step verification (authenticator app) and passkeys are supported.', 'See the devices that are logged in, and log out of all of them, on the account page.']),
    ('For teams and companies', ['The team lead sees each member\'s share of use, can export it to Excel, and can set a cap per person.', 'The team lead can turn off a member\'s API access and revoke an API key at once.', 'A team management log (members added or removed, permissions changed) is there for the team lead to review.', 'Team leads and members <b>cannot see each other\'s private chats</b>. Only a Workspace you choose to share is shared with the team.']),
    ('Web pages the AI builds (Artifacts)', ['Private until the owner shares it. When sharing is turned off, the link stops working at once.', 'Code in the page runs apart from your account, in a sandbox. It cannot read cookies or act as your account.', 'Sites published with Kyber Sites (/s/...) run in the same kind of sandbox, so visitors are not at risk of losing their Kyber account. A site with a password field cannot be published. Every site has a report button.']),
]
KEYS = [('We do not train models on your chats or files', 'We do not sell or share them for marketing.'), ('Deleted chats are gone for good after 30 days', 'Chats are kept until you delete them.'), ('Nobody sees another person\'s private chats', 'That includes team leads and members.')]
SECURITY = head('Data security', 'A short account of how we store, use and delete your data. For people at work and for teams.', kicker='Kyber is built by Hypatia') + f'''
<section class="wrap"><ul class="keys">{''.join(f'<li><b>{a}</b><span>{b}</span></li>' for a, b in KEYS)}</ul></section>
<section class="wrap pub-sec numbered-secs">
  {''.join(f'<section aria-labelledby="s{i}"><h2 id="s{i}"><span class="num">{i}</span>{t}</h2><ul class="facts">{"".join(f"<li>{x}</li>" for x in items)}</ul></section>' for i, (t, items) in enumerate(SEC, 1))}
</section>
<section class="closing wrap" aria-labelledby="close-heading">
  {B.horizon}
  <div class="closing-copy"><h2 id="close-heading">A security question?</h2><p>Or you need a document for your purchasing team.</p>
    <div class="actions"><a class="btn primary" href="#">Chat with an admin</a><a class="btn secondary" href="support.html">Send a request</a></div></div>
</section>
'''

# ------------------------------------------------------------------ terms
TERMS = [
    ('1. The service', 'Kyber (formerly AstraCode), developed by Hypatia, lets you chat with AI models from several providers (such as OpenAI, Anthropic, Google, DeepSeek and Moonshot) through this website. The models you can use depend on your plan and may change with what the providers offer.'),
    ('2. Accounts', 'You must give an email address that works and keep your password secret. One account is for one person. Do not share, sell or rent an account. If we find use that breaks these terms, we may suspend the account without a refund.'),
    ('3. Plans and payment', 'A paid plan lasts 30 days (monthly) or 365 days (yearly) from the day the payment is approved. Renewing the same plan adds time after the current end date. You can pay by PromptPay (attach a slip, checked automatically or by an admin) or from your Wallet. Fake slips, reused slips and wrong amounts are not approved.'),
    ('4. Refunds', 'There is no refund once a plan has started, except when the system is down and cannot be used for more than 72 hours in a row through our fault. In that case we refund or add days in proportion. Contact an admin within 7 days of the problem.'),
    ('4.1 Wallet and API', 'Money in your Wallet pays for plans, for the developer API, and for use after your plan limit is full (if you turn that on). It is charged at the price per token shown on the pricing page. Wallet money does not expire, but it cannot be withdrawn as cash. Credit from coupons and from inviting friends has no cash value.'),
    ('5. Usage limits', 'Each plan has a monthly limit (a 30-day cycle), shown as a percentage on the chat page. Models that cost more, and thinking mode (Low / High / Max), use more of the limit. Message counts on the plans page are estimates. We may change limits, prices or the models in a plan, and will announce it on the website beforehand. A change applies from your next paid cycle.'),
    ('6. Prohibited use', 'Do not use the service for anything illegal, to deceive, to violate other people\'s rights, to make malware, or to make content that breaks the AI providers\' policies. Do not send requests with automated programs or try to get around the limits.'),
    ('6.1 The AI\'s browser and security testing', 'In the desktop app, the AI can open websites and act in its own browser. You must accept the agreement before first use, and you are responsible for the sites you tell the AI to open and for what it does there. Do not use the AI to access, attack or disturb a system you do not own or do not have the owner\'s permission for. Security testing (such as SQL injection or XSS) and running code in a web page are allowed only on sites on your own machine or local network. The AI\'s browser does not open government, military, school, bank, payment or hospital sites, does not type passwords, card details or OTPs, and does not solve captchas. If you break this, we may suspend the account without a refund.'),
    ('7. Answers from AI', 'Answers are made by AI and may be wrong, incomplete or out of date. Check them before you rely on them, above all for medical, legal and financial matters. We are not responsible for damage from using an answer.'),
    ('8. Changes to the service', 'We may pause the service to improve the system or when an AI provider is down, and we may change these terms. Using the service after a change means you accept the new terms.'),
]
PRIVACY = [
    ('What we collect', 'Your email address (passwords are handled by Firebase Authentication; we do not read or store the real password), chat history, usage statistics (token counts and times) and images of transfer slips.'),
    ('What we use it for', 'To run the service, work out limits, check payments and fix problems. We do not sell your data.'),
    ('Sending data to AI providers', 'The messages and images you send in a chat go to the provider of the model you chose, to produce the answer. Those providers are outside Thailand and have their own data policies. Please do not send sensitive personal data such as a national ID number or a password.'),
    ('Storage', 'Data is stored on Cloudflare. Images you attach in a chat are not kept after they are sent to the AI.'),
    ('Your rights (PDPA)', 'You can delete chats yourself at any time from the side menu, download a copy of all your data, and delete your account on the account page. Deleting your account deletes chats, projects, memory and API keys at once. Payment records are kept as the law requires.'),
    ('Memory and personal instructions', 'What you ask the AI to remember, and your personal instructions, are sent with every chat. You can see and delete them on the account page.'),
    ('Web search', 'When web search is on, your latest message is sent to a search service (Tavily) to find information.'),
]
slug = lambda t: 't-' + ''.join(c if c.isalnum() else '-' for c in t.lower()).strip('-').replace('--', '-')
block = lambda rows: ''.join(f'<section id="{slug(h)}"><h3>{h}</h3><p>{p}</p></section>' for h, p in rows)
toc = lambda rows: ''.join(f'<li><a href="#{slug(h)}">{h}</a></li>' for h, p in rows)
TERMS_PAGE = head('Terms and privacy', 'In force from 11 November 2026 · Last updated 5 December 2026 (clause 6.1 added)') + f'''
<div class="wrap legal">
  <nav class="toc" aria-label="On this page"><p>Terms of service</p><ol>{toc(TERMS)}</ol><p>Privacy policy</p><ol>{toc(PRIVACY)}</ol></nav>
  <div class="legal-body">
    <h2 id="terms">Terms of service</h2>{block(TERMS)}
    <h2 id="privacy">Privacy policy</h2>{block(PRIVACY)}
    <p class="legal-end">A question about these terms? <a href="support.html">Contact an admin</a>.</p>
  </div>
</div>
'''

# ------------------------------------------------------------------ gallery
WORKS = [('Pomodoro timer', 'App', '16 Dec 2026', 'a'), ('Coffee shop landing page', 'Web page', '14 Dec 2026', 'b'), ('Kanban board', 'App', '11 Dec 2026', 'c'), ('Snake', 'Game', '9 Dec 2026', 'd'), ('Unit converter', 'App', '5 Dec 2026', 'e'), ('Wedding invitation', 'Web page', '1 Dec 2026', 'f')]
THUMB = {
    'a': '<circle cx="80" cy="52" r="26" class="t-line"/><path d="M80 52V34M80 52l12 8" class="t-ink"/><rect x="56" y="88" width="48" height="8" rx="4" class="t-acc"/>',
    'b': '<rect x="14" y="14" width="132" height="44" rx="6" class="t-wash"/><rect x="24" y="26" width="58" height="7" rx="3.500" class="t-ink-f"/><rect x="24" y="40" width="34" height="9" rx="4.500" class="t-acc"/><rect x="14" y="68" width="40" height="28" rx="5" class="t-line"/><rect x="60" y="68" width="40" height="28" rx="5" class="t-line"/><rect x="106" y="68" width="40" height="28" rx="5" class="t-line"/>',
    'c': '<rect x="14" y="14" width="40" height="84" rx="6" class="t-wash"/><rect x="60" y="14" width="40" height="84" rx="6" class="t-wash"/><rect x="106" y="14" width="40" height="84" rx="6" class="t-wash"/><rect x="19" y="22" width="30" height="14" rx="3" class="t-card"/><rect x="19" y="40" width="30" height="14" rx="3" class="t-card"/><rect x="65" y="22" width="30" height="14" rx="3" class="t-acc"/><rect x="111" y="22" width="30" height="14" rx="3" class="t-card"/><rect x="111" y="40" width="30" height="14" rx="3" class="t-card"/><rect x="111" y="58" width="30" height="14" rx="3" class="t-card"/>',
    'd': '<rect x="14" y="14" width="132" height="84" rx="6" class="t-wash"/><path d="M36 76h28V52h30v-16h22" class="t-snake"/><rect x="124" y="60" width="9" height="9" rx="2" class="t-acc"/>',
    'e': '<rect x="22" y="22" width="116" height="22" rx="6" class="t-line"/><rect x="22" y="68" width="116" height="22" rx="6" class="t-line"/><path d="M80 48v16m-5-5 5 5 5-5" class="t-ink"/><rect x="30" y="30" width="30" height="6" rx="3" class="t-ink-f"/><rect x="30" y="76" width="44" height="6" rx="3" class="t-acc"/>',
    'f': '<rect x="38" y="12" width="84" height="88" rx="6" class="t-line"/><path d="M80 34c-5-7-15-2-11 6 2 4 7 7 11 11 4-4 9-7 11-11 4-8-6-13-11-6z" class="t-acc"/><rect x="56" y="64" width="48" height="6" rx="3" class="t-ink-f"/><rect x="62" y="78" width="36" height="5" rx="2.500" class="t-soft"/>',
}
work = lambda w: f'<a class="work" href="#"><span class="thumb"><svg viewBox="0 0 160 112" aria-hidden="true">{THUMB[w[3]]}</svg></span><b>{w[0]}</b><small>{w[1]} · {w[2]}</small></a>'
GALLERY = head('AI work gallery', 'Web pages, apps and games that people made by typing what they wanted. Tap one to open it and try it.', f'<div class="actions"><a class="btn primary" href="login.html">{I_SPARK}Make your own</a></div>') + f'''
<section class="wrap"><ol class="how"><li><span class="num">1</span><p>Make an <b>Artifact</b> in a chat.</p></li><li><span class="num">2</span><p>Choose <b>"Show in gallery"</b> when you share it.</p></li><li><span class="num">3</span><p>It is private until you share it. Turn sharing off and the link stops working at once.</p></li></ol></section>
<section class="wrap pub-sec" aria-labelledby="works-h">
  <div class="sec-bar"><div><h2 id="works-h">Latest work {SAMPLE}</h2><p class="sub">Artifacts their owners chose to show.</p></div><p class="count" data-state="full">{len(WORKS)} pieces</p><p class="count" data-state="empty" hidden>0 pieces</p></div>
  <div class="works" data-state="full">{''.join(work(w) for w in WORKS)}</div>
  <p class="empty" data-state="empty" hidden>Nothing in the gallery yet. Make an Artifact in a chat, then choose "Show in gallery" when you share it.</p>
</section>
{preview('content', [('full', 'With work'), ('empty', 'Empty (live site today)')])}
'''

# ------------------------------------------------------------------ shared chat
SHARE = f'''
<article class="wrap share">
  <header class="share-head"><h1>Debounce a search box in plain JavaScript</h1><p class="post-meta"><time>17 Dec 2026, 09:14</time> · <span data-state="public">Shared chat</span><span data-state="team" hidden>mint · Storefront · Team chat, read only</span> {SAMPLE}</p></header>
  <div class="talk">
    <div class="bubble"><p>My search box calls the API on every key press. How do I make it wait until the person stops typing?</p></div>
    <div class="ai-msg">
      <p>Wrap the handler in a debounce. It starts a timer on each key press and cancels the one before, so the call runs only after a pause.</p>
      <div class="snippet"><div class="snippet-head"><span>js</span><button type="button" class="copy" data-copy-code>Copy</button></div><pre><code>function debounce(fn, wait = 300) {{
  let timer;
  return (...args) =&gt; {{
    clearTimeout(timer);
    timer = setTimeout(() =&gt; fn(...args), wait);
  }};
}}

input.addEventListener("input", debounce((e) =&gt; search(e.target.value)));</code></pre></div>
      <p>300 ms suits most search boxes. Go lower if results feel slow, higher if you still send too many calls.</p>
      <p class="by">ChatGPT 6.1 Sol</p>
    </div>
    <div class="bubble"><p>And if an older request comes back after a newer one?</p><p class="attach">[Attached image]</p></div>
    <div class="ai-msg">
      <p>Cancel the older request with an <code>AbortController</code>, and make a new controller for each search:</p>
      <ol><li>Keep the current controller in a variable.</li><li>Call <code>abort()</code> on it before you start the next request.</li><li>Ignore the <code>AbortError</code> that the cancelled request throws.</li></ol>
      <p class="by">ChatGPT 6.1 Sol</p>
    </div>
  </div>
  <div class="share-end"><h2>Kyber <span>Every AI model in one place.</span></h2><a class="btn primary" href="login.html?mode=signup">Try Kyber free {ARROW}</a></div>
</article>
{preview('kind of share', [('public', 'Public link'), ('team', 'Team chat')])}
'''

# ------------------------------------------------------------------ 404
NOTFOUND = f'''
<section class="closing wrap nf" aria-labelledby="nf-h">
  {B.horizon}
  <div class="closing-copy"><p class="nf-n" aria-hidden="true">404</p><h1 id="nf-h">Page not found</h1><p>The link may be mistyped, or the page has moved.</p>
    <div class="actions"><a class="btn primary" href="landing.html">Home</a><a class="btn secondary" href="login.html">Open Chat</a></div></div>
</section>
'''

OUT = {
    'blog.html': public('Blog · Kyber', 'News, how-to guides and updates from Kyber.', 'blog', BLOG, BLOG_JS),
    'post.html': public('Team chats · Kyber', 'Let your team read a chat without copying it.', 'blog', POST, COPY_JS),
    'status.html': public('Status · Kyber', 'Live status and 30-day success rate of every model on Kyber.', 'status', STATUS, STATUS_JS),
    'support.html': signed('Contact us · Kyber', 'Get help with Kyber.', 'support', SUPPORT, SUPPORT_JS),
    'security.html': public('Data security · Kyber', 'How Kyber stores, uses and deletes your data.', 'security', SECURITY),
    'terms.html': public('Terms and privacy · Kyber', 'Kyber terms of service and privacy policy.', 'terms', TERMS_PAGE),
    'gallery.html': public('Gallery · Kyber', 'Web pages, apps and games made with Kyber.', 'gallery', GALLERY, PREVIEW_JS),
    'share.html': public('Shared chat · Kyber', 'A chat shared from Kyber.', 'share', SHARE, PREVIEW_JS + COPY_JS),
    '404.html': public('Page not found · Kyber', 'This page does not exist.', 'notfound', NOTFOUND),
}
for name, html in OUT.items():
    (HERE / name).write_text(html)
print('built 4:', ', '.join(OUT))
