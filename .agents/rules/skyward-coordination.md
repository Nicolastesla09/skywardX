# SkywardX Antigravity Coordination & Engineering Rule

This workspace rule mirrors `AGENTS.md` and `GEMINI.md` for Antigravity discovery under `.agents/rules/`.

- Respect the SkywardX AI coordination hierarchy (`AGENTS.md`): Codex (Orchestrator), Claude Opus High (Co-orchestrator & Critic), Antigravity Gemini Hydrogen High (Lead Developer), Antigravity Gemini Neon High (Backup Orchestrator).
- Never switch coding models autonomously.
- Deliver each `SKY-xxx` work package as an atomic commit off `feature/android-revenuecat` (`aedaefd`) and update `docs/PROGRESS.md`.
- Enforce strict security boundaries: no secrets in git/HTML/chat, no password reuse, Google OAuth PKCE + JWKS ID token verification + single D1 `google_sub` Founder binding (`lengocson0309@gmail.com`).
- Enforce scientific fidelity: shared physics state across simulation, lab, and KaTeX equation cards; `0c` remains stationary; dimensionless Binet equations; explicit observed/model/illustrative provenance.
- Verify all unit/regression suites (`worker/test/account.test.mjs`, `mobile/subscription.test.mjs`, `tests/*.test.mjs`), `tools/lint_stories.js`, `tools/check_location_data.js`, `tools/build-site.mjs`, and `mobile` build before reporting completion.
