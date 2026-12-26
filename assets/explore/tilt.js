/* SKY-181: the phone itself as the stick, for the views whose buttons are hidden. Bring the top edge towards you to climb,
   push it away to dive, turn the phone like a wheel to bank. However the phone is held when the view opens is "level". */
(function () {
  "use strict";
  const R = Math.PI / 180, DEAD = 2.5, FULL = 20, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /* how the phone is held, in degrees, from the browser's beta and gamma. Worked out from where "up" points on the screen,
     so it does not jump when the phone is upright, and holds in every screen direction (angle = screen.orientation.angle).
     lean: 0 upright, 90 flat on its back, below 0 with the top edge towards the face. bank: right side down is positive */
  function pose(beta, gamma, angle) {
    const b = beta * R, g = gamma * R, a = (angle || 0) * R, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g);
    const sx = x * Math.cos(a) - y * Math.sin(a), sy = x * Math.sin(a) + y * Math.cos(a);
    return { lean: Math.atan2(z, sy) / R, bank: Math.asin(clamp(-sx, -1, 1)) / R };
  }
  const push = (deg) => { const k = Math.abs(deg); return k < DEAD ? 0 : Math.sign(deg) * Math.pow(clamp((k - DEAD) / (FULL - DEAD), 0, 1), 1.25); };
  const turn = (d) => ((d + 540) % 360) - 180;
  const steer = (now, level) => ({ x: push(now.bank - level.bank), y: push(turn(level.lean - now.lean)) });
  class Tilt {
    constructor() { this.x = this.y = 0; this.on = false; this.live = false; this.level = null; this.angle = null; this.hear = (e) => this.read(e); }
    /* has to be called from a tap: iPhones, and newer browsers elsewhere, ask the person first. Resolves to true when the sensor may be read */
    async start() {
      const D = window.DeviceOrientationEvent; if (!D) return false; this.on = true; this.center();
      if (typeof D.requestPermission === "function") { let say = ""; try { say = await D.requestPermission(); } catch (e) { console.warn(e); } if (say === "denied") { this.on = false; return false; } }   // a question that could not be asked is no refusal: listen, some browsers send readings anyway
      if (this.on) window.addEventListener("deviceorientation", this.hear); return this.on;
    }
    stop() { this.on = this.live = false; window.removeEventListener("deviceorientation", this.hear); this.center(); }
    /* the way the phone is held at the next reading becomes level */
    center() { this.level = null; this.x = this.y = 0; }
    read(e) {
      if (!this.on || e.beta === null || e.gamma === null || e.beta === undefined) return;
      const o = window.screen && window.screen.orientation, angle = o && typeof o.angle === "number" ? o.angle : +window.orientation || 0;
      if (angle !== this.angle) { this.angle = angle; this.center(); }
      const now = pose(e.beta, e.gamma, angle); if (!this.level) this.level = now;
      const s = steer(now, this.level); this.live = true; this.x += (s.x - this.x) * 0.35; this.y += (s.y - this.y) * 0.35;
      if (!s.x && Math.abs(this.x) < 0.02) this.x = 0; if (!s.y && Math.abs(this.y) < 0.02) this.y = 0;
    }
  }
  window.ExploreTilt = { Tilt, pose, steer };
})();
