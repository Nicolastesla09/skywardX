/* ==========================================================================
   SKYWARD v3.1 — 2-Layer Audio Engine (Ambient Space Pad + Physics Synthesis)
   Layer 1: Ambient harmonic drone (safe for Ceiling Mode + Sleep Timer fadeout)
   Layer 2: Physics Audio — Crab Pulsar (30.2 Hz), Millisecond Pulsar (716 Hz),
            and Gravitational Wave Chirp (35 -> 260 Hz inspiral-ringdown)
   ========================================================================== */
(function (global) {
  "use strict";

  const state = {
    ctx: null,
    masterGain: null,
    ambientOn: false,
    ambientVol: 0.28,
    ambientGain: null,
    ambientNodes: [],
    physicsMode: "off", // "off" | "crab" | "msp" | "gw"
    physicsGain: null,
    physicsNodes: [],
    physicsTimer: null,
  };

  function ensureContext() {
    if (state.ctx) {
      if (state.ctx.state === "suspended" && state.ctx.resume) {
        try { state.ctx.resume(); } catch (_) {}
      }
      return state.ctx;
    }
    const Ctor = global && (global.AudioContext || global.webkitAudioContext);
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(ctx.destination);
      state.ctx = ctx;
      state.masterGain = master;
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function stopNodes(list) {
    while (list.length) {
      const n = list.pop();
      try { if (n.stop) n.stop(); } catch (_) {}
      try { if (n.disconnect) n.disconnect(); } catch (_) {}
    }
  }

  function setAmbient(on, vol) {
    state.ambientOn = !!on;
    if (typeof vol === "number") state.ambientVol = Math.max(0, Math.min(1, vol));
    if (!state.ambientOn) {
      if (state.ambientGain && state.ctx) {
        const now = state.ctx.currentTime;
        state.ambientGain.gain.cancelScheduledValues(now);
        state.ambientGain.gain.setTargetAtTime(0.0001, now, 0.15);
      }
      setTimeout(() => { if (!state.ambientOn) stopNodes(state.ambientNodes); }, 380);
      return false;
    }
    const ctx = ensureContext();
    if (!ctx) return false;
    stopNodes(state.ambientNodes);
    const bus = ctx.createGain();
    bus.gain.value = 0.0001;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;
    filter.Q.value = 1.4;
    bus.connect(filter);
    filter.connect(state.masterGain);

    // Warm deep harmonic chord (D2, A2, E3, F#3 low shimmer)
    const freqs = [73.42, 110.0, 164.81, 185.0];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.22 / (idx + 1);
      osc.connect(g);
      g.connect(bus);
      osc.start();
      state.ambientNodes.push(osc, g);
    });

    // Slow breathing filter LFO
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    state.ambientGain = bus;
    state.ambientNodes.push(lfo, lfoGain, filter, bus);
    bus.gain.setTargetAtTime(state.ambientVol, ctx.currentTime, 0.45);
    return true;
  }

  function triggerGwChirp(ctx, dest) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(35, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 1.05);
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(0.35, now + 0.85);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);
    osc.connect(env);
    env.connect(dest);
    osc.start(now);
    osc.stop(now + 1.4);
  }

  function playPhysicsMode(modeRaw) {
    const mode = ["crab", "msp", "gw"].includes(modeRaw) ? modeRaw : "off";
    state.physicsMode = mode;
    if (state.physicsTimer) { clearInterval(state.physicsTimer); state.physicsTimer = null; }
    stopNodes(state.physicsNodes);
    if (mode === "off") return "off";

    const ctx = ensureContext();
    if (!ctx) return mode;

    const bus = ctx.createGain();
    bus.gain.value = 0.35;
    bus.connect(state.masterGain);
    state.physicsGain = bus;
    state.physicsNodes.push(bus);

    if (mode === "crab") {
      // Crab Pulsar B0531+21: 30.2 Hz spin frequency amplitude modulation on warm carrier
      const carrier = ctx.createOscillator();
      carrier.type = "triangle";
      carrier.frequency.value = 240;
      const pulse = ctx.createOscillator();
      pulse.type = "square";
      pulse.frequency.value = 30.2;
      const pulseScale = ctx.createGain();
      pulseScale.gain.value = 0.25;
      const amp = ctx.createGain();
      amp.gain.value = 0.25;
      pulse.connect(pulseScale);
      pulseScale.connect(amp.gain);
      carrier.connect(amp);
      amp.connect(bus);
      carrier.start();
      pulse.start();
      state.physicsNodes.push(carrier, pulse, pulseScale, amp);
    } else if (mode === "msp") {
      // PSR J1748-2446ad: 716 Hz millisecond pulsar
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = 716;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 4.2;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 0.08;
      const g = ctx.createGain();
      g.gain.value = 0.22;
      lfo.connect(lfoG);
      lfoG.connect(g.gain);
      osc.connect(g);
      g.connect(bus);
      osc.start();
      lfo.start();
      state.physicsNodes.push(osc, lfo, lfoG, g);
    } else if (mode === "gw") {
      triggerGwChirp(ctx, bus);
      state.physicsTimer = setInterval(() => {
        if (state.physicsMode === "gw" && state.ctx && state.physicsGain) {
          triggerGwChirp(state.ctx, state.physicsGain);
        }
      }, 3200);
    }
    return mode;
  }

  function fadeOutSleep(seconds) {
    const s = Math.max(0.5, seconds || 2);
    if (state.ctx && state.masterGain) {
      try {
        state.masterGain.gain.setTargetAtTime(0.0001, state.ctx.currentTime, s * 0.35);
      } catch (_) {}
    }
    setTimeout(() => {
      setAmbient(false);
      playPhysicsMode("off");
      if (state.ctx && state.masterGain) state.masterGain.gain.value = 0.85;
    }, Math.round(s * 1000));
  }

  function hapticTick(ms) {
    try {
      if (global && global.navigator && typeof global.navigator.vibrate === "function") {
        global.navigator.vibrate(ms || 12);
      }
    } catch (_) {}
  }

  function getState() {
    return {
      unlocked: !!(state.ctx && state.ctx.state === "running"),
      ambientOn: state.ambientOn,
      physicsMode: state.physicsMode,
    };
  }

  const api = { setAmbient, playPhysicsMode, fadeOutSleep, hapticTick, getState };
  if (global) global.SkyPhysicsAudio = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
