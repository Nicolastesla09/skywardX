# SKY-227: cinema quality from real data and baked simulations

Owner's order (2026-12-29): size is no obstacle; make the films look like a Hollywood film or an AAA game, and scientific; then merge into `main`. Who planned and who coded: see `docs/HANDOFF.md`.

## Why the pictures stop short today
1. Every touch device is forced into the `low` tier (`player.js`, `lab.js`: `low = touch`), whatever its GPU.
2. The Earth is a 2K map: close shots are soft. The Moon is 2K. The sky is random points.
3. Shapes that should come from physics (tails, web, nebulae, supernova, granulation) are noise or painted.
4. No temporal accumulation, so volumes must use few steps and look noisy or blurred.

A phone cannot path-trace. The way to film quality in real time is to do the heavy work here, once, and ship the result: real maps, simulated volumes and particle histories, precomputed light. The phone only shows them.

## Rules
- Nothing invented where data exists. Each baked file has a script in `tools/films/`, a source line in `assets/films/data/CREDITS.md`, and a sentence on what is measured, simulated or chosen by eye.
- Films stay functions of film time (scrubbing exact), chapters, texts and story timing unchanged.
- Budgets: one file at most 20 MB; new assets at most 150 MB in all; one film loads at most 40 MB on a phone, 80 MB on a computer; GPU memory at most about 350 MB on a phone and 900 MB on a computer. `mobile/www` at most 180 MB.
- Show the film at once with the present light assets, then swap in the large ones with a soft cross-fade; if one fails to load, keep the light one.
- The present look is the floor: a moment that gets worse goes back.

## Contract between the packages (all in `assets/films/kit.js`, package A)
- `K.tier`: 0 weak phone, 1 good phone, 2 computer. `?tier=0|1|2` forces it; `?low` means 0. `build(low)` keeps its boolean (`tier === 0`); read `K.tier` for more.
- `K.map(name, opts)`: returns at once a `T.Texture` holding a small version and later the large one. Files `assets/films/data/hd/<name>_2k.webp`, `_4k.webp`, `_8k.webp`; picks by tier (0: 2k, 1: 4k, 2: 8k) and by the GPU's texture limit; anisotropy 8; `opts.linear` for data.
- `K.volume(name)`: promise of a `T.Data3DTexture` from `hd/<name>.vol.bin` with `<name>.vol.json` ({size, channels, scale, bias}). Uses `DecompressionStream`, with a plain-JS fallback.
- `S.dof = {focus, range, amount}`, `S.shutter` (motion blur amount), `S.grade = {lift, gamma, gain, sat}` are optional fields of what a film hands to `Camera.draw`.
- Volumes jitter their start by `K.jitter()` each frame; the camera accumulates.

## Packages
**A. Engine** (`kit.js`, `player.js`, tier part of `lab.js`, new `assets/films/hd.js` if useful)
- Tier by GPU name, memory and a short measured warm-up, remembered; steps down when slow, tries up again next visit.
- Temporal accumulation with reprojection by camera motion and neighbourhood clamping; reset on cut, scrub and resize. In a still or paused shot it converges to a clean picture.
- Energy-keeping bloom with a wide tail and a faint anamorphic part, ACES-like tone curve that keeps hue, fine grain, slight halation, depth of field for close shots, optional film bars none (phones need the space).
- `K.sky()`: the real sky from NASA's Deep Star Maps 2020 (stars plus Milky Way) as HDR-like maps, for scenes near the Sun.

**B. Earth and Moon** (`earth.js`, `globe.js`, `fx-earth.js`)
- NASA Blue Marble (two seasons), Black Marble night lights, LROC Moon: 2K/4K/8K. Relief normals at 8K from Terrain Tiles.
- Physical sky light: Rayleigh, Mie and ozone, precomputed; terminator reddening, blue limb, cloud shadows, sun glint with waves by wind, city lights under thin cloud.
- Past ages: the PALEOMAP heights dressed with surface detail taken from real satellite crops (desert, forest, tundra, ice, shelf sea) chosen by latitude, height and age, never flat noise.
- Close shots get real detail: an extra high-zoom crop where the camera goes low.

**C. Galaxies** (`collide.js`, `fx-collide.js`, `tools/films/bake-collide.py`)
- Bake a large run offline: two live or massive halos with friction as the present path has, 200k+ disc stars in cold discs with the published orientation, so that the long tails, bridge, shells and starburst come from the run. Replace the painted tails. Compressed key frames, smooth in between.
- Gas and dust as a second particle kind: dust darkens what lies behind it, star birth follows the density of gas.

**D. Universe** (`universe.js`, `fx-universe.js`, bake tools)
- First light: a Gaussian sky with the real angular power spectrum (CAMB, Planck 2018 values).
- Cosmic web: particle-mesh run from the same cosmology, stored as density volumes at several ages and marched as glowing gas with the galaxies on top.
- First stars: ionised bubbles from the same density field. Supernova: a simulated or well-modelled Rayleigh-Taylor volume. Black hole: ray-traced bending with the correct shadow size.

**E. Sun and one star** (`sun.js`, `fx-sun.js`, `assets/star-life-view.js`)
- Granulation from a baked convection run (looping), sunspots with penumbra filaments, prominences along computed magnetic loops, corona streamers from a potential field.
- Birth cloud, planetary nebula and thrown-off shells as baked volumes with shadowing inside the dust.

**F. Lab** (`cosmos-flight.js`, `ground.js`, `bent.js`, `dyson.js`)
- The sound-barrier shot at the true height, about 13 km, over real relief and colour of the Mojave.
- Drop on the Moon: real LROC and LOLA ground, correct Hapke-like brightness, sharp shadows, Earth in the sky with the real map. Black hole: beaming and redshift correct, finer disc.

## Check
Before/after pairs at the same moments, tier 1 and tier 2, portrait and landscape; black-frame test; exact scrubbing; frame cost measured as pass count, fill and memory (real phones cannot be measured here); node, browser and build tests; every film opened from `dist`.
