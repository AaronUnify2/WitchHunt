"""The cars left on the roads (Dec 27, docs/VEHICLES_PLAN.md): a sedan, a family wagon with its roof loaded, a pickup, the
sheriff's car, an army truck. Metres, y up, FRONT TO +Z, its left (the steering wheel's side) to +x.
Run: python3 cars.py [sedan wagon pickup police army] -> public/rooms/<car>.bin, .webp (src/render/carModels.js draws them).

Groups: 'room' the body; 'bonnet', 'boot', 'door' (its right front, the one that's searched), 'door2' swing; '...Pane' is glass and
goes with its group; 'wheel' made once, its axle along x and its outside to +x; 'battery'; 'far' the whole car, plainly, for far off.
Mask: (1,0,0) takes the car's own paint, (0,1,0) glass, (0,0,1) a lamp that lights when the alarm's going."""
import sys
from kit import *
from vehicles import *
from paint import *
from paint import step, noise, fbm, Image, ImageDraw

PAINT, GLASS, LAMP, NONE = (1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0)

def coat(T):  # the car's colour goes over it: near white, a little chalky on top
    c = 0.86 * (1 + 0.05 * fbm(T.p * [1, 1, 0.7] + T.seed, 3) + 0.03 * noise(T.p, 60)); up = np.clip(T.w[:, 1], 0, 1)
    c = c * (1 - 0.10 * step(0.3, 0.9, noise(T.p * [3, 14, 1.2] + 3, 5)) * (1 - up)); return np.repeat(np.clip(c, 0, 1)[:, None], 3, 1)
def under_coat(T): return coat(T) * 0.62
def pane(T): return rgb(0x5a645e) * (0.75 + 0.5 * step(-0.2, 0.7, fbm(T.p * [1, 2, 1] + 2, 4)))[:, None]
chrome = lambda r=0.12: metal(0x6e6e6a, rust=r, wear=0.35)
trim, black_ = plastic(0x1a1a19, fade=0.1, scuff=0.25), dark(0x0a0a0a)
def lens(c, ribs=0.012):
    c = col(c); return lambda T: c * (0.72 + 0.4 * (np.mod(T.p[:, 0] / ribs, 1) < 0.55) + 0.1 * noise(T.p, 40))[:, None]
def vinyl(c, pleat=0.0):
    c = col(c)
    def f(T):
        o = c * (1 + 0.12 * fbm(T.q + T.seed, 9) + 0.10 * noise(T.q, 90))[:, None]
        if pleat: o = o * (1 - 0.45 * step(0.12, 0.0, np.abs(np.mod(T.q[:, 0] / pleat + 0.5, 1) - 0.5)))[:, None]
        return lerp(o, o * 0.45, step(0.35, 0.75, fbm(T.q * 1.7 + T.seed + 4, 4)) * 0.7)
    return f
def flecked(c): c = col(c); return lambda T: c * (0.75 + 0.5 * hashed(np.floor(T.q[:, 0] * 260) + 57 * np.floor(T.q[:, 2] * 260) + 91 * np.floor(T.q[:, 1] * 260)))[:, None] * (1 - 0.35 * step(0.2, 0.7, fbm(T.q + 5, 4)))[:, None]

def mirror(s):
    m = Shape(s.v * [-1, 1, 1], s.f[:, ::-1], s.n * [-1, 1, 1]); m.q, m.m = s.q * [-1, 1, 1], s.m * [-1, 1, 1]; return m

def skin(P, out, lip=0.0, crease=34, back=False, only=None):
    """A panel through a grid of points, facing `out` (a direction, or a point it faces away from: ('from', x, y, z)); lip: its
    edges folded in this far (only: which: 'u0u1v0v1'); back: it has an inside too."""
    P = np.asarray(P, float); nu, nv = P.shape[0] - 1, P.shape[1] - 1; k = nv + 1; idx = lambda i, j: i * k + j; V = P.reshape(-1, 3)
    F = np.array([t for i in range(nu) for j in range(nv) for t in ([idx(i, j), idx(i + 1, j), idx(i + 1, j + 1)], [idx(i, j), idx(i + 1, j + 1), idx(i, j + 1)])])
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); mid = V[F].mean(1); want = np.array(out, float) if not isinstance(out[0], str) else mid - np.array(out[1:], float)
    flip = (fn * want).sum() < 0; F = F[:, ::-1] if flip else F; s = smooth(V, F, crease)
    if not (lip or back): return s
    a, b = np.gradient(P, axis=0), np.gradient(P, axis=1); n = np.cross(a, b) * (-1 if flip else 1); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9); Q = (P - n * max(lip, 0.004)).reshape(-1, 3); o = len(V); G = []
    sides = {'v0': [idx(i, 0) for i in range(nu + 1)], 'u1': [idx(nu, j) for j in range(nv + 1)], 'v1': [idx(i, nv) for i in range(nu, -1, -1)], 'u0': [idx(0, j) for j in range(nv, -1, -1)]}
    for name, r in sides.items():
        if only and name not in only: continue
        for c, e in zip(r[:-1], r[1:]): q = [[c, o + c, o + e], [c, o + e, e]]; G += [t[::-1] for t in q] if flip else q
    G = np.array(G); fold = smooth(np.vstack([V, Q]), G, 30); s = s + fold
    if back: s = s + smooth(Q, F[:, ::-1], crease)
    return s.again()

def swept(path, prof, crease=40):
    """prof [(out, up)...] run along path [(x, z)...] (its outside on the left as it goes +x across the front)."""
    p = np.array(path, float); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.column_stack([-t[:, 1], t[:, 0]]); return np.array([[(p[i, 0] + n[i, 0] * o, y, p[i, 1] + n[i, 1] * o) for o, y in prof] for i in range(len(p))])

class Car:
    """The numbers a car's drawn from. Half widths; z ahead."""
    def __init__(s, **k): s.__dict__.update(k)
    def plan(s, z):  # half its width there: drawn in toward the ends
        z = np.asarray(z, float); f = np.clip((z - s.zf) / (s.nose - s.zf), 0, 1.2); r = np.clip((s.zr - z) / (s.zr - s.tail), 0, 1.2); return s.w * (1 - s.pf * f ** 2.2 - s.pr * r ** 2.2)
    def x(s, y, z):  # the side of it
        t = (np.asarray(y, float) - s.sill) / (s.belt - s.sill); low = s.plan(z) * np.interp(t, [-0.3, 0, .2, .45, .60, .64, .9, 1], s.side); k = np.clip((np.asarray(y) - s.belt) / (s.eave - s.belt), 0, 1.1)
        high = s.xb + (s.xr - s.xb) * k + 0.014 * np.sin(np.clip(k, 0, 1) * math.pi); return np.where(np.asarray(y) <= s.belt + 1e-6, low, high)
    def arch(s, z):
        z = np.asarray(z, float); b = np.full(z.shape, s.sill, float)
        for c in (s.zf, s.zr): d = s.R ** 2 - (z - c) ** 2; b = np.where(d > 0, np.maximum(b, s.r + np.sqrt(np.maximum(d, 0)) * s.squash), b)
        return b
    def cols(s, z0, z1, n):  # where to cut across a panel: close together round a wheel
        c = set(np.linspace(z0, z1, n).round(4))
        for w in (s.zf, s.zr):
            for a in np.linspace(0, math.pi, s.round): z = w + s.R * 0.9999 * math.cos(a); c |= {round(z, 4)} if z0 < z < z1 else set()
        c = sorted(c); keep = [c[0]]
        for z in c[1:-1]:
            if z - keep[-1] > 0.02 and c[-1] - z > 0.02: keep.append(z)
        return np.array(keep + [c[-1]])
    def hoodw(s, z): return np.minimum(s.hw, s.plan(z) * s.side[-1] - 0.045)
    def hoody(s, z): return s.hy0 + (s.hy1 - s.hy0) * np.clip((np.asarray(z, float) - s.hz0) / (s.hz1 - s.hz0), 0, 1.05) ** 1.5
    def flank(s, z0, z1, top, inner, n=4, rows=5, curl=0.045, lip=0.022, only=None, base=None):
        """One panel of the side: up from the sill (or the wheel) to `top(z)`, and over to `inner(z)`."""
        out = []
        for z in s.cols(z0, z1, n):
            b = max(float(s.arch(z)), base or -9); t = float(top(z)); e = float(inner(z)); ys = t - curl; col = [(float(s.x(y, z)), y, z) for y in np.linspace(b, max(ys, b + 0.01), rows)]; xs = col[-1][0]
            for a in np.radians([30, 60, 90]) if s.fine else [math.pi / 2]: col.append((e + (xs - e) * math.cos(a), ys + curl * math.sin(a), z))
            out.append(col)
        return skin(out, (1, 0.3, 0), lip, only=only)
    def on(s, pts, nu=1, nv=3, off=0.0, lip=0.0, out=(1, 0.2, 0), back=False):
        """Four corners (z, y) on the side of it, filled in."""
        a, b, c, d = (np.array(p, float) for p in pts); u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); q = ((1 - u) * (1 - v))[..., None] * a + (u * (1 - v))[..., None] * b + (u * v)[..., None] * c + ((1 - u) * v)[..., None] * d
        return skin(np.stack([s.x(q[..., 1], q[..., 0]) + off, q[..., 1], q[..., 0]], -1), out, lip, back=back)
    def strip(s, z0, z1, y, h, off=0.010, n=5):
        zs = s.cols(z0, z1, n) if s.arch(np.array([z0, z1])).max() > y - h else np.linspace(z0, z1, n); return skin([[(float(s.x(y + k * h / 2, z)) + o, y + k * h / 2, z) for k, o in ((-1, 0.0), (-0.7, off), (0.7, off), (1, 0.0))] for z in zs if float(s.arch(z)) < y - h / 2 + 0.005], (1, 0, 0))

def both(t, shape, paint, **k): t.add(shape, paint, **k); t.add(mirror(shape), paint, **k)

# ---- the pieces all of them have -----------------------------------------------------------------------------------------

def hood(s, n=6):  # (made up in the air over the car, so its underside isn't left as dark as when it's shut)
    """The lid of the engine: a crown to it, two creases, and its braced underside."""
    t = Thing(); zs = np.linspace(s.hz0, s.hz1, n + 1); us = np.array([-1, -.94, -.62, -.56, -.2, .2, .56, .62, .94, 1]) if s.fine else np.linspace(-1, 1, 4); w = lambda z: float(s.hoodw(z))
    P = [[(u * w(z), float(s.hoody(z)) + s.crown * (1 - abs(u) ** 2.5) + (0.008 if 0.58 > abs(u) else 0), z + 0.012 * (abs(u) ** 2) * -(z - s.hz0) / (s.hz1 - s.hz0)) for u in us] for z in zs]
    t.add(skin(P, (0, 1, 0), 0.026), coat, mask=PAINT, d=1.0)
    if s.fine:
        Q = [[(u * w(z) * 0.97, float(s.hoody(z)) + s.crown * (1 - abs(u) ** 2.5) - 0.022, z) for u in np.linspace(-1, 1, 5)] for z in np.linspace(s.hz0 + 0.02, s.hz1 - 0.02, 4)]; t.add(skin(Q, (0, -1, 0)), flecked(0x23211d), d=0.45)
        for a, b in (((-0.7, 0.1), (0.0, 0.93)), ((0.7, 0.1), (0.0, 0.93)), ((-0.75, 0.93), (0.75, 0.93)), ((-0.75, 0.06), (0.75, 0.06))):
            pa, pb = ((u * w(s.hz0 + v * (s.hz1 - s.hz0)), float(s.hoody(s.hz0 + v * (s.hz1 - s.hz0))) - 0.018 + s.crown * 0.6, s.hz0 + v * (s.hz1 - s.hz0)) for u, v in (a, b)); t.add(tube([pa, pb], 0.018, 4, ends=False), under_coat, mask=PAINT, d=0.4)
    return t

def glasses(s, lo, hi, nx=4, ny=3, bow=0.05, facing=1):
    """A windscreen or a back window: between (x, y, z) at one bottom corner and one top corner, bowed out."""
    return [[((1 - v) * lo[0] * u + v * hi[0] * u, (1 - v) * lo[1] + v * hi[1], (1 - v) * lo[2] + v * hi[2] + facing * bow * (1 - u * u)) for v in np.linspace(0, 1, ny + 1)] for u in np.linspace(-1, 1, nx + 1)]

def roof(s, n=5, m=9):
    zs = np.linspace(s.rz1, s.rz0, n + 1); a = np.radians(np.linspace(-90, 90, m)); P = []
    for z in zs:
        k = (z - s.rz0) / (s.rz1 - s.rz0) * 2 - 1; dip = 0.016 * abs(k) ** 3; P.append([(math.copysign(abs(math.sin(b)) ** 0.62, b) * (s.xr + 0.012), s.eave - 0.012 + (s.top - s.eave + 0.012) * max(math.cos(b), 0) ** 0.62 - dip * max(math.cos(b), 0) ** 0.5, z + 0.03 * (k if k > 0 else k) * max(math.cos(b), 0) ** 0.5) for b in a])
    return P

def wheel(s, rim=0.19, w=0.19, style='steel'):
    """Its axle along x, about the middle of it, outside to +x."""
    t = Thing(); r, h = s.r, w / 2; t.put(tyre(r, w, rim, blocks=s.__dict__.get('lugs', 0), tall=0.016, seg=22)); st = metal(0x5e5e59 if style != 'army' else 0x2c3022, rust=0.35, wear=0.3)
    if style == 'cap': prof = [(rim * 1.02, h * 0.70), (rim * 1.04, h * 0.86), (rim * 0.94, h * 0.88), (rim * 0.86, h * 0.62), (rim * 0.60, h * 0.70), (rim * 0.36, h * 0.92), (rim * 0.30, h * 1.0), (0, h * 1.04)]
    elif style == 'army': prof = [(rim * 1.02, h * 0.7), (rim * 1.04, h * 0.84), (rim * 0.9, h * 0.8), (rim * 0.84, h * 0.1), (rim * 0.45, h * 0.1), (rim * 0.36, h * 0.55), (rim * 0.30, h * 0.62), (0, h * 0.62)]
    else: prof = [(rim * 1.02, h * 0.7), (rim * 1.04, h * 0.84), (rim * 0.92, h * 0.84), (rim * 0.86, h * 0.35), (rim * 0.62, h * 0.28), (rim * 0.52, h * 0.48), (rim * 0.34, h * 0.50), (rim * 0.30, h * 0.78), (0, h * 0.80)]
    def face(T):
        a = np.arctan2(T.q[:, 0], T.q[:, 2]); rr = np.hypot(T.q[:, 0], T.q[:, 2]) / rim; c = st(T); n = 18 if style == 'cap' else 8
        hole = (np.abs(np.mod(a * n / (2 * math.pi), 1) - 0.5) < 0.24) & (np.abs(rr - 0.74) < (0.10 if style == 'cap' else 0.07)); c = np.where(hole[:, None], c * 0.18, c)
        nuts = (np.abs(np.mod(a * 5 / (2 * math.pi), 1) - 0.5) < 0.10) & (np.abs(rr - 0.44) < 0.05); return np.where((nuts & (style != 'cap'))[:, None], c * 0.4, c)
    t.add(turned(lathe(prof, 20, 40)), face, d=1.3); t.add(turned(lathe([(0, -h * 0.5), (rim, -h * 0.6), (rim, -h * 0.72)], 10)), black_, d=0.2); return t

def battery():
    """On its tray: a black case, its lid, a red clamp and a black one with their cables."""
    t = Thing(); t.add(box(0.26, 0.165, 0.175, 0.006), plastic(0x17171a, scuff=0.5)).add(box(0.265, 0.028, 0.18, 0.005), plastic(0x2a2a2c), y=0.165)
    for k in range(3): t.add(drum(0.013, 0.007, 7, 0), plastic(0x55534a), x=-0.045 + 0.045 * k, y=0.192, z=0.03)
    t.add(panel(0.16, 0.07), lambda T: np.where((np.abs(T.q[:, 1]) < 0.012)[:, None], rgb(0xb8b2a0), rgb(0x6a1a14) * (1 + 0.2 * fbm(T.q, 20))[:, None]), y=0.09, z=0.0885)
    for x, c in ((-0.095, 0x8e0f0a), (0.095, 0x0d0d0f)):
        t.add(drum(0.010, 0.03, 7, 0), bare(0x9a988e), x=x, y=0.19, z=-0.04).add(box(0.042, 0.022, 0.055, 0.005), plastic(c, scuff=0.1), x=x, y=0.198, z=-0.045).add(tube(curve([(x, 0.210, -0.06), (x, 0.225, -0.12), (x * 1.3, 0.13, -0.17), (x * 1.5, 0.02, -0.18)], 7), 0.0085, 5, ends=False), rubber(c), d=0.6)
    return t

def seat(w, c, pleat=0.075, back=0.56, heads=(), lean=14, deep=0.52):
    """Standing on y 0, its front to +z: a cushion, a back and whatever heads lean on."""
    t = Thing(); v = vinyl(c, pleat); t.add(pillow(w, 0.17, deep, 0.28, 14, 5), v, y=0.10, z=0.02, d=0.8).add(box(w * 0.92, 0.11, deep * 0.8, 0.01), black_, z=-0.01, d=0.3); b = pillow(w, 0.15, back, 0.26, 14, 5).placed(pitch=-90 + lean); y0 = b.v[:, 1].min(); t.add(b, v, y=0.18 - y0, z=-deep * 0.44 - 0.02, d=0.8)
    for x in heads: t.add(pillow(0.27, 0.09, 0.17, 0.4, 10, 4).placed(pitch=-90 + lean), vinyl(c), x=x, y=0.18 + back + 0.10, z=-deep * 0.44 - 0.12, d=0.7).add(rod((x, 0.12 + back, -deep * 0.44 - 0.10), (x, 0.24 + back, -deep * 0.44 - 0.13), 0.008, 4), bare())
    return t

def dashboard(s, w, c, wood_=False):
    """Across the car, its face to -z, its foot at y 0 (0.34 tall): dials behind the wheel, vents, a radio, the glove box."""
    t = Thing(); P = [[(x, y, z - 0.03 * (abs(x) / w) ** 2) for y, z in ((0.02, 0.06), (0.10, -0.06), (0.22, -0.075), (0.285, -0.075), (0.315, -0.03), (0.32, 0.08), (0.31, 0.24))] for x in np.linspace(-w, w, 9)]; pad = plastic(c, fade=0.05, scuff=0.15)
    def face(T):
        o = pad(T) * (1 + 0.15 * noise(T.p, 70))[:, None]; x, y = T.q[:, 0], T.q[:, 1]; f = T.n[:, 2] < -0.5
        def rect(x0, x1, y0, y1): return f & (x > x0) & (x < x1) & (y > y0) & (y < y1)
        if wood_: o = np.where((f & (y > 0.10) & (y < 0.215))[:, None], wood(0x3c2716, along=0, scuff=0)(T) * 0.8, o)
        for x0 in (-0.62, 0.62 - 0.12, 0.03): g = rect(x0, x0 + 0.12, 0.228, 0.272); o = np.where(g[:, None], np.where((np.mod(y / 0.009, 1) < 0.5)[:, None], 0.012, 0.05), o)
        r = rect(-0.02, 0.15, 0.13, 0.19); o = np.where(r[:, None], rgb(0x101010), o); o = np.where((rect(0.015, 0.115, 0.158, 0.182))[:, None], np.where((np.mod(x / 0.008, 1) < 0.25)[:, None], rgb(0x8a8870), rgb(0x2a2c20)), o)
        for cx in (0.0, 0.13): o = np.where((f & (np.hypot(x - cx, y - 0.146) < 0.010))[:, None], rgb(0x7a7870), o)
        l = f & (np.abs(np.maximum(np.abs(x + 0.40) / 0.19, np.abs(y - 0.155) / 0.055) - 1) < 0.03); return np.where(l[:, None], o * 0.25, o)
    t.add(skin(P, (0, 0.5, -1), crease=50), face, d=1.0)
    ends = np.array(P[0]); c0 = ends.mean(0)
    for f in (-1, 1): e = np.array(P[0 if f < 0 else -1]); t.add(skin([[p for p in e], [(e[0][0], e[:, 1].mean(), e[:, 2].mean())] * len(e)], (f, 0, 0)), pad, d=0.4)
    def dials(T):
        x, y = T.q[:, 0], T.q[:, 1]; o = np.full((len(x), 3), 0.018)
        for cx, r in ((-0.075, 0.043), (0.055, 0.052), (-0.15, 0.024), (0.135, 0.024)):
            d, a = np.hypot(x - cx, y), np.arctan2(x - cx, y); tick = (d > r * 0.76) & (d < r * 0.95) & (np.mod(a / 0.42 + 0.5, 1) < 0.22) & (np.abs(a) < 2.3); hand = (np.abs((x - cx) * math.cos(-2.2) - y * math.sin(-2.2)) < 0.0022) & (d < r * 0.8) & (a < 0); o = np.where((np.abs(d - r) < 0.003)[:, None], 0.12, o); o = np.where(tick[:, None], rgb(0xb8b49c), o); o = np.where(hand[:, None], rgb(0xb04018), o)
        return o
    t.add(panel(0.36, 0.115).placed(yaw=180, pitch=0), dials, x=s.driver, y=0.235, z=-0.082, d=1.6).add(box(0.40, 0.022, 0.09, 0.008), pad, x=s.driver, y=0.298, z=-0.085)
    # the wheel, its column and stalks
    W = Thing(); a = np.linspace(0, 2 * math.pi, 21)[:-1]; W.add(tube([(0.185 * math.cos(b), 0, 0.185 * math.sin(b)) for b in a], 0.0125, 6, closed=True), rubber(0x1b1a18), d=0.8).add(drum(0.055, 0.03, 12, 0.008), plastic(0x1c1b19), y=-0.035)
    for b in (0, 180, 90): W.add(box(0.15, 0.010, 0.034, 0.003).placed(x=0.105, y=-0.018), plastic(0x24231f), yaw=b)
    t.put(W, s.driver, 0.27, -0.27, pitch=-62).add(rod((s.driver, 0.25, -0.24), (s.driver, 0.12, 0.02), 0.028, 8), plastic(0x1a1917)).add(rod((s.driver, 0.24, -0.19), (s.driver - 0.17, 0.27, -0.22), 0.0045, 4), black_).add(rod((s.driver, 0.24, -0.19), (s.driver + 0.15, 0.26, -0.22), 0.0045, 4), black_)
    return t

def door_card(s, z0, z1, y0, y1, c):
    """The inside of a door: its card, the armrest, the winder and the handle."""
    t = Thing(); P = [[(float(s.x(y, z)) - 0.075, y, z) for y in np.linspace(y0, y1, 4)] for z in np.linspace(z0, z1, 4)]; pad = vinyl(c)
    def card(T): y = T.p[:, 1]; return np.where((y < y0 + (y1 - y0) * 0.30)[:, None], flecked(0x26221c)(T), np.where((np.abs(y - (y0 + (y1 - y0) * 0.62)) < 0.012)[:, None], rgb(0x6a6860) * 0.6, pad(T)))
    m = (z0 + z1) / 2; x = float(s.x((y0 + y1) / 2, m)) - 0.075; h = y1 - y0; t.add(skin(P, (-1, 0, 0)), card, d=0.7).add(box(0.06, 0.05, (z1 - z0) * 0.42, 0.014), pad, x=x - 0.028, y=y0 + h * 0.52, z=m - 0.06, d=0.6).add(rod((x - 0.03, y0 + h * 0.42, m + 0.22), (x - 0.03, y0 + h * 0.55, m + 0.27), 0.007, 5), chrome(), d=0.5).add(box(0.02, 0.022, 0.09, 0.005), chrome(), x=x - 0.008, y=y0 + h * 0.80, z=m + 0.16, d=0.5)
    t.add(skin([[(float(s.x(y1 - 0.004, z)) - d, y1 + 0.004, z) for d in (0.012, 0.075)] for z in (z0, z1)], (0, 1, 0)), black_, d=0.3); return t

def engine(s, y0, zc, wide=0.62):
    """Everything under the hood: the block, the round air cleaner, the fan and radiator, hoses, a washer bottle, the tray for the battery."""
    t = Thing(); iron, alu, hose = metal(0x34322e, rust=0.5), metal(0x5c5b56, rust=0.1), rubber(0x131312); h = float(s.hoody(zc)) - 0.045; bx, by, bz = s.battery; z0, z1 = s.hz0 - 0.02, s.hz1 - 0.06
    for sx in (-1, 1): P = [[(sx * wide * (1 if y < h - 0.12 else 1.0), y, z) for y in (y0 - 0.04, h - 0.10)] + [(sx * (float(s.hoodw(z)) + 0.012), float(s.hoody(z)) - 0.028, z)] for z in np.linspace(z0 - 0.03, z1 + 0.06, 6)]; t.add(skin(P, (-sx, 0.4, 0)), under_coat, mask=PAINT, d=0.55)
    t.add(skin([[(x, y, z0 + 0.03) for y in (y0 - 0.04, float(s.hoody(z0)) - 0.03)] for x in (-float(s.hoodw(z0)) - 0.01, 0, float(s.hoodw(z0)) + 0.01)], (0, 0, 1)), under_coat, mask=PAINT, d=0.55).add(flat(-wide, wide, z0, z1, y0 - 0.03), dark(0x080807), d=0.25)
    t.add(box(0.40, h - y0 - 0.16, 0.54, 0.02), iron, y=y0, z=zc)  # the block, and its covers
    for sx in (-1, 1): t.add(box(0.13, 0.075, 0.48, 0.02).placed(roll=sx * -22), painted(0x26384a, under=0x4a4844, chips=0.6), x=sx * 0.165, y=h - 0.225, z=zc).add(tube(curve([(sx * 0.24, h - 0.24, zc + 0.18), (sx * 0.33, h - 0.32, zc + 0.05), (sx * 0.33, h - 0.42, zc - 0.22)], 6), 0.028, 6), metal(0x4a3426, rust=0.9), d=0.6)
        
    t.add(lathe([(0.0, 0), (0.195, 0), (0.205, 0.012), (0.205, 0.062), (0.19, 0.078), (0.05, 0.088), (0.0, 0.088)], 20), metal(0x4a4a46, rust=0.2), y=h - 0.125, z=zc + 0.02).add(drum(0.018, 0.02, 8), bare(0x9a988e), y=h - 0.04, z=zc + 0.02).add(tube(curve([(0.15, h - 0.09, zc + 0.15), (0.24, h - 0.09, zc + 0.30), (0.30, h - 0.12, zc + 0.42)], 6), 0.032, 7), plastic(0x1c1c1a), d=0.6)
    zr = z1 - 0.10; rad = lambda T: rgb(0x1a1a18) * (0.6 + 0.7 * (np.mod(T.q[:, 0] / 0.010, 1) < 0.5) * (np.mod(T.q[:, 1] / 0.020, 1) < 0.7))[:, None]; rh = float(s.hoody(zr)) - 0.05 - y0
    t.add(box(wide * 1.5, rh, 0.045, 0.006), rad, y=y0, z=zr).add(box(wide * 1.95, 0.035, 0.09, 0.006), under_coat, y=y0 + rh - 0.01, z=zr + 0.02, mask=PAINT).add(drum(0.022, 0.02, 8), bare(0x8a887e), x=-0.10, y=y0 + rh + 0.022, z=zr)
    t.add(lathe([(0.21, 0), (0.225, 0), (0.225, 0.08), (0.21, 0.08), (0.21, 0)], 16).placed(pitch=90), plastic(0x161615), y=y0 + rh * 0.52, z=zr - 0.11, d=0.5)
    for k in range(5): t.add(box(0.055, 0.17, 0.008, 0.002).placed(yaw=28, y=0.02).placed(roll=72 * k), plastic(0x24241f), y=y0 + rh * 0.52, z=zr - 0.075, d=0.5)
    for r, x, y in ((0.065, 0, 0.12), (0.05, 0.17, 0.26), (0.04, -0.17, 0.24)): t.add(drum(r, 0.03, 12).placed(pitch=90), alu, x=x, y=y0 + y, z=zc + 0.28, d=0.7)
    t.add(tube(curve([(0.22, y0 + rh - 0.06, zr - 0.03), (0.20, h - 0.13, zr - 0.14), (0.06, h - 0.16, zc + 0.26)], 8), 0.021, 7, ends=False), hose, d=0.6).add(tube(curve([(-0.24, y0 + 0.08, zr - 0.03), (-0.26, y0 + 0.10, zr - 0.18), (-0.12, y0 + 0.14, zc + 0.24)], 7), 0.021, 6, ends=False), hose, d=0.5)
    t.add(box(0.13, 0.17, 0.10, 0.015), lambda T: rgb(0xa09c88) * (0.55 + 0.35 * step(0.10, 0.09, T.q[:, 1]) + 0.1 * fbm(T.q, 8))[:, None], x=-abs(bx) - 0.06, y=by, z=bz + 0.03).add(drum(0.022, 0.015, 8), plastic(0x23406a), x=-abs(bx) - 0.06, y=by + 0.17, z=bz + 0.03)  # washer bottle
    t.add(drum(0.095, 0.07, 14, 0.015).placed(pitch=90), metal(0x2c2b28, rust=0.4), x=s.driver, y=h - 0.13, z=z0 + 0.05).add(box(0.05, 0.05, 0.15, 0.008), alu, x=s.driver, y=h - 0.155, z=z0 + 0.20).add(box(0.055, 0.035, 0.11, 0.006), plastic(0xa8a490), x=s.driver, y=h - 0.105, z=z0 + 0.21, d=0.6)
    t.add(box(0.30, 0.012, 0.21, 0.003), metal(0x24221f, rust=0.8), x=bx, y=by - 0.013, z=bz).add(box(0.09, 0.06, 0.13, 0.008), plastic(0x18181a), x=bx + 0.02, y=h - 0.10, z=z0 + 0.12)
    for x0, z, x1, zz in ((-0.14, zc + 0.16, 0.02, zc - 0.22), (-0.14, zc, 0.02, zc - 0.24), (0.14, zc + 0.14, 0.03, zc - 0.22), (0.14, zc - 0.03, 0.04, zc - 0.24)): t.add(tube(curve([(x0, h - 0.17, z), (x0 * 0.9, h - 0.12, (z + zz) / 2), (x1, h - 0.15, zz)], 5), 0.0055, 4, ends=False), rubber(0x3a1512), d=0.4)
    return t.add(tube(curve([(bx, by + 0.02, bz - 0.14), (bx - 0.04, by - 0.02, bz - 0.35), (0.22, h - 0.30, zc)], 6), 0.010, 5, ends=False), hose, d=0.4)

def wells(s, inner):
    """Dark inside the wheel arches."""
    t = Thing()
    for zc in (s.zf, s.zr):
        a = np.linspace(0, math.pi, 9); y = lambda b: max(s.sill - 0.05, s.r + s.R * 1.01 * math.sin(b) * s.squash); P = [[(x, y(b), zc + s.R * 1.01 * math.cos(b)) for x in (inner, float(s.plan(zc)) * 0.955)] for b in a]; both(t, skin(P, ('from', 0, 9, zc), 0.004, back=True), dark(0x0a0908), d=0.3); both(t, skin([[(inner, yy, zc + s.R * 1.01 * math.cos(b)) for yy in (0.16, y(b))] for b in a], (1, 0, 0), 0.004, back=True), dark(0x080807), d=0.3)
    return t

def bumper(s, z, ends, y0, y1, paint, strip=True, out=0.03, n=15, w=None):
    """Round an end of it: z its face, ends where it stops along the side."""
    a = np.radians(np.linspace(-90, 90, n)); w = w or s.w * 0.985; f = 1 if z > 0 else -1; path = [(math.copysign(abs(math.sin(b)) ** 0.42, b) * w * f, ends + (z - ends) * max(math.cos(b), 0) ** 0.42) for b in a]; h = y1 - y0; t = Thing()
    prof = [(-0.03, y0), (out * 0.6, y0 + h * 0.06), (out, y0 + h * 0.28), (out, y0 + h * 0.72), (out * 0.55, y0 + h * 0.96), (-0.04, y1)]; t.add(skin(swept(path, prof), ('from', 0, (y0 + y1) / 2, ends * 0.6), crease=40), paint)
    if strip: t.add(skin(swept(path, [(out - 0.002, y0 + h * 0.36), (out + 0.012, y0 + h * 0.40), (out + 0.012, y0 + h * 0.60), (out - 0.002, y0 + h * 0.64)]), ('from', 0, (y0 + y1) / 2, ends * 0.6)), trim, d=0.7)
    return t

_sign = {}
def plate(text, w=0.30, h=0.15, bg=0xb4ae98, ink=0x24304c):
    """A number plate: made up, no state's."""
    def f(T):
        k = (text, bg)
        if k not in _sign: im = Image.new('RGB', (320, 160), hx(bg)); d = ImageDraw.Draw(im); d.rounded_rectangle((5, 5, 314, 154), 12, outline=hx(ink), width=4); d.text((160, 88), text, font=font('narrow', 76), fill=hx(ink), anchor='mm'); _sign[k] = arr(im)
        c = at(_sign[k], T.q[:, 0] / w + 0.5, 0.5 - T.q[:, 1] / h); return lerp(c, col(0x3a2e22), 0.75 * step(0.1, 0.6, fbm(T.q + T.seed, 12)))
    return panel(w, h), f

# ---- the ones with a boot (or a tailgate) --------------------------------------------------------------------------------

def numbers(kind, fine=True):
    base = dict(kind=kind, fine=fine, round=9 if fine else 5, driver=0.38, r=0.32, R=0.395, squash=1.0, sill=0.24, belt=0.92, eave=1.385, top=1.45, side=[.90, .945, .98, .995, 1.0, .985, .968, .955], pf=.10, pr=.07, crown=0.020, w=0.89, zf=1.35, zr=-1.35, nose=2.24, tail=-2.24, hw=0.83, hz0=0.77, hz1=2.16, hy0=0.895, hy1=0.80,
                bz0=-2.17, bz1=-1.52, by=0.955, bw=0.81, xb=0.825, xr=0.60, cowl=(0.70, 0.925), rz1=0.18, rz0=-1.04, back=(-1.52, 0.965), a=(0.64, -0.42), b=(-0.44, -1.17), battery=(0.45, 0.575, 1.75), trim_=0x3a2a22, dash=0x2a201a)
    if kind == 'wagon': base.update(rz0=-2.06, back=(-2.17, 0.93), pr=.05, trim_=0x4a3420, dash=0x32251a, eave=1.40, top=1.47, xr=0.63)
    if kind == 'police': base.update(w=0.91, zf=1.42, zr=-1.42, nose=2.34, tail=-2.34, hw=0.85, hz0=0.80, hz1=2.20, hy0=0.910, hy1=0.815, bz0=-2.22, bz1=-1.58, by=0.975, bw=0.83, xb=0.84, xr=0.63, cowl=(0.72, 0.945), belt=0.935, eave=1.44, top=1.505, rz1=0.20, rz0=-1.08, back=(-1.58, 0.985), a=(0.66, -0.44), b=(-0.46, -1.22), battery=(0.45, 0.585, 1.85), trim_=0x24211d, dash=0x16161a)
    return Car(**base)

def body(s, q=None):
    """Its outside. q: a Vehicle to add the moving pieces to (None: everything in one, for far off)."""
    t = Thing(); far = q is None; k = dict(d=1.0) if not far else dict(d=0.35); wagon = s.kind == 'wagon'; cop = s.kind == 'police'
    def paint(shape, two=True, mask=PAINT, p=coat, **o): (both if two else lambda *a, **b: t.add(*a, **b))(*((t, shape, p) if two else (shape, p)), mask=mask, **{**k, **o})
    lip = 0 if far else 0.022; g = 0.005; hoodtop = lambda z: float(s.hoody(z)) + (0 if z > s.hz0 else 0.02) - 0.002; belt = lambda z: s.belt; sill_in = lambda z: float(s.xb) + 0.004
    # front wings, up over their shoulders to the hood; doors; back wings, up to the boot
    paint(s.flank(s.a[0] + g, s.hz1 - 0.02, lambda z: hoodtop(z) if z > s.hz0 else s.belt, lambda z: (float(s.hoodw(z)) + g) if z > s.hz0 else (sill_in(z) + float(s.hoodw(s.hz0)) + g) / 2, n=5, lip=lip))
    doors = {}
    D = Thing(); D.add(s.flank(s.a[1] + g, s.a[0] - g, belt, sill_in, n=4, lip=lip), coat if not cop else cream, mask=PAINT if not cop else NONE, **k)
    paint(s.flank(s.b[1] + g, s.b[0] - g, belt, sill_in, n=4, lip=lip), p=cream if cop else coat, mask=NONE if cop else PAINT)
    deck = (lambda z: s.belt) if wagon else (lambda z: s.by - 0.003 if z < s.bz1 else s.belt + (s.by - s.belt) * min(1, max(0, (s.b[1] - z) / (s.b[1] - s.bz1)))); inner = (lambda z: sill_in(z)) if wagon else (lambda z: min(s.bw, float(s.plan(z)) * .955 - 0.04) + g if z < s.bz1 else sill_in(z))
    paint(s.flank(s.tail + 0.07, s.b[1] - g, deck, inner, n=6, lip=lip)); both(t, s.on([(s.a[0] + 0.05, s.sill - 0.07), (s.zr + s.R, s.sill - 0.07), (s.zr + s.R, s.sill + 0.012), (s.a[0] + 0.05, s.sill + 0.012)], 1, 2, -0.012), coat, mask=PAINT, **k)
    # what holds the roof up
    m = dict(nu=1, nv=3, off=0.006, lip=0 if far else 0.03, back=not far); az, ab = s.cowl; top = s.eave
    both(t, s.on([(az + 0.02, s.belt), (az - 0.10, s.belt), (s.rz1 - 0.075, top), (s.rz1 + 0.01, top)], **m), coat, mask=PAINT, **k); zb = (s.a[1] + s.b[0]) / 2
    both(t, s.on([(zb + 0.045, s.belt), (zb - 0.045, s.belt), (zb - 0.075, top), (zb - 0.005, top)], **m), black_ if not cop else coat, mask=NONE if not cop else PAINT, **k)
    if wagon: both(t, s.on([(s.b[1] + 0.06, s.belt), (s.b[1] - 0.05, s.belt), (s.b[1] - 0.06, top), (s.b[1] + 0.04, top)], **m), coat, mask=PAINT, **k); both(t, s.on([(-1.98, s.belt), (s.tail + 0.075, s.belt), (s.rz0 + 0.01, top), (-1.90, top)], **m), coat, mask=PAINT, **k)
    else: both(t, s.on([(s.b[1] + 0.01, s.belt), (s.back[0] - 0.01, s.belt + 0.01), (s.rz0 - 0.015, top), (s.rz0 + 0.12, top)], **m), coat, mask=PAINT, **k)
    P = roof(s, 4 if far else 6, 7 if far else 11); t.add(skin(P, (0, 1, 0), 0 if far else 0.02), coat, mask=PAINT, **k); both(t, s.on([(s.rz1 + 0.005, top - 0.045), (s.rz0 - 0.005 if not wagon else s.rz0, top - 0.045), (s.rz0 - 0.005, top + 0.004), (s.rz1, top + 0.004)], 1, 1, 0.008), coat, mask=PAINT, **k)
    # its glass
    gl = Thing() if not far else t; go = pane if not far else (lambda T: rgb(0x10141a) * (0.8 + 0.5 * noise(T.p, 3))[:, None]); gk = dict(mask=GLASS, d=0.55 if not far else 0.3)
    gl.add(skin(glasses(s, (s.hw - 0.045, ab + 0.005, az), (s.xr - 0.015, top + 0.012, s.rz1 + 0.012), bow=0.07 if not far else 0, nx=4 if not far else 1, ny=3 if not far else 1), (0, 0.5, 1)), go, **gk)
    bz, by = s.back; tail_ = s.tail + 0.07; gl.add(skin(glasses(s, (s.xb - 0.07 if not wagon else s.xb - 0.09, by if not wagon else s.belt + 0.03, bz), (s.xr - 0.03, top + 0.008 if not wagon else top - 0.02, s.rz0 - 0.012 if not wagon else s.rz0 + 0.01), bow=0.05 if not far else 0, nx=4 if not far else 1, ny=3 if not far else 1, facing=-1), (0, 0.4, -1)), go, **gk)
    side_glass = lambda z0, z1, t0, t1, thing: both(thing, s.on([(z0, s.belt + 0.004), (z1, s.belt + 0.004), (t1, top - 0.03), (t0, top - 0.03)], 1, 2 if not far else 1, -0.012), go, **gk)
    fz = lambda z, y: z + 0  # (a door's window follows the pillar in front of it)
    side_glass(s.b[0] - 0.05, s.b[1] - 0.02 if not wagon else s.b[1] + 0.05, zb - 0.07, s.rz0 + 0.11 if not wagon else s.b[1] + 0.05, gl)
    if wagon: side_glass(s.b[1] - 0.04, -1.97, s.b[1] - 0.05, -1.89, gl)
    if far: side_glass(az - 0.10, zb + 0.04, s.rz1 - 0.07, zb, t)
    # the ends: a face for the lamps, a bumper
    hw = float(s.hoodw(s.hz1)); face = lambda x, z0: z0 - 0.055 * (x / s.w) ** 2 * np.sign(z0); fy = float(s.hoody(s.hz1)); n = 9 if not far else 3
    P = [[(x, y, face(x, s.hz1 + dz)) for y, dz in ((0.50, 0.03), (fy - 0.03, 0.04), (fy - 0.005, 0.025), (fy - 0.004, 0.0))] for x in np.linspace(-s.w * 0.905, s.w * 0.905, n)]; t.add(skin(P, (0, 0.2, 1)), coat, mask=PAINT, **k)
    P = [[(x, y, face(x, s.tail + dz)) for y, dz in ((0.46, 0.02), (s.by - 0.05 if not wagon else s.belt, 0.0), (s.by - 0.01 if not wagon else s.belt + 0.03, 0.03), (s.by - 0.006 if not wagon else s.belt + 0.03, 0.068 if wagon else s.bz0 - s.tail + 0.006))] for x in np.linspace(-s.w * 0.93, s.w * 0.93, n)]; t.add(skin(P, (0, 0.2, -1)), coat, mask=PAINT, **k)
    cb = chrome(0.25) if not cop else plastic(0x1e1e1d); B = bumper(s, s.nose + 0.0, s.zf + s.R + 0.07, 0.36, 0.555, cb, strip=not far, n=15 if not far else 7); t.put(B); t.put(bumper(s, s.tail, s.zr - s.R - 0.07, 0.37, 0.565, cb, strip=not far, n=15 if not far else 7))
    for z, f in ((s.nose - 0.05, 1), (s.tail + 0.05, -1)): t.add(skin([[(x, y, face(x, z) - f * 0.02) for y in (0.21, 0.39)] for x in np.linspace(-s.w * 0.93, s.w * 0.93, 5)], (0, 0, f)), trim, d=0.3)
    if not far: details(s, t, gl, D, face)
    else:
        for sx in (-1, 1):
            t.add(panel(0.36, 0.11), lens(0xa8a594), x=sx * 0.57, y=0.70, z=s.hz1 + 0.035, mask=LAMP, d=0.4).add(panel(0.42, 0.12).placed(yaw=180), lens(0x5a120c), x=sx * 0.56, y=0.79, z=s.tail - 0.035, mask=LAMP, d=0.4)
        t.add(panel(0.70, 0.13), dark(0x0c0c0c), y=0.70, z=s.hz1 + 0.047, d=0.4).put(hood(s, 2)); lid(s, t, far=True); t.put(D); t.add(mirror(D.parts[0].shape), D.parts[0].paint, mask=D.parts[0].mask, **k); t.put(wells(s, 0.6))
        for zc in (s.zf, s.zr): both(t, turned(drum(s.r, 0.20, 12, 0.02)), rubber(0x141413), x=0.0, d=0.3) if 0 else [t.add(turned(drum(s.r, 0.20, 12, 0.03)).placed(x=sx * s.wx - 0.10, y=s.r, z=zc), lambda T: np.where((np.hypot(T.q[:, 1], T.q[:, 2]) < 0.19)[:, None], rgb(0x5a5a54), rgb(0x141312)), d=0.3) for sx in (-1, 1)]
        if cop: lightbar(s, t, far=True)
        if wagon: panels(s, t, far=True); load(s, t, far=True)
    return t, gl, D

def cream(T): return rgb(0x8c8468) * coat(T) / 0.86
def lid(s, t, far=False):
    """The boot's lid."""
    n = 3 if far else 7
    if s.kind == 'wagon': return
    P = [[(u * min(s.bw, float(s.plan(z)) * .955 - 0.045), s.by + 0.018 * (1 - abs(u) ** 2.4) - (0.010 if abs(u) > .97 else 0), z) for u in np.linspace(-1, 1, n)] for z in np.linspace(s.bz1 - 0.004, s.bz0 + 0.004, 3 if far else 5)]; t.add(skin(P, (0, 1, 0), 0 if far else 0.024, back=not far), coat, mask=PAINT, d=1.0 if not far else 0.35)

def details(s, t, gl, D, face):
    """Lamps, grille, handles, mirrors, trim, badges and what's under it all."""
    cop, wagon = s.kind == 'police', s.kind == 'wagon'; ch = chrome(); z = s.hz1 + 0.04; W = 0.72 if not cop else 0.80
    # the grille and its four lamps (two, on the sheriff's)
    t.add(box(W, 0.150, 0.06, 0.006), ch if not cop else trim, y=0.625, z=z - 0.014)
    def bars(T): a = np.mod(T.q[:, 0] / 0.036 + 0.36, 1) if not cop else np.mod(T.q[:, 1] / 0.030 + 0.36, 1); return rgb(0x6e6e68) * (0.06 + 0.85 * (a < 0.28))[:, None]
    t.add(panel(W - 0.03, 0.12), bars, y=0.70, z=z + 0.0165, d=1.3).add(box(0.05, 0.03, 0.012, 0.004), ch, y=0.742, z=z + 0.018)
    for sx in (-1, 1):
        xs = (0.47, 0.68) if not cop else (0.585,); w = 0.185 if not cop else 0.33
        for x in xs: Z = face(x, z) - 0.008; t.add(box(w + 0.026, 0.142, 0.05, 0.01), ch if not cop else trim, x=sx * x, y=0.632, z=Z - 0.022).add(skin([[(u * w / 2, v * 0.052, 0.012 * (1 - u * u * v * v)) for v in (-1, 0, 1)] for u in (-1, -.4, .4, 1)], (0, 0, 1)), lens(0xb4b2a2), x=sx * x, y=0.703, z=Z + 0.004, mask=LAMP, d=1.1)
        t.add(box(0.17, 0.05, 0.02, 0.006), lens(0x8a4a14), x=sx * (0.60), y=0.572, z=face(0.6, z) - 0.002, d=0.7)
        x, w, h, y = (0.54, 0.44, 0.13, 0.79) if not wagon else (0.755, 0.10, 0.30, 0.70); Zt = face(x, s.tail) - 0.004; t.add(box(w + 0.03, h + 0.03, 0.03, 0.008), ch if not cop else trim, x=sx * x, y=y - h / 2 - 0.015, z=Zt + 0.006)
        t.add(box(w, h, 0.028, 0.008), lambda T, w=w, h=h, wag=wagon: np.where((np.abs((T.q[:, 0] / w) if not wag else (T.q[:, 1] / h - 0.5)) * 2 < 0.24)[:, None], rgb(0x8c8a80), rgb(0x6a140d) * (0.65 + 0.5 * (np.mod(T.q[:, 1] / 0.012, 1) < 0.5))[:, None]), x=sx * x, y=y - h / 2, z=Zt - 0.006, mask=LAMP, d=1.0)
        t.add(box(0.11, 0.04, 0.012, 0.004), lens(0x7a3c10), x=0, d=0.5) if 0 else None
    p, f = plate({'sedan': '4RT 882', 'wagon': 'KL7 206', 'police': 'S-117'}[s.kind]); (t.add(p, f, y=0.70, z=s.tail - 0.006, yaw=180, d=1.6).add(box(0.32, 0.165, 0.012, 0.004), trim, y=0.617, z=s.tail + 0.002) if not wagon else t.add(skin([[(x, y, face(x, s.tail - 0.004)) for y in (0.60, s.belt - 0.012)] for x in np.linspace(-0.66, 0.66, 5)], (0, 0, -1)), dark(0x070707), d=0.4))
    # the strip down its sides, handles, mirrors, wipers, an aerial
    y = 0.60
    for a, b in ((s.a[0] + 0.012, s.hz1 - 0.12), (s.b[1] + 0.012, s.b[0] - 0.012), (s.tail + 0.12, s.b[1] - 0.012)): both(t, s.strip(a, b, y, 0.045, 0.011), trim, d=0.6)
    D.add(s.strip(s.a[1] + 0.012, s.a[0] - 0.012, y, 0.045, 0.011), trim, d=0.6)
    def handle(thing, z, two): x = float(s.x(0.80, z)); h = box(0.016, 0.026, 0.125, 0.005).placed(x + 0.014, 0.785, z); r = skin([[(x + 0.002, yy, zz) for yy in (0.772, 0.826)] for zz in (z - 0.075, z + 0.075)], (1, 0, 0)); (both(thing, r, black_, d=0.5), both(thing, h, ch, d=0.8)) if two else thing.add(r, black_, d=0.5).add(h, ch, d=0.8)
    handle(t, s.b[1] + 0.14, True); handle(D, s.a[1] + 0.13, False)
    for u in (0.045,): D.add(skin([[(float(s.x(yy, zz)) + 0.004, yy, zz) for yy in (s.belt - 0.012, s.belt + 0.010)] for zz in np.linspace(s.a[1] + 0.01, s.a[0] - 0.01, 4)], (1, 0.3, 0)), ch, d=0.5)
    both(t, skin([[(float(s.x(yy, zz)) + 0.004, yy, zz) for yy in (s.belt - 0.012, s.belt + 0.010)] for zz in np.linspace(s.b[1] + 0.01, s.b[0] - 0.01, 4)], (1, 0.3, 0)), ch, d=0.5)
    # the window in the door that opens: its frame, its glass
    zb = (s.a[1] + s.b[0]) / 2; A = lambda z0, z1, t0, t1: s.on([(z0, s.belt), (z1, s.belt), (t1, s.eave - 0.022), (t0, s.eave - 0.022)], 1, 3, -0.002, 0.022)
    D.add(A(s.cowl[0] - 0.115, s.cowl[0] - 0.15, s.rz1 - 0.09, s.rz1 - 0.125), black_, d=0.4).add(A(zb + 0.075, zb + 0.047, zb + 0.032, zb + 0.004), black_, d=0.4).add(s.on([(s.rz1 - 0.09, s.eave - 0.055), (zb + 0.01, s.eave - 0.055), (zb + 0.004, s.eave - 0.022), (s.rz1 - 0.085, s.eave - 0.022)], 1, 1, -0.002, 0.022), black_, d=0.4)
    mx = float(s.x(s.belt, 0.55)); M = Thing().add(box(0.17, 0.105, 0.075, 0.02), coat if not cop else trim, x=mx + 0.115, y=s.belt + 0.015, z=0.50, mask=PAINT if not cop else NONE, d=0.8).add(panel(0.145, 0.082).placed(yaw=180), metal(0x5a6470), x=mx + 0.115, y=s.belt + 0.068, z=0.461).add(rod((mx - 0.02, s.belt + 0.02, 0.54), (mx + 0.05, s.belt + 0.045, 0.51), 0.016, 5), trim, d=0.4); D.put(M)
    for x, a in ((-0.30, 14), (0.22, 14)): t.add(rod((x - 0.24, s.cowl[1] + 0.035, s.cowl[0] + 0.045), (x + 0.20, s.cowl[1] + 0.022, s.cowl[0] + 0.080), 0.006, 4), black_, d=0.4).add(rod((x + 0.20, s.cowl[1] + 0.005, s.cowl[0] + 0.06), (x - 0.03, s.cowl[1] + 0.035, s.cowl[0] + 0.062), 0.007, 4), trim, d=0.4)
    t.add(skin([[(x, yy, zz) for yy, zz in ((s.hy0 - 0.035, s.hz0 + 0.04), (s.hy0 - 0.004, s.hz0 - 0.012), (s.cowl[1] + 0.004, s.cowl[0] + 0.03))] for x in np.linspace(-s.hw, s.hw, 7)], (0, 1, 0)), lambda T: black_(T) * (0.9 + 1.0 * (np.mod(T.p[:, 0] / 0.03, 1) < 0.4))[:, None], d=0.6)
    t.add(rod((-0.82, 0.88, 1.02), (-0.83, 1.62, 0.90), 0.0035, 4, 0.0018), bare(0x8a8a86), d=0.5)
    t.put(wells(s, 0.67)).add(flat(-0.6, 0.6, s.tail + 0.2, s.nose - 0.2, 0.19, up=False), black_, d=0.1); both(t, skin([[(0.60, yy, zz) for yy in (0.10, 0.30)] for zz in (s.zr, s.zf)], (1, 0, 0)), black_, d=0.15); t.add(tube(curve([(-0.45, 0.17, -1.2), (-0.50, 0.20, -1.9), (-0.52, 0.22, s.tail - 0.05)], 6), 0.024, 7), metal(0x3a2c22, rust=1), d=0.5)

def zb_(s): return (s.a[1] + s.b[0]) / 2
def inside(s, t, cards=None):
    """Seats, dash, floor, roof lining: what's seen through the windows and past an open door."""
    c, cop, wagon = s.trim_, s.kind == 'police', s.kind == 'wagon'; zf, zb = s.cowl[0] + 0.04, -1.42 if not wagon else s.tail + 0.12; carpet = flecked(0x201a15); w = 0.76
    t.add(flat(-w, w, zb, zf, 0.285), carpet, d=0.5).add(skin([[(x, y, zf - 0.02 - 0.12 * (0.55 - y) * (y < 0.55)) for y in (0.285, 0.55, 0.92)] for x in (-w, w)], (0, 0, -1)), carpet, d=0.35).add(skin([[(x, 0.285 + h, z) for x, h in ((-0.17, 0), (-0.10, 0.11), (0.10, 0.11), (0.17, 0))] for z in (zf, 0.0, -1.0)], (0, 1, 0)), carpet, d=0.4)
    P = np.array(roof(s, 3, 7)) - [0, 0.030, 0]; P[..., 0] *= 0.97; t.add(skin(P, (0, -1, 0)), flecked(0x5a5346), d=0.4)
    for sx in (-1, 1): t.add(skin([[(sx * (float(s.x(y, z)) - 0.072), y, z) for y in np.linspace(max(0.27, float(s.arch(z)) + 0.02), s.belt, 3)] for z in s.cols(zb, s.a[1] - 0.03, 4)], (-sx, 0, 0)), vinyl(c), d=0.5)
    for sx in (-1, 1):
        t.add(skin([[(sx * (float(s.x(y, z)) - 0.05), y, z) for y in (0.27, 0.6, s.belt - 0.01)] for z in (s.a[0] - 0.01, zf + 0.02)], (-sx, 0, 0)), carpet, d=0.4)
        t.add(skin([[(sx * x, s.belt - 0.004 - k * 0.012, z) for k, x in ((0, s.xb + 0.012), (1, float(s.x(s.belt, z)) - 0.080))] for z in np.linspace(s.b[0], zb, 4)], (0, 1, 0)), vinyl(c), d=0.4)
    if wagon: t.add(skin([[(x, y, s.tail + 0.115) for y in (0.55, s.belt + 0.03)] for x in (-0.80, 0.80)], (0, 0, 1)), vinyl(c), d=0.5)
    front = seat(1.36 if not cop else 0.60, c, heads=(-0.36, 0.36) if not cop else (0,))
    if cop: t.put(front, 0.38, 0.27, 0.10).put(front, -0.38, 0.27, 0.10)
    else: t.put(front, 0, 0.27, 0.10)
    if not wagon: t.put(seat(1.40, c, back=0.50, lean=20), 0, 0.29, -0.90).add(skin([[(x, y, z) for y, z in ((0.93, -1.16), (0.95, -1.20), (0.955, s.back[0] + 0.02))] for x in (-0.74, 0.74)], (0, 1, 0)), carpet, d=0.5)
    else: t.put(seat(1.36, c, back=0.50, lean=16), 0, 0.29, -0.86).add(flat(-0.70, 0.70, s.tail + 0.12, -1.20, 0.60), carpet, d=0.6)
    t.put(dashboard(s, 0.72, s.dash, wood_=wagon), 0, 0.605, 0.475).add(box(0.24, 0.055, 0.02, 0.008), trim, y=s.eave - 0.085, z=s.rz1 + 0.045, d=0.8).add(panel(0.225, 0.045).placed(yaw=180), metal(0x4a545c), y=s.eave - 0.057, z=s.rz1 + 0.034).add(rod((0, s.eave - 0.05, s.rz1 + 0.05), (0, s.eave - 0.005, s.rz1 + 0.07), 0.008, 4), black_)
    for x in (-0.34, 0.34): t.add(box(0.32, 0.012, 0.13, 0.005).placed(pitch=-8), vinyl(0x4a4438), x=x, y=s.eave - 0.022, z=s.rz1 - 0.05, d=0.6)
    for x, w_ in ((0.30, 0.05), (0.42, 0.09)): t.add(box(w_, 0.07, 0.015, 0.004).placed(pitch=-50), rubber(), x=x, y=0.36, z=zf - 0.12, d=0.5)
    for z, w_ in ((zb_(s), 0.075), (s.a[0] + 0.035, 0.06)): both(t, box(0.07, s.belt - 0.27, w_, 0.004).placed(float(s.xb) - 0.03, 0.262, z), black_, d=0.4)
    if cop: # the cage behind the front seats, a shotgun's rack with no shotgun in it, the radio
        t.add(tube([(-0.70, 0.75, -0.36), (-0.58, 1.38, -0.36), (0.58, 1.38, -0.36), (0.70, 0.75, -0.36)], 0.012, 5, closed=True), bare(0x4a4a48), d=0.5)
        for k in range(9): x = -0.6 + 0.15 * k; t.add(rod((x, 0.75, -0.36), (x * 0.93, 1.38, -0.36), 0.0045, 4), bare(0x3a3a38), d=0.4)
        for y in (0.90, 1.05, 1.2): t.add(rod((-0.66, y, -0.36), (0.66, y, -0.36), 0.0045, 4), bare(0x3a3a38), d=0.4)
        t.add(box(0.20, 0.09, 0.16, 0.01), plastic(0x141416), y=0.47, z=0.44).add(box(0.05, 0.02, 0.08, 0.008), plastic(0x0c0c0e), x=0.06, y=0.565, z=0.38).add(rod((0.0, 0.40, 0.40), (0.0, 0.95, 0.38), 0.012, 5), trim).add(box(0.06, 0.05, 0.05, 0.01), trim, y=0.93, z=0.37)

def panels(s, t, far=False, D=None):
    """The wagon's wood: a grained panel down each side, a pale frame round it."""
    grain = wood(0x4a2c16, along=2, boards=0.0, scuff=0.25, wear=0.3, vary=0.3); edge = wood(0x8a6c40, along=2); y0, y1 = 0.40, 0.83
    spans = [(s.a[0] + 0.01, s.hz1 - 0.16), (s.b[1] + 0.012, s.b[0] - 0.012), (s.tail + 0.11, s.b[1] - 0.012)] + ([(s.a[1] + 0.012, s.a[0] - 0.012)] if far else [])
    def one(a, b):
        zs = s.cols(a, b, 4); return skin([[(float(s.x(y, z)) + 0.007, y, z) for y in np.linspace(min(max(y0, float(s.arch(z)) + 0.05), y1 - 0.01), y1, 4)] for z in zs], (1, 0, 0), 0 if far else 0.007)
    for a, b in spans:
        both(t, one(a, b), grain, d=1.0 if not far else 0.35)
        if not far: both(t, s.strip(a, b, y1 + 0.006, 0.030, 0.014), edge, d=0.7)
    if D: a, b = s.a[1] + 0.012, s.a[0] - 0.012; D.add(one(a, b), grain).add(s.strip(a, b, y1 + 0.006, 0.030, 0.014), edge, d=0.7).add(s.strip(a, b, y0, 0.030, 0.014), edge, d=0.7); both(t, s.strip(s.b[1] + 0.34, s.b[0] - 0.012, y0, 0.030, 0.014), edge, d=0.7)

def load(s, t, far=False):
    """What a family took: cases, a cooler, a rolled rug and a child's bicycle, roped to the rack."""
    y = s.top + 0.045; bar = bare(0x8a8a86)
    if far:
        t.add(box(0.80, 0.26, 0.62, 0), rgb_(0x3c2c20), x=-0.02, y=y, z=-0.42, d=0.3).add(box(0.62, 0.30, 0.46, 0), rgb_(0x24303a), x=0.10, y=y, z=-1.02, d=0.3).add(rod((-0.48, y + 0.12, -0.05), (-0.48, y + 0.12, -1.65), 0.10, 6), rgb_(0x4a2620), d=0.3); return
    for sx in (-1, 1):
        t.add(rod((sx * 0.56, y - 0.005, 0.02), (sx * 0.56, y - 0.005, -1.72), 0.013, 6), bar)
        for z in (-0.05, -0.85, -1.65): t.add(rod((sx * 0.56, y - 0.07, z), (sx * 0.56, y, z), 0.012, 5), bar, d=0.5)
    for z in (-0.10, -0.62, -1.14, -1.64): t.add(rod((-0.56, y, z), (0.56, y, z), 0.011, 5), bar)
    y += 0.012; lea = leather(0x4a2c18)
    def case(w, h, d, c, **k): q = Thing().add(box(w, h, d, 0.022), c); [q.add(box(0.035, h * 1.015, d * 1.012, 0.012), leather(0x1e140c), x=sx * w * 0.32, y=-0.001, d=0.7) for sx in (-1, 1)]; q.add(tube(curve([(-0.07, h * 0.5, d / 2), (-0.06, h * 0.5, d / 2 + 0.035), (0.06, h * 0.5, d / 2 + 0.035), (0.07, h * 0.5, d / 2)], 7), 0.009, 5), leather(0x1e140c), d=0.6); return q
    t.put(case(0.74, 0.20, 0.50, lea), 0.10, y, -0.40, yaw=3).put(case(0.58, 0.17, 0.40, cloth(0x2c3a4a, 'plain')), 0.06, y + 0.20, -0.42, yaw=-6).put(case(0.50, 0.15, 0.36, cloth(0x5a2430, 'plain')), 0.24, y, -1.46, yaw=88)
    t.add(box(0.50, 0.27, 0.36, 0.02), plastic(0x8c1f18), x=0.16, y=y, z=-0.98, yaw=2).add(box(0.52, 0.07, 0.38, 0.02), plastic(0xa8a490), x=0.16, y=y + 0.27, z=-0.98, yaw=2)
    rug = cloth(0x5a2a22, 'plain'); t.add(tube([(-0.40, y + 0.095, 0.0), (-0.42, y + 0.09, -0.5), (-0.41, y + 0.09, -1.1), (-0.40, y + 0.095, -1.72)], 0.095, 11), lambda T: np.where((np.abs(np.mod(T.p[:, 2] / 0.21, 1) - 0.5) < 0.09)[:, None], rgb(0x7a6438), rug(T)), d=0.9)
    b = Thing(); red = painted(0x8a2a5a, under=0x55585a, chips=0.4)  # the bicycle, on its side on top
    for x in (-0.30, 0.30): a = np.linspace(0, 2 * math.pi, 17)[:-1]; b.add(tube([(x + 0.19 * math.cos(q), 0, 0.19 * math.sin(q)) for q in a], 0.016, 5, closed=True), rubber(0x1a1918), d=0.7); [b.add(rod((x, 0, 0), (x + 0.18 * math.cos(q), 0, 0.18 * math.sin(q)), 0.0025, 3), bar, d=0.3) for q in np.linspace(0, 2 * math.pi, 9)[:-1]]
    for p0, p1, r in (((-0.30, 0), (-0.05, 0.02), .011), ((-0.05, 0.02), (-0.14, -0.26), .012), ((-0.30, 0), (-0.13, -0.22), .010), ((-0.05, 0.02), (0.22, -0.24), .013), ((-0.13, -0.22), (0.21, -0.27), .013), ((0.30, 0), (0.20, -0.33), .012)): b.add(rod((p0[0], 0, p0[1]), (p1[0], 0, p1[1]), r, 6), red, d=0.7)
    b.add(box(0.16, 0.05, 0.05, 0.015), vinyl(0xb0a8a0), x=-0.15, y=-0.025, z=-0.28).add(rod((0.06, 0.0, -0.40), (0.36, 0.0, -0.30), 0.009, 5), bar).add(rod((0.06, 0, -0.40), (0.00, 0, -0.42), 0.014, 6), rubber(0xa89c94)).add(rod((0.36, 0, -0.30), (0.42, 0, -0.28), 0.014, 6), rubber(0xa89c94))
    t.put(b, 0.12, y + 0.41, -0.72, yaw=82, pitch=0, roll=4); rope = lambda T: rgb(0x7a6640) * (0.62 + 0.45 * np.abs(np.sin(T.q.sum(1) * 260)))[:, None]
    for z, h in ((-0.30, 0.385), (-0.56, 0.385), (-0.92, 0.35), (-1.40, 0.16)): t.add(tube(curve([(-0.565, y, z), (-0.44, y + 0.195, z), (-0.28, y + max(h - 0.05, 0.19), z), (0.10, y + h, z + 0.01), (0.42, y + h * 0.85, z), (0.565, y, z)], 13), 0.0065, 5, ends=False), rope, d=0.6)
def rgb_(c): return lambda T: np.broadcast_to(rgb(c), (len(T.q), 3))

def lightbar(s, t, far=False):
    y, z = s.top - 0.006, -0.42
    for sx, c in ((-1, 0x7a0f10), (1, 0x14246a)): t.add(box(0.52, 0.105, 0.24, 0.025 if not far else 0), lens(c, 0.02), x=sx * 0.295, y=y + 0.03, z=z, mask=LAMP, d=1.0 if not far else 0.3)
    if far: return
    t.add(box(1.16, 0.035, 0.27, 0.01), trim, y=y, z=z).add(box(0.07, 0.10, 0.23, 0.01), plastic(0x8a8a88), y=y + 0.03, z=z)
def star(im, cx, cy, r, c):
    p = [(cx + r * (1 if k % 2 == 0 else 0.42) * math.sin(k * math.pi / 5), cy - r * (1 if k % 2 == 0 else 0.42) * math.cos(k * math.pi / 5)) for k in range(10)]; im.poly(p, c)
def badge():
    g = Sign(600, 260, 0x8c8468); g.text('SHERIFF', 300, 84, 118, 0x2a1c10, 'sans', wide=560); g.oval(222, 142, 338, 258, 0x5a4416); star(g, 280, 200, 52, 0xc0a040); g.text('REDFERN CO', 455, 200, 40, 0x2a1c10, 'narrow'); return g.im

def cap(s, t, gl, z, y0, y1, w0, w1, win, paint=coat, mask=PAINT):
    """The back of a cab: a flat wall with a window in it (win: x, y0, y1), both sides."""
    X = lambda y: np.interp(y, [y0, s.belt, y1], [w0, w0, w1]); wx, a, b = win
    for f in (1, -1):
        for x0, x1, c, d in ((-1, 1, y0, a), (-1, 1, b, y1)): t.add(skin([[(u * X(y), y, z + f * 0.018) for y in (c, d)] for u in (x0, 0, x1)], (0, 0, f)), paint if f < 0 else vinyl(s.trim_), mask=mask if f < 0 else NONE, d=0.9)
        both(t, skin([[(x, y, z + f * 0.018) for y, x in ((a, X(a)), (b, X(b)))], [(wx, y, z + f * 0.018) for y in (a, b)]], (0, 0, f)), paint if f < 0 else vinyl(s.trim_), mask=mask if f < 0 else NONE, d=0.9)
    gl.add(skin([[(x, y, z) for y in (a - 0.01, b + 0.01)] for x in (-wx - 0.01, wx + 0.01)], (0, 0, -1)), pane, mask=GLASS, d=0.5); t.add(tube([(-wx, a, z - 0.02), (wx, a, z - 0.02), (wx, b, z - 0.02), (-wx, b, z - 0.02)], 0.012, 4, closed=True), trim, d=0.4)

def pickup(fine=True):
    return Car(kind='pickup', fine=fine, round=9 if fine else 5, driver=0.40, r=0.39, R=0.475, squash=1.0, sill=0.44, belt=1.205, eave=1.785, top=1.86, side=[.93, .955, .985, 1.0, 1.0, .985, .97, .955], pf=.07, pr=.0, crown=0.022, w=0.985, zf=1.6, zr=-1.6, nose=2.66, tail=-2.60, hw=0.89, hz0=0.79, hz1=2.52, hy0=1.185, hy1=1.10,
               xb=0.915, xr=0.70, cowl=(0.70, 1.215), rz1=0.26, rz0=-0.60, a=(0.72, -0.45), b=(-0.45, -0.60), battery=(0.5, 0.86, 2.2), trim_=0x2e2620, dash=0x22201c, lugs=0, wx=0.82, rail=1.20)

def pickup_body(s, far=False):
    t, gl, D = Thing(), Thing(), Thing(); k = dict(d=1.0 if not far else 0.35); lip = 0 if far else 0.024; g = 0.006; pk = dict(mask=PAINT, **k); hoodtop = lambda z: float(s.hoody(z)) - 0.002 if z > s.hz0 else s.belt; sin = lambda z: s.xb + 0.004; top = s.eave
    both(t, s.flank(s.a[0] + g, s.hz1 - 0.02, hoodtop, lambda z: float(s.hoodw(z)) + g if z > s.hz0 else (sin(z) + float(s.hoodw(s.hz0))) / 2, n=5, lip=lip), coat, **pk); D.add(s.flank(s.a[1] + g, s.a[0] - g, lambda z: s.belt, sin, n=3, lip=lip), coat, **pk); both(t, s.flank(-0.628, s.a[1] - g, lambda z: s.belt, sin, n=2, lip=lip), coat, **pk)
    both(t, s.flank(s.tail + 0.03, -0.70, lambda z: s.rail, lambda z: s.w - 0.105, n=7, lip=lip, curl=0.05), coat, **pk); both(t, s.on([(s.a[0] + 0.05, 0.35), (-1.13, 0.35), (-1.13, 0.455), (s.a[0] + 0.05, 0.455)], 1, 2, -0.02), black_, **k)
    m = dict(nu=1, nv=3, off=0.006, lip=0 if far else 0.03, back=not far); az, ab = s.cowl
    both(t, s.on([(az + 0.02, s.belt), (az - 0.09, s.belt), (s.rz1 - 0.07, top), (s.rz1 + 0.01, top)], **m), coat, **pk); both(t, s.on([(s.a[1] + 0.04, s.belt), (-0.630, s.belt), (-0.622, top), (s.a[1] + 0.03, top)], **m), coat, **pk)
    t.add(skin(roof(s, 3 if far else 5, 7 if far else 11), (0, 1, 0), 0 if far else 0.02), coat, **pk); both(t, s.on([(s.rz1 + 0.005, top - 0.045), (s.rz0 - 0.005, top - 0.045), (s.rz0 - 0.005, top + 0.004), (s.rz1, top + 0.004)], 1, 1, 0.008), coat, **pk)
    G = gl if not far else t; go = pane if not far else (lambda T: rgb(0x10141a) * (0.8 + 0.5 * noise(T.p, 3))[:, None]); gk = dict(mask=GLASS, d=0.55 if not far else 0.3); G.add(skin(glasses(s, (s.hw - 0.045, ab + 0.005, az), (s.xr - 0.015, top + 0.012, s.rz1 + 0.012), bow=0.06 if not far else 0, nx=4 if not far else 1, ny=3 if not far else 1), (0, 0.5, 1)), go, **gk)
    hw = s.w * 0.93; fy = float(s.hoody(s.hz1)); face = lambda x, z: z - 0.045 * (x / s.w) ** 2; t.add(skin([[(x, y, face(x, s.hz1 + dz)) for y, dz in ((0.66, 0.03), (fy - 0.03, 0.045), (fy - 0.005, 0.03), (fy - 0.004, 0.0))] for x in np.linspace(-hw, hw, 9 if not far else 3)], (0, 0.2, 1)), coat, **pk)
    for z, f in ((-2.50, -1), (-0.74, 1)): pass
    # the bed: a ribbed floor, its walls, the humps over the wheels
    ribs = lambda T: metal(0x2e2c28, rust=0.9)(T) * (0.55 + 0.6 * (np.mod(T.p[:, 0] / 0.10, 1) < 0.62))[:, None]; iw = s.w - 0.11; inner = lambda T: under_coat(T); t.add(flat(-iw, iw, s.tail + 0.04, -0.72, 0.74), ribs, d=0.8 if not far else 0.3); both(t, skin([[(iw, y, z) for y in (0.74, s.rail - 0.012)] for z in (s.tail + 0.04, -0.72)], (-1, 0, 0)), inner, **pk)
    for f, z in ((1, -0.735), (-1, -0.705)): t.add(skin([[(x, y, z) for y in (0.45, s.rail)] for x in (-s.w * .955, s.w * .955)], (0, 0, -f)), inner if f > 0 else coat, **pk)
    t.add(flat(-s.w * .955, s.w * .955, -0.735, -0.705, s.rail), coat, **pk)
    both(t, skin([[(x, y, s.tail + 0.036) for y in (0.45, s.rail - 0.012)] for x in (iw - 0.01, s.w * 0.965)], (0, 0, -1)), coat, **pk)
    both(t, cut([(-0.42, 0), (0.42, 0), (0.36, 0.17), (0.24, 0.24), (-0.24, 0.24), (-0.36, 0.17)], 0.22, 0).placed(yaw=90, x=iw - 0.11, y=0.74, z=s.zr), under_coat, mask=PAINT, d=0.6 if not far else 0.3)
    b = chrome(0.35) if not far else rgb_(0x5a5a56); t.put(bumper(s, s.nose + 0.03, s.zf + s.R + 0.09, 0.50, 0.70, b, strip=False, n=13 if not far else 7)).add(box(1.86, 0.15, 0.13, 0.015 if not far else 0), b, y=0.49, z=s.tail - 0.045)
    if far:
        t.add(panel(1.0, 0.18), dark(0x0c0c0c), y=0.94, z=s.hz1 + 0.05, d=0.4).put(hood(s, 2)).put(D); t.add(mirror(D.parts[0].shape), coat, **pk); both(t, s.on([(az - 0.09, s.belt), (-0.45, s.belt), (-0.45, top - 0.03), (s.rz1 - 0.07, top - 0.03)], 1, 1, -0.01), go, **gk); t.add(box(iw * 2, 0.45, 0.05, 0), coat, y=0.75, z=s.tail + 0.01, **pk)
        t.add(skin([[(x, y, -0.60) for y, x in ((s.belt, s.xb * u), (top, s.xr * u))] for u in (-1, 1)], (0, 0, -1)), go, **gk).put(wells(s, 0.62))
        for sx in (-1, 1):
            t.add(panel(0.27, 0.15), lens(0xa8a594), x=sx * 0.71, y=0.93, z=s.hz1 + 0.045, mask=LAMP, d=0.4).add(panel(0.07, 0.24).placed(yaw=180), lens(0x5a120c), x=sx * 0.925, y=0.98, z=s.tail - 0.002, mask=LAMP, d=0.4)
            for z in (s.zf, s.zr): t.add(turned(drum(s.r, 0.24, 12, 0.03)).placed(x=sx * s.wx - 0.12, y=s.r, z=z), lambda T: np.where((np.hypot(T.q[:, 1], T.q[:, 2]) < 0.21)[:, None], rgb(0x5a5a54), rgb(0x141312)), d=0.3)
        return t, gl, D
    # its face, its handles, its back lamps
    ch, z = chrome(0.3), s.hz1 + 0.05; t.add(box(1.02, 0.205, 0.06, 0.008), ch, y=0.835, z=z - 0.014).add(panel(0.98, 0.17), lambda T: rgb(0x55554f) * (0.05 + 0.9 * ((np.mod(T.q[:, 1] / 0.043 + 0.4, 1) < 0.30) | (np.mod(T.q[:, 0] / 0.245 + 0.5, 1) < 0.06)))[:, None], y=0.937, z=z + 0.0165, d=1.2)
    for sx in (-1, 1):
        Z = face(0.71, z) - 0.006; t.add(box(0.31, 0.19, 0.05, 0.01), ch, x=sx * 0.71, y=0.842, z=Z - 0.022).add(skin([[(u * 0.135, v * 0.072, 0.014 * (1 - u * u * v * v)) for v in (-1, 0, 1)] for u in (-1, -.4, .4, 1)], (0, 0, 1)), lens(0xb4b2a2, 0.016), x=sx * 0.71, y=0.935, z=Z + 0.004, mask=LAMP, d=1.1).add(box(0.24, 0.055, 0.02, 0.006), lens(0x8a4a14), x=sx * 0.71, y=0.765, z=Z - 0.002, d=0.7)
        t.add(box(0.075, 0.27, 0.03, 0.008), lambda T: np.where((np.abs(T.q[:, 1] - 0.10) < 0.035)[:, None], rgb(0x8c8a80), rgb(0x6a140d) * (0.65 + 0.5 * (np.mod(T.q[:, 1] / 0.014, 1) < 0.5))[:, None]), x=sx * 0.925, y=0.83, z=s.tail + 0.018, mask=LAMP, d=1.0)
    y = 0.80
    for a, b_ in ((s.a[0] + 0.012, s.hz1 - 0.12), (s.tail + 0.06, -0.72)): both(t, s.strip(a, b_, y, 0.05, 0.011), trim, d=0.6)
    D.add(s.strip(s.a[1] + 0.012, s.a[0] - 0.012, y, 0.05, 0.011), trim, d=0.6); hz = s.a[1] + 0.13; x = float(s.x(1.06, hz)); D.add(skin([[(x + 0.002, yy, zz) for yy in (1.03, 1.09)] for zz in (hz - 0.08, hz + 0.08)], (1, 0, 0)), black_, d=0.5).add(box(0.016, 0.028, 0.135, 0.005), ch, x=x + 0.014, y=1.046, z=hz, d=0.8)
    A = lambda z0, z1, t0, t1: s.on([(z0, s.belt), (z1, s.belt), (t1, top - 0.022), (t0, top - 0.022)], 1, 3, -0.002, 0.022); D.add(A(az - 0.105, az - 0.14, s.rz1 - 0.085, s.rz1 - 0.12), black_, d=0.4).add(A(s.a[1] + 0.075, s.a[1] + 0.045, s.a[1] + 0.062, s.a[1] + 0.034), black_, d=0.4).add(s.on([(s.rz1 - 0.085, top - 0.055), (s.a[1] + 0.036, top - 0.055), (s.a[1] + 0.034, top - 0.022), (s.rz1 - 0.08, top - 0.022)], 1, 1, -0.002, 0.022), black_, d=0.4)
    mx = float(s.x(s.belt, 0.5)); D.add(box(0.15, 0.24, 0.05, 0.015), trim, x=mx + 0.17, y=1.20, z=0.52, d=0.8).add(panel(0.125, 0.21).placed(yaw=180), metal(0x5a6470), x=mx + 0.17, y=1.32, z=0.494)
    for yy in (1.22, 1.42): D.add(rod((mx - 0.05, yy - 0.08 if yy < 1.3 else yy - 0.02, 0.50), (mx + 0.11, yy, 0.52), 0.010, 5), trim, d=0.4)
    for x in (-0.30, 0.26): t.add(rod((x - 0.26, s.cowl[1] + 0.035, s.cowl[0] + 0.045), (x + 0.22, s.cowl[1] + 0.022, s.cowl[0] + 0.080), 0.006, 4), black_, d=0.4)
    t.add(skin([[(x, yy, zz) for yy, zz in ((s.hy0 - 0.035, s.hz0 + 0.04), (s.hy0 - 0.004, s.hz0 - 0.012), (s.cowl[1] + 0.004, s.cowl[0] + 0.03))] for x in np.linspace(-s.hw - 0.02, s.hw + 0.02, 7)], (0, 1, 0)), lambda T: black_(T) * (0.9 + 1.0 * (np.mod(T.p[:, 0] / 0.03, 1) < 0.4))[:, None], d=0.6).add(rod((-0.90, 1.18, 0.98), (-0.91, 1.95, 0.88), 0.0035, 4, 0.0018), bare(0x8a8a86), d=0.5)
    cap(s, t, gl, -0.60, 0.45, top + 0.02, s.xb - 0.0, s.xr + 0.01, (0.56, 1.32, 1.69)); t.put(wells(s, 0.70)).add(flat(-0.6, 0.6, s.tail + 0.2, s.nose - 0.3, 0.36, up=False), black_, d=0.1); both(t, box(0.07, 0.12, 4.6, 0), metal(0x1a1816, rust=0.7), x=0.42, y=0.36, z=0, d=0.3); t.add(tube(curve([(-0.52, 0.36, -1.0), (-0.60, 0.40, -2.0), (-0.66, 0.40, s.tail + 0.02)], 6), 0.028, 7), metal(0x3a2c22, rust=1), d=0.5)
    return t, gl, D

def make_pickup(out=None):
    s = pickup(); f = pickup(False); ghosts = ['bonnet', 'boot', 'door', 'door2', 'doorPane', 'door2Pane', 'pane', 'wheel', 'battery', 'far', 'toolbox', 'rack']
    q = Vehicle('pickup', 1024, s.w * 2, s.nose - s.tail, s.top, {'bonnet': (0, 6, 0), 'wheel': (8, 0, 0), 'battery': (8, 0, 3), 'far': (0, 0, 12)}, ghosts=ghosts, info={'wheels': [[s.wx * sx, s.r, z] for z in (s.zf, s.zr) for sx in (-1, 1)], 'masked': True, 'cull': False, 'battery': list(s.battery)})
    t, gl, D = pickup_body(s); t.put(engine(s, 0.60, 1.45, wide=0.66)); c = s.trim_; carpet = rubber(0x1c1a17); zf, zb, w, y0 = 0.74, -0.57, 0.84, 0.50
    t.add(flat(-w, w, zb, zf, y0), carpet, d=0.5).add(skin([[(x, y, zf - 0.02 - 0.12 * (0.78 - y) * (y < 0.78)) for y in (y0, 0.78, 1.20)] for x in (-w, w)], (0, 0, -1)), carpet, d=0.35).add(skin([[(x, y0 + h, z) for x, h in ((-0.20, 0), (-0.12, 0.13), (0.12, 0.13), (0.20, 0))] for z in (zf, 0.0)], (0, 1, 0)), carpet, d=0.4)
    P = np.array(roof(s, 3, 7)) - [0, 0.030, 0]; P[..., 0] *= 0.97; t.add(skin(P, (0, -1, 0)), flecked(0x4a4438), d=0.4)
    for sx in (-1, 1):
        t.add(skin([[(sx * (float(s.x(y, z)) - 0.05), y, z) for y in (y0 - 0.02, 0.85, s.belt - 0.01)] for z in (s.a[0] - 0.01, zf + 0.02)], (-sx, 0, 0)), carpet, d=0.4).add(box(0.32, 0.012, 0.13, 0.005).placed(pitch=-8), vinyl(0x3a352c), x=sx * 0.38, y=s.eave - 0.022, z=s.rz1 - 0.05, d=0.6)
        for z, w_ in ((s.a[1] - 0.045, 0.075), (s.a[0] + 0.035, 0.06)): t.add(box(0.07, s.belt - 0.47, w_, 0.004), black_, x=sx * (s.xb - 0.03), y=0.462, z=z, d=0.4)
    blanket = cloth(0x5a3020, 'check', c2=0x20242a, size=0.09) if 0 else vinyl(c); t.put(seat(1.60, c, back=0.58, lean=10), 0, y0, -0.12).put(dashboard(s, 0.80, s.dash), 0, 0.89, 0.475).add(rod((0.03, y0 + 0.12, 0.34), (0.06, y0 + 0.52, 0.22), 0.010, 5), chrome()).add(ball(0.028, 8), plastic(0x101010), x=0.06, y=y0 + 0.50, z=0.22)
    t.add(box(0.26, 0.055, 0.02, 0.008), trim, y=s.eave - 0.085, z=s.rz1 + 0.045, d=0.8).add(panel(0.245, 0.045).placed(yaw=180), metal(0x4a545c), y=s.eave - 0.057, z=s.rz1 + 0.034)
    for x in (0.32, 0.45): t.add(box(0.07, 0.08, 0.015, 0.004).placed(pitch=-50), rubber(), x=x, y=y0 + 0.08, z=zf - 0.12, d=0.5)
    # left in the bed: the spare, two planks, a coil of wire
    t.put(wheel(s, rim=0.20, w=0.22), 0.30, 0.85, -1.05, roll=90, yaw=20); plank = wood(0x5a4630, along=2, scuff=0.4)
    for x, z, a in ((-0.42, -1.55, 3), (-0.24, -1.62, -2)): t.add(box(0.16, 0.035, 1.70, 0.003), plank, x=x, y=0.742, z=z, yaw=a, d=0.8)
    a = np.linspace(0, 2 * math.pi, 19)[:-1]
    for k in range(3): t.add(tube([(0.36 + (0.17 + 0.01 * k) * math.cos(b), 0.757 + 0.022 * k, -2.18 + (0.17 - 0.006 * k) * math.sin(b)) for b in a], 0.011, 5, closed=True), metal(0x55524a, rust=0.8), d=0.6)
    q.add(t); q.add(gl, group='pane'); q.add(hood(s), 0, 6, 0, group='bonnet'); iw = s.w - 0.125; B = Thing(); B.add(box(iw * 2, 0.575, 0.052, 0.008), coat, y=0.612, z=-2.585, mask=PAINT, d=1.0).add(box(iw * 1.7, 0.30, 0.008, 0.006), lambda T: coat(T) * 0.88, y=0.73, z=-2.613, mask=PAINT, d=0.7).add(box(0.20, 0.05, 0.02, 0.006), black_, y=1.09, z=-2.614, d=0.6)
    p, pf = plate('63 TK 9'); q.add(Thing().add(p, pf, y=0.575, z=s.tail - 0.112, yaw=180, d=1.6)); q.add(B, group='boot')
    D.put(door_card(s, s.a[1] + 0.02, s.a[0] - 0.05, 0.50, s.belt - 0.01, c)); G = s.on([(s.cowl[0] - 0.13, s.belt + 0.004), (s.a[1] + 0.055, s.belt + 0.004), (s.a[1] + 0.04, s.eave - 0.05), (s.rz1 - 0.11, s.eave - 0.05)], 2, 2, -0.012); q.add(D, group='door2'); q.add(Thing().add(G, pane, mask=GLASS, d=0.5), group='door2Pane')
    M = Thing(); [M.parts.append(Part(mirror(p.shape), p.paint, p.d, p.glow, p.mask)) for p in D.parts]; q.add(M, group='door'); q.add(Thing().add(mirror(G), pane, mask=GLASS, d=0.5), group='doorPane')
    alu = lambda T: rgb(0x3e4040) * (0.85 + 0.3 * ((np.mod((T.q[:, 0] + T.q[:, 2]) / 0.035, 1) < 0.25) | (np.mod((T.q[:, 0] - T.q[:, 2]) / 0.035, 1) < 0.25)))[:, None] * (1 + 0.15 * fbm(T.q, 5))[:, None]
    q.add(Thing().add(box(iw * 2 + 0.10, 0.24, 0.40, 0.012), alu, y=1.015, z=-0.96).add(box(iw * 2 + 0.12, 0.05, 0.42, 0.012), alu, y=1.250, z=-0.96).add(box(0.10, 0.05, 0.02, 0.005), chrome(), x=-0.5, y=1.20, z=-1.175).add(box(0.10, 0.05, 0.02, 0.005), chrome(), x=0.5, y=1.20, z=-1.175), group='toolbox')
    R = Thing(); bar = painted(0x1c1c1c, under=0x4a3626, chips=0.8)
    for sx in (-1, 1):
        for z in (-0.80, -2.45): R.add(rod((sx * (iw + 0.05), 1.19, z), (sx * (iw + 0.05), 1.93, z), 0.022, 7), bar)
        R.add(rod((sx * (iw + 0.05), 1.93, 0.35), (sx * (iw + 0.05), 1.93, -2.55), 0.022, 7), bar)
    for z in (0.30, -0.80, -1.62, -2.45): R.add(rod((-iw - 0.05, 1.93, z), (iw + 0.05, 1.93, z), 0.018, 7), bar)
    for sx in (-1, 1): R.add(box(0.05, 0.09, 2.75, 0.004), wood(0x6a5434, along=2), x=0.42 + sx * 0.19, y=1.95, z=-1.10, d=0.8)  # a ladder, tied on
    for k in range(8): R.add(rod((0.23, 1.99, -2.30 + 0.34 * k), (0.61, 1.99, -2.30 + 0.34 * k), 0.016, 6), wood(0x7a6440, along=0), d=0.6)
    q.add(R, group='rack'); q.add(wheel(s, rim=0.215, w=0.24), 8, 0, 0, group='wheel'); q.add(battery(), 8, 0, 3, group='battery'); q.add(pickup_body(f, True)[0], 0, 0, 12, group='far'); settle(q); q.bake(out)

def make_army(out=None):
    """Six wheels, flat steel, canvas over bows. Everything on it's a plate or a pipe."""
    q = Vehicle('army', 1024, 2.3, 6.5, 2.72, {'bonnet': (0, 6, 0), 'wheel': (8, 0, 0), 'battery': (8, 0, 3), 'far': (0, 0, 14)}, ghosts=['bonnet', 'boot', 'door', 'door2', 'wheel', 'battery', 'far', 'pane'], info={'wheels': [[0.92 * sx, 0.49, z] for z in (2.5, -1.0, -2.2) for sx in (-1, 1)], 'masked': True, 'cull': False, 'battery': [0.30, 1.16, 2.62]})
    pk = dict(mask=PAINT); steel, dk = coat, metal(0x1c1c18, rust=0.12); drab = lambda T: coat(T) * 0.8
    canv = lambda T: rgb(0x34362a) * (0.80 + 0.22 * fbm(T.p * [1, 1, 1] + T.seed, 2.2) + 0.10 * noise(T.p, 60) - 0.30 * step(0.35, 0.8, noise(T.p * [2, 0.4, 2] + 7, 5)) * (T.p[:, 1] < 2.5))[:, None]
    def sten(im, w, h, at0, face): return picture(im, w, h, axes=(2, 1), at0=at0, back=lambda T: np.full((len(T.q), 3), 0.86), flip=face)
    num = Sign(420, 110, 0xdbdbdb); num.text('4 0 7 7 1', 210, 58, 88, 0x26261e, 'narrow')
    def whole(t, far):
        A = lambda sh, p, **k: t.add(sh, p, **{**(dict(d=0.35) if far else {}), **k}); b = 0 if far else 0.012; B2 = lambda sh, p, **k: (A(sh, p, **k), A(mirror(sh), p, **k))
        B2(box(0.10, 0.20, 5.95, 0).placed(0.40, 0.62, -0.10), dk, d=0.3); A(box(2.24, 0.24, 0.16, b), steel, y=0.62, z=3.14, **pk)  # the frame, a bumper you could push a house with
        for z in (2.5, -1.0, -2.2): A(rod((-0.85, 0.49, z), (0.85, 0.49, z), 0.07, 8), dk, d=0.3); A(ball(0.17, 10, 1.2), dk, x=0.10, y=0.30, z=z, d=0.3)
        # the nose: straight sides, a barred face, flat wings over the wheels
        B2(skin([[(0.545, y, z) for y in (0.80, 1.30, 1.535)] for z in np.linspace(2.13, 3.02, 4)], (1, 0, 0), b), steel, **pk); A(box(1.10, 0.74, 0.05, b), steel, y=0.80, z=3.02, **pk)
        if not far:
            for k in range(9): A(box(0.030, 0.56, 0.035, 0.004), dk, x=-0.36 + 0.09 * k, y=0.88, z=3.052)
        else: A(panel(0.78, 0.54), dk, y=1.16, z=3.05)
        W = [(1.95, 0.80), (1.98, 1.06), (2.12, 1.13), (2.85, 1.13), (3.02, 1.04), (3.06, 0.86)]; B2(skin([[(x, y, z) for x in (0.545, 0.84, 1.12)] for z, y in W], (0, 1, 0.1), 0 if far else 0.03, crease=25, back=not far), steel, **pk)
        for sx in (-1, 1):
            A(drum(0.115, 0.09, 14 if not far else 7, 0.012).placed(pitch=90), steel, x=sx * 0.70, y=1.22, z=2.95, **pk); A(ball(0.094, 12 if not far else 7, 0.35).placed(pitch=90), lens(0xb4b2a2, 0.02), x=sx * 0.70, y=1.22, z=3.02, mask=LAMP, d=1.0)
            A(box(0.15, 0.11, 0.05, 0.008), lens(0x6a140d), x=sx * 0.95, y=0.82, z=-3.235, mask=LAMP, d=0.8)
            if not far: A(drum(0.045, 0.05, 9, 0.006).placed(pitch=90), lens(0x8a4a14), x=sx * 0.98, y=1.15, z=2.93, d=0.7)
            if not far: [A(rod((sx * 0.70 + dx, 1.09, 3.05), (sx * 0.70 + dx, 1.34, 3.05), 0.006, 4), dk, d=0.4) for dx in (-0.06, 0, 0.06)]
        # the cab: open under a canvas top, a flat screen in two halves
        A(box(1.98, 0.05, 1.10, 0), dk, y=0.92, z=1.50, d=0.4); A(box(1.98, 0.62, 0.05, b), steel, y=0.93, z=2.10, **pk); A(box(1.98, 1.28, 0.05, b), steel, y=0.93, z=0.98, **pk); 
        B2(skin([[(0.99, y, z) for y in (0.93, 1.0)] for z in (1.0, 2.12)], (1, 0, 0), b), steel, **pk); B2(box(0.05, 0.62, 0.16, b).placed(0.965, 0.93, 1.13), steel, **pk); B2(box(0.05, 0.62, 0.06, b).placed(0.965, 0.93, 2.09), steel, **pk)
        A(skin([[(x, y, z) for y, z in ((1.535, 2.14), (1.565, 2.05))] for x in (-0.99, 0.99)], (0, 1, 0.3), b), steel, **pk)
        for x in (-0.97, 0, 0.97): A(box(0.05, 0.62, 0.045, 0.004).placed(pitch=-5), steel, x=x, y=1.55, z=2.07, **pk)
        for y in (1.55, 2.12): A(box(1.98, 0.05, 0.045, 0.004).placed(pitch=-5), steel, y=y, z=2.07 - (y - 1.55) * 0.087, **pk)
        P = [[(x, 2.19 + 0.05 * (1 - (abs(x) / 1.0) ** 4) - 0.022 * math.sin(math.pi * k) + 0.012 * math.sin(x * 9 + z * 7), z) for x in np.linspace(-1.0, 1.0, 3 if far else 9)] for k, z in zip(np.linspace(0, 1, 2 if far else 5), np.linspace(2.06, 0.98, 2 if far else 5))]; A(skin(P, (0, 1, 0), 0 if far else 0.01, back=not far), canv)
        B2(skin([[(1.0 + 0.008 * math.sin(z * 14), y, z) for y in (1.98, 2.19)] for z in np.linspace(0.98, 1.26, 3)], (1, 0, 0), 0.006, back=True), canv, d=0.6)
        # the bed, its slatted sides, the canvas over its bows
        A(box(2.24, 0.10, 4.02, b), steel, y=1.08, z=-1.18, **pk)
        sides = picture(num.im, 0.62, 0.17, axes=(2, 1), at0=(0.2, 1.37), back=lambda T: np.full((len(T.q), 3), 0.86)); 
        for sx in (-1, 1):
            for k in range(3 if not far else 1): A(box(0.035, 0.145 if not far else 0.5, 3.98, b / 2), steel, x=sx * 1.105, y=1.19 + 0.17 * k, z=-1.18, **pk)
            if not far: [A(box(0.05, 0.54, 0.07, 0.006), drab, x=sx * 1.115, y=1.14, z=0.72 - 0.76 * k, **pk) for k in range(6)]
            f = panel(0.62, 0.15).placed(yaw=90 * sx); A(f, lambda T: at(arr(num.im), T.q[:, 0] / 0.62 + 0.5, 0.5 - T.q[:, 1] / 0.15), x=sx * 1.128, y=1.435, z=0.36, d=0.9, **pk) if not far else None
            A(box(0.28, 0.02, 1.90, 0), steel, x=sx * 0.98, y=1.03, z=-1.6, **pk); A(skin([[(sx * 1.10, y, z) for y in (0.55, 1.05)] for z in (-3.14, -3.10)], (0, 0, -1)), rubber(), d=0.3); A(box(0.42, 0.45, 0.012, 0), rubber(), x=sx * 0.90, y=0.55, z=-3.02, d=0.4)
        A(box(2.20, 0.42, 0.045, b), steel, y=1.17, z=0.80, **pk)
        nz, nx = (3, 7) if far else (17, 15); Q = []
        for k, z in zip(np.linspace(0, 1, nz), np.linspace(0.80, -3.13, nz)):
            sag = 0.035 * abs(math.sin(k * math.pi * 4)) if not far else 0.02; row = []
            for a in np.linspace(-1, 1, nx): e = abs(a); row.append((math.copysign(1.155 * min(1, (1 - max(0, (e - 0.55) / 0.45) ** 9 * 0) * (math.sin(min(e / 0.55, 1) * math.pi / 2) ** 0.75)), a) - math.copysign(sag * 0.5, a) * (e > 0.3), 2.70 - 0.28 * min(e / 0.55, 1) ** 3.2 - max(0, (e - 0.55) / 0.45) * 0.78 - sag * (e < 0.55), z))
            Q.append(row)
        A(skin(Q, ('from', 0, 1.8, -1.2), 0 if far else 0.008, crease=50, back=not far), canv, d=1.0 if not far else 0.35)
        A(skin([[(x, y, 0.79) for y in (1.55, 2.2, 2.62 - 0.25 * abs(x) ** 4)] for x in np.linspace(-1.1, 1.1, 5)], (0, 0, 1)), canv, d=0.6)
        if far: A(box(2.1, 1.1, 0.02, 0), canv, y=1.52, z=-3.13); A(box(2.24, 0.44, 0.05, 0), steel, y=1.15, z=-3.18, **pk); A(box(1.9, 0.5, 0.02, 0), rgb_(0x0c0f12), y=1.60, z=2.06, mask=GLASS)
        return t
    t = whole(Thing(), False); seatc = vinyl(0x24261c)
    for x in (-1, 1): t.put(seat(0.62, 0x24261c, back=0.46, pleat=0), x * 0.46, 0.94, 1.42); 
    s = Car(driver=0.46); D0 = Thing(); D0.put(dashboard(s, 0.93, 0x23261a)); t.put(D0, 0, 1.18, 1.86); t.add(rod((0.10, 0.97, 1.75), (0.14, 1.42, 1.55), 0.014, 6), dk).add(ball(0.032, 8), black_, x=0.14, y=1.40, z=1.55).add(box(1.9, 0.02, 1.0, 0), rubber(0x1a1916), y=0.965, z=1.55, d=0.4)
    # under the hood
    e = Car(fine=True, hw=0.52, w=1, side=[1] * 8, hz0=2.13, hz1=3.03, hy0=1.53, hy1=1.53, crown=0, battery=(0.30, 1.16, 2.62), driver=0.30, zf=2.5, zr=-1, nose=9, tail=-9, pf=0, pr=0); e.hoodw = lambda z: np.full(np.shape(z), 0.53) if np.ndim(z) else 0.53; t.put(engine(e, 0.92, 2.50, wide=0.50))
    # a ladder up its side, the exhaust, the spare, cans, benches and what was left in the back
    t.add(tube(curve([(-0.75, 0.80, 1.9), (-1.06, 0.95, 1.05), (-1.07, 1.3, 0.90), (-1.07, 2.75, 0.90)], 12), 0.045, 8), metal(0x3a2c22, rust=1)).put(wheel(Car(r=0.49), rim=0.27, w=0.30, style='army'), 0.0, 0.72, 0.36, roll=90)
    for sx in (-1, 1): t.add(box(0.36, 0.035, 3.6, 0.004), wood(0x4a4028, along=2), x=sx * 0.86, y=1.58, z=-1.2, d=0.6); [t.add(rod((sx * 0.86, 1.18, z), (sx * 0.86, 1.58, z), 0.018, 5), dk, d=0.4) for z in (0.4, -1.2, -2.8)]
    crate = wood(0x3c4028, along=0, boards=0.10)
    for x, z, y, a in ((0.15, -2.3, 1.18, 8), (-0.25, -1.7, 1.18, -5), (0.10, -2.25, 1.50, -10)): t.add(box(0.62, 0.31, 0.42, 0.008), crate, x=x, y=y, z=z, yaw=a, d=0.8)
    t.add(pillow(0.5, 0.35, 0.36, 0.5), cloth(0x3a3c28), x=-0.45, y=1.18, z=-2.7, yaw=30)
    for k in range(2): t.add(cut([(-0.17, 0), (0.17, 0), (0.17, 0.40), (0.10, 0.46), (-0.17, 0.46)], 0.15, 0.014).placed(yaw=90), coat, x=1.03, y=0.55 + 0.02, z=0.62 - 0.22 * k, mask=PAINT, d=0.8)
    t.add(tube([(1.12, 0.95, 0.75), (1.12, 0.95, 0.25)], 0.012, 5), dk, d=0.4); q.add(t)
    H = Thing(); H.add(skin([[(x, 1.535 + 0.030 * (1 - (abs(x) / 0.55) ** 3), z) for x in np.linspace(-0.55, 0.55, 7)] for z in (2.146, 2.58, 3.022)], (0, 1, 0), 0.022, back=True), coat, mask=PAINT); [H.add(box(0.05, 0.012, 0.62, 0.004), drab, x=x, y=1.556, z=2.58, mask=PAINT, d=0.7) for x in (-0.28, 0.28)]; q.add(H, 0, 6, 0, group='bonnet')
    F = Thing(); Pf = [[(x, y, -3.155 + 0.016 * math.sin(x * 8 + y * 3) * (2.6 - y)) for y in np.linspace(1.52, 2.62 - 0.25 * abs(x) ** 4, 5)] for x in np.linspace(-1.06, 1.06, 11)]; F.add(skin(Pf, (0, 0, -1), 0.006, back=True), canv); q.add(F, group='boot'); q.add(Thing().add(box(2.22, 0.44, 0.05, 0.012), coat, y=1.14, z=-3.19, mask=PAINT).add(box(0.5, 0.03, 0.10, 0.005), dk, x=0.6, y=1.05, z=-3.24).add(box(0.5, 0.03, 0.10, 0.005), dk, x=-0.6, y=1.05, z=-3.24).put(Thing().add(*plate('US 40771', 0.42, 0.13, bg=0x3a3d2c, ink=0xb0ac98), x=0, y=1.36, z=-3.2175, yaw=180, d=1.2)))
    D = Thing().add(box(0.04, 0.585, 0.79, 0.010), coat, x=0.975, y=0.985, z=1.625, mask=PAINT).add(skin([[(1.004, y, z) for y in (1.44, 1.50)] for z in (1.29, 1.41)], (1, 0, 0)), black_, d=0.5).add(box(0.018, 0.028, 0.10, 0.005), dk, x=1.006, y=1.455, z=1.35).add(rod((0.985, 1.55, 1.95), (1.20, 1.72, 1.98), 0.011, 5), dk, d=0.5).add(box(0.13, 0.26, 0.03, 0.01), dk, x=1.22, y=1.66, z=1.975).add(panel(0.11, 0.23).placed(yaw=180), metal(0x5a6470), x=1.22, y=1.79, z=1.957)
    q.add(D, group='door2'); M = Thing(); [M.parts.append(Part(mirror(p.shape), p.paint, p.d, p.glow, p.mask)) for p in D.parts]; q.add(M, group='door')
    G = Thing(); [G.add(skin([[(x, y, 2.068 - (y - 1.55) * 0.087) for y in (1.58, 2.13)] for x in xs], (0, 0, 1)), pane, mask=GLASS, d=0.5) for xs in ((-0.95, -0.02), (0.02, 0.95))]; q.add(G, group='pane')
    q.add(wheel(Car(r=0.49, lugs=18), rim=0.27, w=0.34, style='army'), 8, 0, 0, group='wheel'); q.add(battery(), 8, 0, 3, group='battery')
    f = whole(Thing(), True); [f.add(turned(drum(0.49, 0.32, 12, 0.03)).placed(x=sx * 0.92 - 0.16, y=0.49, z=z), rubber(0x141413), d=0.3) for sx in (-1, 1) for z in (2.5, -1.0, -2.2)]; f.add(box(1.10, 0.03, 0.88, 0), coat, y=1.535, z=2.585, mask=PAINT, d=0.35); [f.add(box(0.04, 0.60, 0.80, 0), coat, x=sx * 0.98, y=0.98, z=1.63, mask=PAINT, d=0.35) for sx in (-1, 1)]; q.add(f, 0, 0, 14, group='far'); settle(q); q.bake(out)

def settle(q):  # whatever wasn't said to take the paint doesn't
    for i in q.items:
        if i[0].mask == (1, 1, 1): i[0].mask = NONE
def make(kind, out=None):
    s = numbers(kind); f = numbers(kind, False); s.wx = f.wx = 0.77 if kind != 'police' else 0.79; L, H = s.nose - s.tail, s.top
    moved = {'bonnet': (0, 6, 0), 'boot': (0, 0, 0), 'door': (0, 0, 0), 'door2': (0, 0, 0), 'doorPane': (0, 0, 0), 'door2Pane': (0, 0, 0), 'pane': (0, 0, 0), 'wheel': (8, 0, 0), 'battery': (8, 0, 3), 'far': (0, 0, 12)}
    q = Vehicle(kind, 1024, s.w * 2, L, H, {k: v for k, v in moved.items() if any(v)}, ghosts=[k for k in moved], eyes=[(sx * 0.95, 1.5, z) for sx in (-1, 1) for z in (0.2, -0.8)] + [(x, 1.75, 2.75) for x in (-0.6, 0, 0.6)] + [(sx * 1.35, 1.7, 1.7) for sx in (-1, 1)], info={'wheels': [[s.wx * sx, s.r, z] for z in (s.zf, s.zr) for sx in (-1, 1)], 'masked': True, 'cull': False, 'battery': list(s.battery)})
    t, gl, D = body(s, q); inside(s, t); t.put(engine(s, 0.33, 1.32 if kind != 'police' else 1.38))
    if kind == 'wagon': panels(s, t, D=D); load(s, t)
    if kind == 'police':
        lightbar(s, t); im = badge(); a0, a1 = s.a; m = (a0 + a1) / 2; pic = picture(im, 0.60, 0.26, axes=(2, 1), at0=(m, 0.745), back=cream)
        D.parts[0].paint = lambda T: np.where((np.abs(T.p[:, 0]) > 0)[:, None], picture(im, 0.60, 0.26, axes=(2, 1), at0=(m, 0.745), back=cream, flip=-1)(T), 0)
        for sx in (-1, 1): t.add(tube(curve([(sx * 0.30, 0.30, s.nose - 0.05), (sx * 0.30, 0.40, s.nose + 0.085), (sx * 0.30, 0.72, s.nose + 0.095), (sx * 0.30, 0.82, s.nose + 0.05)], 8), 0.028, 6), rubber(0x141414))
        for y in (0.50, 0.70): t.add(rod((-0.30, y, s.nose + 0.09), (0.30, y, s.nose + 0.09), 0.018, 6), rubber(0x141414))
        t.add(lathe([(0, 0), (0.045, 0.01), (0.07, 0.05), (0.072, 0.075), (0.066, 0.078)], 12).placed(pitch=80), chrome(), x=0.80, y=1.02, z=0.80).add(drum(0.064, 0.004, 12, 0).placed(pitch=80), lens(0xb4b2a2), x=0.80, y=1.034, z=0.873)
    q.add(t); q.add(gl, group='pane'); q.add(hood(s), 0, 6, 0, group='bonnet'); B = Thing(); lid(s, B)
    if kind == 'wagon':  # its tailgate: only a crack at the foot of the back window
        fc = lambda x, z0: z0 + 0.055 * (x / s.w) ** 2; p, pf = plate('KL7 206')
        B.add(skin([[(x, y, fc(x, s.tail - 0.018)) for y in (0.585, 0.75, s.belt)] for x in np.linspace(-0.68, 0.68, 7)], (0, 0, -1), 0.02, back=True), coat, mask=PAINT).add(box(0.32, 0.165, 0.012, 0.004), trim, y=0.60, z=s.tail - 0.022).add(p, pf, y=0.683, z=s.tail - 0.030, yaw=180, d=1.6).add(box(0.17, 0.028, 0.022, 0.006), chrome(), y=0.835, z=s.tail - 0.026).add(box(1.30, 0.018, 0.016, 0.004), chrome(), y=s.belt - 0.016, z=s.tail - 0.022)
    q.add(B, group='boot')
    card = door_card(s, s.a[1] + 0.02, s.a[0] - 0.05, 0.30, s.belt - 0.01, s.trim_); D.put(card)
    zb = (s.a[1] + s.b[0]) / 2; G = s.on([(s.cowl[0] - 0.14, s.belt + 0.004), (zb + 0.055, s.belt + 0.004), (zb + 0.01, s.eave - 0.05), (s.rz1 - 0.115, s.eave - 0.05)], 2, 2, -0.012); q.add(D, group='door2'); q.add(Thing().add(G, pane, mask=GLASS, d=0.5), group='door2Pane')
    M = Thing(); [M.parts.append(Part(mirror(p.shape), p.paint, p.d, p.glow, p.mask)) for p in D.parts]
    if kind == 'police': M.parts[0].paint = picture(im, 0.60, 0.26, axes=(2, 1), at0=(m, 0.745), back=cream)
    q.add(M, group='door'); q.add(Thing().add(mirror(G), pane, mask=GLASS, d=0.5), group='doorPane')
    q.add(wheel(s, style='steel' if kind == 'police' else 'cap'), 8, 0, 0, group='wheel'); q.add(battery(), 8, 0, 3, group='battery'); q.add(body(f)[0], 0, 0, 12, group='far'); settle(q); q.bake(out)

if __name__ == '__main__':
    out = None; which = [a for a in sys.argv[1:] if '/' not in a] or ['sedan', 'wagon', 'pickup', 'police', 'army']; out = next((a for a in sys.argv[1:] if '/' in a), None)
    for k in which: globals().get('make_' + k, lambda out: make(k, out))(out)
