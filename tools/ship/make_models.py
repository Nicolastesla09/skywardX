#!/usr/bin/env python3
"""SKY-229, package E: machines, tools and the workshop behind them, with occlusion baked per vertex.
Run:  nice python tools/ship/make_models.py  (needs bpy: Blender as a module)
Writes assets/lab/ship/data/make_models.bin + .json. All y-up, metres. Shapes are drawn by eye after
ordinary shop machines; only the sizes that matter to the process are exact (roll radius, tool size)."""
import bpy, bmesh, json, math, os, random
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "lab", "ship", "data")
PI = math.pi

# ---------- primitives: each returns (bmesh, material) ----------
def _bevel(bm, r, segs=2, angle=30):
    if r <= 0: return
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle)]
    if es: bmesh.ops.bevel(bm, geom=es, offset=r, segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)

def box(sx, sy, sz, at=(0, 0, 0), bev=None, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    _bevel(bm, min(sx, sy, sz) * 0.08 if bev is None else bev)
    return place(bm, at, rot)

def place(bm, at, rot=None):
    M = Matrix.Translation(Vector(at))
    if rot:
        for ax, a in rot: M = M @ Matrix.Rotation(a, 4, ax)
    bm.transform(M); return bm

def lathe(profile, segs=32, at=(0, 0, 0), rot=None, bev=0.0, closed=True, arc=2 * PI, a0=0.0):
    """profile: [(r, y)] turned about the y axis. closed joins the last point to the first."""
    bm = bmesh.new()
    full = abs(arc - 2 * PI) < 1e-6
    n = segs if full else segs + 1
    rings = [[bm.verts.new((r * math.cos(a0 + arc * i / segs), y, -r * math.sin(a0 + arc * i / segs))) for r, y in profile] for i in range(n)]
    m = len(profile)
    for i in range(segs):
        a, b = rings[i], rings[(i + 1) % n]
        for k in range(m if closed else m - 1):
            q = [a[k], b[k], b[(k + 1) % m], a[(k + 1) % m]]
            u = []
            for v in q:
                if not any((v.co - w.co).length < 1e-7 for w in u): u.append(v)
            if len(u) > 2:
                try: bm.faces.new(u)
                except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev: _bevel(bm, bev, 2, 40)
    return place(bm, at, rot)

def cyl(r, h, at=(0, 0, 0), axis='y', segs=32, bev=None, r2=None):
    b = min(r, h / 2) * 0.12 if bev is None else bev
    r2 = r if r2 is None else r2
    pr = [(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r2, h / 2 - b), (r2 - b, h / 2), (0, h / 2)] if b > 0 else [(0, -h / 2), (r, -h / 2), (r2, h / 2), (0, h / 2)]
    rot = {'y': None, 'x': [('Z', -PI / 2)], 'z': [('X', PI / 2)]}[axis]
    return lathe(pr, segs, at, rot, closed=False)

def tube(r, pts, segs=10, smooth=8):
    """a round hose along a smooth path through pts"""
    P = [Vector(p) for p in pts]; path = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(smooth):
            t = k / smooth
            path.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    path.append(P[-1])
    bm = bmesh.new(); rings = []; up = Vector((0, 1, 0))
    for i, p in enumerate(path):
        d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        a = d.orthogonal() if abs(d.dot(up)) > 0.95 else d.cross(up)
        if rings: a = prev - d * prev.dot(d)
        a.normalize(); b = d.cross(a); prev = a
        rings.append([bm.verts.new(p + (a * math.cos(2 * PI * k / segs) + b * math.sin(2 * PI * k / segs)) * r) for k in range(segs)])
    for i in range(len(rings) - 1):
        for k in range(segs):
            bm.faces.new([rings[i][k], rings[i][(k + 1) % segs], rings[i + 1][(k + 1) % segs], rings[i + 1][k]])
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def prism(poly, depth, at=(0, 0, 0), bev=0.01, rot=None):
    """poly in (x, y), pulled depth along z"""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, -depth / 2)) for x, y in poly]
    f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, depth), verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _bevel(bm, bev)
    return place(bm, at, rot)

def merge(bms):
    out = bmesh.new()
    for b in bms:
        me = bpy.data.meshes.new("t"); b.to_mesh(me); out.from_mesh(me); bpy.data.meshes.remove(me); b.free()
    return out

def bolts(pts, r=0.016, axis='y', mat='dark'):
    return [(mat, cyl(r, r * 0.9, p, axis, 8, r * 0.2)) for p in pts]

# ---------- subdivision for the occlusion to have somewhere to live, then the bake ----------
def refine(bm, L):
    for _ in range(8):
        es = [e for e in bm.edges if e.calc_length() > L]
        if not es: break
        bmesh.ops.subdivide_edges(bm, edges=es, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.triangulate(bm, faces=bm.faces)

def split_flat(bm, angle=38):
    """arrays with vertices split at hard edges: positions, normals, triangles"""
    bm.normal_update(); bm.faces.index_update(); bm.verts.index_update()   # from_mesh leaves them stale
    lim = math.cos(math.radians(angle))
    pos, nrm, tri, key = [], [], [], {}
    for f in bm.faces:
        ids = []
        for v in f.verts:
            n = Vector()
            for g in v.link_faces:
                if g.normal.dot(f.normal) > lim: n += g.normal * g.calc_area()
            n = n.normalized() if n.length > 1e-12 else f.normal.copy()
            k = (v.index, int(round(n.x * 40)), int(round(n.y * 40)), int(round(n.z * 40)))
            if k not in key:
                key[k] = len(pos); pos.append(v.co[:]); nrm.append(n[:])
            ids.append(key[k])
        tri.append(ids)
    return np.array(pos, np.float32), np.array(nrm, np.float32), np.array(tri, np.int64)

def hemi(n):
    g = PI * (3 - 5 ** 0.5)
    out = []
    for i in range(n):
        z = 1 - (i + 0.5) / n           # cosine weighted
        r = math.sqrt(1 - z); h = math.sqrt(z); a = i * g
        out.append((r * math.cos(a), r * math.sin(a), h))
    return out

def bake_ao(tree, pos, nrm, dist, rays=40):
    H = hemi(rays); ao = np.zeros(len(pos), np.float32); rnd = random.Random(7)
    for i in range(len(pos)):
        n = Vector(nrm[i]); p = Vector(pos[i]) + n * 0.002
        a = n.orthogonal().normalized(); b = n.cross(a)
        q = rnd.random() * 2 * PI; c, s = math.cos(q), math.sin(q); a, b = a * c + b * s, b * c - a * s
        occ = 0.0
        for x, y, z in H:
            d = a * x + b * y + n * z
            hit = tree.ray_cast(p, d, dist)
            if hit[0] is not None: occ += 1 - (hit[3] / dist) ** 2
        ao[i] = 1 - occ / rays
    return ao

# ---------- kits: {part: [(material, bmesh)]}; each part moves by itself in the browser ----------
def kit_hall():
    """a corner of a shop, seen out of focus behind every machine; 20 m wide"""
    P = []
    for x in (-9, -4.5, 4.5, 9):           # steel columns with flanges
        for z in (-8.0,):
            P += [('paint_grey', box(0.06, 7, 0.34, (x, 3.5, z))), ('paint_grey', box(0.3, 7, 0.04, (x, 3.5, z + 0.17))), ('paint_grey', box(0.3, 7, 0.04, (x, 3.5, z - 0.17)))]
            P += [('paint_yellow', box(0.42, 1.0, 0.5, (x, 0.5, z), 0.03))]
    P += [('paint_yellow', box(20, 0.42, 0.3, (0, 5.6, -7.6), 0.02)), ('dark', box(20, 0.08, 0.36, (0, 5.34, -7.6)))]   # crane girder
    P += [('paint_grey', box(0.9, 0.5, 0.5, (-2.2, 5.2, -7.6))), ('dark', tube(0.012, [(-2.2, 5, -7.5), (-2.25, 3.4, -7.4), (-2.2, 2.7, -7.4)])), ('paint_yellow', box(0.26, 0.34, 0.18, (-2.2, 2.55, -7.4), 0.05))]
    for i in range(-6, 7):                 # window band and its mullions
        P += [('window', box(1.35, 2.3, 0.05, (i * 1.5, 4.0, -9.0), 0)), ('dark', box(0.09, 2.5, 0.12, (i * 1.5 + 0.75, 4.0, -8.93), 0.01))]
    P += [('dark', box(20, 0.12, 0.14, (0, 4.0, -8.92))), ('wall', box(20, 2.8, 0.2, (0, 1.4, -9.1), 0.02)), ('wall', box(20, 1.6, 0.2, (0, 6.0, -9.1), 0.02))]
    rnd = random.Random(3)
    for bx in (-7.2, 6.4):                 # pallet racks with stock
        for y in (0.15, 1.2, 2.25):
            P += [('paint_blue', box(2.6, 0.08, 0.9, (bx, y, -6.6), 0.01))]
            for k in range(4):
                h = 0.25 + 0.5 * rnd.random()
                if rnd.random() < 0.5: P += [(rnd.choice(['wood', 'steel', 'paint_grey']), box(0.45, h, 0.7, (bx - 0.95 + k * 0.63, y + 0.04 + h / 2, -6.6), 0.02))]
                else: P += [('steel', cyl(0.24, 0.5, (bx - 0.95 + k * 0.63, y + 0.28, -6.6), 'z', 24, 0.02))]
        for x in (-1.32, 1.32):
            for z in (-0.45, 0.45): P += [('paint_red', box(0.08, 3.2, 0.08, (bx + x, 1.6, -6.6 + z), 0.008))]
    for x in (-5.0, 5.3):                  # tool carts
        P += [('paint_red', box(0.9, 0.8, 0.55, (x, 0.55, -4.6), 0.03)), ('dark', box(0.95, 0.04, 0.6, (x, 0.97, -4.6)))]
        P += [('dark', box(0.82, 0.015, 0.02, (x, 0.28 + 0.16 * k, -4.32))) for k in range(5)]
        for dx in (-0.36, 0.36):
            for dz in (-0.2, 0.2): P += [('dark', cyl(0.07, 0.05, (x + dx, 0.07, -4.6 + dz), 'z', 12))]
    for x, z in ((-3.6, -6.2), (-3.0, -6.4), (8.0, -5.0)):   # gas bottles
        P += [('paint_green', lathe([(0, 0), (0.115, 0), (0.115, 1.15), (0.09, 1.27), (0.035, 1.34), (0.035, 1.4), (0, 1.4)], 20, (x, 0, z), closed=False)), ('brass', cyl(0.045, 0.09, (x, 1.45, z), 'y', 12))]
    for x in (-6, -2, 2, 6):               # high-bay lamps
        P += [('dark', lathe([(0.04, 0.3), (0.12, 0.26), (0.34, 0), (0.31, 0), (0.1, 0.22), (0.03, 0.25)], 24, (x, 6.2, -5.5))), ('lamp', cyl(0.2, 0.02, (x, 6.26, -5.5), 'y', 24, 0))]
    return {'all': P}

def kit_person():
    """a worker 1.75 m, standing: boots, trousers, jacket, hands, hard hat, visor"""
    P = []
    for s in (-1, 1):
        P += [('rubber', box(0.13, 0.1, 0.27, (s * 0.11, 0.05, 0.03), 0.04)),
              ('cloth_dark', tube(0.075, [(s * 0.11, 0.1, 0), (s * 0.115, 0.5, 0.015), (s * 0.1, 0.92, 0)], 12, 4)),
              ('cloth', tube(0.055, [(s * 0.21, 1.42, 0), (s * 0.29, 1.15, -0.02), (s * 0.3, 0.9, 0.05)], 12, 4)),
              ('skin', box(0.06, 0.11, 0.07, (s * 0.3, 0.83, 0.06), 0.025))]
    P += [('cloth', lathe([(0, 0.9), (0.165, 0.9), (0.17, 1.05), (0.2, 1.32), (0.19, 1.44), (0.075, 1.5), (0, 1.5)], 24, closed=False)),
          ('hivis', lathe([(0.176, 1.08), (0.201, 1.27), (0.205, 1.34), (0.18, 1.34), (0.155, 1.08)], 24)),
          ('skin', cyl(0.085, 0.17, (0, 1.585, 0.005), 'y', 20, 0.06)),
          ('hat', lathe([(0, 1.77), (0.07, 1.755), (0.11, 1.71), (0.118, 1.665), (0.145, 1.655), (0.142, 1.645), (0.1, 1.65), (0, 1.65)], 24, closed=False)),
          ('glass', box(0.15, 0.06, 0.03, (0, 1.61, 0.082), 0.012))]
    for p in P:
        if p[0] in ('cloth', 'hivis'): p[1].transform(Matrix.Scale(0.72, 4, (0, 0, 1)))
    return {'all': P}

def kit_mill():
    """gantry mill for a 1.6 x 1.1 m plate; bridge moves along x, carriage along z, ram along y.
    The plate's top face is at y = 0; the tool tip sits at the origin of 'ram'."""
    base = [('cast', box(2.5, 0.5, 1.5, (0, -0.44, 0), 0.03))]
    base += [('steel', box(1.9, 0.09, 1.3, (0, -0.08, 0), 0.008))]
    for i in range(-5, 6): base += [('dark', box(1.9, 0.012, 0.022, (0, -0.031, i * 0.115), 0.002))]   # T slots
    for z in (-0.82, 0.82):
        base += [('cast', box(2.6, 0.55, 0.2, (0, -0.2, z), 0.02)), ('steel', box(2.5, 0.05, 0.07, (0, 0.1, z), 0.008))]
        base += bolts([(-1.2 + 0.16 * k, 0.127, z) for k in range(16)], 0.012)
    for x in (-0.6, 0.0, 0.6):
        for z in (-0.47, 0.47):
            base += [('paint_blue', box(0.09, 0.05, 0.13, (x, -0.005, z * 1.05), 0.008)), ('steel', cyl(0.018, 0.07, (x, 0.02, z * 1.11), 'y', 12))]
    base += [('paint_grey', box(2.7, 0.16, 0.06, (0, -0.55, 0.92))), ('dark', tube(0.04, [(-1.3, -0.3, 0.95), (-1.45, 0.1, 0.98), (-1.3, 0.35, 0.9), (-0.9, 0.36, 0.9)]))]
    bridge = []
    for z in (-0.82, 0.82):
        bridge += [('paint_white', prism([(-0.22, 0.12), (0.22, 0.12), (0.1, 0.78), (-0.1, 0.78)], 0.17, (0, 0, z), 0.025)), ('dark', box(0.5, 0.09, 0.19, (0, 0.17, z), 0.015))]
    bridge += [('paint_white', box(0.3, 0.3, 1.84, (-0.06, 0.82, 0), 0.04))]
    bridge += [('steel', box(0.025, 0.035, 1.6, (0.1, 0.74, 0), 0.004)), ('steel', box(0.025, 0.035, 1.6, (0.1, 0.9, 0), 0.004))]
    bridge += [('dark', tube(0.035, [(-0.15, 0.95, -0.75), (-0.14, 1.12, -0.3), (-0.14, 1.1, 0.3), (-0.1, 1.0, 0.1)]))]
    car = [('cast', box(0.06, 0.34, 0.34, (0.145, 0.82, 0), 0.012)), ('paint_white', box(0.14, 0.5, 0.26, (0.2, 0.78, 0), 0.03))]
    car += bolts([(0.272, 0.6 + 0.12 * k, z) for k in range(4) for z in (-0.1, 0.1)], 0.01, 'x')
    ram = [('paint_grey', box(0.17, 0.46, 0.19, (0.0, 0.54, 0), 0.02)),
           ('steel', lathe([(0, 0.075), (0.028, 0.075), (0.033, 0.09), (0.05, 0.12), (0.05, 0.13), (0.072, 0.14), (0.078, 0.19), (0.078, 0.33), (0.066, 0.34), (0, 0.34)], 40, closed=False)),
           ('dark', cyl(0.092, 0.05, (0, 0.31, 0), 'y', 40, 0.008))]
    ram += bolts([(0.064 * math.cos(a), 0.19, 0.064 * math.sin(a)) for a in [k * PI / 4 for k in range(8)]], 0.008, 'y', 'steel')
    for s in (-1, 1):                     # coolant nozzles aimed at the tip
        ram += [('paint_blue', tube(0.011, [(s * 0.09, 0.36, 0.08), (s * 0.15, 0.24, 0.07), (s * 0.12, 0.14, 0.06)])), ('brass', tube(0.007, [(s * 0.12, 0.14, 0.06), (s * 0.085, 0.095, 0.042)], 10, 3))]
    ram += [('dark', tube(0.016, [(0.02, 0.72, 0.09), (0.0, 0.95, 0.16), (-0.1, 1.05, 0.05)]))]
    return {'base': base, 'bridge': bridge, 'car': car, 'ram': ram}

def kit_tool():
    """end mill 16 mm, three flutes, 30 degrees of helix; tip at the origin, turns about y"""
    bm = bmesh.new(); R, H, nz, na = 0.008, 0.06, 60, 72
    rings = []
    for j in range(nz + 1):
        y = H * j / nz
        ring = []
        for i in range(na):
            a = 2 * PI * i / na
            ph = ((a * 3 / (2 * PI)) - y * math.tan(math.radians(32)) / R * 3 / (2 * PI)) % 1
            r = R * (0.52 + 0.48 * ph ** 0.8) if ph < 0.93 else R * (1 - (ph - 0.93) / 0.07 * 0.48)
            if j == nz: r = R * 0.98
            ring.append(bm.verts.new((r * math.cos(a), y, -r * math.sin(a))))
        rings.append(ring)
    for j in range(nz):
        for i in range(na): bm.faces.new([rings[j][i], rings[j][(i + 1) % na], rings[j + 1][(i + 1) % na], rings[j + 1][i]])
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return {'all': [('tool', bm), ('steel', cyl(0.0085, 0.035, (0, 0.077, 0), 'y', 32, 0.001))]}

def kit_rolls():
    """plate roll for strip 1.83 m wide standing on edge. Feed runs along +x, the strip's height along y.
    Rollers are separate parts so they can turn; the pinch rolls' axes are vertical."""
    frame = [('cast', box(1.6, 0.16, 1.5, (0, 0.08, 0), 0.02)), ('cast', box(1.6, 0.14, 1.5, (0, 2.18, 0), 0.02))]
    for x in (-0.72, 0.72):
        for z in (-0.66, 0.66): frame += [('paint_blue', box(0.13, 2.0, 0.13, (x, 1.14, z), 0.015))]
    frame += [('paint_yellow', box(1.64, 0.05, 0.03, (0, 0.14, z), 0.004)) for z in (-0.765, 0.765)]
    frame += [('paint_grey', box(0.5, 0.35, 0.4, (-0.3, 2.43, 0), 0.04)), ('dark', cyl(0.13, 0.4, (0.2, 2.42, 0), 'x', 28, 0.02))]
    frame += [('dark', tube(0.03, [(-0.5, 2.55, 0.1), (-0.9, 2.4, 0.3), (-0.85, 1.0, 0.75), (-0.8, 0.1, 0.8)]))]
    for x in (-0.55, 0.0, 0.55): frame += bolts([(x, 2.262, z) for z in (-0.6, -0.3, 0.3, 0.6)], 0.025)
    def roller(r): return [('steel', cyl(r, 1.93, (0, 0, 0), 'y', 40, 0.012)), ('dark', cyl(r * 0.45, 2.02, (0, 0, 0), 'y', 24, 0.008))] + bolts([(r * 0.7 * math.cos(k * PI / 3), 0.966, r * 0.7 * math.sin(k * PI / 3)) for k in range(6)], 0.014)
    deco = [('cast', cyl(0.55, 0.12, (0, 0.06, 0), 'y', 48, 0.02)), ('paint_yellow', cyl(0.5, 0.05, (0, 0.145, 0), 'y', 48, 0.01)), ('paint_blue', cyl(0.22, 2.15, (0, 1.2, 0), 'y', 32, 0.02))]
    return {'frame': frame, 'r130': roller(0.13), 'r100': roller(0.10), 'deco': deco}

def kit_weld():
    """laser and TIG heads; the working point is at the origin, the head comes from +x"""
    laser = [('paint_grey', box(0.14, 0.09, 0.09, (0.22, 0, 0), 0.012)), ('steel', cyl(0.032, 0.07, (0.12, 0, 0), 'x', 28, 0.004)),
             ('brass', lathe([(0.008, 0), (0.014, 0), (0.028, 0.05), (0.008, 0.05)], 24, (0.035, 0, 0), [('Z', -PI / 2)])),
             ('dark', box(0.05, 0.13, 0.07, (0.25, 0.08, 0), 0.01)), ('dark', tube(0.018, [(0.29, 0, 0), (0.42, 0.03, 0.02), (0.5, 0.3, 0.1), (0.55, 0.9, 0.2)])),
             ('brass', tube(0.005, [(0.14, -0.05, 0.02), (0.07, -0.055, 0.015), (0.025, -0.02, 0.005)]))]
    tig = [('dark', tube(0.024, [(0.09, 0.05, 0), (0.2, 0.11, 0), (0.34, 0.13, 0.02)], 16)), ('ceramic_pink', lathe([(0.008, 0), (0.014, 0), (0.018, 0.04), (0.008, 0.04)], 24, (0.022, 0.012, 0), [('Z', -1.1)])),
           ('tool', tube(0.0018, [(0.006, 0.003, 0), (0.04, 0.02, 0)], 8, 2)), ('brass', cyl(0.022, 0.05, (0.078, 0.04, 0), 'x', 20, 0.004)),
           ('copper', tube(0.0018, [(0.012, -0.004, 0), (0.07, -0.05, 0.035), (0.16, -0.07, 0.08)], 8)), ('brass', tube(0.006, [(0.07, -0.05, 0.035), (0.13, -0.064, 0.062)], 10, 2)), ('dark', tube(0.009, [(0.16, -0.07, 0.08), (0.3, -0.05, 0.14), (0.42, 0.12, 0.2), (0.5, 0.7, 0.3)])),
           ('dark', tube(0.014, [(0.33, 0.13, 0.02), (0.46, 0.2, 0.1), (0.52, 0.8, 0.2)]))]
    arm = [('paint_yellow', box(0.09, 0.09, 1.0, (0.38, 0, 0.55), 0.012)), ('cast', box(0.16, 2.2, 0.16, (0.55, 0, 1.05), 0.02)), ('steel', box(0.03, 2.2, 0.02, (0.55, 0, 0.96)))]
    return {'laser': laser, 'tig': tig, 'arm': arm}

def kit_robot():
    """six axis arm; each link drawn from its own joint. base: joint 1 at y .45; link a (upper arm) along +y 1.1;
    link b (forearm) along +x 1.15; wrist: tool flange 0.18 beyond along +x"""
    base = [('paint_dark', cyl(0.36, 0.12, (0, 0.06, 0), 'y', 40, 0.02)), ('paint_orange', lathe([(0, 0.12), (0.29, 0.12), (0.24, 0.34), (0.22, 0.45), (0, 0.45)], 40, closed=False))]
    base += bolts([(0.31 * math.cos(k * PI / 4), 0.135, 0.31 * math.sin(k * PI / 4)) for k in range(8)], 0.025)
    turret = [('paint_orange', box(0.36, 0.34, 0.3, (0, 0.14, 0), 0.08)), ('dark', cyl(0.17, 0.42, (0, 0.22, 0), 'z', 32, 0.025)), ('paint_dark', cyl(0.09, 0.2, (-0.2, 0.22, 0), 'x', 24, 0.02))]
    a = [('paint_orange', prism([(-0.13, 0), (0.13, 0), (0.085, 1.1), (-0.085, 1.1)], 0.16, (0, 0, 0.29), 0.04)), ('paint_dark', cyl(0.155, 0.1, (0, 0, 0.29), 'z', 32, 0.02)),
         ('paint_dark', cyl(0.12, 0.1, (0, 1.1, 0.29), 'z', 32, 0.02)), ('dark', tube(0.028, [(-0.1, 0.1, 0.38), (-0.19, 0.55, 0.4), (-0.11, 1.05, 0.4)]))]
    b = [('paint_orange', box(0.36, 0.25, 0.24, (0.02, 0, 0.09), 0.08)), ('paint_orange', cyl(0.085, 0.9, (0.6, 0, 0.09), 'x', 32, 0.015, )), ('dark', cyl(0.11, 0.1, (0, 0, 0.21), 'z', 24, 0.02)),
         ('paint_dark', cyl(0.1, 0.12, (1.03, 0, 0.09), 'x', 32, 0.02)), ('dark', tube(0.022, [(-0.1, 0.16, 0.1), (0.4, 0.17, 0.16), (1.0, 0.1, 0.14)]))]
    w = [('paint_orange', box(0.16, 0.14, 0.14, (0.04, 0, 0), 0.05)), ('steel', cyl(0.055, 0.07, (0.14, 0, 0), 'x', 28, 0.008))]
    mig = [('dark', cyl(0.04, 0.12, (0.06, 0, 0), 'x', 24, 0.008)), ('brass', tube(0.017, [(0.12, 0, 0), (0.2, 0, 0), (0.27, -0.03, 0), (0.31, -0.08, 0)], 16)),
           ('copper', lathe([(0.004, 0), (0.012, 0), (0.021, 0.05), (0.004, 0.05)], 20, (0.335, -0.115, 0), [('Z', 0.62)])), ('tool', tube(0.0016, [(0.34, -0.12, 0), (0.352, -0.137, 0)], 8, 2)),
           ('dark', tube(0.016, [(0.03, 0.07, 0), (-0.2, 0.25, 0.05), (-0.7, 0.35, 0.05)]))]
    afp = [('paint_dark', box(0.1, 0.24, 0.42, (0.05, 0, 0), 0.02)), ('paint_white', box(0.2, 0.05, 0.44, (0.18, 0.1, 0), 0.012))]
    for z in (-0.19, 0.19): afp += [('steel', box(0.22, 0.045, 0.02, (0.2, -0.0, z), 0.006))]
    afp += [('dark', cyl(0.085, 0.3, (0.14, 0.23, 0), 'z', 36, 0.008)), ('carbon', cyl(0.07, 0.29, (0.14, 0.23, 0), 'z', 36, 0.002)), ('paint_white', box(0.07, 0.07, 0.3, (0.25, 0.07, 0), 0.015)), ('lamp_red', box(0.02, 0.02, 0.28, (0.286, 0.045, 0), 0.004))]
    roller = [('rubber', cyl(0.045, 0.34, (0, 0, 0), 'z', 40, 0.008)), ('steel', cyl(0.015, 0.38, (0, 0, 0), 'z', 20, 0.003))] + bolts([(0.028 * math.cos(k * PI / 2), 0.028 * math.sin(k * PI / 2), z) for k in range(4) for z in (-0.172, 0.172)], 0.006, 'z', 'steel')
    return {'base': base, 'turret': turret, 'a': a, 'b': b, 'w': w, 'mig': mig, 'afp': afp, 'roller': roller}

def kit_fsw():
    """friction stir head; 'tool' turns about y with the shoulder's face at y = 0 (the pin hangs below)"""
    pin = lathe([(0, -0.0075), (0.0035, -0.0075), (0.0042, -0.0062), (0.0038, -0.0052), (0.0049, -0.0042), (0.0045, -0.0032), (0.0057, -0.0022), (0.0052, -0.0012), (0.0062, 0), (0, 0)], 24, closed=False)
    tool = [('tool', pin), ('tool', lathe([(0, 0.0006), (0.0075, 0), (0.0125, 0), (0.0135, 0.001), (0.0135, 0.022), (0.019, 0.034), (0.019, 0.075), (0, 0.075)], 48, closed=False))]
    for k in range(3): tool += [('dark', box(0.006, 0.03, 0.004, (0.019 * math.cos(k * 2 * PI / 3), 0.055, 0.019 * math.sin(k * 2 * PI / 3)), 0.001, [('Y', -k * 2 * PI / 3 + PI / 2)]))]
    head = [('steel', lathe([(0.021, 0.07), (0.05, 0.075), (0.056, 0.1), (0.075, 0.11), (0.08, 0.2), (0.022, 0.2)], 48)), ('paint_white', box(0.22, 0.4, 0.22, (0, 0.4, 0), 0.04)), ('paint_dark', box(0.28, 0.07, 0.28, (0, 0.23, 0), 0.02)),
            ('paint_blue', box(0.34, 0.5, 0.3, (0, 0.62, -0.26), 0.04)), ('dark', tube(0.02, [(0.08, 0.6, 0.05), (0.2, 0.85, 0.02), (0.12, 1.0, -0.2)]))]
    head += bolts([(x, 0.268, z) for x in (-0.11, 0, 0.11) for z in (-0.11, 0.11)], 0.012, 'y', 'steel')
    bed = [('cast', box(2.1, 0.3, 0.9, (0, -0.19, 0), 0.025)), ('steel', box(1.7, 0.03, 0.62, (0, -0.023, 0), 0.004))]
    for z in (-0.19, 0.19):
        bed += [('paint_blue', box(1.6, 0.05, 0.11, (0, 0.037, z * 1.12), 0.01)), ('steel', box(1.6, 0.012, 0.13, (0, 0.012, z), 0.002))]
        for x in (-0.66, -0.33, 0, 0.33, 0.66): bed += [('dark', cyl(0.022, 0.028, (x, 0.075, z * 1.14), 'y', 16, 0.004)), ('paint_grey', box(0.1, 0.09, 0.09, (x, 0.02, z * 1.85), 0.012)), ('steel', box(0.035, 0.025, 0.13, (x, 0.075, z * 1.55), 0.004))]
    for z in (-0.62, 0.62): bed += [('cast', box(2.2, 0.3, 0.14, (0, -0.02, z), 0.02)), ('steel', box(2.1, 0.035, 0.05, (0, 0.145, z), 0.006))]
    return {'tool': tool, 'head': head, 'bed': bed}

def kit_press():
    """a four column hydraulic press for the gores; bed top at y .9"""
    frame = [('paint_dark', box(3.6, 0.55, 2.4, (0, 0.28, 0), 0.04))]
    for x in (-1.6, 1.6):
        for z in (-0.98, 0.98): frame += [('steel', cyl(0.11, 3.2, (x, 2.1, z), 'y', 28, 0.01)), ('paint_dark', cyl(0.18, 0.12, (x, 0.6, z), 'y', 28, 0.02)), ('dark', cyl(0.16, 0.14, (x, 3.78, z), 'y', 8, 0.015))]
    frame += [('paint_yellow', box(3.6, 0.6, 2.4, (0, 4.1, 0), 0.05)), ('dark', cyl(0.3, 0.5, (0, 4.6, 0), 'y', 36, 0.03))]
    for x in (-0.9, 0.9): frame += [('paint_grey', cyl(0.14, 0.4, (x, 4.55, 0), 'y', 28, 0.02)), ('dark', tube(0.03, [(x, 4.75, 0), (x * 0.6, 4.95, 0.3), (0, 4.8, 0.2)]))]
    frame += [('paint_yellow', box(3.7, 0.05, 0.05, (0, 0.52, z), 0.005)) for z in (-1.22, 1.22)]
    ram = [('paint_grey', box(3.0, 0.3, 1.9, (0, 0.6, 0), 0.04)), ('steel', cyl(0.22, 1.6, (0, 1.5, 0), 'y', 36, 0.02))]
    for x in (-0.9, 0.9): ram += [('steel', cyl(0.085, 1.6, (x, 1.5, 0), 'y', 24, 0.01))]
    return {'frame': frame, 'ram': ram}

def kit_spot():
    """C gun of a resistance spot welder; the electrodes meet at the origin along x"""
    g = [('copper', cyl(0.012, 0.09, (-0.052, 0, 0), 'x', 20, 0.004, 0.012)), ('copper', cyl(0.012, 0.09, (0.052, 0, 0), 'x', 20, 0.004, 0.012)),
         ('brass', cyl(0.022, 0.07, (-0.13, 0, 0), 'x', 24, 0.004)), ('brass', cyl(0.022, 0.07, (0.13, 0, 0), 'x', 24, 0.004)),
         ('paint_dark', box(0.11, 0.1, 0.09, (0.22, 0, 0), 0.02)), ('paint_orange', prism([(-0.2, -0.04), (-0.14, -0.04), (-0.14, -0.34), (0.2, -0.34), (0.2, -0.05), (0.27, -0.05), (0.27, -0.42), (-0.2, -0.42)], 0.06, (0, 0, 0), 0.012)),
         ('paint_orange', box(0.07, 0.07, 0.06, (-0.17, -0.02, 0), 0.01)), ('paint_grey', cyl(0.06, 0.2, (0.36, 0, 0), 'x', 28, 0.012)),
         ('dark', tube(0.024, [(0.3, -0.35, 0), (0.55, -0.42, 0.05), (0.75, -0.2, 0.25), (0.9, 0.5, 0.45)])), ('paint_blue', tube(0.009, [(-0.14, -0.04, 0.03), (-0.05, -0.2, 0.1), (0.4, -0.02, 0.09), (0.6, 0.4, 0.3)])),
         ('paint_red', tube(0.009, [(0.14, -0.03, 0.03), (0.2, -0.16, 0.11), (0.45, 0.04, 0.1), (0.65, 0.45, 0.32)]))]
    return {'gun': g}

def kit_test():
    """frame round a test tank 4.5 m radius: scaffold, fill pipe, gauges; tank itself is made in the browser"""
    P = []
    for a in [PI * 2 * k / 16 for k in range(16)]:
        P += [('paint_dark', box(0.5, 0.65, 0.4, (4.75 * math.cos(a), 0.33, 4.75 * math.sin(a)), 0.04, [('Y', -a)]))]
    for x in (-6.1, -5.0):
        for z in (-0.9, 0.9): P += [('paint_yellow', box(0.07, 7.2, 0.07, (x, 3.6, z), 0.006))]
    for y in (1.6, 3.2, 4.8, 6.4):
        P += [('dark', box(1.25, 0.05, 1.95, (-5.55, y, 0), 0.008)), ('paint_yellow', box(0.04, 0.04, 1.9, (-6.1, y + 1.0, 0), 0.005)), ('paint_yellow', box(1.1, 0.04, 0.04, (-5.55, y + 1.0, 0.92), 0.005))]
        P += [('steel', tube(0.02, [(-6.05, y - 1.55, -0.9), (-5.05, y - 0.05, -0.9)], 8, 2))]
    P += [('steel', tube(0.11, [(-7.5, 0.25, 1.8), (-5.4, 0.25, 1.8), (-4.8, 0.45, 1.6), (-4.35, 0.8, 1.3)], 16)), ('paint_blue', cyl(0.2, 0.3, (-6.2, 0.25, 1.8), 'x', 24, 0.02)), ('paint_red', lathe([(0.15, -0.015), (0.19, -0.015), (0.19, 0.015), (0.15, 0.015)], 24, (-6.2, 0.62, 1.8))), ('steel', cyl(0.025, 0.3, (-6.2, 0.47, 1.8), 'y', 12))]
    P += [('paint_white', lathe([(0, 0), (1.0, 0), (1.0, 3.4), (0.75, 3.8), (0, 3.9)], 40, (-9.5, 0.4, -1.5), closed=False)), ('dark', box(1.6, 0.4, 1.6, (-9.5, 0.2, -1.5), 0.03))]
    return {'all': P}

def kit_printer():
    """inside the build chamber of a powder bed machine: deck around a 0.32 x 0.32 build box at y = 0,
    gas nozzle and suction, window frame behind; recoater separate (moves along x)"""
    deck = []
    for sx, sz, x, z in ((0.24, 0.56, -0.28, 0), (0.24, 0.56, 0.28, 0), (0.32, 0.12, 0, -0.22), (0.32, 0.12, 0, 0.22)):
        deck += [('steel', box(sx, 0.025, sz, (x, -0.0125, z), 0.002))]
    deck += [('paint_dark', box(0.34, 0.07, 0.04, (0, 0.035, -0.20), 0.006))]
    deck += [('steel', box(0.3, 0.008, 0.012, (0, 0.022 + 0.012 * k, -0.176), 0.002)) for k in range(4)]   # gas slot vanes
    deck += [('steel', box(0.78, 0.2, 0.02, (0, 0.09, -0.40), 0.003)), ('dark', box(0.34, 0.13, 0.025, (0, 0.11, -0.39), 0.008)), ('window_dim', box(0.3, 0.09, 0.028, (0, 0.11, -0.388), 0.002))]
    deck += bolts([(x * 0.08, 0.001, z) for x in range(-4, 5) for z in (-0.27, 0.215) if abs(x) < 3], 0.006, 'y', 'steel')
    deck += bolts([(x, y, -0.388) for x in (-0.35, -0.22, 0.22, 0.35) for y in (0.03, 0.16)], 0.009, 'z', 'steel')
    for s in (-1, 1): deck += [('dark', tube(0.018, [(s * 0.33, 0.02, -0.36), (s * 0.36, 0.11, -0.35), (s * 0.43, 0.17, -0.33), (s * 0.52, 0.19, -0.33)])), ('lamp', box(0.012, 0.13, 0.008, (s * 0.26, 0.1, -0.387), 0.001))]
    rec = [('paint_grey', box(0.045, 0.06, 0.36, (0, 0.05, 0), 0.01)), ('dark', box(0.008, 0.022, 0.33, (0, 0.012, 0), 0.001)), ('steel', box(0.03, 0.03, 0.05, (0, 0.045, 0.2), 0.006)), ('steel', box(0.03, 0.03, 0.05, (0, 0.045, -0.2), 0.006))]
    rec += bolts([(0, 0.082, z) for z in (-0.12, -0.04, 0.04, 0.12)], 0.006, 'y', 'steel')
    return {'deck': deck, 'recoater': rec}

def kit_probe():
    """ultrasonic array probe with wedge, standing on y = 0; an x-ray tube head"""
    ut = [('ceramic_tan', prism([(-0.035, 0), (0.035, 0), (0.035, 0.018), (-0.035, 0.04)], 0.045, bev=0.003)), ('paint_dark', box(0.055, 0.025, 0.04, (-0.004, 0.043, 0), 0.006, [('Z', -0.3)])), ('dark', tube(0.008, [(0.0, 0.055, 0), (0.05, 0.11, 0.02), (0.15, 0.16, 0.08), (0.35, 0.3, 0.2)])),
          ('steel', cyl(0.012, 0.012, (-0.045, 0.012, 0), 'z', 16, 0.001)), ('rubber', cyl(0.012, 0.01, (-0.045, 0.012, 0.028), 'z', 16, 0.002)), ('rubber', cyl(0.012, 0.01, (-0.045, 0.012, -0.028), 'z', 16, 0.002))]
    xr = [('paint_white', cyl(0.14, 0.42, (0, 0, 0), 'x', 36, 0.04)), ('paint_dark', cyl(0.15, 0.06, (0.19, 0, 0), 'x', 36, 0.015)), ('paint_dark', cyl(0.15, 0.06, (-0.19, 0, 0), 'x', 36, 0.015)), ('steel', lathe([(0.03, 0), (0.05, 0), (0.075, 0.09), (0.03, 0.09)], 28, (0, -0.22, 0))), ('paint_yellow', box(0.08, 0.3, 0.05, (0, 0.24, 0), 0.01)), ('dark', tube(0.02, [(0.2, 0.05, 0), (0.45, 0.12, 0.05), (0.5, 0.6, 0.1)]))]
    return {'ut': ut, 'xray': xr}

KITS = {  # name: (builder, longest edge before subdividing, occlusion reach)
    'hall': (kit_hall, 1.1, 0.9), 'person': (kit_person, 0.07, 0.25), 'mill': (kit_mill, 0.1, 0.3),
    'tool': (kit_tool, 0.01, 0.01), 'rolls': (kit_rolls, 0.12, 0.45), 'weld': (kit_weld, 0.05, 0.12),
    'robot': (kit_robot, 0.065, 0.2), 'fsw': (kit_fsw, 0.09, 0.15), 'press': (kit_press, 0.22, 0.8),
    'spot': (kit_spot, 0.03, 0.1), 'test': (kit_test, 0.42, 0.8), 'printer': (kit_printer, 0.035, 0.07), 'probe': (kit_probe, 0.035, 0.04),
}

def main():
    blob = bytearray(); meta = {}
    for name, (make, L, reach) in KITS.items():
        parts = make(); meta[name] = {}
        for part, pieces in parts.items():
            bymat = {}
            for mat, bm in pieces:
                if name != 'tool': refine(bm, L)
                else: bmesh.ops.triangulate(bm, faces=bm.faces)
                bymat.setdefault(mat, []).append(bm)
            arrays = {m: split_flat(merge(v)) for m, v in bymat.items()}
            # occlusion is cast against the whole part (and the floor it stands on, for parts that stand)
            V, T = [], []
            for p, n, t in arrays.values():
                T += (t + len(V)).tolist(); V += p.tolist()
            if name in ('hall', 'person') or (name, part) in (('test', 'all'), ('press', 'frame'), ('rolls', 'frame'), ('rolls', 'deco'), ('robot', 'base')):
                k = len(V); V += [(-30, -0.003, -30), (30, -0.003, -30), (30, -0.003, 30), (-30, -0.003, 30)]; T += [[k, k + 2, k + 1], [k, k + 3, k + 2]]
            tree = BVHTree.FromPolygons(V, T)
            out = []
            for mat, (p, n, t) in arrays.items():
                ao = bake_ao(tree, p, n, reach, 32)
                # chunks of at most 65535 vertices for 16 bit indices
                start = 0
                while start < len(t):
                    remap, idx, order = {}, [], []
                    while start < len(t) and len(order) < 65530:
                        for v in t[start]:
                            v = int(v)
                            if v not in remap: remap[v] = len(order); order.append(v)
                            idx.append(remap[v])
                        start += 1
                    P = p[order]; lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; s = max(float((hi - lo).max()) / 2, 1e-5)
                    q = np.round((P - c) / s * 32767).astype('<i2')
                    na = np.concatenate([np.round(n[order] * 127).astype(np.int8), np.clip(np.round(ao[order] * 255), 0, 255).astype(np.uint8).astype(np.int8)[:, None]], 1)
                    while len(blob) % 4: blob.append(0)
                    o = len(blob); blob += q.tobytes()
                    while len(blob) % 4: blob.append(0)
                    o2 = len(blob); blob += na.tobytes()
                    o3 = len(blob); blob += np.array(idx, '<u2').tobytes()
                    out.append({'mat': mat, 'p': o, 'n': o2, 'i': o3, 'nv': len(order), 'ni': len(idx), 'c': [round(float(x), 5) for x in c], 's': round(s, 6)})
            meta[name][part] = out
            print(name, part, sum(o['nv'] for o in out), 'verts', sum(o['ni'] for o in out) // 3, 'tris', flush=True)
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, 'make_models.bin'), 'wb').write(bytes(blob))
    json.dump(meta, open(os.path.join(OUT, 'make_models.json'), 'w'), separators=(',', ':'))
    print('bytes', len(blob))

main()
