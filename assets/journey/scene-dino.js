/* SKY-180: everything on the page that belongs to chapter 1 alone. journey.js asks this object and never asks which
   chapter it is; scene-hollow.js answers the same questions for chapter 2. */
(function () {
  "use strict";
  const R = window.JourneyRoute, W = window.JourneyWorld, U = W.U, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function make(env) {
    const { scene, Q, ship } = env, world = new W.World(scene, Q), doom = new window.JourneyDoom.Doom(scene, Q), beasts = new window.JourneyBeasts.Beasts(scene, Q.low);
    doom.rocks(world.forest.mat);
    for (const set of world.forest.sets) for (const l of set) l.m.layers.set(1);
    world.forest.rock.m.layers.set(1);
    return {
      sun: W.SUN, sunlit: () => clamp(1 - U.uSmoke.value * 1.4, 0, 1), low: 0.3, rearY: 46,
      async build() {
        const B = window.JourneyBeasts, F = world.forest;
        const trees = ["conifer", "palm", "broadleaf"].flatMap((k) => [B.load(k).then((g) => F.model(k, 0, g)), B.load(k + "_low").then((g) => F.model(k, 1, g))]);
        await Promise.all([beasts.build(), Promise.all([B.load("ship"), B.rig()]).then(([g, r]) => ship.model(g, r.ship)), B.load("rock1").then((g) => F.model("rock", 0, g)), ...trees]);
        for (const k of Object.values(beasts.kinds)) { k.near.m.layers.set(1); k.far.m.layers.set(1); }
      },
      /* the land and the light; returns the exposure: the eye opens in the dark */
      land(S, time, sh, snap) { world.update(S.s, S.t, time, snap); world.sky.position.set(0, 0, 0); return R.curve([[60, 1], [90, 1.08], [120, 1.45], [152, 1.4], [165, 1.3]], S.t); },
      events: (S, time, sh, still) => doom.update(S.t, time, sh, S, still),
      life: (S, time, sh) => beasts.update(S.t, time, sh),
      reset() { world.forest.at = -1e9; },
      lamp: () => 0,
      hull: (S) => ({ soot: clamp((S.t - 80) / 80, 0, 1), damp: S.caught || S.gap < 70 ? 1 : clamp((S.t - 150) / 8, 0, 1) }),
      /* a moment to look back at the sea, when nobody is steering */
      glance: (S) => (S.t > 128 && S.t < 133.8 && S.idle > 2 ? Math.min(1, Math.min(S.t - 128, 133.8 - S.t) / 0.9) : 0),
      rear: (S) => S.wave !== null && S.gap < 1000 && S.t < 160,
      spray: (S, still) => (S.wave === null ? 0 : clamp((175 - S.gap) / 90, 0, still ? 0.35 : 0.9)),
      glass: (S) => ({ wet: S.gap < 90 ? 0.8 : 0, dirt: clamp((S.t - 78) / 90, 0, 0.5) }),
      heat: () => 0.3 * U.uFire.value,
      /* the two cabin pages that speak of this chapter */
      pages(S, vi, num, alt) {
        return {
          trip: [vi ? "HÀNH TRÌNH 66 TRIỆU NĂM" : "66 MILLION YEARS AGO", [[vi ? "Giờ hôm đó" : "Time that day", R.clockText(S.t, vi ? "vi" : "en")], [vi ? "Đã bay" : "Flown", num(S.s / 1000, 1) + " km", S.s / R.S_END], S.wave === null ? [vi ? "Sóng phía sau" : "Wave behind", "-"] : [vi ? "Sóng phía sau" : "Wave behind", num(S.gap) + " m", clamp(1 - (S.gap - 45) / 800, 0, 1)], [vi ? "Độ cao" : "Height", num(alt) + " m"]]],
          outside: [vi ? "BÊN NGOÀI" : "OUTSIDE", [[vi ? "Khói" : "Smoke", num(U.uSmoke.value * 100) + " %", U.uSmoke.value], [vi ? "Lửa" : "Fire", num(U.uFire.value * 100) + " %", U.uFire.value], [vi ? "Địa điểm" : "Place", vi ? "Bờ Vịnh" : "Gulf coast"]]],
        };
      },
      /* sounds that come once, at their second */
      cues: (sound) => [[R.IMPACT, () => sound.hit(sound.brown, "lowpass", 180, 30, 0.35, 5)], [R.SHOCK, () => sound.boom("earth", 300, 1.1)], [R.BLAST, () => sound.boom("earth", 100, 1.4)]],
      wind: (fx) => fx.shake,
      /* when a machine is slow: fewer trees; false when there is nothing more to give */
      lighter() { if (world.density <= 0.55) return false; world.density -= 0.2; world.forest.at = -1e9; return true; },
      richer() { if (world.density >= 1) return false; world.density = Math.min(1, world.density + 0.1); return true; },
    };
  }
  window.JourneyScene = { R, make };
})();
