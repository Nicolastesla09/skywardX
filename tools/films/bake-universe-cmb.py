#!/usr/bin/env python3
"""First light of "The universe": one Gaussian random sky drawn from the temperature power spectrum that CAMB computes for
Planck 2018 cosmology (lensed TT, up to multipole 2200), written as equirectangular pictures
assets/films/data/hd/cmb-sky_{2k,4k}.webp (grey 128 = mean, 0 and 255 = -4 and +4 standard deviations). It is a sky with the
right statistics, not the map the telescopes measured. Also writes universe-fog.vol.bin: two tiling 3D Gaussian random
fields used for the glowing plasma (a picture of fog, not a computed plasma).
usage: python bake-universe-cmb.py      (numpy, camb, ducc0, pillow; 1 minute)"""
import gzip, json, os
import numpy as np, camb, ducc0
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "films", "data", "hd")
pars = camb.set_params(H0=67.66, ombh2=0.02242, omch2=0.11933, ns=0.9665, As=2.105e-9, tau=0.0561, mnu=0.06, lmax=2500)
cl = camb.get_results(pars).get_cmb_power_spectra(pars, CMB_unit="muK", raw_cl=True)["total"][:, 0]
ell = np.arange(len(cl))
dl = cl * ell * (ell + 1) / (2 * np.pi)
print("first peak at l =", int(np.argmax(dl[50:400]) + 50), "height", round(float(dl[50:400].max())), "uK^2")

def sky(nphi, lmax, fwhm_l):
    rng = np.random.default_rng(1965)
    full = 2200
    # the same numbers for both sizes: the small sky is the large one seen less sharply
    a = (rng.standard_normal((full + 1, full + 1)) + 1j * rng.standard_normal((full + 1, full + 1))) / np.sqrt(2)
    r0 = rng.standard_normal(full + 1)
    alm = np.zeros((lmax + 1) * (lmax + 2) // 2, np.complex128)
    w = np.sqrt(cl[:lmax + 1]) * np.exp(-0.5 * (ell[:lmax + 1] / fwhm_l)**4)
    w[:2] = 0
    at = 0
    for m in range(lmax + 1):
        n = lmax + 1 - m
        alm[at:at + n] = (r0[m:lmax + 1] if m == 0 else a[m:lmax + 1, m]) * w[m:lmax + 1]
        at += n
    return ducc0.sht.experimental.synthesis_2d(alm=alm[None], spin=0, lmax=lmax, geometry="F1", ntheta=nphi // 2, nphi=nphi, nthreads=2)[0]

for tag, nphi, lmax, cut in (("4k", 4096, 2000, 1800), ("2k", 2048, 1000, 900)):
    t = sky(nphi, lmax, cut)
    s = float(np.sqrt(np.sum((2 * ell[2:2201] + 1) / (4 * np.pi) * cl[2:2201])))
    print(tag, "rms", round(float(t.std()), 1), "expected", round(s, 1), "uK")
    img = np.clip(t / (4 * s) * 127.5 + 128, 0, 255).astype(np.uint8)
    Image.fromarray(img, "L").save(os.path.join(OUT, f"cmb-sky_{tag}.webp"), quality=90, method=6)

N = 96
rng = np.random.default_rng(3000)
k = np.fft.fftfreq(N, 1 / N)
kk = np.sqrt(k[:, None, None]**2 + k[None, :, None]**2 + np.fft.rfftfreq(N, 1 / N)[None, None, :]**2)
kk[0, 0, 0] = 1
vol = np.zeros((N, N, N, 2), np.uint8)
for c, slope in enumerate((-3.3, -2.6)):
    amp = kk**(slope / 2) * np.exp(-(kk / 34)**4) * (kk >= 2)
    f = np.fft.irfftn(np.fft.rfftn(rng.standard_normal((N, N, N))) * amp, s=(N,) * 3, axes=(0, 1, 2))
    f /= f.std()
    vol[..., c] = np.clip(f * 48 + 128, 0, 255)
with gzip.GzipFile(os.path.join(OUT, "universe-fog.vol.bin"), "wb", 9, mtime=0) as g:
    g.write(vol.tobytes())
json.dump({"size": [N, N, N], "channels": 2, "scale": 1 / 255, "bias": 0}, open(os.path.join(OUT, "universe-fog.vol.json"), "w"))
