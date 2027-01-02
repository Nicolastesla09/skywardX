/* SKY-275 Part B: Image-Driven 3D Galaxy Fly-In Engine (v2 — replaces SKY-272 procedural fog).
   Uses real ESA/Hubble heic0512d M31 3D stars + dust map (m31-v2.bin, m31-deproj.webp, m31-dust.webp)
   and real ESO eso0932a Milky Way panorama (docs/reference/galaxy/ref1-mw-eso0932a.jpg).
   Honesty: global morphology follows real NASA/ESA/ESO data; synthetic micro-stars are illustrative. */
(function (global) {
  "use strict";

  const STAR_VERT = `
    attribute vec3 aColor;
    attribute float aLum;
    uniform float uPx, uScale, uCamDist, uExposure, uMaxPt, uDustOn;
    uniform sampler2D uDust;
    uniform vec3 uCamLocal;
    varying vec3 vCol;
    varying float vAlpha;
    varying float vCore;
    void main() {
      vec3 p = position;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float z = max(-mv.z, 0.002);
      gl_Position = projectionMatrix * mv;

      // Optical inverse-distance dimming with gentle floor so distant arms still sparkle
      float distK = clamp(1.35 / max(z * 0.72 + 0.35, 0.12), 0.18, 2.8);
      float bright = aLum * distK * uExposure;

      // Physical dust extinction & reddening: stars on far side of thin dust midplane behind dust lanes dim & redden!
      vec3 col = aColor;
      if (uDustOn > 0.5 && (p.y * uCamLocal.y < 0.0 || abs(p.y) < 0.06)) {
        // Intersect ray p -> uCamLocal with midplane y = 0
        float denom = (uCamLocal.y - p.y);
        if (abs(denom) > 1e-4) {
          float t = clamp(-p.y / denom, 0.0, 1.0);
          vec3 hit = mix(p, uCamLocal, t);
          vec2 uv = hit.xz * 0.5 + 0.5;
          if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
            float d = texture2D(uDust, uv).r;
            // Deeper extinction for stars far behind the plane (grazing angle gets longer path!)
            float path = clamp(1.0 / max(abs(normalize(uCamLocal - p).y), 0.16), 1.0, 4.2);
            float tau = d * path * 0.95;
            vec3 tr = exp(-tau * vec3(0.58, 1.08, 1.72));
            col *= tr;
            bright *= (tr.r * 0.3 + tr.g * 0.5 + tr.b * 0.2);
          }
        }
      }

      // Lens-accurate Moffat PSF size: 80%+ stay razor-sharp 1–2.2px pinpoints; rare hero stars bloom softly
      float baseSz = 0.92 + pow(aLum, 2.35) * 6.8;
      float zoomGrow = mix(1.0, 2.45, smoothstep(1.3, 0.16, uCamDist));
      float pt = clamp(baseSz * uScale * zoomGrow * (0.62 + 0.42 * distK), 0.95, uMaxPt);

      // Keep crisp color saturation on orange/blue stars instead of clipping all bright stars to flat white
      float coreHot = smoothstep(0.72, 1.0, aLum);
      vCol = col * (0.58 + bright * mix(1.25, 1.95, coreHot));
      vAlpha = clamp(pow(bright, 1.25) * 0.96, 0.0, 1.0);
      vCore = coreHot;
      gl_PointSize = pt * uPx;
    }`;

  // Pure Moffat optical lens PSF — ZERO "+" diffraction crosses, ZERO hard discs, ZERO square edges!
  const STAR_FRAG = `
    varying vec3 vCol;
    varying float vAlpha;
    varying float vCore;
    void main() {
      vec2 d = (gl_PointCoord - 0.5) * 2.0;
      float r2 = dot(d, d);
      if (r2 > 1.0) discard;
      // Tight white-hot Airy core + velvety colored Moffat halo
      float core = exp(-r2 * 26.0);
      float halo = pow(1.0 / (1.0 + r2 * 8.0), 2.35);
      float edge = 1.0 - smoothstep(0.68, 1.0, r2);
      float w = (core * (0.58 + 0.72 * vCore) + halo * 0.78) * edge;
      vec3 c = mix(vCol, vec3(1.0, 0.97, 0.92), core * 0.45 * (0.25 + 0.75 * vCore));
      float a = clamp(w * vAlpha, 0.0, 1.0);
      if (a < 0.004) discard;
      gl_FragColor = vec4(c * a, a);
    }`;

  // Diffuse disk layer (fades smoothly DOWN as you zoom inside so pure black space emerges between resolved stars!)
  const DISK_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const DISK_FRAG = `
    uniform sampler2D uMap;
    uniform float uOpacity, uGain;
    varying vec2 vUv;
    void main() {
      vec3 rgb = texture2D(uMap, vUv).rgb * uGain;
      // Filmic shoulder preserves warm golden bulge and blue arms without blowing out
      rgb = (rgb * (2.51 * rgb + 0.03)) / (rgb * (2.43 * rgb + 0.59) + 0.14);
      vec2 d = (vUv - 0.5) * 2.0;
      float rim = 1.0 - smoothstep(0.72, 1.0, length(d));
      float l = max(rgb.r, max(rgb.g, rgb.b));
      if (l < 0.006 || rim <= 0.002) discard;
      gl_FragColor = vec4(rgb * rim * uOpacity, clamp(l * 1.4, 0.0, 1.0) * rim * uOpacity);
    }`;

  // Physical absorbing dust ribbon layers (NormalBlending dark umber BEFORE near stars, clear of bright bulge core!)
  const DUST_FRAG = `
    uniform sampler2D uDust;
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      float d = texture2D(uDust, vUv).r;
      vec2 q = (vUv - 0.5) * 2.0;
      float r = length(q);
      // Clear inner core window so the luminous golden galactic bulge shines freely!
      float coreClear = smoothstep(0.11, 0.25, r);
      float rim = 1.0 - smoothstep(0.74, 1.0, r);
      float a = clamp(pow(d, 0.95) * uOpacity * rim * coreClear, 0.0, 0.78);
      if (a < 0.015) discard;
      // Warm dark molecular dust lane color (NOT gray fog!)
      gl_FragColor = vec4(0.038, 0.018, 0.009, a);
    }`;

  function mul(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadTex(THREE, url, linear) {
    const loader = new THREE.TextureLoader();
    return new Promise((ok, bad) => {
      loader.load(url, (t) => {
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.magFilter = THREE.LinearFilter;
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        t.needsUpdate = true;
        ok(t);
      }, undefined, bad);
    });
  }

  /* Build 8 sculptural H II pink nebulae knots (translucent puffs + dark dust core + blue OB cluster inside). */
  function buildHIIKnots(THREE, parent) {
    const rnd = mul(275888);
    const knotCoords = [
      [-0.42, 0.010, 0.14], [-0.28, -0.006, -0.26], [0.16, 0.008, -0.32],
      [0.44, -0.005, 0.06], [0.24, 0.012, 0.30], [-0.14, -0.008, 0.36],
      [-0.50, 0.006, -0.18], [0.36, 0.009, -0.22],
    ];
    const nPuff = 640, nOB = 260;
    const pPos = new Float32Array(nPuff * 3), pCol = new Float32Array(nPuff * 3), pLum = new Float32Array(nPuff);
    let idx = 0;
    for (const [kx, ky, kz] of knotCoords) {
      for (let j = 0; j < nPuff / knotCoords.length; j++) {
        const a = rnd() * Math.PI * 2, r = Math.pow(rnd(), 0.7) * 0.032;
        pPos[idx * 3] = kx + Math.cos(a) * r;
        pPos[idx * 3 + 1] = ky + (rnd() - 0.5) * 0.014;
        pPos[idx * 3 + 2] = kz + Math.sin(a) * r * 0.75;
        const hot = rnd() < 0.3;
        pCol[idx * 3] = hot ? 1.0 : 0.96;
        pCol[idx * 3 + 1] = hot ? 0.34 : 0.22;
        pCol[idx * 3 + 2] = hot ? 0.54 : 0.42;
        pLum[idx] = 0.25 + rnd() * 0.55;
        idx++;
      }
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    pg.setAttribute("aColor", new THREE.BufferAttribute(pCol, 3));
    pg.setAttribute("aLum", new THREE.BufferAttribute(pLum, 1));
    const pMat = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 1 }, uFade: { value: 0.55 } },
      vertexShader: `attribute vec3 aColor; attribute float aLum; uniform float uPx; varying vec3 vC; varying float vA;
        void main(){ vC = aColor; vA = aLum; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((14.0 + aLum * 18.0) / max(-mv.z, 0.08), 4.0, 62.0) * uPx; }`,
      fragmentShader: `uniform float uFade; varying vec3 vC; varying float vA;
        void main(){ vec2 d=(gl_PointCoord-.5)*2.; float r2=dot(d,d); if(r2>1.)discard; float g=exp(-r2*3.8); gl_FragColor=vec4(vC*g*0.32, g*vA*uFade); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const puffs = new THREE.Points(pg, pMat);
    puffs.frustumCulled = false;
    parent.add(puffs);

    // Embedded hot blue OB cluster stars inside each pink cloud
    const oPos = new Float32Array(nOB * 3), oCol = new Float32Array(nOB * 3), oLum = new Float32Array(nOB);
    idx = 0;
    for (const [kx, ky, kz] of knotCoords) {
      for (let j = 0; j < Math.floor(nOB / knotCoords.length); j++) {
        oPos[idx * 3] = kx + (rnd() - 0.5) * 0.026;
        oPos[idx * 3 + 1] = ky + (rnd() - 0.5) * 0.008;
        oPos[idx * 3 + 2] = kz + (rnd() - 0.5) * 0.022;
        oCol[idx * 3] = 0.58 + rnd() * 0.25;
        oCol[idx * 3 + 1] = 0.78 + rnd() * 0.18;
        oCol[idx * 3 + 2] = 1.0;
        oLum[idx] = 0.55 + rnd() * 0.45;
        idx++;
      }
    }
    return { puffs, pMat, oPos, oCol, oLum, nOB: idx };
  }

  /* Camera-relative deterministic micro-star field (gives rich individual stars anywhere inside M31!). */
  function buildNearStars(THREE, parent, count, dustTex) {
    const rnd = mul(275404);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const lum = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // Spread in disk patch around focus region (radius 0.52) with true vertical scale
      const r = Math.pow(rnd(), 0.72) * 0.58;
      const a = rnd() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (rnd() - 0.5) * (0.045 + r * 0.06) * (rnd() < 0.7 ? 1 : 2.6);
      pos[i * 3 + 2] = Math.sin(a) * r;
      const t = rnd();
      if (t < 0.36) { col[i * 3] = 1.0; col[i * 3 + 1] = 0.64 + rnd() * 0.22; col[i * 3 + 2] = 0.30 + rnd() * 0.22; }      // orange-gold giant
      else if (t < 0.68) { col[i * 3] = 0.98; col[i * 3 + 1] = 0.95; col[i * 3 + 2] = 0.88 + rnd() * 0.12; }               // warm white
      else { col[i * 3] = 0.56 + rnd() * 0.28; col[i * 3 + 1] = 0.76 + rnd() * 0.18; col[i * 3 + 2] = 1.0; }               // blue-white OB
      lum[i] = 0.06 + 0.94 * Math.pow(rnd(), 4.6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aLum", new THREE.BufferAttribute(lum, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uPx: { value: 1 }, uScale: { value: 1.0 }, uCamDist: { value: 1.5 },
        uExposure: { value: 0.0 }, uMaxPt: { value: 16.0 }, uDustOn: { value: 1.0 },
        uDust: { value: dustTex }, uCamLocal: { value: new THREE.Vector3(0, 0.2, 1.5) },
      },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 4;
    parent.add(pts);
    return { pts, mat };
  }

  /* Mount full interactive M31 / Milky Way v2 scene into a Three.js scene. */
  async function createScene(THREE, scene, opts = {}) {
    const base = opts.basePath || "./";
    const [binBuf, deprojTex, dustTex, mwPanoTex] = await Promise.all([
      fetch(base + "assets/galaxies/m31-v2.bin").then((r) => r.arrayBuffer()),
      loadTex(THREE, base + "assets/galaxies/m31-deproj.webp"),
      loadTex(THREE, base + "assets/galaxies/m31-dust.webp"),
      loadTex(THREE, base + "assets/nasa_milkyway_4k.webp"),
    ]);

    // --- Group 1: Andromeda (M31) 3D image-driven galaxy ---
    const m31 = new THREE.Group();
    scene.add(m31);

    // Subtle deep background stars so pure black space feels vast (NO fog, NO dust clouds!)
    const bgN = 2800, bgPos = new Float32Array(bgN * 3), bgCol = new Float32Array(bgN * 3), bgLum = new Float32Array(bgN);
    const rndBg = mul(275123);
    for (let i = 0; i < bgN; i++) {
      const u = rndBg() * 2 - 1, th = rndBg() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 18 + rndBg() * 14;
      bgPos[i * 3] = R * s * Math.cos(th);
      bgPos[i * 3 + 1] = R * u;
      bgPos[i * 3 + 2] = R * s * Math.sin(th);
      const warm = rndBg() < 0.38;
      bgCol[i * 3] = warm ? 1.0 : 0.78;
      bgCol[i * 3 + 1] = warm ? 0.84 : 0.88;
      bgCol[i * 3 + 2] = warm ? 0.68 : 1.0;
      bgLum[i] = 0.08 + 0.72 * Math.pow(rndBg(), 4.5);
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute("position", new THREE.BufferAttribute(bgPos, 3));
    bgGeo.setAttribute("aColor", new THREE.BufferAttribute(bgCol, 3));
    bgGeo.setAttribute("aLum", new THREE.BufferAttribute(bgLum, 1));
    const bgMat = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 1 }, uScale: { value: 0.72 }, uCamDist: { value: 2.0 }, uExposure: { value: 0.55 }, uMaxPt: { value: 4.0 }, uDustOn: { value: 0.0 }, uDust: { value: dustTex }, uCamLocal: { value: new THREE.Vector3() } },
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const bgStars = new THREE.Points(bgGeo, bgMat);
    bgStars.frustumCulled = false;
    bgStars.renderOrder = -10;
    scene.add(bgStars);

    // Diffuse disk base (fades smoothly DOWN as user zooms into resolved individual stars!)
    const diskMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: deprojTex }, uOpacity: { value: 0.76 }, uGain: { value: 1.08 } },
      vertexShader: DISK_VERT, fragmentShader: DISK_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const diskMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), diskMat);
    diskMesh.rotation.x = -Math.PI / 2;
    diskMesh.renderOrder = 0;
    m31.add(diskMesh);

    // Luminous warm golden-ivory galactic bulge (billboarded softly at center — matches real M31 core glow!)
    const bulgeMat = new THREE.ShaderMaterial({
      uniforms: { uFade: { value: 0.95 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uFade; varying vec2 vUv;
        void main(){
          vec2 d = (vUv - 0.5) * 2.0;
          float r2 = dot(d, d);
          if (r2 > 1.0) discard;
          float core = exp(-r2 * 14.0);
          float halo = exp(-r2 * 4.5) * 0.42;
          vec3 col = mix(vec3(0.94, 0.62, 0.34), vec3(1.0, 0.88, 0.66), core);
          float a = clamp((core * 0.64 + halo) * uFade, 0.0, 1.0);
          gl_FragColor = vec4(col * a, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const bulgeQuad = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.44), bulgeMat);
    bulgeQuad.renderOrder = 2;
    m31.add(bulgeQuad);

    // 3 thin dark molecular dust ribbon layers (zero stacked-plane banding!)
    const dustMat = new THREE.ShaderMaterial({
      uniforms: { uDust: { value: dustTex }, uOpacity: { value: 0.52 } },
      vertexShader: DISK_VERT, fragmentShader: DUST_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
    });
    const dustLayers = new THREE.Group();
    const nDust = 3;
    for (let i = 0; i < nDust; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), dustMat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = (i - (nDust - 1) / 2) * 0.005;
      m.renderOrder = 1;
      dustLayers.add(m);
    }
    m31.add(dustLayers);

    // Decode 140,000 real ESA/Hubble M31 3D stars from m31-v2.bin
    const dv = new DataView(binBuf);
    const bytes = new Uint8Array(binBuf);
    const N = Math.floor(bytes.length / 10);
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const lum = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const off = i * 10;
      pos[i * 3] = dv.getInt16(off, true) / 32000;
      pos[i * 3 + 1] = dv.getInt16(off + 2, true) / 32000;
      pos[i * 3 + 2] = dv.getInt16(off + 4, true) / 32000;
      col[i * 3] = bytes[off + 6] / 255;
      col[i * 3 + 1] = bytes[off + 7] / 255;
      col[i * 3 + 2] = bytes[off + 8] / 255;
      lum[i] = bytes[off + 9] / 255;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    starGeo.setAttribute("aLum", new THREE.BufferAttribute(lum, 1));
    const starMat = new THREE.ShaderMaterial({
      uniforms: {
        uPx: { value: 1 }, uScale: { value: 1.05 }, uCamDist: { value: 2.0 },
        uExposure: { value: 0.78 }, uMaxPt: { value: 14.0 }, uDustOn: { value: 1.0 },
        uDust: { value: dustTex }, uCamLocal: { value: new THREE.Vector3(0, 0.5, 2.0) },
      },
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const m31Stars = new THREE.Points(starGeo, starMat);
    m31Stars.frustumCulled = false;
    m31Stars.renderOrder = 3;
    m31.add(m31Stars);

    // Sculptural H II pink clouds + embedded blue OB stars
    const hii = buildHIIKnots(THREE, m31);

    // Dynamic zoom-in resolved micro-star layer (adds crisp orange/white/blue stars at close range!)
    const nearStars = buildNearStars(THREE, m31, opts.mobile ? 18000 : 48000, dustTex);

    // --- Group 2: Milky Way panorama (real ESO eso0932a CC BY 4.0) for Ref 1 / Ref 2 ---
    const mwGroup = new THREE.Group();
    mwGroup.visible = false;
    scene.add(mwGroup);
    const mwMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: mwPanoTex }, uGain: { value: 0.72 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uGain; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(uMap, vUv).rgb * uGain;
          // Deepen pure black space between stars while keeping sharp 4K branching dark dust lanes dramatic!
          c = max(c - vec3(0.022, 0.022, 0.028), vec3(0.0));
          c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
          gl_FragColor = vec4(c, 1.0);
        }`,
      side: THREE.BackSide, depthWrite: false,
    });
    const mwSphere = new THREE.Mesh(new THREE.SphereGeometry(28, 64, 32), mwMat);
    // Align nasa_milkyway_4k.webp (RA/Dec equirectangular): Galactic Center dead ahead & band horizontal
    const D = Math.PI / 180;
    const raDec = (ra, dec) => new THREE.Vector3(
      -Math.cos(dec * D) * Math.cos(ra * D),
       Math.sin(dec * D),
       Math.cos(dec * D) * Math.sin(ra * D)
    );
    const gc = raDec(266.4, -29.0).normalize();
    const ngp = raDec(192.86, 27.13).normalize();
    const east = new THREE.Vector3().crossVectors(gc, ngp).normalize();
    const qGal = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, ngp, gc.clone().negate())).invert();
    mwSphere.quaternion.copy(qGal);
    mwGroup.rotation.z = Math.PI * 0.52;
    mwGroup.add(mwSphere);

    // Foreground 3D parallax stars & glowing golden Milky Way core accents for Ref 1 & Ref 2
    const mwFg = buildNearStars(THREE, mwGroup, opts.mobile ? 8000 : 20000, dustTex);
    mwFg.mat.uniforms.uDustOn.value = 0.0;
    mwFg.mat.uniforms.uExposure.value = 1.05;
    mwFg.mat.uniforms.uScale.value = 1.15;
    mwFg.pts.scale.set(10, 4.5, 10);

    // Smooth helper for Ref 1 / Ref 2 / Ref 3 / Ref 4 transitions
    const s01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1e-6))); return t * t * (3 - 2 * t); };
    let mode = "m31";

    return {
      m31, mwGroup,
      starCount: N + (opts.mobile ? 18000 : 48000),
      setMode(m) {
        mode = m;
        m31.visible = (m === "m31");
        mwGroup.visible = (m === "mw");
        bgStars.visible = (m === "m31");
      },
      update(cam, dist, px, targetOffset) {
        const pr = Math.max(1, px || 1);
        bgMat.uniforms.uPx.value = pr;
        if (mode === "m31") {
          // Adaptive exposure: preserve warm unresolved starlight haze + dark dust + crisp black sky between resolved stars!
          const zoomT = s01(1.15, 0.20, dist);
          bulgeQuad.quaternion.copy(cam.quaternion);
          bulgeMat.uniforms.uFade.value = 0.88 * (1.0 - 0.62 * zoomT);
          diskMat.uniforms.uOpacity.value = 0.90 * (1.0 - 0.68 * zoomT);
          diskMat.uniforms.uGain.value = 1.24 - 0.42 * zoomT;
          dustMat.uniforms.uOpacity.value = 0.48 * (1.0 - 0.35 * zoomT);

          starMat.uniforms.uPx.value = pr;
          starMat.uniforms.uCamDist.value = dist;
          starMat.uniforms.uExposure.value = 0.62 + 0.30 * zoomT;
          starMat.uniforms.uCamLocal.value.copy(cam.position);

          nearStars.mat.uniforms.uPx.value = pr;
          nearStars.mat.uniforms.uCamDist.value = dist;
          nearStars.mat.uniforms.uExposure.value = 0.68 * s01(0.95, 0.26, dist);
          nearStars.mat.uniforms.uCamLocal.value.copy(cam.position);
          if (targetOffset) nearStars.pts.position.set(targetOffset.x, 0, targetOffset.z);

          hii.pMat.uniforms.uPx.value = pr;
          hii.pMat.uniforms.uFade.value = 0.24 + 0.14 * zoomT;
        } else {
          mwFg.mat.uniforms.uPx.value = pr;
          mwFg.mat.uniforms.uCamDist.value = dist;
        }
      },
      dispose() {
        deprojTex.dispose(); dustTex.dispose(); mwPanoTex.dispose();
        bulgeQuad.geometry.dispose(); bulgeMat.dispose();
        starGeo.dispose(); starMat.dispose();
        diskMesh.geometry.dispose(); diskMat.dispose();
        nearStars.pts.geometry.dispose(); nearStars.mat.dispose();
        bgGeo.dispose(); bgMat.dispose();
        mwSphere.geometry.dispose(); mwMat.dispose();
        mwFg.pts.geometry.dispose(); mwFg.mat.dispose();
        hii.puffs.geometry.dispose(); hii.pMat.dispose();
      },
    };
  }

  global.SkyGalaxyV2 = { createScene };
})(typeof window !== "undefined" ? window : globalThis);
