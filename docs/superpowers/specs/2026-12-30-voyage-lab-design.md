# Voyage: one ship, from Earth to the edge of the map (approved by the owner 2026-12-30)

Owner's request, 2026-12-30: a travel laboratory. One ship with a cockpit flies from Earth to the regions of the existing cosmos map. Made for people who travel alone and leave the PC running for a day or a year. The journey continues between phone and computer. The app stays smooth however much data it has. Is a rewrite in Rust needed?

## What exists (checked in the code)
- `starflight.html`: a flying cockpit, chase view, map, autopilot, jump, scan, voice. Destinations: Earth, 4 other Solar System bodies, nearby stars, the nebulae.
- It cannot go on for a year: the save is in `sessionStorage` (gone when the tab closes), a position beyond 1e8 light-years is refused, and one double-precision position in light-years steps by 34 km at the galactic centre and by 7e7 km at the edge.
- `assets/cosmic-map.js`: 7 levels from Earth to the observable universe, 84 places in the six levels that list them, plus the Solar System.
- Worker and D1: Google sign-in, sessions, account deletion. Nothing stores a journey. On the live site (2026-12-30) `/api/session` reports sign-in ready and `/api/auth/google/start` redirects to Google; a whole sign-in with an account was not tried, on the web or in the Android app.
- Phone package 142 MB, of which films 94 MB.

## Approaches
1. Extend Starflight and feed it the cosmos map. **Recommended**: cockpit, controls and flight tests exist; the work goes into the journey.
2. Put a cockpit into the cosmos map inside `index.html`. One place fewer to open, but it loads the largest file of the app for a scene that must run for days.
3. New native engine (Rust with Bevy, or Godot). Best ceiling on a PC, but every scene, language and test is written again and web and phone get a second code base.

## The journey
- Lab card "Du hành / Voyage" opens Starflight. No second cockpit.
- Three ways to travel, always named on screen:
  - **Real voyage.** Constant 1 g, half the way speeding up, half slowing down. Computed on the clock, so the ship is under way while the device is off. Ship time: Moon 3.5 h, Mars at its closest 2.1 days, Jupiter 5.9 days, Neptune 15 days, Proxima 3.5 years, galactic centre 20 years. Aberration, Doppler shift and both clocks (ship, Earth) come from the relativity already in `physics-core.js`. The engine is the one invention, and the page says so.
  - **Cruise.** The same road compressed to a time the traveller picks (10 minutes, 1 hour, a night). Labelled as compressed. Beyond 4 million light-years it still works, with the note that the expansion of space is left out.
  - **Jump.** As now. Labelled as fiction. The real voyage stops at 4 million light-years: farther out, expansion makes the simple formula wrong.
- Space is mostly empty, so a long flight needs events that are true: crossing the orbit of Neptune, the heliopause, the point where the Sun becomes an ordinary star, the hour a star has visibly moved. A log keeps them, with the traveller's own notes and pictures.
- Position = anchor (nearest map place) + local offset in metres, both double. Error stays below a metre near any place.

## Long watch
- Observation mode: 30 frames a second, interface fades, slow drift against burn-in, screen kept awake (`comfort.js` already does it), quality falls before the fan rises.
- Nothing is lost if the browser suspends the tab: the position comes from the clock.
- Check: 8 hours of simulated running with flat memory, plus a real overnight run on the owner's PC.

## Phone to computer
- The save is small (a few KB): course, departure time, orientation, ship, visited places, log. Because motion follows the clock, it is written only when something changes, not every second.
- Signed in: `GET/PUT /api/voyage`, one row per user in D1, version number checked on write. Two devices: visited places and log are merged; the newest course wins by server time; one device holds the helm, the other watches and can take it.
- Not signed in: a six-character code, valid for ten minutes, one use, rate limited. No email needed. Also export to a file.
- Local first: works offline, sends when the network returns.
- Deleting the account deletes the voyage; the privacy page says what is stored; entitlements are untouched.
- Later, if wanted: phone as controller for the PC (Durable Objects).

## Data
- Smooth services do not hold thousands of videos in the app. They keep them on a server and the device fetches seconds of the part on screen, at a quality that fits, and forgets it again.
- Here: (a) scenes are computed on the GPU, so the road needs no video at all; (b) large data is cut into tiles by region and level of detail, fetched ahead along the course, kept in a cache with a ceiling; (c) films and voices become packs downloaded on demand or in advance for offline use.
- Measured on the live site: a request for the first 100 bytes of a `.bin` file came back whole (200, not 206). So on Pages the data must be cut into small files beforehand; reading a slice of one large file needs R2 or a route of our own.
- Host: Cloudflare Pages takes files up to 25 MiB and 20,000 files on the free plan; larger packs go to R2 (egress free, 10 GB free storage, then paid) instead of into git, whose history is already 210 MB.
- Catalogue first (today's nearby stars), then a Gaia subset in an octree; the screen draws the nearest part, never the whole.

## Rust
- No rewrite. The GPU draws the picture whatever the language, and Rust does not make a video or texture smaller.
- Rust compiled to WebAssembly for single heavy parts, after a measurement shows JavaScript is the limit: decoding star tiles, N-body.
- WebGPU as a separate later step; it also needs a newer three.js than r149.
- A desktop program (Tauri, small Rust shell around the same pages) if a PC icon, full screen at start-up and offline packs are wanted. It does not make drawing faster.

## Order
1. **V1 The road**: anchors, all map places, real voyage, cruise, lasting save, log, lab card. Save format fixed here because V2 depends on it.
2. **V2 Sync**: server route, code, merge, helm, tests with two browsers.
3. **V3 Long watch**: observation mode, events, soak test.
4. **V4 Streaming**: tiles, packs, a phone app without the 94 MB of films inside.
5. **V5 Optional**: desktop program, phone as controller, WebGPU.
Each step is tested and merged on its own. V1 starts after SKY-229.

## What can go wrong
- Boredom. A real trip is empty for days. If the true events and the cockpit are not enough, cruise becomes the default; V1 shows which.
- Heat and power on a machine left on: measured in V3, not assumed.
- Copying a save between accounts or guessing a code: short life, one use, rate limit.
- Streaming breaks offline use unless packs can be downloaded beforehand.
