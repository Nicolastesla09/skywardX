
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

Drawn in the shader, by eye: waviness of the rolled steel, heat tint beside the ring welds (every 1.83 m), hex tiles 0.225 m across with their differences, frost, the cut, the liquids, flame, vapour. On the torch plate one computed temperature is at the spot; its fall towards the edges, temper colours, charring, embers and the lifting plies are drawn.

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

## Self-healing, after ancient building (station "heal", package D)

No photograph, scan or texture was used. All shapes are built by script; all marble, metal and ceramic surfaces are shaders.

### Files
| File | What it is | Kind | Script |
|---|---|---|---|
| heal_W_D_V.bin (27), heal.json | A 180 x 24 mm cut through a hull skin, struck: wall W (0 plate, 1 dry blocks, 2 blocks with soft seams), pellet D mm, V m/s; 32 moments and a settled one; bending before, after the strike and after healing | solved (own peridynamics) | tools/ship/heal_pd.c, heal_bake.py |
| heal_greek.bin | Doric columns, a drum joint with wooden blocks and pin, ashlar wall, sawn clamp, 2 m staff, fallen stones; sun visibility and sky light per vertex | modelled by eye from the usual description of such joints (no survey); light ray-cast | tools/ship/heal_greek.py |
| ../heal.js (debris cloud, shield holes and pits, ceramic grain, lime block, hull, sky, Earth, pellet run-up, chips' thickness, sparks, ice, gauge face, liner) | | drawn by eye | none baked |
| ../heal.js (healing time, air loss) | | formulas, computed live | tests/ship-heal.test.mjs |

Plate: 99 kg per square metre at 24 mm of ceramic against 32 for 4 mm of steel (density 4110 and 8000 kg/m3, arithmetic).

### What the strike speeds stand for, and 10 km/s
80 to 300 m/s: stones and ice at launch, dropped or flung tools, slow fragments behind a bumper. Debris in low orbit meets a hull at about 10 km/s and meteoroids at about 20 km/s (representative). There pellet and target shock, melt and partly vaporise; a brittle peridynamic model with no equation of state is not valid, so the station does not run it. The "10 km/s" choice shows an aluminium Whipple shield sized with Christiansen's equations (NASA TP-2003-210788), normal impact, above 7 km/s:
- rear wall t_w = 0.16 d^0.5 (rho_p rho_b)^(1/6) M^(1/3) V / S^0.5 (70/sigma)^0.5 ; bumper t_b = 0.25 d rho_p/rho_b (S/d below 30); limit d_c = 3.918 t_w^(2/3) S^(1/3) (sigma/70)^(1/3) / (rho_p^(1/3) rho_b^(1/9) V^(2/3)). cm, g, km/s, ksi.
- Designed for 8 mm at 10 km/s, gap 10 cm, sigma 40 ksi (representative 6061-T6), density 2.7: bumper 2.0 mm, rear wall 7.5 mm, 26 kg/m2. The two forms agree to 0.1 % (test).
- The form was seen only in search result excerpts (the report itself could not be opened: ntrs.nasa.gov is refused); the sizing constant 0.16 is recalled, and supported only by its agreement with the excerpt's 3.918.
- The debris cloud, the size of the holes, the pits and the slow timing are drawn by eye. No shield test is reproduced.
- Energy of the 8 mm aluminium pellet: 8 J at 150 m/s, 36 kJ at 10 km/s, a factor of 4 444.

In the runs the pellet is rigid and rebounds; the picture carries it on out of the frame (by eye).

### Solver and its second checks (heal_pd check)
2D bond-based peridynamics, plane stress, 17 280 particles 0.5 mm apart, horizon 3.015 spacings, time step 39.5 ns. Ti2AlC: E 277 GPa, density 4110, K_Ic 6.5 MPa m^0.5 (representative). Seams: aluminium-like, E 70 GPa, yield 60 MPa, breaks at strain 0.10.
| Check | Run | Reference | Difference |
|---|---|---|---|
| strain energy, pull along one axis | 1.000 | plane stress | 0.0 % |
| strain energy, pull all round | 1.002 | plane stress | 0.2 % |
| pressure wave | 8346 m/s | between bar 8210 and plate 8708 | inside |
| fastest crack | 2027 m/s | Rayleigh wave 4683 (upper limit) | below |
| notched strip breaks at | 38.1 MPa | handbook formula 31.5 | +21 % |
| critical stretch | 1.028 times | continuum value | +2.8 % |
None of the strikes is checked against a real impact test.

### What the runs gave (8 mm, 150 m/s unless said; plate / dry blocks / soft seams)
- Crack length 1084 / 893 / 655 mm; at 12 mm 300 m/s 4387 / 4085 / 1025; at 8 mm 80 m/s 383 / 321 / 302.
- The price: unstruck, bending strength 1730 / 956 / 1094 kN per metre of depth. Block walls are weaker than a plate. Dry joints leak air. The soft seam melts above 933 K (and so can flow shut, up to 150 um, drawn rule).
- The hole at 5 mm, 150 m/s is wider in the block walls (0 / 4.7 / 6.7 mm) than in the plate: the Greek idea is not better in every case.

### Limits of the runs
- A slice, not a full 3D wall: in a slice a hole is a slot; its width stands for a round hole's diameter in the air-loss figure, after loose rubble (pieces under 200 particles) is taken out.
- The pellet is a rigid aluminium disc; joints have no friction; the frame squeezes with 40 MPa; a damping strip at the ends; some cracks still start at the frame (hidden behind the drawn posts).
- The bending peaks scatter by about 15 to 20 % (one struck wall even reads above its unstruck value); compare walls, not single digits.
- Healing strength is from bending the healed lattice: ceramic bonds open less than 20 um, metal less than 150 um, are remade.

### Representative values (no source opened)
Oxide healing time fitted to 16 h, 4 h, 1 h at 800, 900, 1000 degC (activation energy 160 kJ/mol), widest crack filled 20 um, square-root growth, nothing below 800 K; joint gap 5 um, 500 m2 of skin, 1000 m3 of air, 70 kPa as the low limit; the rule when the polymer liner holds (pellet stopped, or 300 m/s through it); the two weeks of the mortar test.

### Sources: none could be opened in full
www.nature.com, pmc.ncbi.nlm.nih.gov, news.mit.edu, technology.nasa.gov, ntrs.nasa.gov and www.lpi.usra.edu were refused by the session's network rules. Seen only as search result excerpts, or not seen at all:
- Seymour, Maragh, Masic et al., "Hot mixing", Science Advances 2023, doi 10.1126/sciadv.add1602 (cracks closed in about two weeks).
- Sloof and co-workers on healing of Ti2AlC and of alumina with Ti2AlC (repository.tudelft.nl; Boatemaa et al. 2018 for the times).
- Vangelatos et al. 2021 (acta.imeko.org vol. 10) and Sarhosis et al. 2019 (eprints.whiterose.ac.uk/144555) on clamps and drum columns.
- NASA LAR-TOPS-132, puncture-healing polymers; Barr et al., Nature 2023, cold welding of nanocrystalline metal.
- The books named in the story (Korres, From Pentelicon to the Parthenon, and others) were not reopened for this work.

## Airflow (station "cfd", package B)

### Files
| File | What it is | Kind | Script |
|---|---|---|---|
| cfd-<case>.bin (8) | solved flow round the ship: density, temperature, vapour or speed as a volume; pressure coefficient on hull and flaps; streamlines | solved | tools/ship/cfd_bake.py with cfd_euler.c, cfd_air.py |
| cfd.json | case conditions, grid sizes, stand-off, peak values | solved | cfd_bake.py |
| cfd-checks.json | the solver against published results | solved | tools/ship/cfd_checks.py |

Solver: own code, three-dimensional compressible Euler, finite volume on a stretched Cartesian grid, MUSCL and HLLC (HLL
next to strong shocks), immersed boundary with image points, one plane of symmetry, steady state by local time steps.
Grids: entry 1.1 to 1.2 million cells (0.28 m near the ship), climb about 1.3 million (0.33 m), each started from a
grid twice as coarse. Cases: climb Mach 0.85 at 6 km, 1.4 at 12 km, 3 at 30 km, 2 degrees (perfect gas); entry Mach 22
at 67 km, 12 at 52 km, 6 at 41 km at 65 degrees, and Mach 12 at 40 and 90 degrees (equilibrium air). Heights are a
representative path. Air data: US Standard Atmosphere 1976, the table of core.js.

Equilibrium air: N2, O2, NO, N, O from partition functions; constants as tabulated in Vincenti and Kruger,
"Introduction to Physical Gas Dynamics", typed from memory (representative values). No ions.

### Checks (cfd-checks.json, tests/ship-cfd.test.mjs)
| Check | Result |
|---|---|
| Cylinder, Mach 3, 6, 12: shock stand-off against Billig 1967, finest grids | 2 to 9 % high |
| Sphere, Mach 3, 6, 12, 24 to 32 cells per radius: stand-off against Billig | within 8 % |
| Stagnation pressure against the Rayleigh pitot formula (24 cells per radius or more) | within 4 % |
| Sharp 20 degree cone, Mach 2 and 3: surface pressure against Taylor-Maccoll (integrated in the script) | within 0.1 % |
| Equilibrium air, Mach 20 cylinder: stagnation pressure against the normal shock of the same gas; stand-off against the cold-gas one scaled by the density jumps | see "gas" in cfd-checks.json |
| Ship, 65 degrees: normal force coefficient from the solved pressure (1.03 to 1.20) against the Newtonian 1.35 sin^2 used by core.js (1.11) | within 8 % |
| Ship, belly centre line: pressure coefficient 1.47 to 1.56 against modified Newtonian (about 1.5) | agrees |

Billig and Taylor-Maccoll are used from the standard formulas; no source was opened in this session.

### What the solution does not have, and where it is weak
No friction, boundary layer, separation or heat transfer; the lee side and the wake are the least trustworthy.
Chemistry is taken at equilibrium. The shock layer at Mach 12 and 22 is only two to four cells thick, and round the
nose thinner than a cell or two: the pressure there is ragged and a running median was laid along the hull.
The solved flaps are 0.64 m thick (thicker than real). The climb is solved for the upper ship without its booster.

### Computed in the browser (cfd.js)
Heating along the flight of ShipCore.entry: Sutton-Graves (core.js), nose radius 1.2 m, flap edge radius 0.8 m.
Through the tile (25 mm, k 0.1 W/mK, 200 kg/m3, cp 1000, face limit 1600 degC): one-dimensional conduction into a
thin wall plate; bare parts: a thin plate that radiates. Hinge gap takes 0.3 of the belly heating, the socket of a lost
tile 1.3. All these, the specific heats and melting points are representative values. Limits of materials: core.js.
The local heat on the map is the belly figure times the square root of the solved pressure ratio.
Climb temperatures: stagnation T (1 + 0.2 M^2), skin with recovery factor 0.85.

### Drawn by eye
Colours and brightness of the glowing gas (hot regions and density are solved); the threads and streaks in the shock
layer and wake; the Earth, sky, stars, sunlight; tile pattern, weld rings, engine bells and flap shapes of this
station's own hull; the condensation uses a humidity of 60 % (assumed) with the solved pressure and Magnus' formula.
The story's account of flight STS-27 is from memory.
