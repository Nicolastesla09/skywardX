"""Rocks, the Chicxulub asteroid and shell fragments of a broken planet for the Earth film (assets/films/fx-earth.js).

Run with the bpy module or with Blender:
    python tools/blender/earth_models.py [outdir]        (pip bpy 5.x)
    blender -b -P tools/blender/earth_models.py -- [outdir]
Needs numpy (ships with bpy). If Pillow is found in any python on PATH (python3), textures are written as WebP.

Each rock is sculpted in code from a fine icosphere (fractal noise, faceted breaks, craters, grooves), decimated, and the
fine form is baked with Cycles into an object-space normal map and an ambient-occlusion map. Fragments are built as
pieces of a hollow shell: dark crust outside, hot mantle inside and on the broken sides. All of it is our own work.

File earth-models.bin, described by earth-models.json: for each mesh, at its offsets:
    position int16 x3 (times "scale"), normal int8 x3 + 1 spare, uv uint16 x2 (0..1), index uint16.
"""
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile

import bpy
import bmesh  # only importable after bpy when bpy is a module
import numpy as np

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = ARGS[0] if ARGS else os.path.normpath(os.path.join(HERE, "..", "..", "assets", "films", "data"))
TMP = tempfile.mkdtemp(prefix="earthmodels-")


# ---------- noise (numpy) ----------
def _hash(ix, iy, iz, seed):
    h = (ix * 374761393 + iy * 668265263 + iz * 1442695041 + seed * 2246822519) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFF) / 16777215.0


def vnoise(p, seed):
    """value noise in -1..1 for an (n,3) array"""
    f = np.floor(p).astype(np.int64)
    t = p - f
    t = t * t * (3 - 2 * t)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (t[:, 0] if dx else 1 - t[:, 0]) * (t[:, 1] if dy else 1 - t[:, 1]) * (t[:, 2] if dz else 1 - t[:, 2])
                out = out + w * _hash(f[:, 0] + dx, f[:, 1] + dy, f[:, 2] + dz, seed)
    return out * 2 - 1


def fbm(p, seed, octaves, gain=0.5, ridged=False):
    a, s, amp = 0, 0, 1.0
    for k in range(octaves):
        n = vnoise(p * (2.03 ** k) + 11.7 * k, seed + k)
        if ridged:
            n = (1 - np.abs(n)) ** 2
        a = a + amp * n
        s += amp
        amp *= gain
    return a / s


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def sculpt(d, seed, stretch, facets, craters, rough):
    """radius of the rock in each direction d (n,3) -> positions (n,3)"""
    rng = np.random.default_rng(seed)
    warp = d + 0.30 * np.stack([fbm(d * 1.7, seed + 40 + i, 3) for i in range(3)], 1)
    r = 1.0 + 0.46 * fbm(warp * 1.25, seed, 3)
    # faces where pieces broke off
    for _ in range(facets):
        n = unit(rng.normal(size=3))
        h = rng.uniform(0.66, 0.90)
        c = d @ n
        cut = h / np.maximum(c, 1e-3)
        cut = cut + 0.035 * fbm(d * 6.0, seed + 71, 3)
        k = np.clip(0.5 + 0.5 * (r - cut) / 0.05, 0, 1)
        r = r * (1 - k) + cut * k - 0.05 * k * (1 - k)
    # craters of several sizes, with raised rims
    for i in range(craters):
        n = unit(rng.normal(size=3))
        size = 0.06 + 0.42 * rng.random() ** 2.4
        a = np.arccos(np.clip(d @ n, -1, 1)) / size * (1 + 0.12 * fbm(d * 7.0, seed + 90, 2))
        bowl = np.where(a < 1, (a * a - 1), 0)
        rim = np.exp(-((a - 1.05) / 0.22) ** 2)
        r = r + size * (0.20 * bowl + 0.055 * rim)
    r = r + rough * (0.085 * (fbm(warp * 3.4, seed + 7, 4, 0.55, True) - 0.45) + 0.040 * fbm(d * 9.0, seed + 13, 3))
    r = r + rough * 0.016 * fbm(d * 27.0, seed + 23, 3)
    # sharp little pits and boulders
    b = fbm(d * 13.0, seed + 29, 2)
    r = r + rough * 0.035 * np.clip(b - 0.38, 0, 1) - rough * 0.03 * np.clip(-b - 0.45, 0, 1)
    return d * r[:, None] * np.asarray(stretch)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def icosphere(subdiv):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    me = bpy.data.meshes.new("ico")
    bm.to_mesh(me)
    bm.free()
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", co)
    return me, unit(co.reshape(-1, 3).astype(np.float64))


def add_object(name, me):
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def select(*objs, active=None):
    for o in bpy.context.scene.collection.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def make_rock(name, seed, tris, stretch, facets, craters, rough):
    me, d = icosphere(8 if tris > 2000 else 7)
    pos = sculpt(d, seed, stretch, facets, craters, rough)
    pos -= pos.mean(0)
    pos /= np.percentile(np.linalg.norm(pos, axis=1), 96)
    me.vertices.foreach_set("co", pos.astype(np.float32).ravel())
    me.update()
    hi = add_object(name + "_hi", me)
    for p in me.polygons:
        p.use_smooth = True
    low = add_object(name, me.copy())
    select(low)
    mod = low.modifiers.new("dec", "DECIMATE")
    mod.ratio = tris / len(low.data.polygons)
    bpy.ops.object.modifier_apply(modifier="dec")
    for p in low.data.polygons:
        p.use_smooth = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.008)
    bpy.ops.object.mode_set(mode="OBJECT")
    return hi, low


def new_image(name, size, colour):
    img = bpy.data.images.new(name, size, size, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.generated_color = colour
    return img


def bake(hi, low, images):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 2
    if scene.world is None:
        scene.world = bpy.data.worlds.new("w")
    scene.world.light_settings.distance = 0.45
    mat = bpy.data.materials.new(low.name)
    mat.use_nodes = True
    node = mat.node_tree.nodes.new("ShaderNodeTexImage")
    mat.node_tree.nodes.active = node
    low.data.materials.clear()
    low.data.materials.append(mat)
    b = scene.render.bake
    b.use_selected_to_active = True
    b.cage_extrusion = 0.09
    b.max_ray_distance = 0.25
    b.margin = 4
    b.use_clear = False
    for kind, img in images:
        node.image = img
        select(hi, low, active=low)
        if kind == "NORMAL":
            scene.cycles.samples = 4
            bpy.ops.object.bake(type="NORMAL", normal_space="OBJECT", use_clear=False, margin=4,
                                use_selected_to_active=True, cage_extrusion=0.09, max_ray_distance=0.25)
        else:
            scene.cycles.samples = 24
            bpy.ops.object.bake(type="AO", use_clear=False, margin=4,
                                use_selected_to_active=True, cage_extrusion=0.09, max_ray_distance=0.25)


def save(img, name, size=None, quality=88):
    png = os.path.join(TMP, name + ".png")
    img.filepath_raw = png
    img.file_format = "PNG"
    img.save()
    webp = os.path.join(OUT, name + ".webp")
    code = ("from PIL import Image; import sys; im = Image.open(sys.argv[1]).convert(sys.argv[5]);"
            "s = int(sys.argv[3]); im = im.resize((s, s), Image.LANCZOS) if s else im;"
            "im.save(sys.argv[2], 'WEBP', quality=int(sys.argv[4]), method=6)")
    py = shutil.which("python3") or "python3"
    mode = "L" if name.endswith("ao") else "RGB"
    subprocess.run([py, "-I", "-c", code, png, webp, str(size or 0), str(quality), mode], check=True)


# ---------- export ----------
class Pack:
    def __init__(self):
        self.data = bytearray()
        self.meshes = []

    def _put(self, arr):
        while len(self.data) % 4:
            self.data.append(0)
        off = len(self.data)
        self.data += arr.tobytes()
        return off

    def add(self, name, pos, nor, uv, idx, **extra):
        scale = float(np.abs(pos).max()) / 32000.0
        n4 = np.zeros((len(pos), 4), np.int8)
        n4[:, :3] = np.round(nor * 127)
        m = dict(name=name, verts=int(len(pos)), indices=int(len(idx)), scale=scale,
                 pos=self._put(np.round(pos / scale).astype(np.int16)),
                 nor=self._put(n4),
                 uv=self._put(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)),
                 idx=self._put(idx.astype(np.uint16)), **extra)
        self.meshes.append(m)
        print(name, "triangles", len(idx) // 3, "vertices", len(pos))

    def write(self):
        with open(os.path.join(OUT, "earth-models.bin"), "wb") as f:
            f.write(self.data)
        with open(os.path.join(OUT, "earth-models.json"), "w") as f:
            json.dump(dict(meshes=self.meshes), f, separators=(",", ":"))


def arrays(low, rect):
    """split vertices at UV seams; rect = (u0, v0, size) of this rock inside the atlas"""
    me = low.data
    me.calc_loop_triangles()
    uvs = me.uv_layers.active.data
    normals = me.corner_normals
    seen, pos, nor, uv, idx = {}, [], [], [], []
    for tri in me.loop_triangles:
        for li in tri.loops:
            v = me.loops[li].vertex_index
            u = uvs[li].uv
            key = (v, round(u.x, 5), round(u.y, 5))
            if key not in seen:
                seen[key] = len(pos)
                pos.append(tuple(me.vertices[v].co))
                nor.append(tuple(normals[li].vector))
                uv.append((rect[0] + u.x * rect[2], rect[1] + u.y * rect[2]))
            idx.append(seen[key])
    return np.array(pos), np.array(nor), np.array(uv), np.array(idx)


def rocks(pack):
    specs = [  # seed, triangles, stretch, facets, craters, roughness
        (101, 1300, (1.15, 0.92, 0.82), 7, 14, 1.0),
        (202, 1100, (1.45, 0.86, 0.74), 9, 7, 1.15),
        (303, 1200, (1.00, 1.00, 0.90), 3, 30, 0.8),
        (404, 900, (1.20, 1.05, 0.62), 12, 6, 1.25),
    ]
    clear()
    normal = new_image("rocks_n", 1024, (0.5, 0.5, 1, 1))
    ao = new_image("rocks_ao", 1024, (1, 1, 1, 1))
    for i, (seed, tris, stretch, facets, craters, rough) in enumerate(specs):
        hi, low = make_rock("rock%d" % i, seed, tris, stretch, facets, craters, rough)
        # pack this rock's islands into its quarter of the atlas before baking
        rect = ((i % 2) * 0.5 + 0.002, (i // 2) * 0.5 + 0.002, 0.496)
        layer = low.data.uv_layers.active.data
        own = [tuple(d.uv) for d in layer]
        for d, (u, v) in zip(layer, own):
            d.uv = (rect[0] + u * rect[2], rect[1] + v * rect[2])
        bake(hi, low, [("NORMAL", normal), ("AO", ao)])
        pack.add("rock%d" % i, *arrays(low, (0, 0, 1)), tex="rocks")
        bpy.data.objects.remove(hi)
        bpy.data.objects.remove(low)
    save(normal, "earth-rocks-n", quality=86)
    save(ao, "earth-rocks-ao", size=512, quality=80)


def hero(pack):
    clear()
    normal = new_image("hero_n", 1024, (0.5, 0.5, 1, 1))
    ao = new_image("hero_ao", 1024, (1, 1, 1, 1))
    hi, low = make_rock("hero", 911, 2500, (1.28, 0.94, 0.84), 11, 34, 1.2)
    bake(hi, low, [("NORMAL", normal), ("AO", ao)])
    pack.add("hero", *arrays(low, (0, 0, 1)), tex="hero")
    save(normal, "earth-hero-n", quality=88)
    save(ao, "earth-hero-ao", size=512, quality=82)


def fragments(pack, count=16):
    """pieces of a shell of radius 1 (crust outside, mantle inside); uv.x = 0 crust, 0.5 broken side, 1 inside"""
    rng = np.random.default_rng(55)
    k = np.arange(count)
    y = 1 - 2 * (k + 0.5) / count
    a = k * math.pi * (3 - math.sqrt(5))
    seeds = unit(np.stack([np.sqrt(1 - y * y) * np.cos(a), y, np.sqrt(1 - y * y) * np.sin(a)], 1) + rng.normal(0, 0.16, (count, 3)))
    rim, rings = 22, 5
    for i, c in enumerate(seeds):
        t1 = unit(np.cross(c, [0.31, 0.77, 0.55]))
        t2 = np.cross(c, t1)
        th = np.arange(rim) / rim * 2 * math.pi
        way = np.cos(th)[:, None] * t1 + np.sin(th)[:, None] * t2
        limit = np.zeros(rim)
        for j in range(rim):
            s = np.linspace(0.03, 1.2, 160)
            d = np.cos(s)[:, None] * c + np.sin(s)[:, None] * way[j]
            near = np.argmax(d @ seeds.T, axis=1) == i
            limit[j] = s[np.argmin(near)] if not near.all() else 1.2
        limit *= 0.90 * (1 + 0.20 * fbm(np.stack([np.cos(th), np.sin(th), np.full(rim, i)], 1) * 2.7, 5, 3))
        thick = rng.uniform(0.17, 0.30)

        def surface(f, outer):
            s = limit * f
            d = np.cos(s)[:, None] * c + np.sin(s)[:, None] * way
            r = 1 + 0.030 * fbm(d * 5.0, 3, 4) if outer else 1 - thick * (1.05 - 0.45 * f * f) + 0.11 * fbm(d * 4.2, 9, 4)
            return d * np.broadcast_to(r, (rim,))[:, None]

        tris, side = [], []

        def strip(a_ring, b_ring, tag, flip=False):
            for j in range(rim):
                n = (j + 1) % rim
                q = [a_ring[j], b_ring[j], b_ring[n], a_ring[n]]
                for tri in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
                    if np.linalg.norm(np.cross(tri[1] - tri[0], tri[2] - tri[0])) < 1e-9:
                        continue
                    tris.append(tri[::-1] if flip else tri)
                    side.append(tag)

        outer = [surface((r / (rings - 1)), True) for r in range(rings)]
        inner = [surface((r / (rings - 1)), False) for r in range(rings)]
        for r in range(rings - 1):
            strip(outer[r], outer[r + 1], 0.0)
            strip(inner[r], inner[r + 1], 1.0, True)
        # the broken side, with a jagged middle line
        mid = (outer[-1] + inner[-1]) / 2
        mid = mid + 0.05 * np.stack([fbm(mid * 9.0, 20 + q, 2) for q in range(3)], 1)
        strip(outer[-1], mid, 0.5)
        strip(mid, inner[-1], 0.5)
        pos = np.array(tris).reshape(-1, 3)
        pos = pos - pos.mean(0)
        fn = unit(np.cross(pos[1::3] - pos[0::3], pos[2::3] - pos[0::3]))
        nor = np.repeat(fn, 3, axis=0)
        uv = np.zeros((len(pos), 2))
        uv[:, 0] = np.repeat(side, 3)
        uv[:, 1] = np.random.default_rng(i).random(len(pos))
        pack.add("frag%d" % i, pos, nor, uv, np.arange(len(pos)))


def main():
    os.makedirs(OUT, exist_ok=True)
    pack = Pack()
    rocks(pack)
    hero(pack)
    fragments(pack)
    pack.write()
    shutil.rmtree(TMP, ignore_errors=True)
    for f in sorted(os.listdir(OUT)):
        if f.startswith("earth-"):
            print(f, os.path.getsize(os.path.join(OUT, f)))


main()
