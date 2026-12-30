"""SKY-229 package F: packs the two baked files of the station "Future".
   python tools/ship/future_bake.py <scratch dir>     (needs bpy for mathutils, numpy and a C compiler)
     data/future_crack.bin    the two molecular dynamics runs of future_md.c
     data/future_gyroid.bin   one periodic cell of a graphene gyroid: atoms on the surface, three bonds each
   Format of both: gzip of [uint32 headlen][json head][arrays]; offsets in the head are from the end of the head."""
import gzip, json, os, struct, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "assets", "lab", "ship", "data")
TMP = sys.argv[1] if len(sys.argv) > 1 else "/tmp"


def write(name, head, blobs):
    off, body = 0, b""
    for key, arr in blobs:
        b = arr.tobytes()
        head[key] = [off, int(arr.size), arr.dtype.name]
        b += b"\0" * (-len(b) % 4)
        off += len(b)
        body += b
    h = json.dumps(head, separators=(",", ":")).encode()
    h += b" " * (-len(h) % 4)
    path = os.path.join(DATA, name)
    with open(path, "wb") as f:
        f.write(gzip.compress(struct.pack("<I", len(h)) + h + body, 9, mtime=0))
    print(name, os.path.getsize(path), "bytes")


# ------------------------------------------------------------------ cracks
def load_md(path):
    d = open(path, "rb").read()
    n, nf, W, H = struct.unpack("<iiff", d[:16])
    o, frames = 16, []
    for _ in range(nf):
        s, sig = struct.unpack("<ff", d[o:o + 8])
        o += 8
        frames.append((s, sig, np.frombuffer(d, np.float32, n * 3, o).reshape(n, 3)))
        o += n * 12
    return n, W, H, frames


def run_md():
    exe = os.path.join(TMP, "future_md")
    subprocess.run(["cc", "-O2", "-ffast-math", "-o", exe, os.path.join(HERE, "future_md.c"), "-lm"], check=True)
    peaks = []
    for a in (0.75, 1.25, 2.0):
        out = subprocess.run([exe, "graphene", str(a), os.path.join(TMP, "g_%s.raw" % a)], check=True, capture_output=True, text=True)
        half, peak, W, H, n = out.stdout.split()
        peaks.append([a, float(peak), float(W)])
    raw = os.path.join(TMP, "m.raw")
    if not os.path.exists(raw):
        subprocess.run([exe, "metal", raw], check=True, stderr=subprocess.DEVNULL)
    return peaks


def crack():
    peaks = run_md()
    head, blobs = {"griffith": peaks}, []
    for key, path, step in (("g", os.path.join(TMP, "g_1.25.raw"), 1), ("m", os.path.join(TMP, "m.raw"), 1)):
        n, W, H, frames = load_md(path)
        frames = frames[::step]
        x0 = frames[0][2][:, :2].copy()
        span = max(np.abs(f[2][:, :2]).max() for f in frames) * 1.001
        q = np.stack([np.round(f[2][:, :2] / span * 32000) for f in frames]).astype(np.int16)
        d = q.copy()
        d[1:] -= q[:-1]                    # steps between frames pack far better
        head[key] = {"n": n, "frames": len(frames), "W": W, "H": H, "span": float(span),
                     "strain": [round(float(f[0]), 5) for f in frames], "stress": [round(float(f[1]), 3) for f in frames]}
        blobs.append((key + "Pos", d))
        if key == "g":
            # the first bonds of the sheet, those across the crack already cut
            c = frames[0][2][:, 2]
            bonds = []
            R0 = 0.139
            order = np.argsort(x0[:, 0])
            for ii, i in enumerate(order):
                for j in order[ii + 1:]:
                    if x0[j, 0] - x0[i, 0] > 1.25 * R0:
                        break
                    if np.hypot(*(x0[j] - x0[i])) < 1.25 * R0:
                        bonds.append((i, j))
            bonds = np.array(bonds)
            a = head[key]
            mid = (x0[bonds[:, 0]] + x0[bonds[:, 1]]) / 2
            across = np.abs(x0[bonds[:, 0], 1] - x0[bonds[:, 1], 1]) > 0.9 * R0
            ycut = mid[across][np.argmin(np.abs(mid[across][:, 1]))][1]
            cut = ((x0[bonds[:, 0], 1] - ycut) * (x0[bonds[:, 1], 1] - ycut) < 0) & (np.abs(mid[:, 0]) < 1.25)
            bonds = bonds[~cut]
            a["bonds"] = len(bonds)
            assert abs(np.bincount(bonds.ravel(), minlength=n).astype(float) - c).mean() < 0.05
            blobs.append(("gBond", bonds.astype(np.uint16)))
        else:
            lost = np.stack([f[2][:, 2] for f in frames]).astype(np.uint8)
            blobs.append(("mLost", lost))
    write("future_crack.bin", head, blobs)


# ------------------------------------------------------------------ gyroid
L = 6.0    # nm, the period of the cell
KW = 2 * np.pi / L


def fval(p):
    x, y, z = (p * KW).T
    return np.sin(x) * np.cos(y) + np.sin(y) * np.cos(z) + np.sin(z) * np.cos(x)


def grad(p):
    x, y, z = (p * KW).T
    return KW * np.stack([np.cos(x) * np.cos(y) - np.sin(z) * np.sin(x),
                          -np.sin(x) * np.sin(y) + np.cos(y) * np.cos(z),
                          -np.sin(y) * np.sin(z) + np.cos(z) * np.cos(x)], 1)


def project(p, n=4):
    for _ in range(n):
        g = grad(p)
        p = p - (fval(p) / np.maximum((g * g).sum(1), 1e-9))[:, None] * g
    return p % L


def mimg(d):
    return d - L * np.round(d / L)


def area_of_cell():
    # 3.091 L^2 for the gyroid; measured here from the level set on a grid: integral of |grad f| delta(f)
    m = 96
    g = (np.arange(m) + 0.5) * L / m
    p = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1).reshape(-1, 3)
    eps = 0.04
    d = np.maximum(0, 1 - np.abs(fval(p)) / eps) / eps
    return float((d * np.linalg.norm(grad(p), axis=1)).sum() * (L / m) ** 3)


def gyroid():
    import bpy  # noqa: F401  (brings mathutils)
    from mathutils.geometry import delaunay_2d_cdt
    from mathutils import Vector
    rng = np.random.default_rng(3)
    A = area_of_cell()
    V = int(round(A * 38.2 / 2))
    a = np.sqrt(2 * A / (np.sqrt(3) * V))
    p = project(rng.random((V * 3, 3)) * L, 8)
    p = p[rng.permutation(len(p))][:V]
    for it in range(420):
        d = mimg(p[:, None, :] - p[None, :, :]).astype(np.float32)
        r2 = (d * d).sum(-1)
        np.fill_diagonal(r2, 1e9)
        i, j = np.nonzero(r2 < (1.45 * a) ** 2)
        r = np.sqrt(r2[i, j])
        f = np.zeros_like(p)
        np.add.at(f, i, d[i, j] / r[:, None] * ((1.45 * a - r))[:, None])
        step = 0.3 if it < 330 else 0.12
        p = project(p + step * f + (rng.normal(0, 0.012 * a, p.shape) if it < 200 else 0), 3)
    # triangles: the Delaunay triangles of each point's neighbours laid flat on its tangent plane
    d = mimg(p[:, None, :] - p[None, :, :])
    r = np.sqrt((d * d).sum(-1))
    votes = {}
    nrm = grad(p)
    nrm /= np.linalg.norm(nrm, axis=1)[:, None]
    for i in range(V):
        near = np.nonzero(r[i] < 2.2 * a)[0]
        near = near[near != i]
        e1 = np.cross(nrm[i], [1, 0, 0] if abs(nrm[i][0]) < 0.8 else [0, 1, 0])
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(nrm[i], e1)
        rel = -d[i, near]
        pts = [Vector((0.0, 0.0))] + [Vector((float(q @ e1), float(q @ e2))) for q in rel]
        out = delaunay_2d_cdt(pts, [], [], 0, 1e-9)
        ids = [i] + list(near)
        for tri in out[2]:
            if len(tri) == 3:
                t = [ids[out[3][k][0]] for k in tri]
                if i in t:
                    key = tuple(sorted(t))
                    votes[key] = votes.get(key, 0) + 1
    tris = [t for t, c in votes.items() if c >= 2]
    # every edge may carry only two triangles; take the best-voted, then the roundest
    def quality(t):
        P = p[t[0]] + np.array([mimg(p[k] - p[t[0]]) for k in t])
        e = [np.linalg.norm(P[k] - P[(k + 1) % 3]) for k in range(3)]
        return min(e) / max(e)
    tris.sort(key=lambda t: (-votes[t], -quality(t)))
    edge, keep = {}, []
    for t in tris:
        es = [(t[0], t[1]), (t[1], t[2]), (t[0], t[2])]
        if any(len(edge.get(e, ())) >= 2 for e in es):
            continue
        for e in es:
            edge.setdefault(e, []).append(len(keep))
        keep.append(t)
    # edge flips: turn an edge when that brings the four corners nearer to six neighbours (fewer 4 and 8 rings)
    T = [list(t) for t in keep]
    faces = {}
    for f, t in enumerate(T):
        for k in range(3):
            faces.setdefault(frozenset((t[k], t[(k + 1) % 3])), set()).add(f)
    deg = np.zeros(V, int)
    for e in faces:
        for v in e:
            deg[v] += 1
    for sweep in range(30):
        flips = 0
        for e in list(faces):
            fs = faces.get(e)
            if not fs or len(fs) != 2:
                continue
            f, g = fs
            a_, b_ = tuple(e)
            c = next(v for v in T[f] if v not in e)
            d_ = next(v for v in T[g] if v not in e)
            if c == d_ or frozenset((c, d_)) in faces:
                continue
            before = sum((deg[v] - 6) ** 2 for v in (a_, b_, c, d_))
            after = (deg[a_] - 7) ** 2 + (deg[b_] - 7) ** 2 + (deg[c] - 5) ** 2 + (deg[d_] - 5) ** 2
            if after >= before or np.linalg.norm(mimg(p[c] - p[d_])) > 2.3 * a:
                continue
            for h in (f, g):
                for k in range(3):
                    faces[frozenset((T[h][k], T[h][(k + 1) % 3]))].discard(h)
            del faces[e]
            T[f], T[g] = [c, d_, a_], [c, d_, b_]
            for h in (f, g):
                for k in range(3):
                    faces.setdefault(frozenset((T[h][k], T[h][(k + 1) % 3])), set()).add(h)
            deg[a_] -= 1
            deg[b_] -= 1
            deg[c] += 1
            deg[d_] += 1
            flips += 1
        if not flips:
            break
    edge = {tuple(sorted(e)): sorted(v) for e, v in faces.items() if v}
    T = np.array(T)
    n = len(T)
    base = p[T[:, 0]]
    at = project(base + (mimg(p[T[:, 1]] - base) + mimg(p[T[:, 2]] - base)) / 3, 5)
    bonds = np.array([v for v in edge.values() if len(v) == 2])
    # relax: bond 0.142 nm, the next neighbour along two bonds 0.246 nm, stay on the surface
    adj = [[] for _ in range(n)]
    for i, j in bonds:
        adj[i].append(j)
        adj[j].append(i)
    second = np.array([(u, w) for v in adj for k, u in enumerate(v) for w in v[k + 1:]])
    for _ in range(500):
        f = np.zeros_like(at)
        for pairs, rest, k in ((bonds, 0.142, 0.22), (second, 0.246, 0.10)):
            dv = mimg(at[pairs[:, 1]] - at[pairs[:, 0]])
            ln = np.linalg.norm(dv, axis=1)
            g = k * ((ln - rest) / np.maximum(ln, 1e-6))[:, None] * dv
            np.add.at(f, pairs[:, 0], g)
            np.add.at(f, pairs[:, 1], -g)
        at = project(at + f, 2)
    ln = np.linalg.norm(mimg(at[bonds[:, 1]] - at[bonds[:, 0]]), axis=1)
    deg = np.array([len(v) for v in adj])
    ring = np.bincount(np.bincount(T.ravel(), minlength=V))
    stats = {"area_nm2": round(A, 1), "atoms": n, "atoms_per_nm2": round(n / A, 1), "three": round(float((deg == 3).mean()), 4),
             "bond_mean": round(float(ln.mean()), 4), "bond_sd": round(float(ln.std()), 4),
             "rings": {str(k): int(c) for k, c in enumerate(ring) if c}}
    print(stats)
    img = np.round((at[bonds[:, 0]] + mimg(at[bonds[:, 1]] - at[bonds[:, 0]]) - at[bonds[:, 1]]) / L).astype(np.int8)
    ng = grad(at)
    ng /= np.linalg.norm(ng, axis=1)[:, None]
    write("future_gyroid.bin", {"L": L, "n": n, "bonds": len(bonds), "stats": stats},
          [("pos", np.round(at / L * 65535).astype(np.uint16)), ("nrm", np.round(ng * 127).astype(np.int8)),
           ("bond", bonds.astype(np.uint16)), ("image", img)])


if __name__ == "__main__":
    what = sys.argv[2:] or ["crack", "gyroid"]
    if "gyroid" in what:
        gyroid()
    if "crack" in what:
        crack()
