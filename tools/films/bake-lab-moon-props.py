#!/usr/bin/env python3
"""SKY-227: the models on the Lab's Moon: an Apollo-style pressure suit (rigid parts hung on the walker's joints) and
six fractured boulders with two levels of detail. Modelled here with Blender (bpy), ambient light reaching each vertex
computed by ray casting; nothing is scanned from a real object.
Writes assets/films/data/hd/lab-moon-props.bin : uint32 header length, JSON header, then for each mesh
positions int16x3 (times header scale), pad, normals int8x3 + material int8, colour rgb + occlusion uint8x4, indices.
Materials: 0 cloth, 1 bare metal, 2 gold visor, 3 dark rubber, 4 rock.
Run: python tools/films/bake-lab-moon-props.py   (bpy, numpy)
"""
import gzip, json, math, os, random, struct
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "films", "data", "hd", "lab-moon-props.bin")
V = Vector
CLOTH, METAL, VISOR, RUBBER, ROCK = range(5)
WHITE = (0.80, 0.79, 0.76); GREY = (0.34, 0.34, 0.35); STEEL = (0.55, 0.56, 0.58); DARK = (0.055, 0.055, 0.06)
RED = (0.45, 0.02, 0.015); BLUE = (0.03, 0.09, 0.35); ANOD = (0.02, 0.10, 0.30); TAN = (0.50, 0.46, 0.38)

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def obj_from(bm, name="o"):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o

def apply_mods(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me
    return o

def arrays(o):
    me = o.data; me.calc_loop_triangles()
    p = np.array([v.co for v in me.vertices], np.float32)
    n = np.array([v.normal for v in me.vertices], np.float32)
    t = np.array([tri.vertices for tri in me.loop_triangles], np.int32)
    return p, n, t

# ---------------------------------------------------------------- primitives
def box(c, size, r, rot=None, seg=3):
    """a box with rounded edges"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = V((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=seg, affect="EDGES", profile=0.5)
    M = Matrix.Translation(V(c)) @ (rot or Matrix.Identity(4))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    bm.normal_update()
    return obj_from(bm)

def ball(c, radii, sub=4, cut=None):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    for v in bm.verts: v.co = V((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2])) + V(c)
    bm.normal_update()
    return obj_from(bm)

def tube(path, radii, seg=28, caps=True):
    """rings along a polyline; radii per point (or (rx, rz) pairs)"""
    pts = [V(p) for p in path]
    bm = bmesh.new(); rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = d.orthogonal().normalized() if abs(d.z) > 0.9 else d.cross(V((0, 0, 1))).normalized()
        b = d.cross(a).normalized()
        r = radii[i]; rx, rz = r if isinstance(r, (tuple, list)) else (r, r)
        rings.append([bm.verts.new(p + a * math.cos(t) * rx + b * math.sin(t) * rz) for t in (2 * math.pi * k / seg for k in range(seg))])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((r0[k], r0[(k + 1) % seg], r1[(k + 1) % seg], r1[k]))
    if caps:
        bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    return obj_from(bm)

def torus(c, R, r, axis=(0, 1, 0), seg=40, sides=10, squash=1.0):
    ax = V(axis).normalized(); a = ax.orthogonal().normalized(); b = ax.cross(a)
    bm = bmesh.new(); rings = []
    for i in range(seg):
        t = 2 * math.pi * i / seg; d = a * math.cos(t) + b * math.sin(t) * squash
        rings.append([bm.verts.new(V(c) + d * R + (d.normalized() * math.cos(u) + ax * math.sin(u)) * r) for u in (2 * math.pi * k / sides for k in range(sides))])
    for i in range(seg):
        r0, r1 = rings[i], rings[(i + 1) % seg]
        for k in range(sides):
            bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    return obj_from(bm)

def join(objs):
    bm = bmesh.new()
    for o in objs:
        bm.from_mesh(o.data); bpy.data.objects.remove(o)
    return obj_from(bm)

def soft(objs, tris, folds=(), voxel=0.008, seed=0, rough=0.0022):
    """fuse shapes into one fabric skin, then wrinkle it: folds = [(centre, axis, half-length, depth, wavelength)]"""
    o = join(objs)
    m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel
    apply_mods(o)
    m = o.modifiers.new("s", "SMOOTH"); m.iterations = 6; m.factor = 0.5
    apply_mods(o)
    me = o.data
    nrm = [v.normal.copy() for v in me.vertices]
    for v, n in zip(me.vertices, nrm):
        p = v.co; d = 0.0
        for (c, ax, half, depth, wave) in folds:
            c, ax = V(c), V(ax).normalized()
            q = p - c; s = q.dot(ax); side = q - ax * s
            if abs(s) > half or side.length > 0.19: continue
            w = (1 - (s / half) ** 2) ** 2
            warp = noise.noise(p * 14 + V((seed, 0, 0))) * 2.6 + noise.noise(p * 31) * 1.1
            x = math.sin(s * 2 * math.pi / wave + warp)
            d += w * depth * (abs(x) ** 0.6 * (1 if x > 0 else -1)) * (0.6 + 0.8 * noise.noise(p * 9 + V((0, seed, 0))) + 0.4)
        d += noise.fractal(p * 16 + V((seed, seed, 0)), 0.8, 2.0, 3) * rough
        v.co = p + n * d
    me.update()
    n_now = sum(len(f.vertices) - 2 for f in me.polygons)
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1.0, tris / n_now)
    apply_mods(o)
    return o

# ---------------------------------------------------------------- occlusion and packing
def occlusion(pieces, rays=40, reach=0.35, ground=None):
    """pieces: list of (p, n, t); returns per-piece light reaching each vertex"""
    base = 0; P = []; T = []
    for p, n, t in pieces:
        P += [V(x) for x in p]; T += [[int(a) + base for a in f] for f in t]; base += len(p)
    bvh = BVHTree.FromPolygons(P, T)
    dirs = []
    for i in range(rays):
        r = math.sqrt((i + 0.5) / rays); a = i * 2.39996
        dirs.append((r * math.cos(a), r * math.sin(a), math.sqrt(max(0, 1 - r * r))))
    out = []
    for p, n, t in pieces:
        ao = np.ones(len(p), np.float32)
        for i in range(len(p)):
            N = V(n[i]).normalized(); a = N.orthogonal().normalized(); b = N.cross(a)
            o = V(p[i]) + N * 0.004; hit = 0.0
            for (x, y, z) in dirs:
                h = bvh.ray_cast(o, a * x + b * y + N * z, reach)
                if h[0] is not None: hit += 1.0 - 0.6 * h[3] / reach
            ao[i] = max(0.0, 1 - hit / rays)
        out.append(ao)
    return out

HEAD, BLOBS = [], []
def add(name, parts, scale):
    """parts: list of (object, material, colour or colour(p))"""
    P, N, T, C, M = [], [], [], [], []; base = 0
    for o, mat, col in parts:
        if mat in (METAL, RUBBER) or True:
            for f in o.data.polygons: f.use_smooth = True
        p, n, t = arrays(o)
        P.append(p); N.append(n); T.append(t + base); base += len(p)
        C.append(np.array([col(x) if callable(col) else col for x in p], np.float32))
        M.append(np.full(len(p), mat, np.int8))
        bpy.data.objects.remove(o)
    return dict(name=name, p=np.concatenate(P), n=np.concatenate(N), t=np.concatenate(T), c=np.concatenate(C), m=np.concatenate(M), scale=scale)

def pack(meshes, out=None):
    blob = bytearray(); head = []
    for m in meshes:
        n = len(m["p"]); e = dict(name=m["name"], n=n, ni=int(m["t"].size), scale=m["scale"] / 32767, off=len(blob))
        pos = np.zeros((n, 4), np.int16); pos[:, :3] = np.clip(np.round(m["p"] / m["scale"] * 32767), -32767, 32767)
        nrm = np.zeros((n, 4), np.int8); nrm[:, :3] = np.round(m["n"] / np.maximum(np.linalg.norm(m["n"], axis=1, keepdims=True), 1e-9) * 127); nrm[:, 3] = m["m"]
        col = np.zeros((n, 4), np.uint8); col[:, :3] = np.clip(np.sqrt(m["c"]) * 255, 0, 255); col[:, 3] = np.clip(m["ao"] * 255, 0, 255)
        blob += pos.tobytes() + nrm.tobytes() + col.tobytes()
        assert n < 65536
        blob += m["t"].astype(np.uint16).tobytes()
        while len(blob) % 4: blob += b"\0"
        head.append(e)
    j = json.dumps(head).encode()
    j += b" " * (-len(j) % 4)
    out = out or OUT
    with open(out, "wb") as f:
        f.write(gzip.compress(struct.pack("<I", len(j)) + j + bytes(blob), 9, mtime=0))
    print(os.path.basename(out), os.path.getsize(out), {m["name"]: m["t"].size // 3 for m in meshes})

# ---------------------------------------------------------------- the suit (y up, +z forward; joints as in ground.js)
def suit():
    parts = {}
    # hips and waist
    s = soft([ball((0, 0.015, 0), (0.185, 0.135, 0.14)), tube([(0, -0.02, 0), (0, 0.16, 0.0)], [(0.17, 0.125), (0.175, 0.13)]),
              ball((-0.12, -0.03, 0), (0.1, 0.11, 0.11)), ball((0.12, -0.03, 0), (0.1, 0.11, 0.11))], 2600,
             folds=[((0, 0.07, 0), (0, 1, 0), 0.09, 0.008, 0.045)], seed=1)
    parts["pelvis"] = [(s, CLOTH, WHITE), (torus((0, 0.115, 0), 0.172, 0.012, squash=0.76), CLOTH, GREY)]

    # torso: fabric trunk, life-support pack, chest control unit, hoses
    s = soft([tube([(0, 0.08, 0), (0, 0.22, 0.008), (0, 0.38, 0.012), (0, 0.47, 0.0), (0, 0.535, -0.01)], [(0.17, 0.128), (0.19, 0.142), (0.225, 0.155), (0.215, 0.14), (0.13, 0.11)]),
              ball((-0.215, 0.41, 0.0), (0.095, 0.09, 0.095)), ball((0.215, 0.41, 0.0), (0.095, 0.09, 0.095))], 6500,
             folds=[((0, 0.15, 0.02), (0, 1, 0), 0.11, 0.007, 0.05), ((-0.2, 0.38, 0.03), (1, -1, 0), 0.09, 0.006, 0.035), ((0.2, 0.38, 0.03), (-1, -1, 0), 0.09, 0.006, 0.035)], seed=2)
    T = [(s, CLOTH, WHITE)]
    T.append((box((0, 0.30, -0.255), (0.44, 0.56, 0.215), 0.045, seg=4), CLOTH, (0.76, 0.75, 0.72)))     # PLSS cover
    T.append((box((0, 0.645, -0.245), (0.33, 0.13, 0.17), 0.03), CLOTH, (0.72, 0.71, 0.68)))             # oxygen purge system
    for x in (-0.1, 0.1):
        T.append((box((x, 0.30, -0.368), (0.012, 0.5, 0.012), 0.004), CLOTH, TAN))
    for y in (0.10, 0.31, 0.50):
        T.append((box((0, y, -0.366), (0.40, 0.022, 0.012), 0.004), CLOTH, TAN))
    T.append((box((-0.13, 0.19, -0.372), (0.10, 0.09, 0.022), 0.008), METAL, STEEL))
    T.append((tube([(0.14, 0.70, -0.27), (0.142, 0.98, -0.28)], [0.007, 0.004], 8), METAL, STEEL))        # antenna
    T.append((ball((0.142, 0.985, -0.28), (0.012, 0.012, 0.012), 2), METAL, STEEL))
    T.append((box((0, 0.285, 0.185), (0.225, 0.165, 0.085), 0.016), METAL, (0.42, 0.43, 0.44)))          # remote control unit
    T.append((box((0, 0.30, 0.231), (0.17, 0.09, 0.008), 0.003), RUBBER, DARK))
    for x in (-0.07, -0.02, 0.035):
        T.append((tube([(x, 0.355, 0.228), (x, 0.355, 0.248)], [0.012, 0.010], 12), METAL, STEEL))
    T.append((box((0.07, 0.355, 0.232), (0.035, 0.022, 0.012), 0.004), METAL, RED))
    T.append((box((0, 0.165, 0.175), (0.11, 0.085, 0.06), 0.012), CLOTH, TAN))                           # camera bracket
    T.append((box((0, 0.165, 0.222), (0.085, 0.085, 0.05), 0.008), METAL, (0.12, 0.12, 0.12)))           # Hasselblad body
    T.append((tube([(0, 0.165, 0.245), (0, 0.165, 0.29)], [0.028, 0.03], 18), RUBBER, DARK))
    for side, col in ((-1, BLUE), (1, RED)):
        T.append((tube([(side * 0.10, 0.20, 0.135), (side * 0.155, 0.19, 0.17), (side * 0.215, 0.22, 0.10), (side * 0.235, 0.24, -0.03), (side * 0.21, 0.22, -0.16)], [0.026] * 5, 14), CLOTH, (0.66, 0.65, 0.62)))
        T.append((torus((side * 0.10, 0.20, 0.14), 0.024, 0.011, axis=(side * 0.6, 0, 1), seg=20), METAL, col))
        T.append((tube([(side * 0.13, 0.53, -0.14), (side * 0.155, 0.53, 0.04), (side * 0.14, 0.42, 0.145), (side * 0.11, 0.33, 0.165)], [(0.028, 0.008)] * 4, 8), CLOTH, TAN))   # harness straps
    # flag patch on the left shoulder
    for i in range(5):
        T.append((box((0.2, 0.468 - i * 0.012, 0.11 - i * 0.002), (0.075, 0.0065, 0.008), 0.002, Matrix.Rotation(0.55, 4, "Y")), CLOTH, RED if i % 2 == 0 else WHITE))
    T.append((box((0.184, 0.461, 0.123), (0.032, 0.026, 0.008), 0.002, Matrix.Rotation(0.55, 4, "Y")), CLOTH, BLUE))
    parts["torso"] = T

    # helmet: neck ring, clear bubble hidden by the outer visor assembly
    H = [(torus((0, -0.135, 0), 0.15, 0.022, seg=48), METAL, STEEL), (torus((0, -0.112, 0), 0.146, 0.01, seg=48), METAL, ANOD)]
    shell = ball((0, 0.01, -0.004), (0.180, 0.188, 0.186), 5)
    bm = bmesh.new(); bm.from_mesh(shell.data)
    # open the face: what looks forward becomes the visor
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if (lambda c: (c.x / 0.155) ** 2 + ((c.y - 0.012) / 0.128) ** 2 < 1 and c.z > 0.05)(f.calc_center_median())], context="FACES")
    bm.normal_update(); bm.to_mesh(shell.data); bm.free()
    H.append((shell, CLOTH, (0.83, 0.82, 0.80)))
    vis = ball((0, 0.01, -0.004), (0.174, 0.182, 0.181), 5)
    H.append((vis, VISOR, (0.80, 0.52, 0.16)))
    rim = [(math.cos(t) * 0.156, 0.012 + math.sin(t) * 0.129) for t in (2 * math.pi * k / 48 for k in range(49))]
    H.append((tube([(x, y, -0.004 + 0.185 * math.sqrt(max(0.02, 1 - (x / 0.180) ** 2 - ((y - 0.01) / 0.188) ** 2))) for x, y in rim], [0.011] * 49, 8, False), CLOTH, (0.7, 0.69, 0.66)))
    H.append((box((0, 0.155, 0.075), (0.20, 0.03, 0.13), 0.012, Matrix.Rotation(0.42, 4, "X")), CLOTH, (0.78, 0.77, 0.75)))   # sun shade
    for x in (-0.178, 0.178):
        H.append((tube([(x * 0.93, 0.01, 0.01), (x * 1.05, 0.01, 0.01)], [0.035, 0.03], 16), METAL, STEEL))
    H.append((box((0.10, 0.168, -0.02), (0.05, 0.035, 0.07), 0.01), METAL, (0.3, 0.3, 0.32)))
    parts["head"] = H

    for side, tag in ((-1, "L"), (1, "R")):
        # thigh: hip at the origin, knee at y = -0.43
        s = soft([tube([(0, 0.02, 0), (side * -0.005, -0.12, 0.004), (0, -0.28, 0.0), (0, -0.445, 0.0)], [0.112, 0.103, 0.088, 0.083]), ball((0, -0.43, 0), (0.085, 0.085, 0.085))], 2600,
                 folds=[((0, -0.06, 0), (0, 1, 0), 0.10, 0.008, 0.048), ((0, -0.37, 0), (0, 1, 0), 0.10, 0.008, 0.038)], seed=3 + side)
        Th = [(s, CLOTH, WHITE), (box((side * 0.078, -0.23, 0.015), (0.045, 0.15, 0.11), 0.018), CLOTH, (0.74, 0.73, 0.70))]
        if side > 0: Th.append((torus((0, -0.17, 0), 0.098, 0.011, squash=1.0), CLOTH, RED))
        parts["thigh" + tag] = Th
        # shin with the overshoe boot: ankle at y = -0.40, sole at -0.485
        s = soft([tube([(0, 0.02, 0), (0, -0.14, -0.008), (0, -0.28, 0.0), (0, -0.37, 0.0)], [0.083, 0.082, 0.07, 0.076]), ball((0, 0.0, 0), (0.083, 0.085, 0.083))], 2000,
                 folds=[((0, -0.02, 0), (0, 1, 0), 0.10, 0.009, 0.036), ((0, -0.32, 0), (0, 1, 0), 0.08, 0.007, 0.03)], seed=5 + side)
        b = soft([box((0, -0.425, 0.052), (0.155, 0.095, 0.30), 0.045), tube([(0, -0.34, -0.005), (0, -0.43, 0.0)], [0.082, 0.086])], 1500,
                 folds=[((0, -0.4, 0.05), (0, 0.4, 1), 0.07, 0.004, 0.028)], voxel=0.007, seed=7)
        Sh = [(s, CLOTH, WHITE), (b, CLOTH, (0.62, 0.61, 0.58)), (box((0, -0.473, 0.055), (0.165, 0.028, 0.318), 0.012), RUBBER, (0.10, 0.10, 0.105))]
        for i in range(9):
            Sh.append((box((0, -0.488, -0.075 + i * 0.032), (0.15, 0.008, 0.013), 0.002, seg=1), RUBBER, (0.08, 0.08, 0.085)))
        parts["shin" + tag] = Sh
        # upper arm: shoulder at the origin, elbow at (side*0.03, -0.30)
        s = soft([tube([(0, 0.01, 0), (side * 0.018, -0.14, 0), (side * 0.03, -0.30, 0)], [0.085, 0.074, 0.066]), ball((side * 0.03, -0.30, 0), (0.068, 0.068, 0.068))], 1800,
                 folds=[((side * 0.005, -0.06, 0), (side * 0.1, -1, 0), 0.07, 0.007, 0.03), ((side * 0.027, -0.26, 0), (side * 0.1, -1, 0), 0.09, 0.007, 0.03)], seed=9 + side)
        Up = [(s, CLOTH, WHITE)]
        if side > 0: Up.append((torus((side * 0.015, -0.12, 0), 0.077, 0.012, axis=(side * 0.13, -1, 0)), CLOTH, RED))
        parts["upper" + tag] = Up
        # forearm, wrist ring and pressure glove, a little bent forward
        s = soft([tube([(0, 0.0, 0), (0, -0.11, 0.035), (0, -0.205, 0.068)], [0.066, 0.062, 0.052]), ball((0, 0, 0), (0.067, 0.067, 0.067))], 1400,
                 folds=[((0, -0.02, 0.005), (0, -1, 0.3), 0.08, 0.008, 0.03)], seed=11 + side)
        Fo = [(s, CLOTH, WHITE), (torus((0, -0.21, 0.07), 0.048, 0.012, axis=(0, -1, 0.33)), METAL, ANOD if side < 0 else (0.40, 0.03, 0.02))]
        hand = [box((0, -0.262, 0.085), (0.062, 0.085, 0.085), 0.026), tube([(-side * 0.034, -0.245, 0.095), (-side * 0.052, -0.275, 0.125), (-side * 0.046, -0.295, 0.135)], [0.019, 0.017, 0.015], 12)]
        for i in range(4):
            z = 0.055 + i * 0.022
            hand.append(tube([(0, -0.295, z), (-side * 0.006, -0.335, z + 0.008), (-side * 0.022, -0.352, z + 0.008)], [0.013, 0.012, 0.011], 10))
        g = soft(hand, 1100, voxel=0.0045, rough=0.0007, seed=13)
        Fo.append((g, CLOTH, lambda p: (0.10, 0.11, 0.14) if p[1] < -0.318 else (0.55, 0.54, 0.52)))
        Fo.append((tube([(side * 0.03, -0.15, 0.062), (side * 0.034, -0.19, 0.075)], [0.022, 0.022], 12), METAL, (0.1, 0.1, 0.1)))  # wrist mirror and checklist
        parts["fore" + tag] = Fo

    meshes = [add(k, v, 1.2) for k, v in parts.items()]
    for m in meshes:
        ao, = occlusion([(m["p"], m["n"], m["t"])], 36, 0.22)
        m["ao"] = 0.25 + 0.75 * ao
    return meshes

# ---------------------------------------------------------------- boulders
def boulder(i):
    rnd = random.Random(40 + i)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1.0)
    squash = V((1, rnd.uniform(0.55, 0.8), rnd.uniform(0.7, 1.0)))
    # fracture faces: whatever sticks out past a plane is shaved onto it
    planes = []
    for k in range(rnd.randint(11, 17)):
        n = V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        planes.append((n, rnd.uniform(0.55, 0.92)))
    off = V((i * 7.3, i * 1.7, i * 4.1))
    for v in bm.verts:
        p = v.co.copy()
        p *= 1 + 0.30 * noise.fractal(p * 1.1 + off, 1.0, 2.0, 4)
        for n, d in planes:
            e = p.dot(n) - d
            if e > 0: p -= n * (e * 0.96)
        u = p.normalized()
        ridge = 1 - abs(noise.noise(p * 3.1 + off))
        p += u * (0.055 * (ridge ** 3 - 0.4) + 0.045 * noise.fractal(p * 5 + off, 0.9, 2.1, 5) + 0.012 * noise.fractal(p * 17 + off, 0.7, 2.0, 3))
        pit = noise.noise(p * 8.5 + off)                       # vesicles and small impact pits
        if pit > 0.52: p -= u * (pit - 0.52) * 0.09
        v.co = V((p.x * squash.x, p.y * squash.y, p.z * squash.z))
    bm.normal_update()
    hi = obj_from(bm)
    p, n, t = arrays(hi)
    bvh = BVHTree.FromPolygons([V(x) for x in p], [list(map(int, f)) for f in t])
    lows = []
    for lod, tris in ((0, 4200), (1, 360)):
        o = hi.copy(); o.data = hi.data.copy(); bpy.context.scene.collection.objects.link(o)
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = tris / len(t)
        apply_mods(o)
        for f in o.data.polygons: f.use_smooth = True
        mesh = add("rock%d_%d" % (i, lod), [(o, ROCK, (0.5, 0.5, 0.5))], 1.9)
        # normals of the fine surface, at the coarse vertices
        for k in range(len(mesh["p"])):
            loc, nor, idx, dist = bvh.find_nearest(V(mesh["p"][k]))
            f = t[idx]
            w = np.array([1 / (np.linalg.norm(p[j] - mesh["p"][k]) + 1e-4) for j in f]); w /= w.sum()
            a = sum(w[j] * n[f[j]] for j in range(3))
            mesh["n"][k] = 0.75 * a / np.linalg.norm(a) + 0.25 * mesh["n"][k]
        ao, = occlusion([(mesh["p"], mesh["n"], mesh["t"])], 36, 0.8)
        mesh["ao"] = 0.2 + 0.8 * ao
        lows.append(mesh)
    bpy.data.objects.remove(hi)
    return lows

def main():
    clear()
    meshes = suit()
    for i in range(6):
        meshes += boulder(i)
    pack(meshes)

if __name__ == "__main__":
    main()
