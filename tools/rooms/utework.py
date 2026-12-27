"""What the soldiers were doing to the ute at the outpost when they died (Dec 27; docs/PART_ONE_MACHINES_PLAN.md): welding plate on it and feeding its gun.
In the ute's own frame: x its right, z behind its middle, the ground at y 0; the ute itself only casts its shade. Its driver's side and the way out ahead are clear.
Run: python3 utework.py [outdir/] (half a minute)"""
import sys
from kit import *
from paint import *
from paint import step, noise, fbm
from pieces import *
OLIVE, STEEL, BRASS = 0x33391f, 0x3c3e3e, 0x6e5426

def cylinder(h, r, c):
    """A gas bottle: its shoulder, its valve and the wheel on that."""
    t = Thing(); p = painted(c, 0x4a4844, 0.6, scuff=0.4); t.add(lathe([(0, 0.0), (r * 0.94, 0.0), (r, 0.03), (r, h - r * 1.1), (r * 0.86, h - r * 0.5), (r * 0.42, h - 0.02), (0.030, h), (0.030, h + 0.05), (0, h + 0.05)], 16), p)
    m = metal(0x5a4a26, wear=0.5); t.add(rod((0, h + 0.04, 0), (0, h + 0.13, 0), 0.016, 8), m); t.add(drum(0.034, 0.014, 10), metal(0x4a2018), y=h + 0.125); t.add(rod((0, h + 0.075, 0), (0, h + 0.075, 0.11), 0.013, 6), m)
    for y, z in ((h + 0.12, 0.085), (h + 0.075, 0.14)):  # its two gauges
        t.add(drum(0.031, 0.022, 12), m, y=y, z=z, pitch=90); t.add(drum(0.026, 0.002, 12), plain(0x7c7a6c, 0.1), y=y, z=z + 0.023, pitch=90)
    return t
def trolley():
    """The welder's two bottles, chained on their barrow; the hoses run off to the torch."""
    t = Thing(); f = metal(0x2c3034, rust=0.35); g = plain(0x15140f, 0.1)
    for x in (-0.20, 0.20): t.add(tube(curve([(x, 0.05, 0.20), (x, 0.08, -0.17), (x, 0.7, -0.19), (x * 0.9, 1.18, -0.30)], 12), 0.017, 7), f)
    t.add(rod((-0.18, 1.18, -0.30), (0.18, 1.18, -0.30), 0.017, 7), f); t.add(rod((-0.30, 0.15, -0.18), (0.30, 0.15, -0.18), 0.014, 7), f); t.add(box(0.50, 0.016, 0.40, 0.003), f, y=0.05, z=0.02)
    for x in (-0.31, 0.31): t.add(lathe([(0.05, -0.02), (0.125, -0.022), (0.150, -0.008), (0.150, 0.008), (0.125, 0.022), (0.05, 0.02)], 18), g, x=x, y=0.15, z=-0.18, roll=90); t.add(drum(0.075, 0.03, 12), f, x=x + 0.015, y=0.15, z=-0.18, roll=90)
    t.put(cylinder(1.28, 0.112, 0x1c2a20), -0.125, 0.06, 0.03); t.put(cylinder(0.96, 0.135, 0x4a1a14), 0.145, 0.06, 0.03)
    ch = curve([(-0.24, 0.72, -0.10), (-0.24, 0.70, 0.13), (0.0, 0.67, 0.175), (0.28, 0.70, 0.17), (0.29, 0.72, -0.10)], 26)
    for a, b in zip(ch[:-1], ch[1:]): t.add(rod(a, b, 0.008, 4), metal(0x4a4844), d=0.4)
    return t
def hoses():
    """The pair of them, looped over the ground from the bottles to the torch where he dropped it."""
    t = Thing(); P = np.array([(0, 0.95, 0.20), (0.02, 0.45, 0.42), (0.12, 0.02, 0.62), (0.55, 0.018, 0.95), (1.0, 0.018, 0.55), (0.72, 0.03, 0.18), (0.45, 0.02, 0.55), (0.9, 0.018, 1.05), (1.45, 0.02, 0.85)])
    for k, c in ((0, 0x4a1512), (1, 0x16281a)): t.add(tube(curve([tuple(p + [0.026 * k, 0.004 * k + (0.35 * k if i == -1 else 0), 0.026 * k]) for i, p in enumerate(P)], 60), 0.0105, 6), plain(c, 0.12))
    e = P[-1]; b = metal(BRASS, wear=0.6); t.add(rod(e + [0.0, 0.01, 0.01], e + [0.26, 0.022, -0.05], 0.016, 8), b); t.add(tube(curve([tuple(e + [0.26, 0.022, -0.05]), tuple(e + [0.42, 0.03, -0.09]), tuple(e + [0.50, 0.012, -0.11])], 8), np.linspace(0.009, 0.006, 8), 6), b)
    t.add(rod(e + [0.05, 0.03, 0.0], e + [0.05, 0.055, 0.0], 0.012, 6), b); return t
def mask():
    """His welding mask, on its back."""
    def f(u, v): a = (u - 0.5) * 2.7; r = 0.145 + 0.02 * np.cos(v * 3); return r * np.sin(a), (v - 0.5) * 0.31, r * np.cos(a) - 0.02
    t = Thing(); t.add(sheet(f, 14, 6, 0.006), painted(0x20221f, 0x4a4844, 0.5)); t.add(box(0.125, 0.065, 0.02, 0.004), metal(0x35373a), y=0.055, z=0.135); t.add(box(0.105, 0.045, 0.004, 0.001), glass(0x0c1a12, 0.6), y=0.055, z=0.147); return t

def burnt(c, hot=0.05):
    """Mill plate: blue-grey, brown where it's sat out, its cut edges scorched."""
    m = metal(c, rust=0.42, wear=0.5)
    def f(T): o = m(T); e = step(hot, 0.004, T.edge + 0.012 * noise(T.q + T.seed, 9)); return lerp(lerp(o, rgb(0x2a2430) * (1 + 0.3 * noise(T.q, 30))[:, None], 0.7 * e), rgb(0x5a3018), 0.5 * step(0.55, 0.85, e))
    return f
def windscreen():
    """The plate for its windscreen: a slot cut to see out of."""
    w, h = 1.30, 0.62; o = [(-w / 2, 0), (w / 2, 0), (w / 2 - 0.10, h), (-w / 2 + 0.10, h)]; t = Thing(); p = burnt(0x45484a); s = 0.40; b = 0.30
    # (four strips round the slot)
    t.add(cut([(-w / 2, 0), (w / 2, 0), (w / 2 - 0.048, b), (-w / 2 + 0.048, b)], 0.012, 0.002), p); t.add(cut([(-w / 2 + 0.066, s), (w / 2 - 0.066, s), (w / 2 - 0.10, h), (-w / 2 + 0.10, h)], 0.012, 0.002), p)
    t.add(cut([(-w / 2 + 0.048, b), (-w / 2 + 0.20, b), (-w / 2 + 0.20, s), (-w / 2 + 0.064, s)], 0.012, 0.0), p); t.add(cut([(w / 2 - 0.20, b), (w / 2 - 0.048, b), (w / 2 - 0.064, s), (w / 2 - 0.20, s)], 0.012, 0.0), p); return t
def oil_drum(c=0x2c3a3c):
    r = 0.288; prof = [(0, 0), (r, 0), (r + 0.008, 0.012), (r, 0.03)]
    for y in (0.29, 0.59): prof += [(r, y - 0.025), (r + 0.012, y), (r, y + 0.025)]
    prof += [(r, 0.85), (r + 0.008, 0.868), (r, 0.88), (r - 0.012, 0.88), (r - 0.014, 0.862), (0, 0.862)]; t = Thing(); t.add(lathe(prof, 24), painted(c, 0x4a2a18, 0.8, scuff=0.5)); t.add(drum(0.032, 0.014, 10), metal(0x5a5a54), x=0.18, y=0.862); return t
def trestle():
    t = Thing(); w = wood(0x6a5030, 0, wear=0.5, scuff=0.4); t.add(box(0.95, 0.09, 0.055, 0.004), w, y=0.68)
    for x in (-0.38, 0.38):
        for s in (-1, 1): t.add(rod((x, 0.66, 0.03 * s), (x + 0.06 * np.sign(x), 0.0, 0.27 * s), 0.024, 4), wood(0x64492c, 1))
        t.add(box(0.045, 0.02, 0.36, 0.002), w, x=x + 0.03 * np.sign(x), y=0.30)
    return t
def hammer(): return Thing().add(rod((0, 0.02, 0), (0.30, 0.02, 0), 0.013, 6), wood(0x6a5030)).add(box(0.032, 0.036, 0.125, 0.004), metal(0x3a3c3e, wear=0.6), x=0.30, y=0.002)
def chalked(T): o = burnt(0x45484a)(T); l = step(0.006, 0.002, np.abs(np.abs(T.q[:, 0]) - 0.36)) + step(0.006, 0.002, np.abs(T.q[:, 2] - 0.06)) * (np.abs(T.q[:, 0]) < 0.40); return lerp(o, rgb(0x8a8878), np.clip(l, 0, 1) * (0.55 + 0.3 * noise(T.q, 60)))

def ammo_can(open_=False, seed=1):
    """A steel ammunition can, its lid on or thrown back."""
    w, h, d = 0.155, 0.185, 0.285; t = Thing(); p = painted(OLIVE, 0x4c4a40, 0.6, scuff=0.3); y = plain(0x7a6a2a, 0.1); lid = Thing().add(box(w + 0.01, 0.026, d + 0.01, 0.004), p, z=-(d + 0.01) / 2 + 0.005); lid.add(tube(curve([(0, 0.03, -d * 0.72), (0, 0.055, -d * 0.6), (0, 0.055, -d * 0.4), (0, 0.03, -d * 0.28)], 9), 0.006, 5), metal(0x3a3c36))
    if open_:
        for x in (-1, 1): t.add(box(0.008, h, d, 0.002), p, x=x * (w / 2 - 0.004))
        for z in (-1, 1): t.add(box(w, h, 0.008, 0.002), p, z=z * (d / 2 - 0.004))
        t.add(box(w - 0.01, 0.02, d - 0.01, 0), p); t.put(lid, 0, h, d / 2, pitch=-112)
    else: t.add(box(w, h, d, 0.006), p); t.put(lid, 0, h, d / 2)
    for s in (-1, 1):
        t.add(box(0.002, 0.018, 0.17, 0), y, x=s * (w / 2 + 0.0008), y=0.115); t.add(box(0.002, 0.012, 0.11, 0), y, x=s * (w / 2 + 0.0008), y=0.082)
    return t
def belt(pts, n):
    """Rounds in their links, along pts."""
    t = Thing(); P = np.array(curve(pts, n)); D = np.gradient(P, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True); c = metal(BRASS, wear=0.7); tip = metal(0x5a3422, wear=0.4); link = metal(0x25272a)
    for i, (p, d) in enumerate(zip(P, D)):
        s = np.cross(d, [0, 1, 0]); s = s / np.linalg.norm(s) if np.linalg.norm(s) > 0.15 else np.array([0, 0, 1.0]); j = 0.004 * math.sin(i * 2.4)
        t.add(rod(p - s * (0.058 - j), p + s * (0.030 + j), 0.0098, 6), c, d=0.5); t.add(rod(p + s * (0.030 + j), p + s * (0.066 + j), 0.0062, 5, 0.0015), tip, d=0.5)
        if i % 2 == 0: t.add(box(0.016, 0.004, 0.022, 0), link, *(p + [0, 0.009, 0]), d=0.4)
    return t
def ammo():
    """Where they were filling the gun's belts: the cans, one open, a belt run out of it over a groundsheet and up to the tray."""
    t = Thing(); t.add(sheet(lambda u, v: ((u - 0.5) * 1.5, 0.012 + 0.016 * np.abs(np.sin(u * 9 + v * 4)) * np.sin(v * 3.1), (v - 0.5) * 1.1), 16, 12, 0.006), cloth(0x2c3222, 'plain', folds=0.2))
    t.put(ammo_can(), -0.52, 0.02, -0.28, yaw=8).put(ammo_can(), -0.34, 0.02, -0.30, yaw=-4).put(ammo_can(), -0.43, 0.232, -0.29, yaw=16).put(ammo_can(True), -0.40, 0.02, 0.18, yaw=80)
    t.put(belt([(-0.38, 0.13, 0.19), (-0.30, 0.23, 0.21), (-0.16, 0.14, 0.22), (-0.06, 0.04, 0.20), (0.14, 0.036, 0.08), (0.36, 0.036, 0.16), (0.44, 0.036, 0.34), (0.26, 0.036, 0.42), (0.04, 0.036, 0.36)], 58)); g = np.random.default_rng(4)
    for i in range(16): a = g.uniform(0, 6.28); p = np.array([0.42 + g.normal(0, 0.12), 0.036, -0.22 + g.normal(0, 0.10)]); d = np.array([math.cos(a), 0, math.sin(a)]) ; t.add(rod(p, p + d * 0.088, 0.0098, 6), metal(BRASS, wear=0.7), d=0.5); t.add(rod(p + d * 0.088, p + d * 0.124, 0.0062, 5, 0.0015), metal(0x5a3422), d=0.5)
    return t
def toolbox():
    t = Thing(); p = painted(0x4a1a14, 0x5a5850, 0.8, scuff=0.4); w, h, d = 0.50, 0.17, 0.22
    for z in (-1, 1): t.add(box(w, h, 0.008, 0.002), p, z=z * d / 2)
    for x in (-1, 1): t.add(box(0.008, h, d, 0.002), p, x=x * w / 2)
    t.add(box(w, 0.01, d, 0), p, y=0.005)
    for s in (-1, 1): t.put(Thing().add(box(w, 0.055, d * 0.55, 0.004), p, z=s * d * 0.28), 0, h + 0.045, s * d * 0.62, pitch=s * 34)
    st = metal(0x5c5e60, wear=0.6)
    for i, (x, z, a, l) in enumerate(((-0.15, 0.02, 4, 0.24), (-0.02, -0.04, -7, 0.28), (0.08, 0.05, 10, 0.2))): t.put(spanner(l), x, h - 0.02 + 0.01 * i, z, yaw=a)
    return t
def spanner(l):
    a = math.radians
    def ring(x, r, open_): return [(x + r * math.cos(a(d)), r * math.sin(a(d))) for d in range(-140 if not open_ else -140, 141, 20)]
    st = metal(0x62646a, wear=0.7); t = Thing(); t.add(box(l, 0.007, 0.016, 0.002), st)
    for s in (-1, 1): t.add(cut([(0.024 * math.cos(a(d)), 0.024 * math.sin(a(d))) for d in range(35, 326, 29)] + [(0.004, -0.008), (0.004, 0.008)], 0.009, 0.002), st, x=s * (l / 2 + 0.014), y=0.0035, pitch=-90, yaw=0 if s > 0 else 180)
    return t
def spanners():
    """Laid out on a rag, one of them gone from its place."""
    t = Thing(); t.add(sheet(lambda u, v: ((u - 0.5) * 0.62, 0.008 + 0.010 * np.abs(np.sin(u * 7 + v * 3)), (v - 0.5) * 0.42), 12, 8, 0.004), cloth(0x4a3a30, 'plain', folds=0.3))
    for i, l in enumerate((0.15, 0.18, 0.21, None, 0.27)):
        if l: t.put(spanner(l), -0.22 + 0.10 * i, 0.022, 0.0, yaw=88 + 3 * math.sin(i * 3))
    return t

def make(out=None):
    R = Room('utework', 1024, info={'cull': False}); R.block(flat(-7, 7, -7, 7, 0.0)); R.block(box(1.9, 1.1, 5.4), y=0.45)
    # off its left side, the plate-work: the bottles, what he was welding, the plates still to go on
    R.add(trolley(), -3.35, 0, 0.35, yaw=70); R.add(hoses(), -3.35, 0, 0.35, yaw=52); R.add(mask(), -1.95, 0.07, 1.62, pitch=-78, yaw=24)
    R.add(oil_drum(), -3.05, 0, -1.75); R.add(windscreen(), -2.58, 0.004, -1.72, yaw=98, pitch=-20); R.add(Thing().add(box(0.95, 0.78, 0.012, 0.002), burnt(0x3e4244)), -2.42, 0.004, -1.60, yaw=92, pitch=-26)
    R.add(trestle(), -3.55, 0, 2.05, yaw=8); R.add(trestle(), -3.50, 0, 2.88, yaw=-3); R.add(Thing().add(box(1.05, 0.012, 1.15, 0.002), chalked), -3.52, 0.772, 2.46, yaw=4); R.add(hammer(), -3.75, 0.784, 2.30, yaw=35)
    # behind it, the gun's rounds
    R.add(ammo(), -0.55, 0, 3.75, yaw=-12)
    # by the near back wheel, where somebody was under it
    R.add(toolbox(), 1.62, 0, 1.75, yaw=62); R.add(spanners(), 1.55, 0, 1.05, yaw=8); R.bake(out)
if __name__ == '__main__': make(next((a for a in sys.argv[1:] if '/' in a), None))
