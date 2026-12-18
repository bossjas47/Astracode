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

## Public pages

Built by `build4.py` with `extra4.css`: `blog.html` (articles and "What's new" with roadmap votes), `post.html` (article), `status.html`, `support.html` (signed in, with a request thread), `security.html`, `terms.html`, `gallery.html`, `share.html` (shared chat), `404.html`.

- `status.json` is a snapshot of the public `/api/status` taken on 18 Dec 2026. The page renders it as is.
- Blog, roadmap, changelog and gallery are empty on the live site today, so those pages show sample content with a "Sample" tag. The "Design preview" bar switches to the empty state.
- Security and terms are English translations of the Thai text in `astracode/public/pages.js` and `app.js`. They have not had a legal review.

## Chat

`chat.html`, built by `build5.py` with `extra5.css`. A full-screen app layout, with no site header or footer.

- The dashed "New / Chat / Canvas" switch in the top bar is a design-preview control. It is not part of the product.
- Sending a message streams a fixed sample answer. No model is called.
- Chat titles, token figures and the Pomodoro artifact are samples.

## Code page

`build6.py` and `extra6.css` build `code.html`. It reuses the chat page styles (`extra5.css`) and has two screens, switched by the dashed design-preview control or by the `#ide` hash:

- Start: a project box, template chips and a list of recent projects.
- Editor: file list, file tabs, a read-only code view, the run panel (Output, Console, Problems, Terminal), the Agent panel and Preview. Under 900px the four panels become bottom tabs.

All projects, files and agent steps are sample data. The Chat and Code switch in both sidebars now links the two pages.
