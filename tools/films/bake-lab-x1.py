#!/usr/bin/env python3
"""SKY-227: the Bell X-1 of the sound-barrier shot, modelled here with Blender from its published proportions
(length 9.45 m, span 8.53 m, bullet-shaped body after the .50 calibre round, straight thin wings, flush canopy, tailplane
set part way up the fin, four rocket chambers). Not a scan; panel lines and markings are drawn by the shader.
Writes assets/films/data/hd/lab-x1.bin (same packing as bake-lab-moon-props.py). Materials: 0 paint, 1 metal,
3 dark. Nose towards +x, y up, metres, centred on the middle of the length.
Run: python bake-lab-x1.py   (bpy, numpy)
"""
import importlib.util, math, os
import numpy as np
import bpy, bmesh
from mathutils import Vector

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("props", os.path.join(here, "bake-lab-moon-props.py"))
P = importlib.util.module_from_spec(spec); spec.loader.exec_module(P)
V = Vector
ORANGE = (0.72, 0.16, 0.008); STEEL = (0.36, 0.37, 0.40); SOOT = (0.035, 0.03, 0.028); WHITE = (0.8, 0.8, 0.8)

def loft(rings, caps=True):
    bm = bmesh.new()
    R = [[bm.verts.new(V(p)) for p in r] for r in rings]
    n = len(R[0])
    for a, b in zip(R, R[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if caps:
        bm.faces.new(list(reversed(R[0]))); bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    return P.obj_from(bm)

def lathe(profile, seg=96, y=0.0, z=0.0):
    return loft([[(x, y + math.cos(t) * r, z + math.sin(t) * r) for t in (2 * math.pi * k / seg for k in range(seg))] for x, r in profile], True)

def wing(root, tip, span_axis, origin, thick=0.08, n=36, spans=14, dihedral=0.0):
    """root, tip: (x of leading edge, chord, distance out). A thin biconvex-like NACA 65 section, rounded tip"""
    rings = []
    for i in range(spans + 1):
        f = i / spans
        xle = root[0] + (tip[0] - root[0]) * f; c = root[1] + (tip[1] - root[1]) * f; s = root[2] + (tip[2] - root[2]) * f
        if i == spans: c *= 0.55; xle -= tip[1] * 0.2
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            u = 0.5 - 0.5 * math.cos(a)                          # 0 leading edge, 1 trailing
            t = thick * c * 1.25 * math.sqrt(max(u, 0)) * (1 - u) ** 0.9 * (1 if a < math.pi else -1) * (0.5 if i == spans else 1)
            x = xle - u * c
            if span_axis == "z": ring.append((origin[0] + x, origin[1] + t + s * dihedral, origin[2] + s))
            else: ring.append((origin[0] + x, origin[1] + s, origin[2] + t))
        rings.append(ring)
    return loft(rings)

def smooth_sharp(o, angle=38):
    bm = bmesh.new(); bm.from_mesh(o.data)
    edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle)]
    bmesh.ops.split_edges(bm, edges=edges)
    bm.normal_update(); bm.to_mesh(o.data); bm.free()
    return o

def main():
    P.clear()
    L = 9.45
    nose = [(4.725, 0.012), (4.70, 0.06), (4.62, 0.12), (4.45, 0.205), (4.15, 0.315), (3.75, 0.425), (3.25, 0.525), (2.65, 0.612), (2.0, 0.672), (1.3, 0.70),
            (0.4, 0.702), (-0.4, 0.690), (-1.2, 0.652), (-2.0, 0.585), (-2.8, 0.49), (-3.55, 0.385), (-4.15, 0.30), (-4.45, 0.265)]
    # smooth the profile so that no ring shows
    xs = np.array([p[0] for p in nose])[::-1]; rs = np.array([p[1] for p in nose])[::-1]
    X = np.linspace(xs[0], xs[-1], 150); R = np.interp(X, xs, rs)
    for _ in range(12): R[1:-1] = (R[:-2] + 2 * R[1:-1] + R[2:]) / 4
    parts = [(lathe(list(zip(X, R)), 96), 0, ORANGE)]
    for side in (-1, 1):
        w = wing((0.85, 1.85, 0.45), (0.45, 1.0, 4.26), "z", (0, -0.06, 0), 0.085, dihedral=0.0)
        if side < 0:
            for v in w.data.vertices: v.co.z = -v.co.z
            w.data.flip_normals()
        parts.append((smooth_sharp(w), 0, ORANGE))
        t = wing((-3.45, 1.05, 0.05), (-3.85, 0.55, 1.73), "z", (0, 0.72, 0), 0.07, spans=10)
        if side < 0:
            for v in t.data.vertices: v.co.z = -v.co.z
            t.data.flip_normals()
        parts.append((smooth_sharp(t), 0, ORANGE))
    parts.append((smooth_sharp(wing((-2.55, 2.0, 0.2), (-3.9, 0.72, 2.25), "y", (0, 0, 0), 0.07)), 0, ORANGE))
    # ventral strip and root fairings
    for side in (-1, 1):
        parts.append((P.ball((-0.15, -0.07, side * 0.62), (1.25, 0.13, 0.17), 4), 0, ORANGE))
    # nose probe with its vanes
    parts.append((P.tube([(4.70, 0, 0), (5.55, 0, 0), (5.95, 0, 0)], [0.022, 0.016, 0.008], 14), 1, STEEL))
    parts.append((P.box((5.45, 0, 0), (0.10, 0.004, 0.17), 0.001, seg=1), 1, STEEL))
    parts.append((P.box((5.70, 0, 0), (0.10, 0.15, 0.004), 0.001, seg=1), 1, STEEL))
    # tail fairing and the four chambers of the XLR11
    parts.append((lathe([(-4.62, 0.215), (-4.45, 0.262)], 64), 3, SOOT))
    for dy, dz in ((0.115, 0.0), (-0.115, 0.0), (0.0, 0.115), (0.0, -0.115)):
        parts.append((smooth_sharp(lathe([(-4.86, 0.098), (-4.72, 0.072), (-4.62, 0.052), (-4.50, 0.066)], 32, dy, dz)), 1, (0.14, 0.12, 0.11)))
    mesh = P.add("x1", parts, 6.2)
    ao, = P.occlusion([(mesh["p"], mesh["n"], mesh["t"])], 24, 0.6)
    mesh["ao"] = 0.3 + 0.7 * ao
    P.pack([mesh], os.path.join(P.OUT and os.path.dirname(P.OUT), "lab-x1.bin"))

main()
