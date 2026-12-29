/* SKY-225: the things of the Earth film that a globe shader cannot do: rocks, planetesimals and broken pieces (built in Blender by
   tools/blender/earth_models.py), sprays of particles, plumes, a flash, the aurora. Every motion is a closed function of the time
   given to it, so the bar can be dragged anywhere. All shaders are made when the film is built. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, DATA = "./assets/films/data/";
  const v = (x) => ({ value: x }), V = () => ({ value: new T.Vector3() });

  /* ---------- the models ---------- */
  /* on phones the maps are made smaller before they go to the graphics chip */
  const texture = (name, max) => new Promise((ok, no) => new T.TextureLoader().load(DATA + name + ".webp", (t) => { if (max && t.image.width > max) { const c = document.createElement("canvas"); c.width = c.height = max; c.getContext("2d").drawImage(t.image, 0, 0, max, max); t.image = c; } t.anisotropy = 4; t.needsUpdate = true; ok(t); }, undefined, no));
  let cache = null;
  function models(low) {
    return cache || (cache = (async () => {
      const get = async (f, how) => { const r = await fetch(DATA + f); if (!r.ok) throw Error(f + " " + r.status); return r[how](); };
      const [info, bin] = await Promise.all([get("earth-models.json", "json"), get("earth-models.bin", "arrayBuffer")]), geo = {};
      for (const m of info.meshes) {
        const g = new T.BufferGeometry(), p = new Int16Array(bin, m.pos, m.verts * 3), n = new Int8Array(bin, m.nor, m.verts * 4), u = new Uint16Array(bin, m.uv, m.verts * 2);
        g.setAttribute("position", new T.BufferAttribute(Float32Array.from(p, (x) => x * m.scale), 3)); const nn = new Float32Array(m.verts * 3); for (let i = 0; i < m.verts; i++) for (let k = 0; k < 3; k++) nn[i * 3 + k] = n[i * 4 + k] / 127;
        g.setAttribute("normal", new T.BufferAttribute(nn, 3)); g.setAttribute("uv", new T.BufferAttribute(Float32Array.from(u, (x) => x / 65535), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(bin, m.idx, m.indices), 1)); geo[m.name] = g;
      }
      const [rn, ra, hn, ha] = await Promise.all([["earth-rocks-n", low && 512], ["earth-rocks-ao", low && 256], ["earth-hero-n", low && 768], ["earth-hero-ao", low && 256]].map(([n, max]) => texture(n, max)));
      return { geo, rocks: { n: rn, ao: ra }, hero: { n: hn, ao: ha } };
    })());
  }

  const EMBER = "vec3 ember(float k){ return mix(mix(vec3(.16, .006, .0), vec3(1.15, .12, .008), smoothstep(0., .45, k)), mix(vec3(2.6, .62, .05), vec3(4.6, 2.3, .55), smoothstep(.75, 1.1, k)), smoothstep(.4, .8, k)); }\n";

  /* light: uPoint = 0 the direction uSun, 1 the place uSun (the young Sun in the middle of the disc) */
  function rockMat(tex) {
    return K.mat({ uniforms: { uN: v(K.noiseBlock()), uNm: v(tex.n), uAo: v(tex.ao), uSun: { value: new T.Vector3(1, .3, .6) }, uPoint: v(0), uLight: { value: new T.Vector3(2.7, 2.5, 2.3) }, uFill: { value: new T.Vector3(.05, .05, .06) }, uRim: V(), uTint: { value: new T.Vector3(.185, .150, .122) }, uFogC: V(), uFogK: v(0), uT: v(0) },
      vertexShader: "in float aHeat; out vec2 vU; out vec3 vO, vW; out float vH; out mat3 vM; void main(){ mat4 m = modelMatrix; \n#ifdef USE_INSTANCING\n m = modelMatrix * instanceMatrix; \n#endif\n vM = mat3(normalize(m[0].xyz), normalize(m[1].xyz), normalize(m[2].xyz)); vU = uv; vO = position; vH = aHeat; vec4 w = m * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + EMBER + `in vec2 vU; in vec3 vO, vW; in float vH; in mat3 vM; out vec4 o; uniform sampler2D uNm, uAo; uniform vec3 uSun, uLight, uFill, uRim, uTint, uFogC; uniform float uPoint, uFogK, uT;
        void main(){ vec3 N = normalize(vM * (texture(uNm, vU).xyz * 2. - 1.)), Vd = normalize(cameraPosition - vW), L = normalize(uPoint > .5 ? uSun - vW : uSun); float ao = texture(uAo, vU).r; ao = pow(ao, 2.6);
          float a = texture(uN, vO * .55 + .2).r, b = texture(uN, vO * 2.3).b, c = texture(uN, vO * 7.1).a;
          vec3 grain = (vec3(texture(uN, vO * 5.3).b, texture(uN, vO * 5.3 + .4).b, texture(uN, vO * 5.3 + .7).b) - .5); N = normalize(N + grain * .55);
          vec3 alb = uTint * (.45 + 1.1 * a) * (.7 + .6 * b) * (.82 + .36 * c); alb = mix(alb, alb * vec3(1.35, .95, .70), smoothstep(.55, .72, texture(uN, vO * .9 + .7).b));
          float d = max(dot(N, L), 0.), back = pow(max(dot(-Vd, L), 0.) * .5 + .5, 3.), rim = pow(1. - max(dot(N, Vd), 0.), 3.);
          vec3 col = alb * (uLight * d * (.35 + .65 * ao) + uFill * (.6 + .4 * N.y) * ao) + uRim * rim * back * ao + uLight * alb * .25 * pow(max(dot(reflect(-L, N), Vd), 0.), 12.);
          if (vH > .001) { float cr = texture(uN, vO * .75 + .1).g * .7 + texture(uN, vO * 2.1).g * .3; col = col * (1. - .5 * vH) + ember(smoothstep(.62, .98, cr) * (.6 + .4 * vH)) * smoothstep(.60, .86, cr) * vH + ember(.30) * (1. - ao) * vH; }
          col = mix(col, uFogC, uFogK * (1. - exp(-distance(cameraPosition, vW) * 1.3))); o = vec4(col, 1.); }` });
  }

  /* many copies of one rock; put(i, position, size, spin angle, heat) then done() */
  class Swarm {
    constructor(geo, mat, n) {
      const g = geo.clone(); this.heat = new T.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute("aHeat", this.heat); this.mesh = new T.InstancedMesh(g, mat, n); this.mesh.frustumCulled = false; this.n = n;
      this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.s = new T.Vector3(); this.ax = new T.Vector3();
    }
    put(i, p, size, turn, seed, heat) { const a = seed * 12.9898; this.ax.set(Math.sin(a), Math.cos(a * 1.7), Math.sin(a * .73 + 1)).normalize(); this.q.setFromAxisAngle(this.ax, turn + a); this.m.compose(p, this.q, this.s.setScalar(size)); this.mesh.setMatrixAt(i, this.m); this.heat.array[i] = heat || 0; }
    hide(i) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); }
    done() { this.mesh.instanceMatrix.needsUpdate = true; this.heat.needsUpdate = true; }
  }

  /* broken pieces of crust and mantle: dark outside, glowing inside and on the broken faces */
  function fragMat() {
    return K.mat({ uniforms: { uN: v(K.noiseBlock()), uSun: { value: new T.Vector3(1, .3, .6) }, uHeat: v(1), uT: v(0) },
      vertexShader: "out vec3 vO, n, vW; out float side; void main(){ vO = position; side = uv.x; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + EMBER + `in vec3 vO, n, vW; in float side; out vec4 o; uniform vec3 uSun; uniform float uHeat, uT;
        void main(){ vec3 N = normalize(n + (vec3(texture(uN, vO * 4.).b, texture(uN, vO * 4. + .4).b, texture(uN, vO * 4. + .7).b) - .5) * .8); float d = max(dot(N, normalize(uSun)), 0.), r = texture(uN, vO * 1.9).g * .65 + texture(uN, vO * 5.).g * .35, b = texture(uN, vO * 3.).b;
          vec3 rock = mix(vec3(.030, .022, .018), vec3(.085, .058, .040), b) * (d * 2.2 + .05);
          float k = side < .2 ? smoothstep(.62, .82, r) * .8 : side < .8 ? smoothstep(.34, .80, r + .18 * sin(vO.x * 11. + uT)) : .50 + .50 * smoothstep(.40, .8, b + .25 * r);
          o = vec4(rock * (side > .2 ? 1. - .6 * uHeat : 1.) + ember(k * (.35 + .65 * uHeat)) * smoothstep(0., .25, k) * uHeat * (side > .8 ? .8 : 1.), 1.); }` });
  }

  /* a small body that is still molten */
  function molten() {
    return new T.Mesh(new T.IcosahedronGeometry(1, 3), K.mat({ uniforms: { uN: v(K.noiseBlock()), uSun: { value: new T.Vector3(1, .3, .6) }, uHeat: v(1), uT: v(0) },
      vertexShader: "uniform sampler3D uN; uniform float uT; out vec3 p, n; void main(){ float k = 1. + .34 * (textureLod(uN, position * .55 + modelMatrix[3].xyz * .07, 0.).r - .5) + .12 * (textureLod(uN, position * 1.4 + .3, 0.).b - .5); p = position; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position * k, 1.); }",
      fragmentShader: K.NOISE + EMBER + `in vec3 p, n; out vec4 o; uniform vec3 uSun; uniform float uHeat, uT;
        void main(){ float r = texture(uN, p * .8 + vec3(uT * .01)).g * .65 + texture(uN, p * 2.3).g * .35, b = texture(uN, p * 1.5 + .4).b; vec3 N = normalize(n + (vec3(b, texture(uN, p * 1.5).b, texture(uN, p * 1.5 + .8).b) - .5) * 1.1);
          vec3 rock = vec3(.13, .10, .08) * (.5 + b) * (max(dot(N, normalize(uSun)), 0.) * 2.6 + .04); o = vec4(rock * (1. - .6 * uHeat) + ember(smoothstep(.55, .95, r + .25 * uHeat - .15)) * uHeat * smoothstep(.45, .8, r + .3 * uHeat) , 1.); }` }));
  }

  /* ---------- particles: colour is laid over what is behind (alpha) or added to it (alpha 0) ---------- */
  const PREMUL = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
  function points(n, seed, uniforms, vertex, fragment, extra) {
    const r = K.rng(seed), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = r(); const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Uint8Array(n), 1)); g.setAttribute("aR", new T.BufferAttribute(a, 4));
    const u = Object.assign({ uPx: v(500), uT: v(0), uSun: { value: new T.Vector3(1, .3, .6) }, uN: v(K.noiseBlock()) }, uniforms);
    const p = new T.Points(g, K.mat(Object.assign({}, PREMUL, extra, { uniforms: u, vertexShader: "precision highp sampler3D; in vec4 aR; uniform float uPx, uT; uniform vec3 uSun; uniform sampler3D uN; out vec4 c;\n" + EMBER + vertex, fragmentShader: "in vec4 c; out vec4 o;\n" + (fragment || "void main(){ float d = length(gl_PointCoord - .5) * 2.; o = c * smoothstep(1., .35, d); }") }))); p.frustumCulled = false; p.u = u; return p;
  }
  /* size in the world -> pixels; very small points fade in place of shrinking */
  const SIZE = "float px = size * uPx / max(-q.z, .02); gl_PointSize = clamp(px, 1.5, MAXS); float thin = min(1., px * px / 2.25);";

  /* grains and dust streaming past the camera in the young disc: a box in front of the camera, wrapped round */
  function stream(n) {
    return points(n, 41, { uO: V(), uX: V(), uY: V(), uZ: V(), uK: v(1) }, `uniform vec3 uO, uX, uY, uZ; uniform float uK; out vec3 lv;
      void main(){ float soft = step(.93, aR.w); vec3 b = vec3(fract(aR.x + uT * (.006 + .016 * aR.z) + aR.w * 7.) - .5, aR.y - .5, aR.z); float depth = .03 + 1.5 * b.z * b.z; vec3 p = uO + uX * b.x * (.12 + depth * 1.9) + uY * (b.y * abs(b.y) * 2.) * (.05 + depth * .55) + uZ * depth; vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q;
        float size = mix(.0006 + .0040 * pow(fract(aR.w * 13.), 7.), .09, soft); ${SIZE.replace("MAXS", "(soft > .5 ? 90. : 15.)")}
        lv = normalize(mat3(viewMatrix) * -p); float edge = smoothstep(.5, .38, abs(b.x)) * smoothstep(.02, .07, depth);
        if (soft > .5) c = vec4(vec3(.30, .15, .07) * .030, .030) * edge * uK; else c = vec4(vec3(.075, .048, .032) * (.6 + .8 * fract(aR.w * 31.)), -1.) * edge * uK * thin; }`,
      `in vec3 lv; void main(){ vec2 d = vec2(gl_PointCoord.x, 1. - gl_PointCoord.y) * 2. - 1.; float r = dot(d, d); if (r > 1.) discard; if (c.a >= 0.) { o = c * (1. - r) * (1. - r); return; } vec3 n = vec3(d, sqrt(1. - r)); float k = max(dot(n, lv), 0.), rim = pow(1. - n.z, 1.5) * pow(max(dot(normalize(d + 1e-4), normalize(lv.xy + 1e-4)), 0.), 3.); float a = -c.a * smoothstep(1., .75, r); o = vec4(c.rgb * (k * 5. + .35) + vec3(.55, .30, .14) * rim, 1.) * a; }`);
  }

  /* what a blow throws out: a curtain of rock that leaves the point uP at an angle and falls back */
  function ejecta(n, seed) {
    return points(n, seed, { uP: { value: new T.Vector3(0, 1, 0) }, uAge: v(0), uSize: v(1), uCool: v(.8), uR: v(1) }, `uniform vec3 uP; uniform float uAge, uSize, uCool, uR;
      void main(){ vec3 n = normalize(uP), e = normalize(cross(n, vec3(.31, .9, .29))), f = cross(n, e); float a = aR.x * 6.2832, fast = aR.y * aR.y, lift = .64 + .16 * aR.z * aR.z + .10 * sin(a * 3. + 1.) + .30 * step(.9, aR.z) * aR.w; float age = max(uAge - aR.w * .22, 0.);
        vec3 d = normalize(n * lift + (e * cos(a) + f * sin(a)) * (1. - lift * .55)); float speed = uSize * (.20 + .52 * fast + .12 * sin(a * 5.) * aR.w + .05 * aR.w), grav = uSize * .42;
        vec3 p = n * uR + d * speed * age - n * grav * age * age * .5 + (vec3(aR.z, aR.w, fract(aR.x * 17.)) - .5) * .03 * uSize * (.3 + age); float down = smoothstep(uR + .004, uR - .02, length(p)); if (length(p) < uR) p = normalize(p) * (uR + .002);
        vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; float size = uSize * (.004 + .014 * pow(fract(aR.z * 7.), 8.)) * (1. + min(age, 2.) * .25); ${SIZE.replace("MAXS", "20.")}
        float cool = exp(-age * uCool * (.6 + 1.2 * aR.w)); float lit = .2 + .8 * smoothstep(-.3, .6, dot(normalize(p), normalize(uSun)));
        vec3 col = ember(cool * 1.3 - .05) * smoothstep(0., .25, cool) * 1.35 + vec3(.16, .11, .075) * lit * (1. - cool); c = vec4(col, .85 * (1. - cool * .6)) * thin * smoothstep(0., .04, uAge) * step(.001, age) * (1. - down) * (1. - smoothstep(3.4, 5.5, uAge / max(uSize, .5))); }`);
  }

  /* the great blow: a splash at the point of contact, an arm of molten rock that winds into a ring, and the ring feeding the moonlets */
  function theia(n) {
    return points(n, 5, { uC: { value: new T.Vector3(1, 0, 0) }, uMoonP: V(), uM: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4()) }, uA0: v(0), uFade: v(1) }, `uniform vec3 uC, uMoonP; uniform vec4 uM[6]; uniform float uA0, uFade;
      void main(){ vec3 cd = normalize(uC), up = vec3(0., 1., 0.), tg = normalize(cross(up, cd)); float kind = fract(aR.w * 7.13), delay = aR.x * aR.x * 1.1, age = uT - delay; vec3 p, col; float size = .008 + .050 * pow(fract(aR.z * 3.7), 9.), alpha = .9, cool;
        vec3 jit = vec3(fract(aR.x * 91.3), fract(aR.y * 53.7), fract(aR.z * 37.1)) - .5;
        if (kind < .66) { float rf = 1.35 + 2.3 * pow(aR.y, 1.5), w = 2.9 * pow(rf, -1.5), grow = 1. - exp(-max(age, 0.) * (.45 + .5 * aR.z)), rad = 1.02 + (rf - 1.02) * grow + 1.1 * age * exp(-age * .9) * aR.z * step(0., age);
            float a = uA0 + (aR.z - .5) * .75 + jit.x * .2 + 2.9 * pow(1. + (rf - 1.) * .55, -1.5) * max(age, 0.) + (aR.y - .3) * .9 * grow; float h = jit.y * (.75 * exp(-age * .30) + .07) * min(rad - .8, 1.4) + .22 * jit.y * exp(-age * .5);
            p = vec3(sin(a) * rad, h + cd.y * exp(-age * .8), cos(a) * rad) + jit * .07; cool = exp(-max(age, 0.) * (.12 + .16 * aR.w) * (.35 + .55 * rf));
            int k = int(aR.z * 5.999); float g = smoothstep(uM[k].w - 2.6, uM[k].w, uT) * step(1.75, rf); vec3 to = uM[k].xyz + normalize(jit + 1e-4) * .09 * (1. - g * .6); p = mix(p, to, g * g); alpha *= 1. - smoothstep(.75, 1., g); alpha *= 1. - smoothstep(11. + 3. * aR.x, 15. + 2. * aR.x, uT);
          } else if (kind < .86) { vec3 d = normalize(cd * (.9 + aR.y * .4) + jit * 1.9 + tg * .25); float speed = .35 + 1.25 * aR.z * aR.z; p = cd * 1.0 + d * speed * max(age, 0.) * (1. + .2 * aR.y) - cd * .17 * age * age; alpha *= smoothstep(.99, 1.03, length(p)) * (1. - smoothstep(4., 6.5, uT)); cool = exp(-max(age, 0.) * (.45 + .5 * aR.w)); size *= 1.2;
          } else { vec3 d = normalize(tg * 1.25 + cd * (.25 + .9 * aR.y) + jit * .85); float speed = .5 + 1.9 * aR.z * aR.y; p = cd * 1.05 + d * (1. - exp(-max(age, 0.) * .55)) * speed * 2.6 + jit * .12 * age; cool = exp(-max(age, 0.) * (.30 + .4 * aR.w)); alpha *= 1. - smoothstep(3.5 + 3. * aR.x, 7.5 + 4. * aR.x, uT); }
        float l = length(p); p *= max(1.012, l) / max(l, 1e-4); vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; ${SIZE.replace("MAXS", "24.")}
        float lit = .22 + .78 * smoothstep(-.4, .6, dot(normalize(p), normalize(uSun))); col = ember(cool * 1.22 - .08) * smoothstep(0., .3, cool) * (.55 + .7 * fract(aR.x * 17.)) + vec3(.175, .130, .100) * lit * (1. - cool);
        c = vec4(col, 1. - .55 * cool) * alpha * uFade * thin * smoothstep(0., .07, age); if (aR.z > .985 && kind > .5) { gl_PointSize = min(gl_PointSize * 3.2, 56.); c = vec4(ember(cool) * .16, .10) * alpha * smoothstep(0., .1, age) * cool; } }`);
  }

  /* a hot glowing gas cloud where two worlds meet */
  function blast(n) {
    return points(n, 77, { uC: V(), uAge: v(0), uSize: v(1) }, `uniform vec3 uC; uniform float uAge, uSize;
      void main(){ vec3 d = normalize(aR.xyz - .5 + normalize(uC) * .42); float sp = .2 + .9 * aR.w * aR.w, age = max(uAge - aR.x * .3, 0.); vec3 p = uC + d * sp * (1. - exp(-age * 1.1)) * uSize; vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; float size = (.10 + .22 * aR.y) * uSize * (.35 + age * .6); ${SIZE.replace("MAXS", "96.")}
        float cool = exp(-age * (.9 + aR.z)); c = vec4(ember(.25 + .9 * cool) * .15, .05 * (1. - cool)) * exp(-age * .55) * smoothstep(0., .08, uAge - aR.x * .3) * thin; }`,
      "void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = max(1. - d * d, 0.); o = c * k * k; }");
  }

  /* ash and steam standing over volcanoes; vents are places on the ground */
  function plumes(n, vents) {
    return points(n, 19, { uV: { value: Array.from({ length: vents }, () => new T.Vector4(0, 1, 0, 0)) }, uK: v(1), uH: v(.16), uSunL: V() }, `uniform vec4 uV[${vents}]; uniform float uK, uH; uniform vec3 uSunL;
      void main(){ int k = int(aR.x * ${vents}. * .9999); vec3 n = normalize(uV[k].xyz), e = normalize(cross(n, vec3(.2, .3, .93))), f = cross(n, e); float age = fract(aR.y + uT * (.055 + .03 * aR.w)), bomb = step(.9, aR.z);
        float a = aR.w * 6.2832, wide = (.006 + .070 * age) * uH / .16 * sqrt(aR.z) * (1. + .6 * float(k == 0)); float billow = texture(uN, vec3(aR.w * 3., age * 2.3 - uT * .1, float(k) * .2)).b - .5; vec3 p = n * (1. + uH * pow(age, .65) * (.75 + .5 * fract(float(k) * .37 + .4)) + billow * uH * .35 * age) + (e * cos(a) + f * sin(a)) * wide * (1. + billow * 1.6) + e * age * age * uH * .9;
        if (bomb > .5) { float g = fract(aR.y * 3. + uT * .22); p = n * (1. + uH * .55 * g * (1. - g) * 4. * aR.w) + (e * cos(a) + f * sin(a)) * g * uH * .5; }
        vec4 q = viewMatrix * modelMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; float size = bomb > .5 ? .0045 : (.008 + .040 * age) * (.6 + .9 * fract(aR.z * 11.)) * uH / .16; ${SIZE.replace("MAXS", "70.")}
        float day = smoothstep(-.2, .5, dot(n, uSunL)); float side = dot(normalize(e * cos(a) + f * sin(a)), uSunL); vec3 ash = mix(vec3(.028, .022, .019), vec3(.20, .155, .125), fract(aR.z * 5.) * .45 + age * .45) * (.12 + day * 1.5 * (.65 + .55 * side)) + ember(.62) * exp(-age * 8.) * 1.4; float al = .34 * smoothstep(0., .04, age) * (1. - smoothstep(.55, 1., age));
        c = (bomb > .5 ? vec4(ember(.8), 0.) : vec4(ash * al, al)) * uK * thin * uV[k].w; }`,
      "void main(){ float d = length(gl_PointCoord - .5) * 2.; o = c * smoothstep(1., .35, d); }", { });
  }

  /* the hot trail of a body that comes through the air, along a curve from uA past uB to uC */
  function trail(n) {
    return points(n, 29, { uA: V(), uB: V(), uC: V(), uU: v(0), uLen: v(.3), uW: v(.02), uK: v(1) }, `uniform vec3 uA, uB, uC; uniform float uU, uLen, uW, uK;
      vec3 way(float x){ return mix(mix(uA, uB, x), mix(uB, uC, x), x); }
      void main(){ float back = aR.x * aR.x, x = uU - back * uLen; vec3 jit = aR.yzw - .5; vec3 p = way(clamp(x, 0., 1.)) + jit * uW * (.25 + 2.4 * back); p += (texture(uN, p * 3. + aR.y + uT * .2).xyz - .5) * uW * back * 2.;
        vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; float size = uW * (.30 + 1.6 * back + .8 * step(.97, aR.w)); ${SIZE.replace("MAXS", "56.")}
        vec3 col = mix(vec3(4.2, 2.9, 1.8), vec3(1.5, .34, .05), smoothstep(0., .22, back)); col = mix(col, vec3(.22, .05, .02), smoothstep(.25, .8, back)); c = vec4(col * (.34 - .28 * back), .05 * back) * uK * step(.02, x) * thin; }`);
  }

  /* a burst of light: a round glow with a few soft rays, always facing the camera */
  function flare() {
    const u = { uC: { value: new T.Vector3(1, .8, .5) }, uK: v(0), uS: v(1), uRay: v(.5) };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), K.mat({ uniforms: u, transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending,
      vertexShader: "uniform float uS; out vec2 p; void main(){ p = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uS; gl_Position = projectionMatrix * c; }",
      fragmentShader: "in vec2 p; out vec4 o; uniform vec3 uC; uniform float uK, uRay; void main(){ float r = length(p); if (r > 1.) discard; float a = atan(p.y, p.x), rays = pow(abs(sin(a * 3. + .7) * sin(a * 7. + 2.)), 6.) + .6 * pow(abs(sin(a * 2. - .3)), 40.); float k = exp(-r * r * 70.) * 3. + exp(-r * 9.) * .65 + rays * uRay * exp(-r * 4.5); o = vec4(uC * k * uK * smoothstep(1., .5, r), 1.); }" }));
    m.frustumCulled = false; m.renderOrder = 5; m.u = u; return m;
  }

  /* curtains of light over the far north (hangs on the turning globe): folded, of uneven height, a fainter one behind, red on top */
  function aurora() {
    const group = new T.Group(), u = { uN: v(K.noiseBlock()), uT: v(0), uK: v(0), uMid: v(0) };
    // the oval sits round the magnetic pole (80.7 N, 72.7 W), about 20 degrees from it
    group.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-0.1543, 0.9869, 0.0480).normalize());
    for (const [layer, lat0, gain, tall] of [[0, 68.5, .80, 1], [1, 72.5, .34, 1.5], [2, 65.5, .12, .45]]) {
      const n = 480, rows = 7, pos = new Float32Array((n + 1) * rows * 3), uvs = new Float32Array((n + 1) * rows * 2), idx = [];
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, lat = (lat0 + 3.4 * Math.sin(a * 3 + layer * 2) + 3.0 * Math.sin(a * 9 + layer * 5) + 1.4 * Math.sin(a * 17 + layer) + .5 * Math.sin(a * 43 + 2 * layer)) * Math.PI / 180, lon = a + .040 * Math.sin(a * 17 + layer * 3 + 1.2) + .006 * Math.sin(a * 41);
        const top = .030 + .040 * Math.pow(.5 + .5 * Math.sin(a * 7 + layer * 2 + 1.6 * Math.sin(a * 4)), 1.6) + .008 * Math.sin(a * 23 + layer);
        for (let j = 0; j < rows; j++) { const h = j / (rows - 1), r = 1.015 + top * tall * h; /* from about 100 km up, drawn a little tall */ pos.set([r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.cos(lon)], (i * rows + j) * 3); uvs.set([i / n + layer * .37, h], (i * rows + j) * 2); if (i < n && j < rows - 1) { const q = i * rows + j; idx.push(q, q + rows, q + 1, q + 1, q + rows, q + rows + 1); } } }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("uv", new T.BufferAttribute(uvs, 2)); g.setIndex(idx);
      const m = new T.Mesh(g, K.mat({ uniforms: Object.assign({ uG: v(gain) }, u), transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: "out vec2 q; out vec2 w; out vec3 pv; void main(){ q = uv; w = position.xz; pv = (modelViewMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: K.NOISE + "in vec2 q; in vec2 w; in vec3 pv; out vec4 o; uniform float uT, uK, uG, uMid; void main(){ float x = q.x, h = q.y; float fold = texture(uN, vec3(x * 6. + uT * .004, uT * .012, .3)).r, ray = texture(uN, vec3(x * 23. + fold * 2.6, uT * .04, h * .10)).r, ray2 = texture(uN, vec3(x * 67. - uT * .025 + fold * 2., uT * .055, .2)).r, lump = texture(uN, vec3(x * 11. - uT * .006, .6, uT * .008)).r; float shape = smoothstep(0., .10, h) * exp(-h * (2.6 - 1.2 * smoothstep(.36, .70, ray))) * smoothstep(1., .55, h), rays = .70 + .55 * smoothstep(.40, .68, ray) + .22 * smoothstep(.46, .66, ray2), bright = .28 + 1.1 * smoothstep(.34, .68, lump) * (.4 + .6 * smoothstep(.34, .62, fold)); vec3 c = mix(vec3(.08, 1.0, .40), vec3(.10, .55, .50), smoothstep(.25, .6, h)); c = mix(c, vec3(.85, .08, .16), smoothstep(.55, .82, h)); c = mix(vec3(.55, .9, .55), c, smoothstep(.0, .14, h)); float d = atan(w.x, w.y) - uMid; d = abs(atan(sin(d), cos(d))) + (texture(uN, vec3(x * 9., .2, uT * .006)).r - .5) * .22; float ends = 1. - smoothstep(.42, .98, d); float face = smoothstep(0., .5, abs(dot(normalize(cross(dFdx(pv), dFdy(pv))), normalize(pv)))); o = vec4(c * shape * rays * bright * ends * ends * face * uG * uK * .95, 1.); }" }));
      m.frustumCulled = false; group.add(m);
    }
    group.u = u; return group;
  }

  /* the young system around us: sunlit dust in a faint band, drawn on the far sky */
  function dustSky() {
    const u = { uN: v(K.noiseBlock()), uSun: { value: new T.Vector3(1, .3, .6) }, uK: v(0), uT: v(0) };
    const m = new T.Mesh(new T.SphereGeometry(1, 40, 24), K.mat({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: T.BackSide, blending: T.AdditiveBlending, vertexShader: "out vec3 d; void main(){ d = position; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); q.z = q.w * .9999; gl_Position = q; }",
      fragmentShader: K.NOISE + "in vec3 d; out vec4 o; uniform vec3 uSun; uniform float uK, uT; void main(){ vec3 n = normalize(d); float y = dot(n, normalize(vec3(.06, 1., .10))), f = fbm(n * vec3(1.3, 4., 1.3) + uT * .0006), r = ridge(n * vec3(1., 3., 1.) * .9 + f), band = exp(-y * y / .030), wide = exp(-y * y / .20), s = max(dot(n, normalize(uSun)), 0.); float lane = smoothstep(.42, .62, fbm(n * vec3(2.2, 9., 2.2) + .4)); vec3 c = vec3(.115, .062, .030) * band * (.25 + 1.5 * smoothstep(.34, .70, f)) * (1. - .65 * lane) + vec3(.040, .026, .022) * wide * (.4 + r) + vec3(.20, .11, .05) * pow(s, 5.) * (band + .25 * wide); o = vec4(c * uK + (dith(gl_FragCoord.xy) - .5) * .0015 * uK, 1.); }" }));
    m.frustumCulled = false; m.renderOrder = -12; m.u = u; return m;
  }

  /* the glowing sheet of molten rock and vapour in orbit, under the grains */
  function sheet() {
    const u = { uN: v(K.noiseBlock()), uK: v(0), uAge: v(0), uMoonP: V(), uSun: { value: new T.Vector3(1, .3, .6) } };
    const g = new T.RingGeometry(1.08, 3.9, 180, 24); g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, K.mat({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: "out vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: K.NOISE + EMBER + "in vec3 p; out vec4 o; uniform float uK, uAge; uniform vec3 uMoonP, uSun; void main(){ float r = length(p.xz), a = atan(p.x, p.z); float w = 2.9 * pow(r, -1.5), a1 = a - w * uAge * .55 - log(r) * 2.2; vec3 q = vec3(cos(a1) * r, r * 2.3, sin(a1) * r); float clump = fbm(q * .55), rings = texture(uN, vec3(r * 1.35, .3, .6)).r * .6 + texture(uN, vec3(r * 3.9 + clump * .4, .7, .2)).r * .4, grain = texture(uN, q * 2.7).r; float dens = smoothstep(1.08, 1.30, r) * smoothstep(3.85, 2.3, r) * (.20 + 1.35 * smoothstep(.34, .66, rings)) * (.12 + 1.6 * smoothstep(.38, .64, clump)) * (.7 + .6 * grain); float arm = .5 + .5 * cos(2. * a - 2. * w * uAge * .55 + 9. * log(r) + (clump - .5) * 5.); dens *= (.22 + 1.9 * arm * arm * arm) * (.45 + 1.1 * smoothstep(.40, .62, texture(uN, q * 6.5).r)); float dm = length(p.xz - uMoonP.xz); dens *= .15 + .85 * smoothstep(.20, .75, dm); float alpha = clamp(dens * .85, 0., .92) * uK; float heat = clamp(1.25 - (r - 1.1) * .50 - uAge * .022 + (clump - .5) * .7, 0., 1.); heat = clamp(heat + (arm - .5) * .35, 0., 1.); vec3 c = ember(heat) * (.34 + .5 * arm) * smoothstep(0., .25, heat) + vec3(.085, .060, .045) * (.3 + .7 * smoothstep(-.3, .6, dot(normalize(p), normalize(uSun)))); o = vec4(c * alpha, alpha * (.9 - .45 * heat)); }" }));
    m.frustumCulled = false; m.u = u; return m;
  }

  /* debris coming back down all over the globe: fine streaks, each a short line */
  function streaks(n, seed) {
    const r = K.rng(seed), a = new Float32Array(n * 8), end = new Float32Array(n * 2), g = new T.BufferGeometry();
    for (let i = 0; i < n; i++) { const q = [r(), r(), r(), r()]; a.set(q, i * 8); a.set(q, i * 8 + 4); end[i * 2 + 1] = 1; }
    g.setAttribute("position", new T.BufferAttribute(new Uint8Array(n * 2), 1)); g.setAttribute("aR", new T.BufferAttribute(a, 4)); g.setAttribute("aEnd", new T.BufferAttribute(end, 1));
    const u = { uC: V(), uAge: v(0), uK: v(1) };
    const m = new T.LineSegments(g, K.mat({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fragmentShader: "in vec4 col; out vec4 o; void main(){ o = col; }", vertexShader: `in vec4 aR; in float aEnd; uniform vec3 uC; uniform float uAge, uK; out vec4 col;
      void main(){ vec3 c = normalize(uC); float z = aR.x * 2. - 1., f = aR.y * 6.28318; vec3 d = vec3(sqrt(1. - z * z) * cos(f), z, sqrt(1. - z * z) * sin(f)); if (aR.w > .72) d = normalize(c + d * .75);
        float far_ = acos(clamp(dot(d, c), -1., 1.)), when = .55 + far_ * 1.2 + aR.z * aR.z * 2.2, k = (uAge - when) / .6; vec3 on = normalize(d * dot(d, c) - c + 1e-4);
        vec3 w = normalize(d - on * (.07 * (1. - k) + aEnd * .03)) * (1.004 + .045 * (1. - k) + aEnd * .013);
        col = vec4(mix(vec3(2.6, 1.7, .9), vec3(1.6, .36, .06), aEnd) * uK * step(0., k) * step(k, 1.) * sin(3.14159 * clamp(k, 0., 1.)) * (1. - .85 * aEnd), 1.);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }` }));
    m.frustumCulled = false; m.u = u; return m;
  }
  /* the ejecta curtain: one thin, even sheet in the shape of an opening cone, hot at its foot at first, then dust */
  function curtain() {
    const u = { uN: v(K.noiseBlock()), uC: V(), uAge: v(0), uK: v(1), uSun: { value: new T.Vector3(1, .3, .6) } };
    const m = new T.Mesh(new T.PlaneGeometry(1, 1, 160, 24), K.mat(Object.assign({}, PREMUL, { side: T.DoubleSide, uniforms: u,
      vertexShader: "uniform vec3 uC; uniform float uAge; out vec3 w; out vec2 st; void main(){ vec3 c = normalize(uC), e = normalize(cross(c, vec3(.31, .9, .29))), g = cross(c, e); float f = uv.x * 6.28318, s = uv.y; vec3 d = e * cos(f) + g * sin(f); float foot = .012 + .085 * (1. - exp(-uAge * .75)), len = .13 * (1. - exp(-uAge * 1.3)); float along = foot + s * len * .80, high = s * len * .74 - s * s * len * .022 * uAge; w = (c * cos(along) + d * sin(along)) * (1.0015 + max(high, 0.)); st = uv; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }",
      fragmentShader: K.NOISE + EMBER + "in vec3 w; in vec2 st; out vec4 o; uniform float uAge, uK; uniform vec3 uSun; void main(){ float f = st.x * 6.28318; vec3 q = vec3(cos(f), sin(f), 0.); float ray = texture(uN, q * 3.1 + vec3(0., 0., st.y * .25)).r, soft = texture(uN, q * 1.1 + vec3(0., 0., st.y * 1.2 - uAge * .2)).r; float top = 1. - smoothstep(.62 + .3 * (ray - .5), 1., st.y); float a = (.66 + .24 * (ray - .5) + .18 * (soft - .5)) * top * smoothstep(0., .05, st.y) * uK; float heat = clamp(1.05 - uAge * .62 - st.y * .75, 0., 1.); float lit = .2 + .8 * smoothstep(-.2, .7, dot(normalize(w), normalize(uSun))); vec3 col = mix(vec3(.50, .36, .25) * lit, ember(heat) * 1.1, smoothstep(.02, .5, heat)); o = vec4(col * a, a * (1. - .35 * heat)); }" })));
    m.frustumCulled = false; m.u = u; return m;
  }
  /* the fireball of an impact: it stands on the ground, white hot and smooth at first; then it widens and flattens, tears, and cools to brown */
  function fireball() {
    const u = { uN: v(K.noiseBlock()), uAge: v(0), uK: v(1) };
    const m = new T.Mesh(new T.SphereGeometry(1, 96, 64), K.mat(Object.assign({}, PREMUL, { uniforms: u,
      vertexShader: "precision highp sampler3D; uniform sampler3D uN; uniform float uAge; out vec3 p, nv, toEye; void main(){ p = position; float torn = smoothstep(.35, 1.7, uAge), flat_ = smoothstep(.25, 1.8, uAge), up = max(position.y, 0.); float b = texture(uN, position * .42 + vec3(0., -uAge * .10, 0.)).r - .5; vec3 w = position * (1. + b * .75 * torn); w.xz *= 1. + flat_ * (.25 + .85 * smoothstep(.2, .85, up)); w.y = max(w.y, -.08) * (1. - .45 * flat_); vec4 m = modelViewMatrix * vec4(w, 1.); nv = normalize(normalMatrix * position); toEye = -m.xyz; gl_Position = projectionMatrix * m; }",
      fragmentShader: K.NOISE + EMBER + "in vec3 p, nv, toEye; out vec4 o; uniform float uAge, uK; void main(){ float face = abs(dot(normalize(nv), normalize(toEye))), torn = smoothstep(.3, 1.5, uAge); vec3 q = p - vec3(0., uAge * .22, 0.); float t = texture(uN, q * .75).r, t2 = texture(uN, q * 2.1 + .4).r; float heat = 1.55 - uAge * .72 + ((t - .5) * 1.5 + (t2 - .5) * .7) * torn - p.y * .25 * torn; vec3 col = mix(vec3(.060, .036, .024) * (.6 + .9 * max(p.y, 0.)), ember(clamp(heat, 0., 1.1)), smoothstep(.08, .55, heat)) + vec3(5., 4.4, 3.5) * smoothstep(.85, 1.4, heat); float holes = smoothstep(.30 + .22 * smoothstep(.9, 2.6, uAge), .62, t * .6 + t2 * .4); float a = smoothstep(.0, .75, face) * mix(1., holes, torn * .85) * uK; o = vec4(col * a, a); }" })));
    m.frustumCulled = false; m.u = u; return m;
  }
  /* rock that flows: the bodies and drops of the great impact as one liquid surface, marched through per pixel */
  function melt(steps) {
    const N = 48, u = { uN: v(K.noiseBlock()), uB: { value: Array.from({ length: N }, () => new T.Vector4()) }, uE: { value: Array.from({ length: N }, () => new T.Vector4()) }, uAge: v(0), uT: v(0), uK: v(1), uSun: { value: new T.Vector3(1, .3, .6) }, uFlow: v(0) };
    const m = new T.Mesh(new T.SphereGeometry(5, 32, 24), K.mat(Object.assign({}, PREMUL, { side: T.BackSide, depthTest: false, uniforms: u,
      vertexShader: "out vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: K.NOISE + EMBER + `in vec3 p; out vec4 o; uniform vec4 uB[${N}], uE[${N}]; uniform float uAge, uT, uK, uFlow; uniform vec3 uSun;
      vec3 turn(vec3 q){ float a = uFlow / (.6 + length(q.xz)), c = cos(a), s = sin(a); return vec3(c * q.x - s * q.z, q.y, s * q.x + c * q.z); }
      int near_[${N}]; int count = 0;
      float field(vec3 q){ float d = 9.; for (int j = 0; j < count; j++) { int i = near_[j]; vec4 b = uB[i], c = uE[i]; vec3 pa = q - b.xyz, ba = c.xyz - b.xyz; float along = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0., 1.); float e = length(pa - ba * along) - mix(b.w, c.w, along), h = clamp(.5 + .5 * (d - e) / .13, 0., 1.); d = mix(d, e, h) - .13 * h * (1. - h); } return d; }
      float rough(vec3 q){ vec3 w = turn(q); return (texture(uN, w * .55).r - .5) * .22 + (texture(uN, w * 1.5 + .3).r - .5) * .075; }
      void main(){ vec3 ro = cameraPosition, rd = normalize(p - cameraPosition); float t0 = 1e3, t1 = 0.;
        for (int i = 0; i < ${N}; i++) { vec4 b = uB[i], c = uE[i]; if (max(b.w, c.w) < .004) continue; vec3 oc = ro - (b.xyz + c.xyz) * .5; float B = dot(oc, rd), R = max(b.w, c.w) + length(c.xyz - b.xyz) * .5 + .2, h = B * B - dot(oc, oc) + R * R; if (h <= 0.) continue; h = sqrt(h); near_[count++] = i; t0 = min(t0, -B - h); t1 = max(t1, -B + h); }
        if (count == 0) discard;
        float B = dot(ro, rd), h = B * B - dot(ro, ro) + .998; if (h > 0.) t1 = min(t1, -B - sqrt(h));
        float t = max(t0, 0.), haze = 0., d = 1.; bool hit = false;
        t += fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) * .012;
        for (int i = 0; i < ${steps}; i++) { if (t > t1) break; vec3 q = ro + rd * t; d = field(q); if (d < .2) d += rough(q); if (d < .004) { hit = true; break; } float st = max(d * .7, .012); haze += exp(-max(d, 0.) * 11.) * st; t += st; }
        vec3 glowC = mix(vec3(1.35, .42, .09), vec3(.55, .10, .02), smoothstep(.5, 4., uAge)) * (1. - exp(-haze * 1.3)) * .42;
        if (!hit) { o = vec4(glowC, (1. - exp(-haze * 1.6)) * .22) * uK; return; }
        vec3 q = ro + rd * t; vec2 e = vec2(.012, -.012);
        vec3 n = normalize(e.xyy * (field(q + e.xyy) + rough(q + e.xyy)) + e.yyx * (field(q + e.yyx) + rough(q + e.yyx)) + e.yxy * (field(q + e.yxy) + rough(q + e.yxy)) + e.xxx * (field(q + e.xxx) + rough(q + e.xxx)));
        vec3 w = turn(q); float big = texture(uN, w * .8 + .5).r, fine = texture(uN, w * 2.3).r, grain = texture(uN, w * 7.).r;
        float cool = clamp(.22 + uAge * .16 + smoothstep(1.0, 2.6, length(q)) * .25, 0., 1.);
        // a crust that darkens and cracks as it cools; the cracks and the fresh tears stay bright
        float crack = 1. - smoothstep(.0, .045 + .09 * (1. - cool), abs(big - .5 + (fine - .5) * .45)), plate = smoothstep(.66 - .24 * cool, .50 - .22 * cool, big + (grain - .5) * .16);
        float heat = clamp(.72 - cool * .24 + (fine - .5) * 1.3 + (grain - .5) * .35 + crack * .45 - (1. - plate) * (.25 + cool * .8), 0., 1.05);
        float crust = smoothstep(.45, .12, heat), sun = max(dot(n, normalize(uSun)), 0.);
        vec3 col = ember(heat) * (.55 + .5 * grain) * (1. - .75 * crust) + vec3(.062, .030, .019) * crust * (.25 + 1.1 * sun) * (.6 + .8 * grain);
        col *= .5 + .65 * smoothstep(-.5, .9, dot(n, normalize(uSun)));
        col += vec3(1.1, .30, .05) * pow(1. - max(dot(n, -rd), 0.), 3.) * (.75 - .5 * cool);
        o = vec4(col + glowC * .5, 1.) * uK; }` })));
    m.frustumCulled = false; m.u = u; return m;
  }

  window.FilmFxEarth = { streaks, curtain, fireball, melt, models, rockMat, Swarm, fragMat, molten, stream, ejecta, theia, blast, plumes, trail, flare, aurora, dustSky, sheet };
})();
