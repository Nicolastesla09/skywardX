"""SKY-229 D: the ancient site of the Self-healing station, drawn from the archaeology and lit by ray casting.
A Doric column with its capital, a second column taken apart at one drum joint (square wooden block and round pin in
their sockets, a polished rim round a slightly sunk middle), an ashlar wall with double-T iron clamps in poured lead,
and one clamp joint sawn open along its middle. Sizes are of the order of the Parthenon's, not a survey of it.
Sun and sky light are computed once here (rays against the whole set) and kept per vertex.
  <venv with bpy>/python heal_greek.py ../../assets/lab/ship/data/heal_greek.bin
File (gzip): int32 nv, ni; float32 scale; int16 pos[nv][3]; int8 normal[nv][3]; uint8 sun[nv], sky[nv] (0..252), mat[nv]; int32 index[ni] as differences from the one before."""
import gzip, sys
import numpy as np
import bpy  # brings mathutils
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

MARBLE, IRON, LEAD, WOOD, GROUND, CUT, RED, WHITE = range(8)
SUN = Vector((-0.62, 0.56, 0.55)).normalized()
P, F, M = [], [], []          # points, triangles, material per point
rng = np.random.default_rng(7)


def grid(fn, nu, nv, mat, flip=False, wrap=False):
    """a sheet of points fn(u, v), u and v in 0..1"""
    base = len(P)
    for j in range(nv + 1):
        for i in range(nu if wrap else nu + 1):
            p = fn(i / nu, j / nv)
            P.append(p); M.append(mat(p) if callable(mat) else mat)
    w = nu if wrap else nu + 1
    for j in range(nv):
        for i in range(nu):
            a = base + j * w + i; b = base + j * w + (i + 1) % w; c = a + w; d = b + w
            for t in ((a, b, d), (a, d, c)):
                F.append(t[::-1] if flip else t)


def chip(p, amt, f=9.0):
    n = noise.noise_vector(Vector(p) * f)
    return Vector(p) + n * amt


def block(c, s, mat=MARBLE, res=0.09, top=None, wear=0.006, cut_x=None, open_top=False, cut_front=False):
    """a squared stone: centre c, size s; corners a little rounded and knocked; top(x, z) -> depth below the top face"""
    cx, cy, cz = c; hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
    R = min(0.012, hx * 0.3, hy * 0.3, hz * 0.3)
    def shape(x, y, z):
        q = Vector((max(-hx + R, min(hx - R, x)), max(-hy + R, min(hy - R, y)), max(-hz + R, min(hz - R, z))))
        d = Vector((x, y, z)) - q
        p = q + (d.normalized() * R if d.length > 1e-9 else d)
        e = sorted([hx - abs(x), hy - abs(y), hz - abs(z)])[1]      # near an edge
        p = p + Vector((cx, cy, cz))
        return chip(p, wear * (0.25 + 2.2 * max(0, 1 - e / 0.05)))
    def steps(h):
        n = max(2, int(round(2 * h / res)))
        a = np.linspace(-h, h, n + 1)
        return sorted(set([-h, -h + R, h - R, h] + list(a[1:-1])))
    xs, ys, zs = steps(hx), steps(hy), steps(hz)
    def sheet(A, B, fn, flip, m):
        base = len(P)
        for b in B:
            for a in A:
                P.append(fn(a, b)); M.append(m)
        w = len(A)
        for j in range(len(B) - 1):
            for i in range(w - 1):
                a = base + j * w + i; q = (a, a + 1, a + w + 1, a + w)
                for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
                    F.append(t[::-1] if flip else t)
    sheet(xs, ys, lambda x, y: shape(x, y, hz), False, CUT if cut_front else mat)
    sheet(xs, ys, lambda x, y: shape(x, y, -hz), True, mat)
    sheet(zs, ys, lambda z, y: shape(hx, y, z), True, CUT if cut_x == 1 else mat)
    sheet(zs, ys, lambda z, y: shape(-hx, y, z), False, CUT if cut_x == -1 else mat)
    sheet(xs, zs, lambda x, z: shape(x, -hy, z), False, mat)
    if not open_top:
        sheet(xs, zs, lambda x, z: shape(x, hy, z), True, mat)


# ---------- the column ----------
NF = 20
def flute_r(R, th):
    t = (th / (2 * np.pi) * NF) % 1.0
    return R * (1 - 0.055 * np.sqrt(max(0.0, 1 - (2 * t - 1) ** 2)))   # shallow flutes meeting in sharp arrises

def shaft_R(y, H, r0, r1):
    s = y / H
    return r0 + (r1 - r0) * s + 0.017 * r0 * np.sin(np.pi * s)         # entasis: a slight swelling

def drum(cx, cz, y0, y1, H, r0, r1, rot, res=NF * 6, nv=4, base=0.0, caps=(True, True), socket=False):
    def side(u, v):
        th = u * 2 * np.pi + rot; y = y0 + (y1 - y0) * v
        r = flute_r(shaft_R(y, H, r0, r1), th)
        e = min(y - y0, y1 - y)
        r -= 0.010 * max(0, 1 - e / 0.03) ** 2
        p = chip((cx + r * np.cos(th), base + y, cz - r * np.sin(th)), 0.006 + 0.022 * max(0, 1 - e / 0.035) * max(0, noise.noise(Vector((th * 7, y * 3, 2.0)))))
        return p
    grid(side, res, nv, MARBLE, wrap=True)
    for top, want in ((0, caps[0]), (1, caps[1])):
        if not want:
            continue
        y = y1 if top else y0
        R = shaft_R(y, H, r0, r1) - 0.009
        def cap(u, v, y=y, R=R, top=top):
            th = u * 2 * np.pi + rot
            rr = flute_r(R, th)
            x, z = rr * v * np.cos(th), -rr * v * np.sin(th)
            d = 0.0
            if socket:
                rad = v * rr / R
                if rad < 0.70: d = 0.008                     # middle worked a little low, the rim ground to touch
                if max(abs(x), abs(z)) < 0.085: d = 0.11      # square socket
            return Vector((cx + x, base + y - (d if top else -d), cz + z))
        grid(cap, res, 24 if socket else 4, CUT if socket and top else MARBLE, flip=top == 1, wrap=True)

def column(cx, cz, H=8.6, r0=0.86, r1=0.66, n=8, base=0.0):
    h = H / n
    for k in range(n):
        drum(cx, cz, k * h, (k + 1) * h - 0.004, H, r0, r1, 0.01 * np.sin(k * 3.1), caps=(k > 0, True), base=base)
    # capital: necking rings, the cushion, the square slab
    def echinus(u, v):
        th = u * 2 * np.pi; y = H + 0.42 * v
        r = r1 * (1.0 + 0.42 * np.sin(v * np.pi / 2) ** 1.3) - (0.012 if v < 0.12 and int(v * 60) % 2 else 0)
        return chip((cx + r * np.cos(th), base + y, cz - r * np.sin(th)), 0.004)
    grid(echinus, 90, 12, MARBLE, wrap=True)
    block((cx, base + H + 0.42 + 0.19, cz), (r1 * 2.9, 0.38, r1 * 2.9), res=0.16, wear=0.008)


# ---------- the things of the set ----------
def revolve(cx, cy, cz, rad, h, mat, n=24):
    grid(lambda u, v: Vector((cx + rad * np.cos(u * 2 * np.pi), cy + h * v, cz - rad * np.sin(u * 2 * np.pi))), n, 2, mat, wrap=True)
    grid(lambda u, v: Vector((cx + rad * v * np.cos(u * 2 * np.pi), cy + h, cz - rad * v * np.sin(u * 2 * np.pi))), n, 2, mat, flip=True, wrap=True)

def rough_box(c, s, mat, res=0.03, wear=0.002):
    block(c, s, mat, res=res, wear=wear)

def clamp_top(xj, zc, ytop):
    """channel depth on a block's top face round a double-T clamp centred at (xj, zc)"""
    def depth(x, z):
        bar = abs(x - xj) < 0.21 and abs(z - zc) < 0.045
        ends = abs(abs(x - xj) - 0.18) < 0.045 and abs(z - zc) < 0.12
        return 0.075 if (bar or ends) else 0.0
    return depth

def clamp(xj, zc, ytop):
    rough_box((xj, ytop - 0.050, zc), (0.36, 0.035, 0.030), IRON, res=0.03)
    for s in (-1, 1):
        rough_box((xj + s * 0.18, ytop - 0.050, zc), (0.030, 0.035, 0.17), IRON, res=0.03)
    # poured lead, filling the channel to a hand's breadth under the face, with a skin that has sagged
    def lead(x0, x1, z0, z1):
        grid(lambda u, v: chip((x0 + (x1 - x0) * u, ytop - 0.030 - 0.006 * np.sin(np.pi * u) * np.sin(np.pi * v), z0 + (z1 - z0) * v), 0.003, 40.0), 16, 6, LEAD, flip=True)
    lead(xj - 0.21, xj + 0.21, zc - 0.045, zc + 0.045)
    for s in (-1, 1):
        lead(xj + s * 0.18 - 0.045, xj + s * 0.18 + 0.045, zc - 0.12, zc - 0.045)
        lead(xj + s * 0.18 - 0.045, xj + s * 0.18 + 0.045, zc + 0.045, zc + 0.12)

def channel_top(x0, x1, z0, z1, ytop, depths, res=0.022):
    nu, nv = int((x1 - x0) / res) + 1, int((z1 - z0) / res) + 1
    def f(u, v):
        x, z = x0 + (x1 - x0) * u, z0 + (z1 - z0) * v
        d = max([q(x, z) for q in depths] + [0.0])
        e = min(x - x0, x1 - x, z - z0, z1 - z)
        return Vector((x, ytop - d - 0.008 * max(0, 1 - e / 0.012), z)) + noise.noise_vector(Vector((x * 9, ytop * 9, z * 9))) * 0.002
    grid(f, nu, nv, MARBLE, flip=True)


def build():
    # three steps of the platform
    for k, (top, zf) in enumerate(((0.0, 1.9), (-0.42, 2.35), (-0.84, 2.8))):
        x = -6.4 - 0.3 * k
        while x < 6.4 + 0.3 * k:
            w = 1.55 if k < 2 else 1.9
            w = min(w, 6.4 + 0.3 * k - x)
            zb = -2.6 if k == 0 else zf - 0.75
            block((x + w / 2, top - 0.21, (zf + zb) / 2), (w - 0.005, 0.42, zf - zb), res=0.22, wear=0.008)
            x += w
    column(-3.3, -0.7)
    column(-5.7, -1.6)
    # the column taken apart: two drums standing, the third lifted off
    cx, cz, H = -0.55, -0.35, 8.6
    drum(cx, cz, 0.0, 0.62, H, 0.80, 0.62, 0.02, res=NF * 8, nv=6, caps=(False, True))
    drum(cx, cz, 0.624, 1.15, H, 0.80, 0.62, -0.015, res=NF * 8, nv=5, caps=(False, True), socket=True)
    drum(cx, cz, 1.95, 2.55, H, 0.80, 0.62, 0.3, res=NF * 8, nv=5, caps=(True, True), socket=True)
    # the square block in the lower socket, the round pin standing out of it
    rough_box((cx, 1.15 - 0.055, cz), (0.164, 0.110, 0.164), WOOD, res=0.02)
    rough_box((cx, 1.15 + 0.052, cz), (0.160, 0.104, 0.160), WOOD, res=0.02)
    revolve(cx, 1.25, cz, 0.038, 0.11, WOOD)
    # the wall: ashlar courses, the top one stopped short so the clamps of the course under it show
    zc, d, h, w = -1.15, 0.62, 0.50, 1.22
    for k in range(3):
        off = 0.61 if k % 2 else 0.0
        x = 1.0
        n = 0
        while x < 6.0 - 1e-6:
            ww = min(w if not (k % 2 and n == 0) else off, 6.0 - x)
            if k == 2 and x > 2.9:
                break
            open_top = k == 1
            block((x + ww / 2, k * h + h / 2, zc), (ww - 0.004, h - 0.003, d), res=0.14, wear=0.005, open_top=open_top)
            if open_top:
                joints = [j for j in (x, x + ww) if 1.2 < j < 5.8]
                channel_top(x + 0.004, x + ww - 0.004, zc - d / 2 + 0.004, zc + d / 2 - 0.004, (k + 1) * h - 0.003, [clamp_top(j, zc, 0) for j in joints])
            x += ww; n += 1
    x = 1.0 + 0.61 + w
    while x < 5.8:
        clamp(x, zc, 2 * h - 0.003); x += w
    # one joint sawn open in the foreground: two stones, the clamp and the lead cut along the middle of the bar
    zf, y0 = 0.95, 0.0
    for s in (-1, 1):
        xa, xb = (1.05, 1.648) if s < 0 else (1.652, 2.25)
        block(((xa + xb) / 2, y0 + 0.15, zf - 0.20), (xb - xa, 0.30, 0.40), res=0.04, wear=0.0015, open_top=True, cut_front=True)
        top = y0 + 0.30
        def cutdepth(x, z, s=s):
            bar = abs(x - 1.65) < 0.21 and z > zf - 0.05
            ends = abs(abs(x - 1.65) - 0.18) < 0.045 and z > zf - 0.125
            return 0.085 if (bar or ends) else 0.0
        channel_top(xa + 0.003, xb - 0.003, zf - 0.40 + 0.003, zf - 0.001, top, [cutdepth], res=0.011)
    top = y0 + 0.30
    rough_box((1.65, top - 0.052, zf - 0.016), (0.36, 0.036, 0.030), IRON, res=0.012, wear=0.001)
    for s in (-1, 1):
        rough_box((1.65 + s * 0.18, top - 0.052, zf - 0.062), (0.030, 0.036, 0.085), IRON, res=0.012, wear=0.001)
    grid(lambda u, v: chip((1.44 + 0.42 * u, top - 0.010 - 0.005 * np.sin(np.pi * u), zf - 0.047 + 0.047 * v), 0.002, 50.0), 60, 8, LEAD, flip=True)
    grid(lambda u, v: Vector((1.44 + 0.42 * u, top - 0.085 + 0.075 * v, zf + 0.0012)), 60, 8, lambda p: IRON if abs(p.y - (top - 0.052)) < 0.019 else LEAD)
    # a surveyor's staff, two metres in bands of 25 cm
    for k in range(8):
        revolve(3.05, k * 0.25, 0.35, 0.022, 0.249, RED if k % 2 == 0 else WHITE, n=10)
    # a fallen drum and loose stones
    a = 0.5
    def fallen(u, v):
        th = u * 2 * np.pi; r = flute_r(0.72, th); l = (v - 0.5) * 0.9
        return chip((4.6 + l * np.cos(a) + r * np.cos(th) * np.sin(a), -0.84 + 0.70 + r * np.sin(th), 3.7 - l * np.sin(a) + r * np.cos(th) * np.cos(a)), 0.012)
    grid(fallen, 120, 6, MARBLE, wrap=True, flip=True)
    for v in (0, 1):
        def end(u, w, v=v):
            th = u * 2 * np.pi; r = flute_r(0.72, th) * w; l = (v - 0.5) * 0.9
            return Vector((4.6 + l * np.cos(a) + r * np.cos(th) * np.sin(a), -0.14 + r * np.sin(th), 3.7 - l * np.sin(a) + r * np.cos(th) * np.cos(a)))
        grid(end, 120, 4, MARBLE, wrap=True, flip=v == 0)
    for _ in range(90):
        r, th = rng.uniform(3.4, 13), rng.uniform(-0.6, np.pi + 0.6)
        x, z = r * np.cos(th), 1.2 + r * np.sin(th) * 0.7
        if z < 3.3 and abs(x) < 7.2:
            continue
        s = rng.uniform(0.08, 0.5) * (1 if rng.uniform() < 0.85 else 2)
        block((x, -1.26 + s * 0.3, z), (s * 1.3, s * 0.7, s), res=max(0.08, s / 3), wear=s * 0.13)
    # the ground: a disc of trodden earth and stone chips, denser near the steps
    def ground(u, v):
        th = u * 2 * np.pi; r = 0.3 + 45 * v ** 2.2
        x, z = r * np.cos(th), r * np.sin(th) + 1
        y = -1.26 + 0.09 * noise.noise(Vector((x * 0.6, z * 0.6, 0))) + 0.025 * noise.noise(Vector((x * 3.1, z * 3.1, 1)))
        y += max(0, r - 14) * 0.02 * noise.noise(Vector((x * 0.11, z * 0.11, 3))) * 3
        return Vector((x, y, z))
    grid(ground, 140, 34, GROUND, wrap=True, flip=True)


def normals(P, F):
    """smooth where the faces meet gently, kept sharp at arrises and edges (points split there)"""
    e1 = P[F[:, 1]] - P[F[:, 0]]; e2 = P[F[:, 2]] - P[F[:, 0]]
    fn = np.cross(e1, e2)
    vn = np.zeros_like(P)
    for k in range(3):
        np.add.at(vn, F[:, k], fn)
    fu = fn / (np.linalg.norm(fn, axis=1, keepdims=True) + 1e-15)
    vu = vn / (np.linalg.norm(vn, axis=1, keepdims=True) + 1e-15)
    out_p, out_n, out_m, out_f = list(P), list(vu), list(M), F.copy()
    extra = {}
    for f in range(len(F)):
        for k in range(3):
            v = F[f, k]
            if fu[f] @ vu[v] < 0.72:
                key = (v, tuple(np.round(fu[f] * 3).astype(int)))
                if key not in extra:
                    extra[key] = len(out_p); out_p.append(P[v]); out_n.append(fu[f]); out_m.append(M[v])
                out_f[f, k] = extra[key]
    return np.array(out_p), np.array(out_n), np.array(out_m, np.uint8), out_f


def light(P, N, F):
    bvh = BVHTree.FromPolygons([Vector(p) for p in P], [tuple(map(int, f)) for f in F])
    sun = np.zeros(len(P)); sky = np.zeros(len(P))
    def tangent(n):
        a = Vector((1, 0, 0)) if abs(n.x) < 0.8 else Vector((0, 1, 0))
        t = n.cross(a).normalized(); return t, n.cross(t)
    sj = [(SUN + Vector(rng.normal(size=3)) * 0.008).normalized() for _ in range(7)]
    K = 40
    hemi = []
    for i in range(K):
        r = np.sqrt((i + 0.5) / K); ph = i * 2.39996
        hemi.append((r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - r * r)))
    for i in range(len(P)):
        n = Vector(N[i]); o = Vector(P[i]) + n * 0.004
        if n.dot(SUN) > -0.05:
            sun[i] = sum(bvh.ray_cast(o, d, 60)[0] is None for d in sj) / len(sj)
        t, b = tangent(n)
        c, s = np.cos(i * 2.1), np.sin(i * 2.1)
        acc = 0.0
        for hx, hy, hz in hemi:
            d = t * (hx * c - hy * s) + b * (hx * s + hy * c) + n * hz
            hit = bvh.ray_cast(o, d, 2.2)
            acc += 1.0 if hit[0] is None else (hit[3] / 2.2) ** 0.6
        sky[i] = acc / K
    return sun, sky


def main(out):
    build()
    P0 = np.array([[p.x, p.y, p.z] for p in P]); F0 = np.array(F, np.int64)
    Pn, Nn, Mn, Fn = normals(P0, F0)
    used = np.zeros(len(Pn), bool); used[Fn.ravel()] = True
    remap = np.cumsum(used) - 1
    Pn, Nn, Mn = Pn[used], Nn[used], Mn[used]; Fn = remap[Fn]
    print("vertices", len(Pn), "triangles", len(Fn), flush=True)
    sun, sky = light(Pn, Nn, Fn)
    scale = float(np.abs(Pn).max()) / 32700
    with gzip.open(out, "wb", 9) as f:
        f.write(np.array([len(Pn), Fn.size], np.int32).tobytes() + np.array([scale], np.float32).tobytes())
        f.write(np.round(Pn / scale).astype(np.int16).tobytes())
        f.write((np.round(Nn * 31) * 4).astype(np.int8).tobytes())
        for a in (np.round(sun * 63) * 4, np.round(sky * 63) * 4, Mn):
            f.write(np.asarray(a, np.uint8).tobytes())
        f.write(np.diff(Fn.ravel(), prepend=0).astype(np.int32).tobytes())   # as differences: they pack far better
    print("written", out)


main(sys.argv[1])
