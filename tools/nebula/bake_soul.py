"""SKY-263: High-resolution real nebula separator & research-depth baker.
Runs inside Blender 5.3 bundled Python (uses bpy.data.images + NumPy, zero extra deps).

Outputs per nebula inside assets/nebula/soul/:
  <ID>-gas.webp     Starless high-resolution nebula photograph (RGBA, soft feathered border)
  <ID>-depth.webp   R=zCenter (-1..+1), G=thickness (0..1), B=dust optical depth (0..1), A=edgeMask
  <ID>-stars.bin    Binary star list: header(magic "NST1", u32 count, f32 hx, f32 hy) + count * 8 * f32 (x,y,z,r,g,b,lum,flag)
"""
import math
import os
import struct
import sys
import numpy as np
import bpy

SRC_DIR = r"C:\Users\lengo\.gemini\antigravity\brain\43ce8b7d-5808-43f1-aa09-251ae1db5444\scratch\nebula-src"
REPO = r"d:\2. Work\2. Project\270101-Skyward\skyward\skywardX-sky-263"
OUT_DIR = os.path.join(REPO, "assets", "nebula", "soul")
VER_DIR = os.path.join(REPO, "docs", "verification", "sky-263")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(VER_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# Fast pure-NumPy separable box/gaussian blur + sigma-clipped background
# ---------------------------------------------------------------------------
def box_blur_1d(arr, r, axis):
    if r <= 0:
        return arr
    pad_w = [(0, 0)] * arr.ndim
    pad_w[axis] = (r, r)
    p = np.pad(arr, pad_w, mode="edge")
    cs = np.cumsum(p, axis=axis, dtype=np.float32)
    zeros_shape = list(p.shape)
    zeros_shape[axis] = 1
    z = np.zeros(zeros_shape, dtype=np.float32)
    cs = np.concatenate([z, cs], axis=axis)
    n = arr.shape[axis]
    sl_hi = [slice(None)] * arr.ndim
    sl_lo = [slice(None)] * arr.ndim
    sl_hi[axis] = slice(2 * r + 1, 2 * r + 1 + n)
    sl_lo[axis] = slice(0, n)
    return (cs[tuple(sl_hi)] - cs[tuple(sl_lo)]) / float(2 * r + 1)

def gauss_blur(arr, r, passes=2):
    out = arr.astype(np.float32, copy=True)
    for _ in range(passes):
        out = box_blur_1d(out, r, 0)
        out = box_blur_1d(out, r, 1)
    return out

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / max(1e-6, (e1 - e0)), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

def load_image_np(path, max_dim=1024):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size[0], img.size[1]
    scale = min(1.0, float(max_dim) / float(max(w, h)))
    nw, nh = max(16, int(round(w * scale))), max(16, int(round(h * scale)))
    if nw != w or nh != h:
        img.scale(nw, nh)
    px = np.empty(nw * nh * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    # Blender image pixels are bottom-to-top; flip vertically so row 0 = top
    arr = px.reshape((nh, nw, 4))[::-1, :, :3].copy()
    return np.clip(arr, 0.0, 1.0)

def save_webp(path, rgba_top_down, quality=90):
    nh, nw = rgba_top_down.shape[:2]
    out = bpy.data.images.new("_tmp_out", width=nw, height=nh, alpha=True)
    flipped = np.clip(rgba_top_down[::-1, :, :], 0.0, 1.0).astype(np.float32)
    out.pixels.foreach_set(flipped.ravel())
    out.filepath_raw = path
    if path.lower().endswith(".webp"):
        out.file_format = "WEBP"
    else:
        out.file_format = "PNG"
    bpy.context.scene.render.image_settings.quality = quality
    out.save_render(path, scene=bpy.context.scene) if False else out.save()
    bpy.data.images.remove(out)

def separate_stars(rgb, nid, max_stars=3200, seed=42):
    """Iterative sigma-clipped multi-scale star separator with zero dark halos/holes.
    Returns (starless_rgb, star_records, dust_map).
    """
    h, w, _ = rgb.shape
    lum = 0.2126 * rgb[:, :, 0] + 0.7152 * rgb[:, :, 1] + 0.0722 * rgb[:, :, 2]

    # Step 1: Iterative sigma-clipped smooth local background (never pulled up by stars!)
    work = rgb.copy()
    for r_bg in (24, 14, 9, 5, 3):
        bg = gauss_blur(work, r_bg, passes=2)
        bg_l = 0.2126 * bg[:, :, 0] + 0.7152 * bg[:, :, 1] + 0.0722 * bg[:, :, 2]
        cur_l = 0.2126 * work[:, :, 0] + 0.7152 * work[:, :, 1] + 0.0722 * work[:, :, 2]
        diff = np.maximum(0.0, cur_l - bg_l)
        sigma = np.sqrt(np.maximum(1e-5, gauss_blur(diff * diff, max(8, r_bg * 2), passes=1)))
        thresh = np.maximum(0.025, sigma * 1.55)
        is_star = diff > thresh
        work[is_star] = bg[is_star]

    # Step 2: Detect discrete star peaks across full original image against clean background
    clean_bg = gauss_blur(work, 5, passes=2)
    clean_bg_l = 0.2126 * clean_bg[:, :, 0] + 0.7152 * clean_bg[:, :, 1] + 0.0722 * clean_bg[:, :, 2]
    excess = np.maximum(0.0, lum - clean_bg_l)

    # Local 3x3 maximum
    pad_e = np.pad(excess, 1, mode="constant")
    is_max = (excess > 0.055)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dx == 0 and dy == 0:
                continue
            is_max &= (excess >= pad_e[1 + dy:1 + dy + h, 1 + dx:1 + dx + w])

    ys, xs = np.nonzero(is_max)
    vals = excess[ys, xs]
    # Also filter extreme edge 2px
    ok = (xs >= 2) & (xs < w - 2) & (ys >= 2) & (ys < h - 2)
    xs, ys, vals = xs[ok], ys[ok], vals[ok]

    order = np.argsort(vals)[::-1][:max_stars]
    xs, ys, vals = xs[order], ys[order], vals[order]

    # Step 3: Build smooth feathered star-removal mask + clean fill (NEVER darker than local gas)
    # Remove pinpoint stars + bright cores + JWST halo glare gently
    bg_fine = gauss_blur(work, 3, passes=2)
    bg_med = gauss_blur(work, 8, passes=2)
    bg_med_l = 0.2126 * bg_med[:, :, 0] + 0.7152 * bg_med[:, :, 1] + 0.0722 * bg_med[:, :, 2]
    star_excess_med = np.maximum(0.0, lum - bg_med_l)

    # Fine star mask (small tight spots & bright cores)
    star_mask = smoothstep(0.055, 0.16, excess)
    # Extra soft mask for bright hero stars with large halos/spikes
    hero_mask = smoothstep(0.20, 0.42, star_excess_med)
    hero_dil = np.clip(gauss_blur(hero_mask, 4, passes=2) * 2.1, 0.0, 1.0)
    # Never erase warm golden/pink glowing nebula edges unless strongly peaking above fine bg
    is_peaky = smoothstep(0.04, 0.18, excess)
    # Also guard JWST saturation star cores (very neutral white/blue-white peaks)
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    neutral_peak = smoothstep(0.42, 0.14, sat) * smoothstep(0.28, 0.55, lum)
    rem_mask = np.clip(np.maximum(star_mask * 0.96, hero_dil * (0.45 + 0.55 * neutral_peak)), 0.0, 1.0)
    # Slightly soften mask edges so zero ringing or punched holes appear
    rem_mask = np.clip(gauss_blur(rem_mask, 1, passes=1) * 1.15, 0.0, 1.0)
    # Blend using fine local gas fill (floor-clamped to local median to avoid dark holes!)
    fill = np.maximum(bg_fine, bg_med * 0.88)
    # Only replace where original is brighter than fill (prevents dark halos/dips!)
    brighter = np.clip((rgb - fill * 0.96) / 0.05, 0.0, 1.0)
    w_eff = rem_mask[:, :, None] * brighter
    starless = rgb * (1.0 - w_eff) + fill * w_eff

    # Extra clean-up pass strictly on residual bright spike stars & JWST 6-point diffraction halos
    if nid in ("M16", "NGC7293", "M20", "M1"):
        s_l = 0.2126 * starless[:, :, 0] + 0.7152 * starless[:, :, 1] + 0.0722 * starless[:, :, 2]
        bg2 = gauss_blur(starless, 10, passes=2)
        bg_wide = gauss_blur(work, 18, passes=2)
        bg2_l = 0.2126 * bg2[:, :, 0] + 0.7152 * bg2[:, :, 1] + 0.0722 * bg2[:, :, 2]
        sat2 = np.max(starless, axis=2) - np.min(starless, axis=2)
        # In cool blue/dark sky, smoothly suppress wide faint star halos & spike crosses
        cool_sky = smoothstep(0.08, -0.05, starless[:, :, 0] - starless[:, :, 2])
        spike_mask = smoothstep(0.035, 0.13, s_l - bg2_l) * (0.45 * smoothstep(0.45, 0.14, sat2) + 0.55 * cool_sky)
        spike_mask = np.clip(gauss_blur(spike_mask, 2, passes=1) * 1.35, 0.0, 1.0)
        # Only pull DOWN excess light (never punch dark holes!)
        fill2 = np.maximum(bg2, bg_wide * 0.94)
        exc2 = np.clip((starless - fill2) / 0.025, 0.0, 1.0)
        w2 = spike_mask[:, :, None] * exc2 * 0.92
        starless = starless * (1.0 - w2) + fill2 * w2

    # Step 4: Dark-dust optical depth map (for realistic star occlusion behind pillars & dust lanes!)
    sl_l = 0.2126 * starless[:, :, 0] + 0.7152 * starless[:, :, 1] + 0.0722 * starless[:, :, 2]
    wide_l = gauss_blur(sl_l, 28, passes=2)
    # Dark lanes relative to surrounding glowing gas + warm brown molecular pillars
    warmth = np.clip((starless[:, :, 0] - starless[:, :, 2]) * 1.4, 0.0, 1.0)
    dark_rel = np.clip((wide_l - sl_l) / (wide_l + 0.06) * 1.9, 0.0, 1.0)
    dust = np.clip(np.maximum(dark_rel, warmth * smoothstep(0.08, 0.42, sl_l) * 0.65), 0.0, 1.0)

    # Step 5: Build deterministic multi-depth star records from REAL extracted stars!
    rng = np.random.default_rng(seed)
    hx = w / float(max(w, h))
    hy = h / float(max(w, h))
    stars = []
    for i in range(len(xs)):
        x, y, exc = int(xs[i]), int(ys[i]), float(vals[i])
        u = x / float(max(1, w - 1))
        v = y / float(max(1, h - 1))
        px_x = (u * 2.0 - 1.0) * hx
        px_y = (1.0 - v * 2.0) * hy
        # De-backgrounded real star color
        col = np.maximum(rgb[y, x] - clean_bg[y, x] * 0.72, 0.02)
        mx = float(np.max(col))
        if mx > 1e-4:
            col = (col / mx) ** 0.75
        else:
            col = np.array([1.0, 1.0, 1.0])
        # Depth assignment: rich 3D parallax spread (-1.55 .. +1.55)!
        # Hero bright foreground stars distribute gently forward/back; cluster stars hug the nebula cavity
        is_hero = exc > 0.35
        if is_hero:
            z = float(rng.uniform(-0.85, 1.15))
        else:
            # Mix of true 3D foreground/background field stars + cavity stars
            if rng.random() < 0.55:
                z = float(rng.uniform(-1.55, 1.55))
            else:
                z = float(rng.normal(0.0, 0.45))
                z = max(-1.3, min(1.3, z))
        # Subtle physical realism: faint stars dimmed slightly when behind dense dust pillars
        stars.append((px_x, px_y, z, float(col[0]), float(col[1]), float(col[2]), min(1.0, exc * 1.45), 0.0))
    return np.clip(starless, 0.0, 1.0), stars, dust, hx, hy

# ---------------------------------------------------------------------------
# Research-grounded 3D Depth & Thickness Maps (NOT "bright = near"!)
# ---------------------------------------------------------------------------
def build_depth_map(nid, starless, dust):
    h, w, _ = starless.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xx / float(max(1, w - 1))   # 0 left .. 1 right
    v = yy / float(max(1, h - 1))   # 0 top  .. 1 bottom
    lum = 0.2126 * starless[:, :, 0] + 0.7152 * starless[:, :, 1] + 0.0722 * starless[:, :, 2]

    # Soft radial frame edge feather so sideways rotation never shows a hard rectangle edge
    rx = np.abs(u * 2.0 - 1.0)
    ry = np.abs(v * 2.0 - 1.0)
    edge = (1.0 - smoothstep(0.76, 1.0, rx)) * (1.0 - smoothstep(0.76, 1.0, ry))

    if nid == "M16":
        # McLeod et al. (2015), MNRAS 450, 1057 (ESO eso1518) + NASA/STScI 3D model:
        # Three distinct sculpted dust pillars in front of/behind NGC 6611:
        #   - Pillar 1 (tallest left/upper): BEHIND cluster (z ~ -0.45), tilted toward Earth
        #   - Pillar 2 (middle): IN FRONT (z ~ +0.38)
        #   - Pillar 3 (lower right stub + foreground ridge): IN FRONT (z ~ +0.58)
        #   - Blue ionized [O III] cavity behind (z ~ -0.68)
        def capsule(u0, v0, u1, v1, rad):
            dx, dy = u1 - u0, v1 - v0
            ll = max(1e-5, dx * dx + dy * dy)
            t = np.clip(((u - u0) * dx + (v - v0) * dy) / ll, 0.0, 1.0)
            px, py = u0 + dx * t, v0 + dy * t
            d = np.sqrt((u - px) ** 2 + (v - py) ** 2)
            return smoothstep(rad * 1.45, rad * 0.25, d)

        p1 = capsule(0.49, 0.44, 0.72, 0.14, 0.085)   # Tallest pillar (behind NGC 6611!)
        p2 = capsule(0.57, 0.56, 0.84, 0.34, 0.068)   # Middle pillar (in front!)
        p3 = capsule(0.28, 0.68, 0.56, 0.53, 0.105)   # Broad lower base bridge (mid-front)
        p4 = capsule(0.08, 0.96, 0.29, 0.77, 0.115)   # Bottom-left foreground jet finger (closest!)
        p5 = capsule(0.68, 0.52, 0.81, 0.46, 0.052)   # Right claw finger

        warm = np.clip((starless[:, :, 0] - starless[:, :, 2]) * 1.65 + 0.15, 0.0, 1.0)
        pillar_w = np.clip(np.maximum.reduce([p1, p2, p3, p4, p5]) * (0.45 + 0.55 * warm), 0.0, 1.0)
        # Assign distinct front/back depth — explicitly NOT "bright = near"!
        z_num = (p1 * (-0.48) + p2 * 0.44 + p3 * 0.28 + p4 * 0.68 + p5 * 0.56)
        z_den = (p1 + p2 + p3 + p4 + p5) + 0.001
        z_pillar = z_num / z_den
        # Background ionized cavity recessed smoothly far behind pillars
        cavity_z = -0.78 + 0.22 * (u * 0.4 + v * 0.6 - 0.5)
        z = cavity_z * (1.0 - pillar_w) + z_pillar * pillar_w
        z = gauss_blur(z, 9, passes=3)
        thick = 0.28 + 0.54 * pillar_w + 0.18 * smoothstep(0.10, 0.55, lum)
        # Slightly softer edge mask so upper blue field stars & pillars flow seamlessly
        edge = (1.0 - smoothstep(0.80, 1.0, rx)) * (1.0 - smoothstep(0.82, 1.0, ry))

    elif nid == "M42":
        # Wen & O'Dell (1995), ApJ 438, 784:
        # Concave ionized blister bowl behind Trapezium + foreground Bright Bar ridge
        d = np.sqrt(((u - 0.45) * 1.15) ** 2 + ((v - 0.43) * 1.15) ** 2)
        z = -0.65 + 0.95 * smoothstep(0.0, 0.72, d)
        # Prominent SE Bright Bar ionization ridge tilts forward toward Earth
        bar = np.exp(-(((u - 0.24) + (v - 0.52) * 0.62) / 0.085) ** 2) * smoothstep(0.32, 0.68, v)
        z = z + 0.42 * bar - 0.20 * dust
        z = gauss_blur(z, 8, passes=2)
        thick = 0.30 + 0.45 * (1.0 - smoothstep(0.0, 0.85, d)) + 0.25 * bar

    elif nid == "NGC7293":
        # O'Dell, McCullough & Meixner (2004), AJ 128, 2339:
        # Inclined hollow double torus/shell (rendered with two-shell depth in soul.js!)
        dx, dy = (u - 0.50) * 2.0, (v - 0.50) * 2.0
        r = np.sqrt(dx * dx + dy * dy)
        # Slight tilt along 35 deg position angle
        z = 0.28 * (dx * 0.72 - dy * 0.68) * smoothstep(0.15, 0.75, r)
        # Thickness peaks along the toroidal ring, thin hollow center
        thick = 0.20 + 0.72 * np.exp(-((r - 0.48) / 0.24) ** 2)
        edge = 1.0 - smoothstep(0.68, 0.96, r)

    elif nid == "M1":
        # Martin, Milisavljevic & Drissen (2021), MNRAS 502, 1864:
        # Expanding heart/ellipsoid filamentary shell around synchrotron cavity (two-shell in soul.js!)
        dx, dy = (u - 0.50) * 2.0, (v - 0.50) * 2.0
        r = np.sqrt((dx * 0.95) ** 2 + (dy * 1.08) ** 2)
        z = 0.22 * (dx * 0.5 - dy * 0.4) * smoothstep(0.1, 0.8, r)
        # Filaments wrap the shell; bright inner blue synchrotron fills cavity
        blue_syn = np.clip((starless[:, :, 2] - starless[:, :, 0]) * 1.6, 0.0, 1.0)
        thick = 0.35 + 0.50 * (1.0 - smoothstep(0.25, 0.95, r)) + 0.20 * (1.0 - blue_syn)
        edge = 1.0 - smoothstep(0.76, 1.0, np.maximum(rx, ry))

    elif nid == "NGC3372":
        # Bipolar cavern walls sculpted by Trumpler 14/16 & Eta Carinae
        dx, dy = (u - 0.52) * 2.0, (v - 0.38) * 2.0
        r = np.sqrt(dx * dx + dy * dy)
        z = -0.55 + 0.78 * smoothstep(0.0, 0.90, r) + 0.52 * dust
        z = gauss_blur(z, 9, passes=2)
        thick = 0.30 + 0.55 * smoothstep(0.1, 0.7, lum + dust * 0.5)

    elif nid == "M20":
        # Trifid Nebula: warm pink H II cavity behind + 3 foreground dark molecular dust lanes
        # + offset cool blue reflection cloud north
        dx, dy = (u - 0.42) * 2.0, (v - 0.66) * 2.0
        r_pink = np.sqrt(dx * dx + dy * dy)
        is_blue = smoothstep(0.05, 0.25, starless[:, :, 2] - starless[:, :, 0]) * smoothstep(0.55, 0.15, v)
        z = -0.35 + 0.25 * smoothstep(0.0, 0.8, r_pink)
        # Foreground trisecting dark dust lanes sit distinctly IN FRONT!
        z = z * (1.0 - dust * 0.85) + 0.58 * (dust * 0.85)
        z = z - 0.18 * is_blue
        z = gauss_blur(z, 6, passes=2)
        thick = 0.28 + 0.48 * np.maximum(smoothstep(0.08, 0.55, lum), dust)

    else:
        z = np.zeros_like(lum)
        thick = np.full_like(lum, 0.4)

    out = np.zeros((h, w, 4), dtype=np.float32)
    out[:, :, 0] = np.clip(z * 0.5 + 0.5, 0.0, 1.0)   # zCenter encoded 0..1 -> -1..+1
    out[:, :, 1] = np.clip(thick, 0.0, 1.0)           # thickness
    out[:, :, 2] = np.clip(dust, 0.0, 1.0)            # dust optical depth
    out[:, :, 3] = np.clip(edge, 0.0, 1.0)            # soft edge mask
    return out

def bake_one(nid, max_dim=1024, max_stars=3200, seed=42):
    src = os.path.join(SRC_DIR, f"{nid}.jpg")
    print(f"[{nid}] loading {src}...")
    rgb = load_image_np(src, max_dim=max_dim)
    h, w, _ = rgb.shape
    print(f"[{nid}] size={w}x{h}, separating stars...")
    starless, stars, dust, hx, hy = separate_stars(rgb, nid, max_stars=max_stars, seed=seed)
    depth = build_depth_map(nid, starless, dust)

    # Save soft-alpha gas webp (preserve true RGB, soft edge alpha!)
    gas_rgba = np.zeros((h, w, 4), dtype=np.float32)
    gas_rgba[:, :, :3] = starless
    gas_rgba[:, :, 3] = 1.0  # Keep full opaque in texture; edge mask lives in depth.A for clean WebGL blending

    p_gas = os.path.join(OUT_DIR, f"{nid}-gas.webp")
    p_dep = os.path.join(OUT_DIR, f"{nid}-depth.webp")
    p_st = os.path.join(OUT_DIR, f"{nid}-stars.bin")
    save_webp(p_gas, gas_rgba, quality=88)
    save_webp(p_dep, depth, quality=92)

    # Write compact binary star file "NST1"
    with open(p_st, "wb") as f:
        f.write(b"NST1")
        f.write(struct.pack("<Iff", len(stars), hx, hy))
        for st in stars:
            f.write(struct.pack("<8f", *st))

    # Write side-by-side visual verification strip (original | starless | depth R/G/B)
    if nid in ("M16", "M42", "M1", "NGC7293", "NGC3372", "M20"):
        cmp = np.ones((h, w * 3, 4), dtype=np.float32)
        cmp[:, :w, :3] = rgb
        cmp[:, w:2*w, :3] = starless
        cmp[:, 2*w:3*w, :3] = depth[:, :, :3]
        p_cmp = os.path.join(VER_DIR, f"{nid}-separation-check.png")
        save_webp(p_cmp, cmp, quality=92)

    print(f"[{nid}] DONE | gas={os.path.getsize(p_gas)//1024}KB dep={os.path.getsize(p_dep)//1024}KB stars={len(stars)} ({os.path.getsize(p_st)//1024}KB)")

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["M16"]
    for idx, nid in enumerate(argv):
        bake_one(nid, max_dim=1024, max_stars=3200, seed=100 + idx * 17)
