"""Shared tools for the SKY-179 models. Everything is built in the FILE's axes (y up, nose -z, x right, metres);
Blender is only used as a mesh engine (voxel remesh, smooth, decimate, BVH), so its z-up convention does not matter here."""
import bpy, bmesh, gzip, json, math, struct
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree


def V(*a):
    return np.array(a, dtype=float)


def smooth01(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    a = np.asarray(a, float); b = np.asarray(b, float)
    t = np.asarray(t, float)
    if t.ndim:
        t = t[:, None]
    return a * (1 - t) + b * t


def lin(r, g, b):
    """sRGB 0..255 -> linear"""
    c = np.array([r, g, b], float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def noise3(P, freq, seed=0.0, octaves=3):
    off = Vector((seed * 13.1, seed * 7.7, seed * 3.3))
    out = np.empty(len(P))
    for i, p in enumerate(P):
        out[i] = noise.fractal(Vector(p) * freq + off, 1.0, 2.0, octaves)
    return out


def voronoi3(P, freq):
    out = np.empty(len(P))
    for i, p in enumerate(P):
        d = noise.voronoi(Vector(p) * freq)[0]
        out[i] = d[1] - d[0]
    return out


# ---------------------------------------------------------------- shapes (return verts, tris)
def catmull(pts, n):
    """pts: (k, m) array of control rows; n samples per segment"""
    pts = np.asarray(pts, float)
    ext = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(n):
            t = s / n
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1])
    return np.array(out)


def tube(rows, sides=20, samples=6, up=(0, 1, 0), expo=2.0, cap=True):
    """rows: [x, y, z, r_side, r_up, r_down] along a spine. Cross sections are (super)ellipses with separate
    radii towards `up` and away from it."""
    R = catmull(rows, samples)
    R[:, 3:] = np.maximum(R[:, 3:], 0.004)
    P = R[:, :3]
    up = V(*up)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    rings = []
    ang = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    ca, sa = np.cos(ang), np.sin(ang)
    e = 2.0 / expo
    ca2 = np.sign(ca) * np.abs(ca) ** e
    sa2 = np.sign(sa) * np.abs(sa) ** e
    frames = []
    for p, t, row in zip(P, T, R):
        u = up - t * np.dot(up, t)
        u /= np.linalg.norm(u) + 1e-12
        s = np.cross(t, u)
        frames.append((p, t, u, s, row[3:]))
        ry = np.where(sa >= 0, row[4], row[5])
        rings.append(p + np.outer(ca2 * row[3], s) + np.outer(sa2 * ry, u))
    if cap:
        def dome(fr, sign):
            p, t, u, s, r = fr
            out = []
            depth = min(r[0], (r[1] + r[2]) / 2)
            for k in (0.45, 0.75, 0.93):
                sc = math.sqrt(1 - k * k)
                ry = np.where(sa >= 0, r[1], r[2])
                out.append(p + sign * t * depth * k + np.outer(ca2 * r[0] * sc, s) + np.outer(sa2 * ry * sc, u))
            return out, p + sign * t * depth
        a, apex0 = dome(frames[0], -1)
        b, apex1 = dome(frames[-1], 1)
        rings = a[::-1] + rings + b
    verts = np.vstack(rings)
    tris = []
    nr = len(rings)
    for i in range(nr - 1):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            c, d = a + sides, b + sides
            tris += [(a, b, d), (a, d, c)]
    if cap:
        i0, i1 = len(verts), len(verts) + 1
        verts = np.vstack([verts, apex0, apex1])
        for j in range(sides):
            tris.append((i0, (j + 1) % sides, j))
            tris.append((i1, (nr - 1) * sides + j, (nr - 1) * sides + (j + 1) % sides))
    return fix_winding(verts, np.array(tris))


def volume(v, t):
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    return np.einsum('ij,ij->i', a, np.cross(b, c)).sum() / 6


def fix_winding(v, t):
    if volume(v - v.mean(0), t) < 0:
        t = t[:, ::-1]
    return v, t


def cone(base, tip, r, sides=5, bend=(0, 0, 0), rings=1):
    """pointed spike (tooth, claw, horn); bend is an offset of its middle"""
    base = V(*base); tip = V(*tip)
    axis = tip - base
    a = np.cross(axis, V(0.3, 0.9, 0.31)); a /= np.linalg.norm(a)
    b = np.cross(axis, a); b /= np.linalg.norm(b)
    ang = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    verts = []
    for i in range(rings + 1):
        k = i / (rings + 1)
        c = base + axis * k + V(*bend) * 4 * k * (1 - k)
        rr = r * (1 - k ** 1.4)
        verts += [c + a * math.cos(x) * rr + b * math.sin(x) * rr for x in ang]
    verts += [tip, base]
    tris = []
    for i in range(rings):
        for j in range(sides):
            p, q = i * sides + j, i * sides + (j + 1) % sides
            tris += [(p, q, q + sides), (p, q + sides, p + sides)]
    n = len(verts)
    for j in range(sides):
        tris.append((rings * sides + j, rings * sides + (j + 1) % sides, n - 2))
        tris.append((n - 1, (j + 1) % sides, j))
    return fix_winding(np.array(verts), np.array(tris))


def ellipsoid(c, rx, ry, rz, nu=8, nv=6):
    verts = [V(c[0], c[1] - ry, c[2])]
    for i in range(1, nv):
        th = -math.pi / 2 + math.pi * i / nv
        for j in range(nu):
            ph = 2 * math.pi * j / nu
            verts.append(V(c[0] + rx * math.cos(th) * math.cos(ph), c[1] + ry * math.sin(th), c[2] + rz * math.cos(th) * math.sin(ph)))
    verts.append(V(c[0], c[1] + ry, c[2]))
    tris = []
    top = len(verts) - 1
    for j in range(nu):
        tris.append((0, 1 + j, 1 + (j + 1) % nu))
        tris.append((top, 1 + (nv - 2) * nu + (j + 1) % nu, 1 + (nv - 2) * nu + j))
    for i in range(nv - 2):
        for j in range(nu):
            a, b = 1 + i * nu + j, 1 + i * nu + (j + 1) % nu
            tris += [(a, a + nu, b + nu), (a, b + nu, b)]
    return fix_winding(np.array(verts), np.array(tris))


def slab(grid, thick):
    """grid (m, n, 3) surface -> closed solid of the given thickness (scalar or (m,n))"""
    m, n, _ = grid.shape
    du = np.gradient(grid, axis=0); dv = np.gradient(grid, axis=1)
    N = np.cross(du, dv)
    N /= np.linalg.norm(N, axis=2)[:, :, None] + 1e-12
    th = np.broadcast_to(np.asarray(thick, float), (m, n))[:, :, None]
    top = (grid + N * th / 2).reshape(-1, 3); bot = (grid - N * th / 2).reshape(-1, 3)
    verts = np.vstack([top, bot]); off = m * n
    tris = []
    for i in range(m - 1):
        for j in range(n - 1):
            a, b, c, d = i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1
            tris += [(a, b, c), (a, c, d), (off + a, off + c, off + b), (off + a, off + d, off + c)]
    border = [i * n for i in range(m)] + [(m - 1) * n + j for j in range(1, n)] + [i * n + n - 1 for i in range(m - 2, -1, -1)] + [j for j in range(n - 2, 0, -1)]
    for k in range(len(border)):
        a, b = border[k], border[(k + 1) % len(border)]
        tris += [(a, off + a, off + b), (a, off + b, b)]
    return fix_winding(verts, np.array(tris))


def join(parts):
    vs, ts, n = [], [], 0
    for v, t in parts:
        vs.append(v); ts.append(t + n); n += len(v)
    return np.vstack(vs), np.vstack(ts)


# ---------------------------------------------------------------- Blender passes
def _obj(v, t):
    me = bpy.data.meshes.new('m')
    me.from_pydata(v.tolist(), [], t.tolist())
    me.update()
    ob = bpy.data.objects.new('o', me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _eval(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', v)
    t = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', t)
    ev.to_mesh_clear()
    return v.reshape(-1, 3).astype(float), t.reshape(-1, 3).astype(np.int64)


def _drop(ob):
    me = ob.data
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)


def remesh(v, t, voxel, smooth=6, factor=0.6):
    ob = _obj(v, t)
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.adaptivity = 0
    s = ob.modifiers.new('s', 'SMOOTH'); s.iterations = smooth; s.factor = factor
    out = _eval(ob)
    _drop(ob)
    return out


def decimate(v, t, target):
    if len(t) <= target:
        return v, t
    ob = _obj(v, t)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = target / len(t); m.use_collapse_triangulate = True
    out = _eval(ob)
    _drop(ob)
    return out


def vertex_normals(v, t):
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    n = np.zeros_like(v)
    for k in range(3):
        np.add.at(n, t[:, k], fn)
    l = np.linalg.norm(n, axis=1)
    n[l < 1e-9] = (0, 1, 0)
    return n / np.linalg.norm(n, axis=1)[:, None]


def displace(v, t, amp, freq, scale_amp=0.0, scale_freq=1.0):
    n = vertex_normals(v, t)
    d = noise3(v, freq, 1.0) * amp
    if scale_amp:
        d += (np.clip(voronoi3(v, scale_freq) * 2.5, 0, 1) - 0.6) * scale_amp
    return v + n * d[:, None]


def organic(shapes, voxel, target, smooth=8, noise_amp=0.0, noise_freq=2.0, scales=0.0, scale_freq=6.0, factor=0.6):
    v, t = join(shapes)
    v, t = remesh(v, t, voxel, smooth, factor)
    if noise_amp or scales:
        v = displace(v, t, noise_amp, noise_freq, scales, scale_freq)
    return decimate(v, t, target)


def occlusion(v, n, t, dist, rays=28, strength=0.75, ground=None):
    bvh = BVHTree.FromPolygons(v.tolist(), t.tolist())
    rng = np.random.default_rng(7)
    D = rng.normal(size=(rays, 3)); D /= np.linalg.norm(D, axis=1)[:, None]
    out = np.ones(len(v))
    eps = dist * 0.01
    for i in range(len(v)):
        nn = n[i]
        hits = 0.0; total = 0.0
        o = Vector(v[i] + nn * eps)
        for d in D:
            c = float(np.dot(d, nn))
            if c < 0:
                d = -d; c = -c
            total += c
            h = bvh.ray_cast(o, Vector(d), dist)
            if h[0] is not None:
                hits += c * (1 - 0.6 * h[3] / dist)
            elif ground is not None and d[1] < -1e-3:
                s = (ground - o[1]) / d[1]
                if 0 < s < dist:
                    hits += c * (1 - s / dist)
        out[i] = 1 - strength * hits / max(total, 1e-6)
    return out


# ---------------------------------------------------------------- hard-surface normals
def split_normals(v, t, fc, fu, angle=40.0):
    """per-face colour (nf,3) and per-face uv (nf,2) -> welded vertices with angle-limited smooth normals"""
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    fn = np.cross(b - a, c - a)
    area = np.linalg.norm(fn, axis=1)
    unit = fn / (area[:, None] + 1e-12)
    cosl = math.cos(math.radians(angle))
    key = np.round(v * 2000).astype(np.int64)
    ids = {}
    pid = np.array([ids.setdefault(tuple(k), len(ids)) for k in key])
    around = [[] for _ in range(len(ids))]
    for f, tri in enumerate(t):
        for i in tri:
            around[pid[i]].append(f)
    out, P, N, C, U, idx = {}, [], [], [], [], []
    for f, tri in enumerate(t):
        for i in tri:
            fs = around[pid[i]]
            sel = [g for g in fs if np.dot(unit[g], unit[f]) >= cosl]
            n = fn[sel].sum(0); n /= np.linalg.norm(n) + 1e-12
            k = (pid[i], tuple(np.round(n * 100).astype(int)), tuple(np.round(fc[f] * 255).astype(int)), tuple(fu[f]))
            if k not in out:
                out[k] = len(P)
                P.append(v[i]); N.append(n); C.append(fc[f]); U.append(fu[f])
            idx.append(out[k])
    return np.array(P), np.array(N), np.array(C), np.array(U, float), np.array(idx).reshape(-1, 3)


# ---------------------------------------------------------------- GLB
def write_skm(path, P, N, C, U, T):
    assert len(P) < 65536, len(P)
    lo, hi = P.min(0), P.max(0)
    mid = (lo + hi) / 2
    s = float(max((hi - lo).max() / 2, 1e-6))
    n = len(P)
    qp = np.zeros((n, 4), '<i2'); qp[:, :3] = np.round((P - mid) / s * 32767)
    qn = np.zeros((n, 4), 'i1'); qn[:, :3] = np.round(np.clip(N, -1, 1) * 127)
    col = np.full((n, 4), 255, 'u1'); col[:, :C.shape[1]] = np.round(np.clip(C, 0, 1) * 255)
    uv = np.zeros((n, 2), '<f4'); uv[:, 0] = U[:, 0]; uv[:, 1] = np.round(np.clip(U[:, 1], 0, 1) * 100) / 100
    idx = T.astype('<u2').ravel()
    blobs = [qp.tobytes(), qn.tobytes(), col.tobytes(), uv.tobytes(), idx.tobytes()]
    strides = [8, 4, 4, 8, None]
    views, off, b = [], 0, b''
    for blob, st in zip(blobs, strides):
        view = {"buffer": 0, "byteOffset": off, "byteLength": len(blob), "target": 34963 if st is None else 34962}
        if st:
            view["byteStride"] = st
        views.append(view)
        pad = (4 - len(blob) % 4) % 4
        b += blob + b'\0' * pad
        off += len(blob) + pad
    acc = [
        {"bufferView": 0, "componentType": 5122, "normalized": True, "count": n, "type": "VEC3",
         "min": qp[:, :3].min(0).tolist(), "max": qp[:, :3].max(0).tolist()},
        {"bufferView": 1, "componentType": 5120, "normalized": True, "count": n, "type": "VEC3"},
        {"bufferView": 2, "componentType": 5121, "normalized": True, "count": n, "type": "VEC4"},
        {"bufferView": 3, "componentType": 5126, "count": n, "type": "VEC2"},
        {"bufferView": 4, "componentType": 5123, "count": len(idx), "type": "SCALAR"},
    ]
    js = {"asset": {"version": "2.0", "generator": "SkywardX tools/models/journey"}, "scene": 0, "scenes": [{"nodes": [0]}],
          "nodes": [{"mesh": 0, "translation": [round(float(x), 6) for x in mid], "scale": [round(s, 6)] * 3}],
          "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "COLOR_0": 2, "TEXCOORD_0": 3}, "indices": 4, "mode": 4}]}],
          "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(b)}]}
    j = json.dumps(js, separators=(',', ':')).encode()
    j += b' ' * ((4 - len(j) % 4) % 4)
    glb = struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + b
    with open(path, 'wb') as f:
        with gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0, compresslevel=9) as z:
            z.write(glb)
    check(path, P, T)


def read_skm(path):
    d = gzip.decompress(open(path, 'rb').read())
    magic, ver, total = struct.unpack_from('<III', d, 0)
    assert magic == 0x46546C67 and ver == 2 and total == len(d)
    jl = struct.unpack_from('<I', d, 12)[0]
    js = json.loads(d[20:20 + jl])
    bin_ = d[28 + jl:]
    def acc(i):
        a = js['accessors'][i]; v = js['bufferViews'][a['bufferView']]
        T = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5126: '<f4'}[a['componentType']]
        k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        size = np.dtype(T).itemsize
        stride = v.get('byteStride', size * k)
        raw = np.frombuffer(bin_, 'u1', v['byteLength'], v['byteOffset']).reshape(-1, stride)[:a['count'], :size * k]
        out = np.frombuffer(raw.tobytes(), T).reshape(a['count'], k).astype(float)
        if a.get('normalized'):
            out /= {'i1': 127, 'u1': 255, '<i2': 32767, '<u2': 65535}[T]
        return out
    nd = js['nodes'][0]
    pr = js['meshes'][0]['primitives'][0]
    A = pr['attributes']
    P = acc(A['POSITION']) * nd['scale'] + nd['translation']
    T = acc(pr['indices']).astype(np.int64).reshape(-1, 3)
    return P, acc(A['NORMAL']), acc(A['COLOR_0']), acc(A['TEXCOORD_0']), T


def check(path, P, T):
    p, n, c, u, t = read_skm(path)
    assert len(p) == len(P) and len(t) == len(T)
    assert t.max() < len(p)
    assert np.abs(p - P).max() < np.ptp(P, axis=0).max() / 20000 + 1e-4
    assert np.all(np.abs(np.linalg.norm(n, axis=1) - 1) < 0.05), "bad normal"
    assert u[:, 1].min() >= 0 and u[:, 1].max() <= 1
