"""The witch (docs/concept-art/witch-2.jpg; docs/WITCH_PLAN.md): a thin woman's shape grown out of twisted roots. She's hollow:
bare ribs and a waist of three cords, with nothing inside. Long neck, a narrow face with no mouth, hooked branch fingers, a
crown that forks and forks, two thin legs that only hang. Her strips and roots below the waist are the game's
(src/render/witchStrips.js), as they stream.

She's a shadow with an edge (src/render/witchBody.js), so there's no picture: what each point carries (the file's uv) is how open
it is to the light (u), and how much of her eyes' red falls on it (v).

The roots are chains of round bits melted together in one block of space, then cut to a mesh; the crown, the claws, the thorns
and the loose vines are plain tapering tubes, so they keep their points.

    python witch.py [out]        about 40 s"""
import os, sys, math, time
import numpy as np
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
import fast_simplification
from kit import rot, step, noise, fbm, ell, cap, smin, smax, save, ARM_OUT

R = np.random.default_rng(int(os.environ.get('SEED', 11)))
UP = np.array([0, 1.0, 0])

# ---- her bones (as she hangs; the names WitchBody.js poses) ---------------------------------------------------------------------
S0, UPPER, FORE = np.array([0.172, 1.76, -0.004]), 0.55, 0.5
JOINTS = [('root', None, 0, 0, 0), ('hips', 'root', 0, 1.15, 0), ('waist', 'root', 0, 1.15, 0), ('chest', 'waist', 0, 1.42, -0.02), ('neck', 'chest', 0, 1.85, 0.01), ('head', 'neck', 0, 1.99, 0.045)]
CROWN = [(-0.05, 2.22, 0.06), (-0.025, 2.25, 0.03), (0.0, 2.24, -0.02), (0.025, 2.25, 0.03), (0.05, 2.22, 0.06)]
JOINTS += [('crown%d' % i, 'head', *p) for i, p in enumerate(CROWN)]
SPREAD = [-0.36, -0.12, 0.13, 0.38, 1.0]  # each finger's lean across the palm (from the outside; the last is the thumb, toward her)
BONES = [(0.115, 0.095, 0.12), (0.13, 0.105, 0.13), (0.125, 0.1, 0.125), (0.105, 0.085, 0.11), (0.08, 0.075, 0.105)]
def lean(i, side): a = SPREAD[i] * -side; return np.array([math.sin(a), -math.cos(a), 0])  # (hanging, the palm to the back)
def finger(i, side):
    """A finger's joints, hanging: its knuckle, the next, the next, its claw's tip. It curls to the back."""
    H = np.array([S0[0] * side, S0[1] - UPPER - FORE, S0[2]]); d = lean(i, side); across = np.array([side * [0.026, 0.009, -0.009, -0.026, -0.024][i], 0, 0])
    p = [H + across * 0.35 + d * (0.03 if i == 4 else 0.095) + across]
    for k, (l, b) in enumerate(zip(BONES[i], (0.16, 0.6, 1.2))): v = d * math.cos(b) + np.array([0, 0, -1]) * math.sin(b); p.append(p[-1] + v * l)
    return p
for s, side in (('L', 1), ('R', -1)):
    S = S0 * [side, 1, 1]; JOINTS += [('shoulder' + s, 'chest', *S), ('elbow' + s, 'shoulder' + s, *(S - UP * UPPER)), ('wrist' + s, 'elbow' + s, *(S - UP * (UPPER + FORE)))]
    for i in range(5): f = finger(i, side); JOINTS += [('f%da%s' % (i, s), 'wrist' + s, *f[0]), ('f%db%s' % (i, s), 'f%da%s' % (i, s), *f[1])]
    JOINTS += [('hip' + s, 'hips', 0.07 * side, 1.07, 0), ('knee' + s, 'hip' + s, 0.082 * side, 0.6, 0.02), ('ankle' + s, 'knee' + s, 0.074 * side, 0.17, -0.02)]
NAMES = [j[0] for j in JOINTS]; REST = {j[0]: np.array(j[2:], float) for j in JOINTS}
ARMED = [n for n in NAMES if n[:-1] in ('shoulder', 'elbow', 'wrist') or (n[0] == 'f' and n[1].isdigit())]
def held(p, side): S = S0 * [side, 1, 1]; return S + rot(0, 0, side * ARM_OUT) @ (np.asarray(p, float) - S)  # hanging -> as sculpted
class Bones:
    names = NAMES; parent = {j[0]: j[1] for j in JOINTS}; rest = REST
    at = {n: held(p, 1 if n[-1] == 'L' else -1) if n in ARMED else p.copy() for n, p in REST.items()}

# ---- which bone moves what -------------------------------------------------------------------------------------------------------
def w(**k): v = np.zeros(len(NAMES)); [v.__setitem__(NAMES.index(n), x) for n, x in k.items()]; return v
def over(v, name, k): v = v * (1 - k); v[NAMES.index(name)] += k; return v
st = lambda a, b, x: float(step(a, b, np.float64(x)))
def trunk(p, neck=False):
    v = w(hips=1.0); v = over(v, 'waist', st(1.1, 1.22, p[1])); v = over(v, 'chest', st(1.3, 1.52, p[1]))
    if neck: v = over(v, 'neck', st(1.8, 1.92, p[1])); v = over(v, 'head', st(1.94, 2.03, p[1]))
    return v
def arm(d, s):
    """d: how far down the arm."""
    v = over(w(chest=1.0), 'shoulder' + s, st(-0.05, 0.08, d)); v = over(v, 'elbow' + s, st(UPPER - 0.05, UPPER + 0.05, d)); return over(v, 'wrist' + s, st(UPPER + FORE - 0.035, UPPER + FORE + 0.02, d))
def leg(p, s): v = over(w(hips=1.0), 'hip' + s, st(1.12, 1.0, p[1])); v = over(v, 'knee' + s, st(0.65, 0.55, p[1])); return over(v, 'ankle' + s, st(0.21, 0.13, p[1]))

# ---- roots: chains, melted together ------------------------------------------------------------------------------------------------
CAPS = []  # (a, b, ra, rb, k, wa, wb)
def smooth(pts, n):
    """A curve through the points (Catmull-Rom), n steps."""
    p = np.asarray(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for t in np.linspace(0, len(p) - 3 - 1e-9, n + 1):
        i = int(t); u = t - i; a, b, c, d = p[i:i + 4]; out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)
def root(pts, radii, bones, n=16, k=0.01, rough=0.004, knots=0.16):
    """bones(t, p) -> weights; radii along it; rough: how far it wanders; knots: how lumpy."""
    p = smooth(pts, n); t = np.linspace(0, 1, n + 1); r = np.interp(t, np.linspace(0, 1, len(radii)), radii); seed = R.random() * 50
    j = np.column_stack([noise(np.column_stack([t * 9 + seed + 11 * i, t * 0, t * 0 + i]), 0.9) for i in range(3)]) * rough * np.sin(np.pi * np.clip(t * 1.0, 0, 1))[:, None]
    p = p + j; r = r * (1 + knots * noise(np.column_stack([t * 14 + seed, t * 0, t * 0 + 7]), 0.9)); ws = [bones(a, b) for a, b in zip(t, p)]
    CAPS.extend((p[i], p[i + 1], r[i], r[i + 1], k, ws[i], ws[i + 1]) for i in range(n)); return p
def twist(axis, spread, thick, bones, strands=3, turns=1.0, n=26, **kw):
    """Roots wound round an axis (points): `spread` how far out they wind, `thick` how thick, along it."""
    a = smooth(axis, n); t = np.linspace(0, 1, n + 1); T = np.gradient(a, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; X = np.cross(T, [0, 0.0, 1.0]); X /= np.linalg.norm(X, axis=1)[:, None]; Z = np.cross(X, T)
    o = np.interp(t, np.linspace(0, 1, len(spread)), spread); start = R.random() * 6
    for i in range(strands):
        g = start + i / strands * 2 * np.pi + t * turns * 2 * np.pi + 0.35 * np.sin(t * 5 + i * 2)
        q = a + (X * np.cos(g)[:, None] + Z * np.sin(g)[:, None]) * o[:, None]; root(q[::2], [x * (1 + 0.18 * (R.random() - 0.5)) for x in thick], lambda t, p: bones(t, p), n=n, **kw)

mid = lambda t, p: trunk(p)
# The spine, the pelvis, the waist (three cords, nothing inside).
twist([(0, 1.06, -0.035), (0, 1.2, -0.04), (0, 1.36, -0.055), (0, 1.52, -0.078), (0, 1.68, -0.07), (0, 1.8, -0.035)], [0.013, 0.01, 0.012, 0.013], [0.017, 0.013, 0.014, 0.015], mid, turns=2.2, n=30)
for side in (1, -1):
    root([(0, 1.13, -0.055), (0.06 * side, 1.185, -0.045), (0.107 * side, 1.165, 0.0), (0.082 * side, 1.09, 0.04), (0.02 * side, 1.03, 0.045)], [0.017, 0.016, 0.018, 0.015, 0.012], mid)
    root([(0.105 * side, 1.165, 0.0), (0.098 * side, 1.09, -0.005), (0.07 * side, 1.02, 0.0)], [0.017, 0.02, 0.022], mid, n=10)
for i in range(3):
    a0 = i / 3 * 2 * np.pi + 0.5; y = [1.12, 1.2, 1.28, 1.36, 1.45]; rx = [0.096, 0.07, 0.056, 0.07, 0.1]; rz = [0.05, 0.045, 0.043, 0.05, 0.064]; p = [(math.cos(a0 + 0.42 * j) * rx[j], y[j], math.sin(a0 + 0.42 * j) * rz[j] - 0.005) for j in range(5)]
    root(p, [0.018, 0.0145, 0.0125, 0.0135, 0.012], mid, n=20, rough=0.006)
# Bare ribs, the lowest two pairs ending in points; the breastbone; her collar and shoulder blades.
for i, (y, wide, deep, end) in enumerate(((1.71, 0.108, 0.068, 0.012), (1.615, 0.13, 0.082, 0.014), (1.52, 0.13, 0.082, 0.04), (1.43, 0.11, 0.066, 0.062))):
    for side in (1, -1):
        q = R.random(6) - 0.5; p = [(0.008 * side, y + 0.012, -0.078 + 0.006 * i), (wide * 0.62 * side, y + 0.018 + 0.012 * q[0], -0.07), (wide * side, y - 0.014 + 0.014 * q[1], -0.008), (wide * 0.8 * side, y - 0.045 + 0.014 * q[2], deep * 0.75), (end * side, y - 0.06 + 0.02 * q[3], deep)]
        root(p, [0.013, 0.0125, 0.0115, 0.0095, 0.009 if i < 2 else 0.003], mid, n=18, k=0.007, rough=0.005)
root([(0.004, 1.745, 0.05), (-0.004, 1.67, 0.07), (0.004, 1.56, 0.084), (0, 1.5, 0.08)], [0.014, 0.012, 0.011, 0.004], mid, n=12)
for side, s in ((1, 'L'), (-1, 'R')):
    S = S0 * [side, 1, 1]; far = lambda p, S=S: np.linalg.norm(np.asarray(p) - S)
    joint = lambda t, p, s=s, side=side: over(trunk(p), 'shoulder' + s, 0.5 * st(0.12, 0.17, abs(p[0])))
    root([(0.01 * side, 1.735, 0.052), (0.07 * side, 1.775, 0.048), (0.125 * side, 1.79, 0.022), S + [0, 0.008, 0]], [0.012, 0.0125, 0.014, 0.022], joint, n=12)
    root([(0.03 * side, 1.86, -0.01), (0.08 * side, 1.82, -0.018), (0.13 * side, 1.795, -0.016), S + [0.004 * side, 0.006, -0.006]], [0.013, 0.0155, 0.0155, 0.02], joint, n=12)  # her shoulders slope down from the neck
    root([(0.012 * side, 1.64, -0.08), (0.06 * side, 1.66, -0.082), (0.105 * side, 1.72, -0.055), S], [0.012, 0.016, 0.018, 0.02], joint, n=12)
    root([(0.02 * side, 1.55, -0.08), (0.075 * side, 1.6, -0.075), (0.13 * side, 1.69, -0.04), S], [0.008, 0.011, 0.013, 0.018], joint, n=12)
# The neck: long, four roots wound round each other, spreading to the collar.
twist([(0, 1.77, -0.012), (0, 1.86, -0.002), (0, 1.94, 0.018), (0, 2.03, 0.038)], [0.038, 0.02, 0.0165, 0.024], [0.012, 0.0125, 0.012, 0.013], lambda t, p: trunk(p, True), strands=4, turns=0.55, n=20)
# Arms: three roots wound together, a knot at the elbow; hands: roots fanning from the wrist, a knuckle at each joint.
for side, s in ((1, 'L'), (-1, 'R')):
    S = S0 * [side, 1, 1]; A = lambda d, dx=0, dz=0: held(S + [dx * side, -d, dz], side); down = lambda p, S=S, side=side: float((np.asarray(p) - S) @ (rot(0, 0, side * ARM_OUT) @ -UP))
    on = lambda t, p, s=s, down=down: arm(down(p), s)
    twist([A(-0.01), A(0.1, 0.004), A(0.28, 0.002, 0.006), A(0.42, 0, -0.002), A(UPPER, 0, -0.008), A(0.68, 0.004, 0.004), A(0.86, 0, 0.004), A(UPPER + FORE)], [0.02, 0.024, 0.019, 0.015, 0.017, 0.018, 0.013, 0.012], [0.02, 0.019, 0.016, 0.014, 0.0165, 0.014, 0.0115, 0.0105], on, turns=2.6, n=52)
    root([A(UPPER - 0.03, 0, -0.012), A(UPPER, 0, -0.02), A(UPPER + 0.035, 0, -0.008)], [0.016, 0.021, 0.014], on, n=6)
    H = S - UP * (UPPER + FORE)
    for i in range(5):
        f = [held(q, side) for q in finger(i, side)]; a, b = 'f%da%s' % (i, s), 'f%db%s' % (i, s); W0, WA, WB = w(**{'wrist' + s: 1}), w(**{a: 1}), w(**{b: 1}); thin = 1.18 if i in (0, 3) else 1.34
        palm = held(H + [0.004 * side * (1.5 - min(i, 3)), 0.02, 0], side)
        root([palm, (palm + f[0]) / 2 + held(H + [0, 0, 0.006], side) - held(H, side), f[0]], [0.015, 0.0135, 0.0145 * thin], lambda t, p: W0 * (1 - st(0.85, 1, t) * 0.5) + WA * st(0.85, 1, t) * 0.5, n=8, k=0.006, rough=0.002)
        root([f[0], (f[0] * 0.55 + f[1] * 0.45), f[1]], [0.0145 * thin, 0.0095 * thin, 0.013 * thin], lambda t, p: (WA * (0.5 + 0.5 * st(0, 0.2, t))) * (1 - st(0.8, 1, t) * 0.5) + W0 * 0.5 * (1 - st(0, 0.2, t)) + WB * st(0.8, 1, t) * 0.5, n=8, k=0.0035, rough=0.002)
        root([f[1], (f[1] * 0.55 + f[2] * 0.45), f[2]], [0.013 * thin, 0.0085 * thin, 0.0115 * thin], lambda t, p: WB * (0.5 + 0.5 * st(0, 0.2, t)) + WA * 0.5 * (1 - st(0, 0.2, t)), n=8, k=0.0035, rough=0.002)
# Legs that only hang: thighs, a knot of a knee, shins, feet drawn out into roots that point down.
    L = lambda t, p, s=s: leg(p, s)
    twist([(0.07 * side, 1.1, 0), (0.078 * side, 0.98, 0.012), (0.085 * side, 0.78, 0.022), (0.082 * side, 0.6, 0.02), (0.078 * side, 0.45, -0.006), (0.075 * side, 0.3, -0.018), (0.074 * side, 0.17, -0.02)], [0.03, 0.031, 0.021, 0.014, 0.017, 0.011, 0.008], [0.024, 0.021, 0.0165, 0.016, 0.014, 0.0105, 0.009], L, turns=1.5, n=44)
    root([(0.082 * side, 0.635, 0.028), (0.083 * side, 0.6, 0.038), (0.081 * side, 0.565, 0.026)], [0.017, 0.022, 0.015], L, n=6)
    for i, (dx, dz, l) in enumerate(((-0.018, 0.03, 0.2), (0.012, 0.045, 0.235), (0.026, 0.012, 0.18), (0.0, -0.03, 0.15))): root([(0.074 * side, 0.19, -0.02), (0.074 * side + dx * 0.6, 0.12, -0.02 + dz * 0.7), (0.074 * side + dx * 1.3, 0.17 - l * 0.75, -0.02 + dz), (0.074 * side + dx, 0.17 - l, -0.02 + dz * 0.8)], [0.012, 0.0105, 0.007, 0.0025], L, n=12, k=0.006)

# ---- her head: narrow, a hard brow, deep sockets, cheekbones, hollow cheeks, a long chin; no mouth -----------------------------------
EYE = np.array([0.034, 2.092, 0.127])
def head(P):
    m = P.copy(); m[:, 0] = np.abs(m[:, 0]); C = lambda a, b, r0, r1: cap(m, a, b, r0, r1)
    d = smin(ell(P, [0, 2.142, 0.03], [0.066, 0.085, 0.085]), ell(P, [0, 2.075, 0.068], [0.054, 0.115, 0.06]), 0.045)
    d = smin(d, ell(P, [0, 1.965, 0.098], [0.0155, 0.042, 0.022]), 0.04)
    d = smin(d, C([0.066, 2.146, 0.086], [0.014, 2.116, 0.138], 0.012, 0.0125), 0.013)   # the brow, drawn down to the middle
    d = smin(d, C([0.0, 2.112, 0.137], [0.0, 2.035, 0.146], 0.0085, 0.0095), 0.013)      # a ridge of a nose
    d = smin(d, C([0.06, 2.08, 0.074], [0.028, 2.036, 0.12], 0.012, 0.008), 0.014)      # cheekbones
    d = smax(d, -ell(m, EYE + [0.001, -0.001, 0.014], [0.0205, 0.0145, 0.03]), 0.008)
    d = smax(d, -ell(m, [0.045, 1.995, 0.112], [0.022, 0.05, 0.03]), 0.02)
    return d + 0.0022 * noise(P * [1, 0.12, 1], 85) + 0.0016 * noise(P * [1, 0.2, 1] + 5, 170)  # the grain runs down it
HEADW = lambda t, p: w(head=1.0)
for x in (-0.05, -0.024, 0.004, 0.03, 0.054):  # the crown's roots come down over her forehead to the brow
    root([(x * 0.8, 2.128 - abs(x) * 0.1 + 0.01 * R.random(), 0.124 - abs(x) * 0.62), (x * 1.05, 2.175, 0.112 - abs(x) * 0.7), (x * 1.0, 2.222, 0.078 - abs(x) * 0.5), (x * 0.9, 2.265, 0.045)], [0.004, 0.0085, 0.0125, 0.017], HEADW, n=10, k=0.008)
for a in (2.0, 2.7, 3.4, 4.2): c, q = math.cos(a + 1.57), math.sin(a + 1.57); root([(0.03 * c, 2.03, 0.02 + 0.03 * q), (0.062 * c, 2.11, 0.025 + 0.075 * abs(q) * -1), (0.058 * c, 2.2, 0.02 - 0.06 * abs(q)), (0.035 * c, 2.26, 0.02)], [0.008, 0.012, 0.014, 0.016], HEADW, n=10)

# ---- tubes: the crown, claws, thorns, loose vines, twigs --------------------------------------------------------------------------------
TUBES = []  # (points, normals, faces, weights)
def tube(p, r, ws, sides=5, open_=0.5):
    p = np.asarray(p, float); n = len(p); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; X = np.cross(T[0], [0.31, 0.2, 0.93]); X /= np.linalg.norm(X); V, N, W = [], [], []
    for i in range(n):
        X = X - T[i] * (X @ T[i]); X /= np.linalg.norm(X); Y = np.cross(T[i], X)
        for j in range(sides): a = 2 * np.pi * j / sides; q = X * math.cos(a) + Y * math.sin(a); V.append(p[i] + q * r[i]); N.append(q); W.append(ws[i] if isinstance(ws, list) else ws)
    F = [(i * sides + a, i * sides + b, (i + 1) * sides + a) for i in range(n - 1) for a, b in zip(range(sides), list(range(1, sides)) + [0])]; F += [(i * sides + b, (i + 1) * sides + b, (i + 1) * sides + a) for i in range(n - 1) for a, b in zip(range(sides), list(range(1, sides)) + [0])]
    TUBES.append((np.array(V), np.array(N), np.array(F), np.array(W), np.full(len(V), open_)))
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-9)
def thorn(at, d, l, ws, thick=0.2): d = unit(d); tube([at - d * 0.006, at + d * l * 0.45, at + d * l + unit(np.cross(d, UP) + 0.3) * l * 0.12], [l * thick, l * thick * 0.55, 0.0006], ws, 3, 0.1)
def thorns(p, r, ws, n, l):
    for _ in range(n):
        i = R.integers(1, len(p) - 1); T = unit(p[i + 1] - p[i - 1]); q = unit(np.cross(T, R.normal(size=3))); thorn(p[i] + q * r[i] * 0.7, q * 0.9 + T * 0.45, l * R.uniform(0.7, 1.3), ws[i] if isinstance(ws, list) else ws)
def branch(at, d, long, r0, ws, level, group, lift=0.1):
    """A gnarled branch: it wanders and kinks, lifts to the sky, and throws twigs off to alternate sides."""
    n = max(4, int(long / (0.05 if level == 0 else 0.042))); d = unit(d); p, dirs = [np.asarray(at, float)], [d]; bend = R.normal(size=3) * 0.25
    for i in range(n):
        if i % 2 == 0: bend = -bend * 0.6 + R.normal(size=3) * (0.27 if level == 0 else 0.3)
        d = unit(d + bend * 0.8 + UP * lift * (0.6 + i / n)); p.append(p[-1] + d * long / n); dirs.append(d)
    p = np.array(p); t = np.linspace(0, 1, n + 1); r = r0 * (1 - t) ** 0.8 + 0.0016; r[0] *= 1.25
    tube(p, r, ws if level else [w(head=1 - k, **{group: k}) for k in np.clip(t * long / 0.1, 0, 1)], 5 if level == 0 else 4 if level == 1 else 3, [0.5, 0.12, 0.0][level])  # (the thin ones stay black: lit, they'd only sparkle)
    if level == 0: thorns(p, r, w(**{group: 1.0}), int(long * 6), 0.022); q = p[:3]; CAPS.extend((q[j], q[j + 1], r[j] * 1.08, r[j + 1] * 1.04, 0.012, w(head=1 - st(0, 0.1, j * long / n), **{group: st(0, 0.1, j * long / n)}), w(head=1 - st(0, 0.1, (j + 1) * long / n), **{group: st(0, 0.1, (j + 1) * long / n)})) for j in range(2))
    if level >= 2: return
    side = R.choice([-1, 1])
    for j in range(int(R.integers(4, 7)) if level == 0 else int(R.integers(1, 4))):
        i = int(np.clip((0.2 + 0.72 * (j + R.random() * 0.6) / (5 if level == 0 else 3)) * n, 1, n - 1)); side = -side; a = R.uniform(0.55, 1.0) * side; out = unit(np.cross(dirs[i], [0.0, 0.0, 1.0]) * math.sin(a) + dirs[i] * math.cos(a) + np.array([0, 0, R.normal() * 0.45]))
        branch(p[i], out, long * (1 - t[i] * 0.55) * R.uniform(0.32, 0.55), r[i] * 0.66, w(**{group: 1.0}), level + 1, group, 0.07)
# The crown: up and out like a dead tree's, lower and longer at the sides, some behind.
MAIN = 17
for i in range(MAIN):
    k = i / (MAIN - 1) * 2 - 1; g = int(np.clip(round((k + 1) * 2), 0, 4)); g = 'crown%d' % (2 if abs(k) < 0.3 and i % 2 else g); a = k * 1.62 + R.uniform(-0.12, 0.12); back = [-0.1, -0.6, 0.15][i % 3] + R.uniform(-0.1, 0.1)
    branch([0.052 * math.sin(k * 1.4), 2.235 - 0.05 * k * k, 0.045 - (0.05 if i % 3 == 1 else 0)], [math.sin(a), math.cos(a) * 0.95, back], R.uniform(0.6, 1.0) * (1 - 0.14 * abs(k)), 0.0205 * R.uniform(0.8, 1.2), None, 0, g, 0.03 + 0.085 * abs(k))
CH = w(chest=1.0)
for side, s in ((1, 'L'), (-1, 'R')):
    S = S0 * [side, 1, 1]
    for i in range(5):  # claws
        f = finger(i, side); T = unit(f[3] - f[2]); d = unit(f[2] - f[1]); q = [f[2] - d * 0.01, f[2] + d * 0.035 + T * 0.012, f[2] + d * 0.055 + T * 0.055, f[2] + d * 0.05 + T * 0.1, f[3] + T * 0.012 + UP * 0.012]; q = np.array([held(x, side) for x in smooth(q, 8)]); tube(q, np.array([1, 1.02, 0.96, 0.85, 0.7, 0.54, 0.36, 0.18, 0.03]) * (0.0118 if i in (0, 3) else 0.0135), w(**{'f%db%s' % (i, s): 1}), 6)
        thorn(held(f[1], side), rot(0, 0, side * ARM_OUT) @ [0, -0.2, 1.0], 0.03, w(**{'f%da%s' % (i, s): 1}), 0.26)
    A = lambda d, a, o: held(S + [math.cos(a) * o, -d, math.sin(a) * o], side); down = [0.03 + 1.0 * k / 30 for k in range(31)]
    for v in range(2):  # loose vines wound round each arm, standing off it, thorned
        a0 = R.random() * 6; p = [A(d, a0 + d * (9 + 3 * v) * (1 if v else -1), 0.036 + 0.02 * float(noise(np.array([[d * 7 + a0, 0, v * 3.0]]), 0.9)[0]) - 0.012 * d) for d in down]; W_ = [arm(d, s) for d in down]; tube(p, [0.0052] * 30 + [0.002], W_, 4, 0.2); thorns(np.array(p), [0.005] * 31, W_, 9, 0.028)
    for d in (0.16, 0.37, 0.63, 0.8, 0.93): thorn(A(d, R.random() * 6, 0.024), rot(0, 0, side * ARM_OUT) @ unit([R.normal(), -0.35, R.normal()]), R.uniform(0.045, 0.075), arm(d, s), 0.17)
    G = lambda at, d, l, r: branch(at, d, l, r, CH, 1, 'chest', 0.05)
    G(S + [-0.01 * side, 0.015, -0.01], [0.75 * side, 0.75, -0.1], R.uniform(0.24, 0.3), 0.0105); G(S + [-0.05 * side, 0.03, -0.02], [0.25 * side, 0.95, -0.35], R.uniform(0.18, 0.24), 0.009); G(S + [-0.02 * side, 0.0, -0.03], [0.8 * side, 0.2, -0.6], R.uniform(0.2, 0.3), 0.009)
    p = smooth([(0.05 * side, 1.7, -0.08), (0.16 * side, 1.86, -0.24), (0.3 * side, 2.02 - 0.12 * (side < 0), -0.33), (0.47 * side, 1.96 - 0.2 * (side < 0), -0.36), (0.55 * side, 1.78 - 0.2 * (side < 0), -0.34)], 22); r = np.linspace(0.0115, 0.0015, 23); tube(p, r, CH, 5); thorns(p, r, CH, 13, 0.032)  # the long vines that arch off her back
    p = smooth([(0.1 * side, 1.16, 0.0), (0.16 * side, 1.02, 0.06), (0.13 * side, 0.86, 0.09), (0.07 * side, 0.72, 0.06), (0.1 * side, 0.55, 0.05)], 20); W_ = [leg(np.array([x[0], x[1] - 0.02, x[2]]), s) for x in p]; tube(p, np.linspace(0.007, 0.002, 21), W_, 4); thorns(p, [0.006] * 21, W_, 6, 0.026)
for i in range(7): y = 1.3 + i * 0.075; thorn(np.array([0, y, -0.085 + 0.03 * abs(y - 1.6)]), [R.normal() * 0.2, -0.35, -1], 0.05 + 0.05 * math.sin(i / 6 * math.pi), trunk([0, y, 0]), 0.16)

# ---- the block of space, and its cut -----------------------------------------------------------------------------------------------------
CELL, TRIS = float(os.environ.get('CELL', 0.0042)), int(os.environ.get('TRIS', 27000))
def sculpt():
    E = np.array([c[0] for c in CAPS] + [c[1] for c in CAPS]); lo, hi = E.min(0) - 0.05, E.max(0) + 0.05; hi[1] = max(hi[1], 2.33); hi[2] = max(hi[2], 0.19); n = np.ceil((hi - lo) / CELL).astype(int) + 1; F = np.full(n, 0.06, np.float32); print('block', n, '%d roots' % len(CAPS))
    def block(a, b): i = np.maximum(((a - lo) / CELL).astype(int), 0); j = np.minimum(((b - lo) / CELL).astype(int) + 2, n); g = np.stack(np.meshgrid(*[lo[k] + np.arange(i[k], j[k]) * CELL for k in range(3)], indexing='ij'), -1); return tuple(slice(i[k], j[k]) for k in range(3)), g
    for a, b, ra, rb, k, _, _ in CAPS:
        m = max(ra, rb) + 0.028; sl, g = block(np.minimum(a, b) - m, np.maximum(a, b) + m); d = cap(g.reshape(-1, 3), a, b, ra, rb).reshape(g.shape[:3]); F[sl] = np.where(d < 0.028, smin(F[sl], d, k), F[sl])
    sl, g = block(np.array([-0.12, 1.9, -0.09]), np.array([0.12, 2.32, 0.19])); F[sl] = smin(F[sl], np.minimum(head(g.reshape(-1, 3)).reshape(g.shape[:3]), 0.06), 0.012)
    # Bark: ridges that run the way the wood does (down the body, along the arms). Not on her face or her fingers.
    near = np.argwhere(np.abs(F) < 0.012); P = lo + near * CELL; Q = P.copy()
    for side in (1, -1): m = P[:, 0] * side > 0.2; Q[m] = (P[m] - S0 * [side, 1, 1]) @ rot(0, 0, side * ARM_OUT) + S0 * [side, 1, 1]
    k = np.where((np.abs(P[:, 0]) < 0.1) & (P[:, 1] > 1.95), 0.0, np.where((np.abs(P[:, 0]) > 0.2) & (Q[:, 1] < S0[1] - UPPER - FORE), 0.3, 1.0)); F[tuple(near.T)] += (k * (0.0034 * noise(Q * [1, 0.16, 1], 66) + 0.0018 * noise(Q * [1, 0.2, 1] + 9, 150) + 0.0045 * noise(Q * [1, 0.7, 1] + 3, 24))).astype(np.float32)
    v, f, _, _ = marching_cubes(F, 0.0, spacing=(CELL,) * 3); f = f[:, ::-1]; print('cut', len(f)); v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=TRIS, agg=3); v = np.asarray(v, float); f = np.asarray(f, int)
    at = lambda V: map_coordinates(F, (V / CELL).T, order=1, mode='nearest'); h = CELL * 0.9
    N = np.column_stack([at(v + e) - at(v - e) for e in np.eye(3) * h]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    if (np.cross(b - a, c - a) * N[f[:, 0]]).sum() < 0: f = f[:, ::-1]
    # (small loose bits off)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, lab = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (len(v),) * 2)); keep = np.bincount(lab)[lab] > 60; to = np.cumsum(keep) - 1; f = to[f[keep[f].all(1)]]; v, N = v[keep], N[keep]
    shut = sum(np.clip((r - at(v + N * r)) / r, 0, 1) * k for r, k in ((0.008, 0.3), (0.016, 0.35), (0.026, 0.35)))
    return v + lo, N, f, 1 - shut
def bind(V):
    A = np.array([c[0] for c in CAPS]); B = np.array([c[1] for c in CAPS]); ra = np.array([c[2] for c in CAPS]); rb = np.array([c[3] for c in CAPS]); WA = np.array([c[5] for c in CAPS]); WB = np.array([c[6] for c in CAPS]); D = B - A; L = (D * D).sum(1) + 1e-12; out = np.empty((len(V), len(NAMES)))
    for i in range(0, len(V), 1500):
        P = V[i:i + 1500]; t = np.clip(((P[:, None] - A) * D).sum(2) / L, 0, 1); d = np.linalg.norm(P[:, None] - A - t[..., None] * D, axis=2) - (ra + (rb - ra) * t); k = np.exp(-np.clip(d - d.min(1, keepdims=True), 0, 1) / 0.0035); k /= k.sum(1, keepdims=True); out[i:i + 1500] = (k * (1 - t)) @ WA + (k * t) @ WB
    m = (np.abs(V[:, 0]) < 0.1) & (V[:, 1] > 1.94) & (V[:, 2] > 0.02); k = step(1.92, 1.99, V[:, 1]) * m; out *= (1 - k)[:, None]; out[:, NAMES.index('head')] += k; return out

class Bit:
    def __init__(self, name, v, n, f, open_, weights): self.name = name; self.v, self.n, self.idx, self.w = v, n, f, weights; self.vmap = np.arange(len(v)); self.uv = np.column_stack([np.clip(open_, 0, 1), red(v, n)])
    def normals(self, _): return self.n
    def weights(self, _): return type('W', (), {'W': self.w})
def red(v, n):
    """Her eyes' light on her own face: strongest in the sockets and under the brow, gone by the chin."""
    out = np.zeros(len(v)); on = (v[:, 1] > 1.9) & (v[:, 1] < 2.35) & (v[:, 2] > 0.0)
    for side in (1, -1): d = EYE * [side, 1, 1] + [0, 0, 0.012] - v; l = np.linalg.norm(d, axis=1); out += np.clip((n * d).sum(1) / l + 0.12, 0, 1) / (1 + (l / 0.021) ** 2) * on
    return np.clip(out * 1.25, 0, 1)

def broad(v, N, W):
    """The way each point faces as part of her whole, not of its own thin root: the light then runs down her side in one line
    instead of sparkling on every strand. (Her fingers and most of her face keep their own.)"""
    got = lambda *n: W[:, [i for i, x in enumerate(NAMES) if x[:-1] in n or x in n]].sum(1)[:, None]
    unit_ = lambda q: q / (np.linalg.norm(q, axis=1)[:, None] + 1e-9); x, y, z = v.T
    q = unit_(np.column_stack([x / 0.0144, 0 * y, (z + 0.004) / 0.0064])); neck = unit_(np.column_stack([x, 0 * y, z - np.interp(y, [1.8, 1.94, 2.03], [-0.01, 0.018, 0.038])])); skull = unit_((v - [0, 2.1, 0.05]) / np.array([0.066, 0.13, 0.09]) ** 2)
    side = np.where(x > 0, 1.0, -1.0); leg_ = unit_(np.column_stack([x - 0.079 * side, 0 * y, z])); arm_ = np.zeros_like(v)
    for k in (1, -1): m = x * k > 0; h = (v[m] - S0 * [k, 1, 1]) @ rot(0, 0, k * ARM_OUT); h[:, 1] = 0; arm_[m] = unit_(h) @ rot(0, 0, k * ARM_OUT).T
    a, l, n, h, f = got('shoulder', 'elbow', 'wrist'), got('hip', 'knee', 'ankle'), got('neck'), got('head', *['crown%d' % i for i in range(5)]), W[:, [i for i, x in enumerate(NAMES) if x[0] == 'f']].sum(1)[:, None]
    big = q * np.clip(1 - a - l - n - h - f, 0, 1) + arm_ * a + leg_ * l + neck * n + skull * h; k = 0.72 * (1 - f) * (1 - 0.45 * h); return unit_(big * k + N * (1 - k))

if __name__ == '__main__':
    t0 = time.time(); v, N, f, o = sculpt(); W = bind(v)
    # The inside of her cage sees no light.
    inn = (v[:, 1] > 1.2) & (v[:, 1] < 1.76) & (np.abs(v[:, 0]) < 0.13); axis = np.column_stack([v[:, 0], np.zeros(len(v)), v[:, 2] + 0.004]); facing = (axis * N).sum(1) / (np.linalg.norm(axis, axis=1) + 1e-9); o = np.where(inn, o * (0.25 + 0.75 * step(-0.3, 0.35, facing)), o)
    b = 0; V, n_, F_, W_, O_ = [], [], [], [], []
    for a, n, f2, w2, o2 in TUBES: V.append(a); n_.append(n); F_.append(f2 + b); W_.append(w2); O_.append(o2); b += len(a)
    V, n_, F_, W_, O_ = (np.concatenate(x) for x in (V, n_, F_, W_, O_)); fn = np.cross(V[F_[:, 1]] - V[F_[:, 0]], V[F_[:, 2]] - V[F_[:, 0]]); m = (fn * n_[F_[:, 0]]).sum(1) < 0; F_[m] = F_[m][:, ::-1]
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/people'); os.makedirs(out, exist_ok=True)
    save(os.path.join(out, 'witch'), Bones, [Bit('wood', v, broad(v, N, W), f, o, W), Bit('twigs', V, n_, F_, O_, W_)], None, {'armOut': ARM_OUT, 'eyes': [[*np.round(EYE * [k, 1, 1], 4).tolist()] for k in (1, -1)]}); print('%.0fs' % (time.time() - t0))
