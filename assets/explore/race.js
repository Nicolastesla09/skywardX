/* SKY-171: how the flight page feels to drive: the screen turned sideways, pedals, a speedometer, a camera that shakes
   with what the ship goes through, the phone's own vibration, and a game pad on a PC. */
(function () {
  "use strict";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /* Shake follows "trauma": small knocks barely move the picture, big ones throw it about, and it dies away smoothly.
     Sums of sines instead of random numbers, so the picture swings and does not flicker. */
  class Feel {
    constructor() { this.trauma = 0; this.t = 0; this.kick = 0; this.x = this.y = this.z = 0; this.buzzAt = 0; this.flash = 0; }
    hit(k) { this.trauma = clamp(this.trauma + 0.30 + 0.70 * k, 0, 1); this.kick = clamp(this.kick + k, 0, 1); this.flash = clamp(k * 1.2, 0, 1); }
    /* o: boost 0..1, low 0..1 (how close the ground is), wind 0..1, scrape 0..1, brake 0..1, gun 0..1; calm = the user asked for little motion */
    step(dt, o, calm) {
      this.t += dt; this.trauma = Math.max(0, this.trauma - dt * 1.15); this.kick *= Math.exp(-dt * 5); this.flash *= Math.exp(-dt * 6);
      const run = 0.020 * o.boost + 0.016 * o.low + 0.012 * o.wind + 0.012 * o.brake + 0.075 * o.scrape + 0.03 * o.gun, a = calm ? 0 : run + 0.9 * this.trauma * this.trauma, t = this.t, n = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 2.31 + p * 3.7) * 0.4;
      this.x = a * 0.055 * n(47, 0) - (calm ? 0 : this.kick * 0.05); this.y = a * 0.045 * n(41, 2); this.z = a * 0.075 * n(37, 4); this.amount = a;
    }
    /* the phone's motor: one pattern for a crash, short ticks while scraping. Never faster than the motor can follow */
    buzz(ms, now) { if (!this.on || now < this.buzzAt || !navigator.vibrate) return false; this.buzzAt = now + (Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : ms) + 40; try { return navigator.vibrate(ms); } catch (_) { return false; } }
    crash(k, now) { this.buzzAt = 0; this.buzz(k > 0.6 ? [140, 30, 90, 40, 50] : k > 0.25 ? [80, 30, 40] : [30], now); rumble(0.4 + 0.6 * k, 0.3 + 0.7 * k, 140 + 380 * k); }
  }
  /* what a knock into the ground does. closing = metres per second straight into it, speed = along it.
     Returns how hard it was (0..1), the part of the speed that is left and how fast the ship is thrown back up. */
  function knock(closing, speed) {
    const c = Math.max(0, closing), angle = c / Math.max(1, Math.hypot(c, speed)), k = clamp(0.12 + 0.55 * angle * 2 + 0.35 * Math.min(1, c / 500), 0, 1);
    return { k, keep: clamp(1 - 0.75 * angle * 1.6 - 0.05, 0.22, 0.97), up: Math.min(260, 14 + c * 0.38) };
  }
  /* a game pad: left stick steers, right trigger boosts, left trigger brakes, A jumps, X or the right bumper fires */
  let pad = null;
  function gamepad() {
    if (!navigator.getGamepads) return null; const g = [...navigator.getGamepads()].find((q) => q && q.connected && q.mapping === "standard"); pad = g || null; if (!g) return null;
    const dz = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86), b = (i) => (g.buttons[i] ? g.buttons[i].value : 0); return { x: dz(g.axes[0]), y: -dz(g.axes[1]), lookX: dz(g.axes[2] || 0), lookY: dz(g.axes[3] || 0), boost: b(7) > 0.25, brake: b(6), fire: b(2) > 0.5 || b(5) > 0.5, hop: b(0) > 0.5 };
  }
  function rumble(strong, weak, ms) { const v = pad && pad.vibrationActuator; if (v && v.playEffect) v.playEffect("dual-rumble", { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) }).catch(() => {}); }
  /* Sideways. A browser turns the screen only in full screen and only after a touch; the Android app asks the system itself */
  const Screen = {
    native() { const p = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SkywardScreen; return p || null; },
    async wide() {
      const n = this.native(); if (n) { try { await n.landscape(); return true; } catch (e) { console.warn(e); } }
      const el = document.documentElement; try { if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" }); } catch (_) {}
      try { await screen.orientation.lock("landscape"); return true; } catch (_) { return innerWidth > innerHeight; }
    },
    async free() { const n = this.native(); if (n) { try { await n.free(); } catch (_) {} return; } try { screen.orientation.unlock(); } catch (_) {} try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (_) {} }
  };
  /* the dial: speed on a ring that turns red near the top, boost charge inside it */
  function dial(c, o) {
    const r = Math.min(2, window.devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (!W) return; if (c.width !== Math.round(W * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); }
    const g = c.getContext("2d"), x = W / 2, y = H * 0.56, R = Math.min(W, H * 1.1) * 0.44, A0 = Math.PI * 0.80, A1 = Math.PI * 2.20, at = (k) => A0 + (A1 - A0) * clamp(k, 0, 1); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = "butt";
    const bg = g.createRadialGradient(x, y, R * 0.2, x, y, R * 1.12); bg.addColorStop(0, "rgba(5,8,13,.93)"); bg.addColorStop(0.88, "rgba(5,8,13,.86)"); bg.addColorStop(1, "rgba(5,8,13,0)"); g.fillStyle = bg; g.beginPath(); g.arc(x, y, R * 1.12, 0, 7); g.fill();
    for (let i = 0; i <= 40; i++) { const k = i / 40, a = at(k), big = i % 5 === 0, on = k <= o.k, q = R * (big ? 0.84 : 0.90); g.strokeStyle = k > 0.8 ? (on ? "#ff4b3a" : "rgba(255,75,58,.42)") : on ? "#f7f3ea" : "rgba(247,243,234,.28)"; g.lineWidth = big ? 2.6 : 1.4; g.beginPath(); g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke(); }
    const a = at(o.k); g.strokeStyle = "#ff4b3a"; g.lineWidth = 3; g.shadowColor = "#ff4b3a"; g.shadowBlur = 8; g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.62, y + Math.sin(a) * R * 0.62); g.lineTo(x + Math.cos(a) * R * 0.98, y + Math.sin(a) * R * 0.98); g.stroke(); g.shadowBlur = 0;
    g.lineWidth = 5; g.strokeStyle = "rgba(77,196,255,.2)"; g.beginPath(); g.arc(x, y, R * 0.72, A0, A1); g.stroke(); if (o.boost > 0.02) { g.strokeStyle = "#4dc4ff"; g.beginPath(); g.arc(x, y, R * 0.72, A0, at(o.boost)); g.stroke(); }
    g.textAlign = "center"; g.fillStyle = "#fff"; g.font = `italic 700 ${Math.round(R * (o.speed.length > 6 ? 0.36 : 0.43))}px "Be Vietnam Pro", system-ui, sans-serif`; g.fillText(o.speed, x, y + R * 0.13); g.font = `500 ${Math.max(11, Math.round(R * 0.17))}px "Be Vietnam Pro", system-ui, sans-serif`; g.fillStyle = "rgba(247,243,234,.72)"; g.fillText("km/h", x, y + R * 0.36); g.fillText(o.under, x, y + R * 0.66);
  }
  window.ExploreRace = { Feel, knock, gamepad, rumble, Screen, dial };
})();
