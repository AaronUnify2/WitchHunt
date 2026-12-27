"""What people left in their cars (Dec 27; docs/VEHICLES_PLAN.md, Aaron's pick 1A): one small thing in about one car in three, each only once in a game. Nothing he could want to pick up. A group each, its foot at
its pivot, its front to +z (the way the car faces). python3 leavings.py"""
from vehicles import *
from PIL import ImageDraw
import math

def child_seat():
    t = Thing(); shell = plastic(0x4a4238); pad = cloth(0x2c4058, 'plain', nap=0.2); web = cloth(0x1c1c1e, 'plain')
    t.add(box(0.40, 0.11, 0.40, 0.03), shell, z=0.02).add(pillow(0.34, 0.09, 0.34, 0.6), pad, y=0.09, z=0.05).add(box(0.38, 0.54, 0.05, 0.03).placed(pitch=-14), shell, y=0.08, z=-0.13).add(pillow(0.33, 0.50, 0.09, 0.6), pad, y=0.11, z=-0.12, pitch=-14)
    for sx in (-1, 1):
        t.add(cut([(-0.24, 0.02), (0.20, 0.02), (0.20, 0.16), (0.05, 0.22), (-0.08, 0.34), (-0.12, 0.54), (-0.28, 0.58), (-0.26, 0.2)], 0.035, 0.012).placed(yaw=-90), shell, x=sx * 0.205).add(pillow(0.05, 0.16, 0.16, 0.6), pad, x=sx * 0.165, y=0.44, z=-0.13)
    t.add(tube([(-0.07, 0.52, -0.155), (-0.075, 0.36, -0.09), (-0.05, 0.22, 0.0), (0.0, 0.175, 0.10)], 0.014, 4), web).add(tube([(0.07, 0.52, -0.155), (0.085, 0.36, -0.09), (0.15, 0.24, 0.02), (0.215, 0.22, 0.05), (0.245, 0.08, 0.06)], 0.014, 4), web)  # one strap done up, the other thrown over the side
    return t.add(box(0.055, 0.075, 0.02, 0.006), plastic(0x7a1c14), y=0.155, z=0.12, pitch=-50)

def road_map():
    im = Sign(640, 440, 0x9a9274); d = im.d; g = np.random.default_rng(5)
    for x, y, r in ((130, 110, 90), (470, 300, 130), (300, 60, 60)): d.ellipse([x - r, y - r * .7, x + r, y + r * .7], fill=hx(0x74805a))
    d.line([(0, 380), (120, 340), (240, 352), (330, 300), (420, 310), (640, 250)], fill=hx(0x4a6470), width=9)
    for k in range(9): p = np.cumsum(np.vstack([[g.uniform(0, 640), g.uniform(0, 440)], g.normal(0, 55, (6, 2))]), 0); d.line([tuple(q) for q in p], fill=hx(0x6a5a44), width=2)
    d.line([(30, 0), (90, 130), (210, 190), (330, 210), (460, 160), (640, 120)], fill=hx(0x8a5a2c), width=7); d.line([(44, 30), (92, 132), (212, 188), (330, 208), (372, 190)], fill=hx(0xa01c14), width=7, joint='curve'); d.line([(355, 172), (392, 208)], fill=hx(0xa01c14), width=8); d.line([(392, 172), (355, 208)], fill=hx(0xa01c14), width=8)
    for k in range(1, 4): d.line([(160 * k, 0), (160 * k, 440)], fill=hx(0x7e775e), width=3)
    d.line([(0, 220), (640, 220)], fill=hx(0x7e775e), width=3)
    f = lambda u, v: ((u - 0.5) * 0.44, 0.006 + 0.016 * np.abs(((u * 4) % 2) - 1) + 0.010 * np.abs(v * 2 - 1), (v - 0.5) * 0.28); pic = arr(im.im)
    return Thing().add(sheet(lambda u, v: f(u, v), 9, 5, 0.0015, 20), lambda T: at(pic, 0.5 - T.q[:, 0] / 0.44, T.q[:, 2] / 0.28 + 0.5), yaw=8, d=2.2)

def lead():
    t = Thing(); red = leather(0x6a1a14, 0.6); st = bare(0x7a7a76); t.add(tube(curve([(-0.14, 0.010, 0.12), (0.02, 0.010, 0.17), (0.15, 0.012, 0.08), (0.13, 0.012, -0.06), (-0.02, 0.014, -0.10), (-0.13, 0.016, -0.02), (-0.08, 0.018, 0.08), (0.05, 0.022, 0.10), (0.10, 0.024, 0.01), (0.03, 0.026, -0.06), (-0.10, 0.012, -0.14), (-0.20, 0.010, -0.10)], 40), 0.0075, 5), red, d=1.4)
    a = np.linspace(0, 2 * math.pi, 23)[:-1]; t.add(lathe([(0.066, 0), (0.071, 0), (0.071, 0.024), (0.066, 0.024), (0.066, 0)], 22), red, x=-0.02, y=0.004, z=-0.01, pitch=6, d=1.4)
    return t.add(tube([(0.052 * math.cos(q) - 0.02, 0.016, 0.0) for q in (0, .1)], 0.004, 4), st).add(drum(0.017, 0.003, 12, 0.001).placed(pitch=80), metal(0x8a7434), x=-0.02, y=0.006, z=0.074, d=1.6).add(box(0.05, 0.014, 0.014, 0.004), st, x=-0.21, y=0.004, z=-0.10, yaw=20)

def bracelet():
    t = Thing(); band = lambda T: np.where(((np.abs(np.arctan2(T.q[:, 0], T.q[:, 2])) < 0.75) & (np.abs(T.q[:, 1]) < 0.0075))[:, None], rgb(0x9c9888) * (0.35 + 0.75 * (np.mod(T.q[:, 1] / 0.005, 1) < 0.55))[:, None], rgb(0x7e8c94))
    a = np.linspace(0, 2 * math.pi, 21)[:-1]; ring = lathe([(0.0300, -0.010), (0.0312, -0.010), (0.0312, 0.010), (0.0300, 0.010), (0.0300, -0.010)], 22)
    return t.add(ring.placed(pitch=70), band, y=-0.105, d=2.6).add(rod((0, 0.03, 0), (0, -0.075, 0), 0.0012, 3), rubber(0x8a8472)).add(ball(0.009, 8), plastic(0x7a4a5a), y=-0.088)

def bags():
    t = Thing(); quilt = cloth(0x5a3a3a, 'check', c2=0x7a6c58, size=0.13); tick = cloth(0x8c8674, 'stripe', c2=0x4a5870, size=0.045)
    t.add(pillow(0.62, 0.30, 0.42, 0.55), cloth(0x2e3a30, 'plain'), x=-0.10, z=0.02).add(tube([(-0.30, 0.27, 0.05), (-0.22, 0.34, 0.06), (0.02, 0.34, 0.06), (0.10, 0.27, 0.05)], 0.013, 5), cloth(0x1a1c1a), x=0.0).add(pillow(0.56, 0.20, 0.42, 0.6), quilt, x=-0.06, y=0.25, z=-0.02, yaw=8, roll=4)
    t.add(pillow(0.50, 0.15, 0.38, 0.55), tick, x=-0.12, y=0.42, z=-0.01, yaw=-10, roll=-5)
    return t.add(pillow(0.42, 0.26, 0.38, 0.65), cloth(0x3a3048, 'plain'), x=0.42, z=0.0, yaw=14).add(pillow(0.46, 0.15, 0.36, 0.55), tick, x=0.40, y=0.22, z=-0.02, yaw=24, roll=10)

def rabbit():
    def sdf(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; q = np.column_stack([x, y, z]); s = kp.smin
        d = s(kp.ell(q, (0, 0.075, 0), (0.058, 0.078, 0.052)), kp.ell(q, (0, 0.182, 0.008), (0.048, 0.046, 0.046)), 0.020); d = s(d, kp.ell(q, (0, 0.170, 0.045), (0.024, 0.018, 0.020)), 0.012)
        d = s(d, kp.ell(q, (0.052, 0.022, 0.062), (0.024, 0.024, 0.056)), 0.012); d = s(d, kp.ell(q, (0.064, 0.095, 0.022), (0.018, 0.046, 0.020)), 0.010); return s(d, kp.ell(P, (-0.036, 0.265, -0.004), (0.017, 0.062, 0.010)), 0.010)
    plush = cloth(0x7a6c5c, 'plain', nap=0.35); belly = lambda T: lerp(plush(T), rgb(0x9a8e7a) * (1 + 0.2 * noise(T.p, 90))[:, None], (np.hypot(T.q[:, 0] / 0.034, (T.q[:, 1] - 0.075) / 0.05) < 1) & (T.n[:, 2] > 0.35))
    t = Thing().add(sculpt(sdf, (-0.10, -0.01, -0.08), (0.10, 0.36, 0.14), 0.0062, 1100), belly, d=1.6)
    t.add(tube(curve([(0.034, 0.215, 0), (0.052, 0.262, 0), (0.078, 0.262, 0.012), (0.092, 0.215, 0.022)], 7), [0.014, 0.017, 0.018, 0.018, 0.017, 0.015, 0.011], 7), plush, d=1.4)  # an ear that's lost its stuffing
    for x in (-0.019, 0.019): t.add(ball(0.0062, 7), plastic(0x0c0a08), x=x, y=0.186, z=0.050)
    return t.add(ball(0.006, 6, 0.7), leather(0x4a2422), y=0.172, z=0.064).add(tube([(-0.045, 0.142, 0.028), (0, 0.136, 0.05), (0.045, 0.142, 0.028), (0.03, 0.146, -0.035), (-0.03, 0.146, -0.035)], 0.0055, 5, closed=True), cloth(0x5a1c24, 'plain'))

def cake():
    t = Thing(); card = plain(0x8c8674, 0.05); ice = lambda T: np.where((T.q[:, 1] > 0.066)[:, None], rgb(0xa89c90), rgb(0xa08a86)) * (1 + 0.06 * fbm(T.q, 60))[:, None]
    for x0, z0, w, d in ((0, 0.142, 0.30, 0.004), (0, -0.142, 0.30, 0.004), (0.148, 0, 0.004, 0.29), (-0.148, 0, 0.004, 0.29)): t.add(box(w, 0.055, d, 0), card, x=x0, z=z0)
    t.add(box(0.30, 0.004, 0.29, 0), card).add(box(0.30, 0.004, 0.27, 0).placed(pitch=0), card, y=0.055, z=-0.147, pitch=-68).add(lathe([(0, 0.004), (0.123, 0.004), (0.121, 0.066), (0.112, 0.074), (0.09, 0.076), (0, 0.075)], 22), ice, d=1.4)
    for k in range(18): a = k * 2 * math.pi / 18; t.add(ball(0.0095, 6), rgbc(0x8a4450), x=0.108 * math.cos(a), y=0.078, z=0.108 * math.sin(a), d=0.6)
    for k in range(7): a = k * 2 * math.pi / 7 + 0.3; t.add(rod((0, 0, 0), (0, 0.055, 0), 0.0035, 5), lambda T, c=[0x4a6a86, 0x9a8a3c, 0x8a3a34][k % 3]: rgb(c) * (0.7 + 0.5 * (np.mod((T.q[:, 1] + 0.4 * T.q[:, 0]) / 0.012, 1) < 0.5))[:, None], x=0.066 * math.cos(a), y=0.074, z=0.066 * math.sin(a)).add(rod((0, 0.055, 0), (0.001, 0.063, 0), 0.0009, 3), dark(0x14110e), x=0.066 * math.cos(a), y=0.074, z=0.066 * math.sin(a), d=0.4)
    return t
def rgbc(c): return lambda T: np.broadcast_to(rgb(c), (len(T.q), 3))

def thermos():
    t = Thing(); tartan = cloth(0x5a1a18, 'check', c2=0x1c3024, size=0.035); st = bare(0x74746e, 0.05)
    t.put(Thing().add(drum(0.041, 0.20, 18, 0.006), tartan).add(drum(0.0425, 0.012, 18, 0.002), st, y=-0.004).add(lathe([(0.041, 0.196), (0.039, 0.205), (0.024, 0.212), (0.022, 0.232), (0, 0.232)], 18), st), -0.10, 0.043, 0.03, roll=90, yaw=20)
    return t.add(lathe([(0, 0), (0.034, 0), (0.040, 0.055), (0.037, 0.055), (0.031, 0.004), (0, 0.004)], 18), plastic(0x6a1c18), x=0.10, z=0.10).add(drum(0.0345, 0.001, 16, 0), dark(0x0f0805), x=0.10, y=0.038, z=0.10).add(pillow(0.16, 0.05, 0.13, 0.4), plain(0x86806c, 0.2, 30), x=0.09, z=-0.07, yaw=-15)

def dress():
    """On its hanger, in the cleaner's bag, laid along the back seat."""
    def f(u, v):
        x = u * 1.02 - 0.34; w = np.interp(u, [0, 0.10, 0.18, 0.30, 0.38, 0.55, 1.0], [0.07, 0.15, 0.13, 0.11, 0.10, 0.19, 0.27]); a = (v - 0.5) * 2; z = a * w; folds = np.sin(a * 13 + u * 3) * 0.013 * np.clip((u - 0.35) * 3, 0, 1)
        return x, 0.022 + 0.055 * (1 - a * a) * np.interp(u, [0, .2, .38, .7, 1], [0.4, 1, .7, 1.2, 0.9]) + folds, z
    white = lambda T: rgb(0x9c988c) * (1 + 0.10 * noise(T.q, 34) + 0.10 * (np.mod(T.q[:, 0] / 0.022, 1) < 0.3) * (T.q[:, 0] < 0.05) * (noise(T.q, 120) > 0.1))[:, None]; film = lambda T: rgb(0x8e979a) * (0.72 + 0.65 * step(0.45, 0.8, np.abs(noise(T.q * [1, 1, 2.2], 13))))[:, None]
    t = Thing().add(sheet(f, 34, 30, 0.003, 60), lambda T: lerp(white(T), film(T), 0.75 * step(0.50, 0.75, np.abs(noise(T.q * [0.7, 1, 2.4], 11)))), d=1.3)
    t.add(tube(curve([(-0.33, 0.045, 0.0), (-0.40, 0.045, 0.0), (-0.43, 0.047, 0.022), (-0.462, 0.047, 0.0), (-0.445, 0.047, -0.022)], 12), 0.0028, 4), bare(0x7a7a76)).add(tube([(-0.335, 0.045, 0), (-0.27, 0.035, 0.15)], 0.0035, 4), bare(0x7a7a76)).add(tube([(-0.335, 0.045, 0), (-0.27, 0.035, -0.15)], 0.0035, 4), bare(0x7a7a76))
    return t.add(box(0.075, 0.002, 0.045, 0), plain(0x8a5a6a), x=-0.36, y=0.048, z=0.035, yaw=25)

def letters():
    t = Thing(); env = lambda c: lambda T: np.where(((np.abs(T.q[:, 0] + 0.078) < 0.014) & (np.abs(T.q[:, 2] + 0.032) < 0.016))[:, None], rgb(0x7a2c24), np.where(((np.abs(T.q[:, 0] - 0.01) < 0.045) & (np.abs(T.q[:, 2]) < 0.022) & (np.mod(T.q[:, 2] / 0.012, 1) < 0.22))[:, None], rgb(0x20242e), rgb(c)))
    for k, (dx, a, c) in enumerate(((0, 0, 0x94907e), (0.004, 3, 0x8c8a80), (-0.003, -2, 0x9a907a), (0.002, 2, 0x8e8e86), (-0.002, -1, 0x968e78))): t.add(box(0.21, 0.007, 0.105, 0.001), env(c), x=dx, y=0.0072 * k, yaw=a, d=1.5)
    return t.add(box(0.005, 0.040, 0.111, 0.001), rubber(0x6a3a22), x=0.03, y=-0.001).add(box(0.21, 0.003, 0.105, 0.001), env(0x94907e), x=0.17, y=0.004, z=0.06, yaw=35, d=1.5)

ALL = {'childSeat': child_seat, 'map': road_map, 'lead': lead, 'bracelet': bracelet, 'bags': bags, 'rabbit': rabbit, 'cake': cake, 'thermos': thermos, 'dress': dress, 'letters': letters}
def make(out=None):
    at_ = {k: (3.0 * (i % 5), 0.0, 3.0 * (i // 5)) for i, k in enumerate(ALL)}; q = Room('leavings', 1024, [(x + dx, 0.9, z + dz) for x, _, z in at_.values() for dx, dz in ((-1, 0.5), (1, 0.5), (0, 1.2), (0, -0.8))], {'pivots': {k: [float(a) for a in v] for k, v in at_.items()}, 'ghosts': [], 'cull': False})
    for k, f in ALL.items(): q.add(f(), *at_[k], group=k); (q.block(flat(-0.6, 0.6, -0.4, 0.4, -0.001), *at_[k]) if k != 'bracelet' else None)
    q.bake(out)
if __name__ == '__main__': make(next((a for a in sys.argv[1:] if '/' in a), None))
