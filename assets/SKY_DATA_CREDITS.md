# Sky data credits

## Constellation figures (`assets/constellations-88.js`)

Stick-figure polylines, label positions, ranks and the English meanings of the
88 IAU constellations come from **d3-celestial**
(<https://github.com/ofrohn/d3-celestial>), licensed under the BSD 3-Clause
License.

    Copyright (c) 2015, Olaf Frohn
    All rights reserved.

    Redistribution and use in source and binary forms, with or without
    modification, are permitted provided that the following conditions are met:

    1. Redistributions of source code must retain the above copyright notice,
       this list of conditions and the following disclaimer.
    2. Redistributions in binary form must reproduce the above copyright
       notice, this list of conditions and the following disclaimer in the
       documentation and/or other materials provided with the distribution.
    3. Neither the name of the copyright holder nor the names of its
       contributors may be used to endorse or promote products derived from
       this software without specific prior written permission.

    THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
    AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
    IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
    ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
    LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
    CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
    SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
    INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
    CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
    ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
    POSSIBILITY OF SUCH DAMAGE.

Regenerate with `python3 -I tools/build_constellations.py <fresh empty dir>`.

## Vietnamese constellation names

Chosen by the project (Sino-Vietnamese astronomical names).

## Constellation illustrations (`assets/constellations/`)

See `assets/constellations/CREDITS.md` (Johan Meuris for Stellarium, Free Art License 1.3).

## Real stars (`assets/stars/`)

- `hip7.bin` (15,544 Hipparcos stars to magnitude 7, used by the cockpit and orbit starfield): positions,
  magnitudes and B-V from **d3-celestial** `stars.8.json`, (c) 2015 Olaf Frohn, BSD 3-Clause (the notice above
  applies). Built by `tools/build_sky_assets.py`.
- `sky-a.bin` (8,874 stars, magnitude 6.5 and brighter) and `sky-b.bin` (32,537 stars, 6.5 to 8.0), the star
  field of the globe and dome views (format "SKS2", see `assets/sky-catalog.js`): positions, magnitudes and B-V
  from **d3-celestial** `stars.8.json` (BSD 3-Clause, as above); proper motions (mu_alpha cos delta and
  mu_delta, mas/yr) from the **HYG Database v4.1**, (c) David Nash / astronexus
  (<https://github.com/astronexus/HYG-Database>), licensed **CC BY-SA 4.0**
  (<https://creativecommons.org/licenses/by-sa/4.0/>). Because they incorporate HYG data, `sky-a.bin` and
  `sky-b.bin` are distributed under **CC BY-SA 4.0** as separate data files; the application code stays
  Apache-2.0. Rebuild with `python3 -I tools/build_sky_catalog.py --stars <fresh empty dir>`, which prints the
  sha256 of every input (stars.8.json e3ec6cde..., hygdata_v41.csv d9f69fd8...).

## Deep-sky objects, named stars, solar neighbourhood (`assets/catalog/`)

- `dso.js` (425 objects: all 110 Messier, the Caldwell objects and bright NGC/IC objects): positions, types,
  sizes, position angles, V/B magnitudes, Hubble types and cross identifications from **OpenNGC**,
  (c) Mattia Verga (<https://github.com/mattiaverga/OpenNGC>), **CC BY-SA 4.0**, itself compiled from NED, HyperLEDA,
  SIMBAD, HEASARC and the NGC/IC data of H. Corwin. This research has made use of the NASA/IPAC Extragalactic
  Database (NED), operated by the Jet Propulsion Laboratory, Caltech, under contract with NASA; of the SIMBAD
  database and VizieR, operated at CDS, Strasbourg, France; and of HyperLEDA. Fallback magnitudes and sizes come from
  **d3-celestial** `messier.json` and `dsos.14.json` (BSD 3-Clause, as above). Distances are literature values
  (`lit`), Hipparcos parallaxes (`px`) or redshift estimates (`z`) and are marked as such in the card. The file is
  distributed under **CC BY-SA 4.0**.
- `stars-named.js` (661 named and Bayer-designated stars) and `near-stars.js` (109 stars within 20 light-years):
  from the **HYG Database v4.1**, (c) David Nash / astronexus, **CC BY-SA 4.0**; both files are CC BY-SA 4.0.
- `names-vi.js`: Vietnamese names and aliases written by the project. The Han characters of the traditional star
  names were checked against Stellarium's Chinese sky culture (GPL, not redistributed here); only readings that
  could be verified are included.
- The app loads all of these from its own `assets/` folder; nothing is fetched from GitHub at run time.
- Rebuild: `python3 -I tools/build_sky_catalog.py --dso|--names|--near <fresh empty dir>` (prints the sha256 of every
  input). See `assets/catalog/CREDITS.md`.

## Galaxies for the universe map (`assets/catalog/galaxies.js`)

- **Local Group and Local Volume** (681 galaxies to 10 Mpc, including the Milky Way satellites): the **Local Volume
  Database** v1.1.3, Andrew B. Pace (2025, Open Journal of Astrophysics 8, 142, arXiv:2411.07424;
  <https://github.com/apace7/local_volume_database>), released under **CC0 1.0**. Please cite Pace 2025 and the
  repository; the measurements themselves are compiled by LVDB from the references it lists. The large host
  galaxies (M31, M33, M81, NGC 5128 ...) come from its `data_input/<host>.yaml` files. Types follow the OpenNGC
  Hubble type where a match exists, otherwise a rule on M_V and H I mass (see `tools/build_sky_catalog.py`).
- **NGC/IC galaxies with a redshift** (10,111 rows): positions, magnitudes and Hubble types from **OpenNGC**,
  (c) Mattia Verga, **CC BY-SA 4.0**, as in the deep-sky section above. Distance = v_LG / H0 with
  v_LG = v_h - 79 cos l cos b + 296 sin l cos b - 36 sin b (Yahil, Tammann & Sandage 1977) and H0 = 70 km/s/Mpc,
  floored at 350 km/s and flagged uncertain below 1100 km/s. Members of eight named clusters (Virgo, Fornax,
  Centaurus, Hydra, Norma, Perseus, Coma, Shapley) are collapsed to the cluster distance with a small deterministic
  scatter, which removes the "finger of God" streaks; literature distances from `dso.js` take priority. This is a
  modelling choice and is stated on each card. The catalogue is magnitude-limited: it thins with distance and is
  almost empty behind the Milky Way's plane (the zone of avoidance).
- The derived file `galaxies.js` is distributed under **CC BY-SA 4.0** (it contains OpenNGC data). It is loaded
  only when the universe map opens, from the app's own `assets/` folder; nothing is fetched from GitHub at run time.
- Rebuild: `python3 -I tools/build_sky_catalog.py --galaxies <fresh empty dir>` (needs `dso.js`; prints sha256 of every input).


## Orbits of the planets' moons (`assets/catalog/moons.js`, SKY-236)

- Source: JPL Horizons vectors (<https://ssd.jpl.nasa.gov/horizons/>), planet-centred (Pluto's small moons: from the
  Pluto–Charon barycentre), 1950–2050. Radii: JPL `sats/phys_par`; inner moons of Uranus, Sycorax and Caliban: NASA.
- The file holds only our fitted coefficients. Rebuild: `python3 -I tools/build-moons.py --dir <scratch folder>`.

## Exoplanets (SKY-238)

`assets/live/exoplanets.json` is made by `tools/live/exoplanets.mjs` from the Planetary Systems Composite Parameters table (`pscomppars`) of the NASA Exoplanet Archive, operated by the California Institute of Technology under contract with NASA under the Exoplanet Exploration Program. Values the archive computed (radius or mass from a relation, orbit size, equilibrium temperature, light received) are flagged and shown as estimates. The pictures of the worlds in the system view are an artist's idea, drawn by the app from size and temperature only.

## Comets, interstellar visitors, near-Earth asteroids and the daily numbers (SKY-235, SKY-237)

- `assets/live/small-worlds.json`: NASA/JPL Small-Body Database (SBDB Query API). `assets/catalog/small-world-elements.js`:
  osculating elements of 21 famous objects from JPL Horizons. Credit NASA/JPL.
- `assets/live/daily.json`: close approaches and counts, NASA/JPL; spacecraft elements, CelesTrak; counts of exoplanets,
  NASA Exoplanet Archive. Renewed as told in `docs/DATA-UPDATES.md`.
