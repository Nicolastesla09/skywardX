#!/usr/bin/env python3
"""Particle-mesh run for "The universe": 256^3 particles of matter in a periodic box of 100 Mpc/h, Planck 2018 cosmology,
initial field from the CAMB matter spectrum (Zel'dovich start at z = 49), 384^3 force mesh, leapfrog in the scale factor.
Dark matter only: no gas physics. Snapshots (positions and velocities) go to the work folder; bake-universe-volumes.py
turns them into what the film loads.
usage: python bake-universe-pm.py WORKDIR      (numpy, numba, scipy, camb; about 20 minutes on 2 cores, restarts from the
last checkpoint)"""
import os, sys, time
os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("NUMBA_NUM_THREADS", "2")
import numpy as np, numba as nb, scipy.fft as sf
import camb

WORK = sys.argv[1]
os.makedirs(WORK, exist_ok=True)
NP, M, L = 256, 384, 100.0                       # particles per side, force cells per side, box in Mpc/h
H0, OMBH2, OMCH2, NS, AS, TAU = 67.66, 0.02242, 0.11933, 0.9665, 2.105e-9, 0.0561
h = H0 / 100
OM = (OMBH2 + OMCH2 + 0.06 / 93.14) / h**2
SEED = 2018
OUTS = {30: None, 15: None, 8: None, 4: None, 2: None, 1: None, 0: None}
A0 = 0.02

E = lambda a: np.sqrt(OM / a**3 + 1 - OM)
def growth(a):                                   # exact quadrature of the linear growth, 1 at a = 1
    def D(x):
        t = np.linspace(1e-6, x, 4000)
        return E(x) * np.trapezoid(1 / (t * E(t))**3, t)
    return D(a) / D(1.0)

def schedule():
    ko = [1 / (1 + z) for z in sorted(OUTS, reverse=True)]
    knots = [A0] + ko
    a = [A0]
    for lo, hi in zip(knots[:-1], knots[1:]):
        n = max(2, int(np.ceil(max((np.log(hi / lo)) / 0.14, (hi - lo) / 0.025))))
        a += list(np.exp(np.linspace(np.log(lo), np.log(hi), n + 1))[1:]) if hi < 0.25 else list(np.linspace(lo, hi, n + 1)[1:])
    return np.array(a)

def initial():
    pars = camb.set_params(H0=H0, ombh2=OMBH2, omch2=OMCH2, ns=NS, As=AS, tau=TAU, mnu=0.06)
    pars.set_matter_power(redshifts=[0.0], kmax=30.0)
    pars.NonLinear = camb.model.NonLinear_none
    res = camb.get_results(pars)
    kh, _, pk = res.get_matter_power_spectrum(minkh=1e-4, maxkh=25, npoints=600)
    print("sigma8 =", round(float(res.get_sigma8_0()), 4), "Om =", round(OM, 4), flush=True)
    rng = np.random.default_rng(SEED)
    white = rng.standard_normal((NP, NP, NP)).astype(np.float32)
    wk = sf.rfftn(white, workers=2)
    k1 = (2 * np.pi / L) * np.fft.fftfreq(NP, 1 / NP).astype(np.float32)
    kz = (2 * np.pi / L) * np.fft.rfftfreq(NP, 1 / NP).astype(np.float32)
    KX, KY, KZ = k1[:, None, None], k1[None, :, None], kz[None, None, :]
    K2 = KX**2 + KY**2 + KZ**2
    K2[0, 0, 0] = 1
    k = np.sqrt(K2)
    P = np.exp(np.interp(np.log(k), np.log(kh), np.log(pk[0]))).astype(np.float32)
    dk = wk * np.sqrt(P * NP**3 / L**3)
    dk[0, 0, 0] = 0
    np.save(os.path.join(WORK, "delta0_k.npy"), dk.astype(np.complex64))
    psi = [sf.irfftn(1j * K / K2 * dk, s=(NP,) * 3, workers=2).astype(np.float32) for K in (KX, KY, KZ)]
    q = (np.arange(NP, dtype=np.float32) + 0.5) * (M / NP)
    x = np.empty((NP**3, 3), np.float32)
    p = np.empty((NP**3, 3), np.float32)
    D = growth(A0)
    f = (OM / A0**3 / E(A0)**2)**0.55
    for c in range(3):
        shape = [1, 1, 1]
        shape[c] = NP
        x[:, c] = (np.broadcast_to(q.reshape(shape), (NP,) * 3).ravel() + psi[c].ravel() * float(D * M / L)) % M
        p[:, c] = psi[c].ravel() * float(D * M / L * f * A0**2 * E(A0))          # p = a^2 dx/dt, in mesh cells and 1/H0
    return x, p

@nb.njit(parallel=False, fastmath=True, cache=False)
def deposit(x, rho, m):
    for n in range(x.shape[0]):
        fx, fy, fz = x[n, 0] - 0.5, x[n, 1] - 0.5, x[n, 2] - 0.5
        i, j, k = int(np.floor(fx)), int(np.floor(fy)), int(np.floor(fz))
        dx, dy, dz = fx - i, fy - j, fz - k
        i0, j0, k0 = i % m, j % m, k % m
        i1, j1, k1 = (i + 1) % m, (j + 1) % m, (k + 1) % m
        rho[i0, j0, k0] += (1 - dx) * (1 - dy) * (1 - dz)
        rho[i0, j0, k1] += (1 - dx) * (1 - dy) * dz
        rho[i0, j1, k0] += (1 - dx) * dy * (1 - dz)
        rho[i0, j1, k1] += (1 - dx) * dy * dz
        rho[i1, j0, k0] += dx * (1 - dy) * (1 - dz)
        rho[i1, j0, k1] += dx * (1 - dy) * dz
        rho[i1, j1, k0] += dx * dy * (1 - dz)
        rho[i1, j1, k1] += dx * dy * dz

@nb.njit(parallel=True, fastmath=True)
def kick(x, p, phi, fac, m):
    for n in nb.prange(x.shape[0]):
        fx, fy, fz = x[n, 0] - 0.5, x[n, 1] - 0.5, x[n, 2] - 0.5
        i, j, k = int(np.floor(fx)), int(np.floor(fy)), int(np.floor(fz))
        dx, dy, dz = fx - i, fy - j, fz - k
        gx = gy = gz = 0.0
        for a in range(2):
            for b in range(2):
                for c in range(2):
                    w = (dx if a else 1 - dx) * (dy if b else 1 - dy) * (dz if c else 1 - dz)
                    u, v, s = i + a, j + b, k + c
                    u0, v0, s0 = u % m, v % m, s % m
                    gx += w * (8 * (phi[(u + 1) % m, v0, s0] - phi[(u - 1) % m, v0, s0]) - (phi[(u + 2) % m, v0, s0] - phi[(u - 2) % m, v0, s0]))
                    gy += w * (8 * (phi[u0, (v + 1) % m, s0] - phi[u0, (v - 1) % m, s0]) - (phi[u0, (v + 2) % m, s0] - phi[u0, (v - 2) % m, s0]))
                    gz += w * (8 * (phi[u0, v0, (s + 1) % m] - phi[u0, v0, (s - 1) % m]) - (phi[u0, v0, (s + 2) % m] - phi[u0, v0, (s - 2) % m]))
        p[n, 0] -= fac * gx / 12
        p[n, 1] -= fac * gy / 12
        p[n, 2] -= fac * gz / 12

def potential(x, green):
    rho = np.zeros((M,) * 3, np.float32)
    deposit(x, rho, M)
    rho *= float(M**3 / NP**3)
    rho -= 1
    rk = sf.rfftn(rho, workers=2, overwrite_x=True)
    del rho
    rk *= green
    return sf.irfftn(rk, s=(M,) * 3, workers=2, overwrite_x=True)

def integral(lo, hi, power):
    t = np.linspace(lo, hi, 200)
    return float(np.trapezoid(1 / (t**power * E(t)), t))

def main():
    a = schedule()
    print(len(a) - 1, "steps", flush=True)
    # inverse Laplacian in mesh units
    k1 = 2 * np.sin(np.pi * np.fft.fftfreq(M)).astype(np.float32)
    kz = 2 * np.sin(np.pi * np.fft.rfftfreq(M)).astype(np.float32)
    green = -(k1[:, None, None]**2 + k1[None, :, None]**2 + kz[None, None, :]**2)
    green[0, 0, 0] = 1
    green = (1 / green).astype(np.float32)
    green[0, 0, 0] = 0
    ck = os.path.join(WORK, "checkpoint.npz")
    if os.path.exists(ck):
        z = np.load(ck)
        x, p, start = z["x"], z["p"], int(z["step"])
        print("restart at step", start, flush=True)
    else:
        x, p = initial()
        start = 0
    phi = potential(x, green)
    for s in range(start, len(a) - 1):
        t0 = time.time()
        a0, a1 = a[s], a[s + 1]
        am = np.sqrt(a0 * a1)
        kick(x, p, phi, np.float32(1.5 * OM * integral(a0, am, 2)), M)
        x += p * np.float32(integral(a0, a1, 3))
        np.mod(x, np.float32(M), out=x)
        x[x >= M] = 0
        del phi
        phi = potential(x, green)
        kick(x, p, phi, np.float32(1.5 * OM * integral(am, a1, 2)), M)
        for zz in OUTS:
            if abs(a1 - 1 / (1 + zz)) < 1e-9:
                np.save(os.path.join(WORK, f"x_z{zz}.npy"), np.minimum(x * (65536 / M), 65535).astype(np.uint16))
                np.save(os.path.join(WORK, f"v_z{zz}.npy"), (p / np.float32(a1) * np.float32(L / M * 100)).astype(np.float16))   # km/s, peculiar
                print("saved z =", zz, flush=True)
        if s % 5 == 4:
            np.savez(ck + ".tmp.npz", x=x, p=p, step=s + 1)
            os.replace(ck + ".tmp.npz", ck)
        print(f"step {s + 1}/{len(a) - 1} a={a1:.4f} {time.time() - t0:.1f}s", flush=True)
    print("DONE", flush=True)

main()
