"""Ellen (docs/concept-art/ellen-2.jpg): about forty; brown hair pulled back into a low knot; a forest green work coat,
buttoned, to the lower thigh; a navy skirt to just below the knee, dark wool tights (Dec 22: her legs were bare, as in
the art, and sat down in a dark room it looked like she'd nothing on under her coat), low brown boots."""
import sys, math
import numpy as np
from kit import *
from head import Head, Blend, srgb
from parts import *

SKIN = srgb(0xc99d83); HAIR = srgb(0x35241a); COAT = srgb(0x3a5032); NAVY = srgb(0x26324c); BOOT = srgb(0x33251b)

# The hair's edge round her face, in the picture's pixels (from the crown's middle, down her right side, up her left).
D = lambda *q: [(x / 2.0667 + 400, y / 2.0667 + 240) for x, y in q]
WINDOW = D((310, 172), (280, 178), (250, 193), (222, 226), (203, 270), (192, 320), (176, 372), (186, 430), (205, 475), (240, 512), (280, 530), (310, 535), (345, 528), (385, 508), (415, 470), (436, 425), (444, 372), (432, 322), (424, 272), (402, 226), (372, 192), (340, 176))

sk = Skeleton({'shoulderL': (0.168, 1.402, -0.006), 'elbowL': (0.196, 1.128, -0.008), 'wristL': (0.21, 0.878, 0.014), 'hipL': (0.09, 0.92, 0), 'kneeL': (0.086, 0.5, 0.008), 'ankleL': (0.084, 0.085, -0.02)})
DRAWN = Head('ellen', iris=0.0645, chin=1.482, window=WINDOW, skin=SKIN, sharp=0.6, clear=0.9)

def softer(M, h):
    """Dec 27 (Aaron: "make her just look a little bit more feminine", "not much"): the face in the picture, with a finer jaw
    and chin, her eyes a little larger, the brows lifted off them, a smaller nose, fuller lips with their corners up."""
    x, y, z = M[:, 0].copy(), M[:, 1].copy(), M[:, 2].copy(); g = lambda v, at, w: np.exp(-((v - at) / w) ** 2)
    ax, s = np.abs(x), np.sign(x); my = (M[13, 1] + M[14, 1]) / 2; nose = M[2, 1]; cx = (abs(M[61, 0]) + abs(M[291, 0])) / 2
    dx, dy, dz = np.zeros(len(M)), np.zeros(len(M)), np.zeros(len(M))
    # The jaw and the chin: in, most at its corners; the cheekbones left where they are.
    k = np.interp(y - h.chin, [-0.02, 0.0, 0.018, 0.040, 0.062, 0.082], [0.120, 0.120, 0.130, 0.105, 0.045, 0.0]); dx -= x * k * step(0.004, 0.024, ax)
    dy += 0.0022 * g(y, h.chin, 0.014) * step(0.05, 0.02, ax)
    # The eyes, about each one's middle.
    for i in (468, 473):
        ex, ey = M[i, :2]; f = np.exp(-(((x - ex) / 0.023) ** 2 + ((y - ey) / 0.0125) ** 2) ** 2); dx += (x - ex) * 0.085 * f; dy += (y - ey) * 0.20 * f
        out = (x - ex) * np.sign(ex); dy += 0.0009 * np.exp(-(((out - 0.0135) / 0.006) ** 2 + ((y - ey) / 0.006) ** 2))  # their outer corners up
    # The brows up, their outer half most (an arch, not a line across), and finer.
    brow = np.mean(M[[105, 66, 334, 296, 53, 52, 283, 282], 1]); b = g(y, brow, 0.0085) * step(0.062, 0.050, ax)
    dy += b * (0.0022 + 0.0014 * g(ax, 0.040, 0.013)) - (y - brow) * 0.34 * g(y, brow, 0.007) * step(0.062, 0.050, ax)
    # The nose: narrower at its wings, its tip a little up and back.
    n = np.exp(-((y - nose - 0.006) / 0.013) ** 2) * step(0.024, 0.016, ax); dx -= x * 0.21 * n; dy += 0.0019 * g(y, nose + 0.004, 0.009) * step(0.022, 0.010, ax); dz -= 0.0016 * g(y, nose + 0.006, 0.010) * step(0.014, 0.004, ax)
    br = g(y, h.eye - 0.004, 0.016) * step(0.012, 0.004, ax); dx -= x * 0.13 * br
    # The lips: fuller, forward; the corners up.
    l = np.exp(-(((ax) / (cx * 0.95)) ** 4)) * g(y, my, 0.0125); dy += (y - my) * 0.20 * l; dx += x * 0.05 * l; dz += 0.0013 * np.exp(-((ax / (cx * 0.7)) ** 2)) * g(y, my, 0.009)
    dy += 0.0027 * np.exp(-(((ax - cx) / 0.009) ** 2 + ((y - my) / 0.009) ** 2))
    # A little fullness high on the cheeks.
    dz += 0.0013 * np.exp(-(((ax - 0.041) / 0.014) ** 2 + ((y - h.eye + 0.030) / 0.013) ** 2))
    return np.column_stack([x + dx, y + dy, z + dz])

class Soft(Blend):
    def look(self, P):
        """The picture's skin, with less of its frown: the brows' inner ends lighter, the shade across her forehead and beside her mouth gone."""
        c = super().look(P); M = self.M; ax, y = np.abs(P[:, 0]), P[:, 1]; brow = M[[107, 336, 55, 285], 1].mean()
        k = 0.55 * np.exp(-((ax - 0.0125) / 0.0075) ** 2 - ((y - brow) / 0.0085) ** 2)
        k = np.maximum(k, 0.7 * step(brow + 0.008, brow + 0.017, y) * step(brow + 0.055, brow + 0.040, y))
        my, cx = (M[13, 1] + M[14, 1]) / 2, abs(M[61, 0]); k = np.maximum(k, 0.85 * step(cx + 0.0005, cx + 0.0055, ax) * step(M[2, 1] + 0.004, M[2, 1] - 0.004, y)); return c + (self.skin - c) * k[:, None]

H = Soft([(DRAWN, 1.0)], softer, lambda h: DRAWN.metres(WINDOW), SKIN, neck=0.0485, lips=(0.62, 0.30, 0.285), age=0.2, nape=0.02, iris_colour=0x4a3222)
H.clear = 0.9; H.rested = 0.55

# ---- hair -----------------------------------------------------------------------------------------------------------
KNOT = np.array([0, 1.562, -0.108])
def phi_of(P):
    pole = np.array([0, 1.60, 0.10]) - KNOT; pole /= np.linalg.norm(pole)
    q = P - KNOT; r = q - (q @ pole)[:, None] * pole; return np.arctan2(r[:, 0], r[:, 1])
def hair(P):
    w = H.on(H.win, P)
    t = -0.003 + 0.0135 * step(-0.004, 0.032, np.maximum(w, -P[:, 2] - 0.012))  # it comes up out of the skin at its edge
    t += 0.0055 * step(0.010, 0.050, w) * step(1.640, 1.690, P[:, 1]) * step(-0.11, -0.02, P[:, 2] + 0.02)  # (fuller over the crown: Dec 27)
    t += 0.0072 * np.exp(-((P[:, 1] - H.ear_y - 0.012) / 0.034) ** 2 - ((P[:, 2] + 0.01) / 0.045) ** 2)  # over the top of the ear
    d = H.base(P) - t + 0.0006 * np.sin(phi_of(P) * 26 + 2 * np.sin(phi_of(P) * 7)) * step(0.01, 0.03, w)
    low = 1.567 + np.clip(P[:, 2], -0.12, 0.02) * 0.72  # over the top half of the ear, down to the nape
    d = smax(d, low - P[:, 1], 0.008)
    knot = ell(P, KNOT, [0.036, 0.033, 0.027]); a = np.arctan2(P[:, 1] - KNOT[1], P[:, 0]); r = np.hypot(P[:, 1] - KNOT[1], P[:, 0])
    knot += 0.0022 * np.sin(a * 2 + r * 210)  # wound round
    return smin(d, knot, 0.007)

def hair_colour(P, N):
    # Combed back from the hairline to the knot: each strand is a line of longitude between them.
    pole = np.array([0, 1.60, 0.10]) - KNOT; pole /= np.linalg.norm(pole)
    q = P - KNOT; along = q @ pole; r = q - along[:, None] * pole
    phi = np.arctan2(r[:, 0], r[:, 1])
    k = np.linalg.norm(P - KNOT, axis=1) < 0.043
    phi = np.where(k, np.hypot(P[:, 0], P[:, 1] - KNOT[1]) * 60 + np.arctan2(P[:, 1] - KNOT[1], P[:, 0]) * 0.6, phi)
    A = np.column_stack([np.cos(phi) * 1.0, np.sin(phi) * 1.0, along * 0.35])
    s = 0.55 * noise(A, 38) + 0.45 * noise(A + 5, 95)
    sheen = np.exp(-((N[:, 1] - 0.72) / 0.2) ** 2) * 0.35
    return HAIR * (1 + 0.42 * s + sheen * (0.7 + 0.6 * s))[:, None] * (1 + 0.12 * noise(A + 11, 9))[:, None]

# ---- the coat --------------------------------------------------------------------------------------------------------
half = Curve((0.56, 0.218), (0.7, 0.206), (0.8, 0.196), (0.9, 0.183), (1.0, 0.163), (1.08, 0.146), (1.15, 0.146), (1.25, 0.158), (1.33, 0.164), (1.38, 0.158), (1.41, 0.13), (1.435, 0.09), (1.455, 0.068), (1.48, 0.062))
front = Curve((0.56, 0.146), (0.7, 0.136), (0.8, 0.127), (0.9, 0.117), (1.0, 0.105), (1.08, 0.098), (1.15, 0.104), (1.23, 0.121), (1.29, 0.121), (1.35, 0.103), (1.4, 0.078), (1.44, 0.06), (1.48, 0.052))
back = Curve((0.56, 0.146), (0.7, 0.136), (0.8, 0.128), (0.9, 0.121), (1.0, 0.108), (1.08, 0.092), (1.15, 0.092), (1.25, 0.1), (1.35, 0.098), (1.4, 0.082), (1.44, 0.066), (1.48, 0.06))
mid = Curve((0.56, 0.0), (1.1, 0.0), (1.3, -0.012), (1.42, -0.018), (1.48, -0.02))

def drape(P):
    """The coat's own folds (metres, out +): long soft ones widening down its skirts, creases in at the waist."""
    y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2])
    lowr = step(1.02, 0.6, y)
    long = np.sin(a * 7 + 0.9 * np.sin(y * 5) + 1.1) * 0.0036 + np.sin(a * 12 + 2.2 + y * 3) * 0.0015
    waist = np.exp(-((y - 1.075) / 0.05) ** 2) * np.sin(y * 210 + 5 * np.sin(a * 2.0) + a * 3) * 0.0016
    return long * lowr + waist + 0.0018 * fbm(P * [1, 0.6, 1], 16)

def body(P):
    d = loft(P, half, front, back, 0.585, 1.47, mid)
    return d - drape(P)

def sleeve(P, s):
    S, E, W = sk['shoulder' + s], sk['elbow' + s], sk['wrist' + s]
    top = S + [-0.022 * (1 if s == 'L' else -1), -0.016, 0]
    d = chain(P, [top, S + (E - S) * 0.2, S + (E - S) * 0.5, E, E + (W - E) * 0.55, W - (W - E) * 0.02], [0.05, 0.0545, 0.054, 0.05, 0.046, 0.041], 0.02)
    ax = (E - S) / np.linalg.norm(E - S); t = (P - S) @ ax; r = P - S - t[:, None] * ax
    a = np.arctan2(r @ np.cross(ax, [0, 0, 1]), r[:, 2]); L = np.linalg.norm(E - S)
    crease = np.exp(-((t - L) / 0.045) ** 2) * np.sin(t * 190 + np.cos(a) * 2.2) * 0.0024 + np.exp(-((t - L * 2) / 0.06) ** 2) * np.sin(t * 170 + a) * 0.0016
    d = d - crease - 0.0016 * fbm(P, 22)
    return smax(d, (P - W) @ ax + 0.004, 0.005)

SLIT = 0.9
def coat(P):
    d = body(P)
    for s in 'LR': d = smin(d, sleeve(P, s), 0.03)
    # Open below the last button, the skirt showing; and at the neck.
    y = P[:, 1]; w = np.maximum(0, SLIT - y) * 0.13
    slit = np.maximum(np.abs(P[:, 0] - 0.004) - w, 0.075 - P[:, 2])
    d = np.where(y < SLIT + 0.02, smax(d, -slit, 0.004), d)
    lap = step(0.002, 0.006, P[:, 0]) * step(0.05, 0.08, P[:, 2]) * step(SLIT - 0.02, SLIT + 0.05, y)  # her left side over her right
    vee = np.maximum(np.abs(P[:, 0]) - np.maximum(0, y - 1.412) * 0.62, 0.02 - P[:, 2])
    return smax(d - lap * 0.0022, -vee, 0.004)

COLLAR = [(0.004, 1.41), (0.02, 1.438), (0.048, 1.482), (0.082, 1.475), (0.1, 1.436), (0.063, 1.372)]
def collar(P):
    d = np.abs(smin(body(P), loft(P, half, front, back, 1.3, 1.5, mid), 0.01) - 0.0065) - 0.0036
    x, y = np.abs(P[:, 0]), P[:, 1]
    flap = polygon(np.column_stack([x, y]), COLLAR)
    flap = np.where(P[:, 2] > -0.015, flap, np.maximum(1.434 - y, y - 1.486))
    flap = np.where(P[:, 2] > -0.015, flap, np.maximum(flap, x - 0.1))
    band = tube_band(P, [0, 1.472, -0.02], 0.0585, 0.0625, 0.016, tilt=-0.32) 
    band = smax(band, -(np.maximum(x - 0.046, 0.0 - P[:, 2])), 0.003)
    return smin(smax(d, flap, 0.003), band, 0.006)

def coat_colour(P, N):
    y, x, z = P[:, 1], P[:, 0], P[:, 2]
    def h(Q):
        a = np.arctan2(Q[:, 0], Q[:, 2])
        return 0.0026 * fbm(Q * [1, 0.35, 1], 26) + 0.0007 * fbm(Q + 3, 75, 2) + step(1.0, 0.65, Q[:, 1]) * 0.003 * np.sin(a * 17 + 1.5 * np.sin(Q[:, 1] * 9))
    c = COAT * (1 + 0.10 * fbm(P, 9) + 0.05 * noise(P, 240) + 0.05 * noise(P * [1, 3, 1], 420))[:, None]
    c = c * relief(P, N, h, 30)[:, None]
    body_ = np.abs(x) < half(y) + 0.02
    F = body_ & (z > 0.03)
    line = lambda d, w: np.exp(-(d / w) ** 2)
    dark = np.zeros(len(P)); light = np.zeros(len(P))
    m = F & (y < 1.4); dark += m * line(x - 0.004, 0.0028) * 0.75; light += m * line(x - 0.0085, 0.003) * 0.12; dark += m * line(x + 0.022, 0.0014) * 0.3
    # Patch pockets on its skirts, a flap over each.
    px, py = np.abs(x) - 0.118 + (0.76 - y) * 0.05, y - 0.79
    box = np.maximum(np.abs(px) - 0.052, np.abs(py) - 0.062); m = F & (y < 0.95)
    dark += m * line(box, 0.0022) * 0.5; dark += m * (np.abs(px) < 0.053) * line(py - 0.036, 0.0026) * 0.65; light += m * (np.abs(px) < 0.053) * line(py - 0.043, 0.004) * 0.12
    dark += m * line(box + 0.006, 0.0011) * 0.22
    # Seams: down from the shoulders over the bust, the hem's stitching, the cuffs.
    dark += F * (y > 0.95) * (y < 1.37) * line(np.abs(x) - 0.088 - 0.02 * np.cos((y - 1.2) * 9), 0.0016) * 0.35
    dark += body_ * line(y - 0.612, 0.0016) * 0.35
    for s in 'LR':
        W, E = sk['wrist' + s], sk['elbow' + s]; e = (W - E) / np.linalg.norm(W - E); t = (P - W) @ e
        far = np.linalg.norm(P - W - t[:, None] * e, axis=1) < 0.07; dark += far * line(t + 0.032, 0.0018) * 0.5; dark += far * step(-0.006, 0.0, t) * 0.5
    c = c * np.clip(1 - dark + light, 0.15, 1.4)[:, None]
    for by in (1.352, 1.245, 1.138, 1.031, 0.924): c = button(c, P, F, 0.013, by, 0.0088, srgb(0x1d1812))
    # Rubbed at the hem and grubby below; its inside's dark.
    c = c * (1 - 0.18 * step(0.72, 0.58, y) * (0.6 + 0.4 * fbm(P, 30)))[:, None]
    under = step(-0.75, -0.95, N[:, 1]) * (y < 0.62); c = c * (1 - 0.7 * under)[:, None]
    neck = (z > 0.0) & (np.abs(x) < np.maximum(0, y - 1.412) * 0.62 + 0.002) & (y > 1.412) & (np.abs(body(P)) < 0.004)
    return np.where(neck[:, None], srgb(0x23271f) * (1 + 0.1 * noise(P, 200))[:, None], c)

# ---- the skirt, legs, boots, hands --------------------------------------------------------------------------------------
def skirt(P):
    a = np.arctan2(P[:, 0], P[:, 2]); k = step(0.8, 0.42, P[:, 1])
    d = loft(P, Curve((0.4, 0.199), (0.6, 0.188), (0.8, 0.172), (0.95, 0.15)), Curve((0.4, 0.143), (0.6, 0.131), (0.8, 0.112), (0.95, 0.092)), Curve((0.4, 0.143), (0.6, 0.131), (0.8, 0.114), (0.95, 0.095)), 0.405, 0.95, power=2.1, edge=0.006)
    d -= k * (0.0038 * np.sin(a * 8 + 0.6) + 0.002 * np.sin(a * 13 + 2))
    hollow = np.maximum(P[:, 1] - 0.57, 0)  # open underneath, up past her knees
    return smax(d, -smax(d + 0.007, hollow, 0.004), 0.003)

def skirt_colour(P, N):
    a = np.arctan2(P[:, 0], P[:, 2])
    h = lambda Q: 0.004 * np.sin(np.arctan2(Q[:, 0], Q[:, 2]) * 21 + np.sin(Q[:, 1] * 8)) * step(0.8, 0.45, Q[:, 1]) + 0.003 * fbm(Q * [1, 0.4, 1], 30)
    c = NAVY * (1 + 0.1 * fbm(P, 14) + 0.07 * noise(P, 300) + 0.10 * np.sin(a * 8 + 0.6) * step(0.8, 0.45, P[:, 1]))[:, None] * relief(P, N, h, 28)[:, None]
    under = (step(0.6, 0.63, P[:, 1]) * step(0.05, 0.02, P[:, 2]))[:, None]; c = c * (1 - under) + COAT * 0.7 * under  # (under the coat: as the coat, where a stride brings it through)
    return c * (1 - 0.35 * np.exp(-((P[:, 1] - 0.425) / 0.0018) ** 2) - 0.6 * step(-0.7, -0.95, N[:, 1]))[:, None]

def legs(P):
    d = None
    for s in 'LR':
        K, A = sk['knee' + s], sk['ankle' + s]; x = 1 if s == 'L' else -1
        g = chain(P, [K + [x * 0.012, 0.09, 0.004], K, K + (A - K) * 0.3 + [0, 0, -0.008], A + [0, 0.1, -0.004], A + [0, -0.02, 0.0]], [0.036, 0.049, 0.047, 0.031, 0.034], 0.02)
        g = smin(g, ell(P, K + (A - K) * 0.3 + [x * 0.004, 0, -0.026], [0.038, 0.095, 0.036]), 0.022)
        g = smin(g, ell(P, K + [0, 0.005, 0.028], [0.03, 0.036, 0.024]), 0.015)
        d = g if d is None else np.minimum(d, g)
    return d

def legs_colour(P, N):
    rib = np.sin(np.arctan2(P[:, 0] - np.sign(P[:, 0]) * 0.09, P[:, 2]) * 26)
    c = srgb(0x2e2e34) * (1 + 0.08 * fbm(P, 24) + 0.05 * noise(P, 500) + 0.05 * rib)[:, None] * (1 + 0.16 * step(0.3, 0.9, N[:, 2]))[:, None]
    under = step(0.5, 0.525, P[:, 1])[:, None]; return c * (1 - under) + NAVY * 0.6 * under  # (up in the skirt: as the skirt)

boots = lambda P: np.minimum(shoe(P, sk, 'L', 0.238, 0.04, shaft=0.128, r=0.037), shoe(P, sk, 'R', 0.238, 0.04, shaft=0.128, r=0.037))
boots_colour = lambda P, N: shoe_colour(P, N, sk, BOOT, srgb(0x17120e), laces=srgb(0x4a3a2c))

def skirt_weights(P):
    """With her thighs; its hem, below the knee, hangs with the shins, so it drapes when she sits."""
    w = trunk_weights(P, sk, SEAT); k = step(0.53, 0.42, P[:, 1]) * 0.75; side = step(-0.045, 0.045, P[:, 0])
    return w.give('kneeL', k * side).give('kneeR', k * (1 - side) / np.maximum(1 - k * side, 1e-6))

SEAT = (0.95, 0.76, 1.0)  # the coat's skirts and the skirt go with her thighs, together, so she can sit in them
pieces = [
    Piece('head', H.sdf, [-0.1, 1.385, -0.11], [0.1, 1.72, 0.145], 0.0017, 5200, lambda P, N: H.paint(P, N, hair_colour), lambda P: head_weights(P, sk), 3.3, ao=0.45),
    Piece('hair', hair, [-0.1, 1.49, -0.15], [0.1, 1.73, 0.12], 0.002, 2500, hair_colour, lambda P: Weights(sk, len(P)).all('head'), 1.9),
    Piece('coat', coat, [-0.62, 0.57, -0.18], [0.62, 1.49, 0.19], 0.0044, 4800, coat_colour, lambda P: trunk_weights(P, sk, SEAT), 1.0),
    Piece('collar', collar, [-0.13, 1.35, -0.11], [0.13, 1.51, 0.12], 0.0019, 1300, coat_colour, lambda P: trunk_weights(P, sk), 1.2),
    Piece('skirt', skirt, [-0.24, 0.39, -0.18], [0.24, 0.96, 0.18], 0.0036, 1700, skirt_colour, skirt_weights, 0.9),
    Piece('legs', legs, [-0.17, 0.05, -0.11], [0.17, 0.66, 0.09], 0.0034, 1100, legs_colour, lambda P: leg_weights(P, sk), 0.9),
    Piece('boots', boots, [-0.16, -0.005, -0.12], [0.16, 0.27, 0.23], 0.003, 1100, boots_colour, lambda P: leg_weights(P, sk), 1.0),
]
for s in 'LR':
    hd = Hand(sk, s, 0.172, curl=1.7)
    pieces.append(Piece('hand' + s, hd.sdf, hd.lo, hd.hi, 0.0016, 1000, hand_colour(hd, SKIN), hand_weights(hd, sk, s), 1.7))

if __name__ == '__main__': build(sys.argv, 'ellen', sk, pieces, head=H.M)
