/* SKY-229, station "Strength (FEA)". The numbers are CalculiX shell solutions of the whole ship (tools/ship/fea_*.py),
   one per unit load, per wall (3, 4, 5 mm) and with or without stringers. The page adds them with the visitor's factors
   (linear elasticity), interpolates over the wall, and searches the load at which the first thing gives way.
   The first half is pure arithmetic and loads in node for the tests; the second half is the scene. */
(function (root) {
  "use strict";
  const G0 = 9.80665, RING = 1.83, R = 4.5, COMP = 9;
  const STR = { h: 0.09, t: 0.006, b: 0.7069 }, DOOR = { y0: 15 * RING, y1: 18 * RING, th: 144 * Math.PI / 180 };
  const PAYLOAD = 100e3, DRAG_MN = 1.1, GUST_MN = 0.8;

  /* ---------- the baked file ---------- */
  /* bytes: the gunzipped file (low bytes first, then high bytes) */
  function unpack(head, name, bytes) {
    const V = head.variants[name], n = V.n, nc = head.cases.length, N = bytes.length / 2;
    const want = 3 * nc * COMP * n + nc * 6 * V.corners;
    if (N !== want) throw new Error("fea data: " + N + " values, expected " + want);
    const word = (k) => ((bytes[k] | (bytes[N + k] << 8)) << 16) >> 16;
    const rows = new Int16Array(n), nodal = [];
    let at = 0;
    for (const t of head.t) {
      const sc = V.scale[t];
      nodal.push(head.cases.map((c, k) => {
        const out = new Float32Array(n * COMP);
        for (let m = 0; m < COMP; m++, at += n) {
          const s = m < 3 ? sc.u[k] : sc.s[k];
          for (const p of V.patches) for (let i = 0; i < p.ni; i++) {
            const o = p.off + i * p.nj;
            for (let j = 0; j < p.nj; j++) { const v = word(at + o + j) + (j > 1 ? rows[o + j - 2] : 0); rows[o + j] = v; out[(o + j) * COMP + m] = v * s; }
          }
        }
        return out;
      }));
    }
    const raw = head.cases.map((c, k) => {
      const out = new Float32Array(V.corners * 6), s = V.scale[4].s[k] * 4;
      for (let m = 0; m < 6; m++, at += V.corners) for (let e = 0; e < V.corners; e++) out[e * 6 + m] = word(at + e) * s;
      return out;
    });
    return { head, meta: V, n, nodal, raw, patches: V.patches, elements: elements(V.patches), nodes: nodeTable(V) };
  }

  /* the elements in the order the solver wrote them: c = stored slot of each corner going round (i,j) (i,j+1)
     (i+1,j+1) (i+1,j), e = where that corner's unaveraged difference sits (-1: the missing corner of a triangle) */
  function elements(patches) {
    const out = [];
    let seen = 0;
    patches.forEach((p, pi) => {
      for (let i = 0; i < p.ni - 1; i++) for (let j = 0; j < p.nj - 1; j++) {
        if (p.cells[i * (p.nj - 1) + j] !== "1") continue;
        const at = (a, b) => p.off + a * p.nj + b;
        const rad = p.kind === "rad";
        const grid = rad ? [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)] : [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
        const apex = !rad && p.r[i + 1] < 1e-6;
        const flip = p.name === "aft";
        const order = apex ? (flip ? [1, 0, 2] : [0, 1, 2]) : flip ? [1, 0, 3, 2] : [0, 1, 2, 3];
        const e = [-1, -1, -1, -1];
        order.forEach((c) => { e[c] = seen++; });
        if (apex) e[3] = e[2];
        out.push({ patch: pi, i, j, c: grid, e });
      }
    });
    return out;
  }

  /* per stored node: where it is, the outward normal of its surface, and what it belongs to */
  function nodeTable(V) {
    const n = V.n, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), r = new Float32Array(n), y = new Float32Array(n), th = new Float32Array(n), patch = new Uint8Array(n), wall = new Uint8Array(n);
    V.patches.forEach((p, pi) => {
      for (let i = 0; i < p.ni; i++) for (let j = 0; j < p.nj; j++) {
        const k = p.off + i * p.nj + j, rad = p.kind === "rad";
        const rr = p.r[rad ? j : i], yy = p.y[i], a = p.th[rad ? 0 : j];
        r[k] = rr; y[k] = yy; th[k] = a; patch[k] = pi;
        pos.set([rr * Math.sin(a), yy, rr * Math.cos(a)], k * 3);
        let nx, ny, nz;
        if (rad) { nx = Math.cos(a); ny = 0; nz = -Math.sin(a); }
        else if (p.part === "frame") { nx = 0; ny = 1; nz = 0; }
        else {
          const i0 = Math.max(0, i - 1), i1 = Math.min(p.ni - 1, i + 1);
          let dr = p.r[i1] - p.r[i0], dy = p.y[i1] - p.y[i0];
          const l = Math.hypot(dr, dy) || 1;
          dr /= l; dy /= l;
          let out = dy, up = -dr;                       // the meridian's tangent turned a quarter
          if (p.name === "aft") { out = -out; up = -up; }
          if (p.part === "dome" && rr < 1e-6) { out = 0; up = p.name === "aft" ? -1 : 1; }
          nx = out * Math.sin(a); ny = up; nz = out * Math.cos(a);
        }
        nrm.set([nx, ny, nz], k * 3);
      }
    });
    const skin = V.patches[0];
    for (let i = 0; i < skin.ni * skin.nj; i++) wall[skin.off + i] = +V.skinWall[i];
    return { pos, nrm, r, y, th, patch, wall };
  }

  /* wall thickness at a node, m */
  function thickness(D, k, t) {
    const p = D.patches[D.nodes.patch[k]];
    if (p.name === "skin") return [t, 1.4 * t, 3 * t, 0.02, 2 * t][D.nodes.wall[k]];
    if (p.name === "aft") { const r = D.nodes.r[k]; return r < 1.3 ? 0.03 : r < 3.2 ? Math.max(0.012, 3 * t) : r > 4.3 ? 2 * t : 1.5 * t; }
    if (p.part === "dome") return D.nodes.r[k] > 4.3 ? 2 * t : t;
    if (p.name === "pinframe") return 0.02;
    if (p.name === "doorframe" || p.name === "longeron") return 0.01;
    if (p.name === "frame") return Math.abs(D.nodes.y[k] - 5.49) < 0.1 || Math.abs(D.nodes.y[k] - 14.64) < 0.1 || Math.abs(D.nodes.y[k] - 23.79) < 0.1 ? 0.008 : 0.006;
    return STR.t;
  }

  /* ---------- the flight moments ---------- */
  const MOMENTS = {
    fill: { g: 1, full: true }, lift: { g: 1.5, full: true }, maxq: { g: 1.7, full: true },
    cut: { g: 3, low: true }, entry: { g: 1.6 }, catch: { g: 1.3 },
  };
  const mass = (D, t, mat) => {
    const at = D.head.t, m = D.meta.mass, x = Math.min(at[at.length - 1], Math.max(at[0], t * 1000));
    const a = x <= 4 ? 0 : 1, f = x - at[a];
    const shell = (m[at[a]].shell * (1 - f) + m[at[a + 1]].shell * f) * mat.rho / D.head.rho;
    const skin = (m[at[a]].skin * (1 - f) + m[at[a + 1]].skin * f) * mat.rho / D.head.rho;
    const L = D.meta.levels;
    return { shell, skin, lumps: m[4].lumps, full: L.hLOX.mass + L.hCH4.mass, low: L.lLOX.mass + L.lCH4.mass, payload: PAYLOAD };
  };
  /* o: { p (Pa), g, mat (of ShipCore), t (m), Tw (degC, belly) } -> the factor on every unit case, whether it grows
     with the load in the break test, and the weights and forces behind them */
  function loads(D, moment, o) {
    const M = mass(D, o.t, o.mat), n = o.g, dryK = o.mat.rho / D.head.rho, f = {}, grow = {}, out = { factor: f, grow, mass: M, n };
    const put = (c, v, g) => { if (v) { f[c] = (f[c] || 0) + v; grow[c] = g !== false; } };
    const fill = moment === "fill";
    put("pLOX", o.p / 1e5, fill); put("pCH4", o.p / 1e5, fill);
    const inertia = (k) => { put("dry", k * dryK); put("equip", k); };
    if (fill) { put("hLOX", 1); put("hCH4", 1); inertia(1); out.weight = (M.shell + M.lumps + M.full) * G0; }
    if (moment === "lift" || moment === "maxq") {
      put("hLOX", n); put("hCH4", n); inertia(n); put("payload", n);
      out.weight = (M.shell + M.lumps + M.full + M.payload) * G0;
      if (moment === "maxq") { put("drag", DRAG_MN); put("side", GUST_MN); out.drag = DRAG_MN * 1e6; out.side = GUST_MN * 1e6; }
    }
    if (moment === "cut") {
      put("lLOX", n); put("lCH4", n); inertia(n); put("payload", n);
      out.weight = (M.shell + M.lumps + M.low + M.payload) * G0;
      out.thrust = n * out.weight; put("thrust", out.thrust / 1e6);
    }
    if (moment === "entry") {
      out.weight = (M.shell + M.lumps + M.low) * G0;
      out.side = n * out.weight; put("side", out.side / 1e6);
      put("heat", (o.Tw - 20) / D.head.dT, false);
    }
    if (moment === "catch") {
      inertia(n); out.weight = (M.shell + M.lumps) * G0; out.pins = n * out.weight; put("catch", out.pins / 1e6);
    }
    return out;
  }

  /* quadratic through the three solved walls, on value x thickness (the membrane part goes as 1/t) */
  function wallWeights(head, t) {
    const x = t * 1000, T = head.t;
    return T.map((a, i) => { let w = 1; T.forEach((b, j) => { if (j !== i) w *= (x - b) / (a - b); }); return w * a / x; });
  }
  /* how a unit solution (steel) turns into this material: displacement and stress multipliers */
  function scaleFor(head, c, mat) {
    if (c === "heat") return { u: mat.a / head.alpha, s: mat.E * mat.a / (head.E * head.alpha) };
    return { u: head.E / mat.E, s: 1 };
  }
  /* out[n*9] = sum of factor x case; pick: "all" | "fix" | "grow" | a case name */
  function combine(D, L, t, mat, pick, out) {
    out = out || new Float32Array(D.n * COMP);
    out.fill(0);
    const w = wallWeights(D.head, t);
    D.head.cases.forEach((c, k) => {
      const f = L.factor[c];
      if (!f || (pick === "fix" && L.grow[c]) || (pick === "grow" && !L.grow[c]) || (pick !== "all" && pick !== "fix" && pick !== "grow" && pick !== c)) return;
      const sc = scaleFor(D.head, c, mat);
      for (let i = 0; i < 3; i++) {
        const a = D.nodal[i][k], wu = w[i] * f * sc.u, ws = w[i] * f * sc.s;
        if (!w[i]) continue;
        for (let p = 0; p < out.length; p += COMP) {
          out[p] += wu * a[p]; out[p + 1] += wu * a[p + 1]; out[p + 2] += wu * a[p + 2];
          for (let m = 3; m < COMP; m++) out[p + m] += ws * a[p + m];
        }
      }
    });
    return out;
  }
  /* the element-corner differences from the node average (solved at 4 mm, scaled to the wall as 4/t) */
  function rawDiff(D, L, t, mat) {
    const out = new Float32Array(D.meta.corners * 6);
    D.head.cases.forEach((c, k) => {
      const f = L.factor[c];
      if (!f) return;
      const s = scaleFor(D.head, c, mat).s * f * 0.004 / t, a = D.raw[k];
      for (let i = 0; i < out.length; i++) out[i] += s * a[i];
    });
    return out;
  }

  /* ---------- what gives way ---------- */
  const vm = (a, b, c) => Math.sqrt(a * a - a * b + b * b + 3 * c * c);
  const bil = (a, i, b, j) => a[i] * b[j] - 0.5 * (a[i] * b[j + 1] + a[i + 1] * b[j]) + a[i + 1] * b[j + 1] + 3 * a[i + 2] * b[j + 2];
  const first = (a, b, c) => (a + b) / 2 + Math.hypot((a - b) / 2, c);
  const angle = (a) => Math.abs(a) * 180 / Math.PI;
  /* share of the room-temperature strength left at T degC: representative, not a material law */
  const hotShare = (T, Tmax) => (T <= 0.3 * Tmax ? 1 : T <= Tmax ? 1 - 0.45 * (T - 0.3 * Tmax) / (0.7 * Tmax) : 0);

  /* places where linear shell theory gives a number that is not a stress of the real thing */
  function singular(D, k) {
    const y = D.nodes.y[k], a = D.nodes.th[k], r = D.nodes.r[k];
    if (D.patches[D.nodes.patch[k]].part === "dome") return false;
    if (y < 0.35) return true;                                  // held there
    if (y > 48.5) return true;                                  // the closing point of the nose
    for (const [cy, ca] of [[DOOR.y0, DOOR.th], [DOOR.y1, DOOR.th], [14 * RING, DOOR.th], [19 * RING, DOOR.th]]) if (Math.hypot(y - cy, (a - ca) * r) < 0.6) return true;   // sharp corners
    return Math.abs(y - 20 * RING) < 0.6 && Math.abs(a - Math.PI / 2) < 0.23;   // the catch pin, a point load
  }
  const welded = (D, k) => {
    const y = D.nodes.y[k], a = D.nodes.th[k];
    return Math.abs(y / RING - Math.round(y / RING)) * RING < 0.03 || Math.abs(a / (Math.PI / 3) - Math.round(a / (Math.PI / 3))) < 0.02;
  };
  /* temperature of a node, degC */
  function wallTemp(D, k, moment, o, C) {
    if (moment !== "entry") return 20;
    const p = D.patches[D.nodes.patch[k]];
    if (p.name !== "skin") return 20;
    return 20 + (o.Tw - 20) * C.heatShare(D.nodes.nrm[k * 3 + 2]);
  }
  function allowables(D, moment, o, C) {
    const n = D.n, y = new Float32Array(n), u = new Float32Array(n), m = o.mat;
    for (let k = 0; k < n; k++) {
      /* the tanks stay cold as long as anything is left in them; the heated belly does not */
      const T = wallTemp(D, k, moment, o, C), inTank = D.nodes.y[k] < 27 && T < 40, h = hotShare(T, m.Tmax);
      const w = welded(D, k) ? m.weld || 1 : 1;
      y[k] = (inTank ? m.yc : m.y) * w * h; u[k] = (inTank ? m.uc : m.u) * w * h;
    }
    return { y, u };
  }

  /* ---------- two kinds of stress ----------
     Primary: what pressure, weight, inertia and air load need for balance. It does not go away when the metal yields,
     so it is judged against yield and breaking strength.
     Secondary: thermal stress, and the bending where the walls meet at a dome joint. It is strain that must be taken
     up; a little yielding takes it up. It is judged by the range of primary + secondary against twice yield
     (shakedown), the idea behind the 3 Sm limit of ASME BPVC VIII-2 part 5. No conformity with the code is claimed.
     The split is linear, so it holds for every load factor: the force part is all minus heat, and within JOINT of a
     dome joint only its membrane share (mean of the two faces) is primary, the bending share is secondary. */
  const JOINT = 0.5;                                           // m, the thickened band of the mesh
  const atJoint = (D, k) => [3, 8, 13].some((n) => Math.abs(D.nodes.y[k] - n * RING) < JOINT);
  function primary(D, q, heat, out) {
    out = out || new Float32Array(D.n * COMP);
    const near = D.joint || (D.joint = Uint8Array.from({ length: D.n }, (_, k) => (atJoint(D, k) ? 1 : 0)));
    for (let k = 0; k < D.n; k++) {
      const p = k * COMP;
      for (let i = 0; i < COMP; i++) out[p + i] = q[p + i] - (heat ? heat[p + i] : 0);
      if (near[k]) for (let i = 3; i < 6; i++) out[p + i] = out[p + i + 3] = (out[p + i] + out[p + i + 3]) / 2;
    }
    return out;
  }
  /* largest von Mises of primary + secondary over yield -> "elastic" below yield, "once" yields a little and then
     settles, "every" yields again at every flight */
  const verdict = (ratio) => (ratio <= 1 ? "elastic" : ratio <= 2 ? "once" : "every");

  /* fix, grow: from combine(); heat: combine(.., "heat") or null. Load factor 1 = the load shown.
     Returns the load factor at first yield and first tear (primary stress only) and first buckle of a squeezed
     barrel, with the node of each; the peaks of the primary, thermal and total stress; and the range ratio. */
  function strength(D, C, o, fix, grow, heat, allow) {
    const out = { yield: { k: -1, f: Infinity }, tear: { k: -1, f: Infinity }, buckle: { k: -1, f: Infinity }, peak: { k: -1, v: 0 }, prim: { k: -1, v: 0 }, therm: { k: -1, v: 0 }, range: { k: -1, r: 0 }, safety: new Float32Array(D.n) };
    const pf = (out.pf = primary(D, fix, heat)), pg = (out.pg = primary(D, grow, null));
    const skip = D.skip || (D.skip = Uint8Array.from({ length: D.n }, (_, k) => (singular(D, k) ? 1 : 0)));
    const A = new Float64Array(3), B = new Float64Array(3);
    for (let k = 0; k < D.n; k++) {
      const Y = allow.y[k], U = allow.u[k];
      let worst = 0;
      for (let face = 3; face < 9; face += 3) {
        const p = k * COMP + face;
        const v = vm(fix[p] + grow[p], fix[p + 1] + grow[p + 1], fix[p + 2] + grow[p + 2]);
        const main = vm(pf[p] + pg[p], pf[p + 1] + pg[p + 1], pf[p + 2] + pg[p + 2]);
        worst = Math.max(worst, main);
        if (skip[k]) continue;
        if (v > out.peak.v) { out.peak.v = v; out.peak.k = k; }
        if (main > out.prim.v) { out.prim.v = main; out.prim.k = k; }
        if (v > out.range.r * Y) { out.range.r = v / Y; out.range.k = k; }
        if (heat) { const h = vm(heat[p], heat[p + 1], heat[p + 2]); if (h > out.therm.v) { out.therm.v = h; out.therm.k = k; } }
        const a = bil(pg, p, pg, p), b = 2 * bil(pf, p, pg, p), c = bil(pf, p, pf, p) - Y * Y;
        const f = c >= 0 ? 0 : a > 0 ? (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a) : Infinity;
        if (f < out.yield.f) { out.yield.f = f; out.yield.k = k; }
        for (let m = 0; m < 3; m++) { A[m] = pf[p + m]; B[m] = pg[p + m]; }
        const s1 = (f2) => first(A[0] + f2 * B[0], A[1] + f2 * B[1], A[2] + f2 * B[2]);
        const top = Math.min(out.tear.f, 60);
        if (s1(top) <= U) continue;
        let lo = 0, hi = top;
        if (s1(0) >= U) hi = 0;
        for (let i = 0; i < 24 && hi > lo; i++) { const mid = (lo + hi) / 2; if (s1(mid) > U) hi = mid; else lo = mid; }
        out.tear.f = hi; out.tear.k = k;
      }
      out.safety[k] = worst > 0 ? Y / worst : 99;
    }
    /* squeeze along the barrel: running load N = -(membrane stress) x wall, with the stringers' share, against
       ShipCore.bucklingN. The pressure's pull is already in the stress, so it is not counted again. */
    const skin = D.patches[0], m = o.mat;
    const stiff = D.meta.patches.some((p) => p.name === "stringer");
    const N = (q, k) => -(q[k * COMP + 3] + q[k * COMP + 6]) / 2;
    for (let i = 1; i < skin.ni - 1; i++) {
      const y = skin.y[i];
      if (skin.r[i] < R - 1e-3 || y < 0.35 || y > 36.2) continue;
      const braced = stiff && (y < 5.49 || y > 23.79);      // the short run-out at a joint is held by the joint
      for (let j = 0; j < skin.nj; j++) {
        const k = skin.off + i * skin.nj + j;
        if (skip[k] || (y > DOOR.y0 - 0.6 && y < DOOR.y1 + 0.6 && skin.th[j] > DOOR.th - 0.15)) continue;
        const t = thickness(D, k, o.t), share = braced ? 1 + STR.h * STR.t / (STR.b * t) : 1;
        const st = braced ? { A: STR.h * STR.t, I: STR.t * STR.h ** 3 / 12, e: STR.h / 2 + t / 2, b: STR.b } : null;
        const room = C.bucklingN(m.E, m.nu, t, 0, st, R);
        let a = 0, b = 0, h = 0, c = 0;
        for (let d = -1; d <= 1; d++) { const q = skin.off + i * skin.nj + Math.min(skin.nj - 1, Math.max(0, j + d)); a += N(fix, q); b += N(grow, q); if (heat) h += N(heat, q); c++; }
        a *= t * share / c; b *= t * share / c; h *= t * share / c;
        /* the squeeze of the heat is forced strain like its stress: it can ripple the hot skin but does not bring the
           ship down, so it is told apart and left out of the factor */
        if (a + b >= room && a - h + b < room) out.wrinkle = true;
        a -= h;
        const f = a >= room ? 0 : b > 1 ? (room - a) / b : Infinity;
        if (f < out.buckle.f) { out.buckle.f = f; out.buckle.k = k; out.buckle.N = a + b; out.buckle.room = room; }
      }
    }
    return out;
  }
  /* what breaks first: a tear or a buckle (yield only leaves a set) */
  const firstFailure = (S) => (S.buckle.f < S.tear.f ? { kind: "buckle", f: S.buckle.f, k: S.buckle.k } : { kind: "tear", f: S.tear.f, k: S.tear.k });

  /* reactions of the supports against the loads, whole ship, N: { load, react } along the axis and towards the belly */
  function balance(D, L, t) {
    const w = D.head.t.map((a, i) => { let v = 1; D.head.t.forEach((b, j) => { if (j !== i) v *= (t * 1000 - b) / (a - b); }); return v; });
    const load = [0, 0], react = [0, 0];
    let gross = 0;
    for (const c of D.head.cases) {
      const f = L.factor[c];
      if (!f) continue;
      D.head.t.forEach((tt, i) => {
        for (let d = 0; d < 2; d++) { load[d] += 2 * f * w[i] * D.meta.applied[tt][c][d]; react[d] += 2 * f * w[i] * D.meta.rf[tt][c][d]; }
      });
      gross += 2 * Math.abs(f) * Math.hypot(D.meta.applied[4][c][0], D.meta.applied[4][c][1]);
    }
    return { load, react, gross, residual: Math.hypot(load[0] + react[0], load[1] + react[1]) };
  }

  const Pure = { unpack, loads, combine, primary, verdict, rawDiff, allowables, strength, firstFailure, balance, thickness, singular, welded, wallTemp, wallWeights, hotShare, MOMENTS, vm, bil };
  if (typeof module === "object" && module.exports) { module.exports = Pure; return; }
  root.ShipFEA = Pure;
  if (root.ShipStations) root.ShipStations.fea = { build: (kit) => station(kit) };

  /* =================================================== the scene =================================================== */
  /* colour maps: batlow (F. Crameri) for sizes, vik for pull against squeeze: even steps to the eye, readable with
     any colour sight. Stops in sRGB. */
  const MAPS = {
    size: ["#011959", "#103f60", "#1c5a62", "#3c6d56", "#687b3e", "#9d892b", "#d29343", "#f8a17b", "#fdb7bc", "#faccfa"],
    sign: ["#001261", "#02508b", "#3e8cb2", "#a6c4d6", "#ebe5e0", "#d9a58a", "#c26a38", "#8a2a09", "#590008"],
    safe: ["#faccfa", "#f8a17b", "#d29343", "#9d892b", "#687b3e", "#3c6d56", "#1c5a62", "#103f60", "#011959"],
  };
  const css = (m) => "linear-gradient(90deg," + MAPS[m].join(",") + ")";

  function station(kit) {
    const T = kit.T, K = kit.K, L = kit.L, C = kit.C, ctx = kit.ctx, mem = kit.mem, FX = kit.FX;
    const low = ctx.low || K.tier === 0;
    const still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const EXPO = 1;
    const back = new T.Scene(), labels = [];
    const st = { moment: "lift", show: "vm", def: 30, raw: false, cut: true, Tw: 180, brk: null, study: false, cam: "full", tap: -1, variant: "" };
    const data = {}, head = {};
    let D = null, dirty = true, R_ = null, V = null, clock = 0;

    /* ---- the hall: a gradient dome, a floor with the ship's shadow, things of known size ---- */
    const sky = new T.Mesh(new T.SphereGeometry(600, 32, 16), K.mat({
      side: T.BackSide, depthWrite: false, uniforms: {},
      vertexShader: "out vec3 d; void main(){ d = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }",
      fragmentShader: `in vec3 d; out vec4 o;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){ vec3 n = normalize(d); float a = atan(n.x, n.z), e = n.y;
          vec3 c = mix(vec3(.020, .022, .026), vec3(.006, .008, .012), smoothstep(0., .7, e));
          c += vec3(.030, .020, .012) * exp(-pow((e - .02) / .09, 2.));
          // the wall of the hall: girders and, high up, rows of work lamps
          float col = smoothstep(.93, 1., cos(a * 28.)), beam = smoothstep(.985, 1., cos(e * 46.));
          c *= 1. + (col * .9 + beam * .5) * smoothstep(.62, .2, e) * smoothstep(-.02, .06, e);
          vec2 g = vec2(a * 7.6, e * 17.); vec2 f = fract(g) - .5; float lamp = step(.82, h(floor(g))) * step(.2, e) * step(e, .55);
          c += vec3(1., .78, .5) * lamp * (.55 * exp(-dot(f, f) * 90.) + .03 * exp(-dot(f, f) * 9.));
          // the big door standing open on the dusk
          float door = smoothstep(.34, .30, abs(a + 2.2)) * smoothstep(.30, .27, e) * step(-.02, e);
          c = mix(c, mix(vec3(.30, .13, .055), vec3(.035, .060, .12), smoothstep(0., .24, e)), door);
          if (e < 0.) c = mix(c, vec3(.016, .015, .014), smoothstep(0., -.05, e));
          o = vec4(c, 1.); }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = -10; back.add(sky);
    const FLOOR = -2.2;
    const floor = new T.Mesh(new T.CircleGeometry(200, 64), K.mat({
      uniforms: {},
      vertexShader: "out vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }",
      fragmentShader: `in vec3 w; out vec4 o;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        void main(){ float r = length(w.xz);
          float k = .80 + .25 * nz(w.xz * .23) + .12 * nz(w.xz * 1.7) + .06 * nz(w.xz * 9.);
          vec3 c = vec3(.040, .037, .033) * k;
          vec2 s = abs(fract(w.xz / 6.) - .5); c *= 1. - .35 * smoothstep(.492, .5, max(s.x, s.y));          // joints of the slabs
          c += vec3(.050, .042, .030) * exp(-pow((r - 17.) / 11., 2.));                                       // the pool of light
          c *= 1. - .72 * exp(-pow(r / 6.2, 4.)) - .18 * exp(-r / 14.);                                        // shadow under the ship
          c *= 1. - .25 * exp(-pow((r - 6.1) / .5, 2.));
          c = mix(c, vec3(.016, .015, .014), smoothstep(50., 170., r));
          o = vec4(c, 1.); }`,
    }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; back.add(floor);
    const sun = new T.DirectionalLight(0xfff0da, 1.35); sun.position.set(30, 50, 40);
    const rim = new T.DirectionalLight(0xffb070, 0.6); rim.position.set(-40, 15, -20);
    const lights = [new T.HemisphereLight(0x9fb0c8, 0x2a2018, 0.55), sun, rim];
    back.add(...lights);

    const lin = (hex) => new T.Color(hex).convertSRGBToLinear();
    const std = (hex, rough, metal) => new T.MeshStandardMaterial({ color: lin(hex), roughness: rough, metalness: metal || 0 });
    const M_ = { dull: std("#8f939a", 0.55, 0.5), dark: std("#35373c", 0.6, 0.4), bell: std("#7a6254", 0.42, 0.75), yellow: std("#c8961e", 0.7), suit: std("#d96a1c", 0.85), skin: std("#b98a68", 0.8), white: std("#d8d8d4", 0.5), glass: std("#141a22", 0.2, 0.6) };
    const add = (parent, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m; };
    const props = new T.Group(); back.add(props);
    // the stand the skirt rests on
    add(props, new T.CylinderGeometry(4.62, 4.75, 0.5, 72, 1, true), M_.dark, 0, -0.27);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.26; add(props, new T.BoxGeometry(0.55, FLOOR * -1 - 0.45, 0.55), M_.yellow, 4.75 * Math.sin(a), (FLOOR - 0.45) / 2, 4.75 * Math.cos(a)).rotation.y = a; }
    // people of 1.75 m, and a pickup
    const person = (x, z, ry) => {
      const g = new T.Group(); g.position.set(x, FLOOR, z); g.rotation.y = ry; props.add(g);
      for (const s of [-1, 1]) add(g, new T.CylinderGeometry(0.085, 0.07, 0.85, 8), M_.dark, s * 0.12, 0.43);
      add(g, new T.CylinderGeometry(0.21, 0.17, 0.62, 10), M_.suit, 0, 1.16);
      for (const s of [-1, 1]) add(g, new T.CylinderGeometry(0.06, 0.05, 0.62, 8), M_.suit, s * 0.27, 1.14).rotation.z = s * 0.1;
      add(g, new T.SphereGeometry(0.12, 12, 10), M_.skin, 0, 1.6); add(g, new T.SphereGeometry(0.14, 12, 8, 0, 6.3, 0, 1.6), M_.white, 0, 1.64);
    };
    person(5.9, 5.2, -0.6); person(6.8, 4.6, 0.9); person(-7.5, 6.5, 0.4);
    const truck = new T.Group(); truck.position.set(-9.5, FLOOR, 8.5); truck.rotation.y = 0.9; props.add(truck);
    add(truck, new T.BoxGeometry(5.4, 0.7, 2), M_.white, 0, 0.85); add(truck, new T.BoxGeometry(1.9, 0.8, 1.94), M_.white, 0.5, 1.55); add(truck, new T.BoxGeometry(1.92, 0.45, 1.96), M_.glass, 0.5, 1.6);
    for (const x of [-1.8, 1.8]) for (const z of [-1, 1]) add(truck, new T.CylinderGeometry(0.42, 0.42, 0.3, 16), M_.dark, x, 0.42, z).rotation.x = Math.PI / 2;
    // a scaffold tower beside the ship, one instanced mesh
    {
      const bars = [], W = 2.6, X = -11.5, Z = -6, bar = (a, b, r) => bars.push([a, b, r]);
      for (const x of [0, W]) for (const z of [0, W]) bar([X + x, FLOOR, Z + z], [X + x, 40, Z + z], 0.07);
      for (let y = FLOOR + 3; y <= 40; y += 3) {
        for (const [a, b] of [[[0, 0], [W, 0]], [[W, 0], [W, W]], [[W, W], [0, W]], [[0, W], [0, 0]]]) {
          bar([X + a[0], y, Z + a[1]], [X + b[0], y, Z + b[1]], 0.045); bar([X + a[0], y - 3, Z + a[1]], [X + b[0], y, Z + b[1]], 0.03);
        }
      }
      const im = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6), std("#8a6a20", 0.75, 0.2), bars.length), m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
      bars.forEach(([p, r, w], i) => { a.set(...p); b.set(...r); d.subVectors(b, a); const len = d.length(); q.setFromUnitVectors(up, d.normalize()); im.setMatrixAt(i, m.compose(a.add(b).multiplyScalar(0.5), q, new T.Vector3(w, len, w))); });
      props.add(im);
    }
    /* engines and flaps: not part of the solve, drawn plain so that nobody reads a stress off them */
    const engines = new T.Group(); back.add(engines);
    const bell = (exit, len, x, y, z) => {
      const pts = [];
      for (let i = 0; i <= 14; i++) { const f = i / 14; pts.push(new T.Vector2(exit / 2 * (0.32 + 0.68 * Math.pow(f, 0.62)), -f * len)); }
      const g = new T.LatheGeometry(pts, 28), m = M_.bell.clone(); m.side = T.DoubleSide;
      add(engines, g, m, x, y, z); add(engines, new T.CylinderGeometry(exit * 0.2, exit * 0.17, 0.7, 14), M_.dull, x, y + 0.3, z);
    };
    for (let i = 0; i < 3; i++) {
      const a = i * 2.0944, b = a + 1.0472, dome = (r) => 5.49 - 2.7 * Math.sqrt(1 - (r / R) ** 2);
      bell(1.3, 2.2, 1.05 * Math.sin(a), dome(1.05) - 0.65, 1.05 * Math.cos(a)); bell(2.3, 3.4, 2.85 * Math.sin(b), dome(2.85) - 0.65, 2.85 * Math.cos(b));
    }

    /* ---- the painted shell: colour from the map, light as on a real model, turned back through the tone curve ---- */
    const lut = {};
    for (const k in MAPS) {
      const c = document.createElement("canvas"); c.width = 256; c.height = 1;
      const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 256, 0);
      MAPS[k].forEach((s, i) => gr.addColorStop(i / (MAPS[k].length - 1), s));
      g.fillStyle = gr; g.fillRect(0, 0, 256, 1);
      const t = new T.CanvasTexture(c); t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; lut[k] = t;
    }
    const U = { uLut: { value: lut.size }, uScale: { value: 30 }, uBuckle: { value: 0 }, uBoth: { value: 0 }, uMesh: { value: 0 }, uCut: { value: 1 }, uMark: { value: new T.Vector4(0, 0, 0, 0) }, uT: { value: 0 } };
    const shellMat = (side, part) => K.mat({
      side: T.DoubleSide,
      uniforms: Object.assign({ uSide: { value: side }, uPart: { value: part }, uCrack: { value: new T.Vector4(0, 0, 0, 0) }, uAlong: { value: 0 } }, U),
      vertexShader: `in vec3 aDisp, aOut, aFail, aBend, aPar, aUv; in vec2 aVal;
        uniform float uScale, uBuckle, uBoth, uSide, uAlong; uniform vec4 uCrack;
        out vec3 w, n, base; out vec2 val, uvw; out float hole;
        float nz(float x){ return fract(sin(x * 127.1) * 43758.5); }
        float turn(float a){ return atan(sin(a), cos(a)); }
        void main(){
          vec3 p = position + aDisp * uScale + aFail * uBuckle * max(uBoth, step(0., uSide));
          hole = 0.;
          if (uCrack.w > 0. && uSide > 0.) {                         // the lips of a tear stand open and curl out
            float s = uAlong > .5 ? (aPar.y - uCrack.x) : turn(aPar.z - uCrack.y) * aPar.x;
            float d = uAlong > .5 ? turn(aPar.z - uCrack.y) * aPar.x : (aPar.y - uCrack.x);
            float k = clamp(1. - pow(s / uCrack.z, 2.), 0., 1.);
            float lip = k * uCrack.w * exp(-abs(d) / .55);
            p += aOut * lip * 1.7;
            vec3 across = uAlong > .5 ? vec3(cos(aPar.z), 0., -sin(aPar.z)) : vec3(0., 1., 0.);
            p += across * sign(d + 1e-4) * lip * .55;
          }
          base = position; val = aVal; uvw = aUv.xy;
          vec4 q = modelMatrix * vec4(p, 1.); w = q.xyz; n = normalize(mat3(modelMatrix) * (aOut + aBend * uBuckle * max(uBoth, step(0., uSide))));
          gl_Position = projectionMatrix * viewMatrix * q; }`,
      fragmentShader: `in vec3 w, n, base; in vec2 val, uvw; in float hole; out vec4 o;
        uniform sampler2D uLut; uniform float uMesh, uCut, uSide, uPart, uAlong, uT; uniform vec4 uMark, uCrack;
        float turn(float a){ return atan(sin(a), cos(a)); }
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        float tone(float x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
        float untone(float y){ y = min(y, .985); float a = 2.43 * y - 2.51, b = .59 * y - .03, c = .14 * y; return (-b - sqrt(b * b - 4. * a * c)) / (2. * a); }
        /* the camera's last step, run backwards, so that a colour of the map reaches the screen as that colour */
        vec3 toScene(vec3 d){
          vec3 t = pow(clamp(d, 0., .97), vec3(2.2)); float top = max(t.r, max(t.g, t.b)) + 1e-6, mx = untone(top) + 1e-6, k = tone(mx) / mx;
          vec3 c = t / top * mx;
          for (int it = 0; it < 4; it++) for (int i = 0; i < 3; i++) { float x = c[i], f = .38 * tone(x) + .62 * x * k - t[i], df = .38 * (tone(x + .002) - tone(x)) / .002 + .62 * k; c[i] = max(0., x - f / df); }
          return c / .82; }
        void main(){
          float ang = atan(base.x, base.z) , y = base.y;
          if (uCut > .5 && uPart < .5 && uSide * base.x >= -.001 && w.x > .02 && w.z > .02 && y > .05) discard;
          if (uCrack.w > 0. && uSide > 0.) {
            float rr = length(base.xz), s = uAlong > .5 ? (y - uCrack.x) : turn(ang - uCrack.y) * rr, d = uAlong > .5 ? turn(ang - uCrack.y) * rr : (y - uCrack.x);
            float k = 1. - pow(s / uCrack.z, 2.);
            if (k > 0. && abs(d + (nz(vec2(s * 5., 3.)) - .5) * .34 + (nz(vec2(s * 17., 7.)) - .5) * .12) < uCrack.w * .24 * sqrt(k)) discard;
          }
          vec3 V = normalize(cameraPosition - w), N = normalize(n);
          bool outer = dot(N, V) > 0.; if (!outer) N = -N;
          float v = clamp(outer ? val.x : val.y, 0., 1.);
          vec3 c = texture(uLut, vec2(v * .996 + .002, .5)).rgb;
          // weld beads at every ring and every sixty degrees, and the faint waves of thin rolled sheet
          float wy = abs(y / 1.83 - floor(y / 1.83 + .5)) * 1.83, wa = abs(ang / 1.0472 - floor(ang / 1.0472 + .5)) * 1.0472 * max(length(base.xz), .2);
          float fy = max(fwidth(y), .004), bead = uPart < 1.5 ? max(1. - smoothstep(.012, .012 + fy * 1.5, wy), (1. - smoothstep(.010, .010 + fy * 1.5, wa)) * step(y, 36.6)) : 0.;
          vec3 wav = vec3(nz(vec2(ang * 9., y * 1.3)) - .5, nz(vec2(ang * 7. + 4., y * 1.1)) - .5, nz(vec2(ang * 8. + 9., y * 1.2)) - .5);
          N = normalize(N + wav * .075);
          vec3 key = normalize(vec3(.45, .55, .70)), fill = normalize(vec3(-.8, .15, -.3));
          float dif = .50 + .50 * max(dot(N, key), 0.) + .16 * max(dot(N, fill), 0.) + .10 * N.y;
          if (!outer) dif = dif * .80 + .06;
          if (uPart < .5 && !outer) dif *= .86 + .14 * smoothstep(0., .5, wy);       // the corners beside the rings stay darker
          vec3 H = normalize(key + V); float spec = pow(max(dot(N, H), 0.), 46.) * .22 + pow(max(dot(N, normalize(fill + V)), 0.), 18.) * .08;
          float fres = pow(1. - max(dot(N, V), 0.), 4.);
          vec3 R = reflect(-V, N); float lamps = exp(-pow((R.y - .35) / .09, 2.)) * smoothstep(.55, .95, nz(vec2(atan(R.x, R.z) * 5., 2.)));
          c = c * dif * (1. + bead * .28) + vec3(1., .94, .84) * (spec + fres * .10 + lamps * .07 + bead * .05);
          // the low sun through the great door catches the far edge
          c += vec3(.55, .30, .14) * pow(1. - max(dot(N, V), 0.), 2.5) * max(dot(N, vec3(-.97, .22, .10)) + .35, 0.) * .55;
          c *= .96 + .08 * nz(vec2(ang * 40., y * 260. / 9.));                        // brushed grain
          // the element edges, only when near enough to be told apart
          vec2 g = abs(uvw - floor(uvw + .5)) / max(fwidth(uvw), vec2(1e-4));
          float line = 1. - smoothstep(.5, 1.3, min(g.x, g.y));
          float dense = smoothstep(.45, .15, max(fwidth(uvw.x), fwidth(uvw.y)));
          c = mix(c, vec3(.03, .035, .045), line * uMesh * dense * .62);
          if (uMark.w > 0. && uSide > 0.) { float d = length(w - uMark.xyz); c = mix(c, vec3(1.), (1. - smoothstep(.03, .07, abs(d - .42 - .05 * sin(uT * 5.)))) * .95); }
          o = vec4(toScene(c), 1.); }`,
    });

    /* one geometry for each group: skin, domes, what is inside; drawn twice, the second mirrored */
    const ship = new T.Group(); back.add(ship);
    const groups = [];
    function buildShip() {
      for (const g of groups) { for (const m of g.meshes) { ship.remove(m); m.material.dispose(); } g.geo.dispose(); }
      groups.length = 0;
      const by = [[], [], []];
      for (const e of D.elements) { const part = D.patches[e.patch].part; by[part === "skin" ? 0 : part === "dome" ? 1 : 2].push(e); }
      by.forEach((list, part) => {
        const sub = low ? 1 : part === 2 ? 2 : 3, per = (sub + 1) * (sub + 1), n = list.length * per;
        const pos = new Float32Array(n * 3), out = new Float32Array(n * 3), disp = new Float32Array(n * 3), fail = new Float32Array(n * 3), par = new Float32Array(n * 3), uv = new Float32Array(n * 3), val = new Float32Array(n * 2);
        const src = new Int32Array(n * 4), wgt = new Float32Array(n * 4), cor = new Int32Array(n * 4), idx = new Uint32Array(list.length * sub * sub * 6);
        let v = 0, f = 0;
        for (const e of list) {
          const p = D.patches[e.patch], rad = p.kind === "rad", v0 = v;
          for (let a = 0; a <= sub; a++) for (let b = 0; b <= sub; b++, v++) {
            const s = a / sub, q = b / sub;                      // s along the rows (i), q along the columns (j)
            const w = rad ? [(1 - s) * (1 - q), s * (1 - q), s * q, (1 - s) * q] : [(1 - s) * (1 - q), (1 - s) * q, s * q, s * (1 - q)];
            src.set(e.c, v * 4); wgt.set(w, v * 4); cor.set(e.e, v * 4);
            const r = rad ? p.r[0] + (p.r[1] - p.r[0]) * q : p.r[e.i] + (p.r[e.i + 1] - p.r[e.i]) * s;
            const y = p.y[e.i] + (p.y[e.i + 1] - p.y[e.i]) * s, th = rad ? p.th[0] : p.th[e.j] + (p.th[e.j + 1] - p.th[e.j]) * q;
            pos.set([r * Math.sin(th), y, r * Math.cos(th)], v * 3); par.set([r, y, th], v * 3); uv.set([e.j + q, e.i + s, 0], v * 3);
            let x = 0, yy = 0, z = 0;
            for (let c = 0; c < 4; c++) { const k = e.c[c] * 3; x += w[c] * D.nodes.nrm[k]; yy += w[c] * D.nodes.nrm[k + 1]; z += w[c] * D.nodes.nrm[k + 2]; }
            const l = Math.hypot(x, yy, z) || 1; out.set([x / l, yy / l, z / l], v * 3);
          }
          for (let a = 0; a < sub; a++) for (let b = 0; b < sub; b++) {
            const i = v0 + a * (sub + 1) + b;
            idx.set([i, i + 1, i + sub + 2, i, i + sub + 2, i + sub + 1], f); f += 6;
          }
        }
        const geo = new T.BufferGeometry(), at = (name, arr, size, live) => { const b = new T.BufferAttribute(arr, size); if (live) b.setUsage(T.DynamicDrawUsage); geo.setAttribute(name, b); return b; };
        at("position", pos, 3); at("aOut", out, 3); at("aPar", par, 3); at("aUv", uv, 3);
        const g = { geo, src, wgt, cor, n, disp: at("aDisp", disp, 3, true), fail: at("aFail", fail, 3, true), bend: at("aBend", new Float32Array(fail.length), 3, true), val: at("aVal", val, 2, true), meshes: [] };
        geo.setIndex(new T.BufferAttribute(idx, 1));
        geo.boundingSphere = new T.Sphere(new T.Vector3(0, 25, 0), 40);
        for (const side of [1, -1]) { const m = new T.Mesh(geo, shellMat(side, part)); m.scale.x = side; m.frustumCulled = false; g.meshes.push(m); ship.add(m); }
        groups.push(g);
      });
    }

    /* flaps, plain */
    {
      const flap = (y0, y1, reach) => {
        const s = new T.Shape(); s.moveTo(0, y0); s.lineTo(reach, y0 + 0.4); s.lineTo(reach * 0.72, y1 - (y1 - y0) * 0.16); s.lineTo(0, y1); s.closePath();
        const g = new T.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 2 });
        g.translate(0, 0, -0.12);
        for (const side of [1, -1]) { const m = add(back, g, std("#4a4d53", 0.45, 0.7)); const r = y0 > 30 ? Math.min(R, 4.45) : R + 0.04; m.position.x = side * r; m.scale.x = side; m.material.side = T.DoubleSide; m.userData.flap = side; flaps.push(m); }
      };
      var flaps = [];
      flap(1.2, 9.6, 4.6); flap(38.4, 44.6, 3.0);
    }

    /* ---- arrows of the loads ---- */
    const arrows = new T.Group(); back.add(arrows);
    const shaft = new T.CylinderGeometry(0.5, 0.5, 1, 14), tip = new T.ConeGeometry(1, 1, 18);
    const aMat = {};
    for (const [k, c] of [["push", "#f3efe4"], ["press", "#8fd0ff"], ["air", "#ffd48a"]]) aMat[k] = new T.MeshStandardMaterial({ color: lin(c), emissive: lin(c), emissiveIntensity: 0.28, roughness: 0.45, metalness: 0.1 });
    const up = new T.Vector3(0, 1, 0);
    function arrow(from, dir, len, w, kind) {
      const g = new T.Group(), head_ = Math.min(len * 0.45, w * 2.6);
      const a = add(g, shaft, aMat[kind]); a.scale.set(w, len - head_, w); a.position.y = (len - head_) / 2;
      const b = add(g, tip, aMat[kind]); b.scale.set(w * 1.15, head_, w * 1.15); b.position.y = len - head_ / 2;
      g.position.set(...from); g.quaternion.setFromUnitVectors(up, new T.Vector3(...dir).normalize()); arrows.add(g);
      return g;
    }
    const tags = [];
    const tag = (x, y, z, vi, en) => tags.push([new T.Vector3(x, y, z), 0, L(vi, en)]);
    const MN = (v) => (v / 1e6).toFixed(v < 9.5e6 ? 1 : 0);
    function buildArrows() {
      arrows.clear(); tags.length = 0;
      const m = st.moment, o = R_.L, len = (N) => Math.min(9, 1.6 + Math.sqrt(N / 1e6) * 1.25), mn = (N) => [MN(N).replace(".", ",") + " MN", MN(N) + " MN"];
      const tank = (y0, y1, name) => {
        if (mem.p <= 0 || m === "entry" || m === "catch") return;
        const l = 0.45 + mem.p / 8e5 * 1.3;
        for (let y = y0 + 1.2; y < y1 - 0.5; y += 2.2) for (const a of [0.12, 0.62, 1.12]) arrow([(R - l - 0.25) * Math.sin(a), y, (R - l - 0.25) * Math.cos(a)], [Math.sin(a), 0, Math.cos(a)], l, 0.09, "press");
      };
      if (st.cut) { tank(5.49, 14.64); tank(14.64, 23.79); }
      if (mem.p > 0 && st.cut && m !== "entry" && m !== "catch") { const b = (mem.p / 1e5).toFixed(1); tag(6.3, 19, -1.5, "Áp suất " + b.replace(".", ",") + " bar", "Pressure " + b + " bar"); }
      if (o.thrust) {
        for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 1.0472; arrow([2.85 * Math.sin(a), -2.0 - 0.1, 2.85 * Math.cos(a)], [0, 1, 0], 1.9, 0.3, "push"); }
        arrow([6.4, -1.8, 2.5], [0, 1, 0], len(o.thrust), 0.34, "push"); const [a, b] = mn(o.thrust); tag(6.4, 1.2, 2.5, "Lực đẩy " + a, "Thrust " + b);
      }
      if (m === "lift" || m === "maxq" || m === "fill") {
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.4; arrow([5.6 * Math.sin(a), -2.0, 5.6 * Math.cos(a)], [0, 1, 0], 1.7, 0.2, "push"); }
        tag(5.8, -0.6, 3.6, m === "fill" ? "Bệ đỡ chân váy" : "Tầng đẩy đỡ ở chân váy", m === "fill" ? "Stand under the skirt" : "Booster carries the skirt");
      }
      if (m !== "entry" && m !== "fill") {
        const N = o.n * o.weight;
        arrow([-7.6, 26, 1], [0, -1, 0], len(N), 0.36, "push"); const g = o.n.toFixed(1); tag(-7.6, 27, 1, "Quán tính " + g.replace(".", ",") + " g", "Inertia " + g + " g");
      }
      if (m === "entry" || m === "maxq") {
        const N = o.side, k = m === "maxq" ? 0.45 : 1;
        for (let y = 3; y < 47; y += 4.2) { const r = C.radius(y); for (const a of [-0.55, 0, 0.55]) { const l = k * (1.1 + 2.3 * Math.cos(a) ** 2); arrow([(r + 0.55 + l) * Math.sin(a), y, (r + 0.55 + l) * Math.cos(a)], [-Math.sin(a), 0, -Math.cos(a)], l, 0.11, "air"); } }
        const [a, b] = mn(N); tag(0, 33, 9, "Không khí ép bụng " + a, "Air on the belly " + b);
        if (m === "entry") { arrow([-7.6, 25, -2], [0, 0, 1], len(N), 0.36, "push"); tag(-7.6, 26.5, -2, "Quán tính " + st_g(), "Inertia " + o.n.toFixed(1) + " g"); }
      }
      if (m === "maxq") { arrow([0, 58, 0], [0, -1, 0], 6, 0.34, "air"); tag(0, 57, 0, "Cản không khí 1,1 MN", "Drag 1.1 MN"); }
      if (m === "catch") {
        for (const s of [-1, 1]) {
          arrow([s * 5.3, 32.4, 0], [0, 1, 0], 3.9, 0.34, "push");
          const arm = add(arrows, new T.BoxGeometry(5, 0.7, 0.9), M_.yellow, s * 7.3, 36.0, 0); arm.userData.arm = 1;
        }
        const [a, b] = mn(o.pins / 2); tag(6.4, 34, 0, "Chốt đỡ " + a + " mỗi bên", "Pin " + b + " each");
      }
    }
    const st_g = () => R_.L.n.toFixed(1).replace(".", ",") + " g";

    /* ---- the numbers of the state, and the colours ---- */
    const work = {};
    const buf = (name, n) => (work[name] && work[name].length === n ? work[name] : (work[name] = new Float32Array(n)));
    const opts = () => ({ p: mem.p, g: mem.g, mat: C.material(mem.mat), t: Math.min(0.005, Math.max(0.003, mem.t)), Tw: st.Tw });
    const nice = (v) => { const e = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1e-9)))); for (const k of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (k * e >= v) return k * e; return 10 * e; };
    /* lam: load factor of the break test on the loads that grow */
    function solve() {
      const o = opts(), Ld = loads(D, st.moment, o), n = D.n * COMP;
      const fix = combine(D, Ld, o.t, o.mat, "fix", buf("fix", n)), grow = combine(D, Ld, o.t, o.mat, "grow", buf("grow", n));
      const heat = Ld.factor.heat ? combine(D, Ld, o.t, o.mat, "heat", buf("heat", n)) : null;
      const allow = allowables(D, st.moment, o, C), S = strength(D, C, o, fix, grow, heat, allow);
      R_ = { o, L: Ld, fix, grow, heat, allow, S, fail: firstFailure(S), bal: balance(D, Ld, o.t), diff: st.raw ? rawDiff(D, Ld, o.t, o.mat) : null };
      /* the top of the scale: what all but the worst half per cent of the shell reaches */
      const all = [];
      let umax = 0;
      for (let k = 0; k < D.n; k += 1) {
        const p = k * COMP;
        const ux = fix[p] + grow[p], uy = fix[p + 1] + grow[p + 1], uz = fix[p + 2] + grow[p + 2];
        umax = Math.max(umax, Math.hypot(ux, uy, uz));
        if (k % 3 || D.skip[k]) continue;
        for (let f = 3; f < 9; f += 3) {
          const a = fix[p + f] + grow[p + f], b = fix[p + f + 1] + grow[p + f + 1], c = fix[p + f + 2] + grow[p + f + 2];
          all.push(st.show === "s" ? Math.abs(a) : st.show === "h" ? Math.abs(b) : vm(a, b, c));
        }
      }
      all.sort((a, b) => a - b);
      R_.umax = umax;
      R_.vmax = st.show === "u" ? nice(umax * 1000) / 1000 : st.show === "safe" ? 4 : nice(all[Math.floor(all.length * 0.992)] / 1e6) * 1e6;
    }
    function paint(lam) {
      const { fix, grow, diff } = R_, n = D.n, show = st.show, vmax = R_.vmax, allow = R_.allow;
      const node = buf("node", n * 6);                       // what the picture needs: the six stresses
      const disp = buf("u", n * 3);
      for (let k = 0; k < n; k++) {
        const p = k * COMP;
        for (let i = 0; i < 3; i++) disp[k * 3 + i] = fix[p + i] + lam * grow[p + i];
        for (let i = 0; i < 6; i++) node[k * 6 + i] = fix[p + 3 + i] + lam * grow[p + 3 + i];
      }
      for (const g of groups) {
        const d = g.disp.array, val = g.val.array, { src, wgt, cor } = g;
        for (let v = 0; v < g.n; v++) {
          let x = 0, y = 0, z = 0, a0 = 0, b0 = 0, c0 = 0, a1 = 0, b1 = 0, c1 = 0, Y = 0, uu = 0;
          for (let c = 0; c < 4; c++) {
            const w = wgt[v * 4 + c];
            if (!w) continue;
            const k = src[v * 4 + c], q = k * 6;
            x += w * disp[k * 3]; y += w * disp[k * 3 + 1]; z += w * disp[k * 3 + 2];
            a0 += w * node[q]; b0 += w * node[q + 1]; c0 += w * node[q + 2]; a1 += w * node[q + 3]; b1 += w * node[q + 4]; c1 += w * node[q + 5];
            if (diff) { const e = cor[v * 4 + c] * 6; if (e >= 0) { a0 += w * diff[e]; b0 += w * diff[e + 1]; c0 += w * diff[e + 2]; a1 += w * diff[e + 3]; b1 += w * diff[e + 4]; c1 += w * diff[e + 5]; } }
            Y += w * allow.y[k];
          }
          d[v * 3] = x; d[v * 3 + 1] = y; d[v * 3 + 2] = z;
          if (show === "vm") { val[v * 2] = vm(a0, b0, c0) / vmax; val[v * 2 + 1] = vm(a1, b1, c1) / vmax; }
          else if (show === "s") { val[v * 2] = 0.5 + a0 / vmax / 2; val[v * 2 + 1] = 0.5 + a1 / vmax / 2; }
          else if (show === "h") { val[v * 2] = 0.5 + b0 / vmax / 2; val[v * 2 + 1] = 0.5 + b1 / vmax / 2; }
          else if (show === "u") { uu = Math.hypot(x, y, z) / vmax; val[v * 2] = val[v * 2 + 1] = uu; }
          else { val[v * 2] = (Y / (vm(a0, b0, c0) + 1) - 1) / 3; val[v * 2 + 1] = (Y / (vm(a1, b1, c1) + 1) - 1) / 3; }
        }
        g.disp.needsUpdate = true; g.val.needsUpdate = true;
      }
      U.uLut.value = show === "s" || show === "h" ? lut.sign : show === "safe" ? lut.safe : lut.size;
    }

    /* ---- the break test ---- */
    function crackOf(mesh) { return mesh.material.uniforms; }
    function clearBreak() {
      st.brk = null; U.uBuckle.value = 0; puff.visible = false;
      for (const g of groups) { g.fail.array.fill(0); g.fail.needsUpdate = true; g.bend.array.fill(0); g.bend.needsUpdate = true; for (const m of g.meshes) crackOf(m).uCrack.value.set(0, 0, 0, 0); }
      dirty = true;
    }
    function startBreak() {
      if (!D) return;
      if (st.brk) { clearBreak(); st.cam = "full"; return; }
      st.raw = false; st.show = "vm"; solve();
      const F = R_.fail;
      if (F.k < 0 || !(F.f < 60)) return;
      const k = F.k, from = F.f < 1 ? 0.3 : 1;
      st.brk = { kind: F.kind, f: F.f, k, t: 0, from, lam: from, broke: false, y: D.nodes.y[k], th: D.nodes.th[k] };
      st.cam = "break"; st.tap = -1;
      ctx.sound.tone(60, 240, 0.05, 2.6, "sawtooth");
    }
    /* how far the buckled wall turns its face: without it the waves would keep the shading of a flat wall */
    function bendNormals(g) {
      const pos = g.geo.attributes.position.array, out = g.geo.attributes.aOut.array, idx = g.geo.index.array, a = g.fail.array, sum = new Float32Array(a.length);
      const hit = (v) => a[v * 3] || a[v * 3 + 1] || a[v * 3 + 2];
      for (let f = 0; f < idx.length; f += 3) {
        const v = [idx[f], idx[f + 1], idx[f + 2]];
        if (!hit(v[0]) && !hit(v[1]) && !hit(v[2])) continue;
        const face = (k) => {
          const e = [];
          for (const q of [v[1], v[2]]) for (let c = 0; c < 3; c++) e.push(pos[q * 3 + c] + k * a[q * 3 + c] - pos[v[0] * 3 + c] - k * a[v[0] * 3 + c]);
          const n = [e[1] * e[5] - e[2] * e[4], e[2] * e[3] - e[0] * e[5], e[0] * e[4] - e[1] * e[3]], l = Math.hypot(...n) || 1;
          return n.map((x) => x / l);
        };
        const n0 = face(0), n1 = face(1), o = v[0] * 3, s = n0[0] * out[o] + n0[1] * out[o + 1] + n0[2] * out[o + 2] < 0 ? -1 : 1;
        for (const q of v) for (let c = 0; c < 3; c++) sum[q * 3 + c] += (n1[c] - n0[c]) * s / 6;       // six triangles meet at a node
      }
      g.bend.array.set(sum); g.bend.needsUpdate = true;
    }
    function breakNow() {
      const b = st.brk, o = R_.o;
      b.broke = true; b.since = 0;
      ctx.sound.thud(1); ctx.sound.tone(900, 60, 0.12, 0.5, "square");
      if (b.kind === "buckle") {
        /* the first mode *BUCKLE found on one ring bay, laid round the spot where the wall gives way */
        const stiff = mem.stringers && (b.y < 5.49 || b.y > 23.79) ? 1 : 0;
        const list = (head.buckle || []).filter((m) => m.stringers === stiff);
        const mode = list.sort((a, c) => Math.abs(a.p - (b.y > 5.49 && b.y < 23.79 ? mem.p : 0)) - Math.abs(c.p - (b.y > 5.49 && b.y < 23.79 ? mem.p : 0)))[0];
        if (!mode) return;
        /* the other half of the hull is this half mirrored: waves that reach the plane of symmetry are centred on it and go round both */
        const edge = Math.cos(b.th) > 0 ? 0 : Math.PI, off = Math.atan2(Math.sin(b.th - edge), Math.cos(b.th - edge));
        U.uBoth.value = Math.abs(off) < 4.6 / R ? 1 : 0;
        if (U.uBoth.value) b.th = edge;
        for (const g of groups) {
          const par = g.geo.attributes.aPar.array, out = g.geo.attributes.aOut.array, a = g.fail.array;
          for (let v = 0; v < g.n; v++) {
            const y = par[v * 3 + 1], th = par[v * 3 + 2], r = par[v * 3], dy = y - b.y, dth = Math.atan2(Math.sin(th - b.th), Math.cos(th - b.th)), ds = dth * R;
            if (r < 3.9 || Math.abs(dy) > 1.6 || Math.abs(ds) > 4.6) continue;
            const win = Math.pow(Math.cos(Math.min(1, Math.abs(dy) / 1.6) * Math.PI / 2), 1.2) * Math.pow(Math.cos(Math.min(1, Math.abs(ds) / 4.6) * Math.PI / 2), 1.5);
            const row = Math.min(mode.ny - 1.001, Math.max(0, ((dy + mode.H / 2) / mode.H % 1 + 1) % 1 * (mode.ny - 1)));
            let col = Math.abs(dth) / mode.dth % (2 * (mode.nth - 1)); if (col > mode.nth - 1) col = 2 * (mode.nth - 1) - col;
            const i = Math.floor(row), j = Math.min(mode.nth - 2, Math.floor(col)), fi = row - i, fj = col - j, at = (p, q) => mode.mode[p * mode.nth + q] / 99;
            const w = ((at(i, j) * (1 - fj) + at(i, j + 1) * fj) * (1 - fi) + (at(i + 1, j) * (1 - fj) + at(i + 1, j + 1) * fj) * fi) * win - 0.45 * win * win;
            for (let c = 0; c < 3; c++) a[v * 3 + c] = out[v * 3 + c] * w * 0.75;
          }
          g.fail.needsUpdate = true;
          bendNormals(g);
        }
      } else {
        /* a tear runs square to the larger pull */
        const p = b.k * COMP, q = R_.S.pf, w = R_.S.pg;
        const along = q[p + 3] + b.lam * w[p + 3] + q[p + 6] + b.lam * w[p + 6], round = q[p + 4] + b.lam * w[p + 4] + q[p + 7] + b.lam * w[p + 7];
        b.upright = round > along;
        b.gas = mem.p > 0 && b.y > 2.8 && b.y < 26.5 && st.moment !== "entry" && st.moment !== "catch";
      }
    }
    /* vapour blowing out of a torn tank */
    const puff = new T.Points(new T.BufferGeometry(), K.mat({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uO: { value: new T.Vector3() }, uN: { value: new T.Vector3(0, 0, 1) }, uK: { value: 1 }, uH: { value: 800 } },
      vertexShader: `in vec3 position_; in vec4 seed; uniform float uT, uK, uH; uniform vec3 uO, uN; out float a;
        void main(){ float age = fract(seed.w + uT * .55), live = step(seed.w, uT * .55);
          vec3 d = normalize(uN * 1.6 + seed.xyz);
          vec3 p = uO + d * age * (9. + 5. * seed.y) + vec3(0., -age * age * 3.5, 0.) + vec3(0., seed.x * 1.2, 0.) * (1. - age);
          vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q;
          gl_PointSize = (.5 + age * 3.6) * uH / max(-q.z, 1.); a = live * (1. - age) * min(1., age * 12.) * uK; }`,
      fragmentShader: "in float a; out vec4 o; void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d, d) * 4.; if (r > 1.) discard; o = vec4(vec3(.42, .45, .50), a * .22 * (1. - r) * (1. - r)); }",
    }));
    {
      const n = low ? 160 : 600, rnd = K.rng(11), seed = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) seed.set([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd()], i * 4);
      puff.geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3)); puff.geometry.setAttribute("seed", new T.BufferAttribute(seed, 4));
      puff.frustumCulled = false; puff.visible = false; back.add(puff);
    }
    function stepBreak(dt) {
      const b = st.brk;
      b.t += dt;
      if (!b.broke) {
        const f = Math.min(1, b.t / 2.6);
        b.lam = b.from + (b.f - b.from) * f * f * (3 - 2 * f);
        paint(b.lam);
        if (f >= 1) breakNow();
        return;
      }
      b.since += dt;
      const s = b.since;
      if (b.kind === "buckle") U.uBuckle.value = still ? 1 : 1 - Math.exp(-s * 9) * Math.cos(s * 26);
      else {
        const open = still ? 1 : Math.min(1, 1 - Math.exp(-s * 5)), run = still ? 3.4 : 0.35 + 3.1 * Math.min(1, s * 1.6);
        for (const g of groups) { const u = crackOf(g.meshes[0]); u.uCrack.value.set(b.y, b.th, run, open); u.uAlong.value = b.upright ? 1 : 0; }
        if (b.gas) {
          const r = C.radius(b.y), u = puff.material.uniforms;
          puff.visible = true; u.uT.value = s; u.uO.value.set(r * Math.sin(b.th), b.y, r * Math.cos(b.th)); u.uN.value.set(Math.sin(b.th), 0.1, Math.cos(b.th)); u.uK.value = Math.max(0.25, 1 - s / 14);
          u.uH.value = innerHeight * 0.9;
        }
      }
    }

    /* ---- loading ---- */
    async function gunzip(ab) {
      const b = new Uint8Array(ab);
      if (b[0] !== 31 || b[1] !== 139) return b;                         // a server may have unpacked it already
      return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    }
    let loading = "", hall = null;
    /* the hall of package C, shared by the stations; our own plain backdrop stands in if it does not come */
    function inHall() {
      const own = !hall;
      sky.visible = floor.visible = props.visible = own;
      for (const o of lights) o.visible = own;
      if (!hall) return;
      back.add(hall.group); back.environment = hall.env; hall.dim(0.7);
    }
    async function use(name) {
      if (!data[name]) data[name] = unpack(head, name, await gunzip(await kit.bin("fea_" + name + ".bin")));
      D = data[name]; st.variant = name; buildShip(); clearBreak(); st.tap = -1; dirty = true;
    }
    const ready = (async () => {
      Object.assign(head, await kit.json("fea.json"));
      if (!C.MATERIALS.some((m) => m.id === mem.mat && m.role === "shell")) mem.mat = "steel";
      mem.g = MOMENTS[st.moment].g;
      await use(mem.stringers ? "s1" : "s0");
      try { hall = await kit.hall(); } catch (e) { console.warn(e.message); }
      inHall();
    })();

    const refresh = () => { dirty = true; if (st.brk) clearBreak(); ctx.refresh(); };
    const setMoment = (m) => {
      /* belly first is flown with the main tanks nearly empty: enter it at 2 bar (the slider is free), and give the
         other moments back their own pressure */
      if (m === "entry" && st.moment !== "entry") { st.kept = mem.p; mem.p = 2e5; } else if (m !== "entry" && st.moment === "entry" && st.kept != null) { mem.p = st.kept; st.kept = null; }
      st.moment = m; mem.g = MOMENTS[m].g; st.study = false; st.cam = m === "catch" ? "catch" : "full"; refresh(); };

    /* ---- the eye ---- */
    const VIEWS = {
      full: { at: [0, 24.2, 0], h: 58, w: 17, yaw: 0.72, pitch: 0.05, fov: 30 },
      joint: { at: [2.4, 5.4, 2.4], h: 9, w: 8, yaw: 0.80, pitch: 0.16, fov: 34 },
      tanks: { at: [0, 14.5, 0], h: 25, w: 13, yaw: 0.78, pitch: 0.10, fov: 30 },
      belly: { at: [0, 24, 0], h: 56, w: 24, yaw: 1.32, pitch: 0.06, fov: 30 },
      door: { at: [-1, 30, -3], h: 16, w: 12, yaw: 3.75, pitch: 0.08, fov: 32 },
      catch: { at: [0, 30, 0], h: 40, w: 20, yaw: 0.45, pitch: 0.02, fov: 30 },
      low: { at: [0, 19, 0], h: 39, w: 16, yaw: 0.72, pitch: 0.07, fov: 30 },
      bay: { at: [0, 29, 0], h: 24, w: 12, yaw: 0.75, pitch: 0.06, fov: 30 },
    };
    function eye() {
      let v = VIEWS[st.cam] || VIEWS.full;
      /* a phone on its side is too low for fifty metres of ship: frame the tanks, where the story is */
      if (st.cam === "full" && innerHeight < 500 && innerWidth > innerHeight) v = VIEWS.low;
      if (st.cam === "break" && st.brk) {
        const b = st.brk, r = C.radius(b.y);
        v = { at: [r * Math.sin(b.th) * 0.85, b.y, r * Math.cos(b.th) * 0.85], h: 12, w: 9, yaw: b.th + 0.28, pitch: b.y < 8 ? 0.2 : 0.08, fov: 34 };
      }
      /* the frame zooms out on tall screens for wide subjects; this one is tall, so the distance is worked out here */
      const tall = innerHeight > innerWidth, el = document.getElementById("panel"), box = el && el.getBoundingClientRect();
      const freeH = tall && box ? Math.max(innerHeight * 0.45, box.top) - 56 : innerHeight - 64, freeW = !tall && box ? Math.max(200, box.left) : innerWidth;
      const fov = v.fov * (tall ? 1.18 : 1), tan = Math.tan(fov * Math.PI / 360);
      const need = Math.max(v.h / 2 / tan * innerHeight / Math.max(200, freeH), v.w / 2 / tan * innerHeight / Math.max(200, freeW));
      const free = tall ? innerWidth / Math.max(120, innerHeight - (box ? Math.min(box.height, innerHeight * 0.5) : 0)) : box ? Math.max(180, box.left) / innerHeight : innerWidth / innerHeight;
      const theirs = Math.min(2.1, Math.max(1, 1.25 / free) * (tall ? 1.25 : 1));
      return { at: v.at, dist: need / theirs, yaw: v.yaw, pitch: v.pitch, fov: v.fov, min: 3, max: 260, floor: (hall ? hall.floorY : FLOOR) + 0.6 };
    }

    /* ---- words ---- */
    const WHERE = (k) => {
      const p = D.patches[D.nodes.patch[k]], y = D.nodes.y[k], near = (a) => Math.abs(y - a) < 0.7;
      if (p.name === "aft") return D.nodes.r[k] > 3.6 ? L("mép vòm đáy", "the rim of the aft dome") : D.nodes.r[k] < 3.4 && D.nodes.r[k] > 1.3 ? L("vòm đáy, quanh bệ động cơ", "the aft dome round the engine mount") : L("vòm đáy", "the aft dome");
      if (p.name === "com") return L("vòm chung giữa hai bình", "the common dome");
      if (p.name === "fwd") return L("vòm trước", "the forward dome");
      if (p.part === "frame") return L("vành gia cường", "a ring frame");
      if (p.part === "stringer") return L("gân dọc", "a stringer");
      if (near(5.49)) return L("mối nối vòm đáy với thân", "the joint of the aft dome and the barrel");
      if (near(14.64)) return L("mối nối vòm chung", "the joint of the common dome");
      if (near(23.79)) return L("mối nối vòm trước", "the joint of the forward dome");
      if (y < 5.49) return L("váy đuôi", "the aft skirt");
      if (y < 14.64) return L("thân bình ô-xy lỏng", "the oxygen tank wall");
      if (y < 23.79) return L("thân bình mê-tan", "the methane tank wall");
      if (y < 36.6) return L("khoang hàng", "the payload bay wall");
      return L("mũi tàu", "the nose");
    };
    const LOADS = {
      pLOX: L("áp suất bình ô-xy", "oxygen tank pressure"), pCH4: L("áp suất bình mê-tan", "methane tank pressure"), hLOX: L("sức nặng ô-xy lỏng", "weight of the liquid oxygen"), hCH4: L("sức nặng mê-tan lỏng", "weight of the liquid methane"),
      lLOX: L("ô-xy còn lại", "remaining oxygen"), lCH4: L("mê-tan còn lại", "remaining methane"), dry: L("quán tính vỏ tàu", "inertia of the structure"), equip: L("quán tính động cơ, cánh", "inertia of engines and flaps"),
      payload: L("quán tính hàng 100 tấn", "inertia of the 100 t payload"), thrust: L("lực đẩy động cơ", "engine thrust"), drag: L("cản không khí ở mũi", "drag on the nose"), side: L("không khí ép bụng", "air on the belly"), heat: L("nóng lệch bụng – lưng", "uneven heating"), catch: L("chốt của tay bắt", "the catch pins"),
    };
    const NAMES = { fill: L("Thử nạp", "Fill test"), lift: L("Nhấc bệ", "Lift-off"), maxq: L("Max Q", "Max Q"), cut: L("Tắt máy", "Cut-off"), entry: L("Nằm bụng", "Belly first"), catch: L("Tay bắt", "Catch") };

    function partShares(k) {
      const o = R_.o, p = k * COMP, tot = new Float32Array(9), one = new Float32Array(9);
      const parts = [];
      for (const c in R_.L.factor) {
        one.fill(0);
        const w = wallWeights(D.head, o.t), sc = scaleFor(D.head, c, o.mat), ci = D.head.cases.indexOf(c);
        for (let i = 0; i < 3; i++) for (let m = 3; m < 9; m++) one[m] += w[i] * R_.L.factor[c] * sc.s * D.nodal[i][ci][p + m];
        for (let m = 3; m < 9; m++) tot[m] += one[m];
        parts.push([c, one.slice()]);
      }
      const face = vm(tot[3], tot[4], tot[5]) >= vm(tot[6], tot[7], tot[8]) ? 3 : 6, all = bil(tot, face, tot, face) || 1;
      return { tot, face, list: parts.map(([c, q]) => [c, bil(q, face, tot, face) / all]).sort((a, b) => b[1] - a[1]) };
    }

    function read(num) {
      if (!R_) return { big: L("Đang giải…", "Solving…"), why: L("", ""), lines: [] };
      const S = R_.S, F = R_.fail, o = R_.o, both = (vi, en) => L(vi, en);
      const x = (f) => (f >= 60 ? "> 60×" : f < 0.005 ? (ctx.lang() === "vi" ? "đã vượt" : "already past") : num(f, 2) + "×"), mpa = (v) => num(v / 1e6, 0) + " MPa";
      let big, why;
      if (st.study && head.study) {
        const j = head.study.joint, s = head.study.sharp, r = head.study.rounded;
        big = both("Chia lưới mịn hơn: mối nối đứng yên, góc nhọn thì không", "Refine the mesh: the joint settles, a sharp corner never does");
        why = both("Góc trong nhọn tuyệt đối không có ứng suất hữu hạn; máy chỉ trả về con số của cỡ lưới. Góc bo tròn cho một con số thật.", "A perfectly sharp inner corner has no finite stress; the solver only echoes the element size. A rounded corner gives a real number.");
        why.vi += " Nút ghép ba tấm cũng là một góc nhọn, nên đọc con số cách nó 50 mm.";
        why.en += " The node where three walls meet is such a corner too, so read the figure 50 mm from it.";
        const row = (a) => a.map((d) => num(d.peak / 1e6, 0)).join(" → ") + " MPa";
        return { big, why, lines: [
          [both("Phần tử nhỏ nhất ở mối nối", "Smallest element at the joint"), j.map((d) => num(d.h * 1000, 0)).join(" → ") + " mm"],
          [both("Cách mối nối 50 mm, 1 bar", "50 mm from the joint, 1 bar"), j.map((d) => num(d.off / 1e6, 0)).join(" → ") + " MPa"],
          [both("Ngay tại nút ghép ba tấm", "At the three-wall node itself"), row(j)],
          [both("Tấm thử khoét góc nhọn", "Test plate, sharp cut-out"), row(s)],
          [both("Tấm thử góc bo 200 mm", "Test plate, 200 mm radius"), row(r)],
          [both("Cửa khoang hàng ở đây có góc nhọn: đỉnh tại đó bị bỏ qua", "The bay door here has sharp corners: peaks there are ignored"), ""],
        ] };
      }
      const what = F.kind === "buckle" ? both("nhăn", "buckles") : both("rách", "tears");
      const wh = F.k >= 0 ? WHERE(F.k) : L("", "");
      if (st.brk && st.brk.broke) {
        big = both((st.brk.kind === "buckle" ? "Vách nhăn" : "Vách rách") + " ở " + x(st.brk.f) + " tải này", (st.brk.kind === "buckle" ? "The wall buckled" : "The wall tore") + " at " + x(st.brk.f) + " this load");
        why = st.brk.kind === "buckle"
          ? both("Hỏng ở " + wh.vi + ": vách mỏng bị ép thì gập sóng trước khi vật liệu kịp chảy.", "It gave way at " + wh.en + ": a thin squeezed wall folds into waves long before the metal yields.")
          : both("Hỏng ở " + wh.vi + ": ứng suất kéo lớn nhất vượt độ bền đứt của " + (welded(D, st.brk.k) ? "mối hàn" : "vật liệu") + ".", "It gave way at " + wh.en + ": the largest pull passed the strength of the " + (welded(D, st.brk.k) ? "weld." : "material."));
      } else if (F.f < 1) {
        big = both("Thiết kế này " + what.vi + " ngay ở tải này", "This design " + what.en + " at this very load");
        why = both("Chỗ yếu nhất là " + wh.vi + ". Tăng độ dày, đổi vật liệu, hay đổi áp suất rồi xem lại.", "The weakest place is " + wh.en + ". Change the wall, the material or the pressure and look again.");
      } else if (S.yield.f < 1) {
        big = both("Chảy dẻo ở " + WHERE(S.yield.k).vi + ": vỏ sẽ méo vĩnh viễn", "Yield at " + WHERE(S.yield.k).en + ": it will keep a dent");
        why = both("Riêng phần do lực đã vượt giới hạn chảy, nhưng chưa tới độ bền đứt.", "The part carried by the loads alone is past yield, though not yet past the breaking strength.");
      } else if (verdict(S.range.r) !== "elastic" || S.wrinkle) {
        const at = WHERE(S.range.k);
        if (verdict(S.range.r) === "elastic") {
          big = both("Chịu được lực; vỏ bụng nóng có thể gợn sóng", "The loads are carried; the hot belly may ripple");
          why = both("Phần vỏ nóng bị giữ không cho nở nên bị ép. Đó là biến dạng bị ép buộc, không làm sập thân.", "The hot skin is held back from growing, so it is squeezed. That is forced strain; it does not bring the hull down.");
        } else if (verdict(S.range.r) === "once") {
          big = both("Chịu được lực; ở " + at.vi + " chảy nhẹ một lần rồi yên", "The loads are carried; " + at.en + " yields a little once, then settles");
          why = both("Nhiệt và chỗ uốn ở mối nối là biến dạng bị ép buộc: kim loại nhường một chút là đủ. Đó chưa phải là hỏng.", "Heat and the bending at a joint are forced strain: a little give in the metal takes it up. That is not a failure.");
        } else {
          big = both("Chịu được lực, nhưng " + at.vi + " sẽ chảy lại ở mỗi chuyến bay", "The loads are carried, but " + at.en + " would yield again at every flight");
          why = both("Ứng suất dao động quá hai lần giới hạn chảy: chảy tới chảy lui, rồi nứt vì mỏi. Thiết kế này không dùng lại được.", "The stress swings by more than twice yield: it yields back and forth and then cracks from fatigue. This design cannot be flown again and again.");
        }
      } else {
        big = F.kind === "buckle" ? both("Vách sẽ nhăn trước khi rách", "The wall buckles before it tears") : both("Vách sẽ rách trước khi nhăn", "The wall tears before it buckles");
        why = F.kind === "buckle"
          ? both("Ở " + wh.vi + ", sức ép dọc trục đạt giới hạn mất ổn định trước; áp suất bên trong giúp vách căng ra.", "At " + wh.en + " the squeeze along the axis reaches the buckling limit first; pressure inside helps by stretching the wall.")
          : both("Ở " + wh.vi + ", lực kéo trong vách lớn hơn mọi sức ép: áp suất và chỗ nối vòm quyết định.", "At " + wh.en + " the pull in the wall outruns any squeeze: pressure and the dome joints decide.");
      }
      const lines = [];
      if (st.tap >= 0) {
        const q = partShares(st.tap), t = q.tot, f = q.face;
        lines.push([both("Điểm đã chạm", "Tapped point"), WHERE(st.tap)[ctx.lang()]]);
        lines.push([both("Von Mises mặt ngoài / trong", "Von Mises outer / inner face"), num(vm(t[3], t[4], t[5]) / 1e6, 0) + " / " + mpa(vm(t[6], t[7], t[8]))]);
        lines.push([both("Dọc / vòng / cắt, mặt căng hơn", "Along / round / shear, worse face"), num(t[f] / 1e6, 0) + " / " + num(t[f + 1] / 1e6, 0) + " / " + mpa(t[f + 2])]);
        for (const [c, share] of q.list.slice(0, 2)) lines.push([both("Do " + LOADS[c].vi, "From " + LOADS[c].en), num(share * 100, 0) + " %"]);
      }
      const bal = R_.bal, supported = st.moment === "fill" || st.moment === "lift" || st.moment === "maxq";
      const total = { elastic: both("dưới giới hạn chảy", "below yield"), once: both("chảy cục bộ một lần rồi ổn định", "a little local yielding once, then it settles"), every: both("chảy lại ở mỗi chuyến", "would yield again at every flight") }[verdict(S.range.r)];
      lines.push(
        [both("Ứng suất do lực, đỉnh (phần chính)", "From the loads, peak (primary)"), mpa(S.prim.v)],
        [both("Ứng suất do nhiệt, đỉnh", "From heat, peak"), mpa(S.therm.v)],
        [both("Tổng, so với hai lần giới hạn chảy", "Total, against twice yield"), total[ctx.lang()] + " (" + num(S.range.r, 2) + "× " + (ctx.lang() === "vi" ? "chảy" : "yield") + ")"],
        ...(S.wrinkle ? [[both("Nhiệt ép vỏ bụng: có thể gợn sóng nhẹ, tính tuyến tính không theo được sóng ấy", "Heat squeezes the belly skin: it may ripple, which a linear solution cannot follow"), ""]] : []),
        [both("Mượn ý của ASME VIII-2 phần 5, không phải chứng nhận; màng và uốn tách bằng trung bình hai mặt, chỉ ở mối nối vòm", "Idea borrowed from ASME VIII-2 part 5, not a code check; membrane and bending split by averaging the two faces, at dome joints only"), ""],
        [both(st.moment === "fill" ? "Hệ số tải (áp và chất lỏng) đến khi chảy" : "Hệ số tải bay đến khi chảy", st.moment === "fill" ? "Load factor to yield" : "Flight load factor to yield"), x(S.yield.f)],
        [both("… đến khi rách", "… to tearing"), x(S.tear.f)],
        [both("… đến khi nhăn (SP-8007)", "… to buckling (SP-8007)"), x(S.buckle.f)],
        [both(st.raw ? "Đỉnh von Mises (phần tử, thô)" : "Đỉnh von Mises (trung bình nút)", st.raw ? "Peak von Mises (element, raw)" : "Peak von Mises (node average)"), mpa(S.peak.v)],
        [both("Chuyển vị lớn nhất (vẽ phóng " + st.def + "×)", "Largest displacement (drawn " + st.def + "×)"), num(R_.umax * 1000, 1) + " mm"],
        [both("Khối lượng vỏ, vòm, gân", "Mass of shell, domes, stiffeners"), num(R_.L.mass.shell / 1000, 1) + " t"],
        [both("Cân bằng: tổng tải | phản lực gối", "Balance: total load | support reaction"), num(Math.hypot(bal.load[0], bal.load[1]) / 1e6, 2) + " | " + num(Math.hypot(bal.react[0], bal.react[1]) / 1e6, 2) + " MN"],
        [both(supported ? "Lệch nhau" : "Bay tự do, gối giả chỉ nhận", supported ? "Mismatch" : "Free flight, the dummy supports take"), num(bal.residual / 1e3, 0) + " kN / " + num(bal.gross / 1e6, 0) + " MN"],
        [both("Vỏ tính tuyến tính (CalculiX), " + num(D.meta.elements * 2, 0) + " phần tử; quá giới hạn chảy chỉ là ước lượng", "Linear shell solution (CalculiX), " + num(D.meta.elements * 2, 0) + " elements; beyond yield only an estimate"), ""],
      );
      return { big, why, lines };
    }

    /* ---- the station ---- */
    const api = {
      ready, back, expo: EXPO, bloom: 0.004, labels, state: st,
      get dof() { return st.cam === "joint" || st.cam === "break" ? { focus: focusD, range: focusD * 0.22, amount: 0.006 } : null; },
      enter() { inHall(); dirty = true; if (D && !!mem.stringers !== (st.variant === "s1")) swap(); if (!C.MATERIALS.some((m) => m.id === mem.mat && m.role === "shell")) mem.mat = "steel"; },
      leave() { if (st.brk) clearBreak(); if (hall) hall.dim(1); },
      frame(dt, t, view, cam) {
        clock = t;
        const e = eye();
        view(e);
        if (!D) return;
        if (dirty) { dirty = false; solve(); buildArrows(); if (!st.brk) paint(1); }
        if (st.brk) stepBreak(dt);
        const d = cam.position.distanceTo(tmp.set(...e.at));
        focusD = d;
        U.uT.value = still ? 0 : t;
        U.uMesh.value = FX.damp(U.uMesh.value, st.study || d < 34 ? 1 : d < 60 ? 0.45 : 0.22, 4, dt);
        U.uScale.value = FX.damp(U.uScale.value, st.def * (still || st.brk ? 1 : 0.93 + 0.07 * Math.sin(t * 1.5)), 6, dt);
        U.uCut.value = st.cut && !(st.brk) ? 1 : 0;
        const shake = st.brk && st.brk.broke && !still ? Math.exp(-st.brk.since * 3.5) * 0.22 : 0;
        if (shake > 0.002) { cam.position.x += Math.sin(t * 71) * shake; cam.position.y += Math.sin(t * 93) * shake; cam.updateMatrixWorld(true); }
        for (const f of flaps) f.visible = !(U.uCut.value > 0.5 && f.userData.flap === 1 && Math.sin(e.yaw) > 0.3) && st.cam !== "break";
        arrows.visible = !st.brk && !st.study && st.cam !== "joint";
        if (hall) hall.update(still ? 0 : t);
        /* seven labels at most: the worst place first */
        labels.length = 0;
        const S = R_.S;
        if (st.tap >= 0) { labels.push([markAt(st.tap, U.uMark.value), 0.6, L("Điểm đã chạm", "Tapped")]); }
        else U.uMark.value.w = 0;
        if (st.brk && st.brk.broke) labels.push([markAt(st.brk.k), 1.1, st.brk.kind === "buckle" ? L("Mất ổn định (sóng vẽ phóng to)", "Buckled (waves enlarged)") : L("Rách dọc mối hàn", "Torn open")]);
        else if (S.peak.k >= 0 && !st.study) {
          const v = Math.round(S.peak.v / 1e6);
          labels.push([markAt(S.peak.k), 0.5, st.brk ? L("Tải " + st.brk.lam.toFixed(2).replace(".", ",") + "×", "Load " + st.brk.lam.toFixed(2) + "×") : L("Đỉnh " + v + " MPa", "Peak " + v + " MPa")]);
        }
        if (st.study) labels.push([new T.Vector3(R * Math.sin(0.9), 5.49, R * Math.cos(0.9)), 0, L("Mối nối vòm đáy", "Aft dome joint")]);
        if (!st.brk && !st.study && st.cam !== "joint") for (const g of tags) if (!(innerHeight < 500 && g[0].y > 27) && labels.length < (innerHeight < 500 ? 3 : innerWidth < 700 ? 4 : 6)) labels.push(g);
      },
      read,
      legend() {
        if (!R_) return null;
        const v = R_.vmax, f = (a) => String(Math.round(a)), sign = st.show === "s" || st.show === "h";
        if (st.show === "safe") return { title: L("Hệ số an toàn chảy, phần do lực", "Safety on yield, load part"), css: css("safe"), ticks: ["≤ 1", "2", "3", "≥ 4"] };
        if (st.show === "u") return { title: L("Chuyển vị, mm", "Displacement, mm"), css: css("size"), ticks: ["0", f(v * 500), f(v * 1000)] };
        if (sign) return { title: st.show === "s" ? L("Ứng suất dọc, MPa (− nén, + kéo)", "Stress along, MPa (− squeeze, + pull)") : L("Ứng suất vòng, MPa (− nén, + kéo)", "Hoop stress, MPa (− squeeze, + pull)"), css: css("sign"), ticks: ["−" + f(v / 1e6), "0", "+" + f(v / 1e6)] };
        return { title: L("Ứng suất von Mises, MPa", "Von Mises stress, MPa"), css: css("size"), ticks: ["0", f(v / 2e6), "≥ " + f(v / 1e6)] };
      },
      controls() {
        const pick = (label, options, get, set) => ({ type: "opts", label, options, get, set });
        const out = [
          pick(L("Thời điểm bay", "Flight moment"), Object.keys(NAMES).map((k) => [k, NAMES[k]]), () => st.moment, setMoment),
          pick(L("Hiển thị", "Show"), [["vm", L("Von Mises", "Von Mises")], ["s", L("Dọc", "Along")], ["h", L("Vòng", "Round")], ["u", L("Chuyển vị", "Displacement")], ["safe", L("An toàn", "Safety")]], () => st.show, (v) => { st.show = v; refresh(); }),
          { type: "btn", main: true, label: st.brk ? L("Dựng lại", "Rebuild") : L("Phá thử", "Break it"), act: startBreak },
          pick(L("Vật liệu", "Material"), [["steel", L("Thép", "Steel")], ["alli", L("Al-Li", "Al-Li")], ["titanium", L("Titan", "Titanium")], ["carbon", L("Sợi carbon", "Carbon")]], () => mem.mat, (v) => { mem.mat = v; refresh(); }),
          { type: "range", label: L("Độ dày vách", "Wall thickness"), min: 3, max: 5, step: 0.25, get: () => Math.min(5, Math.max(3, mem.t * 1000)), set: (v) => { mem.t = v / 1000; refresh(); }, fmt: (v, num) => num(v, 2) + " mm" },
          { type: "check", label: L("Có gân dọc ở váy và khoang hàng", "Stringers on skirt and bay"), get: () => mem.stringers, set: (v) => { mem.stringers = v; swap(); } },
          { type: "range", label: L("Áp suất bình", "Tank pressure"), min: 0, max: 8, step: 0.5, get: () => mem.p / 1e5, set: (v) => { mem.p = v * 1e5; refresh(); }, fmt: (v, num) => num(v, 1) + " bar" },
        ];
        if (st.moment !== "fill") out.push({ type: "range", label: st.moment === "entry" ? L("Gia tốc lên bụng", "Deceleration on the belly") : L("Gia tốc", "Acceleration"), min: 1, max: 6, step: 0.1, get: () => mem.g, set: (v) => { mem.g = v; refresh(); }, fmt: (v, num) => num(v, 1) + " g" });
        if (st.moment === "entry") out.push({ type: "range", label: L("Vỏ phía bụng nóng tới", "Belly skin heats to"), min: 20, max: 600, step: 20, get: () => st.Tw, set: (v) => { st.Tw = v; refresh(); }, fmt: (v, num) => num(v, 0) + " °C" });
        out.push(
          pick(L("Phóng to biến dạng", "Exaggerate the shape"), [[1, L("Thật", "True")], [30, L("30×", "30×")], [100, L("100×", "100×")]], () => st.def, (v) => { st.def = v; ctx.refresh(); }),
          { type: "check", label: L("Cắt vỏ để thấy các vòm", "Cut the wall open to see the domes"), get: () => st.cut, set: (v) => { st.cut = v; refresh(); } },
          { type: "check", label: L("Số thô của từng phần tử (không lấy trung bình)", "Raw element values (not averaged)"), get: () => st.raw, set: (v) => { st.raw = v; refresh(); } },
          { type: "btn", label: st.study ? L("Đóng kiểm lưới", "Close mesh check") : L("Kiểm lưới", "Mesh check"), act: () => { st.study = !st.study; st.cam = st.study ? "joint" : "full"; st.tap = -1; refresh(); } },
        );
        return out;
      },
      tap(ray) {
        if (!D || st.brk) return false;
        let best = null;
        for (const g of groups) for (const m of g.meshes) {
          const hit = ray.intersectObject(m, false).filter((h) => !(U.uCut.value > 0.5 && D && h.point.x > 0.02 && h.point.z > 0.02 && h.point.y > 0.05 && g !== groups[1]));
          if (hit.length && (!best || hit[0].distance < best.h.distance)) best = { h: hit[0], g };
        }
        if (!best) { if (st.tap < 0) return false; st.tap = -1; ctx.refresh(true); return true; }
        const v = best.h.face.a, g = best.g;
        let k = g.src[v * 4], w = -1;
        const near = [best.h.face.a, best.h.face.b, best.h.face.c];
        for (const q of near) for (let c = 0; c < 4; c++) if (g.wgt[q * 4 + c] > w) { w = g.wgt[q * 4 + c]; k = g.src[q * 4 + c]; }
        st.tap = k; ctx.refresh(true);
        return true;
      },
      onChapter(ch) {
        const f = ch.fea;
        if (!f) return;
        if (st.brk) clearBreak();
        st.study = !!f.study; st.tap = -1;
        st.moment = f.moment || st.moment;
        mem.g = f.g || MOMENTS[st.moment].g;
        if (f.p != null) mem.p = f.p * 1e5;
        st.show = f.show || "vm"; st.cut = f.cut !== false; st.def = f.def || 30;
        st.cam = ch.cam;
        dirty = true; ctx.refresh();
        if (f.brk) setTimeout(() => { if (st.cam === ch.cam && !st.brk) { startBreak(); ctx.refresh(); } }, f.brk);
      },
    };
    let focusD = 50;
    const tmp = new T.Vector3();
    const marks = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    let markI = 0;
    function markAt(k, uni) {
      const v = marks[(markI = (markI + 1) % 3)], s = U.uScale.value, p = k * COMP;
      v.set(D.nodes.pos[k * 3] + s * (R_.fix[p] + R_.grow[p]), D.nodes.pos[k * 3 + 1] + s * (R_.fix[p + 1] + R_.grow[p + 1]), D.nodes.pos[k * 3 + 2] + s * (R_.fix[p + 2] + R_.grow[p + 2]));
      if (uni) uni.set(v.x, v.y, v.z, 1);
      return v;
    }
    async function swap() {
      const want = mem.stringers ? "s1" : "s0";
      if (loading === want) return;
      loading = want;
      try { await use(want); } catch (e) { console.error(e); mem.stringers = st.variant === "s1"; }
      loading = ""; ctx.refresh();
    }
    return api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
