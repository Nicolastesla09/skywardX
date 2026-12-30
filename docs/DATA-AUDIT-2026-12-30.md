# Astronomy data audit, 30 December 2026

Question from the owner: are the nebulae, constellations, galaxies, moons and orbits complete and based on the newest data, and can the app update itself when NASA and others publish?

Method: the app's data files were compared with the sources on the same day: JPL Horizons and SBDB, JPL satellite tables, NASA Exoplanet Archive, OpenNGC, Local Volume Database.

## Result

| Group | In the app | At the source | Verdict |
|---|---|---|---|
| Planets | Astronomy Engine | JPL | good |
| Dwarf planets (6) | elements of epoch JD 2461200.5 | the same at JPL today | current |
| Asteroids, Trojans, trans-Neptunian | 17,413 brightest orbits, same epoch | about 1.6 million | current, enough for a map |
| Near-Earth asteroids | none in the map | 43,544 | **missing** (Apophis and others) |
| Comets, interstellar visitors | none | 4,099 comets; 1I, 2I, 3I | **missing** |
| Moons, number | 20 (and ours) | 2 + 115 + 293 + 29 + 16, and 5 of Pluto | large ones all there; middle ones missing |
| Moons, position | 4 of 20 exact | Horizons | **wrong for 14**, see below |
| Exoplanets | 14 cards | 6,488 | **thin**; 217 lie within 15 parsecs |
| Constellations | 88 of 88, with figures | 88 | complete |
| Messier, Caldwell | 110 of 110; 109 of 109 | | complete |
| Nebulae (bright, reflection, remnants) | 94 | 301 in OpenNGC | famous ones there; 4 named ones without a card of their own |
| Planetary nebulae | 42 | 130 | 6 named ones missing |
| Star clusters | 182 | 871 | 14 globulars brighter than magnitude 10 missing |
| Galaxies | 114 with a card, 10,792 as points | Local Volume Database unchanged | current; 27 named ones without a card |
| Spacecraft near Earth | live orbits on Android only | CelesTrak | website shows approximate places |

One plain mistake, found with M71 (NGC 6838, shown as 6839): 14 objects carried a duplicate number instead of their own (M47, M69, M71, M76, NGC 2903, NGC 4214 and others). Their places in the sky are right. Because of it a few galaxies were first counted here as missing. Corrected on 30 December 2026 in the catalogue and in the tool that makes it.

## Moons against JPL Horizons, 30 December 2026, 12:00

The app says "illustrative phase" for these, but a moon in the wrong place is wrong.

| Moon | Off along the orbit | Orbit plane off |
|---|---|---|
| Io, Europa, Ganymede, Callisto | 0.0° | 0.0° |
| Charon | 1.5° | 0.1° |
| Titan | 4.0° (by chance) | 0.4° |
| Phobos, Deimos | 146°, 103° | 1.1°, 2.7° |
| Mimas, Enceladus, Tethys, Dione, Rhea | 117° to 179° | 0° to 1.6° |
| Iapetus | 83° | 15.8° |
| Miranda, Ariel, Umbriel, Titania, Oberon | 23° to 172° | 0° to 4.4° |
| Triton | 118° | 22.7° |

## Repair, in order of value
1. Moons from orbits fitted to JPL Horizons (offline, a few KB), 1950 to 2050, checked to under 1 degree; add the roughly twenty missing ones larger than 20 km (Proteus, Nereid, Hyperion, Phoebe, Janus, Amalthea, Himalia, Puck and others).
2. Comets and interstellar visitors, near-Earth asteroids with a name or a close pass.
3. Exoplanets within 15 parsecs and the famous ones, from the archive.
4. Named nebulae, clusters and galaxies that have no card; M71's number.

## Updating by itself
- **Numbers** (orbits, moons, exoplanets, close passes, spacecraft): a daily job on GitHub fetches them, runs range checks and the tests, and publishes one small versioned data file that the website and the Android app read. If a check fails, the last good file stays.
- **News**: the job collects titles and links from NASA, ESA and JPL into the feed the app already has (`assets/news.json`), with the source and date. A short text of our own in Vietnamese and English needs a person's yes before it goes out.
- **New pictures, films, models, new kinds of object**: not by itself. They need licences, checking and design.
