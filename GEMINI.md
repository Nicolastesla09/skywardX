# SkywardX — Workspace Engineering Rules (`GEMINI.md`)

Follow `AGENTS.md` and `docs/PROGRESS.md` on every task in this repository.

## Coordination & Model Governance
- **Orchestration**: Codex (primary) ↔ Claude Opus High (co-orchestrator/critic) → Gemini Neon High (backup orchestrator).
- **Implementation**: Antigravity Gemini Hydrogen High is the designated coding agent. Never switch coding models without explicit user approval.
- **Handoff hygiene**: Keep `docs/PROGRESS.md` and `docs/ADR-*.md` current after each `SKY-xxx` ticket. Work in atomic commits on feature branches based on `feature/android-revenuecat` (`aedaefd`) unless instructed otherwise.

## Hard Technical Guardrails
1. **Modularize out of `index.html`**: Do not bloat `index.html` further. Place new subsystems (KaTeX UI, equations styling, Google auth helpers, tests) into `assets/`, `worker/src/`, `mobile/`, and `tests/`.
2. **Preserve `mobile/build.mjs` integration**: Keep exact `<script src="./assets/account.js"></script>` and `<script src="./assets/license-client.js"></script>` placement and `#pricing-modal` boundaries valid, and run `cd mobile && npm test && npm run build` after changes touching `index.html`, `assets/account.*`, `assets/license-client.js`, or `mobile/`.
3. **Zero client-side privilege escalation**: `owner`, `founder`, `pro`, and `educator` tiers on web/account sessions come strictly from verified Worker `/api/session` or `/api/auth/google/*` responses (or verified RevenueCat entitlements on Android for local `pro`). Never trust `localStorage`, query parameters, or email strings submitted by the browser.
4. **Privacy boundary**: Guest sessions and local Tử Vi / birth-profile data (`skyward_profile*`) stay on-device and are never sent to auth/billing endpoints.
5. **Offline-first KaTeX & Assets**: All math rendering CSS/JS/`.woff2` fonts live under `assets/vendor/katex/` and must be listed in `sw.js` `CORE_ASSETS`. Never inject raw untrusted strings into HTML or LaTeX.
6. **Physics Consistency**: Never use `||` fallback for numeric parameters where `0` is valid (`relBeta === 0`, `specLogEv === 0`, etc.). Always check `Number.isFinite(...)`.
7. **Billing Safety**: Keep `BILLING_MODE = "disabled"` (or `"test"` in isolated test D1 only) unless explicitly directed to enable production payments.
