"""Clothes the children share: a knitted jumper with ribbed bands, and trousers (jeans or plain)."""
import numpy as np
from kit import *
from parts import *

TAU = 2 * np.pi

class Jumper:
    """half, front, back, mid: its trunk (kit.loft); hem: its bottom edge; neck: (y, z, r): the crew neck's ring;
    arm: the sleeve's radii from the shoulder to the cuff; baggy: how much it blouses over its bands (metres)."""
    def __init__(self, sk, half, front, back, mid, hem, neck, arm, colour, baggy=0.008, tilt=-0.3, long=0.0, inset=-0.034, ribs=0.0078):
        self.__dict__.update(sk=sk, half=half, front=front, back=back, mid=mid, hem=hem, neck=neck, arm=arm, colour=np.array(colour), baggy=baggy, tilt=tilt, long=long, inset=inset, ribs=ribs)

    def folds(self, P):
        y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2]); up = y - self.hem
        roll = np.exp(-((up - 0.072) / 0.034) ** 2) * (1 + 0.45 * np.sin(a * 5 + 1.2) + 0.3 * np.sin(a * 11 + 0.4))
        slump = np.exp(-((up - 0.13) / 0.07) ** 2) * np.sin(up * 95 + 2.4 * np.sin(a * 2 + 0.7) + a * 1.5) * 0.0026
        pull = step(0.12, 0.3, up) * np.sin(a * 6 + up * 16 * np.sign(P[:, 0]) + 0.8) * 0.0016
        return self.baggy * roll - 0.004 * step(0.05, 0.036, up) + slump + pull + 0.0022 * fbm(P * [1, 0.7, 1], 14)

    def trunk(self, P):
        return loft(P, self.half, self.front, self.back, self.hem, 1.5, self.mid) - self.folds(P)

    def frame(self, P, s):
        S, E, W = self.sk['shoulder' + s], self.sk['elbow' + s], self.sk['wrist' + s]; L = np.linalg.norm(W - S); ax = (W - S) / L
        t = (P - S) @ ax; r = P - S - t[:, None] * ax; return S, E, W, L, ax, t, np.arctan2(r @ np.cross(ax, [0, 0, 1]), r[:, 2])

    def sleeve(self, P, s):
        S, E, W, L, ax, t, a = self.frame(P, s); r = self.arm; end = L + self.long
        top = S + [self.inset * (1 if s == 'L' else -1), -0.024, 0]; F = W + ax * (self.long + 0.01)
        d = chain(P, [top, S + (E - S) * 0.25, S + (E - S) * 0.6, E, E + (W - E) * 0.5, F - ax * 0.05, F], [r[0], r[1], r[2], r[3], r[4], r[5], r[6]], 0.022)
        cuff = end - t
        roll = np.exp(-((cuff - 0.066) / 0.026) ** 2) * (0.6 + 0.4 * np.sin(a * 3 + 1)) * self.baggy * 0.75 - 0.0025 * step(0.045, 0.034, cuff)
        elbow = np.exp(-((t - np.linalg.norm(E - S)) / 0.05) ** 2) * np.sin(t * 150 + np.cos(a) * 2.4) * 0.0028
        bunch = np.exp(-((cuff - 0.11) / 0.045) ** 2) * np.sin(t * 165 + a * 1.4) * 0.0021
        d = d - roll - elbow - bunch - 0.002 * fbm(P, 18)
        return smax(d, t - end, 0.006)

    def rim(self, P):
        y, z, r = self.neck; return (P - [0, y, z]) @ rot(-self.tilt, 0, 0)

    def sdf(self, P):
        d = self.trunk(P)
        for s in 'LR': d = smin(d, self.sleeve(P, s), 0.05)
        return smax(d, self.rim(P)[:, 1], 0.005)

    def collar(self, P):
        y, z, r = self.neck; q = self.rim(P); k = np.hypot(q[:, 0], q[:, 2] * 1.0)
        a = np.arctan2(q[:, 0], q[:, 2])
        return np.hypot((k - r) * 1.0, np.maximum(np.abs(q[:, 1] + 0.001) - 0.0075, 0)) - 0.0062 + 0.0006 * np.cos(a * 44)

    def paint(self, P, N, collar=False):
        y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2]); up = y - self.hem
        u = a * 0.16; v = y; band = step(0.043, 0.036, up); arm = np.zeros(len(P), bool); on = self.trunk(P)
        for s in 'LR':
            S, E, W, L, ax, t, b = self.frame(P, s); m = (self.sleeve(P, s) < on - 0.004) & (P[:, 0] * (1 if s == 'L' else -1) > 0)
            arm |= m; u = np.where(m, b * 0.052, u); v = np.where(m, t, v); band = np.where(m, step(0.043, 0.036, L + self.long - t), band)
        if collar: q = self.rim(P); u = np.arctan2(q[:, 0], q[:, 2]) * 0.062; band = np.ones(len(P))
        # The knit: columns of stitches, each stitch a little V; the bands' ribs deeper.
        col = np.cos(TAU * u / self.ribs); sit = np.cos(TAU * (v / 0.0085 + np.abs(((u / self.ribs) % 1) - 0.5)))
        knit = (0.10 * col + 0.05 * sit) * (1 - band) + 0.24 * np.cos(TAU * u / (0.0085 if not collar else 0.0088)) * band
        wear = 0.09 * fbm(P, 8) + 0.05 * noise(P, 260) + 0.04 * noise(P * [1, 0.3, 1], 90)
        h = lambda Q: 0.0028 * fbm(Q * [1, 0.45, 1], 24) + 0.0008 * fbm(Q + 3, 70, 2)
        c = self.colour * (1 + knit + wear)[:, None] * relief(P, N, h, 26)[:, None]
        edge = np.exp(-((up - 0.041) / 0.0022) ** 2) * ~arm
        c = c * (1 - 0.22 * edge)[:, None]
        # Fuzz: wool's a little lighter where it turns away.
        return np.clip(c * (1 - 0.6 * step(-0.75, -0.95, N[:, 1]) * (up < 0.01))[:, None], 0, 1)

    def weights(self, legs, lift=None):
        return lambda P: trunk_weights(P, self.sk, legs, lift)

class Trousers:
    """seat: (half, front, back) curves of the hips; leg: radii from the hip to the hem; hem: its height; x: how far out
    the thighs start; stack: how much it bunches over the shoe (metres)."""
    def __init__(self, sk, seat, leg, hem, colour, x=0.086, waist=0.985, stack=0.004, denim=None, bum=0.05):
        self.__dict__.update(sk=sk, seat=seat, leg=leg, hem=hem, colour=np.array(colour), x=x, waist=waist, stack=stack, denim=denim, bum=bum)

    def limb(self, P, s):
        K, A = self.sk['knee' + s], self.sk['ankle' + s]; g = 1 if s == 'L' else -1; T = np.array([g * self.x, 0.9, 0.0]); r = self.leg
        B = np.array([A[0], self.hem - 0.012, A[2] + 0.014])
        d = chain(P, [T, T + (K - T) * 0.35, K + [0, 0, 0.002], K + (B - K) * 0.35 + [0, 0, -0.006], K + (B - K) * 0.7 + [0, 0, -0.002], B], r, 0.03)
        y = P[:, 1]; a = np.arctan2((P[:, 0] - A[0]) * g, P[:, 2])
        low = np.exp(-((y - self.hem - 0.055) / 0.05) ** 2) * np.sin((y - self.hem) * 120 + 1.7 * np.sin(a + 0.6) + 0.5 * g) * self.stack
        knee = np.exp(-((y - K[1] + 0.01) / 0.06) ** 2) * np.sin(y * 115 + 2.2 * np.cos(a)) * 0.0026 * step(0.6, -0.4, np.cos(a))
        long = np.sin(a * 3 + y * 9 + g) * 0.0016 * step(0.86, 0.7, y)
        return d - low - knee - long - 0.002 * fbm(P + g, 15)

    def sdf(self, P):
        half, front, back = self.seat; y = P[:, 1]
        hips = loft(P, half, front, back, 0.815, self.waist)
        for s in (-1, 1): hips = smin(hips, ell(P, [s * 0.062, 0.868, -self.bum], [0.066, 0.07, 0.062]), 0.03)
        L, R = self.limb(P, 'L'), self.limb(P, 'R')
        d = smin(hips, np.minimum(L, R), 0.028); d = np.where(np.abs(P[:, 0]) < 0.03, np.minimum(d, smin(L, R, 0.012)), d)
        crotch = np.exp(-((y - 0.845) / 0.045) ** 2) * step(0.03, 0.08, P[:, 2]) * np.sin(y * 170 + np.abs(P[:, 0]) * 70) * 0.0018
        return smax(d - crotch, self.hem - y, 0.004)

    def paint(self, P, N):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; g = np.where(x > 0, 1, -1); K = self.sk['kneeL']
        cx = np.interp(y, [0.08, 0.5, 0.9], [self.sk['ankleL'][0], K[0], self.x]); a = np.arctan2(np.abs(x) - cx, z)  # round the leg: 0 ahead, + outside
        h = lambda Q: 0.0028 * fbm(Q * [1, 0.5, 1], 22) + 0.0008 * fbm(Q + 3, 70, 2)
        c = self.colour * (1 + 0.08 * fbm(P, 10) + 0.05 * noise(P, 320))[:, None]
        line = lambda d, w: np.exp(-(d / w) ** 2)
        r = 0.065; dark = np.zeros(len(P)); light = np.zeros(len(P)); leg = y < 0.83
        if self.denim is not None:
            c = c * (1 + 0.07 * noise(P * [1, 1, 1] @ rot(0, 0, 0.7) * [1, 0.15, 1], 420))[:, None]  # the twill
            fade = np.clip(line(y - 0.7, 0.13) * 0.9 + line(y - K[1], 0.065) * 0.75 + line(y - 0.26, 0.1) * 0.25, 0, 1) * step(0.95, 0.15, np.abs(a)) * step(0.1, 0.5, N[:, 2])
            whisk = sum(line(y - 0.855 + 0.028 * i - np.abs(np.abs(x) - 0.03) * 0.25, 0.0035) for i in range(3)) * step(0.03, 0.05, z) * (np.abs(x) < 0.13); fade = np.clip(fade * (0.75 + 0.4 * fbm(P, 26)) + whisk * 0.25, 0, 1)
            c = c * (1 - fade[:, None] * 0.62) + self.denim * fade[:, None] * 0.62
            light += line(a * r - np.pi / 2 * r + 0.004, 0.0013) * leg * 0.14
        dark += line(a * r - np.pi / 2 * r, 0.0016) * leg * 0.45 + line(a * r + np.pi / 2 * r, 0.0014) * leg * 0.3  # the seams
        dark += line(y - self.hem - 0.017, 0.0013) * 0.35
        F = (z > 0.03) & (y > 0.8)
        dark += F * (y > 0.835) * line(x, 0.0016) * 0.5 + F * (y > 0.85) * line(x + 0.021 - np.maximum(0, 0.875 - y) * 0.5, 0.0012) * 0.25
        pk = np.abs(x) - 0.075 - 0.052 * step(0.935, 0.845, y); dark += F * (y > 0.845) * line(pk, 0.0017) * 0.45
        c = c * np.clip(1 - dark + light, 0.2, 1.4)[:, None] * relief(P, N, h, 27)[:, None]
        c = c * (1 - 0.22 * step(0.2, 0.05, y) * (0.6 + 0.6 * fbm(P, 28)))[:, None]  # muddied at the hems
        return np.clip(c * (1 - 0.7 * step(-0.75, -0.95, N[:, 1]) * (y < self.hem + 0.01))[:, None], 0, 1)

    def weights(self, P):
        sk = self.sk; w = Weights(sk, len(P)).all('hips'); x, y = P[:, 0], P[:, 1]
        side = step(-0.035, 0.035, x) * step(0.8, 0.84, y) + (x > 0) * (1 - step(0.8, 0.84, y)); k = step(0.975, 0.835, y)
        w.give('hipL', k * side); w.give('hipR', k * (1 - side) / np.maximum(1 - k * side, 1e-6))
        for s in 'LR':
            on = (x > 0) if s == 'L' else (x <= 0); Y = sk['knee' + s][1]
            w.give('knee' + s, step(Y + 0.055, Y - 0.055, y) * on)
        return w

class Placed:
    """A head is made at an adult's size, its chin at 1.482: this puts it (its hair and all) at `chin`, x `k`."""
    def __init__(self, k, chin): self.k = k; self.chin = chin
    def own(self, P): return (P - [0, self.chin, 0]) / self.k + [0, 1.482, 0]
    def out(self, q): return (np.asarray(q, float) - [0, 1.482, 0]) * self.k + [0, self.chin, 0]
    def sdf(self, f): return lambda P: f(self.own(P)) * self.k
    def paint(self, f): return lambda P, N: f(self.own(P), N)
    def weights(self, sk): return lambda P: head_weights(self.own(P), sk)
    def box(self, lo, hi): return self.out(lo), self.out(hi)

def strands(pts):
    """Locks of hair: each [(x, y, z), ...] with its radii, curved through its points."""
    from scipy.interpolate import CubicSpline
    curved = []
    for q, r in pts:
        t, u = np.linspace(0, 1, len(q)), np.linspace(0, 1, 9); curved.append((CubicSpline(t, np.asarray(q, float))(u), np.interp(u, t, r)))
    def f(P):
        d = np.full(len(P), 1.0)
        for q, r in curved:
            lo, hi = q.min(0) - 0.03, q.max(0) + 0.03; m = np.all((P > lo) & (P < hi), 1)
            if m.any(): d[m] = np.minimum(d[m], chain(P[m], q, r, 0.0))
        return d
    return f
