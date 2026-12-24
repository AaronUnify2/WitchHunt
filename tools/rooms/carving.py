"""Earl's Bigfoot: carved out of one log with a chainsaw, in the likeness of the real thing. He stands on what's left of it."""
from pieces import *
import kit_people as kp

RED, CARVED, CUT = 0x3e140e, 0x452e1b, 0x150c07
def _figure(P, whole=True):
    e, c, s = kp.ell, kp.cap, kp.smin; m = P * [1, 1, 1]; m[:, 0] = np.abs(P[:, 0]); V = lambda *a: np.array(a, float)
    d = s(e(P, V(0, 1.04, -0.01), V(0.31, 0.24, 0.23)), e(P, V(0, 1.30, 0.03), V(0.34, 0.30, 0.26)), 0.12); d = s(d, e(P, V(0, 1.60, -0.02), V(0.43, 0.30, 0.27)), 0.12)
    d = s(d, e(m, V(0.17, 1.66, 0.17), V(0.20, 0.15, 0.12)), 0.05); d = s(d, c(m, V(0, 1.95, -0.06), V(0.36, 1.80, -0.06), 0.17, 0.15), 0.10); d = s(d, e(m, V(0.43, 1.74, -0.03), V(0.19, 0.19, 0.19)), 0.07)
    legs = kp.chain(m, [V(0.18, 1.02, 0), V(0.215, 0.58, 0.045), V(0.225, 0.10, -0.03)], [0.215, 0.165, 0.115], 0.05); legs = s(legs, e(m, V(0.22, 0.36, -0.045), V(0.135, 0.19, 0.13)), 0.06); legs = s(legs, e(m, V(0.24, 0.055, 0.085), V(0.125, 0.085, 0.215)), 0.05); d = s(d, legs, 0.06)
    turnd = P - [0, 0, 0.0]; L, R_ = P[:, 0] < 0, P[:, 0] >= 0  # (one arm hangs; the other's a little forward)
    for sgn, fwd in ((-1, 0.02), (1, 0.13)):
        q = P * [sgn, 1, 1]; a = kp.chain(q, [V(0.50, 1.74, -0.03), V(0.61, 1.26, -0.03), V(0.555, 0.80, 0.08 + fwd)], [0.155, 0.125, 0.088], 0.05); a = s(a, e(q, V(0.60, 1.08, 0.01 + fwd * 0.4), V(0.125, 0.22, 0.12)), 0.06); a = s(a, e(q, V(0.535, 0.66, 0.11 + fwd), V(0.075, 0.150, 0.115)), 0.04); d = s(d, a, 0.045)
    # The head: low between the shoulders, a crest, a heavy brow, turned a little and looking down the shop.
    h = P - [0, 2.02, 0.02]; t = math.radians(-7); h = np.column_stack([h[:, 0] * math.cos(t) - h[:, 2] * math.sin(t), h[:, 1], h[:, 0] * math.sin(t) + h[:, 2] * math.cos(t)]); n = h * 1.0; n[:, 0] = np.abs(h[:, 0])
    k = s(e(h, V(0, 0.09, 0.05), V(0.180, 0.205, 0.200)), e(h, V(0, 0.235, -0.02), V(0.125, 0.135, 0.165)), 0.12); k = s(k, e(h, V(0, -0.09, 0.09), V(0.175, 0.14, 0.15)), 0.06)
    k = s(k, e(h, V(0, -0.015, 0.205), V(0.112, 0.088, 0.095)), 0.045)  # the muzzle
    if whole: k = kp.smax(k, -e(n, V(0.074, 0.088, 0.248), V(0.052, 0.036, 0.062)), 0.020)
    k = s(k, c(n, V(0, 0.146, 0.262), V(0.140, 0.148, 0.178), 0.036, 0.036), 0.018); k = s(k, c(h, V(0, 0.14, 0.250), V(0, 0.050, 0.302), 0.022, 0.032), 0.016); k = s(k, e(n, V(0.036, 0.040, 0.290), V(0.026, 0.020, 0.024)), 0.010); k = s(k, e(n, V(0.112, 0.030, 0.175), V(0.050, 0.036, 0.060)), 0.022)
    lip = np.column_stack([h[:, 0], h[:, 1] + 2.2 * h[:, 0] ** 2, h[:, 2]]); k = s(k, c(lip, V(-0.05, -0.058, 0.262), V(0.05, -0.058, 0.262), 0.022, 0.022), 0.014)
    if whole: k = kp.smax(k, -c(lip, V(-0.080, -0.030, 0.292), V(0.080, -0.030, 0.292), 0.013, 0.013), 0.006); k = kp.smax(k, -e(n, V(0.020, 0.026, 0.322), V(0.011, 0.009, 0.014)), 0.005)
    d = s(d, k, 0.05); return d, n, h
def _cuts(P): w = P + 0.02 * np.column_stack([kp.noise(P + 1, 5), 0 * P[:, 0], kp.noise(P + 4, 5)]); return np.clip(np.abs(kp.noise(w * [1, 0.09, 1] + 3, 15)) * 2.4, 0, 1) ** 0.7, kp.noise(P * [1, 0.45, 1] + 7, 6)
def figure(P):
    """The bar's long downward cuts (his hair), and the flats it left."""
    P = np.asarray(P, float); d, n, h = _figure(P); hair, flats = _cuts(P); face = kp.step(0.19, 0.13, np.linalg.norm((h - [0, 0.045, 0.22]) * [1, 0.95, 0.8], axis=1)); feet = kp.step(0.12, 0.04, P[:, 1]); return d + 0.036 * (1 - hair) * (1 - 0.95 * face) * (1 - 0.7 * feet) - 0.014 + 0.014 * np.round(flats * 2) / 2 * (1 - face)
def _wood(T):
    P = T.q; _, n, h = _figure(P, False); hair, flats = _cuts(P); face = kp.step(0.19, 0.13, np.linalg.norm((h - [0, 0.045, 0.22]) * [1, 0.95, 0.8], axis=1)); o = np.broadcast_to(rgb(CARVED), (len(P), 3)) * (0.84 + 0.22 * noise(P * [1, 0.07, 1], 60) + 0.10 * fbm(P, 3))[:, None]
    o = lerp(o, rgb(CUT), (1 - hair) ** 1.4 * 0.92 * (1 - face * 0.9)); o = o * (1 - 0.30 * kp.step(0.45, 0.75, noise(P * [0.25, 3.2, 0.25] + 5, 13)) * (1 - face))[:, None]; o = lerp(o, rgb(0x5a4026) * (0.9 + 0.2 * noise(P * [1, 0.2, 1], 50))[:, None], face * 0.75)
    burn = np.maximum(kp.step(0.046, 0.026, np.linalg.norm((n - [0.074, 0.086, 0.215]) * [1, 1.5, 0.6], axis=1)), kp.step(0.020, 0.008, np.abs(h[:, 1] + 0.030 + 2.2 * h[:, 0] ** 2)) * (np.abs(h[:, 0]) < 0.086) * (h[:, 2] > 0.2)); o = lerp(o, rgb(0x0b0705), burn * 0.95)
    o = o * (1 - 0.16 * face * (np.abs(np.mod(h[:, 1] * 38 + np.abs(h[:, 0]) * 14 + noise(P, 9) * 0.7, 1) - 0.5) < 0.07))[:, None]
    toes = (P[:, 1] < 0.10) & (P[:, 2] > 0.21); o = np.where((toes & (np.mod(np.abs(P[:, 0]) * 21, 1) < 0.22))[:, None], rgb(CUT), o); hand = (np.abs(P[:, 0]) > 0.44) & (P[:, 1] < 0.66) & (P[:, 1] > 0.4); return np.where((hand & (np.mod(P[:, 2] * 24 + 0.2, 1) < 0.22))[:, None], rgb(CUT), o)
def bigfoot(tris=9000):
    t = Thing(); f = sculpt(figure, (-0.85, -0.05, -0.42), (0.85, 2.50, 0.42), 0.0145, tris); S = 0.24
    t.add(f, _wood, y=S, d=1.0)
    r = np.random.default_rng(3); pts = [(math.cos(a) * 0.47 * r.uniform(0.95, 1.05), math.sin(a) * 0.47 * r.uniform(0.95, 1.05)) for a in np.linspace(0, 2 * math.pi, 22, endpoint=False)]; 
    def stump(T):
        x, y = T.q[:, 0], T.q[:, 1]; rr = np.hypot(x, y); g = rgb(0x5a4228) * (0.80 + 0.10 * np.sin(rr * 210 + 2.5 * noise(T.q, 8)) + 0.08 * noise(T.q, 40))[:, None]
        g = g * np.where((np.abs(np.mod(np.arctan2(x, y) * 1.1 + 0.25 * noise(T.q, 6), 1) - 0.5) < 0.015) & (rr > 0.15), 0.5, 1)[:, None]; w = T.q[:, [0, 2, 1]]; k = noise(w * [1, 0.18, 1], 24)
        return np.where((np.abs(T.n[:, 2]) > 0.6)[:, None], g, rgb(0x33271c) * (0.75 + 0.55 * k)[:, None])
    t.add(cut(pts, S + 0.01, 0.012, 60).placed(pitch=-90, y=(S + 0.01) / 2), stump, d=0.9)
    # His beads: the paint's nearly gone.
    for i in range(19):
        a = -1.75 + i * 3.5 / 18; x, z = math.sin(a) * 0.255, math.cos(a) * 0.26 + 0.055; y = 1.86 - 0.155 * max(0, math.cos(a)) ** 1.2; q = np.array([[x, y, z]])
        for _ in range(12): g = np.array([(figure(q + e_) - figure(q - e_))[0] for e_ in np.eye(3) * 0.004]) / 0.008; q = q - 0.9 * (figure(q)[0] - 0.008) * (g / max(np.linalg.norm(g), 1e-6))
        t.add(ball(0.030 if i != 9 else 0.044, 8), lambda T: lerp(np.broadcast_to(rgb(RED), (len(T.q), 3)), rgb(0x6a4a2c), kp.step(0.1, 0.5, noise(T.q + T.seed, 60))), x=q[0, 0], y=q[0, 1] + S - 0.03, z=q[0, 2])
    return t
if __name__ == '__main__':
    import os; from look import sheet_; b = bigfoot(); print(sum(len(p.shape.f) for p in b.parts))
    sheet_(os.environ['T'] + '/rooms/statue.png', [(n, (b, dict(yaw=y, pitch=p, **k))) for n, y, p, k in (('front', 0, 4, {}), ('three', 32, 6, {}), ('side', 90, 4, {}), ('face', 12, 2, dict(eye=(0.35, 2.3, 1.5), to=(0, 2.2, 0))))], 4, 480)
