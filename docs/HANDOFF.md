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
- **Active plan**: `docs/superpowers/plans/2026-12-14-sky-015-026-hardening.md`. P0 code (SKY-015, 016, 022, 021) and P1 SKY-018 done on branch `claude/gifted-cannon-ejodz8` (PR #25). Not merged to `main` yet.
- **Routing (owner-approved 2026-12-14)**: Coder = Antigravity Gemini Hydrogen High → fallback Codex Astra 6.3 Medium. Reviewer = Claude Opus High → fallback Codex Astra 6.3 High. Planner = Claude Opus High → Codex Astra 6.3 High when Claude is near token exhaustion. For the P0 batch the owner told Claude to continue, so Claude implemented it (see §5).
- `BILLING_MODE` remains `"disabled"`.

## 3. Exact Next Command / Test to Run
1. Owner: review/merge `claude/gifted-cannon-ejodz8` → `main`.
2. ~~Deploy Worker~~ **Done 2026-12-15** (`node worker/deploy-cloudflare.mjs` from the agent session; `auth_nonces` present in D1, secrets `JWT_SECRET` + `GOOGLE_WEB_CLIENT_SECRET` kept, plain vars unchanged). Remaining: rebuild Android (`cd mobile && npm run build && npx cap sync android`); older Android builds can no longer sign in. Delete or roll the Cloudflare API token used for this deploy.
3. SKY-021 assets (owner/networked): produce `sky-c.bin` (Tycho-2/Gaia DR3, mag 8.0–10.5, SKS2), 8 × `*_4k.webp` planet maps, 4 spectrum `*.ktx2` maps; upload to R2 bucket `skywardx-pro-assets` with exact keys; bucket CORS GET for the web + `https://localhost`; Worker secrets `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, var `R2_BUCKET`.
4. Next: **SKY-025 device part** (real Android FPS, AR permission flow, sign-in on device — needs a phone). Browser part done: `node --test tests/e2e/app.e2e.mjs` (Playwright + Chromium, API mocked with `page.route`; skips without Playwright). SKY-023 partial (`893381a`): defer/lazy-load needs the inline app script split into modules first. SKY-018 follow-ups done: Audio/Export moved out of the physics tabs into a header toggle; one term "Hố đen"; `planTypedInput`/`keepExactValue` tests for typed lab values.
5. Verification gate: `node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/*.test.mjs` (181/181) + `node --test tests/e2e/app.e2e.mjs` (9/9) + tools + `cd mobile && npm ci && npm test && npm run build`.

## 4. Review findings (2026-12-14, Claude Opus High) driving the plan
- Auth: 30-day sessions incl. Founder, no idle timeout; client-generated native nonce gives no replay protection; no device list / sign-out-other-devices.
- Science: `assets/physics-audio.js` is fully synthesized (Web Audio oscillators, no data fetch) but labels tracks as Chandra/Voyager/Juno sonification data; "Mắt Chúa" used as primary NGC 7293 name; "Rợn gáy" badge.
- Revenue: all Pro features gated only client-side (`L.can()`); `/api/asset-url` unused by features.
- Tests: no coverage for lunar calendar (inside `index.html`), `tuvi-engine.js`, `sky-webgl.js`, `solar-system.js`, `live-data.js`. Lunar calendar verified correct for Tết 2000–2030, 1985 and leap months 2001–2028.
- UX: Lab level selector at bottom; log sliders without numeric input; linear β slider; one-line readouts; no assumptions panel or run comparison; 373× `text-[10px]`, 190× `text-[11px]`, 62× `text-[9px]` remain in `index.html`.
- Perf: SW network-first for code without timeout; ~40 synchronous scripts; `index.html` 1.3 MB.
- Process: PR #24 bundled 3 unrelated features in one 1,608-line commit without a ticket id and grew `index.html` by 276 lines.

## 5. Agent work log
| Date | Ticket | Agent | Result / SHA |
|---|---|---|---|
| 2026-12-14 | Review + plan | Claude Opus High | Plan written (`f76d7ba`) |
| 2026-12-14 | SKY-015 | Claude Opus High (owner: "tiếp tục làm") | `b7a3559`, `db959b9`, `a62b421` |
| 2026-12-14 | SKY-016 | Claude Opus High | `0eef107` |
| 2026-12-14 | SKY-022 | Claude Opus High | `7634e7b` |
| 2026-12-14 | SKY-021 | Claude Opus High | `1f10c3c`, `bf0b1c9`, review fixes `2f9bae5` (self-review, no independent reviewer) |
| 2026-12-14 | SKY-018 | Claude Opus High (owner: "tự làm đi") | `9c6f0fe`, `2a7a348`, `4ce7f0e`; browser-verified at 390×844 (typed β 0.6 → γ 1.250; 0.9999 → γ 70.712; 4.3e6 M☉ → R_s 1.27e10 m) |
| 2026-12-14 | SKY-016 follow-up | Claude Opus High | `6ba61cf` natural Vietnamese provenance text |
| 2026-12-15 | Review PR #25 + merge | Claude Opus High (owner: "tự review và hoàn thành") | fix `28e697c` (cap pre-existing founder sessions at 7 days); merged `c5eae12` |
| 2026-12-15 | SKY-024 | Claude Opus High | `808eaa1`; overflow audit at 320/390 px across 5 tabs + Lab: no new clipping vs baseline except decorative header tagline (ellipsis) |
| 2026-12-15 | SKY-024 merged | Claude Opus High | PR #26 → `4799b54` |
| 2026-12-15 | SKY-023 (partial) | Claude Opus High | `893381a` SW network timeout + background revalidate |
| 2026-12-15 | SKY-023 merged | Claude Opus High | PR #27 → `29d5a89` |
| 2026-12-15 | SKY-026 | Claude Opus High | `18fb0be` found + fixed missing J2000→date precession (~20' sky offset) |
| 2026-12-15 | SKY-026 merged | Claude Opus High | PR #28 → `a0c67c9` |
| 2026-12-15 | SKY-017 | Claude Opus High | `881ab44` hypothesis workbench |
| 2026-12-15 | Worker deploy | Claude Opus High (owner asked) | `skywardx-api` redeployed from `23386f8`; 17 schema statements applied; verified deployed modules + bindings via Cloudflare API |
| 2026-12-15 | SKY-018 follow-ups + SKY-025 (browser) | Claude Opus High | one term Hố đen; device-list error + retry; typed-value tests; Audio/Export out of physics tabs; E2E smoke; fixed Explorer paywall on the free Sgr A* mass |
| 2026-12-15 | SKY-027 | Claude Opus High (owner asked) | spoken feature guides: 14 guides vi/en, hint once per feature, 🗣 on sky rail / Lab / Vía / Tử Vi / Profile / Settings; labels checked against the app by test |
| 2026-12-15 | SKY-028 | Claude Opus High (owner asked) | owner feedback: guide bar to bottom + mute/hide text, rail tools fold (collapsed by default), object sounds on star/nebula/galaxy/cluster cards, better voice ranking. Voice decision settled in SKY-029b (free Piper clips) |
| 2026-12-15 | SKY-029 | Claude Opus High (owner asked, free only) | guide clips: `SkyStory.clipKey` + `clipFor` in the player (whole-sentence clip, falls back to device voice / captions; autoplay block pauses), `tools/gen-guide-audio.mjs` (Chirp3-HD > Neural2 > WaveNet), SW caches mp3. Google path kept as an option only; owner declined billing/card, so clips were recorded with Piper (SKY-029b) |
| 2026-12-15 | SKY-029b | Claude Opus High (owner: free, no card) | recorded all guide clips with Piper (owner approved by ear). Editing guide sentences leaves the changed ones on the device voice until `node tools/gen-guide-audio.mjs --models=DIR --prune` is re-run (models from huggingface.co/rhasspy/piper-voices) |
| 2026-12-15 | SKY-030 | Claude Opus High (owner asked) | cockpit renamed “Du hành” (mode, launch button, detail “Du hành tới đây”, guides); planner tighter, suggestions 9→4, sticky footer `#ck-route-foot` (inline style: the built CSS has no `sticky`), guide hint floats above it |
| 2026-12-15 | SKY-031 | Claude Opus High (owner asked) | the ring around Earth in Du hành was a FrontSide Fresnel shell 7% larger than the planet (brightest at its own edge) plus an untextured white additive cloud sphere; replaced in cockpit Earths, star coronas (cockpit, orbit, sky Sun) and the orbit fallback atmosphere. Orbit-shaders ATMO path unchanged. Next proposal: richer Earth & Moon / Solar levels of the universe map |
| 2026-12-15 | SKY-032 | Claude Opus High (owner asked) | universe map: asteroid belt (Kirkwood gaps), Kuiper belt, heliopause ring, Oort cloud (log scale only, labelled estimate); Earth level gets LEO/GPS/GEO rings + L1/L2 with fact cards; spacecraft layer on by default in system mode unless the user toggled it. Deep-sky objects without a profile show typical class temperature/environment/mass (`app/astronomy/dso-climate.js`, labelled “điển hình”). Every planet, moon, dwarf planet and exoplanet now has a sound (family `planet`, pitch ∝ orbital period^-1/4, Mercury = 660 Hz). Detail sheet “Địa hình nổi bật” card (`app/astronomy/surface-landmarks.js`): Olympus Mons, Valles Marineris, Hellas, Everest, Challenger Deep, Moon, Venus, Mercury, Jupiter, Saturn, Pluto. Not done: camera fly-to-landmark in orbit view; not tested on a real phone |
| 2026-12-15 | SKY-033 | Claude Opus High (owner asked) | “Bay tới đó (3D)” on landmark rows for Earth, Moon and Mars (the only georeferenced textures): orbit view in real-time frame, camera over the landmark (aim uses the body’s geocentric RA/Dec anchor, same as `drawOrbit3DFrame`), pin shown on any body, full lighting switched on if the spot is in night. Verified HUD: Olympus Mons 18.6°N 133.8°W, Everest 28.0°N 86.9°E, Mons Huygens 19.9°N 2.9°W. Removed a duplicate `__skyDebug.openDetail` |
| 2026-12-16 | SKY-034 | Claude Opus High (owner phone screenshot) | Mars north cap looked like a blown-out cotton blob in the orbit view (Mars seasons model on): the seasonal cap edge used low-frequency fBm (±~4° lat) plus a 0.09 sin-lat smoothstep (~13° soft fade), and frost albedo ~0.8 against ~0.2 ground clipped to white. Now a ~3° ragged edge, dusty-CO2 frost albedo ~0.4–0.45 modulated by the map so the residual cap shows through. Not reproduced: the black band under the canvas in the same screenshot (fullscreen and immersive both fill the viewport in Chromium mobile emulation); needs the owner’s steps / Samsung Internet |
| 2026-12-16 | SKY-035 | Claude Opus High (owner asked: news about TESS TNO-2) | Universe map, Solar level (log scale): Eris, Haumea, Makemake, Gonggong, Quaoar, Sedna (JPL SBDB full-precision elements, epoch JD 2461200.5) and TESS TNO-2 (Han et al. 2026, arXiv:2611.18452: a, e, i, q; Ω/ω/M not published, reconstructed from Table 2 distances + “Dec +39°, 5° from the Galactic plane”, dashed orbit, card says ±10–20°). Tap a dot for its card. `app/astronomy/tno.js` (two-body Kepler). New environment “skywardX” allows arxiv.org + ssd-api.jpl.nasa.gov |
| 2026-12-16 | SKY-036 | Claude Opus High (follow-up from a short TESS pilot the owner stopped as too heavy) | TESS TNO-2 orientation corrected: the paper's CCD list (S19/S59 cam 1 CCD 4, S73 CCD 3, none in S86) checked against MAST TESSCut footprints puts it at RA ≈ 83° in late 2019, not ≈ 69°. Re-fit Ω = 336°, ω = 215.25° (a, e, i, M unchanged); a mirror solution (Ω ≈ 13°, ω ≈ 180°) fits the same sky path, so the plane's tilt stays uncertain and the card says so. New test pins S19/S59/S73 RA. No TESS data kept; environment still allows mast.stsci.edu |
| 2026-12-16 | SKY-037 | Claude Opus High (owner decision: drop Educator) | Educator no longer sold: checkout refuses `plan: "educator"` (400), prices table has only pro/founder. Client caps: presentation mode in Pro, `share_preset` free for everyone, legacy `educator` licences = Pro + `commercial_rights`; `isEducator` removed from `getInfo()`. D1 schema untouched (CHECK still accepts `educator`). Polar legacy product mapping kept so a paid order is never dropped. Two guide sentences changed, clips re-recorded with Piper. Next: SKY-038 monthly/annual time-limited Pro (price pending owner) |
| 2026-12-16 | SKY-038 | Claude Opus High (owner approved: no lifetime, monthly + yearly; owner delegated the price) | Web checkout plans are now `pro_month` (31 days, $1.99 / 29.000 ₫) and `pro_year` (366 days, $11.99 / 199.000 ₫); `pro`/`founder`/`educator` plans answer 400. Passes do not auto-renew (PayOS cannot); a new purchase issues a new key and activates it on the buying device. End dates live in new side tables `order_terms` and `license_expiry` (CREATE TABLE IF NOT EXISTS, so `deploy-cloudflare.mjs` stays idempotent); legacy licences have no row and never expire. `activate` answers 403 `expired`; `/api/session` drops an expired pass; the account card shows “Pro đến dd/mm/yyyy”. Upsell copy now says “from $1.99/month”. **Not done:** Worker deploy (owner); Android still shows the annual package only. The owner must create Play subscriptions (monthly $1.99 / 29.000 ₫, yearly $11.99 / 199.000 ₫ with 7-day trial) before the app adds a monthly button (SKY-039) |
