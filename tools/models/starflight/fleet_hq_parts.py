"""SKY-256: Hard-surface aerospace engineering primitives for Blender 5.3.1 (bmesh).
Coordinates: Y-up, bow = -Z, tail = +Z, X = starboard (+)/port (-).
Material class IDs (stored in vertex color alpha as cid/255.0 so TEXCOORD_0 stays pure [0,1] UV):
  0 = primary hull armor (painted aerospace alloy / user-selectable material)
  1 = dark structural / bellows / thermal blanket core
  2 = accent anodized alloy (trim ribs, capture latches, handrails, stripes)
  3 = white Z-93 thermal radiator honeycomb panels
  4 = bare brushed refractory titanium/inconel alloy (nozzles, collars, struts, piping)
  5 = matte dark ceramic/carbon TPS heat-shield tiles
  6 = optical glass / recessed viewport panes
  7 = crinkled gold/copper MLI foil thermal blankets (tanks, avionics bays)
  8 = dark refractory engine throat interior (ALWAYS dark when idle — never a glowing disc!)
  9 = tiny navigation / docking beacon lamp (red/green/amber via RGB)
"""
import math
import bmesh
from mathutils import Matrix, Vector

MAT_PRIMARY   = 0
MAT_DARK      = 1
MAT_ACCENT    = 2
MAT_RADIATOR  = 3
MAT_ALLOY     = 4
MAT_TPS_TILE  = 5
MAT_GLASS     = 6
MAT_MLI       = 7
MAT_THROAT    = 8
MAT_BEACON    = 9


class ShipBuilder:
    """Collects tagged hard-surface bmesh parts into a single clean mesh per vessel."""

    def __init__(self, name="ship"):
        self.name = name
        self.bm = bmesh.new()
        self.mat_layer = self.bm.faces.layers.int.new("mat_id")
        self.rgb_layer = self.bm.faces.layers.float_color.new("tint_rgb")
        self.smooth_layer = self.bm.faces.layers.int.new("use_smooth")

    def _tag_faces(self, faces, mat_id, rgb=(1.0, 1.0, 1.0), smooth=False):
        r, g, b = rgb
        for f in faces:
            if not f.is_valid:
                continue
            f[self.mat_layer] = int(mat_id)
            f[self.rgb_layer] = (r, g, b, 1.0)
            f[self.smooth_layer] = 1 if smooth else 0
            f.smooth = bool(smooth)

    def _add_temp_bm(self, tbm, mat_id, rgb=(1.0, 1.0, 1.0), smooth=False, matrix=None, bevel_width=0.0, bevel_segs=1):
        if matrix is not None:
            bmesh.ops.transform(tbm, matrix=matrix, verts=tbm.verts)
        if bevel_width > 0.0:
            sharp = [e for e in tbm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(28)]
            if sharp:
                bmesh.ops.bevel(
                    tbm, geom=sharp, offset=bevel_width, segments=bevel_segs,
                    profile=0.5, affect="EDGES", clamp_overlap=True,
                )
        bmesh.ops.recalc_face_normals(tbm, faces=tbm.faces)
        # Copy into main bm
        vmap = {}
        for v in tbm.verts:
            vmap[v.index] = self.bm.verts.new(v.co)
        added = []
        for f in tbm.faces:
            try:
                nf = self.bm.faces.new([vmap[v.index] for v in f.verts])
                added.append(nf)
            except ValueError:
                pass
        self._tag_faces(added, mat_id, rgb, smooth)
        tbm.free()
        return added

    def box(self, center, size, rot=(0.0, 0.0, 0.0), mat_id=MAT_PRIMARY, rgb=(1, 1, 1), bevel=0.018, bevel_segs=1, smooth=False):
        tbm = bmesh.new()
        bmesh.ops.create_cube(tbm, size=1.0)
        M = (
            Matrix.Translation(Vector(center))
            @ Matrix.Rotation(rot[2], 4, "Z")
            @ Matrix.Rotation(rot[1], 4, "Y")
            @ Matrix.Rotation(rot[0], 4, "X")
            @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        )
        return self._add_temp_bm(tbm, mat_id, rgb, smooth=smooth, matrix=M, bevel_width=bevel, bevel_segs=bevel_segs)

    def cyl_z(self, center, r1, r2, length, segs=24, mat_id=MAT_PRIMARY, rgb=(1, 1, 1), bevel=0.015, cap=True, smooth=True):
        """Cylinder/frustum aligned along Z axis (bow=-Z, tail=+Z). r1 at -Z, r2 at +Z."""
        tbm = bmesh.new()
        bmesh.ops.create_cone(
            tbm, cap_ends=cap, cap_tris=False, segments=segs,
            radius1=r1, radius2=r2, depth=length,
        )
        M = Matrix.Translation(Vector(center))
        return self._add_temp_bm(tbm, mat_id, rgb, smooth=smooth, matrix=M, bevel_width=bevel if cap else 0.0)

    def cyl_between(self, p0, p1, r0, r1=None, segs=10, mat_id=MAT_ALLOY, rgb=(1, 1, 1), cap=True, smooth=True):
        """Cylinder strut connecting exact 3D points p0 and p1."""
        v0 = Vector(p0)
        v1 = Vector(p1)
        d = v1 - v0
        L = d.length
        if L < 1e-5:
            return []
        if r1 is None:
            r1 = r0
        tbm = bmesh.new()
        bmesh.ops.create_cone(
            tbm, cap_ends=cap, cap_tris=False, segments=segs,
            radius1=r0, radius2=r1, depth=L,
        )
        mid = (v0 + v1) * 0.5
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        M = Matrix.Translation(mid) @ q.to_matrix().to_4x4()
        return self._add_temp_bm(tbm, mat_id, rgb, smooth=smooth, matrix=M)

    def sphere(self, center, radius, scale=(1, 1, 1), segs=16, rings=10, mat_id=MAT_ALLOY, rgb=(1, 1, 1), smooth=True):
        tbm = bmesh.new()
        bmesh.ops.create_uvsphere(tbm, u_segments=segs, v_segments=rings, radius=radius)
        M = Matrix.Translation(Vector(center)) @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        return self._add_temp_bm(tbm, mat_id, rgb, smooth=smooth, matrix=M)

    def lathe_z(self, profile, segs=32, center=(0, 0, 0), mat_id=MAT_PRIMARY, rgb=(1, 1, 1), closed_loop=False, smooth=True, cap_start=True, cap_end=True):
        """Revolve (r, z) profile around Z axis. Set closed_loop=True for hollow shells/rings."""
        tbm = bmesh.new()
        rings = []
        for r, z in profile:
            ring_v = []
            for i in range(segs):
                a = 2.0 * math.pi * i / segs
                ring_v.append(tbm.verts.new((r * math.cos(a), r * math.sin(a), z)))
            rings.append(ring_v)
        n_rings = len(rings)
        limit = n_rings if closed_loop else n_rings - 1
        for k in range(limit):
            rA = rings[k]
            rB = rings[(k + 1) % n_rings]
            for i in range(segs):
                j = (i + 1) % segs
                try:
                    tbm.faces.new((rA[i], rA[j], rB[j], rB[i]))
                except ValueError:
                    pass
        if not closed_loop:
            if cap_start and profile[0][0] > 1e-4:
                try:
                    tbm.faces.new(list(reversed(rings[0])))
                except ValueError:
                    pass
            if cap_end and profile[-1][0] > 1e-4:
                try:
                    tbm.faces.new(rings[-1])
                except ValueError:
                    pass
        M = Matrix.Translation(Vector(center))
        return self._add_temp_bm(tbm, mat_id, rgb, smooth=smooth, matrix=M)

    def ring_frame_z(self, center, r_inner, r_outer, thickness, segs=24, mat_id=MAT_ALLOY, rgb=(1, 1, 1), bevel=0.012, smooth=False):
        """Machined flanged structural ring around Z axis with chamfers."""
        cx, cy, cz = center
        hw = thickness * 0.5
        ch = min(bevel, hw * 0.35, (r_outer - r_inner) * 0.25)
        prof = [
            (r_inner + ch, -hw),
            (r_outer - ch, -hw),
            (r_outer, -hw + ch),
            (r_outer, hw - ch),
            (r_outer - ch, hw),
            (r_inner + ch, hw),
            (r_inner, hw - ch),
            (r_inner, -hw + ch),
        ]
        return self.lathe_z(prof, segs=segs, center=(cx, cy, cz), mat_id=mat_id, rgb=rgb, closed_loop=True, smooth=smooth)

    def bolt_ring_z(self, center, radius, count=16, bolt_r=0.032, bolt_h=0.045, mat_id=MAT_ALLOY, rgb=(0.82, 0.85, 0.88), axis_sign=1):
        """Hex/octagonal fastener bolt ring around Z face."""
        cx, cy, cz = center
        for i in range(count):
            a = 2.0 * math.pi * i / count
            x = cx + radius * math.cos(a)
            y = cy + radius * math.sin(a)
            self.cyl_z((x, y, cz + axis_sign * bolt_h * 0.5), bolt_r, bolt_r * 0.9, bolt_h, segs=6, mat_id=mat_id, rgb=rgb, bevel=0.0, smooth=False)

    def truss_box_z(self, z0, z1, x_half, y_half, bays=4, chord_r=0.072, brace_r=0.042, offset=(0.0, 0.0), mat_id=MAT_ALLOY, gussets=True):
        """ISS-style open rectangular truss spine along Z with diagonal cross-bracing & bulkhead frames."""
        ox, oy = offset
        corners = [
            (ox - x_half, oy - y_half),
            (ox + x_half, oy - y_half),
            (ox + x_half, oy + y_half),
            (ox - x_half, oy + y_half),
        ]
        # 4 main corner longerons
        for cx, cy in corners:
            self.cyl_between((cx, cy, z0), (cx, cy, z1), chord_r, segs=8, mat_id=mat_id, smooth=False)
        # Bays with frames & alternating diagonals on all 4 faces
        for b in range(bays + 1):
            za = z0 + (z1 - z0) * (b / bays)
            for i in range(4):
                c0 = corners[i]
                c1 = corners[(i + 1) % 4]
                self.cyl_between((c0[0], c0[1], za), (c1[0], c1[1], za), brace_r * 1.12, segs=6, mat_id=mat_id, smooth=False)
                if gussets:
                    self.box((c0[0], c0[1], za), (chord_r * 2.5, chord_r * 2.5, chord_r * 2.0), mat_id=MAT_ALLOY, bevel=0.01)
            if b < bays:
                zb = z0 + (z1 - z0) * ((b + 1) / bays)
                for i in range(4):
                    c0 = corners[i]
                    c1 = corners[(i + 1) % 4]
                    if (b + i) % 2 == 0:
                        self.cyl_between((c0[0], c0[1], za), (c1[0], c1[1], zb), brace_r, segs=6, mat_id=mat_id, smooth=False)
                    else:
                        self.cyl_between((c1[0], c1[1], za), (c0[0], c0[1], zb), brace_r, segs=6, mat_id=mat_id, smooth=False)

    def cryo_tank(self, center, radius, cyl_len, mat_tank=MAT_MLI, rgb=(0.92, 0.72, 0.34), bands=4, add_domes=True):
        """Cylindrical-with-hemispherical-dome cryogenic propellant tank + structural hoops + manifold flange."""
        cx, cy, cz = center
        hw = cyl_len * 0.5
        if add_domes:
            prof = []
            dome_steps = 6
            for i in range(dome_steps):
                th = -math.pi * 0.5 + (math.pi * 0.5) * (i / dome_steps)
                prof.append((max(0.015, radius * math.cos(th)), -hw + radius * 0.72 * math.sin(th)))
            prof.append((radius, -hw))
            prof.append((radius, hw))
            for i in range(1, dome_steps + 1):
                th = (math.pi * 0.5) * (i / dome_steps)
                prof.append((max(0.015, radius * math.cos(th)), hw + radius * 0.72 * math.sin(th)))
            self.lathe_z(prof, segs=22, center=center, mat_id=mat_tank, rgb=rgb, closed_loop=False, smooth=True)
        else:
            self.cyl_z(center, radius, radius, cyl_len, segs=22, mat_id=mat_tank, rgb=rgb, smooth=True)
        # Circumferential structural tension hoop bands
        for k in range(bands):
            z = cz - hw + cyl_len * ((k + 0.5) / bands)
            self.ring_frame_z((cx, cy, z), radius * 0.99, radius * 1.055, 0.095, segs=22, mat_id=MAT_ALLOY, rgb=(0.76, 0.79, 0.82), bevel=0.01, smooth=False)
        # Forward/aft polar mounting bosses
        for s in (-1, 1):
            pz = cz + s * (hw + radius * 0.70)
            self.cyl_z((cx, cy, pz), radius * 0.24, radius * 0.24, 0.16, segs=12, mat_id=MAT_ALLOY, bevel=0.01, smooth=False)

    def radiator_wing(self, root_pos, side, span=4.6, chord=2.6, panels=6, tilt_x=0.0, sweep_z=0.35, mat_panel=MAT_RADIATOR):
        """ISS HRS-inspired accordion-folded white Z-93 ammonia radiator wing with clean rear truss spine (zero clipping!)."""
        rx, ry, rz = root_pos
        # Rotary truss gimbal neck joint
        neck_len = 0.62
        self.cyl_between(root_pos, (rx + side * neck_len, ry, rz), 0.22, 0.19, segs=12, mat_id=MAT_ALLOY, smooth=False)
        self.ring_frame_z((rx + side * 0.20, ry, rz), 0.18, 0.34, 0.12, segs=14, mat_id=MAT_DARK, bevel=0.01)
        # Header manifold box
        bx = rx + side * (neck_len + 0.14)
        self.box((bx, ry, rz), (0.30, 0.36, chord * 0.80), mat_id=MAT_ALLOY, bevel=0.02)
        sx0 = bx + side * 0.12
        sx1 = bx + side * span
        # Clean dual-rail deployment mast positioned BELOW panels (never clips panel faces!)
        spine_y = -0.14
        for dz in (-0.16, 0.16):
            self.cyl_between((sx0, ry + spine_y, rz + dz), (sx1, ry + spine_y + math.sin(tilt_x) * span * 0.10, rz + sweep_z + dz), 0.036, segs=6, mat_id=MAT_ALLOY, smooth=False)
        # Individual accordion-pleated radiator panels separated by narrow dark hinge strips
        pw = span / panels
        panel_gap = 0.042
        for p in range(panels):
            t0 = p / panels
            t1 = (p + 1) / panels
            tm = 0.5 * (t0 + t1)
            px = sx0 + side * (tm * span)
            py = ry + math.sin(tilt_x) * (tm * span) * 0.10
            pz = rz + sweep_z * tm
            # Subtle crisp accordion pleat (+/- 5.5 deg) so panels catch sunlight with alternating value
            pleat = math.radians(5.5 if p % 2 == 0 else -5.5)
            p_chord = chord * (1.0 - 0.08 * tm)
            self.box(
                (px, py, pz),
                (pw - panel_gap, 0.052, p_chord),
                rot=(tilt_x, 0.0, pleat),
                mat_id=mat_panel,
                rgb=(0.94, 0.95, 0.96),
                bevel=0.008,
                smooth=False,
            )
            # Clean hinge bracket bar between panels (flush along gap)
            hx = sx0 + side * (t1 * span)
            hy = ry + math.sin(tilt_x) * (t1 * span) * 0.10
            hz = rz + sweep_z * t1
            self.box((hx, hy, hz), (0.040, 0.092, p_chord * 0.96), rot=(tilt_x, 0, 0), mat_id=MAT_DARK, bevel=0.005)
            # Embedded vertical standoff clips joining rear truss mast to each panel underside
            for dz in (-0.16, 0.16):
                self.cyl_between((px, py + spine_y, pz + dz), (px, py - 0.035, pz + dz), 0.022, segs=5, mat_id=MAT_ALLOY, smooth=False)
            # Scissor X-brace strictly inside the underside rail channel (y = spine_y)
            self.cyl_between((px - side * pw * 0.42, py + spine_y, pz - 0.15), (px + side * pw * 0.42, py + spine_y, pz + 0.15), 0.018, segs=5, mat_id=MAT_ALLOY, smooth=False)
            self.cyl_between((px - side * pw * 0.42, py + spine_y, pz + 0.15), (px + side * pw * 0.42, py + spine_y, pz - 0.15), 0.018, segs=5, mat_id=MAT_ALLOY, smooth=False)
        # Outer tension cap bar
        self.box((sx1, ry + math.sin(tilt_x) * span * 0.10, rz + sweep_z), (0.10, 0.14, chord * 0.92), rot=(tilt_x, 0, 0), mat_id=MAT_ALLOY, bevel=0.01)

    def engine_bell(self, exit_center, r_exit=0.86, length=2.25, r_throat=0.25, ribs=20, bands=4, segs=32, thrust_z=None, strut_anchors=None):
        """RS-25-inspired deep hollow regenerative-cooled parabolic engine bell.
        Single clean continuous manifold profile (steps=28) so interior shading has ZERO hard stepped bands!
        OPEN EXIT — interior throat is deeply recessed dark matte refractory alloy (NO flat cap, NO glowing disc!).
        """
        ex, ey, ez = exit_center
        z_throat = ez - length
        steps = 28
        outer = []
        inner = []
        for i in range(steps + 1):
            t = i / steps
            r_out = r_throat + (r_exit - r_throat) * (1.0 - (1.0 - t) ** 1.65)
            wall = 0.068 - 0.024 * t
            z_cur = z_throat + t * length
            outer.append((r_out, z_cur))
            inner.append((max(0.08, r_out - wall), z_cur))
        # Outer alloy shell curving smoothly into rounded exit lip
        lip_r_mid = 0.5 * (outer[-1][0] + inner[-1][0])
        prof_outer = outer + [(lip_r_mid, ez + 0.028), (inner[-1][0], ez - 0.015)]
        self.lathe_z(prof_outer, segs=segs, center=(ex, ey, 0.0), mat_id=MAT_ALLOY, rgb=(0.56, 0.54, 0.58), closed_loop=False, smooth=True, cap_start=True, cap_end=False)
        # Single clean high-res inner dark liner wall (reversed inward normals via closed end at throat only)
        in_liner = [(max(0.09, r - 0.008), z) for r, z in inner[1:]]
        self.lathe_z(in_liner, segs=segs, center=(ex, ey, 0.0), mat_id=MAT_THROAT, rgb=(0.04, 0.04, 0.05), closed_loop=False, smooth=True, cap_start=True, cap_end=False)
        # Recessed injector plate & subtle concentric rings deep at z_throat + 0.20
        self.cyl_z((ex, ey, z_throat + 0.20), r_throat * 0.90, r_throat * 0.90, 0.12, segs=22, mat_id=MAT_THROAT, rgb=(0.06, 0.055, 0.06), smooth=True)
        self.ring_frame_z((ex, ey, z_throat + 0.27), r_throat * 0.42, r_throat * 0.70, 0.042, segs=20, mat_id=MAT_ALLOY, rgb=(0.20, 0.18, 0.20))
        self.ring_frame_z((ex, ey, z_throat + 0.27), r_throat * 0.14, r_throat * 0.26, 0.036, segs=16, mat_id=MAT_ALLOY, rgb=(0.24, 0.21, 0.20))
        # Circumferential hoop hatbands (RS-25 stiffening bands)
        for k in range(bands):
            t = 0.22 + 0.68 * (k / max(1, bands - 1))
            r_band = r_throat + (r_exit - r_throat) * (1.0 - (1.0 - t) ** 1.65)
            z_band = z_throat + t * length
            self.ring_frame_z((ex, ey, z_band), r_band - 0.01, r_band + 0.048, 0.082, segs=segs, mat_id=MAT_ALLOY, rgb=(0.66, 0.62, 0.58), bevel=0.008, smooth=False)
        # Longitudinal regenerative cooling channel ribs on exterior bell
        for i in range(ribs):
            a = 2.0 * math.pi * i / ribs
            ca, sa = math.cos(a), math.sin(a)
            p_top = (ex + (r_throat + 0.04) * ca, ey + (r_throat + 0.04) * sa, z_throat + 0.12)
            r_mid = r_throat + (r_exit - r_throat) * (1.0 - 0.45 ** 1.65) + 0.025
            p_mid = (ex + r_mid * ca, ey + r_mid * sa, z_throat + 0.55 * length)
            p_bot = (ex + (r_exit + 0.022) * ca, ey + (r_exit + 0.022) * sa, ez - 0.05)
            self.cyl_between(p_top, p_mid, 0.018, 0.021, segs=5, mat_id=MAT_ALLOY, rgb=(0.48, 0.46, 0.50), smooth=False)
            self.cyl_between(p_mid, p_bot, 0.021, 0.022, segs=5, mat_id=MAT_ALLOY, rgb=(0.42, 0.40, 0.46), smooth=False)
        # Powerhead / turbopump neck & manifold collar at throat
        self.cyl_z((ex, ey, z_throat - 0.22), r_throat * 1.48, r_throat * 1.18, 0.48, segs=22, mat_id=MAT_DARK, bevel=0.015, smooth=True)
        self.ring_frame_z((ex, ey, z_throat + 0.02), r_throat * 1.05, r_throat * 1.62, 0.14, segs=22, mat_id=MAT_ALLOY, rgb=(0.72, 0.68, 0.60), bevel=0.01)
        # Wrapping turbopump exhaust pipe
        tp_pts = []
        for k in range(10):
            a = -0.6 + 2.4 * (k / 9)
            r_tp = r_throat * 1.72
            tp_pts.append((ex + r_tp * math.cos(a), ey + r_tp * math.sin(a), z_throat + 0.08 + 0.06 * k))
        for k in range(len(tp_pts) - 1):
            self.cyl_between(tp_pts[k], tp_pts[k + 1], 0.048, segs=6, mat_id=MAT_ALLOY, rgb=(0.78, 0.66, 0.54), smooth=True)
        # Diagonal hydraulic gimbal actuators connecting shoulder to thrust bulkhead
        if thrust_z is not None:
            for k in range(4):
                a = math.pi * 0.25 + k * math.pi * 0.5
                p_bell = (ex + (r_throat * 1.68) * math.cos(a), ey + (r_throat * 1.68) * math.sin(a), z_throat + 0.42)
                p_puck = (ex + (r_throat * 2.55) * math.cos(a), ey + (r_throat * 2.55) * math.sin(a), thrust_z)
                self.cyl_between(p_bell, p_puck, 0.036, segs=6, mat_id=MAT_ALLOY, smooth=False)

    def chamfered_torus_z(self, center, R_major=2.92, rx=0.58, ry=0.54, major_segs=32, mat_id=MAT_PRIMARY, rgb=(1, 1, 1)):
        """Continuous machined octagonal-cross-section habitat centrifuge ring around Z axis — zero macaroni seams!"""
        cx, cy, cz = center
        # Crisp beveled octagonal aerospace module cross section
        sec = [
            (-rx * 0.55, -ry),
            ( rx * 0.55, -ry),
            ( rx,        -ry * 0.55),
            ( rx,         ry * 0.55),
            ( rx * 0.55,  ry),
            (-rx * 0.55,  ry),
            (-rx,         ry * 0.55),
            (-rx,        -ry * 0.55),
        ]
        tbm = bmesh.new()
        rings = []
        for i in range(major_segs):
            a = 2.0 * math.pi * i / major_segs
            ca, sa = math.cos(a), math.sin(a)
            rv = []
            for dr, dz in sec:
                rr = R_major + dr
                rv.append(tbm.verts.new((cx + rr * ca, cy + rr * sa, cz + dz)))
            rings.append(rv)
        ns = len(sec)
        for i in range(major_segs):
            rA = rings[i]
            rB = rings[(i + 1) % major_segs]
            for j in range(ns):
                jn = (j + 1) % ns
                tbm.faces.new((rA[j], rA[jn], rB[jn], rB[j]))
        return self._add_temp_bm(tbm, mat_id, rgb, smooth=False)

    def docking_collar_z(self, center, radius=0.72, depth=0.45, forward=True, mat_id=MAT_ALLOY):
        """APAS/IDSS-inspired docking adapter ring with 3 capture petals & recessed dark hatch."""
        cx, cy, cz = center
        sgn = -1.0 if forward else 1.0
        self.cyl_z((cx, cy, cz), radius * 1.06, radius * 1.06, depth * 0.65, segs=24, mat_id=MAT_DARK, bevel=0.015, smooth=True)
        self.ring_frame_z((cx, cy, cz + sgn * depth * 0.36), radius * 0.72, radius * 1.12, 0.14, segs=24, mat_id=mat_id, bevel=0.012, smooth=False)
        self.bolt_ring_z((cx, cy, cz + sgn * depth * 0.42), radius * 0.96, count=16, bolt_r=0.024, bolt_h=0.04, axis_sign=sgn)
        # Recessed matte hatch door
        self.cyl_z((cx, cy, cz + sgn * depth * 0.18), radius * 0.68, radius * 0.68, 0.08, segs=18, mat_id=MAT_DARK, bevel=0.01, smooth=False)
        # 3 angled IDSS capture guide petals
        for i in range(3):
            a = math.pi * 0.5 + i * (2.0 * math.pi / 3.0)
            px = cx + radius * 0.88 * math.cos(a)
            py = cy + radius * 0.88 * math.sin(a)
            pz = cz + sgn * depth * 0.60
            self.box((px, py, pz), (0.28, 0.06, 0.24), rot=(sgn * 0.35, 0.0, a - math.pi * 0.5), mat_id=MAT_ALLOY, bevel=0.008)
        # Small docking alignment target post
        self.cyl_between((cx + radius * 0.42, cy + radius * 0.42, cz + sgn * depth * 0.22),
                         (cx + radius * 0.42, cy + radius * 0.42, cz + sgn * (depth * 0.22 + 0.22)),
                         0.022, segs=6, mat_id=MAT_ACCENT, rgb=(0.94, 0.72, 0.24))

    def rcs_quad(self, pos, side_sign=1, scale=1.0):
        """Beveled RCS attitude-control thruster pod with 4 dark recessed nozzle bells."""
        x, y, z = pos
        s = scale
        self.box((x, y, z), (0.34 * s, 0.24 * s, 0.54 * s), mat_id=MAT_ALLOY, rgb=(0.74, 0.77, 0.80), bevel=0.028 * s)
        # 4 dark thruster cones: +Y, -Y, -Z, +Z pointing outward
        dirs = [
            ((0, 0.14 * s, 0), (0, 0.26 * s, 0)),
            ((0, -0.14 * s, 0), (0, -0.26 * s, 0)),
            ((0.12 * s * side_sign, 0, -0.24 * s), (0.14 * s * side_sign, 0, -0.36 * s)),
            ((0.12 * s * side_sign, 0, 0.24 * s), (0.14 * s * side_sign, 0, 0.36 * s)),
        ]
        for p0, p1 in dirs:
            self.cyl_between((x + p0[0], y + p0[1], z + p0[2]), (x + p1[0], y + p1[1], z + p1[2]), 0.032 * s, 0.058 * s, segs=8, mat_id=MAT_THROAT, rgb=(0.06, 0.06, 0.07), cap=False, smooth=False)

    def handrail(self, p0, p1, standoff_dir=(0, 1, 0), height=0.09, r=0.016, rgb=(0.92, 0.68, 0.18)):
        """Human-scale EVA yellow anodized handrail with twin standoff posts."""
        v0 = Vector(p0)
        v1 = Vector(p1)
        off = Vector(standoff_dir).normalized() * height
        self.cyl_between(v0 + off, v1 + off, r, segs=6, mat_id=MAT_ACCENT, rgb=rgb, smooth=False)
        self.cyl_between(v0, v0 + off, r * 0.85, segs=6, mat_id=MAT_ALLOY, smooth=False)
        self.cyl_between(v1, v1 + off, r * 0.85, segs=6, mat_id=MAT_ALLOY, smooth=False)

    def dish_antenna(self, base_pos, radius=1.15, tilt_x=0.35, yaw_y=0.25):
        """Articulated high-gain parabolic dish antenna with tripod feed horn & gimbal mast."""
        bx, by, bz = base_pos
        mast_top = Vector((bx, by + 0.58, bz))
        self.cyl_between(base_pos, mast_top, 0.075, 0.06, segs=8, mat_id=MAT_ALLOY, smooth=False)
        self.box(mast_top, (0.26, 0.24, 0.26), mat_id=MAT_DARK, bevel=0.02)
        rot = Matrix.Rotation(yaw_y, 4, "Y") @ Matrix.Rotation(tilt_x, 4, "X")
        dish_center = mast_top + Vector((0, 0.34, 0))
        # Parabolic dish profile (double-sided thin rim)
        steps = 7
        front = []
        back = []
        for i in range(steps + 1):
            t = i / steps
            r = max(0.05, radius * t)
            d = 0.28 * radius * (t * t)
            front.append((r, -d))
            back.append((r, -d - 0.04))
        tbm = bmesh.new()
        segs = 24
        prof = front + list(reversed(back))
        rings = []
        for r, z in prof:
            rings.append([tbm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)])
        for k in range(len(rings)):
            rA, rB = rings[k], rings[(k + 1) % len(rings)]
            for i in range(segs):
                j = (i + 1) % segs
                try:
                    tbm.faces.new((rA[i], rA[j], rB[j], rB[i]))
                except ValueError:
                    pass
        M = Matrix.Translation(dish_center) @ rot @ Matrix.Rotation(-math.pi * 0.5, 4, "X")
        self._add_temp_bm(tbm, MAT_RADIATOR, (0.93, 0.93, 0.94), smooth=True, matrix=M)
        # Feed horn + 3 sturdy visible tripod struts
        horn = dish_center + (rot @ Vector((0, radius * 0.65, -0.05)))
        self.cyl_between(dish_center + (rot @ Vector((0, 0.08, 0))), horn, 0.072, 0.044, segs=8, mat_id=MAT_ALLOY, smooth=False)
        self.sphere(horn, 0.10, mat_id=MAT_ACCENT, rgb=(0.86, 0.68, 0.26), segs=10, rings=6)
        for i in range(3):
            a = i * 2.0 * math.pi / 3.0
            rim_pt = dish_center + (rot @ Vector((radius * 0.85 * math.cos(a), 0.24 * radius, radius * 0.85 * math.sin(a))))
            self.cyl_between(rim_pt, horn, 0.032, segs=6, mat_id=MAT_ALLOY, smooth=False)

    def viewport_cluster(self, center, normal_dir, rows=1, cols=3, pane_w=0.22, pane_h=0.14, gap=0.06, frame_depth=0.08):
        """Recessed human-scale armored spacecraft viewport panes with metallic mullions."""
        c = Vector(center)
        n = Vector(normal_dir).normalized()
        up_ref = Vector((0, 1, 0)) if abs(n.y) < 0.9 else Vector((0, 0, -1))
        right = n.cross(up_ref).normalized()
        up = right.cross(n).normalized()
        R = Matrix((
            (right.x, up.x, n.x, 0),
            (right.y, up.y, n.y, 0),
            (right.z, up.z, n.z, 0),
            (0, 0, 0, 1),
        ))
        total_w = cols * pane_w + (cols - 1) * gap
        total_h = rows * pane_h + (rows - 1) * gap
        # Recessed armored frame pocket + proud glazed viewport panes so bevels catch light cleanly
        tbm = bmesh.new()
        bmesh.ops.create_cube(tbm, size=1.0)
        M_frame = Matrix.Translation(c + n * (frame_depth * 0.16)) @ R @ Matrix.Diagonal((total_w + 0.14, total_h + 0.14, frame_depth, 1.0))
        self._add_temp_bm(tbm, MAT_DARK, (0.14, 0.16, 0.19), smooth=False, matrix=M_frame, bevel_width=0.015)
        for ri in range(rows):
            for ci in range(cols):
                ox = (ci - (cols - 1) * 0.5) * (pane_w + gap)
                oy = (ri - (rows - 1) * 0.5) * (pane_h + gap)
                pc = c + right * ox + up * oy + n * (frame_depth * 0.68)
                tbm2 = bmesh.new()
                bmesh.ops.create_cube(tbm2, size=1.0)
                M_pane = Matrix.Translation(pc) @ R @ Matrix.Diagonal((pane_w, pane_h, 0.032, 1.0))
                self._add_temp_bm(tbm2, MAT_GLASS, (0.12, 0.22, 0.34), smooth=False, matrix=M_pane)

    def beacon(self, pos, r=0.055, rgb=(1.0, 0.22, 0.18)):
        self.sphere(pos, r, segs=8, rings=6, mat_id=MAT_BEACON, rgb=rgb, smooth=True)

    def crew_hatch(self, center, normal_dir=(1, 0, 0), w=0.46, h=0.68):
        """Recessed EVA crew access hatch with chamfered frame, hinge knuckles & grab bar."""
        c = Vector(center)
        n = Vector(normal_dir).normalized()
        up_ref = Vector((0, 1, 0))
        right = n.cross(up_ref).normalized()
        up = right.cross(n).normalized()
        R = Matrix((
            (right.x, up.x, n.x, 0),
            (right.y, up.y, n.y, 0),
            (right.z, up.z, n.z, 0),
            (0, 0, 0, 1),
        ))
        tbm = bmesh.new()
        bmesh.ops.create_cube(tbm, size=1.0)
        self._add_temp_bm(tbm, MAT_ALLOY, (0.76, 0.78, 0.80), smooth=False,
                          matrix=Matrix.Translation(c) @ R @ Matrix.Diagonal((w + 0.14, h + 0.14, 0.10, 1.0)), bevel_width=0.02)
        tbm2 = bmesh.new()
        bmesh.ops.create_cube(tbm2, size=1.0)
        self._add_temp_bm(tbm2, MAT_DARK, (0.28, 0.30, 0.34), smooth=False,
                          matrix=Matrix.Translation(c + n * 0.04) @ R @ Matrix.Diagonal((w, h, 0.05, 1.0)), bevel_width=0.015)
        # Small circular hatch porthole
        tbm3 = bmesh.new()
        bmesh.ops.create_cone(tbm3, cap_ends=True, segments=12, radius1=0.085, radius2=0.085, depth=0.04)
        self._add_temp_bm(tbm3, MAT_GLASS, (0.12, 0.22, 0.34), smooth=True,
                          matrix=Matrix.Translation(c + up * (h * 0.18) + n * 0.065) @ R)
        # Yellow latch lever
        tbm4 = bmesh.new()
        bmesh.ops.create_cube(tbm4, size=1.0)
        self._add_temp_bm(tbm4, MAT_ACCENT, (0.94, 0.68, 0.16), smooth=False,
                          matrix=Matrix.Translation(c + right * (w * 0.26) - up * (h * 0.08) + n * 0.08) @ R @ Matrix.Diagonal((0.11, 0.035, 0.04, 1.0)))

    def finalize_object(self, collection):
        """Convert bmesh to a Blender mesh object with material slots and clean normals."""
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        obj = bpy.data.objects.new(self.name, mesh)
        collection.objects.link(obj)
        return obj


import bpy
