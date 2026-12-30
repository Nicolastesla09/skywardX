# SKY-230 Voyage, step 1: the road. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Starflight cockpit flies from Earth to every place of the cosmos map, at 1 g on the real clock, compressed, or by jump, and the journey survives closing the page.

**Architecture:** Pure modules hold the law of motion, the places and the saved journey and are tested in Node. `Flight` keeps the ship as anchor place plus local offset, so it is exact near any place. Rendering and interface only read from `Flight`.

**Tech stack:** ES modules without a bundler, bundled three.js r149, bundled Astronomy Engine, `node:test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-voyage-lab-design.md`

## Global constraints
- Lengths in light-years, scene axes as today: +X galactic centre, +Y galactic north, -Z towards l = 90. Times in seconds, wall clock in ms.
- Vietnamese and English for every word shown. No network calls, no new dependency, no build step.
- Facts carry a source in a comment or in a CREDITS file. Fiction (engine, jump, ships) is named as fiction on screen.
- `starflight.html` keeps working with `?full=1`, `?target=`, `?lang=`, and with keyboard, touch, tilt and reduced motion.
- Phone first: 384x677, 773x337, then 1366x768. Touch targets at least 44 px. Tiers as in `FilmKit`.
- New assets at most 8 MB; reuse `assets/films/data`, `assets/planets`, `assets/stars` where possible.
- Never grant entitlements. Existing tests stay green; change an assertion only where this plan changes the fact it states, and say so in the report.

## Review focus
- Clock set backwards or a year ahead while the page was closed: the ship never goes back, never passes its goal, and arrives once.
- An accidental touch or gust of tilt during a real voyage must not end it.
- `?target=Mars` opened while a saved journey exists: the chart opens on Mars; a running voyage is not thrown away.
- Damaged, foreign or older save: start at Earth, keep the damaged text under another key, no exception.
- Two tabs on one browser: the older tab must not overwrite the newer journey.

---

### Task 1: Law, places, flight, journal (no drawing)

**Files:** create `assets/starflight/voyage.mjs`, `assets/starflight/places.mjs`, `assets/starflight/journey.mjs`, `tests/voyage.test.mjs`; modify `assets/starflight/navigation.mjs`, `assets/starflight/mission.mjs`, `assets/starflight/survey.mjs` (descriptions for the new kinds).

**Produces:**
- `voyage.mjs`: `G = 9.80665`, `REAL_MAX_LY = 4e6`, `plan(ly) -> {distance, ship, earth, beta, gamma}` (seconds; beta and gamma at the midpoint), `at(plan, shipSeconds) -> {x, left, beta, gamma, ship, earth, phase}` with phase `"rise" | "fall" | "done"`, `along(plan, x) -> same shape` (inverse, used by the compressed trip), `optics(beta, cosTheta) -> {cos, doppler}` (direction and frequency ratio seen from the ship).
  Law: constant proper acceleration to the midpoint, then the mirror image. Use `asinh`/`sinh(a/2)^2` and `log1p` forms so that 1 km and 2.5 million ly both keep nine digits; near the end compute from `left`.
- `places.mjs`: `places({stars, clouds, map, galaxies, astronomy, date}) -> Place[]`, `settle(list, date)` moves the Solar System bodies to `date`. `Place = {id, type, level, name:{vi,en}, pos:Vector3, unit, ...}`; type one of `earth sun planet star gas hole galaxy cluster edge`; `unit` is the body radius in ly (galaxies: half-light radius times 2.5 or the best the catalogue has; clusters: 3 Mly). Keep ids and fields that Starflight uses now (`earth`, `Moon`, `Mars`, `M42`, star names, `spectrum`, `cloud`, `map`, `rings`). Sun at the origin. Moon, 8 planets, Pluto from Astronomy Engine, geometric positions, J2000 equator to the scene axes, true distances (today the Moon stands 40 times too far away). Galaxies, clusters, Sgr A* and the horizon come from `SkyCosmicMap.levelItems` (call `setGalaxyData` first), leaving out regions, rings, arms and duplicates of stars; keep the brightest so that the list stays between 120 and 220 places.
- `navigation.mjs`: `Flight` gains `anchor: Place`, `local: Vector3` (ship minus anchor), `to(body, out) -> out` (body minus ship, exact near the anchor), `sail(target, {mode:"cruise"|"real", seconds, now, fix}) -> course`, `motion() -> null | {mode, beta, gamma, dir, phase, x, left, distance, ship, earth, factor}` (`factor`: how many times faster than the ship's clock the trip runs), `step(dt, axes, now)`, `resume(now)`. `position` stays a `Vector3` in ly for readers. `catalogue()` and `fly()` keep their present behaviour for present callers.
  Real course: position from `at(plan, (now - began)/1000)`, clamped so it never decreases; end point where the target will be on arrival (`fix(id, ms) -> Vector3`, two passes are enough). Steering axes do not end a real course; only `brake` does. After the midpoint the ship turns tail first within 60 s of its clock. Beyond `REAL_MAX_LY`, `sail` with mode `real` throws `RangeError`.
  Cruise: the present easing over `seconds`; clocks from `along(plan, x)`. Trips of 600 s or more run on the wall clock like the real one.
- `mission.mjs`: Pelagos has no range limit; the other two keep theirs, for jump and cruise only.
- `journey.mjs`: `KEY = "skyward_voyage_v1"`, `open(storage, list, now) -> Journey`, with `journey.save(ship, now)`, `journey.restore(ship, now) -> "new"|"moored"|"under way"|"arrived"`, `journey.note(text, now)`, `journey.log`, `journey.clocks {ship, earth}`, `journey.watch(ship, now) -> Event[]` (events passed since the last call, also those passed while the page was closed, each once). `marks(course) -> [{id, x | ship, vi, en}]`.
  Save: `{v:1, id, rev, updated, craft, anchor, local, q, target, course, visited, log, clocks}`, plain JSON under 64 KB; log at most 400 entries, notes at most 500 characters. Do not write when storage holds a higher `rev` of the same journey; report it as `journey.stale`.
  Events are true and computed from the course: orbits of the Moon and planets, heliopause (Voyager 1, about 121.6 AU), one light-day, one light-year, half the speed of light, midpoint, the Sun at magnitude 1 and at 6 (absolute magnitude 4.83), leaving the disc, half way to Andromeda, the cosmic background shifted into visible light ahead (Doppler ratio times 2.725 K above 798 K), first day, week, month and year aboard.

- [ ] **Step 1:** write `tests/voyage.test.mjs`. Assertions to include:
  - `plan` ship time: 384,400 km = 3.5 h (±0.05), 0.52 AU = 2.06 d (±0.05), 4.246 ly = 3.5 y (±0.05) with 5.9 Earth years, 26,670 ly = 19.8 y (±0.1), 2.5e6 ly = 28.6 y (±0.1).
  - `at` and `along` are inverse to 1e-9 relative over 1e-10…4e6 ly; `x + left = distance`; beta < 1 always; no NaN at 0 and at the end.
  - `optics(.5, 0)`: cos = .5, doppler = 1/(gamma(1 - .5*.5)) = 1.1547.
  - Moon between 356,000 and 407,000 km from Earth and Earth between .983 and 1.017 AU from the Sun on 2027-01-15, 2030-06-01.
  - 1 m step beside M31 changes `local` by 1 m within 1 mm; beside Proxima too.
  - Every `Place` finite, unique id, both names, a description in both languages.
  - each line of Review focus that concerns logic, plus: closing and opening in the middle gives the same position as staying open; an event fires exactly once.
- [ ] **Step 2:** `node --test tests/voyage.test.mjs` fails because the modules are missing.
- [ ] **Step 3:** implement; `node --test tests/voyage.test.mjs tests/starflight.test.mjs` passes.
- [ ] **Step 4:** commit `SKY-230: the law of the voyage, true places, a journey that is saved`.

### Task 2: What is seen through the glass

**Files:** modify `assets/starflight/universe.mjs`; create `assets/starflight/heavens.mjs` (stars, Milky Way, galaxies), `assets/starflight/worlds.mjs` (Sun, planets, Moon, Sgr A*), `assets/starflight/data/*` and `tools/voyage/*` if data must be baked, credits in `assets/starflight/CREDITS.md`, `tests/voyage-sky.test.mjs` for pure parts.

**Consumes:** `ship.list, ship.closest(), ship.to(), ship.position, ship.motion()`, `optics`. **Produces:** `universe(canvas, ship, low, warn) -> {film, draw(time, wide, look), resize, earth, view}`; `view = "true" | "plain"` switches relativity in the picture; `ready(place)` promise for tests.

- [ ] Stars with real positions and colours (from the bundled HYG index, baked to a compact binary: brightest and nearest first, at most 1.5 MB) so that constellations deform along the way; brightness from absolute magnitude and present distance.
- [ ] Milky Way: photographic panorama near the Sun, cross-fading to the volume model of `galaxy-volume.js` seen from the ship's true place, from inside the disc to far outside. Say "model" where it is one.
- [ ] Galaxies from `galaxies.js` at true places with size, colour and inclination; named ones with a picture or a volume when near. Clusters are their galaxies, not a ball. At the horizon the cosmic background.
- [ ] Sun with corona and granulation, Earth, Moon and planets from the 4k/2k textures at true size and lit from the Sun's true direction; rings; Sgr A* with the lensing shader the app has.
- [ ] Relativity in the vertex shaders of all sky layers: aberration and Doppler (colour temperature times ratio, brightness), the cosmic background ahead when it is shifted into visible light.
- [ ] No jump of brightness, position or colour between ranges: a scripted Earth to Proxima, to Sgr A*, to M31, to Virgo flight sampled at 60 points has no step above 4 percent of mean picture brightness outside the planned dimming of true view. Pictures at three sizes, judged and improved.
- [ ] Commit `SKY-230: the sky changes with the place and the speed of the ship`.

### Task 3: The traveller's interface

**Files:** modify `assets/starflight/main.mjs`, `map.mjs`, `controls.mjs`, `cabin.mjs`, `astra.mjs`, `bridge.css`, `starflight.html`, `assets/lab/lab.js` (card only); create `assets/starflight/logbook.mjs`; tests in `tests/e2e/app.e2e.mjs` named `SKY-230: …`.

- [ ] Chart with the seven levels of the cosmos map as steps (Earth … observable universe), logarithmic ruler, search over all places, course line; keep `#stars`, `#clouds`, `#fly`, `#jump`, `#track`, `#vessel`, `[data-id]`.
- [ ] Travel choice: Real voyage first and selected by default, with ship time, Earth time, arrival date and top speed; Cruise with 1 min, 10 min, 1 h, 8 h; Jump. Beyond 4 million ly real is off and says why.
- [ ] Under way: two clocks, distance left, speed as a fraction of light, arrival; button true/plain view, look ahead/back; brake asks before leaving a real voyage.
- [ ] Coming back: a short card "while you were away" with distance covered and events passed.
- [ ] Log: departures, arrivals, events, own notes, pictures (small, in IndexedDB; the save keeps only their id); export to a file and import.
- [ ] Lab card "Du hành / Voyage" to `starflight.html?from=lab`; back returns to where the visitor came from.
- [ ] Browser tests: real voyage goes on across a reload with the clock moved by 2 h; arrival while away; touch does not end it; `?target=` with a saved journey; cruise to M31; log note survives a reload; three sizes without overlap.
- [ ] Commit `SKY-230: cockpit, chart and log for the long journey`.

### Task 4: Whole
- [ ] Builds (`dist`, core and full profile, mobile), `sw.js`, privacy text (journey stored on this device), PROGRESS, HANDOFF, pictures, full test suites against the known failures, 30 minutes of simulated running with flat memory, merge into `main`.
