# Ticket Handoff: `<TICKET-ID>` — `<Short Title>`

> Copy this file to `docs/handoffs/<TICKET-ID>.md`. Follow **[`AGENTS.md`](../../AGENTS.md)** (single writer per ticket, base `origin/main`, Draft PR only, honest `PASS` / `FAIL` / `NOT RUN`).

## Metadata

| Field | Value |
|---|---|
| **Ticket** | `<TICKET-ID> — <Short title>` |
| **Base** | `origin/main` (`<base SHA>`) |
| **Branch** | `<feat\|fix\|docs>/<branch-name>` |
| **Draft PR** | `<URL or Not opened yet>` |
| **Tested SHA** | `<full or 7+ char commit SHA tests ran against>` |
| **HEAD SHA** | `<latest commit SHA on branch, if newer>` |
| **Status** | `PLANNED` / `IN_PROGRESS` / `READY_FOR_REVIEW` / `BLOCKED` / `READY_TO_MERGE` |
| **Active Writer (Lock)** | `<Agent/Tool + date/session>` **OR** `NONE (unlocked — ready for handoff)` |
| **Reviewer** | `<Independent agent/tool>` / `Self-review (no independent reviewer)` / `Pending` |

## Scope & Summary of Changes
- Goal: `<1–2 sentences>`
- Files changed:
  - `<path/to/file>` — `<short reason>`
- Out of scope / intentionally untouched:
  - `<e.g., worker/, mobile/, billing, global configs>`

## Verification Results (`PASS` / `FAIL` / `NOT RUN`)

> Record exact counts for `PASS`/`FAIL`. For every `NOT RUN`, state why. Never claim cross-agent fallback was tested unless actually executed and logged.

| Check / Command | Status | Tested SHA | Evidence / Reason |
|---|---|---|---|
| `node --test worker/test/*.test.mjs` | `NOT RUN` | — | `<count or reason>` |
| `node --test mobile/subscription.test.mjs` | `NOT RUN` | — | `<count or reason>` |
| `node --test tests/*.test.mjs` | `NOT RUN` | — | `<count or reason>` |
| `node --test tests/e2e/app.e2e.mjs` | `NOT RUN` | — | `<Playwright/Chromium count or reason>` |
| `node tools/lint_stories.js` | `NOT RUN` | — | `<output or reason>` |
| `node tools/check_location_data.js` | `NOT RUN` | — | `<output or reason>` |
| `node tools/build-site.mjs` | `NOT RUN` | — | `<output or reason>` |
| `cd mobile && npm test && npm run build` | `NOT RUN` | — | `<output or reason>` |
| UI / Browser visual check (viewport, console, network) | `NOT RUN` | — | `<screenshot/findings or reason>` |
| Real Android / phone check | `NOT RUN` | — | `<device results or needs owner phone>` |
| Cross-agent fallback test (Routing V3 policy) | `NOT RUN` | — | `Routing V3 is policy only; no $100 API call / not tested` |

## Blockers & Owner-Gated Actions
- **Technical blockers**: `<None | exact issue + file/line>`
- **Owner-gated actions** (agents must not execute): `<merge main | Worker/Netlify deploy | Play publish | BILLING_MODE | secrets>`

## Exact Next Step
1. `<Concrete file path, command, or review action so the next agent or owner on mobile can resume immediately>`

## Handoff Transfer Log

| Date (UTC) | From | To | SHA | Summary / Lock Release |
|---|---|---|---|---|
| `YYYY-MM-DD` | `<agent>` | `<agent or NONE>` | `<sha>` | `<brief note; confirm lock released/transferred>` |
