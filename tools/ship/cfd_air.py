"""Equilibrium air (N2, O2, NO, N, O) from statistical mechanics, for the SKY-229 flow solver.
Constants as tabulated in Vincenti & Kruger, "Introduction to Physical Gas Dynamics" (characteristic temperatures,
dissociation energies, electronic levels). No ions: they carry little energy below about 9000 K.
Writes the table gamma~ = 1 + p/(rho e) over log10 rho and log10 e that cfd_euler.c reads, and offers
state(rho, T) and normal_shock() for the checks.   usage: python cfd_air.py table.bin"""
import sys, numpy as np

kB, h, amu, NA = 1.380649e-23, 6.62607015e-34, 1.66053907e-27, 6.02214076e23
M = dict(N2=28.0134, O2=31.9988, NO=30.0061, N=14.0067, O=15.9994)
ROT = dict(N2=(2.88, 2), O2=(2.07, 2), NO=(2.45, 1))          # theta_r K, symmetry number
VIB = dict(N2=3392.0, O2=2273.0, NO=2739.0)                    # theta_v K
ELEC = dict(N2=[(1, 0)], O2=[(3, 0), (2, 11390.0), (1, 18990.0)], NO=[(2, 0), (2, 174.0)],
            N=[(4, 0), (10, 27665.0), (6, 41495.0)], O=[(5, 0), (3, 228.0), (1, 326.0), (5, 22830.0)])
# formation energy per particle above the cold molecules, as temperature (K): half the dissociation temperature
D_N2, D_O2, D_NO = 113200.0, 59500.0, 75500.0
E0 = dict(N2=0.0, O2=0.0, N=D_N2 / 2, O=D_O2 / 2, NO=(D_N2 + D_O2) / 2 - D_NO)


def partition(s, T):
    """(ln of partition function per unit volume without the zero-energy factor, thermal energy/k in K)"""
    m = M[s] * amu
    lnq = 1.5 * np.log(2 * np.pi * m * kB * T / h**2)
    e = 1.5 * T
    if s in ROT:
        tr, sig = ROT[s]
        lnq = lnq + np.log(T / (sig * tr)); e = e + T
        x = VIB[s] / T
        lnq = lnq - np.log1p(-np.exp(-x)); e = e + VIB[s] / np.expm1(x)
    g = sum(gi * np.exp(-th / T) for gi, th in ELEC[s])
    lnq = lnq + np.log(g); e = e + sum(gi * th * np.exp(-th / T) for gi, th in ELEC[s]) / g
    return lnq, e


Y_N, Y_O = 0.79, 0.21                      # mole fractions of N2 and O2 in cold air (argon counted as N2)
M_AIR = Y_N * M["N2"] + Y_O * M["O2"]


@np.errstate(over="ignore")
def state(rho, T):
    """rho kg/m3, T K (arrays) -> pressure Pa, internal energy J/kg, mole fractions"""
    rho, T = np.broadcast_arrays(np.asarray(rho, float), np.asarray(T, float))
    nair = rho / (M_AIR * amu)                    # cold molecules per m3
    NN, NO_ = 2 * Y_N * nair, 2 * Y_O * nair      # N and O nuclei
    part = {s: partition(s, T) for s in M}
    Tc = np.maximum(T, 1500.0)                    # below this nothing comes apart (and the constants would underflow)
    cold = {s: partition(s, Tc) for s in M}

    def K(a, b, ab):   # n_a n_b / n_ab
        lnK = cold[a][0] + cold[b][0] - cold[ab][0] - (E0[a] + E0[b] - E0[ab]) / Tc
        return np.exp(np.clip(lnK, -600, 200))
    KN, KO, KNO = K("N", "N", "N2"), K("O", "O", "O2"), K("N", "O", "NO")
    nO = np.minimum(NO_, np.sqrt(NO_ * KO / 2 + 1e-300))
    nN = np.minimum(NN, np.sqrt(NN * KN / 2 + 1e-300))
    for _ in range(200):
        # N: 2 n^2/KN + n (1 + nO/KNO) = NN, positive root in the form that does not lose digits
        b = 1 + nO / KNO
        nN = 2 * NN / (b + np.sqrt(b * b + 8 * NN / KN))
        b = 1 + nN / KNO
        nO2new = 2 * NO_ / (b + np.sqrt(b * b + 8 * NO_ / KO))
        nO = 0.5 * nO + 0.5 * nO2new
    n = dict(N=nN, O=nO, N2=nN * nN / KN, O2=nO * nO / KO, NO=nN * nO / KNO)
    tot = sum(n.values())
    p = tot * kB * T
    e = sum(n[s] * kB * (part[s][1] + E0[s]) for s in M) / rho
    return p, e, {s: n[s] / tot for s in M}


def table():
    lr = np.linspace(-6.0, 1.6, 77)
    T = np.concatenate([np.linspace(20, 1000, 50), np.geomspace(1025, 40000, 260)])
    le = np.linspace(4.0, 8.4, 221)
    G = np.zeros((len(lr), len(le)), np.float32); TT = np.zeros_like(G)
    for i, r in enumerate(10**lr):
        p, e, _ = state(np.full(T.shape, r), T)
        e = np.maximum.accumulate(e)
        t = np.interp(10**le, e, T)
        p2, e2, _ = state(np.full(t.shape, r), t)
        g = 1 + p2 / (r * e2)
        g[10**le < e[0]] = 1.4
        G[i] = g; TT[i] = t
    return lr, le, G, TT


def normal_shock(rho1, p1, T1, V):
    """equilibrium normal shock: rho2/rho1, T2, p2"""
    _, e1, _ = state(rho1, T1)
    h1 = e1 + p1 / rho1
    eps = 0.1
    for _ in range(60):
        p2 = p1 + rho1 * V * V * (1 - eps)
        h2 = h1 + 0.5 * V * V * (1 - eps * eps)
        rho2 = rho1 / eps
        lo, hi = 200.0, 40000.0
        for _ in range(50):
            mid = 0.5 * (lo + hi)
            p, e, _ = state(rho2, mid)
            if e + p / rho2 > h2: hi = mid
            else: lo = mid
        p, _, _ = state(rho2, mid)
        eps = min(0.9, max(0.02, eps * (float(p) / p2)**0.7))
    return 1 / eps, mid, p2


if __name__ == "__main__":
    lr, le, G, TT = table()
    with open(sys.argv[1], "wb") as f:
        np.array([len(lr), len(le)], np.int32).tofile(f)
        np.array([lr[0], lr[-1], le[0], le[-1]], np.float32).tofile(f)
        G.tofile(f); TT.tofile(f)
    print("gamma range", G.min(), G.max())
