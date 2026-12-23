# SKY-148: seven pictures without a clear licence

Checked 24/12/2026. Nothing here claims rights, and no picture was removed or replaced; the owner decides.

## Facts

- All seven come from [CelestiaContent](https://github.com/CelestiaProject/CelestiaContent) (`assets/planets/CREDITS.md`).
- Its [LICENSE.md](https://github.com/CelestiaProject/CelestiaContent/blob/master/LICENSE.md) licenses the *software* as
  GPL-2.0-or-later and refers to the [README](https://github.com/CelestiaProject/CelestiaContent/blob/master/README) or
  `.license` files for data. None of the seven files has a `.license` file, and
  [REUSE.toml](https://github.com/CelestiaProject/CelestiaContent/blob/master/REUSE.toml) does not cover `textures/`.
  `assets/planets/CREDITS.md` still says the repository has no licence file; that sentence is out of date in wording,
  but the conclusion for these seven is the same: **no licence statement**.
- The README describes how they were derived (FarGetaNik section), not on what terms they may be reused.

## Per picture

| Shipped file | What the README says | Proposed replacement (terms as stated by the publisher) |
|---|---|---|
| `moon_2k.webp` | Derived from an LRO map posted on the Celestial Matters forum, improved with the CGI Moon Kit | NASA SVS [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) colour map, credit "NASA's Scientific Visualization Studio"; or Solar System Scope [2k moon](https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_moon.jpg), CC BY 4.0 |
| `moon_nrm_1k.webp` | Normal map derived from a USGS DEM | Make our own normal map from the CGI Moon Kit elevation (LOLA) map on the same page |
| `mars_2k.webp` | USGS Viking map with MGS/Surveyor detail (msss.com) and a NASA Photojournal colour map | USGS [Viking colorized mosaic](https://astrogeology.usgs.gov/search/map/mars_viking_colorized_global_mosaic_232m), marked public domain; or Solar System Scope [Mars](https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_8k_mars.jpg), CC BY 4.0 |
| `mars_nrm_1k.webp` | Normal map derived from a USGS DEM | Make our own from the USGS [MOLA DEM](https://astrogeology.usgs.gov/search/map/mars_mgs_mola_dem_463m), marked CC0 |
| `mercury_2k.webp` | USGS colour map, gaps filled with a greyscale map | Solar System Scope [Mercury](https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_8k_mercury.jpg), CC BY 4.0 |
| `mercury_nrm_1k.webp` | USGS DEM, "details improved with a texture reposted by Kexitt" (origin of that texture not stated) | Make our own from the USGS [MESSENGER DEM](https://astrogeology.usgs.gov/search/map/mercury_messenger_global_dem_665m) (page lists no access constraint; asks for citation) |
| `saturn_ring_real.png` | Composite of data found on Björn Jónsson's site | Solar System Scope [Saturn ring](https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_8k_saturn_ring_alpha.png), CC BY 4.0, resampled to 1024x1 |

Simplest route: the four Solar System Scope files (moon, Mars, Mercury, ring) plus three normal maps generated from the
public elevation data. Solar System Scope is already credited for the Earth maps.

## Not verified

- The licence of each replacement was read from the linked page only (solarsystemscope.com refused the automated request,
  so its Wikimedia Commons file pages were used). Confirm at download time and record the exact file and date.
- Whether shipping the current seven is lawful in any country: **needs legal confirmation**.
- The existing 1k textures used by the globe, dome and cockpit views were outside this review; `CREDITS.md` does not
  list their source, which is worth a separate check.
