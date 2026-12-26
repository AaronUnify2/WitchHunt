"""The Unlit Room (Dec 24; Aaron's idea and script; docs/MEDIA_PLAN.md): a chair and a lamp with no walls round them, and what drifts
through the lamplight as its host names it. Everything's its own group, turned about its own middle (PIVOTS), for src/render/unlitFilm.js to
move; the film lights it all from the lamp, so it's painted as bright as it is. y 0 is the floor; +z is the camera's side. The set itself
('tv') stands in the road in the game too."""
from pieces import *
from prints import *
import kit_people as kp

PIVOTS, INFO, SPOT = {}, {}, [0]
def grp(R, name, thing, at_=(0, 0, 0), yaw=0): PIVOTS[name] = [float(v) for v in at_]; R.add(thing, *at_, yaw, group=name)
def loose(R, name, thing): SPOT[0] += 1; grp(R, name, thing, (60 + 5 * SPOT[0], 0, 0))  # well away from the rest: nothing shades it but itself

# ---- the lamp and the chair -----------------------------------------------------------------------------------------------------------
LX, LZ, SHADE0, SHADE1, BULB = 0.14, -0.36, 1.46, 1.78, 1.52
def lamp_stand():
    t = Thing().add(lathe([(0, 0), (0.150, 0), (0.156, 0.012), (0.120, 0.030), (0.035, 0.042), (0.016, 0.075), (0.013, 0.60), (0.022, 0.62), (0.022, 0.65), (0.013, 0.67), (0.012, SHADE0 - 0.06), (0.020, SHADE0 - 0.05), (0.020, SHADE0), (0, SHADE0)], 20, 40), metal(0x9a8a5c, brushed=0.2), d=0.7)
    for k in range(3): a = k * 2.094; t.add(rod((0, SHADE1 - 0.03, 0), (0.158 * math.cos(a), SHADE1 - 0.015, 0.158 * math.sin(a)), 0.0025, 5), metal(0x8a7a52))
    return t
def shade():
    c = lambda T: rgb(0xe8dcc0) * (0.60 + 0.62 * np.exp(-((T.q[:, 1] - SHADE0 - 0.08) / 0.15) ** 2) + 0.03 * noise(T.q * [1, 0.2, 1], 120) - 0.10 * (np.mod(np.arctan2(T.q[:, 0], T.q[:, 2]) * 9 / math.pi, 1) < 0.05))[:, None]
    p = [(0.262, SHADE0), (0.160, SHADE1)]; s = lathe(p, 32); return Thing().add(s, c, d=1.0, glow=True).add(Shape(s.v, s.f[:, ::-1], -s.n), c, glow=True).add(ball(0.036, 12), lambda T: np.ones((len(T.q), 3)), y=BULB - 0.02, glow=True)
def chain():
    t = Thing().add(tube([(0, 0, 0), (0, -0.20, 0)], 0.0022, 5), lambda T: rgb(0xb0a274) * (0.7 + 0.5 * (np.mod(T.q[:, 1] / 0.008, 1) < 0.5))[:, None]); return t.add(ball(0.009, 10), metal(0xb0a274), y=-0.215)
def wing_chair():
    """Leather, high in the back, buttoned."""
    c = 0x5a4436; le = leather(c, 0.5); t = Thing(); W, D = 0.80, 0.80
    btn = lambda T: le(T) * (1 - 0.55 * step(0.020, 0.004, np.hypot(np.mod(T.q[:, 0] + 0.07 * (np.floor(T.q[:, 1] / 0.13) % 2) + 0.07, 0.14) - 0.07, np.mod(T.q[:, 1], 0.13) - 0.065)))[:, None]
    for sx in (-1, 1):
        for sz in (-1, 1): t.add(rod((sx * (W / 2 - 0.07), 0.15, sz * (D / 2 - 0.09)), (sx * (W / 2 - 0.05), 0, sz * (D / 2 - 0.06)), 0.022, 8, 0.013), wood(DARKWOOD, 1))
        t.add(cut([(-D / 2 + 0.02, 0), (D / 2 - 0.02, 0), (D / 2 - 0.02, 0.36), (D / 2 - 0.05, 0.41), (-0.02, 0.43), (-0.14, 0.52), (-0.20, 0.86), (-0.26, 0.93), (-D / 2 - 0.02, 0.93)][::1], 0.105, 0.035, 60).placed(yaw=-90), le, x=sx * (W / 2 - 0.055), y=0.14, d=0.8)
    t.add(box(W - 0.10, 0.17, D - 0.08, 0.02), le, y=0.13).add(pillow(W - 0.21, 0.17, D - 0.22, 0.28, 18, 8, lambda a, b: 0.03 * np.exp(-(a * a + b * b) * 1.6)), le, y=0.28, z=0.07)
    return t.add(pillow(W - 0.19, 0.74, 0.17, 0.34, 20, 12), btn, y=0.38, z=-D / 2 + 0.13, pitch=-9, d=0.9)
def boards(T):
    x, z = T.p[:, 0], T.p[:, 2]; n = np.floor(z / 0.12); s = np.mod(x + hashed(n) * 2.4, 2.4); c = rgb(0x5a4634) * (0.78 + 0.34 * hashed(n + 9 * np.floor((x + hashed(n) * 2.4) / 2.4)) + 0.22 * noise(T.p * [0.5, 1, 9], 10) + 0.10 * noise(T.p * [1, 1, 12], 34))[:, None]
    return c * (1 - 0.75 * step(0.006, 0.002, np.abs(np.mod(z, 0.12) - 0.06) * -1 + 0.06) - 0.6 * (s < 0.006))[:, None]

# ---- the coat: with nobody in it, then with somebody ------------------------------------------------------------------------------------
L_ = 1.08
def overcoat(full):
    """Long, dark, from the war or before it, its collar at y 0. full: it hangs as if somebody has it on."""
    wool = cloth(0x4a4c50, 'plain', nap=0.16); t = Thing(); f = float(full); sh = 0.205 + 0.018 * f
    def half(y): return np.interp(-y, [0.0, 0.03, 0.09, 0.22, 0.45, 0.62, L_], [0.055, 0.115 + 0.02 * f, sh, sh - 0.004 + 0.012 * f, 0.180 + 0.008 * f, 0.195 + 0.012 * f, 0.255 + 0.03 * f])
    def deep(y): return np.interp(-y, [0.0, 0.03, 0.09, 0.22, 0.45, 0.62, L_], [0.045, 0.055, 0.052 + 0.045 * f, 0.050 + 0.085 * f, 0.050 + 0.065 * f, 0.056 + 0.070 * f, 0.085 + 0.080 * f])
    def body(u, v):
        a = u * 2 * math.pi; y = -L_ * v; k = np.clip((v - 0.35) / 0.65, 0, 1); fold = 1 + (0.10 + 0.16 * (1 - f)) * k * np.sin(a * 6 + 1.0) + 0.06 * k * np.sin(a * 11 + 2); s, c = np.sin(a), np.cos(a); e = 0.78
        return np.sign(s) * np.abs(s) ** e * half(y) * (1 + 0.04 * k * np.sin(a * 5)), y + 0.012 * np.abs(c), np.sign(c) * np.abs(c) ** e * deep(y) * fold + 0.02 * f * np.exp(-((y + 0.2) / 0.12) ** 2) * (c > 0)
    def paint_(T):
        x, y, z = T.q.T; o = wool(T) * (1 + 0.14 * np.sin(x * 55 + 2 * noise(T.q, 5)) * step(-0.4, -0.9, y))[:, None]; fr = T.n[:, 2] > 0.1; w = 0.012 + 0.0 * x
        lap = fr & (y > -0.36) & (np.abs(x) < np.interp(-y, [0, 0.10, 0.20, 0.36], [0.05, 0.098, 0.090, 0.010])); edge = fr & (np.abs(np.abs(x) - np.interp(-y, [0, 0.10, 0.20, 0.36], [0.05, 0.098, 0.090, 0.010])) < 0.0045) & (y > -0.36); vee = fr & (y > -0.33) & (np.abs(x) < np.interp(-y, [0, 0.33], [0.034, 0.0]))
        o = np.where(lap[:, None], o * 0.78, o); o = np.where(edge[:, None], o * 0.42, o); o = np.where((fr & (np.abs(x - 0.012) < 0.0035) & (y < -0.34))[:, None], o * 0.4, o); o = np.where(vee[:, None], rgb(0x08080a), o)
        for k in range(3): o = np.where((fr & (np.hypot(x + 0.028, y + 0.42 + 0.14 * k) < 0.0135))[:, None], rgb(0x9a948a) * (0.7 + 0.5 * (np.hypot(x + 0.031, y + 0.417 + 0.14 * k) < 0.007))[:, None], o)
        for s in (-1, 1): p = fr & (np.abs(x - s * 0.125) < 0.066) & (np.abs(y + 0.60) < 0.026); o = np.where((p & ((np.abs(np.abs(x - s * 0.125) - 0.062) < 0.005) | (np.abs(np.abs(y + 0.60) - 0.022) < 0.004)))[:, None], o * 0.4, o)
        return o
    out_ = sheet(body, 56, 26); t.add(Shape(out_.v, out_.f[:, ::-1], -out_.n), paint_, d=1.2).add(sheet(lambda u, v: tuple(k * q for k, q in zip((0.96, 1, 0.94), body(u, v))), 40, 10), plain(0x0c0c0e))
    for s in (-1, 1):
        p = [(s * (sh - 0.070), -0.100, 0), (s * (sh + 0.035), -0.20, -0.006), (s * (sh + 0.05 + 0.02 * f), -0.40, -0.010 * f), (s * (sh + 0.045 + 0.01 * f), -0.55, 0.020 + 0.05 * f), (s * (sh + 0.035 - 0.01 * f), -0.70, 0.015 + 0.11 * f)]; r = np.array([0.052, 0.062, 0.058, 0.055, 0.056]) * (0.80 + 0.32 * f)
        q = curve(p, 13); t.add(tube(q, np.interp(np.linspace(0, 4, 13), range(5), r), 14, ends=False), lambda T: wool(T) * (1 + 0.10 * noise(T.q * [1, 2.4, 1], 16))[:, None], d=1.1); t.add(drum(0.050 * (0.80 + 0.32 * f), 0.003, 12), plain(0x08080a), x=q[-1][0], y=q[-1][1] + 0.006, z=q[-1][2])
    # The collar: turned down; turned up, with somebody in it, and dark inside.
    up = 0.085 if full else 0.055; col_ = lambda u, v: ((0.060 + 0.030 * v * (1 - 0.5 * f)) * np.sin(u * 2 * math.pi * 0.86 + math.pi * 0.14 + math.pi) * -1, up * (1 - v * (1.25 if full else 1.9)) * (0.75 + 0.25 * np.cos(u * 2 * math.pi)) - 0.01, -(0.052 + 0.03 * v) * np.cos((u - 0.5) * 2 * math.pi * 0.86) * -1 * -1 + 0.004)
    c = sheet(col_, 26, 4, 0.006); t.add(c, lambda T: wool(T) * 0.86); t.add(ball(0.052, 16, 0.55), plain(0x040405, 0.0), y=-0.035); return t
def hanger():
    t = Thing().add(tube(curve([(-0.185, -0.045, 0), (-0.10, -0.018, 0), (0, 0.022, 0), (0.10, -0.018, 0), (0.185, -0.045, 0)], 17), [0.011] * 17, 8), wood(0xa88a5c, 0, wear=0.3)); return t.add(tube(curve([(0, 0.02, 0), (0, 0.075, 0), (0.028, 0.10, 0), (0.030, 0.135, 0), (0, 0.155, 0), (-0.028, 0.135, 0)], 14), 0.0024, 6), metal(0xb0b0ac))

# ---- what else goes by --------------------------------------------------------------------------------------------------------------------
def porch():
    """A cabin's front as long as your arm: its deck, its roof on two posts, a door, a window with somebody up."""
    t = Thing(); w = 0.62; pine = wood(0x8a7256, 0, boards=0.035, gap=0.6); post = wood(0x9a8262, 1); lap = lambda T: rgb(0x75634c) * (1 - 0.45 * step(0.10, 0.0, np.mod(T.q[:, 1] / 0.026, 1)) + 0.10 * noise(T.q, 40))[:, None]
    t.add(box(w, 0.022, 0.30, 0.003), pine, y=0.055, z=0.06).add(box(w, 0.36, 0.05, 0.003), lap, y=0.077, z=-0.11, d=1.6); [t.add(box(0.03, 0.055, 0.03, 0.002), post, x=x, z=z) for x in (-0.28, 0, 0.28) for z in (-0.06, 0.18)]
    for x in (-0.285, 0.285): t.add(box(0.020, 0.30, 0.020, 0.002), post, x=x, y=0.077, z=0.18)
    shingle = lambda T: rgb(0x5c5046) * (0.75 + 0.4 * hashed(np.floor(T.q[:, 0] / 0.030 + 0.5 * (np.floor(T.q[:, 2] / 0.032) % 2)) * 3 + 11 * np.floor(T.q[:, 2] / 0.032)) - 0.3 * (np.mod(T.q[:, 2] / 0.032, 1) < 0.12))[:, None]
    t.add(box(w + 0.09, 0.010, 0.40, 0.002), shingle, y=0.405, z=0.055, pitch=14, d=1.4).add(box(w + 0.09, 0.010, 0.24, 0.002), shingle, y=0.462, z=-0.21, pitch=-16)
    for k in range(9): t.add(rod((-0.285 + 0.0335 * k * (1 if k < 9 else 1) + (0.0 if k < 5 else 0.302 - 0.0335), 0.079, 0.18), (-0.285 + 0.0335 * k + (0.0 if k < 5 else 0.302 - 0.0335), 0.175, 0.18), 0.0032, 5), post)
    for a, b in ((-0.285, -0.145), (0.150, 0.285)): t.add(box(b - a, 0.012, 0.014, 0.002), post, x=(a + b) / 2, y=0.172, z=0.18)
    for i in range(2): t.add(box(0.24, 0.018, 0.06, 0.002), pine, y=0.018 * i + 0.002, z=0.29 - 0.05 * i)
    t.add(box(0.115, 0.24, 0.010, 0.002), wood(0x4a3426, 1, boards=0.03), x=-0.035, y=0.079, z=-0.083).add(ball(0.005, 8), metal(0xb09a60), x=0.010, y=0.18, z=-0.075); [t.add(box(0.010, 0.262, 0.012, 0.001), post, x=x, y=0.078, z=-0.082) for x in (-0.098, 0.028)]; t.add(box(0.136, 0.012, 0.012, 0.001), post, x=-0.035, y=0.328, z=-0.082)
    for x in (0.105, 0.245): t.add(box(0.009, 0.135, 0.011, 0.001), post, x=x, y=0.17, z=-0.082)
    for y in (0.166, 0.300): t.add(box(0.150, 0.009, 0.011, 0.001), post, x=0.175, y=y, z=-0.082)
    return t
def porch_light():
    t = Thing().add(panel(0.132, 0.126), lambda T: rgb(0xffd890) * (0.72 + 0.5 * np.exp(-((T.q[:, 0] + 0.02) ** 2 + (T.q[:, 1] + 0.01) ** 2) / 0.0022) - 0.55 * ((np.abs(T.q[:, 0]) < 0.003) | (np.abs(T.q[:, 1]) < 0.003)) - 0.35 * step(0.045, 0.060, np.abs(T.q[:, 0])))[:, None], x=0.175, y=0.235, z=-0.0835, glow=True)
    return t.add(ball(0.011, 10, 1.3), lambda T: np.ones((len(T.q), 3)) * [1, 0.92, 0.7], x=-0.13, y=0.285, z=-0.066, glow=True)
def rocker():
    """A rocking chair to go on it, on its rockers' middle; facing out and a little in."""
    t = Thing(); w = wood(0xa88c64, 1); h = 0.0035
    for s in (-1, 1):
        x = s * 0.036; t.add(tube([(x, 0.0035 + 0.42 * z * z, z) for z in np.linspace(-0.085, 0.075, 9)], h, 6), w); t.add(rod((x, 0.006, 0.038), (x, 0.088, 0.034), h, 6), w).add(rod((x, 0.006, -0.036), (x, 0.165, -0.058), h, 6), w).add(rod((x, 0.086, 0.044), (x, 0.088, -0.044), h, 6), w)
    t.add(box(0.080, 0.006, 0.078, 0.002), w, y=0.052); [t.add(box(0.078, 0.011, 0.004, 0.001), w, y=y, z=-0.036 - 0.17 * (y - 0.05)) for y in (0.085, 0.108, 0.131, 0.154)]; return t
def sticks():
    """A bundle tied with cord: arms, legs, and no face."""
    t = Thing(); r = np.random.default_rng(12); bk = lambda T: rgb(0x7a6248) * (0.75 + 0.4 * noise(T.q * [1, 0.2, 1], 70) + 0.2 * hashed(T.seed))[:, None]
    def twig(a, b, rad, bend=0.012, forks=True):
        a, b = np.array(a, float), np.array(b, float); q = curve([a, a * 0.66 + b * 0.34 + r.normal(0, bend, 3), a * 0.33 + b * 0.67 + r.normal(0, bend, 3), b], 10); t.add(tube(q, np.linspace(rad, rad * 0.45, 10), 6), bk)
        if forks:
            for k in (5, 7): d = (b - a) * r.uniform(0.10, 0.20) + r.normal(0, 0.022, 3); t.add(tube([q[k], q[k] + d], [rad * 0.5, rad * 0.2], 5), bk)
    for i in range(11): u = r.normal(0, 0.012, 2); twig((u[0], -0.03, u[1]), (r.normal(0, 0.022), 0.235 + r.uniform(0, 0.05), r.normal(0, 0.016)), r.uniform(0.0035, 0.0065))
    for s in (-1, 1):
        for i in range(5): twig((s * 0.006 + r.normal(0, 0.006), 0.02, r.normal(0, 0.008)), (s * r.uniform(0.075, 0.105), -0.27 - r.uniform(0, 0.04), r.normal(0, 0.014)), r.uniform(0.003, 0.0055))
        for i in range(4): twig((-s * 0.02, 0.150 + r.normal(0, 0.006), r.normal(0, 0.010)), (s * r.uniform(0.17, 0.22), 0.165 + r.uniform(-0.03, 0.05), r.normal(0, 0.012)), r.uniform(0.003, 0.005))
    cord = plain(0xc0b088, 0.2, 200)
    for y, rad, n in ((0.150, 0.030, 5), (0.010, 0.028, 5), (0.215, 0.024, 3)):
        for k in range(n): t.add(tube([(rad * math.cos(a), y + 0.0055 * (k - n / 2) + 0.003 * math.sin(a * 2 + k), rad * 0.85 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 15)], 0.0022, 5), cord)
    t.add(tube(curve([(0.028, 0.150, 0.012), (0.045, 0.11, 0.018), (0.040, 0.05, 0.020), (0.050, 0.00, 0.018)], 9), 0.0018, 5), cord); return t
def moth_body():
    t = Thing(); fur = lambda T: rgb(0xb0a48c) * (0.8 + 0.35 * noise(T.q * [1, 0.4, 1], 160) - 0.35 * (np.mod(T.q[:, 1] / 0.014, 1) < 0.25) * (T.q[:, 1] < -0.005))[:, None]
    t.add(lathe([(0, -0.085), (0.007, -0.078), (0.012, -0.045), (0.012, -0.012), (0.016, 0.008), (0.017, 0.028), (0.010, 0.044), (0, 0.048)], 14, 80), fur, d=2.4).add(ball(0.0095, 12), fur, y=0.042, z=0.003, d=2)
    for s in (-1, 1):
        t.add(ball(0.004, 8), plain(0x0a0808), x=s * 0.007, y=0.052, z=0.006); q = curve([(s * 0.004, 0.058, 0.004), (s * 0.022, 0.080, 0.008), (s * 0.046, 0.090, 0.010)], 9); t.add(tube(q, np.linspace(0.0016, 0.0006, 9), 5), plain(0xa08c68))
        for k in range(2, 9): [t.add(rod(q[k], q[k] + [s * 0.002, e * 0.010 * (1 - k / 11), 0.001], 0.0005, 4), plain(0xa08c68)) for e in (-1, 1)]
    return t
def moth_wing(s):
    """Its root at the origin: the fore and the hind wing together; a great pale eye on each."""
    F = [(0, 0.030), (0.045, 0.072), (0.100, 0.098), (0.150, 0.100), (0.158, 0.086), (0.140, 0.040), (0.118, 0.004), (0.062, -0.010), (0.0, -0.004)]; Hn = [(0.0, 0.006), (0.060, -0.004), (0.104, -0.020), (0.108, -0.055), (0.086, -0.088), (0.050, -0.096), (0.016, -0.070), (0, -0.030)]
    def paint_(T):
        x, y = np.abs(T.q[:, 0]), T.q[:, 1]; o = rgb(0x9a8a70) * (0.92 + 0.22 * noise(T.q, 30) + 0.14 * noise(T.q, 130))[:, None]; r = np.hypot(x, y * 1.05); band = np.abs(np.mod(r + 0.004 * noise(T.q, 40), 0.045) - 0.0225) < 0.0032; o = np.where(band[:, None], o * 0.45, o); o *= (1 - 0.5 * step(0.022, 0.0, np.minimum(x, 0.03)))[:, None]
        for (a, b, k) in ((0.094, 0.055, 1.0), (0.066, -0.048, 1.15)):
            q = np.hypot(x - a, y - b) / k; o = np.where((q < 0.0195)[:, None], rgb(0x1c1612), o); o = np.where((q < 0.0160)[:, None], rgb(0xe2d6b6), o); o = np.where((q < 0.0105)[:, None], rgb(0x14100e), o); o = np.where((np.hypot(x - a + 0.003, y - b - 0.004) < 0.0030)[:, None], rgb(0xf4f0e0), o)
        return np.where((np.mod(np.arctan2(y, x + 0.01) * 15, 1) < 0.07)[:, None], o * 0.72, o)
    m = lambda p: [(s * x, y) for x, y in p]; sm = lambda p: [tuple(v[:2]) for v in curve([(*q, 0) for q in p] + [(*p[0], 0)], 40)[:-1]]
    return Thing().add(cut(m(sm(Hn)), 0.0016), paint_, z=-0.0014, d=2.6).add(cut(m(sm(F)), 0.0016), paint_, z=0.0012, d=2.6)
def felt_hat(c, band, rim, tall, dents, curl=0.0, r0=0.083):
    """The brim's plane is y 0; its crown's an oval, longer to the front (+z)."""
    fe = lambda T: rgb(c) * (0.94 + 0.10 * noise(T.q, 90) + 0.06 * noise(T.q, 300))[:, None]; oval = np.array([0.92, 1, 1.10])
    def crown(u, v):
        a = u * 2 * math.pi; k = np.clip(v / 0.72, 0, 1); top = np.clip((v - 0.72) / 0.28, 0, 1); r = r0 * (1 - 0.13 * k ** 1.5) * np.cos(top * math.pi / 2) ** 0.8; y = tall * (k * 0.86 + 0.14 * np.sin(top * math.pi / 2))
        if dents == 4: r = r * (1 - 0.30 * k * (1 - 0.35 * top) * np.clip(np.cos(4 * a + math.pi), 0, 1) ** 1.4 * step(0.15, 0.80, k)); y = y + 0.16 * tall * top
        else: y = y - tall * 0.26 * top * np.exp(-(np.sin(a) * r / 0.026) ** 2); r = r * (1 - 0.20 * step(0.4, 1.0, k) * np.exp(-((np.abs(np.mod(a + math.pi, 2 * math.pi) - math.pi) - 0.55) / 0.30) ** 2))
        return np.sin(a) * r * oval[0], y, np.cos(a) * r * oval[2]
    def brim(u, v): a = u * 2 * math.pi; r = r0 * 0.985 + rim * v; return np.sin(a) * r * oval[0] * (1 - 0.10 * curl * v), curl * 0.048 * v ** 2 * np.abs(np.sin(a)) ** 2.2 - 0.004 * v * (1 - curl) - curl * 0.010 * v * np.abs(np.cos(a)) ** 3, np.cos(a) * r * oval[2]
    s = sheet(crown, 48, 16); t = Thing().add(s, fe, d=1.4); b = sheet(brim, 48, 6, 0.0035)
    if np.average(b.n[:, 1][:49 * 7]) < 0: b = Shape(b.v, b.f, b.n)
    t.add(b, fe, d=1.2); ring_ = sheet(lambda u, v: tuple(1.02 * q if i != 1 else 0.002 + 0.022 * v for i, q in enumerate(crown(u, v * 0.16))), 48, 1); return t.add(ring_, leather(band), d=1.4).add(ball(0.0045, 8), metal(0xc0a860), x=r0 * 0.94 * oval[0] + 0.001, y=0.009, z=0.0) if dents == 4 else t.add(ring_, plain(band))
def antlers():
    t = Thing(); bone = lambda T: rgb(0xa89472) * (0.82 + 0.25 * noise(T.q * [1, 0.3, 1], 60) - 0.30 * step(0.10, 0.0, T.q[:, 1]))[:, None]
    for s in (-1, 1):
        m = curve([(s * 0.022, 0, 0), (s * 0.055, 0.075, -0.045), (s * 0.150, 0.150, -0.075), (s * 0.225, 0.260, -0.040), (s * 0.235, 0.390, 0.030), (s * 0.185, 0.500, 0.075)], 26); t.add(tube(m, np.linspace(0.0155, 0.004, 26), 9), bone, d=1.2); t.add(drum(0.021, 0.012, 12), bone, x=s * 0.022, y=-0.004)
        for k, d in ((3, (0.030, 0.105, 0.115)), (9, (0.010, 0.150, 0.060)), (14, (-0.050, 0.165, 0.045)), (19, (-0.075, 0.105, 0.040))): e = m[k] + np.array([s * d[0], d[1], d[2]]); mid = (m[k] + e) / 2 + [s * 0.012, -0.012, 0.012]; t.add(tube(curve([m[k], mid, e], 9), np.linspace(0.0105, 0.002, 9), 8), bone)
    return t.add(pillow(0.095, 0.040, 0.080, 0.8, 12, 6), bone, y=-0.030, z=-0.010)
def stairs():
    """Seven steps with a rail, and nothing at the top."""
    t = Thing(); w = wood(0x9a8260, 0, wear=0.7); up_ = wood(0x8a7252, 1); n = 7; g, h = 0.085, 0.062
    for i in range(n): t.add(box(0.36, 0.014, g + 0.018, 0.003), w, y=h * (i + 1) - 0.014, z=-g * i, d=1.2).add(box(0.33, h - 0.014, 0.008, 0.001), wood(0x5a4a38, 0), y=h * i, z=-g * i + g / 2 - 0.004)
    for s in (-1, 1):
        t.add(cut([(g * 0.5, 0), (g * 0.5, h * 0.6), (-g * (n - 0.5), h * (n + 0.05)), (-g * (n - 0.5), h * (n - 1.6)), (-g * 0.9, 0)], 0.014, 0.002).placed(yaw=-90 if s else 90), up_, x=s * 0.176)
        if s > 0: [t.add(rod((s * 0.168, h * (i + 1), -g * i), (s * 0.168, h * (i + 1) + 0.17, -g * i), 0.0045, 6), up_) for i in range(n)]; t.add(tube([(s * 0.168, h + 0.17, 0.03), (s * 0.168, h * n + 0.176, -g * (n - 1) - 0.03)], 0.009, 8), up_); t.add(box(0.030, 0.26, 0.030, 0.003), up_, x=s * 0.168, y=h * 0.8, z=0.012).add(ball(0.020, 12), up_, x=s * 0.168, y=h * 0.8 + 0.255, z=0.012)
    return t

# ---- a sandwich (Dec 26, Aaron: "a sandwich that has googly eyes ... weird things that exist in the potential realm") ---------------------------
EYES = dict(x=0.078, y=0.190, z=0.104, r=0.060, tilt=-24)  # where its eyes are (each side), how big, how far they're tipped back
def sandwich():
    """White bread, ham, a slice of cheese hanging out of it, lettuce; made with care by nobody. It faces +z. Its pupils are their own (pupil)."""
    t = Thing(); r = np.random.default_rng(4); loaf = [tuple(v[:2]) for v in curve([(x, y, 0) for x, y in [(-0.150, 0.150), (0, 0.158), (0.150, 0.150), (0.160, 0.0), (0.152, -0.085), (0.178, -0.120), (0.150, -0.165), (0.0, -0.176), (-0.150, -0.165), (-0.178, -0.120), (-0.152, -0.085), (-0.160, 0.0), (-0.150, 0.150)]], 60)[:-1]]
    def bread(T):
        x, y = T.q[:, 0], T.q[:, 1]; edge = np.abs(T.n[:, 2]) < 0.75; holes = noise(T.q, 55) > 0.72; tiny = noise(T.q, 130) > 0.74
        o = rgb(0xe6d8b4) * (0.94 + 0.12 * noise(T.q, 16))[:, None]; o = np.where(holes[:, None], o * 0.80, o); o = np.where(tiny[:, None], o * 0.88, o); return np.where(edge[:, None], rgb(0x7c5024) * (0.80 + 0.35 * noise(T.q * [1, 1, 3], 40))[:, None], o)
    slice_ = lambda y, turn, tip=0: t.add(cut(loaf, 0.044, 0.010).placed(pitch=90), lambda T: bread(T), y=y + 0.022, yaw=turn, pitch=tip, d=1.3)
    slice_(0.0, 3); slice_(0.108, -2, -3)
    # Lettuce: a frill all round, up and down.
    def frill(k, y, out):
        def f(u, v):
            a = u * 2 * math.pi; q = 0.8 + v * 0.2; w = np.sin(a * 17 + k) * 0.5 + np.sin(a * 29 + 2 * k) * 0.35; c, s_ = np.cos(a), np.sin(a); m = 1 / np.maximum(np.abs(c) ** 4 + np.abs(s_) ** 4, 1e-6) ** 0.25; rr = (0.150 + out * v * (1 + 0.35 * np.sin(a * 5 + k))) * m * q / (0.8 + v * 0.2); return c * rr, y + v * v * (0.013 * w - 0.006), s_ * rr * 0.97
        return sheet(f, 150, 5, 0.002)
    for k, y, o in ((0.0, 0.053, 0.030), (2.1, 0.060, 0.024)): t.add(frill(k, y, o), lambda T: rgb(0x5e8a34) * (0.70 + 0.7 * noise(T.q, 26) + 0.5 * (np.hypot(T.q[:, 0], T.q[:, 2]) > 0.172))[:, None], d=1.2)
    # Ham, folded over on itself; cheese, square, a corner of it down the front.
    for i in range(3): t.add(sheet(lambda u, v, i=i: ((u - 0.5) * (0.325 + 0.01 * i), 0.071 + 0.006 * i + 0.006 * np.sin(u * 14 + i * 2) * v ** 2, -0.13 + v * (0.292 + 0.004 * i)), 30, 8, 0.0035), lambda T: rgb(0xc4766c) * (0.85 + 0.3 * noise(T.q, 22))[:, None], d=1.1)
    def ch(u, v):
        a, b = (u - 0.5) * 0.262, (v - 0.5) * 0.262; x, z = (a - b) * 0.7071, (a + b) * 0.7071 + 0.012; over = np.maximum(0, z - 0.150); return x, 0.096 + 0.002 * np.sin(x * 40) - 1.25 * over ** 1.15 * 1.4, z - 0.55 * over
    t.add(sheet(ch, 20, 20, 0.005), lambda T: rgb(0xf0c23e) * (0.96 + 0.06 * noise(T.q, 30))[:, None], d=1.2)
    # Its eyes, stuck on.
    for s_ in (-1, 1): t.add(lathe([(0, 0), (EYES['r'], 0), (EYES['r'] * 1.03, 0.004), (EYES['r'] * 0.98, 0.010), (0, 0.012)], 30).placed(pitch=90 + EYES['tilt']), lambda T: np.ones((len(T.q), 3)) * 0.98, x=s_ * EYES['x'], y=EYES['y'], z=EYES['z'], d=1.6)
    return t
def pupil(): return Thing().add(lathe([(0, 0), (0.0300, 0), (0.0295, 0.003), (0, 0.0035)], 24).placed(pitch=90), plain(0x050505, 0), d=1.4)

# ---- the set ----------------------------------------------------------------------------------------------------------------------------------
SCR = (0.375, 0.285, -0.075, 0.475, 0.232)  # the picture: how wide, how tall, its middle x, y, z
def television(legs=True):
    """1958 or so: a walnut box on four legs (or none: the road's is on a cabinet), a round-cornered picture, two dials, its aerial up."""
    t = Thing(); wal = wood(0x6a4a30, 0, wear=0.25, grain=0.8); W, H_, D, Y = 0.62, 0.40, 0.42, 0.27; sw, sh_, sx, sy, sz = SCR
    for x in (-1, 1):
        for z in (-1, 1) if legs else (): t.add(rod((x * 0.24, Y + 0.01, z * 0.14), (x * 0.285, 0, z * 0.185), 0.016, 9, 0.009), wood(0x4a3020, 1)).add(drum(0.0105, 0.02, 9), metal(0xb09a5c), x=x * 0.283, z=z * 0.183)
    t.add(box(W, H_, D, 0.018), wal, y=Y, d=1.1)
    def bezel(T):
        x, y = T.q[:, 0], T.q[:, 1]; o = rgb(0xb8ae94) * (0.96 + 0.05 * noise(T.q, 90))[:, None]; q = np.maximum(np.abs(np.column_stack([x - sx, y - (sy - Y - H_ / 2)])) - [sw / 2 - 0.045, sh_ / 2 - 0.045], 0); d = np.hypot(q[:, 0], q[:, 1]) - 0.045; o = np.where((d < 0.013)[:, None], rgb(0x1a1814), o); o = np.where((d < 0.0)[:, None], rgb(0x23282a), o)
        gr = (x > sx + sw / 2 + 0.030) & (y < -0.02); return np.where(gr[:, None], rgb(0x7a6a4c) * (0.55 + 0.6 * (np.mod((x + y) / 0.008, 1) < 0.5) * (np.mod((x - y) / 0.008, 1) < 0.5))[:, None], o)
    t.add(panel(W - 0.05, H_ - 0.05), bezel, y=Y + H_ / 2, z=D / 2 + 0.002, d=2.0)
    for a, b, w, h in ((0, 1, W - 0.036, 0.016), (0, -1, W - 0.036, 0.016), (1, 0, 0.016, H_ - 0.036), (-1, 0, 0.016, H_ - 0.036)): t.add(box(w, h, 0.014, 0.004), metal(0xb09a5c, brushed=0.2), x=a * (W / 2 - 0.024), y=Y + H_ / 2 + b * (H_ / 2 - 0.024) - h / 2, z=D / 2 + 0.004)
    for y, r in ((0.605, 0.030), (0.530, 0.022)): t.add(lathe([(0, 0), (r, 0), (r * 1.02, 0.006), (r * 0.80, 0.020), (0, 0.021)], 20).placed(pitch=90), plain(0x2a2622, 0.05), x=0.207, y=y, z=D / 2 + 0.003, d=2).add(box(0.005, r * 1.3, 0.006, 0.001), metal(0xc8b478), x=0.207, y=y - r * 0.2, z=D / 2 + 0.024)
    t.add(box(0.13, 0.022, 0.07, 0.008), plain(0x1c1a18), y=Y + H_, z=-0.05); [t.add(rod((s * 0.02, Y + H_ + 0.015, -0.05), (s * 0.23, Y + H_ + 0.46, -0.08), 0.0030, 6, 0.0016), metal(0xb4b4b0)).add(ball(0.0045, 8), metal(0xb4b4b0), x=s * 0.23, y=Y + H_ + 0.455, z=-0.08) for s in (-1, 1)]
    return t
def bulge(w, h, out=0.012):
    """The glass, a rounded corner to each side of it, a little proud in the middle."""
    def f(u, v):
        a, b = 2 * u - 1, 2 * v - 1; x, y = a * np.sqrt(1 - 0.16 * b * b * np.abs(b)), b * np.sqrt(1 - 0.16 * a * a * np.abs(a)); return x * w / 2, y * h / 2, out * (1 - 0.5 * a * a - 0.5 * b * b)
    s = sheet(f, 16, 12); return s if s.n[:, 2].mean() > 0 else Shape(s.v, s.f[:, ::-1], -s.n)
def screen_picture():
    p = os.path.join(HERE, 'art', 'unlit_road.png'); return Image.open(p).convert('RGB') if os.path.exists(p) else img(np.random.default_rng(1).random((96, 128, 3)) * 0.5)
def picture_():
    w, h = SCR[0], SCR[1]; q = picture(screen_picture(), w, h, old=0); return Thing().add(bulge(w, h), lambda T: q(T) * (1 - 0.55 * step(0.80, 1.02, np.hypot(T.q[:, 0] / (w / 2), T.q[:, 1] / (h / 2)) / 1.25))[:, None], d=3.4, glow=True)
def flex():
    """Its cord, plugged into nothing (the game's; the film's set has none)."""
    q = curve([(0.16, 0.36, -0.215), (0.20, 0.10, -0.30), (0.26, 0.008, -0.42), (0.52, 0.006, -0.62), (0.88, 0.006, -0.50), (1.12, 0.006, -0.72)], 40); return Thing().add(tube(q, 0.0042, 6), plain(0x2a2420)).add(box(0.030, 0.022, 0.042, 0.005), plain(0x1c1814), x=1.13, z=-0.745, yaw=20).add(rod((1.128, 0.012, -0.765), (1.122, 0.012, -0.785), 0.002, 4), metal(0xb0a070)).add(rod((1.144, 0.012, -0.759), (1.138, 0.012, -0.779), 0.002, 4), metal(0xb0a070))

THINGS = dict(coat=lambda: overcoat(0), hanger=hanger, coatOn=lambda: overcoat(1), porch=porch, porchLit=porch_light, rocker=rocker, sticks=sticks, moth=moth_body, wingL=lambda: moth_wing(1), wingR=lambda: moth_wing(-1),
    cowboy=lambda: felt_hat(0x8a6a44, 0x3a2618, 0.055, 0.115, 2, 1.0), ranger=lambda: felt_hat(0x9a8458, 0x3a2418, 0.088, 0.128, 4), antlers=antlers, stairs=stairs, sandwich=sandwich, pupil=pupil, tv=television, screen=picture_, flex=flex)
if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'look':
        from look import sheet_; want = sys.argv[3].split(',') if len(sys.argv) > 3 else None; sheet_(sys.argv[2], [(n, (f(), dict(yaw=14, pitch=8))) for n, f in {**THINGS, 'chair': wing_chair, 'lamp': lambda: lamp_stand().put(shade())}.items() if not want or n in want], 3 if want else 6, 300); sys.exit()
    R = Room('unlit', 2048, eyes((-1.5, 1.5, 0.8, 4.6), step=0.8, heights=(0.9, 1.4)), {'pivots': PIVOTS, 'ghosts': tuple(THINGS)})
    R.one(flat(-4, 4, -4, 3.6, 0), boards, d=0.42); R.add(wing_chair(), -0.62, 0, 0, 8); R.add(lamp_stand(), LX, 0, LZ); grp(R, 'shade', shade(), (LX, 0, LZ)); grp(R, 'chain', chain(), (LX - 0.05, SHADE0 + 0.02, LZ + 0.06))
    for n, f in THINGS.items(): loose(R, n, f())
    R.info.update(lamp=[LX, BULB, LZ], screen=list(SCR), chair=[-0.62, 8], eyes=EYES); R.bake(None, ao=0.62, reach=0.5)
