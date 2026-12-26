"""What the worms wear (Dec 26; Aaron: "worms in people's clothing"): three lots of clothes with nobody in them, off the dead they
came by them from, earth all over them. worm1 a belted trench coat and a hat (the Unlit Room's); worm2 a brown suit; worm3 a
checked shirt, jeans and a cap. The worms themselves are drawn by the game (src/render/wormBody.js): a head, two hands, and
what shows at the hems. Small (about 3,300 triangles each): there can be a dozen of them at once.

    python worms.py [out] [worm1 worm2 worm3]"""
import sys
import numpy as np
from kit import *
from head import srgb
from parts import *
from clothes import *
from agents import sk
from campers import Coat, ripped

INSIDE = np.array([0.045, 0.030, 0.028])

def hollow(paint, y, r=0.085):
    """The dark inside its collar."""
    def f(P, N):
        c = paint(P, N); k = step(0.35, 0.75, N[:, 1]) * step(y - 0.02, y, P[:, 1]) * step(r + 0.012, r, np.hypot(P[:, 0], P[:, 2] + 0.02)); return c * (1 - k)[:, None] + INSIDE * k[:, None]
    return f

def earthy(paint, hem=None, soil=0.9): return ripped(paint, [], np.zeros(3), fade=0.22, soil=soil, hem=hem)

class Trench(Coat):
    """Below the knee, belted, its skirts parted at the front."""
    belt = 1.045
    def folds(self, P):
        y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2]); down = step(1.0, 0.55, y)
        return down * (0.013 * np.sin(a * 7 + 0.6) + 0.006 * np.sin(a * 13 + 2)) + np.exp(-((y - self.belt - 0.05) / 0.035) ** 2) * (0.006 + 0.004 * np.sin(a * 11)) + 0.0085 * step(0.026, 0.022, np.abs(y - self.belt)) + 0.004 * fbm(P * [1, 0.6, 1], 13)
    def trunk(self, P):
        w = np.interp(0.93 - P[:, 1], [0, 0.10, 0.45], [0, 0.012, 0.075]); part = np.where(P[:, 1] < 0.93, np.abs(P[:, 0] - 0.012) - w, 1.0); d = loft(P, self.half, self.front, self.back, self.hem, 1.5, self.mid) - self.folds(P); return smax(d, -np.maximum(part, 0.03 - P[:, 2]), 0.004)
    def paint(self, P, N, lapel=False):
        x, y, z = P.T; line = lambda d, w: np.exp(-(d / w) ** 2); h = lambda Q: 0.0046 * fbm(Q * [1, 0.45, 1], 19) + 0.0009 * fbm(Q + 3, 66, 2)
        c = self.colour * (1 + 0.10 * fbm(P, 8) + 0.05 * noise(P, 360))[:, None] * relief(P, N, h, 27)[:, None]
        if lapel: return np.clip(c * 0.92, 0, 1)
        on = np.abs(x) < 0.21; F = on & (z > 0.02); b = np.abs(y - self.belt); belt = on & (b < 0.024); dark = on * line(b - 0.024, 0.0032) * 0.75 + F * line(x - 0.075 + 0.02 * step(1.0, 1.3, y), 0.0022) * (y > 0.93) * 0.65
        lap = np.abs(np.abs(x) - np.interp(y, [1.14, 1.30, 1.42], [0.004, 0.098, 0.075])); dark += F * (y > 1.14) * line(lap, 0.0028) * 0.8; dark += F * line(np.maximum(np.abs(np.abs(x) - 0.128) - 0.018, np.abs(y - 0.90 - 0.4 * (np.abs(x) - 0.128)) - 0.07), 0.0026) * 0.5
        dark += np.where((np.abs(x) > 0.25) & (np.linalg.norm(P - np.where(x[:, None] > 0, self.sk['wristL'], self.sk['wristR']), axis=1) > 0.055) & (np.linalg.norm(P - np.where(x[:, None] > 0, self.sk['wristL'], self.sk['wristR']), axis=1) < 0.068), 0.45, 0)
        c = c * np.clip(1 - dark, 0.15, 1)[:, None]; c = np.where(belt[:, None], c * 0.80, c); buckle = F & (np.maximum(np.abs(x - 0.02) - 0.026, b - 0.029) < 0) & ~((np.maximum(np.abs(x - 0.02) - 0.017, b - 0.019) < 0)); c = np.where(buckle[:, None], srgb(0x5a4a36), c)
        for by in (1.115, 1.215, 0.965): c = button(button(c, P, F, 0.055, by, 0.0115, srgb(0x2c2219)), P, F, -0.045, by, 0.0115, srgb(0x2c2219))
        return np.clip(c, 0, 1)

def long_weights(P):
    w = trunk_weights(P, sk, (0.94, 0.74, 0.85)); k = step(0.60, 0.42, P[:, 1]) * 0.6 * (np.abs(P[:, 0]) < 0.4); side = step(-0.045, 0.045, P[:, 0]); return w.give('kneeL', k * side).give('kneeR', k * (1 - side) / np.maximum(1 - k * side, 1e-6))

HEAD = lambda P: Weights(sk, len(P)).all('head')
def fedora():
    y0 = 1.672; R = rot(0.10, 0, 0.07)
    def own(P): return (P - [0, y0, 0.004]) @ R
    def sdf(P):
        q = own(P); r = np.hypot(q[:, 0] / 0.94, q[:, 2] / 1.10); a = np.arctan2(q[:, 0], q[:, 2]); lift = 0.020 * np.abs(np.sin(a)) ** 2.4 * step(0.09, 0.155, r) - 0.010 * step(0.09, 0.15, r) * np.cos(a) ** 2
        brim = smax(r - 0.152, np.abs(q[:, 1] - lift) - 0.0042, 0.003); top = 0.118 - 0.024 * np.exp(-(q[:, 0] / 0.022) ** 2) - 0.012 * step(-0.05, 0.08, q[:, 2]); pinch = 0.012 * np.exp(-((q[:, 2] - 0.065) / 0.035) ** 2) * step(0.05, 0.10, q[:, 1])
        crown = smax(r + pinch - 0.101 + 0.13 * np.maximum(0, q[:, 1]), np.maximum(q[:, 1] - top, -0.004 - q[:, 1]), 0.012); return smin(brim, crown, 0.006)
    def paint(P, N):
        q = own(P); r = np.hypot(q[:, 0] / 0.94, q[:, 2] / 1.10); c = srgb(0x4a3a2c) * (1 + 0.12 * fbm(P, 14) + 0.06 * noise(P, 300))[:, None]; band = (q[:, 1] > 0.006) & (q[:, 1] < 0.032) & (r < 0.112); c = np.where(band[:, None], srgb(0x1d1613), c); return np.where((N[:, 1] < -0.6)[:, None], c * 0.45, c)
    return Piece('hat', sdf, [-0.17, 1.62, -0.19], [0.17, 1.83, 0.20], 0.0036, 520, earthy(paint, soil=0.55), HEAD, 1.5, ao=0.4)

def cap():
    y0 = 1.665; R = rot(-0.05, 0, -0.06)
    def own(P): return (P - [0, y0, -0.004]) @ R
    def sdf(P):
        q = own(P); d = ell(q, [0, 0, 0], [0.101, 0.094, 0.113]); d = smax(d, -q[:, 1], 0.004); bill = smax(np.hypot(q[:, 0] / 0.080, (q[:, 2] - 0.085) / 0.090) * 0.085 - 0.085, np.abs(q[:, 1] - 0.010 + 1.4 * q[:, 0] ** 2 + 0.10 * np.maximum(0, q[:, 2] - 0.09)) - 0.0045, 0.003); return smin(d, smax(bill, 0.07 - q[:, 2], 0.004), 0.005)
    def paint(P, N):
        q = own(P); a = np.arctan2(q[:, 0], q[:, 2]); c = srgb(0x33442f) * (1 + 0.1 * fbm(P, 14) + 0.06 * noise(P, 300) - 0.3 * np.exp(-((((a / (np.pi / 3)) % 1) - 0.5) / 0.03) ** 2) * (q[:, 1] > 0.012))[:, None]; badge = (q[:, 2] > 0.06) & (np.abs(q[:, 0]) < 0.036) & (np.abs(q[:, 1] - 0.045) < 0.022); return np.where((N[:, 1] < -0.6)[:, None], c * 0.4, np.where(badge[:, None], srgb(0xa89a78), c))
    return Piece('hat', sdf, [-0.12, 1.62, -0.14], [0.12, 1.78, 0.20], 0.0034, 420, earthy(paint, soil=0.7), HEAD, 1.5, ao=0.4)

def below(colour, denim=None, crease=False, shoes=0x2a201a, shaft=0.0):
    t = Trousers(sk, (Curve((0.8, 0.152), (0.9, 0.15), (0.99, 0.138)), Curve((0.8, 0.1), (0.9, 0.098), (0.99, 0.092)), Curve((0.8, 0.104), (0.9, 0.106), (0.99, 0.092))), [0.07, 0.079, 0.069, 0.065, 0.062, 0.063], x=0.083, bum=0.047, hem=0.07, colour=srgb(colour), denim=denim, crease=crease)
    feet = lambda P: np.minimum(*(shoe(P, sk, s, 0.280, 0.045, shaft=shaft) for s in 'LR'))
    return [Piece('legs', t.sdf, [-0.24, 0.05, -0.18], [0.24, 0.995, 0.18], 0.0058, 620, earthy(t.paint, 0.07), t.weights, 0.8), Piece('feet', feet, [-0.18, -0.005, -0.12], [0.18, 0.25, 0.24], 0.0044, 240, earthy(lambda P, N: shoe_colour(P, N, sk, srgb(shoes), srgb(0x15120f)), soil=0.8), lambda P: leg_weights(P, sk), 0.7)]

HALF = Curve((0.40, 0.232), (0.60, 0.212), (0.76, 0.196), (0.88, 0.186), (1.0, 0.171), (1.045, 0.165), (1.1, 0.166), (1.2, 0.174), (1.3, 0.186), (1.36, 0.184), (1.41, 0.158), (1.44, 0.112), (1.47, 0.080), (1.53, 0.072))
FRONT = Curve((0.40, 0.175), (0.60, 0.156), (0.76, 0.138), (0.92, 0.126), (1.045, 0.114), (1.2, 0.119), (1.28, 0.122), (1.36, 0.104), (1.42, 0.082), (1.46, 0.068), (1.53, 0.062)); BACK = Curve((0.40, 0.185), (0.60, 0.166), (0.76, 0.144), (0.95, 0.122), (1.1, 0.107), (1.26, 0.114), (1.36, 0.104), (1.42, 0.083), (1.46, 0.071), (1.53, 0.064))
MID = Curve((0.40, 0.0), (1.1, 0.0), (1.3, -0.01), (1.41, -0.02), (1.53, -0.026))
def coat(kind, cls, hem, colour, trim, tris, arm, weights, soil=0.9):
    top = cls(sk, HALF, FRONT, BACK, MID, hem=hem, neck=(1.452, -0.024, 0.068), arm=arm, colour=srgb(colour), kind=kind, trim=srgb(trim))
    return [Piece('top', top.sdf, [-0.68, hem - 0.02, -0.24], [0.68, 1.5, 0.24], 0.0058, tris, hollow(earthy(top.paint, hem, soil), 1.45), weights or top.weights((0.95, 0.80, 0.55)), 1.0),
            Piece('collar', top.lapel, [-0.13, 1.36, -0.16], [0.13, 1.53, 0.11], 0.0032, 320, earthy(lambda P, N: top.paint(P, N, True), soil=soil * 0.8), lambda P: Weights(sk, len(P)).all('chest').give('neck', step(1.45, 1.5, P[:, 1]) * 0.3), 1.2)]

def suit():
    s = Suit(sk, *(Curve(*p) for p in (((0.76, 0.180), (0.95, 0.170), (1.08, 0.161), (1.22, 0.174), (1.31, 0.186), (1.37, 0.188), (1.41, 0.178), (1.435, 0.148), (1.455, 0.106), (1.475, 0.078), (1.52, 0.068)), ((0.76, 0.122), (1.0, 0.116), (1.1, 0.114), (1.2, 0.121), (1.29, 0.125), (1.36, 0.113), (1.42, 0.086), (1.46, 0.066), (1.52, 0.057)),
        ((0.76, 0.132), (0.98, 0.120), (1.08, 0.107), (1.24, 0.114), (1.35, 0.112), (1.42, 0.09), (1.46, 0.075), (1.52, 0.066)), ((0.76, 0.0), (1.1, 0.0), (1.3, -0.012), (1.42, -0.02), (1.52, -0.022)))), srgb(0x5b4634), srgb(0xb3a88e), srgb(0x5a231c))
    out = s.pieces()
    for p, tris, soil in zip(out, (1350, 330, 90), (0.9, 0.7, 0.7)): p.tris = tris; p.cell *= 1.45; p.paint = hollow(earthy(p.paint, 0.79 if p.name == 'jacket' else None, soil), 1.445, 0.075)
    return out

LOTS = {'worm1': lambda: coat('canvas', Trench, 0.42, 0x857452, 0x5a4a30, 1750, [0.058, 0.066, 0.065, 0.062, 0.060, 0.062, 0.062], long_weights) + below(0x2f2c2a, shoes=0x231a14) + [fedora()],
        'worm2': lambda: suit() + below(0x54402f, crease=True, shoes=0x2c1d14),
        'worm3': lambda: coat('flannel', Coat, 0.80, 0x7c2f22, 0x2a2420, 1500, [0.053, 0.062, 0.061, 0.057, 0.053, 0.048, 0.046], None) + below(0x34435f, denim=srgb(0x6a7f98), shoes=0x4a3524, shaft=0.13) + [cap()]}

if __name__ == '__main__':
    for name in sys.argv[2:] or LOTS: build([sys.argv[0]] + sys.argv[1:2], name, sk, LOTS[name](), size=512)
