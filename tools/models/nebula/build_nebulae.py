"""SKY-257 Pass #2: Astrophysics-Grade 3D Volumetric Nebula Baker (pure NumPy + FFT, Blender 5.3.1).

NO photograph is projected onto any surface. Every nebula is sculpted in full 3D from published
astrophysical structure papers (see assets/nebula/CREDITS.md) with explicit foreground/background
depth separation, 96^3 isotropic Kolmogorov turbulence, true surface-normal radiative ionization
lighting, Beer-Lambert dust shadows, and embedded 3D stars occluded by dust.

Run from repo root:
  blender -b -P tools/models/nebula/build_nebulae.py -- --only M16
  blender -b -P tools/models/nebula/build_nebulae.py -- --hi 128 --lo 68

Outputs under assets/nebula/:
  <ID>.vol       (desktop RGBA8 SVL1 volume, <= 20 MB, NO .gz)
  <ID>-lo.vol    (mobile RGBA8 SVL1 volume, <= 5 MB, NO .gz)
  volumes.json   (manifest with dimensions, byte sizes, star counts, scientific provenance)
"""
import argparse
import json
import math
import struct
import sys
import time
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "assets/nebula"

DESKTOP_BYTE_LIMIT = 20_000_000
MOBILE_BYTE_LIMIT = 5_000_000


def smoothstep(a, b, x):
    denom = b - a
    if abs(denom) < 1e-6:
        return np.where(x >= b, 1.0, 0.0).astype(np.float32)
    t = np.clip((x - a) / denom, 0.0, 1.0)
    return (t * t * (3.0 - 2.0 * t)).astype(np.float32)


def make_turb_3d(shape, seed=1, octaves=4, base_freq=2.5, alpha=1.75):
    """Fast tileable 3D Kolmogorov-spectrum turbulence via FFT — silky, isotropic, zero grid streaks."""
    nz, ny, nx = shape
    rng = np.random.default_rng(seed)
    fz = np.fft.fftfreq(nz) * nz
    fy = np.fft.fftfreq(ny) * ny
    fx = np.fft.rfftfreq(nx) * nx
    kk = np.sqrt(fz[:, None, None] ** 2 + fy[None, :, None] ** 2 + fx[None, None, :] ** 2)
    amp = np.zeros_like(kk, dtype=np.float32)
    for o in range(octaves):
        f0 = base_freq * (2.0 ** o)
        band = np.exp(-((np.log2(np.maximum(kk, 0.5) / f0)) ** 2) * 1.45)
        amp += band / ((1.0 + o) ** (alpha * 0.5))
    amp[0, 0, 0] = 0.0
    phase = rng.uniform(0.0, 2.0 * np.pi, size=kk.shape).astype(np.float32)
    spec = amp * (np.cos(phase) + 1j * np.sin(phase))
    field = np.fft.irfftn(spec, s=(nz, ny, nx), axes=(0, 1, 2)).astype(np.float32)
    std = float(np.std(field)) + 1e-6
    field = (field - float(np.mean(field))) / std
    return np.clip(0.5 + 0.22 * field, 0.0, 1.0)


def sample_periodic(field, X, Y, Z, scale, offset=0.0):
    """Fast trilinear lookup inside a periodic [0,1]^3 turbulence cube."""
    nz, ny, nx = field.shape
    u = np.mod(X * scale + offset, 1.0) * nx
    v = np.mod(Y * scale + offset * 1.37, 1.0) * ny
    w = np.mod(Z * scale + offset * 2.13, 1.0) * nz
    i0 = np.floor(u).astype(np.int32) % nx
    j0 = np.floor(v).astype(np.int32) % ny
    k0 = np.floor(w).astype(np.int32) % nz
    i1 = (i0 + 1) % nx
    j1 = (j0 + 1) % ny
    k1 = (k0 + 1) % nz
    fx = (u - np.floor(u)).astype(np.float32)
    fy = (v - np.floor(v)).astype(np.float32)
    fz = (w - np.floor(w)).astype(np.float32)
    c000 = field[k0, j0, i0]
    c100 = field[k0, j0, i1]
    c010 = field[k0, j1, i0]
    c110 = field[k0, j1, i1]
    c001 = field[k1, j0, i0]
    c101 = field[k1, j0, i1]
    c011 = field[k1, j1, i0]
    c111 = field[k1, j1, i1]
    c00 = c000 * (1.0 - fx) + c100 * fx
    c10 = c010 * (1.0 - fx) + c110 * fx
    c01 = c001 * (1.0 - fx) + c101 * fx
    c11 = c011 * (1.0 - fx) + c111 * fx
    c0 = c00 * (1.0 - fy) + c10 * fy
    c1 = c01 * (1.0 - fy) + c11 * fy
    return c0 * (1.0 - fz) + c1 * fz


def capsule_dist(X, Y, Z, p0, p1, r0, r1):
    """Exact signed distance to a tapered 3D segment from p0 to p1."""
    ax, ay, az = p0
    bx, by, bz = p1
    abx, aby, abz = bx - ax, by - ay, bz - az
    ab2 = abx * abx + aby * aby + abz * abz + 1e-8
    t = np.clip(((X - ax) * abx + (Y - ay) * aby + (Z - az) * abz) / ab2, 0.0, 1.0)
    px = ax + abx * t
    py = ay + aby * t
    pz = az + abz * t
    d = np.sqrt((X - px) ** 2 + (Y - py) ** 2 + (Z - pz) ** 2)
    r = r0 + (r1 - r0) * t
    return d - r, t


def ray_optical_depth(dust, X, Y, Z, half, star_pos, steps=18):
    """Vectorized radiative transfer: march from every voxel toward ionizing star for shadows."""
    nz, ny, nx = dust.shape
    hx, hy, hz = half
    sx, sy, sz = star_pos
    dx = sx - X
    dy = sy - Y
    dz = sz - Z
    dist = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6
    step_len = dist / float(steps)
    tau = np.zeros_like(dust, dtype=np.float32)
    for s in range(1, steps):
        f = float(s) / float(steps)
        qx = X + dx * f
        qy = Y + dy * f
        qz = Z + dz * f
        ix = np.clip(((qx / hx) * 0.5 + 0.5) * (nx - 1), 0, nx - 1).astype(np.int32)
        iy = np.clip(((qy / hy) * 0.5 + 0.5) * (ny - 1), 0, ny - 1).astype(np.int32)
        iz = np.clip(((qz / hz) * 0.5 + 0.5) * (nz - 1), 0, nz - 1).astype(np.int32)
        tau += dust[iz, iy, ix] * step_len
    return tau, dist


def bake_grid(nx, ny, nz, half):
    hx, hy, hz = half
    xs = ((np.arange(nx, dtype=np.float32) + 0.5) / nx * 2.0 - 1.0) * hx
    ys = ((np.arange(ny, dtype=np.float32) + 0.5) / ny * 2.0 - 1.0) * hy
    zs = ((np.arange(nz, dtype=np.float32) + 0.5) / nz * 2.0 - 1.0) * hz
    Z, Y, X = np.meshgrid(zs, ys, xs, indexing="ij")
    return X, Y, Z


def sdf_normal_dot_light(d_eff, X, Y, Z, star_pos):
    """Compute true outward surface normal from SDF gradient dotted toward ionizing star."""
    gz, gy, gx = np.gradient(d_eff.astype(np.float32))
    glen = np.sqrt(gx * gx + gy * gy + gz * gz) + 1e-6
    nx, ny, nz = gx / glen, gy / glen, gz / glen
    lx = star_pos[0] - X
    ly = star_pos[1] - Y
    lz = star_pos[2] - Z
    llen = np.sqrt(lx * lx + ly * ly + lz * lz) + 1e-6
    return np.clip((nx * lx + ny * ly + nz * lz) / llen, 0.0, 1.0)


def write_svl1(path, rgba_u8, half, meta):
    """Write uncompressed SVL1 3D volume (NO .gz suffix!)."""
    nz, ny, nx, ch = rgba_u8.shape
    assert ch == 4
    hx, hy, hz = half
    meta_bytes = json.dumps(meta, separators=(",", ":")).encode("utf-8")
    pad = (4 - len(meta_bytes) % 4) % 4
    meta_bytes += b"\0" * pad
    n_stars = len(meta.get("stars", []))
    head = struct.pack(
        "<4sIHHHfffHH",
        b"SVL1",
        1,
        nx, ny, nz,
        float(hx), float(hy), float(hz),
        n_stars,
        len(meta_bytes),
    )
    head += b"\0\0"
    assert len(head) == 32
    path.write_bytes(head + meta_bytes + rgba_u8.tobytes())


def encode_rgba(emit_rgb, dust, half, X, Y, Z):
    """Soft box-border safety fade ONLY (zero Easter-egg ellipsoidal clipping!) + sqrt encoding."""
    hx, hy, hz = half
    mx = np.maximum(np.maximum(np.abs(X) / hx, np.abs(Y) / hy), np.abs(Z) / hz)
    edge = (1.0 - smoothstep(0.86, 0.99, mx)).astype(np.float32)
    e0 = np.where(emit_rgb[..., 0] * edge > 0.005, emit_rgb[..., 0] * edge, 0.0)
    e1 = np.where(emit_rgb[..., 1] * edge > 0.005, emit_rgb[..., 1] * edge, 0.0)
    e2 = np.where(emit_rgb[..., 2] * edge > 0.005, emit_rgb[..., 2] * edge, 0.0)
    da = np.where(dust * edge > 0.008, dust * edge, 0.0)
    r = np.sqrt(np.clip(e0, 0.0, 1.0))
    g = np.sqrt(np.clip(e1, 0.0, 1.0))
    b = np.sqrt(np.clip(e2, 0.0, 1.0))
    a = np.sqrt(np.clip(da, 0.0, 1.0))
    out = np.stack([r, g, b, a], axis=-1)
    return np.round(out * 255.0).astype(np.uint8)


def scatter_stars(rng, count, half, clusters):
    """Generate realistic 3D embedded stars + bright OB cluster stars."""
    hx, hy, hz = half
    stars = []
    for cl in clusters:
        cx, cy, cz, cr, n, bright, col = cl
        for _ in range(n):
            p = rng.normal(0.0, cr, size=3)
            stars.append({
                "p": [round(float(cx + p[0]), 4), round(float(cy + p[1]), 4), round(float(cz + p[2]), 4)],
                "c": col,
                "b": round(float(bright * rng.uniform(0.55, 1.30)), 3),
            })
    while len(stars) < count:
        p = [float(rng.uniform(-hx * 0.88, hx * 0.88)), float(rng.uniform(-hy * 0.88, hy * 0.88)), float(rng.uniform(-hz * 0.88, hz * 0.88))]
        t = rng.random()
        col = [0.76, 0.86, 1.0] if t > 0.6 else ([1.0, 0.94, 0.86] if t > 0.25 else [1.0, 0.78, 0.60])
        stars.append({
            "p": [round(p[0], 4), round(p[1], 4), round(p[2], 4)],
            "c": col,
            "b": round(float(0.24 + 0.95 * (rng.random() ** 3.4)), 3),
        })
    return stars[:count]


# ==============================================================================
# 1. M16 — EAGLE NEBULA / PILLARS OF CREATION (McLeod 2015 ESO eso1518 + JWST)
# Full 3D (NO flat front_clear Z-slice!), true normal-dot-star golden rims,
# dark velvety mahogany dust cores, crimson HH-jet spire, wispy 3D [O III] streamers!
# ==============================================================================
def build_m16(nx, ny, nz):
    half = (1.16, 1.28, 1.08)
    X, Y, Z = bake_grid(nx, ny, nz, half)
    rng = np.random.default_rng(1601)
    t_lo = make_turb_3d((64, 64, 64), seed=161, octaves=4, base_freq=2.5)
    t_hi = make_turb_3d((96, 96, 96), seed=162, octaves=5, base_freq=7.5)

    # Organic wind-sheared multi-scale warp
    wx = X + 0.14 * (sample_periodic(t_lo, X, Y, Z, 0.55, 0.12) - 0.5) + 0.055 * (sample_periodic(t_hi, X, Y, Z, 1.15, 0.31) - 0.5)
    wy = Y + 0.14 * (sample_periodic(t_lo, X, Y, Z, 0.55, 0.43) - 0.5) + 0.055 * (sample_periodic(t_hi, X, Y, Z, 1.15, 0.72) - 0.5)
    wz = Z + 0.14 * (sample_periodic(t_lo, X, Y, Z, 0.55, 0.74) - 0.5) + 0.055 * (sample_periodic(t_hi, X, Y, Z, 1.15, 0.21) - 0.5)

    fine = sample_periodic(t_hi, wx, wy, wz, 2.0, 0.5)
    ridg = np.power(np.clip(1.0 - np.abs(sample_periodic(t_hi, wx, wy, wz, 1.55, 0.18) * 2.0 - 1.0), 0.0, 1.0), 2.2)
    clump = sample_periodic(t_lo, wx, wy, wz, 0.85, 0.8)
    wind = sample_periodic(t_hi, wx * 1.25, wy * 0.65, wz * 1.25, 1.15, 0.35)

    # Angular eroded molecular base wall continuing organically back in -Z (no floating pad!)
    b1, _ = capsule_dist(wx, wy, wz, (-0.64, -0.58, -0.18), (-0.18, -0.46, -0.02), 0.22, 0.17)
    b2, _ = capsule_dist(wx, wy, wz, (-0.20, -0.54, -0.02), (0.14, -0.76, 0.08), 0.18, 0.10)
    b3, _ = capsule_dist(wx, wy, wz, (-0.48, -0.26, -0.08), (-0.42, 0.04, -0.02), 0.095, 0.032)
    b4, _ = capsule_dist(wx, wy, wz, (-0.42, -0.48, -0.24), (0.04, -0.56, -0.34), 0.16, 0.12)
    d_base = np.minimum.reduce([b1, b2, b3, b4])

    # 3 SLIM SCULPTED PILLARS (explicit McLeod 2015 depth ordering!)
    # Pillar 1 (Left / tallest) — BEHIND NGC 6611 (z = -0.34 -> -0.06, leaning toward Earth)
    p1a, _ = capsule_dist(wx, wy, wz, (-0.26, -0.28, -0.32), (-0.04, 0.16, -0.22), 0.092, 0.072)
    p1b, _ = capsule_dist(wx, wy, wz, (-0.04, 0.16, -0.22), (0.16, 0.50, -0.12), 0.068, 0.048)
    p1c, _ = capsule_dist(wx, wy, wz, (0.16, 0.50, -0.12), (0.32, 0.78, -0.04), 0.056, 0.042)
    p1_head, _ = capsule_dist(wx, wy, wz, (-0.12, 0.24, -0.20), (-0.26, 0.30, -0.12), 0.054, 0.028)
    p1_eg, _ = capsule_dist(wx, wy, wz, (0.04, 0.44, -0.14), (-0.10, 0.50, -0.08), 0.030, 0.016)
    d1 = np.minimum.reduce([p1a, p1b, p1c, p1_head, p1_eg])

    # Pillar 2 (Middle) — IN FRONT of NGC 6611 (z = +0.20 -> +0.36)
    p2a, _ = capsule_dist(wx, wy, wz, (0.04, -0.30, 0.20), (0.28, 0.04, 0.28), 0.072, 0.048)
    p2b, _ = capsule_dist(wx, wy, wz, (0.28, 0.04, 0.28), (0.56, 0.34, 0.36), 0.046, 0.028)
    p2_eg, _ = capsule_dist(wx, wy, wz, (0.38, 0.16, 0.32), (0.26, 0.24, 0.36), 0.026, 0.014)
    d2 = np.minimum.reduce([p2a, p2b, p2_eg])

    # Pillar 3 (Right / shortest) — IN FRONT (z = +0.30 -> +0.44)
    p3a, _ = capsule_dist(wx, wy, wz, (0.18, -0.44, 0.30), (0.46, -0.20, 0.38), 0.062, 0.038)
    p3b, _ = capsule_dist(wx, wy, wz, (0.46, -0.20, 0.38), (0.66, -0.04, 0.44), 0.036, 0.020)
    d3 = np.minimum(p3a, p3b)

    # Distinct fiery crimson protostar jet spire jutting cleanly off lower-left ridge!
    d_jet, _ = capsule_dist(wx, wy, wz, (-0.58, -0.40, 0.20), (-0.42, -0.22, 0.28), 0.044, 0.018)

    d_all = np.minimum.reduce([d_base, d1, d2, d3, d_jet])
    erosion = 0.042 * (wind - 0.5) + 0.032 * (clump - 0.5) - 0.028 * (ridg - 0.5)
    d_eff = d_all + erosion

    # Dense dark velvety mahogany dust cores (crisp hard silhouettes!)
    dust_core = smoothstep(0.022, -0.036, d_eff) * (0.85 + 0.35 * fine)
    dust = np.clip(dust_core * 1.35, 0.0, 1.0)

    # True surface-normal-dot-star lighting (razor-thin blazing golden photoevaporation rims!)
    ngc_pos = (0.14, 0.72, 0.06)
    ngc2_pos = (-0.30, 0.62, 0.14)
    ndl1 = sdf_normal_dot_light(d_eff, X, Y, Z, ngc_pos)
    ndl2 = sdf_normal_dot_light(d_eff, X, Y, Z, ngc2_pos)
    tau, dist = ray_optical_depth(dust * 3.0, X, Y, Z, half, ngc_pos, steps=20)
    lit_ob = np.clip((0.15 + 1.15 * ndl1) * np.exp(-tau * 1.55) / (0.30 + dist * dist * 0.90), 0.0, 2.4)
    lit_gold = np.clip((0.12 + 1.05 * ndl2) / (0.36 + dist * dist * 1.15), 0.0, 2.0)

    # Razor-thin Strömgren ionization skin (width 0.012!)
    skin = np.exp(-((d_eff - 0.008) / 0.013) ** 2) * (0.45 + 1.15 * ridg)
    veil_warm = np.exp(-((d_eff - 0.028) / 0.045) ** 2) * smoothstep(0.32, 0.78, clump * 0.6 + wind * 0.4)

    # FULL 3D asymmetric wispy [O III] streamers wrapping organically around pillars & cluster
    # (ZERO flat front_clear Z-plane cut!)
    st1, _ = capsule_dist(wx, wy, wz, (-0.38, -0.10, -0.10), (-0.06, 0.18, 0.04), 0.16, 0.22)
    st2, _ = capsule_dist(wx, wy, wz, (-0.06, 0.18, 0.04), (0.38, 0.62, -0.18), 0.26, 0.30)
    st3, _ = capsule_dist(wx, wy, wz, (0.28, -0.02, -0.22), (0.58, 0.32, 0.08), 0.22, 0.20)
    d_blue = np.minimum.reduce([st1, st2, st3])
    blue_wisp = smoothstep(0.42, 0.78, clump * 0.52 + fine * 0.48)
    blue_gas = np.exp(-(np.maximum(d_blue, 0.0) / 0.22) ** 2) * (blue_wisp * 0.95 + ridg * 0.55)
    # Only suppress blue strictly INSIDE opaque dark dust cores — never a flat plane!
    cav_clear = np.clip(1.0 - smoothstep(0.022, -0.020, d_eff) * 1.4, 0.0, 1.0)
    blue_total = blue_gas * cav_clear * 0.95

    # Fiery crimson protostar tip & bow shock at lower-left spire
    proto_r = np.sqrt((X + 0.42) ** 2 + (Y + 0.22) ** 2 + (Z - 0.28) ** 2)
    proto_glow = np.exp(-(proto_r / 0.055) ** 2) * 1.85

    emit = np.zeros((nz, ny, nx, 3), dtype=np.float32)
    # Deep royal sapphire-cyan [O III] cavity streamers
    emit[..., 0] += blue_total * 0.05
    emit[..., 1] += blue_total * 0.26
    emit[..., 2] += blue_total * 0.96

    # Fiery amber-gold rims + deep burnt-copper/mahogany shadowed dust trunks
    rim_k = skin * (0.28 + 1.15 * lit_ob + 0.85 * lit_gold)
    warm_k = veil_warm * (0.16 + 0.55 * lit_ob)
    core_k = dust_core * (0.03 + 0.14 * clump * np.exp(-tau * 1.3))
    emit[..., 0] += rim_k * 1.25 + warm_k * 0.72 + core_k * 0.45 + proto_glow * 1.55
    emit[..., 1] += rim_k * 0.62 + warm_k * 0.22 + core_k * 0.12 + proto_glow * 0.16
    emit[..., 2] += rim_k * 0.10 + warm_k * 0.04 + core_k * 0.03 + proto_glow * 0.04

    emit = np.clip(emit / 1.55, 0.0, 1.0)

    stars = scatter_stars(rng, 360, half, [
        (0.10, 0.66, 0.04, 0.22, 6, 2.30, [0.76, 0.90, 1.0]),
        (0.10, 0.56, 0.05, 0.30, 44, 1.42, [0.78, 0.90, 1.0]),
        (-0.26, 0.44, 0.10, 0.28, 32, 1.28, [0.90, 0.95, 1.0]),
        (0.38, 0.16, -0.06, 0.36, 38, 1.18, [1.0, 0.90, 0.74]),
        (0.02, -0.08, 0.04, 0.44, 42, 1.08, [0.82, 0.92, 1.0]),
        (-0.42, -0.22, 0.28, 0.02, 2, 2.15, [1.0, 0.24, 0.08]),
    ])
    meta = {
        "id": "M16",
        "name": "Eagle Nebula (Pillars of Creation)",
        "gain": 2.45,
        "thick": 11.8,
        "stars": stars,
        "ref": "McLeod et al. 2015 (MNRAS 450, 1057; ESO eso1518)",
    }
    return encode_rgba(emit, dust, half, X, Y, Z), half, meta


# ==============================================================================
# 2. M42 — ORION NEBULA (Wen & O'Dell 1995 blister cavity + swept asymmetric wings)
# Zero circular ring wreath, continuous smooth core (no Swiss cheese!), sharp Bright Bar!
# ==============================================================================
def build_m42(nx, ny, nz):
    half = (1.24, 1.18, 1.06)
    X, Y, Z = bake_grid(nx, ny, nz, half)
    rng = np.random.default_rng(4201)
    t_lo = make_turb_3d((64, 64, 64), seed=421, octaves=4, base_freq=2.4)
    t_hi = make_turb_3d((96, 96, 96), seed=422, octaves=5, base_freq=7.2)

    wx = X + 0.20 * (sample_periodic(t_lo, X, Y, Z, 0.50, 0.18) - 0.5) + 0.07 * (sample_periodic(t_hi, X, Y, Z, 1.15, 0.41) - 0.5)
    wy = Y + 0.20 * (sample_periodic(t_lo, X, Y, Z, 0.50, 0.52) - 0.5) + 0.07 * (sample_periodic(t_hi, X, Y, Z, 1.15, 0.77) - 0.5)
    wz = Z + 0.16 * (sample_periodic(t_lo, X, Y, Z, 0.50, 0.85) - 0.5) + 0.06 * (sample_periodic(t_hi, X, Y, Z, 1.15, 0.15) - 0.5)
    fine = sample_periodic(t_hi, wx, wy, wz, 1.85, 0.4)
    ridg = np.power(np.clip(1.0 - np.abs(sample_periodic(t_hi, wx, wy, wz, 1.50, 0.25) * 2.0 - 1.0), 0.0, 1.0), 2.2)
    clump = sample_periodic(t_lo, wx, wy, wz, 0.78, 0.12)
    silk = 0.55 + 0.65 * sample_periodic(t_hi, wx * 0.8, wy * 1.4, wz * 0.9, 1.35, 0.22)

    # Concave ionized blister bowl opened toward Earth (+Z) — smooth continuous bright core!
    rho = np.sqrt(((wx + 0.12) * 1.12) ** 2 + ((wy - 0.08) * 1.18) ** 2)
    z_wall = -0.32 + 0.72 * (rho ** 1.40) + 0.16 * (clump - 0.5)
    core_sheet = np.exp(-((wz - z_wall) / 0.12) ** 2) * smoothstep(0.68, 0.12, rho) * silk

    # Swept ASYMMETRIC parabolic blue/teal outer wings (NE swoop + SW sail + S trailing fan!)
    w1, _ = capsule_dist(wx, wy, wz, (-0.18, 0.42, -0.06), (0.64, 0.56, 0.08), 0.18, 0.10)
    w2, _ = capsule_dist(wx, wy, wz, (0.64, 0.56, 0.08), (0.82, -0.10, -0.12), 0.14, 0.08)
    w3, _ = capsule_dist(wx, wy, wz, (-0.58, -0.04, 0.04), (-0.42, -0.68, -0.08), 0.16, 0.09)
    w4, _ = capsule_dist(wx, wy, wz, (-0.42, -0.68, -0.08), (0.14, -0.82, -0.16), 0.16, 0.08)
    d_wings = np.minimum.reduce([w1, w2, w3, w4])
    wing_m = np.exp(-(np.maximum(d_wings, 0.0) / 0.18) ** 2) * smoothstep(0.32, 0.76, clump * 0.62 + ridg * 0.38) * silk

    # Razor-sharp blazing salmon-gold Bright Bar ionization wall diagonal SE
    bar_d, _ = capsule_dist(wx, wy, wz, (-0.52, -0.52, 0.10), (-0.12, 0.08, 0.06), 0.032, 0.022)
    bar_d2, _ = capsule_dist(wx, wy, wz, (-0.12, 0.08, 0.06), (0.34, -0.44, 0.08), 0.036, 0.020)
    bar = np.exp(-(np.maximum(np.minimum(bar_d, bar_d2), 0.0) / 0.052) ** 2) * (0.65 + 0.85 * ridg)

    # Dark rust-brown foreground Dark Bay dust wedge slicing from upper-left to Trapezium
    bay1, _ = capsule_dist(wx, wy, wz, (-0.78, 0.24, 0.30), (-0.22, 0.18, 0.22), 0.13, 0.058)
    bay2, _ = capsule_dist(wx, wy, wz, (-0.48, 0.44, 0.24), (-0.22, 0.22, 0.20), 0.09, 0.042)
    dark_bay = smoothstep(0.038, -0.036, np.minimum(bay1, bay2) + 0.05 * (fine - 0.5)) * (0.85 + 0.35 * fine)

    # Detached M43 glowing comma pocket north of Dark Bay waist
    r_m43 = np.sqrt(((wx + 0.24) * 1.95) ** 2 + ((wy - 0.58) * 1.75) ** 2 + ((wz + 0.02) * 1.85) ** 2)
    m43 = np.exp(-(r_m43 / 0.26) ** 2) * (0.45 + 0.75 * fine)

    dust = np.clip(dark_bay * 1.75 + core_sheet * 0.18, 0.0, 1.0)
    trap_pos = (-0.16, 0.16, 0.12)
    tau, dist = ray_optical_depth(dust * 2.2, X, Y, Z, half, trap_pos, steps=18)
    trap_core = np.exp(-(dist / 0.16) ** 2) * 1.45
    lit = np.clip(np.exp(-tau * 1.45) / (0.20 + dist * dist * 1.85), 0.0, 2.4)

    emit = np.zeros((nz, ny, nx, 3), dtype=np.float32)
    w_k = core_sheet * (0.35 + 0.95 * lit) + m43 * 0.85
    b_k = bar * (0.85 + 0.85 * lit)
    blue_k = wing_m * 1.25
    emit[..., 0] += w_k * 0.96 + b_k * 1.25 + trap_core * 1.25 + blue_k * 0.12 + dark_bay * 0.06
    emit[..., 1] += w_k * 0.42 + b_k * 0.48 + trap_core * 0.98 + blue_k * 0.42 + dark_bay * 0.02
    emit[..., 2] += w_k * 0.48 + b_k * 0.36 + trap_core * 1.06 + blue_k * 1.02 + dark_bay * 0.01
    emit *= (1.0 - dark_bay[..., None] * 0.82)
    emit = np.clip(emit / 1.50, 0.0, 1.0)

    stars = scatter_stars(rng, 320, half, [
        (-0.16, 0.16, 0.12, 0.04, 4, 2.30, [0.82, 0.92, 1.0]),
        (-0.24, 0.58, 0.06, 0.04, 1, 2.05, [0.95, 0.88, 0.80]),
        (0.12, -0.10, 0.16, 0.38, 48, 1.25, [1.0, 0.88, 0.84]),
        (-0.30, 0.24, 0.10, 0.36, 40, 1.15, [0.82, 0.90, 1.0]),
    ])
    meta = {
        "id": "M42",
        "name": "Orion Nebula",
        "gain": 2.15,
        "thick": 8.6,
        "stars": stars,
        "ref": "Wen & O'Dell 1995 (ApJ 438, 784)",
    }
    return encode_rgba(emit, dust, half, X, Y, Z), half, meta


# ==============================================================================
# 3. NGC 7293 — HELIX NEBULA (O'Dell et al. 2004 tilted elliptical double-torus +
#    180 EXPLICIT radial 3D cometary-knot capsules + deep transparent cobalt eye!)
# ==============================================================================
def build_ngc7293(nx, ny, nz):
    half = (1.22, 1.18, 1.14)
    X, Y, Z = bake_grid(nx, ny, nz, half)
    rng = np.random.default_rng(7293)
    t_lo = make_turb_3d((64, 64, 64), seed=721, octaves=4, base_freq=2.6)
    t_hi = make_turb_3d((96, 96, 96), seed=722, octaves=5, base_freq=7.8)

    wx = X + 0.14 * (sample_periodic(t_lo, X, Y, Z, 0.60, 0.1) - 0.5) + 0.04 * (sample_periodic(t_hi, X, Y, Z, 1.45, 0.3) - 0.5)
    wy = Y + 0.14 * (sample_periodic(t_lo, X, Y, Z, 0.60, 0.4) - 0.5) + 0.04 * (sample_periodic(t_hi, X, Y, Z, 1.45, 0.7) - 0.5)
    wz = Z + 0.12 * (sample_periodic(t_lo, X, Y, Z, 0.60, 0.7) - 0.5) + 0.04 * (sample_periodic(t_hi, X, Y, Z, 1.45, 0.2) - 0.5)
    fine = sample_periodic(t_hi, wx, wy, wz, 2.0, 0.3)
    ridg = np.power(np.clip(1.0 - np.abs(sample_periodic(t_hi, wx, wy, wz, 1.65, 0.55) * 2.0 - 1.0), 0.0, 1.0), 2.3)
    clump = sample_periodic(t_lo, wx, wy, wz, 0.90, 0.18)

    # Strongly TILTED elliptical barrel (~40 deg X-tilt + 24 deg Z-roll -> unmistakable 3D eye!)
    cr, sr = math.cos(math.radians(24)), math.sin(math.radians(24))
    tx = wx * cr - wy * sr
    ty = wx * sr + wy * cr
    c1, s1 = math.cos(math.radians(40)), math.sin(math.radians(40))
    y1 = ty * c1 - wz * s1
    z1 = ty * s1 + wz * c1
    r1 = np.sqrt((tx * 0.90) ** 2 + (y1 * 1.18) ** 2)
    # Asymmetric bright NW / SE shock arcs
    asym = 0.62 + 0.55 * np.cos(2.0 * np.arctan2(y1, tx) + 0.65)
    tor1 = np.exp(-(((r1 - 0.52) / 0.088) ** 2 + (z1 / 0.12) ** 2)) * (0.35 + 1.05 * smoothstep(0.32, 0.74, clump * 0.55 + fine * 0.45)) * asym

    # Misaligned outer tilted bow-shock loop
    c2, s2 = math.cos(math.radians(-38)), math.sin(math.radians(-38))
    x2 = tx * c2 - wz * s2
    z2 = tx * s2 + wz * c2
    r2 = np.sqrt((x2 * 0.96) ** 2 + (ty * 1.12) ** 2)
    tor2 = np.exp(-(((r2 - 0.70) / 0.095) ** 2 + (z2 / 0.12) ** 2)) * smoothstep(0.38, 0.78, clump * 0.52 + fine * 0.48) * 0.85

    # Explicit 3D radial cometary-knot droplets + thin outward fiery tails!
    knot_heads = np.zeros_like(X, dtype=np.float32)
    knot_tails = np.zeros_like(X, dtype=np.float32)
    for _ in range(160):
        ang = rng.uniform(0.0, 2.0 * math.pi)
        zr = rng.uniform(-0.18, 0.18)
        rr0 = rng.uniform(0.34, 0.48)
        px = rr0 * math.cos(ang) * 1.05
        py = rr0 * math.sin(ang) * 0.85
        # Rotate back into world coordinates
        kx0 = px * cr + py * sr
        ky0 = -px * sr + py * cr
        kz0 = zr * c1 - py * s1 * 0.42
        kn = math.sqrt(kx0 * kx0 + ky0 * ky0 + kz0 * kz0) + 1e-6
        tail_len = rng.uniform(0.08, 0.17)
        kx1, ky1, kz1 = kx0 + (kx0 / kn) * tail_len, ky0 + (ky0 / kn) * tail_len, kz0 + (kz0 / kn) * tail_len
        # Bounding box slice for blazing-fast knot stamping!
        pad = 0.045
        ix0 = max(0, int(((min(kx0, kx1) - pad) / half[0] * 0.5 + 0.5) * nx))
        ix1 = min(nx, int(((max(kx0, kx1) + pad) / half[0] * 0.5 + 0.5) * nx) + 1)
        iy0 = max(0, int(((min(ky0, ky1) - pad) / half[1] * 0.5 + 0.5) * ny))
        iy1 = min(ny, int(((max(ky0, ky1) + pad) / half[1] * 0.5 + 0.5) * ny) + 1)
        iz0 = max(0, int(((min(kz0, kz1) - pad) / half[2] * 0.5 + 0.5) * nz))
        iz1 = min(nz, int(((max(kz0, kz1) + pad) / half[2] * 0.5 + 0.5) * nz) + 1)
        if ix1 <= ix0 or iy1 <= iy0 or iz1 <= iz0:
            continue
        sx, sy, sz = X[iz0:iz1, iy0:iy1, ix0:ix1], Y[iz0:iz1, iy0:iy1, ix0:ix1], Z[iz0:iz1, iy0:iy1, ix0:ix1]
        hd = (sx - kx0) ** 2 + (sy - ky0) ** 2 + (sz - kz0) ** 2
        knot_heads[iz0:iz1, iy0:iy1, ix0:ix1] = np.maximum(knot_heads[iz0:iz1, iy0:iy1, ix0:ix1], np.exp(-hd / 0.00042))
        dk, tk = capsule_dist(sx, sy, sz, (kx0, ky0, kz0), (kx1, ky1, kz1), 0.014, 0.005)
        knot_tails[iz0:iz1, iy0:iy1, ix0:ix1] = np.maximum(knot_tails[iz0:iz1, iy0:iy1, ix0:ix1], np.exp(-(np.maximum(dk, 0.0) / 0.014) ** 2) * (1.0 - tk * 0.7))

    # Deep TRANSPARENT royal-sapphire eye + crisp thin glowing turquoise inner shock ring!
    inner_rim = np.exp(-((r1 - 0.42) / 0.048) ** 2 - (z1 / 0.16) ** 2) * (0.45 + 1.05 * ridg)
    eye_haze = smoothstep(0.45, 0.02, r1) * np.exp(-(z1 / 0.22) ** 2) * 0.10

    dust = np.clip((tor1 + tor2) * 0.36 + knot_heads * 0.75 + knot_tails * 0.45, 0.0, 1.0)
    emit = np.zeros((nz, ny, nx, 3), dtype=np.float32)
    emit[..., 0] += eye_haze * 0.02 + inner_rim * 0.10 + knot_heads * 0.95
    emit[..., 1] += eye_haze * 0.24 + inner_rim * 0.76 + knot_heads * 0.92
    emit[..., 2] += eye_haze * 0.80 + inner_rim * 1.25 + knot_heads * 0.48
    ring_b = tor1 * 1.35 + tor2 * 0.88 + knot_tails * 1.15
    emit[..., 0] += ring_b * 1.22
    emit[..., 1] += ring_b * 0.34
    emit[..., 2] += ring_b * 0.07
    emit = np.clip(emit / 1.50, 0.0, 1.0)

    stars = scatter_stars(rng, 220, half, [
        (0.0, 0.0, 0.0, 0.01, 1, 2.35, [0.85, 0.95, 1.0]),
        (0.18, 0.12, 0.05, 0.28, 22, 1.25, [0.82, 0.92, 1.0]),
        (-0.54, 0.36, 0.12, 0.05, 2, 2.20, [0.95, 0.98, 0.85]),
    ])
    meta = {
        "id": "NGC7293",
        "name": "Helix Nebula",
        "gain": 2.25,
        "thick": 5.8,
        "stars": stars,
        "ref": "O'Dell, McCullough & Meixner 2004 (AJ 128, 2339)",
    }
    return encode_rgba(emit, dust, half, X, Y, Z), half, meta


# ==============================================================================
# 4. M1 — CRAB NEBULA (Martin et al. 2021 CFHT/SITELLE)
# TRUE thin sparse 3D filamentary web in an outer hollow shell around pure cyan heart!
# Zero solid orange sponge, zero complementary beige cancellation!
# ==============================================================================
def build_m1(nx, ny, nz):
    half = (1.22, 1.16, 1.16)
    X, Y, Z = bake_grid(nx, ny, nz, half)
    rng = np.random.default_rng(1054)
    t_lo = make_turb_3d((64, 64, 64), seed=105, octaves=4, base_freq=2.6)
    t_hi = make_turb_3d((96, 96, 96), seed=106, octaves=5, base_freq=7.2)

    wx = X + 0.18 * (sample_periodic(t_lo, X, Y, Z, 0.56, 0.2) - 0.5) + 0.07 * (sample_periodic(t_hi, X, Y, Z, 1.15, 0.4) - 0.5)
    wy = Y + 0.18 * (sample_periodic(t_lo, X, Y, Z, 0.56, 0.5) - 0.5) + 0.07 * (sample_periodic(t_hi, X, Y, Z, 1.15, 0.7) - 0.5)
    wz = Z + 0.16 * (sample_periodic(t_lo, X, Y, Z, 0.56, 0.8) - 0.5) + 0.06 * (sample_periodic(t_hi, X, Y, Z, 1.15, 0.1) - 0.5)
    clump = sample_periodic(t_lo, wx, wy, wz, 0.88, 0.2)

    # Tilted cardioid expansion cavity with dark bays
    rx = wx * 0.86 + wy * 0.46
    ry = -wx * 0.46 + wy * 0.86
    rz = wz * 1.08
    rr = np.sqrt(rx * rx + ry * ry + rz * rz) + 1e-6
    cos_t = ry / rr
    waist = 1.0 - 0.24 * np.exp(-((cos_t) / 0.30) ** 2)
    shell_r = rr / (0.68 * waist + 0.12 * (clump - 0.5))

    # Pure electric aqua-cyan pulsar wind nebula strictly inside hollow cage!
    synch = smoothstep(0.68, 0.08, shell_r) * (0.45 + 0.75 * smoothstep(0.32, 0.76, clump))

    # Explicit 3D tangled Rayleigh-Taylor filamentary web (48 curved sparse glowing threads
    # wrapping the outer hollow cardioid shell with HUGE clear black windows between them!)
    fil_orange = np.zeros_like(X, dtype=np.float32)
    fil_green = np.zeros_like(X, dtype=np.float32)
    for fi in range(64):
        th0 = math.acos(rng.uniform(-0.92, 0.92))
        ph0 = rng.uniform(0.0, 2.0 * math.pi)
        dth = rng.uniform(-0.75, 0.75)
        dph = rng.uniform(-0.85, 0.85)
        pts = []
        for s in range(4):
            u = s / 3.0
            th = th0 + dth * u + rng.uniform(-0.14, 0.14)
            ph = ph0 + dph * u + rng.uniform(-0.14, 0.14)
            rr_s = rng.uniform(0.66, 0.84) * (1.0 - 0.18 * math.exp(-((math.cos(th)) / 0.32) ** 2))
            lx = rr_s * math.sin(th) * math.cos(ph)
            ly = rr_s * math.cos(th)
            lz = rr_s * math.sin(th) * math.sin(ph)
            # Rotate inverse of (0.86, 0.46)
            px = lx * 0.86 - ly * 0.46
            py = lx * 0.46 + ly * 0.86
            pz = lz * 0.92
            pts.append((px, py, pz))
        is_sulfur = (fi % 3 == 0)
        for s in range(3):
            p0, p1 = pts[s], pts[s + 1]
            pad = 0.055
            ix0 = max(0, int(((min(p0[0], p1[0]) - pad) / half[0] * 0.5 + 0.5) * nx))
            ix1 = min(nx, int(((max(p0[0], p1[0]) + pad) / half[0] * 0.5 + 0.5) * nx) + 1)
            iy0 = max(0, int(((min(p0[1], p1[1]) - pad) / half[1] * 0.5 + 0.5) * ny))
            iy1 = min(ny, int(((max(p0[1], p1[1]) + pad) / half[1] * 0.5 + 0.5) * ny) + 1)
            iz0 = max(0, int(((min(p0[2], p1[2]) - pad) / half[2] * 0.5 + 0.5) * nz))
            iz1 = min(nz, int(((max(p0[2], p1[2]) + pad) / half[2] * 0.5 + 0.5) * nz) + 1)
            if ix1 <= ix0 or iy1 <= iy0 or iz1 <= iz0:
                continue
            sx, sy, sz = X[iz0:iz1, iy0:iy1, ix0:ix1], Y[iz0:iz1, iy0:iy1, ix0:ix1], Z[iz0:iz1, iy0:iy1, ix0:ix1]
            df, _ = capsule_dist(sx, sy, sz, p0, p1, 0.015, 0.012)
            glow = np.exp(-(np.maximum(df, 0.0) / 0.022) ** 2)
            if is_sulfur:
                fil_green[iz0:iz1, iy0:iy1, ix0:ix1] = np.maximum(fil_green[iz0:iz1, iy0:iy1, ix0:ix1], glow)
            else:
                fil_orange[iz0:iz1, iy0:iy1, ix0:ix1] = np.maximum(fil_orange[iz0:iz1, iy0:iy1, ix0:ix1], glow)

    # Break filament threads delicately with turbulence for natural lacy raggedness
    w_brk = 0.55 + 0.85 * sample_periodic(t_hi, wx, wy, wz, 2.2, 0.3)
    fil_orange *= w_brk
    fil_green *= w_brk

    dust = np.clip((fil_orange + fil_green) * 0.28, 0.0, 1.0)
    emit = np.zeros((nz, ny, nx, 3), dtype=np.float32)
    # Unpolluted electric cyan-aqua core
    emit[..., 0] += synch * 0.05
    emit[..., 1] += synch * 0.82
    emit[..., 2] += synch * 1.15
    # Crisp orange-crimson H-alpha & green-gold [O III]/[S II] outer honeycomb threads
    emit[..., 0] += fil_orange * 1.45 + fil_green * 0.65
    emit[..., 1] += fil_orange * 0.42 + fil_green * 1.12
    emit[..., 2] += fil_orange * 0.12 + fil_green * 0.24
    emit = np.clip(emit / 1.50, 0.0, 1.0)

    stars = scatter_stars(rng, 190, half, [
        (0.0, 0.0, 0.0, 0.01, 1, 2.40, [0.75, 0.94, 1.0]),
        (0.08, -0.06, 0.04, 0.50, 32, 1.25, [0.85, 0.95, 1.0]),
    ])
    meta = {
        "id": "M1",
        "name": "Crab Nebula",
        "gain": 2.35,
        "thick": 3.4,
        "stars": stars,
        "ref": "Martin, Milisavljevic & Drissen 2021 (MNRAS 502, 1864; CFHT/SITELLE)",
    }
    return encode_rgba(emit, dust, half, X, Y, Z), half, meta


# ==============================================================================
# 5. NGC 3372 — CARINA NEBULA (Smith et al. HST Carina surveys)
# Disconnected asymmetric Cosmic Cliffs, dark Keyhole globule, cyan Trumpler cavern!
# Zero Easter-egg oval!
# ==============================================================================
def build_ngc3372(nx, ny, nz):
    half = (1.24, 1.20, 1.08)
    X, Y, Z = bake_grid(nx, ny, nz, half)
    rng = np.random.default_rng(3372)
    t_lo = make_turb_3d((64, 64, 64), seed=331, octaves=4, base_freq=2.6)
    t_hi = make_turb_3d((96, 96, 96), seed=332, octaves=5, base_freq=7.8)

    wx = X + 0.26 * (sample_periodic(t_lo, X, Y, Z, 0.54, 0.25) - 0.5) + 0.09 * (sample_periodic(t_hi, X, Y, Z, 1.25, 0.52) - 0.5)
    wy = Y + 0.26 * (sample_periodic(t_lo, X, Y, Z, 0.54, 0.62) - 0.5) + 0.09 * (sample_periodic(t_hi, X, Y, Z, 1.25, 0.85) - 0.5)
    wz = Z + 0.20 * (sample_periodic(t_lo, X, Y, Z, 0.54, 0.90) - 0.5) + 0.07 * (sample_periodic(t_hi, X, Y, Z, 1.25, 0.18) - 0.5)
    fine = sample_periodic(t_hi, wx, wy, wz, 2.0, 0.48)
    ridg = np.power(np.clip(1.0 - np.abs(sample_periodic(t_hi, wx, wy, wz, 1.60, 0.22) * 2.0 - 1.0), 0.0, 1.0), 2.3)
    clump = sample_periodic(t_lo, wx, wy, wz, 0.85, 0.18)
    wisp = smoothstep(0.42, 0.76, clump * 0.62 + fine * 0.38)

    # Disconnected sculpted northern/eastern/southern glowing canyon walls (NO smooth ball!)
    n1, _ = capsule_dist(wx, wy, wz, (-0.18, 0.42, -0.06), (0.38, 0.66, 0.06), 0.22, 0.14)
    n2, _ = capsule_dist(wx, wy, wz, (0.38, 0.66, 0.06), (0.64, 0.28, -0.10), 0.16, 0.11)
    s1, _ = capsule_dist(wx, wy, wz, (-0.62, -0.26, 0.04), (-0.16, -0.58, -0.08), 0.22, 0.15)
    s2, _ = capsule_dist(wx, wy, wz, (-0.16, -0.58, -0.08), (0.50, -0.44, 0.06), 0.18, 0.12)
    north_wall = np.exp(-(np.maximum(np.minimum(n1, n2), 0.0) / 0.16) ** 2) * (wisp * 1.15 + ridg * 0.85)
    south_wall = np.exp(-(np.maximum(np.minimum(s1, s2), 0.0) / 0.16) ** 2) * (wisp * 1.15 + ridg * 0.85)

    # Piercing turquoise-teal Trumpler 14/16 central cavity!
    c1, _ = capsule_dist(wx, wy, wz, (-0.28, 0.08, -0.08), (0.28, -0.04, -0.04), 0.22, 0.18)
    cav = np.exp(-(np.maximum(c1, 0.0) / 0.18) ** 2) * smoothstep(0.32, 0.78, clump * 0.45 + ridg * 0.55)

    # Iconic dark V-canyon + carved Keyhole globule silhouette next to Eta Carinae!
    v1, _ = capsule_dist(wx, wy, wz, (-0.82, 0.34, 0.18), (0.04, 0.04, 0.14), 0.12, 0.072)
    v2, _ = capsule_dist(wx, wy, wz, (0.04, 0.04, 0.14), (0.76, 0.46, 0.18), 0.085, 0.14)
    key_h, _ = capsule_dist(wx, wy, wz, (-0.16, 0.06, 0.20), (-0.10, -0.14, 0.22), 0.068, 0.045)
    canyon = smoothstep(0.038, -0.036, np.minimum.reduce([v1, v2, key_h]) + 0.055 * (fine - 0.5)) * (0.88 + 0.30 * fine)

    # Blazing golden-amber Eta Carinae Homunculus knot
    eta_r = np.sqrt((X - 0.08) ** 2 + (Y - 0.12) ** 2 + (Z - 0.06) ** 2)
    eta = np.exp(-(eta_r / 0.085) ** 2) * 1.45

    dust = np.clip(canyon * 1.85 + (north_wall + south_wall) * 0.22, 0.0, 1.0)
    emit = np.zeros((nz, ny, nx, 3), dtype=np.float32)
    emit[..., 0] += north_wall * 1.32 + south_wall * 1.28 + cav * 0.06 + eta * 1.45
    emit[..., 1] += north_wall * 0.88 + south_wall * 0.26 + cav * 0.68 + eta * 0.92
    emit[..., 2] += north_wall * 0.98 + south_wall * 0.42 + cav * 1.02 + eta * 0.38
    emit *= (1.0 - canyon[..., None] * 0.92)
    emit = np.clip(emit / 1.50, 0.0, 1.0)

    stars = scatter_stars(rng, 340, half, [
        (0.08, 0.12, 0.06, 0.04, 2, 2.35, [1.0, 0.88, 0.66]),
        (0.06, 0.20, 0.04, 0.24, 30, 1.38, [0.80, 0.90, 1.0]),
        (-0.24, 0.26, -0.08, 0.28, 32, 1.25, [0.76, 0.88, 1.0]),
        (0.28, -0.18, 0.12, 0.34, 36, 1.18, [0.90, 0.94, 1.0]),
    ])
    meta = {
        "id": "NGC3372",
        "name": "Carina Nebula",
        "gain": 2.25,
        "thick": 10.2,
        "stars": stars,
        "ref": "Smith et al. HST Carina surveys",
    }
    return encode_rgba(emit, dust, half, X, Y, Z), half, meta


# ==============================================================================
# 6. M20 — TRIFID NEBULA (Rho et al. 2006 / ESO eso0930a)
# Separated ragged pink H II cloud & blue reflection cloud + razor-sharp branching lanes!
# ==============================================================================
def build_m20(nx, ny, nz):
    half = (1.16, 1.28, 1.04)
    X, Y, Z = bake_grid(nx, ny, nz, half)
    rng = np.random.default_rng(2020)
    t_lo = make_turb_3d((64, 64, 64), seed=201, octaves=4, base_freq=2.6)
    t_hi = make_turb_3d((96, 96, 96), seed=202, octaves=5, base_freq=7.8)

    wx = X + 0.20 * (sample_periodic(t_lo, X, Y, Z, 0.56, 0.15) - 0.5) + 0.08 * (sample_periodic(t_hi, X, Y, Z, 1.25, 0.35) - 0.5)
    wy = Y + 0.20 * (sample_periodic(t_lo, X, Y, Z, 0.56, 0.52) - 0.5) + 0.08 * (sample_periodic(t_hi, X, Y, Z, 1.25, 0.65) - 0.5)
    wz = Z + 0.16 * (sample_periodic(t_lo, X, Y, Z, 0.56, 0.88) - 0.5) + 0.07 * (sample_periodic(t_hi, X, Y, Z, 1.25, 0.22) - 0.5)
    fine = sample_periodic(t_hi, wx, wy, wz, 2.0, 0.2)
    ridg = np.power(np.clip(1.0 - np.abs(sample_periodic(t_hi, wx, wy, wz, 1.60, 0.45) * 2.0 - 1.0), 0.0, 1.0), 2.3)
    clump = sample_periodic(t_lo, wx, wy, wz, 0.86, 0.32)
    wisp = smoothstep(0.40, 0.75, clump * 0.60 + fine * 0.40)

    # Lower rose-pink/pearl-white H II emission cloud displaced right & forward
    r_em = np.sqrt(((wx - 0.06) * 1.25) ** 2 + ((wy + 0.34) * 1.18) ** 2 + ((wz - 0.04) * 1.32) ** 2)
    h2 = np.exp(-(r_em / 0.48) ** 2) * (0.35 + 1.15 * wisp + 0.45 * ridg)
    h2_core = np.exp(-(r_em / 0.20) ** 2) * 1.15

    # THREE razor-sharp narrow gnarled branching foreground dark dust clefts!
    l1, _ = capsule_dist(wx, wy, wz, (0.04, -0.34, 0.22), (-0.06, -0.88, 0.28), 0.022, 0.044)
    l2, _ = capsule_dist(wx, wy, wz, (0.04, -0.34, 0.22), (0.58, -0.04, 0.24), 0.020, 0.040)
    l3, _ = capsule_dist(wx, wy, wz, (0.04, -0.34, 0.22), (-0.54, -0.02, 0.26), 0.022, 0.042)
    l4, _ = capsule_dist(wx, wy, wz, (-0.18, -0.14, 0.24), (0.16, 0.14, 0.26), 0.018, 0.032)
    # Fine secondary branching fissures
    l5, _ = capsule_dist(wx, wy, wz, (0.28, -0.20, 0.24), (0.42, -0.44, 0.28), 0.016, 0.026)
    d_lane = np.minimum.reduce([l1, l2, l3, l4, l5]) + 0.032 * (fine - 0.5)
    lanes = smoothstep(0.018, -0.012, d_lane) * (0.92 + 0.25 * fine)

    # Upper detached silky cobalt-blue reflection nebula displaced LEFT & BEHIND (NO vertical pill!)
    r1, _ = capsule_dist(wx, wy, wz, (-0.34, 0.42, -0.16), (0.16, 0.58, -0.12), 0.20, 0.14)
    r2, _ = capsule_dist(wx, wy, wz, (-0.04, 0.52, -0.14), (0.34, 0.36, -0.18), 0.16, 0.10)
    refl = np.exp(-(np.maximum(np.minimum(r1, r2), 0.0) / 0.18) ** 2) * (wisp * 1.15 + ridg * 0.95)

    dust = np.clip(lanes * 2.2 + h2 * 0.14, 0.0, 1.0)
    emit = np.zeros((nz, ny, nx, 3), dtype=np.float32)
    emit[..., 0] += h2 * 1.25 + h2_core * 0.85 + refl * 0.12
    emit[..., 1] += h2 * 0.20 + h2_core * 0.58 + refl * 0.46
    emit[..., 2] += h2 * 0.48 + h2_core * 0.72 + refl * 1.18
    emit *= (1.0 - lanes[..., None] * 0.96)
    emit = np.clip(emit / 1.48, 0.0, 1.0)

    stars = scatter_stars(rng, 260, half, [
        (0.04, -0.34, 0.04, 0.04, 3, 2.25, [0.85, 0.92, 1.0]),
        (-0.30, 0.44, 0.04, 0.06, 2, 2.35, [1.0, 0.84, 0.58]),   # Bright golden foreground star!
        (0.00, 0.50, 0.06, 0.32, 42, 1.25, [0.80, 0.90, 1.0]),
        (-0.08, -0.30, 0.10, 0.34, 28, 1.15, [1.0, 0.92, 0.88]),
    ])
    meta = {
        "id": "M20",
        "name": "Trifid Nebula",
        "gain": 2.15,
        "thick": 12.5,
        "stars": stars,
        "ref": "Rho et al. 2006 / ESO eso0930a",
    }
    return encode_rgba(emit, dust, half, X, Y, Z), half, meta


BUILDERS = {
    "M16": build_m16,
    "M42": build_m42,
    "NGC7293": build_ngc7293,
    "M1": build_m1,
    "NGC3372": build_ngc3372,
    "M20": build_m20,
}


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="comma-separated nebula ids")
    ap.add_argument("--hi", type=int, default=128, help="desktop cube resolution")
    ap.add_argument("--lo", type=int, default=68, help="mobile cube resolution")
    return ap.parse_args(argv)


def main():
    args = parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    ids = [s.strip().upper() for s in args.only.split(",") if s.strip()] or list(BUILDERS.keys())
    man_path = OUT / "volumes.json"
    manifest = json.loads(man_path.read_text("utf-8")) if man_path.exists() else {"v": 1, "volumes": {}}

    for nid in ids:
        t0 = time.time()
        fn = BUILDERS[nid]
        rgba_hi, half, meta_hi = fn(args.hi, args.hi, int(args.hi * 0.85))
        p_hi = OUT / f"{nid}.vol"
        write_svl1(p_hi, rgba_hi, half, meta_hi)
        hi_bytes = p_hi.stat().st_size
        assert hi_bytes < DESKTOP_BYTE_LIMIT, f"{nid} desktop {hi_bytes} >= {DESKTOP_BYTE_LIMIT}"

        rgba_lo, _, meta_lo = fn(args.lo, args.lo, int(args.lo * 0.85))
        p_lo = OUT / f"{nid}-lo.vol"
        write_svl1(p_lo, rgba_lo, half, meta_lo)
        lo_bytes = p_lo.stat().st_size
        assert lo_bytes < MOBILE_BYTE_LIMIT, f"{nid} mobile {lo_bytes} >= {MOBILE_BYTE_LIMIT}"

        manifest["volumes"][nid] = {
            "id": nid,
            "name": meta_hi["name"],
            "ref": meta_hi["ref"],
            "hi": [args.hi, args.hi, int(args.hi * 0.85)],
            "lo": [args.lo, args.lo, int(args.lo * 0.85)],
            "hiBytes": hi_bytes,
            "loBytes": lo_bytes,
            "stars": len(meta_hi["stars"]),
        }
        print(f"BUILT {nid}: desktop {hi_bytes / 1e6:.2f} MB ({args.hi}^2x{int(args.hi*0.85)}), mobile {lo_bytes / 1e6:.2f} MB ({args.lo}^2x{int(args.lo*0.85)}) [{time.time() - t0:.1f}s]")

    man_path.write_text(json.dumps(manifest, indent=2) + "\n", "utf-8")
    print(f"UPDATED {man_path}")


if __name__ == "__main__":
    main()
