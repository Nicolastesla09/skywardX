"""SKY-229 package C: the assembly hall at dusk round the ship. Drawn by eye (no real building). Three products:
  data/hall_pano.webp    the far hall seen from 14 m above the ship's aft edge, path traced (Cycles); model.js throws it
                         on the six walls of a box (so it has true parallax) and uses it as the light of the steel
  data/hall_floor.webp   the floor seen from above, path traced with the ship and the gear casting their shadows
  data/hall.bin          the things near the ship (stand, scaffolds, lamps, pickup, people, crane hook), occlusion baked
Light is stored as (c/(1+c))^(1/2.2) so that lamps survive eight bits.
Run: python tools/ship/model_hall.py [geo] [pano] [floor] [--test]   (bpy, numpy; after model_ship.py)"""
import gzip, json, math, os, random, struct, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from model_lib import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DATA = os.path.join(ROOT, "assets/lab/ship/data")
TMP = os.environ.get("SHIP_TMP", "/tmp")
FLOOR = -2.8
HX, HZ, HH = 75.0, 75.0, 82.0            # half sizes and height of the hall
EYE = (0.0, 14.0, 0.0)
rnd = random.Random(229)

# ---------------------------------------------------------------- the things near the ship (exported)
def stand():
    m = Mesh("stand", part="stand")
    for k in range(6):
        a = k * math.pi / 3 + math.pi / 6
        x, z = math.sin(a) * 4.45, math.cos(a) * 4.45
        R = rot((0, 1, 0), a)
        rbox(m, (x, FLOOR + 0.12, z), (1.5, 0.24, 1.5), GREY, PAINT, 0.04, R)
        rbox(m, (x, FLOOR + 1.45, z), (0.62, 2.45, 0.62), (0.55, 0.32, 0.03), YELLOW, 0.05, R)
        rbox(m, (x, -0.14, z), (0.95, 0.26, 0.95), GREY, PAINT, 0.04, R)
        for s in (-1, 1):
            tube(m, [(x + math.cos(a) * s * 0.7, FLOOR + 0.25, z - math.sin(a) * s * 0.7), (x, -0.9, z)], 0.09, (0.55, 0.32, 0.03), YELLOW, 8)
        for i in range(4):
            u, v = ((-1, -1), (1, -1), (1, 1), (-1, 1))[i]
            q = V(x, FLOOR + 0.29, z) + R @ V(u * 0.55, 0, v * 0.55)
            tube(m, [q, q + V(0, 0.12, 0)], 0.06, DARK, ALLOY, 8)
    revolve(m, [(4.25, -0.34), (4.72, -0.34), (4.72, -0.02), (4.25, -0.02), (4.25, -0.34)], GREY, PAINT, 120)
    return m.done()

def scaffold(m, x, z, levels, w=2.6, d=1.9, turn=0.0):
    R = rot((0, 1, 0), turn); O = V(x, FLOOR, z); lh = 2.0
    P = lambda u, y, v: tuple(O + R @ V(u, y, v))
    col = (0.40, 0.41, 0.42)
    for u in (-w / 2, w / 2):
        for v in (-d / 2, d / 2):
            tube(m, [P(u, 0, v), P(u, levels * lh + 1.1, v)], 0.035, col, PIPE, 6)
            rbox(m, P(u, 0.04, v), (0.2, 0.08, 0.2), DARK, ALLOY, 0.01)
    for l in range(levels + 1):
        y = l * lh + 0.25
        for v in (-d / 2, d / 2):
            tube(m, [P(-w / 2, y, v), P(w / 2, y, v)], 0.028, col, PIPE, 6)
            if l < levels:
                s = 1 if (l + (v > 0)) % 2 else -1
                tube(m, [P(-w / 2 * s, y, v), P(w / 2 * s, y + lh, v)], 0.022, col, PIPE, 5)
            for h in (0.55, 1.05):
                if l: tube(m, [P(-w / 2, y + h, v), P(w / 2, y + h, v)], 0.022, (0.6, 0.36, 0.03), YELLOW, 5)
        for u in (-w / 2, w / 2):
            tube(m, [P(u, y, -d / 2), P(u, y, d / 2)], 0.028, col, PIPE, 6)
        if l:
            for k in range(4):
                rbox(m, P(0, y + 0.04, -d / 2 + (k + 0.5) * d / 4), (w + 0.1, 0.05, d / 4 - 0.02), (0.30, 0.31, 0.33), ALLOY, 0.008, R)
            rbox(m, P(0, y + 0.13, d / 2), (w, 0.14, 0.025), (0.6, 0.36, 0.03), YELLOW, 0.005, R)
        if l < levels:
            for s in (-0.18, 0.18):
                tube(m, [P(w / 2 + 0.05, y, s - 0.5), P(w / 2 + 0.05, y + lh, s + 0.3)], 0.022, col, PIPE, 5)
            for k in range(6):
                t = (k + 0.5) / 6
                tube(m, [P(w / 2 + 0.05, y + lh * t, -0.68 + 0.8 * t), P(w / 2 + 0.05, y + lh * t, -0.32 + 0.8 * t)], 0.016, col, PIPE, 5)

def person(m, x, z, y=None, turn=0.0, pose=0, vest=ORANGE, hat=WHITE):
    """1.75 m with helmet. pose 0 stands, 1 points up, 2 looks at a tablet, 3 crouches, 4 walks"""
    R = rot((0, 1, 0), turn); O = V(x, FLOOR if y is None else y, z)
    P = lambda u, h, v: tuple(O + R @ V(u, h, v))
    trousers, shirt, skin = (0.03, 0.045, 0.09), (0.10, 0.11, 0.13), (0.45, 0.24, 0.15)
    crouch = 0.42 if pose == 3 else 0.0
    for s in (-1, 1):
        stride = 0.22 * s if pose == 4 else 0.0
        hip = P(0.095 * s, 0.93 - crouch, -crouch * 0.4)
        knee = P(0.11 * s, 0.50 - crouch * 0.3, stride * 0.55 + (0.28 if pose == 3 else 0.015))
        foot = P(0.12 * s, 0.09, stride + (-0.08 if pose == 3 else 0))
        tube(m, [hip, knee, foot], [0.092, 0.066, 0.052], trousers, CLOTH, 10, smooth=False)
        rbox(m, V(*foot) + R @ V(0, -0.035, 0.06), (0.12, 0.11, 0.27), (0.05, 0.035, 0.02), RUBBER, 0.05, R)
    top = -crouch
    tube(m, [P(0, 0.9 + top, -crouch * 0.4), P(0, 1.1 + top, -crouch * 0.2), P(0, 1.33 + top, 0.01), P(0, 1.47 + top, 0.0)], [0.135, 0.135, 0.175, 0.10], shirt, CLOTH, 16, smooth=False)
    tube(m, [P(0, 1.0 + top, -crouch * 0.3), P(0, 1.14 + top, -crouch * 0.15), P(0, 1.33 + top, 0.01), P(0, 1.45 + top, 0.0)], [0.15, 0.152, 0.185, 0.13], vest, CLOTH, 16, caps=False, smooth=False)
    for h in (1.08, 1.2):
        tube(m, [P(0, h + top, -crouch * 0.18), P(0, h + 0.045 + top, -crouch * 0.15)], [0.158, 0.162], (0.7, 0.72, 0.75), PIPE, 16, caps=False)
    for s in (-1, 1):
        sh = V(*P(0.21 * s, 1.40 + top, 0))
        if pose == 1 and s > 0: el, hd = V(*P(0.34, 1.52, 0.2)), V(*P(0.40, 1.80, 0.42))
        elif pose == 2: el, hd = V(*P(0.24 * s, 1.14, 0.04)), V(*P(0.09 * s, 1.17, 0.30))
        elif pose == 3: el, hd = V(*P(0.24 * s, 1.14 + top, 0.18)), V(*P(0.14 * s, 0.98 + top, 0.42))
        elif pose == 4: el, hd = V(*P(0.25 * s, 1.12, -0.12 * s)), V(*P(0.25 * s, 0.86, -0.22 * s))
        else: el, hd = V(*P(0.26 * s, 1.12, -0.01)), V(*P(0.27 * s, 0.84, 0.04))
        tube(m, [sh, el, hd], [0.062, 0.047, 0.036], shirt, CLOTH, 9, smooth=False)
        rbox(m, hd, (0.075, 0.10, 0.075), (0.08, 0.06, 0.03), CLOTH, 0.035, R)
    if pose == 2: rbox(m, P(0, 1.2, 0.33), (0.26, 0.19, 0.018), BLACK, GLASS, 0.008, R @ rot((1, 0, 0), -0.7))
    head = V(*P(0, 1.60 + top, 0.015))
    th = np.linspace(-math.pi / 2, math.pi / 2, 10)
    revolve(m, [(max(0.005, 0.095 * math.cos(t)), 0.115 * math.sin(t)) for t in th], skin, CLOTH, 14, at=head, sharp=False)
    revolve(m, [(0.135, 0.035), (0.115, 0.05), (0.11, 0.09), (0.085, 0.135), (0.04, 0.165), (0.004, 0.172)], hat, GLOSS, 18, at=head, sharp=False)

def pickup(m, x, z, turn):
    R = rot((0, 1, 0), turn); O = V(x, FLOOR, z)
    P = lambda u, h, v: tuple(O + R @ V(u, h, v))
    paint = (0.55, 0.56, 0.57)
    # side outline (length along +x), made wide
    body = [(-2.75, 0.55), (-2.2, 0.52), (-2.05, 0.95), (-1.35, 0.95), (-1.2, 0.52), (1.15, 0.52), (1.3, 0.95), (2.0, 0.95), (2.15, 0.52), (2.72, 0.55), (2.78, 1.0), (2.6, 1.18), (1.35, 1.27), (0.75, 1.30), (-0.95, 1.28), (-2.75, 1.25)]
    poly_prism(m, body, 1.96, paint, GLOSS, at=O, R=R, bevel=0.09)
    cab = [(-0.95, 1.27), (1.02, 1.27), (0.45, 1.9), (0.28, 1.96), (-0.82, 1.95), (-0.95, 1.85)]
    poly_prism(m, cab, 1.84, paint, GLOSS, at=O, R=R, bevel=0.07)
    for side in (-1, 1):
        for win in ([(-0.82, 1.38), (-0.12, 1.38), (-0.12, 1.83), (-0.78, 1.83)], [(0.0, 1.38), (0.82, 1.38), (0.36, 1.84), (0.0, 1.84)]):
            poly_prism(m, win, 0.02, (0.01, 0.015, 0.02), GLASS, at=O + R @ V(0, 0, side * 0.925), R=R)
    rbox(m, P(0.76, 1.6, 0), (0.05, 0.72, 1.62), (0.01, 0.015, 0.02), GLASS, 0.02, R @ rot((0, 0, 1), 0.74))
    rbox(m, P(-1.85, 1.28, 0), (1.7, 0.06, 1.72), BLACK, RUBBER, 0.02, R)          # bed
    for side in (-1, 1): rbox(m, P(-1.85, 1.40, side * 0.93), (1.86, 0.3, 0.1), paint, GLOSS, 0.035, R)
    rbox(m, P(-2.73, 1.38, 0), (0.1, 0.32, 1.9), paint, GLOSS, 0.035, R)
    for u in (-1.7, 1.65):
        for side in (-1, 1):
            c = V(*P(u, 0.44, side * 0.90)); ax = R @ V(0, 0, side)
            revolve(m, [(0.0, -0.14), (0.40, -0.14), (0.44, -0.09), (0.44, 0.09), (0.40, 0.14), (0.27, 0.14)], BLACK, RUBBER, 28, at=c, axis=ax)
            revolve(m, [(0.27, 0.14), (0.25, 0.09), (0.09, 0.11), (0.07, 0.15), (0.0, 0.15)], (0.5, 0.5, 0.52), PIPE, 28, at=c, axis=ax)
    for side in (-0.62, 0.62):
        rbox(m, P(2.77, 0.92, side), (0.05, 0.14, 0.42), (2.0, 1.8, 1.4), LAMP, 0.02, R)
        rbox(m, P(-2.77, 1.02, side * 1.3), (0.05, 0.28, 0.14), (1.2, 0.02, 0.01), LAMP, 0.02, R)
    rbox(m, P(2.78, 0.68, 0), (0.1, 0.24, 1.7), DARK, RUBBER, 0.05, R)
    rbox(m, P(-0.2, 2.03, 0), (0.28, 0.09, 1.2), (1.6, 0.6, 0.02), LAMP, 0.035, R)   # beacon bar
    for side in (-1, 1): rbox(m, P(0.95, 1.42, side * 1.06), (0.12, 0.2, 0.16), DARK, RUBBER, 0.04, R)

def worklamp(m, x, z, h=3.2, look=(0, 8, 0)):
    top = V(x, FLOOR + h, z)
    for k in range(3):
        a = k * 2.094
        tube(m, [(x + math.sin(a) * 0.75, FLOOR, z + math.cos(a) * 0.75), (x, FLOOR + 1.3, z)], 0.025, DARK, ALLOY, 6)
    tube(m, [(x, FLOOR + 1.0, z), top], 0.032, DULL, PIPE, 8)
    d = unit(V(*look) - top); side = unit(np.cross(d, (0, 1, 0))); up = np.cross(side, d)
    R = np.stack([side, up, d], 1)
    tube(m, [top - side * 0.55, top + side * 0.55], 0.03, DARK, ALLOY, 8)
    for s in (-0.36, 0.36):
        c = top + side * s + up * 0.14
        rbox(m, c, (0.55, 0.40, 0.14), (0.6, 0.36, 0.02), YELLOW, 0.035, R)
        rbox(m, c + d * 0.075, (0.47, 0.32, 0.012), (9.0, 8.2, 6.8), LAMP, 0, R)
    LAMPS.append((tuple(top + d * 0.2), tuple(d)))
LAMPS = []

def drum(m, x, z, turn):
    R = rot((0, 1, 0), turn); ax = R @ V(1, 0, 0); c = V(x, FLOOR + 0.62, z)
    revolve(m, [(0.0, -0.45), (0.62, -0.45), (0.62, -0.36), (0.3, -0.36), (0.3, 0.36), (0.62, 0.36), (0.62, 0.45), (0.0, 0.45)], (0.26, 0.15, 0.07), WOOD, 24, at=c, axis=ax)
    revolve(m, [(0.44, -0.355), (0.47, -0.2), (0.47, 0.2), (0.44, 0.355)], BLACK, RUBBER, 24, at=c, axis=ax)

def gear():
    out = [stand()]
    m = Mesh("scaffold", part="scaffold")
    scaffold(m, -6.6, -5.4, 7, turn=0.66)
    scaffold(m, -5.6, 6.4, 3, turn=-0.7)
    scaffold(m, 2.0, -8.6, 1, 2.2, 1.6, turn=0.2)
    out.append(m.done())
    m = Mesh("people", part="people")
    person(m, 8.2, 2.0, turn=-1.9, pose=1)
    person(m, 9.1, 1.2, turn=-1.2, pose=2, vest=(0.55, 0.75, 0.02), hat=WHITE)
    person(m, 5.3, -4.6, turn=-0.7, pose=3, hat=YEL)
    person(m, 3.6, 7.6, turn=2.6, pose=0)
    person(m, 13.5, -7.5, turn=1.2, pose=4, vest=(0.55, 0.75, 0.02), hat=YEL)
    person(m, -6.6, -5.4, y=FLOOR + 14.29, turn=1.2, pose=2)
    person(m, -5.6, 6.4, y=FLOOR + 6.29, turn=2.3, pose=0, hat=YEL)
    person(m, 2.0, -8.6, y=FLOOR + 2.29, turn=-0.2, pose=0)
    out.append(m.done())
    m = Mesh("truck", part="truck")
    pickup(m, 12.0, 9.5, 2.15)
    out.append(m.done())
    m = Mesh("tools", part="tools")
    worklamp(m, 9.5, -5.5, 3.4, (0, 4, 0))
    worklamp(m, 7.0, 8.8, 3.0, (0, 6, 1))
    worklamp(m, -8.5, 2.0, 4.2, (0, 10, 0))
    worklamp(m, 0.5, -11.5, 2.6, (0, 2, -2))
    drum(m, 6.8, -8.2, 0.4); drum(m, -3.0, 10.5, 1.9)
    for x, z, a in ((7.2, 4.6, 0.3), (7.6, 5.7, -0.2), (-2.5, -10.2, 1.1)):
        R = rot((0, 1, 0), a)
        rbox(m, (x, FLOOR + 0.48, z), (1.2, 0.8, 0.65), (0.35, 0.02, 0.01), GLOSS, 0.05, R)
        rbox(m, (x, FLOOR + 0.91, z), (1.26, 0.06, 0.71), DARK, ALLOY, 0.02, R)
        for u in (-0.5, 0.5):
            for v in (-0.25, 0.25): tube(m, [V(x, FLOOR, z) + R @ V(u, 0, v), V(x, FLOOR + 0.1, z) + R @ V(u, 0, v)], 0.06, BLACK, RUBBER, 8)
    for k in range(14):                 # cables lying about
        x0, z0 = rnd.uniform(-10, 11), rnd.uniform(-11, 11)
        if math.hypot(x0, z0) < 6: continue
        pts = [(x0, FLOOR + 0.025, z0)]
        for i in range(4):
            x0 += rnd.uniform(-2, 2); z0 += rnd.uniform(-2, 2); pts.append((x0, FLOOR + 0.025, z0))
        tube(m, pts, 0.022, (0.55, 0.3, 0.02) if k % 4 == 0 else BLACK, RUBBER, 5)
    out.append(m.done())
    m = Mesh("crane", part="crane")          # the hook above the nose
    hy = 53.2
    for s in (-0.11, 0.11): tube(m, [(s, hy + 1.6, 0), (s, HH + FLOOR - 9.0, 0)], 0.035, DARK, ALLOY, 6)
    rbox(m, (0, hy + 1.2, 0), (0.75, 1.0, 0.42), YEL, YELLOW, 0.12)
    tube(m, [(0, hy + 0.7, 0), (0, hy + 0.15, 0), (0.24, hy - 0.15, 0), (0.34, hy + 0.12, 0), (0.26, hy + 0.28, 0)], 0.09, DARK, ALLOY, 10)
    out.append(m.done())
    return out

def shade_gear(ms):
    ship = load_ship()
    bvh = bvh_of(ms + ship, extra_floor=FLOOR)
    for m in ms: occlude(m, bvh, 24, 2.5, 0.25)

def load_ship():
    raw = gzip.decompress(open(os.path.join(DATA, "model.bin"), "rb").read())
    n = struct.unpack("<I", raw[:4])[0]; head = json.loads(raw[4:4 + n]); out = []
    for e in head["meshes"]:
        o = 4 + n + e["off"]
        P = np.frombuffer(raw, np.int16, e["n"] * 4, o).reshape(-1, 4)[:, :3]; o += e["n"] * 16 + (e["n"] * 8 if e["uv"] else 0)
        I = np.frombuffer(raw, np.uint16 if e["n"] < 65536 else np.uint32, e["ni"], o)
        m = Mesh(e["name"]); m.p = P * np.array(e["sc"]) + np.array(e["mid"]); m.t = I.reshape(-1, 3).astype(np.int64); out.append(m)
    return out

# ---------------------------------------------------------------- Blender
def bl(p):                      # three.js (y up) -> Blender (z up)
    return (p[0], -p[2], p[1])

def mat(name, col, rough=0.6, metal=0.0, emit=None, power=1.0, noise=0.0, scale=1.0):
    import bpy
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit is not None:
        b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = power
    if noise:
        g = nt.nodes.new("ShaderNodeNewGeometry")
        nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 9; nz.inputs["Roughness"].default_value = 0.62
        nt.links.new(g.outputs["Position"], nz.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.3; mr.inputs["From Max"].default_value = 0.7
        mr.inputs["To Min"].default_value = 1 - noise; mr.inputs["To Max"].default_value = 1 + noise
        nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
        mul = nt.nodes.new("ShaderNodeVectorMath"); mul.operation = "SCALE"; mul.inputs[0].default_value = col
        nt.links.new(mr.outputs["Result"], mul.inputs["Scale"]); nt.links.new(mul.outputs[0], b.inputs["Base Color"])
    return m

def obj(m, material, name=None):
    import bpy
    me = bpy.data.meshes.new(name or m.name)
    p = m.p[:, [0, 2, 1]] * np.array([1, -1, 1])
    me.from_pydata(p.tolist(), [], m.t.tolist()); me.update()
    o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(material)
    return o

def scene():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.render.threads_mode = "FIXED"; s.render.threads = 2
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.02; s.cycles.use_denoising = True
    s.cycles.max_bounces = 5; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 2; s.cycles.sample_clamp_indirect = 8; s.cycles.use_light_tree = True
    s.view_settings.view_transform = "Raw"
    return s

def sun_and_sky(s):
    import bpy
    w = bpy.data.worlds.new("dusk"); s.world = w; w.use_nodes = True; nt = w.node_tree
    bg = nt.nodes["Background"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    cr = nt.nodes.new("ShaderNodeValToRGB"); mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -0.2; mr.inputs["From Max"].default_value = 1.0
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"]); nt.links.new(mr.outputs[0], cr.inputs[0])
    e = cr.color_ramp.elements
    stops = [(0.0, (0.05, 0.035, 0.03)), (0.155, (0.12, 0.07, 0.05)), (0.172, (3.2, 1.25, 0.42)), (0.23, (2.1, 0.95, 0.55)), (0.34, (0.55, 0.50, 0.68)), (0.52, (0.16, 0.26, 0.55)), (1.0, (0.03, 0.07, 0.22))]
    e[0].position, e[0].color = stops[0][0], (*stops[0][1], 1); e[1].position, e[1].color = stops[-1][0], (*stops[-1][1], 1)
    for pos, c in stops[1:-1]:
        q = e.new(pos); q.color = (*c, 1)
    # thin lit clouds near the horizon
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 3.0; nz.inputs["Detail"].default_value = 7
    st = nt.nodes.new("ShaderNodeVectorMath"); st.operation = "MULTIPLY"; st.inputs[1].default_value = (1, 1, 7)
    nt.links.new(tc.outputs["Generated"], st.inputs[0]); nt.links.new(st.outputs[0], nz.inputs["Vector"])
    m2 = nt.nodes.new("ShaderNodeMapRange"); m2.inputs["From Min"].default_value = 0.45; m2.inputs["From Max"].default_value = 0.72; m2.inputs["To Min"].default_value = 1.0; m2.inputs["To Max"].default_value = 0.45
    nt.links.new(nz.outputs["Fac"], m2.inputs["Value"])
    mul = nt.nodes.new("ShaderNodeVectorMath"); mul.operation = "SCALE"
    nt.links.new(cr.outputs[0], mul.inputs[0]); nt.links.new(m2.outputs[0], mul.inputs["Scale"]); nt.links.new(mul.outputs[0], bg.inputs["Color"])
    L = bpy.data.lights.new("sun", "SUN"); L.energy = 3.2; L.color = (1.0, 0.55, 0.26); L.angle = 0.02
    o = bpy.data.objects.new("sun", L); s.collection.objects.link(o)
    d = unit(V(*bl((-1.0, 0.24, 0.20))))
    from mathutils import Vector
    o.rotation_euler = Vector(d).to_track_quat("Z", "Y").to_euler()

def area(s, p, look, size, col, watts, shape="SQUARE", cam=True):
    import bpy
    from mathutils import Vector
    L = bpy.data.lights.new("a", "AREA"); L.shape = "RECTANGLE"; L.size, L.size_y = size; L.color = col; L.energy = watts
    o = bpy.data.objects.new("a", L); s.collection.objects.link(o)
    o.location = bl(p); o.rotation_euler = (-(Vector(bl(look)) - Vector(bl(p)))).to_track_quat("Z", "Y").to_euler()
    o.visible_camera = cam
    return o

def building(s):
    """walls, frame, roof, doors, crane bridge and what stands about, all far from the ship"""
    M = dict(wall=mat("wall", (0.20, 0.21, 0.22), 0.55, 0.3, noise=0.22, scale=0.12), steel=mat("steel", (0.09, 0.095, 0.10), 0.55, 0.5, noise=0.2, scale=0.5),
             white=mat("white", (0.42, 0.42, 0.40), 0.7, noise=0.1, scale=0.1), yellow=mat("yellow", (0.55, 0.30, 0.01), 0.5), dark=mat("dark", (0.03, 0.03, 0.035), 0.7),
             ss=mat("ss", (0.55, 0.53, 0.50), 0.28, 1.0, noise=0.08, scale=0.3), concrete=mat("concrete", (0.14, 0.13, 0.12), 0.75, noise=0.3, scale=0.15),
             lamp=mat("lamp", (0.8, 0.8, 0.8), 0.5, emit=(1.0, 0.86, 0.66), power=22), strip=mat("strip", (0.8, 0.8, 0.8), 0.5, emit=(0.82, 0.90, 1.0), power=7),
             window=mat("window", (0.02, 0.02, 0.03), 0.1, emit=(0.14, 0.24, 0.50), power=1.1), office=mat("office", (0.1, 0.1, 0.1), 0.5, emit=(1.0, 0.72, 0.40), power=2.2),
             ground=mat("ground", (0.045, 0.035, 0.03), 0.9, noise=0.3, scale=0.05), far=mat("far", (0.03, 0.025, 0.03), 0.8), red=mat("red", (0.1, 0, 0), 0.5, emit=(1, 0.05, 0.02), power=20))
    groups = {k: Mesh(k) for k in M}
    def box(k, c, size, r=0.0, R=None): rbox(groups[k], c, size, (1, 1, 1), 0, r, R, 1)
    def beam(k, a, b, w):
        a, b = V(*a), V(*b); d = b - a; L = np.linalg.norm(d); y = d / L
        x = unit(np.cross(y, (0, 0, 1) if abs(y[2]) < 0.9 else (1, 0, 0))); R = np.stack([x, y, np.cross(x, y)], 1)
        box(k, (a + b) / 2, (w, L, w), 0, R)
    F, Ht = FLOOR, FLOOR + HH
    box("concrete", (0, F - 0.55, 0), (2 * HX + 4, 1, 2 * HZ + 4))
    # walls with their ribbed cladding; doors: a great one towards -x, a narrower one towards +x
    doors = {0: (-27.0, 27.0, 62.0), 1: (20.0, 44.0, 40.0)}
    for wall, (axis, sgn) in enumerate(((0, -1), (0, 1), (2, -1), (2, 1))):
        dist = HX if axis == 0 else HZ; span = HZ if axis == 0 else HX
        def P(u, y, depth=0.0):
            p = [0, y, 0]; p[axis] = sgn * (dist - depth); p[2 - axis] = u; return tuple(p)
        S = lambda du, dy, dd: tuple([dd, dy, du] if axis == 0 else [du, dy, dd])
        d = doors.get(wall)
        if d:
            a, b, h = d
            box("wall", P((-span + a) / 2, F + HH / 2), S(a + span, HH, 0.4))
            box("wall", P((b + span) / 2, F + HH / 2), S(span - b, HH, 0.4))
            box("wall", P((a + b) / 2, F + (h + HH) / 2), S(b - a, HH - h, 0.4))
            for u in (a, b):
                box("steel", P(u, F + h / 2, 0.4), S(1.4, h, 1.0))
                for k in range(3):          # the folded-back leaves of the door
                    box("wall", P(u + (-1 if u == a else 1) * (2.0 + k * 1.3), F + h / 2, 1.0 + k * 0.7), S(2.6, h, 0.25))
                    for y in np.arange(F + 4, F + h, 6.5): box("steel", P(u + (-1 if u == a else 1) * (2.0 + k * 1.3), y, 1.2 + k * 0.7), S(2.6, 0.3, 0.2))
            box("steel", P((a + b) / 2, F + h + 0.6, 0.5), S(b - a + 3, 1.4, 1.2))
            box("yellow", P((a + b) / 2, F + h - 0.5, 0.9), S(b - a, 0.5, 0.2))
        else:
            box("wall", P(0, F + HH / 2), S(2 * span, HH, 0.4))
        for u in np.arange(-span, span + 0.1, 1.5):
            if d and d[0] - 0.5 < u < d[1] + 0.5:
                box("wall", P(u, F + (d[2] + HH) / 2, 0.3), S(0.35, HH - d[2], 0.22))
            else:
                box("wall", P(u, F + HH / 2, 0.3), S(0.35, HH, 0.22))
        for u in np.arange(-span + 6, span - 1, 12.5):
            if d and d[0] - 2 < u < d[1] + 2: continue
            for dd in (0.75, 2.05): box("steel", P(u, F + HH / 2, dd), S(0.9, HH, 0.14))
            box("steel", P(u, F + HH / 2, 1.4), S(0.14, HH, 1.3))
            for y in (F + 9.0, F + 33.0):   # tall tube fittings on the columns: the long streaks in the steel
                box("dark", P(u, y, 2.2), S(0.55, 8.4, 0.12)); box("strip", P(u, y, 2.3), S(0.28, 8.0, 0.08))
        for y in (F + 14.0, F + 30.0, F + 46.0):   # galleries
            for a, b in ([(-span, span)] if not d or y > F + d[2] else [(-span, d[0] - 5), (d[1] + 5, span)]):
                if b - a < 3: continue
                box("steel", P((a + b) / 2, y, 2.6), S(b - a, 0.35, 3.4))
                for hh in (0.6, 1.15): box("yellow", P((a + b) / 2, y + hh, 4.25), S(b - a, 0.09, 0.09))
                for u in np.arange(a, b, 2.0): box("yellow", P(u, y + 0.62, 4.25), S(0.08, 1.15, 0.08))
                for u in np.arange(a + 3, b, 11.0): box("lamp", P(u, y - 0.3, 3.4), S(0.9, 0.12, 0.4))
        for u in np.arange(-span + 3, span - 3, 9.0):      # high windows
            box("window", P(u, F + 69, 0.25), S(6.5, 7.0, 0.1))
            for du in (-1.1, 1.1): box("steel", P(u + du, F + 69, 0.35), S(0.14, 7.0, 0.12))
            box("steel", P(u, F + 69, 0.35), S(6.5, 0.14, 0.12))
        if wall in (2, 3):                                  # lit offices above the floor
            for u in np.arange(-48, 36, 4.2):
                if rnd.random() < 0.7: box("office", P(u, F + 16.2, 0.45), S(2.6, 1.8, 0.1))
    # roof: trusses, purlins, high-bay lamps
    box("steel", (0, Ht + 0.6, 0), (2 * HX, 0.6, 2 * HZ))
    for x in np.arange(-HX + 6, HX, 12.5):
        for y in (Ht - 4.5, Ht - 0.5): beam("steel", (x, y, -HZ), (x, y, HZ), 0.55)
        for i, z in enumerate(np.arange(-HZ, HZ - 1, 6.0)):
            beam("steel", (x, Ht - 4.5, z), (x, Ht - 0.5, z), 0.3)
            beam("steel", (x, Ht - 4.5, z), (x, Ht - 0.5, z + 6), 0.25) if i % 2 else beam("steel", (x, Ht - 0.5, z), (x, Ht - 4.5, z + 6), 0.25)
        for z in np.arange(-HZ + 12.5, HZ - 5, 18.0):
            revolve(groups["dark"], [(0.9, Ht - 5.6), (0.55, Ht - 4.9), (0.12, Ht - 4.6)], (1, 1, 1), 0, 12, at=(x, 0, z))
            revolve(groups["lamp"], [(0.01, Ht - 5.55), (0.75, Ht - 5.55)], (1, 1, 1), 0, 12, at=(x, 0, z))
    for z in np.arange(-HZ, HZ + 1, 9.0): beam("steel", (-HX, Ht - 0.2, z), (HX, Ht - 0.2, z), 0.35)
    # the crane bridge over the ship
    cy = Ht - 8.0
    for x in (-2.6, 2.6): box("yellow", (x, cy, 0), (1.3, 2.6, 2 * HZ - 1), 0.1)
    box("yellow", (0, cy - 0.2, 0), (7.0, 1.6, 4.0), 0.3); box("dark", (0, cy - 1.3, 0), (2.4, 1.0, 2.4), 0.2)
    for z in (-HZ + 1, HZ - 1): box("yellow", (0, cy - 0.5, z), (8.0, 1.8, 1.6), 0.2)
    for z in (-HZ + 3, HZ - 3): beam("steel", (-HX, cy - 2.0, z), (HX, cy - 2.0, z), 0.8)
    for x in (-2.6, 2.6): box("red", (x, cy - 1.45, 14), (0.3, 0.2, 0.3))
    # what stands about: ring barrels, a dome on its jig, a nose section, crates, towers
    def barrel(x, z, h, r=4.5, k="ss", y=F):
        pr = []
        for i in range(int(h / 1.83) + 1):
            yy = y + 0.3 + i * 1.83
            pr += [(r, yy), (r + 0.05, yy + 0.04), (r, yy + 0.08)]
        revolve(groups[k], pr, (1, 1, 1), 0, 72, at=(x, 0, z))
        revolve(groups["dark"], [(r + 0.3, y), (r + 0.3, y + 0.3), (r - 0.3, y + 0.3)], (1, 1, 1), 0, 48, at=(x, 0, z))
    barrel(-46, -48, 9.2); barrel(-30, -55, 5.5); barrel(-55, 46, 16.5); barrel(32, 56, 3.7); barrel(52, -46, 7.3)
    nose = [(max(0.05, 4.5 * max(0, 1 - (i / 20) ** 1.9) ** 0.72), F + 3.6 + 13.4 * i / 20) for i in range(21)]
    revolve(groups["ss"], [(4.5, F + 0.3)] + nose, (1, 1, 1), 0, 72, at=(-38, 0, 52), sharp=False)
    dm = [(4.5 * math.cos(t), F + 1.6 + 2.7 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 14)]
    revolve(groups["ss"], dm, (1, 1, 1), 0, 72, at=(18, 0, -55), sharp=False)
    revolve(groups["yellow"], [(4.8, F), (4.8, F + 1.6), (4.2, F + 1.6)], (1, 1, 1), 0, 32, at=(18, 0, -55))
    for _ in range(90):
        x, z = rnd.uniform(-66, 66), rnd.choice((-1, 1)) * rnd.uniform(58, 71)
        sz = (rnd.uniform(1, 4), rnd.uniform(0.8, 3), rnd.uniform(1, 3))
        box(rnd.choice(("white", "dark", "yellow", "steel", "white", "ss")), (x, F + sz[1] / 2, z), sz, 0.1, rot((0, 1, 0), rnd.uniform(-0.3, 0.3)))
    for x, z, n in ((-58, -16, 12), (40, -62, 8), (-14, 66, 6)):     # access towers
        for dx in (-2, 2):
            for dz in (-2, 2): beam("steel", (x + dx, F, z + dz), (x + dx, F + n * 3, z + dz), 0.25)
        for i in range(n):
            y = F + i * 3
            box("steel", (x, y + 3, z), (4.6, 0.15, 4.6))
            for a, b in (((-2, -2), (2, -2)), ((2, -2), (2, 2)), ((2, 2), (-2, 2)), ((-2, 2), (-2, -2))):
                beam("yellow", (x + a[0], y + 4.1, z + a[1]), (x + b[0], y + 4.1, z + b[1]), 0.09)
                beam("steel", (x + a[0], y, z + a[1]), (x + b[0], y + 3, z + b[1]), 0.12)
            box("lamp", (x + 2.1, y + 2.6, z), (0.15, 0.2, 1.0))
    # outside, beyond the great door: ground, tanks, a launch tower, low buildings, floodlights
    box("ground", (-HX - 600, F - 0.8, 0), (1200, 1, 1600))
    for i in range(9):
        x, z = -HX - rnd.uniform(110, 420), rnd.uniform(-240, 240)
        r, h = rnd.uniform(5, 11), rnd.uniform(9, 30)
        revolve(groups["far"], [(r, F), (r, F + h), (r * 0.6, F + h + r * 0.4), (0.1, F + h + r * 0.5)], (1, 1, 1), 0, 20, at=(x, 0, z))
        box("lamp", (x + r, F + h, z), (0.6, 0.6, 0.6))
    tx, tz = -HX - 250, -34
    for dx in (-6, 6):
        for dz in (-6, 6): beam("far", (tx + dx, F, tz + dz), (tx + dx * 0.7, F + 130, tz + dz * 0.7), 1.3)
    for i in range(14):
        y = F + i * 9.2; k = 1 - 0.3 * i / 14.0
        for a, b in (((-6, -6), (6, -6)), ((6, -6), (6, 6)), ((6, 6), (-6, 6)), ((-6, 6), (-6, -6))):
            beam("far", (tx + a[0] * k, y, tz + a[1] * k), (tx + b[0] * k, y + 9.2, tz + b[1] * k), 0.6)
            beam("far", (tx + a[0] * k, y, tz + a[1] * k), (tx + b[0] * k, y, tz + b[1] * k), 0.6)
    box("red", (tx, F + 131, tz), (1.6, 1.6, 1.6))
    for i in range(24):
        x, z = -HX - rnd.uniform(60, 500), rnd.uniform(-320, 320)
        sz = (rnd.uniform(10, 30), rnd.uniform(4, 12), rnd.uniform(10, 40))
        box("far", (x, F + sz[1] / 2, z), sz)
        for j in range(3): box("lamp", (x + sz[0] / 2 + 0.2, F + rnd.uniform(1, sz[1]), z + rnd.uniform(-sz[2], sz[2]) / 2), (0.2, 0.5, 1.2))
    for z in (-22, 18, 30):
        beam("steel", (-HX - 45, F, z), (-HX - 45, F + 24, z), 0.5); box("lamp", (-HX - 44.6, F + 24, z), (0.4, 1.0, 2.4))
    for i in range(3):              # that bank, as the eye and the steel see it: rows of heads on a frame
        for j in range(12): box("lamp", (48 + (i - 1) * 2.4, 19 + j * 2.8, -52), (1.5, 1.5, 0.2))
        box("steel", (48 + (i - 1) * 2.4, F + 25, -52.4), (0.35, 50, 0.35))
    for k, g in groups.items():
        if g.n: obj(g.done(), M[k])
    # light: what the lamps give, as a few big soft sources (the small emitters are for the eye and the reflections)
    for x in (-42, 0, 42):
        for z in (-38, 38):
            area(s, (x, Ht - 6.5, z), (x, 0, z), (9, 9), (1.0, 0.84, 0.62), 5200, cam=False)
    area(s, (0, Ht - 12, 0), (0, 0, 0), (10, 10), (1.0, 0.9, 0.74), 3000, cam=False)
    area(s, (48, 34, -52), (0, 20, 0), (7, 34), (0.80, 0.88, 1.0), 9000, cam=False)  # a tall bank of floods: the key on the steel
    area(s, (-20, 30, -71), (-20, 20, 0), (3, 40), (1.0, 0.80, 0.55), 3600)
    area(s, (30, 26, 71), (0, 18, 0), (26, 6), (0.62, 0.74, 1.0), 2600)

def encode(path_exr, path_webp, quality=90, scale=1.0):
    import bpy
    img = bpy.data.images.load(path_exr)
    w, h = img.size
    px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px)
    c = np.clip(px.reshape(h, w, 4)[..., :3] * scale, 0, 60)
    d = (c / (1 + c)) ** (1 / 2.2)
    g = np.random.RandomState(7)
    d = np.clip(d + (g.rand(h, w, 1) - g.rand(h, w, 1)) / 255, 0, 1)
    out = bpy.data.images.new("o", w, h, alpha=False, float_buffer=False)
    out.pixels.foreach_set(np.concatenate([d, np.ones((h, w, 1))], 2).astype(np.float32).ravel())
    out.filepath_raw = path_webp; out.file_format = "WEBP"
    out.save(quality=quality)
    print(os.path.basename(path_webp), os.path.getsize(path_webp), "bytes", w, h)

def render(s, path, w, h, samples):
    import bpy
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.cycles.samples = samples
    s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "16"
    s.render.filepath = path
    t = time.time(); bpy.ops.render.render(write_still=True); print("rendered", path, round(time.time() - t), "s")

def pano(test):
    import bpy
    s = scene(); sun_and_sky(s); building(s)
    cam = bpy.data.cameras.new("c"); cam.type = "PANO"
    try: cam.panorama_type = "EQUIRECTANGULAR"
    except AttributeError: cam.cycles.panorama_type = "EQUIRECTANGULAR"
    cam.clip_end = 3000
    o = bpy.data.objects.new("c", cam); s.collection.objects.link(o); s.camera = o
    o.location = bl(EYE); o.rotation_euler = (math.pi / 2, 0, -math.pi / 2)   # looks towards +x, up is up
    exr = os.path.join(TMP, "pano.exr")
    render(s, exr, 768 if test else 2560, 384 if test else 1280, 24 if test else 32)
    encode(exr, os.path.join(TMP if test else DATA, "hall_pano.webp"), 88)

def floor(test):
    import bpy
    s = scene(); sun_and_sky(s); building(s)
    M = mat("gear", (0.2, 0.2, 0.2), 0.6)
    for m in gear() + load_ship():
        o = obj(m, M); o.visible_camera = False
    for p, d in LAMPS:
        area(s, p, tuple(V(*p) + V(*d) * 5), (0.9, 0.35), (1.0, 0.86, 0.66), 260, cam=False)
    for o in list(s.collection.objects):
        if o.type == "MESH" and o.name.startswith("concrete"): bpy.data.objects.remove(o)
    fm = mat("slab", (0.16, 0.152, 0.14), 0.62, noise=0.34, scale=0.22)
    fl = Mesh("slab"); poly_prism(fl, [(-75, -75), (75, -75), (75, 75), (-75, 75)], 0.4, (1, 1, 1), 0, at=(0, FLOOR - 0.2, 0), R=rot((1, 0, 0), -math.pi / 2)); obj(fl.done(), fm)
    # paint and joints on the slab
    paint = mat("paint", (0.55, 0.36, 0.02), 0.5, noise=0.35, scale=2.0); joint = mat("joint", (0.03, 0.028, 0.026), 0.8); white = mat("wp", (0.45, 0.45, 0.42), 0.55, noise=0.3, scale=2.0)
    P, J, Wm = Mesh("p"), Mesh("j"), Mesh("w")
    revolve(P, [(7.0, FLOOR + 0.004), (7.22, FLOOR + 0.004)], (1, 1, 1), 0, 120)
    revolve(Wm, [(11.0, FLOOR + 0.004), (11.1, FLOOR + 0.004)], (1, 1, 1), 0, 160)
    for x in (-18, 18): rbox(P, (x, FLOOR + 0.003, 0), (0.2, 0.006, 80), (1, 1, 1), 0)
    for u in range(-36, 37, 6):
        rbox(J, (u + 3, FLOOR + 0.002, 0), (0.035, 0.004, 90), (1, 1, 1), 0); rbox(J, (0, FLOOR + 0.0021, u + 3), (90, 0.004, 0.035), (1, 1, 1), 0)
    for k in range(10): rbox(Wm, (13 + k * 0.9, FLOOR + 0.004, -14), (0.45, 0.006, 3.0), (1, 1, 1), 0, 0, rot((0, 1, 0), 0.6))
    obj(P.done(), paint); obj(J.done(), joint); obj(Wm.done(), white)
    cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 72.0
    o = bpy.data.objects.new("c", cam); s.collection.objects.link(o); s.camera = o
    o.location = bl((0, FLOOR + 1.0, 0)); o.rotation_euler = (0, 0, 0)     # down -Z; image right = +x, up = -z
    cam.clip_start = 0.01
    exr = os.path.join(TMP, "floor.exr")
    render(s, exr, 512 if test else 1536, 512 if test else 1536, 24 if test else 40)
    encode(exr, os.path.join(TMP if test else DATA, "hall_floor.webp"), 90)

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")] or ["geo", "pano", "floor"]
    test = "--test" in sys.argv
    if "geo" in args:
        ms = gear(); shade_gear(ms)
        pack(ms, os.path.join(DATA, "hall.bin"), dict(floor=FLOOR, box=[HX, HZ, HH], eye=EYE, floorSpan=72.0, lamps=LAMPS))
    if "pano" in args: pano(test)
    if "floor" in args: floor(test)
