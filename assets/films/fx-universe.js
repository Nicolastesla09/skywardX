/* SKY-225: pictures for "The universe": the foam before the beginning, the ripples of inflation, the hot sea and the nuclei
   that form in it, the first light, the dark ages, the first stars, the baked cosmic web, galaxies, a red dwarf, a lone black
   hole and the last silence. Everything is a function of the film time t (the story) and of s (seconds of real time, for
   boiling, flowing and turning). Nothing is remembered between frames. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, { clamp, mat, full, FULL, NOISE, rng } = K;
  const V3 = (x, y, z) => new T.Vector3(x, y, z), U = (v) => ({ value: v });
  const ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
  const OVER = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };

  /* cellular noise that repeats: r = distance to the nearest centre, g = distance to the border, b = a number for the cell */
  let cells = null;
  function cellBlock() {
    if (cells) return cells;
    const n = 48, C = 6, r = rng(23), pt = new Float32Array(C * C * C * 4), d = new Uint8Array(n * n * n * 4);
    for (let i = 0; i < pt.length; i++) pt[i] = r();
    let o = 0;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
      const fx = x / n * C, fy = y / n * C, fz = z / n * C, X = fx | 0, Y = fy | 0, Z = fz | 0; let a = 9, b = 9, id = 0;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const p = ((((Z + k + C) % C) * C + ((Y + j + C) % C)) * C + ((X + i + C) % C)) * 4, dx = X + i + pt[p] - fx, dy = Y + j + pt[p + 1] - fy, dz = Z + k + pt[p + 2] - fz, q = dx * dx + dy * dy + dz * dz;
        if (q < a) { b = a; a = q; id = pt[p + 3]; } else if (q < b) b = q;
      }
      a = Math.sqrt(a); b = Math.sqrt(b); d[o] = clamp(a * 220, 0, 255); d[o + 1] = clamp((b - a) * 300, 0, 255); d[o + 2] = id * 255; d[o + 3] = 255;
    }
    cells = new T.Data3DTexture(d, n, n, n); cells.format = T.RGBAFormat; cells.minFilter = cells.magFilter = T.LinearFilter; cells.wrapS = cells.wrapT = cells.wrapR = T.RepeatWrapping; cells.unpackAlignment = 1; cells.needsUpdate = true; return cells;
  }

  /* ---------------------------------------------------------------- full-screen pictures ------------------------------- */
  const RAY = `in vec2 v; out vec4 o; uniform vec3 uCam, uX, uY, uZ; uniform float uT, uS, uAsp, uLift, uJ; uniform int uSteps;
    vec3 ray(){ return normalize(uZ + uX * (v.x * 2. - 1.) + uY * (v.y * 2. - 1.)); }
    /* screen place counted from where the subject stands, in picture heights */
    vec2 mid(){ return (v - vec2(.5, .5 + uLift)) * vec2(uAsp, 1.); }
    float h11(float n){ return fract(sin(n * 127.1 + 1.7) * 43758.5453); }
    float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    /* far stars in a direction */
    vec3 sky(vec3 rd, float scale, float few){ vec3 sp = rd * scale, c = floor(sp); float h = h31(c); if (h < few) return vec3(0.); vec3 q = fract(sp) - .5 - (vec3(h31(c + 1.3), h31(c + 2.1), h31(c + 3.7)) - .5) * .5; float k = (h - few) / (1. - few);
      return mix(vec3(.75, .85, 1.2), vec3(1.2, .85, .6), h31(c + 9.)) * smoothstep(.16, .0, length(q)) * (.15 + 1.2 * k * k * k); }`;

  /* 0. before: darkness in which space itself trembles. Sheets of tiny ripples lie one behind another and we push slowly
     through them; there is light only where two trains of ripples cross, now and then a warm glint. No edges, no cells.
     A picture of an idea, not of anything seen. */
  const FOAM = `uniform float uK, uPoint;
    /* an even random field: five trains of waves of one length crossing from all sides */
    float train(vec2 p, float id, float t){ float h = 0.; for (int k = 0; k < 5; k++) { float an = (float(k) + .8 * h11(id + float(k) * 7.3)) * 1.2566, L = .72 + .62 * h11(id * 1.7 + float(k)); h += sin(dot(p, vec2(cos(an), sin(an))) / L + 6.283 * h11(id + float(k) * 3.1) + t * (h11(float(k) + id * 2.) - .5) * 2.4); } return h * .45; }
    void main(){
      vec2 c = mid(); float r = length(c);
      vec3 col = vec3(.0004, .0006, .0030) + vec3(.004, .008, .030) * exp(-r * r * 3.);
      for (int i = 0; i < 7; i++) {
        float x = (float(i) + .5) / 7. + uT * .040, f = fract(x), id = floor(x) * 7. + float(i);
        float z = mix(3.2, .28, f), w = smoothstep(.0, .22, f) * smoothstep(1., .72, f), blur = abs(f - .55);
        vec2 p = c * z * 44. + vec2(h11(id), h11(id + 5.)) * 90.;
        float a = train(p, id, uS * .9), b = train(p * 1.13 + 17., id + 40., uS * .7);
        float k = mix(16., 2.2, smoothstep(.0, .45, blur));
        float cross_ = exp(-(a * a + b * b) * k), line = exp(-a * a * k * 1.6) + exp(-b * b * k * 1.6);
        /* the trembling comes and goes in patches */
        float patch_ = smoothstep(.36, .70, texture(uN, vec3(c * z * .55 + h11(id + 2.), uS * .020 + h11(id))).r);
        float warm = smoothstep(.66, .78, texture(uN, vec3(c * z * 1.3 + h11(id + 3.) * 3., uS * .031)).r);
        vec3 tint = mix(vec3(.12, .30, 1.0), vec3(1.25, .62, .24), warm);
        float fade_ = w / (.55 + z * .42);
        col += tint * (cross_ * (.48 / (1. + 3. * blur)) + line * .006) * patch_ * patch_ * fade_ * (1. + 1.5 * warm * cross_);
      }
      /* all of it drawing towards the first point of light */
      col *= 1. - .55 * uPoint * smoothstep(.02, .5, r);
      col += vec3(.75, .86, 1.3) * uPoint * (exp(-r * r * 2600. / (.15 + uPoint)) * 2.4 + exp(-r * 22.) * .30 + exp(-r * 6.) * .05);
      o = vec4(col * uK, 1.);
    }`;

  /* 1. inflation: the same ripples stretched without end out of the middle, past us, new fine ones always appearing inside;
     what moves fast is drawn out along its way. A picture, not a computation. */
  const INFL = `uniform float uZoom, uK, uWarm;
    /* an even random field: five trains of waves of one length crossing from all sides */
    float train(vec2 p, float id, float t){ float h = 0.; for (int k = 0; k < 5; k++) { float an = (float(k) + .8 * h11(id + float(k) * 7.3)) * 1.2566, L = .72 + .62 * h11(id * 1.7 + float(k)); h += sin(dot(p, vec2(cos(an), sin(an))) / L + 6.283 * h11(id + float(k) * 3.1) + t * (h11(float(k) + id * 2.) - .5) * 2.4); } return h * .45; }
    void main(){
      vec2 c = mid(); float r = length(c);
      vec3 cool = mix(vec3(.14, .26, 1.0), vec3(1.0, .62, .34), smoothstep(.0, .65, uWarm)), hot = mix(vec3(.55, .80, 1.5), vec3(1.35, 1.2, 1.05), smoothstep(.2, 1., uWarm));
      float soft = 0., sharp = 0., jit = fract(dith(gl_FragCoord.xy) + uJ);
      for (int i = 0; i < 6; i++) {
        float x = float(i) / 6. + uZoom, f = fract(x), id = floor(x) * 6. + float(i);
        float S = exp2(mix(-7.3, -2.3, f)), w = smoothstep(.0, .20, f) * smoothstep(1., .66, f);
        float a = 0., b = 0.;
        for (int m = 0; m < 6; m++) {                            /* drawn out from the middle */
          float q = 1. - (float(m) + jit) / 6. * .17;
          vec2 p = c * q / S + vec2(h11(id), h11(id + 5.)) * 60.;
          float u = train(p, id, uS * .6), v = train(p * 1.21 + 9., id + 40., uS * .5);
          a += exp(-u * u * 2.6); b += exp(-(u * u + v * v) * 5.);
        }
        float far = smoothstep(.0, .03 + S * 3., r);
        soft += a / 6. * w * far; sharp += b / 6. * w * far;
      }
      vec3 col = mix(vec3(.001, .002, .010), vec3(.030, .016, .012), uWarm) + cool * soft * soft * .070 + hot * sharp * sharp * .55 + hot * sharp * .12;
      col *= .55 + .9 * exp(-r * r * 2.2);
      /* the middle everything comes out of */
      col += hot * (exp(-r * r * 420.) * 1.0 + exp(-r * 15.) * .30 + exp(-r * 5.) * .04);
      col += hot * uWarm * uWarm * uWarm * (.04 + .30 * exp(-r * r * 4.));
      col *= 1. - .35 * smoothstep(.35, 1.0, r);
      col = col * col / (col + .30) * .80;                    /* dark between the streaks of light */
      o = vec4(col * uK, 1.);
    }`;

  /* smooth look into a volume (cubic B-spline out of eight linear reads): no grid to be seen */
  const CUBIC = `vec4 cubic(highp sampler3D s, vec3 uv){ vec3 n = vec3(textureSize(s, 0)), x = uv * n - .5, i = floor(x), f = x - i, f2 = f * f, f3 = f2 * f;
      vec3 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (3. * f3 - 6. * f2 + 4.) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / n, b = (i + 1.5 + w3 / g1) / n;
      return mix(mix(mix(texture(s, vec3(b.x, b.y, b.z)), texture(s, vec3(a.x, b.y, b.z)), g0.x), mix(texture(s, vec3(b.x, a.y, b.z)), texture(s, vec3(a.x, a.y, b.z)), g0.x), g0.y),
                 mix(mix(texture(s, vec3(b.x, b.y, a.z)), texture(s, vec3(a.x, b.y, a.z)), g0.x), mix(texture(s, vec3(b.x, a.y, a.z)), texture(s, vec3(a.x, a.y, a.z)), g0.x), g0.y), g0.z); }
    `;

  /* 2. the furnace: plasma as real glowing fog, marched with depth. uFog holds two tiling random fields (baked). Its colour
     is its temperature (given from outside); the brightest knots burn towards white. A picture of fog, not a computation
     of the plasma. */
  const SEA = `uniform sampler3D uFog3; uniform vec3 uHot, uDeep; uniform float uK, uFlow;
    void main(){
      vec3 rd = ray(), ro = uCam * .42; vec3 col = vec3(0.); float tr = 1.;
      float n = float(uSteps) * .9, t = .14, j = fract(dith(gl_FragCoord.xy) + uJ);
      for (int i = 0; i < 46; i++) {
        if (float(i) >= n) break;
        float dt = .045 + t * .080; vec3 p = ro + rd * (t + dt * j);
        vec2 w = texture(uFog3, p * .21 + vec3(uFlow * .11, -uFlow * .06, uS * .006)).rg - .5;
        vec3 q = p * .30 + vec3(w, w.x - w.y) * .55 + vec3(0., uFlow * .20, uFlow * .42);
        vec2 w2 = texture(uFog3, q * 1.7 + vec3(uS * .011, 0., 0.)).rg - .5; q += vec3(w2.y, w2.x, w2.x + w2.y) * .16;
        float a = texture(uFog3, q).r, b = texture(uFog3, q * 2.1 - vec3(0., 0., uFlow * .3)).r;
        float heat = a * .72 + b * .28;
        float body = smoothstep(.49, .74, heat);
        float fil = pow(1. - clamp(abs(b - .5) * 4.2, 0., 1.), 3.) * smoothstep(.42, .66, a);
        float core = smoothstep(.66, .82, heat); core *= core;
        float near = smoothstep(.12, .8, t);
        /* great dark billows and bright ones */
        float big = smoothstep(.40, .62, texture(uFog3, p * .10 + vec3(w * .10, 0.) + vec3(uFlow * .03, 2.7, uS * .002)).r);
        float al = 1. - exp(-(body * 2.0 + fil * 1.1) * near * dt * 2.4);
        vec3 white = mix(uHot, vec3(1.7), .50);
        vec3 e = uDeep * (.02 + 1.3 * body * body) + uHot * fil * .60 + white * core * 3.6;
        col += tr * (al * e + uHot * fil * fil * near * dt * .35) * (.02 + 1.8 * big * big * big);
        tr *= 1. - al * .92; t += dt; if (tr < .015) break;
      }
      col += tr * uDeep * .06;
      /* the blaze deep inside, seen through the gaps */
      vec2 c = mid(); float r2 = dot(c - vec2(.04, .10), c - vec2(.04, .10));
      col += uHot * (exp(-r2 * 30.) * .45 + exp(-r2 * 4.) * .06) * (.3 + .7 * tr);
      col = col * col * 1.5 / (col + .55);                     /* deep shadow between the bright threads */
      col *= 1. - .35 * smoothstep(.2, .95, length(c));
      o = vec4(col * uK, 1.);
    }`;

  /* 3. first light: we stand at the middle of the glowing shell, so every patch has its true size in the sky (the large
     ones about one degree). uSky: a Gaussian sky with the measured spectrum (bake-universe-cmb.py), contrast drawn far
     stronger than it is. Before it, the last of the opaque plasma as billows that thin and part. */
  const CMB = `uniform sampler2D uSky; uniform sampler3D uFog3; uniform float uFog, uRed, uK;
    vec3 wall(vec3 d){
      /* turned so that neither pole of the picture is near the line of sight */
      vec3 q = vec3(d.x, d.z * .80 - d.y * .60, d.y * .80 + d.z * .60);
      vec2 uv = vec2(atan(q.x, -q.z) / 6.2831853 + .5, asin(clamp(q.y, -1., 1.)) / 3.14159265 + .5);
      float T = (textureLod(uSky, uv, 0.).r - .502) * 4.;                          /* in standard deviations */
      float x = clamp(.5 + T * .27, 0., 1.);
      vec3 hot = mix(mix(vec3(.085, .007, .002), vec3(.50, .085, .006), smoothstep(.02, .36, x)), mix(vec3(1.02, .36, .040), vec3(1.55, 1.02, .46), smoothstep(.66, .97, x)), smoothstep(.36, .66, x));
      vec3 cool = mix(mix(vec3(.022, .001, .001), vec3(.15, .012, .003), smoothstep(.02, .36, x)), mix(vec3(.38, .044, .007), vec3(.72, .17, .030), smoothstep(.66, .97, x)), smoothstep(.36, .66, x));
      return mix(hot, cool, uRed);
    }
    void main(){
      vec3 rd = ray();
      vec2 c = mid();
      vec3 col = wall(rd) * (1. - .30 * smoothstep(.2, 1., length(c))) * .86;
      if (uFog > .002) {
        /* glowing fog seen from inside: no surfaces, only more and less light; it thins from where we stand outwards */
        float gone = 1. - uFog, tr = 1.; vec3 L = vec3(0.); float j = fract(dith(gl_FragCoord.xy) + uJ);
        float t = .15;
        for (int i = 0; i < 26; i++) {
          float dt = .12 + t * .09; vec3 p = rd * (t + dt * j) + vec3(uS * .016, uS * .006, -uS * .011) - uZ * gone * .9;
          vec2 w = texture(uFog3, p * .19).rg - .5;
          vec3 q = p * .34 + vec3(w, w.y - w.x) * .26;
          float a = texture(uFog3, q).r * .72 + texture(uFog3, q * 2.6 + uS * .003).r * .28;
          float body = smoothstep(.44, .66, a);
          float al = 1. - exp(-(.10 + 1.6 * body) * dt * 1.7 * uFog * uFog * uFog * smoothstep(gone * 4. - .6, gone * 4. + .8, t));
          float far = 1. - exp(-t * .45);
          /* brighter where light from deeper in comes through */
          float thin = smoothstep(.40, .62, texture(uFog3, q * .55 + 3.1).r);
          vec3 e = mix(vec3(.10, .010, .001), vec3(.62, .17, .012), smoothstep(.0, .55, body)) + vec3(1.1, .62, .22) * smoothstep(.55, 1., body) * (.3 + 1.4 * thin);
          L += tr * al * e * (.30 + .80 * far) * (.25 + 1.35 * thin); tr *= 1. - al; t += dt; if (tr < .02) break;
        }
        vec3 deep = vec3(.75, .30, .040) * (.25 + 1.5 * exp(-dot(c, c) * 3.));
        col = L + tr * mix(col, deep, smoothstep(.55, 1., uFog));
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 4. the dark ages: dim cold wisps of gas, soft and clumpy, slowly drawing together */
  const DARK = `uniform float uG, uK;
    void main(){
      vec3 rd = ray(); vec3 col = vec3(.0012, .0010, .0055) + vec3(.004, .002, .015) * smoothstep(-.6, .7, dot(rd, normalize(vec3(.3, .5, -.8))));
      col += sky(rd, 90., .985) * .08;
      for (int i = 0; i < 4; i++) {
        float z = .9 + float(i) * 1.05; vec3 p = (rd * z + uCam * 2.2) * .27 + vec3(float(i) * .53, float(i) * .29, float(i) * .83);
        vec3 w = vec3(texture(uN, p * .42 + uS * .004).r, texture(uN, p * .42 + .37).r, texture(uN, p * .42 + .71 - uS * .003).r) - .5;
        vec3 q = p + w * .95;
        float a = texture(uN, q * .62).r - .5, b = texture(uN, q * .62 + vec3(.5, .21, .77)).r - .5;
        float width = mix(.135, .060, uG);
        float thread = exp(-(a * a + b * b * .30) / (width * width)), clump = smoothstep(.38, .70, texture(uN, q * 1.25 + .2).r), knot = exp(-(a * a + b * b) / (width * width * .50));
        float cloud = smoothstep(.44, .76, texture(uN, q * .48 + .63).r);
        float k = i == 0 ? .50 : i == 1 ? 1. : i == 2 ? .80 : .60;
        vec3 tint = mix(vec3(.022, .045, .17), vec3(.085, .060, .23), smoothstep(.35, .65, texture(uN, q * .4).b));
        col += (tint * (thread * (.10 + 1.25 * clump * clump) * (.45 + .75 * uG) + cloud * .07 * (1. - .7 * uG)) + vec3(.22, .30, .70) * knot * clump * clump * uG * .60) * k;
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 5. the first stars: gas with stars inside it; each star clears a bubble whose edge glows; one of them bursts */
  const STARS = `uniform vec4 uSt[5]; uniform float uSB[5]; uniform float uK;
    float gas(vec3 p, out float rim, out vec3 lit){
      vec3 w = vec3(texture(uN, p * .16 + uS * .002).r, texture(uN, p * .16 + .37).r, texture(uN, p * .16 + .71).r) - .5; vec3 q = p + w * 1.7;
      float a = texture(uN, q * .21).r - .5, b = texture(uN, q * .21 + vec3(.5, .2, .8)).r - .5;
      float n = fbm(q * .46), f = ridge(q * .55 + n * .4);
      float d = exp(-(a * a + b * b * .5) * 55.) * (.15 + 2.4 * f * f * f) + smoothstep(.56, .80, n) * (.3 + 1.2 * f * f);
      d *= smoothstep(4.4, 2.6, length(p * vec3(.8, 1., .9))) * exp(-p.z * p.z * .20);
      rim = 0.; lit = vec3(0.); float whole = d, shell = 0.;
      for (int i = 0; i < 5; i++) {
        if (uSB[i] <= 0.) continue; vec3 e = p - uSt[i].xyz; float r = length(e), R = uSt[i].w;
        if (R > .01) { float rr = r + (texture(uN, p * .55 + float(i) * .2).r - .5) * .55 + (texture(uN, p * 1.9 + float(i) * .4).b - .5) * .16; d *= .02 + .98 * smoothstep(R * .84, R * 1.02, rr); shell += exp(-pow((rr - R * 1.02) / .065, 2.)); }
        float g = uSB[i] / (.14 + r * r * 2.2); lit += mix(vec3(.28, .55, 1.6), vec3(.62, .30, 1.1), smoothstep(.3, 1.7, r)) * g;
      }
      rim = shell * (whole + .06);
      return d;
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(0.); float tr = 1.; vec3 seen[5]; float tS[5];
      for (int i = 0; i < 5; i++) { tS[i] = dot(uSt[i].xyz - ro, rd); seen[i] = vec3(1.); }
      float b = dot(ro, rd), h = b * b - dot(ro, ro) + 21.;
      if (h > 0.) {
        h = sqrt(h); float t0 = max(.25, -b - h), t1 = -b + h, dt = (t1 - t0) / float(uSteps), t = t0 + dt * (.2 + .6 * dith(gl_FragCoord.xy));
        for (int i = 0; i < uSteps; i++) {
          vec3 p = ro + rd * t; float rim; vec3 lit; float d = gas(p, rim, lit);
          float near = smoothstep(.25, 1.8, t); d *= near;
          float a = 1. - exp(-d * dt * 1.7);
          vec3 e = lit * (.015 + .34 * d * d) + vec3(.006, .004, .022) * (.4 + d);
          col += tr * a * e * 1.25;
          col += tr * rim * near * dt * vec3(1.05, .26, .46) * 1.9 * min(dot(lit, vec3(.4)) + .2, 1.);
          for (int j = 0; j < 5; j++) if (t < tS[j]) seen[j] = vec3(tr);
          tr *= 1. - a * .9; if (tr < .02) break; t += dt;
        }
      }
      col += (vec3(.003, .002, .012) + sky(rd, 75., .975) * .10) * tr;
      for (int i = 0; i < 5; i++) {
        if (uSB[i] <= 0. || tS[i] <= 0.) continue; vec3 q = rd - normalize(uSt[i].xyz - ro); float dist = length(uSt[i].xyz - ro), a = length(q) * dist;
        float boil = texture(uN, normalize(q + 1e-5) * .7 + vec3(uS * .03, float(i) * .3, 0.)).r, fine = texture(uN, q * dist * 3.5 + vec3(0., 0., uS * .12 + float(i))).b;
        float R = .085, core = smoothstep(R, R * .72, a), limb = sqrt(max(1. - a * a / (R * R), 0.));
        vec3 c = vec3(1.4, 1.75, 2.8) * core * (.55 + .7 * limb) * (.75 + .6 * fine);
        c += vec3(.45, .72, 1.9) * (exp(-max(a - R, 0.) * 13.) * .85 + exp(-a * 3.4) * .22) * (.45 + 1.15 * boil) * (1. - core);
        col += c * min(uSB[i], 1.3) * (.3 + .7 * seen[i].x);
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 6'. the web from the particle-mesh run (bake-universe-volumes.py): the column of matter along each look is added up
     and coloured by its amount and by how fast things move in it (the run's stand-in for shock heating), as pictures of
     simulations are made. Two ages are blended in log density. uFil*: a finer cube round the filament we fly along. */
  const WEBV = `uniform sampler3D uA, uB, uFa, uFb; uniform float uMix, uFmix, uFilOn, uGain, uCon, uLo, uHi, uExt, uDim, uTube; uniform vec4 uFil; uniform vec3 uCool; uniform vec3 uWay[8];
    /* how near a place is to the thread we fly along */
    float nearWay(vec3 p){ float d = 9.; for (int i = 0; i < 7; i++) { vec3 a = uWay[i], b = uWay[i + 1] - a, q = p - a; q -= b * clamp(dot(q, b) / max(dot(b, b), 1e-6), 0., 1.); d = min(d, dot(q, q)); } return exp(-d / .00075); }
    vec2 matter(vec3 p){
      vec2 v = texture(uA, vec3(p.xy, (p.z - .375) * 4.)).rg; v = mix(v, texture(uB, vec3(p.xy, (p.z - .375) * 4.)).rg, uMix);
      if (uFilOn > 0.) {
        vec3 q = p - uFil.xyz; q.xy = fract(q.xy); vec3 f = q / uFil.w;
        vec3 e = min(f, 1. - f); float k = smoothstep(0., .14, min(e.x, min(e.y, e.z))) * uFilOn;
        if (k > 0.) { if (uTube > 0.) { vec3 g = f + (vec3(texture(uN, f * 5.).r, texture(uN, f * 5. + .37).r, texture(uN, f * 5. + .71).r) - .5) * .022; v = mix(v, mix(texture(uFa, g).rg, texture(uFb, g).rg, uFmix), k); }
          else v = mix(v, mix(texture(uFa, f).rg, texture(uFb, f).rg, uFmix), k); }
      }
      return v;
    }
    void main(){
      vec3 rd = ray(), ro = uCam;
      /* only the slab of the box */
      float a = (.375 - ro.z) / rd.z, b = (.625 - ro.z) / rd.z; float t0 = max(min(a, b), .004), t1 = min(max(a, b), t0 + 1.4);
      float S = 0., H = 0., N = 0.;
      if (t1 > t0) {
        float n = float(uSteps) * 1.9, j = fract(dith(gl_FragCoord.xy) + uJ);
        float dx = 1. / n, x = j * dx, L = t1 - t0;
        for (int i = 0; i < 100; i++) {
          if (x >= 1.) break;
          /* finer steps near the eye */
          float t = t0 + L * mix(x, x * x, .35), dt = L * (.65 + .7 * x) * dx;
          vec2 v = matter(ro + rd * t);
          float ld = (v.r * 4. - 1.3) * uCon;
          float f = dt * exp(-max(t - t0 - .01, 0.) * uExt) * smoothstep(.004, .05, t), w = exp2(ld * 3.32 * 1.45) * f; N += f;
          /* along the flight the thread stands out; what lies off it is left faint and deep */
          if (uTube > 0. && v.r > .30) {
            vec3 pw = ro + rd * t; vec3 run = normalize(uWay[7] - uWay[0]);
            /* fine threads drawn along the way of the filament, below what the run resolves */
            vec3 st = (pw - run * dot(pw, run) * .72) * 17.; st += (vec3(texture(uN, pw * 6.).r, texture(uN, pw * 6. + .5).r, 0.) - .5) * 1.3;
            float th = pow(1. - abs(texture(uN, st).r * 2. - 1.), 4.), th2 = pow(1. - abs(texture(uN, st * 2.3 + .3).r * 2. - 1.), 5.);
            w *= mix(1., (.07 + .93 * nearWay(pw)) * (.30 + 2.3 * th + 1.3 * th2), uTube); }
          S += w; H += w * v.g;
          x += dx;
        }
      }
      /* the dark ages: nearly even matter, so the mean along a short look, its contrast drawn up */
      float lg = log((uDim > .5 ? S / max(N, 1e-6) : S * 6.) + 1e-6) * .4343;
      float x = clamp((lg - uLo) / (uHi - uLo), 0., 1.3), heat = smoothstep(.20, .62, H / max(S, 1e-6));
      /* cold matter: black, deep blue, violet; hot: violet, rose, orange, straw white */
      vec3 cold = mix(vec3(.0006, .0006, .0050), vec3(.012, .010, .085), smoothstep(.05, .35, x));
      cold = mix(cold, vec3(.10, .045, .34), smoothstep(.32, .60, x)); cold = mix(cold, vec3(.38, .20, .78), smoothstep(.58, .82, x)); cold = mix(cold, vec3(.80, .72, 1.25), smoothstep(.82, 1.05, x));
      vec3 warm = mix(vec3(.0006, .0006, .0050), vec3(.020, .007, .070), smoothstep(.05, .35, x));
      warm = mix(warm, vec3(.20, .030, .22), smoothstep(.32, .58, x)); warm = mix(warm, vec3(.85, .17, .16), smoothstep(.55, .74, x)); warm = mix(warm, vec3(1.45, .66, .13), smoothstep(.72, .90, x)); warm = mix(warm, vec3(2.3, 1.85, 1.15), smoothstep(.90, 1.15, x));
      vec3 col = mix(cold, warm, heat * (1. - uCool.z)) * uGain;
      col /= 1. + uTube * .65 * max(max(col.r, col.b) - .55, 0.);                  /* no burnt knots close up */
      col = mix(col, col * uCool, uDim);
      vec2 c = mid(); col *= 1. - .22 * smoothstep(.3, 1., length(c));
      o = vec4(col, 1.);
    }`;

  /* 5'. the first stars: a 25 Mpc/h cube of the run. uDawn holds matter at z = 15 and 8, the film second at which each
     place turns ionised (a front spread from the densest places, slower through dense gas) and the velocity spread. The
     burst of one star is a 3D hydrodynamic run (bake-universe-nova.py), scaled up as it flies out. */
  const DAWN = CUBIC + `uniform sampler3D uDawn, uNa, uNb; uniform float uGrow, uK, uNovaK, uNmix, uNsize, uNight, uSeed; uniform vec4 uNova; uniform vec4 uSrc[14]; uniform float uSrcB[14];
    const float HALF_ = 2.7;
    vec4 burst(vec3 q){
      /* q: from the middle of the burst, in units of its outer edge */
      vec3 a = texture(uNa, q * .235 + .5).rgb, b = texture(uNb, q * .40 + .5).rgb;
      return vec4(mix(a, b, uNmix), 1.);
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(0.); float tr = 1.;
      vec3 ta = (-vec3(HALF_) - ro) / rd, tb = (vec3(HALF_) - ro) / rd, lo = min(ta, tb), hi = max(ta, tb);
      float t0 = max(max(max(lo.x, lo.y), lo.z), .05), t1 = min(min(hi.x, hi.y), hi.z);
      float tn = dot(uNova.xyz - ro, rd), trN = 1.; 
      if (t1 > t0) {
        float n = float(uSteps) * 1.55, dt = (t1 - t0) / n, t = t0 + dt * fract(dith(gl_FragCoord.xy) + uJ);
        for (int i = 0; i < 90; i++) {
          if (t > t1) break;
          vec3 p = ro + rd * t; vec3 uv = p / (HALF_ * 2.) + .5;
          vec4 v = uNight > 0. && abs(t - length(ro)) < 1.2 ? cubic(uDawn, uv) : texture(uDawn, uv);
          float win = smoothstep(1.02, .55, length(p * vec3(1., .92, 1.1)) / HALF_) * smoothstep(.3, 1.8, t);
          if (win > 0.) {
            float ld = mix(v.r, v.g, uGrow) * 4. - 1.3, rho = exp2(ld * 3.32);
            float arr = v.b * 20. + 53. + (v.a - .5) * .25;
            /* the edge is torn a little finer than the run's cells */
            arr += (texture(uN, p * 1.3 + .4).r - .5) * .55;
            float ion = smoothstep(arr - .04, arr + .12, uT), front = exp(-pow((uT - arr) / .085, 2.)) * step(v.b, .97) * smoothstep(52.9, 53.6, uT);
            float gas = min(pow(rho, 2.3), 90.) * .085 * win;
            if (uNight > 0.) {
              /* the dark ages: cold neutral gas; its faint radio glow (drawn as cold light) gathers where it is denser, and
                 the densest knots end a dull warm red */
              float l = ld * uSeed, thick = min(exp2(l * 3.32 * 2.1), 50.);
              /* a slice through the cube, so that the threads are not lost in all the matter before and behind them */
              float sl = exp(-pow((t - length(ro)) / .62, 2.)), gather = smoothstep(.02, .85, l);
              vec3 e = vec3(.0016, .0050, .0120) * min(thick, 3.) + mix(vec3(.030, .085, .175), vec3(.16, .42, .70), smoothstep(.35, 1.1, l)) * gather * gather * min(thick, 40.) * .55;
              e = mix(e, vec3(1.0, .30, .05) * dot(e, vec3(.5, 1., .8)) * 1.3, smoothstep(.30, .75, l) * smoothstep(46.5, 52., uT));
              e += vec3(1.0, .24, .03) * smoothstep(.34, .80, l) * min(thick, 30.) * .10 * smoothstep(47., 53., uT);
              col += tr * e * win * sl * dt * 1.5;
              tr *= 1. - (1. - exp(-thick * win * sl * dt * .10)) * .8;
              if (t < tn) trN = tr; if (tr < .02) break; t += dt; continue;
            }
            /* cold gas: faint, deep blue, the dense threads violet */
            /* wisps finer than the run's cells, drawn by eye */
            float wisp = .35 + 1.5 * pow(1. - abs(texture(uN, p * .55 + v.a * .3).r * 2. - 1.), 3.);
            vec3 cold = mix(vec3(.014, .018, .085), vec3(.26, .11, .40), smoothstep(.0, .9, ld)) * gas * wisp * (1. - .93 * ion);
            /* ionised: the threads glow where the light reaches them; the thin gas turns clear */
            vec3 lit = mix(vec3(.030, .20, .34), vec3(.55, .30, .48), smoothstep(.2, 1.1, ld)) * min(rho * rho * rho, 160.) * win * ion * .014;
            vec3 rim = mix(vec3(.95, .16, .42), vec3(1.5, .62, .30), smoothstep(0., 1., ld)) * front * min(pow(rho, 1.3), 10.) * win * 1.15;
            float a = 1. - exp(-(gas * (1. - .95 * ion) * 1.3 + gas * ion * .05) * dt);
            col += tr * (cold + lit + rim) * dt * 1.35;
            tr *= 1. - a * .8;
          }
          if (t < tn) trN = tr;
          if (tr < .02) break;
          t += dt;
        }
      }
      col += (vec3(.0004, .0004, .0028)) * tr;
      /* the burst outshines its surroundings */
      col *= 1. - .78 * clamp(uNovaK, 0., 1.);
      /* the burst */
      if (uNovaK > 0.) {
        float R = uNova.w; vec3 oc = ro - uNova.xyz; float b = dot(oc, rd), h = b * b - dot(oc, oc) + R * R * 1.10;
        if (h > 0.) {
          h = sqrt(h); float s0 = max(-b - h, .05), s1 = -b + h; float ns = float(uSteps) * 1.3, dt = (s1 - s0) / ns, t = s0 + dt * fract(dith(gl_FragCoord.xy) + uJ);
          vec3 E = vec3(0.); float k = 1.;
          for (int i = 0; i < 80; i++) {
            if (t > s1) break;
            vec3 q = (oc + rd * t) / R; float r = length(q);
            vec4 g = burst(q);
            float d = g.r * 2.8 - 1.3, rho = exp2(d * 3.32), T_ = g.g, ej = g.b;
            float inside = smoothstep(1.05, .93, r);
            /* where thrown-out star stuff meets swept gas: the crumpled face with its mushroom caps */
            float face = exp(-pow((ej - .45) / .17, 2.)) * inside;
            /* thin threads along that face, finer than the run resolves */
            float th = 1. - abs(texture(uN, q * 1.9 + .2).r * 2. - 1.), th2 = 1. - abs(texture(uN, q * 4.3 + th * .4).r * 2. - 1.);
            float thread = pow(th, 6.) * 1.6 + pow(th2, 8.) * 1.4 + .10;
            /* the thrown-out matter: hot and straw white within, orange then deep red in its fingers, teal where oxygen glows */
            vec3 cej = mix(vec3(1.6, .34, .02), vec3(.03, .70, .80), smoothstep(.52, .66, texture(uN, q * .8 + .6).r));
            vec3 e = cej * face * thread * thread * min(rho, 5.) * .85;
            float dens = max(rho - 1.25, 0.) * inside;
            /* the swept shell: dark within, a thin blue white skin at the forward shock */
            e += vec3(.30, .015, .05) * dens * (1. - ej) * thread * .12;
            e += vec3(.30, .62, 1.8) * smoothstep(.62, .92, T_) * smoothstep(1.4, 2.6, rho) * (1. - ej) * inside * .22;
            float deep_ = exp(-r * r * 9.);
            e += mix(vec3(1.4, .42, .06), vec3(2.2, 1.7, 1.0), deep_) * ej * thread * (.07 + 1.3 * deep_) * min(rho + .3, 2.);
            e += vec3(1.5, 1.15, .75) * exp(-r * r * 45.) * .9 * uNovaK * max(.25, 1.5 - uNsize);
            E += k * e * dt / R * .85; k *= exp(-(dens * .5 + face * .9) * dt / R * .5);
            t += dt;
          }
          col = col * mix(1., k, min(uNovaK, 1.)) + E * uNovaK * trN;
        }
      }
      /* the first stars themselves: small, very hot points with a short glow */
      for (int i = 0; i < 14; i++) {
        if (uSrcB[i] <= 0.) continue;
        vec3 q = uSrc[i].xyz - ro; float d = dot(q, rd); if (d <= 0.) continue;
        float a = length(q - rd * d) / d;
        col += (vec3(1.5, 2.2, 4.2) * exp(-a * a / .0000055) * 2.6 + vec3(.14, .34, 1.45) * (exp(-a * 150.) * .50 + exp(-a * 40.) * .03)) * uSrcB[i] * (.35 + .65 * smoothstep(1.5, 4., d));
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 7. a cluster bends a deep field: the far galaxies (uDeep) are looked up where each ray really comes from, after the
     pull of the heaviest halo of the run (a cored, slightly squashed mass with an NFW skirt) and of its larger members.
     The members and the giant in the middle are old, golden galaxies with wide haloes. */
  const CLUSTER = `uniform sampler2D uDeep; uniform mat3 uCamM; uniform vec4 uMem[24]; uniform float uK, uArc, uE, uDist, uAng; uniform vec2 uCen, uDrift;
    /* deflection by an NFW halo, in units of its value at the scale radius */
    float nfw(float x){ x = max(x, 1e-3); float F = x < 1. ? log((1. + sqrt(1. - x * x)) / x) / sqrt(1. - x * x) : x > 1. ? acos(1. / x) / sqrt(x * x - 1.) : 1.; return (log(x * .5) + F) / x / .3069; }
    void main(){
      vec3 rd = ray(); vec3 cd = rd * uCamM; vec2 th = cd.xy / max(-cd.z, .05);      /* the look in the camera's own plane */
      vec2 q = th - uCen; float cs = cos(uAng), sn = sin(uAng); vec2 e = mat2(cs, -sn, sn, cs) * q;
      /* squashed: the pull is that of an ellipse */
      vec2 el = e * vec2(.84, 1.19); float r = length(el) + 1e-5, core = uE * .10;
      float a = uE * (.62 * r / sqrt(r * r + core * core) + .38 * nfw(r / (uE * 3.2)) * .9);
      vec2 al = mat2(cs, sn, -sn, cs) * (el / r * vec2(.84, 1.19)) * a;
      for (int i = 0; i < 24; i++) { if (uMem[i].w <= 0.) continue; vec2 d = th - uMem[i].xy; float l = length(d) + 1e-5; al += d / l * uMem[i].w * smoothstep(0., uMem[i].w * .8, l) * min(1., uMem[i].w * 14. / l); }
      vec2 beta = q - al * uArc + uDrift;
      vec2 uv = beta / 2. + .5;
      vec3 bg = texture(uDeep, uv).rgb; bg = bg * bg * 1.61;
      vec3 col = vec3(.0009, .0011, .0042) + bg;
      /* light of the members: de Vaucouleurs fall-off */
      for (int i = 0; i < 24; i++) {
        float re = uMem[i].z; if (re <= 0.) continue;
        vec2 d = th - uMem[i].xy; float an = float(i) * 2.4; d = mat2(cos(an), -sin(an), sin(an), cos(an)) * d; d.y *= 1.15 + .5 * h11(float(i) * 3.3);
        float x = length(d) / re;
        float I = exp(-3.9 * (pow(x + .02, .40) - 1.)) * exp(-x * x / 40.);
        vec3 tint = mix(vec3(1.10, .72, .40), vec3(1.05, .84, .60), h11(float(i) * 7.1));
        col += tint * I * (i == 0 ? .085 : .10 + .05 * h11(float(i)));
      }
      /* stars torn from galaxies fill the middle */
      float rr = length(e * vec2(.8, 1.25)) / uE;
      col += vec3(.20, .12, .075) * (exp(-rr * 2.4) * .32 + exp(-rr * .8) * .030);
      o = vec4(col * uK, 1.);
    }`;

  /* 8-9. our galaxy from the baked face-on maps (bake-universe-pictures.py: arms, bar and the Sun's place from
     measurements), as sheets of old stars, young stars and dust with a boxy bar in the middle; and, when uMerge is 1, the
     smooth giant that our galaxy and Andromeda will have become */
  const GALAXY = `uniform sampler2D uMw, uDust; uniform float uK, uMerge, uRed;
    const float TURN = .779, HALF_ = 1.23;                                      /* 18 kpc; the Sun is .56 from the middle */
    const vec3 BARX = vec3(-.949, 0., .316);
    vec2 place(vec3 p){ float c = cos(TURN), s = sin(TURN); vec2 g = vec2(c * p.x + s * p.z, s * p.x - c * p.z); return g / HALF_ * .5 + .5; }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(.0012, .0016, .0050) + sky(rd, 120., .984) * .30;
      vec3 sp = rd * 13. + 7.; vec3 gid = floor(sp); float hh = h31(gid); if (hh > .86) { vec3 f = fract(sp) - .5 - (vec3(h31(gid + 1.), h31(gid + 2.), h31(gid + 3.)) - .5) * .5; vec3 ax = normalize(vec3(h31(gid + 4.), h31(gid + 5.), h31(gid + 6.)) - .5); f += ax * dot(f, ax) * 2.6;
        col += mix(vec3(.55, .62, 1.), vec3(1., .66, .40), h31(gid + 7.)) * exp(-dot(f, f) * 220.) * .10 * (1. - uMerge); }
      /* the bulge and bar: light added along the whole look through a boxy body of old stars */
      vec3 bz = vec3(-BARX.z, 0., BARX.x);
      vec3 bo = vec3(dot(ro, BARX) / .23, ro.y / .060, dot(ro, bz) / .085), bd = vec3(dot(rd, BARX) / .23, rd.y / .060, dot(rd, bz) / .085);
      float bl = length(bd); bd /= bl; float bt = -dot(bo, bd); vec3 bc = bo + bd * bt; float ahead = smoothstep(-.3, .3, bt);
      float box = sqrt(sqrt(dot(bc * bc, bc * bc)) * length(bc));
      vec3 bulge = vec3(1.25, .76, .32) * (exp(-box * 2.3) * 1.05 + exp(-box * box * 1.1) * .10) * min(9. / bl, 1.5) * ahead;
      vec3 s3 = vec3(1., 1.6, 1.), o2 = ro * s3, d2 = rd * s3; float dl = length(d2); d2 /= dl; float tc = -dot(o2, d2), b2 = dot(o2 + d2 * tc, o2 + d2 * tc);
      bulge += (vec3(1.6, 1.15, .70) * exp(-b2 / .0012) * .75 + vec3(1.0, .66, .36) * exp(-sqrt(b2) * 19.) * .24 + vec3(.50, .34, .24) * exp(-sqrt(b2) * 5.5) * .10) * smoothstep(-.25, .25, tc);
      /* the faint round halo of old stars */
      bulge += vec3(.55, .42, .34) * (exp(-sqrt(b2) * 3.2) * .035) * step(0., tc);
      bulge *= (1. - uMerge) * 1.22;
      vec3 disc_ = vec3(0.); float trans = 1., dust = 0.;
      if (abs(rd.y) > .008 && uMerge < .999) {
        float sg = rd.y > 0. ? 1. : -1., slant = clamp(.28 / abs(rd.y), .7, 1.8);
        for (int i = 6; i >= 0; i--) {                                        /* from the far sheet to the near one */
          float layer = float(i - 3) / 3.;
          float y = sg * layer * .030;
          float t = (y - ro.y) / rd.y; if (t <= 0.) continue;
          vec3 p = ro + rd * t; vec2 uv = place(p); float R = length(p.xz);
          if (R > 1.22) continue;
          float edge = smoothstep(1.22, 1.0, R);
          float k = abs(layer);
          vec3 e = texture(uMw, uv, k > .8 ? 4. : k > .5 ? 2.5 : k > .2 ? 1. : 0.).rgb; e *= e * 1.82;
          float d = texture(uDust, uv, k > .2 ? 1.5 : 0.).r;
          if (i == 3) {                                                        /* young stars and the dust among them */
            float a = clamp(d * 1.8, 0., .96);
            /* bluer arms, and in them the rose clouds where stars are born */
            float lum = dot(e, vec3(.3, .55, .15)), arm = smoothstep(.07, .24, lum) * smoothstep(.20, .42, R);
            e = max(mix(vec3(lum), e, 1.9), 0.) * mix(vec3(1.), vec3(.82, 1.02, 1.55), arm) * (1. + .7 * arm);
            { vec2 g2 = uv * 130. + (texture(uN, vec3(uv * 9., .3)).rg - .5) * 1.4, id2 = floor(g2); float h2 = h11(dot(id2, vec2(7., 311.)));
              if (h2 > .78) { vec2 f2 = fract(g2) - .5 - (vec2(h11(h2 * 13.), h11(h2 * 29.)) - .5) * .5; float q2 = dot(f2, f2); e += vec3(2.4, .22, .62) * (exp(-q2 * 38.) + .25 * exp(-q2 * 9.)) * arm * (h2 - .78) * 5.; } }
            /* single bright stars, clearer as we come close */
            vec2 g = uv * 620., id = floor(g); float h = h11(dot(id, vec2(1., 157.)));
            if (h > .90) { vec2 f = fract(g) - .5 - (vec2(h11(h * 31.), h11(h * 57.)) - .5) * .6; float near = smoothstep(2.6, .5, t);
              e += mix(vec3(1.2, .90, .62), vec3(.70, .84, 1.4), step(.955, h)) * exp(-dot(f, f) * 60.) * (h - .90) * 26. * near * min(1., length(e) * 3.); }
            e = e * edge * .72 * (1. - .86 * a) + vec3(.040, .014, .004) * a * smoothstep(1., .1, R);
            disc_ = disc_ * (1. - a) + e * slant; trans *= 1. - a * edge; dust = max(dust, a * edge);
          } else {                                                             /* old stars above and below */
            float w = k > .8 ? .09 : k > .5 ? .12 : .17;
            float a = d * .12;
            disc_ = disc_ * (1. - a) + e * w * slant * edge * (1. - .4 * d);
            trans *= 1. - a * edge;
          }
        }
      }
      col = col * trans + disc_ * (1. - uMerge) + bulge * (1. - dust * .78);
      if (uMerge > .001) {
        vec3 se = vec3(1.12, 1.45, 1.), o3 = ro * se, d3 = normalize(rd * se); float t3 = -dot(o3, d3); vec3 p = o3 + d3 * max(t3, 0.); float r = length(p);
        float n = fbm(p * 1.6), shell = 0.; for (int i = 0; i < 4; i++) { float rs = .34 + .19 * float(i); float x = r - rs - (n - .5) * .16; shell += (x > 0. ? exp(-x * x * 6000.) : exp(x * 26.) * .45) * smoothstep(.55, .95, abs(dot(normalize(p + 1e-4), normalize(vec3(1., .5 * float(i) - .7, .9 - .6 * float(i)))))) * smoothstep(.35, .65, fbm(p * 2.7 + float(i))) * (1. - .17 * float(i)); }
        vec3 ell = vec3(1.45, .90, .50) * (exp(-r * r / .006) * 1.0 + exp(-r * 6.2) * .85 + exp(-r * 2.9) * .10) + vec3(1.0, .68, .40) * shell * .085;
        float lane = smoothstep(.50, .70, fbm(vec3(p.x * 2.4, p.y * 9., p.z * 2.4))) * exp(-r * r * 6.) * exp(-pow(p.y / .05, 2.));
        vec3 sq = p * 60.; vec3 id = floor(sq); float h = h31(id); float spk = h > .93 ? smoothstep(.3, .0, length(fract(sq) - .5)) * (h - .93) * 14. : 0.;
        col += (ell * (1. - lane * .75) + vec3(1.2, .85, .6) * spk * exp(-r * 4.)) * uMerge * step(0., t3);
      }
      col = mix(col, col * vec3(1.05, .62, .46), uRed);
      o = vec4(col * uK, 1.);
    }`;

  /* 10. a red dwarf close up: granules too small to tell apart, large spots with fibrous rims, faculae, two flare ribbons;
     all drawn by rule. Loops and flares; a dark world beside us; other dwarfs far off. */
  const DWARF = `uniform sampler3D uC; uniform float uDim, uFlare, uOut, uK; uniform vec4 uRock; uniform vec3 uAct[3];
    /* x: how far inside a spot (penumbra), y: the black middle, z: the fibres of the rim, w: bright ground around */
    vec4 spot(vec3 n, vec3 c, float R){
      vec3 e1 = normalize(cross(c, vec3(0., 1., .13))), e2 = cross(c, e1); vec3 d = n - c;
      float torn = texture(uN, n * 4.5 + c).r - .5, r = length(d) / R * (1. + torn * 1.1);
      float an = atan(dot(d, e2), dot(d, e1));
      float fib = texture(uN, vec3(cos(an) * 1.9, sin(an) * 1.9, r * .10) + c).g;
      return vec4(smoothstep(1.06, .90, r), smoothstep(.56, .40, r), fib, exp(-pow((r - 1.55) / .55, 2.)));
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(.0022, .0014, .0034) + sky(rd, 150., .988) * .14 * (1. - .7 * uOut);
      /* other red dwarfs, far away, going out one after another */
      for (int i = 0; i < 14; i++) {
        float fi = float(i); vec2 at = vec2(h11(fi * 3.7) - .5, h11(fi * 8.3) - .5) * vec2(uAsp * 1.05, .72) + vec2(0., .04); if (length(at) < .24) at *= .26 / max(length(at), .01);
        float on = 1. - smoothstep(.0, .06, uOut - h11(fi * 1.9) * .92); vec2 q = mid() - at; float r = length(q);
        float m = .18 + 1.3 * pow(h11(fi * 5.1), 3.); col += vec3(1.5, .36, .12) * (exp(-r * r * 200000. / (.4 + m)) * 1.5 + exp(-r * 130.) * .10) * on * m;
      }
      float b = dot(ro, rd), c = dot(ro, ro) - 1., h = b * b - c, miss = sqrt(max(dot(ro, ro) - b * b, 0.));
      vec3 F = uAct[0];
      /* one ray past the edge as well, so that the slopes of the picture stay defined there */
      float t = -b - sqrt(max(h, 0.)); vec3 n = normalize(ro + rd * t);
      float sp = uS * .002; vec3 nr = vec3(n.x * cos(sp) - n.z * sin(sp), n.y, n.x * sin(sp) + n.z * cos(sp));
      float px = fwidth(miss);
      float disc = smoothstep(1. + px, 1. - px, miss);
      float mu = max(dot(n, -rd), 0.);
      vec3 heat = mix(vec3(.45, .16, .075), vec3(1.), uDim);
      if (h > -0.02) {
        /* granules too small to tell apart, over broad faint mottling */
        float fine = texture(uN, nr * 17. + vec3(0., uS * .012, 0.)).g - .5, finer = texture(uN, nr * 39. - vec3(uS * .016, 0., 0.)).g - .5, broad = texture(uN, nr * 1.6 + .3).r - .5;
        float g = .70 + fine * .34 + finer * .24 + broad * .30;
        /* brightness to colour, as a body near 3000 K */
        vec3 base = mix(mix(vec3(.11, .010, .002), vec3(.60, .085, .010), smoothstep(.10, .50, g)), mix(vec3(1.05, .24, .030), vec3(1.55, .62, .13), smoothstep(.72, 1.05, g)), smoothstep(.48, .76, g));
        vec4 sum = spot(n, uAct[0], .21), q1 = spot(n, uAct[1], .17), q2 = spot(n, uAct[2], .13), q3 = spot(n, normalize(vec3(.20, -.42, .88)), .095), q4 = spot(n, normalize(uAct[0] + vec3(-.24, -.10, .02)), .075);
        float pen = max(max(max(sum.x, q1.x), max(q2.x, q3.x)), q4.x), umb = max(max(max(sum.y, q1.y), max(q2.y, q3.y)), q4.y);
        float fib = sum.x > .0 ? sum.z : q1.x > .0 ? q1.z : q2.x > .0 ? q2.z : q3.x > .0 ? q3.z : q4.z;
        /* bright faculae round the spots, seen best near the edge */
        float fac = min(1., sum.w + q1.w + q2.w + q3.w + q4.w) * smoothstep(.50, .72, texture(uN, nr * 7. + .2).r) * (1. - pen);
        base += vec3(.75, .28, .040) * fac * (.20 + 1.1 * (1. - mu));
        base = mix(base, vec3(.36, .050, .006) * (.45 + 1.5 * smoothstep(.30, .72, fib)) * (1. + fine), pen);
        base = mix(base, vec3(.030, .0035, .0008) * (1. + 3. * fine * fine), umb);
        float limb = .09 + .91 * pow(mu, 1.15);
        vec3 face = base * mix(vec3(.80, .46, .36), vec3(1.), mu) * limb * heat * (.22 + .98 * uDim) * 1.08;
        /* the flare: two bright ribbons at the feet of the loops */
        vec3 e1 = normalize(cross(F, vec3(0., 1., .13))), e2 = cross(F, e1); vec3 df = n - F; float u_ = dot(df, e1), w_ = dot(df, e2) + .03 * sin(u_ * 23.);
        float rib = (exp(-pow((w_ - .052) / .011, 2.)) + exp(-pow((w_ + .052) / .011, 2.))) * exp(-u_ * u_ * 70.) * (.6 + texture(uN, nr * 14.).r);
        face += uFlare * (vec3(3.0, 1.9, .9) * rib + vec3(1.0, .42, .10) * exp(-dot(df, df) * 30.) * .55 + vec3(.30, .09, .02) * exp(-length(df) * 2.4));
        col = mix(col, face, disc * step(0., h + .02));
      }
      if (miss > 1. - px) {
        vec3 q = ro - rd * b; float an = fbm(normalize(q) * 1.7 + vec3(0., 0., miss * .6 - uS * .025)), fine = texture(uN, normalize(q) * 7.).b, x = max(miss - 1., 0.);
        col += (vec3(.72, .095, .016) * (exp(-x * 38.) * (.3 + 1.2 * fine) * .8 + exp(-x * 9.) * (.10 + .50 * an) + exp(-x * 2.6) * .12 * an * an) + vec3(1.3, .34, .05) * exp(-x * 140.) * (.4 + fine) * .7) * uDim * (1. + .7 * uFlare) * (1. - disc);
      }
      if (uFlare > .01) { float tf = max(dot(F * 1.02 - ro, rd), 0.); float d = length(ro + rd * tf - F * 1.02); col += vec3(2.2, 1.15, .45) * (exp(-d * d * 900.) * 1.6 + exp(-d * 13.) * .28 + exp(-d * 3.5) * .05) * uFlare; }
      /* a dark world nearer to us, lit only by its ember of a sun */
      if (uRock.w > 0.) {
        vec3 oc = ro - uRock.xyz; float bb = dot(oc, rd), hh = bb * bb - dot(oc, oc) + uRock.w * uRock.w;
        if (hh > 0. && -bb > 0.) {
          float tr_ = -bb - sqrt(hh); vec3 nk = normalize(ro + rd * tr_ - uRock.xyz); vec3 L = normalize(-uRock.xyz);
          vec3 m = nk * 1.4; float a0 = fbm(m), a1 = fbm(m + L * .05), c0 = texture(uC, m * .9).r, c1 = texture(uC, (m + L * .05) * .9).r;
          float relief = clamp(1. + (a0 - a1) * 9. + (c1 - c0) * 3.5, .2, 2.2); float dif = smoothstep(-.12, .5, dot(nk, L));
          vec3 rock = mix(vec3(.10, .060, .050), vec3(.30, .14, .085), a0) * (.45 + 1.1 * texture(uN, m * 3.3).b);
          col = rock * vec3(3.4, 1.15, .55) * dif * relief * (.2 + .8 * uDim + 1.2 * uFlare) + vec3(.004, .0024, .004) * (.3 + 1.6 * a0 * relief) + vec3(1.0, .20, .04) * pow(1. - max(dot(nk, -rd), 0.), 3.5) * smoothstep(-.4, .3, dot(nk, L)) * (.35 + .9 * uDim + uFlare);
        }
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 11. a lone black hole that does not spin (Schwarzschild). Each look is bent by the exact angle for its closest pass
     (uBend, computed at the start) and then meets the real sky: stars from their catalogue, the Milky Way from NASA's Deep
     Star Maps. Looks that pass closer than 2.598 Schwarzschild radii never come out. Its warmth is drawn far brighter. */
  const HOLE = `uniform float uR, uHeat, uFlash, uBoom, uK, uDisc, uPoint, uAfter;
    /* the light that reaches the eye, followed backwards: the Schwarzschild path u'' = -u + 1.5 u^2 (u = Rs / r), stepped
       in its own plane; wherever it passes through the plane of the ring of matter it picks up that matter's light, shifted
       by gravity and by the matter's own motion. Nothing else is left to be seen behind: no stars at this age. */
    vec3 matter(float r, vec3 p, vec3 e1, vec3 e2, float g){
      float win = smoothstep(2.9, 3.3, r) * smoothstep(8.6, 4.2, r); if (win <= 0.) return vec3(0.);
      float ph = atan(dot(p, e2), dot(p, e1)) - uS * 2.2 / pow(r, 1.5);
      float n = texture(uN, vec3(r * .23, cos(ph) * .13, sin(ph) * .13)).r, m = texture(uN, vec3(r * .62 + .3, cos(ph) * .22, sin(ph) * .22)).r;
      float streak = .35 + 1.5 * pow(smoothstep(.32, .70, n * .55 + m * .45), 2.);
      float I = pow(3. / r, 2.4) * streak * win * pow(g, 3.6);
      vec3 c = mix(vec3(.55, .085, .012), vec3(1.15, .50, .13), smoothstep(.55, 1.05, g * pow(3. / r, .5)));
      c = mix(c, vec3(1.25, 1.02, .80), smoothstep(1.0, 1.45, g * pow(3. / r, .4)));
      return c * I;
    }
    void main(){
      vec3 rd = ray(), ro = uCam; float tc = -dot(ro, rd); vec3 q = ro + rd * tc; float b = length(q), x = b / max(uR, 1e-4);
      vec3 col = vec3(.00012, .00012, .00022);
      if (tc > 0. && uR > .002) {
        float rs = uR / 2.598076, r0 = length(ro) / rs;
        vec3 er = normalize(ro), et = rd - er * dot(rd, er); float st = length(et); et /= max(st, 1e-5);
        /* the ring lies a little askew, seen almost edge on */
        vec3 N = normalize(uY - uX / max(length(uX), 1e-5) * .20 * length(uY) - uZ * .12 * length(uY));
        vec3 e1 = normalize(cross(N, uZ)), e2 = cross(N, e1);
        if (x < 9. && uDisc > 0.) {
          float u = 1. / r0, du = u * (-dot(rd, er)) / max(st, 1e-4) * sqrt(1. - u), phi = 0.;
          float next = atan(-dot(er, N), dot(et, N)); next = mod(next, 3.14159265); if (next < 1e-3) next += 3.14159265;
          float Ln = dot(cross(er, et), N) / max(sqrt(1. - u), 1e-3) * r0 * st, left = 1.;
          for (int i = 0; i < 150; i++) {
            float h = .045, uOld = u, pOld = phi;
            du += (-u + 1.5 * u * u) * h * .5; u += du * h; du += (-u + 1.5 * u * u) * h * .5; phi += h;
            if (phi >= next) {
              float f = (next - pOld) / h, uc = mix(uOld, u, f);
              if (uc > 0. && uc < .345) {
                float r = 1. / uc; vec3 p = (er * cos(next) + et * sin(next)) * r;
                /* redshift: gravity and the orbit's speed (the light ran the other way to the path followed here) */
                float g = sqrt(1. - 1.5 * uc) / (1. + Ln * sqrt(.5 * uc * uc * uc));
                col += matter(r, p, e1, e2, g) * uDisc * left; left *= .55;
              }
              next += 3.14159265;
            }
            if (u >= 1. || (u <= 0.) || (du < 0. && u < .08)) break;
          }
        }
        /* the thin ring of light that went round the hole before it reached us, and Hawking's warmth at the very end */
        float an = atan(dot(q, normalize(uY)), dot(q, normalize(uX)));
        float turn = .65 + .35 * cos(an - 3.0);
        vec3 ring = mix(vec3(1.0, .50, .20), vec3(1.0, .92, .85), uHeat);
        col += ring * exp(-pow((x - 1.015) / (.008 + .025 * uHeat * uHeat), 2.)) * (.10 * uDisc + 1.3 * uHeat * uHeat) * turn;
        float w = smoothstep(.985, 1.04, x);
        vec3 warm = mix(mix(vec3(.55, .075, .030), vec3(1.2, .55, .18), smoothstep(.0, .5, uHeat)), vec3(.70, .85, 1.5), smoothstep(.5, 1., uHeat));
        col += warm * w * exp(-(x - 1.) * 4.) * uHeat * uHeat * .55;
      }
      /* the last instant: a point that heats through red, white and blue, a thin smooth front of light that leaves, a faint
         glow where it was, then nothing */
      vec2 c = mid(); float r = length(c);
      if (uFlash > 0.) {
        vec3 tint = mix(vec3(1.1, .22, .05), vec3(1.1, 1.0, .9), smoothstep(.0, .5, uPoint)); tint = mix(tint, vec3(.70, .84, 1.35), smoothstep(.55, 1., uPoint));
        col += tint * uFlash * (exp(-r * r * 9000.) * 9. + exp(-r * 45.) * 1.3 + exp(-r * 9.) * .10 + exp(-r * 2.6) * .035 * uFlash);
      }
      if (uBoom > 0. && uBoom < 1.) {
        float rw = uBoom * 1.25, wd = .003 + .007 * uBoom, d = (r - rw) / wd;
        vec3 front = mix(vec3(.75, .88, 1.3), vec3(1.0, .80, .70), uBoom);
        col += front * (exp(-d * d) * 1.1 + smoothstep(rw, rw * .55, r) * smoothstep(rw * .2, rw, r) * .05) * pow(1. - uBoom, 1.6);
      }
      col += vec3(.45, .50, .85) * uAfter * (exp(-r * r * 60.) * .09 + exp(-r * r * 700.) * .12);
      o = vec4(col * uK, 1.);
    }`;

  /* 12. silence: a breath of indigo, a few lonely particles, one ray of light crossing, and at the end a warm point: now */
  const SILENCE = `uniform float uPhoton, uHome, uK;
    void main(){
      vec3 rd = ray(); vec2 c = mid(); float n = fbm(rd * 1.1 + uS * .002), n2 = fbm(rd * 3. + n);
      vec3 col = vec3(.0016, .0017, .0046) + vec3(.0045, .0030, .012) * smoothstep(.42, .75, n) * (.5 + n2);
      for (int i = 0; i < 3; i++) { float fi = float(i); vec2 g = (c + vec2(uS * .0025 * (fi + 1.), uT * .002 * fi)) * (5. + 4. * fi); vec2 id = floor(g); float h = h31(vec3(id, fi)); if (h > .86) { vec2 f = fract(g) - .5 - (vec2(h31(vec3(id, 5.)), h31(vec3(id, 6.))) - .5) * .6;
            col += mix(vec3(.30, .34, .60), vec3(.55, .30, .22), h31(vec3(id, 7.))) * exp(-dot(f, f) * (140. + 120. * fi)) * (.22 - .05 * fi) * (.7 + .3 * sin(uS * .7 + h * 40.)); } }
      /* the photon: a small bright head with a fading wake, on its way across */
      if (uPhoton > 0. && uPhoton < 1.) {
        vec2 a = vec2(-uAsp * .62, -.05), b = vec2(uAsp * .62, .17), head = mix(a, b, uPhoton), dir = normalize(b - a); vec2 q = c - head; float al = dot(q, dir), ac = dot(q, vec2(-dir.y, dir.x));
        float wave = sin(al * 420. - uS * 5.) * .0012 * smoothstep(.0, -.05, al) * smoothstep(-.3, -.05, al);
        col += vec3(1.2, .55, .32) * exp(-pow((ac - wave) / .0024, 2.)) * exp(al * 9.) * step(al, 0.) * .75 + vec3(1.6, 1.15, .85) * (exp(-dot(q, q) * 90000.) * 3. + exp(-length(q) * 70.) * .22);
      }
      if (uHome > 0.) {
        float r = length(c), br = 1. + .06 * sin(uS * 2.1);
        col += vec3(1.6, 1.08, .55) * uHome * (exp(-r * r * 9000. / (.2 + uHome)) * 3.6 + exp(-r * 30.) * .55 * br + exp(-r * 8.) * .08 + exp(-r * 2.6) * .009);
        col += vec3(1.1, .70, .38) * exp(-pow((r - .02 - fract(uS * .16) * .26) / .0022, 2.)) * (1. - fract(uS * .16)) * .25 * smoothstep(.5, 1., uHome);
      }
      o = vec4(col * uK, 1.);
    }`;

  /* the red dwarf's active places: spots and arcades stand here */
  const ACT = [[0.52, 0.36, 0.77], [-0.66, -0.20, 0.72], [-0.06, 0.70, 0.71]];


  /* what the particle-mesh and hydrodynamic runs left (assets/films/data/hd/universe-*), fetched one after another so that
     the first chapters play while the rest arrives. h fills as they come; h.done resolves at the end. */
  function loadRuns(tier, got) {
    const h = { web: [], fil: [], nova: [], dawn: null, run: null };
    const vol = async (name, wrap) => { const t = await K.volume(name); if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
    const run = async () => { const meta = await (await window.SkyPacks.fetch("./assets/films/data/hd/universe-run.json")).json(), buf = await (await window.SkyPacks.fetch("./assets/films/data/hd/universe-run.bin")).arrayBuffer(), n = meta.galaxies, A = meta.ages.length;
      meta.pos = new Uint16Array(buf, 0, n * A * 3); meta.mass = new Uint8Array(buf, n * A * 6, n); return meta; };
    const jobs = [
      async () => { h.fog = await vol("universe-fog"); h.fog.wrapS = h.fog.wrapT = h.fog.wrapR = T.RepeatWrapping; },
      async () => { h.run = await run(); },
      async () => { h.dawn = await vol("universe-dawn"); },
      async () => { h.nova = [await vol("universe-nova0"), await vol("universe-nova1")]; },
      async () => { for (let i = 1; i < 5; i++) h.web[i] = await vol("universe-web" + i, true); h.web[0] = h.web[1]; },
      async () => { if (tier > 0) { const late = await vol("universe-fil1"); h.fil = [tier > 1 ? await vol("universe-fil0") : late, late]; } },     // phones keep only the later age
    ];
    h.done = (async () => { if (!K.volume) return; for (const j of jobs) { try { await j(); if (got) got(h); if (K.touch) K.touch(); } catch (e) { console.warn(e.message); } } })();
    return h;
  }

  /* the galaxies of the run: each a point that goes where its particle went */
  function runPoints(meta) {
    const n = meta.galaxies, A = meta.ages.length, g = new T.BufferGeometry();
    for (let a = 0; a < A; a++) { const d = new Uint16Array(n * 3); for (let i = 0; i < n; i++) d.set(meta.pos.subarray((i * A + a) * 3, (i * A + a) * 3 + 3), i * 3); g.setAttribute("a" + a, new T.BufferAttribute(d, 3, true)); }
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aM", new T.BufferAttribute(meta.mass, 1, true));
    const u = { uI: U(0), uPx: U(500), uK: U(1), uBorn: U(1), uFar: U(2), uTint: U(1), uSize: U(1) };
    const m = mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: `in vec3 a0, a1, a2, a3, a4; in float aM; uniform float uI, uPx, uK, uBorn, uFar, uTint, uSize; out vec3 c; out float big; out vec2 look_;
        vec3 step_(vec3 a, vec3 b, float f){ vec3 d = b - a; d -= floor(d + .5); return a + d * f; }
        void main(){ float i = floor(uI), f = uI - i; vec3 p = i < .5 ? step_(a0, a1, f) : i < 1.5 ? step_(a1, a2, f) : i < 2.5 ? step_(a2, a3, f) : step_(a3, a4, f);
          p = fract(p);
          vec4 v = viewMatrix * vec4(p, 1.); float d = max(-v.z, 1e-4); gl_Position = projectionMatrix * v;
          float born = smoothstep(0., .12, uBorn * 1.25 - (1. - aM) - .02);
          float size = (.0016 + .0125 * aM * aM * aM) * uPx / d * uSize; vec2 hs = fract(sin(vec2(dot(a0, vec3(127.1, 311.7, 74.7)), dot(a0, vec3(269.5, 183.3, 246.1)))) * 43758.5453); look_ = vec2(hs.x * 3.14159, .28 + .62 * hs.y); big = smoothstep(4., 12., size);
          float b = 1.; if (size < 2.) { b = size * size / 4.; size = 2.; } gl_PointSize = min(size, 40.);
          float slab = smoothstep(.115, .09, abs(p.z - .5)) * step(.0, p.x);
          c = mix(vec3(.75, .80, 1.35), mix(vec3(.80, .86, 1.2), vec3(1.5, 1.05, .66), smoothstep(.25, .7, aM)), uTint) * uK * born * slab * b * (.12 + 1.6 * aM * aM) * smoothstep(uFar, uFar * .5, d) * smoothstep(.008, .04, d); }`,
      fragmentShader: `in vec3 c; in float big; in vec2 look_; out vec4 o; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r2 = dot(q, q);
        /* seen large enough, each is a small tilted disc with a bright middle */
        float sn = sin(look_.x), cs = cos(look_.x); vec2 e = mat2(cs, -sn, sn, cs) * q; e.y /= mix(1., look_.y, big); float d2 = dot(e, e);
        o = vec4(c * (exp(-d2 * mix(9., 34., big)) + mix(.12, .45, big) * exp(-d2 * mix(2.5, 6., big))) * smoothstep(1., .5, r2), 1.); }` }, ADD));
    const x = new T.Points(g, m); x.frustumCulled = false; x.u = u; return x;
  }

  /* draws one of the pictures above into its own target and lays it over the (empty) sky; the player treats it as its gas */
  class Stage {
    constructor(low) {
      this.on = true; this.low = low; this.steps = low ? 28 : 48; this.cur = null; this.rt = null; this.c = new T.Camera(); this.warm = []; this.lift = 0;
      const common = { uN: U(K.noiseBlock()), uCam: U(V3()), uX: U(V3()), uY: U(V3()), uZ: U(V3()), uT: U(0), uS: U(0), uAsp: U(1), uLift: U(0), uSteps: U(28), uJ: U(0) }, C = cellBlock();
      const blank = new T.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
      const map = (name, color) => K.map ? K.map(name, { linear: true, sizes: ["2k", "4k"], color }) : blank;
      const none3 = new T.Data3DTexture(new Uint8Array(4), 1, 1, 1); none3.needsUpdate = true;
      /* res: share of the full picture */
      const make = (body, u, res) => { const uni = Object.assign({}, common, u), m = mat({ depthTest: false, depthWrite: false, uniforms: uni, vertexShader: FULL, fragmentShader: NOISE + RAY + body }), s = new T.Scene(); s.add(full(m)); return { s, u: uni, res: low ? res : Math.min(1, res * 1.3) }; };
      this.kinds = {
        foam: make(FOAM, { uK: U(1), uPoint: U(0) }, 0.9),
        infl: make(INFL, { uZoom: U(0), uK: U(1), uWarm: U(0) }, 0.75),
        sea: make(SEA, { uFog3: U(K.noiseBlock()), uHot: U(V3(1, 1, 1)), uDeep: U(V3()), uK: U(1), uFlow: U(0) }, 0.6),
        cmb: make(CMB, { uSky: U(map("cmb-sky", [128, 128, 128])), uFog3: U(K.noiseBlock()), uFog: U(1), uRed: U(0), uK: U(1) }, 0.9),
        web: make(WEBV, { uA: U(none3), uB: U(none3), uFa: U(none3), uFb: U(none3), uMix: U(0), uFmix: U(0), uFilOn: U(0), uGain: U(1), uCon: U(1), uLo: U(-0.8), uHi: U(1.9), uExt: U(0), uDim: U(0), uFil: U(new T.Vector4(0, 0, 0, 1)), uCool: U(V3(1, 1, 0)), uTube: U(0), uWay: U(Array.from({ length: 8 }, () => V3(9, 9, 9))) }, 0.72),
        dawn: make(DAWN, { uNight: U(0), uSeed: U(1), uDawn: U(none3), uNa: U(none3), uNb: U(none3), uGrow: U(0), uK: U(1), uNovaK: U(0), uNmix: U(0), uNsize: U(0), uNova: U(new T.Vector4(0, 0, 0, 1)), uSrc: U(Array.from({ length: 14 }, () => new T.Vector4())), uSrcB: U(new Array(14).fill(0)) }, 0.55),
        dark: make(DARK, { uG: U(0), uK: U(1) }, 0.55),
        stars: make(STARS, { uSt: U([0, 1, 2, 3, 4].map(() => new T.Vector4())), uSB: U([0, 0, 0, 0, 0]), uK: U(1) }, 0.55),
        cluster: make(CLUSTER, { uDeep: U(map("universe-deep")), uCamM: U(new T.Matrix3()), uMem: U(Array.from({ length: 24 }, () => new T.Vector4())), uK: U(1), uArc: U(1), uE: U(0.17), uDist: U(4), uAng: U(0.5), uCen: U(new T.Vector2()), uDrift: U(new T.Vector2()) }, 1.0),
        galaxy: make(GALAXY, { uMw: U(map("universe-mw")), uDust: U(map("universe-mwdust")), uK: U(1), uMerge: U(0), uRed: U(0) }, 0.95),
        dwarf: make(DWARF, { uC: U(C), uDim: U(1), uFlare: U(0), uOut: U(0), uK: U(1), uRock: U(new T.Vector4()), uAct: U(ACT.map((a) => new T.Vector3(...a).normalize())) }, 0.9),
        hole: make(HOLE, { uR: U(0.3), uHeat: U(0), uFlash: U(0), uBoom: U(0), uK: U(1), uDisc: U(1), uPoint: U(0), uAfter: U(0) }, 0.85),
        silence: make(SILENCE, { uPhoton: U(0), uHome: U(0), uK: U(1) }, 0.85),
      };
      this.none = new T.DataTexture(new Uint8Array(4), 1, 1); this.none.needsUpdate = true; this.lay = { uPic: U(null) }; this.over = new T.Scene(); this.over.add(full(mat(Object.assign({ depthTest: false, uniforms: this.lay, vertexShader: FULL, fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uPic; void main(){ o = texture(uPic, v); }" }, OVER))));
    }
    show(name, o) { this.cur = name ? this.kinds[name] : null; if (this.cur && o) for (const k in o) { const u = this.cur.u[k]; if (o[k] && o[k].isVector3) u.value.copy(o[k]); else u.value = o[k]; } this.on = !!this.cur || !this.warmed; }
    draw(r, cam, rt) {
      if (!this.warmed) { this.warmed = true; r.setRenderTarget(rt); for (const k in this.kinds) r.compile(this.kinds[k].s, this.c); for (const s of this.warm) r.compile(s, cam); r.compile(this.over, this.c); }
      const k = this.cur; if (!k) { this.lay.uPic.value = this.none; return; }
      const whole = cam.__w || rt.width / (this.low ? 0.34 : 0.45), w = Math.max(2, Math.round(whole * k.res)), h = Math.max(2, Math.round(w * rt.height / rt.width));
      if (!this.rt) this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
      const u = k.u, e = cam.matrixWorld.elements, f = Math.tan(cam.fov * Math.PI / 360); u.uCam.value.setFromMatrixPosition(cam.matrixWorld); u.uX.value.set(e[0], e[1], e[2]).multiplyScalar(f * cam.aspect); u.uY.value.set(e[4], e[5], e[6]).multiplyScalar(f); u.uZ.value.set(-e[8], -e[9], -e[10]); u.uAsp.value = cam.aspect; u.uLift.value = this.lift; u.uSteps.value = Math.max(18, Math.round(this.steps)); u.uJ.value = K.jitter ? K.jitter() : 0;
      r.setRenderTarget(this.rt); r.render(k.s, this.c); this.lay.uPic.value = this.rt.texture;
    }
  }

  /* ---------------------------------------------------------------- things in space ------------------------------- */
  const quad = (count, attrs) => { const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const k in attrs) g.setAttribute(k, new T.InstancedBufferAttribute(attrs[k][0], attrs[k][1])); g.instanceCount = count; return g; };
  const mesh = (g, m, order) => { const x = new T.Mesh(g, m); x.frustumCulled = false; if (order != null) x.renderOrder = order; return x; };

  /* space itself: a lattice whose knots move apart; new knots appear between them, so it can grow for ever */
  function lattice(low) {
    const n = low ? 6 : 8, seg = [];                                       // half-spacing knots from -n to n
    for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (let z = -n; z <= n; z++) for (let a = 0; a < 3; a++) {
      const p = [x, y, z], q = [x, y, z]; q[a] += 1; if (q[a] > n) continue;
      seg.push(...p, ...q);
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(seg), 3));
    const u = { uF: U(0), uS: U(0), uK: U(1), uWarm: U(0), uN: U(K.noiseBlock()) };
    const vs = `uniform float uF, uS, uK, uWarm; uniform sampler3D uN; out vec3 c;
      void main(){ float f = fract(uF); vec3 i = position; vec3 odd = mod(abs(i), 2.); float fine = max(odd.x, max(odd.y, odd.z));
        vec3 p = i * .30 * exp2(f);
        vec3 w = vec3(textureLod(uN, i * .061 + .1, 0.).r, textureLod(uN, i * .061 + .45, 0.).r, textureLod(uN, i * .061 + .8, 0.).r) - .5;
        p += w * .55 + .03 * sin(uS * 1.3 + i.yzx * 1.7);
        vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; float d = -v.z;
        float a = mix(1., f, fine) * smoothstep(.15, .9, d) * smoothstep(4.2, 1.6, d) * smoothstep(float(${n}) * .30, float(${n}) * .12, length(p) * .5);
        c = mix(vec3(.16, .17, .75), vec3(.95, .55, .34), uWarm) * a * uK;
        gl_PointSize = 2.6 / max(d, .5); }`;
    const lines = new T.LineSegments(g, mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: vs, fragmentShader: "in vec3 c; out vec4 o; void main(){ o = vec4(c * .16, 1.); }" }, ADD)));
    const dots = new T.Points(g, mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: vs, fragmentShader: "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * smoothstep(1., .2, d) * .30, 1.); }" }, ADD)));
    const grp = new T.Group(); lines.frustumCulled = dots.frustumCulled = false; grp.add(lines, dots); grp.u = u; return grp;
  }

  /* protons and neutrons: soft glowing bodies seen through the plasma. Before about two minutes only single ones (and pairs
     that light breaks again); after that they come together four by four into helium, with a warm flash and a ripple. */
  function nuclei(low) {
    const C = low ? 30 : 52, free = low ? 130 : 220, lens = 0, N = C * 4 + free + lens, r = rng(41), home = new Float32Array(N * 3), off = new Float32Array(N * 3), tet = new Float32Array(N * 3), inf = new Float32Array(N * 4), fh = new Float32Array(C * 4);
    const TET = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]];
    for (let c = 0; c < C; c++) {
      /* the first few are close to the camera and in the middle of the picture, so that the joining is plain to see */
      const hero = c < 5, p = hero ? [[0.02, 0.14, 1.60], [0.30, 0.42, 1.05], [0.10, -0.10, 1.95], [-0.40, 0.55, 0.5], [0.42, 0.02, 1.3]][c] : [(r() - 0.5) * 5.6, (r() - 0.45) * 4.6, -3.4 + r() * 4.8];
      const tj = hero ? [25.8, 26.7, 27.5, 28.3, 29.0][c] : 25.6 + Math.pow(r(), 0.9) * 4.6; fh.set([p[0], p[1], p[2], tj], c * 4);
      for (let i = 0; i < 4; i++) { const k = c * 4 + i, a = r() * 6.283, z = r() * 2 - 1, q = Math.sqrt(1 - z * z), d = 0.30 + r() * 0.50; home.set(p, k * 3); off.set([q * Math.cos(a) * d, z * d, q * Math.sin(a) * d], k * 3); tet.set(TET[i], k * 3); inf.set([tj, i < 2 ? 0 : 1, r(), c + r() * 0.001], k * 4); }
    }
    for (let k = C * 4; k < N - lens; k++) {
      const i = k - C * 4, pair = i < 40, far = i > free * 0.45;
      if (pair && i % 2) { home.set(home.subarray((k - 1) * 3, k * 3), k * 3); off.set([-off[(k - 1) * 3], -off[(k - 1) * 3 + 1], -off[(k - 1) * 3 + 2]], k * 3); inf.set([1e6, 1, inf[(k - 1) * 4 + 2], -3], k * 4); continue; }
      home.set([(r() - 0.5) * (far ? 13 : 6), (r() - 0.45) * (far ? 10 : 5), far ? -8 + r() * 5 : pair ? -0.2 + r() * 2 : -3 + r() * 5], k * 3); off.set([r() - 0.5, r() - 0.5, r() - 0.5], k * 3); inf.set([1e6, pair ? 0 : r() < 0.875 ? 0 : 1, r(), pair ? -3 : -1], k * 4);
    }
    const u = { uT: U(0), uS: U(0), uK: U(1), uAmb: U(V3(0.6, 0.6, 0.8)), uFocus: U(1.6), uN: U(K.noiseBlock()) };
    const GLSL = `uniform float uT, uS;
      vec3 jit(float k, float f){ return vec3(sin(uS * f + k * 61.), sin(uS * f * 1.13 + k * 37.), sin(uS * f * .91 + k * 17.)); }
      mat3 turn(float a, float b){ float s = sin(a), c = cos(a), s2 = sin(b), c2 = cos(b); return mat3(c, 0., -s, 0., 1., 0., s, 0., c) * mat3(1., 0., 0., 0., c2, s2, 0., -s2, c2); }`;
    const body = mat({ transparent: true, depthWrite: false, depthTest: false, uniforms: u, vertexShader: GLSL + `in vec3 aH, aO, aE; in vec4 aI; uniform float uFocus; out vec2 v; out vec3 col; out float al, soft, haze, trk; out float seed;
        void main(){ float tj = aI.x, type = aI.y, k = aI.z, mode = aI.w; float j = smoothstep(tj - 1.2, tj, uT), R = .030, gain = 1.; vec4 mv; vec3 dir = vec3(0.); float len = 0.; trk = 0.;
          if (mode < -1.5 && mode > -2.5) {             /* by the lens */
            vec3 p = aH + .05 * jit(k * 9., .21); mv = vec4(p.x * p.z * .52, p.y * p.z * .52, -p.z, 1.); R = .085;
          } else {
            vec3 drift = jit(floor(max(mode, 0.)) * .123 + (mode < 0. ? k * 7. : 0.), .23) * (mode < 0. ? .22 : .10);
            vec3 loose = aO * (mode < 0. ? .5 : 1.) + jit(k, 1.7 + k) * (.10 * (1. - j));
            if (mode < -2.5) {                          /* a pair of light deuterium: it holds for a while, then a ray of light breaks it */
              float ph = fract(uS * (.11 + .09 * k) + k * 7.), held = smoothstep(.18, .32, ph) * (1. - smoothstep(.68, .70, ph));
              loose = aO * mix(.34, .0, held) + (type < .5 ? -1. : 1.) * vec3(.022, .014, 0.) * held; gain = 1. + 1.6 * exp(-pow((ph - .70) / .025, 2.)); drift = jit(k * 7., .23) * .22; R = .050;
            }
            vec3 bound = turn(uS * .6 + floor(mode), uS * .47 + floor(mode) * 2.) * aE * .020;
            /* the four wind round each other as they fall together */
            vec3 wound = turn(j * j * 7., j * 3.) * loose;
            vec3 p = aH + drift + (mode < -.5 ? loose : mix(wound, bound, j * j));
            if (mode >= 0. && j > .02 && j < .98) { vec3 ahead = mix(turn((j + .03) * (j + .03) * 7., (j + .03) * 3.) * loose, bound, (j + .03) * (j + .03)) - mix(wound, bound, j * j); dir = ahead; len = .10 * sin(3.14159 * j); }
            if (mode < -.5 && mode > -1.5) {             /* loose ones: thrown, struck, thrown again */
              float ph = uS * (1.7 + 2.3 * k) + k * 31., leg = floor(ph), f = fract(ph);
              vec3 d0 = normalize(sin(vec3(leg * 12.9 + k * 78., leg * 41.3 + k * 11., leg * 7.7 + k * 53.)) + 1e-3);
              p = aH + aO * .35 + d0 * (f - .5) * .34; dir = d0; len = .11 * min(1., f * 4.); R = .010; trk = 1.; gain = 1.6 * (1. - f * f) + .2;
            }
            mv = viewMatrix * vec4(p, 1.);
            if (mode >= 0.) gain += 1.5 * exp(-pow((uT - tj - .1) / .35, 2.));
            }
          float d = -mv.z, blur = clamp((abs(d - uFocus) / max(d, .3) - .12) * .30, 0., .5);
          soft = .05 + .95 * blur; haze = smoothstep(uFocus, uFocus + 7., d); seed = k;
          al = smoothstep(.18, .5, d) * (1. - .72 * haze) * (mode < -1.5 && mode > -2.5 ? .40 : 1. - .35 * blur);
          v = position.xy * 1.5; vec2 ax = (viewMatrix * vec4(dir, 0.)).xy; float al_ = length(ax); ax = al_ > 1e-5 ? ax / al_ : vec2(1., 0.);
          float ext = len * min(1., al_ / max(length(dir), 1e-5));
          mv.xy += (ax * v.x * (R + ext) - ax * ext * .5 + vec2(-ax.y, ax.x) * v.y * R) * (1. + .15 * blur); gl_Position = projectionMatrix * mv;
          col = (type < .5 ? vec3(.92, .45, .16) : vec3(.34, .55, .92)) * gain; }`,
      fragmentShader: `in vec2 v; in vec3 col; in float al, soft, haze, trk, seed; out vec4 o; uniform float uK, uS; uniform vec3 uAmb;
        /* a spark: a small fierce point with a short glow; a track: thin, bright at its head */
        void main(){ float r = length(v); if (r > 1.5) discard;
          vec3 hue = col / max(col.r, max(col.g, col.b)), rgb;
          if (trk > .5) { float head = smoothstep(-1.3, .9, v.x); rgb = mix(hue, vec3(1.), .55 * head) * exp(-v.y * v.y * 7.) * head * head * smoothstep(1.3, .8, v.x) * 1.6; }
          else {
            float core = exp(-r * r * mix(22., 9., soft));
            float ray = exp(-abs(v.x * v.y) * 26.) * exp(-r * 3.2) * (1. - soft);
            rgb = mix(hue, vec3(1.), .85) * core * 3.2 + hue * (exp(-r * r * 4.) * .55 + ray * .5);
          }
          rgb = mix(rgb, uAmb * exp(-r * r * 6.), clamp(haze * .8, 0., 1.));
          o = vec4(rgb * al * uK * max(col.r, max(col.g, col.b)) * smoothstep(1.5, 1.0, r), 0.); }` });
    body.blending = T.CustomBlending; body.blendSrc = T.OneFactor; body.blendDst = T.OneFactor;
    const balls = mesh(quad(N, { aH: [home, 3], aO: [off, 3], aE: [tet, 3], aI: [inf, 4] }), body);
    const flash = mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: GLSL + `in vec4 aF; out vec2 v; out float k, x;
        void main(){ float dt = uT - aF.w; k = dt > -.25 ? exp(-pow(dt / .55, 2.)) : 0.; x = clamp(dt * .9, 0., 1.);
          vec4 mv = viewMatrix * vec4(aF.xyz + jit(float(gl_InstanceID) * .123, .23) * .10, 1.); v = position.xy; mv.xy += v * (.18 + .42 * x); k *= smoothstep(.3, .9, -mv.z); gl_Position = k < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
      fragmentShader: `in vec2 v; in float k, x; out vec4 o; uniform float uK; void main(){ float r = length(v); if (r > 1.) discard;
          float ring = exp(-pow((r - .10 - .80 * x) / .018, 2.)) * .7;
          float an = atan(v.y, v.x), ray = pow(.5 + .5 * cos(an * 7. + 1.3), 24.) + .6 * pow(.5 + .5 * cos(an * 11.), 40.);
          vec3 c = vec3(1.7, 1.25, .75) * (exp(-r * r * 90.) * 2.4 + exp(-r * 9.) * .35 + ray * exp(-r * 4.) * (1. - x) * .8) + vec3(1.2, .85, .55) * ring * (1. - x) * .55;
          o = vec4(c * k * uK * smoothstep(1., .75, r), 1.); }` }, ADD));
    const fl = mesh(quad(C, { aF: [fh, 4] }), flash, 2), grp = new T.Group(); grp.add(balls, fl); grp.u = u; return grp;
  }

  /* the burst of the first star: a ragged shell of torn threads, drawn at full sharpness in front of the gas */
  function nova(low) {
    const u = { uR: U(0.1), uK: U(0), uN: U(K.noiseBlock()) };
    const SM = `uniform float uR;
      float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float sm(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1., 0., 0.)), f.x), mix(h31(i + vec3(0., 1., 0.)), h31(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(h31(i + vec3(0., 0., 1.)), h31(i + vec3(1., 0., 1.)), f.x), mix(h31(i + vec3(0., 1., 1.)), h31(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }`;
    const m = mat(Object.assign({ uniforms: u, depthTest: false, side: T.DoubleSide, vertexShader: SM + `uniform float uInner; out vec3 n0, wp, wn;
        void main(){ vec3 n = normalize(position); n0 = n; float bump = .66 + .34 * sm(n * 2.3 + 5.) + .20 * sm(n * 5.1) + .16 * pow(sm(n * 9. + 2.), 4.);
          vec4 w = modelMatrix * vec4(n * bump, 1.); wp = w.xyz; wn = n; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: SM + `uniform float uK; in vec3 n0, wp, wn; out vec4 o;
        float ridge(vec3 q){ return 1. - abs(sm(q) * 1.34 + sm(q * 2.3 + 7.) * .66 - 1.); }
        void main(){
          vec3 n = normalize(n0), view = normalize(cameraPosition - wp);
          float mu = abs(dot(view, normalize(wn)));
          vec3 w = vec3(sm(n * 2.2), sm(n * 2.2 + 9.), sm(n * 2.2 + 17.)) - .5;
          float c1 = ridge(n * 3.1 + w * 2.4 + uR * .7), c2 = ridge(n * 6.6 - w * 2.2 + 4.);
          float torn = smoothstep(.22, .78, sm(n * 2.4 + w * 3.));
          float f1 = pow(c1, 11.), f2 = pow(c2, 18.);
          float limb = min(1. / (mu + .34), 2.2) * smoothstep(.02, .34, mu);
          vec3 c = vec3(1.9, .46, .11) * f1 * (.12 + 1.2 * torn) + vec3(1.8, 1.15, .50) * f2 * torn * .8 + vec3(2.6, 1.8, .9) * f1 * f2 * 1.8;
          c += vec3(.40, .06, .05) * pow(c1, 3.) * .20 + vec3(.04, .22, .30) * (.3 + .7 * sm(n * 4. + w)) * .20;
          o = vec4(c * limb * uK * .62, 1.); }` }, ADD));
    const x = mesh(new T.IcosahedronGeometry(1, low ? 20 : 32), m, 3); x.u = u; return x;
  }

  /* thin ribbons of light along line pieces: the threads of the web */
  function strands(set, meta) {
    const n = set.n / 2, A = new Float32Array(n * 3), B = new Float32Array(n * 3), DA = new Float32Array(n * 3), DB = new Float32Array(n * 3), E = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { A.set(set.q.subarray(i * 6, i * 6 + 3), i * 3); B.set(set.q.subarray(i * 6 + 3, i * 6 + 6), i * 3); DA.set(set.d.subarray(i * 6, i * 6 + 3), i * 3); DB.set(set.d.subarray(i * 6 + 3, i * 6 + 6), i * 3); E[i * 2] = set.e[i * 4]; E[i * 2 + 1] = set.e[i * 4 + 2]; }
    const u = { uG: U(0), uPx: U(500), uK: U(1), uS: U(0), uTint: U(0), uNear: U(0.02), uFar: U(0.6), uFocus: U(1), uRes: U(new T.Vector2(400, 700)) };
    const m = mat(Object.assign({ uniforms: u, depthTest: false, side: T.DoubleSide, vertexShader: WEB + `in vec3 aA, aB, aDA, aDB; in vec2 aE; uniform float uPx, uK, uS, uTint, uNear, uFar, uFocus; uniform vec2 uRes; out vec3 c; out vec2 v;
        void main(){ vec3 a = aA + aDA * uG, b = aB + aDB * uG, m = (a + b) * .5;
          vec4 ca = projectionMatrix * viewMatrix * vec4(a, 1.), cb = projectionMatrix * viewMatrix * vec4(b, 1.);
          if (ca.w < .012 || cb.w < .012) { gl_Position = vec4(2., 2., 2., 1.); c = vec3(0.); v = vec2(0.); return; }
          vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes * .5; float L = length(d); d = L > 1e-4 ? d / L : vec2(1., 0.);
          float t = position.x * .5 + .5, rho = mix(aE.x, aE.y, t); vec4 p = mix(ca, cb, t);
          float depth = p.w, w = (.0014 + .0030 * rho * rho) * uPx / depth, thin = min(w / 1.5, 1.), big = max(w / (uPx * .008), 1.); w = clamp(w, 1.5, uPx * .008);
          vec2 off = vec2(-d.y, d.x) * position.y * w + d * position.x * .4; p.xy += off / (uRes * .5) * p.w; gl_Position = p; v = position.xy;
          vec3 cold = mix(vec3(.16, .11, .62), vec3(.52, .36, 1.15), rho), warm = mix(vec3(.42, .18, .55), vec3(1.30, .76, .42), smoothstep(.3, .9, rho));
          vec3 col = mix(cold, warm, uTint);
          float haze = smoothstep(uFocus, uFocus * 2.6 + .25, depth); col = mix(col, col * vec3(.28, .36, .80), haze);
          c = col * uK * round_(m) * (.10 + .55 * rho * rho) * thin / sqrt(big) * smoothstep(uFar, uFar * .55, length(m - cameraPosition)) * smoothstep(uNear, uNear * 3., depth) * (.85 + .15 * sin(uS * .7 + rho * 40.)); }`,
      fragmentShader: "in vec3 c; in vec2 v; out vec4 o; void main(){ float y = v.y * v.y; o = vec4(c * (exp(-y * 9.) + .30 * exp(-y * 2.5)) * smoothstep(1., .7, abs(v.y)), 1.); }" }, ADD));
    const x = mesh(quad(n, { aA: [A, 3], aB: [B, 3], aDA: [DA, 3], aDB: [DB, 3], aE: [E, 2] }), m); x.u = u; return x;
  }

  /* arcades of hot gas over the red dwarf's active places: many thin strands, hidden where the star or the dark world is in front */
  function arcades(low) {
    const r = rng(77), seg = 26, per = low ? 16 : 26, n = seg * per * 3, A = new Float32Array(n * 3), B = new Float32Array(n * 3), E = new Float32Array(n * 4); let i = 0;
    const act = ACT.map((a) => V3(...a).normalize()), up = V3(0.1, 1, 0.2), P = (A0, t1, t2, span, hi, lean, off, x) => { const an = (x - 0.5) * 2 * span, d = A0.clone().multiplyScalar(Math.cos(an)).addScaledVector(t1, Math.sin(an)).addScaledVector(t2, off * (0.5 + 0.5 * Math.sin(3.1416 * x))).normalize(), h = Math.pow(Math.sin(3.1416 * x), 0.8) * hi; return d.multiplyScalar(1.0 + h).addScaledVector(t2, lean * h); };
    act.forEach((A0, k) => { const t1 = new T.Vector3().crossVectors(A0, up).normalize(), t2 = new T.Vector3().crossVectors(A0, t1), tw = [0.5, 1.9, -0.3][k], e1 = t1.clone().multiplyScalar(Math.cos(tw)).addScaledVector(t2, Math.sin(tw)), e2 = new T.Vector3().crossVectors(A0, e1);
      for (let j = 0; j < per; j++) { const span = [0.19, 0.22, 0.17][k] * (0.55 + r() * 0.75), hi = span * (0.55 + r() * 0.75), lean = (r() - 0.5) * 0.5, off = (j / per - 0.5) * 0.24 + (r() - 0.5) * 0.05, br = 0.25 + r() * r() * 1.3, ph = r();
        for (let s = 0; s < seg; s++, i++) { const a = P(A0, e1, e2, span, hi, lean, off, s / seg), b = P(A0, e1, e2, span, hi, lean, off, (s + 1) / seg); A.set([a.x, a.y, a.z], i * 3); B.set([b.x, b.y, b.z], i * 3); E.set([s / seg, ph, br, k], i * 4); } } });
    const u = { uS: U(0), uK: U(1), uFlare: U(0), uRes: U(new T.Vector2(400, 700)), uRock: U(new T.Vector4()) };
    const m = mat(Object.assign({ uniforms: u, depthTest: false, side: T.DoubleSide, vertexShader: `in vec3 aA, aB; in vec4 aE; uniform float uS, uK, uFlare; uniform vec2 uRes; out vec3 c, w; out float y;
        void main(){ vec4 ca = projectionMatrix * viewMatrix * vec4(aA, 1.), cb = projectionMatrix * viewMatrix * vec4(aB, 1.); vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes * .5; float L = length(d); d = L > 1e-4 ? d / L : vec2(1., 0.);
          float t = position.x * .5 + .5; vec4 p = mix(ca, cb, t); w = mix(aA, aB, t); y = position.y;
          float wd = max(uRes.y * .0026, 1.3); p.xy += (vec2(-d.y, d.x) * position.y * wd + d * position.x * .5) / (uRes * .5) * p.w; gl_Position = p;
          float x = aE.x + t / 26., h = length(w) - 1., flow = .35 + 1.5 * pow(.5 + .5 * sin(x * 9. + aE.y * 31. - uS * (1.1 + aE.y)), 3.), foot = exp(-h * 16.);
          float hot = aE.w < .5 ? uFlare : 0.;
          c = (vec3(1.20, .27, .045) * flow * .55 + vec3(1.3, .60, .18) * foot * .65 + vec3(1.6, 1.0, .45) * hot * (.5 + flow)) * aE.z * uK; }`,
      fragmentShader: `in vec3 c, w; in float y; out vec4 o; uniform vec4 uRock; void main(){ vec3 d = w - cameraPosition; float L = length(d); d /= L; float b = dot(cameraPosition, d), h = b * b - dot(cameraPosition, cameraPosition) + .994; if (h > 0. && -b - sqrt(h) < L) discard;
          vec3 oc = cameraPosition - uRock.xyz; float rb = dot(oc, d), rh = rb * rb - dot(oc, oc) + uRock.w * uRock.w; if (rh > 0. && -rb > 0. && -rb < L) discard;
          o = vec4(c * exp(-y * y * 3.) * .55, 1.); }` }, ADD));
    const x = mesh(quad(n, { aA: [A, 3], aB: [B, 3], aE: [E, 4] }), m); x.u = u; return x;
  }

  /* the cosmic web from the baked file (tools/films/bake-universe-web.py): a slab of a box of side 1, round in outline. */
  async function loadWeb(low) {
    const meta = await (await window.SkyPacks.fetch("./assets/films/data/universe-web.json")).json(), buf = await (await window.SkyPacks.fetch("./assets/films/data/universe-web.bin")).arrayBuffer(), dv = new DataView(buf);
    const read = (from, n) => { const q = new Float32Array(n * 3), d = new Float32Array(n * 3), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const o = (from + i) * 14; for (let k = 0; k < 3; k++) { q[i * 3 + k] = dv.getUint16(o + k * 2, true) / 65536; d[i * 3 + k] = dv.getInt16(o + 6 + k * 2, true) / 32767 * meta.dmax; } e[i * 2] = dv.getUint8(o + 12) / 255; e[i * 2 + 1] = dv.getUint8(o + 13) / 255; } return { q, d, e, n }; };
    return { pts: read(0, Math.min(meta.count, low ? 44000 : 60000)), nodes: read(meta.count, meta.nodes), lines: read(meta.count + meta.nodes, meta.segments * 2), half: meta.half, path: meta.path.map((p) => V3(...p)) };
  }
  const WEB = `uniform float uG; float round_(vec3 p){ return smoothstep(.52, .34, length(p.xy - .5)) * smoothstep(.17, .09, abs(p.z - .5)); }`;
  function webPoints(w, low) {
    const u = { uG: U(0), uPx: U(500), uK: U(1), uDot: U(1), uS: U(0), uTint: U(0), uNear: U(0.02), uFar: U(0.5) };
    const geo = (d, idx) => { const g = new T.BufferGeometry(), n = idx ? idx.length : d.n, q = new Float32Array(n * 3), s = new Float32Array(n * 3), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const j = idx ? idx[i] : i; for (let k = 0; k < 3; k++) { q[i * 3 + k] = d.q[j * 3 + k]; s[i * 3 + k] = d.d[j * 3 + k]; } e[i * 2] = d.e[j * 2]; e[i * 2 + 1] = d.e[j * 2 + 1]; } g.setAttribute("position", new T.BufferAttribute(q, 3)); g.setAttribute("aD", new T.BufferAttribute(s, 3)); g.setAttribute("aE", new T.BufferAttribute(e, 2)); return g; };
    const P = (haze) => mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: WEB + `in vec3 aD; in vec2 aE; uniform float uPx, uK, uDot, uS, uTint, uNear, uFar; out vec3 c;
        void main(){ vec3 p = position + aD * uG; p += .0007 * vec3(sin(uS * .8 + aE.y * 40.), sin(uS * .7 + aE.y * 91.), sin(uS * .9 + aE.y * 17.));
          vec4 v = viewMatrix * vec4(p, 1.); float d = max(-v.z, 1e-4), far = length(p - cameraPosition); gl_Position = projectionMatrix * v;
          float rho = mix(.30, aE.x, clamp(uG * 1.15, 0., 1.));
          float s = ${haze ? ".0125" : ".00125"} * uPx / d * (${haze ? ".6 + .8 * aE.y" : ".55 + .9 * aE.y * aE.y"}), b = 1.; if (s < 1.5) { b = max(s * s / 2.25, .45); s = 1.5; } s = min(s, ${haze ? "46." : "6."});
          vec3 thin = mix(vec3(.10, .09, .55), vec3(.14, .20, .70), uTint), mid = mix(vec3(.38, .13, .70), vec3(.62, .26, .55), uTint), knot = mix(vec3(.60, .42, 1.3), vec3(1.35, .78, .38), uTint);
          vec3 e = mix(thin, mid, smoothstep(.22, .52, rho)); e = mix(e, knot, smoothstep(.55, .88, rho));
          c = e * b * uK * round_(p) * smoothstep(uFar, uFar * .55, far) * smoothstep(uNear * .3, uNear * 1.6, d) * (${haze ? ".016 + .060 * rho * rho" : "uDot * (.14 + .80 * rho * rho)"}); gl_PointSize = s; }`,
      fragmentShader: haze ? "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * exp(-d * d * 3.5) * smoothstep(1., .6, d), 1.); }" : "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * smoothstep(1., .15, d), 1.); }" }, ADD));
    const dense = []; for (let i = 0; i < w.pts.n && dense.length < (low ? 2600 : 4500); i++) if (w.pts.e[i * 2] > 0.5) dense.push(i);
    const a = new T.Points(geo(w.pts), P(false)), b = new T.Points(geo(w.pts, dense), P(true)), grp = new T.Group(); a.frustumCulled = b.frustumCulled = false; grp.add(b, a); grp.u = u; return grp;
  }

  /* galaxies as small oriented pictures: 0 spiral, 1 elliptical, 2 seen edge on, 3 ragged.
     list: { p: [x,y,z], n: [x,y,z], s: size, type, seed, born (growth) , d: [dx,dy,dz] shift with growth, out: fade moment } */
  function galaxies(list, o) {
    const n = list.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), D = new Float32Array(n * 4), S = new Float32Array(n * 4);
    list.forEach((g, i) => { P.set(g.p, i * 3); N.set(g.n, i * 3); D.set([g.s, g.type, g.seed, g.born || 0], i * 4); S.set([...(g.d || [0, 0, 0]), g.out == null ? 1e9 : g.out], i * 4); });
    const u = { uG: U(0), uPx: U(500), uK: U(1), uS: U(0), uT: U(0), uBorn: U(1), uExp: U(1), uSq: U(1), uRed: U(0), uFar: U(99), uN: U(K.noiseBlock()) };
    const m = mat(Object.assign({ uniforms: u, depthTest: false, side: T.DoubleSide, vertexShader: (o && o.web ? WEB : "uniform float uG; float round_(vec3 p){ return 1.; }") + `in vec3 aP, aN; in vec4 aD, aS; uniform float uPx, uK, uT, uBorn, uExp, uSq, uRed, uFar; out vec2 v; out vec4 x; out float k, red;
        void main(){ vec3 p = (aP + aS.xyz * uG) * uExp; p.x *= uSq; vec3 nn = normalize(aN), e = normalize(cameraPosition - p); vec3 a, b; float type = aD.y;
          if (type > .5 && type < 2.5) { a = normalize(cross(vec3(0., 1., 0.), e)); b = cross(e, a); float an = aD.z * 6.283; vec3 a2 = a * cos(an) + b * sin(an); b = b * cos(an) - a * sin(an); a = a2; }
          else { a = normalize(cross(nn, abs(nn.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))); b = cross(nn, a); }
          float d = length(cameraPosition - p); v = position.xy; x = vec4(type, aD.z, aD.w, dot(nn, e));
          gl_Position = projectionMatrix * viewMatrix * vec4(p + (a * v.x + b * v.y) * aD.x, 1.);
          float px = aD.x * uPx / max(d, 1e-4); k = uK * clamp(px / 2.5, 0., 1.) * smoothstep(.1, .5, uBorn * 1.6 - aD.w) * smoothstep(uFar, uFar * .5, d) * smoothstep(aD.x * .4, aD.x * 2.2, d);
          float gone = smoothstep(aS.w, aS.w + 2.2, uT); k *= (1. - gone) * round_(p); red = clamp(uRed + smoothstep(aS.w - 4., aS.w + 1., uT), 0., 1.); }`,
      fragmentShader: NOISE + `in vec2 v; in vec4 x; in float k, red; out vec4 o; uniform float uS;
        void main(){ float r = length(v); if (r > 1. || k < .004) discard; float type = x.x, seed = x.y, end = smoothstep(1., .7, r); vec3 c;
          if (type < .5) {
            float an = atan(v.y, v.x) + uS * .02, w = 2.6 + 1.8 * fract(seed * 7.), n1 = fbm(vec3(v * 1.2, seed * 9.)), n2 = texture(uN, vec3(v * 4.2, seed * 7.)).b;
            float ph = 2. * an + w * 2. * log(r + .08) + (n1 - .5) * 4.;
            float arm = pow(.5 + .5 * cos(ph), 2.), disc = exp(-r * 3.2), lane = pow(.5 + .5 * cos(ph + 1.1), 4.) * smoothstep(.10, .25, r);
            vec3 blue = mix(vec3(.30, .50, 1.25), vec3(.70, .66, .80), fract(seed * 3.));
            c = blue * disc * (.20 + 2.4 * arm * smoothstep(.34, .70, n2)) + vec3(1.7, .28, .50) * disc * arm * smoothstep(.70, .80, n2) * 2. + vec3(1.0, .66, .36) * exp(-r * 4.5) * .45;
            c *= 1. - .78 * lane * smoothstep(.35, .65, n2 + n1 * .4);
            c += vec3(1.5, 1.0, .55) * (exp(-r * r * 75.) * 1.7 + exp(-r * 10.) * .45);
          } else if (type < 1.5) {
            vec2 q = v * vec2(1., 1.25 + .5 * fract(seed * 5.)); float rr = length(q);
            c = vec3(1.15, .76, .46) * (exp(-rr * rr * 45.) * 1.0 + exp(-rr * 6.) * .80 + exp(-rr * 3.) * .09) * (.93 + .14 * texture(uN, vec3(v * 3., seed)).b);
          } else if (type < 2.5) {
            float n2 = texture(uN, vec3(v.x * 3., v.y * 9., seed * 5.)).b;
            float disc = exp(-abs(v.x) * 2.8) * exp(-pow(v.y / (.045 + .02 * n2), 2.)), bul = exp(-dot(v * vec2(1., 1.6), v * vec2(1., 1.6)) * 30.);
            c = vec3(.72, .68, .92) * disc * (.5 + 1.2 * n2) + vec3(1.35, .92, .52) * (bul * 1.3 + exp(-r * 8.) * .18);
            c *= 1. - .88 * exp(-pow((v.y + .012 + (n2 - .5) * .045) / .022, 2.)) * smoothstep(.95, .3, abs(v.x));
          } else {
            float n1 = fbm(vec3(v * 1.6, seed * 4.)), n2 = texture(uN, vec3(v * 4., seed * 3.)).b;
            c = (vec3(.34, .55, 1.3) * smoothstep(.40, .70, n1) * 1.1 + vec3(1.6, .3, .5) * smoothstep(.70, .82, n2) * 1.2) * exp(-r * r * 4.);
          }
          c = mix(c, vec3(1., .13, .030) * dot(c, vec3(.40)), red * .92);
          o = vec4(c * end * k, 1.); }` }, ADD));
    const x = mesh(quad(n, { aP: [P, 3], aN: [N, 3], aD: [D, 4], aS: [S, 4] }), m, 1); x.u = u; return x;
  }

  window.FxUniverse = { Stage, loadRuns, runPoints, lattice, nuclei, loadWeb, webPoints, strands, nova, arcades, galaxies, cellBlock };
})();
