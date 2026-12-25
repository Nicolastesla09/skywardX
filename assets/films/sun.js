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
      const back = new T.Scene(), front = new T.Scene(), sky = K.stars(low ? 3500 : 6500, 11), star = new K.Star(), gas = new K.Gas(); gas.steps = low ? 30 : 46; back.add(sky, star.g); await window.FilmGlobe.made(1);
      const earth = new window.FilmGlobe.Globe(), A = await window.FilmGlobe.land(0), day = await window.FilmGlobe.pic("./assets/planets/earth_day_2k.webp"); earth.set({ uA: A, uB: A, uDay: day }); front.add(earth.g);
      const rings = ORB.map(([id, a, n, c]) => { const N = 256, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) p.set([Math.cos(i / N * 6.28319), 0, Math.sin(i / N * 6.28319)], i * 3); const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); const m = new T.LineLoop(g, new T.LineBasicMaterial({ color: c, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false })); back.add(m); return m; });
      const pearls = ORB.map(([, , , c]) => { const m = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshBasicMaterial({ color: c, toneMapped: false })); back.add(m); return m; });
      const S = { back, front, gas, labels: [], expo: 1, bloom: 0.07, fade: 1 };
      S.frame = (t, cam, view) => {
        const a = age(t), s = D.sunAt(Math.max(a, 0)), born = ease(12, 30, t), cloud = 1 - ease(19, 31, t), disc = ease(15, 27, t) * (1 - ease(44, 55, t)), far = t < 57;
        /* gas scenes: 1 unit = one tenth of the disc; the camera glides down onto it */
        S.labels.length = 0; S.white = 0; sky.material.uniforms.uK.value = key([[0, 0.55], [30, 0.6], [56, 1], [84, 1], [100, 0.45], [119, 0.8], [160, 1]], t); star.set({ t: t * 1.0, dot: 0, soft: 0, spot: 1, cell: 1 });
        const neb = ease(118, 124, t) * (1 - ease(138, 152, t));
        gas.on = cloud > 0.002 || disc > 0.002 || neb > 0.002; earth.g.visible = false;
        for (let i = 0; i < 4; i++) rings[i].visible = pearls[i].visible = false;
        if (far) {
          gas.scale = 1; gas.set({ uCloud: cloud, uIn: ease(4, 24, t), uDisc: disc, uJet: ease(19, 24, t) * (1 - ease(33, 40, t)) * 1.1, uGap: ease(33, 44, t), uHole: key([[24, 0.03], [44, 0.10], [56, 0.5]], t), uShell: 0, uStop: 0, uLight: K.hot(key([[12, 2200], [30, 4300], [40, 5600]], t)).map((c) => c * key([[8, 0], [18, 2.2], [30, 7], [44, 5.5]], t)), uAmb: [0.16, 0.2, 0.26], uTintA: [0.07, 0.19, 0.24], uTintB: [0.42, 0.17, 0.09] });
          star.g.visible = born > 0.001; star.set({ R: 0.022 * (0.4 + 0.6 * born), K: key([[12, 2000], [30, 4300], [40, 5600]], t), gain: 5 * born, glow: 1.4 * born, dot: 0.8 * born * (1 - ease(50, 57, t)), dotS: 0.30 });
          view({ dist: key([[0, 4.5], [16, 3.1], [30, 1.55], [44, 1.9], [57, 0.20]], t), yaw: 0.35 + t * 0.012, pitch: key([[0, 0.12], [16, 0.22], [26, 0.14], [40, 0.55], [50, 0.42], [57, 0.12]], t), fov: 46, min: 0.06, max: 9 }); S.expo = key([[0, 1.5], [16, 1.35], [28, 1.0], [57, 0.9]], t); S.bloom = 0.10; S.fade = ease(0, 2.5, t) * (1 - ease(56, 57, t)); return;
        }
        const wd = t > 119; S.bloom = 0.075;
        if (t < 71 || t >= 138) {   /* face to face with the star */
          const end = t >= 138, dwarf = 0.0125 * D.R_SUN_AU, R = end ? 1 : 1; star.g.visible = true;
          star.set({ R, col: end ? K.hot(key([[138, 30000], [146, 12000], [156, 5200]], t)) : [1, 0.50, 0.13], gain: end ? key([[138, 2.6], [146, 1.5], [158, 0.3]], t) : 1.15, glow: end ? key([[138, 0.45], [150, 0.08]], t) : 0.42, cell: end ? 0.25 : 2.3, spot: end ? 0 : 1 }); sky.material.uniforms.uK.value = end ? 1.0 : 0.35;
          if (end) { gas.on = neb > 0.002; earth.g.visible = true; const f = 0.0125 * 109.1, e = 1 / f; earth.g.position.set(3.1, -0.25, -0.7); earth.g.scale.setScalar(e); earth.spin.rotation.set(0.2, t * 0.06, 0); earth.sun.set(-3.1, 0.25, 0.9); earth.set({ uSunK: key([[138, 1.9], [150, 1.2]], t), uReal: 1, uCloud: 0.5, uCloudC: [1, 1, 1], uDry: 0, uSunC: [1, 0.98, 0.95] }); S.labels.push([earth.g.position, 1.05, L("Trái Đất ngày nay, để so cỡ", "Today's Earth, to compare sizes")]); gas.scale = 14; gas.set({ uCloud: 0, uDisc: 0, uJet: 0, uStop: 0, uShell: neb * 0.6, uShellR: 1.7 }); }
          view({ dist: end ? key([[138, 5.0], [150, 6.4], [160, 9]], t) : key([[57, 5.2], [64, 3.1], [71, 3.4]], t), yaw: end ? -0.32 + (t - 138) * 0.008 : 0.4 + t * 0.015, pitch: end ? 0.1 : 0.12, fov: 42, min: 1.35, max: 30, at: end ? [1.35, 0, 0] : [0, 0, 0] }); S.expo = end ? 1.05 : 0.95; S.fade = end ? ease(138, 139.5, t) * (1 - ease(157, 160, t)) : ease(57, 58.4, t) * (1 - ease(69.8, 71, t)); if (end) earth.frame(cam, t); return;
        }
        if (t < 84) {   /* the Earth dries out */
          const q = ease(73, 82, t); star.g.visible = true; star.g.position.set(-10.5, 3.2, -17); star.set({ R: 0.62 + 0.55 * q, K: s.T, gain: 7, glow: 1.3, cell: 0.6, dot: 0.9 + 0.8 * q, dotS: 0.42 }); earth.g.visible = true; earth.g.position.set(0, 0, 0); earth.g.scale.setScalar(1); earth.spin.rotation.set(0.25, -1.4 + t * 0.03, 0); earth.sun.set(-7, 2.0, 4.2);
          earth.set({ uSunK: 1.95 + 1.6 * q, uSunC: [1, 0.95, 0.86], uReal: 1 - ease(72.5, 75, t), uVeg: 1 - ease(72, 76, t), uHeat: [27 + 60 * q, 45 - 25 * q], uDry: ease(74, 81, t), uCloud: key([[71, 0.5], [76, 0.92], [80, 0.55], [83, 0.12]], t), uCloudC: [1, 0.97, 0.92], uAir: [0.3 + 0.4 * q, 0.5, 1 - 0.55 * q], uLava: 0.14 * ease(81, 84, t) });
          view({ dist: key([[71, 3.4], [84, 2.9]], t), yaw: 0.02, pitch: 0.06, fov: 42, min: 1.3, max: 12 }); S.expo = 1; S.fade = ease(71, 72.2, t) * (1 - ease(82.8, 84, t)); earth.frame(cam, t); return;
        }
        star.g.position.set(0, 0, 0);
        /* true scale, seen from a few AU: the Sun reaches the orbits */
        const R = s.AU, wide = s.orbit || 1 / s.M; star.g.visible = true; const cool = ease(8, 60, s.R);
        star.set({ R: Math.max(R, 1e-5), col: K.hot(s.T).map((c, i) => mix(c, [1, 0.27, 0.05][i], cool)), gain: mix(4.5, 1.35, cool), glow: mix(1.1, 0.5, cool), cell: mix(1.2, 0.34, cool), spot: 0, dot: mix(1.1, 0, ease(20, 110, s.R)) * (wd ? 1.5 : 1), dotS: 0.22, soft: 0.5 * cool });
        for (let i = 0; i < 4; i++) { const [id, a0, n, , per] = ORB[i], A = a0 / s.M, gone = id !== "Mars" && (a >= D.LIFE[id].end.age || t > 104), vis = !gone && !wd; rings[i].visible = pearls[i].visible = vis; if (!vis) continue; rings[i].scale.setScalar(A); const w = t * 0.35 / per + i * 1.9; pearls[i].position.set(A * Math.cos(w), 0, A * Math.sin(w)); pearls[i].scale.setScalar(0.016); S.labels.push([pearls[i].position, 0.03, n]); }
        if (wd) { gas.on = neb > 0.002; gas.scale = 1; gas.set({ uCloud: 0, uDisc: 0, uJet: 0, uGap: 0, uStop: 0, uShell: neb, uShellR: key([[118, 0.25], [126, 1.25], [138, 2.0]], t), uLight: [0, 0, 0] }); }
        view({ dist: key([[84, 2.6], [100, 5.4], [106, 3.0], [115, 4.2], [121, 4.4], [138, 6.0]], t), yaw: 0.6 + (t - 84) * 0.015, pitch: key([[84, 0.42], [104, 0.26], [122, 0.35], [138, 0.12]], t), fov: 46, min: 0.8, max: 30 }); S.expo = 1; S.white = 0.5 * ease(117.6, 118.6, t) * (1 - ease(118.6, 121, t)); S.fade = ease(84, 85.4, t) * (1 - ease(136.6, 138, t));
      };
      return S;
    },
  };
})();
