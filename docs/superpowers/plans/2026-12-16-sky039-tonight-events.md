# SKY-039 "Đêm nay" + Sky Events Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> **Implementer:** Antigravity Gemini Hydrogen High (owner's routing, `AGENTS.md`). **Reviewer:** Claude Opus High.

**Goal:** Give every user a free, offline reason to open SkyWardX each week. A "🌙 Đêm nay" drawer shows tonight's dark hours, the Moon, and which planets are up at the user's location. Below that is a list of the coming sky events (eclipses, full/new moons, meteor-shower peaks, planet oppositions, greatest elongations), each with a button that jumps the sky to that moment.

**Architecture:** Two new pure UMD modules in `app/astronomy/`:
- `tonight.js` (`window.SkyTonight`)
- `sky-events.js` (`window.SkyEvents`)

Both take the vendored Astronomy Engine object `A` as their first argument, so node tests can inject it. They exchange times only as **UTC milliseconds** (numbers) and never pass `Date` objects to `A`: Astronomy Engine checks `instanceof Date` against its own realm. Convert with `A.MakeTime((ms - 946728000000) / 86400000)` and read results back as `t.ut * 86400000 + 946728000000`. `index.html` adds one chip, one drawer and its wiring. No network and no new data files: the meteor showers come from the existing `METEOR_SHOWERS` array in `index.html`, passed in as a parameter.

**Tech Stack:** Plain ES2020 UMD JavaScript, Astronomy Engine (`assets/vendor/astronomy.browser.min.js`, already loaded), `node:test`, Playwright E2E (`tests/e2e/app.e2e.mjs`).

**Spec:** Owner request (2026-12-16, chat): build "Đêm nay" and the event calendar first, free, data already available, nothing heavy. Notifications are a later ticket (SKY-040, Pro).

## Global Constraints

- Read `AGENTS.md`, `CLAUDE.md`, `docs/HANDOFF.md` first. Branch: `feat/sky039-tonight` off `main`. Do not push to `main`.
- No network calls, no API keys, no new dependencies. Everything is computed on the device.
- Free for all tiers: no `license.can(...)` gate on anything in this plan.
- Bilingual: every visible string has `vi` and `en`, and follows `state.lang`. Vietnamese is natural Vietnamese, not a translation of the English.
- Times are shown in the observer's zone `state.profile.tz` (IANA) with `Intl.DateTimeFormat`. Locale `vi-VN` or `en-GB`, 24-hour clock.
- Observer = `{ lat: state.profile.lat, lon: state.profile.lon }`; place name = `state.profile.locName`.
- Do not touch the Tử Vi / Vía code or any `worker/`, `assets/license-client.js` or `assets/account.js` file.
- `sw.js`: set `CACHE_NAME` to `"skywardx-v3.6-sky039-1"` and add `"./app/astronomy/tonight.js"` and `"./app/astronomy/sky-events.js"` to `CORE_ASSETS` after `"./app/astronomy/tno.js"`.
- Verification gate (all must pass before the PR):
  - `node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/*.test.mjs`
  - `node --test tests/e2e/app.e2e.mjs`
  - `node tools/build-site.mjs`
  - `cd mobile && npm test && npm run build`
- Commit trailer, PR body, docs: add a `SKY-039` row to `docs/PROGRESS.md` and to the log in `docs/HANDOFF.md`, and update the unit-test count there.

## Review Focus

1. **Polar night and midnight sun.** In Tromsø on 2026-12-15 the Sun never rises, and in Svalbard on 2026-06-21 it never sets. `tonight()` must return `polar: "night"` / `"day"` without throwing, and the drawer must say so. Task 1 tests both.
2. **Opening the drawer after midnight.** At 01:00 local time the report must describe the night already in progress (the dusk before, the dawn after), not the next evening. Task 1 tests this.
3. **Event times near midnight in the user's zone.** An event at 17:45 UTC on 2026-08-12 falls on 13 Aug in Asia/Ho_Chi_Minh. Rows must show the local date. Task 3's E2E checks one local date.
4. **Large spans.** `upcoming()` over 400 days must stay under 1.5 s in node: no per-minute loops over months. Task 2 tests the time.
5. **Moon on the meteor peak.** A bright Moon ruins a meteor shower. Each `meteorPeak` event carries the Moon's illumination, and the row shows it. Task 2 tests that the value is present.

---

### Task 1: `SkyTonight.tonight()` — tonight's sky for one place

**Files:**
- Create: `app/astronomy/tonight.js`
- Test: `tests/tonight.test.mjs`

**Interfaces:**
- Produces: `SkyTonight.tonight(A, observer, nowMs) -> TonightReport`
  - `observer = { lat: number, lon: number }` (degrees, east-positive longitude).
  - `TonightReport` fields, all times are UTC ms or `null`:
    - `duskCivil`, `dawnCivil`: Sun crossing −6°.
    - `darkStart`, `darkEnd`: Sun crossing −18°; `null` when it never gets that dark.
    - `sunset`, `sunrise`.
    - `polar`: `"night" | "day" | null`.
    - `moon: { illum: number /* 0..100, 1 decimal */, phaseDeg: number, phaseKey: string, rise: number|null, set: number|null }`
    - `planets: Array<{ id: "Mercury"|"Venus"|"Mars"|"Jupiter"|"Saturn", from: number, to: number, bestAlt: number /* integer degrees */, bestAz: number /* integer degrees */, dir8: "N"|"NE"|"E"|"SE"|"S"|"SW"|"W"|"NW", mag: number /* 1 decimal */ }>`, sorted by `from`.
  - `SkyTonight.PHASE_KEYS = ["new","waxingCrescent","firstQuarter","waxingGibbous","full","waningGibbous","lastQuarter","waningCrescent"]`.

**Rules the tests do not fully determine:**
- **Which night:**
  - If the Sun's altitude at `nowMs` is below −6°, the night is in progress: `duskCivil` is the last −6° descending crossing before `nowMs`. Search descending from `nowMs − 24 h` with a 1-day limit.
  - Otherwise `duskCivil` is the next descending crossing after `nowMs`.
  - `dawnCivil` is the next ascending −6° crossing after `duskCivil`.
  - `sunset`, `sunrise`, `darkStart` and `darkEnd` are found the same way, anchored on `duskCivil`.
- **Polar** (decided by the horizon, not by twilight):
  - If `A.SearchRiseSet("Sun", …)` finds no sunrise and no sunset within 1 day either side of `nowMs`, then `polar` is `"night"` when the Sun is below the horizon at `nowMs`, and `"day"` when it is above. Otherwise `polar` is `null`.
  - Tromsø on 2026-12-15 is `"night"` even though the Sun still crosses −6° (it reaches −3.4° at 12:00 UTC).
- **No −6° crossing within 2 days:**
  - If the Sun stays below −6° all the time, the window is `nowMs .. nowMs + 24 h`.
  - If it stays above −6° all the time (midnight sun, white nights), the night is not dark: `planets = []`, and the twilight times are `null`.
- **Planets:**
  - Sample every 10 min from `duskCivil` to `dawnCivil`. Use topocentric `A.Equator(body, t, obsA, true, true)` then `A.Horizon(t, obsA, ra, dec, "normal")`.
  - A planet is listed when some sample has altitude ≥ 10°. `from` and `to` are the first and last such samples.
  - `bestAlt` / `bestAz` / `mag` come from the sample with the highest altitude; `mag` is `A.Illumination(body, t).mag`.
  - `dir8 = DIRS8[Math.round(az / 45) % 8]`.
- **Moon:**
  - `phaseDeg = A.MoonPhase(t)` at `nowMs`; `phaseKey = phaseKeyOf(phaseDeg)`: the named phases (new, quarters, full) are used only within ±6° of the exact phase, and crescent or gibbous in between (ruling made during implementation: 45° sectors called a 35%-lit Moon "first quarter"); `illum = A.Illumination("Moon", t).phase_fraction * 100`.
  - `rise` / `set` = next `A.SearchRiseSet("Moon", obsA, ±1, t, 1)` after `nowMs`, or `null`.

- [ ] **Step 1: Write the failing tests**

Load Astronomy Engine exactly as `tests/sky-coords.test.mjs` does (a `vm` context; `const A = ctx.Astronomy || ctx.window.Astronomy`), then `require("../app/astronomy/tonight.js")`.

Values below were computed with the vendored engine. The eclipse dates elsewhere in this plan match published NASA eclipse catalogues.

```js
const HCMC = { lat: 10.8231, lon: 106.6297 };
const near = (ms, iso, min = 15) => Math.abs(ms - Date.parse(iso)) <= min * 60000;

test("Ho Chi Minh City, evening of 2026-12-15: Sun, Moon and the planets that are up", () => {
  const r = T.tonight(A, HCMC, Date.parse("2026-12-15T05:00:00Z")); // 12:00 local
  assert.equal(r.polar, null);
  assert.ok(near(r.sunset, "2026-12-15T10:33:25Z", 2));
  assert.ok(near(r.duskCivil, "2026-12-15T10:56:00Z", 3));
  assert.ok(near(r.darkStart, "2026-12-15T11:48:56Z", 2));
  assert.ok(near(r.darkEnd, "2026-12-15T21:48:29Z", 2));
  assert.ok(near(r.sunrise, "2026-12-15T23:04:00Z", 2));
  assert.equal(r.moon.phaseKey, "waxingCrescent");
  assert.ok(Math.abs(r.moon.illum - 30.6) < 0.5);
  assert.ok(near(r.moon.set, "2026-12-15T15:37:00Z", 3));
  assert.ok(near(r.moon.rise, "2026-12-16T04:09:00Z", 3));
  const ids = r.planets.map(p => p.id);
  assert.deepEqual(ids, ["Saturn", "Jupiter", "Mars", "Venus"], "sorted by first visible time; Mercury is not up");
  const by = Object.fromEntries(r.planets.map(p => [p.id, p]));
  assert.ok(near(by.Saturn.from, "2026-12-15T10:56:00Z") && near(by.Saturn.to, "2026-12-15T17:06:00Z"));
  assert.ok(near(by.Jupiter.from, "2026-12-15T15:46:00Z") && near(by.Venus.from, "2026-12-15T20:36:00Z"));
  assert.ok(by.Venus.mag < -4 && by.Saturn.bestAlt >= 75);
  for (const p of r.planets) assert.ok(T.PHASE_KEYS && typeof p.dir8 === "string" && p.from <= p.to);
});

test("opened at 01:00 local, the report is for the night in progress", () => {
  const r = T.tonight(A, HCMC, Date.parse("2026-12-15T18:00:00Z")); // 01:00 on 16 Dec local
  assert.ok(near(r.duskCivil, "2026-12-15T10:56:00Z", 3));
  assert.ok(r.dawnCivil > Date.parse("2026-12-15T18:00:00Z"));
});

test("polar night in Tromsø and midnight sun in Svalbard do not throw", () => {
  const n = T.tonight(A, { lat: 69.65, lon: 18.96 }, Date.parse("2026-12-15T12:00:00Z"));
  assert.equal(n.polar, "night");
  assert.equal(n.sunrise, null);
  assert.equal(n.sunset, null);
  assert.ok(Math.abs(n.duskCivil - Date.parse("2026-12-15T12:53:41Z")) < 3 * 60000, "civil twilight still happens");
  const d = T.tonight(A, { lat: 78.22, lon: 15.65 }, Date.parse("2026-06-21T12:00:00Z"));
  assert.equal(d.polar, "day");
  assert.deepEqual(d.planets, []);
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `node --test tests/tonight.test.mjs`
Expected: FAIL, because `Cannot find module '../app/astronomy/tonight.js'`.

- [ ] **Step 3: Implement `app/astronomy/tonight.js`** to the Interfaces and Rules above. Use the UMD footer of `app/astronomy/tno.js` (`module.exports` under node, `window.SkyTonight` in the browser). The file header says what the module does, names its source (Astronomy Engine), and states the 10° / −6° / −18° thresholds.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `node --test tests/tonight.test.mjs`
Expected: PASS, 3/3.

- [ ] **Step 5: Commit**

```bash
git add app/astronomy/tonight.js tests/tonight.test.mjs
git commit -m "SKY-039: SkyTonight — tonight's sky for one place"
```

### Task 2: `SkyEvents.upcoming()` — the coming sky events

**Files:**
- Create: `app/astronomy/sky-events.js`
- Test: `tests/sky-events.test.mjs`

**Interfaces:**
- Consumes: nothing from Task 1. It uses the same time-conversion rule from the Architecture section.
- Produces: `SkyEvents.upcoming(A, observer, fromMs, days, showers) -> SkyEvent[]`, sorted by `at`, covering events with `fromMs <= at < fromMs + days*86400000`.
  - `showers` has the shape of `METEOR_SHOWERS` in `index.html` (`{ id, nameVi, nameEn, peakMd:[month, day], zhr }`); pass `[]` to skip them.
  - `SkyEvent = { id: string /* kind + ":" + ISO date + (body ? ":" + body : "") */, kind, at: number, body?: string, vi: string, en: string, localVisible: boolean|null, detail: object }`.

| `kind` | Source | `detail` | `localVisible` |
|---|---|---|---|
| `lunarEclipse` | `SearchLunarEclipse` / `NextLunarEclipse`, `at` = peak | `{ type: "total"\|"partial"\|"penumbral" }` | Moon altitude > 0 at peak for `observer` |
| `solarEclipse` | `SearchGlobalSolarEclipse` / `NextGlobalSolarEclipse`, `at` = peak | `{ type: "total"\|"annular"\|"partial"\|"hybrid", obscuration?: number }` | `true` if `SearchLocalSolarEclipse(fromTime, obsA)` (iterate with `NextLocalSolarEclipse`) has a peak within ±1 day of the global peak (then `detail.obscuration` = its value rounded to 3 decimals), else `false` |
| `fullMoon` / `newMoon` | `SearchMoonQuarter` / `NextMoonQuarter`, quarters 2 / 0 | `{}` | `null` |
| `meteorPeak` | `Date.UTC(year, peakMd[0]-1, peakMd[1], 13)` for each year in range (13:00 UTC = 20:00 in Vietnam on the peak date) | `{ zhr, moonIllum /* 0..100, integer, at `at` */ }` | `null` |
| `opposition` | `SearchRelativeLongitude(body, 0, t)` for Mars, Jupiter, Saturn, Uranus, Neptune; repeat from `at + 1 day` while inside the window | `{}` | `null` |
| `elongation` | `SearchMaxElongation(body, t)` for Mercury, Venus; repeat from `at + 1 day` | `{ visibility: "morning"\|"evening", elongation: number /* 1 decimal */ }` | `null` |

Titles (`vi` / `en`), exact copy:

| Event | vi | en |
|---|---|---|
| total lunar eclipse | "Nguyệt thực toàn phần" | "Total lunar eclipse" |
| partial lunar eclipse | "Nguyệt thực một phần" | "Partial lunar eclipse" |
| penumbral lunar eclipse | "Nguyệt thực nửa tối" | "Penumbral lunar eclipse" |
| total solar eclipse | "Nhật thực toàn phần" | "Total solar eclipse" |
| annular solar eclipse | "Nhật thực hình khuyên" | "Annular solar eclipse" |
| partial solar eclipse | "Nhật thực một phần" | "Partial solar eclipse" |
| hybrid solar eclipse | "Nhật thực lai" | "Hybrid solar eclipse" |
| full moon | "Trăng tròn" | "Full Moon" |
| new moon | "Trăng mới" | "New Moon" |
| meteor peak | "Cực điểm mưa sao băng " + nameVi | nameEn + " meteor shower peak" |
| opposition | "Sao X xung đối (sáng nhất trong năm)", with X from {Mars:"Hỏa", Jupiter:"Mộc", Saturn:"Thổ", Uranus:"Thiên Vương", Neptune:"Hải Vương"} | body + " at opposition (brightest of the year)" |
| elongation | "Sao Thủy/Kim xa Mặt Trời nhất (" + ("buổi sáng" \| "buổi tối") + ")" | "Mercury/Venus at greatest elongation (" + ("morning" \| "evening") + ")" |

- [ ] **Step 1: Write the failing tests** (same `vm` loader as Task 1)

```js
const HCMC = { lat: 10.8231, lon: 106.6297 };
const Y2026 = Date.UTC(2026, 0, 1);
const SHOWERS = [{ id: "MS_GEM", nameVi: "Geminids (Song Tử)", nameEn: "Geminids", peakMd: [12, 14], zhr: 150 }];
const on = (ev, kind, iso, h = 2) => ev.find(e => e.kind === kind && Math.abs(e.at - Date.parse(iso)) <= h * 3600e3);

test("2026 eclipses match the published dates and say whether Ho Chi Minh City sees them", () => {
  const ev = E.upcoming(A, HCMC, Y2026, 365, []);
  const t = on(ev, "lunarEclipse", "2026-03-03T11:33:40Z");
  assert.ok(t && t.detail.type === "total" && t.localVisible === true && t.vi === "Nguyệt thực toàn phần");
  const p = on(ev, "lunarEclipse", "2026-08-28T04:12:49Z");
  assert.ok(p && p.detail.type === "partial" && p.localVisible === false);
  assert.ok(on(ev, "solarEclipse", "2026-02-17T12:11:54Z")?.detail.type === "annular");
  const s = on(ev, "solarEclipse", "2026-08-12T17:45:47Z");
  assert.ok(s && s.detail.type === "total" && s.localVisible === false);
});

test("a partial solar eclipse seen from Ho Chi Minh City carries its obscuration", () => {
  const ev = E.upcoming(A, HCMC, Date.UTC(2027, 6, 1), 60, []);
  const s = on(ev, "solarEclipse", "2027-08-02T10:06:35Z");
  assert.ok(s && s.localVisible === true && Math.abs(s.detail.obscuration - 0.129) < 0.01);
});

test("moons, oppositions, elongations and meteor peaks in 2026", () => {
  const ev = E.upcoming(A, HCMC, Y2026, 365, SHOWERS);
  assert.ok(on(ev, "fullMoon", "2026-12-24T01:28:00Z", 1));
  assert.ok(on(ev, "newMoon", "2026-12-09T00:52:00Z", 1));
  assert.ok(on(ev, "opposition", "2026-01-10T12:00:00Z", 24)?.body === "Jupiter");
  assert.ok(on(ev, "opposition", "2026-10-04T12:00:00Z", 24)?.body === "Saturn");
  assert.equal(ev.filter(e => e.kind === "opposition" && e.body === "Mars").length, 0, "Mars opposition is 2027-02-19");
  const m = on(ev, "elongation", "2026-02-19T12:00:00Z", 24);
  assert.ok(m && m.body === "Mercury" && m.detail.visibility === "evening");
  const g = ev.find(e => e.kind === "meteorPeak");
  assert.ok(g && new Date(g.at).toISOString().startsWith("2026-12-14") && Number.isInteger(g.detail.moonIllum));
  assert.ok(ev.every((e, i) => i === 0 || ev[i - 1].at <= e.at), "sorted");
  assert.equal(new Set(ev.map(e => e.id)).size, ev.length, "ids are unique");
  for (const e of ev) assert.ok(e.vi && e.en, e.id);
});

test("a 400-day span is computed quickly", () => {
  const t0 = performance.now();
  E.upcoming(A, HCMC, Y2026, 400, SHOWERS);
  assert.ok(performance.now() - t0 < 1500);
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `node --test tests/sky-events.test.mjs`
Expected: FAIL, because `Cannot find module '../app/astronomy/sky-events.js'`.

- [ ] **Step 3: Implement `app/astronomy/sky-events.js`** to the Interfaces table and copy above. Use a UMD footer as in Task 1 (`window.SkyEvents`).

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `node --test tests/sky-events.test.mjs`
Expected: PASS, 4/4.

- [ ] **Step 5: Commit**

```bash
git add app/astronomy/sky-events.js tests/sky-events.test.mjs
git commit -m "SKY-039: SkyEvents — eclipses, moons, oppositions, elongations, meteor peaks"
```

### Task 3: "🌙 Đêm nay" chip and drawer

**Files:**
- Modify: `index.html` (chip, drawer markup, script tags, wiring, i18n, a `__skyDebug` hook)
- Modify: `sw.js` (see Global Constraints)
- Test: `tests/e2e/app.e2e.mjs` (one new test)

**Interfaces:**
- Consumes: `SkyTonight.tonight`, `SkyEvents.upcoming` (Tasks 1–2), `METEOR_SHOWERS`, `state.profile`, `state.lang`, `showToast(msg)`.
- Produces: `window.__skyDebug.openTonight()` (opens the drawer; only when `?debug=1`, next to the existing `__skyDebug` keys).

**Markup and behaviour:**
- **Scripts:** add `<script src="./app/astronomy/tonight.js"></script>` and `<script src="./app/astronomy/sky-events.js"></script>` right after the `tno.js` script tag.
- **Chip:** `<button id="btn-chip-tonight">` is the **first** child of `#sky-quick-bar`. Copy the classes of `#btn-chip-missions` and use the text "🌙 Đêm nay" / "🌙 Tonight".
- **Drawer:** `<div id="tonight-drawer" class="hidden ...">`, a sibling of `#meteor-radar-drawer` with the same container classes. Children:
  - `#tonight-title`: "🌙 Đêm nay" / "🌙 Tonight".
  - `#tonight-sub`: `locName · weekday dd/mm`.
  - `#btn-close-tonight` (✕).
  - `#tonight-sky`: three rows.
    - Darkness: "Trời tối hẳn hh:mm → hh:mm" / "Fully dark hh:mm → hh:mm", from `darkStart`/`darkEnd`. If either is `null`, use "Không tối hẳn đêm nay" / "No full darkness tonight". For polar "night" use "Đêm vùng cực: Mặt Trời không mọc" / "Polar night: the Sun does not rise"; for polar "day" use "Mặt Trời không lặn hôm nay" / "The Sun does not set today".
    - Moon: phase name, illumination %, "mọc/lặn hh:mm" / "rises/sets hh:mm". Phase names, in `PHASE_KEYS` order:
      - vi: "Trăng mới", "Trăng lưỡi liềm đầu tháng", "Bán nguyệt đầu tháng", "Trăng khuyết đầu tháng", "Trăng tròn", "Trăng khuyết cuối tháng", "Bán nguyệt cuối tháng", "Trăng lưỡi liềm cuối tháng"
      - en: "New Moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full Moon", "Waning gibbous", "Last quarter", "Waning crescent"
    - Planets: one line per planet, "Sao Thổ  17:56–00:06 · cao 80° hướng SW · độ sáng 0,7". Planet names in vi: Thủy, Kim, Hỏa, Mộc, Thổ. If there are none: "Không có hành tinh sáng nào trên trời đêm nay" / "No bright planets up tonight".
  - `#tonight-events`: heading "Sắp tới (90 ngày)" / "Coming up (90 days)", then at most 12 rows from `SkyEvents.upcoming(A, obs, Date.now(), 90, METEOR_SHOWERS)`.
    - Each row shows the local date `dd/mm`, the title, and a tag:
      - "Thấy được ở chỗ bạn" / "Visible from your place" when `localVisible === true`;
      - "Không thấy ở chỗ bạn" / "Not visible here" when `false`;
      - nothing when `null`.
    - Meteor rows add "Trăng sáng N%" / "Moon N% lit".
    - Each row has `<button data-ev-go="<at ms>">Xem / View</button>`. Clicking it:
      - sets the sim time exactly like the existing debug `setSimTime` (`state.customBaseMs = ms; state.timeOffsetMin = 0; syncCustomDateTimeInput();`);
      - closes the drawer;
      - shows the toast "Đã chuyển bầu trời tới dd/mm hh:mm" / "Sky set to dd/mm hh:mm".
- **Computation:** runs when the drawer opens, inside `requestAnimationFrame`, wrapped in `try/catch`. On error, show "Chưa tính được, thử lại sau" / "Could not compute, try again later" in the drawer; never throw to the console. Cache by `locName|lat|lon|local date` while the app is open.
- **Escaping:** event titles and place names go in with `textContent` or `escapeHtml`. Never use `innerHTML` with unescaped values.
- **Time formatting:** one helper, `fmtLocal(ms, withDate)`, built on `Intl.DateTimeFormat(state.lang === "en" ? "en-GB" : "vi-VN", { timeZone: state.profile.tz || undefined, hour: "2-digit", minute: "2-digit", hour12: false, ...(withDate ? { day: "2-digit", month: "2-digit" } : {}) })`.

- [ ] **Step 1: Write the failing E2E test** (same style as the "landmark card" test)

```js
test("Đêm nay: tonight's sky and the coming events, and View moves the sky there", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    assert.equal(await visible(page, "#btn-chip-tonight"), true, "the chip is in the quick bar");
    await page.click("#btn-chip-tonight");
    await page.waitForTimeout(1500);
    assert.equal(await visible(page, "#tonight-drawer"), true);
    assert.match(await page.textContent("#tonight-sky"), /Trăng|Moon/);
    const rows = await page.$$("[data-ev-go]");
    assert.ok(rows.length >= 3 && rows.length <= 12, "between 3 and 12 events in 90 days");
    const at = Number(await rows[0].getAttribute("data-ev-go"));
    await rows[0].click();
    await page.waitForTimeout(500);
    assert.equal(await visible(page, "#tonight-drawer"), false, "the drawer closes");
    assert.equal(await page.evaluate(() => window.__skyDebug.simTimeMs()), at, "the sky moved to the event");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});
```

If `__skyDebug.simTimeMs` does not exist, add it next to `setSimTime` as `simTimeMs: () => getSimDate().getTime()`.

- [ ] **Step 2: Run it and confirm it fails**

Run: `node --test --test-name-pattern="Đêm nay" tests/e2e/app.e2e.mjs`
Expected: FAIL at "the chip is in the quick bar".

- [ ] **Step 3: Implement the markup, wiring and i18n in `index.html`, and the `sw.js` changes**, as specified above.

- [ ] **Step 4: Run the whole gate** (Global Constraints). Expected: every unit test passes (the previous count + 7), E2E 10/10, both builds OK. Then take a 390 × 844 screenshot of the open drawer and look at it: no overlap with the quick bar, rows readable, Vietnamese diacritics intact.

- [ ] **Step 5: Docs and commit**

Add the `SKY-039` row to `docs/PROGRESS.md` and a row to the log in `docs/HANDOFF.md`, and update the gate counts there.

```bash
git add index.html sw.js tests/e2e/app.e2e.mjs docs/PROGRESS.md docs/HANDOFF.md
git commit -m "SKY-039: 🌙 Đêm nay drawer with tonight's sky and coming events"
git push -u origin feat/sky039-tonight
```

Open a PR to `main` titled `SKY-039: Đêm nay + sky events`. Paste the gate output into the body. **Do not merge**: Claude Opus High reviews and merges.

## Out of scope (later tickets)

- SKY-040: push notifications for events (Pro); needs the Android rebuild.
- ISS passes in the drawer. `SkySpacecraft.nextPass` exists but needs a live TLE fetch, which this ticket avoids.
- Spoken-guide sentences for the drawer (Claude records the Piper clips afterwards).
