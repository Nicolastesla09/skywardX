/* SKY-180: everything on the page that belongs to chapter 2 alone (green Antarctica and the hollow Earth). The scenery
   itself is hollow-world.js and hollow-deep.js; this answers journey.js's questions the way scene-dino.js does. */
(function () {
  "use strict";
  const R = window.JourneyRouteHollow, H = window.JourneyHollow, W = window.JourneyWorld, U = W.U, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /* the reveal of the inner world: the gaze lifts a little from second 150 to 162 */
  R.chapter.camPitch = R.chapter.camPitch || ((t) => 0.1 * Math.max(0, Math.min(1, (t - 150) / 1.5, (162 - t) / 1.5)));
  const near = (s, at, reach) => clamp(1 - Math.abs(s - at) / reach, 0, 1);
  function make(env) {
    const { scene, Q, ship, falling } = env, world = new H.World(scene, Q);
    const lamp = (S) => H.light(S.t).lamp;   // also sets the light of that second, which the next draw would set anyway
    /* the curtain of the horseshoe, the one place the ship goes through water */
    const curtain = (s) => { const d = s - (R.S_TUBE - 6); return d < -40 || d > 90 ? 0 : d < 0 ? 1 + d / 40 : 1 - d / 90; };
    let card = null, drawn = "";
    return {
      sun: U.uSunDir.value, sunlit: () => clamp(1 - world.lampNow, 0, 1), low: 0.3,
      async build() {
        const B = window.JourneyBeasts;
        await Promise.all([world.build(), Promise.all([B.load("ship"), B.rig()]).then(([g, r]) => ship.model(g, r.ship))]);
        world.dress(falling);
      },
      land(S, time, sh, snap) { world.lampNow = lamp(S); world.update(S.s, S.t, time, sh, snap); return world.exposure; },
      events(S, time, sh, still) {
        const falls = near(S.s, R.S_LIP, 700), rough = R.chapter.danger(S.t) ? 0.22 : 0;
        return { shake: still ? 0 : rough, flash: 0, roar: falls * 0.6, quake: rough * 0.5 };
      },
      life() {},
      reset() { world.planted = -1e9; },
      lamp,
      hull: (S) => ({ soot: 0, damp: S.t > 100 && S.t < 135 ? clamp(Math.min((S.t - 100) / 4, (135 - S.t) / 15), 0, 1) : 0 }),
      glance: () => 0,
      rear: () => false,
      spray: (S, still) => curtain(S.s) * (still ? 0.3 : 0.85),
      glass: (S) => ({ wet: curtain(S.s) * 0.8, dirt: 0 }),
      heat: () => 0,
      pages(S, vi, num, alt) {
        const lang = vi ? "vi" : "en", id = R.sceneAt(S.t), c = R.CAPTIONS.filter((q) => S.t >= q.t).pop();
        return {
          trip: [vi ? "NAM CỰC XANH" : "GREEN ANTARCTICA", [[vi ? "Thời" : "Age", R.clockText(S.t, lang)], [vi ? "Đã bay" : "Flown", num(S.s / 1000, 1) + " km", S.s / R.S_END], [vi ? "Cách đáy" : "Above the floor", num(alt) + " m"]]],
          outside: [vi ? "BÊN NGOÀI" : "OUTSIDE", [[vi ? "Địa điểm" : "Place", R.TEXT.savedAt[id] ? R.TEXT.savedAt[id][lang] : vi ? "Rừng mưa" : "Rainforest"], [vi ? "Độ tin" : "Status", c ? R.BADGE[c.badge][lang] : "-"]]],
        };
      },
      cues: (sound) => [[106, () => sound.hit(sound.white, "lowpass", 2400, 300, 0.5, 1.6)], [139, () => sound.beep(330, 660, 0.08, 2.4, "sine")], [153, () => sound.beep(62, 90, 0.2, 3.5, "sine")]],
      wind: (fx) => fx.shake + fx.roar * 0.4,
      lighter: () => false,
      richer: () => false,
      /* the old map, held up for a few seconds over the coast it is said to show */
      overlay(S, lang, on) {
        card = card || document.getElementById("map-card");
        const show = on && S.t >= R.CARD.from && S.t < R.CARD.to;
        if (show && drawn !== lang) { drawn = lang; H.drawMap(card, lang); card.setAttribute("aria-label", R.TEXT.mapTitle[lang]); }
        card.classList.toggle("on", show);
      },
    };
  }
  window.JourneyScene = { R, make };
})();
