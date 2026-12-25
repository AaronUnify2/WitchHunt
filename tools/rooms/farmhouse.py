"""The Pruitts' farmhouse: a family that got up from the table. x: to your left as you come in at the door (it's the farm
model's own, src/render/pruittFarmModel.js: the encounter's x turned round), z on into the house, y 0 the ground; the floor's
FL up. Its groups: 'journal' and 'shotgun' (Tom takes them), 'dial' (the stereo's, lit while it's on), 'glow' (the lamp's),
'pane' (the windows). Its header's 'earlTv': where the picture goes on Earl's set: x, y, z, its yaw, how wide, how tall."""
import sys
from pieces import *
from prints import *

FL, H = 0.104, 2.695                             # the floor, the ceiling
S, N, E, W = 1.56, 8.44, 2.06, 11.94             # the walls' inside faces: the front, the back, the right hand as you come in, the left
PM, PK = 7.86, 7.94                              # the partition's: the big room's, the children's
DOOR, INNER = (5.475, 6.525), (4.725, 5.675)     # the front door's gap (x), and the one to the children's room (z)
OPEN = (4.2, 5.5, 1.0, 2.1)                      # the children's window: z, y
CREAM, TRIM, GREEN = 0x57543f, 0x5c5642, 0x46523f
R = Room('farmhouse', 2048, eyes((2.9, 7.3, 2.2, 7.3), (8.5, 11.4, 2.5, 6.2), (5.7, 6.3, 0.2, 1.2), (13.0, 14.5, 3.5, 6.2)))

# ---- the shell --------------------------------------------------------------------------------------------------------------
def shell(shape, paint, d=0.6): shape.again(); R.one(shape, paint, d=d)
def sprigs(base=0x5e553d, petal=0x6a2f22, leaf=0x46543a, size=0.21):
    """Papered: a small red flower and its two leaves, over and over, gone brown toward the ceiling."""
    def f(T):
        u = np.where(np.abs(T.w[:, 0]) > 0.5, T.p[:, 2], T.p[:, 0]) / size; v = T.p[:, 1] / (size * 0.9); j = np.floor(v); a = np.mod(u + 0.5 * np.mod(j, 2), 1) - 0.5; b = np.mod(v, 1) - 0.5; r, t = np.hypot(a, b - 0.08), np.arctan2(b - 0.08, a)
        o = np.broadcast_to(rgb(base), (len(u), 3)) * (1 + 0.05 * noise(T.p, 6))[:, None]; o = o * np.where(np.abs(np.mod(u * 2, 1) - 0.5) < 0.06, 0.93, 1)[:, None]
        for s in (-1, 1): q = np.hypot((a - s * 0.13) * 0.7 + (b + 0.12) * 0.7 * s, ((b + 0.12) * 0.7 - (a - s * 0.13) * 0.7 * s) * 2.2); o = np.where((q < 0.12)[:, None], rgb(leaf), o)
        o = np.where((r < 0.135 + 0.035 * np.cos(5 * t))[:, None], rgb(petal), o); o = np.where((r < 0.05)[:, None], rgb(0x8a7434), o)
        return o * (1 - 0.22 * step(2.1, 2.7, T.p[:, 1]) * (0.5 + 0.5 * noise(T.p, 2.2)))[:, None]
    return f
def room_wall(paper):
    w = painted(CREAM, 0x33281c, 0.25, scuff=0.5)
    def f(T):
        y = T.p[:, 1]; u = np.where(np.abs(T.w[:, 0]) > 0.5, T.p[:, 2], T.p[:, 0]); g = np.abs(np.mod(u / 0.115, 1) - 0.5); board = w(T) * (1 - 0.45 * step(0.43, 0.49, g) + 0.05 * np.sin(np.floor(u / 0.115) * 9.1))[:, None]
        o = np.where((y < FL + 0.86)[:, None], board, paper(T)); return o * (1 - 0.30 * step(FL + 0.45, FL, y) * (0.6 + 0.4 * noise(T.p, 2.5)))[:, None]
    return f
big, small = room_wall(sprigs()), room_wall(plaster(0x4a5355, 0.3))
WIN = [('z', S, 3.6, 1, big), ('z', N, 4.0, -1, big), ('z', S, 9.7, 1, small)]
hole = lambda u: (u - 0.48, u + 0.48, 1.07, 2.03)
door_ = (*DOOR, 0, FL + 2.05); inner_ = (*INNER, 0, FL + 2.0)
shell(lining('z', S, E, PM, FL, H, 1, [door_, hole(3.6)]), big); shell(lining('z', N, E, PM, FL, H, -1, [hole(4.0)]), big); shell(lining('x', E, S, N, FL, H, 1), big); shell(lining('x', PM, S, N, FL, H, -1, [inner_]), big)
shell(lining('z', S, PK, W, FL, H, 1, [hole(9.7)]), small); shell(lining('z', N, PK, W, FL, H, -1), small); shell(lining('x', W, S, N, FL, H, -1, [OPEN]), small); shell(lining('x', PK, S, N, FL, H, 1, [inner_]), small)
FLOOR = wood(0x54402a, 0, 0.17, knots=0.2, vary=0.30, wear=0, gap=0.8)
def trodden(T):
    """Boards, paler where they've walked: from the door to the table, the stove, the children's door."""
    x, z = T.p[:, 0], T.p[:, 2]
    def way(a, b): a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((x - a[0]) * d[0] + (z - a[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(x - a[0] - d[0] * t, z - a[1] - d[1] * t)
    d = np.minimum.reduce([way((6, 1.5), (6.3, 4.6)), way((6.3, 4.6), (6.0, 7.2)), way((6.0, 7.2), (3.4, 7.3)), way((6.3, 5.0), (8.4, 5.2))]); return FLOOR(T) * (1 + 0.26 * step(0.45, 0.05, d + 0.12 * noise(T.p, 3)))[:, None]
MOON = np.array([1.0, 0.62, -0.10])
def by_window(T):
    """The children's floor: the window's own shape lying on it."""
    p = T.p; t = (12.0 - p[:, 0]) / MOON[0]; y, z = p[:, 1] + t * MOON[1], p[:, 2] + t * MOON[2]; e = 0.05; m = step(OPEN[0] - e, OPEN[0] + e, z) * step(OPEN[1] + e, OPEN[1] - e, z) * step(OPEN[2] - e, OPEN[2] + e, y) * step(OPEN[3] + e - 0.4, OPEN[3] - e - 0.4, y)
    return FLOOR(T) * (0.92 + m[:, None] * [0.55, 0.8, 1.1])
shell(flat(E, PM, S, N, FL), trodden, 0.8); shell(flat(PK, W, S, N, FL), by_window, 0.8); shell(flat(PM, PK, *INNER, FL), FLOOR, 0.8)
ceil = painted(0x4c4836, 0x2c2418, 0.15, scuff=0.1)
def boards_(T): g = np.abs(np.mod(T.p[:, 2] / 0.14, 1) - 0.5); return ceil(T) * (1 - 0.4 * step(0.44, 0.49, g))[:, None]
shell(flat(E, PM, S, N, H, up=False), boards_, 0.4); shell(flat(PK, W, S, N, H, up=False), boards_, 0.4)
tx, ty, tz = (painted(TRIM, 0x33281c, 0.5) for _ in range(3))
def rail(axis, at, a, b, f):
    for y, h, o in ((FL, 0.13, 0.020), (FL + 0.85, 0.05, 0.030)):
        if axis == 'z': R.one(box(b - a, h, o, 0.005), tx, x=(a + b) / 2, y=y, z=at + f * o / 2)
        else: R.one(box(o, h, b - a, 0.005), tx, x=at + f * o / 2, y=y, z=(a + b) / 2)
J = 0.09
for a, b in ((E, DOOR[0] - J), (DOOR[1] + J, PM)): rail('z', S, a, b, 1)
rail('z', N, E, PM, -1); rail('x', E, S, N, 1); rail('z', S, PK, W, 1); rail('z', N, PK, W, -1); rail('x', W, S, N, -1)
for at, f in ((PM, -1), (PK, 1)):
    for a, b in ((S, INNER[0] - J), (INNER[1] + J, N)): rail('x', at, a, b, f)
# The doorways' frames; up the inner one's, how tall they were, every birthday.
for s, x in ((-1, DOOR[0]), (1, DOOR[1])): R.one(box(J, 2.05 + J, 0.032, 0.006), ty, x=x + s * J / 2, y=FL, z=S + 0.016)
R.one(box(DOOR[1] - DOOR[0], J, 0.032, 0.006), tx, x=6, y=FL + 2.05, z=S + 0.016); R.one(box(DOOR[1] - DOOR[0], 0.02, 0.20, 0.004), wood(0x54402a, 0, wear=1), x=6, y=FL - 0.012, z=S - 0.08)
for at, f in ((PM, -1), (PK, 1)):
    for s, z in ((-1, INNER[0]), (1, INNER[1])): R.one(box(0.032, 2.0 + J, J, 0.006), ty, x=at + f * 0.016, y=FL, z=z + s * J / 2)
    R.one(box(0.032, J, INNER[1] - INNER[0], 0.006), tz, x=at + f * 0.016, y=FL + 2.0, z=5.2)
for s, z in ((-1, INNER[0]), (1, INNER[1])): R.one(box(PK - PM + 0.01, 2.0, 0.02, 0.002), ty, x=7.9, y=FL, z=z + s * 0.006)
R.one(box(PK - PM + 0.01, 0.02, 0.95, 0.002), tz, x=7.9, y=FL + 1.99, z=5.2)
mk = Sign(80, 720, 0x5c5642)
for i, (y, c) in enumerate(((0.06, 0), (0.17, 1), (0.24, 0), (0.36, 1), (0.43, 0), (0.52, 1), (0.60, 0), (0.74, 1), (0.90, 1))): mk.line([(6, 720 * (1 - y)), (46, 720 * (1 - y) - 2)], (0x7a1f14, 0x20305e)[c], 5); mk.scrawl(50, 720 * (1 - y), 76, 1, 14, 0x241c14, i, 2)
R.one(panel(0.08, 0.72), picture(mk.im, 0.08, 0.72, back=TRIM), x=PM - 0.0335, y=FL + 1.12, z=INNER[0] - J / 2, yaw=-90, d=2.6)
# The front door, thrown right back against the wall.
def front_door(w=0.99, h=2.02):
    t = Thing(); p = painted(0x33452f + 0x060400, 0x5a4a34, 0.8, scuff=0.3); t.add(box(w, h, 0.036, 0.005), p)
    for x in (-0.24, 0.24):
        for y, k in ((0.20, 0.62), (0.98, 0.84)): t.add(box(0.36, k, 0.012, 0.005), p, x=x, y=y, z=0.021)
    t.add(ball(0.030, 10), metal(BRASS), x=-w / 2 + 0.07, y=0.96, z=0.05); return t.add(box(0.045, 0.16, 0.008, 0.003), metal(BRASS), x=-w / 2 + 0.07, y=0.91, z=0.021)
a_ = 13; R.add(front_door(), 6.56 + 0.495 * math.cos(math.radians(a_)), FL + 0.008, S + 0.055 + 0.495 * math.sin(math.radians(a_)), 180 - 180 - a_)
CH, CH2 = 0x5a2a20, 0x72684e
if __name__ == '__main__':
    hang_window(R, 'z', S, 3.6, 1, 11, y=1.55, w=0.96, h=0.96, hang=1.22, cloth_=(CH, CH2), trim=TRIM); hang_window(R, 'z', N, 4.0, -1, 12, y=1.55, w=0.96, h=0.96, hang=0.62, cloth_=(CH, CH2), drawn=0.40, trim=TRIM); hang_window(R, 'z', S, 9.7, 1, 13, y=1.55, w=0.96, h=0.96, hang=1.22, cloth_=(0x2e4458, 0x4a5a5e), kind='stripe', trim=TRIM)

# ---- supper ------------------------------------------------------------------------------------------------------------------
TX, TZ, TH, TA = 4.9, 4.7, 0.755, -5
def cloth_over(w, d, drop=0.17):
    """The gingham on the table: flat on top, hanging in folds round the edge, its corners in points."""
    def f(u, v):
        x, z = (u - 0.5) * (w + 2 * drop), (v - 0.5) * (d + 2 * drop); ox, oz = np.clip(np.abs(x) - w / 2, 0, None), np.clip(np.abs(z) - d / 2, 0, None); o = np.hypot(ox, oz); fold = 0.014 * np.sin((x * (oz > 0) + z * (ox > 0)) * 26) * np.clip(o / 0.06, 0, 1)
        return np.sign(x) * (np.minimum(np.abs(x), w / 2) + (0.012 + fold) * (ox > 0) + 0.02 * np.minimum(ox, oz) / 0.1), 0.004 - o, np.sign(z) * (np.minimum(np.abs(z), d / 2) + (0.012 + fold) * (oz > 0) + 0.02 * np.minimum(ox, oz) / 0.1)
    s = sheet(f, 30, 20); u, v = np.meshgrid(np.linspace(0, 1, 31), np.linspace(0, 1, 21), indexing='ij'); return s, w + 2 * drop, d + 2 * drop
def table_cloth():
    s, a, b = cloth_over(1.62, 0.96); q = s.v.copy(); drop = 0.004 - s.v[:, 1]; q[:, 0] = np.sign(s.v[:, 0]) * (np.minimum(np.abs(s.v[:, 0]), 0.81) + np.where(np.abs(s.v[:, 0]) > 0.81, drop, 0)); q[:, 2] = np.sign(s.v[:, 2]) * (np.minimum(np.abs(s.v[:, 2]), 0.48) + np.where(np.abs(s.v[:, 2]) > 0.48, drop, 0)); q[:, 1] = 0; s.q = q
    if s.n[np.argmax(s.v[:, 1] - np.abs(s.v[:, 0]) - np.abs(s.v[:, 2])), 1] < 0: s = Shape(s.v, s.f[:, ::-1], -s.n); s.q = q
    back = Shape(s.v, s.f[:, ::-1], -s.n); back.q = q; g = cloth(0x642a20, 'check', 0x86795c, 0.072, uv=(0, 2)); return Thing().add(s, g, d=1.7).add(back, g, d=0.7)
sup = Thing().put(table(1.60, 0.94, TH - 0.004, 0x5a4028)).put(table_cloth(), y=TH)
def setting(x, z, a, food=True, seed=0):
    t = Thing()
    if food: t.put(plate(0x86806c, 0.128)); t.put(supper(seed), y=0.017)
    else: t.put(Thing().put(plate(0x86806c, 0.128)), y=0.022, pitch=180)
    t.put(cutlery('fork'), x=-0.175, z=0.01); t.put(cutlery('knife'), x=0.170, z=0.01); return sup.put(t, x, TH + 0.006, z, a)
setting(-0.56, 0.0, -90, seed=1); setting(0.02, 0.29, 0, seed=2); setting(-0.30 + 0.42, -0.30, 180, seed=3); setting(0.58, 0.0, 90, food=False)
# The pot in the middle with its ladle; the loaf; three cups, and the littlest one's gone over.
sup.put(pot(0.115, 0.125, 0x2f4658, lid=False), -0.16, TH + 0.006, 0.02, 25); sup.add(drum(0.104, 0.008, 16, 0.001), plain(0x40210f, 0.3, 40), x=-0.16, y=TH + 0.090, z=0.02); sup.add(rod((-0.15, TH + 0.09, 0.03), (-0.02, TH + 0.27, -0.03), 0.006, 6), metal(NICKEL))
sup.add(box(0.30, 0.018, 0.17, 0.006), wood(OAK, 0, wear=1), x=0.32, y=TH + 0.006, z=-0.02, yaw=14); sup.add(pillow(0.17, 0.10, 0.105, 0.55, 16, 8), lambda T: np.where((T.q[:, 0] > 0.074)[:, None], rgb(0x86744e), rgb(0x5c3a1c)) * (1 + 0.14 * noise(T.q, 40))[:, None], x=0.30, y=TH + 0.024, z=-0.02, yaw=14)
for i, (x, z) in enumerate(((0.415, -0.01), (0.445, 0.005))): sup.add(pillow(0.018, 0.09, 0.10, 0.5, 8, 6), plain(0x86744e, 0.1, 40), x=x, y=TH + 0.024, z=z, yaw=14, roll=(-28, -62)[i])
sup.put(mug(0x33506a), -0.50, TH + 0.006, 0.24, 150); sup.put(mug(0x4a5a44), -0.18, TH + 0.006, 0.33, 30)
spill = [(math.cos(a) * r, math.sin(a) * r * 0.62) for a, r in zip(np.linspace(0, 2 * math.pi, 15, endpoint=False), (0.10, 0.12, 0.11, 0.085, 0.10, 0.13, 0.15, 0.12, 0.09, 0.10, 0.085, 0.11, 0.13, 0.10, 0.09))]
sup.add(cut(spill, 0.003, 0.001).placed(pitch=-90), plain(0x8c8a7c, 0.03), x=0.40, y=TH + 0.0085, z=-0.33); sup.put(Thing().put(mug(0x6a2a20)), x=0.30, y=TH + 0.048, z=-0.36, yaw=-20, roll=-90)
R.add(sup, TX, FL, TZ, TA)
C_ = 0x5c4630
def at_table(x, z): a = math.radians(TA); return TX + x * math.cos(a) + z * math.sin(a), TZ - x * math.sin(a) + z * math.cos(a)
for x, z, yaw in ((-1.10, 0.05, 82), (0.10, 0.80, 187), (1.16, -0.03, -84)): px, pz = at_table(x, z); R.add(chair(C_), px, FL, pz, yaw + TA)
R.add(Thing().put(chair(C_), roll=90), 5.52, FL + 0.205, 3.54, 24)   # the one nobody picked up
R.add(pendant(0.86, 0.25, 0x2c3a30), TX, H, TZ); R.lamp(TX, 1.86, TZ, 1.0, 1.0)
# Marcy's journal, and her pen.
jr = Thing().add(box(0.168, 0.030, 0.232, 0.004), leather(0x2a3d58, 0.8)); jr.add(box(0.160, 0.022, 0.226, 0.002), lambda T: rgb(0x86806a) * (0.8 + 0.25 * (np.sin(T.q[:, 1] * 2600) > 0))[:, None], x=0.0062, y=0.004); jr.add(box(0.010, 0.0315, 0.234, 0.002), plain(0x6a2a20), x=0.045, y=-0.0006); jr.add(rod((-0.07, 0.005, 0), (0.07, 0.005, 0), 0.0045, 6), plain(0x20263a), x=0.155, z=0.03, yaw=68)
JX, JZ = at_table(-0.33, -0.31); R.add(jr, JX, FL + TH + 0.006, JZ, 160, group='journal')

# ---- along the back: the stove, Earl's shotgun, the sink ------------------------------------------------------------------------
def cookstove(w=0.96, d=0.62):
    """A kitchen range: the firebox and its grate, the oven, four lids on top, a warming shelf up behind; its doors to +z."""
    t = Thing(); m = metal(0x212325, 0.08, wear=0.5); en = painted(0x4a5548, 0x15140f, 0.5, scuff=0.3); ni = metal(NICKEL)
    t.add(box(w, 0.60, d, 0.012), m, y=0.17); t.add(box(w + 0.05, 0.045, d + 0.06, 0.012), m, y=0.77); t.add(box(w - 0.10, 0.10, d - 0.08), plain(0x100f0d), y=0.07)
    for sx in (-1, 1): t.add(tube(curve([(sx * (w / 2 - 0.05), 0.17, d / 2 - 0.05), (sx * (w / 2 - 0.02), 0.09, d / 2 - 0.02), (sx * (w / 2 - 0.05), 0, d / 2 - 0.01)], 6), [0.03, 0.028, 0.024, 0.02, 0.022, 0.026], 6), ni)
    t.add(box(0.46, 0.42, 0.024, 0.008), en, x=0.20, y=0.27, z=d / 2 + 0.008); t.add(box(0.26, 0.20, 0.024, 0.008), en, x=-0.27, y=0.49, z=d / 2 + 0.008); t.add(box(0.26, 0.16, 0.024, 0.008), en, x=-0.27, y=0.27, z=d / 2 + 0.008)
    dial = Sign(90, 90, 0x86806c); dial.d.arc([10, 10, 80, 80], 150, 390, fill=hx(0x201810), width=5); dial.line([(45, 45), (64, 24)], 0x7a1a10, 6); t.add(panel(0.075, 0.075), picture(dial.im, 0.075, 0.075), x=0.20, y=0.54, z=d / 2 + 0.0205, d=2.4)
    for x, y, l in ((0.20, 0.645, 0.34), (-0.27, 0.655, 0.16), (-0.27, 0.40, 0.16)): t.add(tube(curve([(x - l / 2, y, d / 2 + 0.02), (x - l / 2 + 0.01, y, d / 2 + 0.055), (x + l / 2 - 0.01, y, d / 2 + 0.055), (x + l / 2, y, d / 2 + 0.02)], 8), 0.009, 6), ni)
    for i in range(4): t.add(box(0.17, 0.012, 0.006, 0.002), plain(0x0c0b0a), x=-0.27, y=0.30 + i * 0.026, z=d / 2 + 0.021)
    t.add(rod((-w / 2 - 0.02, 0.755, d / 2 + 0.075), (w / 2 + 0.02, 0.755, d / 2 + 0.075), 0.011, 7), ni); [t.add(rod((s * w * 0.44, 0.79, d / 2 + 0.02), (s * w * 0.44, 0.755, d / 2 + 0.078), 0.008, 6), ni) for s in (-1, 1)]
    for x in (-0.28, 0.0):
        for z in (-0.13, 0.15): t.add(lathe([(0.112, 0), (0.112, 0.006), (0.10, 0.009), (0, 0.009)], 16), m, x=x, y=0.815, z=z)
    t.add(box(w, 0.52, 0.03, 0.006), en, y=0.81, z=-d / 2 + 0.015); t.add(box(w + 0.03, 0.028, 0.22, 0.008), m, y=1.33, z=-d / 2 + 0.11)
    for s in (-1, 1): t.add(cut([(0, 0), (0.18, 0), (0.17, -0.02), (0.03, -0.13), (0, -0.14)], 0.02, 0.003), m, x=s * 0.42, y=1.33, z=-d / 2 + 0.03, yaw=-90)
    return t
SX, SZ = 7.0, N - 0.345; R.add(cookstove(), SX, FL, SZ, 180); fl = metal(0x222324, 0.12)
R.one(lathe([(0.075, 0), (0.075, H - FL - 1.35)], 14), fl, x=SX - 0.26, y=FL + 1.355, z=N - 0.12); R.one(lathe([(0.075, 0), (0.115, 0.004), (0.115, 0.012), (0.075, 0.02)], 14), fl, x=SX - 0.26, y=H - 0.022, z=N - 0.12); R.one(lathe([(0.084, 0), (0.09, 0.02), (0.084, 0.04)], 14), fl, x=SX - 0.26, y=FL + 1.75, z=N - 0.12)
R.add(kettle(0x22343c), SX + 0.28, FL + 0.824, SZ + 0.12, 215); R.add(pan(0.12), SX - 0.02, FL + 0.824, SZ - 0.14, 205)
for i, x in enumerate((0.30, 0.13)): R.add(tin(Sign(300, 130, (0x5a1c16, 0x2a4458)[i]).rect(0, 34, 300, 96, 0x86795c).text(('FLOUR', 'SUGAR')[i], 75, 66, 40, 0x2a1810, 'serif', wide=84).text(('FLOUR', 'SUGAR')[i], 225, 66, 40, 0x2a1810, 'serif', wide=84).im, 0.17 - i * 0.02, 0.066 - i * 0.006), SX + x, FL + 1.359, N - 0.14, 180)
R.add(crate(0.44, 0.30, 0.36, 0x4c3824), 6.17, FL, N - 0.22, 180)
for i, (x, y, z) in enumerate(((-0.12, 0.05, 0), (0.0, 0.05, 0.02), (0.12, 0.05, 0), (-0.07, 0.16, 0), (0.06, 0.16, 0.01), (0.0, 0.265, 0))): R.add(log(0.31, 0.056, i, halved=i % 3 == 1), 6.17 + x, FL + y + 0.02 - (0.03 if i % 3 == 1 else 0), N - 0.23 + z, 0)
GX, GY = 5.35, 1.86
for x in (-0.40, 0.30): R.one(rod((x, 0, 0), (x, 0.012, -0.085), 0.013, 7), wood(OAK, 2), x=GX, y=GY - 0.045, z=N); R.one(ball(0.017, 8), wood(OAK), x=GX + x, y=GY - 0.045, z=N - 0.088)
def shotgun():
    """Earl's pump gun, lying along x, its muzzle to -x."""
    t = Thing(); st_ = metal(0x1d1f21, wear=0.8); wd = wood(0x4e3019, 0, wear=1)
    t.add(rod((-0.72, 0.012, 0), (0.06, 0.012, 0), 0.0115, 8), st_); t.add(rod((-0.60, -0.018, 0), (0.05, -0.018, 0), 0.012, 8), st_); t.add(rod((-0.42, -0.018, 0), (-0.20, -0.018, 0), 0.023, 10), lambda T: wd(T) * (0.75 + 0.35 * (np.sin(T.q[:, 0] * 420) > 0))[:, None])
    t.add(cut([(0.03, -0.034), (0.22, -0.034), (0.24, 0.0), (0.22, 0.026), (0.03, 0.026)], 0.034, 0.006), st_); t.add(tube(curve([(0.10, -0.034, 0), (0.105, -0.066, 0), (0.17, -0.066, 0), (0.185, -0.034, 0)], 9), 0.0036, 5), st_); t.add(rod((0.138, -0.034, 0), (0.132, -0.055, 0), 0.003, 5), st_)
    t.add(cut([(0.215, 0.022), (0.30, 0.004), (0.55, 0.0), (0.565, -0.006), (0.575, -0.125), (0.555, -0.128), (0.36, -0.066), (0.29, -0.050), (0.215, -0.030)], 0.040, 0.011, 50), wd); t.add(box(0.014, 0.128, 0.042, 0.004), plain(0x141210), x=0.576, y=-0.128); return t.add(ball(0.004, 6), metal(BRASS), x=-0.70, y=0.023)
R.add(shotgun(), GX, GY, N - 0.062, 0, group='shotgun')
KX = 3.42; R.add(counter(2.60, 0.60, 0.91, GREEN, top=0x5a4632, doors=5, sink=(-0.58, 0.54)), KX, FL, N - 0.315, 180); CT = FL + 0.91
def dish_rack():
    t = Thing(); w = metal(NICKEL)
    for i in range(8): [t.add(rod((-0.16 + i * 0.045, 0.02, s * 0.10), (-0.16 + i * 0.045, h, s * 0.10), 0.0035, 4), w) for s, h in ((-1, 0.12), (1, 0.09))]
    for s in (-1, 1): t.add(rod((-0.18, 0.02, s * 0.10), (0.18, 0.02, s * 0.10), 0.004, 5), w)
    for i in range(4): t.put(plate(), x=-0.115 + i * 0.068, y=0.135, yaw=90, pitch=82)
    return t
R.add(dish_rack(), 3.38, CT, N - 0.33, 180)
# One shelf: what she's put up for the winter.
R.one(box(1.02, 0.028, 0.20, 0.005), wood(0x5a4632, 0, wear=0.8), x=2.76, y=1.63, z=N - 0.10)
for s in (-1, 1): R.one(cut([(0, 0), (0.16, 0), (0.15, -0.02), (0.03, -0.15), (0, -0.16)], 0.022, 0.003), wood(0x5a4632, 0), x=2.76 + s * 0.40, y=1.63, z=N, yaw=90)
JARS = [jar(0.165, 0.046, 0x6a1c12), jar(0.165, 0.046, 0x7a5818), jar(0.165, 0.046, 0x3a4a22)]
for i in range(8): R.place(JARS[(0, 0, 0, 1, 1, 1, 2, 2)[i]], 3.18 - i * 0.112 - 0.03 * (i > 2) - 0.03 * (i > 5), 1.658, N - 0.10, i * 47)

# ---- the right-hand wall: the fridge, Earl's map, the pantry ----------------------------------------------------------------------
def draw_friend():
    """DADDYS FRIEND: tall and brown among the trees, waving."""
    c = Crayon(320, 240, seed=8); c.fill(0, 206, 320, 242, GRASS)
    for x in (26, 74, 262, 300): c.stroke([(x, 206), (x, 96)], BROWN, 7); [c.stroke([(x - 26 + k * 6, 162 - k * 30), (x, 122 - k * 30), (x + 26 - k * 6, 162 - k * 30)], GRASS, 7) for k in range(3)]
    c.fill(136, 84, 204, 164, BROWN, 6, 7); c.loop(170, 62, 25, 24, BROWN, 9); c.fill(150, 46, 190, 78, BROWN, 6, 6)
    for s in (-1, 1): c.stroke([(170 + s * 16, 162), (170 + s * 20, 208)], BROWN, 17); c.oval(170 + s * 9 - 4, 56, 170 + s * 9 + 4, 64, 0xa8a088); c.oval(170 + s * 9 - 2, 58, 170 + s * 9 + 2, 62, 0x1a1410)
    c.stroke([(138, 90), (112, 128), (118, 160)], BROWN, 14); c.stroke([(202, 92), (232, 66), (230, 30)], BROWN, 14); c.stroke([(158, 74), (170, 80), (184, 73)], RED, 4)
    im = c.im; d = ImageDraw.Draw(im); x = 34
    for i, l in enumerate("DADDYS FRIEND"): d.text((x, 224 + (i * 5 % 4) - 2), l, fill=hx((RED, BLUE)[i % 2]), font=font('sans', 27), anchor='mm'); x += 21
    return im
FX, FZ = E + 0.325, 6.4; fr = fridge(0.68, 1.64, 0.62)
for im, x, y, w, h, r_ in ((draw_friend(), -0.07, 0.92, 0.34, 0.255, 3), (draw_chickens(), -0.12, 0.60, 0.23, 0.17, -5), (draw_family(12), 0.02, 1.42, 0.24, 0.18, -2)):
    fr.put(sheet_of(im, w, h, 0.012, r_), x=x, y=y, z=0.325); fr.add(drum(0.014, 0.010, 8, 0.002).placed(pitch=90), plain((0x7a1f14, 0x20406a, 0x8a6a1c)[int(h * 100) % 3]), x=x, y=y + h / 2 - 0.02, z=0.327)
R.add(fr, FX, FL, FZ, 90)
mp = frame(earls_map(), 1.24, 0.77, 0.036, DARKWOOD); [setattr(q, 'd', min(q.d, 1.9)) for q in mp.parts]; R.add(mp, E, 1.62, 4.62, 90)
def pantry(w=1.0, h=1.92, d=0.50):
    """Half its front stands open on its shelves (the game hangs that door); the other's shut."""
    t = Thing(); p = painted(GREEN, 0x33281c, 0.6); ins = painted(0x4a4634, 0x33281c, 0.3)
    for s in (-1, 1): t.add(box(0.025, h, d - 0.02, 0.004), p, x=s * (w / 2 - 0.0125), z=-0.01)
    t.add(box(w - 0.05, h - 0.02, 0.014), ins, z=-d / 2 + 0.007); t.add(box(w + 0.05, 0.035, d + 0.04, 0.008), p, y=h); t.add(box(w - 0.05, 0.08, d - 0.05), p); t.add(box(0.03, h - 0.08, 0.022), p, y=0.08, z=d / 2 - 0.03)
    for y in (0.08, 0.50, 0.92, 1.34): t.add(box(w - 0.05, 0.022, d - 0.06), ins, y=y, z=-0.02)
    return t.put(door_panel(0.475, h - 0.10, GREEN, knob=1), x=-0.245, y=0.085, z=d / 2 - 0.016)
PX, PZ = E + 0.255, 2.62; R.add(pantry(), PX, FL, PZ, 90)
def sack(name, c=0x7c7256): s = Sign(220, 260, c).text(name, 110, 110, 50, 0x5a1c14, 'serif', wide=170).line([(40, 150), (180, 150)], 0x5a1c14, 5); return Thing().add(pillow(0.24, 0.33, 0.16, 0.42, 16, 10), picture(s.im, 0.22, 0.26, at0=(0, 0.16), back=cloth(c), face=(0, 0, 1)), d=1.4).add(pillow(0.12, 0.07, 0.05, 0.6, 10, 5), cloth(c), y=0.31)
R.add(sack('FLOUR'), PX - 0.02, FL + 0.10, PZ - 0.26, 86)
TINP = [tin(Sign(320, 150, c).rect(0, 104, 320, 150, 0x8a8468).text(n, 80, 46, 34, 0x8a8468, 'sans', wide=140).text(n, 240, 46, 34, 0x8a8468, 'sans', wide=140).im) for n, c in (('BEANS', 0x2c4a34), ('CORN', 0x7a5a1c))]
for i, (y, z, k) in enumerate(((0.522, -0.12, 0), (0.522, -0.22, 0), (0.522, -0.32, 0), (0.522, -0.41, 1), (0.942, -0.13, 9), (0.942, -0.25, 9), (0.942, -0.37, 9), (1.362, -0.16, 8), (1.362, -0.28, 8))): R.place(TINP[k] if k < 8 else JARS[k - 8], PX + 0.05, FL + y, PZ + z, 90 + i * 31)

# ---- by the door: the sideboard and the telephone; four coats, two school bags ------------------------------------------------------
BX, BW, BH, BD = 3.6, 1.50, 0.87, 0.46; WAL = 0x4a3320
def sideboard():
    """Its right-hand drawer (at +x) is the game's: a dark slot here."""
    t = Thing(); w_ = wood(WAL, 0, wear=0.6); t.add(box(BW, BH - 0.17, BD - 0.04, 0.005), w_, y=0.13, z=-0.01); t.add(box(BW + 0.06, 0.035, BD + 0.03, 0.009), wood(WAL, 0, 0.2, wear=0.9), y=BH - 0.035, d=1.4)
    for sx in (-1, 1):
        for sz in (-1, 1): t.add(turned_leg(0.14, 0.032), wood(WAL, 1), x=sx * (BW / 2 - 0.06), z=sz * (BD / 2 - 0.07))
    z = BD / 2 - 0.022; t.add(box(0.70, 0.20, 0.022, 0.006), w_, x=-0.37, y=0.615, z=z); t.add(box(0.68, 0.19, 0.004, 0.001), plain(0x0c0a08), x=0.37, y=0.62, z=z - 0.006)
    for x in (-0.56, -0.18): t.add(ball(0.016, 8), metal(BRASS), x=x, y=0.70, z=z + 0.014)
    for i in range(4): x = -0.555 + i * 0.37; t.put(door_panel(0.35, 0.43, WAL, 0x2a1c12, knob=1 if i % 2 == 0 else -1, chips=0.2), x=x, y=0.155, z=z - 0.004)
    return t
R.add(sideboard(), BX, FL, S + 0.25, 0); BT = FL + BH; R.add(phone(), BX - 0.42, BT, S + 0.24, 12)
def clock():
    f = Sign(160, 160, 0x86806c).oval(4, 4, 156, 156, 0x86806c, 0x2a1c12, 5)
    for i in range(12): a = i * math.pi / 6; f.line([(80 + 62 * math.sin(a), 80 - 62 * math.cos(a)), (80 + 72 * math.sin(a), 80 - 72 * math.cos(a))], 0x201810, 5)
    f.line([(80, 80), (80 + 34 * math.sin(3.4), 80 - 34 * math.cos(3.4))], 0x201810, 7); f.line([(80, 80), (80 + 56 * math.sin(0.9), 80 - 56 * math.cos(0.9))], 0x201810, 4)
    o = [(-0.20, 0), (0.20, 0), (0.20, 0.03), (0.125, 0.05), (0.11, 0.13)] + [(0.11 * math.cos(a), 0.13 + 0.11 * math.sin(a)) for a in np.linspace(0.2, math.pi - 0.2, 9)] + [(-0.11, 0.13), (-0.125, 0.05), (-0.20, 0.03)]
    return Thing().add(cut(o, 0.10, 0.006, 40), wood(WALNUT, 0, wear=0.9)).add(drum(0.074, 0.008, 18, 0.002).placed(pitch=90), picture(f.im, 0.15, 0.15), y=0.135, z=0.050, d=2.4)
R.add(clock(), BX + 0.30, BT, S + 0.15, 0)
R.one(box(1.06, 0.10, 0.022, 0.006), painted(TRIM, 0x33281c, 0.5), x=4.86, y=1.70, z=S + 0.011)
for i, (x, c, l, w, k) in enumerate(((5.22, 0x4a3520, 0.92, 0.42, {}), (4.92, 0x28374e, 0.84, 0.38, dict(kind='plain', lining=0x5a5444)), (4.66, 0x6a231a, 0.54, 0.28, dict(hood=True, zip_=True)), (4.45, 0x74561a, 0.50, 0.26, dict(hood=True, zip_=True)))):
    R.one(tube(curve([(x, 1.75, S + 0.02), (x, 1.74, S + 0.07), (x, 1.78, S + 0.085)], 5), 0.007, 5), metal(IRON)); R.add(coat(c, l, w, seed=i * 1.7, **k), x, 1.735 - l, S + 0.02, 0)
def school_bag(c):
    t = Thing(); b = cloth(c); t.add(pillow(0.32, 0.35, 0.16, 0.34, 18, 9), b); t.add(sheet(lambda u, v: ((u - 0.5) * 0.30, 0.335 - 0.20 * np.clip(v - 0.25, 0, 1) - 0.0 * u, 0.02 + 0.085 * np.sin(np.clip(v * 2.2, 0, 1) * math.pi / 2) ** 1.0 + 0.012), 8, 6, 0.010), cloth(c, nap=0.14))
    for s in (-1, 1): t.add(box(0.026, 0.15, 0.010, 0.003), leather(0x3a2818), x=s * 0.08, y=0.16, z=0.114); t.add(box(0.034, 0.028, 0.014, 0.004), metal(BRASS), x=s * 0.08, y=0.165, z=0.117)
    return t.add(tube(curve([(-0.06, 0.33, -0.03), (-0.05, 0.385, -0.03), (0.05, 0.385, -0.03), (0.06, 0.33, -0.03)], 8), 0.010, 6), leather(0x3a2818))
R.add(school_bag(0x5e241c), 5.18, FL, S + 0.20, 10); R.add(Thing().put(school_bag(0x2c4260), roll=0, pitch=-16), 4.80, FL + 0.01, S + 0.24, -14)

# ---- Earl's corner: his chair, his stereo, the family over it --------------------------------------------------------------------------
R.add(couch(0.92, 0.86, 0.96, 0x4c4a2c, seats=1), 7.18, FL, 2.40, -38); R.add(throw(0.40, 0.50, 0.30, 0x5a2a20, 'plaid', 0x26241f, 0.10), 7.18 - 0.02, FL + 0.50, 2.42, -38); R.add(boot_pair(0x3a2818, 0.26, 0.30, 0.10, slump=0.12, laces=0x4a3826), 6.48, FL, 2.78, -20)
# Dec 25: what he was watching: a portable set on its recorder on a crate, off a car battery (it goes with the generator shut down).
# Its picture's the game's (render/oldScreens.js), on the glass where info['earlTv'] says.
EX, EZ, EYAW = 6.44, 3.345, 160; ECR, EVC = 0.36, 0.095; EW, EH = 0.262, 0.198
INK = dict(T=[[(0, 0), (1, 0.04)], [(0.5, 0), (0.46, 1)]], H=[[(0.05, 0), (0, 1)], [(0.95, 0), (0.98, 1)], [(0, 0.52), (1, 0.46)]], E=[[(0.95, 0), (0.05, 0.03), (0, 1), (1, 0.97)], [(0.02, 0.5), (0.75, 0.47)]], Y=[[(0, 0), (0.5, 0.5)], [(1, 0), (0.35, 1)]],
    C=[[(1, 0.12), (0.55, 0), (0.08, 0.3), (0.05, 0.72), (0.5, 1), (1, 0.86)]], U=[[(0, 0), (0.04, 0.8), (0.5, 1), (0.92, 0.8), (1, 0)]], G=[[(1, 0.12), (0.5, 0), (0.05, 0.35), (0.08, 0.8), (0.55, 1), (0.98, 0.85), (1, 0.55), (0.6, 0.55)]],
    O=[[(0.5, 0), (0.05, 0.3), (0.05, 0.72), (0.5, 1), (0.95, 0.7), (0.95, 0.28), (0.45, 0.02)]], D=[[(0.02, 0), (0, 1), (0.6, 0.94), (1, 0.55), (0.7, 0.08), (0, 0)]], P=[[(0.04, 1), (0, 0), (0.7, 0.02), (0.96, 0.25), (0.65, 0.5), (0.02, 0.54)]], A=[[(0, 1), (0.5, 0), (1, 1)], [(0.2, 0.62), (0.82, 0.6)]],
    R=[[(0.04, 1), (0, 0), (0.7, 0.02), (0.94, 0.24), (0.6, 0.5), (0.02, 0.52)], [(0.45, 0.52), (1, 1)]])
INK['.'] = [[(0.1, 0.94), (0.2, 1)]]
def by_hand(sign, word, x, y, h, step_, seed=0):
    """Earl's capitals, in marker: word's middle at x, its top at y, each letter h tall and step_ on from the last."""
    r = np.random.default_rng(seed + 40); x -= (len(word) * step_ - 6) / 2
    for ch in word:
        a, b, k = r.uniform(-1.5, 1.5), r.uniform(-1.5, 1.5), r.uniform(-0.06, 0.06)
        for l in INK.get(ch, []): sign.line([(x + a + u * (step_ - 6) - (v - 0.5) * h * k, y + b + v * h) for u, v in l], 0x1c2440, 4)
        x += step_ * (0.6 if ch == ' ' else 1)
def earls_set():
    """The picture side to +z."""
    t = Thing(); t.put(crate(0.46, ECR, 0.40, 0x5a4630), y=ECR, pitch=180); blk = plain(0x1c1d1f, 0.08, 20, 0.5); y = ECR
    # the recorder: its slot, its clock (dark), a row of keys
    for x in (-0.17, 0.17): t.add(box(0.03, 0.010, 0.24), plain(0x101010), x=x, y=y)
    y += 0.010; t.add(box(0.43, EVC - 0.012, 0.33, 0.005), metal(0x5a5852, brushed=0.4), y=y); t.add(box(0.415, EVC - 0.026, 0.008, 0.003), blk, y=y + 0.007, z=0.166, d=1.8)
    t.add(box(0.205, 0.030, 0.006, 0.002), plain(0x070707), x=-0.085, y=y + 0.040, z=0.171); t.add(box(0.075, 0.020, 0.004, 0.001), plain(0x0c1410), x=0.105, y=y + 0.046, z=0.171)
    for i in range(6): t.add(box(0.024, 0.012, 0.012, 0.002), plain((0x8a8880, 0x8a8880, 0x5a8a50, 0x8a8880, 0x8a8880, 0x8a3020)[i]), x=0.035 + i * 0.029, y=y + 0.016, z=0.172)
    y += EVC - 0.010; W, H_, D = 0.415, 0.325, 0.30; sx, sy = -0.045, y + 0.172
    # the set: a dark plastic box narrowing to its back, a grey surround, two channel knobs, a slotted speaker, one bent aerial
    t.add(box(W, H_, 0.16, 0.012), blk, y=y + 0.008, z=0.07, d=1.2); t.add(box(W - 0.09, H_ - 0.07, D - 0.15, 0.03), blk, y=y + 0.030, z=-0.075)
    def face(T):
        x, v = T.q[:, 0] - sx, T.q[:, 1] - (sy - (y + 0.008 + H_ / 2)); q = np.maximum(np.abs(np.column_stack([x, v])) - [EW / 2 - 0.028, EH / 2 - 0.028], 0); d = np.hypot(q[:, 0], q[:, 1]) - 0.028
        o = rgb(0x5e5c56) * (0.95 + 0.07 * noise(T.q, 80))[:, None]; o = np.where((d < 0.016)[:, None], rgb(0x121212), o); gr = (T.q[:, 0] > 0.118) & (T.q[:, 1] < -0.02)
        return np.where((gr & (np.mod(T.q[:, 1] / 0.011, 1) < 0.5))[:, None], rgb(0x161616), o)
    t.add(panel(W - 0.022, H_ - 0.022), face, y=y + 0.008 + H_ / 2, z=0.1515, d=2.4)
    for a, b, w, h in ((0, 1, W, 0.012), (0, -1, W, 0.012), (1, 0, 0.012, H_), (-1, 0, 0.012, H_)): t.add(box(w, h, 0.016, 0.004), blk, x=a * (W / 2 - 0.006), y=y + 0.008 + H_ / 2 + b * (H_ / 2 - 0.006) - h / 2, z=0.153)
    for k in (0.258, 0.200): t.add(lathe([(0, 0), (0.021, 0), (0.020, 0.012), (0.015, 0.018), (0, 0.018)], 16).placed(pitch=90), plain(0x1a1a1a), x=0.150, y=y + k, z=0.152, d=2).add(box(0.004, 0.026, 0.006, 0.001), plain(0x9a9a90), x=0.150, y=y + k - 0.013, z=0.170)
    top = y + 0.008 + H_; t.add(rod((0.13, top - 0.005, 0.01), (0.16, top + 0.20, -0.02), 0.0032, 6), metal(0x9a9a96)).add(rod((0.16, top + 0.20, -0.02), (0.30, top + 0.36, -0.06), 0.0022, 6), metal(0x9a9a96))
    # the tape's box on top, stood up against nothing much: what he wrote on it
    c = Sign(150, 262, 0x86795c); c.rect(0, 0, 150, 30, 0x5a1c14).rect(0, 232, 150, 262, 0x5a1c14).text('T-120', 75, 247, 17, 0x86795c, 'sans', wide=90)
    c.rect(12, 44, 138, 216, 0x9a9278); [by_hand(c, l, 75, 58 + i * 40, 30, 21, i) for i, l in enumerate(('THEY', 'CUT THE', 'GOOD', 'PART.'))]
    t.add(box(0.106, 0.188, 0.028, 0.002), picture(c.im, 0.106, 0.188, at0=(0, 0.094), back=plain(0x5a1c14), face=(0, 0, 1)), x=-0.085, y=top + 0.002, z=0.045, yaw=7, pitch=-9, d=3.6)
    # the battery it all runs off, and the leads
    bx, bz = -0.36, -0.02; t.add(box(0.17, 0.165, 0.24, 0.006), plain(0x141516, 0.1, 20, 0.5), x=bx, z=bz); t.add(box(0.174, 0.022, 0.244, 0.004), plain(0x6a1c14, 0.1), x=bx, y=0.158, z=bz)
    for k, z in ((0x7a1a10, -0.07), (0x1a1a1a, 0.07)):
        t.add(drum(0.010, 0.020, 10), metal(0x7a7a74), x=bx, y=0.178, z=bz + z); t.add(box(0.030, 0.024, 0.085, 0.005), plain(k), x=bx + 0.012, y=0.194, z=bz + z, yaw=70, pitch=-16)
        q = curve([(bx + 0.045, 0.215, bz + z * 0.9), (bx + 0.10, 0.18, bz + z * 0.7 - 0.05), (bx + 0.10, 0.02, bz - 0.16 + z * 0.4), (bx + 0.06, 0.008, bz - 0.28 + z * 0.6), (-0.12 + z * 0.3, 0.012, -0.34), (-0.06 + z * 0.4, 0.20, -0.27), (-0.05 + z * 0.4, ECR + 0.05, -0.19)], 26); t.add(tube(q, 0.0052, 6), plain(k, 0.05))
    return t, (sx, sy, 0.1535)
EARL_SET, EG = earls_set(); R.add(EARL_SET, EX, FL, EZ, EYAW)
_a = math.radians(EYAW); R.info['earlTv'] = [round(EX + EG[0] * math.cos(_a) + EG[2] * math.sin(_a), 4), round(FL + EG[1], 4), round(EZ - EG[0] * math.sin(_a) + EG[2] * math.cos(_a), 4), EYAW, EW, EH]
HZ = 3.86; CW, CHH, CD = 1.02, 0.56, 0.42; HX = PM - CD / 2 - 0.005
def hifi():
    """A long low cabinet, its records in it; on it the tuner over the tape deck, and the turntable. Its front to +z."""
    t = Thing(); w_ = wood(WALNUT, 0, wear=0.7); wy = wood(WALNUT, 1, wear=0.7); t.add(box(CW, 0.028, CD, 0.006), w_, y=CHH - 0.028, d=1.4); t.add(box(CW - 0.05, 0.024, CD - 0.02), w_, y=0.12); t.add(box(CW - 0.04, CHH - 0.15, 0.012), w_, y=0.13, z=-CD / 2 + 0.01)
    for x in (-CW / 2 + 0.013, 0.02, CW / 2 - 0.013): t.add(box(0.024, CHH - 0.145, CD - 0.015, 0.003), wy, x=x, y=0.12)
    for sx in (-1, 1):
        for sz in (-1, 1): t.add(rod((sx * (CW / 2 - 0.07), 0.12, sz * (CD / 2 - 0.07)), (sx * (CW / 2 - 0.04), 0, sz * (CD / 2 - 0.04)), 0.018, 7, 0.011), wy)
    r = np.random.default_rng(3); pal = [0x5a1c16, 0x2a4458, 0x86795c, 0x3a4a2a, 0x201c18, 0x7a5a1c, 0x4a3a5a, 0x6a6a5c]
    for a, b in ((-0.48, -0.06), (0.05, 0.30)):
        x = a
        while x < b: g = r.uniform(0.006, 0.013); t.add(box(g, 0.315, 0.315, 0.001), plain(pal[r.integers(8)], 0.2, 20), x=x, y=0.145, z=-0.02 + r.uniform(-0.012, 0.012), roll=-3 if a > 0 else 0); x += g + 0.0015
    # The tape deck, and the tuner on it: brushed steel, walnut ends.
    st_ = metal(0x74726a, brushed=0.6); X = -0.235
    for y, h in ((CHH, 0.115), (CHH + 0.118, 0.150)):
        t.add(box(0.46, h - 0.008, 0.31, 0.004), plain(0x17181a, 0.06, 20, 0.6), x=X, y=y + 0.006, z=-0.02); t.add(box(0.46, h - 0.010, 0.010, 0.003), st_, x=X, y=y + 0.007, z=0.140, d=1.6)
        for s in (-1, 1): t.add(box(0.016, h, 0.33, 0.004), w_, x=X + s * 0.238, y=y + 0.002, z=-0.02)
    tp = Sign(220, 110, 0x101112).rect(14, 18, 206, 78, 0x86795c).oval(44, 32, 76, 64, 0x15140f).oval(144, 32, 176, 64, 0x15140f).rect(86, 38, 134, 58, 0x2a2018); t.add(box(0.135, 0.068, 0.010, 0.003), picture(tp.im, 0.135, 0.068, at0=(0, 0.034)), x=X - 0.13, y=CHH + 0.034, z=0.146, d=3)
    for i in range(6): t.add(box(0.026, 0.016, 0.022, 0.004), plain(0x1a1a1a if i != 4 else 0x6a1a12), x=X + 0.0 + i * 0.033, y=CHH + 0.020, z=0.150)
    for i in range(2): t.add(drum(0.014, 0.018, 12, 0.003).placed(pitch=90), st_, x=X + 0.07 + i * 0.05, y=CHH + 0.076, z=0.145)
    y = CHH + 0.118; t.add(box(0.40, 0.056, 0.006, 0.002), plain(0x0c0d0d), x=X, y=y + 0.084, z=0.144)
    t.add(drum(0.030, 0.026, 18, 0.004).placed(pitch=90), st_, x=X + 0.165, y=y + 0.043, z=0.145)
    for i in range(5): t.add(drum(0.0135, 0.020, 12, 0.003).placed(pitch=90), st_, x=X - 0.19 + i * 0.052, y=y + 0.044, z=0.145)
    for i in range(3): t.add(box(0.008, 0.018, 0.014, 0.002), st_, x=X + 0.075 + i * 0.020, y=y + 0.035, z=0.148)
    # The turntable: its plinth, a record on it, the arm in its rest.
    X = 0.265; t.add(box(0.42, 0.085, 0.34, 0.006), w_, x=X, y=CHH + 0.012); t.add(box(0.41, 0.006, 0.33, 0.002), metal(0x2a2b2c), x=X, y=CHH + 0.096); [t.add(drum(0.018, 0.013, 8), plain(0x101010), x=X + sx * 0.17, y=CHH, z=sz * 0.13) for sx in (-1, 1) for sz in (-1, 1)]
    def disc(T): r = np.hypot(T.q[:, 0], T.q[:, 2]); return np.where((r < 0.050)[:, None], rgb(0x8a2a1c), rgb(0x121212) * (1.0 + 0.5 * (np.sin(r * 1500) > 0.4))[:, None]) * np.where(r < 0.006, 0.2, 1)[:, None]
    t.add(lathe([(0.150, 0), (0.150, 0.018), (0, 0.018)], 24), disc, x=X - 0.035, y=CHH + 0.102, d=1.8); t.add(drum(0.020, 0.030, 12), st_, x=X + 0.165, y=CHH + 0.102, z=-0.11); t.add(tube(curve([(X + 0.165, CHH + 0.136, -0.13), (X + 0.165, CHH + 0.136, 0.02), (X + 0.150, CHH + 0.132, 0.11)], 7), 0.0045, 6), st_); return t.add(box(0.022, 0.010, 0.036, 0.003), plain(0x141414), x=X + 0.146, y=CHH + 0.124, z=0.122)
def speaker(w=0.27, h=0.60, d=0.25):
    """Its cloth off: the big cone, the little one."""
    t = Thing(); w_ = wood(WALNUT, 1, wear=0.7); t.add(box(w, h, d, 0.005), w_); t.add(box(w - 0.034, h - 0.034, 0.008, 0.002), plain(0x121212, 0.06, 30), y=0.017, z=d / 2)
    for y, r, c in ((0.20, 0.098, 0x2c2a26), (0.43, 0.046, 0x34322c)):
        t.add(lathe([(r + 0.012, 0), (r + 0.010, 0.012), (r - 0.004, 0.014), (r - 0.014, 0.008), (r * 0.36, -0.024 if r > 0.05 else -0.008), (r * 0.30, -0.012 if r > 0.05 else 0.0), (0, 0.004 if r > 0.05 else 0.010)], 20, 50).placed(pitch=90), lambda T, r=r, c=c: np.where((np.hypot(T.q[:, 0], T.q[:, 1]) > r - 0.002)[:, None], rgb(0x6a6a64), rgb(c) * (0.9 + 0.3 * step(0, r, np.hypot(T.q[:, 0], T.q[:, 1])))[:, None]), y=y, z=d / 2 + 0.006, d=2)
    return t.add(box(0.05, 0.012, 0.004, 0.001), metal(BRASS), x=0, y=0.535, z=d / 2 + 0.005)
R.add(hifi(), HX, FL, HZ, -90)
for s in (-1, 1): R.add(speaker(), PM - 0.135, FL, HZ + s * 0.68, -90 + s * 6)
di = Sign(400, 56, 0x0e1a10); G = 0x7ad08a
di.line([(12, 30), (388, 30)], G, 2)
for i in range(41): di.line([(16 + i * 9.2, 30), (16 + i * 9.2, 22 if i % 5 else 14)], G, 2)
for i, n in enumerate((88, 92, 96, 100, 104, 108)): di.text(str(n), 24 + i * 70, 44, 17, G, 'sans')
di.line([(208, 4), (208, 40)], 0xff6a3a, 5)
R.one(panel(0.385, 0.050), picture(di.im, 0.385, 0.050, old=0), x=HX - 0.1475, y=FL + CHH + 0.118 + 0.112, z=HZ - 0.235, yaw=-90, group='dial', d=2.6)
def snapshot(seed, people, w=360, h=270, cap_=True):
    """A family out of doors, the way a cheap camera sees them: [(x, height, coat, hair)]; the tallest in his red cap."""
    im = outdoors(w, h, seed); d = ImageDraw.Draw(im); tall = max(p[1] for p in people)
    for x, t, c, hair in people:
        x, t = x * w, t * h; b = h * 0.98; r = t * 0.085; hy = b - t + r; sh = t * 0.15
        for s in (-1, 1): d.line([(x + s * sh * 0.42, b - t * 0.42), (x + s * sh * 0.46, b)], fill=hx(0x23262e), width=int(t * 0.10))
        d.polygon([(x - sh * 0.80, b - t * 0.80), (x + sh * 0.80, b - t * 0.80), (x + sh, b - t * 0.74), (x + sh * 0.95, b - t * 0.40), (x - sh * 0.95, b - t * 0.40), (x - sh, b - t * 0.74)], fill=hx(c))
        for s in (-1, 1): d.line([(x + s * sh * 0.95, b - t * 0.75), (x + s * sh * 1.25, b - t * 0.42)], fill=hx(c), width=int(t * 0.075))
        d.ellipse([x - r * 0.98, hy - r * 1.3, x + r * 0.98, hy + r * 1.0], fill=hx(hair)); d.ellipse([x - r * 0.80, hy - r * 0.95, x + r * 0.80, hy + r * 1.12], fill=hx(0x8a6248))
        if t / h == tall and cap_: d.pieslice([x - r * 1.05, hy - r * 1.5, x + r * 1.05, hy + r * 0.5], 180, 360, fill=hx(0x7a1c14)); d.rectangle([x - r * 0.3, hy - r * 0.62, x + r * 1.5, hy - r * 0.40], fill=hx(0x5a140e))
    a = arr(im.filter(ImageFilter.GaussianBlur(1.0))); return img(a * [0.90, 0.84, 0.70])
ERL, MCY, KD1, KD2 = (0x4c4230, 0x4a3a2c), (0x33506a, 0x5a3420), (0x6a231a, 0x6a4a28), (0x74561a, 0x5a3c22)
allf = snapshot(3, [(0.34, 0.80, *ERL), (0.55, 0.73, *MCY), (0.70, 0.52, *KD1), (0.21, 0.43, *KD2)]); two = snapshot(6, [(0.42, 0.62, *KD1), (0.62, 0.52, *KD2)], cap_=False); him = snapshot(8, [(0.50, 0.92, *ERL)], 240, 300); wed = snapshot(5, [(0.40, 0.88, 0x1e1c1c, 0x3a2a1c), (0.62, 0.80, 0x86806c, 0x5a3420)], 240, 300, cap_=False)
for im, z, y, w, h, m in ((allf, 3.86, 1.72, 0.44, 0.33, 0.035), (two, 3.32, 1.66, 0.26, 0.195, 0.02), (him, 4.36, 1.70, 0.18, 0.225, 0.02)): R.add(frame(im, w, h, 0.022, mat=m), PM, y, z, -90)
R.add(rug_round(1.75, 1.15), 6.55, FL, 3.72, 80)

# ---- the children's room: two beds made, and the window -------------------------------------------------------------------------------
for x, c in ((11.38, (0x6a2a22, 0x7a6c4c)), (9.02, (0x2c4260, 0x6a6c5c))): R.add(quilt_bed(0.86, 1.78, c, 0.17, turned_back=False), x, FL, N - 0.92, 180)
NX = 10.2; R.add(table(0.42, 0.36, 0.52, 0x5a4028, turned=False, drawer=True), NX, FL, N - 0.20, 180); R.add(lamp_table(0.38, 0x2c4260, 0x6a6450, lit=False), NX + 0.06, FL + 0.52, N - 0.16); R.one(cut([(-0.10, 0), (0, 0.040), (0.10, 0), (0.10, 0.007), (0, 0.049), (-0.10, 0.007)], 0.15, 0.001), plain(0x5a1c16, 0.1, 30), x=NX - 0.08, y=FL + 0.52, z=N - 0.27, yaw=24)
for im, x, y, r_ in ((draw_window(), 10.42, 1.52, -3), (draw_bigfoot(), 9.96, 1.58, 3)): R.add(sheet_of(im, 0.34, 0.25, 0.02, r_), x, y, N - 0.004, 180)
DX = 9.7; R.add(table(1.02, 0.50, 0.62, 0x5a4028, turned=False), DX, FL, S + 0.32)
half = Crayon(300, 220, seed=30); half.fill(0, 196, 300, 222, GRASS); half.stroke([(210, 200), (206, 96), (222, 60)], 0x15130f, 9); half.stroke([(222, 60), (250, 96), (246, 200)], 0x15130f, 9); half.fill(214, 80, 244, 130, 0x15130f, 7, 6); half.oval(222, 74, 228, 82, 0xb02a18); half.oval(234, 74, 240, 82, 0xb02a18); half.person(60, 200, 80, RED); half.person(98, 200, 62, 0x9a6a2c, 0x7a5a28)
R.one(box(0.30, 0.0015, 0.22, 0.0003), flatprint(half.im, 0.30, 0.22), x=DX + 0.02, y=FL + 0.62, z=S + 0.36, yaw=172, d=2.6)
for i, c in enumerate((0x15130f, 0x8a2a1c, 0x2c4470, 0x3c5a2c, 0xa8822c)): R.one(rod((-0.04, 0.005, 0), (0.04, 0.005, 0), 0.0055, 6), plain(c), x=DX - 0.22 - 0.03 * (i % 2), y=FL + 0.62, z=S + 0.24 + 0.05 * i, yaw=i * 47)
R.add(stool(0x5a4632, 0.38), DX + 0.10, FL, S + 0.86, 15)
def chest(w=0.62, h=0.74, d=0.36):
    t = Thing(); p = painted(0x3e5468, 0x5a4a34, 0.8); t.add(box(w, h - 0.05, d, 0.006), p, y=0.03); t.add(box(w + 0.03, 0.028, d + 0.03, 0.007), p, y=h - 0.028)
    for i in range(3): t.add(box(w - 0.05, 0.195, 0.018, 0.005), p, y=0.06 + i * 0.212, z=d / 2 + 0.004); [t.add(ball(0.015, 8), wood(OAK), x=s * 0.17, y=0.145 + i * 0.212, z=d / 2 + 0.024) for s in (-1, 1)]
    return t
R.add(chest(), 8.42, FL, S + 0.21, 0); R.add(plush_bigfoot(), 8.42, FL + 0.74, S + 0.20, 14, grow=1.25)
# Two hooks by the door: one torch, and where the other was.
def torch_(): m = metal(0x6a6a64, brushed=0.4); return Thing().add(lathe([(0, 0), (0.017, 0), (0.018, 0.01), (0.018, 0.125), (0.030, 0.150), (0.031, 0.185), (0, 0.185)], 12, 45), lambda T: np.where((T.q[:, 1] > 0.183)[:, None], rgb(0x86806c), np.where((np.abs(T.q[:, 1] - 0.07) < 0.045)[:, None], rgb(0x5a1c14), m(T))))
R.one(box(0.018, 0.09, 0.34, 0.005), painted(TRIM, 0x33281c, 0.5), x=PK + 0.009, y=1.52, z=4.30)
for z in (4.20, 4.40): R.one(tube(curve([(PK + 0.02, 1.57, z), (PK + 0.06, 1.56, z), (PK + 0.07, 1.60, z)], 5), 0.006, 5), metal(IRON))
R.add(torch_(), PK + 0.055, 1.575, 4.20, 0, pitch=180); R.one(tube(curve([(PK + 0.055, 1.56, 4.20), (PK + 0.055, 1.62, 4.215), (PK + 0.055, 1.62, 4.185), (PK + 0.055, 1.56, 4.20)], 9), 0.003, 4), plain(0x141210))
R.add(rug_flat(1.5, 0.95, 0x2c4260, 0x5e563c, 'stripe', 0.14), 9.95, FL, 5.30, 4)
# The window: its frame, the sash thrown up, one curtain drawn back and the other gone out through it; the chair under it.
z0, z1, y0, y1 = OPEN; f_ = painted(TRIM, 0x33281c, 0.6)
for z, s in ((z0, -1), (z1, 1)): R.one(box(0.032, y1 - y0 + 0.10, 0.09, 0.006), f_, x=W - 0.016, y=y0 - 0.01, z=z + s * 0.045); R.one(box(0.17, y1 - y0, 0.02, 0.003), f_, x=W + 0.07, y=y0, z=z - s * 0.005)
R.one(box(0.032, 0.09, z1 - z0, 0.006), f_, x=W - 0.016, y=y1, z=(z0 + z1) / 2); R.one(box(0.30, 0.035, z1 - z0 + 0.24, 0.008), f_, x=W + 0.03, y=y0 - 0.035, z=(z0 + z1) / 2); R.one(box(0.026, 0.07, z1 - z0 + 0.16, 0.005), f_, x=W - 0.013, y=y0 - 0.105, z=(z0 + z1) / 2); R.one(box(0.17, 0.02, z1 - z0, 0.003), f_, x=W + 0.07, y=y1 - 0.015, z=(z0 + z1) / 2)
for y in (1.58, 2.05): R.one(box(0.034, 0.045, z1 - z0 - 0.02, 0.005), f_, x=W + 0.045, y=y, z=(z0 + z1) / 2)
R.one(box(0.030, 0.45, 0.03, 0.004), f_, x=W + 0.045, y=1.61, z=(z0 + z1) / 2)
rod_x = W - 0.085; R.one(rod((rod_x, y1 + 0.16, z0 - 0.24), (rod_x, y1 + 0.16, z1 + 0.24), 0.011, 6), metal(0x2a2622)); [R.one(ball(0.02, 8), metal(0x2a2622), x=rod_x, y=y1 + 0.14, z=z) for z in (z0 - 0.24, z1 + 0.24)]
KC = (0x33506a, 0x5a6a6a); R.add(curtain(0.34, 1.34, KC[0], 'stripe', KC[1], gather=4, seed=2), rod_x, y1 + 0.17 - 1.34, z0 - 0.06, 90)
def blown(u, v):
    p = curve([(rod_x, y1 + 0.165, 0), (rod_x + 0.02, 1.72, 0), (W + 0.02, 1.36, 0), (W + 0.26, 1.13, 0), (W + 0.46, 1.02, 0), (W + 0.56, 0.72, 0), (W + 0.53, 0.42, 0)], 200); i = np.clip(v * 199, 0, 199).astype(int); wd = 0.36 + 0.42 * v; g = 0.026 * np.sin(u * 25 + v * 4) * (0.5 + 0.7 * v)
    return p[i, 0] + g * (v > 0.45), p[i, 1] + g * (v <= 0.75) * (v > 0.3), z1 - 0.02 - (1 - u) * wd + 0.05 * v + g * (v < 0.3)
s_ = sheet(blown, 26, 26); u_, v_ = np.meshgrid(np.linspace(0, 1, 27), np.linspace(0, 1, 27), indexing='ij')
kb = cloth(KC[0], 'stripe', KC[1], 0.045 * 1.6, uv=(1, 0)); s2 = Shape(np.vstack([s_.v, s_.v]), np.vstack([s_.f, s_.f[:, ::-1] + len(s_.v)]), np.vstack([s_.n, -s_.n])); q_ = np.column_stack([(s2.v[:, 2] - z0), -s2.v[:, 1], 0 * s2.v[:, 0]]); s2.q = np.column_stack([q_[:, 0], q_[:, 1], q_[:, 2]])
R.one(s2, lambda T: cloth(KC[0], 'stripe', KC[1], 0.09, uv=(1, 0))(T) * (1 + 0.18 * np.sin(T.q[:, 0] * 40))[:, None], d=1.2)
R.add(chair(0x4a5a62, 'painted'), 11.52, FL, 4.86, 86)

if __name__ == '__main__': R.bake(sys.argv[1] if len(sys.argv) > 1 else None)
