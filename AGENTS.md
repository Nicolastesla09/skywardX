# SkywardX — Multi-AI Coordination Rules (`AGENTS.md`)

This file is the canonical project coordination contract for all AI agents and human contributors working on **SkywardX**.

## 1. AI Roles & Responsibilities

| AI | Role | Responsibilities |
|---|---|---|
| **Codex** | Primary Orchestrator | Analyze requirements, plan architecture, assign tickets, review changes, and accept/merge deliverables |
| **Claude Opus High** | Co-Orchestrator & Critic | Independent architectural/security/scientific review, defect discovery, and orchestrator takeover when Codex quota is exhausted |
| **Antigravity Gemini Hydrogen High** | Lead Developer | Write code, fix bugs, refactor modules, write and run automated tests, capture UI verification evidence |
| **Antigravity Gemini Neon High** | Backup Orchestrator | Take over orchestration if both Codex and Claude Opus High are unavailable |

## 2. Mandatory Delivery Workflow

```text
User Request
   ↓
Codex analyzes and plans
   ↕
Claude Opus High reviews & challenges
   ↓
Gemini Hydrogen High implements code & tests
   ↓
Codex + Claude Opus High review
   ↓
Gemini Hydrogen High fixes remaining issues
   ↓
Verification & Acceptance (tests + mobile build + UI screenshots)
   ↓
GitHub
```

### Handoff & Fallback Protocol
- Codex quota exhausted → Claude Opus High takes over orchestration.
- Claude Opus High quota exhausted → Codex continues orchestrating if available.
- Both exhausted → Antigravity Gemini Neon High takes over orchestration.
- Antigravity Gemini Hydrogen High remains the implementation engineer across all cases.
- **Never switch the coding model without explicit approval from the project owner.**
- Every session must maintain `docs/PROGRESS.md`, `docs/HANDOFF.md`, and `docs/ADR-*.md` so handoffs never rely on ephemeral chat memory.

### Single-Writer & Anti-Conflict Protocol
- **Single-writer rule**: Never modify code while another agent session is active on this branch.
- **Pre-flight read**: Before starting ANY task, read `AGENTS.md`, `docs/PLAN.md`, `docs/HANDOFF.md`, and run `git status`.
- **Clean checkpointing**: Commit cleanly after each `SKY-xxx` ticket and update `docs/HANDOFF.md` with: (1) Completed items & commit SHAs, (2) Current exact file/line in progress, and (3) Exact next command/test to run.

## 3. Repository & Engineering Rules

1. **Integration Base**: Work off `main` on feature branches (`feat/sky-...` or `claude/...`) merged by pull request (the original base was `feature/android-revenuecat` @ `aedaefd`; it is no longer the integration branch). Do not force-push or rewrite `main` or `feature/android-revenuecat`.
2. **Atomic Commits**: One clean, self-contained commit per `SKY-xxx` work package, listing changed files, test outputs, and known limitations.
3. **Modularization First**: `index.html` is already >20,000 lines. Keep `index.html` edits surgical; place new logic, styles, and UI controllers into dedicated modules under `assets/` (or `worker/src/` / `mobile/`).
4. **Mobile Build Parity**: Any change touching `index.html`, `assets/account.js`, `assets/license-client.js`, or `mobile/` must keep `mobile/build.mjs` working cleanly (`cd mobile && npm test && npm run build`). Never remove or corrupt `mobile/build.mjs` injection markers unless updating `mobile/build.mjs` in tandem.
5. **Security & Entitlements**:
   - Never store secrets, OAuth client secrets, service accounts, signing keys, or passwords in git, HTML, `assets/`, or chat logs.
   - Never reuse passwords previously shared in chat.
   - Client storage (`localStorage`, query params, URL hashes, client POST payloads) must **never** grant `owner`, `founder`, `pro`, or `educator` privileges.
   - Server-side Google OAuth verification (ID token signature, `iss`, `aud`, `exp`, `email_verified`) + D1 `google_sub` binding is the sole authority for Founder ownership (`lengocson0309@gmail.com`).
   - Keep guest Tử Vi / personal birth-profile data local to the device; never auto-upload personal birth data during authentication.
   - Do **not** turn on live real-money checkout (`BILLING_MODE = "live"`) or publish to Google Play without explicit owner approval.
6. **Scientific & UI Standards**:
   - Physics simulation, lab readouts, and equation modals must read from the same unified state (`SkyPhysicsCore`) with verified analytical tests.
   - Clearly distinguish `observed`, `theoretical_model`, and `illustrative` values; do not fabricate solar core numbers for arbitrary stars.
   - Equations must render offline via bundled KaTeX (no raw unescaped user/catalog strings into HTML or LaTeX), with MathML/ARIA accessibility and mobile readability (16–20px formulas, ≥44×44px touch targets, VN/EN + night vision support).
7. **Verification Gate Before Review**:
   - Run `node --test worker/test/account.test.mjs`, `node --test mobile/subscription.test.mjs`, `node --test tests/*.test.mjs`, `node tools/lint_stories.js`, `node tools/check_location_data.js`, `node tools/build-site.mjs`, and `cd mobile && npm test && npm run build`.
   - Attach before/after screenshots and console/network check results for UI changes.
