"""Shared terrain + camera helpers for the trail plate.

Authoring tool, outside the build. See export_plate.py for how to run it.

World: x = across (left→right), y = depth (away from the viewer), z = up.
A "curtain" model: one skyline ridge, a face falling towards the viewer,
ribs and gullies down the fall line, plus low smooth noise.
"""
import math
import numpy as np

rng_seed = 7


def spline1d(xs, ys):
    """Monotone-ish cubic (Catmull-Rom) interpolation through (xs, ys)."""
    xs = np.asarray(xs, float)
    ys = np.asarray(ys, float)

    def f(x):
        x = np.asarray(x, float)
        i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
        x0, x1 = xs[i], xs[i + 1]
        t = np.clip((x - x0) / (x1 - x0), 0, 1)
        im = np.clip(i - 1, 0, len(xs) - 1)
        ip = np.clip(i + 2, 0, len(xs) - 1)
        p0, p1, p2, p3 = ys[im], ys[i], ys[i + 1], ys[ip]
        m1 = (p2 - p0) / np.maximum(xs[i + 1] - xs[im], 1e-9) * (x1 - x0)
        m2 = (p3 - p1) / np.maximum(xs[ip] - xs[i], 1e-9) * (x1 - x0)
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2

    return f


def smooth_noise(seed, n_waves, wl_min, wl_max):
    """Sum of random plane waves: smooth, organic, cheap to evaluate anywhere."""
    rng = np.random.default_rng(seed)
    ang = rng.uniform(0, 2 * math.pi, n_waves)
    wl = np.exp(rng.uniform(math.log(wl_min), math.log(wl_max), n_waves))
    ph = rng.uniform(0, 2 * math.pi, n_waves)
    amp = (wl / wl_max) ** 0.8
    amp = amp / np.sqrt((amp ** 2).sum() / 2)
    kx = np.cos(ang) * 2 * math.pi / wl
    ky = np.sin(ang) * 2 * math.pi / wl

    def f(x, y):
        out = np.zeros(np.broadcast(x, y).shape)
        for i in range(n_waves):
            out = out + amp[i] * np.sin(kx[i] * x + ky[i] * y + ph[i])
        return out

    return f


class Camera:
    def __init__(self, pos, target, focal, center):
        self.pos = np.asarray(pos, float)
        f = np.asarray(target, float) - self.pos
        self.f = f / np.linalg.norm(f)
        r = np.cross(self.f, [0, 0, 1.0])
        self.r = r / np.linalg.norm(r)
        self.u = np.cross(self.r, self.f)
        self.focal = focal
        self.cx, self.cy = center

    def project(self, P):
        d = np.asarray(P, float) - self.pos
        depth = d @ self.f
        sx = self.cx + self.focal * (d @ self.r) / depth
        sy = self.cy - self.focal * (d @ self.u) / depth
        return sx, sy, depth


class Field:
    """Height grid with bilinear sampling."""

    def __init__(self, func, x0, x1, y0, y1, step):
        self.xs = np.arange(x0, x1 + step, step)
        self.ys = np.arange(y0, y1 + step, step)
        self.step = step
        X, Y = np.meshgrid(self.xs, self.ys)
        self.Z = func(X, Y)
        self.x0, self.y0 = x0, y0

    def sample(self, x, y):
        fx = (np.asarray(x, float) - self.x0) / self.step
        fy = (np.asarray(y, float) - self.y0) / self.step
        nx, ny = len(self.xs), len(self.ys)
        outside = (fx < 0) | (fy < 0) | (fx > nx - 1) | (fy > ny - 1)
        fx = np.clip(fx, 0, nx - 1.001)
        fy = np.clip(fy, 0, ny - 1.001)
        ix = fx.astype(int)
        iy = fy.astype(int)
        tx = fx - ix
        ty = fy - iy
        Z = self.Z
        z = (Z[iy, ix] * (1 - tx) * (1 - ty) + Z[iy, ix + 1] * tx * (1 - ty)
             + Z[iy + 1, ix] * (1 - tx) * ty + Z[iy + 1, ix + 1] * tx * ty)
        return np.where(outside, -1e9, z)


def visible_mask(field, cam, P, n_steps=160, eps=1.2, max_dist=None):
    """True where the 3D points P (n,3) are not hidden by the terrain."""
    P = np.asarray(P, float)
    d = cam.pos - P
    dist = np.linalg.norm(d, axis=1)
    vis = np.ones(len(P), bool)
    # march from the point towards the camera, denser close to the point
    ts = np.linspace(0.004, 1.0, n_steps) ** 1.6
    for t in ts:
        Q = P + d * t
        hz = field.sample(Q[:, 0], Q[:, 1])
        vis &= ~(hz > Q[:, 2] + eps + 6.0 * t)
    return vis


def split_runs(points, mask):
    runs = []
    cur = []
    for p, m in zip(points, mask):
        if m:
            cur.append(p)
        else:
            if len(cur) > 1:
                runs.append(np.array(cur))
            cur = []
    if len(cur) > 1:
        runs.append(np.array(cur))
    return runs


def densify(pts, max_seg):
    out = [pts[0]]
    for a, b in zip(pts[:-1], pts[1:]):
        n = max(1, int(math.ceil(np.linalg.norm(b - a) / max_seg)))
        for k in range(1, n + 1):
            out.append(a + (b - a) * k / n)
    return np.array(out)


def rdp(points, eps):
    """Ramer–Douglas–Peucker on an (n,2) array, iterative."""
    n = len(points)
    if n < 3:
        return points
    keep = np.zeros(n, bool)
    keep[0] = keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        seg = points[b] - points[a]
        L = math.hypot(seg[0], seg[1])
        rel = points[a + 1:b] - points[a]
        if L < 1e-9:
            d = np.hypot(rel[:, 0], rel[:, 1])
        else:
            d = np.abs(seg[0] * rel[:, 1] - seg[1] * rel[:, 0]) / L
        i = int(np.argmax(d))
        if d[i] > eps:
            k = a + 1 + i
            keep[k] = True
            stack.append((a, k))
            stack.append((k, b))
    return points[keep]
