"""What the rooms' pieces are painted with. Each gives a function of the texels (kit.Texels) -> sRGB, 0..1. Kept dark and
dull, like the rest of the game: the torch is strong."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from kit import rgb
from kit_people import noise, fbm, step

def col(c): return rgb(c) if isinstance(c, (int, np.integer)) else np.asarray(c, float)
def hashed(i, k=0.0): return np.mod(np.sin(np.asarray(i, float) * 127.1 + k * 311.7) * 43758.5453, 1)
def across(T, along):
    """For a texel on any side of a board that runs `along`: how far across the board it is."""
    i, j = [a for a in range(3) if a != along]; return np.where(np.abs(T.n[:, i]) > np.abs(T.n[:, j]), T.q[:, j], T.q[:, i])
def lerp(a, b, t): return a + (b - a) * (t[:, None] if np.ndim(t) == 1 else t)
def worn(T, w=0.012, much=1.0, scale=30): return much * step(w, 0, T.edge + (noise(T.q + T.seed, scale)) * w * 0.6)
def dusty(T, c, floor=0.25, much=0.35):
    """Scuffed and dirty toward the floor."""
    return c * (1 - much * step(floor, 0, T.p[:, 1] + 0.08 * noise(T.p, 6)))[:, None]

def plain(c, vary=0.08, scale=9, wear=0.0, under=None):
    c = col(c); u = col(under) if under is not None else c * 1.5
    def f(T): return lerp(c * (1 + vary * fbm(T.q + T.seed, scale))[:, None], u, worn(T, much=wear)) if wear else c * (1 + vary * fbm(T.q + T.seed, scale))[:, None]
    return f

def wood(c, along=0, boards=0.0, knots=0.0, vary=0.2, gap=0.55, wear=0.35, scuff=0.0, grain=1.0):
    """boards: how wide each is (0: one piece)."""
    c = col(c)
    def f(T):
        a, u = T.q[:, along], across(T, along); b = np.floor(u / boards + 0.5) if boards else np.zeros(len(a)); s = hashed(b, T.seed) * 40 + T.seed
        # Rings, drawn out long, bent round the knots.
        kn = np.zeros(len(a)); bend = 0
        if knots:
            cell = np.floor(a / 0.7 + hashed(b, 3)); on = hashed(cell * 7 + b, 5) < knots; ka = (cell - hashed(b, 3) + 0.2 + 0.6 * hashed(cell + b * 3, 6)) * 0.7; ku = (b + (hashed(cell + b, 7) - 0.5) * 0.5) * (boards or 0.2)
            r = np.hypot((a - ka) * 0.6, u - ku); kn = on * step(0.022, 0.008, r); bend = on * 0.02 * np.exp(-(r / 0.05) ** 2)
        G = np.column_stack([a * 1.1, (u + bend) * 26, s]); g = fbm(G, 1.0, 3); fine = noise(np.column_stack([a * 6, u * 130, s]), 1.0)
        k = 1 + grain * (0.16 * g + 0.07 * fine) + vary * (hashed(b, 1 + T.seed) - 0.5) * (1 if boards else 0.4); o = c * k[:, None] * (1 + 0.05 * np.column_stack([hashed(b, 2), hashed(b, 2) * 0, -hashed(b, 2)]))
        o = lerp(o, c * 0.42, kn * 0.8)
        if boards: e = (0.5 - np.abs(np.mod(u / boards + 0.5, 1) - 0.5)) * boards; o = o * (1 - gap * step(0.007, 0.001, e))[:, None]
        end = np.abs(T.n[:, along]) > 0.7; o = np.where(end[:, None], c * (0.8 + 0.12 * np.sin(np.hypot(*(T.q[:, [i for i in range(3) if i != along]] + 0.02).T) * 500))[:, None], o)
        if wear: o = lerp(o, c * 1.5, worn(T, 0.009, wear))
        return dusty(T, o, 0.3, scuff) if scuff else o
    return f

def painted(c, under=0x4a3a28, chips=0.5, vary=0.07, scuff=0.25):
    """A coat of paint gone at the edges."""
    c, u = col(c), col(under)
    def f(T):
        o = c * (1 + vary * fbm(T.q + T.seed, 7) + 0.03 * noise(T.q + T.seed, 60))[:, None]; chip = chips * step(0.010, 0.002, T.edge + 0.012 * noise(T.q + T.seed, 34)); spot = 0.5 * chips * step(0.62, 0.72, noise(T.q + T.seed, 16))
        return dusty(T, lerp(o, u, np.maximum(chip, spot)), 0.25, scuff)
    return f

def metal(c, rust=0.0, brushed=0.0, along=0, wear=0.3):
    c = col(c)
    def f(T):
        o = c * (1 + 0.10 * fbm(T.q + T.seed, 8) + (brushed * noise(np.delete(np.column_stack([T.q * 160, T.q[:, along] * 4]), along, 1), 1.0)))[:, None]; o = lerp(o, c * 1.55, worn(T, 0.006, wear))
        if rust: r = step(1 - rust * 1.3, 1.15 - rust, 0.5 + 0.5 * fbm(T.q + T.seed, 11) + 0.35 * step(0.02, 0, T.edge)); o = lerp(o, rgb(0x4a2a18) * (1 + 0.3 * noise(T.q, 50))[:, None], r)
        return o
    return f

def cloth(c, kind='plain', c2=None, size=0.05, folds=0.0, fold_axis=0, nap=0.10, uv=None):
    """kind: plain, check (gingham), plaid, stripe, knit, quilt. uv: which two of q the pattern runs on."""
    c, d = col(c), col(c2 if c2 is not None else c)
    def f(T):
        n = np.abs(T.n)
        if uv: u, v = T.q[:, uv[0]], T.q[:, uv[1]]
        else: k = n.argmax(1); u = np.where(k == 0, T.q[:, 2], T.q[:, 0]); v = np.where(k == 1, T.q[:, 2], T.q[:, 1])
        if kind == 'check': a, b = np.mod(u / size, 1) < 0.5, np.mod(v / size, 1) < 0.5; o = lerp(np.broadcast_to(c, (len(u), 3)), d, 0.5 * a + 0.5 * b)
        elif kind == 'plaid':
            band = lambda x: 0.55 * (np.mod(x / size, 1) < 0.36) + 0.45 * (np.abs(np.mod(x / size, 1) - 0.7) < 0.035); o = lerp(np.broadcast_to(c, (len(u), 3)), d, np.clip(band(u) * 0.55 + band(v) * 0.55, 0, 1))
        elif kind == 'stripe': o = lerp(np.broadcast_to(c, (len(u), 3)), d, (np.mod(v / size, 1) < 0.35).astype(float))
        elif kind == 'quilt':
            i, j = np.floor(u / size), np.floor(v / size); h = hashed(i * 13 + j * 7, 2); pal = np.array([c, d, c * 0.6 + 0.12, d * 0.7, (c + d) / 2 * 1.15, c * 0.75]); o = pal[(h * len(pal)).astype(int) % len(pal)]
            tri = (np.mod(u / size, 1) + np.mod(v / size, 1) < 1) & (hashed(i + j * 5, 4) > 0.5); o = np.where(tri[:, None], o * 0.72, o); e = np.minimum(np.abs(np.mod(u / size, 1) - 0.5), np.abs(np.mod(v / size, 1) - 0.5)); o = o * (1 - 0.25 * step(0.40, 0.5, np.maximum(np.abs(np.mod(u / size, 1) - 0.5), np.abs(np.mod(v / size, 1) - 0.5))))[:, None]
        else: o = np.broadcast_to(c, (len(u), 3))
        if kind == 'knit': o = o * (0.86 + 0.2 * np.abs(np.sin(v * 420 + 1.5 * np.abs(np.sin(u * 300)))))[:, None]
        o = o * (1 + nap * noise(T.q + T.seed, 90) + 0.09 * fbm(T.q + T.seed, 8))[:, None]
        if folds: x = T.q[:, fold_axis]; o = o * (1 + folds * np.sin(x * 95 + 2.5 * noise(T.q, 3)))[:, None]
        return o
    return f

def leather(c, wear=0.5):
    c = col(c)
    def f(T): m = step(0.1, 0.8, fbm(T.q + T.seed, 13)); return lerp(c * (1 + 0.12 * noise(T.q + T.seed, 55))[:, None], c * 1.45, wear * m)
    return f

def plaster(c, stain=0.25, scale=1.0):
    c = col(c)
    def f(T): return dusty(T, c * (1 + 0.07 * fbm(T.p * [1, 0.6, 1], 1.7 * scale, 4) + 0.03 * noise(T.p, 40))[:, None] * (1 - stain * step(0.25, 0.8, fbm(T.p * [1, 0.35, 1] + 9, 1.1, 4)))[:, None], 0.35, 0.35)
    return f

def lino(a, b, size=0.3, wear=0.3):
    """Floor tiles, two colours, walked on."""
    a, b = col(a), col(b)
    def f(T):
        x, z = T.p[:, 0] / size, T.p[:, 2] / size; i, j = np.floor(x), np.floor(z); o = np.where((np.mod(i + j, 2) < 1)[:, None], a, b) * (0.92 + 0.16 * hashed(i * 17 + j * 31))[:, None]
        e = np.minimum(0.5 - np.abs(np.mod(x, 1) - 0.5), 0.5 - np.abs(np.mod(z, 1) - 0.5)) * size; o = o * (1 - 0.35 * step(0.008, 0.001, e))[:, None]
        return o * (1 + 0.08 * noise(T.p, 45) - wear * step(-0.1, 0.7, fbm(T.p, 0.9, 4)))[:, None]
    return f

def glass(c, shine=0.35):
    c = col(c)
    def f(T): return np.clip(c * (1 + 0.1 * noise(T.q, 12))[:, None] + shine * (step(0.55, 0.9, np.abs(np.sin(np.arctan2(T.n[:, 0], T.n[:, 2] + 1e-9) * 1.0 + 0.9))) ** 6)[:, None] * 0.6, 0, 1)
    return f

def bark(c=0x33271c, end=0x6a5236):
    c, e = col(c), col(end)
    def f(T):
        r = np.hypot(T.q[:, 0], T.q[:, 1]); cutend = np.abs(T.n[:, 2]) > 0.7; ring = 0.88 + 0.12 * np.sin(r * 700 + noise(T.q + T.seed, 30))
        split = T.edge > 5; return np.where(cutend[:, None], e * (ring * (1 - 0.3 * step(0.7, 1, noise(T.q * [30, 4, 0] + T.seed, 1.0))))[:, None], c * (1 + 0.45 * noise(T.q * [1, 1, 0.12] + T.seed, 60) + 0.1 * noise(T.q, 90))[:, None])
    return f

def split(c=0x5e4630):
    """The split face of a log."""
    c = col(c); return lambda T: c * (1 + 0.22 * noise(T.q * [1, 1, 0.06] + T.seed, 90) + 0.12 * fbm(T.q + T.seed, 8))[:, None]

# ---- print --------------------------------------------------------------------------------------------------------------

def at(img, u, v):
    """img at u, v (0..1, from its top left)."""
    h, w = img.shape[:2]; x, y = np.clip(u * w - 0.5, 0, w - 1.001), np.clip(v * h - 0.5, 0, h - 1.001); i, j = x.astype(int), y.astype(int); fx, fy = (x - i)[:, None], (y - j)[:, None]; i2, j2 = np.minimum(i + 1, w - 1), np.minimum(j + 1, h - 1)
    return (img[j, i] * (1 - fx) + img[j, i2] * fx) * (1 - fy) + (img[j2, i] * (1 - fx) + img[j2, i2] * fx) * fy
def arr(im): return np.asarray(im.convert('RGB'), float) / 255

def picture(im, w, h, axes=(0, 1), at0=(0, 0), back=0x3a3630, dim=1.0, face=None, old=0.08, flip=1):
    """im printed w x h metres about at0 on the piece's own axes (the second one up); anywhere else, `back` (a colour or a
    paint). face: only where the piece's own normal points this way."""
    cache = {}
    def f(T):
        r = getattr(T, 'res', 200.0); key = round(r)
        if key not in cache:
            tw, th = max(4, int(w * r * 1.15)), max(4, int(h * r * 1.15)); cache[key] = arr(im.convert('RGB').resize((tw, th), Image.LANCZOS)) if tw < im.width else arr(im)
        u, v = flip * (T.q[:, axes[0]] - at0[0]) / w + 0.5, 0.5 - (T.q[:, axes[1]] - at0[1]) / h; on = (u >= 0) & (u <= 1) & (v >= 0) & (v <= 1)
        if face is not None: on &= T.n @ np.asarray(face, float) > 0.6
        b = back(T) if callable(back) else np.broadcast_to(col(back), (len(u), 3)); o = at(cache[key], np.clip(u, 0, 1), np.clip(v, 0, 1)) * dim * (1 + old * fbm(T.q + T.seed, 12))[:, None]
        return np.where(on[:, None], o, b)
    return f

def wrap(im, y0, y1, back=0x6a6a64, turns=1.0, dim=1.0):
    """im round a turned thing, from y0 to y1."""
    a = arr(im)
    def f(T):
        u = np.mod(np.arctan2(T.q[:, 0], T.q[:, 2]) / (2 * math.pi) * turns + 0.5, 1); v = (y1 - T.q[:, 1]) / (y1 - y0); on = (v > 0) & (v < 1) & (np.abs(T.n[:, 1]) < 0.7); b = back(T) if callable(back) else np.broadcast_to(col(back), (len(u), 3))
        return np.where(on[:, None], at(a, u, np.clip(v, 0, 1)) * dim * (1 + 0.05 * noise(T.q + T.seed, 60))[:, None], b)
    return f

FONTS = {'sans': '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', 'narrow': '/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf', 'serif': '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',
         'slant': '/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf', 'type': '/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf', 'plain': '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'}
import os
if not os.path.exists(FONTS['narrow']): FONTS['narrow'] = FONTS['sans']
def font(kind, px): return ImageFont.truetype(FONTS[kind], int(px))
def hx(c): return tuple(int(v) for v in ((c >> 16) & 255, (c >> 8) & 255, c & 255))

class Sign:
    """A flat design: w x h pixels, then drawn on."""
    def __init__(self, w, h, back): self.im = Image.new('RGB', (int(w), int(h)), hx(back)); self.d = ImageDraw.Draw(self.im); self.w, self.h = int(w), int(h)
    def text(self, s, x, y, px, c, kind='sans', anchor='mm', wide=None):
        f = font(kind, px)
        while wide and f.getlength(s) > wide and px > 6: px *= 0.95; f = font(kind, px)
        self.d.text((x, y), s, fill=hx(c), font=f, anchor=anchor); return self
    def rect(self, x0, y0, x1, y1, c=None, line=None, width=2): self.d.rectangle([x0, y0, x1, y1], fill=None if c is None else hx(c), outline=None if line is None else hx(line), width=width); return self
    def oval(self, x0, y0, x1, y1, c=None, line=None, width=2): self.d.ellipse([x0, y0, x1, y1], fill=None if c is None else hx(c), outline=None if line is None else hx(line), width=width); return self
    def poly(self, pts, c): self.d.polygon([tuple(p) for p in pts], fill=hx(c)); return self
    def line(self, pts, c, width=2): self.d.line([tuple(p) for p in pts], fill=hx(c), width=width, joint='curve'); return self
    def scrawl(self, x0, y0, x1, lines, gap, c, seed=0, width=2):
        """Handwriting nobody could read: one line under another."""
        r = np.random.default_rng(seed)
        for i in range(lines):
            x, y = x0 + r.uniform(0, 6), y0 + i * gap; end = x1 - r.uniform(0, 0.35) * (x1 - x0) * (1 if i % 3 == 2 else 0.3)
            while x < end:
                n = r.integers(3, 9); pts = [(x + k * gap * 0.16, y + r.uniform(-0.22, 0.22) * gap) for k in range(n)]; self.line(pts, c, width); x += (n + 1.5) * gap * 0.16
        return self
    def soft(self, r): self.im = self.im.filter(ImageFilter.GaussianBlur(r)); self.d = ImageDraw.Draw(self.im); return self
