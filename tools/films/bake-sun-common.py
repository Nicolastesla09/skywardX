"""Shared helpers of the SKY-227 bakes for the Sun film (imported by the other bake-sun-*.py).
Needs numpy, scipy, pillow. Output goes to assets/films/data/hd/."""
import gzip, json, os
import numpy as np
from scipy import fft, ndimage
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "films", "data", "hd")
W = 2  # threads


def save_vol(name, data, **extra):
    """data: uint8 [z, y, x] or [z, y, x, c]; written for K.volume (x runs fastest)."""
    if data.ndim == 3:
        data = data[..., None]
    z, y, x, c = data.shape
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name + ".vol.bin"), "wb") as f:
        f.write(gzip.compress(np.ascontiguousarray(data).tobytes(), 9, mtime=0))
    head = dict(size=[x, y, z], channels=c, **extra)
    with open(os.path.join(OUT, name + ".vol.json"), "w") as f:
        json.dump(head, f)
    print(name, head, os.path.getsize(os.path.join(OUT, name + ".vol.bin")) / 1e6, "MB")


def save_img(name, data, quality=88):
    """data: uint8 [h, w] or [h, w, 3]."""
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name + ".webp")
    Image.fromarray(data).save(p, "WEBP", quality=quality, method=6)
    print(name, data.shape, os.path.getsize(p) / 1e6, "MB")


def u8(a):
    return np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)


def noise_field(shape, slope, seed, kmin=1.0, kmax=None):
    """Gaussian random field, periodic, power ~ k^-slope, unit variance."""
    r = np.random.default_rng(seed)
    a = fft.rfftn(r.standard_normal(shape).astype(np.float32), workers=W)
    ks = [fft.fftfreq(n) * n for n in shape[:-1]] + [fft.rfftfreq(shape[-1]) * shape[-1]]
    k = np.sqrt(sum(g.astype(np.float32) ** 2 for g in np.meshgrid(*ks, indexing="ij")))
    f = np.where(k >= kmin, np.maximum(k, kmin) ** (-slope / 2.0), 0).astype(np.float32)
    if kmax:
        f *= np.exp(-(k / kmax) ** 4)
    out = fft.irfftn(a * f, s=shape, workers=W).astype(np.float32)
    return out / out.std()
