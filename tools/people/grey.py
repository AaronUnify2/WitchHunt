"""The greys (docs/concept-art/grey-alien-2.jpg; docs/ALIEN_PLAN.md): one small, wizened body with a great head, on the
greys' own skeleton (src/render/alienModel.js ALIEN_JOINTS: the two must match), and everything any of them wears or
carries, all in one file. The game puts together what each one has on (src/render/greyBody.js) out of the file's `kit`:
each garment's triangles, and the body's own sorted by which garments hide them, so nothing's drawn under clothes.

    python grey.py [out]        SIZE=640 for a quick look; ONLY=head,trunk for some of it"""
import os, sys
import numpy as np
from kit import *
from parts import build, srgb, relief, Hand
import kit, parts

OUT = 0.5  # how far its arms are held out to be sculpted (radians)
JOINTS = [('root', None, 0, 0, 0), ('hips', 'root', 0, 0.9, 0), ('spine', 'hips', 0, 1.08, 0), ('chest', 'spine', 0, 1.26, 0), ('neck', 'chest', 0, 1.36, 0.01), ('head', 'neck', 0, 1.44, 0.02),
          ('shoulderR', 'chest', -0.14, 1.32, 0), ('elbowR', 'shoulderR', -0.18, 0.98, 0.02), ('wristR', 'elbowR', -0.2, 0.64, 0.04), ('shoulderL', 'chest', 0.14, 1.32, 0), ('elbowL', 'shoulderL', 0.18, 0.98, 0.02), ('wristL', 'elbowL', 0.2, 0.64, 0.04),
          ('hipR', 'hips', -0.075, 0.88, 0), ('kneeR', 'hipR', -0.08, 0.48, 0.02), ('ankleR', 'kneeR', -0.08, 0.07, -0.02), ('hipL', 'hips', 0.075, 0.88, 0), ('kneeL', 'hipL', 0.08, 0.48, 0.02), ('ankleL', 'kneeL', 0.08, 0.07, -0.02)]
TURN = {'L': rot(0, 0, OUT), 'R': rot(0, 0, -OUT)}
kit.ARM_OUT = OUT

class Bones(Skeleton):
    def __init__(self):
        self.names = [j[0] for j in JOINTS]; self.parent = {j[0]: j[1] for j in JOINTS}; self.rest = {j[0]: np.array(j[2:], float) for j in JOINTS}; self.at = {n: p.copy() for n, p in self.rest.items()}
        for s in 'LR':
            for n in ('elbow', 'wrist'): self.at[n + s] = TURN[s] @ (self.rest[n + s] - self.rest['shoulder' + s]) + self.rest['shoulder' + s]
sk = Bones()
def hang(P, s): S = sk.rest['shoulder' + s]; return (P - S) @ TURN[s] + S  # as sculpted -> hanging
def mix(c, col, k): k = np.clip(k, 0, 1)[:, None]; return c * (1 - k) + col * k
def mirror(P): q = P.copy(); q[:, 0] = np.abs(q[:, 0]); return q
def bump(x, w): return np.exp(-(x / w) ** 2)
def within(P, lo, hi, f):
    """f, worked out only inside a box (far off outside it)."""
    d = np.full(len(P), 1.0); m = np.all((P > lo) & (P < hi), 1)
    if m.any(): d[m] = f(P[m])
    return d

# ---- the head: a great swept-back skull, the face drawn down to a small chin -------------------------------------------------
EYE = np.array([0.0625, 1.5715, 0.0985]); LOOK = rot(0, 0.46, 0) @ rot(-0.04, 0, 0) @ rot(0, 0, 0.4)  # its left eye: turned out, slanted up
BALL = np.array([0.055, 0.037, 0.029])
LONG, HIGH, LOW = 0.047, 0.0215, 0.0225  # its opening: half its length, up and down to the lids
def eye(q):
    """(along it, up it, out of it) from the eye's middle; q mirrored to its left side."""
    return (q - EYE) @ LOOK
def slit(e):
    """Metres outside the opening between its lids (- in it)."""
    u = np.clip(e[:, 0] / LONG, -1, 1); a = np.where(e[:, 1] > 0, HIGH, LOW) * (1 - np.abs(u) ** 2.1) ** 0.85
    return np.maximum((np.abs(e[:, 1]) - a) * 0.8, np.abs(e[:, 0]) - LONG)
def ball(q): return ell(eye(q), [0, 0, 0], BALL)

def head(P):
    x, y, z = P.T; q = mirror(P); ax = q[:, 0]
    d = ell(P, [0, 1.655, -0.022], [0.142, 0.124, 0.16]); d = smin(d, ell(P, [0, 1.7, 0.03], [0.118, 0.082, 0.112]), 0.04)
    d = smin(d, ell(P, [0, 1.575, 0.045], [0.112, 0.1, 0.088]), 0.03)
    d = smin(d, chain(P, [(0, 1.53, 0.066), (0, 1.47, 0.086), (0, 1.436, 0.099)], [0.07, 0.043, 0.0225]), 0.04)
    d = smin(d, chain(q, [(0.084, 1.535, 0.05), (0.05, 1.468, 0.073), (0.012, 1.434, 0.1)], [0.026, 0.017, 0.014]), 0.022)  # the jaw
    d = smin(d, ell(q, [0.075, 1.528, 0.092], [0.036, 0.016, 0.03], (0, 0.5, 0.35)), 0.02)                                  # its cheekbones
    d = smin(d, chain(q, [(0.014, 1.586, 0.13), (0.052, 1.616, 0.122), (0.103, 1.634, 0.066)], [0.013, 0.016, 0.014]), 0.02)  # the brow
    d = smax(d, -ell(q, [0.066, 1.505, 0.121], [0.026, 0.026, 0.02]), 0.02)                                                   # hollow under them
    d = smax(d, -ell(q, [0.137, 1.655, 0.045], [0.02, 0.05, 0.05]), 0.03)                                                     # its temples
    # The eye: a socket, thick lids round a wet ball.
    near = (ax < 0.16) & (y > 1.49) & (y < 1.66) & (z > 0.0)
    if near.any():
        e = eye(q[near]); f = d[near]; b = ell(e, [0, 0, 0], BALL); o = slit(e)
        f = smax(f, -ell(e, [0, 0, 0.012], [0.062, 0.041, 0.034]), 0.012)
        lid = ell(e, [0, 0, 0], BALL + 0.0075) - 0.0035 * bump(o - 0.006, 0.006); lid = smax(lid, -np.maximum(o, -e[:, 2]), 0.003)
        f = smin(f, lid, 0.009); d[near] = np.minimum(f, b)
    # A small nose, two nostrils; a small sour mouth.
    d = smin(d, chain(P, [(0, 1.59, 0.121), (0, 1.55, 0.1255), (0, 1.518, 0.1325)], [0.012, 0.0115, 0.0105]), 0.03); d = smin(d, ell(P, [0, 1.513, 0.133], [0.0135, 0.0095, 0.012]), 0.012)
    d = smax(d, -ell(q, [0.0062, 1.5095, 0.1475], [0.0027, 0.0042, 0.0085], (0.5, 0, 0.35)), 0.002)
    m = lips(P); d = smin(d, chain(q, [(0.0, 1.479, 0.127), (0.012, 1.4775, 0.1245), (0.024, 1.471, 0.1185)], [0.006, 0.0052, 0.0035]), 0.01); d = smin(d, chain(q, [(0.0, 1.4665, 0.125), (0.013, 1.465, 0.1215)], [0.0068, 0.0055]), 0.01)
    d = d + 0.0024 * bump(m, 0.002)
    # The frown between its eyes; its forehead's creases, following the skull.
    d = d + 0.0016 * bump(ax - 0.0085 - 0.12 * np.maximum(0, y - 1.585), 0.0028) * step(1.565, 1.58, y) * step(1.625, 1.6, y) * (z > 0.08)
    w = y + 0.9 * ax * ax + 0.004 * noise(P, 24); d = d + 0.0011 * np.cos(w * 2 * np.pi / 0.0165) * step(1.63, 1.645, y) * step(1.7, 1.67, y) * step(0.085, 0.03, ax) * (z > 0.05)
    return d + 0.0007 * fbm(P, 26) + 0.0016 * fbm(P + 5, 9)

def lips(P):
    """The line of its mouth, turned down at the ends."""
    q = mirror(P) * [1, 1, 0]; return np.where(P[:, 2] > 0.09, chain(q, [(0.0, 1.4728, 0), (0.0115, 1.4722, 0), (0.019, 1.47, 0), (0.0245, 1.4662, 0)], [0, 0, 0, 0]), 1.0)

# ---- the trunk ------------------------------------------------------------------------------------------------------------------
HALF = Curve((0.8, 0.105), (0.86, 0.119), (0.92, 0.116), (0.99, 0.098), (1.06, 0.094), (1.14, 0.105), (1.22, 0.116), (1.29, 0.114), (1.335, 0.08), (1.37, 0.05))
FRONT = Curve((0.8, 0.05), (0.88, 0.068), (0.95, 0.073), (1.02, 0.064), (1.1, 0.06), (1.19, 0.072), (1.26, 0.067), (1.32, 0.045), (1.37, 0.034))
BACK = Curve((0.8, 0.066), (0.86, 0.074), (0.93, 0.062), (1.02, 0.054), (1.12, 0.062), (1.23, 0.072), (1.31, 0.058), (1.37, 0.036))
def torso(P):
    x, y, z = P.T; q = mirror(P); ax = q[:, 0]; front = step(-0.005, 0.03, z); back = 1 - front
    d = loft(P, HALF, FRONT, BACK, 0.8, 1.36, power=2.15, edge=0.03)
    d = smin(d, cap(P, [0, 1.31, -0.008], [0, 1.47, 0.02], 0.0375, 0.0335), 0.03)
    d = smin(d, chain(q, [(0.0, 1.378, -0.014), (0.06, 1.345, -0.014), (0.135, 1.318, -0.004)], [0.034, 0.031, 0.033]), 0.035)
    d = smin(d, chain(q, [(0.012, 1.317, 0.05), (0.06, 1.33, 0.05), (0.122, 1.343, 0.02)], [0.0085, 0.008, 0.009]), 0.013)  # collar bones
    d = smin(d, cap(q, [0.01, 1.325, 0.045], [0.034, 1.45, 0.0], 0.007, 0.009), 0.012)                                       # the cords of its neck
    d = smin(d, ell(q, [0.05, 1.262, 0.042], [0.05, 0.034, 0.022]), 0.035)                                                   # a poor flat chest
    d = smin(d, cap(q, [0.058, 1.285, -0.058], [0.05, 1.205, -0.06], 0.0085, 0.006), 0.022); d = smin(d, ell(q, [0.075, 1.245, -0.046], [0.034, 0.05, 0.018], (0.1, 0, 0.12)), 0.03)                                  # shoulder blades
    d = smin(d, ell(q, [0.088, 0.945, 0.035], [0.02, 0.028, 0.024]), 0.022)                                                  # hip bones
    ribs = np.cos((y + 0.42 * ax - 0.12 * np.abs(z)) * 2 * np.pi / 0.031)
    d = d - 0.0026 * ribs * step(0.018, 0.045, ax) * step(1.075, 1.105, y + 0.25 * ax) * step(1.235, 1.2, y)
    d = d - back * 0.0042 * bump(x, 0.011) * (0.4 + 0.6 * np.cos(y * 2 * np.pi / 0.029)) * step(0.9, 0.95, y) * step(1.38, 1.33, y)
    d = d + front * (0.0045 * bump(x, 0.009) * step(0.93, 0.99, y) * step(1.24, 1.2, y) + 0.005 * bump(ax - 0.048, 0.01) * step(0.9, 0.96, y) * step(1.09, 1.05, y))
    d = d + front * 0.006 * bump((y - 1.105 + 0.55 * ax), 0.012) * step(0.09, 0.05, ax)                                      # the hollow under its ribs
    d = d + 0.007 * bump(np.hypot(x, y - 1.0), 0.0065) * front
    return d + 0.0014 * fbm(P, 22)

# ---- its limbs --------------------------------------------------------------------------------------------------------------------
class Fingers(Hand):
    """The people's hand, its fingers half as long again, thin, thick at the knuckles."""
    def __init__(self, s, curl, bones=None):
        super().__init__(bones or sk, s, 0.168, 1.25, curl); W = self.at; f = []; self.curl = curl
        for i, (pts, r) in enumerate(self.f):
            base = pts[1]; new = [pts[0], base]; a = base
            for j in range(2, len(pts)): a = a + (pts[j] - pts[j - 1]) * (1.42 if i < 3 else 1.3); new.append(a)
            f.append((new, [0.0074, 0.0092, 0.0078, 0.0074, 0.0062]))
        self.f = f; t, _ = self.thumb
        if curl > 2: t = [t[0], np.array([-0.022, -0.046, 0.045]), np.array([-0.043, -0.071, 0.047]), np.array([-0.05, -0.099, 0.04])]
        else: t = [t[0], t[1], t[2] + [0, -0.006, 0.002], t[3] + [-0.002, -0.018, 0.002]]
        self.thumb = (t, [0.0125, 0.0098, 0.0082, 0.0066]); c = [self.at + self.R @ (np.array(v) * self.k) for v in [(a, b, g) for a in (-0.1, 0.03) for b in (-0.26, 0.05) for g in (-0.075, 0.085)]]; self.lo, self.hi = np.min(c, 0), np.max(c, 0)
    def sdf(self, P):
        q = self.own(P); palm = ell(q, [0, -0.052, 0.0], [0.0145, 0.05, 0.036]); palm = smin(palm, ell(q, [-0.006, -0.04, 0.02], [0.013, 0.03, 0.016]), 0.012)
        d = smin(palm, cap(q, [0, 0.05, 0], [0, -0.02, 0], 0.0195, 0.0185), 0.02)
        for (pts, r), z in zip(self.f, (0.025, 0.009, -0.008, -0.023)):
            d = smin(d, cap(q, [0.009, -0.02, z * 0.35], [0.0075, pts[1][1], z], 0.003, 0.0042), 0.006)  # its tendons
            g = chain(q, pts, r)
            for p, w in zip(pts[1:4], (0.0104, 0.0092, 0.0084)): g = smin(g, np.linalg.norm(q - p, axis=1) - w, 0.004)
            d = smin(d, g, 0.0045)
        return smin(d, chain(q, *self.thumb, 0.002), 0.008) * self.k
OPEN = {s: Fingers(s, 0.75) for s in 'LR'}; GRIP = {'R': Fingers('R', 3.3)}

def arm(P, s, hand):
    q = hang(P, s); q = q * [1 if s == 'L' else -1, 1, 1]; e = q - [0.18, 0.98, 0.02]
    d = ell(q, [0.142, 1.303, 0.002], [0.0345, 0.052, 0.038]); d = smin(d, chain(q, [(0.143, 1.31, 0), (0.158, 1.17, 0.008), (0.179, 0.995, 0.018)], [0.031, 0.0265, 0.0225]), 0.02)
    d = smin(d, ell(q, [0.158, 1.16, 0.022], [0.019, 0.07, 0.016]), 0.012)
    d = smin(d, ell(q, [0.18, 0.982, 0.006], [0.0235, 0.026, 0.0245]), 0.012); d = smin(d, ell(q, [0.18, 0.972, -0.012], [0.012, 0.016, 0.011]), 0.008)  # its elbow
    d = smin(d, chain(q, [(0.18, 0.98, 0.02), (0.186, 0.88, 0.027), (0.2, 0.65, 0.04)], [0.022, 0.0255, 0.0172]), 0.014); d = smin(d, cap(q, [0.19, 0.93, 0.045], [0.2, 0.7, 0.052], 0.007, 0.005), 0.012)
    d = smin(d, ell(q, [0.211, 0.652, 0.034], [0.009, 0.013, 0.01]), 0.007)
    return smin(d + 0.001 * fbm(P, 26), within(P, hand.lo, hand.hi, hand.sdf), 0.008)

def legs(P):
    q = mirror(P); d = chain(q, [(0.062, 0.86, 0.0), (0.073, 0.7, 0.012), (0.08, 0.5, 0.022)], [0.066, 0.05, 0.036], 0.02); d = smin(d, ell(q, [0.066, 0.86, -0.03], [0.055, 0.06, 0.05]), 0.03)
    d = smin(d, ell(q, [0.08, 0.485, 0.03], [0.0335, 0.037, 0.0325]), 0.014); d = smin(d, ell(q, [0.08, 0.487, 0.052], [0.02, 0.024, 0.014]), 0.007)  # knobbly knees
    d = smin(d, chain(q, [(0.08, 0.47, 0.016), (0.081, 0.36, -0.002), (0.08, 0.1, -0.018), (0.08, 0.05, -0.02)], [0.03, 0.0335, 0.0205, 0.021]), 0.018); d = smin(d, cap(q, [0.079, 0.44, 0.03], [0.079, 0.14, 0.0], 0.012, 0.009), 0.014)
    for s in (-1, 1): d = smin(d, ell(q, [0.08 + s * 0.02, 0.078 + 0.004 * s, -0.017], [0.008, 0.011, 0.01]), 0.008)
    r = q - [0.08, 0, 0]; a = 0.16; r = np.column_stack([r[:, 0] * np.cos(a) - r[:, 2] * np.sin(a), r[:, 1], r[:, 0] * np.sin(a) + r[:, 2] * np.cos(a)])
    f = ell(r, [0, 0.028, -0.043], [0.023, 0.029, 0.029]); f = smin(f, chain(r, [(0, 0.06, -0.012), (0, 0.036, 0.05), (0, 0.021, 0.088)], [0.024, 0.021, 0.0165]), 0.018); f = smin(f, ell(r, [0.001, 0.0185, 0.084], [0.037, 0.0165, 0.032]), 0.014)
    for x, l, w in ((-0.0255, 0.05, 0.0115), (-0.0065, 0.056, 0.0085), (0.0105, 0.049, 0.008), (0.026, 0.038, 0.0075)):
        t = chain(r, [(x, 0.0175, 0.092), (x * 1.12, 0.018, 0.092 + l * 0.6), (x * 1.16, 0.0095, 0.092 + l)], [w * 0.95, w, w * 0.82]); f = smin(f, t, 0.0045); f = smin(f, cap(r, [x * 0.35, 0.052, 0.005], [x, 0.027, 0.09], 0.0025, 0.0035), 0.007)
    d = smin(d, f, 0.016) + 0.001 * fbm(P, 26); return smax(d, 0.0012 - P[:, 1], 0.004)

BOX = {'L': ([0.06, 0.4, -0.12], [0.95, 1.42, 0.2]), 'R': ([-0.95, 0.4, -0.12], [-0.06, 1.42, 0.2])}
def whole(right):
    def body(P):
        d = within(P, [-0.25, 0.7, -0.2], [0.25, 1.55, 0.2], torso); d = smin(d, within(P, [-0.2, 1.36, -0.26], [0.2, 1.84, 0.22], head), 0.014)
        for s, h in (('L', OPEN['L']), ('R', right)): d = smin(d, within(P, *BOX[s], lambda Q: arm(Q, s, h)), 0.022)
        return smin(d, within(P, [-0.24, -0.05, -0.16], [0.24, 1.02, 0.22], legs), 0.02)
    return body
body, held_body = whole(OPEN['R']), whole(GRIP['R'])

# ---- its skin -----------------------------------------------------------------------------------------------------------------------
def freckles():
    """Where each is, how wide, how dark: on its skull, its shoulders, the backs of its arms, a few down its trunk."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(3); at = []
    P = r.uniform([-0.17, 1.5, -0.2], [0.17, 1.8, 0.16], (90000, 3)); P = P[np.abs(body(P)) < 0.002]; P = P[r.random(len(P)) < step(1.55, 1.68, P[:, 1]) + 0.12]; at.append(P[r.permutation(len(P))[:420]])
    P = r.uniform([-0.6, 0.6, -0.12], [0.6, 1.42, 0.12], (900000, 3)); P = P[np.abs(body(P)) < 0.0015]; P = P[r.random(len(P)) < 0.25 + 0.9 * step(0.1, 0.15, np.abs(P[:, 0])) * step(1.0, 1.25, P[:, 1])]; at.append(P[r.permutation(len(P))[:520]])
    P = np.concatenate(at); return cKDTree(P), r.uniform(0.0008, 0.0021, len(P)) * (1 + 1.1 * (r.random(len(P)) < 0.08)), r.uniform(0.25, 0.8, len(P))
FRECKLES = None
def skin(P, N):
    x, y, z = P.T; bone = np.clip((body(P - N * 0.013) + 0.013) / 0.013, 0, 1); dip = np.clip((0.02 - body(P + N * 0.02)) / 0.02, 0, 1);  q = mirror(P); ax = q[:, 0]; n1, n2, n3 = fbm(P + 1, 5), fbm(P + 21, 11), fbm(P + 41, 28)
    c = srgb(0x94867a) * (1 + 0.07 * n2 + 0.05 * n3 + 0.035 * fbm(P + 9, 140))[:, None]; c = mix(c, srgb(0x7c6f68), step(-0.05, 0.5, n1)); c = mix(c, srgb(0xb29f8a), 0.7 * step(0.0, 0.45, fbm(P + 61, 7)))
    c = mix(c, srgb(0x6b625f), 0.75 * step(0.03, -0.05, z) * step(0.45, 0.8, y)); c = mix(c, srgb(0x746b69), 0.7 * step(0.75, 0.2, y))  # greyer down its back and its shins
    c = mix(c, srgb(0x96685c), 0.4 * step(0.05, 0.5, fbm(P + 81, 9))); c = mix(c, srgb(0x8f6a60), 0.3 * step(0.1, 0.5, fbm(P + 87, 40)))  # blood near the surface, in blotches
    w = noise(P * [1, 0.7, 1] + 0.05 * fbm(P, 7)[:, None], 8); c = mix(c, srgb(0x646069), 0.3 * bump(w, 0.03) * step(-0.2, 0.3, n1 + 0.2))  # veins
    d, i = FRECKLES[0].query(P); r = FRECKLES[1][i]; c = mix(c, srgb(0x54402f), FRECKLES[2][i] * step(1.0, 0.45, d / r / (1 + 0.35 * noise(P, 500))))
    # Its skin's fine grain, and its creases: the backs of the joints, its neck, its belly, its brow.
    fold = 0.12 + 0.5 * step(1.36, 1.39, y) * step(1.46, 1.42, y) + 0.4 * bump(y - 1.02, 0.05) * (ax < 0.13) + 0.5 * bump(y - 0.49, 0.03) + 0.16 * bump(y - 1.66, 0.05) * (z > 0.03)
    c = c * relief(P, N, lambda Q: 0.0007 * fbm(Q, 130), 42, 0.0009)[:, None] * (1 + (relief(P, N, lambda Q: 0.0016 * (1 - np.abs(noise(Q * [0.6, 1.7, 0.6] + 0.012 * fbm(Q, 24)[:, None], 62))) ** 4, 45, 0.0011) - 1) * fold)[:, None]
    # What the light would miss, coming straight at it: dark in every hollow, pale and thin over every bone.
    low = np.clip(2.4 * dip, 0, 1) ** 0.8; low = low * (1 - 0.8 * step(1.585, 1.62, y) * step(0.085, 0.11, ax)); c =  c * (1 - 0.62 * low)[:, None]; c = mix(c, srgb(0x4b3934), 0.35 * low); c = mix(c, srgb(0xb79f8c), 0.55 * step(0.12, 0.5, bone) * (y > 0.1)); rib = np.cos((y + 0.42 * ax - 0.12 * np.abs(z)) * 2 * np.pi / 0.031) * step(0.018, 0.045, ax) * step(1.075, 1.105, y + 0.25 * ax) * step(1.245, 1.2, y) * (ax < 0.13); c = c * (1 + 0.17 * rib)[:, None]
    c = c * (1 - 0.3 * bump(ax, 0.007) * step(0.93, 0.99, y) * step(1.24, 1.2, y) * (z > 0) - 0.22 * bump(y - 1.105 + 0.55 * ax, 0.012) * step(0.09, 0.05, ax) * (z > 0))[:, None]
    big = fbm(P + 121, 13); c = c * (1 + 0.24 * big)[:, None]; c = mix(c, srgb(0x5c4c45), 0.42 * step(-0.05, 0.65, fbm(P + 131, 6.5))); c = mix(c, srgb(0x6b7072), 0.35 * step(0.1, 0.5, fbm(P + 141, 5)))
    # Red where the skin's thin: knuckles, elbows, knees, feet.
    red = 0.45 * bump(np.linalg.norm(q - [0.08, 0.487, 0.055], axis=1), 0.055) + 0.4 * step(0.09, 0.02, y)
    for s, hands in (('L', [OPEN['L']]), ('R', [OPEN['R'], GRIP['R']])):
        for h in hands:
            m = np.all((P > h.lo) & (P < h.hi), 1)
            if m.any():
                o = h.own(P[m]); k = np.zeros(m.sum())
                for pts, r in h.f + [h.thumb]:
                    for p in pts[1:]: k = np.maximum(k, 0.7 * bump(np.linalg.norm(o - p, axis=1), 0.0125))
                red[m] = np.maximum(red[m], k)
        E = sk['elbow' + s]; red = np.maximum(red, 0.5 * bump(np.linalg.norm(P - E - [0, 0, -0.03], axis=1), 0.035))
    c = mix(c, srgb(0x8a5a4c), red)
    # The face: raw, dark lids round the eyes, dark under the brow; the mouth; the nostrils.
    F = (y > 1.4) & (z > 0.0) & (ax < 0.17)
    if F.any():
        p, g = q[F], c[F]; e = eye(p); o = slit(e) + 0.3 * np.maximum(0, -0.005 - e[:, 2]); n = n3[F]
        g = mix(g, srgb(0x7a4f42), 0.85 * bump(np.maximum(0, o), 0.021) * (0.85 + 0.4 * n)); g = mix(g, srgb(0x54302a), 0.85 * bump(np.maximum(0, o - 0.001), 0.0075)); g = mix(g, srgb(0x2a1614), step(0.0022, 0.0004, o))
        g = mix(g, srgb(0xc6af96), 0.4 * bump(o - 0.0125, 0.004) * (e[:, 1] > 0))
        g = mix(g, srgb(0x5f4238), 0.75 * bump(p[:, 0] - 0.0085 - 0.12 * np.maximum(0, p[:, 1] - 1.585), 0.0035) * step(1.565, 1.58, p[:, 1]) * step(1.625, 1.6, p[:, 1]))
        g = mix(g, srgb(0x8f6455), 0.5 * bump(np.linalg.norm(p - [0, 1.515, 0.15], axis=1), 0.018)); g = mix(g, srgb(0x1c0f0d), step(0.0016, -0.0012, ell(p, [0.0062, 1.5095, 0.1475], [0.0031, 0.0046, 0.0095], (0.5, 0, 0.35))))
        m = lips(p); g = mix(g, srgb(0x85594c), 0.5 * bump(m, 0.0075)); g = mix(g, srgb(0x2e1712), step(0.0024, 0.0007, m + 0.05 * np.maximum(0, p[:, 0] - 0.012)))
        # The ball: near black, a little blue deep in it, darker round its edge.
        b = ball(p); u = np.hypot(e[:, 0] / 0.031, (e[:, 1] - 0.001) / 0.0265); iris = np.broadcast_to(srgb(0x06070a), g.shape); iris = mix(iris, srgb(0x2a465c), 0.6 * bump(u - 0.8, 0.16) * (0.7 + 0.5 * noise(p * [1, 1, 0], 260))); iris = mix(iris, srgb(0x47687f), 0.42 * bump(u - 0.72, 0.1) * step(0.004, -0.014, e[:, 1]))
        on = step(0.0012, 0.0002, b) * step(0.0015, -0.0005, o); g = mix(g, iris, on); c[F] = g
    return np.clip(c, 0, 1)

# ---- what they wear and carry ------------------------------------------------------------------------------------------------------------
def form(P, off=0.0):
    """Its trunk and shoulders with none of the bones showing, `off` further out: what clothes hang on."""
    q = mirror(P); d = loft(P, HALF, FRONT, BACK, 0.8, 1.36, power=2.15, edge=0.03); d = smin(d, chain(q, [(0.0, 1.378, -0.014), (0.06, 1.345, -0.014), (0.135, 1.318, -0.004)], [0.034, 0.031, 0.033]), 0.035); d = smin(d, chain(q, [(0.012, 1.317, 0.05), (0.06, 1.33, 0.05), (0.122, 1.343, 0.02)], [0.01, 0.01, 0.011]), 0.03); d = smin(d, ell(q, [0.05, 1.262, 0.043], [0.052, 0.036, 0.024]), 0.035); return d - off
def folds(P, scale=16, seed=0.0):
    """Creases in cloth: -0.4 (the valley) .. 0.6."""
    return np.abs(noise(P + seed + 0.03 * fbm(P + seed, 6)[:, None], scale)) - 0.4
def slope_y(P, line): return P[:, 1] - line

# The hat: felt, its crown cut to their skulls, creased and pinched, the brim rolled at the sides.
def hat_frame(P, tip=-0.12): return (P - [0, 1.676, -0.01]) @ rot(tip, 0, 0)
def hatted(tall, wide, wear):
    def f(P):
        q = hat_frame(P); x, y, z = q.T; ax = np.abs(x); k = np.clip(y / tall, 0, 1); a, b = 0.148 - 0.03 * k ** 1.5, 0.172 - 0.03 * k ** 1.5; z0 = z - 0.001
        e = np.hypot(ax / a, z0 / b); d = smax((e - 1) * 0.13, y - tall - 0.012 * np.cos(np.clip(z0 / 0.13, -1, 1) * np.pi), 0.045)
        d = smax(d, -ell(q, [0, tall + 0.012, -0.012], [0.032, 0.045, 0.115]), 0.03); d = smax(d, -ell(np.column_stack([ax, y, z]), [0.118, tall * 0.88, 0.072], [0.034, 0.06, 0.055]), 0.03)  # its crease, and where it's picked up by
        d = d + wear * (0.004 * fbm(P + 3, 11) + 0.0025 * noise(P, 26)); d = smax(d, -y - 0.002, 0.003)
        r = np.hypot(x / wide, z / (wide * 1.1)); lift = 0.062 * (ax / wide) ** 2.4 - 0.016 * (np.abs(z) / wide) ** 2 + wear * 0.009 * noise(np.column_stack([x, 0 * x, z]), 9)
        brim = smax(np.abs(y - lift) * 0.86 - 0.0042, (r - 1) * wide, 0.004); d = smin(d, brim, 0.012)
        band = smax(np.abs((e - 1) * 0.13 - 0.0005) - 0.0035, np.abs(y - 0.022) - 0.0125, 0.002); return np.minimum(d, band) if tall else d
    return f
hat, white = hatted(0.19, 0.272, 1.0), hatted(0.2, 0.29, 0.25)
def felt(col, dark, dust, band, tall, wide, clean):
    def f(P, N):
        q = hat_frame(P); x, y, z = q.T; k = np.clip(y / tall, 0, 1); e = np.hypot(x / (0.148 - 0.03 * k ** 1.5), (z - 0.001) / (0.172 - 0.03 * k ** 1.5)); r = np.hypot(x / wide, z / (wide * 1.1)); n = fbm(P + 2, 9)
        c = srgb(col) * (1 + 0.14 * n + 0.07 * noise(P, 260))[:, None]; c = mix(c, srgb(dark), (0.75 - 0.4 * clean) * step(0.0, 0.5, fbm(P + 31, 6))); c = mix(c, srgb(dust), (0.6 - 0.35 * clean) * step(0.3, 0.9, N[:, 1]) * step(-0.25, 0.35, fbm(P + 51, 8)) * (np.abs(y - 0.024) > 0.02))
        c = mix(c, srgb(dark) * 0.8, (0.8 - 0.35 * clean) * bump(y - 0.045, 0.016) * step(1.12, 1.03, e) * step(-0.3, 0.3, n)); c = mix(c, srgb(dust), (0.65 - 0.3 * clean) * step(0.955, 0.99, r)); c = c * (1 - 0.35 * bump(r - 0.93, 0.006) * step(0.05, 0.01, np.abs(y - 0.03) * 0.3))[:, None]
        on = (np.abs(y - 0.022) < 0.0128) & (e < 1.09) & (e > 0.9); b = srgb(band) * (1 + 0.25 * fbm(P, 40))[:, None]; b = b * (1 - 0.4 * bump(np.abs(y - 0.022) - 0.0095, 0.0012))[:, None]; buck = on & (np.abs(x - 0.0) < 0.0) ; c = np.where(on[:, None], b, c)
        return np.clip(c * relief(P, N, lambda Q: 0.0016 * fbm(Q, 34), 40)[:, None], 0, 1)
    return f

# The bandana: rolled round the neck, a point of it down the chest, tied behind.
def bandana(P):
    x, y, z = P.T; q = P - [0, 1.367, -0.002]; t = q @ rot(0.16, 0, 0); a = np.arctan2(t[:, 0], t[:, 2]); r = np.hypot(t[:, 0] / 1.06, t[:, 2])
    d = np.hypot(r - 0.047, t[:, 1] * 0.72) - 0.0145 - 0.0032 * np.sin(t[:, 1] * 330 + 2.5 * np.sin(a * 2)) - 0.002 * noise(P, 30)
    w = 0.088 * np.clip((y - 1.228) / 0.12, 0, 1); bib = smax(np.abs(form(P, 0.0165) - 0.004 * np.cos(x * 95 + 9 * y) * step(1.24, 1.33, y)) - 0.0026, np.maximum(np.abs(x) - w, y - 1.362), 0.003); d = smin(d, np.maximum(bib, 0.01 - z), 0.008)
    d = smin(d, ell(P, [0.004, 1.372, -0.064], [0.014, 0.012, 0.011]), 0.006)
    for s, lx in ((1, 0.03), (-1, 0.018)): d = smin(d, chain(P, [(0.004, 1.37, -0.066), (0.004 + s * lx, 1.335, -0.077), (0.004 + s * lx * 1.5, 1.288, -0.074)], [0.006, 0.01, 0.0045]), 0.005)
    return d
def red_cotton(P, N):
    x, y, z = P.T; n = fbm(P + 7, 12); c = srgb(0x742320) * (1 + 0.14 * n + 0.05 * noise(P, 300))[:, None]; c = mix(c, srgb(0x8a4a3e), 0.6 * step(0.0, 0.5, fbm(P + 17, 7))); c = mix(c, srgb(0x4c1512), 0.6 * step(0.05, 0.5, fbm(P + 27, 9)))
    cell = np.column_stack([(x * 62 + 0.5) % 1 - 0.5, (y * 62 + 0.5 * (np.floor(x * 62 + 0.5) % 2) + 0.5) % 1 - 0.5]); dot = np.hypot(cell[:, 0], cell[:, 1]); c = mix(c, srgb(0xc7ab94), 0.34 * step(0.17, 0.1, dot) * (z > 0.0) + 0.0 * dot); c = mix(c, srgb(0xc7ab94), 0.2 * bump(dot - 0.32, 0.03) * (z > 0))
    return np.clip(c * relief(P, N, lambda Q: 0.0018 * folds(Q, 42), 40)[:, None], 0, 1)

# The waistcoat: old leather, open down the front.
def edge(P):
    """Metres from its open edges (+ inside the cut-away)."""
    x, y, z = P.T; q = mirror(P); ax = q[:, 0]; v = np.where(z > 0, 0.021 + 0.3 * np.clip(y - 1.08, 0, 0.17) + 0.35 * np.clip(0.985 - y, 0, 1) - ax, -0.05); neck = 0.066 - np.hypot(x, z * 1.05); neck = np.where(y > 1.28, neck, -0.05)
    arm = ax - 0.117 - 0.05 * step(1.215, 1.13, y); hem = 0.943 - 0.014 * step(0.03, 0.1, z) * step(0.09, 0.04, ax) + 0.0 * y - y; return np.max([v, neck, arm, hem], 0)
def vest(P):
    y = P[:, 1]; d = form(P, 0.0125 + 0.011 * step(1.06, 0.94, y)) + 0.0045 * folds(P, 13, 4.0) * step(1.3, 1.2, y); return smax(np.abs(d) - 0.0036, edge(P), 0.003)
def leather(col, light, dark, seams=None):
    def f(P, N):
        n = fbm(P + 5, 9); c = srgb(col) * (1 + 0.2 * n + 0.08 * noise(P, 190))[:, None]; c = mix(c, srgb(light), 0.6 * step(0.05, 0.5, fbm(P + 15, 13))); c = mix(c, srgb(dark), 0.7 * step(0.0, 0.5, fbm(P + 25, 6)))
        c = c * relief(P, N, lambda Q: 0.0016 * folds(Q, 48), 42)[:, None] * relief(P, N, lambda Q: 0.0007 * noise(Q, 210), 30, 0.001)[:, None]
        if seams is not None: c = seams(c, P, N)
        return np.clip(c, 0, 1)
    return f
def vest_seams(c, P, N):
    x, y, z = P.T; e = edge(P); c = mix(c, srgb(0x9a7650), 0.55 * step(-0.0045, -0.0005, e)); dash = (((x * 0.3 + y + z * 0.5) * 210) % 1 < 0.6); c = mix(c, srgb(0xa98f68), 0.75 * bump(e + 0.0085, 0.0011) * dash); c = c * (1 - 0.35 * bump(e + 0.0105, 0.0014))[:, None]
    q = mirror(P); pocket = np.abs(np.maximum(np.abs(q[:, 0] - 0.066) - 0.022, np.abs(y - 1.075) - 0.017)); c = c * (1 - 0.45 * bump(pocket, 0.0016) * (z > 0.01))[:, None]
    for yy in (0.985, 1.02, 1.055): r = np.hypot(q[:, 0] - 0.0315, y - yy); m = (z > 0.02) & (x > 0); c = np.where((m & (r < 0.0052))[:, None], srgb(0x8d8672) * (1 + 0.6 * step(-0.005, 0.005, (y - yy) + (q[:, 0] - 0.0315) * 0.4))[:, None] * 0.8, c)
    return mix(c, srgb(0x857763), 0.35 * step(0.99, 0.94, y))

STAR = np.array([0.0855, 1.2])
def star_shape(P):
    x, y = P[:, 0] - STAR[0], P[:, 1] - STAR[1]; r = np.hypot(x, y); a = (np.arctan2(x, y) / (2 * np.pi / 5) + 0.5) % 1 - 0.5; return r * np.cos(np.abs(a) * 2 * np.pi / 5 + 0.0) + r * np.sin(np.abs(a) * 2 * np.pi / 5) * 1.05 - 0.0205
def star(P):
    x, y = P[:, 0] - STAR[0], P[:, 1] - STAR[1]; r = np.hypot(x, y); a = 2 * np.pi / 5; t = np.arctan2(x, y); d = smax(np.abs(form(P, 0.0185) - 0.004 * step(0.024, 0.0, r)) - 0.003, star_shape(P) * 0.7, 0.0015)
    for i in range(5): d = np.minimum(d, np.linalg.norm(np.column_stack([x - 0.0235 * np.sin(i * a), y - 0.0235 * np.cos(i * a), form(P, 0.0185)]), axis=1) - 0.0042)
    return np.maximum(d, 0.01 - P[:, 2])
def tin(P, N):
    r = np.hypot(P[:, 0] - STAR[0], P[:, 1] - STAR[1]); c = srgb(0xb5b0a2) * (0.86 + 0.25 * N[:, 1] + 0.12 * fbm(P, 60))[:, None]; c = mix(c, srgb(0x55503f), 0.7 * bump(r - 0.0115, 0.0011) + 0.5 * step(0.1, 0.6, fbm(P + 3, 70))); return np.clip(c, 0, 1)

# Trousers: old canvas, too loose for it; ragged at the hem.
def trousers(P):
    x, y, z = P.T; q = mirror(P); d = ell(P, [0, 0.885, -0.006], [0.146, 0.12, 0.098]); d = smin(d, loft(P, lambda v: HALF(v) + 0.011, lambda v: FRONT(v) + 0.011, lambda v: BACK(v) + 0.011, 0.88, 1.0, power=2.2, edge=0.01), 0.02)
    d = smin(d, chain(q, [(0.073, 0.86, -0.002), (0.08, 0.49, 0.022), (0.082, 0.09, -0.006)], [0.08, 0.06, 0.052], 0.04), 0.035)
    w = 0.3 + 0.9 * bump(y - 0.485, 0.07) + step(0.32, 0.12, y) + 0.8 * bump(y - 0.82, 0.06); a = np.arctan2(z, q[:, 0] - 0.08); d = d + 0.013 * w * folds(np.column_stack([a * 0.045 + x, y + 0.016 * np.sin(a * 2), z * 0.3]), 21, 2.0)
    return smax(smax(d, y - 0.968, 0.004), 0.092 + 0.02 * noise(P * [1, 0, 1], 19) + 0.012 * noise(P * [1, 0, 1], 55) - y, 0.003)
def canvas(P, N):
    x, y, z = P.T; q = mirror(P); n = fbm(P + 3, 8); c = srgb(0x51483c) * (1 + 0.16 * n + 0.07 * noise(P, 240))[:, None]; c = mix(c, srgb(0x786a54), 0.75 * step(0.0, 0.06, z) * (bump(y - 0.49, 0.07) + 0.6 * step(0.5, 0.8, y) * bump(q[:, 0] - 0.08, 0.05)) * (0.7 + 0.6 * n)); a = np.arctan2(z, q[:, 0] - 0.08)
    c = c * (1 + 0.55 * folds(np.column_stack([a * 0.045 + x, y + 0.016 * np.sin(a * 2), z * 0.3]), 21, 2.0))[:, None]; c = mix(c, srgb(0x6d5b43) * (1 + 0.3 * n)[:, None], np.clip(0.85 * step(0.4, 0.1, y) + 0.5 * step(0.1, 0.5, fbm(P + 33, 6)), 0, 0.85))
    c = c * (1 - 0.4 * np.clip(bump(z + 0.002, 0.0022) * (q[:, 0] > 0.09) + bump(x, 0.002) * (y > 0.84), 0, 1))[:, None]; c = np.where((N[:, 1] < -0.8)[:, None] & (y < 0.14)[:, None], c * 0.25, c)
    return np.clip(c * relief(P, N, lambda Q: 0.0022 * noise(Q, 60), 36)[:, None], 0, 1)

# Boots: pointed, stacked heels, shafts to the shin, cracked across the ankle.
def foot_frame(P): q = mirror(P); r = q - [0.08, 0, 0]; a = 0.16; return np.column_stack([r[:, 0] * np.cos(a) - r[:, 2] * np.sin(a), r[:, 1], r[:, 0] * np.sin(a) + r[:, 2] * np.cos(a)])
def boots(P):
    q = mirror(P); r = foot_frame(P); x, y, z = r.T; w = np.interp(z, [-0.085, -0.06, -0.01, 0.04, 0.095, 0.15, 0.185, 0.2], [0.018, 0.031, 0.031, 0.033, 0.043, 0.032, 0.016, 0.006]); top = np.interp(z, [-0.085, -0.02, 0.03, 0.08, 0.13, 0.2], [0.09, 0.1, 0.098, 0.068, 0.05, 0.032])
    low = 0.012 + 0.02 * step(0.05, -0.03, z); foot = smax(smax(np.abs(x) - w, y - top, 0.03), np.maximum(-0.082 - z, z - 0.198), 0.024); foot = smax(foot, low - y, 0.004)
    sole = smax(smax(np.abs(x) - w - 0.004, np.maximum(-0.086 - z, z - 0.203), 0.01), np.abs(y - low + 0.004) - 0.0075, 0.002); heel = smax(smax(np.abs(x) - 0.029, np.abs(z + 0.056) - 0.026, 0.008), np.abs(y - 0.014) - 0.014, 0.002)
    s = q - [0.08, 0, 0]; ys = s[:, 1]; cz = np.interp(ys, [0.06, 0.16, 0.32], [-0.014, -0.008, 0.002]); rr = np.interp(ys, [0.05, 0.11, 0.2, 0.31], [0.043, 0.0415, 0.056, 0.067]); lip = 0.296 + 0.02 * np.cos(np.arctan2(s[:, 0], s[:, 2] - cz) * 2)
    shaft = np.hypot(s[:, 0], (s[:, 2] - cz) * 0.96) - rr; pull = np.abs(shaft) - 0.0042; shaft = np.where(ys > 0.24, np.maximum(pull, -10), shaft); shaft = smax(shaft, np.maximum(ys - lip, 0.05 - ys), 0.004)
    d = smin(foot, shaft, 0.028) - 0.004 * folds(P * [1, 1.6, 1], 26, 6.0) * step(0.2, 0.13, y) * step(0.12, 0.05, np.abs(z)); d = np.minimum(d, np.minimum(sole, heel)); strap = np.abs(ell(r, [0, 0.062, 0.0], [0.047, 0.05, 0.075], (0.5, 0, 0))) - 0.003
    return d
def boot_leather(c, P, N):
    r = foot_frame(P); x, y, z = r.T; low = 0.012 + 0.02 * step(0.05, -0.03, z); c = np.where((y < low + 0.004)[:, None], srgb(0x2a1c12) * (1 + 0.2 * noise(P, 160) + 0.25 * np.sin(y * 900) * (z < -0.03))[:, None], c)
    c = mix(c, srgb(0x9a7a50), 0.5 * bump(y - low - 0.0065, 0.0011) * ((z * 190 % 1) < 0.6)); c = mix(c, srgb(0x867258), np.clip(0.75 * step(0.09, 0.02, y) * step(-0.3, 0.3, fbm(P + 9, 14)) + 0.5 * step(0.13, 0.18, z), 0, 0.8))
    a = np.arctan2(P[:, 0] - np.sign(P[:, 0]) * 0.08, P[:, 2]); m = (y > 0.13) & (y < 0.285); st = np.minimum(np.abs(np.sin(a * 2) * 0.045 - (y - 0.21)), np.abs(np.sin(a * 2) * 0.03 - (y - 0.21))); c = mix(c, srgb(0xa8875a), 0.55 * bump(st, 0.0013) * m); return c * (1 - 0.35 * bump(np.minimum(np.abs(a - np.pi / 2), np.abs(a + np.pi / 2)) * 0.05, 0.0015) * (y > 0.1))[:, None]

# ---- the guns: the game's own pistol and pump shotgun (src/player/ViewModel.js), full size in small hands -------------------------------
REAL = 1.7 / 1.4  # a real metre, in the size it's sculpted at
def poly(q, pts, half, r=0.003):
    """An outline in (ahead, up), `half` thick either side."""
    from parts import polygon
    return smax(polygon(np.column_stack([q[:, 2], q[:, 1]]), pts) , np.abs(q[:, 0]) - half, r)
def bar(q, c, h, r=0.0015): d = np.abs(q - np.array(c)) - np.array(h) + r; return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - r
def rod(q, y, z0, z1, r): return np.maximum(np.hypot(q[:, 0], q[:, 1] - y) - r, np.abs(q[:, 2] - (z0 + z1) / 2) - (z1 - z0) / 2)
def m1911(q):  # q: real metres, x across, y up, z ahead; the slide's back at 0
    slide = poly(q, [(0, 0), (0, 0.03), (0.17, 0.03), (0.2, 0.026), (0.2, 0)], 0.013); slide = slide + 0.0012 * (np.abs(np.sin(q[:, 2] * np.pi / 0.006)) > 0.7) * (q[:, 2] > 0.008) * (q[:, 2] < 0.046)
    d = np.min([slide, rod(q, 0.012, 0.19, 0.208, 0.0078), bar(q, (0, 0.033, 0.185), (0.003, 0.005, 0.006)), bar(q, (0, 0.033, 0.008), (0.011, 0.005, 0.006)), poly(q, [(0, 0), (0.2, 0), (0.2, -0.016), (0.12, -0.018), (0.11, -0.03), (0.05, -0.03), (0.04, -0.016), (0, -0.016)], 0.012),
                bar(q, (0, -0.046, 0.082), (0.0055, 0.0025, 0.027)), bar(q, (0, -0.036, 0.108), (0.0055, 0.012, 0.0025)), bar(q, (0, -0.03, 0.068), (0.003, 0.009, 0.003)), bar(q, (0, -0.012, -0.012), (0.01, 0.004, 0.014)), bar(q, (0, 0.03, -0.006), (0.004, 0.01, 0.005))], 0)
    return smin(d, poly(q, [(0.0, -0.006), (0.05, -0.006), (0.052, -0.03), (0.026, -0.125), (-0.026, -0.12), (-0.004, -0.03)], 0.0155, 0.007), 0.003)
def pump(q):  # the middle of its grip at 0
    z = q[:, 2]; butt = poly(q, [(-0.245, -0.125), (-0.24, 0.012), (-0.08, 0.004), (0.02, 0.012), (0.02, -0.03), (-0.03, -0.045), (-0.08, -0.07)], 0.02, 0.014); d = np.min([butt, bar(q, (0, -0.056, -0.246), (0.02, 0.066, 0.006), 0.005), poly(q, [(0.0, -0.032), (0.0, 0.022), (0.17, 0.022), (0.182, 0.012), (0.182, -0.032)], 0.0235, 0.007),
        rod(q, 0.022, 0.17, 0.64, 0.0145), rod(q, -0.012, 0.17, 0.56, 0.0125), bar(q, (0, 0.04, 0.41), (0.0038, 0.004, 0.23)), np.linalg.norm(q - [0, 0.046, 0.632], axis=1) - 0.0045, bar(q, (0, -0.066, 0.045), (0.006, 0.0025, 0.03)), bar(q, (0, -0.05, 0.073), (0.006, 0.017, 0.0025)), bar(q, (0, -0.048, 0.035), (0.003, 0.012, 0.003))], 0)
    grip = rod(q, -0.012, 0.29, 0.45, 0.0215) + 0.0022 * (np.sin((z - 0.29) * 2 * np.pi / 0.02) > 0.2); return np.minimum(d, grip)
def spanner(q):
    z = q[:, 2]; d = smax(np.abs(q[:, 0]) - 0.0045, np.abs(q[:, 1]) - 0.0095, 0.004); d = np.maximum(d, np.abs(z - 0.075) - 0.13); jaw = smax(np.hypot(q[:, 1], z - 0.215) - 0.03, np.abs(q[:, 0]) - 0.007, 0.004); jaw = np.maximum(jaw, -bar(q, (0, 0.004, 0.235), (0.02, 0.012, 0.026))); ring = smax(np.abs(np.hypot(q[:, 1], z + 0.062) - 0.017) - 0.0065, np.abs(q[:, 0]) - 0.006, 0.003); return np.min([d, jaw, ring], 0)
TUNNEL = np.array([-0.0265, -0.083, 0.004])  # what its fingers close round, from its wrist, in the hand's own frame
def in_hand(lean, at):
    """Real metres in a held thing's own frame (x across, y up, z ahead): `lean`, from straight down the arm up toward its thumb; `at`: its point that's in the fist."""
    h = GRIP['R']; c = h.at + h.R @ (TUNNEL * h.k); X, D, Z = h.R.T; b = -D * np.cos(lean) + Z * np.sin(lean); u = D * np.sin(lean) + Z * np.cos(lean); a = np.cross(u, b); M = np.stack([a, u, b], 1); return lambda P: (P - c) @ M / REAL + np.array(at)
LEAN = {'pistol': 0.27, 'shotgun': 1.05, 'wrench': 1.45}
PISTOL, SHOTGUN, WRENCH = in_hand(LEAN['pistol'], (0, -0.058, 0.02)), in_hand(LEAN['shotgun'], (0, -0.02, -0.055)), in_hand(LEAN['wrench'], (0, 0, 0.0))
def tool(f, frame): return lambda P: f(frame(P)) * REAL
def steel(frame, wood, woody):
    def f(P, N):
        q = frame(P); n = fbm(P, 30); c = srgb(0x35383d) * (0.85 + 0.35 * np.clip(N[:, 1], -0.3, 1) + 0.12 * n)[:, None]; c = mix(c, srgb(0x7c7a74), 0.5 * step(0.2, 0.6, fbm(P + 3, 45))); c = mix(c, srgb(0x5b3f2a), 0.4 * step(0.2, 0.6, fbm(P + 13, 24)))
        g = np.sin((q[:, 1] * 260 + 5 * fbm(P * [3, 1, 1], 22))); w = srgb(wood) * (1 + 0.18 * g + 0.2 * n)[:, None]; return np.clip(np.where(woody(q)[:, None], w, c), 0, 1)
    return f
pistol_wood = lambda q: (q[:, 1] < -0.022) & (q[:, 1] > -0.112) & (np.abs(q[:, 0]) > 0.009) & (q[:, 2] < 0.0445 + 0.27 * (q[:, 1] + 0.03) + 0.004)
pump_wood = lambda q: ((q[:, 2] < 0.0) & (q[:, 2] > -0.238)) | ((q[:, 2] > 0.288) & (q[:, 2] < 0.452) & (np.hypot(q[:, 0], q[:, 1] + 0.012) > 0.0165) & (q[:, 1] < 0.008))
no_wood = lambda q: np.zeros(len(q), bool)

# The gun belt, slung; its cartridges; a holster (the left one's full).
def belt_line(P): return 0.9225 + 0.13 * P[:, 0]
def hips_out(P): return np.minimum(ell(P, [0, 0.885, -0.006], [0.146, 0.12, 0.098]), loft(P, lambda v: HALF(v) + 0.011, lambda v: FRONT(v) + 0.011, lambda v: BACK(v) + 0.011, 0.86, 1.0, power=2.2, edge=0.01))
def rounds(P):
    x, y, z = P.T; a = np.arctan2(x, z); s = a * 0.125 / 0.0165; k = (s + 0.5) % 1 - 0.5; d = np.hypot(k * 0.0165, hips_out(P) - 0.0125) - 0.0055; return np.where(np.abs(a) > 0.75, smax(d, np.abs(y - belt_line(P) - 0.002) - 0.0165, 0.003), 0.05)
def belt(P):
    y = P[:, 1]; d = smax(np.abs(hips_out(P) - 0.0065) - 0.0045, np.abs(y - belt_line(P)) - 0.0165, 0.003); buckle = smax(np.abs(hips_out(P) - 0.013) - 0.0035, np.maximum(np.abs(P[:, 0]) - 0.0215, np.abs(y - belt_line(P)) - 0.019), 0.004); buckle = np.maximum(buckle, 0.02 - P[:, 2]); return np.min([d, rounds(P), buckle], 0)
def belt_seams(c, P, N):
    r = rounds(P); y = P[:, 1] - belt_line(P); c = np.where((r < 0.0008)[:, None], np.where((np.abs(y) < 0.006)[:, None], c * 0.85, srgb(0xa98444) * (0.8 + 0.5 * np.clip(N[:, 1] + 0.2, 0, 1))[:, None]), c); b = (np.abs(P[:, 0]) < 0.022) & (P[:, 2] > 0.02) & (hips_out(P) > 0.0112); m = srgb(0x9c937c) * (0.85 + 0.3 * N[:, 1] + 0.2 * fbm(P, 60))[:, None]
    m = m * (1 - 0.6 * bump(np.maximum(np.abs(P[:, 0]) - 0.014, np.abs(y) - 0.0115), 0.0016))[:, None]; return np.where(b[:, None], m, mix(c, srgb(0xa98f68), 0.5 * bump(np.abs(y) - 0.0125, 0.0011) * ((np.arctan2(P[:, 0], P[:, 2]) * 24) % 1 < 0.6)))
def pouch(P):
    q = P - [0.158, 0.83, 0.006]; q = q @ rot(0.12, 0, 0.1); w = np.interp(q[:, 1], [-0.125, -0.05, 0.07], [0.02, 0.029, 0.041]); d = smax(smax(np.abs(q[:, 0]) - 0.0185, np.abs(q[:, 2]) - w, 0.02), np.maximum(-0.122 - q[:, 1], q[:, 1] - 0.062 - 0.55 * np.maximum(0, -q[:, 2] - 0.0)), 0.006); hole = smax(np.abs(q[:, 0]) - 0.0125, np.abs(q[:, 2]) - w + 0.007, 0.012); d = smax(d, -np.maximum(hole, 0.0 - q[:, 1]), 0.002)
    loop = smax(smax(np.abs(q[:, 0] + 0.014) - 0.0055, np.abs(q[:, 2]) - 0.02, 0.004), np.abs(q[:, 1] - 0.075) - 0.045, 0.004); tie = np.abs(np.hypot(q[:, 0] - 0.0, q[:, 2] / 1.45) - 0.0225) - 0.002; tie = np.maximum(tie, np.abs(q[:, 1] + 0.055) - 0.005); return np.min([d, loop, tie], 0)
def holster(side): return lambda P: pouch(P * [side, 1, 1])
def sheathed(P): q = (P - [0.158, 0.83, 0.006]) @ rot(0.12, 0, 0.1); return np.column_stack([q[:, 0], q[:, 2], -q[:, 1]]) / REAL + [0, 0.012, 0.066]
def holster_full(P): return np.minimum(pouch(P), m1911(sheathed(P)) * REAL)
def pouch_seams(c, P, N):
    q = P * [np.where(P[:, 0] > 0, 1, -1)[0] if len(P) else 1, 1, 1]; q = (mirror(P) - [0.158, 0.83, 0.006]) @ rot(0.12, 0, 0.1); w = np.interp(q[:, 1], [-0.125, -0.05, 0.07], [0.02, 0.029, 0.041]); e = np.abs(q[:, 2]) - w; c = mix(c, srgb(0xa98f68), 0.65 * bump(e + 0.007, 0.0012) * ((q[:, 1] * 190) % 1 < 0.6)); return mix(c, srgb(0x8c6a45), 0.5 * step(-0.003, 0.0, e))
def full_colour(P, N): g = m1911(sheathed(P)) * REAL < pouch(P); return np.where(g[:, None], steel(sheathed, 0x5a3a22, pistol_wood)(P, N), HIDE(P, N))
HIDE = leather(0x4b2f1c, 0x6f4c2f, 0x2a1a10, pouch_seams)

# ---- aboard: the mechanics' padded vest, the crew's suit ----------------------------------------------------------------------------------
LIT = srgb(0x52f0ff)  # (the game lights whatever's this colour: src/render/greyBody.js)
def collar(P, y0, tall, rx, rz, thick=0.0045): q = (P - [0, y0, -0.002]) @ rot(0.2, 0, 0); r = (np.hypot(q[:, 0] / rx, q[:, 2] / rz) - 1) * min(rx, rz); return smax(np.abs(r - 0.12 * np.maximum(0, q[:, 1])) - thick, np.maximum(-q[:, 1], q[:, 1] - tall - 0.01 * step(0.02, -0.04, q[:, 2])), 0.003), q[:, 1] - tall - 0.01 * step(0.02, -0.04, q[:, 2])
def lapel(P):
    """The two lit lines down its front, from the collar in to a point."""
    q = mirror(P); return np.where(P[:, 2] > 0, np.abs(q[:, 0] - 0.012 - 0.34 * np.clip(P[:, 1] - 1.2, 0, 1)), 1.0)
def pads(P): y = P[:, 1]; return np.sqrt(np.abs(np.cos(np.pi * y / 0.0335)))
def padded(P):
    x, y, z = P.T; q = mirror(P); ax = q[:, 0]; plain = step(0.03, 0.022, ax) * (z > 0); seam = 0.004 * bump(ax - 0.062, 0.004); d = form(P, 0.0145) - 0.0055 * pads(P) * (1 - plain) * step(1.33, 1.3, y) + seam
    d = smax(d, np.max([0.905 - y, y - 1.385, ax - 0.119 - 0.05 * step(1.215, 1.13, y)], 0), 0.008); d = smax(d, -(np.hypot(x / 0.05, (z + 0.004) / 0.047) - 1) * 0.047 - 0.0 + np.where(y > 1.3, 0, -0.1), 0.003); c, _ = collar(P, 1.338, 0.042, 0.055, 0.052, 0.0055); d = smin(d, c, 0.008)
    bandd = smax(np.abs(form(P, 0.0205)) - 0.0045, np.abs(y - 0.924) - 0.0135, 0.003); d = np.minimum(d, bandd)
    for sx, w in ((0.098, 0.024), (-0.1, 0.02)): d = smin(d, bar(P, (sx, 0.905, 0.05), (w, 0.028, 0.014), 0.006), 0.004)  # what it keeps its bits in
    return d
def padding(P, N):
    x, y, z = P.T; q = mirror(P); ax = q[:, 0]; n = fbm(P, 14); c = srgb(0x24272f) * (1 + 0.2 * n + 0.1 * noise(P, 260))[:, None]; c = c * (0.62 + 0.5 * pads(P))[:, None]; c = mix(c, srgb(0x4a505c), 0.5 * step(0.15, 0.55, fbm(P + 5, 20)) * step(0.7, 0.95, pads(P))); c = c * (1 - 0.5 * bump(ax - 0.062, 0.003))[:, None]
    c = np.where((np.abs(y - 0.924) < 0.0138)[:, None], srgb(0x17181d) * (1 + 0.3 * n)[:, None], c); d, top = collar(P, 1.338, 0.042, 0.055, 0.052, 0.0055); on = (np.abs(d) < 0.003) & (top > -0.0085); c = np.where(on[:, None], LIT, c); l = lapel(P); c = c * (1 - 0.5 * bump(l, 0.0085) * (y > 1.19))[:, None]; c = mix(c, LIT, step(0.0042, 0.003, l) * (y > 1.196) * (y < 1.352) * (d > 0.002))
    c = mix(c, LIT, (np.hypot(x - 0.098, y - 0.918) < 0.0042) * (z > 0.05)); return np.clip(c, 0, 1)

def sleeve(P, s): q = hang(P, s) * [1 if s == 'L' else -1, 1, 1]; d = ell(q, [0.142, 1.305, 0.002], [0.045, 0.06, 0.047]); d = smin(d, chain(q, [(0.143, 1.3, 0), (0.18, 0.985, 0.012), (0.2, 0.64, 0.039)], [0.043, 0.0385, 0.029]), 0.02); d = smin(d, chain(q, [(0.182, 0.95, 0.022), (0.188, 0.87, 0.03), (0.194, 0.78, 0.034)], [0.034, 0.0335, 0.028]), 0.015); d = smin(d, ell(q, [0.18, 0.98, 0.0], [0.034, 0.038, 0.036]), 0.012); return smax(d, 0.655 - q[:, 1], 0.003), q
def suit(P):
    x, y, z = P.T; q = mirror(P); d = form(P, 0.0095); d = smin(d, ell(P, [0, 0.875, -0.006], [0.137, 0.115, 0.089]), 0.02); d = smin(d, chain(q, [(0.066, 0.86, -0.002), (0.0785, 0.49, 0.02), (0.081, 0.1, -0.013)], [0.075, 0.0475, 0.0355], 0.03), 0.03)
    for s in 'LR': a, h = sleeve(P, s); d = smin(d, a - 0.006 * (folds(h * [1, 1.5, 1], 22, 8.0) + 0.3) * (0.35 + bump(h[:, 1] - 0.98, 0.06)), 0.03)
    d = d + 0.0085 * folds(P * [1, 1.5, 1], 17, 3.0) * (0.25 + 0.9 * bump(y - 0.49, 0.06) + 0.7 * bump(y - 0.99, 0.04) + 0.8 * step(0.2, 0.11, y))
    d = smin(d, np.where(y > 0.1, np.minimum(within(P, [-0.25, 0.7, -0.2], [0.25, 1.33, 0.2], torso), within(P, [-0.24, -0.05, -0.16], [0.24, 1.02, 0.22], legs)) - 0.0055, 0.05), 0.006)
    r = foot_frame(P); f = ell(r, [0, 0.036, -0.03], [0.034, 0.045, 0.048]); f = smin(f, chain(r, [(0, 0.06, -0.01), (0, 0.04, 0.06), (0, 0.027, 0.115)], [0.036, 0.034, 0.029]), 0.02); f = smin(f, ell(r, [0, 0.022, 0.1], [0.049, 0.027, 0.072]), 0.015); sole = smax(ell(r, [0, 0.01, 0.044], [0.053, 0.06, 0.134]), np.abs(r[:, 1] - 0.0075) - 0.0075, 0.003); d = smin(d, np.minimum(smax(f, 0.004 - r[:, 1], 0.003), sole), 0.012)
    c, _ = collar(P, 1.335, 0.05, 0.053, 0.05); d = smax(d, -(np.hypot(x / 0.048, (z + 0.004) / 0.045) - 1) * 0.045 + np.where(y > 1.33, 0, -0.1), 0.003); return smin(d, c, 0.008)
def crew(P, N):
    x, y, z = P.T; q = mirror(P); ax = q[:, 0]; n = fbm(P, 11); c = srgb(0x352a50) * (1 + 0.14 * n + 0.07 * noise(P, 280))[:, None]; dark = srgb(0x1f1b38) * (1 + 0.2 * n)[:, None]; hips = 0.07 + 0.02 * step(1.05, 1.2, y)
    flank = (y > 0.93) & (y < 1.3) & (ax > hips) & (ax < 0.135); side = np.zeros(len(P)); pipe = np.where((y > 0.93) & (y < 1.295) & (ax < 0.135), np.abs(ax - hips) + 0.0, 1.0); arm = np.zeros(len(P), bool)
    for s in 'LR':
        a, h = sleeve(P, s); m = (a < 0.012) & (h[:, 1] < 1.29) & (ax > 0.13) & (y > 0.4); arm |= m; cuff = m & (h[:, 1] < 0.7); c = np.where(cuff[:, None], dark, c); pipe = np.where(m, np.minimum(np.abs(h[:, 1] - 0.703), np.abs(h[:, 1] - 1.2)), pipe)
    c = np.where((flank & ~arm)[:, None], dark, c); leg = (y < 0.86) & ~arm; out = leg & (ax > 0.08); pipe = np.where(out, np.minimum(np.abs(z - 0.008), 1), pipe); c = np.where((y < 0.115)[:, None] & leg[:, None], dark * 0.8, c); pipe = np.where(leg & (np.abs(y - 0.117) < 0.01), np.abs(y - 0.117), pipe); pipe = np.where(leg & (y < 0.107), 1.0, pipe)
    belt_ = (np.abs(y - 0.915) < 0.014) & ~arm; c = np.where(belt_[:, None], dark * 0.7, c); pipe = np.where(belt_, 1.0, pipe); c = c * relief(P, N, lambda Q: 0.0045 * folds(Q * [1, 1.5, 1], 24, 3.0), 40)[:, None]; c = c * (1 - 0.45 * bump(pipe, 0.007))[:, None]; c = mix(c, LIT, step(0.0032, 0.0021, pipe)); d, top = collar(P, 1.335, 0.05, 0.053, 0.05); c = np.where(((np.abs(d) < 0.003) & (top > -0.0075))[:, None], LIT, c)
    zip_ = (z > 0) & (ax < 0.0035) & (y > 0.93) & (y < 1.35); return np.clip(np.where(zip_[:, None], c * 0.45, c), 0, 1)

# ---- its bones -----------------------------------------------------------------------------------------------------------------------
def bend(P):
    x, y, z = P.T; w = Weights(sk, len(P)).all('hips'); w.give('spine', step(0.98, 1.11, y)).give('chest', step(1.14, 1.27, y))
    mid = step(0.1, 0.055, np.abs(x)); w.give('neck', step(1.325, 1.385, y) * mid); hd = step(-0.02, 0.018, (y - 1.436) + np.clip(z - 0.02, 0, 0.09) * 0.55) * (y > 1.37); w.give('head', np.where(y > 1.5, 1, hd))
    for s in 'RL':
        S, E, H = sk['shoulder' + s], sk['elbow' + s], sk['wrist' + s]; side = np.where(x * E[0] > 0, np.abs(x), -1); d = (E - S) / np.linalg.norm(E - S); e = (H - E) / np.linalg.norm(H - E); on = step(-0.006, 0.03, (side - 0.118) * 0.958 + (y - 1.25) * 0.286) * (y < 1.42)  # (which side of its armpit)
        w.give('shoulder' + s, step(-0.04, 0.05, (P - S) @ d) * on); w.give('elbow' + s, step(-0.03, 0.03, (P - E) @ e) * (on > 0.5)); w.give('wrist' + s, step(-0.016, 0.018, (P - H) @ e) * (on > 0.5))
    r = step(-0.022, 0.022, x)
    for s, k in (('L', r), ('R', 1 - r)):
        o = (y < 1.0) * (np.abs(x) < 0.3); k = k * o; w.give('hip' + s, step(0.915, 0.81, y) * (k if s == 'L' else k / np.maximum(1 - r * step(0.915, 0.81, y), 1e-6))); m = o * ((x > 0) if s == 'L' else (x <= 0))
        w.give('knee' + s, step(0.515, 0.445, y) * m); w.give('ankle' + s, step(0.095, 0.055, y) * m)
    return w

# ---- cut into pieces ----------------------------------------------------------------------------------------------------------------
class Patch(Piece):
    """Part of one shape: `keep(P)` < 0 is what's ours. The faces made where it's cut off (inside it) are thrown away."""
    def __init__(self, name, whole, keep, *a, **k): super().__init__(name, whole, *a, **k); self.keep = keep
    def cut(self):
        whole = self.sdf; self.sdf = lambda P: np.maximum(whole(P), self.keep(P) - 0.0035); super().cut(); self.sdf = whole
        m = np.abs(whole(self.v[self.f].mean(1))) < 2.2 * self.cell; f = self.f[m]; used = np.unique(f); to = np.zeros(len(self.v), int); to[used] = np.arange(len(used)); self.v, self.f = self.v[used], to[f]; return self

def past(s, bone, t):
    """How far past `t` down the arm from a joint."""
    a, b = sk[bone + s], sk[{'shoulder': 'elbow', 'elbow': 'wrist', 'wrist': 'wrist'}[bone] + s]
    if bone == 'wrist': a, b = sk['wrist' + s], 2 * sk['wrist' + s] - sk['elbow' + s]
    d = (b - a) / np.linalg.norm(b - a); return lambda P: t - (P - a) @ d
HEAD = lambda P: np.maximum(1.4 - P[:, 1] - np.clip(P[:, 2] - 0.02, 0, 0.1) * 0.0, -1)
def limb(s):
    S, E = sk['shoulder' + s], sk['elbow' + s]; d = (E - S) / np.linalg.norm(E - S); g = past(s, 'wrist', -0.035)
    def f(P): t = (P - S) @ d; off = np.linalg.norm(P - S - t[:, None] * d, axis=1); return np.maximum(0.062 - t, off - 0.046 - 0.25 * np.maximum(0, t - 0.06))
    return lambda P: np.maximum(f(P), -g(P))
def armpit(P): return np.max([-np.minimum(limb(s)(P), fist(s)(P)) for s in 'LR'], 0)
def fist(s): g = past(s, 'wrist', -0.035); return lambda P: np.maximum(g(P), 0.2 - P[:, 0] * (1 if s == 'L' else -1))
def box(s, h): return h.lo - 0.02, h.hi + 0.02

def bodies(k=1.0):
    B = Patch; T = lambda n: int(n * k)
    out = [B('head', body, HEAD, [-0.18, 1.38, -0.23], [0.18, 1.81, 0.19], 0.0036, T(3500), skin, bend, 1.9),
           B('trunk', body, lambda P: np.max([-HEAD(P), armpit(P), 0.82 - P[:, 1]], 0), [-0.22, 0.8, -0.13], [0.22, 1.42, 0.13], 0.0046, T(1900), skin, bend),
           B('legs', body, lambda P: P[:, 1] - 0.82, [-0.19, -0.01, -0.12], [0.19, 0.84, 0.18], 0.0044, T(2000), skin, bend, 0.9)]
    for s in 'LR':
        a = np.array([sk['shoulder' + s], sk['wrist' + s]]); out.append(B('arm' + s, body, limb(s), a.min(0) - 0.07, a.max(0) + 0.07, 0.0042, T(620), skin, bend, 0.95))
    for n, s, w, h in (('handL', 'L', body, OPEN['L']), ('handR', 'R', body, OPEN['R']), ('gripR', 'R', held_body, GRIP['R'])): out.append(B(n, w, fist(s), *box(s, h), 0.0026, T(900), skin, bend, 1.35))
    return out

def all_on(bone): return lambda P: Weights(sk, len(P)).all(bone)
def slung(P): w = Weights(sk, len(P)).all('hips'); k = step(0.89, 0.78, P[:, 1]) * 0.75; w.give('hipR', k * (P[:, 0] < 0)); return w.give('hipL', k * (P[:, 0] > 0))
def things(k=1.0):
    B = Piece; T = lambda n: int(n * k); HB = ([-0.33, 1.6, -0.36], [0.33, 1.96, 0.34]); W, E = sk['wristR'], sk['elbowR']; near = lambda r: (W - r, W + r)
    return [B('hat', hat, *HB, 0.0052, T(900), felt(0x5b4230, 0x33241a, 0x94805f, 0x2a1b12, 0.19, 0.272, 0.0), all_on('head'), 0.85), B('white', white, *HB, 0.0052, T(900), felt(0xcfc6b2, 0x8f8268, 0xb3a07c, 0x3a2517, 0.2, 0.29, 0.75), all_on('head'), 0.85),
            B('bandana', bandana, [-0.11, 1.2, -0.11], [0.11, 1.41, 0.12], 0.0036, T(620), red_cotton, bend, 1.05), B('vest', vest, [-0.19, 0.91, -0.13], [0.19, 1.4, 0.13], 0.0036, T(1150), leather(0x4d3220, 0x74502f, 0x2c1c12, vest_seams), bend, 0.9), B('star', star, [0.03, 1.165, 0.03], [0.115, 1.245, 0.11], 0.0018, T(200), tin, all_on('chest'), 1.7),
            B('trousers', trousers, [-0.2, 0.05, -0.14], [0.2, 0.99, 0.14], 0.0052, T(1150), canvas, bend, 0.75), B('boots', boots, [-0.2, -0.01, -0.13], [0.2, 0.34, 0.24], 0.0042, T(1200), leather(0x54351f, 0x7d5735, 0x2e1c11, boot_leather), bend, 0.85),
            B('belt', belt, [-0.19, 0.86, -0.15], [0.19, 0.98, 0.15], 0.0034, T(750), leather(0x4b2f1c, 0x6f4c2f, 0x2a1a10, belt_seams), all_on('hips'), 1.0), B('holsterR', holster(-1), [-0.21, 0.67, -0.08], [-0.1, 0.98, 0.09], 0.0036, T(320), HIDE, slung, 0.9), B('holsterL', holster_full, [0.1, 0.67, -0.17], [0.21, 1.0, 0.09], 0.0032, T(560), full_colour, slung, 0.95),
            B('padded', padded, [-0.19, 0.86, -0.13], [0.19, 1.42, 0.13], 0.004, T(1500), padding, bend, 0.9), B('suit', suit, [-0.62, -0.01, -0.15], [0.62, 1.42, 0.19], 0.0056, T(3000), crew, bend, 0.75),
            B('pistol', tool(m1911, PISTOL), *near(0.3), 0.0034, T(700), steel(PISTOL, 0x5a3a22, pistol_wood), all_on('wristR'), 1.1), B('shotgun', tool(pump, SHOTGUN), W - [0.34, 0.75, 0.45], W + [0.3, 0.3, 0.95], 0.0046, T(900), steel(SHOTGUN, 0x4a2c18, pump_wood), all_on('wristR'), 0.8), B('wrench', tool(spanner, WRENCH), W - [0.2, 0.25, 0.2], W + [0.1, 0.1, 0.36], 0.003, T(260), steel(WRENCH, 0, no_wood), all_on('wristR'), 0.9)]

# What each hides of whatever's under it: (what it hides, metres outside where it's hidden).
near_opening = lambda P: edge(P) + 0.014
BODY = ('head', 'trunk', 'legs', 'armL', 'armR')
def shod(P, d): return np.where(P[:, 1] < 0.075, -1.0, d)  # (its feet are never seen once they're in something: no toe tips poking out)
COVERS = {'hat': (('head',), lambda P: hat(P) + 0.004), 'white': (('head',), lambda P: white(P) + 0.004), 'vest': (BODY, lambda P: np.maximum(form(P, 0.006), near_opening(P))), 'trousers': (BODY, lambda P: np.maximum(trousers(P) + 0.003, 0.13 - P[:, 1])), 'boots': (('legs', 'trousers'), lambda P: P[:, 1] - 0.272),
          'belt': (('trousers',), lambda P: np.maximum(np.abs(P[:, 1] - belt_line(P)) - 0.011, hips_out(P) - 0.0025)), 'padded': (BODY, lambda P: padded(P) + 0.004), 'suit': (BODY, lambda P: shod(P, suit(P) + 0.004))}
def dress(path, sk_, pieces, img, info):
    """Sorts each piece's triangles by which of the others hide it, and notes them down: kit: { piece: [[mask, from, count] ..] } (in indices)."""
    names = [n for n in COVERS if any(p.name == n for p in pieces)]; cover, at = {}, 0
    for p in pieces:
        V = p.v[p.vmap]; m = np.zeros(len(p.idx), int)
        for bit, n in enumerate(names):
            only, f = COVERS[n]
            if n == p.name or (only and p.name not in only) or p.name in ('pistol', 'shotgun', 'wrench'): continue
            m |= (np.all(f(V)[p.idx] < 0, 1) & (f(V[p.idx].mean(1)) < 0)).astype(int) << bit
        o = np.argsort(m, kind='stable'); p.idx = p.idx[o]; m = m[o]; cover[p.name] = []
        for k in np.unique(m): w = np.flatnonzero(m == k); cover[p.name].append([int(k), int(at + w[0]) * 3, len(w) * 3])
        at += len(p.idx)
    kit.save(path, sk_, pieces, img, {**info, 'covers': names, 'kit': cover})

if __name__ == '__main__':
    shut, kit.occlusion = kit.occlusion, lambda P, N, world, reach=None: np.zeros(len(P))
    def shaded(p):
        """How shut in each point is: by its own shape and what it's worn over, never by what might be worn over it."""
        plain, on = p.paint, {'gripR': held_body, 'hat': None, 'white': None, 'pistol': None, 'shotgun': None, 'wrench': None}.get(p.name, body); own = p.sdf
        world = own if on is None or isinstance(p, Patch) and on is own else on if isinstance(p, Patch) else lambda P: np.minimum(own(P), on(P))
        def f(P, N): return plain(P, N) * (1 - 0.75 * shut(P, N, world, (0.005, 0.012, 0.026, 0.05)))[:, None]
        p.paint = f; return p
    FRECKLES = freckles()
    parts.save = dress
    build(sys.argv, 'grey', sk, [shaded(p) for p in bodies() + things()], size=int(os.environ.get('SIZE', 1280)), info={'armOut': OUT, 'lean': LEAN, 'eye': {'at': EYE.tolist(), 'look': np.round(LOOK, 5).tolist(), 'ball': BALL.tolist(), 'slit': [LONG, HIGH, LOW]}})
