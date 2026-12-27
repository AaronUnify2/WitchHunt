"""Earl's quad (Dec 27; docs/VEHICLES_PLAN.md): a ranger district's workhorse of the nineties, olive with a yellow stripe, and what's strapped to it. Its front's at -z (as src/world/Quad.js
has it). Groups: 'room' (all that stays put), 'bars' (they turn with the front wheels), 'wheel' (made once, off to the side: the game puts it down four times), 'lamp', 'tail'."""
from vehicles import *
from PIL import Image, ImageDraw

OLIVE, OLIVE2, FRAME, YELLOW = 0x2f3a2a, 0x1f251c, 0x1c1c1c, 0x8a6c1c
R, W, AX, AZ = 0.32, 0.26, 0.58, 0.66
body = lambda c=OLIVE, needles=0.0, mud=0.65, **k: left_out(plastic(c, **k), mud=mud, top=0.62, dust=0.34, needles=needles)
black = lambda c=FRAME, rust=0.12: left_out(metal(c, rust=rust, wear=0.35), mud=0.7, top=0.5, dust=0.2)

def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def plastics(front):
    """One moulding, side to side: a flared fender over each wheel, running up into the middle. Its lip's turned down."""
    s = -1 if front else 1; zc = s * AZ; Rz, Ry = (0.435, 0.415) if front else (0.45, 0.42); xo = 0.745
    def f(u, v):
        x = (v * 2 - 1); X = np.sign(x) * np.abs(x) ** 0.9 * xo; a = np.radians((20 if front else 26) + u * (146 if front else 138))  # from the end that's outward, over the top, to the footwell
        ca, sa = np.cos(a), np.sin(a); flat_ = np.sign(sa) * np.abs(sa) ** 0.62; fz = zc + s * Rz * np.sign(ca) * np.abs(ca) ** 0.8; fy = R + 0.02 + Ry * flat_
        k = smoothstep(0.38, 0.18, np.abs(X)); cz = zc + s * (0.44 - u * 0.78); cy = (0.70 + 0.135 * np.sin(np.clip(u * 1.25, 0, 1) * math.pi * 0.62) - 0.06 * (u < 0.02)) if front else (0.80 - 0.10 * smoothstep(0.35, 0.0, u))
        y = lerp_(fy, np.maximum(fy, cy), k); y = np.where(k > 0, lerp_(fy, cy, k), fy); z = lerp_(fz, cz, k)
        edge = smoothstep(0.90, 1.0, np.abs(x)); y = y - 0.050 * edge ** 1.5 * np.clip(flat_ + 0.4, 0, 1); crease = np.exp(-((np.abs(X) - 0.60) / 0.03) ** 2); y = y + 0.010 * crease * np.clip(flat_, 0, 1)
        return X, y, z
    return sheet(f, 30, 40, 0.010, 60)
def lerp_(a, b, t): return a + (b - a) * t

def tank():
    def sdf(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; q = np.column_stack([x, y, z]); taper = 0.215 - 0.075 * np.clip((z + 0.30) / 0.36, 0, 1)
        d = kp.ell(q, (0, 0.83, -0.20), (0.225, 0.155, 0.26)); b = np.maximum(np.maximum(x - taper, np.abs(y - 0.82) - 0.13), np.abs(z + 0.17) - 0.24); d = kp.smin(d, b, 0.09)
        return kp.smax(d, -kp.ell(q, (0.285, 0.80, 0.02), (0.115, 0.13, 0.17)), 0.05)  # where his knees go
    return sculpt(sdf, (-0.27, 0.62, -0.50), (0.27, 1.03, 0.14), 0.011, 2600)
def stripe(base):
    def f(T):
        c = base(T); x, y, z = T.p.T; s = np.abs(T.w[:, 0]) > 0.35; band = y - 0.855 + 0.10 * (z + 0.2); on = s & (np.abs(band) < 0.022) & (z > -0.40) & (z < 0.06); on2 = s & (np.abs(band + 0.036) < 0.006) & (z > -0.40) & (z < 0.06)
        return lerp(c, rgb(YELLOW) * (0.85 + 0.25 * noise(T.p, 26))[:, None], (on | on2) * (1 - 0.8 * step(0.35, 0.7, noise(T.p, 30))))
    return f
def seat():
    def sag(a, b): return 0.012 * np.exp(-((b - 0.35) / 0.35) ** 2) * (1 - np.abs(a) * 0.4)
    vinyl = leather(0x22201e, 0.35)
    def f(T): seam = (np.abs(np.abs(T.q[:, 0]) - 0.125) < 0.004) & (T.n[:, 1] > 0.3) | (np.abs(T.q[:, 1] - 0.035) < 0.004); tape = (np.abs(T.q[:, 0] - 0.05) < 0.05) & (np.abs(T.q[:, 2] - 0.10 - 0.2 * T.q[:, 0]) < 0.022) & (T.n[:, 1] > 0.4); return np.where(tape[:, None], grit(T, rgb(0x55575a)), vinyl(T) * (1 - 0.6 * seam)[:, None])
    s = pillow(0.38, 0.17, 0.92, 0.5, 20, 9, sag); v = s.v; k = np.clip((v[:, 2] + 0.46) / 0.92, 0, 1); v[:, 0] *= 0.66 + 0.40 * np.sin(np.clip(k * 1.2, 0, 1) * math.pi / 2); v[:, 1] += 0.055 * smoothstep(0.46, 0.60, k) - 0.02 * smoothstep(0.30, 0.0, k); s = smooth(v, s.f, 75); return s, left_out(f, mud=0.25, top=0.3, dust=0.2)

def rack(t, z0, z1, y, slats):
    rk = black(0x1e1e1e, 0.25); c = [(-0.42, z0 + 0.04), (-0.38, z0), (0.38, z0), (0.42, z0 + 0.04), (0.42, z1 - 0.04), (0.38, z1), (-0.38, z1), (-0.42, z1 - 0.04)]
    t.add(tube([(x, y, z) for x, z in c], 0.0135, 6, closed=True), rk)
    for i in range(slats): x = -0.42 + 0.84 * (i + 1) / (slats + 1); t.add(rod((x, y - 0.004, z0), (x, y - 0.004, z1), 0.009, 5), rk)
    for sx in (-1, 1): m = (z0 + z1) / 2; t.add(tube([(sx * 0.33, y, m - 0.10), (sx * 0.30, y - 0.08, m - 0.05), (sx * 0.24, y - 0.17, m)], 0.011, 6), rk).add(tube([(sx * 0.33, y, m + 0.10), (sx * 0.30, y - 0.08, m + 0.05), (sx * 0.24, y - 0.17, m)], 0.011, 6), rk)

def frame():
    t = Thing(); f = black(); en = left_out(metal(0x4a4a48, rust=0.10, wear=0.5), mud=0.75, top=0.55, dust=0.1); fins = left_out(metal(0x3a3a38, wear=0.6), mud=0.5, top=0.5)
    for sx in (-1, 1):
        t.add(tube(curve([(sx * 0.17, 0.62, -0.86), (sx * 0.20, 0.36, -0.84), (sx * 0.20, 0.285, -0.60), (sx * 0.20, 0.28, 0.45), (sx * 0.19, 0.36, 0.74), (sx * 0.18, 0.66, 0.84)], 16), 0.021, 7), f).add(tube(curve([(sx * 0.17, 0.62, -0.86), (sx * 0.16, 0.70, -0.5), (sx * 0.15, 0.68, 0.1), (sx * 0.18, 0.66, 0.84)], 9), 0.018, 6), f)
        # Footwells: a boarded plate, its peg, the guard up behind the front wheel.
        def tread(T): c = rgb(0x17181a) * (1 + 0.5 * ((np.mod(T.q[:, 2] / 0.035, 1) < 0.35) & (T.n[:, 1] > 0.5)))[:, None]; return c
        t.add(box(0.235, 0.022, 0.56, 0.006), left_out(tread, mud=1.0, top=0.5, dust=0.2), x=sx * 0.42, y=0.315, z=0.03).add(rod((sx * 0.31, 0.35, -0.03), (sx * 0.52, 0.35, -0.03), 0.013, 6), f)
        def guard(u, v): x = sx * (0.31 + 0.225 * u); return x, 0.325 + 0.30 * v, (-0.24 - 0.055 * v ** 1.6)
        g = sheet(guard, 4, 8, 0.008, 70); t.add(g, body(OLIVE2))
        for sz in (-1, 1):
            z = sz * AZ
            for dz in (-0.13, 0.13): t.add(tube([(sx * 0.19, 0.335, z + dz), (sx * 0.33, R + 0.0, z + dz * 0.55), (sx * 0.455, R - 0.045, z)], 0.0145, 6), f)
            t.add(tube([(sx * 0.19, 0.50, z + 0.07), (sx * 0.44, R + 0.06, z)], 0.012, 6), f).add(drum(0.045, 0.075, 10), en, x=sx * 0.43, y=R - 0.037, z=z, d=0.7).add(rod((sx * 0.16, R + 0.01, z), (sx * 0.47, R, z), 0.017, 7), bare(rust=0.4))
            a, b = np.array([sx * 0.235, 0.70, z - sz * 0.05]), np.array([sx * 0.37, R + 0.02, z]); t.add(rod(a, b, 0.017, 7), bare(0x8a8a86, 0.05)).add(rod(a + (b - a) * 0.55, b, 0.027, 8), f)
            w = np.linspace(0, 1, 64); d = b - a; L = np.linalg.norm(d); d = d / L; u = np.cross(d, [0, 0, 1]); u /= np.linalg.norm(u); q = np.cross(d, u); t.add(tube([a + d * L * (0.06 + 0.60 * k) + (u * math.cos(k * 40) + q * math.sin(k * 40)) * 0.037 for k in w], 0.0068, 5), left_out(plain(0x7a5c16, 0.15), mud=0.5, top=0.5))
    # The engine: cases, a finned barrel leaning forward, carburettor and airbox, the pipe round to a dented can.
    t.add(box(0.30, 0.22, 0.42, 0.03), en, y=0.31, z=0.05).add(drum(0.10, 0.05, 16, 0.008).placed(roll=-90), en, x=0.15, y=0.43, z=0.12).add(drum(0.085, 0.05, 16, 0.008).placed(roll=90), en, x=-0.15, y=0.42, z=0.02).add(box(0.17, 0.25, 0.17, 0.01).placed(pitch=-12), en, y=0.50, z=-0.05)
    for i in range(6): t.add(box(0.225, 0.009, 0.225, 0.002).placed(pitch=-12), fins, y=0.535 + i * 0.031, z=-0.058 - i * 0.0065, d=0.6)
    t.add(box(0.22, 0.15, 0.22, 0.03), left_out(plastic(0x1a1a1a)), y=0.55, z=0.26).add(rod((0, 0.60, 0.05), (0, 0.61, 0.16), 0.03, 8), rubber())
    hot = left_out(metal(0x5a4636, rust=0.55, wear=0.2), mud=0.4, top=0.5); t.add(tube(curve([(0.05, 0.66, -0.15), (0.16, 0.62, -0.24), (0.245, 0.50, -0.20), (0.265, 0.45, 0.10), (0.27, 0.47, 0.42), (0.28, 0.51, 0.56)], 18), 0.0185, 8), hot).add(lathe([(0.02, 0), (0.054, 0.012), (0.060, 0.05), (0.060, 0.39), (0.050, 0.43), (0.022, 0.44), (0.020, 0.50), (0.014, 0.50)], 14).placed(pitch=84), hot, x=0.285, y=0.52, z=0.56)
    for k in range(4): t.add(box(0.012, 0.004, 0.05, 0), dark(0x100c0a), x=0.345, y=0.545 + 0.011 * k, z=0.72 + 0.06 * (k % 2), d=0.5)
    t.add(box(0.40, 0.012, 0.98, 0.004), left_out(bare(0x6a6c6e, 0.1), mud=1, top=0.6), y=0.262, z=-0.06, d=0.5)
    return t

def front_end():
    """The nose between the fenders (the lamps go in it), the bull bar, the winch nobody's used."""
    t = Thing(); nose = lambda u, v: ((v * 2 - 1) * (0.245 - 0.03 * u), 0.800 - 0.21 * u + 0.012 * np.cos((v * 2 - 1) * 1.5), -1.035 - 0.055 * np.sin(u * math.pi * 0.9) - 0.020 * np.cos((v * 2 - 1) * 1.6)); s = flipped(sheet(nose, 8, 12, 0.01, 60))
    t.add(s, body(OLIVE2)).add(box(0.45, 0.21, 0.02, 0.0), dark(0x101110), y=0.595, z=-1.020, d=0.4); bb = black(0x1c1c1c, 0.3)
    for sx in (-1, 1): t.add(tube(curve([(sx * 0.19, 0.33, -0.82), (sx * 0.23, 0.42, -1.06), (sx * 0.245, 0.60, -1.155), (sx * 0.235, 0.79, -1.115), (sx * 0.215, 0.86, -1.00)], 14), 0.0165, 7), bb)
    for y, z in ((0.47, -1.105), (0.795, -1.11)): t.add(rod((-0.24, y, z), (0.24, y, z), 0.0145, 7), bb)
    t.add(box(0.26, 0.10, 0.11, 0.012), bb, y=0.40, z=-0.98).add(drum(0.036, 0.16, 12).placed(roll=90), rope_(), x=0.08, y=0.455, z=-1.04)
    for sx in (-1, 1): t.add(lathe([(0.0, 0), (0.083, 0), (0.083, 0.012), (0.072, 0.03), (0.070, 0.012), (0.0, 0.010)], 16).placed(pitch=-90 + 6, grow=(1, 0.80, 1)), dark(0x121210), x=sx * 0.115, y=0.695, z=-1.108)
    return t
def rope_(): return lambda T: rgb(0x6a5836) * (0.72 + 0.38 * np.abs(np.sin(T.q[:, 1] * 900 + np.arctan2(T.q[:, 0], T.q[:, 2]) * 2)))[:, None]
def lens(im=0xb9b6a4):
    def f(T): return rgb(im) * (0.70 + 0.25 * (np.mod(T.q[:, 0] / 0.016, 1) < 0.5) + 0.12 * noise(T.q, 40))[:, None]
    return f

def load():
    """What Earl kept on it, and what Tom's had on it since."""
    t = Thing(); rp = lambda T: rgb(0x7a6640) * (0.62 + 0.45 * np.abs(np.sin(np.arctan2(T.q[:, 0], T.q[:, 2]) * 30 + T.q[:, 1] * 260)))[:, None]
    for k, (r, y) in enumerate(((0.118, 0), (0.112, 0.021), (0.120, 0.041), (0.108, 0.060))): a = np.linspace(0, 2 * math.pi, 25)[:-1]; t.add(tube([(-0.17 + 0.006 * k + r * math.cos(b), 0.892 + y + 0.004 * math.sin(3 * b + k), -0.80 + r * 0.92 * math.sin(b)) for b in a], 0.0125, 6, closed=True), rp)
    can = left_out(painted(0x7a1c16, under=0x3a2a20, chips=0.7), mud=0.15, top=0.3, dust=0.25); st = dark(0x141414)
    t.add(cut([(-0.115, 0), (0.115, 0), (0.115, 0.25), (0.07, 0.315), (-0.115, 0.315)], 0.145, 0.014), can, x=-0.24, y=0.884, z=0.775)
    for sz in (-1, 1):
        for a in (-32, 32): t.add(box(0.19, 0.016, 0.006, 0.002).placed(roll=a), can, x=-0.24, y=1.01, z=0.775 + sz * 0.074, d=0.6)
    for dz in (-0.045, 0, 0.045): t.add(tube([(-0.30, 1.195, 0.775 + dz), (-0.29, 1.228, 0.775 + dz), (-0.20, 1.228, 0.775 + dz), (-0.19, 1.195, 0.775 + dz)], 0.0065, 5), can)
    t.add(drum(0.021, 0.04, 10).placed(roll=-38), can, x=-0.150, y=1.165, z=0.775)
    tb = left_out(painted(0x4a3a22, under=0x55585a, chips=0.8), mud=0.1, dust=0.35, needles=0.3); t.add(box(0.37, 0.125, 0.20, 0.008), tb, x=0.18, y=0.884, z=0.765).add(box(0.38, 0.045, 0.21, 0.012), tb, x=0.18, y=1.008, z=0.765).add(tube([(0.12, 1.052, 0.765), (0.125, 1.075, 0.765), (0.235, 1.075, 0.765), (0.24, 1.052, 0.765)], 0.007, 6), bare())
    for dx in (-0.10, 0.10): t.add(box(0.03, 0.045, 0.012, 0.003), bare(0x8a8a84), x=0.18 + dx, y=0.985, z=0.872)
    roll = cloth(0x4c5a5e, 'plain', folds=0.10, fold_axis=0)
    def spiral(T): e = np.abs(T.n[:, 1]) > 0.7; r = np.hypot(T.q[:, 0], T.q[:, 2]); a = np.arctan2(T.q[:, 0], T.q[:, 2]); return np.where(e[:, None], rgb(0x4c5a5e) * (0.45 + 0.6 * (np.mod(r / 0.017 + a / 6.283, 1) < 0.7))[:, None], roll(T))
    t.add(lathe([(0, 0), (0.078, 0.0), (0.088, 0.014), (0.084, 0.10), (0.079, 0.165), (0.086, 0.24), (0.088, 0.37), (0.086, 0.50), (0.079, 0.575), (0.084, 0.64), (0.088, 0.726), (0.078, 0.74), (0, 0.74)], 16, 50).placed(roll=90), left_out(spiral, mud=0.1, dust=0.15, needles=0.25), x=0.37, y=0.972, z=0.965)
    for x in (-0.205, 0.205): t.add(tube([(x, 0.972 + 0.084 * math.cos(a), 0.965 + 0.084 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 19)[:-1]], (0.0085), 5, closed=True), leather(0x2a1c12))
    # A bungee over the can and the box, its hooks on the rack.
    t.add(tube(curve([(-0.40, 0.885, 0.70), (-0.355, 1.05, 0.71), (-0.24, 1.206, 0.70), (-0.06, 1.12, 0.70), (0.18, 1.066, 0.70), (0.375, 1.03, 0.70), (0.41, 0.885, 0.70)], 24), 0.0058, 5), lambda T: np.where((np.mod((T.q[:, 0] + T.q[:, 1]) / 0.03, 1) < 0.5)[:, None], rgb(0x20242a), rgb(0x7a4a18)))
    return t

def tail():
    t = Thing(); fl = body(OLIVE2)
    for sx in (-1, 1): t.add(sheet(lambda u, v: (sx * (0.45 + 0.25 * u), 0.56 - 0.20 * v, 1.075 + 0.018 * v + 0.006 * np.sin(u * 9)), 5, 5, 0.006, 70), left_out(rubber(0x141414), mud=1.0, top=0.7))
    im = Image.new('RGB', (256, 140), (120, 122, 112)); dr = ImageDraw.Draw(im); dr.rectangle((5, 5, 250, 134), outline=(40, 52, 40), width=4); dr.text((128, 40), 'ALDER CO.  RANGERS', font=font('narrow', 22), fill=(40, 52, 40), anchor='mm'); dr.text((128, 88), 'R4  0217', font=font('narrow', 58), fill=(40, 52, 40), anchor='mm')
    t.add(box(0.205, 0.115, 0.004, 0.001), left_out(picture(im, 0.2, 0.11, at0=(0, 0.0575), face=(0, 0, 1), back=0x55585a), mud=0.6, top=0.62), y=0.555, z=1.112, d=1.3).add(box(0.07, 0.10, 0.03, 0.004), black(), y=0.60, z=1.092)
    return t

PIV = (0.0, 0.86, -0.47)  # where the column comes up through the cowl
def bars():
    """About the column's foot, which leans back."""
    t = Thing(); st = black(0x202224, 0.05); al = metal(0x3c3e40, wear=0.5); g = lambda x, y, z: (x, y - PIV[1], z - PIV[2])
    t.add(rod(g(0, 0.80, -0.445), g(0, 1.115, -0.565), 0.021, 8), st).add(box(0.11, 0.045, 0.055, 0.008).placed(pitch=20), al, *g(0, 1.10, -0.57)); path = [(-0.445, 1.172, -0.525), (-0.30, 1.178, -0.548), (-0.17, 1.150, -0.580), (-0.07, 1.128, -0.582), (0.07, 1.128, -0.582), (0.17, 1.150, -0.580), (0.30, 1.178, -0.548), (0.445, 1.172, -0.525)]
    t.add(tube([g(*p) for p in curve(path, 26)], 0.0115, 8), al).add(rod(g(-0.165, 1.150, -0.580), g(0.165, 1.150, -0.580), 0.010, 6), al)
    for sx in (-1, 1):
        a, b = np.array(g(sx * 0.305, 1.1775, -0.547)), np.array(g(sx * 0.448, 1.172, -0.5245)); grip = lambda T: rgb(0x141414) * (1 + 0.7 * (np.mod(T.q[:, 0] / 0.0085, 1) < 0.45))[:, None]; t.add(rod(a, b, 0.0175, 10), grip).add(rod(b - (b - a) * 0.03, b + (b - a) * 0.03, 0.0225, 10), rubber())
        t.add(tube([g(sx * 0.262, 1.180, -0.572), g(sx * 0.300, 1.182, -0.605), g(sx * 0.36, 1.180, -0.607), g(sx * 0.435, 1.176, -0.590)], [0.007, 0.0075, 0.007, 0.0065], 6), al).add(ball(0.0095, 8), al, *g(sx * 0.438, 1.166, -0.589)).add(box(0.045, 0.042, 0.050, 0.007), st, *g(sx * 0.262, 1.158, -0.560))
        t.add(tube([g(sx * p[0], p[1], p[2]) for p in curve([(0.245, 1.165, -0.578), (0.20, 1.205, -0.66), (0.10, 1.14, -0.69), (0.05, 0.98, -0.60), (0.05, 0.86, -0.56)], 14)], 0.0052, 5), rubber(0x101010))
    t.add(box(0.034, 0.018, 0.048, 0.005).placed(yaw=-20), st, *g(0.268, 1.142, -0.525)).add(box(0.05, 0.03, 0.022, 0.004), plain(0x6a1812), *g(-0.262, 1.188, -0.542))
    # The pod: a dial that's lit nothing for years, the key, a strip of tape with its number on.
    im = Image.new('RGB', (200, 200), (16, 17, 16)); dr = ImageDraw.Draw(im); dr.ellipse((8, 8, 192, 192), outline=(150, 146, 120), width=4)
    for k in range(9): a = math.radians(140 + k * 32.5); c, s = math.cos(a), math.sin(a); dr.line((100 + 74 * c, 100 + 74 * s, 100 + 88 * c, 100 + 88 * s), fill=(190, 186, 150), width=5); dr.text((100 + 56 * c, 100 + 56 * s), str(k * 10), font=font('narrow', 22), fill=(190, 186, 150), anchor='mm')
    a = math.radians(140); dr.line((100, 100, 100 + 70 * math.cos(a), 100 + 70 * math.sin(a)), fill=(190, 60, 30), width=6); dr.ellipse((90, 90, 110, 110), fill=(40, 40, 40)); dr.rectangle((68, 132, 132, 152), fill=(60, 58, 46)); dr.text((100, 142), '08417', font=font('type', 20), fill=(20, 20, 20), anchor='mm')
    face = Shape(*(lambda s: (s.v, s.f, s.n))(panel(0.098, 0.098))); P = dict(pitch=-52); t.add(lathe([(0, 0), (0.058, 0), (0.066, 0.018), (0.066, 0.050), (0.058, 0.056), (0.052, 0.050), (0, 0.050)], 20).placed(pitch=38), left_out(plastic(0x18181a), mud=0), *g(0, 1.150, -0.655)).add(face.placed(pitch=-52), picture(im, 0.098, 0.098, back=0x101010), *g(0, 1.150 + 0.0512 * math.cos(math.radians(38)), -0.655 + 0.0512 * math.sin(math.radians(38))), d=1.6)
    t.add(drum(0.011, 0.012, 10).placed(pitch=38), bare(0x8a8a84), *g(0.088, 1.142, -0.560)).add(box(0.006, 0.026, 0.016, 0.002).placed(pitch=38), bare(0x9a9a90), *g(0.088, 1.150, -0.556))
    return t

def wheel():
    """A balloon tyre on a dished steel rim, its outside to +x."""
    t = tyre(R, W, 0.150, blocks=15, tall=0.017, bulge=0.05, seg=24); mud = lambda p: left_out(p, mud=0.0, dust=0.0); st = metal(0x5e5e58, rust=0.22, wear=0.4); h = W / 2
    muddy = lambda p: (lambda T: lerp(p(T), MUD * (0.8 + 0.4 * noise(T.q, 60))[:, None], step(0.05, 0.55, fbm(T.q + 2, 9)) * 0.75))
    for p in t.parts: p.paint = muddy(p.paint)
    t.add(turned(lathe([(0.150, h * 0.80), (0.160, h * 0.88), (0.152, h * 0.92), (0.144, h * 0.78), (0.130, h * 0.66), (0.118, h * 0.36), (0.100, h * 0.30), (0.052, h * 0.44), (0.030, h * 0.43)], 22, 50)), muddy(st)).add(turned(lathe([(0.044, h * 0.42), (0.034, h * 0.42 + 0.02), (0.026, h * 0.42 + 0.036), (0, h * 0.42 + 0.038)], 14)), metal(0x4a4a46, rust=0.2))
    for k in range(4): a = k * math.pi / 2 + 0.4; t.add(turned(drum(0.0095, 0.018, 6, 0.002)), bare(0x8a8a82), h * 0.38, 0.068 * math.sin(a), 0.068 * math.cos(a), d=0.6)
    return t.add(turned(lathe([(0.0, -h * 0.1), (0.05, -h * 0.1), (0.120, -h * 0.4), (0.150, -h * 0.90)], 14)), dark(0x141312), d=0.4)

def build(out=None):
    q = Vehicle('quad', 1024, 1.5, 2.2, 1.3, {'bars': PIV, 'wheel': (6, R, 0), 'lamp': (0, 0, 0), 'tail': (0, 0, 0)}, ghosts=['wheel', 'bars', 'lamp', 'tail'], eyes=[(0, 1.6, 0.4), (0.2, 1.5, 0.5), (-0.2, 1.5, 0.5), (0, 1.4, 0.9)])
    t = Thing().add(plastics(True), body(needles=0.35), d=1.15).add(plastics(False), body(needles=0.45)).add(tank(), left_out(stripe(plastic(OLIVE, scuff=0.5)), mud=0.15, top=0.5, dust=0.25), d=1.4); s, p = seat(); t.add(s, p, y=0.845, z=0.40, d=1.1)
    t.add(lathe([(0, 0), (0.040, 0), (0.042, 0.016), (0.034, 0.024), (0, 0.024)], 14), metal(0x3c3e40, wear=0.5), y=0.972, z=-0.24)
    for sx in (-1, 1): t.add(sheet(lambda u, v: (sx * (0.155 + 0.035 * np.sin(v * 2.6)), 0.60 + 0.24 * v, 0.10 + 0.52 * u), 6, 6, 0.008, 60), body(OLIVE2))
    rack(t, -1.03, -0.60, 0.875, 5); rack(t, 0.62, 1.09, 0.872, 5); t.put(frame()).put(front_end()).put(load()).put(tail()); q.add(t)
    q.add(bars(), *PIV, group='bars'); q.add(wheel(), 6, R, 0, group='wheel')
    l = Thing()
    for sx in (-1, 1): l.add(ball(0.070, 14, 0.30).placed(pitch=-90 + 6, grow=(1, 0.80, 1)), lens(), x=sx * 0.115, y=0.695, z=-1.103)
    q.add(l, group='lamp'); q.add(Thing().add(box(0.17, 0.062, 0.030, 0.008), lambda T: rgb(0x6a1410) * (0.7 + 0.4 * (np.mod(T.q[:, 0] / 0.012, 1) < 0.5))[:, None], y=0.665, z=1.098), group='tail')
    q.bake(out)
if __name__ == '__main__': build(sys.argv[1] if len(sys.argv) > 1 else None)
