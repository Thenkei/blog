"""Trail plate model: terrain, camera, far range and the route drawn on screen.

Authoring tool, outside the build. See export_plate.py for how to run it.

Ported from the designer's generator (work/gen/mtn.py of the Instrument comp)
with two changes: the design aids that needed Pillow are gone, and the height
fields and the crest run further left, so the plate can be framed wider than
the comp (down to scene x = -950) without an edge. Everything right of scene
x = -260 is the comp's drawing, unchanged.

World: x = across, y = depth (away from the viewer), z = up; 1 unit = 2.5 m.
Scene: 1440 x 836 CSS px (the export shifts it up by 70 px to 1440 x 726).
"""
import math
import numpy as np
from contourpy import contour_generator
from terrain import Camera, Field, densify, rdp, smooth_noise, split_runs, visible_mask

W, H = 1440, 836
# Exported geometry spans these scene x bounds.
X_LEFT, X_RIGHT = -950, W + 260

# ------------------------------------------------------------------ terrain
# The first three crest points extend the comp's crest (which starts at
# x = -1900) to the left; they are far below the visible summits and do not
# change the height field right of x = -1500.
CREST = [(-5600, 1810, 250), (-4300, 1795, 290), (-3000, 1780, 240),
         (-1900, 1770, 230), (-1000, 1745, 205), (-300, 1730, 236), (300, 1715, 300), (760, 1700, 410),
         (1040, 1690, 545), (1210, 1680, 690), (1300, 1676, 740), (1400, 1670, 820), (1470, 1676, 752),
         (1560, 1684, 640), (1680, 1694, 520), (1790, 1700, 470), (1900, 1694, 520), (2010, 1684, 660),
         (2100, 1676, 720), (2200, 1670, 790), (2330, 1680, 720), (2600, 1710, 680), (3300, 1770, 600)]
SPURS = [
    # S1 south spur (runs towards the viewer)
    [(1400, 1670, 820), (1352, 1420, 640), (1275, 1130, 455), (1180, 830, 290), (1075, 520, 150), (1010, 280, 60)],
    # S1 south-west spur
    [(1210, 1680, 690), (1010, 1470, 500), (790, 1230, 360), (545, 930, 232), (385, 650, 120)],
    # S2 south spur
    [(2200, 1670, 790), (2165, 1370, 590), (2095, 1070, 410), (2015, 770, 262), (1965, 470, 135), (1945, 270, 60)],
    # left shoulder spurs
    [(300, 1715, 300), (170, 1420, 214), (40, 1130, 136), (-60, 860, 74)],
    [(-1000, 1745, 205), (-1080, 1400, 144), (-1150, 1100, 86)],
    [(2600, 1710, 680), (2640, 1380, 500), (2700, 1050, 340), (2760, 750, 190)],
    # the two arms that close the combe under the pass
    [(1470, 1676, 752), (1545, 1470, 560), (1590, 1270, 420), (1600, 1060, 300), (1580, 840, 190)],
    [(2100, 1676, 720), (2010, 1490, 560), (1960, 1300, 430), (1930, 1100, 320)],
    # a low knoll on the left shoulder
    [(760, 1700, 440), (700, 1500, 330), (640, 1300, 250)],
    # added for the wide framing: a low spur under the extended crest
    [(-3000, 1780, 240), (-3150, 1420, 150), (-3250, 1080, 80)],
]
SEGS = []
for line, s in [(CREST, 0.80)] + [(sp, 0.70) for sp in SPURS[:6]] + [(sp, 0.62) for sp in SPURS[6:9]] + [(sp, 0.70) for sp in SPURS[9:]]:
    for a, b in zip(line[:-1], line[1:]):
        SEGS.append((np.array(a, float), np.array(b, float), s))
n1 = smooth_noise(11, 26, 320, 900)
n2 = smooth_noise(12, 24, 130, 300)
n3 = smooth_noise(14, 18, 380, 700)
GAMMA, D0, T = 0.86, 300.0, 24.0


def height(X, Y):
    cands = []
    cmax = np.full(np.shape(X), -1e9)
    for a, b, s in SEGS:
        ab = b[:2] - a[:2]
        t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1]) / (ab @ ab), 0, 1)
        d = np.hypot(X - (a[0] + t * ab[0]), Y - (a[1] + t * ab[1]))
        c = a[2] + t * (b[2] - a[2]) - s * D0 * (d / D0) ** GAMMA
        cands.append(c)
        cmax = np.maximum(cmax, c)
    acc = np.zeros(np.shape(X))
    for c in cands:
        acc += np.exp((c - cmax) / T)
    z = cmax + T * np.log(acc)
    floor = 26 + 8 * n1(X * 0.6, Y * 0.6)
    Tf = 16.0
    z = floor + Tf * np.logaddexp(0, (z - floor) / Tf)
    amp = np.clip((z - 34) / 170, 0, 1)
    return z + (14 * n1(X, Y) + 5 * n2(X, Y) + 22 * n3(X, Y)) * amp


def blur(Z, sigma_cells):
    r = int(3 * sigma_cells)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma_cells) ** 2)
    k /= k.sum()
    Zp = np.pad(Z, ((r, r), (r, r)), mode='edge')
    Zp = np.apply_along_axis(lambda v: np.convolve(v, k, mode='valid'), 0, Zp)
    Zp = np.apply_along_axis(lambda v: np.convolve(v, k, mode='valid'), 1, Zp)
    return Zp


STEP = 6
_field = None


def get_field():
    global _field
    if _field is None:
        f = Field(height, -6000, 3700, -700, 2250, STEP)
        f.Z = blur(f.Z, 2.2)
        _field = f
    return _field


CAM = dict(pos=(700, -3200, 1500), target=(1050, 1250, 330), focal=2100, center=(960, 452))


def catmull(points, n_per=24):
    P = np.array(points, float)
    P = np.vstack([P[0] - (P[1] - P[0]), P, P[-1] + (P[-1] - P[-2])])
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n_per):
            t = k / n_per
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2])
    return np.array(out)


# ------------------------------------------------------------------ perspective view
def contour_runs(field, cam, levels, max_seg=7.0, n_steps=120, tol=0.35, min_len=6):
    """Visible contour polylines in screen space: list of (level, pts(n,2), mean depth)."""
    cg = contour_generator(x=field.xs, y=field.ys, z=field.Z, name='serial')
    out = []
    for lv in levels:
        for poly in cg.lines(float(lv)):
            if len(poly) < min_len:
                continue
            P = np.column_stack([poly, np.full(len(poly), float(lv))])
            P = densify(P, max_seg)
            vis = visible_mask(field, cam, P, n_steps=n_steps)
            for run in split_runs(P, vis):
                sx, sy, dep = cam.project(run)
                pts = np.column_stack([sx, sy])
                inb = (sx > X_LEFT) & (sx < X_RIGHT) & (sy > -200) & (sy < H + 260) & (dep > 100)
                for seg in split_runs(pts, inb):
                    seg = rdp(seg, tol)
                    if len(seg) > 1 and np.hypot(*(seg.max(0) - seg.min(0))) > 3:
                        out.append((float(lv), seg, float(dep.mean())))
    return out


def silhouette(field, cam, x_min=X_LEFT, x_max=X_RIGHT, zmin=38.0):
    """Upper envelope of the projected terrain (floating horizon over grid rows)."""
    cols = np.arange(x_min, x_max + 1).astype(float)
    env = np.full(len(cols), 1e9)
    for j in range(len(field.ys)):
        zrow = field.Z[j]
        P = np.column_stack([field.xs, np.full(len(field.xs), field.ys[j]), zrow])
        sx, sy, dep = cam.project(P)
        if dep.min() < 100:
            continue
        sy = np.where(zrow > zmin, sy, 1e9)
        order = np.argsort(sx)
        yy = np.interp(cols, sx[order], sy[order], left=1e9, right=1e9)
        env = np.minimum(env, yy)
    return np.column_stack([cols, env])


def unproject(field, cam, sx, sy, t0=600.0, t1=9000.0, n=900):
    """First intersection of the camera ray through screen point with the terrain."""
    d = cam.f + ((sx - cam.cx) / cam.focal) * cam.r - ((sy - cam.cy) / cam.focal) * cam.u
    ts = np.linspace(t0, t1, n)
    P = cam.pos[None, :] + ts[:, None] * d[None, :]
    hz = field.sample(P[:, 0], P[:, 1])
    below = P[:, 2] <= hz
    idx = np.argmax(below)
    if not below.any() or idx == 0:
        return None
    a, b = ts[idx - 1], ts[idx]
    for _ in range(30):
        m = 0.5 * (a + b)
        p = cam.pos + m * d
        if p[2] <= float(field.sample(p[0], p[1])):
            b = m
        else:
            a = m
    return cam.pos + b * d


# ------------------------------------------------------------------ route drawn in screen space
# Each waypoint is placed on screen (scene px) and un-projected onto the terrain.
# ('xy', x, y[, tag])            fixed screen point
# ('z',  x, z, y_lo, y_hi[, tag]) at screen x, the visible point whose altitude is z (searched between y_lo and y_hi)
ROUTE_SPEC = [
    ('xy', 72, 745, 'start'), ('xy', 200, 741), ('xy', 340, 727), ('xy', 470, 708), ('xy', 566, 690), ('xy', 640, 668),
    ('z', 775, 110, 600, 650), ('z', 676, 150, 590, 630), ('z', 800, 185, 540, 600), ('z', 704, 220, 540, 580),
    ('z', 772, 254, 500, 535, 'cp'),
    ('z', 824, 262, 490, 530), ('z', 890, 274, 480, 530), ('z', 960, 292, 480, 530), ('z', 1041, 319, 490, 530, 'cp'),
    ('z', 1100, 330, 470, 510), ('z', 1170, 345, 460, 500), ('z', 1226, 358, 440, 480),
    ('z', 1300, 388, 410, 450), ('z', 1228, 424, 395, 430), ('z', 1318, 460, 360, 400), ('z', 1234, 496, 350, 390),
    ('z', 1300, 528, 310, 345), ('xy', 1252, 308, 'pass'),
]
ROUTE_N_PER = 22

_route_screen = None


def resolve_route():
    """ROUTE_SPEC -> list of (x, y, tag)."""
    global _route_screen
    if _route_screen is not None:
        return _route_screen
    f = get_field()
    cam = Camera(**CAM)
    out = []
    for item in ROUTE_SPEC:
        if item[0] == 'xy':
            out.append((float(item[1]), float(item[2]), item[3] if len(item) > 3 else None))
            continue
        _, x, zt, y_lo, y_hi = item[:5]
        tag = item[5] if len(item) > 5 else None
        ys = np.arange(y_hi, y_lo - 0.01, -0.5)
        zs = []
        for y in ys:
            p = unproject(f, cam, x, y)
            zs.append(p[2] if p is not None else np.nan)
        zs = np.array(zs)
        hit = None
        for i in range(len(ys) - 1):
            if not np.isnan(zs[i]) and not np.isnan(zs[i + 1]) and (zs[i] - zt) * (zs[i + 1] - zt) <= 0 and abs(zs[i + 1] - zs[i]) < 30:
                t = (zt - zs[i]) / (zs[i + 1] - zs[i] + 1e-12)
                hit = ys[i] + t * (ys[i + 1] - ys[i])
                break
        if hit is None:
            raise SystemExit(f'no altitude {zt} at x={x} between {y_lo} and {y_hi}: z range {np.nanmin(zs):.0f}..{np.nanmax(zs):.0f}')
        out.append((float(x), float(hit), tag))
    _route_screen = out
    return out


def route_from_screen(n_per=ROUTE_N_PER):
    f = get_field()
    cam = Camera(**CAM)
    route_screen = resolve_route()
    pts = np.array([p[:2] for p in route_screen], float)
    dense = catmull(pts, n_per)
    world = []
    for sx, sy in dense:
        p = unproject(f, cam, sx, sy)
        world.append(p if p is not None else [np.nan] * 3)
    world = np.array(world)
    seg = np.linalg.norm(np.diff(world, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    marks = {}
    for i, p in enumerate(route_screen):
        if p[2]:
            marks.setdefault(p[2], []).append(i * n_per)
    return dense, world, s, marks


# ------------------------------------------------------------------ far range (its own plane)
# The first two and the last crest points extend the comp's far crest.
FAR_CREST = [(-11000, 4520, 640), (-8600, 4460, 900), (-6800, 4480, 720),
             (-5200, 4500, 560), (-4000, 4420, 700), (-3100, 4380, 980), (-2300, 4420, 820), (-1500, 4360, 1120),
             (-800, 4400, 900), (-100, 4350, 1010), (700, 4420, 840), (1500, 4380, 930), (2500, 4430, 800),
             (3600, 4380, 960), (4800, 4450, 820), (6200, 4500, 700)]
FAR_SPURS = [
    [(-3100, 4380, 980), (-3000, 3900, 640), (-2850, 3400, 360)],
    [(-1500, 4360, 1120), (-1620, 3900, 760), (-1700, 3400, 430), (-1740, 3000, 220)],
    [(-100, 4350, 1010), (-20, 3900, 680), (60, 3450, 400)],
    [(1500, 4380, 930), (1420, 3950, 640), (1380, 3500, 380)],
    [(3600, 4380, 960), (3700, 3900, 640), (3760, 3400, 360)],
    [(-8600, 4460, 900), (-8500, 3950, 600), (-8400, 3450, 340)],
]
FAR_SEGS = []
for line, sl in [(FAR_CREST, 0.72)] + [(sp, 0.62) for sp in FAR_SPURS]:
    for a_, b_ in zip(line[:-1], line[1:]):
        FAR_SEGS.append((np.array(a_, float), np.array(b_, float), sl))
f1 = smooth_noise(21, 22, 500, 1500)


def far_height(X, Y):
    cands = []
    cmax = np.full(np.shape(X), -1e9)
    for a_, b_, sl in FAR_SEGS:
        ab = b_[:2] - a_[:2]
        t = np.clip(((X - a_[0]) * ab[0] + (Y - a_[1]) * ab[1]) / (ab @ ab), 0, 1)
        d = np.hypot(X - (a_[0] + t * ab[0]), Y - (a_[1] + t * ab[1]))
        c = a_[2] + t * (b_[2] - a_[2]) - sl * 500.0 * (d / 500.0) ** 0.9
        cands.append(c)
        cmax = np.maximum(cmax, c)
    acc = np.zeros(np.shape(X))
    for c in cands:
        acc += np.exp((c - cmax) / 40.0)
    z = cmax + 40.0 * np.log(acc)
    z = 16.0 * np.logaddexp(0, z / 16.0)
    return z + 30 * f1(X, Y) * np.clip(z / 300, 0, 1)


_far = None


def get_far():
    global _far
    if _far is None:
        f = Field(far_height, -12000, 7000, 2600, 5000, 12)
        f.Z = blur(f.Z, 1.5)
        _far = f
    return _far


INTERVAL = 20
FAR_INTERVAL = 60
