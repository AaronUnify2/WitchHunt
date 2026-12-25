"""The programme's own people, for its training film (opening.training, Dec 24): everyone smiling at the lens a second too
long. staff1: one of the Men in Black (agent1), pleased; staff2: a woman in a grey suit; staff3: an older man in a white lab
coat. Their faces are mixed and reshaped as the agents' are (agents.py), then smiled.

Dec 25 (Aaron's notes, docs/TRAINING_FILM_NOTES.md): staff2's a scientist now, in a white coat, and she and staff3 can talk (their
mouths, their lids). rev1 (a woman in her fifties, in a mustard jacket) and rev2 (a man in brown tweed) are the review team with Ellen:
worried, not smiling. The call centre's crowd is small, seen from a few metres off, all in headsets: caller1-4, scientists; guard, a soldier.

    python staff.py [out] [staff1 staff2 staff3 rev1 rev2 caller1 caller2 caller3 caller4 guard]"""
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

def worried(morph, k=1.0):
    """The inner ends of the brows up and in, the outer down; the mouth's corners down, its lips pressed; a crease between the eyes."""
    def f(M, h):
        M = morph(M, h); x, y, z = M[:, 0].copy(), M[:, 1].copy(), M[:, 2].copy(); my = (M[13, 1] + M[14, 1]) / 2; cx = abs(M[61, 0]); ax, s = np.abs(x), np.sign(x)
        up = np.exp(-((y - h.eye - 0.021) / 0.011) ** 2); inner = np.exp(-((ax - 0.013) / 0.010) ** 2); outer = np.exp(-((ax - 0.046) / 0.011) ** 2); near = np.exp(-(((y - my) / 0.012) ** 2))
        dy = up * (0.0062 * inner - 0.0030 * outer) - 0.0058 * np.exp(-(((ax - cx) / 0.010) ** 2 + ((y - my) / 0.011) ** 2)) + 0.0010 * near * step(0.012, 0.0, ax)
        return np.column_stack([x - s * k * (0.0022 * up * inner + 0.0015 * near * step(0.004, cx, ax)), y + k * dy, z + k * 0.0012 * up * inner])
    return f

def team():
    """The other two reviewers."""
    f = faces(); iron, brown = srgb(0x5a5652), srgb(0x2c2018)
    a = Blend([(f['e'], 0.66), (f['w'], 0.34)], worried(woman), hairline(0.062, 0.004, 0.0), srgb(0xc9a08c), neck=0.050, cranium={'r': [0.0725, 0.082, 0.097]}, lips=(0.56, 0.32, 0.30), age=1.5, brow=(srgb(0x4a4540), 0.85), mouth=0.8, iris_colour=0x4a3a2a)
    b = Blend([(f['e'], 0.35), (f['w'], 0.65)], worried(man(jaw=0.10, long=1.02, chin=0.002, nose=1.12, bridge=0.003, thin=0.8, brow=0.002, wide=1.0), 1.1), hairline(0.071, 0.009, 0.004), srgb(0xb98a6e), neck=0.055, cranium={'r': [0.0745, 0.083, 0.098]}, age=1.0, beard=1.0, brow=(brown, 1.15), mouth=0.7)
    return {'rev1': (a, Bob(a, iron, part=0.028, lift=0.010), None), 'rev2': (b, Cut(b, brown, part=0.03, lift=0.015, side=0.010), None)}

def crowd():
    """Four who take the calls, small. All pleased."""
    f = faces(); e, w = f['e'], f['w']; black, fair, white, red = srgb(0x191513), srgb(0x6e4f2c), srgb(0x77736c), srgb(0x5a2c1a)
    a = Blend([(e, 0.35), (w, 0.65)], pleased(man(jaw=0.12, nose=1.05), 1.7), hairline(0.066), srgb(0xc8997f), age=0.6, brow=(black, 1.1), mouth=0.8)
    b = Blend([(e, 0.75), (w, 0.25)], pleased(woman, 1.7), hairline(0.062), srgb(0xd4ab98), age=0.4, brow=(fair, 0.9), mouth=0.9)
    c = Blend([(e, 0.6), (w, 0.4)], pleased(man(jaw=0.20, nose=1.16, jowl=0.004, wide=1.03), 1.7), hairline(0.082, 0.014), srgb(0xc49484), age=1.4, brow=(white, 0.9), mouth=0.6)
    d = Blend([(e, 0.55), (w, 0.45)], pleased(woman, 1.7), hairline(0.064), srgb(0x7a5240), age=0.5, brow=(black, 1.1), mouth=0.9, lips=(0.42, 0.22, 0.20))
    return {'caller1': (a, Cut(a, black, lift=0.013), None), 'caller2': (b, Bob(b, red, part=-0.03, lift=0.012), None), 'caller3': (c, Cut(c, white, grey=0.9, lift=0.007), None), 'caller4': (d, Bob(d, black, part=0.02, lift=0.010), None)}

def worn(H):
    """A headset, on them for good: over the crown, a cup to each ear, and a stalk round to the mouth."""
    y = H.ear_y; top = np.array([0, y, -0.004]); m = (H.M[13] + H.M[14]) / 2
    def sdf(P):
        q = P - top; r = np.hypot(q[:, 0] / 0.091, q[:, 1] / 0.135); band = smax(np.hypot((r - 1) * 0.105, q[:, 2]) - 0.0075, -q[:, 1], 0.004); d = band
        for s in (-1, 1): d = np.minimum(d, ell(P, [s * 0.088, y, -0.004], [0.019, 0.037, 0.034]))
        return np.minimum(d, chain(P, [(0.092, y - 0.01, 0.01), (0.080, m[1] - 0.012, 0.055), (0.024, m[1] - 0.012, m[2] + 0.020)], [0.0042, 0.0042, 0.0075]))
    return sdf

def small(out, share, cell=1.7):
    for p in out:
        p.tris = int(share.get(p.name, 0) or max(60, p.tris * 0.2)); p.cell *= cell
    return out

LOOK = {'staff1': ('agent1', None, None, None), 'staff2': ('agent2', srgb(0xc4c6c4), srgb(0x8fa6ae), srgb(0x8fa6ae)), 'staff3': ('agent3', srgb(0xc4c6c4), srgb(0xa8b8c8), srgb(0x5a2430)),
        'rev1': ('agent2', srgb(0x8a6428), srgb(0xd2ccb8), srgb(0xd2ccb8)), 'rev2': ('agent1', srgb(0x5c4632), srgb(0xb9c3c6), srgb(0x2f4a3a)),
        'caller1': ('agent1', srgb(0xc4c6c4), srgb(0xb9c3c6), srgb(0x2a3a5a)), 'caller2': ('agent2', srgb(0xc4c6c4), srgb(0xb07a72), srgb(0xb07a72)), 'caller3': ('agent3', srgb(0xc4c6c4), srgb(0xc9bfa6), srgb(0x3a5a44)), 'caller4': ('agent2', srgb(0xc4c6c4), srgb(0x5a7a86), srgb(0x5a7a86))}
COATS = {'staff2': 0x3a3c46, 'staff3': 0x4a4c52, 'caller1': 0x3a3c44, 'caller2': 0x4a4650, 'caller3': 0x54483a, 'caller4': 0x33353c}  # a white coat, over trousers of this

def at_box(q): return np.array(Placed(1.045, 1.484).out(q))
def pieces(name, H, cut, shades):
    like, suit, shirt, tie = LOOK[name]; keep = agents.SUIT, agents.SHIRT, agents.TIE
    if suit is not None: agents.SUIT, agents.SHIRT, agents.TIE = suit, shirt, tie
    # One flat hand to put on the air (staff1's right); the others' open enough to lie on a desk.
    agents.CURL.update({like + 'L': 0.9, like + 'R': 0.12 if name == 'staff1' else 0.9})
    out = agents.pieces(like, H, cut, shades if shades else Shades(H))
    agents.SUIT, agents.SHIRT, agents.TIE = keep
    for p in out:
        if name in ('staff2', 'rev1', 'caller2', 'caller4') and p.name == 'hair': p.lo = at_box([-0.115, 1.46, -0.14]); p.hi = at_box([0.115, 1.75, 0.13]); p.tris = 3000
    if name != 'staff1': out = [p for p in out if p.name != 'shades']
    if name in COATS:
        for p in out:
            if p.name == 'trousers': p.paint = (lambda f: lambda P, N: f(P, N) * srgb(COATS[name]) / (srgb(0xc4c6c4) * 0.94))(p.paint)
    if name.startswith('caller'):
        out = small(out, {'head': 1100, 'hair': 420}); at = Placed(1.045, 1.484)
        out.append(Piece('headset', at.sdf(worn(H)), *at.box([-0.115, 1.42, -0.05], [0.115, 1.75, 0.15]), 0.0032, 300, lambda P, N: np.broadcast_to(srgb(0x1c1e22), P.shape) * (1 + 0.8 * step(0.3, 0.9, N[:, 1]))[:, None], lambda P: Weights(sk, len(P)).all('head'), 0.8, ao=0.2))
    return out

def soldier():
    """Who stands at the back: a helmet, camouflage, boots. (The Pile's soldier, townsfolk.py, alive.)"""
    import townsfolk as t
    f = faces(); H = Blend([(f['e'], 0.3), (f['w'], 0.7)], man(jaw=0.15, nose=1.05), hairline(0.066), srgb(0xb98a70), age=0.4, beard=0.3, brow=(srgb(0x33241a), 1.0), mouth=0.6); cut = Cut(H, srgb(0x33241a), lift=0.006)
    t.dusty = lambda paint, k=0: paint; t.dead = lambda h, hair: (lambda P, N: h.paint(P, N, hair)); return H, t.pieces('pile6', H, cut)

if __name__ == '__main__':
    every = {**heads(), **team(), **crowd()}; who = sys.argv[2:] or [*every, 'guard']; argv = [sys.argv[0]] + sys.argv[1:2]
    for name in who:
        if name == 'guard': build(argv, name, sk, soldier()[1], size=512); continue
        H = every[name][0]; build(argv, name, sk, pieces(name, *every[name]), size=512 if name.startswith('caller') else 1024, head=None if name == 'staff1' or name.startswith('caller') else Placed(1.045, 1.484).out(H.M))
