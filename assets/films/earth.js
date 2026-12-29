/* SKY-174: 4.5 billion years of the Earth. From 540 million years ago the land is the PALEOMAP reconstruction (Scotese & Wright 2018);
   older land is made up, because no map of it exists. Distances to the Moon and the Sun are not to scale. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, G = window.FilmGlobe, { ease, key, mix } = K, L = (vi, en) => ({ vi, en }), HIT = 37, ROCK = 149;
  const FX = () => window.FilmFxEarth, D = Math.PI / 180;
  /* film second -> million years ago */
  const AGO = [[0, 4567], [13, 4560], [30, 4520], [37, 4500], [52, 4480], [62, 4400], [74, 3700], [88, 2450], [96.98, 2000], [97.02, 720], [107, 640], [112, 540], [121, 300], [128, 250], [136, 150], [143, 100], [145.5, 66], [156, 66], [161, 50], [166.5, 0.021], [171.5, 0]], ago = (t) => { for (let i = 1; i < AGO.length; i++) if (t <= AGO[i][0]) { const a = AGO[i - 1], b = AGO[i]; return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0])); } return 0; };
  const MAPS = [[84, "m0"], [94, "m1"], [107, "m1"], [112, 540], [121, 300], [128, 250], [136, 150], [143, 100], [145.5, 66], [156, 66], [161, 50], [166, 0]];
  const CH = [
    [0, L("Đĩa bụi quanh Mặt Trời", "A disc of dust around the Sun"), L("Bụi dính vào nhau thành sỏi, thành đá, rồi thành những khối lớn hàng kilômét.", "Dust sticks together into pebbles, then rocks, then bodies kilometres across."), "mod"],
    [13, L("Trái Đất lớn dần", "The Earth grows"), L("Va chạm liên tục làm hành tinh non trẻ nóng chảy. Sắt nặng chìm xuống thành lõi.", "Endless collisions melt the young planet. Heavy iron sinks to form the core."), "mod"],
    [30, L("Cú va tạo ra Mặt Trăng", "The blow that made the Moon"), L("Một hành tinh cỡ Sao Hỏa, thường gọi là Theia, đâm vào Trái Đất. Mảnh vỡ bay lên quỹ đạo rồi kết lại thành Mặt Trăng.", "A planet about the size of Mars, often called Theia, hits the Earth. The debris goes into orbit and gathers into the Moon."), "mod"],
    [52, L("Vỏ đá đầu tiên", "The first crust"), L("Biển dung nham nguội dần và đóng vỏ. Mặt Trăng khi đó ở gần hơn bây giờ rất nhiều.", "The sea of lava cools and grows a crust. The Moon is much closer than it is today."), "mod"],
    [62, L("Mưa và biển", "Rain and seas"), L("Hơi nước ngưng tụ thành mưa. Tinh thể zircon 4,4 tỷ năm tuổi cho thấy có thể đã có nước lỏng từ rất sớm.", "Steam turns to rain. Zircon crystals 4.4 billion years old suggest that liquid water came very early."), "mod"],
    [74, L("Sự sống đầu tiên", "First life"), L("Vi sinh vật để lại dấu vết trong đá khoảng 3,5 tỷ năm tuổi. Không khí chưa có oxy, bầu trời có lúc có thể phủ sương màu cam.", "Microbes leave traces in rocks about 3.5 billion years old. The air has no oxygen, and the sky may at times have been hazy orange."), "mod"],
    [88, L("Oxy xuất hiện", "Oxygen arrives"), L("Khoảng 2,4 tỷ năm trước, vi khuẩn lam bắt đầu làm không khí có oxy. Vị trí lục địa thời này là hình dung.", "About 2.4 billion years ago, cyanobacteria begin to fill the air with oxygen. The place of the land at this time is imagined."), "mod"],
    [97, L("Quả cầu tuyết", "Snowball Earth"), L("Băng tràn tới gần xích đạo, có thể phủ gần kín hành tinh. Núi lửa nhả CO₂ rồi làm băng tan.", "Ice reaches almost to the equator and may have covered nearly the whole planet. Carbon dioxide from volcanoes later melts it."), "mod"],
    [110, L("Sự sống bùng nổ", "Life takes off"), L("Kỷ Cambri: phần lớn các nhóm động vật chính xuất hiện dưới biển. Trên đất liền gần như chưa có gì.", "The Cambrian: most main groups of animals appear in the sea. The land is still almost bare."), "mod", "world=earth&era=540"],
    [119, L("Siêu lục địa Pangaea", "The supercontinent Pangaea"), L("Rừng phủ xanh đất liền. Các lục địa dồn lại thành một khối duy nhất.", "Forests turn the land green. The continents gather into a single one."), "mod", "world=earth&era=300"],
    [132, L("Thời khủng long", "Age of the dinosaurs"), L("Pangaea tách ra, Đại Tây Dương mở dần. Khí hậu ấm và hai cực gần như không có băng.", "Pangaea breaks apart and the Atlantic opens. The climate is warm and the poles have little or no ice."), "mod", "world=earth&era=150"],
    [145.5, L("Ngày tàn của khủng long", "The end of the dinosaurs"), L("Một tiểu hành tinh rộng khoảng 10 km đâm xuống vùng Yucatán. Bụi và muội che Mặt Trời, khoảng ba phần tư số loài biến mất.", "An asteroid about 10 km wide strikes Yucatán. Dust and soot hide the Sun, and about three quarters of all species disappear."), "mod", "world=earth&era=66"],
    [157.5, L("Thời của thú", "Age of mammals"), L("Ấn Độ húc vào châu Á, dãy Himalaya bắt đầu dựng lên.", "India runs into Asia and the Himalaya begins to rise."), "mod", "world=earth&era=50"],
    [164.5, L("Kỷ băng hà", "The last ice age"), L("21.000 năm trước, băng dày hàng kilômét phủ Bắc Mỹ và Bắc Âu. Biển thấp hơn bây giờ khoảng 120 m.", "21,000 years ago, ice kilometres thick covers North America and northern Europe. The sea is about 120 m lower than today."), "mod"],
    [171, L("Hôm nay", "Today"), L("Ảnh vệ tinh thật của NASA. Về đêm, ánh đèn cho thấy nơi hơn tám tỷ người đang sống.", "Real satellite pictures from NASA. At night, the lights show where more than eight billion people live."), "obs", "world=earth&era=0"],
  ];
  window.FilmEarth = {
    id: "earth", dur: 192, name: L("4,5 tỷ năm Trái Đất", "4.5 billion years of the Earth"), sub: L("Từ biển dung nham tới thành phố sáng đèn", "From a sea of lava to cities full of light"), chapters: CH, booms: [[19, 0.3], [25, 0.35], [HIT, 1], [ROCK, 1]], ago, mood: (t) => ({ bright: key([[0, 0.2], [30, 0.35], [37, 0.9], [46, 0.3], [62, 0.35], [97, 0.5], [102, 0.75], [110, 0.45], [148.9, 0.5], [149.5, 1], [155, 0.1], [171, 0.6], [192, 0.3]], t), air: key([[0, 0.1], [13, 0.4], [37, 1], [50, 0.4], [66, 0.7], [90, 0.3], [102, 0.9], [112, 0.3], [149, 0.3], [150, 1], [160, 0.3], [192, 0.2]], t), key: t < 37 ? 0.7937 : t < 62 ? 0.7071 : t < 97 ? 0.8909 : t < 110 ? 1.1225 : t < 149 ? 1 : t < 158 ? 0.7071 : 1 }),
    clock(t, lang) { const a = ago(t), en = lang === "en", loc = en ? "en-US" : "vi-VN"; if (a <= 0.0005) return en ? "Today" : "Hôm nay"; if (a < 1) { const y = Math.round(a * 1000) * 1000; return y < 1000 ? (en ? "Today" : "Hôm nay") : y.toLocaleString(loc) + (en ? " years ago" : " năm trước"); } if (a >= 1000) return (a / 1000).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (en ? " billion years ago" : " tỷ năm trước"); return Math.round(a).toLocaleString(loc) + (en ? " million years ago" : " triệu năm trước"); },
    async build(low) {
      const F = FX(), ids = [...new Set(MAPS.map((m) => m[1]))], land = {}, maps = {}; await Promise.all(ids.map(async (i) => { land[i] = await (typeof i === "string" ? G.made(+i[1]) : G.land(i)); })); const [day, night, md] = await Promise.all([...["earth_day_2k.webp", "earth_night_2k.webp"].map((n) => G.pic("./assets/planets/" + n)), F.models(low)]);
      const back = new T.Scene(), front = new T.Scene(), sky = K.stars(low ? 3500 : 6500, 21), gas = new K.Gas(), sun = new K.Star(), dust = F.dustSky(), E = new G.Globe(), M = new G.Globe({ hd: true, moon: true }), Th = new G.Globe(); gas.steps = low ? 26 : 44; back.add(dust, sky, sun.g); front.add(E.g, M.g, Th.g);
      E.set({ uDay: day, uNight: night, uBase: [0.035, 0.029, 0.027] });
      for (const i of ids) maps[i] = G.ages(i); E.upgrade([maps.m0]); M.set({ uBase: [0.05, 0.043, 0.04] }); Th.set({ uA: land.m1, uB: land.m1, uSea: -6, uVeg: 0, uCloud: 0, uHeat: [90, 0], uBase: [0.055, 0.040, 0.036], uDay: day, uNight: night });
      const rnd = K.rng(5), add = (...o) => { for (const x of o) front.add(x); return o[0]; };
      /* rocks of the young disc */
      const discMat = F.rockMat(md.rocks); Object.assign(discMat.uniforms.uPoint, { value: 0 }); discMat.uniforms.uLight.value.set(4.6, 3.1, 1.9); discMat.uniforms.uRim.value.set(1.5, 0.75, 0.3); discMat.uniforms.uFill.value.set(0.045, 0.030, 0.028); discMat.uniforms.uFogC.value.set(0.075, 0.038, 0.02); discMat.uniforms.uFogK.value = 0.35;
      const per = low ? 36 : 70, disc = [0, 1, 2, 3].map((k) => new F.Swarm(md.geo["rock" + k], discMat, per)), DR = Array.from({ length: per * 4 }, (_, i) => ({ x: rnd(), y: rnd() * 2 - 1, z: rnd(), s: 0.0035 + 0.017 * Math.pow(rnd(), 5), v: 0.004 + 0.014 * rnd(), w: 0.15 + 0.7 * rnd() })); add(...disc.map((d) => d.mesh));
      const grains = add(F.stream(low ? 7000 : 14000));
      /* bodies that fall on the growing Earth */
      const rockM = F.rockMat(md.rocks), heroM = F.rockMat(md.hero), inc = new F.Swarm(md.geo.rock0, rockM, 8), incT = add(F.trail(low ? 700 : 1600)), ej = [0, 1, 2].map((i) => add(F.ejecta(low ? 2600 : 5000, 60 + i))); add(inc.mesh);
      const IMP = [[14.6, -0.25, 0.35], [16.8, 0.55, 0.05], [19, -0.05, -0.22], [21.2, 0.75, 0.42], [23.2, -0.6, 0.05], [25, 0.2, 0.25], [26.8, -0.35, -0.3], [28.6, 0.5, 0.12]];
      /* the great blow */
      const spray = add(F.theia(low ? 30000 : 52000)), flash = add(F.flare()), flash2 = add(F.flare()), fm = F.fragMat(), frags = Array.from({ length: 16 }, (_, i) => add(new T.Mesh(md.geo["frag" + i], fm))), FR = frags.map(() => ({ r: 1.5 + rnd() * 1.9, a: rnd() - 0.5, h: rnd() - 0.5, s: 0.20 + 0.26 * rnd() * rnd(), d: rnd() * 0.8, w: 0.6 + rnd() * 1.6 }));
      const nd = low ? 40 : 80, deb = [1, 3].map((k) => new F.Swarm(md.geo["rock" + k], rockM, nd)), DB = Array.from({ length: nd * 2 }, () => ({ r: 1.5 + rnd() * 2.2, a: rnd() - 0.5, h: rnd() - 0.5, s: 0.010 + 0.045 * Math.pow(rnd(), 3), d: rnd() * 1.4, w: 0.5 + rnd() * 2 })); add(...deb.map((d) => d.mesh));
      const lets = new F.Swarm(md.geo.rock2, rockM, 6), disk = add(F.sheet()), liquid = add(F.melt(low ? 36 : K.tier === 1 ? 52 : 72)), ktCurtain = add(F.curtain()), ktFall = add(F.streaks(low ? 6000 : 14000, 23)), ball = add(F.fireball()); add(lets.mesh);
      /* volcanoes (ride on the turning globe) */
      const smoke = F.plumes(low ? 5000 : 9000, 5); E.spin.add(smoke);
      /* the asteroid */
      const hero = new F.Swarm(md.geo.hero, heroM, 1), astT = add(F.trail(low ? 1800 : 3600)); add(hero.mesh);
      /* tonight */
      const glow = F.aurora(); E.spin.add(glow);

      const S = { back, front, gas, labels: [], expo: 1, bloom: 0.07, fade: 1 };
      const up = new T.Vector3(0, 1, 0), p = new T.Vector3(), q = new T.Vector3(), o = new T.Vector3(), mp = new T.Vector3(), cp = new T.Vector3(), cf = new T.Vector3(), cr = new T.Vector3(), cu = new T.Vector3(), qa = new T.Quaternion(), qb = new T.Quaternion(), m1 = new T.Matrix4(), m2 = new T.Matrix4();
      const dirAz = (out, az, el) => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      const geoDir = (out, lat, lon) => dirAz(out, lon * D, lat * D);
      /* slow turn of the camera round the world; all layouts are laid out from it */
      const Y = (t) => key([[13, 0.3], [30, 0.5], [52, 0.62], [62, 0.9], [74, 1.1], [110, 1.5], [145.5, 1.9], [171, 2.3], [192, 2.6]], t);
      const LON = [[84, 150], [96.5, 170], [97, 170], [97.02, 10], [109, 40], [112, 8], [118, -4], [121, 0], [131, 14], [134, -5], [145.5, -40]], AFTER = [[157.5, -48], [160, 58], [164.5, 80], [166, -55], [170.5, -40], [172.5, 80], [177, 115]];
      const HITAZ = Y(HIT), YUC = -75, spinAt = (t) => { if (t < 84) return Y(t) - 150 * D + (t - 84) * 0.05; if (t < 145.5) return Y(t) - key(LON, t) * D; if (t < 157.5) return Y(ROCK) - (aspect < 1 ? 0.62 : 0.92) - YUC * D + (t - ROCK) * 0.012; return Y(t) - key(AFTER, t) * D; };
      /* the great blow: where the two worlds touch, and how Theia comes */
      const CD = dirAz(new T.Vector3(), HITAZ + 1.12, 0.18), TG = new T.Vector3().crossVectors(up, CD).normalize(), VIN = new T.Vector3().copy(CD).multiplyScalar(-0.72).addScaledVector(TG, 0.69).normalize(), A0 = Math.atan2(CD.x, CD.z);
      const theiaAt = (out, age) => { out.copy(CD).multiplyScalar(1.50); if (age < 0) out.addScaledVector(VIN, age * 0.17 + age * age * -0.006); else out.addScaledVector(VIN, 0.55 * (1 - Math.exp(-age * 1.1))).addScaledVector(CD, -0.22 * age); return out; };
      const moonAt = (out, t) => { const a = HITAZ + 1.0 + (t - 50) * (t < 50 ? 0.085 : 0.018), r = key([[HIT, 2.75], [52, 2.75], [62, 3.4], [74, 6]], t); return out.set(Math.sin(a) * r, 0.14 * r, Math.cos(a) * r); };
      /* a camera given as: what it looks at, how far, from which side; near = do not step back on tall screens */
      let aspect = 1;
      const aim = (cam, view, c) => {
        aspect = cam.aspect; /* in a wide frame the words lie over the lower third: the whole globe is drawn a little smaller and higher */
        const tall = K.clamp(0.92 / cam.aspect, 1, 1.75), wide = K.clamp((cam.aspect - 1) / 0.8, 0, 1) * (1 - (c.near || 0)), dist = c.dist * mix(tall, 1, c.near || 0) * (1 + 0.10 * wide), fov = (c.fov || 42) * (cam.aspect < 0.8 ? 1 + 0.12 * (c.near || 0) : 1);
        view({ at: c.at, dist, yaw: c.yaw, pitch: c.pitch, fov, near: 1, min: 0.3, max: 60, far: 900 }); cam.rotateX(-Math.atan(2 * (c.shift == null ? 0.07 + 0.055 * wide : c.shift) * Math.tan(fov * D / 2))); cam.updateMatrixWorld(true);
        /* the same place without the hand's turning: things are laid out from it */
        dirAz(q, c.yaw, c.pitch); cp.set(...c.at).addScaledVector(q, dist); cf.copy(q).negate(); cr.crossVectors(cf, up).normalize(); cu.crossVectors(cr, cf);
      };
      const fromCam = (out, right, upward, ahead) => out.copy(cp).addScaledVector(cr, right).addScaledVector(cu, upward).addScaledVector(cf, ahead);
      /* globe shots between 62 and 177: t, distance, pitch, height looked at, near, sun azimuth from the camera, sun height */
      const SHOT = [[62, 3.6, 0.26, 0, 0, -1.7, 0.30], [73, 3.3, 0.2, 0, 0, -1.35, 0.3], [75.5, 3.3, 0.24, 0.05, 0.15, -0.95, 0.3], [87, 3.0, 0.2, 0.08, 0.2, -0.85, 0.3], [89.5, 3.4, 0.2, 0, 0, -0.75, 0.3], [96.5, 3.3, 0.22, 0, 0, -0.8, 0.3], [98.8, 2.75, 0.36, 0.2, 0.4, -1.5, 0.16], [109, 2.55, 0.42, 0.22, 0.4, -1.35, 0.18], [111.5, 2.9, 0.02, 0.1, 0.2, -0.85, 0.32], [118, 3.2, -0.04, 0, 0, -0.8, 0.32], [120.5, 3.7, 0.2, 0, 0, -0.75, 0.32], [131, 3.4, 0.24, 0, 0, -0.85, 0.3], [134, 2.7, 0.34, 0.22, 0.4, -1.05, 0.28], [145.5, 2.6, 0.38, 0.22, 0.4, -0.9, 0.3],
        [157.5, 3.8, 0.22, 0, 0, -1.3, 0.35], [160, 3.25, 0.3, 0, 0, -0.7, 0.3], [163.5, 3.1, 0.3, 0, 0, -0.7, 0.3], [166.2, 3.0, 0.82, 0, 0, -0.9, 0.3], [170.5, 3.0, 0.86, 0, 0, -0.8, 0.3], [172.8, 3.45, 0.3, 0, 0, -0.7, 0.3], [177, 3.0, 0.24, 0, 0, -0.9, 0.25]].map((r) => [r[0], r.slice(1)]);
      const sunDir = (az, h) => { E.sun.set(Math.sin(az), h, Math.cos(az)).normalize(); M.sun.copy(E.sun); Th.sun.copy(E.sun); };
      const CUTS = [13, 30, 52, 62, 97, 145.5, 148.25, 150.7, 177];

      S.frame = (t, cam, view, s) => {
        if (s == null) s = t; aspect = cam.aspect;
        S.labels.length = 0; S.white = 0; S.expo = 1; S.bloom = 0.07; flash.material.depthTest = flash2.material.depthTest = false;
        const early = t < 13, sway = 0.025 * Math.sin(s * 0.11);
        let dip = 1; for (const c of CUTS) dip *= ease(0.04, 0.55, Math.abs(t - c)); S.fade = ease(0, 1.4, t) * (1 - ease(189.8, 192, t)) * dip;
        /* everything off, then each shot turns on what it uses */
        for (const x of [E.g, M.g, Th.g, inc.mesh, incT, spray, flash, flash2, smoke, hero.mesh, astT, glow, grains, ...ej, ...frags, lets.mesh, disk, liquid, ktCurtain, ktFall, ball, ...disc.map((d) => d.mesh), ...deb.map((d) => d.mesh)]) x.visible = false;
        gas.on = t < 13; sun.g.visible = early; sky.material.uniforms.uK.value = 0.7; E.spin.quaternion.identity(); E.g.scale.setScalar(1); E.g.quaternion.identity(); M.set({ uMare: ease(73, 90, t) });
        dust.visible = t < 52; dust.u.uT.value = s; dust.u.uK.value = t < 13 ? 0.22 : t < 30 ? 0.30 : 0.26;
        const px = () => cam.__h / (2 * Math.tan(cam.fov * D / 2)), pts = (x, sunv) => { x.visible = true; x.u.uPx.value = px(); x.u.uT.value = s; x.u.uSun.value.copy(sunv || E.sun); };

        /* ---------- 1: the disc ---------- */
        if (early) {
          const ya = 0.5 + t * 0.028 + sway, off = 0.30 * Math.min(1.2, cam.aspect); aim(cam, view, { at: [Math.cos(ya) * off, 0, -Math.sin(ya) * off], dist: key([[0, 1.75], [13, 1.12]], t), yaw: ya, pitch: key([[0, 0.30], [13, 0.17]], t), fov: 50, near: 0.6 });
          discMat.uniforms.uSun.value.copy(cr).multiplyScalar(-0.95).addScaledVector(cu, 0.45).addScaledVector(cf, 0.1).normalize();
          gas.scale = 1; gas.set({ uCloud: 0, uDisc: 0.55, uHole: 0.10, uGap: ease(5, 12, t) * 0.7, uJet: 0, uShell: 0, uLight: K.hot(5200).map((c) => c * 3.4), uAmb: [0.07, 0.07, 0.10], uStop: 0 });
          sun.g.position.set(0, 0, 0); sun.set({ R: 0.022, K: 5200, gain: 5, glow: 1, dot: 0.75, dotS: 0.3, t: s });
          pts(grains); grains.u.uO.value.copy(cp); grains.u.uX.value.copy(cr); grains.u.uY.value.copy(cu); grains.u.uZ.value.copy(cf); discMat.uniforms.uT.value = s; dust.u.uSun.value.set(-Math.sin(ya), 0.05, -Math.cos(ya));
          const wide = Math.min(1.3, Math.max(0.6, cam.aspect));
          disc.forEach((sw, k) => { sw.mesh.visible = true; for (let i = 0; i < per; i++) { const d = DR[k * per + i]; let depth = 0.14 + 1.5 * d.z * d.z, x = (((d.x + s * d.v * (0.5 + 0.2 / depth)) % 1) + 1) % 1 - 0.5, y = d.y * Math.abs(d.y) * (0.04 + depth * 0.36), size = d.s * (0.6 + depth * 0.7), across = x * (0.2 + depth * 1.9);
            /* one boulder and two companions pass very close */
            if (k === 0 && i === 0) { depth = 0.40 - t * 0.006; across = (0.17 - t * 0.017) * wide; y = 0.055 - t * 0.0025; size = 0.040; } else if (k === 1 && i === 0) { depth = 0.66; across = (-0.33 + t * 0.012) * wide; y = -0.015; size = 0.034; } else if (k === 2 && i === 0) { depth = 0.9; across = (0.12 + t * 0.008) * wide; y = 0.17; size = 0.03; }
            fromCam(p, across, y, depth); sw.put(i, p, size, s * d.w * 0.35, d.x * 9, 0); } sw.done(); });
          S.expo = 0.95; S.bloom = 0.085; return;
        }
        gas.on = false; E.g.visible = true;

        /* ---------- the state of the Earth ---------- */
        const lava = key([[13, 0.95], [28, 0.72], [HIT, 0.66], [HIT + 0.8, 1.15], [46, 1.0], [52, 0.50], [60.5, 0.34], [62.5, 0.12], [65, 0]], t), snow = ease(96.9, 99.5, t) * (1 - ease(108.8, 111.6, t)), ice = ease(164.6, 166.4, t) * (1 - ease(168.6, 171, t)), haze = ease(72, 76, t), warm = ease(119, 135, t) * (1 - ease(150, 164, t)), dark = ease(ROCK + 0.8, ROCK + 4, t) * (1 - ease(157.5, 161.5, t)), steam = ease(56, 63, t) * (1 - ease(67, 73, t));
        const orange = t < 97 ? haze : 0, clearing = t > 88.6 ? ease(89, 95.5, t) : 0, hz = t < 97 ? 0.20 * haze * (1 - ease(95.5, 96.5, t)) : 0;
        let i = 0; while (i + 1 < MAPS.length && MAPS[i + 1][0] <= t) i++; const A = MAPS[i], B = MAPS[Math.min(i + 1, MAPS.length - 1)];
        const into = A === B || t < A[0] ? 0 : ease(A[0] + (B[0] - A[0]) * 0.15, B[0], t);
        E.set({ uA: land[A[1]], uB: land[B[1]], uReal: ease(169, 172, t) }); E.age(maps[A[1]], maps[B[1]], into);
        /* today's clouds lie where they were seen; over older ground the same weather is turned to another place */
        E.set({ uShift: t < 62 ? 1.3 : t < 97 ? 2.9 : t < 112 ? 4.4 : t < 145.5 ? 0.9 : t < 157.5 ? 5.3 : t < 164 ? 3.6 : 0, uLava: lava,
          uSea: t < 74 ? mix(-5.6, -0.25, ease(62.6, 73, t)) : t < 97 ? -1.0 : -0.12 * ice, uVeg: ease(113, 121, t), uHeat: [27 + 4 * warm - 47 * snow - 6 * ice, mix(mix(45, 30, warm), 46, ice) - 6 * snow], uDry: 0, uReal: ease(169, 172, t),
          uCloud: key([[56, 0], [62, 0.9], [69, 0.9], [74, 0.42], [88, 0.42], [92, 0.55], [97, 0.55], [99.5, 0.16], [106, 0.14], [110, 0.52], [145.5, 0.52], [157.5, 0.55], [166, 0.42], [192, 0.52]], t), uCloudC: [1 - 0.55 * dark - 0.1 * steam, 1 - 0.65 * dark - 0.14 * haze * (1 - clearing) - 0.1 * steam, 1 - 0.75 * dark - 0.36 * haze * (1 - clearing) - 0.08 * steam],
          uAir: [mix(0.24, 0.85, Math.max(orange * (1 - clearing), dark * 0.5)), mix(0.48, 0.42, orange * (1 - clearing)), mix(1, 0.16, Math.max(orange * (1 - clearing), dark * 0.8))], uAirK: key([[13, 0.14], [52, 0.3], [66, 1], [192, 1]], t) * (1 - 0.4 * dark), uHaze: hz + 0.16 * steam + 0.12 * dark,
          uSunK: key([[13, 2.3], [97, 2.2], [101, 1.65], [107, 1.7], [112, 2.0], [192, 2.0]], t) - 1.1 * dark, uWater: [mix(0.007, 0.012, haze * (1 - clearing)), mix(0.030, 0.060, haze * (1 - clearing)), mix(0.080, 0.045, haze * (1 - clearing))], uShoal: [0.028, mix(0.17, 0.20, haze * (1 - clearing)), mix(0.22, 0.10, haze * (1 - clearing))], uCity: ease(176, 179, t), uAmb: 0.010 + 0.004 * dark + 0.004 * ease(60, 64, t) * (1 - ease(71.5, 74.5, t)),
          uThin: (t >= 120 && t < 145.5) || t >= 157.5 ? 0.26 : 0, uSnow: snow, uRust: ease(89.5, 93.5, t) * (1 - ease(97, 99, t)), uAlgae: ease(75, 80, t) * (1 - ease(89, 94, t)), uStorm: ease(60, 64, t) * (1 - ease(71.5, 74.5, t)), uSheet: ice, uSpark: t > 171 ? 1 : 0, uFireK: 0, uVeilK: 0, uRing: 0, uHit: [0, 1, 0, 0], uSweep: [0, 1, 0, -2] });
        for (const v of E.u.uImp.value) v.w = -1;
        /* under the veil the world goes dark, cold and still */
        const cold = ease(153.2, 156.4, t) * (1 - ease(157.6, 160.5, t)); if (cold > 0) E.set({ uSunK: E.u.uSunK.value * (1 - 0.5 * cold), uAirK: E.u.uAirK.value * (1 - 0.3 * cold) });
        if (t < 145.5 || t >= 157.5) E.spin.rotation.y = spinAt(t); else E.spin.rotation.y = spinAt(t);
        S.hd = E.swap() >= 1;
        E.u.uKT.value.w = 0; E.u.uBulge.value.w = 0; Th.u.uBulge.value.w = 0; if (E.hdAir) { E.hdAir.material.side = T.FrontSide; E.hdAir.material.depthTest = true; }
        const geo = (out, w) => out.copy(w).applyAxisAngle(up, -E.spin.rotation.y);

        /* ---------- 2: the Earth grows ---------- */
        if (t < 30) {
          const yaw = Y(t) + sway, size = key([[13, 0.66], [29, 0.97]], t); E.g.scale.setScalar(size);
          aim(cam, view, { at: [0, 0, 0], dist: key([[13, 3.5], [22, 3.9], [30, 4.3]], t), yaw, pitch: key([[13, 0.22], [30, 0.30]], t), near: 0.2 }); sunDir(Y(t) - 1.2, 0.3); dust.u.uSun.value.copy(E.sun); rockM.uniforms.uSun.value.copy(E.sun); rockM.uniforms.uRim.value.set(1.6, 0.5, 0.12); rockM.uniforms.uFill.value.set(0.20, 0.08, 0.035); rockM.uniforms.uT.value = s;
          inc.mesh.visible = true; let slot = 0, live = -1;
          for (let k = 0; k < IMP.length; k++) { const [ti, off, el] = IMP[k], age = t - ti, spin = spinAt(ti); dirAz(p, Y(ti) + off, el); o.copy(p).applyAxisAngle(up, -spin); if (age >= 0 && age < 7) E.u.uImp.value[k % 6].set(o.x, o.y, o.z, age);
            p.copy(o).applyAxisAngle(up, E.spin.rotation.y);
            /* the body on its way in */
            const way = (t - ti + 2.2) / 2.2; const R = dirAz(q, Y(ti) + off + (k % 2 ? 1.0 : -1.0), el + (k % 3 === 0 ? 0.55 : -0.1)); if (way > 0 && way < 1) { const from = o.copy(R).multiplyScalar(2.6 * size).addScaledVector(p, size); const at = from.clone().lerp(p.clone().multiplyScalar(size), way * way * 0.5 + way * 0.5); inc.put(k, at, 0.065 + 0.04 * (k % 3 === 0 ? 1 : 0), s * 2.2, k + 1.3, 0.25 + 0.6 * ease(0.6, 1, way)); live = k; pts(incT); incT.u.uA.value.copy(from); incT.u.uC.value.copy(p).multiplyScalar(size); incT.u.uB.value.copy(from).add(incT.u.uC.value).multiplyScalar(0.5); incT.u.uU.value = way * way * 0.5 + way * 0.5; incT.u.uLen.value = 0.28; incT.u.uW.value = 0.045; incT.u.uK.value = 0.55 + 0.45 * ease(0.5, 1, way); } else inc.hide(k);
            if (age >= 0 && age < 3.4 && slot < 3) { const e = ej[slot++]; pts(e); e.u.uP.value.copy(p); e.u.uAge.value = age; e.u.uSize.value = k % 3 === 0 ? 1.35 : 1.0; e.u.uCool.value = 0.75; e.u.uR.value = 1; e.scale.setScalar(size); if (age < 0.7) { const f = slot % 2 ? flash : flash2; f.visible = true; f.position.copy(p).multiplyScalar(size * 1.04); f.u.uS.value = 0.5; f.u.uK.value = 1.3 * Math.exp(-age * 5); f.u.uC.value.set(1, 0.72, 0.4); } }
          }
          void live; inc.done(); S.expo = 1.02;
        }
        /* ---------- 3: Theia ---------- */
        else if (t < 52) {
          dust.u.uSun.value.copy(dirAz(o, HITAZ + Math.PI - 0.5, 0.02));
          const age = t - HIT, yaw = HITAZ + (t - HIT) * 0.006 + sway * 0.6; moonAt(mp, t);
          /* before the blow the frame is fitted to the two bodies; after it the camera pulls back to watch the ring */
          theiaAt(o, age); const k = 1 - ease(-0.3, 1.6, age), rx = Math.cos(yaw), rz = -Math.sin(yaw), side = o.x * rx + o.z * rz, mid = (side + 0.55 - 1.05) / 2, half = (side + 0.55 + 1.05) / 2, tv = Math.tan(21 * D), fit = Math.max(half / (0.86 * tv * cam.aspect), 1.0 / (0.58 * tv));
          const at = key([[30, [CD.x * 0.6, 0.1, CD.z * 0.6]], [39.5, [CD.x * 0.6, 0.1, CD.z * 0.6]], [43.5, [0, 0, 0]], [48.5, [0, 0, 0]], [52, [mp.x * 0.42, mp.y * 0.42, mp.z * 0.42]]], t), tall = cam.aspect < 1 ? 1 + 0.75 * Math.min(1, (1 - cam.aspect) * 2) : 1;
          const far = key([[37, 5.4], [40, 5.6], [44, 8.0], [48.5, 7.0], [52, 6.6]], t) * (cam.aspect < 1 ? tall * 0.96 : 1), atK = [mix(at[0], rx * mid + o.x * 0.04, k), mix(at[1], o.y * 0.5, k), mix(at[2], rz * mid + o.z * 0.04, k)];
          aim(cam, view, { at: atK, dist: mix(far, fit, k), yaw, pitch: key([[30, 0.16], [37, 0.2], [38.6, 0.48], [40, 0.58], [44.5, 0.55], [48, 0.45], [52, 0.2]], t), near: 1, fov: 42 });
          sunDir(HITAZ - 0.62, 0.34); rockM.uniforms.uSun.value.copy(E.sun); rockM.uniforms.uRim.value.set(1.2, 0.5, 0.15); rockM.uniforms.uFill.value.set(0.14, 0.07, 0.04); rockM.uniforms.uT.value = s;
          /* Theia coming, then sinking into the Earth */
          const pull = ease(-4.5, 0, age) * (1 - ease(0, 0.9, age));
          /* the two bodies pull each other into eggs before they touch; then Theia smears over the wound and flows away */
          const drawn = ease(-3.2, -0.05, age);
          if (age < 0.75) { Th.g.visible = true; theiaAt(Th.g.position, age);
            const r = 0.55 * (1 - 0.62 * ease(-0.1, 0.75, age)), flat = ease(0, 0.6, age); q.copy(Th.g.position).normalize(); Th.g.quaternion.setFromUnitVectors(p.set(0, 0, 1), q);
            Th.g.scale.set(r * (1 - 0.06 * drawn + 0.25 * flat), r * (1 - 0.06 * drawn + 0.15 * flat), r * (1 + 0.16 * drawn - 0.3 * flat));
            Th.set({ uLava: key([[30, 0.30], [36, 0.5], [HIT + 0.5, 1.15]], t), uOld: 1 - ease(-0.5, 0.6, age), uSunK: 2.6, uAirK: 0.16, uAir: [0.8, 0.45, 0.25], uHit: [0, 0, 1, 0] });
            /* the side that meets the Earth is drawn out and heats first */
            Th.g.updateMatrixWorld(true); Th.ball.getWorldQuaternion(qa).invert(); q.copy(CD).negate().applyQuaternion(qa); Th.u.uBulge.value.set(q.x, q.y, q.z, 0.34 * drawn);
            if (age > -1.6) { Th.u.uHit.value.set(q.x, q.y, q.z, 0.30 * ease(-1.6, 0, age) + 0.8 * ease(0, 0.4, age)); Th.set({ uRing: Math.max(0, age) * 1.2 }); } }
          /* the Earth bulges towards Theia, then the struck limb swells and rings */
          { const amp = 0.09 * drawn * (1 - ease(0, 0.3, age)) + (age > 0 ? 0.20 * Math.exp(-age * 0.55) * ease(0, 0.35, age) * (0.75 + 0.25 * Math.cos(age * 4.2)) : 0);
            E.g.updateMatrixWorld(true); E.ball.getWorldQuaternion(qa).invert(); if (age > 0) q.copy(CD); else q.copy(theiaAt(p, age)).normalize(); q.applyQuaternion(qa); E.u.uBulge.value.set(q.x, q.y, q.z, amp); }
          /* the liquid: a mound on the wound, what is left of Theia, the arm wound into orbit and the drops of the splash */
          if (age > -0.12 && age < 5.6) {
            liquid.visible = true; liquid.u.uAge.value = Math.max(0, age); liquid.u.uFlow.value = age * 0.55; liquid.u.uSun.value.copy(E.sun); liquid.u.uK.value = 1 - ease(4.3, 5.6, age);
            /* each piece is a stretch of liquid from one point to the next (or one drop); a stretch whose ends are pinched tears */
            const B = liquid.u.uB.value, C = liquid.u.uE.value, g = Math.max(0, age), born = ease(-0.12, 0.3, age), TG = o.crossVectors(up, CD).normalize(); let n = 0;
            const link = (v3, rad, w3, rad2) => { B[n].set(v3.x, v3.y, v3.z, rad); C[n++].set(w3.x, w3.y, w3.z, rad2); }, ring = (out, a, rad, y) => out.set(Math.sin(a) * rad, y, Math.cos(a) * rad);
            const w = new T.Vector3(), chain = (count, point) => { let had = 0; for (let i = 0; i < count; i++) { const rad = point(i, p); if (i) link(w, had, p, rad); w.copy(p); had = rad; } };
            /* the mound on the wound, smeared down range */
            chain(5, (i, out) => { out.copy(CD).addScaledVector(TG, (i - 0.8) * (0.07 + 0.17 * ease(0, 1.4, g))).normalize().multiplyScalar(0.99 + 0.05 * born); out.y += 0.07 * Math.sin(i * 2.6) * born; return (0.27 - 0.035 * i) * born * (1 - ease(1.2, 3.2, g)); });
            /* what is left of Theia, drawn into a comma */
            theiaAt(q, 0); const r0 = q.length(), away = ease(0, 2.6, g);
            chain(7, (i, out) => { const s2 = i / 6; ring(out, A0 + away * (0.2 + 0.95 * s2), mix(r0, 1.45 + 0.55 * Math.sin(s2 * 2.6), away), CD.y * (1 - 0.6 * away) + 0.12 * Math.sin(i * 4.1) * away);
              return (0.30 - 0.026 * i) * born * (1 - (i % 2 ? 0.8 : 0.45) * ease(1.0, 3.2, g)) * (1 - ease(2.6 + s2, 4.6 + s2, g)); });
            /* the arm: one long tongue wound into orbit, which the faster inner orbits stretch until it breaks into drops */
            chain(25, (i, out) => { const s2 = i / 24, tear = ease(1.1 + 1.5 * ((i * 7) % 5) / 5, 3.2, g), a = A0 + 0.05 + s2 * Math.min(g * 1.5, 4.6) + Math.min(g, 6) * 0.14, rad = 1.03 + (1.0 * Math.sin(Math.min(s2 * 1.15, 1) * 1.5708) + 0.07 * Math.sin(i * 2.3)) * (1 - Math.exp(-g * 0.95));
              ring(out, a, rad, CD.y * (1 - s2) * Math.exp(-g * 0.8) + 0.05 * Math.sin(i * 1.3) * Math.min(1, g));
              return ((0.21 * (1 - s2) + 0.075) * born * ease(0, 0.2 + s2 * 0.9, g) * (i % 3 === 1 ? 1 - 1.3 * tear : 1 - 0.25 * tear)) * (1 - ease(2.8 + s2, 4.4 + s2, g)) - 0.02 * ease(4, 5, g); });
            /* drops of the splash, on ballistic paths, each drawn out along its way */
            for (let i = 0; i < 12; i++) { const h1 = (i * 0.618) % 1, h2 = (i * 0.383 + 0.2) % 1, sp = 0.45 + 0.85 * h2, rad = (0.035 + 0.065 * h1 * h1) * born * ease(0, 0.3, g) * (1 - ease(2.2 + h2, 3.8 + h2, g));
              q.copy(CD).multiplyScalar(0.55 + 0.6 * h1).addScaledVector(TG, 0.25 + 1.0 * h2); q.y += (h1 - 0.5) * 1.1; q.normalize(); p.copy(CD).addScaledVector(q, sp * g).addScaledVector(CD, -0.16 * g * g);
              const trail = Math.max(0, g - 0.28); w.copy(CD).addScaledVector(q, sp * trail).addScaledVector(CD, -0.16 * trail * trail); link(w, rad * 0.15, p, rad); }
            while (n < 48) { B[n].set(0, 0, 0, 0); C[n++].set(0, 0, 0, 0); }
          }
          if (age > 0) {
            geo(o, CD); E.u.uHit.value.set(o.x, o.y, o.z, 1.5 * Math.exp(-age * 0.20)); E.set({ uRing: 0.05 + age * 0.52 });
            S.white = 0.14 * Math.exp(-age * 7); flash.visible = age < 2.5; flash.position.copy(CD).multiplyScalar(1.16); flash.u.uS.value = 0.8 + age * 0.3; flash.u.uK.value = 0.8 * Math.exp(-age * 2.3) * ease(0, 0.08, age); flash.u.uC.value.set(1, 0.74, 0.45); flash.u.uRay.value = 0.6;
                        pts(spray); spray.u.uT.value = age; spray.u.uFade.value = 0.03 + 0.97 * ease(2.8, 5.0, age); spray.visible = age > 0.9; spray.u.uC.value.copy(CD); spray.u.uMoonP.value.copy(mp); spray.u.uA0.value = A0;
            fm.uniforms.uSun.value.copy(E.sun); fm.uniforms.uT.value = s; fm.uniforms.uHeat.value = Math.exp(-age * 0.11);
            const orbit = (out, d, lag) => { const a1 = Math.max(0, age - lag), grow = 1 - Math.exp(-a1 * 0.75), rad = 1.08 + (d.r - 1.08) * grow + 0.8 * a1 * Math.exp(-a1 * 0.9) * (d.h + 0.5), a = A0 + d.a * 0.7 + 2.9 * Math.pow(1 + (d.r - 1) * 0.55, -1.5) * a1 + d.a * 1.1 * grow, h = d.h * (0.95 * Math.exp(-a1 * 0.32) + 0.08); return out.set(Math.sin(a) * rad, h + CD.y * Math.exp(-a1 * 0.8), Math.cos(a) * rad); };
            frags.forEach((m, k) => { const d = FR[k], gone = ease(7.5 + d.d * 3, 10.5 + d.d * 3, age); m.visible = age > d.d * 0.5 && gone < 1; if (!m.visible) return; orbit(m.position, d, d.d * 0.5); if (age < 2.2) m.visible = false; m.scale.setScalar(d.s * (1 - gone) * ease(0, 0.5, age - d.d * 0.5)); m.rotation.set(k + s * d.w * 0.5, k * 2.3 + s * d.w * 0.33, k * 0.7); });
            deb.forEach((sw, k) => { sw.mesh.visible = true; for (let j = 0; j < nd; j++) { const d = DB[k * nd + j], gone = ease(8 + d.d * 2.5, 12 + d.d * 2.5, age), on = age > d.d; if (!on || gone >= 1) { sw.hide(j); continue; } orbit(p, d, d.d); if (age < 2.2) { sw.hide(j); continue; } sw.put(j, p, d.s * (1 - gone) * ease(0, 0.6, age - d.d), s * d.w, j + k * 31, Math.exp(-(age - d.d) * 0.22)); } sw.done(); });
          }
          /* the glowing sheet close in */
          if (age > 2.2) { disk.visible = true; disk.u.uK.value = ease(2.4, 5.5, age) * (1 - 0.6 * ease(9.5, 13, age)) * (1 - ease(13, 15, age)); disk.u.uAge.value = age; disk.u.uMoonP.value.copy(mp); disk.u.uSun.value.copy(E.sun); }
          /* moonlets grow in the ring and join, one after another */
          const um = spray.u.uM.value; let got = 0; lets.mesh.visible = true;
          for (let k = 0; k < 6; k++) { const tm = 7.2 + k * 1.15, r = 2.15 + 0.19 * ((k * 3) % 6), a = A0 + 1.6 + k * 1.9 + 2.9 * Math.pow(r, -1.5) * (age - 4), g = ease(tm - 2.2, tm, age); p.set(Math.sin(a) * r, 0.05 * Math.sin(k * 7), Math.cos(a) * r).lerp(mp, g * g); um[k].set(p.x, p.y, p.z, tm); got += ease(tm - 0.25, tm + 0.25, age);
            if (age > 3.6 + k * 0.3 && age < tm) lets.put(k, p, (0.11 + 0.045 * ((k * 5) % 3)) * ease(3.6 + k * 0.3, 6 + k * 0.4, age), s * (0.3 + k * 0.05), k * 2.3 + 1, 0.85 * Math.exp(-(age - 3.6) * 0.06)); else lets.hide(k);
            const since = age - tm; if (since > 0 && since < 0.8) { flash2.visible = true; flash2.position.copy(mp); flash2.u.uS.value = 0.65; flash2.u.uK.value = 0.9 * Math.exp(-since * 4) * ease(0, 0.06, since); flash2.u.uC.value.set(1, 0.6, 0.28); flash2.u.uRay.value = 0.25; } }
          lets.done();
          if (age > 6.6) { M.g.visible = true; M.g.position.copy(mp); M.g.scale.setScalar(0.42 * Math.cbrt((got + 0.6) / 6.6) * ease(6.6, 7.6, age)); M.set({ uLava: key([[HIT + 7, 1.0], [52, 0.55]], t), uSunK: 3 }); M.spin.rotation.y = s * 0.05; }
          S.bloom = 0.075; S.expo = 1 - 0.16 * ease(0, 0.5, age) * (1 - ease(3, 8, age));
          if (t > 31.5 && t < 36.2) S.labels.push([Th.g.position, 0.62, L("Theia", "Theia")]);
        }
        /* ---------- 4: first crust, the Moon huge in the sky ---------- */
        else if (t < 62) {
          const yaw = Y(t) + sway * 0.4; aim(cam, view, { at: [0, key([[52, 1.04], [62, 1.0]], t), 0], dist: key([[52, 1.25], [62, 1.02]], t), yaw, pitch: key([[52, 0.11], [62, 0.06]], t), near: 1, shift: 0.02, fov: 46 });
          sunDir(yaw - 1.35, 0.42); q.set(Math.cos(yaw), 0, -Math.sin(yaw)); qa.setFromAxisAngle(q, (t - 57) * 0.011); qb.setFromAxisAngle(up, spinAt(57)); E.spin.quaternion.copy(qa).multiply(qb);
          /* the Moon rises behind the limb */
          const side = Math.min(1, cam.aspect); M.g.visible = true; M.g.position.copy(cp).addScaledVector(cf, 9).addScaledVector(cu, 1.62 + (t - 52) * 0.030).addScaledVector(cr, 1.15 * side - (t - 57) * 0.05); M.g.scale.setScalar(1.0); M.set({ uLava: key([[52, 0.34], [58, 0.12], [62, 0.05]], t), uSunK: 2.7 }); M.spin.rotation.y = Math.atan2(cp.x - M.g.position.x, cp.z - M.g.position.z);
          /* vents on the ground ahead */
          qb.setFromAxisAngle(up, spinAt(57)); const inv = qa.copy(qb).invert(); o.copy(cp).normalize();
          [[0.36, -0.20], [0.56, 0.20], [0.62, -0.42], [0.30, 0.42], [0.78, 0.02]].forEach(([ahead, sideA], k) => { p.copy(o).addScaledVector(cf, Math.tan(ahead) * 0.9).addScaledVector(cr, Math.tan(sideA * Math.min(1, cam.aspect * 0.8))).normalize().applyQuaternion(inv); smoke.u.uV.value[k].set(p.x, p.y, p.z, ease(52.2 + k * 0.5, 55 + k * 0.5, t)); });
          pts(smoke); smoke.u.uSunL.value.copy(E.sun).applyQuaternion(qb.copy(E.spin.quaternion).invert()); smoke.u.uH.value = 0.13; smoke.u.uK.value = 1;
          sky.material.uniforms.uK.value = 0.9; S.expo = 1.0; if (t > 52.8 && t < 60) S.labels.push([M.g.position, 1.05, L("Mặt Trăng", "The Moon")]);
        }
        /* ---------- 12: the asteroid ---------- */
        else if (t >= 145.5 && t < 157.5) {
          /* three views: the rock close to the lens, the blow from low orbit, and the whole world afterwards. Sizes are true:
             the rock is 10 to 12 km, the crater 180 km, 1.4 per cent of the width of the Earth */
          const hitAge = t - ROCK, low_ = t >= 148.25 && t < 150.7, yaw = Y(ROCK) + (t >= 150.7 ? -0.35 * ease(150.7, 157, t) : 0) + sway * 0.3;
          sunDir(Y(ROCK) - 1.05, 0.34);
          const P = geoDir(new T.Vector3(), 22, YUC).applyAxisAngle(up, E.spin.rotation.y); geoDir(o, 22, YUC);
          if (!low_) aim(cam, view, { at: [0, 0, 0], dist: t < 150 ? key([[145.5, 4.6], [148.25, 4.2]], t) : key([[150.7, 2.9], [157.5, 3.8]], t), yaw, pitch: 0.26, near: cam.aspect < 1 ? -0.1 : 0.12 });
          else {
            /* about 700 km up, south of the Gulf of Mexico, looking north over it to the limb */
            const south = p.set(0, -1, 0).addScaledVector(P, P.y).normalize(), back = key([[148.25, 0.27], [150.7, 0.33]], t), high = key([[148.25, 0.105], [150.7, 0.16]], t);
            const eye = q.copy(P).multiplyScalar(Math.cos(back)).addScaledVector(south, Math.sin(back)).addScaledVector(cr.crossVectors(south, P).normalize(), 0.05).normalize().multiplyScalar(1 + high);
            const look = P.clone().multiplyScalar(1.015), upv = eye.clone().normalize(), m4 = new T.Matrix4().lookAt(eye, look, upv), frame = new T.Quaternion().setFromRotationMatrix(m4);
            view({ frame, at: [eye.x, eye.y, eye.z], yaw: 0, pitch: -0.035, fov: cam.aspect < 1 ? 50 : 44, nearPlane: 0.002, far: 900 }); cam.updateMatrixWorld(true);
            cp.copy(eye); cf.copy(look).sub(eye).normalize(); cr.crossVectors(cf, upv).normalize(); cu.crossVectors(cr, cf);
          }
          if (E.hdAir) { const inside = low_; E.hdAir.material.side = inside ? T.BackSide : T.FrontSide; E.hdAir.material.depthTest = !inside; }
          if (t < 148.25) {
            /* dark, tumbling and near: the Earth is still far behind it */
            const u = (t - 145.5) / 2.75, tall = K.clamp(cam.aspect, 0.55, 1.2); fromCam(p, (0.085 - 0.06 * u) * tall, 0.042 - 0.022 * u, 0.42 + 0.42 * u * u);
            heroM.uniforms.uSun.value.copy(E.sun); heroM.uniforms.uLight.value.set(1.5, 1.38, 1.3); heroM.uniforms.uRim.value.set(0.35, 0.42, 0.65); heroM.uniforms.uFill.value.set(0.035, 0.045, 0.07); heroM.uniforms.uT.value = s;
            hero.mesh.visible = true; hero.put(0, p, 0.050, s * 0.55, 4.2, 0); hero.done();
          } else {
            if (hitAge < 0) {
              /* a few seconds in the air: a blinding point and the short straight wake behind it */
              const u = (t - 148.25) / 0.75, from = q.copy(P).multiplyScalar(1.075).addScaledVector(cr, 0.075);
              p.copy(from).lerp(P, u * u); flash.visible = true; flash.position.copy(p); flash.u.uS.value = 0.022 + 0.022 * u; flash.u.uK.value = 2.6; flash.u.uC.value.set(1, 0.92, 0.8); flash.u.uRay.value = 0.12;
              pts(astT); astT.u.uA.value.copy(from); astT.u.uB.value.copy(from).lerp(P, 0.5); astT.u.uC.value.copy(P); astT.u.uU.value = u * u; astT.u.uLen.value = 0.5; astT.u.uW.value = 0.0045; astT.u.uK.value = 1.2;
            } else {
              E.u.uKT.value.set(o.x, o.y, o.z, hitAge + 0.001);
              S.white = 0.34 * Math.exp(-hitAge * 7);
              flash.visible = hitAge < 4; flash.position.copy(P).multiplyScalar(1.012); flash.u.uS.value = low_ ? 0.05 + 0.20 * Math.exp(-hitAge * 3) : 0.075; flash.u.uK.value = low_ ? 2.4 * Math.exp(-hitAge * 2.6) : 1.1 * Math.exp(-hitAge * 0.5); flash.u.uC.value.set(1, 0.86, 0.66); flash.u.uRay.value = 0.08;
              ball.visible = hitAge < 3.2; const R = 0.006 + 0.026 * (1 - Math.exp(-hitAge * 2.1)) + 0.005 * hitAge; ball.position.copy(P).normalize(); ball.quaternion.setFromUnitVectors(up, ball.position); ball.scale.setScalar(R); ball.u.uAge.value = hitAge; ball.u.uK.value = ease(0, 0.06, hitAge) * (1 - ease(2.0, 3.2, hitAge));
              ktCurtain.visible = hitAge < 4; ktCurtain.u.uC.value.copy(P); ktCurtain.u.uAge.value = hitAge; ktCurtain.u.uSun.value.copy(E.sun); ktCurtain.u.uK.value = 1 - ease(1.5, 2.5, hitAge); ktCurtain.visible = hitAge < 2.5;
              ktFall.visible = t >= 150.7; ktFall.u.uC.value.copy(P); ktFall.u.uAge.value = hitAge; ktFall.u.uK.value = 0.36 * (1 - 0.7 * ease(151.6, 153.4, t)) * (1 - ease(155.5, 157.4, t));
              /* under the pall the bright rim of air goes too */
              E.set({ uAirK: E.u.uAirK.value * (1 - 0.75 * ease(2.2, 4.2, hitAge) * (1 - ease(8, 8.5, hitAge))) });
            }
          }
          S.expo = 1 - 0.14 * Math.exp(-Math.max(0, hitAge) * 0.8) * (hitAge > 0 ? 1 : 0) - 0.04 * cold;
        }
        /* ---------- 15: tonight, low over the night side ---------- */
        else if (t >= 177) {
          const yaw = Y(177) + sway * 0.3, H = 1.27, dipA = Math.acos(1 / H), pitch = key([[177, 0.68], [192, 0.62]], t), dist = 0.5, fwd = dirAz(new T.Vector3(), yaw + Math.PI, 0), right = new T.Vector3().crossVectors(fwd, up);
          dirAz(q, yaw, pitch); aim(cam, view, { at: [-q.x * dist, H - q.y * dist, -q.z * dist], dist, yaw, pitch, near: 1, shift: 0.035, fov: 50 });
          const lat = (31 + (t - 177) * 0.62) * D, lon = (6 + (t - 177) * 0.75) * D, U = new T.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)), N = new T.Vector3(-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)), Ea = new T.Vector3().crossVectors(N, U);
          m1.makeBasis(right, up, fwd.clone().negate()); m2.makeBasis(Ea, U, N.negate()).transpose(); E.spin.quaternion.setFromRotationMatrix(m1.multiply(m2));
          const low2 = dipA - key([[177, -0.55], [182, -0.30], [186, -0.11], [189, 0.035], [192, 0.10]], t); E.sun.copy(fwd).multiplyScalar(Math.cos(low2)).addScaledVector(up, -Math.sin(low2)).addScaledVector(right, 0.12).normalize(); M.sun.copy(E.sun);
          E.set({ uCloud: 0.46, uSunK: 2.2, uAirK: 1, uCity: 1, uAmb: 0.016 });
          glow.visible = true; o.copy(U).applyQuaternion(qa.copy(glow.quaternion).invert()); glow.u.uMid.value = Math.atan2(o.x, o.z); glow.u.uT.value = s; glow.u.uK.value = ease(177.3, 179, t) * (1 - 0.6 * ease(186, 190, t));
          const rise = ease(184.5, 189.5, t); flash.material.depthTest = true; flash.visible = rise > 0; flash.position.copy(cp).addScaledVector(E.sun, 40); flash.u.uS.value = (9 + 7 * rise) * (cam.aspect < 1 ? 0.65 : 1); flash.u.uK.value = 1.35 * rise; flash.u.uC.value.set(1, mix(0.55, 0.85, ease(187, 191, t)), mix(0.25, 0.7, ease(187, 191, t))); flash.u.uRay.value = 0.5;
          sky.material.uniforms.uK.value = 0.9 - 0.4 * rise; S.expo = 1.12; S.bloom = 0.085;
        }
        /* ---------- the other ages ---------- */
        else {
          const c = key(SHOT, t), yaw = Y(t) + sway; aim(cam, view, { at: [0, c[2], 0], dist: c[0], yaw, pitch: c[1], near: cam.aspect > 1 ? c[3] : 0 }); sunDir(Y(t) + c[4], c[5]);
          if (t > 88 && t < 97) { geo(o, cr); E.u.uSweep.value.set(o.x, o.y, o.z, mix(-1.35, 1.35, clearing)); }
          if (t > 157.5 && t < 162) { geoDir(o, 22, YUC); E.u.uVeil.value.set(o.x, o.y, o.z, 3.6); E.set({ uVeilK: 1 - ease(157.5, 161.5, t) }); }
          /* volcanoes breathe out the gas that melts the ice */
          if (t > 104 && t < 111) { const back2 = qa.setFromAxisAngle(up, -E.spin.rotation.y); [[0.15, -0.25], [-0.1, 0.3], [0.35, 0.15], [-0.3, -0.05], [0.05, 0.55]].forEach(([el, off], k) => { dirAz(p, yaw + off, el).applyQuaternion(back2); smoke.u.uV.value[k].set(p.x, p.y, p.z, ease(104.3 + k * 0.4, 106 + k * 0.4, t) * (1 - ease(109.5, 111, t))); }); pts(smoke); smoke.u.uSunL.value.copy(E.sun).applyQuaternion(back2); smoke.u.uH.value = 0.09; smoke.u.uK.value = 0.9; }
          /* the far Moon: [time, x, y on the screen (-1..1)], only in some shots; it drifts out rather than vanishing */
          const wide = cam.aspect > 1.1, way = t < 97 ? [[62, -0.66, 0.50], [74, -0.74, 0.52], [79, -0.76, 0.53], [84, -1.45, 0.58]] : t < 145.5 ? [[97, 0.70, 0.55], [108, 0.62, 0.50], [119, 1.30, 0.40]] : [[160, -1.35, 0.10], [166, -0.72, 0.30], [177, -0.60, 0.44]];
          if (t >= way[0][0] && t <= way[way.length - 1][0] && !(t > 119 && t < 160)) { let mx = key(way.map((w) => [w[0], w[1]]), t), my = key(way.map((w) => [w[0], w[2]]), t); if (!wide) { mx *= Math.abs(mx) > 1 ? 1.25 : 0.95; my = 0.66 + (my - 0.5) * 0.25; }
            const tv = Math.tan(cam.fov * D / 2), dm = 16; M.g.visible = true; M.g.position.copy(cp).addScaledVector(cf, dm).addScaledVector(cr, mx * tv * cam.aspect * dm).addScaledVector(cu, (my - 0.14) * tv * dm); const rm = wide ? 0.30 : 0.26; M.g.scale.setScalar(rm); M.spin.rotation.y = Math.atan2(cp.x - M.g.position.x, cp.z - M.g.position.z); /* the near side looks this way */
            M.set({ uLava: 0, uSunK: 1.55 }); }
          S.expo = key([[74, 1], [77, 0.84], [88, 0.86], [96, 1], [99, 0.80], [107, 0.82], [112, 1], [163.5, 1], [165.5, 0.84], [169, 0.86], [171.5, 1]], t); S.bloom = 0.055;
        }
        E.frame(cam, s); M.frame(cam, s); Th.frame(cam, s);
      };
      return S;
    },
  };
})();
