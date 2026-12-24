"""The Men in Black: no art of them, so they're made up: black suits, white shirts, black ties, sunglasses; pale, stern,
their hair cut short and side-parted. Three of them, no two alike: agent1 square-jawed, forties; agent2 long and gaunt;
agent3 older, heavy, going grey. Their faces are mixed from the family's measured ones and reshaped (head.Blend).

    python agents.py [out] [agent1 agent2 agent3]"""
import sys
import numpy as np
from kit import *
from head import Head, Blend, srgb
from parts import *
from clothes import *
import ellen, wyatt

PALE = srgb(0xbf9d8c); SUIT = srgb(0x202126); SHIRT = srgb(0xb9b9b3); TIE = srgb(0x121216); LEATHER = srgb(0x141315)

sk = Skeleton({'neck': (0, 1.455, 0), 'head': (0, 1.532, 0.01), 'shoulderL': (0.188, 1.415, -0.004), 'elbowL': (0.218, 1.135, -0.006), 'wristL': (0.232, 0.878, 0.016), 'hipL': (0.095, 0.92, 0), 'kneeL': (0.097, 0.5, 0.008), 'ankleL': (0.1, 0.085, -0.02)})

CURL = {}  # name + side: how shut that hand is (staff.py)
FACES_ = {}
def faces():
    """The two they're mixed from, in one skin."""
    if not FACES_:
        FACES_['e'] = Head('ellen', iris=0.0645, chin=1.482, window=ellen.WINDOW, skin=PALE, sharp=0.6)
        FACES_['w'] = Head('wyatt', iris=0.0645, chin=1.482, window=wyatt.WINDOW, skin=PALE, trim=(33, 25), sharp=0.55)
    return FACES_

def man(jaw=0.12, long=1.0, chin=0.0, nose=1.08, bridge=0.003, thin=0.72, brow=0.003, hollow=0.0, jowl=0.0, wide=1.0):
    """A man's face out of a mixed one: a broader, squarer jaw, a heavier brow set lower, a bigger nose, thinner lips."""
    def morph(M, h):
        x, y, z = M[:, 0].copy(), M[:, 1].copy(), M[:, 2].copy(); mouth = (M[13, 1] + M[14, 1]) / 2; base = M[2, 1]; ch = h.chin; eye = h.eye
        k = step(base + 0.012, mouth - 0.012, y); side = step(0.012, 0.045, np.abs(x)); x = x * (wide + jaw * k * (0.45 + 0.55 * side))
        x = x * (1 + 0.16 * np.exp(-((y - ch - 0.004) / 0.011) ** 2) * step(0.03, 0.006, np.abs(x)))  # the chin, square
        z = z + chin * np.exp(-(((y - ch - 0.012) / 0.016) ** 2 + (x / 0.022) ** 2)) + (jaw * 0.03) * k * side
        z = z + brow * np.exp(-((y - eye - 0.018) / 0.0085) ** 2) * step(0.055, 0.03, np.abs(x)) + bridge * np.exp(-(((y - eye + 0.008) / 0.02) ** 2 + (x / 0.0075) ** 2))
        n = np.exp(-(((y - base - 0.008) / 0.014) ** 2 + (x / 0.021) ** 2)); x = x * (1 + (nose - 1) * 1.6 * n); z = z + (nose - 1) * 0.045 * n
        z = z - hollow * np.exp(-(((np.abs(x) - 0.043) / 0.013) ** 2 + ((y - mouth - 0.012) / 0.017) ** 2)) + jowl * np.exp(-(((np.abs(x) - 0.04) / 0.014) ** 2 + ((y - mouth + 0.016) / 0.014) ** 2))
        ids = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 62, 292, 76, 306, 77, 307, 90, 320, 180, 404, 85, 315, 16, 184, 408, 74, 304, 73, 303, 72, 302, 11, 12, 15, 86, 316, 179, 403, 89, 319, 96, 325, 183, 407, 42, 272, 41, 271, 38, 268]
        y[ids] = mouth + (y[ids] - mouth) * thin; x[ids] *= 1.06
        for i in (70, 63, 105, 66, 107, 46, 53, 52, 65, 55, 300, 293, 334, 296, 336, 276, 283, 282, 295, 285): y[i] -= 0.0022
        y = np.where(y < eye, eye + (y - eye) * long, y); y = y + (ch - y[152]) * 1.0
        return np.column_stack([x, y, z])
    return morph

def hairline(up=0.066, corner=0.0, peak=0.0, temple=0.064):
    def line(h):
        e, c = h.eye, h.chin; half = [(0.0, e + up - peak), (0.022, e + up + 0.002), (0.041, e + up - 0.004 + corner), (0.054, e + up - 0.02 + corner * 0.6), (temple - 0.003, e + 0.028), (temple + 0.001, e + 0.006), (temple + 0.004, e - 0.022), (0.073, e - 0.05), (0.066, c + 0.03), (0.045, c), (0.02, c - 0.013)]
        return np.array(half + [(0.0, c - 0.016)] + [(-x, y) for x, y in half[:0:-1]])
    return line

# ---- short hair, side-parted -----------------------------------------------------------------------------------------------
class Cut:
    """part: how far to a side it's parted (+ his left); lift: how high it stands on top; side: how thick at the sides;
    grey: how grey, most at the temples."""
    def __init__(self, H, colour, part=0.03, lift=0.012, side=0.006, grey=0.0, back=0.0):
        self.H, self.colour, self.part, self.lift, self.side, self.grey, self.back = H, colour, part, lift, side, grey, back

    def lie(self, P):
        """Across the hairs, along them, and how much each point's on the top."""
        H = self.H; g = np.sign(self.part) or 1; x, y, z = P[:, 0] - self.part, P[:, 1] - H.eye, P[:, 2]; top = step(0.055, 0.085, y + 0.25 * np.maximum(0, -z - 0.03))
        over = -x * g; across_top = z * 0.92 + np.abs(x) * (0.42 + self.back); across_side = z * 0.88 + y * 0.42 
        return across_top * top + across_side * (1 - top), np.where(top > 0.5, x, y), top, over

    def locks(self, P):
        a, l, top, _ = self.lie(P); return 0.55 * np.sin(a * 330 + 2.2 * np.sin(a * 90) + l * 9) + 0.45 * np.sin(a * 610 + 1.7 + l * 14)

    def sdf(self, P):
        H = self.H; l = self.locks(P); a, u, top, over = self.lie(P); w = H.on(H.win, P) + 0.0011 * l; w = np.where(P[:, 2] < 0.028, np.maximum(w, 0.028 - P[:, 2] - 0.012), w)
        t = -0.0025 + (self.side + 0.0015) * step(-0.002, 0.009, w) + 0.0045 * step(0.012, 0.05, w) * top
        sweep = step(0.0, 0.018, over) * step(0.11, 0.04, over); t += top * step(0.0, 0.012, w) * (self.lift * (0.35 + 0.65 * sweep) * (0.72 + 0.28 * step(-0.05, 0.05, P[:, 2])) + 0.0011 * l)
        t -= 0.0045 * np.exp(-(over / 0.0022) ** 2) * top * step(-0.06, -0.03, P[:, 2])
        d = H.bare(P) - t; e = H.ear_y
        low = np.interp(P[:, 2], [-0.11, -0.075, -0.035, -0.022, 0.012, 0.022, 0.035, 0.06], [H.chin + 0.045, H.chin + 0.05, e - 0.012, e + 0.022, e + 0.024, e - 0.012, e - 0.012, e + 0.02]) + 0.0012 * l
        return smax(d, low - P[:, 1], 0.004) * 0.92

    def paint(self, P, N):
        a, l, top, over = self.lie(P); A = np.column_stack([a * 3.1, l * 0.12, a * 0]); s = 0.55 * noise(A, 90) + 0.45 * noise(A + 5, 230); sheen = np.exp(-((N[:, 1] - 0.72) / 0.18) ** 2) * 0.5
        c = self.colour * (1 + 0.42 * s + 0.12 * self.locks(P) + sheen * (0.7 + 0.6 * s))[:, None]
        g = np.clip(self.grey * (0.35 + 0.9 * (1 - top)) * (0.8 + 0.7 * s), 0, 0.9)[:, None]; c = c * (1 - g) + srgb(0x85837f) * (0.85 + 0.35 * s)[:, None] * g
        return c * (1 - 0.45 * np.exp(-(over / 0.0018) ** 2) * top * (P[:, 2] > -0.05))[:, None]

# ---- sunglasses ------------------------------------------------------------------------------------------------------------
class Shades:
    def __init__(self, H, w=0.0262, h=0.0192, metal=0.0):
        self.H = H; self.w, self.h = w, h; self.y = H.eye - 0.0015; self.x = 0.0335; e = np.array([[x, y, 0] for x in np.linspace(-0.055, 0.055, 23) for y in np.linspace(self.y - h, self.y + h, 9)]); out = H.on(H.Z, e) + self.wrap(e[:, 0]); self.z = np.percentile(np.where(np.abs(e[:, 0]) > 0.012, out, 0), 97) + 0.0032
    def wrap(self, x): return 3.4 * x * x
    def frame(self, P):
        q = P.copy(); q[:, 0] = np.abs(q[:, 0]); d = q[:, 2] - self.z + self.wrap(q[:, 0]); x, y = q[:, 0] - self.x, q[:, 1] - self.y; x = x - 0.10 * y
        a, b = x / self.w, (y + 0.0012 * step(0, -1, x / self.w)) / self.h; k = (np.abs(a) ** 3.4 + np.abs(b) ** 3.4) ** (1 / 3.4); return q, d, (k - 1) * min(self.w, self.h) * 1.05
    def sdf(self, P):
        q, d, r = self.frame(P); lens = smax(np.abs(d) - 0.0011, r, 0.0008); rim = np.hypot(np.maximum(np.abs(d) - 0.0008, 0), r) - 0.0016
        bar = chain(q, [(0, self.y + 0.0075, self.z), (self.x - self.w * 0.93, self.y + 0.0055, self.z - self.wrap(0.009))], [0.0017, 0.0017]); hx = self.x + self.w * 0.99; hz = self.z - self.wrap(hx); e = self.H.ear_y
        side = self.H.cr[1][0] + 0.0035; arm = chain(q, [(hx, self.y + 0.0095, hz), (hx + 0.0045, self.y + 0.0095, hz - 0.005), (side, self.y + 0.008, 0.03), (side + 0.001, e + 0.0225, 0.0), (side - 0.001, e + 0.012, -0.022)], [0.0024, 0.0024, 0.0019, 0.0018, 0.0018])
        return np.minimum(np.minimum(np.minimum(lens, rim), bar), arm)
    def paint(self, P, N):
        q, d, r = self.frame(P); glass = (r < -0.0012) & (np.abs(d) < 0.004); g = np.where(P[:, 0] > 0, 1, -1); u = (P[:, 0] - g * self.x) / self.w; v = (P[:, 1] - self.y) / self.h
        sky = step(-0.2, 1.1, v) * 0.055; band = np.exp(-((u * 0.7 + v * 0.75 - 0.42) / 0.17) ** 2) * 0.10 + np.exp(-((u * 0.7 + v * 0.75 + 0.02) / 0.05) ** 2) * 0.045
        c = np.array([0.028, 0.029, 0.033]) + (sky + band)[:, None] * [0.82, 0.93, 1.05]; f = np.array([0.05, 0.05, 0.054]) * (1 + 1.8 * step(0.4, 0.95, N[:, 1]))[:, None]
        return np.where(glass[:, None], c, f)

# ---- the three -------------------------------------------------------------------------------------------------------------
def heads():
    f = faces(); black, brown, iron = srgb(0x1a1614), srgb(0x2a1e17), srgb(0x2b2927)
    one = Blend([(f['e'], 0.6), (f['w'], 0.4)], man(jaw=0.17, chin=0.004, nose=1.1, brow=0.004), hairline(0.065), PALE, neck=0.057, cranium={'r': [0.0755, 0.083, 0.098]}, age=1.1, beard=0.55, brow=(black, 1.05), mouth=0.5)
    two = Blend([(f['e'], 0.3), (f['w'], 0.7)], man(jaw=0.05, long=1.07, chin=0.003, nose=1.12, bridge=0.0045, thin=0.62, brow=0.0045, hollow=0.0045, wide=0.97), hairline(0.07, 0.006, 0.003, temple=0.0625), srgb(0xc3a596), neck=0.053, cranium={'r': [0.073, 0.084, 0.098]}, lips=(0.48, 0.33, 0.31), age=0.9, beard=0.75, brow=(brown, 0.9), mouth=0.6)
    three = Blend([(f['e'], 0.75), (f['w'], 0.25)], man(jaw=0.21, long=0.985, chin=0.002, nose=1.2, bridge=0.002, thin=0.7, brow=0.0035, jowl=0.0045, wide=1.03), hairline(0.073, 0.011, 0.007), srgb(0xb98f7f), neck=0.061, cranium={'r': [0.0775, 0.083, 0.099]}, lips=(0.5, 0.32, 0.29), age=1.7, beard=0.45, brow=(srgb(0x3a3734), 1.1), mouth=0.5)
    return {'agent1': (one, Cut(one, black, part=0.03, lift=0.0115), Shades(one)),
            'agent2': (two, Cut(two, brown, part=-0.026, lift=0.0095, side=0.005, back=0.35), Shades(two, w=0.0245, h=0.0172)),
            'agent3': (three, Cut(three, iron, part=0.034, lift=0.0075, side=0.0055, grey=0.75), Shades(three, w=0.027, h=0.0185))}

def pieces(name, H, cut, shades):
    big = {'agent1': 1.0, 'agent2': 0.955, 'agent3': 1.07}[name]; at = Placed(1.045, 1.484); wide = lambda c, k=big: (lambda y: c(y) * k)
    half = Curve((0.76, 0.178), (0.85, 0.176), (0.95, 0.168), (1.05, 0.159), (1.12, 0.159), (1.22, 0.172), (1.31, 0.184), (1.37, 0.187), (1.41, 0.178), (1.435, 0.148), (1.455, 0.106), (1.475, 0.076), (1.52, 0.066))
    front = Curve((0.76, 0.12), (0.88, 0.12), (1.0, 0.114), (1.1, 0.112), (1.2, 0.121), (1.29, 0.125), (1.36, 0.113), (1.42, 0.086), (1.46, 0.066), (1.52, 0.057)); back = Curve((0.76, 0.13), (0.88, 0.132), (0.98, 0.118), (1.08, 0.105), (1.24, 0.114), (1.35, 0.112), (1.42, 0.09), (1.46, 0.075), (1.52, 0.066))
    belly = {'agent1': 1.0, 'agent2': 0.95, 'agent3': 1.13}[name]
    suit = Suit(sk, wide(half), wide(front, belly), wide(back), Curve((0.76, 0.0), (1.1, 0.0), (1.3, -0.012), (1.42, -0.02), (1.52, -0.022)), SUIT, SHIRT, TIE)
    trousers = Trousers(sk, (wide(Curve((0.8, 0.152), (0.9, 0.15), (0.99, 0.138))), wide(Curve((0.8, 0.1), (0.9, 0.098), (0.99, 0.092)), belly), wide(Curve((0.8, 0.104), (0.9, 0.106), (0.99, 0.092)))),
        [0.07, 0.078, 0.069, 0.064, 0.06, 0.06], x=0.083, bum=0.047, hem=0.036, colour=SUIT * 0.94, stack=0.0025, crease=True)
    shoes = lambda P: np.minimum(*(shoe(P, sk, s, 0.275, 0.0425) for s in 'LR')); skull = lambda P: Weights(sk, len(P)).all('head')
    out = [Piece('head', at.sdf(H.sdf), *at.box([-0.105, 1.385, -0.115], [0.105, 1.73, 0.15]), 0.002, 4300, at.paint(lambda P, N: H.paint(P, N, cut.paint)), at.weights(sk), 3.1, ao=0.45),
           Piece('hair', at.sdf(cut.sdf), *at.box([-0.11, 1.5, -0.14], [0.11, 1.75, 0.13]), 0.0023, 1900, at.paint(cut.paint), skull, 1.7, ao=0.5),
           Piece('shades', at.sdf(shades.sdf), *at.box([-0.095, H.eye - 0.04, -0.035], [0.095, H.eye + 0.035, 0.135]), 0.00125, 1100, at.paint(shades.paint), skull, 1.5, ao=0.2)]
    out += suit.pieces()
    out += [Piece('trousers', trousers.sdf, [-0.22, 0.025, -0.17], [0.22, 0.995, 0.17], 0.0042, 1900, trousers.paint, trousers.weights, 0.75),
            Piece('shoes', shoes, [-0.18, -0.005, -0.12], [0.18, 0.12, 0.24], 0.0031, 700, lambda P, N: shoe_colour(P, N, sk, LEATHER, srgb(0x0c0b0b)) * (1 + 1.3 * step(0.5, 0.95, N[:, 1]))[:, None], lambda P: leg_weights(P, sk), 0.7)]
    for s in 'LR':
        hd = Hand(sk, s, 0.187, curl=CURL.get(name + s, 2.1)); out.append(Piece('hand' + s, hd.sdf, hd.lo, hd.hi, 0.0017, 800, hand_colour(hd, H.skin * [0.98, 0.97, 0.96]), hand_weights(hd, sk, s), 1.4))
    return out

if __name__ == '__main__':
    every = heads(); who = sys.argv[2:] or list(every)
    for name in who: build([sys.argv[0]] + sys.argv[1:2], name, sk, pieces(name, *every[name]))
