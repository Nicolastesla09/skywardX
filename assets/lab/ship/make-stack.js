/* SKY-229, package E: (1) a ring is set on a ring and welded round, then stringers are spot-welded inside;
   (2) a gore of a dome is pressed, carried to its jig and welded to its neighbours. */
(function () {
  "use strict";
  const T = window.THREE, M = window.ShipMake;
  const L = (vi, en) => ({ vi, en });
  const R = 4.5, H = 1.83, TAU = Math.PI * 2;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  /* thin stainless sheet (the lines of it run level) */
  const STEEL = `satin((vO.x + vO.z) * 1., vW.y, albedo, rough, N);`;
  M.share = { STEEL };

  M.proc.stack = function (env) {
    const { lib, make } = env, { V3, rig, light, mat, floor, sparks, smoke, flare, withAo } = lib;
    const o = { view: "work" };
    const back = new T.Scene(), G = rig({ key: [-0.4, 0.72, 0.56], keyC: [1.1, 1.05, 0.98], amb: 0.9 });
    back.add(floor(G, [[0, 0, 0.1, 0.1, 0]], { ring: R, lane: 7.4 }));
    const hall = make("hall", "all", G); hall.position.set(0, 0, -1.2); back.add(hall);
    const U = { uArc: { value: 0 }, uOn: { value: 0 }, uSpot: { value: 0 }, uCol: { value: V3(0.44, 0.43, 0.41) }, uMarks: { value: lib.marks() } };
    /* a ring: outer and inner skin, the girth seam glowing behind the torch, spot nuggets in columns */
    const wall = (lower) => mat({
      rig: G, color: [0.44, 0.43, 0.41], rough: 0.3, metal: 1, side: T.DoubleSide, uniforms: U,
      head: "uniform float uArc, uOn, uSpot;" + lib.MARKS,
      frag: STEEL + `float a = atan(vW.x, vW.z); if (a < 0.) a += 6.2831853;
        if (gl_FrontFacing) marks(a * ${R.toFixed(1)} + ${lower ? "1.3" : "3.1"}, mod(vW.y - .24, ${H.toFixed(2)}), albedo, rough, metal);
        float seamY = ${(0.24 + H).toFixed(3)}, d = abs(vW.y - seamY);
        /* the rings' own vertical welds */
        float v = abs(a - ${lower ? "4.2" : "2.1"}) * 4.5; if (v < .012) { albedo *= .75; rough = .4; } else if (v < .03) albedo = tint(albedo, 700.);
        if (uOn > 0. && d < .09) {
          float done = uArc - a;                                  /* radians since the torch went by */
          if (done > 0.) { float bw = .009; float peak = 300. + 1700. * exp(-max(d - bw, 0.) / .024);
            if (d > bw) albedo = tint(albedo, peak);
            else { float rip = fract((a * 4.5 + d * d / bw * .35) / .012); albedo = vec3(.33, .34, .36) * (.75 + .5 * rip); N = normalize(N + vec3(0., (vW.y - seamY) / bw * .6, 0.) + vec3(cos(a), 0., -sin(a)) * (rip - .5) * .5); rough = .26; }
            float age = done * 4.5 / .35; emit += glow(320. + (d < bw ? 1500. : 1000.) * exp(-age * .5) * exp(-d / .05)) * .75 * step(.5, uOn); }
          else if (d < .0015) albedo *= .08;
        }
        /* spot nuggets: two rows under each stringer, every five centimetres, made from the top down */
        if (length(vW.xz) < ${R - 0.002} && uSpot > 0.) {
          float col = a / ${(TAU / 72).toFixed(6)}, ic = floor(col), off = abs(fract(col) - .5) * ${(TAU / 72 * R).toFixed(4)};
          float row = (${(0.24 + 2 * H - 0.05).toFixed(3)} - vW.y) / .055, order = (ic - 2.) + clamp(row / ${(2 * H / 0.055).toFixed(1)}, 0., .999);
          if (order >= 0. && order < uSpot) { float r = length(vec2(off - .026, (fract(row) - .5) * .055)); albedo = mix(albedo, tint(albedo, 860.), (1. - smoothstep(.006, .011, r)) * .9); if (r < .0055) { albedo *= .6; rough = .45; N = normalize(N + vec3(0., (fract(row) - .5) * 3., 0.)); }
            emit += glow(1600. * exp(-(uSpot - order) * 900.)) * step(r, .007); }
        }
        ao *= .55 + .45 * smoothstep(.0, 1.2, vW.y) + .0;`,
    });
    const shell = (m) => {
      const g = new T.CylinderGeometry(R, R, H, 200, 8, true); g.translate(0, H / 2, 0);
      const inner = new T.CylinderGeometry(R - 0.006, R - 0.006, H, 200, 8, true); inner.translate(0, H / 2, 0);
      const n = inner.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      const top = new T.RingGeometry(R - 0.006, R, 200, 1); top.rotateX(-Math.PI / 2); top.translate(0, H, 0);
      const grp = new T.Group(); grp.add(new T.Mesh(withAo(g), m), new T.Mesh(withAo(inner), m), new T.Mesh(withAo(top), m));
      return grp;
    };
    const low = shell(wall(true)), up = shell(wall(false));
    low.position.y = 0.24; back.add(low, up);
    const blocks = new T.InstancedMesh(withAo(new T.BoxGeometry(0.36, 0.24, 0.5)), lib.paint("paint_dark", G), 16), Q = new T.Matrix4();
    for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU; Q.makeRotationY(a).setPosition(R * Math.sin(a), 0.12, R * Math.cos(a)); blocks.setMatrixAt(i, Q); }
    back.add(blocks);
    /* slings of the crane while the upper ring is in the air */
    const cables = new T.Group();
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + 0.6, from = V3(R * Math.sin(a), H, R * Math.cos(a)), to = V3(0, H + 3.4, 0), d = to.clone().sub(from);
      const m = new T.Mesh(withAo(new T.CylinderGeometry(0.018, 0.018, d.length(), 8)), lib.paint("dark", G));
      m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); cables.add(m);
    }
    const hook = new T.Mesh(withAo(new T.BoxGeometry(0.4, 0.3, 0.3)), lib.paint("paint_yellow", G)); hook.position.y = H + 3.5; cables.add(hook);
    back.add(cables);
    const torch = new T.Group(); const tig = make("weld", "tig", G); torch.add(tig, make("weld", "arm", G)); back.add(torch);
    /* stringers: a hat section pressed from strip */
    const hat = (() => {
      const s = new T.Shape(), pts = [[-0.042, 0], [-0.02, 0], [-0.013, 0.033], [0.013, 0.033], [0.02, 0], [0.042, 0], [0.042, 0.004], [0.024, 0.004], [0.016, 0.037], [-0.016, 0.037], [-0.024, 0.004], [-0.042, 0.004]];
      pts.forEach(([x, y], i) => s[i ? "lineTo" : "moveTo"](x, y));
      const g = new T.ExtrudeGeometry(s, { depth: 2 * H - 0.08, bevelEnabled: false }); g.rotateX(-Math.PI / 2);   // along y, hat towards -z
      return withAo(g);
    })();
    const NS = 72, stringers = new T.InstancedMesh(hat, mat({ rig: G, surf: "brushed", color: [0.46, 0.45, 0.43], rough: 0.3, metal: 1, brush: [0, 1, 0] }), NS);
    stringers.frustumCulled = false; back.add(stringers);
    /* two electrodes squeeze stringer and skin between them */
    const gun = (s) => {
      const g = new T.Group(), cu = lib.paint("copper", G), or = lib.paint("paint_orange", G), dk = lib.paint("dark", G);
      const add = (geo, m, x) => { const q = new T.Mesh(withAo(geo), m); q.position.x = x * s; g.add(q); return q; };
      const cyl = (r1, r2, h) => new T.CylinderGeometry(r1, r2, h, 24).rotateZ(Math.PI / 2 * s);
      add(cyl(0.012, 0.007, 0.06), cu, 0.03); add(cyl(0.024, 0.024, 0.07), lib.paint("brass", G), 0.095); add(cyl(0.045, 0.045, 0.2), or, 0.23);
      add(new T.BoxGeometry(0.14, 0.14, 0.12), or, 0.39); add(new T.BoxGeometry(0.5, 0.07, 0.07), dk, 0.7);
      return g;
    };
    const gunIn = gun(1), gunOut = gun(-1); back.add(gunIn, gunOut);
    const person = (x, z, ry) => { const g = make("person", "all", G); g.position.set(x, 0, z); g.rotation.y = ry; back.add(g); };
    person(2.7, 4.6, -2.4); person(-5.6, 1.6, 1.4);
    const arc = sparks({ n: env.low ? 30 : 80, vel: [0, 0.1, 0], spread: 0.6, life: 0.3, floor: 0, width: 0.003, streak: 0.012, gain: 0.6, seed: 31 });
    const burst = sparks({ n: env.low ? 70 : 220, vel: [0, 0.3, 0], spread: 1.9, life: 0.34, floor: 0.24, width: 0.0022, streak: 0.016, gain: 1, seed: 33 });
    const fume = smoke({ n: env.low ? 12 : 30, rig: G, vel: [0, 0.18, 0], spread: 0.06, life: 1.6, size: 0.012, grow: 5, alpha: 0.07, box: [0.01, 0.01, 0.01], col: [0.8, 0.82, 0.88], seed: 35 });
    const star = flare([0.9, 1.2, 2], 0.12);
    back.add(arc.mesh, burst.mesh, fume.mesh, star.mesh);

    const state = { phase: "set", spots: 0, arc: 0 };
    const A0 = 0.5;
    const P = {
      back, expo: 0.82, bloom: 0.018, grade: { sat: 1.06, lift: [0, 0, 0] }, dur: 60,
      update(p, dt, t) {
        const set = sm(0, 0.16, p), turn = clamp01((p - 0.19) / 0.33), inside = p >= 0.55;
        state.phase = p < 0.18 ? "set" : p < 0.55 ? "weld" : "spot";
        up.position.y = 0.24 + H + (1 - set) * 1.6; cables.position.y = up.position.y; cables.visible = p < 0.18;
        /* the torch starts in front and goes round; the angle in the wall's shader starts at zero there */
        const ang = A0 + turn * TAU; state.arc = turn;
        U.uArc.value = turn >= 1 ? 99 : ang; U.uOn.value = p >= 0.19 ? (p < 0.55 ? 1 : 0.4) : 0;
        const y = 0.24 + H, pos = V3(R * Math.sin(ang), y, R * Math.cos(ang)), out = V3(Math.sin(ang), 0, Math.cos(ang));
        torch.visible = p > 0.17 && p < 0.53; torch.position.copy(pos); torch.rotation.y = ang - Math.PI / 2;
        const welding = p >= 0.19 && p < 0.52, flick = 0.82 + 0.18 * Math.sin(t * 91) * Math.sin(t * 57);
        arc.mesh.visible = welding; arc.u.uT.value = t; arc.u.uFrom.value.copy(pos).addScaledVector(out, 0.01);
        /* stringers: two already, then one after another */
        const nSpots = p < 0.56 ? 0 : 2 + (p - 0.56) / 0.44 * 3.4;
        state.spots = nSpots; U.uSpot.value = nSpots;
        const placed = p < 0.55 ? 0 : Math.ceil(nSpots) + 3;
        for (let i = 0; i < NS; i++) {
          const a = (i + 2 + 0.5) / NS * TAU, r = R - 0.006;
          Q.makeRotationY(a).setPosition(r * Math.sin(a), 0.28, r * Math.cos(a));
          if (i >= placed) Q.makeScale(0, 0, 0);
          stringers.setMatrixAt(i, Q);
        }
        stringers.instanceMatrix.needsUpdate = true;
        /* which spot is being made: stringer ic, step down it; each squeeze lasts a while, then the arms move on */
        const ic = Math.floor(nSpots), rows = 2 * H / 0.055, rowf = (nSpots - ic) * rows, row = Math.floor(rowf), k = rowf - row;
        const sa = (ic + 2 + 0.5 + 0.026 / (TAU / NS * R)) / NS * TAU, sy = 0.24 + 2 * H - 0.05 - (row + 0.5) * 0.055;
        const sp = V3(Math.sin(sa), 0, Math.cos(sa)), close = sm(0, 0.3, k) * (1 - sm(0.8, 1, k)), fire = k > 0.35 && k < 0.6;
        gunIn.visible = gunOut.visible = p >= 0.555;
        gunIn.position.copy(sp).multiplyScalar(R - 0.012 - (1 - close) * 0.03).setY(sy); gunIn.rotation.y = sa + Math.PI / 2;
        gunOut.position.copy(sp).multiplyScalar(R + 0.004 + (1 - close) * 0.03).setY(sy); gunOut.rotation.y = sa + Math.PI / 2;
        burst.mesh.visible = p >= 0.56 && fire; burst.u.uT.value = t; burst.u.uFrom.value.copy(sp).multiplyScalar(R - 0.014).setY(sy); burst.u.uVel.value.copy(sp).multiplyScalar(-0.5);
        const hot = welding ? pos.clone().addScaledVector(out, 0.03) : sp.clone().multiplyScalar(R - 0.02).setY(sy);
        fume.mesh.visible = welding || (p >= 0.56 && fire); fume.u.uT.value = t; fume.u.uFrom.value.copy(hot);
        star.mesh.visible = welding || (p >= 0.56 && fire); star.u.uAt.value.copy(hot); star.u.uS.value = welding ? 0.14 : 0.06; star.u.uC.value.set(...(welding ? [0.9, 1.25, 2] : [2, 1.2, 0.5])); star.u.uK.value = flick;
        state.hot = hot;
        light(G, 0, hot.clone().addScaledVector(welding ? out : sp, welding ? 0.1 : -0.1), welding ? [0.6, 0.75, 1] : [1, 0.62, 0.25], welding ? 0.09 * flick : fire && p >= 0.56 ? 0.05 : 0);
        light(G, 1, inside ? [0.5, 4.6, 1] : [-6, 5, 5], [0.82, 0.9, 1], inside ? 9 : 16);
        light(G, 2, inside ? [-1.5, 1, 1.5] : [6, 1.5, 4], [1, 0.68, 0.38], inside ? 3 : 7);
        light(G, 3, [0, 4.8, -1], [1, 0.96, 0.9], 8);
        state.sa = sa; state.sy = sy; state.ang = ang;
      },
      view(p) {
        if (o.view === "far") return { at: [0, 1.8, 0], dist: 17, yaw: 0.6, pitch: 0.36, fov: 36, floor: 0.3, min: 6, max: 30 };
        if (p < 0.18) return { at: [0, 2.3, 1], dist: 14.5, yaw: 0.5, pitch: 0.24, fov: 36, floor: 0.3, min: 5, max: 28 };
        if (env.calm) return p < 0.55 ? { at: [0, 1.9, 1], dist: 15, yaw: 0.6, pitch: 0.34, fov: 36, floor: 0.3, min: 5, max: 28 }
          : { at: [(R - 0.05) * Math.sin(0.55), 2, (R - 0.05) * Math.cos(0.55)], dist: 3.6, yaw: 0.55 + Math.PI - 0.75, pitch: 0.16, fov: 40, floor: 0.4, min: 0.6, max: 8 };
        if (p < 0.55) { const a = state.ang; return { at: [R * Math.sin(a), 0.24 + H, R * Math.cos(a)], dist: 1.35, yaw: a + 0.7, pitch: 0.2, fov: 34, min: 0.6, max: 14 }; }
        /* inside the ring, looking out at the wall being spotted */
        const a = (2 + 3 + 0.5) / NS * TAU;
        return { at: [(R - 0.05) * Math.sin(state.sa), Math.min(3.2, Math.max(0.9, state.sy)), (R - 0.05) * Math.cos(state.sa)], dist: 1.25, yaw: a + Math.PI - 0.75, pitch: 0.16, fov: 40, floor: 0.4, min: 0.6, max: 6 };
      },
      dof(p, cam) { return { focus: cam.dist, range: cam.dist * 0.18, amount: cam.dist < 3 ? 0.006 : 0.004 }; },
      labels: (p) => {
        const h = state.hot || V3();
        if (o.view === "far" || p < 0.18) { lab[0][0].set(0, 0.24 + 2 * H + 1.7, R); lab[0][2] = L("Vòng trên hạ xuống", "Upper ring coming down"); lab[1][0].set(-R, 1.2, 1); lab[1][2] = L("Vòng dưới trên gối đỡ", "Lower ring on its blocks"); return o.view === "far" && p > 0.18 ? [lab[1]] : lab.slice(0, 2); }
        if (p < 0.55) { lab[0][0].set(h.x, h.y + 0.06, h.z); lab[0][2] = L("Mỏ TIG đi vòng quanh", "TIG torch going round"); return [lab[0]]; }
        lab[0][0].set(h.x, h.y + 0.07, h.z); lab[0][2] = L("Hai điện cực kẹp và phóng điện", "Two electrodes squeeze and fire");
        const a = (2 + 1.5) / NS * TAU; lab[1][0].set((R - 0.05) * Math.sin(a), state.sy + 0.25, (R - 0.05) * Math.cos(a)); lab[1][2] = L("Gân dọc hình mũ", "Hat-section stringer");
        return lab.slice(0, 2);
      },
    };
    const lab = [[V3(), 0, L("", "")], [V3(), 0, L("", "")]];
    P.read = (p, num) => {
      const circ = TAU * R, spots = NS * Math.floor(2 * H / 0.055) * 2;
      const big = state.phase === "set" ? L("Thân bồn là những vòng thép chồng lên nhau", "The tank wall is rings of steel stacked up")
        : state.phase === "weld" ? L("Một đường hàn vòng dài " + num(circ, 0) + " m", "One girth seam " + num(circ, 0) + " m long") : L("Gân dọc được hàn bằng hàng nghìn điểm", "The stringers are held by thousands of spots");
      const why = state.phase === "set" ? L("Hai mép phải khít: lệch nhau một chút là mối hàn yếu.", "The edges must meet closely: a small step weakens the weld.")
        : state.phase === "weld" ? L("Đây là mối chịu lực dọc thân và phải kín tuyệt đối.", "This seam carries the load along the hull and must be perfectly tight.") : L("Dòng điện lớn chạy qua hai điện cực làm chảy một chấm giữa hai tấm.", "A heavy current between the electrodes melts one button between the sheets.");
      return { big, why, lines: [
        [L("Đường kính", "Diameter"), num(2 * R, 1) + " m"],
        [L("Đường hàn vòng đã đi", "Girth seam welded"), num(circ * state.arc, 1) + " / " + num(circ, 1) + " m"],
        [L("Số gân dọc quanh vòng", "Stringers round the ring"), num(NS, 0)],
        [L("Số điểm hàn cho hai vòng", "Spot welds on two rings"), num(spots, 0)],
        [L("Sức bền điểm hàn so với tấm (đại diện)", "Spot joint against parent (representative)"), Math.round(env.phys.JOINT.spot * 100) + " %"],
      ] };
    };
    P.controls = () => [{ type: "opts", label: L("Nhìn", "View"), options: [["work", L("Sát mối hàn", "At the weld")], ["far", L("Cả thân", "The whole barrel")]], get: () => o.view, set: (v) => { o.view = v; env.kit.ctx.cut(); } }];
    P.clock = (p, lang) => (p < 0.18 ? (lang === "vi" ? "đặt vòng" : "setting") : p < 0.55 ? (lang === "vi" ? "hàn vòng " : "girth seam ") + Math.round(state.arc * 100) + " %" : (lang === "vi" ? "hàn điểm" : "spot welding"));
    return P;
  };

  /* ================================================================= the dome ================================= */
  const DH = 2.7, NG = 12, CAP = 1.28;           // dome height, gores, latitude where the pole cap begins (radians)
  M.proc.dome = function (env) {
    const { lib, make } = env, { V3, rig, light, mat, floor, sparks, smoke, flare, withAo } = lib;
    const o = { view: "work" };
    const back = new T.Scene(), G = rig({ key: [-0.35, 0.8, 0.5], keyC: [1.15, 1.1, 1.02], amb: 0.9 });
    const PX = -8.5, BED = 1.45;
    back.add(floor(G, [[PX, 0, 3.4, 1.8, 0.7], [0, 0, 0.1, 0.1, 0]], { ring: R, lane: 7.4 }));
    const hall = make("hall", "all", G); hall.position.set(1, 0, -1.6); back.add(hall);
    const hall2 = make("hall", "all", G); hall2.position.set(-14, 0, -1.6); back.add(hall2);
    const press = make("press", "frame", G), ram = make("press", "ram", G);
    for (const g of [press, ram]) { g.position.set(PX, 0, 0); g.scale.set(1.9, 1.35, 1.55); back.add(g); }
    /* one gore: u across (-1..1), v from the equator (0) to the pole cap (1) */
    const surf = (u, v, lon) => { const lat = v * CAP, a = lon + u * Math.PI / NG; return V3(R * Math.cos(lat) * Math.sin(a), DH * Math.sin(lat), R * Math.cos(lat) * Math.cos(a)); };
    const meridian = 0.5 * Math.PI * Math.sqrt((R * R + DH * DH) / 2) * CAP / (Math.PI / 2);
    const goreGeo = (() => {
      const nu = 24, nv = 60, flat = [], formed = [], nf = [], nn = [], uv = [], idx = [];
      const mid = surf(0, 0.5, 0), nm = V3(0, mid.y / (DH * DH), mid.z / (R * R)).normalize(), tv = surf(0, 1, 0).sub(surf(0, 0, 0)).normalize(), tu = V3(1, 0, 0), ty = nm.clone(), tz = tv.clone().cross(ty).normalize();
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu * 2 - 1, v = j / nv, p = surf(u, v, 0), d = p.clone().sub(mid);
        /* in the press: length along x, width along z, the crown up */
        formed.push(d.dot(tv), d.dot(ty), d.dot(tu));
        flat.push((v - 0.5) * meridian, 0, u * Math.PI / NG * R * Math.cos(v * CAP));
        const n = V3(p.x / (R * R), p.y / (DH * DH), p.z / (R * R)).normalize(); nf.push(n.dot(tv), n.dot(ty), n.dot(tu)); nn.push(0, 1, 0); uv.push(u, v);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(flat, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nn, 3));
      g.setAttribute("aTo", new T.Float32BufferAttribute(formed, 3)); g.setAttribute("aToN", new T.Float32BufferAttribute(nf, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      let low = 0; for (let i = 1; i < formed.length; i += 3) low = Math.min(low, formed[i]);
      g.userData = { low, mid, tv, ty, tu };
      return withAo(g);
    })();
    const F = { uForm: { value: 0 } };
    const pressedMat = mat({
      rig: G, color: [0.45, 0.44, 0.42], rough: 0.28, metal: 1, side: T.DoubleSide, uniforms: F,
      vhead: "uniform float uForm; in vec3 aTo, aToN; out vec2 vU;",
      vert: "vU = uv; float f = clamp(uForm * (1.35 - .35 * abs(uv.x)), 0., uForm > 1. ? uForm : 1.); p = mix(position, aTo, f); n = normalize(mix(normal, aToN, f)); vO = p;",
      head: "in vec2 vU;",
      frag: STEEL + "if (abs(vU.x) > .985 || vU.y < .006 || vU.y > .994) { albedo *= 1.4; rough = .15; }",
    });
    const blank = new T.Mesh(goreGeo, pressedMat); blank.frustumCulled = false; back.add(blank);
    /* the male die under it: the same shape, cast, a little smaller */
    const dieMat = mat({ rig: G, surf: "cast", color: [0.11, 0.115, 0.12], rough: 0.4, metal: 0.7, side: T.DoubleSide, uniforms: { uForm: { value: 1 } }, vhead: "uniform float uForm; in vec3 aTo, aToN; in float aSkirt;", vert: "p = aTo; p.y -= .03; n = aToN; vO = p;" });
    const die = new T.Mesh(goreGeo, dieMat); die.frustumCulled = false; back.add(die);
    const low = goreGeo.userData.low, seatY = BED - low + 0.06;
    /* walls from the edge of the curved face down (male die) or up (female die) to a flat back: a solid block of iron */
    const block = (yEnd, mat_) => {
      const to = goreGeo.attributes.aTo, nu = 24, nv = 60, ring = [], pos = [], nrm = [];
      for (let i = 0; i <= nu; i++) ring.push(i);
      for (let j = 1; j <= nv; j++) ring.push(j * (nu + 1) + nu);
      for (let i = nu - 1; i >= 0; i--) ring.push(nv * (nu + 1) + i);
      for (let j = nv - 1; j >= 0; j--) ring.push(j * (nu + 1));
      for (let k = 0; k + 1 < ring.length; k++) {
        const a = V3().fromBufferAttribute(to, ring[k]), b = V3().fromBufferAttribute(to, ring[k + 1]), a2 = a.clone().setY(yEnd), b2 = b.clone().setY(yEnd);
        const n = b.clone().sub(a).cross(a2.clone().sub(a)).normalize(); if (n.x * a.x + n.z * a.z < 0) n.negate();
        for (const v of [a, b, a2, b, b2, a2]) { pos.push(v.x, v.y, v.z); nrm.push(n.x, n.y, n.z); }
      }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3));
      const m = new T.Mesh(withAo(g), mat_); m.frustumCulled = false; return m;
    };
    die.position.set(PX, seatY, 0);
    const iron = mat({ rig: G, surf: "cast", color: [0.1, 0.105, 0.11], rough: 0.45, metal: 0.7, side: T.DoubleSide });
    const skirt = block(low - 0.07, iron); skirt.position.set(PX, seatY - 0.03, 0); back.add(skirt);
    const upper = new T.Group(), face = new T.Mesh(goreGeo, dieMat); face.position.y = 0.075; face.frustumCulled = false;
    const upSides = block(0.22, iron); upSides.position.y = 0.045; upper.add(face, upSides); back.add(upper);
    const sides = new T.Mesh(withAo(new T.BoxGeometry(meridian * 0.86, 0.12, 2.3)), lib.paint("cast", G)); sides.position.set(PX, BED, 0); back.add(sides);

    /* the jig and the gores already on it */
    const domeMat = mat({
      rig: G, color: [0.24, 0.235, 0.225], rough: 0.32, metal: 1, side: T.DoubleSide, uniforms: { uArc: { value: 0 }, uMarks: { value: lib.marks() } }, vhead: "out vec2 vU;", vert: "vU = uv;",
      head: "uniform float uArc; in vec2 vU;" + lib.MARKS,
      frag: STEEL + `float a = atan(vW.x, vW.z); if (a < 0.) a += 6.2831853;
        float seam = a / ${(TAU / NG).toFixed(6)} - .5, is = floor(seam + .5), d = abs(seam - is) * ${(TAU / NG * R).toFixed(4)} * length(vW.xz) / ${R.toFixed(1)};
        float order = mod(is, ${NG}.), done = uArc - order;            /* seams are welded in turn, from the rim upwards */
        float along = vU.y;
        marks(vU.x * .9 + order * 1.7, vU.y * 1.83, albedo, rough, metal);
        if (d < .09 && done > 0.) {
          if (along < done) { float bw = .011, peak = 300. + 1700. * exp(-max(d - bw, 0.) / .026);
            if (d > bw) albedo = tint(albedo, peak); else { float rip = fract(along * 420.); albedo = vec3(.33, .34, .36) * (.75 + .5 * rip); rough = .26; }
            float age = (done - along) * 9.; emit += glow(320. + (d < bw ? 1500. : 900.) * exp(-age * 1.2) * exp(-d / .05)) * .75; }
          else if (d < .004) albedo *= .1;
        } else if (d < .004) albedo *= .1;`,
    });
    const piece = (lon) => {
      const nu = 20, nv = 50, pos = [], nrm = [], uv = [], idx = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, v = j / nv, p = surf(u, v, lon); pos.push(p.x, p.y, p.z); const n = V3(p.x / (R * R), p.y / (DH * DH), p.z / (R * R)).normalize(); nrm.push(n.x, n.y, n.z); uv.push(u, v); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      return new T.Mesh(withAo(g), domeMat);
    };
    const JY = 0.62;
    const gores = []; for (let i = 0; i < NG; i++) { const m = piece(i / NG * TAU); m.position.y = JY; back.add(m); gores.push(m); }
    const ringJig = new T.Mesh(withAo(new T.TorusGeometry(R, 0.09, 10, 120).rotateX(Math.PI / 2)), lib.paint("paint_blue", G)); ringJig.position.y = JY - 0.1; back.add(ringJig);
    for (let i = 0; i < NG; i++) { const a = (i + 0.5) / NG * TAU, m = new T.Mesh(withAo(new T.BoxGeometry(0.18, JY - 0.1, 0.18)), lib.paint("paint_blue", G)); m.position.set(R * Math.sin(a), (JY - 0.1) / 2, R * Math.cos(a)); back.add(m); }
    const collar = new T.Mesh(withAo(new T.TorusGeometry(R * Math.cos(CAP), 0.04, 10, 80).rotateX(Math.PI / 2)), lib.paint("steel", G)); collar.position.y = JY + DH * Math.sin(CAP); back.add(collar);
    const cable = new T.Mesh(withAo(new T.CylinderGeometry(0.02, 0.02, 1, 8)), lib.paint("dark", G)); back.add(cable);
    const head = new T.Group(); head.add(make("weld", "laser", G)); head.scale.setScalar(1.35); back.add(head);
    const spat = sparks({ n: env.low ? 30 : 90, spread: 0.8, life: 0.4, floor: 0, width: 0.004, streak: 0.014, gain: 0.8, seed: 37 });
    const star = flare([1.5, 1.2, 1], 0.16); back.add(spat.mesh, star.mesh);
    const person = (x, z, ry) => { const g = make("person", "all", G); g.position.set(x, 0, z); g.rotation.y = ry; back.add(g); };
    person(PX + 4.2, 2.3, -2.2); person(4.2, 4.4, -2.5);

    const state = { phase: "press", gap: 1, k: 0 };
    const qa = new T.Quaternion(), qb = new T.Quaternion(), mtx = new T.Matrix4();
    /* the pose of gore 0 on the jig, expressed for the mesh that was pressed (its own axes: tv, ty, tu) */
    mtx.makeBasis(goreGeo.userData.tv, goreGeo.userData.ty, goreGeo.userData.tu); qb.setFromRotationMatrix(mtx);
    const onJig = goreGeo.userData.mid.clone().setY(goreGeo.userData.mid.y + JY), inPress = V3(PX, seatY, 0);
    const P = {
      back, expo: 0.82, bloom: 0.018, grade: { sat: 1.06, lift: [0, 0, 0] }, dur: 54,
      update(p, dt, t) {
        const down = sm(0.04, 0.2, p) * (1 - sm(0.27, 0.36, p));
        const form = p < 0.04 ? 0 : p < 0.27 ? Math.pow(sm(0.04, 0.2, p), 1) * 1.035 : 1.035 - 0.035 * sm(0.27, 0.34, p);
        F.uForm.value = Math.min(form, 1.035);
        const lift = (1 - down) * 1.35;
        ram.position.set(PX, seatY - 0.6 + 0.12 + lift, 0); upper.position.set(PX, seatY + lift, 0);
        state.gap = lift; state.form = Math.min(1, form);
        state.phase = p < 0.38 ? "press" : p < 0.56 ? "carry" : p < 0.98 ? "weld" : "done";
        /* from the press to the jig, over the top */
        const k = sm(0.39, 0.55, p); state.k = k;
        blank.position.lerpVectors(inPress, onJig, k); blank.position.y += Math.sin(k * Math.PI) * 2.6 + (1 - k) * sm(0.36, 0.4, p) * 0.5;
        qa.identity().slerp(qb, k); blank.quaternion.copy(qa);
        blank.visible = k < 0.999; gores[0].visible = k >= 0.999;
        cable.visible = p > 0.37 && p < 0.55; cable.position.copy(blank.position); cable.position.y += 0.3 + 2; cable.scale.y = 4;
        /* weld: three seams at the front are watched */
        const arc = p < 0.57 ? 0 : (p - 0.57) / 0.41 * 3.2;
        domeMat.uniforms.uArc.value = arc;
        const seam = Math.min(2, Math.floor(arc)), v = clamp01(arc - seam), lon = (seam + 0.5) / NG * TAU;
        const at = surf(0, v, lon); at.y += JY;
        const n = V3(at.x / (R * R), (at.y - JY) / (DH * DH), at.z / (R * R)).normalize();
        const welding = p >= 0.57 && arc < 3;
        head.visible = welding; head.position.copy(at); head.quaternion.setFromUnitVectors(V3(1, 0, 0), n);
        spat.mesh.visible = star.mesh.visible = welding; spat.u.uT.value = t; spat.u.uFrom.value.copy(at).addScaledVector(n, 0.02); spat.u.uVel.value.copy(n).multiplyScalar(0.8);
        star.u.uAt.value.copy(at).addScaledVector(n, 0.04); star.u.uK.value = 0.85 + 0.15 * Math.sin(t * 77);
        state.at = at;
        light(G, 0, at.clone().addScaledVector(n, 0.25), [1, 0.78, 0.55], welding ? 0.08 : 0);
        light(G, 1, [-6, 6, 6], [0.82, 0.9, 1], 10);
        light(G, 2, [PX + 2.5, 2.2, 3.2], [1, 0.68, 0.38], 7);
        light(G, 3, [2, 6, -1], [1, 0.96, 0.9], 6);
      },
      view(p) {
        if (o.view === "far") return { at: [-4, 1.6, 0], dist: 21, yaw: 0.34, pitch: 0.34, fov: 36, floor: 0.3, min: 8, max: 34 };
        const press_ = { at: [PX, BED + 0.55, 0], dist: 10, yaw: 0.36, pitch: 0.16, fov: 36 };
        const jig = { at: [0, 1.7, 1], dist: 13, yaw: 0.34, pitch: 0.34, fov: 36 };
        if (env.calm) return p < 0.38 ? press_ : jig;
        const k = sm(0.38, 0.54, p), w = sm(0.56, 0.62, p), a = state.at || V3(0, 2, R);
        const c = { at: press_.at.map((v, i) => v + (jig.at[i] - v) * k), dist: press_.dist + (jig.dist - press_.dist) * k, yaw: 0.35, pitch: press_.pitch + (jig.pitch - press_.pitch) * k, fov: 36, floor: 0.3, min: 0.8, max: 30 };
        if (w > 0) { c.at = c.at.map((v, i) => v + (a.getComponent(i) - v) * w); c.dist = 13 - 11 * w; c.yaw = 0.35 + (Math.atan2(a.x, a.z) + 0.45 - 0.35) * w; c.pitch = 0.34 - 0.06 * w; }
        return c;
      },
      dof(p, cam) { return { focus: cam.dist, range: cam.dist * 0.25, amount: 0.006 }; },
      labels: (p) => {
        const set = (i, x, y, z, s) => { lab[i][0].set(x, y, z); lab[i][2] = s; return lab[i]; };
        if (p < 0.38) return [set(0, PX, seatY + 0.5 + state.gap * 0.8, 0.9, L("Chày ép", "Punch")), set(1, PX - 1.6, seatY - 0.05, 1.2, L("Tấm múi vòm", "Gore blank"))];
        if (p < 0.57) return [set(0, blank.position.x, blank.position.y + 0.6, blank.position.z, L("Múi vòm lên gá", "Gore to the jig"))];
        const a = state.at || V3(); return [set(0, a.x, a.y + 0.12, a.z, L("Đầu hàn đi dọc kinh tuyến", "Weld head up the meridian")), set(1, 0, JY + DH + 0.1, 0, L("Vành cho nắp đỉnh", "Collar for the pole cap"))];
      },
    };
    const lab = [[V3(), 0, L("", "")], [V3(), 0, L("", "")]];
    P.read = (p, num) => {
      const seams = NG * meridian + TAU * R * Math.cos(CAP);
      const big = state.phase === "press" ? L("Tấm phẳng thành mặt cong hai chiều", "A flat sheet takes a double curve")
        : state.phase === "carry" ? L("Mười hai múi ghép thành một vòm", "Twelve gores make one dome") : L("Vòm có " + num(seams, 0) + " m đường hàn", "The dome holds " + num(seams, 0) + " m of weld");
      const why = state.phase === "press" ? L("Ép quá một chút, vì tấm bung ngược lại khi nhấc chày.", "Pressed a little too far, because the sheet springs back when the punch lifts.")
        : L("Khuôn đắt một lần, nhưng làm nhiều vòm thì rẻ; miết xoay thì không có đường hàn nào.", "Dies cost once and repay over many domes; spin forming would leave no seam at all.");
      return { big, why, lines: [
        [L("Đường kính, chiều cao vòm", "Dome diameter, height"), num(2 * R, 1) + " m, " + num(DH, 1) + " m"],
        [L("Chiều dài một múi", "Length of a gore"), num(meridian, 2) + " m"],
        [L("Bề rộng ở chân", "Width at the rim"), num(TAU * R / NG, 2) + " m"],
        [L("Tổng đường hàn", "Weld in all"), num(seams, 0) + " m"],
        [L("Sức bền mối hàn (đại diện)", "Joint strength (representative)"), Math.round(env.phys.JOINT.laser * 100) + " %"],
      ] };
    };
    P.controls = () => [{ type: "opts", label: L("Nhìn", "View"), options: [["work", L("Sát máy", "At the work")], ["far", L("Cả xưởng", "The whole bay")]], get: () => o.view, set: (v) => { o.view = v; env.kit.ctx.cut(); } }];
    P.clock = (p, lang) => (p < 0.38 ? (lang === "vi" ? "ép " : "pressing ") + Math.round((state.form || 0) * 100) + " %" : p < 0.57 ? (lang === "vi" ? "cẩu múi" : "carrying") : (lang === "vi" ? "hàn vòm" : "welding the dome"));
    return P;
  };
})();
