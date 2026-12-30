# The sky outside the ship (SKY-230)

`universe.mjs`, `heavens.mjs`, `worlds.mjs`. No file is fetched from outside the app.

## Data (measured, from others)

| What | Where it comes from | Licence |
|---|---|---|
| `data/stars.bin`: 65,637 stars (position, absolute magnitude, B-V), baked by `tools/voyage/bake-stars.mjs` from `assets/catalog/stars-hyg.js` | HYG Database v4.1, David Nash (astronexus). The baked file is modified from the original: selection, new coordinates, fewer columns | CC BY-SA 4.0; `stars.bin` is CC BY-SA 4.0 |
| Faces of galaxies: `data/gal-{M33,M51,M81,M101,LMC}.webp`, made by `tools/voyage/bake-galaxies.py` from the photographs in `assets/dso/` (modified: foreground stars and companions taken out, turned face-on, centre compressed, sharpened, dust estimate added). M33: ESO, CC BY 4.0. M51: NASA, ESA, S. Beckwith (STScI) and the Hubble Heritage Team, public domain. M81: NASA, ESA and the Hubble Heritage Team (STScI/AURA), A. Zezas, J. Huchra, public domain. M101: Sloan Digital Sky Survey via Legacy Surveys viewer, CC BY 4.0. LMC (near infrared): ESO/VMC Survey, CC BY 4.0. `data/gal-M83.webp` takes its arms from the M51 map (modified: turned, mirrored, reddened, bar and star-forming regions added) | links in `assets/dso/CREDITS.md` | as named; each map keeps its source's licence |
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
- Tilt of the named galaxies on the sky: inclination and position angle as commonly published (LMC, SMC, M31, M33, M74,
  M51, M81, M82, M101, M104, M64, M63, M106, NGC 253, M83), typed by hand, good to a few degrees.

## Models (not data, not observations)

- The Milky Way seen from elsewhere inside its disc: the photograph from the Sun, turned to the true bearing of the
  centre, the centre enlarged when nearer, the band lowered when above the plane, with invented dust clouds in front and
  the Sun's star field standing in for the stars there. Not what is really seen from there.
- The Milky Way seen from outside: the face of M51, warmed, with a bulge. Its arms are not ours.
- Other galaxies: the face of a photographed galaxy of the same Hubble type, turned (and for half of them mirrored);
  ellipticals are a smooth glow; M87's jet, M82's wind and M104's dust ring are drawn by rule; M82 and M104 have no map
  of their own.
- M31 (`data/gal-M31.webp`): a model, not a picture. Its bulge, arms, dust lanes and colours are drawn by rule, the ring
  of star formation at about 10 kpc (radius after published infrared maps), with fine grain taken from the M101 and M81
  maps. M31 is seen too nearly edge-on for its photograph to be turned face-on.
- M74 (`data/gal-M74.webp`, two open arms), the SMC (`data/gal-NGC292.webp`, an irregular cloud) are drawn by rule; M83
  is the M51 map altered. Where their arms, clumps and pink regions lie is invented.
- All faces: thickness, dust depth, round bulge, star points and fine grain are added by the program. Turning a steeply
  inclined photograph face-on (M81) stretches it: detail across the minor axis is poor. Tilt of galaxies not listed
  in `galaxy-axis.mjs` is random.
- Galaxy clusters: the catalogue members plus invented extra members (320 per cluster).
- Stars between the measured ones (in the disc) and faint galaxies beyond the catalogue: invented.
- Star surfaces, spots, granulation and coronae; Uranus's bands; the gas disc round Sagittarius A*.
- The cosmic background at the edge and dead ahead at very high speed: a Gaussian sky with the right statistics, in
  false colour, contrast far stronger than real.
- Exposure: the picture is dimmed near a bright body, as a camera would.
