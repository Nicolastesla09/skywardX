/* SKY-014: Camera AR sky mask. From a small camera frame (RGBA, ~96 columns) decide which cells are open sky, so the app
   draws stars only there and houses, trees and poles hide them. Pure, so it is testable in Node; the app only feeds it
   pixels. Heuristic, on-device, nothing leaves the phone:
     - a cell is "sky-like" when it is dark and smooth (night / dusk, dark threshold adapted to the top rows) or bright,
       smooth and blue/grey (day);
     - sky is what a 4-neighbour flood fill reaches from the top row through sky-like cells without crossing a strong
       edge, so a dark wall that does not touch the sky stays "not sky";
     - small holes inside the sky (a bright star, an aircraft light) are filled, then one open + close pass removes
       thin spurs and slivers (power lines, branches).
   mask: Uint8Array w*h, 1 = sky, 0 = not sky. */
(function (global) {
  "use strict";
  const DEF = { smoothG: 10, stepMax: 28, brightMin: 110, holeFrac: 0.012, holeMin: 6, darkMin: 36, darkMax: 90, darkAdd: 30 };

  function luminance(d, n) {
    const Y = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) Y[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
    return Y;
  }

  /* Sobel magnitude per cell, divided by 4 so a step of d between two flat areas reads about d. */
  function gradient(Y, w, h) {
    const G = new Float32Array(w * h);
    const at = (x, y) => Y[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const gx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
        const gy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
        G[y * w + x] = Math.sqrt(gx * gx + gy * gy) / 4;
      }
    }
    return G;
  }

  function median(a) {
    if (!a.length) return 0;
    const s = Array.from(a).sort((p, q) => p - q);
    return s[s.length >> 1];
  }

  /* 3x3 erosion / dilation of a 0/1 mask; cells outside the frame are ignored (the frame edge is not a wall). */
  function morph(m, w, h, erode) {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let all = 1, any = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy; if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx; if (xx < 0 || xx >= w) continue;
            if (m[yy * w + xx]) any = 1; else all = 0;
          }
        }
        out[y * w + x] = erode ? all : any;
      }
    }
    return out;
  }

  function computeMask(rgba, w, h, opts) {
    const o = Object.assign({}, DEF, opts || {});
    w = w | 0; h = h | 0;
    const n = w * h, mask = new Uint8Array(n > 0 ? n : 0);
    if (!(n > 0) || !rgba || rgba.length < n * 4) return mask;
    const Y = luminance(rgba, n), G = gradient(Y, w, h);
    const hr = Number.isFinite(o.horizonRow) ? Math.max(0, Math.min(h, Math.round(o.horizonRow))) : h;

    const topRows = Math.max(1, Math.min(h, Math.round(h * 0.06)));
    const top = []; for (let i = 0; i < topRows * w; i++) top.push(Y[i]);
    const darkThr = Math.max(o.darkMin, Math.min(o.darkMax, median(top) + o.darkAdd));

    const like = new Uint8Array(n);
    for (let y = 0; y < Math.min(h, hr); y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x, j = i * 4;
        if (G[i] >= o.smoothG) continue;
        if (Y[i] <= darkThr) { like[i] = 1; continue; }
        const r = rgba[j], b = rgba[j + 2];
        if (Y[i] >= o.brightMin && b >= r - 8) like[i] = 1;   // day sky: blue or grey, never warm (walls, roofs, lamps)
      }
    }

    // flood fill from the top row through sky-like cells, never across a strong step between neighbours
    const stack = [];
    for (let x = 0; x < w; x++) if (like[x]) { mask[x] = 1; stack.push(x); }
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i - x) / w;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (let k = 0; k < 4; k++) {
        const q = nb[k];
        if (q < 0 || mask[q] || !like[q] || Math.abs(Y[q] - Y[i]) > o.stepMax) continue;
        mask[q] = 1; stack.push(q);
      }
    }

    // fill small holes inside the sky (stars, aircraft lights): small non-sky blobs that do not reach the bottom row
    const seen = new Uint8Array(n), maxHole = Math.max(o.holeMin, Math.round(n * o.holeFrac));
    for (let s = 0; s < n; s++) {
      if (mask[s] || seen[s]) continue;
      const comp = [s]; seen[s] = 1; let bottom = false;
      for (let c = 0; c < comp.length; c++) {
        const i = comp[c], x = i % w, y = (i - x) / w;
        if (y === h - 1) bottom = true;
        const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
        for (let k = 0; k < 4; k++) { const q = nb[k]; if (q >= 0 && !mask[q] && !seen[q]) { seen[q] = 1; comp.push(q); } }
      }
      if (!bottom && comp.length <= maxHole) for (let c = 0; c < comp.length; c++) mask[comp[c]] = 1;
    }

    // one open (drop thin spurs and slivers) then one close (bridge one-cell gaps)
    let m = morph(morph(mask, w, h, true), w, h, false);
    m = morph(morph(m, w, h, false), w, h, true);
    for (let y = hr; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = 0;
    return m;
  }

  /* Exponential moving average over time so the edge does not flicker: prev (Float32Array 0..1) moves a of the way to next. */
  function smooth(prev, next, a) {
    const n = next.length, k = Math.max(0, Math.min(1, Number.isFinite(a) ? a : 0.5));
    if (!prev || prev.length !== n) { const f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = next[i]; return f; }
    for (let i = 0; i < n; i++) prev[i] += (next[i] - prev[i]) * k;
    return prev;
  }

  /* Write the occluder mask into an RGBA buffer: alpha 255 where NOT sky (that is where the camera picture is kept). */
  function fillAlpha(sm, rgba) {
    for (let i = 0, j = 0; i < sm.length; i++, j += 4) {
      rgba[j] = 0; rgba[j + 1] = 0; rgba[j + 2] = 0;
      rgba[j + 3] = Math.round((1 - Math.max(0, Math.min(1, sm[i]))) * 255);
    }
    return rgba;
  }

  const api = { computeMask, smooth, fillAlpha, DEFAULTS: DEF };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkySkyMask = api;
})(typeof window !== "undefined" ? window : globalThis);
