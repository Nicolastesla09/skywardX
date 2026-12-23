/* SkyHits (SKY-118): what can be tapped on the sky this frame, and where its label goes.
   The draw loops add() each dot and label they paint; the tap handler pick()s the nearest one.
   Rectangles are {x, y, w, h} in canvas CSS pixels. Pure: module.exports under node, window.SkyHits in the browser. */
(function (global) {
  "use strict";
  const REACH = 22;                 // a finger is 44 px wide
  let hits = [];

  const rectDist = (x, y, r) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  const reset = () => { hits = []; };
  const add = (h) => { hits.push(h); };
  const list = () => hits.slice();

  /* {kind, id, x, y, r, label, pri}: the distance to a hit is the smaller of "to its dot" and "to its label". */
  function pick(x, y) {
    let best = null, bestD = REACH, bestC = Infinity;
    for (const h of hits) {
      const c = Math.hypot(h.x - x, h.y - y);
      let d = Math.max(0, c - (h.r || 0));
      if (h.label) d = Math.min(d, rectDist(x, y, h.label));
      if (d > REACH) continue;
      // nearest wins; then the higher priority; then the nearer dot (two dots can both be under the finger)
      const tie = best && Math.abs(d - bestD) < 0.001;
      if (!best || d < bestD - 0.001 || (tie && ((h.pri || 0) > (best.pri || 0) || ((h.pri || 0) === (best.pri || 0) && c < bestC)))) { best = h; bestD = d; bestC = c; }
    }
    return best;
  }

  /* A free place for a w×h label next to (x, y): right, left, above, below, then further and further up and down.
     Stays inside bounds and off every rectangle of taken. null when there is none. */
  function place(x, y, gap, w, h, bounds, taken) {
    const clampX = (v) => Math.max(bounds.x, Math.min(bounds.x + bounds.w - w, v));
    const free = (r) => r.y >= bounds.y && r.y + r.h <= bounds.y + bounds.h && !taken.some((t) => overlap(r, t));
    const xs = [clampX(x + gap), clampX(x - gap - w), clampX(x - w / 2)];
    const first = [[xs[0], y - h / 2], [xs[1], y - h / 2], [xs[2], y - gap - h], [xs[2], y + gap]];
    for (const [cx, cy] of first) { const r = { x: cx, y: cy, w, h }; if (free(r)) return r; }
    // near its own place first; then, when that column is full, any column of the screen
    const step = 6, max = Math.ceil(bounds.h / step);
    const columns = [bounds.x, bounds.x + bounds.w - w, bounds.x + (bounds.w - w) / 2];
    for (const set of [xs, columns]) {
      for (let i = 0; i <= max; i++) {
        for (const dy of i ? [-i * step, i * step] : [0]) {
          for (const cx of set) { const r = { x: cx, y: y - h / 2 + dy, w, h }; if (free(r)) return r; }
        }
      }
    }
    return null;
  }

  const api = { REACH, reset, add, list, pick, place, overlap };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SkyHits = api;
})(typeof window !== "undefined" ? window : globalThis);
