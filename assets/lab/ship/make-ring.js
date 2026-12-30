/* SKY-229, package E: a strip of stainless leaves its coil, goes through three rolls and becomes a ring 9 m across;
   then a head welds the one seam from top to bottom. The strip is bent round a far tighter radius at the rolls than it
   keeps (spring-back, make-phys.js); the bead cools from white, and the oxide tint follows the hottest it has been. */
(function () {
  "use strict";
  const T = window.THREE, M = window.ShipMake;
  const L = (vi, en) => ({ vi, en });
  const R = 4.5, H = 1.83, Y0 = 0.24, LEN = 2 * Math.PI * R, COILX = -5.6, COILR = 0.72, SEAM = 0.5;   // SEAM: where the weld is made, radians from the rolls
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  M.proc.ring = function (env) {
    const { lib, phys, make } = env, { V3, rig, light, mat, floor, sparks, smoke, flare, withAo } = lib;
    const o = { temper: 700, t: 4, weld: "laser", view: "work" };
    const back = new T.Scene();
    const G = rig({ key: [-0.35, 0.75, 0.55], keyC: [1.1, 1.05, 0.98], amb: 0.9 });

    const fl = floor(G, [[0, 0, 0.1, 0.1, 0], [COILX, R + COILR, 0.6, 0.6, 0.6], [0, R, 0.8, 0.75, 0.6]], { ring: R, lane: 7.2 }); back.add(fl);
    const hall = make("hall", "all", G); hall.position.set(0, 0, -1.2); back.add(hall);
    const hall2 = make("hall", "all", G); hall2.position.set(-11, 0, 3); hall2.rotation.y = Math.PI / 2; back.add(hall2);

    /* ---- the strip ---- */
    const U = { uF: { value: 8 }, uTurn: { value: 0 }, uHead: { value: 3 }, uSpeed: { value: 0.1 }, uT: { value: 4 }, uKink: { value: 0.1 }, uTig: { value: 0 }, uMarks: { value: env.lib.marks() } };
    const stripMat = mat({
      rig: G, color: [0.44, 0.43, 0.41], rough: 0.3, metal: 1, side: T.DoubleSide, uniforms: U,
      vhead: "uniform float uF, uTurn, uKink, uT; out float vM, vY, vKind;",
      vert: `float m = position.x, yy = position.y, side = position.z;          /* m: metres from the leading end along the strip */
        vM = m; vY = ${Y0} + yy * ${H.toFixed(2)}; vKind = abs(normal.y);
        float s = uF - m, th = uT * .0016 * side;                              /* s: metres past the middle roll */
        vec3 P, Nn;
        if (s >= 0.) { float a = s / ${R.toFixed(1)} + uTurn; float r = ${R.toFixed(1)} + th; P = vec3(r * sin(a), vY, r * cos(a)); Nn = vec3(sin(a), 0., cos(a)); }
        else if (s > ${COILX.toFixed(2)}) { P = vec3(s, vY, ${R.toFixed(1)} + th); Nn = vec3(0., 0., 1.); }
        else { float a = min((${COILX.toFixed(2)} - s) / ${COILR}, 1.9); float r = ${COILR} - th; P = vec3(${COILX.toFixed(2)} - r * sin(a), vY, ${(R + COILR).toFixed(2)} - r * cos(a)); Nn = vec3(sin(a), 0., cos(a)); }
        /* the middle roll presses the strip into a sharp bend; past the outer rolls it has sprung back */
        P.z += uKink * exp(-s * s / .045) * step(uTurn, .001);
        float slope = -2. * s / .045 * uKink * exp(-s * s / .045) * step(uTurn, .001);
        if (abs(s) < .8) Nn = normalize(Nn + vec3(-slope, 0., 0.));
        p = P; n = normal.y != 0. ? vec3(0., normal.y, 0.) : Nn * normal.z;`,
      head: "uniform float uF, uHead, uSpeed, uTig; in float vM, vY, vKind;" + env.lib.MARKS,
      frag: `if (vM > uF + ${(-COILX + 1.4).toFixed(2)}) discard;
        satin(vM, vY, albedo, rough, N);
        if (vKind < .5 && !gl_FrontFacing) marks(-vM, vY - ${Y0}, albedo, rough, metal);
        float d = min(vM, ${LEN.toFixed(4)} - vM);                        /* metres from the seam */
        if (d < .09 && vKind < .5 && uHead < ${(Y0 + H + 0.05).toFixed(2)}) {
          float wob = (texture(uN, vec3(vY * 3., d * 9., .4)).r - .5) * .006;
          float bw = mix(.0075, .012, uTig);
          float passed = step(uHead, vY), age = max(vY - uHead, 0.) / uSpeed;
          if (passed > .5) {
            float peak = 300. + 1700. * exp(-max(d + wob - bw, 0.) / mix(.024, .045, uTig));
            if (d > bw) albedo = tint(albedo, peak);
            else { float rip = fract((vY + d * d / bw * .35) / .0085); albedo = vec3(.33, .34, .36) * (.75 + .5 * rip); rough = .24 + .2 * rip;
              N = normalize(N + vec3(0., (rip - .5) * .55, 0.) + vec3(N.z, 0., -N.x) * sign(vM - ${(LEN / 2).toFixed(3)}) * (d / bw) * .8); }
            float K = 320. + (d < bw ? 1500. : 1100.) * exp(-age * (d < bw ? .55 : 1.1)) * exp(-d / .05) + (d < bw ? 500. * exp(-age * 5.) : 0.);
            emit += glow(K) * .75;
          } else if (d < .0012) albedo *= .08;                             /* the open joint ahead of the head */
        }`,
    });
    const strip = (() => {
      const n = 1400, max = LEN, pos = [], nrm = [], idx = [];
      const face = (yy0, side0, yy1, side1, nv) => {
        const base = pos.length / 3;
        for (let i = 0; i <= n; i++) {
          /* finer near both ends, where the weld and the rolls are */
          const u = i / n, m = max * (u - Math.sin(u * Math.PI * 2) / (Math.PI * 2) * 0.6);
          pos.push(m, yy0, side0, m, yy1, side1); nrm.push(...nv, ...nv);
        }
        for (let i = 0; i < n; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      };
      face(0, 1, 1, 1, [0, 0, 1]); face(0, -1, 1, -1, [0, 0, -1]); face(1, -1, 1, 1, [0, 1, 0]); face(0, -1, 0, 1, [0, -1, 0]);
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
      const mesh = new T.Mesh(withAo(g), stripMat); mesh.frustumCulled = false;
      return mesh;
    })();
    back.add(strip);

    /* ---- the roll stand: two rolls outside, one inside pressing out between them ---- */
    const stand = new T.Group(); stand.position.set(0, 0, R);
    stand.add(make("rolls", "frame", G));
    const roll = (part, x, z, y) => { const g = make("rolls", part, G); g.position.set(x, y || 1.17, z); stand.add(g); return g; };
    const mid = roll("r130", 0, -0.14), left = roll("r100", -0.34, 0.106), right = roll("r100", 0.34, 0.106);
    const pinA = roll("r100", -0.62, -0.104), pinB = roll("r100", -0.62, 0.108);
    back.add(stand);
    const deco = make("rolls", "deco", G); deco.position.set(COILX, 0, R + COILR); back.add(deco);
    /* the coil: the same metal wound, its rings showing on top */
    const coil = new T.Mesh(withAo(new T.CylinderGeometry(COILR, COILR, H, 96, 1)), mat({
      rig: G, color: [0.4, 0.39, 0.37], rough: 0.34, metal: 1,
      frag: `if (abs(vN.y) > .5) { float r = length(vW.xz - vec2(${COILX.toFixed(2)}, ${(R + COILR).toFixed(2)})); if (r < .27) discard; float ring = fract(r * 90.); albedo *= .45 + .7 * smoothstep(.0, .35, ring) * (.7 + .6 * texture(uN, vec3(r * 11., .2, .4)).r); }
        else { albedo *= .85 + .3 * texture(uN, vec3(vO.y * 20., atan(vO.z, vO.x) * .2, .3)).b; }`,
    }));
    coil.position.set(COILX, Y0 + H / 2, R + COILR); back.add(coil);
    /* rollers that carry the ring on the floor */
    const feet = new T.InstancedMesh(withAo(new T.CylinderGeometry(0.09, 0.09, 0.3, 24).rotateZ(Math.PI / 2)), lib.paint("steel", G), 14);
    const blocks = new T.InstancedMesh(withAo(new T.BoxGeometry(0.34, 0.14, 0.5)), lib.paint("paint_dark", G), 14), Q = new T.Matrix4();
    for (let i = 0; i < 14; i++) {
      const a = (i + 0.5) / 14 * Math.PI * 2;
      Q.makeRotationY(a).setPosition(R * Math.sin(a), 0.14, R * Math.cos(a)); feet.setMatrixAt(i, Q);
      Q.setPosition(R * Math.sin(a), 0.07, R * Math.cos(a)); blocks.setMatrixAt(i, Q);
    }
    back.add(feet, blocks);

    /* ---- people ---- */
    const person = (x, z, ry) => { const g = make("person", "all", G); g.position.set(x, 0, z); g.rotation.y = ry; back.add(g); return g; };
    person(-2.4, R + 1.5, 2.6); person(5.6, 0.6, -1.9);

    /* ---- the welding head ---- */
    const sx = R * Math.sin(SEAM), sz = R * Math.cos(SEAM);
    const head = new T.Group(); head.position.set(sx, 1, sz); head.rotation.y = SEAM - Math.PI / 2;   // its +x points out of the ring
    const laser = make("weld", "laser", G), tig = make("weld", "tig", G), arm = make("weld", "arm", G);
    head.add(laser, tig, arm); back.add(head);
    const spat = sparks({ n: env.low ? 40 : 120, vel: [0, 0.2, 0], spread: 0.9, life: 0.35, g: 9.81, floor: 0, width: 0.0022, streak: 0.012, gain: 0.8, seed: 61 });
    const fume = smoke({ n: env.low ? 14 : 34, rig: G, vel: [0, 0.14, 0], spread: 0.05, life: 1.5, size: 0.007, grow: 4, alpha: 0.05, box: [0.004, 0.004, 0.004], col: [0.75, 0.76, 0.8], seed: 67 });
    const star = flare([1, 1, 1], 0.07);
    back.add(spat.mesh, fume.mesh, star.mesh);

    const state = { phase: "roll", F: 6, head: 3 };
    const P = {
      back, expo: 0.84, bloom: 0.015, grade: { sat: 1.06, lift: [0, 0, 0] }, dur: 46,
      update(p, dt, t) {
        const fed = p < 0.55 ? 5.2 + (LEN - 5.2) * sm(0, 0.55, p) : LEN;
        const turn = SEAM * sm(0.56, 0.66, p);
        const down = sm(0.68, 0.97, p), top = Y0 + H + 0.012, y = p < 0.68 ? top + 0.35 - 0.35 * sm(0.63, 0.68, p) : top - (top - Y0 + 0.008) * Math.min(1, Math.max(0, (p - 0.68) / 0.29));
        const welding = p >= 0.68 && p < 0.97;
        state.phase = p < 0.56 ? "roll" : p < 0.67 ? "turn" : p < 0.97 ? "weld" : "done";
        state.F = fed; state.head = y; state.down = down;
        const Y = o.temper * 1e6, Ri = phys.rollRadius(R, o.t / 1000, Y, 193e9);
        state.Ri = Ri;
        U.uF.value = fed; U.uTurn.value = turn; U.uHead.value = p < 0.68 ? 9 : y; U.uT.value = o.t; U.uTig.value = o.weld === "tig" ? 1 : 0;
        U.uKink.value = turn > 0.001 ? 0 : 0.035 + 0.04 / Math.max(0.4, Ri) * 0.4;
        /* the time the eye sees: the head covers the seam in about 13 s of playing */
        U.uSpeed.value = H / (0.29 * P.dur);
        if (p >= 0.97) U.uHead.value = Y0 - 0.02 - (p - 0.97) * P.dur * U.uSpeed.value;
        const spin = fed / 0.13;
        mid.rotation.y = -spin; left.rotation.y = right.rotation.y = fed / 0.1; pinA.rotation.y = -fed / 0.1; pinB.rotation.y = fed / 0.1;
        coil.rotation.y = deco.rotation.y = fed / COILR;
        head.position.y = y;
        head.visible = p > 0.6; laser.visible = o.weld === "laser"; tig.visible = o.weld === "tig";
        const at = V3(R * Math.sin(SEAM), y, R * Math.cos(SEAM)), out = V3(Math.sin(SEAM), 0, Math.cos(SEAM));
        const flick = 0.8 + 0.2 * Math.sin(t * 89) * Math.sin(t * 61);
        spat.mesh.visible = welding && o.weld === "laser"; fume.mesh.visible = star.mesh.visible = welding;
        spat.u.uT.value = t; spat.u.uFrom.value.copy(at).addScaledVector(out, 0.006); spat.u.uVel.value.copy(out).multiplyScalar(0.55);
        fume.u.uT.value = t; fume.u.uFrom.value.copy(at).addScaledVector(out, 0.05); fume.u.uVel.value.set(out.x * 0.16, 0.1, out.z * 0.16);
        star.u.uAt.value.copy(at).addScaledVector(out, 0.012); star.u.uC.value.set(...(o.weld === "tig" ? [0.9, 1.25, 2.1] : [1.5, 1.25, 1.0])); star.u.uS.value = o.weld === "tig" ? 0.11 : 0.065; star.u.uK.value = flick;
        light(G, 0, at.clone().addScaledVector(out, 0.08), o.weld === "tig" ? [0.55, 0.72, 1] : [1, 0.8, 0.6], welding ? (o.weld === "tig" ? 0.16 : 0.07) * flick : 0);
        light(G, 1, [-3.5, 3.4, R + 2.5], [0.8, 0.88, 1], 5);
        light(G, 2, [3.5, 1.6, R + 1.2], [1, 0.68, 0.38], 2.2);
        light(G, 3, [0.5, 3.6, 0], [1, 0.95, 0.9], 6);
      },
      view(p) {
        if (o.view === "far") return { at: [-0.7, 0.8, 0.9], dist: 15.5, yaw: 0.34, pitch: 0.42, fov: 36, floor: 0.3, min: 6, max: 30 };
        if (env.calm) return p < 0.6 ? { at: [-0.5, 1.0, R - 0.9], dist: 7.2, yaw: 0.35, pitch: 0.42, fov: 36, floor: 0.25, min: 1.5, max: 22 }
          : { at: [sx, 1.15, sz], dist: 2.9, yaw: SEAM + 0.62, pitch: 0.18, fov: 36, floor: 0.25, min: 0.6, max: 12 };
        if (p < 0.6) return { at: [-0.5, 1.0, R - 0.9], dist: 7.2, yaw: 0.22 + 0.25 * sm(0, 0.55, p), pitch: 0.42, fov: 36, floor: 0.25, min: 1.5, max: 22 };
        const k = sm(0.6, 0.68, p), y = state.head, a0 = [-0.5, 1.0, R - 0.9];
        return { at: [a0[0] + (sx - a0[0]) * k, a0[1] + (Math.min(1.9, Math.max(0.45, y + 0.13)) - a0[1]) * k, a0[2] + (sz - a0[2]) * k], dist: 7.2 - 6.25 * k, yaw: 0.47 + (SEAM + 0.62 - 0.47) * k, pitch: 0.42 - 0.24 * k, fov: 34, floor: 0.12, min: 0.45, max: 14 };
      },
      dof(p, cam) { return { focus: cam.dist, range: cam.dist * (cam.dist < 2 ? 0.14 : 0.3), amount: cam.dist < 2 ? 0.006 : 0.004 }; },
      labels: (p) => {
        const at = (x, y, z, s, b) => { const l = pool[b]; l[0].set(x, y, z); l[2] = s; return l; };
        if (o.view === "far") return [at(COILX, 2.2, R + COILR, L("Cuộn thép", "Steel coil"), 0), at(0, 2.7, R, L("Ba con lăn", "Three rolls"), 1), at(-R * 0.8, 2.2, -R * 0.6, L("Vòng 9 m", "9 m ring"), 2)];
        if (p < 0.55) return [at(-1.5, 2.12, R + 0.05, L("Dải thép từ cuộn", "Strip off the coil"), 0), at(0, 2.1, R - 0.16, L("Con lăn giữa ép cong gắt", "Middle roll bends it sharply"), 1), at(2.0, 2.1, R * Math.cos(2 / R), L("Bung ra còn bán kính 4,5 m", "Springs back to 4.5 m radius"), 2)];
        if (state.phase === "weld") return [at(sx, state.head + 0.05, sz, o.weld === "laser" ? L("Đầu hàn laser", "Laser head") : L("Mỏ hàn TIG", "TIG torch"), 0), at(sx, Math.min(Y0 + H, state.head + 0.45), sz, L("Màu nhiệt: rơm, tím, xanh", "Heat tint: straw, purple, blue"), 1)];
        return [];
      },
    };
    const pool = [0, 1, 2].map(() => [V3(), 0, L("", "")]);
    P.read = (p, num) => {
      const Ri = state.Ri, Y = o.temper * 1e6, elas = phys.elasticRadius(o.t / 1000, Y, 193e9), eff = phys.JOINT[o.weld];
      const big = state.phase === "roll" ? L("Muốn vòng bán kính 4,5 m, phải uốn quanh bán kính " + num(Ri * 100, 0) + " cm", "For a 4.5 m ring, bend it round " + num(Ri * 100, 0) + " cm")
        : state.phase === "done" ? L("Một đường hàn duy nhất khép vòng", "A single seam closes the ring") : L("Mối hàn giữ được " + Math.round(eff * 100) + "% sức bền của tấm", "The seam keeps " + Math.round(eff * 100) + "% of the sheet's strength");
      const why = state.phase === "roll" ? L("Uốn nhẹ hơn thế thì thép còn đàn hồi và bung phẳng trở lại.", "Bent any gentler, the steel stays elastic and springs flat.")
        : o.weld === "laser" ? L("Tia laser tập trung: đường hàn hẹp, ít nhiệt, ít cong vênh.", "A focused beam: narrow seam, little heat, little distortion.") : L("Hồ quang TIG rộng và nóng lâu: vùng ảnh hưởng nhiệt lớn hơn.", "The TIG arc is wide and slow: a larger heat-affected zone.");
      return { big, why, lines: [
        [L("Dải đã cuốn", "Strip fed"), num(state.F, 1) + " / " + num(LEN, 1) + " m"],
        [L("Bán kính uốn tại con lăn", "Bend radius at the roll"), num(Ri, 2) + " m"],
        [L("Bán kính sau khi bung", "Radius after spring-back"), "4" + (env.kit.ctx.lang() === "vi" ? "," : ".") + "50 m"],
        [L("Uốn rộng hơn mức này là bung phẳng", "Gentler than this and it springs flat"), num(elas, 2) + " m"],
        [L("Ứng suất còn lại nếu chỉ uốn đàn hồi", "Stress locked in if only bent elastically"), num(193e9 * o.t / 1000 / (2 * R) / 1e6, 0) + " MPa"],
        [L("Sức bền mối hàn (giá trị đại diện)", "Joint strength (representative)"), num(eff * Y / 1e6, 0) + " MPa"],
        [L("Khối lượng vòng", "Mass of the ring"), num(Math.PI * 2 * R * H * o.t / 1000 * 7900, 0) + " kg"],
      ] };
    };
    P.controls = () => [
      { type: "opts", label: L("Nhìn", "View"), options: [["work", L("Sát máy", "At the machine")], ["far", L("Cả vòng", "The whole ring")]], get: () => o.view, set: (v) => { o.view = v; env.kit.ctx.cut(); } },
      { type: "range", label: L("Giới hạn chảy của dải thép", "Yield of the strip"), min: 300, max: 1000, step: 50, get: () => o.temper, set: (v) => { o.temper = v; }, fmt: (v) => v + " MPa" },
      { type: "range", label: L("Bề dày", "Thickness"), min: 3, max: 5, step: 0.5, get: () => o.t, set: (v) => { o.t = v; }, fmt: (v) => v + " mm" },
      { type: "opts", label: L("Cách hàn", "Welding"), options: [["laser", L("Laser", "Laser")], ["tig", L("TIG", "TIG")]], get: () => o.weld, set: (v) => { o.weld = v; } },
    ];
    P.clock = (p, lang) => (p < 0.56 ? (lang === "vi" ? "cuốn " : "rolling ") + Math.round(state.F / LEN * 100) + " %" : p < 0.68 ? (lang === "vi" ? "xoay vòng" : "turning") : (lang === "vi" ? "hàn " : "welding ") + Math.round((state.down || 0) * 100) + " %");
    return P;
  };
})();
