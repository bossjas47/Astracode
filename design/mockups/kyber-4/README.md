# Kyber 4.0 page mockups

Static mockups for the next look of the site. Nothing here is loaded by the app.

| File | Page | Notes |
|---|---|---|
| `landing.html` | Home | Source of the design system (colours, type, buttons, coast artwork) |
| `pricing.html` | Public pricing | All plans and the per-token table |
| `login.html` | Log in / Sign up | |
| `developers.html` | Developer API | Install snippets mirror `astracode/public/pages.js` |
| `billing.html` | Plans and top-up (signed in) | Plans with icon feature lists, token packs, Wallet top-up |
| `account.html` | Account (signed in) | |

Open any file in a browser. Links between pages work when the files stay in this folder.

`login`, `developers`, `billing` and `account` are generated: edit `build.py`, `build2.py`,
`extra.css`, `extra2.css` or `shared.js`, then run `python3 build.py && python3 build2.py`.
They reuse the styles and artwork inside `landing.html`.

Stand-ins: the 3D model viewer, the PromptPay QR, every form, and the two payment history rows.
Account figures belong to the internal test account. `packs.json` is a snapshot of the token pack list.

## Payment pages

- `checkout.html` — full payment page: order, exact amount, PromptPay QR placeholder, slip upload, and the waiting / approved / not approved states (switch them with the "Design preview" bar at the bottom). Opens from the payment box in `billing.html` with `?item=&amount=&per=`.
- `receipt.html` — receipt with print styles and the "Issue in a company name" form.
- Built by `build3.py` with `extra3.css`. Account name, PromptPay number and receipt number are samples.
