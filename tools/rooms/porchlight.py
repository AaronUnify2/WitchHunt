"""Captain Porchlight's stage (Dec 24; Aaron's idea; docs/MEDIA_PLAN.md): the porch, the puppets, the ten big teeth. A
children's show about brushing your teeth. y 0 is the top of the rail the puppets stand behind; +z is the camera's side.
Every puppet's felt with buttons for eyes and a rod to each hand, but for the smallest one, which is neither.

What moves is a group of its own, turned about its place in PIVOTS (src/render/porchlightFilm.js puts them together).
"""
from pieces import *
import kit_people as kp

V = lambda *a: np.array(a, float)
E, C, S_, X_ = kp.ell, kp.cap, kp.smin, kp.smax
YELLOW, NAVY, GOLD, WHITE, INK, MOUTHRED, TONGUE = 0xe0a024, 0x1f2f5c, 0xd09a30, 0xdcd6c4, 0x14141a, 0x5a1418, 0xc8606a
PIVOTS = {}

def felt(c, fuzz=0.10, seam=None, seamc=0.62):
    """seam: the axis whose zero has a line of stitches down it."""
    c = col(c)
    def f(T):
        o = c * (1 + fuzz * noise(T.q + T.seed, 210) + 0.07 * noise(T.q + T.seed, 60) + 0.10 * fbm(T.q + T.seed, 7))[:, None]
        if seam is not None: near = step(0.0042, 0.0014, np.abs(T.q[:, seam])); o = o * (1 - (1 - seamc) * near * (0.55 + 0.45 * (np.mod(T.q[:, 1] * 95, 1) < 0.6)))[:, None]
        return o
    return f
def yarn(c, along=1, fine=150, deep=0.30):
    c = col(c)
    def f(T):
        w = T.q + 0.010 * np.column_stack([noise(T.q + 3, 26), noise(T.q + 5, 26), noise(T.q + 9, 26)]); a = [i for i in range(3) if i != along]
        return c * (1 - deep * (0.5 + 0.5 * np.sin(w[:, a[0]] * fine * 2 + w[:, a[1]] * fine * 1.3 + 2 * noise(T.q, 40))) + 0.08 * noise(T.q, 120))[:, None]
    return f
def solid(fn, lo, hi, cell=0.006, tris=1400): return sculpt(lambda P: fn(np.asarray(P, float)), lo, hi, cell, tris)

def split(head, y, tilt=0.0, z0=0.0, gap=0.002, back=-0.06):
    """A head cut along its mouth: what's over it and the jaw. tilt: how much the mouth drops for each metre forward."""
    m = lambda P: P[:, 1] - (y - tilt * (P[:, 2] - z0))
    up = lambda P: X_(head(P), np.minimum(gap - m(P), P[:, 2] - back), 0.003)  # (behind the hinge it's all head)
    low = lambda P: X_(X_(head(P) + 0.0015, m(P) + gap, 0.003), back - P[:, 2], 0.003)
    return up, low
def mouthed(skin, y, tilt=0.0, z0=0.0, inside=MOUTHRED, back=-0.06, tongue=None):
    """The felt it's covered in, and the red it's lined with where it's cut."""
    i = felt(inside, 0.08)
    def f(T):
        flat_ = (np.abs(T.q[:, 1] - (y - tilt * (T.q[:, 2] - z0))) < 0.007) & (np.abs(T.n[:, 1]) > 0.55) & (T.q[:, 2] > back - 0.004); o = np.where(flat_[:, None], i(T), skin(T))
        if tongue is not None: t = flat_ & (T.n[:, 1] > 0.5) & (np.hypot(T.q[:, 0] / tongue[0], (T.q[:, 2] - tongue[1]) / tongue[2]) < 1); o = np.where(t[:, None], felt(TONGUE, 0.08)(T), o)
        return o
    return f
def button(r=0.021, c=INK):
    """A coat button, sewn on."""
    def p(T):
        o = np.broadcast_to(col(c), (len(T.q), 3)) * (1 + 0.6 * step(0.0035, 0.001, np.abs(np.hypot(T.q[:, 0], T.q[:, 2]) - r * 0.78)))[:, None]; h = np.minimum.reduce([np.hypot(T.q[:, 0] - a * r * 0.26, T.q[:, 2] - b * r * 0.26) for a in (-1, 1) for b in (-1, 1)])
        o = np.where(((np.minimum(np.abs(T.q[:, 0] - T.q[:, 2]), np.abs(T.q[:, 0] + T.q[:, 2])) < r * 0.075) & (np.hypot(T.q[:, 0], T.q[:, 2]) < r * 0.36))[:, None], col(0x8a8478), o); return np.where((h < r * 0.12)[:, None], 0.02, o)
    return Thing().add(lathe([(0, 0), (r * 0.94, 0), (r, r * 0.16), (r * 0.96, r * 0.34), (r * 0.80, r * 0.36), (r * 0.72, r * 0.24), (0, r * 0.24)], 18, 50), p, pitch=90, d=2.2)
def eye(w=0.030, h=0.038, r=0.019, white=WHITE, drop=0.0):
    """A felt oval with a button on it."""
    t = Thing(); a = np.linspace(0, 2 * math.pi, 26, endpoint=False); t.add(cut(np.column_stack([np.cos(a) * w, np.sin(a) * h]), 0.006, 0.002, 60), felt(white, 0.06), d=1.8); return t.put(button(r), y=drop, z=0.004)
def mitt(c, s=1):
    """A hand: a thumb and three fingers, half closed, its wrist at the origin, reaching up +y; s: which side its thumb's on."""
    def f(P):
        q = P * [s, 1, 1]; d = E(q, V(0, 0.034, 0), V(0.027, 0.032, 0.017))
        for i, x in enumerate((-0.016, 0.001, 0.018)): d = S_(d, C(q, V(x, 0.050, 0.002), V(x * 1.35, 0.078 - 0.006 * abs(i - 1), 0.016), 0.0095, 0.0088), 0.005)
        return S_(d, C(q, V(0.022, 0.026, 0.004), V(0.042, 0.046, 0.020), 0.0098, 0.0088), 0.007)
    return Thing().add(solid(f, (-0.06, -0.01, -0.04), (0.06, 0.10, 0.05), 0.0042, 420), felt(c), d=1.5)
def sleeve(a, b, r0, r1, c, cuff=None, cuffc=None, n=9, kind=None):
    a, b = V(*a), V(*b); t = Thing(); pts = [a + (b - a) * u for u in np.linspace(0, 1, n)]; rr = [r0 + (r1 - r0) * u + 0.0016 * math.sin(u * 19) for u in np.linspace(0, 1, n)]; t.add(tube(pts, rr, 12), kind or felt(c), d=1.2)
    t.add(ball(r0 * 1.02, 10), kind or felt(c), *(a - [0, r0 * 1.02, 0]))
    if cuff: k = b - a; k /= np.linalg.norm(k); t.add(tube([b - k * 0.020, b - k * 0.018, b + k * 0.004, b + k * 0.006], [r1 * 0.9, r1 + 0.006, r1 + 0.006, r1 * 0.8], 14), felt(cuffc), d=1.3)
    return t
def aimed(thing, frm, to, roll=0):
    """thing (reaching up +y from the origin) put at frm and turned to reach toward `to`."""
    d = V(*to) - V(*frm); d /= np.linalg.norm(d); yaw = math.degrees(math.atan2(d[0], d[2])); pitch = math.degrees(math.acos(np.clip(d[1], -1, 1))); out = Thing()
    for p in thing.parts: q = p.shape.placed(yaw=roll); out.parts.append(Part(q.placed(*frm, yaw=yaw, pitch=pitch), p.paint, p.d, p.glow))
    return out
def group(R, name, thing, pivot, at_=(0, 0, 0)): PIVOTS[name] = [round(float(p + q), 4) for p, q in zip(pivot, at_)]; R.add(thing, *at_, group=name)

# ---- the Captain --------------------------------------------------------------------------------------------------------------

MY = 0.352  # his mouth's height
def cap_head(P):
    m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.412, 0), V(0.118, 0.122, 0.112)), E(P, V(0, 0.352, 0.010), V(0.126, 0.080, 0.112)), 0.05); d = S_(d, E(m, V(0.070, 0.372, 0.070), V(0.042, 0.036, 0.036)), 0.03)
    return S_(d, E(m, V(0.126, 0.400, -0.006), V(0.018, 0.032, 0.022)), 0.010)
def captain():
    g = {}; up, low = split(cap_head, MY, 0.10); skin = felt(YELLOW, seam=0); h = Thing(); TON = (0.050, 0.045, 0.050)
    h.add(solid(up, (-0.17, 0.24, -0.15), (0.17, 0.56, 0.16), 0.0062, 2600), mouthed(skin, MY, 0.10), d=1.3)
    for s in (-1, 1): h.put(eye(0.027, 0.034, 0.018), s * 0.043, 0.436, 0.1035, s * 14, -12)
    h.add(ball(0.031, 16), felt(0xc65a22), y=0.366, z=0.122, d=1.4)
    # A moustache like a cloud, whiskers, eyebrows: white yarn.
    def tash(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = kp.chain(m, [V(0.010, 0.366, 0.118), V(0.052, 0.358, 0.122), V(0.098, 0.362, 0.098), V(0.130, 0.384, 0.074)], [0.021, 0.027, 0.020, 0.007], 0.010); return d + 0.0030 * np.sin(m[:, 1] * 420 + m[:, 0] * 160)
    h.add(solid(tash, (-0.16, 0.31, 0.04), (0.16, 0.41, 0.17), 0.0040, 1900), yarn(WHITE, 0, 190, 0.22), d=1.5)
    def fluff(P):
        m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(kp.chain(m, [V(0.112, 0.446, 0.026), V(0.124, 0.396, 0.040), V(0.118, 0.345, 0.044)], [0.016, 0.022, 0.020], 0.01), kp.chain(m, [V(0.022, 0.486, 0.106), V(0.048, 0.494, 0.098), V(0.072, 0.482, 0.084)], [0.009, 0.012, 0.007], 0.008), 0.003)
        return d + 0.0026 * np.sin(m[:, 1] * 330 + m[:, 2] * 260)
    h.add(solid(fluff, (-0.16, 0.30, -0.02), (0.16, 0.53, 0.14), 0.0044, 1700), yarn(WHITE, 1, 170, 0.22), d=1.3)
    # His cap, tipped back a little; what's in front of it's the lamp.
    k = Thing(); k.add(lathe([(0, 0.002), (0.112, 0.0), (0.114, 0.044), (0.150, 0.074), (0.146, 0.092), (0.075, 0.104), (0, 0.106)], 28, 50), felt(NAVY)); k.add(lathe([(0.1145, 0.006), (0.118, 0.008), (0.119, 0.034), (0.1155, 0.036)], 28, 60), felt(GOLD, 0.05)); k.add(tube([(0.149 * math.sin(a), 0.080, 0.149 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 30, endpoint=False)], 0.0045, 6, closed=True), felt(GOLD))
    peak = sheet(lambda u, v: (np.sin((u - 0.5) * 2.0) * (0.113 + 0.058 * v * np.cos((u - 0.5) * 2.6)), 0.006 - 0.022 * v ** 1.4, np.cos((u - 0.5) * 2.0) * (0.113 + 0.058 * v * np.cos((u - 0.5) * 2.6))), 18, 5, 0.006); k.add(peak, plain(0x15161c, 0.05))
    k.add(lathe([(0.0, 0), (0.017, 0), (0.017, 0.014), (0.012, 0.018), (0, 0.018)], 16, 40), metal(0xb08838, brushed=0.1), y=0.046, z=0.118, pitch=64); h.put(k, 0, 0.488, -0.006, 0, -7); g['capHead'] = h
    b = Thing(); b.add(lathe([(0.010, 0.0), (0.013, 0.006), (0.0215, 0.022), (0.0225, 0.032), (0.018, 0.045), (0.008, 0.053), (0, 0.054)], 18, 70), lambda T: np.broadcast_to(rgb(0xfff0c0), (len(T.q), 3)) * 0.98, pitch=64, d=1.2); bb = Thing().put(b, 0, 0.053, 0.132); g['capBulb'] = Thing().put(bb, 0, 0.488, -0.006, 0, -7)
    j = Thing(); j.add(solid(low, (-0.17, 0.24, -0.09), (0.17, 0.40, 0.16), 0.0060, 1500), mouthed(skin, MY, 0.10, tongue=TON), d=1.3); g['capJaw'] = j
    # A navy coat, two rows of brass buttons, gold on the shoulders, a high collar.
    def coat_(P): d = S_(E(P, V(0, 0.150, -0.005), V(0.118, 0.150, 0.080)), E(P, V(0, -0.02, 0.0), V(0.150, 0.150, 0.098)), 0.08); m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(d, C(m, V(0.0, 0.225, -0.005), V(0.112, 0.206, -0.005), 0.050, 0.042), 0.03); return X_(d, -(P[:, 1] + 0.13), 0.004)
    def cloth_(T): o = felt(NAVY)(T); x, y, z = T.q.T; edge = (np.abs(np.abs(x) - 0.012 - 0.10 * np.clip(y - 0.16, 0, 1)) < 0.0022) & (z > 0.02); return np.where(edge[:, None], col(NAVY) * 0.45, o)
    b = Thing(); b.add(solid(coat_, (-0.18, -0.14, -0.12), (0.18, 0.30, 0.12), 0.0066, 1900), cloth_, d=1.2); b.add(lathe([(0.078, 0.236), (0.082, 0.240), (0.070, 0.296), (0.064, 0.298), (0.064, 0.24)], 22, 60), felt(NAVY)); b.add(lathe([(0.0835, 0.236), (0.0865, 0.238), (0.085, 0.247), (0.0825, 0.247)], 22, 60), felt(GOLD))
    for i, y in enumerate((0.185, 0.135, 0.085, 0.035)):
        for s in (-1, 1): z = [z for z in np.linspace(0.14, 0.0, 141) if coat_(V([s * 0.047, y, z]).reshape(1, 3))[0] < 0][0]; b.add(ball(0.0115, 12, 0.7), metal(0xc89a3c, brushed=0.05), x=s * 0.047, y=y, z=z - 0.002, pitch=90, d=1.5)
    for s in (-1, 1):
        b.add(pillow(0.088, 0.020, 0.066, 0.7), felt(GOLD), x=s * 0.122, y=0.243, z=-0.005, roll=-s * 16)
        for i in range(9): a = -1.35 + i * 2.7 / 8; b.add(rod((0, 0, 0), (0, -0.036, 0), 0.0036, 5), yarn(GOLD, 1), x=s * (0.128 + 0.036 * math.cos(a)), y=0.243 - 0.012, z=-0.005 + 0.032 * math.sin(a), d=0.9)
    g['capBody'] = b
    piv = {'capHead': (0, 0.285, -0.01), 'capJaw': (0, MY + 0.004, -0.060), 'capBulb': (0, 0.285, -0.01), 'capBody': (0, 0.0, 0)}
    for s, n in ((-1, 'R'), (1, 'L')):
        sh, el, wr = V(s * 0.150, 0.214, -0.005), V(s * 0.226, 0.112, 0.024), V(s * 0.190, 0.176, 0.122); g['capArm' + n] = sleeve(sh, el, 0.037, 0.031, NAVY); f = sleeve(el, wr, 0.031, 0.029, NAVY, True, GOLD); f.put(aimed(mitt(YELLOW, -s), wr, wr + V(-s * 0.2, 0.9, 0.15), 90 * s)); g['capFore' + n] = f; piv['capArm' + n] = tuple(sh); piv['capFore' + n] = tuple(el)
    return g, piv
def brush():
    """As long as he is. Its handle's end at the origin, the bristles up at the top, to +z."""
    t = Thing(); red = plain(0xc22a24, 0.04); t.add(tube(curve([(0, 0, 0), (0, 0.16, 0.004), (0, 0.36, -0.004), (0, 0.47, 0.004), (0, 0.66, 0)], 24), [0.010 + 0.0075 * abs(math.cos(i / 23 * 4.4)) ** 2 for i in range(24)], 12), red, d=1.4)
    for i in range(7):
        for s in (-1, 0, 1): t.add(rod((0, 0, 0), (0, 0, 0.052), 0.0072, 7), lambda T, i=i: np.broadcast_to(col(0x3f7ac0 if i in (2, 3, 4) else 0xe4e2d6), (len(T.q), 3)) * (0.86 + 0.14 * noise(T.q * [1, 1, 0.1], 400))[:, None], x=s * 0.0115, y=0.535 + i * 0.0185, z=0.010, d=1.1)
    return t

# ---- who else he knows ----------------------------------------------------------------------------------------------------------

def teeth_row(n, w, h, d, r, z, y, up=False, bend=0.35, gone=()):
    """Felt teeth stood round a jaw's curve."""
    t = Thing()
    for i in range(n):
        if i in gone: continue
        a = (i - (n - 1) / 2) * w / r; t.add(pillow(w * 0.93, h, d, 0.55, 12, 6), felt(0xe6e0cc, 0.05), x=math.sin(a) * r, y=y - (h if not up else 0), z=z + math.cos(a) * r * bend, yaw=math.degrees(a) * bend, d=1.4)
    return t
DY = 0.225
def dog():
    FUR, PATCH, NOSE = 0x8a5a30, 0x5c3820, 0x1c1614; g = {}
    def head(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.300, -0.02), V(0.150, 0.125, 0.125)), E(P, V(0, 0.228, 0.095), V(0.150, 0.080, 0.110)), 0.05); return S_(d, E(m, V(0.082, 0.236, 0.140), V(0.060, 0.050, 0.055)), 0.03)
    def coat_(T): o = felt(FUR, 0.14)(T); return np.where((np.hypot((T.q[:, 0] - 0.062) / 0.055, (T.q[:, 1] - 0.345) / 0.062) < 1 + 0.12 * noise(T.q, 30))[:, None], felt(PATCH, 0.14)(T), o)
    up, low = split(head, DY, 0.0, back=-0.04); h = Thing(); h.add(solid(up, (-0.19, 0.12, -0.17), (0.19, 0.45, 0.23), 0.0076, 2300), mouthed(coat_, DY, back=-0.04), d=1.2)
    for s in (-1, 1): h.put(eye(0.026, 0.032, 0.020), s * 0.052, 0.352, 0.098, s * 8, -16)
    h.add(pillow(0.070, 0.044, 0.042, 0.8), felt(NOSE), y=0.268, z=0.196, d=1.4)
    for s in (-1, 1):
        ear = sheet(lambda u, v, s=s: (s * (0.128 + 0.060 * v ** 0.7 + 0.012 * np.sin(v * 5)), 0.392 - 0.21 * v + 0.02 * np.sin(v * 3), -0.02 + (u - 0.5) * (0.07 + 0.075 * np.sin(np.clip(v, 0, 1) * 2.6)) + 0.03 * v), 8, 12, 0.012); h.add(ear, felt(PATCH, 0.14))
    h.put(teeth_row(8, 0.034, 0.052, 0.026, 0.158, 0.052, DY + 0.004, bend=1.0)); g['dogHead'] = h
    j = Thing(); j.add(solid(low, (-0.19, 0.12, -0.08), (0.19, 0.30, 0.23), 0.0076, 1300), mouthed(coat_, DY, back=-0.04, tongue=(0.055, 0.085, 0.075)), d=1.2); j.put(teeth_row(8, 0.031, 0.036, 0.024, 0.148, 0.050, DY - 0.004, up=True, bend=1.0)); g['dogJaw'] = j
    def bod(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = E(P, V(0, 0.03, -0.05), V(0.130, 0.200, 0.100)); return X_(S_(d, C(m, V(0.105, 0.02, 0.01), V(0.115, 0.012, 0.115), 0.040, 0.042), 0.03), -(P[:, 1] + 0.12), 0.004)
    b = Thing(); b.add(solid(bod, (-0.19, -0.14, -0.17), (0.19, 0.25, 0.19), 0.0085, 1200), felt(FUR, 0.14)); b.add(lathe([(0.112, 0.140), (0.120, 0.142), (0.120, 0.166), (0.112, 0.168)], 22, 60), felt(0xb02a28), z=-0.03, pitch=12); g['dogBody'] = b
    return g, {'dogHead': (0, 0.16, -0.05), 'dogJaw': (0, DY, -0.04), 'dogBody': (0, 0, 0)}
def person_head(skin, wide=1.0, tall=1.0, chin=1.0):
    def head(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.400, 0), V(0.104 * wide, 0.118 * tall, 0.102)), E(P, V(0, 0.335, 0.012), V(0.090 * chin, 0.070, 0.090)), 0.05); return S_(d, E(m, V(0.104 * wide, 0.385, -0.002), V(0.014, 0.026, 0.018)), 0.008)
    return head
GY = 0.338
def grandma():
    SKIN, WOOL = 0xc79ac0, 0x6d8a66; g = {}; head = person_head(SKIN, 1.05, 0.94, 0.94); up, low = split(head, GY, 0.05); h = Thing(); h.add(solid(up, (-0.16, 0.22, -0.14), (0.16, 0.54, 0.15), 0.0066, 1900), mouthed(felt(SKIN, seam=0), GY, 0.05), d=1.2)
    def hair(P):
        m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = X_(E(P, V(0, 0.420, -0.014), V(0.124, 0.122, 0.118)), P[:, 2] - 0.066 - 0.55 * (P[:, 1] - 0.43), 0.010)
        return S_(d, E(P, V(0, 0.560, -0.030), V(0.058, 0.046, 0.054)), 0.008) + 0.0028 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 34 + P[:, 1] * 60)
    h.add(solid(hair, (-0.16, 0.26, -0.16), (0.16, 0.63, 0.12), 0.0064, 1700), yarn(0xaeaeb2, 1, 120, 0.3)); h.add(ball(0.020, 14), felt(0xb87aa8), y=0.362, z=0.104, d=1.4)
    for s in (-1, 1):
        h.put(eye(0.021, 0.024, 0.0150), s * 0.040, 0.414, 0.094, s * 12, -8); h.add(tube([(0.034 * math.cos(a), 0.034 * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, 22, endpoint=False)], 0.0032, 6, closed=True), plain(0x8a2440, 0.03), x=s * 0.041, y=0.411, z=0.113, yaw=s * 10); h.add(rod((s * 0.074, 0.412, 0.105), (s * 0.112, 0.405, 0.0), 0.0028, 5), plain(0x8a2440, 0.03))
    h.add(rod((-0.009, 0.414, 0.118), (0.009, 0.414, 0.118), 0.0028, 5), plain(0x8a2440, 0.03)); g['granHead'] = h
    j = Thing(); j.add(solid(low, (-0.16, 0.22, -0.09), (0.16, 0.38, 0.15), 0.0064, 1000), mouthed(felt(SKIN, seam=0), GY, 0.05, tongue=(0.040, 0.030, 0.045)), d=1.2); g['granJaw'] = j
    def bod(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.08, -0.01), V(0.150, 0.200, 0.095)), E(P, V(0, 0.225, 0), V(0.125, 0.060, 0.082)), 0.05); return X_(d, -(P[:, 1] + 0.12), 0.004)
    b = Thing(); b.add(solid(bod, (-0.18, -0.13, -0.13), (0.18, 0.31, 0.13), 0.0080, 1000), cloth(WOOL, 'knit', nap=0.14)); b.add(tube([(0.088 * math.sin(a), 0.268 + 0.006 * math.sin(a * 9), 0.088 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)], 0.013, 7, closed=True), felt(0xd8d2c4)); g['granBody'] = b
    # Her arm's up, and in her hand, her teeth.
    sh, el, wr = V(-0.140, 0.190, 0.0), V(-0.215, 0.085, 0.075), V(-0.170, 0.235, 0.160); a = sleeve(sh, el, 0.034, 0.029, WOOL, kind=cloth(WOOL, 'knit', nap=0.14)); a.put(sleeve(el, wr, 0.029, 0.026, WOOL, True, 0xd8d2c4, kind=cloth(WOOL, 'knit', nap=0.14))); a.put(aimed(mitt(SKIN, 1), wr, wr + V(0.05, 0.9, 0.05), 40)); g['granArm'] = a
    D = wr + V(0.006, 0.092, 0.040); gum = felt(0xc85868, 0.05)
    def plate_(sgn):
        t = Thing(); t.add(tube([(0.036 * math.sin(a), sgn * 0.0145, 0.036 * math.cos(a) - 0.018) for a in np.linspace(-1.5, 1.5, 14)], 0.0115, 8), gum, d=1.5)
        for i in range(8): a = -1.33 + i * 2.66 / 7; t.add(pillow(0.0132, 0.0135, 0.0095, 0.6, 8, 5), felt(0xece6d4, 0.03), x=0.0385 * math.sin(a), y=-0.0010 if sgn > 0 else -0.0125, z=0.0385 * math.cos(a) - 0.018, yaw=math.degrees(a), d=1.8)
        return t
    g['granTop'] = Thing().put(plate_(1), *D); g['granLow'] = Thing().put(plate_(-1), *D)
    return g, {'granHead': (0, 0.27, -0.01), 'granJaw': (0, GY, -0.06), 'granBody': (0, 0, 0), 'granArm': tuple(sh), 'granTop': tuple(D + V(0, 0, -0.02)), 'granLow': tuple(D + V(0, 0, -0.02))}
PY = 0.336
def dad():
    SKIN, HAIR, SHIRT = 0xd99a6c, 0x4a2c18, 0x5a86a8; g = {}; up, low = split(person_head(SKIN, 1.0, 1.04, 1.06), PY, 0.06); h = Thing(); h.add(solid(up, (-0.15, 0.22, -0.14), (0.15, 0.55, 0.15), 0.0064, 1900), mouthed(felt(SKIN, seam=0), PY, 0.06), d=1.2)
    def hair(P): d = X_(E(P, V(0, 0.428, -0.012), V(0.119, 0.122, 0.116)), P[:, 2] - 0.030 - 1.3 * (P[:, 1] - 0.455), 0.008); q = S_(d, kp.chain(P, [V(-0.060, 0.520, 0.074), V(0.0, 0.535, 0.088), V(0.070, 0.515, 0.070)], [0.022, 0.028, 0.018], 0.02), 0.02); return q + 0.002 * np.sin(P[:, 0] * 260 + P[:, 2] * 120)
    h.add(solid(hair, (-0.15, 0.28, -0.15), (0.15, 0.58, 0.14), 0.0062, 1500), yarn(HAIR, 2, 150, 0.35)); h.add(ball(0.0225, 14), felt(0xc67a4c), y=0.356, z=0.104, d=1.4)
    for s in (-1, 1): h.put(eye(0.023, 0.029, 0.0165), s * 0.040, 0.418, 0.0935, s * 12, -10); h.add(rod((s * 0.020, 0.460, 0.098), (s * 0.064, 0.466, 0.082), 0.0062, 6), yarn(HAIR, 0))
    # Toothpaste, all round his mouth.
    r = np.random.default_rng(5)
    def foam(n, y0, y1): t = Thing(); [t.add(ball(q, 9), felt(0xeef0ec, 0.04), x=0.100 * math.sin(a), y=y - q, z=0.012 + 0.098 * math.cos(a) - 0.12 * abs(PY - y) * 0.6, d=1.1) for a, y, q in ((r.uniform(-1.25, 1.25), r.uniform(y0, y1), r.uniform(0.007, 0.0165)) for _ in range(n))]; return t
    h.put(foam(26, PY + 0.008, PY + 0.022)); g['dadHead'] = h
    j = Thing(); j.add(solid(low, (-0.15, 0.22, -0.09), (0.15, 0.38, 0.15), 0.0062, 1000), mouthed(felt(SKIN, seam=0), PY, 0.06, tongue=(0.040, 0.030, 0.045)), d=1.2); j.put(foam(46, PY - 0.032, PY - 0.006)); [j.add(tube([(x, PY - 0.03, 0.100), (x * 1.02, PY - 0.055, 0.098), (x * 1.02, PY - 0.055 - l, 0.092)], [0.007, 0.0065, 0.0085], 7), felt(0xeef0ec, 0.04)) for x, l in ((-0.022, 0.022), (0.031, 0.034))]; g['dadJaw'] = j
    def bod(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.07, -0.01), V(0.135, 0.210, 0.088)), C(m, V(0, 0.215, 0), V(0.115, 0.196, 0), 0.044, 0.040), 0.03); return X_(d, -(P[:, 1] + 0.12), 0.004)
    def shirt(T): o = cloth(SHIRT, nap=0.09)(T); x, y, z = T.q.T; tie = (np.abs(x) < 0.012 + 0.07 * np.clip(0.235 - y, 0, 0.2)) & (z > 0.02) & (y < 0.236); return np.where(tie[:, None], lerp(np.broadcast_to(col(0x8a2c2c), (len(x), 3)), col(0xc8a040), (np.mod((y + x) * 26, 1) < 0.28).astype(float)), o)
    b = Thing(); b.add(solid(bod, (-0.18, -0.13, -0.13), (0.18, 0.30, 0.13), 0.0076, 1100), shirt, d=1.2); b.add(lathe([(0.066, 0.236), (0.072, 0.236), (0.064, 0.274), (0.058, 0.274)], 20, 60), felt(0xe2ded0)); g['dadBody'] = b; piv = {'dadHead': (0, 0.27, -0.01), 'dadJaw': (0, PY, -0.06), 'dadBody': (0, 0, 0)}
    sh, el, wr = V(0.140, 0.196, 0.0), V(0.232, 0.130, 0.020), V(0.262, 0.262, 0.050); g['dadArm'] = sleeve(sh, el, 0.036, 0.030, SHIRT); f = sleeve(el, wr, 0.030, 0.027, SHIRT, True, 0xe2ded0); f.put(aimed(mitt(SKIN, -1), wr, wr + V(0.04, 0.9, 0.02), 0)); g['dadFore'] = f; piv['dadArm'] = tuple(sh); piv['dadFore'] = tuple(el)
    return g, piv
def friend(kind):
    """Three who sing along: a moth, an owl, a possum. A head with a jaw, and a body."""
    c, c2, y = {'moth': (0x9a8464, 0x6a5236, 0.205), 'owl': (0x3f6a7c, 0xb06a34, 0.215), 'possum': (0x8e8e94, 0xdad4c8, 0.200)}[kind]; g = {}
    def head(P):
        m = P * 1.0; m[:, 0] = np.abs(P[:, 0])
        if kind == 'moth': return E(P, V(0, 0.250, 0), V(0.092, 0.088, 0.082)) + 0.0035 * noise(P, 70)
        if kind == 'owl': return S_(E(P, V(0, 0.262, -0.006), V(0.112, 0.105, 0.088)), kp.chain(m, [V(0.062, 0.335, 0), V(0.098, 0.398, 0.004)], [0.030, 0.006], 0.01), 0.015)
        return S_(S_(E(P, V(0, 0.262, -0.02), V(0.090, 0.078, 0.080)), C(P, V(0, 0.232, 0.04), V(0, 0.206, 0.148), 0.056, 0.018), 0.03), E(m, V(0.076, 0.334, -0.03), V(0.034, 0.038, 0.012)), 0.006)
    def skin(T):
        o = felt(c, 0.14)(T); q = T.q
        if kind == 'owl': o = np.where((np.minimum(np.hypot(q[:, 0] - 0.044, q[:, 1] - 0.276), np.hypot(q[:, 0] + 0.044, q[:, 1] - 0.276)) < 0.050) & (q[:, 2] > 0.02), felt(0xd8c49a)(T).T, o.T).T
        if kind == 'possum': o = np.where((q[:, 2] > 0.030) | ((np.abs(q[:, 0]) < 0.05) & (q[:, 1] < 0.29)), felt(c2)(T).T, o.T).T; o = np.where((q[:, 1] > 0.322) & (q[:, 2] > -0.03), felt(0xc88a90)(T).T, o.T).T
        return o
    up, low = split(head, y, 0.12 if kind == 'possum' else 0.0, back=-0.04); tl = 0.12 if kind == 'possum' else 0.0; h = Thing(); h.add(solid(up, (-0.15, 0.10, -0.12), (0.15, 0.42, 0.19), 0.0066, 1300), mouthed(skin, y, tl, back=-0.04))
    ez = {'moth': (0.036, 0.268, 0.077, 0.027, 0.032, 0.019), 'owl': (0.044, 0.276, 0.076, 0.036, 0.036, 0.022), 'possum': (0.036, 0.278, 0.054, 0.019, 0.022, 0.014)}[kind]
    for s in (-1, 1): h.put(eye(*ez[3:]), s * ez[0], ez[1], ez[2], s * 12, -8)
    if kind == 'moth':
        for s in (-1, 1): pts = curve([(s * 0.030, 0.325, 0.02), (s * 0.055, 0.385, 0.035), (s * 0.105, 0.425, 0.040)], 9); h.add(tube(pts, 0.0032, 5), felt(c2)); [h.add(rod(p, p + V(-s * 0.012 - 0.0, 0.026, 0) * (1 - 0.06 * i), 0.0022, 4), felt(c2)) or h.add(rod(p, p + V(s * 0.020, -0.018, 0) * (1 - 0.06 * i), 0.0022, 4), felt(c2)) for i, p in enumerate(pts[2:])]
    if kind == 'owl': h.add(lathe([(0, 0), (0.017, 0.010), (0.012, 0.030), (0, 0.040)], 10, 60), felt(0xd88a2a), y=0.222, z=0.078, pitch=20, d=1.3)
    if kind == 'possum': h.add(ball(0.0135, 12), felt(0xc85a6a), y=0.200, z=0.160, d=1.4)
    g[kind + 'Head'] = h; j = Thing(); j.add(solid(low, (-0.15, 0.10, -0.08), (0.15, 0.30, 0.19), 0.0064, 800), mouthed(skin, y, tl, back=-0.04, tongue=(0.032, 0.030, 0.036))); g[kind + 'Jaw'] = j
    def bod(P): d = S_(E(P, V(0, 0.04, -0.01), V(0.092, 0.150, 0.070)), E(P, V(0, -0.10, -0.01), V(0.092, 0.12, 0.070)), 0.04); return X_(d, -(P[:, 1] + 0.14), 0.004)
    b = Thing(); b.add(solid(bod, (-0.12, -0.15, -0.10), (0.12, 0.21, 0.09), 0.0080, 600), felt(c, 0.14)); 
    if kind == 'moth':
        for s in (-1, 1): w = [(0, 0), (0.11, 0.09), (0.170, 0.075), (0.150, -0.01), (0.110, -0.065), (0.04, -0.09)]; b.add(cut([(s * x, y_) for x, y_ in curve(w + [w[0]], 40)[:-1]], 0.006, 0.0015, 60), lambda T: lerp(felt(c, 0.12)(T), col(c2), step(0.026, 0.020, np.hypot(np.abs(T.q[:, 0]) - 0.115, T.q[:, 1] - 0.035)) * (1 - step(0.012, 0.008, np.hypot(np.abs(T.q[:, 0]) - 0.115, T.q[:, 1] - 0.035)))), x=s * 0.04, y=0.110, z=-0.055, yaw=-s * 14)
    if kind == 'possum': b.add(lathe([(0.052, 0.150), (0.062, 0.150), (0.060, 0.170), (0.050, 0.172)], 16, 60), felt(0x3a7a4a))
    g[kind + 'Body'] = b; return g, {kind + 'Head': (0, 0.16, -0.01), kind + 'Jaw': (0, y, -0.04), kind + 'Body': (0, 0, 0)}

# The smallest one. It isn't felt.
EYE, ER = V(0.0340, 0.142, 0.045), 0.0235
def small_one():
    def body(P):
        m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.132, 0.004), V(0.078, 0.066, 0.062)), E(P, V(0, 0.030, -0.012), V(0.058, 0.090, 0.050)), 0.035); d = S_(d, E(m, V(0.046, 0.100, 0.030), V(0.034, 0.026, 0.030)), 0.02)
        d = S_(d, E(m, EYE + V(0.002, 0.004, -0.004), V(0.0305, 0.0300, 0.0265)), 0.010); d = X_(d, -E(m, EYE + V(0, 0, 0.004), V(0.0236, 0.0228, 0.0258)), 0.005); lip = np.column_stack([P[:, 0], P[:, 1] - 0.094 - 1.5 * P[:, 0] ** 2, P[:, 2]])
        d = X_(d, -C(np.abs(lip) * [1, 0, 0] + lip * [0, 1, 1], V(0, 0, 0.062), V(0.044, 0, 0.040), 0.0042, 0.0036), 0.005); d = S_(d, E(m, V(0.074, 0.166, -0.010), V(0.013, 0.021, 0.008)), 0.008); return X_(d + 0.0005 * noise(P, 120) + 0.0009 * noise(P * [1, 2.2, 1], 46), -(P[:, 1] + 0.05), 0.004)
    def skin(T):
        P = T.q; m = np.column_stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]]); o = lerp(np.broadcast_to(col(0x7f8a62), (len(P), 3)), col(0x8e8668), 0.5 + 0.5 * fbm(P, 22)); o = lerp(o, col(0x5a6648), 0.40 * step(0.25, 0.8, noise(P + 4, 48))); near = np.linalg.norm(m - EYE, axis=1)
        o = lerp(o, col(0x7a4a44), 0.6 * step(0.033, 0.024, near)); lip = np.abs(P[:, 1] - 0.094 - 1.5 * P[:, 0] ** 2); o = lerp(o, col(0x3a2422), 0.85 * step(0.0042, 0.0012, lip) * step(0.052, 0.040, m[:, 0]) * (P[:, 2] > 0.02)); vein = np.abs(noise(P * [1, 0.7, 1] + 2, 34)); return lerp(o, col(0x5a5a78), 0.16 * step(0.06, 0.0, vein)) * (0.94 + 0.12 * noise(P, 160))[:, None]
    g = {'lilBody': Thing().add(solid(body, (-0.10, -0.06, -0.08), (0.10, 0.22, 0.09), 0.0036, 3400), skin, d=2.6)}; piv = {'lilBody': (0, 0, 0)}
    def ball_(T):
        P = T.q - [0, ER, 0]; a = np.arccos(np.clip(P[:, 2] / ER, -1, 1)); t = np.arctan2(P[:, 1], P[:, 0]); o = lerp(np.broadcast_to(col(0xd8cdb8), (len(P), 3)), col(0xa04438), 0.55 * step(0.7, 1.5, a) + 0.4 * step(0.08, 0.0, np.abs(noise(np.column_stack([np.cos(t) * 3, np.sin(t) * 3, a * 0.6]), 1.6))) * step(0.6, 0.9, a))
        o = lerp(o, col(0x3c2812) * (1 + 0.35 * np.sin(t * 23 + 2 * noise(P, 200)))[:, None], step(0.98, 0.92, a)); o = lerp(o, col(0x120c08), step(0.78, 0.94, a) * step(1.02, 0.95, a)); return lerp(o, col(0x020202), step(0.62, 0.52, a))
    for s, n in ((-1, 'R'), (1, 'L')):
        e = EYE * [s, 1, 1]; g['lilEye' + n] = Thing().add(ball(ER, 26), ball_, *(e - [0, ER, 0]), d=4.5); piv['lilEye' + n] = tuple(e)
        lid = lathe([(1.07 * ER * math.sin(a), 1.07 * ER * math.cos(a)) for a in np.linspace(math.pi * 0.52, 0, 9)], 20, 80); g['lilLid' + n] = Thing().add(lid, lambda T: lerp(np.broadcast_to(col(0x7a6a5c), (len(T.q), 3)), col(0x4a3032), step(0.004, 0.0, T.q[:, 1] + 0.0015)) * (0.92 + 0.14 * noise(T.q, 180))[:, None], *e, pitch=90, d=2.6); piv['lilLid' + n] = tuple(e)
    return g, piv

# ---- the stage ---------------------------------------------------------------------------------------------------------------------

CREAM, TEAL, RED = 0xd8c89c, 0x2f7a78, 0xb03a2a
HZ, DOOR, WIN = -0.80, (-0.62, 0.40, 0.80), (0.62, 0.56, 0.20, 0.76)  # the house front; the door: its middle, how wide, how high; the window: its middle, how wide, from, to
AT = {'cap': (0, 0, 0), 'dog': (0.44, 0.0, 0.0), 'gran': (0.645, 0.155, -0.955), 'dad': (-0.52, -0.03, -0.26), 'moth': (-0.40, -0.05, -0.26), 'owl': (0.31, -0.05, -0.28), 'possum': (0.74, -0.05, -0.26), 'lil': (0.525, 0.015, -0.40)}
TEETH = 6.0  # where the counting song's stood, along x
def night(w=1500, h=900):
    """The sky the show has: painted on a sheet, a felt moon and stars pinned to it."""
    y = np.linspace(0, 1, h)[:, None, None]; a = col(0x101a4c) * (1 - y) + col(0x3a4a8c) * y; a = np.broadcast_to(a, (h, w, 3)) * (1 + 0.05 * noise(np.column_stack([np.repeat(np.arange(h), w) / 90, np.tile(np.arange(w), h) / 90, np.zeros(h * w)]), 1.0).reshape(h, w, 1)); return img(a)
def star(r): return [(math.sin(a) * (r if i % 2 == 0 else r * 0.46), math.cos(a) * (r if i % 2 == 0 else r * 0.46)) for i, a in enumerate(np.linspace(0, 2 * math.pi, 10, endpoint=False))]
def stage(R):
    R.one(panel(6.4, 3.6), picture(night(), 6.4, 3.6, old=0), y=1.05, z=-1.95, d=0.45)
    a = np.linspace(0, 2 * math.pi, 44, endpoint=False)
    R.one(cut([(math.cos(t) * 0.20, math.sin(t) * 0.20) for t in a], 0.014, 0.004, 60), felt(0xe8dca0), x=-1.18, y=1.22, z=-1.92, d=0.7)
    for i, (x, y, r, t) in enumerate(((-0.86, 1.50, 0.050, 8), (-1.62, 1.44, 0.040, -14), (-1.50, 0.88, 0.036, 20), (1.32, 1.50, 0.050, 5), (1.68, 1.14, 0.042, -20), (1.22, 1.02, 0.032, 12), (0.30, 1.72, 0.045, 0), (-0.32, 1.66, 0.038, 24))): R.one(cut(star(r), 0.010, 0.002), felt(0xe8dca0), x=x, y=y, z=-1.925, roll=t, d=0.7)
    for c, z, y0, amp, k, ph in ((0x24584a, -1.80, 0.42, 0.13, 2.1, 0.4), (0x2f7050, -1.62, 0.22, 0.10, 2.9, 2.0)):
        xs = np.linspace(-2.9, 2.9, 50); R.one(cut([(x, y0 + amp * math.sin(x * k + ph)) for x in xs] + [(2.9, -0.7), (-2.9, -0.7)], 0.012, 0.003, 60), felt(c, 0.12), z=z, d=0.4)
    for x, s, c in ((-1.52, 1.0, 0x2c6a44), (1.62, 1.1, 0x2c6a44), (-1.90, 1.25, 0x24583c)):  # hedges on a stick
        r = np.random.default_rng(int(abs(x) * 100)); t = np.linspace(0, math.pi, 30); R.one(cut([(math.cos(b) * 0.30 * s * (1 + 0.06 * math.sin(b * 11)), math.sin(b) * 0.46 * s * (1 + 0.06 * math.sin(b * 11))) for b in t] + [(-0.30 * s, -0.5), (0.30 * s, -0.5)], 0.014, 0.004, 60), felt(c, 0.16), x=x, y=0.0, z=-1.20, d=0.6)
    # The house: a front, and a room behind its window the size of a cupboard.
    dx, dw, dh = DOOR; wx, ww, w0, w1 = WIN; L_, R_, TOP = -1.12, 1.16, 1.04
    boards = wood(CREAM, 0, 0.082, vary=0.05, gap=0.42, wear=0, grain=0.25); holes = [(dx - dw / 2, dx + dw / 2, -0.6, dh), (wx - ww / 2, wx + ww / 2, w0, w1)]
    R.one(lining('z', HZ, L_, R_, -0.6, TOP, 1, holes), boards, d=1.0)
    for x in (L_ + 0.02, R_ - 0.02): R.one(box(0.055, TOP + 0.6, 0.03, 0.004), painted(TEAL, chips=0.2, scuff=0), x=x, y=-0.6, z=HZ + 0.015)
    trim = painted(TEAL, 0x4a3a28, chips=0.25, scuff=0)
    for x in (-1, 1): R.one(box(0.045, dh + 0.6, 0.030, 0.004), trim, x=dx + x * (dw / 2 + 0.022), y=-0.6, z=HZ + 0.014); R.one(box(0.042, w1 - w0 + 0.06, 0.032, 0.004), trim, x=wx + x * (ww / 2 + 0.020), y=w0 - 0.03, z=HZ + 0.016)
    R.one(box(dw + 0.16, 0.05, 0.036, 0.004), trim, x=dx, y=dh, z=HZ + 0.016); R.one(box(ww + 0.15, 0.05, 0.036, 0.004), trim, x=wx, y=w1, z=HZ + 0.018); R.one(box(ww + 0.18, 0.030, 0.090, 0.006), trim, x=wx, y=w0 - 0.030, z=HZ + 0.045)
    R.one(box(0.016, w1 - w0, 0.016, 0.003), trim, x=wx + 0.13, y=w0, z=HZ - 0.006); R.one(box(ww, 0.016, 0.016, 0.003), trim, x=wx, y=w1 - 0.16, z=HZ - 0.006)
    R.one(panel(1.3, 1.3), cloth(0x8a4a3a, 'stripe', 0xa8664a, 0.07, uv=(1, 0)), x=wx, y=0.45, z=HZ - 0.40, d=0.6); R.one(panel(0.7, 1.7), plain(0x050406, 0.02), x=dx, y=0.2, z=HZ - 0.55, d=0.15)
    for s in (-1, 1): R.one(lining('x', wx + s * 0.44, HZ - 0.40, HZ - 0.005, -0.2, 1.05, -s), cloth(0x7a3e32, nap=0.05), d=0.4); R.one(lining('x', dx + s * 0.30, HZ - 0.55, HZ - 0.03, -0.6, 1.0, -s), plain(0x0a0808, 0.02), d=0.12)
    for s in (-1, 1):  # felt curtains, tied back
        W_ = (0.105, 0.045) if s < 0 else (0.150, 0.075)  # (the left one narrow: Grandma's hand is there)
        c_ = sheet(lambda u, v, s=s: (wx + s * (ww / 2 - 0.004) - s * ((u if s > 0 else 1 - u) * (W_[0] - W_[1] * np.sin(np.clip(v * 1.35, 0, 1) * math.pi) ** 2)), w1 - 0.002 - v * (w1 - w0 - 0.004), HZ - 0.035 + 0.011 * np.sin(u * 19 + s)), 26, 14, 0.004); c_ = c_ if c_.n[:len(c_.n) // 3, 2].mean() > 0 else Shape(c_.v, c_.f[:, ::-1], -c_.n)
        R.one(c_, cloth(0xd8b848, 'check', 0xe8dcb8, 0.030, uv=(0, 1), nap=0.06), d=0.9); R.one(box(0.070, 0.016, 0.030, 0.004), felt(RED), x=wx + s * (ww / 2 - 0.040), y=w1 - 0.225, z=HZ - 0.036)
    # The porch's roof, its posts, the lamp.
    R.one(box(2.52, 0.045, 0.62, 0.006), trim, y=TOP, z=HZ + 0.30); sc = [(x, -0.030 - 0.026 * abs(math.sin((x + 1.24) * math.pi / 0.124))) for x in np.linspace(1.24, -1.24, 121)]; R.one(cut([(-1.24, 0.02), (1.24, 0.02)] + sc, 0.016, 0.003, 60), painted(0xe0d4b4, chips=0.1, scuff=0), y=TOP + 0.005, z=HZ + 0.60, d=1.0)
    shingle = lambda T: col(RED) * (0.86 + 0.16 * hashed(np.floor(T.q[:, 0] / 0.11 + 0.5 * np.mod(np.floor(T.q[:, 1] / 0.075), 2)) + 13 * np.floor(T.q[:, 1] / 0.075)))[:, None] * (1 - 0.45 * step(0.010, 0.002, np.mod(T.q[:, 1], 0.075)))[:, None] * (1 + 0.08 * noise(T.q, 120))[:, None]
    R.one(panel(2.56, 0.62), shingle, y=TOP + 0.31, z=HZ + 0.42, pitch=-28)
    for x in (-1.17, 1.17): R.one(lathe([(0.030, -0.6), (0.030, 0.02), (0.040, 0.03), (0.040, 0.05), (0.026, 0.09), (0.032, 0.50), (0.026, 0.92), (0.040, 0.95), (0.040, 1.04)], 14, 50), painted(0xe0d4b4, chips=0.15, scuff=0), x=x, z=HZ + 0.56)
    LX, LY = -0.12, 0.86; R.one(tube(curve([(LX, LY + 0.09, HZ), (LX, LY + 0.13, HZ + 0.05), (LX, LY + 0.12, HZ + 0.12)], 9), 0.008, 7), metal(0x2a2a2c)); R.one(lathe([(0.004, 0.10), (0.050, 0.070), (0.056, 0.060), (0.0, 0.062)], 8, 30), metal(0x2a2a2c), x=LX, y=LY, z=HZ + 0.12); R.one(lathe([(0, -0.062), (0.030, -0.060), (0.034, -0.050), (0, -0.050)], 8, 30), metal(0x2a2a2c), x=LX, y=LY, z=HZ + 0.12)
    R.one(lathe([(0.0, -0.05), (0.030, -0.05), (0.048, 0.060), (0, 0.060)], 8, 30), lambda T: lerp(np.broadcast_to(col(0xffe6a0), (len(T.q), 3)), col(0xffb040), step(0.0, 0.07, np.abs(T.q[:, 1] - 0.0))), x=LX, y=LY, z=HZ + 0.12, group='glow', glow=True)
    R.lamp(LX, LY, HZ + 0.16, 0.26, 0.9, (1.2, 1.0, 0.66))
    # The door, on its hinge.
    t = door_panel(dw, dh + 0.6, RED, 0x4a3a28, 1, 0.15); PIVOTS['door'] = [dx - dw / 2, 0, HZ - 0.02]; R.add(t, dx, -0.6, HZ - 0.02, group='door')
    # The rail they stand behind: boards, a sign cut out of felt, and the strip of tape somebody's put over the episode's name.
    F = 0.17; R.one(box(3.4, 0.05, 0.10, 0.012), trim, y=-0.048, z=F); R.one(lining('z', F, -1.7, 1.7, -0.9, -0.03, 1), wood(0xe0d4b4, 1, 0.105, vary=0.05, gap=0.5, wear=0, grain=0.2), d=1.0); R.one(flat(-1.7, 1.7, -0.75, F, -0.10), plain(0x1a1614), d=0.2)
    bw, bh = 1.10, 0.44; s = Sign(1760, 704, 0x23468c); s.rect(14, 14, 1746, 690, None, 0xe8c04a, 14)
    W1 = ('CAPTAIN', 0xf0c848, 176, 168), ('PORCHLIGHT', 0xf4e8c8, 236, 372)
    for w, c, px, y in W1:
        f = font('sans', px); wide = sum(f.getlength(k) for k in w) + 10 * (len(w) - 1); x = 880 - wide / 2
        for i, k in enumerate(w): up = -20 * math.sin(math.pi * (i + 0.5) / len(w)); s.d.text((x + 8, y + up + 9), k, font=f, fill=hx(0x0e1c40), anchor='lm'); s.d.text((x, y + up), k, font=f, fill=hx(c), anchor='lm'); x += f.getlength(k) + 10
    s.text("Let's Brush Our Teeth!", 900, 574, 150, 0xf2a4ac, 'slant', wide=1500); R.one(cut([(-bw / 2 + 0.03, -bh / 2), (bw / 2 - 0.03, -bh / 2), (bw / 2, -bh / 2 + 0.03), (bw / 2, bh / 2 - 0.03), (bw / 2 - 0.03, bh / 2), (-bw / 2 + 0.03, bh / 2), (-bw / 2, bh / 2 - 0.03), (-bw / 2, -bh / 2 + 0.03)], 0.022, 0.005), picture(s.im, bw, bh, back=0x1a2c58, old=0.05), y=-0.345, z=F + 0.02, d=1.8)
    tape = Sign(1500, 190, 0xd8d2bc); r = np.random.default_rng(3); tf = font('type', 118); x = 60
    for k in 'WHEN THEY COME HOME': tape.d.text((x, 95 + r.uniform(-7, 7)), k, font=tf, fill=hx(0x16161c), anchor='lm'); tape.d.text((x + 3, 96 + r.uniform(-5, 5)), k, font=tf, fill=hx(0x16161c), anchor='lm'); x += 72.5
    tp = sheet(lambda u, v: ((u - 0.5) * 0.80 + 0.004 * np.sin(v * 40) * (np.abs(u - 0.5) > 0.49), (0.5 - v) * 0.110, 0.0012 + 0.0016 * np.sin(u * 31) * np.sin(v * 3)), 44, 3); tp = tp if tp.n[:, 2].mean() > 0 else Shape(tp.v, tp.f[:, ::-1], -tp.n)
    R.one(tp, picture(tape.im, 0.80, 0.110, back=0xd8d2bc, old=0.10), y=-0.482, z=F + 0.034, roll=-2.2, x=-0.095, d=2.0)
def ten_teeth(R):
    """The counting song: a mouth as wide as the stage, ten teeth, a number on each. And what's behind them."""
    X = TEETH; red = 0x8a1e22
    c_ = sheet(lambda u, v: ((u - 0.5) * 3.8, 1.5 - v * 2.6, -0.55 + 0.045 * np.sin(u * 95 + 1.2 * np.sin(v * 3)) + 0.02 * np.sin(u * 41)), 150, 3); R.one(c_ if c_.n[:len(c_.n) // 3, 2].mean() > 0 else Shape(c_.v, c_.f[:, ::-1], -c_.n), felt(red, 0.10), x=X, d=0.8)
    a = np.linspace(0, 2 * math.pi, 72, endpoint=False); oval = lambda rx, ry: [(math.cos(t) * rx * (1 + 0.0 * t), math.sin(t) * ry * (1 - 0.10 * abs(math.cos(t)) ** 6)) for t in a]
    ring = [(V(math.cos(t) * 0.66, math.sin(t) * 0.42 + 0.36 + (0.035 * math.exp(-(math.cos(t) / 0.16) ** 2) * (-1 if math.sin(t) > 0 else 0)), 0.02)) for t in a]; R.one(tube(ring, [0.062 + 0.018 * abs(math.sin(t)) for t in a], 12, closed=True), felt(0xc02c34, 0.10), x=X, d=1.2)
    R.one(cut([(x, y + 0.36) for x, y in oval(0.66, 0.42)], 0.02), felt(0x3a0c12, 0.08), x=X, z=-0.16, d=0.8)
    gum = felt(0xc8606c, 0.10)
    for s in (-1, 1): R.one(tube([(x, 0.36 + s * (0.345 - 0.20 * (x / 0.62) ** 2), -0.035) for x in np.linspace(-0.56, 0.56, 22)], [0.055 * (1 - 0.5 * abs(x / 0.62) ** 3) for x in np.linspace(-0.56, 0.56, 22)], 10), gum, x=X, d=1.0)
    R.one(pillow(0.62, 0.10, 0.20, 0.8), felt(0xd0707c, 0.10), x=X, y=0.055, z=-0.09, d=1.0)
    for i in range(10):
        up = i < 5; k = (i if up else 9 - i) - 2; x = k * 0.196; w, h = 0.176, 0.205 - 0.022 * abs(k); yb = 0.36 + (1 if up else -1) * (0.300 - 0.185 * (x / 0.62) ** 2); s = Sign(200, 220, 0xefe8d2); s.text(str(i + 1), 100, 108, 150 if i < 9 else 120, (0x2a62a8, 0xb83028, 0x2f7a48, 0xc8761c, 0x6a3a8a)[i % 5], 'sans')
        t = Thing().add(pillow(w, h, 0.075, 0.5, 18, 10), picture(s.im, 0.13, 0.143, at0=(0, h / 2), back=felt(0xefe8d2, 0.05), old=0.06, face=(0, 0, 1)), d=1.3); group(R, 't%d' % (i + 1), t, (0, h if up else 0, 0), (X + x, yb - (h if up else 0), -0.010))
    # More. They've no numbers on.
    r = np.random.default_rng(11); m = Thing()
    for i in range(9): x = (i - 4) * 0.112 + r.uniform(-0.012, 0.012); h = r.uniform(0.12, 0.20); m.add(pillow(0.088 * r.uniform(0.8, 1.1), h, 0.050, 0.62, 14, 8), felt((0xd8c8a0, 0xcdb98c, 0xe0d6b8)[i % 3], 0.06), x=x, y=-h * 0.5 + 0.02 * r.uniform(-1, 1), z=-0.080, roll=r.uniform(-13, 13), d=1.2)
    group(R, 'more', m, (0, 0, 0), (X, 0.36, 0))

def cast():
    yield 'cap', *captain(); yield 'dog', *dog(); yield 'gran', *grandma(); yield 'dad', *dad()
    for k in ('moth', 'owl', 'possum'): yield k, *friend(k)
    yield 'lil', *small_one()

if __name__ == '__main__':
    R = Room('porchlight', 2048, eyes((-0.9, 0.9, 0.9, 3.2), (TEETH - 0.4, TEETH + 0.4, 0.9, 3.0), step=0.6, heights=(-0.1, 0.35, 0.8)), {'pivots': PIVOTS})
    stage(R); ten_teeth(R)
    for who, g, piv in cast():
        for n, t in g.items(): group(R, n, t, piv[n], AT[who])
    group(R, 'brush', brush(), (0, 0, 0), (-3.0, 0, 0.0))
    R.bake(sys.argv[1] if len(sys.argv) > 1 else None, ao=0.72, reach=0.5)
