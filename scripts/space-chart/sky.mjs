// Chart II: the sky around Taurus and Orion, a ringed planet engraved on the
// ecliptic and the ship's hyperbolic flyby. A port of the design comp's
// `sky.py` (numpy): the projection, the order in which things are traced and
// the number formatting are kept, so that `drawChart(...).comp` is the comp's
// own drawing, character for character (see generate-space-scene.mjs --comp).
//
// Stars, constellation figures and the Milky Way outline come from the open
// d3-celestial data set (Hipparcos positions, J2000; see THIRD_PARTY_NOTICES.md).
// The projection is stereographic, east to the left as on any sky atlas. The
// course is a true hyperbola with the planet at its focus; its tick marks are
// equal-time marks (they spread out near periapsis, as Kepler demands).
//
// Everything is returned as structured layers (class name and path data in
// chart units, 1360 by 780); paint comes from CSS classes.

import {
  argmin,
  arange,
  degrees,
  dist,
  linspace,
  num as f,
  pymod,
  radians,
  roundHalfEven,
  searchsorted,
} from "./numeric.mjs";

export const W = 1360;
export const H = 780;

// ------------------------------------------------------------------ projection
const K = 15.2; // px per degree at the chart centre
const RA0 = 70.8; // chart centre (degrees)
const DEC0 = 11.6;
const CX = 680.0;
const CY = 390.0;
const R = (K * 180.0) / Math.PI;
const EPS = radians(23.4393); // obliquity of the ecliptic

export function project(raDeg, decDeg) {
  const a = radians(raDeg - RA0);
  const d = radians(decDeg);
  const d0 = radians(DEC0);
  const cosc = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a);
  if (cosc < -0.995) {
    return null;
  }
  const kk = 2.0 / (1.0 + cosc);
  const x = kk * Math.cos(d) * Math.sin(a);
  const y = kk * (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a));
  return [CX - R * x, CY - R * y];
}

/** Ecliptic longitude and latitude to right ascension and declination. */
export function ecl(lonDeg, latDeg = 0.0) {
  const lam = radians(lonDeg);
  const bet = radians(latDeg);
  const dec = Math.asin(Math.sin(bet) * Math.cos(EPS) + Math.cos(bet) * Math.sin(EPS) * Math.sin(lam));
  const ra = Math.atan2(Math.sin(lam) * Math.cos(EPS) - Math.tan(bet) * Math.sin(EPS), Math.cos(lam));
  return [pymod(degrees(ra), 360), degrees(dec)];
}

export function inside(p, m = 0) {
  return p !== null && -m <= p[0] && p[0] <= W + m && -m <= p[1] && p[1] <= H + m;
}

const projectEcl = (lon, lat = 0.0) => {
  const [ra, dec] = ecl(lon, lat);
  return project(ra, dec);
};

export function starRadius(mag) {
  const table = [
    [-1.5, 5.4],
    [0.0, 4.4],
    [1.0, 3.6],
    [2.0, 2.8],
    [3.0, 2.1],
    [4.0, 1.5],
    [5.0, 1.0],
    [6.0, 0.6],
  ];
  for (let i = 0; i < table.length - 1; i += 1) {
    const [m0, r0] = table[i];
    const [m1, r1] = table[i + 1];
    if (mag <= m1) {
      const t = (mag - m0) / (m1 - m0);
      return r0 + (r1 - r0) * Math.max(t, 0);
    }
  }
  return 0.6;
}

// ------------------------------------------------------------------ polylines
/** Douglas-Peucker, as `geo.simplify` (numpy): the same choices, in the same order. */
export function simplify(pts, tol) {
  if (pts.length < 3) {
    return pts;
  }
  const n = pts.length;
  const closed = pts[0][0] === pts[n - 1][0] && pts[0][1] === pts[n - 1][1];
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  let stack = [[0, n - 1]];
  if (closed) {
    let m = 0;
    let best = -Infinity;
    for (let i = 0; i < n; i += 1) {
      const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]);
      if (d > best) {
        best = d;
        m = i;
      }
    }
    keep[m] = 1;
    stack = [
      [0, m],
      [m, n - 1],
    ];
  }
  while (stack.length > 0) {
    const [a, b] = stack.pop();
    if (b <= a + 1) {
      continue;
    }
    const segX = pts[b][0] - pts[a][0];
    const segY = pts[b][1] - pts[a][1];
    const L = Math.hypot(segX, segY);
    let m = 0;
    let best = -Infinity;
    for (let k = a + 1; k < b; k += 1) {
      const relX = pts[k][0] - pts[a][0];
      const relY = pts[k][1] - pts[a][1];
      const d = L === 0 ? Math.hypot(relX, relY) : Math.abs(relX * segY - relY * segX) / L;
      if (d > best) {
        best = d;
        m = k - (a + 1);
      }
    }
    if (best > tol) {
      const k = a + 1 + m;
      keep[k] = 1;
      stack.push([a, k]);
      stack.push([k, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

export function pathPoly(pts, close = false) {
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length; i += 1) {
    d += `L${f(pts[i][0])} ${f(pts[i][1])}`;
  }
  return d + (close ? "Z" : "");
}

/** Splits a polyline into the runs for which `isInside(point)` holds. */
export function clipRuns(pts, isInside) {
  const runs = [];
  let cur = [];
  for (const p of pts) {
    if (isInside(p)) {
      cur.push(p);
    } else {
      if (cur.length >= 2) runs.push(cur);
      cur = [];
    }
  }
  if (cur.length >= 2) runs.push(cur);
  return runs;
}

/** Even-odd point-in-polygon over a list of rings. */
export function parity(rings, pt) {
  const [x, y] = pt;
  let c = false;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 1) {
      const [x0, y0] = ring[i];
      const [x1, y1] = ring[(i + 1) % ring.length];
      if (y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0) {
        c = !c;
      }
    }
  }
  return c;
}

// ------------------------------------------------------------------ the chart
const range = (start, stop, step = 1) => {
  const out = [];
  for (let v = start; step > 0 ? v < stop : v > stop; v += step) out.push(v);
  return out;
};

/** Python's tuple ordering of the plotted stars: magnitude, then position, then id. */
function comparePlotted(a, b) {
  return (
    a.mag - b.mag ||
    a.p[0] - b.p[0] ||
    a.p[1] - b.p[1] ||
    (a.sid < b.sid ? -1 : a.sid > b.sid ? 1 : 0) ||
    a.ra - b.ra ||
    a.dec - b.dec
  );
}

/**
 * The planet sits exactly on the ecliptic, at the longitude whose point lands
 * nearest x = 1022 (the comp's `min(np.arange(30, 70, 0.01), key=...)`).
 */
function planetLongitude() {
  let best = null;
  let bestKey = Infinity;
  for (const L of arange(30, 70, 0.01)) {
    const key = Math.abs(projectEcl(L)[0] - 1022);
    if (key < bestKey) {
      bestKey = key;
      best = L;
    }
  }
  return best;
}

/**
 * Draws the chart from the catalogue ({ stars, names, lines, milkyWay }; see
 * catalogue.mjs). Returns the layers in painting order (each with its comp
 * path data `d` and its geometry: `runs` of points, `dots` or `circle`) and
 * the course data. The margins are the comp's unless widened (the site draws
 * the sky past the sheet's edges, so that the camera can frame any window).
 */
export function drawChart(catalogue, margins = {}) {
  const {
    stars: starMargin = 12,
    grid: gridMargin = 40,
    lines: lineMargin = 60,
    milkyWay: mwMargin = 20,
    course: courseMargin = 40,
  } = margins;
  const { stars, names, lines: clines, milkyWay } = catalogue;

  // ---------------------------------------------------------------- planet geometry (needed early: it hides stars)
  const lonP = planetLongitude();
  const PC = projectEcl(lonP);
  const PR = 150.0;
  const PHI = radians(-20); // rings rise to the right
  const SINB = 0.3; // ring opening
  const e1 = [Math.cos(PHI), Math.sin(PHI)];
  const e2 = [-Math.sin(PHI), Math.cos(PHI)]; // points down-right: the near side of the rings
  const axis = [-e2[0], -e2[1]]; // north pole direction on the page
  const COSB = Math.sqrt(1 - SINB * SINB);
  const sunRaw = [-0.78, -0.3, 0.55];
  const sunNorm = Math.sqrt(sunRaw[0] * sunRaw[0] + sunRaw[1] * sunRaw[1] + sunRaw[2] * sunRaw[2]);
  const sun = sunRaw.map((v) => v / sunNorm);

  const ringPt = (fac, th) => {
    const a = fac * PR;
    const b = fac * PR * SINB;
    return [
      PC[0] + a * Math.cos(th) * e1[0] + b * Math.sin(th) * e2[0],
      PC[1] + a * Math.cos(th) * e1[1] + b * Math.sin(th) * e2[1],
    ];
  };
  const inDisc = (p, pad = 0.0) => Math.hypot(p[0] - PC[0], p[1] - PC[1]) < PR + pad;
  const inRingZone = (p) => {
    const dx = p[0] - PC[0];
    const dy = p[1] - PC[1];
    const u = dx * e1[0] + dy * e1[1];
    const v = (dx * e2[0] + dy * e2[1]) / SINB;
    const rr = Math.hypot(u, v) / PR;
    return rr > 1.22 && rr < 2.3;
  };

  const layers = [];
  const add = (group, cls, d, extra = {}) => layers.push({ group, cls, d, ...extra });

  // ---------------------------------------------------------------- Milky Way
  const offBand = project(40.0, -2.0); // Cetus: certainly not in the Milky Way
  for (const feature of milkyWay) {
    const rings = [];
    for (const ring of feature.rings) {
      const pts = ring.map(([lon, lat]) => project(pymod(lon, 360), lat));
      if (pts.some((p) => p === null)) continue;
      rings.push(pts);
    }
    const flip = feature.flip ?? parity(rings, offBand);
    const d = [];
    const kept = [];
    for (const ringPts of rings) {
      if (!flip && !ringPts.some((p) => inside(p, mwMargin))) continue;
      const pts = simplify(ringPts, 1.5);
      if (pts.length >= 4) {
        kept.push(pts);
        d.push(
          "M" +
            pts
              .map(([x, y]) =>
                !inside([x, y], 60) ? `${roundHalfEven(x)} ${roundHalfEven(y)}` : `${f(x)} ${f(y)}`,
              )
              .join("L") +
            "Z",
        );
      }
    }
    if (flip) d.push("M-20000 -20000H20000V20000H-20000Z");
    if (d.length > 0) add("far", `s-mw l${feature.layer}`, d.join(""), { evenOdd: true, flip, rings: kept });
  }

  // ---------------------------------------------------------------- graticule
  const grid = [];
  const gridRuns = [];
  for (const ra of range(0, 360, 15)) {
    const pts = range(-50, 81, 2).map((dec) => project(ra, dec));
    for (const run of clipRuns(pts, (p) => inside(p, gridMargin))) {
      grid.push(pathPoly(run));
      gridRuns.push(run);
    }
  }
  for (const dec of range(-40, 81, 10)) {
    if (dec === 0) continue;
    const pts = range(0, 361, 2).map((ra) => project(ra, dec));
    for (const run of clipRuns(pts, (p) => inside(p, gridMargin))) {
      grid.push(pathPoly(run));
      gridRuns.push(run);
    }
  }
  add("far", "s-grid", grid.join(""), { runs: gridRuns });
  const eq = range(0, 361, 2).map((ra) => project(ra, 0));
  const eqRuns = clipRuns(eq, (p) => inside(p, gridMargin));
  add("far", "s-equator", eqRuns.map((r) => pathPoly(r)).join(""), { runs: eqRuns });

  // ecliptic with longitude ticks
  const eclRun = arange(10, 140.01, 1.0)
    .map((L) => projectEcl(L))
    .filter((p) => inside(p, gridMargin));
  const eclipticPath = pathPoly([...eclRun].reverse());
  add("far", "s-ecliptic", eclipticPath, { id: "tp-ecliptic", runs: [[...eclRun].reverse()] });
  const tick = [];
  const tickRuns = [];
  const eclLabels = [];
  for (const L of range(20, 135, 5)) {
    const p = projectEcl(L);
    const q = projectEcl(L, 1.0);
    if (!inside(p, 0) || inDisc(p, 8)) continue;
    const ln = dist(p, q);
    const ux = (q[0] - p[0]) / ln;
    const uy = (q[1] - p[1]) / ln;
    const size = L % 10 === 0 ? 5.5 : 3;
    tick.push(`M${f(p[0])} ${f(p[1])}l${f(ux * size)} ${f(uy * size)}`);
    tickRuns.push([p, [p[0] + ux * size, p[1] + uy * size]]);
    if (L % 10 === 0) eclLabels.push([p[0] + ux * 15, p[1] + uy * 15, `${L}\u00b0`]);
  }
  add("far", "s-ecliptic-ticks", tick.join(""), { runs: tickRuns });

  // ---------------------------------------------------------------- stars
  const plotted = [];
  for (const s of stars) {
    const { mag } = s;
    if (mag > 5.75) continue;
    const ra = pymod(s.lon, 360);
    const p = project(ra, s.lat);
    if (!inside(p, starMargin)) continue;
    plotted.push({ mag, p, sid: String(s.id), ra, dec: s.lat });
  }
  plotted.sort(comparePlotted);

  const nearestStar = (p, tol = 2.5) => {
    let best = null;
    for (const { mag, p: q } of plotted) {
      const d = dist(p, q);
      if (d < tol && (best === null || d < best[0])) best = [d, mag];
    }
    return best ? best[1] : null;
  };

  // constellation figures: lines stop short of the stars, as on an atlas
  const seg = [];
  const segRuns = [];
  for (const feature of clines) {
    for (const line of feature.lines) {
      const pts = line.map(([lon, lat]) => project(pymod(lon, 360), lat));
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i];
        const b = pts[i + 1];
        if (a === null || b === null || !(inside(a, lineMargin) || inside(b, lineMargin))) continue;
        const L = dist(a, b);
        if (L < 9) continue;
        const ma = nearestStar(a);
        const mb = nearestStar(b);
        const ga = (ma !== null ? starRadius(ma) : 1.5) + 3.6;
        const gb = (mb !== null ? starRadius(mb) : 1.5) + 3.6;
        if (L <= ga + gb + 2) continue;
        const ux = (b[0] - a[0]) / L;
        const uy = (b[1] - a[1]) / L;
        seg.push(`M${f(a[0] + ux * ga)} ${f(a[1] + uy * ga)}L${f(b[0] - ux * gb)} ${f(b[1] - uy * gb)}`);
        segRuns.push([
          [a[0] + ux * ga, a[1] + uy * ga],
          [b[0] - ux * gb, b[1] - uy * gb],
        ]);
      }
    }
  }
  add("far", "s-figure", seg.join(""), { runs: segRuns });

  // stars as dots: four classes by magnitude so the ink weight can be tuned in CSS
  const cls = { "s-star m5": [], "s-star m4": [], "s-star m3": [], "s-star m1": [] };
  const dots = { "s-star m5": [], "s-star m4": [], "s-star m3": [], "s-star m1": [] };
  const spikes = [];
  const spikeRuns = [];
  for (const { mag, p } of plotted) {
    if (inDisc(p, 3)) continue;
    const r = starRadius(mag);
    const key = mag < 2.2 ? "s-star m1" : mag < 3.6 ? "s-star m3" : mag < 4.6 ? "s-star m4" : "s-star m5";
    cls[key].push(`M${f(p[0] - r)} ${f(p[1])}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`);
    dots[key].push({ x: p[0], y: p[1], r });
    if (mag < 1.2) {
      const a0 = r + 2.2;
      const a1 = r + 6.2;
      spikes.push(
        `M${f(p[0] + a0)} ${f(p[1])}h${f(a1 - a0)}M${f(p[0] - a0)} ${f(p[1])}h${f(-(a1 - a0))}` +
          `M${f(p[0])} ${f(p[1] + a0)}v${f(a1 - a0)}M${f(p[0])} ${f(p[1] - a0)}v${f(-(a1 - a0))}`,
      );
      spikeRuns.push(
        [[p[0] + a0, p[1]], [p[0] + a1, p[1]]],
        [[p[0] - a0, p[1]], [p[0] - a1, p[1]]],
        [[p[0], p[1] + a0], [p[0], p[1] + a1]],
        [[p[0], p[1] - a0], [p[0], p[1] - a1]],
      );
    }
  }
  for (const key of ["s-star m5", "s-star m4", "s-star m3", "s-star m1"]) add("far", key, cls[key].join(""), { dots: dots[key] });
  add("far", "s-spikes", spikes.join(""), { runs: spikeRuns });

  // deep-sky marks
  const m42 = project(83.82, -5.39);
  const m1 = project(83.63, 22.01);
  const m35 = project(92.27, 24.34);
  const dso = { m42, m1, m35 };

  // ---------------------------------------------------------------- labels (far plane)
  const labels = [];
  const crossing = (pts, ax, value) => {
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p = pts[i];
      const q = pts[i + 1];
      if (p === null || q === null) continue;
      const a = p[ax];
      const b = q[ax];
      if ((a - value) * (b - value) <= 0 && a !== b) {
        const t = (value - a) / (b - a);
        return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      }
    }
    return null;
  };

  for (const ra of range(0, 360, 15)) {
    const c = crossing(
      arange(-40, 80, 0.5).map((dec) => project(ra, dec)),
      1,
      14.0,
    );
    if (c && c[0] > 30 && c[0] < W - 30) {
      labels.push({ cls: "s-coord", x: c[0] + 5, y: 14, text: `${Math.floor(ra / 15)}h`, yText: "14" });
    }
  }
  for (const dec of range(-30, 80, 10)) {
    const c = crossing(
      arange(RA0, RA0 + 80, 0.25).map((ra) => project(ra, dec)),
      0,
      8.0,
    );
    if (c && c[1] > 26 && c[1] < H - 12) {
      const sign = dec > 0 ? "+" : dec < 0 ? "\u2212" : "";
      labels.push({ cls: "s-coord", x: 8, y: c[1] - 4, text: `${sign}${Math.abs(dec)}\u00b0`, xText: "8" });
    }
  }
  for (const [x, y, t] of eclLabels) {
    labels.push({ cls: "s-coord ecl", x, y: y + 3, text: t, anchor: "middle" });
  }
  // Longitude grows to the east, which is to the left: reversed, the run goes
  // from left to right, like the path that carries the label.
  const runLR = [...eclRun].reverse();
  const cumlen = [0.0];
  for (let i = 0; i < runLR.length - 1; i += 1) cumlen.push(cumlen[cumlen.length - 1] + dist(runLR[i], runLR[i + 1]));
  let off = cumlen[cumlen.length - 1] * 0.55;
  for (let i = 0; i < runLR.length; i += 1) {
    if (runLR[i][0] >= 752) {
      off = cumlen[i];
      break;
    }
  }
  const eclipticLabel = { cls: "s-line-name", href: "tp-ecliptic", startOffset: Math.round(off), offsetText: off.toFixed(0), text: "Ecliptic" };

  // constellation names: placed by hand on the projected sky
  const constellations = [];
  for (const [name, ra, dec] of [
    ["Orion", 89.6, 3.2],
    ["Taurus", 72.0, 9.2],
    ["Gemini", 103.0, 20.5],
    ["Monoceros", 101.6, -10.9],
    ["Cetus", 38.5, -5.0],
    ["Aries", 29.5, 27.6],
    ["Auriga", 86.0, 34.0],
    ["Perseus", 55.5, 35.4],
  ]) {
    const p = project(ra, dec);
    if (inside(p, -20)) constellations.push({ cls: "s-const", x: p[0], y: p[1], text: name, anchor: "middle" });
  }

  // star names and Bayer letters
  const place = {
    Aldebaran: [-9, -8, "end"],
    Betelgeuse: [10, -6, "start"],
    Rigel: [10, 12, "start"],
    Bellatrix: [-9, -6, "end"],
    Elnath: [9, -6, "start"],
    Alnilam: [-9, 2, "end"],
    Alnitak: [-9, 9, "end"],
    Mintaka: [-9, -5, "end"],
    Saiph: [9, 12, "start"],
    Alhena: [9, 12, "start"],
    Menkar: [-9, 14, "end"],
    Castor: [9, -6, "start"],
    Pollux: [9, 12, "start"],
    Procyon: [9, -6, "start"],
    Cursa: [-8, -6, "end"],
    Alcyone: [-12, -7, "end"],
  };
  const rename = { Alcyone: "Pleiades" };
  const starLabels = [];
  for (const { mag, p, sid } of plotted) {
    const info = names[sid];
    if (!info || inDisc(p, 16) || !inside(p, -14)) continue;
    const nm = info.name ?? "";
    const r = starRadius(mag);
    if (nm in place && (mag < 2.3 || ["Alcyone", "Menkar", "Cursa"].includes(nm))) {
      const [dx, dy, anchor] = place[nm];
      starLabels.push({ cls: "s-star-name", x: p[0] + dx + (dx > 0 ? r : -r) * 0.5, y: p[1] + dy, text: rename[nm] ?? nm, anchor });
    } else if (
      info.bayer &&
      mag < 3.75 &&
      ["Ori", "Tau", "Gem", "Eri", "Cet", "Ari", "Aur", "Per", "CMi", "Mon", "Lep"].includes(info.c)
    ) {
      if (inRingZone(p)) continue;
      starLabels.push({ cls: "s-bayer", x: p[0] + r + 4, y: p[1] - r - 2, text: info.bayer });
    }
  }
  const dsoLabels = [
    { cls: "s-dso-name", x: m42[0] + 11, y: m42[1] + 4, text: "M42" },
    { cls: "s-dso-name", x: m1[0] + 8, y: m1[1] + 4, text: "M1" },
    { cls: "s-dso-name", x: m35[0] + 9, y: m35[1] + 4, text: "M35" },
  ];

  // ---------------------------------------------------------------- the planet, engraved
  const ringLines = []; // [factor, class]
  for (const fac of arange(1.25, 1.5, 0.062)) ringLines.push([fac, "c"]);
  for (const fac of arange(1.54, 1.945, 0.031)) ringLines.push([fac, "b"]);
  for (const fac of arange(2.03, 2.19, 0.036)) ringLines.push([fac, "a"]);
  ringLines.push([2.225, "a"]);
  ringLines.push([2.27, "edge"]);

  const ringShadowed = (fac, th) => {
    const p3 = [
      fac * PR * Math.cos(th) * e1[0] + fac * PR * Math.sin(th) * e2[0] * SINB,
      fac * PR * Math.cos(th) * e1[1] + fac * PR * Math.sin(th) * e2[1] * SINB,
      fac * PR * Math.sin(th) * COSB,
    ];
    const along = p3[0] * sun[0] + p3[1] * sun[1] + p3[2] * sun[2];
    if (along > 0) return false;
    return p3[0] * p3[0] + p3[1] * p3[1] + p3[2] * p3[2] - along * along < (PR * 0.985) ** 2;
  };

  const ringPaths = (front) => {
    const out = { c: [], b: [], a: [], edge: [] };
    const runs = { c: [], b: [], a: [], edge: [] };
    for (const [fac, c] of ringLines) {
      const ths = front ? linspace(0, Math.PI, 181) : linspace(Math.PI, 2 * Math.PI, 181);
      const pts = ths.map((th) => {
        const p = ringPt(fac, th);
        let ok = !ringShadowed(fac, th);
        if (!front && inDisc(p, -0.5)) ok = false;
        return ok ? p : null;
      });
      let run = [];
      for (const p of [...pts, null]) {
        if (p === null) {
          if (run.length > 2) {
            const kept = simplify(run, 0.12);
            out[c].push(pathPoly(kept));
            runs[c].push(kept);
          }
          run = [];
        } else {
          run.push(p);
        }
      }
    }
    return { out, runs };
  };

  const back = ringPaths(false);
  for (const c of ["c", "b", "a", "edge"]) {
    if (back.out[c].length > 0) add("planet", `s-ring ${c} back`, back.out[c].join(""), { runs: back.runs[c] });
  }
  const globe = { cx: PC[0], cy: PC[1], r: PR };
  layers.push({ group: "planet", cls: "s-globe", circle: globe });

  // latitude bands: front arcs of the parallels
  const bands = { "s-band": [], "s-band belt": [] };
  const bandRuns = { "s-band": [], "s-band belt": [] };
  for (const lat of [-66, -52, -40, -31, -24, -15, -9, 9, 15, 24, 31, 40, 52, 66]) {
    const la = radians(lat);
    const cc = [PC[0] + axis[0] * PR * Math.sin(la) * COSB, PC[1] + axis[1] * PR * Math.sin(la) * COSB];
    const a = PR * Math.cos(la);
    const b = PR * Math.cos(la) * SINB;
    const pts = linspace(0.0, Math.PI, 91).map((th) => [
      cc[0] + a * Math.cos(th) * e1[0] + b * Math.sin(th) * e2[0],
      cc[1] + a * Math.cos(th) * e1[1] + b * Math.sin(th) * e2[1],
    ]);
    const key = [15, 24, 9].includes(Math.abs(lat)) ? "s-band belt" : "s-band";
    const kept = simplify(pts, 0.1);
    bands[key].push(pathPoly(kept));
    bandRuns[key].push(kept);
  }
  for (const key of ["s-band", "s-band belt"]) add("planet", key, bands[key].join(""), { runs: bandRuns[key] });

  // night side: hatching parallel to the rings, denser towards the limb
  const illum = (px, py) => {
    const nx = (px - PC[0]) / PR;
    const ny = (py - PC[1]) / PR;
    const nz2 = 1 - nx * nx - ny * ny;
    if (nz2 <= 0) return null;
    return nx * sun[0] + ny * sun[1] + Math.sqrt(nz2) * sun[2];
  };
  for (const [clsName, step, thr, phase] of [
    ["s-hatch", 3.4, 0.16, 0.0],
    ["s-hatch deep", 3.4, -0.12, 1.7],
  ]) {
    const d = [];
    const hatchRuns = [];
    let v = -PR + phase;
    const us = arange(-PR, PR + 0.1, 1.5);
    while (v < PR) {
      let run = [];
      for (const u of us) {
        const px = PC[0] + u * e1[0] + v * e2[0];
        const py = PC[1] + u * e1[1] + v * e2[1];
        const il = illum(px, py);
        const ok = il !== null && il < thr && Math.hypot(u, v) < PR - 0.8;
        if (ok) {
          run.push([px, py]);
        } else {
          if (run.length > 2) {
            d.push(`M${f(run[0][0])} ${f(run[0][1])}L${f(run[run.length - 1][0])} ${f(run[run.length - 1][1])}`);
            hatchRuns.push([run[0], run[run.length - 1]]);
          }
          run = [];
        }
      }
      if (run.length > 2) {
        d.push(`M${f(run[0][0])} ${f(run[0][1])}L${f(run[run.length - 1][0])} ${f(run[run.length - 1][1])}`);
        hatchRuns.push([run[0], run[run.length - 1]]);
      }
      v += step;
    }
    add("planet", clsName, d.join(""), { runs: hatchRuns });
  }
  layers.push({ group: "planet", cls: "s-limb", circle: globe });
  const front = ringPaths(true);
  for (const c of ["c", "b", "a", "edge"]) {
    if (front.out[c].length > 0) add("planet", `s-ring ${c} front-halo`, front.out[c].join(""), { halo: true, runs: front.runs[c] });
  }
  for (const c of ["c", "b", "a", "edge"]) {
    if (front.out[c].length > 0) add("planet", `s-ring ${c}`, front.out[c].join(""), { runs: front.runs[c] });
  }

  // ---------------------------------------------------------------- the course: a hyperbolic flyby
  const ecc = 1.6;
  const rp = 1.6 * PR;
  const phi0 = radians(56.0);
  const pos = (nu) => {
    const r = (rp * (1 + ecc)) / (1 + ecc * Math.cos(nu));
    const ang = phi0 - nu;
    return [PC[0] + r * Math.cos(ang), PC[1] + r * Math.sin(ang)];
  };
  const meanAnomaly = (nu) => {
    const Fh = 2 * Math.atanh(Math.sqrt((ecc - 1) / (ecc + 1)) * Math.tan(nu / 2));
    return ecc * Math.sinh(Fh) - Fh;
  };

  const nuInf = Math.acos(-1 / ecc);
  const nus = linspace(-nuInf + 0.06, nuInf - 0.06, 1400);
  const vis = nus
    .map((nu) => [nu, pos(nu)])
    .filter(([, p]) => p[0] >= -courseMargin && p[0] <= W + courseMargin && p[1] >= -courseMargin && p[1] <= H + courseMargin);
  let nuStart = vis[0][0];
  {
    const candidates = vis.filter(([nu, p]) => p[0] > 112 && nu < 0).map(([nu]) => nu);
    if (candidates.length > 0) nuStart = Math.min(...candidates);
  }
  const course = vis.map(([, p]) => p);
  const courseNu = vis.map(([nu]) => nu);
  const courseD = pathPoly(simplify(course, 0.15));
  const shipI = courseNu.findIndex((nu) => nu >= nuStart);

  // equal-time marks
  const M = courseNu.map(meanAnomaly);
  const M0 = M[shipI];
  const dM = 0.2;
  const ticks = [];
  let kk = -3;
  for (;;) {
    const target = M0 + kk * dM;
    kk += 1;
    if (target < M[0]) continue;
    if (target > M[M.length - 1]) break;
    let i = searchsorted(M, target);
    i = Math.min(Math.max(i, 1), M.length - 1);
    const t = (target - M[i - 1]) / (M[i] - M[i - 1]);
    const p = [
      course[i - 1][0] + (course[i][0] - course[i - 1][0]) * t,
      course[i - 1][1] + (course[i][1] - course[i - 1][1]) * t,
    ];
    const tg = [course[i][0] - course[i - 1][0], course[i][1] - course[i - 1][1]];
    const L = Math.hypot(...tg) || 1;
    ticks.push([kk - 1, p, [tg[0] / L, tg[1] / L]]);
  }
  const clen = [0.0];
  for (let i = 0; i < course.length - 1; i += 1) clen.push(clen[clen.length - 1] + dist(course[i], course[i + 1]));
  const periI = argmin(courseNu.map((nu) => Math.abs(nu)));
  const fixFractions = [0.25, 0.52, 0.77];
  const fixes = fixFractions.map((fr, n) => {
    const i = searchsorted(clen, clen[shipI] + (clen[periI] - clen[shipI]) * fr);
    return { n: n + 1, i, x: course[i][0], y: course[i][1] };
  });
  const flown = pathPoly(simplify(course.slice(0, shipI + 1), 0.15));
  const compI = searchsorted(clen, clen[shipI] + (clen[periI] - clen[shipI]) * 0.865);
  const flownCompact = pathPoly(simplify(course.slice(0, compI + 1), 0.15));
  const td = [];
  for (const [n, p, tg] of ticks) {
    if (n <= 0 || fixes.some((fx) => dist(p, [fx.x, fx.y]) < 16)) continue;
    const size = 3.6;
    td.push(`M${f(p[0] - tg[1] * size)} ${f(p[1] + tg[0] * size)}L${f(p[0] + tg[1] * size)} ${f(p[1] - tg[0] * size)}`);
  }
  const pp = pos(0.0);
  const periLine = `M${f(PC[0] + ((pp[0] - PC[0]) * (PR + 7)) / rp)} ${f(PC[1] + ((pp[1] - PC[1]) * (PR + 7)) / rp)}L${f(pp[0])} ${f(pp[1])}`;
  const sp = course[shipI];
  const shipPose = (i) => {
    const q = course[i];
    const tg = [course[i + 3][0] - course[i - 3][0], course[i + 3][1] - course[i - 3][1]];
    return { x: q[0], y: q[1], angle: degrees(Math.atan2(tg[1], tg[0])) };
  };
  const ships = { wide: { ...shipPose(shipI), scale: 1.25 }, compact: { ...shipPose(compI), scale: 1.5 } };
  const distR = dist(sp, PC) / PR;

  return {
    layers,
    labels,
    eclipticLabel,
    constellations,
    starLabels,
    dso,
    dsoLabels,
    planet: { x: PC[0], y: PC[1], r: PR, lon: lonP },
    course: {
      points: course,
      nus: courseNu,
      meanAnomaly: M,
      lengths: clen,
      d: courseD,
      flown,
      flownCompact,
      ticks: td.join(""),
      tickMarks: ticks,
      shipIndex: shipI,
      compactIndex: compI,
      periapsisIndex: periI,
      periapsis: { x: pp[0], y: pp[1] },
      periLine,
      periapsisRadius: rp / PR,
      fixes,
      ships,
      shipRadius: distR,
      eccentricity: ecc,
      dM,
    },
    starCount: plotted.length,
  };
}
