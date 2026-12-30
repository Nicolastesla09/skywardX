/* SKY-229: the airflow station. The flow itself is solved offline (tools/ship/cfd_euler.c, baked by cfd_bake.py into
   data/cfd*.bin); here are the heating of the way home, the walls that take it (pure, tested in node), and the scene:
   the ship flying, the gas as solved, the pressure on its skin. Body frame: y from the aft edge, +z the belly. */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });

  /* ====================================================================== the physics ============================= */
  const Phys = (() => {
    const RN = 1.2, EDGE = 0.8;             // radius of the nose tip and of a rounded flap edge, m (representative)
    const TILE = { d: 0.025, k: 0.1, rho: 200, cp: 1000, eps: 0.85, max: 1873 };   // a silica-fibre tile (representative)
    const CP = { steel: 600, alli: 900, titanium: 560, carbon: 1000, inconel: 460, ceramic: 900, cmc: 900, max: 800, copper: 390, akasha: 900 };
    const MELT = { steel: 1670, alli: 880, titanium: 1930, carbon: 650, inconel: 1610, ceramic: 2900, cmc: 2000, max: 1900, copper: 1350, akasha: 2400 };
    const HINGE = 0.3, CAVITY = 1.3;        // share of the belly heating inside a flap hinge gap; a lost tile's hole (representative)
    const WALLS = ["steel", "alli", "titanium", "carbon"], NOSES = ["ceramic", "cmc", "inconel", "steel"];
    const limit = (C, id) => C.material(id).Tmax + 273;

    const flights = {};
    function flight(C, aoa) {
      return flights[aoa] || (flights[aoa] = C.entry({ aoa }).map((r) => {
        const air = C.air(r[1]);
        return { t: r[0], h: r[1], v: r[2], q: r[4], g: r[5], dyn: r[6], rho: air.rho, T: air.T, M: r[2] / air.a };
      }));
    }
    /* the places that are watched; q(row) is the heat reaching them */
    function spots(C, cfg) {
      const s = Math.pow(Math.sin(cfg.aoa * Math.PI / 180), 1.5);
      const tiles = !!cfg.tiles;
      const list = [
        { id: "nose", name: L("Mũi tàu", "Nose tip"), mat: cfg.nose, tile: false, q: (r) => C.heat(r.rho, r.v, RN) },
        { id: "edge", name: L("Mép cánh", "Flap edge"), mat: cfg.nose, tile: false, q: (r) => C.CYL * C.heat(r.rho, r.v, EDGE) * s },
        { id: "belly", name: L("Bụng tàu", "Belly"), mat: cfg.wall, tile: tiles, q: (r) => r.q },
        { id: "hinge", name: L("Khớp cánh", "Flap hinge"), mat: cfg.wall, tile: false, q: (r) => r.q * (tiles ? HINGE : 1) },
        { id: "lee", name: L("Lưng tàu", "Lee side"), mat: cfg.wall, tile: false, q: (r) => C.CYL * C.heat(r.rho, r.v, C.GEO.R) * C.heatShare(-0.2) },
      ];
      if (cfg.lost && tiles) list.push({ id: "lost", name: L("Chỗ mất gạch", "Lost tile"), mat: cfg.wall, tile: false, q: (r) => r.q * CAVITY });
      return list;
    }
    /* one second steps (split finer) through the whole flight. Bare skin: a thin plate that takes q and radiates it away.
       Under a tile: heat soaks through ten layers of the tile into that plate. Returns the plate and the outer face. */
    function soak(C, rows, spot, t) {
      const m = C.material(spot.mat), eps = spot.tile ? TILE.eps : spot.mat === "ceramic" || spot.mat === "cmc" ? 0.85 : m.eps;
      const skin = new Float32Array(rows.length), face = new Float32Array(rows.length), SB = C.SB;
      const cap = m.rho * (CP[spot.mat] || 700) * t, N = 10, dx = TILE.d / N, cell = TILE.rho * TILE.cp * dx, G = TILE.k / dx;
      let Ts = 300, T = new Float64Array(N).fill(300), Tf = 300;
      for (let i = 0; i < rows.length; i++) {
        const q = spot.q(rows[i]), sub = spot.tile ? 4 : 8, dt = 1 / sub;
        for (let s = 0; s < sub; s++) {
          if (!spot.tile) { Ts = Math.max(220, Ts + (q - eps * SB * (Ts ** 4 - 230 ** 4)) * dt / cap); Tf = Ts; continue; }
          // the face has no store of its own: what comes in is radiated or passed to the first layer
          for (let k = 0; k < 4; k++) Tf -= (eps * SB * Tf ** 4 + 2 * G * (Tf - T[0]) - q) / (4 * eps * SB * Tf ** 3 + 2 * G);
          let prev = 2 * G * (Tf - T[0]);
          for (let j = 0; j < N; j++) {
            const next = j < N - 1 ? G * (T[j] - T[j + 1]) : 2 * G * (T[j] - Ts);
            T[j] += (prev - next) * dt / cell; prev = next;
          }
          Ts += prev * dt / cap;
        }
        skin[i] = Ts; face[i] = Tf;
      }
      return { skin, face };
    }
    /* cfg { aoa, wall, nose, tiles, lost, t (wall thickness, m) } */
    function report(C, cfg) {
      const rows = flight(C, cfg.aoa), list = spots(C, cfg).map((spot) => {
        const r = soak(C, rows, spot, spot.id === "nose" || spot.id === "edge" ? 0.006 : cfg.t);
        const max = limit(C, spot.mat);
        let fail = null, peak = 0, peakFace = 0;
        for (let i = 0; i < rows.length; i++) {
          peak = Math.max(peak, r.skin[i]); peakFace = Math.max(peakFace, r.face[i]);
          if (!fail && r.skin[i] > max) fail = { i, how: "weak", mat: spot.mat };
          if (!fail && spot.tile && r.face[i] > TILE.max) fail = { i, how: "tile", mat: "ceramic" };
        }
        if (fail) Object.assign(fail, { t: rows[fail.i].t, h: rows[fail.i].h, v: rows[fail.i].v, M: rows[fail.i].M, melts: peak > MELT[spot.mat] });
        return { id: spot.id, name: spot.name, mat: spot.mat, tile: spot.tile, skin: r.skin, face: r.face, peak, peakFace, max, fail };
      });
      let first = null;
      for (const s of list) if (s.fail && (!first || s.fail.t < first.fail.t)) first = s;
      let peakQ = 0, peakG = 0, heatLoad = 0;
      for (const r of rows) { peakQ = Math.max(peakQ, r.q); peakG = Math.max(peakG, r.g); heatLoad += r.q; }
      return { rows, spots: list, first, peakQ, peakG, heatLoad };
    }
    /* the climb: a representative ascent through three solved points */
    const CLIMB = [[0.7, 4500], [0.85, 6000], [1.4, 12000], [3, 30000]];
    function climb(C, M) {
      let i = 0; while (i < CLIMB.length - 2 && M > CLIMB[i + 1][0]) i++;
      const [a, b] = [CLIMB[i], CLIMB[i + 1]], f = Math.min(1, Math.max(0, (M - a[0]) / (b[0] - a[0]))), h = a[1] + (b[1] - a[1]) * f;
      const air = C.air(h), p = air.rho * 287.05 * air.T;
      return { M, h, v: M * air.a, T: air.T, p, rho: air.rho, dyn: 0.7 * p * M * M, T0: air.T * (1 + 0.2 * M * M), Tr: air.T * (1 + 0.85 * 0.2 * M * M) };
    }
    return { RN, EDGE, TILE, CP, MELT, HINGE, CAVITY, WALLS, NOSES, CLIMB, limit, flight, spots, soak, report, climb };
  })();

  if (typeof module === "object" && module.exports) { module.exports = Phys; return; }
  root.ShipCfd = Phys;
  if (!root.ShipStations) return;

  /* ====================================================================== the scene =============================== */
  const FLAPS = { aft: [[4.4, 1.0], [9.1, 1.7], [9.1, 5.4], [4.4, 9.4]], fore: [[4.3, 38.3], [7.45, 38.7], [6.4, 41.5], [3.0, 44.5]] };
  const MID = 24;                       // the point of the ship that stays at the origin of the picture
  const LOST = { y: 27, th: 0.42 };     // where the tile is missing
  const HOLE = 0.6;                     // half width of the missing tile as drawn, m: larger than a real one so that it can be seen

  const NOISE3 = `uniform sampler3D uN;
    float nz(vec3 p){ return texture(uN, p).r; }
    float fbm(vec3 p){ return texture(uN, p).r * .58 + texture(uN, p * 2.13 + .31).r * .28 + texture(uN, p * 4.37 + .73).r * .14; }
    float dith(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;

  /* what is around the ship, seen along d (world: x the way it flies, y away from the Earth). Used by the backdrop and,
     blurred by hand, by the mirror-like steel. */
  const SKY = `uniform float uPhase, uH, uSch, uT, uDusk;
    vec3 sky(vec3 d, float detail){
      if (uSch > .5) { float r = length(d.xy - vec2(.0, .02)); return vec3(.23, .235, .24) * (1.08 - .42 * smoothstep(.1, .75, r)); }
      float dip = acos(6371. / (6371. + max(uH, .5))) * (uPhase > .5 ? 1.45 : 1.);
      float el = asin(clamp(d.y, -1., 1.)), az = atan(d.x, -d.z), over = el + dip;
      vec3 sun = normalize(vec3(.94, -.085, -.33));
      float s = max(dot(d, sun), 0.);
      vec3 col;
      if (uPhase > .5) {
        /* high up, the sun just at the rim */
        float air = exp(-max(over, 0.) / .022), high = exp(-max(over, 0.) / .12);
        col = vec3(.0008, .0012, .0028) + vec3(.012, .055, .19) * high * .55 + vec3(.05, .24, .75) * air * air + vec3(.45, .72, 1.) * exp(-max(over, 0.) / .0045) * .5;
        col += (vec3(1., .42, .12) * pow(s, 90.) * .9 + vec3(1., .8, .55) * pow(s, 1600.) * 6.) * smoothstep(-.004, .01, over) * uDusk;
        col += vec3(.55, .17, .05) * pow(max(dot(normalize(d.xz), normalize(sun.xz)), 0.), 14.) * exp(-abs(over - .008) / .013) * uDusk;
        if (over < 0.) {
          float t = 1. / max(-d.y, .02); vec2 g = d.xz * t; g.x += uT * .006;
          float c = detail > .5 ? fbm(vec3(g * .085, .3)) * .65 + fbm(vec3(g * .34 + fbm(vec3(g * .12, .7)), .9)) * .35 : .5;
          float cl = smoothstep(.47, .68, c);
          vec3 sea = vec3(.0022, .0068, .019), cloud = vec3(.035, .05, .082) * (.6 + .8 * smoothstep(.55, .75, c));
          cloud += vec3(.20, .075, .03) * pow(max(dot(normalize(d.xz), normalize(sun.xz)), 0.), 6.) * uDusk;
          col = mix(sea, cloud, cl);
          float haze = exp(over / .045); col = mix(col, vec3(.028, .10, .30), haze * .85) + vec3(.10, .32, .8) * exp(over / .009) * .55;
        }
      } else {
        /* the climb in daylight */
        float u = clamp(over, 0., 1.6), thin = exp(-uH / 16.);
        vec3 zen = mix(vec3(.004, .012, .05), vec3(.05, .17, .46), thin), hor = mix(vec3(.10, .22, .46), vec3(.46, .60, .76), thin);
        col = mix(hor, zen, pow(smoothstep(0., .9, u), .55));
        col += vec3(1., .9, .75) * pow(max(dot(d, normalize(vec3(-.55, .5, .66))), 0.), 500.) * 5.;
        if (over < 0.) {
          float t = 1. / max(-d.y, .02); vec2 g = d.xz * t;
          float c = detail > .5 ? fbm(vec3(g * .11, .2 + uT * .001)) : .5;
          col = mix(vec3(.035, .075, .13), vec3(.55, .6, .66), smoothstep(.46, .7, c));
          col = mix(col, hor, exp(over / .09));
        }
      }
      return col;
    }`;

  function build(kit) {
    const { T, K, C, ctx } = kit, mem = kit.mem;
    const U = (v) => ({ value: v }), V3 = (x, y, z) => new T.Vector3(x, y, z);
    const low = ctx.low || K.tier === 0;
    const reduced = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const noise = K.noiseBlock();
    const S = { phase: "entry", pos: 0.34, cpos: 0.5, aoa: 65, nose: "ceramic", tiles: true, lost: false, view: "photo", play: false, probe: null };
    if (!Phys.WALLS.includes(mem.mat)) S.wallNote = true;
    const wall = () => (Phys.WALLS.includes(mem.mat) ? mem.mat : "steel");

    let rep = null, repKey = "";
    const report = () => {
      const k = [S.aoa, wall(), S.nose, S.tiles, S.lost, mem.t].join();
      if (k !== repKey) { repKey = k; rep = Phys.report(C, { aoa: S.aoa, wall: wall(), nose: S.nose, tiles: S.tiles, lost: S.lost, t: mem.t }); }
      return rep;
    };
    /* where the bar stands: entry from 100 km down to 30 km, climb from Mach 0.7 to 3 */
    const rowAt = () => {
      const rows = report().rows;
      let a = 0; while (a < rows.length - 1 && rows[a].h > 95e3) a++;
      let b = rows.length - 1; while (b > a && rows[b].h < 33e3) b--;
      const i = Math.round(a + (b - a) * S.pos);
      return Object.assign({ i }, rows[i]);
    };
    const mach = () => 0.7 * Math.pow(3 / 0.7, S.cpos);

    /* ---------------------------------------------------------------- baked cases ---------------------------------- */
    let meta = null;
    const cases = new Map();
    async function unpack(buf) {
      const b = new Uint8Array(buf);
      if (b[0] !== 31 || b[1] !== 139) return b;
      return new Uint8Array(await new root.Response(new root.Blob([b]).stream().pipeThrough(new root.DecompressionStream("gzip"))).arrayBuffer());
    }
    function load(id) {
      let c = cases.get(id);
      if (c) { c.used = performance.now(); return c; }
      const info = meta.cases[id];
      c = { id, info, ok: false, used: performance.now() };
      cases.set(id, c);
      c.ready = kit.bin(info.file).then(unpack).then((b) => {
        const [nx, ny, nz] = info.size;
        const n = nx * ny * nz, v = new Uint8Array(n * 4);                    // stored channel after channel
        for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) v[i * 4 + k] = b[k * n + i];
        const t = new T.Data3DTexture(v, nx, ny, nz);
        t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
        c.tex = t;
        c.surf = new Int16Array(b.slice(info.surfAt, info.linesAt).buffer);
        c.lines = new Int16Array(b.slice(info.linesAt, info.speedAt).buffer);
        c.speed = b.slice(info.speedAt, info.speedAt + info.nLines * info.nPoints);
        c.ok = true;
        K.touch();
        // keep a phone's memory small: only the last few stay
        const old = [...cases.values()].filter((x) => x.ok && x !== c).sort((a, z) => z.used - a.used).slice(2);
        for (const x of old) { x.tex.dispose(); cases.delete(x.id); }
      }).catch((e) => { console.warn("cfd " + id + ": " + e.message); cases.delete(id); });
      return c;
    }
    function wanted() {
      if (S.phase === "climb") { const M = mach(); return M < 1.09 ? "climb-085" : M < 2.05 ? "climb-140" : "climb-300"; }
      if (S.aoa !== 65) return S.aoa === 40 ? "entry-a40" : "entry-a90";
      const M = rowAt().M;
      return M > 17 ? "entry-22" : M > 8.5 ? "entry-12" : "entry-06";
    }

    /* ---------------------------------------------------------------- the hull ------------------------------------- */
    const ship = new T.Group(); ship.matrixAutoUpdate = false;
    const H = {
      uN: U(noise), uT: U(0), uMode: U(0), uPhase: U(1), uH: U(70), uSch: U(0), uDusk: U(1), uCam: U(V3()), uM: U(new T.Matrix3()),
      uSun: U(V3()), uWind: U(V3()), uPlasma: U(0), uQ: U(1), uCpRef: U(1), uTiles: U(1), uNoseMat: U(0), uLost: U(0), uEps: U(0.8), uAoa: U(0.9),
      uProbe: U(V3(0, -99, 0)),
    };
    const RAMP = `vec3 ramp(float x){ x = clamp(x, 0., 1.);
      vec3 a = vec3(.008, .018, .09), b = vec3(.02, .22, .42), c = vec3(.04, .52, .27), d = vec3(.80, .60, .03), e = vec3(.78, .10, .012), f = vec3(1., .82, .72);
      return x < .2 ? mix(a, b, x * 5.) : x < .4 ? mix(b, c, x * 5. - 1.) : x < .62 ? mix(c, d, (x - .4) / .22) : x < .84 ? mix(d, e, (x - .62) / .22) : mix(e, f, (x - .84) / .16); }`;
    const hullMat = K.mat({
      uniforms: H, side: T.DoubleSide,
      vertexShader: `in float aCp, aK; in vec2 aUv; out vec3 p, n, wn, wp; out float cp, kk; out vec2 uvv; uniform mat3 uM;
        void main(){ p = position; n = normal; cp = aCp; kk = aK; uvv = aUv; vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; wn = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: NOISE3 + SKY + RAMP + `
        in vec3 p, n, wn, wp; in float cp, kk; in vec2 uvv; out vec4 o;
        uniform int uMode; uniform vec3 uSun, uWind, uProbe; uniform float uPlasma, uQ, uCpRef, uTiles, uNoseMat, uLost, uEps, uAoa; uniform mat3 uM;
        vec3 hot(float T){ float t = clamp(T, 800., 4000.) / 100.; float g = clamp((99.47 * log(t) - 161.12) / 255., 0., 1.), b = t <= 19. ? 0. : clamp((138.52 * log(t - 10.) - 305.04) / 255., 0., 1.); return pow(vec3(1., g, b), vec3(2.2)); }
        /* hexagonal tiles: distance to the edge of the cell and a number for the cell */
        vec3 hex(vec2 q){ vec2 r = vec2(1., 1.7320508), h = r * .5, a = mod(q, r) - h, b = mod(q - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; vec2 id = q - g; vec2 ag = abs(g); float e = .5 - max(ag.x, dot(ag, normalize(r))); return vec3(e, fract(sin(dot(floor(id * 2. + .5), vec2(12.9898, 78.233))) * 43758.5453), 0.); }
        void main(){
          vec3 N = normalize(wn), V = normalize(cameraPosition - wp); if (dot(N, V) < 0.) N = -N;
          vec3 nb = normalize(n);
          float part = uvv.y;                                   /* 0 hull, 1 flap, 2 engines and base */
          float th = atan(abs(p.x), p.z), arc = 4.5 * th;
          float windward = part > .5 && part < 1.5 ? smoothstep(-.1, .1, nb.z) : smoothstep(1.78, 1.70, th);
          if (part > 1.5) windward = 0.;
          float cap = smoothstep(43.6, 43.75, p.y);
          float tile = max(windward, cap) * uTiles * (part > 1.5 ? 0. : 1.);
          if (cap > .5 && uNoseMat > 1.5) tile = 0.;
          /* heat reaching this point: from the solved pressure, with the sharper parts taking more */
          float press = max(cp, 0.) / uCpRef;
          float q = uQ * max(sqrt(press) * kk, .03 + .03 * smoothstep(-.6, .6, dot(nb, uWind)));
          float eps = tile > .5 ? .85 : uEps;
          float Tw = pow(q / (eps * 5.67e-8) + pow(230., 4.), .25);
          vec3 col;
          if (uSch > .5) { float rim = pow(1. - abs(dot(N, V)), 3.); col = vec3(.006) + vec3(.035) * rim; o = vec4(col, 1.); return; }
          if (uMode == 1) col = ramp(uPhase > .5 ? (cp + .25) / 2.1 : (cp + .5) / 1.5);
          else if (uMode == 2) col = ramp(sqrt(q / 500000.));
          else if (uMode == 3) col = ramp((Tw - 300.) / 1600.);
          if (uMode > 0) {
            float light = .35 + .65 * max(dot(N, normalize(vec3(.3, .7, .65))), 0.) + .15 * (1. - abs(dot(N, V)));
            col *= light * .9;
            float seam = smoothstep(.035, .0, abs(fract(p.y / 1.83 + .5) - .5) * 1.83); col *= 1. - .25 * seam;
          } else {
            vec3 sunc = uPhase > .5 ? vec3(1., .66, .42) * 3.0 * uDusk : vec3(1., .93, .82) * 2.6;
            vec3 nn = N; float rough, spec; vec3 alb;
            vec3 hx = hex((part > .5 ? p.xy : vec2(arc, p.y)) / .34);
            float far = smoothstep(.02, .10, fwidth(p.y) );
            if (tile > .5) {
              float gap = mix(smoothstep(.015, .06, hx.x), .85, far);
              alb = vec3(.012, .0125, .014) * (.55 + .9 * mix(hx.y, .5, far)) * mix(.35, 1., gap);
              alb *= .8 + .45 * fbm(p * .11);
              rough = .55; spec = .045;
            } else {
              /* thin steel: rolled rings, weld beads, a little oil-canning, fine brushing */
              vec3 dn = vec3(nz(p * .13 + .2), nz(p * .13 + .5), nz(p * .13 + .8)) - .5;
              float ring = fract(p.y / 1.83 + .5) - .5;
              float bead = exp(-pow(ring * 1.83 / .045, 2.));
              nn = normalize(N + dn * .16 + uM * vec3(0., 1., 0.) * sin(ring * 6.2832) * .012 + uM * vec3(0., sign(ring) * bead * .25, 0.));
              float brush = nz(vec3(p.x * .9, p.y * .06, p.z * .9));
              alb = vec3(.42, .43, .45) * (.82 + .36 * brush) * (1. - .25 * bead);
              rough = .3; spec = 1.;
              if (part > 1.5) { alb = vec3(.05, .045, .04); spec = .6; }
            }
            float ndv = max(dot(nn, V), 0.);
            float face = clamp(dot(N, uWind) * .65 + .35, 0., 1.);
            if (uPhase > .5) {
              /* night side: no daylight. A thin rim from the plasma and from the Earth, and what the wall shines itself */
              float edge = pow(1. - ndv, 3.5);
              float lee = 1. - smoothstep(.1, .55, face);
              col = alb * (tile > .5 ? vec3(.10, .05, .045) : vec3(.022, .020, .028));
              col += vec3(1., .26, .20) * uPlasma * edge * (.05 + .45 * face);
              col += vec3(.05, .17, .55) * edge * smoothstep(.1, -.7, N.y) * .5 * lee;
              vec3 R = reflect(-V, nn);
              if (tile < .5) col += sky(normalize(R), 0.) * .05 + vec3(.9, .35, .3) * uPlasma * .035 * pow(max(dot(R, uWind), 0.), 3.);
              /* incandescence by the wall temperature: dull red, then orange */
              float glow = pow(clamp((Tw - 800.) / 800., 0., 1.3), 2.4);
              float patchy = .7 + .6 * fbm(p * .35 + vec3(0., uT * .02, 0.));
              float gap = tile > .5 ? mix(mix(.25, 1., smoothstep(.01, .07, hx.x)), .86, far) : 1.;
              col += hot(Tw) * glow * (tile > .5 ? .62 * patchy * gap * mix(.55 + .9 * hx.y, 1., far) : .28);
            } else {
            float nl = max(dot(nn, uSun), 0.);
            vec3 R = reflect(-V, nn);
            vec3 up = sky(normalize(vec3(R.x, R.y * .8 + .05, R.z)), 0.);
            vec3 soft = sky(normalize(R + vec3(0., .12, 0.)), 0.);
            vec3 env = mix(up, soft, .5);
            vec3 amb = mix(uPhase > .5 ? vec3(.018, .045, .10) : vec3(.14, .17, .22), uPhase > .5 ? vec3(.006, .009, .02) : vec3(.16, .26, .48), N.y * .5 + .5);
            /* the glowing gas on the windward side lights what faces it */
            vec3 plasma = vec3(1., .30, .24) * uPlasma * (.25 + 1.1 * sqrt(clamp(press, 0., 1.4))) * face;
            float graze = pow(1. - ndv, 2.);
            float h = pow(max(dot(nn, normalize(uSun + V)), 0.), rough > .4 ? 24. : 110.);
            if (tile > .5) {
              col = alb * (sunc * nl + amb * 4. + plasma * 2.4) + sunc * h * spec * nl + env * (.03 + .25 * pow(1. - ndv, 5.)) + plasma * graze * .07;
            } else {
              vec3 F = alb + (1. - alb) * pow(1. - ndv, 5.);
              col = F * env * spec * 1.25 + alb * (sunc * nl * .14 + amb * 1.3) + sunc * h * F * nl * 2.2 * spec + plasma * F * (.35 + .5 * graze);
            }
            /* incandescence: a wall above about 900 K shines by itself */
            float glow = pow(clamp((Tw - 850.) / 900., 0., 1.4), 3.);
            float patchy = .7 + .6 * fbm(p * .35 + vec3(0., uT * .02, 0.));
            col += hot(Tw) * glow * (tile > .5 ? 1.5 * patchy * mix(.6 + .8 * hx.y, 1., far) : .8);
            }
            if (uLost > .5 && part < .5 && p.x < 0.) {
              vec2 d = vec2(arc - ${(4.5 * LOST.th).toFixed(3)}, p.y - ${LOST.y.toFixed(2)}), ad = abs(d);
              float m = max(ad.x, dot(ad, vec2(.5, .8660254))) - ${HOLE.toFixed(2)}, w = max(fwidth(m), .004);
              float Tb = pow(uQ * 1.3 / (.8 * 5.67e-8), .25), heat = clamp((Tb - 750.) / 700., 0., 1.4);
              col += vec3(1., .20, .03) * exp(-max(m, 0.) * 3.2) * heat * .55 * smoothstep(-w, .06 + w, m);
              /* bare steel at the bottom of the socket: a weld bead across it, the wall of the socket in shade */
              vec3 steel = mix(vec3(1., .30, .045), vec3(1., .66, .22), smoothstep(0., -.5, m)) * heat * 1.9 * (.85 + .3 * nz(p * 1.7));
              steel *= 1. - .35 * exp(-pow((d.y - .12) / .035, 2.));
              steel *= .25 + .75 * smoothstep(0., -.11, m + .05 * clamp(d.y / ${HOLE.toFixed(2)}, -1., 1.));
              col = mix(col, steel, smoothstep(w, -w, m));
              col = mix(col, vec3(.004), smoothstep(.035 + w, .035 - w, abs(m - .025)));
            }
          }
          float pr = length(p - uProbe); col += vec3(.8, .9, 1.) * smoothstep(.09, .02, abs(pr - .55));
          o = vec4(col, 1.);
        }`,
    });

    /* geometry with (y, angle) or (span, chord, face) remembered so that the solved pressure can be laid on */
    function geo(rows, cols, point, part, sample) {
      const P = [], N = [], uv = [], k = [], smp = [], idx = [];
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
        const q = point(i / rows, j / cols);
        P.push(...q.p); N.push(...q.n); uv.push(j / cols, part); k.push(q.k); smp.push(sample(q, i / rows, j / cols));
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const a = i * (cols + 1) + j, b = a + cols + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
      const g = new T.BufferGeometry();
      const F = (arr, n) => new T.BufferAttribute(new Float32Array(arr), n);
      g.setAttribute("position", F(P, 3)); g.setAttribute("normal", F(N, 3)); g.setAttribute("aUv", F(uv, 2)); g.setAttribute("aK", F(k, 1));
      g.setAttribute("aCp", F(new Array(k.length).fill(0), 1)); g.setIndex(idx);
      g.userData.sample = smp;
      return g;
    }
    const rad = (y) => C.radius(y);
    const hullGeo = geo(low ? 120 : 200, low ? 72 : 128, (u, v) => {
      const y = u < 0.7 ? u / 0.7 * C.GEO.noseY : C.GEO.noseY + (C.GEO.L - C.GEO.noseY) * Math.sin((u - 0.7) / 0.3 * Math.PI / 2);
      const th = v * Math.PI * 2, r = rad(y), dr = (rad(Math.min(y + 0.04, 49.999)) - rad(Math.max(y - 0.04, 0))) / 0.08;
      const n = V3(Math.sin(th), -dr, Math.cos(th)).normalize();
      // how much sharper than the cylinder: the nose tip
      const k = y > 44 ? 1 + (Math.sqrt(C.GEO.R / Phys.RN) - 1) * Math.pow((y - 44) / 6, 1.6) : 1;
      return { p: [r * Math.sin(th), y, r * Math.cos(th)], n: [n.x, n.y, n.z], k, y, th };
    }, 0, (q) => ({ hull: true, y: q.y, th: q.th > Math.PI ? 2 * Math.PI - q.th : q.th }));
    const parts = [hullGeo];
    for (const name of ["aft", "fore"]) {
      const [a, b, c, d] = FLAPS[name];
      const at = (u, v) => {
        const x = (a[0] * (1 - v) + d[0] * v) * (1 - u) + (b[0] * (1 - v) + c[0] * v) * u, y = (a[1] * (1 - v) + d[1] * v) * (1 - u) + (b[1] * (1 - v) + c[1] * v) * u;
        return [Math.max(x, rad(y) - 0.3), y];
      };
      for (const side of [1, -1]) {
        for (const face of [1, -1]) parts.push(geo(10, 26, (u, v) => {
          const [x, y] = at(u, v);
          return { p: [side * x, y, face * 0.17], n: [0, 0, face], k: 1 + 0.6 * Math.pow(u, 8), u, v };
        }, 1, (q) => ({ flap: name, face, u: q.u, v: q.v })));
        /* the rounded rim: leading tip, outer edge and the two ends */
        const rim = [];
        for (let i = 0; i <= 20; i++) rim.push([0 + i / 20, 0]);
        for (let i = 1; i <= 26; i++) rim.push([1, i / 26]);
        for (let i = 1; i <= 20; i++) rim.push([1 - i / 20, 1]);
        parts.push(geo(rim.length - 1, 8, (s, w) => {
          const i = Math.round(s * (rim.length - 1)), [u, v] = rim[i], [x, y] = at(u, v);
          const [x0, y0] = at(...rim[Math.max(0, i - 1)]), [x1, y1] = at(...rim[Math.min(rim.length - 1, i + 1)]);
          let tx = x1 - x0, ty = y1 - y0; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
          let ox = ty, oy = -tx; if (ox * (x - 5.5) + oy * (y - (name === "aft" ? 4.5 : 41)) < 0) { ox = -ox; oy = -oy; }
          const f = w * Math.PI, ca = Math.cos(f), sa = Math.sin(f);
          return { p: [side * (x + ox * sa * 0.17), y + oy * sa * 0.17, ca * 0.17], n: [side * ox * sa, oy * sa, ca], k: Math.sqrt(C.GEO.R / Phys.EDGE) * (0.6 + 0.4 * sa), u, v, face: ca >= 0 ? 1 : -1 };
        }, 1, (q) => ({ flap: name, face: q.face, u: q.u, v: q.v })));
      }
    }
    for (const g of parts) ship.add(new T.Mesh(g, hullMat));
    /* the aft skirt's closing plate and six nozzles */
    const still = (g, part) => {
      const n = g.attributes.position.count;
      g.setAttribute("aUv", new T.BufferAttribute(new Float32Array(Array.from({ length: n * 2 }, (_, i) => (i % 2 ? part : 0))), 2));
      g.setAttribute("aK", new T.BufferAttribute(new Float32Array(n).fill(0.3), 1));
      g.setAttribute("aCp", new T.BufferAttribute(new Float32Array(n), 1));
      return new T.Mesh(g, hullMat);
    };
    { const d = new T.CircleGeometry(4.45, 48); d.rotateX(Math.PI / 2); d.translate(0, 0.5, 0); ship.add(still(d, 2)); }
    const E = C.GEO.engines;
    for (const [e, turn, len] of [[E.sea, 0, 1.8], [E.vac, Math.PI / 3, 2.6]]) for (let i = 0; i < e.n; i++) {
      const a = turn + i * 2 * Math.PI / e.n, prof = [];
      for (let k = 0; k <= 12; k++) { const u = k / 12; prof.push(new T.Vector2(e.exit / 2 * (0.32 + 0.68 * Math.sqrt(u)), len * (1 - u))); }
      const g = new T.LatheGeometry(prof, 32); g.translate(e.ring * Math.sin(a), 0.5 - len * 0.78, e.ring * Math.cos(a)); ship.add(still(g, 2));
    }

    function paint(c) {
      const { info, surf } = c, [ny, nt] = info.hull, [nu, nv] = info.flap, v = (i) => surf[i] / 8000;
      const bil = (base, cols, x, y, nx, nyy) => {
        const i = Math.min(nx - 2, Math.max(0, Math.floor(x))), j = Math.min(nyy - 2, Math.max(0, Math.floor(y))), fx = Math.min(1, Math.max(0, x - i)), fy = Math.min(1, Math.max(0, y - j));
        return (v(base + j * cols + i) * (1 - fx) + v(base + j * cols + i + 1) * fx) * (1 - fy) + (v(base + (j + 1) * cols + i) * (1 - fx) + v(base + (j + 1) * cols + i + 1) * fx) * fy;
      };
      for (const g of parts) {
        const a = g.attributes.aCp, list = g.userData.sample;
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          if (s.hull) a.array[i] = bil(0, nt, s.th / Math.PI * (nt - 1), (s.y - 0.02) / 49.58 * (ny - 1), nt, ny);
          else {
            const base = ny * nt + ((s.flap === "fore" ? 2 : 0) + (s.face > 0 ? 0 : 1)) * nu * nv;
            a.array[i] = bil(base, nu, s.u / 0.97 * (nu - 1), (s.v - 0.02) / 0.96 * (nv - 1), nu, nv);
          }
        }
        a.needsUpdate = true;
      }
      // the belly in the middle of the ship: what the flight's heat figure refers to
      H.uCpRef.value = Math.max(0.05, bil(0, nt, 0, 25 / 49.58 * (ny - 1), nt, ny));
    }

    /* ---------------------------------------------------------------- the gas -------------------------------------- */
    const G = {
      uN: U(noise), uV: U(null), uV2: U(null), uT: U(0), uJit: U(0), uCam: U(V3()), uLo: U(V3()), uHi: U(V3()), uMin: U(V3()), uMax: U(V3()),
      uFlow: U(V3(0, -1, 0)), uGain: U(1), uSch: U(0), uKnife: U(V3(0.55, 0.835, 0)), uSteps: U(low ? 56 : K.tier === 2 ? 160 : 90), uMode: U(0), uTgas: U(0), uVap: U(1), uSun: U(V3(0, 0, 1)), uFade: U(1),
    };
    const gasMat = K.mat({
      uniforms: G, side: T.BackSide, transparent: true, depthWrite: false, depthTest: false,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: "out vec3 p; void main(){ p = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }",
      fragmentShader: NOISE3 + `
        in vec3 p; out vec4 o; uniform sampler3D uV; uniform vec3 uCam, uLo, uHi, uMin, uMax, uFlow, uKnife, uSun; uniform float uT, uJit, uGain, uSch, uVap, uFade, uTgas; uniform int uSteps, uMode;
        float radius(float y){ if (y <= 36.6) return 4.5; float s = clamp((y - 36.6) / 13.4, 0., 1.); return 4.5 * pow(max(0., 1. - pow(s, 1.9)), .72); }
        float quad(vec2 q, vec2 a, vec2 b, vec2 c, vec2 d){ vec2 v[4] = vec2[4](a, b, c, d); float m = 1e9; float in_ = 1.;
          for (int i = 0; i < 4; i++) { vec2 e = v[(i + 1) % 4] - v[i], w = q - v[i]; m = min(m, length(w - e * clamp(dot(w, e) / dot(e, e), 0., 1.))); if (e.x * w.y - e.y * w.x < 0.) in_ = 0.; }
          return in_ > .5 ? -m : m; }
        float body(vec3 q){
          float d = max(length(q.xz) - radius(q.y), max(-q.y, q.y - 50.));
          vec2 f = vec2(abs(q.x), q.y);
          float a = min(quad(f, vec2(4.2, 1.), vec2(9.25, 1.6), vec2(9.25, 5.5), vec2(4.2, 9.6)), quad(f, vec2(4.1, 38.2), vec2(7.6, 38.6), vec2(6.5, 41.6), vec2(2.9, 44.7)));
          return min(d, max(a, abs(q.z) - .19));
        }
        /* r: density over free density, g: temperature K, b: vapour or speed */
        vec3 gas(vec3 q){
          vec3 m = vec3(abs(q.x), q.y, q.z), u = (m - uLo) / (uHi - uLo);
          if (any(lessThan(u, vec3(0.))) || any(greaterThan(u, vec3(1.)))) return vec3(1., 250., uSch > .5 || uMode == 4 ? 0. : 1.);
          vec4 t = texture(uV, u);
          vec3 r = vec3(exp2((t.r * 65280. + t.g * 255.) / 65535. * 9. - 4.), t.b * t.b * 12000., t.a);
          vec3 e3 = min(u, 1. - u); float fade = smoothstep(0., .06, min(min(e3.y, e3.z), 1. - u.x));
          return mix(vec3(1., 250., uSch > .5 || uMode == 4 ? 0. : 1.), r, fade);
        }
        void main(){
          vec3 rd = normalize(p - uCam), ro = uCam, inv = 1. / rd;
          vec3 a = (uMin - ro) * inv, b = (uMax - ro) * inv, lo = min(a, b), hi = max(a, b);
          float t0 = max(max(max(lo.x, lo.y), lo.z), 0.), t1 = min(min(hi.x, hi.y), hi.z); if (t1 <= t0) discard;
          /* where the ray meets the ship: found once, so that the march itself need not ask at every step */
          float th = t0;
          for (int i = 0; i < 40; i++) { float d = body(ro + rd * th); if (d < .03) { t1 = min(t1, th); break; } th += max(d * .9, .03); if (th > t1) break; }
          if (t1 <= t0) discard;
          float ds = max((t1 - t0) / float(uSteps), .22);
          float j = fract(dith(gl_FragCoord.xy) + uJit);
          float t = t0 + ds * j; vec3 col = vec3(0.); float tr = 1., sch = 0., sq = 0.;
          for (int i = 0; i < 240; i++) {
            if (t >= t1 || tr < .02) break;
            vec3 q = ro + rd * t;
            /* short steps only close round the hull, where the layer is thin */
            float near = max(length(q.xz) - 4.5, max(-q.y, q.y - 50.));
            float h = min(clamp(near * .5, .22, ds), t1 - t);
            if (uSch > .5) {
              /* knife-edge schlieren: the slope of density across the knife, summed along the light */
              float up = gas(q + uKnife * .22).x, dn = gas(q - uKnife * .22).x;
              float win = smoothstep(uHi.x * .93, uHi.x * .66, abs(q.x)) * smoothstep(uLo.y + 3., uLo.y + 16., q.y) * smoothstep(uHi.y - 2., uHi.y - 9., q.y)
                        * smoothstep(uLo.z + 1., uLo.z + 7., q.z) * smoothstep(uHi.z - 1., uHi.z - 7., q.z);
              float v = (up - dn) * h * win * 1.45; sch += v; sq += abs(v);
            } else if (uMode == 0) {
              vec3 g = gas(q);
              float hotk = smoothstep(1300., 4200., g.y);
              float dens = max(g.x, 0.);
              if (hotk > 0.001 && dens > 3.) {
                /* the squeezed layer: only strongly packed gas shines, so the light ends at the shock */
                float e = smoothstep(3.6, 4.6, dens) * (.35 + .13 * max(min(dens, 16.) - 5., 0.));
                vec3 s1 = normalize(cross(uFlow, vec3(1., 0., 0.)));
                float core = smoothstep(6.5, 12., dens), hotter = smoothstep(4200., 6600., g.y);
                vec3 c = mix(vec3(1., .22, .12), vec3(1., .34, .40), smoothstep(2400., 4800., g.y));
                c = mix(c, vec3(1.25, .92, .98), core * (.45 + .4 * hotter));
                /* fine threads drawn along the flow show which way the layer is sliding */
                float thread = .5 + 1. * smoothstep(.34, .72, fbm(vec3(q.x * .42, dot(q, s1) * .42, dot(q - vec3(0., 24., 0.), uFlow) * .06 - uT * 2.2)));
                col += tr * c * e * h * uGain * .13 * thread;
                tr *= exp(-e * h * .0012);
              }
              {
                vec3 s1 = normalize(cross(uFlow, vec3(1., 0., 0.))), r = q - vec3(0., 24., 0.);
                float along = dot(r, uFlow), across = dot(r, s1), xw = abs(q.x);
                float warm = smoothstep(1500., 4200., uTgas);
                /* every stream has its own length, and the near end is torn, so that the wake has no flat face anywhere */
                float len = 3. + 11. * smoothstep(.35, .68, nz(vec3(across * .11, q.x * .06, .4))), torn = (nz(vec3(across * .2, q.x * .11, uT * .03)) - .5) * 9.;
                float env = smoothstep(0., 11., along + torn) * exp(-max(along - 5., 0.) / len) * smoothstep(28., 14., along)
                          * smoothstep(9. + along * .1, 2., xw) * exp(-across * across / 190.) * smoothstep(26., 17., abs(across)) * smoothstep(2.6, 1.3, g.x);
                if (env > .003 && warm > 0.) {
                  vec2 w = vec2(q.x * .2, across * .7) + .9 * vec2(nz(vec3(across * .05, along * .03, q.x * .05)), nz(vec3(along * .03, q.x * .05, across * .05)));
                  float n = nz(vec3(w.x, w.y, along * .012 - uT * .7)) * .68 + nz(vec3(w.x * 2.1, w.y * 2.1, along * .03 - uT * 1.5)) * .32;
                  float thin = pow(smoothstep(.53, .78, n), 2.);
                  col += tr * mix(vec3(1., .34, .12), vec3(.75, .16, .22), smoothstep(4., 18., along)) * thin * env * warm * h * uGain * .62;
                }
              }
              h = max(h, .12);
            } else if (uMode == 4) {
              vec3 g = gas(q);
              float n = fbm(q * .19 - uFlow * uT * .9);
              float v = sqrt(g.z) * uVap;
              if (v > .03) {
                float dens = v * smoothstep(.30, .72, n + v * .3) * 1.9;
                float lit = .55 + .45 * clamp((gas(q + uSun * .8).z - v) * -3., 0., 1.);
                float al = 1. - exp(-dens * h);
                col += tr * al * mix(vec3(.30, .38, .52), vec3(1.02, 1., .97), lit) * .9; tr *= 1. - al;
              }
            }
            t += h;
          }
          if (uSch > .5) {
            float s = sch * .34, soft = s * (.55 + min(abs(s) * 5., 1.1)) / (1. + abs(s) * 4.2);
            col = vec3(.66, .67, .7) * soft;
            o = vec4(col * uFade, 0.); return;
          }
          o = vec4(col * uFade, (1. - tr) * uFade);
        }`,
    });
    let gasBox = null;
    const toShip = new T.Matrix4();
    function setBox(lo, hi, flow, photo) {
      // the march also goes some way behind the ship, where only the drawn tail of the wake lives
      const min = V3(-hi.x, lo.y, lo.z - (S.phase === "entry" ? 12 : 0)), max = V3(hi.x, hi.y, hi.z);
      if (gasBox) { ship.remove(gasBox); gasBox.geometry.dispose(); }
      const g = new T.BoxGeometry(max.x - min.x, max.y - min.y, max.z - min.z);
      g.translate((max.x + min.x) / 2, (max.y + min.y) / 2, (max.z + min.z) / 2);
      gasBox = new T.Mesh(g, gasMat); gasBox.renderOrder = 5; gasBox.frustumCulled = false;
      // the march runs in the ship's own frame
      gasBox.onBeforeRender = (r, sc, cam) => { G.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(toShip.copy(gasBox.matrixWorld).invert()); };
      ship.add(gasBox);
      G.uMin.value.copy(min); G.uMax.value.copy(max); G.uLo.value.copy(lo); G.uHi.value.copy(hi);
    }

    /* ---------------------------------------------------------------- streamlines ---------------------------------- */
    const R = { uT: U(0), uW: U(0.075), uFade: U(1), uDay: U(0) };
    const lineMat = K.mat({
      uniforms: R, transparent: true, depthWrite: false, side: T.DoubleSide,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,     // alpha 0 adds light, alpha 1 paints
      vertexShader: `in vec3 aDir; in vec3 aS; out vec3 s; out float side; uniform float uW;
        void main(){ vec4 a = modelViewMatrix * vec4(position, 1.); vec3 d = mat3(modelViewMatrix) * aDir; vec3 n = normalize(cross(d, a.xyz)); a.xyz += n * aS.z * uW; s = aS; side = aS.z; gl_Position = projectionMatrix * a; }`,
      fragmentShader: RAMP + `in vec3 s; in float side; out vec4 o; uniform float uT, uFade, uDay;
        void main(){ float u = fract(s.x * 3.2 - uT * .55 + s.y * 0.); float dash = smoothstep(0., .75, u) * smoothstep(1., .93, u);
          float sp = s.y * 1.5; vec3 c = ramp(sp * .78 + .06);
          float edge = 1. - side * side; float ends = smoothstep(0., .08, s.x) * smoothstep(1., .9, s.x);
          if (uDay > .5) { float al = edge * ends * uFade * (.12 + .5 * dash + .38 * smoothstep(.02, .15, abs(sp - 1.))) * .8; o = vec4(c * .45 * al, al); return; }
          o = vec4(c * (.10 + 1.25 * dash) * edge * ends * uFade, 0.); }`,
    });
    let ribbons = null;
    function setLines(c) {
      if (ribbons) { ship.remove(ribbons); ribbons.geometry.dispose(); ribbons = null; }
      const n = c.info.nLines, m = c.info.nPoints, P = [], D = [], A = [], idx = [];
      const pt = (l, i) => [c.lines[(l * m + i) * 3] / 100, c.lines[(l * m + i) * 3 + 1] / 100, c.lines[(l * m + i) * 3 + 2] / 100];
      let v = 0;
      for (const sx of [1, -1]) for (let l = 0; l < n; l++) {
        const off = (l * 0.618) % 1;
        for (let i = 0; i < m; i++) {
          const p = pt(l, i), a = pt(l, Math.max(0, i - 1)), b = pt(l, Math.min(m - 1, i + 1));
          for (const side of [-1, 1]) {
            P.push(sx * p[0], p[1], p[2]); D.push(sx * (b[0] - a[0]), b[1] - a[1], b[2] - a[2]);
            A.push(i / (m - 1) + off * 0, c.speed[l * m + i] / 255, side);
          }
          if (i) idx.push(v - 2, v - 1, v, v, v - 1, v + 1);
          v += 2;
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("aDir", new T.BufferAttribute(new Float32Array(D), 3));
      g.setAttribute("aS", new T.BufferAttribute(new Float32Array(A), 3)); g.setIndex(idx);
      ribbons = new T.Mesh(g, lineMat); ribbons.frustumCulled = false; ribbons.renderOrder = 6; ribbons.visible = false; ship.add(ribbons);
    }

    /* ---------------------------------------------------------------- behind it all -------------------------------- */
    const B = { uN: U(noise), uT: U(0), uPhase: U(1), uH: U(70), uSch: U(0), uDusk: U(1), uInv: U(new T.Matrix4()) };
    const back = new T.Scene();
    const backdrop = K.full(K.mat({
      uniforms: B, depthTest: false, depthWrite: false,
      vertexShader: "uniform mat4 uInv; out vec3 d; void main(){ vec4 q = uInv * vec4(position.xy, 1., 1.); d = q.xyz / q.w; gl_Position = vec4(position.xy, .99999, 1.); }",
      fragmentShader: NOISE3 + SKY + `in vec3 d; out vec4 o;
        void main(){ vec3 rd = normalize(d); vec3 c = sky(rd, 1.);
          if (uSch > .5) { c *= .93 + .14 * nz(vec3(gl_FragCoord.xy * .011, .4)); }
          o = vec4(c, 1.); }`,
    }));
    backdrop.renderOrder = -20; back.add(backdrop);
    const eyeRot = new T.Matrix4();
    backdrop.onBeforeRender = (r, sc, cam) => { eyeRot.copy(cam.matrixWorldInverse).setPosition(0, 0, 0); B.uInv.value.multiplyMatrices(cam.projectionMatrix, eyeRot).invert(); };
    const stars = K.stars(low ? 900 : 2200, 11); stars.renderOrder = -19; back.add(stars);
    back.add(ship);

    /* ---------------------------------------------------------------- state ---------------------------------------- */
    const sunTurn = new T.Matrix3(), flow = V3(0, -1, 0), M4 = new T.Matrix4(), inv = new T.Matrix4(), tmp = V3(), labels = [];
    let shown = "", cur = null, time = 0, camMat = null;
    const world = (x, y, z) => V3(x, y, z).applyMatrix4(ship.matrix);

    function orient() {
      const a = (S.phase === "entry" ? S.aoa : 2) * Math.PI / 180;
      if (S.phase === "entry") M4.set(0, Math.cos(a), Math.sin(a), 0, 0, Math.sin(a), -Math.cos(a), 0, -1, 0, 0, 0, 0, 0, 0, 1);
      else M4.identity();                 // climbing straight up, belly to the eye, so that the flaps show in outline
      ship.matrix.copy(M4).multiply(inv.makeTranslation(0, -MID, 0));
      ship.matrixWorldNeedsUpdate = true;
      H.uM.value.setFromMatrix4(ship.matrix);
      flow.set(0, -Math.cos(a), -Math.sin(a));
    }

    function update(dt) {
      orient();
      const entry = S.phase === "entry";
      const sch = !entry && S.view === "schlieren";
      const row = entry ? rowAt() : Phys.climb(C, mach());
      const id = wanted(), c = load(id);
      if (c.ok && shown !== id) {
        shown = id; cur = c;
        paint(c);
        const [lo, hi] = c.info.box;
        G.uV.value = c.tex;
        setBox(V3(lo[0], lo[1], lo[2]), V3(hi[0], hi[1], hi[2]));
        setLines(c);
        K.touch();
      } else if (c.ok) c.used = performance.now();
      const mode = { photo: 0, schlieren: 0, flow: 0, pressure: 1, heat: 2, temp: 3 }[S.view];
      H.uMode.value = mode;
      H.uPhase.value = B.uPhase.value = entry ? 1 : 0;
      H.uH.value = B.uH.value = row.h / 1000;
      H.uSch.value = B.uSch.value = G.uSch.value = sch ? 1 : 0;
      H.uSun.value.set(entry ? 0.12 : -0.55, entry ? 0.42 : 0.5, entry ? 0.85 : 0.66).normalize();
      H.uWind.value.copy(flow).negate().applyMatrix3(H.uM.value);
      const heat = entry ? row.q : 0;
      H.uPlasma.value = entry ? Math.min(1.5, Math.sqrt(heat / 176000)) * 0.55 : 0;
      H.uQ.value = entry ? Math.max(100, heat) : Math.max(100, 40 * row.v);
      H.uTiles.value = S.tiles ? 1 : 0;
      H.uNoseMat.value = Phys.NOSES.indexOf(S.nose);
      H.uLost.value = S.lost && S.tiles && entry ? 1 : 0;
      H.uAoa.value = Math.sin(S.aoa * Math.PI / 180);
      H.uEps.value = C.material(wall()).eps;
      H.uProbe.value.copy(S.probe ? S.probe : tmp.set(0, -99, 0));
      H.uT.value = B.uT.value = G.uT.value = R.uT.value = time;
      G.uJit.value = K.jitter();
      G.uFlow.value.copy(flow);
      // the glow goes with the heating; thinner air higher up gives a fainter layer
      G.uGain.value = entry ? Math.min(1.35, Math.pow(Math.max(0, row.q) / 176000, 0.8)) * (S.lost ? 0.35 : 1.15) : 0;                // the glow steps back so that the bare spot can be seen
      G.uTgas.value = entry && cur ? cur.info.T2 : 0;
      G.uMode.value = entry ? (mode === 0 && S.view === "photo" ? 0 : 9) : (S.view === "photo" ? 4 : 9);
      G.uVap.value = entry ? 0 : Math.max(0, 1 - Math.abs(row.M - 1.05) / 0.75);
      G.uSun.value.copy(H.uSun.value).applyMatrix3(sunTurn.setFromMatrix4(ship.matrix).transpose());
      if (gasBox) gasBox.visible = !!cur && (sch || (entry ? S.view === "photo" : S.view === "photo" && G.uVap.value > 0.01));
      R.uDay.value = entry ? 0 : 1;
      R.uW.value = entry ? 0.075 : 0.05;
      if (ribbons) ribbons.visible = S.view === "flow";
      stars.visible = !sch;
      stars.material.uniforms.uK.value = entry ? 0.55 : Math.max(0, (row.h - 2e4) / 3e4);
    }

    /* ---------------------------------------------------------------- labels --------------------------------------- */
    const fmtKm = (m) => Math.round(m / 1000);
    function tags() {
      labels.length = 0;
      if (!cur) return;
      const entry = S.phase === "entry", I = cur.info, st = I.standoff;
      const put = (p, lift, vi, en) => labels.push([p, lift, L(vi, en)]);
      if (entry) {
        if (st.length > 1 && !H.uLost.value) {
          const [y, d] = st[1], z = C.radius(y) + d;
          if (S.view === "photo") put(world(0, y - 3, z + 5), 0, "Sóng xung kích, cách bụng " + d.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " m", "Shock wave, " + d.toFixed(1) + " m off the belly");
        }
        if (S.view === "photo" && !H.uLost.value) put(world(0, 32, -13), 0, "Vệt khí nóng", "Hot wake");
        if (H.uLost.value) put(world(-4.5 * Math.sin(LOST.th), LOST.y, 4.5 * Math.cos(LOST.th)), 1.4, "Mất một viên gạch", "One tile lost");
      } else if (S.view === "schlieren") {
        if (I.mach >= 1.2) put(world(7, 50, 0), 0, "Sóng xung kích mũi", "Bow shock");
        else put(world(10, 44, 0), 0, "Vùng khí vượt âm cục bộ", "Pocket of supersonic flow");
      } else if (S.view === "photo" && G.uVap.value > 0.05) put(world(10, 38, 0), 0, "Hơi nước ngưng tụ", "Condensed vapour");
      if (S.probe) put(world(S.probe.x, S.probe.y, S.probe.z), 0.8, probeText("vi"), probeText("en"));
    }
    function probeValues() {
      const p = S.probe, I = cur.info;
      let cp = 0, k = 1;
      const nt = I.hull[1], ny = I.hull[0], th = Math.atan2(Math.abs(p.x), p.z);
      if (Math.hypot(p.x, p.z) < C.radius(p.y) + 0.3) cp = cur.surf[Math.round((p.y - 0.02) / 49.58 * (ny - 1)) * nt + Math.round(th / Math.PI * (nt - 1))] / 8000;
      else { cp = S.phase === "entry" ? H.uCpRef.value * (p.z > 0 ? 1 : 0.05) : 0; k = 1.3; }
      const row = S.phase === "entry" ? rowAt() : Phys.climb(C, mach());
      const q = S.phase === "entry" ? row.q * Math.max(0.03, Math.sqrt(Math.max(cp, 0) / H.uCpRef.value) * k) : 0;
      const tiled = S.tiles && (p.z > -0.7 || p.y > 43.7);
      return { P: row.p != null ? row.p + cp * row.dyn : C.air(row.h).rho * 287.05 * C.air(row.h).T + cp * row.dyn, q, Tw: S.phase === "entry" ? C.glowT(q, tiled ? 0.85 : C.material(wall()).eps) : row.Tr };
    }
    const probeText = (lang) => {
      const v = probeValues(), f = (x, d) => x.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d });
      return f(Math.max(0, v.P) / 1000, 1) + " kPa · " + (S.phase === "entry" ? f(v.q / 1000, 0) + " kW/m² · " : "") + f(v.Tw - 273, 0) + " °C";
    };

    /* ---------------------------------------------------------------- panel ---------------------------------------- */
    const NAME = { steel: L("Thép không gỉ", "Stainless"), alli: L("Nhôm-liti", "Al-Li"), titanium: L("Titan", "Titanium"), carbon: L("Sợi carbon", "Carbon"), ceramic: L("Gốm", "Ceramic"), cmc: L("Composite gốm", "Ceramic composite"), inconel: L("Inconel", "Inconel") };
    const set = (k) => (v) => { S[k] = v; if (k !== "view") S.probe = null; K.touch(); };
    function controls() {
      const entry = S.phase === "entry";
      const list = [
        { type: "opts", label: L("Chặng bay", "Leg of the flight"), options: [["climb", L("Bay lên", "Climb")], ["entry", L("Về nhà", "Coming home")]], get: () => S.phase, set: (v) => { S.phase = v; S.view = v === "climb" ? "schlieren" : "photo"; S.probe = null; S.play = false; K.touch(); } },
        entry
          ? { type: "range", label: L("Dọc đường về", "Along the way home"), min: 0, max: 1, step: 0.005, get: () => S.pos, set: (v) => { S.pos = v; S.play = false; }, fmt: (v, num) => { const r = rowAt(); return num(r.h / 1000) + " km · Mach " + num(r.M, 1); } }
          : { type: "range", label: L("Dọc đường lên", "Along the climb"), min: 0, max: 1, step: 0.005, get: () => S.cpos, set: (v) => { S.cpos = v; S.play = false; }, fmt: (v, num) => { const r = Phys.climb(C, mach()); return num(r.h / 1000) + " km · Mach " + num(r.M, 2); } },
        { type: "opts", label: L("Hiển thị", "Show"), options: (entry ? [["photo", L("Như mắt thấy", "As seen")]] : [["schlieren", L("Ảnh schlieren", "Schlieren")], ["photo", L("Như mắt thấy", "As seen")]]).concat([["flow", L("Đường dòng", "Streamlines")], ["pressure", L("Áp suất", "Pressure")]], entry ? [["heat", L("Dòng nhiệt", "Heat flux")], ["temp", L("Nhiệt độ vỏ", "Wall temperature")]] : []), get: () => S.view, set: set("view") },
      ];
      if (entry) {
        list.push(
          { type: "btn", main: true, label: S.play ? L("Dừng", "Pause") : L("Bay về", "Fly home"), act: () => { S.play = !S.play; if (S.play && S.pos > 0.98) S.pos = 0; } },
          { type: "btn", label: S.lost ? L("Gắn lại gạch", "Put the tile back") : L("Đánh rơi một viên gạch", "Lose a tile"), act: () => { S.lost = !S.lost; if (S.lost) S.tiles = true; K.touch(); } },
          { type: "opts", label: L("Góc tấn", "Angle of attack"), options: [[40, L("40°", "40°")], [65, L("65°", "65°")], [90, L("90°", "90°")]], get: () => S.aoa, set: set("aoa") },
          { type: "opts", label: L("Mũi và mép cánh", "Nose and flap edges"), options: Phys.NOSES.map((m) => [m, NAME[m]]), get: () => S.nose, set: set("nose") },
          { type: "opts", label: L("Vật liệu vỏ", "Wall material"), options: Phys.WALLS.map((m) => [m, NAME[m]]), get: wall, set: (v) => { mem.mat = v; K.touch(); kit.tell("mem"); } },
          { type: "check", label: L("Gạch cách nhiệt ở bụng", "Heat-shield tiles on the belly"), get: () => S.tiles, set: set("tiles") },
        );
      }
      return list;
    }

    function legend() {
      const css = "linear-gradient(90deg,#14255a,#2a81ae,#38bf8d,#e7cc30,#e55a1f,#fff0e8)";
      if (S.view === "pressure") return { title: L("Hệ số áp suất", "Pressure coefficient"), css, ticks: S.phase === "entry" ? ["−0,25", "0,8", "1,85"] : ["−0,5", "0,25", "1"] };
      if (S.view === "heat") return { title: L("Dòng nhiệt, kW/m²", "Heat flux, kW/m²"), css, ticks: ["0", "125", "500"] };
      if (S.view === "temp") return { title: L("Nhiệt độ mặt ngoài, °C", "Outer face, °C"), css, ticks: ["30", "830", "1630"] };
      if (S.view === "flow") return { title: L("Tốc độ so với dòng tới", "Speed against the free stream"), css, ticks: ["0", "1", "1,2"] };
      return null;
    }

    function read(num) {
      const t = (k) => num(k - 273);
      if (S.phase === "climb") {
        const r = Phys.climb(C, mach()), I = cur && cur.info;
        const big = r.M < 1 ? L("Chưa tới tốc độ âm thanh, khí đã vượt âm cục bộ", "Below the speed of sound, yet patches are already supersonic") : r.M < 2 ? L("Sóng xung kích đã hình thành trước mũi", "A shock wave now stands ahead of the nose") : L("Vỏ nóng lên chỉ vì nén không khí", "The skin heats just by squeezing the air");
        const why = r.M < 1 ? L("Khí lách quanh mũi và cánh phải chạy nhanh hơn; chỗ giãn nở lạnh đi nên hơi nước ngưng lại.", "Air rounding the nose and flaps has to speed up; where it expands it cools and its water condenses.") : r.M < 2 ? L("Không khí không kịp nhận tin để tránh đường, nên bị nén đột ngột trên một mặt rất mỏng.", "The air gets no warning to move aside, so it is squeezed all at once across a very thin sheet.") : L("Ở Mach 3 không khí dừng lại trước mũi nóng tới hàng trăm độ: nhôm và sợi carbon đã quá ngưỡng.", "At Mach 3 the air brought to rest on the nose is hundreds of degrees hot: aluminium and carbon are past their limits.");
        const lines = [
          [L("Độ cao · Mach", "Height · Mach"), num(r.h / 1000, 1) + " km · " + num(r.M, 2)],
          [L("Áp suất động", "Dynamic pressure"), num(r.dyn / 1000, 1) + " kPa"],
          [L("Nhiệt độ khí bị hãm ở mũi", "Air brought to rest at the nose"), t(r.T0) + " °C"],
          [L("Vỏ có thể ấm tới", "The skin may warm to"), t(r.Tr) + " °C"],
          [L("Giới hạn " + NAME[wall()].vi.toLowerCase(), NAME[wall()].en + " limit"), num(C.material(wall()).Tmax) + " °C"],
          [L("Đã tính riêng tàu tầng trên, chưa có tên lửa đẩy", "Solved for the upper ship alone, without its booster"), ""],
        ];
        if (I) lines.push([L("Lời giải đang xem: Mach " + num(I.mach, 2) + ", " + num(I.cells / 1e6, 1) + " triệu ô", "Solution shown: Mach " + num(I.mach, 2) + ", " + num(I.cells / 1e6, 1) + " million cells"), ""]);
        return { big, why, lines };
      }
      const rp = report(), r = rowAt(), f = rp.first;
      let big, why;
      if (f) {
        const n = NAME[f.fail.mat], km = fmtKm(f.fail.h), past = r.t >= f.fail.t;
        const what = f.id === "lost" ? L("Chỗ mất gạch", "The hole left by the tile") : f.name;
        big = L(what.vi + (f.fail.melts ? " cháy thủng" : " hỏng trước") + ", ở độ cao " + km + " km", what.en + (f.fail.melts ? " burns through" : " gives way first") + ", at " + km + " km");
        why = f.fail.how === "tile" ? L("Mặt gạch nóng quá mức gạch chịu được.", "The face of the tile gets hotter than a tile can bear.")
          : L(n.vi + " nóng tới " + t(f.peak) + " °C, mà chỉ chịu được " + t(f.max) + " °C" + (past ? ". Lúc này chỗ đó đã hỏng." : "."), n.en + " reaches " + t(f.peak) + " °C and can bear " + t(f.max) + " °C" + (past ? ". By now that part is gone." : "."));
      } else {
        big = L("Tàu về được: không chỗ nào quá nhiệt", "The ship gets home: nothing overheats");
        const near = rp.spots.reduce((a, s) => ((s.max - s.peak) < (a.max - a.peak) ? s : a));
        why = L("Sát ngưỡng nhất là " + near.name.vi.toLowerCase() + ", còn cách " + num(near.max - near.peak) + " độ.", "Closest to its limit: " + near.name.en.toLowerCase() + ", " + num(near.max - near.peak) + " degrees to spare.");
      }
      const lines = [
        [L("Độ cao · tốc độ", "Height · speed"), num(r.h / 1000, 1) + " km · " + num(r.v / 1000, 2) + " km/s"],
        [L("Mach · lực quán tính", "Mach · g load"), num(r.M, 1) + " · " + num(r.g, 1) + " g"],
        [L("Dòng nhiệt ở bụng", "Heat on the belly"), num(r.q / 1000) + " kW/m²"],
      ];
      for (const s of rp.spots) {
        const gone = s.fail && r.i >= s.fail.i;
        lines.push([L(s.name.vi + (s.tile ? " (dưới gạch)" : ""), s.name.en + (s.tile ? " (under the tile)" : "")), t(s.skin[r.i]) + " / " + num(s.max - 273) + " °C" + (gone ? " ✕" : "")]);
      }
      const belly = rp.spots.find((s) => s.id === "belly");
      if (belly.tile) lines.push([L("Mặt ngoài gạch bụng", "Outer face of the belly tile"), t(belly.face[r.i]) + " °C"]);
      lines.push([L("Cả chuyến: lớn nhất", "Whole flight: peak"), num(rp.peakQ / 1000) + " kW/m² · " + num(rp.peakG, 1) + " g"]);
      lines.push([L("Tổng nhiệt ở bụng", "Total heat on the belly"), num(rp.heatLoad / 1e6) + " MJ/m²"]);
      if (cur) {
        const I = cur.info, q = I.mach;
        lines.push([L("Áp lực khí lên bụng", "Air pressure on the belly"), num((H.uCpRef.value * r.dyn) / 1000, 1) + " kPa"]);
        lines.push([L("Hình dòng khí: lời giải ở Mach " + num(q) + ", góc " + num(I.alpha) + "°, khí thật cân bằng", "Flow picture: solved at Mach " + num(q) + ", " + num(I.alpha) + "°, equilibrium air"), ""]);
        lines.push([L("Lời giải không tính ma sát và lớp biên", "The solution has no friction or boundary layer"), ""]);
      }
      return { big, why, lines };
    }

    /* ---------------------------------------------------------------- the station ---------------------------------- */
    const ray2 = new T.Raycaster();
    const station = {
      back, expo: 1.05, bloom: 0.09, labels,
      get grade() {
        if (S.phase === "climb" && S.view === "schlieren") return { sat: 0.15, lift: [0.004, 0.004, 0.006] };
        return { sat: 1.06, lift: [0.0, 0.002, 0.008] };
      },
      shutter: 0.3,
      ready: kit.json("cfd.json").then((m) => { meta = m; return load(wanted()).ready; }),
      enter() { K.touch(); }, leave() { S.play = false; },
      frame(dt, t, view) {
        time += reduced ? 0 : dt;
        if (S.play && S.phase === "entry") {
          S.pos = Math.min(1, S.pos + dt / 45); if (S.pos >= 1) { S.play = false; ctx.refresh(); }
        }
        update(dt);
        tags();
        const drift = reduced ? 0 : Math.sin(t * 0.09) * 0.045;
        const tall = root.innerHeight > root.innerWidth;
        let v;
        if (S.phase === "entry") v = { at: tall ? [0, -2, 0] : [-3, -0.5, 0], dist: tall ? 66 : 100, yaw: 0.22 + drift, pitch: -0.14, fov: 40 };
        else v = { at: [0, -0.5, 0], dist: tall ? 68 : 96, yaw: 0.06 + drift * 0.5, pitch: 0.02, fov: 40 };
        if (S.view === "pressure" || S.view === "heat" || S.view === "temp") { v.yaw = 0.95 + drift; v.pitch = -0.32; v.dist *= 0.86; v.at = [0, 0, 0]; }
        if (S.phase === "entry" && S.lost && S.tiles && S.view === "photo") {
          const w = world(-4.5 * Math.sin(LOST.th), LOST.y, 4.5 * Math.cos(LOST.th));
          v = { at: [w.x * 0.5, w.y * 0.5 - (tall ? 2 : 0), w.z * 0.5], dist: tall ? 62 : 78, yaw: 0.92 + drift, pitch: -0.3, fov: 38 };
        }
        if (station.cam) Object.assign(v, station.cam);
        view(Object.assign(v, { min: 14, max: 220 }));
      },
      read, controls, legend,
      tap(ray) {
        ship.updateMatrixWorld(true);
        const hit = ray.intersectObjects(ship.children.filter((m) => m.material === hullMat), false)[0];
        if (!hit) { const had = !!S.probe; S.probe = null; return had; }
        S.probe = hit.object.worldToLocal(hit.point.clone()); K.touch(); return true;
      },
      onChapter(ch) {
        S.phase = ch.phase || "entry"; S.view = ch.view || (S.phase === "climb" ? "schlieren" : "photo");
        if (ch.pos != null) { if (S.phase === "climb") S.cpos = ch.pos; else S.pos = ch.pos; }
        S.aoa = ch.aoa || 65; S.lost = !!ch.lost; S.tiles = ch.tiles !== false; S.nose = ch.nose || "ceramic"; S.play = !!ch.play && !reduced; S.probe = null;
        station.cam = { entry: null, belly: { yaw: 0.75, pitch: -0.28, dist: 86 }, nose: { yaw: 0.25, pitch: 0.1, dist: 56 }, wake: { yaw: 0.45, pitch: 0.2, dist: 100 }, lost: null, climb: null, side: null }[ch.cam] || null;
        K.touch();
      },
      cam: null,
      state: S, _ray: ray2,
    };
    return station;
  }

  root.ShipStations.cfd = { build };
})(typeof window !== "undefined" ? window : globalThis);
