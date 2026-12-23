"""Parts the people share: hands, shoes, collars, buttons, and the shading of cloth."""
import os, time
import numpy as np
from kit import *

def srgb(h): return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255

def polygon(q, pts):
    """Metres from a flat outline (- inside)."""
    v = np.asarray(pts, float); d = np.full(len(q), 1e9); s = np.ones(len(q))
    for i in range(len(v)):
        a, b = v[i], v[i - 1]; e = b - a; w = q - a
        t = np.clip((w @ e) / (e @ e), 0, 1); d = np.minimum(d, ((w - t[:, None] * e) ** 2).sum(1))
        c1, c2, c3 = q[:, 1] >= a[1], q[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)

def tube_band(P, at, rx, rz, tall, tilt=0.0, thick=0.0035):
    """A standing band round the neck."""
    q = (P - at) @ rot(-tilt, 0, 0)
    k = np.hypot(q[:, 0] / rx, q[:, 2] / rz); r = (k - 1) * min(rx, rz)
    return smax(np.abs(r) - thick, np.abs(q[:, 1]) - tall, 0.004)

def relief(P, N, h, amount, eps=0.0022):
    """Folds too fine for the mesh, as light from above would show them: 1 is flat."""
    up = np.array([0.25, 1.0, 0.2]); up = up / np.linalg.norm(up)
    t = up - (N @ up)[:, None] * N; t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-6)
    return np.clip(1 - amount / 100 * (h(P + t * eps) - h(P - t * eps)) / (2 * eps) * 2.2, 0.55, 1.4)

def button(c, P, on, x, y, r, col):
    d = np.hypot(P[:, 0] - x, P[:, 1] - y); m = on & (d < r * 1.7)
    ring = step(r * 1.7, r * 1.0, d) * 0.5; c = np.where(m[:, None], c * (1 - ring)[:, None], c)
    k = (on & (d < r))[:, None]; lit = 1 + 0.7 * step(-r, r, (P[:, 1] - y) + (P[:, 0] - x) * 0.3) - 0.5 * np.exp(-((d - r * 0.72) / (r * 0.12)) ** 2)
    hole = sum(np.exp(-(np.hypot(P[:, 0] - x - i * r * 0.24, P[:, 1] - y - j * r * 0.24) / (r * 0.11)) ** 2) for i in (-1, 1) for j in (-1, 1))
    return np.where(k, col * (lit * (1 - 0.7 * np.clip(hole, 0, 1)))[:, None], c)

def head_weights(P, sk):
    w = Weights(sk, len(P)).all('chest'); y = P[:, 1]
    front = step(-0.02, 0.05, P[:, 2]) # the throat stays with the neck; the jaw goes with the head
    w.give('neck', step(1.40, 1.45, y)); w.give('head', step(1.475 + 0.02 * (1 - front), 1.515 + 0.03 * (1 - front), y + front * 0.02)); return w

class Hand:
    """A hand, relaxed, hanging: palm to the thigh, thumb ahead. `long`: wrist to the tip of the middle finger."""
    def __init__(self, sk, s, long, spread=1.0, curl=1.0):
        W, E = sk['wrist' + s], sk['elbow' + s]; self.s = 1 if s == 'L' else -1; self.k = long / 0.18
        d = (W - E) / np.linalg.norm(W - E)  # down the arm
        z = np.array([0, 0, 1.0]); z = z - (z @ d) * d; z /= np.linalg.norm(z); x = np.cross(z, d) * 1.0
        # x: the back of the hand, away from the body.
        if x[0] * self.s < 0: x = -x
        self.R = np.stack([x, -d, z], 1); self.at = W  # columns: out, up the arm, ahead
        # In its own frame: x out (the back), y up, z ahead (the thumb).
        f = []; self.f = f
        for z0, zt, y0, ln, r in ((0.030, 0.036, -0.088, 0.071, 0.0083), (0.0105, 0.012, -0.093, 0.079, 0.0086), (-0.0095, -0.011, -0.090, 0.073, 0.0082), (-0.0275, -0.034, -0.082, 0.058, 0.0072)):
            a = 0.16 * curl; p = np.array([0.001, y0, z0]); pts = [p + [0.002, 0.012, 0]]; seg = (0.46, 0.30, 0.24); dz = (zt - z0) * spread
            pts.append(p)
            for i, g in enumerate(seg):
                a += (0.16, 0.24, 0.18)[i] * curl; p = p + np.array([-math.sin(a) * ln * g, -math.cos(a) * ln * g, dz * g]); pts.append(p)
            f.append((pts, [r * 1.04, r * 1.05, r, r * 0.92, r * 0.8]))
        t = [np.array(q, float) for q in ((-0.004, -0.022, 0.022), (-0.012, -0.052, 0.043), (-0.018, -0.082, 0.053), (-0.021, -0.106, 0.055))]
        self.thumb = (t, [0.0145, 0.0115, 0.0095, 0.0078])
        c = [self.at + self.R @ (np.array(v) * self.k) for v in ((-0.07, 0.05, -0.06), (0.03, 0.05, 0.08), (-0.07, -0.19, -0.06), (0.03, -0.19, 0.08), (-0.07, 0.05, 0.08), (0.03, -0.19, -0.06), (0.03, 0.05, -0.06), (-0.07, -0.19, 0.08))]
        self.lo, self.hi = np.min(c, 0), np.max(c, 0)

    def own(self, P): return (P - self.at) @ self.R / self.k

    def sdf(self, P):
        q = self.own(P)
        palm = ell(q, [0, -0.052, 0.0015], [0.0165, 0.052, 0.041], None)
        palm = smax(palm, np.abs(q[:, 0]) - 0.0135, 0.008)
        palm = smin(palm, ell(q, [-0.008, -0.045, 0.024], [0.014, 0.032, 0.017]), 0.012)
        d = smin(palm, cap(q, [0, 0.035, 0], [0, -0.03, 0], 0.0235, 0.022), 0.022)
        d = smin(d, ell(q, [0, -0.0, 0], [0.019, 0.03, 0.0275]), 0.012)
        for pts, r in self.f: d = smin(d, chain(q, pts, r, 0.0), 0.0065)
        d = smin(d, chain(q, *self.thumb, 0.003), 0.010)
        return d * self.k

def hand_weights(hd, sk, s):
    """The hand with the wrist; the end of it up the sleeve stays with the forearm, so it can't bend out through the cuff."""
    return lambda P: Weights(sk, len(P)).all('wrist' + s).give('elbow' + s, step(0.002, 0.02, hd.own(P)[:, 1]))

def hand_colour(hd, skin, nail=(1.12, 1.0, 0.98)):
    def f(P, N):
        q = hd.own(P); c = np.broadcast_to(skin, P.shape) * (1 + 0.02 * fbm(P, 60) + 0.012 * noise(P, 700))[:, None]
        n = N @ hd.R; back = step(0.0, 0.7, n[:, 0])
        red = np.zeros(len(P)); nails = np.zeros(len(P)); lines = np.zeros(len(P))
        for pts, r in hd.f + [hd.thumb]:
            for i in range(1, len(pts) - 1): red += np.exp(-(np.linalg.norm(q - pts[i], axis=1) / 0.011) ** 2) * (0.9 if i == 1 else 0.6); lines += np.exp(-((q - pts[i]) @ (pts[i + 1] - pts[i - 1]) / np.linalg.norm(pts[i + 1] - pts[i - 1]) / 0.0009) ** 2) * (np.linalg.norm(q - pts[i], axis=1) < 0.012)
            e = pts[-1] - pts[-2]; e = e / np.linalg.norm(e); t = (q - pts[-1]) @ e; o = np.linalg.norm(q - pts[-1] - t[:, None] * e, axis=1); nails += step(-0.0085, -0.006, t) * step(0.0065, 0.004, t) * step(0.55, 0.8, n[:, 0])
        palmside = step(0.0, -0.7, n[:, 0])
        c = c * (1 - np.clip(red, 0, 1)[:, None] * back[:, None] * [0.02, 0.13, 0.14]) * (1 - 0.18 * np.clip(lines, 0, 1))[:, None] * (1 + palmside[:, None] * [0.03, -0.05, -0.05])
        return c * (1 - np.clip(nails, 0, 1)[:, None]) + c * np.array(nail) * np.clip(nails, 0, 1)[:, None]
    return f

def shoe(P, sk, s, long, wide, shaft=0.0, r=0.041):
    A = sk['ankle' + s]; x = 1 if s == 'L' else -1; h = A[2] - 0.062; t = h + long
    q = P.copy(); q[:, 0] = (q[:, 0] - A[0]) * x - np.clip((q[:, 2] - h) / long, 0, 1) * 0.012  # toes a little out
    z = (q[:, 2] - h) / long
    w = np.interp(z, [0, 0.12, 0.35, 0.68, 0.85, 1.0], [0.028, 0.034, 0.033, wide, wide * 0.92, 0.024])
    top = np.interp(z, [0, 0.15, 0.3, 0.5, 0.75, 0.9, 1.0], [0.085, 0.095, 0.095, 0.074, 0.05, 0.043, 0.034])
    foot = smax(smax(np.abs(q[:, 0]) - w, q[:, 1] - top, 0.028), np.maximum(h - q[:, 2], q[:, 2] - t), 0.026)
    foot = smax(foot, 0.012 - q[:, 1], 0.003)
    sole = smax(smax(np.abs(q[:, 0]) - w - 0.003, np.maximum(h - 0.003 - q[:, 2], q[:, 2] - t - 0.003), 0.022), np.abs(q[:, 1] - 0.0105) - 0.0105, 0.003)
    d = smin(foot, sole, 0.002)
    if shaft:
        leg = cap(P, [A[0], 0.06, A[2] - 0.0], [A[0], shaft, A[2] - 0.004], 0.044, r + 0.004); leg = smax(leg, P[:, 1] - shaft, 0.004); d = smin(d, leg, 0.022)
    return d

def shoe_colour(P, N, sk, col, sole, laces=None):
    y = P[:, 1]; s = np.where(P[:, 0] > 0, 1, -1); A = sk['ankleL']; x = P[:, 0] * s - A[0] - 0.006; z = P[:, 2]
    c = np.broadcast_to(col, P.shape) * (1 + 0.16 * fbm(P, 30) + 0.06 * noise(P, 400))[:, None]
    c = c * (1 + 0.28 * step(0.13, 0.17, z) * fbm(P + 9, 60))[:, None]  # scuffed toes
    if laces is not None:
        m = (N[:, 1] + N[:, 2] > 0.55) & (z > 0.02) & (z < 0.095) & (np.abs(x) < 0.021)
        w = np.abs(((z - y * 0.8) * 95 + np.abs(x) * 12) % 1 - 0.5); c = np.where((m & (w < 0.2))[:, None], laces * (1 + 0.1 * noise(P, 300))[:, None], c); c = np.where((m & (w >= 0.2))[:, None], c * 0.72, c)
    return np.where((y < 0.0215)[:, None], sole * (1 + 0.2 * noise(P, 150))[:, None], c)

_JOB = None
def _run(i): return _JOB(i)
def forked(job, n, order=None):
    import multiprocessing as mp
    global _JOB
    _JOB = job; order = order or list(range(n))
    with mp.get_context('fork').Pool(4) as pool: got = pool.map(_run, order, chunksize=1)
    out = [None] * n
    for i, g in zip(order, got): out[i] = g
    return out

def build(argv, name, sk, pieces, size=1024, info=None, head=None):
    t = time.time(); out = argv[1] if len(argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/people')
    os.makedirs(out, exist_ok=True)
    if os.environ.get('ONLY'): pieces = [p for p in pieces if p.name in os.environ['ONLY'].split(',')]  # (a quick look at some of them)
    # (A process each: the pieces' shapes are closures, so they're reached by forking, not sent.)
    for p, (v, f) in zip(pieces, forked(lambda i: (lambda q: (q.v, q.f))(pieces[i].cut()), len(pieces), order=sorted(range(len(pieces)), key=lambda i: -np.prod((pieces[i].hi - pieces[i].lo) / pieces[i].cell)))): p.v, p.f = v, f
    print('cut %.0fs' % (time.time() - t), {p.name: len(p.f) for p in pieces})
    unwrap(pieces, size)
    boxes = [(p, p.lo - 0.03, p.hi + 0.03) for p in pieces]
    def world(P):
        d = np.full(len(P), 0.1)
        for p, lo, hi in boxes:
            m = np.all((P > lo) & (P < hi), 1)
            if m.any(): d[m] = np.minimum(d[m], p.sdf(P[m]))
        return d
    img, owner = paint(pieces, size, world, forked); print('painted %.0fs' % (time.time() - t))
    save(os.path.join(out, name), sk, pieces, img, info)
    if head is not None: import lids; lids.write(os.path.join(out, name), head)
    print('%.0fs' % (time.time() - t))
