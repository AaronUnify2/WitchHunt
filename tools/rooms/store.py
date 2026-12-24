"""Earl's store: a filling station that turned into a Bigfoot shop. x: to your right as you come in at the door, z toward
the road, y 0 the floor. (The data's x runs the other way: src/data/gasStation.json is written facing the road, so its x is
this one's, turned round.)"""
import json, sys
from pieces import *
from prints import *
from carving import bigfoot

D = json.load(open(os.path.join(HERE, '../../src/data/gasStation.json'))); BL, ST, OF, SR = D['building'], D['store'], D['office'], D['stockroom']
H, Z0, ZP, Z1 = BL['height'], BL['z0'], BL['partitionZ'], BL['z1']; T_ = BL['wall'] / 2 + 0.012
E, W, S, N, PS, PN = 8 - T_, -8 + T_, Z1 - T_, Z0 + T_, ZP + T_, ZP - T_
FY = 0.021
WALL, WAINSCOT, RAIL, STEEL, SHELFC = 0x4e503e, 0x3c2a1c, 0x2a1c14, 0x3a3e3c, 0x4a4c3e
R = Room('store', 2048, eyes((-6.6, 7.3, -9.9, -3.5), (0.6, 7.4, -14.4, -11.1), (-7.0, -0.6, -14.4, -11.1), (-6, 6, -2.2, -0.4)))

# ---- the shell --------------------------------------------------------------------------------------------------------------
def shell(shape, paint, d=0.42): shape.again(); R.one(shape, paint, d=d)
def wall_(along, wains=True):
    p = plaster(WALL, 0.35); w = wood(WAINSCOT, 1, 0.16, vary=0.24, wear=0, scuff=0.5)
    def f(T):
        o = p(T); y = T.p[:, 1]
        if wains: o = np.where((y < 0.96)[:, None], w(T), o)
        return o * (1 - 0.30 * step(0.5, 0.0, y) * (0.6 + 0.4 * noise(T.p, 2.5)))[:, None]
    return f
door = (-BL['door']['x'] - BL['door']['width'] / 2, -BL['door']['x'] + BL['door']['width'] / 2, 0, 2.3)
wins = [(-w['x1'], -w['x0'], BL['windowSill'], BL['windowTop']) for w in BL['windows']]
od, sd, bd = ((-BL[k]['x'] - BL[k]['width'] / 2, -BL[k]['x'] + BL[k]['width'] / 2, 0, 2.1) for k in ('officeDoor', 'stockDoor', 'backDoor'))
shell(lining('z', S, W, E, 0, H, -1, [door, *wins]), wall_(0)); shell(lining('z', PS, W, E, 0, H, 1, [od, sd]), wall_(0)); shell(lining('x', W, PS, S, 0, H, 1), wall_(2)); shell(lining('x', E, PS, S, 0, H, -1), wall_(2))
back = lambda k: wall_(k, False); s_ = T_
for a, b, holes in ((s_, E, [od]), (W, -s_, [sd])): shell(lining('z', PN, a, b, 0, H, -1, holes), back(0), 0.40)
shell(lining('z', N, s_, E, 0, H, 1), back(0), 0.40); shell(lining('z', N, W, -s_, 0, H, 1, [bd]), back(0), 0.40)
shell(lining('x', E, N, PN, 0, H, -1), back(2), 0.40); shell(lining('x', W, N, PN, 0, H, 1), back(2), 0.40); shell(lining('x', s_, N, PN, 0, H, 1), back(2), 0.40); shell(lining('x', -s_, N, PN, 0, H, -1), back(2), 0.40)
def floor_(T):
    """Cream and oxblood squares; a path worn from the door to the till and down the middle; the back rooms' bare boards."""
    o = lino(0x474334, 0x33201a, 0.30, 0.24)(T); x, z = T.p[:, 0], T.p[:, 2]; lane = np.exp(-((x + 1.6) / 0.8) ** 2) * (z < -3) + np.exp(-((z + 4.0) / 0.7) ** 2) * (x > -2) * (x < 5); o = o * (1 - 0.22 * np.clip(lane, 0, 1) * (0.7 + 0.3 * noise(T.p, 3)))[:, None]
    return o * (1 - 0.35 * step(0.35, 0.8, fbm(T.p + 40, 0.8, 4)))[:, None]
for a, b, c, d in ((W, E, PS, S),): shell(flat(a, b, c, d, FY), floor_, 0.85)
bare = wood(0x6a5038, 0, 0.14, vary=0.25, wear=0, scuff=0.4); shell(flat(s_, E, N, PN, FY), bare, 0.42); shell(flat(W, -s_, N, PN, FY), lambda T: rgb(0x45443e) * (0.95 + 0.10 * noise(T.p, 30) - 0.28 * step(0.1, 0.7, fbm(T.p, 0.9, 4)))[:, None], 0.36)
for od_, f in ((od, 0), (sd, 0)): shell(flat(od_[0], od_[1], PN, PS, FY + 0.001), lambda T: rgb(0x2a2420) * (1 + 0.1 * noise(T.p, 30))[:, None])
def ceiling(T):
    x, z = T.p[:, 0] / 1.2, T.p[:, 2] / 0.6; e = np.minimum((0.5 - np.abs(np.mod(x, 1) - 0.5)) * 1.2, (0.5 - np.abs(np.mod(z, 1) - 0.5)) * 0.6); st = step(0.35, 0.75, fbm(T.p + 3, 0.7, 4)); ring_ = np.exp(-((st - 0.45) / 0.14) ** 2)
    o = rgb(0x605e50) * (0.90 + 0.14 * hashed(np.floor(x) * 13 + np.floor(z) * 29) - 0.16 * (noise(T.p, 55) > 0.45))[:, None]; o = o * (1 - 0.18 * st - 0.30 * ring_)[:, None] * np.array([1, 0.96, 0.86]) ** ring_[:, None]; return np.where((e < 0.016)[:, None], rgb(0x35352e), o)
shell(flat(W, E, PS, S, H - 0.012, False), ceiling, 0.26); shell(flat(s_, E, N, PN, H - 0.012, False), ceiling, 0.24); shell(flat(W, -s_, N, PN, H - 0.012, False), ceiling, 0.24)
def strip(axis, at, a, b, f, y=0.0, h=0.10, c=RAIL, t=0.022):
    if b - a < 0.02: return
    if axis == 'z': R.one(box(b - a, h, t, 0.005), wood(c, 0, scuff=0.4), x=(a + b) / 2, y=y, z=at + f * t / 2, d=0.7)
    else: R.one(box(t, h, b - a, 0.005), wood(c, 2, scuff=0.4), x=at + f * t / 2, y=y, z=(a + b) / 2, d=0.7)
for y, h, t in ((0, 0.12, 0.022), (0.94, 0.055, 0.030)):
    strip('x', W, PS, S, 1, y, h, t=t); strip('x', E, PS, S, -1, y, h, t=t)
    for a, b in ((W, door[0] - 0.08), (door[1] + 0.08, E)): (strip('z', S, a, b, -1, y, h, t=t) if y == 0 else [strip('z', S, p, q, -1, y, h, t=t) for p, q in ((a, wins[1][0] - 0.07) if b < 0 else (a, wins[0][0] - 0.07), (wins[1][1] + 0.07, b) if b < 0 else (wins[0][1] + 0.07, b))])
    for a, b in ((W, sd[0] - 0.09), (sd[1] + 0.09, od[0] - 0.09), (od[1] + 0.09, E)): strip('z', PS, a, b, 1, y, h, t=t)
for a, b, q in ((s_, E, [od]), (W, -s_, [sd])):
    strip('z', PN, a, q[0][0] - 0.09, -1); strip('z', PN, q[0][1] + 0.09, b, -1)
strip('z', N, s_, E, 1); strip('z', N, W, bd[0], 1); strip('z', N, bd[1], -s_, 1); strip('x', E, N, PN, -1); strip('x', W, N, PN, 1); strip('x', s_, N, PN, 1); strip('x', -s_, N, PN, -1)
def casing(u0, u1, y0, y1, z, f, sill=False, c=RAIL, w=0.08):
    for x in (u0 - w / 2, u1 + w / 2): R.one(box(w, y1 - y0 + w, 0.032, 0.006), wood(c, 1, wear=0.8), x=x, y=y0, z=z + f * 0.016, d=0.8)
    R.one(box(u1 - u0, w, 0.032, 0.006), wood(c, 0, wear=0.6), x=(u0 + u1) / 2, y=y1, z=z + f * 0.016, d=0.8)
    if sill: R.one(box(u1 - u0 + 2 * w + 0.06, 0.035, 0.13, 0.008), wood(c, 0, wear=0.9), x=(u0 + u1) / 2, y=y0 - 0.035, z=z + f * 0.055, d=0.8)
for w_ in wins: casing(*w_, S, -1, True)
casing(*door, S, -1); casing(*od, PS, 1); casing(*sd, PS, 1); casing(*od, PN, -1); casing(*sd, PN, -1)
# The tubes (the one over the middle aisle's dead, hanging by its chain).
def fixture(lit=True):
    t = Thing().add(cut([(-0.15, 0.07), (-0.15, 0.055), (-0.09, 0.0), (0.09, 0.0), (0.15, 0.055), (0.15, 0.07)], 1.24, 0.0, 30).placed(yaw=90), painted(0x6a6a60, 0x3a2c1c, 0.4))
    for s in (-1, 1): t.add(rod((-0.58, -0.022, s * 0.045), (0.58, -0.022, s * 0.045), 0.017, 7), (lambda T: np.full((len(T.q), 3), [0.93, 1.0, 0.86])) if lit else plain(0x5a5a54, 0.05), glow=lit); [t.add(box(0.02, 0.05, 0.035, 0.004), plain(0x6a6a60), x=q * 0.59, y=-0.035, z=s * 0.045) for q in (-1, 1)]
    return t
FIX = [(-x, z, dead) for x, z, dead in ((-4.5, -5.6, 0), (-4.5, -8.6, 0), (1.5, -5.6, 0), (1.5, -8.0, 1), (5.6, -7.2, 0))]
for x, z, dead in FIX:
    if not dead: R.add(fixture(), x, H - 0.085, z); continue
    R.add(fixture(False), x + 0.02, H - 0.52, z, 0, roll=24)
    R.one(tube(curve([(x - 0.52, H, z), (x - 0.53, H - 0.35, z), (x - 0.53, H - 0.68, z)], 5), 0.007, 4), metal(0x4a4a46)); R.one(tube(curve([(x + 0.5, H, z), (x + 0.56, H - 0.12, z + 0.03), (x + 0.52, H - 0.24, z)], 7), 0.006, 4), plain(0x151515))
for x, z in ((4.2, -12.8), (-3.6, -12.6)): R.add(fixture(), x, H - 0.085, z)

# ---- what he sells ------------------------------------------------------------------------------------------------------------
def label(name, c, ink=0x8a8468, band=None, art=None, w=320, h=150, px=40):
    s = Sign(w, h, c)
    if band is not None: s.rect(0, h * 0.68, w, h, band)
    for x in (0, w / 2, w): s.text(name, x, h * 0.32, px, ink, 'sans', wide=w * 0.46)
    if art is not None:
        for x in (0, w / 2, w): s.oval(x - 26, h * 0.46, x + 26, h * 0.86, art)
    return s.im
TIN = {k: tin(label(*a, **b)) for k, a, b in (('beans', ('BEANS', 0x5a2016), dict(art=0x8a7440)), ('corn', ('CORN', 0x24482c), dict(art=0x9a7c22)), ('soup', ('SOUP', 0x7a7058, 0x5a1812), dict(band=0x5a1812)), ('peas', ('PEAS', 0x32502a), dict(art=0x5a7a3a)))}
COFFEE = tin(label('COFFEE', 0x22334a, band=0x7a2a18, px=44), h=0.155, r=0.062); OIL = tin(label('MOTOR OIL', 0x8a6a1c, 0x1c1a18, band=0x5a1812, px=40, h=220), h=0.20, r=0.050)
def front(name, c, ink=0x8e8870, sub=None, art=None, band=None, w=200, h=280, kind='sans'):
    s = Sign(w, h, c).rect(8, 8, w - 8, h - 8, None, ink, 3)
    if band is not None: s.rect(0, h * 0.60, w, h * 0.80, band)
    if art: art(s, w, h)
    s.text(name, w / 2, h * 0.24, 58, ink, kind, wide=w * 0.84)
    if sub: s.text(sub, w / 2, h * 0.90, 26, ink, 'narrow', wide=w * 0.8)
    return s.im
bowl = lambda s, w, h: s.oval(w * 0.2, h * 0.42, w * 0.8, h * 0.72, 0x8a8468).oval(w * 0.27, h * 0.45, w * 0.73, h * 0.62, 0xa07a30)
squares = lambda s, w, h: [s.rect(w * x, h * y, w * x + 44, h * y + 44, 0xa08448, 0x6a5020, 2) for x, y in ((0.22, 0.44), (0.52, 0.50), (0.34, 0.62))]
stack = lambda s, w, h: [s.oval(w * 0.2, h * (0.68 - i * 0.055), w * 0.8, h * (0.78 - i * 0.055), 0xa07a3c, 0x5a3c18, 2) for i in range(5)]
burst = lambda s, w, h: s.poly([(w / 2 + math.cos(a) * (70 if i % 2 else 44), h * 0.58 + math.sin(a) * (70 if i % 2 else 44)) for i, a in enumerate(np.linspace(0, 2 * math.pi, 24, endpoint=False))], 0xa88a2c)
BOX = {'flakes': packet(front('CORN FLAKES', 0x7a5a1c, 0x8e8870, art=bowl), 0.19, 0.27, 0.065, 0x7a5a1c), 'crackers': packet(front('CRACKERS', 0x6a1c16, art=squares), 0.15, 0.20, 0.07, 0x6a1c16), 'pancake': packet(front('PANCAKE MIX', 0x26426a, art=stack), 0.15, 0.22, 0.055, 0x26426a), 'soap': packet(front('SUDS', 0x2c5a6a, art=burst), 0.17, 0.24, 0.07, 0x2c5a6a), 'rice': packet(front('RICE', 0x7e765c, 0x3a2418, band=0x3a5a2c), 0.12, 0.18, 0.05, 0x7e765c)}
def bread():
    s = Sign(420, 160, 0x7c7660); [s.rect(x, 0, x + 21, 160, 0x7a2a1c) for x in range(0, 420, 42) if x < 80 or x > 320]; s.rect(96, 34, 324, 126, 0x7a2a1c).text('BREAD', 210, 80, 66, 0x8e8870)
    t = Thing().add(pillow(0.28, 0.115, 0.115, 0.42, 16, 8), picture(s.im, 0.28, 0.105, at0=(0, 0.0575), back=lambda T: np.where((np.mod(T.q[:, 0] / 0.028, 1) < 0.5)[:, None] & (np.abs(T.q[:, 0]) > 0.088)[:, None], rgb(0x7a2a1c), rgb(0x7c7660))), y=0.0); return t.add(lathe([(0.012, 0), (0.008, 0.02), (0.028, 0.06), (0.0, 0.045)], 7), cloth(0x7c7660), x=0.13, y=0.055, roll=-90)
BREAD = bread()
def bag(name, c, ink, w=0.17, h=0.23, d=0.062):
    """Blown up in the middle, crimped flat top and bottom."""
    s = Sign(200, 270, c).rect(0, 0, 200, 26, 0x6e6a56).rect(0, 246, 200, 270, 0x6e6a56).text(name, 100, 88, 52, ink, 'slant', wide=170).oval(50, 134, 150, 214, 0x8a6a28, 0x4a3410, 4); f = picture(s.im, w, h, axes=(0, 1), at0=(0, h / 2)); t = Thing()
    for q in (1, -1):
        def face(u, v, q=q): b_ = np.sin(np.clip((v - 0.07) / 0.86, 0, 1) * math.pi) ** 0.55 * (1 - np.abs(2 * u - 1) ** 2.6); return (u - 0.5) * w * (1 - 0.05 * np.sin(v * math.pi)), v * h, q * b_ * d / 2 + 0 * u
        sh = sheet(face, 6, 7, 0); k = np.argmax(np.abs(sh.v[:, 2])); sh = sh if sh.n[k, 2] * q > 0 else Shape(sh.v, sh.f[:, ::-1], -sh.n); t.add(sh, f, d=2.2)
    return t
CHIPS, PRETZ = bag('CHIPS', 0x64481a, 0x4a1410), bag('PRETZELS', 0x40241a, 0x7e7860)
def jug(c=0x2c4a6a, name='COOLANT'):
    s = Sign(200, 200, 0x7e7a68).text(name, 100, 60, 44, 0x1c2c44, 'sans', wide=180).rect(20, 100, 180, 120, 0x7a2a18); t = Thing().add(box(0.17, 0.20, 0.09, 0.018), picture(s.im, 0.13, 0.13, at0=(0, 0.095), back=plain(c, 0.06, 20, 0.4), face=(0, 0, 1))); t.add(lathe([(0.05, 0), (0.022, 0.035), (0.022, 0.05)], 8), plain(c), x=-0.045, y=0.195); t.add(drum(0.026, 0.026, 8), plain(0x1a1a1a), x=-0.045, y=0.24); return t.add(tube(curve([(-0.01, 0.235, 0), (0.05, 0.25, 0), (0.07, 0.19, 0)], 6), 0.011, 5), plain(c))
JUG = jug()
for k_ in BOX.values(): k_.parts[0].d = 2.6
PICKLES, JAM = jar(0.15, 0.045, 0x38481c, label=label('PICKLES', 0x7a7660, 0x24401c, px=34)), jar(0.12, 0.038, 0x4a1218, label=label('JAM', 0x7a7660, 0x5a1218, px=44))

g = np.random.default_rng(12)
def run(at, thing, u0, u1, y, v, face, pitch_, rows=2, deep=0.10, full=0.8, seed=0, up=1, tall=0.11):
    """One kind of thing along a shelf: from u0 to u1 (the unit's own x), its front row at v, facing face (+1 or -1)."""
    q = np.random.default_rng(seed); full = min(0.95, full + 0.18); n = int((u1 - u0) / pitch_); gone = q.integers(0, max(1, n)); m = n * (1 - full)
    for i in range(n):
        if ((i - gone) % n) < m: continue
        for r in range(rows):
            if r == 0 and q.random() < 0.18: continue
            for k in range(up if q.random() < 0.7 else 1): at(thing, u0 + (i + 0.5) * pitch_ + q.uniform(-0.006, 0.006), y + k * tall, v - face * r * deep, (0 if face > 0 else 180) + q.uniform(-7, 7), 1 - 0.14 * q.random() - 0.2 * r)
def gondola(L, h=1.62, levels=(0.13, 0.55, 0.95, 1.33)):
    """A shelf unit you can walk round: x along it."""
    t = Thing(); p = painted(SHELFC, 0x2e2418, 0.5); dk = painted(0x3c3e34, 0x241c14, 0.6)
    t.add(box(L, h, 0.03, 0.004), painted(0x424436, 0x2e2418, 0.3), d=0.5); t.add(box(L, 0.11, 0.56, 0.006), dk, d=0.6)
    for i in range(4): t.add(box(0.035, h + 0.03, 0.05, 0.004), dk, x=-L / 2 + 0.02 + i * (L - 0.04) / 3)
    for s in (-1, 1):
        for k, y in enumerate(levels):
            dp = 0.285 if k == 0 else 0.255; t.add(box(L, 0.018, dp, 0.003), p, y=y - 0.018, z=s * (0.015 + dp / 2), d=0.7); t.add(box(L, 0.038, 0.008, 0.002), price, y=y - 0.034, z=s * (0.015 + dp + 0.003), d=0.9)
            if k: [t.add(cut([(0, 0), (0.22, 0), (0.0, -0.09)], 0.008), dk, x=-L / 2 + 0.02 + i * (L - 0.04) / 3, y=y - 0.018, z=s * 0.016, yaw=-90 if s > 0 else 90) for i in range(4)]
    return t.add(box(L + 0.01, 0.025, 0.10, 0.006), dk, y=h)
def price(T): x = T.q[:, 0]; tag = np.mod(x / 0.21 + 0.3, 1); on = (tag < 0.22) & (np.abs(T.q[:, 1] - 0.019) < 0.014); ink = on & (np.abs(T.q[:, 1] - 0.019) < 0.006) & (tag > 0.04) & (tag < 0.18) & (np.mod(x * 160, 1) < 0.65); return np.where(ink[:, None], rgb(0x2a1a14), np.where(on[:, None], rgb(0x5e5a48), rgb(0x2c2a24))) * (1 + 0.06 * noise(T.q, 50))[:, None]
def put_on(x, z, yaw=0):
    a = math.radians(yaw)
    def f(thing, u, y, v, turn_, tint): R.place(thing, x + u * math.cos(a) + v * math.sin(a), y + FY, z - u * math.sin(a) + v * math.cos(a), yaw + turn_, tint=tint)
    return f
LV = (0.13, 0.55, 0.95, 1.33)
units = [(-s['x'], s['z'], s['length'], s.get('fallen')) for s in ST['shelves']]
for x, z, L, fallen in units:
    if not fallen: R.add(gondola(L), x, FY, z)
a, b, c_ = units[0], units[1], units[2]
V1, V0 = 0.235, 0.255  # how far out the front row stands: on a shelf, on the base
# The left-hand aisles: tins and dry goods this side, soap and oil on the far run.
A = put_on(a[0], a[1]); K = dict(rows=2, deep=0.085)
run(A, TIN['beans'], -1.64, -0.62, LV[2], V1, 1, 0.082, up=2, full=0.8, seed=1, **K); run(A, TIN['corn'], -0.52, 0.5, LV[2], V1, 1, 0.082, up=2, full=0.55, seed=2, **K); run(A, TIN['soup'], 0.6, 1.64, LV[2], V1, 1, 0.082, up=2, full=0.35, seed=3, **K)
run(A, BOX['flakes'], -1.62, -0.55, LV[1], V1, 1, 0.205, full=0.85, seed=4, rows=2, deep=0.075); run(A, BOX['pancake'], -0.45, 0.55, LV[1], V1, 1, 0.165, full=0.55, seed=5, rows=2, deep=0.065); run(A, BOX['crackers'], 0.65, 1.62, LV[1], V1, 1, 0.165, full=0.6, seed=6, rows=2, deep=0.08)
run(A, BREAD, -1.6, -0.1, LV[0], V0 - 0.03, 1, 0.30, full=0.45, seed=7, rows=1); run(A, BOX['rice'], 0.5, 1.6, LV[0], V0, 1, 0.13, full=0.5, seed=8, rows=2, deep=0.06); run(A, COFFEE, -1.62, -0.1, LV[3], V1 - 0.03, 1, 0.135, full=0.6, seed=9, rows=1); run(A, JAM, 0.7, 1.6, LV[3], V1, 1, 0.09, full=0.5, seed=10, rows=1)
run(A, PICKLES, -1.6, -0.4, LV[2], -V1, -1, 0.10, full=0.4, seed=11, rows=1); run(A, BOX['soap'], 0.0, 1.6, LV[1], -V1, -1, 0.185, full=0.45, seed=12, rows=1); run(A, TIN['peas'], -1.6, 0.0, LV[1], -V1, -1, 0.082, full=0.4, up=2, seed=13, **K)
A = put_on(b[0], b[1])
run(A, OIL, -1.62, -0.3, LV[2], V1 - 0.02, 1, 0.108, full=0.7, seed=21, rows=2, deep=0.105); run(A, OIL, -1.62, -0.5, LV[1], V1 - 0.02, 1, 0.108, full=0.5, seed=22, rows=1); run(A, JUG, 0.1, 1.6, LV[1], V1 - 0.03, 1, 0.19, full=0.55, seed=23, rows=1); run(A, JUG, -1.5, 0.2, LV[0], V0 - 0.03, 1, 0.19, full=0.4, seed=24, rows=1)
run(A, BOX['soap'], 0.2, 1.6, LV[2], V1, 1, 0.185, full=0.5, seed=25, rows=1); run(A, CHIPS, -1.6, 0.0, LV[1], -V1 + 0.01, -1, 0.185, full=0.5, seed=26, rows=1); run(A, PRETZ, 0.2, 1.6, LV[2], -V1 + 0.01, -1, 0.185, full=0.4, seed=27, rows=1)
A = put_on(c_[0], c_[1])
run(A, CHIPS, -1.44, -0.35, LV[2], V1 - 0.01, 1, 0.185, full=0.7, seed=31, rows=1); run(A, PRETZ, -0.25, 0.75, LV[2], V1 - 0.01, 1, 0.185, full=0.5, seed=32, rows=1); run(A, BOX['crackers'], -1.42, -0.2, LV[1], V1, 1, 0.165, full=0.6, seed=33, rows=2, deep=0.08); run(A, BREAD, 0.1, 1.4, LV[1], V1 - 0.04, 1, 0.30, full=0.5, seed=34, rows=1)
run(A, BOX['flakes'], -0.2, 1.4, LV[0], V0, 1, 0.205, full=0.4, seed=35, rows=1); run(A, TIN['soup'], -1.42, 0.1, LV[2], -V1, -1, 0.082, full=0.6, up=2, seed=36, **K); run(A, BOX['pancake'], 0.3, 1.4, LV[2], -V1, -1, 0.165, full=0.4, seed=37, rows=1); run(A, TIN['beans'], -1.42, 0.0, LV[1], -V1, -1, 0.082, full=0.4, up=2, seed=38, **K)
# The run that went over: on its face, across the back of the shop; what was on it thrown out in front.
fx, fz, fl, _ = units[3]; R.add(Thing().put(gondola(fl), y=0, pitch=83), fx, FY + 0.27, fz - 0.72, 2)
for i, (th, x, z, yaw, roll) in enumerate([(BOX['flakes'], -0.9, 1.10, 20, 0), (BOX['flakes'], -0.45, 1.32, 130, 0), (BOX['crackers'], 0.05, 1.05, 70, 0), (BOX['pancake'], 0.55, 1.28, -30, 0), (BOX['crackers'], 1.0, 1.02, 200, 0)]): R.place(th, fx + x, FY + 0.036, fz + z, yaw, pitch=-90, tint=0.85)
for i in range(18): R.place(TIN[('beans', 'corn', 'soup')[i % 3]], fx - 1.35 + 0.15 * i + g.uniform(-0.05, 0.05), FY + 0.038, fz + 0.98 + g.uniform(0, 0.55), g.uniform(0, 360), pitch=90, tint=0.85)

# The coolers: lit inside, and things to drink in them.
co = ST['coolers']; CZ, CL, CD = (co['z0'] + co['z1']) / 2, abs(co['z1'] - co['z0']), 0.80; cx = -co['x']
def cooler():
    """x along it, its doors to +z, its back at -0.4."""
    t = Thing(); b_ = painted(0x4a504c, 0x2e2a22, 0.4); inn = plain(0x7a8684, 0.03, 20); n = 3; w = CL / n
    t.add(box(CL, 0.22, CD, 0.008), b_, d=0.6); t.add(box(CL, 0.24, CD, 0.008), b_, y=1.86, d=0.6); t.add(box(CL - 0.04, 1.64, 0.02), inn, y=0.22, z=-0.36, d=0.6)
    for i in range(n + 1): t.add(box(0.05, 1.64, CD - 0.04, 0.004), inn if 0 < i < n else b_, x=-CL / 2 + 0.025 + i * (CL - 0.05) / n, y=0.22, d=0.6)
    for i in range(n):
        x = -CL / 2 + w * (i + 0.5)
        for y in (0.24, 0.63, 1.02, 1.41): t.add(box(w - 0.06, 0.012, 0.56, 0.002), metal(0x787a76, brushed=0.3), x=x, y=y, z=-0.07, d=0.6)
        t.add(rod((x - w / 2 + 0.10, 0.28, 0.27), (x - w / 2 + 0.10, 1.80, 0.27), 0.013, 6), lambda T: np.full((len(T.q), 3), [0.80, 0.97, 0.95]), glow=True)
        if i == 0: continue  # (the first one's door is the game's: it hangs open)
        fr = metal(0x5c605e, 0.1, 0.4)
        for s in (-1, 1): t.add(box(0.055, 1.62, 0.035, 0.005), fr, x=x + s * (w / 2 - 0.045), y=0.23, z=0.385)
        for y in (0.23, 1.80): t.add(box(w - 0.14, 0.055, 0.035, 0.005), fr, x=x, y=y, z=0.385)
        t.add(rod((x + (w / 2 - 0.10) * (1 if i == 1 else -1), 0.85, 0.435), (x + (w / 2 - 0.10) * (1 if i == 1 else -1), 1.20, 0.435), 0.012, 6), metal(NICKEL))
    s = Sign(1600, 90, 0x1c3a4a).text('COLD  DRINKS', 800, 47, 66, 0xb8d0c8, 'sans'); [s.line([(40, y), (520, y)], 0x7ab0b0, 4).line([(1080, y), (1560, y)], 0x7ab0b0, 4) for y in (34, 58)]
    t.add(panel(CL - 0.10, 0.17), picture(s.im, 3.0, 0.17, back=0x1c3a4a, old=0), y=1.98, z=0.4035, d=1.0, glow=True); return t
R.add(cooler(), cx, FY, CZ, 90)
def can(name, c, ink=0x8e8870, art=None): return Thing().add(lathe([(0.025, 0), (0.031, 0.010), (0.031, 0.108), (0.025, 0.118), (0, 0.114)], 9, 50), wrap(label(name, c, ink, art=art, px=46), 0.010, 0.108, back=metal(0x7a7a74)), d=3)
def pop(c, cap_, name, lab, ink=0x8e8870): return bottle(c, 0.235, 0.031, label(name, lab, ink, px=44), cap_, 0.36)
DRINK = [pop(0x24120c, 0x7a2018, 'COLA', 0x7a1a14), pop(0x8a4a14, 0x8a6a28, 'ORANGE', 0x7a3a10), pop(0x2c4a26, 0x6a6a60, 'LIME', 0x2c5028), can('TALL PINE', 0x7a6a40, 0x24381c, 0x24481c), can('COLA', 0x7a1a14), pop(0x2e1a10, 0x6a5228, 'ROOT BEER', 0x6a4a20)]
def milk(): s = Sign(200, 330, 0x86867a).text('MILK', 100, 110, 72, 0x2a4a72, 'sans', wide=170).rect(0, 230, 200, 330, 0x2a4a72); f = picture(s.im, 0.095, 0.17, at0=(0, 0.085), back=plain(0x86867a), face=(0, 0, 1)); return Thing().add(box(0.095, 0.17, 0.095, 0.004), f).add(cut([(-0.047, 0), (0.047, 0), (0.004, 0.05), (0.004, 0.075), (-0.004, 0.075), (-0.004, 0.05)], 0.093, 0.0).placed(yaw=90), plain(0x7c7c70), y=0.17)
MILK = milk(); C = lambda th, u, y, v, turn_, tint: R.place(th, cx + v, y + FY, CZ - u, 90 + turn_, tint=np.minimum(np.array([1.0, 1.0, 1.0]) * tint * 1.1, 1))
w = CL / 3
for i in range(3):
    for j, y in enumerate((0.252, 0.642, 1.032, 1.422)):
        k = (i * 2 + j) % 6; full = (0.35, 0.8, 0.7)[i] - 0.12 * (j == 3); x0 = -CL / 2 + w * i + 0.16
        if (i, j) in ((1, 0), (2, 0)): run(C, MILK, x0, x0 + w - 0.26, y, 0.13, 1, 0.105, rows=1, full=0.5, seed=60 + i); continue
        run(C, DRINK[k], x0, x0 + (w - 0.26) / 2 - 0.02, y, 0.15, 1, 0.072, rows=2, deep=0.075, full=full, seed=40 + i * 4 + j); run(C, DRINK[(k + 3) % 6], x0 + (w - 0.26) / 2 + 0.02, x0 + w - 0.26, y, 0.15, 1, 0.072, rows=2, deep=0.075, full=full * 0.85, seed=80 + i * 4 + j)
for i in range(3):
    for y in (0.55, 1.0, 1.5): R.lamp(cx + 0.30, FY + y, CZ + CL / 2 - w * (i + 0.5), 0.55, 0.85, (0.86, 1.0, 1.0))

# ---- the counter ----------------------------------------------------------------------------------------------------------------
c = ST['counter']; kx, kz, kl, kd, kh = -c['x'], c['z'], c['length'], c['depth'], c['height']; ct = FY + kh
def desk_():
    t = Thing(); w1 = wood(0x4e3420, 1, 0.12, vary=0.22, wear=0.6, scuff=0.5); t.add(box(kl, kh - 0.05, 0.03, 0.004), w1, z=kd / 2 - 0.02, d=0.9)
    for s in (-1, 1): t.add(box(0.03, kh - 0.05, kd - 0.02, 0.004), w1, x=s * (kl / 2 - 0.015), d=0.9)
    t.add(box(kl + 0.10, 0.045, kd + 0.10, 0.010), lambda T: np.where((np.abs(T.n[:, 1]) < 0.5)[:, None], metal(0x6a6a64, brushed=0.4)(T), rgb(0x3e1d16) * (1 + 0.10 * noise(T.q, 60) - 0.25 * step(0.0, 0.7, fbm(T.q, 3)))[:, None]), y=kh - 0.045, d=1.2)
    t.add(box(kl + 0.02, 0.09, 0.02, 0.004), wood(RAIL, 0), z=kd / 2 + 0.002); t.add(box(kl + 0.02, 0.05, 0.02, 0.004), wood(RAIL, 0), y=0.80, z=kd / 2 + 0.002)
    # The clerk's side: open shelves, a drawer each end (the middle one's the game's).
    for y in (0.10, 0.40): t.add(box(kl - 0.06, 0.02, kd - 0.12, 0.003), wood(0x4e3420, 0), y=y, z=-0.02)
    for x in (-1.18, 1.18): t.add(box(0.70, 0.20, 0.02, 0.005), wood(0x5a3c26, 0, wear=0.8), x=x, y=0.72, z=-kd / 2 + 0.03); t.add(box(0.12, 0.016, 0.02, 0.004), metal(NICKEL), x=x, y=0.82, z=-kd / 2 + 0.012)
    for x in (-0.60, 0.60): t.add(box(0.03, kh - 0.05, kd - 0.06, 0.004), w1, x=x)
    return t
R.add(desk_(), kx, FY, kz)
for i, x in enumerate((-1.4, -1.0, 1.0)): R.add(carton(0.34, 0.24, 0.30, seed=i), kx + x, FY + 0.12, kz - 0.05, i * 5 - 4)
def till():
    """An old mechanical one: brass and black, its keys in ranks, the window up top with the last sale in it. Its keys to +z."""
    t = Thing(); m = painted(0x3a2418, 0x7a6030, 0.7); br = metal(0x7a6030, 0.1, 0.3); t.add(box(0.44, 0.13, 0.42, 0.010), m); t.add(box(0.40, 0.095, 0.012, 0.004), br, y=0.018, z=0.211); t.add(box(0.10, 0.02, 0.02, 0.006), metal(NICKEL), y=0.055, z=0.222)
    prof = [(0.20, 0), (0.20, 0.05), (0.07, 0.19), (-0.02, 0.30), (-0.17, 0.30), (-0.19, 0)]; t.add(cut(prof, 0.42, 0.008).placed(yaw=-90), m, y=0.13)
    for r_ in range(5):
        for q in range(7): u = r_ / 4; t.add(drum(0.0135, 0.022, 8, 0.004).placed(pitch=47), plain(0x86806a if q < 5 else 0x7a2018, 0.05), x=-0.15 + q * 0.05, y=0.13 + 0.062 + u * 0.115, z=0.196 - u * 0.107)
    t.add(box(0.36, 0.13, 0.13, 0.012), br, y=0.43, z=-0.095); s = Sign(330, 90, 0x0e0f0e); [s.rect(20 + i * 74, 12, 80 + i * 74, 78, 0x86806a).text(n, 50 + i * 74, 46, 56, 0x16130f, 'serif') for i, n in enumerate(('$', '3', '7', '0'))]
    for z, y_ in ((-0.0285, 0), (-0.1615, 180)): t.add(panel(0.30, 0.08), picture(s.im, 0.30, 0.08), y=0.497, z=z, yaw=y_, d=2.4)
    t.add(tube(curve([(0.215, 0.24, 0.04), (0.255, 0.26, 0.04), (0.255, 0.35, 0.10), (0.255, 0.40, 0.14)], 7), 0.010, 6), metal(NICKEL)); return t.add(ball(0.020, 8), plain(0x16130f), x=0.255, y=0.385, z=0.145)
R.add(till(), -ST['register']['x'], ct, kz - 0.02, 180); R.add(phone(off=False), -ST['phone']['x'], ct, kz - 0.05, 176)
R.add(jar(0.24, 0.075, 0x4a2412, 0x6a1c14, label('JERKY', 0x7a7660, 0x5a1812, px=46)), kx - 1.42, ct, kz + 0.14, 10)
def spike(): t = Thing().add(drum(0.04, 0.012, 10), metal(IRON)).add(rod((0, 0, 0), (0, 0.15, 0), 0.0025, 4), metal(NICKEL)); [t.add(box(0.075, 0.0015, 0.13, 0.0004), plain(0x827e6a), y=0.02 + i * 0.011, yaw=i * 37, pitch=(i % 3 - 1) * 3) for i in range(6)]; return t
R.add(spike(), kx + 0.28, ct, kz + 0.02)
sm = ST['extras']['smokes']; sx = -sm['x']
def smokes():
    """x along the wall, its open face to +z."""
    t = Thing(); L, h, d = sm['d'], sm['h'], sm['w']; dk = wood(0x3a281a, 1, wear=0.5); t.add(box(L, h, 0.02), dk, z=-d / 2 + 0.01, d=0.7)
    for s in (-1, 1): t.add(box(0.03, h, d, 0.004), dk, x=s * (L / 2 - 0.015))
    for y in (0.0, 0.48, 0.80, 1.08, 1.36, 1.64, h - 0.03): t.add(box(L - 0.05, 0.025, d - 0.02, 0.003), wood(0x3a281a, 0, wear=0.8), y=y)
    return t.add(box(L - 0.06, 0.45, 0.02, 0.004), wood(0x453020, 1, 0.15), y=0.03, z=d / 2 - 0.02)
R.add(smokes(), sx, FY, sm['z'], -90)
def pack(name, c, band, ink): s = Sign(110, 170, c).rect(0, 62, 110, 110, band).text(name, 55, 86, 30, ink, 'serif', wide=98); return packet(s.im, 0.055, 0.088, 0.024, c)
PACKS = [pack('ROYAL', 0x7a1c16, 0x86806a, 0x5a1410), pack('PIPER', 0x86806a, 0x24406a, 0x8e8870), pack('GOLD', 0x7a5c1c, 0x3a1c12, 0x9a8440), pack('NORTH', 0x26482f, 0x86806a, 0x26402a)]
S_ = lambda th, u, y, v, turn_, tint: R.place(th, sx - v, y + FY, sm['z'] + u, -90 + turn_, tint=tint)
for j, y in enumerate((0.506, 0.826, 1.106, 1.386, 1.666)):
    for q in range(3): run(S_, PACKS[(j + q) % 4] if j else [BOX['crackers'], CHIPS, PRETZ][q], -0.90 + q * 0.61, -0.90 + q * 0.61 + 0.57, y, 0.09, 1, 0.064 if j else 0.185, rows=1, full=(0.5, 0.75, 0.6)[(j + q) % 3], seed=100 + j * 3 + q, up=2 if j else 1, tall=0.089)
def neon(w=1.0, h=0.42):
    im = Image.new('RGB', (600, 252), (9, 7, 7)); glow_ = Image.new('RGB', im.size); [ImageDraw.Draw(q).text((300, 92), 'TALL PINE', fill=(255, 92, 60), font=font('slant', 104), anchor='mm') or ImageDraw.Draw(q).text((300, 196), 'BEER', fill=(255, 176, 80), font=font('slant', 76), anchor='mm') for q in (glow_,)]
    a_ = arr(glow_); return img(np.clip(arr(im) + a_ * 0.95 + arr(glow_.filter(ImageFilter.GaussianBlur(9))) * 0.75, 0, 1))
R.one(box(1.02, 0.44, 0.05, 0.010), plain(0x151312), x=E - 0.027, y=FY + 2.16, z=sm['z'], yaw=-90); R.one(panel(1.0, 0.42), picture(neon(), 1.0, 0.42, old=0), x=E - 0.054, y=FY + 2.38, z=sm['z'], yaw=-90, glow=True, d=1.4); R.lamp(E - 0.25, 2.3, sm['z'], 0.5, 1.1, (1.6, 0.5, 0.3))

# ---- his souvenirs ----------------------------------------------------------------------------------------------------------------
gt = ST['extras']['giftTable']; gx, gz, gw, gd, gh = -gt['x'], gt['z'], gt['w'], gt['d'], gt['h']; gy = FY + gh
R.add(table(gd, gw - 0.04, gh - 0.004, 0x5a4028), gx, FY, gz, 90)
def cloth_over(w, d, drop): return sheet(lambda u, v: ((u - 0.5) * (w + 0.02), np.where(v < 0.5, 0.0, -(v - 0.5) * 2 * drop) + 0.0, np.where(v < 0.5, -d / 2 + v * 2 * (d + 0.02), d / 2 + 0.02 + 0.014 * np.sin(u * 60) * (v - 0.5) * 2)), 60, 6, 0.006)
R.add(Thing().add(cloth_over(gd, gw - 0.04, 0.24), cloth(0x26402e, 'plain', nap=0.12)), gx, gy + 0.002, gz, -90)
def plush(P):
    P = np.asarray(P, float); m = P.copy(); m[:, 0] = np.abs(P[:, 0]); V = np.array; import kit_people as kp; e, c1, s = kp.ell, kp.cap, kp.smin
    d = s(e(P, V([0, 0.085, 0]), V([0.075, 0.088, 0.062])), e(P, V([0, 0.205, 0.008]), V([0.060, 0.066, 0.056])), 0.022); d = s(d, c1(m, V([0.062, 0.140, 0]), V([0.092, 0.060, 0.035]), 0.026, 0.024), 0.014); d = s(d, c1(m, V([0.040, 0.028, 0.02]), V([0.056, 0.028, 0.105]), 0.032, 0.030), 0.014); return d + 0.0025 * kp.noise(P, 110)
def plush_paint(T):
    P = T.q; n = np.column_stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]]); o = rgb(0x4a3222) * (0.85 + 0.35 * noise(P, 130) + 0.12 * noise(P, 30))[:, None]; face = (np.linalg.norm((P - [0, 0.198, 0.055]) * [1, 1.05, 1], axis=1) < 0.043); sole = (P[:, 2] > 0.118) & (P[:, 1] < 0.06); o = np.where((face | sole)[:, None], rgb(0x7a6040) * (0.95 + 0.1 * noise(P, 90))[:, None], o)
    eye = np.linalg.norm((n - [0.018, 0.212, 0.060])[:, :2], axis=1) < 0.0065; mouth = (np.abs(P[:, 1] - 0.180) < 0.0022) & (n[:, 0] < 0.016); return np.where(((eye | mouth) & (P[:, 2] > 0.03))[:, None], rgb(0x0c0a08), o)
PLUSH = Thing().add(sculpt(plush, (-0.15, -0.02, -0.09), (0.15, 0.30, 0.16), 0.0075, 700), plush_paint, d=2.2)
for i in range(8): r_, q = divmod(i, 4); R.place(PLUSH, gx - 0.02 + r_ * 0.20, gy + r_ * 0.0, gz - 0.92 + q * 0.225 + r_ * 0.05, -90 + g.uniform(-14, 14), grow=1.0 + 0.10 * (i % 3 == 1), tint=1 - 0.12 * (i % 2))
def print_im(w=160, h=200, c=0x86806a, ink=0x2a1810):
    s = Sign(w, h, c); k = w / 160; s.oval(48 * k, 84 * k, 112 * k, 186 * k, ink); s.oval(40 * k, 62 * k, 116 * k, 126 * k, ink); [s.oval((x - r_) * k, (y - r_ * 1.15) * k, (x + r_) * k, (y + r_ * 1.15) * k, ink) for x, y, r_ in ((52, 46, 15), (76, 34, 11), (94, 36, 10), (109, 44, 9), (121, 56, 8))]; return s.im
def fmug(c): s = Sign(520, 140, c); s.im.paste(print_im(112, 140, c, 0x2a1810 if c != 0x3a4a34 else 0x86806a), (72, 0)); s.im.paste(print_im(112, 140, c, 0x2a1810 if c != 0x3a4a34 else 0x86806a), (332, 0)); t = mug(c); t.parts[0].paint = wrap(s.im, 0.012, 0.082, back=t.parts[0].paint); return t
MUGS = [fmug(0x86806a), fmug(0x3a4a34)]
for i in range(8): r_, q = divmod(i, 2); R.place(MUGS[(i // 2) % 2], gx - 0.18 + q * 0.13, gy, gz + 0.10 + r_ * 0.115, 200 + i * 23, tint=0.95)
def shirt(c): s = Sign(240, 200, c).text('I BELIEVE', 120, 168, 36, 0x86806a, 'narrow', wide=200); s.im.paste(print_im(108, 134, c, 0x86806a), (66, 6)); t = Thing().add(box(0.30, 0.026, 0.25, 0.011), flatprint(s.im, 0.24, 0.20, c), d=1.6); return t
SH = [shirt(0x5a1c16), shirt(0x23384e), shirt(0x2e3a28)]
for q in range(3):
    for i in range(4 - q % 2): R.place(SH[q], gx - 0.16 + g.uniform(-0.01, 0.01), gy + i * 0.027, gz + 0.72 + (q - 0.6) * 0.0 + (0.0 if q < 2 else 0.0) + q * 0.0 + (q * 0.27 - 0.13) * (1 if gd > 2 else 1), -90 + g.uniform(-4, 4), tint=1 - 0.06 * (3 - i)) if q < 2 else None
# The casts he took, on the wall over them.
def cast():
    def f(P):
        import kit_people as kp; P = np.asarray(P, float); slab = np.linalg.norm(np.maximum(np.abs(P - [0, 0, 0]) - np.array([0.135, 0.225, 0.012]) + 0.012 + 0.012 * kp.noise(P * [1, 1, 0] + 3, 9)[:, None] * [1, 1, 0], 0), axis=1) - 0.012; foot = kp.smin(kp.ell(P, (0.0, -0.10, 0.030), (0.062, 0.095, 0.030)), kp.ell(P, (-0.008, 0.055, 0.030), (0.080, 0.095, 0.028)), 0.05)
        for x, y, r_ in ((-0.060, 0.155, 0.027), (-0.020, 0.172, 0.021), (0.015, 0.168, 0.019), (0.044, 0.154, 0.017), (0.068, 0.134, 0.015)): foot = kp.smin(foot, kp.ell(P, (x, y, 0.030), (r_, r_ * 1.25, 0.026)), 0.010)
        return kp.smin(slab, foot, 0.012)
    return sculpt(f, (-0.17, -0.26, -0.03), (0.17, 0.26, 0.075), 0.012, 800)
CAST = cast()
for i, (z, tag) in enumerate(((gz - 0.66, 'MILL CREEK  1978'), (gz, 'LAUREL GAP  1984'), (gz + 0.66, 'NORTH RIDGE  1997'))):
    b_ = Thing().add(box(0.46, 0.66, 0.022, 0.006), wood(WALNUT, 1, wear=0.6), y=-0.36); b_.add(CAST, lambda T: rgb(0x827e70) * (0.94 + 0.10 * noise(T.q, 30) - 0.20 * step(0.030, 0.008, T.q[:, 2]))[:, None], y=0.02, z=0.030, d=1.4, grow=(1.0, 1, 1)); b_.add(box(0.30, 0.055, 0.004, 0.001), picture(Sign(420, 76, 0x827a5c).text(tag, 210, 40, 40, 0x1c1610, 'type', wide=390).im, 0.30, 0.055, at0=(0, 0.0275)), y=-0.33, z=0.013, d=3)
    R.add(b_, E - 0.012, 1.76, z, -90)
R.one(box(1.9, 0.26, 0.030, 0.008), picture(Sign(1140, 156, 0x33241a).text("EARL'S  BIGFOOT  SOUVENIRS", 570, 82, 66, 0x9a8a5c, 'slant', wide=1060).im, 1.9, 0.26, at0=(0, 0.13), back=wood(0x33241a, 0), face=(0, 0, 1)), x=E - 0.016, y=2.26, z=gz, yaw=-90, d=1.3)
for z in (-0.6, 0.6): R.lamp(gx - 0.55, 2.2, gz + z, 0.75, 0.55)

# ---- the far wall: him, and everything Earl ever had of him ----------------------------------------------------------------------------
st = ST['statue']; bx, bz = -st['x'], st['z']; R.add(bigfoot(), bx, FY, bz, -st['yaw'])
def sighting(seed, w=300, h=220, kind='wood', far_=0.5):
    """A bad photograph: dusk, trees, and something standing in them."""
    r = np.random.default_rng(seed); im = Image.new('RGB', (w, h)); a = np.zeros((h, w, 3)); y = np.linspace(0, 1, h)[:, None]; sky = rgb([0x7a8488, 0x8a7a62, 0x5a6670][seed % 3]); gr = rgb([0x4a4c34, 0x4a3e2a, 0x34403a][seed % 3]); a[:] = np.where(y < 0.62, sky * (0.75 + 0.35 * y), gr * (1.2 - 0.5 * y))[:, None]; im = img(a); d = ImageDraw.Draw(im)
    for depth, tone in ((0.60, 0.55), (0.66, 0.36), (0.74, 0.22)):
        for _ in range(9): x = r.uniform(0, w); t = r.uniform(3, 8) * (1 + depth * 2) * 0.6; c = tuple(int(v * 255 * tone) for v in sky); d.line([(x, 0), (x + r.uniform(-9, 9), h * depth)], fill=c, width=int(t)); [d.line([(x, yy), (x + r.uniform(-46, 46), yy + r.uniform(-10, 24))], fill=c, width=2) for yy in r.uniform(0, h * depth * 0.8, 5)]
    if kind == 'wood':
        x, b, s = w * r.uniform(0.3, 0.7), h * (0.70 + 0.08 * r.random()), h * far_; c = (16, 13, 10); lean = r.uniform(-0.05, 0.05); P_ = lambda u, v: (x + (u + lean * v) * s, b - v * s)
        d.polygon([P_(-0.14, 0.86), P_(0.14, 0.86), P_(0.20, 0.72), P_(0.13, 0.42), P_(0.12, 0.0), P_(0.03, 0.0), P_(0.0, 0.34), P_(-0.06, 0.02), P_(-0.15, 0.03), P_(-0.13, 0.42), P_(-0.20, 0.72)], fill=c); d.ellipse([*P_(-0.08, 1.02), *P_(0.08, 0.80)], fill=c)
        for q in (-1, 1): d.line([P_(q * 0.17, 0.78), P_(q * 0.24, 0.52), P_(q * (0.20 + 0.05 * r.random()), 0.28)], fill=c, width=max(3, int(s * 0.075)))
    elif kind == 'track':
        a = arr(outdoors(w, h, seed)) * 0 + rgb(0x5a4a34) * (0.8 + 0.5 * land(w, h, seed)[..., None]); im = img(a); f = print_im(120, 150, 0x5a4a34, 0x241a10).rotate(r.uniform(-20, 20), fillcolor=hx(0x5a4a34)); im.paste(f, (w // 2 - 60, h // 2 - 75)); d = ImageDraw.Draw(im); d.rectangle([w * 0.78, h * 0.2, w * 0.82, h * 0.84], fill=hx(0x8a7030))
    a = gaussian_filter(arr(im), (1.5, 1.5, 0)) + r.normal(0, 0.025, (h, w, 1)); return img(a * 0.82 * np.array([1.05, 1.0, 0.86]))
def cutting(head, seed, w=300, h=380):
    s = Sign(w, h, 0x7e7860); s.text("THE ALDER COUNTY ECHO", w / 2, 20, 18, 0x241e18, 'serif').line([(10, 34), (w - 10, 34)], 0x241e18, 2); y = 62
    for l in head: s.text(l, w / 2, y, 40, 0x1a1612, 'serif', wide=w - 24); y += 42
    s.im.paste(sighting(seed, w - 40, 130), (20, y - 8)); [s.line([(x, yy), (x + (w - 50) / 2 * (0.6 if yy > h - 26 else 1), yy)], 0x3a342a, 3) for x in (18, w / 2 + 8) for yy in range(y + 136, h - 12, 11)]; return s.im
BW, BB, BT = 3.0, 1.02, 2.46; bd_x, wz = bx, PS
R.one(box(BW, BT - BB, 0.018, 0.002), lambda T: rgb(0x5a4128) * (1 + 0.16 * noise(T.q, 60) + 0.12 * fbm(T.q, 9) - 0.3 * (noise(T.q + 5, 130) > 0.72))[:, None], x=bd_x, y=BB, z=wz + 0.010, d=0.9)
for s in (-1, 1): R.one(box(0.06, BT - BB + 0.12, 0.036, 0.007), wood(DARKWOOD, 1, wear=0.6), x=bd_x + s * (BW / 2 + 0.03), y=BB - 0.06, z=wz + 0.02); R.one(box(BW, 0.06, 0.036, 0.007), wood(DARKWOOD, 0, wear=0.6), x=bd_x, y=BB - 0.06 if s < 0 else BT, z=wz + 0.02)
PH = []  # (u from the middle, y, w, h, tilt, picture, white border)
for i, (u, y, w_, h_, r_, im_) in enumerate([(-1.28, 2.20, 0.34, 0.25, -3, sighting(1)), (-0.88, 2.24, 0.30, 0.22, 4, sighting(2, far_=0.36)), (-1.24, 1.84, 0.30, 0.38, 2, cutting(['SOMETHING', 'IN THE WOODS'], 5)), (-0.83, 1.86, 0.36, 0.27, -2, sighting(3, kind='track')), (-1.26, 1.36, 0.36, 0.27, 3, sighting(4, far_=0.62)), (-0.82, 1.42, 0.28, 0.21, -5, sighting(6)),
        (0.80, 2.22, 0.34, 0.25, 3, sighting(7, far_=0.42)), (1.24, 2.16, 0.28, 0.36, -3, cutting(['HUNTER TELLS', 'WHAT HE SAW'], 8)), (0.84, 1.84, 0.30, 0.22, -4, sighting(9, kind='track')), (1.22, 1.72, 0.34, 0.25, 4, sighting(10, far_=0.7)), (0.82, 1.42, 0.36, 0.27, 2, sighting(11)), (1.26, 1.32, 0.30, 0.22, -3, sighting(12, far_=0.3)), (-0.40, 2.28, 0.28, 0.21, -2, sighting(13)), (0.38, 2.27, 0.30, 0.22, 3, sighting(14, far_=0.45))]):
    b_ = 0.0 if im_.height > im_.width else 0.016; t = Thing().add(panel(w_ + 2 * b_, h_ + 2 * b_), picture(im_, w_, h_, back=0x84806e, old=0.05), z=0.0, d=2.0); t.add(ball(0.009, 6), plain(0x7a1c14 if i % 3 else 0x86806a), y=h_ / 2 - 0.012 - 0.009, z=0.004); R.add(t, bd_x + u, y, wz + 0.0235 + 0.0006 * (i % 3), 0, roll=r_)
red = plain(0x6a1812); L_ = [(-1.28, 2.31), (-0.88, 2.34), (-0.83, 1.98), (-1.26, 1.48)], [(0.80, 2.33), (0.84, 1.94), (1.22, 1.83), (0.82, 1.54)]
for l in L_: R.one(tube([(bd_x + u, y - 0.012, wz + 0.034) for u, y in l], 0.0035, 4), red)
for u, s_ign in ((-0.98, 'SIGHTINGS'), (0.98, '1951 – 1998')): R.one(box(0.92, 0.20, 0.03, 0.008), picture(Sign(552, 120, 0x33241a).text(s_ign, 276, 62, 74, 0x9a8a5c, 'slant', wide=500).im, 0.92, 0.20, at0=(0, 0.10), back=wood(0x33241a, 0), face=(0, 0, 1)), x=bd_x + u, y=BT + 0.11, z=wz + 0.016, d=1.6)
hood = [(-0.05, 0), (-0.042, 0.035), (-0.016, 0.055), (0.016, 0.055), (0.042, 0.035), (0.05, 0), (0.044, 0), (0.036, 0.03), (0.012, 0.048), (-0.012, 0.048), (-0.036, 0.03), (-0.044, 0)]
for s in (-1, 1):
    u = bd_x + s * 0.92; R.one(cut(hood, 1.0, 0, 30), metal(0x2c3a30, 0.1, wear=0.8), x=u, y=BT + 0.44, z=wz + 0.32, yaw=90); R.one(rod((-0.46, 0, 0), (0.46, 0, 0), 0.014, 8), lambda T: np.full((len(T.q), 3), [1.0, 0.88, 0.62]), x=u, y=BT + 0.452, z=wz + 0.32, glow=True)
    R.one(tube(curve([(u, BT + 0.36, wz), (u, BT + 0.50, wz + 0.10), (u, BT + 0.50, wz + 0.30)], 7), 0.009, 6), metal(0x2a2622))
    for q in (-0.32, 0.0, 0.32): R.lamp(u + q, BT + 0.43, wz + 0.33, 1.0, 1.15, (1.12, 0.98, 0.74))

# ---- bait and rods, on the same wall ----------------------------------------------------------------------------------------------------
ex = ST['extras']; ba = ex['bait']; qx, qz = -ba['x'], ba['z']
def chest(w, h, d):
    t = Thing(); p = painted(0x6a6e64, 0x4a2c18, 0.8, scuff=0.5); t.add(box(w, h - 0.10, d, 0.028), p, y=0.03); t.add(box(w - 0.06, 0.05, d - 0.06), plain(0x141312)); t.add(box(w + 0.02, 0.075, d + 0.02, 0.022), painted(0x6e726a, 0x4a2c18, 0.8), y=h - 0.075); t.add(box(0.16, 0.05, 0.03, 0.008), metal(NICKEL), y=h - 0.11, z=d / 2 + 0.012)
    s = Sign(420, 150, 0x6a6e64).text('NIGHTCRAWLERS', 210, 46, 44, 0x5a1812, 'sans', wide=390).text('MINNOWS', 210, 106, 44, 0x24405a, 'sans'); return t.add(panel(0.62, 0.22), picture(s.im, 0.62, 0.22, back=0x6a6e64), y=h * 0.52, z=d / 2 + 0.0015, d=1.6)
R.add(chest(ba['w'], ba['h'], ba['d']), qx, FY, qz)
TUB = Thing().add(lathe([(0, 0), (0.045, 0), (0.056, 0.075), (0.059, 0.075), (0.059, 0.083), (0, 0.083)], 12, 50), wrap(label('WORMS', 0x7e7a68, 0x3a2418, px=44), 0.012, 0.066, back=plain(0x7e7a68)), d=1.6)
for i, (x, y, z) in enumerate(((-0.42, 0, 0.0), (-0.29, 0, 0.05), (-0.35, 0.084, 0.02), (-0.16, 0, -0.02))): R.place(TUB, qx + x, FY + ba['h'] + y, qz + z, i * 50)
sg = Sign(900, 420, 0x4a3624); sg.text('LIVE BAIT', 450, 130, 170, 0x9a8a5c, 'sans', wide=800); sg.line([(150, 320), (560, 320)], 0x9a8a5c, 12); sg.d.arc([500, 210, 610, 326], -60, 120, fill=hx(0x9a8a5c), width=12); sg.poly([(150, 320), (92, 284), (92, 356)], 0x9a8a5c).poly([(560, 280), (700, 300), (780, 340), (690, 360), (560, 352), (520, 320)], 0x7a2418).oval(716, 312, 734, 330, 0x16130f)
R.one(box(1.25, 0.56, 0.028, 0.008), picture(sg.im, 1.2, 0.54, at0=(0, 0.28), back=wood(0x4a3624, 0), face=(0, 0, 1)), x=qx, y=1.62, z=PS + 0.016, d=1.3)
ro = ex['rods']; rx, rz = -ro['x'], ro['z']; R.one(box(ro['w'], 0.07, 0.20, 0.008), wood(WALNUT, 0, wear=0.8), x=rx, y=FY, z=rz); R.one(box(ro['w'], 0.05, 0.07, 0.008), wood(WALNUT, 0, wear=0.8), x=rx, y=1.18, z=PS + 0.09)
for s in (-1, 1): R.one(box(0.05, 1.22, 0.06, 0.008), wood(WALNUT, 1), x=rx + s * (ro['w'] / 2 - 0.025), y=FY, z=PS + 0.05)
def fishing_rod(c, l):
    t = Thing().add(tube([(0, 0, 0), (0, 0.32, 0)], 0.0125, 7), lambda T: rgb(0x6a4c30) * (1 + 0.25 * noise(T.q, 90))[:, None]).add(tube([(0, 0.30, 0), (0, l * 0.6, 0), (0, l, -0.012)], [0.0065, 0.005, 0.0028], 5), plain(c)); t.add(drum(0.034, 0.030, 12, 0.005).placed(roll=90, x=0.015), metal(0x3a3c3e, wear=0.8), y=0.365, z=0.040); t.add(rod((0.02, 0.365, 0.04), (0.055, 0.385, 0.05), 0.004, 4), metal(NICKEL)).add(ball(0.008, 6), plain(0x16130f), x=0.055, y=0.38, z=0.05)
    for y in (0.62, 0.9, 1.2, 1.48): t.add(tube([(math.cos(a) * 0.012, y + math.sin(a) * 0.012, 0.016) for a in np.linspace(0, 5.4, 7)], 0.0016, 3), metal(NICKEL))
    return t
for i in range(6): R.add(fishing_rod((0x5a2018, 0x2a2622, 0x24405a, 0x5a4420, 0x2a2622, 0x26402e)[i], 1.72 + 0.08 * (i % 3)), rx - 0.42 + i * 0.168, FY + 0.06, rz - 0.01, 0, pitch=-1.5)

# ---- the office: he wrote to Marcy, and went --------------------------------------------------------------------------------------------
d_ = OF['desk']; dx, dz = -d_['x'], d_['z']; DY = FY + 0.79
def bureau(w=1.6, d=0.8, h=0.79):
    t = Thing(); k = WALNUT; t.add(box(w, 0.035, d, 0.010), wood(0x5a3c24, 0, 0.27, wear=0.9), y=h - 0.035, d=1.4)
    for s in (-1, 1): t.add(box(0.40, h - 0.10, d - 0.08, 0.006), wood(k, 0), x=s * (w / 2 - 0.23), y=0.065); t.add(box(0.36, 0.07, d - 0.14), wood(0x20150e, 0), x=s * (w / 2 - 0.23)); [(t.add(box(0.36, 0.185, 0.018, 0.005), wood(0x54361f, 0, wear=0.8), x=s * (w / 2 - 0.23), y=0.09 + i * 0.20, z=-d / 2 + 0.034), t.add(ball(0.014, 8), metal(0x6a5428), x=s * (w / 2 - 0.23), y=0.17 + i * 0.20, z=-d / 2 + 0.018)) for i in range(3)]
    return t.add(box(w - 0.84, 0.50, 0.02), wood(k, 0, 0.17), y=0.24, z=d / 2 - 0.06).add(box(w - 0.84, 0.03, d - 0.1), wood(k, 0), y=h - 0.065)
R.add(bureau(), dx, FY, dz)
def bankers():
    t = Thing(); br = metal(0x6a5428, 0.1, 0.3); t.add(lathe([(0, 0), (0.085, 0), (0.088, 0.010), (0.06, 0.022), (0.014, 0.034), (0, 0.034)], 16), br); t.add(tube(curve([(0, 0.03, 0), (0, 0.22, 0), (0, 0.33, 0.0)], 5), 0.008, 7), br); prof = [(-0.075, 0), (-0.066, 0.045), (-0.03, 0.072), (0.03, 0.072), (0.066, 0.045), (0.075, 0), (0.069, 0), (0.060, 0.040), (0.026, 0.066), (-0.026, 0.066), (-0.060, 0.040), (-0.069, 0)]
    t.add(cut(prof, 0.29, 0, 30).placed(yaw=90), lambda T: np.where((T.n[:, 1] < -0.2)[:, None], [0.86, 0.80, 0.56], rgb(0x1f5236) * (1.0 + 0.5 * step(0.07, 0.0, T.q[:, 1]))[:, None]), y=0.30, glow=True); return t.add(rod((-0.11, 0, 0), (0.11, 0, 0), 0.014, 7), lambda T: np.full((len(T.q), 3), [1.0, 0.92, 0.70]), y=0.325, glow=True)
nt = OF['note']; nx, nz = -nt['x'], nt['z']; R.add(bankers(), nx - 0.02, DY, nz - 0.24, 0); R.lamp(nx - 0.02, DY + 0.30, nz - 0.16, 0.42, 2.6, (1.10, 1.0, 0.72)); R.lamp(nx - 0.02, DY + 0.26, nz + 0.1, 0.8, 0.7, (1.10, 1.0, 0.72))
nb = Sign(330, 435, 0x8e8872); nb.text('Marcy,', 34, 48, 50, 0x1c2038, 'slant', anchor='lm').scrawl(34, 96, 300, 9, 31, 0x1c2038, 17, 3).text('Dad', 206, 396, 46, 0x1c2038, 'slant', anchor='lm')
R.one(box(0.22, 0.0016, 0.29, 0.0004), flatprint(nb.im, 0.22, 0.29), x=nx, y=DY, z=nz, yaw=-10, group='note', d=3.2); R.one(rod((-0.07, 0.005, 0), (0.07, 0.005, 0), 0.0048, 6), plain(0x1c2038), x=nx + 0.17, y=DY, z=nz + 0.03, yaw=70)
R.add(mug(0x3a2a22), dx - 0.10, DY, dz - 0.18, 60); R.add(papers(5, 8), dx - 0.52, DY, dz + 0.05, 8)
def casebook(c, yr):
    s = Sign(120, 520, c).rect(22, 60, 98, 200, 0x86806a); s.im.paste(Sign(140, 76, 0x86806a).text(yr, 70, 38, 46, 0x1c1610, 'type').im.rotate(90, expand=True), (22, 60)); return s.im
sh = OF['shelf']; hx_, hz_ = -sh['x'], sh['z']; R.add(bookcase(1.1, 1.85, 0.34, (0.09, 0.52, 0.95, 1.38), WALNUT), hx_, FY, hz_)
YEARS = ['1951', '1958', '1963', '1969', '1971', '1974', '1978', '1981', '1984', '1988', '1990', '1994', '1997']; CC = (0x1e2a3a, 0x3a1e1a, 0x22301e, 0x3a3420, 0x2a2a2a); i_ = 0
for j, (y, n) in enumerate(((0.108, 5), (0.538, 9), (0.968, 10), (1.398, 7))):
    u = -0.50
    for k in range(n):
        c0 = CC[(i_ * 3 + j) % 5]; b_ = Thing().add(box(0.062, 0.30, 0.24, 0.005), picture(casebook(c0, YEARS[i_ % 13]), 0.062, 0.29, at0=(0, 0.15), back=plain(c0, 0.1, 25, 0.5), face=(0, 0, 1))); lean = 14 if k == n - 1 else 0; R.add(b_, hx_ + u + 0.031 + 0.035 * (lean > 0), FY + y, hz_ + 0.03, 0, roll=lean); u += 0.069; i_ += 1
def swivel():
    t = Thing(); lw = leather(0x3a2418, 0.8); wd = wood(WALNUT, 0, wear=0.8)
    for i in range(4): a_ = math.pi / 2 * i + 0.5; t.add(rod((0, 0.11, 0), (math.sin(a_) * 0.28, 0.055, math.cos(a_) * 0.28), 0.022, 6, 0.014), wd); t.add(ball(0.024, 8), plain(0x101010), x=math.sin(a_) * 0.28, z=math.cos(a_) * 0.28)
    t.add(drum(0.028, 0.30, 10), metal(IRON), y=0.10); t.add(pillow(0.50, 0.09, 0.48, 0.3, 18, 6, lambda x, z: 0.02 * np.exp(-(x * x + z * z) * 2)), lw, y=0.42)
    t.add(tube(curve([(-0.24, 0.46, 0.10), (-0.27, 0.68, 0.06), (-0.25, 0.80, -0.16), (0, 0.84, -0.26), (0.25, 0.80, -0.16), (0.27, 0.68, 0.06), (0.24, 0.46, 0.10)], 22), 0.020, 7), wd); [t.add(rod((math.sin(a_) * 0.22, 0.46, -math.cos(a_) * 0.21), (math.sin(a_) * 0.245, 0.82, -math.cos(a_) * 0.25), 0.010, 6), wd) for a_ in np.linspace(-1.15, 1.15, 7)]; return t
R.add(swivel(), dx + 0.30, FY, dz - 0.80, 38)
cb = OF['cabinet']; qx_, qz_ = -cb['x'], cb['z']
def cabinet(c=0x3c443a):
    t = Thing(); p = painted(c, 0x26241f, 0.5, scuff=0.4); t.add(box(0.48, 1.30, 0.60, 0.006), p, y=0.0, z=-0.01)
    for i in range(4):
        if i == 1: t.add(box(0.44, 0.29, 0.01), plain(0x0a0908), y=0.03 + i * 0.315, z=0.288); continue  # (the drawer that's the game's)
        t.add(box(0.44, 0.295, 0.022, 0.006), p, y=0.03 + i * 0.315, z=0.292); t.add(box(0.12, 0.016, 0.022, 0.005), metal(NICKEL), y=0.03 + i * 0.315 + 0.16, z=0.310); t.add(box(0.085, 0.040, 0.006, 0.002), metal(0x827e6a), y=0.03 + i * 0.315 + 0.215, z=0.304)
    return t
R.add(cabinet(), qx_, FY, qz_, -90)
cs = OF['coatStand']; ax, az = -cs['x'], cs['z']; stand = Thing().add(tube([(0, 0.03, 0), (0, 1.0, 0), (0, 1.80, 0)], [0.024, 0.020, 0.016], 8), wood(WALNUT, 1, wear=0.8)).add(ball(0.030, 8), wood(WALNUT, 1), y=1.80)
for i in range(4): a_ = math.pi / 2 * i + 0.4; stand.add(tube(curve([(0, 0.24, 0), (math.sin(a_) * 0.12, 0.16, math.cos(a_) * 0.12), (math.sin(a_) * 0.23, 0.012, math.cos(a_) * 0.23)], 6), 0.013, 6), wood(WALNUT, 1)); stand.add(tube(curve([(0, 1.62, 0), (math.sin(a_) * 0.09, 1.60, math.cos(a_) * 0.09), (math.sin(a_) * 0.13, 1.70, math.cos(a_) * 0.13)], 6), 0.010, 6), wood(WALNUT, 1))
R.add(stand, ax, FY, az); R.add(coat(0x4a3a24, 0.84, 0.44, lining=0x5a4a34, zip_=True, seed=6), ax + 0.01, FY + 0.80, az - 0.03, 200); R.add(cap(0x4a1a14), ax, FY + 1.80, az, 200)
mp_ = frame(earls_map(), 1.55, 0.96, 0.04, DARKWOOD); [setattr(q, 'd', min(q.d, 1.5)) for q in mp_.parts]; R.add(mp_, dx + 0.0, 1.78, N, 0)
bn = OF['bin']; R.one(lathe([(0, 0.004), (0.125, 0.004), (0.13, 0), (0.155, 0.30), (0.160, 0.305), (0.152, 0.30), (0.126, 0.012), (0, 0.012)], 16, 45), metal(0x33383a, 0.15, wear=0.8), x=-bn['x'], y=FY, z=bn['z'])
def ball_of_paper(s): r = np.random.default_rng(s); b_ = ball(0.040, 7); b_ = Shape(b_.v * (1 + r.uniform(-0.22, 0.14, (len(b_.v), 1))), b_.f); return smooth(b_.v, b_.f, 20) if isinstance(b_, tuple) else b_
def crumple(s):
    b_ = ball(0.042, 8); q = b_.v - [0, 0.042, 0]; from paint import noise as nn; v = q * (1 + 0.42 * nn(q + s * 3.1, 34))[:, None] + [0, 0.036, 0]; return smooth(v, b_.f, 12)
for i, (x, y, z) in enumerate(((0, 0.24, 0), (0.05, 0.20, 0.05), (-0.05, 0.21, -0.03), (0.02, 0.30, 0.03), (0.27, 0, 0.12), (-0.24, 0, 0.18), (0.10, 0, 0.33), (-0.06, 0, -0.27))): R.one(crumple(i), lambda T: rgb(0x827c68) * (0.95 + 0.1 * noise(T.q, 60) - 0.45 * (np.sin(T.q[:, 1] * 700 + T.q[:, 0] * 200) > 0.90))[:, None], x=-bn['x'] + x, y=FY + y, z=bn['z'] + z, d=1.6)

# ---- the stockroom -------------------------------------------------------------------------------------------------------------------------
sf = SR['safe']; fx_, fz_ = -sf['x'], sf['z']
def safe(w=0.9, h=1.5, d=0.74):
    t = Thing(); g_ = lambda T: np.where(((np.abs(np.maximum(np.abs(T.q[:, 0]) - (w / 2 - 0.13), np.abs(T.q[:, 1] - 0.68) - 0.60) ) < 0.005) & (T.n[:, 2] > 0.8))[:, None], rgb(0x8a6c28), painted(0x22352b, 0x16130f, 0.4, scuff=0.2)(T)); t.add(box(w, h - 0.05, d, 0.02), painted(0x1e2e26, 0x16130f, 0.5), y=0.05); t.add(box(w - 0.08, 0.05, d - 0.08), plain(0x0e0e0d)); t.add(box(w - 0.10, h - 0.15, 0.035, 0.012), g_, y=0.10, z=d / 2 + 0.012, d=1.3)
    for y in (0.32, 1.12): t.add(drum(0.022, 0.16, 10, 0.004), metal(NICKEL), x=-w / 2 + 0.055, y=y, z=d / 2 + 0.03)
    def dial(T): a_ = np.arctan2(T.q[:, 0], T.q[:, 2]); r = np.hypot(T.q[:, 0], T.q[:, 2]); return np.where(((r > 0.048) & (np.mod(a_ * 40 / (2 * math.pi), 1) < 0.22) & (T.n[:, 1] > 0.5))[:, None], rgb(0x8e8870), rgb(0x141414) if True else 0)
    t.add(lathe([(0, 0), (0.066, 0), (0.066, 0.012), (0.030, 0.016), (0.026, 0.040), (0, 0.042)], 20, 40).placed(pitch=90), dial, x=0.12, y=1.02, z=d / 2 + 0.03, d=2)
    t.add(drum(0.040, 0.04, 14, 0.006).placed(pitch=90), metal(0x7a6030), x=0.12, y=0.78, z=d / 2 + 0.03)
    for i in range(3): a_ = 2 * math.pi * i / 3 + 0.3; t.add(rod((0.12, 0.78, d / 2 + 0.055), (0.12 + math.sin(a_) * 0.15, 0.78 + math.cos(a_) * 0.15, d / 2 + 0.065), 0.012, 7), metal(0x7a6030, wear=0.9)); t.add(ball(0.020, 8), metal(0x7a6030), x=0.12 + math.sin(a_) * 0.15, y=0.76 + math.cos(a_) * 0.15, z=d / 2 + 0.065)
    return t.add(panel(0.34, 0.09), picture(Sign(340, 90, 0x22352b).text('IRONSIDE', 170, 46, 58, 0x8a6c28, 'serif').im, 0.34, 0.09, back=0x22352b), y=1.27, z=d / 2 + 0.0302, d=2)
R.add(safe(), fx_, FY, fz_)
def stencil(*lines): s = Sign(400, 90 * len(lines) + 20, 0x5c452c); [s.text(l, 200, 55 + i * 88, 70, 0x2a1c12, 'type', wide=370) for i, l in enumerate(lines)]; return s.im
GOODS = [stencil('PAPER', 'TOWELS 24'), stencil('BEANS', '48 TINS'), stencil('MOTOR OIL', '30W  24'), None, stencil('CORN', 'FLAKES')]
for i, b_ in enumerate(SR['boxes']):
    x, z = -b_['x'], b_['z']
    if i == 3: R.add(crate(b_['w'], b_['h'] - 0.015, b_['d'], PINE, 5), x, FY, z, 0); [R.one(box(b_['w'], 0.015, b_['d'] / 5 - 0.012, 0.003), wood(PINE, 0, wear=0.8), x=x, y=FY + b_['h'] - 0.015, z=z + (q - 2) * b_['d'] / 5) for q in range(5)]; continue
    if b_.get('fallen'): R.add(Thing().put(carton(b_['w'], b_['h'], b_['d'], GOODS[4], open_=True, seed=9), y=0, pitch=90), x, FY + 0.30, z - 0.25, 25); [R.place(BOX['flakes'], x + u, FY + 0.036, z + v, a_, pitch=-90) for u, v, a_ in ((-0.10, 0.50, 40), (0.22, 0.42, -20), (0.02, 0.72, 100))]; continue
    R.add(carton(b_['w'], b_['h'], b_['d'], GOODS[i], seed=i), x, FY + b_.get('on', 0), z, (4, -9, 3)[i])
rk = SR['racks'][0]; kx_, kz_, kl_ = -rk['x'], rk['z'], rk['length']
def racking(L, h=2.0, d=0.5, levels=(0.12, 0.62, 1.04, 1.52)):
    t = Thing(); m = painted(0x3c423e, 0x4a2c18, 0.7)
    for x in (-L / 2 + 0.02, L / 2 - 0.02): [t.add(box(0.035, h, 0.035, 0.003), m, x=x, z=z) for z in (-d / 2 + 0.02, d / 2 - 0.02)]
    for y in levels: t.add(box(L, 0.03, d, 0.004), m, y=y - 0.03)
    return t
R.add(racking(kl_), kx_, FY, kz_, 90); r = np.random.default_rng(5)
for j, (y, row) in enumerate(((0.12, (('c', 0.55, 0.36, 2), ('c', 0.50, 0.32, 1), ('c', 0.6, 0.38, 0))), (0.62, (('j', 5), ('c', 0.45, 0.28, 3))), (1.04, (('g', 0.72), ('o', 9))), (1.52, (('c', 0.7, 0.32, 0), ('c', 0.55, 0.26, 4))))):
    u = -kl_ / 2 + 0.10
    for q in row:
        if q[0] == 'g': u += q[1]
        elif q[0] == 'c': R.add(carton(q[1], q[2], 0.40, GOODS[q[3]], seed=j * 7 + q[3]), kx_, FY + y, kz_ - u - q[1] / 2, 90 + r.uniform(-4, 4)); u += q[1] + 0.07
        else:
            for k in range(q[1]): R.place(JUG if q[0] == 'j' else OIL, kx_ + 0.08, FY + y, kz_ - u - 0.09, 90 + r.uniform(-8, 8), tint=0.9); u += 0.19 if q[0] == 'j' else 0.112
            u += 0.08
sc = SR['scanner']; ux, uz = -sc['x'], sc['z']
def scanner():
    """Earl's scanner: a steel box, a row of channel lamps, two knobs, its aerial up. Its face to +z."""
    t = Thing(); t.add(box(0.36, 0.115, 0.26, 0.008), painted(0x2c3032, 0x6a6a64, 0.4), y=0.012); [t.add(drum(0.014, 0.014, 8), plain(0x101010), x=a_ * 0.14, z=b_ * 0.09) for a_ in (-1, 1) for b_ in (-1, 1)]; t.add(box(0.34, 0.095, 0.008, 0.003), metal(0x5a5c5a, brushed=0.5), y=0.022, z=0.130)
    for i in range(10): t.add(box(0.012, 0.016, 0.006, 0.002), plain(0x5a120c), x=-0.13 + i * 0.021, y=0.082, z=0.136); t.add(box(0.012, 0.012, 0.012, 0.002), plain(0x141414), x=-0.13 + i * 0.021, y=0.052, z=0.138)
    for x in (0.105, 0.145): t.add(drum(0.015, 0.02, 12, 0.003).placed(pitch=90), plain(0x141414, wear=0.8), x=x, y=0.066, z=0.134)
    return t.add(rod((0.13, 0.12, -0.09), (0.15, 0.58, -0.09), 0.0035, 5, 0.0018), metal(NICKEL)).add(ball(0.006, 6), metal(NICKEL), x=0.15, y=0.575, z=-0.09)
R.add(scanner(), ux, FY + sc['on'] - 0.001, uz, 90)
if __name__ == '__main__': R.bake(sys.argv[1] if len(sys.argv) > 1 else None)
