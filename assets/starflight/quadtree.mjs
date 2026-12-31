// SKY-240. The quadtree's pure part (no three.js): tile names, what can be seen, how coarse a tile looks.
// Level l is 2^(l+1) x 2^l equirectangular tiles, x from 180 W eastwards, y from the north pole southwards.
export const SEG = 64;
export const key = (l, x, y) => l + "-" + x + "-" + y;
export const parent = t => key(t.l - 1, t.x >> 1, t.y >> 1);

const spheres = new Map();
// The direction of a tile's middle and the angle to its farthest point.
export function cap(l, x, y) {
  const k = key(l, x, y);
  let found = spheres.get(k);
  if (!found) {
    const size = Math.PI / (1 << l), lat0 = Math.PI / 2 - y * size, lon0 = -Math.PI + x * size;
    const v = (lat, lon) => [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    const mid = v(lat0 - size / 2, lon0 + size / 2);
    let angle = 0;
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) {
      const p = v(lat0 - size * i / 2, lon0 + size * j / 2);
      angle = Math.max(angle, Math.acos(Math.max(-1, Math.min(1, p[0] * mid[0] + p[1] * mid[1] + p[2] * mid[2]))));
    }
    found = { mid, angle, size };
    spheres.set(k, found);
  }
  return found;
}
// Angle at the body's centre between the point below the eye and the nearest point of the tile.
function apart(tile, look) {
  const { mid, angle } = cap(tile.l, tile.x, tile.y), e = look.eye, d = Math.hypot(...e);
  return Math.max(0, Math.acos(Math.max(-1, Math.min(1, (e[0] * mid[0] + e[1] * mid[1] + e[2] * mid[2]) / d))) - angle);
}
// Above the horizon (mountains reach over it) and inside the camera's cone.
export function visible(tile, look) {
  const d = Math.hypot(...look.eye), R = look.radius;
  const horizon = Math.acos(Math.min(1, R / Math.max(d, R + .01))) + Math.acos(R / (R + look.top));
  if (apart(tile, look) > horizon) return false;
  const { mid, angle } = cap(tile.l, tile.x, tile.y);
  const reach = 2 * R * Math.sin(Math.min(angle, Math.PI) / 2) + look.top;
  const v = [mid[0] * R - look.eye[0], mid[1] * R - look.eye[1], mid[2] * R - look.eye[2]];
  const dot = a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
  const z = dot(look.forward);
  if (z < -reach) return false;
  return Math.abs(dot(look.right)) - z * look.tx <= reach * Math.hypot(1, look.tx) &&
    Math.abs(dot(look.up)) - z * look.ty <= reach * Math.hypot(1, look.ty);
}
// How many screen pixels one texel of the tile covers where it is nearest: over 1 and it starts to blur.
export function screenError(tile, look) {
  const { size } = cap(tile.l, tile.x, tile.y), R = look.radius, d = Math.hypot(...look.eye);
  const theta = apart(tile, look);
  const near = Math.max(d - R - look.top * .3, Math.hypot(R * Math.sin(theta), d - R * Math.cos(theta)));
  return size * R / 384 / (near * look.pixel);
}
