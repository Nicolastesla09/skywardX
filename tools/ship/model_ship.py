"""SKY-229 package C: the ship of the spacecraft workshop, built from the numbers of assets/lab/ship/core.js (ShipCore.GEO)
and shaped by eye where core.js says nothing (engines, flaps, plumbing, stringer counts). Writes
assets/lab/ship/data/model.bin (the ship, occlusion baked per vertex by ray casting; SHIP_LOD=0.3 writes model_lo.bin for weak phones).
Run: python tools/ship/model_ship.py    (bpy, numpy, node)"""
import json, math, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from model_lib import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
G = json.loads(subprocess.check_output(["node", "-e", "console.log(JSON.stringify(require(process.argv[1]).GEO))", os.path.join(ROOT, "assets/lab/ship/core.js")]))
R, RING, L = G["R"], G["RING"], G["L"]
LOX, CH4, BAY = G["lox"], G["ch4"], G["bay"]
DH = G["domeH"]

def radius(y):
    if y <= G["noseY"]: return R
    s = min(1.0, (y - G["noseY"]) / (L - G["noseY"]))
    return R * max(0.0, 1 - s ** G["noseP"]) ** G["noseQ"]

SECTIONS = [("skirt", 0.0, LOX[0]), ("loxwall", *LOX), ("ch4wall", *CH4), ("bay", *BAY), ("nose", BAY[1], L)]
DOOR = dict(a=math.pi, half=0.50, y0=BAY[0] + 2.1, y1=BAY[0] + 7.9)      # leeward side

def profile(y0, y1, n, off=0.0):
    if y0 >= G["noseY"] - 1e-6:           # closer spacing towards the tip
        u = 1 - (1 - np.linspace(0, 1, n)) ** 1.7
        ys = y0 + (y1 - y0) * u
    else:
        ys = np.linspace(y0, y1, n)
    return [(max(radius(y) + off, 0.02), y) for y in ys]

def ring(m, y, r, w, h, col, mat, seg=144, a0=0.0, a1=2 * math.pi):
    """a low bead or a flat band round the ship"""
    revolve(m, [(r, y - w / 2), (r + h * 0.8, y - w / 4), (r + h, y), (r + h * 0.8, y + w / 4), (r, y + w / 2)], col, mat, seg, a0, a1, sharp=False)

def meridian(m, a, y0, y1, w, h, col, mat, off=0.0, n=24, inward=False):
    """a narrow strip along the wall (vertical weld, stringer)"""
    ys = np.linspace(y0, y1, n)
    r = np.array([radius(y) + off for y in ys])
    rows_p, rows_n = [], []
    s = -1 if inward else 1
    for du, dr, nu in ((-w / 2, 0, -0.7), (-w / 4, h, -0.2), (w / 4, h, 0.2), (w / 2, 0, 0.7)):
        ang = a + du / np.maximum(r, 0.3)
        rr = r + s * dr
        rows_p.append(np.stack([np.sin(ang) * rr, ys, np.cos(ang) * rr], 1))
        t = np.stack([np.cos(ang), np.zeros_like(ang), -np.sin(ang)], 1)
        o = np.stack([np.sin(ang), np.zeros_like(ang), np.cos(ang)], 1) * s
        rows_n.append(unit(o + t * nu * 1.4))
    grid(m, np.stack(rows_p, 1), np.stack(rows_n, 1), col, mat)

def walls():
    out = []
    for i, (name, y0, y1) in enumerate(SECTIONS):
        m = Mesh("wall_" + name, part=name, sec=name, cut=True, inner=False)
        if name == "bay":
            a, h = DOOR["a"], DOOR["half"]
            for ya, yb, a0, a1, seg in ((y0, DOOR["y0"], 0, 2 * math.pi, 144), (DOOR["y1"], y1, 0, 2 * math.pi, 144), (DOOR["y0"], DOOR["y1"], a + h, a - h + 2 * math.pi, 120)):
                revolve(m, profile(ya, yb, max(2, int((yb - ya) * 2) + 1)), STEEL, SKIN, seg, a0, a1)
        else:
            top = y1 - 0.05 if name == "nose" else y1
            revolve(m, profile(y0, top, 48 if name == "nose" else int((y1 - y0) * 2) + 1), STEEL, SKIN, 144, sharp=False)
        # ring welds, and the vertical seam of every ring set off from its neighbours
        y = y0
        k = int(round(y0 / RING))
        while y < y1 - 0.3:
            if y > 0.1: ring(m, y, radius(y), 0.07, 0.012, DULL, WELD, 144)
            top = min(y + RING, y1)
            if name != "nose": meridian(m, 2.2 + k * 2.399, y, top, 0.05, 0.008, DULL, WELD, n=4)
            elif radius(top) > 1.2:
                for q in range(4): meridian(m, 0.4 + q * math.pi / 2, y, top, 0.04, 0.008, DULL, WELD, n=8)
            y += RING; k += 1
        if name == "skirt":
            ring(m, 0.09, R, 0.18, 0.05, DULL, WELD)
            for q in range(18):            # hold-down pads at the aft edge
                a = q * math.pi / 9 + 0.17
                rbox(m, (math.sin(a) * (R - 0.02), 0.2, math.cos(a) * (R - 0.02)), (0.3, 0.4, 0.14), DARK, ALLOY, 0.03, rot((0, 1, 0), a))
        if name == "nose":
            revolve(m, [(radius(L - 0.05), L - 0.05), (0.02, L)], BLACK, TPS, 40)
        out.append(m.done())
    # the payload door, its frame and hinges
    d = Mesh("door", part="door", sec="bay", cut=True)
    a, h = DOOR["a"], DOOR["half"]
    revolve(d, profile(DOOR["y0"] + 0.04, DOOR["y1"] - 0.04, 12, 0.012), STEEL, SKIN, 48, a - h + 0.008, a + h - 0.008)
    for y in (DOOR["y0"], DOOR["y1"]): revolve(d, [(R, y - 0.08), (R + 0.045, y - 0.06), (R + 0.045, y + 0.06), (R, y + 0.08)], DULL, WELD, 48, a - h - 0.015, a + h + 0.015)
    for s in (-1, 1): meridian(d, a + s * h, DOOR["y0"], DOOR["y1"], 0.16, 0.045, DULL, WELD)
    for y in np.linspace(DOOR["y0"] + 0.8, DOOR["y1"] - 0.8, 4):
        an = a + h + 0.04
        rbox(d, (math.sin(an) * (R + 0.05), y, math.cos(an) * (R + 0.05)), (0.22, 0.42, 0.14), DARK, ALLOY, 0.04, rot((0, 1, 0), an))
    out.append(d.done())
    # raceway: the covered run of cables and lines down the outside
    rw = Mesh("raceway", part="raceway", sec="loxwall", cut=True)
    an = 1.95 + math.pi / 2
    meridian(rw, an, LOX[0] - 2.0, BAY[1] - 1.0, 0.42, 0.17, STEEL, PIPE, n=80)
    for y in np.arange(LOX[0] - 1.6, BAY[1] - 1.2, RING):
        rbox(rw, (math.sin(an) * (R + 0.09), y, math.cos(an) * (R + 0.09)), (0.52, 0.09, 0.19), DULL, ALLOY, 0.02, rot((0, 1, 0), an))
    out.append(rw.done())
    return out

def tiles():
    """the skin under the tiles of the belly: model.js draws the hexagons (gap, chamfer, tilt) on this surface.
    uv = metres round (from the belly line) and along the profile"""
    m = Mesh("tps", part="tps", sec="tps", cut=True)
    ys = np.concatenate([np.linspace(0.28, G["noseY"], 150)[:-1], 36.6 + (L - 0.35 - 36.6) * (1 - (1 - np.linspace(0, 1, 56)) ** 1.6)])
    r = np.array([radius(y) + 0.045 for y in ys])
    v = np.concatenate([[0], np.cumsum(np.hypot(np.diff(r), np.diff(ys)))])
    a = np.linspace(-1.74, 1.74, 121)
    P = np.stack([np.stack([np.sin(a) * rr, np.full_like(a, y), np.cos(a) * rr], 1) for rr, y in zip(r, ys)])
    dr = np.gradient(r) / np.gradient(ys)
    N = np.stack([unit(np.stack([np.sin(a), np.full_like(a, -d), np.cos(a)], 1)) for d in dr])
    uv = np.stack([np.stack([a * rr, np.full_like(a, vv)], 1) for rr, vv in zip(r, v)])
    grid(m, P, N, BLACK, TPS, uv)
    return [m.done()]

def flaps():
    out = []
    for tag, f in (("aft", G["aftFlap"]), ("fore", G["foreFlap"])):
        y0, y1, reach = f["y0"], f["y1"], f["reach"]
        for s in (-1, 1):
            m = Mesh(f"flap_{tag}{'L' if s < 0 else 'R'}", part="flap_" + tag, sec="skirt" if tag == "aft" else "nose", cut=False, side=s)
            H = y1 - y0
            root0, root1 = radius(y0 + 0.3) + 0.22, radius(y1 - 0.3) + 0.22
            if tag == "aft":
                pts = [(root0, y0), (R + reach * 0.86, y0 + 0.05), (R + reach, y0 + 0.9), (R + reach * 0.93, y0 + H * 0.52), (R + reach * 0.36, y1 - 0.5), (root1, y1)]
            else:
                pts = [(root0, y0), (radius(y0) + reach * 0.9, y0 + 0.35), (radius(y0) + reach, y0 + 1.1), (radius(y0) + reach * 0.72, y0 + H * 0.56), (radius(y1) + reach * 0.3, y1 - 0.25), (root1, y1)]
            poly = [(s * x, y) for x, y in pts]
            if s < 0: poly = poly[::-1]
            poly_prism(m, poly, 0.30, STEEL, SKIN, bevel=0.09)
            # tiles on the belly face, a little inside the edge
            cx = np.mean([p[0] for p in poly]); cy = np.mean([p[1] for p in poly])
            inner = [(cx + (x - cx) * 0.965, cy + (y - cy) * 0.975) for x, y in poly]
            tr = earclip(np.array(inner)); P = np.array([(x, y, 0.185) for x, y in inner])
            m.add(P, np.tile((0, 0, 1), (len(P), 1)), tr, BLACK, TPS, np.stack([P[:, 0] + 40 * s, P[:, 1]], 1))
            # hinge line: barrel, knuckles and the fairing that hides the drive
            ys = np.linspace(y0 + 0.15, y1 - 0.15, 24)
            line = [(s * (radius(y) + 0.16), y, 0.0) for y in ys]
            tube(m, line, 0.17, DULL, ALLOY, 12, smooth=False)
            for y in np.linspace(y0 + 0.5, y1 - 0.5, 5 if tag == "aft" else 4):
                x = s * (radius(y) + 0.16)
                tube(m, [(x, y - 0.22, 0), (x, y + 0.22, 0)], 0.235, DARK, ALLOY, 14)
                rbox(m, (s * (radius(y) + 0.02), y, 0), (0.3, 0.6, 0.5), DULL, WELD, 0.07)
            for zz in (-0.23,):
                tube(m, [(s * (radius(y0 + H * t) - 0.02), y0 + H * t, zz) for t in (0.02, 0.2, 0.5, 0.8, 0.97)], [0.02, 0.2, 0.24, 0.2, 0.02] if False else 0.16, STEEL, SKIN, 10, n=5, smooth=False)
            # stiffening ribs seen on the leeward face
            for t in (0.22, 0.45, 0.68):
                y = y0 + H * t
                x1 = s * (radius(y) + reach * (0.82 - 0.5 * max(0, t - 0.45)))
                rbox(m, ((s * (radius(y) + 0.3) + x1) / 2, y, -0.155), (abs(x1) - radius(y) - 0.3, 0.09, 0.03), DULL, WELD, 0.012)
            out.append(m.done())
    return out

# ---------------------------------------------------------------- inside
def dome(name, part, yr, depth, sec):
    """elliptic dome of welded gores; depth < 0 bulges down"""
    m = Mesh(name, part=part, sec=sec, cut=True, inner=True)
    th = np.linspace(0, math.pi / 2, 26)
    pr = [((R - 0.012) * math.cos(t), yr + depth * math.sin(t)) for t in th]
    pr[-1] = (0.02, yr + depth)
    revolve(m, pr, STEEL, INNER, 128, sharp=False, inward=depth > 0)
    revolve(m, [(r * 0.996, y + (0.025 if depth < 0 else -0.025)) for r, y in pr], DULL, INNER, 96, sharp=False, inward=depth < 0)
    for k in range(12):                       # gore seams
        a = k * math.pi / 6 + 0.13
        for off in (0.02, -0.04):
            pts = [(math.sin(a) * r, y + off * (1 if depth > 0 else -1), math.cos(a) * r) for r, y in pr[:-6]]
            tube(m, pts, 0.022, DULL, WELD, 6, smooth=False, caps=False)
    for i in (0, 19):
        r, y = pr[i]
        revolve(m, [(r - 0.11, y - 0.09), (r + 0.012, y - 0.09), (r + 0.012, y + 0.09), (r - 0.11, y + 0.09), (r - 0.11, y - 0.09)], DULL, WELD, 96)
    r, y = pr[21]
    revolve(m, [(0.0, y + 0.1 * np.sign(depth)), (r, y + 0.1 * np.sign(depth)), (r * 1.05, y - 0.06 * np.sign(depth))], DULL, ALLOY, 48)
    return m.done()

def framing():
    out = []
    for name, y0, y1 in SECTIONS[:4] + [("nose", BAY[1], 45.0)]:
        m = Mesh("frame_" + name, part="frames", sec=name, cut=True, inner=True)
        y = y0 + RING / 2
        while y < y1 - 0.3:
            r = radius(y) - 0.015
            revolve(m, [(r, y - 0.012), (r - 0.17, y - 0.012), (r - 0.17, y - 0.07), (r - 0.20, y - 0.07), (r - 0.20, y + 0.07), (r - 0.17, y + 0.07), (r - 0.17, y + 0.012), (r, y + 0.012)], DULL, INNER, 128)
            y += RING
        out.append(m.done())
        s = Mesh("string_" + name, part="stringers", sec=name, cut=True, inner=True)
        nst = 60 if name != "nose" else 36
        for k in range(nst):
            a = k * 2 * math.pi / nst + 0.031
            top = min(y1, 42.0)
            meridian(s, a, y0 + 0.12, top - 0.12, 0.13, 0.085, STEEL, INNER, off=-0.014, n=2 if name != "nose" else 10, inward=True)
        out.append(s.done())
    return out

def plumbing():
    out = []
    d = Mesh("downcomer", part="downcomer", sec="loxwall", cut=False, inner=True)
    top = CH4[0] + DH + 0.25
    tube(d, [(0, top, 0), (0, 9.0, 0), (0, LOX[0] - DH - 0.15, 0)], 0.42, STEEL, PIPE, 24, n=12, smooth=False)
    for y in np.arange(LOX[0] - DH + 0.6, top, 2.4):
        revolve(d, [(0.42, y - 0.07), (0.50, y - 0.07), (0.50, y + 0.07), (0.42, y + 0.07)], DULL, ALLOY, 32)
    revolve(d, [(0.42, top), (0.8, top + 0.12), (0.8, top + 0.22), (0.02, top + 0.3)], DULL, ALLOY, 32)
    for k in range(3):                    # struts holding it to the wall
        a = k * 2.094 + 0.5
        for y in (8.2, 12.4):
            tube(d, [(math.sin(a) * 0.45, y, math.cos(a) * 0.45), (math.sin(a) * (R - 0.2), y + 0.5, math.cos(a) * (R - 0.2))], 0.045, DULL, ALLOY, 8)
    out.append(d.done())
    h = Mesh("headers", part="headers", sec="nose", cut=False, inner=True)
    for y, r, c in ((45.4, 1.30, STEEL), (42.5, 1.42, STEEL)):
        th = np.linspace(-math.pi / 2, math.pi / 2, 28)
        revolve(h, [(max(0.02, r * math.cos(t)), y + r * math.sin(t)) for t in th], c, INNER, 48, sharp=False)
        ring(h, y, r, 0.1, 0.03, DULL, WELD, 64)
        for k in range(4):
            a = k * math.pi / 2 + 0.7
            tube(h, [(math.sin(a) * r * 0.9, y - 0.3, math.cos(a) * r * 0.9), (math.sin(a) * (radius(y - 1.1) - 0.1), y - 1.1, math.cos(a) * (radius(y - 1.1) - 0.1))], 0.07, DULL, ALLOY, 8)
    out.append(h.done())
    f = Mesh("feeds", part="feeds", sec="bay", cut=False, inner=True)
    for x, y, r in ((0.35, 41.1, 0.14), (-0.35, 44.2, 0.11)):
        tube(f, [(x, y, 0), (x * 2, y - 2.2, 1.2), (x * 3, 34, 3.7), (x * 3, BAY[0] + 0.3, 3.7), (x * 2.2, CH4[1] + 1.4, 2.4), (x * 1.6, CH4[1] - 1, 1.9), (x * 1.3, CH4[0] + DH - 0.3, 1.1), (x, CH4[0] + DH - 0.9, 0.6)], r, STEEL, PIPE, 12, n=90)
    for k in range(6):       # pressure lines and cable bundles up the lee wall
        a = 2.5 + k * 0.11
        tube(f, [(math.sin(a) * (R - 0.3), y, math.cos(a) * (R - 0.3)) for y in (LOX[0] + 0.4, 16.0, 27.0, BAY[1] - 0.6)], 0.035 if k % 3 else 0.06, DARK if k % 2 else DULL, ALLOY, 6, n=4, smooth=False)
    out.append(f.done())
    p = Mesh("payload", part="payload", sec="bay", cut=False, inner=True)
    base = BAY[0] + 2.5
    for x in (-1.45, 1.45):
        for zz in (-1.55, 1.55):
            tube(p, [(x * 1.02, base - 2.0, zz), (x * 1.02, base + 6.3, zz)], 0.07, DULL, ALLOY, 8, smooth=False)
    for i in range(22):
        y = base + i * 0.27
        rbox(p, (0, y, 0), (2.7, 0.13, 2.9), (0.30, 0.31, 0.33), ALLOY, 0.035)
        rbox(p, (0, y + 0.085, 0), (2.62, 0.035, 2.82), (0.02, 0.03, 0.07), GLASS, 0.01)
        for x in (-1.45, 1.45):
            rbox(p, (x, y, -1.55), (0.16, 0.16, 0.16), YEL, YELLOW, 0.02)
    rbox(p, (0, base - 0.35, 0), (3.2, 0.22, 3.4), DARK, ALLOY, 0.05)
    for k in range(8):
        a = k * math.pi / 4 + 0.3
        tube(p, [(math.sin(a) * 1.6, base - 0.4, math.cos(a) * 1.6), (math.sin(a) * (R - 0.25), BAY[0] + 0.25, math.cos(a) * (R - 0.25))], 0.08, DULL, ALLOY, 8)
    out.append(p.done())
    return out

# ---------------------------------------------------------------- engines
def bell(rt, re, ln, n=30):
    """throat radius, exit radius, length of the diverging part: a parabolic bell (thrust-optimised look)"""
    pts = []
    th0, th1 = math.radians(33), math.radians(9)
    p0 = np.array([rt, 0.0]); p2 = np.array([re, -ln])
    # control point where the two tangents meet
    d0 = np.array([math.sin(th0), -math.cos(th0)]); d1 = np.array([math.sin(th1), -math.cos(th1)])
    s = np.linalg.solve(np.stack([d0, -d1], 1), p2 - p0)
    p1 = p0 + d0 * s[0]
    for t in np.linspace(0, 1, n):
        q = (1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t * t * p2
        pts.append((float(q[0]), float(q[1])))
    return pts

def engine(m, x, z, ytop, re, ln, turn, vac):
    """one engine hanging from the gimbal point (x, ytop, z); its exit plane is ytop - length"""
    rt = 0.135 if not vac else 0.13
    y_th = ytop - 0.95                                  # throat
    out_a = math.atan2(x, z) + turn
    ex, ez = V(math.sin(out_a), 0, math.cos(out_a)), V(math.cos(out_a), 0, -math.sin(out_a))
    O = V(x, 0, z)
    P = lambda u, y, w: tuple(O + ex * u + ez * w + V(0, y, 0))
    pr = [(r, y_th + y) for r, y in bell(rt, re, ln)]
    revolve(m, pr, (0.30, 0.25, 0.21), NOZZLE, 56, at=(x, 0, z), sharp=False)
    revolve(m, [(r - 0.018, y) for r, y in pr], (0.40, 0.22, 0.13), COPPER, 56, at=(x, 0, z), inward=True, sharp=False)
    ye = pr[-1][1]
    revolve(m, [(re - 0.018, ye), (re + 0.012, ye - 0.006), (re + 0.035, ye + 0.03), (re + 0.012, ye + 0.075), (re - 0.008, ye + 0.075)], DULL, ALLOY, 56, at=(x, 0, z))
    for i in (8, 13, 18, 23):                            # hat bands
        r, y = pr[i]
        revolve(m, [(r - 0.004, y - 0.035), (r + 0.035, y - 0.015), (r + 0.035, y + 0.015), (r - 0.004, y + 0.04)], DARK, ALLOY, 56, at=(x, 0, z))
    if vac:                                              # the thin radiation-cooled skirt is darker
        revolve(m, [(r + 0.004, y) for r, y in pr[17:]], (0.13, 0.11, 0.10), NOZZLE, 56, at=(x, 0, z), sharp=False)
    for k in range(3):                                   # coolant downcomers on the bell
        a = out_a + 1.2 + k * 2.1
        tube(m, [(x + math.sin(a) * (r + 0.05), y, z + math.cos(a) * (r + 0.05)) for r, y in [(pr[0][0] + 0.06, pr[0][1] + 0.2)] + [pr[i] for i in (3, 9, 15)]], 0.035, DULL, PIPE, 8)
    r9, y9 = pr[9]
    revolve(m, [(r9 + 0.03 + 0.07 * math.cos(t), y9 + 0.07 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 13)], DULL, PIPE, 48, at=(x, 0, z), sharp=False)
    # chamber, injector head, gimbal
    revolve(m, [(rt, y_th), (rt + 0.035, y_th + 0.05), (0.27, y_th + 0.2), (0.27, y_th + 0.45), (0.31, y_th + 0.47), (0.31, y_th + 0.54), (0.24, y_th + 0.56), (0.20, y_th + 0.66), (0.09, y_th + 0.70)], (0.34, 0.30, 0.26), ALLOY, 32, at=(x, 0, z))
    for k in range(10):
        a = k * math.pi / 5
        tube(m, [(x + math.sin(a) * 0.3, y_th + 0.44, z + math.cos(a) * 0.3), (x + math.sin(a) * 0.3, y_th + 0.57, z + math.cos(a) * 0.3)], 0.014, DARK, ALLOY, 6)
    rbox(m, (x, ytop - 0.16, z), (0.20, 0.22, 0.20), DARK, ALLOY, 0.05)
    tube(m, [(x - 0.16, ytop - 0.1, z), (x + 0.16, ytop - 0.1, z)], 0.055, DULL, PIPE, 12)
    tube(m, [(x, y_th + 0.66, z), (x, ytop, z)], 0.08, DULL, ALLOY, 12, smooth=False)
    # two turbopumps with their preburners beside the chamber
    for side, col, hh in ((1, STEEL, 0.62), (-1, (0.42, 0.36, 0.30), 0.50)):
        u = 0.40 * side; y = y_th + 0.12
        revolve(m, [(0.02, y - 0.12), (0.10, y - 0.10), (0.17, y - 0.02), (0.17, y + 0.10), (0.12, y + 0.12), (0.12, y + hh * 0.6), (0.155, y + hh * 0.62), (0.155, y + hh * 0.75), (0.10, y + hh * 0.77), (0.11, y + hh), (0.02, y + hh + 0.08)], col, PIPE, 24, at=P(u, 0, 0))
        for yy in (y + 0.04, y + hh * 0.685):
            for k in range(10):
                a = k * math.pi / 5
                q = P(u + math.sin(a) * 0.165, yy, math.cos(a) * 0.165)
                tube(m, [(q[0], q[1] - 0.05, q[2]), (q[0], q[1] + 0.05, q[2])], 0.014, DARK, ALLOY, 6)
        tube(m, [P(u, y + 0.02, 0), P(u * 1.25, y - 0.18, 0.12 * side), P(u * 0.7, y + 0.05, 0.28 * side), P(u * 0.25, y_th + 0.48, 0.2 * side)], 0.065, STEEL, PIPE, 10)
        tube(m, [P(u, y + hh + 0.05, 0), P(u * 1.05, ytop + 0.02, 0.02), P(u * 0.55, ytop + 0.16, 0)], 0.075, DULL, PIPE, 12)
        tube(m, [P(u, y + hh * 0.5, 0.11), P(u * 0.7, y + hh * 0.9, 0.3), P(0.02, y_th + 0.62, 0.17)], 0.038, STEEL, PIPE, 8)
    tube(m, [P(0.45, y_th + 0.02, -0.05), P(0.52, y_th - 0.28, -0.2), P(r9 + 0.1, y9 + 0.02, -0.12)], 0.06, STEEL, PIPE, 10)
    for k, (w, r_) in enumerate(((0.26, 0.022), (-0.27, 0.016), (-0.33, 0.012))):
        tube(m, [P(-0.3, y_th + 0.75, w * 0.4), P(-0.05, y_th + 0.5 - 0.1 * k, w), P(0.3, y_th + 0.3, w * 1.1), P(0.33, y_th - 0.2, w * 0.7), P(r9 * 0.8, y9 + 0.15, w * 0.5)], r_, BLACK if k else (0.05, 0.08, 0.2), RUBBER, 6)
    # gimbal actuators: rods to the thrust structure
    if not vac:
        for w in (-1, 1):
            a0 = V(*P(-0.34, y_th + 0.18, 0.18 * w)); a1 = V(*P(-0.62, ytop + 0.05, 0.42 * w))
            mid = a0 + (a1 - a0) * 0.55
            tube(m, [a0, mid], 0.055, DULL, ALLOY, 12); tube(m, [mid - (a1 - a0) * 0.04, a1], 0.032, STEEL, PIPE, 10)
            for q in (a0, a1): rbox(m, q, (0.11, 0.11, 0.11), DARK, ALLOY, 0.035)

def engines():
    sea, vac = G["engines"]["sea"], G["engines"]["vac"]
    a = Mesh("engines_sea", part="engines_sea", sec="engines", cut=False)
    for k in range(3):
        an = k * 2 * math.pi / 3 + math.pi / 3
        engine(a, math.sin(an) * sea["ring"], math.cos(an) * sea["ring"], 3.05, sea["exit"] / 2, 1.95, 0.0, False)
    b = Mesh("engines_vac", part="engines_vac", sec="engines", cut=False)
    for k in range(3):
        an = k * 2 * math.pi / 3
        engine(b, math.sin(an) * vac["ring"], math.cos(an) * vac["ring"], 3.55, vac["exit"] / 2, 2.55, 0.0, True)
    return [a.done(), b.done()]

def thrust():
    m = Mesh("puck", part="puck", sec="puck", cut=False, inner=True)
    y = LOX[0] - DH
    revolve(m, [(0.05, y - 0.02), (1.55, y + 0.18), (1.62, y + 0.05), (1.62, y - 0.12), (1.45, y - 0.2), (0.3, y - 0.2), (0.05, y - 0.02)], (0.33, 0.31, 0.29), ALLOY, 72)
    for k in range(3):
        an = k * 2 * math.pi / 3 + math.pi / 3
        x, z = math.sin(an) * 1.05, math.cos(an) * 1.05
        rbox(m, (x, y - 0.22, z), (0.42, 0.14, 0.42), DARK, ALLOY, 0.04, rot((0, 1, 0), an))
        an2 = k * 2 * math.pi / 3
        x2, z2 = math.sin(an2) * 2.85, math.cos(an2) * 2.85
        yd = LOX[0] - DH * math.sqrt(1 - (2.85 / R) ** 2)
        rbox(m, (x2, 3.55 + 0.04, z2), (0.46, 0.16, 0.46), DARK, ALLOY, 0.04, rot((0, 1, 0), an2))
        for dx, dz in ((0.3, 0), (-0.3, 0), (0, 0.3), (0, -0.3)):
            r2 = math.hypot(x2 + dx, z2 + dz)
            tube(m, [(x2 + dx * 0.4, 3.62, z2 + dz * 0.4), (x2 + dx, LOX[0] - DH * math.sqrt(1 - (r2 / R) ** 2), z2 + dz)], 0.06, DULL, ALLOY, 8)
    for k in range(24):
        an = k * math.pi / 12
        rbox(m, (math.sin(an) * 1.1, y - 0.19, math.cos(an) * 1.1), (0.07, 0.08, 0.8), DULL, ALLOY, 0.015, rot((0, 1, 0), an))
        tube(m, [(math.sin(an) * 1.52, y + 0.1, math.cos(an) * 1.52), (math.sin(an) * 2.3, LOX[0] - DH * math.sqrt(1 - (2.3 / R) ** 2) + 0.02, math.cos(an) * 2.3)], 0.045, DULL, ALLOY, 8)
    for k in range(6):                       # the manifold that feeds the engines from the downcomer
        an = k * math.pi / 3 + 0.4
        rr = 2.85 if k % 2 == 0 else 1.05
        tube(m, [(math.sin(an) * 0.3, y - 0.2, math.cos(an) * 0.3), (math.sin(an) * 0.8, y - 0.5, math.cos(an) * 0.8), (math.sin(an) * rr * 0.9, y - 0.05 + (0.75 if rr > 2 else -0.05), math.cos(an) * rr * 0.9), (math.sin(an) * rr, 3.1 if rr > 2 else 2.62, math.cos(an) * rr)], 0.11 if k % 2 else 0.13, STEEL, PIPE, 12)
    return [m.done()]

def build():
    meshes = walls() + tiles() + flaps() + [dome("dome_aft", "dome_aft", LOX[0], -DH, "dome_aft"), dome("dome_com", "dome_common", LOX[1], DH, "dome_common"), dome("dome_fwd", "dome_fwd", CH4[1], DH, "dome_fwd")] + framing() + plumbing() + engines() + thrust()
    return meshes

def shade(meshes):
    outer = [m for m in meshes if not m.info.get("inner")]
    full = bvh_of(outer, extra_floor=-2.8)
    def cut_part(m):
        """the wall as it is when cut open: without the wedge on the lee side"""
        c = m.p[m.t].mean(1); a = np.arctan2(c[:, 0], c[:, 2])
        keep = np.abs(np.angle(np.exp(1j * (a - math.pi)))) > 1.2
        k = Mesh(m.name); k.p, k.t = m.p, m.t[keep]; return k
    opened = bvh_of([cut_part(m) if m.info.get("cut") else m for m in meshes if m.name != "tps"])
    for m in meshes:
        if m.info.get("inner"): occlude(m, opened, 28, 3.5, 0.3)
        elif m.name != "tps": occlude(m, full, 32, 3.0 if m.info["sec"] == "engines" else 5.0, 0.18)
        else: occlude(m, full, 20, 4.0, 0.3)

if __name__ == "__main__":
    ms = build()
    print({m.name: len(m.t) for m in ms})
    if "--noao" not in sys.argv: shade(ms)
    pack(ms, os.path.join(ROOT, "assets/lab/ship/data/" + ("model_lo.bin" if DETAIL < 1 else "model.bin")), dict(door=DOOR))
