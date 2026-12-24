"""The programme's own people, for its training film (opening.training, Dec 24): everyone smiling at the lens a second too
long. staff1: one of the Men in Black (agent1), pleased; staff2: a woman in a grey suit; staff3: an older man in a white lab
coat. Their faces are mixed and reshaped as the agents' are (agents.py), then smiled.

    python staff.py [out] [staff1 staff2 staff3]"""
import sys
import numpy as np
from kit import *
from head import Blend, srgb
from parts import *
from clothes import *
import agents
from agents import faces, man, hairline, Cut, Shades, sk

def smile(M, h, k=1.0):
    """Mouth shut, its corners out, up and back; the cheeks up under the eyes, the lower lids with them."""
    x, y, z = M[:, 0].copy(), M[:, 1].copy(), M[:, 2].copy(); my = (M[13, 1] + M[14, 1]) / 2; cx = abs(M[61, 0]); ax, s = np.abs(x), np.sign(x)
    near = np.exp(-(((y - my) / 0.013) ** 2)); reach = step(0.004, cx, ax) * step(cx + 0.026, cx + 0.002, ax)
    out = 0.0085 * near * reach; up = 0.0075 * np.exp(-(((ax - cx - 0.002) / 0.012) ** 2 + ((y - my) / 0.012) ** 2)) - 0.0012 * near * step(0.012, 0.0, ax)
    ch = np.exp(-(((ax - 0.040) / 0.015) ** 2 + ((y - my - 0.026) / 0.013) ** 2)); lid = np.exp(-(((ax - 0.0325) / 0.013) ** 2 + ((y - h.eye + 0.007) / 0.0035) ** 2))
    fold = np.exp(-(((ax - cx - 0.0135) / 0.0035) ** 2 + ((y - my - 0.004) / 0.013) ** 2))
    return np.column_stack([x + s * k * (out + 0.002 * ch), y + k * (up + 0.0042 * ch + 0.0014 * lid), z + k * (0.0052 * ch - 0.0032 * near * reach - 0.0022 * fold)])

def pleased(morph, k=1.45): return lambda M, h: smile(morph(M, h), h, k)

def woman(M, h):
    x, y, z = M[:, 0].copy(), M[:, 1].copy(), M[:, 2].copy(); mouth = (M[13, 1] + M[14, 1]) / 2
    k = step(M[2, 1] + 0.012, mouth - 0.014, y); return np.column_stack([x * (1.03 + 0.05 * k * step(0.012, 0.045, np.abs(x))), h.eye + (y - h.eye) * np.where(y < h.eye, 0.975, 1.0), z - 0.002 * k])

PALE = agents.PALE
class Bob(Cut):
    """Set hair, to the jaw, over the ears, turned under at its ends."""
    def sdf(self, P):
        H = self.H; l = self.locks(P); a, u, top, over = self.lie(P); c = H.chin; w = H.on(H.win, P) + 0.0008 * l; w = np.where(P[:, 2] < 0.028, np.maximum(w, 0.028 - P[:, 2] - 0.012), w)
        y = P[:, 1]; t = -0.0025 + 0.0125 * step(-0.002, 0.014, w) + 0.0075 * step(H.eye + 0.02, c + 0.035, y) * step(0.0, 0.02, w)
        sweep = step(0.0, 0.018, over) * step(0.11, 0.04, over); t += top * step(0.0, 0.014, w) * self.lift * (0.45 + 0.55 * sweep) + 0.0005 * l
        d = H.base(P) - t; z = P[:, 2] + 0.010; fall = np.sqrt((P[:, 0] / 0.0835) ** 2 + (z / 0.0915) ** 2)
        under = step(c + 0.040, c + 0.008, y); shell = np.abs((fall - 1 + 0.09 * under - 0.05 * step(H.eye + 0.02, c + 0.05, y)) * 0.087) - 0.0095
        shell = smax(smax(shell, y - H.eye - 0.055, 0.02), P[:, 2] - 0.020, 0.010)  # beside the face and behind, not across it
        return smax(smin(d, shell, 0.024), c + 0.008 - y, 0.010) * 0.9
    def paint(self, P, N):
        a, l, top, over = self.lie(P); ang = np.arctan2(P[:, 0], P[:, 2]); A = np.column_stack([ang * 2.6, P[:, 1] * 0.5, ang * 0]); B = np.column_stack([a * 3.1, l * 0.12, a * 0]); k = top
        s = (0.55 * noise(A, 45) + 0.45 * noise(A + 5, 120)) * (1 - k) + (0.55 * noise(B, 90) + 0.45 * noise(B + 5, 230)) * k; sheen = np.exp(-((P[:, 1] - self.H.eye - 0.055) / 0.016) ** 2) * 0.30
        return self.colour * (1 + 0.24 * s + sheen * (0.8 + 0.5 * s))[:, None] * (1 - 0.35 * np.exp(-(over / 0.0018) ** 2) * top * (P[:, 2] > -0.05))[:, None]
def heads():
    f = faces(); black, fair, iron = srgb(0x1a1614), srgb(0x54371f), srgb(0x3a3835)
    one = Blend([(f['e'], 0.6), (f['w'], 0.4)], pleased(man(jaw=0.17, chin=0.004, nose=1.1, brow=0.004)), hairline(0.065), PALE, neck=0.057, cranium={'r': [0.0755, 0.083, 0.098]}, age=1.0, beard=0.45, brow=(black, 1.05), mouth=0.55)
    two = Blend([(f['e'], 0.62), (f['w'], 0.38)], pleased(woman), hairline(0.062, 0.004, 0.0), srgb(0xd0a690), neck=0.050, cranium={'r': [0.0725, 0.082, 0.097]}, lips=(0.62, 0.24, 0.24), age=0.5, brow=(fair, 0.8), mouth=0.9, iris_colour=0x3a5a72)
    three = Blend([(f['e'], 0.42), (f['w'], 0.58)], pleased(man(jaw=0.12, long=1.03, chin=0.001, nose=1.16, bridge=0.002, thin=0.74, brow=0.003, jowl=0.002, wide=1.01)), hairline(0.078, 0.014, 0.004), srgb(0xc79d8a), neck=0.057, cranium={'r': [0.075, 0.083, 0.098]}, age=1.35, beard=0.12, brow=(iron, 0.9), mouth=0.6)
    return {'staff1': (one, Cut(one, black, part=0.03, lift=0.0115), Shades(one)),
            'staff2': (two, Bob(two, fair, part=-0.030, lift=0.014), None),
            'staff3': (three, Cut(three, iron, part=0.036, lift=0.0095, side=0.0075, grey=0.95), Shades(three, w=0.0225, h=0.0185, metal=1.0))}

LOOK = {'staff1': ('agent1', None, None, None), 'staff2': ('agent2', srgb(0x6a6a74), srgb(0xd8d4ca), srgb(0xd8d4ca)), 'staff3': ('agent3', srgb(0xc4c6c4), srgb(0xa8b8c8), srgb(0x5a2430))}

def at_box(q): return np.array(Placed(1.045, 1.484).out(q))
def pieces(name, H, cut, shades):
    like, suit, shirt, tie = LOOK[name]; keep = agents.SUIT, agents.SHIRT, agents.TIE
    if suit is not None: agents.SUIT, agents.SHIRT, agents.TIE = suit, shirt, tie
    # One flat hand to put on the air (staff1's right); the others' open enough to lie on a desk.
    agents.CURL.update({like + 'L': 0.9, like + 'R': 0.12 if name == 'staff1' else 0.9})
    out = agents.pieces(like, H, cut, shades if shades else Shades(H))
    agents.SUIT, agents.SHIRT, agents.TIE = keep
    for p in out:
        if name == 'staff2' and p.name == 'hair': p.lo = at_box([-0.115, 1.46, -0.14]); p.hi = at_box([0.115, 1.75, 0.13]); p.tris = 3000
    if name != 'staff1': out = [p for p in out if p.name != 'shades']
    if name == 'staff3':  # a white coat over grey trousers
        for p in out:
            if p.name == 'trousers': p.paint = (lambda f: lambda P, N: f(P, N) * srgb(0x4a4c52) / (srgb(0xc4c6c4) * 0.94))(p.paint)
    return out

if __name__ == '__main__':
    every = heads(); who = sys.argv[2:] or list(every)
    for name in who: build([sys.argv[0]] + sys.argv[1:2], name, sk, pieces(name, *every[name]))
