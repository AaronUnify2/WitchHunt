"""What the vehicles share (Dec 27; Aaron: "step up the quality"; docs/VEHICLES_PLAN.md): the paints of things left out in the woods
for a week (dust, mud, pine needles, scuffs), wheels, and the bake. quad.py, cars.py and ute.py are the machines.

A vehicle stands on y 0 about its own middle. What the game moves (a wheel, the bars, a lid) is a group of its own."""
from pieces import *
import kit_people as kp

MUD, DUST, NEEDLE, STEEL_, RUBBER = rgb(0x3a2c1e), rgb(0x6a6250), rgb(0x4a3018), 0x55585a, 0x161616

def left_out(paint, mud=0.6, top=0.42, dust=0.3, needles=0.0):
    """paint, and what a week in the woods puts on it: mud thrown up to about `top` metres, dust on what faces up, needles lying there."""
    def f(T):
        c = paint(T); y, up = T.p[:, 1], np.clip(T.w[:, 1], 0, 1)
        c = lerp(c, DUST * (0.8 + 0.3 * noise(T.p, 30))[:, None], dust * step(0.45, 0.95, up) * (0.55 + 0.45 * fbm(T.p + 3, 5)))
        n = noise(T.p + 5, 9) * 0.5 + 0.5; splash = 0.6 * step(0.66, 0.86, noise(T.p * [1, 0.55, 1] + 11, 62) * 0.5 + 0.5) * step(top * 1.7, top * 0.6, y)
        m = np.clip(step(top, top * 0.25, y + (n - 0.5) * top * 0.9) * (0.45 + 0.55 * n) + 0.75 * splash, 0, 1) * mud; c = lerp(c, MUD * (0.75 + 0.5 * noise(T.p, 70))[:, None], m)
        if needles:
            x, z = T.p[:, 0], T.p[:, 2]; on = 0
            for k in range(3): a = 0.5 + k * 1.1; u, v = x * math.cos(a) + z * math.sin(a), -x * math.sin(a) + z * math.cos(a); i, j = np.floor(u / 0.055 + hashed(np.floor(v / 0.016), k) * 9), np.floor(v / 0.016); on = on + (hashed(i * 7 + j * 13, k) < needles * 0.16) * (np.abs(np.mod(v / 0.016, 1) - 0.5) < 0.16) * (np.mod(u / 0.055 + hashed(j, k) * 9, 1) < 0.85) * step(-0.25, 0.25, fbm(T.p + 8, 4))
            c = lerp(c, NEEDLE * (0.8 + 0.5 * hashed(np.floor(x * 40) + np.floor(z * 40) * 3))[:, None], np.clip(on, 0, 1) * step(0.75, 0.95, up) * 0.85)
        return c
    return f

def plastic(c, fade=0.18, scuff=0.35):
    """Moulded, faded by the sun where it faces up, scraped pale along its edges and where boots go."""
    c = col(c)
    def f(T):
        o = c * (1 + 0.06 * fbm(T.q + T.seed, 6) + fade * np.clip(T.n[:, 1], 0, 1))[:, None]; g = 0.5 + 0.5 * noise(T.q * [1, 1, 0.12] + T.seed, 70)
        return lerp(o, c * 1.5 + 0.05, scuff * step(0.72, 0.9, g) * step(0.1, 0.6, fbm(T.q + T.seed, 5)))
    return f
def rubber(c=RUBBER): c = col(c); return lambda T: c * (1 + 0.25 * fbm(T.q + T.seed, 18))[:, None]
def bare(c=STEEL_, rust=0.15): return metal(c, rust=rust, wear=0.4)
def dark(c=0x0b0b0b): c = col(c); return lambda T: np.broadcast_to(c, (len(T.q), 3))

def flipped(s): return Shape(s.v, s.f[:, ::-1], -s.n)
def turned(shape): return shape.placed(roll=-90)  # a thing turned about y, laid with its axle along x (its top to +x)

def tyre(r, w, rim, blocks=0, tall=0.02, bulge=0.12, seg=26, rows=2):
    """Its axle along x, about the origin. blocks: a knobbly's lugs round it (0: a road tyre, its grooves painted)."""
    h = w / 2; side = r - rim; p = [(rim, -h * 0.72), (rim + side * 0.18, -h * 0.94), (rim + side * 0.55, -h * (1 + bulge)), (r - side * 0.16, -h * 0.96), (r - 0.004, -h * 0.74), (r, -h * 0.3), (r, h * 0.3), (r - 0.004, h * 0.74), (r - side * 0.16, h * 0.96), (rim + side * 0.55, h * (1 + bulge)), (rim + side * 0.18, h * 0.94), (rim, h * 0.72)]
    def road(T):
        a = np.arctan2(T.q[:, 0], T.q[:, 2]); rr = np.hypot(T.q[:, 0], T.q[:, 2]); y = T.q[:, 1]; c = col(RUBBER) * (1 + 0.2 * fbm(T.q, 18) + 0.55 * step(r - side * 0.2, r - 0.01, rr))[:, None]
        if not blocks: tread = step(r - side * 0.2, r - 0.01, rr); g = (np.abs(np.mod(y / (w * 0.2) + 0.5, 1) - 0.5) < 0.10) | (np.mod(a * 28 / math.pi + 4 * np.abs(y) / w, 1) < 0.16) & (np.abs(y) > w * 0.2); c = c * (1 - 0.65 * tread * g)[:, None]
        ring = (np.abs(rr - (rim + side * 0.35)) < 0.004) | (np.abs(rr - (rim + side * 0.72)) < 0.003); return c * (1 + 0.5 * ring)[:, None]
    t = Thing().add(turned(lathe(p, seg, 50)), road)
    for i in range(blocks):
        for k in range(rows):
            a = 360 * (i + 0.5 * (k % 2)) / blocks; x = (k - (rows - 1) / 2) * (w * 0.92 / rows); t.add(box(w * 0.80 / rows, tall * 2, r * 2 * math.pi / blocks * 0.46, 0).placed(x, r - tall * 1.05, 0, yaw=22 * (1 if k % 2 else -1)).placed(pitch=a), rubber(0x1d1c1b), d=0.7)
    return t

def grit(T, c): return c * (1 + 0.18 * fbm(T.q + T.seed, 14))[:, None]

def round_it(w, l, h, near=1.1, far=3.2):
    """Where anyone outside could be looking from."""
    out = []
    for m, hs in ((near, (0.5, 1.1, 1.66, 2.1)), (far, (0.4, 1.7, 3.0))):
        for a in np.linspace(0, 2 * math.pi, 17)[:-1]: x, z = math.sin(a), math.cos(a); k = 1 / max(abs(x) / (w / 2 + m), abs(z) / (l / 2 + m)); out += [(x * k, y, z * k) for y in hs]
    return out

class Vehicle(Room):
    """moved: { group: (where it turns) }; ghosts: groups that shade nothing (they open, or turn)."""
    def __init__(self, name, size, w, l, h, moved=None, ghosts=(), eyes=(), info=None):
        moved = moved or {}; super().__init__(name, size, round_it(w, l, h) + list(eyes), {'pivots': {k: [float(a) for a in v] for k, v in moved.items()}, 'ghosts': list(ghosts), **(info or {})})
        self.block(flat(-w * 2, w * 2, -l, l, 0.0))
