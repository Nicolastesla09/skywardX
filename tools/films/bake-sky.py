#!/usr/bin/env python3
"""SKY-227: the sky of FilmKit.sky(), from NASA's Deep Star Maps 2020 (celestial J2000 plate carree, RA 0h in the
middle, RA growing to the left).
  python3 -I tools/films/bake-sky.py <dir with mw.exr and stars.exr>
Needs numpy, OpenEXR (>= 3.3) and Pillow. Writes assets/films/data/hd/
  sky_mw_4k.webp, sky_mw_2k.webp  the Milky Way's diffuse light: stored v = sqrt(min(1, linear * GAIN / 0.22))
  sky_faint.bin                   stars fainter than the catalogue already in assets/stars/hip7.bin ("SKS1", as that file)
Measured: positions, brightness and colour. Chosen by eye: GAIN (how bright the Milky Way is on a screen)."""
import os, struct, sys
import numpy as np
import OpenEXR
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "assets", "films", "data", "hd")
SRC = sys.argv[1]
FAINT = 60000  # how many faint stars to keep


def load(name):
    with OpenEXR.File(os.path.join(SRC, name), separate_channels=True) as f:
        c = f.channels()
        return np.stack([np.asarray(c[k].pixels, dtype=np.float32) for k in "RGB"], axis=-1)


def half(a):
    return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) * 0.25


def bake_mw():
    mw = load("mw.exr")
    mw = np.nan_to_num(np.maximum(mw, 0))
    while mw.shape[1] > 4096:
        mw = half(mw)
    lum = mw @ np.array([0.25, 0.65, 0.10], np.float32)
    p999 = float(np.percentile(lum, 99.9))
    gain = 0.12 / p999
    print("mw: p50 %.4g p99.9 %.4g max %.4g gain %.4g" % (np.median(lum), p999, lum.max(), gain))
    rng = np.random.default_rng(7)
    for tag, a in (("4k", mw), ("2k", half(mw))):
        v = np.sqrt(np.clip(a * gain / 0.22, 0, 1)) * 255
        v += rng.random(v.shape[:2])[..., None] + rng.random(v.shape[:2])[..., None] - 1  # dither against bands
        Image.fromarray(np.clip(v + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "sky_mw_%s.webp" % tag), quality=90, method=6)


def catalogue():
    b = open(os.path.join(ROOT, "assets", "stars", "hip7.bin"), "rb").read()
    n = struct.unpack_from("<I", b, 4)[0]
    a = np.frombuffer(b, "<i2", n * 4, 8).reshape(n, 4).astype(np.float64)
    return a[:, 0] / 100 + 180, a[:, 1] / 100, a[:, 2] / 1000, a[:, 3] / 1000


def bake_stars():
    s = np.nan_to_num(np.maximum(load("stars.exr"), 0))
    h, w, _ = s.shape
    lum = s @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    # light of one star: what lies in the 3x3 around a local peak; solid angle shrinks towards the poles
    pad = np.pad(lum, 1, mode="wrap")
    peak = lum > 1e-5
    box = np.zeros_like(lum)
    col = np.zeros_like(s)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            nb = pad[1 + dy : h + 1 + dy, 1 + dx : w + 1 + dx]
            if dx or dy:
                peak &= (lum > nb) if (dy, dx) > (0, 0) else (lum >= nb)
            box += nb
            col += np.roll(s, (-dy, -dx), (0, 1))
    y, x = np.nonzero(peak)
    cosd = np.cos((0.5 - (y + 0.5) / h) * np.pi)
    flux = box[y, x] * np.maximum(cosd, 0.02)
    rgb = col[y, x]
    ra = ((0.5 - (x + 0.5) / w) * 360) % 360
    dec = 90 - (y + 0.5) / h * 180
    print("peaks", len(y))
    # calibrate against the catalogue: magnitude from light, B-V from red over blue
    cra, cdec, cmag, cbv = catalogue()

    def vec(r, d):
        r, d = np.radians(r), np.radians(d)
        return np.stack([np.cos(d) * np.cos(r), np.cos(d) * np.sin(r), np.sin(d)], -1)

    order = np.argsort(-flux)[:400000]
    cv = vec(cra, cdec)
    cell = lambda v: np.floor((v + 1) * 300).astype(np.int64)
    key = lambda c: c[..., 0] * 1000000 + c[..., 1] * 1000 + c[..., 2]
    table = {}
    for i, k in enumerate(key(cell(cv))):
        table.setdefault(int(k), []).append(i)
    pv = vec(ra[order], dec[order])
    pc = cell(pv)
    match = np.full(len(order), -1)
    cos_near = np.cos(np.radians(0.12))
    offs = [np.array((a, b, c)) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)]
    keys = [key(pc + o).tolist() for o in offs]
    for i in range(len(order)):
        for ks in keys:
            for j in table.get(ks[i], ()):
                if pv[i] @ cv[j] > cos_near:
                    match[i] = j
                    break
            if match[i] >= 0:
                break
    m = match >= 0
    # one peak per catalogue star: the brightest
    idx, first = np.unique(match[m], return_index=True)
    mi = order[np.nonzero(m)[0][first]]
    good = (cmag[idx] > 4) & (cmag[idx] < 7)
    zero = np.median(cmag[idx][good] + 2.5 * np.log10(flux[mi][good]))
    ratio = np.log10((rgb[mi][good, 0] + 1e-9) / (rgb[mi][good, 2] + 1e-9))
    fit = np.polyfit(ratio, cbv[idx][good], 1)
    resid = cmag[idx][good] - (zero - 2.5 * np.log10(flux[mi][good]))
    print("matched", len(idx), "zero", round(float(zero), 3), "mag scatter", round(float(np.std(resid)), 3), "bv fit", fit.round(3))
    rest = order[~m][:]
    mag = zero - 2.5 * np.log10(flux[rest])
    keep = (mag > 6.0) & (mag < 12)
    rest, mag = rest[keep][:FAINT], mag[keep][:FAINT]
    bv = np.clip(np.polyval(fit, np.log10((rgb[rest, 0] + 1e-9) / (rgb[rest, 2] + 1e-9))), -0.35, 2.0)
    rows = np.stack([np.round(ra[rest] * 100 - 18000), np.round(dec[rest] * 100), np.round(mag * 1000), np.round(bv * 1000)], -1)
    with open(os.path.join(OUT, "sky_faint.bin"), "wb") as f:
        f.write(b"SKS1" + struct.pack("<I", len(rows)))
        f.write(np.clip(rows, -32768, 32767).astype("<i2").tobytes())
    print("faint stars", len(rows), "to magnitude", round(float(mag.max()), 2))
    # check of the frame: Sirius (RA 101.29, Dec -16.72) must be a bright peak
    d = vec(ra[order[:2000]], dec[order[:2000]]) @ vec(101.287, -16.716)
    print("nearest bright peak to Sirius, degrees:", round(float(np.degrees(np.arccos(min(1.0, d.max())))), 3))


os.makedirs(OUT, exist_ok=True)
bake_mw()
bake_stars()
