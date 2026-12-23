# Planet texture credits

Only the files listed here are shipped. All are resized/re-encoded to WebP 2048x1024 from the originals.

| File | Source | Author / credit | License |
|---|---|---|---|
| earth_day_2k.webp, earth_night_2k.webp, earth_brc_2k.webp (bump, roughness, clouds) | https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets (earth_atmos_4096, earth_lights_4096, earth_bump_roughness_clouds_4096) | Solar System Scope (solarsystemscope.com) | CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ |
| jupiter_2k.webp | Celestia `textures/hires/jupiter.jpg` (https://github.com/CelestiaProject/CelestiaContent) | 2018 Askaniy Anpilogov; NASA / JPL-Caltech / SSI / SwRI / MSSS / ASI / INAF / JIRAM / Bjorn Jonsson | CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ |
| saturn_2k.webp | Celestia `textures/hires/saturn.jpg` | 2019 Askaniy Anpilogov; NASA/JPL-Caltech/Bjorn Jonsson | CC BY 3.0 |
| neptune_2k.webp | Celestia `textures/medres/neptune.jpg` | 2026 ItzImcool; NASA / JPL | CC BY 4.0 |

The existing 1k textures used by the globe, dome and cockpit views are unchanged.

## Saturn's rings

| File | Source | Author / credit |
|---|---|---|
| saturn_rings_uvis.png (built by `tools/build-ring-profile.mjs`) | NASA PDS Ring-Moon Systems, Cassini UVIS stellar occultations of β Centauri, `COUVIS_8001` (https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/) | Cassini UVIS team; Colwell et al. 2010 |

Only the red channel is a measurement (optical depth of the rings by radius). The green (particle brightness) and blue (warmth) channels are tuned by eye to NASA pictures and are **not** measured.

## Celestia content (no explicit license file)

| File | Source | Credit |
|---|---|---|
| moon_2k.webp, moon_nrm_1k.webp | CelestiaContent `textures/hires/moon.jpg`, `textures/medres/moon-normal.png` | FarGetaNik / Bjorn Jonsson via CelestiaContent, derived from NASA / USGS data |
| mars_2k.webp, mars_nrm_1k.webp | `textures/hires/mars.jpg`, `textures/medres/mars-normal.png` | same |
| mercury_2k.webp, mercury_nrm_1k.webp | `textures/hires/mercury.jpg`, `textures/medres/mercury-normal.png` | same |

https://github.com/CelestiaProject/CelestiaContent. The repository carries no explicit license file for these images; they are used with the maintainers' and the user's approval and remain the property of their authors. Please open an issue if you are an author and want a change.

Venus (cloud deck), Uranus and all weather effects are generated procedurally in shaders. The existing 1k textures used by the globe, dome and cockpit views are unchanged.

The location picker (assets/location-map.js) reuses earth_day_2k.webp and earth_night_2k.webp as a flat world map; credit "Map © Solar System Scope (CC BY 4.0)" is shown on the map.
