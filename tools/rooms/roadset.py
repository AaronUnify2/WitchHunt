"""The television set that stands in the road past the tunnel turning on Day 3 (Dec 25; Aaron's Unlit Room, docs/MEDIA_PLAN.md): the
same set as is on the screen in the film (unlit.py), its cord run out and plugged into nothing. y 0 the road; its picture side to +z.
Its header's 'screen': where the game draws the picture on its glass (src/render/oldScreens.js): x, y, z, how wide, how tall."""
import sys
from pieces import *
from unlit import television, flex, SCR

R = Room('roadset', 512, eyes((-1.6, 1.6, -1.6, 1.6), step=0.8, heights=(0.5, 1.6)), {'screen': [SCR[2], SCR[3], SCR[4], SCR[0], SCR[1]]})
R.block(flat(-3, 3, -3, 3, 0)); R.add(television()); R.add(flex())
if __name__ == '__main__': R.bake(sys.argv[1] if len(sys.argv) > 1 else None)
