# ADR-005 — My Cosmic Journey (Birth Time, Coordinate Frames, Entitlements, Privacy)

- **Status**: Accepted (`SKY-203`..`SKY-211`)
- **Date**: 2026-12-27

## Context
SkywardX connects Vietnamese cultural astrology (Cửu Diệu, Tử Vi Đẩu Số) and Western tropical signs with real astronomical sky simulation (`Astronomy Engine`). Before `SKY-203`, `My Star` had a dropped partial-step boundary bug, hardcoded `UTC+7` birth-time conversion, a fabricated Jupiter–Sun 120° fallback in `computeMergedVia()`, no temporary sky session restoration, and unguarded legacy share links.

## Decisions

1. **Historical IANA Birth-Time & DST Resolution (`assets/my-sky/birth.js`)**
   - Keep **Birth context** (civil date/time, IANA tz, birthplace coords), **Observer** (where the user looks at the sky), and **Chart convention** (`btResolve`, `birthSouth`, lunar calendar) strictly independent.
   - `resolveBirthInstant` distinguishes `exact`, `ambiguous` (DST fall-back — user chooses UTC candidate), `nonexistent` (DST spring-forward — fails explicitly without silently jumping), `estimated` (`hourChi` range midpoint), and `illustrative` (date-only).
   - Never coerce empty strings or `null` to `0`, and never use `||` fallback where `0` is a valid coordinate.

2. **Coordinate Frames (`app/astronomy/my-star.js`, `assets/my-sky/overlay.js`)**
   - **Against the Stars (`stars`)**: sample topocentric EQJ J2000 directions and rotate to EQD at the current frame's `tNow` via `Rotation_EQJ_EQD(tNow)` so background stars stay fixed and true retrograde loops appear.
   - **Tonight (`tonight`)**: sample topocentric Alt/Az at the fixed observer against the local horizon.
   - **Two Skies overlay**: project both people's historical positions in a shared EQJ frame labeled *"Two moments overlaid (EQJ)"* — never blend two different local Alt/Az horizons.
   - Mean lunar nodes (`NorthNode`, `SouthNode`) are geometric orbital crossing points: drawn hollow with no brightness, rise/set, or AR sighting guide.

3. **Entitlement Gating (`SkyLicense.can(...)`)**
   - Free (`Explorer`): Tử Vi, Find in Sky, real constellations, My Birth Sky, short meanings, the next upcoming My Star event (even > 7 days ahead), 7-day track preview, core Two Skies comparison, and branded private PNG export.
   - Pro (`my_star_forecast`, `clean_export`): full 365-day My Star forecast (monthly chunks for Moon), reminders on locked future events, clean unbranded PNG, and 8–10s `MediaRecorder` clip export.
   - Enforce `SkyLicense.can(...)` on BOTH UI rendering and execution paths; closing paywall restores exact state; losing Pro mid-session degrades gracefully without deleting profile data.

4. **Local-Only Privacy Boundaries**
   - All birth profiles, Tử Vi charts, temporary 2nd-person inputs, shared moments, and reminders remain strictly on-device (`localStorage` with in-memory fallback on quota errors).
   - Private PNG exports (`9:16` / `16:9`) default ALL personal fields (`includeName`, `includeDate`, `includePlace`) to `false`, omit exact coordinates and camera feed, and use generic filename `skywardx-sky.png`.
   - When `SkyMySkySession.isPrivateSession()` is true, `shareLink()` returns `""`, `snapName()` returns `"skywardx-sky.png"`, and `snapShare()` ignores `AbortError` without triggering a download.
   - `.ics` calendar downloads contain UTC `DTSTART`/`DTEND`, stable `UID`, and generic astronomical `SUMMARY` with zero PII, location, or coordinates.
   - Deleting a person cascades through `SkyMySkySession.cancel("profile_deleted")`, `SkyTwoSkies.handlePersonDeleted(id)`, and `SkyMySkyReminders.deleteForPerson(id)`.

## Consequences
- Every astronomy view, chart, reflection card, and export derives from one unified `Astronomy Engine` state with zero fake fallback aspects and zero client-side privilege escalation.
- All modules live under `assets/my-sky/`, stay compatible with both `core` and `full` builds (`mobile/www/` was under 50 MB then; SKY-227 raised the budget to 180 MB), and are cached offline in `sw.js`.
