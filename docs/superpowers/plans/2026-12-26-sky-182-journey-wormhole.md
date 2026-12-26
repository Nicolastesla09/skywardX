# SKY-182: Journey, chapter 3: through the wormhole

Owner's ask: scenery that is really beautiful; a flight through a wormhole that makes people gasp; a fire world, a coast
with forest at low Sun. References shown by the owner are other people's games: take the ambition (light, scale, camera),
not their ship, places, or composition. No names or designs from films.

## What is true and what is a story

- Saturn's rings (badge `re`): water ice, mostly pieces from a centimetre to about ten metres, in a sheet only about
  10 m thick in most places. The gaps between pieces are drawn wider, so that a ship fits: the end card says so.
- Wormhole (new badge `hyp`: "Giả thuyết" / "Hypothesis"): allowed by Einstein's equations (Einstein and Rosen 1935;
  Morris and Thorne 1988), never observed, and it would need matter with negative energy to stay open. From outside it is
  a BALL that shows another sky, not a hole or a whirlpool. The picture is computed: James, von Tunzelmann, Franklin and
  Thorne 2015 (arXiv 1502.03809), the equations of `assets/lab/physics.js` (SKY-176). No lightning tunnel, no funnel.
- Fire world and sea world (badge `made`): made up. Lava planets are likely real (K2-141 b, 55 Cancri e: day sides hot
  enough to melt rock); nobody has seen their ground.
- Black hole (badge `made` for the place, the picture computed by `assets/lab/bent.js` formulas): shadow, disk bent over
  the top, the side that comes towards us brighter.

## The ride (240 s)

| t | id | What |
|---|---|---|
| 0-50 | rings | Low over Saturn's ring plane, the planet filling a third of the sky, ring shadow on the globe, light through the ice, then INTO the sheet: ice blocks from fist to house, glitter, weaving. A small moon ploughs a wave in the edge. |
| 50-82 | worm | A ball of strange stars ahead, no bigger than a coin, that grows. The sky bends round it. The other side is seen inside: a golden nebula and a black hole. At 66 through the throat: the old sky closes to a ball behind (glance back), the new one opens. Quiet, then a deep chord. No danger here: awe. |
| 82-130 | fire | Down to a molten world on its night side: a canyon of basalt columns, lava falls, a lava river with crust plates that break and turn, ash, real branched lightning in the plume, arches, heat shimmer. The hard part for Challenge. |
| 130-150 | hole | Straight up out of the smoke into black silence: the black hole and its disk, huge. |
| 150-168 | entry | Nose first into the air of the second world: plasma flows round the hull, pink to white, cabin shakes, cloud deck comes up, through it. |
| 168-226 | coast | Low Sun over a sea: surf on dark sand, headlands, sea stacks and arches to thread, a forest in autumn colours up the slope, snow peak, birds, long shadows, haze layers. The most beautiful minute of the app. |
| 226-240 | dusk | Out over the water; the black hole's disk rises over the horizon and mirrors in the sea. End card. |

## The look (this is what is judged)

1. One light per scene, low and warm against cool shade; the ship lit by the same light, with a contact shadow on near ground.
2. Air: height fog and distance haze in at least three layers, coloured by the angle to the light. Never a grey wall.
3. Detail at three scales: silhouette (100 m), form (5 m), grain (5 cm near the camera). No blur or repeated tile within 60 m, no
   flat single-colour areas, no straight edges on natural things, no toy facets.
4. Things in front, middle and far in every picture; something of known size (trees, birds, the ship) for scale.
5. Bright things glow through `post.js`; highlights keep their colour. Sky brightness steps down when the ground is lit.
6. Water: waves with Fresnel, sun glitter path, foam where depth is small, wet sand that mirrors.
7. Camera: slow sideways drift and a wider lens at speed; `chapter.camPitch` for reveals.

## Code

- `assets/journey/route-worm.js` (pure; same shape as `route-hollow.js`: SCENES, corridor, floor, roof, solids, checkpoints, CAPTIONS,
  BADGE, TEXT, chapter), using the ground of
- `assets/journey/worm-ground.js` (pure; `window.WormGround`): `fire(u, s)` and `coast(u, s)` give height in metres for u metres
  beside the middle line and s metres from the start of that scene; `solids(which)` lists arches, stacks, columns in the solids format of route-hollow.
- `assets/journey/worm-space.js`: rings, Saturn, wormhole, black hole, plasma entry. `assets/journey/worm-worlds.js`: fire world, coast, dusk sea.
- `assets/journey/scene-worm.js`: the answers to `journey.js`, like `scene-hollow.js`. `chapters.js`: third card, `other()` goes to the next.
- The wormhole is one full-screen sky pass: per pixel, trace the ray (or read a small lookup table of bending angle against
  impact angle, made on the CPU each frame from `lab/physics.js` maths copied into the pure route file; much cheaper on a phone),
  then read one of two sky textures. Sky one: `assets/nasa_milkyway_*`; sky two: made once into a cube map at load.
- Models: `tools/models/journey/build_worm.py`, `.skm`, credits in `assets/journey/models/README.md`.
- Budget at mid quality: 250 draw calls, 700k triangles, 2.5 MB more to load for the chapter; 200 calls for the fire scene.
- Tests as for chapter 2: always a gap of 2.4 ship widths, look-ahead pilot passes Challenge, hands off breaks, Scenic never knocks,
  the lens table agrees with the lab's ray tracing to 0.5 degrees, no film names, both languages.

## Order

1. Wormhole and coast first, as stills from the real page; judged before anything else is built.
2. Rings, fire, black hole, entry. 3. Route, danger, captions, sound cues. 4. Gate, full browser run, push.
