"""SKY-275: Build crisp transparent real-galaxy sprites in assets/galaxies/
from official CC BY 4.0 ESA/Hubble/ESO reference images & existing assets/dso/.
Run: python tools/build_galaxy_sprites.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
REFS = ROOT / "docs" / "reference" / "galaxy"
DSO = ROOT / "assets" / "dso"
OUT = ROOT / "assets" / "galaxies"
OUT.mkdir(parents=True, exist_ok=True)


def radial_mask(h, w, rx=0.47, ry=0.47, soft=0.22):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx / w - 0.5) / rx
    ny = (yy / h - 0.5) / ry
    r = np.sqrt(nx * nx + ny * ny)
    return np.clip(1.0 - np.clip((r - (1.0 - soft)) / soft, 0.0, 1.0), 0.0, 1.0) ** 1.6


def crop_square(img, cx, cy, half):
    w, h = img.size
    x0, y0 = int(cx - half), int(cy - half)
    x1, y1 = int(cx + half), int(cy + half)
    return img.crop((max(0, x0), max(0, y0), min(w, x1), min(h, y1)))


def remove_bg_to_rgba(rgb, bg_pct=20, lo=0.055, hi=0.55, gamma=0.92, r_ell=(0.48, 0.48), angle_deg=0.0, keep_stars=False):
    arr = rgb.astype(np.float32) / 255.0
    h, w, _ = arr.shape
    # Estimate per-channel sky background from dark outer ring / low percentile
    bg = np.percentile(arr.reshape(-1, 3), bg_pct, axis=0)
    sub = np.clip(arr - bg * 0.92, 0.0, 1.0)
    if not keep_stars:
        # Suppress isolated bright foreground stars using a slight median difference clamp
        lum_orig = sub[..., 0] * 0.299 + sub[..., 1] * 0.587 + sub[..., 2] * 0.114
        img_l = Image.fromarray(np.clip(lum_orig * 255, 0, 255).astype(np.uint8), mode="L")
        med = np.asarray(img_l.filter(ImageFilter.MedianFilter(size=5)), dtype=np.float32) / 255.0
        spike = np.clip((lum_orig - med - 0.14) / 0.28, 0.0, 1.0)
        # Attenuate pinpoint spikes while preserving nebulae/bright cores
        keep = 1.0 - 0.72 * spike
        sub *= keep[..., None]

    lum = np.max(sub, axis=-1)
    # Elliptical window to keep edges seamlessly zero
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx = xx / w - 0.5
    dy = yy / h - 0.5
    rad = np.deg2rad(angle_deg)
    ca, sa = np.cos(rad), np.sin(rad)
    rx = dx * ca + dy * sa
    ry = -dx * sa + dy * ca
    er = np.sqrt((rx / r_ell[0]) ** 2 + (ry / r_ell[1]) ** 2)
    win = np.clip((1.0 - er) / 0.32, 0.0, 1.0) ** 1.4

    alpha = np.clip((lum - lo) / (hi - lo), 0.0, 1.0) ** gamma * win
    # Boost gentle color richness so galaxies glow cleanly on pitch-black space
    col = np.clip(sub / np.maximum(np.max(sub), 1e-4), 0.0, 1.0)
    col = np.power(col, 0.86)
    col *= win[..., None]
    # Premultiply-friendly clean RGB with alpha
    rgba = np.dstack([col, alpha])
    return Image.fromarray(np.clip(rgba * 255.0, 0, 255).astype(np.uint8), mode="RGBA")


def build_m31():
    # ref3-m31-noao.jpg (heic0512d, ESA/Hubble & R. Gendler, CC BY 4.0)
    img = Image.open(REFS / "ref3-m31-noao.jpg").convert("RGB")
    w, h = img.size
    # Rotate by -2deg slightly / pad to square centered on M31 core
    side = max(w, h)
    sq = Image.new("RGB", (side, side), (4, 5, 9))
    sq.paste(img, ((side - w) // 2, (side - h) // 2))
    sq = sq.resize((512, 512), Image.Resampling.LANCZOS)
    # Remove foreground bright stars smoothly, keep crisp dust lanes + golden core + blue arms + M32/M110
    rgba = remove_bg_to_rgba(
        np.asarray(sq), bg_pct=18, lo=0.045, hi=0.52, gamma=0.88,
        r_ell=(0.31, 0.50), angle_deg=38.0, keep_stars=False
    )
    rgba.save(OUT / "m31-real.webp", format="WEBP", quality=88, method=6)
    print("OK m31-real.webp", (OUT / "m31-real.webp").stat().st_size, "B")


def build_m33():
    # Existing assets/dso/M33-l.webp has transparent or white-matted background
    img = Image.open(DSO / "M33-l.webp").convert("RGBA")
    arr = np.asarray(img).astype(np.float32) / 255.0
    rgb = arr[..., :3]
    a_in = arr[..., 3]
    # Check if background is actually white or transparent
    if np.mean(a_in) > 0.98 and np.mean(rgb[0:8, 0:8]) > 0.8:
        # White-matted: invert luminance to get dark-sky galaxy!
        lum_w = 1.0 - np.min(rgb, axis=-1)
        col = np.clip((1.0 - (1.0 - rgb)) * 1.1, 0, 1)
        alpha = np.clip((lum_w - 0.03) / 0.55, 0.0, 1.0)
        rgba_arr = np.dstack([col, alpha])
        img_out = Image.fromarray(np.clip(rgba_arr * 255, 0, 255).astype(np.uint8), mode="RGBA")
    else:
        # Real alpha channel! Darken any faint white halo cleanly
        img_out = img
    w, h = img_out.size
    side = max(w, h)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(img_out, ((side - w) // 2, (side - h) // 2))
    sq = sq.resize((512, 512), Image.Resampling.LANCZOS)
    sq.save(OUT / "m33-real.webp", format="WEBP", quality=88, method=6)
    print("OK m33-real.webp", (OUT / "m33-real.webp").stat().st_size, "B")


def build_lmc():
    # ref-lmc-heic0411d.jpg (ESA/Hubble CC BY 4.0) — crisp central bar + Tarantula pink knot + blue OB stars
    img = Image.open(REFS / "ref-lmc-heic0411d.jpg").convert("RGB")
    w, h = img.size
    cx, cy, half = int(w * 0.53), int(h * 0.50), int(min(w, h) * 0.44)
    sq = crop_square(img, cx, cy, half).resize((512, 512), Image.Resampling.LANCZOS)
    rgba = remove_bg_to_rgba(
        np.asarray(sq), bg_pct=28, lo=0.10, hi=0.62, gamma=0.92,
        r_ell=(0.45, 0.43), angle_deg=15.0, keep_stars=False
    )
    rgba.save(OUT / "lmc-real.webp", format="WEBP", quality=88, method=6)
    print("OK lmc-real.webp", (OUT / "lmc-real.webp").stat().st_size, "B")


def build_smc():
    # ref-smc-heic0603d.jpg (ESA/Hubble CC BY 4.0) — bright irregular cloud + pink H II knots
    img = Image.open(REFS / "ref-smc-heic0603d.jpg").convert("RGB")
    w, h = img.size
    cx, cy, half = int(w * 0.44), int(h * 0.46), int(min(w, h) * 0.42)
    sq = crop_square(img, cx, cy, half).resize((512, 512), Image.Resampling.LANCZOS)
    rgba = remove_bg_to_rgba(
        np.asarray(sq), bg_pct=24, lo=0.11, hi=0.64, gamma=0.95,
        r_ell=(0.36, 0.46), angle_deg=-26.0, keep_stars=False
    )
    rgba.save(OUT / "smc-real.webp", format="WEBP", quality=88, method=6)
    print("OK smc-real.webp", (OUT / "smc-real.webp").stat().st_size, "B")


def build_m31_clean_starfield():
    # Extract a crisp high-res Andromeda disk+stars texture directly from ref3 for Part B!
    img = Image.open(REFS / "ref3-m31-noao.jpg").convert("RGB")
    w, h = img.size
    # Rotate M31 horizontally so it aligns cleanly with local galaxy plane (x major, y minor)
    rot = img.rotate(52.0, resample=Image.Resampling.BICUBIC, expand=True, fillcolor=(2, 3, 6))
    rw, rh = rot.size
    sq = crop_square(rot, rw * 0.5, rh * 0.5, min(rw, rh) * 0.47).resize((1024, 1024), Image.Resampling.LANCZOS)
    # Save RGB disk map (1024x1024) for sampling real M31 colors & dust structure in Part B!
    sq.save(OUT / "m31-disk-ref.webp", format="WEBP", quality=88, method=6)
    print("OK m31-disk-ref.webp", (OUT / "m31-disk-ref.webp").stat().st_size, "B")


if __name__ == "__main__":
    build_m31()
    build_m33()
    build_lmc()
    build_smc()
    build_m31_clean_starfield()
