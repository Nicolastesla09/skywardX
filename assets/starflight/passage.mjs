// SKY-254: Cinematic exterior passage cues (dust streaks, zone-appropriate rocks/ice/comets,
// passing planets & stars from journey marks). Strictly visual: never mutates ship, course,
// journey, clocks, save, or sync. No shooting stars / meteors in space.
import { marks } from "./journey.mjs";
import { KM_PER_LY } from "./navigation.mjs";

const T = globalThis.THREE;
const AU_KM = 149597870.7;
const LY_TO_AU = KM_PER_LY / AU_KM;
const C_KMS = 299792.458;

export const PASSAGE_KEY = "skyward_passage_mode";
export const INNER_AU = 50;
export const HELIOPAUSE_AU = 121.6;
export const SHIP_SAFE_R = 11.5;
export const CAM_SAFE_R = 7.5;

const MAX_DUST = 240;
const MAX_ROCKS = 14;
const DUST_BOX_X = 76;
const DUST_BOX_Y = 56;
const DUST_BOX_Z = 82;
const ROCK_SPAWN_MIN = 82;
const ROCK_SPAWN_MAX = 102;
const ROCK_CULL_R = 108;
const DEFAULT_SUN = { x: 0.803, y: 0.548, z: 0.234 };

const PLANET_FILES = {
  Moon: "moon_2k.jpg",
  Mercury: "mercury_2k.jpg",
  Venus: "venus.webp",
  Mars: "mars_2k.jpg",
  Jupiter: "jupiter_2k.webp",
  Saturn: "saturn_2k.webp",
  Neptune: "neptune_2k.webp",
  Pluto: "pluto_2k.webp",
};

const PLANET_COLORS = {
  Moon: [0.62, 0.61, 0.59],
  Mercury: [0.58, 0.55, 0.52],
  Venus: [0.85, 0.78, 0.60],
  Mars: [0.72, 0.42, 0.27],
  Jupiter: [0.76, 0.67, 0.56],
  Saturn: [0.82, 0.73, 0.56],
  Uranus: [0.62, 0.80, 0.84],
  Neptune: [0.32, 0.48, 0.82],
  Pluto: [0.70, 0.63, 0.55],
};

// Visual radius in the far layer (farCam: near=1, far=12000; closest pass ~480-560).
const PLANET_RAD = {
  Moon: 68,
  Mercury: 74,
  Venus: 88,
  Mars: 82,
  Jupiter: 132,
  Saturn: 112,
  Uranus: 96,
  Neptune: 92,
  Pluto: 68,
};

const SPECTRAL_RGB = {
  O: [0.62, 0.76, 1.0],
  B: [0.74, 0.84, 1.0],
  A: [0.92, 0.95, 1.0],
  F: [1.0, 0.97, 0.90],
  G: [1.0, 0.93, 0.78],
  K: [1.0, 0.78, 0.56],
  M: [1.0, 0.58, 0.40],
};

// Deterministic Mulberry32 PRNG.
export function rng(seed = 254) {
  let s = (Number(seed) | 0) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth logarithmic speed mapping with ceiling; zero when stationary.
export function visualSpeed(speedKms, { calm = false, jumpK = 0 } = {}) {
  if (!(speedKms > 1e-6) || !Number.isFinite(speedKms)) return 0;
  const cap = calm ? 14 : 46;
  const norm = Math.log10(1 + speedKms * 2.5) / 6.2;
  const fade = Math.max(0, 1 - Math.max(0, Math.min(1, jumpK || 0)));
  return cap * Math.tanh(norm) * fade;
}

// Spatial zone rules & relativistic suppression.
export function zoneOf(sunDistAU, { beta = 0, view = "true" } = {}) {
  const au = Number.isFinite(sunDistAU) ? Math.max(0, sunDistAU) : Infinity;
  const zone = au <= INNER_AU ? "inner" : au <= HELIOPAUSE_AU ? "heliosphere" : "interstellar";
  const relativistic = beta > 0.3 && view === "true";
  let dustDensity = zone === "inner" ? 1.0 : zone === "heliosphere" ? 0.45 : 0.16;
  if (relativistic) dustDensity *= 0.25;
  return {
    zone,
    relativistic,
    dustDensity,
    rocks: zone === "inner" && !relativistic,
    ice: zone === "heliosphere" && !relativistic,
    comets: zone === "inner" && !relativistic,
    starPass: zone === "interstellar",
  };
}

// Computes drift direction in ship-local frame from TRUE travel motion (never from nose).
// Ship nose is -Z, tail is +Z: accelerating => drift +Z (nose->tail); braking tail-first => drift -Z (tail->nose).
export function driftVector(ship, { paceFactor = 1, calm = false, jumpK = 0, orbitOn = false } = {}) {
  const dir = new T.Vector3(0, 0, 1);
  if (!ship || orbitOn) return { dir, speedKms: 0, visual: 0, active: false };
  const c = ship.course;
  const travelWorld = new T.Vector3();
  let speedKms = 0;

  if (c) {
    const m = ship.motion?.();
    if (m?.dir && m.dir.lengthSq() > 1e-18) travelWorld.copy(m.dir).normalize();
    else if (ship.velocity?.lengthSq() > 1e-24) travelWorld.copy(ship.velocity).normalize();
    if (c.mode === "real") {
      speedKms = Math.max(0, c.state?.beta || 0) * C_KMS * Math.max(1, paceFactor || 1);
    } else {
      const vLen = ship.velocity?.length() || 0;
      speedKms = (vLen > 0 ? vLen : (c.length || 0) / Math.max(1, c.seconds || 1)) * KM_PER_LY;
    }
  } else if (ship.velocity && ship.velocity.lengthSq() > 1e-28) {
    const vLen = ship.velocity.length();
    travelWorld.copy(ship.velocity).multiplyScalar(1 / vLen);
    speedKms = vLen * KM_PER_LY;
  }

  if (!(speedKms > 1e-6) || travelWorld.lengthSq() < 1e-12) {
    return { dir, speedKms: 0, visual: 0, active: false };
  }
  const invQ = ship.orientation.clone().invert();
  dir.copy(travelWorld).applyQuaternion(invQ).normalize().negate();
  const visual = visualSpeed(speedKms, { calm, jumpK });
  return { dir, speedKms, visual, active: visual > 1e-4 };
}

// Minimum distance from point `p` to ray `origin + t * unitDir` (t >= 0).
export function rayPointDist(origin, unitDir, p) {
  const ox = p.x - origin.x, oy = p.y - origin.y, oz = p.z - origin.z;
  const proj = ox * unitDir.x + oy * unitDir.y + oz * unitDir.z;
  const t = proj > 0 ? proj : 0;
  const dx = origin.x + unitDir.x * t - p.x;
  const dy = origin.y + unitDir.y * t - p.y;
  const dz = origin.z + unitDir.z * t - p.z;
  return Math.hypot(dx, dy, dz);
}

const ORIGIN_PT = { x: 0, y: 0, z: 0 };

export function clearsSafety(pos, unitDir, shipR = SHIP_SAFE_R, camPos = null, camR = CAM_SAFE_R) {
  if (rayPointDist(pos, unitDir, ORIGIN_PT) <= shipR) return false;
  if (camPos && rayPointDist(pos, unitDir, camPos) <= camR) return false;
  return true;
}

// Pushes a dust position radially outward perpendicular to `driftDir` if inside safety spheres.
export function pushOutsideSafety(pos, driftDir, shipR = SHIP_SAFE_R, camPos = null, camR = CAM_SAFE_R) {
  const pushOne = (cx, cy, cz, radius) => {
    const dx = pos.x - cx, dy = pos.y - cy, dz = pos.z - cz;
    const dist = Math.hypot(dx, dy, dz);
    if (dist >= radius) return;
    // Project out the drift axis so the particle slides around the corridor instead of jumping along travel.
    const dot = dx * driftDir.x + dy * driftDir.y + dz * driftDir.z;
    let px = dx - driftDir.x * dot;
    let py = dy - driftDir.y * dot;
    let pz = dz - driftDir.z * dot;
    let pLen = Math.hypot(px, py, pz);
    if (pLen < 1e-4) {
      // Deterministic perpendicular fallback when centered directly on the drift axis.
      if (Math.abs(driftDir.y) < 0.9) { px = -driftDir.z; py = 0; pz = driftDir.x; }
      else { px = 1; py = 0; pz = 0; }
      pLen = Math.hypot(px, py, pz) || 1;
    }
    const along = Math.abs(dot) < radius ? Math.sqrt(Math.max(0, radius * radius - dot * dot)) + 0.6 : 0;
    const target = Math.max(radius + 0.6, along);
    pos.x = cx + driftDir.x * dot + (px / pLen) * target;
    pos.y = cy + driftDir.y * dot + (py / pLen) * target;
    pos.z = cz + driftDir.z * dot + (pz / pLen) * target;
  };
  pushOne(0, 0, 0, shipR);
  if (camPos) pushOne(camPos.x, camPos.y, camPos.z, camR);
  return pos;
}

// Picks at most one newly crossed orbit:* or star:* flyby mark. Marks ALL crossed ones immediately (no queue).
export function pickFlyby(course, list, ship, triggeredSet, { active = null, maxAngularDeg = 1, cachedMarks = null } = {}) {
  if (!course || !ship) return null;
  const all = cachedMarks || marks(course, list);
  const crossed = [];
  for (const m of all) {
    if (!m || m.x === undefined || !m.id) continue;
    if (!m.id.startsWith("orbit:") && !m.id.startsWith("star:")) continue;
    if (triggeredSet.has(m.id)) continue;
    if ((course.state?.x || 0) >= m.x) {
      triggeredSet.add(m.id);
      crossed.push(m);
    }
  }
  if (active || !crossed.length) return null;
  const tmp = new T.Vector3();
  const eligible = [];
  for (const m of crossed) {
    const isPlanet = m.id.startsWith("orbit:");
    const bodyId = m.id.slice(isPlanet ? 6 : 5);
    if (!bodyId || bodyId === course.origin?.id || bodyId === course.target?.id) continue;
    const body = list.find(p => p.id === bodyId || p.id.startsWith(bodyId));
    if (!body) continue;
    if (isPlanet) {
      const dist = ship.to(body, tmp).length();
      const angDeg = 2 * Math.atan2(body.unit || 0, Math.max(1e-18, dist)) * (180 / Math.PI);
      if (angDeg > maxAngularDeg) continue;
    } else if (body.unit > 0) {
      const dist = ship.to(body, tmp).length();
      const angDeg = 2 * Math.atan2(body.unit, Math.max(1e-18, dist)) * (180 / Math.PI);
      if (angDeg > maxAngularDeg) continue;
    }
    eligible.push({ kind: isPlanet ? "planet" : "star", id: m.id, bodyId: body.id, body });
  }
  return eligible.length ? eligible[eligible.length - 1] : null;
}

// Deterministic pure helper: gas/ion tail is strictly anti-solar (-sunDir).
// Dust tail curves toward an orbital-plane tangent perpendicular to -sunDir — NEVER along ship velocity!
export function cometTailAxes(sunDir) {
  const sx = sunDir?.x ?? DEFAULT_SUN.x, sy = sunDir?.y ?? DEFAULT_SUN.y, sz = sunDir?.z ?? DEFAULT_SUN.z;
  const sl = Math.hypot(sx, sy, sz) || 1;
  const anti = { x: -sx / sl, y: -sy / sl, z: -sz / sl };
  // Cross with ecliptic-like +Y pole (fallback +X if sun is nearly polar)
  let rx = 0, ry = 1, rz = 0;
  if (Math.abs(anti.y) > 0.92) { rx = 1; ry = 0; rz = 0; }
  let tx = anti.y * rz - anti.z * ry;
  let ty = anti.z * rx - anti.x * rz;
  let tz = anti.x * ry - anti.y * rx;
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl; ty /= tl; tz /= tl;
  // Orthogonal "up" completing right-handed frame (X=tangent, Y=up, Z=antiSun)
  const ux = anti.y * tz - anti.z * ty;
  const uy = anti.z * tx - anti.x * tz;
  const uz = anti.x * ty - anti.y * tx;
  return { antiSun: anti, dustTangent: { x: tx, y: ty, z: tz }, up: { x: ux, y: uy, z: uz } };
}

// Curved tapered dust tail geometry: starts along +Z (anti-solar) and sweeps smoothly along +X
// (orbital-plane tangent). Aligned to cometTailAxes(), strictly independent of ship velocity.
function makeCurvedDustTailGeo(lenSegs = 18, radSegs = 12) {
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= lenSegs; i++) {
    const u = i / lenSegs;
    const cx = 0.62 * u * u; // clearly curved lag behind orbital tangent
    const cz = u;
    const rx = 0.05 + 0.28 * Math.pow(u, 0.85);
    const ry = 0.036 + 0.13 * Math.pow(u, 0.9);
    for (let j = 0; j <= radSegs; j++) {
      const th = (j / radSegs) * Math.PI * 2;
      pos.push(cx + Math.cos(th) * rx, Math.sin(th) * ry, cz);
      uvs.push(j / radSegs, u);
    }
  }
  const stride = radSegs + 1;
  for (let i = 0; i < lenSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Deterministic faceted rock geometry (fallback only while async Blender LOD pack loads).
function makeRockGeometry(seed = 7) {
  const geo = new T.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;
  const sx = 0.85 + ((seed * 17) % 10) * 0.03;
  const sy = 0.72 + ((seed * 31) % 10) * 0.025;
  const sz = 0.90 + ((seed * 13) % 10) * 0.035;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = Math.sin(x * 3.1 + y * 2.4 + seed) * Math.cos(z * 2.7 - x * 1.9);
    const n2 = Math.sin(z * 5.7 + x * 4.3 + seed * 1.7) * 0.5;
    const n3 = Math.cos(y * 7.2 - z * 6.1 + seed * 0.9) * 0.25;
    // Slight crater-like flattening along one pole for craggy asteroid silhouette.
    const pit = Math.max(0, y * 0.65 + z * 0.55 + x * 0.3 - 0.55);
    const r = 1 + n1 * 0.16 + n2 * 0.10 + n3 * 0.06 - pit * 0.32;
    pos.setXYZ(i, x * r * sx, y * r * sy, z * r * sz);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeBasis(driftDir, outSide, outUp) {
  const ref = Math.abs(driftDir.y) < 0.88 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  outSide.set(
    driftDir.y * ref.z - driftDir.z * ref.y,
    driftDir.z * ref.x - driftDir.x * ref.z,
    driftDir.x * ref.y - driftDir.y * ref.x,
  ).normalize();
  outUp.crossVectors(outSide, driftDir).normalize();
}

export function createPassage({ list = [], calm = { matches: false }, seed = 254 } = {}) {
  let mode = "cinematic"; // "cinematic" | "realistic"
  let currentSeed = seed | 0;
  let rand = rng(currentSeed);
  let built = false;
  let visible = false;
  let farHasContent = false;
  let smoothSpeed = 0;
  let lastCourse = null;
  let cachedMarks = null;
  const triggered = new Set();

  // Telemetry for debug / tests
  let curZone = { zone: "inner", relativistic: false, dustDensity: 1, rocks: true, ice: false, comets: true, starPass: false };
  let curDrift = new T.Vector3(0, 0, 1);
  let curSpeedKms = 0;
  let curFrameMs = 0;
  let minShipClear = Infinity;
  let minCamClear = Infinity;
  let activeCounts = { dust: 0, rocks: 0, comets: 0, flyby: null };
  let lastRenderer = null;

  // Reusable GPU objects (allocated lazily ONCE and never recreated on toggle)
  const nearGroup = new T.Group();
  nearGroup.visible = false;
  const farScene = new T.Scene();
  const farCam = new T.PerspectiveCamera(47, 1, 1, 12000);
  const texLoader = new T.TextureLoader();
  const texCache = new Map();

  let dustMesh = null, dustMat = null, dustData = null;
  let rockMesh = null, rockMat = null, rockData = null;
  const rockLodGroup = new T.Group();
  nearGroup.add(rockLodGroup);
  const rockSlots = [];
  let rocksLoadStarted = false;
  let rocksReady = false;
  let rockAssets = []; // asteroids: [{ id, albedo, spinRate, lods:[geo0,geo1,geo2], nm, ao }]
  let cometAssets = []; // comets: [{ id, albedo, spinRate, lods:[geo0,geo1,geo2], nm, ao }]
  let rockLodCounts = { lod0: 0, lod1: 0, lod2: 0 };
  const isMobileDevice = () => typeof matchMedia === "function" && (matchMedia("(pointer: coarse)").matches || matchMedia("(max-width: 639.98px)").matches);
  let lastCometTailInfo = { antiSun: [0, 0, 1], dustTangent: [1, 0, 0], dustDependsOnDrift: false };
  let planetMesh = null, planetMat = null, ringMesh = null, ringMat = null;
  let starMesh = null, starMat = null;
  const comets = [];
  let flyby = null;
  let cometCooldown = 6;
  let starCooldown = 14;

  // Scratch vectors/matrices (zero per-frame GC churn)
  const tmpSun = new T.Vector3();
  const tmpCam = new T.Vector3();
  const tmpInv = new T.Quaternion();
  const tmpSide = new T.Vector3();
  const tmpUp = new T.Vector3();
  const tmpPos = new T.Vector3();
  const tmpQuat = new T.Quaternion();
  const tmpScale = new T.Vector3();
  const tmpMat = new T.Matrix4();
  const tmpAxis = new T.Vector3();
  const tmpBasisX = new T.Vector3();
  const tmpBasisY = new T.Vector3();
  const tmpBasisZ = new T.Vector3();
  const tmpBasisM = new T.Matrix4();
  const upVec = new T.Vector3(0, 1, 0);
  const zVec = new T.Vector3(0, 0, 1);
  const colTmp = new T.Color();
  const sunPlace = list.find(p => p.id === "Sun") || null;

  function loadPlanetTex(file) {
    if (!file) return null;
    if (texCache.has(file)) return texCache.get(file);
    const tex = texLoader.load("./assets/planets/" + file);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    texCache.set(file, tex);
    return tex;
  }

  async function smartFetch(url) {
    if (globalThis.SkyPacks && typeof globalThis.SkyPacks.fetch === "function") {
      try { return await globalThis.SkyPacks.fetch(url); } catch (_) { /* fall back to fetch */ }
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error("Missing " + url);
    return res;
  }

  async function loadLinearTex(url) {
    const res = await smartFetch(url);
    if (typeof createImageBitmap === "function") {
      const blob = await res.blob();
      const bmp = await createImageBitmap(blob, { imageOrientation: "flipY" });
      const tex = new T.Texture(bmp);
      tex.flipY = false;
      tex.wrapS = T.ClampToEdgeWrapping;
      tex.wrapT = T.ClampToEdgeWrapping;
      tex.minFilter = T.LinearMipmapLinearFilter;
      tex.magFilter = T.LinearFilter;
      tex.generateMipmaps = true;
      if ("NoColorSpace" in T) tex.colorSpace = T.NoColorSpace;
      tex.needsUpdate = true;
      return tex;
    }
    const tex = texLoader.load(url);
    tex.wrapS = T.ClampToEdgeWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    return tex;
  }

  function makeRockLodMaterial(albedo, nmTex, aoTex, isComet = false) {
    return new T.ShaderMaterial({
      uniforms: {
        uSun: { value: new T.Vector3(DEFAULT_SUN.x, DEFAULT_SUN.y, DEFAULT_SUN.z).normalize() },
        uBase: { value: new T.Color(albedo[0], albedo[1], albedo[2]) },
        uTint: { value: new T.Color(1, 1, 1) },
        uNM: { value: nmTex },
        uAO: { value: aoTex },
        uFade: { value: 1 },
        uIsComet: { value: isComet ? 1 : 0 },
      },
      transparent: false,
      depthTest: true,
      depthWrite: true,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vObjN;
        varying vec3 vObjP;
        void main() {
          vUv = uv;
          vObjP = position;
          vObjN = normalize(normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uSun;
        uniform vec3 uBase;
        uniform vec3 uTint;
        uniform sampler2D uNM;
        uniform sampler2D uAO;
        uniform float uFade;
        uniform float uIsComet;
        varying vec2 vUv;
        varying vec3 vObjN;
        varying vec3 vObjP;
        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        float vnoise3(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
                mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
                mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }
        void main() {
          // Opaque screen-door fade near far culling boundary (never lets stars bleed through solid rock!)
          if (uFade < 0.995) {
            float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            if (dither > uFade) discard;
          }
          vec3 nObj = texture2D(uNM, vUv).rgb * 2.0 - 1.0;
          if (dot(nObj, nObj) < 0.05) nObj = vObjN;
          // Fine object-space regolith micro-bump so close-ups read as dusty stone, not molded clay
          float g0 = vnoise3(vObjP * 22.0);
          float gx = vnoise3(vObjP * 22.0 + vec3(0.18, 0.0, 0.0)) - g0;
          float gy = vnoise3(vObjP * 22.0 + vec3(0.0, 0.18, 0.0)) - g0;
          float gz = vnoise3(vObjP * 22.0 + vec3(0.0, 0.0, 0.18)) - g0;
          nObj = normalize(nObj + vec3(gx, gy, gz) * 0.55);
          vec3 aoPack = texture2D(uAO, vUv).rgb;
          float ao = clamp(aoPack.r, 0.28, 1.0);
          float dustMask = aoPack.g;
          float grit = 0.78 + 0.44 * vnoise3(vObjP * 34.0);
          // Harsh single solar light: soften crater bounce floor so sunlit pits never turn into black cow-spots,
          // while night hemisphere stays near-black (~0.015) with ZERO artificial blue ambient fill!
          float mu = max(dot(nObj, uSun), 0.0);
          float rawNdl = dot(normalize(vObjN), uSun);
          float lit = mu * smoothstep(-0.34, 0.08, rawNdl);
          vec3 albedo = uBase * uTint * grit;
          if (uIsComet > 0.5) {
            albedo = mix(albedo * 0.80, vec3(0.42, 0.48, 0.56), smoothstep(0.58, 0.96, dustMask) * 0.42);
          } else {
            albedo *= mix(0.76, 1.18, dustMask);
          }
          float directAO = mix(0.56, 1.0, ao);
          vec3 c = albedo * (0.015 * ao + lit * 1.32 * directAO);
          c = pow(max(c, vec3(0.0)), vec3(0.4545));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
  }

  function makeRockGeoFromSkm(parsed) {
    const [pr] = parsed.prims;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pr.position, 3));
    geo.setAttribute("normal", new T.BufferAttribute(pr.normal, 3));
    geo.setAttribute("uv", new T.BufferAttribute(pr.uv, 2));
    geo.setIndex(new T.BufferAttribute(pr.index, 1));
    geo.computeBoundingSphere();
    return geo;
  }

  function loadRocksLazy() {
    if (rocksLoadStarted) return;
    rocksLoadStarted = true;
    const mobile = isMobileDevice();
    (async () => {
      try {
        await import("../craft-models.js");
        const { parse, unpack } = globalThis.SkyCraftFiles;
        const manifest = await (await smartFetch("./assets/starflight/rocks/manifest.json")).json();
        const loadedAsteroids = [];
        const loadedComets = [];
        await Promise.all(manifest.bodies.map(async (b) => {
          const lodIds = mobile ? ["lod1", "lod2"] : ["lod0", "lod1", "lod2"];
          const nmUrl = `./assets/starflight/rocks/${b.id}-nm${mobile ? "-lo" : ""}.webp`;
          const aoUrl = `./assets/starflight/rocks/${b.id}-ao${mobile ? "-lo" : ""}.webp`;
          const [geos, nm, ao] = await Promise.all([
            Promise.all(lodIds.map(async (lid) => {
              const res = await smartFetch(`./assets/starflight/rocks/${b.id}-${lid}.skm`);
              const raw = await unpack(await res.arrayBuffer());
              return makeRockGeoFromSkm(parse(raw));
            })),
            loadLinearTex(nmUrl),
            loadLinearTex(aoUrl),
          ]);
          const entry = {
            id: b.id,
            kind: b.kind,
            albedo: b.albedo,
            spinRate: b.spinRate || 0.14,
            lods: mobile ? [geos[0], geos[0], geos[1]] : geos,
            nm, ao,
          };
          if (b.kind === "comet") loadedComets.push(entry);
          else loadedAsteroids.push(entry);
        }));
        rockAssets = loadedAsteroids;
        cometAssets = loadedComets;
        if (rockAssets.length && !rockSlots.length) {
          for (let i = 0; i < MAX_ROCKS; i++) {
            const asset = rockAssets[i % rockAssets.length];
            const mat = makeRockLodMaterial(asset.albedo, asset.nm, asset.ao, false);
            const mesh = new T.Mesh(asset.lods[2], mat);
            mesh.visible = false;
            mesh.frustumCulled = false;
            rockLodGroup.add(mesh);
            rockSlots.push({ mesh, mat, asset, localSun: new T.Vector3(), invQ: new T.Quaternion() });
          }
        }
        if (cometAssets.length) {
          comets.forEach((c, idx) => {
            const asset = cometAssets[idx % cometAssets.length];
            c.asset = asset;
            c.nucMat = makeRockLodMaterial(asset.albedo, asset.nm, asset.ao, true);
            c.nuc.geometry = asset.lods[1];
            c.nuc.material = c.nucMat;
          });
        }
        rocksReady = rockAssets.length > 0;
        if (rocksReady && rockMesh) rockMesh.visible = false;
      } catch (err) {
        console.warn("SKY-254 rock LOD pack unavailable, keeping procedural fallback:", err);
      }
    })();
  }

  function resetPools() {
    rand = rng(currentSeed);
    if (dustData) {
      for (let i = 0; i < MAX_DUST; i++) {
        const d = dustData[i];
        d.x = (rand() - 0.5) * DUST_BOX_X;
        d.y = (rand() - 0.5) * DUST_BOX_Y;
        d.z = (rand() - 0.5) * DUST_BOX_Z;
        d.speed = 0.72 + rand() * 0.95;
        d.size = 0.088 + rand() * 0.068;
        d.tint = rand();
      }
    }
    if (rockData) {
      for (let i = 0; i < MAX_ROCKS; i++) {
        const r = rockData[i];
        r.active = false;
        r.x = 0; r.y = 0; r.z = -95;
        r.scale = 0.55 + rand() * 1.45;
        r.speed = 0.55 + rand() * 0.7;
        r.angle = rand() * Math.PI * 2;
        r.spin = (0.1 + rand() * 0.35) * (rand() < 0.5 ? -1 : 1);
        r.ax = rand() - 0.5; r.ay = rand() - 0.5; r.az = rand() - 0.5;
        const n = Math.hypot(r.ax, r.ay, r.az) || 1;
        r.ax /= n; r.ay /= n; r.az /= n;
        r.seed = rand();
      }
    }
    for (const c of comets) c.active = false;
    flyby = null;
    cometCooldown = 4 + rand() * 8;
    starCooldown = 8 + rand() * 12;
  }

  function build() {
    if (built) return;
    built = true;

    // 1. Dust streaks (instanced thin quads oriented along drift direction)
    const dGeo = new T.BoxGeometry(1, 1, 1);
    const dAlpha = new Float32Array(MAX_DUST);
    dAlpha.fill(1);
    dGeo.setAttribute("aFade", new T.InstancedBufferAttribute(dAlpha, 1));
    dustMat = new T.ShaderMaterial({
      uniforms: { uOpacity: { value: 1 }, uColor: { value: new T.Color(0.84, 0.91, 1.0) } },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute float aFade;
        varying float vFade;
        varying float vAlong;
        varying float vCross;
        void main() {
          vFade = aFade;
          vAlong = position.z + 0.5; // 0 = trailing tail, 1 = bright leading head
          vCross = 1.0 - max(abs(position.x), abs(position.y)) * 1.9;
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying float vFade;
        varying float vAlong;
        varying float vCross;
        void main() {
          float head = smoothstep(0.0, 0.85, vAlong) * smoothstep(1.0, 0.78, vAlong);
          float cross = smoothstep(0.0, 1.0, max(vCross, 0.0));
          float a = clamp(vFade * uOpacity * head * cross * 1.65, 0.0, 0.92);
          if (a < 0.004) discard;
          // Warm-tinted leading edge fading to cool blue trailing wake for instant direction readability
          vec3 tint = mix(vec3(0.55, 0.78, 1.0), vec3(1.0, 0.97, 0.90), smoothstep(0.4, 0.95, vAlong));
          gl_FragColor = vec4(uColor * tint * (1.05 + 0.8 * vAlong), a);
        }`,
    });
    dustMesh = new T.InstancedMesh(dGeo, dustMat, MAX_DUST);
    dustMesh.frustumCulled = false;
    dustMesh.count = 0;
    nearGroup.add(dustMesh);
    dustData = Array.from({ length: MAX_DUST }, () => ({ x: 0, y: 0, z: 0, speed: 1, size: 0.06, tint: 0.5 }));

    // 2. Rocks & icy bodies (instanced procedural craggy rock, single harsh Sun light, no blue fill)
    const rGeo = makeRockGeometry(11);
    const rFade = new Float32Array(MAX_ROCKS);
    rGeo.setAttribute("aFade", new T.InstancedBufferAttribute(rFade, 1));
    rockMat = new T.ShaderMaterial({
      uniforms: {
        uSun: { value: new T.Vector3(DEFAULT_SUN.x, DEFAULT_SUN.y, DEFAULT_SUN.z).normalize() },
        uBase: { value: new T.Color(0.46, 0.43, 0.39) },
      },
      transparent: true,
      depthTest: true,
      depthWrite: true,
      vertexShader: `
        attribute float aFade;
        varying vec3 vN;
        varying vec3 vObj;
        varying float vFade;
        void main() {
          vFade = aFade;
          vObj = position;
          mat3 instN = mat3(instanceMatrix);
          vN = normalize(instN * normal);
          vec4 wp = instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 uSun;
        uniform vec3 uBase;
        varying vec3 vN;
        varying vec3 vObj;
        varying float vFade;
        void main() {
          if (vFade < 0.01) discard;
          vec3 N = normalize(vN);
          float mu = max(dot(N, uSun), 0.0);
          // Subtle regolith speckle variation in object space
          float speck = 0.84 + 0.16 * sin(vObj.x * 19.0 + vObj.y * 13.0) * cos(vObj.z * 17.0);
          vec3 c = uBase * speck * (0.025 + mu * 1.25);
          c = pow(max(c, vec3(0.0)), vec3(0.4545));
          gl_FragColor = vec4(c, vFade);
        }`,
    });
    rockMesh = new T.InstancedMesh(rGeo, rockMat, MAX_ROCKS);
    rockMesh.frustumCulled = false;
    rockMesh.count = 0;
    nearGroup.add(rockMesh);
    rockData = Array.from({ length: MAX_ROCKS }, () => ({
      active: false, x: 0, y: 0, z: -95, scale: 1, speed: 1, angle: 0, spin: 0.2, ax: 0, ay: 1, az: 0, seed: 0,
    }));

    // 3. Far-layer passing planet (1 sphere + 1 Saturn ring, shared across flybys)
    const pGeo = new T.SphereGeometry(1, 48, 32);
    planetMat = new T.ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uHasMap: { value: 0 },
        uBase: { value: new T.Color(0.7, 0.5, 0.4) },
        uSun: { value: new T.Vector3(DEFAULT_SUN.x, DEFAULT_SUN.y, DEFAULT_SUN.z).normalize() },
        uAlpha: { value: 0 },
        uBanded: { value: 0 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: true,
      vertexShader: `
        varying vec3 vN;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uHasMap;
        uniform vec3 uBase;
        uniform vec3 uSun;
        uniform float uAlpha;
        uniform float uBanded;
        varying vec3 vN;
        varying vec2 vUv;
        void main() {
          vec3 N = normalize(vN);
          vec3 albedo = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : uBase;
          if (uBanded > 0.5) {
            float band = 0.94 + 0.06 * sin(vUv.y * 28.0) + 0.08 * smoothstep(0.72, 0.98, abs(vUv.y * 2.0 - 1.0));
            albedo = uBase * band;
          }
          float mu = max(dot(N, uSun), 0.0);
          float softTerm = smoothstep(-0.04, 0.14, dot(N, uSun));
          vec3 c = albedo * (0.018 + (0.25 * softTerm + 0.95 * mu));
          gl_FragColor = vec4(c, uAlpha);
        }`,
    });
    planetMesh = new T.Mesh(pGeo, planetMat);
    planetMesh.visible = false;
    farScene.add(planetMesh);

    const ringGeo = new T.RingGeometry(1.24, 2.33, 64, 1);
    const rPos = ringGeo.attributes.position, rUv = ringGeo.attributes.uv;
    for (let i = 0; i < rPos.count; i++) {
      const dist = Math.hypot(rPos.getX(i), rPos.getY(i));
      rUv.setXY(i, (dist - 1.24) / (2.33 - 1.24), 0.5);
    }
    ringGeo.rotateX(Math.PI / 2);
    ringMat = new T.ShaderMaterial({
      uniforms: {
        uRing: { value: null },
        uAlpha: { value: 0 },
        uSun: { value: new T.Vector3(DEFAULT_SUN.x, DEFAULT_SUN.y, DEFAULT_SUN.z).normalize() },
      },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vUv = uv;
          vW = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uRing;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          vec3 t = texture2D(uRing, vec2(vUv.x, 0.5)).rgb;
          float a = clamp(1.0 - exp(-5.0 * t.r * t.r), 0.0, 0.9) * uAlpha;
          if (a < 0.01) discard;
          vec3 c = vec3(0.95, 0.88, 0.76) * max(t.g, 0.25);
          gl_FragColor = vec4(c, a);
        }`,
    });
    ringMesh = new T.Mesh(ringGeo, ringMat);
    ringMesh.visible = false;
    planetMesh.add(ringMesh);

    // 4. Far-layer passing star billboard (used outside heliosphere on star:* marks)
    const sGeo = new T.PlaneGeometry(1, 1);
    starMat = new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color(1, 0.95, 0.85) }, uAlpha: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv - 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          float r2 = dot(vUv, vUv);
          float g = exp(-r2 * 140.0) * 1.4 + exp(-r2 * 22.0) * 0.45;
          float a = clamp(g * uAlpha, 0.0, 1.0);
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColor * g, a);
        }`,
    });
    starMesh = new T.Mesh(sGeo, starMat);
    starMesh.visible = false;
    farScene.add(starMesh);

    // 5. Far-layer distant comets (inner Solar System only; straight anti-solar gas tail + curved orbital-tangent dust tail!)
    const nucGeo = makeRockGeometry(23);
    const nucMat = new T.MeshBasicMaterial({ color: 0x262422 });
    const ionGeo = new T.ConeGeometry(1, 1, 14, 1, true);
    ionGeo.translate(0, 0.5, 0);
    ionGeo.rotateX(Math.PI / 2); // +Z axis = tail direction
    const dustCurveGeo = makeCurvedDustTailGeo(18, 12);
    const makeTailMat = (r, g, b, mult, power) => new T.ShaderMaterial({
      uniforms: { uCol: { value: new T.Color(r, g, b) }, uAlpha: { value: 0 }, uMult: { value: mult }, uPow: { value: power } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader: `
        varying float vLen;
        varying float vBand;
        varying vec3 vN;
        varying vec3 vMv;
        void main() {
          vLen = clamp(position.z, 0.0, 1.0);
          vBand = uv.x;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vMv = mv.xyz;
          vN = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uCol;
        uniform float uAlpha;
        uniform float uMult;
        uniform float uPow;
        varying float vLen;
        varying float vBand;
        varying vec3 vN;
        varying vec3 vMv;
        void main() {
          // Soft Fresnel edge falloff removes hard cone edges completely
          float edgeSoft = pow(abs(dot(normalize(vN), normalize(-vMv))), 2.2);
          // Non-periodic layered filament wisps (no zebra stripes!)
          float wisp = 0.76 + 0.14 * sin(vBand * 11.3 + vLen * 3.1) + 0.10 * sin(vBand * 23.7 - vLen * 5.4);
          float headFade = smoothstep(0.0, 0.11, vLen);
          float a = pow(max(1.0 - vLen, 0.0), uPow) * headFade * edgeSoft * wisp * uAlpha * uMult;
          if (a < 0.003) discard;
          gl_FragColor = vec4(uCol * (0.95 + 0.45 * (1.0 - vLen)), a);
        }`,
    });
    for (let i = 0; i < 2; i++) {
      const grp = new T.Group();
      grp.visible = false;
      const nuc = new T.Mesh(nucGeo, nucMat);
      nuc.scale.setScalar(22);
      const ionMat = makeTailMat(0.42, 0.74, 1.0, 0.68, 1.80);
      const ion = new T.Mesh(ionGeo, ionMat);
      ion.scale.set(24, 24, 640);
      const dustTailMat = makeTailMat(1.0, 0.84, 0.60, 0.54, 1.42);
      const dustTail = new T.Mesh(dustCurveGeo, dustTailMat);
      dustTail.scale.set(310, 230, 490);
      const coma = new T.Mesh(sGeo, new T.ShaderMaterial({
        uniforms: { uAlpha: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uAlpha; varying vec2 vUv; void main(){ float r = dot(vUv, vUv); float a = (exp(-r*72.0)*0.34 + exp(-r*16.0)*0.16) * uAlpha; gl_FragColor = vec4(0.68, 0.88, 1.0, a); }`,
      }));
      coma.scale.setScalar(92);
      grp.add(nuc, ion, dustTail, coma);
      farScene.add(grp);
      comets.push({
        active: false, grp, nuc, nucMat: null, asset: null, spin: 0.09 + i * 0.03, angle: i * 1.7,
        ion, dustTail, coma, ionMat, dustTailMat, invQ: new T.Quaternion(), localSun: new T.Vector3(),
        pos: new T.Vector3(), vel: new T.Vector3(), t: 0, dur: 18,
      });
    }

    resetPools();
  }

  function startFlyby(pick, driftDir) {
    const isCalm = !!calm?.matches;
    const dur = isCalm ? 12 : 9.0 + rand() * 3.0;
    makeBasis(driftDir, tmpSide, tmpUp);
    // Keep the passing planet in the open right half of the frame (clear of the left #watch panel)
    // and alternate subtly only when clear.
    const sideSign = pick.kind === "planet" ? 1 : (rand() < 0.5 ? -1 : 1);
    const lat = (pick.kind === "planet" ? 420 + rand() * 110 : 580 + rand() * 200) * sideSign;
    const elev = pick.kind === "planet" ? 90 + rand() * 90 : (rand() - 0.5) * 240;
    const rad = pick.kind === "planet" ? (PLANET_RAD[pick.bodyId] || 76) : 130;
    const file = pick.kind === "planet" ? PLANET_FILES[pick.bodyId] : null;
    if (pick.kind === "planet") {
      const tex = loadPlanetTex(file);
      planetMat.uniforms.uMap.value = tex;
      planetMat.uniforms.uHasMap.value = tex ? 1 : 0;
      const rgb = PLANET_COLORS[pick.bodyId] || [0.7, 0.7, 0.7];
      planetMat.uniforms.uBase.value.setRGB(rgb[0], rgb[1], rgb[2]);
      planetMat.uniforms.uBanded.value = pick.bodyId === "Uranus" ? 1 : 0;
      planetMesh.scale.setScalar(rad);
      if (pick.bodyId === "Saturn") {
        ringMat.uniforms.uRing.value = loadPlanetTex("saturn_rings_uvis.png");
        ringMesh.visible = true;
        planetMesh.rotation.set(0.46, 0, 0.25);
      } else {
        ringMesh.visible = false;
        planetMesh.rotation.set(0, rand() * Math.PI * 2, 0.1);
      }
      starMesh.visible = false;
    } else {
      const sp = String(pick.body?.spectrum || "G")[0].toUpperCase();
      const rgb = SPECTRAL_RGB[sp] || SPECTRAL_RGB.G;
      starMat.uniforms.uColor.value.setRGB(rgb[0], rgb[1], rgb[2]);
      starMesh.scale.setScalar(260);
      planetMesh.visible = false;
    }
    flyby = {
      kind: pick.kind,
      id: pick.id,
      bodyId: pick.bodyId,
      t: 0,
      dur,
      side: tmpSide.clone(),
      up: tmpUp.clone(),
      lat,
      elev,
      dir: driftDir.clone(),
    };
  }

  function spawnRock(r, driftDir, camPos, randomAlong = false) {
    makeBasis(driftDir, tmpSide, tmpUp);
    for (let attempt = 0; attempt < 24; attempt++) {
      const ahead = randomAlong ? (ROCK_SPAWN_MIN - rand() * 140) : (ROCK_SPAWN_MIN + rand() * (ROCK_SPAWN_MAX - ROCK_SPAWN_MIN));
      const lat = (rand() - 0.5) * 86;
      const elev = (rand() - 0.5) * 62;
      tmpPos.copy(driftDir).multiplyScalar(-ahead)
        .addScaledVector(tmpSide, lat)
        .addScaledVector(tmpUp, elev);
      if (clearsSafety(tmpPos, driftDir, SHIP_SAFE_R + r.scale * 1.45 + 1.2, camPos, CAM_SAFE_R + r.scale * 1.45 + 0.8)) {
        r.x = tmpPos.x; r.y = tmpPos.y; r.z = tmpPos.z;
        r.active = true;
        return true;
      }
    }
    r.active = false;
    return false;
  }

  function spawnComet(c, driftDir) {
    makeBasis(driftDir, tmpSide, tmpUp);
    const sideSign = rand() < 0.5 ? -1 : 1;
    const lat = (900 + rand() * 700) * sideSign;
    const elev = (rand() - 0.5) * 520;
    c.pos.copy(driftDir).multiplyScalar(-2600).addScaledVector(tmpSide, lat).addScaledVector(tmpUp, elev);
    c.vel.copy(driftDir).multiplyScalar(220 + rand() * 90);
    c.t = 0;
    c.dur = 18 + rand() * 10;
    c.active = true;
  }

  function hide() {
    visible = false;
    farHasContent = false;
    nearGroup.visible = false;
    if (planetMesh) planetMesh.visible = false;
    if (starMesh) starMesh.visible = false;
    for (const c of comets) c.grp.visible = false;
    activeCounts = { dust: 0, rocks: 0, comets: 0, flyby: null };
  }

  function setMode(next) {
    mode = next === "realistic" ? "realistic" : "cinematic";
    if (mode === "realistic") hide();
  }

  function update({ ship, dt = 0.016, rot, viewMode = "true", paceFactor = 1, jumpK = 0, orbitOn = false, aspect = 16 / 9, renderer = null, distMult = 1 } = {}) {
    if (renderer) lastRenderer = renderer;
    if (mode !== "cinematic" || !ship) {
      hide();
      return;
    }
    const t0 = performance.now();
    build();
    loadRocksLazy();
    visible = true;
    nearGroup.visible = true;

    const isCalm = !!calm?.matches;
    const stepDt = Math.max(0, Math.min(0.1, dt));
    const motion = driftVector(ship, { paceFactor, calm: isCalm, jumpK, orbitOn });
    curSpeedKms = motion.speedKms;
    curDrift.copy(motion.dir);
    smoothSpeed += (motion.visual - smoothSpeed) * (1 - Math.exp(-5.5 * stepDt));
    if (motion.visual === 0 && smoothSpeed < 0.02) smoothSpeed = 0;

    // Zone from true heliocentric distance
    const sunDistAU = sunPlace ? ship.to(sunPlace, tmpSun).length() * LY_TO_AU : Infinity;
    const beta = ship.course?.mode === "real" ? (ship.course.state?.beta || 0) : 0;
    curZone = zoneOf(sunDistAU, { beta, view: viewMode });

    // Real Sun direction in ship-local frame
    tmpInv.copy(ship.orientation).invert();
    if (sunPlace) {
      ship.to(sunPlace, tmpSun);
      if (tmpSun.lengthSq() > 1e-24) tmpSun.normalize().applyQuaternion(tmpInv);
      else tmpSun.set(DEFAULT_SUN.x, DEFAULT_SUN.y, DEFAULT_SUN.z).normalize();
    } else {
      tmpSun.set(DEFAULT_SUN.x, DEFAULT_SUN.y, DEFAULT_SUN.z).normalize();
    }
    rockMat.uniforms.uSun.value.copy(tmpSun);
    planetMat.uniforms.uSun.value.copy(tmpSun);
    ringMat.uniforms.uSun.value.copy(tmpSun);

    // Camera position in ship-local frame (mirrors exterior.mjs)
    const id = ship.craft?.id;
    const distance = Math.max(28, (id === "mobula" ? 21 : 16) / Math.max(0.2, aspect)) * Math.max(1, distMult || 1);
    const offset = aspect < 1 ? 0.19 : 0.119;
    const shoulder = Math.max(0, Math.min(0.27, (aspect - 1) * 0.28));
    tmpCam.set(distance * shoulder, distance * offset, distance);
    if (rot) tmpCam.applyQuaternion(rot);

    // Track course changes for mark detection (one cached marks() call per course).
    // If resuming mid-voyage (e.g. after reload or time skip), mark already-passed items so stale
    // inner-system planets never fire in interstellar space.
    if (ship.course !== lastCourse) {
      lastCourse = ship.course || null;
      cachedMarks = lastCourse ? marks(lastCourse, list) : null;
      triggered.clear();
      flyby = null;
      if (lastCourse && cachedMarks && (lastCourse.state?.x || 0) > 0) {
        const curX = lastCourse.state.x;
        for (const m of cachedMarks) {
          if (m.x !== undefined && m.id && (m.id.startsWith("orbit:") || m.id.startsWith("star:")) && curX >= m.x) {
            triggered.add(m.id);
          }
        }
      }
    }

    // 1. Update dust streaks — bold, direction-readable parallax ribbons around the ship
    const targetDust = Math.round(MAX_DUST * curZone.dustDensity * (isCalm ? 0.35 : 1));
    const dFadeAttr = dustMesh.geometry.attributes.aFade;
    const streakLen = isCalm ? 0.14 : (0.95 + Math.min(5.2, smoothSpeed * 0.24));
    const moveDust = smoothSpeed > 0.005;
    dustMesh.count = targetDust;
    dustMat.uniforms.uOpacity.value = moveDust ? Math.min(0.95, 0.56 + (smoothSpeed / 12) * 0.38) * (curZone.relativistic ? 0.65 : 1) : 0;
    tmpQuat.setFromUnitVectors(zVec, motion.dir);

    let localMinShip = Infinity;
    let localMinCam = Infinity;
    const hx = DUST_BOX_X * 0.5, hy = DUST_BOX_Y * 0.5, hz = DUST_BOX_Z * 0.5;
    for (let i = 0; i < targetDust; i++) {
      const d = dustData[i];
      if (moveDust) {
        d.x += motion.dir.x * smoothSpeed * d.speed * stepDt;
        d.y += motion.dir.y * smoothSpeed * d.speed * stepDt;
        d.z += motion.dir.z * smoothSpeed * d.speed * stepDt;
        if (d.x > hx) d.x -= DUST_BOX_X; else if (d.x < -hx) d.x += DUST_BOX_X;
        if (d.y > hy) d.y -= DUST_BOX_Y; else if (d.y < -hy) d.y += DUST_BOX_Y;
        if (d.z > hz) d.z -= DUST_BOX_Z; else if (d.z < -hz) d.z += DUST_BOX_Z;
      }
      pushOutsideSafety(d, motion.dir, SHIP_SAFE_R, tmpCam, CAM_SAFE_R);
      const sd = Math.hypot(d.x, d.y, d.z);
      const cd = Math.hypot(d.x - tmpCam.x, d.y - tmpCam.y, d.z - tmpCam.z);
      if (sd < localMinShip) localMinShip = sd;
      if (cd < localMinCam) localMinCam = cd;
      // Smooth edge fade so wrapped grains never pop in or out
      const boxMax = Math.max(Math.abs(d.x) / hx, Math.abs(d.y) / hy, Math.abs(d.z) / hz);
      const edgeFade = Math.max(0, Math.min(1, (1 - boxMax) * 5.0));
      const nearFade = Math.max(0, Math.min(1, (sd - SHIP_SAFE_R) / 5.0));
      dFadeAttr.setX(i, edgeFade * nearFade);

      tmpPos.set(d.x, d.y, d.z);
      const w = isCalm ? d.size * 1.3 : d.size * 0.95;
      tmpScale.set(w, w, isCalm ? w * 1.35 : streakLen * (0.7 + d.tint * 0.85));
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      dustMesh.setMatrixAt(i, tmpMat);
    }
    dustMesh.instanceMatrix.needsUpdate = true;
    dFadeAttr.needsUpdate = true;

    // 2. Update rocks / icy bodies (near layer, shares ship depth buffer! Uses Blender 3-LOD meshes once loaded)
    const showRocks = (curZone.rocks || curZone.ice) && smoothSpeed > 0.02;
    const targetRocks = showRocks ? (curZone.rocks ? (isCalm ? 4 : 10) : (isCalm ? 1 : 3)) : 0;
    const mobile = isMobileDevice();
    let liveRocks = 0;
    let c0 = 0, c1 = 0, c2 = 0;
    if (rocksReady && rockSlots.length) {
      rockMesh.visible = false;
      rockLodGroup.visible = showRocks;
      for (let i = 0; i < MAX_ROCKS; i++) {
        const r = rockData[i];
        const slot = rockSlots[i];
        if (!slot) continue;
        if (i >= targetRocks) { r.active = false; slot.mesh.visible = false; continue; }
        if (!r.active) spawnRock(r, motion.dir, tmpCam, liveRocks < targetRocks / 2);
        if (!r.active) { slot.mesh.visible = false; continue; }
        r.x += motion.dir.x * smoothSpeed * r.speed * stepDt;
        r.y += motion.dir.y * smoothSpeed * r.speed * stepDt;
        r.z += motion.dir.z * smoothSpeed * r.speed * stepDt;
        r.angle += (r.spin * 0.65 + (slot.asset.spinRate || 0.12) * Math.sign(r.spin || 1)) * stepDt * (isCalm ? 0.3 : 1);
        const sd = Math.hypot(r.x, r.y, r.z);
        if (sd > ROCK_CULL_R) {
          spawnRock(r, motion.dir, tmpCam, false);
          if (!r.active) { slot.mesh.visible = false; continue; }
        }
        const curSd = Math.hypot(r.x, r.y, r.z);
        const cd = Math.hypot(r.x - tmpCam.x, r.y - tmpCam.y, r.z - tmpCam.z);
        if (curSd < localMinShip) localMinShip = curSd;
        if (cd < localMinCam) localMinCam = cd;
        // Distance-based LOD selection (desktop: 0/1/2; mobile: 1/2)
        let lodIdx = 2;
        if (!mobile && cd < 38) lodIdx = 0;
        else if (cd < 68) lodIdx = 1;
        const wantGeo = slot.asset.lods[lodIdx];
        if (slot.mesh.geometry !== wantGeo) slot.mesh.geometry = wantGeo;
        if (lodIdx === 0) c0++; else if (lodIdx === 1) c1++; else c2++;
        const fade = Math.max(0, Math.min(1, (104 - curSd) / 24)) * Math.max(0, Math.min(1, (curSd - SHIP_SAFE_R) / 4));
        slot.mesh.visible = fade > 0.01;
        slot.mesh.position.set(r.x, r.y, r.z);
        tmpAxis.set(r.ax, r.ay, r.az);
        slot.mesh.quaternion.setFromAxisAngle(tmpAxis, r.angle);
        slot.mesh.scale.setScalar(r.scale * 1.35);
        // Transform harsh Sun direction into rock's object space for crisp object-space normal map lighting
        slot.invQ.copy(slot.mesh.quaternion).invert();
        slot.localSun.copy(tmpSun).applyQuaternion(slot.invQ);
        slot.mat.uniforms.uSun.value.copy(slot.localSun);
        // Opaque screen-door fade (never toggles mat.transparent at runtime, zero star bleed!)
        slot.mat.uniforms.uFade.value = fade;
        if (curZone.ice) slot.mat.uniforms.uTint.value.setRGB(1.45, 1.65, 1.92);
        else slot.mat.uniforms.uTint.value.setRGB(1, 1, 1);
        liveRocks++;
      }
      rockLodCounts = { lod0: c0, lod1: c1, lod2: c2 };
    } else {
      rockLodGroup.visible = false;
      rockMesh.visible = true;
      if (curZone.ice) rockMat.uniforms.uBase.value.setRGB(0.68, 0.76, 0.84);
      else rockMat.uniforms.uBase.value.setRGB(0.46, 0.43, 0.39);
      const rFadeAttr = rockMesh.geometry.attributes.aFade;
      for (let i = 0; i < MAX_ROCKS; i++) {
        const r = rockData[i];
        if (i >= targetRocks) { r.active = false; continue; }
        if (!r.active) spawnRock(r, motion.dir, tmpCam, liveRocks < targetRocks / 2);
        if (!r.active) continue;
        r.x += motion.dir.x * smoothSpeed * r.speed * stepDt;
        r.y += motion.dir.y * smoothSpeed * r.speed * stepDt;
        r.z += motion.dir.z * smoothSpeed * r.speed * stepDt;
        r.angle += r.spin * stepDt * (isCalm ? 0.3 : 1);
        const sd = Math.hypot(r.x, r.y, r.z);
        const cd = Math.hypot(r.x - tmpCam.x, r.y - tmpCam.y, r.z - tmpCam.z);
        if (sd > ROCK_CULL_R) {
          spawnRock(r, motion.dir, tmpCam, false);
          if (!r.active) continue;
        } else {
          if (sd < localMinShip) localMinShip = sd;
          if (cd < localMinCam) localMinCam = cd;
        }
        const dist = Math.hypot(r.x, r.y, r.z);
        const fade = Math.max(0, Math.min(1, (104 - dist) / 24)) * Math.max(0, Math.min(1, (dist - SHIP_SAFE_R) / 4));
        rFadeAttr.setX(liveRocks, fade);
        tmpPos.set(r.x, r.y, r.z);
        tmpAxis.set(r.ax, r.ay, r.az);
        tmpQuat.setFromAxisAngle(tmpAxis, r.angle);
        tmpScale.setScalar(r.scale);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        rockMesh.setMatrixAt(liveRocks, tmpMat);
        liveRocks++;
      }
      rockMesh.count = liveRocks;
      rockMesh.instanceMatrix.needsUpdate = true;
      rFadeAttr.needsUpdate = true;
      rockLodCounts = { lod0: 0, lod1: 0, lod2: liveRocks };
    }

    // 3. Far-layer passing planet / star flyby (from real journey marks)
    farHasContent = false;
    if (lastCourse && !orbitOn && smoothSpeed > 0.02) {
      const picked = pickFlyby(lastCourse, list, ship, triggered, { active: flyby, cachedMarks });
      if (picked && (picked.kind === "planet" || curZone.starPass)) startFlyby(picked, motion.dir);
    }
    if (flyby) {
      flyby.t += stepDt;
      const u = flyby.t / flyby.dur;
      if (u >= 1 || orbitOn) {
        flyby = null;
        planetMesh.visible = false;
        starMesh.visible = false;
      } else {
        // Starts far ahead inside the open forward FOV, grows dramatically as it sweeps past one side, then recedes.
        const along = -3800 + u * 4700;
        const fade = Math.min(1, u / 0.08) * Math.min(1, (1 - u) / 0.14);
        tmpPos.copy(flyby.dir).multiplyScalar(along)
          .addScaledVector(flyby.side, flyby.lat)
          .addScaledVector(flyby.up, flyby.elev);
        if (flyby.kind === "planet") {
          planetMesh.visible = true;
          planetMesh.position.copy(tmpPos);
          planetMat.uniforms.uAlpha.value = fade;
          ringMat.uniforms.uAlpha.value = fade;
          planetMesh.rotation.y += stepDt * 0.035;
        } else {
          starMesh.visible = true;
          starMesh.position.copy(tmpPos);
          if (rot) starMesh.quaternion.copy(rot);
          starMat.uniforms.uAlpha.value = fade;
        }
        farHasContent = true;
      }
    } else {
      planetMesh.visible = false;
      starMesh.visible = false;
    }

    // 4. Far-layer distant comets (inner Solar System only; straight anti-solar gas tail + curved dust tail!)
    let liveComets = 0;
    const tailAxes = cometTailAxes(tmpSun);
    tmpBasisX.set(tailAxes.dustTangent.x, tailAxes.dustTangent.y, tailAxes.dustTangent.z);
    tmpBasisY.set(tailAxes.up.x, tailAxes.up.y, tailAxes.up.z);
    tmpBasisZ.set(tailAxes.antiSun.x, tailAxes.antiSun.y, tailAxes.antiSun.z);
    tmpBasisM.makeBasis(tmpBasisX, tmpBasisY, tmpBasisZ);
    tmpQuat.setFromRotationMatrix(tmpBasisM);
    lastCometTailInfo = {
      antiSun: [tailAxes.antiSun.x, tailAxes.antiSun.y, tailAxes.antiSun.z],
      dustTangent: [tailAxes.dustTangent.x, tailAxes.dustTangent.y, tailAxes.dustTangent.z],
      dustDependsOnDrift: false,
    };
    if (curZone.comets && !orbitOn && smoothSpeed > 0.05) {
      cometCooldown -= stepDt;
      if (cometCooldown <= 0) {
        const slot = comets.find(c => !c.active);
        if (slot) spawnComet(slot, motion.dir);
        cometCooldown = 14 + rand() * 14;
      }
    }
    for (const c of comets) {
      if (!c.active) { c.grp.visible = false; continue; }
      if (!curZone.comets || orbitOn) { c.active = false; c.grp.visible = false; continue; }
      c.t += stepDt;
      const u = c.t / c.dur;
      if (u >= 1) { c.active = false; c.grp.visible = false; continue; }
      c.pos.addScaledVector(c.vel, stepDt);
      const fade = Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.18);
      c.grp.visible = true;
      c.grp.position.copy(c.pos);
      c.angle += (c.asset?.spinRate || c.spin) * stepDt * (isCalm ? 0.3 : 1);
      c.nuc.rotation.set(0.35, c.angle, 0.18);
      if (c.nucMat) {
        c.invQ.copy(c.nuc.quaternion).invert();
        c.localSun.copy(tmpSun).applyQuaternion(c.invQ);
        c.nucMat.uniforms.uSun.value.copy(c.localSun);
        c.nucMat.uniforms.uFade.value = fade;
      }
      // Straight gas/ion tail points STRICTLY opposite the Sun (never along travel velocity!)
      c.ion.quaternion.setFromUnitVectors(zVec, tmpBasisZ);
      // Curved warm dust tail lies in the solar-orbital plane perpendicular to -sunDir (independent of ship velocity!)
      c.dustTail.quaternion.copy(tmpQuat);
      c.ionMat.uniforms.uAlpha.value = fade;
      c.dustTailMat.uniforms.uAlpha.value = fade;
      c.coma.position.copy(tmpSun).multiplyScalar(14); // slightly sunward asymmetric coma
      c.coma.material.uniforms.uAlpha.value = fade;
      if (rot) c.coma.quaternion.copy(rot);
      farHasContent = true;
      liveComets++;
    }

    minShipClear = localMinShip;
    minCamClear = localMinCam;
    activeCounts = { dust: targetDust, rocks: liveRocks, comets: liveComets, flyby: flyby ? flyby.id : null };
    curFrameMs = performance.now() - t0;
  }

  function drawFar(r, aspect, rot) {
    if (mode !== "cinematic" || !visible || !farHasContent) return;
    const t0 = performance.now();
    farCam.aspect = aspect;
    farCam.fov = aspect < 1 ? 60 : 47;
    farCam.updateProjectionMatrix();
    farCam.quaternion.copy(rot);
    farCam.position.set(0, 0, 0);
    r.clearDepth();
    r.render(farScene, farCam);
    curFrameMs += performance.now() - t0;
  }

  const debug = {
    get mode() { return mode; },
    setMode(m) { setMode(m); },
    get zone() { return curZone.zone; },
    get relativistic() { return curZone.relativistic; },
    get drift() { return [curDrift.x, curDrift.y, curDrift.z]; },
    get speedKms() { return curSpeedKms; },
    get visualSpeed() { return smoothSpeed; },
    get counts() { return { ...activeCounts }; },
    get rocksReady() { return rocksReady; },
    get rockLodCounts() { return { ...rockLodCounts }; },
    get rockMeshCount() { return rockSlots.filter(s => s.mesh.visible).length; },
    get cometTailInfo() { return { ...lastCometTailInfo }; },
    get frameMs() { return curFrameMs; },
    get minShipClearance() { return minShipClear; },
    get minCamClearance() { return minCamClear; },
    memory() {
      if (!lastRenderer) return null;
      return { geometries: lastRenderer.info.memory.geometries, textures: lastRenderer.info.memory.textures };
    },
    reseed(n) { currentSeed = (Number(n) | 0); resetPools(); },
    // Also allow staging one comet nucleus up close for verification
    stageComet(bodyId = "comet_67p", along = -1200, lat = 460, elev = 190) {
      if (!built) build();
      const slot = comets[0];
      if (!slot) return false;
      const asset = cometAssets.find(a => a.id === bodyId) || cometAssets[0];
      if (asset) {
        slot.asset = asset;
        slot.nucMat = makeRockLodMaterial(asset.albedo, asset.nm, asset.ao, true);
        slot.nuc.geometry = asset.lods[1];
        slot.nuc.material = slot.nucMat;
      }
      makeBasis(curDrift, tmpSide, tmpUp);
      slot.pos.copy(curDrift).multiplyScalar(along).addScaledVector(tmpSide, lat).addScaledVector(tmpUp, elev);
      slot.vel.set(0, 0, 0);
      slot.t = 6; slot.dur = 40; slot.active = true;
      return true;
    },
    triggerComet(along = -1350, lat = 480, elev = 120) {
      if (!built) build();
      const slot = comets[0];
      if (!slot) return false;
      makeBasis(curDrift, tmpSide, tmpUp);
      slot.pos.copy(curDrift).multiplyScalar(along).addScaledVector(tmpSide, lat).addScaledVector(tmpUp, elev);
      slot.vel.copy(curDrift).multiplyScalar(80);
      slot.t = 4; slot.dur = 26; slot.active = true;
      return true;
    },
    // Places one specified Blender rock cleanly in sunlit view (returns false if not loaded yet)
    stageRock(bodyId = "bennu", distZ = 14, latX = 13, elevY = 5.5, scale = 5.2) {
      if (!rocksReady || !rockSlots.length) return false;
      const asset = rockAssets.find(a => a.id === bodyId) || rockAssets[0];
      const slot = rockSlots[0];
      const r = rockData[0];
      slot.asset = asset;
      slot.mesh.geometry = asset.lods[0];
      slot.mat.uniforms.uBase.value.setRGB(asset.albedo[0], asset.albedo[1], asset.albedo[2]);
      slot.mat.uniforms.uNM.value = asset.nm;
      slot.mat.uniforms.uAO.value = asset.ao;
      r.active = true; r.x = latX; r.y = elevY; r.z = distZ; r.scale = scale / 1.35; r.speed = 0; r.spin = 0;
      return true;
    },
    // Returns normalized screen position [u, v] of rock slot 0 using the active camera (for exact 200% zoom crops)
    projectRock(aspect = 16 / 9, rotArr = null) {
      const slot = rockSlots[0];
      if (!slot || !slot.mesh.visible) return null;
      const cam = new T.PerspectiveCamera(aspect < 1 ? 60 : 47, aspect, 0.5, 110);
      if (rotArr) cam.quaternion.set(rotArr[0], rotArr[1], rotArr[2], rotArr[3]);
      cam.position.set(0, 0, 34);
      if (rotArr) cam.position.applyQuaternion(cam.quaternion);
      cam.updateMatrixWorld();
      const v = slot.mesh.position.clone().project(cam);
      return [(v.x + 1) * 0.5, (1 - v.y) * 0.5];
    },
    triggerFlyby(bodyId) {
      if (!built) build();
      const body = list.find(p => p.id === bodyId);
      if (!body) return false;
      startFlyby({ kind: body.type === "star" ? "star" : "planet", id: (body.type === "star" ? "star:" : "orbit:") + body.id, bodyId: body.id, body }, curDrift);
      return true;
    },
  };

  return { nearGroup, update, drawFar, hide, setMode, get mode() { return mode; }, debug };
}
