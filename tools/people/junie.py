"""Junie (docs/concept-art/junie-2.jpg): about eight; brown hair tied back badly, strands loose round a grubby face; a
purple knitted jumper, too big for her; charcoal trousers; grey-brown trainers. Her rabbit held to her chest (Aaron)."""
import sys
import numpy as np
from kit import *
from head import Head, srgb
from parts import *
from clothes import *

SKIN = srgb(0xcaa089); HAIR = srgb(0x33241a); PURPLE = srgb(0x46355a); CHARCOAL = srgb(0x26272b); SHOE = srgb(0x4b443b); PLUSH = srgb(0x8f8373)

sk = Skeleton({'spine': (0, 1.08, 0), 'chest': (0, 1.24, 0), 'neck': (0, 1.352, 0), 'head': (0, 1.44, 0.012), 'shoulderL': (0.152, 1.305, -0.004), 'elbowL': (0.178, 1.055, -0.006), 'wristL': (0.19, 0.828, 0.016), 'hipL': (0.088, 0.91, 0), 'kneeL': (0.09, 0.5, 0.008), 'ankleL': (0.092, 0.085, -0.02)})
at = Placed(1.36, 1.377)

WINDOW = [(558, 191), (545, 205), (524, 221), (503, 237), (484, 255), (474, 279), (470, 305), (474, 335), (487, 362), (508, 385), (545, 398), (578, 388), (602, 364), (616, 335), (620, 305), (612, 275), (598, 250), (584, 227), (571, 205)]
H = Head('junie', iris=0.0645, chin=1.482, window=WINDOW, skin=SKIN, lips=(0.56, 0.33, 0.30), neck=0.041, trim=(27, 21), nape=0.03, iris_colour=0x3a2a1c, mouth=0.7, cheeks=0.0045, rested=0.6, sharp=0.55)

# ---- her hair: dragged back from a parting to a knot, half of it getting away ---------------------------------------------
KNOT = np.array([0.006, H.eye + 0.004, -0.112]); PART = np.array([0.008, H.eye + 0.082, 0.085])
def comb(P):
    pole = PART - KNOT; pole = pole / np.linalg.norm(pole); q = P - KNOT; along = q @ pole; r = q - along[:, None] * pole; return np.arctan2(r[:, 0], r[:, 1]), along
def locks(P):
    a, l = comb(P); return 0.55 * np.sin(a * 11 + 2.2 * np.sin(a * 3) + l * 14) + 0.45 * np.sin(a * 21 + 1.7 + 2 * np.sin(a * 5) - l * 20)
def hair(P):
    l = locks(P); w = H.on(H.win, P) + 0.0022 * l; w = np.where(P[:, 2] < 0.02, np.maximum(w, 0.02 - P[:, 2] - 0.012), w)
    t = -0.003 + 0.0115 * step(-0.003, 0.02, w) + 0.0075 * step(0.015, 0.05, w) + (0.002 * l + 0.0032 * fbm(P, 26)) * step(0.004, 0.02, w)
    t += 0.004 * np.exp(-((P[:, 1] - H.ear_y - 0.01) / 0.03) ** 2 - ((P[:, 2] + 0.005) / 0.04) ** 2)
    d = H.bare(P) - t
    low = np.interp(P[:, 2], [-0.12, -0.08, -0.035, 0.01, 0.03], [H.chin + 0.045, H.chin + 0.04, H.ear_y - 0.018, H.ear_y - 0.002, H.ear_y - 0.02]) + 0.004 * l
    d = smax(d, low - P[:, 1], 0.008)
    q = P - KNOT; b = np.arctan2(q[:, 1], q[:, 0]); r = np.hypot(q[:, 0], q[:, 1])
    knot = ell(P, KNOT, [0.037, 0.033, 0.028]) - 0.003 * np.sin(b * 3 + r * 190) - 0.004 * fbm(P + 4, 45)
    return smin(d, knot, 0.007) * 0.9

def hair_colour(P, N):
    a, l = comb(P); k = np.linalg.norm(P - KNOT, axis=1) < 0.045; a = np.where(k, np.hypot(P[:, 0] - KNOT[0], P[:, 1] - KNOT[1]) * 55 + np.arctan2(P[:, 1] - KNOT[1], P[:, 0]) * 0.7, a)
    A = np.column_stack([np.cos(a), np.sin(a), l * 0.4]); s = 0.55 * noise(A, 34) + 0.45 * noise(A + 5, 90); sheen = np.exp(-((N[:, 1] - 0.72) / 0.22) ** 2) * 0.3
    return HAIR * (1 + 0.5 * s + 0.15 * locks(P) + sheen * (0.7 + 0.6 * s))[:, None]

def on_face(*q):
    """Points on her face, lifted off it a little: (x, y, how far)."""
    q = np.array(q, float); P = np.column_stack([q[:, 0], q[:, 1], np.zeros(len(q))]); return np.column_stack([q[:, 0], q[:, 1], H.on(H.Z, P) + q[:, 2]])
e = H.eye
LOOSE = [
    (on_face((-0.004, e + 0.082, 0.006), (-0.026, e + 0.058, 0.006), (-0.046, e + 0.034, 0.005), (-0.058, e + 0.012, 0.004)), [0.0042, 0.004, 0.003, 0.0014]),
    (on_face((-0.012, e + 0.08, 0.007), (-0.04, e + 0.054, 0.007), (-0.06, e + 0.026, 0.008)), [0.0045, 0.0038, 0.0016]),
    (on_face((0.014, e + 0.082, 0.006), (0.034, e + 0.056, 0.006), (0.048, e + 0.03, 0.005), (0.055, e + 0.008, 0.004)), [0.004, 0.004, 0.003, 0.0014]),
    ([(-0.064, e + 0.04, 0.05), (-0.0765, e + 0.0, 0.043), (-0.0785, e - 0.045, 0.037), (-0.069, e - 0.088, 0.041)], [0.0045, 0.0048, 0.0036, 0.0015]),
    ([(-0.068, e + 0.03, 0.036), (-0.0815, e - 0.02, 0.028), (-0.082, e - 0.07, 0.026), (-0.0775, e - 0.108, 0.034)], [0.0045, 0.0042, 0.003, 0.0014]),
    ([(0.064, e + 0.04, 0.05), (0.0765, e + 0.005, 0.042), (0.0785, e - 0.035, 0.037), (0.073, e - 0.07, 0.042)], [0.0045, 0.0046, 0.0034, 0.0014]),
    ([(0.068, e + 0.03, 0.034), (0.0825, e - 0.025, 0.026), (0.081, e - 0.075, 0.03), (0.0725, e - 0.112, 0.036)], [0.0045, 0.0042, 0.003, 0.0014]),
    ([KNOT, KNOT + [0.03, 0.022, -0.016], KNOT + [0.043, -0.002, -0.026], KNOT + [0.046, -0.03, -0.022]], [0.007, 0.006, 0.0045, 0.0016]),
    ([KNOT, KNOT + [-0.026, -0.03, -0.014], KNOT + [-0.03, -0.062, -0.012]], [0.006, 0.0045, 0.0014]),
]
loose = strands(LOOSE)

def face(P, N):
    c = H.paint(P, N, hair_colour); M = H.M; q = P[:, :2]; f = P[:, 2] > 0.03
    # Dirt: a smear on each cheek, her chin, her brow.
    spot = sum(k * np.exp(-(((q[:, 0] - x) / a) ** 2 + ((q[:, 1] - y) / b) ** 2)) for x, y, a, b, k in ((M[425, 0] + 0.006, M[425, 1], 0.015, 0.009, 1.0), (M[205, 0] - 0.008, M[205, 1] - 0.006, 0.013, 0.012, 0.8), (M[199, 0] + 0.012, M[199, 1], 0.012, 0.007, 0.6), (-0.026, e + 0.045, 0.016, 0.008, 0.7)))
    d = f * np.clip(spot * (0.55 + 0.9 * fbm(P, 70)), 0, 1) * 0.42
    return c * (1 - d[:, None] * [0.75, 0.85, 0.95])

# ---- clothes ------------------------------------------------------------------------------------------------------------
jumper = Jumper(sk,
    Curve((0.76, 0.163), (0.84, 0.171), (0.95, 0.166), (1.05, 0.158), (1.15, 0.153), (1.21, 0.151), (1.26, 0.143), (1.3, 0.124), (1.335, 0.092), (1.365, 0.069), (1.45, 0.064)),
    Curve((0.76, 0.118), (0.84, 0.127), (0.95, 0.122), (1.1, 0.113), (1.2, 0.108), (1.26, 0.096), (1.3, 0.082), (1.345, 0.064), (1.45, 0.058)),
    Curve((0.76, 0.118), (0.84, 0.124), (0.95, 0.116), (1.05, 0.107), (1.18, 0.106), (1.26, 0.096), (1.3, 0.082), (1.34, 0.068), (1.45, 0.06)),
    Curve((0.76, 0.0), (1.05, 0.0), (1.2, -0.008), (1.3, -0.02), (1.345, -0.03), (1.45, -0.032)),
    hem=0.772, neck=(1.343, -0.03, 0.0655), arm=[0.044, 0.051, 0.0525, 0.051, 0.049, 0.042, 0.037], colour=PURPLE, baggy=0.01, long=0.014, inset=-0.03)
trousers = Trousers(sk, (Curve((0.8, 0.143), (0.9, 0.14), (0.99, 0.125)), Curve((0.8, 0.098), (0.9, 0.096), (0.99, 0.088)), Curve((0.8, 0.1), (0.9, 0.1), (0.99, 0.09))),
    [0.07, 0.07, 0.06, 0.055, 0.05, 0.049], hem=0.062, colour=CHARCOAL, x=0.076, bum=0.042, stack=0.0045)
shoes = lambda P: np.minimum(*(shoe(P, sk, s, 0.236, 0.043) for s in 'LR'))
lift = lambda y: np.interp(y, [0.92, 1.3], [0.95, 1.41])

def jumper_colour(P, N, collar=False):
    c = jumper.paint(P, N, collar); d = step(0.18, 0.6, fbm(P + 2, 7) + 0.3 * fbm(P, 34)) * 0.3; return c * (1 - d[:, None] * [0.75, 0.9, 1.15]) + srgb(0x2e2418) * d[:, None] * 0.25  # grubby

# ---- the rabbit ------------------------------------------------------------------------------------------------------------
RAB = np.array([0.0, 1.13, 0.166]); LEAN = rot(-0.12, 0.0, 0.1)
def rab(P): return (P - RAB) @ LEAN
def rabbit(P):
    q = rab(P); d = ell(q, [0, 0, 0], [0.05, 0.064, 0.04])
    d = smin(d, ell(q, [0, 0.098, 0.006], [0.041, 0.038, 0.036]), 0.012); d = smin(d, ell(q, [0, 0.088, 0.034], [0.02, 0.016, 0.014]), 0.01)
    for g in (-1, 1):
        ear = chain(q, [(g * 0.018, 0.125, 0.0), (g * 0.03, 0.165, -0.002), (g * 0.04, 0.195 if g > 0 else 0.178, 0.004 if g > 0 else 0.02)] + ([(g * 0.052, 0.155, 0.032)] if g < 0 else []), [0.011, 0.0135, 0.011] + ([0.009] if g < 0 else []), 0.006)
        d = smin(d, ear, 0.008)
        d = smin(d, chain(q, [(g * 0.04, 0.035, 0.012), (g * 0.062, 0.0, 0.03), (g * 0.058, -0.03, 0.04)], [0.016, 0.0145, 0.0135], 0.004), 0.007)
        d = smin(d, chain(q, [(g * 0.026, -0.045, 0.01), (g * 0.034, -0.085, 0.03), (g * 0.036, -0.112, 0.036)], [0.021, 0.0185, 0.0195], 0.004), 0.008)
    return d - 0.0014 * fbm(P, 60)
def rabbit_colour(P, N):
    q = rab(P); c = PLUSH * (1 + 0.16 * fbm(P, 28) + 0.14 * noise(P, 420) + 0.1 * noise(P, 160))[:, None]
    belly = step(1.0, 0.75, np.hypot(q[:, 0] / 0.036, (q[:, 1] + 0.004) / 0.048)) * (q[:, 2] > 0.01); c = c * (1 + 0.16 * belly)[:, None]
    seam = np.exp(-(q[:, 0] / 0.0013) ** 2) * (q[:, 1] < 0.045) * (q[:, 2] > 0) * 0.45; c = c * (1 - seam)[:, None]
    for x in (-0.0165, 0.0165):
        r = np.hypot(q[:, 0] - x, q[:, 1] - 0.106); b = (q[:, 2] > 0.02) & (r < 0.0062); lit = np.exp(-(np.hypot(q[:, 0] - x + 0.002, q[:, 1] - 0.108) / 0.0014) ** 2)
        c = np.where(b[:, None], srgb(0x15110f) + lit[:, None] * 0.5, c * (1 - 0.35 * np.exp(-((r - 0.007) / 0.0015) ** 2) * (q[:, 2] > 0.02))[:, None])
    nose = (np.hypot(q[:, 0] / 1.3, q[:, 1] - 0.094) < 0.0042) & (q[:, 2] > 0.03); c = np.where(nose[:, None], srgb(0x6e4543), c)
    mouth = (np.exp(-(q[:, 0] / 0.0009) ** 2) * (np.abs(q[:, 1] - 0.086) < 0.005)) * (q[:, 2] > 0.03); c = c * (1 - 0.6 * mouth)[:, None]
    patch = (np.abs(q[:, 0] - 0.024) < 0.012) & (np.abs(q[:, 1] + 0.022) < 0.011) & (q[:, 2] > 0); c = np.where(patch[:, None], srgb(0x6a5a62) * (1 + 0.12 * noise(P, 300))[:, None], c)  # mended
    return c

HEAD = lambda P: Weights(sk, len(P)).all('head')
pieces = [
    Piece('head', at.sdf(H.sdf), *at.box([-0.1, 1.385, -0.11], [0.1, 1.72, 0.145]), 0.0022, 4600, at.paint(face), at.weights(sk), 2.8, ao=0.45),
    Piece('hair', at.sdf(hair), *at.box([-0.115, 1.49, -0.165], [0.115, 1.74, 0.15]), 0.0025, 3000, at.paint(hair_colour), HEAD, 1.7, ao=0.6),
    Piece('loose', at.sdf(loose), *at.box([-0.1, 1.44, -0.17], [0.1, 1.75, 0.15]), 0.0019, 1100, at.paint(hair_colour), HEAD, 1.3, ao=0.3),
    Piece('jumper', jumper.sdf, [-0.62, 0.75, -0.18], [0.62, 1.4, 0.19], 0.0042, 3700, jumper_colour, jumper.weights((0.95, 0.78, 0.92), lift), 1.1),
    Piece('collar', jumper.collar, [-0.09, 1.28, -0.125], [0.09, 1.4, 0.07], 0.0021, 650, lambda P, N: jumper_colour(P, N, True), lambda P: Weights(sk, len(P)).all('chest').give('neck', np.full(len(P), 0.35)), 1.4),
    Piece('trousers', trousers.sdf, [-0.2, 0.05, -0.16], [0.2, 0.995, 0.15], 0.004, 2300, trousers.paint, trousers.weights, 0.85),
    Piece('shoes', shoes, [-0.17, -0.005, -0.12], [0.17, 0.12, 0.2], 0.003, 850, lambda P, N: shoe_colour(P, N, sk, SHOE, srgb(0x2f2b26), laces=srgb(0x7c756a)), lambda P: leg_weights(P, sk), 1.0),
]
for s in 'LR':
    hd = Hand(sk, s, 0.166, curl=1.5)
    pieces.append(Piece('hand' + s, hd.sdf, hd.lo, hd.hi, 0.0016, 900, hand_colour(hd, SKIN), hand_weights(hd, sk, s), 1.5))
pieces.append(Piece('rabbit', rabbit, [-0.12, 0.92, 0.09], [0.12, 1.33, 0.27], 0.0026, 1500, rabbit_colour, lambda P: Weights(sk, len(P)).all('chest'), 1.5))

if __name__ == '__main__': build(sys.argv, 'junie', sk, pieces, head=at.out(H.M))
