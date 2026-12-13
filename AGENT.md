# Project Multi-Agent Rules

## 1. Roles & Boundaries
- **Orchestrator / Reviewer** (Codex / Claude Opus / Gemini Neon):
  - ONLY read codebase, inspect `git diff`, write architecture plans and review comments into `docs/PLAN.md` and `docs/HANDOFF.md`.
  - DO NOT edit application source code unless explicitly told.
- **Coder** (Antigravity / Gemini Hydrogen):
  - Follow `docs/PLAN.md` strictly. Do not refactor unrelated files.
  - Commit after each completed sub-task and update `docs/HANDOFF.md`.

## 2. Git & Anti-Conflict Protocol
- Single-writer rule: Never modify code while another agent session is active on this branch.
- Before starting ANY task, read: `AGENTS.md`, `docs/PLAN.md`, `docs/HANDOFF.md`, and run `git status`.
- Before stopping (or when context/quota gets low), commit work-in-progress and update `docs/HANDOFF.md` with:
  1. Completed items
  2. Current exact file/line in progress
  3. Exact next command/test to run