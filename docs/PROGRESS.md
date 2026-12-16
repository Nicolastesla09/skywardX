# SkywardX — Upgrade Progress Tracker

- **Source Plan**: `PLAN.md` (P0–P2 Commercialization Upgrade)
- **Integration Base**: `feature/android-revenuecat` @ `aedaefd646743c09e1881625a9587f100b518a27`
- **Active Plan**: `docs/superpowers/plans/2026-12-14-sky-015-026-hardening.md`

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
| 15 | `SKY-015` | Auth hardening: server nonce, Founder 7d/24h-idle sessions, device list + sign-out others | P0 | Done | `b7a3559`, `db959b9`, `a62b421` |
| 16 | `SKY-016` | Label synthesized cosmic audio as illustrative; neutral NGC 7293 naming | P0 | Done | `0eef107` |
| 17 | `SKY-022` | Extract `SkyLunar` + golden Tết/leap-month tests | P0 | Done | `7634e7b` (0 mismatches 1900–2100) |
| 18 | `SKY-021` | Server-side Pro content via R2 + `/api/asset-url` | P0 | Code done, assets pending | `1f10c3c`, `bf0b1c9`, `2f9bae5`; owner must produce/upload assets + R2 secrets |
| 19 | `SKY-018` | Physics Lab layout (levels on top, numeric inputs, rapidity slider, assumptions) | P1 | Done | `9c6f0fe`, `2a7a348`, `4ce7f0e` (PR #25) |
| 20 | `SKY-024` | Typography: remove 9–10px from primary content | P1 | Done | `808eaa1` |
| 21 | `SKY-023` | Load speed: SW cache-first, defer, lazy modules | P1 | Partial | `893381a` SW 1.5 s timeout; defer/lazy deferred (inline app script calls globals synchronously) |
| 22 | `SKY-017` | Hypothesis Workbench (predict → run → compare, A/B, CSV) | P1 | Done | `881ab44` |
| 23 | `SKY-025` | Playwright E2E + device FPS/AR/live-data verification | P1 | Partial | `tests/e2e/app.e2e.mjs` browser smoke (5 tabs, Lab, mocked sign-in); real-device FPS/AR/sign-in still needs a phone |
| 24 | `SKY-026` | Planet position accuracy vs JPL Horizons | P2 | Done | `18fb0be` precession fix; reference = Astronomy Engine (JPL-validated), Horizons not reachable from the agent sandbox |
| 25 | `SKY-027` | Spoken feature guides (vi/en): one-time hint per feature, 🗣 buttons, list in Settings | P1 | Done | `app/ui/feature-guide.js` + `tests/feature-guide.test.mjs`; reuses `SkyStory.createPlayer` (captions when no voice) |
| 26 | `SKY-028` | Guide bar moved to bottom (compact) + mute / text-only / voice-only; orbit/cockpit/system tools fold behind “Công cụ”; tap-to-listen sound on every star, nebula, galaxy, cluster card | P1 | Done | `assets/physics-audio.js` `soundForObject` (star pitch from B−V temperature, illustrative) + `tests/object-sound.test.mjs`, `tests/story-player.test.mjs`; voice ranking prefers natural/neural voices |
| 27 | `SKY-029` | Pre-recorded voice for guides: 146 sentences vi/en recorded offline with Piper (free, no account), device voice fallback, offline cache | P1 | Done | `tools/gen-guide-audio.mjs --models=DIR` (Piper vi_VN-vais1000-medium CC BY 4.0, en_US-ljspeech-high public domain; credited in Settings + `assets/audio/guides/CREDITS.md`), 3.8 MB; re-run after editing guide text (`--prune`) |
| 28 | `SKY-030` | “Lái” → “Du hành”, “Phóng” → “Du hành”; compact travel planner, 4 suggestions, 🚀 Du hành pinned to the planner's bottom | P1 | Done | e2e checks the button is in view at 320×640; 4 changed guide sentences re-recorded |
| 29 | `SKY-031` | Remove the “bubble” shells: soft limb glow (fades to zero at the shell edge) for Earth atmospheres and star coronas; cloud shells hidden until their map loads | P1 | Done | `assets/sky-webgl.js` `LIMB_FRAG` / `limbGlowMaterial`; shells 7–9% → 3% for Earth |
| 30 | `SKY-032` | Universe map Earth/Solar levels (belts, heliopause, Oort, LEO/GPS/GEO, L1/L2, craft default); typical DSO temperature/environment; planet-family sounds; surface landmarks (Olympus Mons…) | P1 | Done | `assets/sky-webgl.js` `SYS_ZONES`; `assets/cosmic-map.js` `EARTH_ZONES`; `app/astronomy/dso-climate.js`, `surface-landmarks.js`; `assets/physics-audio.js` `planet` |
| 31 | `SKY-033` | Fly to a surface landmark (Olympus Mons, Everest, Moon…) in the orbit view with a pin | P2 | Done | `index.html` `flyToLandmark` / `orbitCenterOnPin`; `surface-landmarks.js` `lat/lon`, `canFly` |
| 32 | `SKY-034` | Mars polar cap: crisp edge, frost albedo not blown out | P1 | Done | `assets/orbit-shaders.js` `SURF_MARS` |
| 33 | `SKY-035` | Distant dwarf planets + TESS TNO-2 on the Solar level (orbits, dots, labels, cards) | P2 | Done | `app/astronomy/tno.js`; `sysMakeTno` in `assets/sky-webgl.js` |
| 34 | `SKY-036` | TESS TNO-2 orbit re-fit to the TESS CCDs the paper names (RA ≈ 83° in 2019, was ≈ 69°) | P2 | Done | `app/astronomy/tno.js`; `tests/tno.test.mjs` |
| 35 | `SKY-037` | Drop the Educator tier: presentation mode into Pro, view sharing free, legacy Educator licences read as Pro | P1 | Done | `assets/license-client.js`, `worker/src/billing.js`, pricing modal |
| 36 | `SKY-038` | Web Pro sold as 1-month ($1.99 / 29.000 ₫) or 1-year ($11.99 / 199.000 ₫) passes, no auto-renew, no lifetime; pass end date enforced and shown | P1 | Done | `worker/src/billing.js` PLANS, `order_terms` + `license_expiry` tables |
| 37 | `SKY-039` | 🌙 Đêm nay: tonight's darkness, Moon and visible planets for the user's place, plus 90 days of sky events (eclipses with local visibility, full/new moons, meteor peaks with Moon brightness, oppositions, elongations) with View-at-that-time | P1 | Done | `app/astronomy/tonight.js`, `app/astronomy/sky-events.js`, drawer in `index.html` |
| 38 | `SKY-040` | Solar-system view: spin axis + precession axis + precession cone per body (selected body, or all with ⟂ Trục), card shows axial tilt and the measured precession period (Earth 25,772 yr, Mars ~171,000 yr, Moon 18.6 yr; others “chưa đo được”); orbits dim when seen edge-on; overlay labels (pin, planets, craft, dwarf planets, AU rings) no longer overlap; night sides lit at 16 % | P1 | Done | `assets/solar-system.js` (`axisInfo`, `edgeOnFade`), `assets/label-place.js`, `assets/sky-webgl.js`, `index.html` |
| 39 | `SKY-041` | ⏳ Vòng đời ngôi sao: stage durations from the Hurley, Pols & Tout 2000 SSE formulas, end state by mass (Cummings 2018 white-dwarf masses), published mass/age/stage with sources for Sun, Betelgeuse, Sirius, Vega, Proxima, Arcturus, Aldebaran, Polaris; mass estimate only for A–K dwarfs; supernova-tonight brightness; slider + picture free, whole-life playback with end scene Pro (`star_life_scenes`) | P1 | Done | `app/astronomy/star-life.js`, `#life-modal` in `index.html` |
| 40 | `SKY-043` | Star search over the whole HYG v4.1 catalogue (119,625 stars, `stars-hyg.js`, 6 MB, loaded on the first star question): HIP / HD / HR / Gliese(GJ) numbers with component letters; property questions vi/en (nearest, brightest, red giants, supergiants, white dwarfs, red dwarfs, variables, stars with confirmed planets, “mắt thường” ≤ 6 mag); quick picks; results lock the star in the sky | P1 | Done | `app/astronomy/star-search.js`, `regSearch` in `index.html`, `tools/build_sky_catalog.py --index` |
| 41 | `SKY-042` | First-run card (once per device): “Chào bạn ở {nơi}”, tonight's brightest planet with direction, height and time window (SkyTonight), 👀 lock onto it (through the ground if below the horizon), 💥 watch a star die (Betelgeuse life), hint to the 120,000-star search; the spoken-guide hint waits for it. Preview-then-lock: Explorer plays a star's whole life at full speed up to just before its end, then a 🔒 veil + lock card (fate, price, Mở khóa Pro); the animated end scene stays Pro (`star_life_scenes`) | P1 | Done | `app/first-run.js`, `#wow-card`, `#life-lock` in `index.html` |
| 42 | `SKY-044` | 🚀 Du hành on every place card of the universe map, one tap flies (no confirmation sheet): catalogue bodies fly as themselves (Pluto now included); nearby stars, Local Volume galaxies, spiral arms, galaxy clusters, CMB shell, dwarf planets / TESS TNO-2 fly as a waypoint at their direction and distance from Earth; hidden for Earth, the Local Group (you are in it), planes, orbits and the zones around Earth | P1 | Done | `uniFlyDest`, `sysFlyDest`, `cockpitFlyNow` in `index.html` |

## External Infrastructure Pending Owner Action (Outside Repo)
1. Provision Cloudflare D1 database (`wrangler d1 create skywardx-licenses`) and set `database_id` in `worker/wrangler.toml`, then apply `worker/schema.sql`.
2. Create Google Cloud OAuth 2.0 Web Client ID + Client Secret and Android OAuth Client ID (matching `app.skywardx.mobile` + release/debug SHA-1).
3. Configure Worker secrets (`JWT_SECRET`, `GOOGLE_WEB_CLIENT_SECRET`) and vars (`GOOGLE_WEB_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID`, `ALLOWED_ORIGIN`) and deploy Worker.
4. Set Netlify environment variable `SKYWARD_API_ORIGIN` to the deployed `https://...workers.dev` origin and redeploy web.
5. Verify Google Sign-In with `lengocson0309@gmail.com` on real web & Android device (Founder acceptance checklist).
