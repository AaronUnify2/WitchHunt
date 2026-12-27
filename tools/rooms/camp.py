"""The campers' camp (Dec 27, Aaron: "a lot of shapes that don't actually register as being anything ... the witch doesn't throw their stuff around"): an evening
round the fire that stopped. Everything's where they left it, bar what the tape shows: the middle shelter she came through, and the one who got up in a hurry.
In the campground's own frame (src/world/clearingFrame.js: x to your right as you walk in, z ahead), its x turned round, as the store's is: put things down with at().
Groups: 'room' the camp; 'before' and 'after' what the attack changed (the tape shows it before); 'snag' a dead tree at the edge with her mark in it, and the things
that open, each about its own foot: 'cooler', 'coolerLid', 'tote', 'toteLid', 'pack', 'packLid' (their lids about their hinges). Run: python3 camp.py [outdir/]"""
import sys
from kit import *
from paint import *
from paint import step, noise, fbm
from pieces import *

OLIVE, KHAKI, DRAB = 0x3e4128, 0x4a4430, 0x373a2a
POLE = bark(0x4a3a28, 0x6a5236); BARK = bark(0x33271c, 0x6a5236); ALU = metal(0x5c5e5e, wear=0.3)

def canvas(c, seed=0.0):
    """Waxed canvas that's been out in the weather: darker in its creases, a tide mark, soot near the ridge."""
    c = col(c)
    def f(T):
        o = c * (1 + 0.10 * noise(T.q + seed, 110) + 0.16 * fbm(T.q + seed, 2.2, 4) + 0.10 * np.sin(T.q[:, 0] * 14 + 3 * noise(T.q + seed, 2)))[:, None]
        o = lerp(o, c * 0.62, 0.6 * step(0.35, 0.0, T.q[:, 1]) * (0.5 + 0.5 * noise(T.q + 4, 7))); return lerp(o, c * 0.7, 0.5 * step(0.012, 0.0, T.edge))
    return f
def needles(c):
    c = col(c); return lambda T: c * (0.62 + 0.75 * np.abs(np.sin(T.q[:, 0] * 260 + 9 * np.abs(T.q[:, 2]))) + 0.3 * noise(T.q + T.seed, 25))[:, None]
def frond(l, seed):
    r = np.random.default_rng(seed); side = [(x, (0.05 + 0.13 * math.sin(math.pi * min(k / 7 + 0.12, 1))) * r.uniform(0.8, 1.15) * (1 if j == 0 else 0.55), ) for k, x in enumerate(np.linspace(0, l * 0.94, 7)) for j in (0,)]
    out = [(0, 0.012)]
    for x, w in side: out += [(x + 0.055, w), (x + 0.075, w * 0.42)]
    out += [(l, 0)] + [(x, -w * r.uniform(0.85, 1.1)) for x, w in out[::-1]]; return cut(out, 0.012).placed(pitch=-90)
def pole(a, b, r=0.036, seed=0):
    a, b = np.array(a, float), np.array(b, float); g = np.random.default_rng(seed); P = [a + (b - a) * k + g.normal(0, 0.008, 3) * (0 < k < 1) for k in np.linspace(0, 1, 5)]; return tube(P, [r * (1.08 - 0.22 * k) for k in np.linspace(0, 1, 5)], 7)
def peeled(T): return rgb(0x5a452c) * (1 + 0.25 * noise(T.q * [1, 0.2, 1] + T.seed, 40) + 0.1 * fbm(T.q + T.seed, 6))[:, None]
def cord(pts, r=0.0045): return tube(pts, r, 4)
ROPE = plain(0x4a4230, 0.2, 60)

W, H, D = 2.6, 1.45, 2.0
def tarp(u, v):  # u across, v from the ridge (0) down to the ground (1): it hangs a little between its poles, and its hem's pulled down at the pegs
    x = (u - 0.5) * (W + 0.3) * (1 + 0.03 * v); sag = 0.13 * np.sin(math.pi * u) * np.sin(math.pi * v) + 0.018 * np.sin(u * 23 + 5 * v) * v; hem = 0.035 * np.abs(np.sin(u * 3 * math.pi)) * step(0.8, 1.0, v)
    return x, H * (1 - v) - sag + 0.045 + hem, -D / 2 + v * D - sag * 0.6

def shelter(c, seed, torn=False, frame=True, cover=True):
    """A tarp on poles, its open side to -z, a bed of fir boughs under it."""
    t = Thing(); h = W / 2; zf = -D / 2
    if frame:
        for s in (-1, 1): t.add(pole((s * h, 0, zf), (s * h * 0.985, H + 0.16, zf), 0.040, seed + s), peeled).add(tube([(s * h * 0.985, H - 0.05 + 0.028 * k, zf) for k in range(5)], [0.052, 0.058, 0.055, 0.058, 0.050], 7), ROPE, d=0.7)
        t.add(pole((-h - 0.28, H + 0.01, zf - 0.045), (h + 0.28, H + 0.01, zf - 0.045), 0.040, seed + 5), peeled); g = np.random.default_rng(seed)
        for k in range(34):
            x, z = g.uniform(-h + 0.35, h - 0.35), g.uniform(zf + 0.25, D / 2 - 0.55); t.add(frond(g.uniform(0.55, 0.8), seed * 50 + k), needles((0x26301c, 0x1f2a18, 0x2c3620)[k % 3]), x=x, z=z, y=0.02 + 0.075 * g.random(), yaw=g.uniform(-40, 40) + (90 if g.random() < 0.5 else -90), pitch=g.uniform(-4, 5), roll=g.uniform(-8, 8), d=0.55)
        t.add(pillow(W - 0.75, 0.10, D - 0.75, 0.5, 14, 4), needles(0x1d2616), z=-0.08, d=0.6)
        for i in range(4): x = (i / 3 - 0.5) * (W + 0.3) * 1.03; t.add(rod((x, 0.10, D / 2 + 0.02), (x * 1.01, -0.03, D / 2 + 0.11), 0.012, 5), peeled, d=0.6)
        for s in (-1, 1): t.add(cord([(s * (h + 0.24), H, zf), (s * (h + 0.62), 0.05, zf - 0.42)]), ROPE, d=0.5).add(rod((s * (h + 0.61), 0.12, zf - 0.41), (s * (h + 0.66), -0.03, zf - 0.46), 0.012, 5), peeled, d=0.6)
    if cover:
        nu, nv = (44, 34) if torn else (18, 12); s = sheet(lambda u, v: tarp(u, v), nu, nv, 0.0)
        flap = sheet(lambda u, v: ((u - 0.5) * (W + 0.3), H + 0.045 + 0.02 * np.sin(math.pi * v) - 0.17 * v ** 2 * (1 + 0.2 * np.sin(u * 17)), -D / 2 - 0.085 * np.sin(math.pi * v * 0.6) - 0.01), 18, 3); p = canvas(c, seed)
        if torn:  # her hand, once, from the top of it to the hem: four cuts, the middle two gone wide where he was taken out through it
            mid = s.v[s.f].mean(1); v = (mid[:, 2] + D / 2) / D; x = mid[:, 0]; gone = np.zeros(len(mid), bool)
            for x0, w, a, b in ((-0.42, 0.035, 0.10, 0.86), (-0.16, 0.105, 0.10, 1.01), (0.13, 0.135, 0.07, 1.01), (0.42, 0.030, 0.14, 0.78)):
                m = x0 + 0.34 * (v - 0.1) + 0.05 * np.sin(v * 7 + x0 * 9); gone |= (np.abs(x - m) < w * np.sin(math.pi * np.clip((v - a) / (b - a + 0.25), 0, 1)) ** 0.6) & (v > a) & (v < b)
            s = Shape(s.v, s.f[~gone], s.n)
            for x0, side in ((-0.10, -1), (0.33, 1), (0.02, 1)): t.add(sheet(lambda u, v, x0=x0, side=side: (x0 + 0.34 * v * 0.5 + (u - 0.5) * 0.15 * (1 - 0.7 * v) + side * 0.05 * v, H * 0.72 - 0.42 * v - 0.03 * u, -D / 2 + 0.55 + 0.10 * v + 0.05 * np.sin(v * 5 + u * 3)), 3, 6), p, d=0.7)
        for one in (s, flap): t.add(one, p, d=0.85).add(Shape(one.v - one.n * 0.004, one.f[:, ::-1], -one.n), lambda T, p=p: p(T) * 0.8, d=0.5)
    return t

def up(s): return s if s.n[:, 1].sum() > 0 else Shape(s.v, s.f[:, ::-1], -s.n)
def bag(c, liner, seed=1, open_=True, twist=0.0):
    """A sleeping bag laid out, head to +z, one corner turned back."""
    t = Thing(); l, w = 1.86, 0.70; c_ = col(c)
    def quilted(T): e = np.abs(np.mod(T.q[:, 2] / 0.17, 1) - 0.5); return c_ * (1 + 0.12 * fbm(T.q + seed, 5) + 0.05 * noise(T.q, 80))[:, None] * (1 - 0.4 * step(0.44, 0.5, e))[:, None]
    def top(u, v):
        z = (v - 0.5) * l; a = (u - 0.5) * 2; wide = w / 2 * (1 - 0.22 * step(0.6, 0.0, v)); y = 0.115 * (1 - np.abs(a) ** 3.2) + 0.012 * np.abs(np.cos(z / 0.17 * math.pi)) + 0.012 * np.sin(a * 5 + z * 7 + seed); return a * wide + twist * np.sin(v * 5), np.maximum(y, 0.004), z
    s = sheet(top, 12, 26); t.add(up(s), quilted)
    if open_: t.add(sheet(lambda u, v: (0.36 - 0.42 * u, 0.125 + 0.035 * np.sin(math.pi * u), 0.30 + 0.50 * v + 0.10 * u), 6, 4, 0.02), cloth(liner, 'plaid', 0x2c2620, 0.07, uv=(0, 2)))
    t.add(tube([(-w / 2 + 0.02, 0.03, z) for z in np.linspace(-l / 2 + 0.15, l / 2, 6)], 0.006, 4), plain(0x5a5648), d=0.5); return t
def rolled(c, w=0.42): return Thing().add(pillow(w, 0.13, 0.24, 0.6, 12, 6), cloth(c, 'plain', folds=0.12))

def rucksack(c, lid=True, roll_=0x2c3a48):
    """Standing up, its straps to -z."""
    t = Thing(); p = cloth(c, 'plain', nap=0.14); lt = leather(0x1f150d); t.add(pillow(0.37, 0.50, 0.25, 0.42, 16, 9), p); t.add(pillow(0.25, 0.20, 0.09, 0.4, 12, 6), p, y=0.07, z=0.125)
    for s in (-1, 1): t.add(pillow(0.09, 0.22, 0.17, 0.45, 10, 6), p, x=s * 0.195, y=0.08).add(box(0.026, 0.17, 0.008, 0.002), lt, x=s * 0.085, y=0.27, z=0.132).add(box(0.030, 0.022, 0.010, 0.002), metal(BRASS), x=s * 0.085, y=0.285, z=0.137); t.add(tube(curve([(s * 0.09, 0.47, -0.10), (s * 0.12, 0.44, -0.19), (s * 0.13, 0.25, -0.20), (s * 0.13, 0.07, -0.12)], 9), 0.014, 5), lt, d=0.7)
    if lid: t.put(rucklid(c), y=0.47, z=-0.10)
    if roll_ is not None:
        t.add(tube([(-0.25, 0.60, -0.02), (-0.24, 0.60, -0.02), (0.24, 0.60, -0.02), (0.25, 0.60, -0.02)], [0.02, 0.082, 0.082, 0.02], 12), cloth(roll_, 'plain', folds=0.06, fold_axis=0)); [t.add(tube([(x, 0.60 + 0.086 * math.sin(a), -0.02 + 0.086 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 11)[:-1]], 0.007, 4, closed=True), lt, d=0.6) for x in (-0.13, 0.13)]
    return t
def rucklid(c):
    """Its top flap, hinged along z 0, over the front."""
    t = Thing(); lt = leather(0x1f150d); t.add(sheet(lambda u, v: ((u - 0.5) * 0.37 * (1 - 0.08 * v), 0.055 * np.sin(math.pi * np.clip(v * 0.75 + 0.12, 0, 1)) - 0.17 * np.clip(v - 0.62, 0, 1) ** 1.2 * 1.9 - 0.03 * (2 * u - 1) ** 4, 0.27 * np.minimum(v * 1.35, 1.0) + 0.012 * v), 8, 8, 0.012), cloth(c, 'plain', nap=0.14))
    for s in (-1, 1): t.add(box(0.026, 0.13, 0.006, 0.002), lt, x=s * 0.085, y=-0.135, z=0.288)
    return t

def tote(c=0x2e3a34):
    """A storage tub: tapered, ribbed, a strip of tape with what's in it."""
    t = Thing(); w, h, d = 0.56, 0.27, 0.36; p = plain(c, 0.08, 9, 0.5); hol = plain(0x0c0b0a)
    def wall(k): return [(k * w / 2, k * d / 2), (-k * w / 2, k * d / 2), (-k * w / 2, -k * d / 2), (k * w / 2, -k * d / 2)]
    lo, hi = wall(0.88), wall(0.98)
    for i in range(4):
        a, b, c1, d1 = lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]; q = np.array([[a[0], 0, a[1]], [b[0], 0, b[1]], [c1[0], h, c1[1]], [d1[0], h, d1[1]]]); mid = q.mean(0)
        for inn in (0, 1): v = q * ([0.97, 1, 0.97] if inn else 1); n = np.cross(v[1] - v[0], v[2] - v[0]); n /= np.linalg.norm(n); out = (n @ [mid[0], 0, mid[2]]) > 0; F = [[0, 1, 2], [0, 2, 3]]; good = out != bool(inn); t.add(Shape(v, F if good else [f[::-1] for f in F], [n if good else -n] * 4), p if not inn else (lambda T: rgb(c) * (0.25 + 0.5 * step(0.05, h, T.q[:, 1]))[:, None]), d=1.0)
    for s in (-1, 1): t.add(box(w + 0.02, 0.022, 0.022, 0.004), p, y=h - 0.022, z=s * d * 0.49).add(box(0.022, 0.022, d, 0.004), p, x=s * w * 0.49, y=h - 0.022); t.add(box(0.03, 0.055, 0.10, 0.006), p, x=s * (w * 0.48), y=h - 0.08)
    lab = Sign(300, 90, 0x8a8468); lab.text('FOOD - KYLE + DAN', 150, 46, 40, 0x1c1c20, 'narrow'); t.add(panel(0.24, 0.07), lambda T: at(arr(lab.im), T.q[:, 0] / 0.24 + 0.5, 0.5 - T.q[:, 1] / 0.07), y=0.15, z=d * 0.468, pitch=-4, d=1.6)
    for i, (x, z, k) in enumerate(((-0.17, 0.02, 0), (-0.06, -0.06, 0), (0.02, 0.07, 0), (0.15, -0.03, 1))): t.add(drum(0.036, 0.10, 12, 0.003), metal(0x6a6a62), x=x, z=z, y=0.05).add(drum(0.0365, 0.075, 12, 0), plain((0x5a1e16, 0x2c4030, 0x6a5626, 0x23344a)[i], 0.1, 30), x=x, z=z, y=0.062)
    return t
def tote_lid(c=0x3a4a42): w, d = 0.60, 0.40; p = plain(c, 0.08, 9, 0.5); t = Thing().add(box(w, 0.022, d, 0.006), p, z=d / 2 - 0.01).add(box(w * 0.8, 0.012, d * 0.74, 0.005), p, y=0.02, z=d / 2 - 0.01); return t.add(box(0.09, 0.05, 0.014, 0.004), p, y=-0.025, z=d - 0.008)

def cooler():
    t = Thing(); red = painted(0x421812, 0x2a0f0c, 0.35); w, h, d = 0.66, 0.36, 0.40; t.add(box(w, h, d, 0.02), red); t.add(box(w - 0.09, 0.02, d - 0.09, 0.004), plain(0x15140f), y=h - 0.008); [t.add(box(0.045 if i > 1 else w, 0.022, d if i > 1 else 0.045, 0.004), plain(0x6a6656), x=(0, 0, -1, 1)[i] * (w / 2 - 0.023), z=(-1, 1, 0, 0)[i] * (d / 2 - 0.023), y=h) for i in range(4)]
    for s in (-1, 1): t.add(tube(curve([(s * (w / 2 + 0.004), 0.27, -0.07), (s * (w / 2 + 0.035), 0.255, -0.05), (s * (w / 2 + 0.035), 0.255, 0.05), (s * (w / 2 + 0.004), 0.27, 0.07)], 9), 0.009, 6), ALU)
    t.add(box(w + 0.004, 0.035, d + 0.004, 0.006), plain(0x6a6656, 0.1, 12, 0.3), y=0.235).add(drum(0.018, 0.035, 9, 0.004).placed(pitch=90), plain(0x6a6656), x=-0.22, y=0.05, z=d / 2 - 0.01); return t.add(box(0.05, 0.055, 0.016, 0.003), ALU, y=h - 0.06, z=d / 2 + 0.004)
def cooler_lid(): w, d = 0.67, 0.41; p = plain(0x6a6656, 0.1, 10, 0.35); return Thing().add(box(w, 0.05, d, 0.016), p, z=d / 2).add(box(w * 0.7, 0.012, d * 0.55, 0.005), p, y=0.046, z=d / 2).add(box(w - 0.10, 0.012, d - 0.10, 0.003), plain(0x4a473c), y=-0.010, z=d / 2)

def camp_chair(c=0x3a3d30):
    """Wood and canvas, folded out."""
    t = Thing(); w = wood(0x5a4028, 1, wear=0.6); cv = canvas(c, 3); hw = 0.27
    for s in (-1, 1):
        for a, b in (((s * hw, 0.0, 0.24), (s * hw, 0.44, -0.20)), ((s * (hw - 0.03), 0.0, -0.24), (s * (hw - 0.03), 0.44, 0.22))): t.add(rod(a, b, 0.016, 7), w)
        t.add(rod((s * hw, 0.42, -0.19), (s * hw, 0.90, -0.29), 0.016, 7), w).add(rod((s * hw, 0.42, 0.21), (s * hw, 0.63, 0.20), 0.015, 7), w).add(box(0.052, 0.018, 0.47, 0.006), w, x=s * hw, y=0.625, z=-0.015)
        t.add(rod((s * hw, 0.44, -0.22), (s * hw, 0.44, 0.24), 0.016, 7), w)
    for y, z in ((0.10, 0.185), (0.10, -0.185)): t.add(rod((-hw, y, z), (hw, y, z), 0.012, 6), w)
    seat_ = lambda u, v: ((u - 0.5) * 2 * hw, 0.455 - 0.055 * np.sin(math.pi * u), (v - 0.5) * 0.42 + 0.01); back = lambda u, v: ((u - 0.5) * 2 * hw, 0.62 + 0.27 * v, -0.235 - 0.055 * v - 0.05 * np.sin(math.pi * u))
    for f in (seat_, back): s = sheet(f, 8, 4, 0.010); t.add(s, cv)
    return t

def seat_log(l=1.9, seed=1):
    """Split down the middle and laid flat side up on two short ones, along x."""
    t = Thing(); r = 0.17; a = np.linspace(0, math.pi, 10); prof = [(r * math.cos(k), -r * 0.86 * math.sin(k)) for k in a]; w = wood(0x5c452c, 2, wear=0.5)
    def p(T): return np.where((T.n[:, 1] > 0.7)[:, None], w(T), np.where((np.abs(T.n[:, 2]) > 0.7)[:, None], rgb(0x6a5236) * (0.85 + 0.15 * np.sin(np.hypot(T.q[:, 0], T.q[:, 1]) * 420))[:, None], BARK(T)))
    t.add(cut(prof, l, 0.008).placed(yaw=0), p, y=0.36); t = Thing().put(t, yaw=90)
    for s in (-1, 1): t.add(tube([(s * l * 0.33, 0.10, -0.27), (s * l * 0.33, 0.105, 0.0), (s * l * 0.33, 0.10, 0.27)], [0.105, 0.112, 0.108], 10), BARK)
    return t

def round_log(l, r, seed):
    g = np.random.default_rng(seed); t = Thing(); t.add(tube([(0, 0, -l / 2), (g.normal(0, 0.01), g.normal(0, 0.008), 0), (0, 0, l / 2)], [r * g.uniform(0.96, 1.05), r, r * g.uniform(0.92, 1.02)], 11), BARK); return Thing().put(t, yaw=90)
def reflector():
    """The log wall that throws the fire's heat back at the shelters, along x."""
    t = Thing()
    for i in range(5): t.put(round_log(2.4 - 0.16 * (i % 2), 0.108 - 0.004 * i, i), 0.05 * (i % 2), 0.108 + 0.198 * i, 0, yaw=(1.0 if i % 2 else -0.8))
    for s in (-1, 1):
        for f in (-1, 1): t.add(pole((s * 1.06, -0.02, f * 0.15), (s * 1.08, 1.16, f * 0.155), 0.034, 7 + s * 2 + f), peeled)
        t.add(tube([(s * 1.075, 1.03, -0.20), (s * 1.075, 1.05, 0.0), (s * 1.075, 1.03, 0.20)], 0.012, 5), ROPE, d=0.6)
    return t
def quarter(l, seed):
    g = np.random.default_rng(seed); r = g.uniform(0.085, 0.115); a = np.linspace(0, math.radians(95), 6); prof = [(0, 0)] + [(r * math.cos(k), r * math.sin(k)) for k in a]
    face = split(0x6a4e30); return Thing().add(cut([(x - r * 0.4, y - r * 0.4) for x, y in prof], l, 0.004), lambda T: np.where((np.abs(T.n[:, 2]) > 0.7)[:, None], rgb(0x74593a) * (0.86 + 0.14 * np.sin(np.hypot(T.q[:, 0] + 0.04, T.q[:, 1] + 0.04) * 480))[:, None], np.where((np.hypot(T.q[:, 0] + r * 0.4, T.q[:, 1] + r * 0.4) > r * 0.93)[:, None], BARK(T), face(T))))
def woodstack(w=1.05, rows=4, l=0.42):
    """Split and stacked between two stakes, its ends to z."""
    t = Thing(); g = np.random.default_rng(4); [t.add(tube([(-w / 2 - 0.03, 0.035, z), (w / 2 + 0.03, 0.035, z)], 0.035, 7), BARK) for z in (-0.13, 0.13)]
    for r in range(rows):
        for i in range(8): t.put(quarter(l * g.uniform(0.94, 1.05), r * 20 + i), (i - 3.5) * w / 8.2 + g.normal(0, 0.006), 0.135 + r * 0.135, g.normal(0, 0.012), roll=g.choice([0, 90, 180, 270]) + g.uniform(-12, 12))
    for s in (-1, 1): t.add(pole((s * (w / 2 + 0.035), 0, 0), (s * (w / 2 + 0.05), 0.80, 0), 0.026, s + 3), peeled)
    return t
def stump():
    t = Thing(); a = np.linspace(0, 2 * math.pi, 19)[:-1]; g = np.random.default_rng(6); rr = [0.30 * (1 + 0.05 * math.sin(3 * k + 1) + g.normal(0, 0.012)) for k in a]
    def p(T): r = np.hypot(T.q[:, 0], T.q[:, 1]); top = T.n[:, 2] > 0.7; ring = 0.84 + 0.16 * np.sin(r * 330 + 1.5 * noise(T.q, 12)); hack = step(0.72, 0.8, np.abs(noise(T.q * [1, 9, 0] + 3, 12))); return np.where(top[:, None], rgb(0x74593a) * (ring * (1 - 0.35 * hack))[:, None], rgb(0x33271c) * (1 + 0.5 * noise(T.q * [1, 1, 0.12], 45))[:, None])
    t.add(cut([(r * math.cos(k), r * math.sin(k)) for r, k in zip(rr, a)], 0.46, 0.012).placed(pitch=-90), p, y=0.222)
    for i in range(5): k = a[i * 3 + 1]; t.add(tube([(0.27 * math.cos(k), 0.13, 0.27 * math.sin(k)), (0.36 * math.cos(k), 0.03, 0.36 * math.sin(k)), (0.47 * math.cos(k + 0.1), -0.03, 0.47 * math.sin(k + 0.1))], [0.07, 0.05, 0.02], 6), BARK, d=0.7)
    return t

def fire():
    """Its stones, what's left of the logs, a tripod with the stew still on it, the percolator on the flat stone at its edge."""
    t = Thing(); g = np.random.default_rng(3); R = 0.80
    for i in range(12):
        a = i / 12 * 2 * math.pi + g.normal(0, 0.04); r = g.uniform(0.15, 0.20); s = ball(r, 9, 0.72); k = 1 + 0.16 * noise(s.v * 5 + i * 7, 1.0) + 0.05 * noise(s.v * 14 + i, 1.0); s = smooth(s.v * k[:, None], s.f, 40); inn = np.array([math.sin(a), 0, math.cos(a)])
        t.add(s, lambda T, a=a, i=i: lerp(rgb((0x45423c, 0x3c3a36, 0x4c463c)[i % 3]) * (1 + 0.25 * fbm(T.q + i, 9))[:, None], rgb(0x12100e), 0.8 * step(0.2, 0.9, -(T.n @ np.array([0, 0.0, 1.0])))), x=R * math.sin(a), y=0.05, z=R * math.cos(a), yaw=math.degrees(a))
    t.add(sheet(lambda u, v: (0.70 * u * np.cos(v * 2 * math.pi), 0.055 * (1 - u ** 2) + 0.012 + 0.012 * noise(np.stack([u * np.cos(v * 6.283) * 5, u * 0, u * np.sin(v * 6.283) * 5], -1).reshape(-1, 3), 1.0).reshape(u.shape), -0.70 * u * np.sin(v * 2 * math.pi)), 6, 18), lambda T: lerp(rgb(0x2a2826) * (1 + 0.5 * noise(T.q, 24))[:, None], rgb(0x0c0a09), step(0.1, 0.6, fbm(T.q, 6))))
    for a, l, r in ((0.4, 0.95, 0.060), (2.0, 0.85, 0.055), (3.6, 0.80, 0.058), (5.1, 0.70, 0.05)): c, s = math.cos(a), math.sin(a); t.add(tube([(c * 0.02, 0.17, s * 0.02), (c * l * 0.4, 0.12, s * l * 0.4), (c * l * 0.72, 0.09, s * l * 0.72)], [r * 0.62, r * 0.95, r], 8), lambda T: lerp(rgb(0x0f0d0c) * (1 + 0.8 * step(0.2, 0.6, noise(T.q, 34)))[:, None], rgb(0x33271c), step(0.42, 0.62, np.hypot(T.q[:, 0], T.q[:, 2]))))
    top = 1.42
    for k in range(3): a = k * 2 * math.pi / 3 + 0.3; t.add(pole((math.sin(a) * 1.10, 0, math.cos(a) * 1.10), (-math.sin(a) * 0.10, top + 0.16, -math.cos(a) * 0.10), 0.026, 20 + k), peeled)
    t.add(tube([(0.028 * math.cos(k), top - 0.05 + 0.008 * k, 0.028 * math.sin(k)) for k in np.linspace(0, 16, 26)], 0.012, 4), ROPE, d=0.7)
    for i in range(11): t.add(tube([(0.011 * math.cos(q), 0.018 * math.sin(q), 0) for q in np.linspace(0, 2 * math.pi, 7)[:-1]], 0.0035, 4, closed=True), metal(0x1b1b1b), y=top - 0.10 - i * 0.052, yaw=90 * (i % 2), d=0.6)
    t.add(tube(curve([(-0.155, 0.62, 0), (-0.13, 0.74, 0), (0, 0.80, 0), (0.13, 0.74, 0), (0.155, 0.62, 0)], 11), 0.006, 5), metal(0x1b1b1b)); t.put(pot(0.155, 0.20, 0x15171a, lid=False), y=0.44); t.add(drum(0.146, 0.010, 14, 0), plain(0x2e1a0e, 0.5, 40), y=0.594).add(rod((0.02, 0.57, 0.03), (0.13, 0.80, 0.09), 0.009, 6), wood(0x6a4e30, 1))
    t.add(pillow(0.36, 0.13, 0.28, 0.6, 9, 5), plain(0x45423c, 0.2, 9), x=0.98, z=-0.42, yaw=20); t.put(percolator(), 0.99, 0.125, -0.42, yaw=130); return t

def kitchen():
    """A folding table: the stove with its pan, plates, mugs, the lantern, a water can under its own tap."""
    t = Thing(); w, d, h = 1.15, 0.60, 0.72; top = wood(0x5c4a34, 0, 0.10, wear=0.6); t.add(box(w, 0.024, d, 0.006), top, y=h - 0.024, d=1.4); t.add(box(w - 0.02, 0.03, 0.014, 0.003), ALU, y=h - 0.052, z=d / 2 - 0.01).add(box(w - 0.02, 0.03, 0.014, 0.003), ALU, y=h - 0.052, z=-d / 2 + 0.01)
    for s in (-1, 1): t.add(rod((s * 0.48, 0, 0.26), (s * 0.48, h - 0.03, -0.24), 0.013, 7), ALU).add(rod((s * 0.455, 0, -0.26), (s * 0.455, h - 0.03, 0.24), 0.013, 7), ALU)
    t.add(rod((-0.48, 0.10, 0.19), (0.48, 0.10, 0.19), 0.010, 6), ALU)
    g = painted(0x24382c, 0x3a3a34, 0.6); black = plain(0x0c0c0c); t.add(box(0.52, 0.095, 0.30, 0.008), g, x=-0.22, y=h, z=-0.02).add(box(0.52, 0.30, 0.012, 0.004), g, x=-0.22, y=h + 0.085, z=-0.175, pitch=-8).add(box(0.46, 0.006, 0.25, 0), black, x=-0.22, y=h + 0.093, z=-0.02)
    for sx in (-0.34, -0.10): t.add(drum(0.045, 0.012, 14, 0.002), metal(0x5a5a54), x=sx, y=h + 0.097, z=-0.02)
    for x in np.linspace(-0.44, 0.0, 9): t.add(rod((x, h + 0.120, -0.135), (x, h + 0.120, 0.095), 0.0035, 4), metal(0x4a4a46), d=0.6)
    for z in (-0.135, 0.095): t.add(rod((-0.45, h + 0.120, z), (0.01, h + 0.120, z), 0.0045, 4), metal(0x4a4a46), d=0.6)
    for sx in (-0.34, -0.10): t.add(drum(0.017, 0.02, 10, 0.003).placed(pitch=90), black, x=sx, y=h + 0.05, z=0.128)
    t.add(drum(0.052, 0.20, 14, 0.02).placed(roll=90), painted(0x33150f, 0x3a3a34, 0.4), x=-0.50, y=h + 0.058, z=0.02); t.put(pan(0.125), -0.335, h + 0.124, -0.02, yaw=-155)
    for i in range(4): t.put(plate(0x6e6a5a, 0.12, 0x34465a), 0.20, h + 0.013 * i, 0.12)
    t.put(mug(0x6e6a5a, band=0x34465a), 0.38, h, 0.17, yaw=40).put(mug(0x33465a), 0.33, h, 0.02, yaw=200).put(lantern(lit=False, c=0x34140f), 0.46, h, -0.13, yaw=25); return t
def water_can(c=0x4a5a52):
    t = Thing(); p = plain(c, 0.1, 8, 0.4); t.add(pillow(0.30, 0.36, 0.26, 0.28, 16, 8), p).add(tube(curve([(-0.09, 0.33, 0), (-0.07, 0.42, 0), (0.05, 0.42, 0), (0.07, 0.34, 0)], 9), 0.016, 7), p).add(drum(0.032, 0.035, 12, 0.004), plain(0x15160f), x=0.10, y=0.335); return t.add(drum(0.020, 0.045, 10, 0.004).placed(pitch=90), plain(0x5a1c14), y=0.055, z=0.11)
def bucket():
    m = metal(0x4c4e4c, 0.12, wear=0.4); t = Thing(); t.add(lathe([(0, 0), (0.115, 0), (0.12, 0.006), (0.158, 0.27), (0.165, 0.275), (0.160, 0.282), (0.152, 0.272), (0.142, 0.20), (0, 0.20)], 18), lambda T: np.where(((T.q[:, 1] > 0.199) & (T.q[:, 1] < 0.201) & (T.n[:, 1] > 0.9))[:, None], rgb(0x14191a), m(T))); [t.add(tube([(r * math.cos(k), y, r * math.sin(k)) for k in np.linspace(0, 2 * math.pi, 19)[:-1]], 0.0045, 4, closed=True), m, d=0.6) for r, y in ((0.134, 0.09), (0.148, 0.19))]
    return t.add(tube(curve([(-0.160, 0.26, 0), (-0.165, 0.20, 0.10), (0, 0.13, 0.185), (0.165, 0.20, 0.10), (0.160, 0.26, 0)], 13), 0.0045, 4), m, d=0.6)

def guitar():
    """Its back on z 0, the neck up."""
    t = Thing(); a = np.linspace(0, 2 * math.pi, 41)[:-1]; out = []
    for k in a: y = math.cos(k); w = 0.195 * math.sin(math.acos(np.clip(y, -1, 1))) ** 0.62 * (1 - 0.22 * math.exp(-((y - 0.18) / 0.26) ** 2)) * (1 - 0.13 * (y > 0) * y); out.append((w * (1 if math.sin(k) >= 0 else -1), 0.245 + 0.245 * -y))
    top = wood(0x7a5428, 1, wear=0.2); side = wood(0x3a2214, 1)
    def p(T): q = np.hypot(T.q[:, 0], T.q[:, 1] - 0.315); o = np.where((T.n[:, 2] > 0.7)[:, None], top(T), side(T)); o = np.where((np.abs(q - 0.062) < 0.006)[:, None], rgb(0x1c120a), o); e = step(0.010, 0.004, T.edge); return lerp(np.where((q < 0.050)[:, None] & (T.n[:, 2] > 0.7)[:, None], 0.02, o), rgb(0x8a7a5a), 0.7 * e * (T.n[:, 2] > 0.7))
    t.add(cut(out, 0.10, 0.005), p, z=0.05, d=1.4).add(box(0.115, 0.022, 0.012, 0.003), side, y=0.125, z=0.105); t.add(cut([(-0.026, 0.40), (0.026, 0.40), (0.022, 0.86), (-0.022, 0.86)], 0.024, 0.005), lambda T: np.where((T.n[:, 2] > 0.6)[:, None], np.where((np.abs(np.mod(T.q[:, 1] / 0.034, 1) - 0.5) < 0.05)[:, None], rgb(0x7a7a70), rgb(0x1a110a)), side(T)), z=0.100, d=1.4)
    t.add(cut([(-0.022, 0.855), (0.022, 0.855), (0.036, 0.90), (0.030, 1.02), (-0.030, 1.02), (-0.036, 0.90)], 0.016, 0.003), side, z=0.094, pitch=0); [t.add(rod((s * 0.03, 0.90 + 0.04 * k, 0.092), (s * 0.056, 0.90 + 0.04 * k, 0.092), 0.006, 6), metal(NICKEL), d=0.7) for s in (-1, 1) for k in range(3)]
    for k in range(6): x = (k - 2.5) * 0.0075; t.add(rod((x * 1.4, 0.13, 0.119), (x, 0.862, 0.117), 0.0011, 3), metal(0x8a8a80), d=0.5)
    return t

def shirt(c, kind='plaid', c2=0x2a2622):
    """Hung by its tail, cuffs down: its top edge on y 0."""
    out = [(-0.24, 0), (0.24, 0), (0.25, -0.42), (0.30, -0.46), (0.36, -0.86), (0.27, -0.88), (0.225, -0.60), (0.10, -0.70), (0.06, -0.655), (-0.06, -0.655), (-0.10, -0.70), (-0.225, -0.60), (-0.27, -0.88), (-0.36, -0.86), (-0.30, -0.46), (-0.25, -0.42)]
    s = cut(out, 0.016, 0.004); s.v[:, 2] += 0.022 * np.sin(s.v[:, 0] * 19 + s.v[:, 1] * 3); return Thing().add(s, cloth(c, kind, c2, 0.075))
def washing(l):
    """A line between two forked poles, along x: a towel, two shirts, two pairs of socks."""
    t = Thing(); top = 1.72; y = lambda x: top - 0.13 * (1 - (2 * x / l) ** 2)
    for s in (-1, 1): t.add(pole((s * l / 2, 0, 0), (s * l / 2, top + 0.02, 0), 0.036, 40 + s), peeled).add(pole((s * l / 2, top - 0.02, 0), (s * l / 2, top + 0.20, 0.09), 0.024, 1), peeled).add(pole((s * l / 2, top - 0.02, 0), (s * l / 2, top + 0.20, -0.09), 0.024, 2), peeled).add(cord([(s * l / 2, top + 0.02, 0), (s * (l / 2 + 0.75), 0.04, 0.05)]), ROPE, d=0.5).add(rod((s * (l / 2 + 0.74), 0.12, 0.05), (s * (l / 2 + 0.80), -0.02, 0.05), 0.012, 5), peeled, d=0.6)
    t.add(cord([(x, y(x), 0) for x in np.linspace(-l / 2, l / 2, 13)], 0.0055), ROPE, d=0.6); peg = wood(0x7a6040, 1)
    def hang(thing, x, w): t.put(thing, x, y(x) - 0.004, 0); [t.add(box(0.014, 0.075, 0.018, 0.003), peg, x=x + s * w, y=y(x) - 0.05, z=0) for s in (-1, 1)]
    hang(Thing().add(sheet(lambda u, v: ((u - 0.5) * 0.56, -0.80 * v, 0.018 * np.sin(u * 14) * (0.3 + v)), 10, 6, 0.012), cloth(0x5a5a4a, 'stripe', 0x34465a, 0.11, uv=(0, 1))), -1.02, 0.22); hang(shirt(0x5a241c), -0.18, 0.19); hang(shirt(0x34423a, 'plain'), 0.70, 0.19)
    sock = [(-0.045, 0), (0.045, 0), (0.045, -0.22), (0.075, -0.27), (0.13, -0.295), (0.13, -0.345), (0.05, -0.355), (-0.035, -0.31), (-0.045, -0.24)]
    for i, x in enumerate((1.20, 1.33)): t.add(cut(sock, 0.022, 0.007), cloth(0x5a564a, 'knit'), x=x, y=y(x) - 0.004, yaw=25 * (i - 0.5), d=1.2).add(box(0.014, 0.07, 0.018, 0.003), peg, x=x, y=y(x) - 0.045)
    return t

def snag():
    """A dead tree with its top gone, stubs of its branches, and her mark cut through the bark at head height, to +z."""
    t = Thing(); g = np.random.default_rng(12); P = [(0.0, -0.1, 0), (0.02, 0.35, 0), (0.0, 1.4, 0.01), (-0.04, 2.8, 0.03), (0.02, 4.1, 0.0)]; R = [0.42, 0.315, 0.275, 0.235, 0.20]
    def p(T):
        x, y = T.q[:, 0], T.q[:, 1]; o = rgb(0x2f261d) * (1 + 0.55 * noise(T.q * [1, 0.10, 1], 34) + 0.2 * fbm(T.q, 3))[:, None]; bare_ = step(0.15, 0.45, fbm(T.q * [1, 0.35, 1] + 5, 2.0)) * step(1.9, 2.9, y); o = lerp(o, rgb(0x5a5044) * (1 + 0.2 * noise(T.q * [1, 0.08, 1], 60))[:, None], bare_)
        u, v = x, y - 1.72; line = lambda ax, ay, bx, by, w: step(w, w * 0.45, np.hypot(*(np.stack([u, v], 0) - np.array([[ax], [ay]]) - np.clip(((u - ax) * (bx - ax) + (v - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1) * np.array([[bx - ax], [by - ay]]))) + 0.007 * noise(T.q, 45))
        m = np.maximum.reduce([line(-0.17, 0.33, 0.16, -0.34, 0.034), line(0.17, 0.31, -0.15, -0.35, 0.034), line(-0.20, 0.0, 0.20, 0.03, 0.020)]) * (T.w[:, 2] > 0.05); return lerp(o, rgb(0x7a6242) * (1 + 0.3 * noise(T.q * [1, 0.1, 1], 70))[:, None], m)
    t.add(tube(curve(P, 14), np.interp(np.linspace(0, 1, 14), np.linspace(0, 1, 5), R), 16, ends=True), p, d=1.2)
    for i in range(9): a = i * 2 * math.pi / 9; h = g.uniform(0.15, 0.85); t.add(rod((0.02 + 0.13 * math.cos(a), 4.0, 0.13 * math.sin(a)), (0.02 + 0.15 * math.cos(a + 0.1), 4.12 + h, 0.15 * math.sin(a + 0.1)), 0.085, 5, 0.006), split(0x4a3b28), d=0.6)  # where it broke
    for y, a, l in ((2.35, 0.6, 0.55), (2.9, 3.4, 0.8), (3.3, 2.0, 0.45), (3.6, 5.0, 0.62)): t.add(tube([(0.2 * math.cos(a), y, 0.2 * math.sin(a)), ((0.2 + l * 0.6) * math.cos(a), y + 0.06, (0.2 + l * 0.6) * math.sin(a)), ((0.2 + l) * math.cos(a + 0.15), y + 0.16, (0.2 + l) * math.sin(a + 0.15))], [0.055, 0.035, 0.012], 6), BARK, d=0.6)
    for i in range(6): a = i * math.pi / 3 + 0.3; t.add(tube([(0.28 * math.cos(a), 0.22, 0.28 * math.sin(a)), (0.45 * math.cos(a), 0.05, 0.45 * math.sin(a)), (0.75 * math.cos(a + 0.2), -0.05, 0.75 * math.sin(a + 0.2))], [0.10, 0.075, 0.03], 7), BARK, d=0.7)
    return t

FIRE = (0, 1.5)
def make(out=None):
    OFF = {'snag': (14, 0, 0), 'cooler': (14, 0, 3), 'coolerLid': (14, 0.376, 5), 'tote': (14, 0, 7), 'toteLid': (14, 0.3, 9), 'pack': (14, 0, 11), 'packLid': (14, 0.3, 13)}  # (each about its own foot or its hinge)
    R = Room('camp', 2048, eyes((-9, 9, -8, 11), step=2.6) + eyes((-2.6, 2.6, -1.2, 4.6), step=1.3) + [(14 + a, h, z + b) for z in (0, 3, 5, 7, 9, 11, 13) for a, b in ((-1.0, 0.8), (1.0, 0.8), (0, 1.1), (0, -1.0), (-1, -0.8), (1, -0.8)) for h in (0.5, 1.6, -0.4 if z in (5, 9, 13) else 1.0)],
             {'pivots': {k: [float(a) for a in v] for k, v in OFF.items()}, 'ghosts': ['before', 'after', *OFF]}); R.block(flat(-12, 18, -12, 16, 0.0))
    def at_(t, x, z, yaw=0, y=0.0, group='room', **k): R.add(t, -x, y, z, yaw=-yaw, group=group, **k)
    # the fire, the wall behind it, the wood beside that, the seats round it
    at_(fire(), *FIRE); at_(reflector(), 0, 0.15); at_(woodstack(), -1.98, 0.05, 0); at_(bucket(), 1.55, 0.05, 40)
    at_(seat_log(), 1.72, 2.50, 60); at_(seat_log(1.85, 2), -2.02, 2.66, -60)
    at_(Thing().put(mug(0x33465a), 0.55, 0.362, 0.02, yaw=30).put(plate(0x6e6a5a, 0.12, 0x34465a, supper(2)), 0.12, 0.362, 0.0).put(cutlery(), 0.13, 0.385, -0.07, yaw=70).put(throw(0.5, 0.36, 0.26), -0.62, 0.355, 0.0), 1.72, 2.50, 60)
    at_(Thing().put(plate(0x6e6a5a, 0.12, 0x34465a, supper(5)), 0.30, 0.362, 0.0).put(cutlery(), 0.29, 0.385, -0.06, yaw=110).put(mug(0x6e6a5a, band=0x34465a), -0.02, 0.362, 0.03, yaw=80), -2.02, 2.66, -60); at_(guitar(), -1.66, 3.68, 143, y=0.02, pitch=-17)
    at_(camp_chair(), -2.05, 0.98, 76)
    at_(camp_chair(0x33392e), 1.93, 0.80, -70, group='before'); at_(Thing().put(camp_chair(0x33392e), 0, 0.245, 0.0, pitch=-93), 2.32, 0.62, -78, group='after'); at_(Thing().put(mug(0x4a2a20), 0, 0.041, 0, roll=88), 1.62, 0.42, 25, group='after'); at_(mug(0x4a2a20), 1.55, 0.55, 25, group='before')
    # the three shelters
    at_(shelter(OLIVE, 1), 3.12, 3.3, 60); at_(shelter(DRAB, 2), -3.12, 3.3, -60); at_(shelter(KHAKI, 3, cover=False), 0, 5.1)
    at_(shelter(KHAKI, 3, frame=False), 0, 5.1, group='before'); at_(shelter(KHAKI, 3, torn=True, frame=False), 0, 5.1, group='after')
    def bed(x, z, yaw, c, liner, dz, head=1, group='room', **k): at_(Thing().put(bag(c, liner, seed=int(dz * 10) + 7, **k), -0.05 * head, 0.10, dz, yaw=90 * head + 2).put(rolled(0x3a3a34 if dz > 0 else 0x4a2c22, 0.38), 0.80 * head, 0.12, dz + 0.02, yaw=84), x, z, yaw, group=group)
    bed(3.12, 3.3, 60, 0x4a241a, 0x5a4a34, 0.12, -1); at_(Thing().put(boot_pair(0x3a2a1c, seed=2), 0.20, 0.02, -0.80, yaw=188).put(rucksack(0x3c4030), 0.98, 0.03, -0.42, yaw=200), 3.12, 3.3, 60)
    bed(-3.12, 3.3, -60, 0x27344a, 0x4a4438, 0.12, 1); at_(Thing().put(boot_pair(0x2c2620, seed=5), -0.15, 0.02, -0.80, yaw=172).put(rucksack(0x4a2f20, roll_=0x3a3c2c), -0.98, 0.03, -0.42, yaw=165), -3.12, 3.3, -60)
    bed(0, 5.1, 0, 0x35402c, 0x5a4a34, -0.42, 1); bed(0, 5.1, 0, 0x4a3c22, 0x4a2c22, 0.32, 1, group='before')
    at_(Thing().put(bag(0x4a3c22, 0x4a2c22, seed=9, twist=0.10), 0, 0.005, 0, yaw=14), 0.42, 6.55, 0, group='after'); at_(rolled(0x3a3a34, 0.38), -0.80, 5.42, 84, y=0.12, group='after')
    # the kitchen, off to the right by itself; the chopping block; the washing
    at_(kitchen(), 4.75, -0.35, -72); at_(water_can(), 4.35, -1.25, -60); at_(stump(), -3.75, -0.55, 20); g = np.random.default_rng(8)
    for i in range(7): a = g.uniform(-1.9, 1.2); r = g.uniform(0.48, 0.85); at_(quarter(g.uniform(0.36, 0.42), 90 + i), -3.75 + r * math.cos(a), -0.55 + r * math.sin(a), g.uniform(0, 180), y=0.045)
    for i in range(30): a = g.uniform(0, 6.28); r = abs(g.normal(0.35, 0.30)) + 0.28; at_(Thing().add(box(g.uniform(0.03, 0.07), 0.008, g.uniform(0.015, 0.03), 0), split(0x7a5c3a), d=0.5), -3.75 + r * math.cos(a), -0.55 + r * math.sin(a), g.uniform(0, 180), y=0.002)
    at_(washing(3.5), -6.75, 4.6, 48)
    for k, th in (('snag', snag()), ('cooler', cooler()), ('coolerLid', cooler_lid()), ('tote', tote()), ('toteLid', tote_lid()), ('pack', rucksack(0x4a3a28, lid=False, roll_=None)), ('packLid', rucklid(0x4a3a28))): R.add(th, *OFF[k], group=k)
    R.bake(out)
if __name__ == '__main__': make(next((a for a in sys.argv[1:] if '/' in a), None))
