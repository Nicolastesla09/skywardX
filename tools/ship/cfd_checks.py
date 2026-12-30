"""The solver against published results (SKY-229). Writes assets/lab/ship/data/cfd-checks.json.
 - cylinder and sphere: shock stand-off against Billig (1967), stagnation pressure against the Rayleigh pitot formula,
   three grids
 - sharp cone: forebody pressure coefficient against the Taylor-Maccoll equation (integrated here)
 - equilibrium gas: cylinder against the normal shock of cfd_air.py
usage: python cfd_checks.py WORKDIR"""
import sys, os, json, numpy as np
from cfd_lib import run, Field
import cfd_air

work = sys.argv[1]
G = 1.4


def pitot(M):
    return ((G + 1)**2 * M * M / (4 * G * M * M - 2 * (G - 1)))**(G / (G - 1)) * (1 - G + 2 * G * M * M) / (G + 1)


def billig(M, shape):
    return (0.386 * np.exp(4.67 / M**2)) if shape == "cylinder" else (0.143 * np.exp(3.24 / M**2))


def blunt(shape, M, h, gas=False):
    out = os.path.join(work, f"chk_{shape}_{M}_{int(1/h)}{'_eq' if gas else ''}.bin")
    kw = dict(shape=shape, mach=M, n=int(120 / h))
    if gas:
        kw.update(rho=1.0e-3, p=75.0, air=os.path.join(work, "air.bin"))
    else:
        kw.update(rho=1, p=1)
    g = 1.05
    if shape == "cylinder":
        kw.update(x=f"0,0.1,0,0.1,{h},1", y=f"-4,4,-1.7,1.7,{h},{g}", z=f"-1.5,3,-0.4,2,{h},{g}")
    else:
        kw.update(n=int(60 / h), x=f"0,2.6,0,1.3,{h},1.08", y=f"-2.6,2.6,-1.3,1.3,{h},1.08", z=f"-0.6,2.2,0,1.6,{h},1.08")
    if not os.path.exists(out):
        run(work, out, **kw)
    return Field(out), kw


def sharp_cone(half, M):
    """Taylor-Maccoll: for a shock angle find the cone that gives it; surface pressure coefficient"""
    def cone_for(beta):
        Mn = M * np.sin(beta)
        d = np.arctan(2 / np.tan(beta) * (Mn**2 - 1) / (M**2 * (G + np.cos(2 * beta)) + 2))
        Mn2 = np.sqrt((1 + (G - 1) / 2 * Mn**2) / (G * Mn**2 - (G - 1) / 2))
        M2 = Mn2 / np.sin(beta - d)
        V = (2 / ((G - 1) * M2**2) + 1)**-0.5
        y = np.array([V * np.cos(beta - d), -V * np.sin(beta - d)])

        def f(th, y):
            vr, vt = y
            a2 = (G - 1) / 2 * (1 - vr * vr - vt * vt)
            return np.array([vt, (vr * vt * vt - a2 * (2 * vr + vt / np.tan(th))) / (a2 - vt * vt)])
        th, dt = beta, -beta / 4000
        while y[1] < 0 and th > 0.01:
            k1 = f(th, y); k2 = f(th + dt / 2, y + dt / 2 * k1); k3 = f(th + dt / 2, y + dt / 2 * k2); k4 = f(th + dt, y + dt * k3)
            y = y + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4); th += dt
        p2 = 1 + 2 * G / (G + 1) * (Mn**2 - 1)
        p02p2 = (1 + (G - 1) / 2 * M2**2)**(G / (G - 1))
        V2 = y[0]**2 + y[1]**2
        Ms2 = 2 / (G - 1) * V2 / (1 - V2)
        pc = p2 * p02p2 / (1 + (G - 1) / 2 * Ms2)**(G / (G - 1))
        return th, (pc - 1) / (0.5 * G * M * M)
    lo, hi = np.arcsin(1 / M) + 1e-3, np.radians(60)
    for _ in range(60):
        mid = 0.5 * (lo + hi)
        if cone_for(mid)[0] > np.radians(half): hi = mid
        else: lo = mid
    return float(cone_for(mid)[1]), float(np.degrees(mid))


res = {"blunt": [], "grid": [], "cone": [], "gas": {}}
for shape, M, hs in (("cylinder", 3, (1 / 16, 1 / 32)), ("cylinder", 6, (1 / 16, 1 / 32, 1 / 48)), ("cylinder", 12, (1 / 32,)),
                     ("sphere", 3, (1 / 24,)), ("sphere", 6, (1 / 16, 1 / 24, 1 / 32)), ("sphere", 12, (1 / 24,))):
    for h in hs:
        F, kw = blunt(shape, M, h)
        p2 = 1 + 2 * G / (G + 1) * (M * M - 1)
        d = F.standoff((0, 0, 1), (0, 0, 1), 1.0, p2, far=1.8, step=h / 8)
        # stagnation pressure: along the stagnation line just off the body, carried to the wall
        s = np.array([1.0, 1.7, 2.4]) * h
        ps = F.at("p", np.c_[0 * s, 0 * s, 1 + s])
        p0 = float(np.polyval(np.polyfit(s, ps, 1), 0))
        row = dict(shape=shape, mach=M, cells_per_radius=round(1 / h), standoff=round(float(d), 4), billig=round(float(billig(M, shape)), 4),
                   pitot_ratio=round(p0 / pitot(M), 4))
        res["blunt"].append(row)
        print(row)

# cone, 20 degrees half angle, Mach 2 and 3
for M in (2, 3):
    for h in (1 / 16, 1 / 24):
        out = os.path.join(work, f"chk_cone_{M}_{int(1/h)}.bin")
        run(work, out, shape="cone", cone=20, mach=M, rho=1, p=1, n=int(70 / h), x=f"0,4,0,1.2,{h},1.07", y=f"-4,4,-1.2,1.2,{h},1.07", z=f"-3.4,1.5,-2.75,0.2,{h},1.07")
        F = Field(out)
        th = np.radians(20)
        cps = []
        for frac in np.linspace(0.45, 0.9, 10):
            zz = -frac / np.tan(th)
            r = frac
            for az in (0.3, 0.8, 1.4, 2.0, 2.6):
                n = np.array([np.sin(az) * np.cos(th), np.cos(az) * np.cos(th), np.sin(th)])
                base = np.array([r * np.sin(az), r * np.cos(az), zz])
                s = np.array([1.2, 2.2]) * h
                v = F.at("p", base + s[:, None] * n)
                cps.append((v[0] + (v[0] - v[1]) * 1.2 - 1) / (0.5 * G * M * M))
        tm, beta = sharp_cone(20, M)
        row = dict(mach=M, cells_per_radius=round(1 / h), cp=round(float(np.mean(cps)), 4), taylor_maccoll=round(tm, 4), shock_deg=round(beta, 2))
        res["cone"].append(row)
        print(row)

# equilibrium gas, on a cylinder fine enough for its thinner layer (two dimensions cost little). Second ways: the
# stagnation pressure from the equilibrium normal shock of cfd_air.py, p2 + rho1 V^2 / (2 rho2/rho1), and the stand-off
# scaled from the cold-gas one by the ratio of the density jumps (first order of thin-layer theory)
V = 20 * np.sqrt(1.4 * 75 / 1e-3)
ratio, T2, p2 = cfd_air.normal_shock(1e-3, 75.0, 75 / (1e-3 * 287.05), V)
ideal = 2.4 * 400 / (0.4 * 400 + 2)
rows = []
for h in (1 / 48, 1 / 96):
    out = os.path.join(work, f"chk_cyl_eq_{int(1/h)}.bin")
    if not os.path.exists(out):
        run(work, out, shape="cylinder", mach=20, rho=1.0e-3, p=75.0, air=os.path.join(work, "air.bin"), n=int(90 / h),
            x=f"0,{2 * h},0,{2 * h},{h},1", y=f"-3,3,-1.3,1.3,{h},1.07", z=f"-0.8,2.2,-0.2,1.4,{h},1.07")
    F = Field(out)
    d = float(F.standoff((0, 0, 1), (0, 0, 1), 75.0, float(p2), far=1.2, step=h / 8))
    s = np.array([1.0, 1.7, 2.4]) * h
    p0 = float(np.polyval(np.polyfit(s, F.at("p", np.c_[0 * s, 0 * s, 1 + s]), 1), 0))
    rows.append(dict(cells_per_radius=round(1 / h), standoff=round(d, 4), pitot_ratio=round(p0 / (float(p2) + 1e-3 * V * V / (2 * ratio)), 4)))
    print(rows[-1])
res["gas"] = dict(mach=20, density_ratio=round(float(ratio), 2), ideal_density_ratio=round(ideal, 2), T2=round(float(T2)),
                  standoff_scaled=round(float(billig(20, "cylinder") * ideal / ratio), 4), grids=rows)
print(res["gas"])
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../assets/lab/ship/data/cfd-checks.json")
json.dump(res, open(out, "w"), indent=1)
