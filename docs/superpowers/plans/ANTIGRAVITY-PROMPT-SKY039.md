# Prompt to paste into Antigravity (Gemini Hydrogen High)

Copy everything below the line into a new Antigravity agent chat opened on the skywardX folder.

---

You are the Lead Developer for SkyWardX (see AGENTS.md). Work fully on your own; the owner is away and cannot answer questions.

1. `git fetch origin && git checkout -b feat/sky039-tonight origin/main`
2. Read AGENTS.md, CLAUDE.md, docs/HANDOFF.md, then the plan `docs/superpowers/plans/2026-12-16-sky039-tonight-events.md`.
3. Carry out Tasks 1–3 in order, exactly as written. For each task: write the test, run it and see it fail, implement, run it and see it pass, commit.
4. When you hit a choice the plan does not settle, make the smallest choice that keeps its tests and Global Constraints true, and write it in the PR body under "Decisions I made". Do not stop to ask.
5. Run the full verification gate in the plan's Global Constraints. Every command must pass. Paste the summary lines (`# pass` / `# fail`) into the PR body.
6. Push the branch and open a PR to `main` titled "SKY-039: Đêm nay + sky events". Do NOT merge it.
7. Never put secrets in git, never touch worker/, license-client.js, account.js or the Tử Vi code, and never push to main.
