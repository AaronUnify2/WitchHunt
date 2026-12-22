"""The people in the Pile (docs/concept-art/pile-eyes.jpg): six small bodies (about 2,300 triangles each, there are thirty
of them on it at once), grey-skinned, dusted with rubble. Their jumpers and shirts are painted pale: the game dyes each
one (render/pileBodies.js), so no two look alike. pile1 a man in a jumper and jeans; pile2 gaunt, in a T-shirt, barefoot;
pile3 older, heavy, a woollen hat; pile4 a woman in a jumper, her hair down; pile5 a woman in a T-shirt, her hair cropped,
barefoot; pile6 a soldier.

    python townsfolk.py [out] [pile1 pile2 ...]"""
import sys
import numpy as np
from kit import *
from head import Head, Blend, srgb
from parts import *
from clothes import *
from agents import man, hairline, Cut, faces, sk

DEAD = srgb(0xa39c8c); PALE = np.array([0.8, 0.79, 0.77]); DUST = srgb(0x8d8778)

def dusty(paint, k=0.35):
    """Rubble dust: on whatever faces up, and in patches."""
    def f(P, N):
        c = paint(P, N); m = np.clip(k * step(0.1, 0.95, N[:, 1]) + 0.5 * k * step(0.1, 0.6, fbm(P + 4, 7)), 0, 0.8)[:, None]; return c * (1 - m) + DUST * (0.9 + 0.2 * noise(P, 160))[:, None] * m
    return f

def dead(H, hair):
    """The skin gone grey, dark round the eyes, blue about the mouth."""
    def f(P, N):
        c = H.paint(P, N, hair); g = c.mean(1, keepdims=True); c = c * 0.42 + g * [0.6, 0.585, 0.53]
        for s in (-1, 1): c = c * (1 - 0.55 * np.exp(-(((P[:, 0] - s * 0.033) / 0.02) ** 2 + ((P[:, 1] - H.eye + 0.003) / 0.015) ** 2)) * (P[:, 2] > 0.03))[:, None]
        return c * (1 + 0.14 * fbm(P, 45))[:, None]
    return f

class Long(Cut):
    """Hair to the shoulders, lank."""
    def sdf(self, P):
        H = self.H; d = super().sdf(P); a = np.arctan2(P[:, 0], -P[:, 2] - 0.02); l = 0.0035 * np.sin(a * 11) + 0.002 * np.sin(a * 23 + P[:, 1] * 30)
        fall = ell(P, [0, H.eye - 0.03, -0.03], [0.088, 0.165, 0.074]) - l; hole = np.maximum(np.maximum(np.abs(P[:, 0]) - 0.07, 0.0 - P[:, 2]), 0)
        fall = smax(fall, P[:, 2] - 0.018 - 0.3 * np.maximum(0, P[:, 1] - H.eye - 0.02), 0.01); return smin(d, fall, 0.012)

class Bare(Cut): pass

def beanie(H):
    rim = H.eye + 0.036
    def sdf(P):
        up = P[:, 1] - rim + 0.12 * np.minimum(0, P[:, 2] - 0.02); t = 0.011 + 0.006 * step(0.03, 0.026, up); return smax(H.bare(P * [1, 1, 1]) - t - 0.012 * step(0.06, 0.13, up), -up, 0.004)
    def paint(P, N):
        a = np.arctan2(P[:, 0], P[:, 2]); return srgb(0x3d3431) * (1 + 0.25 * np.cos(a * 60) + 0.15 * fbm(P, 30))[:, None]
    return sdf, paint

def helmet(H):
    c = np.array([0, H.eye + 0.028, -0.012])
    def sdf(P):
        q = P - c; d = ell(P, c, [0.108, 0.112, 0.128]); rim = -0.012 + 0.022 * step(0.02, 0.1, P[:, 2]) - 0.02 * step(-0.02, -0.09, P[:, 2]); d = smax(d, rim - q[:, 1], 0.006)
        return np.minimum(d, smax(ell(P, c, [0.114, 0.118, 0.134]), np.abs(q[:, 1] - rim - 0.004) - 0.005, 0.003))
    return sdf, camo

def camo(P, N):
    a, b, c = noise(P + 1, 13) + 0.5 * noise(P, 34), noise(P + 9, 11) + 0.5 * noise(P + 3, 30), noise(P + 17, 15) + 0.4 * noise(P + 6, 40)
    k = np.broadcast_to(srgb(0x6d6b4b), P.shape).copy(); k[a > 0.18] = srgb(0x3f4a31); k[b > 0.3] = srgb(0x4a3a29); k[c > 0.5] = srgb(0x1e201a)
    return k * (1 + 0.12 * fbm(P, 12) + 0.06 * noise(P, 300))[:, None]

def bare_arm(P):
    d = np.full(len(P), 1.0)
    for s in 'LR': S, E, W = sk['shoulder' + s], sk['elbow' + s], sk['wrist' + s]; d = np.minimum(d, chain(P, [S + (E - S) * 0.35, S + (E - S) * 0.6, E, E + (W - E) * 0.25, W], [0.043, 0.041, 0.034, 0.036, 0.0245], 0.015))
    return d

def foot(P, s):
    d = shoe(P, sk, s, 0.24, 0.037) + 0.0035; A = sk['ankle' + s]; x = (P[:, 0] - A[0]) * (1 if s == 'L' else -1); toes = 0.003 * np.abs(np.sin((x + 0.03) * 230)) * step(0.13, 0.16, P[:, 2] - A[2] + 0.062)
    return smin(d + toes, cap(P, [A[0], 0.05, A[2]], [A[0], 0.2, A[2] + 0.004], 0.031, 0.04), 0.02)

def heads():
    f = faces(); black, brown, grey, fair = srgb(0x1a1614), srgb(0x33241a), srgb(0x4a4743), srgb(0x5d4a33); e, w = f['e'], f['w']
    A = Blend([(e, 0.45), (w, 0.55)], man(jaw=0.12, nose=1.08), hairline(0.066), DEAD, age=0.6, beard=0.4, brow=(black, 1.0), mouth=1.0)
    B = Blend([(e, 0.3), (w, 0.7)], man(jaw=0.03, long=1.07, hollow=0.006, brow=0.004, wide=0.96), hairline(0.075, 0.008), DEAD * 1.04, age=1.0, beard=0.3, brow=(brown, 0.8), mouth=1.0)
    C = Blend([(e, 0.7), (w, 0.3)], man(jaw=0.22, nose=1.2, jowl=0.006, wide=1.04), hairline(0.073, 0.011), DEAD * [1.0, 0.95, 0.94], age=1.2, beard=0.7, brow=(grey, 1.0), mouth=0.6)
    D = Blend([(e, 0.7), (w, 0.3)], man(jaw=-0.06, nose=0.95, brow=0, bridge=0, thin=1.0, wide=0.96), hairline(0.062, 0, 0), DEAD * 1.06, age=0.3, brow=(brown, 0.7), mouth=1.0)
    E_ = Blend([(e, 0.45), (w, 0.55)], man(jaw=-0.02, nose=1.0, brow=0.001, bridge=0, thin=0.9, wide=1.0), hairline(0.066), DEAD * [0.92, 0.9, 0.9], age=0.8, brow=(black, 0.8), mouth=1.0)
    F = Blend([(e, 0.25), (w, 0.75)], man(jaw=0.15, nose=1.05, wide=1.01), hairline(0.066), DEAD, age=0.4, beard=0.5, brow=(brown, 1.0), mouth=0.8)
    return {'pile1': (A, Cut(A, black)), 'pile2': (B, Cut(B, brown, lift=0.016, side=0.009)), 'pile3': (C, Cut(C, grey, side=0.007)), 'pile4': (D, Long(D, brown, lift=0.008)), 'pile5': (E_, Cut(E_, black, lift=0.007, side=0.0075)), 'pile6': (F, Cut(F, brown, lift=0.004, side=0.003))}

def pieces(name, H, cut):
    lady = name in ('pile4', 'pile5'); big = {'pile2': 0.93, 'pile3': 1.12}.get(name, 0.9 if lady else 1.0); tee = name in ('pile2', 'pile5'); army = name == 'pile6'; barefoot = tee
    at = Placed(1.045, 1.484); wide = lambda c, k=big: (lambda y: c(y) * k); skull = lambda P: Weights(sk, len(P)).all('head'); belly = 1.18 if name == 'pile3' else 1.0
    half = Curve((0.82, 0.175), (0.9, 0.176), (1.0, 0.168), (1.1, 0.162), (1.2, 0.166), (1.3, 0.178), (1.36, 0.176), (1.41, 0.15), (1.44, 0.108), (1.47, 0.078), (1.53, 0.07))
    front = Curve((0.82, 0.116), (0.92, 0.122), (1.05, 0.12), (1.2, 0.118 + 0.012 * lady), (1.28, 0.12 + 0.01 * lady), (1.36, 0.1), (1.42, 0.08), (1.46, 0.066), (1.53, 0.06)); back = Curve((0.82, 0.12), (0.95, 0.12), (1.1, 0.105), (1.26, 0.112), (1.36, 0.1), (1.42, 0.08), (1.46, 0.068), (1.53, 0.062))
    top = Jumper(sk, wide(half), wide(front, belly), wide(back), Curve((0.82, 0.0), (1.1, 0.0), (1.3, -0.01), (1.41, -0.02), (1.53, -0.026)), hem=0.85, neck=(1.452, -0.024, 0.066),
        arm=[0.052, 0.06, 0.06, 0.057, 0.055, 0.049, 0.042] if not tee else [0.052, 0.058, 0.06, 0.062, 0.062, 0.062, 0.062], colour=PALE, baggy=0.002 if (tee or army) else 0.009, long=-0.36 if tee else 0.0)
    cloth = camo if army else top.paint
    if tee:
        def cloth(P, N): h = lambda Q: 0.0036 * fbm(Q * [1, 0.45, 1], 20); return PALE * (1 + 0.1 * fbm(P, 8))[:, None] * relief(P, N, h, 30)[:, None]
    jeans = {'pile1': 0x2b3a52, 'pile2': 0x4d4334, 'pile3': 0x2c2b2d, 'pile4': 0x33445c, 'pile5': 0x37322f, 'pile6': 0}[name]; denim = srgb(0x566a80) if name in ('pile1', 'pile4') else None
    legs = Trousers(sk, (wide(Curve((0.8, 0.152), (0.9, 0.15), (0.99, 0.138))), wide(Curve((0.8, 0.1), (0.9, 0.098), (0.99, 0.092)), belly), wide(Curve((0.8, 0.104), (0.9, 0.106), (0.99, 0.092)))),
        [0.068, 0.078, 0.069, 0.064, 0.061, 0.062], x=0.083, bum=0.047, hem=0.17 if barefoot else 0.05, colour=srgb(jeans), denim=denim)
    feet = (lambda P: np.minimum(foot(P, 'L'), foot(P, 'R'))) if barefoot else (lambda P: np.minimum(*(shoe(P, sk, s, 0.275, 0.045, shaft=0.16 if army else 0) for s in 'LR')))
    skin = lambda P, N: H.skin * [0.86, 0.87, 0.86] * (1 + 0.18 * fbm(P, 14) + 0.06 * noise(P, 200))[:, None]; leather = srgb(0x231d19)
    out = [Piece('head', at.sdf(H.sdf), *at.box([-0.105, 1.385, -0.115], [0.105, 1.73, 0.15]), 0.003, 620, dusty(at.paint(dead(H, cut.paint)), 0.2), at.weights(sk), 2.3, ao=0.5),
           Piece('hair', at.sdf(cut.sdf), *at.box([-0.12, 1.3, -0.15], [0.12, 1.75, 0.13]), 0.0035, 330 if name == 'pile4' else 230, dusty(at.paint(cut.paint), 0.3), skull, 1.3, ao=0.5),
           Piece('top', top.sdf, [-0.64, 0.83, -0.2], [0.64, 1.5, 0.21], 0.0062, 640, dusty(cloth), top.weights((0.95, 0.84, 0.55)), 1.0),
           Piece('legs', legs.sdf, [-0.24, 0.04, -0.18], [0.24, 0.995, 0.18], 0.0062, 420, dusty(camo if army else legs.paint), legs.weights, 0.8),
           Piece('feet', feet, [-0.18, -0.005, -0.12], [0.18, 0.25, 0.24], 0.0045, 190, dusty(skin if barefoot else (lambda P, N: shoe_colour(P, N, sk, leather, srgb(0x15120f)))), lambda P: leg_weights(P, sk), 0.7)]
    if tee: out.append(Piece('arms', bare_arm, [-0.62, 0.85, -0.08], [0.62, 1.42, 0.1], 0.0045, 170, dusty(skin, 0.25), lambda P: arms_weights(Weights(sk, len(P)).all('chest'), P, sk), 0.8))
    if name == 'pile3' or army:
        f, p = (helmet if army else beanie)(H); out.append(Piece('hat', at.sdf(f), *at.box([-0.125, 1.5, -0.155], [0.125, 1.78, 0.145]), 0.0035, 260, dusty(at.paint(p)), skull, 1.2, ao=0.4))
    for s in 'LR':
        hd = Hand(sk, s, 0.19 if not lady else 0.175, curl=2.4, spread=1.7); out.append(Piece('hand' + s, hd.sdf, hd.lo, hd.hi, 0.0028, 170, dusty(skin, 0.2), hand_weights(hd, sk, s), 0.9, ao=0.5))
    return out

if __name__ == '__main__':
    every = heads(); who = sys.argv[2:] or list(every)
    for name in who: build([sys.argv[0]] + sys.argv[1:2], name, sk, pieces(name, *every[name]), size=512)
