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
