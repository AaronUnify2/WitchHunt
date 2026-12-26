"""Tri-State 6's two newsreaders (news.report1, news.report2; Dec 26, Aaron: "make the newscasters match the aesthetic of the rest
of the game"). newsAnchor: Dale Whitcomb, in his fifties, a navy suit, a pale blue shirt, a red tie, his hair full and side-parted,
grey at the temples. lindaPrice: Linda Price, a red blazer over a cream blouse, an auburn bob.
Both are made up for the lights and can talk. No real newsreader is meant.

    python news.py [out] [newsAnchor lindaPrice]"""
import sys
import numpy as np
from kit import *
from head import Blend, srgb
from parts import *
import agents
from agents import faces, man, hairline, Cut, Placed, sk
from staff import Bob, smile, woman, at_box
from films import suited

def pleasant(morph, k, inner=0.0026):
    """The face they put on for the camera: a small smile, the brows lifted (the inner ends most) off the eyes."""
    def f(M, h):
        M = smile(morph(M, h), h, k); ax = np.abs(M[:, 0]); y = M[:, 1]
        lift = np.exp(-((y - h.eye - 0.021) / 0.0105) ** 2) * (0.0030 + inner * np.exp(-((ax - 0.013) / 0.012) ** 2)) + 0.0009 * np.exp(-((y - h.eye - 0.0065) / 0.003) ** 2) * step(0.052, 0.045, ax)
        return np.column_stack([M[:, 0], y + lift, M[:, 2]])
    return f

def dale():
    f = faces(); hair = srgb(0x46382c)
    H = Blend([(f['e'], 0.42), (f['w'], 0.58)], pleasant(man(jaw=0.15, long=1.015, chin=0.004, nose=1.1, bridge=0.002, thin=0.80, brow=0.002, jowl=0.0035, wide=1.03), 0.95, 0.0028), hairline(0.070, 0.008, 0.002), srgb(0xcf9f82), neck=0.057, cranium={'r': [0.0755, 0.083, 0.098]}, age=1.9, beard=0.12, brow=(hair, 1.0), mouth=0.8, iris_colour=0x4a6a7a)
    out = suited('newsAnchor', 'agent1', H, Cut(H, hair, part=0.034, lift=0.0145, side=0.0085, grey=0.6), srgb(0x1f2e52), srgb(0xb4c6e0), srgb(0x9a1a22), (1.1, 1.1)); return out, H

def linda():
    f = faces(); auburn = srgb(0x6e3420); red = srgb(0x84202a); cream = srgb(0xd9cfb8)
    H = Blend([(f['e'], 0.70), (f['w'], 0.30)], pleasant(woman, 1.05, 0.0040), hairline(0.062, 0.003, 0.0), srgb(0xd6a68e), neck=0.050, cranium={'r': [0.0725, 0.082, 0.097]}, lips=(0.62, 0.17, 0.19), age=0.9, brow=(srgb(0x54301e), 0.95), mouth=1.0, iris_colour=0x4a5a3a)
    out = suited('lindaPrice', 'agent2', H, Bob(H, auburn, part=-0.034, lift=0.0105), red, cream, cream, (1.1, 1.1), pants=srgb(0x2a2028))
    for p in out:
        if p.name == 'hair': p.lo = at_box([-0.118, 1.455, -0.145]); p.hi = at_box([0.118, 1.76, 0.135]); p.tris = 3200
    return out, H

if __name__ == '__main__':
    every = {'newsAnchor': dale, 'lindaPrice': linda}; argv = [sys.argv[0]] + sys.argv[1:2]
    for name in sys.argv[2:] or list(every): out, H = every[name](); build(argv, name, sk, out, head=Placed(1.045, 1.484).out(H.M))
