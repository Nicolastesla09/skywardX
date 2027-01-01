"""SKY-256: High-quality hard-surface exterior spacecraft fleet builder for Blender 5.3.1.

Builds original NASA/ESA-inspired aerospace hardware (NO external meshes, NO logos, NO fish-scale hulls,
NO flat blue glowing engine discs). Run from repo root:

  blender -b -P tools/models/starflight/fleet_hq.py -- --only pelagos --clay-only
  blender -b -P tools/models/starflight/fleet_hq.py -- --only pelagos
  blender -b -P tools/models/starflight/fleet_hq.py

Outputs:
  - Clay approval renders (8 angles): docs/verification/sky-256/clay-<id>-<angle>.png
  - Desktop & mobile gzipped GLB models: assets/starflight/fleet/<id>.skm, <id>-lo.skm
  - Baked maps (desktop 1024 / mobile 512): <id>-nm.webp, <id>-ao.webp, <id>-rm.webp (+ -lo)
  - Updated socket rig: assets/starflight/fleet/rig.json
"""
import argparse
import gzip
import json
import math
import struct
import sys
import time
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
import fleet_hq_parts as P  # noqa: E402

OUT_FLEET = ROOT / "assets/starflight/fleet"
OUT_VERIFY = ROOT / "docs/verification/sky-256"

DESKTOP_TRI_LIMIT = 300_000
MOBILE_TRI_LIMIT = 60_000
DESKTOP_BYTE_LIMIT = 12_000_000
MOBILE_BYTE_LIMIT = 3_000_000


def build_pelagos(lo=False):
    """Flagship deep-space exploration vessel (~65 m real scale, 18.5 model units long)."""
    sb = P.ShipBuilder("pelagos")
    segs = 24 if lo else 44
    bell_segs = 20 if lo else 32
    ribs = 12 if lo else 20

    # --- 1. FORWARD DOCKING & ORION-INSPIRED COMMAND MODULE (z = -9.2 .. -3.2) ---
    sb.docking_collar_z((0, 0, -8.85), radius=0.68, depth=0.48, forward=True)
    # Smooth curved ogive crew capsule (Orion-inspired proportions)
    cap_prof = [
        (0.76, -8.52), (0.86, -8.35), (1.10, -7.85), (1.44, -7.05),
        (1.76, -6.15), (1.94, -5.45), (1.98, -5.20),
    ]
    sb.lathe_z(cap_prof, segs=segs, mat_id=P.MAT_PRIMARY, smooth=True)
    # Recessed circumferential TPS shoulder seam & bolt ring
    sb.ring_frame_z((0, 0, -5.22), 1.72, 2.08, 0.24, segs=segs, mat_id=P.MAT_ALLOY, bevel=0.015)
    sb.bolt_ring_z((0, 0, -5.34), 1.98, count=16 if lo else 28, bolt_r=0.028, bolt_h=0.045, axis_sign=-1)
    # Flush windward ceramic TPS belly shield conforming to lower cone slope
    sb.box((0, -1.32, -6.68), (1.18, 0.16, 2.40), rot=(-0.34, 0, 0), mat_id=P.MAT_TPS_TILE, bevel=0.025)
    sb.box((0, -1.80, -4.18), (1.44, 0.16, 2.15), mat_id=P.MAT_TPS_TILE, bevel=0.025)
    # Prominent human-scale armored flight-deck viewport windows flush with cone slope (dr/dz ≈ 0.36)
    sb.viewport_cluster((0, 1.54, -6.70), (0, 0.93, -0.36), rows=1, cols=4, pane_w=0.25, pane_h=0.17, gap=0.06, frame_depth=0.085)
    for sx in (-1, 1):
        sb.viewport_cluster((sx * 1.22, 0.98, -6.66), (sx * 0.72, 0.60, -0.35), rows=1, cols=2, pane_w=0.23, pane_h=0.16, gap=0.055, frame_depth=0.085)

    # Pressurized crew habitat drum (z = -5.1 .. -3.0)
    sb.cyl_z((0, 0, -4.05), 1.90, 1.88, 2.10, segs=segs, mat_id=P.MAT_PRIMARY, bevel=0.03, smooth=True)
    # Longitudinal structural stringer ribs along habitat drum
    for i in range(8 if lo else 12):
        a = 2.0 * math.pi * i / (8 if lo else 12) + math.pi / (8 if lo else 12)
        if abs(math.cos(a)) > 0.85 and i % 2 == 0:
            continue
        x0, y0 = 1.90 * math.cos(a), 1.90 * math.sin(a)
        sb.cyl_between((x0, y0, -5.05), (x0, y0, -3.08), 0.045, segs=6, mat_id=P.MAT_ALLOY, smooth=False)
    sb.ring_frame_z((0, 0, -3.05), 1.68, 2.04, 0.22, segs=segs, mat_id=P.MAT_ALLOY, bevel=0.015)
    # Dorsal 6-pane observation cupola dome
    sb.cyl_z((0, 1.96, -3.98), 0.56, 0.56, 0.16, segs=16, mat_id=P.MAT_DARK, bevel=0.01)
    cup_prof = [(0.54, 0.0), (0.50, 0.14), (0.36, 0.28), (0.04, 0.34)]
    tbm = bmesh.new()
    cs = 8 if lo else 12
    crings = [[tbm.verts.new((r * math.cos(2 * math.pi * i / cs), y, r * math.sin(2 * math.pi * i / cs))) for i in range(cs)] for r, y in cup_prof]
    for k in range(len(crings) - 1):
        for i in range(cs):
            j = (i + 1) % cs
            tbm.faces.new((crings[k][i], crings[k][j], crings[k + 1][j], crings[k + 1][i]))
    sb._add_temp_bm(tbm, P.MAT_ALLOY, smooth=False, matrix=Matrix.Translation((0, 2.02, -3.98)))
    for i in range(6):
        a = i * math.pi / 3.0
        sb.viewport_cluster((0.40 * math.cos(a), 2.18, -3.98 + 0.40 * math.sin(a)),
                            (math.cos(a), 0.42, math.sin(a)), rows=1, cols=1, pane_w=0.18, pane_h=0.12, frame_depth=0.04)
    # Starboard crew EVA airlock hatch + yellow anodized EVA handrails
    sb.crew_hatch((1.88, 0.12, -4.10), normal_dir=(1, 0, 0), w=0.46, h=0.68)
    sb.crew_hatch((-1.88, 0.12, -4.10), normal_dir=(-1, 0, 0), w=0.42, h=0.62)
    for sx in (-1, 1):
        sb.handrail((sx * 1.10, 1.56, -4.95), (sx * 1.10, 1.56, -3.22), standoff_dir=(sx * 0.4, 0.9, 0))
        sb.handrail((sx * 1.62, 0.96, -4.95), (sx * 1.62, 0.96, -3.22), standoff_dir=(sx * 0.85, 0.5, 0))
        # Forward RCS quad pods mounted on beveled structural pylons
        sb.box((sx * 2.02, 0.0, -5.85), (0.58, 0.28, 0.62), mat_id=P.MAT_DARK, bevel=0.025)
        sb.rcs_quad((sx * 2.38, 0.0, -5.85), side_sign=sx, scale=0.95)
    # Tiny navigation beacons (port red, starboard green)
    sb.beacon((-2.15, 0.35, -5.18), r=0.055, rgb=(1.0, 0.16, 0.14))
    sb.beacon((2.15, 0.35, -5.18), r=0.055, rgb=(0.14, 0.95, 0.38))

    # --- 2. EXPOSED ISS-STYLE TRUSS SPINE & SEGMENTED RING HUB (z = -3.0 .. +2.9) ---
    # Central pressurized transfer core tunnel with bellows rings
    sb.cyl_z((0, 0, -0.05), 0.78, 0.78, 6.0, segs=20, mat_id=P.MAT_DARK, smooth=True)
    for zc in (-2.5, -1.6, -0.7, 0.7, 1.6, 2.5):
        sb.ring_frame_z((0, 0, zc), 0.76, 0.90, 0.14, segs=20, mat_id=P.MAT_ALLOY, bevel=0.01)
    # Surrounding open ISS-style structural truss spine
    sb.truss_box_z(-3.02, 2.95, x_half=1.08, y_half=1.04, bays=6, chord_r=0.078, brace_r=0.044, gussets=not lo)

    # Midship Continuous Machined Centrifuge / Ring Habitat Hub (centered z = -0.15, R_major = 2.95)
    ring_z = -0.15
    R_maj = 2.95
    # Heavy machined central hub drum
    sb.cyl_z((0, 0, ring_z), 1.38, 1.38, 1.48, segs=segs, mat_id=P.MAT_PRIMARY, bevel=0.03, smooth=True)
    sb.ring_frame_z((0, 0, ring_z - 0.72), 1.18, 1.50, 0.16, segs=segs, mat_id=P.MAT_ALLOY, bevel=0.012)
    sb.ring_frame_z((0, 0, ring_z + 0.72), 1.18, 1.50, 0.16, segs=segs, mat_id=P.MAT_ALLOY, bevel=0.012)
    # Continuous beveled octagonal aerospace ring — silky 64-seg machining, ZERO macaroni balls!
    sb.chamfered_torus_z((0, 0, ring_z), R_major=R_maj, rx=0.58, ry=0.54, major_segs=32 if lo else 64, mat_id=P.MAT_PRIMARY)
    # Raised structural stiffening hoop bands every 45 deg + outer viewport bays + EVA handrails
    for i in range(8):
        am = (i + 0.5) * (2.0 * math.pi / 8)
        ca, sa = math.cos(am), math.sin(am)
        out_dir = Vector((ca, sa, 0))
        p_mid = Vector((R_maj * ca, R_maj * sa, ring_z))
        # Recessed viewport cluster on flat outer ring deck
        sb.viewport_cluster(p_mid + out_dir * 0.55, out_dir, rows=1, cols=2, pane_w=0.20, pane_h=0.13, gap=0.06, frame_depth=0.07)
        # Forward & aft stiffening rib cuff collars wrapping the ring
        aj = i * (2.0 * math.pi / 8)
        cj = Vector((R_maj * math.cos(aj), R_maj * math.sin(aj), ring_z))
        sb.box(cj, (1.28, 0.16, 1.18), rot=(0, 0, aj), mat_id=P.MAT_ALLOY, bevel=0.015)
        if not lo:
            tang = Vector((-sa, ca, 0))
            sb.handrail(p_mid - tang * 0.45 + Vector((0, 0, -0.56)), p_mid + tang * 0.45 + Vector((0, 0, -0.56)), standoff_dir=(0, 0, -1), height=0.07)
    # 4 heavy radial spoke access tunnels + paired truss diagonal braces
    for i in range(4):
        a = i * math.pi * 0.5
        ca, sa = math.cos(a), math.sin(a)
        sb.cyl_between((1.22 * ca, 1.22 * sa, ring_z), ((R_maj - 0.35) * ca, (R_maj - 0.35) * sa, ring_z), 0.36, 0.36, segs=16, mat_id=P.MAT_PRIMARY, smooth=True)
        sb.cyl_between((1.72 * ca, 1.72 * sa, ring_z), (1.92 * ca, 1.92 * sa, ring_z), 0.44, segs=16, mat_id=P.MAT_ALLOY, smooth=False)
        for zs in (-1, 1):
            sb.cyl_between((1.98 * ca, 1.98 * sa, ring_z + zs * 0.32), (1.06 * ca, 1.06 * sa, ring_z + zs * 1.48), 0.052, segs=6, mat_id=P.MAT_ALLOY, smooth=False)

    # Articulated High-Gain Parabolic Dish Antenna (clean gap from cupola and ring)
    sb.dish_antenna((1.58, 1.52, -2.55), radius=1.02, tilt_x=0.40, yaw_y=-0.52)
    # Port avionics mast & laser comms sensor baffle + omni whip antennas
    sb.cyl_between((-0.92, 1.04, -2.15), (-1.12, 1.92, -2.05), 0.052, 0.036, segs=6, mat_id=P.MAT_ALLOY)
    sb.box((-1.12, 2.02, -2.05), (0.28, 0.24, 0.32), mat_id=P.MAT_DARK, bevel=0.02)
    sb.cyl_between((-1.12, 2.12, -2.18), (-1.12, 2.12, -2.35), 0.085, 0.068, segs=10, mat_id=P.MAT_GLASS)
    sb.cyl_between((-0.92, 1.04, -1.42), (-0.98, 2.38, -1.15), 0.018, 0.010, segs=5, mat_id=P.MAT_ALLOY)

    # --- 3. TWIN ACCORDION-FOLDED HRS RADIATOR WINGS (aft of ring at z = +1.75) ---
    for sx in (-1, 1):
        # Structural mount pylon out of central truss bay clear behind ring
        sb.box((sx * 1.28, 0.0, 1.80), (0.68, 0.44, 0.56), mat_id=P.MAT_ALLOY, bevel=0.02)
        sb.radiator_wing((sx * 1.56, 0.0, 1.80), side=sx, span=5.85, chord=2.65, panels=6 if lo else 8, tilt_x=0.08, sweep_z=0.52)

    # --- 4. CRYOGENIC PROPELLANT TANK FARM (z = +2.85 .. +6.45) ---
    sb.ring_frame_z((0, 0, 2.95), 1.05, 2.38, 0.22, segs=16, mat_id=P.MAT_ALLOY, bevel=0.015)
    sb.ring_frame_z((0, 0, 6.28), 0.92, 2.48, 0.34, segs=16, mat_id=P.MAT_ALLOY, bevel=0.02)
    # 4 main cryogenic propellant tanks with quilted gold MLI blankets & hoop bands
    tank_coords = [(-1.26, 1.12), (1.26, 1.12), (-1.26, -1.12), (1.26, -1.12)]
    for tx, ty in tank_coords:
        sb.cryo_tank((tx, ty, 4.62), radius=0.92, cyl_len=2.12, mat_tank=P.MAT_MLI, rgb=(0.88, 0.68, 0.30), bands=3 if lo else 4)
        # Insulated feedline conduit running down outer side of each tank flush into aft thrust bulkhead
        sx = 1.0 if tx > 0 else -1.0
        sy = 1.0 if ty > 0 else -1.0
        sb.cyl_between((tx + sx * 0.68, ty + sy * 0.64, 3.05), (tx + sx * 0.68, ty + sy * 0.64, 6.28), 0.068, segs=8, mat_id=P.MAT_ALLOY, smooth=True)
        # External structural longeron bridging tank rings
        sb.cyl_between((tx + sx * 0.84, ty + sy * 0.78, 2.95), (tx + sx * 0.84, ty + sy * 0.78, 6.28), 0.062, segs=6, mat_id=P.MAT_ALLOY, smooth=False)
    # Twin spherical helium pressurant tanks tucked on port/starboard spine
    for sx in (-1, 1):
        sb.sphere((sx * 1.98, 0.0, 3.55), 0.42, segs=12, rings=8, mat_id=P.MAT_RADIATOR, rgb=(0.86, 0.88, 0.90))
        sb.box((sx * 2.28, 0.0, 5.75), (0.48, 0.28, 0.56), mat_id=P.MAT_DARK, bevel=0.025)
        sb.rcs_quad((sx * 2.58, 0.0, 5.75), side_sign=sx, scale=1.02)

    # --- 5. AFT THRUST STRUCTURE & 4 DEEP RS-25 ENGINE BELLS (z = +6.30 .. +9.00) ---
    # High-res 48-seg ceramic-tiled heat-shield bulkhead protecting propellant tanks from exhaust
    sb.cyl_z((0, 0, 6.52), 2.52, 2.38, 0.36, segs=24 if lo else 48, mat_id=P.MAT_TPS_TILE, bevel=0.025, smooth=True)
    sb.ring_frame_z((0, 0, 6.68), 0.55, 2.40, 0.14, segs=24 if lo else 48, mat_id=P.MAT_ALLOY, bevel=0.01)
    # Central auxiliary thruster fairing cone (smooth 32-seg) + radial plumbing manifolds & access plates
    sb.cyl_z((0, 0, 7.05), 0.52, 0.32, 0.72, segs=18 if lo else 32, mat_id=P.MAT_DARK, bevel=0.015, smooth=True)
    sb.ring_frame_z((0, 0, 6.72), 0.44, 0.62, 0.08, segs=20 if lo else 32, mat_id=P.MAT_ALLOY, bevel=0.008)
    for k in range(4):
        a = k * math.pi * 0.5
        ca, sa = math.cos(a), math.sin(a)
        sb.cyl_between((0.52 * ca, 0.52 * sa, 6.72), (2.22 * ca, 2.22 * sa, 6.72), 0.048, segs=6, mat_id=P.MAT_ALLOY, smooth=False)
        sb.box((1.55 * ca, 1.55 * sa, 6.71), (0.34, 0.34, 0.06), rot=(0, 0, a), mat_id=P.MAT_DARK, bevel=0.008)
    engines = [[-1.38, 1.04, 9.0], [1.38, 1.04, 9.0], [-1.38, -1.04, 9.0], [1.38, -1.04, 9.0]]
    for ex, ey, ez in engines:
        sb.engine_bell((ex, ey, ez), r_exit=0.86, length=2.22, r_throat=0.25, ribs=ribs, bands=4, segs=bell_segs, thrust_z=6.68)

    return sb, engines, 0.86


def build_nautilus(lo=False):
    """Compact Orion/ESM-inspired scout cruiser (~52 m real scale, 17.6 units long)."""
    sb = P.ShipBuilder("nautilus")
    segs = 20 if lo else 32
    bell_segs = 18 if lo else 28
    ribs = 12 if lo else 18

    # Forward docking collar & blunt conical crew capsule
    sb.docking_collar_z((0, 0, -8.35), radius=0.62, depth=0.45, forward=True)
    cap_prof = [
        (0.72, -8.02), (1.06, -7.45), (1.58, -6.55), (2.02, -5.45), (2.14, -4.80), (2.08, -4.45)
    ]
    sb.lathe_z(cap_prof, segs=segs, mat_id=P.MAT_PRIMARY, smooth=True)
    sb.ring_frame_z((0, 0, -4.42), 1.80, 2.22, 0.24, segs=segs, mat_id=P.MAT_ALLOY, bevel=0.015)
    sb.bolt_ring_z((0, 0, -4.55), 2.10, count=14 if lo else 24, bolt_r=0.026, bolt_h=0.04, axis_sign=-1)
    sb.viewport_cluster((0, 1.62, -6.28), (0, 0.89, -0.45), rows=1, cols=3, pane_w=0.22, pane_h=0.14, gap=0.06, frame_depth=0.08)
    sb.box((0, -1.52, -6.05), (1.42, 0.18, 2.25), rot=(-0.42, 0, 0), mat_id=P.MAT_TPS_TILE, bevel=0.025)
    sb.crew_hatch((2.04, 0.08, -3.55), normal_dir=(1, 0, 0), w=0.42, h=0.62)

    # Pressurized lab drum
    sb.cyl_z((0, 0, -3.15), 2.02, 1.98, 2.55, segs=segs, mat_id=P.MAT_PRIMARY, bevel=0.025, smooth=True)
    for sx in (-1, 1):
        sb.handrail((sx * 1.38, 1.42, -4.15), (sx * 1.38, 1.42, -2.05), standoff_dir=(sx * 0.6, 0.8, 0))
        sb.rcs_quad((sx * 2.26, 0.0, -4.85), side_sign=sx, scale=0.88)

    # Open ISS-style interstage truss
    sb.truss_box_z(-1.90, 0.55, x_half=1.22, y_half=1.18, bays=3, chord_r=0.076, brace_r=0.044, gussets=not lo)
    sb.cyl_z((0, 0, -0.68), 0.72, 0.72, 2.6, segs=18, mat_id=P.MAT_DARK, smooth=True)
    sb.dish_antenna((1.10, 1.24, -0.82), radius=1.02, tilt_x=0.40, yaw_y=-0.30)

    # Heavy ESM-style cylindrical service bay with 4 recessed cryo tank bays
    sb.ring_frame_z((0, 0, 0.58), 1.48, 2.18, 0.22, segs=segs, mat_id=P.MAT_ALLOY, bevel=0.015)
    sb.cyl_z((0, 0, 3.25), 1.62, 1.62, 5.20, segs=segs, mat_id=P.MAT_DARK, smooth=True)
    for i in range(4):
        a = math.pi * 0.25 + i * math.pi * 0.5
        tx, ty = 1.68 * math.cos(a), 1.68 * math.sin(a)
        sb.cryo_tank((tx, ty, 3.25), radius=0.72, cyl_len=3.20, mat_tank=P.MAT_MLI, rgb=(0.86, 0.66, 0.28), bands=4)
        # Shear panel divider fin
        fa = i * math.pi * 0.5
        sb.box((1.95 * math.cos(fa), 1.95 * math.sin(fa), 3.25), (0.58, 0.16, 4.95), rot=(0, 0, fa), mat_id=P.MAT_PRIMARY, bevel=0.018)
    # 4 X-wing canted white radiator wings + flush-mounted nav beacons
    for sx in (-1, 1):
        for sy in (-1, 1):
            sb.radiator_wing((sx * 2.15, sy * 0.92, 1.85), side=sx, span=3.85, chord=1.78, panels=5 if lo else 6, tilt_x=0.05, sweep_z=0.40)
            if sy > 0:
                sb.beacon((sx * 2.02, 0.48, -3.12), r=0.05, rgb=(1.0, 0.16, 0.14) if sx < 0 else (0.14, 0.95, 0.38))

    # Aft thrust frame + 3 symmetric triangular RS-25 bells + radial manifold pipes
    sb.ring_frame_z((0, 0, 5.95), 0.92, 2.28, 0.32, segs=24 if lo else 48, mat_id=P.MAT_ALLOY, bevel=0.02)
    sb.cyl_z((0, 0, 6.26), 2.28, 2.16, 0.34, segs=24 if lo else 48, mat_id=P.MAT_TPS_TILE, bevel=0.02, smooth=True)
    for k in range(3):
        a = -math.pi * 0.5 + k * 2.0 * math.pi / 3.0
        sb.cyl_between((0.35 * math.cos(a), 0.35 * math.sin(a), 6.44), (1.42 * math.cos(a), 1.42 * math.sin(a), 6.44), 0.045, segs=6, mat_id=P.MAT_ALLOY)
    for sx in (-1, 1):
        sb.rcs_quad((sx * 2.38, 0.0, 5.55), side_sign=sx, scale=0.92)
    engines = [[-1.34, -0.58, 8.75], [1.34, -0.58, 8.75], [0.0, 1.08, 8.75]]
    for ex, ey, ez in engines:
        sb.engine_bell((ex, ey, ez), r_exit=0.84, length=2.25, r_throat=0.25, ribs=ribs, bands=4, segs=bell_segs, thrust_z=6.42)
    return sb, engines, 0.84


def build_mobula(lo=False):
    """Heavy wide-span radiator cruiser (~62 m real scale, 18.2 units long)."""
    sb = P.ShipBuilder("mobula")
    segs = 20 if lo else 32
    bell_segs = 18 if lo else 28
    ribs = 12 if lo else 18

    # Flat beveled lifting-body command nose + TPS belly shield
    sb.docking_collar_z((0, 0.18, -8.70), radius=0.58, depth=0.42, forward=True)
    nose_prof = [
        (0.68, -8.35), (1.15, -7.45), (1.72, -6.10), (2.25, -4.45), (2.48, -2.90)
    ]
    tbm = bmesh.new()
    nrings = []
    for r, z in nose_prof:
        nrings.append([tbm.verts.new((r * 1.18 * math.cos(2 * math.pi * i / segs), r * 0.56 * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)])
    for k in range(len(nrings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            tbm.faces.new((nrings[k][i], nrings[k][j], nrings[k + 1][j], nrings[k + 1][i]))
    tbm.faces.new(list(reversed(nrings[0])))
    tbm.faces.new(nrings[-1])
    sb._add_temp_bm(tbm, P.MAT_PRIMARY, smooth=True)
    # Blended windward ceramic TPS belly strictly aft of curved nose chin (ZERO shark-mouth wedge!)
    sb.box((0, -0.66, -3.05), (2.05, 0.16, 4.95), mat_id=P.MAT_TPS_TILE, bevel=0.05)
    sb.viewport_cluster((0, 0.98, -6.08), (0, 0.90, -0.44), rows=1, cols=5, pane_w=0.24, pane_h=0.16, gap=0.055, frame_depth=0.08)
    sb.crew_hatch((2.28, 0.18, -3.85), normal_dir=(1, 0, 0), w=0.44, h=0.56)

    # Central heavy spine + truss booms + dihedral manta radiator wings + faired outboard engine nacelles
    sb.cyl_z((0, 0, -0.35), 1.65, 1.52, 5.40, segs=segs, mat_id=P.MAT_PRIMARY, bevel=0.03, smooth=True)
    sb.truss_box_z(-2.90, 3.25, x_half=1.42, y_half=0.88, bays=5, chord_r=0.072, brace_r=0.042, gussets=not lo)
    for sx in (-1, 1):
        # Swept radiator wings with dihedral tilt so silhouette clearly reads from profile & front/rear 3/4!
        sb.radiator_wing((sx * 1.95, 0.08, 0.55), side=sx, span=5.95, chord=3.15, panels=7 if lo else 9, tilt_x=0.16, sweep_z=1.45)
        # Tapered leading-edge wing strake fairing (blends nose cleanly into wing root!)
        sb.box((sx * 2.42, 0.02, -0.65), (1.75, 0.42, 4.40), rot=(0, -sx * 0.14, 0), mat_id=P.MAT_PRIMARY, bevel=0.06)
        # Flush leading-edge structural spar hugging wing leading edge
        sb.cyl_between((sx * 2.45, 0.08, -1.05), (sx * 8.50, 0.20, 0.52), 0.17, 0.12, segs=10, mat_id=P.MAT_ALLOY, smooth=False)
        sb.cyl_between((sx * 2.45, 0.04, 1.95), (sx * 8.50, 0.16, 3.30), 0.13, 0.09, segs=8, mat_id=P.MAT_ALLOY, smooth=False)
        # Outboard propellant pods encased inside sleek armored aerospace nacelle cowls (no bare soup cans!)
        sb.cryo_tank((sx * 3.18, -0.05, 3.45), radius=0.86, cyl_len=3.20, mat_tank=P.MAT_MLI, rgb=(0.86, 0.66, 0.30), bands=4)
        sb.cyl_z((sx * 3.18, -0.05, 3.45), 0.96, 1.02, 2.35, segs=20 if lo else 32, mat_id=P.MAT_PRIMARY, bevel=0.03, smooth=True)
        sb.ring_frame_z((sx * 3.18, -0.05, 2.28), 0.84, 1.04, 0.16, segs=20 if lo else 32, mat_id=P.MAT_ALLOY, bevel=0.01)
        sb.ring_frame_z((sx * 3.18, -0.05, 4.62), 0.84, 1.08, 0.16, segs=20 if lo else 32, mat_id=P.MAT_ALLOY, bevel=0.01)
        # Cylindrical beveled engine nacelle bulkhead capping each outboard tank
        sb.cyl_z((sx * 3.18, -0.05, 6.26), 1.08, 0.98, 0.44, segs=22 if lo else 36, mat_id=P.MAT_TPS_TILE, bevel=0.025, smooth=True)
        sb.ring_frame_z((sx * 3.18, -0.05, 6.44), 0.52, 1.00, 0.14, segs=22 if lo else 36, mat_id=P.MAT_ALLOY, bevel=0.01)
        # Heavy sculpted structural wing-root bridge joining outboard nacelle to central hub
        sb.box((sx * 2.05, 0.04, 5.65), (2.25, 0.72, 1.18), mat_id=P.MAT_DARK, bevel=0.04)
        sb.cyl_between((sx * 1.45, 0.30, 6.18), (sx * 3.18, -0.05, 6.18), 0.30, 0.25, segs=10, mat_id=P.MAT_ALLOY, smooth=False)
        sb.cyl_between((sx * 1.45, -0.25, 6.18), (sx * 3.18, -0.05, 6.18), 0.24, 0.19, segs=8, mat_id=P.MAT_DARK, smooth=False)
        sb.rcs_quad((sx * 8.20, 0.16, 1.85), side_sign=sx, scale=0.85)
        sb.beacon((sx * 8.55, 0.28, 1.85), r=0.06, rgb=(1.0, 0.16, 0.14) if sx < 0 else (0.14, 0.95, 0.38))
    sb.dish_antenna((0.0, 1.62, -1.65), radius=1.12, tilt_x=0.35, yaw_y=0.0)

    # Exposed central aft cryo tanks + central smooth thrust hub + 3 wide-spaced RS-25 bells
    for sx in (-1, 1):
        sb.cryo_tank((sx * 1.05, 0.35, 4.45), radius=0.82, cyl_len=2.20, mat_tank=P.MAT_MLI, rgb=(0.88, 0.70, 0.32), bands=3)
    sb.cyl_z((0, 0.12, 6.18), 1.48, 1.32, 0.44, segs=24 if lo else 40, mat_id=P.MAT_TPS_TILE, bevel=0.025, smooth=True)
    sb.ring_frame_z((0, 0.12, 6.38), 0.62, 1.34, 0.14, segs=24 if lo else 40, mat_id=P.MAT_ALLOY, bevel=0.01)
    engines = [[-3.18, -0.05, 8.85], [3.18, -0.05, 8.85], [0.0, 0.12, 8.65]]
    for ex, ey, ez in engines:
        sb.engine_bell((ex, ey, ez), r_exit=0.86, length=2.35, r_throat=0.26, ribs=ribs, bands=4, segs=bell_segs, thrust_z=6.44)
    return sb, engines, 0.86


def build_elytra(lo=False):
    """Hard-surface lifting-body orbital shuttle (~38 m real scale, 16.5 units long)."""
    sb = P.ShipBuilder("elytra")
    segs = 20 if lo else 32
    bell_segs = 22 if lo else 34
    ribs = 14 if lo else 24

    # Sleek lifting-body fuselage sections (beveled flat belly, rounded upper deck)
    body_rows = [
        (0.32, 0.28, -8.10), (0.86, 0.66, -7.15), (1.38, 0.96, -5.55),
        (1.78, 1.18, -3.45), (1.96, 1.24, -0.50), (1.98, 1.22, 3.15),
        (1.86, 1.14, 5.15),
    ]
    tbm = bmesh.new()
    rings = []
    for rx, ry, z in body_rows:
        rv = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            # Flatten bottom slightly for lifting-body ceramic TPS belly
            y = sa * ry if sa >= 0 else sa * ry * 0.62
            rv.append(tbm.verts.new((ca * rx, y, z)))
        rings.append(rv)
    for k in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            tbm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    tbm.faces.new(list(reversed(rings[0])))
    tbm.faces.new(rings[-1])
    sb._add_temp_bm(tbm, P.MAT_PRIMARY, smooth=True)

    # Integrated sleek carbon TPS nose cone cap (no protruding clown sphere!)
    nose_prof = [(0.08, -8.35), (0.34, -8.08), (0.60, -7.65), (0.86, -7.12)]
    sb.lathe_z(nose_prof, segs=segs, mat_id=P.MAT_TPS_TILE, smooth=True)
    sb.box((0, -0.68, -0.95), (2.58, 0.16, 10.60), mat_id=P.MAT_TPS_TILE, bevel=0.06)

    # Sleek tapered lifting-body cockpit canopy blending smoothly into dorsal spine
    can_pts = [
        (0.55, 0.20, -6.30, 0.55), (0.84, 0.38, -5.35, 0.90),
        (0.88, 0.44, -4.15, 1.18), (0.76, 0.22, -2.65, 1.16),
    ]
    tbm_c = bmesh.new()
    c_rings = []
    for hw, hh, z, yb in can_pts:
        c_rings.append([
            tbm_c.verts.new((-hw, yb, z)),
            tbm_c.verts.new((-hw * 0.72, yb + hh, z)),
            tbm_c.verts.new(( hw * 0.72, yb + hh, z)),
            tbm_c.verts.new(( hw, yb, z)),
        ])
    for k in range(len(c_rings) - 1):
        for i in range(4):
            j = (i + 1) % 4
            tbm_c.faces.new((c_rings[k][i], c_rings[k][j], c_rings[k + 1][j], c_rings[k + 1][i]))
    tbm_c.faces.new(list(reversed(c_rings[0])))
    tbm_c.faces.new(c_rings[-1])
    sb._add_temp_bm(tbm_c, P.MAT_PRIMARY, smooth=False, bevel_width=0.04)
    # Proud glazed flight-deck armored windshield band clearly visible outside canopy slope
    sb.viewport_cluster((0, 1.18, -5.78), (0, 0.62, -0.78), rows=1, cols=4, pane_w=0.22, pane_h=0.16, gap=0.045, frame_depth=0.09)
    for sx in (-1, 1):
        sb.viewport_cluster((sx * 0.76, 1.14, -5.22), (sx * 0.80, 0.54, -0.28), rows=1, cols=2, pane_w=0.20, pane_h=0.15, gap=0.04, frame_depth=0.085)

    # Flush curved dorsal payload bay doors + recessed TOP-facing (+Y) docking airlock ring
    for sx in (-1, 1):
        sb.box((sx * 0.62, 1.12, 0.85), (1.18, 0.12, 5.75), rot=(0, 0, -sx * 0.22), mat_id=P.MAT_RADIATOR, bevel=0.015)
        sb.cyl_between((sx * 1.18, 0.98, -1.95), (sx * 1.18, 0.98, 3.65), 0.048, segs=8, mat_id=P.MAT_ALLOY, smooth=False)
    # Horizontal top-facing (+Y) recessed docking collar
    tbm_d = bmesh.new()
    bmesh.ops.create_cone(tbm_d, cap_ends=True, segments=20, radius1=0.48, radius2=0.44, depth=0.24)
    sb._add_temp_bm(tbm_d, P.MAT_ALLOY, smooth=False, matrix=Matrix.Translation((0, 1.32, -2.55)) @ Matrix.Rotation(math.pi * 0.5, 4, "X"))
    tbm_h = bmesh.new()
    bmesh.ops.create_cone(tbm_h, cap_ends=True, segments=16, radius1=0.34, radius2=0.34, depth=0.08)
    sb._add_temp_bm(tbm_h, P.MAT_DARK, smooth=False, matrix=Matrix.Translation((0, 1.44, -2.55)) @ Matrix.Rotation(math.pi * 0.5, 4, "X"))
    sb.crew_hatch((1.62, 0.28, -3.55), normal_dir=(1, 0, 0), w=0.38, h=0.52)

    # Stubby swept delta wings with leading-edge carbon TPS & tapered trapezoidal canted fins
    for sx in (-1, 1):
        pts_w = [
            (sx * 1.65, -0.45, -2.40), (sx * 4.55, -0.38, 3.35),
            (sx * 4.55, -0.38, 5.15), (sx * 1.72, -0.45, 5.15),
        ]
        tbm_w = bmesh.new()
        top = [tbm_w.verts.new((x, y + 0.16, z)) for x, y, z in pts_w]
        bot = [tbm_w.verts.new((x, y - 0.12, z)) for x, y, z in pts_w]
        tbm_w.faces.new(top)
        tbm_w.faces.new(list(reversed(bot)))
        for i in range(4):
            j = (i + 1) % 4
            tbm_w.faces.new((top[i], top[j], bot[j], bot[i]))
        sb._add_temp_bm(tbm_w, P.MAT_PRIMARY, smooth=False, bevel_width=0.03)
        sb.cyl_between((sx * 1.72, -0.44, -2.45), (sx * 4.58, -0.36, 3.38), 0.15, 0.11, segs=8, mat_id=P.MAT_TPS_TILE, smooth=True)
        sb.box((sx * 3.12, -0.36, 4.92), (2.70, 0.18, 0.56), mat_id=P.MAT_DARK, bevel=0.015)
        # Swept tapered trapezoidal vertical stabilizer fin (real airfoil silhouette, not a thick plank!)
        f_pts = [
            (sx * 4.18, -0.28, 2.85),
            (sx * 4.78, 1.78, 4.15),
            (sx * 4.78, 1.78, 5.20),
            (sx * 4.18, -0.28, 5.15),
        ]
        tbm_f = bmesh.new()
        fL = [tbm_f.verts.new((x - 0.08, y, z)) for x, y, z in f_pts]
        fR = [tbm_f.verts.new((x + 0.08, y, z)) for x, y, z in f_pts]
        tbm_f.faces.new(fL)
        tbm_f.faces.new(list(reversed(fR)))
        for i in range(4):
            j = (i + 1) % 4
            tbm_f.faces.new((fL[i], fL[j], fR[j], fR[i]))
        sb._add_temp_bm(tbm_f, P.MAT_PRIMARY, smooth=False, bevel_width=0.02)
        sb.cyl_between((sx * 4.18, -0.28, 2.85), (sx * 4.78, 1.78, 4.15), 0.09, 0.06, segs=6, mat_id=P.MAT_TPS_TILE, smooth=True)
        sb.beacon((sx * 4.78, 1.82, 4.65), r=0.055, rgb=(1.0, 0.16, 0.14) if sx < 0 else (0.14, 0.95, 0.38))
        # Nose & aft RCS pods
        sb.rcs_quad((sx * 0.95, 0.08, -6.55), side_sign=sx, scale=0.68)
        sb.rcs_quad((sx * 1.98, 0.35, 4.55), side_sign=sx, scale=0.82)
        # Twin small OMS pod fairings flanking main bell
        sb.cyl_z((sx * 1.28, 0.32, 5.25), 0.38, 0.32, 1.35, segs=12, mat_id=P.MAT_DARK, bevel=0.02)
        sb.engine_bell((sx * 1.28, 0.32, 6.28), r_exit=0.32, length=0.68, r_throat=0.12, ribs=8, bands=2, segs=14, thrust_z=5.65)

    # Heavy flattened lifting-body ceramic aft bulkhead matching fuselage EXACT cross-section (ZERO sewer lid!)
    tbm_b = bmesh.new()
    bh_rows = [(1.88, 1.16, 5.05), (1.76, 1.08, 5.45)]
    bh_rings = []
    for rx, ry, z in bh_rows:
        rv = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            y = sa * ry if sa >= 0 else sa * ry * 0.62
            rv.append(tbm_b.verts.new((ca * rx, y, z)))
        bh_rings.append(rv)
    for i in range(segs):
        j = (i + 1) % segs
        tbm_b.faces.new((bh_rings[0][i], bh_rings[0][j], bh_rings[1][j], bh_rings[1][i]))
    tbm_b.faces.new(list(reversed(bh_rings[0])))
    tbm_b.faces.new(bh_rings[1])
    sb._add_temp_bm(tbm_b, P.MAT_TPS_TILE, smooth=True)
    # Recessed mounting collar for main engine bell inside flattened bulkhead
    sb.ring_frame_z((0, 0.08, 5.48), 0.44, 0.86, 0.14, segs=24 if lo else 36, mat_id=P.MAT_ALLOY, bevel=0.01)
    engines = [[0.0, 0.08, 7.85]]
    sb.engine_bell((0.0, 0.08, 7.85), r_exit=1.08, length=2.50, r_throat=0.32, ribs=ribs, bands=5, segs=bell_segs, thrust_z=5.48)
    return sb, engines, 1.08


BUILDERS = {
    "pelagos": build_pelagos,
    "nautilus": build_nautilus,
    "mobula": build_mobula,
    "elytra": build_elytra,
}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def render_clay_8_angles(obj, ship_id, out_dir, res=720):
    """Render clean neutral studio clay turntable (8 angles + close-ups of engine, nose, truss/joint)."""
    out_dir.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.0

    # Neutral matte aerospace clay material (shows bevels, trusses, seams unmistakably!)
    mat = bpy.data.materials.new("Clay")
    if hasattr(mat, "node_tree") and mat.node_tree is None:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF") if mat.node_tree else None
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.64, 0.66, 0.69, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.56
        bsdf.inputs["Metallic"].default_value = 0.08
    obj.data.materials.clear()
    obj.data.materials.append(mat)

    # Dark neutral studio backdrop
    world = bpy.data.worlds.new("ClayWorld")
    scene.world = world
    if hasattr(world, "node_tree") and world.node_tree is None:
        world.use_nodes = True
    bg = world.node_tree.nodes.get("Background") if world.node_tree else None
    if bg:
        bg.inputs["Color"].default_value = (0.04, 0.045, 0.055, 1.0)
        bg.inputs["Strength"].default_value = 1.0

    # 3-point studio lighting: crisp warm key, cool fill, bright rim
    def add_sun(name, rot_deg, energy, color):
        ld = bpy.data.lights.new(name, type="SUN")
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        scene.collection.objects.link(lo)

    add_sun("Key", (48, 12, -38), 3.4, (1.0, 0.96, 0.90))
    add_sun("Fill", (-35, 0, 130), 0.95, (0.62, 0.78, 1.0))
    add_sun("Rim", (-62, 0, 165), 1.65, (0.85, 0.92, 1.0))

    # Measure bounding box in Blender world coords (we render in Y-up converted to Z-up for intuitive orbit)
    # Apply temporary rotation so Y-up model sits upright with nose along +Y in Blender viewport
    obj.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.view_layer.update()
    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lo_b = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi_b = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    ctr = (lo_b + hi_b) * 0.5
    rad = (hi_b - lo_b).length * 0.5

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.lens = 58.0  # long telephoto lens for crisp aerospace proportions
    cam = bpy.data.objects.new("Cam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def look(pos, target, lens=58.0):
        cam_d.lens = lens
        cam.location = Vector(pos)
        direction = Vector(target) - Vector(pos)
        cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    # 8 turntable angles around ship (model bow -Z rotated +90X sits at +Y in Blender world!)
    # Azimuth 0 = looking from +Y (bow/front), 180 = looking from -Y (aft/engines)
    dist = rad * 2.55
    angles = [
        ("00-front-3q",   38,  20),
        ("01-starboard",  90,  12),
        ("02-rear-3q",   142,  18),
        ("03-aft",       180,  14),
        ("04-port-rear", 218,  18),
        ("05-port",      270,  12),
        ("06-port-front",322,  20),
        ("07-top-3q",     22,  68),
    ]
    rendered = []
    for label, az_d, el_d in angles:
        az = math.radians(az_d)
        el = math.radians(el_d)
        pos = ctr + Vector((
            dist * math.cos(el) * math.sin(az),
            dist * math.cos(el) * math.cos(az),
            dist * math.sin(el),
        ))
        look(pos, ctr, lens=58.0)
        fp = out_dir / f"clay-{ship_id}-{label}.png"
        scene.render.filepath = str(fp)
        bpy.ops.render.render(write_still=True)
        rendered.append(fp)

    # Extra macro clay shot into the engine bells (verify hollow deep throats!)
    look(ctr + Vector((2.6, -rad * 1.48, 1.4)), ctr + Vector((0, -rad * 0.65, 0)), lens=72.0)
    fp_eng = out_dir / f"clay-{ship_id}-zoom-engines.png"
    scene.render.filepath = str(fp_eng)
    bpy.ops.render.render(write_still=True)
    rendered.append(fp_eng)

    # Restore Y-up orientation
    obj.rotation_euler = (0, 0, 0)
    bpy.context.view_layer.update()
    print(f"CLAY_DONE {ship_id}: {len(rendered)} renders in {out_dir}")
    return rendered


def extract_bake_arrays(obj, uv_res=1024, ao_rays=20, seed=1):
    """Unwrap non-overlapping Smart UVs and bake object-space normal, AO, seam/heat, and roughness maps."""
    mesh = obj.data
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # Smart UV Project (non-overlapping, crisp per-island spacing)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.012, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Read polygon + loop data from evaluated mesh via bmesh for exact triangle + attribute control
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    mat_layer = bm.faces.layers.int.get("mat_id")
    rgb_layer = bm.faces.layers.float_color.get("tint_rgb")
    uv_layer = bm.loops.layers.uv.active
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method="BEAUTY", ngon_method="BEAUTY")
    bm.faces.ensure_lookup_table()

    # Build BVH for raytraced AO
    verts_list = [(v.co.x, v.co.y, v.co.z) for v in bm.verts]
    tris_list = [tuple(v.index for v in f.verts) for f in bm.faces]
    bvh = BVHTree.FromPolygons(verts_list, tris_list)

    # Split per-loop attributes cleanly so sharp edges & UV seams never smear
    n_tris = len(bm.faces)
    pos_arr = np.zeros((n_tris * 3, 3), dtype=np.float32)
    nrm_arr = np.zeros((n_tris * 3, 3), dtype=np.float32)
    uv_arr = np.zeros((n_tris * 3, 2), dtype=np.float32)
    col_arr = np.zeros((n_tris * 3, 4), dtype=np.float32)
    M_id = np.zeros(n_tris, dtype=np.int32)

    for fi, f in enumerate(bm.faces):
        mid = f[mat_layer] if mat_layer else 0
        rgb = f[rgb_layer] if rgb_layer else (1.0, 1.0, 1.0, 1.0)
        M_id[fi] = mid
        fn = f.normal
        for li, lp in enumerate(f.loops):
            vi = fi * 3 + li
            pos_arr[vi] = (lp.vert.co.x, lp.vert.co.y, lp.vert.co.z)
            if f.smooth:
                vn = lp.vert.normal
                # Blend only smoothly-connected vertex normal
                if vn.length > 1e-6 and vn.dot(fn) > 0.35:
                    nrm_arr[vi] = (vn.x, vn.y, vn.z)
                else:
                    nrm_arr[vi] = (fn.x, fn.y, fn.z)
            else:
                nrm_arr[vi] = (fn.x, fn.y, fn.z)
            uv = lp[uv_layer].uv
            uv_arr[vi] = (uv.x, uv.y)
            col_arr[vi] = (rgb[0], rgb[1], rgb[2], float(mid) / 255.0)
    bm.free()

    # Rasterize triangle positions, normals & material IDs into UV atlas for fast vectorized baking
    uv_pos = np.zeros((uv_res, uv_res, 3), dtype=np.float32)
    uv_nrm = np.zeros((uv_res, uv_res, 3), dtype=np.float32)
    uv_mid = np.full((uv_res, uv_res), -1, dtype=np.int16)
    covered = np.zeros((uv_res, uv_res), dtype=bool)

    for fi in range(n_tris):
        i0, i1, i2 = fi * 3, fi * 3 + 1, fi * 3 + 2
        u0, v0 = uv_arr[i0, 0] * (uv_res - 1), uv_arr[i0, 1] * (uv_res - 1)
        u1, v1 = uv_arr[i1, 0] * (uv_res - 1), uv_arr[i1, 1] * (uv_res - 1)
        u2, v2 = uv_arr[i2, 0] * (uv_res - 1), uv_arr[i2, 1] * (uv_res - 1)
        x0 = max(0, int(math.floor(min(u0, u1, u2))))
        x1 = min(uv_res - 1, int(math.ceil(max(u0, u1, u2))))
        y0 = max(0, int(math.floor(min(v0, v1, v2))))
        y1 = min(uv_res - 1, int(math.ceil(max(v0, v1, v2))))
        den = (v1 - v2) * (u0 - u2) + (u2 - u1) * (v0 - v2)
        if abs(den) < 1e-6 or x1 < x0 or y1 < y0:
            continue
        inv_den = 1.0 / den
        xs = np.arange(x0, x1 + 1, dtype=np.float32)[None, :]
        ys = np.arange(y0, y1 + 1, dtype=np.float32)[:, None]
        w0 = ((v1 - v2) * (xs - u2) + (u2 - u1) * (ys - v2)) * inv_den
        w1 = ((v2 - v0) * (xs - u2) + (u0 - u2) * (ys - v2)) * inv_den
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
        if not inside.any():
            continue
        sl_p = uv_pos[y0:y1 + 1, x0:x1 + 1]
        sl_n = uv_nrm[y0:y1 + 1, x0:x1 + 1]
        sl_m = uv_mid[y0:y1 + 1, x0:x1 + 1]
        sl_c = covered[y0:y1 + 1, x0:x1 + 1]
        p_val = w0[..., None] * pos_arr[i0] + w1[..., None] * pos_arr[i1] + w2[..., None] * pos_arr[i2]
        n_val = w0[..., None] * nrm_arr[i0] + w1[..., None] * nrm_arr[i1] + w2[..., None] * nrm_arr[i2]
        sl_p[inside] = p_val[inside]
        sl_n[inside] = n_val[inside]
        sl_m[inside] = M_id[fi]
        sl_c[inside] = True

    # Bake raytraced BVH AO + normal micro-detail + roughness/metal/heat maps
    rs, cs = np.nonzero(covered)
    nrm_len = np.linalg.norm(uv_nrm[rs, cs], axis=1, keepdims=True)
    uv_nrm[rs, cs] = uv_nrm[rs, cs] / np.maximum(nrm_len, 1e-6)

    ao_arr = np.ones((uv_res, uv_res), dtype=np.float32)
    heat_arr = np.zeros((uv_res, uv_res), dtype=np.float32)
    rough_arr = np.full((uv_res, uv_res), 0.34, dtype=np.float32)
    metal_arr = np.full((uv_res, uv_res), 0.65, dtype=np.float32)
    grain_arr = np.full((uv_res, uv_res), 0.5, dtype=np.float32)

    rng = np.random.default_rng(256 + seed)
    dirs = rng.normal(size=(ao_rays, 3)).astype(np.float32)
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    ao_dist = 1.65
    eps = 0.024

    # Subsample AO rays for speed if atlas is huge, then smooth
    step_ao = 1
    for idx in range(0, len(rs), step_ao):
        r, c = int(rs[idx]), int(cs[idx])
        p = uv_pos[r, c]
        nn = uv_nrm[r, c]
        orig = Vector((float(p[0] + nn[0] * eps), float(p[1] + nn[1] * eps), float(p[2] + nn[2] * eps)))
        hits = 0.0
        tot = 0.0
        for d in dirs:
            ct = float(d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2])
            if ct < 0:
                dx, dy, dz = -float(d[0]), -float(d[1]), -float(d[2])
                ct = -ct
            else:
                dx, dy, dz = float(d[0]), float(d[1]), float(d[2])
            tot += ct
            h = bvh.ray_cast(orig, Vector((dx, dy, dz)), ao_dist)
            if h[0] is not None:
                hits += ct * (1.0 - 0.62 * float(h[3]) / ao_dist)
        ao_arr[r, c] = max(0.16, min(1.0, 1.0 - 0.88 * hits / max(tot, 1e-6)))

    # Vectorized procedural hard-surface weathering, heat scorch, roughness & grain
    px = uv_pos[:, :, 0]
    py = uv_pos[:, :, 1]
    pz = uv_pos[:, :, 2]
    h_noise = np.sin(px * 19.7 + pz * 14.3) * np.cos(py * 23.1 - pz * 11.7) * 0.5 + 0.5
    p_noise = np.fract(np.sin(np.floor(px * 1.4) * 12.9898 + np.floor(pz * 0.9) * 78.233) * 43758.5453) if hasattr(np, "fract") else (
        np.mod(np.sin(np.floor(px * 1.4) * 12.9898 + np.floor(pz * 0.9) * 78.233) * 43758.5453, 1.0)
    )
    grain_arr[covered] = np.clip(0.32 + 0.42 * p_noise[covered] + 0.26 * h_noise[covered], 0.0, 1.0)

    # Heat scorch near engine bells (z > 5.4) and windward belly / nose
    aft_heat = np.clip((pz - 5.2) / 3.8, 0.0, 1.0) ** 1.4
    nose_heat = np.clip((-pz - 6.8) / 2.2, 0.0, 1.0) * 0.45 * np.clip(-uv_nrm[:, :, 1] + 0.35, 0.0, 1.0)
    heat_arr[covered] = np.clip(aft_heat[covered] + nose_heat[covered], 0.0, 1.0)

    # Material-class roughness / metalness base
    for mid, r_val, m_val in [
        (P.MAT_PRIMARY,  0.34, 0.62),
        (P.MAT_DARK,     0.58, 0.24),
        (P.MAT_ACCENT,   0.26, 0.82),
        (P.MAT_RADIATOR, 0.52, 0.08),
        (P.MAT_ALLOY,    0.29, 0.88),
        (P.MAT_TPS_TILE, 0.78, 0.05),
        (P.MAT_GLASS,    0.08, 0.92),
        (P.MAT_MLI,      0.32, 0.90),
        (P.MAT_THROAT,   0.88, 0.14),
        (P.MAT_BEACON,   0.18, 0.10),
    ]:
        sel = covered & (uv_mid == mid)
        rough_arr[sel] = np.clip(r_val + (grain_arr[sel] - 0.5) * 0.16 + heat_arr[sel] * 0.12, 0.05, 0.96)
        metal_arr[sel] = m_val

    nm_pack = np.clip(uv_nrm * 0.5 + 0.5, 0.0, 1.0)
    ao_pack = np.stack([ao_arr, np.clip(1.0 - heat_arr * 0.2, 0.0, 1.0), heat_arr], axis=-1)
    rm_pack = np.stack([rough_arr, metal_arr, grain_arr], axis=-1)

    # 4-pass island dilation so mipmapping never bleeds black borders
    mask = covered.copy()
    for _ in range(4):
        if mask.all():
            break
        grown = mask.copy()
        acc_n = np.zeros_like(nm_pack)
        acc_a = np.zeros_like(ao_pack)
        acc_r = np.zeros_like(rm_pack)
        cnt = np.zeros((uv_res, uv_res), dtype=np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sm = np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
            sn = np.roll(np.roll(nm_pack, dy, axis=0), dx, axis=1)
            sa = np.roll(np.roll(ao_pack, dy, axis=0), dx, axis=1)
            sr = np.roll(np.roll(rm_pack, dy, axis=0), dx, axis=1)
            if dy == -1: sm[-1, :] = False
            elif dy == 1: sm[0, :] = False
            if dx == -1: sm[:, -1] = False
            elif dx == 1: sm[:, 0] = False
            take = sm & (~mask)
            acc_n[take] += sn[take]
            acc_a[take] += sa[take]
            acc_r[take] += sr[take]
            cnt[take] += 1.0
        upd = cnt > 0
        nm_pack[upd] = acc_n[upd] / cnt[upd, None]
        ao_pack[upd] = acc_a[upd] / cnt[upd, None]
        rm_pack[upd] = acc_r[upd] / cnt[upd, None]
        grown[upd] = True
        mask = grown

    T_idx = np.arange(n_tris * 3, dtype=np.uint32).reshape(-1, 3)
    return pos_arr, nrm_arr, uv_arr, col_arr, T_idx, nm_pack, ao_pack, rm_pack


def save_webp(path, rgb, quality=86):
    h, w, _ = rgb.shape
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0.0, 1.0)
    img = bpy.data.images.new(name="tmp_bake", width=w, height=h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.ravel())
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = int(quality)
    scene.render.image_settings.color_mode = "RGB"
    img.save_render(filepath=str(path), scene=scene)
    bpy.data.images.remove(img)


def downsample2(img):
    return 0.25 * (img[0::2, 0::2] + img[1::2, 0::2] + img[0::2, 1::2] + img[1::2, 1::2])


def write_skm_hq(path, P, N, U, C, T_idx):
    """Write gzipped GLB (glTF 2.0) supporting Float32/Int16/Uint32 seamlessly for craft-models.js."""
    n = len(P)
    # Use Float32 position for crisp sub-millimeter bevel alignment (compresses extremely well under gzip)
    lo = P.min(0).astype(float).tolist()
    hi = P.max(0).astype(float).tolist()
    p_bytes = P.astype("<f4").tobytes()
    qn = np.zeros((n, 4), "i1")
    qn[:, :3] = np.round(np.clip(N, -1.0, 1.0) * 127)
    qu = np.round(np.clip(U, 0.0, 1.0) * 65535).astype("<u2")
    qc = np.round(np.clip(C, 0.0, 1.0) * 255).astype("u1")
    use_u32 = n >= 65536
    idx_arr = T_idx.astype("<u4" if use_u32 else "<u2").ravel()
    idx_bytes = idx_arr.tobytes()

    blobs = [p_bytes, qn.tobytes(), qu.tobytes(), qc.tobytes(), idx_bytes]
    strides = [12, 4, 4, 4, None]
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
        {"bufferView": 0, "componentType": 5126, "count": n, "type": "VEC3", "min": lo, "max": hi},
        {"bufferView": 1, "componentType": 5120, "normalized": True, "count": n, "type": "VEC3"},
        {"bufferView": 2, "componentType": 5123, "normalized": True, "count": n, "type": "VEC2"},
        {"bufferView": 3, "componentType": 5121, "normalized": True, "count": n, "type": "VEC4"},
        {"bufferView": 4, "componentType": 5125 if use_u32 else 5123, "count": len(idx_arr), "type": "SCALAR"},
    ]
    gltf = {
        "asset": {"version": "2.0", "generator": "skywardx-fleet-hq-5.3"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0}],
        "meshes": [{"primitives": [{
            "attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2, "COLOR_0": 3},
            "indices": 4,
            "mode": 4,
        }]}],
        "buffers": [{"byteLength": len(b)}],
        "bufferViews": views,
        "accessors": acc,
    }
    js = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    js += b" " * ((4 - len(js) % 4) % 4)
    glb = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(b))
    glb += struct.pack("<II", len(js), 0x4E4F534A) + js
    glb += struct.pack("<II", len(b), 0x004E4942) + b
    path.write_bytes(gzip.compress(glb, compresslevel=6))


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="comma-separated ship ids")
    ap.add_argument("--clay-only", action="store_true")
    ap.add_argument("--no-clay", action="store_true")
    ap.add_argument("--res", type=int, default=512, help="bake UV resolution (desktop)")
    ap.add_argument("--ao-rays", type=int, default=16)
    ap.add_argument("--clay-res", type=int, default=640)
    return ap.parse_args(argv)


def main():
    args = parse_args()
    OUT_FLEET.mkdir(parents=True, exist_ok=True)
    OUT_VERIFY.mkdir(parents=True, exist_ok=True)
    ids = [s.strip() for s in args.only.split(",") if s.strip()] or list(BUILDERS.keys())

    rig_path = OUT_FLEET / "rig.json"
    rigs = json.loads(rig_path.read_text("utf-8")) if rig_path.exists() else {}

    for sid in ids:
        t0 = time.time()
        clear_scene()
        sb, engines, nrad = BUILDERS[sid](lo=False)
        obj = sb.finalize_object(bpy.context.scene.collection)
        n_tris_raw = sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)
        print(f"BUILT {sid} desktop: {n_tris_raw} tris")

        # Always render 8-angle clay studio shots unless skipped
        if not args.no_clay:
            render_clay_8_angles(obj, sid, OUT_VERIFY, res=args.clay_res)
        if args.clay_only:
            continue

        # Bake desktop model + maps
        P_a, N_a, U_a, C_a, T_a, nm, ao, rm = extract_bake_arrays(obj, uv_res=args.res, ao_rays=args.ao_rays, seed=list(BUILDERS.keys()).index(sid) + 1)
        skm_hi = OUT_FLEET / f"{sid}.skm"
        write_skm_hq(skm_hi, P_a, N_a, U_a, C_a, T_a)
        save_webp(OUT_FLEET / f"{sid}-nm.webp", nm, quality=86)
        save_webp(OUT_FLEET / f"{sid}-ao.webp", ao, quality=84)
        save_webp(OUT_FLEET / f"{sid}-rm.webp", rm, quality=84)
        hi_bytes = sum((OUT_FLEET / f"{sid}{suf}").stat().st_size for suf in (".skm", "-nm.webp", "-ao.webp", "-rm.webp"))
        hi_tris = len(T_a)
        print(f"EXPORT {sid} desktop: {hi_tris} tris, {hi_bytes / 1e6:.2f} MB total")
        assert hi_tris < DESKTOP_TRI_LIMIT, f"{sid} desktop tris {hi_tris} >= {DESKTOP_TRI_LIMIT}"
        assert hi_bytes < DESKTOP_BYTE_LIMIT, f"{sid} desktop bytes {hi_bytes} >= {DESKTOP_BYTE_LIMIT}"

        # Build mobile LOD model + half-res baked maps
        clear_scene()
        sb_lo, _, _ = BUILDERS[sid](lo=True)
        obj_lo = sb_lo.finalize_object(bpy.context.scene.collection)
        lo_res = max(256, args.res // 2)
        P_l, N_l, U_l, C_l, T_l, nm_l, ao_l, rm_l = extract_bake_arrays(obj_lo, uv_res=lo_res, ao_rays=max(8, args.ao_rays // 2), seed=list(BUILDERS.keys()).index(sid) + 10)
        skm_lo = OUT_FLEET / f"{sid}-lo.skm"
        write_skm_hq(skm_lo, P_l, N_l, U_l, C_l, T_l)
        save_webp(OUT_FLEET / f"{sid}-nm-lo.webp", nm_l, quality=78)
        save_webp(OUT_FLEET / f"{sid}-ao-lo.webp", ao_l, quality=76)
        save_webp(OUT_FLEET / f"{sid}-rm-lo.webp", rm_l, quality=76)
        lo_bytes = sum((OUT_FLEET / f"{sid}{suf}").stat().st_size for suf in ("-lo.skm", "-nm-lo.webp", "-ao-lo.webp", "-rm-lo.webp"))
        lo_tris = len(T_l)
        print(f"EXPORT {sid} mobile:  {lo_tris} tris, {lo_bytes / 1e6:.2f} MB total ({time.time() - t0:.1f}s)")
        assert lo_tris < MOBILE_TRI_LIMIT, f"{sid} mobile tris {lo_tris} >= {MOBILE_TRI_LIMIT}"
        assert lo_bytes < MOBILE_BYTE_LIMIT, f"{sid} mobile bytes {lo_bytes} >= {MOBILE_BYTE_LIMIT}"

        rigs[sid] = {
            "hq": True,
            "engines": engines,
            "nozzleRadius": nrad,
            "triangles": hi_tris,
            "loTriangles": lo_tris,
            "mapRes": args.res,
            "loMapRes": lo_res,
            **({"omsEngines": [[-1.28, 0.32, 6.28], [1.28, 0.32, 6.28]], "omsRadius": 0.32} if sid == "elytra" else {}),
        }

    if not args.clay_only:
        rig_path.write_text(json.dumps(rigs, indent=2) + "\n", "utf-8")
        print(f"UPDATED {rig_path}")


if __name__ == "__main__":
    main()
