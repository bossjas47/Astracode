#!/usr/bin/env python3
"""Billing (plans, token packs, Wallet top-up) and Account pages on the same design system."""
import json, pathlib, re
import build as B

HERE = pathlib.Path(__file__).parent
CSS2 = (HERE / 'extra2.css').read_text()
PACKS = json.loads((HERE / 'packs.json').read_text())['packs']


def shell(title, desc, page, main, script):
    html = B.shell(title, desc, page, main, script)
    html = html.replace('<header class="site-head">', SPRITE + '\n<header class="site-head">', 1)
    html = html.replace('</style>', CSS2 + '</style>', 1)
    # Signed-in header: product links and the account chip instead of marketing links.
    nav = '''<nav aria-label="Main" id="primary">
      <a href="#">Chat</a>
      <a href="#">Code</a>
      <a href="billing.html"%s>Plans and top-up</a>
      <a href="developers.html">API</a>
      <a class="compact-login" href="account.html">Account</a>
    </nav>''' % (' aria-current="page"' if page == 'billing' else '')
    html = re.sub(r'<nav aria-label="Main" id="primary">.*?</nav>', nav, html, count=1, flags=re.S)
    chip = '''<a class="limit-chip" href="account.html#limit" aria-label="Limit used 8 percent"><span class="ring" style="--p:8"></span>Limit 8%%</a>
      <a class="me-chip" href="account.html"%s><span class="avatar" aria-hidden="true">U</span><span>uicheck<small>Pro</small></span></a>''' % (' aria-current="page"' if page == 'account' else '')
    html = re.sub(r'<a class="login" href="login.html">Log in</a>\s*<a class="btn primary small".*?</a>', chip, html, count=1, flags=re.S)
    return html.replace('<a href="login.html">Log in</a>\n    </nav>', '<a href="account.html">Account</a>\n    </nav>')


SPRITE = '''<svg class="symbols" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<symbol id="i-gauge" viewBox="0 0 24 24"><path d="M4.5 17a8.5 8.5 0 1 1 15 0M12 13l4-4.5"/><circle cx="12" cy="13.5" r="1.2"/></symbol>
<symbol id="i-chat" viewBox="0 0 24 24"><path d="M20 12a7.5 7.5 0 0 1-11 6.6L4 20l1.4-4.6A7.5 7.5 0 1 1 20 12Z"/></symbol>
<symbol id="i-agent" viewBox="0 0 24 24"><rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 8V4.5M9.5 13v1.5M14.5 13v1.5M2.5 13v2M21.5 13v2"/><circle cx="12" cy="3.8" r=".9"/></symbol>
<symbol id="i-models" viewBox="0 0 24 24"><path d="M12 3.5 14 10l6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z"/></symbol>
<symbol id="i-image" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4.5 17 5-4.5 3.5 3 2.5-2 4.5 4"/></symbol>
<symbol id="i-cloud" viewBox="0 0 24 24"><path d="M7.5 18.5a4.5 4.5 0 0 1-.6-8.96 5.5 5.5 0 0 1 10.6 1.5A3.75 3.75 0 0 1 17 18.5z"/></symbol>
<symbol id="i-key" viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M13.5 9.5l2 2"/></symbol>
<symbol id="i-gift" viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M3 7.5h18V10H3zM12 7.5V20M12 7.5c-1-3-5-4-5-1.500 0 1.500 5 1.500 5 1.500Zm0 0c1-3 5-4 5-1.500 0 1.500-5 1.500-5 1.500Z"/></symbol>
<symbol id="i-off" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="m6.200 6.200 11.600 11.600"/></symbol>
</svg>'''


def fmt_tok(n):
    return (f'{n / 1e6:.1f}'.rstrip('0').rstrip('.') + 'M') if n >= 1e6 else f'{n / 1e3:.0f}K'


# ------------------------------------------------------------------ billing
PLANS = [  # name, tagline, includes, [(big, label) x3], price THB
    ('Lite', 'Budget monthly plan with the same models as Plus.', 'API key on plan limit · 49 models · Agent mode not included', [('~8×', 'the Free allowance'), ('~105', 'DeepSeek Flash messages a day'), ('~85', 'DeepSeek Uncen messages a day')], 169),
    ('Plus', 'Best value to start. Claude Sonnet, GPT 6.1 Sol, Gemini 4 Argon and image generation.', 'Agent mode · Kyber Cloud · API key on plan limit · 49 models', [('~16×', 'the Free allowance'), ('~19', 'Claude Sonnet messages a day'), ('~220', 'DeepSeek Flash messages a day')], 349),
    ('Pro', 'Built for daily coding and work.', 'Agent mode · Kyber Cloud · API key on plan limit · 49 models', [('35×', 'the Free allowance'), ('~40', 'Claude Sonnet messages a day'), ('~43–103', 'Agent jobs a month')], 749),
    ('Max', 'For heavy all-day use.', 'Agent mode · Kyber Cloud · API key on plan limit · 49 models · Claude Eco worth $100 every month', [('~70×', 'the Free allowance'), ('~80', 'Claude Sonnet messages a day'), ('~86–206', 'Agent jobs a month')], 1490),
    ('Max x5', 'Large projects and long-running agents.', 'Agent mode · Kyber Cloud · API key on plan limit · 49 models · Claude Eco worth $100 every month', [('~160×', 'the Free allowance'), ('~185', 'Claude Sonnet messages a day'), ('~193–471', 'Agent jobs a month')], 3390),
    ('Eternal', 'The largest budget, for teams and automation.', 'Agent mode · Kyber Cloud · API key on plan limit · 49 models · Claude Eco worth $100 every month', [('~320×', 'the Free allowance'), ('~375', 'Claude Sonnet messages a day'), ('~386–943', 'Agent jobs a month')], 6790),
]
TEAMS = [('Team 3', '~51× the Free plan limit, shared by 3 members.', 1090), ('Team 5', '~84× the Free plan limit, shared by 5 members.', 1790)]
WEEK = [('Go', 'Try Plus models and limits for 7 days. One purchase per account.', 69), ('Max 7 days (trial)', 'Full Max for 7 days, every model including Uncen.', 499)]
CURRENT = 'Pro'


def price(thb, per):
    return f'<p class="cost"><b data-thb="{thb}">฿{thb:,}</b><span>/ {per}</span></p>'


def choose(name, thb, per):
    if name == CURRENT:
        return '<span class="current-tag"><svg class="icon check" aria-hidden="true"><use href="#check"/></svg>Current plan</span>'
    return f'<button type="button" class="btn secondary small" data-pay="{name}" data-amount="{thb}" data-per="{per}">Choose {name}</button>'


ICONS = {'×': 'i-gauge', 'messages': 'i-chat', 'jobs': 'i-agent'}
FEATURES = {'49 models': ('i-models', 'All 49 models: Claude, ChatGPT, Gemini, DeepSeek'), 'Agent mode': ('i-agent', 'Agent mode that works until the job is done'),
            'Kyber Cloud': ('i-cloud', 'Kyber Cloud: AI works for you in the cloud'), 'API key on plan limit': ('i-key', 'API keys can use your plan limit'),
            'Claude Eco worth $100 every month': ('i-gift', 'Claude Eco worth $100 every month'), 'Agent mode not included': ('i-off', 'Agent mode not included')}
ORDER = ['49 models', 'Agent mode', 'Kyber Cloud', 'API key on plan limit', 'Claude Eco worth $100 every month', 'Agent mode not included']


def li(icon, text, off=False):
    return f'<li{" class=off" if off else ""}><svg class="icon" aria-hidden="true"><use href="#{icon}"/></svg><span>{text}</span></li>'


def plan_row(p):
    name, tag, inc, stats, thb = p
    rec = '<span class="badge">Most people start here</span>' if name == 'Plus' else ''
    items = ''
    for a, b in stats:
        icon = next(v for k, v in ICONS.items() if k in a + b)
        items += li(icon, f'<b>{a}</b> {b}')
    have = [x.strip() for x in inc.split('·')]
    items += li('i-image', 'Image generation')
    items += ''.join(li(*FEATURES[k], off=k.endswith('not included')) for k in ORDER if k in have)
    return f'''<article class="plan-row{' is-current' if name == CURRENT else ''}">
      <div class="plan-id"><h3>{name}{rec}</h3><p>{tag}</p>
        <div class="plan-buy">{price(thb, 'month')}{choose(name, thb, 'month')}</div></div>
      <ul class="plan-feats">{items}</ul>
    </article>'''


def small_row(name, tag, thb, per):
    return f'''<article class="plan-row slim"><div class="plan-id"><h3>{name}</h3><p>{tag}</p></div>
      <div class="plan-buy">{price(thb, per)}{choose(name, thb, per)}</div></article>'''


FAMILIES = {}
for p in PACKS:
    FAMILIES.setdefault(p['name'].split()[0], []).append(p)
LOGO = {'Claude': 'claude', 'Gemini': 'gemini', 'Uncen': 'deepseek'}


def pack_family(fam, packs):
    ref = packs[0]['ref_name'].split(' (')[0]
    cards = ''
    for p in packs:
        was = f'<s data-thb="{p["normal"]}">฿{p["normal"]:,}</s> ' if p.get('normal') else ''
        models = ''.join(f'<li><span>{m["name"]}</span><b>{fmt_tok(m["tokens"])}</b></li>' for m in p['per_model'])
        cards += f'''<article class="pack">
        <h4>{p['name']}</h4>
        <p class="pack-size"><b>{fmt_tok(p['tokens'])}</b> tokens</p>
        <p class="pack-meta">Counted in {ref} · valid {p['days']} days</p>
        <details><summary>Tokens by model <svg class="icon plus" aria-hidden="true"><use href="#plus"/></svg></summary><ul>{models}</ul></details>
        <div class="pack-buy"><p class="cost">{was}<b data-thb="{p['price']}">฿{p['price']:,}</b></p>
        <button type="button" class="btn secondary small" data-pay="{p['name']} pack" data-amount="{p['price']}" data-per="{p['days']} days">Buy</button></div>
      </article>'''
    return f'''<section class="pack-family" aria-labelledby="fam-{fam}">
      <h3 id="fam-{fam}"><svg class="logo {LOGO[fam]}" aria-hidden="true"><use href="#{LOGO[fam]}"/></svg>{fam} packs</h3>
      <div class="pack-grid">{cards}</div></section>'''


PAYBOX = '''<aside class="paybox" id="pay" aria-labelledby="pay-title" hidden>
  <div class="paybox-head"><h3 id="pay-title">Pay with PromptPay</h3><button type="button" class="icon-btn" id="pay-close" aria-label="Close payment"><svg class="icon close" aria-hidden="true"><use href="#close"/></svg></button></div>
  <dl class="pay-lines"><div><dt id="pay-what">Plus</dt><dd id="pay-per">1 month</dd></div><div class="total"><dt>Transfer exactly</dt><dd id="pay-amount">฿349</dd></div></dl>
  <div class="qr" role="img" aria-label="PromptPay QR code placeholder"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/></svg><span>PromptPay QR appears here</span></div>
  <ol class="pay-steps"><li>Scan with any Thai banking app.</li><li>Transfer the exact amount shown.</li><li>Upload the slip. Your purchase is applied after the slip is checked.</li></ol>
  <label class="btn primary wide upload"><input type="file" accept="image/*" class="sr-only" id="slip">Upload slip <svg class="icon arrow" aria-hidden="true"><use href="#arrow"/></svg></label>
  <p class="notice" role="status" id="pay-notice"></p>
  <a class="text-btn" id="pay-full" href="checkout.html">Open the full payment page <svg class="icon arrow" aria-hidden="true"><use href="#arrow"/></svg></a>
</aside>'''

BILLING = f'''
<section class="wrap app-head">
  <h1>Plans and top-up</h1>
  <dl class="summary">
    <div><dt>Current plan</dt><dd>Pro</dd><p>Expires 5 Jan 2027, 08:54</p></div>
    <div><dt>Limit used</dt><dd>8%</dd><div class="meter" role="img" aria-label="8 percent of the monthly limit used"><i style="width:8%"></i></div><p>Resets 6 Jan 2027, 01:38</p></div>
    <div><dt>Wallet</dt><dd>฿0</dd><p><button type="button" class="link" data-goto="topup">Top up Wallet</button></p></div>
  </dl>
</section>

<section class="wrap shop">
  <div class="shop-bar">
    <div class="account-switch tabs" role="tablist" aria-label="What to buy">
      <button type="button" role="tab" id="tab-plan" aria-controls="pane-plan" aria-selected="true">Buy plan</button>
      <button type="button" role="tab" id="tab-packs" aria-controls="pane-packs" aria-selected="false" tabindex="-1">Token packs</button>
      <button type="button" role="tab" id="tab-topup" aria-controls="pane-topup" aria-selected="false" tabindex="-1">Top up Wallet</button>
    </div>
    <div class="currency" role="group" aria-label="Currency">
      <button type="button" data-currency="THB" aria-pressed="true">฿ THB</button>
      <button type="button" data-currency="USD" aria-pressed="false">$ USD</button>
    </div>
  </div>

  <div class="shop-body">
    <div class="panes">
      <div role="tabpanel" id="pane-plan" aria-labelledby="tab-plan">
        <div class="currency audience" role="group" aria-label="Plan type">
          <button type="button" data-aud="solo" aria-pressed="true">Personal</button>
          <button type="button" data-aud="team" aria-pressed="false">Team</button>
        </div>
        <div data-list="solo">
          <div class="plan-list">{''.join(plan_row(p) for p in PLANS)}</div>
          <h2 class="sub">Try a week first</h2>
          <p class="subline">Seven days, paid once. No renewal.</p>
          <div class="plan-list">{''.join(small_row(n, t, a, '7 days') for n, t, a in WEEK)}</div>
        </div>
        <div data-list="team" hidden>
          <div class="plan-list">{''.join(small_row(n, t, a, 'month') for n, t, a in TEAMS)}</div>
          <p class="fineprint block">Need more seats? <a href="#">Request a quote for your organisation</a>.</p>
        </div>
        <p class="fineprint block"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.1"/></svg>All models in a plan share one limit. Stronger models use it faster. <a href="pricing.html#api">See per-token prices for each model</a>.</p>
      </div>

      <div role="tabpanel" id="pane-packs" aria-labelledby="tab-packs" hidden>
        <p class="subline lead">A fixed block of tokens for one family of models, valid for 7 days. Packs are used before your plan limit.</p>
        {''.join(pack_family(f, ps) for f, ps in FAMILIES.items())}
      </div>

      <div role="tabpanel" id="pane-topup" aria-labelledby="tab-topup" hidden>
        <div class="topup">
          <label for="amt">Amount in baht</label>
          <div class="amount"><span aria-hidden="true">฿</span><input id="amt" type="number" inputmode="decimal" min="10" max="50000" step="1" value="100" aria-describedby="amt-help amt-error"></div>
          <p class="field-error" id="amt-error" hidden>Enter an amount from ฿10 to ฿50,000.</p>
          <p class="fineprint block" id="amt-help">Transfer any amount from ฿10. Your Wallet is topped up by the amount on the slip.</p>
          <button type="button" class="btn primary" id="topup-go">Continue to payment <svg class="icon arrow" aria-hidden="true"><use href="#arrow"/></svg></button>
        </div>
        <ul class="wallet-notes">
          <li><svg class="icon check" aria-hidden="true"><use href="#check"/></svg>Wallet pays for the Free plan and the API at the per-token price.</li>
          <li><svg class="icon check" aria-hidden="true"><use href="#check"/></svg>You can let chats continue from your Wallet when a plan limit is full.</li>
        </ul>
      </div>
    </div>
    {PAYBOX}
  </div>
</section>

<section class="wrap section history" aria-labelledby="history-heading">
  <h2 id="history-heading">Payment history</h2>
  <div class="table-scroll"><table class="simple">
    <thead><tr><th scope="col">Date</th><th scope="col">Item</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Receipt</span></th></tr></thead>
    <tbody>
      <tr><td>6 Dec 2026</td><td>Pro</td><td data-thb="749">฿749</td><td><span class="pill ok">Approved</span></td><td><a href="receipt.html">Receipt</a></td></tr>
      <tr><td>29 Nov 2026</td><td>Wallet top-up</td><td data-thb="100">฿100</td><td><span class="pill ok">Approved</span></td><td><a href="receipt.html">Receipt</a></td></tr>
    </tbody>
  </table></div>
</section>
'''

BILLING_JS = r'''
const RATE = 34.5;
let currency = "THB";
const money = (thb) => currency === "THB" ? "฿" + Number(thb).toLocaleString("en-US") : "$" + (thb / RATE).toFixed(2);
function paint() {
  for (const el of all("[data-thb]")) el.textContent = money(el.dataset.thb);
  for (const b of all("[data-currency]")) b.setAttribute("aria-pressed", b.dataset.currency === currency);
}
for (const b of all("[data-currency]")) b.addEventListener("click", () => { currency = b.dataset.currency; paint(); });

// Tabs
const tabs = [...all(".tabs [role=tab]")];
function show(id) {
  for (const t of tabs) {
    const on = t.id === "tab-" + id;
    t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
    one("#" + t.getAttribute("aria-controls")).hidden = !on;
  }
  closePay();
}
for (const t of tabs) t.addEventListener("click", () => show(t.id.slice(4)));
one(".tabs").addEventListener("keydown", (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  const next = tabs[(tabs.findIndex((t) => t.getAttribute("aria-selected") === "true") + step + tabs.length) % tabs.length];
  show(next.id.slice(4)); next.focus();
});
for (const b of all("[data-goto]")) b.addEventListener("click", () => { show(b.dataset.goto); one(".shop").scrollIntoView({ behavior: "smooth" }); one("#amt").focus({ preventScroll: true }); });
for (const b of all("[data-aud]")) b.addEventListener("click", () => {
  for (const x of all("[data-aud]")) x.setAttribute("aria-pressed", x === b);
  for (const l of all("[data-list]")) l.hidden = l.dataset.list !== b.dataset.aud;
  closePay();
});

// Payment panel (preview only)
const pay = one("#pay");
function openPay(what, amount, per) {
  one("#pay-what").textContent = what;
  one("#pay-per").textContent = per;
  const total = one("#pay-amount"); total.dataset.thb = amount; total.textContent = money(amount);
  one("#pay-notice").textContent = "";
  one("#pay-full").href = "checkout.html?" + new URLSearchParams({ item: what, amount, per });
  pay.hidden = false;
  for (const b of all("[data-pay]")) b.classList.toggle("picked", b.dataset.pay === what);
  if (matchMedia("(max-width: 1040px)").matches) pay.scrollIntoView({ behavior: "smooth", block: "start" });
  one("#pay-title").tabIndex = -1; one("#pay-title").focus({ preventScroll: true });
}
function closePay() { pay.hidden = true; for (const b of all(".picked")) b.classList.remove("picked"); }
for (const b of all("[data-pay]")) b.addEventListener("click", () => openPay(b.dataset.pay, b.dataset.amount, b.dataset.per.replace(/^month$/, "1 month")));
one("#pay-close").addEventListener("click", closePay);
one("#topup-go").addEventListener("click", () => {
  const input = one("#amt"), v = Math.round(+input.value), bad = !(v >= 10 && v <= 50000);
  input.setAttribute("aria-invalid", bad); one("#amt-error").hidden = !bad;
  if (bad) return input.focus();
  openPay("Wallet top-up", v, "added to your Wallet");
});
one("#slip").addEventListener("change", () => { one("#pay-notice").textContent = "This is a design preview. No slip was sent."; });
paint();
'''

# ------------------------------------------------------------------ account
def toggle(i, title, text, on=False):
    return f'''<div class="setting"><div><p class="setting-title" id="{i}-t">{title}</p><p class="setting-text">{text}</p></div>
      <button type="button" class="toggle" role="switch" aria-checked="{str(on).lower()}" aria-labelledby="{i}-t"><i></i></button></div>'''


def seg(label, opts, on):
    return f'<div class="currency seg" role="group" aria-label="{label}">' + ''.join(f'<button type="button" aria-pressed="{str(o == on).lower()}">{o}</button>' for o in opts) + '</div>'


SECTIONS = [('limit', 'Limit'), ('usage', 'Usage'), ('team', 'Team'), ('wallet', 'Wallet'), ('appearance', 'Appearance'), ('ai', 'Your AI'), ('security', 'Security'), ('data', 'Data')]
USAGE = [('17 Dec', 3, '1.2K / 67.9K', '0%'), ('13 Dec', 2, '338 / 24.2K', '0%'), ('12 Dec', 1, '28 / 19.8K', '0%'), ('8 Dec', 38, '381.2K / 263.4K', '2%'), ('7 Dec', 300, '2.5M / 220.5K', '5.9%')]

ACCOUNT = f'''
<section class="wrap app-head profile">
  <span class="avatar big" aria-hidden="true">U</span>
  <div><h1>Account</h1><p class="lede">uicheck@kyber.test</p></div>
  <div class="actions"><a class="btn secondary small" href="#">Open chat</a><a class="btn secondary small" href="billing.html">Plans and top-up</a><button type="button" class="btn secondary small">Log out</button></div>
</section>

<div class="wrap settings">
  <nav class="side" aria-label="Account sections">{''.join(f'<a href="#{i}">{l}</a>' for i, l in SECTIONS)}</nav>
  <div class="settings-body">

    <section id="limit" aria-labelledby="limit-h">
      <h2 id="limit-h">Usage limit</h2>
      <dl class="summary inset">
        <div><dt>Monthly window</dt><dd>92% left</dd><div class="meter" role="img" aria-label="7.9 percent used"><i style="width:7.9%"></i></div><p>7.9% used · resets 6 Jan 2027, 01:38</p></div>
        <div><dt>Plan</dt><dd>Pro</dd><p>Expires 5 Jan 2027, 08:54 · <a href="billing.html">Change plan</a></p></div>
        <div><dt>Wallet</dt><dd>฿0</dd><p><a href="billing.html">Top up</a></p></div>
      </dl>
    </section>

    <section id="usage" aria-labelledby="usage-h">
      <div class="sec-head"><h2 id="usage-h">Usage in the last 30 days</h2><a class="text-btn" href="#"><svg class="icon download" aria-hidden="true"><use href="#download"/></svg>Download CSV</a></div>
      <p class="subline">344 messages · 3.5M tokens</p>
      <div class="table-scroll"><table class="simple">
        <thead><tr><th scope="col">Day</th><th scope="col">Messages</th><th scope="col">Tokens in / out</th><th scope="col">Limit used</th></tr></thead>
        <tbody>{''.join(f'<tr><td>{d}</td><td>{m}</td><td>{t}</td><td>{l}</td></tr>' for d, m, t, l in USAGE)}</tbody>
      </table></div>
      <p class="fineprint block">Most used: Claude Sonnet 5.5 1.3M · Claude Opus 5.5 995.8K · ChatGPT 6.2 Sol Fast 601.6K</p>
    </section>

    <section id="team" aria-labelledby="team-h">
      <h2 id="team-h">Team</h2>
      <p class="subline">You are not in a team yet. Buy a team plan on the <a href="billing.html">Plans page</a>, or enter an invite code to join one.</p>
      <form class="inline-form" onsubmit="return false"><label class="sr-only" for="invite">Invite code</label><input id="invite" placeholder="Invite code" autocomplete="off" spellcheck="false"><button class="btn secondary small">Join team</button></form>
    </section>

    <section id="wallet" aria-labelledby="wallet-h">
      <h2 id="wallet-h">Wallet</h2>
      {toggle('w1', 'Use Wallet when the limit is full', 'Chat continues, charged at the real per-token price.')}
      {toggle('w2', 'Auto-renew plan', 'Charges your Wallet 1 day before expiry if the balance is enough.')}
      {toggle('w3', 'Monthly usage summary by email', 'At the start of each month: what you used, on which models.')}
      <form class="inline-form" onsubmit="return false"><label class="sr-only" for="coupon">Coupon code</label><input id="coupon" placeholder="Coupon code" autocomplete="off" spellcheck="false"><button class="btn secondary small">Apply coupon</button></form>
      <div class="refer">
        <div><p class="setting-title">Refer a friend</p><p class="setting-text">When a friend signs up through your link and pays for the first time, you each get ฿25 credit. As an affiliate you also earn 10% of every payment they make, added to your Wallet.</p><p class="setting-text">Referred 0 members · paid 0 members</p></div>
        <button type="button" class="btn secondary small">Copy link</button>
      </div>
    </section>

    <section id="appearance" aria-labelledby="appearance-h">
      <h2 id="appearance-h">Appearance</h2>
      <div class="setting"><p class="setting-title">Theme</p>{seg('Theme', ['Auto', 'Light', 'Dark'], 'Light')}</div>
      <div class="setting"><p class="setting-title">Language</p>{seg('Language', ['ไทย', 'English'], 'English')}</div>
      <div class="setting"><div><p class="setting-title">Glass effect</p><p class="setting-text">Auto turns blur off on low-end devices.</p></div>{seg('Glass effect', ['Auto', 'On', 'Off'], 'Auto')}</div>
      <div class="setting"><p class="setting-title">Chat text size</p>{seg('Chat text size', ['S', 'M', 'L'], 'M')}</div>
    </section>

    <section id="ai" aria-labelledby="ai-h">
      <h2 id="ai-h">Make the AI yours</h2>
      <div class="field"><label for="instr">Personal instructions</label><textarea id="instr" rows="4" aria-describedby="instr-help"></textarea><p class="fineprint block" id="instr-help">Sent with every chat.</p></div>
      <button type="button" class="btn secondary small">Save</button>
      <div class="setting top-gap"><div><p class="setting-title">Memory · 0 of 50</p><p class="setting-text">None yet. Press “Remember” under a chat message, or add your own.</p></div><button type="button" class="btn secondary small">Add</button></div>
    </section>

    <section id="security" aria-labelledby="security-h">
      <h2 id="security-h">Security</h2>
      <div class="setting"><div><p class="setting-title">Password</p><p class="setting-text">We email you a link to set a new one.</p></div><button type="button" class="btn secondary small">Email reset link</button></div>
      <div class="setting"><div><p class="setting-title">Passkey</p><p class="setting-text">Log in with a fingerprint, face or device PIN instead of a password. No passkey yet.</p></div><button type="button" class="btn secondary small">Add a passkey</button></div>
      <div class="setting"><div><p class="setting-title">Two-step verification <span class="pill">Off</span></p><p class="setting-text">Use Google Authenticator, Microsoft Authenticator or 1Password.</p></div><button type="button" class="btn secondary small">Set up 2FA</button></div>
      <div class="setting"><div><p class="setting-title">Devices signed in</p><p class="setting-text">This device · 18 Dec 2026, 10:34</p></div></div>
    </section>

    <section id="data" aria-labelledby="data-h">
      <h2 id="data-h">Your data</h2>
      <div class="setting"><div><p class="setting-title">Download all data</p><p class="setting-text">Your chats and settings in one file.</p></div><button type="button" class="btn secondary small">Download</button></div>
      <div class="setting"><div><p class="setting-title">Import chats from ChatGPT or Claude</p><p class="setting-text">Choose the .zip export or conversations.json.</p></div><button type="button" class="btn secondary small">Choose file</button></div>
      <div class="setting danger"><div><p class="setting-title">Delete account</p><p class="setting-text">Removes your account and its data. This cannot be undone.</p></div><button type="button" class="btn secondary small" id="delete">Delete account</button></div>
      <dialog class="modal" id="confirm" aria-labelledby="confirm-t"><div class="modal-body"><h2 id="confirm-t">Delete account?</h2><p>This removes your account and its data and cannot be undone.</p><div class="confirm-actions"><button type="button" class="btn secondary" id="keep">Keep account</button><button type="button" class="btn danger-btn" id="really">Delete account</button></div><p class="notice" role="status" id="confirm-note"></p></div></dialog>
    </section>
  </div>
</div>
'''

ACCOUNT_JS = r'''
for (const t of all(".toggle")) t.addEventListener("click", () => t.setAttribute("aria-checked", t.getAttribute("aria-checked") !== "true"));
for (const g of all(".seg")) g.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  for (const x of g.children) x.setAttribute("aria-pressed", x === b);
});
const dlg = one("#confirm");
one("#delete").addEventListener("click", () => { one("#confirm-note").textContent = ""; dlg.showModal(); });
one("#keep").addEventListener("click", () => dlg.close());
one("#really").addEventListener("click", () => { one("#confirm-note").textContent = "This is a design preview. Nothing was deleted."; });
// Highlight the section in view
const links = [...all(".side a")];
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) for (const a of links) a.toggleAttribute("aria-current", a.hash === "#" + e.target.id);
}, { rootMargin: "-20% 0px -70% 0px" });
for (const s of all(".settings-body > section")) spy.observe(s);
'''

(HERE / 'billing.html').write_text(shell('Plans and top-up · Kyber', 'Choose a plan, buy a token pack or top up your Wallet.', 'billing', BILLING, BILLING_JS))
(HERE / 'account.html').write_text(shell('Account · Kyber', 'Your Kyber limit, usage, Wallet and settings.', 'account', ACCOUNT, ACCOUNT_JS))
print('built 2')
