#!/usr/bin/env python3
"""SKY-109: turn NASA's 3D models (GLB) of real small bodies into assets/shapes/<id>.js.

Download into a fresh empty directory (NASA VTAD / JPL-Caltech models linked from science.nasa.gov/resource/...):
  Vesta_1_100.glb Ceres_1_1000.glb Eros_1_10.glb Itokawa_1_1.glb Bennu_1_1.glb
  24878_Phobos_1_1000.glb 24879_Deimos_1_1000.glb
Run:  python3 -I tools/build_shapes.py <dir>      (needs Pillow)
The geometry is thinned by vertex clustering (positions are shared across texture seams, so no cracks),
scaled to mean radius 1, and the colour map is downscaled to a JPEG.
"""
import base64, io, json, os, struct, sys
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "shapes")
# id: file, texture width, axis map (app x = long axis, y = pole, z) as (source axis, sign)
MODELS = {
    "Vesta": ("Vesta_1_100.glb", 1024, ((0, 1), (1, 1), (2, 1))),
    "Ceres": ("Ceres_1_1000.glb", 1024, ((0, 1), (1, 1), (2, 1))),
    "Eros": ("Eros_1_10.glb", 512, ((0, 1), (1, 1), (2, 1))),
    "Itokawa": ("Itokawa_1_1.glb", 512, ((0, 1), (1, 1), (2, 1))),
    "Bennu": ("Bennu_1_1.glb", 512, ((0, 1), (1, 1), (2, 1))),
    "Phobos": ("24878_Phobos_1_1000.glb", 1024, ((2, 1), (1, 1), (0, -1))),
    "Deimos": ("24879_Deimos_1_1000.glb", 512, ((0, 1), (2, 1), (1, -1))),
}
MAX_TRIS = 11000

def read(path):
    b = open(path, "rb").read()
    n = struct.unpack_from("<I", b, 12)[0]
    j = json.loads(b[20:20 + n])
    base = 20 + n + 8
    def view(i):
        v = j["bufferViews"][i]
        o = base + v.get("byteOffset", 0)
        return b[o:o + v["byteLength"]], v.get("byteStride")
    def accessor(i):
        a = j["accessors"][i]
        data, stride = view(a["bufferView"])
        fmt = {5123: "H", 5125: "I", 5126: "f", 5121: "B"}[a["componentType"]]
        k = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
        size = struct.calcsize(fmt) * k
        stride = stride or size
        o = a.get("byteOffset", 0)
        return [struct.unpack_from("<%d%s" % (k, fmt), data, o + t * stride) for t in range(a["count"])]
    prim = j["meshes"][0]["primitives"][0]
    pos = accessor(prim["attributes"]["POSITION"])
    uv = accessor(prim["attributes"]["TEXCOORD_0"])
    idx = [x[0] for x in accessor(prim["indices"])]
    tex = j["materials"][prim.get("material", 0)]["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    img, _ = view(j["images"][j["textures"][tex]["source"]]["bufferView"])
    return pos, uv, idx, Image.open(io.BytesIO(img)).convert("RGB")

def cluster(pos, uv, idx, cell, lo):
    cells, verts, keys, remap = {}, [], {}, []
    for p, t in zip(pos, uv):
        c = tuple(int((p[k] - lo[k]) / cell) for k in range(3))
        s = cells.setdefault(c, [0.0, 0.0, 0.0, 0])
        for k in range(3):
            s[k] += p[k]
        s[3] += 1
        key = (c, int(t[0] * 16), int(t[1] * 16))
        if key not in keys:
            keys[key] = len(verts)
            verts.append([c, 0.0, 0.0, 0])
        v = verts[keys[key]]
        v[1] += t[0]; v[2] += t[1]; v[3] += 1
        remap.append(keys[key])
    P = [tuple(cells[v[0]][k] / cells[v[0]][3] for k in range(3)) for v in verts]
    U = [(v[1] / v[3], v[2] / v[3]) for v in verts]
    tris, seen = [], set()
    for i in range(0, len(idx), 3):
        a, b, c = remap[idx[i]], remap[idx[i + 1]], remap[idx[i + 2]]
        cs = (verts[a][0], verts[b][0], verts[c][0])
        if len(set(cs)) < 3 or frozenset(cs) in seen:
            continue
        seen.add(frozenset(cs))
        tris.append((a, b, c))
    return P, U, tris

def b64(fmt, values):
    return base64.b64encode(struct.pack("<%d%s" % (len(values), fmt), *values)).decode()

def main(src):
    os.makedirs(OUT, exist_ok=True)
    for name, (fn, width, axes) in MODELS.items():
        pos, uv, idx, img = read(os.path.join(src, fn))
        pos = [tuple(p[a] * s for a, s in axes) for p in pos]
        lo = [min(p[k] for p in pos) for k in range(3)]
        hi = [max(p[k] for p in pos) for k in range(3)]
        mid = [(lo[k] + hi[k]) / 2 for k in range(3)]
        P, U, T = pos, uv, [tuple(idx[i:i + 3]) for i in range(0, len(idx), 3)]
        cell = max(hi[k] - lo[k] for k in range(3)) / 90.0
        while len(T) > MAX_TRIS:
            P, U, T = cluster(pos, uv, idx, cell, lo)
            cell *= 1.08
        r = sum(sum((p[k] - mid[k]) ** 2 for k in range(3)) ** 0.5 for p in P) / len(P)
        N = [(p[k] - mid[k]) / r for p in P for k in range(3)]
        ext = max(abs(x) for x in N)
        clamp = lambda x: max(0, min(65535, int(round(x))))
        h = width // 2 if img.width >= 1.5 * img.height else width
        buf = io.BytesIO()
        img.resize((width, h), Image.LANCZOS).save(buf, "JPEG", quality=82)
        data = {"ext": ext, "pos": b64("h", [int(round(x / ext * 32767)) for x in N]),
                "uv": b64("H", [clamp(x * 65535) for t in U for x in t]),
                "idx": b64("H", [i for t in T for i in t]),
                "tex": "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()}
        out = os.path.join(OUT, name + ".js")
        with open(out, "w") as f:
            f.write("/* Generated by tools/build_shapes.py from NASA's 3D model of %s. Do not edit. */\n" % name)
            f.write("(window.SkyShapeData = window.SkyShapeData || {}).%s = %s;\n" % (name, json.dumps(data)))
        print(name, len(P), "verts", len(T), "tris", os.path.getsize(out) // 1024, "KB")

if __name__ == "__main__":
    main(sys.argv[1])
