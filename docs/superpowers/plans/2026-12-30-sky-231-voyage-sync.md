# SKY-231 Voyage sync: phone to computer (V2 of the voyage)

**Goal:** a journey begun on the phone goes on at the computer, signed in or with a six-character code, and a year-long voyage is never lost by it.

**Architecture:** the journey stays local first. A small client module compares, merges and sends the save; a Worker module stores one row per account and short-lived one-use codes. Position comes from the clock, so only decisions are sent, never positions of a ship under way.

**Spec:** `docs/superpowers/specs/2026-12-30-voyage-lab-design.md`, "Phone to computer".

## Global constraints
- No entitlement is read, granted or changed. The save is free for everybody.
- Pictures stay on the device that took them; only their log line travels.
- The page works fully when the server is missing, old, or answers 404/503: it says "Chưa đồng bộ được" once and goes on.
- What comes from the server or a code is as untrusted as a file: it passes `cleanJourney()` (the journey part of `readFile` in `logbook.mjs`) before use, and text is only ever shown as text.
- No IP address, code or journey text in server logs. Codes are stored only as HMAC-SHA-256 with `JWT_SECRET`.
- The Worker is deployed by the owner by hand (`docs/CLOUDFLARE.md`), after migration `0003`. Nothing here deploys.

## Review focus
- A phone opened for the first time must never replace a running voyage by its empty journey.
- Two devices with running voyages of different ids: the person chooses; nothing is dropped silently.
- A device whose clock is 20 minutes (or a year) wrong must show the same place on the road.
- Two devices write at the same moment: one wins, the other gets the winner's copy and merges, no loop.
- Account deleted, or signed in to another account: the row goes; the journey on the device stays and is not sent to the new account without asking.

---

### Task 1: Server (`worker/`)

**Files:** create `worker/src/voyage.js`, `worker/migrations/0003_voyage.sql`, `worker/test/voyage.test.mjs`; modify `worker/src/index.js` (routes, `NATIVE_API_PATHS`), `worker/src/google-auth.js` (`deleteUserAccount`), `tools/check_d1_schema.mjs` and `docs/CLOUDFLARE.md` (table list, migration `0003`).

Tables:
- `voyages(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, rev INTEGER NOT NULL, helm TEXT NOT NULL, body TEXT NOT NULL, updated_at INTEGER NOT NULL)`
- `voyage_codes(code_hash TEXT PRIMARY KEY, body TEXT NOT NULL, expires_at INTEGER NOT NULL)` with an index on `expires_at`.

Routes (all answers carry `now`, server time in ms, and `ok`):
| Route | Body | Answer |
|---|---|---|
| `GET /api/voyage` | | 401, or `{voyage: null}` or `{voyage: {rev, helm, body}, now}` (`body` an object) |
| `POST /api/voyage` | `{base, device, take, body}` | 401; 200 `{accepted: true, rev}`; 200 `{accepted: false, voyage}` when `base` is not the stored `rev`, or when another device has the helm and `take` is not true |
| `POST /api/voyage/code` | `{body}` | 201 `{code, expires}`; no account needed |
| `POST /api/voyage/claim` | `{code}` | 200 `{body}` once, then 404 `bad_code` |

- `base` 0 means "I believe there is none". The write is one conditional statement (`INSERT … ON CONFLICT DO UPDATE … WHERE rev = ? AND (helm = ? OR ?) RETURNING rev`), so two writers cannot both win. `rev` rises by 1.
- Body limit 64 KB of JSON for `body`, read with a hard byte ceiling whatever `Content-Length` says (share `readLimited` with `feedback.js`). Accept only an object with `v === 1`, `id` matching `/^[\w-]{1,64}$/`, `log` an array; 400 otherwise. `device` matches `/^[\w-]{8,64}$/`.
- Code: 6 characters of `ABCDEFGHJKMNPQRSTUVWXYZ23456789` without modulo bias, 10 minutes, deleted by the claim itself (`DELETE … WHERE code_hash = ? AND expires_at > ? RETURNING body`). Making one deletes expired ones. Claim accepts lower case, spaces and dashes.
- Rate limits by hashed IP: code 6 in 10 min, claim 10 in 10 min, plus claim 600 in 10 min over all visitors; `POST /api/voyage` 60 in 10 min by user.
- `deleteUserAccount` deletes the voyage in the same batch, and still works when the table does not exist yet (the Worker may be deployed before the migration): check `sqlite_master` first. A missing table answers 503 `unavailable`, as feedback does.

- [ ] Tests first: every row of the table above; two writers with the same `base`; the helm rule and `take`; another user's row is never touched or returned; a code works once, not after 10 minutes, not with a wrong letter; limits; 65 KB refused; account deletion; missing table; native origin allowed; nothing of the journey in `console.error`.
- [ ] `node --test worker/test/*.test.mjs` passes, `tests/` ones that count tables too.
- [ ] Commit `SKY-231: the server keeps one voyage per account and hands it over by a code`.

### Task 2: Client

**Files:** create `assets/starflight/sync.mjs`, `tests/voyage-sync.test.mjs`; modify `assets/starflight/logbook.mjs` (export `cleanJourney`, section "Đi tiếp trên máy khác"), `journey.mjs` (a way to take in a merged journey), `main.mjs` (wiring), `starflight.html`, `bridge.css`, `assets/privacy.html`, `tests/e2e/app.e2e.mjs`.

Pure functions, tested without a browser:
- `shift(journey, ms) -> journey`: moves `updated`, `course.began` and every `log[].at`. What is sent is in server time (`+skew`), what comes is moved back (`-skew`), `skew = now(server) - Date.now()`; a skew under 5 s counts as 0.
- `merge(mine, theirs, helm) -> journey`: same `id`: course, position, craft from the holder of the helm; `visited` united; `log` united without doubles (`type`, `at`, `id` or `text`), sorted, at most 400; each clock the larger one. Different `id`: `"ask"` when both have a course or a log entry, else the one that has something.
- `mark(journey) -> string`: changes only when something worth sending changed (course, moorings, craft, visited, log), not with every frame.

Behaviour:
- `device` id: random, in `localStorage` under `skyward_voyage_device`. The account the copy belongs to is kept as the last `rev` plus a hash of the user id; another account asks before anything is sent.
- Ask the server on opening, on return to the page, when the network returns, and every 5 minutes while visible. Send 5 s after `mark` changed, at most once a minute while flying by hand, and with `keepalive` when the page is hidden.
- Watching (another device has the helm): the same voyage runs from the clock; stick, map and brake are off; a bar says "Máy khác đang cầm lái" with the button "Cầm lái ở đây". Notes can be written from both.
- Different journeys: a dialog names both ("Tới Proxima, còn 3,4 năm" / "Neo ở Sao Hỏa") and keeps the one not chosen as the backup the log can restore.
- Not signed in: "Lấy mã chuyển sang máy khác" shows the code large, with the time it ends; "Nhập mã" on the other machine; `starflight.html?code=ABC123` fills it in. The code is a copy: both devices then have a journey of their own, and the page says so.
- Both languages; three screen sizes; 44 px buttons.

- [ ] Unit tests for the pure functions and each line of Review focus that concerns logic.
- [ ] e2e with two browser contexts against the real Worker code on an in-memory database: set out on one, open on the other, same place within a second of flight; take the helm; the first turns to watching; offline and back; code once; different journeys ask.
- [ ] Commit `SKY-231: go on with the voyage on another device`.

### Task 3: Close
- [ ] Builds, `sw.js` version, privacy text (what is stored, how long, how to delete), `docs/PROGRESS.md`, `docs/HANDOFF.md`, pictures in `docs/verification/sky-231/`, all suites, merge into `main`.
- [ ] Tell the owner the two commands that make it live (migration `0003`, `wrangler deploy`); until then the page shows sync as not available and codes do not work.
