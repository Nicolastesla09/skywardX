import { nacre, surfaceSignals } from "./nacre.mjs";
// SKY-256: Physical PBR exterior spacecraft renderer with baked normal/AO/roughness/heat maps,
// realistic sky + planetshine reflections, dark idle recessed engine throats, Mach-shock plumes,
// and telephoto 3/4 chase camera framing.
const T = globalThis.THREE;
const sunlight = new T.Vector3(0.803, 0.548, 0.234).normalize();

const AUTO_SHOTS = [
  { name: "tail", yaw: 0.58, pitch: 0.16, distMult: 1.0, hold: 14.0 },
  { name: "flank", yaw: 0.98, pitch: 0.12, distMult: 1.06, hold: 9.0 },
  { name: "bow", yaw: 2.38, pitch: 0.14, distMult: 1.12, hold: 5.5 },
];

// Pure/testable auto-camera rig for Chase view: default 3/4 tail-flank framing -> flank -> bow.
// User drag yields immediately and holds off for 8.0 s after release before resuming.
export function chaseCameraRig() {
  let shotIdx = 0;
  let shotAge = 0;
  let side = 1;
  let cooldown = 0;
  let holding = false;
  let blend = 1;
  let yaw = AUTO_SHOTS[0].yaw, pitch = AUTO_SHOTS[0].pitch, distMult = 1.0;
  let forced = null;

  function targetShot() {
    if (forced !== null) return forced;
    const base = AUTO_SHOTS[shotIdx];
    return {
      name: base.name,
      yaw: base.yaw * side,
      pitch: base.pitch,
      distMult: base.distMult,
    };
  }

  return {
    COOLDOWN_S: 8.0,
    setDragging(active) {
      holding = !!active;
      if (holding) {
        blend = 0;
        cooldown = 8.0;
      } else if (cooldown < 8.0) {
        cooldown = 8.0;
      }
    },
    touch() {
      blend = 0;
      cooldown = 8.0;
    },
    force(name) {
      if (!name || name === "auto") { forced = null; return; }
      const hit = AUTO_SHOTS.find(s => s.name === name);
      if (hit) {
        forced = { name: hit.name, yaw: hit.yaw, pitch: hit.pitch, distMult: hit.distMult };
        yaw = hit.yaw; pitch = hit.pitch; distMult = hit.distMult;
        blend = 1; cooldown = 0; holding = false;
      }
    },
    reset() {
      shotIdx = 0; shotAge = 0; cooldown = 0; holding = false;
      yaw = AUTO_SHOTS[0].yaw; pitch = AUTO_SHOTS[0].pitch; distMult = 1.0; blend = 1; forced = null;
    },
    update(dt, { enabled = true } = {}) {
      const step = Math.max(0, Math.min(0.25, dt || 0));
      if (!enabled) {
        const k = 1 - Math.exp(-6 * step);
        yaw += (0 - yaw) * k;
        pitch += (0 - pitch) * k;
        distMult += (1 - distMult) * k;
        return { name: "tail", yaw, pitch, distMult, weight: 0, cooldown };
      }
      if (holding) {
        cooldown = 8.0;
        blend = 0;
      } else if (cooldown > 0) {
        cooldown = Math.max(0, cooldown - step);
        blend = 0;
      } else {
        blend = Math.min(1, blend + step * 0.45);
        if (forced === null) {
          shotAge += step;
          if (shotAge >= AUTO_SHOTS[shotIdx].hold) {
            shotAge = 0;
            shotIdx = (shotIdx + 1) % AUTO_SHOTS.length;
            if (shotIdx === 1) side = -side;
          }
        }
      }
      const tgt = targetShot();
      const ty = tgt.yaw * blend;
      const tp = tgt.pitch * blend;
      const td = 1 + (tgt.distMult - 1) * blend;
      const k = holding ? 1 : (1 - Math.exp(-(blend > 0 ? 1.35 : 8.5) * step));
      yaw += (ty - yaw) * k;
      pitch += (tp - pitch) * k;
      distMult += (td - distMult) * k;
      return { name: blend > 0.05 ? tgt.name : "manual", yaw, pitch, distMult, weight: blend, cooldown };
    },
  };
}

export function chaseRotation() {
  const previous = new T.Quaternion(), relative = new T.Quaternion();
  let reset = true;
  return {
    reset() { reset = true; },
    update(q, drag, dt, snap) {
      if (reset || snap || previous.angleTo(q) > 0.65) previous.copy(q);
      else previous.slerp(q, 1 - Math.exp(-10 * dt));
      reset = false;
      return relative.copy(q).invert().multiply(previous).multiply(drag);
    },
  };
}

function makeFallbackTex(r, g, b) {
  const data = new Uint8Array([r, g, b, 255]);
  const tex = new T.DataTexture(data, 1, 1, T.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

async function loadLinearTex(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Missing texture " + url);
  let tex;
  if (typeof createImageBitmap === "function") {
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob, { imageOrientation: "flipY" });
    tex = new T.Texture(bmp);
    tex.flipY = false;
  } else {
    const blob = await res.blob();
    const imgUrl = URL.createObjectURL(blob);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);
    tex = new T.Texture(img);
    tex.flipY = true;
  }
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export async function loadHull(id, { low } = {}) {
  await import("../craft-models.js");
  const { parse, unpack } = window.SkyCraftFiles;
  const wantLo = low != null
    ? Boolean(low)
    : (typeof matchMedia === "function" && (matchMedia("(pointer: coarse)").matches || matchMedia("(max-width: 639.98px)").matches));

  const rigRes = await fetch("./assets/starflight/fleet/rig.json");
  if (!rigRes.ok) throw new Error("Missing rig.json");
  const rig = (await rigRes.json())[id];
  if (!rig) throw new Error("Missing rig entry for " + id);

  let modelBuf = null;
  let usedLo = false;
  if (wantLo) {
    try {
      const loRes = await fetch("./assets/starflight/fleet/" + id + "-lo.skm");
      if (loRes.ok) {
        modelBuf = await unpack(await loRes.arrayBuffer());
        usedLo = true;
      }
    } catch (_) { /* fallback to desktop hull */ }
  }
  if (!modelBuf) {
    const res = await fetch("./assets/starflight/fleet/" + id + ".skm");
    if (!res.ok) throw new Error("Missing " + id + ".skm");
    modelBuf = await unpack(await res.arrayBuffer());
  }

  const [mesh] = parse(modelBuf, { vertexColors: true }).prims;
  const geo = new T.BufferGeometry();
  for (const [k, size] of [["position", 3], ["normal", 3], ["uv", 2], ["color", 4]]) {
    if (mesh[k]) geo.setAttribute(k, new T.BufferAttribute(mesh[k], size));
  }
  geo.setIndex(new T.BufferAttribute(mesh.index, 1));

  // Load baked PBR maps when rig marks HQ format
  const maps = { nm: null, ao: null, rm: null };
  if (rig.hq) {
    const suf = usedLo ? "-lo.webp" : ".webp";
    const loadOpt = async (kind, fb) => {
      try {
        return await loadLinearTex(`./assets/starflight/fleet/${id}-${kind}${suf}`);
      } catch (_) {
        if (usedLo) {
          try { return await loadLinearTex(`./assets/starflight/fleet/${id}-${kind}.webp`); } catch (__) {}
        }
        return fb;
      }
    };
    const [nm, ao, rm] = await Promise.all([
      loadOpt("nm", null),
      loadOpt("ao", makeFallbackTex(255, 255, 0)),
      loadOpt("rm", makeFallbackTex(96, 160, 128)),
    ]);
    maps.nm = nm;
    maps.ao = ao;
    maps.rm = rm;
  }

  return { geo, rig, maps, hq: !!rig.hq };
}

function planetBounceFor(body) {
  if (!body) return [0.05, 0.08, 0.14];
  const id = String(body.id || "").toLowerCase();
  if (id === "earth") return [0.14, 0.30, 0.56];
  if (id === "mars") return [0.42, 0.20, 0.12];
  if (id === "moon" || id === "mercury" || id === "ceres") return [0.22, 0.22, 0.23];
  if (id === "venus") return [0.45, 0.38, 0.24];
  if (id === "jupiter") return [0.38, 0.30, 0.22];
  if (id === "saturn") return [0.40, 0.34, 0.24];
  if (id === "uranus") return [0.18, 0.34, 0.38];
  if (id === "neptune") return [0.12, 0.22, 0.46];
  return [0.06, 0.09, 0.16];
}

export async function exterior(id, matId) {
  const { geo, rig, maps, hq } = await loadHull(id);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.5, 140);
  const sun = { value: new T.Vector3() };
  const light = { value: new T.Vector3() };
  const bounceCol = { value: new T.Vector3(0.08, 0.14, 0.24) };
  const power = { value: 0 };
  const uTime = { value: 0 };

  const cat = globalThis.SkyFleetCatalog;
  const initMat = cat
    ? cat.getMaterial(matId || cat.loadSavedMaterial())
    : { color: [0.68, 0.72, 0.76], accent: [0.88, 0.62, 0.22], metalness: 0.68, roughness: 0.28, nacre: 0 };
  const matTint = { value: new T.Vector3(...initMat.color) };
  const matAccent = { value: new T.Vector3(...initMat.accent) };
  const matMetal = { value: initMat.metalness };
  const matRough = { value: initMat.roughness };
  const matNacre = { value: initMat.nacre };
  const surface = surfaceSignals();

  const hasNm = !!maps.nm;
  const hull = new T.ShaderMaterial({
    uniforms: {
      sun, light, bounceCol, power, uTime,
      matTint, matAccent, matMetal, matRough, matNacre,
      uNm: { value: maps.nm || makeFallbackTex(128, 128, 255) },
      uAo: { value: maps.ao || makeFallbackTex(255, 255, 0) },
      uRm: { value: maps.rm || makeFallbackTex(96, 160, 128) },
      uHasNm: { value: hasNm ? 1.0 : 0.0 },
      uHq: { value: hq ? 1.0 : 0.0 },
      ...surface.uniforms,
    },
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader: `
      varying vec3 vN, vP, vRgb;
      varying vec2 vUv;
      varying float vClass;
      void main(){
        vN = normalize(normal);
        vP = position;
        vUv = uv;
        vRgb = color.rgb;
        vClass = color.a * 255.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vN, vP, vRgb;
      varying vec2 vUv;
      varying float vClass;
      ${nacre}
      uniform sampler2D uNm, uAo, uRm;
      uniform float uHasNm, uHq;
      uniform vec3 sun, light, bounceCol, matTint, matAccent;
      uniform float power, uTime, matMetal, matRough, matNacre;

      float h21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x),
                   mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y);
      }
      float crinkleNoise(vec3 p) {
        // Multi-scale faceted Kapton foil crinkle (zero zebra stripes!)
        float a = abs(vnoise(p.xz * 7.5 + p.y * 2.1) - 0.5) * 2.0;
        float b = abs(vnoise(p.xy * 13.0 - p.z * 5.7) - 0.5) * 2.0;
        float c = abs(vnoise(p.zy * 21.0 + p.x * 9.3) - 0.5) * 2.0;
        return 1.0 - (a * 0.48 + b * 0.32 + c * 0.20);
      }
      float D_GGX(float nh, float a) {
        float a2 = a * a;
        float d = nh * nh * (a2 - 1.0) + 1.0;
        return a2 / max(3.14159265 * d * d, 1e-6);
      }
      float G_Smith(float nl, float nv, float r) {
        float k = (r + 1.0);
        k = (k * k) * 0.125;
        return (nl / (nl * (1.0 - k) + k)) * (nv / (nv * (1.0 - k) + k));
      }
      vec3 skyEnv(vec3 R, vec3 sunD, float rough) {
        // Neutral deep-space Milky Way band + subtle warm solar glint + balanced rim fill
        float mw = exp(-pow(R.y * 2.8 + R.x * 0.65, 2.0));
        vec3 space = vec3(0.036, 0.040, 0.048) + vec3(0.075, 0.080, 0.095) * mw;
        float nadir = smoothstep(0.18, -0.82, R.y);
        vec3 env = mix(space, bounceCol * 0.72, nadir * 0.58);
        float sdot = max(dot(R, sunD), 0.0);
        float sharp = mix(46.0, 5.0, rough * rough);
        env += light * pow(sdot, sharp) * mix(0.85, 0.18, rough);
        return env;
      }

      void main(){
        vec3 baseN = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 N = baseN;
        vec3 aoSample = texture2D(uAo, vUv).rgb;
        vec3 rmSample = texture2D(uRm, vUv).rgb;
        float ao = uHq > 0.5 ? mix(0.28, 1.0, aoSample.r) : 1.0;
        float heat = uHq > 0.5 ? aoSample.b : smoothstep(5.4, 8.8, vP.z);

        // Blend baked object-space normal map smoothly (zero UV seam distortion!)
        if (uHasNm > 0.5) {
          vec3 mapN = texture2D(uNm, vUv).xyz * 2.0 - 1.0;
          if (dot(mapN, baseN) > 0.15) {
            N = normalize(mix(baseN, normalize(mapN), 0.65));
          }
        }
        // Subtle triplanar micro-grain for crisp 200% zoom inspection (never fish-scale!)
        vec2 pA = vec2(vP.x * 0.92 + vP.y * 0.28, vP.z * 0.68);
        float grain = vnoise(pA * 18.0) * 0.5 + vnoise(pA * 46.0) * 0.5;
        vec2 pGrid = abs(fract(vec2(vP.x * 1.35 + floor(vP.z * 0.65) * 0.37, vP.z * 0.72)) - 0.5);
        float panelSeam = smoothstep(0.478, 0.496, max(pGrid.x, pGrid.y));
        float panelTone = 0.92 + 0.16 * h21(floor(vec2(vP.x * 1.35, vP.z * 0.72)));

        int cid = int(vClass + 0.5);
        vec3 userBase = pow(max(matTint, vec3(0.002)), vec3(2.2));
        vec3 userAcc = pow(max(matAccent, vec3(0.002)), vec3(2.2));

        vec3 albedo = userBase * panelTone * (0.94 + 0.12 * grain);
        float rough = clamp(rmSample.r * 0.55 + matRough * 0.45, 0.08, 0.96);
        float metal = matMetal;
        vec3 emissive = vec3(0.0);

        vec3 V0 = normalize(cameraPosition - vP);
        float ndv0 = max(dot(N, V0), 0.0);
        if (cid == 0) {
          // Primary hull armor plates — responds cleanly to all 5 selectable materials
          albedo *= (1.0 - panelSeam * 0.22);
          // Subtle CFRP diagonal weave texture on dark carbon hulls
          if (matMetal < 0.45 && dot(userBase, vec3(0.333)) < 0.08) {
            float wx = step(0.5, fract((vP.x + vP.z) * 26.0));
            float wy = step(0.5, fract((vP.x - vP.z) * 26.0));
            float weave = mix(0.84, 1.18, abs(wx - wy));
            albedo *= weave;
          }
          if (matNacre > 0.5) {
            // True view-dependent Fresnel thin-film iridescence (teal -> violet -> pale gold)
            float phase = ndv0 * 5.2 + vP.z * 0.32 + abs(vP.x) * 0.25;
            vec3 film = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + phase * 0.28 + vec3(0.52, 0.58, 0.68)));
            float rimF = pow(1.0 - ndv0, 2.2);
            albedo = mix(userBase * 0.58, film * 0.72, 0.28 + 0.52 * rimF);
            emissive += film * rimF * 0.06;
          }
          // Subtle reentry / exhaust heat tint on aft hull
          albedo = mix(albedo, albedo * vec3(0.76, 0.68, 0.62), heat * 0.42);
        } else if (cid == 1) {
          // Dark structural frames, bellows joints, interstage core
          albedo = vec3(0.09, 0.095, 0.105) * (0.88 + 0.22 * grain);
          rough = 0.58;
          metal = 0.32;
        } else if (cid == 2) {
          // Anodized accent trim, EVA handrails, capture latches
          albedo = vRgb * 0.45 + userAcc * 0.55;
          albedo = pow(max(albedo, vec3(0.002)), vec3(1.6));
          rough = 0.28;
          metal = 0.72;
        } else if (cid == 3) {
          // White Z-93 ammonia thermal radiator honeycomb panels + crisp dark header lines
          vec2 cell = abs(fract(vec2(vP.x * 4.5, vP.z * 3.8)) - 0.5);
          float rib = smoothstep(0.42, 0.495, max(cell.x, cell.y));
          float tube = smoothstep(0.44, 0.495, abs(fract(vP.z * 2.2) - 0.5));
          albedo = vec3(0.68, 0.70, 0.72) * (0.94 + 0.08 * grain) * (1.0 - rib * 0.26) * (1.0 - tube * 0.32);
          rough = 0.62;
          metal = 0.05;
        } else if (cid == 4) {
          // Bare brushed titanium / Inconel refractory alloy (engine bells, collars, truss struts, piping)
          vec3 bare = vec3(0.56, 0.57, 0.59) * (0.88 + 0.20 * grain) * (1.0 - panelSeam * 0.12);
          // Realistic heat-bluing on RS-25 engine bells & exhaust manifolds
          vec3 scorch = mix(bare, vec3(0.38, 0.29, 0.23), smoothstep(6.2, 8.6, vP.z) * 0.65);
          scorch = mix(scorch, vec3(0.26, 0.28, 0.36), smoothstep(7.4, 9.0, vP.z) * 0.32);
          albedo = scorch;
          rough = clamp(0.32 + heat * 0.18 + (grain - 0.5) * 0.08, 0.20, 0.62);
          metal = 0.88;
        } else if (cid == 5) {
          // Matte black ceramic TPS heat-shield tiles (staggered brick layout!)
          float row = floor(vP.z * 3.8);
          float tx = vP.x * 4.4 + mod(row, 2.0) * 0.5;
          vec2 tf = abs(fract(vec2(tx, vP.z * 3.8)) - 0.5);
          float gap = smoothstep(0.43, 0.49, max(tf.x, tf.y));
          float tVar = 0.78 + 0.42 * h21(floor(vec2(tx, vP.z * 3.8)));
          albedo = vec3(0.025, 0.026, 0.030) * tVar * (1.0 - gap * 0.55);
          rough = clamp(0.78 + (tVar - 1.0) * 0.16, 0.60, 0.94);
          metal = 0.04;
        } else if (cid == 6) {
          // Optical glass / armored flight-deck viewport panes (crisp reflection + subtle warm cabin glow)
          albedo = vec3(0.06, 0.09, 0.13);
          rough = 0.07;
          metal = 0.90;
          emissive = vec3(0.16, 0.11, 0.06) * (0.45 + 0.55 * (1.0 - ndv0));
        } else if (cid == 7) {
          // Authentic crinkled gold Kapton MLI foil blankets (multi-scale noise, tape seams, warm amber gold!)
          float cr = crinkleNoise(vP);
          float crX = crinkleNoise(vP + vec3(0.04, 0.0, 0.0)) - cr;
          float crY = crinkleNoise(vP + vec3(0.0, 0.04, 0.0)) - cr;
          float crZ = crinkleNoise(vP + vec3(0.0, 0.0, 0.04)) - cr;
          vec2 tape = abs(fract(vec2(vP.x * 1.1, vP.z * 0.95)) - 0.5);
          float seamT = smoothstep(0.46, 0.495, max(tape.x, tape.y));
          N = normalize(N + vec3(crX, crY, crZ) * 1.85);
          albedo = mix(vec3(0.56, 0.34, 0.08), vec3(0.86, 0.58, 0.16), 0.35 + 0.65 * cr) * (1.0 - seamT * 0.25);
          rough = mix(0.46, 0.34, cr);
          metal = 0.88;
        } else if (cid == 8) {
          // DARK refractory engine throat interior with subtle parabolic depth gradient (zero googly eye, zero white bulb!)
          float depthGrad = smoothstep(6.8, 8.95, vP.z);
          albedo = mix(vec3(0.020, 0.020, 0.024), vec3(0.075, 0.078, 0.088), depthGrad);
          rough = 0.88;
          metal = 0.16;
          float thrustLvl = pow(clamp(power, 0.0, 1.0), 2.1);
          float depthFade = smoothstep(8.7, 6.85, vP.z);
          vec3 burnCol = mix(vec3(0.95, 0.44, 0.12), vec3(0.48, 0.78, 1.0), thrustLvl * 0.62);
          emissive = burnCol * thrustLvl * depthFade * 0.52;
        } else if (cid == 9) {
          // Tiny navigation / docking beacon LEDs
          albedo = vRgb;
          emissive = vRgb * 1.05;
          rough = 0.15;
          metal = 0.10;
        }

        // Stronger specular geometric antialiasing to prevent distant truss/tripod shimmering
        vec3 dx = dFdx(N), dy = dFdy(N);
        rough = sqrt(clamp(rough * rough + min(0.32, (dot(dx, dx) + dot(dy, dy)) * 1.15), 0.008, 0.98));

        vec3 V = normalize(cameraPosition - vP);
        vec3 R = reflect(-V, N);
        vec3 H = normalize(V + sun);
        float nl = max(dot(N, sun), 0.0);
        float nv = max(dot(N, V), 1e-4);
        float nh = max(dot(N, H), 0.0);
        float vh = max(dot(V, H), 0.0);

        vec3 F0 = mix(vec3(0.04), albedo, metal);
        vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
        vec3 Fs = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
        vec3 kD = (1.0 - F) * (1.0 - metal);

        // Direct solar illumination (restrained specular rolloff eliminates pure-white blowouts!)
        float D = D_GGX(nh, rough * rough);
        float G = G_Smith(nl, nv, rough);
        vec3 spec = (D * G * Fs) / max(4.0 * nl * nv, 1e-4);
        vec3 direct = (kD * albedo / 3.14159265 + min(spec, vec3(2.2))) * light * nl * 1.68;

        // Ambient sky + restrained planetshine fill (keeps dark carbon & Elytra shadows readable!)
        vec3 envR = skyEnv(R, sun, rough);
        vec3 ambient = kD * albedo * mix(bounceCol * 0.58, vec3(0.22, 0.23, 0.26), 0.5 + 0.5 * N.y) * 1.12;
        vec3 refl = envR * F * mix(0.75, 0.20, rough);

        vec3 col = (direct + ambient + refl) * ao + emissive;

        // Subtle aft engine bounce glow strictly during active high thrust
        if (power > 0.12 && cid != 8) {
          float aftMask = smoothstep(6.2, 8.9, vP.z) * pow(clamp(power, 0.0, 1.0), 2.2);
          col += vec3(0.12, 0.26, 0.52) * aftMask * 0.14 * ao;
        }

        // ACES Filmic tone mapping (crisp highlights, zero clipped blowout)
        col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);
        gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0 / 2.2)), 1.0);
      }`,
  });

  scene.add(new T.Mesh(geo, hull));

  function setMaterial(nextId) {
    if (!cat) return;
    const m = cat.getMaterial(nextId);
    matTint.value.set(...m.color);
    matAccent.value.set(...m.accent);
    matMetal.value = m.metalness;
    matRough.value = m.roughness;
    matNacre.value = m.nacre;
  }

  // Soft feathered expanding vacuum exhaust plume — ZERO frosted white bulb caps!
  const glow = new T.ShaderMaterial({
    uniforms: { power },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 v;
      void main(){
        v = uv - 0.5;
        vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        p.xy += position.xy;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float power;
      varying vec2 v;
      void main(){
        float raw = clamp(power, 0.0, 1.0);
        float lum = pow(raw, 2.2);
        if (lum <= 0.008) discard;
        float r = dot(v, v);
        float a = exp(-r * 160.0) * 0.08 * lum;
        vec3 col = mix(vec3(0.92, 0.52, 0.18), vec3(0.38, 0.74, 1.0), raw);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const plume = new T.ShaderMaterial({
    uniforms: { power, uTime },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `
      uniform float power;
      varying float age, edge;
      void main(){
        vec3 p = position;
        age = position.z;
        float raw = clamp(power, 0.0, 1.0);
        float lenLvl = pow(raw, 2.0);
        float len = mix(0.25, 7.8, lenLvl);
        float flare = mix(0.92, 1.92, lenLvl);
        p.xy *= mix(0.84, flare, age * age * 0.65 + age * 0.35);
        p.z *= len;
        vec4 q = modelViewMatrix * vec4(p, 1.0);
        edge = abs(dot(normalize(normalMatrix * normal), normalize(q.xyz)));
        gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: `
      varying float age, edge;
      uniform float power, uTime;
      void main(){
        float raw = clamp(power, 0.0, 1.0);
        float lum = pow(raw, 1.85);
        if (lum <= 0.008) discard;
        float root = smoothstep(0.0, 0.18, age);
        float mach = 0.58 + 0.46 * pow(max(0.0, sin(age * 24.0 - uTime * 32.0)), 8.0) * smoothstep(0.10, 0.30, age) * (1.0 - age);
        float core = exp(-age * 4.8);
        // Strongly feathered edge fade so cones NEVER look like rigid straight geometry!
        float rim = pow(edge, 2.8);
        float a = pow(1.0 - clamp(age, 0.0, 1.0), 1.85) * root * rim * mach * lum * 0.88;
        vec3 inner = vec3(0.92, 0.78, 0.52);
        vec3 mid = vec3(0.28, 0.68, 1.0);
        vec3 tail = vec3(0.06, 0.22, 0.78);
        vec3 col = mix(mix(inner, mid, smoothstep(0.0, 0.28, age)), tail, smoothstep(0.24, 0.92, age)) + vec3(0.14, 0.22, 0.34) * core * lum;
        gl_FragColor = vec4(col, a);
      }`,
  });

  const plane = new T.PlaneGeometry(rig.nozzleRadius * 2.2, rig.nozzleRadius * 2.2);
  // Orient open cone so tip/root sits at bell exit z=0 and expands downstream toward +Z!
  const nozzle = new T.CylinderGeometry(rig.nozzleRadius * 0.88, rig.nozzleRadius * 0.88, 1, 28, 1, true);
  nozzle.rotateX(Math.PI / 2);
  nozzle.translate(0, 0, 0.5);
  for (const at of rig.engines) {
    for (const obj of [new T.Mesh(plane, glow), new T.Mesh(nozzle, plume)]) {
      obj.position.fromArray(at);
      obj.position.z += 0.01;
      scene.add(obj);
    }
  }
  // Optional auxiliary OMS pods (e.g. Elytra) fire smaller matched plumes cleanly!
  if (Array.isArray(rig.omsEngines) && rig.omsEngines.length) {
    const omsR = rig.omsRadius || 0.32;
    const omsNozzle = new T.CylinderGeometry(omsR * 0.86, omsR * 0.86, 0.45, 18, 1, true);
    omsNozzle.rotateX(Math.PI / 2);
    omsNozzle.translate(0, 0, 0.22);
    for (const at of rig.omsEngines) {
      const m = new T.Mesh(omsNozzle, plume);
      m.position.fromArray(at);
      m.position.z += 0.01;
      scene.add(m);
    }
  }

  const inv = new T.Quaternion();
  const idleDriftQ = new T.Quaternion();
  const idleEuler = new T.Euler(0, 0, 0, "YXZ");
  let attached = null;
  let lastDemand = 0, surge = 0;

  function draw(r, aspect, ship, rot, axes, warp, dt, mantle, clock, inspect = false, nearLayer = null, camOpts = null) {
    const want = !inspect && nearLayer ? nearLayer : null;
    if (attached !== want) {
      if (attached) scene.remove(attached);
      attached = want;
      if (attached) scene.add(attached);
    }
    surface.update(mantle, clock);
    uTime.value = clock || 0;
    const body = ship.closest();
    const nearStar = body.type === "star" && ship.position.distanceTo(body.pos) < body.unit * 100;
    inv.copy(ship.orientation).invert();
    if (nearStar) {
      sun.value.subVectors(body.pos, ship.position).normalize();
      const warm = /^[MK]/.test(body.spectrum);
      light.value.set(2.2, warm ? 1.15 : 1.92, warm ? 0.62 : 2.5);
    } else {
      sun.value.copy(sunlight);
      light.value.set(1.38, 1.24, 1.06);
    }
    sun.value.applyQuaternion(inv);
    bounceCol.value.fromArray(planetBounceFor(body));

    // Real thrust demand: STRICTLY 0 when idle/stationary so nozzles stay dark & clean!
    const c = ship.course;
    const phase = c?.state?.phase;
    const burning = !!c && (phase === "rise" || phase === "fall" || !phase);
    const manual = Math.max(0, axes?.thrust || 0);
    const demand = Math.max(manual, burning ? (c.mode === "real" ? 0.90 : 0.78) : 0.0, warp > 0 ? warp * 1.35 : 0);
    const ramp = demand - lastDemand;
    if (ramp > 0.04) surge = Math.min(1, surge + ramp * 1.4);
    lastDemand = demand;
    surge *= Math.exp(-3.2 * dt);
    power.value += (demand - power.value) * (1 - Math.exp(-7 * dt));

    // Telephoto 3/4 lens: ship fills ~35-50% horizontal frame without distorting nose/bells
    const portrait = aspect < 1;
    const isShort = typeof innerHeight === "number" && innerHeight < 500;
    camera.aspect = aspect;
    camera.fov = portrait ? 46 : 36;
    camera.updateProjectionMatrix();

    // Very slow idle drift around the ship when stationary (never dizzying; respects calm mode)
    const calm = !!(camOpts && camOpts.calm);
    const isIdle = !c && demand < 0.05 && !inspect && !calm;
    if (isIdle) {
      const t = clock || 0;
      idleEuler.set(Math.sin(t * 0.12) * 0.05, Math.sin(t * 0.16) * 0.18, 0);
      idleDriftQ.setFromEuler(idleEuler);
      camera.quaternion.copy(rot).multiply(idleDriftQ);
    } else {
      camera.quaternion.copy(rot);
    }

    const distMult = (camOpts && camOpts.distMult) ? Math.max(0.32, camOpts.distMult) : 1;
    const spanW = id === "mobula" ? 18.4 : id === "pelagos" ? 18.0 : id === "nautilus" ? 14.4 : 12.6;
    const spanH = id === "pelagos" ? 7.6 : id === "nautilus" ? 5.8 : id === "mobula" ? 4.8 : 4.6;
    const halfTanV = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const halfTanH = halfTanV * Math.max(0.35, aspect);
    const targetFillH = portrait ? 0.68 : isShort ? 0.38 : 0.44;
    const targetFillV = isShort ? 0.28 : portrait ? 0.26 : 0.36;
    const distH = (spanW * 0.5) / (targetFillH * halfTanH);
    const distV = (spanH * 0.5) / (targetFillV * halfTanV);
    const baseDist = Math.max(portrait ? 50 : 32, distH, distV);
    const distance = baseDist * distMult;

    // Centered balanced framing (never shove ship into Thrust stick on desktop or under banner on short landscape!)
    const offset = portrait ? -0.08 : isShort ? -0.01 : (c ? 0.03 : 0.02);
    const shoulder = (portrait || isShort) ? 0 : (c ? -0.03 : 0.0);
    camera.position.set(distance * shoulder, distance * offset, distance).applyQuaternion(camera.quaternion);

    const shakeAmp = (!inspect && !calm && demand > 0.18)
      ? Math.min(0.085, (0.020 * demand + 0.048 * surge)) : 0;
    if (shakeAmp > 0) {
      const t = (clock || 0) * 58;
      camera.position.x += Math.sin(t * 1.31) * shakeAmp;
      camera.position.y += Math.cos(t * 1.97) * shakeAmp * 0.72;
    }
    if (inspect) {
      camera.position.set(2.1, 1.72 + Math.max(6.2, 5.25 / aspect), 1.48);
      camera.lookAt(0, 1.72, 0);
      sun.value.set(0.32, 0.84, -0.43).normalize();
      light.value.set(1.22, 1.24, 1.18);
    }
    r.clearDepth();
    r.render(scene, camera);
  }
  return { draw, setMaterial };
}
