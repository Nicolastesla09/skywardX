/* SKY-240: turns a tile file into what the graphics card takes, off the page's thread: the picture, the heights as
   half floats, and the tile's own mesh (km from its middle, in the body's frame). */
"use strict";
var SEG = 64;                 // quads along a side of every tile's mesh
var f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
function half(v) {
  f32[0] = v;
  var x = u32[0], sign = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112, m = x & 0x7fffff;
  if (e <= 0) return sign;
  var h = sign | (e << 10) | (m >>> 13);
  return h + ((m >>> 12) & 1);
}
async function inflate(bytes) {
  var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
/* metres at the n x n posts, row 0 at the north */
async function heights(buffer) {
  var d = new DataView(buffer);
  if (d.getUint32(0) !== 0x534b5431) throw Error("Not a tile");
  var c = d.getUint16(6, true), n = d.getUint16(8, true), lo = d.getFloat32(10, true), step = d.getFloat32(14, true),
    cl = d.getUint32(18, true), hl = d.getUint32(22, true);
  if (buffer.byteLength !== 26 + cl + hl) throw Error("Tile cut short");
  /* one post beyond each side of the tile is stored too */
  var w = n + 2, raw = await inflate(new Uint8Array(buffer, 26 + cl, hl)), q = new Int32Array(w * w), m = new Float32Array(w * w), top = -1e9, low = 1e9;
  if (raw.length !== 2 * w * w) throw Error("Tile heights cut short");
  for (var j = 0; j < w; j++) for (var i = 0; i < w; i++) {
    var k = j * w + i, z = raw[k] | (raw[w * w + k] << 8), r = (z >>> 1) ^ -(z & 1);
    var left = i ? q[k - 1] : 0, up = j ? q[k - w] : 0, both = i && j ? q[k - w - 1] : 0;
    q[k] = r + (i && j ? left + up - both : i ? left : up);
    var v = lo + q[k] * step;
    m[k] = v; if (v > top) top = v; if (v < low) low = v;
  }
  return { c: c, n: n, cl: cl, m: m, top: top, low: low };
}
/* positions relative to the middle of the tile: a grid of SEG x SEG, and a ring hung below the edge to close seams */
function mesh(tile, level, x, y, radius) {
  var size = Math.PI / (1 << level), lon0 = -Math.PI + x * size, lat0 = Math.PI / 2 - y * size;
  var n = tile.n, stride = (n - 1) / SEG, side = SEG + 1, ring = side * 4;
  var pos = new Float32Array((side * side + ring) * 3), uv = new Float32Array((side * side + ring) * 2);
  var mlat = lat0 - size / 2, mlon = lon0 + size / 2;
  var mid = [radius * Math.cos(mlat) * Math.cos(mlon), radius * Math.cos(mlat) * Math.sin(mlon), radius * Math.sin(mlat)];
  var reach = 0;
  function put(k, i, j, drop) {
    var lat = lat0 - size * j / SEG, lon = lon0 + size * i / SEG, r = radius + tile.m[(Math.round(j * stride) + 1) * (n + 2) + Math.round(i * stride) + 1] / 1000 - drop;
    var cl = Math.cos(lat);
    var px = r * cl * Math.cos(lon) - mid[0], py = r * cl * Math.sin(lon) - mid[1], pz = r * Math.sin(lat) - mid[2];
    pos[3 * k] = px; pos[3 * k + 1] = py; pos[3 * k + 2] = pz; uv[2 * k] = i / SEG; uv[2 * k + 1] = j / SEG;
    reach = Math.max(reach, Math.hypot(px, py, pz));
  }
  for (var j = 0; j < side; j++) for (var i = 0; i < side; i++) put(j * side + i, i, j, 0);
  /* the skirt: deep enough for the difference to a coarser neighbour */
  var drop = radius * size / SEG * .6 + .2;
  for (var a = 0; a < side; a++) {
    put(side * side + a, a, 0, drop); put(side * side + side + a, a, SEG, drop);
    put(side * side + 2 * side + a, 0, a, drop); put(side * side + 3 * side + a, SEG, a, drop);
  }
  return { pos: pos, uv: uv, mid: mid, reach: reach };
}
onmessage = async function (e) {
  var job = e.data;
  try {
    var t = await heights(job.buffer), g = mesh(t, job.level, job.x, job.y, job.radius);
    var h = new Uint16Array((t.n + 2) * (t.n + 2));
    for (var k = 0; k < h.length; k++) h[k] = half(t.m[k]);
    var bitmap = null;
    if (t.cl) bitmap = await createImageBitmap(new Blob([new Uint8Array(job.buffer, 26, t.cl)], { type: "image/webp" }),
      { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    var out = { id: job.id, c: t.c, n: t.n, top: t.top / 1000, low: t.low / 1000, h: h, bitmap: bitmap, pos: g.pos, uv: g.uv, mid: g.mid, reach: g.reach };
    postMessage(out, [h.buffer, g.pos.buffer, g.uv.buffer].concat(bitmap ? [bitmap] : []));
  } catch (error) {
    postMessage({ id: job.id, error: String(error && error.message || error) });
  }
};
