# SkywardX — Antigravity Workspace Rule

This rule registers SkywardX's workspace constraints for Antigravity discovery under `.agents/rules/`.

- **Canonical contract**: Always follow [`AGENTS.md`](../../AGENTS.md) for all shared workflow, Routing V3 policy, and engineering guardrails (physics, privacy, auth/billing, offline KaTeX, and web/mobile parity).
- **Per-ticket handoff**: Use [`docs/handoffs/TEMPLATE.md`](../../docs/handoffs/TEMPLATE.md) under `docs/handoffs/<TICKET-ID>.md`. Verify `Active Writer (Lock)` before editing; strictly one writer per ticket.
- **Branch & GitHub actions**: Branch from `origin/main` only. You may commit/push the ticket branch and open a Draft PR targeting `main`. Never force-push, merge `main`, deploy, publish, or commit secrets.
- **Repository-only & policy limits**: Operate strictly inside `Nicolastesla09/skywardX`. Never modify global configs (`~/.gemini/`, `~/.claude/`, `~/.codex/`). Treat Routing V3 as policy only—do not call the $100 API tier and never claim cross-agent fallback has been tested.
