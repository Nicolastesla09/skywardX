# SkywardX — Baseline Known Issues Log (Pre-Fix Snapshot)

Recorded at branch base `feature/android-revenuecat` (`aedaefd`) during `SKY-002`.

## 1. Scientific & Numerical Discrepancies (`SKY-006`)

| ID | Issue | Reproduced Input | Baseline (Buggy) Output | Expected / Reference Output |
|---|---|---|---|---|
| **Bug 01** | Hawking temperature mismatch in Lab Equations | `bhMassSolar = 10` in Physics Lab + open Equations (`SgrA` passed) | `T_H = 1.43×10^-14 K`, `R_s = 1.27×10^10 m` | `T_H ≈ 6.17 × 10^-9 K`, `R_s ≈ 2.95 × 10^4 m` when opened from Lab |
| **Bug 02** | `0c` velocity treated as moving | `computeRelativisticFlight(4.24, 0, false)` and `getEquationsPayload(obj, { relBeta: 0 })` | Flight uses `β = 0.5, γ = 1.155, t = 8.48 yr`; Equations use `β = 0.9000, γ = 2.294, δ = 4.36` | `β = 0, γ = 1, δ = 1`, stationary status for `d > 0` |
| **Bug 03** | Schwarzschild Binet equation unit mismatch | `u = R_s / r` | Displays `u″ + u = (3/2) R_s u²` (dimensional `R_s` factor leftover) and `b` without normalization | Dimensionless `d²u/dφ² + u = (3/2) u²` with `u = R_s / r` and `\tilde{b} = b / R_s` |
| **Bug 04** | Proxima Centauri mission 7-month conflation | `GUIDED_MISSIONS[0]` (`proxima_rel`, `d = 4.24 ly`, `betaFree = 0.85`, `beta = 0.99`) | Title claims `0.85c–0.99c ... (7 tháng)` for all tiers | At `0.85c`: `t ≈ 4.99 yr, τ ≈ 2.63 yr`; at `0.99c`: `t ≈ 4.28 yr, τ ≈ 7.25 mo`; frames clearly separated |
| **Bug 05a** | Unverified `"khớp 100%"` & hardcoded Sgr A* `(0°, 0°)` | `getEquationsPayload` Spectrum block | Claims `khớp 100%` and `Sgr A* at (l = 0°, b = 0°)` | Transform via IAU 1958 matrix gives `l ≈ 359.944°, b ≈ -0.046°`; remove unverified `"100%"` claim |
| **Bug 05b** | Solar core data reused for unmodeled stars & Sirius fate | `getQuantumCoreData({ id: "Vega", type: "star" })`; `{ id: "Sirius", type: "star" }` | `Vega` shows Sun `1.0 M☉, 15.7 MK`; `Sirius` (`2.06 M☉`) warns of Neutron Star above Chandrasekhar `1.44 M☉` | Unmodeled stars marked `hasSpecificModel: false` / illustrative; `2.06 M☉` star ends as White Dwarf (`< 8 M☉`), distinct from core limit |
| **Bug 05c** | Ad-hoc `uvFade` in visible-band relativistic flux | `computeRelativisticMetrics(0.99, 1.0, 5800, true)` | 3-sample Planck + arbitrary `(16000 / T')^2.5` clamp yields `3.2` | CIE photopic `V(λ)` integral over 380–750 nm + physical solid-angle aberration `δ^{-2}` for point sources |

## 2. Auth, Founder Ownership & UI Baseline (`SKY-003`..`SKY-005`, `SKY-007`)

- **Worker & D1**: `worker/wrangler.toml` still has `REPLACE_WITH_D1_DATABASE_ID`; Google OAuth PKCE & Credential Manager ID token endpoints do not exist yet.
- **Web Login**: `#pricing-modal` shows disabled Email/Password login form instead of Google OAuth Sign-In (`Tiếp tục với Google`, guest option, license key option); commercial tier still named `"Founder"`.
- **Android Login**: `mobile/app.mjs` sets `$("btn-account-login").hidden = true`, hides Educator buttons in `mobile/mobile.css`, and has no Credential Manager / Keystore auth flow.
- **Founder Entitlements**: `worker/src/index.js` grants `tier: "founder"` to owner, while `assets/license-client.js` restricts `isEducator` and `presentation_mode` / `share_preset` to `tier === "educator"`, blocking Founder from Educator tools.
- **Equations UI**: Monospace ASCII lines (`T_H = ħc³ / (8π G M k_B)`, `10^-14`) at `11px` without KaTeX, MathML, symbol legends, or live step-by-step substitution.
