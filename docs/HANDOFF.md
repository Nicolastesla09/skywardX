# SkywardX — Session Handoff (`docs/HANDOFF.md`)

- **Branch**: `feat/sky-p0-auth-physics-katex` (stacked on `origin/feature/android-revenuecat` @ `aedaefd`)
- **Last Updated**: 2026-12-13
- **Active Coding Model**: Antigravity Gemini Hydrogen High (per `AGENTS.md`)

## 1. Completed Items (`SKY-001` .. `SKY-012`)

| Ticket | Commit SHA | Summary |
|---|---|---|
| `SKY-001` | `42c5dd9` | Multi-AI coordination contract (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.agents/rules/skyward-coordination.md`), `docs/PROGRESS.md`, `docs/ADR-001-p0-architecture.md` |
| `SKY-002` | `b2ab30f` | Baseline scientific defect audit (`docs/KNOWN-ISSUES-BASELINE.md`) and physics regression test harness (`tests/physics-regression.test.mjs`) |
| `SKY-003` | `de022f9` | Server-side Google OAuth PKCE + JWKS RS256 ID token verification + single-owner D1 `google_sub` binding (`lengocson0309@gmail.com`) + `pro` tier in Worker |
| `SKY-004` | `1df10ca` | Web + Android Google Sign-In UI (`SkywardAuthPlugin.java`, AndroidKeyStore AES-GCM), mobile RevenueCat build isolation parity |
| `SKY-005` | `c6fa81d` | Verified Founder (`owner: true`) full `pro` + `educator` + `owner` entitlements, `FOUNDER` badge, capability checklist |
| `SKY-006` | `7de2bfe` | Fixed 5 scientific defects (`0c` stationary, dimensionless Binet equation, dynamic mission durations, computed Sgr A* Galactic coords, CIE $V(\lambda)$ quadrature + $\delta^{-2}$ flux, Sirius White Dwarf fate) |
| `SKY-007` | `b731fdf` | Offline bundled KaTeX `0.19.1` (`assets/vendor/katex/`), `sw.js` cache registration, `assets/equations-ui.js` & `assets/equations.css` |
| `docs` | `d57c67f` | Synced `docs/PLAN.md`, `docs/HANDOFF.md`, and Single-Writer & Anti-Conflict Protocol in `AGENTS.md` |
| `SKY-008` | `1ef2b93` | Physics Lab UX upgrade (`app/physics/lab-ui.js`, `assets/physics-lab.css`, 3 levels, Phenomenon Explainer, Next Experiment stepper, cultural separation banners) |
| `SKY-009` | `f230c5b` | App-wide UI/UX upgrade (`assets/ui-upgrade.css` >=44x44 touch targets & 14px body text, `app/localization/i18n-v32.js`, `app/ui/ux-controls.js`, `#account-section-heading`, 100% VI/EN parity) |
| `SKY-010` | `3150ef4` | `app/core/lifecycle.js` & `assets/sky-webgl.js`: background/inactive-tab rAF pause, EMA adaptive DPR governor, WebGL context-loss banner, and safe boot recovery preserving `skyward_profile*` |
| `SKY-011` | `0311500` | Extracted `app/core/storage.js` (`SkyStorage`) and `app/astronomy/catalog-blackholes.js` (`SKY_BLACKHOLES`), SW `CORE_ASSETS` & mobile build parity tests |
| `SKY-012` | `c7fdb85` | Server-side RevenueCat ↔ Skyward account entitlement sync (`worker/schema.sql` `user_entitlements`, `worker/src/revenuecat.js`, `/api/webhooks/revenuecat`, `/api/entitlements/revenuecat/sync`, `assets/license-client.js`, `mobile/app.mjs`, Founder priority preserved) |
| `polish` | `6d79762` | Aligned Step 1 experiment with Free CMB band (`logEv = -3.18`) and prevented header `[VI \| EN]` pill from crowding `#brand-subtitle` at `320px`/`390px` after live browser audit |
| `merge` | `65468db` | Merged `SKY-001`..`SKY-012` (PR #16 → `feature/android-revenuecat`, PR #17 → `main`) |
| `ux-split` | *(current)* | Separated Account & Settings (`#pf-pane-account`) from local Natal Profile (`#pf-pane-natal`) with segmented sub-tabs, local privacy banner, and auto-routing from Vía / Tử Vi |

### Latest Verification Results
- `node --test worker/test/account.test.mjs mobile/subscription.test.mjs tests/*.test.mjs`: **50/50 passed** (0 failed, 0 skipped, 0 TODO)
- `node tools/lint_stories.js`: **passed** (`lint ok`)
- `node tools/check_location_data.js`: **passed** (`spots: 165`)
- `node tools/build-site.mjs`: **passed**
- `cd mobile && npm test && npm run build && npx cap sync android`: **8/8 passed**, Capacitor Android sync clean (`0.264s`)
- **Live Browser Audit** (`http://127.0.0.1:3000/`, `320x568` & `390x844`): `#pf-pane-account` and `#pf-pane-natal` isolate cleanly, `+ Nhập Hồ Sơ Ngay` jumps directly to Natal sub-tab, VI/EN switches cleanly with 0 uncaught JS errors and 0 horizontal overflow.

## 2. Current Exact File / Task in Progress
- All P0 (`SKY-001`..`SKY-007`) and code-based P1 (`SKY-008`..`SKY-012`) software tasks in `docs/PLAN.md` are implemented, verified, pushed to `feat/sky-p0-auth-physics-katex`, and opened as a Pull Request against `feature/android-revenuecat` (`aedaefd`).
- `BILLING_MODE` remains `"disabled"` (no live checkout / no Google Play publish without explicit owner approval).

## 3. Exact Next Command / Test to Run
Owner device / Cloudflare provisioning (`SKY-013` / `SKY-014`):
1. Provision Cloudflare D1 (`wrangler d1 create skywardx-licenses`), apply `worker/schema.sql`, and configure secrets (`JWT_SECRET`, `GOOGLE_WEB_CLIENT_SECRET`, `REVENUECAT_WEBHOOK_AUTH`, `REVENUECAT_SECRET_API_KEY`, `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID`, `ALLOWED_ORIGIN`) per `worker/README.md`.
2. Build and test signed Android APK/AAB on a physical Android device (`SKY-013`) before enabling store release (`SKY-014`).
