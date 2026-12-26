"""The people's workshop (Dec 22): sculpts a person as smooth solid shapes (signed distance fields), turns them into a
mesh, paints it, skins it to the game's skeleton (src/render/figureKit.js HUMAN_JOINTS) and saves it ready-made for the
game (src/render/people.js reads it). Run ahead of time, never in the game: see README.md here.

Space: the kit's: metres, a 1.7 m adult, +z the way they face, +y up, their right hand on -x. Sculpted with the arms
held out from the sides (ARM_OUT), so the armpits and sleeves come out clean; the game hangs them by the bones.
"""
import json, struct, math
import numpy as np
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
from scipy.interpolate import RBFInterpolator
from skimage.measure import marching_cubes
import fast_simplification
import xatlas
from PIL import Image

ARM_OUT = math.radians(48)

# ---- shapes: each takes P (N x 3) and gives metres outside (+) or inside (-) ---------------------------------------

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

def smax(a, b, k):
    return -smin(-a, -b, k)

def ell(P, c, r, turn=None):
    q = P - np.asarray(c, float)
    if turn is not None: q = q @ rot(*turn)  # (into its own frame)
    r = np.asarray(r, float)
    k0 = np.sqrt(((q / r) ** 2).sum(1)) + 1e-9
    k1 = np.sqrt(((q / (r * r)) ** 2).sum(1)) + 1e-9
    return k0 * (k0 - 1) / k1

def cap(P, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    t = np.clip(((P - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)

def chain(P, pts, radii, k=0.0):
    out = None
    for i in range(len(pts) - 1):
        d = cap(P, pts[i], pts[i + 1], radii[i], radii[i + 1])
        out = d if out is None else (smin(out, d, k) if k else np.minimum(out, d))
    return out

def rot(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return X @ Y @ Z

def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

class Curve:
    """A smooth curve through (y, value) points."""
    def __init__(self, *pts):
        from scipy.interpolate import PchipInterpolator
        pts = sorted(pts); self.f = PchipInterpolator([p[0] for p in pts], [p[1] for p in pts]); self.lo, self.hi = pts[0][0], pts[-1][0]
    def __call__(self, y): return self.f(np.clip(y, self.lo, self.hi))

def loft(P, half, front, back, y0, y1, mid=None, power=2.3, edge=0.012):
    """A trunk: at each height an oval, `half` wide each side of the middle, `front` and `back` deep, from y0 to y1."""
    y = P[:, 1]
    a, z = half(y), P[:, 2] - (mid(y) if mid else 0)
    f = np.where(z > 0, front(y), back(y))
    k = (np.abs(P[:, 0] / a) ** power + np.abs(z / f) ** power) ** (1 / power)
    g = np.hypot(np.hypot(P[:, 0] / (a * a), z / (f * f)), 1e-6) / np.maximum(k, 1e-6)  # its slope, near enough
    d = (k - 1) / np.maximum(g, 1.0)
    return smax(d, np.maximum(y0 - y, y - y1), edge)

# ---- cheap smooth noise -------------------------------------------------------------------------------------------

_N = np.random.default_rng(7).random((64, 64, 64)).astype(np.float32)
def noise(P, scale):
    """-1..1, blobs about 1/scale metres across."""
    q = (P * scale) % 64
    return map_coordinates(_N, q.T, order=1, mode='grid-wrap') * 2 - 1

def fbm(P, scale, n=3):
    return sum(noise(P + 7.3 * i, scale * 2 ** i) * 0.5 ** i for i in range(n)) / (2 - 0.5 ** (n - 1))

# ---- the skeleton --------------------------------------------------------------------------------------------------

HUMAN = [
    ('root', None, 0, 0, 0), ('hips', 'root', 0, 0.95, 0), ('spine', 'hips', 0, 1.12, 0), ('chest', 'spine', 0, 1.32, 0), ('neck', 'chest', 0, 1.46, 0), ('head', 'neck', 0, 1.53, 0.01),
    ('shoulderR', 'chest', -0.19, 1.42, 0), ('elbowR', 'shoulderR', -0.22, 1.14, 0), ('wristR', 'elbowR', -0.23, 0.88, 0.02),
    ('shoulderL', 'chest', 0.19, 1.42, 0), ('elbowL', 'shoulderL', 0.22, 1.14, 0), ('wristL', 'elbowL', 0.23, 0.88, 0.02),
    ('hipR', 'hips', -0.1, 0.92, 0), ('kneeR', 'hipR', -0.1, 0.5, 0.01), ('ankleR', 'kneeR', -0.1, 0.08, -0.02),
    ('hipL', 'hips', 0.1, 0.92, 0), ('kneeL', 'hipL', 0.1, 0.5, 0.01), ('ankleL', 'kneeL', 0.1, 0.08, -0.02),
]

class Skeleton:
    """The game's joints, moved to fit this person: `move` {name: (x, y, z)} for the left side and the middle."""
    def __init__(self, move={}):
        self.names = [j[0] for j in HUMAN]; self.parent = {j[0]: j[1] for j in HUMAN}
        self.rest = {j[0]: np.array(j[2:], float) for j in HUMAN}
        for n, p in move.items():
            self.rest[n] = np.array(p, float)
            if n.endswith('L'): self.rest[n[:-1] + 'R'] = np.array([-p[0], p[1], p[2]], float)
        # As sculpted: the arms swung out from the shoulders.
        self.at = {n: p.copy() for n, p in self.rest.items()}
        for s, sign in (('L', 1), ('R', -1)):
            R, S = rot(0, 0, sign * ARM_OUT), self.rest['shoulder' + s]
            for n in ('elbow', 'wrist'): self.at[n + s] = S + R @ (self.rest[n + s] - S)
    def __getitem__(self, n): return self.at[n]
    def i(self, n): return self.names.index(n)

# ---- skin weights --------------------------------------------------------------------------------------------------

class Weights:
    def __init__(self, sk, n):
        self.sk = sk; self.W = np.zeros((n, len(sk.names)))
    def all(self, name, w=1.0):
        self.W[:, self.sk.i(name)] = w; return self
    def give(self, name, k):
        """`name` takes the share k (0..1) of every vertex from what's there already."""
        self.W *= (1 - k)[:, None]; self.W[:, self.sk.i(name)] += k; return self

def trunk_weights(P, sk, legs=None, lift=None):
    """The hips up to the head by height; the arms along themselves; legs: (y from, y to, most) for a coat or a skirt;
    lift(y): the height on the usual adult's trunk, for someone built differently."""
    w = Weights(sk, len(P)).all('hips'); y = lift(P[:, 1]) if lift else P[:, 1]
    w.give('spine', step(1.0, 1.14, y)).give('chest', step(1.16, 1.3, y)).give('neck', step(1.43, 1.49, y))
    if legs:
        k = step(legs[0], legs[1], P[:, 1]) * legs[2]
        side = step(-0.045, 0.045, P[:, 0])
        w.give('hipL', k * side); w.give('hipR', k * (1 - side) / np.maximum(1 - k * side, 1e-6))
    return arms_weights(w, P, sk)

def arms_weights(w, P, sk):
    for s in 'LR':
        S, E, H = sk['shoulder' + s], sk['elbow' + s], sk['wrist' + s]
        d = E - S; L = np.linalg.norm(d); d /= L
        q = P - S; t = q @ d; off = np.linalg.norm(q - t[:, None] * d, axis=1)
        side = 1 if s == 'L' else -1
        near = step(0.135, 0.085, off) * (P[:, 0] * side > 0)
        near = np.where(t > 0.13, (P[:, 0] * side > 0) * (off < 0.16), near)
        w.give('shoulder' + s, step(-0.05, 0.075, t) * near)
        e = H - E; e = e / np.linalg.norm(e); u = (P - E) @ e
        w.give('elbow' + s, step(-0.045, 0.045, u) * (near > 0.2))
        w.give('wrist' + s, step(-0.012, 0.02, (P - H) @ e) * (near > 0.2))
    return w

def leg_weights(P, sk):
    w = Weights(sk, len(P)).all('hips'); y = P[:, 1]
    for s in 'LR':
        on = (P[:, 0] > 0) if s == 'L' else (P[:, 0] <= 0)
        w.give('hip' + s, step(sk['hip' + s][1] + 0.05, sk['hip' + s][1] - 0.07, y) * on)
        w.give('knee' + s, step(sk['knee' + s][1] + 0.05, sk['knee' + s][1] - 0.05, y) * on)
        w.give('ankle' + s, step(sk['ankle' + s][1] + 0.03, sk['ankle' + s][1] - 0.0, y) * on)
    return w

# ---- pieces: a shape, how finely it's cut, its colours and its bones --------------------------------------------------

class Piece:
    """sdf(P) -> metres; lo, hi: its box; cell: the cut's size; tris: how many to keep; paint(P, N) -> sRGB 0..1;
    weights(P) -> Weights; density: texels per metre against the others'."""
    def __init__(self, name, sdf, lo, hi, cell, tris, paint, weights, density=1.0, ao=0.75):
        self.__dict__.update(ao=ao, name=name, sdf=sdf, lo=np.array(lo, float), hi=np.array(hi, float), cell=cell, tris=tris, paint=paint, weights=weights, density=density)

    def normals(self, P, h=0.0012):
        out = np.empty_like(P)
        for i in range(3):
            e = np.zeros(3); e[i] = h
            out[:, i] = self.sdf(P + e) - self.sdf(P - e)
        return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)

    def cut(self):
        ax = [np.arange(self.lo[i], self.hi[i] + self.cell, self.cell) for i in range(3)]
        shape = tuple(len(a) for a in ax); V = np.empty(shape, np.float32)
        yz = np.stack(np.meshgrid(ax[1], ax[2], indexing='ij'), -1).reshape(-1, 2)
        slab = max(1, int(400000 / len(yz)))
        for i in range(0, shape[0], slab):
            xs = ax[0][i:i + slab]
            P = np.column_stack([np.repeat(xs, len(yz)), np.tile(yz, (len(xs), 1))])
            V[i:i + slab] = self.sdf(P).reshape(len(xs), shape[1], shape[2])
        v, f, _, _ = marching_cubes(V, 0.0, spacing=(self.cell,) * 3)
        v = v + self.lo
        # (skimage winds these outward for a field that grows outward, once flipped.)
        f = f[:, ::-1]
        if len(f) > self.tris:
            v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=self.tris, agg=4)
        v = np.asarray(v, float); f = np.asarray(f, int)
        # Outward?
        a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
        n = np.cross(b - a, c - a); m = (a + b + c) / 3
        if (n * self.normals(m)).sum() < 0: f = f[:, ::-1]
        self.v, self.f = v, f
        return self

# ---- unwrapping, painting, saving --------------------------------------------------------------------------------------

def unwrap(pieces, size, pad=3):
    atlas = xatlas.Atlas()
    for p in pieces:
        co = xatlas.ChartOptions(); 
        atlas.add_mesh((p.v * p.density).astype(np.float32), p.f.astype(np.uint32), p.normals(p.v).astype(np.float32))
    co = xatlas.ChartOptions(); co.max_iterations = 4; co.max_cost = 3.0; co.normal_deviation_weight = 1.2
    po = xatlas.PackOptions(); po.resolution = size; po.padding = pad; po.bilinear = True; po.rotate_charts = True; po.bruteForce = False
    # Find the texel density that fills one page.
    area = sum(0.5 * np.linalg.norm(np.cross(p.v[p.f[:, 1]] - p.v[p.f[:, 0]], p.v[p.f[:, 2]] - p.v[p.f[:, 0]]), axis=1).sum() * p.density ** 2 for p in pieces)
    k = math.sqrt(size * size * 0.8 / area)
    for _ in range(12):
        po.texels_per_unit = k
        atlas.generate(co, po)
        if atlas.atlas_count == 1 and atlas.width <= size and atlas.height <= size: break
        k *= 0.94
    fill = sum(1 for _ in [0]) and atlas.utilization
    W, H = atlas.width, atlas.height
    for i, p in enumerate(pieces):
        vmap, idx, uv = atlas[i]
        p.uv = uv * [W / size, H / size]; p.vmap = vmap; p.idx = idx.astype(int)
    print('unwrapped: %d x %d, %.0f texels a metre, charts %d, filled %.0f%%' % (W, H, k, atlas.chart_count, 100 * (atlas.utilization if np.isscalar(atlas.utilization) else atlas.utilization[0]) * W * H / size / size))

def raster(pieces, size):
    """Which piece, and where on it, each texel is: owner (H x W, -1 none), P (H x W x 3)."""
    owner = np.full((size, size), -1, int); pos = np.zeros((size, size, 3))
    for k, p in enumerate(pieces):
        V = p.v[p.vmap]; uv = p.uv * size
        for t in p.idx:
            a, b, c = uv[t]
            x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int)
            x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1)
            X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(den) < 1e-9: continue
            w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den
            w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den
            w2 = 1 - w0 - w1
            m = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
            if not m.any(): continue
            Q = w0[m][:, None] * V[t[0]] + w1[m][:, None] * V[t[1]] + w2[m][:, None] * V[t[2]]
            yy, xx = Y[m].astype(int), X[m].astype(int)
            owner[yy, xx] = k; pos[yy, xx] = Q
    return owner, pos

def occlusion(P, N, world, reach=(0.006, 0.014, 0.03, 0.06, 0.1)):
    """How shut in each point is (0 open .. 1), from the whole figure's shape."""
    o = np.zeros(len(P)); w = 1.0; tot = 0
    for r in reach:
        o += w * np.clip((r - world(P + N * r)) / r, 0, 1); tot += w; w *= 0.8
    return o / tot

def paint(pieces, size, world, forked):
    owner, pos = raster(pieces, size)
    img = np.zeros((size, size, 3)); 
    # In shares of about the same size, each worked out on its own core.
    jobs = [(k, w) for k in range(len(pieces)) for w in np.array_split(np.flatnonzero(owner.ravel() == k), max(1, int((owner == k).sum() / 40000)))]
    def share(i):
        k, w = jobs[i]; p = pieces[k]; P = pos.reshape(-1, 3)[w]
        # Onto the true surface (the mesh is coarser), then its colour and shading.
        N = p.normals(P)
        for _ in range(2): P = P - N * np.clip(p.sdf(P), -0.004, 0.004)[:, None]
        N = p.normals(P)
        c = p.paint(P, N)
        shut = p.ao * occlusion(P, N, world)[:, None]
        if p.name.startswith(('head', 'hand')): shut = shut * [0.7, 0.98, 1.05]  # skin shades to red, not to grey
        return np.clip(c * (1 - shut), 0, 1)
    flat = img.reshape(-1, 3)
    for (k, w), c in zip(jobs, forked(share, len(jobs))): flat[w] = c
    # Spread the colours out past the charts' edges, so no seam shows.
    _, (iy, ix) = distance_transform_edt(owner < 0, return_indices=True)
    img = img[iy, ix]
    return img, owner

def save(path, sk, pieces, img, info=None, quality=88):
    """<path>.bin: a JSON header, then the arrays; <path>.webp: its picture."""
    P, N, U, J, W, I = [], [], [], [], [], []; base = 0; parts = {}
    for p in pieces:
        v = p.v[p.vmap]; n = p.normals(v); w = p.weights(v).W
        top = np.argsort(-w, axis=1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw /= tw.sum(1, keepdims=True)
        q = np.floor(tw * 255 + 0.5).astype(int); q[:, 0] += 255 - q.sum(1)
        P.append(v); N.append(n); U.append(p.uv); J.append(np.where(q > 0, top, 0)); W.append(q); I.append(p.idx + base)
        parts[p.name] = [int(sum(len(i) for i in I[:-1])) * 3, len(p.idx) * 3]
        base += len(v)
    P, N, U, J, W, I = (np.concatenate(a) for a in (P, N, U, J, W, I))
    assert len(P) < 65536
    head = {'version': 1, 'vertices': len(P), 'indices': len(I) * 3, 'parts': parts, 'box': [P.min(0).tolist(), P.max(0).tolist()],
            'joints': [[n, sk.parent[n], *np.round(sk.rest[n], 5).tolist()] for n in sk.names], 'sculpted': {n: np.round(sk.at[n], 5).tolist() for n in sk.names}, 'armOut': ARM_OUT, **(info or {})}
    lo, hi = P.min(0), P.max(0)
    blobs = [np.round((P - lo) / (hi - lo) * 65535).astype('<u2').tobytes(), np.round(np.clip(N, -1, 1) * 127).astype('i1').tobytes(), np.round(np.clip(U, 0, 1) * 65535).astype('<u2').tobytes(), J.astype('u1').tobytes(), W.astype('u1').tobytes(), I.astype('<u2').tobytes()]
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    with open(path + '.bin', 'wb') as f:
        f.write(struct.pack('<4sI', b'WHP1', len(h))); f.write(h)
        for b in blobs: f.write(b + b'\0' * (-len(b) % 4))
    import os
    if img is None: print('%s: %d triangles, %d vertices, %d KB, no picture' % (path, len(I), len(P), os.path.getsize(path + '.bin') / 1024)); return  # (the witch: she's a shadow)
    Image.fromarray((img * 255 + 0.5).astype('u1')).save(path + '.webp', quality=quality, method=6)
    print('%s: %d triangles, %d vertices, %d KB + %d KB' % (path, len(I), len(P), os.path.getsize(path + '.bin') / 1024, os.path.getsize(path + '.webp') / 1024))
