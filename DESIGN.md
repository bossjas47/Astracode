---
name: Kyber
description: Kyber 4.0. Warm paper ground, near-black ink, serif headings, one burnt-orange accent, hairlines instead of boxes. Light by default, dark available.
colors:
  paper: "#fdfcf9"
  surface: "#ffffff"
  wash: "#f5f4ef"
  line: "#e3e2dc"
  ink: "#191a18"
  body: "#464743"
  muted: "#62635e"
  accent: "#c3441e"
  green: "#237353"
  dark-paper: "#171817"
  dark-surface: "#21221f"
  dark-wash: "#1d1f1d"
  dark-line: "#383a37"
  dark-ink: "#fcfaf4"
  dark-muted: "#acaca7"
  dark-accent: "#ff885d"
  dark-green: "#79d5a7"
typography:
  serif: "Newsreader, Noto Serif Thai, Times New Roman, serif"
  sans: "Inter, Anuphan, Helvetica Neue, Arial, sans-serif"
  mono: "JetBrains Mono, SFMono-Regular, Consolas, monospace"
  h2: { fontSize: "clamp(46px, 4.55vw, 70px)", fontWeight: 450, letterSpacing: "-0.052em" }
  body: { fontSize: "16px", lineHeight: 1.55 }
rounded:
  pill: "999px"
---

# Design System: Kyber 4.0

Taken from `astracode/public/style.css` on 22 Dec 2026. When this file and the stylesheet disagree, the stylesheet is right: fix this file.

## Where the styles live

One file: `public/style.css`. Later sections override earlier ones. The file still opens with the old AstraCode, UI 2.5 "Noir" and UI 3 layers; they carry base rules but **not the current look**. Work in the 4.0 sections:

| Surface | Section or selector | Tokens |
|---|---|---|
| Public pages, account, billing | `K4 …` sections, everything under `.k4` | `--paper --ink --body --muted --line --surface --wash --accent --green --serif --sans --mono` |
| Chat, Kyber Cloud, Code | `body:is([data-page=chat], [data-page=cowork], [data-page=code])` | old names, new values: `--obsidian` = ground, `--porcelain` = ink, `--steel` = line, `--ash` = muted, `--ink-btn` |
| OpenDex | shadow root, CSS string in `public/dex.js` | its own copy: `--paper --ink --muted --line --accent --green` |
| Admin | `ui4-admin.css` section | base tokens, Thai labels |

Approved screens to match: `design/mockups/kyber-4/` (kept on the work branch, not on `main`).

## Look

- Light is the default; dark appears only when the user picks it (or Auto). Every change works in both.
- Structure comes from space, serif headings and 1px lines. Repeated items are rows split by lines before they are cards.
- One accent, burnt orange: links, focus rings, the selected or current thing. Green means success or live. Everything else is ink on paper.
- Primary button: ink pill with white text. Secondary: hairline pill.
- Glass is for things that float (top bar, menus) and turns solid on weak devices (`data-lite`). Panels and cards stay flat.
- Serif is for headings on public pages and the opening question in Chat and Code. Interface text is sans. Mono is for code, token counts and multipliers.

## Rules that keep it usable

- Touch targets 44px. Focus ring 3px accent, 3px offset.
- Customer labels are English with a Thai option; admin is Thai. Thai needs more line height and no negative tracking on headings (`:lang(th)` rules).
- A tap answers at once: change the selection and show the skeleton (`.skel` in OpenDex), then load.
- Say what happened and what to do next, including when something is missing or waiting.
- Respect `prefers-reduced-motion`.
- Phone first: check 390px and 1280px before shipping.
