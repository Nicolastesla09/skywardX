# SkywardX — Upgrade Progress Tracker

- **Source Plan**: `PLAN.md` (P0–P2 Commercialization Upgrade)
- **Integration Base**: `feature/android-revenuecat` @ `aedaefd646743c09e1881625a9587f100b518a27`
- **Active Branch**: `feat/sky-p0-auth-physics-katex`

## Work Packages

| Order | Ticket | Scope | Priority | Status | Notes |
|---:|---|---|---:|---|---|
| 1 | `SKY-001` | AI coordination rules (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.agents/rules/`) & handoff docs | P0 | Done | Baseline 14 tests passing (7 worker + 7 mobile) |
| 2 | `SKY-002` | Physics & baseline regression test suite (`tests/physics-regression.test.mjs`) | P0 | Done | 4 invariant tests passing + 5 documented TODOs for SKY-006 |
| 3 | `SKY-003` | Cloudflare Worker, D1 `users`/`user_sessions`, Google OAuth PKCE + native ID token verify | P0 | Done | Worker PKCE + JWKS RS256 + D1 single-owner tests passing |
| 4 | `SKY-004` | Google Sign-In UI on Web + Android Credential Manager & AndroidKeyStore | P0 | Done | Web PKCE modal, Credential Manager plugin, Keystore storage, Pro tier copy |
| 5 | `SKY-005` | Full Founder entitlements (Pro + Educator + Owner) & server-verified badge UI | P0 | Done | Founder unlocks Pro+Educator+Owner; tests/entitlements.test.mjs passing |
| 6 | `SKY-006` | Fix 5 scientific bugs (BH mass sync, `0c`, Binet, Proxima Centauri, provenance/photometry) | P0 | Done | All 9 physics regression tests actively passing (0 TODOs) |
| 7 | `SKY-007` | Bundle offline KaTeX + redesign 5-component textbook physics equations UI | P0 | Done | Offline KaTeX 0.19.1 + 20 woff2 fonts + MathML + sw.js + equations-katex tests |
| 8 | `SKY-008` | Upgrade Physics Lab UX (3 knowledge levels: Basic / Advanced / Deep-dive) | P1 | Done | `app/physics/lab-ui.js`, `assets/physics-lab.css`, Phenomenon Explainer, Next Experiment stepper, cultural separation banners, 4 new tests (37/37 total) |
| 9 | `SKY-009` | App-wide UI/UX upgrade (44×44 touch targets, 14–16px body, i18n parity) | P1 | Done | `assets/ui-upgrade.css`, `app/localization/i18n-v32.js`, `app/ui/ux-controls.js`, Basic/Advanced UI mode, `#account-section-heading`, 100% VI/EN parity (41/41 total) |
| 10 | `SKY-010` | WebGL context loss recovery, adaptive quality, battery/cache optimization | P1 | Done | `app/core/lifecycle.js`, `assets/sky-webgl.js`, background render pause, DPR governor, `#webgl-recovery-banner`, `#boot-recovery-screen` (45/45 total) |
| 11 | `SKY-011` | Modularize `index.html` (>20k lines) into `app/` modules | P1 | Done | Extracted `app/core/storage.js` (`SkyStorage`) and `app/astronomy/catalog-blackholes.js` (`SKY_BLACKHOLES`) + SW/disk/mobile marker parity tests (48/48 total) |
| 12 | `SKY-012` | Sync RevenueCat entitlements with Skyward backend account ID | P1 | Done | `worker/schema.sql` (`user_entitlements`), `worker/src/revenuecat.js`, webhook + `/api/entitlements/revenuecat/sync`, `license-client.js`, `mobile/app.mjs`, Founder invariant preserved (49/49 total) |
| 13 | `SKY-013` | Real Android device verification & signed APK/AAB packaging | P1 | Backlog | — |
| 14 | `SKY-014` | Google Play Store release readiness | P2 | Backlog | — |

## External Infrastructure Pending Owner Action (Outside Repo)
1. Provision Cloudflare D1 database (`wrangler d1 create skywardx-licenses`) and set `database_id` in `worker/wrangler.toml`, then apply `worker/schema.sql`.
2. Create Google Cloud OAuth 2.0 Web Client ID + Client Secret and Android OAuth Client ID (matching `app.skywardx.mobile` + release/debug SHA-1).
3. Configure Worker secrets (`JWT_SECRET`, `GOOGLE_WEB_CLIENT_SECRET`) and vars (`GOOGLE_WEB_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID`, `ALLOWED_ORIGIN`) and deploy Worker.
4. Set Netlify environment variable `SKYWARD_API_ORIGIN` to the deployed `https://...workers.dev` origin and redeploy web.
5. Verify Google Sign-In with `lengocson0309@gmail.com` on real web & Android device (Founder acceptance checklist).
