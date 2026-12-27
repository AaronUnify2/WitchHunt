"""The four campers off the camcorder's tape, alive (camperDan, camperJess, camperMarcus) and as the Hanged
(hangedA Dan, hangedB Jess, hangedC Marcus, hangedD Kyle: docs/HANGED_PLAN.md). No art of them, so they're made up: the
same face, hair and clothes both ways, so he knows them. Dead: the neck pulled long, the arms too long, the fingers dark
and hooked; dry and grey; the clothes faded, torn and earthy; a real noose, its knot under one ear (`knot` in the file: where
the game's rope is tied on, and how much of that point goes with the neck and the head).

    python campers.py [out] [camperDan hangedA ...]"""
import os, sys
import numpy as np
from kit import *
from head import Head, Blend, srgb
from parts import *
from clothes import *
from agents import man, hairline, Cut, faces
from townsfolk import Long, foot

DIRT = srgb(0x4a3a28); BURN = srgb(0x4d2a22); ROPE = srgb(0x8c7750)
STRETCH = 0.115 # the neck's extra, metres
ALIVE = Skeleton({'neck': (0, 1.455, 0), 'head': (0, 1.532, 0.01), 'shoulderL': (0.183, 1.415, -0.004), 'elbowL': (0.213, 1.135, -0.006), 'wristL': (0.227, 0.878, 0.016), 'hipL': (0.095, 0.92, 0), 'kneeL': (0.097, 0.5, 0.008), 'ankleL': (0.1, 0.085, -0.02)})
DEAD = Skeleton({'neck': (0, 1.455, 0), 'head': (0, 1.532 + STRETCH, 0.01), 'shoulderL': (0.178, 1.405, -0.004), 'elbowL': (0.208, 1.095, -0.006), 'wristL': (0.225, 0.748, 0.02), 'hipL': (0.095, 0.92, 0), 'kneeL': (0.097, 0.5, 0.008), 'ankleL': (0.1, 0.085, -0.02)})
INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]

# ---- their faces -----------------------------------------------------------------------------------------------------------
def slack(base, drop):
    """The jaw hung open by `drop`, the eyes and the temples sunk."""
    def morph(M, h):
        M = base(M, h); x, y, z = M.T.copy(); mouth = (M[13, 1] + M[14, 1]) / 2; low = step(mouth + 0.0002, mouth - 0.0016, y); low[[14, 87, 178, 88, 95, 317, 402, 318, 324]] = 1; low[[13, 82, 81, 80, 191, 312, 311, 310, 415, 78, 308, 61, 291]] = 0
        w = (M[308, 0] - M[78, 0]) / 2; bow = np.clip(1 - (np.abs(x - M[13, 0]) / w) ** 2, 0, 1) ** 0.6; lips = step(mouth - 0.016, mouth - 0.006, y); y = y - drop * low * (bow * lips + (1 - lips) * step(0.075, 0.03, np.abs(x))); z = z - 0.004 * low * step(0.06, 0.02, np.abs(x)); y = y - 0.0052 * np.exp(-((np.abs(x - M[13, 0]) - w) / 0.0085) ** 2 - ((M[:, 1] - mouth) / 0.011) ** 2)
        for s in (468, 473):
            r = np.hypot(x - M[s, 0], (y - M[s, 1]) * 1.25); z = z - 0.0062 * np.exp(-((r - 0.013) / 0.009) ** 2)
        return np.column_stack([x, y + h.chin - y[152], z])
    return morph

class Hung(Blend):
    """A face on a neck pulled too long: thin in the middle, its cords standing out; the mouth hangs open."""
    side = 1  # the ear the knot's under: 1 their left
    def neck(self, P):
        c = self.chin; r = self.neck_r; x = np.abs(P[:, 0])
        d = chain(P, [(0, c - 0.23, -0.034), (0, c - 0.16, -0.031), (0, c - 0.08, -0.026), (0, c + 0.0, -0.022), (0, c + 0.07, -0.016)], [r * 1.1, r * 0.83, r * 0.73, r * 0.82, r * 0.98], 0.02)
        Q = P.copy(); Q[:, 0] = x; cord = chain(Q, [(0.017, c - 0.2, 0.014), (0.032, c - 0.1, 0.001), (0.047, c + 0.0, -0.016)], [0.0075, 0.0068, 0.0085])
        gullet = chain(P, [(0, c - 0.2, 0.011), (0, c - 0.1, 0.0155), (0, c - 0.02, 0.016)], [0.008, 0.0095, 0.008])
        return smin(smin(d, cord, 0.011), gullet, 0.013)
    def sdf(self, P):
        d = super().sdf(P); M = self.M; u, l = M[13], M[14]; w = (M[308, 0] - M[78, 0]) / 2; c = [0, (u[1] + l[1]) / 2, max(u[2], l[2]) - 0.004]
        return smax(d, -ell(P, c, [w * 0.8, (u[1] - l[1]) / 2 + 0.0002, 0.02]), 0.0022)

def withered(H, hair, marks=1.0):
    """The skin gone grey, bruised round the eyes, dark in the mouth, rubbed raw by the rope; the eyes clouded."""
    def f(P, N):
        c = H.paint(P, N, hair); g = c.mean(1, keepdims=True); tint = H.skin / H.skin.mean(); face = np.ones((len(P), 1))
        k = (c * 0.26 + g * (tint * 0.22 + 0.78 * np.array([0.97, 0.99, 0.85])) * 0.74) * 0.9; c = c * (1 - face) + k * face; q = P[:, :2]; front = P[:, 2] > 0.03; M = H.M
        for s in (468, 473):
            r = np.hypot(q[:, 0] - M[s, 0], (q[:, 1] - M[s, 1] + 0.003) * 1.2); c = c * (1 - 0.68 * marks * np.exp(-(r / 0.0205) ** 2) * front * step(0.006, 0.0095, r))[:, None] * (1 - np.exp(-(r / 0.02) ** 2)[:, None] * front[:, None] * [0.0, 0.05, 0.02])
        for s in (-1, 1): c = c * (1 - 0.48 * np.exp(-(((q[:, 0] - s * 0.044) / 0.013) ** 2 + ((q[:, 1] - M[14, 1] - 0.014) / 0.022) ** 2)) * front)[:, None]  # the cheeks, hollow
        lip = polygon(q, M[[61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146], :2]); k = (step(0.001, -0.0012, lip) * front * 0.55)[:, None]; c = c * (1 - k) + c * [0.62, 0.55, 0.6] * k
        hole = polygon(q, M[INNER, :2]); k = (step(0.0008, -0.0008, hole) * front)[:, None]; up = M[13, 1]; teeth = (step(0.0052, 0.0042, up - q[:, 1] + 6 * q[:, 0] ** 2) * (np.abs(q[:, 0]) < 0.014) * (0.7 + 0.3 * np.abs(np.sin(q[:, 0] * 520))))[:, None]
        c = c * (1 - k) + (np.array([0.05, 0.035, 0.032]) * (1 - teeth) + np.array([0.34, 0.31, 0.24]) * teeth) * k
        vein = np.exp(-(np.abs(fbm(P * [1, 0.6, 1] + 2, 26, 2)) / 0.035) ** 2) * 0.13 * marks; c = c * (1 - (vein[:, None] * [1.0, 0.75, 0.6]) * face)
        n = noose_plane(H, P); raw = np.exp(-((n + 0.004) / 0.017) ** 2) * (0.75 + 0.5 * fbm(P * [1, 3, 1], 50)); raw = np.clip(raw, 0, 0.92)[:, None] * (P[:, 1] < H.chin + 0.045)[:, None]; c = c * (1 - raw) + BURN * (0.8 + 0.3 * noise(P, 300))[:, None] * raw * (0.5 + H.skin.mean())
        low = step(0.02, -0.14, n)[:, None] * 0.12; c = c * (1 + low)
        soil = step(0.12, 0.62, fbm(P + 11, 15))[:, None] * 0.55; c = c * (1 - soil) + DIRT * soil
        return c * (1 + 0.16 * fbm(P, 45) + 0.12 * fbm(P + 30, 17))[:, None]
    return f

def noose_plane(H, P):
    """Metres above the noose's plane (the head's own space): it climbs to the knot under the ear, and to the nape."""
    s = H.side; n = np.array([-0.4 * s, 1.0, 0.14]); n = n / np.linalg.norm(n); return (P - [0, H.chin - 0.012, -0.02]) @ n

class Lank(Cut):
    """Her fair hair: a cap of it parted in the middle, and locks hanging from it to her shoulders. Dead (wet), they've gone
    to rats' tails, and longer."""
    wet = 0.0
    def hang(self):
        if hasattr(self, 'locks_'): return self.locks_
        H = self.H; rng = np.random.default_rng(4); out = []; n = 30; e, c = H.eye, H.chin
        for i in range(n):
            a = np.radians(np.interp(i, [0, n / 2 - 1, n / 2, n - 1], [50, 178, 182, 310])); s, k = np.sin(a), np.cos(a); wob = rng.uniform(-1, 1, 6); end = c - 0.075 - 0.075 * self.wet + 0.022 * wob[0] + 0.03 * max(0, k)
            R = lambda m, z=0.0: np.array([s * 0.0775 * m, 0, -0.012 + z + k * 0.0935 * m]); thick = 0.0165 - 0.0045 * self.wet + 0.002 * wob[1]; out_ = 1.0 + 0.05 * wob[2]
            pts = [R(0.62) + [0, e + 0.092, 0], R(0.97) + [0, e + 0.045, 0], R(1.02) + [0, e - 0.02, 0], R(0.98 * out_) + [0.004 * wob[3], e - 0.075, 0.004 * wob[4]], R(0.9 * out_) + [0.008 * wob[3], (e - 0.075 + end) / 2, 0.006 * wob[4]], R(0.86 * out_, 0.006 * wob[5]) + [0.012 * wob[4], end, 0]]
            out.append((pts, [thick * q for q in (0.55, 0.9, 1.0, 0.95, 0.78, 0.22 if self.wet else 0.45)]))
        self.locks_ = strands(out); return self.locks_
    def sdf(self, P): return smin(Cut.sdf(self, P), self.hang()(P) + 0.0011 * np.sin(np.arctan2(P[:, 0], -P[:, 2] - 0.012) * 130 + P[:, 1] * 25), 0.007)
    def paint(self, P, N):
        c = Cut.paint(self, P, N); a = np.arctan2(P[:, 0], -P[:, 2] - 0.012); A = np.column_stack([np.cos(a) * 0.4, np.sin(a) * 0.4, P[:, 1] * 0.05]); s = 0.55 * noise(A, 90) + 0.45 * noise(A + 5, 230)
        down = self.colour * (1 + 0.42 * s - 0.25 * step(self.H.eye, self.H.chin - 0.08, P[:, 1]) * self.wet)[:, None]; k = step(self.H.eye + 0.05, self.H.eye + 0.01, P[:, 1])[:, None]; return c * (1 - k) + down * k

class Capped(Cut):
    """What shows of his hair under the cap."""
    def sdf(self, P): return smax(super().sdf(P), P[:, 1] - self.H.eye - 0.04 + 0.1 * np.minimum(0, P[:, 2] - 0.02), 0.003)

def cap_on(H, colour, deep=0.106):
    """A baseball cap: six panels, a button, a curved peak."""
    rim = H.eye + 0.034
    def crown(P): return ell(P, [0, H.eye + 0.036, -0.004], [0.087 + (deep - 0.106) * 0.3, 0.094, deep])
    def sdf(P):
        up = P[:, 1] - rim + 0.10 * np.minimum(0, P[:, 2] - 0.02); a = np.arctan2(P[:, 0], P[:, 2] + 0.004); seam = 0.0011 * np.exp(-(((a / (np.pi / 3) + 0.5) % 1 - 0.5) / 0.035) ** 2)
        d = smax(crown(P) + seam, -up, 0.004); d = smin(d, ell(P, [0, H.eye + 0.13, -0.004], [0.008, 0.005, 0.008]), 0.002)
        z = P[:, 2]; x = P[:, 0]; plan = np.hypot(x / 0.076, np.maximum(z - 0.075, -0.01) / 0.083) - 1; plan = np.where(z < 0.06, 0.05, plan * 0.07); bend = rim + 0.006 - 5.2 * x * x - 0.22 * np.maximum(0, z - 0.08)
        return smin(d, smax(plan, np.abs(P[:, 1] - bend) * 0.9 - 0.0028, 0.003), 0.005)
    def paint(P, N):
        a = np.arctan2(P[:, 0], P[:, 2] + 0.004); seam = np.exp(-(((a / (np.pi / 3) + 0.5) % 1 - 0.5) / 0.02) ** 2) * (P[:, 1] > rim + 0.01) * step(H.eye + 0.13, H.eye + 0.11, P[:, 1]); c = np.asarray(colour) * (1 + 0.14 * fbm(P, 22) + 0.05 * noise(P, 340) - 0.4 * seam)[:, None]
        patch = np.maximum(np.abs(P[:, 0]) - 0.026, np.abs(P[:, 1] - rim - 0.045) - 0.017); on = (P[:, 2] > 0.04) & (patch < 0); c = np.where(on[:, None], srgb(0xb0a68a) * (0.9 + 0.1 * noise(P, 200))[:, None], c); mark = on & (np.abs(np.abs(P[:, 0]) * 1.1 + (P[:, 1] - rim - 0.053)) < 0.0035)
        return np.where(mark[:, None], srgb(0x39463a), c * (1 - 0.35 * (N[:, 1] < -0.5))[:, None])
    return sdf, paint

class WornCap:
    """Earl's cap (Dec 27, Aaron: "Earl's hat isn't sitting quite right"): made to the head it's on, so it can't float: pulled
    down over the top of his ears and the back of his hair, a soft crown that stands up at the front, its opening arched over
    his brow with the peak sewn along that arch, a band inside, a strap and its gap at the back, sweat and years on it."""
    def __init__(self, H, hair, colour):
        self.H, self.colour = H, np.asarray(colour); e = H.eye; f = lambda q: np.minimum(H.sdf(q), hair.sdf(q)); ys = np.linspace(e + 0.004, e + 0.10, 9)
        def far(y, d):
            t = np.linspace(0.03, 0.15, 241); q = np.array([0, y, -0.005]) + t[:, None] * np.asarray(d, float); i = np.where(f(q) < 0)[0]; return t[i[-1]] if len(i) else 0.03
        w, a, b = (max(far(y, d) for y in np.linspace(e + 0.03, e + 0.05, 5)) for d in ([1, 0, 0], [0, 0, 1], [0, 0, -1])); self.w, self.a, self.b = w + 0.0045, a + 0.0035, b + 0.0045; self.top = e + 0.121
    def rim(self, P):
        """The height of its edge, by where round the head: arched at the brow, just over the ears, lowest behind."""
        x, z = P[:, 0], P[:, 2] + 0.005; g = np.abs(np.degrees(np.arctan2(x, z))); side = Curve((0, 0.0355), (20, 0.0320), (45, 0.0195), (62, 0.0120), (85, 0.0125), (110, 0.012), (140, 0.003), (180, -0.003))
        return self.H.eye + side(g)
    def shell(self, P):
        """Metres from the crown's outside."""
        e, H = self.H.eye, self.H; x, y, z = P[:, 0], P[:, 1], P[:, 2] + 0.005; f = np.where(z > 0, 1.0, 0.0); h = np.clip((y - e - 0.030) / (self.top - e - 0.030), 0, 1.6)
        lean = 1 - 0.035 * step(e + 0.02, e - 0.01, y)  # (drawn in at the hem)
        front = self.a * lean; back = self.b * lean; wide = self.w * lean; c = np.where(z > 0, front, back)
        k = (np.abs(x / wide) ** 2.15 + np.abs(z / c) ** 2.15) ** (1 / 2.15); up = 1.98 + 0.55 * step(-0.05, 0.06, z); r = (k ** up + h ** up) ** (1 / up)
        g = np.sqrt((x / wide ** 2) ** 2 + (z / c ** 2) ** 2 + (h / (self.top - e - 0.030)) ** 2) / np.maximum(r, 1e-4); d = (r - 1) / np.maximum(g, 4.0)
        a = np.arctan2(x, z); high = step(self.top - 0.004, self.top - 0.03, y); seam = 0.0010 * np.exp(-(((a / (np.pi / 3) + 0.5) % 1 - 0.5) / 0.03) ** 2) * high
        soft = 0.0016 * fbm(P * [1, 1.5, 1] + 3, 24) * step(e + 0.03, e + 0.07, y) + 0.0022 * np.exp(-((y - e - 0.092 - 0.012 * np.sin(a * 2 + 1)) / 0.009) ** 2) * step(0.02, -0.03, z)  # (years of being sat on: a crease behind)
        return d + seam + soft
    def peak(self, P):
        e = self.H.eye; x, y, z = P[:, 0], P[:, 1], P[:, 2]; half = 0.074; root = self.a * 0.93 - 0.005; long = 0.068
        s = np.clip(np.abs(x) / half, 0, 1.4); edge = root + long * (1 - s ** 2.6 * 0.62) - 0.022 * s ** 6; plan = smax(np.abs(x) - half, z - edge, 0.012); plan = np.maximum(plan, 0.036 - z)
        out = np.maximum(0, z - root); mid = e + 0.0360 - 4.1 * x * x - 1.6 * out * x * x * 14 - 0.20 * out - 0.9 * out * out
        slope = np.sqrt(1 + (7.8 * x + 45 * out * x) ** 2 + 0.06); return smax(plan * 0.9, np.abs(y - mid) / slope - 0.0021, 0.0025)
    def sdf(self, P):
        d = self.shell(P); up = P[:, 1] - self.rim(P); e = self.H.eye; z = P[:, 2] + 0.005; y = P[:, 1]
        gap = np.hypot(P[:, 0] / 0.030, np.minimum(0, y - e - 0.012) * 0 + np.maximum(0, y - e - 0.010) / 0.026) - 1; gap = np.where(z < 0, gap * 0.022, 0.05)  # (the half-moon at the back)
        body = smax(smax(d, -up, 0.0018), -gap, 0.002); strap = np.maximum(np.maximum(np.abs(d + 0.0015) - 0.0014, np.abs(y - e - 0.0055) - 0.0062), np.where(z < 0, np.abs(P[:, 0]) - 0.040, 0.05))
        body = np.minimum(body, strap); body = smin(body, ell(P, [0, self.top + 0.0012, -0.005], [0.0075, 0.0042, 0.0075]), 0.0015); return smin(body, self.peak(P), 0.0022)
    def paint(self, P, N):
        e = self.H.eye; x, y, z = P[:, 0], P[:, 1], P[:, 2] + 0.005; a = np.arctan2(x, z); d = self.shell(P); up = y - self.rim(P); pk = self.peak(P); peak = (pk < 0.0012) & (d > 0.0012); high = step(self.top - 0.002, self.top - 0.02, y)
        dist = ((a / (np.pi / 3) + 0.5) % 1 - 0.5) * (np.pi / 3) * 0.09; seam = np.exp(-(dist / 0.0011) ** 2) * high * (up > 0.002) * ~peak; stitch = (np.exp(-((np.abs(dist) - 0.0042) / 0.0006) ** 2) * high * (up > 0.006) * ~peak) * (0.6 + 0.4 * np.sign(np.sin(y * 1800)))
        rows = np.zeros(len(P)); root = self.a * 0.93 - 0.005; s = np.clip(np.abs(x) / 0.074, 0, 1.4); edge = root + 0.068 * (1 - s ** 2.6 * 0.62) - 0.022 * s ** 6; run = edge - P[:, 2]; rows = np.where(peak, np.exp(-(((run / 0.0085) % 1 - 0.5) / 0.055) ** 2), 0)
        c = self.colour * (1 + 0.16 * fbm(P, 20) + 0.08 * noise(P * [1, 3, 1], 300) + 0.05 * noise(P * [3, 1, 3], 300))[:, None]
        sun = step(0.2, 0.95, N[:, 1])[:, None] * 0.24; c = c * (1 - sun) + (c * 0.55 + srgb(0xb4705c) * 0.55) * sun  # (faded on top)
        c = c * (1 - 0.42 * seam - 0.16 * stitch - 0.20 * rows)[:, None]; sweat = (np.exp(-((up - 0.006 - 0.005 * noise(P, 60)) / 0.007) ** 2) * ~peak * 0.42 + peak * 0.30 * step(0.006, 0.0, np.abs(run)))[:, None]; c = c * (1 - sweat) + srgb(0x3a1a14) * sweat
        q = np.column_stack([x, y - e - 0.069]); w, h = 0.0265, 0.0175; r = np.maximum(np.abs(q[:, 0]) - w, np.abs(q[:, 1]) - h); on = (z > 0.03) & ~peak & (r < 0); cloth = srgb(0xb8ad8c) * (0.93 + 0.08 * noise(P, 260) + 0.06 * noise(P, 90))[:, None]
        far = np.abs(np.abs(q[:, 0] + 0.004) * 1.15 + q[:, 1] - 0.0085); near = np.abs(np.abs(q[:, 0] - 0.011) * 1.15 + q[:, 1] - 0.001); line = (np.minimum(far, np.where(np.abs(q[:, 0] - 0.011) < 0.013, near, 1)) < 0.0024) & (q[:, 1] > -0.0125); border = r > -0.0022
        cloth = np.where((line | border)[:, None], srgb(0x2f4236) * (0.9 + 0.2 * noise(P, 400))[:, None], cloth); c = np.where(on[:, None], cloth, c)
        inside = (d < -0.0022) & ~peak; c = np.where(inside[:, None], srgb(0x4a2a20), c); strap = (z < 0) & (np.abs(x) < 0.040) & (np.abs(y - e - 0.0055) < 0.0066) & (np.hypot(x / 0.030, np.maximum(0, y - e - 0.010) / 0.026) < 1.02); c = np.where(strap[:, None], srgb(0x5a1d17), c)
        return np.clip(c * np.where(peak & (N[:, 1] < -0.3), 0.5, 1)[:, None], 0, 1)

# ---- their clothes ---------------------------------------------------------------------------------------------------------
def jag(a, seed=0.0, rough=2.2):
    """0..1 round a torn edge."""
    q = np.column_stack([np.cos(a) * rough + seed, np.sin(a) * rough, a * 0 + seed * 3.1]); return np.clip(0.5 + 0.75 * noise(q, 1) + 0.35 * noise(q, 3.7), 0, 1)

class Coat(Jumper):
    """An outdoor top: `kind` flannel (a checked shirt), fleece (a zipped jacket), field (an olive jacket, four pockets) or
    canvas (a tan work coat, a cord collar). torn: how far its edges are ripped back (metres)."""
    def __init__(self, sk, *a, kind='flannel', torn=0.0, seed=0.0, trim=None, **k): super().__init__(sk, *a, **k); self.kind = kind; self.torn = torn; self.seed = seed; self.trim = trim

    def folds(self, P):
        y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2]); up = y - self.hem; thick = self.kind != 'flannel'
        hang = np.sin(a * 5 + 0.7 + 3 * up) * 0.0042 * step(0.3, 0.03, up); pull = step(0.18, 0.36, up) * np.sin(a * 6 + up * 16 * np.sign(P[:, 0]) + 0.8) * 0.002
        slump = np.exp(-((up - 0.16) / 0.09) ** 2) * np.sin(up * 80 + 2.4 * np.sin(a * 2 + 0.7 + self.seed) + a * 1.5) * 0.0028
        front = (P[:, 2] > 0.02) * 0.0028 * step(0.017, 0.013, np.abs(P[:, 0])) * (self.kind != 'fleece')
        return hang + pull + slump + front + (0.003 if thick else 0.002) * fbm(P * [1, 0.7, 1] + self.seed, 14) + 0.005 * thick

    def trunk(self, P):
        d = super().trunk(P)
        return smax(d, self.hem + self.torn * jag(np.arctan2(P[:, 0], P[:, 2]), self.seed) - P[:, 1], 0.003) if self.torn else d

    def sleeve(self, P, s):
        S, E, W, L, ax, t, a = self.frame(P, s); r = self.arm; end = L + self.long; F = S + ax * (end + 0.01); l = np.linalg.norm(E - S)
        top = S + [self.inset * (1 if s == 'L' else -1), -0.024, 0]; mid = E + (F - E) * 0.5
        d = chain(P, [top, S + (E - S) * 0.25, S + (E - S) * 0.6, E, mid, F], [r[0], r[1], r[2], r[3], r[4], r[5]], 0.022)
        fold = np.exp(-((t - l) / 0.055) ** 2) * np.sin(t * 135 + np.cos(a) * 2.4) * 0.0032 + np.exp(-((end - t - 0.05) / 0.05) ** 2) * np.sin(t * 150 + a * 1.4) * 0.0022 + 0.0022 * fbm(P + self.seed, 17)
        cut = end - (self.torn * 1.5 * jag(a, self.seed + (3 if s == 'L' else 8)) if self.torn else 0); return smax(d - fold, t - cut, 0.003)

    def lapel(self, P):
        """The collar, turned down (the fleece's stands up)."""
        q = self.rim(P); k = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); r = self.neck[2]; y = q[:, 1]
        if self.kind == 'fleece': return smax(smax(np.abs(k - r - 0.004 - 0.15 * y) - 0.0048, np.abs(y - 0.022) - 0.026, 0.004), 0.16 - np.abs(a) + 0.0 * y, 0.004)
        deep = 0.038 + 0.024 * np.exp(-((np.abs(a) - 0.45) / 0.4) ** 2); flap = np.abs(k - r - 0.0045 - 0.42 * (0.02 - y)) * 0.92 - 0.0034; flap = smax(flap, np.maximum(y - 0.02, 0.02 - deep - y), 0.003)
        open_ = 0.10 + 5.0 * np.maximum(0, 0.02 - y); return smax(flap, (open_ - np.abs(a)) * r, 0.003)

    def lay(self, P):
        """Round it and along it, for patterns: (u, v, which sleeve: 0 none)."""
        a = np.arctan2(P[:, 0], P[:, 2]); u, v = a * 0.16, P[:, 1].copy(); arm = np.zeros(len(P)); on = self.trunk(P)
        for i, s in enumerate('LR'):
            S, E, W, L, ax, t, b = self.frame(P, s); m = (self.sleeve(P, s) < on - 0.003) & (P[:, 0] * (1 if s == 'L' else -1) > 0); u = np.where(m, b * 0.055, u); v = np.where(m, t, v); arm = np.where(m, i + 1, arm)
        return u, v, arm

    def paint(self, P, N, lapel=False):
        x, y, z = P.T; u, v, arm = self.lay(P); trunk = arm == 0; F = trunk & (z > 0.02); line = lambda d, w: np.exp(-(d / w) ** 2); band = lambda q, p, w: step(w / 2 + 0.0012, w / 2 - 0.0012, np.abs((q / p) % 1 - 0.5) * p)
        dark = np.zeros(len(P)); light = np.zeros(len(P)); base = np.broadcast_to(self.colour, P.shape).copy(); T = np.array(self.trim if self.trim is not None else self.colour * 0.5)
        if self.kind == 'flannel':
            if lapel: q = self.rim(P); u, v = np.arctan2(q[:, 0], q[:, 2]) * 0.075, q[:, 1]
            p = 0.058; wide = 0.5 * band(u, p, 0.022) + 0.5 * band(v, p, 0.022); base = base * (1 - wide)[:, None] + T * wide[:, None]; thin = 0.5 * np.maximum(band(u + p / 2, p, 0.0035), band(v + p / 2, p, 0.0035)); base = base * (1 - thin)[:, None] + srgb(0xb9a88c) * thin[:, None]; base = base * (1 + 0.07 * np.sin((u + v) * 2600))[:, None]
        elif self.kind == 'fleece': base = base * (1 + 0.16 * noise(P, 210) + 0.08 * noise(P, 480))[:, None]; yoke = step(1.33, 1.335, y) if not lapel else np.ones(len(P)); yoke = np.where(trunk, yoke, step(0.06, 0.055, v)); base = base * (1 - yoke)[:, None] + T * (1 + 0.12 * noise(P, 300))[:, None] * yoke[:, None]; dark += trunk * line(y - 1.332, 0.0014) * 0.4
        else: base = base * (1 + 0.09 * fbm(P, 9) + 0.06 * noise(P * [1, 0.2, 1], 500) + 0.05 * noise(P, 360))[:, None]
        if self.kind == 'canvas' and lapel: base = np.broadcast_to(T, P.shape) * (1 + 0.3 * np.sin(np.arctan2(self.rim(P)[:, 0], self.rim(P)[:, 2]) * 0.075 * 2600))[:, None]
        if not lapel:
            if self.kind == 'fleece': dark += F * line(x, 0.0036) * 0.6; light += F * line(np.abs(x) - 0.0016, 0.0009) * (0.5 + 0.5 * np.sin(y * 2400)) * 1.6; pk = line(np.abs(np.abs(x) - 0.1 - 0.28 * (y - 0.98)), 0.0022) * (np.abs(y - 0.99) < 0.07); dark += F * pk * 0.6
            else:
                dark += F * line(np.abs(x) - 0.0155, 0.0013) * 0.4; light += F * line(np.abs(x) - 0.0125, 0.0009) * 0.12
                rows = {'flannel': [(0.088, 1.255, 0.05, 0.055)], 'field': [(0.09, 1.262, 0.052, 0.06), (0.103, 0.985, 0.06, 0.075)], 'canvas': [(0.1, 1.0, 0.06, 0.07)]}[self.kind]
                for cx, cy, w, h in rows:
                    b = np.maximum(np.abs(np.abs(x) - cx) - w, np.abs(y - cy) - h); dark += F * line(b, 0.0019) * 0.55; light += F * line(b + 0.0032, 0.0011) * 0.12; lid = np.abs(y - cy - h * 0.45 + 0.01 * (1 - np.abs(np.abs(x) - cx) / w)); dark += F * (b < 0) * line(lid, 0.0019) * 0.6
                if self.kind == 'field': dark += trunk * line(y - 1.095, 0.0018) * 0.35
            dark += trunk * line(y - self.hem - 0.018, 0.0013) * 0.25 + trunk * line(np.abs(np.arctan2(x, z)) - 1.6, 0.009) * 0.2 + (~trunk) * line(v - 0.012, 0.0016) * 0.35
        deep = 0.0036 if self.kind == 'flannel' else 0.0046; h = lambda Q: deep * fbm(Q * [1, 0.45, 1] + self.seed, 19) + 0.0009 * fbm(Q + 3, 66, 2)
        c = base * np.clip(1 - dark + light, 0.2, 1.8)[:, None] * relief(P, N, h, 27)[:, None]
        if not lapel and self.kind != 'fleece':
            for by in np.arange(1.355, self.hem + 0.05, -0.088): c = button(c, P, F, 0.0, by, 0.0062 if self.kind == 'flannel' else 0.0078, srgb(0xc7bca4) if self.kind == 'flannel' else T * 0.7 + 0.03)
        return np.clip(c * (1 - 0.7 * step(-0.7, -0.95, N[:, 1]) * (y < self.hem + self.torn + 0.01))[:, None], 0, 1)

def ripped(paint, rips, flesh, fade=0.3, soil=1.25, hem=None):
    """Days in the ground: faded, earth in patches and up from the hem; rips (a, b, how wide): the skin through them."""
    def f(P, N):
        c = paint(P, N); g = c.mean(1, keepdims=True); c = c * (1 - fade) + (g * [1.06, 1.0, 0.9] * 0.85 + 0.035) * fade
        k = 0.16 + 0.6 * step(0.05, 0.6, fbm(P + 5, 6)) + 0.35 * step(0.2, 0.7, fbm(P + 21, 17)) + (0.45 * step(hem + 0.16, hem, P[:, 1]) if hem is not None else 0); k = np.clip(k * soil, 0, 0.85)[:, None]; c = c * (1 - k) + DIRT * (0.85 + 0.35 * fbm(P, 40))[:, None] * k
        for a, b, w in rips:
            e = cap(P, a, b, w * 0.72, w * 0.12) - 0.006 * noise(P, 95) - 0.004 * noise(P, 240); inside = step(0.0008, -0.0012, e)[:, None]; skin = flesh * (0.16 + 0.36 * step(-0.001, -w * 0.7, e))[:, None] * (1 + 0.2 * fbm(P, 60))[:, None]; edge = np.exp(-((e - 0.0014) / 0.0013) ** 2)[:, None] * np.clip(noise(P, 420), 0, 1)[:, None]
            c = c * (1 - inside) + skin * inside; c = c * (1 + 0.5 * edge)
        return np.clip(c, 0, 1)
    return f

class Ragged(Trousers):
    torn = 0.0
    def sdf(self, P):
        d = super().sdf(P)
        if not self.torn: return d
        a = np.arctan2(np.abs(P[:, 0]) - self.sk['ankleL'][0], P[:, 2]); return smax(d, self.hem + self.torn * jag(a, np.where(P[:, 0] > 0, 1.7, 6.2)[0] if len(P) < 2 else 1.7, 2.6) * np.where(P[:, 0] > 0, 1.0, 0.6) - P[:, 1], 0.003)

# ---- the dead one's arms and hands ------------------------------------------------------------------------------------------
class Hook(Hand):
    """Fingers half as long again, thin, hooked."""
    def __init__(self, sk, s, long, reach=1.5):
        super().__init__(sk, s, long, spread=1.9, curl=1.9)
        for pts, r in self.f:
            p = pts[1].copy()
            for i in range(2, 5): pts[i] = p + (pts[i] - p) * reach
            for i, k in enumerate((1.0, 0.98, 0.8, 0.72, 0.5)): r[i] *= k
        t, r = self.thumb; p = t[1].copy(); self.thumb = ([t[0], p] + [p + (q - p) * 1.35 for q in t[2:]], [r[0], r[1] * 0.92, r[2] * 0.85, r[3] * 0.6])
        c = np.array([self.at + self.R @ (np.array((x, y, z)) * self.k) for x in (-0.13, 0.035) for y in (-0.24, 0.05) for z in (-0.075, 0.1)]); self.lo, self.hi = c.min(0), c.max(0)
    def own(self, P): return (P - self.at) @ self.R / self.k
    def sdf(self, P):
        q = self.own(P); d = super().sdf(P); hollow = sum(np.exp(-((q[:, 2] - z) / 0.004) ** 2) for z in (0.02, 0.0, -0.019)) * step(-0.09, -0.07, q[:, 1]) * step(-0.02, -0.04, q[:, 1]) * (q[:, 0] > 0); return d + 0.0026 * hollow * self.k

def blood_down(skin, sk):
    """The arms and hands of someone who's hung: grey, then dark as it settles to the fingertips; the veins showing."""
    def f(P, N):
        t = np.zeros(len(P))
        for s in 'LR':
            E, W = sk['elbow' + s], sk['wrist' + s]; e = (W - E) / np.linalg.norm(W - E); t = np.where((P[:, 0] > 0) == (s == 'L'), (P - W) @ e, t)
        g = skin.mean(); c = (skin * 0.3 + g * np.array([0.965, 0.985, 0.88]) * 0.7) * (1 + 0.12 * fbm(P, 24) + 0.06 * noise(P, 240))[:, None]; vein = np.exp(-(np.abs(fbm(P * [1, 1, 1] + 6, 20, 2)) / 0.045) ** 2) * 0.25; c = c * (1 - vein[:, None] * [1.0, 0.7, 0.5])
        k = step(-0.1, 0.13, t + 0.025 * fbm(P, 18))[:, None]; c = c * (1 - k) + np.array([0.115, 0.085, 0.095]) * (0.6 + 0.8 * g) * (1 + 0.25 * fbm(P, 50))[:, None] * k; soil = 0.35 * step(0.2, 0.7, fbm(P + 3, 13))[:, None]; return np.clip(c * (1 - soil) + DIRT * soil, 0, 1)
    return f

def arms(sk, r=(0.041, 0.037, 0.0285, 0.03, 0.0245)):
    def sdf(P):
        d = np.full(len(P), 1.0)
        for s in 'LR': S, E, W = sk['shoulder' + s], sk['elbow' + s], sk['wrist' + s]; d = np.minimum(d, smin(chain(P, [S + (E - S) * 0.4, S + (E - S) * 0.65, E, E + (W - E) * 0.25, W + (W - E) * 0.02], r, 0.015), ell(P, E, [0.03, 0.03, 0.032]), 0.012))
        return d
    return sdf

# ---- the noose ---------------------------------------------------------------------------------------------------------------
class Noose:
    def __init__(self, H, at): self.H = H; self.r = 0.0098; self.at = at; s = H.side; c = H.chin; self.k = [np.array(q, float) for q in ((s * 0.077, c - 0.018, -0.022), (s * 0.094, c + 0.064, -0.03))]; self.top = self.k[1] + [s * 0.006, 0.026, -0.002]
    def twist(self, along, turn): return 0.0017 * np.cos(3 * turn - along * 330)
    def loop(self, P):
        n = noose_plane(self.H, P); s = self.H.sdf(P); a = np.arctan2(P[:, 0], P[:, 2] + 0.02); d = np.hypot(s - self.r * 0.6, n) - self.r - self.twist(a * 0.055, np.arctan2(n, s - self.r * 0.6)); return smax(d, np.linalg.norm(P - [0, self.H.chin - 0.012, -0.02], axis=1) - 0.11, 0.003)
    def line(self, P, pts, r):
        out = np.full(len(P), 1.0); run = 0
        for a, b in zip(pts, pts[1:]):
            a, b = np.asarray(a, float), np.asarray(b, float); e = b - a; l = np.linalg.norm(e); e = e / l; t = (P - a) @ e; o = P - a - t[:, None] * e; u = np.cross(e, [0.3, 0.1, 1.0]); u /= np.linalg.norm(u); w = np.cross(e, u); d = cap(P, a, b, r, r) - self.twist(run + np.clip(t, 0, l), np.arctan2(o @ w, o @ u)) * (r / self.r); out = np.minimum(out, d); run += l
        return out
    def sdf(self, P):
        a, b = self.k; s = self.H.side; e = b - a; l = np.linalg.norm(e); t = np.clip((P - a) @ e / l, 0, l); coil = cap(P, a, b, 0.0165, 0.0165) - 0.0035 * np.abs(np.cos(np.pi * t / 0.0152 + 0.4 * np.arctan2(P[:, 0] - a[0], P[:, 2] - a[2])))
        d = smin(self.loop(P), coil, 0.004); d = np.minimum(d, self.line(P, [b, self.top], self.r * 1.1)); c = self.H.chin
        return np.minimum(d, self.line(P, [a + [0, 0.004, 0], (s * 0.086, c - 0.07, -0.03), (s * 0.09, c - 0.135, -0.022)], self.r * 0.86))
    def paint(self, P, N):
        h = lambda Q: 0.0016 * noise(Q, 260); c = ROPE * (1 + 0.22 * noise(P, 420) + 0.16 * fbm(P, 40))[:, None] * relief(P, N, h, 30, 0.001)[:, None]; soil = 0.45 * step(0.0, 0.6, fbm(P + 8, 30))[:, None]; return np.clip(c * (1 - soil) + DIRT * soil, 0, 1)

# ---- the four --------------------------------------------------------------------------------------------------------------
class Who:
    def __init__(self, **k): self.__dict__.update(k)
def four():
    f = faces(); e, w = f['e'], f['w']
    return {
        'Dan': Who(alive='camperDan', dead='hangedA', cap=srgb(0x3b5138), mix=[(e, 0.55), (w, 0.45)], face=dict(jaw=0.15, chin=0.004, nose=1.12, brow=0.004, wide=1.01), line=hairline(0.064), skin=srgb(0xc39a80), hair=srgb(0x4a3018), beard=1.05, age=0.6, brow=1.15, neck=0.057, cut=dict(part=0.03, lift=0.006, side=0.007),
            big=1.03, kind='flannel', top=srgb(0x8e2c22), trim=srgb(0x2a1a1c), legs=srgb(0x34435f), fade=srgb(0x6a7f98), shoes=0x4a3524, side=1, drop=0.016, hem=0.80),
        'Jess': Who(alive='camperJess', dead='hangedB', mix=[(e, 0.8), (w, 0.2)], face=dict(jaw=-0.05, nose=0.96, bridge=0.0, thin=1.0, brow=0.0, wide=0.97), line=hairline(0.064, 0, 0), skin=srgb(0xd3ab93), hair=srgb(0xb08a4c), beard=0, age=0.2, brow=0.75, neck=0.049, cut=dict(part=0.004, lift=0.007, side=0.0085),
            big=0.89, lady=True, kind='fleece', top=srgb(0x3b6590), trim=srgb(0x1f3049), legs=srgb(0x2c2c36), fade=None, shoes=0x8a8a84, side=-1, drop=0.012, hem=0.86, barefoot='L'),
        'Marcus': Who(alive='camperMarcus', dead='hangedC', mix=[(e, 0.4), (w, 0.6)], face=dict(jaw=0.12, chin=0.003, nose=1.3, bridge=-0.001, thin=1.08, brow=0.003, wide=1.02), line=hairline(0.062, -0.004), skin=srgb(0x7d5239), hair=srgb(0x17120f), beard=1.3, age=0.4, brow=1.05, neck=0.058, cut=dict(part=0.5, lift=0.006, side=0.0045),
            big=1.06, kind='field', top=srgb(0x6c6a3c), trim=srgb(0x34331f), legs=srgb(0x2b3546), fade=srgb(0x4d5b6e), shoes=0x26211d, side=1, drop=0.018, hem=0.79, lips=(0.42, 0.24, 0.2)),
        'Kyle': Who(alive='camperKyle', dead='hangedD', mix=[(e, 0.25), (w, 0.75)], face=dict(jaw=0.05, long=1.05, chin=0.002, nose=1.08, bridge=0.003, thin=0.8, brow=0.002, wide=0.98), line=hairline(0.066, 0.004), skin=srgb(0xc49d8a), hair=srgb(0x5e4128), beard=0.6, age=0.3, brow=0.95, neck=0.052, cut=dict(part=-0.024, lift=0.012, side=0.0105),
            big=0.96, kind='canvas', top=srgb(0xa07f46), trim=srgb(0x4a3422), legs=srgb(0x45453a), fade=None, shoes=0x4a3a2a, side=-1, drop=0.014, hem=0.78),
    }

def make(w, dead):
    sk = DEAD if dead else ALIVE; lady = getattr(w, 'lady', False); morph = man(**{**w.face, 'hollow': 0.0065 if dead else 0.0015})
    if hasattr(w, 'smile'): from staff import smile; mild = morph; morph = lambda M, h: smile(mild(M, h), h, w.smile)
    H = (Hung if dead else Blend)(w.mix, slack(morph, w.drop) if dead else morph, w.line, w.skin, neck=w.neck, lips=getattr(w, 'lips', (0.58, 0.35, 0.32)), age=w.age + (1.0 if dead else 0), beard=w.beard * (0.7 if dead else 1), brow=(w.hair * 0.75, w.brow), mouth=0.9 if not dead else 0, iris_colour=0x8b9384 if dead else 0x4a3626); H.side = w.side; w.H = H
    cut = (Lank if lady else Capped if hasattr(w, 'cap') else Cut)(H, w.hair * (0.62 if dead else 1), **w.cut); cut.wet = 1.0 if dead else 0.0
    at = Placed(1.045, 1.484 + (STRETCH if dead else 0)); skull = lambda P: Weights(sk, len(P)).all('head'); k = w.big * (0.95 if dead else 1); wide = lambda c, m=1.0: (lambda y: c(y) * k * m); n = 1.0 if dead else 0.68
    half = Curve((0.76, 0.176), (0.88, 0.176), (1.0, 0.168), (1.1, 0.163), (1.2, 0.168), (1.3, 0.18), (1.36, 0.178), (1.41, 0.152), (1.44, 0.108), (1.47, 0.078), (1.53, 0.07))
    front = Curve((0.76, 0.114), (0.92, 0.12), (1.05, 0.117), (1.2, 0.117 + 0.012 * lady), (1.28, 0.12 + 0.01 * lady), (1.36, 0.102), (1.42, 0.08), (1.46, 0.066), (1.53, 0.06)); back = Curve((0.76, 0.122), (0.95, 0.12), (1.1, 0.105), (1.26, 0.112), (1.36, 0.102), (1.42, 0.081), (1.46, 0.069), (1.53, 0.062))
    top = Coat(sk, wide(half), wide(front), wide(back), Curve((0.76, 0.0), (1.1, 0.0), (1.3, -0.01), (1.41, -0.02), (1.53, -0.026)), hem=w.hem, neck=(1.45, -0.024, 0.066 if not lady else 0.062), arm=[a * (0.9 if dead else 0.95) for a in (0.052, 0.061, 0.06, 0.056, 0.052, 0.046, 0.044)], colour=w.top, long=-0.17 if dead else 0.0, kind=w.kind, torn=0.115 if dead else 0.0, seed=len(w.alive) * 1.0 + w.side, trim=w.trim)
    legs = Ragged(sk, (wide(Curve((0.8, 0.152), (0.9, 0.15), (0.99, 0.138))), wide(Curve((0.8, 0.1), (0.9, 0.098), (0.99, 0.092))), wide(Curve((0.8, 0.104), (0.9, 0.106), (0.99, 0.092)))), [r * (0.86 if lady else 1) * (0.94 if dead else 1) for r in (0.07, 0.079, 0.069, 0.064, 0.061, 0.062)], x=0.083, bum=0.047, hem=0.075 if lady else 0.045, colour=w.legs, denim=w.fade)
    legs.torn = 0.12 if dead else 0.0; flesh = w.skin * 0.45 + w.skin.mean() * 0.4; rips = legrips = []
    if dead:
        g = w.side; rips = [((-0.05 * g, 1.24, 0.12), (-0.105 * g, 1.11, 0.115), 0.021), ((0.075 * g, 1.02, 0.12), (0.115 * g, 0.95, 0.1), 0.016), ((0.06 * g, 1.3, -0.12), (-0.04 * g, 1.12, -0.115), 0.02), ((-0.02 * g, 1.05, -0.115), (0.05 * g, 0.97, -0.12), 0.012)]
        legrips = [((0.115 * g, 0.53, 0.075), (0.07 * g, 0.48, 0.078), 0.03), ((-0.1 * g, 0.72, 0.09), (-0.12 * g, 0.62, 0.085), 0.019), ((-0.09 * g, 0.36, 0.06), (-0.11 * g, 0.29, 0.05), 0.012)]
    aged = (lambda p, r=(), hem=None, fade=0.36: ripped(p, r, flesh, fade=fade, hem=hem)) if dead else (lambda p, r=(), hem=None, fade=0: p)
    bare = getattr(w, 'barefoot', None) if dead else None; leather = srgb(w.shoes); sole = srgb(0x1a1613) if not lady else srgb(0xb5b2a8); skin = blood_down(w.skin, sk)
    def feet(P): return np.minimum(*((foot(P, s) if s == bare else shoe(P, sk, s, 0.285 if not lady else 0.25, 0.046 if not lady else 0.039, shaft=0.0 if lady else 0.13)) for s in 'LR'))
    def feet_paint(P, N):
        c = shoe_colour(P, N, sk, leather, sole, laces=srgb(0x9a8f78) if not lady else srgb(0xd0cec6))
        if not bare: return c
        on = (P[:, 0] > 0) == (bare == 'L'); d = step(0.2, 0.05, P[:, 1])[:, None]; g = w.skin.mean(); s = (w.skin * 0.3 + g * np.array([0.965, 0.985, 0.88]) * 0.7) * (1 - d) + np.array([0.13, 0.095, 0.1]) * d; return np.where(on[:, None], s * (1 + 0.15 * fbm(P, 30))[:, None], c)
    face = withered(H, cut.paint) if dead else (lambda P, N: H.paint(P, N, cut.paint))
    neck_w = at.weights(sk)
    if dead:
        def neck_w(P): y = P[:, 1]; b = step(-0.02, 0.05, P[:, 2]) * 0.02; return Weights(sk, len(P)).all('chest').give('neck', step(1.425, 1.5, y)).give('head', step(1.535, 1.605, y + b))
    T = lambda a: int(a * n)
    out = [Piece('head', at.sdf(H.sdf), *at.box([-0.105, 1.3 if dead else 1.385, -0.115], [0.105, 1.73, 0.15]), 0.002, T(4200), at.paint(face), neck_w, 3.0, ao=0.45),
           Piece('hair', at.sdf(cut.sdf), *at.box([-0.12, 1.2 if lady else 1.45, -0.15], [0.12, 1.76, 0.14]), 0.0025, T(2200 if lady else 1500), at.paint(cut.paint), skull if not lady else (lambda P: Weights(sk, len(P)).all('chest').give('neck', step(1.40, 1.47, P[:, 1])).give('head', step(1.47, 1.55, P[:, 1]))), 1.7, ao=0.5),
           Piece('top', top.sdf, [-0.68, w.hem - 0.02, -0.2], [0.68, 1.5, 0.21], 0.0046, T(3500), aged(top.paint, rips, w.hem), top.weights((0.95, 0.80, 0.55)), 1.1),
           Piece('collar', top.lapel, [-0.12, 1.36, -0.15], [0.12, 1.53, 0.1], 0.0024, T(800), aged(lambda P, N: top.paint(P, N, True)), lambda P: Weights(sk, len(P)).all('chest').give('neck', step(1.45, 1.5, P[:, 1]) * 0.3), 1.4),
           Piece('legs', legs.sdf, [-0.24, 0.03, -0.18], [0.24, 0.995, 0.18], 0.0044, T(2100), aged(legs.paint, legrips, legs.hem), legs.weights, 0.9),
           Piece('feet', feet, [-0.18, -0.005, -0.12], [0.18, 0.25, 0.25], 0.0032, T(800), aged(feet_paint, fade=0.15), lambda P: leg_weights(P, sk), 0.8)]
    if dead:
        out.append(Piece('arms', arms(sk), [-0.72, 0.8, -0.09], [0.72, 1.42, 0.1], 0.0036, 620, skin, lambda P: arms_weights(Weights(sk, len(P)).all('chest'), P, sk), 1.0))
        out.append(Piece('shins', lambda P: np.minimum(*(chain(P, [sk['knee' + s], sk['knee' + s] + (sk['ankle' + s] - sk['knee' + s]) * 0.35, sk['ankle' + s] + [0, 0.02, 0]], [0.046, 0.047, 0.03], 0.02) for s in 'LR')), [-0.17, 0.09, -0.09], [0.17, 0.56, 0.1], 0.0045, 300, lambda P, N: np.broadcast_to(flesh * 0.8, P.shape) * (1 + 0.2 * fbm(P, 20))[:, None], lambda P: leg_weights(P, sk), 0.6))
    if hasattr(w, 'cap'):
        if getattr(w, 'worn', False):
            worn = WornCap(H, cut, w.cap); out.append(Piece('cap', at.sdf(worn.sdf), *at.box([-0.112, H.eye - 0.02, -0.135], [0.112, H.eye + 0.135, 0.19]), 0.0017, T(2300), at.paint(worn.paint), skull, 2.4, ao=0.35))
        else: f, p = cap_on(H, w.cap, getattr(w, 'crown', 0.106)); out.append(Piece('cap', at.sdf(f), *at.box([-0.12, 1.55, -0.14], [0.12, 1.78, 0.19]), 0.0026, T(1300), aged(at.paint(p), fade=0.2), skull, 1.5, ao=0.4))
    for s in 'LR':
        hd = Hook(sk, s, 0.2 if not lady else 0.186) if dead else Hand(sk, s, 0.187 if not lady else 0.172, curl=1.7)
        out.append(Piece('hand' + s, hd.sdf, hd.lo, hd.hi, 0.0018, T(850), skin if dead else hand_colour(hd, w.skin), hand_weights(hd, sk, s), 1.4))
    info = {}
    if dead:
        N = Noose(H, at); share = lambda P: neck_w(P).W
        mid = at.out([0, H.chin - 0.012, -0.02]); W = share(mid[None])[0]
        def rope_w(P):
            q = Weights(sk, len(P)); q.W[:] = W; low = step(mid[1] - 0.06, mid[1] - 0.14, P[:, 1]); return q.give('chest', low * 0.8)
        out.append(Piece('noose', at.sdf(N.sdf), *at.box([-0.125, 1.32, -0.125], [0.125, 1.6, 0.115]), 0.002, 1700, at.paint(N.paint), rope_w, 1.5, ao=0.5))
        info['tall'] = round(float(at.out([0, H.cr[0][1] + H.cr[1][1], 0])[1]), 4); info['noose'] = round(float(mid[1]), 4)
        info['knot'] = [*np.round(at.out(N.top), 5).tolist(), round(float(W[sk.i('neck')]), 3), round(float(W[sk.i('head')]), 3)]
    return sk, out, info, at.out(H.M)

if __name__ == '__main__':
    people = four(); want = sys.argv[2:] or [n for w in people.values() for n in (w.alive, w.dead) if n != 'camperKyle']  # (Kyle holds the camera: he's never on it alive)
    for w in people.values():
        for name in (w.alive, w.dead):
            if name in want: sk, out, info, M = make(w, name == w.dead); build([sys.argv[0]] + sys.argv[1:2], name, sk, out, size=int(os.environ.get('SIZE', 1024)), info=info, head=M)
