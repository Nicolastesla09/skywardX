"""SKY-243: the cockpit, piece by piece. An observation deck one flies: bolted dark frames around big panes, three
display units with real switches below them, a warm white lining behind.
Metres, eye at the origin, y up, the ship looks to -z."""
import math
import numpy as np
from cockpit_lib import V, unit, rot, frame, Xf, Mesh, Pen, round_poly, rect, ring_between

# ------------------------------------------------------------------------------------------------ materials
FRAME, GASKET, LINING, GRAPHITE, CLOTH, ALLOY, BLUE, AMBER, HATCH, LABEL, KEYCAP, LAMP, LED, RUBBER, WHITE, CABLE, STEEL, RECESS, \
    ENGRAVE, THREAD, VELCRO, DECK = range(22)
DECALS = (LABEL, ENGRAVE)                                   # drawn blended, after everything else
# colour of each as light meets it (linear), roughness, metalness, detail map (0 paint, 1 weave, 2 brushed), its strength
MATS = [
    ((.036, .039, .045), .42, .50, 0, .55),                 # FRAME    black anodised
    ((.008, .008, .009), .70, .00, 0, .35),                 # GASKET
    ((.52, .485, .42), .74, .00, 1, .32),                  # LINING   warm white composite cloth
    ((.055, .061, .071), .52, .10, 0, .45),                 # GRAPHITE console paint
    ((.016, .016, .018), .93, .00, 1, 1.0),                 # CLOTH    glareshield
    ((.46, .46, .45), .34, 1.0, 2, .60),                    # ALLOY
    ((.018, .085, .25), .34, .75, 2, .35),                  # BLUE     handrails
    ((.72, .33, .020), .46, .00, 0, .50),                   # AMBER
    ((.60, .42, .030), .50, .00, 0, .40),                   # HATCH    (with black stripes)
    ((.62, .60, .55), .60, .00, 0, .20),                    # LABEL
    ((.050, .054, .062), .42, .00, 0, .30),                 # KEYCAP
    ((.90, .70, .42), .60, .00, 0, .00),                    # LAMP
    ((.10, .08, .05), .30, .00, 0, .00),                    # LED
    ((.016, .016, .017), .62, .00, 1, .50),                 # RUBBER
    ((.50, .48, .43), .80, .00, 1, .80),                    # WHITE    soft covers
    ((.26, .25, .23), .85, .00, 1, .90),                    # CABLE
    ((.30, .30, .31), .30, 1.0, 2, .40),                    # STEEL    fasteners
    ((.004, .004, .005), .90, .00, 0, .00),                 # RECESS
    ((.60, .60, .56), .55, .00, 0, .00),                    # ENGRAVE  white lettering
    ((.11, .10, .085), .80, .00, 0, .00),                   # THREAD
    ((.36, .28, .16), .95, .00, 1, 1.0),                    # VELCRO
    ((.028, .029, .032), .66, .20, 0, .90),                 # DECK
]

# LED tags (the shader holds one level for each)
LED_CHARGE = 1          # 1..8
LED_ARMED, LED_GREEN, LED_AMBER, LED_STRIP = 9, 10, 11, 12
TAG_SPEED, TAG_JUMP, TAG_MAP, TAG_LOG = 24, 25, 26, 27      # hover groups

# ------------------------------------------------------------------------------------------------ labels
LABELS = {}          # name -> dict(text, w, h [mm], style)


def label(name, text, w, h, style="plate"):
    LABELS[name] = dict(text=text, w=w, h=h, style=style)
    return name


for i in range(1, 9):
    label("n%d" % i, str(i), 12, 10, "plate")
for c in "ABCDEFGH":
    label("l" + c, c, 11, 11, "plate")
label("win1", "CỬA SỔ 1 · WINDOW 1", 92, 13)
label("win2", "CỬA SỔ 2 · WINDOW 2", 92, 13)
label("win3", "CỬA SỔ 3 · WINDOW 3", 92, 13)
label("win4", "CỬA SỔ 4 · WINDOW 4", 92, 13)
label("pane", "KÍNH HAI LỚP · KHÔNG TỲ TAY\nDOUBLE PANE · DO NOT LEAN", 100, 22)
label("speed", "TỐC ĐỘ · SPEED", 82, 13, "engrave")
label("jump", "BƯỚC NHẢY · JUMP", 92, 13, "engrave")
label("fiction", "HƯ CẤU · FICTION", 66, 9, "engrave")
label("map", "BẢN ĐỒ\nMAP", 30, 22, "key")
label("log", "NHẬT KÝ\nLOG", 30, 22, "key")
label("fast", "NHANH", 24, 8, "engrave")
label("slow", "CHẬM", 24, 8, "engrave")
for i in range(5):
    label("g%d" % i, str(i + 1), 8, 9, "engrave")
label("charge", "NẠP · CHARGE", 46, 8, "engrave")
label("breakers", "NGẮT MẠCH · BREAKERS", 110, 12, "engrave")
label("lights", "ĐÈN BUỒNG · LIGHTS", 84, 9, "engrave")
label("air", "THÔNG GIÓ · AIR", 64, 9, "engrave")
label("power", "NGUỒN · POWER", 62, 9, "engrave")
label("radio", "LIÊN LẠC · RADIO", 68, 9, "engrave")
label("att", "TƯ THẾ · ATT HOLD", 72, 9, "engrave")
label("dock", "GHÉP NỐI · DOCK", 66, 9, "engrave")
label("heat", "SƯỞI KÍNH · PANE HEAT", 90, 9, "engrave")
label("shade", "CHE NẮNG · SHADE", 70, 9, "engrave")
label("onoff", "BẬT          TẮT", 70, 7, "engrave")
label("unit1", "MÀN 1", 26, 7, "engrave")
label("unit2", "MÀN 2", 26, 7, "engrave")
label("unit3", "MÀN 3", 26, 7, "engrave")
label("o2", "MẶT NẠ DƯỠNG KHÍ\nOXYGEN MASK", 120, 34, "amber")
label("fire", "BÌNH CỨU HỎA\nFIRE EXTINGUISHER", 110, 32, "amber")
label("hatch", "CỬA KHOANG · HATCH\nKIỂM ÁP TRƯỚC KHI MỞ", 170, 44)
label("stow", "TỦ CẤT · STOWAGE", 100, 18)
label("kit", "Y TẾ · MEDICAL", 90, 18)
label("food", "LƯƠNG THỰC · FOOD", 82, 14)
label("tools", "DỤNG CỤ · TOOLS", 82, 14)
label("clothes", "ÁO QUẦN · CLOTHES", 82, 14)
label("cables", "DÂY CÁP · CABLES", 82, 14)
label("audio", "TAI NGHE\nAUDIO", 52, 20, "engrave")
label("data", "DỮ LIỆU\nDATA", 52, 20, "engrave")
label("hand", "TAY VỊN · HANDHOLD", 90, 11)
label("cover", "CHE ỐNG ÁP · LINE COVER", 96, 12)
label("panelA", "A1", 18, 11)
label("panelB", "A2", 18, 11)
label("panelC", "B1", 18, 11)
label("panelD", "B2", 18, 11)


class Ship:
    def __init__(s, lod=1.0, rects=None):
        s.lod = lod
        s.fine = lod >= 1
        s.rects = rects or {}                                # label -> uv rectangle
        s.meshes = {}
        s.pen("main")
        s.panes = []                                         # dict(F, loop, out, sky group)
        s.lamps = []                                         # (pos, normal, w, h, strength) for the bake and highlights
        s.hit = {}
        s.units = {}
        s.parts = {}

    def pen(s, name):
        if name not in s.meshes:
            s.meshes[name] = Mesh(name)
        return Pen(s.meshes[name], s.lod)

    def text(s, g, name, c, F, scale=1.0, lift=.0006, **kw):
        """label `name` centred at c, facing F's third column"""
        L = LABELS[name]
        w, h = L["w"] / 1000 * scale, L["h"] / 1000 * scale
        mat = ENGRAVE if L["style"] in ("engrave", "key") else LABEL
        g.decal(np.asarray(c, float) + F[:, 2] * lift, F, w, h, s.rects.get(name, (0, 0, 1, 1)), mat, dens=.2, **kw)

    # ------------------------------------------------------------------------------------------ fasteners
    def bolt(s, g, p, n, r=.0058, wear=0.0, deep=True):
        """a socket-head cap screw sitting in a recess"""
        F = frame(n)
        n = F[:, 2]
        g.lathe([(r * 1.62, 0), (r * 1.48, .0022), (r * 1.22, .0022), (r * 1.14, .0003)], FRAME, at=p, axis=n, n=12, dens=.4)
        g.disc(p + n * .00035, n, r * 1.16, RECESS, seg=12, dens=.2)
        g.lathe([(r, .0002), (r, .0034), (r * .82, .0042)], STEEL, at=p, axis=n, n=12, dens=.3)
        if s.fine:
            a = np.arange(6) * math.pi / 3
            hexa = p + n * .00422 + (np.cos(a)[:, None] * F[:, 0] + np.sin(a)[:, None] * F[:, 1]) * r * .46
            g.disc(p + n * .0042, n, r * .82, STEEL, seg=12, dens=.3)
            g.poly(hexa + n * .00006, n, RECESS, dens=.2)
        else:
            g.disc(p + n * .0042, n, r * .82, STEEL, seg=8, dens=.3)

    def screw(s, g, p, n, r=.0042, ang=0.0):
        """a slotted captive screw with its washer"""
        F = frame(n)
        n = F[:, 2]
        g.cyl(p, n, r * 1.5, .0009, ALLOY, n=10, bevel=.0004, dens=.3)
        g.cyl(p + n * .0009, n, r, .0016, STEEL, n=10, bevel=.0007, dens=.3)
        if s.fine:
            a = math.radians(ang)
            d, e = F[:, 0] * math.cos(a) + F[:, 1] * math.sin(a), -F[:, 0] * math.sin(a) + F[:, 1] * math.cos(a)
            q = p + n * .00256
            g.quad(q - d * r * .85 - e * r * .17, q + d * r * .85 - e * r * .17, q + d * r * .85 + e * r * .17, q - d * r * .85 + e * r * .17, RECESS, n=n, dens=.2)

    def led(s, g, p, n, tag, r=.0042):
        g.lathe([(r * 1.75, 0), (r * 1.6, .0028), (r * 1.15, .0030), (r, .0012)], ALLOY, at=p, axis=n, n=12, dens=.4)
        g.lathe([(r, .0012), (r * .8, .0036), (0, .0044)], LED, at=p, axis=n, n=12, tag=tag, smooth=(1,), dens=.4)

    # ------------------------------------------------------------------------------------------ switches
    def toggle(s, g, p, F, up=True, guard=True, wear=.8):
        """a toggle with its two guard loops; F = (right, up, out)"""
        r, u, n = F[:, 0], F[:, 1], F[:, 2]
        g.cyl(p, n, .0095, .0028, ALLOY, n=20, bevel=.0009)
        g.cyl(p + n * .0028, n, .0062, .004, STEEL, n=6, bevel=.001)
        g.cyl(p + n * .0068, n, .0044, .0022, STEEL, n=12, bevel=.0006)
        d = unit(n + u * (.55 if up else -.55))
        base = p + n * .0085
        g.lathe([(.0028, 0), (.0024, .006), (.0038, .015), (.0041, .0185), (.0026, .0215), (0, .0222)], ALLOY, at=base, axis=d, n=12,
                smooth=(1, 2, 3, 4), wear=wear)
        if guard:
            for side in (-1, 1):
                x = p + r * side * .0142
                pts = [x - u * .0155, x - u * .0150 + n * .020, x - u * .0095 + n * .0285, x + u * .0095 + n * .0285, x + u * .0150 + n * .020, x + u * .0155]
                g.tube(pts, .0021, ALLOY, n=8, samples=g.seg(22, 8), wear=wear, dens=.4)
                for e in (-1, 1):
                    g.cyl(x + u * e * .0155, n, .0036, .0022, STEEL, n=8, bevel=.0006, dens=.3)

    def knob(s, g, p, n, r=.012, mark=40.0, wear=.7):
        """a knurled rotary knob with a pointer line"""
        F = frame(n)
        n = F[:, 2]
        g.cyl(p, n, r * 1.32, .0016, ALLOY, n=24, bevel=.0006)
        k = g.seg(36, 14)
        a = np.linspace(0, 2 * math.pi, k * 2, endpoint=False)
        rad = np.where(np.arange(k * 2) % 2 == 0, r, r * .93)
        ring = lambda h, f: p + n * h + (np.cos(a) * rad * f)[:, None] * F[:, 0] + (np.sin(a) * rad * f)[:, None] * F[:, 1]
        P = np.stack([ring(.0016, 1.0), ring(.013, .97)])
        nn = np.cos(a)[:, None] * F[:, 0] + np.sin(a)[:, None] * F[:, 1]
        g.grid(P, np.stack([nn, nn]), KEYCAP, closed=True, dens=.4, wear=np.full(2 * (k * 2 + 1), wear * .4))
        g.lathe([(r * .97, .013), (r * .80, .0152), (0, .0158)], KEYCAP, at=p, axis=n, n=24, wear=[wear, wear, 0])
        t = math.radians(mark)
        d, e = F[:, 0] * math.sin(t) + F[:, 1] * math.cos(t), F[:, 0] * math.cos(t) - F[:, 1] * math.sin(t)
        q = p + n * .0161
        g.quad(q + d * r * .2 - e * .0009, q + d * r * .74 - e * .0009, q + d * r * .74 + e * .0009, q + d * r * .2 + e * .0009, ENGRAVE_SOLID, n=n, dens=.3)

    def key(s, g, p, F, w, h, proud=.0045, mat=KEYCAP, tag=0, wear=.6, legend=True):
        r, u, n = F[:, 0], F[:, 1], F[:, 2]
        g.box(p + n * (proud / 2 - .0005), (w, h, proud + .001), mat, r=.0016, R=F, seg=2, wear=wear, tag=tag, skip=("-z",))
        if legend and s.fine:
            g.quad(p + n * (proud + .0002) - r * w * .22 - u * .0006, p + n * (proud + .0002) + r * w * .22 - u * .0006,
                   p + n * (proud + .0002) + r * w * .22 + u * .0006, p + n * (proud + .0002) - r * w * .22 + u * .0006, ENGRAVE_SOLID, n=n, dens=.3, tag=tag)

    def breaker(s, g, p, n, pulled=False):
        h = .006 if not pulled else .011
        g.cyl(p, n, .0072, .002, ALLOY, n=12, bevel=.0005, dens=.4)
        if pulled:
            g.cyl(p + unit(n) * .002, n, .0036, .0045, WHITE, n=10, bevel=.0003, dens=.3)
        g.lathe([(.0052, h), (.0052, h + .0055), (.0038, h + .0072), (0, h + .0074)], KEYCAP, at=p, axis=n, n=12, wear=.3)
        g.cyl(p + unit(n) * .002, n, .0034, h - .002, STEEL, n=8, bevel=.0002, dens=.2)

    # ------------------------------------------------------------------------------------------ windows
    def window(s, F, corners, radius, name, sky, bolts=.060, number=0):
        """F = (origin, right, up, normal to the viewer); corners: the opening in the plane, counter-clockwise"""
        g = s.pen("main")
        O, r, u, n = (np.asarray(x, float) for x in F)
        loop, out = round_poly(corners, radius, seg=g.seg(14, 6), step=.09)
        FR = (O, r, u, n)
        K = .80                                                 # how far the frame reaches out from the glass
        sw = lambda prof, mat, **kw: g.sweep(loop, out, FR, [(o * K, d) for o, d in prof], mat, **kw)
        sw([(0, -.066), (0, -.024)], FRAME)                                   # reveal
        sw([(0, -.024), (.0028, -.0165), (.0075, -.0135), (.012, -.0158), (.012, -.021)], GASKET, smooth=(1, 2, 3))
        sw([(.012, -.021), (.021, -.021)], RECESS)
        sw([(.021, -.021), (.021, -.0045), (.0245, -.001), (.0305, -.001)], FRAME, wear=[0, 0, .15, 0])
        sw([(.0305, -.001), (.0325, .0095), (.036, .013)], FRAME)
        sw([(.036, .013), (.058, .013)], FRAME)
        sw([(.058, .013), (.0615, .0095), (.062, -.001)], FRAME, wear=[0, .12, 0])
        # a thin bare seal ring that the light catches
        sw([(.0262, -.001), (.0268, .0007), (.0288, .0007), (.0294, -.001)], ALLOY, smooth=(1, 2), dens=.5)
        # the second pane's seal, deeper
        sw([(-.0005, -.052), (.0022, -.049), (.0001, -.046)], GASKET, smooth=(1,), dens=.4)
        # bolts, evenly spaced on the flange
        mid = loop + out * (.047 * K)
        seg = np.linalg.norm(np.diff(np.vstack([mid, mid[:1]]), axis=0), axis=1)
        L = seg.sum()
        acc = np.concatenate([[0], np.cumsum(seg)])
        cnt = int(round(L / (bolts if s.fine else bolts * 1.7)))
        for i in range(cnt):
            t = (i + .5) * L / cnt
            j = min(np.searchsorted(acc, t, side="right") - 1, len(mid) - 1)
            a, b = mid[j], mid[(j + 1) % len(mid)]
            q = a + (b - a) * (t - acc[j]) / max(seg[j], 1e-9)
            s.bolt(g, O + r * q[0] + u * q[1] + n * .0131, n, wear=0)
        s.panes.append(dict(O=O - n * .060, r=r, u=u, n=n, loop=loop, out=out, sky=sky, name=name, corners=np.asarray(corners, float),
                            radius=float(np.mean(np.broadcast_to(radius, len(corners))))))
        return loop + out * (.0618 * K)

    def facet(s, F, hole, polygon, mat=FRAME, dens=1.0, extra=48):
        g = s.pen("main")
        O, r, u, n = (np.asarray(x, float) for x in F)
        A, B = ring_between(hole, polygon, extra=extra)
        P = np.stack([O + A[:, :1] * r + A[:, 1:] * u, O + B[:, :1] * r + B[:, 1:] * u])
        g.grid(P, np.tile(n, P.shape[:2] + (1,)), mat, closed=True, dens=dens)

    def rail(s, g, pts, n_off, r=.0135, standoffs=(0.06, .94)):
        """a blue handrail on two or more stand-offs; n_off: from the rail down to what it is bolted on"""
        pts = [np.asarray(p, float) for p in pts]
        g.tube(pts, r, BLUE, n=16, samples=g.seg(48, 12), wear=.35)
        path = np.array(pts)
        acc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        n_off = np.asarray(n_off, float)
        d = unit(n_off)
        for f in standoffs:
            t = f * acc[-1]
            j = min(np.searchsorted(acc, t, side="right") - 1, len(path) - 2)
            p = path[j] + (path[j + 1] - path[j]) * (t - acc[j]) / (acc[j + 1] - acc[j])
            L = np.linalg.norm(n_off)
            g.lathe([(r * .78, 0), (r * .72, L - .006), (r * 1.25, L - .005), (r * 1.25, L)], ALLOY, at=p, axis=d, n=16)
            tan = unit(path[j + 1] - path[j])
            g.cyl(p - tan * .014, tan, r * 1.18, .028, ALLOY, n=20, bevel=.002)
        for p, q in ((path[0], path[1]), (path[-1], path[-2])):
            d = unit(p - q)
            g.lathe([(r * 1.12, -.012), (r * 1.12, 0), (r * .8, .006), (0, .0075)], ALLOY, at=p, axis=d, n=16)

    def cable(s, g, pts, r=.0065, mat=CABLE, clamps=3, normal=(0, 0, 1)):
        pts = [np.asarray(p, float) for p in pts]
        g.tube(pts, r, mat, n=10, samples=g.seg(14 * (len(pts) - 1), 8), dens=.5)
        from cockpit_lib import spline
        path = spline(pts, 200)
        for i in range(clamps):
            k = int((i + .6) / (clamps + .2) * 199)
            d = unit(path[min(k + 2, 199)] - path[max(k - 2, 0)])
            g.cyl(path[k] - d * .006, d, r * 1.32, .012, ALLOY, n=12, bevel=.0012, dens=.4)

    def plate(s, g, c, F, w, h, mat, depth=.008, radius=.008, bevel=.0022, screws=True, inset=.011, **kw):
        """a panel standing on the face whose frame is F, its front at c"""
        r, u, n = F[:, 0], F[:, 1], F[:, 2]
        loop, out = round_poly(rect(w, h), radius, seg=g.seg(6, 3))
        g.slab(loop, out, (np.asarray(c, float), r, u, n), depth, mat, bevel=bevel, **kw)
        if screws:
            for i, (a, b) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
                s.screw(g, np.asarray(c, float) + r * a * (w / 2 - inset) + u * b * (h / 2 - inset), n, r=.0038, ang=30 + 47 * i)

    def quilt(s, g, c, F, w, h, d=.012, puff=.022, cell=.14, mat=LINING, rolls=True):
        """a padded cover: soft rolls side by side between sewn creases (rolls=False: one cushion), its edges turned under"""
        r, u, n = F[:, 0], F[:, 1], F[:, 2]
        c = np.asarray(c, float)
        nx, ny = (1, max(1, int(round(h / cell)))) if rolls else (1, 1)
        cw, ch = w / nx, h / ny
        k = g.seg(10, 5)

        def height(x, y):
            edge = min(1.0, max(0.0, min(w / 2 - abs(x), h / 2 - abs(y)) / .022))
            roll = math.sqrt(max(0.0, 1 - (1 - edge) ** 2))
            p = abs(math.sin(math.pi * (y + h / 2) / ch))
            if not rolls:
                p *= abs(math.sin(math.pi * (x + w / 2) / cw))
            return roll * (d + puff * p ** .42)

        # closer lines near the seams, where the cloth turns
        t = .5 - .5 * np.cos(np.linspace(0, math.pi, k + 1))
        xs = np.concatenate([[-w / 2, -w / 2 + .006, -w / 2 + .013, -w / 2 + .022], np.linspace(-w / 2 + .05, w / 2 - .05, 4),
                             [w / 2 - .022, w / 2 - .013, w / 2 - .006, w / 2]]) if rolls else -w / 2 + t * cw
        ys = np.concatenate([-h / 2 + (j + t[:-1]) * ch for j in range(ny)] + [[h / 2]])
        P = np.zeros((len(xs), len(ys), 3))
        N = np.zeros_like(P)
        e = .006
        for a, x in enumerate(xs):
            for b, y in enumerate(ys):
                dx = (height(min(x + e, w / 2), y) - height(max(x - e, -w / 2), y)) / (2 * e)
                dy = (height(x, min(y + e, h / 2)) - height(x, max(y - e, -h / 2))) / (2 * e)
                P[a, b] = c + r * x + u * y + n * height(x, y)
                N[a, b] = unit(n - r * max(-2.5, min(2.5, dx)) - u * max(-2.5, min(2.5, dy)))
        g.grid(P, N, mat, dens=.9)

    def seam(s, g, c, F, w, h, radius=.016, mat=THREAD, thick=.0014):
        """a sewn line set in from the edge of a soft panel"""
        loop, _ = round_poly(rect(w, h), radius, seg=g.seg(4, 2))
        pts = [np.asarray(c, float) + F[:, 0] * x + F[:, 1] * y for x, y in loop]
        g.tube(pts + pts[:1], thick, mat, n=5, smooth=False, dens=.15)

    def bag(s, g, c, F, w, h, d, name=None):
        """a soft stowage bag held to the wall by two webbing straps"""
        r, u, n = F[:, 0], F[:, 1], F[:, 2]
        c = np.asarray(c, float)
        at = lambda a, b, e: c + r * a + u * b + n * e
        g.box(at(0, 0, d / 2), (w, h, d), WHITE, r=min(d * .48, .028), R=F, seg=4, dens=.6)
        s.quilt(g, at(0, 0, d + .0004), F, w - .040, h - .040, d=.002, puff=.014, mat=WHITE, rolls=False)
        for a in (-.27, .27):
            g.box(at(a * w, 0, d + .0165), (.022, h - .012, .0030), CABLE, r=.0008, R=F, seg=1, dens=.4)
            for b in (-1, 1):
                # the strap runs on over the edge of the bag down to its anchor on the wall
                g.tube([at(a * w, b * (h / 2 - .016), d + .014), at(a * w, b * (h / 2 + .002), d * .75), at(a * w, b * (h / 2 + .012), .010)], .0045,
                       CABLE, n=6, dens=.2)
                g.box(at(a * w, b * (h / 2 + .016), .005), (.030, .014, .008), STEEL, r=.003, R=F, seg=1, dens=.3)
            g.box(at(a * w, -h * .2, d + .0195), (.028, .020, .006), ALLOY, r=.002, R=F, seg=1, wear=.4, dens=.3)
        if name:
            s.plate(g, at(0, h * .17, d + .0205), F, .092, .026, VELCRO, depth=.006, radius=.002, screws=False, dens=.6)
            s.text(g, name, at(0, h * .17, d + .0211), F)

    # ------------------------------------------------------------------------------------------ the whole ship
    def build(s):
        s.windows()
        s.glareshield()
        s.panel()
        s.units_()
        s.throttle()
        s.jumpbox()
        s.pedestal()
        s.sides()
        s.lining()
        return {k: m.done() for k, m in s.meshes.items()}

    # the front, the two canted sides, the upper pane, and the dark structure that holds them
    FOLD = .845
    TY = .735
    SIDE = V(.63, 0, .7766)
    TOPD = V(0, .5, .866)
    TOPL = .66

    def windows(s):
        g = s.pen("main")
        F = (V(0, 0, -1.25), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1))
        hole = s.window(F, [(-.795, -.215), (.795, -.215), (.727, .663), (-.727, .663)], .11, "front", 0)
        s.facet(F, hole, [(-s.FOLD, -.95), (s.FOLD, -.95), (s.FOLD, s.TY), (-s.FOLD, s.TY)])
        zend = -1.25 + s.TOPD[2] * s.TOPL
        yend = s.TY + s.TOPD[1] * s.TOPL
        te = (zend + 1.25) / s.SIDE[2]
        s.te, s.zend, s.yend = te, zend, yend
        s.XE = s.FOLD + s.SIDE[0] * te
        for side in (1, -1):
            d = V(.63 * side, 0, .7766)
            n = V(-.7766 * side, 0, .63)
            r = d * side
            F = (V(s.FOLD * side, 0, -1.25), r, V(0, 1, 0), n)
            m = lambda pts: [(side * a, b) for a, b in pts] if side > 0 else [(side * a, b) for a, b in pts][::-1]
            corners = [(.052, -.37), (.625, -.34), (.625, .845), (.052, .663)]
            hole = s.window(F, m(corners), .095, "right" if side > 0 else "left", 2 if side > 0 else 1)
            s.facet(F, hole, m([(0, -.95), (te, -.95), (te, yend), (0, s.TY)]))
        F = (V(0, s.TY, -1.25), V(1, 0, 0), s.TOPD, V(0, -.866, .5))
        hole = s.window(F, [(-.66, .072), (.66, .072), (.57, .50), (-.57, .50)], .085, "top", 3)
        s.facet(F, hole, [(-s.FOLD, 0), (s.FOLD, 0), (s.XE, s.TOPL), (-s.XE, s.TOPL)])

        # ribs over the folds, bolted
        def rib(a, b, n, w=.040, h=.020, step=.085, bolts=True):
            a, b, n = V(*a), V(*b), unit(n)
            t = unit(b - a)
            L = np.linalg.norm(b - a)
            F = np.stack([unit(np.cross(t, n)), t, n], 1)
            g.box((a + b) / 2 + n * h * .1, (w, L, h), FRAME, r=.007, R=F, seg=2, wear=.06, skip=("-z",))
            if bolts:
                k = int(L / (step if s.fine else step * 2))
                for i in range(k):
                    p = a + t * (i + .5) * L / k + n * (h * .6)
                    s.bolt(g, p, n, r=.0046)
        for side in (1, -1):
            nf = V(-.45 * side, 0, 1)                       # bisector of front and side
            rib((s.FOLD * side, -.45, -1.25), (s.FOLD * side, s.TY, -1.25), nf, w=.038, h=.022)
            rib((s.FOLD * side, s.TY, -1.25), (s.XE * side, s.yend, s.zend), V(-.5 * side, -.75, .45), w=.040, h=.020)
        rib((-s.FOLD, s.TY, -1.25), (s.FOLD, s.TY, -1.25), (0, -.5, .87), w=.034, h=.018, step=.11)

        # window numbers and names, as on a station
        Ff = frame((0, 0, 1))
        for x, nm in ((-.62, "lA"), (.0, "lB"), (.62, "lC")):
            s.text(g, nm, V(x, .690, -1.2365), Ff, scale=1.0, lift=.002)
        for side in (1, -1):
            Fs = frame((-.7766 * side, 0, .63))
            c = lambda t, y: V(s.FOLD * side, y, -1.25) + V(.63 * side, 0, .7766) * t + Fs[:, 2] * .0135
            s.text(g, "win2" if side < 0 else "win3", c(.30, -.412), Fs, scale=.9)
            s.text(g, "n%d" % (3 if side < 0 else 4), c(.028, .10), Fs, scale=.9, lift=.002)
            s.text(g, "pane" if side > 0 else "cover", c(.34, -.455), Fs, scale=.85, lift=.002)
            # blue handholds on the mullions
            x = (s.FOLD - .006) * side
            nf = unit(V(-.55 * side, 0, 1))
            base = V(x, 0, -1.25)
            s.rail(g, [base + V(0, -.055, 0) + nf * .058, base + V(0, .14, 0) + nf * .060, base + V(0, .365, 0) + nf * .058], -nf * .040, r=.0115)

        # white soft covers with their tan tape, as on the station's windows
        Ft = np.stack([V(1, 0, 0), s.TOPD, V(0, -.866, .5)], 1)
        for x, w in ((-.50, .24), (.36, .30)):
            c = V(x, s.TY, -1.25) + s.TOPD * .035 + Ft[:, 2] * .040
            g.box(c, (w, .066, .034), WHITE, r=.015, R=Ft, seg=3)
            g.box(c + Ft[:, 2] * .0175 + V(.015, 0, 0), (w * .55, .026, .002), VELCRO, r=.001, R=Ft, seg=1)
            s.text(g, "cover", c - Ft[:, 1] * .022 + Ft[:, 2] * .018, Ft, scale=.6)

    # the hood over the instruments: matt cloth, a stitched seam, a lamp hidden under its lip
    def glare_line(s, x):
        k = (abs(x) / .64) ** 4
        return -.742 + .044 * min(k, 1.25)

    def glareshield(s):
        g = s.pen("main")
        xs = np.linspace(-.708, .708, g.seg(100, 44))
        # cross-section as (dz from the lip, y): a thin crisp lip and a top that shows a sliver of cloth
        prof = [(-.050, -.1415), (-.012, -.1415), (-.003, -.1395), (.0010, -.1345), (.0006, -.1275), (-.004, -.1228), (-.012, -.1212),
                (-.040, -.1188), (-.044, -.1218), (-.048, -.1183), (-.11, -.1150), (-.20, -.1190), (-.30, -.140), (-.33, -.176)]
        pts = []
        for x in xs:
            zl = s.glare_line(x)
            drop = .030 * max(0, (abs(x) - .56) / .148) ** 2
            pts.append([V(x, y + s.DY - drop, max(zl + dz, -1.075) if dz > -.3 else -1.075) for dz, y in prof])
        P = np.array(pts).transpose(1, 0, 2)                # (profile, x, 3)
        dv = np.gradient(P, axis=0)
        du = np.gradient(P, axis=1)
        N = unit(np.cross(du, dv))
        if N[len(prof) // 2, len(xs) // 2, 1] < 0:
            N = -N
        g.grid(P, N, CLOTH, dens=1.3)
        for i, sg in ((0, -1), (-1, 1)):                     # end caps
            g.poly([P[k, i] for k in range(len(prof))][::-sg], (sg, 0, 0), CLOTH)
        # the seam and its stitches
        if s.fine:
            for k, off in enumerate(np.arange(-.70, .70, .0085)):
                zl = s.glare_line(off)
                drop = .030 * max(0, (abs(off) - .56) / .148) ** 2
                for zz, yy in ((-.0370, -.1185), (-.0515, -.1180)):
                    g.box(V(off, yy + s.DY - drop + .0004, zl + zz), (.0055, .0011, .0013), THREAD, r=.0005, seg=1, skip=("-y",), dens=.2)
        # cheeks: the console's side walls under the ends of the hood
        for sg in (-1, 1):
            F = frame(unit(V(-.42 * sg, .10, .90)))
            c = V(.664 * sg, -.292 + s.DY, -.748)
            loop, out = round_poly(rect(.092, .240), .030, seg=g.seg(8, 4))
            g.slab(loop, out, (c, F[:, 0], F[:, 1], F[:, 2]), .075, FRAME, bevel=.012, dens=1.0, wear=.12)
            for k in (-.104, .104):
                for e in (-.028, .028):
                    s.bolt(g, c + F[:, 1] * k + F[:, 0] * e, F[:, 2], r=.0046)
            # a small jack plate on each: two round sockets under their label
            s.plate(g, c + F[:, 1] * .012 + F[:, 2] * .006, F, .060, .110, KEYCAP, depth=.008, radius=.007, screws=False)
            for k in (.020, -.014):
                p1 = c + F[:, 1] * k + F[:, 2] * .006
                g.lathe([(.0125, 0), (.0125, .004), (.0105, .0058), (.0076, .0058), (.0070, .001)], STEEL, at=p1, axis=F[:, 2], n=18,
                        smooth=(2,), wear=.4, dens=.4)
                g.disc(p1 + F[:, 2] * .0012, F[:, 2], .0072, RECESS)
            s.text(g, "audio" if sg < 0 else "data", c + F[:, 1] * .050 + F[:, 2] * .0063, F, scale=.82)
        # piping under the lip
        g.tube([V(x, s.DY - .1405 - .030 * max(0, (abs(x) - .56) / .148) ** 2, s.glare_line(x) - .006) for x in np.linspace(-.70, .70, 19)], .0026, GASKET,
               n=8, samples=g.seg(80, 30))
        # the lamp under the lip (hidden from the eye, lights the instruments)
        for x in (-.36, 0, .36):
            z = s.glare_line(x) - .016
            g.box(V(x, -.1438 + s.DY, z), (.27, .004, .016), ALLOY, r=.0012, seg=1, skip=("+y",), dens=.4)
            yy = -.146 + s.DY
            g.quad(V(x - .125, yy, z - .005), V(x + .125, yy, z - .005), V(x + .125, yy, z + .005), V(x - .125, yy, z + .005),
                   LAMP, n=(0, -1, 0), dens=.3)
            s.lamps.append(dict(p=V(x, yy - .001, z), n=V(0, -1, -.45), w=.25, h=.012, power=3.5, spec=False))

    # the instrument panel: three plates tilted to the eye
    TILT = 17.0
    DY = -.016
    PANEL = V(0, -.263, -.787)

    def PF(s):
        return rot((1, 0, 0), -s.TILT)                     # columns: right, up along the panel, out

    def pp(s, u, v, d=0.0):
        F = s.PF()
        return s.PANEL + F[:, 0] * u + F[:, 1] * v + F[:, 2] * d

    def panel(s):
        g = s.pen("main")
        F = s.PF()
        for u0, u1, name in ((-.625, -.447, "panelA"), (-.443, .443, "panelB"), (.447, .625, "panelC")):
            c = s.pp((u0 + u1) / 2, -.027)
            s.plate(g, c, F, u1 - u0, .270, GRAPHITE, depth=.022, radius=.009, screws=False, dens=1.4)
            for a in (u0 + .011, u1 - .011):
                for b in (-.149, .016):
                    s.screw(g, s.pp(a, b), F[:, 2], r=.0046, ang=35 + 90 * (a > 0) + 40 * (b > 0))
        # a dark tray behind, closing the seams
        g.box(s.pp(0, -.027, -.035), (1.27, .30, .012), RECESS, r=.002, R=F, seg=1, dens=.2)

        # switch row under the units
        def row(u, v, items, name, hatch=False):
            w = .040 * len(items) + .010
            s.plate(g, s.pp(u, v, .004), F, w, .056, HATCH if hatch else KEYCAP, depth=.006, radius=.005, screws=False)
            if hatch:
                s.plate(g, s.pp(u, v, .0052), F, w - .012, .046, KEYCAP, depth=.002, radius=.003, screws=False)
            for i, kind in enumerate(items):
                p = s.pp(u + (i - (len(items) - 1) / 2) * .040, v + .006, .0055 if hatch else .004)
                if kind == "k":
                    s.knob(g, p, F[:, 2], r=.0115, mark=-60 + 55 * i)
                else:
                    s.toggle(g, p, F, up=kind == "u")
            s.text(g, name, s.pp(u, v - .0195, .0064 if hatch else .0048), F, scale=.9)
        row(-.362, -.126, "uud", "power")
        row(-.232, -.126, "dk", "air", False)
        row(-.090, -.126, "uuu", "att")
        row(.058, -.126, "dud", "dock", True)
        row(.232, -.126, "ku", "radio")
        row(.362, -.126, "duu", "lights")

        # the narrow strips between the units: a lit key, two switches, a knob
        for side, key, tag in ((-1, "map", TAG_MAP), (1, "log", TAG_LOG)):
            u = .1845 * side
            s.plate(g, s.pp(u, .002, .005), F, .034, .188, KEYCAP, depth=.008, radius=.004, screws=False)
            p = s.pp(u, .066, .005)
            s.key(g, p, F, .031, .025, proud=.0065, tag=tag, legend=False, wear=.5)
            s.text(g, key, p + F[:, 2] * .0068, F, scale=.92, tag=tag)
            for k, v in enumerate((.026, -.014)):
                s.toggle(g, s.pp(u, v, .005), F, up=(k + (side > 0)) % 2 == 0, guard=False)
                for e in (-1, 1):
                    g.tube([s.pp(u + e * .0135, v - .014, .005), s.pp(u + e * .0135, v - .013, .022), s.pp(u + e * .0135, v + .013, .022),
                            s.pp(u + e * .0135, v + .014, .005)], .0017, ALLOY, n=8, smooth=False, wear=.6, dens=.4)
            s.led(g, s.pp(u, -.042, .005), F[:, 2], LED_GREEN if side < 0 else LED_AMBER)
            s.knob(g, s.pp(u, -.072, .005), F[:, 2], r=.0105, mark=side * 35)
            s.hit[key + "Key"] = s.box_hit(p - F[:, 1] * .010, F, .052, .056, .02)

    def box_hit(s, c, F, w, h, d):
        return dict(c=[float(x) for x in c], r=[float(x) for x in F[:, 0]], u=[float(x) for x in F[:, 1]], n=[float(x) for x in F[:, 2]],
                    half=[w / 2, h / 2, d / 2])

    # ------------------------------------------------------------------------------------------ display units
    def units_(s):
        F = s.PF()
        spec = dict(L=(-.3255, .205, .160, 9.0), C=(0.0, .290, .160, 0.0), R=(.3255, .205, .160, -9.0))
        for nr, (name, (u, w, h, yaw)) in enumerate(spec.items(), 1):
            g = s.pen("unit" + name)
            R = np.eye(3)
            # local coords: screen in the plane z = 0, facing +z
            W, H = w + .038, h + .032
            cy = -.002
            outer, oo = round_poly(rect(W, H, 0, cy), .010, seg=g.seg(8, 3))
            inner, io = round_poly(rect(w + .006, h + .006), .004, seg=g.seg(8, 3))
            O = V(0, 0, 0)
            ax = (O, V(1, 0, 0), V(0, 1, 0), V(0, 0, 1))
            g.sweep(outer, oo, ax, [(0, -.030), (0, .0058), (-.0012, .0082), (-.0032, .0090)], FRAME, smooth=(1, 2), wear=[0, .1, .5, .3], dens=1.5)
            g.sweep(inner, io, ax, [(0, .0004), (0, .0070), (.0022, .0090)], RECESS if False else FRAME, dens=1.2)
            # the face of the bezel: between the two outlines
            A, B = ring_between(inner + io * .0022, outer - oo * .0032, extra=64)
            P = np.stack([np.c_[A, np.full(len(A), .009)], np.c_[B, np.full(len(B), .009)]])
            g.grid(P, np.tile(V(0, 0, 1), P.shape[:2] + (1,)), FRAME, closed=True, dens=1.6)
            g.sweep(inner, io, ax, [(-.0028, .0006), (0, .0010)], RECESS, dens=.3)
            loop, out = round_poly(rect(W - .006, H - .006, 0, cy), .008, seg=g.seg(6, 3))
            g.slab(loop, out, (V(0, 0, -.030), V(1, 0, 0), V(0, 1, 0), V(0, 0, -1)), .012, FRAME, bevel=.004, dens=.4)
            I = np.eye(3)
            # keys round the glass
            for i in range(5):
                y = (i - 2) * (h / 5.6)
                for side in (-1, 1):
                    s.key(g, V(side * (w / 2 + .0118), y, .009), I, .0096, .0150, proud=.0036, wear=.7)
            k = 7 if name == "C" else 5
            for i in range(k):
                x = (i - (k - 1) / 2) * (w * .80 / k)
                s.key(g, V(x, -h / 2 - .0128, .009), I, .0165, .0090, proud=.0036, wear=.7)
            for a in (-1, 1):
                for b in (-1, 1):
                    s.screw(g, V(a * (W / 2 - .0085), cy + b * (H / 2 - .0085), .009), V(0, 0, 1), r=.0030, ang=20 + 70 * a + 25 * b)
            s.text(g, "unit%d" % nr, V(W / 2 - .033, h / 2 + .0085, .009), I, scale=.7)
            s.led(g, V(-W / 2 + .032, h / 2 + .0085, .009), V(0, 0, 1), LED_GREEN, r=.0022)
            # where it sits
            pos = s.pp(u, .006, .024)
            M = F @ rot((0, 1, 0), yaw)
            s.units[name] = dict(pos=[float(x) for x in pos], R=M, w=w, h=h)
        # stand-offs from the panel to the units (stay with the panel)
        g = s.pen("main")
        for name, v in s.units.items():
            for a in (-1, 1):
                g.cyl(s.pp(v["pos"][0] + a * v["w"] * .35, .002, -.004), F[:, 2], .012, .010, ALLOY, n=12, dens=.2)

    # ------------------------------------------------------------------------------------------ the throttle
    def throttle(s):
        g = s.pen("main")
        F = s.PF()
        r, u, n = F[:, 0], F[:, 1], F[:, 2]
        cu, cv = -.512, -.012
        C = lambda a, b, d=0.0: s.pp(cu + a, cv + b, d)
        loop, out = round_poly(rect(.092, .208), .018, seg=g.seg(8, 4))
        g.slab(loop, out, (C(0, 0, .030), r, u, n), .032, FRAME, bevel=.006, dens=1.6, wear=.12)
        # the gate: a bare plate with its slot and five notches
        loop, out = round_poly(rect(.046, .178), .008, seg=g.seg(5, 3))
        g.slab(loop, out, (C(.004, 0, .033), r, u, n), .004, KEYCAP, bevel=.0012, dens=1.6, wear=.35)
        slot = [(-.0055, -.076), (.0055, -.076)]
        notch = []
        for i in range(5):
            y = -.066 + i * .033
            notch += [(.0055, y - .006), (.0135, y - .0035), (.0135, y + .0035), (.0055, y + .006)]
        slot += notch + [(.0055, .076), (-.0055, .076)]
        g.poly([C(.004 + x, y, .0333) for x, y in slot], n, RECESS, dens=.4)
        g.tube([C(.004 + x, y, .0336) for x, y in slot + slot[:1]], .0011, ALLOY, n=6, smooth=False, wear=.5, dens=.3)
        for i in range(5):
            y = -.066 + i * .033
            s.text(g, "g%d" % i, C(-.0135, y, .0334), F, scale=.95)
        s.text(g, "speed", C(0, .122, .006), F, scale=1.0, tag=TAG_SPEED)
        s.text(g, "fast", C(.0, .0975, .0305), F, scale=.8)
        s.text(g, "slow", C(.0, -.0975, .0305), F, scale=.8)
        for a, b in ((-.035, .090), (.035, .090), (-.035, -.090), (.035, -.090)):
            s.screw(g, C(a, b, .030), n, r=.0036, ang=15 + 1000 * a * b)
        # the lever, turning about a pivot behind the gate
        lv = s.pen("lever")
        arm = .125
        lv.tube([V(0, 0, .02), V(0, 0, arm - .012)], .0052, STEEL, n=12, smooth=False)
        lv.lathe([(.0085, 0), (.0085, .006), (.0065, .010)], ALLOY, at=(0, 0, arm - .022), axis=(0, 0, 1), n=16)
        lv.lathe([(0, 0), (.0125, .001), (.0145, .006), (.0145, .040), (.0125, .045), (0, .046)], RUBBER, at=(-.023, 0, arm), axis=(1, 0, 0),
                 n=20, smooth=(1, 2, 3, 4), wear=.85, tag=TAG_SPEED, dens=2)
        for x in (-.0125, -.004, .0045, .013):
            lv.lathe([(.0147, -.0012), (.0137, 0), (.0147, .0012)], GASKET, at=(x, 0, arm), axis=(1, 0, 0), n=20, dens=.4)
        lv.lathe([(.0105, 0), (.0105, .004), (.008, .0062), (0, .0068)], AMBER, at=(.0228, 0, arm), axis=(1, 0, 0), n=20, wear=.6, tag=TAG_SPEED)
        lv.lathe([(.0105, 0), (.0105, .003), (.008, .0048), (0, .0052)], ALLOY, at=(-.0228, 0, arm), axis=(-1, 0, 0), n=20, wear=.6)
        pivot = C(.004, 0, -.066)
        s.parts["lever"] = dict(pos=[float(x) for x in pivot], R=F, swing=29.0)
        s.hit["speed"] = s.box_hit(C(0, .004, .05), F, .105, .25, .09)

    # ------------------------------------------------------------------------------------------ the jump handle
    def jumpbox(s):
        g = s.pen("main")
        F = s.PF()
        r, u, n = F[:, 0], F[:, 1], F[:, 2]
        cu, cv = .516, -.012
        C = lambda a, b, d=0.0: s.pp(cu + a, cv + b, d)
        loop, out = round_poly(rect(.116, .208), .014, seg=g.seg(8, 4))
        g.slab(loop, out, (C(0, 0, .016), r, u, n), .018, HATCH, bevel=.004, dens=1.4, wear=.1)
        # the well
        loop, out = round_poly(rect(.074, .134), .012, seg=g.seg(8, 4))
        O = (C(-.012, -.006, .016), r, u, n)
        g.sweep(loop, out, O, [(0, .0004), (0, .019), (.0016, .022), (.006, .022), (.008, .019), (.008, 0)], FRAME, smooth=(2, 4), wear=.1)
        g.poly([O[0] + r * x + u * y + n * .0006 for x, y in loop], n, KEYCAP, dens=1)
        # charge ladder on the right, armed lamp above, each on a dark strip so that the light reads
        s.plate(g, C(.0445, .0045, .0188), F, .019, .160, KEYCAP, depth=.004, radius=.004, screws=False, dens=1.4)
        for i in range(8):
            s.led(g, C(.0445, -.064 + i * .0158, .0188), n, LED_CHARGE + i, r=.0038)
        s.led(g, C(.0445, .072, .0188), n, LED_ARMED, r=.0048)
        s.text(g, "jump", C(0, .122, .006), F, scale=1.0, tag=TAG_JUMP)
        s.plate(g, C(0, -.0915, .019), F, .082, .017, FRAME, depth=.004, radius=.002, screws=False)
        s.text(g, "fiction", C(0, -.0915, .019), F, scale=1.0)
        for a, b in ((-.049, .092), (.049, .092)):
            s.screw(g, C(a, b, .016), n, r=.0038, ang=70 + 900 * a)
        # hinge barrel of the guard
        hinge = C(-.012, -.076, .040)                     # at the foot: the guard folds down and away from the hood
        for a in (-1, 1):
            g.box(hinge + r * a * .036 - n * .010, (.008, .014, .024), ALLOY, r=.002, R=F, wear=.2)
        g.tube([hinge - r * .040, hinge + r * .040], .0033, STEEL, n=10, smooth=False)
        # guard: a wire hoop with a smoked window, turning about the hinge
        gd = s.pen("guard")
        L = .136
        for a in (-1, 1):
            gd.tube([V(a * .031, 0, 0), V(a * .033, .012, .020), V(a * .033, .040, .030), V(a * .033, L - .010, .030), V(a * .033, L, .022),
                     V(a * .033, L + .002, -.006)], .0035, AMBER, n=10, samples=g.seg(30, 12), wear=.5, tag=TAG_JUMP)
        gd.tube([V(-.033, L - .006, .030), V(.033, L - .006, .030)], .0035, AMBER, n=10, smooth=False, wear=.5, tag=TAG_JUMP)
        gd.tube([V(-.033, .044, .030), V(.033, .044, .030)], .0030, AMBER, n=10, smooth=False, wear=.3)
        for a in (-1, 1):
            gd.cyl(V(a * .031 - .006, 0, 0), (1, 0, 0), .0062, .012, ALLOY, n=12)
        s.parts["guard"] = dict(pos=[float(x) for x in hinge], R=F, swing=-118.0)
        # the handle: a T grip on a stem that draws out of the well as the drive charges
        h = s.pen("handle")
        h.cyl(V(0, 0, -.012), (0, 0, 1), .013, .018, ALLOY, n=20)
        h.cyl(V(0, 0, .004), (0, 0, 1), .0075, .024, STEEL, n=16)
        h.box(V(0, 0, .032), (.018, .022, .014), FRAME, r=.004, wear=.6, tag=TAG_JUMP)
        h.lathe([(0, 0), (.0095, .0015), (.0112, .006), (.0112, .046), (.0095, .0505), (0, .052)], AMBER, at=(-.026, 0, .040), axis=(1, 0, 0), n=20,
                smooth=(1, 2, 3, 4), wear=.9, tag=TAG_JUMP, dens=2)
        for x in (-.017, .017):
            h.lathe([(.0115, -.0022), (.012, 0), (.0115, .0022)], RUBBER, at=(x, 0, .040), axis=(1, 0, 0), n=20, smooth=(1,), dens=.4)
        s.parts["handle"] = dict(pos=[float(x) for x in C(-.012, -.010, .020)], R=F, pull=.030)
        s.hit["jump"] = s.box_hit(C(0, .002, .045), F, .122, .25, .08)

    # ------------------------------------------------------------------------------------------ below the panel
    def pedestal(s):
        g = s.pen("main")
        top = s.pp(0, -.152, -.004)
        low = V(0, -.60, -.50)
        d = unit(low - top)
        n = unit(np.cross(V(1, 0, 0), d))
        if n[1] < 0:
            n = -n
        F = np.stack([V(1, 0, 0), -d, n], 1)
        L = np.linalg.norm(low - top)
        C = lambda a, b, h=0.0: top + d * b + V(a, 0, 0) + n * h
        g.box((top + low) / 2 - n * .030, (.40, L, .058), GRAPHITE, r=.012, R=F, seg=3, wear=.15, dens=1.0)
        for k, (b, h, name) in enumerate(((.075, .115, "panelB"), (.205, .120, "panelD"))):
            s.plate(g, C(0, b, .004), F, .36, h, KEYCAP, depth=.008, radius=.006)
        for i in range(10):
            for j in range(3):
                s.key(g, C(-.135 + i * .0205 + (i > 4) * .020, .045 + j * .023, .004), F, .0165, .0165, proud=.005, wear=.5)
        for i, a in enumerate((-.12, -.06, .06, .12)):
            s.knob(g, C(a, .185, .004), n, r=.0135, mark=-90 + 60 * i)
        for i in range(6):
            s.toggle(g, C(-.125 + i * .05, .235, .004), F, up=i % 3 != 1)
        s.text(g, "heat", C(-.09, .158, .0045), F)
        s.text(g, "shade", C(.09, .158, .0045), F)
        for side in (-1, 1):
            g.tube([C(.215 * side, .02, .004), C(.222 * side, .09, .030), C(.222 * side, .22, .030), C(.215 * side, .29, .004)], .0085, ALLOY, n=12, wear=.7)
        # knee panels and the dark below the front wall
        for side in (-1, 1):
            c = V(.43 * side, -.56, -.93)
            Fk = frame((-.18 * side, .15, 1))
            s.plate(g, c, Fk, .34, .26, GRAPHITE, depth=.02, radius=.014, dens=.6)
            for j in range(6):
                g.box(c + Fk[:, 0] * (j - 2.5) * .030 + Fk[:, 2] * .001, (.012, .14, .004), RECESS, r=.0015, R=Fk, seg=1, dens=.2)
            s.cable(g, [V(.24 * side, -.40, -.92), V(.27 * side, -.60, -.83), V(.40 * side, -.78, -.86), V(.62 * side, -.80, -1.05), V(.70 * side, -.93, -1.18)],
                    r=.011, clamps=4)
            s.cable(g, [V(.22 * side, -.40, -.95), V(.23 * side, -.66, -.90), V(.30 * side, -.84, -.98), V(.34 * side, -.94, -1.15)], r=.0075, mat=GASKET, clamps=3)

    # ------------------------------------------------------------------------------------------ side consoles
    def sides(s):
        g = s.pen("main")
        for side in (-1, 1):
            # a shelf sloping to the pilot, along the foot of the side pane
            a, b = V(.74 * side, -.455, -.90), V(.90 * side, -.515, -.22)
            d = unit(b - a)
            L = np.linalg.norm(b - a)
            n = unit(V(-.20 * side, 1, .0))
            n = unit(n - d * np.dot(n, d))
            r = unit(np.cross(d, n))
            if r[0] < 0:
                r = -r
            F = np.stack([r, unit(np.cross(n, r)), n], 1)
            C = lambda u, t, h=0.0: a + d * t + r * u * 1.0 + n * h
            mid = (a + b) / 2
            g.box(mid - n * .050, (.30, L + .06, .10), FRAME, r=.022, R=F, seg=3, wear=.1, dens=.9)
            s.plate(g, C(0, .15, .006), F, .25, .22, GRAPHITE, depth=.008, radius=.008)
            s.plate(g, C(0, .43, .006), F, .25, .30, GRAPHITE, depth=.008, radius=.008)
            for i in range(5):
                for j in range(4):
                    s.breaker(g, C((i - 2) * .044, .09 + j * .040, .006), n, pulled=(i * 3 + j * 5 + side) % 11 == 0)
            s.text(g, "breakers", C(0, .247, .0065), F, scale=1.0)
            for i in range(3):
                s.toggle(g, C((i - 1) * .065, .34, .006), F, up=(i + (side > 0)) % 2 == 0)
            s.knob(g, C(-.055, .43, .006), n, r=.017, mark=40 * side)
            s.knob(g, C(.055, .43, .006), n, r=.017, mark=-70)
            for i in range(4):
                s.key(g, C((i - 1.5) * .05, .515, .006), F, .036, .028, proud=.006, wear=.5)
            s.text(g, "radio" if side < 0 else "lights", C(0, .555, .0065), F)
            # hand controller
            base = C(-.035 * side, .645, .004)
            g.lathe([(.055, 0), (.052, .012), (.040, .018), (.036, .022)], FRAME, at=base, axis=n, n=28, wear=.2)
            for k in range(4):
                g.lathe([(.034 - k * .005, .020 + k * .009), (.040 - k * .005, .025 + k * .009), (.028 - k * .005, .029 + k * .009)], RUBBER, at=base,
                        axis=n, n=24, smooth=(1,), dens=.4)
            up = unit(n * .9 - d * .35 - r * side * .08)
            p0 = base + n * .048
            g.lathe([(.012, 0), (.015, .012), (.0185, .040), (.0170, .066), (.0215, .088), (.0235, .108), (.017, .122), (0, .127)], RUBBER,
                    at=p0, axis=up, n=24, smooth=(1, 2, 3, 4, 5, 6), wear=.85, dens=1.5)
            s.key(g, p0 + up * .125, frame(up), .016, .014, proud=.006, mat=AMBER, legend=False, wear=.8)
            # blue rail along the outer edge
            s.rail(g, [C(.175 * side, .06, .03), C(.182 * side, .35, .045), C(.175 * side, .66, .03)], -n * .062 - r * side * .006, r=.0125)
            # body under the shelf, down to the deck
            g.box(V(.88 * side, -.735, -.52), (.24, .41, .72), FRAME, r=.03, seg=2, dens=.35)
            s.plate(g, V(.758 * side, -.72, -.66), frame((-side, 0, 0)), .25, .28, GRAPHITE, depth=.01, radius=.014, dens=.5)
            s.plate(g, V(.758 * side, -.72, -.36), frame((-side, 0, 0)), .25, .28, GRAPHITE, depth=.01, radius=.014, dens=.5)

    # ------------------------------------------------------------------------------------------ the lining behind
    def lining(s):
        g = s.pen("main")
        XE, zend, yend, back, floor = s.XE, s.zend, s.yend, .86, -.95
        W = XE
        # the shell itself, behind the panels (its grey structure shows in the gaps)
        g.quad(V(-W, yend, zend), V(W, yend, zend), V(W, yend, back), V(-W, yend, back), GRAPHITE, n=(0, -1, 0), dens=.3)
        g.quad(V(-W, floor, back), V(W, floor, back), V(W, yend, back), V(-W, yend, back), GRAPHITE, n=(0, 0, -1), dens=.2)
        for side in (-1, 1):
            g.quad(V(W * side, floor, zend), V(W * side, floor, back), V(W * side, yend, back), V(W * side, yend, zend), GRAPHITE, n=(-side, 0, 0), dens=.3)
        g.poly([V(-s.FOLD, floor, -1.25), V(-W, floor, zend), V(-W, floor, back), V(W, floor, back), V(W, floor, zend), V(s.FOLD, floor, -1.25)][::-1],
               (0, 1, 0), DECK, dens=.35)

        def pad(c, F, w, h, d=.022, mat=LINING, screws=True, **kw):
            s.plate(g, c + F[:, 2] * d, F, w, h, mat, depth=d + .002, radius=.022, bevel=.010, screws=screws, inset=.026, **kw)
            if s.fine:
                s.seam(g, c + F[:, 2] * (d + .0006), F, w - .085, h - .085)

        # ceiling: two rows of pads, a lamp strip on each side of the middle
        Fc = np.stack([V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)], 1)
        zs = [(zend + .012, -.186), (-.180, .336), (.342, back - .012)]
        for iz, (z0, z1) in enumerate(zs):
            for x0, x1 in ((-W + .012, -.595), (-.460, .460), (.595, W - .012)):
                c = V((x0 + x1) / 2, yend, (z0 + z1) / 2)
                if x0 < 0 < x1 and iz < 2:
                    for k, xx in enumerate((-.232, .232)):
                        s.quilt(g, V(xx, yend, (z0 + z1) / 2), Fc, .452, z1 - z0, cell=.13)
                else:
                    pad(c, Fc, x1 - x0, z1 - z0, dens=.55)
        for side in (-1, 1):
            x = .528 * side
            g.box(V(x, yend - .014, .02), (.12, .028, .72), FRAME, r=.008, seg=2, dens=.3)
            g.box(V(x, yend - .031, .02), (.080, .012, .64), LAMP, r=.006, seg=2, dens=.3)
            for z in (-.33, .02, .37):
                g.box(V(x, yend - .040, z), (.094, .005, .012), ALLOY, r=.002, seg=1, dens=.2)
            s.lamps.append(dict(p=V(x, yend - .040, .02), n=V(0, -1, 0), w=.08, h=.64, power=1.0, spec=True))
            s.rail(g, [V(.40 * side, yend - .075, -.56), V(.41 * side, yend - .078, -.20), V(.40 * side, yend - .075, .16)], V(0, .058, 0), standoffs=(.05, .95))
            s.cable(g, [V(.70 * side, yend - .035, zend + .02), V(.69 * side, yend - .040, -.25), V(.72 * side, yend - .034, .30), V(.70 * side, yend - .035, back - .03)],
                    r=.012, clamps=5)
            s.cable(g, [V(.735 * side, yend - .030, zend + .02), V(.73 * side, yend - .034, -.10), V(.76 * side, yend - .028, .42), V(.74 * side, yend - .030, back - .03)],
                    r=.008, mat=GASKET, clamps=4)
        # two floods over the pilot's shoulders that wash the console from above and behind
        for side in (-1, 1):
            p0 = V(.30 * side, yend - .045, -.12)
            aim = unit(V(0, -.33, -.76) - p0)
            F = frame(aim)
            g.box(p0 - aim * .030, (.10, .10, .050), FRAME, r=.018, R=F, seg=3, wear=.1, dens=.5)
            g.lathe([(.040, 0), (.040, .006), (.033, .009)], ALLOY, at=p0 - aim * .006, axis=aim, n=20, dens=.3)
            g.disc(p0 + aim * .0035, aim, .033, LAMP) if hasattr(g, "disc") else None
            s.lamps.append(dict(p=p0 + aim * .006, n=aim, w=.06, h=.06, power=14.0, spec=False))
        s.text(g, "lights", V(.30, yend - .026, -.40), frame((0, -1, 0), up=(0, 0, 1)), scale=1.2)

        # side walls
        for side in (-1, 1):
            F = frame((-side, 0, 0))
            X = W * side
            # z cells from front to back, y cells
            for iz, (z0, z1) in enumerate(((zend + .012, -.200), (-.194, .336), (.342, back - .012))):
                for iy, (y0, y1) in enumerate(((floor + .012, -.416), (-.410, .236), (.242, yend - .012))):
                    c = V(X, (y0 + y1) / 2, (z0 + z1) / 2)
                    if iy == 2 and iz < 2:
                        s.quilt(g, c, F, z1 - z0, y1 - y0, cell=.12)
                    else:
                        pad(c, F, z1 - z0, y1 - y0, dens=.5)
            d = .024
            at = lambda y, z, e=0.0: V(X - side * (d + e), y, z)
            # stowage lockers with their latches
            for y in (-.20, .06) if side > 0 else ():
                s.plate(g, at(y, -.45, .010), F, .30, .22, LINING, depth=.012, radius=.012, screws=False, dens=.8)
                g.box(at(y + .06, -.45, .016), (.014, .022, .07), ALLOY, r=.004, seg=2, wear=.5)
                for z in (-.57, -.33):
                    s.screw(g, at(y - .085, z, .010), V(-side, 0, 0), r=.0045, ang=50)
            s.text(g, "stow" if side < 0 else "kit", at(.19 if side < 0 else -.19, -.45, .011), F)
            # soft bags strapped on, velcro squares where small things are stuck
            if side < 0:
                s.bag(g, at(-.18, -.45, -.001), F, .31, .23, .090, "food")
                s.bag(g, at(.07, -.47, -.001), F, .25, .19, .070, "clothes")
            else:
                s.bag(g, at(-.19, -.06, -.001), F, .26, .22, .075, "tools")
                s.bag(g, at(.08, -.09, -.001), F, .21, .18, .060, "cables")
            for y, z, a, b in ((.20, -.66, .07, .035), (.17, -.55, .035, .035), (-.33, -.22, .11, .025), (.30, -.10, .05, .03), (-.34, -.66, .05, .025)):
                s.plate(g, at(y, z, .002), F, a, b, VELCRO, depth=.004, radius=.002, screws=False, dens=.4)
            # a louvred air vent
            s.plate(g, at(-.60, -.40, .006), F, .32, .20, ALLOY, depth=.01, radius=.012, dens=.5)
            for j in range(8):
                g.box(at(-.675 + j * .021, -.40, .010), (.004, .008, .27), RECESS, r=.001, seg=1, dens=.2)
                g.box(at(-.667 + j * .021, -.40, .012), (.008, .006, .27), ALLOY, r=.0015, seg=1, dens=.3)
            # a reading lamp
            g.box(at(.45, -.42, .012), (.030, .07, .22), FRAME, r=.010, seg=2)
            g.box(at(.447, -.42, .028), (.008, .044, .19), LAMP, r=.003, seg=2)
            s.lamps.append(dict(p=at(.447, -.42, .034), n=V(-side, 0, 0), w=.19, h=.045, power=.7, spec=True))
            s.rail(g, [at(.34, -.12, .055), at(.35, .12, .058), at(.34, .36, .055)], V(side * .055, 0, 0), standoffs=(.06, .94))
            s.text(g, "hand", at(.27, .12, .001), F)
            s.cable(g, [at(.62, zend + .03, .014), at(.58, -.15, .018), at(.63, .28, .014), at(.57, .80, .016)], r=.009, clamps=5)
            if side < 0:
                s.plate(g, at(.06, .62, .020), F, .20, .26, AMBER, depth=.024, radius=.016, screws=True, dens=.6)
                s.text(g, "o2", at(.10, .62, .021), F)
            else:
                c = at(-.02, .62, .075)
                g.lathe([(0, -.17), (.050, -.165), (.064, -.145), (.064, .13), (.050, .155), (.018, .165), (.018, .20)], AMBER, at=c, axis=(0, 1, 0), n=28,
                        smooth=(1, 2, 4, 5), dens=.6)
                g.cyl(c + V(0, .20, 0), (0, 1, 0), .024, .03, STEEL, n=12)
                for yy in (-.09, .08):
                    g.lathe([(.067, -.012), (.069, -.008), (.069, .008), (.067, .012)], FRAME, at=c + V(0, yy, 0), axis=(0, 1, 0), n=28, dens=.3)
                    g.box(c + V(.05, yy, 0), (.06, .022, .03), FRAME, r=.004, seg=1, dens=.2)
                s.text(g, "fire", at(-.26, .62, .001), F)

        # the rear: a hatch and pads
        F = frame((0, 0, -1))
        for x0, x1 in ((-W + .012, -.485), (.485, W - .012)):
            for y0, y1 in ((floor + .012, -.20), (-.185, .50), (.515, yend - .012)):
                pad(V((x0 + x1) / 2, (y0 + y1) / 2, back), F, x1 - x0, y1 - y0, dens=.3)
        pad(V(0, (.62 + yend - .012) / 2, back), F, .945, yend - .012 - .62, dens=.3)
        pad(V(0, (floor + .012 - .66) / 2, back), F, .945, -.66 - floor - .012, dens=.3)
        loop, out = round_poly(rect(.78, 1.12, 0, -.02), .22, seg=g.seg(10, 5))
        O = (V(0, 0, back - .01), F[:, 0], F[:, 1], F[:, 2])
        g.sweep(loop, out, O, [(0, 0), (0, .030), (.012, .045), (.055, .045), (.068, .030), (.075, 0)], ALLOY, smooth=(2, 4), dens=.25)
        g.poly([O[0] + F[:, 0] * x + F[:, 1] * y + F[:, 2] * .012 for x, y in loop], F[:, 2], WHITE, dens=.3)
        mid = loop + out * .033
        for i in range(0, len(mid), max(1, len(mid) // 22)):
            s.bolt(g, O[0] + F[:, 0] * mid[i, 0] + F[:, 1] * mid[i, 1] + F[:, 2] * .045, F[:, 2], r=.008)
        g.lathe([(.11, 0), (.115, .008), (.11, .016), (.10, .008)], BLUE, at=V(0, -.02, back - .055), axis=(0, 0, -1), n=32, smooth=(1, 2), dens=.4)
        for a in (0, 120, 240):
            d = V(math.sin(math.radians(a)), math.cos(math.radians(a)), 0)
            g.tube([V(0, -.02, back - .058), V(0, -.02, back - .063) + d * .11], .009, ALLOY, n=8, smooth=False, dens=.3)
        g.cyl(V(0, -.02, back - .022), (0, 0, -1), .03, .045, ALLOY, n=20, dens=.3)
        s.text(g, "hatch", V(0, .34, back - .024), F)

        # deck: foot rails and plates
        Fd = np.stack([V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)], 1)
        for x in (-.46, 0, .46):
            for z in (-.46, .26):
                s.plate(g, V(x, floor + .012, z), Fd, .44, .68, DECK, depth=.012, radius=.01, inset=.018, dens=.35)
        for side in (-1, 1):
            s.rail(g, [V(.20 * side, floor + .085, -.74), V(.34 * side, floor + .085, -.74), V(.48 * side, floor + .085, -.74)], V(0, -.07, 0), r=.014)
            g.box(V(.63 * side, floor + .03, .2), (.05, .03, .9), LAMP if False else ALLOY, r=.008, seg=1, dens=.2)


ENGRAVE_SOLID = WHITE
