"""Captain Porchlight's stage (Dec 24; Aaron's idea; docs/MEDIA_PLAN.md): a safety film for children about the dead, made
by people who mean it kindly. The porch by day, a felt bedroom (its middle at x = ROOM), and the puppets: the Captain, a girl
and a boy with their gold stars, the dog, Grandma, Daddy, and a man in a dark suit nobody mentions. y 0 is the top of the
rail the puppets stand behind, and the bedroom's floor; +z is the camera's side.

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

def split(head, y, tilt=0.0, z0=0.0, gap=0.002, back=-0.06, grin=0.0):
    """A head cut along its mouth: what's over it and the jaw. tilt: how much the mouth drops for each metre forward; grin: how
    much its corners turn up."""
    m = lambda P: P[:, 1] - (y - tilt * (P[:, 2] - z0) + grin * P[:, 0] ** 2)
    up = lambda P: X_(head(P), np.minimum(gap - m(P), P[:, 2] - back), 0.003)  # (behind the hinge it's all head)
    low = lambda P: X_(X_(head(P) + 0.0015, m(P) + gap, 0.003), back - P[:, 2], 0.003)
    return up, low
def mouthed(skin, y, tilt=0.0, z0=0.0, inside=MOUTHRED, back=-0.06, tongue=None, grin=0.0):
    """The felt it's covered in, and the red it's lined with where it's cut."""
    i = felt(inside, 0.08)
    def f(T):
        flat_ = (np.abs(T.q[:, 1] - (y - tilt * (T.q[:, 2] - z0) + grin * T.q[:, 0] ** 2)) < 0.007) & (np.abs(T.n[:, 1]) > 0.55) & (T.q[:, 2] > back - 0.004); o = np.where(flat_[:, None], i(T), skin(T))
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
EYE, EYES, SHUT = 0.034, V(0.043, 0.437, 0.0865), 14  # a bubble's radius, where they are, and (degrees) how far down the lids meet
def cap_head(P):
    m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.412, 0), V(0.118, 0.122, 0.112)), E(P, V(0, 0.352, 0.010), V(0.126, 0.080, 0.112)), 0.05); d = S_(d, E(m, V(0.070, 0.372, 0.070), V(0.042, 0.036, 0.036)), 0.03)
    return S_(d, E(m, V(0.126, 0.400, -0.006), V(0.018, 0.032, 0.022)), 0.010)
def captain():
    g = {}; up, low = split(cap_head, MY, 0.10); skin = felt(YELLOW, seam=0); h = Thing(); TON = (0.050, 0.045, 0.050)
    h.add(solid(up, (-0.17, 0.24, -0.15), (0.17, 0.56, 0.16), 0.0062, 2600), mouthed(skin, MY, 0.10), d=1.3)
    # His eyes (Dec 27, Aaron: he isn't a puppet; "maybe he could blink", though they're only bubbles): round, white and wet
    # where everybody else's are felt and a button, each with a lid over it and one under, and brows of their own. The show's
    # JS works them (porchlightFilm.js, FEELING). The lids are made shut, where they'd be seen.
    def bubble(T): a = np.degrees(np.arccos(np.clip(T.q[:, 1] / (np.linalg.norm(T.q, axis=1) + 1e-9), -1, 1))); o = col(0xf1ead8) * (1 + 0.03 * noise(T.q, 60))[:, None] * (1 - 0.30 * step(34, 62, a))[:, None]; o = np.where((a < 24)[:, None], col(0x0b0a0c), o); g = np.hypot(T.q[:, 0] + EYE * 0.20, T.q[:, 2] + EYE * 0.24); return np.where((g < EYE * 0.10)[:, None] & (T.q[:, 1] > 0)[:, None], col(0xf6f2e8), o)
    def lidded(T): return felt(YELLOW)(T) * (1 - 0.10 * step(0.006, 0.0, np.abs(T.q[:, 1])))[:, None]
    for s, n in ((-1, 'R'), (1, 'L')):
        c = EYES * [s, 1, 1]; g['capEye' + n] = Thing().add(lathe([(EYE * math.sin(a), -EYE * math.cos(a)) for a in np.linspace(0, math.pi, 13)], 20, 80), bubble, *c, 0, 90, 0, d=2.2)
        for name, tip, k in (('capLid', SHUT, 1.0), ('capLow', SHUT + 180, 0.985)):
            q = EYE * 1.075 * k; cup = lathe([(q * math.cos(a), q * math.sin(a)) for a in np.linspace(0, math.pi / 2, 8)], 20, 80); rim = tube([(q * math.sin(a), 0, q * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 22, endpoint=False)], 0.0019, 5, closed=True); l = Thing(); l.add(cup, lidded, d=1.6); l.add(rim, felt(0xb98a2e, 0.06), d=1.6); g[name + n] = Thing().put(l, *c, 0, tip, 0)
        def brow(P, s=s): P = np.asarray(P, float); m = P * 1.0; m[:, 0] = s * P[:, 0]; return kp.chain(m, [V(0.020, 0.486, 0.108), V(0.047, 0.4945, 0.101), V(0.074, 0.482, 0.086)], [0.0092, 0.0122, 0.007], 0.008) + 0.0024 * np.sin(m[:, 1] * 330 + m[:, 0] * 260)
        g['capBrow' + n] = Thing().add(sculpt(brow, (min(s * 0.005, s * 0.092), 0.462, 0.07), (max(s * 0.005, s * 0.092), 0.516, 0.126), 0.0036, 340), yarn(WHITE, 0, 170, 0.22), d=1.6)
    h.add(ball(0.031, 16), felt(0xc65a22), y=0.366, z=0.122, d=1.4)
    # A moustache like a cloud, and whiskers: white yarn.
    def tash(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = kp.chain(m, [V(0.010, 0.366, 0.118), V(0.052, 0.358, 0.122), V(0.098, 0.362, 0.098), V(0.130, 0.384, 0.074)], [0.021, 0.027, 0.020, 0.007], 0.010); return d + 0.0030 * np.sin(m[:, 1] * 420 + m[:, 0] * 160)
    h.add(solid(tash, (-0.16, 0.31, 0.04), (0.16, 0.41, 0.17), 0.0040, 1900), yarn(WHITE, 0, 190, 0.22), d=1.5)
    def fluff(P):
        m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = kp.chain(m, [V(0.112, 0.446, 0.026), V(0.124, 0.396, 0.040), V(0.118, 0.345, 0.044)], [0.016, 0.022, 0.020], 0.01)
        return d + 0.0026 * np.sin(m[:, 1] * 330 + m[:, 2] * 260)
    h.add(solid(fluff, (-0.16, 0.30, -0.02), (0.16, 0.48, 0.14), 0.0044, 1150), yarn(WHITE, 1, 170, 0.22), d=1.3)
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
    for s, n in ((-1, 'R'), (1, 'L')): piv.update({k + n: tuple(EYES * [s, 1, 1]) for k in ('capEye', 'capLid', 'capLow')}, **{'capBrow' + n: (s * 0.047, 0.492, 0.100)})
    for s, n in ((-1, 'R'), (1, 'L')):
        sh, el, wr = V(s * 0.150, 0.214, -0.005), V(s * 0.226, 0.112, 0.024), V(s * 0.190, 0.176, 0.122); g['capArm' + n] = sleeve(sh, el, 0.037, 0.031, NAVY); f = sleeve(el, wr, 0.031, 0.029, NAVY, True, GOLD); f.put(aimed(mitt(YELLOW, -s), wr, wr + V(-s * 0.2, 0.9, 0.15), 90 * s)); g['capFore' + n] = f; piv['capArm' + n] = tuple(sh); piv['capFore' + n] = tuple(el)
    return g, piv
# ---- who else he knows ----------------------------------------------------------------------------------------------------------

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
    g['dogHead'] = h
    j = Thing(); j.add(solid(low, (-0.19, 0.12, -0.08), (0.19, 0.30, 0.23), 0.0076, 1300), mouthed(coat_, DY, back=-0.04, tongue=(0.055, 0.085, 0.075)), d=1.2); g['dogJaw'] = j
    def bod(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = E(P, V(0, 0.03, -0.05), V(0.130, 0.200, 0.100)); return X_(S_(d, C(m, V(0.105, 0.02, 0.01), V(0.115, 0.012, 0.115), 0.040, 0.042), 0.03), -(P[:, 1] + 0.12), 0.004)
    b = Thing(); b.add(solid(bod, (-0.19, -0.14, -0.17), (0.19, 0.25, 0.19), 0.0085, 1200), felt(FUR, 0.14)); b.add(lathe([(0.112, 0.140), (0.120, 0.142), (0.120, 0.166), (0.112, 0.168)], 22, 60), felt(0xb02a28), z=-0.03, pitch=12); g['dogBody'] = b
    return g, {'dogHead': (0, 0.16, -0.05), 'dogJaw': (0, DY, -0.04), 'dogBody': (0, 0, 0)}
def person_head(skin, wide=1.0, tall=1.0, chin=1.0):
    def head(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.400, 0), V(0.104 * wide, 0.118 * tall, 0.102)), E(P, V(0, 0.335, 0.012), V(0.090 * chin, 0.070, 0.090)), 0.05); return S_(d, E(m, V(0.104 * wide, 0.385, -0.002), V(0.014, 0.026, 0.018)), 0.008)
    return head
GY, GG = 0.338, 2.3
def grandma():
    """Out in the rain. She's gone grey, one of her eyes hangs by its thread, and she's so pleased to see you."""
    SKIN, WOOL = 0x8d968a, 0x5c6a5c; g = {}; head = person_head(SKIN, 1.05, 0.94, 0.94); up, low = split(head, GY, 0.05, grin=GG); h = Thing(); h.add(solid(up, (-0.16, 0.22, -0.14), (0.16, 0.54, 0.15), 0.0066, 1900), mouthed(felt(SKIN, 0.14, seam=0), GY, 0.05, grin=GG), d=1.2)
    def hair(P):
        m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = X_(E(P, V(0, 0.420, -0.014), V(0.124, 0.122, 0.118)), P[:, 2] - 0.066 - 0.55 * (P[:, 1] - 0.43), 0.010)
        return S_(d, E(P, V(0, 0.560, -0.030), V(0.058, 0.046, 0.054)), 0.008) + 0.0020 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 30 + P[:, 1] * 60)
    h.add(solid(hair, (-0.16, 0.26, -0.16), (0.16, 0.63, 0.12), 0.0052, 2400), yarn(0xa8a8a8, 1, 120, 0.36)); h.add(ball(0.020, 14), felt(0x7c8078), y=0.362, z=0.104, d=1.4)
    r = np.random.default_rng(9)  # (hair that's come down in the wet)
    for x, l in ((-0.104, 0.17), (-0.092, 0.11), (0.098, 0.15), (0.108, 0.10)): z = 0.052 + r.uniform(-0.012, 0.012); h.add(tube(curve([(x * 0.96, 0.462, z - 0.01), (x * 1.09, 0.440 - l * 0.5, z + 0.004), (x * 0.98, 0.440 - l, z + 0.012)], 8), [0.0075, 0.007, 0.0065, 0.006, 0.0055, 0.005, 0.0045, 0.003], 6), yarn(0xa0a0a0, 1, 150))
    h.put(eye(0.021, 0.024, 0.0150), 0.040, 0.414, 0.094, 12, -8)
    a = np.linspace(0, 2 * math.pi, 26, endpoint=False); e = Thing().add(cut(np.column_stack([np.cos(a) * 0.021, np.sin(a) * 0.024]), 0.006, 0.002, 60), felt(WHITE, 0.06), d=1.8); [e.add(rod((-0.007 * q, -0.007, 0.004), (0.007 * q, 0.007, 0.004), 0.0012, 4), plain(INK)) for q in (-1, 1)]; h.put(e, -0.040, 0.414, 0.094, -12, -8)
    h.add(rod((-0.040, 0.414, 0.101), (-0.046, 0.352, 0.113), 0.0014, 4), plain(INK)); h.put(button(0.0150), -0.046, 0.343, 0.112, -20, 10)
    for s in (-1, 1): h.add(tube([(0.034 * math.cos(a), 0.034 * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, 22, endpoint=False)], 0.0032, 6, closed=True), plain(0x8a2440, 0.03), x=s * 0.041, y=0.411, z=0.113, yaw=s * 10); h.add(rod((s * 0.074, 0.412, 0.105), (s * 0.112, 0.405, 0.0), 0.0028, 5), plain(0x8a2440, 0.03))
    h.add(rod((-0.009, 0.414, 0.118), (0.009, 0.414, 0.118), 0.0028, 5), plain(0x8a2440, 0.03)); g['granHead'] = h
    j = Thing(); j.add(solid(low, (-0.16, 0.22, -0.09), (0.16, 0.39, 0.15), 0.0064, 1000), mouthed(felt(SKIN, 0.14, seam=0), GY, 0.05, grin=GG), d=1.2); g['granJaw'] = j
    def bod(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.08, -0.01), V(0.150, 0.200, 0.095)), E(P, V(0, 0.225, 0), V(0.125, 0.060, 0.082)), 0.05); return X_(d, -(P[:, 1] + 0.12), 0.004)
    b = Thing(); b.add(solid(bod, (-0.18, -0.13, -0.13), (0.18, 0.31, 0.13), 0.0080, 1000), cloth(WOOL, 'knit', nap=0.14)); b.add(tube([(0.088 * math.sin(a), 0.268 + 0.006 * math.sin(a * 9), 0.088 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)], 0.013, 7, closed=True), felt(0xa8a698)); g['granBody'] = b
    # One hand up, to knock.
    sh, el, wr = V(-0.140, 0.190, 0.0), V(-0.205, 0.095, 0.075), V(-0.150, 0.225, 0.150); K = cloth(WOOL, 'knit', nap=0.14); a = sleeve(sh, el, 0.034, 0.029, WOOL, kind=K); a.put(sleeve(el, wr, 0.029, 0.026, WOOL, True, 0xa8a698, kind=K)); a.put(aimed(mitt(SKIN, 1), wr, wr + V(0.05, 0.9, 0.10), 10)); g['granArm'] = a
    return g, {'granHead': (0, 0.27, -0.01), 'granJaw': (0, GY, -0.06), 'granBody': (0, 0, 0), 'granArm': tuple(sh)}
PY = 0.336
def dad():
    """It's Daddy's face. It's been sewn on, by somebody careful, and it isn't quite straight."""
    SKIN, UNDER, HAIR, SHIRT = 0xd99a6c, 0x7e8878, 0x3a2414, 0x5a86a8; g = {}; base = person_head(SKIN, 1.0, 1.04, 1.06); th = math.radians(5); FC, FR = V(0.002, 0.388), V(0.0800, 0.098)
    def own(P): x, y = P[:, 0] - FC[0], P[:, 1] - FC[1]; return np.hypot((x * math.cos(th) + y * math.sin(th)) / FR[0], (y * math.cos(th) - x * math.sin(th)) / FR[1])
    def head(P): return np.minimum(base(P), X_(X_(base(P) - 0.0075, (own(P) - 1) * 0.085, 0.004), -P[:, 2], 0.003))
    def skin(T): return np.where(((own(T.q) < 1.015) & (T.q[:, 2] > 0))[:, None], felt(SKIN, 0.08)(T), felt(UNDER, 0.16)(T))
    up, low = split(head, PY, 0.06, grin=1.6); h = Thing(); h.add(solid(up, (-0.15, 0.22, -0.14), (0.15, 0.55, 0.15), 0.0052, 3000), mouthed(skin, PY, 0.06, grin=1.6), d=1.4)
    def hair(P): d = X_(E(P, V(0, 0.428, -0.012), V(0.119, 0.122, 0.116)), P[:, 2] - 0.030 - 1.3 * (P[:, 1] - 0.455), 0.008); q = S_(d, kp.chain(P, [V(-0.060, 0.520, 0.074), V(0.0, 0.535, 0.088), V(0.070, 0.515, 0.070)], [0.022, 0.028, 0.018], 0.02), 0.02); return q + 0.002 * np.sin(P[:, 0] * 260 + P[:, 2] * 120)
    h.add(solid(hair, (-0.15, 0.28, -0.15), (0.15, 0.58, 0.14), 0.0062, 1500), yarn(HAIR, 2, 150, 0.35)); h.add(ball(0.0215, 14), felt(0xc67a4c), y=0.362, z=0.110, d=1.4)
    for s in (-1, 1): h.put(eye(0.023, 0.029, 0.0165), s * 0.038, 0.420 + s * 0.0035, 0.1015, s * 12, -10, 5); h.add(rod((s * 0.020, 0.460 + s * 0.002, 0.104), (s * 0.062, 0.464 + s * 0.006, 0.088), 0.0062, 6), yarn(HAIR, 0))
    j = Thing(); j.add(solid(low, (-0.15, 0.22, -0.09), (0.15, 0.39, 0.15), 0.0052, 1600), mouthed(skin, PY, 0.06, inside=0x0c0608, grin=1.6), d=1.4)
    # The stitches: all the way round, over the edge, in black thread.
    front = lambda fn, x, y: next((z for z in np.linspace(0.15, -0.02, 171) if fn(V([x, y, z]).reshape(1, 3))[0] < 0), 0.0)
    for i in range(30):
        a = i * 2 * math.pi / 30 + 0.05; pts = []
        for q in (0.86, 1.0, 1.14):
            u, v = math.cos(a) * FR[0] * q, math.sin(a) * FR[1] * q; x, y = FC[0] + u * math.cos(th) - v * math.sin(th), FC[1] + u * math.sin(th) + v * math.cos(th); pts.append((x, y, front(head, x, y) + (0.0022 if q != 1.0 else 0.0045)))
        if pts[0][1] > 0.470: continue  # (under his hair)
        (h if pts[1][1] > PY + 1.6 * pts[1][0] ** 2 - 0.005 else j).add(tube(pts, 0.0024, 5), plain(0x120c0c, 0.03), d=1.4)
    g['dadHead'] = h; g['dadJaw'] = j
    def bod(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.07, -0.01), V(0.135, 0.210, 0.088)), C(m, V(0, 0.215, 0), V(0.115, 0.196, 0), 0.044, 0.040), 0.03); return X_(d, -(P[:, 1] + 0.12), 0.004)
    def shirt(T): o = cloth(SHIRT, nap=0.09)(T); x, y, z = T.q.T; tie = (np.abs(x) < 0.012 + 0.07 * np.clip(0.235 - y, 0, 0.2)) & (z > 0.02) & (y < 0.236); return np.where(tie[:, None], lerp(np.broadcast_to(col(0x8a2c2c), (len(x), 3)), col(0xc8a040), (np.mod((y + x) * 26, 1) < 0.28).astype(float)), o)
    b = Thing(); b.add(solid(bod, (-0.18, -0.13, -0.13), (0.18, 0.30, 0.13), 0.0076, 1100), shirt, d=1.2); b.add(lathe([(0.066, 0.236), (0.072, 0.236), (0.064, 0.274), (0.058, 0.274)], 20, 60), felt(0xe2ded0)); b.put(sleeve((-0.130, 0.196, 0.0), (-0.168, 0.060, 0.010), 0.036, 0.030, SHIRT)); b.put(sleeve((-0.168, 0.060, 0.010), (-0.158, -0.070, 0.034), 0.030, 0.026, SHIRT)); g['dadBody'] = b; piv = {'dadHead': (0, 0.27, -0.01), 'dadJaw': (0, PY, -0.06), 'dadBody': (0, 0, 0)}
    sh, el, wr = V(0.130, 0.196, 0.0), V(0.200, 0.120, 0.040), V(0.190, 0.240, 0.090); g['dadArm'] = sleeve(sh, el, 0.036, 0.030, SHIRT); f = sleeve(el, wr, 0.030, 0.027, SHIRT, True, 0xe2ded0); f.put(aimed(mitt(UNDER, -1), wr, wr + V(0.04, 0.9, 0.02), 0)); g['dadFore'] = f; piv['dadArm'] = tuple(sh); piv['dadFore'] = tuple(el)
    return g, piv

KY, KG = 0.222, 3.4
def star(r, k=0.46): return [(math.sin(a) * (r if i % 2 == 0 else r * k), math.cos(a) * (r if i % 2 == 0 else r * k)) for i, a in enumerate(np.linspace(0, 2 * math.pi, 10, endpoint=False))]
def child(who):
    """The two who do as they're told: `girl`, `boy`. Shoes, two arms, a smile that's cut that way. Gold stars, to come."""
    girl = who == 'girl'; SKIN, HAIR, TOP = (0xe0a878, 0xa8481c, 0x35805a) if girl else (0xc98a5c, 0x3c2616, 0x3f74a4); g = {}; piv = {}; G = lambda n, t, at_: (g.__setitem__(who + n, t), piv.__setitem__(who + n, tuple(at_)))
    def head(P):
        m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.268, 0), V(0.098, 0.096, 0.090)), E(P, V(0, 0.224, 0.010), V(0.092, 0.056, 0.084)), 0.04); d = S_(d, E(m, V(0.056, 0.240, 0.060), V(0.028, 0.024, 0.022)), 0.015); return S_(d, E(m, V(0.098, 0.252, -0.002), V(0.012, 0.021, 0.015)), 0.006)
    def skin(T): o = felt(SKIN, 0.08, seam=0)(T); return lerp(o, col(0xd06a58), 0.62 * step(0.021, 0.012, np.hypot(np.abs(T.q[:, 0]) - 0.060, T.q[:, 1] - 0.248)) * (T.q[:, 2] > 0.02))
    up, low = split(head, KY, 0.05, grin=KG, back=-0.05); h = Thing(); h.add(solid(up, (-0.13, 0.15, -0.11), (0.13, 0.38, 0.12), 0.0054, 1700), mouthed(skin, KY, 0.05, back=-0.05, grin=KG), d=1.5); j = Thing(); j.add(solid(low, (-0.13, 0.14, -0.07), (0.13, 0.28, 0.12), 0.0054, 900), mouthed(skin, KY, 0.05, back=-0.05, tongue=(0.036, 0.034, 0.036), grin=KG), d=1.5)
    for s in (-1, 1): h.put(eye(0.0215, 0.027, 0.0150), s * 0.035, 0.292, 0.0835, s * 13, -10)
    h.add(ball(0.0125, 12), felt(0xc87850), y=0.246, z=0.090, d=1.4)
    if girl:
        def hair(P): d = X_(E(P, V(0, 0.284, -0.010), V(0.109, 0.103, 0.101)), P[:, 2] - 0.050 - 1.25 * (P[:, 1] - 0.325), 0.008); return d + 0.0026 * np.sin(np.arctan2(P[:, 0], P[:, 2] + 0.02) * 30 + 0.0 * P[:, 1])
        h.add(solid(hair, (-0.13, 0.17, -0.13), (0.13, 0.40, 0.11), 0.0058, 1300), yarn(HAIR, 1, 150, 0.35))
        for s in (-1, 1):
            t = lambda P, s=s: kp.chain(P, [V(s * 0.100, 0.300, -0.012), V(s * 0.140, 0.285, -0.008), V(s * 0.158, 0.225, 0.004), V(s * 0.150, 0.155, 0.010)], [0.018, 0.026, 0.024, 0.008], 0.012) + 0.003 * np.sin(P[:, 0] * 300 + P[:, 2] * 240); h.add(solid(t, (min(s * 0.08, s * 0.20), 0.13, -0.05), (max(s * 0.08, s * 0.20), 0.33, 0.05), 0.0052, 600), yarn(HAIR, 1, 170, 0.35)); h.add(ball(0.0185, 12, 0.7), felt(0xc03a3a), x=s * 0.112, y=0.292, z=-0.008)
    else:
        def hair(P): d = X_(E(P, V(0, 0.288, -0.012), V(0.106, 0.103, 0.099)), P[:, 2] - 0.042 - 1.5 * (P[:, 1] - 0.325), 0.008); d = X_(d, 0.245 - P[:, 1], 0.01); return S_(d, kp.chain(P, [V(0.010, 0.382, 0.010), V(0.026, 0.412, 0.014), V(0.050, 0.420, 0.018)], [0.022, 0.012, 0.004], 0.01), 0.014) + 0.0024 * np.sin(P[:, 0] * 280 + P[:, 2] * 130)
        h.add(solid(hair, (-0.13, 0.20, -0.13), (0.13, 0.44, 0.11), 0.0058, 1300), yarn(HAIR, 2, 160, 0.35))
    G('Head', h, (0, 0.165, -0.01)); G('Jaw', j, (0, KY, -0.05))
    def bod(P):
        m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.055, 0), V(0.078, 0.125, 0.060)), C(m, V(0, 0.128, 0), V(0.062, 0.118, 0), 0.030, 0.026), 0.02)
        return X_(S_(d, E(P, V(0, -0.075, 0), V(0.118, 0.085, 0.090) if girl else V(0.088, 0.085, 0.072)), 0.05), -(P[:, 1] + 0.095), 0.004)
    def dress(T):
        x, y, z = T.q.T; spot = np.hypot(np.mod(np.arctan2(x, z) * 0.095 + 0.03 * np.mod(np.floor(y / 0.036), 2), 0.060) - 0.030, np.mod(y, 0.036) - 0.018) < 0.0075; return np.where(spot[:, None], felt(0xf0e4c0)(T), felt(TOP)(T))
    def shirt(T):
        x, y, z = T.q.T; bib = (y < 0.015) | ((np.abs(x) < 0.044) & (y < 0.088) & (z > 0)) | ((np.abs(np.abs(x) - 0.038) < 0.009) & (y >= 0.08)); return np.where(bib[:, None], cloth(0x3a4a6a, nap=0.10)(T), np.where((np.mod(y, 0.034) < 0.017)[:, None], felt(0xd84a3a)(T), felt(0xe8dcc0)(T)))
    b = Thing(); b.add(solid(bod, (-0.14, -0.11, -0.11), (0.14, 0.18, 0.11), 0.0062, 1100), dress if girl else shirt, d=1.4)
    if girl: b.add(tube([(0.052 * math.sin(a), 0.150 + 0.004 * math.sin(a * 8), 0.046 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)], 0.0095, 6, closed=True), felt(0xf0e4c0))
    for s in (-1, 1): b.add(ball(0.028, 12, 0.72), felt(0x7a2a24 if girl else 0x4a3222), x=s * 0.036, y=-0.120, z=0.040)
    G('Body', b, (0, 0, 0)); own = lambda x, y: next((z for z in np.linspace(0.13, 0.0, 131) if bod(V([x, y, z]).reshape(1, 3))[0] < 0), 0.0)
    for s, n in ((-1, 'R'), (1, 'L')):
        sh, el, wr = V(s * 0.080, 0.122, 0.0), V(s * 0.140, 0.052, 0.018), V(s * 0.112, 0.090, 0.092); c = TOP if girl else 0xd84a3a; G('Arm' + n, sleeve(sh, el, 0.026, 0.022, c), sh); f = sleeve(el, wr, 0.022, 0.019, c, True, 0xf0e4c0); f.put(aimed(Thing().put(mitt(SKIN, -s), grow=0.80), wr, wr + V(-s * 0.2, 0.9, 0.15), 90 * s)); G('Fore' + n, f, el)
    badge = lambda r: Thing().add(cut(star(r), 0.007, 0.002), felt(0xe8a818, 0.08), d=2.0)
    one = V(-0.026 if girl else 0.0, 0.082, 0); one[2] = own(*one[:2]) + 0.003; G('Star', Thing().put(badge(0.036), *one, yaw=math.degrees(math.atan2(one[0], 0.09)), pitch=-6), one)
    r = np.random.default_rng(3 if girl else 8); m = Thing()
    for x, y in ((0.030, 0.100), (0.040, 0.048), (-0.044, 0.030), (0.000, 0.030), (0.066, 0.002), (-0.070, -0.014), (-0.022, -0.028), (0.030, -0.030), (-0.055, 0.075)): m.put(badge(r.uniform(0.018, 0.026)), x, y, own(x, y) + 0.003, math.degrees(math.atan2(x, 0.08)), -4, r.uniform(-25, 25))
    G('Stars', m, (0, 0, 0)); m = Thing(); top = lambda x, y: next((z for z in np.linspace(0.14, 0.0, 141) if min(head(V([x, y, z]).reshape(1, 3))[0], hair(V([x, y, z]).reshape(1, 3))[0]) < 0), 0.0)
    for x, y, q in ((0.004, 0.326, 0.020), (0.064, 0.262, 0.016), (-0.060, 0.330, 0.018), (0.058, 0.342, 0.017), (-0.066, 0.258, 0.015), (0.0, 0.196, 0.014)): m.put(badge(q), x, y, top(x, y) + 0.003, math.degrees(math.atan2(x, 0.09)), -math.degrees(math.atan2(y - 0.262, 0.09)) * 0.7, r.uniform(-25, 25))
    G('StarsH', m, (0, 0.165, -0.01)); return g, piv

def man():
    """In every shot he can be. A dark suit, dark glasses, and a smile in black thread that's all the mouth he's got."""
    PALE, SUIT = 0xd4bca2, 0x14141a; g = {}; head = person_head(PALE, 0.94, 1.06, 0.98); h = Thing(); h.add(solid(head, (-0.15, 0.22, -0.14), (0.15, 0.55, 0.15), 0.0064, 2200), felt(PALE, 0.07, seam=0), d=1.4)
    def hair(P): d = X_(E(P, V(0, 0.420, -0.010), V(0.106, 0.126, 0.110)), P[:, 2] - 0.026 - 1.7 * (P[:, 1] - 0.462), 0.006); return X_(d, 0.355 - P[:, 1], 0.01) + 0.0022 * np.sin(P[:, 0] * 240 + P[:, 2] * 40)
    h.add(solid(hair, (-0.15, 0.30, -0.15), (0.15, 0.58, 0.14), 0.0062, 1300), yarn(0x121014, 2, 170, 0.3)); h.add(ball(0.0165, 12), felt(0xc8a486), y=0.376, z=0.100, d=1.4)
    a = np.linspace(0, 2 * math.pi, 30, endpoint=False); lens = [(math.copysign(abs(math.cos(t)) ** 0.8, math.cos(t)) * 0.035, math.copysign(abs(math.sin(t)) ** 0.8, math.sin(t)) * 0.0245) for t in a]; dark = lambda T: np.broadcast_to(col(0x07070a), (len(T.q), 3)) + 0.20 * step(0.010, 0.0, np.abs(T.q[:, 0] - T.q[:, 1] * 0.6 + 0.012))[:, None] * (T.q[:, 1] > 0.002)[:, None]
    for s in (-1, 1): h.add(cut(lens, 0.008, 0.003, 60), dark, x=s * 0.041, y=0.420, z=0.103, yaw=s * 13, pitch=-6, d=2.0); h.add(rod((s * 0.074, 0.424, 0.090), (s * 0.108, 0.416, 0.0), 0.0034, 5), plain(0x0a0a0c, 0.02))
    h.add(rod((-0.012, 0.426, 0.110), (0.012, 0.426, 0.110), 0.0034, 5), plain(0x0a0a0c, 0.02))
    sm = lambda x: 0.322 + 6.0 * x * x; fz = lambda x, y: next((z for z in np.linspace(0.15, 0.0, 151) if head(V([x, y, z]).reshape(1, 3))[0] < 0), 0.0); h.add(tube([(x, sm(x), fz(x, sm(x)) + 0.0012) for x in np.linspace(-0.056, 0.056, 19)], 0.0026, 6), plain(0x120c0c, 0.02), d=1.8)
    for x in np.linspace(-0.050, 0.050, 9): y = sm(x); h.add(rod((x, y - 0.0075, fz(x, y - 0.0075) + 0.002), (x, y + 0.0075, fz(x, y + 0.0075) + 0.002), 0.0016, 4), plain(0x120c0c, 0.02), d=1.8)
    g['manHead'] = h
    def bod(P): m = P * 1.0; m[:, 0] = np.abs(P[:, 0]); d = S_(E(P, V(0, 0.06, -0.01), V(0.135, 0.230, 0.086)), C(m, V(0, 0.218, 0), V(0.122, 0.200, 0), 0.044, 0.042), 0.03); d = S_(d, C(P, V(0, 0.0, -0.01), V(0, -0.62, -0.01), 0.118, 0.105), 0.05); return X_(d, -(P[:, 1] + 0.60), 0.004)
    def suit(T):
        o = felt(SUIT, 0.16)(T); x, y, z = T.q.T; ax = np.abs(x); w = 0.050 * np.clip((y - 0.085) / 0.150, 0, 1); f = z > 0.02; o = np.where(((np.abs(ax - w - 0.030 * np.clip((y - 0.085) / 0.15, 0, 1)) < 0.0018) & f & (y > 0.085))[:, None], col(0x34343c), o); o = np.where(((ax < w) & f)[:, None], felt(0xe6e2d6, 0.05)(T), o)
        o = np.where(((ax < 0.0085 + 0.02 * np.clip(0.225 - y, 0, 0.1)) & f & (y > 0.085))[:, None], felt(0x101014, 0.05)(T), o); o = np.where(((ax < 0.0016) & f & (y <= 0.085))[:, None], col(0x000002), o); return np.where((f & (np.abs(x - 0.078) < 0.017) & (np.abs(y - 0.142) < 0.006))[:, None], felt(0xe6e2d6, 0.05)(T), o)
    b = Thing(); b.add(solid(bod, (-0.20, -0.62, -0.14), (0.20, 0.30, 0.13), 0.0085, 1700), suit, d=1.2); b.add(lathe([(0.060, 0.236), (0.068, 0.236), (0.061, 0.272), (0.055, 0.272)], 20, 60), felt(0xe6e2d6))
    b.put(sleeve((0.146, 0.200, -0.004), (0.178, 0.050, 0.010), 0.036, 0.031, SUIT)); b.put(sleeve((0.178, 0.050, 0.010), (0.166, -0.085, 0.036), 0.031, 0.026, SUIT, True, 0xe6e2d6)); b.put(aimed(mitt(PALE, 1), (0.166, -0.085, 0.036), (0.160, -0.40, 0.080), 200)); g['manBody'] = b
    # The other one's for holding out.
    sh, el, wr = V(-0.146, 0.200, -0.004), V(-0.196, 0.085, 0.060), V(-0.150, 0.105, 0.190); g['manArm'] = sleeve(sh, el, 0.036, 0.031, SUIT); f = sleeve(el, wr, 0.031, 0.026, SUIT, True, 0xe6e2d6); f.put(aimed(mitt(PALE, 1), wr, wr + V(0.10, 0.02, 0.9), 180)); g['manFore'] = f
    return g, {'manHead': (0, 0.27, -0.01), 'manBody': (0, 0, 0), 'manArm': tuple(sh), 'manFore': tuple(el)}

# ---- the stage ---------------------------------------------------------------------------------------------------------------------

CREAM, TEAL, RED = 0xd8c89c, 0x2f7a78, 0xb03a2a
HZ, DOOR, WIN = -0.80, (-0.62, 0.40, 0.80), (0.62, 0.56, 0.20, 0.76)  # the house front; the door: its middle, how wide, how high; the window: its middle, how wide, from, to
ROOM = 6.0  # where the bedroom's stood, along x
RD, RW, BED, STAND, CLOCK = (-0.78, 0.46, 0.80), (0.03, 0.46, 0.36, 0.86), (0.88, -0.60, 1.04, 0.52), (-0.33, -0.70, 0.30), (0.80, 0.90)  # in it: the door and window (as on the porch), the bed (its middle, how long, how deep), the lamp's stool, the clock
BACK = -0.90
AT = {'cap': (0, 0, 0), 'girl': (-0.36, 0, 0), 'boy': (0.36, 0, 0), 'dog': (1.98, 0.0, -0.12), 'gran': (ROOM + RW[0] - 0.045, 0.14, -1.24), 'dad': (ROOM + RD[0], 0.12, -1.22), 'man': (-1.40, 0.0, -1.10)}
def day(w=1500, h=844):
    """The sky, painted on a sheet: a fine day."""
    y = np.linspace(0, 1, h)[:, None, None]; a = np.broadcast_to(col(0x5aa4d0) * (1 - y) + col(0xd8e8dc) * y, (h, w, 3)); return img(a * (1 + 0.04 * noise(np.column_stack([np.repeat(np.arange(h), w) / 90, np.tile(np.arange(w), h) / 90, np.zeros(h * w)]), 1.0).reshape(h, w, 1)))
def redder(w=1500, h=704):
    """The other one, on a roller."""
    y, x = np.meshgrid(np.linspace(0, 1, h), np.linspace(0, 1, w), indexing='ij'); q = np.column_stack([x.ravel() * 7, y.ravel() * 14, np.zeros(h * w)]); n = noise(q, 1.0).reshape(h, w) + 0.5 * noise(q * 2.3, 1.0).reshape(h, w)
    a = col(0x4a0810) * (1 - y[..., None]) + col(0xd2381a) * y[..., None]; return img(lerp(a.reshape(-1, 3), col(0x2a0408), 0.55 * step(0.05, 0.55, n.ravel())).reshape(h, w, 3))
def curtains(R, wx, ww, w0, w1, z, left=(0.150, 0.075)):
    """Felt ones, tied back."""
    for s in (-1, 1):
        W_ = left if s < 0 else (0.150, 0.075)
        c_ = sheet(lambda u, v, s=s: (wx + s * (ww / 2 - 0.004) - s * ((u if s > 0 else 1 - u) * (W_[0] - W_[1] * np.sin(np.clip(v * 1.35, 0, 1) * math.pi) ** 2)), w1 - 0.002 - v * (w1 - w0 - 0.004), z + 0.011 * np.sin(u * 19 + s)), 26, 14, 0.004); c_ = c_ if c_.n[:len(c_.n) // 3, 2].mean() > 0 else Shape(c_.v, c_.f[:, ::-1], -c_.n)
        R.one(c_, cloth(0xd8b848, 'check', 0xe8dcb8, 0.030, uv=(0, 1), nap=0.06), d=0.9); R.one(box(0.070, 0.016, 0.030, 0.004), felt(RED), x=wx + s * (ww / 2 - 0.040), y=w1 - 0.225, z=z - 0.001)
def stage(R):
    R.one(panel(9.0, 3.6), picture(day(), 9.0, 3.6, old=0), y=1.05, z=-1.95, d=0.45); a = np.linspace(0, 2 * math.pi, 44, endpoint=False)
    R.one(cut([(math.cos(t) * (0.27 if i % 2 else 0.205), math.sin(t) * (0.27 if i % 2 else 0.205)) for i, t in enumerate(np.linspace(0, 2 * math.pi, 28, endpoint=False))], 0.010, 0.002), felt(0xe89a20), x=-1.80, y=1.12, z=-1.93, d=0.7); R.one(cut([(math.cos(t) * 0.185, math.sin(t) * 0.185) for t in a], 0.014, 0.004, 60), felt(0xf2c838), x=-1.80, y=1.12, z=-1.915, d=0.7)
    for x, y, k in ((-1.30, 0.86, 0.8), (1.52, 1.12, 1.0), (2.45, 0.80, 0.85), (0.4, 1.66, 1.1)):  # clouds
        puffs = [(-0.20, 0.0, 0.085), (-0.09, 0.055, 0.115), (0.05, 0.075, 0.130), (0.17, 0.02, 0.095)]; top = [max([py + math.sqrt(max(r * r - (q - px) ** 2, 0)) for px, py, r in puffs if abs(q - px) < r] + [-0.06]) for q in np.linspace(-0.28, 0.26, 40)]; R.one(cut([(q * k, h * k) for q, h in zip(np.linspace(-0.28, 0.26, 40), top)] + [(0.26 * k, -0.075 * k), (-0.28 * k, -0.075 * k)], 0.012, 0.003, 60), felt(0xf0ece0), x=x, y=y, z=-1.925, d=0.7)
    t = Thing().add(panel(9.0, 3.0), picture(redder(), 9.0, 3.0, old=0), d=0.5); t.add(rod((-4.5, -1.5, 0.01), (4.5, -1.5, 0.01), 0.020, 8), wood(0x6a4a2a, 0, 0.0)); group(R, 'redsky', t, (0, 0, 0), (0, 1.32, -1.87))
    for c, z, y0, amp, k, ph in ((0x24584a, -1.80, 0.42, 0.13, 2.1, 0.4), (0x2f7050, -1.62, 0.22, 0.10, 2.9, 2.0)):
        xs = np.linspace(-4.4, 4.4, 74); R.one(cut([(x, y0 + amp * math.sin(x * k + ph)) for x in xs] + [(4.4, -0.7), (-4.4, -0.7)], 0.012, 0.003, 60), felt(c, 0.12), z=z, d=0.4)
    for x, s, c in ((-1.98, 1.0, 0x2c6a44), (2.62, 1.0, 0x2c6a44), (-2.30, 1.25, 0x24583c)):  # hedges on a stick
        r = np.random.default_rng(int(abs(x) * 100)); t = np.linspace(0, math.pi, 30); R.one(cut([(math.cos(b) * 0.30 * s * (1 + 0.06 * math.sin(b * 11)), math.sin(b) * 0.46 * s * (1 + 0.06 * math.sin(b * 11))) for b in t] + [(-0.30 * s, -0.5), (0.30 * s, -0.5)], 0.014, 0.004, 60), felt(c, 0.16), x=x, y=0.0, z=-1.20, d=0.6)
    for i in range(12): x = 1.36 + i * 0.125; R.one(cut([(-0.042, -0.62), (0.042, -0.62), (0.042, 0.20), (0, 0.27), (-0.042, 0.20)], 0.016, 0.004), felt(0xe8e2d0, 0.08), x=x, y=0.012 * math.sin(i * 2.3), z=-0.78, roll=1.6 * math.sin(i * 3.1), d=0.9)
    for y in (0.02, 0.15): R.one(box(1.50, 0.035, 0.012, 0.003), felt(0xdcd6c4, 0.08), x=2.05, y=y, z=-0.796, d=0.8)
    # The house: a front, and a room behind its window the size of a cupboard.
    dx, dw, dh = DOOR; wx, ww, w0, w1 = WIN; L_, R_, TOP = -1.12, 1.16, 1.04
    boards = wood(CREAM, 0, 0.082, vary=0.05, gap=0.42, wear=0, grain=0.25); holes = [(dx - dw / 2, dx + dw / 2, -0.6, dh), (wx - ww / 2, wx + ww / 2, w0, w1)]
    R.one(lining('z', HZ, L_, R_, -0.6, TOP, 1, holes), boards, d=1.0)
    for x in (L_ + 0.02, R_ - 0.02): R.one(box(0.055, TOP + 0.6, 0.03, 0.004), painted(TEAL, chips=0.2, scuff=0), x=x, y=-0.6, z=HZ + 0.015)
    trim = painted(TEAL, 0x4a3a28, chips=0.25, scuff=0)
    for x in (-1, 1): R.one(box(0.045, dh + 0.6, 0.030, 0.004), trim, x=dx + x * (dw / 2 + 0.022), y=-0.6, z=HZ + 0.014); R.one(box(0.042, w1 - w0 + 0.06, 0.032, 0.004), trim, x=wx + x * (ww / 2 + 0.020), y=w0 - 0.03, z=HZ + 0.016)
    R.one(box(dw + 0.16, 0.05, 0.036, 0.004), trim, x=dx, y=dh, z=HZ + 0.016); R.one(box(ww + 0.15, 0.05, 0.036, 0.004), trim, x=wx, y=w1, z=HZ + 0.018); R.one(box(ww + 0.18, 0.030, 0.090, 0.006), trim, x=wx, y=w0 - 0.030, z=HZ + 0.045)
    R.one(box(0.016, w1 - w0, 0.016, 0.003), trim, x=wx + 0.13, y=w0, z=HZ - 0.006); R.one(box(ww, 0.016, 0.016, 0.003), trim, x=wx, y=w1 - 0.16, z=HZ - 0.006)
    R.one(panel(0.88, 1.3), cloth(0x8a4a3a, 'stripe', 0xa8664a, 0.07, uv=(1, 0)), x=wx, y=0.45, z=HZ - 0.40, d=0.6); R.one(panel(0.7, 1.7), plain(0x050406, 0.02), x=dx, y=0.2, z=HZ - 0.55, d=0.15)
    for s in (-1, 1): R.one(lining('x', wx + s * 0.44, HZ - 0.40, HZ - 0.005, -0.2, 1.05, -s), cloth(0x7a3e32, nap=0.05), d=0.4); R.one(lining('x', dx + s * 0.30, HZ - 0.55, HZ - 0.03, -0.6, 1.0, -s), plain(0x0a0808, 0.02), d=0.12)
    curtains(R, wx, ww, w0, w1, HZ - 0.035)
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
    # The rail they stand behind: boards, and a sign cut out of felt.
    F = 0.17; R.one(box(5.6, 0.05, 0.10, 0.012), trim, y=-0.048, z=F); R.one(lining('z', F, -2.8, 2.8, -1.4, -0.03, 1), wood(0xe0d4b4, 1, 0.105, vary=0.05, gap=0.5, wear=0, grain=0.2), d=1.0); R.one(flat(-2.8, 2.8, -0.70, F - 0.02, -0.14), plain(0x1a1614), d=0.2)
    bw, bh = 1.10, 0.44; s = Sign(1760, 704, 0x23468c); s.rect(14, 14, 1746, 690, None, 0xe8c04a, 14)
    W1 = ('CAPTAIN', 0xf0c848, 176, 168), ('PORCHLIGHT', 0xf4e8c8, 236, 372)
    for w, c, px, y in W1:
        f = font('sans', px); wide = sum(f.getlength(k) for k in w) + 10 * (len(w) - 1); x = 880 - wide / 2
        for i, k in enumerate(w): up = -20 * math.sin(math.pi * (i + 0.5) / len(w)); s.d.text((x + 8, y + up + 9), k, font=f, fill=hx(0x0e1c40), anchor='lm'); s.d.text((x, y + up), k, font=f, fill=hx(c), anchor='lm'); x += f.getlength(k) + 10
    s.text('When They Come Home', 880, 574, 150, 0xf2a4ac, 'slant', wide=1540); R.one(cut([(-bw / 2 + 0.03, -bh / 2), (bw / 2 - 0.03, -bh / 2), (bw / 2, -bh / 2 + 0.03), (bw / 2, bh / 2 - 0.03), (bw / 2 - 0.03, bh / 2), (-bw / 2 + 0.03, bh / 2), (-bw / 2, bh / 2 - 0.03), (-bw / 2, -bh / 2 + 0.03)], 0.022, 0.005), picture(s.im, bw, bh, back=0x1a2c58, old=0.05), y=-0.345, z=F + 0.02, d=1.8)
def bedroom(R):
    """Where the rest of it's shown: a door with a bolt, a lamp, a window, a clock, and a bed with room underneath."""
    X = ROOM; dx, dw, dh = RD; wx, ww, w0, w1 = RW; L_, R_, TOP, F_ = -1.24, 1.50, 1.60, 1.0; dx += X; wx += X; trim = painted(TEAL, 0x4a3a28, chips=0.12, scuff=0)
    def paper(T):  # little stars, in rows
        u, y = (T.q[:, 0], T.q[:, 1]) if abs(T.n[0, 2]) > 0.5 else (T.q[:, 2], T.q[:, 1]); k = np.floor(y / 0.115); a, b = np.mod(u + 0.0575 * np.mod(k, 2), 0.115) - 0.0575, np.mod(y, 0.115) - 0.0575; r, t = np.hypot(a, b), np.arctan2(a, b); return np.where((r < 0.0105 * (1 + 0.42 * np.cos(5 * t)))[:, None], felt(0xf0dc9c, 0.05)(T), felt(0x7fa6b8, 0.07)(T))
    holes = [(dx - dw / 2, dx + dw / 2, 0, dh), (wx - ww / 2, wx + ww / 2, w0, w1)]; R.one(lining('z', BACK, X + L_, X + R_, 0, TOP, 1, holes), paper, d=1.0)
    for x, f in ((L_, 1), (R_, -1)): R.one(lining('x', X + x, BACK, F_, 0, TOP, f), paper, d=0.6)
    R.one(flat(X + L_, X + R_, BACK - 0.03, F_, 0), wood(0xa8784a, 0, 0.115, vary=0.10, gap=0.5, wear=0, grain=0.3), d=1.0); a = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    R.one(cut([(math.cos(t) * 0.46, math.sin(t) * 0.22) for t in a], 0.010, 0.003, 60), lambda T: np.where((np.mod(np.hypot(T.q[:, 0] / 0.46, T.q[:, 1] / 0.22), 0.34) < 0.17)[:, None], felt(0xc85a4a)(T), felt(0xe8d8b0)(T)), x=X - 0.18, y=0.006, z=-0.16, pitch=-90, d=1.0)
    for a_, b_ in ((L_, dx - X - dw / 2 - 0.045), (dx - X + dw / 2 + 0.045, R_)): R.one(box(b_ - a_, 0.055, 0.016, 0.003), trim, x=X + (a_ + b_) / 2, z=BACK + 0.008)
    for x in (-1, 1): R.one(box(0.045, dh + 0.045, 0.030, 0.004), trim, x=dx + x * (dw / 2 + 0.022), z=BACK + 0.014); R.one(box(0.042, w1 - w0 + 0.06, 0.032, 0.004), trim, x=wx + x * (ww / 2 + 0.020), y=w0 - 0.03, z=BACK + 0.016)
    R.one(box(dw, 0.045, 0.030, 0.004), trim, x=dx, y=dh, z=BACK + 0.014); R.one(box(ww + 0.12, 0.045, 0.036, 0.004), trim, x=wx, y=w1, z=BACK + 0.018); R.one(box(ww + 0.14, 0.028, 0.080, 0.006), trim, x=wx, y=w0 - 0.028, z=BACK + 0.040)
    R.one(box(0.014, w1 - w0, 0.014, 0.003), trim, x=wx + 0.105, y=w0, z=BACK - 0.008); R.one(box(ww, 0.014, 0.014, 0.003), trim, x=wx, y=(w0 + w1) / 2 + 0.02, z=BACK - 0.008); curtains(R, wx, ww + 0.10, w0 - 0.02, w1 + 0.01, BACK + 0.050, (0.110, 0.050))
    # The bed, from its side. There's plenty of room.
    bx, bz, bl, bd = BED; bx += X; bw = wood(0xb06a3a, 1, wear=0, grain=0.35)
    for x, h in ((-1, 0.52), (1, 0.70)):
        for z in (-1, 1): R.one(box(0.050, h, 0.050, 0.008), bw, x=bx + x * (bl / 2 + 0.01), z=bz + z * (bd / 2 - 0.025)); R.one(ball(0.034, 12), bw, x=bx + x * (bl / 2 + 0.01), y=h - 0.004, z=bz + z * (bd / 2 - 0.025))
        R.one(box(0.026, h - 0.40, 0.44, 0.006), bw, x=bx + x * (bl / 2 + 0.01), y=0.36, z=bz)
    R.one(box(bl, 0.070, 0.030, 0.006), bw, x=bx, y=0.325, z=bz + bd / 2 - 0.015); R.one(box(bl - 0.02, 0.012, bd - 0.05, 0.002), plain(0x2a1c14), x=bx, y=0.330, z=bz, d=0.5); R.one(pillow(bl - 0.02, 0.115, bd - 0.02, 0.35, 28, 8), felt(0xe0dccc), x=bx, y=0.375, z=bz, d=0.8); R.one(pillow(0.26, 0.095, 0.36, 0.55, 20, 8), felt(0xf2eee0), x=bx + 0.36, y=0.470, z=bz, roll=8, d=1.2)
    QC = [col(c) for c in (0xd8a428, 0xc0504a, 0x3f74a4, 0xe8dcc0, 0x5a8a5a)]
    def quilt(T): i, k = np.floor(T.q[:, 0] / 0.105).astype(int), np.floor((T.q[:, 2] + T.q[:, 1] * 1.0) / 0.105).astype(int); c = np.array(QC)[(i * 2 + k * 3) % 5]; e = np.minimum(np.abs(np.mod(T.q[:, 0] / 0.105, 1) - 0.0), 1 - np.mod(T.q[:, 0] / 0.105, 1)) * 0.105; return c * (1 + 0.10 * noise(T.q + 2, 200) + 0.08 * fbm(T.q, 9))[:, None] * (1 - 0.45 * step(0.004, 0.001, e) * (np.mod(T.q[:, 2] * 70 + T.q[:, 1] * 70, 1) < 0.6))[:, None]
    q = sheet(lambda u, v: ((u - 0.5) * 0.80, np.where(v < 0.66, 0.012 + 0.010 * np.sin(u * 17) * np.sin(v * 11), 0.012 - (v - 0.66) / 0.34 * 0.150 + 0.0 * u), np.where(v < 0.66, -bd / 2 + v / 0.66 * (bd + 0.012), bd / 2 + 0.012 + 0.012 * np.sin(u * 40) * (v - 0.66) / 0.34)), 44, 16, 0.010); R.one(q, quilt, x=bx - 0.11, y=0.482, z=bz, d=1.1)
    # The stool, and what its lamp stands on; the shade's a piece of its own, to light.
    sx, sz, sh = STAND; sx += X; R.one(lathe([(0, sh - 0.022), (0.098, sh - 0.022), (0.102, sh - 0.012), (0.098, sh), (0, sh)], 24, 50), bw, x=sx, z=sz)
    for i in range(3): t = i * 2.094 + 0.5; R.one(rod((0.052 * math.sin(t), sh - 0.02, 0.052 * math.cos(t)), (0.084 * math.sin(t), 0, 0.084 * math.cos(t)), 0.012, 8), bw, x=sx, z=sz)
    R.one(lathe([(0, 0), (0.042, 0), (0.044, 0.010), (0.020, 0.022), (0.030, 0.052), (0.018, 0.084), (0.008, 0.092), (0.008, 0.116), (0, 0.116)], 20, 50), felt(0x3f8a86), x=sx, y=sh, z=sz, d=1.3)
    group(R, 'shade', Thing().add(lathe([(0.075, 0), (0.079, 0.001), (0.048, 0.098), (0.045, 0.098), (0.044, 0.094), (0.073, 0.004)], 26, 50), lambda T: col(0xf6dca0) * (0.97 + 0.05 * noise(T.q, 90))[:, None], d=1.4), (0, 0, 0), (sx, sh + 0.098, sz)); R.lamp(sx, sh + 0.15, sz + 0.05, 0.40, 0.55, (1.2, 1.0, 0.70))
    # A clock, with nothing but the hours on it.
    cx, cy = CLOCK; cx += X; f = Sign(420, 420, 0xf4ecd4)
    for i in range(12): t = i * math.pi / 6; f.text(str(i or 12), 210 + 162 * math.sin(t), 210 - 162 * math.cos(t), 62, 0x1a2434, 'sans')
    disc = [(math.cos(t) * 0.122, math.sin(t) * 0.122) for t in a]; R.one(cut(disc, 0.020, 0.004, 60), picture(f.im, 0.236, 0.236, back=0xf4ecd4, old=0.03), x=cx, y=cy, z=BACK + 0.022, d=2.2); R.one(tube([(0.126 * math.cos(t), 0.126 * math.sin(t), 0) for t in a], 0.013, 10, closed=True), felt(0xc0403a), x=cx, y=cy, z=BACK + 0.030)
    for n, w, l, z in (('hour', 0.011, 0.055, 0.036), ('minute', 0.007, 0.088, 0.041)): group(R, n, Thing().add(cut([(-w / 2, -0.016), (w / 2, -0.016), (w / 2, l * 0.8), (0, l), (-w / 2, l * 0.8)], 0.004, 0.001), felt(0x14181f, 0.04), d=1.8), (0, 0, 0), (cx, cy, BACK + z))
    # The door: a pane in it with a blind down, a bolt; and whoever's behind it, on the blind.
    t = door_panel(dw, dh, RED, 0x4a3a28, 1, 0.10); py = 0.565; pw, ph = 0.27, 0.30
    for x in (-1, 1): t.add(box(0.022, ph + 0.044, 0.018, 0.003), trim, x=x * (pw / 2 + 0.011), y=py - ph / 2 - 0.022, z=0.010)
    for y in (-1, 1): t.add(box(pw, 0.022, 0.018, 0.003), trim, y=py + y * (ph / 2 + 0.011) - 0.011, z=0.010)
    PIVOTS['rdoor'] = [dx - dw / 2, 0, BACK]; R.add(t, dx, 0, BACK, group='rdoor'); near = lambda z: (dx, py, BACK + z)
    group(R, 'blind', Thing().add(panel(pw, ph), lambda T: col(0xf4dca4) * (1 - 0.10 * step(0.0022, 0.0006, np.abs(np.mod(T.q[:, 1], 0.030) - 0.015)) - 0.22 * np.clip(np.hypot(T.q[:, 0] / 0.17, (T.q[:, 1] - 0.03) / 0.19) - 0.35, 0, 1))[:, None], d=1.4), (0, 0, 0), near(0.013))
    dim = lambda T: np.broadcast_to(col(0x3a2412), (len(T.q), 3)); hd = [(-0.034 + 0.050 * math.sin(t) * (1 + 0.04 * math.sin(3 * t)), 0.020 + (0.064 + 0.010 * max(0.0, math.cos(t)) ** 0.5 + 0.003 * math.sin(t * 11) * (math.cos(t) > 0.2)) * math.cos(t)) for t in a]; group(R, 'shadow', Thing().add(cut(hd, 0.001), dim).add(cut([(-0.056, -0.030), (-0.012, -0.030), (-0.008, -0.062), (0.060, -0.084), (0.080, -0.1495), (-0.1345, -0.1495), (-0.1345, -0.090), (-0.060, -0.062)], 0.001), dim), (0, 0, 0), near(0.0150))
    hand = [(-0.013, -0.02), (0.013, -0.02), (0.012, 0.085), (0.022, 0.104), (0.040, 0.112), (0.042, 0.122), (0.028, 0.124), (0.027, 0.166), (0.018, 0.168), (0.015, 0.136), (0.010, 0.176), (0.000, 0.176), (-0.001, 0.137), (-0.009, 0.168), (-0.018, 0.164), (-0.015, 0.110)]
    group(R, 'shadowArm', Thing().add(cut(hand, 0.001), dim), (0, 0, 0), (dx + 0.066, py - 0.105, BACK + 0.0162))
    m = metal(0xc0a050, brushed=0.1); by = 0.34; t.parts = []; t.add(box(0.075, 0.012, 0.012, 0.004), m, y=-0.006, z=0.006); t.add(ball(0.011, 10), m, x=-0.020, y=-0.011, z=0.018); group(R, 'bolt', t, (0, 0, 0), (dx + dw / 2 - 0.060, by, BACK + 0.018))
    for x, g_ in ((dw / 2 + 0.024, 'room'), (dw / 2 - 0.034, 'rdoor')): R.one(box(0.018, 0.034, 0.026, 0.004), m, x=dx + x, y=by - 0.017, z=BACK + 0.026, group=g_)
    # Outside: a sheet of weather, and rain on strings.
    y, x = np.meshgrid(np.linspace(1, 0, 400), np.linspace(-1.7, 1.7, 700), indexing='ij'); sky = lerp(np.broadcast_to(col(0xa8b4bc), (y.size, 3)), col(0x68788a), y.ravel()); h1, h2 = 0.42 + 0.06 * np.sin(x * 3 + 1), 0.30 + 0.05 * np.sin(x * 4.4); sky = np.where((y < h1).ravel()[:, None], col(0x5a7068), sky); sky = np.where((y < h2).ravel()[:, None], col(0x445a4c), sky)
    group(R, 'out', Thing().add(panel(3.4, 2.4), picture(img(np.pad(sky.reshape(400, 700, 3), ((0, 80), (0, 0), (0, 0)), mode='edge')), 3.4, 2.4, old=0), d=0.5), (0, 0, 0), (X - 0.2, 0.42, -2.05)); r = np.random.default_rng(4); w = Thing(); wool = yarn(0x5f86b8, 1, 200)
    for i in range(20):
        x = -0.56 + i * 0.066 + r.uniform(-0.012, 0.012); z = -1.02 if i % 3 == 0 else (-1.46 if i % 3 == 1 else -1.62); o = r.uniform(0, 0.20); w.add(rod((x, -0.7, z), (x, 1.9, z), 0.0017, 4), wool, d=0.5)
        for k in range(13): w.add(ball(0.0085, 5, 1.7), wool, x=x, y=-0.7 + o + k * 0.20, z=z, d=0.6)
    group(R, 'rain', w, (0, 0, 0), (X, 0, 0))

GHOSTS = ('girlStar', 'girlStars', 'girlStarsH', 'boyStar', 'boyStars', 'boyStarsH', 'shadow', 'shadowArm', 'redsky', 'rain', 'hour', 'minute', 'bolt', *(k + s for k in ('capLid', 'capLow', 'capBrow') for s in 'RL'))  # not always there, so they leave no shade on anything
def cast():
    yield 'cap', *captain(); yield 'girl', *child('girl'); yield 'boy', *child('boy'); yield 'dog', *dog(); yield 'gran', *grandma(); yield 'dad', *dad(); yield 'man', *man()

if __name__ == '__main__':
    R = Room('porchlight', 2048, eyes((-0.9, 2.4, 0.9, 3.2), (ROOM - 0.9, ROOM + 1.0, -0.2, 1.6), step=0.6, heights=(-0.1, 0.35, 0.8)), {'pivots': PIVOTS, 'ghosts': GHOSTS})
    stage(R); bedroom(R)
    for who, g, piv in cast():
        for n, t in g.items(): group(R, n, t, piv[n], AT[who])
    R.bake(sys.argv[1] if len(sys.argv) > 1 else None, ao=0.72, reach=0.5)
