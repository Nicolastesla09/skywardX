"""SKY-229 D: packs the raw runs of heal_pd.c into what the station loads.
  python heal_bake.py <folder of s_W_D_V.bin and i_W.bin> <check.json> <assets/lab/ship/data>
A struck wall is stored as: which piece every particle ends in; each piece's shift and turn at every frame; what is left
of the motion (bending) on a coarse grid; a velocity for each loose particle; damage, its time and the crack's width per
particle. So the picture moves as the solver moved it, in a fiftieth of the bytes."""
import gzip, json, sys
from pathlib import Path
import numpy as np

NX, NY, DX, HT, LX = 360, 48, 0.5e-3, 0.024, 0.180
N = NX * NY
GX, GY, STEP = NX // 8 + 1, NY // 8 + 1, 8          # the coarse grid of the leftover motion
ix, iy = np.arange(N) % NX, np.arange(N) // NX
X = np.stack([-LX / 2 + (ix + 0.5) * DX, (iy + 0.5) * DX], 1)


def load(path):
    b = Path(path).read_bytes()
    _, _, frames, wall, ncurve, _ = np.frombuffer(b, np.int32, 6)
    o = 24
    def take(t, n):
        nonlocal o
        a = np.frombuffer(b, t, n, o); o += a.nbytes; return a
    head, pos, dam = [], [], []
    for _k in range(frames + 1):
        head.append(take(np.float32, 5)); pos.append(take(np.float32, 2 * N).reshape(N, 2)); dam.append(take(np.uint8, N))
    r = dict(wall=int(wall), head=np.array(head), pos=np.array(pos), dam=np.array(dam))
    r["onset"], r["open"], r["lab"] = take(np.float32, N), take(np.float32, N), take(np.int32, N)
    r["mt"], r["bl"] = take(np.uint8, N), take(np.uint8, N)
    r["out"] = take(np.float64, 10); r["curve"] = take(np.float64, 2 * ncurve).reshape(2, ncurve)
    return r


def pieces(r):
    lab, pos = r["lab"], r["pos"]
    ids, inv, count = np.unique(lab, return_inverse=True, return_counts=True)
    big = count[inv] >= 6
    order = ids[count >= 6]
    piece = np.full(N, 65535, np.uint16)
    piece[big] = np.searchsorted(order, lab[big])
    P = len(order)
    cen = np.zeros((P, 2)); n = np.bincount(piece[big], minlength=P)
    for c in range(2):
        cen[:, c] = np.bincount(piece[big], X[big, c], P) / n
    q = X[big] - cen[piece[big]]
    F = len(pos)
    motion = np.zeros((F, P, 3))
    res = np.zeros((F, GY, GX, 2))
    gi = np.clip((ix + STEP // 2) // STEP, 0, GX - 1); gj = np.clip((iy + STEP // 2) // STEP, 0, GY - 1)
    cell = (gj * GX + gi)[big]
    for k in range(F):
        p = pos[k][big].astype(float)
        m = np.stack([np.bincount(piece[big], p[:, c], P) / n for c in range(2)], 1)
        d = p - m[piece[big]]
        cr = np.bincount(piece[big], q[:, 0] * d[:, 1] - q[:, 1] * d[:, 0], P)
        dt = np.bincount(piece[big], q[:, 0] * d[:, 0] + q[:, 1] * d[:, 1], P)
        th = np.arctan2(cr, dt)
        motion[k, :, :2] = m - cen; motion[k, :, 2] = th
        c, s = np.cos(th)[piece[big]], np.sin(th)[piece[big]]
        fit = m[piece[big]] + np.stack([c * q[:, 0] - s * q[:, 1], s * q[:, 0] + c * q[:, 1]], 1)
        e = p - fit
        w = np.bincount(cell, minlength=GX * GY)
        for a in range(2):
            res[k, :, :, a] = (np.bincount(cell, np.clip(e[:, a], -1.5e-3, 1.5e-3), GX * GY) / np.maximum(w, 1)).reshape(GY, GX)
    return piece, cen, motion, res


def leak(r, piece):
    """the narrowest clear width through the wall once the air has pushed the small rubble out, m (0 if nothing passes).
    Rubble: pieces no longer joined to the frame and under 200 particles (50 mm2 of the cut). Whole blocks stay."""
    p = r["pos"][-1].astype(float)
    attached = np.unique(r["lab"][(ix < 4) | (ix >= NX - 4)])
    free = ~np.isin(r["lab"], attached)
    gone = free & ((np.abs(p[:, 1] - X[:, 1]) > 1.5e-3) | (p[:, 1] < 0) | (p[:, 1] > HT))
    _, inv, count = np.unique(r["lab"], return_inverse=True, return_counts=True)
    keep = ~(gone | (free & (count[inv] < 200)))
    h = DX / 5
    xs = 0.09
    W, H = int(xs / h), int(HT / h)
    img = np.zeros((H, W), bool)
    cx = ((p[keep, 0] + xs / 2) / h).astype(int); cy = (p[keep, 1] / h).astype(int)
    for a in range(-3, 3):
        for b in range(-3, 3):
            x, y = cx + a, cy + b
            ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
            img[y[ok], x[ok]] = True
    empty = ~img[8:H - 8]
    reach = empty[-1].copy()                        # from the outer face inwards
    for row in empty[::-1]:
        cur = reach & row
        while True:
            grow = (cur | np.roll(cur, 1) | np.roll(cur, -1)) & row
            if (grow == cur).all():
                break
            cur = grow
        reach = cur
        if not reach.any():
            return 0.0, gone
    return float(empty.sum(1).min() * h), gone


def pack(r, out):
    piece, cen, motion, res = pieces(r)
    head, pos, on = r["head"], r["pos"], r["onset"]
    F = len(pos)
    loose = piece == 65535
    # a loose particle: still until it breaks away, then straight on (nothing in space stops it)
    end = F - 2                                     # last frame of the strike itself, before the settling
    t_end = head[end, 0]
    t0 = np.where(on[loose] >= 0, on[loose], 0)
    vel = (pos[end][loose] - X[loose]) / np.maximum(t_end - t0, 4e-6)[:, None]
    dam = r["dam"][-1]
    onk = np.where(on < 0, 255, np.searchsorted(head[:, 0], on).clip(0, F - 1)).astype(np.uint8)
    w = r["open"]
    opn = np.where(w > 0.2e-6, 1 + np.round(254 * np.clip(np.log(np.maximum(w, 1e-6) / 1e-6) / np.log(2000), 0, 1)), 0).astype(np.uint8)
    q = lambda a, u: np.clip(np.round(a / u), -32767, 32767).astype(np.int16)
    mo = np.concatenate([q(motion[:, :, :2], 2e-6), q(motion[:, :, 2:], 2e-4)], 2)
    with gzip.open(out, "wb", 9) as f:
        f.write(np.array([F, len(cen), int(loose.sum()), 0], np.int32).tobytes())
        f.write(head[:, :3].astype(np.float32).tobytes())          # t s, pellet x, y m
        f.write(cen.astype(np.float32).tobytes())
        f.write(piece.tobytes())
        f.write((dam // 16 * 17).astype(np.uint8).tobytes()); f.write(onk.tobytes()); f.write((opn // 4 * 4).astype(np.uint8).tobytes())
        if len(cen) & 1:
            pass
        f.write(np.diff(mo, axis=0, prepend=0).astype(np.int16).tobytes())        # as changes from frame to frame
        f.write(np.diff(q(res, 4e-6), axis=0, prepend=0).astype(np.int16).tobytes())
        f.write(q(vel, 0.02).tobytes())
    width, gone = leak(r, piece)
    ke0, ke1, frac, plastic, crack, b_struck, b_healed, nh, nb, _dt = r["out"]
    cracked = (dam >= 90) & (r["mt"] == 0)
    widths = w[cracked] * 1e6
    bins = [float((widths <= v).mean()) if cracked.any() else 1.0 for v in (1, 2, 5, 10, 20, 50, 100)]
    hit = 0
    if r["wall"]:
        for b in range(7):
            m = (r["bl"] == b) & (r["mt"] == 0)
            hit += int((dam[m] > 90).mean() > 0.02)
    far = np.abs(X[(dam > 110) & (np.abs(X[:, 0]) < LX / 2 - 0.016), 0])
    return dict(crack_mm=round(float(crack) * 1e3, 0), energy_in=round(float(ke0), 0), energy_taken=round(float(ke0 - ke1), 0),
                frac_J=round(float(frac), 0), plastic_J=round(float(plastic), 0), reach_mm=round(float(far.max() * 1e3) if len(far) else 0, 1),
                lost_pct=round(float(100 * gone.mean()), 2), blocks=hit, throat_mm=round(width * 1e3, 2),
                bend_struck=round(float(b_struck) / 1e3, 0), bend_healed=round(float(b_healed) / 1e3, 0),
                closed=round(float(nh / max(nb, 1)), 3), widths=[round(v, 3) for v in bins], pieces=int(len(cen)), loose=int(loose.sum()))


def main(src, check, dst):
    src, dst = Path(src), Path(dst)
    meta = dict(nx=NX, ny=NY, dx=DX, step=STEP, gx=GX, gy=GY, check=json.loads(Path(check).read_text()), intact=[], runs={})
    for w in range(3):
        a = np.fromfile(src / f"i_{w}.bin", np.float64)
        meta["intact"].append(dict(bend=round(float(a[0]) / 1e3, 0), defl_um=round(float(a[1]) * 1e6, 0), curve=[int(round(v / 1e3)) for v in a[2:]]))
    for f in sorted(src.glob("s_*.bin")):
        _, w, d, v = f.stem.split("_")
        key = f"{w}_{d}_{v}"
        meta["runs"][key] = pack(load(f), dst / f"heal_{key}.bin")
        print(key, meta["runs"][key], (dst / f"heal_{key}.bin").stat().st_size, flush=True)
    (dst / "heal.json").write_text(json.dumps(meta, separators=(",", ":")))


main(*sys.argv[1:4])
