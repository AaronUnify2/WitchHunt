"""The mothership's elite (src/encounters/shipElite.js; docs/ALIEN_PLAN.md): a grey a head and a half taller, in plate from
the neck down, its long skull in a helmet with two lit eyes, thin seams of light between the plates, a carbine in both
hands; and an old leather gun belt. On its own skeleton (src/render/eliteModel.js ELITE_JOINTS: the two must match).

    python elite.py [out]        SIZE=512 for a quick look

A plate is the shape under it pushed out inside an outline (`plate`), so every edge is bevelled and every seam's a real gap."""
import os, sys
import numpy as np
from kit import *
from parts import build, srgb, relief
import kit, grey
from grey import mix, bump, within, bar, rod, poly, Fingers, LIT, TUNNEL, REAL

JOINTS = [('root', None, 0, 0, 0), ('hips', 'root', 0, 0.9, 0), ('spine', 'hips', 0, 1.04, 0), ('chest', 'spine', 0, 1.2, 0), ('neck', 'chest', 0, 1.36, 0), ('head', 'neck', 0, 1.43, 0.01),
          ('shoulderR', 'chest', -0.185, 1.315, 0), ('elbowR', 'shoulderR', -0.235, 1.03, 0), ('wristR', 'elbowR', -0.245, 0.76, 0.02), ('shoulderL', 'chest', 0.185, 1.315, 0), ('elbowL', 'shoulderL', 0.235, 1.03, 0), ('wristL', 'elbowL', 0.245, 0.76, 0.02),
          ('hipR', 'hips', -0.09, 0.88, 0), ('kneeR', 'hipR', -0.095, 0.48, 0.015), ('ankleR', 'kneeR', -0.095, 0.08, -0.02), ('hipL', 'hips', 0.09, 0.88, 0), ('kneeL', 'hipL', 0.095, 0.48, 0.015), ('ankleL', 'kneeL', 0.095, 0.08, -0.02)]
TURN, OUT = grey.TURN, grey.OUT
class Bones(Skeleton):
    def __init__(self):
        self.names = [j[0] for j in JOINTS]; self.parent = {j[0]: j[1] for j in JOINTS}; self.rest = {j[0]: np.array(j[2:], float) for j in JOINTS}; self.at = {n: p.copy() for n, p in self.rest.items()}
        for s in 'LR':
            for n in ('elbow', 'wrist'): self.at[n + s] = TURN[s] @ (self.rest[n + s] - self.rest['shoulder' + s]) + self.rest['shoulder' + s]
sk = Bones(); S = sk.rest['shoulderL']
def mirror(P): q = P.copy(); q[:, 0] = np.abs(q[:, 0]); return q
def hung(q): return (q - S) @ TURN['L'] + S  # (its left arm, hanging; q mirrored to that side)
def plate(inside, thick, bevel=0.005): return thick * step(0, bevel, inside)
def least(*a): return np.min(np.broadcast_arrays(*a), 0)

# ---- the helmet ----------------------------------------------------------------------------------------------------------------
EYE, LOOK = [0.0435, 1.537, 0.1], (0, 0.42, 0.4)
def skull(P): d = ell(P, [0, 1.565, -0.045], [0.1, 0.114, 0.158], (-0.18, 0, 0)); d = smin(d, ell(P, [0, 1.52, 0.045], [0.08, 0.085, 0.08]), 0.03); return smin(d, ell(P, [0, 1.458, 0.072], [0.041, 0.043, 0.044]), 0.04)
def brow(q): return q[:, 1] - 1.585 - 0.25 * (q[:, 2] - 0.1) + 0.3 * q[:, 0]     # (+ above the edge of its cap)
def cheek(q): return (q[:, 1] - 1.49) + 0.75 * (q[:, 2] - 0.09) - 0.1 * q[:, 0]  # (- on the jaw piece)
def helmet(P):
    q = mirror(P); x, y, z = q.T; d = skull(P) - plate(brow(q), 0.0075) - plate(-cheek(q) * (z > 0.02), 0.004)
    d = d + 0.004 * bump(z + 0.075 + 0.3 * (y - 1.56), 0.003) * (y > 1.5); d = smin(d, chain(P, [(0, 1.62, 0.085), (0, 1.683, 0.0), (0, 1.676, -0.09), (0, 1.6, -0.195)], [0.004, 0.012, 0.0145, 0.006]), 0.007)
    d = smax(d, -ell(q, [EYE[0] + 0.002, EYE[1], EYE[2] + 0.012], [0.041, 0.0205, 0.03], LOOK), 0.004); d = np.minimum(d, ell(q, EYE, [0.0365, 0.0168, 0.0205], LOOK))
    disc = (q - [0.0865, 1.508, 0.004]) @ rot(0, -0.12, 0.1); r = np.hypot(disc[:, 1], disc[:, 2]); d = np.minimum(d, smax(r - 0.033, np.abs(disc[:, 0]) - 0.012, 0.004) + 0.004 * bump(r - 0.02, 0.0025))
    return d
def neck(P): y = P[:, 1]; return smax(np.hypot(P[:, 0], P[:, 2] - 0.2 * (y - 1.36)) - 0.043 - 0.003 * np.cos(y * 2 * np.pi / 0.0125), np.maximum(1.33 - y, y - 1.47), 0.004)

# ---- the trunk ------------------------------------------------------------------------------------------------------------------
HALF = Curve((0.94, 0.108), (1.0, 0.1), (1.1, 0.108), (1.2, 0.136), (1.28, 0.152), (1.34, 0.118), (1.385, 0.066)); FRONT = Curve((0.94, 0.074), (1.0, 0.07), (1.1, 0.074), (1.2, 0.088), (1.28, 0.088), (1.345, 0.06), (1.385, 0.048)); BACK = Curve((0.94, 0.074), (1.0, 0.066), (1.1, 0.072), (1.2, 0.09), (1.28, 0.092), (1.345, 0.07), (1.385, 0.05))
def core(P): return loft(P, HALF, FRONT, BACK, 0.9, 1.375, power=2.35, edge=0.02)
def breast(q): x, y, z = q.T; return least(np.where(z > 0, 1.0, -0.05), y - 1.196 - 0.34 * np.maximum(0, 0.07 - x) * 0 - 0.32 * np.abs(x - 0.06), 1.352 - y, 0.136 - x, x - 0.0045)
def under_breast(q): x, y, z = q.T; return least(np.where(z > 0, 1.0, -0.05), 1.186 + 0.32 * np.abs(x - 0.06) - y, y - 1.112 - 0.35 * x, 0.12 - x)
def back(q): x, y, z = q.T; return least(np.where(z < 0, 1.0, -0.05), y - 1.13 + 0.25 * x, 1.352 - y, 0.138 - x, x - 0.027)
def spine_(q): x, y, z = q.T; return least(np.where(z < 0, 1.0, -0.05), 0.021 - x, y - 1.0, 1.36 - y)
BANDS = [(1.066, 1.101), (1.026, 1.061), (0.986, 1.021)]
def bands(q): y = q[:, 1] + 0.12 * q[:, 0] * np.sign(q[:, 2]); return np.max([least(y - a, b - y) for a, b in BANDS], 0) - 0.05 * (spine_(q) > -0.003)
def trunk(P): q = mirror(P); d = core(P) - np.max([plate(breast(q), 0.016, 0.006), plate(under_breast(q), 0.009), plate(back(q), 0.015, 0.006), plate(spine_(q), 0.02), plate(bands(q), 0.009)], 0); return d + 0.0022 * np.cos(P[:, 1] * 2 * np.pi / 0.01) * (d > -0.02) * (np.max([breast(q), under_breast(q), back(q), spine_(q), bands(q)], 0) < 0)
def gorget(P, y0=1.342): q = (P - [0, y0, 0.0]) @ rot(0.16, 0, 0); r = (np.hypot(q[:, 0] / 0.068, q[:, 2] / 0.066) - 1) * 0.066; return smax(np.abs(r - 0.1 * q[:, 1]) - 0.0065, np.abs(q[:, 1] - 0.024) - 0.027, 0.004), q[:, 1] - 0.051

# ---- its legs --------------------------------------------------------------------------------------------------------------------
def leg0(q): d = chain(q, [(0.088, 0.88, 0.0), (0.095, 0.49, 0.014), (0.095, 0.08, -0.016)], [0.074, 0.05, 0.037], 0.03); d = smin(d, ell(q, [0.095, 0.34, -0.02], [0.05, 0.12, 0.052]), 0.03); return smin(d, ell(q, [0.0, 0.91, 0.0], [0.122, 0.085, 0.086]), 0.03)
def round_(q): return np.arctan2(q[:, 0] - 0.093, q[:, 2] - 0.004)  # 0 ahead, + out to its side
def cuisse(q): y = q[:, 1]; a = round_(q); return least(y - 0.577, 0.79 - y + 0.1 * (q[:, 0] - 0.093), (2.5 - np.abs(a - 0.55)) * 0.05)
def greave(q): y = q[:, 1]; return least(y - 0.128, 0.418 + 0.022 * np.cos(round_(q)) - y)
def tasset(q): x, y, z = q.T; return least(y - 0.785 - 0.35 * np.abs(z), 0.918 - y, x - 0.092)
def apron(q): x, y, z = q.T; return least(np.where(np.abs(z) > 0.03, 1, -0.05), y - 0.8 - 0.5 * x, 0.918 - y, 0.05 - x)
def legs(P):
    q = mirror(P); y = q[:, 1]; a = round_(q); d = leg0(q) - np.max([plate(cuisse(q), 0.0145, 0.006), plate(greave(q), 0.0135, 0.006) + 0.006 * step(0, 0.01, greave(q)) * bump(a, 0.25), plate(tasset(q), 0.021, 0.006), plate(apron(q), 0.013)], 0)
    d = d + 0.0018 * np.cos(y * 2 * np.pi / 0.0115) * (np.max([cuisse(q), greave(q), tasset(q), apron(q)], 0) < 0) * (y > 0.13); d = np.minimum(d, smax(np.abs(leg0(q) - 0.002) - 0.0038, np.abs(y - 0.5555) - 0.0055, 0.002))
    knee = ell(q, [0.095, 0.487, 0.036], [0.046, 0.056, 0.036]); knee = smax(knee, 0.02 - q[:, 2], 0.006) + 0.004 * bump(y - 0.487, 0.0035); d = np.minimum(d, knee); r = q - [0.095, 0, 0]; t = 0.12; r = np.column_stack([r[:, 0] * np.cos(t) - r[:, 2] * np.sin(t), r[:, 1], r[:, 0] * np.sin(t) + r[:, 2] * np.cos(t)]); x, z = r[:, 0], r[:, 2]
    w = np.interp(z, [-0.09, -0.05, 0.03, 0.1, 0.15, 0.175], [0.03, 0.042, 0.042, 0.052, 0.044, 0.02]); top = np.interp(z, [-0.09, 0.0, 0.05, 0.1, 0.17], [0.1, 0.12, 0.09, 0.064, 0.04]); foot = smax(smax(np.abs(x) - w, y - top, 0.024), np.maximum(-0.088 - z, z - 0.172), 0.02) + 0.0045 * np.min([np.ones(len(P))] + [1 - bump(z - c, 0.0035) for c in (0.045, 0.078, 0.11)], 0) - 0.0045
    foot = smax(foot, 0.014 - y, 0.003); sole = smax(smax(np.abs(x) - w - 0.004, np.maximum(-0.092 - z, z - 0.177), 0.014), np.abs(y - 0.009) - 0.009, 0.003); sole = np.maximum(sole, -np.maximum(np.abs(z - 0.02) - 0.02, y - 0.009)); return np.min([d, foot, sole], 0)

# ---- its arms --------------------------------------------------------------------------------------------------------------------
HAND = {s: Fingers(s, 3.1, sk) for s in 'LR'}
def arm0(a): return chain(a, [(0.185, 1.31, 0), (0.234, 1.035, 0.0), (0.244, 0.78, 0.018)], [0.049, 0.038, 0.029], 0.02)
def guard(a): y = a[:, 1]; return least(y - 0.79, 0.978 - y - 0.12 * a[:, 2])
def lames(a): return [smax(ell(a, c, r, (0, 0, t)), a[:, 1] * -1 + lo + 0.25 * np.abs(a[:, 2]), 0.004) for c, r, t, lo in (([0.226, 1.232, 0], [0.053, 0.05, 0.063], -0.4, 1.2), ([0.216, 1.29, 0], [0.066, 0.053, 0.076], -0.4, 1.25), ([0.202, 1.337, 0], [0.081, 0.056, 0.088], -0.32, 1.302))]
def arms(P):
    q = mirror(P); a = hung(q); y = a[:, 1]; g = guard(a); b = arm0(a); d = b - plate(g, 0.0135, 0.006) + 0.0045 * bump(np.arctan2(a[:, 2] - 0.01, a[:, 0] - 0.24) - 0.9, 0.09) * (g > 0) + 0.0018 * np.cos(y * 2 * np.pi / 0.0115) * (g < 0); d = np.minimum(d, smax(np.abs(b - 0.002) - 0.0038, np.abs(y - 1.153) - 0.0055, 0.002))
    cop = ell(a, [0.238, 1.028, -0.022], [0.042, 0.05, 0.034]); d = np.minimum(d, smax(cop, a[:, 2] + 0.004, 0.006)); return np.min([d] + lames(a), 0)
def hands(P): return np.minimum(*[within(P, HAND[s].lo, HAND[s].hi, HAND[s].sdf) for s in 'LR']) - 0.0032
def knuckles(P):
    d = np.full(len(P), 1.0)
    for s in 'LR':
        h = HAND[s]
        def f(Q, h=h): o = h.own(Q); e = smax(np.abs(o[:, 0] - 0.0165) - 0.0045, np.maximum(np.abs(o[:, 1] + 0.056) - 0.034, np.abs(o[:, 2]) - 0.034 + 0.15 * np.abs(o[:, 1] + 0.05)), 0.005); return e * h.k
        d = np.minimum(d, within(P, h.lo, h.hi, f))
    return d
def wristband(P): a = hung(P); return np.where(P[:, 0] > 0, smax(np.abs(np.hypot(a[:, 0] - 0.2435, a[:, 2] - 0.0175) - 0.039) - 0.0065, np.abs(a[:, 1] - 0.7855) - 0.0135, 0.004), 1.0)

# ---- the belt: old leather over all that --------------------------------------------------------------------------------------------
def waist(P): return loft(P, lambda y: HALF(y) + 0.013, lambda y: FRONT(y) + 0.016, lambda y: BACK(y) + 0.016, 0.88, 1.02, power=2.35, edge=0.01)
def line(P): return 0.952 + 0.1 * P[:, 0]
def belt(P):
    y = P[:, 1] - line(P); d = smax(np.abs(waist(P)) - 0.006, np.abs(y) - 0.0175, 0.003); a = np.arctan2(P[:, 0], P[:, 2]); k = (a * 0.125 / 0.0165 + 0.5) % 1 - 0.5; d = np.minimum(d, np.where(np.abs(a) > 0.8, smax(np.hypot(k * 0.0165, waist(P) - 0.0085) - 0.0055, np.abs(y - 0.002) - 0.017, 0.003), 1.0))
    return np.minimum(d, np.maximum(smax(np.abs(waist(P) - 0.0085) - 0.004, np.maximum(np.abs(P[:, 0]) - 0.0235, np.abs(y) - 0.0205), 0.004), 0.02 - P[:, 2]))
HOL = np.array([0.0, 0.029, 0.014])
def iron(P): return grey.holster_full(P * [-1, 1, 1] - HOL)

# ---- the carbine -----------------------------------------------------------------------------------------------------------------------
LEAN = 0.35; H = HAND['R']; X, D, Z = H.R.T; B = -D * np.cos(LEAN) + Z * np.sin(LEAN); U = D * np.sin(LEAN) + Z * np.cos(LEAN); M = np.stack([np.cross(U, B), U, B], 1); FIST = H.at + H.R @ (TUNNEL * H.k)
def held(P): return (P - FIST) @ M + [0, -0.058, 0.0]  # across, up, ahead; the fist's round its grip
def carbine(P):
    q = held(P); x, y, z = q.T; body_ = poly(q, [(-0.05, -0.012), (-0.07, 0.03), (-0.05, 0.062), (0.2, 0.066), (0.29, 0.052), (0.3, 0.006), (0.2, -0.016), (0.05, -0.02)], 0.021, 0.008); body_ = body_ + 0.004 * bump(y - 0.022, 0.0035) * (z > 0.0) * (z < 0.26)
    stock = poly(q, [(-0.27, -0.05), (-0.275, 0.045), (-0.06, 0.052), (-0.06, 0.016), (-0.16, 0.008), (-0.21, -0.05)], 0.0145, 0.007); grip = poly(q, [(-0.024, -0.01), (0.026, -0.01), (0.012, -0.118), (-0.036, -0.112)], 0.0145, 0.01); mag = poly(q, [(0.13, 0.0), (0.185, 0.0), (0.2, -0.078), (0.15, -0.084)], 0.0125, 0.006)
    barrel = rod(q, 0.034, 0.26, 0.53, 0.0135); shroud = rod(q, 0.034, 0.26, 0.45, 0.021) + 0.0065 * step(-0.2, 0.35, np.cos((z - 0.285) * 2 * np.pi / 0.044)); end = rod(q, 0.034, 0.51, 0.548, 0.0195); end = np.maximum(end, 0.0095 - np.hypot(x, y - 0.034)); rail = bar(q, (0, 0.072, 0.09), (0.0075, 0.008, 0.095), 0.002); sight = bar(q, (0, 0.086, 0.16), (0.0055, 0.009, 0.011), 0.002)
    guard_ = bar(q, (0, -0.052, 0.052), (0.005, 0.003, 0.032)); guard_ = np.minimum(guard_, bar(q, (0, -0.034, 0.083), (0.005, 0.02, 0.003))); return np.min([body_, stock, grip, mag, barrel, shroud, end, rail, sight, guard_, bar(q, (0, -0.034, 0.045), (0.003, 0.012, 0.003))], 0)
MUZZLE = FIST + M @ (np.array([0, 0.034, 0.55]) - [0, -0.058, 0])
def lit_gun(q): x, y, z = q.T; return ((np.cos((z - 0.285) * 2 * np.pi / 0.044) > 0.55) & (z > 0.28) & (z < 0.45) & (np.hypot(x, y - 0.034) < 0.0185)) | ((np.abs(y - 0.022) < 0.0026) & (z > 0.02) & (z < 0.25) & (np.abs(x) > 0.008))

# ---- its colours -------------------------------------------------------------------------------------------------------------------------
PALE, DARK, CLOTH = srgb(0x343f4a), srgb(0x1f262d), srgb(0x121519)
def metal(P, N, col, inside):
    """Worn plate: `inside`: metres in from its edge (bare along it)."""
    n = fbm(P + 4, 9); c = col * (1 + 0.16 * n + 0.05 * noise(P, 300) + 0.16 * np.clip(N[:, 1], -0.6, 1))[:, None]; c = mix(c, srgb(0x464262) * col / PALE, 0.4 * step(0.0, 0.5, fbm(P + 14, 4)))
    c = mix(c, srgb(0x87929a), 0.7 * bump(inside - 0.003, 0.0022) * step(-0.35, 0.35, fbm(P + 24, 22))); scr = np.abs(noise(P * [1, 0.18, 1] + 0.01 * fbm(P, 20)[:, None], 70)); c = mix(c, srgb(0x707b82), 0.4 * step(0.05, 0.0, scr) * step(0.1, 0.4, fbm(P + 34, 8))); c = mix(c, srgb(0x1c1f22), 0.55 * step(0.15, 0.55, fbm(P + 44, 12)))
    return c * (1 - 0.6 * bump(inside + 0.001, 0.0022))[:, None]
def cloth(P): return CLOTH * (1 + 0.25 * fbm(P, 20) + 0.5 * np.cos(P[:, 1] * 2 * np.pi / 0.011))[:, None] * 1.1
def dirty(c, P): y = P[:, 1]; return np.clip(mix(c, srgb(0x3d362d), 0.55 * step(0.35, 0.02, y) * step(-0.3, 0.3, fbm(P + 9, 12))), 0, 1)
def helmet_c(P, N):
    q = mirror(P); x, y, z = q.T; e = np.abs(brow(q)); c = metal(P, N, PALE, np.where(brow(q) > 0, brow(q), 0.05)); low = brow(q) <= 0; c = np.where(low[:, None], metal(P, N, DARK * 1.25, np.full(len(P), 0.05)), c); jaw = low & (cheek(q) < 0) & (z > 0.02); c = np.where(jaw[:, None], metal(P, N, DARK * 0.9, -cheek(q)), c)
    ridge = chain(P, [(0, 1.62, 0.085), (0, 1.683, 0.0), (0, 1.676, -0.09), (0, 1.6, -0.195)], [0.004, 0.012, 0.0145, 0.006]) < 0.0015; c = np.where(ridge[:, None], metal(P, N, DARK, np.full(len(P), 0.05)), c); c = c * (1 - 0.6 * bump(z + 0.075 + 0.3 * (y - 1.56), 0.0025) * (y > 1.5))[:, None]
    slot = np.min([np.abs(y - 1.4735 + 0.0095 * i - 0.12 * x) for i in range(3)], 0); c = c * (1 - 0.85 * bump(slot, 0.0017) * (x > 0.012) * (x < 0.03) * (z > 0.075))[:, None]
    disc = (q - [0.0865, 1.508, 0.004]) @ rot(0, -0.12, 0.1); r = np.hypot(disc[:, 1], disc[:, 2]); on = (r < 0.034) & (x > 0.07); c = np.where(on[:, None], metal(P, N, DARK, 0.034 - r), c); c = np.where((on & (np.abs(r - 0.02) < 0.0023))[:, None], LIT, c)
    glass = ell(q, EYE, [0.0365, 0.0168, 0.0205], LOOK); c = c * (1 - 0.8 * np.exp(-np.maximum(glass, 0) / 0.006))[:, None]; e = (q - EYE) @ rot(*LOOK); k = np.hypot(e[:, 0] / 0.036, e[:, 1] / 0.0166); c = np.where((glass < 0.001)[:, None], mix(np.broadcast_to(LIT, c.shape), srgb(0x2a9fdc), 0.9 * step(0.45, 0.95, k)), c); return np.where((neck(P) < helmet(P))[:, None], cloth(P), c)
def trunk_c(P, N):
    q = mirror(P); x, y, z = q.T; c = cloth(P)
    for f, col in ((bands, DARK * 1.3), (under_breast, DARK * 1.35), (back, PALE), (breast, PALE), (spine_, DARK)): m = f(q); c = np.where((m > -0.0005)[:, None], metal(P, N, col, m), c)
    lit = ((x < 0.0042) & (z > 0) & (y > 1.2) & (y < 1.335)) | ((z > 0) & (np.abs(y - 1.191 - 0.32 * np.abs(x - 0.06)) < 0.0032) & (x > 0.012) & (x < 0.105)) | ((z < 0) & (x < 0.0035) & (y > 1.03) & (y < 1.33)); c = np.where(lit[:, None], LIT, c); g, rim = gorget(P); on = np.abs(g) < 0.0025; c = np.where(on[:, None], metal(P, N, DARK * 1.2, -rim), c); return np.where((on & (rim > -0.0075) & (rim < -0.002))[:, None], LIT, c)
def legs_c(P, N):
    q = mirror(P); y = q[:, 1]; c = cloth(P)
    for f, col in ((apron, DARK * 1.3), (cuisse, PALE), (greave, PALE), (tasset, PALE)): m = f(q); c = np.where((m > -0.0005)[:, None], metal(P, N, col, m), c)
    knee = smax(ell(q, [0.095, 0.487, 0.036], [0.046, 0.056, 0.036]), 0.02 - q[:, 2], 0.006); c = np.where((knee < 0.0045)[:, None], metal(P, N, DARK * 1.3, np.full(len(P), 0.05)), c); c = np.where((y < 0.127)[:, None], metal(P, N, DARK * 1.2, np.full(len(P), 0.05)), c); c = np.where((y < 0.0185)[:, None], CLOTH, c); ring = (np.abs(y - 0.5555) < 0.0056) & (leg0(q) < 0.0075); return dirty(np.where(ring[:, None], LIT, c), P)
def arms_c(P, N):
    a = hung(mirror(P)); y = a[:, 1]; c = cloth(P); g = guard(a); c = np.where((g > -0.0005)[:, None], metal(P, N, PALE, g), c); cop = smax(ell(a, [0.238, 1.028, -0.022], [0.042, 0.05, 0.034]), a[:, 2] + 0.004, 0.006); c = np.where((cop < 0.0012)[:, None], metal(P, N, DARK * 1.3, np.full(len(P), 0.05)), c); L = lames(a); k = np.argmin(L, 0)
    for i, (l, col, lo) in enumerate(zip(L, (PALE, DARK * 1.35, PALE), (1.2, 1.25, 1.302))): m = (k == i) & (l < 0.002); c = np.where(m[:, None], metal(P, N, col, y - lo - 0.25 * np.abs(a[:, 2])), c)
    ring = (np.abs(y - 1.153) < 0.0056) & (arm0(a) < 0.0075) & (np.min(L, 0) > 0.001); return np.where(ring[:, None], LIT, c)
def glove(P, N): k = knuckles(P) < 0.001; return np.where(k[:, None], metal(P, N, DARK * 1.3, np.full(len(P), 0.05)), CLOTH * 1.4 * (1 + 0.3 * fbm(P, 60))[:, None])
def band_c(P, N): a = hung(P); return np.where((np.abs(a[:, 1] - 0.7855) < 0.0042)[:, None], LIT, metal(P, N, DARK * 0.8, 0.0135 - np.abs(a[:, 1] - 0.7855)))
def belt_c(P, N):
    c = grey.leather(0x4b2f1c, 0x7a5533, 0x2a1a10)(P, N); y = P[:, 1] - line(P); a = np.arctan2(P[:, 0], P[:, 2]); k = (a * 0.125 / 0.0165 + 0.5) % 1 - 0.5; r = np.hypot(k * 0.0165, waist(P) - 0.0085) - 0.0055; c = np.where(((r < 0.0009) & (np.abs(a) > 0.8) & (np.abs(y) > 0.006))[:, None], srgb(0xa98444) * (0.8 + 0.5 * np.clip(N[:, 1] + 0.2, 0, 1))[:, None], c)
    b = (np.abs(P[:, 0]) < 0.024) & (P[:, 2] > 0.02) & (waist(P) > 0.0065); m = srgb(0x9c937c) * (0.85 + 0.3 * N[:, 1])[:, None] * (1 - 0.6 * bump(np.maximum(np.abs(P[:, 0]) - 0.0155, np.abs(y) - 0.013), 0.0016))[:, None]; return np.where(b[:, None], m, c)
def iron_c(P, N): return grey.full_colour(P * [-1, 1, 1] - HOL, N * [-1, 1, 1])
def carbine_c(P, N): q = held(P); z = q[:, 2]; c = metal(P, N, DARK * 1.15, np.full(len(P), 0.05)); c = np.where(((z < -0.055) | (q[:, 1] < -0.021) | (q[:, 1] > 0.067))[:, None], metal(P, N, DARK * 0.7, np.full(len(P), 0.05)), c); return np.where(lit_gun(q)[:, None], LIT, c)

# ---- its bones, and the pieces --------------------------------------------------------------------------------------------------------
def all_on(bone): return lambda P: Weights(sk, len(P)).all(bone)
def trunk_w(P): y = P[:, 1]; return Weights(sk, len(P)).all('hips').give('spine', step(0.985, 1.055, y)).give('chest', step(1.09, 1.15, y)).give('neck', 0.5 * step(1.35, 1.38, y) * (np.hypot(P[:, 0], P[:, 2]) < 0.09))
def helmet_w(P): return Weights(sk, len(P)).all('neck').give('chest', step(1.36, 1.335, P[:, 1])).give('head', np.maximum(step(1.41, 1.45, P[:, 1]), (helmet(P) < 0.002) * 1.0))
def legs_w(P):
    y = P[:, 1]; w = Weights(sk, len(P)).all('hips'); r = step(-0.02, 0.02, P[:, 0]); k = step(0.9, 0.78, y); w.give('hipL', k * r); w.give('hipR', k * (1 - r) / np.maximum(1 - k * r, 1e-6))
    for s, m in (('L', P[:, 0] > 0), ('R', P[:, 0] <= 0)): w.give('knee' + s, step(0.53, 0.46, y) * m); w.give('ankle' + s, step(0.125, 0.09, y) * m)
    return w
def arms_w(P):
    w = Weights(sk, len(P)).all('chest'); a = hung(mirror(P)); y = a[:, 1]; top = smax(ell(a, [0.202, 1.337, 0], [0.081, 0.056, 0.088], (0, 0, -0.32)), 1.302 - y, 0.004) < 0.004
    for s, m in (('L', P[:, 0] > 0), ('R', P[:, 0] <= 0)): w.give('shoulder' + s, np.where(top, 0.55, step(1.36, 1.3, y) * 1.0) * m); w.give('elbow' + s, step(1.045, 1.0, y) * m); w.give('wrist' + s, step(0.775, 0.75, y) * m)
    return w
def hands_w(P): w = Weights(sk, len(P)).all('wristL'); w.give('wristR', (P[:, 0] < 0) * 1.0); return w
def slung(P): return Weights(sk, len(P)).all('hips').give('hipR', step(0.9, 0.79, P[:, 1]) * 0.7)
def pieces(k=1.0):
    T = lambda n: int(n * k); lo = np.min([HAND[s].lo for s in 'LR'], 0) - 0.01; hi = np.max([HAND[s].hi for s in 'LR'], 0) + 0.01; F = 0.0042
    both = lambda f, g: lambda P: np.minimum(f(P), g(P))
    return [Piece('helmet', both(helmet, neck), [-0.13, 1.3, -0.24], [0.13, 1.71, 0.15], F * 0.85, T(2300), helmet_c, helmet_w, 1.5), Piece('trunk', both(trunk, lambda P: gorget(P)[0]), [-0.19, 0.88, -0.14], [0.19, 1.42, 0.14], F, T(2200), trunk_c, trunk_w, 1.1),
            Piece('legs', legs, [-0.2, -0.01, -0.14], [0.2, 1.01, 0.21], F * 1.1, T(2900), legs_c, legs_w, 0.8), Piece('arms', arms, [-0.56, 0.75, -0.12], [0.56, 1.42, 0.12], F * 1.1, T(2500), arms_c, arms_w, 0.95), Piece('hands', both(hands, knuckles), lo, hi, F * 0.9, T(1500), glove, hands_w, 0.9),
            Piece('band', wristband, [0.35, 0.65, -0.07], [0.62, 0.95, 0.1], 0.003, T(260), band_c, all_on('elbowL'), 1.0), Piece('belt', belt, [-0.17, 0.89, -0.14], [0.17, 1.0, 0.14], 0.0036, T(700), belt_c, all_on('hips'), 1.0), Piece('iron', iron, [-0.23, 0.69, -0.17], [-0.09, 1.04, 0.1], 0.0036, T(560), iron_c, slung, 0.9),
            Piece('carbine', carbine, np.minimum(FIST, MUZZLE) - 0.36, np.maximum(FIST, MUZZLE) + 0.14, 0.0044, T(1100), carbine_c, all_on('wristR'), 1.0)]

if __name__ == '__main__':
    kit.occlusion = (lambda f: lambda P, N, world, reach=None: f(P, N, world, (0.005, 0.012, 0.026, 0.05)))(kit.occlusion)
    r = lambda p: np.round((p - S * [-1, 1, 1]) @ TURN['R'] + S * [-1, 1, 1], 5).tolist()  # (hanging)
    build(sys.argv, 'elite', sk, pieces(), size=int(os.environ.get('SIZE', 1024)), info={'armOut': OUT, 'muzzle': r(MUZZLE)})
