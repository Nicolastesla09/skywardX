# SKY-225 / SKY-226 — Life-cycle films: rebuild the scenes, tell the story, put them in the Lab

Owner request (2026-12-29): the life-cycle clips (universe, Earth, Sun, galaxies) are scattered and hard to find; put them in the
Lab and in the Tools; they look sketchy, make them beautiful, with Blender and/or three.js, and with content grounded in astronomy books.
The owner chose who plans and who codes for this work; see docs/HANDOFF.md.

## What is wrong today (frames taken every ~12 s of all four films at 560x315)

| Film | Findings |
|---|---|
| all | Captions, clock, badge and bar sit on the left half of the picture, on top of the subject. No voice. 1-2 sentences a chapter. |
| Sun | Cloud = flat two-colour noise. Disc is a smooth smear, no rings or infall. Sun's face is a yellow noise ball: no loops, no active regions. Red giant = the same ball, larger. **Black picture at 1:53** (helium burning). Nebula is blurry and blocky (gas buffer at 34-45 % size). |
| Earth | Lava planet reads as marble veins. Theia never seen as a planet; the blow is a flash and dots. Snowball is a white, over-exposed ball. Sun glint is a hard white blob. Asteroid strike is one bright spot. |
| Universe | Inflation, furnace and fog are the same smoke in three colours. Dark ages and 1-3 billion years are nearly empty. First stars = out-of-focus dots. No filaments in the "cosmic web". The last 30 s are black. Nothing after the last star. |
| Galaxies | Galaxies are small and dim in frame; no dust lanes; long stretches of near-black; the view from the Sun's place is dark. |

## Decision

- **three.js in real time** stays the delivery form: every frame is a function of film time, so the bar can be dragged, the hand can turn
  the camera, and the four films weigh < 100 kB of code. Pre-rendered video would lose all of that and cost ~100 MB.
- **Blender (bpy 5.3, headless) for what shaders do badly**: rocks, planetesimals, planet fragments and the Chicxulub asteroid: sculpted,
  decimated, normals and occlusion baked, exported as small files. Script kept in `tools/blender/` so that anyone can rebuild them.
- **Numbers baked offline** (numpy) where a volume must have real structure: cosmic web density, nebula shells.

## Rules for every scene

1. Nothing sits in the lower third: captions live there. Subject centre at 40-45 % of the height, in portrait and landscape.
2. No frame is empty or black except the marked fades (< 1.2 s) and the very end of the universe.
3. Three depths in each shot: something near (rock, limb, gas), the subject, and a far background. The camera always moves, slowly.
4. Light has one source and a reason. Exposure keeps detail in the brightest area: no flat white.
5. `S.frame(t, cam, view, s)`: `t` = film time (state of the story), `s` = seconds of real time for boiling, flowing, turning.
   With the voice on, film time runs slower than real time, and the picture must stay alive. `s` missing means `s = t`.
6. Published science stays: `SkyDeep.sunAt`, PALEOMAP land, `cosmic-history`, the merger orbit. What is invented is labelled hyp/mod as today.
7. Phone budget (low mode): at most ~28 volume steps, 60 k points, 80 draw calls, 25 MB of textures on the GPU. New files < 3 MB in all.
8. Chapters keep their order and number (the story is matched by index), except the two new chapters at the end of the universe.

## Shot list

### Sun (`assets/films/sun.js`, new `fx-sun.js`)
1. Cold cloud: dark dust pillars against glowing gas (Eagle nebula mood), warped multi-scale detail, a few young stars inside, slow glide past a near wisp.
2. Protostar: streams of gas falling onto a flared disc with a dark middle plane, hourglass cavity, jets with knots and bow shocks (HH 212).
3. The Sun lights up: rings and gaps like HL Tauri, a planet with its wake in each gap, tumbling planetesimals close to the camera.
4. Today: SDO look: grains, bright active regions with arcades of plasma loops, dark filaments, spicules at the limb, streamers; one flare with a loop that lets go.
5. Growing brighter: Earth dries: sea level drops, salt flats, clouds thicken and then go, haze leaks away on the day side.
6. Red giant: few huge convection cells and lumpy edge (Betelgeuse simulations), shed gas shells; Mercury and Venus go in with a wake and a flare; **one shot from beside a scorched, glowing Earth with the giant filling the sky**.
7. Burning helium: no black frame: cut into the star, small white-hot core, flash travelling outwards, the shell shrinking.
8. Planetary nebula: Helix/Ring structure: blue-green inside, red-orange rim made of radial knots with tails, faint older shells; sharp.
9. White dwarf: Earth-sized, blue-white cooling to ember, nebula thinning away, a remaining frozen planet passes in front.

### Earth (`earth.js`, `globe.js`, new `fx-earth.js`, Blender assets)
1. Disc of dust with real rocks tumbling near the camera, pebbles streaming past. 2. Growth: magma sea with drifting dark crust plates, impacts with glowing craters and arcs of ejecta.
3. Theia: seen coming as a planet, contact, shock running round the globe, plume and fragments, ring of debris, moonlets, the Moon.
4. First crust: huge Moon in the sky, cracks, volcano plumes. 5. Rain and seas: storm decks with lightning, basins filling.
6. First life: orange haze, green shallow seas. 7. Oxygen: haze clears to blue, rust-red seas along the coasts. 8. Snowball: blue cracks, dirty ice, thin open water, exposure down.
9-11. Cambrian to dinosaurs: softer sun glint, cloud shadows, better air glow. 12. Asteroid: the Blender rock from close by, entry trail, flash, ejecta curtain, ring of fires, dust veil closing.
13-15. Mammals, ice sheets with thickness, today: low pass over the night side with city lights and aurora, sunrise at the end.

### Universe (`universe.js`, new `fx-universe.js`)
1. Before: near-black, trembling foam. 2. Inflation: ripples in space stretched from tiny to enormous. 3. Furnace: particles meeting and joining into helium nuclei in a glowing sea that changes colour with temperature.
4. Light breaks free: fog clears, we stand inside the glowing sphere of the first light. 5. Dark ages: faint indigo threads slowly gathering. 6. First stars: a few huge blue stars, bubbles of clear gas growing around them, one explosion.
7. Cosmic web: real filaments of gas with galaxies at the knots, flight along one thread. 8. Cities: a rich cluster with different kinds of galaxies and lensed arcs. 9. Today: down to the Milky Way.
10. Drifting apart: neighbours redden and fade one by one. 11. Last stars: a red dwarf close up, flaring, then going out.
12. **New: black holes only** (hyp): a lone hole, faint ring, shrinking over unimaginable time, last flash. 13. **New: silence** (hyp): almost nothing, one photon crossing; the film ends on a returning point of light = "you are here" at 13.8 billion years.

### Galaxies (`collide.js`)
Larger in frame, dust lanes and pink nurseries, brighter tails, sky view over a lit landscape, starburst at the merger, close shot of the two black holes with ripples, shells round the final elliptical.

## Story and player (SKY-226)
- `assets/films/stories.js`: 4-7 spoken sentences for each chapter, vi and en, with the book each idea comes from.
- The player uses the Lab's caption style and `LabNarration` engine; with the voice on, film time follows the sentences.
- Lab menu gets a second group, "Vòng đời", with the four films and the star life; the films' menu and Back lead to the Lab.
- Tools in the app: a "Vòng đời" group with the same entries, 7 languages. The old "🎬 Phim" button stays and opens the same list.

## Check
Contact sheets at 12-16 moments a film, before/after; black-frame test (mean brightness) in e2e; node tests; `mobile` build under 50 MB.
