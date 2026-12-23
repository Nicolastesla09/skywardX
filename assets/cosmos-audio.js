/* SkyCosmosAudio (SKY-137): the sound of the history of the universe, synthesised with Web Audio (no files).
   Before the background light was released (about 380,000 years) the universe was a hot dense gas and real sound waves
   ran through it; their true pitch was far below hearing, so this is a simulation with the pitch raised and squeezed:
   it falls as space expands. After that: a fade to silence, a silent dark age, sparse soft notes for the first stars
   (illustration), then a quiet pad that thins out in the far future. No bang: everything fades in and out.
   levels(t) is pure (t = seconds since the Big Bang). create(audioContext) plays it.
   UMD: module.exports under node, window.SkyCosmosAudio in the browser. */
(function (global) {
  "use strict";
  const YR = 365.25 * 86400;
  const T_PLANCK = 1e-43, T_CMB = 372000 * YR, T_DARK = 1e6 * YR;
  const F_HI = 420, F_LO = 100;                         // Hz: audible on a phone speaker
  const DRONE = 0.3, NOTES = 0.14, PAD = 0.12;          // peak levels: their sum stays well under full scale
  const HITS = [["earth", 4.51e9], ["dinos", 66.04e6]]; // years before today
  const NOW_YR = 13.787e9;

  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const ramp = (v, a, b) => smooth((v - a) / (b - a));
  const lg = Math.log10;

  function levels(t) {
    const s = Math.max(T_PLANCK, t), y = s / YR, ly = lg(y);
    const x = clamp((lg(T_CMB) - lg(s)) / (lg(T_CMB) - lg(T_PLANCK)));   // 1 at the start, 0 at the release
    const freq = F_LO * Math.pow(F_HI / F_LO, x);
    const droneGain = s >= T_DARK ? 0 : s <= T_CMB * 0.5 ? DRONE : DRONE * (1 - ramp(lg(s), lg(T_CMB * 0.5), lg(T_DARK)));
    const notes = NOTES * ramp(ly, lg(7e7), lg(1e8)) * (1 - ramp(ly, lg(1e9), lg(5e9)));
    const pad = PAD * ramp(ly, lg(5e8), lg(3e9)) * (1 - ramp(ly, 10.5, 14));
    return {
      drone: { freq, gain: droneGain },
      notes: { gain: notes, every: 0.9 + 1.6 * ramp(ly, 8.5, 9.7) },
      pad: { gain: pad },
    };
  }
  const total = (l) => l.drone.gain + l.notes.gain + l.pad.gain;
  /* a soft low thud at the Moon-forming impact and at Chicxulub: within 20 million years of them */
  function hitFor(t) {
    const ago = NOW_YR - t / YR;
    const h = HITS.find(([, a]) => Math.abs(ago - a) < 2e7);
    return h ? h[0] : null;
  }

  function parsePrefs(raw) {
    let p = null;
    try { p = JSON.parse(raw); } catch (e) { /* use the defaults */ }
    return { sound: !p || p.sound !== false, voice: !p || p.voice !== false };
  }
  const serializePrefs = (p) => JSON.stringify({ sound: !!p.sound, voice: !!p.voice });

  const NOTE_HZ = [523.25, 659.25, 783.99, 880, 1046.5];

  function create(ctx) {
    const master = ctx.createGain(), limit = ctx.createDynamicsCompressor();
    master.gain.value = 0;
    limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = 0.005; limit.release.value = 0.25;
    master.connect(limit); limit.connect(ctx.destination);
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const osc = (type, hz, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(to); o.start(); return o; };

    /* drone: the fundamental loudest, a fifth and a slightly sharp octave for thickness */
    const droneBus = gain(0, master), lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 900; lp.connect(droneBus);
    const parts = [[1, "triangle", 0.7], [1.5, "sine", 0.18], [2.01, "sine", 0.12]].map(([k, type, amp]) => ({ k, o: osc(type, F_HI * k, gain(amp, lp)) }));
    const padBus = gain(0, master);
    const pads = [[196, 0.5], [246.94, 0.3], [293.66, 0.2]].map(([hz, amp]) => osc("sine", hz, gain(amp, padBus)));
    const sources = parts.map((p) => p.o).concat(pads);

    let muted = false, ducked = false, running = false, nextNote = 0, noteI = 0, inHit = null, dead = false;
    const to = (param, v, tau) => param.setTargetAtTime(v, ctx.currentTime, tau);
    const volume = () => (running && !muted ? (ducked ? 0.35 : 1) : 0);
    const apply = (tau) => to(master.gain, volume(), tau);

    function note(at, peak) {
      const g = gain(0, master), o = osc("sine", NOTE_HZ[(noteI * 3) % NOTE_HZ.length], g);
      noteI++;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.8);
      o.stop(at + 1.9); o.onended = () => g.disconnect();
    }
    function hit() {
      const at = ctx.currentTime, g = gain(0, master), o = osc("triangle", 130, g);
      o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(55, at + 0.7);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.28, at + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      o.stop(at + 1); o.onended = () => g.disconnect();
    }

    return {
      start() { if (dead) return; if (ctx.state === "suspended" && ctx.resume) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } if (!running) { running = true; apply(0.25); } },
      /* call every frame with the moment on screen; ahead = seconds of notes to line up */
      update(t, ahead) {
        if (dead || !running) return;
        const l = levels(t);
        for (const p of parts) to(p.o.frequency, l.drone.freq * p.k, 0.12);
        to(droneBus.gain, l.drone.gain, 0.2); to(padBus.gain, l.pad.gain, 0.5);
        const h = hitFor(t);
        if (h && h !== inHit && !muted) hit();
        inHit = h;
        if (l.notes.gain > 0.005) {
          const until = ctx.currentTime + (ahead || 1.2);
          if (nextNote < ctx.currentTime) nextNote = ctx.currentTime + 0.1;
          while (nextNote < until) { note(nextNote, l.notes.gain); nextNote += l.notes.every; }
        }
      },
      duck(on) { if (dead || ducked === !!on) return; ducked = !!on; apply(0.15); },
      setMuted(on) { muted = !!on; if (!dead) apply(0.05); },
      /* silence at once (pause, close, hidden page, another voice) */
      stop() { if (dead || !running) return; running = false; inHit = null; nextNote = 0; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(0, ctx.currentTime); },
      get running() { return running; },
      dispose() { if (dead) return; this.stop(); dead = true; sources.forEach((o) => { try { o.stop(); } catch (e) { /* already stopped */ } }); master.disconnect(); limit.disconnect(); },
    };
  }

  const api = { levels, total, hitFor, parsePrefs, serializePrefs, create, T_CMB, T_DARK };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyCosmosAudio = api;
})(typeof window !== "undefined" ? window : globalThis);
