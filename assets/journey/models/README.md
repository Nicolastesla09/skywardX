# Journey models (SKY-179)

Original shapes made by script (no downloads, no third-party art). Rebuild with Blender as a Python module:

    python tools/models/journey/build.py [name ...]

Each `<name>.skm` is a gzipped GLB (gzip mtime 0, so the bytes are stable): one node (translation and uniform scale
only), one mesh, one triangle primitive. `_low` files are the far versions (animals and trees).

| attribute | type | holds |
|---|---|---|
| POSITION | int16 normalised, stride 8 | needs the node's `scale` and `translation` |
| NORMAL | int8 normalised, stride 4 | |
| COLOR_0 | ubyte normalised vec4, **linear** | skin pattern, shade and baked ambient occlusion |
| TEXCOORD_0 | float32 vec2 | u = part id (ship: material id), v = weight 0..1 |
| indices | uint16 | |

`SkyCraftFiles.parse` applies the node transform but does not read COLOR_0.

Units are metres, y up, nose to -z, +x is the model's right. Animals and plants: origin on the ground between the
feet. `quetzalcoatlus` and `ship`: centre of the body. `rock1..3`: centre of a rock about 1 m in radius.

## Parts (animals)

| id | part | v |
|---|---|---|
| 0 | body (also the T. rex's arms and the quetzalcoatlus's legs, which hold the wing membrane) | 0 |
| 1 | front left leg | 0 at the belly, 1 at the ground |
| 2 | front right leg | same |
| 3 | hind left leg | same |
| 4 | hind right leg | same |
| 5 | neck and head | 0 at the neck's base, rising to 1; the whole head is 1 |
| 6 | tail | 0 at the base, 1 at the tip |
| 7 | left wing | 0 at the body, 1 at the tip |
| 8 | right wing | same |
| 9 | lower jaw | 0 at the hinge, 1 from about half a metre forward |

Pivots, sizes and triangle counts per model are in `rig.json`.

How the shader should use them:

- A part turns about its pivot by `angle * v`. At v = 0 nothing moves, so there are no cracks.
- **The jaw hangs from the head.** For part 9 first turn about pivot 9 by `jawAngle * v` (negative about +x opens),
  then apply the neck's motion (part 5) about pivot 5 with v = 1.
- Signs, angle about +x: negative drops a jaw, positive lifts a head; for a leg positive swings the foot forward
  (towards -z). Wings turn about +z: positive on part 8 (right) and negative on part 7 (left) lifts the tips.

## Plants and rocks

u = 0. v = sway weight (0 at the root, 1 at the loosest leaves). Leaves are closed solids, so one-sided drawing is
enough. Leaf normals are bent outwards from the crown for soft light; do not recompute them. Rocks are flat shaded
(v = 0). The fern has no `_low`.

## Ship (`ship.skm`)

u = material: **0** hull paint, **20** canopy glass, **21** engine emitter, **22** lamp, **23** bare metal. v = 0.
`rig.json` > `ship.engines` gives the two nozzle mouths (exhaust leaves towards +z) and `nozzleRadius`.
Colours of emitters and lamps are meant to be drawn unlit and bright; they carry no occlusion.

## Chapter 2 (SKY-180)

Rebuild with `python tools/models/journey/build_hollow.py [name ...]`; it only adds or replaces its own `rig.json`
entries. Same file layout as above, plus TEXCOORD_1 on the three trees. Sizes are real; `rig.json` has them. Every
model has a `_low`.

| name | what | origin |
|---|---|---|
| tree_fern, podocarp, beech | the forest (about 12 m, 57 m, 30 m): wood and leaf cards | ground, middle of the trunk |
| logbridge | a fallen trunk, 51 m along **x**, trunk radius about 2 m, moss hanging to 6 m below | middle of the log's axis |
| mossboulder, fernbed | boulder about 10 x 6 x 6 m, undergrowth patch about 10 m across | ground, middle |
| spike1..3, blade1..2 | rock teeth and toothed slabs, 16-29 m | ground, middle (the foot is cut flat) |
| fang1..2 | hanging rock, 18 and 26 m | **the roof**: they reach from y = 0 downwards |
| crystal1..2 | long crossed beams of milky selenite / dark amethyst out of rough rock, about 14 m | ground, middle |
| glow1, glow2, capplant | thin bonnet troop, branching antlers with shining tips, great veiled caps (8, 6, 20 m) | ground |
| walker | hill-sized creature, 139 m long, 90 m high with the grove on its back | ground, between the feet |
| glider | soaring animal, 40 m span, long whip tail | middle of the body |

TEXCOORD_0:

- Plants: u = **0** lit by the scene or **22** self-lit (draw unlit and bright; no occlusion baked), v = sway weight.
- Rocks: u = 0, v = 0. Crystals: the beams are u = 22 (draw near their own colour, not boosted), the rock u = 0.
- `walker`: part ids of the table above (0 body with shell and grove, 1-4 legs, 5 neck, head and feelers, 6 tail; no
  jaw). Move it slowly: a leg swing of 0.2 rad is already a 9 m step.
- `glider`: 0 body and legs, 6 tail, 7 left wing, 8 right wing (v grows towards the tip).

Draw `glow1`, `glow2`, `capplant`, `glider` and the trees double sided (thin sheets); keep the stored normal on the back.

TEXCOORD_1 (trees only, float): a leaf card's own coordinates, u 0..1 across and v 0..1 from stem to tip; wood is
(-1, 0). `rig.json` has `cards.leaflets` = k for each tree. The fragment shader cuts the spray out (alpha test):

```glsl
float spray(vec2 c, float k) {
  if (c.x < -0.5) return 1.0;                                   // wood
  float x = abs(c.x - 0.5) * 2.0;
  float w = pow(max(sin(3.14159 * clamp(c.y * 0.90 + 0.07, 0.0, 1.0)), 0.0), 0.6);
  if (x > w) return 0.0;
  if (x < 0.09 && c.y < 0.9) return 1.0;                        // the twig
  float e = x / max(w, 1e-4);
  float gap = abs(fract((c.y - 0.34 * x) * k) - 0.5) * 2.0;
  float far = smoothstep(0.25, 0.6, fwidth(c.y) * k);           // at a distance the gaps close: crowns keep their mass
  return gap <= mix(0.95 * sqrt(1.0 - e * e) + 0.08, 1.0, far) ? 1.0 : 0.0;
}
// if (spray(vCard, uLeaflets) < 0.5) discard;
```

## Chapter 3 (SKY-182)

Rebuild with `python tools/models/journey/build_worm.py [name ...]`; it only adds or replaces the `worm_*` entries of
`rig.json`. Same file layout. All shapes are original and made by script. Trees: `worm_maple`, `worm_aspen`, `worm_fir`.
Coast: `worm_arch_thick`, `worm_arch_lintel`, `worm_stack_tall`, `worm_stack_squat`, `worm_stack_broken`,
`worm_stack_double`, `worm_boulder`, `worm_drift`. Every model has a `_low`. The ice, the basalt and the rings are built in code.
