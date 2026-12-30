"""SKY-229 package C: the things of the materials station, one of each: ten samples at about true hand size, the testing
machine, the torch, the dewar and the plinth. All drawn by eye. Writes assets/lab/ship/data/material.bin, each thing
standing at the origin on y = 0, occlusion baked.
Run: python tools/ship/model_samples.py   (bpy, numpy)"""
import math, os, random, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from model_lib import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
rnd = random.Random(31)

def coil():
    """a coil of thin steel strip on a wooden cradle, its loose end peeling away"""
    m = Mesh("steel", part="steel")
    W, r0, r1, cy = 0.46, 0.15, 0.34, 0.40
    turns = 30
    a = np.linspace(0, turns * 2 * math.pi, turns * 72)
    r = r0 + (r1 - r0) * a / a[-1]
    end = np.linspace(0, 1, 30)[1:]
    path = np.stack([r * np.sin(a), cy - r * np.cos(a)], 1)
    tail = np.stack([path[-1, 0] + end * 0.45, path[-1, 1] + 0.01 * np.sin(end * 3) - 0.0 * end], 1)
    path = np.concatenate([path, tail])
    d = unit(np.gradient(path, axis=0)); n2 = np.stack([-d[:, 1], d[:, 0]], 1)      # towards the axis
    for off, s in ((0.0, -1), (0.0042, 1)):
        p = path + n2 * off
        P = np.stack([np.c_[p, np.full(len(p), z)] for z in (-W / 2, W / 2)], 1)
        N = np.stack([np.c_[n2 * s, np.zeros(len(p))]] * 2, 1)
        grid(m, P, N, STEEL, MILL if s < 0 else PIPE)
    for z, s in ((-W / 2, -1), (W / 2, 1)):     # the cut edges, turn by turn
        P = np.stack([np.c_[path, np.full(len(path), z)], np.c_[path + n2 * 0.0042, np.full(len(path), z)]], 1)
        N = np.zeros_like(P); N[..., 2] = s
        grid(m, P, N, (0.75, 0.73, 0.70), PIPE)
    revolve(m, [(r0 - 0.012, -W / 2 - 0.01), (r0 - 0.012, W / 2 + 0.01)], DARK, ALLOY, 48, at=(0, cy, 0), axis=(0, 0, 1))
    for x in (-0.24, 0.24):
        rbox(m, (x, 0.09, 0), (0.12, 0.13, W + 0.14), (0.28, 0.17, 0.08), WOOD, 0.012, rot((0, 0, 1), -x * 1.7))
    for z in (-0.2, 0.2): rbox(m, (0, 0.025, z), (0.72, 0.05, 0.09), (0.28, 0.17, 0.08), WOOD, 0.008)
    for z in (-0.12, 0.12):                       # steel strapping
        revolve(m, [(r1 + 0.008, z - 0.016), (r1 + 0.008, z + 0.016)], (0.05, 0.06, 0.09), ALLOY, 72, at=(0, cy, 0), axis=(0, 0, 1))
    return m.done()

def isogrid():
    """a milled panel: thin skin with triangular ribs standing on it, leaning back on a stand"""
    m = Mesh("alli", part="alli")
    W, H = 0.78, 0.62; R = rot((1, 0, 0), -0.22); O = V(0, 0.36, 0)
    col = (0.80, 0.81, 0.83)
    P = lambda x, y, z: O + R @ V(x, y, z)
    rbox(m, P(0, 0, -0.012), (W, H, 0.008), col, MILL, 0.002, R)
    for x in (-W / 2 + 0.012, W / 2 - 0.012): rbox(m, P(x, 0, 0.006), (0.024, H, 0.03), col, MILL, 0.004, R)
    for y in (-H / 2 + 0.012, H / 2 - 0.012): rbox(m, P(0, y, 0.006), (W - 0.048, 0.024, 0.03), col, MILL, 0.004, R)
    s = 0.125
    for ang in (0, math.pi / 3, -math.pi / 3):
        n = V(-math.sin(ang), math.cos(ang), 0); d = V(math.cos(ang), math.sin(ang), 0)
        h = s * math.sqrt(3) / 2
        for k in range(-7, 8):
            p0 = n * (k * h + h * 0.5)
            ts = []
            for axis, lim in ((0, W / 2 - 0.02), (1, H / 2 - 0.02)):
                if abs(d[axis]) < 1e-6:
                    if abs(p0[axis]) > lim: ts = None; break
                else: ts.append(sorted([(-lim - p0[axis]) / d[axis], (lim - p0[axis]) / d[axis]]))
            if not ts: continue
            t0 = max(t[0] for t in ts); t1 = min(t[1] for t in ts)
            if t1 - t0 < 0.02: continue
            c = p0 + d * (t0 + t1) / 2
            rbox(m, P(c[0], c[1], 0.005), (t1 - t0, 0.009, 0.026), col, MILL, 0.0025, R @ rot((0, 0, 1), ang))
    for x in np.arange(-0.31, 0.32, 0.125):
        for y in np.arange(-0.22, 0.23, s * math.sqrt(3) / 2 * 2):
            revolve(m, [(0.0, 0.014), (0.012, 0.014), (0.016, 0.0)], col, MILL, 14, at=P(x, y, -0.008), axis=tuple(R @ V(0, 0, 1)))
    for x in (-0.28, 0.28):
        tube(m, [(x, 0.0, -0.22), P(x, 0.05, -0.02)], 0.014, DARK, ALLOY, 8)
        rbox(m, (x, 0.02, -0.04), (0.05, 0.04, 0.42), DARK, ALLOY, 0.008)
    return m.done()

def fused(m, objs, col, mat, voxel, smooth=4):
    """melt primitives into one forged body (Blender remesh) and add it to m"""
    import bpy
    P, T, base = [], [], 0
    for o in objs:
        o.done(); P += o.p.tolist(); T += (o.t + base).tolist(); base += len(o.p)
    me = bpy.data.meshes.new("f"); me.from_pydata(P, [], T); me.update()
    ob = bpy.data.objects.new("f", me); bpy.context.scene.collection.objects.link(ob)
    md = ob.modifiers.new("r", "REMESH"); md.mode = "VOXEL"; md.voxel_size = voxel
    md = ob.modifiers.new("s", "SMOOTH"); md.iterations = smooth; md.factor = 0.6
    md = ob.modifiers.new("d", "DECIMATE"); md.ratio = 0.3
    dg = bpy.context.evaluated_depsgraph_get()
    e = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); e.calc_loop_triangles()
    p = np.array([v.co for v in e.vertices]); n = np.array([v.normal for v in e.vertices]); t = np.array([x.vertices for x in e.loop_triangles])
    m.add(p, n, t, col, mat)
    bpy.data.objects.remove(ob)

def forging():
    """a titanium fitting straight from the press: two lugs on a ribbed foot, its flash trimmed, bores machined"""
    m = Mesh("titanium", part="titanium")
    col = (0.45, 0.40, 0.35)
    parts = []
    def piece(f):
        q = Mesh("q"); f(q); parts.append(q)
    piece(lambda q: rbox(q, (0, 0.05, 0), (0.56, 0.085, 0.34), col, ALLOY, 0.03))
    for x in (-0.14, 0.14):
        piece(lambda q, x=x: poly_prism(q, [(-0.16, 0.07), (0.16, 0.07), (0.09, 0.30), (0.055, 0.40), (0, 0.43), (-0.055, 0.40), (-0.09, 0.30)], 0.075, col, ALLOY, at=(x, 0, 0), R=rot((0, 1, 0), math.pi / 2), bevel=0.016))
    piece(lambda q: rbox(q, (0, 0.13, 0), (0.28, 0.11, 0.07), col, ALLOY, 0.02))
    for z in (-0.13, 0.13):
        piece(lambda q, z=z: tube(q, [(-0.25, 0.09, z), (0.25, 0.09, z)], 0.032, col, ALLOY, 12))
    fused(m, parts, col, ALLOY, 0.008)
    for x in (-0.14, 0.14):
        for s in (-1, 1):
            c = V(x + s * 0.042, 0.335, 0)
            revolve(m, [(0.078, -0.004), (0.078, 0.006), (0.047, 0.008), (0.044, -0.02)], (0.70, 0.66, 0.60), PIPE, 36, at=c, axis=(s, 0, 0))
            revolve(m, [(0.044, -0.02), (0.0, -0.02)], (0.05, 0.045, 0.04), ALLOY, 36, at=c, axis=(s, 0, 0))
    for x in (-0.22, 0.22):
        for z in (-0.11, 0.11):
            revolve(m, [(0.034, 0.0), (0.034, 0.006), (0.02, 0.008), (0.019, -0.02)], (0.70, 0.66, 0.60), PIPE, 24, at=(x, 0.095, z))
            revolve(m, [(0.019, -0.006), (0.0, -0.006)], (0.03, 0.03, 0.03), ALLOY, 24, at=(x, 0.095, z))
    return m.done()

def laminate():
    """a curved carbon panel; one corner stepped back ply by ply"""
    m = Mesh("carbon", part="carbon")
    Rc, half, H = 0.75, 0.52, 0.66
    def shell(r, a0, a1, y0, y1, col, mat, side):
        a = np.linspace(a0, a1, 40); ys = np.linspace(y0, y1, 8)
        P = np.stack([np.stack([np.sin(a) * r, np.full_like(a, y), np.cos(a) * r - Rc], 1) for y in ys])
        N = np.stack([np.stack([np.sin(a) * side, np.zeros_like(a), np.cos(a) * side], 1) for y in ys])
        uv = np.stack([np.stack([a * r, np.full_like(a, y)], 1) for y in ys])
        grid(m, P, N, col, mat, uv)
    shell(Rc - 0.009, -half, half, 0.02, H, (0.02, 0.02, 0.022), WEAVE, -1)
    for k in range(7):
        r = Rc + 0.0016 * k; cut = 0.035 * k
        col = (0.03, 0.03, 0.035) if k % 2 == 0 else (0.055, 0.05, 0.045)
        shell(r, -half, half - cut * 2.2, 0.02, H - cut * 1.4, col, WEAVE, 1)
    for y in (0.02, H):
        a = np.linspace(-half, half, 40)
        tube(m, [(math.sin(t) * Rc, y, math.cos(t) * Rc - Rc) for t in a], 0.009, (0.04, 0.035, 0.03), PAINT, 8, smooth=False)
    rbox(m, (0, 0.012, -0.03), (0.86, 0.024, 0.2), DARK, ALLOY, 0.008)
    return m.done()

def chamber():
    """a printed copper chamber, a quarter cut away to show the cooling channels in its wall"""
    m = Mesh("copper", part="copper")
    prof = [(0.155, 0.0), (0.135, 0.06), (0.105, 0.13), (0.072, 0.21), (0.062, 0.25), (0.072, 0.29), (0.115, 0.34), (0.135, 0.38), (0.135, 0.52)]
    ys = np.linspace(0, 0.52, 53); ri = np.interp(ys, [p[1] for p in prof], [p[0] for p in prof]) 
    liner, rib, jacket = 0.012, 0.022, 0.009
    cu, cu2 = (0.92, 0.55, 0.36), (0.80, 0.45, 0.28)
    y0 = 0.07
    A0, A1 = math.radians(50), math.radians(310)
    def rev(r, a0, a1, col, mat, inward=False, seg=90):
        revolve(m, list(zip(r, ys + y0)), col, mat, seg, a0, a1, inward=inward, sharp=False)
    rev(ri, 0, 2 * math.pi, cu2, COPPER, True)
    rev(ri + liner, 0, 2 * math.pi, cu, COPPER)
    rev(ri + liner + rib + jacket, A0, A1, cu, COPPER)
    rev(ri + liner + rib, A0, A1, cu2, COPPER, True)
    N = 56
    for k in range(N):                        # the ribs between the channels, bare where the jacket is cut away
        a = (k + 0.5) * 2 * math.pi / N
        if A0 + 0.05 < a < A1 - 0.05: continue
        for s in (-1, 1):
            d = a + s * 0.016
            P = np.stack([np.stack([np.sin(d) * (ri + liner), ys + y0, np.cos(d) * (ri + liner)], 1), np.stack([np.sin(d) * (ri + liner + rib), ys + y0, np.cos(d) * (ri + liner + rib)], 1)], 1)
            Nn = np.zeros_like(P); Nn[..., 0] = math.cos(d) * s; Nn[..., 2] = -math.sin(d) * s
            grid(m, P, Nn, cu, COPPER)
        a0, a1 = a - 0.016, a + 0.016
        revolve(m, list(zip(ri + liner + rib, ys + y0)), (0.98, 0.66, 0.46), PIPE, 3, a0, a1, sharp=False)
    for a in (A0, A1):                        # the cut faces of the jacket
        P = np.stack([np.stack([np.sin(a) * (ri + liner + rib), ys + y0, np.cos(a) * (ri + liner + rib)], 1), np.stack([np.sin(a) * (ri + liner + rib + jacket), ys + y0, np.cos(a) * (ri + liner + rib + jacket)], 1)], 1)
        s = -1 if a == A0 else 1
        Nn = np.zeros_like(P); Nn[..., 0] = math.cos(a) * s; Nn[..., 2] = -math.sin(a) * s
        grid(m, P, Nn, (1.0, 0.72, 0.52), PIPE)
    for yy, rr in ((0.035, ri[0] + liner + rib), (0.56, ri[-1] + liner + rib)):
        revolve(m, [(rr * 0.82, yy - 0.012), (rr + 0.035, yy - 0.012), (rr + 0.035, yy + 0.02), (rr * 0.93, yy + 0.02)], cu, COPPER, 72)
        for k in range(16):
            a = k * math.pi / 8
            revolve(m, [(0.008, yy + 0.02), (0.008, yy + 0.028), (0.0, yy + 0.028)], DARK, ALLOY, 8, at=(math.sin(a) * (rr + 0.02), 0, math.cos(a) * (rr + 0.02)))
    rbox(m, (0, 0.012, 0), (0.42, 0.024, 0.42), DARK, ALLOY, 0.008)
    return m.done()

def impeller():
    """a nickel-alloy turbopump impeller, machined"""
    m = Mesh("inconel", part="inconel")
    col = (0.55, 0.50, 0.43); c = (0, 0.3, 0); ax = (0, 0.55, 0.83)
    A = unit(V(*ax)); X = V(1, 0, 0); Z = np.cross(X, A)
    B = np.stack([X, A, Z], 1); O = V(*c)
    def prof_r(t): return 0.055 + 0.20 * t ** 2.2
    def prof_y(t): return 0.14 * (1 - t) - 0.02
    revolve(m, [(0.0, 0.19), (0.028, 0.175), (0.045, 0.13)] + [(prof_r(t), prof_y(t)) for t in np.linspace(0, 1, 16)] + [(0.27, -0.035), (0.262, -0.055), (0.0, -0.055)], col, PIPE, 72, at=c, axis=ax, sharp=False)
    for k in range(14):
        a0 = k * 2 * math.pi / 14
        long_ = k % 2 == 0
        ts = np.linspace(0.0 if long_ else 0.42, 1.0, 20)
        rows = [[], []]; nrm = []
        for t in ts:
            a = a0 + 1.15 * (1 - t) ** 1.4
            r = prof_r(t); y = prof_y(t); h = 0.085 * (1 - t) + 0.032
            base = V(math.sin(a) * r, y, math.cos(a) * r)
            rows[0].append(base); rows[1].append(base + V(math.sin(a) * r * 0.05, h, math.cos(a) * r * 0.05))
        base = np.array(rows[0]); top = np.array(rows[1])
        tang = unit(np.gradient(base, axis=0)); up = unit(top - base); side = unit(np.cross(tang, up))
        for s in (-1, 1):
            P = np.stack([base + side * s * 0.006, top + side * s * 0.003], 1)
            grid(m, P @ B.T + O, np.stack([side * s] * 2, 1) @ B.T, col, PIPE)
        P = np.stack([top + side * 0.003, top - side * 0.003], 1)
        grid(m, P @ B.T + O, np.stack([up] * 2, 1) @ B.T, (0.7, 0.66, 0.6), PIPE)
    rbox(m, (0, 0.04, -0.05), (0.34, 0.08, 0.26), DARK, ALLOY, 0.015)
    tube(m, [(0, 0.06, -0.05), O - A * 0.05], 0.035, DARK, ALLOY, 14)
    return m.done()

def hexprism(m, c, across, th, col, mat, R=None, bevel=0.008):
    r = across / math.sqrt(3)
    poly = [(r * math.cos(k * math.pi / 3), r * math.sin(k * math.pi / 3)) for k in range(6)]
    poly_prism(m, poly, th, col, mat, at=c, R=R, bevel=bevel)

def tile():
    """one hexagonal shield tile on its felt and pins, a few more stacked behind"""
    m = Mesh("ceramic", part="ceramic")
    R = rot((1, 0, 0), -0.18)
    c = V(0, 0.34, 0.02)
    hexprism(m, c, 0.46, 0.06, (0.012, 0.012, 0.014), TPS, R, 0.012)
    hexprism(m, c + R @ V(0, 0, -0.036), 0.455, 0.012, (0.55, 0.54, 0.50), STONE, R, 0.002)
    hexprism(m, c + R @ V(0, 0, -0.062), 0.445, 0.038, (0.42, 0.41, 0.40), CLOTH, R, 0.008)
    hexprism(m, c + R @ V(0, 0, -0.09), 0.5, 0.012, STEEL, MILL, R, 0.002)
    for k in range(3):
        a = k * 2.094 + 0.5
        q = c + R @ V(math.sin(a) * 0.13, math.cos(a) * 0.13, -0.11)
        tube(m, [q, q + R @ V(0, 0, -0.035)], 0.014, DULL, PIPE, 10)
        tube(m, [q + R @ V(0, 0, -0.035), q + R @ V(0, 0, -0.045)], 0.024, DULL, PIPE, 10)
    for k in range(5):
        hexprism(m, V(0.02 * rnd.uniform(-1, 1), 0.03 + k * 0.064, -0.42), 0.4, 0.058, (0.012, 0.012, 0.014), TPS, rot((1, 0, 0), -math.pi / 2), 0.011)
    rbox(m, (0, 0.012, -0.03), (0.5, 0.024, 0.2), DARK, ALLOY, 0.008)
    return m.done()

def cmc_part():
    """a nozzle extension of carbon-ceramic: thin, woven, dark, with its bolt flange"""
    m = Mesh("cmc", part="cmc")
    def prof(off): return [(0.31 - 0.20 * (t ** 1.7) + off, 0.03 + 0.52 * t) for t in np.linspace(0, 1, 26)]
    def uvf(a, r, h): return (a * r, np.full_like(a, h))
    revolve(m, prof(0.0), (0.05, 0.05, 0.052), WEAVE, 96, sharp=False, uvf=uvf)
    revolve(m, prof(-0.009), (0.075, 0.06, 0.05), WEAVE, 96, inward=True, sharp=False, uvf=uvf)
    revolve(m, [(0.31, 0.03), (0.301, 0.022)], (0.1, 0.1, 0.1), PAINT, 96)
    revolve(m, [(0.102, 0.55), (0.15, 0.55), (0.15, 0.575), (0.10, 0.575), (0.10, 0.55)], (0.06, 0.06, 0.062), WEAVE, 96)
    for k in range(18):
        a = k * math.pi / 9
        revolve(m, [(0.009, 0.575), (0.009, 0.586), (0.0, 0.586)], (0.6, 0.58, 0.55), PIPE, 8, at=(math.sin(a) * 0.126, 0, math.cos(a) * 0.126))
    return m.done()

def maxphase():
    """a hot-pressed block of the MAX phase, ground on top, and two pellets"""
    m = Mesh("max", part="max")
    col = (0.30, 0.29, 0.31)
    rbox(m, (-0.08, 0.13, 0), (0.34, 0.22, 0.24), col, MILL, 0.012)
    for x, z, h in ((0.2, 0.05, 0.07), (0.17, -0.14, 0.05)):
        revolve(m, [(0.0, 0.0), (0.082, 0.0), (0.09, 0.008), (0.09, h - 0.008), (0.082, h), (0.0, h)], col, ALLOY, 48, at=(x, 0.024, z))
    rbox(m, (0.02, 0.012, 0), (0.64, 0.024, 0.46), (0.5, 0.49, 0.46), STONE, 0.008)
    return m.done()

def nacre():
    """the made-up shell of the starship page: a curved plate with growth ridges, pearly"""
    m = Mesh("akasha", part="akasha")
    nu, nv = 70, 48
    u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv))
    def surf(off):
        ang = u * (0.35 + 0.95 * v)
        rr = 0.06 + 0.54 * v
        bulge = 0.17 * np.sin(np.pi * np.clip(v * 0.9 + 0.05, 0, 1)) * (1 - 0.55 * u * u)
        ridge = 0.009 * np.sin(v * 40 + 1.5 * np.sin(u * 3)) * v + 0.006 * np.cos(u * 16) * v
        return np.stack([np.sin(ang) * rr * 0.95, 0.05 + np.cos(ang) * rr * 0.98, bulge + ridge - 0.1 + off], 2)
    for off, s in ((0.012, 1), (-0.012, -1)):
        P = surf(off)
        N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
        if N[..., 2].mean() * s < 0: N = -N
        grid(m, P, N, (0.66, 0.70, 0.72) if s > 0 else (0.35, 0.36, 0.40), NACRE)
    P0, P1 = surf(0.012), surf(-0.012)
    for idx in ((slice(None), 0), (slice(None), -1), (-1, slice(None)), (0, slice(None))):
        line = (P0[idx] + P1[idx]) / 2
        tube(m, line.tolist(), 0.0125, (0.85, 0.62, 0.30), NACRE, 8, smooth=False)
    rbox(m, (0, 0.035, -0.07), (0.3, 0.07, 0.18), DARK, ALLOY, 0.015)
    return m.done()

# ---------------------------------------------------------------- the laboratory gear
def machine():
    """the frame of a testing machine: base, two columns, fixed head. The moving crosshead is its own thing."""
    m = Mesh("machine", part="machine")
    blue = (0.035, 0.075, 0.16)
    rbox(m, (0, 0.34, 0), (1.15, 0.68, 0.66), blue, GLOSS, 0.035)
    rbox(m, (0, 0.71, 0), (1.05, 0.06, 0.56), DARK, ALLOY, 0.012)
    for x in (-0.40, 0.40):
        tube(m, [(x, 0.72, 0), (x, 2.12, 0)], 0.052, (0.75, 0.73, 0.70), PIPE, 24, smooth=False)
        revolve(m, [(0.085, 0.74), (0.085, 0.80), (0.062, 0.82)], DARK, ALLOY, 24, at=(x, 0, 0))
    rbox(m, (0, 2.19, 0), (1.05, 0.2, 0.34), blue, GLOSS, 0.03)
    revolve(m, [(0.085, 0.74), (0.085, 0.86), (0.05, 0.88), (0.05, 0.98)], DULL, ALLOY, 32)
    rbox(m, (0, 1.06, 0), (0.17, 0.17, 0.14), DARK, ALLOY, 0.025)
    for x in (-0.11, 0.11):
        tube(m, [(x, 1.06, 0), (x * 1.9, 1.06, 0)], 0.022, DULL, PIPE, 10)
        tube(m, [(x * 1.9, 1.0, 0), (x * 1.9, 1.12, 0)], 0.012, BLACK, RUBBER, 8)
    for x, c in ((-0.36, (0.02, 0.35, 0.05)), (-0.28, (0.45, 0.02, 0.01))):
        revolve(m, [(0.028, 0.0), (0.028, 0.02), (0.016, 0.032), (0.0, 0.034)], c, GLOSS, 16, at=(x, 0.52, 0.33), axis=(0, 0, 1))
    rbox(m, (0.2, 0.46, 0.335), (0.46, 0.2, 0.012), BLACK, GLASS, 0.004)
    for x in (-0.52, 0.52):
        for z in (-0.28, 0.28): revolve(m, [(0.05, 0.0), (0.05, 0.03), (0.02, 0.04)], BLACK, RUBBER, 16, at=(x, -0.001, z))
    return m.done()

def crosshead():
    """moves; its origin is the grip face"""
    m = Mesh("crosshead", part="crosshead")
    rbox(m, (0, 0.27, 0), (1.0, 0.16, 0.26), (0.55, 0.32, 0.02), YELLOW, 0.025)
    for x in (-0.40, 0.40): revolve(m, [(0.078, 0.17), (0.078, 0.37), (0.056, 0.38)], DARK, ALLOY, 24, at=(x, 0, 0))
    rbox(m, (0, 0.08, 0), (0.17, 0.17, 0.14), DARK, ALLOY, 0.025)
    for x in (-0.11, 0.11):
        tube(m, [(x, 0.08, 0), (x * 1.9, 0.08, 0)], 0.022, DULL, PIPE, 10)
        tube(m, [(x * 1.9, 0.02, 0), (x * 1.9, 0.14, 0)], 0.012, BLACK, RUBBER, 8)
    revolve(m, [(0.05, 0.16), (0.05, 0.2)], DULL, ALLOY, 24)
    return m.done()

def torch():
    """a hand torch; its nozzle mouth is at the origin, the flame goes to +x"""
    m = Mesh("torch", part="torch")
    brass = (0.75, 0.55, 0.22)
    revolve(m, [(0.038, -0.11), (0.042, 0.0), (0.033, 0.0), (0.033, -0.04)], DULL, PIPE, 28, axis=(1, 0, 0))
    tube(m, [(-0.11, 0, 0), (-0.26, 0, 0), (-0.33, -0.04, 0), (-0.37, -0.10, 0)], 0.018, brass, PIPE, 14)
    tube(m, [(-0.37, -0.10, 0), (-0.42, -0.24, 0)], 0.035, BLACK, RUBBER, 16, smooth=False)
    revolve(m, [(0.03, -0.02), (0.03, 0.02), (0.0, 0.026)], (0.35, 0.02, 0.01), GLOSS, 20, at=(-0.30, 0.025, 0.02), axis=(0, 0.6, 0.8))
    tube(m, [(-0.42, -0.24, 0), (-0.5, -0.45, 0.02), (-0.55, -0.75, 0.1), (-0.4, -0.93, 0.18)], 0.014, BLACK, RUBBER, 10)
    return m.done()

def dewar():
    """an open stainless vessel for liquid nitrogen"""
    m = Mesh("dewar", part="dewar")
    revolve(m, [(0.0, 0.0), (0.25, 0.0), (0.27, 0.02), (0.27, 0.42), (0.285, 0.435), (0.27, 0.45), (0.23, 0.45), (0.225, 0.43), (0.225, 0.07), (0.0, 0.07)], STEEL, MILL, 72)
    for y in (0.07, 0.37): revolve(m, [(0.271, y), (0.278, y + 0.008), (0.271, y + 0.016)], DULL, PIPE, 72)
    for s in (-1, 1):
        tube(m, [(s * 0.27, 0.34, -0.07), (s * 0.34, 0.36, -0.05), (s * 0.34, 0.36, 0.05), (s * 0.27, 0.34, 0.07)], 0.012, DULL, PIPE, 10)
    return m.done()

def plinth():
    m = Mesh("plinth", part="plinth")
    revolve(m, [(0.0, 0.0), (0.46, 0.0), (0.47, 0.03), (0.40, 0.08), (0.36, 0.8), (0.40, 0.84), (0.44, 0.86), (0.44, 0.9), (0.42, 0.92), (0.0, 0.92)], (0.05, 0.05, 0.055), PAINT, 72)
    revolve(m, [(0.442, 0.875), (0.448, 0.882), (0.442, 0.89)], (0.75, 0.55, 0.22), PIPE, 72)
    return m.done()

if __name__ == "__main__":
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ms = [f() for f in (coil, isogrid, forging, laminate, chamber, impeller, tile, cmc_part, maxphase, nacre, machine, crosshead, torch, dewar, plinth)]
    for m in ms:
        occlude(m, bvh_of([m], extra_floor=-0.001), 28, 0.35, 0.3)
    print({m.name: len(m.t) for m in ms})
    pack(ms, os.path.join(ROOT, "assets/lab/ship/data/material.bin"))
