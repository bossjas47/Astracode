# Build rules for OpenDex phase 2 work packages

You implement ONE work package from `design/plans/opendex-2/PLAN.md` (named in your task). The approved screens are in `design/mockups/kyber-4/opendex-2.html`.

## Scope cuts (apply to every package)

- **Do not build package A's execution ledger** (`dex_exec`, `dex_origin`, `dex_meter`, leases, `usage.dex_exec_id`, the fifth chat context argument). Keep the existing accounting in `src/dex.js` (`spentToday`, `jobSpent`, `askModel` cost query). Where the plan says "A", use the existing functions in `src/dex.js` and add small exported helpers there only if you really need them.
- Prefer the simplest design that keeps the plan's **security rules** (tenant checks on every query, approval gate enforced in code, secrets sealed with the existing `seal/unseal` helpers, SSRF blocking, size/time/rate limits, signature checks). Security rules are not optional; ceremony is.
- Keep every existing behaviour and test working. OpenDex stays behind `settings.opendex` / the existing access check.

## Repo rules

- Cloudflare Worker, native ES modules, Web APIs only. No npm dependencies, no bundler. Do not run `tools/pages.mjs`.
- New D1 tables/columns are created lazily (copy the `ensure` pattern in `src/dex.js`). Bind every value. Always filter by `user_id`.
- UI: one stylesheet `astracode/public/style.css`; English button labels; reuse existing classes from `public/dex.js` / `style.css`.
- Code comments may be Thai or English; keep them short.
- Do not change prices, plan limits, multipliers, or the system prompt of any "Uncen" model. No real network calls in tests.
- Never put emails, tokens or customer data in code, tests or logs.

## Tests (run from `astracode/`)

- Your package's tests in `tests/<name>.test.mjs` using `node:test` and the helpers in `tests/helpers.mjs` (look at `tests/dex.test.mjs` for how OpenDex is tested with a fake model).
- Before finishing run: `npx --yes eslint@9 src public/dex.js`, `node --check` on any changed `public/*.js`, then `timeout 380 npm test > /tmp/t.out 2>&1; grep -E "^# (pass|fail)" /tmp/t.out` — it must report `fail 0`.
- Commit nothing; just leave the working tree changed. At the end print: files changed, endpoints added, tables added, tests added, anything from the plan you did not build and why.
