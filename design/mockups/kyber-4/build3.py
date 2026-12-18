#!/usr/bin/env python3
"""Payment page (checkout) and receipt, on the same design system."""
import pathlib
import build2 as B2

HERE = pathlib.Path(__file__).parent
CSS3 = (HERE / 'extra3.css').read_text()


def shell(title, desc, page, main, script):
    return B2.shell(title, desc, page, main, script).replace('</style>', CSS3 + '</style>', 1)


def copy_row(label, value, sample=False):
    tag = ' <span class="pill">Sample</span>' if sample else ''
    return f'<div class="pi-row"><dt>{label}{tag}</dt><dd>{value}</dd><button type="button" class="copy" data-copy="{value}">Copy</button></div>'


# ------------------------------------------------------------------ checkout
CHECKOUT = f'''
<section class="wrap pay-page">
  <a class="back" href="billing.html"><svg class="icon arrow flip" aria-hidden="true"><use href="#arrow"/></svg>Plans and top-up</a>
  <h1 id="pay-h1">Pay for <em id="item-name">Plus</em></h1>

  <ol class="stepper" aria-label="Payment steps">
    <li data-step="1" aria-current="step"><span>1</span>Transfer</li>
    <li data-step="2"><span>2</span>Upload slip</li>
    <li data-step="3"><span>3</span>Done</li>
  </ol>

  <div class="pay-grid">
    <div class="pay-main">

      <div data-state="pay">
        <section class="pay-card" aria-labelledby="s1">
          <h2 id="s1"><span class="num">1</span>Scan and transfer</h2>
          <div class="scan">
            <div class="qr big" role="img" aria-label="PromptPay QR code placeholder"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/></svg><span>PromptPay QR appears here</span></div>
            <div class="scan-info">
              <p class="exact"><span>Transfer exactly</span><b id="exact" data-thb="349">฿349</b><button type="button" class="copy" id="copy-amount">Copy</button></p>
              <p class="rule"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.1"/></svg>The amount must match to the baht. Scan with any Thai banking app.</p>
              <details class="manual">
                <summary>Transfer by account number instead <svg class="icon plus" aria-hidden="true"><use href="#plus"/></svg></summary>
                <dl>{copy_row('Account name', 'Hypatia', True)}{copy_row('PromptPay', '000-000-0000', True)}</dl>
              </details>
            </div>
          </div>
        </section>

        <section class="pay-card" aria-labelledby="s2">
          <h2 id="s2"><span class="num">2</span>Upload your slip</h2>
          <form id="slip-form" novalidate>
            <label class="drop" for="slip" id="drop">
              <input type="file" id="slip" accept="image/*" class="sr-only" aria-describedby="slip-rules slip-error">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5m0 0L7.500 9.500M12 5l4.500 4.500M5 16.500V18a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 19 18v-1.500"/></svg>
              <span class="drop-title" id="drop-title">Choose the slip image</span>
              <span class="drop-sub" id="drop-sub">or drop it here · JPG or PNG</span>
            </label>
            <p class="field-error" id="slip-error" hidden>Choose your slip image first.</p>
            <ul class="rules" id="slip-rules">
              <li>Upload within 15 minutes of the transfer.</li>
              <li>Each slip works once.</li>
            </ul>
            <button class="btn primary wide">Send slip <svg class="icon arrow" aria-hidden="true"><use href="#arrow"/></svg></button>
            <p class="fineprint block center">Paying means you accept the <a href="#">refund terms</a>.</p>
          </form>
        </section>
      </div>

      <section class="pay-card result" data-state="pending" hidden aria-labelledby="r-pending">
        <span class="result-icon wait" aria-hidden="true"><svg class="icon clock"><use href="#clock"/></svg></span>
        <h2 id="r-pending" tabindex="-1">Waiting for approval</h2>
        <p>We have your slip and are checking it. You can close this page. <span data-what>Your plan starts as soon as the slip is approved.</span></p>
        <div class="actions"><a class="btn secondary" href="billing.html">Back to plans</a></div>
      </section>

      <section class="pay-card result" data-state="approved" hidden aria-labelledby="r-ok">
        <span class="result-icon ok" aria-hidden="true"><svg class="icon check"><use href="#check"/></svg></span>
        <h2 id="r-ok" tabindex="-1">Payment received</h2>
        <p id="ok-line"><b data-item>Plus</b> is active now. Thank you for using Kyber.</p>
        <div class="actions"><a class="btn primary" href="#">Open chat <svg class="icon arrow" aria-hidden="true"><use href="#arrow"/></svg></a><a class="btn secondary" href="receipt.html">View receipt</a></div>
      </section>

      <section class="pay-card result" data-state="rejected" hidden aria-labelledby="r-no">
        <span class="result-icon bad" aria-hidden="true"><svg class="icon close"><use href="#close"/></svg></span>
        <h2 id="r-no" tabindex="-1">We could not approve this slip</h2>
        <p>This usually means one of three things:</p>
        <ul class="rules"><li>The amount on the slip is not exactly <b data-thb="349" data-total>฿349</b>.</li><li>The slip was uploaded more than 15 minutes after the transfer.</li><li>The slip has been used before.</li></ul>
        <div class="actions"><button type="button" class="btn primary" data-set="pay">Upload another slip</button><a class="btn secondary" href="#">Contact us</a></div>
      </section>
    </div>

    <aside class="order" aria-labelledby="order-h">
      <h2 id="order-h">Order</h2>
      <dl class="pay-lines">
        <div><dt id="o-item">Plus</dt><dd id="o-per">1 month</dd></div>
        <div><dt>Price</dt><dd data-thb="349" id="o-price">฿349</dd></div>
        <div id="o-disc-row" hidden><dt>Coupon <span id="o-code"></span></dt><dd id="o-disc"></dd></div>
        <div class="total"><dt>Total</dt><dd data-thb="349" id="o-total">฿349</dd></div>
      </dl>
      <form class="inline-form" id="coupon-form"><label class="sr-only" for="coupon">Coupon code</label><input id="coupon" placeholder="Coupon code" autocomplete="off" spellcheck="false"><button class="btn secondary small">Apply</button></form>
      <p class="notice left" role="status" id="coupon-note"></p>
      <div class="currency" role="group" aria-label="Currency"><button type="button" data-currency="THB" aria-pressed="true">฿ THB</button><button type="button" data-currency="USD" aria-pressed="false">$ USD</button></div>
      <p class="fineprint block">You pay in baht. The dollar amount is shown at $1 = ฿34.5 for reference.</p>
    </aside>
  </div>

  <div class="preview-bar" role="group" aria-label="Design preview: page state">
    <span>Design preview · show state</span>
    <button type="button" data-set="pay" aria-pressed="true">Pay</button>
    <button type="button" data-set="pending" aria-pressed="false">Waiting</button>
    <button type="button" data-set="approved" aria-pressed="false">Approved</button>
    <button type="button" data-set="rejected" aria-pressed="false">Not approved</button>
  </div>
</section>
'''

CHECKOUT_JS = r'''
const RATE = 34.5, q = new URLSearchParams(location.search);
const item = q.get("item") || "Plus", per = q.get("per") || "1 month", amount = Math.max(1, Math.round(+q.get("amount") || 349));
let currency = "THB";
const money = (thb) => currency === "THB" ? "฿" + Number(thb).toLocaleString("en-US") : "$" + (thb / RATE).toFixed(2);
const topup = item === "Wallet top-up";
one("#item-name").textContent = item; one("#o-item").textContent = item; one("#o-per").textContent = per;
if (topup) one("#pay-h1").firstChild.textContent = "Pay for your ";
for (const el of all("[data-item]")) el.textContent = item;
for (const el of all("[data-what]")) el.textContent = topup ? "The money is added to your Wallet as soon as the slip is approved." : "Your " + (/pack/i.test(item) ? "pack" : "plan") + " starts as soon as the slip is approved.";
if (topup) one("#ok-line").textContent = "฿" + amount.toLocaleString("en-US") + " is in your Wallet now. Thank you for using Kyber.";
for (const id of ["exact", "o-price", "o-total"]) one("#" + id).dataset.thb = amount;
for (const el of all("[data-total]")) el.dataset.thb = amount;
document.title = "Pay for " + item + " · Kyber";
function paint() {
  for (const el of all("[data-thb]")) el.textContent = (el.id === "exact" || el.hasAttribute("data-total")) ? "฿" + Number(el.dataset.thb).toLocaleString("en-US") : money(el.dataset.thb);
  for (const b of all("[data-currency]")) b.setAttribute("aria-pressed", b.dataset.currency === currency);
}
for (const b of all("[data-currency]")) b.addEventListener("click", () => { currency = b.dataset.currency; paint(); });
paint();

async function copyText(button, text) {
  try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Press Ctrl+C"; }
  setTimeout(() => (button.textContent = "Copy"), 1600);
}
one("#copy-amount").addEventListener("click", (e) => copyText(e.currentTarget, String(amount)));
for (const b of all("[data-copy]")) b.addEventListener("click", () => copyText(b, b.dataset.copy));

// Slip
const slip = one("#slip"), drop = one("#drop");
function picked() {
  const f = slip.files[0];
  drop.classList.toggle("has-file", !!f);
  one("#drop-title").textContent = f ? f.name : "Choose the slip image";
  one("#drop-sub").textContent = f ? "Tap to choose a different image" : "or drop it here · JPG or PNG";
  one("#slip-error").hidden = true;
  setStep(f ? 2 : 1);
}
slip.addEventListener("change", picked);
for (const type of ["dragenter", "dragover"]) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.add("over"); });
for (const type of ["dragleave", "drop"]) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.remove("over"); });
drop.addEventListener("drop", (e) => { if (e.dataTransfer.files.length) { slip.files = e.dataTransfer.files; picked(); } });
one("#slip-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!slip.files.length) { one("#slip-error").hidden = false; return slip.focus(); }
  setState("pending", true);
});
one("#coupon-form").addEventListener("submit", (e) => {
  e.preventDefault();
  one("#coupon-note").textContent = one("#coupon").value.trim() ? "Coupons are not connected in this design preview." : "Enter a coupon code.";
});

// States
function setStep(n) {
  for (const li of all(".stepper li")) {
    const s = +li.dataset.step;
    li.toggleAttribute("aria-current", s === n); if (s === n) li.setAttribute("aria-current", "step");
    li.classList.toggle("done", s < n);
  }
}
function setState(name, focus) {
  for (const el of all("[data-state]")) el.hidden = el.dataset.state !== name;
  for (const b of all(".preview-bar [data-set]")) b.setAttribute("aria-pressed", b.dataset.set === name);
  setStep({ pay: slip.files.length ? 2 : 1, pending: 2, approved: 3, rejected: 2 }[name]);
  one(".stepper").classList.toggle("failed", name === "rejected");
  if (focus) { const h = one(`[data-state="${name}"] h2`); h && h.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: "smooth" }); }
}
for (const b of all("[data-set]")) b.addEventListener("click", () => setState(b.dataset.set, !b.closest(".preview-bar")));
'''

# ------------------------------------------------------------------ receipt
RECEIPT = '''
<section class="wrap receipt-page">
  <div class="receipt-bar no-print">
    <a class="back" href="billing.html"><svg class="icon arrow flip" aria-hidden="true"><use href="#arrow"/></svg>Plans and top-up</a>
    <button type="button" class="btn primary small" id="print"><svg class="icon download" aria-hidden="true"><use href="#download"/></svg>Print / Save PDF</button>
  </div>

  <article class="paper" aria-labelledby="receipt-h">
    <header class="paper-head">
      <div class="seller"><svg class="logo mark" aria-hidden="true"><use href="#mark"/></svg><div><p class="seller-name">Kyber</p><p>by Hypatia</p></div></div>
      <div class="doc"><h1 id="receipt-h">Receipt</h1><p>No. <span class="mono">R-000123</span> <span class="pill no-print">Sample</span></p></div>
    </header>
    <dl class="paper-meta">
      <div><dt>Billed to</dt><dd><span id="b-name" hidden></span><span id="b-address" hidden></span><span id="b-tax" hidden></span><span class="muted-on-company" id="b-email">uicheck@kyber.test</span></dd></div>
      <div><dt>Date</dt><dd>6 December 2026</dd></div>
      <div><dt>Paid by</dt><dd>PromptPay</dd></div>
    </dl>
    <table class="lines">
      <thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead>
      <tbody><tr><td>Pro · 1 month</td><td>฿749</td></tr></tbody>
      <tfoot><tr><th scope="row">Total</th><td>฿749</td></tr></tfoot>
    </table>
    <footer class="paper-foot">
      <p class="paid"><svg class="icon check" aria-hidden="true"><use href="#check"/></svg>Paid · thank you for using Kyber</p>
      <p>This document is a receipt, not a tax invoice.</p>
      <p>Kyber by Hypatia · © 2026 Hypatia</p>
    </footer>
  </article>

  <details class="company no-print">
    <summary><span><b>Issue in a company name</b><small>Add the buyer's name, address and tax ID. It applies to all your receipts.</small></span><svg class="icon plus" aria-hidden="true"><use href="#plus"/></svg></summary>
    <form id="company">
      <div class="field"><label for="c-name">Company or buyer name</label><input id="c-name" maxlength="120" autocomplete="organization"></div>
      <div class="field"><label for="c-address">Address</label><textarea id="c-address" rows="2" maxlength="400" autocomplete="street-address"></textarea></div>
      <div class="field"><label for="c-tax">Tax ID</label><input id="c-tax" inputmode="numeric" maxlength="20" aria-describedby="c-tax-help c-tax-error" autocomplete="off"><p class="fineprint block" id="c-tax-help">13 digits.</p><p class="field-error" id="c-tax-error" hidden>A Thai tax ID has 13 digits.</p></div>
      <button class="btn secondary small">Save</button>
      <p class="notice left" role="status" id="company-note"></p>
    </form>
  </details>
</section>
'''

RECEIPT_JS = r'''
one("#print").addEventListener("click", () => print());
one("#company").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = one("#c-name").value.trim(), address = one("#c-address").value.trim(), tax = one("#c-tax").value.replace(/\D/g, "");
  const bad = one("#c-tax").value.trim() && tax.length !== 13;
  one("#c-tax").setAttribute("aria-invalid", !!bad); one("#c-tax-error").hidden = !bad;
  if (bad) return one("#c-tax").focus();
  const set = (id, text) => { const el = one(id); el.textContent = text; el.hidden = !text; };
  set("#b-name", name); set("#b-address", address); set("#b-tax", tax ? "Tax ID " + tax : "");
  one("#b-email").classList.toggle("dim", !!name);
  one("#company-note").textContent = "Shown on the receipt above. This design preview does not save it.";
});
'''

(HERE / 'checkout.html').write_text(shell('Pay · Kyber', 'Pay for a Kyber plan, token pack or Wallet top-up with PromptPay.', 'billing', CHECKOUT, CHECKOUT_JS))
(HERE / 'receipt.html').write_text(shell('Receipt · Kyber', 'Receipt for a Kyber payment.', 'billing', RECEIPT, RECEIPT_JS))
print('built 3')
