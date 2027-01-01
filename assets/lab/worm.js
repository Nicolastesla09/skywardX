/* SKY-251: the wormhole of the laboratory (a hypothesis, labelled so everywhere).
   The metric is the one of James, von Tunzelmann, Franklin & Thorne 2015 (arXiv:1502.03809): throat radius rho (= 1 here),
   length 2a, mouths that open over a width M. No redshift and no tides: it is built to be passed.
   Three views:
     from afar   the mouth is a ball with the other sky inside;
     through     the same equations all the way, the camera at rest at each place (a very slow flight);
     diagram     space as a folded sheet with a throat between its two layers, the funnel drawn from the metric.
   Because the metric is round, what a camera sees at one place is one curve: sky angle against view angle. It is worked
   out on the CPU (LabPhysics.wormMap) each time the camera moves and the shaders only look it up. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, P = window.LabPhysics;
  const L = (vi, en) => ({ vi, en }), D2R = Math.PI / 180, V3 = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = K.clamp, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const STILL = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- the two skies ---------- */
  /* J2000 directions as the sky pictures and star files of the site lay them out: +y the pole, +x to RA 0h, -z to RA 6h */
  const EQ = (ra, dec) => V3(Math.cos(dec * D2R) * Math.cos(ra * D2R), Math.sin(dec * D2R), -Math.cos(dec * D2R) * Math.sin(ra * D2R));
  /* The scene's directions D are those of the view: seen first from D = +z towards -z. Our side: the Milky Way's heart
     stands behind the mouth, a little up and to the right, its band slanting past. */
  function turnOurs() {
    const gc = EQ(266.405, -28.936), pole = EQ(192.859, 27.128), side = pole.clone().cross(gc).normalize();
    const c = V3(0.46, 0.2, -0.86).normalize(), along = V3(Math.cos(0.5), Math.sin(0.5), 0);
    along.addScaledVector(c, -along.dot(c)).normalize();
    const up = c.clone().cross(along).normalize(), third = up.clone().cross(c);
    const scene = new T.Matrix4().makeBasis(c, third, up), sky = new T.Matrix4().makeBasis(gc, side, pole);
    return new T.Matrix3().setFromMatrix4(sky.multiply(scene.transpose()));
  }
  /* The far side (our own choice of place). Mirrored once, so that the picture is not mirrored for someone who is there;
     its show piece stands at D = +z, which is what is seen through the middle of the mouth. */
  function turnFar() {
    const c = V3(Math.cos(3 * D2R) * Math.sin(4 * D2R), Math.sin(3 * D2R), Math.cos(3 * D2R) * Math.cos(4 * D2R));
    const q = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V3(0, 0, 1), c));
    return new T.Matrix3().setFromMatrix4(q.multiply(new T.Matrix4().makeScale(-1, 1, 1)));
  }

  /* ---------- the sky quad ---------- */
  const RAY = "uniform mat4 uInv; out vec3 d; void main(){ vec4 p = uInv * vec4(position.xy, 1., 1.); d = p.xyz / p.w; gl_Position = vec4(position.xy, 0., 1.); }";
  const SKY = `
    in vec3 d; out vec4 o;
    uniform sampler2D uTable, uSkyA, uSkyB; uniform mat3 uA, uB; uniform vec3 uV; uniform vec2 uK; uniform float uRim, uN, uGainA, uGainB, uFine;
    const float PI = 3.14159265359, EPS = 1e-6;
    float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    /* psi and |dpsi/dalpha| at view angle al: the table is crowded logarithmically at the rim */
    vec2 sweep(float al){
      int b = al > uRim ? 1 : 0;
      float off = abs(al - uRim), k = b == 1 ? uK.y : uK.x;
      float u = min(1., log(1. + off / EPS) / k) * (uN - 1.);
      int i = int(min(uN - 2., floor(u)));
      float f = u - float(i), p = texelFetch(uTable, ivec2(i, b), 0).r, q = texelFetch(uTable, ivec2(i + 1, b), 0).r;
      return vec2(mix(p, q, f), abs(q - p) * (uN - 1.) / (k * (off + EPS)));
    }
    /* a sky picture, asked for over the patch of sky that one pixel covers (e1, e2: its two sides, radians) */
    vec3 patchOf(sampler2D pic, vec3 n, vec3 e1, vec3 e2){
      vec2 c = vec2(.5 + atan(n.z, n.x) / (2. * PI), .5 + asin(clamp(n.y, -1., 1.)) / PI);
      float h = max(n.x * n.x + n.z * n.z, 2e-4), s = sqrt(max(1. - n.y * n.y, 2e-4));
      vec2 g1 = vec2((n.x * e1.z - n.z * e1.x) / (2. * PI * h), e1.y / (PI * s)), g2 = vec2((n.x * e2.z - n.z * e2.x) / (2. * PI * h), e2.y / (PI * s));
      return textureGrad(pic, c, g1, g2).rgb;
    }
    vec3 wide(vec3 e, vec3 spare, float least){ float l = length(e); return l > 1.2 ? e * (1.2 / l) : l < least ? (l > 1e-9 ? e * (least / l) : spare * least) : e; }
    vec3 look(float al, vec3 w, float px){
      vec2 s = sweep(al);
      float c = cos(s.x), n = sin(s.x);
      vec3 D = uV * c + w * n, t = -uV * n + w * c, side = cross(uV, w);
      vec3 e1 = t * min(s.y * px, 1.2), e2 = side * min(abs(n) / max(sin(al), 1e-4) * px, 1.2);
      bool far_ = al > uRim;
      mat3 M = far_ ? uB : uA;
      float least = far_ ? .0021 : .0052; /* our picture has a fine grain that lensing would comb into streaks */
      e1 = M * wide(e1, t, least); e2 = M * wide(e2, side, least);
      vec3 v = far_ ? patchOf(uSkyB, M * D, e1, e2) : patchOf(uSkyA, M * D, e1, e2);
      v = max(v + (hash(gl_FragCoord.xy) - .5) / 255., 0.);
      return far_ ? v * v * uGainB : max(v * v * .22 - .0024, 0.) * vec3(.87, 1., 1.20) * uGainA;
    }
    void main(){
      vec3 n = normalize(d);
      float mu = dot(n, uV);
      vec3 across = n - uV * mu;
      float tn = length(across), al = atan(tn, mu);
      vec3 w = tn > 1e-6 ? across / tn : normalize(cross(uV, vec3(0., 1., 0.)));
      float px = .5 * (length(dFdx(n)) + length(dFdy(n)));
      vec3 col;
      /* at the rim the two skies meet and the sky is wound up: several looks across one pixel */
      if (abs(al - uRim) < 2.5 * px) {
        // A single ray flickers between skies at the critical angle. Even
        // the low tier integrates the footprint on both sides of the rim.
        int samples = uFine > .5 ? 6 : 3;
        float stepPx = px / float(samples);
        col = vec3(0.);
        for (int i = 0; i < samples; i++) {
          float offset = (float(i) + .5) * stepPx - .5 * px;
          col += look(clamp(al + offset, 0., PI), w, px / 3.);
        }
        col /= float(samples);
      } else col = look(al, w, px);
      o = vec4(col, 1.);
    }`;

  /* ---------- stars as points, put exactly where the map says their images are ---------- */
  const starVert = `
    in vec3 aS; in vec4 aC; uniform sampler2D uBack; uniform vec3 uV; uniform float uM, uTop, uPx, uBranch, uGain, uFirst; out vec3 c;
    const float PI = 3.14159265359;
    void main(){
      int k = gl_InstanceID;
      float cg = dot(aS, uV);
      vec3 across = aS - uV * cg;
      float tn = length(across), g = atan(tn, cg);
      vec3 w = tn > 1e-6 ? across / tn : vec3(1., 0., 0.);
      /* image 0 the direct one, then round the other way, then once more round, and so on */
      float odd = float(k - 2 * (k / 2)), psi = odd < .5 ? float(k) * PI + g : float(k + 1) * PI - g, sgn = 1. - 2. * odd;
      float x = psi / uTop * (uM - 1.), f;
      int i = int(min(uM - 2., floor(x))), b = int(uBranch);
      f = x - float(i);
      float a0 = texelFetch(uBack, ivec2(i, b), 0).r, a1 = texelFetch(uBack, ivec2(i + 1, b), 0).r, al = mix(a0, a1, f);
      /* magnification: solid angle of the image over solid angle of the source */
      float mu = min(9., abs(sin(al)) / max(abs(sin(psi)), .02) * abs(a1 - a0) * (uM - 1.) / uTop);
      vec3 n = uV * cos(al) + w * sgn * sin(al);
      vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * n, 1.); q.z = q.w * .9999; gl_Position = q;
      /* magnitudes are a little compressed on a screen, as in the site's other skies; the magnification likewise */
      float fl = pow(10., -.30 * aC.a) * pow(mu, .75), s = clamp(1.3 + 2.9 * sqrt(fl), 1.3, 8.) * uPx;
      gl_PointSize = max(s, 1.5);
      float lum = min(2.6 * fl + .012 * min(mu, 1.), 6.) * uGain * min(1., s * s / 2.25);
      c = aC.rgb * lum;
      if (lum < .004 || float(k) < uFirst) gl_Position = vec4(2., 2., 2., 1.);
    }`;
  const starFrag = "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * (1. - smoothstep(.15, 1., d)), 1.); }";

  /* star files of the site: count at byte 4, then per star ra, dec, magnitude, B-V as 16 bit numbers */
  async function starList(urls, turn, most) {
    const get = (u) => (window.SkyPacks.large(u) ? window.SkyPacks.fetch(u) : fetch(u)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    const pos = [], col = [], back = turn.clone().transpose(), v = new T.Vector3();
    for (const buf of await Promise.all(urls.map(get))) {
      if (!buf) continue;
      const data = new DataView(buf), n = data.getUint32(4, true);
      for (let i = 0, at = 8; i < n; i++, at += 8) {
        const mag = data.getInt16(at + 4, true) / 1000;
        if (mag > most) continue;
        const bv = data.getInt16(at + 6, true) / 1000, c = K.hot(4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)));
        v.copy(EQ(data.getInt16(at, true) / 100 + 180, data.getInt16(at + 2, true) / 100)).applyMatrix3(back);
        pos.push(v.x, v.y, v.z);
        col.push(c[0], c[1], c[2], mag);
      }
    }
    return { pos: new Float32Array(pos), col: new Float32Array(col) };
  }
  function starPoints(u, branch, orders) {
    const g = new T.InstancedBufferGeometry();
    g.instanceCount = orders;
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(3), 3));
    g.setAttribute("aS", new T.BufferAttribute(new Float32Array(3), 3));
    g.setAttribute("aC", new T.BufferAttribute(new Float32Array(4), 4));
    g.setDrawRange(0, 0);
    const own = Object.assign({}, u, { uBranch: { value: branch }, uGain: { value: 2.4 } });
    const s = new T.Points(g, K.mat({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, uniforms: own, vertexShader: starVert, fragmentShader: starFrag }));
    s.frustumCulled = false; s.renderOrder = -10;
    s.userData.fill = (list) => {
      g.setAttribute("position", new T.BufferAttribute(list.pos, 3));
      g.setAttribute("aS", new T.BufferAttribute(list.pos, 3));
      g.setAttribute("aC", new T.BufferAttribute(list.col, 4));
      g.setDrawRange(0, list.pos.length / 3);
    };
    return s;
  }

  /* ---------- the diagram ---------- */
  /* rectangle of each layer of the sheet (x to the right, z towards the viewer); its left edge is where space is folded over */
  const BOX = { x0: -5.0, x1: 6.2, z: 4.4 };
  const FLARE = 1.25; // how much further the funnel rises above the throat before it is pressed flat

  /* the embedding of the equatorial plane: at proper distance l from the middle, the radius r and the height y.
     Near the mouth y is the embedding's own z(l) (eq. 6 of the paper); farther out it is pressed into a flat layer at
     height Y, which is a drawing choice. */
  function profile(a, M) {
    const Y = a + FLARE, n = 520, lmax = a + 16, ls = new Float32Array(n), rs = new Float32Array(n), ys = new Float32Array(n);
    let z = 0, prev = 0, l = 0;
    for (let i = 0; i < n; i++) {
      // closer samples near the mouth
      const t = i / (n - 1), next = t < 0.2 ? a * t / 0.2 : a + (lmax - a) * ((t - 0.2) / 0.8) ** 1.7;
      const steps = 4, h = (next - prev) / steps;
      for (let k = 0; k < steps; k++) { const d = P.worm(prev + (k + 0.5) * h, 1, a, M).dr; z += Math.sqrt(Math.max(0, 1 - d * d)) * h; }
      prev = l = next;
      const r = P.worm(l, 1, a, M).r;
      let y = l <= a ? l : a + FLARE * (1 - Math.exp(-(z - a) / FLARE));
      if (l > a) y += (Y - y) * smooth(2.3, 4.6, r);
      ls[i] = l; rs[i] = r; ys[i] = y;
    }
    const find = (arr, v) => { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arr[m] < v) lo = m; else hi = m; } return lo; };
    const mix = (arr, i, f) => arr[i] + (arr[i + 1] - arr[i]) * f;
    const along = (arr, v) => { const i = find(arr, v), f = clamp((v - arr[i]) / Math.max(1e-9, arr[i + 1] - arr[i]), 0, 1); return [i, f]; };
    return {
      a, M, Y,
      /* at proper distance l (either sign) */
      at(l) { const [i, f] = along(ls, Math.abs(l)), s = l < 0 ? -1 : 1; return { r: mix(rs, i, f), y: s * mix(ys, i, f) }; },
      /* the distance from the middle at which the radius is r (> 1) */
      reach(r) { if (r <= 1) return a; let i = 0; while (i < n - 2 && rs[i + 1] < r) i++; return ls[i] + (ls[i + 1] - ls[i]) * clamp((r - rs[i]) / Math.max(1e-9, rs[i + 1] - rs[i]), 0, 1); },
    };
  }
  /* point of the surface at (l, phi), on the side of the upper layer's face */
  const onSurface = (pf, l, phi, out) => { const q = pf.at(l); return (out || new T.Vector3()).set(q.r * Math.cos(phi), q.y, q.r * Math.sin(phi)); };

  /* a light ray (or the path of anything) on the surface: the same ray equations as the camera's, in the equatorial plane */
  function geodesic(pf, x, z, dx, dz) {
    const r0 = Math.hypot(x, z), phi0 = Math.atan2(z, x), len = Math.hypot(dx, dz);
    dx /= len; dz /= len;
    let l = pf.reach(r0), p = (dx * x + dz * z) / r0, phi = phi0;
    const b = r0 * (dz * x - dx * z) / r0, pts = [[l, phi]];
    const w = (v) => P.worm(v, 1, pf.a, pf.M);
    for (let i = 0; i < 1600; i++) {
      const h = 0.05, q = w(l), lm = l + h / 2 * p, qm = w(lm), pm = p + h / 2 * b * b * q.dr / q.r ** 3;
      l += h * pm; p += h * b * b * qm.dr / qm.r ** 3; phi += h * b / qm.r ** 2;
      const s = w(l), px = s.r * Math.cos(phi), pz = s.r * Math.sin(phi);
      pts.push([l, phi]);
      if (px < BOX.x0 + 0.05 || px > BOX.x1 - 0.05 || Math.abs(pz) > BOX.z - 0.05) break;
    }
    return { pts, b };
  }

  const SHEET_VERT = `
    in vec4 aS; in float aPhi; out vec3 vP, vN; out vec4 vS; out float vPhi;
    void main(){ vS = aS; vPhi = aPhi; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  /* aS = (u, v on the flat sheet, proper distance l from the middle of the throat, which part: 0 upper, 1 fold, 2 lower, 3 edge) */
  const SHEET_FRAG = `
    in vec3 vP, vN; in vec4 vS; in float vPhi; out vec4 o;
    uniform sampler3D uN; uniform float uA, uHalf, uT, uFocus;
    float n2(vec2 p){ return texture(uN, vec3(p, .37)).r; }
    float fbm2(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + .13; a *= .5; } return s; }
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    /* stars scattered on the sheet, never smaller than a pixel (dimmer instead) */
    vec3 field(vec2 q, float cell, float rare, float px){
      vec2 g = floor(q / cell), f = q / cell - g;
      float h = h21(g);
      if (h < rare) return vec3(0.);
      vec2 at = .2 + .6 * vec2(h21(g + 7.1), h21(g + 3.7));
      float dist = length(f - at) * cell, size = cell * .045, s = max(size, px * .75), k = (size * size) / (s * s);
      float b = pow(h21(g + 1.9), 3.) * 2.2 + .12;
      return mix(vec3(1., .82, .62), vec3(.66, .78, 1.), h21(g + 5.3)) * b * k * exp(-dist * dist / (s * s));
    }
    float gridLine(float x, float cell, float px){
      float d = abs(fract(x / cell - .5) - .5) * cell;
      return (1. - smoothstep(px * .3, px * 1.25, d)) * (1. - smoothstep(cell * .12, cell * .34, px));
    }
    /* what space holds on the sheet: on our layer a spiral galaxy and thin blue clouds, on the far one the glowing gas
       of the far sky */
    vec3 content(vec2 q, float part, float px){
      float upper = 1. - smoothstep(0., 1., part), lower = smoothstep(1., 2., part);
      vec3 col = vec3(0.);
      vec2 warp = vec2(fbm2(q * .11), fbm2(q * .11 + .5)) - .5;
      float c1 = fbm2(q * .085 + warp * .9), c2 = fbm2(q * .19 - warp * 1.3 + .3), dust = fbm2(q * .42 + warp * 2.);
      /* our layer */
      if (upper > 0.) {
        vec2 g = q - vec2(2.35, -2.05); g = mat2(.94, .34, -.34, .94) * g; g *= vec2(.78, .9);
        float r = length(g), th = atan(g.y, g.x);
        float swirl = th * 2. - log(r + .12) * 5.2 + (dust - .5) * 3.2;
        float arm = pow(.5 + .5 * cos(swirl), 3.6), disc = exp(-r * r / 3.4);
        float core = exp(-r * r / .09), lane = smoothstep(.45, .68, fbm2(q * .9 + warp * 3.)) * arm;
        vec3 gal = vec3(.36, .50, .86) * arm * disc * (.35 + 1.3 * smoothstep(.36, .72, c2)) * 1.15 + vec3(.55, .45, .36) * disc * disc * .24 + vec3(1., .82, .56) * core * 1.1;
        gal *= 1. - .55 * lane * smoothstep(.1, .5, r);
        /* pink knots of new stars along the arms */
        gal += vec3(1., .30, .42) * smoothstep(.66, .80, n2(q * .83)) * arm * disc * .35;
        col += gal * upper;
        col += upper * (vec3(.030, .060, .135) * smoothstep(.42, .78, c1) + vec3(.052, .030, .085) * smoothstep(.50, .80, c2) * smoothstep(.35, .7, c1)) * (1. - .75 * smoothstep(.45, .66, dust));
        col += upper * (field(q, .21, .78, px) * .5 + field(q + 9.7, .085, .86, px) * .20 + gal * field(q + 3.1, .05, .55, px) * 1.6);
      }
      /* the far layer */
      if (lower > 0.) {
        float cl = smoothstep(.40, .74, c1), rim = pow(1. - abs(fbm2(q * .23 + warp * 2.4) * 2. - 1.), 6.);
        vec3 neb = vec3(.14, .047, .16) * cl * (.25 + .85 * c2) + vec3(.32, .18, .30) * rim * cl * .20 + vec3(.035, .25, .36) * smoothstep(.52, .80, c2) * (.4 + cl);
        neb *= 1. - .8 * smoothstep(.50, .66, dust);
        col += lower * (neb * .50 + field(q + 31., .19, .74, px) * .55 + field(q + 57., .08, .84, px) * .22);
      }
      return col;
    }
    void main(){
      vec3 V = normalize(cameraPosition - vP), N = normalize(vN);
      if (dot(N, V) < 0.) N = -N;
      float part = vS.w, l = vS.z, dist = length(cameraPosition - vP);
      vec3 key = normalize(vec3(-.45, .80, .40)), fill_ = normalize(vec3(.7, -.3, -.5));
      float lit = max(dot(N, key), 0.), back_ = max(dot(N, fill_), 0.), nv = max(dot(N, V), 0.);
      float fres = pow(1. - nv, 3.5);
      vec3 col = vec3(.0058, .0082, .0170) * (.55 + 1.9 * lit) + vec3(.010, .006, .012) * back_;
      if (part > 2.5) {
        /* the cut edge of the sheet: a thin bright line of light on a dark side */
        float top = smoothstep(.55, .98, vS.y);
        col = vec3(.010, .016, .034) + vec3(.16, .27, .50) * top * (.7 + .3 * lit) + vec3(.05, .09, .18) * (1. - smoothstep(0., .18, vS.y));
        o = vec4(mix(col, vec3(.003, .004, .010), 1. - exp(-max(dist - uFocus, 0.) * .045)), 1.);
        return;
      }
      vec2 q = vS.xy;
      float px = max(length(vec2(dFdx(q.x), dFdy(q.x))), length(vec2(dFdx(q.y), dFdy(q.y))));
      float r = length(q.x > -5.01 ? vec2(q.x, q.y) : vec2(9.));
      float tube = 1. - smoothstep(uA + .1, uA + 1.2, abs(l));
      col += content(q, part, px) * (1. - tube) * (.75 + .5 * lit);
      /* the grid: rings of equal proper distance and meridians round the mouth, squares far from it */
      float nearK = 1. - smoothstep(2.1, 3.5, r), farK = smoothstep(1.7, 3.1, r);
      float gr = 0.;
      if (nearK > 0.) {
        float pl = fwidth(l);
        float ang = vPhi * 3.8197186, pa = max(1e-4, min(fwidth(ang), fwidth(fract(ang + .5))));
        float aline = (1. - smoothstep(pa * .45, pa * 1.45, abs(fract(ang + .5) - .5))) * (1. - smoothstep(.16, .4, pa));
        gr = nearK * max(gridLine(l - uA, .42, max(pl, 1e-4)), aline * .85);
      }
      float sq = max(gridLine(q.x, .55, max(fwidth(q.x), 1e-4)), gridLine(q.y, .55, max(fwidth(q.y), 1e-4)));
      gr = max(gr, sq * farK * .62);
      vec3 gc = mix(vec3(.052, .090, .165), vec3(.080, .125, .17), smoothstep(.3, 1.7, part));
      col += gc * gr * (.55 + .45 * lit) * (1. + 1.2 * tube);
      /* light caught at a glancing angle, and the two lips of the throat */
      col += mix(vec3(.050, .095, .20), vec3(.13, .070, .085), 1. - smoothstep(-uA - .4, uA, l)) * fres * (1. + 1.6 * tube);
      float lip = exp(-pow((abs(l) - uA) / max(.028, fwidth(l)), 2.));
      col += vec3(.34, .50, .80) * lip * .38;
      float fog = 1. - exp(-max(dist - uFocus, 0.) * .045);
      col = mix(col, vec3(.003, .004, .010), fog);
      o = vec4(col, 1.);
    }`;

  /* the folded sheet with the throat, as one thick surface */
  function sheetGeometry(pf, low) {
    const pos = [], nor = [], aS = [], aPhi = [], idx = [], TH = 0.075;
    const add = (p, n, u, v, l, part, phi) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); aS.push(u, v, l, part); aPhi.push(phi); return pos.length / 3 - 1; };
    const grid = (rows, cols, make) => {
      const at = [];
      for (let i = 0; i <= rows; i++) { at.push([]); for (let j = 0; j <= cols; j++) at[i].push(make(i, j)); }
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) idx.push(at[i][j], at[i + 1][j], at[i][j + 1], at[i][j + 1], at[i + 1][j], at[i + 1][j + 1]);
    };
    /* angles round the mouth, with the four corners of the rectangle among them */
    const phis = [], PHI = low ? 80 : 160;
    for (let j = 0; j <= PHI; j++) phis.push(-Math.PI + 2 * Math.PI * j / PHI);
    for (const [x, z] of [[BOX.x0, BOX.z], [BOX.x0, -BOX.z], [BOX.x1, BOX.z], [BOX.x1, -BOX.z]]) phis.push(Math.atan2(z, x));
    phis.sort((u, v) => u - v);
    const edge = (phi) => { const c = Math.cos(phi), s = Math.sin(phi); return Math.min(c > 1e-9 ? BOX.x1 / c : c < -1e-9 ? BOX.x0 / c : 1e9, Math.abs(s) > 1e-9 ? BOX.z / Math.abs(s) : 1e9); };
    const p = V3(0, 0, 0), n = V3(0, 0, 0);
    /* one sheet of the thickness: `down` moves along the face's own normal */
    for (const down of [0, TH]) {
      const point = (l, phi, part) => {
        const h = 0.02, q = pf.at(l), u = pf.at(l + h), w = pf.at(l - h), dr = (u.r - w.r) / (2 * h), dy = (u.y - w.y) / (2 * h), m = Math.hypot(dr, dy) || 1;
        n.set(-dy / m * Math.cos(phi), dr / m, -dy / m * Math.sin(phi));
        p.set(q.r * Math.cos(phi), q.y, q.r * Math.sin(phi)).addScaledVector(n, -down);
        return add(p, n, q.r * Math.cos(phi), q.r * Math.sin(phi), l, part, phi);
      };
      const R = low ? 46 : 90, TUBE = low ? 12 : 24;
      for (const sign of [1, -1]) {
        grid(R, phis.length - 1, (i, j) => {
          const phi = phis[j], far = edge(phi), r = 1 + (far - 1) * (i / R) ** 1.9;
          return point(sign * Math.max(pf.reach(r), pf.a + 1e-4), phi, sign > 0 ? 0 : 2);
        });
      }
      grid(TUBE, phis.length - 1, (i, j) => point(-pf.a + 2 * pf.a * i / TUBE, phis[j], 2 - 2 * i / TUBE));
      /* the fold: a half round that joins the two layers at their left edge */
      grid(low ? 24 : 48, low ? 24 : 48, (i, j) => {
        const th = Math.PI * i / (low ? 24 : 48), z = -BOX.z + 2 * BOX.z * j / (low ? 24 : 48), R = pf.Y;
        n.set(-Math.sin(th), Math.cos(th), 0);
        p.set(BOX.x0 - R * Math.sin(th), R * Math.cos(th), z).addScaledVector(n, -down);
        return add(p, n, BOX.x0 - R * th, z, 99, 2 * smooth(0.15, 0.85, i / (low ? 24 : 48)), 0);
      });
    }
    /* the cut edges: round both layers and along the fold */
    const strip = (pts) => {
      grid(1, pts.length - 1, (i, j) => {
        const [a, m] = pts[j];
        p.copy(a).addScaledVector(m, -TH * i);
        return add(p, m, j, 1 - i, 9, 3, 0);
      });
    };
    for (const sign of [1, -1]) {
      const line = (x0, z0, x1, z1) => strip(Array.from({ length: 41 }, (_, k) => {
        const x = x0 + (x1 - x0) * k / 40, z = z0 + (z1 - z0) * k / 40, r = Math.hypot(x, z), l = sign * pf.reach(r), q = pf.at(l);
        return [V3(x, q.y, z), V3(0, 1, 0)];
      }));
      line(BOX.x0, BOX.z, BOX.x1, BOX.z); line(BOX.x1, BOX.z, BOX.x1, -BOX.z); line(BOX.x1, -BOX.z, BOX.x0, -BOX.z);
    }
    for (const z of [-BOX.z, BOX.z]) strip(Array.from({ length: 49 }, (_, k) => { const th = Math.PI * k / 48; return [V3(BOX.x0 - pf.Y * Math.sin(th), pf.Y * Math.cos(th), z), V3(-Math.sin(th), Math.cos(th), 0)]; }));
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    g.setAttribute("aS", new T.Float32BufferAttribute(aS, 4));
    g.setAttribute("aPhi", new T.Float32BufferAttribute(aPhi, 1));
    g.setIndex(idx);
    return g;
  }

  /* a thin line of light with soft edges, a fixed number of pixels wide; u runs along its length */
  function line(points, color, width, opts) {
    opts = opts || {};
    const n = points.length, pos = [], prev = [], next = [], side = [], u = [], idx = [];
    let total = 0;
    const len = points.map((p, i) => (total += i ? p.distanceTo(points[i - 1]) : 0));
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const p = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
      pos.push(p.x, p.y, p.z); prev.push(a.x, a.y, a.z); next.push(b.x, b.y, b.z); side.push(s); u.push(len[i]);
    }
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("aPrev", new T.Float32BufferAttribute(prev, 3));
    g.setAttribute("aNext", new T.Float32BufferAttribute(next, 3)); g.setAttribute("aSide", new T.Float32BufferAttribute(side, 1));
    g.setAttribute("aU", new T.Float32BufferAttribute(u, 1)); g.setIndex(idx);
    const uni = { uC: { value: V3(...color) }, uW: { value: width }, uRes: { value: new T.Vector2(1000, 700) }, uT: { value: 0 }, uLen: { value: total }, uHead: { value: -1 }, uPulse: { value: opts.pulse || 0 }, uNudge: { value: opts.nudge == null ? 0.14 : opts.nudge }, uBase: { value: opts.base == null ? 1 : opts.base } };
    const m = new T.Mesh(g, K.mat({
      transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: uni,
      vertexShader: `
        in vec3 aPrev, aNext; in float aSide, aU; uniform float uW; uniform vec2 uRes; uniform float uNudge; out float vS, vU;
        vec4 at(vec3 p){ vec4 w = modelMatrix * vec4(p, 1.); w.xyz += normalize(cameraPosition - w.xyz) * uNudge; return projectionMatrix * viewMatrix * w; }
        void main(){
          vec4 c = at(position), a = at(aPrev), b = at(aNext);
          vec2 dir = (b.xy / max(b.w, 1e-4) - a.xy / max(a.w, 1e-4)) * uRes;
          dir = length(dir) > 1e-5 ? normalize(dir) : vec2(1., 0.);
          c.xy += vec2(-dir.y, dir.x) * aSide * (uW * uRes.y / 768. + 1.) / uRes * c.w;
          vS = aSide; vU = aU; gl_Position = c;
        }`,
      fragmentShader: `
        in float vS, vU; out vec4 o; uniform vec3 uC; uniform float uT, uLen, uHead, uPulse, uBase;
        void main(){
          float x = abs(vS), a = exp(-x * x * 4.5) + .12 * (1. - x);
          float ends = smoothstep(0., .7, vU) * smoothstep(0., .7, uLen - vU);
          float k = uBase;
          if (uPulse > 0.) k += uPulse * pow(.5 + .5 * sin(vU * 2.6 - uT * 3.2), 10.);
          if (uHead >= 0.) { float back_ = uHead - vU; k = back_ < 0. ? uBase * .18 : uBase * .18 + 1.8 * exp(-back_ * .75) ; ends = 1.; }
          o = vec4(uC * a * k * ends, 1.);
        }`,
    }));
    m.frustumCulled = false; m.renderOrder = 4;
    m.userData.u = uni; m.userData.len = len;
    /* the point at distance s along the line */
    m.userData.at = (s, out) => { let i = 1; while (i < n - 1 && len[i] < s) i++; const f = clamp((s - len[i - 1]) / Math.max(1e-9, len[i] - len[i - 1]), 0, 1); return out.copy(points[i - 1]).lerp(points[i], f); };
    return m;
  }

  /* a small glow that faces the camera */
  function spark(color, size) {
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), K.mat({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uC: { value: V3(...color) }, uS: { value: size } },
      vertexShader: "uniform float uS; out vec2 v; void main(){ v = position.xy; vec3 c = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz; c *= 1. - min(.3 / max(length(c), 1.), .5); c.xy += position.xy * uS; gl_Position = projectionMatrix * vec4(c, 1.); }",
      fragmentShader: "in vec2 v; out vec4 o; uniform vec3 uC; void main(){ float r = length(v); if (r > 1.) discard; o = vec4(uC * (exp(-r * r * 26.) * 3. + .22 * pow(1. - r, 3.)), 1.); }",
    }));
    m.frustumCulled = false; m.renderOrder = 6;
    return m;
  }

  /* a small ship: a slim hull turned on a lathe, a crew ring, two radiator fins and the glow of its drive; it flies +y */
  function craft() {
    const g = new T.Group();
    const mat = (col, emit, seams) => K.mat({
      uniforms: { uC: { value: V3(...col) }, uE: { value: emit || 0 }, uS: { value: seams ? 1 : 0 } },
      vertexShader: "out vec3 n, e, p; void main(){ p = position; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `in vec3 n, e, p; out vec4 o; uniform vec3 uC; uniform float uE, uS;
        void main(){ vec3 N = normalize(n), V = normalize(e); if (dot(N, V) < 0.) N = -N;
          vec3 S = normalize(vec3(-.45, .80, .40));
          float d = max(dot(N, S), 0.), sp = pow(max(dot(N, normalize(S + V)), 0.), 60.), rim = pow(1. - max(dot(N, V), 0.), 3.);
          float seam = 1. - uS * .28 * (step(.86, fract(p.y * 17.)) + step(.9, fract(atan(p.z, p.x) * 2.5465)));
          o = vec4(uC * (.10 + 1.05 * d) * seam + sp * .55 + vec3(.16, .26, .46) * rim * .8 + uC * uE, 1.); }`,
    });
    const white = mat([0.55, 0.57, 0.60], 0, true), dark = mat([0.045, 0.055, 0.08]), foil = mat([0.55, 0.36, 0.12]);
    const put = (geo, m, y, rz, rx) => { const o = new T.Mesh(geo, m); o.position.y = y; o.rotation.set(rx || 0, 0, rz || 0); g.add(o); return o; };
    const hull = [[0, 0.36], [0.018, 0.345], [0.038, 0.30], [0.052, 0.23], [0.052, 0.06], [0.034, 0.04], [0.026, -0.10], [0.026, -0.17], [0.060, -0.19], [0.066, -0.27], [0.048, -0.29], [0.030, -0.30], [0.052, -0.355]].map(([x, y]) => new T.Vector2(x, y));
    put(new T.LatheGeometry(hull, 28), white, 0);
    put(new T.TorusGeometry(0.125, 0.017, 12, 48), white, 0.15, 0, Math.PI / 2);
    for (const a of [0, Math.PI / 2]) { const s = put(new T.BoxGeometry(0.25, 0.008, 0.01), foil, 0.15); s.rotation.y = a; }
    for (const x of [-1, 1]) { const f = put(new T.BoxGeometry(0.15, 0.17, 0.005), dark, -0.075); f.position.x = x * 0.105; }
    put(new T.TorusGeometry(0.063, 0.008, 8, 32), foil, -0.19, 0, Math.PI / 2);
    const jet = spark([0.35, 0.6, 1.3], 0.11);
    jet.position.y = -0.37;
    g.add(jet);
    return g;
  }

  /* ---------- the scene ---------- */
  function build(ctx) {
    const low = ctx.low, back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.15, bloom: 0.045, labels: [], fade: 1 };
    const st = {
      view: "far", a: 0.5, w: 0.45, dist: 3.4, l: 3.9, fly: 0, lookBack: false, turn: 0, follow: 1, fov: 0,
      vhat: V3(0, 0, 1), shown: "far", dip: 0, clock: 0,
    };
    const MM = () => st.w / 1.42953; // the lensing width W of the paper's eq. and figures
    const N = low ? 256 : 512, BM = low ? 768 : 1536, TOP = 7 * Math.PI, ORDERS = low ? 2 : K.tier === 1 ? 4 : 6;
    const table = new T.DataTexture(new Float32Array(N * 2), N, 2, T.RedFormat, T.FloatType);
    const inverse = new T.DataTexture(new Float32Array(BM * 2), BM, 2, T.RedFormat, T.FloatType);
    for (const t of [table, inverse]) t.minFilter = t.magFilter = T.NearestFilter;
    const mapA = K.map("sky_mw", { linear: true, sizes: ["2k", "4k"] }), mapB = K.map("lab-worm-far", { linear: true, sizes: ["2k", "4k"] });
    const MA = turnOurs(), MB = turnFar();
    const u = {
      uInv: ctx.inv, uTable: { value: table }, uSkyA: { value: mapA }, uSkyB: { value: mapB }, uA: { value: MA }, uB: { value: MB },
      uV: { value: st.vhat }, uK: { value: new T.Vector2(1, 1) }, uRim: { value: 3 }, uN: { value: N }, uGainA: { value: 0.8 }, uGainB: { value: 2.3 }, uFine: { value: low ? 0 : 1 },
    };
    const quad = K.full(K.mat({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: RAY, fragmentShader: SKY }));
    quad.renderOrder = -20; back.add(quad);
    const su = { uBack: { value: inverse }, uV: u.uV, uM: { value: BM }, uTop: { value: TOP }, uPx: { value: 1 }, uFirst: { value: 0 } };
    const starsA = starPoints(su, 0, ORDERS), starsB = starPoints(su, 1, ORDERS);
    back.add(starsA, starsB);
    const size = new T.Vector2();
    starsA.onBeforeRender = (r) => { const rt = r.getRenderTarget(); su.uPx.value = Math.max(1, (rt ? rt.height : r.getDrawingBufferSize(size).y) / 1000); };

    /* ---- the map for the camera's place ---- */
    let mapped = "", map = null;
    const out = new Float32Array(N * 2), inv = new Float32Array(BM * 2);
    function remap() {
      const key = st.l.toFixed(4) + "|" + st.a.toFixed(4) + "|" + st.w.toFixed(4);
      if (key === mapped) return false;
      mapped = key;
      map = P.wormMap(st.l, st.a, MM(), N, out);
      P.wormBack(map, BM, TOP, inv);
      table.image.data.set(map.table); table.needsUpdate = true;
      inverse.image.data.set(inv); inverse.needsUpdate = true;
      u.uRim.value = map.rim; u.uK.value.set(map.K[0], map.K[1]);
      return true;
    }

    /* ---- the diagram ---- */
    const dia = new T.Group(); front.add(dia);
    const space = K.sky();
    space.rotation.set(1.1, 2.2, 0.4); back.add(space);
    space.material.uniforms.uK.value = 1.1;
    space.children[0].material.uniforms.uMW = { value: 0.42 };
    const sheetU = { uN: { value: K.noiseBlock() }, uA: { value: st.a }, uHalf: { value: 1 }, uT: { value: 0 }, uFocus: { value: 20 } };
    const sheetMat = K.mat({ side: T.DoubleSide, uniforms: sheetU, vertexShader: SHEET_VERT, fragmentShader: SHEET_FRAG });
    let built = "", parts = null;
    const info = { short: 0, long: 0 };
    function rebuild() {
      const key = st.a.toFixed(3) + "|" + st.w.toFixed(3);
      if (key === built) return;
      built = key;
      for (const c of dia.children.slice()) { c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== sheetMat) o.material.dispose(); }); dia.remove(c); }
      const pf = profile(st.a, MM());
      sheetU.uA.value = st.a;
      dia.add(new T.Mesh(sheetGeometry(pf, low), sheetMat));
      const lift = 0.035;
      const path = (pts) => pts.map(([l, phi]) => { const v = onSurface(pf, l, phi); v.y += Math.abs(l) > st.a + 0.3 ? lift : 0; return v; });
      /* light from one star on our layer: some of it goes down the throat, some only bends past the mouth */
      const star = V3(5.55, 0, -3.15), aim = Math.atan2(-star.z, -star.x), rays = [];
      star.y = pf.at(pf.reach(Math.hypot(star.x, star.z))).y + 0.05;
      for (const off of [-0.52, -0.34, -0.215, -0.115, -0.04, 0.045, 0.12, 0.225, 0.36]) {
        const g = geodesic(pf, star.x, star.z, Math.cos(aim + off), Math.sin(aim + off)), through = Math.abs(g.b) < 1;
        const m = line(path(g.pts), through ? [0.95, 0.60, 0.20] : [0.24, 0.42, 0.80], through ? 1.7 : 1.3, { pulse: through ? 1.3 : 0.8, base: 0.55 });
        rays.push(m); dia.add(m);
      }
      const sun = spark([1.1, 0.85, 0.5], 0.42); sun.position.copy(star); dia.add(sun);
      /* two places, one above the other in the drawing: far apart along space, close through the throat */
      const A = V3(4.35, 0, 2.55), rA = Math.hypot(A.x, A.z), phiA = Math.atan2(A.z, A.x), lA = pf.reach(rA);
      A.y = pf.at(lA).y; const B = V3(A.x, -A.y, A.z);
      const short_ = [];
      for (let i = 0; i <= 160; i++) { const l = lA - 2 * lA * i / 160, v = onSurface(pf, l, phiA); if (Math.abs(l) > st.a + 0.3) v.y += lift; short_.push(v); }
      const long_ = [], x0 = BOX.x0, R = pf.Y;
      const flat = (x, sign) => V3(x, sign * (pf.at(pf.reach(Math.max(1, Math.hypot(x, A.z)))).y + lift), A.z);
      for (let i = 0; i <= 60; i++) long_.push(flat(A.x + (x0 - A.x) * i / 60, 1));
      for (let i = 1; i < 40; i++) { const th = Math.PI * i / 40; long_.push(V3(x0 - (R + lift) * Math.sin(th), (R + lift) * Math.cos(th), A.z)); }
      for (let i = 0; i <= 60; i++) long_.push(flat(x0 + (A.x - x0) * i / 60, -1));
      const way = line(short_, [0.20, 0.85, 0.72], 2.2, { nudge: 0.3 }), round = line(long_, [1.0, 0.66, 0.24], 2.2, { nudge: 0.2 });
      dia.add(way, round);
      info.short = 2 * lA; info.long = 2 * (A.x - x0) + Math.PI * R;
      const ship = craft(), pulse = spark([1.0, 0.72, 0.32], 0.36), home = spark([0.5, 0.75, 1.2], 0.3), goal = spark([1.1, 0.5, 0.5], 0.3);
      ship.scale.setScalar(1.55);
      home.position.copy(A); goal.position.copy(B);
      dia.add(ship, pulse, home, goal);
      parts = { pf, rays, way, round, ship, pulse, A, B };
      S.places = { A, B, throat: V3(1.25 * Math.cos(phiA), 0, 1.25 * Math.sin(phiA)), fold: V3(x0 + 0.25, 0, A.z) };
      if (K.touch) K.touch();
    }

    /* a picture that does not come must not keep the experiment from opening */
    const soon = (promise) => Promise.race([promise, new Promise((ok) => setTimeout(ok, 20000))]);
    S.ready = Promise.all([
      soon(mapA.userData.ready), soon(mapB.userData.ready),
      starList(["./assets/stars/hip7.bin"].concat(K.tier ? ["./assets/films/data/hd/sky_faint.bin"] : []), MA, 9).then((s) => { starsA.userData.fill(s); if (K.touch) K.touch(); }),
      starList(["./assets/films/data/hd/lab-worm-stars.bin"], MB, K.tier ? 12 : 7).then((s) => { starsB.userData.fill(s); if (K.touch) K.touch(); }),
    ]);

    /* ---- controls ---- */
    const throatOf = (s) => 0.02 * Math.pow(500, s), sliderOf = (len) => Math.log(len / 0.02) / Math.log(500);
    const reach = () => st.a + 8;
    // The sign of the proper distance distinguishes the two mouths, even when looking back.
    const side = () => Math.abs(st.l) <= st.a ? 0 : Math.sign(st.l);
    const positionLabel = () => side() === 0 ? L("trong họng", "in the throat")
      : side() > 0 ? L("phía xuất phát", "starting side") : L("phía bên kia", "far side");
    const goFly = () => {
      const to = st.l > 0 ? -1 : 1;
      if (st.fly) { st.fly = 0; return; }
      if (st.l * to > reach() - 0.3) return;
      st.fly = to;
      if (ctx.sound && ctx.sound.whoosh) ctx.sound.whoosh();
    };
    const setView = (v) => {
      if (v === st.view) return;
      st.view = v; st.fly = 0; st.lookBack = false;
      if (v === "fly") st.follow = 0;
    };
    S.controls = () => {
      const c = [{
        type: "seg", label: L("Cách xem", "View"), get: () => st.view, set: setView,
        options: [["far", L("Từ xa", "From afar")], ["fly", L("Trên tàu", "On board")], ["map", L("Sơ đồ", "Diagram")]],
      }];
      if (st.view === "far") c.push({ type: "btn", main: true, label: L("Bay xuyên qua", "Fly through"), act: () => { setView("fly"); if (st.l < 0) st.l = st.a + st.dist; goFly(); } });
      if (st.view === "map") c.push({ type: "btn", main: true, label: L("Cho đua lại", "Race again"), act: () => { st.race = st.clock; } });
      if (st.view === "far") c.push({ type: "range", label: L("Khoảng cách tới miệng", "Distance to the mouth"), min: 0.6, max: 16, step: 0.05, get: () => st.dist, set: (v) => { st.dist = v; }, fmt: (v, n) => n(v, 1) + " ρ" });
      if (st.view === "fly") c.push(
        { type: "btn", main: true, label: st.fly ? L("Dừng lại", "Stop here") : st.l > 0 ? L("Bay vào", "Fly in") : L("Bay về", "Fly back"), act: goFly },
        { type: "range", label: L("Vị trí trên đường bay", "Place along the way"), min: -1, max: 1, step: 0.001, get: () => clamp(-st.l / reach(), -1, 1), set: (v) => { st.l = -v * reach(); st.fly = 0; },
          fmt: () => ctx.say(positionLabel()) },
        { type: "check", label: L("Ngoảnh lại phía sau", "Look behind"), get: () => st.lookBack, set: (v) => { st.lookBack = v; } },
      );
      c.push(
        { type: "range", label: L("Chiều dài họng", "Length of the throat"), min: 0, max: 1, step: 0.002, get: () => sliderOf(2 * st.a), set: (v) => { const was = st.l / Math.max(1e-9, st.a); st.a = throatOf(v) / 2; if (st.view === "fly" && Math.abs(was) < 1) st.l = was * st.a; }, fmt: (v, n) => n(2 * st.a, 2 * st.a < 0.1 ? 2 : 1) + " ρ" },
        { type: "range", label: L("Độ thoải của miệng", "Gentleness of the mouth"), min: 0.05, max: 1.2, step: 0.01, get: () => st.w, set: (v) => { st.w = v; }, fmt: (v, n) => n(v, 2) + " ρ" },
        ctx.storyButton("worm"),
      );
      return c;
    };

    S.onChapter = (ch) => {
      if (!ch) return;
      if (ch.cam === "far" || ch.cam === "fly" || ch.cam === "map") setView(ch.cam);
      if (ch.throat != null) st.a = ch.throat / 2;
      if (ch.do === "fly" && st.view === "fly" && !st.fly) { if (st.l < 0) st.l = st.a + st.dist; goFly(); }
      ctx.refresh();
    };

    S.read = (n) => {
      const hyp = L("Giả thuyết. Muốn giữ họng mở cần vật chất mang năng lượng âm, chưa ai thấy nó bao giờ.", "Hypothesis. Holding the throat open needs matter with negative energy, which nobody has ever seen.");
      const rho = P.wormExoticDensity(1000).toExponential(1) + " J/m³";
      if (st.view === "map") return {
        big: L("Không gian gấp lại, họng nối hai lớp", "Space folded over, a throat between the layers"),
        why: L("Phễu gần miệng vẽ đúng theo metric. Chiều thứ ba chỉ để vẽ, và đường vòng thật dài hơn thế rất nhiều.", "The funnel near the mouth follows the metric. The third dimension is only for drawing, and the true way round is far longer than this."),
        lines: [
          [L("Đường tắt qua họng", "Short way, through"), n(info.short, 0) + " ρ"],
          [L("Đường vòng theo nếp gấp", "Long way, round the fold"), n(info.long, 0) + " ρ"],
          [L("Tàu đi 0,6 tốc độ ánh sáng qua đường tắt vẫn tới trước", "A ship at 0.6 of light speed still gets there first"), ""],
        ],
      };
      const w = P.worm(st.l, 1, st.a, MM());
      const where = side() === 0 ? L("Trong họng: mỗi đầu là một bầu trời", "In the throat: a sky at each end")
        : side() > 0 ? (st.view === "far" ? L("Quả cầu ấy là cả một bầu trời khác", "That ball is a whole other sky") : L("Ở phía xuất phát", "On the starting side"))
          : L("Đã sang phía bên kia", "You are on the far side");
      return {
        big: where,
        why: hyp,
        lines: [
          [L("Bầu trời bên kia: chúng tôi chọn một vùng đang sinh sao", "The far sky: we chose a place where stars are being born"), ""],
          st.view === "far" ? [L("Khoảng cách tới miệng", "Distance to the mouth"), n(st.l - st.a, 1) + " ρ"] : [L("Vị trí ℓ (0 là giữa họng)", "Place ℓ (0 is mid-throat)"), n(st.l, 2) + " ρ"],
          [L("Bán kính mặt cầu tại đây", "Radius of the sphere here"), n(w.r, 2) + " ρ"],
          [L("Nếu ρ = 1 km, năng lượng âm cỡ", "For ρ = 1 km, negative energy of order"), rho],
        ],
      };
    };

    /* ---- every frame ---- */
    const F = V3(0, 0, -1), away = V3(0, 0, 0), upv = V3(0, 0, 0), tag = V3(0, 0, 0), q = new T.Quaternion(), qq = new T.Quaternion();
    const tags = [V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0)];
    let lastRead = 0, lastV = V3(0, 0, 1);
    S.frame = (dt, t, view, cam) => {
      const still = STILL();
      st.clock += dt;
      /* crossing between the pictures of the sky and the drawing goes through a short dip of the light */
      const wantMap = st.view === "map";
      if (wantMap !== (st.shown === "map")) {
        st.dip = Math.min(1, st.dip + dt / 0.28);
        if (st.dip >= 1 || !S.started) {
          st.shown = st.view;
          if (wantMap) st.enter = st.race = st.clock;
          /* back from the drawing: the eye faces the mouth again, whatever was turned or zoomed there */
          else if (S.started) { ctx.cut(); st.ahead = true; st.fov = 0; }
        }
      } else { st.shown = st.view; st.dip = Math.max(0, st.dip - dt / 0.45); }
      S.started = true;
      S.fade = 1 - st.dip;
      const map_ = st.shown === "map";
      dia.visible = space.visible = map_;
      quad.visible = starsA.visible = starsB.visible = !map_;

      if (map_) {
        rebuild();
        const aspect = cam.aspect || 1.6, tallNow = aspect < 1;
        const fov = 34, half = Math.tan(fov * D2R / 2);
        /* an upright screen: the lab moves the eye back by itself to clear the panel, more the more it covers; that is
           reckoned here the same way, so that the sheet just fits the width */
        let need = Math.max(9.8 / (half * aspect), (parts.pf.Y + 4.7) / half);
        if (tallNow) {
          const h = window.innerHeight, box = document.getElementById("panel"), covered = Math.min(h * 0.6, box ? Math.min(box.getBoundingClientRect().height, h * 0.5) : 0);
          const free = window.innerWidth / Math.max(120, h - covered), by = Math.min(2.1, Math.max(1, 1.25 / free) * 1.25);
          need = 8.35 / (Math.tan(fov * 1.18 * D2R / 2) * aspect) / by;
        }
        /* the eye arrives looking down into the mouth and swings to the side */
        const k = still ? 1 : smooth(0, 2.2, st.clock - (st.enter || 0));
        view({ at: [-0.3, -0.25, 0], dist: need, yaw: 0.02 + 0.40 * k + (still ? 0 : 0.10 * Math.sin((st.clock - (st.enter || 0)) * 0.11)), pitch: 1.15 - (tallNow ? 0.80 : 0.83) * k, fov, min: 6, max: 90 });
        const dist = cam.position.length();
        sheetU.uFocus.value = dist; sheetU.uT.value = t;
        S.bloom = 0.06; S.expo = 1.15;
        /* the ship takes the short way while a pulse of light goes the long way round */
        const cycle = 11, c = still ? 7.2 : (st.clock - (st.race || 0)) % cycle, light = info.long / 9.2;
        const sShip = clamp(c * 0.6 * light, 0, info.short), sLight = clamp(c * light, 0, info.long);
        parts.round.userData.u.uHead.value = sLight;
        parts.way.userData.u.uHead.value = sShip;
        parts.round.userData.at(sLight, parts.pulse.position);
        const at = parts.way.userData.at, p0 = at(sShip, parts.ship.position).clone();
        const ahead = at(Math.min(info.short, sShip + 0.15), tag).clone().sub(at(Math.max(0, sShip - 0.15), away));
        /* it rides just above the layer; inside the throat it is nearer the eye than the wall */
        const inThroat = smooth(parts.pf.a + 2.2, parts.pf.a + 0.2, Math.abs(p0.y) < parts.pf.Y ? Math.hypot(p0.x, p0.z) - 1 + parts.pf.a : 9);
        parts.ship.position.copy(p0).addScaledVector(upv.set(0, 1, 0), 0.24 * (1 - inThroat));
        parts.ship.position.addScaledVector(away.copy(cam.position).sub(p0).normalize(), 0.5 * inThroat);
        if (ahead.lengthSq() > 1e-8) parts.ship.quaternion.setFromUnitVectors(upv.set(0, 1, 0), ahead.normalize());
        for (const r of parts.rays) { r.userData.u.uT.value = still ? 0 : t; r.userData.u.uRes.value.set(cam.aspect * 768, 768); }
        for (const r of [parts.way, parts.round]) r.userData.u.uRes.value.set(cam.aspect * 768, 768);
        const pl = S.places;
        /* the goal lies on the lower layer: no label for it while the upper one is in the way */
        const up = (parts.pf.Y - pl.B.y) / Math.max(1e-6, cam.position.y - pl.B.y);
        const hx = pl.B.x + (cam.position.x - pl.B.x) * up, hz = pl.B.z + (cam.position.z - pl.B.z) * up;
        const hidden = cam.position.y > parts.pf.Y && hx > BOX.x0 && hx < BOX.x1 && Math.abs(hz) < BOX.z && Math.hypot(hx, hz) > 1.6;
        S.labels = [
          [pl.A, 0.45, L("Nơi đi", "Start")],
          [pl.throat, tallNow ? -0.7 : 0, L("Đường tắt " + Math.round(info.short) + " ρ", "Short way " + Math.round(info.short) + " ρ")],
          [pl.fold, 0, L("Đường vòng " + Math.round(info.long) + " ρ", "Long way " + Math.round(info.long) + " ρ")],
        ];
        if (!hidden) S.labels.push([pl.B, -0.75, L("Nơi đến", "Goal")]);
        return;
      }
      S.bloom = 0.045; S.expo = 1.15;

      /* where the camera is: from afar at the distance asked for; in flight where the flight has brought it */
      if (st.view !== "fly") {
        const goal = st.a + st.dist, gap = goal - st.l;
        st.l = Math.abs(gap) < 0.002 || still ? goal : st.l + gap * (1 - Math.exp(-dt * 2.6));
      } else if (st.fly) {
        const x = Math.max(0, Math.abs(st.l) - st.a), speed = (still ? 0.6 : 1) * (0.42 + 0.33 * x + (x <= 0 ? Math.min(0.9, st.a * 0.2) : 0));
        const previousSide = side();
        st.l += st.fly * dt * speed;
        const end = st.a + 7;
        if (st.l * st.fly > end) { st.l = end * st.fly; st.fly = 0; }
        if (!st.fly || previousSide !== side() || t - lastRead > 0.2) { lastRead = t; ctx.refresh(); }
      }
      st.follow = st.view === "fly" ? 0 : Math.min(1, st.follow + dt / 1.4);
      const goalTurn = st.lookBack ? Math.PI : 0;
      st.turn = still ? goalTurn : st.turn + (goalTurn - st.turn) * (1 - Math.exp(-dt * 3.2));

      /* the eye: one place (the sky does not care where the camera of the scene stands), only its turning */
      const tallNow = (cam.aspect || 1.6) < 1;
      const goalFov = st.view === "fly" ? (tallNow ? 70 : 74) : tallNow ? 62 : 44;
      st.fov = st.fov ? st.fov + (goalFov - st.fov) * (1 - Math.exp(-dt * (still ? 30 : 1.8))) : goalFov;
      const drift = still || st.view !== "far" ? 0 : 0.16 * Math.sin(st.clock * 0.045);
      st.drift = st.view === "far" ? drift : st.drift || 0;
      view({ look: true, yaw: (st.drift || 0) + st.turn, pitch: 0, fov: st.fov });
      F.set(0, 0, -1).applyQuaternion(cam.quaternion);
      if (st.ahead) { st.ahead = false; st.follow = 1; st.vhat.copy(F).negate(); if (st.view === "fly") st.follow = 0; }
      if (st.view === "far") {
        /* the mouth is always ahead: turning the view carries the camera round it */
        away.copy(F).negate();
        if (st.follow < 1) {
          q.setFromUnitVectors(st.vhat, away);
          qq.identity().slerp(q, smooth(0, 1, st.follow) * Math.min(1, dt * 14 * st.follow + 0.02));
          st.vhat.applyQuaternion(qq).normalize();
          if (st.follow > 0.98) st.follow = 1;
        } else st.vhat.copy(away);
      }
      const moved = remap();
      if (moved || lastV.distanceToSquared(st.vhat) > 1e-9) { lastV.copy(st.vhat); if (K.touch) K.touch(); }

      /* a label under the mouth, only while it is seen as a ball */
      if (st.view === "far" && st.l > st.a + 0.9) {
        const beta = Math.asin(Math.min(1, 1 / P.worm(st.l, 1, st.a, MM()).r));
        upv.set(0, 1, 0).applyQuaternion(cam.quaternion);
        tags[0].copy(st.vhat).multiplyScalar(-Math.cos(beta + 0.055) * 10).addScaledVector(upv, -Math.sin(beta + 0.055) * 10);
        S.labels = [[tags[0], 0, L("Miệng lỗ giun (giả thuyết)", "Wormhole mouth (hypothesis)")]];
      } else S.labels = [];
    };

    S.state = st;
    S.info = info;
    Object.defineProperty(S, "map", { get: () => map });
    return S;
  }

  window.LabWorm = { id: "worm", kind: "hyp", icon: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.500a4.500 4.500 0 100 9 4.500 4.500 0 000-9M5 6c3 2 3 10 0 12", name: L("Lỗ giun", "Wormhole"), build };
})();
