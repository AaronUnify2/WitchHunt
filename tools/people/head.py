"""A head from a picture: the front of the face is the shape measured in the concept art (faces.json), on a skull, with
ears and a neck; its skin is the picture itself, its light evened out, laid on from the front."""
import json, os
import numpy as np
import cv2
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.interpolate import RBFInterpolator
from PIL import Image
from kit import *
from parts import polygon

HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '../../docs/concept-art/')
FACES = json.load(open(os.path.join(HERE, 'faces.json')))

def srgb(h): return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255

class Head:
    """name: who (faces.json); iris: metres between the middles of the eyes (sets the scale); chin: its height;
    window: the edge of the hair round the face, in the picture's pixels; depth: x the measured depth;
    clear: how much of the picture's blotches, halos and grain is taken off the skin (0..1; Dec 23, Aaron: "it's reading as
    unclean"); slim: [(height above the chin, x how wide)], the lower face narrowed (Junie's cheeks)."""
    def __init__(self, name, iris, chin, window, skin, depth=1.0, front=0.1, cranium=None, neck=0.052, ear=True, flat=0.85, nose=0.84, lips=(0.60, 0.33, 0.30), lit='L', age=0.0, iris_colour=0x4a3222, trim=(21, 11), nape=0.02, mouth=0.0, cheeks=0.0, rested=0.0, sharp=0.9, clear=0.0, slim=None, flatter=0.0):
        L = np.array(FACES[name]); self.L = L; self.chin = chin
        self.s = np.linalg.norm(L[468, :2] - L[473, :2]) / iris
        self.cx = (L[10, 0] + L[152, 0] + L[168, 0] * 2) / 4; self.py = L[152, 1]
        M = np.column_stack([(L[:, 0] - self.cx) / self.s, chin - (L[:, 1] - self.py) / self.s, -L[:, 2] / self.s * depth])
        self.slim = slim; self.clear = clear; M[:, 0] *= self.narrow(M[:, 1])
        M[:, 2] += front - M[168, 2]  # the bridge of the nose is `front` ahead of the middle
        M[:, 2] = np.where(M[:, 2] > front - 0.004, front - 0.004 + (M[:, 2] - front + 0.004) * nose, M[:, 2])
        if flatter:  # full cheeks, taken in: beside and below the mouth
            for s in (-1, 1): M[:, 2] -= flatter * np.exp(-((M[:, 0] - s * 0.04) / 0.02) ** 2 - ((M[:, 1] - (M[61, 1] + M[205, 1]) / 2) / 0.024) ** 2)
        self.ears = ear; self.iris_colour = srgb(iris_colour); self.trim = trim; self.nape = nape; self.mouth = mouth; self.cheeks = cheeks; self.rested = rested; self.sharp = sharp
        self.shape(M, self.metres(window), neck, cranium); self.window = window
        self.lips = np.array(lips); self.lit = lit; self.age = age; self.beard = 0; self.brow = None; self.picture(name, skin, flat)

    def shape(self, M, line, neck, cranium):
        """From the face's points (M, metres) and the hair's edge round it (line): the front of it as heights, its outlines."""
        chin = self.chin
        self.M = M; self.eye = (M[468, 1] + M[473, 1]) / 2; self.ear_y = self.eye - 0.014; self.neck_r = neck
        c = cranium or {}
        self.cr = (np.array(c.get('at', [0, self.eye + 0.036, 0.002])), np.array(c.get('r', [0.0725, 0.082, 0.096])))
        self.res = 0.0007; self.x0, self.y0 = -0.13, chin - 0.06; nx, ny = int(0.26 / self.res), int(0.34 / self.res)
        X, Y = np.meshgrid(self.x0 + np.arange(nx) * self.res, self.y0 + np.arange(ny) * self.res)
        # The front of the face, near is +z; past its edge it's drawn on back round the skull.
        ov = M[FACES['oval']]; mid = ov.mean(0); far = mid + (ov - mid) * [1.3, 1.25, 1]; far[:, 2] = ov[:, 2] - 0.045
        far2 = mid + (ov - mid) * [1.9, 1.8, 1]; far2[:, 2] = ov[:, 2] - 0.13
        # (Not the insides of the nostrils and the lips, nor the eyeballs' own points: they're a step back from the surface.)
        inner = {78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 62, 292, 96, 325, 20, 250, 238, 458, 241, 461, 242, 462, 79, 309, 239, 459, 237, 457, 44, 274, 125, 354, 141, 370, 60, 290, 75, 305, 166, 392, 59, 289, 218, 438, 219, 439, 235, 455}
        keep = [i for i in range(468) if i not in inner]
        pts = np.vstack([M[keep], far, far2]); _, u = np.unique(np.round(pts[:, :2], 4), axis=0, return_index=True); pts = pts[u]
        f = RBFInterpolator(pts[:, :2], pts[:, 2], kernel='thin_plate_spline', smoothing=6e-6, neighbors=90)
        lo = 3; Z = f(np.column_stack([X[::lo, ::lo].ravel(), Y[::lo, ::lo].ravel()])).reshape(X[::lo, ::lo].shape)
        Z = cv2.resize(Z.astype(np.float32), (nx, ny), interpolation=cv2.INTER_CUBIC); Z = gaussian_filter(Z, 2.2)
        broad = gaussian_filter(Z, 11); k = step(0.036, 0.056, np.abs(X)); Z = Z * (1 - k) + broad * k  # the cheeks run smooth back to the ears
        flip = np.array([np.interp(-X[0], X[0], r) for r in Z]); self.Z = Z * 0.5 + flip * 0.5  # both sides alike
        gy, gx = np.gradient(self.Z, self.res); self.G = np.sqrt(1 + np.minimum(gx * gx + gy * gy, 9))
        self.oval = self.flat(self.smooth(ov[:, :2]), nx, ny)
        self.win = self.flat(self.smooth(line), nx, ny)

    def narrow(self, y):
        return np.interp(y - self.chin, *zip(*self.slim)) if self.slim else np.ones(np.shape(y))

    def metres(self, px):
        px = np.asarray(px, float); y = self.chin - (px[:, 1] - self.py) / self.s; return np.column_stack([(px[:, 0] - self.cx) / self.s * self.narrow(y), y])

    def smooth(self, q, n=240):
        from scipy.interpolate import splprep, splev
        q = np.vstack([q, q[:1]]); tck, _ = splprep(q.T, s=0, per=True); return np.column_stack(splev(np.linspace(0, 1, n), tck))

    def flat(self, poly, nx, ny):
        """Metres from the outline, seen from the front: - inside."""
        m = np.zeros((ny, nx), np.uint8); cv2.fillPoly(m, [np.round((poly - [self.x0, self.y0]) / self.res).astype(np.int32)], 1)
        return gaussian_filter((distance_transform_edt(m == 0) - distance_transform_edt(m > 0)) * self.res, 2)

    def on(self, grid, P):
        return map_coordinates(grid, [(P[:, 1] - self.y0) / self.res, (P[:, 0] - self.x0) / self.res], order=1, mode='nearest')

    def skull(self, P):
        return ell(P, *self.cr)

    def neck(self, P):
        r = self.neck_r; return cap(P, [0, self.chin - 0.1, -0.028], [0, self.chin + 0.07, -0.016], r * 1.06, r * 0.98)

    def base(self, P):
        return smin(self.skull(P), self.neck(P), 0.03)

    def sdf(self, P):
        z = P[:, 2]
        Q = P.copy(); Q[:, 1] -= np.maximum(0, 0.075 - z) * 0.16  # under the chin it climbs to the throat
        face = smax((z - self.on(self.Z, P)) / self.on(self.G, P), self.on(self.oval, Q), 0.012)
        back = 0.022 - 0.032 * step(self.chin, self.ear_y, P[:, 1]) # the jaw's own back edge
        face = smax(face, back - z, 0.02)
        if self.cheeks:  # a child's: rounder than the flat picture shows
            c = P * [1, 1, 1]; c[:, 0] = np.abs(c[:, 0]); M = self.M; at = [0.036, (M[205, 1] + M[425, 1]) / 2 - 0.004, (M[205, 2] + M[425, 2]) / 2 - 0.0275 + self.cheeks]
            face = smin(face, ell(c, at, [0.027, 0.028, 0.03]), 0.018)
        d = smin(smin(self.skull(P), face, 0.03), self.neck(P), 0.016)
        if self.ears: d = smin(d, self.ear(P), 0.005)
        return d

    def bare(self, P):
        """Her head without its ears: what hair grows on."""
        was, self.ears = self.ears, False; d = self.sdf(P); self.ears = was; return d

    def ear(self, P):
        q = P * [1, 1, 1]; q[:, 0] = np.abs(q[:, 0]) - self.cr[1][0] + 0.0035
        q -= [0, self.ear_y, -0.006]; q = q @ rot(0.2, -0.22, 0.06)
        rim = ell(q, [0.004, 0.004, 0], [0.008, 0.0275, 0.0165]); lobe = ell(q, [0.001, -0.024, 0.005], [0.005, 0.0105, 0.0085])
        bowl = ell(q, [0.012, 0.005, 0.0025], [0.0085, 0.0205, 0.0105])
        return smax(smin(rim, lobe, 0.006), -bowl, 0.004)

    # ---- its skin ----
    def picture(self, name, skin, flat):
        im = np.asarray(Image.open(ART + name + '-2.jpg').convert('RGB'), float) / 255
        x0, y0 = int(self.cx - 160), int(self.py - 330); self.k = 5; self.px0 = (x0, y0)
        crop = im[max(0, y0):y0 + 400, max(0, x0):x0 + 320]; self.px0 = (max(0, x0), max(0, y0))
        h, w = crop.shape[:2]
        # Only the skin inside the hair's edge; past it, the nearest skin, softened.
        poly = np.round((np.asarray(self.window, float) - self.px0)).astype(np.int32)
        m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [poly], 1); m = cv2.erode(m, np.ones(self.trim, np.uint8)) > 0
        # The side of the face in the light stands in for most of the one in the dark, mirrored down the middle.
        X, Y = np.meshgrid(np.arange(w, dtype=float), np.arange(h, dtype=float)); mid = [self.L[i, 0] - self.px0[0] for i in (10, 168, 4, 152)]
        mx = np.interp(Y, [self.L[i, 1] - self.px0[1] for i in (10, 168, 4, 152)], mid); way = 1 if self.lit == 'L' else -1  # (their left is on the picture's right)
        twin = np.stack([map_coordinates(crop[..., i], [Y, 2 * mx - X], order=1, mode='nearest') for i in range(3)], -1)
        # (Right down the middle is where the shadow starts: that's taken from a little further into the light.)
        out = np.abs(X - mx); off = 3.5 * np.exp(-(out / 4.5) ** 2); crop = np.where(((X - mx) * way >= 0)[..., None], np.stack([map_coordinates(crop[..., i], [Y, X + way * off], order=1, mode='nearest') for i in range(3)], -1), crop)
        twin = np.stack([map_coordinates(crop[..., i], [Y, 2 * mx - X + way * off * 0], order=1, mode='nearest') for i in range(3)], -1)
        tm = map_coordinates(m.astype(float), [Y, 2 * mx - X], order=1) > 0.5; k = (step(3, -3, (X - mx) * way) * 0.82)[..., None]
        m = np.where((X - mx) * way < 0, tm, m) if self.lit else m
        if self.lit:
            crop = crop * (1 - k) + twin * k
            wide = np.stack([gaussian_filter(crop[..., i], (0.6, 3.2)) for i in range(3)], -1); j = np.exp(-((X - mx) / 2.6) ** 2)[..., None] * 0.9; crop = crop * (1 - j) + wide * j
        lum = crop @ [0.3, 0.59, 0.11]
        # The picture's own light, taken out (the game has its own): the skin's broad light and shade, measured without
        # the eyes, the brows, the nostrils and the mouth, which stay as they are.
        f = np.zeros((h, w), np.uint8)
        for ids in ((33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7), (263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249), (70, 63, 105, 66, 107, 55, 65, 52, 53, 46), (300, 293, 334, 296, 336, 285, 295, 282, 283, 276), (61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146), (98, 97, 2, 326, 327, 294, 19, 64)):
            cv2.fillPoly(f, [np.round(self.L[list(ids), :2] - self.px0).astype(np.int32)], 1)
        plain = m & (cv2.dilate(f, np.ones((3, 3), np.uint8)) == 0)
        def low(a, s): return gaussian_filter(np.where(plain, a, 0), s) / np.maximum(gaussian_filter(plain.astype(float), s), 1e-3)
        L = low(lum, 5) * 0.5 + low(lum, 14) * 0.5; lit = (L / L[plain].mean()) ** flat
        c = crop / np.clip(lit, 0.45, 1.8)[..., None]
        # Its colours are blotchy (a small, squeezed picture): smoothed, the light and dark kept.
        g = (c @ [0.3, 0.59, 0.11])[..., None]; tint = c / np.maximum(g, 0.02)
        soft = np.stack([gaussian_filter(np.where(m, tint[..., i], 0), 7) / np.maximum(gaussian_filter(m.astype(float), 7), 1e-3) for i in range(3)], -1)
        e = 0.4 * self.clear; c = g * (soft * (0.5 - e * 0.75) + tint[plain].mean(0) * (0.35 + e) + tint * (0.15 - e * 0.25))
        if self.clear:
            # Clear skin: its light and dark evened out to the broad of it, but for the eyes, the brows, the nose and the mouth.
            near = np.clip(gaussian_filter(cv2.dilate(f, np.ones((3, 3), np.uint8)).astype(float), 1.0) * 1.2, 0, 1); g = c @ [0.3, 0.59, 0.11]
            broad = low(g, 6) * 0.35 + g[plain].mean() * 0.65; off = g - broad; k = self.clear * (1 - near)
            h2 = broad + np.where(off > 0, np.minimum(off * (1 - 0.85 * self.clear), broad * (0.04 + 0.46 * (1 - self.clear))), off * (1 - 0.82 * k) * (1 - 0.18 * self.clear))
            c = c * (h2 / np.maximum(g, 0.02))[..., None]
        c = np.where(m[..., None], c, 0); _, (iy, ix) = distance_transform_edt(~m, return_indices=True); far = distance_transform_edt(~m)
        fill = c[iy, ix]; soft = np.stack([gaussian_filter(fill[..., i], 16) for i in range(3)], -1)
        c = np.where(m[..., None], c, soft + (fill - soft) * np.exp(-far / 1.2)[..., None])
        c = c * (np.asarray(skin) / c[plain].mean(0))
        big = cv2.resize(c.astype(np.float32), None, fx=self.k, fy=self.k, interpolation=cv2.INTER_CUBIC)
        blur = cv2.GaussianBlur(big, (0, 0), self.k * 1.1); over = (big - blur) * self.sharp; self.img = np.clip(big + np.where(over > 0, over * (1 - 0.75 * self.clear), over), 0, 1)
        self.skin = np.asarray(skin, float)

    def look(self, P):
        """The picture's colour at a point on the face, straight through from the front."""
        u = (self.cx + P[:, 0] / self.narrow(P[:, 1]) * self.s - self.px0[0] + 0.5) * self.k - 0.5; v = (self.py - (P[:, 1] - self.chin) * self.s - self.px0[1] + 0.5) * self.k - 0.5
        return np.stack([map_coordinates(self.img[..., i], [v, u], order=1, mode='nearest') for i in range(3)], -1)

    def paint(self, P, N, hair, stubble=0):
        even = 1 - 0.75 * self.clear; side = self.skin * (1 + 0.05 * even * fbm(P, 60)[:, None]) * [1.0, 0.985, 0.98]
        k = step(0.34, 0.75, N[:, 2]) * step(self.chin - 0.012, self.chin + 0.004, P[:, 1])
        c = side * (1 - k)[:, None] + self.look(P) * k[:, None]
        c = c * (1 + even * (0.035 * noise(P, 900) + 0.03 * noise(P, 420)))[:, None]  # pores
        if self.rested:  # the shadows round her eyes in the picture, eased
            for i in (468, 473): g = np.exp(-(((P[:, 0] - self.M[i, 0]) / 0.021) ** 2 + ((P[:, 1] - self.M[i, 1] - 0.001) / 0.0125) ** 2)); lum = np.clip((self.skin.sum() - c.sum(1)) / self.skin.sum(), 0, 1); c = c + (self.skin * [1.0, 0.97, 0.95] - c) * (self.rested * g * step(0.05, 0.4, lum) * (P[:, 2] > 0.04))[:, None]
        c = self.eyes(P, N, c)
        # The lips' own colour, and a little blood in the cheeks and the nose.
        M = self.M; q = P[:, :2]; front = P[:, 2] > 0.04
        lip = polygon(q, M[[61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146], :2]); lum = (c @ [0.3, 0.59, 0.11]) / (self.skin @ [0.3, 0.59, 0.11])
        k = front * step(0.0009, -0.0012, lip) * 0.6; c = c * (1 - k)[:, None] + self.lips * (lum * k)[:, None]
        if self.mouth:
            # (Small in the picture: the line between the lips, drawn in, and the shade under the lower one.)
            pts = M[[61, 78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 291], :2]; e = np.full(len(q), 1.0)
            for i in range(len(pts) - 1):
                a, b = pts[i], pts[i + 1]; v = b - a; t = np.clip(((q - a) @ v) / (v @ v), 0, 1); e = np.minimum(e, np.linalg.norm(q - a - t[:, None] * v, axis=1))
            c = c * (1 - self.mouth * front * (0.55 * np.exp(-(e / 0.0009) ** 2)))[:, None]
        if self.age:
            # The lines of the years: from the nose to the corners of the mouth, under the eyes, at their corners, and across the brow.
            def crease(ids, w, off=(0, 0)):
                pts = M[list(ids), :2] + off; e = np.full(len(q), 1.0)
                for i in range(len(pts) - 1):
                    a, b = pts[i], pts[i + 1]; v = b - a; t = np.clip(((q - a) @ v) / (v @ v), 0, 1); e = np.minimum(e, np.linalg.norm(q - a - t[:, None] * v, axis=1) + 0.0012 * (1 - np.sin(np.pi * np.clip((i + t) / (len(pts) - 1), 0.06, 0.94))))
                return np.exp(-(e / w) ** 2)
            d = 0
            for side in ((129, 203, 206, 216), (358, 423, 426, 436)): d = d + 0.17 * crease(side, 0.0021)
            for side in ((130, 110, 24, 23, 22, 26, 112), (359, 339, 254, 253, 252, 256, 341)): d = d + 0.13 * crease(side, 0.0021, (0, -0.0022))
            for side in ((226, 35, 143), (446, 265, 372)): d = d + 0.09 * crease(side, 0.0011, (0, 0.001)) + 0.07 * crease(side, 0.001, (0, -0.0035))
            for up in (0.006, 0.0145): d = d + 0.06 * crease((104, 69, 108, 151, 337, 299, 333), 0.0011, (0, up - 0.006))
            c = c * (1 - self.age * front * d)[:, None]
        if self.beard:  # shaved this morning: the shadow of it, on the lip, the chin and the jaw
            lo, up = M[2, 1], M[[61, 291], 1].mean(); jaw = step(lo - 0.002, lo - 0.012, P[:, 1]) * step(0.052, 0.036, np.abs(q[:, 0]) - 0.25 * np.maximum(0, up - P[:, 1] - 0.0)) + step(0.034, 0.05, np.abs(q[:, 0])) * step(up + 0.014, up - 0.008, P[:, 1])
            jaw = np.clip(jaw, 0, 1) * step(-0.045, 0.0, P[:, 2]) * step(self.chin - 0.034, self.chin - 0.008, P[:, 1]) * step(0.0002, 0.0022, np.where(front, lip, 1.0))
            hollow = 1 - 0.35 * np.exp(-(q[:, 0] / 0.006) ** 2) * step(lo - 0.012, lo, P[:, 1]); k = self.beard * jaw * hollow * (0.85 + 0.3 * fbm(P, 90) + 0.25 * noise(P, 1100))
            c = c * (1 - np.clip(k, 0, 1)[:, None] * [0.34, 0.27, 0.22])
        if self.brow is not None:  # a man's brows, over the picture's own
            for ids, g in (((70, 63, 105, 66, 107), -1), ((300, 293, 334, 296, 336), 1)):
                pts = M[list(ids), :2] + [0, -0.0022]; e = np.full(len(q), 1.0); u = np.zeros(len(q))
                for i in range(len(pts) - 1):
                    a, b = pts[i], pts[i + 1]; v = b - a; t = np.clip(((q - a) @ v) / (v @ v), 0, 1); o = np.linalg.norm(q - a - t[:, None] * v, axis=1); u = np.where(o < e, (i + t) / (len(pts) - 1), u); e = np.minimum(e, o)
                wide = np.interp(u, [0, 0.35, 0.8, 1], [0.0009, 0.0026, 0.0036, 0.0033]) * self.brow[1]; hairs = noise(np.column_stack([q[:, 0] * 0.55 - g * q[:, 1] * 0.8, q[:, 1] * 0.2, q[:, 0] * 0]), 1500)
                k = front * np.exp(-(e / wide) ** 4) * (0.72 + 0.28 * hairs); c = c * (1 - k)[:, None] + self.brow[0] * k[:, None]
        warm = sum(np.exp(-(np.linalg.norm(q - M[i, :2], axis=1) / r) ** 2) for i, r in ((205, 0.02), (425, 0.02), (4, 0.012))) * front
        c = c * (1 + np.clip(warm, 0, 1)[:, None] * np.array([0.03, -0.03, -0.035]) * (1 + 0.25 * self.clear))
        if self.ears:
            e = step(0.004, 0.0, self.ear(P)); c = c * (1 + e[:, None] * (np.array([1.0, 0.93, 0.91]) - 1))
        # Hair starting under the hair's edge.
        w = self.on(self.win, P); behind = step(0.012, -0.012, P[:, 2]) * step(self.ear_y + 0.0, self.ear_y + 0.03, P[:, 1])
        nape = step(-0.02, -0.045, P[:, 2]) * step(self.chin + self.nape, self.chin + self.nape + 0.015, P[:, 1])
        k = np.maximum(np.maximum(step(-0.0015, 0.0035, w + 0.0016 * noise(P * [1, 0.25, 1], 700)) * (P[:, 1] > self.ear_y - 0.01), behind), nape)
        if self.ears: k = k * (1 - e)
        return c * (1 - k)[:, None] + hair(P, N) * k[:, None]

    def eyes(self, P, N, c):
        """The eyes, drawn in where they are in the picture (it's too small to show them close up)."""
        M = self.M; q = P[:, :2]; front = P[:, 2] > 0.04
        for up, low, mid, ring in (((33, 246, 161, 160, 159, 158, 157, 173, 133), (155, 154, 153, 145, 144, 163, 7), 468, (469, 470, 471, 472)), ((263, 466, 388, 387, 386, 385, 384, 398, 362), (382, 381, 380, 374, 373, 390, 249), 473, (474, 475, 476, 477))):
            near = front & (np.linalg.norm(q - M[mid, :2], axis=1) < 0.03)
            if not near.any(): continue
            p = q[near]; C = c[near]; lid = M[list(up), :2]; loop = np.vstack([lid, M[list(low), :2]])
            d = polygon(p, loop); inside = step(0.0003, -0.0005, d)
            at = M[mid, :2]; r = np.linalg.norm(p - at, axis=1); R = np.mean([np.linalg.norm(M[i, :2] - at) for i in ring])
            top = lid[:, 1].max(); shade = 1 - 0.55 * step(top - 0.0052, top - 0.0003, p[:, 1])  # the upper lid's shadow
            corner = np.abs(p[:, 0] - at[0]) / 0.014
            white = np.array([0.66, 0.60, 0.56]) * (shade * (1 - 0.35 * np.clip(corner, 0, 1) ** 2))[:, None]; white = white * (1 - 0.25 * step(0.6, 1.0, corner)[:, None] * [0, 0.5, 0.45])
            a = np.arctan2(p[:, 1] - at[1], p[:, 0] - at[0]); fibre = 1 + 0.25 * np.sin(a * 23 + 3 * np.sin(a * 5))
            iris = self.iris_colour * ((0.75 + 0.75 * step(R * 0.2, -R, p[:, 1] - at[1])) * fibre * (1 - 0.6 * step(R * 0.72, R, r)) * (shade * 0.6 + 0.4))[:, None]
            iris = iris * (1 - 0.94 * step(R * 0.46, R * 0.36, r))[:, None]
            eye = white + (iris - white) * step(R * 1.06, R * 0.92, r)[:, None]
            glint = np.exp(-(np.linalg.norm(p - at - [-R * 0.34, R * 0.36], axis=1) / (R * 0.17)) ** 2); eye = eye + glint[:, None] * 0.75
            C = C + (eye - C) * (inside * 0.92)[:, None]
            # Lashes along the upper lid, a fine line under the lower, the fold of the lid above.
            def line(pts):
                e = np.full(len(p), 1.0)
                for i in range(len(pts) - 1):
                    s, t = pts[i], pts[i + 1]; w = t - s; k = np.clip(((p - s) @ w) / (w @ w), 0, 1); e = np.minimum(e, np.linalg.norm(p - s - k[:, None] * w, axis=1))
                return e
            C = C * (1 - 0.82 * np.exp(-(line(lid + [0, 0.0002]) / 0.00105) ** 2) - 0.34 * np.exp(-(line(np.vstack([lid[-1:], M[list(low), :2], lid[:1]])) / 0.0008) ** 2) - 0.26 * np.exp(-(line(lid * 1.0 + [0, 0.0036]) / 0.0009) ** 2))[:, None]
            c[near] = np.clip(C, 0.01, 1)
        return c

class Blend(Head):
    """Somebody nobody's drawn: the faces of `heads` [(Head, share)] mixed (they're all at one size), then reshaped by
    morph(M, self) -> M (their points, metres); each one's skin is carried along with it. line(self): the hair's edge."""
    def __init__(self, heads, morph, line, skin, neck=0.056, cranium=None, lips=(0.5, 0.33, 0.3), age=0.0, beard=0.0, brow=None, mouth=0.0, nape=0.03, iris_colour=0x3a3a3a, ear=True):
        self.slim = None; self.clear = 0; self.chin = heads[0][0].chin; self.ears = ear; self.iris_colour = srgb(iris_colour); self.nape = nape; self.mouth = mouth; self.cheeks = 0; self.rested = 0; self.age = age; self.beard = beard; self.brow = brow
        self.lips = np.array(lips); self.skin = np.asarray(skin, float); M = sum(h.M * k for h, k in heads); self.eye = (M[468, 1] + M[473, 1]) / 2
        M = morph(M.copy(), self); self.eye = (M[468, 1] + M[473, 1]) / 2; self.shape(M, line(self), neck, cranium)
        # Where each point of this face is on each of theirs.
        self.heads = heads; keep = np.arange(0, 468); _, u = np.unique(np.round(M[keep, :2], 3), axis=0, return_index=True); u = keep[u]; self.maps = []
        gx, gy = np.meshgrid(np.linspace(-0.11, 0.11, 56), np.linspace(self.chin - 0.05, self.chin + 0.25, 76)); g = np.column_stack([gx.ravel(), gy.ravel()]); self.gx, self.gy = gx[0], gy[:, 0]
        for h, _ in heads:
            off = h.M[u, :2] - M[u, :2]; anchor = np.array([(x, y) for x in (-0.13, 0, 0.13) for y in (self.chin - 0.08, self.chin + 0.12, self.chin + 0.28) if x or y != self.chin + 0.12])
            f = RBFInterpolator(np.vstack([M[u, :2], anchor]), np.vstack([off, np.zeros((len(anchor), 2))]), kernel='linear', smoothing=1e-3, neighbors=60); self.maps.append(f(g).reshape(len(self.gy), len(self.gx), 2))

    def look(self, P):
        i = [(P[:, 1] - self.gy[0]) / (self.gy[1] - self.gy[0]), (P[:, 0] - self.gx[0]) / (self.gx[1] - self.gx[0])]; c = 0
        for (h, k), m in zip(self.heads, self.maps):
            Q = P.copy()
            for a in (0, 1): Q[:, a] += map_coordinates(m[..., a], i, order=1, mode='nearest')
            c = c + h.look(Q) * (self.skin / h.skin) * k
        return c
