"""What's printed, drawn, photographed and written in the rooms: PIL pictures, all our own."""
import json, math, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, zoom
from skimage.measure import find_contours
from kit import Rays, HERE, rgb
from paint import Sign, hx, font, arr

def img(a): return Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1'))

def land(w, h, seed, lumps=5):
    r = np.random.default_rng(seed); z = sum(zoom(r.random((lumps * 2 ** i, int(lumps * 2 ** i * w / h) + 1)), (h / (lumps * 2 ** i), w / (int(lumps * 2 ** i * w / h) + 1)), order=3)[:h, :w] * 0.5 ** i for i in range(4)); z = gaussian_filter(z, 3); return (z - z.min()) / (z.max() - z.min())

def district_map(w=1100, h=680, seed=11, title='ALDER COUNTY  NORTH', pins=(), marks=(), old=0.0):
    """A survey map: contours, forest, a river and a lake, roads, a railway; pins [(u, v, colour)], marks: Earl's, in pencil and red."""
    z = land(w, h, seed); a = np.zeros((h, w, 3)); a[:] = rgb(0x8c8a6c); wood_ = gaussian_filter(np.random.default_rng(seed + 1).random((h, w)), 16); wood_ = wood_ > np.quantile(wood_, 0.42); a[wood_] = rgb(0x64744e); a = gaussian_filter(a, (1.2, 1.2, 0)); a *= (0.90 + 0.16 * z)[..., None]; low = z < 0.17; a[low] = rgb(0x4a6474); im = img(a); d = ImageDraw.Draw(im)
    for i, l in enumerate(np.arange(0.18, 1.0, 0.045)):
        for c in find_contours(z, l): d.line([(x, y) for y, x in c[::2]], fill=hx(0x5e4a30 if i % 4 else 0x46341f), width=1 if i % 4 else 2)
    def way(pts, c, wd, dash=None, under=None):
        from kit import curve
        q = curve([(x * w, y * h, 0) for x, y in pts], 90)[:, :2]; q = q + np.random.default_rng(len(pts)).normal(0, 1.2, q.shape)
        if under: d.line([tuple(p) for p in q], fill=hx(under), width=wd + 3, joint='curve')
        if dash:
            for i in range(0, len(q) - 1, 2): d.line([tuple(q[i]), tuple(q[i + 1])], fill=hx(c), width=wd)
        else: d.line([tuple(p) for p in q], fill=hx(c), width=wd, joint='curve')
        return q
    way([(0.62, -0.02), (0.55, 0.22), (0.64, 0.45), (0.50, 0.68), (0.53, 1.02)], 0x4a6474, 6); way([(-0.02, 0.60), (0.2, 0.55), (0.42, 0.60), (0.62, 0.52), (0.8, 0.58), (1.02, 0.44)], 0x8a3a24, 5, under=0x3a1a10); way([(0.36, 0.59), (0.33, 0.38), (0.42, 0.22), (0.38, -0.02)], 0xa09060, 3, under=0x3a3020); way([(0.72, 0.55), (0.78, 0.30), (0.92, 0.18)], 0x4a3a20, 2, dash=1); way([(0.18, 0.56), (0.12, 0.8), (0.2, 1.02)], 0x4a3a20, 2, dash=1)
    q = way([(-0.02, 0.85), (0.3, 0.80), (0.6, 0.86), (1.02, 0.74)], 0x201c18, 2)
    for i in range(1, len(q) - 1, 1): n = (q[i + 1] - q[i - 1])[::-1] * [1, -1]; n = n / max(np.linalg.norm(n), 1e-6) * 5; d.line([tuple(q[i] - n), tuple(q[i] + n)], fill=hx(0x201c18), width=1)
    for i in range(1, 8): d.line([(w * i / 8, 0), (w * i / 8, h)], fill=hx(0x565a48), width=1); d.line([(0, h * i / 8), (w, h * i / 8)], fill=hx(0x565a48), width=1)
    b = 26; d.rectangle([0, 0, w - 1, h - 1], outline=hx(0x8e8a72), width=b); d.rectangle([b, b, w - b, h - b], outline=hx(0x201c18), width=2); d.rectangle([w - 380, h - 100, w - b - 8, h - b - 8], fill=hx(0x8e8a72), outline=hx(0x201c18), width=2); d.text((w - 208, h - 78), title, fill=hx(0x201c18), font=font('sans', 27), anchor='mm'); d.text((w - 208, h - 50), 'U.S. FOREST SERVICE   1:24 000', fill=hx(0x201c18), font=font('plain', 16), anchor='mm')
    for u, v, c in marks: ring(d, u * w, v * h, c, 34)
    for u, v, c in pins: x, y = u * w, v * h; d.ellipse([x - 9, y - 5, x + 13, y + 15], fill=hx(0x3c3a2c)); d.ellipse([x - 11, y - 11, x + 11, y + 11], fill=hx(c), outline=hx(0x1a1410), width=2); d.ellipse([x - 6, y - 7, x, y - 1], fill=hx(0xb0a898))
    return im

def ring(d, x, y, c, r, seed=None):
    g = np.random.default_rng(int(x * 7 + y)); a = np.linspace(0, 2 * math.pi * 2.1, 60); rr = r * (1 + 0.10 * np.sin(a * 1.3 + g.uniform(0, 6)) + 0.05 * np.sin(a * 3)); d.line([(x + math.cos(t) * q * 1.15, y + math.sin(t) * q) for t, q in zip(a, rr)], fill=hx(c), width=5, joint='curve')

def earls_map(until=2003):
    """The same survey, folded and unfolded for years: every time he's been seen, ringed. They're all in one place: round the end of
    the old road (the tan one going north; it stops there now). Those up to the year `until` (his 1991 tape has the first six)."""
    AT = (0.415, 0.235); M = [(-0.030, 0.028, 1971), (0.052, 0.010, 1978), (-0.012, -0.066, 1983), (0.030, 0.080, 1984), (-0.066, -0.028, 1987), (0.044, -0.062, 1990), (-0.048, 0.092, 1997), (0.092, 0.058, 1999), (0.004, 0.006, 2002)]
    M = [(AT[0] + u, AT[1] + v, y) for u, v, y in M if y <= until]; im = district_map(marks=[(u, v, 0x9a2014) for u, v, _ in M]); d = ImageDraw.Draw(im); w, h = im.size
    x, y = AT[0] * w, AT[1] * h; d.line([(x - 26, y - 4), (x + 22, y + 6)], fill=hx(0x241c14), width=7); d.line([(x - 20, y - 14), (x + 26, y - 5)], fill=hx(0x241c14), width=4)  # (the road, struck out)
    for u, v, yr in M: s = 1 if u >= AT[0] else -1; d.text((u * w + s * 58, v * h - 20), "'%02d" % (yr % 100), fill=hx(0x241c14), font=font('slant', 26), anchor='mm')
    a = arr(im); H, W = a.shape[:2]
    for k in range(1, 4): x = W * k // 4; a[:, x - 3:x + 3] *= 0.72; a[:, x + 3:x + 8] *= 1.12
    y = H // 2; a[y - 3:y + 3] *= 0.72; a[y + 3:y + 8] *= 1.12; return img(a * (0.92 + 0.10 * land(W, H, 3))[..., None])

# ---- photographs --------------------------------------------------------------------------------------------------------------

def body(name):
    b = open(os.path.join(HERE, '../../public/people', name + '.bin'), 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; hd = json.loads(b[8:8 + n]); at = 8 + n; V = hd['vertices']
    def take(t, c): nonlocal at; a = np.frombuffer(b, t, c, at); at += -(-a.nbytes // 4) * 4; return a
    p = take('<u2', V * 3).reshape(-1, 3) / 65535; nrm = take('i1', V * 3).reshape(-1, 3) / 127; uv = take('<u2', V * 2).reshape(-1, 2) / 65535; take('u1', V * 4); take('u1', V * 4); f = take('<u2', hd['indices']).reshape(-1, 3).astype(int); lo, hi = np.array(hd['box']); return lo + p * (hi - lo), nrm, uv, f, arr(Image.open(os.path.join(HERE, '../../public/people', name + '.webp')))

def photo(people, w, h, frame_, back, light=(0.4, 0.7, 0.7), old=0.25, seed=0, warm=(1.06, 1.0, 0.86)):
    """people: [(who, x, z, yaw, height)]; frame_: (x, y, half height) of what the camera takes in, looking straight on at z 0."""
    Vs, Fs, meta = [], [], []
    for who, x, z, yaw, tall in people:
        p, n, uv, f, tex = body(who); k = tall / 1.7; a = math.radians(yaw); R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); Vs.append(p * k @ R.T + [x, 0, z]); Fs.append(f); meta.append((n @ R.T, uv, tex))
    rays = Rays(Vs, Fs); first = np.cumsum([0] + [len(f) for f in Fs]); cx, cy, hh = frame_; X, Y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, 1 - (np.arange(h) + .5) / h * 2); eye = np.array([cx, cy, 4.0]); to = np.stack([cx + X * hh * w / h, cy + Y * hh, 0 * X], -1).reshape(-1, 3); d = to - eye; d /= np.linalg.norm(d, axis=1, keepdims=True); o = np.broadcast_to(eye, d.shape)
    far = rays.far(o, d); hit = rays.scene.run(o.astype(np.float32), d.astype(np.float32), query='INTERSECT'); out = arr(back.resize((w, h))).reshape(-1, 3).copy(); L = np.array(light) / np.linalg.norm(light)
    for k, (n, uv, tex) in enumerate(meta):
        m = np.flatnonzero((hit >= first[k]) & (hit < first[k + 1]) & (far < 1e3)); t = Fs[k][hit[m] - first[k]]; P = o[m] + d[m] * far[m][:, None]; A, B, C = (Vs[k][t[:, i]] for i in range(3)); N = np.cross(B - A, C - A); ar = np.maximum((N * N).sum(1), 1e-18); u = (np.cross(C - B, P - B) * N).sum(1) / ar; v = (np.cross(A - C, P - C) * N).sum(1) / ar; W = np.stack([u, v, 1 - u - v], 1)[:, :, None]; q = (uv[t] * W).sum(1); nn = (n[t] * W).sum(1)
        th, tw = tex.shape[:2]; c = tex[np.clip((q[:, 1] * th).astype(int), 0, th - 1), np.clip((q[:, 0] * tw).astype(int), 0, tw - 1)]; out[m] = np.clip((c ** 2.2 * (0.35 + 1.5 * np.clip(nn @ L, 0, 1))[:, None]) ** (1 / 2.2), 0, 1)
    out = out.reshape(h, w, 3); g = np.random.default_rng(seed); out = (out - 0.5) * 0.92 + 0.52; grey = out.mean(-1, keepdims=True); out = out * (1 - old) + grey * old; out = out * np.array(warm) + g.normal(0, 0.012, (h, w, 1)); return img(gaussian_filter(out, (0.5, 0.5, 0)) * 0.80)

def outdoors(w=400, h=300, seed=2, sky=0x8a96a0, far_=0x5a6a68, near=0x2c3a28, ground=0x6a6a48, horizon=0.55):
    """A soft picture of a clearing: sky, a ridge, a line of firs."""
    a = np.zeros((h, w, 3)); y = np.arange(h) / h; a[:] = (rgb(sky) * 1.1 + (rgb(0xb0a890) - rgb(sky) * 1.1) * np.clip(y / horizon, 0, 1)[:, None])[:, None]; im = img(a); d = ImageDraw.Draw(im); r = np.random.default_rng(seed)
    d.polygon([(0, h * horizon)] + [(x, h * (horizon - 0.16 - 0.07 * math.sin(x / w * 5 + seed) - 0.03 * math.sin(x / w * 13))) for x in range(0, w + 8, 8)] + [(w, h * horizon)], fill=hx(far_)); d.rectangle([0, h * horizon, w, h], fill=hx(ground))
    for _ in range(46): x = r.uniform(-10, w + 10); s = r.uniform(0.18, 0.42) * h; b = h * (horizon + r.uniform(0.0, 0.05)); c = tuple(int(v * r.uniform(0.7, 1.25)) for v in hx(near)); [d.polygon([(x - s * 0.17 * (1 - k * 0.24), b - s * k * 0.27), (x, b - s * (k * 0.27 + 0.42)), (x + s * 0.17 * (1 - k * 0.24), b - s * k * 0.27)], fill=c) for k in range(3)]
    return im.filter(ImageFilter.GaussianBlur(1.6))

def tower_photo(w=320, h=420):
    im = outdoors(w, h, 9, horizon=0.72); d = ImageDraw.Draw(im); c = hx(0x2a2420); x, b, t = w * 0.52, h * 0.78, h * 0.26
    for s in (-1, 1): d.line([(x + s * 46, b), (x + s * 26, t + 40)], fill=c, width=5); d.line([(x + s * 18, b - 6), (x + s * 12, t + 40)], fill=c, width=3)
    for i in range(4): y0, y1 = b - 8 - i * 44, b - 52 - i * 44; k0, k1 = 46 - (b - y0) / (b - t - 40) * 20, 46 - (b - y1) / (b - t - 40) * 20; d.line([(x - k0, y0), (x + k1, y1)], fill=c, width=2); d.line([(x + k0, y0), (x - k1, y1)], fill=c, width=2)
    d.rectangle([x - 40, t + 34, x + 40, t + 42], fill=c); d.rectangle([x - 27, t + 4, x + 27, t + 34], fill=hx(0x4a3c2c)); d.rectangle([x - 23, t + 9, x + 23, t + 22], fill=hx(0x9aa4a0)); d.polygon([(x - 36, t + 5), (x + 36, t + 5), (x, t - 18)], fill=hx(0x2c4030)); a = arr(im.filter(ImageFilter.GaussianBlur(0.8))); return img(a * [0.86, 0.80, 0.66] + np.random.default_rng(1).normal(0, 0.014, (h, w, 1)))

# ---- children's drawings ----------------------------------------------------------------------------------------------------------

class Crayon(Sign):
    def __init__(self, w=300, h=220, back=0x8c8872, seed=0): super().__init__(w, h, back); self.r = np.random.default_rng(seed)
    def stroke(self, pts, c, width=5):
        p = np.array(pts, float); q = []
        for a, b in zip(p[:-1], p[1:]): n = max(2, int(np.linalg.norm(b - a) / 7)); q += [a + (b - a) * t for t in np.linspace(0, 1, n)]
        q = np.array(q) + self.r.normal(0, 0.9, (len(q), 2)); return self.line(q, c, width)
    def loop(self, x, y, rx, ry, c, width=5): a = np.linspace(0, 6.6, 26); return self.stroke([(x + math.cos(t) * rx, y + math.sin(t) * ry) for t in a], c, width)
    def fill(self, x0, y0, x1, y1, c, gap=6, width=4):
        pts = []; k = 0; y = y0
        while y < y1: pts += [(x0, y), (x1, y + gap * 0.5)] if k % 2 == 0 else [(x1, y), (x0, y + gap * 0.5)]; y += gap; k += 1
        return self.stroke(pts, c, width)
    def person(self, x, y, s, c, hair=0x4a2c18, dress=False):
        self.loop(x, y - s * 0.80, s * 0.13, s * 0.13, 0x3a2418, 4); self.stroke([(x - s * 0.14, y - s * 0.86), (x - s * 0.08, y - s * 0.96), (x + s * 0.08, y - s * 0.96), (x + s * 0.14, y - s * 0.86)], hair, 6)
        if dress: self.stroke([(x, y - s * 0.66), (x - s * 0.2, y - s * 0.24), (x + s * 0.2, y - s * 0.24), (x, y - s * 0.66)], c, 6); self.fill(x - s * 0.11, y - s * 0.48, x + s * 0.11, y - s * 0.26, c)
        else: self.fill(x - s * 0.12, y - s * 0.64, x + s * 0.12, y - s * 0.30, c, 5)
        for k in (-1, 1): self.stroke([(x + k * s * 0.08, y - s * 0.28), (x + k * s * 0.10, y)], 0x2a3448, 5); self.stroke([(x + k * s * 0.10, y - s * 0.58), (x + k * s * 0.30, y - s * 0.42)], c, 4)
        for k in (-1, 1): self.oval(x + k * s * 0.045 - 2, y - s * 0.83 - 2, x + k * s * 0.045 + 2, y - s * 0.83 + 2, 0x1a1410)
        return self

GRASS, SKY, SUN, RED, BLUE, BROWN = 0x3c5a2c, 0x46627a, 0xa8822c, 0x8a2a1c, 0x2c4470, 0x4a2e1a
def draw_family(seed=1):
    c = Crayon(seed=seed); c.fill(0, 196, 300, 222, GRASS); c.stroke([(196, 196), (196, 110), (280, 110), (280, 196)], BROWN, 6); c.stroke([(184, 112), (238, 62), (292, 112)], RED, 7); c.stroke([(228, 196), (228, 152), (250, 152), (250, 196)], BROWN, 5); c.loop(40, 36, 20, 20, SUN, 6)
    for a in range(8): c.stroke([(40 + 26 * math.cos(a * .785), 36 + 26 * math.sin(a * .785)), (40 + 38 * math.cos(a * .785), 36 + 38 * math.sin(a * .785))], SUN, 4)
    return c.person(40, 200, 104, 0x3c4a2c).person(82, 200, 96, 0x4a5a70, 0x6a3418, True).person(122, 200, 78, RED).person(158, 200, 60, 0x9a6a2c, 0x7a5a28).im
def draw_rabbit(seed=2):
    c = Crayon(seed=seed); g = 0x6a5a4a; c.loop(150, 150, 46, 40, g, 7); c.loop(150, 88, 30, 27, g, 7); c.fill(122, 120, 178, 180, g, 8, 4)
    for s in (-1, 1): c.loop(150 + s * 15, 38, 9, 30, g, 6); c.oval(150 + s * 10 - 4, 82, 150 + s * 10 + 4, 90, 0x1a1410); c.stroke([(150 + s * 6, 98), (150 + s * 34, 94)], 0x3a2c20, 3); c.stroke([(150 + s * 6, 101), (150 + s * 33, 106)], 0x3a2c20, 3)
    c.oval(146, 95, 154, 101, RED); c.fill(0, 200, 300, 222, GRASS); return c.im
def draw_night(seed=3):
    c = Crayon(back=0x7c7a68, seed=seed); c.fill(0, 0, 300, 90, 0x26304a, 8, 6); c.loop(238, 40, 20, 20, SUN, 7)
    for i in range(7): x = 20 + i * 44; c.stroke([(x, 200), (x, 120)], BROWN, 6); [c.stroke([(x - 22 + k * 5, 170 - k * 24), (x, 134 - k * 24), (x + 22 - k * 5, 170 - k * 24)], GRASS, 6) for k in range(3)]
    c.fill(0, 200, 300, 222, GRASS); return c.im
def draw_bigfoot(seed=4):
    c = Crayon(seed=seed); c.fill(0, 196, 300, 222, GRASS); c.fill(150, 74, 210, 160, BROWN, 6, 6); c.loop(180, 52, 25, 24, BROWN, 8); c.fill(160, 36, 200, 66, BROWN, 6, 5)
    for s in (-1, 1): c.stroke([(180 + s * 30, 80), (180 + s * 50, 116), (180 + s * 44, 154)], BROWN, 14); c.stroke([(180 + s * 16, 156), (180 + s * 18, 198)], BROWN, 16); c.oval(180 + s * 9 - 4, 46, 180 + s * 9 + 4, 54, 0xa8a088); c.oval(180 + s * 9 - 2, 48, 180 + s * 9 + 2, 52, 0x1a1410)
    c.stroke([(170, 64), (180, 69), (190, 64)], RED, 4); c.person(70, 200, 92, BLUE).person(110, 200, 66, RED, 0x7a5a28, True)
    return c.im
def draw_chickens(seed=5):
    c = Crayon(seed=seed); c.fill(0, 190, 300, 222, GRASS)
    for x, y, s, k in ((70, 150, 1.0, 0x8a5a2c), (150, 158, 0.9, 0x8a8068), (232, 148, 1.05, 0x6a2c1c)): c.loop(x, y, 32 * s, 24 * s, k, 6); c.fill(x - 24 * s, y - 14 * s, x + 24 * s, y + 16 * s, k, 7, 4); c.loop(x + 30 * s, y - 28 * s, 11 * s, 11 * s, k, 6); c.stroke([(x + 40 * s, y - 28 * s), (x + 52 * s, y - 24 * s), (x + 40 * s, y - 21 * s)], SUN, 5); c.stroke([(x + 24 * s, y - 40 * s), (x + 30 * s, y - 47 * s), (x + 36 * s, y - 40 * s)], RED, 6); c.stroke([(x - 6, y + 24 * s), (x - 6, 194)], SUN, 4); c.stroke([(x + 8, y + 24 * s), (x + 8, 194)], SUN, 4)
    return c.im
def draw_window(seed=6):
    """What came to the window: tall, black, red eyes, and wings."""
    c = Crayon(back=0x7c7a68, seed=seed); c.stroke([(60, 30), (240, 30), (240, 200), (60, 200), (60, 30)], BROWN, 9); K = 0x15130f; c.fill(126, 80, 174, 196, K, 5, 7); c.loop(150, 66, 18, 17, K, 9); c.fill(138, 56, 162, 78, K, 4, 6)
    for s in (-1, 1): c.stroke([(150 + s * 22, 90), (150 + s * 74, 56), (150 + s * 80, 130), (150 + s * 56, 118), (150 + s * 52, 160), (150 + s * 24, 130)], K, 8); c.fill(150 + (24 if s > 0 else -74), 80, 150 + (74 if s > 0 else -24), 124, K, 7, 6); c.oval(150 + s * 8 - 5, 60, 150 + s * 8 + 5, 70, 0xb02a18)
    return c.im
