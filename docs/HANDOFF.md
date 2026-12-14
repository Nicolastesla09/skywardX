# SkywardX — Session Handoff (`docs/HANDOFF.md`)

- **Branch**: `main` (latest `feat/compass-clearance-and-cosmic-audio` off `bef1969`)
- **Last Updated**: 2026-12-14
- **Active Coding Model**: Antigravity Gemini Hydrogen High (per `AGENTS.md`)

## 1. Completed Items (`SKY-001` .. `SKY-012` & UI/Simulation Upgrades)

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
| `ux-split` | `1d3add0` | Separated Account & Settings (`#pf-pane-account`) from local Natal Profile (`#pf-pane-natal`) with segmented sub-tabs, local privacy banner, and auto-routing from Vía / Tử Vi (PR #18) |
| `cf-deploy` | `41f8609` | Enabled `[observability]` in `worker/wrangler.toml`, created automated Cloudflare provisioning & deploy script `worker/deploy-cloudflare.mjs` + tests (PR #19) |
| `sky-lab-sim` | `ba11a2a` | Renamed `East` → `Sky` (`Bầu Trời`) and reordered modes `Sky → Astro → Ceiling`; replaced rigid `#physics-lab-dock` modal with draggable 3-snap sheet (`app/physics/lab-sheet.js`), 60 FPS live simulation canvas (`app/physics/live-sim-canvas.js`), live WebGL relativity & multi-wavelength shaders (`assets/sky-webgl.js`), and auto-launched `cockpit3d`/`orbit3d` scene transitions (PR #20) |
| `cf-live` | `42a398a` | Provisioned Cloudflare D1 (`skywardx-licenses`, `a564a70b-e799-48a6-b337-ea0999383886`), applied 15 SQL schema statements, deployed `skywardx-api` Worker (`https://skywardx-api.pmnicolas0309.workers.dev`) with `GOOGLE_WEB_CLIENT_ID`, `JWT_SECRET`, and `GOOGLE_WEB_CLIENT_SECRET` (PR #21) |
| `fix-oauth` | `bf93609` | Replaced Workers-incompatible `redirect: "error"` (under `compatibility_date = 2026-10-01`) with fail-closed `redirect: "manual"` + 3xx status checks across `google-auth.js`, `billing.js`, and `revenuecat.js`; redeployed Worker and verified Founder Google Sign-In works end-to-end on `https://skywardx.netlify.app` (PR #22) |
| `ux-settings-nav` | `bef1969` | Split Account & Settings into dedicated `#tab-panel-settings` with a new `Cài Đặt / Settings` button placed to the right of `Hồ Sơ / Natal` in `#app-bottom-nav`, removed nested `#profile-subtabs`, updated CSS/i18n/tests (PR #23) |
| `compass-audio-ngc7293` | *(branch `feat/compass-clearance-and-cosmic-audio`)* | Lifted `#sky-compass-bar`, `#sky-dome-compass`, and `#sky-zoom-rocker` cleanly above all active bottom sheets/drawers (`computeCompassClearance`, `getBottomOverlayOcclusion`, `ResizeObserver`); expanded `SkyPhysicsAudio` to 14 offline cosmic/planetary/nebula/pulsar/GW soundscapes; added featured **NGC 7293 (Helix Nebula — Mắt Chúa)** dual-ring WebGL particle system, `#det-sound-card`, and live `#pl-aud-library` soundboard |

### Latest Verification Results
- `node --test tests/cosmic-audio-compass.test.mjs && node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/*.test.mjs`: **62/62 passed** (0 failed, 0 skipped, 0 TODO)
- `node tools/lint_stories.js`: **passed** (`lint ok`)
- `node tools/check_location_data.js`: **passed** (`spots: 165`)
- `node tools/build-site.mjs`: **passed**
- `cd mobile && npm test && npm run build && npx cap sync android`: **8/8 passed**, Capacitor Android sync clean (`0.217s`)
- **Browser Visual Check** (`http://localhost:3000/`, viewport `390×844`): Verified `#sky-compass-bar` (`bottom: 712`) and `#sky-zoom-rocker` (`bottom: 714`) stay cleanly above `#detail-sheet` (`top: 721.84`), zero duplicate C63 search card for NGC 7293, `#det-sound-card` + `#det-btn-cosmic-sound` toggle + NGC 7293 3D Surface view active, and 11 `#pl-aud-library` sound buttons switching live visualizer & info readout.
- **Live Netlify ↔ Cloudflare Worker Check** (`https://skywardx.netlify.app/api/*`): Verified Founder badge (`FOUNDER`) active after Google Sign-In.

## 2. Current Exact File / Task in Progress
- `feat/compass-clearance-and-cosmic-audio` fixes bottom-overlay compass clearance, adds featured **NGC 7293** (2D/3D WebGL, search, story & surface view), and expands `SkyPhysicsAudio` to 14 cosmic & planetary soundscapes; Netlify will auto-deploy once merged to `main`.
- `BILLING_MODE` remains `"disabled"` (no live checkout / no Google Play publish without explicit owner approval).

## 3. Exact Next Command / Test to Run
1. **Android Device Testing (`SKY-013` / `SKY-014`)**:
   - Configure Android OAuth client ID (`GOOGLE_ANDROID_CLIENT_ID`) if needed for native release keystore, then build & test signed APK/AAB on a physical Android device before Play Store publish.

