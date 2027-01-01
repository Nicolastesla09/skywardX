#!/usr/bin/env python3
"""SKY-251: the pictures of the laboratory's wormhole scene.
  hd/lab-worm-far_{4k,2k}.webp   the sky on the far side (our choice): bake-lab-worm.c, a volume of gas and dust
  hd/lab-worm-stars.bin          its stars, in the layout of assets/stars/hip7.bin
Usage: python3 tools/films/bake-lab-worm.py [--width 4096] [--preview DIR]   (needs gcc, numpy, Pillow)
The picture is stored as the square root of the light divided by PEAK, so that the dark parts keep their steps; the page
squares it again (assets/lab/worm.js)."""
import argparse
import os
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "assets" / "films" / "data" / "hd"
PEAK = 1.0  # the brightest light the file can hold


def encode(light, rng):
    # a soft shoulder keeps the bright hearts from going flat
    x = np.clip(light, 0, None)
    knee = 0.55 * PEAK
    over = x > knee
    x[over] = knee + (PEAK - knee) * (1 - np.exp(-(x[over] - knee) / (PEAK - knee)))
    v = np.sqrt(x / PEAK) * 255.0
    v += rng.random(v.shape, dtype=np.float32) - 0.5  # dither: no steps in the dark gradients
    return Image.fromarray(np.clip(np.rint(v), 0, 255).astype(np.uint8), "RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--width", type=int, default=4096)
    ap.add_argument("--preview", help="write only a PNG here, not the asset files")
    ap.add_argument("--cone", type=float, help="render only directions with cos to the front above this (while working)")
    a = ap.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        exe, raw, stars = Path(tmp) / "bake", Path(tmp) / "far.raw", Path(tmp) / "stars.bin"
        subprocess.run(["gcc", "-O3", "-march=native", "-ffast-math", "-fopenmp", str(HERE / "bake-lab-worm.c"), "-o", str(exe), "-lm"], check=True)
        env = dict(os.environ, OMP_NUM_THREADS=os.environ.get("OMP_NUM_THREADS", "2"))
        subprocess.run([str(exe), str(a.width), str(raw), str(stars)] + ([str(a.cone)] if a.cone is not None else []), check=True, env=env)
        w, h = a.width, a.width // 2
        light = np.fromfile(raw, np.float32).reshape(h, w, 3)
        rng = np.random.default_rng(251)
        print("light: mean %.4f  99%% %.3f  max %.2f" % (light.mean(), np.percentile(light, 99), light.max()))
        pic = encode(light.copy(), rng)
        if a.preview:
            Path(a.preview).mkdir(parents=True, exist_ok=True)
            pic.save(Path(a.preview) / "far.png")
            (Path(a.preview) / "stars.bin").write_bytes(stars.read_bytes())
            return
        pic.save(OUT / ("lab-worm-far_%dk.webp" % (w // 1024)), quality=90, method=6)
        half = light.reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3))
        encode(half, rng).save(OUT / ("lab-worm-far_%dk.webp" % (w // 2048)), quality=90, method=6)
        (OUT / "lab-worm-stars.bin").write_bytes(stars.read_bytes())
        for f in sorted(OUT.glob("lab-worm*")):
            print(f.name, f.stat().st_size)


if __name__ == "__main__":
    main()
