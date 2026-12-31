# SKY-242 … 251: cockpit, trip, lab scenes, offline, sharing

> For agentic workers: each section is one job in its own worktree. Test first where there is behaviour to test. Steps end with a commit "SKY-xxx: …".

**Goal:** the owner's words: "quality that people of this trade respect". The cockpit is rebuilt, the traveller always sees where the ship is, speed and jump are an experience, three lab scenes are right and beautiful, and the faults of the outside review (offline, damaged files, shared links) are mended.

**Way of working (every job):** look at photographs of the real thing first → a rough version that runs from start to end → most of the time: render, zoom in, compare with the reference, look at neighbouring frames for flicker, use it as a visitor would; mend the worst thing first, look again. What is still poor after a few tries is thrown away and made anew.

## Global constraints
- Vanilla JS, three.js r149 (`window.THREE`), no bundler, no CDN, no new runtime library. Pages serves files ≤ 25 MiB. App size is no reason to hold back.
- Honest labels: measured / computed / model / fiction. Vietnamese first, English second; short plain words, no slogans. No logos, names or livery of real companies. No text or picture copied from books, films or the owner's reference pictures (they give direction only).
- Works at 384x677, 773x337 (phone on its side), 1366x768, 1871x897. Touch targets ≥ 44 px. `prefers-reduced-motion` respected. No strobing.
- Tiers: `K.tier` 0/1/2 (weak phone … PC). Tier 0 must stay usable; nothing visible may break there.
- No entitlement logic is touched. No personal data in files. No test is skipped or loosened to get green.
- `assets/packs.json` is rebuilt with `node tools/build-packs.mjs` when a listed file changes. `sw.js` CACHE_NAME, docs/PROGRESS.md and docs/HANDOFF.md are changed only by the coordinator.

## SKY-242 Offline downloads (reviewer P0 1, 2) — `app/core/packs.js`, `tools/build-packs.mjs`, `app/ui/packs-ui.js`, `sw.js` (not its name), tests
Found true: with a fresh profile `surface-*` and `stars-far` keep all files, yet `starflight.html` does not open offline; the `workshop` and `lab` packs open the page but 8 and 4 pictures are missing. The phone app skips the hash check (`if (hash && !APP)`), so a cut file counts as whole.
1. Every pack's `code` holds all that its page asks for. For `starflight.html`: the page's refs plus the whole graph of static and dynamic `.mjs` imports, workers and the data files the first view needs. The list is computed by the build script, not typed.
2. Guard: one browser test per kind of pack: fresh profile → download → network off → open its page for the first time → the page draws, **no request fails**.
3. Phone: a plain `!APP` removal is wrong: the app's own list is older than the site after a release, so good files would be refused. Instead the app reads the site's `assets/packs.json` (kept in the store as `/__sky/manifest`, falling back to the bundled one) and checks size and hash against that. A kept copy that no longer matches is replaced when online and still **served when offline**.
4. Size is checked everywhere, also where `crypto.subtle` is missing. A damaged file is asked for once more at once; if still wrong the pack says so and Resume fetches only that file. A full pack has "Kiểm tra lại / Check again", which reads every copy, drops the bad ones and fetches them.

## SKY-243 Cockpit — `tools/models/starflight/cockpit.py` (Blender 5.3 as a module), `assets/starflight/cockpit/*`, `assets/starflight/cabin.mjs`
References (S/ref): Cupola (iss055e074781, iss040e006197, 15618296264), Orion simulator (jsc2024e060833, jsc2025e046315), Dragon panel (2015-2848, 2015-2845).
Idea: **an observation deck one flies**: the bolted dark frames and big panes of the Cupola in front, the three display units with real switches of Orion below, a calm warm-white lining behind. One memorable thing: true sunlight that comes through the panes and wanders over the console as the ship turns.
- Space (m, eye at 0, looking to −z): front pane about 1.5 wide × .85 high at z −1.25 with rounded corners, two side panes canted 45–50°, an upper pane. Frames 55–70 mm, two steps, black gasket, socket-head bolts about every 60 mm, double glass with a faint edge. At 16:9 the panes hold ≥ 60 % of the picture and nothing crosses its middle.
- Console: a glareshield (matt cloth, visible seam) over three display units in black bezels with edge keys, a row of guarded toggle switches and rotary knobs, a centre pedestal with a **throttle lever in a gate with notches** and a **guarded jump handle**, two hand controllers, side panels with breakers, handrails (blue, as on the Station), cable runs, small placards with real words of this ship. Everything has bevels, screws, seams, thickness; no bare boxes.
- Materials: physically based; own baked maps: normal, roughness, small wear on edges, dust only where hands do not go.
- Light: Cycles bakes separate lightmaps (sky through the panes; cabin lamps; glow of the screens) that the page mixes by what is outside: planetshine takes the colour and strength of the world in view, lamps dim when dark-adapted, the jump tints them. The Sun is one real-time light from its true direction with a soft shadow map. Glass shows a weak reflection of the lit console. Own HDR target, multisampled, same tone curve as the scene, a little bloom on lamps only.
- Budgets: PC ≤ 400k triangles, ≤ 30 MB; phone ≤ 90k, ≤ 8 MB, no shadow map on tier 0. Loads after the first picture; until then the old simple frame is not shown, the window is clear.
- Screens: crisp at every size (canvas resolution follows the pixels they cover); type ≥ 11 px as seen; content from the trip job.
- Interface (both sides hold to it): `cockpit()` → `{ ready, draw(renderer, aspect, look, thrust, warp, seat, light), display(state), controls({ speed: 0..1, armed: bool, charge: 0..1 }), hit(xNdc, yNdc) → "speed" | "jump" | "map" | "log" | null, hover(name) }`; `light = { sun: Vector3 in ship axes, sunK, planet: { dir, color, k } }`. The old positional `display(...)` used by `launch.mjs` keeps working.

## SKY-244 Where am I — `assets/starflight/trip.mjs` (new), `map.mjs`, `main.mjs`, `bridge.css`, `starflight.html`
The chart keeps the ship in the middle and nothing moves, so nobody sees progress.
1. `trip.mjs`: `tripState(ship, now)` → `{ from, to, x, left, length, share, timeShare, phase, beta, top, turn, marks, clocks, pace, arrive }` (pure, tested) and `drawTrip(ctx, w, h, state, { lang, dense })`: the road from start to goal to scale by distance, the way behind bright, the way ahead thin, the ship on it, the half-way turn, the marks, and under it the speed curve with a dot at the ship.
2. The chart gets a first tab "Chuyến đi / This trip" while a course is on; it opens there, says "Bạn đang ở đây", how far from the start, how far to go, share in per cent, and moves live (≥ 4 times a second). All other tabs draw the road behind and ahead with the start marked. Without a course the ship's label says where it is ("Bạn ở đây, cách Trái Đất 20,7 nghìn km").
3. The same drawing is the middle screen of the cockpit; left screen: speed, clocks aboard and on Earth; right: the goal as a small true globe or star with distance and attitude. The HTML card starts folded on wide windows where the screens show the same.

## SKY-245 Speed and jump — `main.mjs`, `navigation.mjs`, `jump-view.mjs` (new), `explore/sound.js` use
- **Tốc độ**: a button (and the lever). On a voyage it is the pace of time: ×1 ×10 ×100 … up to what still leaves 10 s; the ship's physics is unchanged, both clocks visibly run. It eases in and out over about 1 s, slows by itself before the half-way turn and before arrival (`pace ≤ 1 + left/3 s`), and never runs past an arrival. A wall-clock course is moved by shifting `began`; it is saved and synced when the pace returns to ×1 and every 5 s meanwhile. By hand it is the engine gear.
- **Bước nhảy**: press → guard opens and a small card shows the goal, three near suggestions and "Nơi bất kỳ"; press "Nhảy" → about 2.5 s of charge (can be stopped) → jump → arrival. During a voyage to the same goal it says the rest of the road is skipped and asks nothing more. Range of the ship as today. Labelled fiction.
- Picture: the charge and the last seconds use the page's own relativistic sky (real stars gather ahead, β → .9999); then a passage made from the colours of the sky left and the sky reached; out of it the goal swells from a point to its true size. The cabin answers: lamps, shake ≤ 4 mm, screens, sound, `navigator.vibrate` on phones. Skippable. Reduced motion: a slow dissolve.

## SKY-246 Share what is on screen (reviewer P1) — `app/core/share-link.js`, `index.html` (surgical), later `main.mjs`
`shareObjId()` reads `selectedId`, cards of the universe map use `uniSel`. New keys: `lv` (map level), `cam` (lon, lat, distance, three rounded numbers), `obj` also takes galaxies, small worlds (`sw:`), exoplanet hosts (`XH:`), moons. Opening waits for the catalogue it needs. Never a position of the person. Old links keep working. Low orbit: `starflight.html?low=Moon&turn=…&look=…&t=…` opens on that view of that ground.

## SKY-247 Low orbit on slow machines; the 30 old browser tests
Why `ground.settled` can take > 300 s at 1366x768 on GitHub's machines (work per frame, number of tiles asked, eviction loop?) — find the cause, mend the page, not the timeout. Then each old failure: a fault of the page is mended, an outdated test is brought up to date with a reason in the commit. None is removed.

## SKY-248 True scale at the launch of satellites — `assets/lab/ground.js` (`buildOrbit`), `orbit-pip.js`
A ship of tens of metres is drawn thousands of kilometres long. Two views, both to scale: **beside the ship** (camera tens to hundreds of metres away; at 456 km the horizon lies 21° below level and the Earth fills the lower picture) and **the whole orbit** (Earth and road; the ship is a bright point with its name, never an enlarged model). The way between them is one smooth move of the camera. Same for Moon, Mars, Jupiter and for the climb from Point Nemo.

## SKY-249 Icons of the lab bar — `assets/lab/icons.js` (new), `lab.js`, `lab.css`
One family on a 24 grid, drawn as small pictures and not as signs: two tones (ivory line 1.5, gold accent), the same light from the upper left, optical sizes for 20–28 px, active state filled and glowing a little. One for each scene, the life-cycle films, home, full screen, more. The cockpit's new buttons take their icons from the same file.

## SKY-250 A star torn by a black hole — `assets/lab/tide.js` (new), `bent.js` (`buildHole`), `tools/films/bake-tide.py`
Now: a star of dot size at 10 R_s of a 10-sun hole, black disc over a glow. Sources: Hills 1975; Rees 1988; Evans & Kochanek 1989; Phinney 1989; Guillochon & Ramirez-Ruiz 2013; Hayasaki 2013; Bonnerot 2016 (read on arXiv, name them in the credits).
| hole | r_t / R_s for a Sun | what happens |
|---|---|---|
| 10 suns | 50,750 | torn far out; the star is 23,600 times as wide as the hole's R_s: scale of the star, hole a point with its lensing |
| Sgr A* 4.3e6 | 8.9 | the classic case, **default** |
| M87* 6.5e9 | 0.07 | swallowed whole, nothing torn (limit about 1e8 suns) |
Shown for Sgr A*: a quiet, nearly dark hole bending the Milky Way (no bright disc before the star comes); the star stretches, is squeezed flat at closest approach, about half of the gas is thrown out for good and half falls back; Δε = GM R★/r_t²; first return after 41 d·(M/1e6)^½; precession about 30° a turn makes the stream strike itself; a small hot disc at about 2 r_p forms; flare falls as t^(−5/3) with a small light curve. True times and the time-lapse factor are on screen. Gas looks like gas (density, not dots), is lensed and hidden by the shadow rightly. Planet: r_t computed the same way for each hole. Numbers of the panel come from `physics.js` with tests.

## SKY-251 Wormhole — `assets/lab/worm.js` (new), `bent.js` (remove `buildWorm`)
Source: James, von Tunzelmann, Franklin, Thorne 2015, arXiv:1502.03809 (metric with throat radius ρ, length 2a, lensing width W). Spherical symmetry: per frame a table of angle against angle is integrated on the CPU for the camera's place, the shader only looks it up: exact and quick on phones.
Three views: **Từ xa** (the crystal ball: another sky inside, Einstein rings, true Milky Way outside), **Bay xuyên** (the camera goes through; a long throat gives the corridor of repeated rings of stars, the look of the owner's first picture), **Sơ đồ** (the folded sheet of the owner's other pictures: two layers of space joined by a throat, stars and galaxies lying on the sheet, fine anti-aliased grid, light rays out of the mouth, the ship taking the short way while light goes the long way round). The far sky is a rich star-forming region, labelled as chosen by us. Hypothesis label stays: needs negative energy, none has ever been seen.

## Order
Wave 1: 243, 244+245, 250, 251. Wave 2: 242, 248+249, 246. Wave 3: 247, low-orbit share, first-visit way to the Moon flight. Then a fresh strict critic looks at every frame, and a second full round follows. Later, not in this batch: denser cosmic web from DESI (needs its own data job), one zoom through all scales (the levels already blend).
