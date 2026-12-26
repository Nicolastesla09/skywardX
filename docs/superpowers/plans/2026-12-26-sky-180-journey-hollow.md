# SKY-180: Journey, chapter 2: green Antarctica and the hollow Earth

Owner's ask: weaving and real challenge; gorges and falls built after the most dangerous ones in the world; a way
down through the ground with the hollow Earth idea, majestic, dodging rock spikes; damage and cracks that look real;
Antarctica in the age when it was green, as a dense rainforest; the mystery map (read here as the Piri Reis map, 1513).
Tools: Blender (python, `tools/models/journey/`) and three.js r149. No engine that cannot export to the web.

## What is true and what is a story (badges and end card must say it)

- Green Antarctica (badge `re`): a sediment core from the West Antarctic shelf holds roots, pollen and spores of a
  temperate lowland rainforest, 92 to 83 million years old, at about 82 degrees south; about 12 °C on average over the
  year; no large ice sheet. Klages et al. 2020, Nature 580, 81-86. Night lasted for months in winter; we fly in summer, Sun low.
- Piri Reis map, 1513 (badge `made`): some read an ice-free Antarctica in it. Historians of maps do not: most likely
  the coast of South America, bent to fit the sheet. Nobody could have mapped a forest 90 million years old.
- Hollow Earth (new badge `myth`: "Giả thuyết đã bị bác" / "Disproved idea"): Halley 1692, shells inside the Earth;
  Symmes 1818, openings at the poles. Disproved: the Schiehallion experiment (1774) and later weighings give the Earth
  a mean density near 5.5 g/cm³, twice that of surface rock, and earthquake waves show a solid mantle and a metal core.
- The gorge is made up at this place, but its walls are measured: heights along Tiger Leaping Gorge and the Yarlung
  Tsangpo bend (Terrain Tiles). Tiger Leaping narrows to about 25 m; the Tsangpo gorge is about 6,000 m deep at most;
  Devil's Throat at Iguazú drops about 80 m.
- No names, shapes or sounds from films. The creatures below ground are our own.

## The ride (about 240 s; seconds are story time)

| t | id | What |
|---|---|---|
| 0-38 | forest | Dawn-low Sun, mist in the valleys, giant conifers, tree ferns, moss, southern beech, a braided river, small falls everywhere, a snow-free volcano far off. The ship weaves BETWEEN trunks. Card at 24: the map, drawn as an old sheet (own drawing, no scan) that fades over the coast line. |
| 38-92 | gorge | The land opens: measured walls of the Tsangpo bend, then Tiger Leaping: the river squeezed white between walls 25-40 m apart, the boulder in midstream, hanging spray, leaning slabs, fallen logs, rock falls that start ahead of the ship. |
| 92-108 | falls | A horseshoe of falls after Devil's Throat; the ship dives with the water, through the curtain, into the hole. |
| 108-150 | shaft | Down through the ground: a twisting tunnel, blades and spikes from floor AND ceiling, closing gaps, a lava fall, a chamber of giant crystals. The dark, with the ship's lamps. |
| 150-215 | hollow | The tunnel ends in the roof of a world: land curves UP on both sides and closes overhead, a small inner sun in the middle with clouds round it, jungle, falls kilometres high, floating dust, shining plants, herds of giants as big as hills, winged ones in the distance. Slow, wide, majestic for 20 s; then spikes and a storm of rock on the way out. |
| 215-240 | out | Up through the polar opening into light and ice of today; the end card. |

## Two ways to fly

Start card: **Ngắm cảnh / Scenic** (as chapter 1: let go and it flies itself, never dies) and **Thử thách / Challenge**.
Challenge, in both chapters: no autopilot in the danger scenes, knocks cost more, hull 0 breaks the ship: slow fall,
fade, back to the last checkpoint (one per scene, hull 60). Near misses give points, contacts cost; best score per
chapter in localStorage (a game score only, never touches licences). Every danger stretch must be passable: a test flies a simple
look-ahead pilot through both chapters in Challenge without breaking the ship, and a second test shows that hands off
in Challenge does break it.

## Damage that looks real (both chapters)

`assets/journey/damage.js` (window.JourneyDamage). Hull state lives in the flight state: `o.cracks` = up to 10
`{ part: "left"|"right"|"nose"|"belly"|"tail", p: [x,y,z], n: [x,y,z], seed, size, t }`, pushed by a knock (pure code, tested).
- Hull: crack net per hit in the hull shader, object space round `p`: star of main cracks, branches, a few rings; dark
  gap with depth (parallax or bent normal), bright bare metal at the rims, scorched halo, hot orange rim that cools over
  6 s, scratches along the direction of the scrape. Grows with the next hit. From one pre-made fracture texture (canvas,
  seeded) rotated and scaled per hit, not a loop per pixel over segments.
- Cabin glass: cracks start at the hit side and creep; thin bright lines with refraction of the picture behind, milky
  shards near the centre; never cover the middle third of the view until hull < 30.
- Signals: text line naming the side ("Nứt vỏ bên trái"), a lamp pulse (at most 2 a second, dim under reduced motion),
  a short alarm, sparks at the hit, thin smoke from hull < 60, fire flicker at one engine < 30, small sideways pull,
  dials flicker, metal groan. Ship schematic in the hull gauge with the hurt side lit.
- Slow self repair to at most +15 a scene in Scenic only.

## Code shape

- `assets/journey/flight.js` (pure): physics taken out of route.js: `create`, `step`, knocks, cracks, checkpoints, score.
  Takes the chapter object. Obstacles become one list: `{ s, u, y, r, ... }` spheres/capsules plus `floor(x,s)` and `roof(x,s)`.
- `route.js` stays chapter 1; `route-hollow.js` is chapter 2; same interface; all numbers used by drawing and collision are
  the same functions. Chapter 1 must keep its tests, timing and look.
- `journey.html?ch=hollow` picks the chapter; the page loads only that chapter's scenery scripts. No param: a chapter list
  on the start card (two cards), last one flown first.
- Scenery for chapter 2 in `hollow-world.js` (land, water, forest, tunnel, crystals) and `hollow-deep.js` (inner world).
  Tunnel = floor and roof as two height functions, meshed as one tube; the inner world bends the land up in the vertex shader.
- Measured walls: `tools/build-journey-gorge.py` samples Terrain Tiles across the two rivers into
  `assets/journey/gorge.bin` (small, < 200 KB) with a node-readable layout; credits in `assets/planets/CREDITS.md` and the credits line.
- Budget as before: < 250 draw calls, < 700k triangles at mid quality, first load < 4 MB, no new library, CSP unchanged
  (no blob:, wasm or eval), 44 px targets, vi and en, reduced motion, portrait and landscape.

## Models (Blender, `.skm`, vertex colours, same rules as chapter 1)

tree_fern, giant conifer (podocarp type), southern beech with moss, log bridge, moss boulder, ground fern bed; rock spike
(3), blade slab (2), hanging fang (2), crystal cluster (2); glow plant (2), giant cap plant; hill-sized walker (own design,
rigged as the animals are), winged glider (own design). Full and low where it is seen far away. Total < 1.6 MB.

## Order

1. Models + measured gorge (models agent). 2. flight.js, damage.js, Challenge in chapter 1, then push. 3. Chapter 2 scenes. 4. Polish round on screenshots, gate, push.
