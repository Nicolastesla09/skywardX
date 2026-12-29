#!/usr/bin/env python3
"""The burst of the first star: a real 3D hydrodynamic run (compressible Euler, gamma = 5/3, MUSCL-Hancock with HLL fluxes,
176^3 cells) of fast ejecta with uneven density ploughing into a thin dense shell and the gas beyond it. It grows a forward
shock, a reverse shock and Rayleigh-Taylor fingers between them. Units are arbitrary and the star is not modelled; the film
scales the result in size. Writes assets/films/data/hd/universe-nova{0,1}.vol.bin: channels log10 density, temperature
(p / density), share of ejecta, unused.
usage: python bake-universe-nova.py WORKDIR   (numpy, numba, scipy; about 6 minutes on 2 cores)"""
import gzip, json, os, sys, time
os.environ.setdefault("NUMBA_NUM_THREADS", "2")
import numpy as np, numba as nb
from scipy.ndimage import gaussian_filter, zoom

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "films", "data", "hd")
N, G = 176, 5.0 / 3.0

@nb.njit(inline="always", fastmath=True)
def mm(a, b):
    if a * b <= 0:
        return 0.0
    s = a + b
    return 2 * a * b / s                       # van Leer: keeps the fingers sharp

@nb.njit(parallel=True, fastmath=True)
def sweep(U, out, ax, dtdx):
    """U: (6, n, n, n) conserved rho, mx, my, mz, E, rho*scalar; one direction"""
    n = U.shape[1]
    other = ((1, 2), (0, 2), (0, 1))
    for a in nb.prange(n):
        W = np.empty((n + 4, 6), np.float32)
        F = np.empty((n + 1, 6), np.float32)
        ql = np.empty(6, np.float32)
        qr = np.empty(6, np.float32)
        for b in range(n):
            for i in range(-2, n + 2):
                c = min(max(i, 0), n - 1)
                if ax == 0:
                    r, mx, my, mz, E, s = U[0, c, a, b], U[1, c, a, b], U[2, c, a, b], U[3, c, a, b], U[4, c, a, b], U[5, c, a, b]
                elif ax == 1:
                    r, mx, my, mz, E, s = U[0, a, c, b], U[2, a, c, b], U[1, a, c, b], U[3, a, c, b], U[4, a, c, b], U[5, a, c, b]
                else:
                    r, mx, my, mz, E, s = U[0, a, b, c], U[3, a, b, c], U[1, a, b, c], U[2, a, b, c], U[4, a, b, c], U[5, a, b, c]
                u, v, w = mx / r, my / r, mz / r
                p = max((G - 1) * (E - 0.5 * r * (u * u + v * v + w * w)), 1e-6)
                W[i + 2, 0], W[i + 2, 1], W[i + 2, 2], W[i + 2, 3], W[i + 2, 4], W[i + 2, 5] = r, u, v, w, p, s / r
            for f in range(n + 1):
                # face between cells f-1 and f: predictor half step on each side
                for side in range(2):
                    i = f + 1 + side
                    sl = np.empty(6, np.float32)
                    for k in range(6):
                        sl[k] = mm(W[i, k] - W[i - 1, k], W[i + 1, k] - W[i, k])
                    r, u, p = W[i, 0], W[i, 1], W[i, 4]
                    q = ql if side == 0 else qr
                    sign = 0.5 if side == 0 else -0.5
                    h = 0.5 * dtdx
                    q[0] = W[i, 0] + sign * sl[0] - h * (u * sl[0] + r * sl[1])
                    q[1] = W[i, 1] + sign * sl[1] - h * (u * sl[1] + sl[4] / r)
                    q[2] = W[i, 2] + sign * sl[2] - h * u * sl[2]
                    q[3] = W[i, 3] + sign * sl[3] - h * u * sl[3]
                    q[4] = W[i, 4] + sign * sl[4] - h * (u * sl[4] + G * p * sl[1])
                    q[5] = W[i, 5] + sign * sl[5] - h * u * sl[5]
                    if q[0] <= 1e-5 or q[4] <= 1e-7:
                        for k in range(6):
                            q[k] = W[i, k]
                rl, ul, pl, rr, ur, pr = ql[0], ql[1], ql[4], qr[0], qr[1], qr[4]
                cl, cr = np.sqrt(G * pl / rl), np.sqrt(G * pr / rr)
                sL, sR = min(ul - cl, ur - cr), max(ul + cl, ur + cr)
                El = pl / (G - 1) + 0.5 * rl * (ul * ul + ql[2]**2 + ql[3]**2)
                Er = pr / (G - 1) + 0.5 * rr * (ur * ur + qr[2]**2 + qr[3]**2)
                # HLLC
                sS = (pr - pl + rl * ul * (sL - ul) - rr * ur * (sR - ur)) / (rl * (sL - ul) - rr * (sR - ur))
                if sS >= 0:
                    r, u, v, w, p, E, s, S = rl, ul, ql[2], ql[3], pl, El, ql[5], sL
                else:
                    r, u, v, w, p, E, s, S = rr, ur, qr[2], qr[3], pr, Er, qr[5], sR
                F[f, 0], F[f, 1], F[f, 2], F[f, 3], F[f, 4], F[f, 5] = r * u, r * u * u + p, r * u * v, r * u * w, u * (E + p), r * u * s
                if (sS >= 0 and S < 0) or (sS < 0 and S > 0):
                    rs = r * (S - u) / (S - sS)
                    Es = rs * (E / r + (sS - u) * (sS + p / (r * (S - u))))
                    F[f, 0] += S * (rs - r)
                    F[f, 1] += S * (rs * sS - r * u)
                    F[f, 2] += S * (rs * v - r * v)
                    F[f, 3] += S * (rs * w - r * w)
                    F[f, 4] += S * (Es - E)
                    F[f, 5] += S * (rs * s - r * s)
            for c in range(n):
                d0 = dtdx * (F[c + 1, 0] - F[c, 0])
                d1 = dtdx * (F[c + 1, 1] - F[c, 1])
                d2 = dtdx * (F[c + 1, 2] - F[c, 2])
                d3 = dtdx * (F[c + 1, 3] - F[c, 3])
                d4 = dtdx * (F[c + 1, 4] - F[c, 4])
                d5 = dtdx * (F[c + 1, 5] - F[c, 5])
                if ax == 0:
                    out[0, c, a, b] -= d0; out[1, c, a, b] -= d1; out[2, c, a, b] -= d2; out[3, c, a, b] -= d3; out[4, c, a, b] -= d4; out[5, c, a, b] -= d5
                elif ax == 1:
                    out[0, a, c, b] -= d0; out[2, a, c, b] -= d1; out[1, a, c, b] -= d2; out[3, a, c, b] -= d3; out[4, a, c, b] -= d4; out[5, a, c, b] -= d5
                else:
                    out[0, a, b, c] -= d0; out[3, a, b, c] -= d1; out[1, a, b, c] -= d2; out[2, a, b, c] -= d3; out[4, a, b, c] -= d4; out[5, a, b, c] -= d5

def noise(seed, lo, hi):
    r = np.random.default_rng(seed)
    k = np.fft.fftfreq(N, 1 / N)
    kk = np.sqrt(k[:, None, None]**2 + k[None, :, None]**2 + np.fft.rfftfreq(N, 1 / N)[None, None, :]**2)
    f = np.fft.irfftn(np.fft.rfftn(r.standard_normal((N,) * 3)) * ((kk >= lo) & (kk <= hi)), s=(N,) * 3, axes=(0, 1, 2))
    return (f / f.std()).astype(np.float32)

def max_speed(U):
    r = U[0]
    u = [U[i] / r for i in (1, 2, 3)]
    p = np.maximum((G - 1) * (U[4] - 0.5 * r * (u[0]**2 + u[1]**2 + u[2]**2)), 1e-6)
    c = np.sqrt(G * p / r)
    return float(max(np.max(np.abs(v) + c) for v in u))

def save(U, i):
    r = U[0]
    u = [U[j] / r for j in (1, 2, 3)]
    p = np.maximum((G - 1) * (U[4] - 0.5 * r * (u[0]**2 + u[1]**2 + u[2]**2)), 1e-6)
    s = U[5] / r
    f = 128 / N
    ld = zoom(np.log10(r), f, order=1)
    T = zoom(np.log10(p / r + 1e-5), f, order=1)
    s = zoom(s, f, order=1)
    hi = float(np.percentile(T, 99.7))
    a = np.stack([np.clip((ld + 1.3) / 2.8 * 255, 0, 255), np.clip((T - hi + 2.6) / 2.6 * 255, 0, 255), np.clip(s * 255, 0, 255)], -1).astype(np.uint8)
    a = np.concatenate([a.transpose(2, 1, 0, 3), np.zeros((128, 128, 128, 1), np.uint8)], -1)     # four bytes a voxel
    with gzip.GzipFile(os.path.join(OUT, f"universe-nova{i}.vol.bin"), "wb", 9, mtime=0) as g:
        g.write(a.tobytes())
    json.dump({"size": [128, 128, 128], "channels": 4, "scale": 1 / 255, "bias": 0}, open(os.path.join(OUT, f"universe-nova{i}.vol.json"), "w"))
    print("saved", i, "density", round(float(r.min()), 3), round(float(r.max()), 2), os.path.getsize(os.path.join(OUT, f"universe-nova{i}.vol.bin")) // 1024, "KB", flush=True)

def main():
    dx = 2.0 / N
    x = (np.arange(N) + 0.5) * dx - 1
    X, Y, Z = np.meshgrid(x, x, x, indexing="ij")
    R = np.sqrt(X * X + Y * Y + Z * Z).astype(np.float32)
    n1, n2, n3 = noise(5, 3, 7), noise(6, 8, 18), noise(7, 16, 40)
    r0 = 0.16
    inside = 0.5 - 0.5 * np.tanh((R - r0 * (1 + 0.10 * n1 + 0.05 * n2)) / (1.5 * dx))
    ej = 90.0 * np.exp(0.45 * n1 + 0.35 * n2 + 0.2 * n3)
    ej *= (0.7 / (4 / 3 * np.pi * r0**3)) / float((ej * inside).sum() * dx**3) * 90.0 / 90.0
    ej = ej / 1.0
    mass = float((ej * inside).sum() * dx**3)
    ej *= 0.7 / mass
    shell = 3.5 * np.exp(-((R - 0.34 - 0.012 * n1) / 0.035)**2) * np.exp(0.35 * n2)
    rho = (inside * ej + (1 - inside) * (1.0 * np.exp(0.12 * n2) + shell)).astype(np.float32)
    V = 3.0
    vr = inside * V * np.clip(R / r0, 0, 1.25)
    U = np.zeros((6, N, N, N), np.float32)
    U[0] = rho
    for i, C in enumerate((X, Y, Z)):
        U[1 + i] = rho * vr * (C / np.maximum(R, 1e-6))
    p = 0.01 + inside * 0.6
    U[4] = p / (G - 1) + 0.5 * rho * vr * vr
    U[5] = rho * inside
    del X, Y, Z, n1, n2, n3, shell, ej, vr
    t, step, shots = 0.0, 0, []
    front = 0.0
    while True:
        t0 = time.time()
        dt = 0.38 * dx / max_speed(U)
        order = (0, 1, 2) if step % 2 == 0 else (2, 1, 0)
        for ax in order:
            V1 = U.copy()
            sweep(U, V1, ax, np.float32(dt / dx))
            U = V1
            np.maximum(U[0], 1e-4, out=U[0])
        t += dt
        step += 1
        if step % 10 == 0:
            dense = (np.abs(U[1]) + np.abs(U[2]) + np.abs(U[3])) / U[0] > 0.05
            front = float(R[dense].max())
            print("step", step, "t", round(t, 3), "front", round(front, 2), "rho max", round(float(U[0].max()), 1), f"{time.time() - t0:.2f}s", flush=True)
            if front > 0.62 and not shots:
                save(U, 0)
                shots.append(t)
            if front > 0.93 or step > 1400:
                save(U, 1)
                break
    print("DONE", flush=True)

main()
