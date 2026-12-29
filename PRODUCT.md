# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Mostly phones. Thai speakers first, with international visitors welcome since 4.0.
- People who chat with AI every day.
- Developers and students who use Code, GitHub sync and the API.
- Small teams that share a plan and a quota.
- Owners of small sites and shops who hand work to a team of Dexes.

## Product Purpose
Kyber (formerly AstraCode, by Hypatia) gives one account many AI models, billed in baht. Success: someone pays by PromptPay, picks a model or leaves it on Auto, and finishes real work without a foreign card.

## Positioning
Four things a global competitor cannot truthfully copy together: baht prices with PromptPay and credit topped up in baht; many models in one place; Code that edits and previews projects in the browser; and OpenDex, a team of agents that asks before anything irreversible. There is also an OpenAI- and Anthropic-compatible API (`/v1`).

## Operating Context
- Production: https://kyber.hypatir.dev. Also a desktop app (Electron) and an Android shell of the website.
- Customer pages are English by default with a Thai switch; admin is Thai. The chat composer placeholder is Thai on purpose.
- Usage is metered as real cost in baht and shown as a percent of two windows, 4 hours and a week. Overflow is paid from credit, the baht balance in the account (called Wallet until 29 Dec 2026).
- Payment is a PromptPay slip, checked automatically. Login: email, Google, LINE, passkey, optional 2FA.
- Plans, prices, models and blog posts live in the database. Read them from the site, never from old documents.

## Capabilities
Chat, Deep research, files and Canvas, meetings, Code, Kyber Cloud (a computer the AI works on), Agent, OpenDex (Dexes, plans, schedules, webhooks, API connections, public replay), Sites (publish a project or an artifact), bots, API, admin.

## Constraints
- Plain HTML, CSS and classic scripts on a Cloudflare Worker. No framework, no build step, strict CSP.
- `preview`, `node-runner` and customer sites run untrusted code in a sandbox with their own CSP.
- Prices, multipliers and plan limits change only when the owner says so.

## Brand Commitments
Name: Kyber. Maker: Hypatia. "Harness" is the desktop program; "Kyber Cloud" is a place Chat works in. Assets: `public/icon.svg`, `public/og.png`, `brand/` (all built by `astracode/tools/icons.mjs`).

## Evidence on Hand
Public status page with real uptime, and unedited model output in `public/showcase/`. No testimonials, customer logos or press. Do not invent any.

## Product Principles
1. Show cost and what is left, plainly, in baht.
2. Every core flow works one-handed on a phone.
3. Many models, one calm surface.
4. Code and agents must not scare people who only chat.
5. Ask before anything that cannot be undone, and never pretend an incomplete result is complete.

## Accessibility & Inclusion
Thai script must render well: line height, no clipped marks, readable at small sizes. Keep contrast and 44px touch targets.
