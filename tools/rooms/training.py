"""The programme's training film (Dec 24; Aaron's idea and script; docs/MEDIA_PLAN.md): its sets and props. A late-90s
corporate video: beige, clean, evenly lit. The listening hall stands about x 0, the review table about x TABLE; +z is the
camera's side, y 0 the floor. What the film moves or uses outdoors is a group of its own (src/render/trainingFilm.js).
"""
from pieces import *
from prints import outdoors

V = lambda *a: np.array(a, float)
TABLE = 30.0
BEIGE, CREAM, PUTTY, TEAL, CARPET, VENEER, GREY, DARK = 0xb8ab92, 0xcfc7b4, 0xa59c88, 0x3f6e70, 0x6c7478, 0x8f6a42, 0x8a8c8a, 0x2a2c2e
PIVOTS, INFO = {}, {}
def grp(R, name, thing, at_=(0, 0, 0), yaw=0): PIVOTS[name] = [float(v) for v in at_]; R.add(thing, *at_, yaw, group=name)

def tiles(T):
    g = np.minimum(np.abs(np.mod(T.p[:, 0] / 0.6, 1) - 0.5), np.abs(np.mod(T.p[:, 2] / 0.6, 1) - 0.5)); pock = noise(T.p * [1, 0, 1], 190) > 0.45
    return col(0xc6c2b4) * (1 - 0.22 * pock - 0.35 * step(0.012, 0.004, np.minimum(np.mod(T.p[:, 0] / 0.6, 1), np.mod(T.p[:, 2] / 0.6, 1))))[:, None]
def carpet(c): return lambda T: col(c) * (1 + 0.14 * noise(T.p, 260) + 0.08 * noise(T.p, 90) + 0.05 * fbm(T.p, 3))[:, None]
def wall(c, rail=None):
    def f(T):
        o = col(c) * (1 + 0.035 * noise(T.p, 60) + 0.05 * fbm(T.p, 1.4))[:, None]
        if rail: o = np.where((T.p[:, 1] < rail)[:, None], col(TEAL) * (1 + 0.05 * noise(T.p, 90))[:, None], o); o = np.where((np.abs(T.p[:, 1] - rail) < 0.03)[:, None], col(CREAM), o)
        return o
    return f
def steelish(c): return plain(c, 0.05, 40, 0.25)

def troffer():
    t = Thing().add(box(1.18, 0.05, 0.58, 0.006), plain(0xd0ccc0)); return t.add(box(1.08, 0.012, 0.48, 0.002), lambda T: col(0xfff8e4) * (0.86 + 0.14 * (np.abs(np.mod(T.q[:, 0] * 22, 1) - 0.5) > 0.12))[:, None], y=-0.008, glow=True)

def rack(k=0):
    """A tape machine as tall as a man: two big reels behind glass, a row of meters, switches."""
    t = Thing().add(box(0.66, 1.98, 0.60, 0.012), steelish(PUTTY)).add(box(0.58, 0.72, 0.02, 0.006), plain(DARK, 0.08), y=1.12, z=0.30)
    t.add(box(0.58, 0.24, 0.02, 0.005), steelish(0x55585a), y=0.82, z=0.30); t.add(box(0.58, 0.60, 0.018, 0.008), steelish(0x948b78), y=0.12, z=0.30)
    for i in range(3):
        m = Sign(120, 80, 0xe8dcae).line([(14, 60), (60, 22), (106, 60)], 0x2a2620, 3).line([(60, 72), (44 + 14 * ((i + k) % 3), 26)], 0xa02018, 4); t.add(box(0.14, 0.095, 0.014, 0.003), picture(m.im, 0.13, 0.085, at0=(0, 0.047), back=plain(0x1a1a1a), old=0.02), x=-0.18 + i * 0.18, y=0.94, z=0.312, d=2, glow=True)
    for i in range(7): t.add(rod((0, 0, 0), (0, 0.010, 0.026), 0.006, 6), metal(0xb8b8b0), x=-0.21 + i * 0.07, y=0.87, z=0.312)
    for i in range(4): t.add(box(0.42, 0.012, 0.012, 0.003), plain(0x5e584c), y=0.24 + i * 0.09, z=0.310)
    return t.add(box(0.05, 0.035, 0.03, 0.005), plain(0x17181a), y=1.30, z=0.318).add(tube(curve([(-0.15, 1.30, 0.325), (-0.05, 1.22, 0.33), (0, 1.30, 0.336), (0.05, 1.22, 0.33), (0.15, 1.30, 0.325)], 14), 0.0025, 4), plain(0x4a2a18))
def reel():
    """One reel, its face to +z."""
    def f(T): r = np.hypot(T.q[:, 0], T.q[:, 2]); a = np.arctan2(T.q[:, 0], T.q[:, 2]); gap = (r > 0.048) & (r < 0.108) & (np.abs(np.mod(a / 2.0944, 1) - 0.5) < 0.30); return np.where(gap[:, None], col(0x3a2216), col(0xc4c6c4) * (1 + 0.10 * np.sin(r * 900))[:, None])
    return Thing().add(lathe([(0, 0), (0.128, 0), (0.128, 0.010), (0.030, 0.012), (0.026, 0.022), (0, 0.022)], 30, 40), f, pitch=90, d=1.6)

def scope(w=0.30, h=0.26, d=0.30):
    """A bench oscilloscope: a round green tube with one line across it, and a hump in the line."""
    t = Thing().add(box(w, h, d, 0.012), steelish(0x7c8078)).add(box(w - 0.02, h - 0.02, 0.008, 0.004), steelish(0x4c504e), y=0.01, z=d / 2); s = Sign(200, 200, 0x0c2014)
    for i in range(1, 8): s.line([(i * 25, 0), (i * 25, 200)], 0x16381f, 2).line([(0, i * 25), (200, i * 25)], 0x16381f, 2)
    x = np.linspace(8, 192, 90); y = 104 - 46 * np.exp(-((x - 118) / 20) ** 2) * np.cos((x - 118) / 6.5) + 2.5 * np.sin(x * 0.9); s.line(list(zip(x, y)), 0x9affb0, 5)
    t.add(lathe([(0, 0), (0.078, 0), (0.078, 0.010), (0.070, 0.014), (0, 0.016)], 28, 40).placed(pitch=90), lambda T: np.where((np.hypot(T.q[:, 0], T.q[:, 2]) < 0.069)[:, None], at(arr(s.im), T.q[:, 0] / 0.14 + 0.5, 0.5 + T.q[:, 2] / 0.14), col(0x1c1e1e)), x=-0.05, y=h * 0.54, z=d / 2 + 0.004, d=2.4, glow=True)
    for i in range(4): t.add(drum(0.014, 0.018, 12, 0.003).placed(pitch=90), plain(0x1a1a1a), x=0.105, y=0.05 + i * 0.052, z=d / 2 + 0.004)
    return t
def console(w=0.62):
    """The set they listen on: a sloping front, sliders and lamps."""
    o = [(-0.16, 0), (0.17, 0), (0.17, 0.045), (-0.05, 0.15), (-0.16, 0.15)]; t = Thing().add(cut(o, w, 0.006, 40).placed(yaw=-90), steelish(PUTTY)); a = 25.5
    for i in range(9): t.add(box(0.012, 0.004, 0.10, 0.001), plain(0x24262a), x=-w / 2 + 0.07 + i * 0.045, y=0.098, z=0.058, pitch=a).add(box(0.022, 0.016, 0.014, 0.003), plain((0xb03a2a, 0xd8d4c8)[i % 3 != 0]), x=-w / 2 + 0.07 + i * 0.045, y=0.100 + 0.014 * math.sin(i * 2.1), z=0.060 - 0.030 * math.sin(i * 2.1), pitch=a)
    for i in range(5): t.add(ball(0.009, 8), plain((0xffc060, 0x80ffa0)[i % 2]), x=0.16, y=0.080 + i * 0.012, z=0.095 - i * 0.026, glow=True)
    return t
def desk(w=1.5, d=0.78):
    t = Thing(); t.add(box(w, 0.035, d, 0.010), wood(VENEER, 0, wear=0.0, vary=0.10), y=0.715).add(box(w - 0.06, 0.56, 0.02, 0.004), wood(VENEER, 0, wear=0.0, vary=0.10), y=0.14, z=d / 2 - 0.05)
    for s in (-1, 1): t.add(box(0.035, 0.715, d - 0.06, 0.005), wood(VENEER, 1, wear=0.0, vary=0.10), x=s * (w / 2 - 0.03))
    return t
def office_chair(c=0x4c5f6c):
    t = Thing(); f = cloth(c, 'knit'); t.add(pillow(0.46, 0.09, 0.44, 0.5), f, y=0.46).add(pillow(0.42, 0.44, 0.08, 0.5), f, y=0.86, z=-0.21, pitch=-6).add(box(0.05, 0.36, 0.02, 0.004), plain(0x1a1a1a), y=0.50, z=-0.25)
    t.add(rod((0, 0.08, 0), (0, 0.44, 0), 0.025, 10), metal(0x8a8c8c)); [t.add(rod((0, 0.09, 0), (0.27 * math.cos(k * 1.2566), 0.045, 0.27 * math.sin(k * 1.2566)), 0.017, 6), plain(0x1c1c1e)) for k in range(5)]
    for s in (-1, 1): t.add(tube(curve([(s * 0.25, 0.48, 0.02), (s * 0.28, 0.60, 0.06), (s * 0.28, 0.68, 0.10), (s * 0.28, 0.68, -0.14)], 9), 0.013, 6), plain(0x1a1a1c))
    return t
def headset():
    """Over the crown, a cup to each ear; its middle's between the ears."""
    t = Thing(); a = np.linspace(-1.45, 1.45, 15); t.add(tube([(0.096 * math.sin(k), 0.138 * math.cos(k) - 0.005, 0) for k in a], [0.0065] * 15, 7), plain(0x1a1b1d))
    for s in (-1, 1): t.add(lathe([(0, 0), (0.036, 0), (0.040, 0.010), (0.036, 0.024), (0.020, 0.030), (0, 0.030)], 18).placed(pitch=0), plain(0x24262a), x=s * 0.082, y=0, roll=-90 * s).add(lathe([(0.022, 0), (0.036, 0.004), (0.034, 0.014), (0.022, 0.016)], 18), leather(0x3a3630), x=s * 0.098, roll=90 * s)
    return t
def phone90():
    """A desk phone of push buttons, cream."""
    t = Thing(); c = steelish(0xc9c1ac); t.add(cut([(-0.11, 0), (0.11, 0), (0.11, 0.022), (-0.09, 0.075), (-0.11, 0.070)], 0.19, 0.010, 40).placed(yaw=-90), c); a = 13.5
    for i in range(12): t.add(box(0.019, 0.010, 0.016, 0.003), plain(0xe8e4d8 if i % 4 else 0xe8e4d8), x=0.030 + (i % 3 - 1) * 0.027, y=0.040 + (i // 3) * -0.0062 + 0.018, z=0.015 + (i // 3) * 0.024, pitch=a, d=2)
    t.add(ball(0.008, 8), plain(0xff5a3a), x=0.075, y=0.068, z=-0.035, glow=True); hs = Thing().add(tube(curve([(0, 0.006, -0.092), (0, 0.030, -0.05), (0, 0.032, 0.05), (0, 0.006, 0.092)], 9), [0.020, 0.015, 0.0135, 0.0125, 0.0125, 0.0125, 0.0135, 0.015, 0.020], 10), c)
    for s in (-1, 1): hs.add(lathe([(0, 0), (0.026, 0), (0.028, 0.014), (0.016, 0.030), (0, 0.032)], 14), c, z=s * 0.088, y=-0.012)
    r = np.linspace(0, 1, 90); path = curve([(-0.06, 0.02, 0.10), (-0.10, 0.012, 0.17), (-0.19, 0.012, 0.12), (-0.16, 0.012, -0.02)], 90); a_ = r * 120; t.add(tube(path + np.column_stack([0 * r, 0.007 * np.sin(a_), 0.007 * np.cos(a_)]), 0.0028, 4), c)
    return t.put(hs, x=-0.062, y=0.078, z=0.004, pitch=8)
def notebook(seed=3): nb = Sign(420, 300, 0xe4dfcc).rect(206, 0, 214, 300, 0xa8a290).scrawl(24, 34, 190, 10, 25, 0x20243a, seed).scrawl(232, 34, 396, 5, 25, 0x20243a, seed + 6); return Thing().add(box(0.40, 0.010, 0.285, 0.004), plain(0x2c4a4a)).add(box(0.385, 0.008, 0.27, 0.003), flatprint(nb.im, 0.385, 0.27, 0xe4dfcc), y=0.009, d=3)
def pen(): return Thing().add(rod((0, 0, 0), (0, 0.012, 0), 0.0008, 6, 0.004), metal(0xc8b060)).add(rod((0, 0.012, 0), (0, 0.140, 0), 0.0045, 8), plain(0x1c2c5a))
def basket():
    """Fruit, with a bow on it. We thank them for their input."""
    t = Thing(); weave = lambda T: col(0xa87840) * (0.70 + 0.45 * np.abs(np.sin(np.arctan2(T.q[:, 0], T.q[:, 2]) * 22 + np.floor(T.q[:, 1] / 0.012) * math.pi / 2)))[:, None]
    t.add(lathe([(0, 0), (0.135, 0), (0.185, 0.115), (0.192, 0.122), (0.180, 0.122), (0.130, 0.012), (0, 0.012)], 34, 80), weave).add(tube([(0.188 * math.cos(a), 0.122, 0.188 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40)], 0.011, 6), weave)
    t.add(tube([(0.186 * math.cos(a), 0.12 + 0.27 * math.sin(a), 0) for a in np.linspace(0, math.pi, 26)], 0.010, 7), weave); r = np.random.default_rng(6)
    fr = lambda c, c2: lambda T: lerp(col(c), col(c2), step(-0.02, 0.04, T.q[:, 0] + 0.03 * noise(T.q, 20))) * (1 + 0.05 * noise(T.q, 70))[:, None]
    for x, y, z, k, c, c2 in ((-0.085, 0.10, 0.075, 0.050, 0xb02018, 0xc85a2a), (0.02, 0.10, 0.10, 0.052, 0xe08a20, 0xe89a30), (0.10, 0.10, 0.06, 0.050, 0x8fae3a, 0xa8c04a), (-0.03, 0.115, -0.02, 0.055, 0xe08a20, 0xe89a30), (0.07, 0.12, -0.05, 0.052, 0xb02018, 0xb83424), (-0.10, 0.11, -0.04, 0.050, 0x8fae3a, 0x9ab842), (0.025, 0.165, 0.045, 0.048, 0xb02018, 0xc85a2a)):
        t.add(ball(k, 14, 0.94).placed(y=0), fr(c, c2), x=x, y=y - k * 0.4, z=z, yaw=r.uniform(0, 360)); t.add(rod((0, 0, 0), (0.004, 0.018, 0), 0.0018, 5), plain(0x3a2a18), x=x, y=y + k * 1.42, z=z)
    for i in range(3): t.add(tube(curve([(-0.13 + i * 0.012, 0.135, 0.02 + i * 0.030), (-0.08, 0.215, 0.03 + i * 0.026), (0.02, 0.235, 0.03 + i * 0.022), (0.085, 0.20, 0.03 + i * 0.018)], 10), [0.006, 0.015, 0.018, 0.0185, 0.0185, 0.0185, 0.018, 0.016, 0.012, 0.005], 8), fr(0xe4c030, 0xe8cc48))
    for i in range(26): a = r.uniform(0, 6.28); u = r.uniform(0, 1); t.add(ball(0.0135, 8), fr(0x4a2450, 0x5c3464), x=0.125 + 0.028 * math.cos(a) * (1 - u * 0.5), y=0.155 - u * 0.085, z=0.085 + 0.028 * math.sin(a) * (1 - u * 0.5))
    red = cloth(0xb01828, 'plain'); b = Thing()
    for s in (-1, 1): b.add(tube(curve([(0, 0, 0), (s * 0.05, 0.042, 0.01), (s * 0.096, 0.020, 0.01), (s * 0.055, -0.020, 0.01), (0, 0, 0)], 17), 0.0085, 6), red).add(sheet(lambda u, v, s=s: (s * (0.012 + 0.055 * v) + (u - 0.5) * 0.032, -0.15 * v, 0.006 + 0.010 * np.sin(v * 7)), 3, 9, 0.002), red)
    return t.put(b.add(ball(0.015, 10), red), y=0.375, z=0.020, grow=1.25)

def blinds(w, h):
    """The daylight, through slats."""
    s = Sign(400, 260, 0xd6e4ea); n = 30
    def f(T): v = T.q[:, 1] / h; slat = np.abs(np.mod(v * n, 1) - 0.5); sky = lerp(col(0xbfd4c0), col(0xeaf4f8), step(0.2, 0.75, v + 0.05 * noise(T.p * [1, 1, 0], 4))); return np.where((slat < 0.36)[:, None], col(0xf0ece0) * (0.88 + 0.25 * slat)[:, None], sky)
    return Thing().add(box(w, h, 0.01, 0.001), f, d=1.4, glow=True)
def tumbler(): g = glass(0xc4d4d4, 0.5); return Thing().add(lathe([(0, 0.004), (0.028, 0), (0.034, 0.10), (0.031, 0.10), (0.026, 0.010), (0, 0.010)], 16, 60), g)
def jug(): g = glass(0xbcd0d2, 0.5); return Thing().add(lathe([(0, 0), (0.058, 0), (0.070, 0.05), (0.062, 0.15), (0.050, 0.19), (0.056, 0.215), (0.052, 0.215), (0.045, 0.19), (0, 0.17)], 22, 60), g).add(tube(curve([(0.055, 0.185, 0), (0.11, 0.17, 0), (0.105, 0.09, 0), (0.068, 0.06, 0)], 10), 0.008, 7), g)
def binder(c, h=0.045): return Thing().add(box(0.24, h, 0.31, 0.004), plain(c)).add(box(0.232, h - 0.008, 0.300, 0.001), lambda T: col(0xdcd8c8) * (0.90 + 0.10 * np.sin(T.q[:, 1] * 2600))[:, None], y=0.004, x=0.006, z=0.006)

# ---- outdoors ------------------------------------------------------------------------------------------------------------------
def dish():
    """White, twice as tall as a man, and it looks at the ground. Its foot at the origin."""
    t = Thing(); w = steelish(0xd8dad6); t.add(box(1.5, 0.22, 1.5, 0.02), plaster(0x9a9a94)).add(lathe([(0, 0), (0.24, 0), (0.20, 0.10), (0.16, 3.55), (0.24, 3.70), (0.24, 3.95), (0, 4.0)], 14), w, y=0.2)
    t.add(box(0.34, 0.44, 1.5, 0.03), w, y=3.72, z=0.60); R_ = 1.75; pr = [(r, 0.42 * (r / R_) ** 2) for r in np.linspace(0, R_, 9)]; rim = [(R_ + 0.03, 0.40), (R_ + 0.03, 0.46)]
    bowl = lathe(pr + rim + [(r, 0.42 * (r / R_) ** 2 + 0.05) for r in np.linspace(R_, 0, 9)], 34, 30)
    h = Thing().add(bowl, lambda T: col(0xe2e4e0) * (1 - 0.10 * (np.abs(np.mod(np.arctan2(T.q[:, 0], T.q[:, 2]) / (math.pi / 8), 1) - 0.5) > 0.485) + 0.03 * fbm(T.q, 2))[:, None], roll=180)
    for k in range(3): a = k * 2.0944 + 0.5; h.add(rod((1.45 * math.cos(a), -0.30, 1.45 * math.sin(a)), (0.05 * math.cos(a), -1.28, 0.05 * math.sin(a)), 0.026, 6), w)
    h.add(lathe([(0, 0), (0.12, 0), (0.15, 0.16), (0.07, 0.30), (0, 0.30)], 14), plain(0x5a5e60), y=-1.52)
    return t.put(h, y=3.95, z=1.75, pitch=7).add(tube(curve([(0, 0.4, -0.18), (0.05, 0.15, -0.5), (0.3, 0.05, -1.4), (0.1, 0.04, -2.6)], 12), 0.035, 6), plain(0x1a1a1c))
def blade(s):
    """Half of a pair of scissors as long as a man's arm: its screw at the origin, its point to +x, its ring to -x."""
    o = [(-0.10, -0.030 * s), (0.02, -0.036 * s), (0.62, -0.004 * s), (0.64, 0.004 * s), (0.02, 0.034 * s), (-0.10, 0.034 * s)]; o = o if s > 0 else o[::-1]; t = Thing().add(cut(o, 0.010, 0.0015, 40), lambda T: col(0xc8ccce) * (1 + 0.10 * noise(T.q * [0.2, 6, 1], 60))[:, None], z=0.006 * s)
    gold = plain(0xc89a34, 0.05); t.add(rod((-0.08, 0, 0.006 * s), (-0.26, -0.040 * s, 0.006 * s), 0.015, 8), gold); t.add(tube([(-0.335 + 0.092 * math.cos(a), -0.075 * s + 0.062 * math.sin(a), 0.006 * s) for a in np.linspace(0, 2 * math.pi, 26)], 0.0155, 8), gold)
    return t.add(drum(0.018, 0.026, 14, 0.004).placed(pitch=90), gold, z=-0.013) if s > 0 else t

# ---- the listening hall -----------------------------------------------------------------------------------------------------------
W, B, F_, H = 4.4, -4.3, 2.6, 2.75
ELLEN = (0.30, -2.05)  # her desk
FRONT = [(-1.30, -0.10), (1.42, -0.10)]
def hall(R):
    R.one(flat(-W, W, B, F_, 0), carpet(CARPET), d=0.35); R.one(flat(-W, W, B, F_, H, False), tiles, d=0.35); R.one(lining('z', B, -W, W, 0, H, 1), wall(CREAM, 0.95), d=0.5)
    for s in (-1, 1): R.one(lining('x', s * W, B, F_, 0, H, -s), wall(CREAM, 0.95), d=0.35)
    for x in (-2.4, 0, 2.4):
        for z in (-3.2, -1.2, 0.8): R.add(troffer(), x, H - 0.045, z)
    reels = []
    for i in range(6):
        x = -3.35 + i * 0.68 + (1.92 if i > 2 else 0) + 0.0; R.add(rack(i), x, 0, B + 0.32)
        for s in (-1, 1): reels.append([round(x + s * 0.145, 3), 1.62, round(B + 0.32 + 0.318, 3)])
    INFO['reels'] = reels; R.lamp(0, 2.4, -2.0, 3.0, 0.5)
    # Between the machines: the forest, framed; a clock.
    land_ = outdoors(480, 330, 4, 0xa8bcc4, 0x5a7264, 0x2c4430, 0x4a6a3a, 0.5); R.add(frame(land_, 0.92, 0.62, 0.03, 0x8a6a3a, 0.05), 0.02, 1.78, B + 0.01)
    x, z = ELLEN; R.add(desk(), x, 0, z); R.add(office_chair(), x, 0, z - 0.66)
    R.add(scope(), x - 0.52, 0.75, z - 0.06, 14); R.add(goose_lamp(), x + 0.58, 0.75, z - 0.10, 200); R.add(mug(0x3f6e70), x - 0.20, 0.75, z + 0.20, 30)
    for i, (x, z) in enumerate(FRONT):
        R.add(desk(), x, 0, z); R.add(office_chair(), x, 0, z - 0.66); R.add(console(), x + (-0.02, 0.05)[i], 0.75, z + 0.12); R.add(scope(), x + (0.56, -0.56)[i], 0.75, z - 0.02, (-16, 16)[i]); R.add(papers(3, 4 + i, c=0xdcd8c8), x + (-0.50, 0.52)[i], 0.75, z + 0.05, 8 - 20 * i)
    grp(R, 'notes', notebook(), (ELLEN[0] + 0.12, 0.75, ELLEN[1] - 0.10))
    grp(R, 'basket', basket(), (ELLEN[0] + 0.06, 0.75, ELLEN[1] + 0.02))

# ---- the review ----------------------------------------------------------------------------------------------------------------------
def review(R):
    X = TABLE; w, b, f = 3.4, -2.7, 2.6; R.one(flat(X - w, X + w, b, f, 0), carpet(0x5e6a72), d=0.35); R.one(flat(X - w, X + w, b, f, H, False), tiles, d=0.35)
    R.one(lining('z', b, X - w, X + w, 0, H, 1), wall(BEIGE, 0.80), d=0.5); [R.one(lining('x', X + s * w, b, f, 0, H, -s), wall(BEIGE, 0.80), d=0.35) for s in (-1, 1)]
    for x in (-1.5, 1.5): R.add(blinds(2.2, 1.35), X + x, 1.05, b + 0.03); [R.one(box(2.32, 0.06, 0.05, 0.008), plain(CREAM), x=X + x, y=y, z=b + 0.03) for y in (0.99, 2.40)]; [R.one(box(0.06, 1.42, 0.05, 0.008), plain(CREAM), x=X + x + s * 1.13, y=1.0, z=b + 0.03) for s in (-1, 1)]
    for x in (-1.6, 1.6): R.add(troffer(), X + x, H - 0.045, 0.4)
    R.one(cut([(1.95 * math.copysign(abs(math.cos(a)) ** 0.5, math.cos(a)), 0.56 * math.copysign(abs(math.sin(a)) ** 0.5, math.sin(a))) for a in np.linspace(0, 2 * math.pi, 60, endpoint=False)], 0.045, 0.010, 40).placed(pitch=90), wood(0x7a4a2c, 0, wear=0.0, vary=0.12), x=X, y=0.72, z=0.28, d=1.2)
    for s in (-1, 1): R.one(box(0.5, 0.70, 0.55, 0.01), wood(0x7a4a2c, 1, wear=0.0, vary=0.12), x=X + s * 1.0, z=0.28)
    for i, x in enumerate(SEATS): R.add(office_chair(0x5a3a40), X + x, 0, -0.62); R.add(tumbler(), X + x + 0.27, 0.745, 0.30); R.add(papers(2, 8 + i, c=0xdcd8c8) if i < 3 else binder(0x7a2a24, 0.085), X + x, 0.745, 0.22, (4, -5, 7, -3)[i])
    R.add(jug(), X - 0.05, 0.745, 0.42, 40); plant = Thing().add(lathe([(0, 0), (0.15, 0), (0.19, 0.30), (0.17, 0.30), (0.15, 0.24), (0, 0.24)], 18), plain(0xc8bfa8)); r = np.random.default_rng(3)
    for i in range(16): a = i * 2.4; l = r.uniform(0.6, 1.05); c_, s_ = math.cos(a), math.sin(a); plant.add(sheet(lambda u, v, l=l, c_=c_, s_=s_: (c_ * l * 0.62 * v ** 1.4 + (u - 0.5) * 0.11 * np.sin(math.pi * np.clip(v, 0.04, 0.99)) * -s_, 0.24 + l * v - 0.35 * l * v ** 3, s_ * l * 0.62 * v ** 1.4 + (u - 0.5) * 0.11 * np.sin(math.pi * np.clip(v, 0.04, 0.99)) * c_), 3, 9, 0.004), plain(0x3f6a3c, 0.15, 12))
    R.add(plant, X - 2.95, 0, b + 0.45)
SEATS = (-1.35, -0.45, 0.45, 1.35)  # who sits where (from the table's middle); the last is hers

if __name__ == '__main__':
    R = Room('training', 2048, eyes((-2.6, 2.6, 0.9, 2.4), (-1.0, 1.4, -1.2, -0.6), (TABLE - 2.2, TABLE + 2.2, 1.2, 2.5), step=0.7, heights=(0.9, 1.35, 1.8)), {'pivots': PIVOTS})
    hall(R); review(R)
    # The props and what stands outdoors, out of everybody's way (their own meshes, never culled).
    for i, (n, t) in enumerate((('reel', reel()), ('headset', headset()), ('phone', phone90()), ('pen', pen()), ('dish', dish()), ('blade1', blade(1)), ('blade2', blade(-1)))): grp(R, n, t, (60 + i * 8, 0, 0))
    R.info.update(INFO); R.info.update(ellen=ELLEN, front=FRONT, table=TABLE, seats=SEATS); R.bake(sys.argv[1] if len(sys.argv) > 1 else None, ao=0.62, reach=0.7)
