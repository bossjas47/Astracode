---
name: Kyber
description: Kyber V1. Content fills the screen, controls float above it as islands of liquid glass, and square points of light do the talking. Light by default, dark available.
colors:
  ground: "#f1f1ee"
  solid: "#fbfbf9"
  fill: "rgba(25, 26, 24, .055)"
  line: "rgba(25, 26, 24, .13)"
  ink: "#191a18"
  body: "#31322e"
  muted: "#5d5e59"
  accent: "#c3441e"
  dot: "#d15a2f"
  green: "#1c6b4b"
  red: "#ae2318"
  rainbow: ["#14b8d9", "#4b4fe0", "#d9409a"]
  dark-ground: "#121311"
  dark-solid: "#242522"
  dark-ink: "#f7f5ef"
  dark-body: "#dcdad3"
  dark-muted: "#a8a8a1"
  dark-accent: "#ff885d"
  dark-green: "#79d5a7"
  dark-red: "#ff9a8d"
typography:
  sans: "Inter, Anuphan, Noto Sans Thai, system-ui, sans-serif"
  mono: "JetBrains Mono, ui-monospace, Anuphan, monospace"
  start: { fontSize: "clamp(29px, 2.1vw + 14px, 43px)", fontWeight: 600, letterSpacing: "-0.012em" }
  answer: { fontSize: "16.5px" }
  body: { fontSize: "15px", lineHeight: 1.6 }
  smallest: { fontSize: "13px" }
rounded:
  island: "22px"
  sheet: "28px"
  pill: "999px"
---

# Design System: Kyber V1

Taken from `astracode/public/style.css` (section `Kyber V1`) on 24 Dec 2026. When this file and the stylesheet disagree, the stylesheet is right: fix this file.

The look the site had before (5.0: paper, serif headings, hairlines) is still in the code as the way back: `ui_v1` = `0` in the admin settings for everyone, `?ui=4` for one device.

## Where the styles live

| Surface | Where | Notes |
|---|---|---|
| Every page | `Kyber V1` section at the end of `public/style.css` | flat rules, each starts with `html.v1`; tokens `--v-*` |
| OpenDex | `DEX_V1` in `public/dex.js` | shadow root, so the glass rules are a copy (a test keeps them equal) |
| Light, glass, holograms | `public/v1.js` | drawn on canvas, falls back by itself on slow devices |
| Page bodies | `public/v1pages.js` | home, sign-in, plans, prices, account, API, Arena, sites, library |

Approved screens to match: `design/mockups/kyber-v1/` (kept on the work branch, not on `main`).

## Layout

- The content is the page. Nothing frames it: no fixed bar, no sidebar column, no page-wide cards.
- Controls float. Desktop: one island on the left (Chat, Code, Dex, then the list of this page), a small capsule on top (model and effort), one round button top right, one capsule at the bottom. Phone: the same, with the island behind the menu button.
- **The bottom capsule holds the next thing to do**: type a message, choose a plan, search settings, copy the base URL. One per page.
- From 900px the island stays open. Check 390px and 1280px.
- **The work panel** is the one island on the right of Chat. It holds the work, never controls of the site: up to four tabs (Output, Files, Plan, Sources), and a tab exists only when the job has something for it. Plain talk has no panel and no button.
  - Wide screens: it opens by itself when real work starts, beside the conversation; between 900 and 1199px the list on the left steps aside while it is open. Phone: full page, tabs at the bottom where the thumb is, opened by the button in the top row (only an Excel or Word file just made still opens by itself, as before).
  - The panel is a solid plate, not glass: it is read for minutes. Orange marks only the step at work and the thing picked. Publish is the one ink button.
  - What waits for the customer's answer stands first in Plan and can be answered there.
- **A code box in an answer** stays dark in both themes, so everything on it takes light text (4.5:1 and more, with the mouse on it too) and never the ink of the page. Its top is one line: the file name gives way first, and a narrow box (a phone, or Chat beside the open panel) keeps icons and short words.

## Material

- Glass is for controls only, never for text to read, and never glass on glass. Content sits on `solid` or `fill`.
- Glass has a dark hairline, a light in two opposite corners with a trace of rainbow, and frost behind its text. Chrome on a computer bends what is behind it; other browsers frost it; weak devices and "more contrast" get a solid plate.
- A panel grows out of the button that opened it and goes back into it.

## Light

- One picture language: square points on a grid, drawn by `dots.js` and `v1.js`. Never circles, never a photo.
- Light is at full strength when a page starts something (new chat, new job, plans, sign-in) and calms down as soon as there is work to read. While the AI works, the light runs around the composer.
- Orange belongs to the light, the selected thing and warnings about cost. Main buttons are ink.
- Holograms: company marks, the crystal, Dex faces and small drawings built from the same points, with cyan and pink on the edges only. One per screen.
- Amounts are countable points where possible (one point is 1% of the plan).
- **The plans page is a slider** (asked for by the owner, 29 Dec 2026; keep it): the same control as effort, in the bottom capsule, with every plan name under it, price and button beside it. The first screen speaks only about the plan on the slider: one big number, at most three lines, the yearly switch. The figure (one point per unit of limit) and the light behind the capsule grow with the plan. Tabs switch between Personal, Team and Try 7 days without redrawing the page. Below the fold every plan is a row with the same points, so nothing is hidden behind a tab; a row goes straight to payment.
- A capsule that floats over a list turns to thicker glass as soon as the page is scrolled (`V1.glow(...).to(0)` does it), so the text behind never competes with the text in it.

## The crystal and the Dexes

- **The logo** is the crystal's face in 16×16 lit dots (chosen by the owner, 26 Dec 2026). Up to 48 px the dots touch and there is no tile, so every dot lands on whole pixels: use heights of 16, 32 or 48. Above that the dots have gaps, on the dark tile for app icons. The word Kyber beside it stays Inter semibold in ink. One drawing in `astracode/public/dots.js` (`LOGO`); `node tools/icons.mjs` rebuilds every file, `brand/` included.
- **The crystal** is Kyber's mascot: the logo's cyan, indigo and pink with one orange light inside. New chat, the thinking line and the not-found page. It can be switched off in Settings. Never next to prices, errors about money or admin pages.
- **Dex faces** are one colour each on a near-black tile (18 faces, 8 colours). The face shows the state: idle, thinking, working, asks you, done, asleep, in trouble.
- Reduced motion or a slow device gets the same picture standing still, never an empty space.

## Rules that keep it usable

- Touch targets 44px. Contrast at least 4.5:1, also over a customer's own picture behind Chat. Focus ring always visible.
- Customer labels are English with a Thai option; admin is Thai. Thai needs more line height and no negative tracking on long headings.
- A tap answers at once: change the selection, then load.
- Say what happened and what to do next, including when a page is empty.
- Class names starting `v-` are shared by the whole site: scope them to their page before reusing one.
