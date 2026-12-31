#!/usr/bin/env python3
"""SKY-250: the gas of the black hole scene (assets/lab/tide.js), simulated offline by this project.

"star": a Sun-like star torn apart, 3D smoothed particle hydrodynamics. Structure: polytrope n = 3 (Eddington's model of
the Sun); gas: adiabatic with gamma = 5/3, artificial viscosity (Monaghan, with Balsara's switch); own gravity: Barnes
and Hut tree, monopole, opening 0.6. The hole acts through the relativistic tidal tensor of a Schwarzschild hole along
the exact parabolic geodesic (Marck 1983), taken in the star's own freely falling, non turning frame; the star is small
(1.2 per cent of the closest distance), so the next term is neglected. The hole of ten suns is Newtonian and not small
against the star: there the full difference of the hole's pull is used. Units: G = star mass = star radius = 1.

  python3 bake-tide.py star WORK --case sgr|sgr1|stellar [--n 120000]   (2 threads, checkpoints in WORK, resumes)
  python3 bake-tide.py check WORK --case sgr                             energy spread and fall-back against theory
  python3 bake-tide.py volumes WORK --case sgr                           writes assets/films/data/hd/tide-*

"disc": the returning stream (see bake_disc below).

Needs numpy, scipy, numba, pillow."""
import argparse, json, math, os, sys, time
import numpy as np

os.environ.setdefault("NUMBA_NUM_THREADS", "2")
import numba as nb
from numba import njit, prange

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "assets", "films", "data", "hd")
G_SI, M_SUN, R_SUN, C_SI = 6.674e-11, 1.989e30, 6.957e8, 2.998e8
T_DYN = math.sqrt(R_SUN ** 3 / (G_SI * M_SUN))        # seconds
GAMMA = 5.0 / 3.0
NB_TARGET, NB_MAX, LEAF, THETA = 55, 160, 24, 0.65

CASES = {
    # hole mass in suns, penetration beta, last stored moment (units of T_DYN after closest approach)
    "sgr": dict(mh=4.3e6, beta=2.0, t1=8.0, gr=True),
    "sgr1": dict(mh=4.3e6, beta=1.0, t1=8.0, gr=True),
    "stellar": dict(mh=10.0, beta=2.0, t1=8.0, gr=False),
}


# ---------------------------------------------------------------- the orbit and the tide
def orbit(case):
    """Time table from the start of the run to its end: the centre of the star on its parabola, and the tide matrix C
    (acceleration = -C x) in the star's non turning frame (x, y in the orbit plane, x towards the closest point)."""
    c = CASES[case]
    mh, beta = c["mh"], c["beta"]
    rt = mh ** (1 / 3)                      # tidal radius in star radii
    rp = rt / beta
    t0 = -3.6 if mh > 100 else -6.0
    ts = np.linspace(t0, c["t1"] + 0.05, 20001)
    if c["gr"]:
        rs = 2 * G_SI * mh * M_SUN / C_SI ** 2
        unit = rs / C_SI                    # seconds in one R_s / c
        p = rp * R_SUN / rs                 # closest distance in R_s
        L2 = p * p / (p - 1)
        L = math.sqrt(L2)

        def rhs(y):
            r, vr, phi, psi = y
            return np.array([vr, -0.5 / r ** 2 + L2 / r ** 3 - 1.5 * L2 / r ** 4, L / r ** 2, L / (r * r + L2)])

        def run(tau):
            y = np.array([p, 0.0, 0.0, 0.0])
            res = np.empty((len(tau), 4))
            prev = 0.0
            for i, t in enumerate(tau):
                m = max(1, int(abs(t - prev) / 0.4) + 1)
                h = (t - prev) / m
                for _ in range(m):
                    k1 = rhs(y); k2 = rhs(y + 0.5 * h * k1); k3 = rhs(y + 0.5 * h * k2); k4 = rhs(y + h * k3)
                    y = y + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
                res[i] = y
                prev = t
            return res

        tau = ts * T_DYN / unit
        y = np.empty((len(ts), 4))
        neg = tau < 0
        y[neg] = run(tau[neg][::-1])[::-1]
        y[~neg] = run(tau[~neg])
        r, vr, phi, psi = y.T
        scale = (T_DYN / unit) ** 2
        k = 0.5 / r ** 3 * scale
        l = L2 / r ** 2
        crr, ctt, czz = k * (-2 - 3 * l), k, k * (1 + 3 * l)      # the larger squeeze is across the orbit's plane
        info = dict(rs_in_rstar=rs / R_SUN, unit=unit, rp_rs=p, r=r, vr=vr, phi=phi, psi=psi, L=L)
    else:
        # Barker's parabola, G M = mh
        q = math.sqrt(2 * rp ** 3 / mh)
        A = 1.5 * ts / q
        D = np.cbrt(A + np.sqrt(A * A + 1)); D = D - 1 / D
        r = rp * (1 + D * D)
        phi = 2 * np.arctan(D)
        psi = phi
        k = mh / r ** 3
        crr, ctt, czz = -2 * k, k, k
        info = dict(r=r, phi=phi, psi=psi)
    cs, sn = np.cos(psi), np.sin(psi)
    C = np.zeros((len(ts), 3, 3))
    C[:, 0, 0] = crr * cs * cs + ctt * sn * sn
    C[:, 1, 1] = crr * sn * sn + ctt * cs * cs
    C[:, 0, 1] = C[:, 1, 0] = (crr - ctt) * cs * sn
    C[:, 2, 2] = czz
    info.update(t=ts, C=C, rp=rp, rt=rt, mh=mh, beta=beta, t0=t0)
    return info


# ---------------------------------------------------------------- tree
@njit
def _spread(v):
    v = v & 0x1fffff
    v = (v | v << 32) & 0x1f00000000ffff
    v = (v | v << 16) & 0x1f0000ff0000ff
    v = (v | v << 8) & 0x100f00f00f00f00f
    v = (v | v << 4) & 0x10c30c30c30c30c3
    v = (v | v << 2) & 0x1249249249249249
    return v


@njit(parallel=True)
def morton(x, lo, inv):
    n = x.shape[0]
    k = np.empty(n, np.int64)
    for i in prange(n):
        ix = int((x[i, 0] - lo[0]) * inv); iy = int((x[i, 1] - lo[1]) * inv); iz = int((x[i, 2] - lo[2]) * inv)
        k[i] = _spread(ix) | _spread(iy) << 1 | _spread(iz) << 2
    return k


@njit
def build(keys):
    """nodes over the sorted keys: start, end, first child, number of children"""
    n = keys.shape[0]
    cap = 2 * n + 64
    start = np.empty(cap, np.int32); end = np.empty(cap, np.int32); first = np.zeros(cap, np.int32); num = np.zeros(cap, np.int32); level = np.empty(cap, np.int32)
    start[0] = 0; end[0] = n; level[0] = 0
    nn = 1
    i = 0
    while i < nn:
        s = start[i]; e = end[i]; lv = level[i]
        if e - s > LEAF and lv < 21:
            shift = 3 * (20 - lv)
            a = s
            first[i] = nn
            while a < e:
                octant = keys[a] >> shift
                lo, hi = a, e
                while lo < hi:
                    m = (lo + hi) // 2
                    if (keys[m] >> shift) > octant:
                        hi = m
                    else:
                        lo = m + 1
                start[nn] = a; end[nn] = lo; level[nn] = lv + 1
                nn += 1
                num[i] += 1
                a = lo
        i += 1
    return start[:nn].copy(), end[:nn].copy(), first[:nn].copy(), num[:nn].copy()


@njit
def moments(x, h, mass, start, end, first, num):
    nn = start.shape[0]
    com = np.zeros((nn, 3)); m = np.zeros(nn); lo = np.empty((nn, 3)); hi = np.empty((nn, 3)); hm = np.zeros(nn)
    for i in range(nn - 1, -1, -1):
        for d in range(3):
            lo[i, d] = 1e30; hi[i, d] = -1e30
        if num[i] == 0:
            for p in range(start[i], end[i]):
                m[i] += mass[p]
                for d in range(3):
                    com[i, d] += mass[p] * x[p, d]
                    lo[i, d] = min(lo[i, d], x[p, d]); hi[i, d] = max(hi[i, d], x[p, d])
                hm[i] = max(hm[i], h[p])
        else:
            for c in range(first[i], first[i] + num[i]):
                m[i] += m[c]
                for d in range(3):
                    com[i, d] += m[c] * com[c, d]
                    lo[i, d] = min(lo[i, d], lo[c, d]); hi[i, d] = max(hi[i, d], hi[c, d])
                hm[i] = max(hm[i], hm[c])
        for d in range(3):
            com[i, d] /= m[i]
    return com, m, lo, hi, hm


@njit
def leaves_of(num):
    out = np.empty(num.shape[0], np.int32); n = 0
    for i in range(num.shape[0]):
        if num[i] == 0:
            out[n] = i; n += 1
    return out[:n].copy()


@njit(parallel=True)
def gravity(x, h, mass, leaves, start, end, first, num, com, m, lo, hi):
    n = x.shape[0]
    acc = np.zeros((n, 3))
    for li in prange(leaves.shape[0]):
        g = leaves[li]
        cells = np.empty(6000, np.int32); parts = np.empty(12000, np.int32); stack = np.empty(512, np.int32)
        nc = 0; npt = 0; sp = 1; stack[0] = 0
        while sp > 0:
            sp -= 1
            c = stack[sp]
            d2 = 0.0; size = 0.0
            for d in range(3):
                v = com[c, d]
                gap = max(lo[g, d] - v, 0.0) + max(v - hi[g, d], 0.0)
                d2 += gap * gap
                size = max(size, hi[c, d] - lo[c, d])
            if c != g and d2 > 1e-6 and size * size < THETA * THETA * d2:
                cells[nc] = c; nc += 1
            elif num[c] == 0:
                for p in range(start[c], end[c]):
                    parts[npt] = p; npt += 1
            else:
                for k in range(first[c], first[c] + num[c]):
                    stack[sp] = k; sp += 1
        for i in range(start[g], end[g]):
            ax = 0.0; ay = 0.0; az = 0.0
            xi = x[i, 0]; yi = x[i, 1]; zi = x[i, 2]; hi_ = h[i]
            for k in range(nc):
                c = cells[k]
                dx = com[c, 0] - xi; dy = com[c, 1] - yi; dz = com[c, 2] - zi
                r2 = dx * dx + dy * dy + dz * dz + 0.25 * hi_ * hi_
                f = m[c] / (r2 * math.sqrt(r2))
                ax += f * dx; ay += f * dy; az += f * dz
            for k in range(npt):
                j = parts[k]
                dx = x[j, 0] - xi; dy = x[j, 1] - yi; dz = x[j, 2] - zi
                e = 0.5 * (hi_ + h[j])
                r2 = dx * dx + dy * dy + dz * dz + e * e
                f = mass[j] / (r2 * math.sqrt(r2))
                ax += f * dx; ay += f * dy; az += f * dz
            acc[i, 0] = ax; acc[i, 1] = ay; acc[i, 2] = az
    return acc


@njit(parallel=True)
def neighbours(x, h, leaves, start, end, first, num, lo, hi, hm):
    """for every particle those within 2 max(h_i, h_j)"""
    n = x.shape[0]
    nbr = np.empty((n, NB_MAX), np.int32)
    cnt = np.zeros(n, np.int32)
    for li in prange(leaves.shape[0]):
        g = leaves[li]
        cand = np.empty(20000, np.int32); stack = np.empty(512, np.int32)
        nc = 0; sp = 1; stack[0] = 0
        while sp > 0:
            sp -= 1
            c = stack[sp]
            reach = 2.0 * max(hm[g], hm[c])
            d2 = 0.0
            for d in range(3):
                gap = max(lo[g, d] - hi[c, d], 0.0) + max(lo[c, d] - hi[g, d], 0.0)
                d2 += gap * gap
            if d2 > reach * reach:
                continue
            if num[c] == 0:
                for p in range(start[c], end[c]):
                    if nc < 20000:
                        cand[nc] = p; nc += 1
            else:
                for k in range(first[c], first[c] + num[c]):
                    stack[sp] = k; sp += 1
        for i in range(start[g], end[g]):
            k = 0
            xi = x[i, 0]; yi = x[i, 1]; zi = x[i, 2]; hi_ = h[i]
            for q in range(nc):
                j = cand[q]
                dx = x[j, 0] - xi; dy = x[j, 1] - yi; dz = x[j, 2] - zi
                reach = 2.0 * max(hi_, h[j])
                if dx * dx + dy * dy + dz * dz < reach * reach and j != i and k < NB_MAX:
                    nbr[i, k] = j; k += 1
            cnt[i] = k
    return nbr, cnt


# ---------------------------------------------------------------- hydrodynamics (cubic spline, support 2h)
@njit(inline="always")
def _w(q):
    if q < 1.0:
        return 1.0 - 1.5 * q * q + 0.75 * q * q * q
    if q < 2.0:
        t = 2.0 - q
        return 0.25 * t * t * t
    return 0.0


@njit(inline="always")
def _dw(q):
    if q < 1.0:
        return -3.0 * q + 2.25 * q * q
    if q < 2.0:
        t = 2.0 - q
        return -0.75 * t * t
    return 0.0


@njit(parallel=True)
def density(x, v, h, mass, nbr, cnt):
    n = x.shape[0]
    rho = np.empty(n); div = np.empty(n); curl = np.empty(n); near = np.empty(n)
    for i in prange(n):
        hi_ = h[i]; s = 1.0 / (math.pi * hi_ ** 3)
        r_ = mass[i] * s; dv = 0.0; cx = 0.0; cy = 0.0; cz = 0.0; near_ = 1.0
        for k in range(cnt[i]):
            j = nbr[i, k]
            dx = x[i, 0] - x[j, 0]; dy = x[i, 1] - x[j, 1]; dz = x[i, 2] - x[j, 2]
            r = math.sqrt(dx * dx + dy * dy + dz * dz)
            q = r / hi_
            if q < 2.0 and r > 0:
                r_ += mass[j] * s * _w(q)
                f = mass[j] * s * _dw(q) / (hi_ * r)
                ux = v[i, 0] - v[j, 0]; uy = v[i, 1] - v[j, 1]; uz = v[i, 2] - v[j, 2]
                dv -= f * (ux * dx + uy * dy + uz * dz)
                cx += f * (uy * dz - uz * dy); cy += f * (uz * dx - ux * dz); cz += f * (ux * dy - uy * dx)
                # smooth count of neighbours, for the next h
                near_ += 1.0 if q < 1.8 else (2.0 - q) * 5.0
        rho[i] = r_; div[i] = dv / r_; curl[i] = math.sqrt(cx * cx + cy * cy + cz * cz) / r_; near[i] = near_
    return rho, div, curl, near


@njit(parallel=True)
def forces(x, v, h, mass, u, rho, div, curl, nbr, cnt):
    n = x.shape[0]
    acc = np.zeros((n, 3)); du = np.zeros(n); vsig = np.zeros(n)
    for i in prange(n):
        hi_ = h[i]; pi_ = (GAMMA - 1) * rho[i] * max(u[i], 0.0); ci = math.sqrt(GAMMA * pi_ / rho[i])
        fi = abs(div[i]) / (abs(div[i]) + curl[i] + 1e-4 * ci / hi_ + 1e-12)
        Ai = pi_ / (rho[i] * rho[i])
        ax = 0.0; ay = 0.0; az = 0.0; e = 0.0; vs = ci
        for k in range(cnt[i]):
            j = nbr[i, k]
            dx = x[i, 0] - x[j, 0]; dy = x[i, 1] - x[j, 1]; dz = x[i, 2] - x[j, 2]
            r = math.sqrt(dx * dx + dy * dy + dz * dz)
            if r <= 0:
                continue
            hj = h[j]
            gi = _dw(r / hi_) / (math.pi * hi_ ** 4)
            gj = _dw(r / hj) / (math.pi * hj ** 4)
            gm = 0.5 * (gi + gj)
            if gm == 0.0:
                continue
            pj = (GAMMA - 1) * rho[j] * max(u[j], 0.0)
            ux = v[i, 0] - v[j, 0]; uy = v[i, 1] - v[j, 1]; uz = v[i, 2] - v[j, 2]
            vr = ux * dx + uy * dy + uz * dz
            visc = 0.0
            cj = math.sqrt(GAMMA * pj / rho[j])
            if vr < 0:
                hb = 0.5 * (hi_ + hj)
                mu = hb * vr / (r * r + 0.01 * hb * hb)
                fj = abs(div[j]) / (abs(div[j]) + curl[j] + 1e-4 * cj / hj + 1e-12)
                visc = (-1.0 * 0.5 * (ci + cj) * mu + 2.0 * mu * mu) / (0.5 * (rho[i] + rho[j])) * 0.5 * (fi + fj)
                vs = max(vs, ci + cj - 3.0 * mu)
            f = mass[j] * (Ai * gi + pj / (rho[j] * rho[j]) * gj + visc * gm) / r
            ax -= f * dx; ay -= f * dy; az -= f * dz
            e += mass[j] * (Ai * gi + 0.5 * visc * gm) * vr / r
        acc[i, 0] = ax; acc[i, 1] = ay; acc[i, 2] = az; du[i] = e; vsig[i] = vs
    return acc, du, vsig


# ---------------------------------------------------------------- the star at rest
def lane_emden(n=3.0):
    xs = [1e-6]; th = [1.0]; d = [0.0]
    h = 1e-3
    x, t, p = 1e-6, 1.0, 0.0
    f = lambda x, t, p: (p, -max(t, 0.0) ** n - 2 * p / x)
    while t > 0:
        k1 = f(x, t, p); k2 = f(x + h / 2, t + h / 2 * k1[0], p + h / 2 * k1[1]); k3 = f(x + h / 2, t + h / 2 * k2[0], p + h / 2 * k2[1]); k4 = f(x + h, t + h * k3[0], p + h * k3[1])
        t += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); p += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); x += h
        xs.append(x); th.append(max(t, 0.0)); d.append(p)
    xs = np.array(xs); th = np.array(th); d = np.array(d)
    r = xs / xs[-1]
    mass = -xs ** 2 * d; mass /= mass[-1]
    rho_c = 1.0 / (4 * math.pi * np.trapezoid(th ** n * r * r, r))
    # P = K rho^(1+1/n); hydrostatic balance with G = M = R = 1
    alpha = 1.0 / xs[-1]
    K = 4 * math.pi * alpha ** 2 * rho_c ** (1 - 1 / n) / (n + 1)
    return r, mass, rho_c * th ** n, K


def lattice(n):
    """n points filling a ball evenly (face centred cubic)"""
    a = (4 * math.pi / 3 * 4 / n) ** (1 / 3)
    while True:
        k = int(1.2 / a) + 2
        g = np.arange(-k, k + 1) * a
        base = np.array(np.meshgrid(g, g, g, indexing="ij")).reshape(3, -1).T
        pts = np.concatenate([base + np.array(o) * a for o in ((0.13, 0.11, 0.07), (0.63, 0.61, 0.07), (0.63, 0.11, 0.57), (0.13, 0.61, 0.57))])
        r = np.linalg.norm(pts, axis=1)
        if (r < 1).sum() >= n:
            return pts[np.argsort(r)[:n]]
        a *= 0.99


def reorder(st, order):
    for k in st:
        if isinstance(st[k], np.ndarray) and st[k].shape[:1] == order.shape:
            st[k] = st[k][order]


def tree(st):
    x = st["x"]
    lo = x.min(0); size = float((x.max(0) - lo).max()) + 1e-9
    keys = morton(x, lo, 2097151.0 / size)
    order = np.argsort(keys, kind="stable")
    reorder(st, order)
    start, end, first, num = build(keys[order])
    com, m, lo_, hi_, hm = moments(st["x"], st["h"], st["m"], start, end, first, num)
    return start, end, first, num, com, m, lo_, hi_, hm, leaves_of(num)


def hydro(st, grav=True):
    """density, smoothing lengths and accelerations of the gas itself"""
    start, end, first, num, com, m, lo, hi, hm, leaves = tree(st)
    nbr, cnt = neighbours(st["x"], st["h"], leaves, start, end, first, num, lo, hi, hm)
    rho, div, curl, near = density(st["x"], st["v"], st["h"], st["m"], nbr, cnt)
    a, du, vsig = forces(st["x"], st["v"], st["h"], st["m"], st["u"], rho, div, curl, nbr, cnt)
    if grav or "ag" not in st:
        st["ag"] = gravity(st["x"], st["h"], st["m"], leaves, start, end, first, num, com, m, lo, hi)
    st["rho"], st["div"], st["ah"], st["du"], st["vsig"] = rho, div, a, du, vsig
    st["near"] = near


def adapt_h(st):
    f = (NB_TARGET / np.maximum(st["near"], 1.0)) ** (1 / 3)
    st["h"] = np.clip(st["h"] * (1 + 0.35 * (np.clip(f, 0.6, 1.5) - 1)), 0.004, 2.0)


def timestep(st, hole_a):
    a = st["ah"] + st["ag"] + hole_a
    am = np.linalg.norm(a - a.mean(0), axis=1)
    dt = 0.28 * np.min(st["h"] / (st["vsig"] + 0.6 * np.abs(st["div"]) * st["h"] + 1e-9))
    dt2 = 0.25 * np.min(np.sqrt(st["h"] / (am + 1e-9)))
    return min(dt, dt2, 0.012)


def relax(n, log):
    r, mass, rho, K = lane_emden(3.0)
    p = lattice(n)
    rr = np.linalg.norm(p, axis=1)
    frac = rr ** 3 * 0.999
    new = np.interp(frac, mass, r)
    x = p * (new / np.maximum(rr, 1e-9))[:, None]
    dens = np.interp(new, r, rho)
    h = 1.2 * (1.0 / n / np.maximum(dens, 2e-3)) ** (1 / 3)
    st = dict(x=x, v=np.zeros((n, 3)), h=h, m=np.full(n, 1.0 / n), u=K * np.maximum(dens, 1e-6) ** (1 / 3) / (GAMMA - 1), id=np.arange(n))
    t = 0.0; step = 0
    hydro(st)
    while t < 2.2:
        dt = min(timestep(st, 0.0), 0.006)
        a = st["ah"] + st["ag"]
        st["v"] = (st["v"] + dt * a) * (0.92 if t < 1.6 else 0.97)
        st["x"] = st["x"] + dt * st["v"]
        st["x"] -= st["x"].mean(0)
        st["u"] = K * np.maximum(st["rho"], 1e-6) ** (1 / 3) / (GAMMA - 1)
        adapt_h(st)
        step += 1
        hydro(st, grav=step % 3 == 0)
        t += dt
        if step % 100 == 0:
            rad = np.linalg.norm(st["x"], axis=1)
            log(f"relax t={t:.2f} step={step} rms v={np.sqrt((st['v'] ** 2).sum(1).mean()):.4f} r50={np.median(rad):.3f} r99={np.quantile(rad, 0.99):.3f} rho_max={st['rho'].max():.2f}")
    st["x0"] = st["x"].copy()
    st["v"][:] = 0
    return st


def frame_times(case, count):
    o = CASES[case]
    t0 = -3.6 if o["mh"] > 100 else -5.0
    a, b = math.asinh(t0 / 1.2), math.asinh(o["t1"] / 1.2)
    return 1.2 * np.sinh(np.linspace(a, b, count))


def run_star(work, case, n, frames):
    os.makedirs(os.path.join(work, case), exist_ok=True)
    logf = open(os.path.join(work, case, "log.txt"), "a")

    def log(s):
        print(s, flush=True)
        logf.write(s + "\n"); logf.flush()

    rest = os.path.join(work, f"rest-{n}.npz")
    if os.path.exists(rest):
        st = dict(np.load(rest))
    else:
        t = time.time()
        st = relax(n, log)
        log(f"relaxed in {time.time() - t:.0f} s")
        np.savez(rest, **{k: st[k] for k in ("x", "v", "h", "m", "u", "id", "x0")})
    o = orbit(case)
    ck = os.path.join(work, case, "checkpoint.npz")
    want = frame_times(case, frames)
    k = 0
    t = float(want[0])
    if os.path.exists(ck):
        d = np.load(ck)
        st = {key: d[key] for key in ("x", "v", "h", "m", "u", "id", "x0")}
        k, t = int(d["k"]), float(d["t"])
        log(f"resume at frame {k}, t={t:.3f}")

    def pull(x, t):
        """the hole on the gas, relative to the star's centre"""
        if o["mh"] > 100:
            C = np.array([np.interp(t, o["t"], o["C"][:, i, j]) for i in range(3) for j in range(3)]).reshape(3, 3)
            return -x @ C.T
        r = np.interp(t, o["t"], o["r"]); ph = np.interp(t, o["t"], o["phi"])
        R = np.array([r * math.cos(ph), r * math.sin(ph), 0.0])          # centre from the hole
        d = R + x
        dn = np.sqrt((d * d).sum(1) + 0.15 ** 2)
        return -o["mh"] * d / dn[:, None] ** 3 + o["mh"] * R / r ** 3

    hydro(st)
    step = 0; clock = time.time()
    while k < len(want):
        ha = pull(st["x"], t)
        dt = min(timestep(st, ha), max(want[k] - t, 0.0))
        if dt > 0:
            a = st["ah"] + st["ag"] + ha
            u0 = st["u"]; du0 = st["du"]
            v_half = st["v"] + 0.5 * dt * a
            st["x"] = st["x"] + dt * v_half
            st["v"] = v_half + 0.5 * dt * a
            st["u"] = np.maximum(u0 + dt * du0, 0.2 * u0)
            st["vh"] = v_half; st["ha"] = ha; st["du0"] = du0; st["u0"] = u0
            adapt_h(st)
            step += 1
            t += dt
            hydro(st, grav=step % 3 == 0)
            ha2 = pull(st["x"], t)
            st["v"] = st["vh"] + 0.5 * dt * (st["ah"] + st["ag"] + ha2)
            st["u"] = np.maximum(st["u0"] + 0.5 * dt * (st["du0"] + st["du"]), 0.2 * st["u0"])
            for key in ("vh", "ha", "du0", "u0"):
                del st[key]
        if t >= want[k] - 1e-9:
            order = np.argsort(st["id"])
            np.savez(os.path.join(work, case, f"f{k:03d}.npz"), t=t, x=st["x"][order].astype(np.float32), v=st["v"][order].astype(np.float32), h=st["h"][order].astype(np.float32),
                     u=st["u"][order].astype(np.float32), rho=st["rho"][order].astype(np.float32))
            k += 1
            if k % 8 == 0:
                np.savez(ck, k=k, t=t, **{key: st[key] for key in ("x", "v", "h", "m", "u", "id", "x0")})
                ext = st["x"].max(0) - st["x"].min(0)
                log(f"{case} frame {k}/{len(want)} t={t:.2f} step={step} dt={dt:.4f} extent={ext.round(2)} rho_max={st['rho'].max():.3f} {time.time() - clock:.0f}s")
    order = np.argsort(st["id"])
    np.save(os.path.join(work, case, "x0.npy"), st["x0"][order].astype(np.float32))
    log(f"{case} done: {step} steps in {time.time() - clock:.0f} s")


def check(work, case, at=2.5):
    """energy of every particle once the tide has let go, against G M R / r_t^2, and the fall-back that follows.
    Taken soon after (at = 2.5 star times), while the debris is still small against the distance to the hole: the energy
    is the Taylor series of v^2/2 - G M / r about the star's centre to second order."""
    o = orbit(case)
    files = sorted(f for f in os.listdir(os.path.join(work, case)) if f.startswith("f") and f.endswith(".npz"))
    d = np.load(os.path.join(work, case, min(files, key=lambda f: abs(float(np.load(os.path.join(work, case, f))["t"]) - at))))
    t = float(d["t"]); x = d["x"].astype(float); v = d["v"].astype(float)
    mh = o["mh"]
    r = np.interp(t, o["t"], o["r"]); psi = np.interp(t, o["t"], o["psi"])
    if "rs_in_rstar" in o:
        r = r * o["rs_in_rstar"]
    R = r * np.array([math.cos(psi), math.sin(psi), 0])
    rh = R / r
    vt = math.sqrt(2 * mh * o["rp"]) / r
    vr = math.sqrt(max(0.0, 2 * mh / r - vt * vt))
    V = vr * rh + vt * np.array([-rh[1], rh[0], 0])
    x = x - x.mean(0); v = v - v.mean(0)
    xr = x @ rh
    e = v @ V + 0.5 * (v ** 2).sum(1) + mh / r ** 2 * xr + 0.5 * mh / r ** 3 * ((x ** 2).sum(1) - 3 * xr ** 2)
    e -= np.median(e)
    de = mh / o["rt"] ** 2
    xs = e / de
    hist, edges = np.histogram(xs, bins=60, range=(-2, 2), density=True)
    q = np.quantile(np.abs(xs), [0.5, 0.9, 0.99])
    out = dict(case=case, delta_eps_theory=de, abs_eps_quantiles_in_delta=[round(float(a), 3) for a in q], bound_fraction=round(float((xs < 0).mean()), 3),
               dmde=[round(float(a), 4) for a in hist], range=2.0)
    # fall-back: dM/dt = dM/dE dE/dt with t = 2 pi G M (-2E)^(-3/2)
    bound = e[e < 0]
    tfb = 2 * math.pi * mh * (-2 * bound) ** -1.5
    hb, eb = np.histogram(np.log10(tfb), bins=50, range=(math.log10(np.quantile(tfb, 0.001)), math.log10(np.quantile(tfb, 0.001)) + 2.0))
    mid = 0.5 * (eb[1:] + eb[:-1])
    rate = hb / len(e) / np.diff(10 ** eb)
    i = int(np.argmax(rate))
    tail = (mid > mid[i] + 0.35) & (rate > 0)
    out["peak_after_s"] = float(10 ** mid[i] * T_DYN)
    out["tail_slope"] = float(np.polyfit(mid[tail], np.log10(rate[tail]), 1)[0]) if tail.sum() > 4 else None
    out["first_return_s_theory"] = float(2 * math.pi * mh * (2 * de) ** -1.5 * T_DYN)
    out["peak_rate_msun_per_year"] = float(rate[i] / T_DYN * 3.156e7)
    print(json.dumps({k: v for k, v in out.items() if k != "dmde"}, indent=1))
    with open(os.path.join(work, case, "check.json"), "w") as f:
        json.dump(out, f)
    return out


def selftest():
    """The tide matrix against an exact solution: turning the whole orbit about the hole is a neighbouring geodesic, so
    its separation from the star, sqrt(r^2 + L^2) across the direction of the closest radial vector, must obey
    n'' = -C n in the star's frame."""
    o = orbit("sgr")
    tau = o["t"] * T_DYN / o["unit"]
    s = np.sqrt(o["r"] ** 2 + o["L"] ** 2)
    n = np.stack([-s * np.sin(o["psi"]), s * np.cos(o["psi"])], 1)
    h = tau[1] - tau[0]
    worst = 0.0
    for i in range(200, len(tau) - 200, 97):
        lhs = (n[i + 1] - 2 * n[i] + n[i - 1]) / h ** 2
        rhs = -(o["C"][i][:2, :2] / (T_DYN / o["unit"]) ** 2) @ n[i]
        worst = max(worst, float(np.linalg.norm(lhs - rhs) / np.linalg.norm(rhs)))
    print(f"tide matrix against the turned orbit: largest relative difference {worst:.2e}")
    assert worst < 1e-4


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=["selftest", "star", "check", "volumes", "disc"])
    ap.add_argument("work", nargs="?", default=".")
    ap.add_argument("--case", default="sgr")
    ap.add_argument("--n", type=int, default=120000)
    ap.add_argument("--frames", type=int, default=112)
    a = ap.parse_args()
    nb.set_num_threads(2)
    if a.what == "selftest":
        selftest()
    elif a.what == "star":
        run_star(a.work, a.case, a.n, a.frames)
    elif a.what == "check":
        check(a.work, a.case)


if __name__ == "__main__":
    main()
