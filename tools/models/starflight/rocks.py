"""SKY-254: Build 6 asteroid and 2 comet nucleus 3D models with 3 LODs + baked normal/AO maps.
Run from repo root:
  blender -b -P tools/models/starflight/rocks.py

References (visual inspiration only; original procedural geometry, no imported meshes):
  - Bennu: NASA OSIRIS-REx (diamond/spinning-top rubble pile, equatorial ridge, dark boulders)
  - Ryugu: JAXA Hayabusa2 (sharper bicone spinning-top, equatorial ridge, Urashima crater)
  - Itokawa: JAXA Hayabusa (bilobate sea-otter rubble pile, smooth Muses Sea neck)
  - Eros: NASA NEAR Shoemaker (elongated 2.4:1 curved stony monolith, deep Himeros saddle)
  - Ida: NASA Galileo (irregular angular slab, waist, chains of craters)
  - Mathilde: NASA NEAR Shoemaker (ultra-dark heavily battered C-type with giant scalloped cavities)
  - 67P/Churyumov-Gerasimenko: ESA Rosetta (contact-binary duck, stratified cliffs, circular pits)
  - 103P/Hartley 2: NASA EPOXI (peanut bilobate icy nucleus, smooth waist, frost crevices)

Outputs under assets/starflight/rocks/:
  <id>-lod0.skm (~20k tris), <id>-lod1.skm (~5k tris), <id>-lod2.skm (~1.2k tris)
  <id>-nm.webp (512x512 obj-space normal), <id>-ao.webp (512x512 AO + dust/frost mask)
  <id>-nm-lo.webp (256x256), <id>-ao-lo.webp (256x256)
  manifest.json (with byte budgets asserted: desktop <= 6 MB, mobile <= 1.5 MB)
"""
import bpy
import gzip
import json
import math
import struct
import sys
from pathlib import Path
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / "tools/models/journey"))
from lib import ellipsoid, join, fix_winding, vertex_normals, volume, remesh, decimate

OUT = ROOT / "assets/starflight/rocks"
DESKTOP_BUDGET = 6_000_000
MOBILE_BUDGET = 1_500_000


def rot_matrix(rx=0.0, ry=0.0, rz=0.0):
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def make_block(center, radii, rot=(0, 0, 0), rng=None, bevel_pow=0.58):
    """Angular faceted boulder block (superellipsoid, never a smooth sphere)."""
    nu, nv = 10, 7
    verts = []
    def sp(x, p): return np.sign(x) * (np.abs(x) ** p)
    R = rot_matrix(*rot)
    c = np.asarray(center, float)
    rx, ry, rz = radii
    # Top and bottom poles
    verts.append(np.array([0.0, -ry, 0.0]))
    for i in range(1, nv):
        th = -math.pi / 2 + math.pi * i / nv
        ct, st = math.cos(th), math.sin(th)
        for j in range(nu):
            ph = 2 * math.pi * j / nu
            jitter = 1.0 if rng is None else (0.86 + 0.28 * rng.random())
            x = rx * sp(ct, bevel_pow) * sp(math.cos(ph), bevel_pow) * jitter
            y = ry * sp(st, bevel_pow) * jitter
            z = rz * sp(ct, bevel_pow) * sp(math.sin(ph), bevel_pow) * jitter
            verts.append(np.array([x, y, z]))
    verts.append(np.array([0.0, ry, 0.0]))
    v = np.array(verts) @ R.T + c
    tris = []
    top = len(v) - 1
    for j in range(nu):
        tris.append((0, 1 + j, 1 + (j + 1) % nu))
        tris.append((top, 1 + (nv - 2) * nu + (j + 1) % nu, 1 + (nv - 2) * nu + j))
    for i in range(nv - 2):
        for j in range(nu):
            a = 1 + i * nu + j
            b = 1 + i * nu + (j + 1) % nu
            tris.append((a, a + nu, b + nu))
            tris.append((a, b + nu, b))
    return fix_winding(v, np.array(tris, dtype=np.int64))


def make_boulder_field(v_base, t_base, count, rng, size_range=(0.06, 0.16), mask_fn=None):
    """Scatter embedded angular boulders snapped onto an existing base surface."""
    bvh = BVHTree.FromPolygons(v_base.tolist(), t_base.tolist())
    parts = []
    attempts = 0
    while len(parts) < count and attempts < count * 8:
        attempts += 1
        d = rng.normal(size=3)
        d /= np.linalg.norm(d) + 1e-12
        # Cast ray inward from outside toward center
        hit = bvh.ray_cast(Vector(d * 3.5), Vector(-d), 5.0)
        if hit[0] is None:
            continue
        pos = np.array(hit[0], float)
        nrm = np.array(hit[1], float)
        if mask_fn is not None and not mask_fn(pos, nrm):
            continue
        s = rng.uniform(*size_range)
        radii = (s * rng.uniform(0.75, 1.55), s * rng.uniform(0.55, 1.1), s * rng.uniform(0.7, 1.45))
        # Embed slightly into regolith so voxel remesh merges it seamlessly
        center = pos - nrm * (min(radii) * 0.25)
        rot = rng.uniform(0, 2 * math.pi, 3)
        parts.append(make_block(center, radii, rot, rng=rng, bevel_pow=rng.uniform(0.45, 0.72)))
    return parts


def fbm_vec(P, freq, seed=0.0, octaves=4):
    off = Vector((seed * 19.3, seed * 11.7, seed * 5.9))
    out = np.empty(len(P), dtype=np.float64)
    for i, p in enumerate(P):
        out[i] = noise.fractal(Vector(p) * freq + off, 1.0, 2.1, octaves)
    return out


def voronoi_edges(P, freq, seed=0.0):
    off = Vector((seed * 7.3, seed * 13.9, seed * 3.1))
    out = np.empty(len(P), dtype=np.float64)
    for i, p in enumerate(P):
        d = noise.voronoi(Vector(p) * freq + off)[0]
        out[i] = d[1] - d[0]
    return out


def apply_craters(v, n, craters):
    """Apply bowl impact craters with raised ejecta rims and subtle terraces.
    Each crater: (dir_xyz, angular_radius_rad, depth, rim_height, terrace)."""
    disp = np.zeros(len(v), dtype=np.float64)
    # Approximate radial direction from local origin for angular distance
    lens = np.linalg.norm(v, axis=1, keepdims=True) + 1e-12
    dirs = v / lens
    for cpos, rad, depth, rim, terrace in craters:
        c = np.asarray(cpos, float)
        c /= np.linalg.norm(c) + 1e-12
        # Surface Euclidean distance works better than pure angle on elongated/bilobate bodies
        dist = np.linalg.norm(v - c * float(np.median(lens)), axis=1)
        # Better: distance to nearest point along ray c from origin
        proj = v @ c
        perp = np.linalg.norm(v - np.outer(proj, c), axis=1)
        mask_side = proj > 0.0
        q = perp / max(rad, 1e-4)
        inside = mask_side & (q < 1.55)
        if not np.any(inside):
            continue
        qi = q[inside]
        # Smooth bowl inside q < 1, raised sharp rim around q = 1, ejecta apron to 1.55
        bowl = -depth * np.maximum(0.0, 1.0 - qi * qi) ** 1.35
        if terrace > 0.0:
            # Subtle inner bench typical of large asteroid craters (Eros/Psyche/Mathilde)
            bowl += terrace * depth * np.exp(-((qi - 0.58) / 0.10) ** 2)
        rim_term = rim * np.exp(-((qi - 1.04) / 0.21) ** 2)
        # Flat floor hint for larger craters
        flat_floor = depth * 0.14 * np.exp(-(qi / 0.32) ** 2)
        disp[inside] += bowl + rim_term + flat_floor
    return v + n * disp[:, None]


def apply_strata(v, n, axis, freq=7.5, amp=0.025, seed=0.0):
    """Layered geological cliff terraces (signature of 67P and blocky asteroids)."""
    ax = np.asarray(axis, float)
    ax /= np.linalg.norm(ax) + 1e-12
    warped = v @ ax + fbm_vec(v, 1.6, seed=seed, octaves=2) * 0.12
    s = np.sin(warped * freq * math.pi)
    # Asymmetric terrace steps
    step = (np.tanh(s * 2.6) * 0.6 + 0.4 * s) * amp
    return v + n * step[:, None]


def make_spinning_top(rng, sharp=1.0, aspect_y=0.88, eq_ridge=0.14):
    """Composite spinning-top rubble-pile base (Bennu / Ryugu)."""
    parts = []
    # Core bicone built from stacked bevelled polygons, not a sphere
    n_seg = 16
    rings_y = np.linspace(-aspect_y, aspect_y, 13)
    verts = []
    for iy, y in enumerate(rings_y):
        t = abs(y) / aspect_y  # 0 at equator, 1 at poles
        # Diamond profile with equatorial ridge
        base_r = max(0.06, (1.0 - t ** (1.28 * sharp)) ** 0.72)
        ridge = eq_ridge * math.exp(-((t) / 0.22) ** 2)
        r = base_r + ridge
        for j in range(n_seg):
            a = 2 * math.pi * j / n_seg + (0.04 if iy % 2 else 0.0)
            # Subtle polygonal faceting like Bennu's longitudinal ridges
            facet = 1.0 + 0.06 * math.cos(a * 3.0 + sharp) + 0.045 * math.sin(a * 5.0 - t * 2.0)
            jitter = rng.uniform(0.95, 1.05)
            verts.append([r * facet * jitter * math.cos(a), y, r * facet * jitter * math.sin(a)])
    verts = np.array(verts, float)
    tris = []
    for iy in range(len(rings_y) - 1):
        for j in range(n_seg):
            a = iy * n_seg + j
            b = iy * n_seg + (j + 1) % n_seg
            tris.append((a, b, b + n_seg))
            tris.append((a, b + n_seg, a + n_seg))
    # Cap poles
    bot_c = len(verts); top_c = bot_c + 1
    verts = np.vstack([verts, [0.0, -aspect_y * 1.04, 0.0], [0.0, aspect_y * 1.04, 0.0]])
    for j in range(n_seg):
        tris.append((bot_c, (j + 1) % n_seg, j))
        base = (len(rings_y) - 1) * n_seg
        tris.append((top_c, base + j, base + (j + 1) % n_seg))
    parts.append(fix_winding(verts, np.array(tris, dtype=np.int64)))
    return parts


def make_body_bennu(rng):
    base = make_spinning_top(rng, sharp=0.95, aspect_y=0.92, eq_ridge=0.11)
    # Large angular constituent chunks to break symmetry
    for _ in range(9):
        ang = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0.35, 0.72)
        y = rng.uniform(-0.55, 0.55)
        parts_s = rng.uniform(0.24, 0.42)
        base.append(make_block((r * math.cos(ang), y, r * math.sin(ang)),
                               (parts_s * 1.2, parts_s * 0.9, parts_s),
                               rng.uniform(0, 6.28, 3), rng=rng, bevel_pow=0.62))
    vb, tb = remesh(*join(base), voxel=0.055, smooth=4, factor=0.55)
    # Bennu Signature: dense rubble boulders, especially prominent equatorial & mid-lat blocks
    boulders = make_boulder_field(vb, tb, 48, rng, size_range=(0.065, 0.165))
    # Hero mega-boulder (Benben Saxum inspired) near south pole
    boulders.append(make_block((0.18, -0.78, 0.24), (0.23, 0.17, 0.19), (0.4, 1.1, 0.3), rng=rng, bevel_pow=0.50))
    v, t = remesh(*join([(vb, tb)] + boulders), voxel=0.028, smooth=2, factor=0.45)
    n = vertex_normals(v, t)
    # Fine angular noise + subtle cracks
    d = fbm_vec(v, 3.8, seed=1.1, octaves=4) * 0.032
    d += (np.clip(voronoi_edges(v, 5.5, seed=2.2), 0.0, 0.35) - 0.18) * 0.045
    v = v + n * d[:, None]
    n = vertex_normals(v, t)
    craters = [
        ((0.85, 0.15, 0.42), 0.26, 0.095, 0.04, 0.18),
        ((-0.6, 0.42, -0.68), 0.22, 0.075, 0.032, 0.10),
        ((0.2, -0.45, -0.86), 0.20, 0.065, 0.028, 0.0),
        ((-0.9, -0.18, 0.35), 0.18, 0.06, 0.025, 0.0),
        ((0.0, 0.92, 0.25), 0.16, 0.055, 0.024, 0.0),
        ((0.45, 0.65, -0.58), 0.14, 0.048, 0.022, 0.0),
    ]
    v = apply_craters(v, n, craters)
    return v, t, "asteroid", [0.16, 0.155, 0.15]


def make_body_ryugu(rng):
    # Sharper diamond bicone with crisp equatorial ridge
    base = make_spinning_top(rng, sharp=1.22, aspect_y=0.84, eq_ridge=0.18)
    for k in range(6):
        ang = k * math.pi / 3 + rng.uniform(-0.2, 0.2)
        base.append(make_block((0.68 * math.cos(ang), rng.uniform(-0.14, 0.14), 0.68 * math.sin(ang)),
                               (0.32, 0.22, 0.34), rng.uniform(0, 6.28, 3), rng=rng, bevel_pow=0.48))
    vb, tb = remesh(*join(base), voxel=0.055, smooth=3, factor=0.45)
    boulders = make_boulder_field(vb, tb, 52, rng, size_range=(0.06, 0.17))
    # Huge polar boulder (Otohime Saxum inspired)
    boulders.append(make_block((-0.14, -0.74, -0.22), (0.28, 0.19, 0.22), (0.2, 0.7, 0.9), rng=rng, bevel_pow=0.44))
    v, t = remesh(*join([(vb, tb)] + boulders), voxel=0.028, smooth=2, factor=0.40)
    n = vertex_normals(v, t)
    d = fbm_vec(v, 4.2, seed=4.3, octaves=4) * 0.036 + (np.clip(voronoi_edges(v, 6.2, seed=3.1), 0, 0.4) - 0.2) * 0.055
    v = v + n * d[:, None]
    n = vertex_normals(v, t)
    # Urashima-like huge equatorial crater + smaller pits
    craters = [
        ((0.92, -0.05, 0.35), 0.36, 0.14, 0.065, 0.22),
        ((-0.78, 0.32, -0.52), 0.25, 0.09, 0.038, 0.12),
        ((0.15, 0.85, -0.45), 0.21, 0.072, 0.03, 0.0),
        ((-0.3, -0.52, 0.78), 0.19, 0.068, 0.028, 0.0),
        ((0.45, -0.35, -0.8), 0.17, 0.058, 0.025, 0.0),
    ]
    v = apply_craters(v, n, craters)
    return v, t, "asteroid", [0.15, 0.145, 0.14]


def make_body_itokawa(rng):
    # Bilobate sea-otter rubble pile: big elongated body + smaller tilted head + pinched smooth neck
    body = make_block((-0.24, -0.04, 0.0), (0.84, 0.50, 0.58), (0.12, 0.18, -0.08), rng=rng, bevel_pow=0.72)
    head = make_block((0.76, 0.14, 0.12), (0.44, 0.36, 0.38), (0.35, -0.42, 0.28), rng=rng, bevel_pow=0.68)
    neck = make_block((0.36, 0.05, 0.06), (0.28, 0.24, 0.28), (0.0, 0.1, 0.15), rng=rng, bevel_pow=0.80)
    vb, tb = remesh(*join([body, head, neck]), voxel=0.048, smooth=5, factor=0.55)
    # Boulders concentrated on rough ends; neck (x in [0.18, 0.55]) stays smooth dusty Muses Sea!
    boulders = make_boulder_field(
        vb, tb, 42, rng, size_range=(0.048, 0.125),
        mask_fn=lambda p, _n: (p[0] < 0.15 or p[0] > 0.58),
    )
    boulders.append(make_block((-0.92, 0.22, 0.18), (0.17, 0.13, 0.15), (0.3, 0.5, 0.9), rng=rng, bevel_pow=0.48))
    v, t = remesh(*join([(vb, tb)] + boulders), voxel=0.025, smooth=2, factor=0.45)
    n = vertex_normals(v, t)
    # Smooth dust factor in the neck
    neck_mask = np.clip(np.abs(v[:, 0] - 0.36) / 0.28, 0.15, 1.0)
    d = (fbm_vec(v, 4.6, seed=7.7, octaves=4) * 0.026 + (np.clip(voronoi_edges(v, 6.8, seed=8.1), 0, 0.35) - 0.18) * 0.032) * neck_mask
    v = v + n * d[:, None]
    n = vertex_normals(v, t)
    craters = [
        ((-0.55, 0.42, 0.32), 0.18, 0.055, 0.024, 0.0),
        ((0.88, 0.25, -0.22), 0.15, 0.045, 0.02, 0.0),
        ((-0.85, -0.22, -0.28), 0.20, 0.06, 0.026, 0.0),
    ]
    v = apply_craters(v, n, craters)
    return v, t, "asteroid", [0.46, 0.42, 0.36]


def make_body_eros(rng):
    # Elongated ~2.4:1 curved peanut/banana stony monolith with deep central saddle
    parts = [
        make_block((-0.92, 0.12, 0.20), (0.58, 0.42, 0.44), (0.15, -0.28, 0.22), rng=rng, bevel_pow=0.66),
        make_block((-0.26, -0.05, 0.05), (0.54, 0.38, 0.40), (-0.1, 0.08, -0.14), rng=rng, bevel_pow=0.70),
        make_block((0.36, -0.02, -0.08), (0.52, 0.40, 0.42), (0.12, 0.22, 0.1), rng=rng, bevel_pow=0.68),
        make_block((0.96, 0.18, -0.22), (0.48, 0.36, 0.38), (-0.18, 0.35, -0.25), rng=rng, bevel_pow=0.62),
    ]
    vb, tb = remesh(*join(parts), voxel=0.045, smooth=6, factor=0.58)
    # Fewer boulders (monolith regolith), several sharp angular blocks
    boulders = make_boulder_field(vb, tb, 16, rng, size_range=(0.04, 0.09))
    v, t = remesh(*join([(vb, tb)] + boulders), voxel=0.027, smooth=3, factor=0.5)
    n = vertex_normals(v, t)
    d = fbm_vec(v, 3.0, seed=12.4, octaves=4) * 0.032
    v = v + n * d[:, None]
    # Carve Himeros-like saddle concavity on +Z flank
    saddle = np.exp(-((v[:, 0] - 0.05) / 0.48) ** 2 - ((v[:, 1] - 0.08) / 0.42) ** 2) * np.clip(v[:, 2], 0, 1)
    v[:, 2] -= saddle * 0.36
    v = apply_strata(v, n, (0.2, 0.9, 0.35), freq=5.5, amp=0.015, seed=13.0)
    n = vertex_normals(v, t)
    craters = [
        ((-0.75, 0.28, 0.35), 0.28, 0.10, 0.045, 0.25),  # Psyche-inspired terraced bowl
        ((0.62, -0.34, 0.28), 0.22, 0.082, 0.036, 0.18),  # Shoemaker-inspired
        ((0.15, 0.42, -0.32), 0.18, 0.068, 0.03, 0.10),
        ((-0.35, -0.38, -0.25), 0.15, 0.055, 0.022, 0.0),
        ((0.98, 0.05, 0.18), 0.14, 0.05, 0.02, 0.0),
    ]
    v = apply_craters(v, n, craters)
    return v, t, "asteroid", [0.48, 0.43, 0.37]


def make_body_ida(rng):
    # Asymmetric angular rocky slab with slight waist and crater chain
    parts = [
        make_block((-0.68, 0.08, 0.04), (0.64, 0.38, 0.48), (0.25, 0.15, -0.18), rng=rng, bevel_pow=0.52),
        make_block((0.12, -0.06, -0.06), (0.50, 0.32, 0.36), (-0.12, -0.22, 0.24), rng=rng, bevel_pow=0.56),
        make_block((0.78, 0.10, 0.10), (0.48, 0.34, 0.40), (0.35, 0.42, 0.12), rng=rng, bevel_pow=0.46),
        make_block((-0.25, 0.28, -0.18), (0.32, 0.24, 0.30), (0.5, -0.3, 0.2), rng=rng, bevel_pow=0.48),
    ]
    vb, tb = remesh(*join(parts), voxel=0.048, smooth=4, factor=0.52)
    boulders = make_boulder_field(vb, tb, 14, rng, size_range=(0.045, 0.095))
    v, t = remesh(*join([(vb, tb)] + boulders), voxel=0.028, smooth=2, factor=0.45)
    n = vertex_normals(v, t)
    d = fbm_vec(v, 3.4, seed=17.2, octaves=4) * 0.036 + (np.clip(voronoi_edges(v, 4.5, seed=18.5), 0, 0.4) - 0.2) * 0.038
    v = v + n * d[:, None]
    v = apply_strata(v, n, (0.85, 0.25, 0.45), freq=6.0, amp=0.018, seed=19.0)
    n = vertex_normals(v, t)
    # Prominent crater chain across dorsal face
    craters = [
        ((-0.62, 0.32, 0.35), 0.24, 0.092, 0.038, 0.16),
        ((-0.22, 0.35, 0.28), 0.19, 0.072, 0.030, 0.08),
        ((0.18, 0.30, 0.22), 0.16, 0.062, 0.026, 0.0),
        ((0.72, -0.25, 0.30), 0.22, 0.085, 0.036, 0.14),
        ((-0.38, -0.30, -0.36), 0.20, 0.075, 0.032, 0.1),
        ((0.45, 0.12, -0.40), 0.17, 0.065, 0.026, 0.0),
    ]
    v = apply_craters(v, n, craters)
    return v, t, "asteroid", [0.44, 0.42, 0.39]


def make_body_mathilde(rng):
    # Dark heavily battered C-type monolith dominated by giant scalloped cavities
    parts = [
        make_block((0.0, 0.0, 0.0), (0.96, 0.78, 0.84), (0.2, 0.4, 0.1), rng=rng, bevel_pow=0.58),
        make_block((0.48, 0.32, -0.28), (0.58, 0.50, 0.46), (-0.3, 0.2, 0.5), rng=rng, bevel_pow=0.50),
        make_block((-0.52, -0.24, 0.36), (0.54, 0.48, 0.48), (0.4, -0.4, 0.2), rng=rng, bevel_pow=0.52),
        make_block((-0.35, 0.44, -0.35), (0.46, 0.40, 0.42), (0.1, 0.6, -0.3), rng=rng, bevel_pow=0.46),
    ]
    vb, tb = remesh(*join(parts), voxel=0.052, smooth=4, factor=0.50)
    boulders = make_boulder_field(vb, tb, 18, rng, size_range=(0.05, 0.11))
    v, t = remesh(*join([(vb, tb)] + boulders), voxel=0.030, smooth=2, factor=0.45)
    n = vertex_normals(v, t)
    d = fbm_vec(v, 3.2, seed=21.7, octaves=4) * 0.042 + (np.clip(voronoi_edges(v, 3.8, seed=22.4), 0, 0.45) - 0.22) * 0.048
    v = v + n * d[:, None]
    n = vertex_normals(v, t)
    # Giant Mathilde-signature impact cavities carving deep chunks out of silhouette
    craters = [
        ((0.78, 0.30, 0.52), 0.56, 0.28, 0.085, 0.26),
        ((-0.72, 0.48, 0.42), 0.52, 0.25, 0.075, 0.22),
        ((0.12, -0.78, 0.55), 0.48, 0.22, 0.068, 0.18),
        ((-0.45, -0.35, -0.82), 0.46, 0.21, 0.064, 0.16),
        ((0.58, -0.22, -0.76), 0.38, 0.17, 0.055, 0.12),
        ((-0.88, -0.28, -0.18), 0.34, 0.15, 0.048, 0.1),
    ]
    v = apply_craters(v, n, craters)
    return v, t, "asteroid", [0.14, 0.135, 0.13]


def make_body_comet_67p(rng):
    # ESA Rosetta 67P contact-binary "rubber duck": big faceted body + tilted head + pinched dusty neck
    body = make_block((-0.48, -0.06, 0.0), (0.76, 0.52, 0.68), (0.14, 0.22, -0.12), rng=rng, bevel_pow=0.48)
    belly = make_block((-0.42, -0.28, 0.26), (0.58, 0.36, 0.48), (-0.18, 0.12, 0.08), rng=rng, bevel_pow=0.52)
    neck = make_block((0.20, 0.10, -0.06), (0.28, 0.20, 0.26), (0.1, -0.1, 0.25), rng=rng, bevel_pow=0.72)
    head = make_block((0.68, 0.34, -0.14), (0.44, 0.34, 0.40), (-0.28, 0.38, 0.32), rng=rng, bevel_pow=0.46)
    cliff = make_block((-0.18, 0.34, -0.26), (0.34, 0.28, 0.32), (0.2, -0.25, 0.1), rng=rng, bevel_pow=0.40)
    vb, tb = remesh(*join([body, belly, neck, head, cliff]), voxel=0.046, smooth=3, factor=0.48)
    boulders = make_boulder_field(vb, tb, 22, rng, size_range=(0.045, 0.10),
                                  mask_fn=lambda p, _n: (p[0] < 0.06 or p[0] > 0.36))
    v, t = remesh(*join([(vb, tb)] + boulders), voxel=0.026, smooth=2, factor=0.42)
    n = vertex_normals(v, t)
    # Prominent layered strata cliffs (Hathor/Ma'at style) + rough dark fracture noise
    v = apply_strata(v, n, (0.28, 0.90, 0.32), freq=9.5, amp=0.032, seed=31.0)
    n = vertex_normals(v, t)
    neck_mask = np.clip(np.abs(v[:, 0] - 0.20) / 0.26, 0.22, 1.0)
    d = (fbm_vec(v, 4.4, seed=32.5, octaves=4) * 0.034 + (np.clip(voronoi_edges(v, 5.8, seed=33.1), 0, 0.4) - 0.2) * 0.040) * neck_mask
    v = v + n * d[:, None]
    n = vertex_normals(v, t)
    # Steep circular sublimation pits (Seth/Ash style)
    craters = [
        ((-0.55, 0.44, 0.32), 0.18, 0.12, 0.025, 0.15),
        ((-0.82, 0.10, -0.35), 0.22, 0.14, 0.028, 0.18),
        ((0.78, 0.48, 0.18), 0.15, 0.095, 0.02, 0.08),
        ((0.55, -0.05, -0.40), 0.14, 0.085, 0.018, 0.0),
        ((-0.35, -0.52, -0.18), 0.20, 0.11, 0.024, 0.12),
    ]
    v = apply_craters(v, n, craters)
    return v, t, "comet", [0.11, 0.105, 0.10]


def make_body_comet_hartley(rng):
    # NASA EPOXI 103P/Hartley 2: elongated peanut bilobate icy nucleus with smooth central waist
    lobe_a = make_block((-0.72, 0.04, 0.02), (0.58, 0.42, 0.44), (0.18, 0.28, -0.14), rng=rng, bevel_pow=0.58)
    lobe_b = make_block((0.78, -0.04, -0.04), (0.48, 0.36, 0.38), (-0.22, -0.32, 0.18), rng=rng, bevel_pow=0.56)
    waist = make_block((0.05, 0.0, 0.0), (0.46, 0.26, 0.28), (0.04, 0.05, 0.06), rng=rng, bevel_pow=0.78)
    vb, tb = remesh(*join([lobe_a, lobe_b, waist]), voxel=0.044, smooth=5, factor=0.55)
    boulders = make_boulder_field(vb, tb, 28, rng, size_range=(0.042, 0.095),
                                  mask_fn=lambda p, _n: abs(p[0] - 0.05) > 0.34)
    v, t = remesh(*join([(vb, tb)] + boulders), voxel=0.025, smooth=2, factor=0.45)
    n = vertex_normals(v, t)
    v = apply_strata(v, n, (0.92, 0.25, 0.28), freq=7.5, amp=0.024, seed=41.0)
    n = vertex_normals(v, t)
    waist_mask = np.clip(np.abs(v[:, 0] - 0.05) / 0.36, 0.18, 1.0)
    d = fbm_vec(v, 4.2, seed=42.8, octaves=4) * 0.032 * waist_mask
    v = v + n * d[:, None]
    n = vertex_normals(v, t)
    craters = [
        ((-0.88, 0.26, 0.25), 0.16, 0.085, 0.022, 0.08),
        ((0.86, 0.22, -0.22), 0.14, 0.075, 0.02, 0.0),
        ((-0.58, -0.34, -0.22), 0.17, 0.09, 0.022, 0.0),
    ]
    v = apply_craters(v, n, craters)
    return v, t, "comet", [0.16, 0.165, 0.17]


def normalize_unit_radius(v):
    """Center at mass centroid and normalize max radius to 1.0."""
    v = v - v.mean(axis=0)
    r = float(np.linalg.norm(v, axis=1).max())
    return v / max(r, 1e-6)


def make_blender_obj(name, v, t):
    me = bpy.data.meshes.new(name)
    me.from_pydata(v.tolist(), [], t.tolist())
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def cube_atlas_uv(pos, face_normal):
    """Map a 3D point + face normal onto a 3x2 cube-face UV atlas (6 large continuous islands,
    zero confetti seams, analytic pixel-exact match across lod0/lod1/lod2)."""
    ax, ay, az = abs(face_normal[0]), abs(face_normal[1]), abs(face_normal[2])
    # Center-normalized coordinates scaled conservatively into [-1, 1] so elongated bodies stay in bounds
    if ax >= ay and ax >= az:
        face = 0 if face_normal[0] >= 0 else 1
        u_raw, v_raw = (-pos[2] if face == 0 else pos[2]), pos[1]
    elif ay >= az:
        face = 2 if face_normal[1] >= 0 else 3
        u_raw, v_raw = pos[0], (-pos[2] if face == 2 else pos[2])
    else:
        face = 4 if face_normal[2] >= 0 else 5
        u_raw, v_raw = (pos[0] if face == 4 else -pos[0]), pos[1]
    # Pack 6 faces in 3x2 grid with safe gutter padding
    col = face % 3
    row = face // 3
    pad = 0.035
    u_loc = np.clip(u_raw * 0.45 + 0.5, pad, 1.0 - pad)
    v_loc = np.clip(v_raw * 0.45 + 0.5, pad, 1.0 - pad)
    return (col + u_loc) / 3.0, (row + v_loc) / 2.0


def smart_unwrap_and_lods(v_hi, t_hi, target_lods=(20000, 5000, 1200)):
    """Decimate high-detail mesh to lod0/lod1/lod2 and assign analytic 3x2 cube-atlas UVs
    so every LOD samples the exact same baked high-detail normal & AO maps with zero stretching."""
    lods = []
    for target in target_lods:
        v, t = decimate(v_hi, t_hi, target)
        v, t = fix_winding(v, t)
        n_v = vertex_normals(v, t)
        # Scale positions slightly inside [-0.95, 0.95] via max_extent for atlas safety
        max_abs = max(float(np.abs(v).max()), 1e-6)
        v_norm = v / max_abs
        a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
        fn = np.cross(b - a, c - a)
        key_map = {}
        P, N, U, idx = [], [], [], []
        for fi, tri in enumerate(t):
            fni = fn[fi]
            # Assign triangle to one cube face so no triangle ever bridges two atlas tiles
            f_abs = np.abs(fni)
            if f_abs[0] >= f_abs[1] and f_abs[0] >= f_abs[2]:
                face = 0 if fni[0] >= 0 else 1
            elif f_abs[1] >= f_abs[2]:
                face = 2 if fni[1] >= 0 else 3
            else:
                face = 4 if fni[2] >= 0 else 5
            col = face % 3; row = face // 3
            pad = 0.04
            for vi in tri:
                p = v_norm[vi]
                if face == 0: ur, vr = -p[2], p[1]
                elif face == 1: ur, vr = p[2], p[1]
                elif face == 2: ur, vr = p[0], -p[2]
                elif face == 3: ur, vr = p[0], p[2]
                elif face == 4: ur, vr = p[0], p[1]
                else: ur, vr = -p[0], p[1]
                # Map [-1, 1] -> [pad, 1-pad] linearly inside its cube tile
                u = (col + float(np.clip(ur * 0.44 + 0.5, pad, 1.0 - pad))) / 3.0
                w = (row + float(np.clip(vr * 0.44 + 0.5, pad, 1.0 - pad))) / 2.0
                key = (int(vi), face)
                oid = key_map.get(key)
                if oid is None:
                    oid = len(P)
                    key_map[key] = oid
                    P.append(v[vi])
                    N.append(n_v[vi])
                    U.append((u, w))
                idx.append(oid)
        lods.append((np.array(P, float), np.array(N, float), np.array(U, float), np.array(idx, np.int64).reshape(len(t), 3)))
    return lods


def rasterize_uv_bvh_maps(P0, N0, U0, T0, v_hi, n_hi, t_hi, res=512, ao_rays=14, is_comet=False, seed=0):
    """Bake object-space normal map + raytraced AO/dust map onto lod0's UV layout via BVH."""
    bvh = BVHTree.FromPolygons(v_hi.tolist(), t_hi.tolist())
    # Vertex normals interpolated from hit face
    uv_pos = np.zeros((res, res, 3), dtype=np.float32)
    uv_nrm = np.zeros((res, res, 3), dtype=np.float32)
    covered = np.zeros((res, res), dtype=bool)

    # Wait: ensure outermost visible surface wins when an overhang shares a cube-atlas texel
    best_h = np.full((res, res), -1e9, dtype=np.float32)
    face_axes = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], dtype=np.float32)
    px = U0[:, 0] * (res - 1)
    py = U0[:, 1] * (res - 1)
    for tri in T0:
        i0, i1, i2 = tri
        x0, y0 = px[i0], py[i0]
        x1, y1 = px[i1], py[i1]
        x2, y2 = px[i2], py[i2]
        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(denom) < 1e-6:
            continue
        inv_d = 1.0 / denom
        xmin = max(0, int(math.floor(min(x0, x1, x2))))
        xmax = min(res - 1, int(math.ceil(max(x0, x1, x2))))
        ymin = max(0, int(math.floor(min(y0, y1, y2))))
        ymax = min(res - 1, int(math.ceil(max(y0, y1, y2))))
        if xmax < xmin or ymax < ymin:
            continue
        u_mid = (U0[i0, 0] + U0[i1, 0] + U0[i2, 0]) / 3.0
        v_mid = (U0[i0, 1] + U0[i1, 1] + U0[i2, 1]) / 3.0
        face = min(2, int(u_mid * 3.0)) + min(1, int(v_mid * 2.0)) * 3
        faxis = face_axes[face]
        xs = np.arange(xmin, xmax + 1, dtype=np.float32)
        ys = np.arange(ymin, ymax + 1, dtype=np.float32)
        gx, gy = np.meshgrid(xs, ys)
        w0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) * inv_d
        w1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) * inv_d
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -0.005) & (w1 >= -0.005) & (w2 >= -0.005)
        if not np.any(inside):
            continue
        wi0, wi1, wi2 = w0[inside], w1[inside], w2[inside]
        sub_p = wi0[:, None] * P0[i0] + wi1[:, None] * P0[i1] + wi2[:, None] * P0[i2]
        sub_n = wi0[:, None] * N0[i0] + wi1[:, None] * N0[i1] + wi2[:, None] * N0[i2]
        sub_n /= np.linalg.norm(sub_n, axis=1, keepdims=True) + 1e-8
        sub_h = sub_p @ faxis
        rr, cc = np.nonzero(inside)
        rr += ymin; cc += xmin
        win = sub_h > best_h[rr, cc]
        if not np.any(win):
            continue
        wr, wc = rr[win], cc[win]
        best_h[wr, wc] = sub_h[win]
        uv_pos[wr, wc] = sub_p[win]
        uv_nrm[wr, wc] = sub_n[win]
        covered[wr, wc] = True

    # Sample exact high-detail object-space normals at each covered texel
    nm_out = np.zeros((res, res, 3), dtype=np.float32)
    nm_out[:, :, 2] = 1.0
    ao_out = np.ones((res, res), dtype=np.float32)
    dust_out = np.full((res, res), 0.5, dtype=np.float32)

    rs, cs = np.nonzero(covered)
    rng = np.random.default_rng(100 + seed)
    dirs = rng.normal(size=(ao_rays, 3))
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    # Build face-vertex normals lookup for smooth high-detail normal interpolation
    eps = 0.015
    ao_dist = 0.65

    for idx in range(len(rs)):
        r, c = int(rs[idx]), int(cs[idx])
        p = uv_pos[r, c]
        loc, fnrm, fidx, _dist = bvh.find_nearest(Vector((float(p[0]), float(p[1]), float(p[2]))), 0.25)
        if loc is not None and fidx is not None:
            ta, tb, tc = t_hi[fidx]
            # Barycentric blend of smooth high-detail vertex normals
            va, vb, vc = v_hi[ta], v_hi[tb], v_hi[tc]
            lp = np.array((loc.x, loc.y, loc.z), float)
            e0 = vb - va; e1 = vc - va; e2 = lp - va
            d00 = float(np.dot(e0, e0)); d01 = float(np.dot(e0, e1)); d11 = float(np.dot(e1, e1))
            d20 = float(np.dot(e2, e0)); d21 = float(np.dot(e2, e1))
            den = d00 * d11 - d01 * d01
            if abs(den) > 1e-12:
                bv = (d11 * d20 - d01 * d21) / den
                bw = (d00 * d21 - d01 * d20) / den
                bu = 1.0 - bv - bw
                sn = bu * n_hi[ta] + bv * n_hi[tb] + bw * n_hi[tc]
                sn_len = float(np.linalg.norm(sn))
                nn = sn / sn_len if sn_len > 1e-6 else np.array((fnrm.x, fnrm.y, fnrm.z), float)
            else:
                nn = np.array((fnrm.x, fnrm.y, fnrm.z), float)
            # Small micro-grain perturbation in object space so close-up 200% zoom feels crisp
            gn = noise.noise_vector(Vector((float(loc.x) * 18.0, float(loc.y) * 18.0, float(loc.z) * 18.0)))
            nn = nn + np.array((gn.x, gn.y, gn.z), float) * 0.085
            nn /= float(np.linalg.norm(nn)) + 1e-8
            nm_out[r, c] = nn
            # Local dust/frost proxy from concavity + noise (stored in AO green channel)
            orig = Vector((float(loc.x + nn[0] * eps), float(loc.y + nn[1] * eps), float(loc.z + nn[2] * eps)))
            hits = 0.0; total = 0.0
            for d in dirs:
                cos_t = float(d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2])
                if cos_t < 0.0:
                    dx, dy, dz = -float(d[0]), -float(d[1]), -float(d[2])
                    cos_t = -cos_t
                else:
                    dx, dy, dz = float(d[0]), float(d[1]), float(d[2])
                total += cos_t
                h = bvh.ray_cast(orig, Vector((dx, dy, dz)), ao_dist)
                if h[0] is not None:
                    hits += cos_t * (1.0 - 0.55 * float(h[3]) / ao_dist)
            ao_val = 1.0 - 0.85 * hits / max(total, 1e-6)
            ao_out[r, c] = float(np.clip(ao_val, 0.12, 1.0))
            speck = 0.5 + 0.5 * noise.fractal(Vector((float(loc.x) * 9.0, float(loc.y) * 9.0, float(loc.z) * 9.0)), 1.0, 2.0, 3)
            if is_comet:
                # Subtle frost brighter inside deep pits/crevices for Hartley/67P
                dust_out[r, c] = float(np.clip((1.0 - ao_val) * 0.85 + speck * 0.25, 0.0, 1.0))
            else:
                dust_out[r, c] = float(np.clip(0.35 + speck * 0.45 + (1.0 - ao_val) * 0.25, 0.0, 1.0))
        else:
            nm_out[r, c] = uv_nrm[r, c]

    # Fast 4-pass island dilation so mipmapping never bleeds black/blue borders
    mask = covered.copy()
    nm_enc = np.clip(nm_out * 0.5 + 0.5, 0.0, 1.0)
    ao_pack = np.stack([ao_out, dust_out, ao_out], axis=-1)
    for _ in range(5):
        if mask.all():
            break
        grown = mask.copy()
        acc_n = np.zeros_like(nm_enc)
        acc_a = np.zeros_like(ao_pack)
        cnt = np.zeros((res, res), dtype=np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sm = np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
            sn = np.roll(np.roll(nm_enc, dy, axis=0), dx, axis=1)
            sa = np.roll(np.roll(ao_pack, dy, axis=0), dx, axis=1)
            # Zero out wrap borders
            if dy == -1: sm[-1, :] = False
            elif dy == 1: sm[0, :] = False
            if dx == -1: sm[:, -1] = False
            elif dx == 1: sm[:, 0] = False
            take = sm & (~mask)
            acc_n[take] += sn[take]
            acc_a[take] += sa[take]
            cnt[take] += 1.0
        upd = cnt > 0
        nm_enc[upd] = acc_n[upd] / cnt[upd, None]
        ao_pack[upd] = acc_a[upd] / cnt[upd, None]
        grown[upd] = True
        mask = grown

    return nm_enc, ao_pack


def downsample2(img):
    return 0.25 * (img[0::2, 0::2] + img[1::2, 0::2] + img[0::2, 1::2] + img[1::2, 1::2])


def save_webp(path, rgb, quality=84):
    h, w, _ = rgb.shape
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0.0, 1.0)
    img = bpy.data.images.new(name="tmp_save", width=w, height=h, alpha=False, float_buffer=False)
    # Keep linear values as stored (no extra color-management sRGB transform on normal/AO data!)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.ravel())
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = int(quality)
    scene.render.image_settings.color_mode = "RGB"
    img.save_render(filepath=str(path), scene=scene)
    bpy.data.images.remove(img)


def write_rock_skm(path, P, N, U, T):
    """Write gzipped GLB with normalized Int16 pos, Int8 normal, normalized Uint16 UV (no 0.01 rounding!)."""
    assert len(P) < 65536, f"Too many vertices for uint16 index: {len(P)}"
    lo, hi = P.min(0), P.max(0)
    mid = (lo + hi) / 2.0
    s = float(max((hi - lo).max() / 2.0, 1e-6))
    n = len(P)
    qp = np.zeros((n, 4), "<i2")
    qp[:, :3] = np.round(np.clip((P - mid) / s, -1.0, 1.0) * 32767)
    qn = np.zeros((n, 4), "i1")
    qn[:, :3] = np.round(np.clip(N, -1.0, 1.0) * 127)
    qu = np.round(np.clip(U, 0.0, 1.0) * 65535).astype("<u2")
    idx = T.astype("<u2").ravel()
    blobs = [qp.tobytes(), qn.tobytes(), qu.tobytes(), idx.tobytes()]
    strides = [8, 4, 4, None]
    views, off, b = [], 0, b""
    for blob, st in zip(blobs, strides):
        view = {"buffer": 0, "byteOffset": off, "byteLength": len(blob), "target": 34963 if st is None else 34962}
        if st:
            view["byteStride"] = st
        views.append(view)
        pad = (4 - len(blob) % 4) % 4
        b += blob + b"\0" * pad
        off += len(blob) + pad
    acc = [
        {"bufferView": 0, "componentType": 5122, "normalized": True, "count": n, "type": "VEC3",
         "min": qp[:, :3].min(0).tolist(), "max": qp[:, :3].max(0).tolist()},
        {"bufferView": 1, "componentType": 5120, "normalized": True, "count": n, "type": "VEC3"},
        {"bufferView": 2, "componentType": 5123, "normalized": True, "count": n, "type": "VEC2"},
        {"bufferView": 3, "componentType": 5123, "count": len(idx), "type": "SCALAR"},
    ]
    js = {
        "asset": {"version": "2.0", "generator": "SkywardX tools/models/starflight/rocks.py"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "translation": [round(float(x), 6) for x in mid], "scale": [round(s, 6)] * 3}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2}, "indices": 3, "mode": 4}]}],
        "accessors": acc,
        "bufferViews": views,
        "buffers": [{"byteLength": len(b)}],
    }
    j = json.dumps(js, separators=(",", ":")).encode()
    j += b" " * ((4 - len(j) % 4) % 4)
    glb = (
        struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(b))
        + struct.pack("<II", len(j), 0x4E4F534A) + j
        + struct.pack("<II", len(b), 0x004E4942) + b
    )
    with open(path, "wb") as f:
        with gzip.GzipFile(filename="", mode="wb", fileobj=f, mtime=0, compresslevel=9) as z:
            z.write(glb)


SPECS = [
    ("bennu", make_body_bennu, 101, 0.14),
    ("ryugu", make_body_ryugu, 202, 0.12),
    ("itokawa", make_body_itokawa, 303, 0.18),
    ("eros", make_body_eros, 404, 0.22),
    ("ida", make_body_ida, 505, 0.19),
    ("mathilde", make_body_mathilde, 606, 0.10),
    ("comet_67p", make_body_comet_67p, 707, 0.08),
    ("comet_hartley", make_body_comet_hartley, 808, 0.11),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # Use raw color management when saving non-color normal/AO WebP maps
    bpy.context.scene.view_settings.view_transform = "Raw"
    bpy.context.scene.view_settings.look = "None"
    bpy.context.scene.view_settings.exposure = 0.0
    bpy.context.scene.view_settings.gamma = 1.0

    bodies = []
    desktop_bytes = 0
    mobile_bytes = 0

    for idx, (bid, builder, seed, spin_rate) in enumerate(SPECS):
        rng = np.random.default_rng(seed)
        v_hi, t_hi, kind, albedo = builder(rng)
        v_hi = normalize_unit_radius(v_hi)
        v_hi, t_hi = fix_winding(v_hi, t_hi)
        n_hi = vertex_normals(v_hi, t_hi)

        print(f"[{bid}] high={len(t_hi)} tris", flush=True)
        lods = smart_unwrap_and_lods(v_hi, t_hi, target_lods=(20000, 5000, 1200))

        # Write 3 LOD .skm files
        lod_tris = {}
        lod_verts = {}
        lod_sizes = {}
        for li, (P, N, U, T) in enumerate(lods):
            out_skm = OUT / f"{bid}-lod{li}.skm"
            write_rock_skm(out_skm, P, N, U, T)
            sz = out_skm.stat().st_size
            lod_tris[f"lod{li}"] = int(len(T))
            lod_verts[f"lod{li}"] = int(len(P))
            lod_sizes[f"lod{li}"] = int(sz)
            desktop_bytes += sz
            if li >= 1:
                mobile_bytes += sz

        # Bake object-space normal map and raytraced AO + dust/frost mask at 512x512 (and 256x256 for mobile)
        P0, N0, U0, T0 = lods[0]
        nm_512, ao_512 = rasterize_uv_bvh_maps(
            P0, N0, U0, T0, v_hi, n_hi, t_hi,
            res=512, ao_rays=10, is_comet=(kind == "comet"), seed=seed,
        )
        nm_hi = OUT / f"{bid}-nm.webp"
        ao_hi = OUT / f"{bid}-ao.webp"
        nm_lo = OUT / f"{bid}-nm-lo.webp"
        ao_lo = OUT / f"{bid}-ao-lo.webp"
        save_webp(nm_hi, nm_512, quality=82)
        save_webp(ao_hi, ao_512, quality=80)
        save_webp(nm_lo, downsample2(nm_512), quality=76)
        save_webp(ao_lo, downsample2(ao_512), quality=74)

        desktop_bytes += nm_hi.stat().st_size + ao_hi.stat().st_size
        mobile_bytes += nm_lo.stat().st_size + ao_lo.stat().st_size

        bodies.append({
            "id": bid,
            "kind": kind,
            "albedo": [round(float(x), 3) for x in albedo],
            "spinRate": spin_rate,
            "tris": lod_tris,
            "verts": lod_verts,
            "bytes": {
                **lod_sizes,
                "nm": int(nm_hi.stat().st_size),
                "ao": int(ao_hi.stat().st_size),
                "nmLo": int(nm_lo.stat().st_size),
                "aoLo": int(ao_lo.stat().st_size),
            },
        })
        print(
            f"[{bid}] lod0={lod_tris['lod0']}t({lod_sizes['lod0']//1024}KB) "
            f"lod1={lod_tris['lod1']}t({lod_sizes['lod1']//1024}KB) "
            f"lod2={lod_tris['lod2']}t({lod_sizes['lod2']//1024}KB) "
            f"nm={nm_hi.stat().st_size//1024}KB ao={ao_hi.stat().st_size//1024}KB",
            flush=True,
        )

    manifest = {
        "version": 1,
        "desktopBudgetBytes": DESKTOP_BUDGET,
        "mobileBudgetBytes": MOBILE_BUDGET,
        "desktopBytes": int(desktop_bytes),
        "mobileBytes": int(mobile_bytes),
        "bodies": bodies,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"TOTAL desktop={desktop_bytes/1e6:.2f} MB (max 6.00)  mobile={mobile_bytes/1e6:.2f} MB (max 1.50)", flush=True)
    assert desktop_bytes <= DESKTOP_BUDGET, f"Desktop budget exceeded: {desktop_bytes} > {DESKTOP_BUDGET}"
    assert mobile_bytes <= MOBILE_BUDGET, f"Mobile budget exceeded: {mobile_bytes} > {MOBILE_BUDGET}"


if __name__ == "__main__":
    main()
