"""Run blender -b -t 2 -P tools/models/starflight/fleet.py from repo root.
One welded draw mesh per vessel. Y up, bow -Z. Model units normalised for the chase camera.
SKY-254 Gói E: Functional aerospace detail (staggered seams, docking airlock, optical sensors,
comms antennas, RCS thruster quads, ventral landing skids/gear bays, stepped nozzle interiors,
aft heat scorch), 8 material classes, plus parametric mobile -lo.skm builds.
Preserves exact engine coordinates & nozzleRadius in rig.json.
"""
import math, sys, json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / "tools/models/journey"))
from lib import lin, split_normals, occlusion, write_skm, ellipsoid, np
from ship import Mesh, loft, EMIT, LAMP, GLASS

METAL = 23   # bare refractory alloy (collars, antennas, RCS pods, nozzle ribs, heat-tinted aft)
TILE = 24    # matte dark ceramic/carbon heat-shield tiles (belly, gear bays, nozzle shrouds)

OUT = ROOT / "assets/starflight/fleet"
coal, jade, pearl, gold = [lin(*rgb) for rgb in [(43, 76, 93), (64, 146, 153), (203, 222, 203), (230, 166, 77)]]
alloy, soot = lin(176, 186, 198), lin(28, 30, 36)
frost, warm = lin(116, 219, 255), lin(255, 182, 93)
pi = math.pi


def shell(rows, paint, mat=0, sides=10, exponent=.57):
    a = np.arange(sides) * 2 * pi / sides
    def curve(f): return np.sign(f) * np.abs(f) ** exponent
    rings = np.array([np.stack([x + w * curve(np.cos(a)), y + h * curve(np.sin(a)), z + 0 * a], 1)
                      for z, x, y, w, h in rows])
    v, t, _, _ = loft(rings)
    model.add(v, t, paint, mat)


def ring(x, y, z, r, w, d, c, mat=0, count=24, start=0, end=2 * pi):
    arcs = np.linspace(start, end, count + 1)
    pts = np.array([[(x + (r + w * u) * math.cos(a), y + (r + w * u) * math.sin(a), z + d * v)
                     for u, v in [(-1, -.72), (-.75, -1), (.75, -1), (1, -.72), (1, .72), (.75, 1), (-.75, 1), (-1, .72)]]
                    for a in arcs])
    v, t, _, _ = loft(pts, caps=end - start < 2 * pi - .0001)
    model.add(v, t, c, mat)


def rcs_quad(x, y, z, side, scale=1.0, lo=False):
    """Attitude-control RCS thruster pod with 4 dark nozzle throats at functional lever arms."""
    s = scale
    sd = 6 if lo else 8
    shell([
        (z - .28 * s, x, y, .08 * s, .06 * s),
        (z - .10 * s, x + side * .06 * s, y, .14 * s, .10 * s),
        (z + .16 * s, x + side * .06 * s, y, .13 * s, .10 * s),
        (z + .30 * s, x, y, .07 * s, .05 * s),
    ], alloy, METAL, sd, .78)
    for dy, dz in ((.08, -.08), (-.08, -.08), (.0, .11)):
        model.add(*ellipsoid((x + side * .16 * s, y + dy * s, z + dz * s),
                             .032 * s, .032 * s, .032 * s, 5 if lo else 6, 3 if lo else 4), soot, TILE)


def docking_hatch(x, y, z, r=.42, lo=False):
    """Recessed dorsal docking airlock hatch with metallic collar ring & beacon lamps."""
    seg = 12 if lo else 18
    # Collar rotated into XZ plane (around Y axis)
    arcs = np.linspace(0, 2 * pi, seg + 1)
    pts = np.array([[(x + (r + .09 * u) * math.cos(a), y + .075 * v, z + (r + .09 * u) * math.sin(a))
                     for u, v in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
                    for a in arcs])
    v, t, _, _ = loft(pts, caps=False)
    model.add(v, t, alloy, METAL)
    # Recessed dark ceramic hatch disc inside collar
    model.add(*ellipsoid((x, y - .015, z), r * .88, .04, r * .88, seg, 3), soot, TILE)
    # Diagonal locking bar + twin amber docking beacons
    shell([(z - r * .6, x, y + .04, .05, .035), (z + r * .6, x, y + .04, .05, .035)], alloy, METAL, 6, .9)
    for dx in (-r * 1.15, r * 1.15):
        model.add(*ellipsoid((x + dx, y + .04, z), .045, .035, .045, 6, 3), warm, LAMP)


def sensor_antenna(x, y, z, side=1, height=.58, sweep=.42, lo=False):
    """Swept high-gain blade antenna & compact optical sensor blister."""
    sd = 6 if lo else 8
    shell([
        (z, x, y, .045, .035),
        (z + sweep * .45, x + side * .06, y + height * .55, .03, .025),
        (z + sweep, x + side * .10, y + height, .016, .014),
    ], alloy, METAL, sd, .9)
    model.add(*ellipsoid((x + side * .10, y + height, z + sweep), .06, .03, .06, 6, 3), alloy, METAL)
    model.add(*ellipsoid((x, y + .04, z - .18), .075, .055, .10, 6 if lo else 8, 4), lin(22, 62, 86), GLASS)


def gear_bay(z0, z1, x_off, y_base, w=.34, lo=False):
    """Ventral landing skid / recessed heat-tiled gear-bay doors & alloy actuator strut."""
    sd = 6 if lo else 8
    shell([
        (z0, x_off, y_base, w * .3, .04),
        (z0 + .45, x_off, y_base - .05, w, .07),
        (z1 - .45, x_off, y_base - .05, w, .07),
        (z1, x_off, y_base, w * .3, .04),
    ], soot, TILE, sd, .72)
    shell([
        (z0 + .5, x_off, y_base - .10, .06, .05),
        (z1 - .5, x_off, y_base - .10, .06, .05),
    ], alloy, METAL, sd, .85)


def drive(x, y, z, r, lo=False):
    """Detailed stepped engine nozzle interior: carbon/ceramic shroud (24), alloy bell lip & cooling
    ribs (23), inner plasma throat (21). Keeps exact engine socket coordinate [x, y, z]."""
    sd = 12 if lo else 16
    # Outer thermal shroud (matte dark carbon/ceramic heat shield)
    shell([(z + a * r, x, y, b * r, b * r) for a, b in [(-4.0, .60), (-2.0, 1.18), (-1.0, 1.08), (-.46, .88), (-.05, .90)]], soot, TILE, sd, 1)
    # Stepped bare refractory alloy cooling liner & bell lip ribs
    for j, (off, rad, mat, col) in enumerate([
        (.62, .99, TILE, soot),
        (.36, .95, METAL, alloy),
        (.12, .91, METAL, gold if not lo else alloy),
    ]):
        ring(x, y, z - r * off, r * rad, .08 * r, .048 * r, col, mat, sd)
    # Inner chamfered refractory throat lip
    ring(x, y, z - .07, r * .71, .085 * r, .048, alloy, METAL, sd)
    # Glowing plasma emitter core (uv.x == 21 required by nemo.test.mjs)
    ring(x, y, z - .11, r * .60, .06 * r, .035, frost, EMIT, sd)
    shell([(z - .18, x, y, r * .55, r * .55), (z - .02, x, y, r * .48, r * .48)], frost, EMIT, sd, 1)
    if not lo:
        engines.append([x, y, z])


def irregular_bands(profile, x_fn, y_fn, w_fn, h_fn, z_cuts, mat, col, lo=False):
    """Staggered irregular hull armor seam bevel bands along non-uniform Z stations."""
    zs_p = [r[0] for r in profile]
    sd = 8 if lo else 12
    for z in z_cuts:
        w = float(np.interp(z, zs_p, [r[1] for r in profile]))
        h = float(np.interp(z, zs_p, [r[2] for r in profile]))
        shell([
            (z - .06, x_fn(z, w, h), y_fn(z, w, h), w_fn(w) * 1.015, h_fn(h) * 1.015),
            (z + .06, x_fn(z, w, h), y_fn(z, w, h), w_fn(w) * 1.015, h_fn(h) * 1.015),
        ], col, mat, sd, .94)


def elytra(lo=False):
    # Paired elytra and two swept flukes — unmistakable silhouette preserved.
    profile = [(-8, .05), (-7.4, .48), (-6, 1.02), (-4, 1.45), (-1, 1.83), (2, 1.98), (5, 1.74), (7, 1.34)]
    prof3 = [(z, r, r * .84) for z, r in profile]
    shell([(z, 0, 0, r, r * .84) for z, r in profile], coal, 1, 20 if lo else 32, .94)
    # Matte ceramic/carbon belly heat shield tiles along keel
    shell([(z, 0, -r * .50, r * .68, r * .36) for z, r in profile[1:]], soot, TILE, 12 if lo else 18, .88)
    # Irregular staggered armor seam bevels along fuselage (non-uniform spacing!)
    irregular_bands(prof3, lambda z, w, h: 0, lambda z, w, h: r_interp(z, profile) * .04,
                    lambda w: w * 1.01, lambda h: h * 1.01,
                    [-5.1, -2.7, 0.4, 3.1, 5.2], METAL, alloy, lo=lo)
    # Dorsal docking hatch, forward optical sensor + comms blade, ventral gear bay
    docking_hatch(0, 1.56, 1.15, .44, lo=lo)
    sensor_antenna(0.28, 1.46, -1.75, 1, .62, .45, lo=lo)
    sensor_antenna(-0.34, 1.42, 2.95, -1, .48, .35, lo=lo)
    gear_bay(-2.2, 3.6, 0, -1.48, .44, lo=lo)
    for s in (-1, 1):
        shell([(z, s * r * .39, r * .19, r * .69, r * .74) for z, r in profile], pearl, 0, 16 if lo else 24, .97)
        shell([(z, s * r * 1.066, r * .12, r * .036, r * .065) for z, r in profile], gold, 2, 8 if lo else 10)
        # Functional RCS thruster quads at bow & stern lever arms
        rcs_quad(s * 1.02, 0.14, -5.65, s, .85, lo=lo)
        rcs_quad(s * 1.72, 0.18, 5.45, s, 1.05, lo=lo)
        # Staggered wing/elytra panel seams (irregular pitch)
        j_list = range(0, 10, 2) if lo else range(9)
        for j in j_list:
            z = -6.0 + [0, 0.9, 2.1, 3.0, 4.4, 5.3, 6.7, 7.9, 9.2][j]
            rows = []
            steps = 5 if lo else 7
            for i in range(steps):
                u = i / (steps - 1)
                a = u * 1.64
                d = z + u * u * 1.17
                r = np.interp(d, *zip(*profile))
                w = .014 + .062 * math.sin(pi * u)
                rows.append((d, s * r * (.39 + .69 * math.sin(a)), r * (.19 + .74 * math.cos(a)), w, w))
            shell(rows, jade, 1, 6 if lo else 8)
        # Swept aft flukes with tip nav lamps
        shell([(1, s * 1.66, .0, .09, .19), (4, s * 2, -.19, .86, .21), (6.6, s * 2.65, .04, .62, .1),
               (7.15, s * 3.21, .33, .06, .04)], jade, 1, 10 if lo else 14, .96)
        model.add(*ellipsoid((s * 3.16, .34, 7.05), .06, .05, .08, 6, 3), warm if s < 0 else frost, LAMP)
    model.add(*ellipsoid((0, 1.13, -4.2), .73, .56, 1.63, 18 if lo else 24, 10 if lo else 12), lin(23, 67, 82), GLASS)
    drive(0, 0, 7.75, 1.16, lo=lo)


def r_interp(z, profile):
    return float(np.interp(z, *zip(*profile)))


def cruiser(index, lo=False):
    span = [2.1, 4.2, 2.52][index]
    profile = [(-11, .07, .09), (-10, .46, .38), (-8, 1.16, .72), (-5, 1.75, 1.13),
               (-2, 2.04, 1.56), (0, 2.18, 1.72), (2, 2.23, 1.76), (4, 2.05, 1.57), (6, 1.62, 1.18), (8, .94, .75)]
    zs, ws, hs = zip(*profile)
    # Segment budgets carefully tuned so Pelagos stays cleanly < 30,000 tris with all aerospace detail!
    f_seg = (16 if index == 2 else 18) if lo else (24 if index == 2 else 30)
    shell([(z, 0, 0, w, h) for z, w, h in profile], pearl, 0, f_seg, .98)
    # Belly carbon/ceramic heat-shield tiles
    shell([(z, 0, -.46 * h, w * .89, h * .73) for z, w, h in profile], soot, TILE, 12 if lo else 18, .96)
    shell([(-8.7, 0, .63, .04, .07), (-6, 0, 1.01, .83, .39), (-4, 0, 1.23, .67, .32), (-1.76, 0, 1.37, .04, .06)], coal, 1, 12 if lo else 16, .97)
    model.add(*ellipsoid((0, 1.11, -5.22), .58, .38, 1.46, 14 if lo else 20, 8 if lo else 10), lin(26, 60, 84), GLASS)

    # Irregular staggered armor seam bevels along fuselage
    cuts = [-6.8, -3.5, 0.2, 2.9, 5.4] if not lo else [-6.8, 0.2, 5.4]
    irregular_bands(profile, lambda z, w, h: 0, lambda z, w, h: 0,
                    lambda w: w, lambda h: h, cuts, METAL, alloy, lo=lo)
    # Dorsal docking hatch, forward sensor blisters, high-gain comms antenna, ventral gear bays
    docking_hatch(0, 1.78, 1.45, .52, lo=lo)
    sensor_antenna(0.55, 1.48, -2.35, 1, .68, .50, lo=lo)
    if not lo:
        sensor_antenna(-0.55, 1.44, 3.85, -1, .52, .38, lo=lo)
    gear_bay(-3.2, 4.4, -0.82, -1.62, .38, lo=lo)
    gear_bay(-3.2, 4.4, 0.82, -1.62, .38, lo=lo)

    for s in (-1, 1):
        # Bow & stern RCS quads at real lever arms
        rcs_quad(s * 1.18, 0.14, -7.85, s, .95, lo=lo)
        rcs_quad(s * (span + .95), 0.12, 6.2, s, 1.1, lo=lo)

        for j in range(0, 12, 2 if lo else 1):
            z = -6.5 + .39 * j
            model.add(*ellipsoid((s * .69, 1.04 + .097 * (z + 6.5), z), .048, .046, .12, 6, 3), warm, LAMP)

        # Swept diminishing scales joining spine to outer mantle
        scale_step = 2 if lo else 1
        scale_count = 10 if index == 2 else 12
        for j in range(0, scale_count, scale_step):
            z = -9.4 + j * (14.2 / scale_count)
            rows = []
            k_steps = 5 if lo else 7
            for k in range(k_steps):
                u = k / (k_steps - 1)
                d = z + .77 * u + 1.24 * u * u
                w = np.interp(d, zs, ws)
                h = np.interp(d, zs, hs)
                a = .14 + u * 1.89
                r = .018 + math.sin(pi * u) ** .8
                rows.append((d, s * (w + .04) * math.sin(a), h * math.cos(a), .24 * r + .014, .16 * r + .014))
            shell(rows, pearl if j % 4 else jade, 0, 6 if lo else 8, .9)
            if not lo:
                x = rows[-2]
                model.add(*ellipsoid((x[1] + s * .16, x[2], x[0]), .057, .061, .17, 6, 3), warm, LAMP)

        shell([(z, s * w * .987, -h * .26, w * .065, h * .064) for z, w, h in profile], gold, 2, 6 if lo else 8)
        shell([(-8, s * .8, 0, .035, .05), (-5, s * span * .64, -.19, span * .44, .41),
               (1, s * span * .67, -.38, span * .54, .65), (6.2, s * span * .71, -.23, span * .45, .4),
               (7.4, s * span, 0, .1, .19)], coal, 1, 10 if lo else 14, .94)
        # Outer engine nacelles (thermal carbon cowlings near aft)
        shell([(-7, s * span * .61, 0, .05, .09), (-3, s * span, .05, .68, .58),
               (.5, s * span, .16, .99, .96), (4, s * span, .17, 1.03, 1.12),
               (7, s * span, .02, .92, .96), (8.1, s * span, 0, .82, .82)], jade, 1, 14 if lo else 20, .98)

        fin_step = 2 if lo else 1
        for j in range(0, 7, fin_step):
            z = -3.6 + j * 1.31
            shell([(z, s * span, .61, .05, .06), (z + .9, s * (span + .23), .73, .79, .38),
                   (z + 2.26, s * (span + .66), .54, .47, .32), (z + 2.74, s * (span + .91), .3, .03, .04)],
                  pearl if j != 2 else gold, 0 if j != 2 else 2, 8 if lo else 12, .96)
            if not lo:
                for k in range(2):
                    model.add(*ellipsoid((s * (span + .92), .39, z + .45 * k + .65), .09, .046, .089, 6, 3), frost, LAMP)

        drive(s * span, 0, 9, .84, lo=lo)

        if index == 0:  # Nautilus
            for j in range(0, 5, 2 if lo else 1):
                z = j * 1.6 - 5
                shell([(z, s * 1.55, .05, .24, .27), (z + 1.2, s * 2.88, .21, 1.18, .62),
                       (z + 2.65, s * 3.69, .78, .64, .29), (z + 3.4, s * 3.74, 1.14, .12, .05)],
                      jade if j % 2 else pearl, 0, 10 if lo else 14, .97)
        elif index == 1:  # Mobula
            for j in range(0, 6, 2 if lo else 1):
                z = -5 + 1.34 * j
                shell([(z, s * 1.25, .42, .32, .49), (z + 1, s * 3.6, .15, 1.93, .36),
                       (z + 3.15, s * 6.4, .85, .94, .29), (z + 4.14, s * (7.6 - .15 * j), 1.91, .06, .06)],
                      gold if j == 1 else pearl, 2 if j == 1 else 0, 10 if lo else 14, .96)
        else:  # Pelagos inner engines
            drive(s * 1.1, -.51, 8.35, .84, lo=lo)

    if index == 2:
        # Pelagos dual signature hoops — smoother bevelled cross-section + matte mounting collars
        # (no exposed cyan slit through the junction), kept cleanly < 30,000 tris.
        hoop_seg = 36 if lo else 60
        vane_count = 10 if lo else 14
        for z, r in [(-3.9, 3.49), (4.56, 4.16)]:
            ring(0, 0, z, r, .18, .30, jade, 1, hoop_seg)
            # Subtle recessed accent groove (not an unsealed bright cyan slit cutting the hull!)
            ring(0, 0, z + .24, r + .14, .022, .018, frost, LAMP, hoop_seg)
            for j in range(vane_count):
                a = j * 2 * pi / vane_count
                points = []
                p_steps = 4 if lo else 5
                for k in range(p_steps):
                    u = k / (p_steps - 1)
                    angle = a + u * (2 * pi / vane_count)
                    w = .044 + .038 * math.sin(pi * u)
                    points.append([((r + .16 + w * math.cos(b)) * math.cos(angle),
                                    (r + .16 + w * math.cos(b)) * math.sin(angle),
                                    z + .34 * math.sin(b) * (.55 + 1.8 * w) + .24 * u - .12)
                                   for b in np.arange(6 if lo else 8) * (2 * pi / (6 if lo else 8))])
                v, t, _, _ = loft(np.array(points))
                model.add(v, t, pearl if j % 4 == 0 else jade, 0 if j % 4 == 0 else 1)
            for s in (-1, 1):
                # Dark matte ceramic mounting collar + refractory alloy pylon bracket at ring-hull junction
                shell([(z - .84, s * .7, 0, .09, .15), (z, s * 1.94, 0, r - 1.87, .36),
                       (z + .61, s * 1.23, 0, .31, .09)], alloy, METAL, 8 if lo else 10)
                shell([(z - .42, s * 2.02, 0, .32, .42), (z + .42, s * 2.02, 0, .32, .42)], soot, TILE, 8, .85)
    else:
        drive(0, -.28, 8.57, .84, lo=lo)


def build_variant(name, i, lo=False):
    global model, engines
    model, engines = Mesh(), []
    if name == "elytra":
        elytra(lo=lo)
    else:
        cruiser(i, lo=lo)
    P, N, C, U, T = split_normals(*model.data(), 39)
    # Bake cavity AO (faster ray count for mobile pass)
    ao = occlusion(P, N, T, 1.4, 8 if lo else 14, .76)
    # Subtle aft thermal-scorch / heat-bluing darkening near engine cowlings (z > 5.0)
    scorch = 1.0 - 0.34 * np.clip((P[:, 2] - 4.8) / 4.2, 0.0, 1.0)
    keep_bright = np.isin(U[:, 0], [EMIT, LAMP])
    C *= np.where(keep_bright, 1.0, np.maximum(.25, ao) * scorch)[:, None]
    out_file = OUT / (f"{name}-lo.skm" if lo else f"{name}.skm")
    write_skm(out_file, P, N, C, U, T)
    return len(P), len(T), engines, out_file.stat().st_size


rig = {}
for i, name in enumerate(["nautilus", "mobula", "pelagos", "elytra"]):
    vp, vt, eng, sz = build_variant(name, i, lo=False)
    lp, lt, _, lsz = build_variant(name, i, lo=True)
    rig[name] = dict(
        engines=eng,
        nozzleRadius=1.16 if i == 3 else .84,
        triangles=int(vt),
        loTriangles=int(lt),
    )
    print(f"{name:10s} hi={vt:5d}t({sz//1024:3d}KB, {vp:5d}v)  lo={lt:5d}t({lsz//1024:3d}KB, {lp:5d}v)  engines={len(eng)}", flush=True)
    assert vt < 30000, f"{name} exceeds 30,000 triangle limit: {vt}"
    assert vp < 65536 and lp < 65536, f"{name} exceeds uint16 vertex limit"

counts = {v["triangles"] for v in rig.values()}
assert len(counts) == 4, f"Expected 4 distinct triangle counts, got {rig}"
(OUT / "rig.json").write_text(json.dumps(rig, indent=2) + "\n", encoding="utf-8", newline="\n")
