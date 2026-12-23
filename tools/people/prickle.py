"""The prickle zombie (docs/concept-art/mutant-2.jpg; docs/PRICKLE_PLAN.md): a wasted giant leaning into its stride, its
right arm swollen to a boulder and a club, its chest torn open to the ribs, jeans, bare feet. Sculpted at its own size on
the mutant's own skeleton (src/render/mutantModel.js JOINTS: the two must match), so its moves and cutscenes still fit.

The prickles aren't in the mesh: `prickles` in the file says where each one grows (the game draws them, stands them up,
throws them and breaks them off: src/render/prickles.js). Here each gets its collar of torn hide.

    python prickle.py [out]"""
import os, sys
import numpy as np
from kit import *
from parts import build, srgb, relief, Hand
import kit

OUT = 0.35  # how far its arms are held out to be sculpted (radians)
JOINTS = [('root', None, 0, 0, 0), ('hips', 'root', 0, 1.02, -0.02), ('spine', 'hips', 0, 1.32, 0), ('chest', 'spine', 0, 1.66, 0.08), ('neck', 'chest', 0, 1.94, 0.18), ('head', 'neck', 0, 2.06, 0.2),
          ('shoulderR', 'chest', -0.58, 1.92, 0.04), ('elbowR', 'shoulderR', -0.8, 1.3, 0.16), ('wristR', 'elbowR', -0.86, 0.74, 0.26), ('shoulderL', 'chest', 0.48, 1.88, 0.06), ('elbowL', 'shoulderL', 0.62, 1.3, 0.14), ('wristL', 'elbowL', 0.66, 0.82, 0.22),
          ('hipR', 'hips', -0.24, 0.98, -0.02), ('kneeR', 'hipR', -0.27, 0.52, 0.08), ('ankleR', 'kneeR', -0.27, 0.09, -0.03), ('hipL', 'hips', 0.24, 0.98, -0.02), ('kneeL', 'hipL', 0.27, 0.52, 0.08), ('ankleL', 'kneeL', 0.27, 0.09, -0.03)]
TURN = {'L': rot(0, 0, OUT), 'R': rot(0, 0, -OUT)}

class Bones(Skeleton):
    def __init__(self):
        self.names = [j[0] for j in JOINTS]; self.parent = {j[0]: j[1] for j in JOINTS}; self.rest = {j[0]: np.array(j[2:], float) for j in JOINTS}; self.at = {n: p.copy() for n, p in self.rest.items()}
        for s in 'LR':
            for n in ('elbow', 'wrist'): self.at[n + s] = held(self.rest[n + s], s, self.rest['shoulder' + s])
def held(p, s, S): return S + TURN[s] @ (np.asarray(p, float) - S)   # hanging -> as sculpted
sk = Bones()
def hang(P, s): S = sk.rest['shoulder' + s]; return (P - S) @ TURN[s] + S  # as sculpted -> hanging

def within(P, lo, hi, f):
    """f, worked out only inside a box (far off outside it)."""
    d = np.full(len(P), 1.0); m = np.all((P > lo) & (P < hi), 1)
    if m.any(): d[m] = f(P[m])
    return d

# ---- the trunk --------------------------------------------------------------------------------------------------------------
RIBS = ([0, 1.66, 0.05], [0.385, 0.36, 0.25])
def ribz(x, y, lift=0.0):
    (cx, cy, cz), (rx, ry, rz) = RIBS; return cz + rz * np.sqrt(np.maximum(0, 1 - (x / rx) ** 2 - ((y - cy) / ry) ** 2)) + lift
RIB = []
for i in range(5):
    t = np.linspace(0, 1, 7); x = 0.035 + 0.335 * t; y = 1.745 - 0.083 * i - 0.045 * t - 0.034 * np.sin(np.pi * t) + 0.02 * i * t * t
    RIB.append((np.column_stack([x, y, ribz(x, y, 0.004 - 0.02 * t ** 4)]), 0.0185 - 0.0035 * np.abs(t - 0.5) * 2))
STRINGS = [([(0.07, 1.77, 0.27), (0.12, 1.69, 0.29), (0.15, 1.62, 0.27)], [0.012, 0.006, 0.01]), ([(0.2, 1.79, 0.26), (0.24, 1.72, 0.275), (0.22, 1.64, 0.265)], [0.014, 0.007, 0.011]), ([(0.3, 1.76, 0.2), (0.31, 1.68, 0.225), (0.29, 1.6, 0.225)], [0.013, 0.006, 0.01]),
           ([(0.07, 1.38, 0.285), (0.085, 1.3, 0.315), (0.08, 1.21, 0.32)], [0.018, 0.013, 0.005]), ([(0.13, 1.35, 0.28), (0.15, 1.28, 0.305), (0.155, 1.17, 0.31)], [0.02, 0.013, 0.005]), ([(0.2, 1.34, 0.265), (0.21, 1.27, 0.285), (0.2, 1.215, 0.285)], [0.016, 0.011, 0.004]),
           ([(0.05, 1.56, 0.29), (0.1, 1.53, 0.3), (0.16, 1.5, 0.27)], [0.01, 0.006, 0.01])]

def tear(P):
    """Metres outside the hole torn in its chest (- in it)."""
    return ell(P, [0.205, 1.555, 0.3], [0.2, 0.25, 0.2]) + 0.03 * fbm(P + 2, 7) + 0.012 * noise(P, 21)

def torso(P):
    x, y, z = P.T; ax = np.abs(x); front = step(0.0, 0.14, z); back = 1 - front
    d = ell(P, *RIBS); d = smin(d, ell(P, [0, 1.31, 0.055], [0.31, 0.29, 0.235]), 0.09); d = smin(d, ell(P, [0, 1.06, -0.01], [0.29, 0.19, 0.22]), 0.08)
    d = smin(d, ell(P, [-0.195, 1.745, 0.185], [0.205, 0.135, 0.14]), 0.02)      # the whole pec, sagging
    d = smin(d, ell(P, [0.21, 1.84, 0.17], [0.19, 0.08, 0.1]), 0.05)                # what's left of the other
    for s in (-1, 1):
        d = smin(d, ell(P, [s * 0.3, 1.5, 0.0], [0.11, 0.24, 0.17]), 0.06)           # lats
        d = smin(d, cap(P, [s * 0.1, 2.08, 0.03], [s * 0.42, 1.98, 0.02], 0.125, 0.12), 0.08)  # traps
        d = smin(d, chain(P, [(s * 0.035, 1.885, 0.25), (s * 0.2, 1.925, 0.235), (s * 0.42, 1.97, 0.12)], [0.023, 0.025, 0.028]), 0.035)  # collar bones
        d = smin(d, cap(P, [s * 0.03, 1.89, 0.24], [s * 0.115, 2.1, 0.13], 0.018, 0.028), 0.035)  # the cords of its neck
    d = smin(d, cap(P, [0, 1.9, 0.08], [0, 2.1, 0.17], 0.135, 0.115), 0.06)
    d = smin(d, ell(P, [0.0, 1.93, -0.17], [0.44, 0.3, 0.33]), 0.1); d = smin(d, ell(P, [-0.24, 2.05, -0.16], [0.2, 0.17, 0.2]), 0.07)  # the hump, worse on its bad side
    # Muscle and bone under the skin.
    abs_ = np.exp(-((ax - 0.085) / 0.05) ** 2) * (0.5 + 0.5 * np.cos((y - 1.2) * 2 * np.pi / 0.125)) * step(1.12, 1.2, y) * step(1.52, 1.44, y)
    d = d - front * (0.03 * abs_ - 0.018 * np.exp(-(x / 0.016) ** 2) * step(1.12, 1.2, y) * step(1.95, 1.8, y))
    d = d - front * 0.014 * np.cos((y + ax * 0.55) * 2 * np.pi / 0.082) * step(0.17, 0.25, ax) * step(1.3, 1.38, y) * step(1.66, 1.58, y)  # ribs through its flank
    d = d - back * (0.02 * np.exp(-(x / 0.03) ** 2) * (0.4 + 0.6 * np.cos(y * 2 * np.pi / 0.085)) - 0.016 * np.exp(-((ax - 0.075) / 0.035) ** 2)) * step(1.05, 1.15, y) * step(1.72, 1.6, y)
    d = smax(d, -cap(P, [-0.06, 1.62, 0.36], [-0.3, 1.63, 0.27], 0.028, 0.03), 0.05)  # under the pec
    for s in (-1, 1): d = smax(d, -cap(P, [s * 0.2, 1.42, 0.31], [s * 0.15, 1.16, 0.33], 0.02, 0.02), 0.05)  # either side of its belly
    d = d + 0.012 * fbm(P, 6) + 0.006 * noise(P, 17)
    # Torn open: the edges curl, the meat's down behind the ribs.
    k = tear(P); d = d - 0.011 * np.exp(-((k - 0.012) / 0.02) ** 2) * front; bed = ell(P, [0, 1.6, 0.05], [0.36, 0.38, 0.185]) + 0.016 * np.abs(noise(P + 0.05 * fbm(P, 5)[:, None], 13)) ** 0.7 - 0.012 * fbm(P + 4, 9)
    d = smax(d, -k, 0.012); m = (x > -0.02) & (y > 1.1) & (z > 0.05); v = np.full(len(P), 1.0)
    if m.any():
        q = P[m]; r = np.full(len(q), 1.0)
        for p, w in RIB: r = np.minimum(r, chain(q, p, w))
        for p, w in STRINGS: r = smin(r, chain(q, np.array(p), w), 0.008)
        v[m] = r + 0.003 * noise(q, 30)
    return smin(smin(d, bed, 0.02), v, 0.012)

SAC = ([0.0, 1.86, -0.5], [0.135, 0.15, 0.085])
def sore(P):
    """The raw place on its back: no prickles there. - on it."""
    return ell(P, *SAC)

# ---- the head: small, bald, sunk between its shoulders ----------------------------------------------------------------------
C, SET, BIG_ = np.array([0, 2.2, 0.2]), np.array([0, -0.06, 0.05]), 1.07  # set lower and further forward than it's worked out, a little bigger
def own(P): return (P - C - SET) / BIG_ + C
def out(p): return (np.asarray(p, float) - C) * BIG_ + C + SET
EYES = [(-0.052, 2.187, 0.322, 0.02), (0.052, 2.187, 0.322, 0.02)]
def teeth():
    out = []
    for i, x in enumerate(np.array([-0.045, -0.029, -0.012, 0.005, 0.021, 0.037, 0.048])): out.append(([(x, 2.107, 0.372 - 6 * x * x), (x * 0.98, 2.107 - (0.037, 0.034, 0.019, 0.022, 0.034, 0.016, 0.02)[i], 0.374 - 6 * x * x)], [0.0082, 0.0045 if i in (1, 5) else 0.0062]))
    for i, x in enumerate(np.array([-0.041, -0.025, -0.006, 0.012, 0.028, 0.043])): out.append(([(x, 2.032, 0.362 - 6 * x * x), (x, 2.032 + (0.028, 0.016, 0.021, 0.013, 0.031, 0.017)[i], 0.366 - 6 * x * x)], [0.0078, 0.004 if i in (0, 4) else 0.0058]))
    return out
TEETH = teeth()
def biting(P):
    d = np.full(len(P), 1.0)
    for p, r in TEETH: d = np.minimum(d, chain(P, np.array(p), r))
    return d

def head(P):
    P = own(P); x, y, z = P.T; ax = np.abs(x); q = P.copy(); q[:, 0] = ax
    d = ell(P, [0, 2.275, 0.18], [0.145, 0.138, 0.17]); d = smin(d, ell(P, [0, 2.17, 0.23], [0.112, 0.15, 0.115]), 0.05)
    d = smin(d, ell(P, [0.115, 2.285, 0.15], [0.075, 0.085, 0.09]), 0.03); d = smin(d, ell(P, [-0.13, 2.22, 0.12], [0.085, 0.11, 0.095]), 0.022); d = smin(d, ell(P, [-0.02, 2.335, 0.22], [0.1, 0.075, 0.1]), 0.05)  # swollen
    d = smin(d, chain(q, [(0.014, 2.206, 0.358), (0.06, 2.228, 0.353), (0.112, 2.236, 0.285)], [0.023, 0.026, 0.023]), 0.014)   # the brow, drawn down
    d = smin(d, ell(q, [0.083, 2.137, 0.285], [0.036, 0.02, 0.05]), 0.022); d = smin(d, cap(q, [0.095, 2.13, 0.27], [0.12, 2.15, 0.16], 0.018, 0.016), 0.02)
    d = smin(d, ell(P, [0, 2.085, 0.29], [0.075, 0.055, 0.08]), 0.03); d = smin(d, ell(P, [0, 2.012, 0.285], [0.066, 0.036, 0.075]), 0.025); d = smin(d, chain(q, [(0.03, 1.998, 0.325), (0.075, 2.035, 0.25), (0.098, 2.1, 0.16)], [0.026, 0.024, 0.024]), 0.03)
    d = smin(d, cap(P, [0, 2.19, 0.345], [0, 2.165, 0.362], 0.015, 0.012), 0.018)
    d = smax(d, -ell(q, [0.053, 2.187, 0.35], [0.034, 0.025, 0.04]), 0.012)           # the sockets
    d = smax(d, -ell(q, [0.098, 2.095, 0.29], [0.022, 0.03, 0.045]), 0.02)             # hollow cheeks
    d = smax(d, -ell(q, [0.0115, 2.138, 0.375], [0.0105, 0.02, 0.032], (0, 0, 0.25)), 0.005)  # no nose
    mouth = ell(np.column_stack([x, y - 0.012 * (ax / 0.05) ** 2 * (0.4 + 0.6 * (x > 0)), z]), [0, 2.066, 0.37], [0.058, 0.026, 0.06]) + 0.004 * noise(P, 40); d = smax(d, -mouth, 0.008)
    d = smin(d, chain(q, [(0.0, 2.113, 0.37), (0.035, 2.115, 0.36), (0.062, 2.085, 0.33)], [0.0085, 0.009, 0.008]), 0.008); d = smin(d, chain(q, [(0.0, 2.024, 0.366), (0.035, 2.027, 0.354), (0.06, 2.055, 0.33)], [0.0085, 0.009, 0.008]), 0.008)
    d = np.minimum(d, biting(P))
    d = d - 0.0024 * np.cos((y + 1.6 * ax * ax + 0.006 * noise(P, 22)) * 2 * np.pi / 0.021) * step(2.248, 2.262, y) * step(2.302, 2.285, y) * step(0.085, 0.03, ax) * step(0.2, 0.3, z)  # its forehead's creased
    d = d + 0.0035 * fbm(P, 14) + 0.0015 * noise(P, 45)
    for ex, ey, ez, r in EYES: d = np.minimum(d, np.linalg.norm(P - [ex, ey, ez], axis=1) - r)
    d = smin(d, ell(P, [0.143, 2.17, 0.15], [0.012, 0.036, 0.026]), 0.01); return d * BIG_

# ---- the bad arm -------------------------------------------------------------------------------------------------------------
def arm_bad(P, parts=False):
    q = hang(P, 'R'); n = 0.03 * fbm(q, 7) - 0.024 * (1 - np.abs(noise(q + 0.03 * fbm(q, 9)[:, None], 10))) ** 5
    ball = ell(q, [-0.59, 1.95, 0.03], [0.255, 0.28, 0.255]); ball = smin(ball, ell(q, [-0.45, 2.09, 0.06], [0.19, 0.14, 0.19]), 0.05); ball = smin(ball, ell(q, [-0.72, 1.82, 0.1], [0.16, 0.19, 0.17]), 0.04); ball = smin(ball, ell(q, [-0.52, 1.84, 0.19], [0.13, 0.12, 0.12]), 0.04)
    ball = ball + n * 1.5
    upper = cap(q, [-0.62, 1.8, 0.05], [-0.79, 1.33, 0.15], 0.165, 0.125); upper = smin(upper, ell(q, [-0.69, 1.55, 0.18], [0.15, 0.19, 0.14]), 0.018); upper = smin(upper, ell(q, [-0.75, 1.56, 0.02], [0.13, 0.2, 0.13]), 0.04)
    fore = chain(q, [(-0.8, 1.3, 0.16), (-0.86, 1.06, 0.22), (-0.86, 0.76, 0.27)], [0.14, 0.185, 0.13], 0.05); fore = smin(fore, ell(q, [-0.95, 1.13, 0.2], [0.15, 0.21, 0.19]), 0.05); fore = smin(fore, ell(q, [-0.755, 1.11, 0.28], [0.105, 0.21, 0.14]), 0.02); fore = smin(fore, ell(q, [-0.96, 0.89, 0.28], [0.11, 0.13, 0.15]), 0.04)
    fist = ell(q, [-0.875, 0.64, 0.29], [0.165, 0.14, 0.17])
    for i in range(4): x = -1.0 + 0.083 * i; fist = smin(fist, chain(q, [(x, 0.65, 0.435), (x, 0.55, 0.455), (x + 0.005, 0.5, 0.37), (x + 0.01, 0.54, 0.28)], [0.05, 0.052, 0.047, 0.04]), 0.006)
    fist = smin(fist, chain(q, [(-0.735, 0.72, 0.3), (-0.71, 0.63, 0.38), (-0.755, 0.56, 0.45)], [0.05, 0.046, 0.036], 0.01), 0.02)
    hide = smin(fore + n, fist + 0.35 * n, 0.04)
    if parts: return ball, upper, hide
    return smin(smin(upper + 0.4 * n, ball, 0.05), hide, 0.045)

hand = Hand(sk, 'L', 0.29, 1.35, 1.7)
def arm_good(P):
    q = hang(P, 'L')
    d = ell(q, [0.485, 1.885, 0.05], [0.13, 0.16, 0.14]); d = smin(d, cap(q, [0.48, 1.86, 0.06], [0.62, 1.3, 0.14], 0.085, 0.058), 0.05)
    d = smin(d, ell(q, [0.54, 1.62, 0.14], [0.066, 0.13, 0.062]), 0.012); d = smin(d, ell(q, [0.575, 1.63, 0.03], [0.06, 0.16, 0.055]), 0.02); d = smin(d, ell(q, [0.625, 1.3, 0.11], [0.05, 0.05, 0.055]), 0.03)
    d = smin(d, cap(q, [0.62, 1.3, 0.14], [0.66, 0.82, 0.22], 0.058, 0.04), 0.02); d = smin(d, ell(q, [0.662, 1.16, 0.175], [0.056, 0.13, 0.062]), 0.012); d = smin(d, ell(q, [0.615, 1.13, 0.2], [0.035, 0.13, 0.04]), 0.015)
    for a, b in (((0.62, 1.2, 0.225), (0.645, 0.84, 0.258)), ((0.66, 1.15, 0.235), (0.672, 0.84, 0.258)), ((0.69, 1.2, 0.12), (0.69, 0.83, 0.2))): d = smin(d, cap(q, a, b, 0.01, 0.009), 0.016)  # its tendons
    d = d + 0.004 * fbm(q, 11); return smin(d, within(P, hand.lo, hand.hi, hand.sdf), 0.02)

# ---- legs, bare feet, what's left of its jeans -------------------------------------------------------------------------------
def mirror(P): q = P.copy(); q[:, 0] = np.abs(q[:, 0]); return q
def legs(P):
    q = mirror(P); d = chain(q, [(0.17, 1.0, 0), (0.265, 0.53, 0.075), (0.27, 0.1, -0.03)], [0.14, 0.105, 0.052], 0.04); d = smin(d, ell(q, [0.268, 0.33, -0.01], [0.07, 0.14, 0.075]), 0.03); d = smin(d, ell(q, [0.265, 0.55, 0.13], [0.085, 0.085, 0.075]), 0.03)
    r = q - [0.27, 0, 0]; a = 0.2; r = np.column_stack([r[:, 0] * np.cos(a) - r[:, 2] * np.sin(a), r[:, 1], r[:, 0] * np.sin(a) + r[:, 2] * np.cos(a)])
    f = ell(r, [0, 0.05, -0.075], [0.047, 0.055, 0.06]); f = smin(f, cap(r, [0, 0.085, -0.02], [0, 0.045, 0.13], 0.055, 0.04), 0.04); f = smin(f, ell(r, [0.0, 0.035, 0.13], [0.08, 0.036, 0.075]), 0.03)
    for i, (x, l, w) in enumerate(((-0.052, 0.095, 0.026), (-0.018, 0.1, 0.0185), (0.011, 0.088, 0.0175), (0.037, 0.072, 0.0165), (0.061, 0.052, 0.0155))): f = smin(f, chain(r, [(x, 0.042, 0.15), (x * 1.08, 0.04, 0.15 + l * 0.6), (x * 1.1, 0.018, 0.15 + l)], [w, w * 1.05, w * 0.85]), 0.009)
    for x in (-0.03, 0.0, 0.026): f = smin(f, cap(r, [x * 0.4, 0.105, 0.01], [x, 0.065, 0.14], 0.006, 0.006), 0.014)
    d = smin(d, f, 0.035) + 0.003 * fbm(P, 13); return smax(d, 0.002 - P[:, 1], 0.008)

HOLES = [([-0.285, 0.545, 0.2], [0.062, 0.115, 0.1]), ([0.24, 0.47, 0.2], [0.075, 0.05, 0.09]), ([0.27, 0.75, 0.17], [0.03, 0.085, 0.06])]
def holes(P):
    d = np.full(len(P), 1.0)
    for c, r in HOLES: d = np.minimum(d, ell(P, c, r))
    return d + 0.016 * noise(P, 16) + 0.008 * noise(P, 40)
def crease(P):
    """Its jeans' folds: bunched at the knees and the hems, drawn from the crotch."""
    x, y, z = P.T; ax = np.abs(x); a = np.arctan2(z, ax - 0.27); w = 0.35 + step(0.42, 0.22, y) + 0.8 * np.exp(-((y - 0.5) / 0.09) ** 2) + 0.6 * np.exp(-((y - 0.88) / 0.08) ** 2)
    return w * (np.abs(noise(np.column_stack([a * 0.09 + x, y + 0.03 * np.sin(a * 2), z * 0.3]) + 0.02 * fbm(P, 5)[:, None], 15)) - 0.4)
def jeans(P):
    x, y, z = P.T; q = mirror(P); d = ell(P, [0, 1.05, -0.005], [0.32, 0.2, 0.25]); d = smin(d, cap(P, [0, 1.08, 0.0], [0, 1.16, 0.005], 0.235, 0.232), 0.05); d = smin(d, ell(P, [0, 1.1, 0.0], [0.33, 0.16, 0.25]), 0.03)
    d = smin(d, chain(q, [(0.165, 0.97, 0.0), (0.268, 0.52, 0.075), (0.272, 0.1, -0.02)], [0.175, 0.132, 0.112], 0.05), 0.05); d = d + 0.021 * crease(P)
    top = 1.165 - 0.03 * step(0.05, 0.22, z) + 0.008 * noise(P, 9); d = d - 0.006 * step(top - 0.05, top - 0.043, y)
    d = np.minimum(d, smax(ell(P, [0.045, 1.045, 0.247], [0.034, 0.1, 0.022], (0, 0, 0.12)), y - top, 0.004) + 0.004 * noise(P, 25))
    hem = 0.155 + 0.05 * noise(np.column_stack([x, y * 0, z]), 11) + 0.02 * noise(np.column_stack([x, y * 0, z]), 34) + 0.07 * (x > 0); d = smax(d, y - top, 0.005); d = smax(d, hem - y, 0.004)
    return smax(d, -np.maximum(holes(P), -0.05 - d), 0.004)

# ---- the prickles: where each one grows ----------------------------------------------------------------------------------------
def bare(P):
    d = within(P, [-0.95, 0.85, -0.75], [0.8, 2.35, 0.5], torso); d = smin(d, within(P, [-0.34, 1.78, -0.1], [0.34, 2.55, 0.58], head), 0.03)
    d = smin(d, within(P, [-1.75, 0.3, -0.45], [-0.12, 2.5, 0.7], arm_bad), 0.055); d = smin(d, within(P, [0.25, 0.4, -0.25], [1.35, 2.2, 0.6], arm_good), 0.05)
    s = sore(P); d = d - 0.016 * np.exp(-((s - 0.02) / 0.028) ** 2); return smin(d, s - 0.01 * np.abs(noise(P, 17)) + 0.008 * fbm(P, 12), 0.018)

def march(o, d, far=1.2):
    t = 0.0; o, d = np.asarray(o, float), np.asarray(d, float) / np.linalg.norm(d)
    while t < far:
        v = float(bare((o + d * t)[None])[0])
        if v < 0.002: return o + d * t
        t += max(0.003, v * 0.6)
    return None
def slope(p, h=0.01): g = np.array([float(bare((p + e)[None])[0] - bare((p - e)[None])[0]) for e in np.eye(3) * h]); return g / np.linalg.norm(g)

# (bone, a point hanging near it, which way it's seen from, metres long, how thick at the root, which way it leans)
BIG = [('shoulderR', (-0.62, 2.0, 0.05), (-0.2, 1.0, 0.35), 0.18, 0.031, (0.1, 0.25, 0)), ('shoulderR', (-0.72, 2.0, 0.05), (-0.75, 0.8, 0.2), 0.15, 0.026, (-0.1, 0.2, 0)), ('shoulderR', (-0.6, 1.93, 0.05), (-0.45, 0.15, 1.0), 0.13, 0.034, (-0.35, 0.1, 0)), ('shoulderR', (-0.47, 1.9, 0.05), (0.05, 0.05, 1.0), 0.12, 0.034, (-0.1, 0.15, 0)),
       ('shoulderR', (-0.7, 1.9, 0.02), (-1, 0.15, 0.2), 0.1, 0.02, (0, 0.2, 0)), ('shoulderR', (-0.72, 1.78, 0.08), (-0.9, -0.2, 0.5), 0.09, 0.019, (0, 0, 0)), ('shoulderR', (-0.6, 1.76, 0.1), (-0.5, -0.1, 1.0), 0.08, 0.019, (-0.2, 0, 0)), ('shoulderR', (-0.6, 1.95, -0.02), (-0.5, 0.5, -0.8), 0.17, 0.028, (0, 0.2, 0)), ('shoulderR', (-0.62, 2.02, -0.02), (-0.1, 1, -0.5), 0.16, 0.028, (0, 0, 0)),
       ('shoulderR', (-0.75, 1.56, 0.08), (-1, 0.15, 0.35), 0.13, 0.024, (0, 0.2, 0)),
       ('elbowR', (-0.9, 1.2, 0.2), (-0.55, 0.45, 0.8), 0.19, 0.032, (0, 0.55, 0)), ('elbowR', (-0.93, 1.1, 0.2), (-1, 0.1, 0.2), 0.13, 0.026, (0, 0.15, 0)), ('elbowR', (-0.9, 1.08, 0.22), (-0.25, 0, 1), 0.08, 0.026, (0, 0, 0)), ('elbowR', (-0.92, 0.98, 0.22), (-1, -0.05, 0.35), 0.13, 0.024, (0, 0, 0)), ('elbowR', (-0.88, 0.95, 0.24), (-0.1, -0.1, 1), 0.1, 0.022, (0, -0.4, 0)),
       ('elbowR', (-0.93, 0.85, 0.26), (-1, 0.1, 0.25), 0.2, 0.029, (0, 0.15, 0)), ('elbowR', (-0.9, 1.15, 0.15), (-0.7, 0.2, -0.8), 0.16, 0.028, (0, 0.2, 0)), ('elbowR', (-0.9, 0.95, 0.2), (-0.5, 0, -1), 0.14, 0.025, (0, 0, 0)), ('elbowR', (-0.8, 1.3, 0.1), (-0.3, 0.3, -1), 0.17, 0.03, (0, 0.2, 0)),
       ('wristR', (-0.93, 0.6, 0.32), (-0.8, -0.5, 0.5), 0.19, 0.029, (0, -0.4, 0)), ('wristR', (-0.87, 0.6, 0.35), (0, 0.1, 1), 0.09, 0.022, (0, 0, 0)), ('wristR', (-0.92, 0.65, 0.28), (-1, 0, 0), 0.12, 0.024, (0, 0, 0)),
       ('head', (-0.03, 2.28, 0.2), (-0.1, 1, 0.1), 0.13, 0.021, (-0.05, 0, 0)), ('head', (0.095, 2.25, 0.2), (0.25, 1, 0.1), 0.17, 0.026, (0, 0, 0)), ('head', (0.05, 2.24, 0.12), (0.1, 0.8, -0.6), 0.12, 0.022, (0, 0.3, 0)),
       ('chest', (-0.22, 2.05, 0.0), (-0.2, 1, 0.1), 0.2, 0.027, (-0.25, 0.3, 0)), ('chest', (0.3, 2.0, -0.02), (0.35, 1, -0.05), 0.11, 0.023, (0, 0, 0)), ('chest', (0.38, 1.97, -0.02), (0.7, 0.8, 0), 0.19, 0.027, (0.3, 0, 0))]
def grow():
    out = []
    def add(bone, p, toward, long, thick, lean, kind):
        s = 'R' if bone[-1] == 'R' else None; p = np.array(p, float); v = np.array(toward, float); v /= np.linalg.norm(v)
        if s: p, v = held(p, s, sk.rest['shoulder' + s]), TURN[s] @ v
        at = march(p + v * 0.7, -v)
        if at is None or sore(at[None])[0] < 0.09: return
        n = slope(at); w = np.array(lean, float); w = TURN[s] @ w if s else w; d = n + w; d /= np.linalg.norm(d)
        out.append(dict(bone=bone, at=at, n=n, dir=d, long=long, thick=thick, kind=kind))
    for b in BIG: add(*b, 'arm' if b[0][-1] == 'R' else 'crown')
    # The small ones: all over its bad side, and a ridge of them down its spine either side of the sore.
    r = np.random.default_rng(5); far = lambda p: min(np.linalg.norm(p - o['at']) - 1.4 * o['thick'] for o in out)
    def few(n, pick):
        k = 0
        for _ in range(n * 12):
            m = len(out); bone, p, v, long = pick(); add(bone, p, v, long, 0.0125 + 0.05 * long, tuple(r.normal(0, 0.18, 3) + [0, 0.12, 0]), 'small')
            if len(out) > m:
                q = out.pop()
                if far(q['at']) > 0.05: out.append(q); k += 1
            if k >= n: break
    def ball():
        v = r.normal(0, 1, 3); v[0] = -abs(v[0]) * 0.8; v[1] = abs(v[1]) * 1.1 - 0.25; return 'shoulderR', (-0.59, 1.94, 0.03), v, r.uniform(0.045, 0.1)
    def fore():
        a = r.uniform(1.5, 5.6); y = r.uniform(0.82, 1.27); return 'elbowR', (-0.88, y, 0.2), (np.sin(a), 0.1, np.cos(a)), r.uniform(0.04, 0.09)
    def hump(): return 'chest', (r.uniform(-0.38, 0.1), r.uniform(1.8, 2.1), -0.12), (r.uniform(-0.7, 0.2), r.uniform(0.0, 1.0), -0.8), r.uniform(0.06, 0.13)
    few(13, ball); few(10, fore); few(10, hump)
    for i, y in enumerate((1.2, 1.32, 1.44, 1.56)): add('spine' if y < 1.5 else 'chest', (0.0, y, -0.05), (0, 0.15, -1), 0.08 + 0.025 * i, 0.021, (0, 0.45, 0), 'small')
    for x, y in ((-0.05, 2.12), (0.06, 2.16)): add('chest', (x, y - 0.1, -0.12), (0, 0.8, -0.8), 0.15, 0.025, (0, 0.3, 0), 'small')
    return out
GROWN = grow()
ROOTS = np.array([g['at'] for g in GROWN]); WIDE = np.array([g['thick'] for g in GROWN])

def collar(P):
    """Metres from the nearest prickle's root, in its own thicknesses."""
    d = np.full(len(P), 9.0)
    for p, w in zip(ROOTS, WIDE): d = np.minimum(d, np.linalg.norm(P - p, axis=1) / w)
    return d
def body(P):
    d = bare(P); m = np.abs(d) < 0.12
    if m.any(): k = collar(P[m]); d[m] -= 0.011 * np.exp(-((k - 1.45) / 0.5) ** 2)  # the hide's pushed up round each
    return smin(d, within(P, [-0.6, -0.05, -0.3], [0.6, 1.2, 0.45], legs), 0.02)

# ---- its colours -----------------------------------------------------------------------------------------------------------------
def mix(c, col, k): k = np.clip(k, 0, 1)[:, None]; return c * (1 - k) + col * k
def blood(c, P, k): return mix(c, srgb(0x35100d) * (1 + 0.5 * fbm(P + 3, 14))[:, None], k)

def flesh(P, N):
    x, y, z = P.T; n1, n2, n3 = fbm(P + 1, 3.2), fbm(P + 21, 5), fbm(P + 41, 9)
    c = srgb(0x8a8b75) * (1 + 0.22 * n3)[:, None]; c = mix(c, srgb(0x5d6351), step(0.0, 0.45, n1)); c = mix(c, srgb(0xaaa18a), 0.8 * step(0.0, 0.4, n2)); c = mix(c, srgb(0x67433d), 0.8 * step(0.12, 0.45, fbm(P + 61, 4))); c = mix(c, srgb(0x3b3d33), 0.7 * step(0.15, 0.55, fbm(P + 81, 8))); c = mix(c, srgb(0x4a1c18), 0.6 * step(0.3, 0.6, fbm(P + 101, 11)))
    # The bad arm's hide: brown on the shoulder and the forearm, raw and pink in the folds, the arm between still its own.
    on = (x < -0.15) & (y > 0.3) & (y < 2.45); h = np.zeros(len(P)); pink = np.zeros(len(P))
    if on.any():
        ball, upper, fore = arm_bad(P[on], True); e = 0.05 * fbm(P[on] + 7, 6); q = hang(P[on], 'R')
        h[on] = np.maximum(step(0.05, -0.01, ball + e), step(0.05, -0.01, fore + e) * step(1.36, 1.27, q[:, 1] + e)) * step(-0.22, -0.36, x[on]); pink[on] = step(0.12, 0.02, ell(q, [-0.76, 1.12, 0.3], [0.1, 0.24, 0.13]) + e) + step(0.85, 0.7, q[:, 1]) * 0.55
    hide = mix(srgb(0x5b4735) * (1 + 0.3 * n3)[:, None], srgb(0x7d6249), step(0.0, 0.5, n2)); hide = mix(hide, srgb(0x3a2c22), step(0.1, 0.55, fbm(P + 91, 7))); hide = mix(hide, srgb(0x86594f), 0.7 * pink * step(-0.4, 0.4, n1)); c = mix(c, hide, h)
    c = mix(c, srgb(0x3d4438), 0.4 * np.exp(-(noise(P + 0.04 * fbm(P, 6)[:, None], 6.5) / 0.035) ** 2) * (1 - h))  # veins
    c = mix(c, srgb(0x4a1512), step(0.35, 0.7, noise(P + 5, 34) + 0.5 * noise(P, 90)) * step(-0.2, 0.3, n2) * 0.85)  # scabs
    c = c * relief(P, N, lambda Q: 0.0035 * fbm(Q, 26), 45)[:, None] * relief(P, N, lambda Q: 0.0022 * (1 - np.abs(noise(Q + 0.02 * fbm(Q, 20)[:, None], 48))) ** 2, 40)[:, None]
    # Torn: blood round the hole, down its belly; meat in it; the ribs.
    k = tear(P); near = (z > 0.02) & (x > -0.14) & (y > 1.05) & (y < 2.0) & (x < 0.52); run = step(1.5, 1.2, y) * step(0.0, 0.12, x) * step(0.3, 0.2, x) * step(-0.3, 0.3, noise(P * [1, 0.12, 1], 26))
    c = blood(c, P, near * np.clip(np.exp(-np.maximum(k, 0) / 0.035) * (0.75 + 0.5 * n3) + 0.5 * run * step(0.2, 0.05, k) + 0.5 * np.exp(-np.maximum(k, 0) / 0.12) * step(0.05, 0.4, noise(P, 19)), 0, 0.95))
    inn = near * step(0.008, -0.004, k); f = np.abs(noise(P + 0.05 * fbm(P, 5)[:, None], 13)); meat = mix(srgb(0x6a1216) * (1 + 0.35 * n3)[:, None], srgb(0x8c2a26), step(0.35, 0.8, f)); meat = mix(meat, srgb(0x2a0507), step(0.25, 0.02, f)); c = mix(c, meat, inn)
    m = near & (k < 0.05)
    if m.any():
        r = np.full(len(P), 1.0); t = np.full(len(P), 1.0)
        for p, w in RIB: r[m] = np.minimum(r[m], chain(P[m], p, w))
        for p, w in STRINGS: t[m] = np.minimum(t[m], chain(P[m], np.array(p), w))
        c = mix(c, mix(srgb(0xb8a888) * (1 + 0.12 * noise(P, 60))[:, None], srgb(0x6e1a18), 0.85 * step(-0.05, 0.5, fbm(P + 9, 15)) + 0.6 * step(0.3, 0.38, x) + 0.6 * step(0.07, 0.03, x)), step(0.0045, 0.001, r)); c = mix(c, srgb(0x711519) * (1 + 0.3 * n3)[:, None], step(0.006, 0.001, t) * step(0.0, 0.004, r))
    # The sore on its back.
    s = sore(P); c = blood(c, P, 0.95 * np.exp(-np.maximum(s, 0) / 0.05) * (0.8 + 0.5 * n3)); w = noise(P + 0.03 * fbm(P, 9)[:, None], 17); c = mix(c, mix(srgb(0x7a1a17) * (1 + 0.3 * n3)[:, None], srgb(0x33070a), np.exp(-(w / 0.12) ** 2)), step(0.012, -0.004, s))
    # Its face: the sockets dark, gums, teeth.
    F = (y > 1.86) & (z > 0.14) & (np.abs(x) < 0.2)
    if F.any():
        q = own(P[F]); ax = np.abs(q[:, 0]); g = c[F]; e = np.hypot(np.hypot((ax - 0.053) / 1.25, (q[:, 1] - 2.187) * 1.25), (q[:, 2] - 0.33) * 0.7)
        g = mix(g, srgb(0x2c1a18), 0.92 * np.exp(-(np.maximum(0, e - 0.018) / 0.014) ** 2)); g = mix(g, srgb(0x120808), step(0.004, -0.001, ell(np.column_stack([ax, q[:, 1:]]), [0.0115, 2.138, 0.375], [0.0135, 0.023, 0.035], (0, 0, 0.25))))
        mo = ell(q, [0, 2.07, 0.37], [0.068, 0.036, 0.075]); g = mix(g, srgb(0x4a1313) * (1 + 0.3 * n3[F])[:, None], step(0.014, 0.001, mo)); g = mix(g, srgb(0x140405), step(0.002, -0.006, mo) * step(0.366, 0.35, q[:, 2] + 6 * q[:, 0] ** 2)); g = blood(g, q, 0.7 * step(0.06, 0.02, ax) * step(2.03, 2.0, q[:, 1]) * step(-0.1, 0.35, noise(q * [1, 0.15, 1], 45)))
        b = biting(q); g = mix(g, mix(srgb(0xc0b088) * (1 + 0.15 * noise(q, 60))[:, None], srgb(0x5a2a1c), 0.85 * step(0.027, 0.036, np.abs(q[:, 1] - 2.07))), step(0.0025, 0.0005, b))
        for ex, ey, ez, r in EYES: g = mix(g, srgb(0xe8e4d4), step(0.0015, 0.0, np.linalg.norm(q - [ex, ey, ez], axis=1) - r))
        c[F] = g
    k = collar(P); c = mix(c, srgb(0x54201b) * (1 + 0.3 * n3)[:, None], 0.8 * np.exp(-((k - 0.9) / 0.55) ** 2)); c = mix(c, srgb(0x8d6a58), 0.35 * np.exp(-((k - 1.7) / 0.3) ** 2))  # raw where each breaks out
    # Its knees, its feet, its hand: bloody, filthy.
    low = y < 0.75; c = blood(c, P, low * 0.85 * np.exp(-np.maximum(0, holes(P)) / 0.04) * (y > 0.3)); c = mix(c, srgb(0x3b3026) * (1 + 0.4 * n3)[:, None], low * np.clip(0.75 * step(0.3, 0.02, y) + 0.3 * n2, 0, 0.85) * (y < 0.32))
    c = blood(c, P, (x > 0.6) * (y < 1.6) * 0.55 * step(0.15, 0.5, fbm(P * [1, 0.45, 1] + 13, 7))); return np.clip(c, 0, 1)

def denim(P, N):
    x, y, z = P.T; ax = np.abs(x); n = fbm(P + 3, 6); c = srgb(0x2c3646) * (1 + 0.3 * n + 0.1 * noise(P, 170))[:, None]
    c = mix(c, srgb(0x68727c), 0.75 * step(0.05, 0.2, z) * np.exp(-((ax - 0.22) / 0.075) ** 2) * step(0.45, 0.62, y) * step(1.02, 0.85, y) * (0.7 + 0.6 * n)); fold = crease(P); c = c * (1 - 0.42 * step(0.05, -0.35, fold) + 0.35 * step(0.0, 0.35, fold))[:, None]
    c = mix(c, srgb(0x463a2b) * (1 + 0.3 * n)[:, None], np.clip(0.9 * step(0.75, 0.15, y) + 0.7 * step(-0.1, 0.4, fbm(P + 33, 4)), 0, 0.88))
    seam = np.exp(-((z + 0.005) / 0.004) ** 2) * (ax > 0.25) + np.exp(-((x + 0.012) / 0.003) ** 2) * (z > 0.1) * (y > 0.9); c = c * (1 - 0.45 * np.clip(seam, 0, 1))[:, None]; top = 1.165 - 0.03 * step(0.05, 0.22, z); c = c * (1 - 0.4 * np.exp(-((y - top + 0.048) / 0.004) ** 2))[:, None]
    h = holes(P); c = mix(c, srgb(0x8d95a0), 0.55 * step(0.016, 0.004, h)); c = blood(c, P, 0.95 * np.exp(-np.maximum(0, h - 0.004) / 0.045) * step(-0.5, 0.2, n) + 0.8 * step(0.28, 0.6, fbm(P * [1, 0.5, 1] + 71, 5)))
    return np.clip(c * relief(P, N, lambda Q: 0.004 * noise(Q, 38), 40)[:, None], 0, 1)

# ---- its bones -----------------------------------------------------------------------------------------------------------------------
def bend(P):
    x, y, z = P.T; w = Weights(sk, len(P)).all('hips'); w.give('spine', step(1.1, 1.32, y)).give('chest', step(1.38, 1.62, y))
    mid = step(0.27, 0.17, np.abs(x)) * step(-0.1, 0.02, z); w.give('neck', step(1.97, 2.07, y) * mid); w.give('head', step(-0.02, 0.05, (y - 2.02) + (z - 0.17) * 0.6) * mid * (y > 1.84))
    for s, a, b, inner in (('R', -0.14, 0.2, 0.28), ('L', -0.05, 0.12, 0.33)):
        S, E, H = sk['shoulder' + s], sk['elbow' + s], sk['wrist' + s]; side = np.abs(x) * (x * E[0] > 0); d = (E - S) / np.linalg.norm(E - S); e = (H - E) / np.linalg.norm(H - E); on = step(inner, inner + 0.16, side)
        w.give('shoulder' + s, step(a, b, (P - S) @ d) * on); w.give('elbow' + s, step(-0.08, 0.08, (P - E) @ e) * (on > 0.5)); w.give('wrist' + s, step(-0.04, 0.05, (P - H) @ e) * (on > 0.5))
    r = step(-0.06, 0.06, x)
    for s, k in (('L', r), ('R', 1 - r)):
        o = (y < 1.2) * (np.abs(x) < 0.52); k = k * o; w.give('hip' + s, step(1.02, 0.84, y) * (k if s == 'L' else k / np.maximum(1 - r * step(1.02, 0.84, y), 1e-6))); m = o * ((x > 0) if s == 'L' else (x <= 0))
        w.give('knee' + s, step(0.6, 0.44, y) * m); w.give('ankle' + s, step(0.14, 0.07, y) * m)
    return w

# ---- cut into pieces: one skin, some of it cut finer ----------------------------------------------------------------------------------
class Patch(Piece):
    """Part of one shape: `keep(P)` < 0 is what's ours. The faces made where it's cut off (inside it) are thrown away."""
    def __init__(self, name, whole, keep, *a, **k): super().__init__(name, whole, *a, **k); self.keep = keep
    def cut(self):
        whole = self.sdf; self.sdf = lambda P: np.maximum(whole(P), self.keep(P) - 0.006); super().cut(); self.sdf = whole
        m = np.abs(whole(self.v[self.f].mean(1))) < 2.5 * self.cell; f = self.f[m]; used = np.unique(f); to = np.zeros(len(self.v), int); to[used] = np.arange(len(used)); self.v, self.f = self.v[used], to[f]; return self

def along(s, t):
    S, E = sk['shoulder' + s], sk['elbow' + s]; d = (E - S) / np.linalg.norm(E - S); return lambda P: t - (P - S) @ d
HEAD = lambda P: ell(P, [0, 2.17, 0.24], [0.265, 0.29, 0.3]); palm = lambda P: (lambda W, e: 0.02 - (P - W) @ e)(sk['wristL'], (sk['wristL'] - sk['elbowL']) / np.linalg.norm(sk['wristL'] - sk['elbowL']))
aR, aL = along('R', 0.3), along('L', 0.22); inR = lambda P: np.maximum(aR(P), P[:, 0] + 0.3); inL = lambda P: np.maximum(aL(P), 0.4 - P[:, 0])
TRUNK = lambda P: np.max([-HEAD(P), -inR(P), -inL(P), 1.03 - P[:, 1]], 0)
def pieces(k=1.0):
    P = Patch
    return [P('head', body, HEAD, [-0.28, 1.87, -0.07], [0.28, 2.48, 0.56], 0.0054, int(4300 * k), flesh, bend, 1.75), P('trunk', body, TRUNK, [-1.0, 1.0, -0.68], [0.72, 2.42, 0.42], 0.0095, int(4300 * k), flesh, bend), P('club', body, inR, [-1.65, 0.38, -0.3], [-0.55, 1.9, 0.62], 0.0095, int(2700 * k), flesh, bend),
            P('arm', body, lambda Q: np.maximum(inL(Q), -palm(Q)), [0.45, 0.8, -0.15], [1.05, 1.85, 0.4], 0.008, int(900 * k), flesh, bend), P('hand', body, lambda Q: np.maximum(palm(Q), 0.6 - Q[:, 0]), [0.7, 0.42, 0.02], [1.25, 1.05, 0.5], 0.0045, int(1300 * k), flesh, bend, 1.3),
            P('feet', body, lambda Q: Q[:, 1] - 0.7, [-0.45, -0.02, -0.18], [0.45, 0.72, 0.36], 0.0065, int(2100 * k), flesh, bend), Piece('jeans', jeans, [-0.48, 0.05, -0.33], [0.48, 1.25, 0.36], 0.009, int(2500 * k), denim, bend)]

if __name__ == '__main__':
    kit.occlusion = (lambda f: lambda P, N, world, reach=None: f(P, N, world, (0.012, 0.03, 0.06, 0.1)))(kit.occlusion)
    got = [[g['bone'], *np.round(hang(g['at'][None], 'R')[0] if g['bone'][-1] == 'R' else g['at'], 4).tolist(), *np.round(TURN['R'].T @ g['dir'] if g['bone'][-1] == 'R' else g['dir'], 3).tolist(), g['long'] if g['kind'] != 'small' else round(g['long'], 3), round(g['thick'], 4), g['kind']] for g in GROWN]
    print(len(got), 'prickles', {k: sum(1 for g in got if g[-1] == k) for k in ('arm', 'crown', 'small')})
    build(sys.argv, 'prickle', sk, pieces(), size=int(os.environ.get('SIZE', 1280)), info={'armOut': OUT, 'prickles': got, 'sore': [*SAC[0], 0.15], 'eyes': [[*np.round(out(e[:3]), 4).tolist(), round(e[3] * BIG_, 4)] for e in EYES]})
