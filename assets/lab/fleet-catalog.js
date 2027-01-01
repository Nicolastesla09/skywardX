/* SKY-220: Unified Spacecraft & Rocket Hangar Catalog, Hull Material Physics,
   Procedural 3D Orbital Rockets, and Polished Warship Shader.
   Pure UMD module: module.exports under Node, window.SkyFleetCatalog in browser. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyFleetCatalog = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const G0 = 9.80665;
  const SHIP_KEY = "skw_fleet_ship_v1";
  const MAT_KEY = "skw_fleet_mat_v1";

  const SHIPS = [
    {
      id: "elytra",
      kind: "skm",
      group: "warship",
      name: "Elytra",
      short: { vi: "Elytra", en: "Elytra" },
      role: { vi: "Tàu con quỹ đạo", en: "Orbital shuttle" },
      lengthM: 48,
      dryTons: 32,
      wetTons: 290,
      thrustMN: 4.2,
      ispS: 440,
      stages: 1,
      engines: 1,
      rangeLy: 0,
      beta: 0,
      defaultMat: "titanium",
      defaultV: 1.0,
      scaleOrbit: 0.017,
      scalePad: 3.42,
      tailZ: 7.75,
      nozzleRadius: 1.16,
    },
    {
      id: "nautilus",
      kind: "skm",
      group: "warship",
      name: "Nautilus",
      short: { vi: "Nautilus", en: "Nautilus" },
      role: { vi: "Chiến hạm trinh sát", en: "Scout cruiser" },
      lengthM: 340,
      dryTons: 4200,
      wetTons: 18500,
      thrustMN: 28,
      ispS: 1850,
      stages: 1,
      engines: 3,
      rangeLy: 6,
      beta: 0.08,
      defaultMat: "titanium",
      defaultV: 1.05,
      scaleOrbit: 0.0155,
      scalePad: 2.95,
      tailZ: 9.0,
      nozzleRadius: 0.84,
    },
    {
      id: "mobula",
      kind: "skm",
      group: "warship",
      name: "Mobula",
      short: { vi: "Mobula", en: "Mobula" },
      role: { vi: "Chiến hạm cánh vây", en: "Manta cruiser" },
      lengthM: 680,
      dryTons: 9800,
      wetTons: 42000,
      thrustMN: 64,
      ispS: 3200,
      stages: 1,
      engines: 3,
      rangeLy: 32,
      beta: 0.14,
      defaultMat: "ceramic",
      defaultV: 1.15,
      scaleOrbit: 0.014,
      scalePad: 2.65,
      tailZ: 9.0,
      nozzleRadius: 0.84,
    },
    {
      id: "pelagos",
      kind: "skm",
      group: "warship",
      name: "Pelagos",
      short: { vi: "Pelagos", en: "Pelagos" },
      role: { vi: "Kỳ hạm vòng xuyến", en: "Ring flagship" },
      lengthM: 1240,
      dryTons: 26000,
      wetTons: 98000,
      thrustMN: 140,
      ispS: 6500,
      stages: 1,
      engines: 4,
      rangeLy: 20000,
      beta: 0.20,
      defaultMat: "akasha",
      defaultV: 1.25,
      scaleOrbit: 0.0135,
      scalePad: 2.52,
      tailZ: 9.0,
      nozzleRadius: 0.84,
    },
    {
      id: "falcon9",
      kind: "rocket",
      group: "rocket",
      name: "Falcon 9",
      short: { vi: "Falcon 9", en: "Falcon 9" },
      role: { vi: "Tên lửa 2 tầng tái sử dụng", en: "2-stage reusable rocket" },
      lengthM: 70,
      dryTons: 29.6,
      wetTons: 549,
      thrustMN: 7.6,
      ispS: 311,
      stages: 2,
      engines: 9,
      rangeLy: 0,
      beta: 0,
      defaultMat: "ceramic",
      defaultV: 1.0,
      scaleOrbit: 0.0185,
      scalePad: 3.55,
      tailZ: 7.4,
      nozzleRadius: 0.88,
    },
    {
      id: "saturnv",
      kind: "rocket",
      group: "rocket",
      name: "Saturn V",
      short: { vi: "Saturn V", en: "Saturn V" },
      role: { vi: "Tên lửa Mặt Trăng 3 tầng", en: "3-stage Moon rocket" },
      lengthM: 110.6,
      dryTons: 185,
      wetTons: 2970,
      thrustMN: 34.5,
      ispS: 421,
      stages: 3,
      engines: 5,
      rangeLy: 0,
      beta: 0,
      defaultMat: "ceramic",
      defaultV: 1.28,
      scaleOrbit: 0.018,
      scalePad: 3.48,
      tailZ: 7.5,
      nozzleRadius: 1.12,
    },
    {
      id: "starship",
      kind: "rocket",
      group: "rocket",
      name: "Starship",
      short: { vi: "Starship", en: "Starship" },
      role: { vi: "Tàu siêu nặng 2 tầng", en: "Super Heavy 2-stage" },
      lengthM: 121,
      dryTons: 320,
      wetTons: 5000,
      thrustMN: 74.4,
      ispS: 380,
      stages: 2,
      engines: 33,
      rangeLy: 0,
      beta: 0,
      defaultMat: "steel",
      defaultV: 1.12,
      scaleOrbit: 0.018,
      scalePad: 3.46,
      tailZ: 7.4,
      nozzleRadius: 1.18,
    },
    {
      id: "ariane5",
      kind: "rocket",
      group: "rocket",
      name: "Ariane 5",
      short: { vi: "Ariane 5", en: "Ariane 5" },
      role: { vi: "Tên lửa hạng nặng", en: "Heavy-lift launcher" },
      lengthM: 53,
      dryTons: 95,
      wetTons: 777,
      thrustMN: 15.1,
      ispS: 432,
      stages: 2,
      engines: 3,
      rangeLy: 0,
      beta: 0,
      defaultMat: "titanium",
      defaultV: 1.18,
      scaleOrbit: 0.0185,
      scalePad: 3.5,
      tailZ: 7.35,
      nozzleRadius: 1.05,
    },
  ];

  const MATERIALS = [
    {
      id: "titanium",
      name: { vi: "Ti-6Al-4V", en: "Ti-6Al-4V" },
      short: { vi: "Titan", en: "Titanium" },
      densityGcm3: 4.43,
      tensileMpa: 950,
      maxTempC: 600,
      massFactor: 0.95,
      thermalMargin: 1.10,
      color: [0.64, 0.62, 0.58],
      accent: [0.84, 0.62, 0.28],
      metalness: 0.86,
      roughness: 0.34,
      nacre: 0,
    },
    {
      id: "steel",
      name: { vi: "Thép 304L", en: "304L Steel" },
      short: { vi: "Thép 304L", en: "304L Steel" },
      densityGcm3: 7.90,
      tensileMpa: 620,
      maxTempC: 870,
      massFactor: 1.12,
      thermalMargin: 1.35,
      color: [0.88, 0.90, 0.93],
      accent: [0.18, 0.21, 0.26],
      metalness: 0.97,
      roughness: 0.14,
      nacre: 0,
    },
    {
      id: "carbon",
      name: { vi: "CFRP + PICA-X", en: "CFRP + PICA-X" },
      short: { vi: "Carbon", en: "Carbon" },
      densityGcm3: 1.58,
      tensileMpa: 3500,
      maxTempC: 1650,
      massFactor: 0.78,
      thermalMargin: 1.65,
      color: [0.25, 0.27, 0.31],
      accent: [0.88, 0.50, 0.20],
      metalness: 0.34,
      roughness: 0.42,
      nacre: 0,
    },
    {
      id: "ceramic",
      name: { vi: "Gốm SiC", en: "SiC Ceramic" },
      short: { vi: "Gốm SiC", en: "Ceramic" },
      densityGcm3: 3.10,
      tensileMpa: 450,
      maxTempC: 2200,
      massFactor: 0.88,
      thermalMargin: 2.00,
      color: [0.90, 0.88, 0.83],
      accent: [0.80, 0.56, 0.24],
      metalness: 0.26,
      roughness: 0.46,
      nacre: 0,
    },
    {
      id: "akasha",
      name: { vi: "Akasha Xà cừ", en: "Akasha Nacre" },
      short: { vi: "Akasha", en: "Akasha" },
      densityGcm3: 2.65,
      tensileMpa: 1850,
      maxTempC: 1900,
      massFactor: 0.84,
      thermalMargin: 1.85,
      color: [0.46, 0.76, 0.74],
      accent: [0.92, 0.62, 0.22],
      metalness: 0.62,
      roughness: 0.26,
      nacre: 1,
    },
  ];

  function getShip(id) {
    return SHIPS.find((s) => s.id === id) || SHIPS[0];
  }

  function getMaterial(id) {
    return MATERIALS.find((m) => m.id === id) || MATERIALS[0];
  }

  function computeVehicleSpecs(shipId, matId, worldG) {
    const ship = getShip(shipId);
    const mat = getMaterial(matId || ship.defaultMat);
    const g = Number.isFinite(worldG) && worldG > 0 ? worldG : 9.81;
    const propTons = Math.max(1, ship.wetTons - ship.dryTons);
    const dryEffTons = Math.max(0.5, ship.dryTons * mat.massFactor);
    const wetEffTons = dryEffTons + propTons;
    const massRatio = wetEffTons / dryEffTons;
    const stageBonus = 1 + 0.06 * Math.max(0, ship.stages - 1);
    const deltaVKms = (ship.ispS * G0 * Math.log(Math.max(1.01, massRatio)) / 1000) * stageBonus;
    const twr = (ship.thrustMN * 1e6) / (wetEffTons * 1000 * g);
    const maxQMargin = (mat.tensileMpa / 450) * mat.thermalMargin;
    return {
      ship,
      mat,
      dryEffTons: Number.isFinite(dryEffTons) ? dryEffTons : ship.dryTons,
      wetEffTons: Number.isFinite(wetEffTons) ? wetEffTons : ship.wetTons,
      massRatio: Number.isFinite(massRatio) ? massRatio : 1,
      deltaVKms: Number.isFinite(deltaVKms) ? deltaVKms : 0,
      twr: Number.isFinite(twr) ? twr : 0,
      maxQMargin: Number.isFinite(maxQMargin) ? maxQMargin : 1,
    };
  }

  function safeGet(key) {
    try {
      if (typeof localStorage !== "undefined" && localStorage) return localStorage.getItem(key);
    } catch (_) {}
    return null;
  }

  function safeSet(key, val) {
    try {
      if (typeof localStorage !== "undefined" && localStorage) localStorage.setItem(key, String(val));
    } catch (_) {}
  }

  function loadSavedShip() {
    const raw = safeGet(SHIP_KEY);
    return SHIPS.some((s) => s.id === raw) ? raw : "elytra";
  }

  function saveShip(id) {
    const s = getShip(id);
    safeSet(SHIP_KEY, s.id);
    return s.id;
  }

  function loadSavedMaterial(fallbackId) {
    const raw = safeGet(MAT_KEY);
    if (MATERIALS.some((m) => m.id === raw)) return raw;
    return MATERIALS.some((m) => m.id === fallbackId) ? fallbackId : "titanium";
  }

  function saveMaterial(id) {
    const m = getMaterial(id);
    safeSet(MAT_KEY, m.id);
    return m.id;
  }

  function createHullShaderMaterial(T, matDef, opts) {
    const m = getMaterial(matDef && matDef.id ? matDef.id : matDef);
    const o = opts || {};
    const surf = o.surfaceUniforms || {};
    const sunDir = o.sunDir ? o.sunDir.clone().normalize() : new T.Vector3(0.55, 0.58, 0.60).normalize();
    const useVC = !!o.vertexColors;
    const isLinear = !!o.linear;
    const baseTint = o.baseColor ? o.baseColor : m.color;
    const accentTint = o.accentColor ? o.accentColor : m.accent;
    const metalVal = o.metalness != null ? o.metalness : m.metalness;
    const roughVal = o.roughness != null ? o.roughness : m.roughness;
    const nacreVal = o.nacre != null ? o.nacre : m.nacre;

    const uniforms = {
      uSun: { value: sunDir },
      uLight: { value: new T.Vector3(1.52, 1.38, 1.18) },
      uEarthBounce: { value: new T.Vector3(0.14, 0.34, 0.68) },
      uBaseColor: { value: new T.Vector3(baseTint[0], baseTint[1], baseTint[2]) },
      uAccentColor: { value: new T.Vector3(accentTint[0], accentTint[1], accentTint[2]) },
      uMetal: { value: metalVal },
      uRough: { value: roughVal },
      uNacre: { value: nacreVal },
      uPower: { value: o.power != null ? o.power : 0.35 },
      uPartKind: { value: o.partKind != null ? o.partKind : 0.0 },
      uUseVC: { value: useVC ? 1.0 : 0.0 },
      uLinear: { value: isLinear ? 1.0 : 0.0 },
      uGap: surf.gap || { value: 0.0 },
      uScar: surf.scar || { value: 0.0 },
      uBeat: surf.beat || { value: 0.0 },
      uGuard: surf.guard || { value: 0.0 },
    };

    const vertexShader = [
      "varying vec3 vN, vP, vW, vC;",
      "varying vec2 vUv;",
      "varying float vClass;",
      "void main() {",
      "  vP = position;",
      "  vUv = uv;",
      useVC ? "  vC = color.rgb;\n  vClass = color.a * 255.0;" : "  vC = vec3(1.0);\n  vClass = 0.0;",
      "  vec4 wp = modelMatrix * vec4(position, 1.0);",
      "  vW = wp.xyz;",
      "  vN = normalize(mat3(modelMatrix) * normal);",
      "  gl_Position = projectionMatrix * viewMatrix * wp;",
      "}",
    ].join("\n");

    const fragmentShader = `
      precision highp float;
      varying vec3 vN, vP, vW, vC;
      varying vec2 vUv;
      varying float vClass;
      uniform vec3 uSun, uLight, uEarthBounce, uBaseColor, uAccentColor;
      uniform float uMetal, uRough, uNacre, uPower, uPartKind, uUseVC, uLinear;
      uniform float uGap, uScar, uBeat, uGuard;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 V = normalize(cameraPosition - vW);
        vec3 R = reflect(-V, N);
        vec3 H = normalize(V + uSun);
        float ndl = max(0.0, dot(N, uSun));
        float ndv = max(0.0, dot(N, V));
        float ndh = max(0.0, dot(N, H));
        float fres = pow(1.0 - ndv, 4.0);
        // HQ Blender .skm hulls store material class ID in color.a (0..9); rockets pass uPartKind
        int cid = uUseVC > 0.5 ? int(vClass + 0.5) : int(uPartKind + 0.5);
        float kind = uUseVC > 0.5 ? (cid == 6 ? 20.0 : cid == 8 ? 21.0 : cid == 9 ? 22.0 : cid == 4 ? 23.0 : cid == 5 ? 24.0 : float(cid)) : uPartKind;

        vec2 plateUv = vec2(vP.x * 0.9 + vP.y * 0.35, vP.z * 0.65);
        vec2 pf = abs(fract(plateUv * 1.4) - 0.5);
        float seam = smoothstep(0.465, 0.495, max(pf.x, pf.y));
        float tileTone = hash21(floor(plateUv * 1.4));
        float brushed = vnoise(vec2(vP.z * 14.0, (vP.x + vP.y) * 2.4)) * 0.14;
        float aoPanel = 1.0 - seam * 0.20;

        vec3 baseLinear = pow(max(uBaseColor, vec3(0.001)), vec3(2.2));
        vec3 accentLinear = pow(max(uAccentColor, vec3(0.001)), vec3(2.2));
        vec3 albedo = baseLinear * (0.90 + 0.14 * tileTone + brushed);
        if (uUseVC > 0.5) {
          if (cid == 1) albedo = vec3(0.09, 0.10, 0.12);
          else if (cid == 2) albedo = mix(vC, accentLinear, 0.5);
          else if (cid == 3) albedo = vec3(0.84, 0.86, 0.88);
          else if (cid == 7) albedo = vec3(0.82, 0.58, 0.18);
        }

        // Refined Akasha iridescent veining & healing mantle glow
        if (uNacre > 0.5 && kind < 10.0) {
          float u = abs(vP.x) + 0.22 * vP.y;
          float sweep = vP.z - 0.28 * u * u + 0.24 * cos(2.0 * u + vP.z * 0.55);
          float vein = pow(1.0 - abs(sin(4.2 * sweep + 0.6 * cos(3.0 * u))), 12.0);
          float pulse = 0.5 + 0.5 * cos(2.0 * uBeat - 1.5 * sweep);
          vec3 irid = mix(vec3(0.04, 0.48, 0.52), vec3(0.46, 0.32, 0.78), 0.5 + 0.5 * sin(sweep * 1.4));
          vec3 guardCol = mix(irid, vec3(0.24, 0.36, 0.92), uGuard);
          albedo = mix(albedo, mix(vec3(0.03, 0.14, 0.18), baseLinear * 1.25, 0.55 + 0.45 * sin(sweep * 3.1)), 0.45);
          albedo += guardCol * vein * (0.28 + 0.42 * pulse);
          // Optional hull tear & repair seam
          if (uScar > 0.001 || uGap > 0.001) {
            float cut = abs(vP.z - 0.45 * vP.x - 0.14 * sin(5.5 * vP.x));
            float heal = (1.0 - smoothstep(0.08, 0.95, cut / max(0.01, uScar))) * smoothstep(0.1, 0.85, vP.y);
            albedo = mix(albedo, vec3(0.14, 1.35, 0.92), heal * min(1.0, uScar * 2.5) * 0.55);
            float lip = exp(-8.0 * abs(cut - 0.08 * uGap) / max(0.01, uGap));
            albedo += vec3(2.2, 0.45, 0.06) * lip * min(1.0, uGap * 5.0);
          }
        }

        // Specular GGX-style lobe & environmental bounce (Earthshine below, starlight above)
        float alpha = clamp(uRough * uRough, 0.035, 0.92);
        float shininess = clamp(2.0 / (alpha * alpha) - 2.0, 8.0, 260.0);
        float specNorm = (shininess + 8.0) / 25.1327;
        float spec = pow(ndh, shininess) * specNorm * 0.095 * mix(0.28, 1.15, uMetal) * ndl;
        vec3 F0 = mix(vec3(0.045), albedo, uMetal);
        vec3 F = F0 + (1.0 - F0) * fres;
        vec3 env = mix(uEarthBounce * (0.45 + 0.55 * max(0.0, -R.y)), vec3(0.16, 0.24, 0.36), smoothstep(-0.35, 0.45, R.y));
        env += vec3(0.55, 0.48, 0.36) * pow(max(0.0, dot(R, uSun)), mix(6.0, 32.0, 1.0 - uRough)) * (0.35 + 0.65 * uMetal);

        vec3 diff = albedo * (1.0 - uMetal * 0.72) * (uLight * ndl * 0.92 + mix(uEarthBounce * 0.42, vec3(0.13, 0.17, 0.24), 0.5 + 0.5 * N.y));
        vec3 c = (diff + env * F * 1.15 + mix(vec3(1.0), albedo, uMetal) * uLight * spec) * aoPanel;

        // Back-lit plasma rim bounce from engines
        c += vec3(0.05, 0.24, 0.52) * uPower * smoothstep(3.5, 8.5, vP.z) * (0.35 + 0.65 * fres);

        // Special surface tags (from Blender .skm or procedural rockets)
        if (abs(kind - 20.0) < 0.45) {
          c = env * (0.45 + 1.35 * fres) + uLight * pow(ndh, 180.0) * 1.8 + vec3(0.02, 0.06, 0.11);
        } else if (abs(kind - 21.0) < 0.45) {
          // Dark refractory engine throat interior — dark when idle, glows strictly with uPower
          float thrustLvl = smoothstep(0.05, 0.85, uPower);
          c = mix(vec3(0.02, 0.02, 0.025), vec3(0.95, 0.62, 0.28) * 1.9, thrustLvl);
        } else if (abs(kind - 22.0) < 0.45) {
          c = (uUseVC > 0.5 ? max(vC, vec3(0.35)) : accentLinear) * 2.35;
        } else if (abs(kind - 23.0) < 0.45) {
          c = (vec3(0.68, 0.72, 0.76) * (0.28 + 0.95 * ndl) + env * 1.05 + uLight * pow(ndh, 90.0) * 0.85) * aoPanel;
        } else if (abs(kind - 24.0) < 0.45) {
          // Matte black carbon/ceramic heat shield tiles
          vec3 tile = vec3(0.018, 0.020, 0.026) * (0.8 + 0.4 * tileTone) * aoPanel;
          c = tile * (uLight * ndl * 0.85 + vec3(0.18, 0.22, 0.28)) + env * 0.14 * fres;
        }

        if (uLinear < 0.5) {
          c = c * (1.0 + c * 0.35) / (1.0 + c);
          c = pow(max(c, vec3(0.0)), vec3(0.4545));
        }
        gl_FragColor = vec4(c, 1.0);
      }
    `;

    return new T.ShaderMaterial({
      uniforms,
      vertexColors: useVC,
      side: o.side != null ? o.side : T.DoubleSide,
      vertexShader,
      fragmentShader,
    });
  }

  function applyMaterialProfile(shaderMat, matDef, opts) {
    if (!shaderMat || !shaderMat.uniforms || !shaderMat.uniforms.uBaseColor) return;
    const m = getMaterial(matDef && matDef.id ? matDef.id : matDef);
    const u = shaderMat.uniforms;
    const base = opts && opts.baseColor ? opts.baseColor : m.color;
    const acc = opts && opts.accentColor ? opts.accentColor : m.accent;
    u.uBaseColor.value.set(base[0], base[1], base[2]);
    u.uAccentColor.value.set(acc[0], acc[1], acc[2]);
    u.uMetal.value = opts && opts.metalness != null ? opts.metalness : m.metalness;
    u.uRough.value = opts && opts.roughness != null ? opts.roughness : m.roughness;
    u.uNacre.value = opts && opts.nacre != null ? opts.nacre : m.nacre;
  }

  function addCylinderZ(T, parent, rTop, rBot, len, segs, zCenter, mat, x, y) {
    const g = new T.CylinderGeometry(rTop, rBot, len, segs || 28);
    // Align cylinder top -> -Z (bow) and bottom -> +Z (tail)
    g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, mat);
    m.position.set(x || 0, y || 0, zCenter);
    parent.add(m);
    return m;
  }

  function addLatheZ(T, parent, pts, segs, mat, zShift) {
    const vecs = pts.map(([r, z]) => new T.Vector2(Math.max(0.002, r), z));
    const g = new T.LatheGeometry(vecs, segs || 32);
    g.rotateX(Math.PI / 2);
    const m = new T.Mesh(g, mat);
    if (zShift) m.position.z = zShift;
    parent.add(m);
    return m;
  }

  function buildRocketGroup(T, shipId, matDef, opts) {
    const o = opts || {};
    const m = getMaterial(matDef && matDef.id ? matDef.id : matDef);
    const group = new T.Group();
    const mk = (extra) => createHullShaderMaterial(T, m, Object.assign({ linear: o.linear, sunDir: o.sunDir, power: o.power }, extra));
    const primary = mk({ partKind: 0 });
    const dark = mk({ partKind: 24 });
    const chrome = mk({ partKind: 23 });
    const accent = mk({ baseColor: m.accent, accentColor: m.color, metalness: Math.max(0.55, m.metalness), roughness: 0.28, nacre: 0 });
    const emit = mk({ partKind: 21, power: 0.85 });
    const whiteBand = mk({ baseColor: [0.92, 0.92, 0.90], accentColor: m.accent, metalness: 0.14, roughness: 0.36, nacre: 0 });

    const engines = [];
    let tailZ = 7.4;
    let nozzleRadius = 0.9;

    const addNozzle = (x, y, z, rTop, rBot, len) => {
      addCylinderZ(T, group, rTop, rBot, len, 18, z + len * 0.5, chrome, x, y);
      addCylinderZ(T, group, rBot * 0.78, rBot * 0.62, 0.08, 16, z + len - 0.02, emit, x, y);
      engines.push([x, y, z + len]);
    };

    if (shipId === "saturnv") {
      // S-IC (tail +7.5 to +1.8), S-II (+1.8 to -2.2), S-IVB (-2.2 to -4.6), CSM + LES (-4.6 to -7.6)
      addLatheZ(T, group, [
        [0.01, -7.55], [0.06, -7.35], [0.09, -6.2], [0.34, -5.65],
        [0.54, -4.95], [0.62, -4.15], [0.68, -3.55], [0.98, -2.65],
        [1.02, -1.9], [1.05, 1.9], [1.05, 6.7], [1.08, 6.95], [0.96, 7.0],
      ], 36, primary);
      // Iconic black roll-pattern bands
      addCylinderZ(T, group, 1.058, 1.058, 1.1, 36, 5.2, dark);
      addCylinderZ(T, group, 1.058, 1.058, 0.48, 36, 1.95, dark);
      addCylinderZ(T, group, 1.03, 1.03, 0.42, 36, -1.85, dark);
      addCylinderZ(T, group, 0.69, 0.69, 0.25, 32, -3.72, dark);
      // White contrast band for unmistakable Saturn V silhouette
      addCylinderZ(T, group, 1.055, 1.055, 1.6, 36, 3.3, whiteBand);
      // Classic Launch Escape Tower truss spire at bow
      addCylinderZ(T, group, 0.04, 0.14, 1.15, 12, -6.9, whiteBand);
      // 4 swept S-IC tail fin fairings
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const fin = new T.Mesh(new T.BoxGeometry(0.11, 0.92, 1.95), dark);
        fin.position.set(Math.cos(a) * 1.28, Math.sin(a) * 1.28, 6.18);
        fin.rotation.z = a + Math.PI / 2;
        group.add(fin);
        const fair = new T.Mesh(new T.CylinderGeometry(0.14, 0.34, 1.5, 12), primary);
        fair.rotation.x = -Math.PI / 2;
        fair.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 6.32);
        group.add(fair);
      }
      // 5 F-1 engine bells
      addNozzle(0, 0, 6.95, 0.26, 0.40, 0.60);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        addNozzle(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 6.95, 0.22, 0.36, 0.56);
      }
      tailZ = 7.52;
      nozzleRadius = 1.12;
    } else if (shipId === "starship") {
      // Super Heavy booster (+7.1 to +0.2) + vented hot-staging ring + upper Starship (0.0 to -7.35)
      addLatheZ(T, group, [
        [0.01, -7.35], [0.22, -7.08], [0.58, -6.4], [0.92, -5.25],
        [1.12, -3.95], [1.14, 6.95], [1.02, 7.05],
      ], 40, primary);
      // Hot-staging vented interstage collar
      addCylinderZ(T, group, 1.16, 1.16, 0.44, 40, -0.05, dark);
      // Accent ring near aft skirt
      addCylinderZ(T, group, 1.15, 1.15, 0.26, 40, 6.55, dark);
      // Matte-black ceramic heat shield tiles covering belly (y < 0 side)
      const shieldGeo = new T.CylinderGeometry(1.155, 1.155, 6.2, 24, 1, false, Math.PI * 0.5, Math.PI);
      shieldGeo.rotateX(Math.PI / 2);
      const shield = new T.Mesh(shieldGeo, dark);
      shield.position.set(0, -0.02, -1.6);
      group.add(shield);
      const noseShield = new T.LatheGeometry([
        [0.01, -7.36], [0.24, -7.08], [0.60, -6.4], [0.94, -5.25], [1.145, -3.95],
      ].map(([r, z]) => new T.Vector2(r, z)), 20, Math.PI * 0.5, Math.PI);
      noseShield.rotateX(Math.PI / 2);
      group.add(new T.Mesh(noseShield, dark));
      // 2 swept forward aero flaps + 2 tapered aft Starship flaps
      for (const s of [-1, 1]) {
        const fwdShape = new T.Shape();
        fwdShape.moveTo(0, -0.68);
        fwdShape.lineTo(s * 0.96, 0.25);
        fwdShape.lineTo(s * 0.92, 0.72);
        fwdShape.lineTo(0, 0.62);
        fwdShape.closePath();
        const fwdGeo = new T.ExtrudeGeometry(fwdShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
        fwdGeo.rotateX(Math.PI / 2);
        const fwd = new T.Mesh(fwdGeo, dark);
        fwd.position.set(s * 0.72, 0.06, -5.2);
        group.add(fwd);

        const aftShape = new T.Shape();
        aftShape.moveTo(0, -1.05);
        aftShape.lineTo(s * 1.24, 0.35);
        aftShape.lineTo(s * 1.18, 0.95);
        aftShape.lineTo(0, 0.85);
        aftShape.closePath();
        const aftGeo = new T.ExtrudeGeometry(aftShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1 });
        aftGeo.rotateX(Math.PI / 2);
        const aft = new T.Mesh(aftGeo, dark);
        aft.position.set(s * 0.96, 0.08, -1.55);
        group.add(aft);
      }
      // 4 Super Heavy waffle grid fins
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const gf = new T.Mesh(new T.BoxGeometry(0.56, 0.09, 0.72), chrome);
        gf.position.set(Math.cos(a) * 1.38, Math.sin(a) * 1.38, 0.65);
        gf.rotation.z = a;
        group.add(gf);
      }
      // Raptor engine cluster skirt (center + ring glow)
      addCylinderZ(T, group, 1.06, 0.96, 0.38, 32, 7.22, dark);
      addCylinderZ(T, group, 0.88, 0.76, 0.12, 32, 7.40, emit);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        addNozzle(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 7.0, 0.16, 0.23, 0.42);
      }
      tailZ = 7.42;
      nozzleRadius = 1.18;
    } else if (shipId === "ariane5") {
      // Wide bulbous payload fairing + tall cryogenic core stage
      addLatheZ(T, group, [
        [0.01, -7.25], [0.46, -6.55], [0.88, -5.5], [1.02, -4.45],
        [1.02, -2.15], [0.76, -1.55], [0.76, 6.65], [0.68, 6.85],
      ], 34, primary);
      // Gold/accent separation band on fairing & core
      addCylinderZ(T, group, 1.03, 1.03, 0.30, 34, -2.25, accent);
      addCylinderZ(T, group, 0.77, 0.77, 0.28, 32, 2.2, dark);
      // Vulcain main engine bell
      addNozzle(0, 0, 6.82, 0.24, 0.42, 0.55);
      // Twin flanking solid rocket boosters (EAP P241)
      for (const s of [-1, 1]) {
        const bx = s * 1.44;
        addLatheZ(T, group, [
          [0.01, -1.65], [0.28, -1.05], [0.44, -0.35], [0.44, 6.65], [0.40, 6.82],
        ], 26, whiteBand);
        // Shift booster mesh sideways
        const bGroup = group.children[group.children.length - 1];
        bGroup.position.x = bx;
        const cap = addCylinderZ(T, group, 0.45, 0.45, 0.22, 26, 2.4, accent, bx, 0);
        cap.visible = true;
        // Struts joining booster to core
        for (const sz of [-0.1, 5.75]) {
          const strut = new T.Mesh(new T.BoxGeometry(0.68, 0.16, 0.22), dark);
          strut.position.set(s * 0.92, 0, sz);
          group.add(strut);
        }
        addNozzle(bx, 0, 6.80, 0.22, 0.35, 0.54);
      }
      tailZ = 7.36;
      nozzleRadius = 1.05;
    } else {
      // Falcon 9: ogive fairing + black carbon interstage + booster + 4 grid fins + 4 folded legs + octaweb 9 engines
      addLatheZ(T, group, [
        [0.01, -7.25], [0.28, -6.75], [0.64, -5.75], [0.84, -4.45],
        [0.84, -2.55], [0.68, -2.0], [0.68, 6.85], [0.72, 7.0],
      ], 34, primary);
      // Black carbon interstage & separation ring
      addCylinderZ(T, group, 0.692, 0.692, 1.55, 34, -0.75, dark);
      addCylinderZ(T, group, 0.70, 0.70, 0.12, 34, -1.52, accent);
      // Raceway spine cable channel along side
      const race = new T.Mesh(new T.BoxGeometry(0.11, 0.14, 8.6), chrome);
      race.position.set(0.70, 0, 2.6);
      group.add(race);
      // 4 titanium grid fins near top of Stage 1
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const gf = new T.Mesh(new T.BoxGeometry(0.36, 0.08, 0.44), chrome);
        gf.position.set(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.32);
        gf.rotation.z = a;
        group.add(gf);
      }
      // 4 folded carbon landing legs hugging the aft skirt
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const leg = new T.Mesh(new T.BoxGeometry(0.28, 0.12, 2.35), dark);
        leg.position.set(Math.cos(a) * 0.76, Math.sin(a) * 0.76, 5.75);
        leg.rotation.z = a + Math.PI / 2;
        group.add(leg);
      }
      // Octaweb skirt + 9 Merlin engine cluster (1 center + 8 ring)
      addCylinderZ(T, group, 0.72, 0.68, 0.28, 28, 7.05, dark);
      addNozzle(0, 0, 7.12, 0.12, 0.19, 0.28);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        addNozzle(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 7.12, 0.11, 0.17, 0.28);
      }
      tailZ = 7.40;
      nozzleRadius = 0.88;
    }

    return { group, tailZ, nozzleRadius, engines };
  }

  return {
    G0,
    SHIP_KEY,
    MAT_KEY,
    SHIPS,
    MATERIALS,
    getShip,
    getMaterial,
    computeVehicleSpecs,
    loadSavedShip,
    saveShip,
    loadSavedMaterial,
    saveMaterial,
    createHullShaderMaterial,
    applyMaterialProfile,
    buildRocketGroup,
  };
});
