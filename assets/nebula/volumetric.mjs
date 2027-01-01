/* SKY-257: Shared true 3D volumetric nebula raymarcher (SVL1 format).
   Used by main sky Soi 3D (assets/dso-render.js), fly-in viewer (assets/nebula/nebula.js),
   and Starflight universe (assets/starflight/universe.mjs).
   Pure parser parseSVL1() runs in Node without DOM or Three.js.
   NO photograph is pasted onto any surface; all light & dust extinction come from the 3D volume. */
(function (global) {
  "use strict";

  const VOL_IDS = new Set(["M16", "M42", "M1", "NGC7293", "NGC3372", "M20"]);

  function parseSVL1(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes.byteLength < 32) throw new Error("SVL1: file too small");
    const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    if (magic !== "SVL1") throw new Error("SVL1: bad magic " + magic);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const version = dv.getUint32(4, true);
    if (version !== 1) throw new Error("SVL1: unsupported version " + version);
    const nx = dv.getUint16(8, true);
    const ny = dv.getUint16(10, true);
    const nz = dv.getUint16(12, true);
    const halfX = dv.getFloat32(14, true);
    const halfY = dv.getFloat32(18, true);
    const halfZ = dv.getFloat32(22, true);
    const nStars = dv.getUint16(26, true);
    const jsonLen = dv.getUint16(28, true);
    const headEnd = 32 + jsonLen;
    if (headEnd > bytes.byteLength) throw new Error("SVL1: truncated header");
    const metaText = new TextDecoder().decode(bytes.subarray(32, headEnd)).replace(/\0+$/, "");
    const meta = jsonLen > 0 ? JSON.parse(metaText) : {};
    const expected = nx * ny * nz * 4;
    if (headEnd + expected > bytes.byteLength) {
      throw new Error(`SVL1: truncated voxels (need ${expected}, got ${bytes.byteLength - headEnd})`);
    }
    const voxels = bytes.subarray(headEnd, headEnd + expected);
    return {
      version,
      nx, ny, nz,
      halfX, halfY, halfZ,
      nStars,
      meta,
      voxels,
    };
  }

  function hasVolume(id) {
    return VOL_IDS.has(String(id || "").toUpperCase());
  }

  function makeVolumeTexture(THREE, svl) {
    // Three.js r149 Data3DTexture: linear trilinear sampling, clamped edges (zero wrap seams)
    const tex = new THREE.Data3DTexture(svl.voxels, svl.nx, svl.ny, svl.nz);
    tex.format = THREE.RGBAFormat;
    tex.type = THREE.UnsignedByteType;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.wrapR = THREE.ClampToEdgeWrapping;
    tex.unpackAlignment = 1;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  const VOL_VERT = `
    precision highp float;
    uniform mat4 modelMatrix;
    uniform mat4 viewMatrix;
    uniform mat4 projectionMatrix;
    in vec3 position;
    out vec3 vLocal;
    out vec3 vWorld;
    void main() {
      vLocal = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  // WebGL2 GLSL3 volumetric raymarcher: Beer-Lambert dust extinction, interleaved gradient jitter,
  // multi-scale procedural micro-wisp detail up close (fades with distance), ACES Filmic curve.
  const VOL_FRAG = `
    precision highp float;
    precision highp sampler3D;

    in vec3 vLocal;
    in vec3 vWorld;
    out vec4 outColor;

    uniform sampler3D uVol;
    uniform vec3 uHalf;
    uniform vec3 uCamLocal;
    uniform float uGain;
    uniform float uThick;
    uniform float uJit;
    uniform float uTime;
    uniform int uSteps;
    uniform float uDetail;
    uniform float uNightVision;
    uniform float uLinearOut;

    float ign(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }

    // Crisp filamentary FBM for close-up micro-detail inside dense gas
    float h31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.zyx + 31.32);
      return fract((p.x + p.y) * p.z);
    }

    float vnoise3(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float n000 = h31(i);
      float n100 = h31(i + vec3(1.0, 0.0, 0.0));
      float n010 = h31(i + vec3(0.0, 1.0, 0.0));
      float n110 = h31(i + vec3(1.0, 1.0, 0.0));
      float n001 = h31(i + vec3(0.0, 0.0, 1.0));
      float n101 = h31(i + vec3(1.0, 0.0, 1.0));
      float n011 = h31(i + vec3(0.0, 1.0, 1.0));
      float n111 = h31(i + vec3(1.0, 1.0, 1.0));
      return mix(
        mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
        mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
        f.z
      );
    }

    vec3 saturate(vec3 c, float s) {
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      return max(vec3(0.0), mix(vec3(l), c, s));
    }

    // Multi-octave domain-warped ridged FBM for razor-sharp close-up filaments
    float ridgedFbm(vec3 p) {
      float w = vnoise3(p * 0.65);
      vec3 q = p + vec3(w - 0.5) * 0.9;
      float r1 = 1.0 - abs(vnoise3(q * 1.0) * 2.0 - 1.0);
      float r2 = 1.0 - abs(vnoise3(q * 2.15 + 3.7) * 2.0 - 1.0);
      float r3 = 1.0 - abs(vnoise3(q * 4.4 + 7.3) * 2.0 - 1.0);
      return r1 * r1 * 0.52 + r2 * r2 * 0.31 + r3 * r3 * 0.17;
    }

    void main() {
      vec3 ro = uCamLocal;
      vec3 rd = normalize(vLocal - uCamLocal);
      vec3 invD = 1.0 / (rd + vec3(1e-6));
      vec3 tMin = (-uHalf - ro) * invD;
      vec3 tMax = ( uHalf - ro) * invD;
      vec3 t1v = min(tMin, tMax);
      vec3 t2v = max(tMin, tMax);
      float t0 = max(max(t1v.x, t1v.y), max(t1v.z, 0.0));
      float t1 = min(t2v.x, min(t2v.y, t2v.z));
      if (t1 <= t0) discard;

      float span = t1 - t0;
      float camInside = step(t0, 0.02);
      // Higher step count up close or on desktop prevents screen-door crosshatch stippling
      int totalSteps = int(min(112.0, float(uSteps) + camInside * 20.0));
      // Subtle low-amplitude jitter breaks banding WITHOUT printing diagonal crosshatch on dense shells
      float jit = 0.5 + (ign(gl_FragCoord.xy) - 0.5) * 0.65;
      float dtBase = span / float(totalSteps);

      vec3 accum = vec3(0.0);
      float trans = 1.0;

      for (int i = 0; i < 112; i++) {
        if (i >= totalSteps) break;
        float u = (float(i) + jit) / float(totalSteps);
        float t = t0 + mix(u, u * u, camInside * 0.38) * span;
        float w = mix(1.0, 2.0 * u, camInside * 0.38) * dtBase;
        vec3 p = ro + rd * t;
        vec3 np = p / uHalf;
        // Soft outer box margin ONLY (perturbed by low-freq noise) — never clips emitting gas into an egg!
        vec3 ab = abs(np);
        float mBox = max(ab.x, max(ab.y, ab.z));
        if (mBox > 0.995) continue;
        float boxFade = 1.0 - smoothstep(0.88, 0.995, mBox);

        vec3 uvw = np * 0.5 + 0.5;
        vec4 s = texture(uVol, uvw);

        float densRaw = s.a;
        vec3 emRaw = s.rgb;
        if (densRaw < 0.012 && max(emRaw.r, max(emRaw.g, emRaw.b)) < 0.012) continue;

        // Decode square-root stored values back to linear physical quantities
        vec3 emit = emRaw * emRaw * uGain;
        float dens = densRaw * densRaw * uThick;

        // Soft noise gate kills ultra-low quantization haze in deep black sky
        float ePeak = max(emit.r, max(emit.g, emit.b));
        float gate = smoothstep(0.004, 0.024, ePeak + dens * 0.018);
        emit *= gate;
        dens *= gate;

        // Crisp 3-octave domain-warped ridged FBM revealed smoothly when zooming/flying inside
        float closeK = uDetail * smoothstep(3.6, 0.45, t);
        if (closeK > 0.01) {
          float rf = ridgedFbm(p * 6.2);
          float micro = vnoise3(p * 19.0 + rf * 1.4);
          // Carve genuine voids & crisp glowing ionization ridges up close!
          float carve = smoothstep(0.14, 0.72, rf * 0.78 + micro * 0.22);
          float ridgeBoost = 0.55 + 1.15 * pow(rf, 1.35);
          emit *= mix(1.0, ridgeBoost, closeK * 0.82);
          dens *= mix(1.0, 0.45 + 1.05 * carve, closeK * 0.72);
        }

        emit *= boxFade;
        dens *= boxFade;

        // Physically consistent Beer-Lambert absorption + premultiplied emission accumulation
        float ext = 1.0 - exp(-dens * w);
        accum += trans * emit * w;
        trans *= (1.0 - ext);
        if (trans < 0.012) break;
      }

      // accum is ALREADY premultiplied by transmittance! Do NOT square dim filaments by alpha!
      vec3 c = max(accum, vec3(0.0));
      if (uNightVision > 0.5) {
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = vec3(l * 1.18, l * 0.10, l * 0.10);
      }
      float dustA = clamp(1.0 - trans, 0.0, 1.0);
      if (uLinearOut > 0.5) {
        // Linear HDR mode for FilmKit / Starflight pipeline — vivid luminous filaments, zero 0.55 crush!
        c = saturate(c * 1.18, 1.24);
        float lp = max(c.r, max(c.g, c.b));
        float la = clamp(max(dustA * smoothstep(0.04, 0.26, dustA), smoothstep(0.010, 0.24, lp) * 0.88), 0.0, 1.0);
        if (la < 0.004 && lp < 0.003) discard;
        outColor = vec4(c, la);
        return;
      }
      c = c / (1.0 + c * 0.52);
      c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
      c = saturate(c, 1.26);
      float peak = max(c.r, max(c.g, c.b));
      float alpha = clamp(max(dustA * smoothstep(0.04, 0.28, dustA), smoothstep(0.008, 0.20, peak) * 0.90), 0.0, 1.0);
      if (alpha < 0.004 && peak < 0.003) discard;
      // Premultiplied sRGB output (alpha = opacity blocking background stars; rgb = accumulated light)
      outColor = vec4(pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)), alpha);
    }
  `;

  // Embedded 3D stars raymarched through the SAME dust volume for true occlusion & reddening!
  const STAR_VERT = `
    precision highp float;
    precision highp sampler3D;
    in vec3 position;
    in vec4 aColorBright;
    uniform mat4 modelViewMatrix;
    uniform mat4 projectionMatrix;
    uniform sampler3D uVol;
    uniform vec3 uHalf;
    uniform vec3 uCamLocal;
    uniform float uThick;
    uniform float uPx;
    out vec3 vCol;
    out float vBig;
    void main() {
      vec3 toCam = uCamLocal - position;
      float dist = length(toCam);
      vec3 dir = toCam / max(dist, 1e-4);
      // 16-step Beer-Lambert dust extinction from star toward camera
      float tau = 0.0;
      float stepLen = min(dist, length(uHalf) * 2.0) / 16.0;
      for (int i = 0; i < 16; i++) {
        vec3 p = position + dir * ((float(i) + 0.5) * stepLen);
        if (all(lessThan(abs(p), uHalf))) {
          float a = texture(uVol, (p / uHalf) * 0.5 + 0.5).a;
          tau += a * a * uThick * stepLen;
        }
      }
      // Realistic dust dimming + slight warm interstellar reddening behind dense pillars!
      vec3 ext = exp(-tau * vec3(0.85, 1.18, 1.60));
      float bright = aColorBright.a;
      vBig = smoothstep(1.75, 2.35, bright);
      vCol = aColorBright.rgb * ext * (0.68 + bright * 0.78);

      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float sz = uPx * (0.0032 + 0.0052 * sqrt(bright)) * mix(1.0, 3.8, vBig) * (3.0 / max(length(mv.xyz), 0.65));
      gl_PointSize = clamp(sz, 1.8, mix(11.0, 46.0, vBig));
    }
  `;

  const STAR_FRAG = `
    precision highp float;
    uniform float uNightVision;
    in vec3 vCol;
    in float vBig;
    out vec4 outColor;
    void main() {
      vec2 uv = gl_PointCoord * 2.0 - 1.0;
      float r = length(uv);
      if (r > 1.0) discard;
      float core = exp(-r * r * mix(22.0, 68.0, vBig)) * 1.45;
      float halo = pow(1.0 - r, 4.0) * 0.18 / (r + 0.08);
      vec2 aq = abs(uv);
      // JWST-inspired razor-thin 6-point diffraction spikes ONLY on the rarest bright OB stars
      vec2 q2 = vec2(uv.x * 0.5 - uv.y * 0.8660254, uv.x * 0.8660254 + uv.y * 0.5);
      vec2 q3 = vec2(uv.x * 0.5 + uv.y * 0.8660254, -uv.x * 0.8660254 + uv.y * 0.5);
      float s1 = exp(-aq.y * 85.0) * pow(max(0.0, 1.0 - aq.x), 3.0);
      float s2 = exp(-abs(q2.y) * 85.0) * pow(max(0.0, 1.0 - abs(q2.x)), 3.0);
      float s3 = exp(-abs(q3.y) * 85.0) * pow(max(0.0, 1.0 - abs(q3.x)), 3.0);
      float spike = vBig * (s1 + 0.72 * s2 + 0.72 * s3) * 0.52;
      float a = core + halo + spike;
      vec3 k = mix(vCol, vec3(max(vCol.r, max(vCol.g, vCol.b)) * 1.08), exp(-r * r * 42.0) * 0.65);
      vec3 outC = k * a;
      if (uNightVision > 0.5) {
        float l = dot(outC, vec3(0.299, 0.587, 0.114));
        outC = vec3(l * 1.15, l * 0.10, l * 0.10);
      }
      outColor = vec4(outC, clamp(a, 0.0, 1.0));
    }
  `;

  function createVolumeObject(THREE, svl, opts) {
    const o = opts || {};
    const group = new THREE.Group();
    const tex = makeVolumeTexture(THREE, svl);
    const meta = svl.meta || {};
    const half = new THREE.Vector3(svl.halfX, svl.halfY, svl.halfZ);
    const gain = o.gain != null ? o.gain : (meta.gain != null ? meta.gain : 4.2);
    const thick = o.thick != null ? o.thick : (meta.thick != null ? meta.thick : 5.5);
    const steps = o.steps != null ? o.steps : (o.low ? 56 : 96);

    const boxGeo = new THREE.BoxGeometry(svl.halfX * 2, svl.halfY * 2, svl.halfZ * 2);
    const volMat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.BackSide,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uVol: { value: tex },
        uHalf: { value: half.clone() },
        uCamLocal: { value: new THREE.Vector3(0, 0, 3.5) },
        uGain: { value: gain },
        uThick: { value: thick },
        uJit: { value: 0 },
        uTime: { value: 0 },
        uSteps: { value: steps },
        uDetail: { value: o.detail != null ? o.detail : 1.0 },
        uNightVision: { value: 0 },
        uLinearOut: { value: o.linearOut ? 1.0 : 0.0 },
      },
      vertexShader: VOL_VERT,
      fragmentShader: VOL_FRAG,
    });
    const volMesh = new THREE.Mesh(boxGeo, volMat);
    volMesh.renderOrder = 1;
    group.add(volMesh);

    // Embedded 3D stars occluded accurately by dust
    const starsList = Array.isArray(meta.stars) ? meta.stars : [];
    let starMesh = null;
    if (starsList.length) {
      const N = starsList.length;
      const pos = new Float32Array(N * 3);
      const col = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) {
        const s = starsList[i];
        pos[i * 3 + 0] = s.p[0];
        pos[i * 3 + 1] = s.p[1];
        pos[i * 3 + 2] = s.p[2];
        col[i * 4 + 0] = s.c[0];
        col[i * 4 + 1] = s.c[1];
        col[i * 4 + 2] = s.c[2];
        col[i * 4 + 3] = s.b;
      }
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      sGeo.setAttribute("aColorBright", new THREE.BufferAttribute(col, 4));
      const sMat = new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uVol: { value: tex },
          uHalf: { value: half.clone() },
          uCamLocal: { value: new THREE.Vector3(0, 0, 3.5) },
          uThick: { value: thick },
          uPx: { value: o.pxHeight || 768 },
          uNightVision: { value: 0 },
        },
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
      });
      starMesh = new THREE.Points(sGeo, sMat);
      starMesh.renderOrder = 2;
      starMesh.frustumCulled = false;
      group.add(starMesh);
    }

    const invM = new THREE.Matrix4();
    const camLocal = new THREE.Vector3();
    let frameN = 0;

    function update(camera, t, pxHeight, nightVis) {
      group.updateWorldMatrix(true, false);
      invM.copy(group.matrixWorld).invert();
      camLocal.copy(camera.position).applyMatrix4(invM);
      volMat.uniforms.uCamLocal.value.copy(camLocal);
      volMat.uniforms.uTime.value = t || 0;
      volMat.uniforms.uJit.value = 0;
      volMat.uniforms.uNightVision.value = nightVis ? 1.0 : 0.0;
      if (starMesh) {
        starMesh.material.uniforms.uCamLocal.value.copy(camLocal);
        starMesh.material.uniforms.uNightVision.value = nightVis ? 1.0 : 0.0;
        if (pxHeight) starMesh.material.uniforms.uPx.value = pxHeight;
      }
    }

    function setSteps(n) {
      volMat.uniforms.uSteps.value = Math.max(20, Math.min(112, n | 0));
    }

    function dispose() {
      tex.dispose();
      boxGeo.dispose();
      volMat.dispose();
      if (starMesh) {
        starMesh.geometry.dispose();
        starMesh.material.dispose();
      }
    }

    return { group, volMesh, starMesh, meta, half, update, setSteps, dispose };
  }

  async function loadVolume(id, { base = "./assets/nebula/", low = false } = {}) {
    const key = String(id || "").toUpperCase();
    const tryUrls = low ? [`${base}${key}-lo.vol`, `${base}${key}.vol`] : [`${base}${key}.vol`];
    for (const url of tryUrls) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        return parseSVL1(buf);
      } catch (_) { /* try fallback */ }
    }
    throw new Error("Missing SVL1 volume for " + key);
  }

  const api = { VOL_IDS, hasVolume, parseSVL1, loadVolume, createVolumeObject };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyNebulaVol = api;
})(typeof window !== "undefined" ? window : globalThis);
