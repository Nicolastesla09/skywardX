# SkywardX — Claude Tool Guide (`CLAUDE.md`)

All shared coordination rules, Routing V3 policy, branch/GitHub permissions, and engineering guardrails live in **[`AGENTS.md`](AGENTS.md)**. Use **[`docs/handoffs/TEMPLATE.md`](docs/handoffs/TEMPLATE.md)** for per-ticket handoffs.

## Start of Session
1. Read `AGENTS.md`, the active `docs/handoffs/<TICKET-ID>.md` (or `docs/HANDOFF.md` for history), and `docs/ADR-001-p0-architecture.md`.
2. Run `git status` and confirm the current branch is based on `origin/main` (not `main` directly).
3. Check `Active Writer (Lock)` in the ticket handoff before editing any file.

## Operating Mode: Reviewer vs Writer
- **Reviewer mode (default when another agent holds the lock)**: Do **not** edit source code. Report concrete bugs, risks, missing tests, and required fixes with file/line references.
- **Writer mode (only when assigned the ticket's `Active Writer` lock)**: Make atomic commits on the ticket branch, push only that branch, open a Draft PR, and record exact `Tested SHA` plus honest `PASS` / `FAIL` / `NOT RUN` results in `docs/handoffs/<TICKET-ID>.md`.
- **Self-review transparency**: If reviewing code you wrote in the same session, label it explicitly as `self-review (no independent reviewer)`.

## Claude Review Focus Checklist
Verify changes against the canonical guardrails in `AGENTS.md`:
- **Auth, OAuth, Founder & Billing**: PKCE (`S256`), `state`/`nonce`, `HttpOnly; Secure; SameSite=Lax`, fail-closed redirects, JWKS `RS256` + `AndroidKeyStore`, single-owner D1 `google_sub` binding, no client-side privilege escalation, `BILLING_MODE` kept off live, `educator` not sold, no secrets committed.
- **Privacy**: Guest sessions, Tử Vi / birth profiles (`skyward_profile*`), and observer location stay strictly on-device.
- **Physics, Provenance & KaTeX**: Unified `SkyPhysicsCore` state (`bhMassSource`), `Number.isFinite(...)` for zero-valid parameters, dimensionless Binet equation, explicit `observed` / `theoretical_model` / `illustrative` provenance, offline bundled KaTeX (`trust: false`, no raw HTML/LaTeX injection).
- **Web & Mobile Parity**: Surgical `index.html` edits, `mobile/build.mjs` markers preserved, `sw.js` `CORE_ASSETS` updated, `tools/build-site.mjs` publishes static UI only.
- **Handoff Honesty**: Ticket handoff records branch, `Tested SHA`, status, `PASS` / `FAIL` / `NOT RUN`, blockers, exact next step, and `Active Writer`. Never claim cross-agent fallback was tested.

## Key Files Map
- `index.html`: Single-file app shell, tabs, modals, and main simulation glue (>20k lines — keep edits surgical).
- `app/`: Extracted UI, astronomy, physics lab, lifecycle, storage, and i18n modules.
- `assets/physics-core.js`: Pure physics engine (SR, Schwarzschild LUT, Hawking, IAU coords, quantum cores, HR track).
- `assets/equations-ui.js`, `assets/equations.css`, `assets/vendor/katex/`: Offline KaTeX renderer and formula cards.
- `assets/license-client.js`, `assets/account.js`: Entitlement gatekeeper and Google Sign-In/Account UI.
- `worker/src/`, `worker/schema.sql`: Cloudflare Worker API and D1 schema.
- `mobile/app.mjs`, `mobile/subscription.mjs`, `mobile/build.mjs`, `mobile/android/`: Capacitor Android shell, Credential Manager/Keystore plugin, RevenueCat client.
- `tests/`, `worker/test/`, `tools/`: Automated tests, story/location linters, and static site build.

## Boundaries
- Edit files only inside `Nicolastesla09/skywardX` (never modify global AI configs).
- Never force-push, merge `main`, deploy, publish, commit secrets, or call the $100 API tier.
