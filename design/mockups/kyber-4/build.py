#!/usr/bin/env python3
"""Build login.html and developers.html on top of the approved landing mockup's design system."""
import re, json, pathlib

HERE = pathlib.Path(__file__).parent
SRC = (HERE / 'landing.html').read_text()


def element(doc, ident):
    """Return the full element that carries id=ident (handles nesting of the same tag)."""
    m = re.search(r'<(\w+)[^>]*\bid="%s"[^>]*?(/?)>' % re.escape(ident), doc)
    if m.group(2):
        return m.group(0)
    tag, i, depth = m.group(1), m.end(), 1
    for t in re.finditer(r'<(/?)%s\b[^>]*?(/?)>' % tag, doc[i:]):
        if t.group(2):
            continue
        depth += -1 if t.group(1) else 1
        if depth == 0:
            return doc[m.start(): i + t.end()]
    raise ValueError(ident)


css = re.search(r'<style>(.*?)</style>', SRC, re.S).group(1)
symbols = re.search(r'<svg class="symbols".*?</svg>', SRC, re.S).group(0)
art = ''.join(element(SRC, i) for i in ['water', 'island', 'cloud-bank', 'sail', 'gull'])
dusk = re.search(r'<svg class="desktop-landscape".*?</svg>', SRC, re.S).group(0)
horizon = re.search(r'<svg class="horizon".*?</svg>', SRC, re.S).group(0)
fonts = re.search(r'<link rel="preconnect".*?display=swap">', SRC, re.S).group(0)

EXTRA_CSS = (HERE / 'extra.css').read_text()
JS = (HERE / 'shared.js').read_text()


def shell(title, desc, page, main, script=''):
    def nav(href, label, key):
        cur = ' aria-current="page"' if key == page else ''
        return f'<a href="{href}"{cur}>{label}</a>'
    L = 'landing.html'
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#fdfcf9">
<title>{title}</title>
<meta name="description" content="{desc}">
{fonts}
<style>{css}
{EXTRA_CSS}</style>
</head>
<body id="top" data-page="{page}">
<a class="skip" href="#main">Skip to content</a>
{symbols}
<svg class="symbols" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>{art}</defs></svg>
<header class="site-head">
  <div class="wrap head-inner">
    <a class="brand" href="{L}" aria-label="Kyber home"><svg class="logo mark" aria-hidden="true"><use href="#mark"/></svg>Kyber</a>
    <nav aria-label="Main" id="primary">
      {nav(L + '#features', 'Features', 'features')}
      {nav(L + '#desktop', 'Desktop', 'desktop')}
      {nav('pricing.html', 'Pricing', 'pricing')}
      {nav('developers.html', 'API', 'developers')}
      {nav(L + '#faq', 'FAQ', 'faq')}
      <a class="compact-login" href="login.html">Log in <svg class="icon up-right" aria-hidden="true"><use href="#up-right"/></svg></a>
    </nav>
    <div class="head-actions">
      <button type="button" class="icon-btn switch" id="theme" aria-label="Use dark theme"><svg class="icon moon" aria-hidden="true"><use href="#moon"/></svg><svg class="icon sun" aria-hidden="true"><use href="#sun"/></svg></button>
      <span class="separator"></span>
      <a class="login" href="login.html">Log in</a>
      <a class="btn primary small" href="login.html?mode=signup">Try it now <svg class="icon up-right" aria-hidden="true"><use href="#up-right"/></svg></a>
      <button type="button" class="icon-btn switch" id="nav-toggle" aria-controls="primary" aria-expanded="false" aria-label="Open navigation"><svg class="icon menu" aria-hidden="true"><use href="#menu"/></svg><svg class="icon close" aria-hidden="true"><use href="#close"/></svg></button>
    </div>
  </div>
</header>
<main id="main">
{main}
</main>
<footer class="wrap">
  <div class="footer-top">
    <a class="brand" href="{L}" aria-label="Kyber home"><svg class="logo mark" aria-hidden="true"><use href="#mark"/></svg>Kyber</a>
    <nav aria-label="Footer">
      <a href="{L}#features">Features</a>
      <a href="{L}#desktop">Download</a>
      <a href="pricing.html">Plans</a>
      <a href="developers.html">Developer API</a>
      <a href="{L}#faq">FAQ</a>
      <a href="login.html">Log in</a>
    </nav>
  </div>
  <div class="footer-bottom">
    <span>© 2026 Hypatia · Kyber (formerly AstraCode)</span>
    <span><i class="status-dot"></i>All models running normally</span>
  </div>
</footer>
<script>{JS}
{script}</script>
</body>
</html>
'''


# ---------------------------------------------------------------- login
LOGIN = f'''
<section class="auth wrap">
  <div class="auth-form">
    <h1 id="auth-title">Welcome back</h1>
    <p class="lede" id="auth-lede">Log in to pick up where you left off.</p>
    <div class="account-switch" role="group" aria-label="Account action">
      <button type="button" data-mode="login" aria-pressed="true">Log in</button>
      <button type="button" data-mode="signup" aria-pressed="false">Sign up</button>
    </div>
    <button type="button" class="btn secondary wide" data-preview="Google sign-in">
      <svg class="logo" aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285f4" d="M22.6 12q0-1.1-.2-2H12v4.3h6a5.1 5.1 0 0 1-2.2 3.2l3.5 2.8a11.1 11.1 0 0 0 3.3-8.3"/><path fill="#34a853" d="M12 23a11.3 11.3 0 0 0 7.4-2.7l-3.6-2.8A6.8 6.8 0 0 1 5.7 14L2 16.8A11.3 11.3 0 0 0 12 23"/><path fill="#fbbc05" d="M5.7 14a6.5 6.5 0 0 1 0-4L2 7.2a10.8 10.8 0 0 0 0 9.6Z"/><path fill="#ea4335" d="M5.7 10a6.7 6.7 0 0 1 10.9-3.1l3.3-3.2A11.2 11.2 0 0 0 2 7.2Z"/></svg>
      Continue with Google
    </button>
    <div class="or" role="separator"><span>or</span></div>
    <form id="auth" novalidate>
      <div class="field">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" autocomplete="email" inputmode="email" spellcheck="false" required aria-describedby="email-error">
        <p class="field-error" id="email-error" hidden>Enter an email address like name@example.com.</p>
      </div>
      <div class="field">
        <div class="label-row"><label for="password">Password</label><a href="#" data-preview="Password reset" id="forgot">Forgot password?</a></div>
        <div class="input-wrap">
          <input id="password" name="password" type="password" autocomplete="current-password" required minlength="8" aria-describedby="password-error">
          <button type="button" class="reveal-pw" aria-pressed="false" aria-controls="password">Show</button>
        </div>
        <p class="field-error" id="password-error" hidden>Enter your password.</p>
      </div>
      <button class="btn primary wide" id="submit">Log in <svg class="icon arrow" aria-hidden="true"><use href="#arrow"/></svg></button>
    </form>
    <button type="button" class="passkey-btn" id="passkey" data-preview="Passkey sign-in"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2.5 20a6.5 6.5 0 0 1 10.2-5.3M17.5 12.5a2.5 2.5 0 1 1 1.6 2.3V17l-1 1 1 1-1.6 1.6-1.4-1.4v-4.4a2.5 2.5 0 0 1 1.4-2.3Z"/></svg>Log in with a Passkey</button>
    <p class="notice" role="status" id="auth-notice"></p>
    <p class="fineprint">By using Kyber you accept the <a href="#" data-preview="Terms">Terms</a> and <a href="#" data-preview="Privacy Policy">Privacy Policy</a>.</p>
  </div>
  <aside class="auth-art" aria-label="What you get with a Kyber account">
    {dusk.replace('desktop-landscape', 'auth-landscape')}
    <div class="auth-card glass">
      <p class="auth-card-title">Every frontier model. <em>One account.</em></p>
      <ul>
        <li><svg class="icon check" aria-hidden="true"><use href="#check"/></svg>Claude, ChatGPT, Gemini and DeepSeek in one workspace</li>
        <li><svg class="icon check" aria-hidden="true"><use href="#check"/></svg>No card needed for the free plan</li>
        <li><svg class="icon check" aria-hidden="true"><use href="#check"/></svg>Paid plans from ฿69, paid by PromptPay</li>
        <li><svg class="icon check" aria-hidden="true"><use href="#check"/></svg>Same account on the web, desktop, Android and CLI</li>
      </ul>
    </div>
  </aside>
</section>
'''

LOGIN_JS = r'''
// Account form (preview only: nothing is sent anywhere)
const copy = {
  login: { title: "Welcome back", lede: "Log in to pick up where you left off.", submit: "Log in", pw: "current-password" },
  signup: { title: "Create your account", lede: "Start on the free plan. No card needed.", submit: "Sign up", pw: "new-password" },
};
let mode = "login";
const form = one("#auth"), notice = one("#auth-notice");
function setMode(next) {
  mode = next;
  const c = copy[mode];
  one("#auth-title").textContent = c.title;
  one("#auth-lede").textContent = c.lede;
  one("#submit").firstChild.textContent = c.submit + " ";
  one("#password").autocomplete = c.pw;
  one("#forgot").hidden = one("#passkey").hidden = mode === "signup";
  one("#password-error").textContent = mode === "signup" ? "Use at least 8 characters." : "Enter your password.";
  for (const b of all(".account-switch button")) b.setAttribute("aria-pressed", b.dataset.mode === mode);
  notice.textContent = "";
  document.title = (mode === "signup" ? "Sign up" : "Log in") + " · Kyber";
}
for (const b of all(".account-switch button")) b.addEventListener("click", () => setMode(b.dataset.mode));
if (new URLSearchParams(location.search).get("mode") === "signup") setMode("signup");
function check(input) {
  const bad = mode === "login" && input.id === "password" ? !input.value : !input.checkValidity();
  input.setAttribute("aria-invalid", bad);
  one("#" + input.id + "-error").hidden = !bad;
  return !bad;
}
for (const input of form.querySelectorAll("input")) {
  input.addEventListener("blur", () => input.value && check(input));
  input.addEventListener("input", () => input.getAttribute("aria-invalid") === "true" && check(input));
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const fields = [...form.querySelectorAll("input")];
  const firstBad = fields.filter((f) => !check(f))[0];
  if (firstBad) return firstBad.focus();
  notice.textContent = "This is a design preview. No account was " + (mode === "signup" ? "created." : "opened.");
});
one(".reveal-pw").addEventListener("click", (event) => {
  const pw = one("#password"), show = pw.type === "password";
  pw.type = show ? "text" : "password";
  event.currentTarget.textContent = show ? "Hide" : "Show";
  event.currentTarget.setAttribute("aria-pressed", show);
});
for (const el of all("[data-preview]"))
  el.addEventListener("click", (event) => {
    event.preventDefault();
    notice.textContent = el.dataset.preview + " is not connected in this design preview.";
  });
'''

# ---------------------------------------------------------------- developers
BASE = 'https://kyber.hypatir.dev/v1'
ORIGIN = 'https://kyber.hypatir.dev'
K = 'sk-astra-...'
TOOLS = {
    'Codex': ['~/.codex/config.toml', 'Paste the key directly, no environment variable needed. After editing, quit Codex completely and reopen it.',
              'model = "{m}"\nmodel_provider = "astra"\n\n[model_providers.astra]\nname = "Kyber"\nbase_url = "' + BASE + '"\nexperimental_bearer_token = "' + K + '"\nwire_api = "responses"'],
    'Claude Code': ['terminal', '', 'export ANTHROPIC_BASE_URL=' + ORIGIN + '\nexport ANTHROPIC_AUTH_TOKEN=' + K + '\nexport ANTHROPIC_MODEL={m}\nclaude'],
    'Cursor': ['Settings → Models', '', 'Turn on "Override OpenAI Base URL": ' + BASE + '\nOpenAI API Key: ' + K + '\n"+ Add model": {m}'],
    'Cline / Roo': ['VS Code settings', '', 'API Provider: OpenAI Compatible\nBase URL: ' + BASE + '\nAPI Key: ' + K + '\nModel ID: {m}'],
    'OpenCode': ['opencode.json', '', '{\n  "provider": {\n    "astra": {\n      "npm": "@ai-sdk/openai-compatible",\n      "options": { "baseURL": "' + BASE + '", "apiKey": "' + K + '" },\n      "models": { "{m}": { "limit": { "context": 160000, "output": 32000 } } }\n    }\n  }\n}'],
    'OpenBot': ['OpenBot app → Add custom provider', 'Model IDs in OpenBot take lowercase letters and hyphens only, so 6.2 becomes 6-2.',
                'Base URL: ' + BASE + '\nAPI key: ' + K + '\nModels → Add model\n  Model ID: {m-}\n  Display name: anything you like\nHeaders: leave empty'],
    'Python': ['python · pip install openai', '', 'from openai import OpenAI\n\nclient = OpenAI(base_url="' + BASE + '", api_key="' + K + '")\nr = client.chat.completions.create(\n    model="{m}",\n    messages=[{"role": "user", "content": "Hello"}],\n)\nprint(r.choices[0].message.content)'],
    'JavaScript': ['node · npm i openai', '', 'import OpenAI from "openai";\n\nconst client = new OpenAI({ baseURL: "' + BASE + '", apiKey: "' + K + '" });\nconst r = await client.chat.completions.create({\n  model: "{m}",\n  messages: [{ role: "user", content: "Hello" }],\n});\nconsole.log(r.choices[0].message.content);'],
    'curl': ['curl', '', 'curl ' + BASE + '/chat/completions \\\n  -H "Authorization: Bearer ' + K + '" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"model":"{m}","messages":[{"role":"user","content":"Hello"}]}\''],
}
# Model ids confirmed by the live Codex profile block; names from the live model picker.
MODELS = [['chatgpt-6.1-sol', 'ChatGPT 6.1 Sol', 'openai'], ['claude-sonnet-5.5-eco', 'Claude Sonnet 5.5', 'claude'], ['claude-opus-5.5-eco', 'Claude Opus 5.5', 'claude']]

chips = ''.join(f'<button type="button" role="tab" aria-selected="{str(i == 0).lower()}" data-tool="{t}">{t}</button>' for i, t in enumerate(TOOLS))
mchips = ''.join(f'<button type="button" aria-pressed="{str(i == 0).lower()}" data-model="{m[0]}"><svg class="logo {m[2]}" aria-hidden="true"><use href="#{m[2]}"/></svg>{m[1]}</button>' for i, m in enumerate(MODELS))

DEV = f'''
<section class="dev-hero wrap">
  <div class="dev-intro">
    <p class="kicker"><svg class="icon api-ico" aria-hidden="true"><use href="#api-ico"/></svg>Kyber API · by Hypatia</p>
    <h1>One API for every <em>frontier model.</em></h1>
    <p class="lede">Call every model through an OpenAI-style API. It works right away with OpenAI-compatible SDKs and tools, and you pay as you go from your Wallet.</p>
    <div class="base-url">
      <span class="base-label">Base URL</span>
      <code id="base">{BASE}</code>
      <button type="button" class="copy" data-copy="{BASE}" aria-label="Copy base URL">Copy</button>
    </div>
    <div class="actions">
      <a class="btn primary" href="login.html">Get an API key <svg class="icon arrow" aria-hidden="true"><use href="#arrow"/></svg></a>
      <a class="btn secondary" href="pricing.html#api">See model prices</a>
    </div>
    <p class="fineprint">Change the base URL and keep the code you already have.</p>
  </div>
  <div class="dev-stage">
    {horizon.replace('class="horizon"', 'class="dev-sky"').replace('preserveAspectRatio="none"', 'preserveAspectRatio="xMidYMax slice"')}
    <div class="term glass" aria-label="Sample request">
      <div class="term-head"><svg class="icon terminal" aria-hidden="true"><use href="#terminal"/></svg><span>curl</span></div>
      <pre><code><span class="c-dim">$</span> curl {BASE}/chat/completions \\
  -H <span class="c-str">"Authorization: Bearer {K}"</span> \\
  -d <span class="c-str">'{{"model":"chatgpt-6.1-sol", ...}}'</span></code></pre>
    </div>
  </div>
</section>

<section class="wrap section connect" id="connect" aria-labelledby="connect-heading">
  <div class="connect-head">
    <h2 id="connect-heading">Connect a tool in three steps</h2>
    <p class="subline">Pick your tool and a model. The snippet updates as you choose.</p>
  </div>
  <ol class="steps-list">
    <li>
      <div class="step-n" aria-hidden="true">1</div>
      <div class="step-body">
        <h3>Pick a tool</h3>
        <div class="chips" role="tablist" aria-label="Tool">{chips}</div>
      </div>
    </li>
    <li>
      <div class="step-n" aria-hidden="true">2</div>
      <div class="step-body">
        <h3>Pick a main model</h3>
        <div class="chips models" role="group" aria-label="Model">{mchips}</div>
        <p class="fineprint">Three of the models on Kyber are shown here. <code>GET /v1/models</code> lists every model id your key can call.</p>
      </div>
    </li>
    <li>
      <div class="step-n" aria-hidden="true">3</div>
      <div class="step-body">
        <h3>Install</h3>
        <div class="snippet" role="tabpanel" aria-live="polite">
          <div class="snippet-head"><span id="where"></span><button type="button" class="copy" id="copy-snippet">Copy</button></div>
          <pre><code id="snippet"></code></pre>
        </div>
        <p class="fineprint" id="tool-note"></p>
        <p class="keyline"><a href="login.html">Log in</a> to get this with your key filled in.</p>
      </div>
    </li>
  </ol>
</section>

<section class="wrap section compat" aria-labelledby="compat-heading">
  <h2 id="compat-heading">Built to drop in</h2>
  <div class="compat-grid">
    <article><svg class="icon code" aria-hidden="true"><use href="#code"/></svg><h3>OpenAI-style</h3><p>Chat completions and responses at <code>/v1</code>. Point an OpenAI SDK at the base URL and it works.</p></article>
    <article><svg class="icon terminal" aria-hidden="true"><use href="#terminal"/></svg><h3>Anthropic-style</h3><p>Set <code>ANTHROPIC_BASE_URL</code> to <code>{ORIGIN}</code> and run Claude Code as usual.</p></article>
    <article><svg class="icon tokens" aria-hidden="true"><use href="#tokens"/></svg><h3>Billed your way</h3><p>Pay as you go from your Wallet, or let API keys draw from your plan limit.</p></article>
  </div>
</section>

<section class="closing wrap" aria-labelledby="close-heading">
  {horizon}
  <div class="closing-copy">
    <h2 id="close-heading">Start building.</h2>
    <p>No credit card needed.</p>
    <div class="actions">
      <a class="btn primary" href="login.html">Get an API key <svg class="icon arrow" aria-hidden="true"><use href="#arrow"/></svg></a>
      <a class="btn secondary" href="pricing.html">View all plans</a>
    </div>
  </div>
</section>
'''

DEV_JS = 'const TOOLS = ' + json.dumps(TOOLS, ensure_ascii=False) + r''';
let tool = "Codex", model = one("[data-model]").dataset.model;
function draw() {
  const [where, note, body] = TOOLS[tool];
  one("#where").textContent = where;
  one("#tool-note").textContent = note;
  one("#tool-note").hidden = !note;
  one("#snippet").textContent = body.replaceAll("{m-}", model.replaceAll(".", "-")).replaceAll("{m}", model);
  for (const b of all("[data-tool]")) {
    b.setAttribute("aria-selected", b.dataset.tool === tool);
    b.tabIndex = b.dataset.tool === tool ? 0 : -1;
  }
  for (const b of all("[data-model]")) b.setAttribute("aria-pressed", b.dataset.model === model);
}
const tabs = [...all("[data-tool]")];
for (const b of tabs) b.addEventListener("click", () => { tool = b.dataset.tool; draw(); });
one(".chips[role=tablist]").addEventListener("keydown", (event) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  const next = tabs[(tabs.findIndex((t) => t.dataset.tool === tool) + step + tabs.length) % tabs.length];
  tool = next.dataset.tool; draw(); next.focus();
});
for (const b of all("[data-model]")) b.addEventListener("click", () => { model = b.dataset.model; draw(); });
async function copyText(button, text) {
  try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; }
  catch { button.textContent = "Press Ctrl+C"; }
  setTimeout(() => (button.textContent = "Copy"), 1600);
}
one("#copy-snippet").addEventListener("click", (e) => copyText(e.currentTarget, one("#snippet").textContent));
for (const b of all("[data-copy]")) b.addEventListener("click", () => copyText(b, b.dataset.copy));
draw();
'''

(HERE / 'login.html').write_text(shell('Log in · Kyber', 'Log in or sign up to Kyber. One account for Claude, ChatGPT, Gemini and DeepSeek.', 'login', LOGIN, LOGIN_JS))
(HERE / 'developers.html').write_text(shell('Developer API · Kyber', 'Call every model on Kyber through an OpenAI-style API. Change the base URL and keep your code.', 'developers', DEV, DEV_JS))
print('built')
