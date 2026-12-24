"""The Bigfoot documentary (Dec 24; Aaron's idea, script and voices; docs/MEDIA_PLAN.md): its sets and props. A 1991 cable show at
Earl's store. The counter stands about x 0, his souvenirs about x GIFT, the road sign about x ROAD, the front of the shop about x
FRONT; +z is the camera's side, y 0 the floor. (The kitchen's the farmhouse's own: tools/rooms/farmhouse.py.) Groups: 'room' (indoors,
in the store's own dim paint: the film lights it), 'outside' (painted as bright as it is), 'glow' (what's out of the window), and what the film
moves (src/render/bigfootFilm.js)."""
from pieces import *
from prints import *
import store as S

GIFT, ROAD, FRONT = 14.0, 40.0, 80.0
PIVOTS, INFO = {}, {}
def grp(R, name, thing, at_=(0, 0, 0), yaw=0): PIVOTS[name] = [float(v) for v in at_]; R.add(thing, *at_, yaw, group=name)
out = lambda R, thing, *a, **k: R.add(thing, *a, group='outside', **k)

# ---- the counter ------------------------------------------------------------------------------------------------------------------
B, H, W0, W1 = -3.0, 2.95, -3.2, 3.6
WIN = (0.62, 2.36, 1.04, 2.26)
KX, KZ, CT = 1.1, -1.15, 1.0  # the counter's middle; its top
def counter_(R):
    wall = S.wall_(0); R.one(lining('z', B, W0, W1, 0, H, 1, [WIN]), wall, d=0.6)
    for x, f in ((W0, 1), (W1, -1)): R.one(lining('x', x, B, 2.6, 0, H, f), S.wall_(2), d=0.45)
    R.one(flat(W0, W1, B, 2.6, 0), S.floor_, d=0.5); R.one(flat(W0, W1, B, 2.6, H, False), S.ceiling, d=0.3)
    R.one(box(W1 - W0, 0.055, 0.03, 0.005), wood(S.RAIL, 0, scuff=0.4), x=(W0 + W1) / 2, y=0.94, z=B + 0.015); R.one(box(W1 - W0, 0.12, 0.022, 0.005), wood(S.RAIL, 0, scuff=0.4), x=(W0 + W1) / 2, z=B + 0.011)
    u0, u1, y0, y1 = WIN; fr = wood(0x6a5a42, 1, wear=0.7); f0 = wood(0x6a5a42, 0, wear=0.7)
    for x in (u0 - 0.04, u1 + 0.04): R.one(box(0.09, y1 - y0 + 0.17, 0.04, 0.006), fr, x=x, y=y0 - 0.04, z=B + 0.02, d=1.2)
    for y in (y0 - 0.05, y1): R.one(box(u1 - u0 + 0.17, 0.09, 0.04, 0.006), f0, x=(u0 + u1) / 2, y=y, z=B + 0.02, d=1.2)
    R.one(box(u1 - u0 + 0.28, 0.035, 0.15, 0.008), f0, x=(u0 + u1) / 2, y=y0 - 0.04, z=B + 0.07, d=1.2); R.one(box(0.035, y1 - y0, 0.03, 0.004), fr, x=(u0 + u1) / 2, y=y0, z=B - 0.05); R.one(box(u1 - u0, 0.035, 0.03, 0.004), f0, x=(u0 + u1) / 2, y=(y0 + y1) / 2, z=B - 0.05)
    for s, x in ((-1, u0), (1, u1)): R.one(box(0.02, y1 - y0, 0.14, 0.002), fr, x=x, y=y0, z=B - 0.07)
    # What's out there: grass going back to the trees.
    R.one(panel(14.0, 7.0), picture(treeline(), 14.0, 7.0, old=0), x=2.6, y=1.75, z=-9.0, d=0.55, glow=True)
    # Behind him: cigarettes, then a shelf of tins; a clock, two of his photographs, a fish.
    R.add(S.smokes(), -1.18, 0, B + 0.20, 0)
    for j, y in enumerate((0.506, 0.826, 1.106, 1.386, 1.666)):
        r = np.random.default_rng(40 + j)
        for i in range(30 if j else 9):
            if r.random() < (0.10 if j else 0.0): continue
            p = S.PACKS[(j + i // 10) % 4] if j else [S.BOX['crackers'], S.CHIPS, S.PRETZ][i // 3]; R.place(p, -1.18 - 0.92 + (i * 0.0635 if j else 0.10 + i * 0.205), y, B + 0.30, r.uniform(-3, 3))
            if j and r.random() < 0.6: R.place(p, -1.18 - 0.92 + i * 0.0635, y + 0.089, B + 0.30, r.uniform(-3, 3))
    for x, y, im, w, h in ((-0.02, 1.88, S.sighting(1), 0.36, 0.26), (-0.02, 1.50, S.sighting(4, far_=0.62), 0.36, 0.26)): R.add(frame(im, w, h, 0.022, mat=0.02), x, y, B + 0.004)
    f = Sign(200, 200, 0x9a9684).oval(6, 6, 194, 194, 0x9a9684, 0x3a1a14, 9); [f.line([(100 + 74 * math.sin(k * math.pi / 6), 100 - 74 * math.cos(k * math.pi / 6)), (100 + 86 * math.sin(k * math.pi / 6), 100 - 86 * math.cos(k * math.pi / 6))], 0x201810, 7) for k in range(12)]
    f.line([(100, 100), (134, 72)], 0x201810, 9).line([(100, 100), (92, 32)], 0x201810, 6); R.one(drum(0.15, 0.04, 26, 0.006).placed(pitch=90), lambda T, q=picture(f.im, 0.30, 0.30, back=0x3a1a14, old=0): q(T), x=-0.02, y=2.42, z=B + 0.004, d=1.8)
    for i in range(9): R.place((S.COFFEE, S.PICKLES, S.JAM)[i // 3], 2.62 + (i % 3) * 0.16 + 0.03 * (i // 3), 1.42 + 0.34 * (i // 3) - 0.0, B + 0.12, 20 * i)
    for y in (1.40, 1.74, 2.08): R.one(box(0.62, 0.025, 0.20, 0.004), wood(0x5a4632, 0, wear=0.8), x=2.82, y=y - 0.012, z=B + 0.10)
    # The counter, and what's on it.
    R.add(S.desk_(), KX, 0, KZ); R.add(S.till(), 2.05, CT, KZ - 0.02, 180 - 8); R.add(S.spike(), 1.66, CT, KZ - 0.16); R.add(jar(0.24, 0.075, 0x4a2412, 0x6a1c14, S.label('JERKY', 0x7a7660, 0x5a1812, px=46)), 1.40, CT, KZ + 0.12, 10)
    R.add(warmer(), 1.13, CT, KZ - 0.13, 4); R.add(S.fixture(), -0.4, H - 0.085, -1.0); R.add(S.fixture(), 2.0, H - 0.085, -1.0); R.lamp(0.4, 2.4, -1.2, 2.2, 0.5)
    rack_ = Thing().add(rod((0, 0, 0), (0, 1.62, 0), 0.014, 8), metal(0x6a6a66)).add(lathe([(0, 0), (0.22, 0), (0.22, 0.02), (0.05, 0.05), (0, 0.05)], 18), metal(0x3a3a38))  # postcards, on a wire stand
    r = np.random.default_rng(5)
    for k in range(4):
        for j in range(5): a = k * 90 + 20; q = math.radians(a); rack_.add(box(0.15, 0.105, 0.006, 0.001), picture(S.sighting(20 + j + k * 5, 150, 105, far_=0.55), 0.15, 0.105, at0=(0, 0.0525), old=0), x=0.11 * math.sin(q), z=0.11 * math.cos(q), y=0.72 + j * 0.17, yaw=a, pitch=-10, d=1.6)
    R.add(rack_, -2.45, 0, -0.62, 15)

def treeline():
    """Seen from the shop's back window: mown grass, a wire fence, then the firs, close and dark."""
    w, h = 1400, 700; im = outdoors(w, h, 6, 0xb4c8d4, 0x6a8078, 0x33472c, 0x7a8a4c, 0.60); d = ImageDraw.Draw(im); r = np.random.default_rng(3)
    for k in range(64): x = k * 23 + r.uniform(-9, 9); s = r.uniform(210, 330); b = h * 0.615 + r.uniform(-4, 8); c = tuple(int(v * r.uniform(0.75, 1.15)) for v in hx(0x2c4028)); [d.polygon([(x - s * 0.16 * (1 - q * 0.2), b - s * q * 0.2), (x, b - s * (q * 0.2 + 0.36)), (x + s * 0.16 * (1 - q * 0.2), b - s * q * 0.2)], fill=c) for q in range(4)]
    d.rectangle([0, h * 0.60, w, h * 0.625], fill=hx(0x2a3a22)); im = im.filter(ImageFilter.GaussianBlur(3.2)); a = arr(im); k = np.clip((h * 0.66 - np.arange(h)) / (h * 0.10), 0, 1)[:, None, None] * 0.42; return img(a * (1 - k) + rgb(0xa8bcc0) * k)  # (haze: they're a long way back)

def warmer():
    """The coffee machine's hot plate (the pot's a group of its own)."""
    t = Thing(); t.add(box(0.22, 0.36, 0.13, 0.012), painted(0x3a2a20, 0x6a6a66, 0.4), z=-0.10).add(box(0.22, 0.045, 0.30, 0.010), painted(0x3a2a20, 0x6a6a66, 0.4), z=0.0).add(box(0.22, 0.10, 0.27, 0.012), metal(0x3c3e40, brushed=0.2), y=0.30, z=0.0)
    return t.add(drum(0.075, 0.006, 20), metal(0x2a2a2a), y=0.045, z=0.04).add(ball(0.008, 8), plain(0xff7a3a), x=0.07, y=0.024, z=0.152, glow=True)
def coffee_pot():
    """A glass one, two thirds full. Its handle's at the origin, the pot itself out to +x, its lip beyond."""
    t = Thing(); g_ = glass(0x6a706c, 0.4); body_ = lambda T: np.where((T.q[:, 1] < 0.115)[:, None], rgb(0x1c0e08) * (1 + 0.8 * step(0.35, 0.8, T.n[:, 2]))[:, None], g_(T)); X = 0.115
    t.add(lathe([(0, 0), (0.062, 0), (0.080, 0.02), (0.086, 0.06), (0.074, 0.115), (0.050, 0.150), (0.052, 0.165), (0, 0.165)], 22, 50), body_, x=X, y=-0.09, d=1.6).add(lathe([(0.050, 0), (0.055, 0.002), (0.055, 0.020), (0.050, 0.022)], 20), plain(0x6a1c14), x=X, y=0.055)
    t.add(tube(curve([(X + 0.045, 0.060, 0), (X + 0.066, 0.078, 0), (X + 0.082, 0.082, 0)], 5), [0.020, 0.014, 0.008, 0.006, 0.004], 7), g_); return t.add(tube(curve([(X - 0.050, 0.065, 0), (0.005, 0.070, 0), (0, 0.030, 0), (0.004, -0.045, 0), (0.030, -0.050, 0)], 11), 0.0105, 7), plain(0x17130f))
def print_mug(c, ink):
    """One of his: a big bare foot on it, to the front and the back, with the handle at the side."""
    s = Sign(520, 140, c); f = S.print_im(112, 140, c, ink); [s.im.paste(f, (x, 0)) for x in (204, -56, 464)]; t = mug(c); t.parts[0].paint = wrap(s.im, 0.010, 0.084, back=t.parts[0].paint); t.parts[0].d = 3.2; return t
MUGS = [print_mug(0x86806a, 0x2a1810), print_mug(0x3a4a34, 0x86806a)]
def mic():
    """The show's: a foam ball as big as a fist, on a stick. Held at the origin."""
    t = Thing(); foam = lambda T: rgb(0xb0782a) * (0.82 + 0.35 * noise(T.q, 260))[:, None]; q = Sign(120, 120, 0x9a3a2a).text('?', 60, 62, 104, 0xe8e0c0, 'serif'); f = picture(q.im, 0.062, 0.062, at0=(0, 0.031), old=0); side_ = picture(q.im, 0.062, 0.062, axes=(2, 1), at0=(0, 0.031), old=0)
    t.add(rod((0, -0.07, 0), (0, 0.15, 0), 0.0135, 10, 0.017), plain(0x1a1a1c, 0.05)).add(ball(0.052, 16, 1.0).placed(y=0), foam, y=0.140, d=1.4); t.add(box(0.062, 0.062, 0.062, 0.004), lambda T: np.where((np.abs(T.n[:, 0]) > 0.7)[:, None], side_(T), f(T)), y=0.062, d=3); return t
def map_sheet():
    im = earls_map(1991); w, h = 1.00, 0.62; s = sheet(lambda u, v: ((u - 0.5) * w, 0 * u, (v - 0.5) * h), 64, 3)
    if s.n[:, 1].mean() < 0: s = Shape(s.v, s.f[:, ::-1], -s.n)
    return Thing().add(s, flatprint(im, w, h), d=3.2)

# ---- his souvenirs ------------------------------------------------------------------------------------------------------------------
def gifts(R):
    X = GIFT; R.one(lining('z', -1.7, X - 2.2, X + 2.2, 0, H, 1), S.wall_(0), d=0.6); R.one(flat(X - 2.2, X + 2.2, -1.7, 1.8, 0), S.floor_, d=0.3); R.one(box(4.4, 0.055, 0.03, 0.005), wood(S.RAIL, 0), x=X, y=0.94, z=-1.685)
    R.add(table(1.9, 0.72, 0.80, 0x5a4028), X, 0, -0.75); R.add(Thing().add(S.cloth_over(1.94, 0.76, 0.24), cloth(0x26402e, 'plain', nap=0.12)), X, 0.806, -0.75); T_ = 0.812; r = np.random.default_rng(8)
    for i in range(6): R.place(S.PLUSH, X - 0.80 + i * 0.32, T_, -0.98 + 0.02 * (i % 2), r.uniform(-12, 12), grow=1.05, tint=1 - 0.1 * (i % 2))
    for j, z in enumerate((-0.76, -0.56)):
        for i in range(9): R.place(MUGS[(i + j) % 2], X - 0.80 + i * 0.20 + 0.06 * j, T_, z, 12 + r.uniform(-14, 14))
    im = Sign(1140, 200, 0x33241a).text("EARL'S  BIGFOOT  SOUVENIRS", 570, 104, 84, 0x9a8a5c, 'slant', wide=1060).im; R.one(box(1.9, 0.33, 0.030, 0.008), picture(im, 1.9, 0.33, at0=(0, 0.165), back=wood(0x33241a, 0), face=(0, 0, 1)), x=X, y=1.72, z=-1.684, d=1.3)
    for x in (-0.60, 0.0, 0.60): R.add(Thing().add(box(0.40, 0.56, 0.022, 0.006), wood(WALNUT, 1, wear=0.6), y=-0.30).add(S.CAST, lambda T: rgb(0x827e70) * (0.94 + 0.10 * noise(T.q, 30) - 0.20 * step(0.030, 0.008, T.q[:, 2]))[:, None], z=0.030, d=1.4, grow=0.86), X + x, 1.36, -1.688)
    R.lamp(X, 2.2, -0.4, 1.8, 0.6)

# ---- out of doors -------------------------------------------------------------------------------------------------------------------
def fir(h, seed):
    t = Thing(); r = np.random.default_rng(seed); t.add(rod((0, 0, 0), (0, h * 0.9, 0), h * 0.022, 7, h * 0.006), plain(0x4a3a2c, 0.2, 5)); n = 8
    for i in range(n):
        y = h * (0.12 + 0.80 * (i / n) ** 0.92); R_ = h * 0.21 * (1 - i / (n + 0.6)) ** 0.9; s = lathe([(R_, 0), (R_ * 0.5, h * 0.075), (0.0, h * 0.20)], 22, 80); a = np.arctan2(s.v[:, 0], s.v[:, 2]); q = np.hypot(s.v[:, 0], s.v[:, 2]) / R_; k = 1 + 0.26 * np.sin(a * 7 + seed + i * 2.2) * q; s.v[:, 0] *= k; s.v[:, 2] *= k; s.v[:, 1] -= h * 0.035 * q * (1 + np.sin(a * 7 + seed + i * 2.2))
        under = Shape(s.v, s.f[:, ::-1], -s.n); g = lambda T, c=r.uniform(0.85, 1.12): rgb(0x3f5f3a) * (c * (1 + 0.35 * noise(T.q * [1, 0.4, 1], 9) + 0.25 * step(0.5, 1.0, np.hypot(T.q[:, 0], T.q[:, 2]) / R_)))[:, None]; t.add(s, g, y=y, d=0.35).add(under, lambda T: rgb(0x24361f) * np.ones((len(T.q), 1)), y=y, d=0.12)
    return t
FIRS = []
def road(R):
    X = ROAD; mid = lambda z: X - 5.4 - 0.022 * z * z
    def ground(T):
        x, z = T.p[:, 0], T.p[:, 2]; u = x - mid(z); g_ = lerp(col(0x7a8a48), col(0x8f8a52), step(-0.2, 0.6, fbm(T.p, 0.8, 3))) * (1 + 0.22 * noise(T.p, 22) + 0.12 * noise(T.p, 5))[:, None]; dirt = col(0x9a8a6c) * (1 + 0.16 * noise(T.p, 14))[:, None]; tar = col(0x6a6c6c) * (1 + 0.10 * noise(T.p, 30) + 0.05 * fbm(T.p, 0.7))[:, None]
        o = lerp(g_, dirt, step(4.6, 3.9, np.abs(u) + 0.3 * noise(T.p, 2))); o = np.where((np.abs(u) < 3.3)[:, None], tar, o); o = np.where((np.abs(np.abs(u) - 3.0) < 0.06)[:, None], col(0xd0d0c4), o); return np.where(((np.abs(np.abs(u) - 0.14) < 0.055))[:, None], col(0xd0a838), o)
    out(R, Thing().add(flat(X - 20, X + 14, -17, 6, 0), ground, d=0.42)); out(R, Thing().add(panel(46, 15), picture(outdoors(1400, 460, 12, 0xa4c4dc, 0x7c9490, 0x46603a, 0x7a8a48, 0.66), 46, 15, old=0), d=0.32), X - 2, 2.6, -17.0)
    for i, (x, z, h) in enumerate(((2.6, -5.4, 9), (4.6, -4.2, 8), (6.8, -7.5, 11), (1.6, -9.5, 10), (4.0, -12.0, 12), (-12.6, -9.0, 10), (-14.5, -12.5, 12), (-1.2, -14.0, 11), (-15, -5.0, 9))): out(R, fir(h, i), X + x, 0, z, i * 40)
    s = Sign(720, 540, 0x5a3a22); s.rect(14, 14, 706, 526, 0x5a3a22, 0xe0d2a0, 6); s.text('HOME OF', 360, 92, 84, 0xe8dcb0, 'slant').text('BIGFOOT', 360, 204, 150, 0xe8dcb0, 'slant', wide=640).line([(60, 292), (660, 292)], 0xe0d2a0, 5).text("EARL'S GAS  BAIT  GIFTS", 360, 338, 50, 0xe8dcb0, 'sans', wide=620).text('JUST AHEAD', 360, 404, 50, 0xe8dcb0, 'sans').text('WE BELIEVE!', 360, 474, 66, 0xf0c84a, 'slant')
    t = Thing().add(box(1.86, 1.41, 0.05, 0.010), picture(s.im, 1.80, 1.35, at0=(0, 0.705), back=plain(0x5a3a22), face=(0, 0, 1)), y=1.40, d=1.6)
    for x in (-0.6, 0.6): t.add(box(0.10, 2.85, 0.10, 0.010), wood(0x7a5a3a, 1), x=x, z=-0.08)
    out(R, t, X + 0.75, 0, -1.7, yaw=-9); r = np.random.default_rng(2)
    for i in range(46): a, h = r.uniform(0, 6.28), r.uniform(0.16, 0.42); x, z = X + 0.75 + r.normal(0, 0.9), -1.75 + r.normal(0, 0.22); out(R, Thing().add(cut([(-0.012, 0), (0.012, 0), (0.05 * r.uniform(-1, 1), h)], 0.004), plain((0x8a9a4c, 0x9a9a58, 0x6a8440)[i % 3], 0.2)), x, 0, z, yaw=math.degrees(a))
def front(R):
    """The shop, in its first years: its lap siding clean, the pump out front, him by the door."""
    X = FRONT; hz = -2.0; sid = lambda T: col(0xc4b48c) * (1 - 0.38 * step(0.12, 0.0, np.mod(T.p[:, 1] / 0.19, 1)) + 0.04 * noise(T.p, 20) + 0.05 * fbm(T.p, 0.8))[:, None]
    grav = lambda T: lerp(col(0xa49a84), col(0x8a8a58), step(5.5, 8.0, np.abs(T.p[:, 0] - X) + noise(T.p, 1))) * (1 + 0.20 * noise(T.p, 26) + 0.08 * fbm(T.p, 1.2))[:, None]; out(R, Thing().add(flat(X - 14, X + 14, -13, 9, 0), grav, d=0.30)); out(R, Thing().add(panel(40, 17), picture(outdoors(1200, 510, 15, 0xa4c4dc, 0x7c9490, 0x46603a, 0x8a8a58, 0.60), 40, 17, old=0), d=0.30), X, 4.0, -13.0)
    door = (-0.55, 0.55, 0, 2.2); w1, w2 = (-4.6, -1.3, 0.9, 2.3), (1.3, 4.6, 0.9, 2.3); out(R, Thing().add(lining('z', 0, -5.6, 5.6, 0, 3.4, 1, [door, w1, w2]), sid, d=0.5), X, 0, hz)
    glas = lambda im, w, h: picture(im, w, h, old=0); refl = lambda s: outdoors(420, 200, s, 0x9ab4c0, 0x4a5c58, 0x26361f, 0x4a4a34, 0.75)
    for k, (a, b, c, d_) in enumerate((w1, w2)):
        out(R, Thing().add(panel(b - a, d_ - c), lambda T, q=glas(refl(20 + k), b - a, d_ - c): q(T) * 0.62, d=0.5), X + (a + b) / 2, (c + d_) / 2, hz - 0.10)
        for x in (a - 0.05, (a + b) / 2, b + 0.05): out(R, Thing().add(box(0.10, d_ - c + 0.1, 0.06, 0.006), plain(0xe0d8c0)), X + x, c - 0.05, hz + 0.0)
        for y in (c - 0.10, d_): out(R, Thing().add(box(b - a + 0.2, 0.10, 0.07, 0.006), plain(0xe0d8c0)), X + (a + b) / 2, y, hz + 0.0)
    dr = Thing().add(box(1.10, 2.2, 0.05, 0.006), plain(0x7a2a20)).add(panel(0.78, 1.15), lambda T, q=glas(refl(31), 0.78, 1.15): q(T) * 0.6, y=1.42, z=0.030, d=0.8).add(rod((0.42, 0.95, 0.05), (0.42, 1.20, 0.05), 0.014, 7), metal(0x9a9a92)); im = Sign(200, 90, 0xe8e0c8).text('OPEN', 100, 48, 66, 0x9a2418, 'sans').im; dr.add(panel(0.32, 0.145), picture(im, 0.32, 0.145, old=0), y=1.55, z=0.036, d=2.4); out(R, dr, X, 0, hz - 0.06)
    out(R, Thing().add(box(11.7, 0.22, 0.30, 0.02), plain(0x8a2c20)), X, 3.36, hz + 0.02); s = Sign(1280, 460, 0x3f2a1a).rect(12, 12, 1268, 448, 0x3f2a1a, 0xe0c878, 8).text('HOME OF', 640, 84, 84, 0xe8dcb0, 'slant').text('BIGFOOT', 640, 212, 170, 0xf0d060, 'slant', wide=900).text('GAS · GIFTS · BAIT', 640, 342, 72, 0xe8dcb0, 'sans', wide=860).text('E. PRUITT, PROP.  EST. 1989', 640, 412, 38, 0xe8dcb0, 'sans')
    out(R, Thing().add(box(3.9, 1.40, 0.10, 0.012), picture(s.im, 3.86, 1.36, at0=(0, 0.70), back=plain(0x3f2a1a), face=(0, 0, 1), old=0), d=1.1), X, 3.05, hz + 0.16)
    p = Thing().add(box(0.62, 0.16, 0.48, 0.02), plaster(0x9a968a)).add(box(0.50, 1.42, 0.36, 0.03), plain(0xb42c1c, 0.05), y=0.16); f = Sign(200, 170, 0x16181a); [f.rect(16, 14 + 52 * i, 184, 54 + 52 * i, 0xe0dcc8).text(n, 100, 35 + 52 * i, 34, 0x1a1612, 'sans') for i, n in enumerate(('11.20', '10.0', '1.12 9'))]
    p.add(panel(0.40, 0.34), picture(f.im, 0.40, 0.34, old=0), y=1.24, z=0.185, d=2.2).add(box(0.44, 0.22, 0.30, 0.03), plain(0xe8e4d4), y=1.58).add(tube(curve([(0.26, 1.05, 0.05), (0.34, 0.75, 0.10), (0.36, 0.42, 0.12), (0.30, 0.62, 0.14), (0.28, 1.0, 0.12)], 15), 0.018, 7), plain(0x1a1a1a)); [p.add(box(0.03, 1.40, 0.37, 0.004), plain(0xe8e4d4), x=s_ * 0.24, y=0.17) for s_ in (-1, 1)]; out(R, p, X - 1.9, 0, 1.0, yaw=14)
    out(R, S.bigfoot(), X + 1.05, 0, hz + 0.62, yaw=-6); [out(R, fir(h, 30 + i), X + x, 0, z, yaw=i * 50) for i, (x, z, h) in enumerate(((-7.6, -5.5, 11), (-4.2, -8.0, 13), (3.4, -8.0, 12), (7.4, -5.0, 11), (0.2, -9.5, 12)))]
    ice = Thing().add(box(1.2, 1.5, 0.66, 0.02), plain(0xdcdcd0)).add(panel(1.0, 0.30), picture(Sign(400, 120, 0x2a5a94).text('ICE', 200, 62, 104, 0xe8f0f4, 'sans', wide=240).im, 1.0, 0.30, old=0), y=1.28, z=0.332, d=1.4); out(R, ice, X - 4.6, 0, hz + 0.42)

if __name__ == '__main__':
    R = Room('bigfoot', 2048, eyes((-1.4, 1.2, -0.2, 2.2), (GIFT - 1.0, GIFT + 1.0, 0.2, 1.5), (ROAD - 1.0, ROAD + 1.4, 2.4, 4.4), (FRONT - 2.0, FRONT + 2.0, 5.0, 8.0), step=0.8, heights=(1.0, 1.45, 1.9)), {'pivots': PIVOTS, 'ghosts': ('crew1', 'crew2', 'crew3', 'pot', 'mic', 'map', 'mine')})
    counter_(R); gifts(R); road(R); front(R)
    for i, x in enumerate((0.02, 0.23, 0.44)): grp(R, 'crew%d' % (i + 1), MUGS[i % 2], (x, CT, KZ + 0.02 + 0.03 * (i % 2)), 14 + 24 * (i - 1))
    for i, (n, t) in enumerate((('pot', coffee_pot()), ('mic', mic()), ('map', map_sheet()), ('mine', MUGS[0]))): grp(R, n, t, (110 + i * 6, 0, 0))
    R.info.update(counter=[KX, KZ, CT], window=list(WIN) + [B], gift=GIFT, road=ROAD, front=FRONT); R.bake(sys.argv[1] if len(sys.argv) > 1 else None, ao=0.72, reach=0.8)
