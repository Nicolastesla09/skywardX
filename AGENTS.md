# SkywardX — Canonical Multi-AI Rules (`AGENTS.md`)

This file is the single canonical coordination contract and engineering rulebook for all AI agents and human contributors working in **`Nicolastesla09/skywardX`**.

## 1. Scope & Precedence

- **Repository-only scope**: Rules in this file apply strictly inside `Nicolastesla09/skywardX`. Agents must **not** modify global AI configs outside this repository (e.g., `~/.claude/`, `~/.codex/`, `~/.gemini/`).
- **Single source of truth**: Tool-specific files (`CLAUDE.md`, `GEMINI.md`, `.agents/rules/skyward-coordination.md`) contain only tool-specific guidance and defer to `AGENTS.md` for all shared rules, routing policy, handoff format, and engineering guardrails.
- **No duplicate routing rules**: If another repo rule file conflicts with `AGENTS.md`, `AGENTS.md` wins and the stale rule must be updated.

## 2. Git, Branching, Single-Writer & Delivery Policy

### Integration Base
- Always branch from **`origin/main`** using clear ticket-scoped branch names (`feat/sky-xxx-...`, `fix/sky-xxx-...`, `docs/...`).
- The legacy `feature/android-revenuecat` (`aedaefd`) base is retired; do not branch new work from it.

### Single-Writer Rule (1 Writer Per Ticket)
- Only **one** agent/session may hold write permission on a ticket branch at any time.
- Ownership is tracked by the `Active Writer (Lock)` field in `docs/handoffs/<TICKET-ID>.md`.
- **Pre-flight read before editing**:
  1. Read `AGENTS.md`.
  2. Read the active ticket handoff `docs/handoffs/<TICKET-ID>.md` (or `docs/HANDOFF.md` when opening a new ticket).
  3. Run `git status` and check the current branch.
- Never overwrite uncommitted WIP left by the owner or another agent, and never edit while another writer holds the lock.
- On handoff or pause, commit cleanly, push the ticket branch, update `docs/handoffs/<TICKET-ID>.md`, and explicitly release or transfer `Active Writer`.

### Allowed Agent GitHub Actions
- Create atomic commits scoped to the ticket on the ticket branch.
- Push **only the ticket branch** to `origin`.
- Open a **Draft PR** targeting `main`.

### Prohibited Actions (Owner-Only / Explicit Approval Required)
- No `git push --force` or `--force-with-lease` on `main` or active handoff branches.
- No direct push to `main` and no merging PRs into `main`.
- No deploying (Cloudflare Worker, Netlify production) or publishing (Google Play / app stores).
- No committing secrets, tokens, keys, or passwords.
- No editing global AI configs (`~/.claude/`, `~/.codex/`, `~/.gemini/`).
- No calling paid/metered APIs (including the $100 API tier) to execute or simulate routing/fallback.

## 3. Routing V3 Policy (Governance Only)

> **Policy Notice — Read Carefully**
> - **Policy only**: Routing V3 is a human/agent handoff governance policy inside this repo, **not** an automated runtime router.
> - **No global config changes**: Never alter `~/.claude/`, `~/.codex/`, or `~/.gemini/` to implement routing.
> - **No paid API calls**: Never invoke the $100 API tier or other paid/metered APIs to run or test routing/fallback without explicit owner authorization.
> - **Fallback NOT tested**: Live/automated cross-agent fallback has **not** been end-to-end tested. No agent may claim fallback is tested unless an actual test is executed and recorded with commit SHA and evidence.

| Role | Policy Assignment | Notes |
|---|---|---|
| **Planner / Architect** | Primary: Claude or Codex (coordinate/hand off between them on quota limits). Backup: Antigravity Gemini (Neon/Pro) if both are unavailable. | Scope requirements, architecture, acceptance criteria, and ticket breakdown. |
| **Implementer (Ticket Writer)** | Assigned per ticket (default: Antigravity Gemini; or Codex/Claude when explicitly assigned by owner or cloud/mobile session constraints). | Sole holder of `Active Writer` in `docs/handoffs/<TICKET-ID>.md` during implementation. |
| **Independent Reviewer** | Preferably a different tool/agent than the ticket's Writer (Claude ↔ Codex ↔ Antigravity). | Reviews diff, tests, and guardrails without editing unless ownership transfers. If self-reviewed, label explicitly: `self-review (no independent reviewer)`. |

- Do not silently switch an active ticket's writer without owner approval or an explicit handoff entry in `docs/handoffs/<TICKET-ID>.md`.

## 4. Per-Ticket Handoff Protocol

- Every active ticket uses a dedicated file **`docs/handoffs/<TICKET-ID>.md`** copied from **[`docs/handoffs/TEMPLATE.md`](docs/handoffs/TEMPLATE.md)**.
- Every ticket handoff must include:
  1. **Ticket** ID & short title
  2. **Branch** (branched from `origin/main` with base SHA)
  3. **Draft PR** URL (once opened)
  4. **Tested SHA** (and **HEAD SHA** if newer docs-only commit exists)
  5. **Status** (`PLANNED | IN_PROGRESS | READY_FOR_REVIEW | BLOCKED | READY_TO_MERGE`)
  6. **Active Writer (Lock)** — single writer holding edit permission, or `NONE (unlocked)`
  7. **Verification Results** — explicit `PASS` / `FAIL` / `NOT RUN` per check with exact SHA and reason
  8. **Blockers & Owner-Gated Actions**
  9. **Exact Next Step** (concrete path, command, or review action)
  10. **Handoff Transfer Log** (date, from, to, SHA, summary)
- **Repository-level docs**:
  - `docs/HANDOFF.md`: historical session/work-log index.
  - `docs/PROGRESS.md`: milestone ticket tracker.
  - `docs/ADR-*.md`: accepted architectural decisions.

## 5. Engineering Guardrails

All existing SkywardX technical guardrails remain mandatory:

### Physics & Scientific Fidelity
- Unified physics state (`SkyPhysicsCore` / `assets/physics-core.js`) shared across simulation (`assets/sky-webgl.js`), Physics Lab (`app/physics/`), and equations modal (`assets/equations-ui.js`), with explicit `bhMassSource: "lab" | "object"`.
- Zero-value safety: never use truthy `||` fallback where `0` is valid (`relBeta === 0`, `specLogEv === 0`, etc.); always check `Number.isFinite(...)`. At `β = 0`, state stays strictly stationary (`β = 0, γ = 1, δ = 1`).
- Dimensionless Schwarzschild Binet geodesic `d²u/dφ² + u = (3/2)u²` (`u = R_s / r`, `\tilde{b} = b / R_s`).
- Dynamic relativistic mission titles & durations computed for both Earth (`t`) and ship (`τ`) frames.
- Sgr A* Galactic coordinates computed via IAU 1958 matrix (`l ≈ 359.944°, b ≈ -0.046°`).
- Explicit provenance (`observed`, `theoretical_model`, `illustrative`); never fabricate solar core numbers for arbitrary/unmodeled stars; synthesized cosmic audio (`assets/physics-audio.js`) must remain labeled illustrative.
- Offline bundled KaTeX (`assets/vendor/katex/`, `assets/equations-ui.js`, `assets/equations.css`): 100% local CSS/JS/`.woff2` listed in `sw.js` `CORE_ASSETS` and packaged by `mobile/build.mjs`; strict separation of numeric state and static LaTeX templates (`trust: false`), zero raw unescaped user/catalog HTML or LaTeX injection; MathML/ARIA accessibility, 16–20px formulas, ≥44×44px touch targets, VN/EN + night vision support.

### Privacy
- Guest sessions and local Tử Vi / birth-profile data (`skyward_profile*`) remain strictly on-device, never auto-uploaded to auth/billing endpoints, and preserved across boot recovery.
- Local observer location data stays on-device.

### Auth, Security & Billing
- Zero secrets, OAuth client secrets, JWT secrets, service accounts, signing keys, API tokens, or passwords in git, HTML, `assets/`, or chat logs; never reuse passwords previously shared in chat.
- Zero client-side privilege escalation: `localStorage`, query params, URL hashes, or client POST payloads must **never** grant `owner`, `founder`, `pro`, or `educator` privileges. Entitlements come strictly from verified Worker `/api/session` or `/api/auth/google/*` responses (or verified RevenueCat entitlements on Android for local `pro`).
- Web Google Sign-In: OAuth 2.0 / OIDC Authorization Code + PKCE (`S256`), `state` + `nonce` validation, `HttpOnly; Secure; SameSite=Lax` cookies, fail-closed outbound redirects (`redirect: "manual"` + 3xx rejection in Worker).
- Android Google Sign-In: Credential Manager (`GetGoogleIdOption`) + server-side JWKS `RS256` ID token verification (`iss`, `aud`, `exp`, `email_verified`, server nonce) + `AndroidKeyStore` AES-GCM encrypted session token.
- Single-owner Founder binding in D1 (`google_sub` + `FOUNDER_EMAIL_SHA256` for `lengocson0309@gmail.com`). Legacy commercial `founder` licenses never receive `owner: true` (map to Pro). `educator` is no longer sold (`SKY-037`): presentation mode is Pro, view sharing is free, legacy `educator` licenses read as Pro + `commercial_rights`. Explorer receives `403 pro_required` on `/api/asset-url`.
- Billing safety: keep `BILLING_MODE = "disabled"` (or `"test"` in isolated test D1 only). Never turn on live real-money checkout (`BILLING_MODE = "live"`) or publish to Google Play without explicit owner approval.

### Web & Mobile Parity + Modularization
- **Modularization first**: `index.html` is >20,000 lines; keep edits surgical and place new logic, styles, UI controllers, and tests under `app/`, `assets/`, `worker/src/`, `mobile/`, and `tests/`.
- **Mobile build parity**: Any change touching `index.html`, `assets/account.*`, `assets/license-client.js`, or `mobile/` must keep `mobile/build.mjs` injection markers (`<script src="./assets/account.js"></script>`, `<script src="./assets/license-client.js"></script>`, `#pricing-modal`) intact unless updating `mobile/build.mjs` in tandem, and keep `cd mobile && npm test && npm run build` passing.
- **Static site build & SW parity**: Keep `tools/build-site.mjs` publishing only static UI files (never Worker sources or credentials) and keep `sw.js` `CORE_ASSETS` consistent with bundled assets.

## 6. Verification Gate & CI Reality

- **No GitHub Actions CI**: `Nicolastesla09/skywardX` currently has no `.github/workflows/` CI on `origin/main`. Local verification before opening a Draft PR is required.
- **Code PRs** — run and log exact `PASS` / `FAIL` / `NOT RUN` results (note: on Windows PowerShell 5.1, expand `*.test.mjs` paths via `Get-ChildItem`):
  - `node --test worker/test/*.test.mjs`
  - `node --test mobile/subscription.test.mjs`
  - `node --test tests/*.test.mjs`
  - `node --test tests/e2e/app.e2e.mjs` (Playwright/Chromium; mark `NOT RUN` with reason if unavailable)
  - `node tools/lint_stories.js`
  - `node tools/check_location_data.js`
  - `node tools/build-site.mjs`
  - `cd mobile && npm test && npm run build` (and `npx cap sync android` when native/mobile code changes)
  - Attach before/after screenshots and console/network check results for UI changes.
- **Docs-only PRs** — verify rule consistency and zero secrets in diff, run safe non-destructive checks if available, and explicitly report unexecuted E2E, mobile build, real-device, deploy, and fallback checks as `NOT RUN`.
