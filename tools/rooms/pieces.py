"""The pieces the rooms share: each a Thing standing on y 0 about the origin, its front to +z."""
import math
import numpy as np
from kit import *
from paint import *
from prints import img

PINE, OAK, WALNUT, DARKWOOD = 0x5e4429, 0x57402a, 0x3f2a1b, 0x33241a
STEEL, IRON, NICKEL, BRASS = 0x4c4e4e, 0x1b1c1d, 0x6c6c68, 0x6a5228

# ---- tables and chairs --------------------------------------------------------------------------------------------------

def turned_leg(h, r=0.028):
    return lathe([(0, 0), (r * 0.55, 0), (r * 0.6, h * 0.05), (r * 0.8, h * 0.30), (r * 1.05, h * 0.55), (r * 0.62, h * 0.63), (r * 1.1, h * 0.67), (r * 0.7, h * 0.70), (r * 1.15, h * 0.74), (r * 1.15, h), (0, h)], 8, 50)

def table(w, d, h, top=OAK, leg=DARKWOOD, boards=0.14, turned=True, drawer=False, thick=0.032):
    t = Thing(); t.add(box(w, thick, d, 0.007), wood(top, 0, boards, wear=0.7), y=h - thick, d=1.5)
    t.add(box(w - 0.16, 0.09, 0.02), wood(leg, 0), y=h - thick - 0.09, z=d / 2 - 0.075); t.add(box(w - 0.16, 0.09, 0.02), wood(leg, 0), y=h - thick - 0.09, z=-d / 2 + 0.075)
    for s in (-1, 1): t.add(box(0.02, 0.09, d - 0.16), wood(leg, 2), x=s * (w / 2 - 0.075), y=h - thick - 0.09)
    for sx in (-1, 1):
        for sz in (-1, 1): t.add(turned_leg(h - thick, 0.034) if turned else box(0.055, h - thick, 0.055, 0.006), wood(leg, 1), x=sx * (w / 2 - 0.08), z=sz * (d / 2 - 0.08))
    if drawer:
        t.add(box(w * 0.4, 0.075, 0.022, 0.005), wood(top, 0), y=h - thick - 0.085, z=d / 2 - 0.062); t.add(ball(0.014, 8), metal(BRASS), y=h - thick - 0.062, z=d / 2 - 0.042)
    return t

def chair(c=WALNUT, seat=None, worn_=0.6, rungs=4):
    """A ladder-back kitchen chair; seat: its rush or paint (or the frame's own wood)."""
    t = Thing(); paintw = painted(c, 0x5a4630, worn_) if seat == 'painted' else wood(c, 1, wear=worn_)
    for s in (-1, 1):
        t.add(tube(curve([(s * 0.185, 0, -0.20), (s * 0.182, 0.44, -0.185), (s * 0.176, 0.72, -0.205), (s * 0.172, 0.98, -0.255)], 7), [0.015, 0.018, 0.018, 0.017, 0.016, 0.015, 0.012], 7), paintw)
        t.add(rod((s * 0.205, 0, 0.19), (s * 0.198, 0.46, 0.175), 0.014, 7, 0.018), paintw)
        for y, r in ((0.13, 0.010), (0.27, 0.010)): t.add(rod((s * 0.187, y, -0.195), (s * 0.203, y, 0.185), r, 5), paintw)
    for y in (0.17, 0.32): t.add(rod((-0.2, y, 0.185), (0.2, y, 0.185), 0.010, 5), paintw)
    for i in range(rungs - 1):
        y = 0.58 + i * 0.135; z = -0.19 - max(0, y - 0.55) * 0.13
        t.add(sheet(lambda u, v, y=y, z=z: ((u - 0.5) * 0.35, y + v * (0.055 + 0.022 * np.sin(u * math.pi)), z - 0.028 * np.sin(u * math.pi)), 6, 1, 0.011), wood(c, 0) if seat != 'painted' else paintw)
    if seat == 'rush':
        def rush(T): a, b = np.abs(T.q[:, 0]), np.abs(T.q[:, 2]); m = np.maximum(a, b); side = a > b; o = rgb(0x6a5836) * (0.86 + 0.16 * np.sin(np.where(side, T.q[:, 2], T.q[:, 0]) * 620))[:, None]; return o * (1 - 0.4 * step(0.006, 0, np.abs(a - b)))[:, None]
        t.add(pillow(0.42, 0.05, 0.40, 0.25, 16, 6, lambda x, z: 0.012 * np.exp(-(x * x + z * z) * 2)), rush, y=0.435)
    else: t.add(box(0.42, 0.032, 0.40, 0.012), paintw if seat == 'painted' else wood(c, 2, 0.1, wear=1), y=0.445)
    return t

def stool(c=PINE, h=0.46):
    t = Thing().add(drum(0.16, 0.032, 14, 0.008), wood(c, 0, 0.09, wear=1), y=h - 0.032)
    for i in range(3): a = 2.1 * i + 0.4; t.add(rod((math.sin(a) * 0.17, 0, math.cos(a) * 0.17), (math.sin(a) * 0.1, h - 0.03, math.cos(a) * 0.1), 0.014, 6, 0.017), wood(c, 1))
    return t

# ---- cupboards ------------------------------------------------------------------------------------------------------------

def door_panel(w, h, c, under=0x4a3a28, knob=1, chips=0.6):
    """A framed cupboard door, facing +z, standing on y 0; knob: which side."""
    t = Thing(); p = painted(c, under, chips); f = 0.055
    t.add(box(w - 2 * f + 0.01, h - 2 * f + 0.01, 0.012), p, y=f - 0.005, z=-0.004)
    for s in (-1, 1): t.add(box(f, h, 0.022, 0.004), p, x=s * (w / 2 - f / 2)); t.add(box(w - 2 * f, f, 0.022, 0.004), p, y=0 if s < 0 else h - f)
    if knob: t.add(ball(0.013, 8), metal(NICKEL), x=knob * (w / 2 - f / 2), y=h * 0.72 if h > 0.3 else h / 2 - 0.013, z=0.022)
    return t

def counter(w, d, h, c, top=0x5c4a34, doors=4, drawers=True, sink=None, toptype='wood'):
    """sink: (its middle along x, its width) let into the top."""
    t = Thing(); t.add(box(w, h - 0.13, d - 0.03, 0.003), painted(c, chips=0.3), y=0.09); t.add(box(w - 0.02, 0.09, d - 0.10), plain(0x1a1512))
    dw = w / doors; dh = h - 0.04 - 0.09 - (0.17 if drawers else 0.02)
    for i in range(doors):
        x = -w / 2 + dw * (i + 0.5); t.put(door_panel(dw - 0.014, dh, c, knob=1 if i % 2 == 0 else -1), x=x, y=0.10, z=d / 2 - 0.004)
        if drawers: t.add(box(dw - 0.014, 0.135, 0.02, 0.005), painted(c, chips=0.6), x=x, y=0.10 + dh + 0.012, z=d / 2 - 0.006); t.add(ball(0.013, 8), metal(NICKEL), x=x, y=0.10 + dh + 0.067, z=d / 2 + 0.012)
    paintt = wood(top, 0, 0.11, wear=0.8) if toptype == 'wood' else plain(top, 0.12, 20, wear=0.8)
    if sink:
        sx, sw = sink; sd = 0.38; x0, x1 = sx - sw / 2, sx + sw / 2; e = d / 2 + 0.015
        for a, b in ((-w / 2 - 0.01, x0), (x1, w / 2 + 0.01)): t.add(box(b - a, 0.04, d + 0.02, 0.006), paintt, x=(a + b) / 2, y=h - 0.04, z=0.005, d=1.4)
        for a, b in ((-d / 2, -sd / 2), (sd / 2, e)): t.add(box(sw, 0.04, b - a, 0.006), paintt, x=sx, y=h - 0.04, z=(a + b) / 2, d=1.4)
        en = plain(0x7c7a70, 0.05, 14, wear=0.0)
        def basin(T): o = rgb(0x7c7a70) * (1 + 0.05 * noise(T.q, 14))[:, None]; return lerp(o, rgb(0x4a3a28), 0.7 * step(0.09, 0.0, np.hypot(T.q[:, 0], T.q[:, 2])) * step(0.03, 0.0, T.q[:, 1]) + 0.35 * step(0.3, 0.9, noise(T.q * [1, 0.2, 1], 18)) * step(0.16, 0.02, T.q[:, 1]))
        t.add(box(sw - 0.02, 0.01, sd - 0.02, 0.001), basin, x=sx, y=h - 0.19, d=1.5)
        for s in (-1, 1): t.add(box(0.015, 0.19, sd), en, x=sx + s * (sw / 2 - 0.008), y=h - 0.18); t.add(box(sw, 0.19, 0.015), en, x=sx, z=s * (sd / 2 - 0.008), y=h - 0.18)
        for s in (-1, 1): t.add(box(0.026, 0.012, sd + 0.05, 0.005), en, x=sx + s * (sw / 2 + 0.005), y=h); t.add(box(sw + 0.036, 0.012, 0.026, 0.005), en, x=sx, z=s * (sd / 2 + 0.012), y=h)
        t.add(tube(curve([(sx, h, -sd / 2 - 0.05), (sx, h + 0.20, -sd / 2 - 0.05), (sx, h + 0.255, -sd / 2 + 0.02), (sx, h + 0.20, -sd / 2 + 0.10)], 9), 0.012, 7), metal(NICKEL))
        for s in (-1, 1): t.add(drum(0.016, 0.05, 8), metal(NICKEL), x=sx + s * 0.085, y=h, z=-sd / 2 - 0.05); t.add(rod((sx + s * 0.085 - 0.03, h + 0.055, -sd / 2 - 0.05), (sx + s * 0.085 + 0.03, h + 0.055, -sd / 2 - 0.05), 0.007, 5), metal(NICKEL))
    else: t.add(box(w + 0.02, 0.04, d + 0.02, 0.006), paintt, y=h - 0.04, z=0.005, d=1.4)
    return t

def fridge(w=0.64, h=1.5, d=0.62, c=0x8a8674, face=None):
    """A round-shouldered old fridge, its icebox door over its long one; face(T, colour): what's stuck to it."""
    r = 0.07; p = painted(c, 0x4a2c1c, 0.35, scuff=0.3); t = Thing()
    prof = [(-w / 2, 0.06)] + [(w / 2 * s - s * r + s * r * math.sin(a), h - r + r * math.cos(a)) for s, A in ((-1, np.linspace(math.pi / 2, 0, 5)), (1, np.linspace(0, math.pi / 2, 5))) for a in A] + [(w / 2, 0.06)]
    t.add(cut(prof, d - 0.07, 0.006, 30), p, z=-0.035); t.add(box(w - 0.06, 0.07, d - 0.12), plain(0x181614))
    split_ = h * 0.74
    def door(y0, y1, top):
        o = [(-w / 2, y0), (w / 2, y0)] + ([(w / 2 - r + r * math.sin(a), y1 - r + r * math.cos(a)) for a in np.linspace(math.pi / 2, 0, 5)] + [(-w / 2 + r - r * math.sin(a), y1 - r + r * math.cos(a)) for a in np.linspace(0, math.pi / 2, 5)] if top else [(w / 2, y1), (-w / 2, y1)])
        return cut(o, 0.06, 0.016, 30)
    t.add(door(0.075, split_ - 0.006, False), face or p, z=d / 2 - 0.028, d=1.6 if face else 1); t.add(door(split_ + 0.006, h, True), p, z=d / 2 - 0.028)
    for y0, y1 in ((split_ - 0.32, split_ - 0.08), (split_ + 0.05, split_ + 0.20)): t.add(tube(curve([(w / 2 - 0.06, y0, d / 2), (w / 2 - 0.06, y0 + 0.02, d / 2 + 0.035), (w / 2 - 0.06, y1 - 0.02, d / 2 + 0.035), (w / 2 - 0.06, y1, d / 2)], 8), 0.011, 6), metal(NICKEL))
    t.add(box(0.14, 0.022, 0.006, 0.002), metal(NICKEL), x=-w / 2 + 0.14, y=h - 0.14, z=d / 2 + 0.003); return t

def bookcase(w, h, d, shelves, c=WALNUT):
    """shelves: heights of the boards."""
    t = Thing()
    for s in (-1, 1): t.add(box(0.028, h, d, 0.004), wood(c, 1), x=s * (w / 2 - 0.014))
    for y in shelves: t.add(box(w - 0.05, 0.024, d - 0.012, 0.004), wood(c, 0, wear=0.8), y=y)
    t.add(box(w + 0.03, 0.028, d + 0.02, 0.006), wood(c, 0, wear=0.8), y=h, z=0.004); t.add(box(w - 0.05, h - 0.02, 0.012), wood(c, 1, 0.12), y=0.01, z=-d / 2 + 0.008); return t

def book_stamp():
    """One book, spine to +z, a metre's worth: put down scaled and tinted."""
    def spine(T):
        y = T.q[:, 1]; o = np.full((len(y), 3), 0.92) * (1 + 0.06 * noise(T.q, 20))[:, None]; f = T.n[:, 2] > 0.5; gold = f & ((np.abs(y - 0.86) < 0.012) | (np.abs(y - 0.80) < 0.008) | (np.abs(y - 0.14) < 0.012) | ((np.abs(y - 0.62) < 0.10) & (np.abs(T.q[:, 0]) < 0.24) & (noise(T.q * [0, 1, 0], 34) > -0.1)))
        o = np.where(gold[:, None], [1.5, 1.32, 0.9], o); page = T.n[:, 1] > 0.5; return np.where(page[:, None], [1.35, 1.3, 1.15], o)
    return Thing().add(box(1, 1, 1, 0.03), spine, d=0.16)
BOOKS = [0x4a1c16, 0x23303f, 0x33381f, 0x5a4626, 0x3a2a1c, 0x5c5646, 0x4a2c30, 0x20342c]
def books(room, stamp, x0, x1, y, z, deep=0.17, tall=(0.19, 0.27), seed=1, turn_=(1, 0), lean=0.0, cols=BOOKS):
    """A row standing along x from x0 to x1 (turn_: which way x runs in the room, for a case that's turned)."""
    r = np.random.default_rng(seed); x = x0
    while x < x1:
        w = r.uniform(0.022, 0.052); h = r.uniform(*tall); c = rgb(cols[r.integers(len(cols))]) * r.uniform(0.8, 1.25)
        if x + w > x1: break
        yield dict(x=x + w / 2, y=y, z=z, grow=(w * 0.94, h, deep * r.uniform(0.85, 1)), tint=c); x += w

# ---- soft things ------------------------------------------------------------------------------------------------------------

def couch(w, d, h=0.82, c=0x3c4438, kind='plain', c2=None, seats=2, size=0.06):
    """Rolled arms, a sprung seat gone soft in the middle, short turned feet; its back to -z."""
    t = Thing(); cl = lambda **k: cloth(c, kind, c2, size, **k); arm = 0.17; body = 0.24
    t.add(box(w - 0.04, body, d - 0.08, 0.02), cl(), y=0.09, z=-0.01)
    for sx in (-1, 1):
        for sz in (-1, 1): t.add(lathe([(0, 0), (0.018, 0), (0.03, 0.09), (0, 0.09)], 8), wood(DARKWOOD, 1), x=sx * (w / 2 - 0.09), z=sz * (d / 2 - 0.10))
    # The back, leaning, its top rolled; the arms, their fronts round.
    bk = [(0, 0), (0.20, 0), (0.17, h * 0.52)] + [(0.085 + 0.095 * math.cos(a), h * 0.52 + 0.06 + 0.075 * math.sin(a)) for a in np.linspace(0.1, math.pi, 7)] + [(0, h * 0.5)]
    t.add(cut(bk, w - 0.10, 0.015, 50), cl(), y=0.24, z=-d / 2 + 0.02, yaw=-90)
    ar = [(-arm / 2 + 0.01, 0), (arm / 2 - 0.01, 0), (arm / 2 - 0.02, 0.24)] + [(0.105 * math.cos(a), 0.30 + 0.088 * math.sin(a)) for a in np.linspace(-0.3, math.pi + 0.3, 9)] + [(-arm / 2 + 0.02, 0.24)]
    for s in (-1, 1): t.add(cut(ar, d - 0.06, 0.02, 50), cl(), x=s * (w / 2 - arm / 2), y=0.20, z=0.0)
    sw = (w - 2 * arm + 0.02) / seats
    for i in range(seats):
        x = -w / 2 + arm - 0.01 + sw * (i + 0.5)
        t.add(pillow(sw * 1.0, 0.17, d - 0.24, 0.24, 18, 8, lambda a, b: 0.035 * np.exp(-(a * a + b * b) * 1.6)), cl(nap=0.14), x=x, y=0.31, z=0.09)
        t.add(pillow(sw * 0.99, 0.40, 0.17, 0.3, 18, 8), cl(nap=0.14), x=x, y=0.44, z=-d / 2 + 0.265, pitch=-10)
    return t

def throw(w, l, drop, c=0x5a2a24, kind='plaid', c2=0x2c2a26, size=0.09, seed=0.0, uv=(0, 2)):
    """A blanket thrown over a flat top: w across (x), l along the top (z), hanging down drop at the front (+z)."""
    def f(u, v):
        s = v * (l + drop); over = np.clip(s - l, 0, None); r = 0.03; bend = np.clip((s - l + r) / (2 * r), 0, 1)
        z = np.minimum(s, l) - l / 2 + 0.02 * np.sin(bend * math.pi / 2) + 0.012 * np.sin(u * 17 + seed) * np.clip(over * 6, 0, 1); y = -over + 0.008 * np.sin(u * 9 + v * 5 + seed) + 0.006
        x = (u - 0.5) * w * (1 - 0.05 * np.clip(over * 4, 0, 1)) + 0.012 * np.sin(v * 7 + seed); return x, y, z
    s = sheet(f, 14, 12, 0.008); k = len(s.q); s.q = np.column_stack([s.q[:, 0], np.zeros(k), np.where(s.v[:, 1] < 0, l / 2 - s.v[:, 1], s.v[:, 2])]); return Thing().add(s, cloth(c, kind, c2, size, uv=(0, 2)))

def rug_round(w, d, cols=(0x4a2620, 0x3a3a30, 0x54452c, 0x26303a), rings=9):
    """A braided oval rug."""
    pal = np.array([rgb(c) for c in cols])
    def f(T):
        r = np.hypot(T.q[:, 0] / (w / 2), T.q[:, 2] / (d / 2)); i = np.floor(r * rings).astype(int); a = np.arctan2(T.q[:, 2], T.q[:, 0]); o = pal[(hashed(i, 3) * len(pal)).astype(int) % len(pal)]
        fr = np.mod(r * rings, 1); o = o * (0.72 + 0.42 * np.sin(fr * math.pi) ** 0.7)[:, None]; return o * (1 + 0.20 * np.sin(a * (i + 1) * 9 + fr * 5) + 0.08 * noise(T.p, 40))[:, None]
    n = 30; pts = [(w / 2 * math.cos(2 * math.pi * i / n), d / 2 * math.sin(2 * math.pi * i / n)) for i in range(n)]
    s = cut(pts, 0.014, 0.005).placed(pitch=-90); s.again(); return Thing().add(s, f, y=0.008, d=1.5)

def rug_flat(w, d, c, c2, kind='stripe', size=0.16, border=0.05):
    b = cloth(c, kind, c2, size, uv=(0, 2)); e = col(c2)
    def f(T): m = np.minimum(w / 2 - np.abs(T.q[:, 0]), d / 2 - np.abs(T.q[:, 2])); return np.where((m < border)[:, None], e * (1 + 0.12 * noise(T.q, 60))[:, None], b(T))
    return Thing().add(box(w, 0.012, d, 0.004), f, d=1.4)

def curtain(w, h, c=0x6a3028, kind='check', c2=0x8a7a62, size=0.045, gather=5, tie=None, seed=0.0, out=0.0):
    """One drawn curtain, hanging from y h to 0, w wide, about x 0; tie: how far up it's tied back (to -x)."""
    def f(u, v):
        y = h * (1 - v); amp = 0.018 + 0.012 * v; pin = 0 if tie is None else np.exp(-((1 - v - tie) / 0.16) ** 2); ww = 1 - 0.55 * pin * 1.0; x = (u - 0.5) * w * ww - (w * 0.24 * pin); z = amp * np.sin(u * gather * 2 * math.pi + seed + 0.5 * np.sin(v * 3)) + out * v * v * (0.6 + 0.4 * np.sin(u * 3 + seed)); return x, y, z
    s = sheet(f, gather * 6, 9); a = Shape(np.vstack([s.v, s.v]), np.vstack([s.f, s.f[:, ::-1] + len(s.v)]), np.vstack([s.n, -s.n])); flat = np.column_stack([a.v[:, 0] * 1.5, a.v[:, 1], a.v[:, 2] * 0]); a.q = flat
    base = cloth(c, kind, c2, size, uv=(0, 1)); return Thing().add(a, lambda T: base(T) * (1 + 0.22 * np.sin((T.q[:, 0] / 1.5 / w + 0.5) * gather * 2 * math.pi + seed))[:, None])

def quilt_bed(w, l, c=(0x6a3a34, 0x34465a), size=0.18, blanket='quilt', frame=0x4a3a2c, head=0.92, iron=True, rumple=0.02, turned_back=True):
    """An iron (or board) bedstead, its head to -z: mattress, pillow, its covers hanging over the sides."""
    t = Thing(); top = 0.50
    m = metal(frame, rust=0.12, wear=0.6)
    for z, h in ((-l / 2 + 0.02, head), (l / 2 - 0.02, head * 0.74)):
        if iron:
            for s in (-1, 1): t.add(rod((s * w / 2, 0, z), (s * w / 2, h, z), 0.017, 7), m); t.add(ball(0.027, 8), metal(BRASS), x=s * w / 2, y=h - 0.006, z=z)
            t.add(tube(curve([(-w / 2, h - 0.06, z), (-w / 4, h + 0.05, z), (w / 4, h + 0.05, z), (w / 2, h - 0.06, z)], 11), 0.013, 6), m); t.add(rod((-w / 2, 0.36, z), (w / 2, 0.36, z), 0.012, 6), m)
            for i in range(1, 6): x = -w / 2 + w * i / 6; t.add(rod((x, 0.36, z), (x, h + 0.02 - 0.09 * abs(i / 3 - 1) ** 2, z), 0.007, 5), m)
        else: t.add(box(w + 0.05, h, 0.035, 0.012), wood(frame, 0, 0.13), z=z)
    for s in (-1, 1): t.add(box(0.03, 0.07, l - 0.06), m if iron else wood(frame, 2), x=s * (w / 2 - 0.01), y=0.27)
    t.add(pillow(w - 0.02, 0.19, l - 0.08, 0.16, 20, 6), cloth(0x6e6a5c, 'stripe', 0x4a5058, 0.05), y=0.31)
    t.add(pillow(w * 0.72, 0.13, 0.36, 0.5, 18, 8, lambda x, z: 0.045 * np.exp(-(x * x * 2 + z * z) * 2.2)), cloth(0x8a8474), y=top - 0.02, z=-l / 2 + 0.26, yaw=4)
    z0 = -l / 2 + (0.50 if turned_back else 0.44); L = l / 2 - 0.05 - z0
    def f(u, v):
        s = (u - 0.5) * 2 * (w / 2 + 0.24); over = np.clip(np.abs(s) - w / 2, 0, None); x = np.sign(s) * np.minimum(np.abs(s), w / 2 + 0.012 + 0.02 * np.sin(v * 13 + np.sign(s)) * np.clip(over * 8, 0, 1)); rum = rumple * (np.sin(u * 9 + v * 6) * np.sin(v * 11 - u * 4)); return x, top + 0.012 - over + rum * (over < 0.01), z0 + v * L + 0.012 * np.sin(u * 8)
    s = sheet(f, 20, 14, 0.014); s.q = np.column_stack([np.sign(s.v[:, 0]) * (np.minimum(np.abs(s.v[:, 0]), w / 2) + np.clip(top - s.v[:, 1], 0, None)), s.v[:, 1] * 0, s.v[:, 2]])
    t.add(s, cloth(c[0], blanket, c[1], size, uv=(0, 2)), d=1.3)
    if turned_back: t.add(sheet(lambda u, v: ((u - 0.5) * (w + 0.03), top + 0.028 + 0.012 * np.sin(v * math.pi), z0 - 0.02 + v * 0.17), 8, 4, 0.008), cloth(0x7c7768))
    return t

def coat(c, l=0.86, w=0.40, kind='plain', c2=None, size=0.09, hood=False, lining=None, zip_=False, seed=0.0):
    """A coat on a hook (at y l + 0.02), hanging down to y 0, against a wall at z 0: its shoulders dropped, its sleeves down."""
    base = cloth(c, kind, c2, size, nap=0.12); t = Thing()
    def body(u, v):
        a = (0.5 - u) * math.pi; y = l * (1 - v); wd = w / 2 * (0.16 + 0.84 * np.clip(v * 5.0, 0, 1) ** 0.6) * (0.94 + 0.14 * v); dp = (0.055 + 0.055 * np.clip(v * 3, 0, 1)) * (1 + 0.10 * np.sin(u * 23 + seed) * np.clip(v * 2, 0, 1)); return np.sin(a) * wd, y, 0.012 + np.cos(a) * dp
    def paint_(T):
        o = base(T) * (1 + 0.16 * np.sin(T.p[:, 0] * 60 + seed * 3 + 2 * noise(T.q, 4)) * step(l, l * 0.4, T.q[:, 1]))[:, None]; mid = np.abs(T.q[:, 0]) < 0.007; o = np.where((mid & (T.n[:, 2] > 0.4))[:, None], rgb(0x6a6456) if zip_ else o * 0.35, o)
        if not zip_: b = (np.hypot(T.q[:, 0] - 0.028, np.mod(T.q[:, 1], 0.13) - 0.06) < 0.010) & (T.q[:, 1] < l * 0.86) & (T.n[:, 2] > 0.3); o = np.where(b[:, None], rgb(0x2a2118), o)
        for s in (-1, 1): p = (np.abs(T.q[:, 0] - s * w * 0.24) < 0.062) & (np.abs(T.q[:, 1] - l * 0.33) < 0.075); e = p & ((np.abs(np.abs(T.q[:, 0] - s * w * 0.24) - 0.058) < 0.006) | (np.abs(T.q[:, 1] - l * 0.33) > 0.066)); o = np.where(e[:, None], o * 0.5, o)
        return o
    t.add(sheet(body, 20, 12), paint_, d=1.3)
    for s in (-1, 1): t.add(tube(curve([(s * w * 0.34, l * 0.86, 0.05), (s * (w * 0.50), l * 0.70, 0.055), (s * (w * 0.55), l * 0.45, 0.06), (s * (w * 0.53), l * 0.27, 0.075)], 8), [0.045, 0.052, 0.050, 0.047, 0.045, 0.044, 0.043, 0.042], 8), base); t.add(tube([(s * (w * 0.53), l * 0.285, 0.0745), (s * (w * 0.528), l * 0.245, 0.077)], 0.046, 8), cloth(lining or c, 'knit'))
    t.add(sheet(lambda u, v: (np.sin((u - 0.5) * 3.6) * (0.075 - 0.02 * v), l * 0.985 - 0.085 * v * np.abs(np.cos((u - 0.5) * 2.4)) , 0.045 + 0.05 * np.cos((u - 0.5) * 3.2) + 0.012 * v), 8, 3, 0.012), cloth(lining or c, 'knit' if lining else kind, c2, size))
    if hood: t.add(pillow(0.22, 0.20, 0.13, 0.7, 12, 6), base, y=l * 0.80, z=0.09)
    return t

def boot_pair(c=0x3a2a1c, h=0.27, long=0.29, wide=0.095, sole=0x17130f, spread=0.13, laces=0x6a5a3c, seed=1, splay=(4, -9), slump=0.0):
    """Work boots: a round toe, a heel, the shaft open at the top."""
    import kit_people as k
    t = Thing()
    for i, s in enumerate((-1, 1)):
        def sdf(P, sl=slump * s):
            y, z = P[:, 1], P[:, 2]; foot = k.smin(k.ell(P, (0, 0.050, long * 0.24), (wide * 0.54, 0.046, long * 0.29)), k.ell(P, (0, 0.050, -long * 0.17), (wide * 0.43, 0.048, long * 0.21)), 0.05)
            inst = k.cap(P, (0, 0.06, long * 0.10), (0, 0.13, -long * 0.08), 0.036, 0.042); Q = P - np.column_stack([sl * np.clip(y - 0.13, 0, 1) * 2.0, 0 * y, 0 * y]); r = np.hypot(Q[:, 0] / 0.92, (Q[:, 2] + long * 0.13) * 0.86); shaft = k.smax(r - (0.046 + 0.05 * np.clip(y - 0.1, 0, 1)), y - h, 0.006); shaft = k.smax(shaft, 0.06 - y, 0.01)
            d = k.smin(k.smin(foot, inst, 0.03), shaft, 0.03); d = k.smax(d, -k.smax(r - (0.037 + 0.05 * np.clip(y - 0.1, 0, 1)), 0.13 - y, 0.01), 0.004)
            so = k.smax(k.smin(k.ell(P * [1, 0.2, 1], (0, 0.004, long * 0.23), (wide * 0.58, 0.02, long * 0.32)), k.ell(P * [1, 0.2, 1], (0, 0.004, -long * 0.18), (wide * 0.48, 0.02, long * 0.23)), 0.03), np.abs(y - 0.016) - 0.016, 0.003); so = np.maximum(so, -k.smax(np.abs(z + long * 0.03) - 0.02, y - 0.012, 0.003)); return np.minimum(k.smax(d, 0.02 - y, 0.004), so)
        le = leather(c, 0.7)
        def f(T):
            y, z, x = T.q[:, 1], T.q[:, 2], T.q[:, 0]; o = le(T) * (1 - 0.35 * step(0.10, 0.03, y))[:, None]; o = np.where((y < 0.031)[:, None], rgb(sole) * (1 + 0.3 * noise(T.q, 60))[:, None], o); inside = (y > 0.125) & (np.hypot(x, z + long * 0.13) < 0.044 + 0.04 * (y - 0.1)) & (T.n[:, 1] < 0.6) & ((T.n[:, 0] * x + T.n[:, 2] * (z + long * 0.13)) < 0); o = np.where(inside[:, None], rgb(0x140f0b), o)
            front = (z > -long * 0.13 + 0.01) & (np.abs(x) < 0.028) & (y > 0.085); lace = front & (np.mod(y * 1.0 + z * 0.4, 0.024) < 0.008); o = np.where((front & ~lace)[:, None], o * 0.72, o); return np.where(lace[:, None], rgb(laces), o)
        t.add(sculpt(sdf, (-0.08, -0.004, -long * 0.5), (0.08 + abs(slump) * 0.3, h + 0.01, long * 0.62), 0.008, 620), f, x=s * spread / 2, yaw=splay[i], z=0.02 * s, d=1.4)
    return t

# ---- lights -----------------------------------------------------------------------------------------------------------------

def warm_shade(c, y0, y1, hot=0.5):
    """A lit cloth or paper shade: brightest about its bulb."""
    c = col(c); return lambda T: np.clip(c * (0.62 + 0.75 * np.exp(-((T.q[:, 1] - (y0 + (y1 - y0) * hot)) / ((y1 - y0) * 0.42)) ** 2))[:, None] * (1 + 0.04 * noise(T.q, 60))[:, None], 0, 1)

def lamp_floor(h=1.52, shade_=0xb88a4e, lit=True):
    t = Thing().add(drum(0.135, 0.022, 16, 0.008), metal(BRASS, 0.2)); t.add(lathe([(0.03, 0.02), (0.012, 0.05), (0.011, h - 0.26), (0.016, h - 0.25), (0.011, h - 0.23), (0.011, h - 0.12)], 8), metal(BRASS, 0.2))
    sh = lathe([(0.205, h - 0.29), (0.13, h)], 18); t.add(sh, warm_shade(shade_, h - 0.29, h, 0.45), glow=lit); t.add(ball(0.035, 8), lambda T: np.full((len(T.q), 3), [1.0, 0.86, 0.62]), y=h - 0.20, glow=lit); t.add(lathe([(0.206, h - 0.292), (0.206, h - 0.280)], 18), plain(0x4a3420)); t.add(lathe([(0.131, h - 0.012), (0.131, h)], 18), plain(0x4a3420)); return t

def lamp_table(h=0.44, base=0x3c4a44, shade_=0xb88a4e, lit=True):
    t = Thing().add(lathe([(0, 0), (0.075, 0), (0.075, 0.014), (0.045, 0.03), (0.07, 0.09), (0.062, 0.15), (0.022, 0.205), (0.014, 0.25), (0, 0.25)], 14), plain(base, 0.12, 20, 0.5))
    t.add(lathe([(0.15, h - 0.21), (0.095, h)], 16), warm_shade(shade_, h - 0.21, h, 0.4), glow=lit); t.add(ball(0.03, 8), lambda T: np.full((len(T.q), 3), [1.0, 0.86, 0.62]), y=h - 0.17, glow=lit); return t

def lantern(lit=True, c=0x3a2018):
    """A hurricane lantern: tank, globe in its wires, chimney, bail."""
    t = Thing(); m = metal(c, 0.35, wear=0.6); t.add(lathe([(0, 0), (0.075, 0), (0.08, 0.01), (0.078, 0.045), (0.05, 0.06), (0.036, 0.075), (0.036, 0.09), (0, 0.09)], 14), m)
    glassy = lathe([(0.034, 0.09), (0.052, 0.125), (0.054, 0.155), (0.04, 0.20), (0.036, 0.215)], 12)
    t.add(glassy, lambda T: np.clip(np.array([1.0, 0.72, 0.36]) * (0.42 + 0.75 * np.exp(-((T.q[:, 1] - 0.135) / 0.035) ** 2))[:, None], 0, 1), glow=True) if lit else t.add(glassy, glass(0x3a3a34))
    t.add(lathe([(0.044, 0.212), (0.046, 0.23), (0.03, 0.245), (0.03, 0.265), (0.036, 0.275), (0, 0.285)], 12), m)
    for s in (-1, 1): t.add(tube(curve([(s * 0.066, 0.045, 0), (s * 0.082, 0.10, 0), (s * 0.080, 0.20, 0), (s * 0.034, 0.255, 0)], 8), 0.0065, 5), m)
    t.add(tube(curve([(-0.078, 0.19, 0), (-0.09, 0.29, 0), (0, 0.36, 0), (0.09, 0.29, 0), (0.078, 0.19, 0)], 11), 0.0032, 4), metal(0x2a2a28)); return t

def goose_lamp(lit=True, c=0x2c3a30):
    """A desk lamp: heavy foot, bent stem, a deep tin shade; its light falls at +x."""
    t = Thing().add(drum(0.082, 0.026, 16, 0.009), metal(c, 0.1, wear=0.8)); t.add(tube(curve([(-0.02, 0.02, 0), (-0.05, 0.17, 0), (-0.02, 0.33, 0), (0.07, 0.39, 0), (0.13, 0.35, 0)], 14), 0.0085, 7), metal(NICKEL))
    sh = lathe([(0.082, 0), (0.076, 0.035), (0.05, 0.075), (0.026, 0.09), (0.022, 0.115), (0, 0.118)], 14); t.add(sh, metal(c, 0.1, wear=0.8), x=0.15, y=0.26, roll=-18); inner = lathe([(0.026, 0.085), (0.05, 0.07), (0.079, 0.001)], 14); inner = Shape(inner.v, inner.f, inner.n); t.add(inner, lambda T: np.full((len(T.q), 3), [0.95, 0.74, 0.46]), x=0.15, y=0.26, roll=-18, glow=lit)
    t.add(ball(0.027, 8), lambda T: np.full((len(T.q), 3), [1.0, 0.9, 0.68]), x=0.147, y=0.255, glow=lit); return t

def pendant(drop, r=0.17, c=0x2c3a30, lit=True):
    """A tin shade on a cord from y 0 (the beam), hanging down."""
    t = Thing().add(rod((0, 0, 0), (0, -drop + 0.12, 0), 0.0045, 5), plain(0x14110e)); t.add(lathe([(r, -drop), (r * 0.82, -drop + 0.035), (r * 0.34, -drop + 0.10), (0.024, -drop + 0.125), (0.02, -drop + 0.16), (0, -drop + 0.162)], 18), metal(c, 0.15, wear=0.8))
    t.add(lathe([(0.03, -drop + 0.115), (r * 0.34, -drop + 0.09), (r * 0.8, -drop + 0.03), (r * 0.985, -drop + 0.001)], 18), lambda T: np.full((len(T.q), 3), [0.92, 0.72, 0.46]) * (1.15 - np.hypot(T.q[:, 0], T.q[:, 2]) / r * 0.55)[:, None], glow=lit)
    t.add(ball(0.034, 10), lambda T: np.full((len(T.q), 3), [1.0, 0.9, 0.7]), y=-drop + 0.02, glow=lit); return t

# ---- on tables and shelves ----------------------------------------------------------------------------------------------------

def mug(c=0x4a5a4e, h=0.092, r=0.041, inside=0x2a1810, band=None):
    t = Thing(); b = plain(c, 0.08, 40, 0.0); pt = b if band is None else lambda T: np.where((np.abs(T.q[:, 1] - h * 0.72) < 0.008)[:, None], rgb(band), b(T))
    t.add(lathe([(0, 0), (r * 0.9, 0), (r, 0.006), (r, h - 0.002), (r - 0.003, h), (r - 0.006, h - 0.003), (r - 0.006, h * 0.72), (0, h * 0.72)], 12), lambda T: np.where(((T.q[:, 1] > h * 0.5) & (np.hypot(T.q[:, 0], T.q[:, 2]) < r * 0.82))[:, None], rgb(inside), pt(T)), d=1.6)
    t.add(tube(curve([(r - 0.003, h * 0.80, 0), (r + 0.026, h * 0.74, 0), (r + 0.026, h * 0.38, 0), (r - 0.003, h * 0.24, 0)], 8), 0.0058, 5), b); return t

def plate(c=0x86806c, r=0.125, rim=0x34465a, food=None):
    def f(T): q = np.hypot(T.q[:, 0], T.q[:, 2]); o = rgb(c) * (1 + 0.05 * noise(T.q, 30))[:, None]; return np.where((np.abs(q - r * 0.92) < 0.005)[:, None], rgb(rim), o)
    t = Thing().add(lathe([(0, 0), (r * 0.6, 0), (r * 0.99, 0.017), (r, 0.020), (r * 0.98, 0.021), (r * 0.62, 0.007), (0, 0.006)], 20), f, d=1.6)
    if food: t.put(food, y=0.007)
    return t

def supper(seed=0):
    """Half a plate of it: a slice of meat, beans, a heel of bread."""
    r = np.random.default_rng(seed); t = Thing()
    t.add(pillow(0.085, 0.018, 0.062, 0.6, 10, 5), plain(0x3c2015, 0.3, 40), x=-0.035, z=0.015, yaw=20)
    for i in range(16): t.add(pillow(0.019, 0.011, 0.012, 0.9, 6, 3), plain(0x5a3018 if i % 3 else 0x6a3c20, 0.2, 60), x=0.035 + r.normal(0, 0.017), z=-0.02 + r.normal(0, 0.016), y=0.001 + 0.006 * (i % 3), yaw=r.uniform(0, 180))
    t.add(pillow(0.06, 0.03, 0.045, 0.7, 10, 6), plain(0x74532e, 0.18, 30), x=0.02, z=0.055, yaw=50); return t

def cutlery(kind='fork', c=0x74746e):
    t = Thing(); m = metal(c)
    if kind == 'fork':
        t.add(cut([(-0.004, 0), (0.004, 0), (0.003, 0.11), (0.011, 0.125), (0.011, 0.18), (0.007, 0.18), (0.007, 0.145), (0.002, 0.145), (0.002, 0.18), (-0.002, 0.18), (-0.002, 0.145), (-0.007, 0.145), (-0.007, 0.18), (-0.011, 0.18), (-0.011, 0.125), (-0.003, 0.11)], 0.003).placed(pitch=-90), m, y=0.0025, z=0.09)
    elif kind == 'knife': t.add(cut([(-0.006, 0), (0.006, 0), (0.006, 0.09), (0.009, 0.10), (0.008, 0.19), (0.001, 0.205), (-0.005, 0.19), (-0.005, 0.09)], 0.003).placed(pitch=-90), m, y=0.0025, z=0.1)
    return t

def kettle(c=0x23343a, r=0.098):
    t = Thing(); m = painted(c, 0x121212, 0.6); t.add(lathe([(0, 0), (r * 0.93, 0), (r, 0.012), (r * 0.98, 0.05), (r * 0.80, 0.105), (r * 0.42, 0.135), (r * 0.40, 0.142), (0, 0.150)], 16, 45), m); t.add(ball(0.014, 8), plain(0x141210), y=0.148)
    t.add(tube(curve([(r * 0.75, 0.05, 0), (r * 1.25, 0.075, 0), (r * 1.55, 0.135, 0)], 7), [0.022, 0.020, 0.018, 0.016, 0.014, 0.012, 0.011], 7), m); t.add(tube(curve([(-r * 0.62, 0.115, 0), (-r * 0.62, 0.215, 0), (0, 0.25, 0), (r * 0.62, 0.215, 0), (r * 0.62, 0.115, 0)], 13), 0.007, 6), plain(0x181513)); return t

def pan(r=0.115, c=IRON, long=0.17):
    """Hung or stood: its bowl to +z when it's hung by pitch 90."""
    t = Thing(); m = metal(c, 0.12, wear=0.4); t.add(lathe([(0, 0), (r * 0.86, 0), (r, 0.042), (r * 0.96, 0.044), (r * 0.82, 0.007), (0, 0.006)], 18), m); t.add(cut([(-0.012, 0), (0.012, 0), (0.009, long * 0.6), (0.015, long * 0.9), (0, long), (-0.015, long * 0.9), (-0.009, long * 0.6)], 0.011, 0.003).placed(pitch=-90), m, y=0.036, z=-r + 0.01); return t

def pot(r=0.11, h=0.13, c=0x34465a, lid=True):
    def f(T): o = rgb(c) * (1 + 0.5 * (noise(T.q + T.seed, 120) > 0.72))[:, None]; return lerp(o, rgb(0x15130f), step(0.03, 0.0, T.q[:, 1]) * 0.6)
    t = Thing().add(lathe([(0, 0), (r * 0.94, 0), (r, 0.01), (r, h), (r + 0.006, h + 0.003), (r - 0.006, h + 0.004), (r - 0.006, h * 0.8), (0, h * 0.8)], 16), f)
    for s in (-1, 1): t.add(tube(curve([(s * r, h * 0.78, -0.03), (s * (r + 0.03), h * 0.8, -0.015), (s * (r + 0.03), h * 0.8, 0.015), (s * r, h * 0.78, 0.03)], 7), 0.006, 5), plain(0x15130f))
    if lid: t.add(lathe([(0, 0), (r + 0.004, 0), (r + 0.002, 0.008), (r * 0.5, 0.025), (0, 0.03)], 16), f, y=h + 0.002); t.add(ball(0.015, 8), plain(0x15130f), y=h + 0.028)
    return t

def percolator():
    t = Thing(); m = metal(0x6a6a66, 0.0, wear=0.5); t.add(lathe([(0, 0), (0.062, 0), (0.064, 0.008), (0.054, 0.15), (0.058, 0.155), (0.04, 0.178), (0.012, 0.186), (0, 0.187)], 14), m); t.add(ball(0.013, 8), glass(0x3a2a18), y=0.182)
    t.add(tube(curve([(0.052, 0.10, 0), (0.085, 0.13, 0), (0.095, 0.155, 0)], 5), [0.016, 0.014, 0.012, 0.010, 0.009], 6), m); t.add(tube(curve([(-0.054, 0.14, 0), (-0.10, 0.145, 0), (-0.105, 0.07, 0), (-0.062, 0.035, 0)], 9), 0.0085, 6), plain(0x17130f)); return t

def frame(im, w, h, wide=0.024, c=DARKWOOD, mat=0.0, matc=0x7a7666, deep=0.018):
    """A picture in its frame, its back on z 0, its middle at the origin."""
    t = Thing(); W, Hh = w + 2 * mat, h + 2 * mat; t.add(panel(W + 0.004, Hh + 0.004), picture(im, w, h, back=matc), z=0.006, d=2.6)
    for s in (-1, 1): t.add(box(wide, Hh + 2 * wide, deep, 0.005), wood(c, 1, wear=0.6), x=s * (W + wide) / 2, y=-(Hh / 2 + wide), z=deep / 2); t.add(box(W, wide, deep, 0.005), wood(c, 0, wear=0.6), y=(Hh / 2) if s > 0 else -(Hh / 2 + wide), z=deep / 2)
    return t

def sheet_of(im, w, h, curl=0.0, tilt=0.0, d=2.6):
    """A bare sheet stuck to a wall at z 0 (or, pitched -90, lying on a table)."""
    if not curl: return Thing().add(panel(w, h), picture(im, w, h), z=0.002, roll=tilt, d=d)
    s = sheet(lambda u, v: ((u - 0.5) * w, (v - 0.5) * h, 0.002 + curl * ((1 - v) ** 3 * np.abs(u - 0.3) ** 2 * 2 + v ** 6 * u ** 3)), 5, 5); return Thing().add(s, picture(im, w, h), roll=tilt, d=d)

def papers(n=3, seed=0, w=0.21, l=0.29, lines=14, c=0x7c7866):
    r = np.random.default_rng(seed); t = Thing()
    for i in range(n): s = Sign(210, 290, c).scrawl(20, 26, 190, lines, 18, 0x24242c, seed + i); t.add(box(w, 0.0018, l, 0.0003), flatprint(s.im, w, l, c), y=i * 0.002, yaw=r.uniform(-14, 14), x=r.uniform(-0.01, 0.01), z=r.uniform(-0.01, 0.01), d=2.2 if i == n - 1 else 0.6)
    return t

def flatprint(im, w, l, back=0x7c7866):
    """im on top of something lying down, its top edge away from +z."""
    inner = picture(im, w, l, axes=(0, 2), back=back)
    def f(T): q = T.q; T2 = Texels(**{**T.__dict__, 'q': np.column_stack([q[:, 0], q[:, 1], -q[:, 2]])}); o = inner(T2); return np.where((T.n[:, 1] > 0.5)[:, None], o, col(back))
    return f

def carton(w, h, d, print_=None, c=0x5c452c, tape=True, open_=False, seed=0.0):
    """A cardboard box; print_: what's stencilled on its front."""
    base = plain(c, 0.10, 8, 0.5); im = None if print_ is None else picture(print_, w * 0.62, w * 0.62 * print_.height / print_.width, axes=(0, 1), at0=(0, h * 0.5), back=base, face=(0, 0, 1))
    def f(T):
        o = (im or base)(T); o = o * (1 + 0.025 * np.sin(T.q[:, 1] * 0 + (T.q[:, 0] + T.q[:, 2]) * 420))[:, None]
        if tape and not open_: m = (np.abs(T.q[:, 2]) < 0.028) & ((T.n[:, 1] > 0.5) | (T.q[:, 1] > h - 0.09)); o = np.where(m[:, None], rgb(0x6a5836) * 1.0, o); seam = (np.abs(T.q[:, 2]) < 0.0025) & (T.n[:, 1] > 0.5); o = np.where(seam[:, None], o * 0.6, o)
        return o
    t = Thing()
    if not open_: return t.add(box(w, h, d, 0.007), f)
    for s in (-1, 1): t.add(box(0.008, h, d, 0.002), f, x=s * (w / 2 - 0.004)); t.add(box(w - 0.016, h, 0.008, 0.002), f if s > 0 else base, z=s * (d / 2 - 0.004)); t.add(box(0.006, w * 0.42, d - 0.01, 0.002), base, x=s * (w / 2 + 0.002), y=h - 0.004, roll=-s * (118 + 14 * s)); t.add(box(w - 0.02, d * 0.42, 0.006, 0.002), base, z=s * (d / 2), y=h - 0.004, pitch=s * (112 - 20 * s))
    t.add(box(w - 0.01, 0.01, d - 0.01), base); return t

def crate(w, h, d, c=PINE, slats=3):
    t = Thing()
    for sz in (-1, 1):
        for i in range(slats): t.add(box(w, h / slats - 0.014, 0.012, 0.003), wood(c, 0), y=i * h / slats, z=sz * (d / 2 - 0.006))
    for sx in (-1, 1):
        for i in range(slats): t.add(box(0.012, h / slats - 0.014, d - 0.03, 0.003), wood(c, 2), y=i * h / slats, x=sx * (w / 2 - 0.006))
        for sz in (-1, 1): t.add(box(0.026, h, 0.02, 0.003), wood(c, 1), x=sx * (w / 2 - 0.03), z=sz * (d / 2 - 0.022))
    return t.add(box(w - 0.02, 0.012, d - 0.02), wood(c, 0, 0.1))

def log(l=0.38, r=0.055, seed=0, halved=False):
    """A length of firewood along z."""
    g = np.random.default_rng(seed); n = 9; a0 = 0 if not halved else -0.05
    pts = [(math.cos(a) * r * g.uniform(0.9, 1.08), math.sin(a) * r * g.uniform(0.9, 1.08)) for a in (np.linspace(0, 2 * math.pi, n, endpoint=False) if not halved else np.linspace(0, math.pi, 7))]
    s = cut(pts, l, 0.004, 60); b, sp = bark(), split(); return Thing().add(s, (lambda T: np.where(((T.n[:, 1] < -0.8) & (np.abs(T.n[:, 2]) < 0.4))[:, None], sp(T), b(T))) if halved else b)

def axe(l=0.78):
    t = Thing().add(tube(curve([(0, 0, 0.012), (0, l * 0.2, -0.004), (0, l * 0.6, 0.004), (0, l, 0)], 9), [0.018, 0.015, 0.014, 0.014, 0.014, 0.014, 0.015, 0.016, 0.016], 7), wood(0x6a4c2c, 1, wear=1))
    t.add(cut([(-0.045, -0.035), (0.03, -0.03), (0.10, -0.062), (0.112, 0), (0.10, 0.055), (0.03, 0.03), (-0.045, 0.035)], 0.026, 0.009).placed(yaw=-90), lambda T: np.where((T.q[:, 0] > 0.08)[:, None], rgb(0x6c6c68), rgb(0x4a1a14)) * (1 + 0.15 * noise(T.q, 40))[:, None], y=l - 0.03); return t

def bottle(c=0x23301e, h=0.24, r=0.034, label=None, cap=0x6a5228, neck=0.32, liquid=None):
    body = glass(c); y0, y1 = h * 0.10, h * 0.46; f = body if label is None else wrap(label, y0, y1, back=body); s = h * (1 - neck)
    return Thing().add(lathe([(r, 0), (r, s - 0.015), (r * 0.72, s + 0.018), (r * 0.42, s + 0.055), (r * 0.42, h), (0, h)], 8, 50), lambda T: np.where((T.q[:, 1] > h - 0.0155)[:, None], rgb(cap), f(T)), d=3)

def tin(label, h=0.11, r=0.037, open_=False):
    f = wrap(label, 0.005, h - 0.005, back=metal(0x6a6a64)); return Thing().add(lathe([(r, 0), (r, h), (r - 0.004, h - 0.0025), (0, h - 0.0025)], 11), f, d=3)

def jar(h=0.15, r=0.042, fill=0x5a1c14, lid=0x6a6a64, label=None):
    g = glass(fill, 0.25); top = h * 0.80; clear = glass(0x4a4c44, 0.35)
    base = lambda T: np.where((T.q[:, 1] < top - 0.012)[:, None], g(T) * (1 + 0.35 * noise(T.q + T.seed, 45))[:, None], clear(T)); f = base if label is None else wrap(label, h * 0.2, h * 0.52, back=base, turns=2)
    return Thing().add(lathe([(r * 0.93, 0), (r, 0.007), (r, h * 0.74), (r * 0.80, h * 0.84), (r * 0.80, h - 0.018)], 12, 50), f, d=1.8).add(drum(r * 0.86, 0.018, 12, 0.003), metal(lid, 0.2), y=h - 0.018)

def packet(im, w, h, d, side=0x6a5a3a, round_=0):
    """A printed box, its front to +z (and to -z)."""
    f = picture(im, w, h, at0=(0, h / 2), back=plain(side, 0.06), face=(0, 0, 1)); g = picture(im, w, h, at0=(0, h / 2), back=plain(side, 0.06), face=(0, 0, -1), flip=-1); return Thing().add(box(w, h, d, round_), lambda T: np.where((T.n[:, 2] < -0.6)[:, None], g(T), f(T)), d=2.6)

def phone(c=0x17181a, off=False, cord=True):
    """A desk telephone, its dial to +z; off: its receiver lies beside it."""
    t = Thing(); p = plain(c, 0.05, 30, 0.6); pr = [(-0.10, 0), (0.10, 0), (0.10, 0.028), (-0.02, 0.085), (-0.075, 0.095), (-0.10, 0.09)]; t.add(cut(pr, 0.185, 0.014, 40).placed(yaw=-90), p)
    ring = lathe([(0, 0), (0.054, 0), (0.054, 0.006), (0.05, 0.009), (0, 0.009)], 18)
    def dial(T): r = np.hypot(T.q[:, 0], T.q[:, 2]); a = np.arctan2(T.q[:, 0], T.q[:, 2]); hole = (np.abs(r - 0.038) < 0.0075) & (np.abs(np.mod(a / 0.52, 1) - 0.5) < 0.38) & (np.abs(a) < 2.9); o = np.where((r < 0.022)[:, None], rgb(0x7a7666), rgb(0x55544c)); return np.where(hole[:, None], rgb(0x101010), o)
    t.add(ring, dial, y=0.056, z=0.036, pitch=25, d=2)
    hs = Thing().add(tube(curve([(-0.085, 0.012, 0), (-0.05, 0.034, 0), (0.05, 0.034, 0), (0.085, 0.012, 0)], 9), [0.018, 0.014, 0.0125, 0.012, 0.012, 0.012, 0.0125, 0.014, 0.018], 8), p)
    for s in (-1, 1): hs.add(lathe([(0, 0), (0.027, 0), (0.030, 0.012), (0.018, 0.03), (0, 0.032)], 12), p, x=s * 0.086, y=-0.012)
    if off:
        t.put(hs, x=0.21, y=0.036, z=0.055, yaw=58, pitch=88)
        if cord: r = np.linspace(0, 1, 60); path = curve([(-0.085, 0.02, 0.05), (-0.02, 0.012, 0.13), (0.09, 0.012, 0.15), (0.16, 0.014, 0.125)], 60); a = r * 60 * 1.0; t.add(tube(path + np.column_stack([0 * r, 0.008 * np.sin(a * 1.6), 0.008 * np.cos(a * 1.6)]), 0.003, 4), p)
    else: t.put(hs, y=0.115, z=-0.052)
    return t

def radio_set(w=0.34, h=0.22, d=0.15, c=0x4a3020, face=0x6a5a3a):
    """A wooden table wireless: cloth over its speaker, a lit dial, two knobs."""
    t = Thing(); r = 0.05; o = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 - r + r * math.sin(a), h - r + r * math.cos(a)) for a in np.linspace(math.pi / 2, 0, 6)] + [(-w / 2 + r - r * math.sin(a), h - r + r * math.cos(a)) for a in np.linspace(0, math.pi / 2, 6)]
    t.add(cut(o, d, 0.007, 30), wood(c, 0, wear=1)); g = cloth(face, 'knit')
    t.add(box(w * 0.42, h * 0.66, 0.006, 0.002), g, x=-w * 0.21, y=h * 0.17, z=d / 2 + 0.001, d=1.6)
    for i in range(3): t.add(box(0.010, h * 0.66, 0.012, 0.003), wood(c, 1), x=-w * 0.33 + i * w * 0.12, y=h * 0.17, z=d / 2 + 0.002)
    di = Sign(120, 70, 0x9a7a40).line([(10, 46), (110, 46)], 0x201810, 2)
    for i in range(11): di.line([(12 + i * 9.6, 46), (12 + i * 9.6, 34 if i % 2 else 26)], 0x201810, 2)
    di.line([(52, 12), (52, 58)], 0x7a1a10, 3); t.add(box(w * 0.36, h * 0.32, 0.006, 0.002), picture(di.im, w * 0.34, h * 0.30, at0=(0, h * 0.16)), x=w * 0.24, y=h * 0.50, z=d / 2 + 0.001, d=2.4)
    for s in (-1, 1): t.add(drum(0.017, 0.018, 12, 0.004).placed(pitch=90), plain(0x1c140e, wear=1), x=w * 0.24 + s * 0.045, y=h * 0.30, z=d / 2)
    return t

def cap(c=0x33402c, peak=None):
    t = Thing(); t.add(lathe([(0.088, 0), (0.092, 0.03), (0.080, 0.075), (0.045, 0.105), (0, 0.112)], 14, 80), cloth(c)); t.add(sheet(lambda u, v: ((u - 0.5) * 0.17 * (1 - 0.25 * v * v), 0.012 - 0.03 * v * v - 0.02 * (2 * u - 1) ** 2, 0.074 * np.sqrt(np.clip(1 - (1.7 * (u - 0.5)) ** 2, 0.05, 1)) + 0.075 * v * np.sqrt(np.clip(1 - (1.5 * (u - 0.5)) ** 2, 0, 1))), 8, 3, 0.004), cloth(peak or c)); return t

# ---- windows -----------------------------------------------------------------------------------------------------------------

def outside(seed, w=260, h=190):
    """Through the glass: the sky, and the tops of the firs. (Coloured by the hour, in the game.)"""
    im = Image.new('RGB', (w, h), (235, 235, 235)); d = ImageDraw.Draw(im); g = np.random.default_rng(seed)
    for layer, tone in ((0.40, 120), (0.62, 62), (0.86, 30)):
        for _ in range(26): x = g.uniform(-10, w + 10); s = g.uniform(0.5, 0.95) * h * (0.6 + layer * 0.5); b = h * (layer + 0.42); [d.polygon([(x - s * 0.17 * (1 - k * 0.24), b - s * k * 0.26), (x, b - s * (k * 0.26 + 0.42)), (x + s * 0.17 * (1 - k * 0.24), b - s * k * 0.26)], fill=(tone,) * 3) for k in range(3)]
    a = arr(im.filter(ImageFilter.GaussianBlur(1.3))); y = np.linspace(0, 1, h)[:, None, None]; return img(a * (0.72 + 0.28 * (1 - y)))

def window(w=1.1, h=0.8, seed=1, cloth_=(0x5c2a22, 0x7a6e56), kind='check', drawn=0.36, hang=1.12, trim=0x5e4830):
    """Its middle at the origin, on a wall at z 0: casing, sill, sashes, the glass; a curtain drawn back each side."""
    t = Thing(); f = wood(trim, 0, wear=0.6); fy = wood(trim, 1, wear=0.6); im = outside(seed)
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
def hang_window(R, axis, at, u, f, seed, y=1.7, **k):
    t = window(seed=seed, **k); pane, rest = Thing(), Thing(); pane.parts, rest.parts = t.parts[:1], t.parts[1:]; yaw = {('z', -1): 180, ('z', 1): 0, ('x', 1): 90, ('x', -1): -90}[axis, f]
    x, z = (u, at) if axis == 'z' else (at, u); R.add(pane, x, y, z, yaw, group='pane'); R.add(rest, x, y, z, yaw)

# ---- Earl's plush Bigfoot ------------------------------------------------------------------------------------------------------

def plush(P):
    P = np.asarray(P, float); m = P.copy(); m[:, 0] = np.abs(P[:, 0]); V = np.array; import kit_people as kp; e, c1, s = kp.ell, kp.cap, kp.smin
    d = s(e(P, V([0, 0.085, 0]), V([0.075, 0.088, 0.062])), e(P, V([0, 0.205, 0.008]), V([0.060, 0.066, 0.056])), 0.022); d = s(d, c1(m, V([0.062, 0.140, 0]), V([0.092, 0.060, 0.035]), 0.026, 0.024), 0.014); d = s(d, c1(m, V([0.040, 0.028, 0.02]), V([0.056, 0.028, 0.105]), 0.032, 0.030), 0.014); return d + 0.0025 * kp.noise(P, 110)
def plush_paint(T):
    P = T.q; n = np.column_stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]]); o = rgb(0x4a3222) * (0.85 + 0.35 * noise(P, 130) + 0.12 * noise(P, 30))[:, None]; face = (np.linalg.norm((P - [0, 0.198, 0.055]) * [1, 1.05, 1], axis=1) < 0.043); sole = (P[:, 2] > 0.118) & (P[:, 1] < 0.06); o = np.where((face | sole)[:, None], rgb(0x7a6040) * (0.95 + 0.1 * noise(P, 90))[:, None], o)
    eye = np.linalg.norm((n - [0.018, 0.212, 0.060])[:, :2], axis=1) < 0.0065; mouth = (np.abs(P[:, 1] - 0.180) < 0.0022) & (n[:, 0] < 0.016); return np.where(((eye | mouth) & (P[:, 2] > 0.03))[:, None], rgb(0x0c0a08), o)
def plush_bigfoot(): return Thing().add(sculpt(plush, (-0.15, -0.02, -0.09), (0.15, 0.30, 0.16), 0.0075, 700), plush_paint, d=2.2)
