"""Wyatt (docs/concept-art/wyatt-2.jpg): about fifteen, lanky; a dark mop with a fringe swept across his brow; a red
crew-neck jumper, ribbed at the hem and cuffs; blue jeans, faded on the thighs; brown shoes."""
import sys
import numpy as np
from kit import *
from head import Head, srgb
from parts import *
from clothes import *

SKIN = srgb(0xc99c86); HAIR = srgb(0x2b1d15); RED = srgb(0x68191b); DENIM = srgb(0x28374e); FADED = srgb(0x54687f); SHOE = srgb(0x35271d)

sk = Skeleton({'spine': (0, 1.11, 0), 'chest': (0, 1.3, 0), 'neck': (0, 1.414, 0), 'head': (0, 1.491, 0.01), 'shoulderL': (0.17, 1.375, -0.004), 'elbowL': (0.2, 1.105, -0.006), 'wristL': (0.214, 0.858, 0.016), 'hipL': (0.09, 0.92, 0), 'kneeL': (0.092, 0.5, 0.008), 'ankleL': (0.094, 0.085, -0.02)})
at = Placed(1.12, 1.437)

WINDOW = [(557, 254), (546, 268), (530, 281), (510, 287), (490, 288), (474, 294), (465, 310), (462, 340), (468, 365), (481, 387), (501, 404), (527, 414), (549, 407), (566, 390), (581, 368), (588, 345), (590, 318), (585, 291), (573, 268)]
H = Head('wyatt', iris=0.0645, chin=1.482, window=WINDOW, skin=SKIN, lips=(0.55, 0.32, 0.28), neck=0.048, trim=(33, 25), nape=0.05, mouth=1.0, sharp=0.5, rested=0.45, clear=0.9)

# ---- his hair: it falls from the crown, all round -----------------------------------------------------------------------
CROWN = np.array([0.012, H.eye + 0.112, -0.03])
def fall(P):
    """Which lock each point's in (round the crown, a little swirled), and how far down it."""
    q = P - CROWN; r = np.linalg.norm(q, axis=1); a = np.arctan2(q[:, 0], q[:, 2]) - 7.0 * np.clip(r, 0, 0.13) + 0.45; return a, r
def locks(P):
    a, r = fall(P); return 0.6 * np.sin(a * 13 + 2.5 * np.sin(a * 4)) + 0.4 * np.sin(a * 23 + 1.3 + 2 * np.sin(a * 7)) + 0.25 * noise(P, 30)
def hair(P):
    l = locks(P); a, r = fall(P)
    w = H.on(H.win, P) + 0.0042 * l; w = np.where(P[:, 2] < 0.03, np.maximum(w, 0.03 - P[:, 2] - 0.012), w)
    t = -0.003 + 0.012 * step(-0.003, 0.012, w) + 0.0065 * step(0.012, 0.05, w) + 0.0016 * l * step(0.0, 0.01, w)
    d = H.bare(P) - t
    low = np.interp(P[:, 2], [-0.12, -0.07, -0.03, 0.012, 0.03, 0.06], [H.chin + 0.03, H.chin + 0.036, H.ear_y - 0.012, H.ear_y + 0.002, H.ear_y - 0.018, H.ear_y + 0.0]) + 0.006 * l
    return smax(d, low - P[:, 1], 0.007) * 0.9

def hair_colour(P, N):
    a, r = fall(P); A = np.column_stack([np.cos(a), np.sin(a), r * 0.35]); s = 0.55 * noise(A, 34) + 0.45 * noise(A + 5, 90)
    sheen = np.exp(-((N[:, 1] - 0.74) / 0.2) ** 2) * 0.35
    return HAIR * (1 + 0.45 * s + 0.16 * locks(P) + sheen * (0.7 + 0.6 * s))[:, None]

# ---- clothes ------------------------------------------------------------------------------------------------------------
jumper = Jumper(sk,
    Curve((0.86, 0.16), (0.92, 0.165), (1.0, 0.161), (1.1, 0.155), (1.2, 0.158), (1.28, 0.163), (1.33, 0.158), (1.37, 0.137), (1.405, 0.095), (1.44, 0.07), (1.5, 0.066)),
    Curve((0.86, 0.108), (0.92, 0.115), (1.0, 0.114), (1.15, 0.108), (1.26, 0.11), (1.33, 0.097), (1.38, 0.076), (1.42, 0.063), (1.5, 0.06)),
    Curve((0.86, 0.113), (0.92, 0.116), (1.0, 0.108), (1.1, 0.099), (1.25, 0.107), (1.34, 0.098), (1.38, 0.082), (1.42, 0.068), (1.5, 0.062)),
    Curve((0.86, 0.0), (1.1, 0.0), (1.28, -0.01), (1.37, -0.018), (1.41, -0.026), (1.5, -0.028)),
    hem=0.872, neck=(1.408, -0.026, 0.0625), arm=[0.045, 0.052, 0.053, 0.05, 0.0475, 0.042, 0.037], colour=RED)
jeans = Trousers(sk, (Curve((0.8, 0.148), (0.87, 0.143), (0.99, 0.128)), Curve((0.8, 0.096), (0.87, 0.092), (0.99, 0.085)), Curve((0.8, 0.098), (0.87, 0.096), (0.99, 0.085))),
    [0.064, 0.075, 0.067, 0.063, 0.061, 0.063], x=0.079, bum=0.044, hem=0.036, colour=DENIM, denim=FADED)
shoes = lambda P: np.minimum(*(shoe(P, sk, s, 0.262, 0.044) for s in 'LR'))
lift = lambda y: np.interp(y, [0.95, 1.375], [0.95, 1.41])

pieces = [
    Piece('head', at.sdf(H.sdf), *at.box([-0.1, 1.385, -0.11], [0.1, 1.72, 0.145]), 0.0019, 4900, at.paint(lambda P, N: H.paint(P, N, hair_colour)), at.weights(sk), 3.1, ao=0.45),
    Piece('hair', at.sdf(hair), *at.box([-0.11, 1.49, -0.14], [0.11, 1.74, 0.15]), 0.0022, 3000, at.paint(hair_colour), lambda P: Weights(sk, len(P)).all('head'), 1.9, ao=0.6),
    Piece('jumper', jumper.sdf, [-0.64, 0.85, -0.18], [0.64, 1.47, 0.19], 0.0042, 4000, jumper.paint, jumper.weights((0.95, 0.84, 0.55), lift), 1.15),
    Piece('collar', jumper.collar, [-0.09, 1.35, -0.12], [0.09, 1.465, 0.07], 0.0021, 700, lambda P, N: jumper.paint(P, N, True), lambda P: Weights(sk, len(P)).all('chest').give('neck', np.full(len(P), 0.35)), 1.4),
    Piece('jeans', jeans.sdf, [-0.2, 0.025, -0.16], [0.2, 0.995, 0.15], 0.004, 3000, jeans.paint, jeans.weights, 1.0),
    Piece('shoes', shoes, [-0.17, -0.005, -0.12], [0.17, 0.12, 0.23], 0.003, 800, lambda P, N: shoe_colour(P, N, sk, SHOE, srgb(0x1a130e)), lambda P: leg_weights(P, sk), 0.9),
]
for s in 'LR':
    hd = Hand(sk, s, 0.18, curl=1.6)
    pieces.append(Piece('hand' + s, hd.sdf, hd.lo, hd.hi, 0.0016, 1000, hand_colour(hd, SKIN), hand_weights(hd, sk, s), 1.6))

if __name__ == '__main__': build(sys.argv, 'wyatt', sk, pieces, head=at.out(H.M))
