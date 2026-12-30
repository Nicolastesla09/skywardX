# The sky outside the ship (SKY-230)

`universe.mjs`, `heavens.mjs`, `worlds.mjs`. No file is fetched from outside the app.

## Data (measured, from others)

| What | Where it comes from | Licence |
|---|---|---|
| `data/stars.bin`: 65,637 stars (position, absolute magnitude, B-V), baked by `tools/voyage/bake-stars.mjs` from `assets/catalog/stars-hyg.js` | HYG Database v4.1, David Nash (astronexus). The baked file is modified from the original: selection, new coordinates, fewer columns | CC BY-SA 4.0; `stars.bin` is CC BY-SA 4.0 |
| Galaxies (`assets/catalog/galaxies.js`, `assets/cosmic-map.js`) | Local Volume Database v1.1.3 (A. B. Pace 2025), CC0; OpenNGC (Mattia Verga), CC BY-SA 4.0 | as named |
| The Milky Way seen from near the Sun (`assets/films/data/hd/sky_mw_*.webp`) | NASA/GSFC Scientific Visualization Studio, Deep Star Maps 2020 (Gaia DR2, Hipparcos-2, Tycho-2) | NASA imagery, free with credit |
| Earth day, night, clouds; Moon colour and height (`assets/films/data/hd`) | see `assets/films/data/CREDITS.md` | as stated there |
| Planet maps and Saturn's ring profile (`assets/planets`) | see `assets/planets/CREDITS.md` | as stated there |
| Nebula volumes and far pictures (`assets/nebula`, `assets/dso`) | see the credits beside those files | as stated there |
| Sun's corona picture, cosmic background sky (`assets/films/data/hd`) | made by this project, see `assets/films/data/CREDITS.md` | own work |

## Laws used

- Aberration and Doppler shift: special relativity (Misner, Thorne & Wheeler); `optics()` in `voyage.mjs`.
- Black hole bending of light: Schwarzschild paths, `assets/blackhole-shaders.js` and `assets/physics-core.js`.
- Poles and rotation of planets: IAU working group on cartographic coordinates. Planet brightness: H magnitudes with a
  Lambert phase law.
- Tilt of the named galaxies on the sky: inclination and position angle as commonly published (LMC, SMC, M31, M33,
  M51, M81, M82, M101, M104, M64, M63, M106, NGC 253, M83), typed by hand, good to a few degrees.

## Models (not data, not observations)

- The Milky Way seen from anywhere but near the Sun: a disc, bulge, arms and dust clouds drawn by rule. Arms after
  Reid et al. 2019 as baked in `assets/galaxy-volume.js`. Its brightness was set by eye.
- Other galaxies seen close: shape, arms, dust and colour drawn by rule from the Hubble type; tilt of galaxies not
  listed above is random.
- Galaxy clusters: the catalogue members plus invented extra members (320 per cluster).
- Stars between the measured ones (in the disc) and faint galaxies beyond the catalogue: invented.
- Star surfaces, spots, granulation and coronae; Uranus's bands; the gas disc round Sagittarius A*.
- The cosmic background at the edge and dead ahead at very high speed: a Gaussian sky with the right statistics, in
  false colour, contrast far stronger than real.
- Exposure: the picture is dimmed near a bright body, as a camera would.
