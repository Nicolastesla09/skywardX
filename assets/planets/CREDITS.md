# Planet texture credits

The following WebP maps are resized or re-encoded to 2048×1024 from the originals.

| File | Source | Author / credit | License |
|---|---|---|---|
| earth_day_2k.webp, earth_night_2k.webp, earth_brc_2k.webp (bump, roughness, clouds) | https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets (earth_atmos_4096, earth_lights_4096, earth_bump_roughness_clouds_4096) | Solar System Scope (solarsystemscope.com) | CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ |
| jupiter_2k.webp | Celestia `textures/hires/jupiter.jpg` (https://github.com/CelestiaProject/CelestiaContent) | 2018 Askaniy Anpilogov; NASA / JPL-Caltech / SSI / SwRI / MSSS / ASI / INAF / JIRAM / Bjorn Jonsson | CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ |
| saturn_2k.webp | Celestia `textures/hires/saturn.jpg` | 2019 Askaniy Anpilogov; NASA/JPL-Caltech/Bjorn Jonsson | CC BY 3.0 |
| neptune_2k.webp | Celestia `textures/medres/neptune.jpg` | 2026 ItzImcool; NASA / JPL | CC BY 4.0 |

The existing 1k textures used by the globe, dome and cockpit views are unchanged.

## Pluto and Charon (New Horizons, July 2015)

| File | Source | Credit |
|---|---|---|
| pluto_2k.webp | NASA Pluto Global Color Map | Pluto: NASA/JHUAPL/SwRI, New Horizons global color map, colours muted by SkywardX |
| charon_1k.webp | USGS Charon New Horizons Global Mosaic 300 m (July 2017) | Charon: NASA/JHUAPL/SwRI/USGS, global mosaic 300 m (2017), pole tint by SkywardX |

Longitude 0 is in the middle of both maps. South of about 30-38 degrees nothing was ever photographed (polar night during the flyby): that part is a plain, featureless tone. Scripts: `tools/models/`.

## Saturn's rings

| File | Source | Author / credit |
|---|---|---|
| saturn_rings_uvis.png (built by `tools/build-ring-profile.mjs`) | NASA PDS Ring-Moon Systems, Cassini UVIS stellar occultations of β Centauri, `COUVIS_8001` (https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/) | Cassini UVIS team; Colwell et al. 2010 |

Only the red channel is a measurement (optical depth of the rings by radius). The green (particle brightness) and blue (warmth) channels are tuned by eye to NASA pictures and are **not** measured.

## Moon, Mars and Mercury

Colour maps © [Solar System Scope](https://www.solarsystemscope.com/textures/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Original 2048×1024 JPEGs, renamed only.

The 1024×512 normal maps are adaptations by SkywardX of the shape models below, also under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). SkywardX evaluated the spherical harmonics at pixel centres and converted surface slopes to tangent-space normals. Lighting exaggerates relief for visibility.

| Colour file and original | Normal file | Shape model and author |
|---|---|---|
| [moon_2k.jpg](https://www.solarsystemscope.com/textures/download/2k_moon.jpg) | moon_nrm_1k.png | [Shape of the Moon, LOLA](https://doi.org/10.5281/zenodo.10820774), Mark A. Wieczorek |
| [mars_2k.jpg](https://www.solarsystemscope.com/textures/download/2k_mars.jpg) | mars_nrm_1k.png | [Shape of Mars, MOLA](https://doi.org/10.5281/zenodo.10820719), Mark A. Wieczorek |
| [mercury_2k.jpg](https://www.solarsystemscope.com/textures/download/2k_mercury.jpg) | mercury_nrm_1k.png | [Shape of Mercury](https://doi.org/10.5281/zenodo.10809345), Julia Maia |

Venus (cloud deck), Uranus and all weather effects are generated procedurally in shaders. The existing 1k textures used by the globe, dome and cockpit views are unchanged.

The location picker (assets/location-map.js) reuses earth_day_2k.webp and earth_night_2k.webp as a flat world map; credit "Map © Solar System Scope (CC BY 4.0)" is shown on the map.
