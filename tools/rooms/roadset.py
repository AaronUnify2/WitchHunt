"""The little lounge that stands in the road past the tunnel turning on Day 3 (Dec 25; Aaron's Unlit Room, docs/MEDIA_PLAN.md): the same
set as is on the screen in the film (unlit.py), on a low cabinet, two lounge chairs drawn up to it on a rug (his: "it will read like a
little lounge setup"). Its cord's run out and plugged into nothing. y 0 the road; the set's picture side to +z, the chairs facing it.
Its header's 'screen': where the game draws the picture on its glass (src/render/oldScreens.js): x, y, z, how wide, how tall.
'solid': what he can't walk through: x, z, how far round, how high."""
import sys
from pieces import *
from unlit import television, SCR

CW, CH, CD = 1.16, 0.46, 0.42; UP = CH - 0.27  # the cabinet; how much higher the set is than on its own legs
def cabinet():
    """Walnut, two doors that slide past each other, a shelf open beside them with a few magazines in it, brass to its feet."""
    t = Thing(); w0 = wood(0x6a4a30, 0, wear=0.2, grain=0.7); w1 = wood(0x6a4a30, 1, wear=0.2, grain=0.7); lo, hi = 0.16, CH
    for x in (-1, 1):
        for z in (-1, 1): t.add(rod((x * (CW / 2 - 0.12), lo + 0.01, z * (CD / 2 - 0.08)), (x * (CW / 2 - 0.05), 0, z * (CD / 2 - 0.03)), 0.017, 9, 0.010), wood(0x4a3020, 1)).add(drum(0.0115, 0.028, 9), metal(0xb09a5c), x=x * (CW / 2 - 0.053), z=z * (CD / 2 - 0.032))
    t.add(box(CW, 0.024, CD, 0.006), w0, y=hi - 0.024, d=1.5).add(box(CW - 0.01, 0.022, CD - 0.01, 0.004), w0, y=lo)
    for x in (-CW / 2 + 0.014, 0.20, CW / 2 - 0.014): t.add(box(0.022, hi - lo - 0.040, CD - 0.02, 0.003), w1, x=x, y=lo + 0.020)
    t.add(box(CW - 0.03, hi - lo - 0.04, 0.010), wood(0x3a281a, 0), y=lo + 0.02, z=-CD / 2 + 0.012)
    for i, x in enumerate((-0.375, -0.005)): t.add(box(0.385, hi - lo - 0.052, 0.014, 0.003), w0, x=x, y=lo + 0.026, z=CD / 2 - 0.040 + i * 0.018, d=1.4).add(drum(0.021, 0.004, 18).placed(pitch=90), metal(0xb09a5c), x=x + (-0.135 if i == 0 else 0.135), y=(lo + hi) / 2, z=CD / 2 - 0.031 + i * 0.018, d=2)
    for i, c in enumerate((0x9a5a34, 0x5a7a70, 0xb09a5c, 0x7a3a30, 0x8a8a78)): t.add(box(0.235, 0.0085, 0.30, 0.002), plain(c, 0.08), x=0.385 + 0.006 * (i % 3 - 1), y=lo + 0.023 + i * 0.0092, z=-0.01, yaw=(3, -4, 2, 6, -2)[i])
    return t
def lounge_chair(c, seed=0):
    """Low and wide: a wooden frame with flat arms and splayed legs, a deep seat and a back to lean into, both buttoned."""
    t = Thing(); w0 = wood(0x6a4628, 2, wear=0.25, grain=0.7); w1 = wood(0x6a4628, 1, wear=0.25, grain=0.7); W, SY = 0.72, 0.29; cl = cloth(c, 'plain')
    def btn(step_):
        def f(T): x, y = T.q[:, 0], T.q[:, 1]; d = np.hypot(np.mod(x + step_ / 2, step_) - step_ / 2, np.mod(y + step_ / 2, step_) - step_ / 2); return cl(T) * (1 - 0.5 * step(0.022, 0.005, d))[:, None]
        return f
    for s in (-1, 1):
        x = s * (W / 2 + 0.012); t.add(rod((x, 0.535, 0.30), (x + s * 0.028, 0, 0.40), 0.020, 10, 0.012), w1).add(rod((x, 0.565, -0.29), (x + s * 0.028, 0, -0.46), 0.020, 10, 0.012), w1)
        t.add(box(0.074, 0.024, 0.70, 0.010), w0, x=x, y=0.505, z=0.02, pitch=-4, d=1.3).add(rod((x, SY - 0.03, 0.34), (x, SY - 0.09, -0.36), 0.015, 8), w1)
    for z, y in ((0.32, SY - 0.03), (-0.33, SY - 0.085)): t.add(rod((-W / 2, y, z), (W / 2, y, z), 0.016, 8), w0)
    for k in range(5): x = (k - 2) * 0.13; t.add(rod((x, SY - 0.06, -0.33), (x, 0.84, -0.545), 0.010, 7), w1)
    t.add(rod((-W / 2 + 0.02, 0.845, -0.548), (W / 2 - 0.02, 0.845, -0.548), 0.018, 9), w0)
    t.add(pillow(W - 0.05, 0.155, 0.68, 0.30, 20, 9, lambda a, b: 0.018 * np.exp(-(a * a + b * b) * 1.6)), cl, y=SY - 0.02, z=0.02, pitch=4, d=1.0)
    return t.add(pillow(W - 0.05, 0.56, 0.145, 0.34, 20, 12), btn(0.19), y=SY + 0.095, z=-0.315, pitch=-18, d=1.0)
def cord():
    """Its flex: down behind the cabinet, out along the road, plugged into nothing."""
    q = curve([(0.16, 0.36 + UP, -0.215), (0.24, 0.30, -0.275), (0.34, 0.05, -0.30), (0.52, 0.006, -0.42), (0.86, 0.006, -0.62), (1.22, 0.006, -0.52), (1.52, 0.006, -0.74)], 48); return Thing().add(tube(q, 0.0042, 6), plain(0x2a2420)).add(box(0.030, 0.022, 0.042, 0.005), plain(0x1c1814), x=1.53, z=-0.765, yaw=20).add(rod((1.528, 0.012, -0.785), (1.522, 0.012, -0.805), 0.002, 4), metal(0xb0a070)).add(rod((1.544, 0.012, -0.779), (1.538, 0.012, -0.799), 0.002, 4), metal(0xb0a070))

SEATS = ((-0.92, 2.10, 158, 0xb07a34), (0.96, 2.02, -160, 0x5f7468))  # x, z, turned to the set, its cloth
R = Room('roadset', 1024, eyes((-2.6, 2.6, -1.8, 3.8), step=0.9, heights=(0.5, 1.6)), {'screen': [SCR[2], round(SCR[3] + UP, 4), SCR[4], SCR[0], SCR[1]], 'solid': [[-0.30, 0, 0.30, 0.95], [0.30, 0, 0.30, 0.95], *[[x, z, 0.42, 0.86] for x, z, _, _ in SEATS]]})
R.block(flat(-4, 4, -4, 5, 0)); R.add(rug_round(3.1, 2.2, (0x8a4a2c, 0xb08a54, 0x5a3a28, 0x6a7a68)), 0.02, 0.006, 1.55, 2); R.add(cabinet()); R.add(television(legs=False), 0, UP, 0); R.add(cord())
for x, z, yaw, c in SEATS: R.add(lounge_chair(c), x, 0.012, z, yaw)
if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'look':
        from look import sheet_; sheet_(sys.argv[2], [('cabinet', (cabinet(), dict(yaw=24, pitch=14))), ('chair', (lounge_chair(0xb07a34), dict(yaw=30, pitch=16))), ('chair back', (lounge_chair(0x5f7468), dict(yaw=205, pitch=16)))], 3, 420); sys.exit()
    R.bake(sys.argv[1] if len(sys.argv) > 1 else None)
