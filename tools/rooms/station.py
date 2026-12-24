"""The ranger station: a home that's become a command post. x east, z south, from the cabin's centre; y 0 its floor
(src/base/stationLayout.js cabinLayout has the walls, and the furniture you can't walk through: tests/rooms.test.js holds
the two together)."""
import sys
from pieces import *
from prints import *

HW, HD, H, RISE, PART = 6.0, 4.0, 3.0, 1.6, -0.5
IN = 0.12  # the walls' inside faces, from their middles
W, E, S, N = -HW + IN, HW - IN, HD - IN, -HD + IN
PS, PN = PART + IN, PART - IN  # the partition's faces: the main room's, the comms room's
PINEW, FLOOR, BEAM, TRIM = 0x5a4028, 0x4a3420, 0x33241a, 0x5e4830
DESK, POSTER, BOARD = (-2.5, -3.3), dict(x=1.5, w=1.3, h=1.12, bottom=1.04), dict(x=-1.3, w=2.4, h=1.25, bottom=0.98)
BUNK = dict(x=-0.45, z=-3.39, w=2.0, d=0.9, decks=(0.24, 1.22), top=0.19)

R = Room('station', 2048, eyes((-5.2, 5.2, 0.2, 3.4), (-5.2, 5.2, -3.3, -1.0), (3.4, 3.6, -0.6, -0.4)), info={'furniture': {}})

# ---- the shell --------------------------------------------------------------------------------------------------------------
WINDOWS = [('z', S, -3.2, -1), ('z', S, 3.2, -1), ('x', W, 1.8, 1), ('x', E, 1.8, -1)]  # (0.55 either side, 1.3 to 2.1 up)
hole = lambda u: (u - 0.55, u + 0.55, 1.3, 2.1)
boards = lambda along: wood(PINEW, 1, 0.22, knots=0.45, vary=0.30, wear=0, scuff=0.35)
def shell(shape, paint, d=0.62): shape.again(); R.one(shape, paint, d=d)
shell(lining('z', S, W, E, 0, H, -1, [(-0.7, 0.7, 0, 2.2), hole(-3.2), hole(3.2)]), boards(0)); shell(lining('z', N, W, E, 0, H, 1), boards(0))
shell(lining('x', W, N, S, 0, H, 1, [hole(1.8)]), boards(2)); shell(lining('x', E, N, S, 0, H, -1, [hole(1.8)]), boards(2))
for z, f in ((PS, 1), (PN, -1)): shell(lining('z', z, W, E, 0, H, f, [(2.9, 4.1, 0, 2.2)]), boards(0))
shell(flat(W, E, N, S, 0.018), wood(FLOOR, 0, 0.19, knots=0.15, vary=0.34, wear=0, gap=0.75), 0.72)
# Under the roof: its boards, both slopes, and the gables' ends.
for s in (-1, 1):
    a = np.array([[W - 0.2, H - 0.02, s * HD], [E + 0.2, H - 0.02, s * HD], [E + 0.2, H + RISE - 0.1, 0], [W - 0.2, H + RISE - 0.1, 0]]); n = np.cross(a[1] - a[0], a[2] - a[0]); f = [[0, 1, 2], [0, 2, 3]]
    if n[1] > 0: f = [t[::-1] for t in f]; n = -n
    sl = Shape(a, f, [n / np.linalg.norm(n)] * 4); shell(sl, wood(0x3c2c1e, 0, 0.24, vary=0.3, wear=0), 0.45)
for x, f in ((W + 0.001, 1), (E - 0.001, -1)):
    a = [[x, H, -HD], [x, H, HD], [x, H + RISE - 0.1, 0]]; sh = Shape(a, [[0, 1, 2]] if f < 0 else [[0, 2, 1]], [[f, 0, 0]] * 3); n = np.cross(sh.v[sh.f[0][1]] - sh.v[sh.f[0][0]], sh.v[sh.f[0][2]] - sh.v[sh.f[0][0]])
    if n[0] * f < 0: sh.f = sh.f[:, ::-1]
    shell(sh, boards(2), 0.5)
for x in (-4, -2, 0, 2, 4): R.one(box(0.15, 0.20, HD * 2 - 0.2, 0.02), wood(BEAM, 2, wear=0.6), x=x, y=H - 0.20)
R.one(box(HW * 2 - 0.2, 0.18, 0.16, 0.02), wood(BEAM, 0), y=H + RISE - 0.38)
# Skirting, and the doorways' frames.
def skirt(axis, at, a, b, f):
    if axis == 'z': R.one(box(b - a, 0.11, 0.022, 0.006), wood(TRIM, 0, scuff=0.4), x=(a + b) / 2, z=at + f * 0.011)
    else: R.one(box(0.022, 0.11, b - a, 0.006), wood(TRIM, 2, scuff=0.4), x=at + f * 0.011, z=(a + b) / 2)
for a, b in ((W, -0.79), (0.79, E)): skirt('z', S, a, b, -1)
for z, f in ((PS, 1), (PN, -1)):
    for a, b in ((W, 2.81), (4.19, E)): skirt('z', z, a, b, f)
skirt('z', N, W, E, 1)
for x, f in ((W, 1), (E, -1)): skirt('x', x, N, PN, f); skirt('x', x, PS, S, f)
def doorframe(x, half, z, f, top=2.2):
    for s in (-1, 1): R.one(box(0.09, top + 0.09, 0.03, 0.006), wood(TRIM, 1, wear=0.8, scuff=0.3), x=x + s * (half + 0.045), z=z + f * 0.015)
    R.one(box(half * 2, 0.09, 0.03, 0.006), wood(TRIM, 0, wear=0.6), x=x, y=top, z=z + f * 0.015)
doorframe(0, 0.7, S, -1); doorframe(3.5, 0.6, PS, 1); doorframe(3.5, 0.6, PN, -1)

def outside(seed, w=260, h=190):
    """Through the glass: the sky, and the tops of the firs. (Coloured by the hour, in the game.)"""
    im = Image.new('RGB', (w, h), (235, 235, 235)); d = ImageDraw.Draw(im); g = np.random.default_rng(seed)
    for layer, tone in ((0.40, 120), (0.62, 62), (0.86, 30)):
        for _ in range(26): x = g.uniform(-10, w + 10); s = g.uniform(0.5, 0.95) * h * (0.6 + layer * 0.5); b = h * (layer + 0.42); [d.polygon([(x - s * 0.17 * (1 - k * 0.24), b - s * k * 0.26), (x, b - s * (k * 0.26 + 0.42)), (x + s * 0.17 * (1 - k * 0.24), b - s * k * 0.26)], fill=(tone,) * 3) for k in range(3)]
    a = arr(im.filter(ImageFilter.GaussianBlur(1.3))); y = np.linspace(0, 1, h)[:, None, None]; return img(a * (0.72 + 0.28 * (1 - y)))

def window(w=1.1, h=0.8, seed=1, cloth_=(0x5c2a22, 0x7a6e56), kind='check', drawn=0.36, hang=1.12):
    """Its middle at the origin, on a wall at z 0: casing, sill, sashes, the glass; a curtain drawn back each side."""
    t = Thing(); f = wood(TRIM, 0, wear=0.6); fy = wood(TRIM, 1, wear=0.6); im = outside(seed)
    t.add(panel(w, h), picture(im, w, h, old=0), z=0.006, d=1.3)
    for s in (-1, 1): t.add(box(0.085, h + 0.17, 0.045, 0.008), fy, x=s * (w / 2 + 0.042), y=-h / 2 - 0.085, z=0.02); t.add(box(0.032, h, 0.024, 0.005), fy, x=s * (w / 2 - 0.016), y=-h / 2, z=0.014)
    t.add(box(w + 0.17, 0.085, 0.045, 0.008), f, y=h / 2, z=0.021); t.add(box(w + 0.24, 0.035, 0.11, 0.01), f, y=-h / 2 - 0.035, z=0.05); t.add(box(w + 0.14, 0.07, 0.03, 0.006), f, y=-h / 2 - 0.105, z=0.014)
    t.add(box(w - 0.06, 0.036, 0.026, 0.005), f, y=-0.018, z=0.018); t.add(box(0.02, h, 0.018, 0.004), fy, y=-h / 2, z=0.012)
    for y in (-h / 2, h / 2 - 0.03): t.add(box(w - 0.06, 0.03, 0.024, 0.005), f, y=y, z=0.014)
    if cloth_:
        t.add(rod((-w / 2 - 0.2, h / 2 + 0.13, 0.085), (w / 2 + 0.2, h / 2 + 0.13, 0.085), 0.010, 6), metal(0x2a2622))
        for s in (-1, 1):
            t.add(ball(0.019, 8), metal(0x2a2622), x=s * (w / 2 + 0.2), y=h / 2 + 0.111, z=0.085); t.add(box(0.02, 0.03, 0.09), metal(0x2a2622), x=s * (w / 2 + 0.13), y=h / 2 + 0.115, z=0.045)
            t.put(curtain(drawn, hang, cloth_[0], kind, cloth_[1], gather=4, seed=seed + s), x=s * (w / 2 + 0.05), y=h / 2 + 0.14 - hang, z=0.085)
    return t
def hang_window(axis, at, u, f, seed, **k):
    t = window(seed=seed, **k); pane, rest = Thing(), Thing(); pane.parts, rest.parts = t.parts[:1], t.parts[1:]; yaw = {('z', -1): 180, ('z', 1): 0, ('x', 1): 90, ('x', -1): -90}[axis, f]
    x, z = (u, at) if axis == 'z' else (at, u); R.add(pane, x, 1.7, z, yaw, group='pane'); R.add(rest, x, 1.7, z, yaw)
if __name__ == '__main__':
    for i, (axis, at_, u, f) in enumerate(WINDOWS): hang_window(axis, at_, u, f, i + 1)

def solid(id_, x, z, w, d, h): R.info['furniture'][id_] = [x, z, w, d, h]

# ---- west: the kitchen --------------------------------------------------------------------------------------------------------
def woodstove():
    """Cast iron, its door to +z."""
    t = Thing(); m = metal(0x1f2021, 0.10, wear=0.5); t.add(box(0.62, 0.46, 0.66, 0.02), m, y=0.17); t.add(box(0.70, 0.045, 0.74, 0.014), m, y=0.63); t.add(box(0.66, 0.035, 0.70, 0.01), m, y=0.145)
    for sx in (-1, 1):
        for sz in (-1, 1): t.add(tube(curve([(sx * 0.25, 0.16, sz * 0.27), (sx * 0.29, 0.10, sz * 0.31), (sx * 0.27, 0.04, sz * 0.29), (sx * 0.31, 0, sz * 0.33)], 7), [0.034, 0.03, 0.026, 0.022, 0.02, 0.022, 0.026], 6), m)
    for x0 in (-0.17, 0.17): t.add(lathe([(0, 0), (0.105, 0), (0.105, 0.008), (0.09, 0.012), (0, 0.012)], 14), m, x=x0, y=0.672, z=0.10)
    for s in (-1, 1): t.add(box(0.045, 0.30, 0.03, 0.008), m, x=s * 0.18, y=0.25, z=0.335); t.add(box(0.33, 0.045, 0.03, 0.008), m, y=0.25 if s < 0 else 0.505, z=0.335)
    t.add(tube(curve([(0.21, 0.40, 0.35), (0.25, 0.40, 0.385), (0.25, 0.33, 0.39)], 6), 0.010, 6), metal(NICKEL)); t.add(box(0.30, 0.012, 0.10, 0.005), m, y=0.215, z=0.38)
    for i in range(4): t.add(box(0.30, 0.012, 0.012, 0.003), m, y=0.30 + i * 0.052, z=0.338)
    t.add(lathe([(0.105, 0), (0.105, 0.05), (0.082, 0.06), (0.082, 0.62)], 14), m, y=0.675, z=-0.20); return t
def embers():
    a = np.zeros((90, 120, 3)); y, x = np.mgrid[0:90, 0:120]; n = land(120, 90, 5, 6); f = np.clip(1.25 - (90 - y) / 78 + (n - 0.5) * 1.5 - ((x - 60) / 62) ** 2 * 0.7, 0, 1); a[..., 0] = f ** 0.6; a[..., 1] = f ** 1.5 * 0.62; a[..., 2] = f ** 3 * 0.28; return img(a)
sx, sz = -5.3, 0.5; solid('stove', sx, sz, 0.75, 0.65, 0.8)
def slabs(T): x, z = T.p[:, 0] / 0.29, T.p[:, 2] / 0.29 + 0.5 * np.mod(np.floor(T.p[:, 0] / 0.29), 2); i, j = np.floor(x), np.floor(z); e = np.minimum(0.5 - np.abs(np.mod(x, 1) - 0.5), 0.5 - np.abs(np.mod(z, 1) - 0.5)); return rgb(0x3a3632) * (0.8 + 0.4 * hashed(i * 3 + j * 11))[:, None] * (1 - 0.5 * step(0.05, 0.01, e))[:, None] * (1 + 0.12 * noise(T.p, 30))[:, None]
R.one(box(1.25, 0.045, 1.25, 0.008), slabs, x=sx + 0.05, z=sz, y=0.012); R.add(woodstove(), sx, 0.05, sz, 90)
R.one(panel(0.31, 0.215), picture(embers(), 0.31, 0.215, old=0), x=sx + 0.332, y=0.05 + 0.40, z=sz, yaw=90, group='fire', d=1.4)
pipe = metal(0x222324, 0.12); R.one(lathe([(0.08, 0), (0.08, 2.72 + RISE * 0.12)], 14), pipe, x=sx - 0.20, z=sz, y=1.30); R.one(lathe([(0.09, 0), (0.095, 0.02), (0.09, 0.04)], 14), pipe, x=sx - 0.20, z=sz, y=2.05)
R.add(kettle(), sx + 0.12, 0.73, sz - 0.15, 35)
for i, (y, z) in enumerate([(0.07, 0), (0.07, .125), (0.07, .25), (0.07, .375), (0.175, .06), (0.175, .185), (0.175, .31), (0.28, .12), (0.28, .25)]): R.add(log(0.40, 0.060, i, halved=i % 3 == 1), W + 0.24, y if i % 3 != 1 else y - 0.03, sz - 1.02 + z * 0.96 - 0.10 + 0.05, 90 + (i * 37 % 9 - 4))
R.add(axe(), W + 0.13, 0.02, sz + 0.86, 90, pitch=0, roll=9)
R.lamp(sx + 0.75, 0.55, sz, 0.55, 1.5, (1.3, 0.8, 0.4))

kx, kz, kw = -3.95, HD - 0.42, 3.9; solid('kitchen', kx, kz, kw, 0.62, 0.92); GREEN = 0x56624a
R.add(counter(3.22, 0.60, 0.91, GREEN, doors=5, sink=(-0.41, 0.52)), kx + 0.34, 0.015, kz + 0.005, 180)
R.add(fridge(0.62, 1.46, 0.60), kx - kw / 2 + 0.32, 0.015, kz, 180)
# On it: the percolator on the ring; the plates standing in their rack. Nothing else.
def ring_stove():
    t = Thing(); m = painted(0x4a5a4c, 0x222222, 0.7); t.add(box(0.52, 0.07, 0.32, 0.012), m, y=0.02)
    for s in (-1, 1): t.add(lathe([(0.04, 0), (0.055, 0.012), (0.03, 0.018), (0, 0.018)], 12), metal(IRON), x=s * 0.13, y=0.09); t.add(drum(0.016, 0.018, 10, 0.003).placed(pitch=90), plain(0x141210), x=s * 0.13, y=0.055, z=0.16)
    for s in (-1, 1):
        for a in (0, 90): t.add(box(0.21, 0.008, 0.012, 0.002), metal(IRON), x=s * 0.13, y=0.112, yaw=a + 45)
    return t
R.add(ring_stove(), -2.62, 0.925, kz + 0.02, 180); R.add(percolator(), -2.75, 1.045, kz + 0.02, 200)
rack = Thing()
for i in range(8): rack.add(rod((-0.16 + i * 0.045, 0.02, -0.10), (-0.16 + i * 0.045, 0.12, -0.10), 0.0035, 4), metal(NICKEL)); rack.add(rod((-0.16 + i * 0.045, 0.02, 0.10), (-0.16 + i * 0.045, 0.09, 0.10), 0.0035, 4), metal(NICKEL))
for s in (-1, 1): rack.add(rod((-0.18, 0.02, s * 0.10), (0.18, 0.02, s * 0.10), 0.004, 5), metal(NICKEL))
for i in range(4): rack.put(plate(), x=-0.115 + i * 0.068, y=0.135, z=0, yaw=90, pitch=82)
R.add(rack, -4.52, 0.925, kz + 0.02, 180)
# One shelf by the window: the tins they've left, and two mugs hung under it. The pans, the other side.
shelf_w = 1.0; xs = -4.98
R.one(box(shelf_w, 0.028, 0.20, 0.005), wood(TRIM, 0, wear=0.8), x=xs, y=1.62, z=S - 0.10)
for s in (-1, 1): R.one(cut([(0, 0), (0.16, 0), (0.15, -0.02), (0.03, -0.15), (0, -0.16)], 0.022, 0.003), wood(TRIM, 0), x=xs + s * 0.40, y=1.62, z=S, yaw=90)
def tin_label(name, c, band=0x8a8468, ink=0x8a8468, art=None):
    s = Sign(320, 150, c).rect(0, 104, 320, 150, band)
    for x in (80, 240):
        s.text(name, x, 44, 34, ink, 'sans', wide=140)
        if art: s.oval(x - 20, 66, x + 20, 100, art)
    return s.im.transpose(Image.Transpose.ROTATE_180).transpose(Image.Transpose.ROTATE_180)
TINS = [tin(tin_label('BEANS', 0x2c4a34, art=0x7a3a20)), tin(tin_label('PEACHES', 0x7a5a1c, ink=0x2a1810, art=0xa06a24)), tin(tin_label('SOUP', 0x6c1e16, art=0xa88430))]
for x, y, k in [(-5.30, 0, 0), (-5.20, 0, 0), (-5.25, 0.111, 0), (-5.05, 0, 2), (-4.96, 0, 2), (-4.80, 0, 1)]: R.place(TINS[k], xs + 4.98 + x, 1.649 + y, S - 0.10, yaw=(x * 977) % 60 - 30 + 180)
for i, (r_, l_) in enumerate(((0.125, 0.19), (0.10, 0.17), (0.085, 0.15))):
    x = -2.28 + i * 0.27; R.one(rod((x, 1.86, S), (x, 1.87, S - 0.05), 0.006, 5), metal(IRON)); t = Thing().put(pan(r_, IRON, l_), y=0); R.add(Thing().put(t, pitch=-90, roll=180), x, 1.86 - l_ - r_ + 0.012, S - 0.012, 180)

tx, tz = -2.8, 2.0; solid('table', tx, tz, 1.3, 0.85, 0.76); R.add(table(1.3, 0.85, 0.745, 0x5e452c), tx, 0.018, tz)
for x, z, yaw, k in ((-0.93, 0.02, 90, None), (0.98, 0.06, -108, 0x3f5a58), (-0.28, -0.72, 4, None), (0.36, -0.86, -22, None)): R.add(chair(k or WALNUT, 'painted' if k else ('rush' if x < 0 and z < 0 else None)), tx + x, 0.018, tz + z, yaw)
R.add(lantern(), tx + 0.12, 0.763, tz + 0.10, 20); R.lamp(tx + 0.12, 1.06, tz + 0.10, 0.9, 1.5)
# A hand of cards given up on, three mugs.
CARD = Sign(60, 84, 0x8a8672); CARD.text('7', 12, 14, 18, 0x7a1a14).oval(22, 30, 38, 46, 0x7a1a14).text('7', 48, 70, 18, 0x7a1a14); CARD2 = Sign(60, 84, 0x5a2420); [CARD2.line([(x, 0), (x + 40, 84)], 0x8a7a66, 2) for x in range(-40, 60, 10)]
for i in range(5): R.one(box(0.063, 0.0012, 0.088, 0.0003), flatprint(CARD.im, 0.063, 0.088), x=tx - 0.36 + i * 0.022, y=0.7635 + i * 0.0012, z=tz + 0.20 - abs(i - 2) * 0.004, yaw=24 - i * 12, d=2.4)
for x, z, a in ((-0.02, -0.20, 10), (0.38, 0.02, 80)): R.one(box(0.063, 0.014, 0.088, 0.001), flatprint(CARD2.im, 0.063, 0.088), x=tx + x, y=0.763, z=tz + z, yaw=a, d=2.2)
for x, z, a, c in ((-0.50, -0.02, 160, 0x5a6a5c), (0.50, 0.24, 40, 0x6a2c22), (-0.12, -0.32, 250, 0x3a4a62)): R.add(mug(c), tx + x, 0.763, tz + z, a)

# ---- the middle wall: Ellen's board and her desk; the station's plan (the game hangs it) ----------------------------------------------
def cork(T): return rgb(0x6a4c30) * (1 + 0.16 * noise(T.q, 70) + 0.10 * fbm(T.q, 14) - 0.35 * (noise(T.q + 5, 150) > 0.74))[:, None]
B = BOARD; bz = PART + 0.115; R.one(box(B['w'], B['h'], 0.016, 0.001), cork, x=B['x'], y=B['bottom'], z=bz + 0.0125, d=1.0)
for s in (-1, 1): R.one(box(0.05, B['h'] + 0.10, 0.034, 0.007), wood(DARKWOOD, 1, wear=0.6), x=B['x'] + s * (B['w'] / 2 + 0.025), y=B['bottom'] - 0.05, z=bz + 0.02); R.one(box(B['w'], 0.05, 0.034, 0.007), wood(DARKWOOD, 0, wear=0.6), x=B['x'], y=B['bottom'] + (B['h'] if s > 0 else -0.05), z=bz + 0.02)
yl = B['bottom'] + B['h'] + 0.17
for s in (-1, 1): R.one(tube(curve([(B['x'] + s * 0.62, yl - 0.08, bz), (B['x'] + s * 0.62, yl + 0.03, bz + 0.06), (B['x'] + s * 0.62, yl + 0.02, bz + 0.21)], 7), 0.008, 6), metal(0x2a2622))
hood = [(-0.05, 0), (-0.042, 0.035), (-0.016, 0.055), (0.016, 0.055), (0.042, 0.035), (0.05, 0), (0.044, 0), (0.036, 0.03), (0.012, 0.048), (-0.012, 0.048), (-0.036, 0.03), (-0.044, 0)]
R.one(cut(hood, 1.5, 0, 30), metal(0x2c3a30, 0.1, wear=0.8), x=B['x'], y=yl - 0.03, z=bz + 0.23, yaw=90); R.one(rod((-0.70, 0, 0), (0.70, 0, 0), 0.014, 8), lambda T: np.full((len(T.q), 3), [1.0, 0.92, 0.72]), x=B['x'], y=yl - 0.012, z=bz + 0.23, glow=True)
for i in range(4): R.lamp(B['x'] - 0.75 + i * 0.5, yl - 0.03, bz + 0.24, 0.62, 0.55, (1.05, 1.0, 0.86))
dx, dz, dw, dd, dh = -1.8, bz + 0.275, 1.3, 0.55, 0.76; solid('ellenDesk', dx, dz, dw, dd, dh); DY = dh
R.add(table(dw, dd, dh - 0.018, 0x5a4028, drawer=True), dx, 0.018, dz)
nb = Sign(420, 300, 0x827e6a).rect(206, 0, 214, 300, 0x4a4638).scrawl(24, 34, 190, 10, 25, 0x20243a, 3).scrawl(232, 34, 396, 7, 25, 0x20243a, 9)
R.one(box(0.31, 0.012, 0.225, 0.004), plain(0x4a1c14), x=dx - 0.14, y=DY, z=dz + 0.05, yaw=7); R.one(box(0.295, 0.007, 0.21, 0.003), flatprint(nb.im, 0.295, 0.21, 0x827e6a), x=dx - 0.14, y=DY + 0.012, z=dz + 0.05, yaw=7, d=3)
R.one(rod((-0.08, 0, 0), (0.075, 0, 0), 0.0038, 6), plain(0x8a6a20), x=dx - 0.05, y=DY + 0.023, z=dz + 0.08, yaw=38)
def recorder():
    """Earl's cassette recorder, lying flat, its window and its row of keys."""
    t = Thing().add(box(0.145, 0.045, 0.245, 0.010), plain(0x1c1d1e, 0.06, 30, 0.8)); w_ = Sign(110, 74, 0x101112).rect(8, 12, 102, 50, 0x8a8468).oval(24, 24, 42, 42, 0x1a1a1a).oval(68, 24, 86, 42, 0x1a1a1a).rect(8, 54, 102, 64, 0x7a2a1c); t.add(box(0.108, 0.004, 0.074, 0.001), flatprint(w_.im, 0.108, 0.074), y=0.045, z=-0.052, d=3.5)
    for i in range(5): t.add(box(0.021, 0.013, 0.026, 0.004), plain(0x5a5a56 if i != 1 else 0x7a1c14), x=-0.05 + i * 0.025, y=0.043, z=0.012)
    t.add(box(0.11, 0.002, 0.075, 0.0005), lambda T: rgb(0x2c2d2e) * (0.45 + 0.75 * (np.sin(T.q[:, 0] * 900) * np.sin(T.q[:, 2] * 900) > -0.2))[:, None], y=0.0455, z=0.073, d=3); return t
R.add(recorder(), dx + 0.34, DY, dz + 0.06, -14); R.add(mug(0x4c5c50), dx - 0.50, DY, dz + 0.10, 120)
R.add(papers(4, 5), dx + 0.08, DY, dz - 0.12, 4)
ball_ = ball(0.036, 12); R.one(ball_, lambda T: rgb(0x7a1c14) * (0.75 + 0.3 * np.abs(np.sin(T.q[:, 1] * 420 + T.q[:, 0] * 330 + 3 * noise(T.q, 30))))[:, None], x=dx - 0.42, y=DY, z=dz - 0.14); R.one(tube(curve([(dx - 0.40, DY + 0.004, dz - 0.12), (dx - 0.33, DY + 0.003, dz - 0.05), (dx - 0.38, DY + 0.003, dz + 0.0), (dx - 0.30, DY + 0.003, dz + 0.02)], 14), 0.0022, 4), plain(0x7a1c14))
R.add(chair(OAK), dx - 0.02, 0.018, dz + 0.68, 196)

# ---- east: the family's corner ---------------------------------------------------------------------------------------------------
cx, cz = E + 0.0 - 0.44, 1.85; solid('couch', HW - 0.56, 1.85, 0.84, 1.8, 0.8)
R.add(couch(1.80, 0.84, 0.80, 0x44523e), cx, 0.018, cz, -90); R.add(throw(0.46, 0.46, 0.34, 0x6a2a20, 'plaid', 0x26241f, 0.11), cx + 0.14, 0.555, cz + 0.45, -90)
ax_, az_ = 4.02, 3.24; solid('armchair', ax_, az_, 0.9, 0.8, 0.9); R.add(couch(0.90, 0.84, 0.92, 0x5a4428, seats=1), ax_, 0.018, az_, 160)
R.add(lamp_floor(1.55), 5.38, 0.018, 3.34); R.lamp(5.38, 1.24, 3.34, 1.5, 2.4); R.lamp(5.38, 1.60, 3.34, 0.9, 0.9)
R.add(rug_round(1.7, 1.25), 3.98, 0.018, 2.06, 80)
# A story left open on the arm of the couch, face down; Junie's crayons and a drawing on the rug.
R.one(cut([(-0.115, 0), (0, 0.045), (0.115, 0), (0.115, 0.007), (0, 0.055), (-0.115, 0.007)], 0.17, 0.001).placed(), plain(0x2c4a5a, 0.1, 30), x=cx - 0.02, y=0.60, z=cz - 0.81, yaw=70)
R.one(box(0.30, 0.0015, 0.22, 0.0003), flatprint(draw_family(), 0.30, 0.22), x=3.72, y=0.041, z=2.14, yaw=148, d=2.6)
for i, c in enumerate((0x8a2a1c, 0x2c4470, 0x3c5a2c, 0xa8822c)): R.one(rod((-0.04, 0.005, 0), (0.04, 0.005, 0), 0.0055, 6), plain(c), x=3.55 + 0.07 * (i % 2) + 0.03 * i, y=0.041, z=1.93 + 0.045 * i, yaw=i * 53)
bx, bw, bd = 4.96, 1.36, 0.27; case = (0.07, 0.42, 0.76); R.add(bookcase(bw, 1.10, bd, case), bx, 0.018, PS + bd / 2)
stamp = book_stamp()
for j, (y, a, b) in enumerate([(0.462, -0.62, 0.30), (0.802, -0.30, 0.62)]):
    for k in books(R, stamp, bx + a, bx + b, y, PS + bd / 2 + 0.02, seed=j + 5, tall=(0.20, 0.27)): R.place(stamp, k['x'], k['y'], k['z'], grow=k['grow'], tint=k['tint'])
for i in range(4): R.place(stamp, bx + 0.46, 0.462 + i * 0.038, PS + bd / 2 + 0.01, 90 + i * 4 - 6, roll=0, pitch=0, grow=(0.17, 0.036, 0.24), tint=rgb(BOOKS[(i * 3 + 1) % 8]))
GAMES = [('CHECKERS', 0x6a1c14), ('WORD SQUARES', 0x24405a), ('SNAKES', 0x3a5a2c)]
for i, (n, c) in enumerate(GAMES): s = Sign(420, 60, c).rect(6, 6, 414, 54, None, 0x8a7a50, 2).text(n, 210, 31, 32, 0x9a8a60, 'narrow'); R.add(packet(s.im, 0.42, 0.05, 0.22, c), bx - 0.36 + 0.01 * i, 0.112 + i * 0.051, PS + bd / 2 + 0.02, i * 3 - 3)
R.add(radio_set(), bx + 0.36, 0.112, PS + bd / 2 + 0.03, -4); R.add(lamp_table(0.40, lit=False, shade_=0x6a5a40), bx + 0.44, 1.146, PS + bd / 2)
fam = photo([('ellen', -.21, 0, 8, 1.72), ('wyatt', .25, -.05, -8, 1.62), ('junie', .03, .28, 0, 1.18)], 420, 320, (0.02, 1.31, .43), outdoors())
for im, x, y, w, h, m in ((fam, 4.80, 1.72, 0.40, 0.305, 0.03), (tower_photo(), 5.34, 1.70, 0.22, 0.29, 0.02), (photo([('junie', 0, 0, 10, 1.2)], 260, 320, (0, 1.05, .26), outdoors(260, 320, 5)), 4.40, 1.62, 0.17, 0.21, 0.0)): R.add(frame(im, w, h, 0.022, mat=m), x, y, PS)

# ---- by the front door -------------------------------------------------------------------------------------------------------------
R.one(box(1.0, 0.10, 0.022, 0.006), wood(TRIM, 0, wear=0.7), x=1.42, y=1.66, z=S - 0.011)
for i in range(4): R.one(tube(curve([(1.06 + i * 0.24, 1.71, S - 0.02), (1.06 + i * 0.24, 1.70, S - 0.07), (1.06 + i * 0.24, 1.74, S - 0.085)], 5), 0.007, 5), metal(IRON))
R.add(coat(0x3c4a34, 0.88, 0.42, lining=0x5e5034, zip_=True), 1.06, 0.85, S - 0.02, 180); R.add(coat(0x5a2620, 0.80, 0.38, 'plaid', 0x1c1a18, 0.10, seed=2), 1.54, 0.93, S - 0.02, 180); R.add(coat(0x4a3c5c, 0.56, 0.29, hood=True, zip_=True, seed=4), 1.90, 1.12, S - 0.02, 180)
R.add(boot_pair(0x3a2a1c), 1.06, 0.018, S - 0.22, 176); R.add(boot_pair(0x24302a, 0.30, 0.26, 0.088, laces=0x24302a, seed=2), 1.48, 0.018, S - 0.20, 186); R.add(boot_pair(0x6a2a20, 0.20, 0.19, 0.072, laces=0x6a2a20, spread=0.10), 1.84, 0.018, S - 0.17, 172)
R.add(rug_flat(1.15, 0.66, 0x4a3426, 0x2e2a22, 'stripe', 0.11), 0.0, 0.018, 3.36)
R.add(pendant(0.62, 0.19), 0.0, H - 0.20, 1.6)

# ---- the comms room ------------------------------------------------------------------------------------------------------------------
DX, DZ = DESK; GREY, TOP = 0x424a40, 0x363a32
desk = Thing(); pg = painted(GREY, 0x26241f, 0.5); desk.add(box(1.80, 0.035, 0.72, 0.008), plain(TOP, 0.08, 20, 0.8), y=0.745, d=1.5); desk.add(box(1.74, 0.04, 0.66), pg, y=0.705)
for s in (-1, 1):
    desk.add(box(0.44, 0.63, 0.66, 0.005), pg, x=s * 0.65, y=0.075); desk.add(box(0.40, 0.075, 0.60), plain(0x151412), x=s * 0.65)
    for y, h in ((0.09, 0.27), (0.37, 0.155), (0.535, 0.155)): desk.add(box(0.41, h, 0.02, 0.005), pg, x=s * 0.65, y=y, z=0.332); desk.add(box(0.13, 0.014, 0.018, 0.004), metal(NICKEL), x=s * 0.65, y=y + h * 0.62, z=0.348)
desk.add(box(0.88, 0.42, 0.02), pg, y=0.28, z=-0.30); desk.add(box(0.86, 0.10, 0.02, 0.004), pg, y=0.60, z=0.332); R.add(desk, DX, 0.018, DZ)
TY = 0.798
def base_radio():
    """The base set: a steel case, its speaker's louvres, a tuning dial, a meter, three knobs and a row of switches."""
    t = Thing(); m = painted(0x33383a, 0x6a6a66, 0.35); t.add(box(0.60, 0.27, 0.34, 0.010), m, y=0.018); t.add(box(0.575, 0.245, 0.008, 0.004), plain(0x1f2325, 0.06, 30), y=0.031, z=0.170)
    for sx in (-1, 1):
        for sz in (-1, 1): t.add(drum(0.018, 0.02, 8), plain(0x111111), x=sx * 0.24, z=sz * 0.13)
    for i in range(9): t.add(box(0.17, 0.010, 0.012, 0.003), m, x=-0.175, y=0.065 + i * 0.021, z=0.174)
    dial = Sign(170, 80, 0x171a1b).rect(4, 4, 166, 76, None, 0x5a5a50, 3)
    for i in range(15): dial.line([(16 + i * 10, 52), (16 + i * 10, 34 if i % 5 else 24)], 0x8a8a78, 2)
    for i, n in enumerate(('150', '155', '160')): dial.text(n, 22 + i * 60, 64, 15, 0x8a8a78, 'plain')
    dial.line([(98, 18), (98, 56)], 0xa03018, 3); t.add(box(0.17, 0.08, 0.004, 0.001), picture(dial.im, 0.17, 0.08, at0=(0, 0.04)), x=0.02, y=0.175, z=0.175, d=3)
    t.add(lathe([(0, 0), (0.034, 0), (0.036, 0.012), (0.028, 0.024), (0, 0.025)], 16).placed(pitch=90), lambda T: np.where((np.abs(np.arctan2(T.q[:, 0], T.q[:, 2]) - 0.5) < 0.12)[:, None], rgb(0x8a8a80), rgb(0x141516)) * (0.8 + 0.25 * (np.sin(np.arctan2(T.q[:, 0], T.q[:, 2]) * 24) > 0))[:, None], x=0.02, y=0.112, z=0.174, d=1.8)
    for i in range(3): t.add(drum(0.017, 0.02, 12, 0.004).placed(pitch=90), plain(0x141516, wear=0.8), x=0.145 + i * 0.055, y=0.112, z=0.174)
    for i in range(6): t.add(box(0.010, 0.020, 0.018, 0.003), metal(NICKEL), x=0.125 + i * 0.026, y=0.055, z=0.176, pitch=-18 if i % 3 else 18)
    return t
R.add(base_radio(), DX - 0.52, TY, DZ - 0.10, 4)
met = Sign(120, 66, 0xd8a050); met.d.arc([14, 16, 106, 108], 205, 335, fill=hx(0x3a1c08), width=4); met.line([(60, 62), (78, 22)], 0x7a1a08, 4); [met.line([(60 + 46 * math.cos(a), 62 + 46 * math.sin(a)), (60 + 38 * math.cos(a), 62 + 38 * math.sin(a))], 0x3a1c08, 3) for a in np.radians(np.linspace(205, 335, 7))]
R.one(panel(0.10, 0.055), picture(met.im, 0.10, 0.055, old=0), x=DX - 0.52 + 0.20 + 0.012, y=TY + 0.218, z=DZ - 0.10 + 0.178 - 0.014, yaw=4, group='glow', d=3)
def microphone():
    t = Thing().add(lathe([(0, 0), (0.062, 0), (0.066, 0.008), (0.05, 0.026), (0.016, 0.034), (0, 0.034)], 14), metal(0x33383a, wear=0.8)); t.add(tube(curve([(0, 0.03, 0), (0, 0.12, 0), (0, 0.165, 0.012)], 6), 0.008, 7), metal(NICKEL)); t.add(lathe([(0, 0), (0.018, 0.004), (0.027, 0.02), (0.027, 0.058), (0.018, 0.074), (0, 0.078)], 12), lambda T: rgb(0x55564f) * (0.55 + 0.6 * (np.sin(T.q[:, 1] * 900) > -0.2))[:, None], y=0.15, z=0.012, pitch=22); return t
R.add(microphone(), DX - 0.10, TY, DZ + 0.06, 15)
lg = Sign(520, 340, 0x86826e).rect(256, 0, 264, 340, 0x4a4638)
for x in (20, 284): [lg.line([(x, 34 + i * 19), (x + 216, 34 + i * 19)], 0x5a6a70, 1) for i in range(16)]; lg.line([(x + 46, 10), (x + 46, 330)], 0x8a4a3a, 2)
lg.scrawl(72, 28, 232, 15, 19, 0x1c2038, 21).scrawl(24, 28, 58, 15, 19, 0x1c2038, 4).scrawl(336, 28, 496, 9, 19, 0x1c2038, 8).scrawl(288, 28, 322, 9, 19, 0x1c2038, 5)
R.one(box(0.47, 0.018, 0.325, 0.005), plain(0x4a1a12, wear=0.8), x=DX + 0.33, y=TY, z=DZ + 0.12, yaw=-3)
for s in (-1, 1): sh = sheet(lambda u, v, s=s: (s * (0.003 + u * 0.215), 0.012 + 0.018 * np.sin(np.clip(u * 1.15, 0, 1) * math.pi) ** 0.8 * (1 - 0.4 * u), (v - 0.5) * 0.30), 7, 1, 0.0); sh = sh if s < 0 else Shape(sh.v, sh.f[:, ::-1], -sh.n); sh = sh if sh.n[:, 1].mean() > 0 else Shape(sh.v, sh.f[:, ::-1], -sh.n); R.one(sh, flatprint(lg.im, 0.44, 0.30, 0x86826e), x=DX + 0.33, y=TY + 0.006, z=DZ + 0.12, yaw=-3, d=3)
R.one(rod((-0.07, 0, 0), (0.07, 0, 0), 0.0045, 6), plain(0x20304a), x=DX + 0.47, y=TY + 0.036, z=DZ + 0.16, yaw=62)
R.add(phone(off=True), DX + 0.10, TY, DZ - 0.17, 8); R.add(mug(0x6a5a44, band=0x3a2418), DX + 0.02, TY, DZ + 0.24, 200)
R.add(goose_lamp(), DX + 0.80, TY, DZ + 0.06, 172); R.lamp(DX + 0.64, TY + 0.27, DZ + 0.10, 0.34, 1.6)
# The monitors, on their shelf: the screens are the game's own.
SZ = N + 0.0; R.one(box(1.78, 0.035, 0.44, 0.006), wood(BEAM, 0, wear=0.8), x=DX, y=1.205, z=N + 0.22)
for s in (-1, 1): R.one(cut([(0, 0), (0.36, 0), (0.36, -0.02), (0.04, -0.20), (0, -0.20)], 0.028, 0.003), wood(BEAM, 0), x=DX + s * 0.80, y=1.205, z=N, yaw=-90)
def crt():
    """Its screen (0.40 x 0.31) is open, its middle 0.21 up at z 0.395 from the wall (the game's own picture stands in it)."""
    t = Thing(); p = plain(0x2c2e2c, 0.05, 24, 0.7); W_, H_, Z = 0.50, 0.42, 0.40
    t.add(box(W_, H_, 0.17, 0.014), p, z=0.30); t.add(box(W_ * 0.80, H_ * 0.80, 0.22, 0.05), p, y=0.04, z=0.12)
    for s in (-1, 1): t.add(box(0.052, H_, 0.030, 0.010), p, x=s * (W_ / 2 - 0.026), z=Z); t.add(box(W_ - 0.09, 0.052, 0.030, 0.010), p, y=0 if s < 0 else H_ - 0.055, z=Z)
    for i in range(3): t.add(drum(0.008, 0.012, 8, 0.002).placed(pitch=90), metal(NICKEL), x=0.12 + i * 0.03, y=0.026, z=Z + 0.012)
    for i in range(6): t.add(box(0.30, 0.006, 0.006, 0.001), plain(0x101010), y=H_ - 0.001, z=0.24 + i * 0.018)
    return t
for i in range(3): R.add(crt(), DX - 0.56 + i * 0.56, 1.24, N - 0.005)
R.one(tube(curve([(DX - 0.78, 1.0, N + 0.03), (DX - 0.85, 1.35, N + 0.02), (DX - 0.86, 2.2, N + 0.02), (DX - 0.85, 2.98, N + 0.02)], 14), 0.008, 5), plain(0x121212))
# The swivel chair: its foot; its seat and back are the game's to turn ('seat', about its column).
CX, CZ = DX, DZ + 0.75; foot = Thing()
for i in range(5): a = 2 * math.pi * i / 5 + 0.3; foot.add(rod((0, 0.085, 0), (math.sin(a) * 0.27, 0.055, math.cos(a) * 0.27), 0.017, 6, 0.011), metal(0x2a2c2c, wear=0.8)); foot.add(ball(0.024, 8), plain(0x101010), x=math.sin(a) * 0.27, z=math.cos(a) * 0.27)
foot.add(drum(0.026, 0.34, 10), metal(NICKEL), y=0.07); R.add(foot, CX, 0.018, CZ)
seat = Thing(); vin = leather(0x33302a, 0.6); seat.add(pillow(0.47, 0.085, 0.45, 0.32, 18, 6, lambda x, z: 0.018 * np.exp(-(x * x + z * z) * 2)), vin, y=0.425); seat.add(pillow(0.42, 0.40, 0.075, 0.34, 18, 8), vin, y=0.60, z=0.225, pitch=7); seat.add(tube(curve([(0, 0.42, 0.14), (0, 0.44, 0.27), (0, 0.62, 0.285), (0, 0.78, 0.275)], 8), 0.012, 6), metal(0x2a2c2c)); seat.add(box(0.22, 0.03, 0.22), metal(0x2a2c2c), y=0.395); R.add(seat, CX, 0, CZ, group='seat')
R.info['seat'] = [CX, 0, CZ]

b = BUNK; solid('bunks', b['x'], b['z'], b['w'], b['d'], 1.9); fr = metal(0x3a4038, 0.10, wear=0.8); hw, hd = b['w'] / 2, b['d'] / 2; bk = Thing()
for s in (-1, 1):
    for q in (-1, 1): bk.add(rod((s * (hw - 0.03), 0, q * (hd - 0.03)), (s * (hw - 0.03), 1.86, q * (hd - 0.03)), 0.021, 8), fr); bk.add(ball(0.026, 8), fr, x=s * (hw - 0.03), y=1.845, z=q * (hd - 0.03))
    for y in b['decks']: bk.add(rod((s * (hw - 0.03), y + 0.46, -hd + 0.03), (s * (hw - 0.03), y + 0.46, hd - 0.03), 0.013, 6), fr)
    bk.add(rod((s * (hw - 0.03), 0.12, -hd + 0.03), (s * (hw - 0.03), 0.12, hd - 0.03), 0.013, 6), fr)
for i in range(4): bk.add(rod((hw - 0.03, 0.42 + i * 0.24, -hd * 0.45), (hw - 0.03, 0.42 + i * 0.24, hd * 0.95), 0.012, 6), fr)
for k, y in enumerate(b['decks']):
    for q in (-1, 1): bk.add(box(b['w'] - 0.06, 0.055, 0.03, 0.006), fr, y=y, z=q * (hd - 0.03))
    bk.add(box(b['w'] - 0.08, 0.012, b['d'] - 0.08), metal(0x2a2c28), y=y + 0.03)
    bk.add(box(b['w'] - 0.08, 0.145, b['d'] - 0.07, 0.035), cloth(0x6c6858, 'stripe', 0x46505a, 0.055), y=y + b['top'] - 0.145)
    c1, c2 = ((0x5e261e, 0x2a2620), (0x46484a, 0x24282c))[k]; L = b['w'] - 0.52
    def cover(u, v, y=y): s = (v - 0.5) * 2 * (hd + 0.14); over = np.clip(np.abs(s) - (hd - 0.02), 0, None); return -hw + 0.05 + u * L, y + b['top'] + 0.014 - over + 0.006 * np.sin(u * 11 + v * 5) * (over < 0.01), np.sign(s) * np.minimum(np.abs(s), hd - 0.012 + 0.008 * np.sin(u * 19) * np.clip(over * 10, 0, 1))
    sh = sheet(cover, 18, 12, 0.012); sh = sh if sh.n[np.argmax(sh.v[:, 1]), 1] > 0 else Shape(sh.v, sh.f[:, ::-1], -sh.n); sh.q = np.column_stack([sh.v[:, 0], 0 * sh.v[:, 0], np.sign(sh.v[:, 2]) * (np.abs(sh.v[:, 2]) + np.clip(y + b['top'] - sh.v[:, 1], 0, None))]); bk.add(sh, cloth(c1, 'plaid' if k == 0 else 'stripe', c2, 0.16 if k == 0 else 0.30, uv=(0, 2)), d=1.1)
    bk.add(pillow(0.34, 0.10, b['d'] - 0.24, 0.5, 16, 7, lambda x, z: 0.035 * np.exp(-(x * x + z * z * 2) * 2)), cloth(0x86806e), x=hw - 0.26, y=y + b['top'] - 0.005)
R.add(bk, b['x'], 0.018 - 0.018, b['z'])
for im, x, y, r_ in ((draw_rabbit(), 0.42, 0.82, 4), (draw_night(), 0.02, 0.90, -3), (draw_family(7), -0.42, 0.80, 2)): R.add(sheet_of(im, 0.27, 0.20, 0.02, r_), b['x'] + x, y, N + 0.004)

fx, fz = 1.5, -HD + 0.4; solid('cabinets', fx, fz, 1.45, 0.6, 1.32)
def cabinet(c=0x424a3c, tab=0):
    t = Thing(); p = painted(c, 0x26241f, 0.5, scuff=0.4); t.add(box(0.46, 1.30, 0.58, 0.006), p, y=0.012, z=-0.01)
    for i in range(3): t.add(box(0.425, 0.405, 0.022, 0.006), p, y=0.035 + i * 0.42, z=0.282); t.add(box(0.12, 0.018, 0.024, 0.005), metal(NICKEL), y=0.035 + i * 0.42 + 0.23, z=0.300); t.add(box(0.085, 0.042, 0.006, 0.002), metal(NICKEL), y=0.035 + i * 0.42 + 0.29, z=0.293); s = Sign(80, 36, 0x827e6a).text([['PERMITS', '1986-91', '1992-'], ['FIRE LOG', '1974-85', '1986-'], ['TRAILS', 'ROADS', 'MISSING']][tab][i], 40, 18, 17, 0x1c1c1c, 'type', wide=74); t.add(panel(0.072, 0.032), picture(s.im, 0.072, 0.032), y=0.035 + i * 0.42 + 0.311, z=0.2965, d=4)
    return t
for i in range(3): R.add(cabinet(tab=i), fx - 0.48 + i * 0.48, 0.018, fz)
def firstaid():
    s = Sign(300, 200, 0x82806e).rect(118, 34, 182, 166, 0x7a1c14).rect(84, 68, 216, 132, 0x7a1c14); t = Thing(); t.add(box(0.36, 0.24, 0.13, 0.012), picture(s.im, 0.30, 0.20, at0=(0, 0.12), back=painted(0x82806e, 0x3a2a1c, 0.6), face=(0, 0, 1)), d=1.8); t.add(tube(curve([(-0.06, 0.24, 0), (-0.05, 0.275, 0), (0.05, 0.275, 0), (0.06, 0.24, 0)], 7), 0.007, 5), metal(NICKEL)); return t
R.add(firstaid(), fx + 0.42, 1.334, fz + 0.06, -12)
PINS = [(.33, .46, 0x8a2014), (.36, .60, 0x8a8470), (.52, .56, 0x8a2014), (.62, .52, 0x8a8470), (.72, .55, 0x8a2014), (.25, .28, 0x8a8470), (.80, .32, 0x8a8470), (.45, .24, 0x8a8470), (.60, .84, 0x8a2014)]
R.add(frame(district_map(pins=PINS), 1.70, 1.05, 0.045, TRIM), -1.55, 1.675, PN, 180)
def extinguisher(): t = Thing(); r_ = plain(0x6e1a14, 0.06, 20, 0.5); t.add(lathe([(0, 0), (0.062, 0), (0.066, 0.01), (0.066, 0.33), (0.05, 0.385), (0.02, 0.405), (0.02, 0.43), (0, 0.43)], 14, 45), lambda T: np.where((np.abs(T.q[:, 1] - 0.20) < 0.055)[:, None] & (T.n[:, 2] > 0.2)[:, None], rgb(0x86826e), r_(T)), d=1.5); t.add(box(0.03, 0.03, 0.09, 0.006), metal(NICKEL), y=0.43, z=0.02); t.add(box(0.02, 0.012, 0.12, 0.004), plain(0x141414), y=0.47, z=0.03, pitch=-12); t.add(tube(curve([(0.02, 0.44, 0), (0.09, 0.40, 0), (0.095, 0.24, 0.01), (0.08, 0.12, 0.02)], 10), [0.009] * 7 + [0.012, 0.015, 0.018], 6), plain(0x141414)); return t
R.add(extinguisher(), 4.42, 0.018, PN - 0.11, 180)
# The gun rack: a board, a shelf for the butts, a notched rail (the guns are the game's: render/rackGuns.js).
rz = -2.2; X = HW - 0.115; R.one(box(0.024, 1.36, 1.54, 0.006), wood(WALNUT, 1, 0.19, wear=0.6), x=X - 0.012, y=0.50, z=rz); R.one(box(0.20, 0.045, 1.54, 0.008), wood(WALNUT, 2, wear=0.9), x=X - 0.115, y=0.555, z=rz); R.one(box(0.024, 0.085, 1.54, 0.006), wood(WALNUT, 2, wear=0.9), x=X - 0.205, y=0.57, z=rz)
notch = [(-0.77, 0), (0.77, 0)] + [p for i in range(4, -1, -1) for p in ((-0.6 + i * 0.3 + 0.045, 0.10), (-0.6 + i * 0.3 + 0.038, 0.055), (-0.6 + i * 0.3, 0.036), (-0.6 + i * 0.3 - 0.038, 0.055), (-0.6 + i * 0.3 - 0.045, 0.10))]; notch = [(-0.77, 0), (0.77, 0), (0.77, 0.10)] + notch[2:] + [(-0.77, 0.10)]
R.one(cut(notch, 0.035, 0.005, 20).placed(pitch=90, yaw=90), wood(WALNUT, 0, wear=0.9), x=X - 0.045, y=1.545, z=rz)

# A shaded lamp on an arm over it.
R.one(tube(curve([(X - 0.01, 2.12, rz), (X - 0.10, 2.20, rz), (X - 0.30, 2.22, rz), (X - 0.40, 2.16, rz)], 9), 0.010, 6), metal(0x2a2622)); R.one(lathe([(0.02, 0.13), (0.03, 0.10), (0.11, 0), (0.104, 0), (0.026, 0.095), (0, 0.10)], 14), metal(0x2c3a30, 0.1, wear=0.8), x=X - 0.40, y=2.03, z=rz)
R.one(ball(0.030, 10), lambda T: np.full((len(T.q), 3), [1.0, 0.86, 0.60]), x=X - 0.40, y=2.045, z=rz, glow=True); R.lamp(X - 0.40, 1.95, rz, 1.0, 3.4)

R.block(box(1.3, 1.12, 0.03), POSTER['x'], POSTER['bottom'], PART + 0.13)
if __name__ == '__main__': R.bake(sys.argv[1] if len(sys.argv) > 1 else None)
