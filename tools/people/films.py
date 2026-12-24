"""The people in the game's own films (Dec 24; docs/MEDIA_PLAN.md):
  earl      Earl Pruitt in 1991, in his forties: a red trucker cap, a short beard, a tan work shirt, jeans. A gentle face, half a smile.
  mystery   the host of the 1991 cable show that came to laugh at him: a burgundy blazer, a wide tie, set hair, a moustache.
  lamplit   the host of the Unlit Room, about 1962: a dark suit, a thin black tie, hair oiled flat, grey at the temples.

    python films.py [out] [earl mystery lamplit]"""
import sys
import numpy as np
from kit import *
from head import Blend, srgb
from parts import *
from clothes import *
import agents, campers
from agents import faces, man, hairline, Cut, Shades, sk
from staff import smile

def with_smile(morph, k): return lambda M, h: smile(morph(M, h), h, k)

class Tache:
    """A moustache, on the lip: `wide` to each side, `thick` off the face, its ends turned down by `droop`."""
    def __init__(self, H, colour, wide=0.031, tall=0.0062, thick=0.0058, droop=9.0, grey=0.0):
        M = H.M; self.H, self.colour, self.wide, self.thick, self.droop, self.grey = H, np.asarray(colour), wide, thick, droop, grey
        self.lip = M[0, 1]; self.top = M[2, 1] + 0.0005; self.y = (self.lip + self.top) / 2 + 0.0004; self.tall = tall
    def mask(self, P):
        x, y = np.abs(P[:, 0]), P[:, 1]; u = np.clip(x / self.wide, 0, 1.4); c = self.y - self.droop * x * x; half = self.tall * np.sqrt(np.clip(1.02 - u ** 2.6, 0, 1)) * (1 - 0.30 * np.exp(-(x / 0.004) ** 2))
        return half - np.abs(y - c)
    def sdf(self, P):
        m = self.mask(P); strand = 0.0007 * np.sin(P[:, 0] * 1500 + P[:, 1] * 500 * np.sign(P[:, 0])); return smax(self.H.sdf(P) - self.thick * np.clip(m / 0.0045, 0, 1) ** 0.6 - strand * (m > 0), -m - 0.0004, 0.0012)
    def paint(self, P, N):
        A = np.column_stack([P[:, 0] * 3.2 + P[:, 1] * np.sign(P[:, 0]) * 1.1, P[:, 1] * 0.25, P[:, 2] * 0]); s = 0.6 * noise(A, 150) + 0.4 * noise(A + 4, 380); c = self.colour * (1 + 0.5 * s)[:, None]; g = np.clip(self.grey * (0.6 + 0.8 * s), 0, 0.9)[:, None]
        return c * (1 - g) + srgb(0x8a8680) * g

LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]
class Beard:
    """A short beard and the moustache it runs into, `thick` off the face; brown, going grey at the chin."""
    def __init__(self, H, colour, thick=0.0062, grey=0.5): self.H, self.colour, self.thick, self.grey = H, np.asarray(colour), thick, grey; M = H.M; self.base, self.up = M[2, 1], M[[61, 291], 1].mean()
    def mask(self, P):
        H = self.H; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; b, u, e, c = self.base, self.up, H.eye, H.chin; q = P[:, :2] * [1, 1]; q[:, 0] = np.abs(q[:, 0])
        top = np.interp(x, [0.0, 0.004, 0.012, 0.026, 0.036, 0.050, 0.060, 0.068], [b - 0.0045, b - 0.0025, b - 0.0015, u + 0.004, u + 0.001, u + 0.012, u + 0.030, e - 0.004]); low = np.interp(z, [-0.03, 0.02, 0.06], [c + 0.034, c - 0.004, c - 0.013])
        lip = np.where(z > 0.03, polygon(P[:, :2], H.M[LIPS, :2]), 1.0); m = np.minimum(np.minimum(top - y, y - low), z + 0.022 - 0.35 * np.maximum(0, y - u)); return np.minimum(m, lip - 0.0012) + 0.0012 * noise(P, 260)
    def sdf(self, P): m = self.mask(P); return smax(self.H.sdf(P) - self.thick * np.clip(m / 0.009, 0, 1) ** 0.55 - 0.0008 * noise(P * [1, 0.35, 1], 420) * (m > 0), -m - 0.0003, 0.0016)
    def paint(self, P, N):
        A = P * [1, 0.22, 1]; s = 0.6 * noise(A, 300) + 0.4 * noise(A + 4, 620); c = self.colour * (1 + 0.55 * s)[:, None]; k = np.clip(self.grey * (step(self.up + 0.01, self.H.chin + 0.008, P[:, 1]) * step(0.045, 0.012, np.abs(P[:, 0])) + 0.18) * (0.75 + 0.9 * s), 0, 0.85)[:, None]
        return np.clip(c * (1 - k) + srgb(0x9a958c) * (0.9 + 0.3 * s)[:, None] * k, 0, 1)

def suited(name, like, H, cut, suit, shirt, tie, curls, tache=None, pants=None, pattern=None):
    """One of the agents' suits, in other colours, on somebody else."""
    keep = agents.SUIT, agents.SHIRT, agents.TIE; agents.SUIT, agents.SHIRT, agents.TIE = suit, shirt, tie; agents.CURL.update({like + 'L': curls[0], like + 'R': curls[1]})
    out = [p for p in agents.pieces(like, H, cut, Shades(H)) if p.name != 'shades']; agents.SUIT, agents.SHIRT, agents.TIE = keep; at = Placed(1.045, 1.484); head = lambda P: Weights(sk, len(P)).all('head')
    if tache: out.append(Piece('tache', at.sdf(tache.sdf), *at.box([-0.045, tache.lip - 0.022, 0.05], [0.045, tache.top + 0.008, 0.14]), 0.0011, 700, at.paint(tache.paint), head, 2.4, ao=0.3))
    for p in out:
        if p.name == 'trousers' and pants is not None: p.paint = (lambda f: lambda P, N: f(P, N) * pants / (suit * 0.94))(p.paint)
        if p.name == 'hair': p.hi = np.array(at.box([-0.12, 1.5, -0.15], [0.12, 1.78, 0.14])[1]); p.lo = np.array(at.box([-0.12, 1.5, -0.15], [0.12, 1.78, 0.14])[0]); p.tris = 2400
    return out

def earl():
    f = faces()
    w = campers.Who(alive='earl', dead='', cap=srgb(0x9c3228), crown=0.1125, smile=0.6, mix=[(f['e'], 0.42), (f['w'], 0.58)], face=dict(jaw=0.10, long=1.02, chin=0.002, nose=1.2, bridge=0.001, thin=0.86, brow=0.002, jowl=0.003, wide=1.03), line=hairline(0.070, 0.008, 0.004), skin=srgb(0xc08f76), hair=srgb(0x3e2c1e),
        beard=0.8, age=2.0, brow=1.15, neck=0.057, cut=dict(part=0.03, lift=0.006, side=0.0075, grey=0.25), big=1.05, kind='flannel', top=srgb(0xb29a6e), trim=srgb(0xa68d62), legs=srgb(0x34455f), fade=srgb(0x6a7f98), shoes=0x4a3524, side=1, drop=0.0, hem=0.80, lips=(0.56, 0.35, 0.31))
    sk_, out, info, M = campers.make(w, False); H = w.H; b = Beard(H, srgb(0x4a3422)); at = Placed(1.045, 1.484)
    out.append(Piece('beard', at.sdf(b.sdf), *at.box([-0.092, H.chin - 0.026, -0.03], [0.092, H.eye + 0.002, 0.14]), 0.0016, 1700, at.paint(b.paint), at.weights(sk_), 2.0, ao=0.35)); return sk_, out, info, M

def main():
    who = sys.argv[2:] or ['earl', 'mystery', 'lamplit']; argv = [sys.argv[0]] + sys.argv[1:2]; f = faces()
    if 'earl' in who: k, out, info, M = earl(); build(argv, 'earl', k, out, info=info, head=M)
    if 'mystery' in who:
        brown = srgb(0x4a2f1c); H = Blend([(f['e'], 0.72), (f['w'], 0.28)], with_smile(man(jaw=0.13, long=1.01, chin=0.005, nose=1.06, bridge=0.003, thin=0.78, brow=0.002, wide=1.02), 1.15), hairline(0.060, 0.0, 0.002), srgb(0xcf9a7a), neck=0.057, cranium={'r': [0.0755, 0.083, 0.098]}, age=0.8, beard=0.3, brow=(brown, 1.2), mouth=0.8, iris_colour=0x3a5a72)
        stripe = srgb(0x2c6a70); build(argv, 'mystery', sk, suited('mystery', 'agent1', H, Cut(H, brown, part=0.032, lift=0.019, side=0.0115, back=0.2), srgb(0x6e1f2e), srgb(0xd8c99a), stripe, (2.7, 1.7), Tache(H, brown * 0.8), pants=srgb(0x8a7d68)), head=Placed(1.045, 1.484).out(H.M))
    if 'lamplit' in who:
        black = srgb(0x1c1917); H = Blend([(f['e'], 0.45), (f['w'], 0.55)], man(jaw=0.09, long=1.045, chin=0.003, nose=1.1, bridge=0.003, thin=0.74, brow=0.0055, hollow=0.0035, wide=0.985), hairline(0.074, 0.012, 0.007, temple=0.062), srgb(0xc3a596), neck=0.054, cranium={'r': [0.073, 0.084, 0.098]}, age=1.35, beard=0.5, brow=(black, 1.35), mouth=0.6)
        build(argv, 'lamplit', sk, suited('lamplit', 'agent2', H, Cut(H, black, part=0.028, lift=0.004, side=0.0035, grey=0.35, back=0.4), srgb(0x24252a), srgb(0xd8d6ce), srgb(0x0e0e12), (0.7, 1.3)), head=Placed(1.045, 1.484).out(H.M))
if __name__ == '__main__': main()
