"""What the army's dozer shoved down over the cave's mouth at Laurel Gap (Dec 27; docs/PART_ONE_MACHINES_PLAN.md): blasted rock, and the trees that came with it.
A piece each in src/data/laurelRubble.json (its place there, the ground at y 0, the mouth's middle at 0, x east, z out from the rock), its group 'p0', 'p1' ... so the
dozer's blade can roll it away by itself. 'driver': what's left of the man who drove it, about its own foot. Run: python3 laurel.py [outdir/] (half a minute)"""
import json, sys
from kit import *
from paint import *
from paint import step, noise, fbm
from pieces import *
from camp import frond, needles
from kit_people import smin, smax
DATA = json.load(open(os.path.join(HERE, '../../src/data/laurelRubble.json')))['pieces']

def rock(r, seed, tall=1.0, thin=1.0, tris=420, drilled=False):
    """Broken off the mountain: flat faces that meet at hard edges. drilled: half a shot hole down one of them."""
    g = np.random.default_rng(seed); n = g.normal(size=(15, 3)); n /= np.linalg.norm(n, axis=1, keepdims=True); n = np.vstack([n, [[0, 1, 0], [0, -1, 0]]]); d = np.concatenate([g.uniform(0.80, 1.06, 15), [0.95, 0.72]]); k = np.array([1, tall, thin]) * r
    def sdf(P):
        q = (P - [0, r * tall * 0.66, 0]) / k; o = np.full(len(P), -9.0)
        for a, b in zip(n, d): o = smax(o, q @ a - b, 0.014)
        o = o * k.min() + 0.045 * fbm(P + seed, 1.7) + 0.020 * noise(P + seed, 5)
        if drilled: o = np.maximum(o, 0.032 - np.hypot(P[:, 0] - 0.1 * r - 0.08 * P[:, 1], P[:, 2] - thin * r * 0.86))
        return o
    m = k * 1.25 + 0.1; return sculpt(sdf, (-m[0], -0.35 * r, -m[2]), (m[0], r * tall * 1.9, m[2]), 0.075 * r ** 0.5, tris)
def broken(seed):
    """Fresh inside, brown where it had been outside for ten thousand years; mud from the blade."""
    g = np.random.default_rng(seed); out = g.normal(size=3); out /= np.linalg.norm(out)
    def f(T):
        bed = np.sin(T.q[:, 1] * 19 + 3 * noise(T.q + seed, 1.2) + 2 * T.q[:, 0]); o = rgb(0x4e4a43) * (1 + 0.10 * bed + 0.24 * fbm(T.q + seed, 3.0, 4) + 0.10 * noise(T.q + seed, 42))[:, None]
        o = lerp(o, rgb(0x3a3024) * (1 + 0.3 * fbm(T.q + seed, 5))[:, None], step(0.35, 0.6, T.n @ out + 0.25 * noise(T.q + seed, 3))); chip = step(0.25, 0.6, noise(T.q + seed, 11)) * 0.22 + step(0.03, 0.0, np.abs(noise(T.q * [0.5, 3.2, 0.5] + seed, 1.1))) * 0.28 * step(0, 0.4, noise(T.q + seed, 1.3)); o = o * (1 - chip)[:, None]
        mud = step(0.75, 0.0, T.p[:, 1] + 0.5 * noise(T.p, 1.4)) * 0.75 + 0.5 * step(0.3, 0.7, fbm(T.p + 9, 1.3)) * step(0.2, 0.8, T.w[:, 1]); return lerp(o, rgb(0x33281c) * (1 + 0.25 * fbm(T.p, 9))[:, None], np.clip(mud, 0, 1))
    return f

def tree(seed, l=5.4):
    """A pine it pushed over, roots and all, lying along x with its roots at -x: snapped at the other end."""
    t = Thing(); g = np.random.default_rng(seed); P = [(-l / 2, 0, 0), (-l * 0.2, 0.05, 0.03), (l * 0.2, 0.02, -0.03), (l / 2, 0.1, 0.02)]; b = bark(0x35291e, 0x6a5236)
    t.add(tube(curve(P, 10), np.linspace(0.20, 0.13, 10), 9), b)
    for i in range(8): a = i * math.pi / 4; t.add(rod((l / 2 - 0.05, 0.1 + 0.07 * math.sin(a), 0.07 * math.cos(a)), (l / 2 + g.uniform(0.08, 0.42), 0.1 + 0.09 * math.sin(a), 0.09 * math.cos(a)), 0.045, 4, 0.004), split(0x7a6242), d=0.6)
    ball = sculpt(lambda Q: np.maximum(np.linalg.norm((Q - [-l / 2 - 0.05, 0, 0]) / [0.30, 0.62, 0.62], axis=1) * 0.35 - 0.35, -9) + 0.10 * fbm(Q + seed, 2.4) + 0.03 * noise(Q, 9), (-l / 2 - 0.6, -0.9, -0.9), (-l / 2 + 0.5, 0.9, 0.9), 0.08, 420); t.add(ball, lambda T: rgb(0x2e2318) * (1 + 0.35 * fbm(T.q, 5) + 0.15 * noise(T.q, 40))[:, None])
    for i in range(15):
        a = g.uniform(0, 6.28); r0 = g.uniform(0.25, 0.5); w = g.uniform(0.35, 0.75); q = np.array([-l / 2 - 0.1, r0 * math.sin(a), r0 * math.cos(a)]); e = np.array([0, math.sin(a), math.cos(a)])
        t.add(tube([q, q + e * w * 0.5 + [-0.14, 0.02, 0], q + e * w + [g.uniform(-0.35, 0.1), g.uniform(-0.15, 0.1), 0]], [0.045, 0.026, 0.006], 5), bark(0x3a2a1c), d=0.6)
    for i in range(11):  # its boughs, those that didn't snap off short
        x = g.uniform(-l * 0.12, l * 0.44); a = g.uniform(-0.6, 3.7); e = np.array([0.35, math.sin(a), math.cos(a)]); w = g.uniform(0.25, 1.25); q = np.array([x, 0.03, 0]); t.add(tube([q, q + e * w * 0.6, q + e * w + [0.1, -0.05, 0]], [0.035, 0.022, 0.008], 5), b, d=0.6)
        if w > 0.6:
            for k in range(3): m = q + e * w * (0.5 + 0.22 * k); t.add(frond(g.uniform(0.6, 0.95), seed * 90 + i * 5 + k), needles((0x252c1a, 0x3a331c, 0x1f2818)[k]), x=m[0], y=m[1], z=m[2], yaw=g.uniform(0, 360), pitch=g.uniform(-25, 25), roll=g.uniform(-20, 20), d=0.5)
    return t
def boughs(seed, r):
    """Tops and branches, driven in on each other."""
    t = Thing(); g = np.random.default_rng(seed); b = bark(0x3a2d20)
    for i in range(9):
        a = g.uniform(0, 6.28); l = g.uniform(0.9, 1.7) * r; e = np.array([math.cos(a), g.uniform(-0.05, 0.75), math.sin(a)]); q = np.array([g.uniform(-0.4, 0.4) * r, g.uniform(0.05, 0.5) * r, g.uniform(-0.4, 0.4) * r]) - e * l * 0.4; q[1] = max(q[1], 0.05)
        t.add(tube([q, q + e * l * 0.5 + g.normal(0, 0.05, 3), q + e * l], [0.034, 0.024, 0.007], 5), b, d=0.6)
        for k in range(6): m = q + e * l * (0.25 + 0.13 * k); t.add(frond(g.uniform(0.75, 1.15), seed * 70 + i * 7 + k), needles((0x232b18, 0x2c3620, 0x3f3319)[(i + k) % 3]), x=m[0], y=m[1], z=m[2], yaw=math.degrees(-a) + g.uniform(-60, 60), pitch=g.uniform(-30, 20), roll=g.uniform(-35, 35), d=0.5)
    return t

def coat_of(T): c = plain(0x26281a, 0.22, 5)(T); return lerp(c, rgb(0x240c09) * (1 + 0.2 * noise(T.q, 20))[:, None], 0.85 * step(0.10, 0.35, fbm(T.p + 3, 3.2)) * step(0.55, 0.2, np.abs(T.p[:, 0] - 14.1)))
def driver():
    """His helmet, on its side; his coat, half pulled off him; the flask he had on the step."""
    t = Thing(); t.put(Thing().add(lathe([(0, 0.150), (0.06, 0.145), (0.122, 0.075), (0.130, 0.012), (0.150, -0.010), (0.155, -0.005), (0.140, 0.010), (0.135, 0.075), (0.115, 0.130), (0.07, 0.160), (0.0, 0.165)], 16), painted(0x383c2a, 0x2c2a22, 0.5)), 0.55, 0.10, 0.30, yaw=30, pitch=-104)
    def coat(u, v): x = (u - 0.5) * (0.95 + 0.35 * np.sin(v * 3)); z = (v - 0.5) * 0.85 + 0.12 * np.sin(u * 5); return x, 0.03 + 0.055 * np.abs(np.sin(u * 8 + 3 * v)) + 0.05 * np.abs(np.sin(v * 7 - u * 4)) * (1 - np.abs(2 * u - 1)), z
    t.add(sheet(coat, 22, 16, 0.02), coat_of, z=-0.1); t.add(tube([(0.38, 0.06, -0.2), (0.62, 0.08, -0.42), (0.70, 0.05, -0.74)], [0.085, 0.075, 0.062], 9), coat_of)
    t.add(lathe([(0, 0), (0.045, 0), (0.045, 0.19), (0.036, 0.215), (0.036, 0.27), (0, 0.27)], 12), metal(0x3c4a3a, wear=0.5), x=-0.72, y=0.045, z=0.34, pitch=90, yaw=50)
    return t

def make(out=None):
    n = len(DATA); R = Room('laurel', 1536, info={'cull': False, 'ghosts': ['driver'], 'pivots': {**{'p%d' % i: [p['dx'], float(p['up']), p['dz']] for i, p in enumerate(DATA)}, 'driver': [14.0, 0.0, 0.0]}}); R.block(flat(-12, 18, -1, 12, 0.0)); R.block(box(20, 6, 0.4), z=-0.35, y=3)
    for i, p in enumerate(DATA):
        k, r, s = p['kind'], p['r'], 11 + i
        t = tree(s) if k == 'tree' else boughs(s, r) if k == 'boughs' else Thing().add(rock(r * (1.02 if k == 'rock' else 1.12), s, 1.0 if k == 'rock' else 1.45, 0.95 if k == 'rock' else 0.5, drilled=i in (2, 5)), broken(s))
        R.add(t, p['dx'], p['up'], p['dz'], yaw=p['yaw'], pitch=-14 if k == 'slab' else 0, roll={11: 14, 12: 17}.get(i, 0), group='p%d' % i)
    R.add(driver(), 14, 0, 0, group='driver'); R.bake(out)
if __name__ == '__main__': make(next((a for a in sys.argv[1:] if '/' in a), None))
