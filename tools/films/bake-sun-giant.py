"""The face of the red giant from a small "star in a box" convection run (the method of the CO5BOLD giant models,
far simpler): Boussinesq flow in a periodic cube, gravity towards the centre, heat put in at the core and lost in
a thin layer at radius R, motion damped outside the star. The radial speed and temperature just under the surface
are read on a longitude-latitude map over time. Simulated: the few huge cells and how they change. Chosen by eye:
Rayleigh number, brightness mapping. Output: sun-giant.vol (longitude, latitude, time), loops.
Run: python bake-sun-giant.py [cache.npy]   (about 12 minutes on 2 threads)"""
import importlib.util, os, sys, time
import numpy as np
from scipy import fft, ndimage

spec = importlib.util.spec_from_file_location("c", os.path.join(os.path.dirname(os.path.abspath(__file__)), "bake-sun-common.py"))
c = importlib.util.module_from_spec(spec); spec.loader.exec_module(c)
N, DT, R, W = 80, 0.022, 0.74, 2
NU, KA = 0.0022, 0.0022
SPIN, FRAMES, EVERY = 1300, 48, 14
MW, MH = 384, 192
cache = sys.argv[1] if len(sys.argv) > 1 else "sun-giant-raw.npy"


def run():
    x = (np.arange(N) / N * 2 - 1).astype(np.float32)
    Z, Y, X = np.meshgrid(x, x, x, indexing="ij")
    r = np.sqrt(X * X + Y * Y + Z * Z) + 1e-6
    rx, ry, rz = X / r, Y / r, Z / r
    ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
    inside = (1 - ss(R - 0.03, R + 0.05, r)).astype(np.float32)
    surf = np.exp(-((r - R) / 0.07) ** 2).astype(np.float32)
    # a convecting shell (the deep inside is held still), heated at its floor: cells about as wide as the shell is deep
    core = np.exp(-((r - 0.46) / 0.07) ** 2).astype(np.float32)
    inside *= ss(0.34, 0.46, r).astype(np.float32)
    damp = np.exp(-DT * 14 * (1 - inside)).astype(np.float32)
    k = (np.pi * fft.fftfreq(N) * N).astype(np.float32); kr = (np.pi * fft.rfftfreq(N) * N).astype(np.float32)
    KZ, KY, KX = k[:, None, None], k[None, :, None], kr[None, None, :]
    K2 = KX ** 2 + KY ** 2 + KZ ** 2; K2i = 1 / np.where(K2 == 0, 1, K2)
    ix = np.abs(fft.fftfreq(N) * N)
    keep = (ix[:, None, None] < N / 3) & (ix[None, :, None] < N / 3) & ((fft.rfftfreq(N) * N)[None, None, :] < N / 3)
    Ev = (np.exp(-NU * K2 * DT) * keep).astype(np.float32); Et = (np.exp(-KA * K2 * DT) * keep).astype(np.float32)
    F = lambda a: fft.rfftn(a, workers=W)
    B = lambda a: fft.irfftn(a, s=(N, N, N), workers=W)
    g = np.random.default_rng(11)
    th = (c.noise_field((N, N, N), 2.0, 3, 2, 10) * 0.15 * inside).astype(np.float32)
    uh = [np.zeros((N, N, N // 2 + 1), np.complex64) for _ in range(3)]
    Th = F(th)
    frames = []
    # where the surface is read
    lon = (np.arange(MW) + 0.5) / MW * 2 * np.pi - np.pi
    lat = np.pi / 2 - (np.arange(MH) + 0.5) / MH * np.pi
    LO, LA = np.meshgrid(lon, lat)
    rr = R * 0.84
    pts = np.stack([np.sin(LA), np.cos(LA) * np.cos(LO), np.cos(LA) * np.sin(LO)]) * rr  # z = pole, y, x
    idx = (pts + 1) * N / 2
    t0 = time.time()
    for step in range(SPIN + FRAMES * EVERY + 8 * EVERY + 1):
        u, v, w = (B(a) for a in uh)
        T = B(Th)
        ox = B(1j * (KY * uh[2] - KZ * uh[1])); oy = B(1j * (KZ * uh[0] - KX * uh[2])); oz = B(1j * (KX * uh[1] - KY * uh[0]))
        fx = F(v * oz - w * oy + T * rx * inside)
        fy = F(w * ox - u * oz + T * ry * inside)
        fz = F(u * oy - v * ox + T * rz * inside)
        ur = u * rx + v * ry + w * rz
        # heat: carried by the flow, unstable background, core source, surface loss
        src = ur * 1.6 * inside + 1.1 * core - T * surf * 2.2 - 0.6 * surf - T * (1 - inside) * 4
        ft = -1j * (KX * F(u * T) + KY * F(v * T) + KZ * F(w * T)) + F(src)
        uh = [a + DT * b for a, b in zip(uh, (fx, fy, fz))]
        div = (KX * uh[0] + KY * uh[1] + KZ * uh[2]) * K2i
        uh = [(uh[0] - KX * div) * Ev, (uh[1] - KY * div) * Ev, (uh[2] - KZ * div) * Ev]
        uh = [F(B(a) * damp) for a in uh]
        div = (KX * uh[0] + KY * uh[1] + KZ * uh[2]) * K2i
        uh = [(uh[0] - KX * div) * keep, (uh[1] - KY * div) * keep, (uh[2] - KZ * div) * keep]
        Th = (Th + DT * ft) * Et
        Th[0, 0, 0] = 0
        if step % 100 == 0:
            print(step, "u %.3f max %.2f T %.3f  %.0fs" % (ur.std(), np.abs(u).max(), T.std(), time.time() - t0), flush=True)
        if step >= SPIN and (step - SPIN) % EVERY == 0 and len(frames) < FRAMES + 8:
            frames.append(np.stack([ndimage.map_coordinates(a, idx, order=3, mode="wrap") for a in (ur, T)]).astype(np.float32))
    np.save(cache, np.stack(frames))


if not os.path.exists(cache):
    run()
F = np.load(cache)
out = F[:FRAMES].copy()
ex = len(F) - FRAMES
for i in range(ex):
    a = i / ex
    out[i] = F[i] * a + F[FRAMES + i] * (1 - a)
s = out[:, 0] / out[:, 0].std() * 0.6 + out[:, 1] / out[:, 1].std() * 0.5
s = (s - s.mean()) / s.std()
I = 0.5 + 0.5 * np.tanh(s * 0.75)
c.save_vol("sun-giant", c.u8(I), frames=FRAMES)
