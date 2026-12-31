#!/usr/bin/env python3
"""SKY-243: builds the cockpit: geometry, placard atlas, baked lightmaps, and the page's own binary model.

  python tools/models/starflight/cockpit.py                 everything (needs Blender's `bpy` module, numpy, Pillow)
  python tools/models/starflight/cockpit.py --no-bake       geometry and placards only; lightmaps are left as they are
  python tools/models/starflight/cockpit.py --samples 32    a quick, noisier bake

Writes assets/starflight/cockpit/: cockpit.skc (computers), cockpit-lo.skc (phones), labels.webp, lm-*.webp.
Takes about half an hour on four processor cores."""
import argparse, gzip, json, math, os, struct, sys, tempfile, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "assets" / "starflight" / "cockpit"
sys.path.insert(0, str(HERE))
import cockpit_geo as G                                      # noqa: E402
from cockpit_lib import V, unit, pack_charts                 # noqa: E402

# what each lightmap holds: the light through one opening, or one family of lamps, each as if of strength 1
BAKES = ["front", "left", "right", "top", "lamp", "screen"]
LM_SIZE = dict(hi=2048, lo=1024)


# ------------------------------------------------------------------------------------------------ placards
def font(size, weight="SemiBold"):
    for base in ("/usr/share/fonts/opentype/inter/Inter-%s.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        path = base % weight if "%s" in base else base
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    raise SystemExit("no font with Vietnamese letters found")


def draw_labels(size=2048, ppm=7.0):
    """every placard once, in one RGBA sheet. Returns (image, {name: (u0, v0, u1, v1)})."""
    img = Image.new("RGBA", (size, size), (200, 198, 190, 0))
    rects, x, y, row = {}, 4, 4, 0
    order = sorted(G.LABELS, key=lambda n: -G.LABELS[n]["h"])
    for name in order:
        L = G.LABELS[name]
        w, h = int(L["w"] * ppm), int(L["h"] * ppm)
        if x + w + 4 > size:
            x, y, row = 4, y + row + 8, 0
        if y + h + 4 > size:
            raise SystemExit("placard sheet is full")
        st = L["style"]
        S = 2                                                # drawn at twice the size, then reduced
        cell = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
        d = ImageDraw.Draw(cell)
        if st == "plate":
            d.rounded_rectangle([0, 0, w * S - 1, h * S - 1], radius=int(1.4 * ppm * S), fill=(206, 203, 193, 255))
            ink = (22, 22, 24, 255)
        elif st == "amber":
            d.rounded_rectangle([0, 0, w * S - 1, h * S - 1], radius=int(1.6 * ppm * S), fill=(196, 122, 18, 255))
            d.rounded_rectangle([3 * S, 3 * S, w * S - 1 - 3 * S, h * S - 1 - 3 * S], radius=int(1.1 * ppm * S), outline=(24, 18, 8, 255), width=2 * S)
            ink = (20, 14, 6, 255)
        else:
            ink = (222, 221, 212, 255)
        lines = L["text"].split("\n")
        lh = h * S / len(lines)
        px = int(lh * (.66 if st in ("plate", "amber") else .78))
        f = font(px)
        widest = max(d.textlength(t, font=f) for t in lines)
        room = w * S * (.90 if st in ("plate", "amber") else .98)
        if widest > room:
            f = font(int(px * room / widest))
        for i, t in enumerate(lines):
            # transparent letters keep their colour at the edges
            if st in ("engrave", "key"):
                m = Image.new("L", cell.size, 0)
                ImageDraw.Draw(m).text((w * S / 2, lh * (i + .5)), t, font=f, fill=255, anchor="mm")
                solid = Image.new("RGBA", cell.size, ink[:3] + (255,))
                solid.putalpha(m)
                cell = Image.alpha_composite(cell, solid)
                d = ImageDraw.Draw(cell)
            else:
                d.text((w * S / 2, lh * (i + .5)), t, font=f, fill=ink, anchor="mm")
        cell = cell.resize((w, h), Image.LANCZOS)
        if st in ("engrave", "key"):                         # letters only: colour everywhere, shape in alpha
            a = cell.getchannel("A")
            cell = Image.new("RGBA", (w, h), ink[:3] + (0,))
            cell.putalpha(a)
        img.paste(cell, (x, y))
        rects[name] = (x / size, y / size, (x + w) / size, (y + h) / size)
        x, row = x + w + 8, max(row, h)
    print("placards: %d, sheet filled to %d%%" % (len(rects), 100 * (y + row) / size))
    return img, rects


# ------------------------------------------------------------------------------------------------ geometry
def density(c):
    """texels per metre, relative: most where the eye rests"""
    x, y, z = c
    if z > .15:
        return .35
    if z > -.45 or y < -.62:
        return .55
    if y < -.05 and abs(x) < .68:
        return 1.5
    if z < -1.0:
        return 1.15
    return .9


def build(lod, rects):
    ship = G.Ship(lod=lod, rects=rects)
    meshes = ship.build()
    size = LM_SIZE["hi" if lod >= 1 else "lo"]
    scale = pack_charts(list(meshes.values()), size, pad=3 if lod >= 1 else 2, density=density)
    tris = sum(m.tris for m in meshes.values())
    print("lod %.2f: %d triangles, %d vertices, %.0f texels per metre at weight 1" %
          (lod, tris, sum(m.n for m in meshes.values()), scale))
    return ship, meshes


def world_of(ship, name, m):
    """positions and normals of a mesh where it rests"""
    p, n = m.p, m.nn
    if name.startswith("unit"):
        u = ship.units[name[4:]]
        return p @ u["R"].T + u["pos"], n @ u["R"].T
    if name in ship.parts:
        q = ship.parts[name]
        return p @ q["R"].T + q["pos"], n @ q["R"].T
    return p, n


def screen_corners(ship, nm, lift=.0012):
    u = ship.units[nm]
    w, h = u["w"] / 2, u["h"] / 2
    pts = np.array([(-w, -h, lift), (w, -h, lift), (w, h, lift), (-w, h, lift)])
    return pts @ u["R"].T + u["pos"]


# ------------------------------------------------------------------------------------------------ baking
def bake(ship, meshes, size, samples, out_names):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    cy = scene.cycles
    cy.device = "CPU"
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = .02
    cy.max_bounces = 5
    cy.diffuse_bounces = 4
    cy.sample_clamp_indirect = 4.0
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 2
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0, 0, 0, 1)

    target = bpy.data.images.new("lm", size, size, float_buffer=True, alpha=True)
    mats = []
    for i, (col, rough, metal, *_) in enumerate(G.MATS):
        mt = bpy.data.materials.new("m%d" % i)
        mt.use_nodes = True
        nt = mt.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bs = nt.nodes.new("ShaderNodeBsdfDiffuse")
        # light bounces off metal too, though the page draws it as a mirror
        bs.inputs["Color"].default_value = tuple(min(1, c * (1 - .5 * metal)) for c in col) + (1,)
        nt.links.new(bs.outputs[0], out.inputs[0])
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = target
        nt.nodes.active = tex
        mats.append(mt)

    def gather(decals):
        P, T, M, UV, base = [], [], [], [], 0
        for name, m in meshes.items():
            p, _ = world_of(ship, name, m)
            t = m.t[np.isin(m.m[m.t[:, 0]], G.DECALS) == decals]
            P.append(p)
            T.append(t + base)
            M.append(m.m[t[:, 0]])
            UV.append(m.lm[t])
            base += m.n
        return tuple(np.concatenate(x) for x in (P, T, M, UV))

    def to_bl(p):                                            # three (y up) -> Blender (z up)
        p = np.asarray(p, float)
        return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)

    def make(name, verts, tris, mat_list, mat_ids=None, uv=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata(to_bl(verts).tolist(), [], [list(map(int, t)) for t in tris])
        for mt in mat_list:
            me.materials.append(mt)
        if mat_ids is not None:
            me.polygons.foreach_set("material_index", np.asarray(mat_ids, np.int32))
        if uv is not None:
            layer = me.uv_layers.new(name="lm")
            layer.data.foreach_set("uv", np.asarray(uv, np.float32).reshape(-1))
        ob = bpy.data.objects.new(name, me)
        scene.collection.objects.link(ob)
        return ob

    def lit(name, decals):
        P, T, M, UV = gather(decals)
        ob = make(name, P, T, mats, M, UV)
        assert len(ob.data.polygons) == len(T), "Blender dropped faces"
        return ob

    cabin, placards = lit("cabin", False), lit("placards", True)
    # the placards receive light but cast none: they lie a hair above what they are stuck to
    for ray in ("camera", "diffuse", "glossy", "transmission", "volume_scatter", "shadow"):
        setattr(placards, "visible_" + ray, False)

    def emitter(strength):
        mt = bpy.data.materials.new("e")
        mt.use_nodes = True
        nt = mt.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Strength"].default_value = strength
        nt.links.new(em.outputs[0], out.inputs[0])
        return mt

    groups = {k: [] for k in BAKES}
    # the sky seen through each opening: a sheet of even brightness just outside the glass
    for pane in ship.panes:
        O, r, u, n, loop, out = (pane[k] for k in ("O", "r", "u", "n", "loop", "out"))
        big = loop + out * .012
        pts = O + big[:, :1] * r + big[:, 1:] * u - n * .012
        from cockpit_lib import earclip
        groups[pane["name"]].append(make("sky_" + pane["name"], pts, earclip(big), [emitter(1.0)]))
    for i, L in enumerate(ship.lamps):
        nrm = unit(L["n"])
        a = unit(np.cross(nrm, V(0, 0, 1) if abs(nrm[2]) < .9 else V(1, 0, 0)))
        b = np.cross(nrm, a)
        if abs(a[2]) > abs(b[2]):
            a, b = b, a
        p = np.asarray(L["p"], float) + nrm * .006
        w, h = L["w"], L["h"]
        long_a, long_b = (V(0, 0, 1), V(0, 1, 0)) if abs(nrm[0]) > .8 else (V(1, 0, 0), unit(np.cross(nrm, V(1, 0, 0))))
        ha, hb = w / 2, h / 2
        pts = [p - long_a * ha - long_b * hb, p + long_a * ha - long_b * hb, p + long_a * ha + long_b * hb, p - long_a * ha + long_b * hb]
        # radiance so that a lamp's total light is its power
        groups["lamp"].append(make("lamp%d" % i, pts, [(0, 1, 2, 3)], [emitter(L["power"] * .05 / max(w * h, 1e-4))]))
    for nm in "LCR":
        groups["screen"].append(make("screen" + nm, screen_corners(ship, nm), [(0, 1, 2, 3)], [emitter(1.0)]))

    results = {}
    for key in BAKES:
        for k, obs in groups.items():
            for o in obs:
                o.hide_render = k != key
        t0 = time.time()
        for ob, clear in ((cabin, True), (placards, False)):
            cabin.select_set(ob is cabin)
            placards.select_set(ob is placards)
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0, use_clear=clear)
        px = np.empty(size * size * 4, np.float32)
        target.pixels.foreach_get(px)
        results[key] = px.reshape(size, size, 4)[::-1, :, 0].copy()
        print("  baked %-6s %4.0f s  mean %.4f  max %.2f" % (key, time.time() - t0, results[key].mean(), results[key].max()), flush=True)
    return results


def chart_ids(meshes, size):
    """which chart each texel of the atlas belongs to (0: none)"""
    img = Image.new("I", (size, size), 0)
    d = ImageDraw.Draw(img)
    cid = 0
    for m in meshes.values():
        owner = np.zeros(m.n, np.int64)
        for first, count, _ in m.charts:
            cid += 1
            owner[first:first + count] = cid
        px = m.lm * size
        px[:, 1] = size - px[:, 1]                           # the picture's rows run downwards
        for t in m.t:
            q = [(float(px[i, 0]), float(px[i, 1])) for i in t]
            d.polygon(q, fill=int(owner[t[0]]), outline=int(owner[t[0]]))
    return np.array(img, np.int32)


def grow(E, inside, steps=6):
    """spreads the charts outwards so that nothing bleeds in from the empty sheet"""
    E = E.copy()
    filled = inside.copy()
    for _ in range(steps):
        acc = np.zeros_like(E)
        cnt = np.zeros_like(E)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            f = np.roll(filled, (dy, dx), (0, 1))
            acc += np.roll(E, (dy, dx), (0, 1)) * f
            cnt += f
        new = ~filled & (cnt > 0)
        E[new] = acc[new] / cnt[new]
        filled |= new
    E[~filled] = 0
    return E


def despike(E):
    """single bright paths a few samples happen to find: no surface here has a highlight one texel wide"""
    around = np.stack([np.roll(E, (dy, dx), (0, 1)) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx])
    around.sort(axis=0)
    return np.minimum(E, around[6] * 1.25 + .004)


def denoise(E, ids):
    """Open Image Denoise through Blender's compositor; a colour per chart as its albedo keeps the charts apart"""
    import bpy
    size = E.shape[0]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 1
    scene.render.compositor_device = "CPU"
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 2
    rng = np.random.default_rng(3)
    guide = rng.uniform(.15, .95, (int(ids.max()) + 1, 3)).astype(np.float32)[ids]
    # the light itself is denoised in a square-root scale, where its noise is nearly even
    top = max(float(E.max()), 1e-3)

    def image(name, rgb):
        img = bpy.data.images.new(name, size, size, float_buffer=True, alpha=True)
        px = np.ones((size, size, 4), np.float32)
        px[..., :3] = rgb[::-1]
        img.pixels.foreach_set(px.ravel())
        return img

    noisy = image("noisy", np.repeat(np.sqrt(E / top)[..., None], 3, 2).astype(np.float32))
    tree = bpy.data.node_groups.new("c", "CompositorNodeTree")
    scene.compositing_node_group = tree
    a = tree.nodes.new("CompositorNodeImage")
    a.image = noisy
    g = tree.nodes.new("CompositorNodeImage")
    g.image = image("guide", guide)
    d = tree.nodes.new("CompositorNodeDenoise")
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    o = tree.nodes.new("NodeGroupOutput")
    tree.links.new(a.outputs["Image"], d.inputs["Image"])
    tree.links.new(g.outputs["Image"], d.inputs["Albedo"])
    tree.links.new(d.outputs["Image"], o.inputs[0])
    cam = bpy.data.cameras.new("c")
    ob = bpy.data.objects.new("c", cam)
    scene.collection.objects.link(ob)
    scene.camera = ob
    scene.view_settings.view_transform = "Raw"
    scene.render.image_settings.file_format = "OPEN_EXR"
    with tempfile.TemporaryDirectory() as tmp:
        scene.render.filepath = tmp + "/out.exr"
        bpy.ops.render.render(write_still=True)
        r = bpy.data.images.load(scene.render.filepath)
        q = np.empty(size * size * 4, np.float32)
        r.pixels.foreach_get(q)
    out = q.reshape(size, size, 4)[::-1, :, 0]
    return np.clip(out, 0, None) ** 2 * top


def clean(E, ids):
    inside = ids > 0
    E = np.where(inside, E, 0)
    E = grow(despike(grow(E, inside, 2)), inside)
    return grow(np.where(inside, denoise(E, ids), 0), inside)


def save_light(results, ids, prefix):
    scales = {}
    for key, E in results.items():
        t0 = time.time()
        E = clean(E, ids)
        inside = E[ids > 0]
        top = float(np.percentile(inside, 99.7)) if inside.size else 1.0
        top = max(top, 1e-3) * 1.15
        scales[key] = round(top, 5)
        img = Image.fromarray((np.sqrt(np.clip(E / top, 0, 1)) * 255 + .5).astype(np.uint8), "L")
        img.save(OUT / ("%s-%s.webp" % (prefix, key)), "WEBP", quality=90, method=6)
        print("  cleaned %-6s %4.0f s" % (key, time.time() - t0), flush=True)
    return scales


# ------------------------------------------------------------------------------------------------ the file
def quantize(m, rects):
    lo, hi = m.p.min(0), m.p.max(0)
    span = np.maximum(hi - lo, 1e-6)
    pos = np.round((m.p - lo) / span * 65535 - 32768).astype(np.int16)
    nrm = np.round(unit(m.nn) * 127).astype(np.int8)
    lm = np.round(np.clip(m.lm, 0, 1) * 65535).astype(np.uint16)
    u0 = np.round(np.clip(m.u0, 0, 1) * 65535).astype(np.uint16)
    attr = np.stack([m.m, np.round(np.clip(m.w, 0, 1) * 255).astype(np.uint8), m.g], 1).astype(np.uint8)
    decal = np.isin(m.m[m.t[:, 0]], G.DECALS)
    t = np.concatenate([m.t[~decal], m.t[decal]])
    return dict(bbox=[lo.tolist(), hi.tolist()], verts=int(m.n), tris=int(len(t)), solid=int((~decal).sum())), [pos, nrm, lm, u0, attr, t.astype(np.uint32)]


def write_model(path, ship, meshes, rects, scales, lm_prefix):
    blocks, offset, head_meshes = [], 0, {}

    def push(a):
        nonlocal offset
        b = a.tobytes()
        pad = (-len(b)) % 4
        at = offset
        blocks.append(b + b"\0" * pad)
        offset += len(b) + pad
        return at

    for name, m in meshes.items():
        info, arrays = quantize(m, rects)
        if info["verts"] < 65536:
            arrays[-1] = arrays[-1].astype(np.uint16)
            info["short"] = True
        info["at"] = [push(a) for a in arrays]
        head_meshes[name] = info
    rnd = lambda a: [round(float(x), 6) for x in np.asarray(a).reshape(-1)]
    head = dict(
        v=1, meshes=head_meshes, lm=lm_prefix, scales=scales,
        mats=[dict(c=list(c), r=r, m=mt, d=d, s=s) for c, r, mt, d, s in G.MATS],
        units={k: dict(pos=rnd(u["pos"]), R=rnd(u["R"]), w=u["w"], h=u["h"]) for k, u in ship.units.items()},
        parts={k: dict(pos=rnd(p["pos"]), R=rnd(p["R"]), **{kk: v for kk, v in p.items() if kk not in ("pos", "R")}) for k, p in ship.parts.items()},
        panes=[dict(name=p["name"], O=rnd(p["O"]), r=rnd(p["r"]), u=rnd(p["u"]), n=rnd(p["n"]), loop=rnd(p["loop"]), corners=rnd(p["corners"]),
                    radius=round(p["radius"], 4)) for p in ship.panes],
        lamps=[dict(p=rnd(L["p"]), n=rnd(L["n"]), w=L["w"], h=L["h"], power=L["power"]) for L in ship.lamps if L["spec"]],
        hit=ship.hit)
    hj = json.dumps(head, separators=(",", ":")).encode()
    hj += b" " * ((-len(hj)) % 4)
    raw = b"SKC1" + struct.pack("<I", len(hj)) + hj + b"".join(blocks)
    path.write_bytes(gzip.compress(raw, 9, mtime=0))
    print("%s: %.2f MB (%.2f MB unpacked)" % (path.name, path.stat().st_size / 1e6, len(raw) / 1e6))


def read_scales(path):
    if not path.exists():
        return {k: 1.0 for k in BAKES}
    raw = gzip.decompress(path.read_bytes())
    n = struct.unpack("<I", raw[4:8])[0]
    return json.loads(raw[8:8 + n])["scales"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-bake", action="store_true")
    ap.add_argument("--samples", type=int, default=64)
    ap.add_argument("--draft", action="store_true", help="half-size lightmaps, few samples: to look at a change")
    ap.add_argument("--only", choices=["hi", "lo"])
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    sheet, rects = draw_labels()
    sheet.save(OUT / "labels.webp", "WEBP", lossless=True, method=6, exact=True)
    if a.draft:
        LM_SIZE["hi"], a.samples, a.only = 1024, 12, "hi"
    for key, lod, model, prefix in (("hi", 1.0, "cockpit.skc", "lm"), ("lo", .36, "cockpit-lo.skc", "lm-lo")):
        if a.only and a.only != key:
            continue
        ship, meshes = build(lod, rects)
        if a.no_bake:
            scales = read_scales(OUT / model)
        else:
            results = bake(ship, meshes, LM_SIZE[key], a.samples if key == "hi" else max(8, a.samples * 3 // 4), prefix)
            scales = save_light(results, chart_ids(meshes, LM_SIZE[key]), prefix)
        write_model(OUT / model, ship, meshes, rects, scales, prefix)


if __name__ == "__main__":
    main()
