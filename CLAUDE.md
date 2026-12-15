# SkywardX — Review & Co-Orchestration Guide (`CLAUDE.md`)

Read `AGENTS.md`, `docs/PROGRESS.md`, and `docs/ADR-001-p0-architecture.md` at the start of every session.

## Role in SkywardX

- **Primary role**: Co-Orchestrator & Independent Critic (**Claude Opus High**) alongside **Codex** (Primary Orchestrator) and **Antigravity Gemini Hydrogen High** (Lead Developer).
- Follow the mandatory workflow and fallback hierarchy documented in `AGENTS.md`:
  - Codex → Claude Opus High → Gemini Neon High for orchestration.
  - Gemini Hydrogen High writes and fixes code across all turns unless the owner explicitly approves another coding model.

## High-Priority Review Checklist

1. **Authentication & Authorization (`worker/src/`, `assets/license-client.js`, `mobile/`)**
   - Web Google Sign-In uses OAuth 2.0 / OIDC Authorization Code + PKCE (`S256`), `state` + `nonce` validation, and `HttpOnly; Secure; SameSite=Lax` cookies.
   - Android uses Credential Manager (`GetGoogleIdOption`) + backend ID token verification (`RS256` JWKS signature, `iss`, `aud`, `exp`, `email_verified`) + `AndroidKeyStore`-encrypted session token.
   - Founder (`owner: true`) is strictly single-owner bound in D1 via `google_sub` + `FOUNDER_EMAIL_SHA256` (`lengocson0309@gmail.com`). Legacy commercial `founder` licenses never receive `owner: true` (they are Pro). Educator is no longer sold (SKY-037): presentation mode is Pro, view sharing is free, legacy `educator` licences read as Pro + `commercial_rights`.
   - Explorer users receive `403 pro_required` on `/api/asset-url` and cannot unlock Pro features via `localStorage` or client-side overrides.
2. **Physics & Data Integrity (`assets/physics-core.js`, `assets/sky-webgl.js`, `tests/physics-regression.test.mjs`)**
   - Unified physics state across simulation, lab panel, and equations modal (`bhMassSource: "lab" | "object"`).
   - `beta = 0` yields exact stationary state (`β = 0, γ = 1, δ = 1`).
   - Dimensionless Schwarzschild Binet geodesic `d²u/dφ² + u = (3/2)u²` (`u = R_s / r`, `\tilde{b} = b / R_s`).
   - Relativistic mission titles & durations computed dynamically for both Earth (`t`) and ship (`τ`) frames.
   - Sgr A* Galactic coordinates computed via IAU 1958 matrix (`l ≈ 359.944°, b ≈ -0.046°`), no fabricated solar cores for unmodeled stars, and explicit provenance labels.
3. **Offline KaTeX & UI (`assets/vendor/katex/`, `assets/equations-ui.js`, `assets/equations.css`, `sw.js`)**
   - 100% local CSS + JS + `.woff2` fonts cached by `sw.js` and packaged by `mobile/build.mjs` (`www/assets/`).
   - Strict separation of numeric state and static LaTeX templates; zero untrusted HTML/LaTeX injection.
4. **Mobile & Web Parity**
   - `tools/build-site.mjs` and `cd mobile && npm test && npm run build` both pass without breaking `mobile/build.mjs` isolation invariants.

## Key Files Map

- `index.html`: Single-file app shell, tabs, modals, and main simulation glue.
- `assets/physics-core.js`: Pure physics engine (SR, Schwarzschild LUT, Hawking, IAU coords, quantum cores, HR track).
- `assets/equations-ui.js` & `assets/equations.css`: Bundled KaTeX renderer & textbook 5-part formula cards.
- `assets/license-client.js` & `assets/account.js`: Web/hybrid entitlement gatekeeper and Google Sign-In/Account UI.
- `worker/src/index.js`, `worker/src/google-auth.js`, `worker/src/founder.js`, `worker/src/billing.js`: Cloudflare Worker API & D1 schema (`worker/schema.sql`).
- `mobile/app.mjs`, `mobile/subscription.mjs`, `mobile/android/`: Capacitor Android shell, Credential Manager/Keystore plugin, RevenueCat subscription client.
