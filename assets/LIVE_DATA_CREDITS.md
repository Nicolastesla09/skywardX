# Live data and real-time models (orbit 3D)

Everything below is fetched lazily, only while a "live" entry is shown in the 3D orbit view, with a 12 s timeout, one in-flight request per endpoint and a 10 minute back-off after a failure. No API keys. When a request fails the app keeps the static, simulated look and shows "Không tải được dữ liệu thực — đang dùng hình mô phỏng" (Live data unavailable). Nothing is ever invented.

Labels in the UI:
- "🛰 dữ liệu thực / live data": Earth clouds and aurora, Sun regions and flare level, only while a live feed really delivered.
- "📐 mô hình theo mùa / seasonal model": positions and seasons computed from the ephemeris (Moon, Mars, Mercury, Venus, Jupiter, Saturn, Uranus, Neptune).

## Live endpoints

> Status: **unverified in browser**. The development sandbox cannot reach these hosts, so the request shape, CORS headers and JSON field names below come from documentation and memory. The parsing and the fall-back behaviour are covered by node unit tests and by Playwright runs against stubbed responses (`page.route` fixtures). Open the orbit view of Earth and of the Sun once in a real browser, confirm clouds, aurora and sunspots appear, then remove this note.

| Data | Endpoint | Cadence | Credit |
|---|---|---|---|
| Earth clouds (true colour, daily) | `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=<layer>&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=<w>&HEIGHT=<h>&FORMAT=image/jpeg&TIME=<YYYY-MM-DD>` with layers `VIIRS_NOAA20_CorrectedReflectance_TrueColor`, then `VIIRS_SNPP_...`, then `MODIS_Terra_...` | TTL 3 h for today, past days are immutable; at most one image per 30 s while time-travelling | NASA GIBS / ESDIS, NASA LANCE |
| Aurora oval | `https://services.swpc.noaa.gov/json/ovation_aurora_latest.json` | TTL 15 min, only within 3 h of now | NOAA SWPC OVATION Prime |
| Planetary Kp | `https://services.swpc.noaa.gov/json/planetary_k_index_1m.json` (fallback `/products/noaa-planetary-k-index.json`) | TTL 10 min | NOAA SWPC |
| Solar flare level | `https://services.swpc.noaa.gov/json/goes/primary/xrays-6-hour.json` | TTL 10 min | NOAA SWPC / GOES |
| Sunspot regions | `https://services.swpc.noaa.gov/json/solar_regions.json` | TTL 6 h | NOAA SWPC |
| Solar-cycle index (caption only) | `https://services.swpc.noaa.gov/json/solar-cycle/observed-solar-cycle-indices.json` | TTL 24 h | NOAA SWPC |
| Sun image | `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_512_HMIIC.jpg` (plain `<img>`, never a texture) | browser cache | Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams |

How the cloud layer is built: the daily image is compared on the CPU with the static day map. A pixel counts as cloud when it is brighter than the land or ocean beneath it and has low colour saturation; pixels without data (swath gaps, black) fall back to yesterday's pass, then to the static clouds. Snow, sun glint and bright desert can be mistaken for cloud at the margins.

Acknowledgement text required by NASA GIBS: "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS)." NASA imagery carries no copyright restriction. NOAA SWPC products are US Government works (public domain); credit "NOAA Space Weather Prediction Center".

## Ephemeris and models (no network)

- Astronomy Engine (MIT), vendored in `assets/vendor/`: rotation axis and spin (`RotationAxis`), Sun and planet vectors, Galilean moons (`JupiterMoons`), Moon (`GeoMoonState`, `Libration`, `Illumination`).
- Earth rotation uses Greenwich apparent sidereal time, not the IAU W value, so the subsolar longitude matches the almanac.
- IAU WGCCRE report (Archinal et al. 2018): pole directions and rotation rates. Texture prime meridians: Earth, Moon and Mars were checked against the shipped maps; Mercury is approximate; Jupiter, Saturn and Neptune textures have arbitrary longitudes, so feature longitudes there are labelled approximate.
- Mars seasons: solar longitude Ls by Allison & McEwen (2000), checked against Ls = 38.8 on 2026-12-21. Polar-cap edges and the aphelion cloud belt are a coarse table after MGS TES / MOC cap-recession work (Piqueux et al. 2015); the dust-storm season (Ls 180-330) is shown as "likely", never as an observed storm.
- Moons other than the Moon and the Galilean moons (Mars, Saturn) have no ephemeris in Astronomy Engine and are drawn in the real equatorial plane at illustrative positions. Moon distances are compressed to keep the view readable; directions and phases are real.

## Spacecraft and observatories (WP7)

| Data | Source | Cadence | Credit |
|---|---|---|---|
| Satellite orbital elements (ISS, Tiangong, Hubble, Fermi, Chandra, XMM-Newton, TESS) | `https://celestrak.org/NORAD/elements/gp.php?CATNR=<id>&FORMAT=TLE` (CelesTrak GP, TLE format) | On demand only (craft layer on, or a craft card opened); never at startup. Cached 6 h in `skyward_tle_v1`; after a network or 403/429 failure no retry for 24 h (`skyward_tle_block_v1`). Fetches are sequential, 1.5 s apart. | CelesTrak (T.S. Kelso) |

Status: **unverified in browser** (CORS of celestrak.org was not tested from a real browser; the fetch fails silently and the app falls back to the cache, then to a two-body + J2 Kepler estimate labelled "approximate"). No fallback TLE is embedded because none could be fetched from an allowed host; an embedded TLE must be a real, dated record.

- Propagation: satellite.js 5.0.0 (MIT, SGP4/SDP4), vendored in `assets/vendor/satellite.min.js` with `LICENSE-satellite.js.txt`; npm tarball integrity verified against the registry.
- L2 (JWST, Euclid, Gaia), Voyager, New Horizons, Parker: mean elements / linear extrapolation from memory, marked approximate in `assets/spacecraft.js`. Halo orbits are illustrative.
- Observatory coordinates and mission facts are approximate reference values.

## Not used

- matteason/live-cloud-maps (CC BY-NC-SA, EUMETSAT derived): not shipped. Add only if the owner confirms non-commercial use and verifies the URL and licence.
