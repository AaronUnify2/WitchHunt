"""The training film's other two places (Dec 25; Aaron's notes, docs/TRAINING_FILM_NOTES.md): the call centre, a military cavern of
steel and light with forty office desks in it, each with its fabric partition, its phone and its mug; and the break room, about x REST.
+z is the camera's side, y 0 the front floor. The desks climb away from us in ROWS steps. Who sits at them, the great screen and the
lamp on each desk are the game's (src/render/trainingCalls.js), which reads where they go from the file's header.
"""
from training import *
from unlit import bulge

REST = 40.0
ROWS, DEEP, RISE = 5, 2.4, 0.5
AISLE, WIDE = 1.85, 1.9
SIDE, BACK, TOP = 10.0, -13.6, 10.2
HOOP = 6.5  # how high the ring of light hangs
HULL, HULL2, EDGE, FABRIC = 0x5a6872, 0x3c4852, 0x9adce6, 0xa39b86
SEATS_AT = [(s * (AISLE + WIDE * i), k) for k in range(ROWS) for i in range(4) for s in (-1, 1)]
z_of = lambda k: -DEEP * k
y_of = lambda k: RISE * k

def hull(c, rib=0.6, axis=2):
    """Plates of steel, a seam between each, riveted, darker toward the top."""
    def f(T):
        u, y = T.p[:, axis], T.p[:, 1]; a = np.abs(np.mod(u / rib, 1) - 0.5); b = np.abs(np.mod(y / 1.7, 1) - 0.5); seam = np.maximum(step(0.482, 0.495, a), step(0.490, 0.497, b)); n = hashed(np.floor(u / rib) + 7 * np.floor(y / 1.7), 2)
        return col(c) * ((1 + 0.10 * (n - 0.5) + 0.05 * noise(T.p, 30)) * (1 - 0.45 * seam) * (1 - 0.45 * step(3.5, TOP, y)))[:, None]
    return f
def deck(T):
    g = np.maximum(step(0.490, 0.498, np.abs(np.mod(T.p[:, 0] / 1.2, 1) - 0.5)), step(0.490, 0.498, np.abs(np.mod(T.p[:, 2] / 1.2, 1) - 0.5)))
    return col(0x3c444a) * ((1 + 0.07 * noise(T.p, 60) + 0.05 * fbm(T.p, 1.2)) * (1 - 0.35 * g))[:, None]

def station():
    """A desk that could be in any office, on a steel plinth: seen from its front. Who's at it sits behind, at z -0.62."""
    t = Thing().add(box(1.62, 0.60, 0.05, 0.008), steelish(0x5a666e), y=0.06, z=0.31).add(box(1.40, 0.026, 0.014, 0.002), plain(EDGE, 0.0), y=0.575, z=0.338)
    t.add(box(1.66, 0.038, 0.74, 0.010), wood(VENEER, 0, wear=0.0, vary=0.10), y=0.70)
    p = cloth(FABRIC, 'knit'); t.add(box(0.045, 1.10, 0.92, 0.008), p, x=WIDE / 2 - 0.045, y=0.0, z=-0.06).add(box(0.055, 0.03, 0.94, 0.006), plain(CREAM), x=WIDE / 2 - 0.045, y=1.10, z=-0.06)
    m = steelish(0xbdb49c); t.add(box(0.37, 0.31, 0.12, 0.016), m, x=-0.57, y=0.79, z=0.02, yaw=-14).add(box(0.27, 0.23, 0.20, 0.03), m, x=-0.605, y=0.81, z=0.155, yaw=-14).add(box(0.24, 0.05, 0.24, 0.01), m, x=-0.57, y=0.74, z=0.05, yaw=-14)
    for i in range(3): t.add(box(0.15, 0.010, 0.006, 0.001), plain(0x5e584c), x=-0.63, y=0.90 + i * 0.03, z=0.256, yaw=-14)
    t.add(cut([(-0.10, 0), (0.10, 0), (0.10, 0.03), (-0.10, 0.075)], 0.18, 0.006, 40).placed(yaw=90), steelish(0xc9c1ac), x=0.40, y=0.74, z=0.10).add(box(0.05, 0.035, 0.20, 0.014), steelish(0xc9c1ac), x=0.34, y=0.80, z=0.10)
    t.add(rod((0.60, 0.74, 0.20), (0.60, 1.24, 0.20), 0.009, 6), metal(0x9aa0a4)).add(drum(0.036, 0.02, 12, 0.003), plain(0x24282c), x=0.60, y=1.23, z=0.20)
    return t.add(pillow(0.44, 0.50, 0.09, 0.5), cloth(0x4c5f6c, 'knit'), y=0.88, z=-0.88, pitch=-6)
def tissues():
    t = Thing().add(box(0.23, 0.085, 0.12, 0.004), plain(0x5a8a94)).add(box(0.10, 0.002, 0.05, 0.0005), plain(0x1a2024), y=0.085)
    return t.add(sheet(lambda u, v: ((u - 0.5) * (0.09 + 0.05 * v) + 0.02 * np.sin(v * 5), 0.085 + 0.085 * v * (1 - 0.25 * np.abs(u - 0.5)), 0.014 * np.sin(u * 9 + v * 3)), 7, 5, 0.002), plain(0xe8e8e4))
def snapshot():
    s = Sign(120, 90, 0x8fb0c0).rect(0, 52, 120, 90, 0x6a8a4a)
    for x, h, c in ((38, 40, 0x7a3a34), (62, 46, 0x34506a), (84, 26, 0xc8a040)): s.rect(x - 8, 78 - h * 0.62, x + 8, 82, c).rect(x - 5, 78 - h * 0.62 - 12, x + 5, 78 - h * 0.62, 0xd8b098)
    return frame(s.im, 0.13, 0.10, 0.012, 0x8a6a3a)

def centre(R):
    R.one(flat(-SIDE, SIDE, 0.5, 9.0, 0), deck, d=0.13)
    for k in range(ROWS):
        y, z0 = y_of(k), z_of(k) + 0.5; z1 = z0 - DEEP if k < ROWS - 1 else BACK
        R.one(flat(-SIDE, SIDE, z1, z0, y), deck, d=0.13)
        if k: R.one(lining('z', z0, -SIDE, SIDE, y - RISE, y, 1), hull(HULL, 1.2, 0), d=0.13)
        for s in (-1, 1): R.one(box(SIDE - 1.05, 0.035, 0.05, 0.004), plain(EDGE, 0.0), x=s * (SIDE + 1.05) / 2, y=y - 0.005, z=z0 + 0.005, glow=True, d=0.10)
        if k:  # steps up the middle
            for i in range(2): R.one(box(2.0, RISE / 3 * (i + 1), 0.30, 0.006), steelish(0x6a757c), y=y - RISE, z=z0 + 0.45 - 0.30 * i, d=0.25)
    # The plinth's walls, the roof, what holds it up.
    R.one(lining('z', BACK, -SIDE, SIDE, 2.0, TOP, 1), hull(HULL2, 1.2, 0), d=0.13); R.one(flat(-SIDE, SIDE, BACK, 9.0, TOP, False), plain(0x161b20), d=0.05)
    for s in (-1, 1):
        R.one(lining('x', s * SIDE, BACK, 9.0, 0, TOP, -s), hull(HULL, 1.2, 2), d=0.13)
        for i in range(8):
            z = 6.0 - i * 2.6; R.one(box(0.55, TOP, 0.50, 0.03), steelish(0x59656e), x=s * (SIDE - 0.2), z=z, d=0.12); R.one(box(0.03, 6.4, 0.09, 0.003), plain(EDGE, 0.0), x=s * (SIDE - 0.49), y=1.4, z=z, glow=True, d=0.10)
    for i in range(7): z = 4.0 - i * 2.8; R.one(box(2 * SIDE, 0.55, 0.22, 0.01), steelish(0x39434a), y=TOP - 1.0, z=z, d=0.12)
    # A ring of light over them all, as big as the one outside.
    def hoop(r, w, n=56): a = np.linspace(0, 2 * math.pi, n + 1)[:-1]; return tube([(r * math.cos(k), 0, r * math.sin(k)) for k in a], w, 8, closed=True)
    R.one(hoop(3.9, 0.15), plain(0xe8fbff, 0.0), y=HOOP - 0.24, z=-4.2, pitch=14, glow=True, d=0.12); R.one(hoop(3.9, 0.26), steelish(0x59656e), y=HOOP, z=-4.26, pitch=14, d=0.10)
    for a in range(6): c, s = 3.9 * math.cos(a * 1.0472), 3.9 * math.sin(a * 1.0472); y = HOOP - s * math.sin(math.radians(14)); R.one(rod((c, y, -4.26 + s * 0.97), (c, TOP, -4.26 + s * 0.97), 0.03, 6), metal(0x59656e), d=0.12)
    # The great screen's frame, and under it a lamp for every call there is.
    for x, w, y, h in ((0, 13.0, 8.55, 0.22), (0, 13.0, 3.93, 0.22), (-6.4, 0.22, 4.15, 4.4), (6.4, 0.22, 4.15, 4.4)): R.one(box(w, h, 0.30, 0.02), steelish(0x6a757c), x=x, y=y, z=BACK + 0.18, d=0.14)
    INFO2['screen'] = [0, 6.35, BACK + 0.10, 12.6, 4.4]
    # Somewhere to watch from: a lit room in the wall, high on the left.
    R.one(box(0.22, 0.30, 5.6, 0.02), steelish(0x6a757c), x=-SIDE + 1.9, y=4.0, z=-6.2, d=0.2); R.one(box(0.22, 0.26, 5.6, 0.02), steelish(0x6a757c), x=-SIDE + 1.9, y=6.5, z=-6.2, d=0.2)
    for z in (-9.0, -7.1, -5.3, -3.4): R.one(box(0.20, 2.3, 0.16, 0.02), steelish(0x6a757c), x=-SIDE + 1.9, y=4.25, z=z, d=0.2)
    R.one(flat(-SIDE, -SIDE + 1.9, -9.0, -3.4, 4.28), carpet(CARPET), d=0.15); R.one(flat(-SIDE, -SIDE + 1.9, -9.0, -3.4, 6.52, False), plain(CREAM), d=0.1); R.one(box(1.9, 0.30, 5.6, 0.02), steelish(0x59656e), x=-SIDE + 0.95, y=3.98, z=-6.2, d=0.12)
    R.one(box(0.02, 2.24, 5.5, 0.001), plain(0xd8b888, 0.05), x=-SIDE + 0.55, y=4.28, z=-6.2, glow=True, d=0.12)
    for z in (-9.0, -3.4): R.one(box(1.9, 2.3, 0.05, 0.004), plain(0xb8a078), x=-SIDE + 0.95, y=4.25, z=z, d=0.12)
    # The desks (the game puts one down at each: 'station'). Now and then a plant, somebody's family, a box of tissues.
    tis, pic, mugs = tissues(), snapshot(), [mug(c) for c in (0x3f6e70, 0x8a3a30, 0xc8bfa8)]; rng = np.random.default_rng(5)
    for i, (x, k) in enumerate(SEATS_AT):
        y, z = y_of(k), z_of(k); R.block(box(1.62, 0.72, 0.6, 0.0), x, y, z); R.place(mugs[i % 3], x + rng.uniform(-0.08, 0.10), y + 0.738, z + rng.uniform(0.12, 0.24), rng.uniform(0, 360))
        if i % 3 == 1: R.place(tis, x + 0.12, y + 0.738, z + 0.14, rng.uniform(-20, 20))
        if i % 4 == 2: R.place(pic, x - 0.16, y + 0.80, z + 0.20, 180 + rng.uniform(-20, 20))
INFO2 = {}

def rest_chair(c):
    t = Thing().add(sheet(lambda u, v: ((u - 0.5) * 0.46, 0.45 + np.where(v < 0.5, 0.03 * (2 * v - 0.6) ** 2, 0) + np.clip(v - 0.5, 0, 1) * 0.80, 0.21 - 0.84 * np.clip(v, 0, 0.5) - 0.14 * np.clip(v - 0.5, 0, 1) - 0.03 * np.sin(math.pi * u) * (v > 0.5)), 9, 15, 0.014), plain(c, 0.05))
    for s in (-1, 1): t.add(tube(curve([(s * 0.21, 0.02, 0.20), (s * 0.20, 0.42, 0.17), (s * 0.20, 0.43, -0.16), (s * 0.21, 0.02, -0.22)], 14), 0.011, 6), metal(0x9aa0a4))
    return t
def coffee():
    t = Thing().add(box(0.30, 0.05, 0.36, 0.012), plain(0x24262a)).add(box(0.30, 0.40, 0.12, 0.012), plain(0x2c2e32), z=-0.12).add(box(0.30, 0.12, 0.34, 0.014), plain(0x2c2e32), y=0.29)
    t.add(lathe([(0, 0.0), (0.066, 0.0), (0.078, 0.06), (0.060, 0.13), (0.064, 0.15), (0, 0.15)], 20, 50), plain(0x1c0f08, 0.05), y=0.055, z=0.05).add(tube(curve([(0.066, 0.18, 0.05), (0.125, 0.17, 0.05), (0.12, 0.09, 0.05), (0.075, 0.08, 0.05)], 10), 0.009, 6), plain(0x141416))
    return t.add(box(0.05, 0.022, 0.01, 0.003), plain(0xff6a30, 0.0), x=0.08, y=0.33, z=0.172)
def clock():
    """Six minutes past two: what the camera at the ring says, the night it's opened (opening.coldOpen)."""
    def f(T): r = np.hypot(T.q[:, 0], T.q[:, 2]); a = np.arctan2(T.q[:, 0], -T.q[:, 2]); tick = (np.abs(np.mod(a / (math.pi / 6) + 0.5, 1) - 0.5) < 0.05) & (r > 0.105) & (r < 0.125); return np.where(tick[:, None], col(0x1a1a1a), col(0xe8e4d6))
    t = Thing().add(lathe([(0, 0), (0.15, 0), (0.155, 0.02), (0.145, 0.034), (0.138, 0.028), (0, 0.028)], 36, 50).placed(pitch=90), f, d=1.6)
    for a, l, w in ((-63, 0.075, 0.010), (-36, 0.112, 0.007)): t.add(box(w, l, 0.004, 0.001), plain(0x161616), z=0.032, roll=a)
    return t
# The set on its trolley, wheeled in for the film and left on (the game stands it there after the film's over: trainingCalls.js night()).
CART = dict(at=[REST + 1.844, 0, 0.53], yaw=-58, screen=[0, 1.335, 0.17, 0.53, 0.40])  # its foot's middle; the glass on it: x, y, z, how wide, how tall
def cart():
    t = Thing(); st = metal(0x6a6e70, brushed=0.2); W, D = 0.76, 0.52; x0, y0, z0, sw, sh_ = CART['screen']
    for x in (-1, 1):
        for z in (-1, 1): t.add(box(0.032, 0.98, 0.032, 0.004), st, x=x * (W / 2 - 0.02), y=0.07, z=z * (D / 2 - 0.02)).add(drum(0.035, 0.026, 14).placed(roll=90), plain(0x17181a), x=x * (W / 2 - 0.02) + 0.013, y=0.036, z=z * (D / 2 - 0.02))
    for y in (0.14, 0.56, 1.03): t.add(box(W, 0.026, D, 0.004), st, y=y)
    vcr = plain(0x1b1c1f, 0.05); t.add(box(0.43, 0.095, 0.31, 0.006), vcr, y=0.586, z=0.06).add(box(0.20, 0.024, 0.006, 0.002), plain(0x08090a), x=-0.07, y=0.636, z=0.216).add(box(0.085, 0.022, 0.005, 0.001), plain(0x1f5a44), x=0.13, y=0.612, z=0.216)
    t.add(tube(curve([(0.10, 0.63, -0.09), (0.12, 0.80, -0.30), (0.10, 1.02, -0.32), (0.06, 1.20, -0.24)], 20), 0.005, 6), plain(0x101113))
    blk = plain(0x1f2023, 0.06); b = 1.056; t.add(box(0.68, 0.545, 0.13, 0.016), blk, y=b, z=0.10).add(box(0.60, 0.46, 0.18, 0.03), blk, y=b + 0.03, z=-0.05).add(box(0.42, 0.33, 0.14, 0.03), blk, y=b + 0.08, z=-0.19)
    def face(T):
        x, y = T.q[:, 0], T.q[:, 1] - (y0 - b - 0.2725); q = np.maximum(np.abs(np.column_stack([x, y])) - [sw / 2 - 0.03, sh_ / 2 - 0.03], 0); d = np.hypot(q[:, 0], q[:, 1]) - 0.03; o = rgb(0x26272a) * (0.96 + 0.06 * noise(T.q, 90))[:, None]
        o = np.where((d < 0.016)[:, None], rgb(0x0e0f10), o); o = np.where((d < 0.0)[:, None], rgb(0x1a2022), o); g = (y < -sh_ / 2 - 0.028) & (np.abs(x) > 0.12); return np.where(g[:, None], o * (0.45 + 0.8 * (np.mod(x / 0.008, 1) < 0.5))[:, None], o)
    t.add(panel(0.665, 0.53), face, y=b + 0.2725, z=0.167, d=1.6)
    for i in range(5): t.add(box(0.016, 0.008, 0.006, 0.002), plain(0x3a3b3f), x=(i - 2) * 0.030, y=b + 0.020, z=0.168)
    return t
def left_on():
    """What's on it: the film's last picture (art/training_end.png, out of the game: opening.training as the scissors shut)."""
    p = os.path.join(HERE, 'art', 'training_end.png'); im = Image.open(p).convert('RGB') if os.path.exists(p) else img(np.random.default_rng(1).random((96, 128, 3)) * 0.5)
    _, _, _, w, h = CART['screen']; return Thing().add(bulge(w, h), picture(im, w, h, old=0), d=2.6)
RESTERS = [-2.10, -1.40, -0.70, 0.0, 0.70, 1.40, 2.10]
def rest(R):
    X = REST; w, b, f = 3.6, -0.95, 4.2; checks = lambda T: np.where(((np.floor(T.p[:, 0] / 0.4) + np.floor(T.p[:, 2] / 0.4)) % 2 < 1)[:, None], col(0xb4ab96), col(0x98a09c)) * (1 + 0.05 * noise(T.p, 40))[:, None]
    R.one(flat(X - w, X + w, b, f, 0), checks, d=0.45); R.one(flat(X - w, X + w, b, f, 2.6, False), tiles, d=0.3); R.one(lining('z', b, X - w, X + w, 0, 2.6, 1), wall(CREAM, 0.95), d=0.55)
    for s in (-1, 1): R.one(lining('x', X + s * w, b, f, 0, 2.6, -s), wall(CREAM, 0.95), d=0.35)
    for x in (-1.7, 1.7): R.add(troffer(), X + x, 2.555, 1.2)
    seat = rest_chair(0xb4643a)
    for x in RESTERS: R.place(seat, X + x, 0, -0.48)
    R.add(clock(), X, 2.10, b + 0.01)
    # A telephone on the wall, over their heads.
    t = Thing().add(box(0.20, 0.27, 0.07, 0.018), steelish(0xc9c1ac)).add(box(0.055, 0.25, 0.05, 0.022), steelish(0xc9c1ac), x=-0.055, y=0.01, z=0.055)
    for i in range(12): t.add(box(0.020, 0.018, 0.012, 0.003), plain(0xefeadc), x=0.018 + (i % 3) * 0.026, y=0.15 - (i // 3) * 0.028, z=0.040, d=2)
    a = np.linspace(0, 1, 80); path = curve([(-0.055, 0.0, 0.06), (-0.075, -0.16, 0.05), (0.01, -0.24, 0.045), (0.06, -0.10, 0.04), (0.05, 0.0, 0.04)], 80); t.add(tube(path + np.column_stack([0.008 * np.sin(a * 150), 0 * a, 0.008 * np.cos(a * 150)]), 0.003, 4), steelish(0xc9c1ac))
    R.add(t, X + 1.05, 1.62, b + 0.035); INFO2['bell'] = [X + 1.12, 1.855, b + 0.085]
    # The counter at the end, and the machine.
    R.one(box(0.62, 0.86, 1.6, 0.010), wood(VENEER, 1, wear=0.0, vary=0.10), x=X + w - 0.33, z=0.9); R.one(box(0.68, 0.04, 1.66, 0.010), plain(0xcfc7b4), x=X + w - 0.33, y=0.86, z=0.9); R.add(coffee(), X + w - 0.30, 0.90, 0.6, -62)
    for i in range(4): R.add(mug((0x3f6e70, 0x8a3a30, 0xc8bfa8, 0x3f6e70)[i]), X + w - 0.42 + 0.10 * (i % 2), 0.90, 1.0 + i * 0.09, i * 70)
    R.one(box(1.5, 0.04, 0.55, 0.012), wood(VENEER, 0, wear=0.0, vary=0.10), x=X - 0.2, y=0.38, z=1.02); [R.one(box(0.05, 0.38, 0.45, 0.004), wood(VENEER, 1, wear=0.0, vary=0.10), x=X - 0.2 + s * 0.62, z=1.02) for s in (-1, 1)]
    R.add(tissues(), X + 0.10, 0.42, 1.04, 12); R.add(papers(4, 3, 0.21, 0.28, c=0xc8b8a0), X - 0.5, 0.42, 1.02, 10)

if __name__ == '__main__':
    R = Room('calls', 2048, eyes((-3.0, 4.0, 1.2, 8.0), (-1.0, 1.0, 1.2, 8.0), step=2.4, heights=(1.2, 2.2, 4.6)) + eyes((REST - 1.0, REST + 1.0, 2.6, 3.8), step=0.9, heights=(0.95, 1.4)))
    centre(R); rest(R); R.lamp(0, 7.0, -4.2, 5.0, 0.5, (0.86, 1.0, 1.08))
    cup = mug(0x3f6e70); [R.add(Thing().put(cup), 80, 0, 0, group='cup')]
    R.add(station(), 104, 0, 0, group='station'); headset_ = headset(); headset_.add(tube(curve([(0.098, -0.012, 0.012), (0.088, -0.050, 0.060), (0.040, -0.066, 0.108)], 10), 0.003, 6), plain(0x1a1b1d)).add(ball(0.0085, 8), plain(0x101113), x=0.036, y=-0.066, z=0.110); R.add(headset_, 88, 0, 0, group='headset')
    gun = Thing().add(box(0.045, 0.075, 0.52, 0.008), plain(0x1c1e1f), y=0).add(rod((0, 0.045, 0.24), (0, 0.045, 0.52), 0.011, 6), plain(0x141516)).add(box(0.036, 0.19, 0.065, 0.006), plain(0x17191a), y=-0.17, z=0.04, pitch=-12).add(box(0.040, 0.10, 0.22, 0.012), plain(0x1c1e1f), y=-0.045, z=-0.34); R.add(gun, 96, 0, 0, group='rifle')
    R.add(cart(), 112, 0, 0, group='cart'); R.add(left_on(), 120, 0, 0, group='still')
    R.info.update(INFO2); R.info.update(pivots={'cup': [80, 0, 0], 'headset': [88, 0, 0], 'rifle': [96, 0, 0], 'station': [104, 0, 0], 'cart': [112, 0, 0], 'still': [120, 0, 0]}, cart=CART, rows=[[y_of(k), z_of(k)] for k in range(ROWS)], stations=[[round(x, 3), k] for x, k in SEATS_AT], lamp=[0.60, 1.285, 0.20], rest=REST, resters=RESTERS, gallery=[-SIDE + 1.25, 4.28, -6.2], back=[y_of(ROWS - 1), BACK + 1.0])
    R.bake(sys.argv[1] if len(sys.argv) > 1 else None, ao=0.62, reach=0.9)
