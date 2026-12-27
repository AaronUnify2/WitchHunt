"""The ute with the gun on it (Dec 27; docs/VEHICLES_PLAN.md): a farm's single cab, right-hand drive, that somebody's bolted a machine gun to and welded steel round.
Baked in the ute's own frame, as src/render/uteModel.js has it: FRONT TO -Z, right to +x. (Made here front to +z, like the cars, and turned round at the end.)
Groups: 'room' the body and the tray; 'glass'; 'cab' its inside as it's seen from outside (from the driver's seat the game shows its own); 'wheel' made once, off to the side, outside to +x;
'mount' turns on the post (pivot at its top); 'gun' tips in the mount; 'barrel' too, by itself: it glows when it's hot. Run: python3 ute.py"""
import cars
from cars import *

GREEN, STEEL, GUN, ALLOY = 0x3c4133, 0x4a4844, 0x222325, 0x4c4e4e
farm = left_out(painted(GREEN, under=0x4a3222, chips=0.55, scuff=0.3), mud=0.8, top=0.95, dust=0.35, needles=0.05)
cars.coat = farm; cars.under_coat = lambda T: farm(T) * 0.55; coat = farm
alloy = left_out(metal(ALLOY, rust=0.05, brushed=0.3, along=2, wear=0.4), mud=0.55, top=1.15, dust=0.3); dkalloy = left_out(metal(0x2e3030, rust=0.12), mud=0.6, top=1.1, dust=0.2)
bar_ = left_out(painted(0x18191a, under=0x4a3626, chips=0.7), mud=0.6, top=0.8); blk = left_out(plastic(0x161615, scuff=0.45), mud=0.6, top=0.9, dust=0.25); under_ = left_out(metal(0x15130f, rust=0.12), mud=0.7, top=1.0, dust=0)
gunm = metal(GUN, rust=0.04, wear=0.55); gund = metal(0x151617, rust=0.02, wear=0.4)

def plate_steel(T):
    """Cut with a torch, brown where the scale's gone, blued by the welds."""
    c = metal(STEEL, rust=0.0, wear=0.25)(T) * 0.92; c = lerp(c, rgb(0x3a2418) * (0.8 + 0.5 * noise(T.p, 40))[:, None], 0.75 * step(0.15, 0.65, fbm(T.p + 9, 5))); e = step(0.06, 0.0, T.edge); return lerp(c, rgb(0x23262e), 0.6 * e * step(0, 0.5, noise(T.p, 14)))
def bead(pts, r=0.007):
    """A run of weld, by somebody who'd done it twice before."""
    P = np.asarray(curve(pts, max(6, int(sum(np.linalg.norm(np.subtract(b, a)) for a, b in zip(pts[:-1], pts[1:])) / 0.035))) if len(pts) > 2 else [np.array(pts[0]) + (np.array(pts[1]) - np.array(pts[0])) * k for k in np.linspace(0, 1, max(4, int(np.linalg.norm(np.subtract(pts[1], pts[0])) / 0.035)))])
    return tube(P, [r * (0.75 + 0.5 * float(hashed(i * 3.7 + P[0].sum()))) for i in range(len(P))], 5)
weld = metal(0x5a5650, rust=0.35, wear=0.6)
def bolt(t, x, y, z, yaw=0, pitch=90, r=0.012, p=None): t.add(drum(r, 0.010, 6, 0.002).placed(pitch=pitch), p or gunm, x=x, y=y, z=z, yaw=yaw, d=0.6)

S = Car(kind='ute', fine=True, round=9, driver=-0.42, r=0.41, R=0.50, squash=1.0, sill=0.56, belt=1.33, eave=1.925, top=1.99, side=[.965, .985, .995, 1.0, 1.0, 1.0, .99, .975], pf=.05, pr=.0, crown=0.022, w=0.93, zf=1.6, zr=-1.58, nose=2.52, tail=-0.62, hw=0.80, hz0=0.84, hz1=2.44, hy0=1.312, hy1=1.255,
        xb=0.885, xr=0.80, cowl=(0.78, 1.33), rz1=0.36, rz0=-0.55, a=(0.78, -0.46), b=(-0.46, -0.58), battery=(0, 0, 0), trim_=0x3a342c, dash=0x232019, lugs=0, wx=0.80, rail=1.33)

def shell(t, gl):
    s = S; lip = 0.022; g = 0.006; k = dict(d=1.0); hoodtop = lambda z: float(s.hoody(z)) - 0.002 if z > s.hz0 else s.belt; sin = lambda z: s.xb + 0.004; top = s.eave
    both(t, s.flank(s.a[0] + g, s.hz1 - 0.02, hoodtop, lambda z: float(s.hoodw(z)) + g if z > s.hz0 else (sin(z) + float(s.hoodw(s.hz0))) / 2, n=6, lip=lip), coat, **k)
    both(t, s.flank(s.a[1] + g, s.a[0] - g, lambda z: s.belt, sin, n=4, lip=lip), coat, **k); both(t, s.flank(-0.585, s.a[1] - g, lambda z: s.belt, sin, n=2, lip=lip), coat, **k)
    both(t, s.on([(s.a[0] + 0.24, 0.46), (-0.585, 0.46), (-0.585, 0.572), (s.a[0] + 0.24, 0.572)], 1, 2, -0.02), black_, d=0.4)
    m = dict(nu=1, nv=3, off=0.006, lip=0.03, back=True); az, ab = s.cowl
    both(t, s.on([(az + 0.01, s.belt), (az - 0.10, s.belt), (s.rz1 - 0.07, top), (s.rz1 + 0.01, top)], **m), coat, **k); both(t, s.on([(s.a[1] + 0.045, s.belt), (-0.588, s.belt), (s.rz0 - 0.02, top), (s.a[1] + 0.035, top)], **m), coat, **k)
    t.add(skin(roof(s, 5, 11), (0, 1, 0), 0.02), coat, **k); both(t, s.on([(s.rz1 + 0.005, top - 0.045), (s.rz0 - 0.005, top - 0.045), (s.rz0 - 0.005, top + 0.004), (s.rz1, top + 0.004)], 1, 1, 0.008), coat, **k)
    t.put(hood(s)).add(cut([(-0.24, 0.0), (0.18, 0.0), (0.20, 0.060), (0.10, 0.062), (-0.24, 0.012)], 0.52, 0.010).placed(yaw=-90), coat, y=1.295, z=1.72, d=0.9).add(panel(0.47, 0.034), dark(0x0a0a0a), y=1.335, z=1.9215, pitch=-12, d=0.7)  # its scoop
    P = roof(s, 3, 9); P = np.array(P) - [0, 0.028, 0]; P[..., 0] *= 0.97; t.add(skin(P, (0, -1, 0)), flecked(0x4a463c), d=0.4)
    gl.add(skin(glasses(s, (0.83, ab + 0.005, az), (s.xr - 0.015, top + 0.012, s.rz1 + 0.012), bow=0.012, nx=4, ny=3), (0, 0.5, 1)), pane, d=0.6)
    both(gl, s.on([(az - 0.13, s.belt + 0.004), (s.a[1] + 0.055, s.belt + 0.004), (s.a[1] + 0.045, top - 0.04), (s.rz1 - 0.095, top - 0.04)], 2, 2, -0.012), pane, d=0.5); cap(s, t, gl, -0.575, 0.60, top + 0.03, s.xb, s.xr + 0.01, (0.58, 1.46, 1.86), paint=coat, mask=NONE)
    t.add(tube([(-s.xb + 0.04, ab, az + 0.004), (s.xb - 0.04, ab, az + 0.004), (s.xr - 0.01, top + 0.014, s.rz1 + 0.016), (-s.xr + 0.01, top + 0.014, s.rz1 + 0.016)], 0.011, 4, closed=True), blk, d=0.4)
    # round its doors
    both(t, s.on([(s.rz1 - 0.085, top - 0.058), (s.a[1] + 0.036, top - 0.058), (s.a[1] + 0.034, top - 0.022), (s.rz1 - 0.08, top - 0.022)], 1, 1, -0.002, 0.022), blk, d=0.4); both(t, s.strip(s.a[1] + 0.02, s.a[0] - 0.02, s.belt - 0.018, 0.026, 0.008), blk, d=0.5)
    hz = s.a[1] + 0.13; x = float(s.x(1.19, hz)); both(t, skin([[(x + 0.002, yy, zz) for yy in (1.155, 1.225)] for zz in (hz - 0.08, hz + 0.08)], (1, 0, 0)), black_, d=0.5); both(t, box(0.016, 0.028, 0.14, 0.005).placed(x + 0.014, 1.176, hz), chrome(0.3), d=0.8)
    for y in (0.74, 1.10): both(t, drum(0.014, 0.10, 8, 0.003).placed(s.w + 0.004, y, s.a[0] + 0.004), coat, d=0.6)  # hinges
    # the front: a flat face, slats, round lamps in square surrounds
    fy = 1.255; z = 2.49; t.add(skin([[(x, y, zz) for y, zz in ((0.62, z), (fy - 0.04, z + 0.005), (fy - 0.006, z - 0.01), (fy - 0.004, s.hz1))] for x in np.linspace(-0.905, 0.905, 9)], (0, 0.2, 1)), coat, **k)
    t.add(box(1.02, 0.34, 0.030, 0.008), blk, y=0.85, z=z + 0.004).add(panel(0.96, 0.29), dark(0x050505), y=1.02, z=z + 0.0195)
    for y in np.linspace(0.90, 1.14, 5): t.add(box(0.96, 0.026, 0.020, 0.005), blk, y=y - 0.013, z=z + 0.026)
    for sx in (-1, 1):
        t.add(box(0.28, 0.28, 0.035, 0.012), blk, x=sx * 0.67, y=0.88, z=z + 0.004).add(lathe([(0.118, 0), (0.118, 0.022), (0.104, 0.026), (0.098, 0.006), (0, 0.0)], 20).placed(pitch=90), chrome(0.2), x=sx * 0.67, y=1.02, z=z + 0.012)
        t.add(box(0.040, 0.24, 0.05, 0.010), lens(0x8a4a14), x=sx * 0.862, y=0.90, z=z - 0.012, d=0.8)
    t.add(flat(-0.7, 0.7, 0.9, 2.45, 0.60, up=False), under_, d=0.3); both(t, skin([[(0.60, yy, zz) for yy in (0.42, 1.2)] for zz in (0.95, 2.45)], (1, 0, 0)), under_, d=0.2)
    both(t, box(0.045, 0.622, 0.085, 0.012).placed(0.892, 0.62, 2.447), coat, d=0.9)
    # flares: black, screwed on over the arches
    for sx in (-1, 1):
        a = np.linspace(math.radians(188), math.radians(-8), 17); t.add(skin([[(sx * (s.w + o), 0.42 + (0.49 + r) * math.sin(q), s.zf - (0.49 + r) * math.cos(q)) for o, r in ((-0.03, 0.085), (0.020, 0.070), (0.070, 0.030), (0.074, 0.0), (0.0, -0.012))] for q in a], (sx, 0.3, 0), crease=50), blk, d=0.8)
        for q in a[2:-1:3]: bolt(t, sx * (s.w + 0.032), 0.42 + 0.552 * math.sin(q), s.zf - 0.552 * math.cos(q), yaw=90 * sx, r=0.009, p=chrome(0.5))
        # its mirrors, its step, the gutter
        t.add(tube(curve([(sx * 0.90, 1.35, 0.70), (sx * 1.02, 1.40, 0.68), (sx * 1.09, 1.42, 0.67)], 5), 0.011, 6), blk, d=0.5).add(tube([(sx * 0.87, 1.60, 0.56), (sx * 1.08, 1.58, 0.66)], 0.008, 5), blk, d=0.4).add(box(0.16, 0.25, 0.055, 0.020), blk, x=sx * 1.12, y=1.385, z=0.665).add(panel(0.135, 0.215).placed(yaw=180), metal(0x5a6470), x=sx * 1.12, y=1.51, z=0.637)
        t.add(tube([(sx * 0.90, 0.42, 1.02), (sx * 0.96, 0.40, 0.92), (sx * 0.96, 0.40, -0.52), (sx * 0.86, 0.44, -0.60)], 0.030, 7), bar_).add(box(0.12, 0.012, 0.42, 0.003), dkalloy, x=sx * 0.94, y=0.428, z=0.05); [t.add(rod((sx * 0.50, 0.50, zz), (sx * 0.95, 0.41, zz), 0.020, 6), under_, d=0.4) for zz in (0.75, -0.38)]
    # the bull bar, a winch in it, two driving lamps
    z = 2.70; t.add(cut([(-0.98, 0), (0.98, 0), (0.98, 0.10), (0.86, 0.22), (-0.86, 0.22), (-0.98, 0.10)], 0.13, 0.014), bar_, y=0.56, z=z - 0.01).add(box(0.34, 0.09, 0.02, 0.004), dark(0x0a0a0a), y=0.62, z=z + 0.060).add(rod((-0.10, 0.665, z + 0.075), (0.10, 0.665, z + 0.075), 0.018, 8), bare(0x7a7872)).add(rod((-0.10, 0.632, z + 0.075), (0.10, 0.632, z + 0.075), 0.012, 8), bare(0x7a7872))
    t.add(tube(curve([(0.02, 0.65, z + 0.085), (0.06, 0.60, z + 0.11), (0.16, 0.57, z + 0.10), (0.30, 0.60, z + 0.08)], 8), 0.006, 5), bare(0x8a8880), d=0.6).add(tube([(0.29, 0.62, z + 0.075), (0.33, 0.58, z + 0.085), (0.30, 0.55, z + 0.085)], 0.013, 6), metal(0x6a1c14, rust=0.3))
    hoop = curve([(-0.40, 0.74, z), (-0.40, 1.02, z), (-0.36, 1.24, z - 0.03), (-0.26, 1.32, z - 0.04), (0.26, 1.32, z - 0.04), (0.36, 1.24, z - 0.03), (0.40, 1.02, z), (0.40, 0.74, z)], 26); t.add(tube(hoop, 0.034, 8), bar_)
    for y in (0.93, 1.14): t.add(rod((-0.40, y, z - 0.004), (0.40, y, z - 0.004), 0.018, 6), bar_)
    for x in (-0.14, 0.14): t.add(rod((x, 0.76, z), (x, 1.31, z - 0.03), 0.015, 6), bar_)
    for sx in (-1, 1):
        wing = curve([(sx * 0.40, 1.00, z), (sx * 0.80, 1.00, z - 0.01), (sx * 0.95, 0.97, z - 0.06), (sx * 0.99, 0.94, z - 0.18), (sx * 0.985, 0.90, z - 0.34)], 14); t.add(tube(wing, 0.029, 8), bar_).add(tube(curve([(sx * 0.40, 0.84, z), (sx * 0.82, 0.84, z - 0.01), (sx * 0.96, 0.82, z - 0.07), (sx * 0.985, 0.78, z - 0.20)], 10), 0.022, 7), bar_).add(rod((sx * 0.74, 0.76, z), (sx * 0.74, 1.0, z - 0.005), 0.024, 7), bar_)
        t.put(Thing().add(bead([(sx * 0.40, 1.03, z + 0.025), (sx * 0.42, 1.0, z + 0.030), (sx * 0.40, 0.97, z + 0.025)]), weld, d=0.5)).add(tube(curve([(sx * 0.62, 0.62, z + 0.05), (sx * 0.62, 0.60, z + 0.11), (sx * 0.62, 0.53, z + 0.11), (sx * 0.62, 0.53, z + 0.06)], 7), 0.014, 6), metal(0x6a1c14, rust=0.4))
        t.add(lathe([(0, 0), (0.055, 0.004), (0.088, 0.045), (0.098, 0.085), (0.100, 0.100), (0.092, 0.102), (0.086, 0.088), (0, 0.086)], 18).placed(pitch=90), blk, x=sx * 0.22, y=1.45, z=z - 0.055).add(rod((sx * 0.22, 1.32, z - 0.035), (sx * 0.22, 1.36, z - 0.02), 0.014, 6), blk)
    p, f = plate('814 KTR', 0.30, 0.15); t.add(p, f, y=0.865, z=z + 0.041, d=1.5).add(box(0.32, 0.165, 0.010, 0.003), blk, y=0.782, z=z + 0.030)
    t.add(tube(curve([(-0.60, 1.02, z - 0.02), (-0.60, 1.10, z - 0.02), (-0.60, 1.16, z - 0.02)], 8), 0.013, 6), blk).add(rod((-0.60, 1.16, z - 0.02), (-0.61, 2.55, z - 0.10), 0.0055, 5, 0.0022), blk, d=0.4)  # its aerial
    # the snorkel, up the driver's side
    q = [(-0.955, 1.10, 1.14), (-0.985, 1.17, 1.06), (-0.985, 1.30, 0.93), (-0.975, 1.45, 0.76), (-0.945, 1.72, 0.58), (-0.925, 1.98, 0.42), (-0.925, 2.06, 0.38)]; t.add(tube(curve(q, 18), 0.042, 9), blk).add(box(0.03, 0.17, 0.26, 0.012), blk, x=-0.95, y=1.03, z=1.13)
    t.add(tube(curve([(-0.925, 2.04, 0.38), (-0.925, 2.12, 0.385), (-0.925, 2.155, 0.43)], 6), [0.046, 0.05, 0.056, 0.060, 0.062, 0.062], 10), blk).add(panel(0.10, 0.09).placed(pitch=0), dark(0x0a0a0a), x=-0.925, y=2.155, z=0.496 - 0.03, d=0.6); [t.add(box(0.05, 0.03, 0.03, 0.006), dkalloy, x=-0.915, y=y, z=zz) for y, zz in ((1.60, 0.62), (1.86, 0.47))]
    # a rack on the roof, a tarp and a shovel tied to it
    for zz in (0.20, -0.38): t.add(box(1.62, 0.032, 0.045, 0.008), dkalloy, y=2.03, z=zz); [t.add(box(0.05, 0.10, 0.07, 0.010), blk, x=sx * 0.79, y=1.945, z=zz) for sx in (-1, 1)]
    t.add(tube(curve([(0.62, 2.13, 0.30), (0.60, 2.125, 0.0), (0.63, 2.12, -0.46)], 7), [0.055, 0.072, 0.070, 0.074, 0.069, 0.073, 0.056], 9), cloth(0x3a3c2a, 'plain', folds=0.3)); [t.add(tube([(0.62 + 0.078 * math.cos(q), 2.125 + 0.076 * math.sin(q), zz) for q in np.linspace(0, 2 * math.pi, 9)[:-1]], 0.006, 4, closed=True), rubber(0x201e1a), d=0.5) for zz in (0.16, -0.32)]
    t.add(skin([[(x, yy, zz) for yy, zz in ((s.hy0 - 0.02, s.hz0 + 0.03), (s.hy0 + 0.004, s.hz0 - 0.008), (s.belt + 0.002, s.cowl[0] + 0.012))] for x in np.linspace(-0.84, 0.84, 7)], (0, 1, 0)), lambda T: blk(T) * (0.8 + 0.6 * (np.mod(T.p[:, 0] / 0.03, 1) < 0.4))[:, None], d=0.6)
    # under it
    both(t, box(0.09, 0.15, 5.0, 0).placed(0.44, 0.43, -0.02), under_, d=0.3)
    for zz in (s.zf, s.zr): t.add(rod((-0.72, 0.41, zz), (0.72, 0.41, zz), 0.050, 8), under_, d=0.4).add(ball(0.155, 10, 0.95), under_, x=-0.12, y=0.26, z=zz, d=0.4); [t.add(box(0.07, 0.035, 1.05, 0.005), under_, x=sx * 0.60, y=0.34, z=zz, d=0.4) for sx in (-1, 1)]
    t.add(tube(curve([(0.40, 0.42, 0.5), (0.52, 0.40, -0.4), (0.56, 0.42, -1.4), (0.80, 0.44, -1.95), (0.98, 0.44, -2.1)], 10), 0.030, 7), metal(0x3a2a20, rust=1), d=0.5)

def tray(t):
    F, B, H, D = -0.66, -2.64, 0.99, 1.12; L = F - B; M = (F + B) / 2
    chequer = lambda T: alloy(T) * (0.82 + 0.34 * ((np.mod((T.q[:, 0] + T.q[:, 2]) / 0.05, 1) < 0.18) & (np.mod((T.q[:, 0] - T.q[:, 2]) / 0.05, 1) < 0.62) | (np.mod((T.q[:, 0] - T.q[:, 2]) / 0.05, 1) < 0.18) & (np.mod((T.q[:, 0] + T.q[:, 2]) / 0.05, 1) < 0.62)))[:, None]
    t.add(box(H * 2, 0.055, L, 0.006), chequer, y=D - 0.055, z=M, d=1.0); both(t, box(0.05, 0.09, L, 0.006).placed(H - 0.03, D - 0.145, M), dkalloy)
    for z in (F - 0.12, -1.05, M, -2.15, B + 0.10): t.add(box(H * 2 - 0.08, 0.09, 0.06, 0), under_, y=D - 0.145, z=z, d=0.4)
    for sx in (-1, 1):  # drop sides: folded sheet, three ribs, posts and latches
        prof = [(0, 0.0), (0.012, 0.012), (0.012, 0.07), (0.0, 0.085), (0.0, 0.13), (0.012, 0.145), (0.012, 0.195), (0.0, 0.21), (0.0, 0.265), (0.014, 0.28), (0.014, 0.30), (-0.028, 0.30)]
        t.add(skin([[(sx * (H - 0.012 + o), D + y, z) for o, y in prof] for z in (F - 0.045, M, B + 0.045)], (sx, 0.1, 0), crease=20), alloy).add(skin([[(sx * (H - 0.042), D + y, z) for y in (0, 0.30)] for z in (F - 0.045, M, B + 0.045)], (-sx, 0, 0)), alloy, d=0.8)
        for z in (F - 0.02, B + 0.02): t.add(box(0.065, 0.33, 0.045, 0.006), dkalloy, x=sx * (H - 0.022), y=D - 0.01, z=z)
        for z in (F - 0.10, B + 0.10): t.add(box(0.014, 0.05, 0.10, 0.004), chrome(0.3), x=sx * (H + 0.010), y=D + 0.222, z=z).add(rod((sx * (H + 0.02), D + 0.235, z + 0.05), (sx * (H + 0.02), D + 0.235, z - 0.04), 0.006, 5), chrome(0.3), d=0.6)
        # steel somebody cut and welded along the outside, no two bits the same
        for z0, z1, y0, y1, tilt in (((-0.76, -1.42, 0.09, 0.50, 1.5), (-1.45, -2.02, 0.06, 0.44, -1.2)) if sx < 0 else ((-0.80, -1.60, 0.07, 0.46, -1.0), (-1.63, -2.10, 0.10, 0.53, 1.8))):
            w, h = z0 - z1, y1 - y0; t.add(box(w, h, 0.009, 0.0025), plate_steel, x=sx * (H + 0.024), y=D + y0, z=(z0 + z1) / 2, yaw=90 * sx, roll=tilt, d=1.1)
            for zz in (z0 - 0.02, z1 + 0.02): t.add(bead([(sx * (H + 0.014), D + y0 + 0.03, zz + 0.022 * (1 if zz > (z0 + z1) / 2 else -1)), (sx * (H + 0.014), D + 0.29, zz + 0.022 * (1 if zz > (z0 + z1) / 2 else -1))], 0.008), weld, d=0.6)
        t.add(box(0.31, 0.38, 0.014, 0.004), rubber(0x1a1918), x=sx * 0.80, y=0.36, z=-2.17, d=0.6)
        t.add(skin([[(sx * 0.80 + u, 0.42 + 0.545 * math.sin(q), -1.58 - 0.545 * math.cos(q)) for u in (-0.16, 0.16)] for q in np.linspace(math.radians(28), math.radians(152), 9)], (0, 1, 0), 0.01, back=True), dkalloy, d=0.6)
    prof = [(0, 0.0), (0.012, 0.012), (0.012, 0.13), (0.0, 0.145), (0.0, 0.265), (0.014, 0.28), (0.014, 0.30), (-0.028, 0.30)]
    t.add(skin([[(x, D + y, B + 0.012 - o) for o, y in prof] for x in (-H + 0.05, 0, H - 0.05)], (0, 0.1, -1), crease=20), alloy).add(skin([[(x, D + y, B + 0.042) for y in (0, 0.30)] for x in (-H + 0.05, H - 0.05)], (0, 0, 1)), alloy, d=0.8)
    t.add(box(1.90, 0.13, 0.08, 0.008), under_, y=0.83, z=B + 0.07)
    for sx in (-1, 1): t.add(box(0.27, 0.165, 0.055, 0.010), blk, x=sx * 0.78, y=0.858, z=B + 0.034)
    p, f = plate('814 KTR', 0.30, 0.15); t.add(p, f, y=0.90, z=B + 0.024, yaw=180, d=1.4)
    # the headboard: pipe and mesh, its foot sheeted
    z = F - 0.03; t.add(tube(curve([(-0.95, D, z), (-0.95, 1.98, z), (-0.90, 2.08, z), (0.90, 2.08, z), (0.95, 1.98, z), (0.95, D, z)], 22), 0.028, 8), dkalloy).add(box(1.86, 0.32, 0.012, 0.003), alloy, y=D, z=z).add(rod((-0.95, 1.74, z), (0.95, 1.74, z), 0.016, 6), dkalloy)
    for x in np.linspace(-0.80, 0.80, 9): t.add(rod((x, D + 0.3, z), (x, 2.07, z), 0.0075, 5), dkalloy, d=0.5)
    # the post: a base plate on the deck, a pipe, four gussets, all of it welded
    P = -1.62; t.add(lathe([(0, 0.014), (0.36, 0.014), (0.36, 0), (0, 0)][::-1], 18), plate_steel, y=D, z=P).add(drum(0.080, 0.90, 16, 0.004), left_out(metal(0x34332f, rust=0.35, wear=0.5), mud=0.2, top=1.3), y=D + 0.012, z=P).add(drum(0.135, 0.070, 18, 0.010), gunm, y=2.01, z=P)
    for k in range(8): a = k * math.pi / 4 + 0.2; t.add(drum(0.018, 0.018, 6, 0.003), chrome(0.4), x=0.31 * math.cos(a), y=D + 0.014, z=P + 0.31 * math.sin(a), d=0.7)
    for k in range(4):
        a = 45 + 90 * k; G = Thing().add(cut([(0.07, 0), (0.30, 0), (0.30, 0.04), (0.10, 0.36), (0.07, 0.36)], 0.012, 0.002), plate_steel).add(bead([(0.081, 0.02, 0.010), (0.081, 0.35, 0.010)], 0.007), weld, d=0.6); t.put(G, 0, D + 0.013, P, yaw=a)
    # sandbags round the gunner's feet, one that's split
    sack = lambda c: left_out(cloth(c, 'plain', nap=0.25), mud=0.25, top=1.4, dust=0.35)
    rows = [(sx * 0.79, z, 0.0, 90 + 4 * sx * (i % 2 - 0.5) * 2) for sx in (-1, 1) for i, z in enumerate((-1.18, -1.62, -2.06))] + [(sx * 0.80, z, 0.135, 90 - 5 * sx) for sx in (-1, 1) for z in (-1.42, -1.86)] + [(-0.46, -2.47, 0, 3), (0.0, -2.48, 0, -4), (0.46, -2.47, 0, 2)]
    for i, (x, zz, y, a) in enumerate(rows): t.add(pillow(0.47, 0.155, 0.27, 0.55, 12, 5), sack((0x5e543e, 0x564c38, 0x655a42)[i % 3]), x=x, y=D + y - 0.004, z=zz, yaw=a, d=0.85).add(pillow(0.06, 0.04, 0.14, 0.5, 6, 3), sack(0x5e543e), x=x + 0.235 * math.cos(math.radians(a)), y=D + y + 0.05, z=zz - 0.235 * math.sin(math.radians(a)), yaw=a, d=0.5)
    # two jerry cans in a rack, boxes of belts, a coil of rope, brass rolling about
    for x, c in ((0.72, 0x4a1a12), (0.50, 0x363d28)):
        J = Thing(); jc = painted(c, under=0x3a2c20, chips=0.6); J.add(cut([(-0.17, 0), (0.17, 0), (0.17, 0.40), (0.10, 0.46), (-0.17, 0.46)], 0.155, 0.018).placed(yaw=90), jc); [J.add(rod((dx, 0.485, -0.10), (dx, 0.485, 0.07), 0.009, 5), jc, d=0.6) for dx in (-0.045, 0, 0.045)]; J.add(drum(0.028, 0.03, 9, 0.004), blk, y=0.455, z=0.12); t.put(J, x, D, F - 0.24, yaw=2)
    t.add(box(0.52, 0.035, 0.012, 0.003), dkalloy, x=0.61, y=D + 0.26, z=F - 0.425).add(box(0.52, 0.035, 0.012, 0.003), dkalloy, x=0.61, y=D + 0.08, z=F - 0.425)
    can = painted(0x363d28, under=0x2a2620, chips=0.6); lab = Sign(300, 120, 0x363d28); lab.text('100 CTG', 150, 40, 40, 0xa8a072, 'narrow').text('LINKED', 150, 84, 40, 0xa8a072, 'narrow')
    for x, zz, y, a in ((-0.70, F - 0.22, 0, 3), (-0.52, F - 0.23, 0, -4), (-0.61, F - 0.22, 0.19, 88), (-0.34, F - 0.22, 0, 6)): t.put(Thing().add(box(0.15, 0.18, 0.28, 0.006), can).add(box(0.158, 0.03, 0.288, 0.005), can, y=0.165).add(tube([(0, 0.196, -0.06), (0, 0.214, -0.05), (0, 0.214, 0.05), (0, 0.196, 0.06)], 0.005, 4), can, d=0.5).add(panel(0.24, 0.10).placed(yaw=90), lambda T: at(arr(lab.im), T.q[:, 2] / -0.24 + 0.5, 0.5 - T.q[:, 1] / 0.10), x=0.0755, y=0.09, d=1.2), x, D, zz + y * 0, yaw=a) if y == 0 else t.put(Thing().add(box(0.15, 0.18, 0.28, 0.006), can).add(box(0.158, 0.03, 0.288, 0.005), can, y=0.165), x, D + 0.196, zz, yaw=a)
    for k in range(3): a = np.linspace(0, 2 * math.pi, 17)[:-1]; t.add(tube([(0.02 + (0.15 - 0.012 * k) * math.cos(q), D + 0.018 + 0.026 * k, F - 0.24 + (0.15 - 0.012 * k) * math.sin(q)) for q in a], 0.015, 6, closed=True), lambda T: rgb(0x6a5a3a) * (0.6 + 0.5 * np.abs(np.sin(T.q.sum(1) * 220)))[:, None], d=0.7)
    g = np.random.default_rng(11); br = metal(0x7a5e26, rust=0.05, wear=0.3)
    for k in range(26): x, zz = g.uniform(-0.5, 0.5), g.uniform(-2.28, -1.15); (t.add(drum(0.008, 0.085, 6, 0).placed(pitch=90), br, x=x, y=D + 0.008, z=zz, yaw=g.uniform(0, 360), d=0.6) if math.hypot(x, zz - P) > 0.38 else None)

def cabin(t):
    """What's seen through its windows."""
    s = S; y0 = 0.68; c = 0x4a3426; carpet = rubber(0x171512); t.add(flat(-0.86, 0.86, -0.55, 0.76, y0), carpet, d=0.5).add(skin([[(x, y, 0.76) for y in (y0, 1.30)] for x in (-0.86, 0.86)], (0, 0, -1)), carpet, d=0.3)
    for sx in (-1, 1): t.put(seat(0.52, c, pleat=0.075, back=0.60, heads=(0,), lean=9), sx * 0.42, y0 + 0.04, -0.14); both(t, skin([[(0.868, y, z) for y in (0.66, 1.325)] for z in (-0.46, 0.76)], (-1, 0, 0)), vinyl(0x3e3a35), d=0.5) if sx > 0 else None
    t.put(dashboard(Car(driver=-0.42), 0.80, 0x232019), 0, 0.99, 0.46).add(rod((0.02, y0, 0.30), (0.05, y0 + 0.42, 0.22), 0.010, 5), bare()).add(ball(0.027, 8), black_, x=0.05, y=y0 + 0.40, z=0.22)

def wheel_():
    t = Thing(); r, rim, w = 0.41, 0.215, 0.27; h = w / 2; st = left_out(painted(0x32322e, under=0x4a3222, chips=0.8), mud=0.0); t.put(tyre(r, w, rim, blocks=16, tall=0.022, seg=26, rows=3))
    def mudded(p): return lambda T: lerp(p(T), rgb(0x4a3a2a) * (0.7 + 0.5 * noise(T.q, 60))[:, None], 0.75 * step(0.0, 0.5, fbm(T.q + 3, 9)))
    prof = [(rim * 1.03, h * 0.72), (rim * 1.05, h * 0.90), (rim * 0.94, h * 0.90), (rim * 0.86, h * 0.35), (rim * 0.70, h * 0.22), (rim * 0.56, h * 0.42), (rim * 0.38, h * 0.46), (rim * 0.34, h * 0.86), (0.045, h * 0.90), (0.040, h * 1.02), (0, h * 1.03)]
    def face(T): a = np.arctan2(T.q[:, 0], T.q[:, 2]); rr = np.hypot(T.q[:, 0], T.q[:, 2]) / rim; hole = (np.abs(np.mod(a * 6 / (2 * math.pi), 1) - 0.5) < 0.20) & (np.abs(rr - 0.76) < 0.085); return np.where(hole[:, None], 0.02, st(T))
    for p in t.parts: p.paint = mudded(p.paint)
    t.add(turned(lathe(prof, 22, 40)), mudded(face), d=1.3).add(turned(lathe([(0, -h * 0.5), (rim, -h * 0.6), (rim, -h * 0.72)], 10)), black_, d=0.2)
    for k in range(6): a = k * math.pi / 3 + 0.4; t.add(turned(drum(0.013, 0.022, 6, 0.002)).placed(h * 0.44, 0.098 * math.cos(a), 0.098 * math.sin(a)), chrome(0.5), d=0.7)
    return t

# ---- the gun, in the ute's own frame: its muzzle to -z ----
def mount():
    """On the post's head: a yoke, a shield of two odd plates, the can and its belt."""
    t = Thing(); t.add(drum(0.125, 0.050, 18, 0.008), gunm).add(drum(0.090, 0.050, 16, 0.006), gund, y=0.045)
    for sx in (-1, 1): t.add(cut([(-0.10, 0), (0.10, 0), (0.075, 0.16), (0.045, 0.285), (-0.045, 0.285), (-0.075, 0.16)], 0.018, 0.004).placed(yaw=90), gunm, x=sx * 0.128, y=0.055).add(drum(0.034, 0.022, 12, 0.004).placed(roll=90), gund, x=sx * 0.128 + (0.032 if sx > 0 else -0.010), y=0.24); bolt(t, sx * 0.150, 0.24, 0, yaw=90 * sx, r=0.018)
    t.add(box(0.27, 0.022, 0.19, 0.004), gunm, y=0.052); z = -0.42
    for x0, x1, y0, y1, k in ((-0.47, -0.075, -0.05, 0.345, 0), (0.075, 0.45, -0.07, 0.315, 1)): t.add(cut([(x0, y0), (x1, y0), (x1, y0 + 0.21), (x1 + (0.0), y1), (x0 + 0.03 * (1 - k), y1), (x0, y1 - 0.05)], 0.011, 0.003), plate_steel, z=z, d=1.2)
    t.add(cut([(-0.085, -0.055), (0.085, -0.055), (0.085, 0.135), (-0.085, 0.135)], 0.011, 0.003), plate_steel, z=z - 0.010, d=1.2)
    for sx, h, yaw in ((-1, 0.36, 28), (1, 0.32, 33)): W = Thing().add(box(0.30, h, 0.010, 0.003).placed(x=sx * 0.155), plate_steel, d=1.2).add(bead([(0.0, 0.02, 0.009), (0.0, h - 0.02, 0.009)], 0.009), weld, d=0.7).add(bead([(0.0, 0.02, -0.009), (0.0, h - 0.02, -0.009)], 0.009), weld, d=0.7); t.put(W, sx * (0.468 if sx < 0 else 0.452), -0.045, z, yaw=-sx * yaw * -1)
    for x, y in ((-0.40, 0.02), (-0.40, 0.28), (-0.14, 0.01), (0.14, 0.0), (0.38, -0.01), (0.38, 0.25)): t.add(drum(0.014, 0.012, 6, 0.003).placed(pitch=-90), chrome(0.5), x=x, y=y, z=z - 0.006, d=0.6).add(drum(0.014, 0.012, 6, 0.003).placed(pitch=90), chrome(0.5), x=x, y=y, z=z + 0.006, d=0.6)
    for sx in (-1, 1): t.add(tube([(sx * 0.30, 0.10, z + 0.008), (sx * 0.24, 0.085, -0.22), (sx * 0.135, 0.075, -0.04)], 0.013, 6), gunm)  # its stays
    # the can, on a shelf; the belt goes up over its lip and into the gun's left side
    can = painted(0x363d28, under=0x2a2620, chips=0.6); t.add(box(0.19, 0.010, 0.33, 0.002), gunm, x=-0.285, y=0.030, z=0.02).add(box(0.15, 0.010, 0.03, 0.002), gunm, x=-0.19, y=0.030, z=0.0)
    for x0, z0, w, d in ((-0.365, 0.02, 0.006, 0.30), (-0.215, 0.02, 0.006, 0.30), (-0.29, 0.167, 0.15, 0.006), (-0.29, -0.127, 0.15, 0.006)): t.add(box(w, 0.175, d, 0), can, x=x0, y=0.040, z=z0)
    t.add(box(0.15, 0.09, 0.29, 0), dark(0x0d0b06), x=-0.29, y=0.04, z=0.02, d=0.5).add(box(0.012, 0.155, 0.30, 0.003), can, x=-0.385, y=0.075, z=0.02, roll=8)
    path = np.array(curve([(-0.30, 0.13, 0.02), (-0.275, 0.215, 0.01), (-0.225, 0.262, 0.0), (-0.165, 0.262, -0.01), (-0.105, 0.248, -0.02)], 13)); br, cu = metal(0x6e5422, wear=0.4), metal(0x62361e, wear=0.3)
    for p in path: q = Thing().add(rod((0, 0, 0.055), (0, 0, -0.028), 0.0088, 7), br, d=0.9).add(rod((0, 0, -0.028), (0, 0, -0.040), 0.0075, 6, 0.0055), br, d=0.7).add(rod((0, 0, -0.040), (0, 0, -0.072), 0.0055, 6, 0.0008), cu, d=0.7).add(box(0.020, 0.014, 0.018, 0.002), gund, y=-0.007, z=0.012, d=0.5); t.put(q, *p)
    return t

def gun():
    t = Thing(); t.add(box(0.125, 0.165, 0.66, 0.005), gunm, y=-0.085, z=0.035, d=1.3).add(box(0.118, 0.036, 0.40, 0.012), gund, y=0.080, z=-0.055, d=1.2).add(box(0.095, 0.020, 0.24, 0.008), gunm, y=0.112, z=-0.09)
    t.add(box(0.030, 0.022, 0.05, 0.004), gunm, y=0.112, z=0.145)  # the cover's catch
    for sx in (-1, 1):
        for z, y in ((0.30, 0.05), (0.30, -0.05), (0.20, -0.06), (0.05, -0.06), (-0.12, -0.06), (-0.24, 0.045), (-0.24, -0.055)): t.add(ball(0.0075, 6, 0.6).placed(roll=-90 * sx), gunm, x=sx * 0.0625, y=y, z=z, d=0.4)
        t.add(box(0.008, 0.065, 0.42, 0.002), gunm, x=sx * 0.066, y=-0.02, z=0.02)
        # the grips: wood on a steel bow
        t.add(tube(curve([(sx * 0.045, 0.075, 0.355), (sx * 0.11, 0.100, 0.44), (sx * 0.150, 0.098, 0.488), (sx * 0.150, 0.0, 0.492), (sx * 0.150, -0.088, 0.488), (sx * 0.11, -0.090, 0.44), (sx * 0.045, -0.065, 0.355)], 17), 0.0085, 6), gunm, d=0.8)
        t.add(lathe([(0.0, -0.066), (0.022, -0.066), (0.0265, -0.045), (0.0245, -0.005), (0.0275, 0.035), (0.0225, 0.070), (0.0, 0.070)], 12), wood(0x3a2414, along=1, scuff=0.4), x=sx * 0.150, y=0.0, z=0.491, d=1.3)
    t.add(box(0.105, 0.145, 0.022, 0.004), gunm, y=-0.072, z=0.362).add(box(0.050, 0.022, 0.016, 0.004), gund, x=-0.022, y=0.012, z=0.402).add(box(0.050, 0.022, 0.016, 0.004), gund, x=0.022, y=0.012, z=0.402).add(rod((0, 0.02, 0.37), (0, 0.02, 0.405), 0.009, 6), gunm)
    t.add(box(0.018, 0.026, 0.09, 0.004), gund, x=0.076, y=-0.035, z=0.10).add(rod((0.078, -0.022, 0.13), (0.125, -0.022, 0.13), 0.010, 8), gunm)  # the handle that cocks it
    t.add(box(0.012, 0.055, 0.07, 0.003), gund, x=-0.0625, y=0.028, z=-0.02).add(box(0.055, 0.010, 0.10, 0.002), gunm, x=-0.088, y=0.000, z=-0.02).add(box(0.006, 0.05, 0.085, 0.001), dark(0x060606), x=0.0655, y=-0.055, z=-0.05, d=0.6)
    t.add(box(0.045, 0.012, 0.06, 0.003), gunm, y=0.098, z=0.235).add(box(0.034, 0.060, 0.005, 0.001), gunm, y=0.108, z=0.235).add(box(0.010, 0.030, 0.007, 0), dark(0x030303), y=0.128, z=0.235, d=0.5)  # the back sight, up
    t.add(lathe([(0.0, -0.05), (0.062, -0.05), (0.062, 0.035), (0.052, 0.05), (0, 0.05)], 16).placed(pitch=-90), gunm, z=-0.335)
    return t.add(rod((-0.14, 0, 0), (0.14, 0, 0), 0.020, 10), gund)

def barrel():
    t = Thing(); steel = metal(0x2a2b2d, wear=0.5); r = 0.0455
    def jacket(T): a = np.arctan2(T.q[:, 0], T.q[:, 2]); k = np.floor(T.q[:, 1] / 0.042); on = (np.hypot(np.mod(a / (2 * math.pi) * 6 + 0.5 * np.mod(k, 2), 1) - 0.5, (np.mod(T.q[:, 1] / 0.042, 1) - 0.5) * 0.9) < 0.27) & (T.q[:, 1] > 0.02) & (T.q[:, 1] < 0.36); return np.where(on[:, None], 0.012, steel(T))
    t.add(lathe([(0.030, 0.0), (r, 0.0), (r, 0.385), (0.038, 0.40), (0.028, 0.40)], 18).placed(pitch=-90), jacket, z=-0.375, d=1.5)
    t.add(lathe([(0.0265, 0.0), (0.0265, 0.30), (0.0225, 0.62), (0.0215, 0.80), (0.0, 0.80)], 14).placed(pitch=-90), steel, z=-0.72, d=1.2).add(lathe([(0.0215, 0.0), (0.030, 0.012), (0.033, 0.075), (0.036, 0.115), (0.024, 0.115), (0.016, 0.03), (0, 0.03)], 14).placed(pitch=-90), steel, z=-1.505, d=1.3)
    t.add(box(0.010, 0.048, 0.012, 0.002), steel, y=0.028, z=-0.755)  # the front sight, and the handle it's carried by
    return t.add(tube(curve([(0.0, 0.045, -0.50), (0.0, 0.098, -0.50), (0.0, 0.108, -0.53), (0.0, 0.108, -0.62), (0.0, 0.098, -0.65), (0.0, 0.045, -0.65)], 12), 0.0075, 6), steel).add(rod((0, 0.108, -0.535), (0, 0.108, -0.615), 0.0145, 9), wood(0x3a2414, along=2), d=1.2)

def make(out=None):
    YAW, PITCH = (0, 2.08, 1.62), (0, 2.32, 1.62); moved = {'wheel': (8, 0.41, 0), 'mount': YAW, 'gun': PITCH, 'barrel': PITCH}
    q = Vehicle('ute', 2048, 2.0, 5.3, 2.4, moved, ghosts=['wheel', 'mount', 'gun', 'barrel', 'glass'], eyes=[(0, 2.7, 2.45), (0.5, 2.6, 2.3), (0.42, 1.6, 0.1)], info={'cull': False})
    t, gl, cb = Thing(), Thing(), Thing(); shell(t, gl); tray(t); cabin(cb)
    q.add(t, yaw=180); q.add(gl, yaw=180, group='glass'); q.add(cb, yaw=180, group='cab'); q.add(wheel_(), *moved['wheel'], group='wheel'); q.add(mount(), *YAW, group='mount'); q.add(gun(), *PITCH, group='gun'); q.add(barrel(), *PITCH, group='barrel')
    whole(q); q.bake(out)
def whole(q):  # (its colours are its own: nothing's left for the game to paint)
    for it in q.items:
        for p in (it[0].parts if hasattr(it[0], 'parts') else [it[0]]): p.mask = (1, 1, 1)
if __name__ == '__main__': make(next((a for a in sys.argv[1:] if '/' in a), None))
