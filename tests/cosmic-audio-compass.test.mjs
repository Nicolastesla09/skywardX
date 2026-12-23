import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const UX = require("../app/ui/ux-controls.js");
const AudioEngine = require("../assets/physics-audio.js");
const LiveSim = require("../app/physics/live-sim-canvas.js");

function makeMockAudioContextClass() {
  return class MockAudioContext {
    constructor() {
      this.state = "running";
      this.currentTime = 0;
      this.sampleRate = 44100;
      this.destination = { id: "dest" };
    }
    resume() {
      this.state = "running";
    }
    createGain() {
      const param = {
        value: 1,
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
        setTargetAtTime() {},
        cancelScheduledValues() {},
      };
      return { gain: param, connect() {}, disconnect() {} };
    }
    createOscillator() {
      const freq = {
        value: 440,
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
      };
      return {
        type: "sine",
        frequency: freq,
        connect() {},
        start() {},
        stop() {},
        disconnect() {},
      };
    }
    createBiquadFilter() {
      return {
        type: "lowpass",
        frequency: { value: 300, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        Q: { value: 1 },
        connect() {},
        disconnect() {},
      };
    }
    createDynamicsCompressor() {
      return {
        threshold: { value: -14 },
        ratio: { value: 4 },
        connect() {},
        disconnect() {},
      };
    }
    createDelay() {
      return {
        delayTime: { value: 0.3 },
        connect() {},
        disconnect() {},
      };
    }
    createBuffer(_ch, len, sr) {
      const arr = new Float32Array(len);
      return { sampleRate: sr, getChannelData: () => arr };
    }
    createBufferSource() {
      return {
        buffer: null,
        loop: false,
        connect() {},
        start() {},
        stop() {},
        disconnect() {},
      };
    }
  };
}

function makeMockCanvasCtx() {
  const ops = [];
  const makeGrad = () => ({ addColorStop: () => {} });
  return {
    ops,
    clearRect: (...a) => ops.push(["clearRect", ...a]),
    fillRect: (...a) => ops.push(["fillRect", ...a]),
    beginPath: () => ops.push(["beginPath"]),
    closePath: () => ops.push(["closePath"]),
    moveTo: (...a) => ops.push(["moveTo", ...a]),
    lineTo: (...a) => ops.push(["lineTo", ...a]),
    arc: (...a) => ops.push(["arc", ...a]),
    ellipse: (...a) => ops.push(["ellipse", ...a]),
    bezierCurveTo: (...a) => ops.push(["bezierCurveTo", ...a]),
    stroke: () => ops.push(["stroke"]),
    fill: () => ops.push(["fill"]),
    fillText: (...a) => ops.push(["fillText", ...a]),
    setLineDash: () => {},
    save: () => ops.push(["save"]),
    restore: () => ops.push(["restore"]),
    translate: () => {},
    rotate: () => {},
    setTransform: () => {},
    createLinearGradient: makeGrad,
  };
}

test("UX.computeCompassClearance lifts compass above bottom overlays and hides gracefully when squeezed", () => {
  // Baseline with no overlay
  const base = UX.computeCompassClearance({
    stageHeight: 700,
    baseBottom: 50,
    overlayOcclusion: 0,
    topLimit: 443,
  });
  assert.equal(base.bottomPx, 50);
  assert.equal(base.heightPx, 144);
  assert.equal(base.tiny, false);

  // Detail sheet at peek + story bar on 844px viewport (stageHeight=700, occ=135)
  const peek844 = UX.computeCompassClearance({
    stageHeight: 700,
    baseBottom: 50,
    overlayOcclusion: 135,
    topLimit: 443,
  });
  assert.equal(peek844.bottomPx, 145);
  assert.equal(peek844.heightPx, 112);
  assert.equal(peek844.tiny, false);

  // Shorter phone (stageHeight=560) collapses cleanly to tiny instead of overlapping top HUD / globe
  const peek680 = UX.computeCompassClearance({
    stageHeight: 560,
    baseBottom: 50,
    overlayOcclusion: 135,
    topLimit: 365,
  });
  assert.equal(peek680.bottomPx, 145);
  assert.equal(peek680.heightPx, 50);
  assert.equal(peek680.tiny, true);

  // Half/full Physics Lab collapses compass safely with zero negative height
  const fullSheet = UX.computeCompassClearance({
    stageHeight: 700,
    baseBottom: 50,
    overlayOcclusion: 380,
    topLimit: 443,
  });
  assert.equal(fullSheet.bottomPx, 390);
  assert.equal(fullSheet.heightPx, 0);
  assert.equal(fullSheet.tiny, true);
});

test("SkyPhysicsAudio exposes >=14 cosmic sounds including NGC 7293, nebulae & planets with object mapping and clean playback", () => {
  const catalog = AudioEngine.getCatalog();
  assert.ok(catalog.length >= 14, `Expected >=14 catalog sounds, got ${catalog.length}`);

  const expectedIds = [
    "ngc7293", "perseus_bh", "pillars_m16", "orion_m42", "ring_m57",
    "saturn", "jupiter", "mars", "neptune", "sun", "earth_chorus",
    "crab", "msp", "gw",
  ];
  for (const id of expectedIds) {
    const meta = AudioEngine.getSoundMeta(id);
    assert.ok(meta, `Missing cosmic sound ${id}`);
    assert.ok(meta.nameVi && meta.nameEn, `Missing bilingual names for ${id}`);
    assert.ok(meta.descVi && meta.descEn, `Missing bilingual descriptions for ${id}`);
    assert.ok(meta.methodVi && meta.methodEn, `Missing provenance method for ${id}`);
  }
  assert.equal(AudioEngine.getSoundMeta("ngc7293").provenance, "illustrative");

  // Verify object mappings
  const objCases = [
    [{ id: "NGC7293", type: "nebula" }, "ngc7293"],
    [{ id: "C63", type: "nebula" }, "ngc7293"],
    [{ id: "Saturn", type: "planet" }, "saturn"],
    [{ id: "Jupiter", type: "planet" }, "jupiter"],
    [{ id: "Mars", type: "planet" }, "mars"],
    [{ id: "Neptune", type: "planet" }, "neptune"],
    [{ id: "Sun", type: "planet" }, "sun"],
    [{ id: "Earth", type: "planet" }, "earth_chorus"],
    [{ id: "M42", type: "nebula" }, "orion_m42"],
    [{ id: "M16", type: "nebula" }, "pillars_m16"],
    [{ id: "M57", type: "nebula" }, "ring_m57"],
    [{ id: "M1", type: "nebula" }, "crab"],
    [{ id: "SgrA", type: "blackhole" }, "perseus_bh"],
    [{ id: "M87", type: "galaxy" }, "perseus_bh"],
  ];
  for (const [obj, soundId] of objCases) {
    const mapped = AudioEngine.getSoundForObject(obj);
    assert.equal(mapped && mapped.id, soundId, `Expected ${obj.id} -> ${soundId}`);
  }
  assert.equal(AudioEngine.getSoundForObject({ id: "Moon", type: "moon" }).id, "planet", "the Moon now has an orbital-period note");

  // Test synthesis lifecycle & timer cleanup across all modes under MockAudioContext
  const prevCtor = globalThis.AudioContext;
  globalThis.AudioContext = makeMockAudioContextClass();
  try {
    for (const id of expectedIds) {
      assert.equal(AudioEngine.playPhysicsMode(id), id);
      assert.equal(AudioEngine.getState().physicsMode, id);
    }
    assert.equal(AudioEngine.toggleMode("ngc7293"), "ngc7293");
    assert.equal(AudioEngine.toggleMode("ngc7293"), "off");
    assert.equal(AudioEngine.playPhysicsMode("unknown_bogus_mode"), "off");
  } finally {
    AudioEngine.playPhysicsMode("off");
    if (prevCtor === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = prevCtor;
  }
});

test("SkyPhysicsLiveSim displays dedicated HUD chips and renders frames for NGC 7293, Perseus BH & planets", () => {
  const badgeChecks = [
    ["ngc7293", "HELIX EYE • NGC 7293"],
    ["perseus_bh", "PERSEUS BH • B♭ -57 OCT"],
    ["saturn", "PLANET RADIO WAVE"],
    ["jupiter", "PLANET RADIO WAVE"],
    ["mars", "MARS WIND ACOUSTIC"],
    ["sun", "SOLAR HELIOSEISMOLOGY"],
    ["orion_m42", "NEBULA SONIFICATION"],
  ];
  for (const [src, expectedChip] of badgeChecks) {
    const hud = LiveSim.computePhysicsHudBadge({ tab: "media", sonifyOn: true, sonifySource: src });
    assert.equal(hud.chip, expectedChip);
    assert.equal(hud.badge, "AUDIO LIVE");

    const ctx = makeMockCanvasCtx();
    LiveSim.renderFrame(ctx, 340, 112, 1.5, { tab: "media", sonifyOn: true, sonifySource: src });
    assert.ok(ctx.ops.length > 20, `Expected canvas drawing ops for ${src}`);
  }
});

test("index.html, sky-webgl.js, and sw.js preserve NGC 7293 visuals, compass occlusion clearance & sound UI", () => {
  const html = readFileSync("index.html", "utf8");
  const webgl = readFileSync("assets/sky-webgl.js", "utf8");
  const sw = readFileSync("sw.js", "utf8");

  assert.match(html, /id:\s*"NGC7293"/);
  assert.match(html, /ASTRO_PROFILES[\s\S]*?NGC7293:\s*\{/);
  // SKY-127/129: the drawn Helix (drawHelixEye, fillHelixNebulaParticles) gave way to its real photograph
  const photos = readFileSync("assets/dso/manifest.js", "utf8");
  assert.match(photos, /"id":"NGC7293"[^\n]*"sky":true/);
  assert.match(photos, /"C63":"NGC7293"/);
  assert.match(html, /function drawDsoPictures\(/);
  assert.match(html, /<script src="\.\/assets\/dso-render\.js">/);
  assert.match(html, /function getBottomOverlayOcclusion\(/);
  assert.match(html, /id="det-sound-card"/);
  assert.match(html, /id="det-btn-sound-mini"/);
  assert.match(html, /id="pl-aud-library"/);
  assert.match(html, /id="pl-aud-view-ngc7293"/);

  assert.match(webgl, /SkyDsoApp/);
  assert.match(sw, /"\.\/assets\/dso-render\.js"/);
  assert.match(sw, /const CACHE_NAME = "skywardx-v3\.6-[\w-]+";/);
});
