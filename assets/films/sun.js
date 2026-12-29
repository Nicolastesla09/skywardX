/* SKY-174: the Sun's life. Size, light and colour come from SkyDeep.sunAt (Schröder & Smith 2008). From the red giant on, lengths are in AU at their true scale;
   the cloud, the disc and the nebula are not to scale. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, D = window.SkyDeep, { ease, key, mix } = K, L = (vi, en) => ({ vi, en });
  /* film second -> age of the Sun, billion years */
  const AGE = [[0, -0.0012], [18, -0.0002], [30, 0], [44, 0.012], [52, 0.05], [60, 4.567], [70, 4.567], [82, 10.6], [92, 11.95], [104, 12.167], [109, 12.2], [113, 12.28], [118, 12.33], [121, 12.366], [134, 12.374], [146, 14], [156, 20]];
  const age = (t) => { for (let i = 1; i < AGE.length; i++) if (t <= AGE[i][0]) { const a = AGE[i - 1], b = AGE[i]; let f = K.clamp((t - a[0]) / (b[0] - a[0]), 0, 1); if (a[1] > 11 && b[1] < 12.168 && b[1] > 12.1) f = 1 - Math.pow(1 - f, 2.2); return mix(a[1], b[1], f); } return 20; };
  const CH = [
    [0, L("Đám mây khí lạnh", "A cold cloud of gas"), L("Một góc đám mây hydro và bụi, chỉ khoảng 10 độ trên độ không tuyệt đối, bắt đầu sụp lại vì chính sức nặng của nó.", "Part of a cloud of hydrogen and dust, only about 10 degrees above absolute zero, starts to fall together under its own weight."), "mod"],
    [17, L("Tiền sao", "Protostar"), L("Khí xoáy lại thành một đĩa dẹt. Lõi nóng dần và phun hai luồng khí ra hai cực.", "The gas swirls into a flat disc. The core heats up and throws two jets out of its poles."), "mod"],
    [30, L("Mặt Trời bừng sáng", "The Sun lights up"), L("Đĩa bụi quanh Mặt Trời non trẻ. Các hành tinh lớn lên và quét những rãnh trống trong đĩa.", "A disc of dust around the young Sun. The growing planets sweep gaps in it."), "mod"],
    [58, L("Hôm nay", "Today"), L("Mỗi giây Mặt Trời biến khoảng 600 triệu tấn hydro thành heli. Nó mới đi được gần nửa cuộc đời.", "Every second the Sun turns about 600 million tonnes of hydrogen into helium. It is not yet halfway through its life."), "obs"],
    [71, L("Sáng dần lên", "Growing brighter"), L("Cứ một tỷ năm Mặt Trời sáng thêm khoảng 10%. Trong một đến hai tỷ năm nữa, biển trên Trái Đất có thể bốc hơi hết.", "The Sun brightens by about 10% every billion years. In one to two billion years the Earth's seas may boil away."), "mod"],
    [84, L("Sao khổng lồ đỏ", "Red giant"), L("Lõi hết hydro. Lớp vỏ phình ra hơn 200 lần, nuốt Sao Thủy và Sao Kim. Trái Đất rất có thể cũng bị nuốt, nhưng chưa chắc.", "The core runs out of hydrogen. The outer layers swell more than 200 times and swallow Mercury and Venus. Earth very likely follows, but this is not certain."), "mod"],
    [105, L("Đốt heli", "Burning helium"), L("Lõi đủ nóng để đốt heli. Mặt Trời co lại một thời gian ngắn, rồi phình lên lần cuối.", "The core is now hot enough to burn helium. The Sun shrinks for a short while, then swells one last time."), "mod"],
    [119, L("Tinh vân hành tinh", "Planetary nebula"), L("Lớp vỏ bị thổi ra không gian và phát sáng vài chục nghìn năm. Mặt Trời mất gần nửa khối lượng.", "The outer layers are blown into space and glow for some tens of thousands of years. The Sun loses almost half its mass."), "mod"],
    [138, L("Sao lùn trắng", "White dwarf"), L("Phần còn lại chỉ to cỡ Trái Đất, nhưng nặng bằng nửa Mặt Trời bây giờ. Nó nguội dần trong hàng tỷ năm.", "What is left is only the size of the Earth, yet weighs half as much as today's Sun. It cools for billions of years."), "mod"],
  ];
  const ORB = [["Mercury", 0.387, L("Sao Thủy", "Mercury"), 0x9a9088, 0.24], ["Venus", 0.723, L("Sao Kim", "Venus"), 0xe8cf9a, 0.62], ["Earth", 1, L("Trái Đất", "Earth"), 0x6fa8ff, 1], ["Mars", 1.524, L("Sao Hỏa", "Mars"), 0xd8704a, 1.88]];
  window.FilmSun = {
    id: "sun", dur: 160, name: L("Cuộc đời Mặt Trời", "The life of the Sun"), sub: L("Từ đám mây khí tới sao lùn trắng", "From a cloud of gas to a white dwarf"), chapters: CH,
    clock(t, lang) { const a = age(t); if (t < 30) return lang === "en" ? "About 4.6 billion years ago" : "Khoảng 4,6 tỷ năm trước"; return D.fmtRel(Math.abs(a - D.NOW_AGE) < 0.002 ? D.NOW_AGE : a, lang); },
    line(t, lang) { const a = age(t); if (t < 30) return ""; const s = D.sunAt(a), n = (v) => (v >= 10 ? Math.round(v) : v >= 0.1 ? Math.round(v * 100) / 100 : Number(v.toPrecision(2))).toLocaleString(lang === "en" ? "en-US" : "vi-VN"); return lang === "en" ? `${n(s.R)} × today's width · ${n(s.L)} × today's light · ${n(s.T)} K` : `Rộng ${n(s.R)} lần · sáng ${n(s.L)} lần · ${n(s.T)} K`; },
    async build(low) {
      const F = window.FilmFxSun, G = window.FilmGlobe;
      const files = F.load(); if (/[?&]fixed\b/.test(location.search)) await files;
      const back = new T.Scene(), front = new T.Scene(), sky = K.stars(low ? 3500 : 6500, 11), gas = new F.Volume(low); back.add(sky);
      const add = (o, to) => { (to || front).add(o); return o; };
      /* the Sun today */
      const sun = new T.Group(), face = F.sunBall(low), arcs = F.loops(low), fringe = F.spicules(low), crown = F.corona(); sun.add(face, arcs, fringe); add(sun); add(crown);
      const flash = add(F.glow()), veil = add(F.dissolve());
      /* the giant and what is around it */
      const giant = add(F.giantBall(low)), shed = add(F.shells()), air = add(F.halo()), small = add(F.dwarfBall()), shine = add(F.glow());
      /* rocks of the young disc, placed in the camera's own frame */
      const rk = [[-.84, .19, -1.25, .140, .10], [.98, .33, -1.45, .120, -.08], [-.62, .36, -1.9, .055, .22], [.80, .03, -2.0, .065, -.18], [.46, .50, -2.5, .034, .3], [-.36, .56, -3.0, .028, -.24], [1.34, .14, -2.6, .070, .13], [-1.30, .06, -2.4, .038, .2]];
      { const r = K.rng(31); for (let i = 0; i < (low ? 34 : 60); i++) { const z = -1.7 - 2.6 * r(), y = (r() * .62 - .02) * -z * .62, x = (r() - .5) * -z * 1.8; rk.push([x, y, z, .004 + .015 * r() * r() * r(), (r() - .5) * .9]); } }
      const stones = add(F.rocks(rk.map(([x, y, z, sz, w]) => ({ p: [x, y, z], s: sz, w })), await F.stoneModels(low)));
      /* the Earth, today's and scorched */
      await G.made(0);
      const earth = new G.Globe(), A = await G.land(0), day = await G.pic("./assets/planets/earth_day_2k.webp"); earth.set({ uA: A, uB: A, uDay: day }); add(earth.g);
      const crust = F.salt(earth); earth.spin.add(crust); const burnt = F.scorched(earth.u); earth.spin.add(burnt); const blown = add(F.leak(low ? 900 : 1800));
      const ice = new G.Globe(), B = await G.made(0); ice.set({ uA: B, uB: B }); add(ice.g);
      /* planets of the giant's time */
      const rings = ORB.map(([, , , c]) => { const N = 256, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) p.set([Math.cos(i / N * 6.28319), 0, Math.sin(i / N * 6.28319)], i * 3); const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); const m = new T.LineLoop(g, new T.LineBasicMaterial({ color: c, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false })); back.add(m); return m; });
      const pearls = ORB.map(([, , , c]) => add(F.pearl(c))), wakes = [add(F.trail(60)), add(F.trail(60))], sparks = [add(F.glow()), add(F.glow())], burst = [add(F.glow()), add(F.glow())];
      /* the neighbourhood of the white dwarf */
      const tufts = add(F.knots(low));
      const gauge = (() => { const N = 160, p = []; for (let i = 0; i <= N; i++) p.push(new T.Vector3(Math.cos(i / N * 6.28319), Math.sin(i / N * 6.28319), 0)); const g = new T.BufferGeometry().setFromPoints(p), m = new T.Line(g, new T.LineDashedMaterial({ color: 0x9fc4ff, dashSize: 0.09, gapSize: 0.07, transparent: true, opacity: 0.7, toneMapped: false, depthWrite: false })); m.computeLineDistances(); add(m); return m; })();
      gas.warm = [back, front];
      /* film second at which a planet is reached */
      const when = (a) => { let lo = 84, hi = 104; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (age(m) < a) lo = m; else hi = m; } return hi; };
      const gulp = [when(D.LIFE.Mercury.end.age), when(D.LIFE.Venus.end.age)];
      const S = { back, front, gas, labels: [], expo: 1, bloom: 0.07, fade: 1, white: 0 };
      air.renderOrder = -1;
      const all = [sun, crown, flash, veil, giant, shed, air, small, shine, stones, earth.g, blown, ice.g, tufts, gauge, ...pearls, ...wakes, ...sparks, ...burst, ...rings];
      const v = new T.Vector3(), axis = new T.Vector3(), spotAt = new T.Vector3(), eastAt = new T.Vector3(), southAt = new T.Vector3(), dirAt = new T.Vector3(), atAt = new T.Vector3(), yawAt = (t) => 0.6 + (t - 84) * 0.015;
      /* the subject sits a little above the middle: the words are below */
      const look = (view, cam, o) => { view(o); const up = cam.aspect < 1 ? 0.095 : 0.075; cam.rotateX(-Math.atan(2 * up * Math.tan(cam.fov * Math.PI / 360))); cam.updateMatrixWorld(true); };
      const colour = (m, c, k) => { m.u.uC.value.set(c[0] * k, c[1] * k, c[2] * k); };
      const fade = (t, a, b, i, o) => ease(a, a + (i == null ? 0.8 : i), t) * (1 - ease(b - (o == null ? 0.9 : o), b, t));
      /* names never on top of each other: the Earth's comes first, one that would cover another is left out */
      const at2 = new T.Vector3(), tidy = (cam) => {
        const W = window.innerWidth || 1000, H = window.innerHeight || 600, list = S.labels.slice().sort((p, q) => (q[2].en === "Earth") - (p[2].en === "Earth")), kept = [];
        S.labels.length = 0;
        for (const l of list) { at2.copy(l[0]); at2.y += l[1]; at2.project(cam); const x = (at2.x * 0.5 + 0.5) * W, y = (0.5 - at2.y * 0.5) * H, half = l[2].vi.length * 3.6 + 10; if (kept.some((k) => Math.abs(k[0] - x) < k[2] + half && Math.abs(k[1] - y) < 24)) continue; kept.push([x, y, half]); S.labels.push(l); }
      };
      const draw_ = (t, cam, view, s) => {
        if (s == null) s = t;
        const a = age(t), now = D.sunAt(Math.max(a, 0)), asp = cam.aspect, narrow = Math.min(1, asp / 1.5);
        S.labels.length = 0; S.white = 0; S.bloom = 0.08; S.expo = 1; S.fade = 1; for (const o of all) o.visible = false; face.u.uVis.value = 0; face.u.uOld.value = 0; giant.u.uNear.value = 0; arcs.u.uThin.value = 1; arcs.u.uK.value = 1; fringe.u.uK.value = 1; fringe.visible = true; crown.u.uK.value = 1; sky.visible = true; sky.material.uniforms.uK.value = 0.8;
        if (t < 17) {   /* 1. the cold cloud */
          gas.show("cloud", { uT: t, uS: s, uDim: asp < 1 ? 0.46 : 1 }); const k = ease(12.5, 17, t), drop = asp < 1 ? 0.55 : 0;
          look(view, cam, { dist: mix(key([[0, 6.7], [13, 5.0]], t), 3.0, k), yaw: -0.17 + t * 0.014, pitch: key([[0, -0.03], [17, 0.06]], t), fov: 46, at: [mix(0.05, -0.62, k), mix(0.12 + drop, 0.72 + drop * 0.4, k), 0], min: 2, max: asp < 1 ? 10.6 : 9, near: true });
          S.expo = asp < 1 ? 1.05 : 1.2; S.bloom = 0.11; S.fade = (0.18 + 0.82 * ease(0, 1.1, t)) * (1 - 0.9 * ease(16.1, 17, t)); return;
        }
        if (t < 30) {   /* 2. protostar */
          gas.show("proto", { uT: t, uS: s, uJet: ease(17, 22.5, t), uIn: 1 - 0.65 * ease(24, 30, t), uGlow: key([[17, 0.55], [30, 1.5]], t) });
          look(view, cam, { dist: key([[17, 7.6], [24, 6.4], [30, 4.8]], t), yaw: 0.35 + (t - 17) * 0.03, pitch: key([[17, 0.14], [23, 0.20], [30, 0.34]], t), fov: 46, min: 2.5, max: 10 });
          S.expo = 1.15; S.bloom = 0.11; S.fade = 0.1 + 0.9 * fade(t, 17, 30, 0.8, 0.7); return;
        }
        if (t < 58) {   /* 3. the Sun lights up in its ringed disc */
          const dive = ease(53.5, 58, t); gas.show("disc", { uT: t, uS: s, uGap: ease(31, 43, t), uClear: ease(46, 55.5, t), uStar: key([[30, 0.55], [33, 1.0], [50, 1.1], [58, 3.0]], t), uFade: 1 - 0.88 * ease(50, 55.5, t) });
          look(view, cam, { dist: mix(key([[30, 4.2], [40, 4.9], [53.5, 3.9]], t), 1.1, dive), yaw: 0.2 + (t - 30) * 0.017, pitch: key([[30, 0.30], [40, 0.66], [50, 0.42], [58, 0.16]], t), fov: 46, min: 0.8, max: 10 });
          stones.visible = true; stones.u.uStar.value.set(0, 0, 0); stones.u.uK.value = 1 - ease(52, 55, t); stones.place(cam, s, K.clamp(asp / 1.78, 0.36, 1)); if (t > 55) stones.visible = false;
          S.expo = 1.1; S.bloom = 0.09; S.fade = 0.1 + 0.9 * fade(t, 30, 58, 0.7, 0.9); return;
        }
        if (t < 71) {   /* 4. today: the whole disc as SDO sees it, down to the granules round a spot group, back to the limb for a flare */
          gas.show(null); const yaw = 0.4 + t * 0.015, up = ease(64.5, 70.2, t), pop = Math.exp(-Math.pow((t - 64.9) / 0.75, 2));
          sun.visible = crown.visible = arcs.visible = true; sun.scale.setScalar(1); face.u.uK.value = 1; sun.rotation.set(0, 0.4 + 64 * 0.015 + (t - 64) * 0.004, 0);
          face.u.uS.value = arcs.u.uS.value = fringe.u.uS.value = crown.u.uS.value = s; face.u.uFlare.value = pop; arcs.u.uFlare.value = up;
          /* how close: 0 the whole disc, 1 a few tens of thousands of kilometres above the spots */
          const drift = ease(59.8, 64.2, t);
          const P0 = spotAt.copy(F.REG[0].d).applyEuler(sun.rotation), east = eastAt.set(0, 1, 0).cross(P0).normalize(), south = southAt.copy(east).cross(P0).normalize().negate();
          if (south.y > 0) south.negate();
          const tilt = mix(1.02, 1.16, drift), dirN = dirAt.copy(P0).multiplyScalar(Math.cos(tilt)).addScaledVector(south, Math.sin(tilt)).normalize();
          const dist = key([[58, 4.9], [64, 3.9], [71, 4.3]], t);
          /* for the eruption the look swings toward the limb it leaves from, and gives it room */
          const go = ease(64.6, 66.6, t) * (asp < 1 ? 0.52 : 0.24), Pe = v.copy(F.REG[2].d).applyEuler(sun.rotation).multiplyScalar(go);
          /* everything that belongs to one view of closeness k: the camera and what is shown */
          const pose = (k) => {
            const P = atAt.copy(P0).addScaledVector(east, -0.044 + drift * 0.022).addScaledVector(south, -0.008).normalize().multiplyScalar(k > 0 ? 1.0 : 0);
            const wy = Math.atan2(dirN.x, dirN.z), wp = Math.asin(K.clamp(dirN.y, -1, 1)), turn = ease(0, 0.75, k);
            if (k < 0.001) look(view, cam, { dist: dist * (1 + 0.14 * ease(64.6, 68, t) * (asp < 1 ? 1 : 0.3)), yaw, pitch: 0.10, fov: 42, min: 1.6, max: 14, at: [Pe.x, Pe.y, Pe.z] });
            else { view({ dist: Math.exp(mix(Math.log(dist), Math.log(mix(0.175, 0.135, drift)), k)), yaw: mix(yaw, wy, turn), pitch: mix(0.10, wp, turn), fov: 42, min: 0.05, max: 14, near: true, at: [P.x * turn, P.y * turn, P.z * turn], nearPlane: 0.002, far: 420 });
              const lift = mix(0.095, asp < 1 ? 0.05 : 0.02, turn); cam.rotateX(-Math.atan(2 * lift * Math.tan(cam.fov * Math.PI / 360))); cam.updateMatrixWorld(true); }
            const far_ = 1 - ease(0.15, 0.6, k), loopsK = mix(0.004, 1, far_);
            face.u.uVis.value = ease(0.22, 0.6, k); arcs.u.uThin.value = mix(1, 0.17, ease(0.3, 1, k)); fringe.visible = far_ > 0.01; fringe.u.uK.value = far_; crown.visible = far_ > 0.01; crown.u.uK.value = far_; arcs.u.uK.value = loopsK;
          };
          /* two views that move the same way, joined by 0.6 s dissolves (59.85 and 63.55 s) */
          const whole = t < 60.15 ? 0.34 * ease(58.9, 60.45, t) : 0.34 * (1 - ease(63.55, 64.7, t));
          const close = mix(0.66, 1, ease(59.85, 61.6, t)) * (1 - 0.3 * ease(62.9, 64.15, t));
          const over = t < 61 ? 1 - ease(59.85, 60.45, t) : ease(63.55, 64.15, t);       /* weight of the whole-disc view */
          const k = t > 59.85 && t < 64.15 ? close : whole;
          if (k === close && over > 0.001) {
            pose(whole); const other = veil.other || (veil.other = { cam: cam.clone() }); other.cam.copy(cam);
            veil.visible = true; veil.u.uK.value = over;
            const was = () => ({ vis: face.u.uVis.value, thin: arcs.u.uThin.value, ak: arcs.u.uK.value, fr: fringe.visible, fk: fringe.u.uK.value, cr: crown.visible, ck: crown.u.uK.value });
            const set = (q) => { face.u.uVis.value = q.vis; arcs.u.uThin.value = q.thin; arcs.u.uK.value = q.ak; fringe.visible = q.fr; fringe.u.uK.value = q.fk; crown.visible = q.cr; crown.u.uK.value = q.ck; };
            const b = was(); pose(close); let kept;
            other.enter = () => { kept = was(); set(b); }; other.leave = () => set(kept);
          } else pose(k);
          colour(crown, [0.95, 0.50, 0.13], 0.27);
          if (pop > 0.02 && k < 0.5 && k !== close) { flash.visible = true; flash.position.copy(F.REG[2].d).applyEuler(sun.rotation).multiplyScalar(1.02); flash.u.uSize.value = 0.22; colour(flash, [2.6, 1.7, 0.7], pop); }
          sky.material.uniforms.uK.value = 0.45; S.expo = mix(1.0, 1.08, k === close ? mix(k, whole, over) : k); S.bloom = mix(0.075, 0.04, k === close ? mix(k, whole, over) : k); S.fade = 0.1 + 0.9 * fade(t, 58, 71, 0.9, 0.9); return;
        }
        if (t < 84) {   /* 5. growing brighter: the Earth dries */
          gas.show(null); const q = ease(73, 82, t);
          earth.g.visible = blown.visible = true; earth.ball.visible = earth.air.visible = crust.visible = true; burnt.visible = false; earth.g.position.set(0, 0, 0); earth.g.scale.setScalar(1); earth.spin.rotation.set(0.25, -1.45 + t * 0.028 + 0.08 * Math.sin(s * 0.05), 0); earth.sun.set(-6, 2.0, 4.4);
          earth.set({ uSunK: 1.85 + 0.9 * q, uSunC: [1, 0.95 - 0.08 * q, 0.86 - 0.18 * q], uReal: 1 - ease(72.3, 74.8, t), uVeg: 1 - ease(72, 76.5, t), uHeat: [27 + 60 * q, 45 - 25 * q], uSea: -3.6 * ease(74, 82.5, t), uDry: 0.72 * ease(74.5, 82, t), uCloud: key([[71, 0.5], [75.5, 0.88], [79, 0.5], [82.5, 0.08]], t), uCloudC: [1, 0.96, 0.90], uAir: [0.26 + 0.5 * q, 0.5 - 0.06 * q, 1 - 0.55 * q], uAirK: 1 - 0.3 * q, uHaze: 0.10 * q, uLava: 0.10 * ease(81, 84, t), uRing: 0, uAmb: 0.014, uCity: 0 });
          crust.u.uSalt.value = ease(75.5, 80, t); blown.u.uS.value = s; blown.u.uK.value = ease(74, 79, t); blown.u.uFar.value.set(0.35, 0.55, 1); blown.u.uSun.value.copy(earth.sun).normalize(); blown.u.uPx.value = cam.__h || 700;
          look(view, cam, { dist: key([[71, 4.4], [78, 3.55], [84, 3.0]], t), yaw: key([[71, -0.16], [84, 0.20]], t), pitch: key([[71, 0.10], [84, 0.02]], t), fov: 42, min: 1.3, max: 12 });
          earth.frame(cam, s);
          /* the Sun behind, growing */
          small.visible = shine.visible = air.visible = true; shine.material.depthTest = true; small.position.set(-11.5 * Math.min(1, asp * 0.62), 4.3, -16); shine.position.copy(small.position); air.position.copy(small.position);
          const rs = 0.62 + 0.5 * q; small.scale.setScalar(rs); colour(small, [1.0, 0.82 - 0.14 * q, 0.55 - 0.22 * q], 3.0); small.u.uS.value = air.u.uS.value = s; air.u.uSize.value = rs * 3.2; air.u.uFall.value = 4; colour(air, [1.0, 0.62, 0.28], 0.8); shine.u.uSize.value = 4.2 + 2 * q; colour(shine, [1.0, 0.72, 0.42], 0.30);
          S.expo = 1; S.bloom = 0.07; S.fade = 0.1 + 0.9 * fade(t, 71, 84, 0.8, 0.9); return;
        }
        if (t < 105) {   /* 6. red giant */
          gas.show(null); const R = now.AU, sunny = now.R < 24, scorch = t >= 99.8 && t < 105;
          if (!scorch) {   /* true scale, seen from a few AU */
            const cool = ease(8, 60, now.R), yaw = yawAt(t);
            /* first close to the swelling Sun, then back until the orbits are in view */
            const back_ = ease(88, 93.5, t), far_ = key([[88, 1.6], [92, 2.2], [95, 2.8], [99.8, 3.35]], t), close = Math.max(R, 0.01) * key([[84, 5.2], [88, 4.0]], t);
            look(view, cam, { dist: Math.exp(mix(Math.log(close), Math.log(far_), back_)), yaw, pitch: key([[84, 0.20], [91, 0.42], [99.8, 0.26]], t), fov: 46, min: 0.02, max: 30 });
            const col = K.hot(now.T);
            if (sunny) { sun.visible = air.visible = true; arcs.visible = false; sun.scale.setScalar(Math.max(R, 1e-5)); sun.rotation.set(0, yaw + (t - 84) * 0.05, 0); face.u.uS.value = fringe.u.uS.value = s; face.u.uFlare.value = 0; face.u.uVis.value = 1; face.u.uOld.value = 1; face.u.uK.value = mix(1, 0.8, ease(2, 24, now.R)); air.position.set(0, 0, 0); air.u.uSize.value = R * 3.2; air.u.uFall.value = 8; colour(air, col, 0.55); shine.visible = true; shine.position.set(0, 0, 0); shine.u.uSize.value = R * 2.4; colour(shine, col, 0.16 * back_ * (1 - ease(12, 24, now.R))); }
            else { giant.visible = air.visible = true; giant.position.set(0, 0, 0); air.position.set(0, 0, 0); giant.scale.setScalar(R); giant.u.uK.value = 1.0; giant.u.uLump.value = cool; giant.rotation.set(0, s * 0.012, 0); air.u.uSize.value = R * 3.2; air.u.uFall.value = 8; colour(air, [0.62, 0.14, 0.022], 0.8); }
            shed.visible = now.R > 30; shed.position.set(0, 0, 0); shed.scale.setScalar(1); shed.u.uSize.value = R * 3.4; shed.u.uS.value = s; shed.u.uK.value = ease(40, 200, now.R); colour(shed, [0.85, 0.24, 0.06], 1);
            small.u.uS.value = air.u.uS.value = giant.u.uS.value = s;
            const wide = 1 / now.M;
            for (let i = 0; i < 4; i++) {
              const [, a0, n, , per] = ORB[i], te = i < 2 ? gulp[i] : 1e9, sink = K.clamp((t - te) / 1.5, 0, 1), rad = a0 * wide * (1 - 0.24 * sink * sink);
              const w0 = Math.PI / 2 - yawAt(i === 0 ? te : i === 1 ? te : 97) + [-0.95, 0.85, 2.3, -2.4][i], sp = [0.62, 0.34, 0.2, 0.12][i], ang = (x) => w0 - (x - Math.min(te, 97 + (i > 1 ? 0 : te - 97))) * sp;
              rings[i].visible = !(sink >= 1); rings[i].scale.setScalar(a0 * wide); const open_ = ease(0.15, 0.85, ease(88, 93.5, t)); rings[i].material.opacity = 0.28 * (1 - sink) * open_;
              if (sink >= 1) { } else { const w = ang(t), p = pearls[i]; p.visible = open_ > 0.3; p.position.set(rad * Math.cos(w), 0, rad * Math.sin(w)); p.scale.setScalar((i === 0 ? 0.017 : i === 3 ? 0.022 : 0.028) * ease(84, 90, t) * (1 - sink * 0.6) + 0.004); p.u.uStar.value.set(0, 0, 0); p.u.uHot.value = i < 2 ? ease(0.7, 0.98, R / (a0 * wide)) : 0.25 * ease(0.6, 1.2, R); p.material.depthTest = sink <= 0; if (sink < 0.5 && open_ > 0.6) S.labels.push([p.position, 0.03, n]); }
              if (i < 2) {
                const skim = ease(0.68, 0.99, R / (a0 * wide)), k = skim * (1 - ease(te + 0.6, te + 2.6, t));
                if (k > 0.01) { const m = wakes[i]; m.visible = true; m.material.depthTest = sink <= 0; m.u.uS.value = s; m.u.uW.value = 0.020 + 0.012 * i; m.u.uK.value = k; colour(m, [2.4, 1.0, 0.24], 1); const len = i === 0 ? 1.5 : 1.1;
                  m.set((f, o) => { const x = t - f * len / sp, sk = K.clamp((x - te) / 1.5, 0, 1), rr = a0 * wide * (1 - 0.24 * sk * sk), w = ang(x); o.set(rr * Math.cos(w), 0, rr * Math.sin(w)); });
                  const g = sparks[i]; if (sink < 1) { g.visible = true; g.position.copy(pearls[i].position); g.material.depthTest = false; g.u.uSize.value = 0.11 + 0.03 * i; colour(g, [2.2, 0.9, 0.28], skim * (1 - sink) * 0.55); } }
                const dt = t - te; if (dt > 0 && dt < 2.2) { const g = burst[i], w = ang(te); g.visible = true; g.material.depthTest = false; g.position.set(a0 * wide * 0.97 * Math.cos(w), 0, a0 * wide * 0.97 * Math.sin(w)); g.u.uSize.value = 0.20 + dt * 0.22; colour(g, [3.0, 1.6, 0.55], Math.exp(-dt * 2.4) * ease(0, 0.12, dt)); g.u.uRing.value = 0; }
              }
            }
            sky.material.uniforms.uK.value = 0.6; S.expo = 1.0; S.fade = 0.1 + 0.9 * fade(t, 84, 99.8, 0.9, 0.5); return;
          }
          /* beside the scorched Earth: the giant fills the sky */
          const u = ease(99.8, 105, t), tall = asp < 1;
          const camDist = mix(5.3, 4.1, u), camYaw = mix(-0.10, 0.13, u), camPitch = mix(0.02, 0.09, u);
          look(view, cam, { dist: camDist, yaw: camYaw, pitch: camPitch, fov: 46, min: 1.6, max: 14 });
          /* from the Earth a star 1.2 AU in radius at 1.4 AU covers most of a hemisphere: its centre lies far outside
             the picture and only a great curve of it crosses the sky */
          const Dg = 26, ang = tall ? 0.50 : 0.60, Rg = Dg * Math.sin(ang), elev = tall ? 0.57 : 0.54, side = tall ? -0.27 : -0.55;
          const P = v.set(Math.sin(side) * Math.cos(elev), Math.sin(elev), -Math.cos(side) * Math.cos(elev)).applyQuaternion(cam.quaternion).multiplyScalar(Dg).add(cam.position);
          giant.visible = air.visible = true; giant.position.copy(P); air.position.copy(P); giant.scale.setScalar(Rg); giant.u.uK.value = 1.12; giant.u.uLump.value = 0.6; giant.u.uNear.value = 1; giant.rotation.set(0.1, s * 0.008, 0); giant.u.uS.value = air.u.uS.value = shed.u.uS.value = s; air.u.uSize.value = Rg * 3.2; air.u.uFall.value = 14; colour(air, [0.55, 0.12, 0.02], 0.10);
          earth.g.visible = blown.visible = true; earth.ball.visible = earth.air.visible = crust.visible = false; burnt.visible = true; burnt.u.uS.value = s; earth.g.position.set(0.25 * narrow, -0.05, 0); earth.g.scale.setScalar(1); earth.spin.rotation.set(0.3, -0.6 + u * 0.5, 0); /* lit by the giant: from its side of the sky, turned a little to the camera so that the day side is seen */
          earth.sun.copy(P).sub(earth.g.position).normalize().addScaledVector(axis.set(0, 0, 1).applyQuaternion(cam.quaternion), 0.55).normalize();
          blown.u.uS.value = s; blown.u.uK.value = 0.6; blown.u.uFar.value.set(0.55, 0.12, 0.04); blown.u.uSun.value.copy(earth.sun).normalize(); blown.u.uPx.value = cam.__h || 700;
          shine.visible = true; shine.material.depthTest = true; shine.position.set(earth.g.position.x, earth.g.position.y, -0.6); shine.u.uSize.value = 2.3; colour(shine, [1.0, 0.22, 0.04], 0.10);
          earth.frame(cam, s);
          /* Venus, seen from here, goes into the giant */
          { const te = gulp[1], dt = t - te, hit = cam.position.clone().sub(P).normalize().addScaledVector(axis.set(tall ? 0.25 : 0.55, -0.85, 0).applyQuaternion(cam.quaternion), tall ? 0.62 : 0.6).normalize(), at = (x, o) => o.copy(hit).multiplyScalar(Rg * (1.02 + Math.max(0, te - x) * 0.04)).add(P).add(axis.set((x - te) * 0.5, (te - x) * 0.07, 0));
            const m = wakes[1]; if (dt < 1.8) { m.visible = true; m.material.depthTest = false; m.u.uS.value = s; m.u.uW.value = 0.11; m.u.uK.value = 1 - ease(0.3, 1.8, dt); colour(m, [2.6, 1.3, 0.4], 1); m.set((f, o) => at(Math.min(t, te) - f * 2.2, o));
              if (dt < 0) { const g = sparks[1]; g.visible = true; g.material.depthTest = false; at(t, g.position); g.u.uSize.value = 0.55; colour(g, [2.6, 1.6, 0.7], 0.8); S.labels.push([g.position, 0.2, ORB[1][2]]); } }
            if (dt > 0 && dt < 2.4) { const g = burst[1]; g.visible = true; g.material.depthTest = false; at(te, g.position); g.u.uSize.value = 1.2 + dt * 1.3; colour(g, [3.0, 1.7, 0.6], Math.exp(-dt * 1.9) * ease(0, 0.12, dt)); g.u.uRing.value = 0; } }
          if (asp >= 1 || t > 102) S.labels.push([earth.g.position, 1.08, L("Trái Đất bị nung chảy", "The scorched Earth")]);
          sky.material.uniforms.uK.value = 0.35; S.expo = 0.95; S.bloom = 0.085; S.fade = 0.1 + 0.9 * fade(t, 99.8, 105, 0.5, 0.6); return;
        }
        if (t < 118.6) {   /* 7. helium: the star cut open */
          const Rv = key([[105, 1.22], [108.2, 1.30], [109.4, 1.27], [115.5, 0.90], [118.6, 1.18]], t), fl = Math.exp(-Math.pow((t - 108.5) / 0.8, 2)), wave = t > 108.4 && t < 115.4 ? 0.17 + (t - 108.4) * 0.30 : 0;
          gas.show("cut", { uT: t, uS: s, uR: Rv, uFlash: fl + 0.10 * ease(108.5, 111, t), uWave: wave, uCut: ease(105.2, 106.9, t) });
          look(view, cam, { dist: key([[105, 5.5], [108, 4.6], [110.5, 4.9], [118.6, 5.1]], t), yaw: 0.66 + (t - 105) * 0.019, pitch: key([[105, 0.34], [118.6, 0.24]], t), fov: 42, min: 2.4, max: 12 });
          if (t > 106.4 && t < 117.6) {
            S.labels.push([v.set(0, 0.30 * Rv, 0), 0, L("Lõi heli (vẽ phóng to)", "Helium core (drawn enlarged)")]);
            S.labels.push([axis.set(0.30 * Rv, -0.22 * Rv, 0), 0, L("Vỏ đang đốt hydro", "Hydrogen-burning shell")]);
            if (wave > 0.3 && wave < 1) S.labels.push([new T.Vector3(0, -wave * Rv * 0.7, wave * Rv * 0.7), 0, L("Chớp heli", "Helium flash")]);
          }
          S.expo = 1.0 + 0.25 * fl; S.bloom = 0.085 + 0.08 * fl; S.white = 0.55 * ease(117.7, 118.6, t); S.fade = 0.1 + 0.9 * ease(105, 105.7, t); return;
        }
        if (t < 138) {   /* 8. planetary nebula */
          const Rn = key([[118.6, 0.42], [122, 0.86], [126, 1.10], [138, 1.45]], t), k = key([[118.6, 1.4], [123, 0.95], [138, 0.80]], t);
          axis.set(0.20, 0.38, 0.90).normalize(); gas.show("neb", { uT: t, uS: s, uR: Rn, uK: k, uAx: axis });
          tufts.visible = true; tufts.orient(axis); tufts.u.uPix.value = 0.85 / Math.max(300, cam.__h || 600); tufts.u.uR.value = Rn; tufts.u.uS.value = s; tufts.u.uK.value = ease(119, 123, t);
          look(view, cam, { dist: key([[118.6, 4.0], [127, 4.9], [138, 5.6]], t), yaw: key([[118.6, -0.10], [124, 0.14], [138, 1.05]], t), pitch: key([[118.6, 0.34], [128, 0.20], [138, 0.02]], t), fov: 46, min: 1.5, max: 30 });
          small.visible = shine.visible = true; small.position.set(0, 0, 0); shine.position.set(0, 0, 0); small.scale.setScalar(0.022); colour(small, [0.75, 0.86, 1.25], 6); small.u.uS.value = s; shine.material.depthTest = false; shine.u.uSize.value = 0.34; colour(shine, [0.55, 0.72, 1.2], 0.85);
          S.expo = 1.0; S.bloom = 0.075; S.white = 0.55 * (1 - ease(118.6, 120.6, t)); S.fade = 0.1 + 0.9 * (1 - ease(137.1, 138, t)); return;
        }
        /* 9. white dwarf */
        { const end = ease(138, 160, t);
          /* the same nebula, grown ten times and fading */
          if (F.want("nebula-sun").ok.value > 0) gas.show("neb", { uT: t, uS: s, uR: mix(9, 14, end), uK: key([[138, 0.16], [146, 0.10], [152, 0.07], [160, 0.03]], t), uAx: axis.set(0.20, 0.38, 0.90).normalize() });
          else gas.show("remains", { uT: t, uS: s, uR: mix(11, 17, end), uK: key([[138, 0.85], [146, 0.55], [152, 0.38], [160, 0.16]], t) });
          const col = K.hot(key([[138, 30000], [146, 12000], [156, 5200], [160, 4300]], t)), gain = key([[138, 1.5], [146, 1.15], [156, 0.72], [160, 0.46]], t);
          look(view, cam, { dist: key([[138, 8.6], [146, 11.0], [160, 13.0]], t), yaw: -0.25 + (t - 138) * 0.012, pitch: key([[138, 0.14], [160, 0.04]], t), fov: 42, min: 2.2, max: 30 });
          small.visible = shine.visible = air.visible = true; small.position.set(0, 0, 0); shine.position.set(0, 0, 0); air.position.set(0, 0, 0); small.scale.setScalar(1); colour(small, col, gain); small.u.uS.value = air.u.uS.value = s;
          air.u.uSize.value = 3.2; air.u.uFall.value = 16; colour(air, col, 0.55 * gain); shine.material.depthTest = false; shine.u.uSize.value = 5.5; colour(shine, col, 0.22 * gain);
          /* the circle and its name stay together: beside the dwarf when the picture is wide, above it and overlapping a little when tall */
          const g = fade(t, 139.2, 147, 1, 1); if (g > 0.01) { gauge.visible = true; gauge.material.opacity = 0.8 * g; const tall = asp < 1; v.set(tall ? 1.45 : 2.45, tall ? 1.30 : 0.10, 0.3).applyQuaternion(cam.quaternion); gauge.position.copy(v); gauge.quaternion.copy(cam.quaternion); gauge.scale.setScalar(1 / 1.36);
            earth.g.visible = earth.ball.visible = earth.air.visible = true; crust.visible = burnt.visible = false; earth.g.position.copy(v); earth.g.scale.setScalar((1 / 1.38) * ease(0, 0.6, g)); earth.spin.rotation.set(0.35, 2.2 + s * 0.05, 0); earth.sun.copy(v).multiplyScalar(-1).normalize().addScaledVector(axis.set(0.15, 0.1, 1).applyQuaternion(cam.quaternion), 0.75);
            earth.set({ uSunK: 2.2, uSunC: [col[0], col[1], col[2]], uReal: 1, uVeg: 1, uHeat: [27, 45], uSea: 0, uDry: 0, uCloud: 0.45, uCloudC: [1, 1, 1], uAir: [0.26, 0.5, 1], uAirK: 0.8, uHaze: 0, uLava: 0, uRing: 0, uAmb: 0.01, uCity: 0 }); earth.frame(cam, s);
            if (g > 0.15) S.labels.push([gauge.position, 0.80, L("Cỡ Trái Đất, để so", "The size of the Earth")]); }
          if (t > 146 && t < 157.5) {
            const f = (t - 146) / 11.5; ice.g.visible = true; v.set(mix(2.7, -2.7, f) * Math.max(0.55, narrow), mix(-0.20, 0.34, f), 2.6).applyQuaternion(cam.quaternion); ice.g.position.copy(v); ice.g.scale.setScalar(0.34); ice.spin.rotation.set(0.3, s * 0.05, 0.1); ice.sun.copy(v).multiplyScalar(-1).normalize().addScaledVector(axis.set(1, 0.45, 0).applyQuaternion(cam.quaternion), 0.95);
            ice.set({ uSunK: 3.2, uSunC: [0.75, 0.85, 1], uHeat: [-30, 25], uSea: 0.2, uDry: 0.3, uCloud: 0.1, uVeg: 0, uAir: [0.35, 0.55, 1], uAirK: 0.8, uAmb: 0.02, uReal: 0, uLava: 0 }); ice.frame(cam, s); if (t > 148 && t < 155.5) S.labels.push([ice.g.position, 0.42, L("Một hành tinh đóng băng còn lại", "A frozen planet that is left")]);
          }
          S.expo = 1; S.bloom = 0.075; S.fade = (0.1 + 0.9 * ease(138, 139.2, t)) * (1 - 0.86 * ease(157.6, 160, t));
        }
      };
      S.frame = (t, cam, view, s) => { draw_(t, cam, view, s); if (S.labels.length > 1) tidy(cam); };
      return S;
    },
  };
})();
