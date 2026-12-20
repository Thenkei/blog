"""Export the Trail plate (the Mountain home hero) as plain data: plate.json.

AUTHORING TOOL, OUTSIDE THE BUILD. Neither the app nor `npm run build` runs
this file; its output is committed. Re-run it only to change the drawing:

    cd scripts/mountain-plate
    python3 -m pip install -r requirements.txt   # numpy 2.5.5, contourpy 1.4.0
    python3 export_plate.py                       # Python 3.13.18
    node ../generate-mountain-scene.mjs

The second command writes plate.json next to this file (a few seconds). The
third turns it into the scene modules under src/shared/components/parallax/.
With the versions pinned in requirements.txt it writes the committed
plate.json byte for byte; other versions of numpy or contourpy may not.

Ported from the generator of the design comp (plate_mtn.py). Changes: the plate
spans scene x = -950 to 1700 (the comp: -260 to 1700) so wide and short
windows can be framed without an edge, and the route is exported as dense
samples with distance and altitude, so the app places the runner and the
readouts without reading the SVG.
"""
import json
import os
import numpy as np
import trail_model as model
from terrain import Camera, rdp

W, HS, DY = 1440, 726, -70.0        # scene box and vertical shift applied to the 836-high design
M = 2.5                             # metres per world unit  -> contour interval 20 u = 50 m
ALT_START = 1180.0
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plate.json')


def d_of(pts, close=False, prec=1):
    f = '%.' + str(prec) + 'f'
    out = []
    for i, (x, y) in enumerate(pts):
        xs = (f % x).rstrip('0').rstrip('.')
        ys = (f % y).rstrip('0').rstrip('.')
        out.append(('M' if i == 0 else 'L') + xs + ' ' + ys)
    return ''.join(out) + ('Z' if close else '')


def shift(pts):
    p = np.array(pts, float).copy()
    p[:, 1] += DY
    return p


def main():
    field = model.get_field()
    cam = Camera(**model.CAM)
    dense, world, s, marks = model.route_from_screen()
    z = world[:, 2]
    Z0 = ALT_START - M * z[0]
    alt = Z0 + M * z
    km = s * M / 1000.0
    dz = np.diff(alt)
    dplus = np.concatenate([[0], np.cumsum(np.where(dz > 0, dz, 0))])
    dminus = float(-dz[dz < 0].sum())

    # contour levels at round altitudes
    alts = np.arange(1150, 3300, 50)
    levels = (alts - Z0) / M
    runs = model.contour_runs(field, cam, levels, max_seg=7.0, n_steps=120, tol=0.3)
    reg, idx = [], []
    for lv, seg, dep in runs:
        a = int(round(Z0 + M * lv))
        seg = shift(seg)
        if seg[:, 1].min() > HS + 40:
            continue
        diag = float(np.hypot(*(seg.max(0) - seg.min(0))))
        if a <= 1300 and diag < 330:
            continue
        (idx if a % 250 == 0 else reg).append(d_of(seg))
    sil = model.silhouette(field, cam)
    ok = sil[:, 1] < 1e8
    silp = rdp(shift(sil[ok]), 0.3)
    fill = np.vstack([silp, [silp[-1, 0], HS + 60], [silp[0, 0], HS + 60]])

    # far range: silhouettes only, placed as a low band behind the left shoulder.
    # The comp measured its baseline over x = -260..1700; keep that baseline so
    # the visible ridges stay where the comp drew them.
    ff = model.get_far()
    x_far = (model.X_LEFT - 420) / 0.8 - 20
    fs = model.silhouette(ff, cam, x_min=int(x_far), zmin=60.0)
    fok = fs[:, 1] < 1e8
    far = fs[fok].copy()
    comp_range = (far[:, 0] >= -260) & (far[:, 0] <= W + 260)
    y_low = far[comp_range, 1].max()
    far1 = far.copy(); far1[:, 1] = 0.62 * (far[:, 1] - y_low) + 322.0
    far2 = far.copy(); far2[:, 0] = far[:, 0] * 0.8 + 420; far2[:, 1] = 0.36 * (far[:, 1] - y_low) + 331.0
    far1 = far1[(far1[:, 0] >= model.X_LEFT) & (far1[:, 0] <= model.X_RIGHT)]
    far2 = far2[(far2[:, 0] >= model.X_LEFT) & (far2[:, 0] <= model.X_RIGHT)]
    far1 = rdp(far1, 0.3); far2 = rdp(far2, 0.3)

    rs = shift(dense)
    n = len(rs)

    def pt(k, name):
        return dict(name=name, x=round(float(rs[k, 0]), 1), y=round(float(rs[k, 1]), 1), km=round(float(km[k]), 2),
                    alt=int(round(alt[k])), dplus=int(round(dplus[k])), frac=round(float(s[k] / s[-1]), 4))
    cps = [pt(k, 'CP%d' % (i + 1)) for i, k in enumerate(marks['cp'])]
    start = pt(0, 'Start')
    end = pt(n - 1, 'Pass')

    # spot heights: local maxima of the field in windows around the summits
    def spot(x0, x1, y0, y1):
        ix = (field.xs >= x0) & (field.xs <= x1)
        iy = (field.ys >= y0) & (field.ys <= y1)
        sub = field.Z[np.ix_(iy, ix)]
        j, i = np.unravel_index(np.argmax(sub), sub.shape)
        X = field.xs[ix][i]; Y = field.ys[iy][j]; Zv = sub[j, i]
        sx, sy, dep = cam.project(np.array([[X, Y, Zv]]))
        return dict(x=round(float(sx[0]), 1), y=round(float(sy[0] + DY), 1), alt=int(round(Z0 + M * Zv)))
    spots = [spot(1300, 1500, 1500, 1800), spot(2100, 2300, 1500, 1800), spot(200, 400, 1600, 1800), spot(700, 820, 1600, 1760)]

    # profile samples every ~60 m of path
    samp = np.linspace(0, s[-1], 220)
    prof = [[round(float(np.interp(v, s, km)), 3), round(float(np.interp(v, s, alt)), 1)] for v in samp]

    # the route itself: every dense sample with its distance and altitude
    route = [[round(float(rs[k, 0]), 2), round(float(rs[k, 1]), 2), round(float(km[k]), 4), round(float(alt[k]), 1)]
             for k in range(n)]

    out = dict(
        W=W, H=HS, x_left=model.X_LEFT, x_right=model.X_RIGHT, interval_m=50, index_m=250,
        contours=''.join(reg), index=''.join(idx), n_runs=len(runs),
        skyline=d_of(silp), fill=d_of(fill, close=True),
        far1=d_of(far1), far2=d_of(far2),
        far1_fill=d_of(np.vstack([far1, [far1[-1, 0], HS + 60], [far1[0, 0], HS + 60]]), close=True),
        far2_fill=d_of(np.vstack([far2, [far2[-1, 0], HS + 60], [far2[0, 0], HS + 60]]), close=True),
        skyline_points=[[round(float(x), 1), round(float(y), 1)] for x, y in rdp(silp, 1.5)],
        far1_points=[[round(float(x), 1), round(float(y), 1)] for x, y in rdp(far1, 1.5)],
        far2_points=[[round(float(x), 1), round(float(y), 1)] for x, y in rdp(far2, 1.5)],
        route=route, start=start, end=end, cps=cps, spots=spots,
        total_km=round(float(km[-1]), 2), dplus=int(round(dplus[-1])), dminus=int(round(dminus)),
        alt_min=int(round(alt.min())), alt_max=int(round(alt.max())), profile=prof,
    )
    with open(OUT, 'w') as fh:
        json.dump(out, fh, separators=(',', ':'))
    for k in ('contours', 'index', 'skyline', 'fill', 'far1', 'far2'):
        print(k, len(out[k]))
    print('route samples', len(route))
    print('start', start)
    for c in cps:
        print(c)
    print('end', end)
    print('spots', spots)
    print('total', out['total_km'], 'km  D+', out['dplus'], 'D-', out['dminus'], 'Z0', round(Z0, 1))


if __name__ == '__main__':
    main()
