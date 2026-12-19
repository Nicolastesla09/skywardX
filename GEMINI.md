# SkywardX — Gemini Tool Guide (`GEMINI.md`)

All shared coordination rules, Routing V3 policy, branch/GitHub permissions, and engineering guardrails live in **[`AGENTS.md`](AGENTS.md)**. Use **[`docs/handoffs/TEMPLATE.md`](docs/handoffs/TEMPLATE.md)** for per-ticket handoffs.

## Start of Session
1. Read `AGENTS.md` and the active `docs/handoffs/<TICKET-ID>.md` (or `docs/HANDOFF.md` when starting a new ticket).
2. Run `git status` and verify your branch is branched from `origin/main`.
3. Confirm you hold `Active Writer (Lock)` in the ticket handoff before editing any file.

## Implementation Discipline for Gemini Sessions
- **Keep `index.html` surgical**: Place new subsystems, UI controllers, styles, and tests under `app/`, `assets/`, `worker/src/`, `mobile/`, and `tests/`.
- **Preserve mobile & offline invariants**: Keep `mobile/build.mjs` script/modal markers (`<script src="./assets/account.js"></script>`, `<script src="./assets/license-client.js"></script>`, `#pricing-modal`) intact and register offline assets (including `assets/vendor/katex/`) in `sw.js` `CORE_ASSETS`.
- **Zero-valid numeric safety**: Use `Number.isFinite(...)` rather than `||` fallbacks for numeric physics parameters where `0` is valid (`relBeta === 0`, `specLogEv === 0`, etc.).
- **Security & privacy defaults**: Never commit secrets, never grant privileges from client storage/params/payloads, keep `skyward_profile*` and observer location local, and leave `BILLING_MODE` disabled unless explicitly approved by the owner.
- **PowerShell test note**: On Windows PowerShell 5.1, `node --test` does not expand `*.test.mjs` globs automatically—pass explicit file paths via `Get-ChildItem`.
- **Handoff & Draft PR**: Record exact `Tested SHA`, honest `PASS` / `FAIL` / `NOT RUN` results, blockers, and exact next step in `docs/handoffs/<TICKET-ID>.md`. Release or transfer `Active Writer` on pause/handoff.

## Boundaries
- Edit files only inside `Nicolastesla09/skywardX` (never modify `~/.gemini/`, `~/.claude/`, or `~/.codex/`).
- Push only the ticket branch and open a Draft PR targeting `main`.
- Never force-push, merge `main`, deploy, publish, commit secrets, call the $100 API tier, or claim cross-agent fallback was tested.
