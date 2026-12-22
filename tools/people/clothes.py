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
    def __init__(self, sk, seat, leg, hem, colour, x=0.086, waist=0.985, stack=0.004, denim=None, bum=0.05, crease=False):
        self.__dict__.update(sk=sk, seat=seat, leg=leg, hem=hem, colour=np.array(colour), x=x, waist=waist, stack=stack, denim=denim, bum=bum, crease=crease)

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
        if self.crease: light += line(a * r, 0.0016) * leg * 0.45 * step(0.0, 0.03, z); dark += line(np.abs(a * r) - 0.0045, 0.003) * leg * 0.12 * step(0.0, 0.03, z)  # pressed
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

# ---- a suit ----------------------------------------------------------------------------------------------------------------

LAPEL = [(0.004, 1.128), (0.03, 1.2), (0.072, 1.318), (0.092, 1.362), (0.07, 1.372), (0.078, 1.392), (0.066, 1.43), (0.05, 1.46), (0.03, 1.4), (0.012, 1.25)]
class Suit:
    """A two-button jacket (notched lapels, flapped pockets, padded shoulders), the shirt and tie in its opening, the
    shirt's cuffs. half, front, back, mid: its trunk (kit.loft); deep: how low it opens; hem; arm: the sleeve's radii."""
    def __init__(self, sk, half, front, back, mid, colour, shirt, tie, hem=0.79, deep=1.13, arm=(0.056, 0.0655, 0.061, 0.055, 0.0495, 0.042), sheen=0.0):
        self.__dict__.update(sk=sk, half=half, front=front, back=back, mid=mid, colour=np.array(colour), shirt=np.array(shirt), tie=np.array(tie), hem=hem, deep=deep, arm=arm)

    def trunk(self, P):
        y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2])
        pull = np.exp(-((y - self.deep) / 0.06) ** 2) * step(0.02, 0.08, P[:, 2]) * np.sin(y * 105 + np.abs(P[:, 0]) * 55) * 0.0013  # from the button
        hang = np.sin(a * 6 + 0.8) * 0.0022 * step(1.0, 0.82, y)
        return loft(P, self.half, self.front, self.back, self.hem, 1.52, self.mid) - pull - hang - 0.0012 * fbm(P * [1, 0.5, 1], 12)

    def sleeve(self, P, s):
        S, E, W = self.sk['shoulder' + s], self.sk['elbow' + s], self.sk['wrist' + s]; r = self.arm; g = 1 if s == 'L' else -1
        top = S + [-0.03 * g, -0.02, 0]; F = W - (W - E) * 0.03
        d = chain(P, [top, S + (E - S) * 0.22, S + (E - S) * 0.6, E, E + (W - E) * 0.55, F], r, 0.024); ax = (W - S) / np.linalg.norm(W - S); t = (P - S) @ ax; q = P - S - t[:, None] * ax
        a = np.arctan2(q @ np.cross(ax, [0, 0, 1]), q[:, 2]); L = np.linalg.norm(E - S)
        d = d - np.exp(-((t - L) / 0.05) ** 2) * np.sin(t * 140 + np.cos(a) * 2.2) * 0.002 - np.exp(-((t - 0.07) / 0.05) ** 2) * np.sin(a * 5 + 1) * 0.0012 - 0.0012 * fbm(P, 16)
        return smax(d, (P - F) @ ax, 0.003)

    def vee(self, P):
        """How far outside its opening, seen from the front (- in it)."""
        y = P[:, 1]; w = np.interp(y, [self.deep, self.deep + 0.05, 1.3, 1.42, 1.5], [0.0, 0.0085, 0.04, 0.052, 0.054]); return np.where(y > self.deep, np.abs(P[:, 0]) - w, 1.0)

    def cut(self, P):
        y = P[:, 1]; w = np.interp(self.deep - 0.115 - y, [0, 0.03, 0.1, 0.16, 0.22], [0, 0.002, 0.012, 0.03, 0.06]); return np.where(y < self.deep - 0.115, np.abs(P[:, 0] - 0.006) - w, 1.0)

    def sdf(self, P):
        d = self.trunk(P); z = P[:, 2]; y = P[:, 1]
        for s in 'LR': d = smin(d, self.sleeve(P, s), 0.03)
        lap = polygon(np.column_stack([np.abs(P[:, 0]), y]), LAPEL); d = d - 0.0042 * step(0.0008, -0.0022, lap) * (z > 0.0)
        d = d - 0.0026 * step(0.002, 0.006, P[:, 0] - 0.0) * step(0.05, 0.08, z) * step(self.deep - 0.16, self.deep - 0.1, y) * (y < self.deep + 0.01)  # his left side over his right
        pk = np.maximum(np.abs(np.abs(P[:, 0]) - 0.112) - 0.052, np.abs(y - 0.985 - 0.06 * (0.112 - np.abs(P[:, 0]))) - 0.02); d = d - 0.0022 * step(0.0006, -0.001, pk) * (z > 0.01)
        rim = (P - [0, 1.47, -0.022]) @ rot(0.42, 0, 0); d = smax(d, rim[:, 1], 0.003)  # its collar, higher at the back
        d = smax(d, -np.maximum(self.vee(P), 0.0 - z), 0.0022)
        return smax(d, -np.maximum(self.cut(P), 0.05 - z), 0.003)

    KNOT = [(0.0, 1.462), (0.0185, 1.46), (0.0155, 1.44), (0.0105, 1.42), (0.0, 1.417)]
    POINT = [(0.004, 1.459), (0.012, 1.474), (0.05, 1.49), (0.064, 1.46), (0.043, 1.404)]
    def tied(self, P):
        q = np.column_stack([np.abs(P[:, 0]), P[:, 1]]); return polygon(q, self.KNOT), polygon(q, [(0, 1.42), (0.0105, 1.42), (0.0225, 1.25), (0.028, 1.08), (0, 1.08)]), polygon(q, self.POINT)

    def front_sdf(self, P):
        y, z = P[:, 1], P[:, 2]; m = self.mid(y); a = np.maximum(self.half(y) - 0.011, 0.02)
        d = loft(P, lambda t: self.half(t) - 0.011, lambda t: self.front(t) - 0.0085, lambda t: self.back(t) - 0.011, 1.07, 1.475, self.mid, edge=0.004)
        d = smax(d, np.maximum(np.abs(P[:, 0]) - np.interp(y, [1.35, 1.405], [0.078, 0.059]), 0.0 - z), 0.003)
        knot, blade, point = self.tied(P)
        band = tube_band(P, [0, 1.474, -0.021], 0.0605, 0.0635, 0.0185, tilt=-0.4, thick=0.003); band = smax(band, 0.008 - np.abs(P[:, 0]) - (0.03 - z) * 0 - np.where(z > 0, 0, 1), 0.002)
        d = d - (z > 0) * (0.0045 * step(0.001, -0.003, point)); d = np.minimum(d, band)
        return d - (z > 0) * np.maximum(0.0095 * step(0.0008, -0.0055, knot), 0.0055 * step(0.0006, -0.004, blade))

    def cuffs(self, P):
        d = np.full(len(P), 1.0)
        for s in 'LR':
            E, W = self.sk['elbow' + s], self.sk['wrist' + s]; e = (W - E) / np.linalg.norm(W - E); t = (P - W) @ e; r = np.linalg.norm(P - W - t[:, None] * e, axis=1); d = np.minimum(d, smax(np.abs(r - 0.0325) - 0.0022, np.abs(t + 0.008) - 0.016, 0.002))
        return d

    def cloth(self, P, N, sleeve=0.0):
        h = lambda Q: 0.0022 * fbm(Q * [1, 0.4, 1], 20) + 0.0005 * fbm(Q + 3, 70, 2)
        return self.colour * (1 + 0.09 * fbm(P, 9) + 0.05 * noise(P, 380) + 0.04 * noise(P * [1, 4, 1], 300))[:, None] * relief(P, N, h, 24)[:, None]

    def paint(self, P, N):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; c = self.cloth(P, N); line = lambda d, w: np.exp(-(d / w) ** 2); on = np.abs(x) < self.half(y) + 0.008; F = on & (z > 0.02)
        lap = polygon(np.column_stack([np.abs(x), y]), LAPEL); dark = np.zeros(len(P)); light = np.zeros(len(P))
        dark += F * line(lap - 0.0012, 0.0022) * 0.7; light += F * line(lap + 0.0022, 0.0018) * 0.5 + F * step(0, -0.003, lap) * 0.14
        dark += F * (np.abs(x) > 0.045) * line((y - 1.366) - (np.abs(x) - 0.07) * -0.4, 0.0016) * step(0.0, -0.002, lap) * 0.65  # where the collar meets the lapel
        dark += F * (y < self.deep + 0.005) * line(x - 0.003, 0.0022) * 0.7
        pk = np.maximum(np.abs(np.abs(x) - 0.112) - 0.052, np.abs(y - 0.985 - 0.06 * (0.112 - np.abs(x))) - 0.02); dark += F * line(pk - 0.0008, 0.002) * 0.55; light += F * line(pk + 0.0025, 0.0018) * 0.22
        br = np.maximum(np.abs(x - 0.105) - 0.044, np.abs(y - 1.292 - (x - 0.105) * 0.1) - 0.0085); dark += F * line(br, 0.0016) * 0.55; light += F * line(br + 0.003, 0.0018) * 0.18
        dark += F * (y < 1.33) * line(np.abs(x) - 0.098 + (y - 1.1) * 0.06, 0.0013) * 0.28  # the darts
        B = on & (z < -0.02); dark += B * line(x, 0.0014) * 0.35 + B * (y < 0.96) * line(x - 0.002, 0.002) * 0.6; dark += on * line(y - self.hem - 0.012, 0.0012) * 0.2
        c = c * np.clip(1 - dark + light, 0.15, 1.7)[:, None]
        for by in (self.deep - 0.012, self.deep - 0.112): c = button(c, P, F, 0.0125, by, 0.0088, self.colour * 0.75 + 0.02)
        for s in 'LR':
            W, E = self.sk['wrist' + s], self.sk['elbow' + s]; e = (W - E) / np.linalg.norm(W - E); t = (P - W) @ e; o = P - W - t[:, None] * e
            for i in range(3): k = np.exp(-(((t + 0.03 + 0.017 * i) / 0.0052) ** 2 + ((o[:, 1] - 0.018) / 0.0052) ** 2) ** 2) * (o[:, 2] < -0.02) * (np.linalg.norm(o, axis=1) < 0.07); c = c * (1 - 0.5 * k)[:, None] + k[:, None] * 0.018
        return np.clip(c * (1 - 0.75 * step(-0.7, -0.95, N[:, 1]) * (y < self.hem + 0.01))[:, None], 0, 1)

    def front_paint(self, P, N):
        knot, blade, point = self.tied(P); y, x = P[:, 1], P[:, 0]; line = lambda d, w: np.exp(-(d / w) ** 2); F = P[:, 2] > 0
        c = self.shirt * (1 + 0.03 * noise(P, 500) + 0.05 * fbm(P, 20))[:, None]; dark = line(point - 0.0008, 0.0016) * 0.4 * F * (y < 1.485) + 0.07 * line(np.abs(x) - 0.0145, 0.0012) * F + 0.1 * line(point + 0.004, 0.0009) * F
        c = c * (1 - dark)[:, None]; tie = F & ((knot < 0.0006) | (blade < 0.0004)); weave = 1 + 0.12 * np.cos((x + y) * 1900) + 0.1 * fbm(P, 40)
        t = self.tie * (weave * (1 - 0.5 * line(knot, 0.0014)) * (1 + 0.8 * np.exp(-((np.abs(x) - 0.008) / 0.005) ** 2) * (blade < 0)))[:, None]
        return np.where(tie[:, None], t, c * (1 - 0.35 * line(np.minimum(knot, blade), 0.0022) * F)[:, None])

    def pieces(self, legs=(0.94, 0.8, 0.6)):
        sk = self.sk
        def front(P): return Weights(sk, len(P)).all('spine').give('chest', step(1.16, 1.3, P[:, 1])).give('neck', step(1.45, 1.5, P[:, 1]) * 0.45)
        def wrists(P):
            w = Weights(sk, len(P)).all('elbowR'); return w.give('elbowL', (P[:, 0] > 0) * 1.0)
        def jacket(P):
            w = trunk_weights(P, sk, legs); i = sk.i('neck'); k = w.W[:, i] * 0.55; w.W[:, i] -= k; w.W[:, sk.i('chest')] += k; return w
        return [Piece('jacket', self.sdf, [-0.64, self.hem - 0.02, -0.19], [0.64, 1.53, 0.2], 0.0038, 4300, self.paint, jacket, 1.05),
                Piece('shirt', self.front_sdf, [-0.085, 1.06, -0.11], [0.085, 1.515, 0.16], 0.0021, 1100, self.front_paint, front, 1.5, ao=0.5),
                Piece('cuffs', self.cuffs, [-0.66, 0.9, -0.05], [0.66, 1.42, 0.08], 0.0022, 260, lambda P, N: self.shirt * (1 + 0.03 * noise(P, 400))[:, None], wrists, 1.0, ao=0.4)]
