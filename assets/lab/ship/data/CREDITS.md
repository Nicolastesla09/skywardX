
## Making it (station "make", package E)

### Files
| File | What it is | Kind | Script |
|---|---|---|---|
| make_models.bin, make_models.json | Machines, tools, hall, people, baked ambient occlusion | modelled by eye (no maker's drawing); occlusion ray-cast | tools/ship/make_models.py |
| ../make-phys.js | Formulas and the ways table | formulas computed live; table representative | tests/ship-make.test.mjs |
| ../make-*.js | Parts being made, tool paths, heat tint, frost, chips, sparks | tool paths and kinematics computed; looks drawn by eye | none baked |

### What is computed, and its second check (tests/ship-make.test.mjs)
- Melt pool: Rosenthal's moving point source (D. Rosenthal, 1946). Checked against the exact line behind the source, T - T0 = Q / (2 pi k x), and against Rykalin's fast-source width (within 3 % at 4 m/s for nickel alloy, titanium, steel; not close for copper or aluminium at usual speeds). NOT checked against a measured melt pool.
- Lack of fusion: (hatch/width)^2 + (layer/depth)^2 <= 1 (Tang et al. criterion). Keyhole: normalised enthalpy above 30, a representative threshold.
- Spring-back: Ri/Rf = 4k^3 - 3k + 1, k = Ri Y / (E t) (Kalpakjian and Schmid). Checked by integrating an elastic, perfectly plastic section and unloading it (agrees to 0.01 %).
- Isogrid: mass-equivalent thickness t + 3 b d / h, from the rib length of three families of lines.
- Milling: feed = rpm x teeth x feed per tooth; power from 0.8 J/mm3 (representative); time has a quarter added for finishing and moves.
- Cold stretching: hoop stress p R / t; the stress-strain curve at 77 K (yield 450 MPa rising as a power law towards 1500 MPa) is representative, not a measured heat of any steel.

### Representative values (no source opened)
Alloy properties and absorptivity; joint strength shares (laser .85, TIG .8, spot .6, stir .75, fusion-welded Al-Li .55); every time, buy-to-fly, smallest wall and cost class in "Choose the way" (teaching estimates, not quotes); tape thickness .135 mm and density 1570 kg/m3; cutting power; speed of sound in steel 5900 m/s; tank wall 4 mm, radius 4.5 m.

### Drawn differently from life (said here so nobody measures the picture)
- Printed chamber: walls and channels enlarged for legibility; layers shown far thicker and fewer than 30 um; powder cut away.
- Test tank: swelling drawn 3 times (switchable to true size); the A-scan screen is an illustration.
- Heat-tint band widths and colours, frost, sparks, smoke and chip shapes are drawn by eye.

### Sources seen only as search result excerpts (no page could be opened in full)
ntrs.nasa.gov, en.wikipedia.org and pmc.ncbi.nlm.nih.gov were not reachable from the build session.
- Deposition rates (wire-arc a few kg/h, powder bed 0.05-0.5 kg/h): Cranfield repository thesis (dspace.lib.cranfield.ac.uk), mx3d.com.
- Lack-of-fusion criterion: quoted in link.springer.com article s00170-023-11163-0.
- Friction stir welding of 2195 Al-Li, studies at 400-1000 rpm and 100-600 mm/min.
- Pressure strengthening / cryoforming of austenitic steel: EN 13458-2 annex C (strain limit not confirmed), NASA "Cryoformed 301 stainless steel for pressure vessels", NTRS 19700012771.
- Story sources are the named books and papers; their texts were not reopened for this work.

## Ship model, hall, stations Structure and Materials (package C)

Of the Starship kind, from public figures. No maker's drawing, photograph, texture or scanned model was used, and no logo or company name is on the ship.

### Files
| File | What it is | Kind | Script |
|---|---|---|---|
| model.bin, model_lo.bin | The ship in parts, with inner structure and six engines; occlusion per vertex. model_lo.bin is for weak phones | shape built from ShipCore.GEO; inner parts and engines modelled by eye; occlusion ray-cast | tools/ship/model_lib.py, model_ship.py (SHIP_LOD=0.3 writes model_lo.bin) |
| hall.bin | Stand, scaffolds, people, pickup, work lamps, drums, cables, crane hook | modelled by eye | tools/ship/model_hall.py geo |
| hall_pano.webp | The far hall and the dusk outside, used as backdrop and as the reflections | path-traced in Cycles; design by eye | tools/ship/model_hall.py pano |
| hall_floor.webp | The floor around the ship with the light and shadows on it | path-traced in Cycles; design by eye | tools/ship/model_hall.py floor |
| material.bin | The ten samples, testing machine, torch, nitrogen vessel, stands | modelled by eye | tools/ship/model_samples.py |

Drawn in the shader, by eye: waviness of the rolled steel, heat tint beside the ring welds (every 1.83 m), hex tiles 0.225 m across with their differences, frost, the cut, the liquids, flame, vapour.

### Computed, and the second check (tests/ship-model.test.mjs)
- Dome area: formula for a flattened half-spheroid, 95.07 m2; summed numerically over 20,000 rings, 95.07 m2.
- Tiles: the shielded surface of model.bin is 732 m2, which is about 16,700 hexagons of 0.225 m. A public figure seen in a search result is about 18,000 (7 % more).
- Tank floor pressure: gas pressure + density x g x depth. Load path: ShipCore.runningN with 150 t above (assumed).
- Thinnest wall: the largest of ultimate across a weld (factor 1.4), yield (factor 1.1), buckling with ShipCore.bucklingN against 1.4 x ShipCore.runningN, and 1 mm. A comparison at equal rules, not a tank design; carbon's first-ply crack is taken without the weld share. Not checked against a built tank.
- Torch: a 4 mm plate, one heat balance (flame 2200 K, h = 120 W/m2K, radiation from both faces). Nitrogen: h = 160 above 45 K of superheat, 2600 below (film, then nucleate boiling). Teaching models; neither was compared with a measurement.

### Representative values (from memory of handbooks, no source opened)
Strength against temperature, elongation, specific heat and melting points in material.js (DATA). For stainless steel they follow the shape of the EN 1993-1-2 reduction factors, which were not opened. The shape of each pull curve between yield and break is drawn, not measured. Akasha is fiction and so are all its numbers. MATERIALS in core.js was not changed.
Engine sizes: sea-level bell 1.3 m across at the mouth (search result excerpts); vacuum bell 2.3 m (not verified). Frames, stringers, pipes, header tanks, thrust structure, payload rack and door: plausible layout, not taken from any drawing.

### Sources
Seen only as search result excerpts: tile count (about 18,000); sea-level engine exit about 1.3 m (FAA assessment appendix, Wikipedia); Ti-6Al-4V keeping about 65 % of its yield at 350 C (an MDPI 2022 study).
Could not be opened from the build session: www.cedinox.es, wrap.warwick.ac.uk, ntrs.nasa.gov, www.timet.com.
The books named in the two stories (story/anatomy.js, story/material.js) were not reopened for this work.
