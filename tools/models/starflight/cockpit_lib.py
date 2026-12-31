"""SKY-243: the small mesh kit of the cockpit. numpy only.
Coordinates as three.js, in metres: eye at the origin, x right, y up, the ship looks to -z.
Every add() of a primitive is one lightmap chart with metric UVs; the charts are packed by pack_charts()."""
import math
import numpy as np

V = lambda *a: np.array(a, np.float64)


def unit(a):
    a = np.asarray(a, np.float64)
    n = np.linalg.norm(a, axis=-1, keepdims=True)
    return a / np.maximum(n, 1e-12)


def rot(axis, deg):
    x, y, z = unit(axis)
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s],
                     [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
                     [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


def frame(n, up=(0, 1, 0)):
    """a right-handed frame whose third column is n: (right, up, n)"""
    n = unit(n)
    up = V(*up)
    if abs(np.dot(n, up)) > .98:
        up = V(0, 0, -1) if n[1] > 0 else V(0, 0, 1)
    r = unit(np.cross(up, n))
    u = np.cross(n, r)
    return np.stack([r, u, n], 1)


class Xf:
    """rigid placement: p -> R p + t"""
    def __init__(s, R=None, t=(0, 0, 0)):
        s.R = np.eye(3) if R is None else np.asarray(R, float)
        s.t = np.asarray(t, float)

    def p(s, p):
        return np.asarray(p, float) @ s.R.T + s.t

    def n(s, n):
        return np.asarray(n, float) @ s.R.T

    def __mul__(s, o):                       # s after o
        return Xf(s.R @ o.R, s.p(o.t))


class Mesh:
    """pieces gathered into one buffer"""
    def __init__(s, name):
        s.name = name
        s.P, s.N, s.T, s.M, s.W, s.G, s.U0, s.U1, s.charts = [], [], [], [], [], [], [], [], []
        s.n = 0

    def add(s, p, n, t, mat, wear=0.0, tag=0, uv0=None, uv=None, dens=1.0, xf=None, smooth_flip=True):
        p = np.asarray(p, np.float64).reshape(-1, 3)
        n = unit(np.asarray(n, np.float64).reshape(-1, 3))
        t = np.asarray(t, np.int64).reshape(-1, 3)
        if xf is not None:
            p, n = xf.p(p), xf.n(n)
        f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        keep = np.linalg.norm(f, axis=1) > 1e-11
        t, f = t[keep], f[keep]
        if not len(t):
            return
        flip = np.einsum("ij,ij->i", f, n[t].sum(1)) < 0
        t[flip] = t[flip][:, ::-1]
        if uv is None:                                   # planar chart
            a = unit(n.mean(0))
            F = frame(a)
            uv = np.stack([p @ F[:, 0], p @ F[:, 1]], 1)
        uv = np.asarray(uv, np.float64).reshape(-1, 2)
        uv = uv - uv.min(0)
        s.P.append(p)
        s.N.append(n)
        s.T.append(t + s.n)
        s.M.append(np.full(len(p), mat, np.uint8))
        s.W.append(np.broadcast_to(np.asarray(wear, float), len(p)).copy())
        s.G.append(np.full(len(p), tag, np.uint8))
        s.U0.append(np.zeros((len(p), 2)) if uv0 is None else np.asarray(uv0, float).reshape(-1, 2))
        s.U1.append(uv)
        s.charts.append([s.n, len(p), float(dens)])
        s.n += len(p)

    def done(s):
        for k in "PNMWGU0 U1".split():
            pass
        cat = lambda L, shape: np.concatenate(L) if L else np.zeros(shape)
        s.p = cat(s.P, (0, 3))
        s.nn = cat(s.N, (0, 3))
        s.t = cat(s.T, (0, 3)).astype(np.int64)
        s.m = cat(s.M, (0,)).astype(np.uint8)
        s.w = cat(s.W, (0,))
        s.g = cat(s.G, (0,)).astype(np.uint8)
        s.u0 = cat(s.U0, (0, 2))
        s.u1 = cat(s.U1, (0, 2))
        return s

    @property
    def tris(s):
        return sum(len(t) for t in s.T)


class Pen:
    """primitives drawing into a mesh with fixed defaults; `lod` < 1 makes the light model"""
    def __init__(s, mesh, lod=1.0):
        s.mesh, s.lod = mesh, lod

    def seg(s, n, least=3):
        return max(least, int(round(n * s.lod)))

    # ---- sheets --------------------------------------------------------------------------------------------------
    def grid(s, P, N, mat, closed=False, uv0=None, **kw):
        """P, N: (rows, cols, 3)"""
        if closed:
            P = np.concatenate([P, P[:, :1]], 1)
            N = np.concatenate([N, N[:, :1]], 1)
            if uv0 is not None:
                uv0 = np.concatenate([uv0, uv0[:, :1]], 1)
        R, C = P.shape[:2]
        i = np.arange(R * C).reshape(R, C)
        a, b, a2, b2 = i[:-1, :-1], i[1:, :-1], i[:-1, 1:], i[1:, 1:]
        t = np.concatenate([np.stack([a, a2, b2], -1).reshape(-1, 3), np.stack([a, b2, b], -1).reshape(-1, 3)])
        du = np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0)
        dv = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1)
        u = np.concatenate([[0], np.cumsum(du)])
        v = np.concatenate([[0], np.cumsum(dv)])
        uv = np.stack(np.meshgrid(u, v), -1)
        s.mesh.add(P.reshape(-1, 3), N.reshape(-1, 3), t, mat, uv=uv, uv0=None if uv0 is None else uv0.reshape(-1, 2), **kw)

    def poly(s, pts, n, mat, uv0=None, **kw):
        """a flat polygon in space, counter-clockwise seen from n"""
        pts = np.asarray(pts, float)
        F = frame(n)
        q = np.stack([pts @ F[:, 0], pts @ F[:, 1]], 1)
        tri = earclip(q)
        s.mesh.add(pts, np.tile(unit(n), (len(pts), 1)), tri, mat, uv=q, uv0=uv0, **kw)

    def quad(s, a, b, c, d, mat, n=None, **kw):
        a, b, c, d = (np.asarray(x, float) for x in (a, b, c, d))
        n = unit(np.cross(b - a, d - a)) if n is None else unit(n)
        s.poly([a, b, c, d], n, mat, **kw)

    def decal(s, c, R, w, h, rect, mat, **kw):
        """a label: centre, frame (right, up, out), size in metres, rect = (u0, v0, u1, v1) in the label atlas"""
        c = np.asarray(c, float)
        r, u, n = R[:, 0], R[:, 1], R[:, 2]
        p = [c - r * w / 2 - u * h / 2, c + r * w / 2 - u * h / 2, c + r * w / 2 + u * h / 2, c - r * w / 2 + u * h / 2]
        u0, v0, u1, v1 = rect
        s.mesh.add(p, np.tile(n, (4, 1)), [(0, 1, 2), (0, 2, 3)], mat, uv0=[(u0, v1), (u1, v1), (u1, v0), (u0, v0)], **kw)

    # ---- solids --------------------------------------------------------------------------------------------------
    def box(s, c, size, mat, r=0.003, R=None, seg=2, wear=0.0, skip=(), **kw):
        """a box with rounded edges. skip: faces left out, as ('-z', '+y', ...)"""
        h = np.asarray(size, float) / 2
        r = min(r, h.min() * .95)
        R = np.eye(3) if R is None else np.asarray(R, float)
        seg = s.seg(seg, 1)
        for ax in range(3):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            for sgn in (-1, 1):
                if ("-" if sgn < 0 else "+") + "xyz"[ax] in skip:
                    continue

                def coords(k):
                    if r <= 0:
                        return np.array([-h[k], h[k]])
                    t = np.linspace(0, math.pi / 4, seg + 1)
                    lo = -(h[k] - r) - r * np.tan(t[::-1])
                    hi = (h[k] - r) + r * np.tan(t)
                    return np.concatenate([lo, hi])
                a, b = coords(u), coords(v)
                P = np.zeros((len(a), len(b), 3))
                P[..., ax] = sgn * h[ax]
                P[..., u] = a[:, None]
                P[..., v] = b[None, :]
                if r > 0:
                    q = np.clip(P, -(h - r), h - r)
                    N = unit(P - q)
                    P = q + N * r
                    edge = 1 - np.abs(N[..., ax])            # 0 on the flat, up towards the rounded edge
                    w = np.clip(edge * 4, 0, 1) * wear
                else:
                    N = np.zeros_like(P)
                    N[..., ax] = sgn
                    w = np.zeros(P.shape[:2])
                s.grid(P @ R.T + np.asarray(c, float), N @ R.T, mat, wear=w.reshape(-1), **kw)

    def lathe(s, profile, mat, at=(0, 0, 0), axis=(0, 1, 0), n=32, a0=0.0, a1=360.0, smooth=(), wear=0.0, **kw):
        """profile [(radius, height)] turned round `axis`; every span has its own normals (crisp edges),
        except where the next span's index is in `smooth`."""
        pr = np.asarray(profile, float)
        d = np.diff(pr, axis=0)
        sn = unit(np.stack([d[:, 1], -d[:, 0]], 1))
        closed = abs(a1 - a0 - 360) < 1e-6
        n = s.seg(n, 6)
        a = np.radians(np.linspace(a0, a1, n, endpoint=False) if closed else np.linspace(a0, a1, n + 1))
        ca, sa = np.cos(a), np.sin(a)
        y = unit(axis)
        x = unit(np.cross(y, [0, 0, 1] if abs(y[2]) < .9 else [1, 0, 0]))
        M = np.stack([x, y, np.cross(x, y)], 1)
        wr = np.broadcast_to(np.asarray(wear, float), len(pr))
        for i in range(len(d)):
            n0 = n1 = sn[i]
            if i in smooth and i > 0:
                n0 = unit(sn[i] + sn[i - 1])
            if i + 1 in smooth and i + 1 < len(d):
                n1 = unit(sn[i] + sn[i + 1])
            P = np.stack([np.stack([ca * r, np.full_like(a, hh), -sa * r], 1) for r, hh in (pr[i], pr[i + 1])])
            N = np.stack([np.stack([ca * nn[0], np.full_like(a, nn[1]), -sa * nn[0]], 1) for nn in (n0, n1)])
            w = np.repeat([wr[i], wr[i + 1]], P.shape[1] + (1 if closed else 0))
            s.grid(P @ M.T + np.asarray(at, float), N @ M.T, mat, closed=closed, wear=w, **kw)

    def disc(s, c, n, radius, mat, seg=24, **kw):
        F = frame(n)
        k = s.seg(seg, 6)
        a = np.linspace(0, 2 * math.pi, k, endpoint=False)
        pts = np.asarray(c, float) + radius * (np.cos(a)[:, None] * F[:, 0] + np.sin(a)[:, None] * F[:, 1])
        s.poly(pts, n, mat, **kw)

    def cyl(s, at, axis, radius, height, mat, n=24, bevel=0.0015, cap=True, **kw):
        """a short cylinder standing on `at` along `axis`, top edge chamfered"""
        b = min(bevel, radius * .4, height * .4)
        prof = [(radius, 0), (radius, height - b), (radius - b, height)]
        if cap:
            prof.append((0, height))
        s.lathe(prof, mat, at=at, axis=axis, n=n, **kw)

    def tube(s, pts, radius, mat, n=10, samples=None, smooth=True, caps=True, **kw):
        path = spline(pts, samples or s.seg(max(2, (len(pts) - 1) * 10), 4) + 1) if smooth and len(pts) > 2 else np.asarray(pts, float)
        n = s.seg(n, 5)
        tan = unit(np.gradient(path, axis=0))
        ref = V(0, 0, 1) if abs(tan[0][2]) < .9 else V(1, 0, 0)
        a = unit(np.cross(tan[0], ref))
        A = []
        for t in tan:
            a = unit(a - t * np.dot(a, t))
            A.append(a)
        A = np.array(A)
        B = np.cross(tan, A)
        th = np.linspace(0, 2 * math.pi, n, endpoint=False)
        N = A[:, None] * np.cos(th)[None, :, None] + B[:, None] * np.sin(th)[None, :, None]
        P = path[:, None] + N * radius
        s.grid(P, N, mat, closed=True, **kw)
        if caps:
            for i, sg in ((0, -1), (len(path) - 1, 1)):
                order = P[i] if sg > 0 else P[i][::-1]
                s.poly(order, tan[i] * sg, mat, **{k: v for k, v in kw.items() if k != "wear"})

    def sweep(s, loop, out, F, profile, mat, closed=True, wear=0.0, smooth=(), **kw):
        """loop: (k, 2) points in the plane F = (origin, right, up, normal); out: their outward directions.
        profile: [(o, d)] o outwards from the loop, d towards the normal; spans are crisp unless in `smooth`."""
        O, r, u, nrm = (np.asarray(x, float) for x in F)
        base = O + loop[:, :1] * r + loop[:, 1:] * u
        outw = out[:, :1] * r + out[:, 1:] * u
        pr = np.asarray(profile, float)
        d = np.diff(pr, axis=0)
        # normal of a span in (o, d): left of the direction of travel
        sn = unit(np.stack([-d[:, 1], d[:, 0]], 1))
        wr = np.broadcast_to(np.asarray(wear, float), len(pr))
        for i in range(len(d)):
            n0 = n1 = sn[i]
            if i in smooth and i > 0:
                n0 = unit(sn[i] + sn[i - 1])
            if i + 1 in smooth and i + 1 < len(d):
                n1 = unit(sn[i] + sn[i + 1])
            # miter: at the loop's corners `out` is already scaled
            P = np.stack([base + outw * o + nrm * dd for o, dd in (pr[i], pr[i + 1])])
            N = np.stack([unit(unit(outw) * nn[0] + nrm * nn[1]) for nn in (n0, n1)])
            cnt = P.shape[1] + (1 if closed else 0)
            s.grid(P, N, mat, closed=closed, wear=np.repeat([wr[i], wr[i + 1]], cnt), **kw)

    def slab(s, loop, out, F, depth, mat, bevel=0.004, back=False, hole=None, **kw):
        """a rounded-edged plate: the outline `loop` in plane F, from d=-depth up to d=0 (its face)"""
        b = min(bevel, depth * .45)
        prof = [(0, -depth), (0, -b), (-b * .35, -b * .3), (-b, 0)]
        prof = [(o, d) for o, d in prof]
        s.sweep(loop, out, F, prof[::1], mat, smooth=(1, 2), **kw)
        O, r, u, nrm = (np.asarray(x, float) for x in F)
        inner = loop - out * b
        pts = O + inner[:, :1] * r + inner[:, 1:] * u
        s.poly(pts, nrm, mat, **{k: v for k, v in kw.items() if k != "wear"})
        if back:
            pts = O + loop[:, :1] * r + loop[:, 1:] * u - nrm * depth
            s.poly(pts[::-1], -nrm, mat, **{k: v for k, v in kw.items() if k != "wear"})


# ------------------------------------------------------------------------------------------------ outlines
def round_poly(corners, radius, seg=8, step=None):
    """a convex counter-clockwise polygon with rounded corners -> (points, outward unit directions).
    radius: one value or one per corner. step: longest straight piece."""
    C = np.asarray(corners, float)
    k = len(C)
    rad = np.broadcast_to(np.asarray(radius, float), k)
    P, O = [], []
    arcs = []
    for i in range(k):
        a, b, c = C[i - 1], C[i], C[(i + 1) % k]
        e0, e1 = unit(b - a), unit(c - b)
        n0, n1 = V(e0[1], -e0[0]), V(e1[1], -e1[0])
        half = math.acos(max(-1, min(1, float(np.dot(n0, n1))))) / 2
        r = max(rad[i], 1e-5)
        cut = r * math.tan(half)
        centre = b - e0 * cut - n0 * r
        a0 = math.atan2(n0[1], n0[0])
        a1 = math.atan2(n1[1], n1[0])
        if a1 < a0:
            a1 += 2 * math.pi
        ang = np.linspace(a0, a1, seg + 1)
        nn = np.stack([np.cos(ang), np.sin(ang)], 1)
        arcs.append((centre + nn * r, nn))
    for i in range(k):
        p, n = arcs[i]
        P += list(p)
        O += list(n)
        q, m = arcs[(i + 1) % k]
        L = np.linalg.norm(q[0] - p[-1])
        if step and L > step:
            cnt = int(math.ceil(L / step))
            for j in range(1, cnt):
                P.append(p[-1] + (q[0] - p[-1]) * j / cnt)
                O.append(n[-1])
    return np.array(P), np.array(O)


def rect(w, h, cx=0.0, cy=0.0):
    return np.array([(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)])


def spline(pts, n):
    P = np.asarray(pts, float)
    if len(P) == 2:
        return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n)[:, None]
    Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]])
    out = []
    for u in np.linspace(0, len(P) - 1, n):
        i = min(int(u), len(P) - 2)
        t = u - i
        p0, p1, p2, p3 = Q[i:i + 4]
        out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return np.array(out)


def earclip(Q):
    Q = [tuple(map(float, q)) for q in Q]
    n = len(Q)
    idx = list(range(n))
    area = sum(Q[i][0] * Q[(i + 1) % n][1] - Q[(i + 1) % n][0] * Q[i][1] for i in idx)
    if area < 0:
        idx.reverse()

    def cr(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    out, guard = [], 0
    while len(idx) > 3 and guard < 4 * n + 10:
        guard += 1
        best = None
        for k in range(len(idx)):
            i, j, l = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = Q[i], Q[j], Q[l]
            area2 = cr(a, b, c)
            if area2 <= 1e-12:
                continue
            x0, x1 = min(a[0], b[0], c[0]), max(a[0], b[0], c[0])
            y0, y1 = min(a[1], b[1], c[1]), max(a[1], b[1], c[1])
            if any(x0 <= Q[q][0] <= x1 and y0 <= Q[q][1] <= y1 and cr(a, b, Q[q]) > 1e-12 and cr(b, c, Q[q]) > 1e-12 and cr(c, a, Q[q]) > 1e-12
                   for q in idx if q not in (i, j, l)):
                continue
            # prefer well-shaped ears
            per = math.dist(a, b) + math.dist(b, c) + math.dist(c, a)
            score = area2 / (per * per)
            if best is None or score > best[0]:
                best = (score, k, (i, j, l))
            if score > .05:
                break
        if best is None:
            # collinear points left: drop one
            for k in range(len(idx)):
                i, j, l = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
                if abs(cr(Q[i], Q[j], Q[l])) <= 1e-12:
                    idx.pop(k)
                    break
            else:
                break
            continue
        out.append(best[2])
        idx.pop(best[1])
    if len(idx) == 3:
        out.append(tuple(idx))
    return out


def ray_loop(c, ang, loop):
    """where the ray from c at angle `ang` leaves the closed polygon `loop`"""
    d = V(math.cos(ang), math.sin(ang))
    best = None
    for i in range(len(loop)):
        a, b = loop[i], loop[(i + 1) % len(loop)]
        e = b - a
        den = d[0] * e[1] - d[1] * e[0]
        if abs(den) < 1e-12:
            continue
        w = a - c
        t = (w[0] * e[1] - w[1] * e[0]) / den
        u = (w[0] * d[1] - w[1] * d[0]) / den
        if t > 0 and -1e-9 <= u <= 1 + 1e-9 and (best is None or t > best):
            best = t
    return c + d * (best or 0)


def ring_between(hole, outer, extra=64):
    """two matching loops, from the hole's outline to the outer polygon, by rays from the hole's centre"""
    hole, outer = np.asarray(hole, float), np.asarray(outer, float)
    c = (hole.min(0) + hole.max(0)) / 2
    ang = lambda p: math.atan2(p[1] - c[1], p[0] - c[0])
    angles = sorted(set([ang(p) for p in hole] + [ang(p) for p in outer] + list(np.linspace(-math.pi, math.pi, extra, endpoint=False))))
    A = np.array([ray_loop(c, a, hole) for a in angles])
    B = np.array([ray_loop(c, a, outer) for a in angles])
    return A, B


# ------------------------------------------------------------------------------------------------ lightmap atlas
def pack_charts(meshes, size, pad=3, density=None):
    """gives every chart a place in a square atlas of `size` texels. density(centre) -> texels per metre
    (relative). Returns the scale that fitted; meshes get .lm (n, 2) in 0..1."""
    items = []
    for m in meshes:
        for first, count, dens in m.charts:
            uv = m.u1[first:first + count]
            c = m.p[first:first + count].mean(0)
            d = dens * (density(c) if density else 1.0)
            wh = uv.max(0)
            items.append((m, first, count, uv, wh * d, d))

    def attempt(scale):
        sizes = []
        for it in items:
            w, h = it[4] * scale
            turn = h > w
            if turn:
                w, h = h, w
            W = min(size - 2 * pad, max(2, int(math.ceil(w)) + 1))
            H = min(size - 2 * pad, max(2, int(math.ceil(h)) + 1))
            sizes.append((W, H, turn))
        order = sorted(range(len(items)), key=lambda i: (-sizes[i][1], -sizes[i][0]))
        # skyline
        sky = np.zeros(size, np.int32)
        pos = [None] * len(items)
        for i in order:
            W, H = sizes[i][0] + pad, sizes[i][1] + pad
            if W > size:
                return None
            # best (lowest) x over a coarse search
            from numpy.lib.stride_tricks import sliding_window_view
            tops = sliding_window_view(sky, W).max(1)
            x = int(np.argmin(tops))
            y = int(tops[x])
            if y + H > size:
                return None
            sky[x:x + W] = y + H
            pos[i] = (x, y)
        return sizes, pos

    lo, hi = 1.0, 4000.0
    best = None
    for _ in range(14):
        mid = math.sqrt(lo * hi)
        got = attempt(mid)
        if got:
            lo, best = mid, (mid, got)
        else:
            hi = mid
    scale, (sizes, pos) = best
    for m in meshes:
        m.lm = np.zeros((m.n, 2))
    for i, (m, first, count, uv, wh, d) in enumerate(items):
        W, H, turn = sizes[i]
        x, y = pos[i]
        q = uv * d * scale
        if turn:
            q = q[:, ::-1]
        ext = q.max(0)
        fit = np.minimum(1.0, (np.array([W, H]) - 1) / np.maximum(ext, 1e-9))
        q = q * fit + np.array([x + .5 + pad / 2, y + .5 + pad / 2])
        m.lm[first:first + count] = q / size
    return scale
