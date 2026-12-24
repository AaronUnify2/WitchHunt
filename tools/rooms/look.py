"""A look at the pieces before they go in a room: straight from their paint, no baking. sheet(path, things, cols, cell)."""
import math, sys
import numpy as np
from PIL import Image, ImageDraw
from kit import *

def shoot(thing, w=240, h=240, yaw=30, pitch=18, zoom=1.0, floor=True, fov=28, eye=None, to=None):
    parts = [p for p in thing.parts]; scene_v = [p.shape.v for p in parts]; scene_f = [p.shape.f for p in parts]; A = np.vstack(scene_v); lo, hi = A.min(0), A.max(0); mid = (lo + hi) / 2; rad = np.linalg.norm(hi - lo) / 2
    if floor and eye is None: g = Shape([[-9, lo[1], -9], [-9, lo[1], 9], [9, lo[1], 9], [9, lo[1], -9]], [[0, 1, 2], [0, 2, 3]], [[0, 1, 0]] * 4); parts = parts + [Part(g, lambda T: np.full((len(T.q), 3), 0.30), 1)]; scene_v.append(g.v); scene_f.append(g.f)
    rays = Rays(scene_v, scene_f); own = np.concatenate([np.full(len(f), k) for k, f in enumerate(scene_f)]); first = np.cumsum([0] + [len(f) for f in scene_f])
    a, b = math.radians(yaw), math.radians(pitch); fwd = -np.array([math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)])
    if eye is None: eye = mid - fwd * rad / math.sin(math.radians(fov / 2)) / zoom
    else: eye = np.array(eye, float); fwd = np.array(to, float) - eye; fwd /= np.linalg.norm(fwd)
    right = np.cross(fwd, [0, 1, 0]); right /= np.linalg.norm(right); up = np.cross(right, fwd); k = math.tan(math.radians(fov / 2)); X, Y = np.meshgrid((np.arange(w) + 0.5) / w * 2 - 1, 1 - (np.arange(h) + 0.5) / h * 2); d = (fwd + X[..., None] * k * w / h * right + Y[..., None] * k * up).reshape(-1, 3); d /= np.linalg.norm(d, axis=1, keepdims=True); o = np.broadcast_to(eye, d.shape)
    rays.far(o[:1], d[:1]); hit = rays.scene.run(o.astype(np.float32), d.astype(np.float32), query='INTERSECT'); far = rays.far(o, d); img = np.full((len(d), 3), 0.12)
    for k_, p in enumerate(parts):
        m = np.flatnonzero((hit >= first[k_]) & (hit < first[k_ + 1]) & (far < 1e30))
        if not len(m): continue
        s = p.shape; t = s.f[hit[m] - first[k_]]; P = o[m] + d[m] * far[m][:, None]; a_, b_, c_ = (s.v[t[:, i]] for i in range(3)); v0, v1, v2 = b_ - a_, c_ - a_, P - a_; d00, d01, d11, d20, d21 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1), (v2 * v0).sum(1), (v2 * v1).sum(1); den = np.maximum(d00 * d11 - d01 * d01, 1e-18); v = (d11 * d20 - d01 * d21) / den; w_ = (d00 * d21 - d01 * d20) / den; B = np.clip(np.stack([1 - v - w_, v, w_], 1), 0, 1)[:, :, None]
        mix = lambda x: (x[t] * B).sum(1); unit = lambda x: x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9); N = unit(mix(s.n)); T = Texels(q=mix(s.q), n=unit(mix(s.m)), p=P, w=N, seed=k_ * 7.31, edge=np.full(len(m), 9.0), res=300.0)
        if s.half is not None: T.edge = np.maximum(np.sort(s.half + 1e-6 - np.abs(T.q - s.mid), axis=1)[:, 1], 0)
        col = np.clip(np.broadcast_to(p.paint(T), (len(m), 3)), 0, 1)
        if not p.glow: col = (col * (1 - 0.86 * rays.shut(P, N, 1.1, 16, 1)[:, None])) ** 2.2; l = np.array([0.5, 0.75, 0.45]); l /= np.linalg.norm(l); L = np.where((N * d[m]).sum(1) > 0, 0.15, 0.32 + 0.9 * np.clip(N @ l, 0, 1)); col = np.clip(col * L[:, None] * 1.9, 0, 1) ** (1 / 2.2)
        img[m] = col
    return Image.fromarray((img.reshape(h, w, 3) * 255).astype('u1'))

_THINGS = None
def _one(i): n, th, kw = _THINGS[i]; return n, shoot(th, **kw)
def sheet_(path, things, cols=6, cell=240):
    import multiprocessing as mp
    global _THINGS
    _THINGS = [(n, th if not isinstance(th, tuple) else th[0], dict(w=cell, h=cell, **(th[1] if isinstance(th, tuple) else {}))) for n, th in things]
    with mp.get_context('fork').Pool(4) as pool: got = pool.map(_one, range(len(_THINGS)), chunksize=1)
    im = Image.new('RGB', (cols * cell, -(-len(got) // cols) * cell)); dr = ImageDraw.Draw(im)
    for i, (n, g) in enumerate(got): im.paste(g, (i % cols * cell, i // cols * cell)); dr.text((i % cols * cell + 5, i // cols * cell + 4), n, fill=(255, 230, 90))
    im.save(path)
