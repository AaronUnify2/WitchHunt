"""The eyes' lids, so they can close (render/FamilyRenderer.js draws them shut over the painted eyes: a blink, asleep).
Each eye's opening, from the face's own points, as [x, y, half its width, its tilt, up to the upper lid, down to the
lower] (metres, as sculpted), and the lids' colour, off the finished picture just below the eye. Written into the .bin's
header. `build(..., head=its points)` does it; `python lids.py` does it again for the family without building them."""
import json, os, struct, sys
import numpy as np
from PIL import Image

UP = ((33, 246, 161, 160, 159, 158, 157, 173, 133), (263, 466, 388, 387, 386, 385, 384, 398, 362))
LOW = ((155, 154, 153, 145, 144, 163, 7), (382, 381, 380, 374, 373, 390, 249))

def openings(M):
    out = []
    for up, low in zip(UP, LOW):
        u, l = M[list(up), :2], M[list(low), :2]; a, b = u[0], u[-1]
        c = (a + b) / 2; hw = abs(b[0] - a[0]) / 2; tilt = (b[1] - a[1]) / (b[0] - a[0])
        rise = lambda p: p[:, 1] - c[1] - tilt * (p[:, 0] - c[0])
        bow = lambda p: 1 - ((p[:, 0] - c[0]) / hw) ** 2
        fit = lambda p: float((rise(p) @ bow(p)) / (bow(p) @ bow(p)))
        out.append([round(float(v), 5) for v in (c[0], c[1], hw, tilt, fit(u), -fit(l))])
    return out

def mouth(M):
    """Its middle, half its width, and how far its corners are above the middle: render/FamilyRenderer.js opens it to talk."""
    a, b = M[61], M[291]; y = (M[13, 1] + M[14, 1]) / 2
    return [round(float(v), 5) for v in ((a[0] + b[0]) / 2, y, abs(b[0] - a[0]) / 2, (a[1] + b[1]) / 2 - y)]

def write(path, M):
    raw = open(path + '.bin', 'rb').read(); size = struct.unpack('<I', raw[4:8])[0]; head = json.loads(raw[8:8 + size]); body = raw[8 + size:]
    n = head['vertices']; lo, hi = map(np.array, head['box'])
    pad = lambda k: k + (-k % 4)
    P = np.frombuffer(body, '<u2', n * 3).reshape(-1, 3) / 65535 * (hi - lo) + lo; at = pad(n * 6) + pad(n * 3)
    U = np.frombuffer(body, '<u2', n * 2, at).reshape(-1, 2) / 65535
    F = np.frombuffer(body, '<u2', head['indices'], at + pad(n * 4) * 3); first, count = head['parts']['head']; face = np.unique(F[first:first + count]); P, U = P[face], U[face]  # the head's own points
    img = np.asarray(Image.open(path + '.webp').convert('RGB'), float) / 255; h, w = img.shape[:2]
    head['lids'] = openings(M); head['mouth'] = mouth(M); tones = []
    for x, y, hw, tilt, up, low in head['lids']:  # the top of the cheek (over the lid it's the brow's shadow)
        near = np.argsort(np.hypot(P[:, 0] - x, P[:, 1] - (y - low - 0.012)) + 10 * (P[:, 2] < 0.04))[:12]
        tones += [img[int(min(v * h, h - 1)), int(min(u * w, w - 1))] for u, v in U[near]]
    tones = np.array(tones); s = np.median(tones, 0); head['lidTone'] = [round(float(v), 4) for v in np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)]
    out = json.dumps(head, separators=(',', ':')).encode(); out += b' ' * (-len(out) % 4)
    with open(path + '.bin', 'wb') as f: f.write(raw[:4] + struct.pack('<I', len(out)) + out + body)
    print(os.path.basename(path), 'lids', head['lids'], head['lidTone'])

if __name__ == '__main__':
    import importlib
    for name in sys.argv[1:] or ('ellen', 'wyatt', 'junie'):
        m = importlib.import_module(name)
        write(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/people', name), m.at.out(m.H.M) if hasattr(m, 'at') else m.H.M)
