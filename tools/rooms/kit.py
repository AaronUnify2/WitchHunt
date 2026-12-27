"""The rooms' workshop (Dec 24): makes a room's pieces out of real outlines (turned, bent, sewn, cut), paints them, works
out how the light's shut out of every corner and under everything that touches, and saves the whole room as one mesh and
one picture for the game (src/render/rooms.js reads it). Run ahead of time, never in the game: see README.md here.

Space: the room's own frame, in metres: +y up, y 0 the floor; yaw in degrees, as three.js turns (+z toward +x).
"""
import json, math, os, struct, sys, time
import numpy as np
import xatlas, mapbox_earcut
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../people'))

def rgb(h): return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255

def turn(yaw=0, pitch=0, roll=0):
    """Roll about z first, then pitch about x, then yaw about y (three's 'YXZ')."""
    y, x, z = (math.radians(a) for a in (yaw, pitch, roll))
    Y = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    X = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    Z = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return Y @ X @ Z

# ---- shapes ------------------------------------------------------------------------------------------------------------

class Shape:
    """v, f, n (a normal a vertex, doubled up along hard edges); q, m: where each was, and faced, when it was made (what
    it's painted by); half: a box's half sizes about its middle, so its paint can wear along the edges."""
    def __init__(self, v, f, n, half=None, mid=None):
        self.v, self.f, self.n = np.asarray(v, float), np.asarray(f, int).reshape(-1, 3), np.asarray(n, float)
        self.q, self.m, self.half, self.mid = self.v.copy(), self.n.copy(), half, mid

    def placed(self, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, grow=1):
        s = Shape.__new__(Shape); s.__dict__.update(self.__dict__); R = turn(yaw, pitch, roll)
        s.v = (self.v * grow) @ R.T + [x, y, z]; n = self.n / np.asarray(grow, float); s.n = (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)) @ R.T
        return s

    def again(self):
        """As it is now is how it was made: painted by where it is."""
        self.q, self.m, self.half = self.v.copy(), self.n.copy(), None; return self

    def __add__(self, o):
        k = len(self.v); s = Shape(np.vstack([self.v, o.v]), np.vstack([self.f, o.f + k]), np.vstack([self.n, o.n]))
        s.q, s.m = np.vstack([self.q, o.q]), np.vstack([self.m, o.m]); return s

def smooth(v, f, crease=38):
    """Normals for a bare mesh: shared across an edge only where it bends less than `crease` degrees."""
    v, f = np.asarray(v, float), np.asarray(f, int)
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); area = np.linalg.norm(fn, axis=1); keep = area > 1e-12; f, fn, area = f[keep], fn[keep], area[keep]
    u = fn / area[:, None]; near = {}
    for i, t in enumerate(f):
        for c in t: near.setdefault(int(c), []).append(i)
    cos = math.cos(math.radians(crease)); V, N, F, made = [], [], [], {}
    for i, t in enumerate(f):
        row = []
        for c in t:
            js = [j for j in near[int(c)] if u[j] @ u[i] > cos]; key = (int(c), tuple(js))
            if key not in made:
                n = fn[js].sum(0); made[key] = len(V); V.append(v[c]); N.append(n / max(np.linalg.norm(n), 1e-12))
            row.append(made[key])
        F.append(row)
    return Shape(V, F, N)

def box(w, h, d, b=0.006):
    """Standing on y 0, its edges taken off by b."""
    H = np.array([w, h, d]) / 2; b = min(b, H.min() * 0.6); V, N, F, at = [], [], [], {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                for k in range(3):
                    s = np.array([sx, sy, sz], float); p = s * (H - b); p[k] = s[k] * H[k]; n = np.zeros(3); n[k] = s[k]; at[sx, sy, sz, k] = len(V); V.append(p); N.append(n)
    def quad(a, b_, c, d_):
        n = np.cross(np.subtract(V[b_], V[a]), np.subtract(V[c], V[a])); out = N[a] + N[b_] + N[c] + N[d_]
        F.extend([[a, b_, c], [a, c, d_]] if n @ out > 0 else [[a, c, b_], [a, d_, c]])
    for k in range(3):
        i, j = [q for q in range(3) if q != k]
        for s in (-1, 1):
            def key(a, c): t = [0, 0, 0]; t[k], t[i], t[j] = s, a, c; return at[(*t, k)]
            quad(key(-1, -1), key(1, -1), key(1, 1), key(-1, 1))
        if not b: continue
        for a in (-1, 1):  # the taken-off edge along axis k
            for c in (-1, 1):
                def e(l, face): t = [0, 0, 0]; t[k], t[i], t[j] = l, a, c; return at[(*t, face)]
                quad(e(-1, i), e(1, i), e(1, j), e(-1, j))
    for sx in (-1, 1) if b else ():
        for sy in (-1, 1):
            for sz in (-1, 1):
                t = [at[sx, sy, sz, k] for k in range(3)]; n = np.cross(np.subtract(V[t[1]], V[t[0]]), np.subtract(V[t[2]], V[t[0]]))
                F.append(t if n @ [sx, sy, sz] > 0 else t[::-1])
    V = np.array(V); V[:, 1] += h / 2
    return Shape(V, F, N, half=H, mid=np.array([0, h / 2, 0]))

def panel(w, h):
    """A flat picture facing +z, its middle at the origin."""
    return Shape([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]], [[0, 1, 2], [0, 2, 3]], [[0, 0, 1]] * 4, half=np.array([w / 2, h / 2, 0]), mid=np.zeros(3))

def lathe(profile, seg=14, crease=38, arc=360):
    """Turned about y: profile [(r, y)...] from the bottom up, outside."""
    p = np.array(profile, float); d = np.diff(p, axis=0); L = np.linalg.norm(d, axis=1); n = np.column_stack([d[:, 1], -d[:, 0]]) / np.maximum(L, 1e-9)[:, None]
    rows = []  # (r, y, nr, ny): a point's twice where it's sharp
    for i in range(len(p)):
        a = n[i - 1] if i > 0 else None; b = n[i] if i < len(n) else None
        if a is None or b is None: m = b if a is None else a; rows.append((*p[i], *m, i))
        elif a @ b > math.cos(math.radians(crease)): m = (a + b) / np.linalg.norm(a + b); rows.append((*p[i], *m, i))
        else: rows += [(*p[i], *a, i), (*p[i], *b, i)]
    full = arc >= 360; T = np.radians(np.linspace(0, arc, seg + 1)); V, N, F = [], [], []
    for r, y, nr, ny, _ in rows:
        for t in T: V.append([r * math.sin(t), y, r * math.cos(t)]); N.append([nr * math.sin(t), ny, nr * math.cos(t)])
    for i in range(len(rows) - 1):
        if rows[i][4] == rows[i + 1][4]: continue
        for j in range(seg):
            a, b = i * (seg + 1) + j, (i + 1) * (seg + 1) + j
            if rows[i][0] > 1e-6: F.append([a, a + 1, b + 1])
            if rows[i + 1][0] > 1e-6: F.append([a, b + 1, b])
    return Shape(V, F, N)

def drum(r, h, seg=14, b=0.004, top=None):
    """A cylinder on y 0 (top: its radius up there), its rims taken off."""
    t = r if top is None else top; b = min(b, h / 3, r / 2)
    return lathe([(0, 0), (r - b, 0), (r, b), (t, h - b), (t - b, h), (0, h)], seg)

def ball(r, seg=10, squash=1.0):
    return lathe([(r * math.sin(a), r * squash * (1 - math.cos(a))) for a in np.linspace(0, math.pi, max(4, seg // 2 + 2))], seg, crease=80)

def tube(pts, r, seg=6, ends=True, closed=False):
    """A bent pipe along pts; r: one radius or one a point."""
    P = np.array(pts, float); k = len(P); R = np.broadcast_to(np.asarray(r, float), (k,)); V, N, F = [], [], []
    T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    u = np.cross(T[0], [0, 1, 0] if abs(T[0][1]) < 0.9 else [1, 0, 0]); u /= np.linalg.norm(u)
    for i in range(k):
        u = u - (u @ T[i]) * T[i]; u /= np.linalg.norm(u); w = np.cross(T[i], u)
        for j in range(seg + 1): a = 2 * math.pi * j / seg; n = math.cos(a) * u + math.sin(a) * w; V.append(P[i] + n * R[i]); N.append(n)
    for i in range(k if closed else k - 1):
        for j in range(seg): a, b = i * (seg + 1) + j, ((i + 1) % k) * (seg + 1) + j; F += [[a, a + 1, b + 1], [a, b + 1, b]]
    if ends and not closed:
        for i, s in ((0, -1), (k - 1, 1)):
            c = len(V); V.append(P[i]); N.append(T[i] * s)
            for j in range(seg + 1): V.append(V[i * (seg + 1) + j]); N.append(T[i] * s)
            for j in range(seg): F.append([c, c + 1 + j, c + 2 + j] if s > 0 else [c, c + 2 + j, c + 1 + j])
    s = Shape(V, F, N); fn = np.cross(s.v[s.f[:, 1]] - s.v[s.f[:, 0]], s.v[s.f[:, 2]] - s.v[s.f[:, 0]]); bad = (fn * s.n[s.f].sum(1)).sum(1) < 0
    s.f[bad] = s.f[bad][:, ::-1]; return s

def rod(a, b, r, seg=6, r2=None): return tube([a, b], [r, r if r2 is None else r2], seg)

def curve(pts, n=16):
    """A smooth line through pts."""
    P = np.array(pts, float); t = np.linspace(0, len(P) - 1, n); out = []
    for x in t:
        i = min(int(x), len(P) - 2); u = x - i; p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        out.append(0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
    return np.array(out)

def cut(outline, depth, b=0.0, crease=38):
    """A flat outline [(x, y)...] cut out of board `depth` thick, its middle on z 0; b: its edges taken off."""
    p = np.array(outline, float); area = 0.5 * (p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]).sum()
    if area < 0: p = p[::-1]
    e = np.roll(p, -1, 0) - p; en = np.column_stack([e[:, 1], -e[:, 0]]) / np.maximum(np.linalg.norm(e, axis=1), 1e-9)[:, None]; k = len(p)
    mit = en + np.roll(en, 1, 0); mit /= np.maximum((mit * en).sum(1), 0.3)[:, None]; ins = p - mit * b
    tri = mapbox_earcut.triangulate_float64(ins, np.array([k], np.uint32)).reshape(-1, 3); h = depth / 2; V, N, F = [], [], []
    for z, s in ((h, 1), (-h, -1)):
        o = len(V); V += [[x, y, z] for x, y in ins]; N += [[0, 0, s]] * k
        for t in tri:
            a, c = ins[t[1]] - ins[t[0]], ins[t[2]] - ins[t[0]]; ccw = a[0] * c[1] - a[1] * c[0] > 0
            F.append([o + t[0], o + t[1], o + t[2]] if ccw == (s > 0) else [o + t[0], o + t[2], o + t[1]])
    cos = math.cos(math.radians(crease))
    for i in range(k):
        j = (i + 1) % k; ns = []
        for c, other in ((i, en[i - 1]), (j, en[j])): m = en[i] + other if en[i] @ other > cos else en[i]; ns.append(m / np.linalg.norm(m))
        o = len(V)
        for (c, nn) in ((i, ns[0]), (j, ns[1])):
            for z in (-(h - b), h - b): V.append([*p[c], z]); N.append([*nn, 0])
        F += [[o, o + 2, o + 3], [o, o + 3, o + 1]]
        if b:
            for z, s in ((h, 1), (-h, -1)):
                o = len(V); V += [[*p[i], s * (h - b)], [*p[j], s * (h - b)], [*ins[j], z], [*ins[i], z]]; N += [[*ns[0], 0], [*ns[1], 0], [0, 0, s], [0, 0, s]]
                F += [[o, o + 1, o + 2], [o, o + 2, o + 3]] if s > 0 else [[o, o + 2, o + 1], [o, o + 3, o + 2]]
    return Shape(V, F, N)

def sheet(fn, nu, nv, thick=0.0, crease=70):
    """Cloth, paper: fn(u, v) -> (x, y, z), u and v 0..1; thick: with a back and edges."""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); P = np.stack(fn(u, v), -1).astype(float)
    P = np.broadcast_to(P, (*u.shape, 3)); k = nv + 1; idx = lambda i, j: i * k + j
    F = [t for i in range(nu) for j in range(nv) for t in ([idx(i, j), idx(i + 1, j), idx(i + 1, j + 1)], [idx(i, j), idx(i + 1, j + 1), idx(i, j + 1)])]
    s = smooth(P.reshape(-1, 3), F, crease)
    if not thick: return s
    flat = P.reshape(-1, 3); a = np.gradient(P, axis=0); b = np.gradient(P, axis=1); n = np.cross(a, b); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9); back = (P - n * thick).reshape(-1, 3); o = len(flat)
    rim = [idx(i, 0) for i in range(nu)] + [idx(nu, j) for j in range(nv)] + [idx(i, nv) for i in range(nu, 0, -1)] + [idx(0, j) for j in range(nv, 0, -1)]
    G = F + [[o + t[0], o + t[2], o + t[1]] for t in F]
    for i, c in enumerate(rim): e = rim[(i + 1) % len(rim)]; G += [[c, o + c, o + e], [c, o + e, e]]
    return smooth(np.vstack([flat, back]), G, crease)

def pillow(w, h, d, p=0.45, seg=14, rows=8, sag=None):
    """A stuffed thing on y 0: w x h x d, squarer the lower p; sag(x, z) -> how far its top's pushed in."""
    def sg(a, e): return np.sign(a) * np.abs(a) ** e
    V, F = [], []
    for i in range(rows + 1):
        a = -math.pi / 2 + math.pi * i / rows
        for j in range(seg):
            t = 2 * math.pi * j / seg; c = sg(math.cos(a), p * 0.8); x, y, z = c * sg(math.cos(t), p) * w / 2, (1 + sg(math.sin(a), 0.8)) * h / 2, c * sg(math.sin(t), p) * d / 2
            if sag and y > h * 0.5: y -= sag(x / w * 2, z / d * 2) * (y / h - 0.5) * 2
            V.append([x, y, z])
    for i in range(rows):
        for j in range(seg): a, b = i * seg + j, i * seg + (j + 1) % seg; F += [[a, a + seg, b + seg], [a, b + seg, b]]
    return smooth(V, F, 75)

def sculpt(sdf, lo, hi, cell, tris):
    """A shape grown out of the people's workshop's solids."""
    import kit_people as kp
    p = kp.Piece('x', sdf, lo, hi, cell, tris, None, None).cut(); return Shape(p.v, p.f, p.normals(p.v))

def lining(axis, at, u0, u1, y0, y1, facing, holes=(), cell=None):
    """A wall's inside face: on the plane axis = at ('x' or 'z'), from u0 to u1 along the other, facing +1 or -1; holes:
    [(u0, u1, y0, y1)] left open. Painted by where it is in the room."""
    us = sorted({u0, u1, *[min(max(v, u0), u1) for h in holes for v in h[:2]]}); ys = sorted({y0, y1, *[min(max(v, y0), y1) for h in holes for v in h[2:]]}); V, F = [], []
    for a, b in zip(us[:-1], us[1:]):
        for c, d in zip(ys[:-1], ys[1:]):
            if any(h[0] <= a + 1e-6 and h[1] >= b - 1e-6 and h[2] <= c + 1e-6 and h[3] >= d - 1e-6 for h in holes): continue
            o = len(V); V += [[at, y, u] if axis == 'x' else [u, y, at] for u, y in ((a, c), (b, c), (b, d), (a, d))]; F += [[o, o + 1, o + 2], [o, o + 2, o + 3]]
    n = np.array([facing, 0, 0] if axis == 'x' else [0, 0, facing], float); s = Shape(V, F, [n] * len(V)); fn = np.cross(s.v[s.f[:, 1]] - s.v[s.f[:, 0]], s.v[s.f[:, 2]] - s.v[s.f[:, 0]]); bad = fn @ n < 0; s.f[bad] = s.f[bad][:, ::-1]; return s

def flat(x0, x1, z0, z1, y, up=True):
    s = Shape([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [[0, 2, 1], [0, 3, 2]] if up else [[0, 1, 2], [0, 2, 3]], [[0, 1 if up else -1, 0]] * 4); return s

def eyes(*floors, step=0.9, heights=(0.45, 1.05, 1.68, 2.3)):
    """Where anyone could be looking from: over each floor (x0, x1, z0, z1)."""
    return [(x, y, z) for x0, x1, z0, z1 in floors for x in np.linspace(x0, x1, max(2, int((x1 - x0) / step) + 1)) for z in np.linspace(z0, z1, max(2, int((z1 - z0) / step) + 1)) for y in heights]

# ---- putting things together --------------------------------------------------------------------------------------------

class Part:
    """mask: three numbers (0..1) of its own for the game, saved where the colours go (a car's: vehicles.py)."""
    def __init__(self, shape, paint, d, glow=False, mask=(1, 1, 1)): self.shape, self.paint, self.d, self.glow, self.mask = shape, paint, d, glow, mask

class Thing:
    """Some shapes, each with its paint and how finely it's painted (d, against the room's)."""
    def __init__(self): self.parts = []
    def add(self, shape, paint, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, d=1.0, grow=1, glow=False, mask=(1, 1, 1)): self.parts.append(Part(shape.placed(x, y, z, yaw, pitch, roll, grow), paint, d, glow, mask)); return self
    def put(self, thing, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, grow=1): self.parts += [Part(p.shape.placed(x, y, z, yaw, pitch, roll, grow), p.paint, p.d, p.glow, p.mask) for p in thing.parts]; return self

class Texels:
    """What a paint's given: q, n: where on the piece as it was made, and facing; p, w: the same in the room; edge: metres
    to the nearest edge of a box; seed: the piece's own number."""
    def __init__(self, **k): self.__dict__.update(k)

class Room:
    """groups: what's drawn on its own in the game ('room' the rest); a stamp is painted once and put down many times."""
    def __init__(self, name, size=2048, eyes=(), info=None): self.name, self.size, self.eyes, self.info, self.items, self.blocks, self.stamps, self.lamps = name, size, eyes, info or {}, [], [], [], []
    def add(self, thing, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, group='room', grow=1):
        t = Thing().put(thing, x, y, z, yaw, pitch, roll, grow)
        for p in t.parts: self.items.append((p, 'glow' if p.glow and group == 'room' else group, None, None))
    def one(self, shape, paint, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, d=1.0, group='room', glow=False): self.add(Thing().add(shape, paint, d=d, glow=glow), x, y, z, yaw, pitch, roll, group)
    def place(self, thing, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, grow=1, tint=1.0):
        """thing's picture is shared by every one of it put down; tint: this one's own colour over it."""
        if thing not in self.stamps: self.stamps.append(thing)
        for k, p in enumerate(thing.parts): self.items.append((Part(p.shape.placed(x, y, z, yaw, pitch, roll, grow), p.paint, p.d), 'room', (self.stamps.index(thing), k), np.broadcast_to(tint, (3,))))
    def block(self, shape, x=0, y=0, z=0, yaw=0): self.blocks.append(shape.placed(x, y, z, yaw))  # only its shade: the game draws it itself

    def lamp(self, x, y, z, reach=1.0, gain=0.9, warm=(1.10, 1.0, 0.82)): self.lamps.append((np.array([x, y, z], float), reach, gain, np.array(warm)))  # a pool of light worked into the paint round a small lamp the game doesn't light
    def pools(self, P, N, scene):
        k = np.ones((len(P), 3))
        for at, reach, gain, warm in self.lamps:
            d = at - P; far = np.linalg.norm(d, axis=1); d /= np.maximum(far, 1e-6)[:, None]; m = np.flatnonzero((far < reach * 3) & ((d * N).sum(1) > 0))
            if len(m): m = m[scene.far(P[m] + N[m] * 0.004, d[m]) >= far[m] - 0.30]; k[m] += (gain * (d[m] * N[m]).sum(1) / (1 + (far[m] / reach) ** 2) * np.clip(3 - far[m] / reach, 0, 1))[:, None] * warm
        return k

    # ---- the bake
    def bake(self, out=None, quality=84, ao=0.86, reach=1.1):
        t0 = time.time(); size = self.size; out = out or os.path.join(HERE, '../../public/rooms'); os.makedirs(out, exist_ok=True)
        V = [i[0].shape.v for i in self.items] + [b.v for b in self.blocks]; F = [i[0].shape.f for i in self.items] + [b.f for b in self.blocks]
        solid = [k for k, i in enumerate(self.items) if i[1] not in ('glow', 'pane') and i[1] not in self.info.get('ghosts', ())]; scene = Rays([V[k] for k in solid] + V[len(self.items):], [F[k] for k in solid] + F[len(self.items):])
        # What nobody can ever see is left out.
        for part, group, *_ in self.items: part.keep = np.ones(len(part.shape.f), bool)
        jobs = [k for k, i in enumerate(self.items) if i[1] == 'room' and self.info.get('cull', True)]
        for k, keep in zip(jobs, forked(lambda j: seen(self.items[jobs[j]][0].shape, self.eyes, scene), len(jobs))): self.items[k][0].keep = keep
        was = sum(len(i[0].shape.f) for i in self.items)
        # The picture's pages: a piece each, but a stamp's only once.
        pages, where = [], {}
        for k, (part, group, stamp, _) in enumerate(self.items):
            if stamp is None: part.page = len(pages); pages.append([part, part.keep.copy()])
            elif stamp in where: part.page = where[stamp]; pages[part.page][1] |= part.keep
            else: part.page = where[stamp] = len(pages); pages.append([part, part.keep.copy()])
        pages = [Page(p, keep) for p, keep in pages]; unwrap(pages, size); owner, tri, bary = raster(pages, size); print('%s: laid out %.0fs' % (self.name, time.time() - t0))
        shares = [(k, w) for k in range(len(pages)) for w in np.array_split(np.flatnonzero(owner.ravel() == k), max(1, int((owner == k).sum() / 30000)))]
        stamped = set(where.values())
        def share(i):
            k, w = shares[i]; pg = pages[k]; s = pg.part.shape
            if not len(w): return np.zeros((0, 3))
            t = pg.f[tri.ravel()[w]]; b = bary.reshape(-1, 3)[w][:, :, None]; mix = lambda a: (a[t] * b).sum(1); unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)
            T = Texels(q=mix(s.q), n=unit(mix(s.m)), p=mix(s.v), w=unit(mix(s.n)), seed=k * 7.31, edge=np.full(len(w), 9.0), res=pg.res)
            if s.half is not None:
                e = np.sort(s.half + 1e-6 - np.abs(T.q - s.mid), axis=1); T.edge = np.maximum(e[:, 1] if s.half.min() > 0 else e[:, 1], 0)
            c = np.clip(np.broadcast_to(pg.part.paint(T), (len(w), 3)), 0, 1)
            if pg.part.glow: return c
            shut = scene.shut(T.p, T.w, reach, 40, k * 1000 + i) if k not in stamped else scene.shut(T.p, T.w, 0.06, 24, i)
            c = c * (1 - ao * shut[:, None] * [0.96, 1.0, 1.02]) * (self.pools(T.p, T.w, scene) if k not in stamped else 1)
            m = np.maximum(c.max(1), 1e-6); return c * np.where(m > 0.6, (0.6 + 0.35 * (1 - np.exp(-(m - 0.6) / 0.35))) / m, 1)[:, None]  # (bright keeps its colour)
        flat = np.zeros((size * size, 3))
        for (k, w), c in zip(shares, forked(share, len(shares))): flat[w] = np.clip(c, 0, 1)
        img = flat.reshape(size, size, 3); _, (iy, ix) = distance_transform_edt(owner < 0, return_indices=True); img = img[iy, ix]; print('painted %.0fs' % (time.time() - t0))
        # The stamps' own shade, a corner at a time.
        tints = [k for k, i in enumerate(self.items) if i[2] is not None]
        shades = dict(zip(tints, forked(lambda j: scene.shut(self.items[tints[j]][0].shape.v + self.items[tints[j]][0].shape.n * 0.012, self.items[tints[j]][0].shape.n, reach * 0.6, 32, j), len(tints)))) if tints else {}
        P, N, U, C, I, groups = [], [], [], [], [], {}; base = 0
        for g in sorted({i[1] for i in self.items}, key=lambda g: (g != 'room', g)):
            start = sum(len(i) for i in I) * 3
            for k, (part, group, stamp, tint) in enumerate(self.items):
                if group != g: continue
                pg = pages[part.page]; ids = np.flatnonzero(part.keep[pg.src])
                if not len(ids): continue
                f = pg.idx[ids]; used, inv = np.unique(f, return_inverse=True); src = pg.vmap[used]; c = np.tile(np.asarray(part.mask, float), (len(used), 1)) if stamp is None else np.clip((1 - ao * shades[k][src])[:, None] * tint, 0, 1) ** 2.2  # (the game multiplies in light, not in paint)
                P.append(part.shape.v[src]); N.append(part.shape.n[src]); U.append(pg.uv[used]); C.append(c); I.append(inv.reshape(-1, 3) + base); base += len(used)
            groups[g] = [start, sum(len(i) for i in I) * 3 - start]
        P, N, U, C, I = (np.concatenate(a) for a in (P, N, U, C, I)); lo, hi = P.min(0), P.max(0)
        head = json.dumps({'version': 1, 'vertices': len(P), 'indices': len(I) * 3, 'groups': groups, 'box': [lo.round(5).tolist(), hi.round(5).tolist()], **self.info}, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
        path = os.path.join(out, self.name)
        with open(path + '.bin', 'wb') as f:
            f.write(struct.pack('<4sI', b'WHR1', len(head))); f.write(head)
            for a in (np.round((P - lo) / (hi - lo) * 65535).astype('<u2'), np.round(np.clip(N, -1, 1) * 127).astype('i1'), np.round(np.clip(U, 0, 1) * 65535).astype('<u2'), np.round(C * 255).astype('u1'), I.astype('<u4' if len(P) > 65535 else '<u2')):
                b = a.tobytes(); f.write(b + b'\0' * (-len(b) % 4))
        Image.fromarray((img * 255 + 0.5).astype('u1')).save(path + '.webp', quality=quality, method=6)
        print('%s: %d triangles (%d unseen left out), %d vertices, %d KB + %d KB, %.0fs' % (self.name, len(I), was - len(I), len(P), os.path.getsize(path + '.bin') / 1024, os.path.getsize(path + '.webp') / 1024, time.time() - t0), groups)

# ---- the bake's workings --------------------------------------------------------------------------------------------------

_JOB = None
def _run(i): return _JOB(i)
def forked(job, n):
    import multiprocessing as mp
    global _JOB
    _JOB = job
    if n == 0: return []
    with mp.get_context('fork').Pool(4) as pool: return pool.map(_run, range(n), chunksize=max(1, n // 64))

class Rays:
    def __init__(self, V, F):
        base, f = 0, []
        for v, t in zip(V, F): f.append(t + base); base += len(v)
        self.v = np.vstack(V).astype(np.float32); self.f = np.vstack(f).astype(np.int32); self.scene = None
    def far(self, o, d):
        """How far each ray goes before it meets something."""
        if self.scene is None: self.scene = rtcs.EmbreeScene(); self.mesh = TriangleMesh(self.scene, self.v[self.f])
        return self.scene.run(o.astype(np.float32), d.astype(np.float32), query='DISTANCE')
    def shut(self, P, N, reach, rays, seed):
        """How shut in each point is: 0 open .. 1."""
        rng = np.random.default_rng(int(seed)); a = np.where(np.abs(N[:, :1]) > 0.8, [[0, 1, 0]], [[1, 0, 0]]); U = np.cross(N, a); U /= np.maximum(np.linalg.norm(U, axis=1, keepdims=True), 1e-9); W = np.cross(N, U)
        o = np.zeros(len(P)); off = rng.random((len(P), 2)); start = P + N * 0.003
        for i in range(rays):
            r = np.sqrt((i + off[:, 0]) / rays); t = 2 * math.pi * (i * 0.618034 + off[:, 1]); d = (r * np.cos(t))[:, None] * U + (r * np.sin(t))[:, None] * W + np.sqrt(np.maximum(1 - r * r, 0.001))[:, None] * N
            o += np.clip(1 - self.far(start, d) / reach, 0, 1)
        return o / rays

def seen(s, eyes, scene, tries=7):
    """Which of its triangles anyone in the room could see."""
    a, b, c = (s.v[s.f[:, i]] for i in range(3)); fn = np.cross(b - a, c - a); L = np.linalg.norm(fn, axis=1); fn = fn / np.maximum(L, 1e-12)[:, None]; keep = np.zeros(len(s.f), bool)
    W = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [3, 3, .4], [.4, 3, 3], [3, .4, 3]][:tries], float); W /= W.sum(1, keepdims=True)
    for w in W:
        at = w[0] * a + w[1] * b + w[2] * c + fn * 0.002
        for e in np.asarray(eyes, float):
            todo = np.flatnonzero(~keep)
            if not len(todo): return keep
            d = e - at[todo]; far = np.linalg.norm(d, axis=1); d /= np.maximum(far, 1e-9)[:, None]; ok = (d * fn[todo]).sum(1) > 0.01; todo = todo[ok]
            if len(todo): keep[todo[scene.far(at[todo], d[ok]) >= far[ok] - 0.004]] = True
    return keep

class Page:
    def __init__(self, part, keep): self.part, self.src0 = part, np.flatnonzero(keep) if keep.any() else np.arange(1)
    @property
    def area(self): s = self.part.shape; f = s.f[self.src0]; return 0.5 * np.linalg.norm(np.cross(s.v[f[:, 1]] - s.v[f[:, 0]], s.v[f[:, 2]] - s.v[f[:, 0]]), axis=1).sum() * self.part.d ** 2

def unwrap(pages, size, pad=3):
    atlas = xatlas.Atlas(); n = 0
    for p in pages: s = p.part.shape; atlas.add_mesh((s.v * p.part.d).astype(np.float32), s.f[p.src0].astype(np.uint32), s.n.astype(np.float32))
    co = xatlas.ChartOptions(); co.max_iterations = 2; co.max_cost = 4.0; co.normal_deviation_weight = 1.0
    po = xatlas.PackOptions(); po.resolution = size; po.padding = pad; po.bilinear = True; po.rotate_charts = True; po.bruteForce = False
    k = math.sqrt(size * size * 0.66 / sum(p.area for p in pages))
    for _ in range(16):
        po.texels_per_unit = k; atlas.generate(co, po)
        if atlas.atlas_count == 1 and atlas.width <= size and atlas.height <= size: break
        k *= 0.96
    else: raise SystemExit('it does not fit')
    for i, p in enumerate(pages):
        p.vmap, idx, uv = atlas[i]; p.idx = idx.astype(int); p.uv = uv * [atlas.width / size, atlas.height / size]; p.f = p.vmap[p.idx]; p.res = k * p.part.d
        # Which of the piece's triangles each is (xatlas keeps their order).
        assert len(p.idx) == len(p.src0); p.src = p.src0
    print('%.0f texels a metre, %d charts, %d x %d' % (k, atlas.chart_count, atlas.width, atlas.height))

def raster(pages, size):
    """Whose each texel is (-1: nobody's), which of its triangles, and where in it."""
    owner = np.full((size, size), -1, np.int32); tri = np.zeros((size, size), np.int32); bary = np.zeros((size, size, 3), np.float32); best = np.full((size, size), -9.0, np.float32)
    for k, p in enumerate(pages):
        A = (p.uv * size)[p.idx]; lo = np.maximum(np.floor(A.min(1) - 1), 0).astype(int); hi = np.minimum(np.ceil(A.max(1) + 1), size - 1).astype(int)
        den = (A[:, 1, 1] - A[:, 2, 1]) * (A[:, 0, 0] - A[:, 2, 0]) + (A[:, 2, 0] - A[:, 1, 0]) * (A[:, 0, 1] - A[:, 2, 1])
        for i in range(len(A)):
            if abs(den[i]) < 1e-9: continue
            (x0, y0), (x1, y1) = lo[i], hi[i]; a, b, c = A[i]; X = np.arange(x0, x1 + 1) + 0.5; Y = (np.arange(y0, y1 + 1) + 0.5)[:, None]
            w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den[i]; w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den[i]; w2 = 1 - w0 - w1; least = np.minimum(np.minimum(w0, w1), w2)
            # (Its own texels, and half a texel round, so no edge is left bare.)
            size1 = math.sqrt(abs(den[i])); m = (least > -0.75 / max(size1, 0.75)) & (np.minimum(least, 0) > best[y0:y1 + 1, x0:x1 + 1])
            if not m.any(): continue
            s = (slice(y0, y1 + 1), slice(x0, x1 + 1)); owner[s][m] = k; tri[s][m] = i; best[s][m] = np.minimum(least, 0)[m]; w = np.clip(np.stack([w0, w1, w2], -1)[m], 0, 1); bary[s][m] = w / w.sum(1, keepdims=True)
    return owner, tri, bary
