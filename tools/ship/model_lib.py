"""SKY-229 package C: shapes, occlusion and packing for the workshop's baked models. numpy only, except the occlusion
and fusing which use Blender's mathutils/bpy. Coordinates as three.js: y up, +z belly."""
import gzip, json, math, os, struct
import numpy as np

# material ids: the shader in model.js holds metalness and roughness for each
SKIN, WELD, INNER, ALLOY, COPPER, NOZZLE, PIPE, PAINT, RUBBER, TPS, YELLOW, CLOTH, GLOSS, GLASS, LAMP, STONE, WEAVE, NACRE, MILL, WOOD = range(20)

DETAIL = float(os.environ.get("SHIP_LOD", "1"))     # below 1: the lighter model for weak phones
def seg_of(n, least):
    return max(least, int(round(n * DETAIL)))

STEEL = (0.62, 0.60, 0.57); DULL = (0.46, 0.45, 0.43); DARK = (0.20, 0.19, 0.18); BLACK = (0.015, 0.015, 0.017)
CU = (0.90, 0.50, 0.30); WHITE = (0.78, 0.78, 0.76); GREY = (0.22, 0.23, 0.24); YEL = (0.75, 0.42, 0.02); ORANGE = (0.90, 0.16, 0.01)

V = lambda *a: np.array(a, np.float64)
def unit(a):
    n = np.linalg.norm(a, axis=-1, keepdims=True)
    return a / np.maximum(n, 1e-12)

class Mesh:
    """pieces gathered into one buffer"""
    def __init__(s, name, **info):
        s.name, s.info = name, info
        s.P, s.N, s.T, s.C, s.M, s.U = [], [], [], [], [], []
        s.n = 0
    def add(s, p, n, t, col, mat, uv=None):
        p = np.asarray(p, np.float64).reshape(-1, 3); n = unit(np.asarray(n, np.float64).reshape(-1, 3))
        t = np.asarray(t, np.int64).reshape(-1, 3)
        # wind every triangle the way its normals look
        f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        keep = np.linalg.norm(f, axis=1) > 1e-12
        t, f = t[keep], f[keep]
        flip = np.einsum("ij,ij->i", f, n[t].sum(1)) < 0
        t[flip] = t[flip][:, ::-1]
        s.P.append(p); s.N.append(n); s.T.append(t + s.n); s.M.append(np.full(len(p), mat, np.int8))
        c = np.asarray(col, np.float64)
        s.C.append(np.broadcast_to(c, (len(p), 3)).copy())
        s.U.append(np.zeros((len(p), 2)) if uv is None else np.asarray(uv, np.float64).reshape(-1, 2))
        s.n += len(p)
        return s
    def done(s):
        s.p, s.nn, s.t, s.c, s.m, s.u = (np.concatenate(x) for x in (s.P, s.N, s.T, s.C, s.M, s.U))
        s.ao = np.ones(len(s.p))
        return s
    @property
    def tris(s): return sum(len(t) for t in s.T)

# ---------------------------------------------------------------- shapes
def grid(m, p, n, col, mat, uv=None, closed=False):
    """p, n: (rows, cols, 3)"""
    R, C = p.shape[:2]
    i = np.arange(R * C).reshape(R, C)
    a, b = i[:-1], i[1:]
    if closed:
        a2, b2 = np.roll(a, -1, 1), np.roll(b, -1, 1)
    else:
        a, b, a2, b2 = a[:, :-1], b[:, :-1], a[:, 1:], b[:, 1:]
    t = np.concatenate([np.stack([a, a2, b2], -1).reshape(-1, 3), np.stack([a, b2, b], -1).reshape(-1, 3)])
    m.add(p.reshape(-1, 3), n.reshape(-1, 3), t, col, mat, None if uv is None else uv.reshape(-1, 2))

def revolve(m, profile, col, mat, seg=96, a0=0.0, a1=2 * math.pi, at=(0, 0, 0), axis=None, inward=False, sharp=True, uvf=None):
    """profile: [(r, y)] turned round +y (angle from +z towards +x). sharp: each span has its own normal unless
    nearly in line with its neighbour. axis: unit vector to use instead of +y."""
    pr = np.asarray(profile, np.float64)
    d = np.diff(pr, axis=0); sn = unit(np.stack([d[:, 1], -d[:, 0]], 1))
    if inward: sn = -sn
    closed = abs(a1 - a0 - 2 * math.pi) < 1e-6
    seg = seg_of(seg, 6)
    a = np.linspace(a0, a1, seg, endpoint=not closed) if closed else np.linspace(a0, a1, seg + 1)
    ca, sa = np.cos(a), np.sin(a)
    rows, norms = [], []
    for i in range(len(d)):
        n0 = sn[i]; n1 = sn[i]
        if i > 0 and (not sharp or np.dot(sn[i], sn[i - 1]) > 0.8): n0 = unit(sn[i] + sn[i - 1])
        if i < len(d) - 1 and (not sharp or np.dot(sn[i], sn[i + 1]) > 0.8): n1 = unit(sn[i] + sn[i + 1])
        rows.append((pr[i], n0, pr[i + 1], n1))
    M = np.eye(3)
    if axis is not None:
        y = unit(np.asarray(axis, float)); x = unit(np.cross(y, [0, 0, 1] if abs(y[2]) < 0.9 else [1, 0, 0])); z = np.cross(x, y)
        M = np.stack([x, y, z], 1)
    for p0, n0, p1, n1 in rows:
        P = np.stack([np.stack([sa * r, np.full_like(a, h), ca * r], 1) for r, h in (p0, p1)])
        N = np.stack([np.stack([sa * nn[0], np.full_like(a, nn[1]), ca * nn[0]], 1) for nn in (n0, n1)])
        uv = None if uvf is None else np.stack([np.stack(uvf(a, r, h), 1) for r, h in (p0, p1)])
        grid(m, P @ M.T + np.asarray(at, float), N @ M.T, col, mat, uv, closed)

def spline(pts, n):
    """Catmull-Rom through pts, n points"""
    P = np.asarray(pts, float)
    if len(P) == 2: return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n)[:, None]
    Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]])
    out = []
    for u in np.linspace(0, len(P) - 1, n):
        i = min(int(u), len(P) - 2); t = u - i; p0, p1, p2, p3 = Q[i:i + 4]
        out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return np.array(out)

def tube(m, pts, r, col, mat, seg=10, n=None, caps=True, smooth=True):
    path = spline(pts, n or max(2, (len(pts) - 1) * 8 + 1)) if smooth and len(pts) > 2 else np.asarray(pts, float)
    if DETAIL < 1 and len(path) > 12: path = path[np.round(np.linspace(0, len(path) - 1, seg_of(len(path), 12))).astype(int)]
    seg = seg_of(seg, 4)
    r = np.broadcast_to(np.asarray(r, float), len(path))
    tan = unit(np.gradient(path, axis=0))
    ref = V(0, 0, 1) if abs(tan[0][2]) < 0.9 else V(1, 0, 0)
    a = unit(np.cross(tan[0], ref))
    A = []
    for t in tan:
        a = unit(a - t * np.dot(a, t)); A.append(a)
    A = np.array(A); B = np.cross(tan, A)
    th = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    N = A[:, None] * np.cos(th)[None, :, None] + B[:, None] * np.sin(th)[None, :, None]
    P = path[:, None] + N * r[:, None, None]
    grid(m, P, N, col, mat, closed=True)
    if caps:
        for i, s in ((0, -1), (len(path) - 1, 1)):
            p = np.concatenate([P[i], [path[i]]]); tr = [(k, (k + 1) % seg, seg) for k in range(seg)]
            m.add(p, np.tile(tan[i] * s, (seg + 1, 1)), tr, col, mat)

def rbox(m, c, size, col, mat, r=0.0, rot=None, seg=2):
    """a box with rounded edges (r = radius, 0 = sharp)"""
    h = np.asarray(size, float) / 2; r = min(r, h.min() * 0.95)
    R = np.eye(3) if rot is None else rot
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        for sgn in (-1, 1):
            def coords(k):
                if r <= 0: return np.array([-h[k], h[k]])
                t = np.linspace(0, math.pi / 4, seg + 1)
                lo = -(h[k] - r) - r * np.tan(t[::-1]); hi = (h[k] - r) + r * np.tan(t)
                return np.concatenate([lo, hi])
            a, b = coords(u), coords(v)
            P = np.zeros((len(a), len(b), 3)); P[..., ax] = sgn * h[ax]; P[..., u] = a[:, None]; P[..., v] = b[None, :]
            if r > 0:
                q = np.clip(P, -(h - r), h - r); N = unit(P - q); P = q + N * r
            else:
                N = np.zeros_like(P); N[..., ax] = sgn
            grid(m, P @ R.T + np.asarray(c, float), N @ R.T, col, mat)

def rot(axis, a):
    ax = unit(np.asarray(axis, float)); x, y, z = ax; c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])

def poly_prism(m, poly, depth, col, mat, at=(0, 0, 0), R=None, bevel=0.0, uvf=None, col_side=None):
    """a flat outline [(x, y)] (counter-clockwise) given a thickness along z, with a chamfer"""
    P = np.asarray(poly, float); n = len(P); R = np.eye(3) if R is None else R; at = np.asarray(at, float)
    e = unit(np.roll(P, -1, 0) - P); en = np.stack([e[:, 1], -e[:, 0]], 1)          # outward
    vn = unit(en + np.roll(en, 1, 0)); k = np.einsum("ij,ij->i", vn, en)[:, None]
    I = P - vn * (bevel / np.maximum(k, 0.3)) if bevel else P
    def fan(Q, z, nz):
        tr = earclip(Q)
        p = np.c_[Q, np.full(n, z)]
        m.add(p @ R.T + at, np.tile(V(0, 0, nz) @ R.T, (n, 1)), tr, col, mat, None if uvf is None else uvf(p @ R.T + at))
    hz = depth / 2
    fan(I, hz, 1); fan(I, -hz, -1)
    rings = [(I, hz, None), (P, hz - bevel, None), (P, -hz + bevel, None), (I, -hz, None)] if bevel else [(P, hz, None), (P, -hz, None)]
    for (A, za, _), (B, zb, _) in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            q = np.array([[*A[i], za], [*A[j], za], [*B[j], zb], [*B[i], zb]])
            f = np.cross(q[1] - q[0], q[3] - q[0])
            nn = unit(f); 
            if np.dot(nn[:2], en[i]) < 0: nn = -nn
            m.add(q @ R.T + at, np.tile(nn @ R.T, (4, 1)), [(0, 1, 2), (0, 2, 3)], col_side or col, mat)

def earclip(Q):
    idx = list(range(len(Q))); out = []
    area = sum(Q[i][0] * Q[(i + 1) % len(Q)][1] - Q[(i + 1) % len(Q)][0] * Q[i][1] for i in idx)
    if area < 0: idx.reverse()
    def cr(a, b, c): return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    guard = 0
    while len(idx) > 3 and guard < 10000:
        guard += 1
        for k in range(len(idx)):
            i, j, l = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = Q[i], Q[j], Q[l]
            if cr(a, b, c) <= 1e-12: continue
            if any(cr(a, b, Q[q]) > 1e-12 and cr(b, c, Q[q]) > 1e-12 and cr(c, a, Q[q]) > 1e-12 for q in idx if q not in (i, j, l)): continue
            out.append((i, j, l)); idx.pop(k); break
        else:
            break
    if len(idx) == 3: out.append(tuple(idx))
    return out

# ---------------------------------------------------------------- occlusion (Blender) and packing
def bvh_of(meshes, extra_floor=None):
    import bpy  # noqa: brings mathutils
    from mathutils.bvhtree import BVHTree
    P, T, base = [], [], 0
    for m in meshes:
        P += m.p.tolist(); T += (m.t + base).tolist(); base += len(m.p)
    if extra_floor is not None:
        y = extra_floor; P += [[-200, y, -200], [200, y, -200], [200, y, 200], [-200, y, 200]]
        T += [[base, base + 1, base + 2], [base, base + 2, base + 3]]
    return BVHTree.FromPolygons(P, T)

def occlude(m, bvh, rays=32, reach=4.0, floor=0.22):
    from mathutils import Vector
    g = math.pi * (3 - math.sqrt(5))
    dirs = [(math.sqrt((i + 0.5) / rays) * math.cos(i * g), math.sqrt((i + 0.5) / rays) * math.sin(i * g), math.sqrt(1 - (i + 0.5) / rays)) for i in range(rays)]
    cache = {}
    for i in range(len(m.p)):
        key = (tuple(np.round(m.p[i] * 25).astype(int)), tuple(np.round(m.nn[i] * 4).astype(int)))
        if key in cache: m.ao[i] = cache[key]; continue
        N = Vector(m.nn[i]); a = N.orthogonal().normalized(); b = N.cross(a)
        o = Vector(m.p[i]) + N * 0.02; hit = 0.0
        for x, y, z in dirs:
            h = bvh.ray_cast(o, a * x + b * y + N * z, reach)
            if h[0] is not None: hit += 1.0 - 0.7 * (h[3] / reach) ** 0.7
        m.ao[i] = cache[key] = floor + (1 - floor) * max(0.0, 1 - hit / rays)

def pack(meshes, path, extra=None):
    blob = bytearray(); head = []
    for m in meshes:
        n = len(m.p); lo, hi = m.p.min(0), m.p.max(0); mid = (lo + hi) / 2; sc = np.maximum((hi - lo) / 2, 1e-4) / 32767
        uv = bool(np.any(m.u))
        e = dict(name=m.name, n=n, ni=int(m.t.size), off=len(blob), mid=[round(float(x), 5) for x in mid], sc=[float(x) for x in sc], uv=uv, **m.info)
        pos = np.zeros((n, 4), np.int16); pos[:, :3] = np.round((m.p - mid) / sc)
        nrm = np.zeros((n, 4), np.int8); nrm[:, :3] = np.round(m.nn * 127); nrm[:, 3] = m.m
        col = np.zeros((n, 4), np.uint8); col[:, :3] = np.clip(np.sqrt(m.c) * 255, 0, 255); col[:, 3] = np.clip(m.ao * 255, 0, 255)
        blob += pos.tobytes() + nrm.tobytes() + col.tobytes()
        if uv: blob += m.u.astype(np.float32).tobytes()
        blob += m.t.astype(np.uint16 if n < 65536 else np.uint32).tobytes()
        while len(blob) % 4: blob += b"\0"
        head.append(e)
    j = json.dumps(dict(meshes=head, **(extra or {})), separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    with open(path, "wb") as f:
        f.write(gzip.compress(struct.pack("<I", len(j)) + j + bytes(blob), 9, mtime=0))
    print(os.path.basename(path), os.path.getsize(path), "bytes", sum(m.t.shape[0] for m in meshes), "triangles")
