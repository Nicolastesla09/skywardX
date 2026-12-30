#!/usr/bin/env python3
# SKY-230. Face-on maps of named galaxies, made from the photographs already shipped in assets/dso/ (credits:
# assets/dso/CREDITS.md): foreground stars taken out, companions taken out, turned face-on with the published
# inclination and position angle, the central bulge separated (it is drawn as a round body, not flattened into the
# disc). RGB: colour. A: 1 - 0.75 * dust. Needs numpy and Pillow. Run: python3 tools/voyage/bake-galaxies.py
import json, math, pathlib, subprocess
import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/starflight/data"
N = 768
MANIFEST = json.loads(subprocess.check_output(["node", "-e",
    "process.stdout.write(JSON.stringify(require('%s').items))" % (ROOT / "assets/dso/manifest.js")]))
ITEMS = {i["id"]: i for i in MANIFEST}

# nucleus (J2000 deg), inclination and position angle of the major axis (deg), radius covered by the map (arcmin),
# companions to take out: [x, y, radius] in shares of the picture's width and height.
GALAXIES = {
    "M33":  dict(at=(23.462, 30.6602), i=54, pa=23, r=33, out=[]),
    "M51":  dict(at=(202.4696, 47.1952), i=22, pa=170, r=3.9, out=[(.33, .10, .20), (.55, .08, .16)]),
    "M81":  dict(at=(148.8882, 69.0653), i=59, pa=157, r=10.0, out=[]),
    "M101": dict(at=(210.8023, 54.3489), i=18, pa=39, r=12.5, out=[]),
    "LMC":  dict(at=(80.8938, -69.7561), i=30, pa=140, r=240, sharp=190, out=[]),
}

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def sample(img, x, y):
    h, w = img.shape[:2]
    x0 = np.clip(np.floor(x).astype(int), 0, w - 2); y0 = np.clip(np.floor(y).astype(int), 0, h - 2)
    fx = np.clip(x - x0, 0, 1)[..., None]; fy = np.clip(y - y0, 0, 1)[..., None]
    return ((img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx) * (1 - fy) + (img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx) * fy)

def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float) / 255

def clean(rgb):
    # Foreground stars: small, much brighter than their surroundings, white or yellow. Pink and blue knots stay.
    im = Image.fromarray((rgb * 255).astype(np.uint8))
    med = np.asarray(im.filter(ImageFilter.MedianFilter(9)), float) / 255
    lum = rgb.mean(2); excess = lum - med.mean(2)
    hi = rgb.max(2); sat = (hi - rgb.min(2)) / np.maximum(hi, 1e-3)
    mask = ((excess > .13) & (sat < .45)) | (excess > .34)
    mask = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1)), float)[..., None] / 255
    return rgb * (1 - mask) + med * mask

def bake(name, g):
    it = ITEMS[name]
    src = Image.open(ROOT / f"assets/dso/{name}-l.webp").convert("RGBA")
    a = np.asarray(src, float) / 255
    rgb = clean(a[..., :3] * a[..., 3:])
    h, w = rgb.shape[:2]
    ppx, ppy = w / it["fw"], h / it["fh"]
    east = (g["at"][0] - it["ra"]) * math.cos(math.radians(it["dec"])) * 60
    north = (g["at"][1] - it["dec"]) * 60
    cx, cy = w / 2 - east * ppx, h / 2 - north * ppy
    u, v = np.meshgrid((np.arange(N) + .5) / N * 2 - 1, 1 - (np.arange(N) + .5) / N * 2)
    ci, pa = math.cos(math.radians(g["i"])), math.radians(g["pa"])
    def project(u, v):
        e = (u * math.sin(pa) + v * ci * math.cos(pa)) * g["r"]; n = (u * math.cos(pa) - v * ci * math.sin(pa)) * g["r"]
        return cx - e * ppx, cy - n * ppy
    def bad(x, y):   # 1 where the picture cannot be used: off the frame, or on a companion
        m = 1 - smooth(0, .03, np.minimum(np.minimum(x / w, 1 - x / w), np.minimum(y / h, 1 - y / h)))
        for ox, oy, rr in g["out"]:
            m = np.maximum(m, smooth(1.35, .9, np.hypot(x - ox * w, y - oy * h) / (rr * w)))
        return m[..., None]
    x, y = project(u, v); x2, y2 = project(-u, -v)
    first, other = sample(rgb, x, y), sample(rgb, x2, y2)     # a gap is filled from the opposite side of the disc
    m = bad(x, y)
    face = first * (1 - m) + other * (1 - bad(x2, y2)) * m
    r = np.hypot(u, v)
    lum = face.mean(2)
    # azimuthal median of the light, then an exponential disc through its middle part: what stands above it is bulge
    edges = np.linspace(0, 1.42, 72); mid = (edges[1:] + edges[:-1]) / 2
    prof = np.array([np.median(lum[(r >= lo) & (r < hi)]) if ((r >= lo) & (r < hi)).any() else 0 for lo, hi in zip(edges, edges[1:])])
    sel = (mid > .36) & (mid < .68) & (prof > .01)
    k, c = np.polyfit(mid[sel], np.log(prof[sel]), 1)
    disc = np.exp(c + min(k, 0) * mid)
    excess = np.where(mid < .36, np.maximum(prof - disc, 0), 0)
    basis = np.stack([np.exp(-mid ** 2 / .06 ** 2), np.exp(-mid ** 2 / .16 ** 2)], 1)
    amp = np.clip(np.linalg.lstsq(basis, excess, rcond=None)[0], 0, .9)
    model = amp[0] * np.exp(-r ** 2 / .06 ** 2) + amp[1] * np.exp(-r ** 2 / .16 ** 2)
    keep = np.clip((lum - model * .9) / np.maximum(lum, 1e-3), .12, 1)
    core = face[r < .08].mean(0); core = core / core.max()
    face = face * keep[..., None]
    face *= smooth(1.0, .74, r)[..., None]
    # dust: darker than the surroundings, and browner
    l2 = face.mean(2); around = blur(l2, N / 55)
    red = face[..., 0] - face[..., 2]; red_around = blur(np.clip(red + .5, 0, 1), N / 55) - .5
    dust = np.clip((around - l2) / np.maximum(around, .04) * 1.9 + np.maximum(red - red_around, 0) * 1.5, 0, 1)
    dust = blur(dust, .8) * smooth(.015, .08, around) * smooth(1.0, .7, r)
    # keep the bright centre from burning out, and bring back the detail that the enlargement softened
    top = face.max(2); soft = np.where(top > .55, .55 + .33 * np.tanh((top - .55) / .33), top)
    face = face * (soft / np.maximum(top, 1e-3))[..., None]
    sharp = Image.fromarray((np.clip(face, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=3.5, percent=g.get("sharp", 90), threshold=2))
    final = np.asarray(sharp, float) / 255
    out = np.dstack([final, 1 - .75 * dust])
    Image.fromarray((out * 255 + .5).astype(np.uint8), "RGBA").save(OUT / f"gal-{name}.webp", quality=84, alpha_quality=80, method=6, exact=True)
    return dict(bulge=[round(float(amp[0]), 3), round(float(amp[1]), 3)], core=[round(float(x), 3) for x in core])


# ---------------------------------------------------------------- faces made by rule ----------------------------
# M31 cannot be turned face-on from a photograph (it is seen 77 degrees from face-on); M74, the SMC have no picture
# here; M83 borrows the arms of M51's face. All four are MODELS, not pictures of these galaxies.
def noise(x, y, seed):
    """value noise, -1..1, at arbitrary points"""
    table = np.random.default_rng(seed).random((256, 256)) * 2 - 1
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    def at(i, j): return table[i & 255, j & 255]
    return (at(xi, yi) * (1 - fx) + at(xi + 1, yi) * fx) * (1 - fy) + (at(xi, yi + 1) * (1 - fx) + at(xi + 1, yi + 1) * fx) * fy

def fbm(x, y, seed, octaves=5, gain=.55):
    out, a, total = 0, 1.0, 0
    for o in range(octaves):
        out = out + a * noise(x * 2 ** o + 17.3 * o, y * 2 ** o - 9.1 * o, seed + o); total += a; a *= gain
    return out / total

def grid():
    return np.meshgrid((np.arange(N) + .5) / N * 2 - 1, 1 - (np.arange(N) + .5) / N * 2)

def paint(c, colour, amount):
    a = np.clip(amount, 0, 1)[..., None]
    return c * (1 - a) + np.array(colour) * a

def add(c, colour, amount):
    return c + np.array(colour) * np.clip(amount, 0, 4)[..., None]

def knots(u, v, seed, scale, sharp):
    return np.clip((fbm(u * scale, v * scale, seed, 3, .6) - sharp) / (.75 - sharp), 0, 1)

def save(name, c, dust, bulge, core):
    r = np.hypot(*grid())
    c = np.clip(c * smooth(1.0, .74, r)[..., None], 0, 4)
    top = c.max(2); soft = np.where(top > .55, .55 + .4 * np.tanh((top - .55) / .4), top)
    c = c * (soft / np.maximum(top, 1e-3))[..., None]
    dust = np.clip(dust * smooth(1.0, .7, r), 0, 1)
    out = np.dstack([np.clip(c, 0, 1), 1 - .75 * dust])
    Image.fromarray((out * 255 + .5).astype(np.uint8), "RGBA").save(OUT / f"gal-{name}.webp", quality=84, alpha_quality=80, method=6, exact=True)
    return dict(bulge=bulge, core=core)

def spiral(u, v, seed, pitch, wobble=.5):
    """radius, and the winding coordinate that is constant along a logarithmic arm; bent a little by noise"""
    r = np.hypot(u, v) + 1e-4; th = np.arctan2(v, u)
    u2, v2 = u + .05 * fbm(u * 4, v * 4, seed), v + .05 * fbm(u * 4 + 9, v * 4, seed)
    r2 = np.hypot(u2, v2) + 1e-4
    phase = np.arctan2(v2, u2) - np.log(r2) / math.tan(math.radians(pitch)) + wobble * fbm(u * 3, v * 3, seed + 5)
    return r, th, phase

def strands(r, phase, seed, across, along):
    """noise drawn out along the arms: coordinates (distance across the winding, angle along it)"""
    k = phase / (2 * math.pi)
    k = k - np.floor(k)
    # two copies, half a turn apart, so that the seam of the angle never shows
    a = fbm(k * along, r * across, seed); b = fbm(((k + .5) % 1) * along + 31, r * across, seed)
    w = np.abs(k - .5) * 2
    return b * w + a * (1 - w)

def grain(name, angle, amount):
    """the fine clumpiness of a photographed disc (its arms and colour taken away), turned to another place"""
    lum = np.asarray(Image.open(OUT / f"gal-{name}.webp").convert("RGB"), float).mean(2) / 255
    ratio = (lum + .03) / (blur(lum, N / 130) + .03)
    u, v = grid(); a = math.radians(angle)
    x, y = (u * math.cos(a) - v * math.sin(a)) * .8, (u * math.sin(a) + v * math.cos(a)) * .8
    got = sample(ratio[..., None], (x + 1) / 2 * N - .5, (1 - y) / 2 * N - .5)[..., 0]
    return np.clip(1 + (got - 1) * amount, .45, 1.9)[..., None]

def m31():
    u, v = grid(); r, th, phase = spiral(u, v, 310, 12, 1.1)
    fine = fbm(u * 60, v * 60, 311, 4, .65)
    s1, s2, s3 = strands(r, phase, 312, 26, 9), strands(r, phase, 320, 55, 16), strands(r, phase, 330, 12, 5)
    patch = fbm(u * 7, v * 7, 313, 4, .6)                                   # breaks every ring into pieces of arm
    arms = smooth(.05, .65, np.cos(phase * 2) * .62 + s1 * 1.1 + s3 * .45 + patch * .5)
    c = np.zeros((N, N, 3))
    disc = np.exp(-r / .34)
    c = add(c, (.66, .57, .50), disc * .52 * (1 - smooth(.30, .62, r)))       # old disc inside, dim beside the bulge
    c = add(c, (.47, .53, .68), disc * 1.45 * smooth(.26, .6, r))             # bluer outside
    c = add(c, (.80, .68, .55), arms * disc * .34 * smooth(.08, .2, r) * (1 - smooth(.3, .5, r)))
    c = c * (1 + (.45 * arms + .1 * s2) * smooth(.1, .24, r) + .4 * fine)[..., None]
    c = c * grain("M101", 143, 1.5) * 1.35
    ring = np.exp(-((r - .41 - .02 * s3 - .022 * np.cos(th - .6)) / .042) ** 2) * np.clip(1 + 1.1 * patch, .25, 1.6)   # about 10 kpc
    outer = np.exp(-((r - .64 - .05 * s1 - .03 * np.cos(th + 2)) / .07) ** 2) * np.clip(.8 + 1.6 * patch, .1, 1.5)
    blue = ring * smooth(-.35, .4, s1 + .5 * s2) + .4 * outer * smooth(-.15, .5, s3 + s2) + .35 * arms * smooth(.3, .55, r)
    c = add(c, (.48, .60, .86), blue * .55 * np.clip(1 + .8 * fine, 0, 2))
    c = add(c, (.75, .82, 1.0), knots(u, v, 340, 55, .28) * (1.5 * ring + .5 * outer + .25 * arms * smooth(.25, .5, r)) * .65)
    pink = knots(u, v, 350, 36, .16) * (1.7 * ring + .45 * outer + .2 * arms * smooth(.2, .5, r))
    c = add(c, (1.0, .40, .50), pink * .85)
    # dust: thin dark lanes on the inner edge of the arms and of the ring, broken and branching
    lane = smooth(.10, .55, np.cos(phase * 2 + 1.5) * .55 + s2 * 1.2 + strands(r, phase, 360, 90, 22) * .6 + patch * .45)
    rim = np.exp(-((r - .365 - .03 * s3 - .018 * np.cos(th - .6)) / .024) ** 2) * smooth(-.45, .15, s2 + s1 * .5)
    rim2 = np.exp(-((r - .25 - .03 * s1) / .02) ** 2) * smooth(-.3, .2, s2) + np.exp(-((r - .54 - .05 * s3) / .028) ** 2) * smooth(-.3, .2, s1)
    dust = np.clip(lane * smooth(.09, .2, r) * smooth(.78, .5, r) * .85 + rim * .95 + rim2 * .8, 0, 1)
    dust = dust * np.clip(.85 + .7 * fine, 0, 1)
    c = c * (1 - dust[..., None] * np.array((.62, .72, .80)))
    c = add(c, (1.0, .84, .60), (.50 * np.exp(-(r / .13) ** 2) + .16 * np.exp(-(r / .25) ** 2)) * (1 - .55 * dust))   # the bulge, about a quarter of the radius
    c = c * grain("M81", 67, .9)
    return save("M31", c * 1.1, dust, [1.3, .42], [1.0, .86, .64])

def m74():
    u, v = grid(); r, th, phase = spiral(u, v, 74, 17, .45)
    fine = fbm(u * 55, v * 55, 741, 4, .65); s1, s2 = strands(r, phase, 742, 18, 8), strands(r, phase, 743, 45, 17)
    arm = smooth(.35, .95, np.cos(phase * 2) + s1 * .55)
    spur = smooth(.45, .9, np.cos(phase * 5 + 2) * .5 + s2 * 1.4)
    c = np.zeros((N, N, 3)); disc = np.exp(-r / .36)
    c = add(c, (.40, .45, .58), disc * .8 * (1 + .25 * s2 + .6 * fine))
    body = smooth(.07, .2, r) * smooth(.95, .5, r)
    c = add(c, (.36, .52, .85), arm * body * .42 * (1 + .9 * s2 + .5 * fine))
    c = add(c, (.36, .50, .80), spur * body * .30)
    c = add(c, (.72, .84, 1.0), knots(u, v, 744, 48, .25) * (arm + .25 * spur) * body * .75)
    c = add(c, (.98, .38, .52), knots(u, v, 745, 36, .36) * (arm + .2) * body * .65)
    dust = smooth(.25, .85, np.cos(phase * 2 + 1.25) + s2 * .9) * smooth(.04, .14, r) * smooth(.8, .5, r)
    c = c * (1 - .7 * dust[..., None] * np.array((.6, .72, .8)))
    c = add(c, (1.0, .86, .62), .75 * np.exp(-(r / .085) ** 2) + .22 * np.exp(-(r / .2) ** 2))
    c = c * grain("M101", 251, 1.6) * np.clip(1 + .45 * fine, 0, 2)[..., None]
    return save("M74", c, dust * .9, [.12, .05], [1.0, .86, .62])

def m83():
    src = np.asarray(Image.open(OUT / "gal-M51.webp").convert("RGBA"), float) / 255
    u, v = grid(); a, stretch = math.radians(112), 1.04
    x, y = (u * math.cos(a) - v * math.sin(a)) / stretch, -(u * math.sin(a) + v * math.cos(a)) / stretch   # turned and mirrored
    got = sample(src, (x + 1) / 2 * N - .5, (1 - y) / 2 * N - .5)
    c, dust = got[..., :3], np.clip((1 - got[..., 3]) / .75, 0, 1)
    r = np.hypot(u, v)
    c = c * np.array((1.16, .93, .80))                                     # an older, redder face
    fine = fbm(u * 45, v * 45, 831, 4, .65)
    pink = knots(u, v, 832, 34, .3) * smooth(.12, .3, r) * smooth(.8, .45, r) * np.clip(c.mean(2) * 3, 0, 1)
    c = add(c, (.9, .28, .42), pink * .42)
    b = math.radians(52); p, q = u * math.cos(b) + v * math.sin(b), -u * math.sin(b) + v * math.cos(b)
    q = q + .018 * fbm(p * 9, q * 9, 833)
    bar = np.exp(-(np.abs(p) / .31) ** 4 - (q / .062) ** 2)
    c = c * (1 - .6 * bar[..., None]) + (np.array((.95, .76, .50)) * (.82 + .3 * fine)[..., None]) * bar[..., None] * .92
    lanes = np.exp(-((q - .032 * np.sign(p)) / .014) ** 2) * smooth(.035, .09, np.abs(p)) * smooth(.3, .2, np.abs(p)) * np.clip(.8 + fine, 0, 1)
    c = c * (1 - .65 * lanes[..., None] * np.array((.55, .7, .8)))
    ends = np.exp(-((np.abs(p) - .27) / .04) ** 2 - (q / .06) ** 2)
    c = add(c, (.95, .36, .48), ends * knots(u, v, 834, 40, .1) * 1.1)
    c = add(c, (1.0, .85, .6), .4 * np.exp(-(r / .06) ** 2))
    return save("M83", c, np.maximum(dust, lanes * .8), [.14, .06], [1.0, .84, .6])

def smc():
    u, v = grid()
    wu, wv = u + .22 * fbm(u * 2.2, v * 2.2, 90), v + .22 * fbm(u * 2.2 + 7, v * 2.2, 91)
    def blob(x0, y0, a, b, ang):
        t = math.radians(ang); p, q = (wu - x0) * math.cos(t) + (wv - y0) * math.sin(t), -(wu - x0) * math.sin(t) + (wv - y0) * math.cos(t)
        return np.exp(-((p / a) ** 2 + (q / b) ** 2))
    body = blob(-.08, .10, .36, .24, 58) + .6 * blob(.12, -.22, .24, .17, 20) + .34 * blob(.46, -.30, .30, .09, -18)   # the wing
    clump = fbm(wu * 6, wv * 6, 92, 5, .62); fine = fbm(u * 50, v * 50, 93, 4, .7)
    c = add(np.zeros((N, N, 3)), (.55, .58, .68), body * .34 * np.clip(1 + .9 * clump + .5 * fine, 0, 3))
    young = smooth(.0, .45, fbm(wu * 4 + 3, wv * 4, 94, 4, .6)) * np.clip(body * 2, 0, 1)
    c = add(c, (.45, .60, .95), young * .30 * np.clip(1 + fine * 1.4, 0, 3))
    c = add(c, (.82, .88, 1.0), knots(u, v, 95, 46, .3) * np.clip(body * 1.6, 0, 1) * .7)
    pink = np.zeros_like(u)
    rnd = np.random.default_rng(96)
    for _ in range(46):      # regions of glowing gas: many small, a few large, mostly in the body and towards the wing
        x0, y0 = rnd.normal((-.04, -.02), (.2, .19)); size = .006 + .03 * rnd.random() ** 3
        d = np.hypot(u - x0 + .018 * fbm(u * 30, v * 30, 97), v - y0 + .018 * fbm(u * 30 + 5, v * 30, 98))
        pink += np.exp(-(d / size) ** 2) * (.5 + .6 * rnd.random()) + .0
    c = add(c, (.98, .42, .56), pink * np.clip(body * 2.5, 0, 1) * .8)
    dust = smooth(.15, .6, fbm(wu * 7 + 11, wv * 7, 99, 5, .6)) * np.clip(body, 0, 1) * .35
    c = c * (1 - .5 * dust[..., None])
    return save("NGC292", c * 1.6, dust, [0.0, 0.0], [1.0, .9, .85])

table = {name: bake(name, g) for name, g in GALAXIES.items()}
table.update(M31=m31(), M74=m74(), M83=m83(), NGC292=smc())
(OUT / "gal-table.mjs").write_text("// Made by tools/voyage/bake-galaxies.py.\nexport const MAPS = " + json.dumps(table) + ";\n")
for name in table:
    print(name, (OUT / f"gal-{name}.webp").stat().st_size, table[name])
