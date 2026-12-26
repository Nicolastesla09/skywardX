/* SKY-169: what you hear in the cabin. Everything is made here from noise and tones, no recordings.
   Air decides what reaches you from outside: Mars is thin and swallows high notes, the Moon and Mercury are silent outside,
   so there only the ship itself is heard, through its own hull. */
(function () {
  "use strict";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /* how loud the outside is and the highest note that gets through (Hz) */
  const AIR = { earth: [1, 9000], mars: [0.34, 900], moon: [0, 200], space: [0, 200], mercury: [0, 200] };
  class Sound {
    constructor() { this.on = true; this.c = null; this.v = {}; try { this.on = localStorage.getItem("skyward_explore_sound") !== "0"; } catch (_) {} }
    /* browsers allow sound only after a touch or a key */
    wake() {
      if (!this.on) return; if (this.c) { if (this.c.state === "suspended") this.c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const c = this.c = new A(), n = c.sampleRate * 3, make = (kind) => { const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = kind ? (l + 0.02 * w) / 1.02 : w; d[i] = kind ? l * 3.4 : w * 0.5; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } return b; };
      this.white = make(0); this.brown = make(1);
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -16; lim.ratio.value = 6; this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(lim); lim.connect(c.destination); this.out.gain.setTargetAtTime(0.8, c.currentTime, 0.6);
      const loop = (buf, type, f, q) => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q || 0.7; g.gain.value = 0; s.connect(k); k.connect(g); g.connect(this.out); s.start(0, Math.random() * 2); return { s, k, g }; };
      const tone = (type, f, to) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.value = 0; o.connect(g); g.connect(to || this.out); o.start(); return { o, g }; };
      const body = c.createBiquadFilter(); body.type = "lowpass"; body.frequency.value = 260; body.connect(this.out);
      this.v = { vent: loop(this.white, "bandpass", 620, 0.5), hull: loop(this.brown, "lowpass", 140), jet: loop(this.brown, "bandpass", 300, 0.6), wind: loop(this.white, "bandpass", 700, 0.8), rain: loop(this.white, "highpass", 2600), sand: loop(this.white, "bandpass", 3200, 1.2), grind: loop(this.white, "bandpass", 950, 2.2), grit: loop(this.brown, "bandpass", 210, 1.1), air: loop(this.white, "bandpass", 1500, 0.5), a: tone("sawtooth", 46, body), b: tone("sawtooth", 46.7, body), whine: tone("sine", 410) };
    }
    set(on) { this.on = on; try { localStorage.setItem("skyward_explore_sound", on ? "1" : "0"); } catch (_) {} if (on) this.wake(); if (this.c) this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.c.currentTime, 0.12); }
    hush(h) { if (this.c) { if (h) this.c.suspend(); else if (this.on) this.c.resume(); } }
    /* o: world, speed (m/s), boost 0..1, load (how hard it turns), wind, rain, sand 0..1, jump 0..1, still */
    frame(o) {
      const c = this.c; if (!c || !this.on) return; const v = this.v, t = c.currentTime, to = (p, x) => p.setTargetAtTime(x, t, 0.12), [loud, top] = AIR[o.world] || AIR.mars, s = clamp(Math.log10(1 + o.speed / 60) / 2.2, 0, 1), run = o.still ? 0.25 : 1;
      to(v.vent.g.gain, 0.028); to(v.hull.g.gain, 0.16 * run + 0.18 * s * run + 0.35 * o.jump); to(v.hull.k.frequency, 110 + 90 * s + 160 * o.jump);
      to(v.jet.g.gain, (0.05 + 0.10 * s + 0.55 * o.boost) * run); to(v.jet.k.frequency, 190 + 240 * s + 620 * o.boost);
      const f = 40 + 26 * s + 34 * o.boost + 30 * o.jump; to(v.a.o.frequency, f); to(v.b.o.frequency, f * 1.013); to(v.a.g.gain, (0.05 + 0.05 * o.boost) * run); to(v.b.g.gain, (0.05 + 0.05 * o.boost) * run); to(v.whine.o.frequency, 330 + 300 * s + 420 * o.boost + 500 * o.jump); to(v.whine.g.gain, (0.0035 + 0.006 * o.boost + 0.01 * o.jump) * run);
      to(v.wind.g.gain, loud * clamp(0.30 * s * s + 0.16 * Math.abs(o.load) + 0.10 * o.wind, 0, 0.5)); to(v.wind.k.frequency, Math.min(top, 320 + 900 * s + 300 * o.wind * (1 + Math.sin(t * 0.7)))); to(v.grind.g.gain, 0.34 * (o.scrape || 0)); to(v.grind.k.frequency, 700 + 500 * s + 260 * Math.sin(t * 31)); to(v.grit.g.gain, 0.8 * (o.scrape || 0) + 0.20 * (o.low || 0) * s * loud); to(v.air.g.gain, 0.16 * (o.brake || 0) * s * clamp(loud * 1.6, 0, 1)); to(v.rain.g.gain, loud * 0.10 * o.rain); to(v.sand.g.gain, clamp(loud * 2, 0, 1) * 0.055 * o.sand); to(v.sand.k.frequency, Math.min(top * 2.5, 3200));
    }
    /* SKY-171: metal on rock. The hull carries it, so it is loud even where there is no air; k = how hard, 0..1.
       A deep thud, the crack of the first touch, plates that ring at their own notes, then loose things rattling */
    crash(k) {
      const c = this.c; if (!c || !this.on) return; const v = 0.35 + 0.65 * k; this.beep(120, 27, 0.75 * v, 0.55 + 0.5 * k, "sine"); this.hit(this.brown, "lowpass", 900 + 900 * k, 45, 1.25 * v, 0.8 + 1.1 * k); this.hit(this.white, "bandpass", 3600, 500, 0.5 * v, 0.09); this.hit(this.white, "lowpass", 5200, 300, 0.34 * v, 0.28 + 0.2 * k);
      for (const [f, g, l] of [[143, .30, .9], [227, .22, .75], [361, .17, .6], [612, .11, .45], [1043, .06, .3], [1720, .035, .2]]) { const q = f * (0.94 + Math.random() * 0.12); this.beep(q, q * 0.985, g * v, l * (0.6 + k), f < 300 ? "triangle" : "sine"); }
      for (let i = 0, n = Math.round(3 + 9 * k), t = 0.1; i < n; i++) { t += 0.03 + Math.random() * 0.11; this.hit(this.white, "bandpass", 1500 + Math.random() * 2600, 900, (0.16 * v) * (1 - i / (n + 2)), 0.05, t); }
    }
    servo(up) { this.beep(up ? 260 : 420, up ? 520 : 210, 0.035, 0.22, "triangle"); }
    hit(buf, type, f0, f1, vol, len, delay) { const c = this.c; if (!c || !this.on) return; const t = c.currentTime + (delay || 0), s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; k.type = type; k.frequency.setValueAtTime(f0, t); k.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(k); k.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + len + 0.05); }
    beep(f0, f1, vol, len, type) { const c = this.c; if (!c || !this.on) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type || "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + 0.02); }
    /* the gun is bolted to the hull, so it is always heard */
    shot() { this.beep(210, 48, 0.32, 0.2, "triangle"); this.hit(this.white, "bandpass", 2400, 300, 0.12, 0.12); }
    /* sound needs time to arrive: distance over the speed of sound; without air nothing arrives */
    boom(world, dist, size) { const [loud, top] = AIR[world] || AIR.mars; if (loud <= 0) return; const k = size * loud * 1.5 / (1 + dist / 700), wait = Math.min(6, dist / (world === "earth" ? 340 : 240)); this.hit(this.brown, "lowpass", Math.min(top, 1200), 50, clamp(k * 1.6, 0.02, 1.1), 1.9, wait); this.hit(this.white, "lowpass", Math.min(top, 3000), 120, clamp(k * 0.3, 0.005, 0.3), 0.7, wait); }
    thunder(dist) { this.hit(this.brown, "lowpass", 420, 40, 0.9 / (1 + dist / 4000), 4.2, Math.min(9, dist / 340)); }
    jump() { this.beep(70, 520, 0.16, 1.8, "sawtooth"); this.hit(this.white, "bandpass", 200, 3400, 0.2, 1.9); }
    /* SKY-175: the engines step back while the ship's AI speaks */
    duck(v) { if (this.c && this.on) this.out.gain.setTargetAtTime(v ? 0.34 : 0.8, this.c.currentTime, 0.15); }
    chime(kind) { if (kind === "alarm") { this.beep(420, 1050, 0.24, 0.34, "sawtooth"); setTimeout(() => this.beep(420, 1050, 0.24, 0.34, "sawtooth"), 420); } else if (kind === "warn") { this.beep(740, 740, 0.13, 0.16, "square"); setTimeout(() => this.beep(740, 740, 0.13, 0.16, "square"), 230); } else { this.beep(880, 880, 0.07, 0.12); setTimeout(() => this.beep(1320, 1320, 0.06, 0.22), 110); } }
    click() { this.beep(900, 700, 0.03, 0.05); }
  }
  window.ExploreSound = Sound; window.ExploreSound.AIR = AIR;
})();
