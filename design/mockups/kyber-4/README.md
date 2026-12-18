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

`build6.py` and `extra6.css` build `code.html`. It reuses the chat page styles (`extra5.css`) and has two screens, switched by the dashed design-preview control or by the `#ide` hash.

Start screen: project box with tools, model, thinking level, GitHub repo, templates and recent projects.

Editor screen, following the layout of the real `code.js`:

- Top bar: find a file (Ctrl+P), panel toggles, Git, Publish, Run, project menu.
- Activity bar and side panel: Explorer (filter, folders, new, rename, duplicate, delete, upload), project search with replace all, Git, History.
- Editor: tabs, editable code with colours and line numbers, Split, Undo, Redo, Find, Format, Wrap, AI suggest, Save, a quick command bar and Ask AI for the selection.
- Run panel: Output, Console, Terminal, Problems.
- Right panel: AI chat with tools, attachments, model, thinking level and option chips, or Preview with screen sizes.
- Status bar: branch, problems, cursor position, language, limit.

These parts really work in the mockup: editing, save, history restore, problems check for JS and JSON, Run (the project runs in a sandboxed frame and its console output is captured), project search and replace, file operations, export as one HTML file, and a small terminal (`ls`, `cat`, `node --check`, `clear`).

These parts are for show and say so in a message: the AI answers, zip import and export, Git push and pull request, Publish, sub-agent team, Kyber Cloud, page audit scores and the linked local folder.

Class names `.sheet`, `.pick`, `.switch`, `.steps`, `.wrap` and the id `#code` are taken by the landing styles or the icon sprite, so this page uses `.dlg`, `.sel`, `.onoff`, `.did`, `.softwrap` and `#hl`.

## What's new dialog and promo images

`build7.py` and `extra7.css` build `whatsnew.html`: the dialog a returning user sees once after the update (4 slides, Back, Next, dots, arrow keys). The slide art is drawn in the same style as the landing feature cards.

The same page renders the promo images in `promo/`: `?poster=0` to `?poster=3` give the four 1200 × 1200 images and `?board` gives the 1600 × 900 one.

Facebook posts: `whatsnew.html?fb=0` to `?fb=4` give five 1080 × 1350 images (`promo/fb-*.png`) with an English headline and Thai text. Thai uses Noto Serif Thai for the headline and IBM Plex Sans Thai for the body, loaded from Google Fonts. Render them only after `document.fonts.ready`, or the Thai falls back to a system font.
