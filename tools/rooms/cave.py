"""Bigfoot's cave at Laurel Gap, as far in as Tom gets in Part One (Dec 27; docs/PART_ONE_MACHINES_PLAN.md): the way in, the room with the eggs, the throat past it.
(The last chamber's still src/render/bigfootCaveModel.js.) In the cave's own frame (src/world/bigfootCaveShape.js: x across, z in from the mouth): its sections' widths
are what he can walk, so the rock's never inside them. It was Bigfoot's: his hands on the wall, big as plates, and one that isn't his. Something's been over them since.
Groups: 'room'; 'eggs' (they glow: the game's); 'pane' the daylight at the way in. Run: python3 cave.py [outdir/] (under a minute)"""
import sys
from kit import *
from paint import *
from paint import step, noise, fbm
from pieces import *
from kit_people import smin, smax

END = 44.4
CLUTCHES = [(-4.2, 25, 7), (4.4, 27.5, 8), (-3.6, 31.5, 6), (3.8, 33.5, 7), (0.4, 29.5, 5), (1.5, 14, 3), (-1.5, 40, 3)]  # (the game hatches these: bigfootCaveModel.js has the same)
def lie(z, a, b, k=0.5): return step(a - k, a + k, z) * (1 - step(b - k, b + k, z))
def wide(z): return 2.45 + 0.22 * np.sin(z * 0.7) ** 2 + 4.65 * lie(z, 22.0, 36.0, 0.7) - 0.75 * step(0.6, -0.9, z)
def high(z): return 3.0 + 0.35 * np.sin(z * 0.43 + 1) + 2.4 * lie(z, 22.4, 35.6, 1.6) - 0.25 * step(0.8, -0.8, z)
DRIPS = [(-2.1, 24.6, 1.5, 0.30), (2.6, 25.3, 1.1, 0.24), (5.0, 24.2, 1.7, 0.36), (-5.2, 29.0, 1.9, 0.40), (1.6, 31.8, 1.2, 0.26), (-1.2, 33.9, 1.6, 0.34), (5.6, 30.6, 1.3, 0.3), (-0.6, 26.9, 0.8, 0.2), (1.2, 8.0, 0.5, 0.18), (-1.4, 17.2, 0.6, 0.2)]
def air(P):
    """Under 0 where there's air."""
    x, y, z = P.T; w, h = wide(z), high(z); k = (np.abs(x / w) ** 3.4 + np.abs(np.maximum(y, 0) / h) ** 2.6) ** (1 / 3.0); room = (k - 1) * np.minimum(w, h) * 0.8
    side = step(0.55, 1.0, k); bed = np.sin(y * 6.5 + 2.4 * noise(P * [1, 0.4, 1], 0.45) + 0.12 * z)
    room = room - 0.42 * np.maximum(fbm(P + 3, 0.42, 3) + 0.25, 0) - side * (0.075 * bed + 0.05 * fbm(P, 2.6))
    for dx, dz, l, r in DRIPS: t = (high(np.array([dz]))[0] + 0.5 - y) / (l + 0.5); room = np.maximum(room, r * np.clip(1 - t, 0, 1) ** 0.7 * 1.25 + 0.02 * noise(P, 3) - np.hypot(x - dx, z - dz) - 9 * np.maximum(t - 1, 0))
    foot = step(w - 1.0, w + 0.1, np.abs(x)); floor = 0.03 * fbm(P * [1, 0, 1], 0.9) + 0.42 * foot ** 1.5 * (0.6 + 0.5 * noise(P * [1, 0, 1], 0.9)); return np.maximum(room, floor - y)

def shell():
    """The rock itself: seen from inside."""
    from skimage.measure import marching_cubes
    import fast_simplification
    c = 0.15; ax = [np.arange(-8.4, 8.4, c), np.arange(-0.45, 7.2, c), np.arange(-1.2, END, c)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    V = np.concatenate(forked(lambda i: air(PARTS[i]).astype(np.float32), len(PARTS))) if (globals().__setitem__('PARTS', np.array_split(G, 24)) or True) else None
    v, f, _, _ = marching_cubes(V.reshape([len(a) for a in ax]), 0.0, spacing=(c,) * 3); v = v + [a[0] for a in ax]; v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=17000, agg=4); v = np.asarray(v, float); f = np.asarray(f, int)
    def grad(P): e = np.eye(3) * 0.03; n = np.stack([air(P + e[i]) - air(P - e[i]) for i in range(3)], 1); return -n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    n = grad(v); a, b, d = (v[f[:, i]] for i in range(3)); fn = np.cross(b - a, d - a)
    if (fn * grad((a + b + d) / 3)).sum() < 0: f = f[:, ::-1]
    # In lengths, so the picture's laid out in pieces that sit near each other.
    mid = v[f].mean(1)[:, 2]; out = []
    for lo in np.arange(-2, END, 5.0):
        m = f[(mid >= lo) & (mid < lo + 5)]
        if len(m): u, inv = np.unique(m, return_inverse=True); out.append(Shape(v[u], inv.reshape(-1, 3), n[u]))
    return out

# ---- his hands -----------------------------------------------------------------------------------------------------------
def hand(u, v, s=1.0, turn_=0.0, left=False):
    """How far outside a spread hand (its palm's middle at 0, fingers up), metres, for a hand s metres long."""
    a = math.radians(turn_); u, v = (u * math.cos(a) + v * math.sin(a)) / s, (-u * math.sin(a) + v * math.cos(a)) / s; u = -u if left else u; d = np.hypot(u / 1.05, (v + 0.02) / 1.1) - 0.20
    for x0, y0, x1, y1, r in ((-0.14, 0.10, -0.25, 0.36, 0.045), (-0.05, 0.14, -0.08, 0.50, 0.050), (0.05, 0.14, 0.08, 0.49, 0.050), (0.14, 0.09, 0.24, 0.39, 0.046), (0.15, -0.08, 0.38, 0.07, 0.055)):
        k = np.clip(((u - x0) * (x1 - x0) + (v - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1); d = np.minimum(d, np.hypot(u - x0 - k * (x1 - x0), v - y0 - k * (y1 - y0)) - r)
    return d * s
HANDS = [(11.6, 1.75, 0.46, 8, False), (12.45, 2.05, 0.47, -12, True), (13.35, 1.62, 0.46, 5, False), (14.1, 2.02, 0.45, 14, True), (13.0, 1.18, 0.185, -4, False)]  # (z, y, how long, its turn, a left): the little one's a person's
CLAWS = [(12.75, 1.85, 1.9, 0.34, -28), (22.1, 2.1, 1.5, 0.30, 12), (34.9, 2.3, 1.9, 0.36, -16)]  # (z, y, long, across, turn)

def rock(T):
    P = T.p; x, y, z = P.T; up = T.w[:, 1]; bed = np.sin(y * 13 + 4.8 * noise(P * [1, 0.4, 1], 0.45) + 0.24 * z) * 0.5 + 0.35 * np.sin(y * 47 + 6 * noise(P, 0.8))
    o = rgb(0x3b352d) * (1 + 0.16 * bed + 0.32 * fbm(P, 1.1, 4) + 0.10 * noise(P, 30))[:, None]; o = lerp(o, rgb(0x4a3a28) * (1 + 0.2 * fbm(P, 4))[:, None], 0.55 * step(0.15, 0.6, noise(P * [1, 2.2, 1], 0.7)))
    wet = step(0.25, 0.65, noise(P * [1, 0.10, 1], 1.7)) * step(0.5, -0.2, up); o = o * (1 - 0.42 * wet)[:, None]; crack = step(0.020, 0.0, np.abs(noise(P * [1, 0.7, 1] + 0.12 * fbm(P, 2.2)[:, None], 0.9))) * step(0.05, 0.5, noise(P + 5, 0.8)); o = o * (1 - 0.32 * crack)[:, None]
    o = lerp(o, rgb(0x5d584c) * (1 + 0.2 * noise(P, 14))[:, None], 0.6 * step(0.2, 0.6, noise(P + 11, 1.3)) * step(-0.2, -0.8, up))  # (lime, where it drips)
    # Underfoot: earth and grit, worn paler down the middle, and the way he walked.
    floor = step(0.55, 0.85, up) * step(0.9, 0.25, y); e = rgb(0x2f271d) * (1 + 0.28 * fbm(P, 2.4, 4) + 0.16 * noise(P, 34))[:, None]; e = lerp(e, rgb(0x443a2b) * (1 + 0.2 * noise(P, 26))[:, None], 0.5 * step(1.3, 0.2, np.abs(x + 0.4 * np.sin(z * 0.5))) * step(27, 20, z)); e = lerp(e, rgb(0x5a5346), 0.55 * step(0.62, 0.8, noise(P, 7)))
    for i in range(7): s = 1 if i % 2 else -1; d = np.hypot((x - 0.30 * s - 0.1 * math.sin(i)) / 0.13, (z - 3.2 - i * 1.35) / 0.27); toes = np.min([np.hypot((x - 0.30 * s - 0.1 * math.sin(i) - (k - 2) * 0.052) / 0.036, (z - 3.2 - i * 1.35 - 0.31 + 0.012 * (k - 2) ** 2) / 0.05) for k in range(5)], 0); e = e * (1 - 0.48 * np.maximum(step(1.15, 0.8, d), step(1.2, 0.7, toes)))[:, None]
    near = np.min([np.hypot(x - a, z - b) for a, b, _ in CLUTCHES], 0); e = lerp(e, rgb(0x1d1a14), 0.7 * step(1.9, 0.7, near + 0.4 * noise(P, 1.6))); o = lerp(o, e, floor)
    # The wall on his right as he goes in: ochre blown round hands held to it.
    wall = step(0.35, 0.7, -T.w[:, 0]) * (x > 0); blow = np.zeros(len(x)); inside = np.zeros(len(x))
    for hz, hy, s, t, l in HANDS: d = hand(-(z - hz), y - hy, s, t, l) + 0.006 * noise(P, 26); blow = np.maximum(blow, step(0.20 * (0.5 + s), 0.0, d + 0.03 * noise(P, 9)) * step(-0.004, 0.006, d)); inside = np.maximum(inside, step(0.004, -0.004, d))
    o = lerp(o, rgb(0x7a3a1e) * (1 + 0.3 * noise(P, 40) + 0.2 * fbm(P, 5))[:, None], 0.85 * blow * wall * (1 - inside) * (0.65 + 0.35 * step(-0.4, 0.3, noise(P, 6))))
    for cz, cy, l, a, t in CLAWS:  # and four claws dragged across it, once
        r = math.radians(t); u = (z - cz) * math.cos(r) + (y - cy) * math.sin(r); v = -(z - cz) * math.sin(r) + (y - cy) * math.cos(r); q = np.zeros(len(x))
        for k in range(4): c = (k - 1.5) / 3 * a + 0.05 * np.sin(v * 2.4 + k); q = np.maximum(q, step(0.026, 0.008, np.abs(u - c) + 0.008 * noise(P, 22)) * step(l / 2 * (0.86 + 0.14 * math.sin(k * 5)), l / 2 - 0.35, np.abs(v)))
        s = step(0.35, 0.7, np.abs(T.w[:, 0]) if cz < 20 else np.abs(T.w).max(1)) * ((x > 0) | (cz > 20)); lip = q * (1 - step(0.4, 1.0, q)) * 2; o = lerp(o, rgb(0x151311), s * step(0.4, 0.9, q)); o = lerp(o, rgb(0x75695a), s * np.clip(lip, 0, 1) * 0.8)
    return np.clip(o, 0, 1)

# ---- what's in it now ------------------------------------------------------------------------------------------------------
def shell_of(seed):  # an egg: leather, veined, something in it
    def f(T):
        y = T.q[:, 1]; vein = step(0.10, 0.0, np.abs(noise(T.q * [1, 0.6, 1] + seed, 9))) * 0.6; o = rgb(0x5a4a34) * (1 + 0.2 * fbm(T.q + seed, 8))[:, None]; o = lerp(o, rgb(0x8a4a24), 0.75 * step(0.42, 0.1, np.abs(y - 0.02) * 2)); return lerp(o, rgb(0x1c1410), np.clip(vein + 0.4 * step(0.6, 1.0, T.w[:, 1]), 0, 1))
    return f
def silk(T): return rgb(0x6a665a) * (0.62 + 0.38 * np.abs(np.sin(T.q[:, 1] * 95 + 7 * noise(T.q + T.seed, 5))) + 0.12 * noise(T.q, 40))[:, None]
def ell(P, c, r): q = (P - np.asarray(c, float)) / r; k = np.linalg.norm(q, axis=1); return (k - 1) * min(r)
def spun(parts, seed, lo, hi, tris=1100):
    """Something spun up tight, and still its own shape."""
    def f(P):
        o = np.full(len(P), 9.0)
        for c, r in parts: o = smin(o, ell(P, c, np.array(r)), 0.10)
        a = np.arctan2(P[:, 2], P[:, 0]); return o - 0.014 * np.sin(P[:, 1] * 42 + 2.2 * np.sin(a * 2 + seed) + 3 * noise(P + seed, 1.5)) - 0.030 * fbm(P + seed, 3.5)
    return sculpt(f, lo, hi, 0.036, tris)
def soldier(seed, h=1.0):
    """Stood up in it: his head's dropped forward, his arms are at his sides."""
    return spun([((0.02, 1.62 * h, 0.09), (0.125, 0.16, 0.14)), ((0, 1.36 * h, 0.0), (0.27, 0.15, 0.16)), ((0, 1.13 * h, 0), (0.235, 0.34, 0.17)), ((0, 0.78 * h, 0.01), (0.20, 0.30, 0.16)), ((0.01, 0.38 * h, 0.03), (0.145, 0.42, 0.13)), ((0, 0.08, 0.08), (0.13, 0.09, 0.17))], seed, (-0.42, -0.06, -0.34), (0.42, 1.95 * h, 0.40))
def deer(seed):
    """Hung by its back legs: its head's at the bottom."""
    return spun([((0, 1.62, 0), (0.10, 0.36, 0.09)), ((0, 1.18, 0), (0.19, 0.32, 0.21)), ((0, 0.80, 0.02), (0.22, 0.34, 0.27)), ((0, 0.42, 0.05), (0.11, 0.28, 0.13)), ((0, 0.14, 0.14), (0.085, 0.10, 0.18))], seed, (-0.4, -0.06, -0.4), (0.4, 2.1, 0.45))
def bones(seed):
    """A deer's, picked clean: its ribs, a leg, its skull."""
    t = Thing(); g = np.random.default_rng(seed); b = plain(0x6e6554, 0.25, 12)
    t.add(tube([(-0.5, 0.10, 0), (-0.1, 0.13, 0.02), (0.35, 0.09, 0)], 0.022, 6), b)
    for i in range(7): x = -0.32 + i * 0.09; [t.add(tube([(x, 0.11, 0), (x + 0.02, 0.20 - 0.01 * i, s * 0.13), (x + 0.05, 0.12, s * 0.24), (x + 0.07, 0.015, s * 0.20)], [0.010, 0.009, 0.008, 0.005], 5), b, d=0.6) for s in (-1, 1) if g.random() < 0.85]
    t.add(rod((0.5, 0.02, 0.35), (0.82, 0.02, 0.18), 0.016, 6), b).add(rod((-0.8, 0.02, -0.3), (-0.5, 0.02, -0.42), 0.014, 6), b)
    t.add(sculpt(lambda P: np.maximum(np.linalg.norm((P - [0, 0.07, 0]) / [0.055, 0.06, 0.13], axis=1) * 0.06 - 0.06, -np.minimum(np.linalg.norm(P - [0.05, 0.09, -0.02], axis=1), np.linalg.norm(P - [-0.05, 0.09, -0.02], axis=1)) + 0.028), (-0.1, -0.02, -0.18), (0.1, 0.16, 0.18), 0.014, 320), b, x=0.62, y=0.0, z=-0.22, yaw=60); return t
def antler(l, seed): 
    t = Thing(); b = plain(0x5c4c36, 0.2, 14); t.add(tube([(0, 0, 0), (0.10, -0.16, 0.02), (0.13, -0.36, -0.03), (0.06, -l, -0.08)], [0.020, 0.018, 0.013, 0.004], 6), b); [t.add(tube([(0.12, y, 0), (0.24, y - 0.10, 0.03), (0.27, y - 0.22, 0.02)], [0.012, 0.009, 0.003], 5), b, d=0.7) for y in (-0.15, -0.30)]; return t

def make(out=None):
    R = Room('cave', 2048, eyes((-1.6, 1.6, 0.6, 21.5), step=1.6, heights=(1.0, 1.7)) + eyes((-5.6, 5.6, 22.6, 35.4), step=2.0, heights=(1.0, 1.7)), {'ghosts': ['pane']}); R.block(flat(-9, 9, -2, END, -0.02))
    for s in shell(): R.add(Thing().add(s, rock))
    g = np.random.default_rng(41)
    for i in range(46):  # what's come down off the roof, along the foot of the walls
        z = g.uniform(0.8, 43); s = 1 if g.random() < 0.5 else -1; r = 0.12 + 0.30 * g.random() ** 2; w = float(wide(np.array([z]))[0]); n = g.normal(size=(9, 3)); n /= np.linalg.norm(n, axis=1, keepdims=True); d = g.uniform(0.75, 1.0, 9)
        def sd(P, n=n, d=d, r=r): return np.max([(P / r) @ a - b for a, b in zip(n, d)] + [np.linalg.norm(P / r, axis=1) - 1.1], 0) * r
        R.add(Thing().add(sculpt(sd, (-r * 1.2,) * 3, (r * 1.2,) * 3, r / 5, 60), rock, d=0.8), s * (w - 0.1 - g.uniform(0, 0.35)), r * 0.35, z, yaw=g.uniform(0, 360))
    for k, (cx, cz, n) in enumerate(CLUTCHES):
        q = np.random.default_rng(70 + k); at_ = []
        for i in range(n):
            for _ in range(30):
                a, r = q.uniform(0, 6.28), 0.62 * q.random() ** 0.5 * (1.0 if n > 4 else 0.7); p = (cx + r * math.cos(a), cz + r * math.sin(a))
                if all(math.hypot(p[0] - o[0], p[1] - o[1]) > 0.36 for o in at_): break
            at_.append(p); r = q.uniform(0.19, 0.27); e = ball(r, 12); e.v[:, 1] *= 1.42; e.v[:, 1] += 0.04 * np.sin(e.v[:, 0] * 14 + k); e.q = e.v.copy() if hasattr(e, 'q') else None; R.add(Thing().add(e, shell_of(k * 9 + i), d=0.9), p[0], r * 1.12, p[1], yaw=q.uniform(0, 360), pitch=q.uniform(-14, 14), roll=q.uniform(-14, 14), group='eggs')
        for i in range(5 + n): a = q.uniform(0, 6.28); l = q.uniform(0.7, 1.5); e = np.array([math.cos(a), 0, math.sin(a)]); R.add(Thing().add(tube([np.array([cx, 0.30, cz]) + e * 0.35, np.array([cx, 0.10, cz]) + e * (0.35 + l * 0.5), np.array([cx, 0.03, cz]) + e * (0.35 + l)], [0.016, 0.012, 0.005], 4), silk, d=0.5))
        w = float(wide(np.array([float(cz)]))[0]); h = float(high(np.array([float(cz)]))[0]); s = 1 if cx > 0 else -1
        for i in range(4 if n > 4 else 2):  # strung from the clutch up the wall
            a = np.array([cx + q.uniform(-0.4, 0.4), 0.4, cz + q.uniform(-0.5, 0.5)]); b = np.array([s * w * 0.93, q.uniform(1.2, 2.8), cz + q.uniform(-1.3, 1.3)]) if abs(cx) > 1 else np.array([cx + q.uniform(-1.2, 1.2), h + 0.2, cz + q.uniform(-1, 1)]); R.add(Thing().add(tube([a, (a + b) / 2 - [0, 0.18, 0], b], [0.014, 0.008, 0.016], 4), silk, d=0.5))
    # Two of the army's, stood against the wall; a deer, hung up; what they dropped on the way in.
    R.add(Thing().add(soldier(1), silk), -6.30, 0.10, 28.1, yaw=98, pitch=-8); R.add(Thing().add(soldier(5, 0.96), silk), -6.40, 0.10, 29.1, yaw=74, pitch=-6)
    R.add(boot_pair(0x241f19, seed=3), -6.02, 0.05, 28.45, yaw=60)
    R.add(Thing().add(deer(9), silk).add(tube([(0, 1.85, 0), (0.05, 2.3, 0.02), (0, 3.6, 0)], [0.05, 0.03, 0.06], 6), silk).put(antler(0.62, 1), 0.05, 0.12, 0.06).put(antler(0.55, 2), -0.05, 0.12, 0.06, yaw=180), 2.5, 1.95, 31.4, yaw=200)
    R.add(bones(3), -1.3, 0.02, 9.2, yaw=40)
    R.add(Thing().add(lathe([(0, 0.150), (0.06, 0.145), (0.122, 0.075), (0.130, 0.012), (0.150, -0.010), (0.155, -0.005), (0.140, 0.010), (0.135, 0.075), (0.115, 0.130), (0.07, 0.160), (0.0, 0.165)], 16), painted(0x383c2a, 0x2c2a22, 0.5)), -0.85, 0.10, 19.1, yaw=200, pitch=-100)
    R.add(Thing().add(lathe([(0, 0), (0.028, 0), (0.028, 0.17), (0.042, 0.20), (0.042, 0.235), (0, 0.232)], 12), metal(0x2e3230, wear=0.5)), -0.35, 0.045, 20.2, pitch=90, yaw=-30)
    # The way in: the grey outside, the wood standing across it. (Its colour's the hour's: render/rooms.js windowLight.)
    def out_(T):
        u, v = T.p[:, 0], T.p[:, 1]; o = np.full((len(u), 3), 0.9); o *= (0.82 + 0.18 * step(0.3, 2.6, v))[:, None]; tr = np.zeros(len(u))
        for i in range(9): x0 = -2.2 + i * 0.55 + 0.2 * math.sin(i * 7); tr = np.maximum(tr, (0.35 + 0.35 * (i % 3 == 0)) * step(0.05 + 0.03 * (i % 3), 0.02, np.abs(u - x0 - 0.05 * np.sin(v * 2 + i))))
        o = o * (1 - tr)[:, None]; return o * (1 - 0.75 * step(0.75, 0.35, v + 0.15 * noise(T.p, 1.5)))[:, None]
    R.add(Thing().add(panel(5.6, 3.8), out_, d=0.5), 0, 1.7, -1.15, group='pane')
    R.bake(out)
if __name__ == '__main__': make(next((a for a in sys.argv[1:] if '/' in a), None))
