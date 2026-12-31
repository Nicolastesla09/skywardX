
## The sky (`hd/sky_mw_2k.webp`, `hd/sky_mw_4k.webp`, `hd/sky_faint.bin`), SKY-227

Source: NASA/Goddard Space Flight Center Scientific Visualization Studio, "Deep Star Maps 2020"
(<https://svs.gsfc.nasa.gov/4851>), from Gaia DR2 (ESA/Gaia/DPAC), Hipparcos-2 and Tycho-2 data; NASA imagery, free to
use with this credit. The bright stars are `assets/stars/hip7.bin` (see `assets/SKY_DATA_CREDITS.md`). Built by
`tools/films/bake-sky.py`. Measured: positions, brightness and colour of the stars (the faint ones read back from the
star map and calibrated against the catalogue, scatter about 0.3 magnitude) and the shape and colour of the Milky Way.
Chosen by eye: how bright the Milky Way and the star points appear on a screen.

## The Milky Way and Andromeda (`hd/collide-lake.webp`), SKY-227

**Simulated** by this project, offline (`tools/films/bake-collide.py`, `tools/films/collide-nbody.c`): 854,000 bodies,
two live dark halos, discs, bulges and gas, a Barnes-Hut tree. From it the film takes the paths of the two centres,
3.4 to 5.4 billion years (the figures in `assets/films/fx-collide.js`), used from 40 to 53.8 s. **Simulated in the
player**: the outer discs in those seconds are sheets of test stars pulled along these paths (rigid galaxy pulls, no
self-gravity). Starting place, velocity and disc tilts of Andromeda **from measurements** (van der Marel et al. 2012,
ApJ 753, 8 and 9, typed from memory of the paper); sideways speed used 28 km/s (measured 17, under 34 at one standard
deviation); masses chosen. **Chosen by eye**: the painted pictures on discs and sheets, brightness, the breadth given to
the arms, the clumps and dark lanes. After that the galaxies are painted, with an orbit from a small run in the player.
The black holes are drawn enlarged.

`hd/collide-lake.webp`: the horizon seen from the Salar de Uyuni (20.02 S, 67.63 W), computed by
`tools/films/bake-collide-lake.py` from Terrain Tiles (Mapzen / AWS Open Data; sources and licences as listed in
`assets/planets/CREDITS.md`). Heights measured; the light on them chosen by eye. The night sky over it is the Deep Star Maps 2020 picture above.

## Earth and Moon (`hd/earth-*`, `hd/moon-*`)

Baked by `tools/films/bake-earth.py` (loops in `bake-earth-kernels.c`).

- Earth colour: NASA Blue Marble Next Generation, July, with relief and sea floor shading. Credit: NASA Earth Observatory (public domain).
- Night lights: NASA Black Marble 2016. Credit: NASA Earth Observatory / NOAA NGDC (public domain). Only the lights are kept; the blue tint of the dark land is removed.
- Clouds (`hd/earth-cloud_*`): NOAA's Global Mosaic of Geostationary Satellite Imagery (GMGSI), visible and longwave infrared, 21 to 26 September 2024, public bucket `noaa-gmgsi-pds`. Credit: NOAA/NESDIS. Licence, as the AWS Open Data Registry entry for noaa-gmgsi states it: "NOAA data disseminated through NODD are open to the public and can be used as desired"; attribution is requested and no endorsement by NOAA may be implied. **This map is modified from NOAA's data and is not the original:** several days are merged (each longitude near its local noon, bare ground removed), thin cloud is thinned, and the poles (beyond about 62 degrees) are filled with invented weather. Made by `tools/films/bake-earth-clouds.py`.
- Heights and coast lines: Terrain Tiles on AWS, zoom 5 (credit lines as in `assets/planets/CREDITS.md`).
- Moon colour (LROC) and relief (LOLA, 16 pixels per degree): NASA Scientific Visualization Studio, CGI Moon Kit (SVS 4720). Credit: NASA/GSFC/Arizona State University (public domain).
- Past ages: heights from PALEOMAP (Scotese & Wright 2018), as in `assets/explore/data`; before 540 million years ago the land is made up.

Measured: today's colour, lights, clouds, heights and coasts; the Moon's colour and relief. Simulated: rivers and valleys of the past ages (water run downhill over the heights); the sky light (Rayleigh, Mie and ozone, worked out while the film runs). Chosen by eye: fine shapes added to old coasts and mountains, the climate rules, which real landscape dresses which old place, the weather of other ages (today's clouds turned to another place), the cyclones and lightning of the first rains, the ice cracks and ridges of the frozen world, the splash, arm and disc of the great impact, air drawn 1.7 times thicker, cloud height, how strong the relief is drawn, the aurora, the air glow.

## The universe (universe.js, fx-universe.js): hd/cmb-sky_*, hd/universe-*

All made by the scripts in tools/films/ from published numbers and our own computer runs; no third-party picture is used
in these files.

- cmb-sky (bake-universe-cmb.py): a Gaussian random sky drawn from the temperature spectrum computed with CAMB (Lewis,
  Challinor and Lasenby; used as a tool) for Planck 2018 values, synthesised with ducc0. Right statistics, not the
  measured map; contrast drawn far stronger than real; colours chosen by eye.
- universe-fog: two random noise volumes for the glowing plasma. A picture of fog, not a computation.
- universe-web1..4, fil0..1, dawn, run (bake-universe-pm.py, bake-universe-volumes.py): our particle-mesh run,
  256^3 particles, 100 Mpc/h, Planck 2018, dark matter only. Simulated: where matter is at z = 15, 8, 4, 2 (and two later finer cubes), the
  galaxies (densest places, followed back), the filament flown along, the heaviest halo and its members. "Heat" colour is
  the spread of speeds, not a gas computation. The ionised bubbles spread from the densest places by a simple rule, not
  radiative transfer; the first stars are too small for this run to resolve. Colours and contrast chosen by eye.
- universe-nova0..1 (bake-universe-nova.py): our 3D Euler run (176^3) of uneven ejecta meeting a dense shell. Arbitrary
  units, no real star modelled; fine threads and colours added by eye in the shader.
- universe-mw, mwdust (bake-universe-pictures.py): spiral arms from Reid et al. 2019 (ApJ 885, 131), bar after Wegg,
  Gerhard and Portail 2015 (half length 5 kpc, 27 degrees), Sun at 8.15 kpc. Unmeasured parts of the arms carried round by
  pitch; dust feathers, clumps and single regions drawn by rule.
- universe-deep (same script): far galaxies drawn by rule. Not observations. The red dwarf's surface, the foam, the
  ripples of inflation and the plasma are drawn in the shaders by rule.
- In the shaders: the black hole's light is stepped along the Schwarzschild path u'' = -u + 1.5u^2 (shadow 2.598 Schwarzschild
  radii); the thin ring of last infalling matter round it is assumed (its brightness, size and texture chosen by eye); the cluster lens
  is a cored mass with an NFW skirt plus its members, with the strength chosen so the arcs fit the picture.

## The Sun film and "one star" (SKY-227, package E)

All of these are computed by the scripts in `tools/films/` (NumPy and SciPy); no observed image is copied or traced,
so there is no third-party licence to credit. They are models made for the picture, with several values chosen by eye.

| File in `hd/` | Script | What it is |
| --- | --- | --- |
| `sun-gran.vol.bin` | `bake-sun-granulation.py` | granulation, frames in time (drawn procedurally after high resolution solar pictures; not a simulation) |
| `sun-giant.vol.bin` | `bake-sun-giant.py` | a few large convection cells: a coarse star-in-a-box run, on a map of the globe |
| `sun-spots_2k.webp` | `bake-sun-spots.py` | sunspot groups, penumbral filaments, plage (drawn procedurally) |
| `sun-corona_2k.webp` | `bake-sun-corona.py` | corona from a potential field with a source surface |
| `sun-disc.vol.bin` | `bake-sun-disc.py` | flared disc around the young star, with its own shadows |
| `nebula-sun.vol.bin` | `bake-sun-nebula.py` | planetary nebula: O III, H-alpha with N II, He II and dust from a simple ionisation model |

## The Lab (SKY-227, package F)

| File in `hd/` | Script in `tools/films/` | What it is and where it comes from |
| --- | --- | --- |
| `lab-moon-h.bin`, `lab-moon-near_2k.webp`, `lab-regolith_2k.webp` | `bake-lab-moon.py` | near ground: heights of the Apollo 11 patch from LRO/LOLA (the files in `assets/explore/data/`, credited there) with a computed crater field, N(>D) = 0.047 D^-2 per square metre; the repeating regolith is drawn procedurally |
| `lab-moon-props.bin` | `bake-lab-moon-props.py` | our own models made in Blender: astronaut suit parts and boulders, with shading baked into the vertices |
| `lab-x1.bin` | `bake-lab-x1.py` | our own model of the Bell X-1, made in Blender from its published proportions |
| `lab-mojave*.webp` | `bake-lab-mojave.py` | colour: Copernicus Sentinel-2 L2A, 2023, from the public cloud-optimised files on AWS ("Contains modified Copernicus Sentinel data 2023"; free and open, commercial use allowed), small gaps from NASA Blue Marble (public domain); heights: Terrain Tiles on AWS (credit lines as in `assets/planets/CREDITS.md`) |
| `lab-worm-far_{2k,4k}.webp`, `lab-worm-stars.bin` | `bake-lab-worm.py` (with `bake-lab-worm.c`) | SKY-251: the sky on the far side of the wormhole. Our own, computed: gas and dust as a volume of noise fields lit by three invented clusters, dust columns drawn as layers, a galaxy seen from inside behind them, and invented stars. No survey, photograph or other person's work goes into it |

The Lab also draws with the Moon colour, Earth and sky maps listed in other sections of this file, and the bright
stars in `assets/stars/`.

Measured: Moon, Mojave and Earth maps, star positions. Computed: light paths round the black hole and through the
wormhole, the disc's Doppler shift, redshift and temperature law, the crater sizes. Chosen by eye: exposure and colour
grading, the disc's gas pattern, where the Earth and the Sun stand in the lunar sky, the sky on the far side of the
wormhole (an invented star-forming region; nobody knows what lies beyond a thing that has never been seen), the colours
of the wormhole diagram and its layers pressed flat away from the mouth, the engine plumes and the drawing of the pressure waves.
| `*-lo.vol.bin`, `sun-*-lo_2k.webp` | `bake-sun-lo.py` | half-size copies of the files above, for weak phones |
- In the fly-along, matter away from the filament's path is dimmed to about a fourteenth so that the one thread can be
  read: a choice of lighting, the structure itself is the run's.
- Also in the fly-along, threads finer than the run resolves are drawn into the gas with noise: by eye, not simulated.

## A star torn apart by a black hole (`lab.html?exp=hole`, `assets/lab/tide.js`), SKY-250

Nothing is downloaded or baked for this scene: it is computed in the player. Papers and what was taken from each are
listed in the scene itself (button "i" on its time line). **Computed**: tidal radius r_t = R (M/m)^(1/3); spread of
orbital energy G M R / r_t^2, half bound and half unbound; fall-back time and the t^-5/3 rate (t^-9/4 with a core left);
share of mass torn off (the fits of Guillochon and Ramirez-Ruiz 2013, appendix A); the incoming parabola and its
precession on exact Schwarzschild geodesics; each parcel of gas on its own orbit (Kepler's motion from the closest point,
turned by the relativistic precession of the parabola, which is an approximation); light bent by the exact Schwarzschild
null geodesics; sizes and times. **Model**: the planet is treated as a polytrope of index 5/3. **Chosen by eye**: colours,
brightness, granules, threads, sparks, glow, the thin disc, the path of the gas after it strikes itself, a least width of
about a pixel for the stream. Not simulated: the flow of the gas, a spinning hole, the travel time of light. Rees 1988,
Evans and Kochanek 1989 and Phinney 1989 were not read directly; their results are taken as given in Gezari 2021
(arXiv 2104.14580) and Bonnerot and Stone 2021 (arXiv 2008.11731). NASA and Hubble pictures of tidal disruption events
were compared by eye; none is used.
