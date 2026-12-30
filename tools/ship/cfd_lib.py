"""Reading the solver's files and running it (SKY-229, airflow station)."""
import os, subprocess, numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))


def build(work):
    exe = os.path.join(work, "cfd_euler")
    src = os.path.join(HERE, "cfd_euler.c")
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(src):
        subprocess.run(["gcc", "-O3", "-march=native", "-ffast-math", "-fopenmp", "-o", exe, src, "-lm"], check=True)
    return exe


def run(work, out, **kw):
    exe = build(work)
    args = [f"{k}={v}" for k, v in kw.items()] + [f"out={out}"]
    env = dict(os.environ, OMP_NUM_THREADS=os.environ.get("OMP_NUM_THREADS", "2"))
    r = subprocess.run(["nice", exe] + args, env=env, stderr=subprocess.PIPE, text=True, check=True)
    with open(out + ".log", "w") as f:
        f.write(" ".join(args) + "\n" + r.stderr)
    return r.stderr


class Field:
    def __init__(self, path):
        with open(path, "rb") as f:
            n = np.fromfile(f, np.int32, 3)
            self.x, self.y, self.z = (np.fromfile(f, np.float32, k).astype(float) for k in n)
            d = np.fromfile(f, np.float32).reshape(7, n[2], n[1], n[0])
        self.rho, self.u, self.v, self.w, self.p, self.T, self.sdf = d

    def at(self, name, pts, fluid=True):
        """trilinear values at points (n,3) as x,y,z; x is mirrored; solid corners are left out"""
        a = getattr(self, name)
        pts = np.asarray(pts, float)
        ix, fx = self._loc(self.x, np.abs(pts[:, 0]))
        iy, fy = self._loc(self.y, pts[:, 1])
        iz, fz = self._loc(self.z, pts[:, 2])
        s = np.zeros(len(pts)); sw = np.zeros(len(pts))
        for k in (0, 1):
            for j in (0, 1):
                for i in (0, 1):
                    w = (fx if i else 1 - fx) * (fy if j else 1 - fy) * (fz if k else 1 - fz) + 1e-6
                    if fluid:
                        w = w * (self.sdf[iz + k, iy + j, ix + i] >= 0)
                    s += w * a[iz + k, iy + j, ix + i]; sw += w
        return np.where(sw > 0, s / np.maximum(sw, 1e-30), np.nan)

    @staticmethod
    def _loc(c, v):
        i = np.clip(np.searchsorted(c, v) - 1, 0, len(c) - 2)
        return i, np.clip((v - c[i]) / (c[i + 1] - c[i]), 0, 1)

    def standoff(self, start, out_dir, p_inf, p_post, far=30.0, step=0.02):
        """distance from the surface point `start` along out_dir to where the pressure crosses halfway to the shock value"""
        s = np.arange(0.0, far, step)
        p = self.at("p", np.asarray(start) + s[:, None] * np.asarray(out_dir), fluid=False)
        mid = 0.5 * (p_inf + p_post)
        hit = np.nonzero(p > mid)[0]
        return s[hit[-1]] if len(hit) else 0.0
