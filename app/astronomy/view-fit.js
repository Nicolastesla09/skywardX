/* SKY-102 / SKY-103: pure geometry of the universe-map camera and overlay. No DOM, no THREE.
   World units are those of the map (Sun at the origin, y up); screen units are CSS px. */
(function (global) {
  "use strict";
  const DEG = Math.PI / 180;
  const LIT_PHASE_DEG = 42;      // the camera sits this far round from the Sun-body line: mostly lit, with a terminator
  const LIT_LAT_DEG = 12;
  const TEX_WIDTH = 2048;        // width of the close-up maps
  const MAX_GAIN = 2.4;          // sky-webgl's symbol gain is capped here at a deep zoom

  const mod360 = (d) => ((d % 360) + 360) % 360;

  /* camera longitude (degrees) that looks at the day side of a body at world (x, z), the Sun at the origin */
  function litViewLon(x, z, offsetDeg) {
    if (!(Math.abs(x) + Math.abs(z) > 1e-9)) return 0;
    return mod360(Math.atan2(-x, -z) / DEG + (offsetDeg === undefined ? LIT_PHASE_DEG : offsetDeg));
  }

  /* largest globe radius (device px) a 2K equirectangular map stays sharp on: 1.5 texels per pixel at the centre */
  const sharpRadiusPx = (texWidth) => (1.5 * (texWidth || TEX_WIDTH)) / (2 * Math.PI);

  /* closest camera distance to a followed body. Below lockD the body has a fixed world size, and its radius on screen
     is pxR * gain * lockD / distance CSS px.
     o = { pxR, lockD, dpr, ch (scene height, CSS px), ringed } */
  function minBodyDist(o) {
    const wpp = (2 * Math.tan(25 * DEG)) / Math.max(200, o.ch);
    const R = o.pxR * MAX_GAIN * wpp * o.lockD;           // world radius at the lock
    const k = o.pxR * MAX_GAIN * o.lockD;                 // radius (CSS px) = k / distance
    let d = Math.max(0.0015, R * 2.7, k * Math.max(1, o.dpr) / sharpRadiusPx());
    if (o.ringed) d = Math.max(d, k / (0.15 * Math.max(200, o.ch)));   // Saturn: globe 30 % of the height, rings in frame
    return d;
  }

  /* closest distance to a globe of fixed world radius R (the true-scale Earth) */
  function minGlobeDist(R, dpr, ch) {
    const wpp = (2 * Math.tan(25 * DEG)) / Math.max(200, ch);
    return Math.max(R * 1.25, (R * Math.max(1, dpr)) / (wpp * sharpRadiusPx()));
  }

  /* is a point at (x, y, depth) hidden by one of the discs? `occ` = [{x, y, r, depth}], discs below minR are ignored.
     Hidden means: inside the disc and farther from the camera than its centre. */
  function occluded(occ, n, x, y, depth, minR) {
    for (let i = 0; i < n; i++) {
      const o = occ[i];
      if (!(o.r > (minR || 0)) || !(depth > o.depth)) continue;
      const dx = x - o.x, dy = y - o.y;
      if (dx * dx + dy * dy < o.r * o.r) return true;
    }
    return false;
  }

  /* does a label box touch a disc that is nearer than the thing it names? */
  function boxBehind(occ, n, x, y, w, h, depth) {
    for (let i = 0; i < n; i++) {
      const o = occ[i];
      if (!(depth > o.depth)) continue;
      const dx = Math.max(x - o.x, 0, o.x - (x + w)), dy = Math.max(y - o.y, 0, o.y - (y + h));
      if (dx * dx + dy * dy < o.r * o.r) return true;
    }
    return false;
  }

  /* the visible runs of the screen segment a -> b ({x, y, depth}) past the discs: [[x0, y0, x1, y1], ...] */
  function clipSegment(a, b, discs, steps) {
    const N = steps || 48, out = [];
    let run = null;
    for (let i = 0; i <= N; i++) {
      const k = i / N;
      const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.depth + (b.depth - a.depth) * k;
      const hid = !!discs && occluded(discs, discs.length, x, y, z, 0);
      if (hid) { run = null; continue; }
      if (!run) { run = [x, y, x, y]; out.push(run); } else { run[2] = x; run[3] = y; }
    }
    return out.filter((r) => r[0] !== r[2] || r[1] !== r[3]);
  }

  const api = { LIT_PHASE_DEG, LIT_LAT_DEG, TEX_WIDTH, litViewLon, sharpRadiusPx, minBodyDist, minGlobeDist, occluded, boxBehind, clipSegment };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyViewFit = api;
})(typeof window !== "undefined" ? window : globalThis);
