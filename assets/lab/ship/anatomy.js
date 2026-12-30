/* SKY-229 package C: the station "Structure". The ship stands in the assembly hall; it can be cut open, pulled
   apart, tapped part by part; the path of the engines' push is shown as light running up the walls, the tanks can be
   filled. Every number on the panel is computed from core.js (ShipCore) or said to be a public figure. */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });

  /* ---------- small calculations, tested in node (tests/ship-model.test.mjs) ---------- */
  /* skin of the tanks and the bay, m2: barrels and three domes (half spheroid: close formula for an oblate one) */
  function areas(C) {
    const G = C.GEO, R = G.R, H = G.domeH, e = Math.sqrt(1 - (H / R) ** 2);
    const dome = Math.PI * R * R + Math.PI * H * H / (2 * e) * Math.log((1 + e) / (1 - e));
    let nose = 0;
    for (let i = 0; i < 200; i++) {
      const a = G.noseY + (G.L - G.noseY) * i / 200, b = G.noseY + (G.L - G.noseY) * (i + 1) / 200, r0 = C.radius(a), r1 = C.radius(b);
      nose += Math.PI * (r0 + r1) * Math.hypot(b - a, r1 - r0);
    }
    return { barrel: 2 * Math.PI * R * G.noseY, nose, dome, total: 2 * Math.PI * R * G.noseY + nose + 3 * dome };
  }
  /* liquid in the tanks at fill share f, under g (in g's) and ullage pressure p: masses and the pressure at each floor */
  function load(C, f, g, p) {
    const G = C.GEO, all = C.propellant();
    const hLox = f * (G.lox[1] - G.lox[0] + 1.85 * G.domeH), hCh4 = f * (G.ch4[1] - G.ch4[0] + 0.7 * G.domeH);
    return {
      lox: all.lox * f, ch4: all.ch4 * f, hLox, hCh4,
      pLox: p + G.rho.lox * g * C.G0 * hLox, pCh4: p + G.rho.ch4 * g * C.G0 * hCh4,
    };
  }

  /* what each part is, what it carries, how it can be made */
  const PARTS = {
    skirt: [L("Váy đuôi", "Aft skirt"), L("Đỡ cả con tàu khi đứng và che cụm động cơ. Không có áp suất bên trong để chống cho nó, nên cần gân dọc và vòng khung.", "It holds the whole ship up and shields the engines. No pressure stiffens it from inside, so it needs stringers and ring frames."), L("Vòng thép cán từ cuộn, hàn laser; gân dập và hàn điểm.", "Rings rolled from coil and laser welded; stringers pressed and spot welded.")],
    loxwall: [L("Thành bình ôxy lỏng", "Liquid oxygen tank wall"), L("Vừa là vỏ tàu vừa là bình chịu áp: chịu ứng suất vòng do áp suất, và lực nén dọc từ phía trên.", "Skin and pressure vessel in one: hoop stress from the pressure, squeeze along it from all that sits above."), L("Vòng cao một mét tám, hàn chồng lên nhau bằng mối hàn vòng.", "Rings 1.8 metres tall, stacked and joined by circumferential welds.")],
    ch4wall: [L("Thành bình mêtan lỏng", "Liquid methane tank wall"), L("Cùng việc như bình ôxy; chất lỏng nhẹ hơn nên áp suất đáy thấp hơn.", "The same work as the oxygen tank; the liquid is lighter, so the floor pressure is lower."), L("Vòng thép hàn; mặt ngoài bám băng khi nạp nhiên liệu lạnh.", "Welded steel rings; frost grows on it when the cold fuel goes in.")],
    bay: [L("Khoang hàng", "Payload bay"), L("Chuyển lực nén của mũi xuống bình. Lỗ cửa cắt đứt đường lực, nên viền cửa phải dày.", "Carries the load of the nose down to the tanks. The door cuts the load path, so its frame must be heavy."), L("Vòng thép, khung cửa gia cường hàn vào.", "Steel rings with a welded door frame.")],
    nose: [L("Mũi", "Nose"), L("Chịu khí động và nhiệt cao nhất; chứa hai bình đầu.", "Takes the sharpest air load and heat; holds the two header tanks."), L("Các múi cong dập rồi hàn lại.", "Curved gores stretch formed and welded.")],
    door: [L("Cửa khoang hàng", "Payload door"), L("Đóng lại thì không chịu lực chính; khung quanh nó gánh thay.", "Closed, it carries little; the frame round it takes the load."), L("Tấm cong gia cường, bản lề và chốt.", "A stiffened curved panel with hinges and latches.")],
    raceway: [L("Máng cáp ngoài vỏ", "Raceway"), L("Che dây điện và ống áp suất chạy dọc thân.", "Covers the cables and pressure lines that run along the body."), L("Máng thép mỏng bắt vít.", "A thin bolted steel cover.")],
    tps: [L("Gạch chịu nhiệt", "Heat shield tiles"), L("Không chịu lực của tàu. Chỉ chắn nhiệt khi trở về, mặt bụng quay về phía gió.", "Carries none of the ship's load. It only holds off the heat on the way home, belly to the wind."), L("Khoảng mười tám nghìn viên gốm sáu cạnh (số công khai), cài lên chốt, lót sợi phía dưới.", "About eighteen thousand six-sided ceramic tiles (public figure), clipped to pins over a fibre blanket.")],
    flap_aft: [L("Cánh lái sau", "Aft flaps"), L("Điều khiển tư thế khi rơi ngang bụng; mô men uốn dồn vào bản lề.", "Steer the belly-first fall; their bending goes into the hinges."), L("Khung hàn, vỏ thép, mặt bụng lát gạch, động cơ điện xoay.", "A welded frame skinned in steel, tiled below, turned by electric drives.")],
    flap_fore: [L("Cánh lái trước", "Forward flaps"), L("Cân với cánh sau để giữ góc tấn.", "Balance the aft pair to hold the angle of attack."), L("Như cánh sau, nhỏ hơn; khe bản lề là chỗ nóng khó che nhất.", "Like the aft ones, smaller; the hinge gap is the hardest spot to shield.")],
    stringers: [L("Gân dọc", "Stringers"), L("Giữ vỏ mỏng không oằn khi bị nén dọc.", "Keep the thin skin from buckling when squeezed."), L("Thanh tiết diện hình mũ, hàn điểm vào vỏ.", "Hat sections spot welded to the skin.")],
    frames: [L("Vòng khung", "Ring frames"), L("Giữ thân luôn tròn và cắt ngắn đoạn có thể oằn.", "Keep the body round and shorten the length that could buckle."), L("Thanh chữ T uốn tròn, hàn vào trong.", "Rolled T sections welded inside.")],
    dome_aft: [L("Đáy bình ôxy", "Aft dome"), L("Chịu áp suất cộng cột chất lỏng, rồi nhận lực đẩy của động cơ.", "Holds pressure plus the column of liquid, then takes the push of the engines."), L("Mười hai múi thép dập cong rồi hàn thành vòm.", "Twelve pressed gores welded into a dome.")],
    dome_common: [L("Vách chung hai bình", "Common dome"), L("Một vách ngăn cả ôxy lẫn mêtan, đỡ được một vòm và một đoạn thân.", "One wall between oxygen and methane saves a dome and a length of body."), L("Múi dập và hàn; phải kín tuyệt đối.", "Pressed and welded gores; it must be perfectly tight.")],
    dome_fwd: [L("Nắp trên bình mêtan", "Forward dome"), L("Đóng bình mêtan; phía trên là khoang hàng không áp.", "Closes the methane tank; above it the bay has no pressure."), L("Múi dập và hàn.", "Pressed and welded gores.")],
    downcomer: [L("Ống dẫn xuống", "Downcomer"), L("Đưa mêtan xuyên qua giữa bình ôxy xuống động cơ.", "Takes the methane down through the middle of the oxygen tank to the engines."), L("Ống thép hàn, giữ bằng thanh chống.", "A welded steel pipe held by struts.")],
    headers: [L("Hai bình đầu", "Header tanks"), L("Giữ phần nhiên liệu dành cho hạ cánh, và kéo trọng tâm về phía mũi khi rơi ngang.", "Keep the landing fuel, and put weight in the nose for the belly-first fall."), L("Hai bình cầu thép hàn.", "Two welded steel spheres.")],
    feeds: [L("Đường ống nhiên liệu", "Feed lines"), L("Đưa nhiên liệu từ bình đầu về động cơ lúc hạ cánh.", "Bring the landing fuel from the header tanks to the engines."), L("Ống uốn, có khớp giãn nở vì lạnh.", "Bent tubes with joints that give as they cool.")],
    payload: [L("Giàn hàng", "Payload rack"), L("Giữ vệ tinh chồng phẳng; lực truyền xuống vòng khung đáy khoang.", "Holds flat stacked satellites; the load goes down into a ring at the floor of the bay."), L("Khung nhôm và titan bắt bu lông.", "A bolted frame of aluminium and titanium.")],
    puck: [L("Kết cấu nhận lực đẩy", "Thrust structure"), L("Gom lực của ba động cơ giữa và trải ra đáy vòm.", "Gathers the push of the three centre engines and spreads it into the dome."), L("Đĩa rèn hoặc hàn dày, có sườn tỏa tia.", "A thick forged or welded disc with radial ribs.")],
    engines_sea: [L("Ba động cơ mặt đất", "Three sea-level engines"), L("Lắc được để lái; đường kính miệng phun khoảng một mét ba (số công khai).", "They swivel to steer; the nozzle mouth is about 1.3 metres across (public figure)."), L("Buồng đốt đồng hợp kim in 3D hoặc phay, hai bơm tua bin, nhiều đường ống.", "A printed or milled copper-alloy chamber, two turbopumps, much plumbing.")],
    engines_vac: [L("Ba động cơ chân không", "Three vacuum engines"), L("Miệng phun rộng cho ngoài khí quyển, gắn cố định.", "Wide bells for work above the air, fixed in place."), L("Như động cơ mặt đất, thêm phần loe mỏng làm mát bức xạ.", "Like the sea-level ones, with a thin extension that cools by glowing.")],
    lox: [L("Ôxy lỏng", "Liquid oxygen"), L("Âm một trăm tám mươi ba độ. Nặng hơn nước một chút.", "At minus 183 degrees. A little denser than water."), L("Nạp từ mặt đất ngay trước khi phóng.", "Loaded from the ground just before launch.")],
    ch4: [L("Mêtan lỏng", "Liquid methane"), L("Âm một trăm sáu mươi hai độ. Nhẹ, nên bình này đẩy đáy yếu hơn.", "At minus 162 degrees. Light, so it presses its floor less."), L("Nạp từ mặt đất ngay trước khi phóng.", "Loaded from the ground just before launch.")],
  };

  const api = { areas, load, PARTS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (!root || !root.ShipStations) return;

  /* ------------------------------------------------------------- in the browser ---------------------------------- */
  const T = root.THREE, K = root.FilmKit, FX = root.LabFX;
  const calm = root.matchMedia("(prefers-reduced-motion: reduce)");

  root.ShipStations.anatomy = {
    build(kit) {
      const C = kit.C, G = C.GEO, back = new T.Scene(), extra = new T.Group();
      back.add(extra);
      const st = { view: "whole", fill: 0, path: false, pick: null };
      let hall = null, model = null, cutNow = 0, exNow = 0, fillNow = 0, az = 3.6, time = 0, aim = false, was = 0;
      const A = areas(C);

      /* ---- the load path: light that runs from the engines through the thrust structure and the dome up the walls ---- */
      const paths = [];
      const flowMat = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: { value: 0 }, uK: { value: 0 } },
        vertexShader: "in float aS; out float s; out vec3 n, e; void main(){ s = aS; n = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.); e = -v.xyz; gl_Position = projectionMatrix * v; }",
        fragmentShader: "uniform float uT, uK; in float s; in vec3 n, e; out vec4 o; void main(){ float a = abs(dot(normalize(n), normalize(e))); float w = fract(s / 5.5 - uT * .9); float bead = exp(-pow((w - .5) * 5., 2.)); o = vec4(vec3(1., .52, .12) * (.45 + 3.2 * bead) * (.35 + .65 * a) * uK, 1.); }" });
      function pipe(points, r) {
        const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, "centripetal");
        const len = curve.getLength(), seg = Math.max(12, Math.round(len * 3)), g = new T.TubeGeometry(curve, seg, r, 6, false), s = new Float32Array(g.attributes.position.count);
        for (let i = 0; i < s.length; i++) s[i] = Math.floor(i / 7) / seg * len;
        g.setAttribute("aS", new T.BufferAttribute(s, 1));
        const m = new T.Mesh(g, flowMat); m.renderOrder = 3; extra.add(m); paths.push(m);
      }
      function makePaths() {
        const R = G.R - 0.28, H = G.domeH, y0 = G.lox[0];
        const domeY = (r) => y0 - H * Math.sqrt(Math.max(0, 1 - (r / (G.R - 0.05)) ** 2));
        for (let k = 0; k < 3; k++) {
          const a = k * 2 * Math.PI / 3 + Math.PI / 3, s = Math.sin(a), c = Math.cos(a);
          pipe([[s * 1.05, 0.2, c * 1.05], [s * 1.05, 2.0, c * 1.05], [s * 1.2, 2.75, c * 1.2], [s * 1.5, domeY(1.5), c * 1.5]], 0.11);
          const b = k * 2 * Math.PI / 3, s2 = Math.sin(b), c2 = Math.cos(b);
          pipe([[s2 * 2.85, 0.2, c2 * 2.85], [s2 * 2.85, 2.4, c2 * 2.85], [s2 * 2.85, domeY(2.85), c2 * 2.85]], 0.11);
        }
        for (let k = 0; k < 14; k++) {
          const a = k * Math.PI / 7 + 0.11, s = Math.sin(a), c = Math.cos(a), pts = [];
          for (const r of [1.5, 2.4, 3.2, 3.9, 4.15]) pts.push([s * r, domeY(r) + 0.1, c * r]);
          for (const y of [y0 + 0.6, 12, 18, 24, 30, 36, G.noseY + 3, G.noseY + 7, 45.6]) { const r = Math.min(R, C.radius(y) - 0.28); pts.push([s * r, y, c * r]); }
          pipe(pts, 0.055);
        }
      }

      /* ---- pressure: arrows in the tanks, as long as the pressure at their height ---- */
      const arrowGeo = (() => {
        const shaft = new T.CylinderGeometry(0.035, 0.035, 0.7, 6).translate(0, 0.35, 0), head = new T.ConeGeometry(0.11, 0.3, 8).translate(0, 0.85, 0);
        const pos = [], idx = [];
        for (const g of [shaft, head]) { const at = pos.length / 3; pos.push(...g.attributes.position.array); for (const i of g.index.array) idx.push(i + at); }
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
      })();
      const RING_N = 24, LEVELS = [6.4, 8.4, 10.4, 12.4, 14.0, 16.2, 18.2, 20.2, 22.4];
      const arrows = new T.InstancedMesh(arrowGeo, new T.MeshBasicMaterial({ color: new T.Color(0.25, 0.75, 1.3), transparent: true, opacity: 0.85 }), RING_N * LEVELS.length);
      arrows.frustumCulled = false; arrows.visible = false; extra.add(arrows);
      const mtx = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), dir = new T.Vector3(), pos = new T.Vector3(), scl = new T.Vector3();
      function placeArrows(f, t) {
        const mem = kit.mem, l = load(C, f, mem.g, mem.p);
        let i = 0;
        for (const y of LEVELS) {
          const lox = y < G.lox[1], floor = lox ? G.lox[0] - G.domeH : G.ch4[0], h = lox ? l.hLox : l.hCh4, rho = lox ? G.rho.lox : G.rho.ch4;
          const p = mem.p + rho * mem.g * C.G0 * Math.max(0, floor + h - y);
          const len = 0.35 + p / 6e5 * 0.55, beat = calm.matches ? 1 : 1 + 0.06 * Math.sin(t * 3 - y * 0.8);
          for (let k = 0; k < RING_N; k++, i++) {
            const a = k * 2 * Math.PI / RING_N, open = Math.cos(a - az) > Math.cos(cutNow * 1.22 - 0.05);
            dir.set(Math.sin(a), 0, Math.cos(a)); q.setFromUnitVectors(up, dir);
            pos.set(dir.x * (G.R - 0.35 - len), y, dir.z * (G.R - 0.35 - len));
            scl.set(1, len * beat, 1); if (open) scl.set(0, 0, 0);
            arrows.setMatrixAt(i, mtx.compose(pos, q, scl));
          }
        }
        arrows.instanceMatrix.needsUpdate = true;
      }

      /* ---- the chosen part glows ---- */
      const halo = new T.Group(); extra.add(halo);
      const haloMat = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        uniforms: { uT: { value: 0 }, uCut: { value: 0 }, uDir: { value: new T.Vector2(0, 1) } },
        vertexShader: "out vec3 p, n, e; void main(){ p = position; n = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.); e = -v.xyz; gl_Position = projectionMatrix * v; }",
        fragmentShader: "uniform float uT, uCut; uniform vec2 uDir; in vec3 p, n, e; out vec4 o; void main(){ if (uCut > 0. && dot(normalize(p.xz + 1e-5), uDir) > cos(uCut)) discard; float a = abs(dot(normalize(n), normalize(e))); o = vec4(vec3(1., .55, .16) * (.10 + .55 * pow(1. - a, 2.)) * (.85 + .15 * sin(uT * 3.)), 1.); }" });
      function choose(part) {
        st.pick = part;
        for (const m of [...halo.children]) halo.remove(m);
        if (!part) return;
        for (const src of model.parts[part].children) { const m = new T.Mesh(src.geometry, haloMat); m.userData.src = src; m.frustumCulled = false; m.renderOrder = 5; halo.add(m); }
      }

      const ready = Promise.all([kit.hall(), kit.model()]).then(([h, m]) => { hall = h; model = m; makePaths(); });

      /* ---- labels: at most seven, on the side that faces the eye ---- */
      const labels = [];
      const TAGS = [
        [9.6, L("Bình ôxy lỏng", "Liquid oxygen tank"), "loxwall"], [19.3, L("Bình mêtan lỏng", "Liquid methane tank"), "ch4wall"], [31, L("Khoang hàng", "Payload bay"), "bay"],
        [44.5, L("Mũi, hai bình đầu", "Nose, header tanks"), "nose"], [1.0, L("Sáu động cơ", "Six engines"), "engines_sea"], [27, L("Gạch chịu nhiệt", "Heat tiles"), "tps"], [6, L("Cánh lái", "Flaps"), "flap_aft"],
      ];
      const tagAt = TAGS.map(() => new T.Vector3());
      function placeLabels(camera) {
        const camAz = Math.atan2(camera.position.x, camera.position.z);
        labels.length = 0;
        if (st.pick) return;
        TAGS.forEach(([y, text, part], i) => {
          if (i > 4 && innerHeight < 500 && innerWidth > innerHeight) return;   // a short screen holds fewer words
          let a = camAz + (i % 2 ? -0.75 : 0.75), r = C.radius(y) + 0.2, yy = y;
          if (part === "tps") { a = Math.abs(Math.atan2(Math.sin(camAz), Math.cos(camAz))) < 1.6 ? camAz * 0.4 : Math.sign(Math.sin(camAz) || 1) * 1.35; if (Math.cos(camAz - a) < 0.2) return; }
          if (part === "flap_aft") { a = Math.cos(camAz - Math.PI / 2) > 0 ? Math.PI / 2 : -Math.PI / 2; r = G.R + 3.2; }
          if (part === "engines_sea") { a = camAz; r = 3.6; }
          const sec = model.parts[part].children[0];
          tagAt[i].set(Math.sin(a) * r, yy, Math.cos(a) * r).add(sec.position);
          labels.push([tagAt[i], 0, text]);
        });
      }

      const S = {
        ready, back, expo: 0.95, bloom: 0.07, labels,
        grade: { lift: [0.004, 0.006, 0.012], gain: [1.02, 1, 0.98], sat: 1.06 },
        state: st,
        enter() { back.add(hall.group, model.group); model.setMaterial(kit.mem.mat); model.explode(0); model.cut(0, az); model.fill(0, 0); model.glow(0, 0); cutNow = exNow = fillNow = 0; },
        leave() { if (model) { model.parts.skirt.visible = true; model.explode(0); model.cut(0); model.fill(0, 0); model.glow(0, 0); } },
        frame(dt, t, view, cam) {
          time += calm.matches ? 0 : dt;
          const tall = innerHeight > innerWidth;
          const cut = st.view === "cut" || st.path ? 1 : 0, ex = st.view === "apart" ? 1 : 0;
          cutNow = FX.damp(cutNow, cut, 3.2, dt); exNow = FX.damp(exNow, ex, 2.6, dt); fillNow = FX.damp(fillNow, st.fill, 2.4, dt);
          if (Math.abs(cutNow - cut) < 0.002) cutNow = cut; if (Math.abs(exNow - ex) < 0.002) exNow = ex;
          /* the opening is turned towards the eye when it starts, then stays */
          if (cut && !was) aim = true;
          was = cut;
          if (cam && (aim || (cutNow < 0.03 && exNow < 0.03))) { az = Math.atan2(cam.position.x, cam.position.z) + 0.15; aim = false; }
          model.cut(cutNow, az); model.explode(exNow); model.fill(fillNow, fillNow); model.update(dt, time);
          flowMat.uniforms.uT.value = time; flowMat.uniforms.uK.value = FX.damp(flowMat.uniforms.uK.value, st.path ? 1 : 0, 4, dt);
          for (const m of paths) m.visible = flowMat.uniforms.uK.value > 0.02;
          arrows.visible = fillNow > 0.02 && cutNow > 0.5 && exNow < 0.05;
          if (arrows.visible) placeArrows(fillNow, time);
          haloMat.uniforms.uT.value = time;
          /* what stands inside the skirt cannot be seen through it: the skirt steps aside while one of them is chosen */
          model.parts.skirt.visible = !["engines_sea", "engines_vac", "puck"].includes(st.pick) || cutNow > 0.5;
          haloMat.uniforms.uCut.value = st.pick && ["skirt", "loxwall", "ch4wall", "bay", "nose", "door", "raceway", "tps", "stringers", "frames", "dome_aft", "dome_common", "dome_fwd"].includes(st.pick) ? cutNow * 1.22 : 0;
          haloMat.uniforms.uDir.value.set(Math.sin(az), Math.cos(az));
          for (const m of halo.children) { m.position.copy(m.userData.src.position); m.rotation.y = m.userData.src.rotation.y; }

          let at = [0, 23.6, 0], dist = tall ? 70 : 83;
          if (exNow > 0.01) { at = [0, 23.6 + 14.5 * exNow, 0]; dist *= 1 + 0.12 * exNow; }
          /* a short screen loses its top to the tabs: stand further back */
          if (!tall && innerHeight < 500) { dist *= 1.17; at = [at[0], at[1] + 3, at[2]]; }
          if (st.pick) {
            const m = model.parts[st.pick].children[0]; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
            const bb = m.geometry.boundingBox, c = bb.getCenter(pos).add(m.position), size = bb.getSize(scl).length();
            at = [c.x * 0.5, c.y, c.z * 0.5]; dist = Math.min(dist, Math.max(tall ? 20 : 25, size * 1.9 + 7));
          }
          /* a phone held sideways: the whole part inside what the panel and the tabs leave free */
          if (st.pick && !tall && innerHeight < 500) {
            const panel = document.getElementById("panel"), pr = panel && !panel.hidden ? panel.getBoundingClientRect() : null;
            const freeW = (pr && pr.width ? pr.left : innerWidth) - 16, freeH = innerHeight - 62;
            const box = new T.Box3(), one = new T.Box3();
            for (const m of model.parts[st.pick].children) { if (!m.geometry) continue; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(one.copy(m.geometry.boundingBox).translate(m.position)); }
            const c = box.getCenter(pos), size = box.getSize(scl), mpp = Math.max(size.y / freeH, Math.hypot(size.x, size.z) / freeW) * 1.22;
            const factor = Math.min(2.1, Math.max(1, 1.25 * innerHeight / Math.max(180, freeW + 16)));
            at = [c.x, c.y + 8 * mpp, c.z]; dist = Math.max(24, mpp * innerHeight / (2 * Math.tan(20 * Math.PI / 180))) / factor;
          }
          const drift = calm.matches ? 0 : Math.sin(t * 0.07) * 0.045;
          view({ at, dist, yaw: 2.18 + drift, pitch: -0.1, fov: 40 + 14 * (st.pick ? 0 : exNow), min: 9, max: 122, floor: -1.4 });
          if (cam) placeLabels(cam);
        },
        tap(ray) {
          const hit = model.pick(ray);
          const part = hit ? hit.part : null;
          if (!part && !st.pick) return false;
          choose(part === st.pick ? null : part);
          return true;
        },
        onChapter(ch) {
          st.view = ch.view || "whole"; st.path = !!ch.path; st.fill = ch.fill || 0;
          choose(ch.part || null);
          if (ch.az != null) az = ch.az;
        },
        read(num) {
          const mem = kit.mem, mat = C.material(mem.mat), mass = A.total * mem.t * mat.rho / 1000;
          const n1 = (v) => num(v, 1);
          if (st.pick) {
            const [name, does, made] = PARTS[st.pick];
            return { big: name, why: does, lines: [[L("Chế tạo", "Made"), L(made.vi, made.en)[root.LAB ? root.LAB.ctx.lang() : "vi"]]] };
          }
          if (st.fill > 0) {
            const l = load(C, st.fill, mem.g, mem.p);
            return {
              big: L("Chất lỏng làm đáy bình chịu nhiều nhất", "The liquid loads the tank floor the most"),
              why: L("Áp suất ở đáy bằng áp suất khí đệm cộng trọng lượng cột chất lỏng, và cột ấy nặng thêm khi tàu tăng tốc.", "The pressure at the floor is the gas pressure plus the weight of the liquid column, and the column grows heavier as the ship accelerates."),
              lines: [[L("Ôxy lỏng", "Liquid oxygen"), num(l.lox / 1000) + " t"], [L("Mêtan lỏng", "Liquid methane"), num(l.ch4 / 1000) + " t"],
                [L("Gia tốc đang xét", "Acceleration taken"), n1(mem.g) + " g"], [L("Áp suất đáy ôxy", "Oxygen floor pressure"), n1(l.pLox / 1e5) + " bar"], [L("Áp suất đáy mêtan", "Methane floor pressure"), n1(l.pCh4 / 1e5) + " bar"],
                [L("Ứng suất vòng ở đáy ôxy", "Hoop stress, oxygen floor"), num(C.hoop(l.pLox, mem.t) / 1e6) + " MPa"]],
            };
          }
          if (st.path) return {
            big: L("Lực đẩy đi lên qua chính vỏ tàu", "The push climbs through the skin itself"),
            why: L("Động cơ đẩy vào kết cấu đáy, vòm trải lực ra thành bình, và thành bình đỡ mọi thứ ở trên.", "The engines push the thrust structure, the dome spreads it into the walls, and the walls carry everything above."),
            lines: [[L("Lực nén dọc thân khi cắt động cơ", "Squeeze on the wall near engine cut-off"), num(150e3 * mem.g * C.G0 / 1e6, 1) + " MN"],
              [L("Lực trên mỗi mét chu vi", "Per metre round the body"), num(C.runningN(150e3 * mem.g * C.G0, 0) / 1000) + " kN/m"],
              [L("Giả thiết khối lượng phía trên", "Mass taken above the tanks"), "150 t"]],
          };
          if (st.view === "cut") return {
            big: L("Bên trong gần như rỗng", "Inside it is almost all empty"),
            why: L("Phần lớn thân là hai bình chứa. Vỏ bình cũng là vỏ tàu, nên không có khung riêng.", "Most of the body is two tanks. The tank wall is the ship's wall; there is no separate frame."),
            lines: [[L("Thể tích bình ôxy", "Oxygen tank volume"), num(C.tankVolume("lox")) + " m³"], [L("Thể tích bình mêtan", "Methane tank volume"), num(C.tankVolume("ch4")) + " m³"], [L("Vách vỏ đang chọn", "Wall chosen"), n1(mem.t * 1000) + " mm"], [L("Chạm vào một bộ phận để xem nó làm gì", "Tap a part to see what it does"), ""]],
          };
          return {
            big: st.view === "apart" ? L("Mười tầng ghép chồng lên nhau", "Ten storeys stacked on each other") : L("Vỏ tàu cũng là bình chứa", "The skin of the ship is its fuel tank"),
            why: st.view === "apart" ? L("Mỗi đoạn làm riêng rồi nhấc lên hàn vòng vào đoạn dưới.", "Each section is built by itself, lifted on and welded round to the one below.") : L("Một vỏ thép mỏng vừa giữ nhiên liệu, vừa đỡ sức nặng, vừa chịu gió.", "One thin steel shell holds the fuel, carries the weight and faces the wind."),
            lines: [[L("Cao, đường kính", "Height, diameter"), "50 m, 9 m"], [L("Vỏ", "Shell"), n1(mem.t * 1000) + " mm"], [L("Diện tích tấm vỏ và ba vòm", "Skin and three domes"), num(A.total) + " m²"],
              [L("Khối lượng tấm trơn", "Mass of that plate alone"), num(mass) + " t"], [L("Nhiên liệu chứa được", "Propellant it holds"), num((C.propellant().lox + C.propellant().ch4) / 1000) + " t"], [L("Chạm vào một bộ phận để xem nó làm gì", "Tap a part to see what it does"), ""]],
          };
        },
        controls() {
          return [
            { type: "choice", label: L("Cách xem", "View"), options: [["whole", L("Nguyên tàu", "Whole")], ["cut", L("Cắt mở", "Cut open")], ["apart", L("Tách rời", "Pulled apart")]], get: () => st.view, set: (v) => { st.view = v; if (v === "apart") st.path = false; choose(null); } },
            { type: "range", label: L("Nạp nhiên liệu", "Fill the tanks"), min: 0, max: 100, step: 5, get: () => Math.round(st.fill * 100), set: (v) => { st.fill = v / 100; if (v > 0 && st.view === "whole") st.view = "cut"; }, fmt: (v) => v + " %" },
            { type: "check", label: L("Đường truyền lực đẩy", "Path of the thrust"), get: () => st.path, set: (v) => { st.path = v; if (v) st.view = "cut"; choose(null); } },
          ];
        },
      };
      return S;
    },
  };
})(typeof window !== "undefined" ? window : null);
