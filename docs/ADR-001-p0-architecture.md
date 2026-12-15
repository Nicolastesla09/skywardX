# ADR-001: P0 Architecture — Google Identity, Entitlements, Physics Integrity & Offline KaTeX

- **Status**: Accepted for P0 execution (`SKY-001`..`SKY-007`)
- **Date**: 2026-12-13
- **Scope**: Auth & Founder ownership (`SKY-003`..`SKY-005`), Physics fixes (`SKY-006`), Textbook KaTeX equations (`SKY-007`)

## 1. Identity & Authentication Architecture

### Problem
Previously, only an unconfigured email/password login (`FOUNDER_PASSWORD_HASH`) existed on the backend, D1 was unprovisioned (`REPLACE_WITH_D1_DATABASE_ID`), Android actively hid `#btn-account-login`, and RevenueCat ran anonymously.

### Decision
1. **Web Flow**: Google OAuth 2.0 / OpenID Connect Authorization Code + PKCE (`S256`).
   - `GET /api/auth/google/start` generates cryptographically random `state`, `nonce`, and PKCE `code_verifier`, stores them inside a short-lived signed `HttpOnly; Secure; SameSite=Lax` cookie (`skyw_oauth_state`), and redirects to Google.
   - `GET /api/auth/google/callback` verifies `state` + cookie, exchanges `code` + `code_verifier` directly from the Cloudflare Worker to `https://oauth2.googleapis.com/token`, and cryptographically verifies the returned `id_token`.
   - Sets an `HttpOnly; Secure; SameSite=Lax` session cookie (`skyw_session`) backed by D1 `user_sessions`.
2. **Android Flow**: Google Credential Manager (`androidx.credentials` + `GetGoogleIdOption`) in a local Capacitor plugin (`SkywardAuthPlugin.java`).
   - Obtains a Google ID Token on device and sends it over HTTPS (`POST /api/auth/google/native`) to the Worker.
   - Worker verifies the ID Token (`RS256` against Google JWKS, `iss`, `aud` against `GOOGLE_WEB_CLIENT_ID` / `GOOGLE_ANDROID_CLIENT_ID`, `exp`, `email_verified: true`, optional `nonce`), creates a `user_sessions` record, and returns a signed session token.
   - Android encrypts and stores the session token via `AndroidKeyStore` AES-256-GCM (never plaintext `localStorage`), attaching it via `Authorization: Bearer <token>`.
3. **Single-Owner Founder Binding**:
   - D1 `users` enforces `CREATE UNIQUE INDEX idx_users_single_owner ON users(is_owner) WHERE is_owner = 1`.
   - Only a verified Google account whose normalized email SHA-256 matches `FOUNDER_EMAIL_SHA256` (`lengocson0309@gmail.com`) and whose `google_sub` matches `FOUNDER_GOOGLE_SUB` (if pinned) or binds first when `is_owner = 1` does not yet exist receives `is_owner = 1`.
   - Clients can never assert `owner`, `pro`, or `educator` via request bodies, headers, or `localStorage`.
4. **Separation of Owner vs Commercial Tiers & Privacy**:
   - Commercial tiers are `explorer` (free), `pro` (paid consumer tier — renamed from `"Founder"` in checkout UI while keeping legacy `founder` SKYW keys working as `isPro: true, owner: false`). `educator` is legacy only (SKY-037, owner decision 2026-12-16): no longer sold; existing licences read as Pro + `commercial_rights`. Presentation mode moved into Pro; view sharing is free.
   - Verified Founder (`owner: true`) unlocks all `pro` and `owner` capabilities without payment or expiration.
   - Guest sessions and local Tử Vi / birth-chart profiles remain strictly local to device storage and are never transmitted during login.

## 2. Physics Consistency & Mathematical Fixes (`SKY-006`)

1. **Unified Black Hole State (`Lỗi 01`)**: `openEquationsModal` accepts an explicit `source` (`"lab"` vs `"object"`). When opened from Physics Lab, `state.physics.bhMassSolar` takes priority (e.g. `10 M☉ → T_H ≈ 6.17 × 10^-9 K`). When opened from a celestial body's detail card, that body's `obj.bh.massSun` is used.
2. **Zero-Velocity Relativity (`Lỗi 02`)**: Numeric parameters avoid truthy fallbacks (`|| 0.5` / `|| 0.9`). At `β = 0`, `γ = 1`, `δ = 1`, and non-zero distances report stationary status (`v = 0`) instead of substituting `0.5c` or `0.9c`.
3. **Dimensionless Schwarzschild Binet Equation (`Lỗi 03`)**: With `u = R_s / r` and normalized impact parameter `\tilde{b} = b / R_s`, photon trajectories follow `d²u/dφ² + u = (3/2) u²` and deflection `Δφ(\tilde{b}) = 2 ∫_0^{u_p} du / √(\tilde{b}^{-2} − u² + u³) − π`.
4. **Proxima Centauri Mission Consistency (`Lỗi 04`)**: Mission titles and telemetry compute durations dynamically for `d = 4.24 ly` at the user's effective tier speed (`0.85c → t ≈ 4.99 yr, τ ≈ 2.63 yr`; `0.99c → t ≈ 4.28 yr, τ ≈ 7.25 mo`; `0.9999c → t ≈ 4.24 yr, τ ≈ 21.9 d`).
5. **Astronomical Provenance & Photometry (`Lỗi 05`)**:
   - Remove unverified `"100% match"` claims; compute Sgr A* Galactic coordinates via the IAU 1958 matrix (`l ≈ 359.944°, b ≈ -0.046°`).
   - Replace ad-hoc UV fading in visible-band relativistic photometry with CIE photopic `V(λ)` integration and exact solid-angle aberration `δ^{-2}` for point sources.
   - Never reuse Solar core values (`1.0 M☉, 15.7 MK`) as real interior data for unmodeled stars; distinguish initial stellar mass from degenerate remnant limits (Chandrasekhar `1.44 M☉`, TOV `2.1–2.3 M☉`).

## 3. Offline Bundled KaTeX Architecture (`SKY-007`)

- Bundle `katex.min.js`, `.woff2`-only `katex.min.css`, and `.woff2` fonts under `assets/vendor/katex/` and register every file in `sw.js` `CORE_ASSETS` so both PWA and Capacitor Android render equations completely offline.
- `assets/equations-ui.js` maps structured numeric outputs from `SkyPhysicsCore.getEquationsData()` into static LaTeX templates with strict numeric sanitization (`texSci`, `texFixed`), `trust: false`, native MathML output, ARIA labels, and 5 textbook components per card (Name, Formula, Symbols & Units, Live Calculation, Source & Scope).
