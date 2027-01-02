/* SKY-272: High-fidelity flyable spiral galaxy engine (Milky Way & Andromeda M31).
 * Multi-tier architecture:
 *   1) 1024x1024 baked galactic plan (old bulge/disc, young blue OB arms, branching dark dust lanes, filamentary H II knots)
 *      with distinct authentic layouts for MW (4-arm barred spiral + Orion Spur) and M31 (Hubble PHAT/PHAST 2-arm + dust rings).
 *   2) Variable-step HDR volumetric raymarcher (short steps near camera/disc plane, long far steps) with 3D ridged dust
 *      filaments, foreground dust extinction/reddening, volumetric pink H II cavities, closed-form golden bulge, selective bloom.
 *   3) 360,000 PC / 80,000 mobile galaxy-wide stars sampled from the baked plan, realistic IMF luminosity distribution,
 *      distance-inverse-square attenuation, AND 6-tap per-star foreground dust extinction + reddening in the vertex shader.
 *   4) Deterministic seeded near-field star cell grid (zero floating-point jitter, camera-relative, persistent when returning).
 *   5) Smooth GPU-sampled adaptive exposure (no cream whiteout inside the core; deep black space between stars).
 *   6) Pointer-targeted zoom, free 6-DOF flight with soft inertia, 60 s autopilot tour.
 */
(function (global) {
  "use strict";

  const EDGE = 60.0; // half-width in kly (1 unit = 1,000 ly; galaxy spans ~120,000 ly)
  const SLAB = 2.6;  // half-height of raymarch slab in kly

  const NOISE_GLSL = /* glsl */ `
    float h21(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float h31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.zyx + 31.32);
      return fract((p.x + p.y) * p.z);
    }
    float vn2(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
                 mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float vn3(vec3 p) {
      vec3 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float n000 = h31(i), n100 = h31(i + vec3(1,0,0)), n010 = h31(i + vec3(0,1,0)), n110 = h31(i + vec3(1,1,0));
      float n001 = h31(i + vec3(0,0,1)), n101 = h31(i + vec3(1,0,1)), n011 = h31(i + vec3(0,1,1)), n111 = h31(i + vec3(1,1,1));
      return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y),
                 mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
    }
    float fbm2(vec2 p) {
      float a = 0.5, s = 0.0;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 6; i++) { s += a * vn2(p); p = rot * p * 2.03 + 7.1; a *= 0.51; }
      return s;
    }
    float ridge2(vec2 p) {
      float a = 0.5, s = 0.0;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 5; i++) { s += a * (1.0 - abs(2.0 * vn2(p) - 1.0)); p = rot * p * 2.07 + 3.7; a *= 0.50; }
      return s;
    }
    float ridge3(vec3 p) {
      float a = 0.5, s = 0.0;
      for (int i = 0; i < 3; i++) { s += a * (1.0 - abs(2.0 * vn3(p) - 1.0)); p = p * 2.11 + vec3(1.7, -2.3, 3.1); a *= 0.48; }
      return s;
    }
  `;

  const QUAD_VERT = /* glsl */ `
    precision highp float;
    in vec3 position;
    out vec2 vUv;
    void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `;

  // Bake galactic plan: R = old/bulge disc, G = young blue OB arms, B = dark dust lanes, A = filamentary H II pink knots
  const BAKE_FRAG = /* glsl */ `
    precision highp float;
    in vec2 vUv;
    out vec4 outColor;
    uniform float uIsM31, uSeed;
    ${NOISE_GLSL}
    void main() {
      vec2 p = (vUv * 2.0 - 1.0) * ${EDGE.toFixed(1)};
      float R = length(p) + 1e-4;
      vec2 w1 = vec2(fbm2(p * 0.095 + uSeed), fbm2(p * 0.095 + uSeed + 19.3)) - 0.5;
      vec2 w2 = vec2(fbm2(p * 0.34 + uSeed + 3.7), fbm2(p * 0.34 + uSeed + 13.1)) - 0.5;
      vec2 q = p + w1 * 7.2 * smoothstep(2.5, 22.0, R) + w2 * 2.1;
      float Rq = length(q) + 1e-4;
      float th = atan(q.y, q.x);
      float clump = fbm2(p * 0.48 + w1 * 2.2 + uSeed);
      float fine = fbm2(p * 1.85 + uSeed + 5.3);
      float rFil = ridge2(p * 0.52 + w1 * 2.6 + uSeed);
      float rFine = ridge2(p * 1.75 + w2 * 1.5 + uSeed + 9.2);

      float oldS = 0.0, youngS = 0.0, dust = 0.0, hii = 0.0;
      if (uIsM31 < 0.5) {
        // ---- MILKY WAY: 4-arm barred spiral + Orion Spur (Sun at ~[26.6, 0]) ----
        float pitch = tan(12.0 * 3.14159265 / 180.0);
        float sp = sin(atan(pitch));
        float step1 = 6.2831853 / 4.0;
        float turn = th - 3.14159265 - log(max(Rq, 0.5) / 32.6) / pitch;
        float id = floor(turn / step1 + 0.5);
        float x = (turn - id * step1) * Rq * sp;
        float major = mix(0.66, 1.0, step(0.5, mod(id + 4000.0, 2.0) < 0.5 ? 1.0 : 0.0));
        float ends = smoothstep(7.0, 13.5, Rq);
        float wide = 1.2 + 0.042 * Rq;
        float arm = exp(-x * x / (2.0 * wide * wide)) * ends * major;
        float broad = exp(-x * x / (10.0 * wide * wide)) * ends;
        // Orion Spur (Sun sits near R=26.6 kly)
        float aSp = atan(q.y, -q.x);
        float rSp = 26.7 - aSp * 5.7;
        float dSp = (Rq - rSp) / 1.35;
        float spur = 0.80 * exp(-dSp * dSp) * smoothstep(0.45, 0.16, abs(aSp));
        arm = max(arm, spur);
        float edge = 1.0 - smoothstep(37.0, 56.0, R + w1.x * 13.0);
        float barA = 3.14159265 - 27.0 * 3.14159265 / 180.0;
        vec2 b = vec2(cos(barA) * p.x + sin(barA) * p.y, -sin(barA) * p.x + cos(barA) * p.y);
        float bar = exp(-pow(abs(b.x) / 10.5, 2.8) - b.y * b.y / 6.2);
        oldS = (exp(-R / 17.5) * (0.64 + 0.34 * broad + 0.24 * clump) + bar * 1.15 + 0.32 * exp(-R * R / 32.0)) * edge;
        youngS = (arm * (0.28 + 0.95 * clump * (0.45 + 1.15 * fine)) + broad * 0.22 * clump * fine * 1.9) * edge * exp(-max(R - 16.0, 0.0) / 28.0);
        // Strong branching inner dust lanes + inter-arm spurs!
        float xd = x + wide * 0.92 + w2.x * 1.25;
        float lane = exp(-xd * xd / (0.48 * wide * wide)) * ends;
        float spurDust = pow(rFil, 2.2) * (0.35 + 0.95 * rFine) * smoothstep(3.5, 14.0, R);
        // Domain-warped organic bar dust lanes (ZERO straight diagonal slash!)
        float laneBWarp = (fbm2(p * 0.42 + uSeed + 2.7) - 0.5) * 1.85;
        float laneB = exp(-pow((abs(b.y - sign(b.x) * (1.05 + laneBWarp)) - 0.15) / (0.55 + 0.35 * rFil), 2.0))
                    * smoothstep(12.5, 5.5, abs(b.x)) * smoothstep(1.8, 4.5, abs(b.x)) * (0.45 + 0.85 * rFine);
        dust = (lane * (0.72 + 1.65 * rFil * rFil) * major + spurDust * (0.55 + 0.65 * broad) + laneB * 0.68) * edge * exp(-max(R - 22.0, 0.0) / 36.0);
        // Tighter, rarer H II knots concentrated along leading spiral edges (not confetti!)
        hii = arm * major * smoothstep(0.66, 0.84, fbm2(p * 1.25 + uSeed + 6.4)) * smoothstep(0.48, 0.78, clump) * edge;
      } else {
        // ---- ANDROMEDA (M31): Hubble PHAT/PHAST flocculent warped spiral-ring arcs (NO bullseye!) ----
        float pitch = tan(9.5 * 3.14159265 / 180.0);
        float sp = sin(atan(pitch));
        float step1 = 3.14159265;
        float azWarp = (fbm2(p * 0.08 + uSeed + 4.1) - 0.5) * 9.5 + (fbm2(p * 0.22 + uSeed + 17.5) - 0.5) * 4.2;
        float rMod = Rq + azWarp;
        float arcBreak = smoothstep(0.18, 0.86, fbm2(vec2(cos(th) * 2.1, sin(th) * 2.1) + p * 0.068 + uSeed));
        float turn = th - 0.55 - log(max(Rq, 0.8) / 34.0) / pitch;
        float id = floor(turn / step1 + 0.5);
        float x = (turn - id * step1) * Rq * sp;
        float wide = 2.0 + 0.062 * Rq;
        float arm = exp(-x * x / (2.0 * wide * wide)) * smoothstep(6.0, 16.0, Rq) * (0.28 + 1.05 * arcBreak);
        // Broken flocculent PHAT spiral-ring segments (NO uniform concentric bullseye!)
        float ring10 = exp(-pow((rMod - 32.0) / (4.6 + 3.4 * fine), 2.0)) * (0.12 + 1.12 * arcBreak * arcBreak);
        float ring5  = exp(-pow((rMod - 17.5) / 3.0, 2.0)) * (0.10 + 0.95 * clump * arcBreak);
        float ringOuter = exp(-pow((rMod - 44.5) / 6.2, 2.0)) * smoothstep(0.36, 0.88, clump);
        float edge = 1.0 - smoothstep(40.0, 58.5, R + w1.x * 12.0);
        oldS = (exp(-R / 15.5) * 0.98 + 0.68 * exp(-R * R / 40.0) + 0.14 * ring10) * edge;
        youngS = (ring10 * (0.58 + 1.12 * clump * fine * 1.9) + ring5 * 0.38 * clump + ringOuter * 0.34 * fine + arm * (0.52 + 0.92 * clump)) * edge;
        float dRing1 = exp(-pow((rMod - 25.8) / 2.2, 2.0)) * (0.45 + 1.55 * rFil) * (0.30 + 0.90 * rFine);
        float dRing2 = exp(-pow((rMod - 13.8) / 1.8, 2.0)) * (0.45 + 1.45 * rFil);
        float dLane = exp(-pow((x + wide * 0.88) / (0.58 * wide), 2.0)) * smoothstep(6.0, 15.0, Rq) * (0.52 + 1.35 * rFil);
        float spurs = pow(rFil, 2.2) * (0.45 + 0.95 * rFine) * smoothstep(6.0, 20.0, Rq);
        dust = (dRing1 * 0.95 + dRing2 * 0.88 + dLane * 0.88 + spurs * 0.72) * edge;
        hii = (ring10 * 0.85 + arm) * smoothstep(0.60, 0.80, fbm2(p * 1.25 + uSeed + 12.1)) * smoothstep(0.45, 0.76, clump) * edge;
      }
      outColor = vec4(clamp(oldS * 0.78, 0.0, 1.0), clamp(youngS * 0.88, 0.0, 1.0), clamp(dust * 0.88, 0.0, 1.0), clamp(hii * 1.6, 0.0, 1.0));
    }
  `;

  // Variable-step volumetric disc + bulge + branching dust filaments + cavity H II clouds
  const MARCH_FRAG = /* glsl */ `
    precision highp float;
    in vec2 vUv;
    out vec4 outColor;
    uniform sampler2D uPlan;
    uniform vec3 uCamPos;
    uniform mat3 uCamRot;
    uniform float uTanHalfFov, uAspect, uSteps, uIsM31, uTime;
    ${NOISE_GLSL}

    vec2 boxHit(vec3 ro, vec3 rd, vec3 b) {
      vec3 inv = 1.0 / (rd + sign(rd) * 1e-6);
      vec3 t0 = (-b - ro) * inv, t1 = (b - ro) * inv;
      vec3 tn = min(t0, t1), tx = max(t0, t1);
      return vec2(max(max(max(tn.x, tn.y), tn.z), 0.0), min(min(tx.x, tx.y), tx.z));
    }

    void main() {
      vec2 ndc = vUv * 2.0 - 1.0;
      vec3 rd = normalize(uCamRot * normalize(vec3(ndc.x * uTanHalfFov * uAspect, ndc.y * uTanHalfFov, -1.0)));
      vec3 ro = uCamPos;
      // Frame galaxy disc in XZ plane (Y is vertical height above disc!)
      vec3 B = vec3(${EDGE.toFixed(1)}, ${SLAB.toFixed(2)}, ${EDGE.toFixed(1)});
      vec2 ht = boxHit(ro, rd, B);

      // Pure black outer space (ZERO flat brown or grey wash!)
      vec3 col = vec3(0.0);
      vec3 Tvec = vec3(1.0);
      vec3 Tmid = vec3(1.0);

      // Closed-form triaxial orange-gold bulge (amber M31 core vs creamy-gold MW bar/bulge)
      vec3 sc = vec3(1.0, 2.55, 1.0);
      vec3 e = ro * sc, g = rd * sc;
      float gg = dot(g, g);
      float tBul = max(-dot(e, g) / gg, 0.0);
      vec3 cp = e + g * tBul;
      float r2 = dot(cp, cp);
      float bulDens = (uIsM31 > 0.5 ? 2.45 : 2.15) * exp(-r2 / 16.0) + 0.62 * exp(-r2 / 120.0) + 0.075 * exp(-r2 / 580.0);
      vec3 bulCol = uIsM31 > 0.5 ? vec3(1.05, 0.56, 0.22) : vec3(1.08, 0.72, 0.34);
      bool pastBul = tBul < ht.x;
      float camDist = length(ro);
      float camInArm = smoothstep(5.5, 22.0, abs(ro.y) * 5.0 + max(0.0, camDist - 36.0));
      // Keep subtle dark-dust & blue-arm backdrop in M31 close-ups (never collapse to 1.5% dead void!)
      float armFade = uIsM31 > 0.5 ? mix(0.26, 0.76, smoothstep(10.0, 42.0, abs(ro.y) * 4.2 + max(0.0, camDist - 36.0))) : 0.78;

      if (ht.y > ht.x) {
        float span = ht.y - ht.x;
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float t = ht.x;
        int maxS = int(uSteps);

        // Adaptive step sizing: very short steps near camera/disc midplane for razor-sharp dark rifts!
        for (int i = 0; i < 64; i++) {
          if (i >= maxS || t > ht.y || (Tvec.r + Tvec.g + Tvec.b) < 0.015) break;
          float f = float(i) / uSteps;
          float tLocal = ht.x + span * (f * 0.38 + f * f * 0.62);
          float fNext = float(i + 1) / uSteps;
          float dt = span * ((fNext * 0.38 + fNext * fNext * 0.62) - (f * 0.38 + f * f * 0.62));
          t = tLocal + dt * jit * 0.85;
          if (t > ht.y) break;

          vec3 p = ro + rd * t;
          // Gentle organic vertical disc warp & corrugation breaks razor-straight horizontal line!
          float yWarp = (vn2(p.xz * 0.08) - 0.5) * 0.62 + (vn2(p.xz * 0.24 + 5.1) - 0.5) * 0.28;
          float ay = abs(p.y - yWarp);
          vec2 uvP = p.xz / ${(2.0 * EDGE).toFixed(1)} + 0.5;
          float lod = clamp(log2(max(dt, 0.02) * 4.5), 0.0, 4.2);
          vec4 m = textureLod(uPlan, uvP, lod);

          // High-contrast 3D branching dark dust filaments & vertical molecular pillars
          float detailW = 1.0 - smoothstep(14.0, 78.0, t);
          float dFil3 = detailW > 0.01 ? ridge3(vec3(p.x * 0.36, (p.y - yWarp) * 2.15, p.z * 0.36)) : 0.55;
          float dFilHi = detailW > 0.12 ? ridge3(vec3(p.x * 1.15, (p.y - yWarp) * 4.8, p.z * 1.15)) : 0.50;
          float dMicro = detailW > 0.15 ? vn3(vec3(p.x * 1.9, (p.y - yWarp) * 6.5, p.z * 1.9)) : 0.50;
          float riftShape = pow(clamp(dFil3 * 0.72 + dFilHi * 0.38, 0.0, 1.0), 1.45);
          // Dust rises taller than H II so craggy dark rifts genuinely carve across the bright band!
          float dustVert = exp(-ay / (0.34 + 0.26 * dFil3));
          float dustDen = m.b * dustVert * mix(0.70, 2.35 * riftShape * (0.45 + 1.05 * dMicro), detailW);
          vec3 kd = vec3(0.55, 1.05, 1.85) * dustDen * (uIsM31 > 0.5 ? 1.85 : 2.15) * mix(0.42, 1.0, armFade);
          vec3 tr = exp(-kd * dt);

          if (!pastBul && t > tBul) { Tmid = Tvec; pastBul = true; }

          // Cool blue-grey OB star clouds flanking the dark rift + restrained warm disc glow
          vec3 oldJ = (uIsM31 > 0.5 ? vec3(1.0, 0.56, 0.24) : vec3(1.0, 0.76, 0.42)) * m.r * exp(-ay / 0.68) * 0.075;
          vec3 youngJ = (uIsM31 > 0.5 ? vec3(0.32, 0.64, 1.22) : vec3(0.28, 0.58, 1.16)) * m.g * exp(-ay / 0.42) * 0.22 * (0.40 + 1.15 * dFilHi);

          // Physically dust-attenuated H II emission (NEVER bypasses dust rifts!)
          float hiiCav = smoothstep(0.54, 0.90, dFil3 * 0.65 + dFilHi * 0.55);
          float hiiDen = pow(m.a, 1.65) * exp(-ay / 0.26) * hiiCav;
          vec3 hiiJ = vec3(1.38, 0.26, 0.62) * hiiDen * (uIsM31 > 0.5 ? 1.35 : 1.75) + vec3(0.38, 0.78, 1.38) * pow(hiiDen, 2.0) * 0.75;

          vec3 j = (oldJ + youngJ + hiiJ) * armFade;
          col += Tvec * j * dt * (1.0 + tr) * 0.5;
          Tvec = max(Tvec * tr, vec3(0.012, 0.010, 0.008));
        }
        if (!pastBul) Tmid = Tvec;
      }

      // Golden bulge carved cleanly by craggy dark Great Rift dust silhouettes!
      float bulgeGain = mix(0.66, 0.98, smoothstep(6.0, 58.0, camDist)) * (uIsM31 > 0.5 ? mix(0.34, 0.95, armFade) : 1.0);
      col += max(Tmid, vec3(0.018, 0.012, 0.008)) * bulDens * bulCol * bulgeGain * 0.68;
      // Save dust optical transmittance for subtle dark-band compositing
      outColor = vec4(col, clamp(1.0 - dot(Tvec, vec3(0.3333)), 0.0, 1.0));
    }
  `;

  // Galaxy-wide stars (360k PC / 80k mobile) WITH real 6-tap foreground dust extinction & reddening!
  const STAR_VERT = /* glsl */ `
    precision highp float;
    in vec3 position;
    in vec3 aColor;
    in float aMag;   // intrinsic luminosity weight (heavy power-law!)
    in float aSeed;
    uniform mat4 modelViewMatrix, projectionMatrix;
    uniform sampler2D uPlan;
    uniform vec3 uCamPos;
    uniform float uPx, uTanHalfFov, uExp, uIsM31;
    out vec3 vCol;
    out float vFl;
    out float vAlpha;

    void main() {
      // Relative position in kly (high precision!)
      vec3 rel = position - uCamPos;
      vec4 mv = modelViewMatrix * vec4(rel, 1.0);
      float dist = max(length(rel), 0.08);
      float z = -mv.z;
      if (z < 0.04) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      gl_Position = projectionMatrix * mv;

      // Normalized 10-tap dust integral (ds = pathLen/10, clamped maxTau=2.8 so lanes go ~85-92% dark, NOT 99.999% dead!)
      float tau = 0.0;
      float pathLen = min(dist, 46.0);
      for (int i = 1; i <= 10; i++) {
        float f = float(i) / 11.0;
        vec3 sp = mix(position, uCamPos, f);
        if (abs(sp.y) < 0.72) {
          vec2 uv = sp.xz / ${(2.0 * EDGE).toFixed(1)} + 0.5;
          if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
            tau += textureLod(uPlan, uv, 0.5).b * exp(-abs(sp.y) / 0.22);
          }
        }
      }
      float optD = min(tau * (pathLen / 10.0) * 0.14, 2.8);
      vec3 ext = exp(-vec3(0.45, 0.88, 1.48) * optD);

      // Steep inverse-square flux (NO double uExp — exposure is applied ONCE in COMP_FRAG!)
      float flux = aMag / (0.85 + dist * dist * 0.014);
      float pxFlux = flux * (uPx / 768.0);
      float pSize = clamp(0.85 + pow(max(pxFlux, 0.0), 0.34) * 2.15, 0.9, 18.0);
      // Pure silky circular stars (ZERO pixel-aligned + cross spikes anywhere!)
      vFl = 0.0;
      vCol = aColor * ext * clamp(pxFlux * 1.18 + 0.06 * aMag, 0.0, 5.5);
      vAlpha = clamp(smoothstep(0.025, 0.16, pxFlux) * max(ext.r, 0.04), 0.0, 1.0);
      gl_PointSize = pSize;
    }
  `;

  const STAR_FRAG = /* glsl */ `
    precision highp float;
    in vec3 vCol;
    in float vFl;
    in float vAlpha;
    out vec4 outColor;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float r = length(p) * 2.0;
      if (r > 1.0) discard;
      // Silky circular Moffat/Gaussian halo + pinpoint incandescent core (ZERO diamond/square aliasing!)
      float mask = pow(max(0.0, 1.0 - r), 1.45);
      float core = exp(-r * r * (vFl > 0.5 ? 52.0 : 24.0));
      float halo = exp(-r * r * (vFl > 0.5 ? 10.0 : 4.2)) * 0.44;
      float spk = 0.0;
      if (vFl > 0.5) {
        spk = (exp(-pow(abs(p.y) * 26.0, 1.4)) + exp(-pow(abs(p.x) * 26.0, 1.4))) * exp(-r * 2.8) * 0.52;
      }
      // Rich spectral color preserved in core (zero white-wash flattening!)
      vec3 c = (vCol * halo + mix(vCol, vec3(1.0, 0.98, 0.95), 0.28) * core * 1.32) * mask;
      outColor = vec4(c * vAlpha, vAlpha * mask);
    }
  `;

  // Deterministic seeded near-field cell stars (camera-relative coordinates => zero jitter & persistent!)
  const CELL_VERT = /* glsl */ `
    precision highp float;
    in vec3 aBase;   // cell-offset [0..1)^3
    in float aSeed;
    uniform mat4 modelViewMatrix, projectionMatrix;
    uniform sampler2D uPlan;
    uniform vec3 uCamPos;
    uniform float uCell, uGrid, uPx, uExp, uIsM31;
    out vec3 vCol;
    out float vAlpha;
    out float vFl;

    float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    vec3 h33(vec3 p) {
      p = fract(p * vec3(0.1031, 0.1030, 0.0973));
      p += dot(p, p.yxz + 33.33);
      return fract((p.xxy + p.yxx) * p.zyx);
    }

    void main() {
      // Pure deterministic camera-relative cell wrap (flying away and back yields EXACT same stars!)
      float span = uCell * uGrid;
      vec3 halfSpan = vec3(span * 0.5);
      vec3 baseCell = floor((uCamPos - halfSpan) / uCell) * uCell;
      vec3 gridOff = floor(aBase * uGrid) * uCell;
      vec3 relRaw = (baseCell + gridOff) - uCamPos;
      vec3 wrappedOff = mod(relRaw + halfSpan, span) - halfSpan;
      vec3 cellWorld = floor((uCamPos + wrappedOff) / uCell + 0.001);
      vec3 rndPos = h33(cellWorld + aSeed * 13.7);
      vec3 rnd = h33(cellWorld + vec3(aSeed * 31.7, aSeed * 19.3, aSeed * 43.1));
      vec3 trueW = cellWorld * uCell + rndPos * uCell;
      vec3 rel = trueW - uCamPos;

      // Density gate straight from galactic plan!
      vec2 uv = trueW.xz / ${(2.0 * EDGE).toFixed(1)} + 0.5;
      float inGal = (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) ? 1.0 : 0.0;
      vec4 pl = inGal > 0.5 ? textureLod(uPlan, uv, 0.0) : vec4(0.0);
      float dens = (pl.r * 0.8 + pl.g * 1.35) * exp(-abs(trueW.y) / 1.15) * inGal;
      float keep = step(rnd.x, clamp(dens * 1.25, 0.0, 0.98));
      if (keep < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }

      vec4 mv = modelViewMatrix * vec4(rel, 1.0);
      float z = -mv.z;
      float dist = max(length(rel), 0.05);
      if (z < 0.02 || dist > uCell * uGrid * 0.48) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      gl_Position = projectionMatrix * mv;

      // Spectral color following local population (blue OB arms vs orange K/M giants vs warm white)
      float isYoung = step(rnd.y, pl.g / max(pl.r + pl.g, 0.001));
      vec3 sCol = isYoung > 0.5
        ? mix(vec3(0.58, 0.78, 1.0), vec3(0.95, 0.97, 1.0), rnd.z)
        : mix(vec3(1.0, 0.58, 0.30), vec3(1.0, 0.86, 0.62), rnd.z);
      if (uIsM31 > 0.5 && isYoung < 0.5) sCol = mix(vec3(1.0, 0.52, 0.24), vec3(1.0, 0.78, 0.48), rnd.z);

      // Normalized 4-tap foreground dust extinction
      float tau = 0.0;
      for (int i = 1; i <= 4; i++) {
        vec3 sp = mix(trueW, uCamPos, float(i) / 5.0);
        if (abs(sp.y) < 0.72) tau += textureLod(uPlan, sp.xz / ${(2.0 * EDGE).toFixed(1)} + 0.5, 0.0).b * exp(-abs(sp.y) / 0.24);
      }
      float optD = min(tau * (min(dist, 12.0) / 4.0) * 0.14, 2.2);
      vec3 ext = exp(-vec3(0.45, 0.88, 1.48) * optD);

      float lum = 0.09 + pow(rnd.x, 6.2) * 8.5;
      float flux = lum / (0.22 + dist * dist * 0.20);
      float edgeFade = smoothstep(uCell * uGrid * 0.48, uCell * uGrid * 0.24, dist) * smoothstep(0.02, 0.12, dist);
      vCol = sCol * ext * clamp(flux * 0.65, 0.0, 6.5);
      vAlpha = clamp(edgeFade * smoothstep(0.02, 0.18, flux), 0.0, 1.0);
      // Zero cross spikes on cellStars -> pure silky circular colored halos on close-ups!
      vFl = 0.0;
      gl_PointSize = clamp((1.05 + pow(max(flux, 0.0), 0.36) * 3.2) * (uPx / 768.0), 1.0, 18.0);
    }
  `;

  // Final ACES tone-mapping + subtle selective bloom + smooth adaptive exposure composite
  const COMP_FRAG = /* glsl */ `
    precision highp float;
    in vec2 vUv;
    out vec4 outColor;
    uniform sampler2D uHdr;
    uniform vec2 uTexel;
    uniform float uExp, uNight;
    vec3 aces(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }
    void main() {
      vec3 c = texture(uHdr, vUv).rgb;
      // Lightweight selective bloom ONLY around true bright HDR sources (> 1.1)
      vec3 bl = vec3(0.0);
      vec2 offs[8] = vec2[8](
        vec2(2,0), vec2(-2,0), vec2(0,2), vec2(0,-2),
        vec2(4,3), vec2(-4,3), vec2(4,-3), vec2(-4,-3)
      );
      for (int i = 0; i < 8; i++) {
        vec3 s = texture(uHdr, vUv + offs[i] * uTexel * 1.4).rgb;
        float lm = max(max(s.r, s.g), s.b);
        bl += s * smoothstep(1.05, 3.2, lm);
      }
      bl /= 8.0;
      vec3 hdr = (c + bl * 0.36) * uExp;
      vec3 outRgb = pow(max(aces(hdr), 0.0), vec3(1.0 / 2.2));
      float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
      outRgb = clamp(outRgb + dither, 0.0, 1.0);
      if (uNight > 0.5) {
        float l = dot(outRgb, vec3(0.299, 0.587, 0.114));
        float s = pow(max(l, 0.0), 0.85) * 0.9;
        outRgb = vec3(s, s * 0.08, s * 0.04);
      }
      outColor = vec4(outRgb, 1.0);
    }
  `;

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // Preset shots matching owner's 4 reference compositions!
  const SHOTS = {
    MW: [
      { id: "disc", labelVi: "Trong mặt đĩa", labelEn: "In the disc", pos: [26.6, 0.34, -4.5], look: [4.0, 0.02, 2.0] },
      { id: "skim", labelVi: "Bay thấp", labelEn: "Low skim", pos: [29.0, 1.65, 11.0], look: [0.0, -0.05, 0.0] },
      { id: "wide", labelVi: "Toàn cảnh", labelEn: "Overview", pos: [0.0, 66.0, 84.0], look: [0.0, 0.0, 0.0] },
      { id: "hii",  labelVi: "Mây hồng H II", labelEn: "H II cloud", pos: [17.8, 0.65, -14.2], look: [10.0, 0.05, -11.5] },
    ],
    M31: [
      { id: "disc", labelVi: "Trong mặt đĩa", labelEn: "In the disc", pos: [28.0, 0.18, 8.0], look: [0.0, 0.0, 0.0] },
      { id: "skim", labelVi: "Bay thấp", labelEn: "Low skim", pos: [35.0, 3.2, 24.0], look: [0.0, 0.0, 0.0] },
      { id: "wide", labelVi: "Toàn cảnh M31", labelEn: "M31 overview", pos: [0.0, 22.0, 82.0], look: [0.0, 0.0, 0.0] },
      { id: "zoom", labelVi: "Cận cảnh sao", labelEn: "Star closeup", pos: [28.0, 1.15, 22.0], look: [31.5, 0.0, 12.0] },
    ],
  };

  function createEngine(T, canvas, opts) {
    const low = !!(opts && opts.low), night = !!(opts && opts.night), reduced = !!(opts && opts.reduced);
    const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", alpha: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.4 : 1.75));
    renderer.autoClear = false;
    renderer.outputEncoding = T.LinearEncoding;

    const cam = new T.PerspectiveCamera(50, 1, 0.01, 400);
    const relCam = new T.PerspectiveCamera(50, 1, 0.01, 400);
    const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new T.PlaneGeometry(2, 2);
    const hasHalf = !!(renderer.capabilities.isWebGL2 && renderer.extensions.get("EXT_color_buffer_float"));

    const planRT = new T.WebGLRenderTarget(1024, 1024, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false, wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping });
    const smallPlan = new T.WebGLRenderTarget(256, 256, { depthBuffer: false });
    let hdrRT = null, volRT = null, expRT = null, curExp = 1.05, curNight = night ? 1 : 0;
    let curGal = "MW", isM31 = 0, fullW = 1280, fullH = 720;

    const bakeScene = new T.Scene(), marchScene = new T.Scene(), starScene = new T.Scene(), compScene = new T.Scene();
    const bakeMat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: QUAD_VERT, fragmentShader: BAKE_FRAG, uniforms: { uIsM31: { value: 0 }, uSeed: { value: 3.1 } }, depthTest: false, depthWrite: false });
    bakeScene.add(new T.Mesh(quadGeo, bakeMat));

    const marchMat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: QUAD_VERT, fragmentShader: MARCH_FRAG, uniforms: { uPlan: { value: planRT.texture }, uCamPos: { value: cam.position }, uCamRot: { value: new T.Matrix3() }, uTanHalfFov: { value: 0.466 }, uAspect: { value: 1.77 }, uSteps: { value: low ? 28 : 56 }, uIsM31: { value: 0 }, uTime: { value: 0 } }, depthTest: false, depthWrite: false });
    marchScene.add(new T.Mesh(quadGeo, marchMat));

    const compMat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: QUAD_VERT, fragmentShader: COMP_FRAG, uniforms: { uHdr: { value: null }, uTexel: { value: new T.Vector2(1 / 1280, 1 / 720) }, uExp: { value: 1.0 }, uNight: { value: curNight } }, depthTest: false, depthWrite: false });
    compScene.add(new T.Mesh(quadGeo, compMat));

    let galStars = null, cellStars = null, expPx = new Uint8Array(16 * 16 * 4);
    const expReadRT = new T.WebGLRenderTarget(16, 16, { depthBuffer: false, minFilter: T.LinearFilter });
    const downScene = new T.Scene();
    const downMat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: QUAD_VERT, fragmentShader: `precision highp float; in vec2 vUv; out vec4 outColor; uniform sampler2D uHdr; void main(){ outColor = vec4(min(texture(uHdr, vUv).rgb, vec3(6.0)), 1.0); }`, uniforms: { uHdr: { value: null } }, depthTest: false, depthWrite: false });
    downScene.add(new T.Mesh(quadGeo, downMat));

    function buildRTs(w, h) {
      if (hdrRT) hdrRT.dispose(); if (volRT) volRT.dispose();
      const rtOpts = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: hasHalf ? T.HalfFloatType : T.UnsignedByteType, depthBuffer: false, stencilBuffer: false };
      hdrRT = new T.WebGLRenderTarget(w, h, rtOpts);
      const vk = low ? 0.5 : 0.72;
      volRT = new T.WebGLRenderTarget(Math.max(160, Math.round(w * vk)), Math.max(90, Math.round(h * vk)), rtOpts);
      compMat.uniforms.uHdr.value = hdrRT.texture;
      compMat.uniforms.uTexel.value.set(1 / w, 1 / h);
      downMat.uniforms.uHdr.value = hdrRT.texture;
    }

    function size(w, h) {
      fullW = Math.max(1, Math.round(w)); fullH = Math.max(1, Math.round(h));
      renderer.setSize(fullW, fullH, false);
      cam.aspect = fullW / fullH; cam.fov = fullH > fullW ? 64 : 50; cam.updateProjectionMatrix();
      buildRTs(fullW, fullH);
    }

    function bakeAndPopulate(galId) {
      curGal = galId === "M31" ? "M31" : "MW";
      isM31 = curGal === "M31" ? 1 : 0;
      bakeMat.uniforms.uIsM31.value = isM31;
      bakeMat.uniforms.uSeed.value = isM31 ? 31.4 : 3.1;
      marchMat.uniforms.uIsM31.value = isM31;

      renderer.setRenderTarget(planRT); renderer.clear(true, false, false); renderer.render(bakeScene, ortho);
      renderer.setRenderTarget(smallPlan); renderer.clear(true, false, false); renderer.render(bakeScene, ortho);
      const field = new Uint8Array(256 * 256 * 4);
      renderer.readRenderTargetPixels(smallPlan, 0, 0, 256, 256, field);
      renderer.setRenderTarget(null);

      // Build importance CDF from baked plan so stars, arms, rings, and H II knots match perfectly!
      const N = 256, cdfOld = new Float64Array(N * N), cdfYng = new Float64Array(N * N);
      // Dynamically aim MW "hii" showcase shot directly at the brightest baked H II peak!
      if (!isM31) {
        let best = 0, bx = 18, bz = -14;
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            const idx = (y * N + x) * 4;
            const wx = (x / N * 2 - 1) * EDGE, wz = (y / N * 2 - 1) * EDGE;
            const r = Math.hypot(wx, wz);
            if (r < 12 || r > 36) continue;
            const score = field[idx + 3] * (0.7 + 0.3 * (field[idx + 1] / 255));
            if (score > best) { best = score; bx = wx; bz = wz; }
          }
        }
        const rr = Math.hypot(bx, bz) || 1;
        const hiiShot = SHOTS.MW.find((s) => s.id === "hii");
        if (hiiShot) {
          hiiShot.pos = [bx + (bx / rr) * 5.8, 0.85, bz + (bz / rr) * 5.8];
          hiiShot.look = [bx, 0.0, bz];
        }
      }
      let sO = 0, sY = 0;
      for (let i = 0; i < N * N; i++) { sO += Math.pow(field[i * 4] / 255, 1.35); sY += Math.pow(field[i * 4 + 1] / 255, 1.45) + 0.35 * (field[i * 4 + 3] / 255); cdfOld[i] = sO; cdfYng[i] = sY; }
      const pick = (cdf, r) => {
        const t = r() * cdf[N * N - 1]; let lo = 0, hi = N * N - 1;
        while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < t) lo = m + 1; else hi = m; }
        return [(((lo % N) + r()) / N * 2 - 1) * EDGE, ((Math.floor(lo / N) + r()) / N * 2 - 1) * EDGE];
      };

      const nTot = low ? 80000 : 380000;
      const pos = new Float32Array(nTot * 3), col = new Float32Array(nTot * 3), mag = new Float32Array(nTot), seed = new Float32Array(nTot);
      const R = rng(isM31 ? 27231 : 27201);
      const gs = () => { let u = 0; while (u < 1e-9) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * R()); };
      const nOld = Math.round(nTot * (isM31 ? 0.56 : 0.48));
      for (let i = 0; i < nTot; i++) {
        const isOld = i < nOld;
        const [x, z] = pick(isOld ? cdfOld : cdfYng, R);
        const rad = Math.hypot(x, z);
        const h = isOld ? (0.45 + 1.35 * Math.exp(-rad / 9.5)) : (0.18 + 0.16 * Math.exp(-rad / 24.0));
        const y = gs() * h;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        // Heavy power-law luminosity distribution (tons of faint stars, sparse bright giants!)
        const m = 0.08 + Math.pow(R(), 6.8) * 14.0;
        mag[i] = m; seed[i] = R();
        const k = R();
        if (isOld) {
          col[i * 3] = 1.0;
          col[i * 3 + 1] = isM31 ? (0.54 + 0.24 * k) : (0.68 + 0.22 * k);
          col[i * 3 + 2] = isM31 ? (0.24 + 0.28 * k) : (0.38 + 0.36 * k);
        } else {
          if (k < 0.08) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.62; col[i * 3 + 2] = 0.38; } // red supergiant
          else { col[i * 3] = 0.56 + 0.38 * k; col[i * 3 + 1] = 0.74 + 0.22 * k; col[i * 3 + 2] = 1.0; }
        }
      }

      if (galStars) { starScene.remove(galStars); galStars.geometry.dispose(); galStars.material.dispose(); }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(pos, 3));
      g.setAttribute("aColor", new T.BufferAttribute(col, 3));
      g.setAttribute("aMag", new T.BufferAttribute(mag, 1));
      g.setAttribute("aSeed", new T.BufferAttribute(seed, 1));
      galStars = new T.Points(g, new T.RawShaderMaterial({
        glslVersion: T.GLSL3, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
        uniforms: { uPlan: { value: planRT.texture }, uCamPos: { value: cam.position }, uPx: { value: fullH }, uTanHalfFov: { value: 0.466 }, uExp: { value: curExp }, uIsM31: { value: isM31 } },
        transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      }));
      galStars.frustumCulled = false;
      starScene.add(galStars);

      // Deterministic near-field cell stars (persistent when flying away and returning!)
      if (!cellStars) {
        const nc = low ? 12000 : 38000, rc = rng(27299);
        const bp = new Float32Array(nc * 3), bs = new Float32Array(nc);
        for (let i = 0; i < nc; i++) { bp[i * 3] = rc(); bp[i * 3 + 1] = rc(); bp[i * 3 + 2] = rc(); bs[i] = rc(); }
        const cg = new T.BufferGeometry();
        cg.setAttribute("position", new T.BufferAttribute(bp, 3));
        cg.setAttribute("aBase", new T.BufferAttribute(bp, 3));
        cg.setAttribute("aSeed", new T.BufferAttribute(bs, 1));
        cellStars = new T.Points(cg, new T.RawShaderMaterial({
          glslVersion: T.GLSL3, vertexShader: CELL_VERT, fragmentShader: STAR_FRAG,
          uniforms: { uPlan: { value: planRT.texture }, uCamPos: { value: cam.position }, uCell: { value: 0.65 }, uGrid: { value: 14.0 }, uPx: { value: fullH }, uExp: { value: curExp }, uIsM31: { value: isM31 } },
          transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
        }));
        cellStars.frustumCulled = false;
        starScene.add(cellStars);
      } else {
        cellStars.material.uniforms.uIsM31.value = isM31;
      }

      return { nGalStars: nTot, nCellStars: low ? 12000 : 38000 };
    }

    const volCopyScene = new T.Scene();
    const volCopyMat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: QUAD_VERT, fragmentShader: `precision highp float; in vec2 vUv; out vec4 outColor; uniform sampler2D uVol; void main(){ outColor = texture(uVol, vUv); }`, uniforms: { uVol: { value: null } }, depthTest: false, depthWrite: false });
    volCopyScene.add(new T.Mesh(quadGeo, volCopyMat));

    const tmpM3 = new T.Matrix3();
    let frameCount = 0;
    function render(pos, quat, timeSec) {
      if (!hdrRT || !volRT) return;
      cam.position.copy(pos); cam.quaternion.copy(quat); cam.updateMatrixWorld(true);
      tmpM3.setFromMatrix4(cam.matrixWorld);

      // 1) Volumetric dust + H II + bulge at volRT
      marchMat.uniforms.uCamRot.value.copy(tmpM3);
      marchMat.uniforms.uTanHalfFov.value = Math.tan(T.MathUtils.degToRad(cam.fov * 0.5));
      marchMat.uniforms.uAspect.value = cam.aspect;
      marchMat.uniforms.uTime.value = reduced ? 0 : timeSec;
      renderer.setRenderTarget(volRT); renderer.clear(true, false, false); renderer.render(marchScene, ortho);

      // 2) Copy volume to hdrRT then add dust-occluded stars relative to camera!
      renderer.setRenderTarget(hdrRT); renderer.clear(true, false, false);
      volCopyMat.uniforms.uVol.value = volRT.texture;
      renderer.render(volCopyScene, ortho);

      relCam.fov = cam.fov; relCam.aspect = cam.aspect; relCam.updateProjectionMatrix();
      relCam.position.set(0, 0, 0); relCam.quaternion.copy(quat); relCam.updateMatrixWorld(true);
      if (galStars) { galStars.material.uniforms.uPx.value = fullH; galStars.material.uniforms.uExp.value = curExp; }
      if (cellStars) { cellStars.material.uniforms.uPx.value = fullH; cellStars.material.uniforms.uExp.value = curExp; }
      renderer.render(starScene, relCam);

      // 3) Smooth adaptive exposure sampled every 4 frames (prevents whiteout inside core!)
      if (frameCount % 4 === 0) {
        renderer.setRenderTarget(expReadRT); renderer.render(downScene, ortho);
        renderer.readRenderTargetPixels(expReadRT, 0, 0, 16, 16, expPx);
        let sum = 0;
        for (let i = 0; i < 256; i++) sum += 0.2126 * expPx[i * 4] + 0.7152 * expPx[i * 4 + 1] + 0.0722 * expPx[i * 4 + 2];
        const avg = Math.max(0.015, (sum / 256) / 255);
        const tgtExp = Math.max(0.22, Math.min(0.95, 0.095 / avg));
        curExp += (tgtExp - curExp) * (frameCount < 4 ? 1.0 : 0.14);
      }

      // 4) ACES composite + selective bloom -> screen
      renderer.setRenderTarget(null);
      compMat.uniforms.uExp.value = curExp;
      compMat.uniforms.uNight.value = curNight;
      renderer.render(compScene, ortho);
      frameCount++;
    }

    function buildAutopilot(galId) {
      const V = (x, y, z) => new T.Vector3(x, y, z);
      if (galId === "M31") {
        return new T.CatmullRomCurve3([
          V(0, 26, 88), V(22, 14, 52), V(34, 4.0, 24), V(28, 0.4, 8),
          V(14, 0.6, -24), V(-18, 2.2, -32), V(-34, 12, -8), V(-24, 24, 48),
        ], true, "centripetal");
      }
      // Milky Way: overview -> low skim -> dust lane glide -> through pink H II -> cluster pause
      return new T.CatmullRomCurve3([
        V(0, 46, 58), V(26, 18, 30), V(30, 2.6, 12), V(27, 0.25, -4),
        V(18, 0.55, -14), V(9, 0.35, -12), V(-8, 1.4, -22), V(-26, 14, 12),
      ], true, "centripetal");
    }

    return {
      cam, SHOTS, size, bakeAndPopulate, render, buildAutopilot,
      setNight: (on) => { curNight = on ? 1 : 0; },
      get exposure() { return curExp; },
      get galaxy() { return curGal; },
      dispose: () => {
        planRT.dispose(); smallPlan.dispose(); expReadRT.dispose();
        if (hdrRT) hdrRT.dispose(); if (volRT) volRT.dispose(); quadGeo.dispose();
        if (galStars) { galStars.geometry.dispose(); galStars.material.dispose(); }
        if (cellStars) { cellStars.geometry.dispose(); cellStars.material.dispose(); }
        renderer.dispose();
      },
    };
  }

  global.SkyGalaxyDive = { createEngine, SHOTS, EDGE, SLAB };
})(typeof window !== "undefined" ? window : globalThis);
