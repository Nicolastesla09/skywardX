/* SKY-225: pictures for "The Milky Way meets Andromeda": the painted spiral discs under the particle run, the particles
   themselves (stars, unresolved glow, torn dust, star nurseries), the small companions and far galaxies, the night sky over
   a still lake, the two black holes drawn enlarged, and the two possible futures. Everything is a function of what the
   film passes in (film time and real seconds); nothing is remembered between frames. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, { mat, full, FULL, NOISE, rng, hot, ease } = K;
  const U = (v) => ({ value: v });
  const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending };
  /* rgb is added, alpha takes away what lies behind: light and dust in one pass */
  const OVER = { transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
  const HASH = "vec3 h3(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v) / 4294967295.; }";

  /* a spiral galaxy seen face on, p in kpc in its own disc; w: 0 the Milky Way (barred, four arms), 1 Andromeda (two arms
     and a ring of dust). The arms follow the same spirals as the stars of the run (see seedDisc in collide.js).
     rgb: light, a: how much the dust hides. */
  const GALAXY = `
    float cellHash(vec2 c){ return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
    vec4 galaxy(vec2 p, float w, float px){
      bool an = w > .5; float r = length(p), R = an ? 24. : 18.; if (r > R * 1.2) return vec4(0.);
      float wind = an ? 3.2 : 2.9, m = an ? 2. : 4.;
      vec3 q = vec3(p * .021, w * .43 + .11);
      float n1 = fbm(q * 1.3), n2 = fbm(q * 3.7 + .31), n3 = fbm(q * 12. + .57);
      float ph = atan(p.y, p.x) - wind * log(max(r, .6) / 2.5) + (n1 - .5) * 1.1 + (n2 - .5) * .55;
      vec3 sq = vec3(cos(ph) * .19, sin(ph) * .19, r * .030 + w * .5);                      // noise drawn out along the spiral
      float fil = ridge(sq * 1.9 + (n2 - .5) * .14), fil2 = ridge(sq * 4.8 + .3 + (n3 - .5) * .09);
      float edge = smoothstep(R * 1.10, R * .42, r + (n2 - .5) * 9. + (n1 - .5) * 7.), armR = smoothstep(2.0, 4.2, r) * edge;
      float arm = pow(.5 + .5 * cos(ph * m), an ? 2.2 : 1.8), spur = pow(.5 + .5 * cos(ph * (an ? 5. : 7.) + r * .7 + (n1 - .5) * 7.), 3.);
      float A = max(arm, spur * .5) * (.55 + .9 * n2);
      float ring = an ? exp(-pow((r - 10.9 - (n1 - .5) * 2.6) / 1.25, 2.)) : 0.;
      float sm = exp(-r / (an ? 6.6 : 5.0)) * edge;
      vec3 col = mix(vec3(1., .70, .42), vec3(.48, .60, .92), smoothstep(2., 11., r)) * sm * (.34 + .62 * A * armR + .12 * fil2);
      float young = max(A * armR, ring * (.55 + .8 * n2));
      float cloud = pow(max(n3 - .34, 0.) * 2.4, 2.);
      col += vec3(.24, .46, 1.) * young * (.05 + .42 * cloud + .10 * fil2) * (an ? .62 : .85) * edge;
      /* dust: a lane along the inner side of each arm, then torn filaments */
      float lane = pow(.5 + .5 * cos(ph * m + 1.7 + (n3 - .5) * 2.2), 4.);
      float dust = (lane * smoothstep(.28, .75, fil + (n3 - .5) * .7) * 1.25 + smoothstep(.60, .92, fil) * .55 + smoothstep(.62, .94, fil2) * (.25 + .4 * A)) * smoothstep(1.1, 3.4, r) * smoothstep(R * 1.02, R * .55, r);
      if (an) dust += exp(-pow((r - 9.3 - (n1 - .5) * 3.) / 1.3, 2.)) * (.10 + .85 * smoothstep(.3, .7, fil2)) + exp(-pow((r - 5.8 - (n2 - .5) * 3.) / 1., 2.)) * .45 * smoothstep(.25, .75, fil);
      dust = clamp(dust, 0., .93);
      col *= mix(vec3(1.), vec3(.17, .10, .07), dust);
      float rim = smoothstep(R * 1.2, R * .98, r);
      /* pink nurseries and single bright stars */
      float knot = 0.; for (int i = 0; i < 2; i++) { vec2 kg = p * (i == 0 ? 1.15 : 2.6) + (vec2(n2, n3) - .5) * 1.4; vec2 kc = floor(kg) + float(i) * 57. + w * 23.; float kh = cellHash(kc); if (kh > .66) { float kd = length(fract(kg) - .25 - .5 * vec2(cellHash(kc + 3.), cellHash(kc + 7.))); knot += smoothstep(.12 + .20 * cellHash(kc + 11.), .02, kd) * (kh - .66) * 3.8 * smoothstep(.20, .60, young); } }
      knot *= (1. - dust * .5) * clamp(.16 / (px + .04), .35, 1.);
      col += vec3(1.25, .20, .44) * knot * 1.05 * edge;
      vec2 g = p * 7.; float h = cellHash(floor(g) + w * 17.); if (h > .975 && r < R) { float d = length(fract(g) - .5); col += mix(vec3(.55, .72, 1.), vec3(1., .86, .7), step(.992, h)) * smoothstep(.45, .05, d) * (h - .975) * 34. * (.2 + young) * edge * (1. - dust) * clamp(.14 / (px + .02), 0., 1.); }
      /* bar and bulge */
      vec2 b = an ? p / vec2(3.2, 2.5) : p / vec2(3.4, 1.55);
      float bl = exp(-pow(dot(b, b), .55) * 1.7);
      col += vec3(1.30, .78, .36) * bl * (.62 + .75 * n3) * (1. - dust * .6);
      col += vec3(1., .86, .66) * exp(-r * r * 2.2) * .7;
      if (!an) col += vec3(1., .66, .36) * exp(-pow(p.x / 5.2, 4.) - pow(p.y / 1.15, 2.)) * .24 * (1. - dust);
      return vec4(col * rim, clamp(dust * .82 * smoothstep(R * .88, R * .45, r) + bl * .25, 0., .95));
    }`;

  /* -------------------------------------------------------------------------------- the disc under the stars -------- */
  function disc(w, axes) {
    const u = { uN: U(K.noiseBlock()), uC: U(new T.Vector3()), uA: U(new T.Vector3(...axes[0])), uB: U(new T.Vector3(...axes[1])), uTurn: U(0), uK: U(1), uW: U(w), uToward: U(new T.Vector3(1, 0, 0)), uTide: U(0), uTwo: U(0) };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat(Object.assign({ side: T.DoubleSide, uniforms: u, vertexShader: `uniform vec3 uC, uA, uB, uToward; uniform float uTurn, uW, uTide; out vec2 p; out vec2 pull_; out float face;
      void main(){ p = position.xy * (uW > .5 ? 29. : 22.) * (1. + uTide); float c = cos(uTurn), s = sin(uTurn); vec3 n = cross(uA, uB), a = uA * c + cross(n, uA) * s, b = uB * c + cross(n, uB) * s; vec3 P = uC + a * p.x + b * p.y;
        vec2 e = vec2(dot(uToward, a), dot(uToward, b)); pull_ = e / max(length(e), 1e-4); face = abs(dot(normalize(cameraPosition - uC), n)); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
      fragmentShader: NOISE + GALAXY + `in vec2 p; in vec2 pull_; in float face; out vec4 o; uniform float uK, uW, uTide, uTwo;
      void main(){ float r = length(p);
        /* the tide draws the outer disc out along the line to the other galaxy */
        vec2 q = p - pull_ * dot(p, pull_) * (uTide / (1. + uTide)) * smoothstep(2., 14., r);
        vec4 g = galaxy(q, uW, fwidth(p.x));
        if (uTwo > 0.) { float a2 = atan(q.y, q.x) - 2.3 * log(max(r, 1.) / 4.), two = pow(.5 + .5 * cos(2. * a2), 3.), in_ = smoothstep(3., 8., r); g.rgb *= 1. + uTwo * in_ * (two * 1.1 - .34); g.rgb += vec3(.02, .04, .10) * uTwo * two * in_ * smoothstep(24., 10., r) * smoothstep(0., .06, g.b); }
        float k = uK * smoothstep(.04, .22, face); o = vec4(g.rgb * k, g.a * k); }` }, OVER)));
    m.frustumCulled = false; return { m, u };
  }

  /* the long arm of stars that a pass draws out of a disc, painted: the small run has too few stars to show it (soft light
     with grain, in the plane of the disc, curving on from the spiral) */
  function tail(axes, start) {
    const u = { uN: U(K.noiseBlock()), uC: U(new T.Vector3()), uA: U(new T.Vector3(...axes[0])), uB: U(new T.Vector3(...axes[1])), uTurn: U(0), uK: U(0), uLen: U(1), uAt: U(start) };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat(Object.assign({ side: T.DoubleSide, uniforms: u, vertexShader: `uniform vec3 uC, uA, uB; uniform float uTurn; out vec2 p; out float face;
      void main(){ p = position.xy * 62.; float c = cos(uTurn), s = sin(uTurn); vec3 n = cross(uA, uB), P = uC + (uA * c + cross(n, uA) * s) * p.x + (uB * c + cross(n, uB) * s) * p.y; face = abs(dot(normalize(cameraPosition - uC), n)); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
      fragmentShader: NOISE + `in vec2 p; in float face; out vec4 o; uniform float uK, uLen, uAt;
      float cell(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 arm(float phase, float reach, float n, float n2){
        float r = length(p); if (r < 7. || r > reach * 1.2) return vec3(0.);
        float along = (r - 9.) / (reach - 9.), d = atan(p.y, p.x) - phase - 2.5 * log(r / 9.); d = atan(sin(d), cos(d));
        float w = 2.2 + 7.0 * pow(clamp(along, 0., 1.), 1.3), x = (d * r / 3.0 + (n - .5) * 2.6) / (w * .60);            // across the arm, 0 in its middle
        if (abs(x) > 2.6) return vec3(0.);
        float clump = fbm(vec3(p * .075, .6 + phase * .1)), fine = fbm(vec3(p * .22, .4));
        float a = exp(-x * x * (.8 + .6 * n2)) * smoothstep(7., 15., r) * smoothstep(1.18, .25, along);
        a *= (.65 + .9 * smoothstep(.32, .72, clump)) * (.82 + .40 * fine);
        vec3 col = mix(vec3(.88, .84, .86), vec3(.48, .62, 1.), clamp(.18 + along * 1.3 + (n2 - .5), 0., 1.));
        return col * a;
      }
      void main(){ float n = fbm(vec3(p * .030, .7)), n2 = fbm(vec3(p * .11, .2));
        vec3 col = arm(uAt, 58. * uLen, n, n2) + arm(uAt + 3.14159, 36. * uLen, n, n2) * .45;
        float lum = dot(col, vec3(.33));
        if (lum > .002) { for (int i = 0; i < 2; i++) { float sc = i == 0 ? .8 : 1.9; vec2 g = p * sc + float(i) * 31.; vec2 c = floor(g); float h = cell(c); if (h > .70) col += mix(vec3(.66, .78, 1.), vec3(1., .86, .66), cell(c + 3.)) * smoothstep(.26, .02, length(fract(g) - .5 - (vec2(cell(c + 5.), cell(c + 9.)) - .5) * .45)) * pow((h - .70) * 3.3, 3.) * min(lum * 4., .8) * 1.6; } }
        o = vec4(col * uK * .14 * smoothstep(.22, .60, face), 0.); }` }, OVER)));
    m.frustumCulled = false; return { m, u };
  }

  /* a soft round or flattened glow that faces the camera: bulges, companions, clouds of Magellan, dark halos */
  const SOFT = { bulge: 0, ell: 1, irr: 2, halo: 3 };
  function soft(kind, col, seed) {
    const u = { uN: U(K.noiseBlock()), uR: U(1), uK: U(1), uCol: U(new T.Vector3(...col)), uQ: U(1), uAng: U(0), uKind: { value: SOFT[kind] }, uSeed: U(seed || 0) };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat(Object.assign({ uniforms: u, vertexShader: "uniform float uR; out vec2 v; void main(){ v = position.xy; vec4 c = viewMatrix * vec4(modelMatrix[3].xyz, 1.); c.xy += position.xy * uR; gl_Position = projectionMatrix * c; }",
      fragmentShader: NOISE + `in vec2 v; out vec4 o; uniform float uK, uQ, uAng, uSeed; uniform vec3 uCol; uniform int uKind;
      void main(){ float c = cos(uAng), s = sin(uAng); vec2 p = mat2(c, -s, s, c) * v; p.y /= uQ; float r = length(p), a = 0.; if (length(v) > 1.) discard; float fade = smoothstep(1., .55, length(v));
        if (uKind == 0) a = .06 / (r * r * 9. + .06) + .12 * exp(-r * r * 9.);
        else if (uKind == 1) a = exp(-pow(r * 5.5, .6) * 2.) * 2.6;
        else if (uKind == 2) { vec3 q = vec3(p * .26, uSeed); float n = fbm(q), m = fbm(q * 3.1 + .2); vec2 pp = p + (vec2(n, m) - .5) * .7; a = exp(-dot(pp, pp) * 7.) * (.25 + 1.6 * pow(max(m - .32, 0.) * 1.8, 2.)) * (.35 + 1.5 * texture(uN, vec3(p * 1.6, uSeed)).b) + exp(-dot(pp * vec2(2.2, 7.), pp * vec2(2.2, 7.))) * .5; vec2 gg = p * 26.; float hh = fract(sin(dot(floor(gg), vec2(127.1, 311.7))) * 43758.5453); if (hh > .88) a += smoothstep(.45, .05, length(fract(gg) - .5)) * exp(-dot(pp, pp) * 5.) * (hh - .88) * 16.; }
        else a = max(exp(-dot(v, v) * 5.) - .0067, 0.);
        o = vec4(uCol * a * uK * fade, 0.); }` }, OVER)));
    m.frustumCulled = false; return { m, u };
  }

  /* the one large galaxy that is left: smooth golden light and faint shells */
  function elliptical() {
    const u = { uN: U(K.noiseBlock()), uR: U(70), uK: U(0), uS: U(0) };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat(Object.assign({ uniforms: u, vertexShader: "uniform float uR; out vec2 p; void main(){ p = position.xy * uR; vec4 c = viewMatrix * vec4(modelMatrix[3].xyz, 1.); c.xy += p; gl_Position = projectionMatrix * c; }",
      fragmentShader: NOISE + `in vec2 p; out vec4 o; uniform float uK, uR, uS;
      void main(){ vec2 q = mat2(.94, -.34, .34, .94) * p; q.y /= .74; float r = length(q), a = atan(q.y, q.x), g = texture(uN, vec3(q * .31, .2)).b;
        float prof = .70 * exp(-pow(r / 3.6, .74)) + .34 * exp(-r * r / 8.) + .035 * exp(-r / 11.);
        vec3 col = mix(vec3(1., .83, .55), vec3(1., .66, .36), smoothstep(1., 24., r)) * prof * (.90 + .20 * g);
        col += vec3(1., .92, .74) * exp(-r * r / 5.) * .30;
        float sh = 0.; for (int i = 0; i < 4; i++) { float fi = float(i), R = 13.5 + fi * 6.4; float side = smoothstep(.55, .99, cos(a - (mod(fi, 2.) * 3.14159 + .25 + fi * .10))); float d = r - R; sh += exp(-d * d / (d < 0. ? 4. : .20)) * side * (.017 - fi * .0027); }
        col += vec3(1., .78, .50) * sh;
        for (int i = 0; i < 2; i++) { float sc = i == 0 ? 1.3 : 2.9; vec2 gg = q * sc + float(i) * 7.3; float hh = fract(sin(dot(floor(gg), vec2(127.1, 311.7))) * 43758.5453); if (hh > .86) col += vec3(1., .82, .55) * smoothstep(.28, .02, length(fract(gg) - .5 - (vec2(fract(hh * 91.), fract(hh * 53.)) - .5) * .4)) * (hh - .86) * 7. * (prof * .6 + .006) * smoothstep(42., 16., r); }
        col *= smoothstep(uR, uR * .55, length(p));
        o = vec4(col * uK, 0.); }` }, OVER)));
    m.frustumCulled = false; return { m, u };
  }

  /* gas pressed into the middle: thick dust with light breaking out of it, pink and blue knots of new stars */
  function burstCore() {
    const u = { uN: U(K.noiseBlock()), uR: U(16), uK: U(0), uS: U(0) };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat(Object.assign({ uniforms: u, vertexShader: "uniform float uR; out vec2 v; void main(){ v = position.xy; vec4 c = viewMatrix * vec4(modelMatrix[3].xyz, 1.); c.xy += position.xy * uR; gl_Position = projectionMatrix * c; }",
      fragmentShader: NOISE + `in vec2 v; out vec4 o; uniform float uK, uS;
      float cell(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){ float r = length(v); if (r > 1.) discard; float f = smoothstep(1., .45, r);
        vec3 q = vec3(v * .22, .31 + uS * .0015); vec2 w = vec2(fbm(q), fbm(q + .47)) - .5, w2 = vec2(fbm(q * 3. + .2), fbm(q * 3. + .8)) - .5;
        vec2 b = v + w * .34 + w2 * .12;
        float n = fbm(vec3(b * .55, .6)), n2 = fbm(vec3(b * 1.6, .2)), n3 = fbm(vec3(b * 4.6, .8));
        /* dust as optical depth: two broad lanes, their clouds drawn out along them, and a little torn cloud between */
        vec2 la = vec2(dot(b, vec2(.78, .62)), dot(b, vec2(.62, -.78))), lb = vec2(dot(b, vec2(.93, .37)), dot(b, vec2(.37, -.93)));
        float sa = fbm(vec3(la.x * .55, la.y * 1.9, .2)) * .65 + fbm(vec3(la.x * 1.8, la.y * 4.5, .7)) * .35;
        float sb = fbm(vec3(lb.x * .6, lb.y * 2.2, .5)) * .65 + fbm(vec3(lb.x * 2., lb.y * 5., .1)) * .35;
        float ya = la.y + .10 * sin(la.x * 3.4) - .03 + (sa - .5) * .16, yb = lb.y - .27 - .24 * lb.x * lb.x + (sb - .5) * .14;
        float tau = (exp(-ya * ya / .013) * smoothstep(.20, .58, sa) * 3.4 + exp(-yb * yb / .007) * smoothstep(.26, .62, sb) * 2.6 + .7 * smoothstep(.52, .78, n2 * .6 + n3 * .4) * smoothstep(.55, .15, r)) * smoothstep(.92, .36, r + (n - .5) * .4);
        float heart = exp(-r * r * 16.);
        vec3 glow = vec3(1., .93, .77) * (heart * 1.7 + exp(-r * r * 80.) * .9) + vec3(1., .70, .34) * exp(-r * r * 6.5) * .50 * (.7 + .6 * n2);
        vec3 col = glow * exp(-tau * vec3(.95, 1.35, 1.85)) + vec3(.045, .020, .011) * (1. - exp(-tau)) * (.3 + 1.8 * n3 * n3);
        float dust = 1. - exp(-tau * 1.1);
        /* knots of new blue stars around, a few pink clouds */
        for (int i = 0; i < 2; i++) { float sc = i == 0 ? 8. : 17.; vec2 g = (v + w * .1) * sc; float h = cell(floor(g) + float(i) * 13.); float ring = smoothstep(.14, .34, r) * smoothstep(.80, .42, r) * smoothstep(.36, .62, n);
          if (h > .80) { float d = length(fract(g) - .5 - (vec2(cell(floor(g) + 3.), cell(floor(g) + 7.)) - .5) * .5); col += (h > .965 ? vec3(1.3, .38, .55) : vec3(.55, .74, 1.45)) * (exp(-d * d * 60.) * 1.2 + exp(-d * d * 9.) * .16) * (h - .80) * 9. * ring * (1. - dust * .8); } }
        o = vec4(col * uK * f, dust * uK * .9 * f); }` }, OVER)));
    m.frustumCulled = false; return { m, u };
  }

  /* -------------------------------------------------------------------------------- the stars of the run ------------ */
  function stars(o) {   // { n, side, frames, copies, tex, kt, u }
    const { n, side, frames, copies, u, kind } = o;
    const gas = []; for (let i = 0; i < n; i++) if (kind[i] >= 2) gas.push(i);   // dust and nurseries go only with the young stars and the gas
    const VSH = `precision highp sampler2DArray; uniform sampler2DArray uP; uniform sampler2D uKind; uniform float uF, uBurst, uOld, uPx, uGain, uMaxS, uDisc, uSmooth, uAsp, uBodyOn; uniform vec2 uTurn; uniform vec3 uC0[2], uC[2], uAx[2]; out vec4 c; const int N = ${n}, W = ${side}, F = ${frames}; ${HASH}
      vec3 at(ivec2 q, int f){ return texelFetch(uP, ivec3(q, clamp(f, 0, F - 1)), 0).xyz; } vec3 spin(vec3 v, vec3 k, float a){ return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }
      vec3 place(int id, out ivec2 kw){ ivec2 q = ivec2(id % W, id / W); kw = ivec2(texelFetch(uKind, q, 0).xy * 255. + .5); int w = kw.y; vec3 o; if (uF < 0.) o = uC[w] + spin(at(q, 0) - uC0[w], uAx[w], uTurn[w]); else { int f = int(floor(uF)); float x = uF - float(f); vec3 a = at(q, f - 1), b = at(q, f), d = at(q, f + 1), e = at(q, f + 2); if (f == 0) a = 2. * b - d; o = .5 * (2. * b + (d - a) * x + (2. * a - 5. * b + 4. * d - e) * x * x + (3. * b - a - 3. * d + e) * x * x * x); } return o; }
      /* how far from the nearest middle, and from the other galaxy's middle */
      float away(vec3 p){ return min(distance(p, uC[0]), distance(p, uC[1])); }
      /* how far inside one of the painted discs (and seen there: not where a disc stands edge on) */
      float inBody(vec3 p){ float m = 0.; for (int w = 0; w < 2; w++) { vec3 n = uAx[w], d = p - uC[w]; float z = dot(d, n), rho = length(d - n * z), R = w == 1 ? 24. : 18.; m = max(m, smoothstep(R * 1.22, R * .70, rho) * smoothstep(9., 3., abs(z)) * smoothstep(.03, .22, abs(dot(normalize(cameraPosition - uC[w]), n)))); } return m; }
      /* crowd: how many stars stand near this one; h: the width its light is spread over; along: the way it moves */
      void look(int id, ivec2 kw, vec3 p, out float crowd, out float h, out vec3 along){
        ivec2 q = ivec2(id % W, id / W); int f = int(floor(max(uF, 0.))); float x = fract(max(uF, 0.));
        vec4 a = texelFetch(uP, ivec3(q, clamp(f, 0, F - 1)), 0), b = texelFetch(uP, ivec3(q, clamp(f + 1, 0, F - 1)), 0);
        crowd = mix(a.w, b.w, x); h = clamp(2.3 * pow(max(crowd, 1.) / 14., -.36), .55, 4.6);
        vec3 v = uF < 0. ? cross(uAx[kw.y], p - uC[kw.y]) : b.xyz - a.xyz; along = v / max(length(v), 1e-4);
      }
      /* the screen direction of "along", and how much the streak is drawn out (less when it points at the eye) */
      vec3 streak(vec4 at_, vec3 p, vec3 along, float len, float most){
        vec4 b = projectionMatrix * viewMatrix * vec4(p + along * len, 1.); vec2 d = (b.xy / b.w - at_.xy / at_.w) * vec2(uAsp, 1.);
        float full_ = len * projectionMatrix[1][1] / at_.w, k = clamp(length(d) / max(full_, 1e-5), 0., 1.); d = length(d) > 1e-6 ? normalize(d) : vec2(1., 0.); return vec3(d, 1. + (most - 1.) * k);
      }`;
    const pts = (count, vs, fs, blend, order, ids) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(ids ? new Float32Array(ids) : new Uint8Array(count), 1));   // places come from the textures; with ids, the number is the star's
      const m = new T.Points(g, mat(Object.assign({ uniforms: u, vertexShader: VSH + vs, fragmentShader: fs }, blend))); m.frustumCulled = false; m.renderOrder = order; return m; };
    /* inside a sprite: coordinates turned into the streak, |e| = 1 at its rim */
    const TURN = "vec2 turned(vec3 ax){ vec2 c = gl_PointCoord - .5; c.y = -c.y; return vec2(dot(c, ax.xy), dot(c, vec2(-ax.y, ax.x)) * ax.z) * 2.; }";
    const HIDE = "{ gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; c = vec4(0.); ax = vec3(1., 0., 1.); return; }";
    /* unresolved light: one wide soft streak for each star */
    const haze = pts(n, `out vec3 ax; void main(){ int id = gl_VertexID; ivec2 kw; vec3 p = place(id, kw), r = h3(uvec3(uint(id), 5u, 1u)); int k = kw.x; float crowd, h; vec3 along; look(id, kw, p, crowd, h, along); float out_ = away(p); vec4 v = viewMatrix * vec4(p, 1.); float d = max(-v.z, .02); vec4 at_ = projectionMatrix * v;
        ax = streak(at_, p, along, 2., 1.45); float body = uBodyOn * inBody(p), free_ = uBodyOn * (1. - inBody(p)); float wide = h * (1.25 + .5 * r.x), size = wide * sqrt(ax.z), s = size * uPx / d, b = 1.; if (s > uMaxS) { b = pow(uMaxS / s, .7); s = uMaxS; } if (s < 3.) { b = s * s / 9.; s = 3.; }
        float tail = smoothstep(17., 34., out_) * uSmooth;
        vec3 old = vec3(1., .68, .38), disc = mix(mix(vec3(1., .76, .52), vec3(.66, .74, .98), smoothstep(3., 13., out_)), vec3(.46, .62, 1.), tail), young = vec3(.36, .55, 1.) * (1. + .5 * uBurst);
        vec3 e = k == 0 ? old : k == 1 ? disc : k == 2 ? young : vec3(.92, .66, .80);
        e = mix(e, old * .8, uOld);
        float lum = min(.042, .022 * pow(2.6 / wide, 1.5)) * (k == 0 ? .28 * (1. - .4 * uDisc) : 1. - .9 * uDisc * (1. - uBodyOn)) * (1. - .88 * uOld) * (1. - .96 * body * uDisc) * (1. - .25 * free_ * uDisc) * mix(1., .25 + 1.5 * r.y * r.y, uBodyOn) * mix(1., smoothstep(1., 12., crowd), uBodyOn) * (1. + 1.1 * uBodyOn * (1. - uDisc));
        c = vec4(e * b * uGain * lum * smoothstep(.1, 2., d), 1.); gl_Position = at_; gl_PointSize = s; }`,
      "in vec4 c; in vec3 ax; out vec4 o; " + TURN + " void main(){ vec2 e = turned(ax); float d = dot(e, e); if (d > 1.) discard; float a = 1. - d; o = vec4(c.rgb * a * a, 1.); }", ADD, 3);
    /* grains: most of them small points, many faint and a few bright; the rest soft glows that merge into one light */
    const grains = pts(n * copies, `out vec3 ax; out float soft_; void main(){ int id = gl_VertexID % N, k0 = gl_VertexID / N; ivec2 kw; vec3 p = place(id, kw), r = h3(uvec3(uint(id), uint(k0), 9u)), q = h3(uvec3(uint(k0), uint(id), 77u)), g = h3(uvec3(uint(id), uint(k0) + 11u, 5u)); int k = kw.x; float crowd, h; vec3 along; look(id, kw, p, crowd, h, along);
        if (k0 > 0) p += (r - .5) * h * (k == 0 ? .55 + .9 * uOld : 1.6) + along * (q.y - .5) * h * (k == 0 ? 0. : 1.4);
        float body = inBody(p) * uDisc * uBodyOn; float out_ = away(p); vec4 v = viewMatrix * vec4(p, 1.); float d = max(-v.z, .02); vec4 at_ = projectionMatrix * v;
        ax = streak(at_, p, along, 2., k == 0 ? 1.2 : 1.55);
        float tail = smoothstep(17., 34., out_) * uSmooth;
        vec3 old = mix(vec3(1., .66, .34), vec3(1., .85, .62), q.y), disc = mix(mix(vec3(1., .80, .56), vec3(.80, .87, 1.), q.y * smoothstep(2., 10., out_)), vec3(.56, .71, 1.), tail * .8), young = mix(vec3(.40, .60, 1.), vec3(.72, .83, 1.), q.y) * (1. + .9 * uBurst);
        vec3 e = k == 0 ? old * .9 : k == 1 ? disc : k == 2 ? young * 1.15 : (q.x > .6 ? vec3(1.2, .50, .68) * (1. + uBurst) : young);
        e = mix(e, old * .8, uOld);
        float dim = (k == 0 ? .38 : 1.) * (1. - (k == 0 ? .6 : .72) * uDisc * (1. - uBodyOn)) * (1. - .5 * uOld);
        float s, b;
        soft_ = step(g.x, .34);
        if (soft_ > .5) { float wide = h * (.9 + 1.6 * g.y * g.y); s = wide * sqrt(ax.z) * uPx / d; b = 1.; if (s < 5.) { b = max(s * s / 25., .25); s = 5.; } if (s > 34.) { b = 34. / s; s = 34.; }
          b *= min(.12, .030 * pow(1.3 / wide, 1.2)) * (1. - .9 * body) * (.3 + 1.6 * g.z * g.z) * mix(1., smoothstep(1., 10., crowd), uBodyOn) * (1. + 1.4 * uBodyOn * (1. - uDisc)); }
        else { float z = g.y * g.y * g.y; s = clamp((.13 + .55 * z) * uPx / d, 1.8, 8.); b = (.035 + .75 * pow(g.z, 6.)) * clamp(uPx / d * .3, .35, 1.) * (1. - .78 * body) * (1. + .5 * uBodyOn * (1. - uDisc)); }
        c = vec4(e * b * dim * uGain * smoothstep(.3, 3., d), 1.); gl_Position = at_; gl_PointSize = s; }`,
      "in vec4 c; in vec3 ax; in float soft_; out vec4 o; " + TURN + " void main(){ vec2 e = turned(ax); float d = dot(e, e); if (d > 1.) discard; float a = 1. - d; o = vec4(c.rgb * mix(exp(-d * 4.5) * a, a * a * a, soft_), 1.); }", ADD, 4);
    /* dust: dark soft streaks beside the arms, where stars crowd; they take light away */
    const dust = pts(gas.length, `out vec3 ax; void main(){ int id = int(position.x); ivec2 kw; vec3 p = place(id, kw); float crowd, h; vec3 along; look(id, kw, p, crowd, h, along); vec3 r = h3(uvec3(uint(id), 31u, 3u)); float keep = (1. - uDisc) * (1. - uOld) * smoothstep(5., 22., crowd); if (keep < .01 || r.x > .75) ${HIDE}
        vec3 toMid = distance(p, uC[0]) < distance(p, uC[1]) ? uC[0] - p : uC[1] - p; p += normalize(toMid + .001) * (.35 + .9 * r.y) * h * .5; float far_ = away(p); vec4 v = viewMatrix * vec4(p, 1.); float d = max(-v.z, .02); vec4 at_ = projectionMatrix * v; ax = streak(at_, p, along, 2., 1.6);
        float s = min(h * (.7 + .9 * r.z) * sqrt(ax.z) * uPx / d, uMaxS); c = vec4(0., 0., 0., (.30 + .30 * r.z) * keep * smoothstep(50., 22., far_) * smoothstep(2.5, 6., far_) * smoothstep(1., 8., d)); gl_Position = at_; gl_PointSize = s; }`,
      "in vec4 c; in vec3 ax; out vec4 o; " + TURN + " void main(){ vec2 e = turned(ax); float d = dot(e, e); if (d > 1.) discard; float a = c.a * (1. - d); o = vec4(vec3(.022, .012, .008) * a, a); }", OVER, 5, gas);
    /* nurseries: glowing gas, sparse, brightest where the two discs are pressed into each other */
    const knots = pts(gas.length, `void main(){ int id = int(position.x); ivec2 kw; vec3 p = place(id, kw); int k = kw.x; vec3 r = h3(uvec3(uint(id), 61u, 7u)); float press = smoothstep(26., 6., distance(p, uC[1 - kw.y])); bool shock = k == 2 && press > .05 && r.x < .22 && uBurst > .05; if (!(k == 3 && r.x < .5 || shock)) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; c = vec4(0.); return; } vec4 v = viewMatrix * vec4(p, 1.); float d = max(-v.z, .02), s = min((.40 + 1.0 * r.y * r.y) * (1. + press * uBurst) * uPx / d, uMaxS * .25) * (.45 + .55 * uGain);
        vec3 col = r.z < .5 ? vec3(1.3, .34, .54) : vec3(.55, .75, 1.6); c = vec4(col * (.04 + .24 * uBurst * (.25 + press)) * (1. - uOld) * (1. - uDisc * mix(.75, .92 * inBody(p), uBodyOn)) * uGain * smoothstep(.5, 5., d), 1.); gl_Position = projectionMatrix * v; gl_PointSize = max(s, 2.); }`,
      "in vec4 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; o = vec4(c.rgb * (exp(-d * d * 14.) * 2.5 + (1. - d) * (1. - d) * .5), 1.); }", ADD, 6, gas);
    return [haze, grains, dust, knots];
  }

  /* -------------------------------------------------------------------------------- far galaxies, clusters, trails -- */
  function deepField() {
    const u = { uOff: U(new T.Vector2()), uAsp: U(1), uPxH: U(800), uK: U(1) };
    const m = full(mat(Object.assign({ uniforms: u, vertexShader: FULL, fragmentShader: `in vec2 v; out vec4 o; uniform vec2 uOff; uniform float uAsp, uPxH, uK;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      /* one layer of far galaxies: at most one in each cell */
      vec3 layer(vec2 p, float n, float keep, float big, float seed){
        vec2 g = p * n, c = floor(g) + seed; float a = h(c); if (a < keep) return vec3(0.);
        vec2 q = (fract(g) - .2 - .6 * vec2(h(c + 1.3), h(c + 2.9))) / n * uPxH;            // pixels
        float size = (1.6 + big * pow(h(c + 4.1), 4.)) * uPxH / 640., ang = h(c + 5.7) * 3.1416, flat_ = .16 + .80 * h(c + 6.3), kind = h(c + 7.7);
        float cs = cos(ang), sn = sin(ang); vec2 e = mat2(cs, -sn, sn, cs) * q / size; e.y /= kind < .3 ? .55 + .4 * flat_ : flat_; float r = length(e); if (r > 3.) return vec3(0.);
        vec3 tint = kind < .3 ? vec3(1., .66, .40) : kind < .72 ? vec3(.62, .74, 1.) : kind < .9 ? vec3(1., .86, .66) : vec3(1., .46, .30);
        float l = exp(-r * r * 2.4) * .9 + exp(-r * 1.9) * .22;
        if (kind >= .3 && kind < .72) l *= .72 + .55 * cos(2. * atan(e.y, e.x) - 4.5 * r + a * 30.) * smoothstep(.2, .9, r);
        if (kind >= .9) l *= 1. - .8 * exp(-e.y * e.y * 30.);                                 // seen edge on, cut by its dust
        vec3 col = mix(tint, vec3(1., .88, .70), exp(-r * 3.));
        return col * l * (.035 + .20 * pow(h(c + 9.1), 3.)) * smoothstep(3., 1.8, r);
      }
      void main(){
        vec2 p = (v - .5) * vec2(uAsp, 1.) + uOff;
        vec3 col = layer(p, 7., .48, 11., 0.) + layer(p * 1.01 + 3.7, 15., .66, 5., 40.) * .75;
        /* a few stars of our side of the sky, near and sharp, with their four faint spikes */
        vec2 g = p * 3.2, c = floor(g); if (h(c + 90.) > .72) { vec2 q = (fract(g) - .2 - .6 * vec2(h(c + 91.), h(c + 92.))) / 3.2 * uPxH; float k = uPxH / 640., d = length(q) / k; float s = exp(-d * d / 2.2) + .10 * exp(-d / 3.) + .16 * (exp(-q.x * q.x / (k * k * .5)) * exp(-abs(q.y) / (k * 7.)) + exp(-q.y * q.y / (k * k * .5)) * exp(-abs(q.x) / (k * 7.))); col += mix(vec3(.70, .80, 1.), vec3(1., .82, .60), h(c + 93.)) * s * (.12 + .55 * pow(h(c + 94.), 3.)); }
        o = vec4(col * uK, 1.);
      }` }, ADD)));
    m.renderOrder = -9; return { m, u };
  }
  /* a small bright point with a thin ring: the place that a label speaks of */
  function marker() {
    const u = { uPx: U(1) }, g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(3), 3));
    const m = new T.Points(g, mat(Object.assign({ uniforms: u, vertexShader: "uniform float uPx; void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); gl_PointSize = 20. * uPx; }",
      fragmentShader: "out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; float core = exp(-d * d * 26.), ring = exp(-pow((d - .66) / .085, 2.)); float a = clamp(core * 1.4 + ring * .8, 0., 1.), back = smoothstep(1., .6, d) * .45; o = vec4(vec3(1., .96, .86) * a * 1.6, max(a, back)); }" }, OVER)));
    m.frustumCulled = false; m.renderOrder = 9; return { m, u };
  }
  /* old round clusters of stars in the wide halo: 0 around the Milky Way, 1 around Andromeda */
  function clusters(count, each) {
    const r = rng(23), n = count * 2 * each, p = new Float32Array(n * 3), a = new Float32Array(n * 2), gs = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.28319 * r());
    for (let k = 0, i = 0; k < count * 2; k++) { const w = k % 2, rad = 7 + 46 * Math.pow(r(), 1.7), z = r() * 2 - 1, f = r() * 6.2832, q = Math.sqrt(1 - z * z), c = [rad * q * Math.cos(f), rad * z, rad * q * Math.sin(f)], size = 0.25 + 0.3 * r(); for (let j = 0; j < each; j++, i++) { const s = size * (j % 3 ? 0.5 : 1.3); p.set([c[0] + gs() * s, c[1] + gs() * s, c[2] + gs() * s], i * 3); a.set([w, j ? 0.3 + r() * 0.5 : 2.6], i * 2); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("aA", new T.BufferAttribute(a, 2));
    const u = { uC: U([new T.Vector3(), new T.Vector3()]), uPx: U(800), uK: U(1) }, m = new T.Points(g, mat(Object.assign({ uniforms: u, vertexShader: "in vec2 aA; uniform vec3 uC[2]; uniform float uPx, uK; out vec3 c; void main(){ vec4 v = viewMatrix * vec4(position + uC[int(aA.x)], 1.); float d = max(-v.z, .1), s = .11 * aA.y * uPx / d, b = 1.; if (s < 1.6) { b = max(s * s / 2.56, .25); s = 1.6; } s = min(s, 5.); c = vec3(1., .82, .60) * b * uK * (aA.y > 2. ? .12 : .34) * smoothstep(1., 9., d); gl_Position = projectionMatrix * v; gl_PointSize = s; }",
      fragmentShader: "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * smoothstep(1., 0., d), 1.); }" }, ADD)));
    m.frustumCulled = false; m.renderOrder = 8; return { m, u };
  }
  /* -------------------------------------------------------------------------------- full-screen pictures ------------ */
  const RAY = `in vec2 v; out vec4 o; uniform vec3 uX, uY, uZ; uniform float uS, uT;
    vec3 ray(){ return normalize(uZ + uX * (v.x * 2. - 1.) + uY * (v.y * 2. - 1.)); }
    float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    vec3 starLayer(vec3 rd, float scale, float th, float tw){ vec3 g = rd * scale, c = floor(g); float h = h31(c); if (h < th) return vec3(0.); vec3 off = vec3(h31(c + 1.1), h31(c + 2.3), h31(c + 3.7)) - .5; float d = length(fract(g) - .5 - off * .5); float k = (h - th) / (1. - th); float t = 1. + tw * .35 * sin(uS * (2. + 5. * h31(c + 5.)) + h * 40.); return mix(vec3(.65, .76, 1.), vec3(1., .80, .58), h31(c + 8.)) * smoothstep(.22, .03, d) * (.12 + 1.6 * k * k * k) * t; }`;
  const rayU = () => ({ uN: U(K.noiseBlock()), uX: U(new T.Vector3()), uY: U(new T.Vector3()), uZ: U(new T.Vector3()), uS: U(0), uT: U(0) });
  function aimRay(u, cam) { const e = cam.matrixWorld.elements, f = Math.tan(cam.fov * Math.PI / 360); u.uX.value.set(e[0], e[1], e[2]).multiplyScalar(f * cam.aspect); u.uY.value.set(e[4], e[5], e[6]).multiplyScalar(f); u.uZ.value.set(-e[8], -e[9], -e[10]); }

  /* The night over a still salt lake, more than three billion years from now: the band of the Milky Way, Andromeda as it
     really stands in the run (its plane is cut by each line of sight), faint airglow, ranges, rocks and their reflections. */
  function sky(low) {
    const u = Object.assign(rayU(), { uR: U(new T.Vector3()), uU: U(new T.Vector3()), uF: U(new T.Vector3()), uBand: U(new T.Vector3()), uHeart: U(new T.Vector3()), uM: U(new T.Vector3()), uMA: U(new T.Vector3()), uMB: U(new T.Vector3()), uNear: U(1), uFov: U(1), uSkyMap: U(null), uMWOn: U(0), uLake: U(null), uLakeOn: U(0), uAz: U(0) });
    const m = full(mat({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: FULL, fragmentShader: NOISE + GALAXY + RAY + `
      uniform vec3 uR, uU, uF, uBand, uHeart, uM, uMA, uMB; uniform float uNear, uFov, uMWOn, uLakeOn, uAz; uniform sampler2D uSkyMap, uLake;
      vec3 heaven(vec3 rd, float el){
        float hz = exp(-max(el, 0.) * 7.);
        vec3 col = mix(vec3(.0045, .0085, .024), vec3(.016, .040, .070), exp(-max(el, 0.) * 3.2));
        /* airglow in soft stripes near the horizon */
        float st = fbm(vec3(atan(rd.x, rd.z) * .11, el * 1.9, .3 + uS * .002));
        col += vec3(.014, .070, .046) * exp(-pow((el - .075 - (st - .5) * .08) / .048, 2.)) * (.35 + 1.3 * st) + vec3(.085, .032, .018) * exp(-pow((el - .012) / .045, 2.));
        /* the Milky Way from inside */
        float b = dot(rd, uBand), along = dot(rd, uHeart); vec3 q = rd * .9;
        vec3 wq = q + (vec3(fbm(q * .9), fbm(q * .9 + .31), fbm(q * .9 + .67)) - .5) * .07;
        float n = fbm(wq * 1.5), m = fbm(wq * 4.3 + .2), f = fbm(wq * 12. + .6), heart = pow(max(along * .5 + .5, 0.), 3.);
        float bb = b + (n - .5) * .07;
        float band = exp(-pow(bb / (.050 + .070 * heart), 2.)), wide = exp(-pow(bb / (.17 + .12 * heart), 2.));
        float cl = .36 + 1.3 * pow(max(m - .32, 0.) * 1.6, 2.) + .9 * pow(max(f - .36, 0.) * 1.7, 2.) + .5 * texture(uN, wq * 37.).b * texture(uN, wq * 83. + .4).b;
        vec3 bc = mix(vec3(.28, .38, .68), vec3(.88, .72, .58), heart);
        vec3 milky = bc * band * cl * (.085 + .40 * heart) + bc * wide * (.008 + .026 * heart) + vec3(1., .74, .46) * exp(-pow(bb / .12, 2.)) * pow(max(along, 0.), 14.) * .30 * (.5 + f);
        vec3 flat_ = vec3(dot(rd, uHeart), b * 2.0, dot(rd, cross(uBand, uHeart)));
        float t1 = fbm(flat_ * 2.3 + .7), t2 = fbm(flat_ * 6.1 + .2), t3 = fbm(flat_ * 15. + .5);
        float rift = exp(-pow((b + (t1 - .5) * .13 + (t2 - .5) * .05 - .006) / (.020 + .030 * heart + .03 * (t2 - .35)), 2.)) * smoothstep(.30, .58, t1 * .5 + t2 * .5);
        rift = clamp(rift * 1.2 + smoothstep(.56, .72, t2 * .72 + t3 * .28) * band * .45, 0., .90);
        milky *= mix(vec3(1.), vec3(.16, .13, .15), rift);
        milky += vec3(1.1, .16, .36) * smoothstep(.70, .76, fbm(wq * 23. + 1.7)) * exp(-pow(b / .045, 2.)) * .14;
        /* the real Milky Way (NASA Deep Star Maps 2020), laid along our own disc: galactic direction, then the map's sky coordinates */
        if (uMWOn > .5) { vec3 gd = vec3(along, dot(rd, cross(uBand, uHeart)), b);
          vec3 eq = vec3(dot(gd, vec3(-.05488, .49411, -.86767)), dot(gd, vec3(-.87344, -.44483, -.19808)), dot(gd, vec3(-.48384, .74698, .45598)));
          vec2 mc = vec2(.5 + atan(-eq.y, eq.x) / 6.2831853, .5 + asin(clamp(eq.z, -1., 1.)) / 3.14159265);
          vec3 mv = textureLod(uSkyMap, mc, 0.).rgb; milky = max(mv * mv * .22 - .0024, 0.) * 1.5; rift *= .3; }
        col += milky;
        float dim = 1. - rift * .7;
        col += starLayer(rd, 70., .965 - .02 * wide, 1.) * dim + starLayer(rd, 190., .955 - .07 * band, .6) * .55 * dim + starLayer(rd, 420., .93 - .12 * band, 0.) * .26 * dim * (.2 + band + wide * .5) + starLayer(rd, 22., .965, 1.) * 1.3;
        /* Andromeda: where this line of sight meets its disc */
        float den = dot(rd, uMB), D = length(uM); vec3 g = vec3(0.); float hide = 0.;
        vec3 nA = normalize(cross(uMA, uMB)); float dn = dot(rd, nA);
        if (abs(dn) > .02) { float t = dot(uM, nA) / dn; if (t > 0.) { vec3 p = rd * t - uM; vec4 G = galaxy(vec2(dot(p, uMA), dot(p, uMB)), 1., t * .0011); float k = smoothstep(.02, .2, abs(dn)); g = G.rgb * k; hide = G.a * k; } }
        /* with the baked run: its picture of Andromeda, looked up where this direction (or its mirror image) falls */
        float c = dot(rd, uM) / D; if (c > 0.) { float miss = length(cross(uM, rd)); g += vec3(1., .80, .54) * exp(-miss / 2.4) * .36 * (1. - hide * .6) + vec3(.34, .40, .66) * exp(-miss / 13.) * .045; }
        col = col * (1. - hide * .84) + g * 1.75;
        return col * (1. - hz * .18);
      }
      float ridgeLine(float az, float k, float base, float amp){ vec3 p = vec3(cos(az), sin(az), k) * .42; float h = fbm(p) * 1.6 + texture(uN, p * 3.3).r * .34 + texture(uN, p * 11.).r * .09 - 1.0; return base + amp * h; }
      void main(){
        vec3 rd = ray(); vec3 l = vec3(dot(rd, uR), dot(rd, uU), dot(rd, uF)); float el = asin(clamp(l.y, -1., 1.)), az = atan(l.x, l.z);
        float shore = -.004;
        bool water = el < shore; vec3 look = rd; float wel = el; float wob = 0.;
        if (water) { vec2 gp = vec2(l.x, l.z) / max(-l.y, .02); float w1 = fbm(vec3(gp.x * .045, gp.y * .16, uS * .010)) - .5, w2 = texture(uN, vec3(gp.x * .09, gp.y * .5, uS * .022)).r - .5; wob = w1;
          vec3 mir = vec3(l.x + (w1 * .012 + w2 * .006), -l.y - 2. * shore + (w1 * .030 + w2 * .020) * smoothstep(.0, .12, -el), l.z); mir = normalize(mir); look = uR * mir.x + uU * mir.y + uF * mir.z; wel = asin(clamp(mir.y, -1., 1.)); az = atan(mir.x, mir.z); }
        vec3 col = heaven(look, wel);
        /* two ranges, the far one softened by the air */
        float fa = ridgeLine(az, .2, .050, .085), mid = ridgeLine(az + 2.3, .9, .020, .070) - .045 * exp(-az * az * 5.), px = .0022;
        float m1 = smoothstep(fa + px, fa - px, wel), m2 = smoothstep(mid + px, mid - px, wel);
        vec3 rock1 = vec3(.0085, .0160, .033) + vec3(.012, .030, .030) * exp(-max(wel, 0.) * 40.) + vec3(.012, .016, .028) * smoothstep(.55, .75, fbm(vec3(az * .6, wel * 4., .1))) * smoothstep(fa - .045, fa, wel);
        vec3 rock2 = vec3(.0028, .0050, .0110) + vec3(.008, .016, .018) * exp(-max(wel, 0.) * 55.);
        if (uLakeOn < .5) { col = mix(col, rock1, m1); col += vec3(.04, .07, .09) * smoothstep(.0035, 0., abs(wel - fa)) * (1. - m2) * .5; col = mix(col, rock2, m2); }
        else { /* the true horizon from the Salar de Uyuni: the volcano Tunupa to the north, lit by a low pale light */
          vec2 lc = vec2(fract((az + uAz) / 6.2831853 + .5), (degrees(wel - shore) + .5) / 9.5);
          if (lc.y < 1.) { vec3 k = textureLod(uLake, vec2(lc.x, max(lc.y, .056)), 0.).rgb;
            float far_ = k.g * k.g * 120.; float air = 1. - exp(-far_ / 55.);
            float grain = texture(uN, vec3(az * 9., wel * 30., .5)).b;
            vec3 rock = vec3(.0016, .0028, .0062) + vec3(.020, .031, .056) * pow(k.r, 1.6) * (.7 + .6 * grain);
            rock = mix(rock, vec3(.012, .030, .044) + vec3(.014, .022, .020) * exp(-max(wel, 0.) * 40.), air * .85);
            col = mix(col, rock, smoothstep(0., 1., k.b)); } }
        if (water) { float graze = exp(el * 3.6); col *= (.30 + .55 * graze) * (1. + wob * .5); col += vec3(.004, .009, .017);
          /* salt crust: broken pale plates that come closer to the eye */
          vec2 gp = vec2(dot(rd, uR), dot(rd, uF)) / max(-l.y, .02);
          float crust = smoothstep(.50, .60, fbm(vec3(gp * .075, .5)) + .22 * smoothstep(-.10, -.34, el) - .10);
          float crack = smoothstep(.72, .93, ridge(vec3(gp * .30, .2)));
          vec3 salt = vec3(.022, .030, .050) * (.45 + 1.2 * fbm(vec3(gp * .5, .8))) * (1. - .75 * crack) + vec3(.020, .024, .040) * exp(el * 8.);
          col = mix(col, salt, crust * smoothstep(-.006, -.04, el)); }
        /* near rocks left and right, dark against the water */
        float naz = atan(l.x, l.z) * uNear, rk = -.30 * uFov + uFov * (uNear * uFov > 1.5 ? .45 : 1.) * (.17 * smoothstep(.16, .52, naz) + .20 * smoothstep(-.20, -.56, naz)) + (fbm(vec3(naz * .9, 0., .4)) - .5) * .11 * uFov + (smoothstep(.40, .60, texture(uN, vec3(naz * 1.7, .3, .7)).r) - .5) * .040 * uFov + (texture(uN, vec3(naz * 4.5, .6, .2)).r - .5) * .010;
        float m3 = smoothstep(rk + px, rk - px, el);
        vec3 near = vec3(.0020, .0032, .0065) + vec3(.018, .032, .052) * smoothstep(.009, 0., rk - el) * (.3 + fbm(vec3(naz * 3., el * 7., .2))) + vec3(.004, .006, .011) * fbm(vec3(naz * 2.2, el * 5., .9));
        col = mix(col, near, m3);
        o = vec4(col, 1.);
      }` }));
    const scene = new T.Scene(); scene.add(m); return { scene, u };
  }

  /* The two giant black holes, drawn enlarged: each bends what lies behind it and wears its own ring of hot gas; the run
     ends with ripples going out and one hole left. All places are in half screen heights, centre of the picture at uMid. */
  function holes() {
    const u = Object.assign(rayU(), { uAsp: U(1), uMid: U(new T.Vector2()), uZoom: U(1), uH1: U(new T.Vector3()), uH2: U(new T.Vector3()), uWave: U(0), uPhase: U(0), uRing: U(-1), uFlash: U(0) });
    const m = full(mat({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: FULL, fragmentShader: NOISE + RAY + `
      uniform float uAsp, uZoom, uWave, uPhase, uRing, uFlash; uniform vec2 uMid; uniform vec3 uH1, uH2;
      vec3 backdrop(vec2 p){
        vec3 q = vec3(p * .21, .37); vec2 w = vec2(fbm(q + uS * .002), fbm(q + .53)) - .5; vec3 a = vec3((p + w * .9) * .19, .2);
        float n = fbm(a), f = ridge(a * 2.1 + n * .4), m = fbm(a * 4.6 + .3), r = length(p * vec2(.8, 1.));
        vec3 col = vec3(.004, .005, .011);
        col += vec3(.17, .055, .022) * pow(smoothstep(.34, .72, n * .7 + f * .45), 2.) * exp(-r * .8) * (.5 + 2.4 * m * m);
        col += vec3(.020, .045, .125) * smoothstep(.42, .75, fbm(a * 1.4 + 2.7)) * (.3 + 1.6 * f * f);
        col += vec3(.55, .30, .14) * exp(-r * r * 2.6) * .16 * (.5 + m);
        col *= 1. - .8 * smoothstep(.52, .78, ridge(a * 1.5 + 4.1) * .7 + m * .4);
        vec2 g = p * 26.; vec2 c = floor(g); float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); if (h > .93) col += mix(vec3(.7, .8, 1.), vec3(1., .8, .55), fract(h * 37.)) * smoothstep(.20, .02, length(fract(g) - .5 - (vec2(fract(h * 91.), fract(h * 53.)) - .5) * .5)) * (h - .93) * 16.;
        g = p * 9.; c = floor(g); h = fract(sin(dot(c, vec2(269.5, 183.3))) * 43758.5453); if (h > .93) col += vec3(1., .88, .72) * smoothstep(.13, .01, length(fract(g) - .5 - (vec2(fract(h * 91.), fract(h * 53.)) - .5) * .6)) * (h - .93) * 30.;
        return col;
      }
      /* the ring of hot gas at place e of its own plane, in hole radii. Inner gas laps the outer; left to run, the streaks
         would wind up finer than a pixel, so two pictures of the gas, each wound for four seconds, take turns */
      vec4 ringGas(vec2 e, float spin, vec3 tint){
        float r = length(e); if (r < 1.45 || r > 4.3) return vec4(0.); float an0 = atan(e.y, e.x) - uPhase * .2 - uS * spin * .55, st = 0., fine = 0.;
        for (int k = 0; k < 2; k++) {
          float c = uS / 4. + float(k) * .5, f = fract(c), w = 1. - abs(2. * f - 1.), an = an0 - (f - .5) * 4. * spin * (1.67 / r - .55), z = fract(floor(c) * .37 + float(k) * .19);
          st += w * fbm(vec3(cos(an) * .42 + z, sin(an) * .42, r * .36)); fine += w * texture(uN, vec3(cos(an) * .8, sin(an) * .8 + z, r * 1.3)).r;
        }
        float a = smoothstep(1.45, 1.85, r) * smoothstep(4.3, 2.3, r + (st - .5) * 1.6);
        vec3 col = mix(vec3(1.7, 1.25, .85), tint, smoothstep(1.6, 3.2, r)) * (.18 + 2.2 * pow(max(st - .28, 0.) * 2., 2.) + .5 * fine) * (1.9 / (r * r * .5 + .4));
        return vec4(col * a, a * .7);
      }
      void main(){
        vec2 p = (v - .5) * vec2(uAsp, 1.) * 2.; p = (p - uMid) / uZoom;
        /* ripples of space: two arms going outwards from the pair */
        float r = length(p) + 1e-4, ang = atan(p.y, p.x); float rip = sin(r * 17. - uPhase + 2. * ang) * uWave * smoothstep(.15, .6, r) / (.6 + r);
        float rd_ = uRing >= 0. ? exp(-pow((r - uRing) / .11, 2.)) : 0.;
        vec2 wp = p + p / r * (rip * .055 + rd_ * .09 * sin((r - uRing) * 30.));
        vec2 src = wp; float shadow = 0., glowRing = 0.;
        for (int i = 0; i < 2; i++) { vec3 H = i == 0 ? uH1 : uH2; if (H.z <= 0.) continue; vec2 d = wp - H.xy; float E = H.z * 2.1; src -= E * E * d / (dot(d, d) + H.z * H.z * .25); }
        vec3 col = backdrop(src * .9) * .22;      // little gas round them, so that the holes and their rings stand in the dark
        col += vec3(.40, .56, 1.) * pow(max(rip * 3.2, 0.), 2.) * .07 + vec3(.55, .72, 1.) * rd_ * .28;
        for (int i = 0; i < 2; i++) {
          vec3 H = i == 0 ? uH1 : uH2; if (H.z <= 0.) continue; float R = H.z; vec2 d = (wp - H.xy) / R; float L = length(d);
          if (L > 7.) continue;
          float tilt = i == 0 ? .30 : -.42; float c = cos(tilt), s = sin(tilt); vec2 q = mat2(c, -s, s, c) * d;
          vec3 tint = i == 0 ? vec3(1.6, .50, .13) : vec3(1.35, .75, .34); float spin = i == 0 ? 2.2 : 3.4, incl = i == 0 ? .20 : .26;
          float beam = 1. + .9 * clamp(-q.x / 2.6, -1., 1.);
          /* the shadow swallows what is behind */
          float sh = smoothstep(1.07, .97, L); col *= 1. - sh;
          /* far side of the ring, lifted over the top by the bending of light */
          float E = 1.75; vec2 sq = q - q * (E * E / (L * L + .05));
          if (L > 1.) { vec4 g = ringGas(vec2(sq.x, abs(sq.y) / .62), spin, tint); float k = mix(.45, 1., smoothstep(-.9, .9, q.y)); col = col * (1. - g.a * k * smoothstep(1., 1.15, L)) + g.rgb * beam * k * smoothstep(1., 1.12, L); }
          /* the thin ring of light that has gone once round */
          col += vec3(1.7, 1.15, .66) * (exp(-pow((L - 1.09) / .040, 2.)) * 1.5 + exp(-pow((L - 1.13) / .19, 2.)) * .15 * smoothstep(1., 1.1, L)) * beam;
          /* near side, in front of the hole */
          if (q.y < .24) { vec4 g = ringGas(vec2(q.x, q.y / incl), spin, tint) * smoothstep(.24, -.10, q.y); col = col * (1. - g.a) + g.rgb * beam * 1.15; }
          col += tint * exp(-L * .9) * .02 * smoothstep(.98, 1.2, L);
        }
        col += vec3(1., .86, .66) * uFlash * exp(-r * r * 9.) * .55 + vec3(.6, .7, 1.) * uFlash * .025;
        o = vec4(col, 1.);
      }` }));
    const scene = new T.Scene(); scene.add(m); return { scene, u };
  }

  /* Two possible futures: the one large galaxy, and the two that pass each other and go their ways. */
  function futures() {
    const u = Object.assign(rayU(), { uAsp: U(1), uA: U(new T.Vector2()), uB: U(new T.Vector2()), uSA: U(1), uSB: U(1), uGo: U(0) });
    const m = full(mat({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: FULL, fragmentShader: NOISE + GALAXY + RAY + `
      uniform float uAsp, uSA, uSB, uGo; uniform vec2 uA, uB;
      vec3 one(vec2 p){
        vec2 q = mat2(.93, -.37, .37, .93) * p; q.y /= .74; float r = length(q), a = atan(q.y, q.x), g = texture(uN, vec3(q * .011, .2)).b;
        vec3 col = mix(vec3(1., .80, .50), vec3(1., .53, .22), smoothstep(1., 26., r)) * (.80 * exp(-pow(r / 3.8, .74)) + .42 * exp(-r * r / 8.) + .04 * exp(-r / 17.)) * (.9 + .2 * g);
        for (int i = 0; i < 3; i++) { float fi = float(i), R = 17. + fi * 8.; col += vec3(1., .70, .40) * exp(-pow((r - R) / (r < R ? 2.6 : .7), 2.)) * smoothstep(.1, .92, cos(a - (mod(fi, 2.) * 3.14159 + .35))) * (.034 - fi * .007); }
        vec2 c = p * .9; vec2 cell = floor(c); float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); if (h > .93 && r < 40.) col += vec3(1., .78, .48) * smoothstep(.22, .03, length(fract(c) - .5)) * (h - .93) * 9. * exp(-r / 14.);
        return col * smoothstep(44., 24., r);
      }
      /* a disc seen at a slant, its outer arms drawn out by the passing */
      vec4 pulled(vec2 p, float w, float ang, float flat_, float dir){
        float c = cos(ang), s = sin(ang); vec2 q = mat2(c, -s, s, c) * p; q.y /= flat_; float r = length(q);
        float t = smoothstep(7., 24., r) * uGo; float ct = cos(t * .7 * dir), st = sin(t * .7 * dir); q = mat2(ct, -st, st, ct) * q / (1. + .25 * t * max(cos(atan(q.y, q.x) * 2.), 0.));
        return galaxy(q, w, .15);
      }
      vec3 tail(vec2 p, vec2 from, vec2 to, float bend){ vec2 d = to - from; float L = length(d); d /= L; vec2 q = p - from; float x = dot(q, d) / L, y = dot(q, vec2(-d.y, d.x)) - sin(clamp(x, 0., 1.) * 3.14159) * bend; if (x < 0. || x > 1.) return vec3(0.); float w = 1.6 + 4. * x; float n = fbm(vec3(p * .05, .4)); return vec3(.30, .47, .95) * exp(-y * y / (w * w)) * (1. - x) * smoothstep(0., .15, x) * (.05 + .34 * pow(n, 2.)); }
      void main(){
        vec2 p = (v - .5) * vec2(uAsp, 1.) * 2.; vec3 rd = ray();
        vec3 col = vec3(.0030, .0042, .0105) + starLayer(rd, 90., .97, 1.) * .8 + starLayer(rd, 230., .965, 0.) * .35;
        col += vec3(.012, .018, .040) * fbm(rd * 1.3) * fbm(rd * 3.1 + .4) * 1.6;
        /* the first future */
        vec2 a = (p - uA) / uSA * 30.; if (length(a) < 46.) col += one(a);
        /* the second: they go apart, each keeping its shape, a faint bridge left behind */
        vec2 b = (p - uB) / uSB * 30.; vec2 w = vec2(1.0, .56) * (11. + 12. * uGo);
        col += tail(b, -w, vec2(6., -9.) * uGo, 5.) + tail(b, w, vec2(-6., 9.) * uGo, -5.) + tail(b, -w, -w + vec2(-15., 13.) * uGo, 4.) + tail(b, w, w + vec2(15., -13.) * uGo, -4.);
        vec4 g1 = pulled((b + w) * 1.55, 0., .5, .52, 1.); col = col * (1. - g1.a * .7) + g1.rgb * .95;
        vec4 g2 = pulled((b - w) * 1.45, 1., -.75, .40, -1.); col = col * (1. - g2.a * .7) + g2.rgb * .95;
        /* a soft seam of light between the two */
        vec2 n = normalize(uB - uA), m = (uA + uB) * .5; float dl = dot(p - m, n), al = dot(p - m, vec2(-n.y, n.x));
        col += vec3(.10, .13, .24) * exp(-dl * dl * 9000.) * smoothstep(.75, .1, abs(al)) * .5;
        o = vec4(col, 1.);
      }` }));
    const scene = new T.Scene(); scene.add(m); return { scene, u };
  }

  /* ------------------------------------------------------------------------- the discs pulled by the big run (SKY-227) -- */
  /* The two centres of the offline run (tools/films/bake-collide.py: live dark halos, dynamical friction) from 3.4 to
     5.4 billion years, every 0.04, and the lean of the two discs after van der Marel et al. 2012. The outer discs are
     sheets of test stars that the two galaxies pull at along this orbit; each piece of sheet keeps the painted picture,
     so arms and dust lanes are drawn out into the tails and the bridge. */
  const RUN = { t0: 3.4, dt: 0.04, axes: [[[0.63705,-0.77082,0.0],[0.67852,0.56077,0.47449],[-0.36575,-0.30228,0.88026]],[[0.97454,0.22421,-0.0],[-0.07615,0.33099,0.94055],[0.21088,-0.91661,0.33964]]], c: [-91.6,40.71,0.32,77.2,-34.27,-0.01,-84.34,40.31,0.33,71.41,-33.78,0.06,-77.05,39.49,0.18,65.06,-33.3,-0.26,-69.53,38.98,0.29,58.57,-32.71,-0.16,-61.47,38.02,0.43,51.69,-32.11,-0.38,-53.28,36.64,0.39,44.78,-30.98,0.32,-44.94,35.25,0.32,37.95,-29.91,-0.07,-35.62,33.72,0.42,29.78,-28.48,-0.2,-25.76,31.49,0.53,21.9,-26.4,-0.04,-15.5,27.97,0.37,13.21,-23.83,-0.35,-5.06,23.62,0.3,4.2,-19.98,-0.32,5.91,16.75,0.21,-5,-13.92,-0.17,15.36,7.39,0.21,-12.48,-5.96,-0.43,22,-3.67,0.27,-17.76,3.19,-0.24,25.92,-14.61,0.03,-20.65,12.03,-0.24,28.3,-23.7,-0.2,-22.51,19.71,0.21,30.35,-31.12,-0.29,-23.88,26.19,0.27,31.9,-37.06,-0.29,-25.29,31.14,0.14,33.06,-41.7,-0.13,-26.42,35.46,0.52,34.54,-46,-0.17,-27.29,38.93,0.59,35.05,-49.75,-0.43,-28.16,41.76,0.37,35.63,-52.88,-0.61,-28.92,44.22,0.46,35.64,-54.84,-0.4,-29.29,46.26,0.48,35.9,-56.73,-0.35,-29.53,47.89,0.38,35.56,-58.58,-0.51,-29.74,49.46,0.92,35.1,-60.14,-0.65,-29.45,50.8,1.02,34.74,-61.17,-0.78,-29.3,51.48,0.62,33.9,-62.11,-1.09,-29.06,52.13,0.49,32.81,-62.48,-1.21,-28.4,52.73,0.44,31.94,-62.61,-1.18,-27.8,53.06,0.47,30.74,-62.62,-1.31,-27.16,53,0.36,29.36,-62.13,-1.28,-26.75,52.65,0.43,28.35,-61.39,-1.26,-26,52.35,0.72,26.83,-60.64,-1.45,-24.69,52,0.68,24.84,-58.98,-1.3,-23.48,51.11,0.36,23.44,-57.2,-1.15,-22.71,49.86,0.35,21.75,-55.25,-1.13,-21.58,48.73,0.32,19.89,-53.15,-1.2,-21.01,46.99,0.17,17.63,-50.65,-1.25,-19.98,45.43,0.53,15.33,-47.6,-1.12,-18.15,43.72,0.32,13.21,-44.2,-1.05,-16.68,41.32,-0.07,10.72,-40.3,-0.99,-15.02,38.93,-0.21,8.06,-36.06,-1.07,-13.41,35.97,-0.44,5.13,-30.78,-1.06,-11.82,32.28,-0.32,2.13,-24.81,-1.06,-9.96,28.01,-0.31,-0.84,-17.73,-1.09,-7.92,23.06,-0.21,-4.23,-8.97,-1.16,-5.84,16.62,-0.12,-7.78,4.32,-0.98,-3.95,6.82,-0.21,-4.58,17.1,0.31,-6.78,-2.57,-1,-3.08,23.34,0.55,-7.37,-6.65,-1.74,-3.22,25.78,0.71,-7.58,-8.25,-1.97] };
  const RUNN = RUN.c.length / 6;
  /* where the two centres are at g: [xyz of the Milky Way, xyz of Andromeda], smooth between the stored moments */
  function centres(g, out) {
    const x = Math.min(Math.max((g - RUN.t0) / RUN.dt, 0), RUNN - 1.0001), i = Math.floor(x), f = x - i, a = Math.max(i - 1, 0), d = Math.min(i + 2, RUNN - 1), f2 = f * f, f3 = f2 * f;
    for (let k = 0; k < 6; k++) { const p0 = RUN.c[a * 6 + k], p1 = RUN.c[i * 6 + k], p2 = RUN.c[i * 6 + 6 + k], p3 = RUN.c[d * 6 + k]; out[k] = p1 + 0.5 * f * (p2 - p0) + f2 * (p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3) + f3 * (1.5 * (p1 - p2) + 0.5 * (p3 - p0)); }
    return out;
  }
  /* gals: the two galaxies' {M, a, m, b}; G and KMS as in the film. Returns the meshes and set(g, centres, turn). */
  async function sheets(gals, G, KMS, low) {
    const G0 = 3.52, G1 = 4.12, DF = 0.04, F = Math.round((G1 - G0) / DF) + 1, NR = low ? 80 : 130, NA = low ? 220 : 320, W = 1024, H = Math.ceil(NR * NA / W), h = 0.004;
    const half = T.DataUtils.toHalfFloat, c = new Float64Array(6), out = [];
    for (let w = 0; w < 2; w++) {
      const me = gals[w], it = gals[1 - w], A = RUN.axes[w][0], B = RUN.axes[w][1], r0 = 8, r1 = w ? 31 : 25, n = NR * NA, P = new Float64Array(n * 3), V = new Float64Array(n * 3), pos = new Uint16Array(W * H * F * 4), now = new Float32Array(n * 3);
      const acc = (g, x, y, z) => g.M / ((x + g.a) * (x + g.a) * x) + g.m / Math.pow(x * x + g.b * g.b, 1.5), K2 = G * KMS * KMS;
      for (let i = 0; i < NR; i++) { const r = r0 + (r1 - r0) * i / (NR - 1), om = Math.sqrt(K2 * acc(me, r));
        for (let j = 0; j < NA; j++) { const q = (i * NA + j) * 3, t = j / NA * 2 * Math.PI, cs = Math.cos(t), sn = Math.sin(t); for (let k = 0; k < 3; k++) { P[q + k] = r * (cs * A[k] + sn * B[k]); V[q + k] = om * r * (sn * A[k] - cs * B[k]); } } }
      let g = RUN.t0, last = performance.now();
      const kick = (dt) => { centres(g, c); const s = w ? -1 : 1, ox = s * (c[3] - c[0]), oy = s * (c[4] - c[1]), oz = s * (c[5] - c[2]), d = Math.sqrt(ox * ox + oy * oy + oz * oz), f0 = K2 * acc(it, Math.max(d, 1)), k = dt * K2, a1 = me.a, a2 = it.a;
        for (let q = 0; q < n * 3; q += 3) { const x = P[q], y = P[q + 1], z = P[q + 2], rr = x * x + y * y + z * z + 0.02, r = Math.sqrt(rr), p = rr + me.b * me.b, fm = me.M / ((r + a1) * (r + a1) * r) + me.m / (p * Math.sqrt(p)); const ex = ox - x, ey = oy - y, ez = oz - z, ss = ex * ex + ey * ey + ez * ez + 1, t = Math.sqrt(ss), u = ss + it.b * it.b, ft = it.M / ((t + a2) * (t + a2) * t) + it.m / (u * Math.sqrt(u));
          V[q] += k * (ft * ex - fm * x) - dt * f0 * ox; V[q + 1] += k * (ft * ey - fm * y) - dt * f0 * oy; V[q + 2] += k * (ft * ez - fm * z) - dt * f0 * oz; } };
      for (let f = 0; f < F; f++) {
        const to = G0 + f * DF, steps = Math.round((to - g) / h);
        for (let s = 0; s < steps; s++) { kick(h / 2); for (let q = 0; q < n * 3; q++) P[q] += V[q] * h; g += h; kick(h / 2); if (performance.now() - last > 40) { await new Promise((ok) => setTimeout(ok, 0)); last = performance.now(); } }
        g = to; now.set(P);
        /* how much each piece of the sheet has been stretched: its area over its area at the start */
        for (let i = 0; i < NR; i++) { const r = r0 + (r1 - r0) * i / (NR - 1), a0 = r * (r1 - r0) / (NR - 1) * 2 * Math.PI / NA, iu = Math.max(i - 1, 0), id = Math.min(i + 1, NR - 1);
          for (let j = 0; j < NA; j++) { const q = (i * NA + j) * 3, u = (iu * NA + j) * 3, d = (id * NA + j) * 3, l = (i * NA + (j + NA - 1) % NA) * 3, rt = (i * NA + (j + 1) % NA) * 3, k = id - iu, ax = (now[d] - now[u]) / k, ay = (now[d + 1] - now[u + 1]) / k, az = (now[d + 2] - now[u + 2]) / k, bx = (now[rt] - now[l]) / 2, by = (now[rt + 1] - now[l + 1]) / 2, bz = (now[rt + 2] - now[l + 2]) / 2;
            const st = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / a0, o = (f * W * H + i * NA + j) * 4; pos[o] = half(now[q]); pos[o + 1] = half(now[q + 1]); pos[o + 2] = half(now[q + 2]); pos[o + 3] = half(Math.min(st, 100)); } }
      }
      const tex = new T.DataArrayTexture(pos, W, H, F); tex.format = T.RGBAFormat; tex.type = T.HalfFloatType; tex.minFilter = tex.magFilter = T.NearestFilter; tex.needsUpdate = true;
      const u = { uUp: U(new T.Vector3().crossVectors(new T.Vector3(...A), new T.Vector3(...B))), uN: U(K.noiseBlock()), uP: { value: tex }, uF: U(0), uC: U(new T.Vector3()), uTurn: U(0), uDt: U(0), uK: U(1), uW: U(w), uTear: U(0), uOm: U(new T.Vector4(me.M, me.a, me.m, me.b)), uK2: U(K2), uNR: { value: NR }, uNA: { value: NA }, uR: U(new T.Vector2(r0, r1)), uPx: U(800) };
      const FETCH = `precision highp sampler2DArray; uniform sampler2DArray uP; uniform vec3 uC; uniform float uF; uniform int uNA;
        vec4 node(int i, int j){ int k = i * uNA + j; ivec2 at = ivec2(k % 1024, k / 1024); int f = int(floor(uF)), top = textureSize(uP, 0).z - 1; float x = uF - float(f);
          vec4 a = texelFetch(uP, ivec3(at, max(f - 1, 0)), 0), b = texelFetch(uP, ivec3(at, f), 0), c = texelFetch(uP, ivec3(at, min(f + 1, top)), 0), d = texelFetch(uP, ivec3(at, min(f + 2, top)), 0);
          return b + .5 * x * (c - a) + x * x * (a - 2.5 * b + 2. * c - .5 * d) + x * x * x * (1.5 * (b - c) + .5 * (d - a)); }\n`;
      /* the picture each piece of sheet carries, drawn once: across the angle, up the radius from 7 kpc to the edge */
      const RT = () => new T.WebGLRenderTarget(low ? 1024 : 2048, low ? 256 : 384, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true });
      const pics = [RT(), RT()], bake = [0, 1].map((part) => mat({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: "out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }",
        fragmentShader: NOISE + GALAXY + `in vec2 v; out vec4 o; uniform float uW; uniform vec2 uR;
        void main(){ float a = v.x * 6.2831853, r = mix(7., uR.y, v.y); vec2 q = r * vec2(cos(a), sin(a)); float rim = smoothstep(uR.y, uR.y * .55, r);
          ${part === 0 ? "o = galaxy(q, uW, .06);" : `/* the faint outer disc, which only shows once it is drawn out into arms: long threads of young stars */
          vec3 sq = vec3(cos(a) * 1.3, sin(a) * 1.3, r * .11 + uW * .37); float fil = ridge(sq * 1.6), n = fbm(sq * 3.1), fine = fbm(vec3(cos(a) * 7., sin(a) * 7., r * .55));
          float thread = smoothstep(.35, .95, fil) * (.4 + 1.2 * n) + .6 * smoothstep(.52, .75, fine);
          float patch_ = .35 + 1.4 * pow(smoothstep(.28, .78, fbm(vec3(q * .23, uW * .5 + .2))), 1.5);
          vec3 outer = mix(vec3(.66, .58, .54), vec3(.34, .50, .92), smoothstep(.45, .72, n)) * (.055 + .15 * thread) * patch_ * smoothstep(9., 14., r) * rim;
          outer += vec3(1.1, .24, .45) * pow(smoothstep(.66, .80, fbm(vec3(q * .55, .3))), 2.) * .22 * thread * rim;
          o = vec4(outer, 1.);`} }` }));
      /* the sheet */
      u.uMap = { value: pics[0].texture }; u.uOuter = { value: pics[1].texture };
      const geo = new T.InstancedBufferGeometry(), copies = low ? 3 : 5; geo.instanceCount = copies; u.uCopies = { value: copies }; const ij = new Float32Array(NR * (NA + 1) * 3), idx = new Uint32Array((NR - 1) * NA * 6);
      for (let i = 0; i < NR; i++) for (let j = 0; j <= NA; j++) ij.set([i, j, 0], (i * (NA + 1) + j) * 3);
      for (let i = 0, k = 0; i < NR - 1; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
      geo.setAttribute("position", new T.BufferAttribute(ij, 3)); geo.setIndex(new T.BufferAttribute(idx, 1));
      const m = new T.Mesh(geo, mat(Object.assign({ side: T.DoubleSide, uniforms: u, vertexShader: FETCH + `uniform int uNR; uniform float uTear; uniform float uCopies; uniform vec2 uR; uniform vec3 uUp; out vec2 ref; out float st; out float away;
        void main(){ int i = int(position.x), j = int(position.y); vec4 p = node(i, j % uNA); ref = vec2(mix(uR.x, uR.y, float(i) / float(uNR - 1)), position.y / float(uNA) * 6.2831853); st = max(p.w, 0.);
          /* stars do not all move alike: a few copies, each a little wider or tighter and lifted, give the arms their breadth */
          float c = (float(gl_InstanceID) + .5) / uCopies - .5, far_ = smoothstep(9., 19., length(p.xyz)) * uTear, wob = sin(ref.y * 3. + ref.x * .9 + float(gl_InstanceID) * 2.4);
          vec3 q = p.xyz * (1. + far_ * (.30 * c + .045 * wob)) + uUp * far_ * (c * 4.5 + wob * 1.1) * (mod(float(gl_InstanceID), 2.) * 2. - 1.);
          away = length(p.xyz); gl_Position = projectionMatrix * viewMatrix * vec4(uC + q, 1.); }`,
        fragmentShader: NOISE + `in vec2 ref; in float st; in float away; out vec4 o; uniform float uCopies; uniform float uK, uW, uTurn, uDt, uTear, uK2; uniform vec4 uOm; uniform vec2 uR; uniform sampler2D uMap, uOuter;
        void main(){ float r = ref.x, p2 = r * r + uOm.w * uOm.w, om = sqrt(uK2 * (uOm.x / ((r + uOm.y) * (r + uOm.y) * r) + uOm.z / (p2 * sqrt(p2))));
          /* this piece of sheet shows the part of the painted disc it would be passing now, had nothing pulled it */
          vec2 at = vec2((ref.y - om * uDt - uTurn) / 6.2831853, (r - 7.) / (uR.y - 7.));
          vec4 g = texture(uMap, at); vec3 outer = texture(uOuter, at).rgb * uTear;
          /* light spread over a larger area is fainter; squeezed together it is brighter */
          float s = max(st, .05), bright = min(pow(s, -.5), .85) * smoothstep(34., 12., s);
          /* near its own middle a galaxy is drawn by the painted disc; the sheet is what has been pulled away from it */
          float in0 = mix(11., 15., uW), k = uK * smoothstep(9., 12., r) * smoothstep(in0, in0 + 9., away), share = mix(1., 1. / uCopies, smoothstep(10., 16., r) * uTear);
          /* clumps of stars and thin dark lanes that are carried along with the material */
          vec2 cq = vec2(cos(ref.y), sin(ref.y)); float n1 = fbm(vec3(cq * r * .16, uW * .4 + .3)), n2 = fbm(vec3(cq * r * .55, uW * .4 + .7));
          float clump = mix(1., .18 + 2.1 * pow(smoothstep(.30, .72, n1 * .62 + n2 * .38), 1.6), uTear), lane = 1. - .65 * uTear * smoothstep(.55, .70, fbm(vec3(cq * r * .30 + 3., .2)));
          vec3 col = g.rgb + outer * (1. - g.a); col = mix(col, dot(col, vec3(.3, .5, .2)) * vec3(.92, .97, 1.12), .3 * smoothstep(11., 19., r) * uTear);      // drawn out, most of the light is that of older stars
          /* close round a galaxy many turns of the sheet lie on one another: they are held down so that the disc and the long tails read */
          float wound = mix(.34, 1.8, smoothstep(20., 46., away)); wound = mix(1., wound, uTear);
          o = vec4(col * wound * bright * k * share * clump * lane * mix(1., .85, smoothstep(12., 20., r) * uTear), g.a * clamp(1. / s, 0., 1.) * k * share * .8 * wound); }` }, OVER)));
      m.frustumCulled = false;
      /* single young clusters and pink nurseries riding on the sheet */
      const ns = low ? 2600 : 9000, sp = new Float32Array(ns * 3), lk = new Float32Array(ns * 4), rnd = K.rng(71 + w);
      for (let i = 0; i < ns; i++) { const r = 9 + (r1 - 10) * Math.pow(rnd(), 1.3), pink = rnd() < 0.16, wm = rnd() < 0.2; sp.set([(r - r0) / (r1 - r0) * (NR - 1), rnd() * NA, 0], i * 3); lk.set(pink ? [1, 0.34, 0.55, 1.8] : wm ? [1, 0.82, 0.6, 0.8] : [0.62, 0.75, 1, 0.55 + 3.6 * Math.pow(rnd(), 9)], i * 4); }
      const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(sp, 3)); sg.setAttribute("look", new T.BufferAttribute(lk, 4));
      const pts = new T.Points(sg, mat(Object.assign({ uniforms: u, vertexShader: FETCH + `in vec4 look; uniform float uTear, uPx, uK; uniform int uNR; out vec3 col;
        void main(){ int i = min(int(position.x), uNR - 2), j = int(position.y) % uNA; vec2 f = vec2(position.x - float(i), fract(position.y)); vec4 p = mix(mix(node(i, j), node(i, (j + 1) % uNA), f.y), mix(node(i + 1, j), node(i + 1, (j + 1) % uNA), f.y), f.x);
          vec4 v = viewMatrix * vec4(uC + p.xyz, 1.); gl_Position = projectionMatrix * v; float d = .22 * sqrt(look.a) * uPx / max(-v.z, 1.); gl_PointSize = clamp(d, 1.8, 14.); col = look.rgb * look.a * .42 * uK * uTear * min(d * d / 2.25, 1.) * smoothstep(12., 3., p.w) * smoothstep(12., 20., length(p.xyz)); }`,
        fragmentShader: "in vec3 col; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; o = vec4(col * exp(-r * r * 4.) * step(r, 1.), 0.); }" }, ADD)));
      pts.frustumCulled = false;
      out.push({ m, pts, u, pics, bake });
    }
    /* the pictures are drawn the first time the camera has need of them */
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Camera(), lone = new T.Scene(); quad.frustumCulled = false; lone.add(quad); let baked = false;
    const sheetsOnly = new T.Scene(); for (const d of out) sheetsOnly.add(d.m);
    const R2 = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }), sharp = R2(), wide = [R2(), R2()], size = new T.Vector2(), clear = new T.Color();
    const VS = "out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }";
    const blurU = { uT: U(null), uD: U(new T.Vector2()) }, blur = mat({ uniforms: blurU, depthTest: false, depthWrite: false, vertexShader: VS,
      fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uT; uniform vec2 uD; void main(){ vec4 s = vec4(0.); float n = 0.; for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 14.); s += w * texture(uT, v + uD * float(i)); n += w; } o = s / n; }" });
    const overU = { uA: U(sharp.texture), uB: U(wide[1].texture) }, over = new T.Scene(), cover = new T.Mesh(new T.PlaneGeometry(2, 2), mat(Object.assign({ uniforms: overU, vertexShader: VS,
      fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uA, uB; void main(){ vec4 s = texture(uA, v) * .72 + texture(uB, v) * .42; float l = dot(s.rgb, vec3(.3, .5, .2));\n        /* faint tails are lifted and the crowded rings held down, as in a long exposure shown on a screen */\n        vec3 c = s.rgb * (.50 * (1. - exp(-l * 9.)) / max(l * (1. + 1.1 * l), .056)); o = vec4(c, min(s.a, .9)); }" }, OVER)));
    cover.frustumCulled = false; over.add(cover);
    const gas = { on: false, steps: 0, over, draw(r, cam) {
      if (!baked) { baked = true; for (const d of out) d.bake.forEach((mm, i) => { quad.material = mm; r.setRenderTarget(d.pics[i]); r.render(lone, flat); }); }
      r.getDrawingBufferSize(size); const w = Math.max(4, Math.round(size.x * .6)), hh = Math.max(4, Math.round(size.y * .6)), qw = Math.max(4, w >> 1), qh = Math.max(4, hh >> 1);
      if (sharp.width !== w || sharp.height !== hh) { sharp.setSize(w, hh); wide[0].setSize(qw, qh); wide[1].setSize(qw, qh); }
      r.getClearColor(clear); const al = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(sharp); r.clear(); r.render(sheetsOnly, cam); r.setClearColor(clear, al);
      const step = Math.max(qh, qw) * .0024; quad.material = blur;
      blurU.uT.value = sharp.texture; blurU.uD.value.set(step / qw, 0); r.setRenderTarget(wide[0]); r.render(lone, flat);
      blurU.uT.value = wide[0].texture; blurU.uD.value.set(0, step / qh); r.setRenderTarget(wide[1]); r.render(lone, flat); r.setRenderTarget(null);
    } };
    return { discs: out, gas, set(g, cen, turn, k, px) { for (let w = 0; w < 2; w++) { const s = out[w], u = s.u; u.uF.value = Math.min(Math.max((g - G0) / DF, 0), F - 1); u.uC.value.copy(cen[w]); u.uTurn.value = turn[w]; u.uDt.value = g - RUN.t0; u.uTear.value = ease(3.72, 4.05, g); u.uK.value = k; u.uPx.value = px; } } };
  }

  window.FilmCollideFx = { RUN, centres, sheets, disc, tail, soft, elliptical, burstCore, stars, deepField, marker, clusters, sky, holes, futures, aimRay };
})();
