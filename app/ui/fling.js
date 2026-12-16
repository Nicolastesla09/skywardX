/* SkyFling (SKY-055): how fast the view should coast after a drag is let go. The speed is the pointer's speed over its
   last ~90 ms (not its last single step), so a finger that paused before lifting does not drift and a quick flick
   coasts in proportion. Returns the factor to scale the per-step velocity the drag code already set (direction and
   units stay as they were). Pure: module.exports under node, window.SkyFling in the browser. */
(function (global) {
  "use strict";
  const WINDOW_MS = 90, KEEP_MS = 120, STALE_MS = 70, MAX = 3, FRAME_MS = 16.667;
  function push(pts, p) {
    pts.push(p);
    while (pts.length > 2 && p.t - pts[0].t > KEEP_MS) pts.shift();
    return pts;
  }
  function scale(pts, ldx, ldy, nowMs) {
    const last = pts && pts[pts.length - 1];
    if (!last || pts.length < 2 || nowMs - last.t > STALE_MS) return 0;
    const first = pts.find((p) => last.t - p.t <= WINDOW_MS) || pts[0];
    if (first === last) return 0;
    const span = Math.max(8, last.t - first.t);
    const vpx = (Math.hypot(last.x - first.x, last.y - first.y) / span) * FRAME_MS;
    const ld = Math.hypot(ldx, ldy);
    return ld > 0.3 ? Math.min(MAX, vpx / ld) : 0;
  }
  const api = { push, scale };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyFling = api;
})(typeof window !== "undefined" ? window : globalThis);
