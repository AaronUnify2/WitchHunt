"""The Pile's heap (docs/concept-art/pile-eyes.jpg): people half sunk in it, cloth and green sinew between them, and the
wound torn open on its front: wet folds, a hollow lit green from inside, the sockets its eyes sit in. Made at its full
size (config.pile.radius 2.6 m), y = 0 its underside, +z toward Tom; the game shrinks it as it loses bodies.

It also finds where the thirty bodies on it stand, cling and carry it (`seats`, in the order they fill): the game puts
one of townsfolk.py's people at each. EYES must match config.pile.seams.at.

    python pileheap.py [out]"""
import os, sys
import numpy as np
from kit import *
from parts import build, srgb, relief
import kit

EYES = [(0.77, 2.62, 1.9, 0.25), (0.24, 2.28, 2.03, 0.2), (-0.32, 2.14, 2.04, 0.26), (-0.62, 1.7, 1.96, 0.19), (0.02, 1.6, 2.09, 0.28), (0.64, 1.78, 1.97, 0.33)]  # the last's the heart
sk = Skeleton()
rng = np.random.default_rng(11)

# ---- people sunk in it ----------------------------------------------------------------------------------------------------
CLOTH = [0x7a3f1f, 0x24452f, 0x6b1f1e, 0x3f4a5e, 0x6f6248, 0x2f3038, 0x5a4a34, 0x31485a, 0x4b5136, 0x74563c, 0x43283a, 0x585550]
LEGS = [0x28344a, 0x3a342b, 0x22242a, 0x4d4636, 0x33445c]
class Sunk:
    """One, limp: at (its chest), R (its axes), its limbs thrown about."""
    def __init__(self, at, R, i):
        r = np.random.default_rng(100 + i); e = lambda s: rot(*(r.normal(0, 1, 3) * s)); P = {n: p.copy() for n, p in sk.rest.items()}; T = {}
        turn = {'shoulderL': rot(0, 0, r.uniform(0.6, 2.6)) @ e(0.4), 'shoulderR': rot(0, 0, -r.uniform(0.6, 2.6)) @ e(0.4), 'elbowL': rot(-r.uniform(0.2, 1.3), 0, 0), 'elbowR': rot(-r.uniform(0.2, 1.3), 0, 0),
                'hipL': rot(-r.uniform(0, 1.2), 0, r.uniform(0, 0.6)), 'hipR': rot(-r.uniform(0, 1.2), 0, -r.uniform(0, 0.6)), 'kneeL': rot(r.uniform(0.1, 1.4), 0, 0), 'kneeR': rot(r.uniform(0.1, 1.4), 0, 0), 'neck': e(0.35), 'spine': e(0.2)}
        for n in sk.names:
            p = sk.parent[n]; R0 = np.eye(3) if p is None else T[p][0]; o = sk.rest[n] if p is None else T[p][1] + T[p][0] @ (sk.rest[n] - sk.rest[p]); T[n] = (R0 @ turn.get(n, np.eye(3)), o)
        c = T['chest'][1]; self.j = {n: np.asarray(at) + R @ (T[n][1] - c) for n in sk.names}; self.R = {n: R @ T[n][0] for n in sk.names}
        self.top = srgb(CLOTH[i % len(CLOTH)]); self.low = srgb(LEGS[(i * 3) % len(LEGS)]); self.hair = srgb([0x1c1613, 0x33241a, 0x2a2522, 0x4a3a28][i % 4]); self.tee = i % 3 == 0
        q = np.array(list(self.j.values())); self.lo, self.hi = q.min(0) - 0.32, q.max(0) + 0.32
    def parts(self, P):
        """Each part's distance: its top, its legs, its skin, its hair."""
        j, R = self.j, self.R; w = 0.006 * fbm(P + 2, 13)
        top = smin(self.oval(P, 'chest', [0, 0.0, -0.005], [0.195, 0.2, 0.13]), self.oval(P, 'spine', [0, -0.04, 0], [0.165, 0.17, 0.12]), 0.06)
        skin = np.full(len(P), 1.0)
        for s in 'LR':
            S, E, W = j['shoulder' + s], j['elbow' + s], j['wrist' + s]; end = S + (E - S) * 0.6 if self.tee else W
            top = smin(top, chain(P, [S, end] if self.tee else [S, E, W], [0.068, 0.066] if self.tee else [0.066, 0.058, 0.046], 0.02), 0.03)
            if self.tee: skin = np.minimum(skin, chain(P, [S, E, W], [0.045, 0.038, 0.027], 0.01))
            d = (W - E) / np.linalg.norm(W - E); side = R['elbow' + s] @ [0, 0, 1.0]
            skin = np.minimum(skin, smin(cap(P, W, W + d * 0.09, 0.028, 0.036), cap(P, W + d * 0.05 + side * 0.02, W + d * 0.12 + side * 0.055, 0.014, 0.01), 0.01))
            for f in (-0.028, -0.009, 0.01, 0.029): skin = smin(skin, chain(P, [W + d * 0.09 + side * f, W + d * 0.135 + side * f * 1.4, W + d * 0.165 + side * f * 1.5 + R['elbow' + s] @ [0.02, 0, 0]], [0.0125, 0.011, 0.009]), 0.006)
        low = self.oval(P, 'hips', [0, -0.02, -0.01], [0.17, 0.13, 0.13])
        for s in 'LR':
            H, K, A = j['hip' + s], j['knee' + s], j['ankle' + s]; low = smin(low, chain(P, [H, K, A], [0.09, 0.07, 0.056], 0.02), 0.03); skin = np.minimum(skin, self.oval(P, 'ankle' + s, [0, -0.045, 0.06], [0.042, 0.036, 0.12]))
        skin = np.minimum(skin, cap(P, j['neck'], j['head'], 0.05, 0.05)); face = self.oval(P, 'head', [0, 0.075, 0.015], [0.071, 0.105, 0.085]); face = smin(face, self.oval(P, 'head', [0, 0.06, 0.1], [0.013, 0.022, 0.018]), 0.02)
        skin = np.minimum(skin, face); hair = self.oval(P, 'head', [0, 0.098, -0.014], [0.082, 0.1, 0.092])
        return [top - w - 0.004, low - w, skin, hair]
    def oval(self, P, n, off, r):
        return ell((P - self.j[n]) @ self.R[n], off, r)
    def sdf(self, P): return np.min(self.parts(P), 0)

RING = Curve((-0.3, 0.9), (0.0, 1.35), (0.4, 1.8), (0.9, 2.02), (1.6, 2.06), (2.3, 1.98), (2.9, 1.72), (3.4, 1.35), (3.8, 0.85), (4.0, 0.3))
PEAKS = [(-1.15, 3.05, 0.35, 0.62), (0.35, 3.5, 0.1, 0.7), (1.2, 3.1, 0.0, 0.6), (-0.4, 3.35, -0.5, 0.7), (0.5, 3.1, -1.0, 0.65)]
def lump(P):
    """The mass itself: a leaning heap, its top ragged."""
    y = P[:, 1]; k = np.hypot(P[:, 0], P[:, 2] * 1.04); d = (k - RING(y)) * 0.8; d = np.maximum(d, np.maximum(-0.02 - y, y - 3.95)); d = smax(d, 0.05 - y - 0.1 * fbm(P, 2), 0.15)
    for x, py, z, r in PEAKS: d = smin(d, ell(P, [x, py, z], [r, r * 0.95, r]), 0.25)
    return d + 0.1 + 0.11 * fbm(P + 3, 1.7) + 0.05 * noise(P, 5)

def hollow(P):
    e = ell(P, [0.05, 2.1, 2.2], [1.12, 0.96, 0.92]); return e + 0.13 * fbm(P + 1, 2.4) + 0.04 * noise(P, 7)

def surface(f, o, d, far=5.0):
    """How far along d from o it's first met (None: it isn't)."""
    t = 0.0; o, d = np.asarray(o, float), np.asarray(d, float)
    while t < far:
        v = float(f((o + d * t)[None])[0])
        if v < 0.004: return o + d * t
        t += max(0.01, v * 0.6)
    return None

def place():
    got = []; n = 58; i = 0
    for k in range(n):
        y = 0.35 + 3.15 * ((k * 0.618034) % 1) ** 0.85; a = k * 2.399963; out = np.array([np.sin(a), 0.35 * (y > 2.6) * (y - 2.4), np.cos(a)]); at = np.array([np.sin(a) * RING(y), y, np.cos(a) * RING(y)])
        if a % (2 * np.pi) < 0.72 or a % (2 * np.pi) > 2 * np.pi - 0.72:
            if 0.85 < y < 3.25: continue  # (the wound's)
        out /= np.linalg.norm(out); up = np.array([0, 1.0, 0]); side = np.cross(up, out); side /= np.linalg.norm(side); up = np.cross(out, side)
        s = rng.uniform(-2.4, 2.4) if k % 3 else rng.uniform(-0.6, 0.6); u = up * np.cos(s) + side * np.sin(s); f = -out if k % 5 < 3 else out; R = np.stack([np.cross(u, f), u, f], 1); got.append(Sunk(at - out * rng.uniform(0.02, 0.1), R, i)); i += 1
    return got
SUNK = place()

# ---- sinew, wound over it --------------------------------------------------------------------------------------------------
def ropes():
    out = []; base = lump
    for k in range(20):
        a = rng.uniform(0, 2 * np.pi); y = rng.uniform(0.3, 1.4) if k % 2 else rng.uniform(1.6, 3.2); da = rng.uniform(0.9, 2.2) * rng.choice([-1, 1]); dy = rng.uniform(-0.6, 1.2); pts = []
        for t in np.linspace(0, 1, 9):
            b, h = a + da * t, np.clip(y + dy * t + 0.18 * np.sin(t * 9 + k), 0.15, 3.5); d = np.array([np.sin(b), 0, np.cos(b)]); q = surface(base, d * 3.6 + [0, h, 0], -d)
            if q is not None: pts.append(q + d * 0.13)
        if len(pts) > 4: r = rng.uniform(0.03, 0.065); out.append((np.array(pts), r * (0.6 + 0.6 * np.sin(np.linspace(0.3, 2.8, len(pts))))))
    return out
ROPES = ropes()
def curved(P, chains, k=0.0, grow=0.2):
    d = np.full(len(P), 1.0)
    for q, r in chains:
        m = np.all((P > q.min(0) - grow) & (P < q.max(0) + grow), 1)
        if m.any(): d[m] = np.minimum(d[m], chain(P[m], q, r, k))
    return d

def people(P):
    d = np.full(len(P), 1.0); who = np.full(len(P), -1); part = np.zeros(len(P), int)
    for i, b in enumerate(SUNK):
        m = np.flatnonzero(np.all((P > b.lo) & (P < b.hi), 1))
        if len(m):
            p = np.stack(b.parts(P[m])); w = p.argmin(0); v = p.min(0); k = v < d[m]; d[m[k]] = v[k]; who[m[k]] = i; part[m[k]] = w[k]
    return d, who, part

def heap(P):
    d = smin(lump(P), people(P)[0], 0.035); d = smin(d, curved(P, ROPES), 0.02); return smax(d, -hollow(P), 0.07)

def heap_paint(P, N):
    p, who, part = people(P); l, r = lump(P), curved(P, ROPES); n = fbm(P + 5, 6); c = srgb(0x26221a) * (1 + 0.5 * n)[:, None]
    c = np.where((noise(P * [1, 0.3, 1], 9) > 0.1)[:, None], srgb(0x232d1c) * (1 + 0.4 * n)[:, None], c)  # sinew and rags, dark
    top = np.array([b.top for b in SUNK]); low = np.array([b.low for b in SUNK]); hair = np.array([b.hair for b in SUNK]); skin = srgb(0x9a917f)
    h = lambda Q: 0.004 * fbm(Q, 15); fold = relief(P, N, h, 30)[:, None]
    body = np.where((part == 0)[:, None], top[who] * fold, np.where((part == 1)[:, None], low[who] * fold, np.where((part == 2)[:, None], skin * (1 + 0.25 * fbm(P, 9))[:, None], hair[who] * (1 + 0.5 * noise(P * [1, 0.2, 1], 90))[:, None])))
    on = step(0.03, 0.012, p - np.minimum(l, r))[:, None] * (who >= 0)[:, None]; c = c * (1 - on) + body * on
    rope = step(0.02, 0.006, r - np.minimum(l, p))[:, None]; c = c * (1 - rope) + srgb(0x3c4a26) * (1 + 0.4 * noise(P, 26) + 0.3 * fbm(P, 8))[:, None] * rope
    wet = step(0.35, 0.0, hollow(P)); c = c * (1 - 0.72 * wet[:, None]) + srgb(0x4a0f10) * 0.72 * wet[:, None]  # blood round the wound
    grime = np.clip(0.35 + 0.35 * fbm(P + 8, 3) + 0.5 * step(1.0, 0.1, P[:, 1]), 0, 0.75)[:, None]; return np.clip(c * (1 - grime * 0.55) * (1 + 0.3 * step(0.2, 0.9, N[:, 1]))[:, None], 0, 1)

# ---- the wound -------------------------------------------------------------------------------------------------------------
FLAPS = [([(-1.25, 3.05, 1.55), (-0.98, 2.72, 1.95), (-0.86, 2.4, 2.08), (-0.8, 2.08, 1.98)], [0.3, 0.36, 0.24, 0.06]), ([(-0.55, 3.2, 1.55), (-0.45, 2.85, 1.95), (-0.3, 2.6, 2.02)], [0.3, 0.26, 0.1]), ([(1.45, 2.3, 1.45), (1.18, 2.1, 1.85), (1.02, 1.75, 1.95), (0.98, 1.35, 1.9)], [0.28, 0.24, 0.16, 0.05]),
         ([(0.3, 3.2, 1.5), (0.45, 2.92, 1.85), (0.5, 2.68, 1.9)], [0.28, 0.2, 0.08]), ([(-1.2, 1.5, 1.45), (-0.95, 1.2, 1.85), (-0.55, 1.1, 2.0), (-0.2, 1.0, 1.98)], [0.24, 0.22, 0.17, 0.08]), ([(0.95, 1.1, 1.65), (0.6, 1.12, 1.95), (0.25, 1.02, 2.02)], [0.24, 0.17, 0.08])]
DRIPS = [([(x, y, z), (x + 0.02, y - l * 0.45, z + 0.06), (x - 0.02, y - l, z + 0.03)], [r, r * 0.55, r * 0.25]) for x, y, z, l, r in [(-0.62, 1.12, 1.98, 0.5, 0.075), (-0.3, 1.02, 2.0, 0.75, 0.06), (0.18, 1.0, 2.02, 0.42, 0.07), (0.5, 1.08, 1.95, 0.85, 0.055), (0.82, 1.15, 1.85, 0.5, 0.06), (-0.92, 1.25, 1.85, 0.66, 0.06)]]
MID = np.array([0.05, 2.1, 0])
def webs():
    out = []
    for k in range(22):
        a = rng.uniform(0, 2 * np.pi); e = EYES[k % 6]; p = np.array([0.05 + np.cos(a) * 1.0, 2.1 + np.sin(a) * 0.86, 1.82]); b = rng.uniform(0, 6.3); q = np.array(e[:3]) + [np.cos(b) * e[3] * 1.15, np.sin(b) * e[3] * 1.15, 0.03]; m = (p + q) / 2 + [0, -0.06, 0.1]
        if np.linalg.norm(p - q) < 1.5: out.append((np.array([p, m, q]), np.array([0.026, 0.011, 0.024])))
    return out
WEBS = webs(); asarr = lambda F: [((np.array(q, float) - MID) * [0.85, 0.85, 1] + MID, np.array(r, float) * 0.85) for q, r in F]; FLAPS, DRIPS = asarr(FLAPS), asarr(DRIPS)
SACS = [((0.52, 3.02, 1.66), (0.27, 0.23, 0.2)), ((-1.12, 2.2, 1.62), (0.13, 0.17, 0.14))]

def folds(P):
    """-1 (down in a crease) .. 1 (along a fold): it runs in to the eyes from all round, torn and doubled over."""
    q = P + 0.26 * np.column_stack([fbm(P + 1, 2.4), fbm(P + 5, 2.4), fbm(P + 9, 2.4)]); x, y = q[:, 0] - 0.05, q[:, 1] - 2.0; a = np.arctan2(x, y); k = np.hypot(x, y)
    one = np.abs(np.sin(a * 5.5 + 2.2 * k + 1.3 * np.sin(k * 5))); two = np.abs(np.sin((q[:, 1] * 0.8 - q[:, 0] * 0.45) * 8.5 + 2 * fbm(P + 3, 3))); return 2 * np.minimum(one, two * 0.85 + 0.15) ** 0.55 - 1

def bed(P):
    return ell(P, [0.05, 2.08, 0.8], [1.34, 1.18, 1.0])

def meat(P):
    f = folds(P); d = bed(P) - 0.085 * f - 0.05 * fbm(P + 6, 3.5)
    d = smin(d, curved(P, FLAPS, 0.12, 0.45) - 0.03 * np.sin(P[:, 0] * 21 + P[:, 1] * 13 + 3 * fbm(P, 3)), 0.09)
    for c, r in SACS: d = smin(d, ell(P, c, r), 0.035)
    for x, y, z, r in EYES: d = smin(d, ell(P, [x, y, z - r * 0.45], [r * 1.14, r * 1.1, r * 0.9]) - 0.035 * f, 0.15)
    d = smin(d, curved(P, DRIPS, 0.03), 0.05); d = smin(d, curved(P, WEBS), 0.035); d = d + 0.045 * (1 - np.abs(noise(P + 0.1 * fbm(P + 2, 4)[:, None], 4.6))) ** 3 + 0.016 * noise(P * [1, 0.45, 1], 17)  # torn, stringy
    for x, y, z, r in EYES: d = smax(d, r - np.linalg.norm(P - [x, y, z], axis=1), 0.03)  # the sockets
    return smax(d, 0.55 - P[:, 2], 0.05)

def meat_paint(P, N):
    f = folds(P); n = fbm(P + 4, 9); c = srgb(0x420a0e) * (1 + 0.45 * n)[:, None]; k = step(0.1, 0.9, f)[:, None]; c = c * (1 - k) + srgb(0x711317) * (1 + 0.35 * n)[:, None] * k; dark = step(-0.1, -0.8, f)[:, None]; c = c * (1 - 0.6 * dark)
    flap = step(0.03, 0.0, curved(P, FLAPS, 0.12, 0.45))[:, None]; c = c * (1 - 0.8 * flap) + srgb(0x5e0c12) * (1 + 0.35 * noise(P * [3, 1, 1], 7))[:, None] * 0.8 * flap
    vein = np.exp(-(noise(P + 0.05 * fbm(P, 12)[:, None], 7) / 0.05) ** 2)[:, None]; c = c * (1 - 0.45 * vein) + srgb(0x2a0508) * 0.45 * vein
    for s, r in SACS: k = step(0.02, -0.0, ell(P, s, r))[:, None]; c = c * (1 - k) + srgb(0x7c4b40) * (1 + 0.2 * n - 0.4 * np.exp(-(noise(P, 11) / 0.07) ** 2))[:, None] * k
    g = np.zeros(len(P)); lip = np.zeros(len(P))
    for i, (x, y, z, r) in enumerate(EYES):
        q = np.linalg.norm((P - [x, y, z]) / [1, 1, 1.3], axis=1); near = np.exp(-np.maximum(0, q - r) / 0.14) * (i < 5); g = np.maximum(g, near * (0.3 + 0.7 * step(0.3, -0.7, f)))
        if i < 5: g = np.maximum(g, step(r * 1.07, r * 1.0, q) * 0.9)
        else: lip = np.maximum(lip, step(r * 1.35, r * 1.0, q))
    c = c * (1 - lip[:, None] * 0.5) + srgb(0x6e0f10) * lip[:, None] * 0.5
    deep = step(-0.35, -0.95, f) * step(1.3, 0.5, np.hypot(P[:, 0], P[:, 1] - 2.05)); g = np.clip(np.maximum(g, deep * 0.75) * (0.75 + 0.5 * fbm(P + 7, 5)), 0, 1)[:, None]
    web = step(0.012, 0.002, curved(P, WEBS))[:, None]; c = c * (1 - web) + srgb(0x8c8a4a) * web
    return np.clip(c * (1 - g) + srgb(0x4f8f1c) * g, 0, 1)

# ---- where the bodies go ---------------------------------------------------------------------------------------------------
def seats():
    world = lambda P: np.minimum(heap(P), meat(P)); d2 = np.pi / 180
    crown = [(-1.42, 0.42), (0.98, 0.5), (-0.32, 0.42), (0.35, 0.3), (-0.95, 0.62), (1.42, 0.0), (0.02, -0.2), (-0.78, -0.1), (0.72, -0.3), (-0.2, -0.95)]
    side = [(-82, 2.55, 'cling'), (84, 2.35, 'hang'), (-64, 0.95, 'cling'), (56, 0.95, 'cling'), (-100, 1.45, 'hang'), (104, 1.25, 'cling'), (158, 2.3, 'cling'), (-150, 2.2, 'hang'), (180, 1.3, 'cling'), (-128, 2.9, 'sit')]
    foot = [(a, 'carry') for a in (-18, 27, -46, 62, 5, -76, 104, -112, 150, -152)]
    C, S, F = [], [], []
    for i, (x, z) in enumerate(crown):
        q = surface(world, [x, 5.6, z], [0, -1.0, 0], 6); C.append(['sit' if i == 4 else 'stand', x, float(q[1]), z, float(np.arctan2(x, z + 0.9))])
    for a, y, kind in side:
        d = np.array([np.sin(a * d2), 0, np.cos(a * d2)]); q = surface(world, d * 4 + [0, y, 0], -d); S.append([kind, *map(float, q), a * d2])
    for a, kind in foot:
        d = np.array([np.sin(a * d2), 0, np.cos(a * d2)]); q = surface(world, d * 4 + [0, 0.75, 0], -d); F.append([kind, *map(float, q), a * d2])
    out = []  # (as it shrinks, some of each go)
    for i in range(12):
        for L in (F, C, S):
            if i < len(L): out.append(L[i])
    return [[s[0]] + [round(v, 3) for v in s[1:]] for s in out]

if __name__ == '__main__':
    root = lambda P: Weights(sk, len(P)).all('root'); got = seats(); print(len(got), 'seats', len(SUNK), 'sunk')
    pieces = [Piece('heap', heap, [-2.75, -0.15, -2.75], [2.75, 4.6, 2.75], 0.045, 11000, heap_paint, root, 1.0, ao=0.0), Piece('meat', meat, [-1.95, 0.0, 0.6], [1.95, 3.75, 2.65], 0.026, 9000, meat_paint, root, 1.5, ao=0.0)]
    kit.occlusion = (lambda f: lambda P, N, world, reach=None: f(P, N, world, (0.03, 0.08, 0.18, 0.32)))(kit.occlusion)
    for p in pieces: p.ao = 0.85 if p.name == 'heap' else 0.6
    build(sys.argv, 'pileheap', sk, pieces, size=int(os.environ.get('SIZE', 1536)), info={'seats': got, 'eyes': EYES})
