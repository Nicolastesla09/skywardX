# The sky outside the ship (SKY-230)

`universe.mjs`, `heavens.mjs`, `worlds.mjs`. No file is fetched from outside the app.

## Data (measured, from others)

| What | Where it comes from | Licence |
|---|---|---|
| `data/stars.bin`: 65,637 stars (position, absolute magnitude, B-V), baked by `tools/voyage/bake-stars.mjs` from `assets/catalog/stars-hyg.js` | HYG Database v4.1, David Nash (astronexus). The baked file is modified from the original: selection, new coordinates, fewer columns | CC BY-SA 4.0; `stars.bin` is CC BY-SA 4.0 |
| Measured stars far from the Sun: `assets/stars/gaia/` (2,296,160 stars), baked by `tools/build-gaia-stars.py` | ESA Gaia DR3, read from the public HATS copy on AWS (`stpubdata`). This work has made use of data from the European Space Agency (ESA) mission Gaia (https://www.cosmos.esa.int/gaia), processed by the Gaia Data Processing and Analysis Consortium (DPAC, https://www.cosmos.esa.int/web/gaia/dpac/consortium). Modified: selection, new coordinates, derived magnitude and colour. `hyg.bin` holds Gaia distances keyed to lines of `stars.bin` | Gaia data: free to use with this acknowledgement |
| Faces of galaxies: `data/gal-{M33,M51,M81,M101,LMC}.webp`, made by `tools/voyage/bake-galaxies.py` from the photographs in `assets/dso/` (modified: foreground stars and companions taken out, turned face-on, centre compressed, sharpened, dust estimate added). M33: ESO, CC BY 4.0. M51: NASA, ESA, S. Beckwith (STScI) and the Hubble Heritage Team, public domain. M81: NASA, ESA and the Hubble Heritage Team (STScI/AURA), A. Zezas, J. Huchra, public domain. M101: Sloan Digital Sky Survey via Legacy Surveys viewer, CC BY 4.0. LMC (near infrared): ESO/VMC Survey, CC BY 4.0. `data/gal-M83.webp` takes its arms from the M51 map (modified: turned, mirrored, reddened, bar and star-forming regions added) | links in `assets/dso/CREDITS.md` | as named; each map keeps its source's licence |
| Galaxies (`assets/catalog/galaxies.js`, `assets/cosmic-map.js`) | Local Volume Database v1.1.3 (A. B. Pace 2025), CC0; OpenNGC (Mattia Verga), CC BY-SA 4.0 | as named |
| The Milky Way seen from near the Sun (`assets/films/data/hd/sky_mw_*.webp`) | NASA/GSFC Scientific Visualization Studio, Deep Star Maps 2020 (Gaia DR2, Hipparcos-2, Tycho-2) | NASA imagery, free with credit |
| Earth day, night, clouds; Moon colour and height (`assets/films/data/hd`) | see `assets/films/data/CREDITS.md` | as stated there |
| Planet maps and Saturn's ring profile (`assets/planets`) | see `assets/planets/CREDITS.md` | as stated there |
| Nebula volumes and far pictures (`assets/nebula`, `assets/dso`) | see the credits beside those files | as stated there |
| Sun's corona picture, cosmic background sky (`assets/films/data/hd`) | made by this project, see `assets/films/data/CREDITS.md` | own work |

## Measured stars (SKY-241): what is in them

- Kept: parallax at least 10 times its error (where `ruwe` is over 1.4, at least 20 times); every star to G 11.8, and to
  G 12.5 within 500 light-years; inside a cube of 16,384 light-years about the Sun. The 62,304 stars that `stars.bin`
  already holds (of 65,637; matched at epoch J2000 by place and brightness) are left out.
- Distance is 1 / parallax. The parallax zero point (Lindegren et al. 2021, about -0.02 mas) is not corrected: under 3 %
  at 3,000 light-years.
- V from G and BP-RP by Riello et al. 2021, table C.2 (median difference from HYG -0.009 mag, 68 % within 0.018). B-V
  from BP-RP by a polynomial fitted here on 57,938 stars that both catalogues hold (scatter 0.03).
- Absolute magnitude and colour take `ag_gspphot` and `ebpminrp_gspphot` out where Gaia gives them; 38 % of the stars
  have none and stay as seen through the dust.
- For 48,154 HYG stars that Gaia measured well (parallax over 20 times its error, ruwe under 1.4) the page uses Gaia's
  distance. Direction and brightness from the Sun stay the same.
- How far the set is complete, for an eye that sees to magnitude 6.5 (dust not counted): from a place 500 light-years from
  the Sun every star with absolute magnitude below 5.6 is held (99 % of what the eye sees), at 1,000 below 4.1 (98 %),
  at 1,500 below 3.2 (94 %), at 3,000 below 1.7 (81 %), at 5,000 below 0.6 (58 %). The shares are those of the naked-eye
  sky at the Sun. Bright stars without a good Gaia parallax and not in HYG are missing.
- Drawn as one long exposure, the same for HYG and Gaia: the light of a star on screen follows its flux to the power
  0.57, and bright stars also spread into a wider disc with a soft glow. The range is compressed, the order is kept: a
  brighter star is never drawn fainter. A star's light is a share of the frame, the same at every resolution. Stars are
  drawn to apparent magnitude 9.7 (middle and high device classes) or 8.8 (low class), about 1 less in a small frame,
  and to about 6.5 beside a sunlit body, as a camera exposed for it would. Colour is the black-body colour of B-V,
  stronger in bright stars, nearly neutral in faint ones. HYG itself is complete only to about magnitude 8 or 9, so
  near the Sun a low-class or metered device, which keeps HYG alone, shows fewer faint stars.
- On the middle and high classes the page loads Gaia's nodes at the Sun too (about 9 MB), unless the connection asks
  to save data or is 2g.
- The stand-in sky and the model stars of the disc give way from 3,000 light-years of the Sun and are back in full at
  6,000. The Milky Way's glow, its dust and everything farther stay a model.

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
- Stars between the measured ones (in the disc, beyond the reach of the measured stars) and faint galaxies beyond the catalogue: invented.
- Star surfaces, spots, granulation and coronae; Uranus's bands; the gas disc round Sagittarius A*.
- The cosmic background at the edge and dead ahead at very high speed: a Gaussian sky with the right statistics, in
  false colour, contrast far stronger than real.
- Exposure: the picture is dimmed near a bright body, as a camera would.
