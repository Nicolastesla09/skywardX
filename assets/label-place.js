/* SkyLabelPlace (SKY-040): collision-free placement of 2D overlay labels.
   rects: a reused pool of {x, y, w, h} (only the first n are live); cands: [[x, y], ...] top-left corners to try, in order.
   Returns the index of the first candidate that stays on screen (W x H) and overlaps none of the live rects, or -1.
   Pure: module.exports under node, window.SkyLabelPlace in the browser. */
(function (global) {
  "use strict";
  function firstFree(rects, n, cands, w, h, W, H) {
    for (let c = 0; c < cands.length; c++) {
      const x = cands[c][0], y = cands[c][1];
      if (x < 0 || y < 0 || x + w > W || y + h > H) continue;
      let hit = false;
      for (let i = 0; i < n; i++) {
        const q = rects[i];
        if (x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y) { hit = true; break; }
      }
      if (!hit) return c;
    }
    return -1;
  }
  const api = { firstFree };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyLabelPlace = api;
})(typeof window !== "undefined" ? window : globalThis);
