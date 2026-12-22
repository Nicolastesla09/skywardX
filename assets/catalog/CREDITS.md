# Catalogue data (assets/catalog)

| File | Content | Source | Licence |
|---|---|---|---|
| `dso.js` | 425 deep-sky objects | OpenNGC (Mattia Verga), d3-celestial fallbacks | CC BY-SA 4.0 (OpenNGC), BSD-3-Clause (d3-celestial) |
| `stars-named.js` | 661 named / Bayer stars | HYG Database v4.1 (David Nash) | CC BY-SA 4.0 |
| `near-stars.js` | 109 stars within 20 ly | HYG Database v4.1 (David Nash) | CC BY-SA 4.0 |
| `near-motion.js` | 981 stars within 50 ly with proper motion and radial velocity | HYG Database v4.1 (David Nash) | CC BY-SA 4.0 |
| `stars-hyg.js` | all 119,625 HYG stars (catalogue numbers, position, magnitude, distance, spectrum), loaded only by the star search | HYG Database v4.1 (David Nash) | CC BY-SA 4.0 |
| `stories.js` | 55 spoken stories (vi, en), plus 22 cosmic topic stories under `topics` | written for this project; numbers are standard textbook values or are computed by the app; each number is listed in `nums` with its source | not part of the CC BY-SA files |
| `galaxies.js` | 681 Local Volume + 10,111 NGC/IC galaxies | Local Volume Database v1.1.3 (A. Pace, CC0), OpenNGC | CC BY-SA 4.0 (OpenNGC), CC0 (LVDB) |
| `small-bodies.js` | ~17,400 asteroid, Jupiter Trojan and trans-Neptunian orbits (brightest by absolute magnitude), loaded with the universe map | NASA/JPL Small-Body Database, SBDB Query API | U.S. government (NASA/JPL-Caltech) data; credit NASA/JPL |
| `names-vi.js` | Vietnamese names and aliases | project-authored | project licence |

## Notice

`dso.js`, `galaxies.js`, `stars-named.js`, `near-stars.js`, `near-motion.js` and `stars-hyg.js` are adapted material derived from OpenNGC and the HYG Database and are
therefore shared under the **Creative Commons Attribution-ShareAlike 4.0 International** licence
(<https://creativecommons.org/licenses/by-sa/4.0/>). You may copy, redistribute and adapt them under the same
licence, giving credit as above and indicating changes (selection of rows, unit conversion, rounding, distance
estimates). The rest of the application is not covered by this licence.

* OpenNGC: <https://github.com/mattiaverga/OpenNGC>
* HYG Database: <https://github.com/astronexus/HYG-Database>
* d3-celestial: <https://github.com/ofrohn/d3-celestial> (BSD 3-Clause, (c) Olaf Frohn)

## Shapes (assets/shapes)

`Ceres`, `Vesta`, `Eros`, `Itokawa`, `Bennu`: 3D models by NASA Visualization Technology Applications and Development (VTAD). `Phobos`, `Deimos`: NASA/JPL-Caltech. From the model pages under <https://science.nasa.gov/>; credit as named (NASA media usage guidelines, no endorsement implied). Changes: thinned geometry, smaller colour maps, tinted when drawn. Rebuild with `tools/build_shapes.py`.

## Rebuild

`small-bodies.js`: save the three SBDB queries listed at the top of `tools/build-small-bodies.mjs` into an empty directory and run `node tools/build-small-bodies.mjs <dir>`.

Download the inputs into a fresh empty directory and run, with the Python isolated mode:

    python3 -I tools/build_sky_catalog.py --dso   <dir>
    python3 -I tools/build_sky_catalog.py --names <dir>
    python3 -I tools/build_sky_catalog.py --index <dir>
    python3 -I tools/build_sky_catalog.py --near  <dir>
    python3 -I tools/build_sky_catalog.py --near --motion <dir>
    python3 -I tools/build_sky_catalog.py --stars <dir>
    python3 -I tools/build_sky_catalog.py --galaxies <dir>   # needs dso.js and network (LVDB, pinned to v1.1.3)

The tool prints the sha256 of every input file it reads.
