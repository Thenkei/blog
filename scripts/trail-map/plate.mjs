// The comp's trail plate, drawn from the terrain: tints, sunrise shadows,
// grid, contours by ground, rock hachures, scree, water, culture, route,
// labels, toponyms and marks. A port of the drawing half of the comp's
// `terrain.py`: `drawComp` returns its SVG markup line for line, which is how
// the port is checked against the Python output.

import { degrees, fixed1, num, pyFloat, radians, roundHalfEven } from "./format.mjs";
import * as geo from "./geo.mjs";
import { defaultRng } from "./random.mjs";
import {
  H,
  INTERVAL,
  LAKE,
  LAKE_LEVEL,
  M_PER_PX,
  PASS,
  W,
  bilinear,
  blur,
  internals,
  xs,
  ys,
} from "./terrain.mjs";

const { valueNoise, castShadow, descend, frameAt, sAtX, gridField, PEAK_A, PEAK_B } = internals;

export const SUNS = [
  ["06:10", 62, 4],
  ["06:50", 68, 10],
  ["07:40", 75, 17],
  ["08:40", 84, 26],
];

const fmtH = (v) => String(roundHalfEven(v));
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

/** Linear interpolation of a sampled function, as np.interp (clamped). */
export function interp(x, xp, fp) {
  if (x <= xp[0]) return fp[0];
  if (x >= xp[xp.length - 1]) return fp[fp.length - 1];
  let lo = 0;
  let hi = xp.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xp[mid] <= x) lo = mid;
    else hi = mid;
  }
  const slope = (fp[hi] - fp[lo]) / (xp[hi] - xp[lo]);
  return slope * (x - xp[lo]) + fp[lo];
}

/**
 * Every field and line the plate is drawn from. `t` is `buildTerrain()`.
 * Nothing here formats markup, so the product drawing can reuse it.
 */
export function deriveFeatures(t) {
  const { Z, lakeF, gx, gy, slope, hz, vpts, cum, route, rl, es } = t;

  const nearestOnRoute = (x, y) => {
    let best = Infinity;
    let at = 0;
    route.forEach(([px, py], k) => {
      const d = Math.hypot(px - x, py - y);
      if (d < best) {
        best = d;
        at = k;
      }
    });
    return at;
  };
  const cps = [
    { id: "start", name: "Localhost", i: 0 },
    { id: "cp1", name: "Cache Hut", i: nearestOnRoute(566, 566) },
    { id: "cp2", name: "Data Lake", i: nearestOnRoute(905, 386) },
    { id: "pass", name: "Release Pass", i: route.length - 1 },
  ];
  for (const c of cps) {
    [c.x, c.y] = route[c.i];
    c.km = (rl[c.i] * M_PER_PX) / 1000;
    c.alt = es[c.i];
    c.frac = rl[c.i] / rl[rl.length - 1];
  }

  // ---------------------------------------------------------------- tints
  const vn31 = valueNoise(170, 31);
  const vn32 = valueNoise(60, 32);
  const tree = vn31.map((v, k) => 1905 + 120 * v + 45 * vn32.data[k]);
  const meadow = gridField(
    (x, y) =>
      150 * Math.exp(-(((x - 150) / 200) ** 2 + ((y - 742) / 58) ** 2)) +
      80 * Math.exp(-(((x - 540) / 60) ** 2 + ((y - 590) / 34) ** 2)),
  );
  const forest = blur(
    tree.map(
      (v, k) =>
        v - Z.data[k] - meadow.data[k] - Math.max(slope.data[k] - 0.62, 0) * 900,
    ),
    1.6,
  );
  const vn41 = valueNoise(70, 41);
  const vn42 = valueNoise(34, 42);
  const iceRaw = gridField((x, y, j, i) => {
    const k = j * xs.length + i;
    return (
      118 -
      Math.hypot((x - 1102) / 1.0, (y - 92) / 1.15) +
      34 * vn41.data[k] +
      16 * vn42.data[k] -
      Math.max(2600 - Z.data[k], 0) * 1.1 -
      Math.max(slope.data[k] - 0.95, 0) * 260
    );
  });
  const ice = blur(iceRaw, 1.4);

  // ---------------------------------------------------------------- sunrise shadows
  const shadowFields = SUNS.map(([label, az, alt]) => [label, blur(castShadow(Z, az, alt), 2.4)]);

  // ---------------------------------------------------------------- contours by ground
  const at = (F, p) => bilinear(F, p[0], p[1]);
  const icef = (p) => at(ice, p) > 40;
  const rockf = (p) => !icef(p) && at(slope, p) > 0.86 && hz(p) > 1750;
  const soilf = (p) => !icef(p) && !rockf(p);
  const lakef = (p) => at(lakeF, p) > 0;
  const groups = { soil: [], "soil idx": [], rock: [], "rock idx": [], ice: [], "ice idx": [] };
  const indexLines = new Map();
  let lv = Math.ceil(Z.min() / INTERVAL) * INTERVAL;
  const zMax = Z.max();
  const contours = [];
  while (lv < zMax) {
    const idx = lv % 100 === 0;
    for (const ln of geo.isolines(Z, lv, xs, ys)) {
      if (geo.length(ln) < 14) continue;
      contours.push({ level: lv, line: ln });
      if (idx) {
        if (!indexLines.has(lv)) indexLines.set(lv, []);
        indexLines.get(lv).push(ln);
      }
      for (const [name, fn] of [
        ["soil", soilf],
        ["rock", rockf],
        ["ice", icef],
      ]) {
        for (const run of geo.clipRuns(ln, (p) => fn(p) && !lakef(p))) {
          groups[name + (idx ? " idx" : "")].push(run);
        }
      }
    }
    lv += INTERVAL;
  }

  // ---------------------------------------------------------------- water
  const lakeEdge = geo.isolines(lakeF, 0, xs, ys).map((ln) => geo.simplify(ln, 0.3));
  const outlet = sAtX(vpts, cum, 866);
  const stream = [];
  vpts.forEach((p, i) => {
    if (cum[i] <= outlet) {
      const [, nrm] = frameAt(vpts, cum, cum[i]);
      const m = 2.6 * Math.sin(cum[i] / 23.0) + 1.5 * Math.sin(cum[i] / 11.0 + 0.7);
      stream.push([p[0] + nrm[0] * m, p[1] + nrm[1] * m]);
    }
  });
  const inlet0 = sAtX(vpts, cum, 940);
  const inlet1 = sAtX(vpts, cum, 1016);
  const inlet = vpts.filter((_, i) => inlet0 <= cum[i] && cum[i] <= inlet1);
  const tribs = [];
  for (const src of [
    [706, 378],
    [300, 452],
    [624, 760],
    [872, 606],
    [1014, 520],
  ]) {
    const ln = descend(gx, gy, src, stream);
    if (geo.length(ln) > 50) tribs.push(ln);
  }
  for (const src of [
    [1160, 206],
    [1196, 600],
    [760, 140],
  ]) {
    const ln = descend(gx, gy, src, [[-999.0, -999.0]]);
    if (geo.length(ln) > 50) tribs.push(ln);
  }
  const falls = [646, 672, 698].map((xx) => frameAt(vpts, cum, sAtX(vpts, cum, xx)));

  // ---------------------------------------------------------------- route
  const ticks = [];
  for (let km = 1; (km * 1000) / M_PER_PX < rl[rl.length - 1] - 20; km += 1) {
    const [p, tg] = geo.pointAt(route, (km * 1000) / M_PER_PX);
    ticks.push({ km, p, tg });
  }

  // true summits
  const peaks = {};
  for (const [key, [px, py]] of [
    ["a", PEAK_A],
    ["b", PEAK_B],
  ]) {
    let best = null;
    for (let yy = py - 26; yy < py + 27; yy += 2.0) {
      for (let xx = px - 26; xx < px + 27; xx += 2.0) {
        const z = hz([xx, yy]);
        if (best === null || z > best[0]) best = [z, xx, yy];
      }
    }
    peaks[key] = { x: best[1], y: best[2], alt: best[0] };
  }

  const runner = (frac) => {
    const dPx = rl[rl.length - 1] * frac;
    const [p, tg] = geo.pointAt(route, dPx);
    const alt = interp(dPx, rl, es);
    const hh = 5 * 60 + 40 + roundHalfEven(frac * 100 * 1.52);
    const time = `${String(Math.floor(hh / 60)).padStart(2, "0")}:${String(hh % 60).padStart(2, "0")}`;
    return { frac, x: p[0], y: p[1], tg, alt, km: (dPx * M_PER_PX) / 1000, time };
  };

  return {
    cps,
    forest,
    ice,
    shadowFields,
    groups,
    contours,
    indexLines,
    icef,
    lakeEdge,
    stream,
    inlet,
    tribs,
    falls,
    ticks,
    peaks,
    runner,
  };
}

/** Contour label: the index line nearest `near`, written uphill. */
export function labelOn(t, f, level, near, maxDist = 90) {
  let best = null;
  for (const ln of f.indexLines.get(level) ?? []) {
    for (let i = 3; i < ln.length - 3; i += 1) {
      const d = geo.dist(ln[i], near);
      if (best === null || d < best[0]) {
        best = [d, ln[i], [ln[i + 3][0] - ln[i - 3][0], ln[i + 3][1] - ln[i - 3][1]]];
      }
    }
  }
  if (!best || best[0] > maxDist) return null;
  const [, p, tg] = best;
  let ang = degrees(Math.atan2(tg[1], tg[0]));
  const g = [bilinear(t.gx, p[0], p[1]), bilinear(t.gy, p[0], p[1])];
  const up = [Math.sin(radians(ang)), -Math.cos(radians(ang))];
  if (up[0] * g[0] + up[1] * g[1] < 0) ang += 180;
  return { x: p[0], y: p[1], angle: ang, text: String(level) };
}

/** Isochrone label: the shadow edge nearest `near`, kept upright. */
export function isoLabel(field, near, maxDist = 150) {
  let best = null;
  for (const ln of geo.isolines(field, 0.5, xs, ys)) {
    for (let i = 4; i < ln.length - 4; i += 1) {
      const d = geo.dist(ln[i], near);
      if (best === null || d < best[0]) {
        best = [d, ln[i], [ln[i + 4][0] - ln[i - 4][0], ln[i + 4][1] - ln[i - 4][1]]];
      }
    }
  }
  if (!best || best[0] > maxDist) return null;
  const [, p, tg] = best;
  let ang = degrees(Math.atan2(tg[1], tg[0]));
  if (ang > 90) ang -= 180;
  if (ang < -90) ang += 180;
  return { x: p[0], y: p[1], angle: ang };
}

export const CONTOUR_LABELS = [
  [1500, [250, 660]],
  [1600, [330, 600]],
  [1800, [396, 478]],
  [2000, [636, 400]],
  [2200, [760, 352]],
  [2400, [880, 262]],
  [2300, [1010, 420]],
  [2500, [1176, 150]],
  [2300, [1262, 96]],
  [2700, [1322, 322]],
  [1700, [60, 440]],
  [1900, [150, 392]],
];
export const SHADOW_LABEL_PROBES = [
  [1210, 150],
  [1240, 200],
  [1150, 560],
  [1010, 620],
];

/** The comp's SVG, line for line (`trail-scene.svg`), and its `trail.json`. */
export function drawComp(t) {
  const f = deriveFeatures(t);
  const { route, rl, es, slope, gx, gy, hz, lakeF } = t;
  const svg = [];
  const A = (s) => svg.push(s);

  const merged = (lines, cls, tol = 0.55) => {
    const d = [];
    for (let ln of lines) {
      ln = geo.simplify(ln, tol);
      if (ln.length >= 2) d.push(geo.pathSmooth(ln));
    }
    if (d.length) A(`<path class="${cls}" d="${d.join("")}"/>`);
  };
  const region = (F, level, cls, tol = 0.8, minlen = 0) => {
    const d = [];
    for (let ln of geo.isolines(F, level, xs, ys, true)) {
      ln = geo.simplify(ln, tol);
      if (ln.length >= 4 && geo.length(ln) >= minlen) d.push(geo.pathSmooth(ln));
    }
    if (d.length) A(`<path class="${cls}" fill-rule="evenodd" d="${d.join("")}"/>`);
  };

  A('<g class="m-tints">');
  region(f.forest, 0, "m-forest", 0.8, 50);
  region(f.ice, 40, "m-ice", 0.8, 40);
  region(lakeF, 0, "m-lake", 0.35);
  A("</g>");

  A('<g class="m-shadows">');
  f.shadowFields.forEach(([label, field], n) => {
    const d = [];
    for (let ln of geo.isolines(field, 0.5, xs, ys, true)) {
      ln = geo.simplify(ln, 1.1);
      if (ln.length >= 5 && geo.length(ln) > 70) d.push(geo.pathSmooth(ln));
    }
    A(`<path class="m-shadow s${n}" data-until="${label}" fill-rule="evenodd" d="${d.join("")}"/>`);
  });
  A("</g>");

  A('<g class="m-grid">');
  for (let x = 60; x < W; x += 200) A(`<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`);
  for (let y = 90; y < H; y += 200) A(`<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`);
  A("</g>");

  A('<g class="m-contours">');
  for (const name of ["soil", "rock", "ice", "soil idx", "rock idx", "ice idx"]) {
    merged(f.groups[name], `m-c ${name}`);
  }
  A("</g>");

  const r = defaultRng(5);
  const hd = [];
  for (const name of ["rock", "rock idx"]) {
    for (const ln of f.groups[name]) {
      for (const p of geo.resample(ln, 4.2).slice(1, -1)) {
        const s = bilinear(slope, p[0], p[1]);
        if (s < 0.92) continue;
        const g = [bilinear(gx, p[0], p[1]), bilinear(gy, p[0], p[1])];
        const n = Math.hypot(g[0], g[1]) || 1;
        const L = Math.min(8.0, (INTERVAL / n) * 0.78) * r.uniform(0.7, 1.05);
        hd.push(`M${num(p[0])} ${num(p[1])}l${num((-g[0] / n) * L)} ${num((-g[1] / n) * L)}`);
      }
    }
  }
  A(`<path class="m-hachure" d="${hd.join("")}"/>`);

  const dots = [];
  for (let k = 0; k < 9000; k += 1) {
    const px = r.uniform(0, W);
    const py = r.uniform(0, H);
    const s = bilinear(slope, px, py);
    const z = hz([px, py]);
    if (0.6 < s && s < 0.9 && z > 2080 && !f.icef([px, py]) && bilinear(f.forest, px, py) < -30) {
      dots.push(`M${num(px)} ${num(py)}h.01`);
    }
  }
  A(`<path class="m-scree" d="${dots.join("")}"/>`);

  A('<g class="m-water">');
  merged([f.stream], "m-stream main", 0.5);
  merged([...f.tribs, f.inlet], "m-stream", 0.7);
  merged(f.lakeEdge, "m-lake-edge", 0.3);
  for (const [p, nrm] of f.falls) {
    A(
      `<line class="m-falls" x1="${fixed1(p[0] - nrm[0] * 4)}" y1="${fixed1(p[1] - nrm[1] * 4)}" x2="${fixed1(p[0] + nrm[0] * 4)}" y2="${fixed1(p[1] + nrm[1] * 4)}"/>`,
    );
  }
  A("</g>");

  A('<g class="m-culture">');
  A('<path class="m-track" d="M-10 752 C 20 748, 48 742, 70 734 S 92 724, 96 722"/>');
  for (const [bx, by, bw, bh, rot] of [
    [84, 708, 7, 5, -14],
    [101, 706, 6, 5, 8],
    [110, 716, 8, 5, -10],
    [78, 724, 6, 5, 20],
    [92, 733, 7, 4.5, -6],
    [121, 706, 5, 4, 12],
  ]) {
    A(
      `<rect class="m-building" x="${pyFloat(bx - bw / 2)}" y="${pyFloat(by - bh / 2)}" width="${bw}" height="${bh}" transform="rotate(${rot} ${bx} ${by})"/>`,
    );
  }
  const [c0, c1, , c3] = f.cps;
  const c2 = f.cps[2];
  const hx = c1.x - 13;
  const hy = c1.y - 13;
  A(`<path class="m-building" d="M${fixed1(hx - 4)} ${fixed1(hy + 3)}h8v-5l-4 -3.4l-4 3.4z"/>`);
  A("</g>");

  const routeD = geo.pathPoly(geo.simplify(route, 0.22));
  A('<g class="m-route">');
  A(`<path class="m-route-halo" d="${routeD}"/>`);
  A(`<path class="m-route-plan" d="${routeD}"/>`);
  A(`<path id="trail-route" class="m-route-done" pathLength="1000" d="${routeD}"/>`);
  for (const { p, tg } of f.ticks) {
    A(
      `<line class="m-km" x1="${fixed1(p[0] - tg[1] * 4.2)}" y1="${fixed1(p[1] + tg[0] * 4.2)}" x2="${fixed1(p[0] + tg[1] * 4.2)}" y2="${fixed1(p[1] - tg[0] * 4.2)}"/>`,
    );
  }
  A("</g>");

  A('<g class="m-labels">');
  for (const [level, near] of CONTOUR_LABELS) {
    const lab = labelOn(t, f, level, near);
    if (lab) {
      A(
        `<text class="m-clabel" transform="translate(${fixed1(lab.x)} ${fixed1(lab.y)}) rotate(${fixed1(lab.angle)})" dy="3">${lab.text}</text>`,
      );
    }
  }
  f.shadowFields.forEach(([label, field], n) => {
    const lab = isoLabel(field, SHADOW_LABEL_PROBES[n]);
    if (lab && geo.dist([lab.x, lab.y], PASS) > 40) {
      A(
        `<text class="m-slabel" transform="translate(${fixed1(lab.x)} ${fixed1(lab.y)}) rotate(${fixed1(lab.angle)})" dy="-3">${label}</text>`,
      );
    }
  });
  for (let n = 0, x = 60; x < W; n += 1, x += 200) A(`<text class="m-coord" x="${x + 4}" y="12">${594 + n}</text>`);
  for (let n = 0, y = 90; y < 600; n += 1, y += 200) A(`<text class="m-coord" x="6" y="${y - 4}">${121 - n}</text>`);
  A("</g>");

  A('<g class="m-names">');
  const sp = geo.simplify(
    f.stream.filter((p) => 150 < p[0] && p[0] < 520),
    0.8,
  );
  const off = sp.map((p) => [p[0] + 7, p[1] + 13]);
  A(`<path id="tp-stream" class="m-guide" d="${geo.pathSmooth(off)}"/>`);
  A('<text class="m-water-name"><textPath href="#tp-stream" startOffset="18%">Event Stream</textPath></text>');
  A('<path id="tp-forest" class="m-guide" d="M150 566 C 250 520, 350 520, 452 548"/>');
  A('<text class="m-area-name forest"><textPath href="#tp-forest" startOffset="2%">Dependency Forest</textPath></text>');
  A('<path id="tp-ridge" class="m-guide" d="M1180 296 C 1230 330, 1290 400, 1348 462"/>');
  A('<path id="tp-ridge2" class="m-guide" d="M1166 348 C 1210 386, 1262 440, 1306 498"/>');
  A('<text class="m-area-name rock"><textPath href="#tp-ridge2" startOffset="0">Backbone Ridge</textPath></text>');
  A('<path id="tp-prod" class="m-guide" d="M1196 78 C 1240 60, 1290 46, 1340 40"/>');
  A('<text class="m-area-name far"><textPath href="#tp-prod" startOffset="0">Production</textPath></text>');
  A('<path id="tp-basin" class="m-guide" d="M800 516 C 850 500, 910 486, 968 470"/>');
  A('<text class="m-area-name"><textPath href="#tp-basin" startOffset="0">Staging Basin</textPath></text>');
  A(`<text class="m-water-name" x="${LAKE[0] - 34}" y="${LAKE[1] + 45}">Data Lake</text>`);
  A(`<text class="m-spot water" x="${LAKE[0] + 1}" y="${LAKE[1] + 5}" text-anchor="middle">${fmtH(LAKE_LEVEL)}</text>`);
  A('<text class="m-water-name ice" x="1066" y="64">Legacy</text><text class="m-water-name ice" x="1062" y="78">Glacier</text>');
  const pa = f.peaks.a;
  const pb = f.peaks.b;
  A(`<path class="m-summit" d="M${fixed1(pa.x)} ${fixed1(pa.y - 4.5)}l4.4 7.6h-8.8z"/>`);
  A(`<text class="m-peak-name" x="${fixed1(pa.x - 14)}" y="${fixed1(pa.y - 3)}" text-anchor="end">Monolith</text>`);
  A(`<text class="m-spot" x="${fixed1(pa.x - 14)}" y="${fixed1(pa.y + 10)}" text-anchor="end">${fmtH(pa.alt)}</text>`);
  A(`<path class="m-summit" d="M${fixed1(pb.x)} ${fixed1(pb.y - 4.5)}l4.4 7.6h-8.8z"/>`);
  A(`<text class="m-peak-name" x="${fixed1(pb.x + 12)}" y="${fixed1(pb.y - 2)}">The Bastion</text>`);
  A(`<text class="m-spot" x="${fixed1(pb.x + 12)}" y="${fixed1(pb.y + 11)}">${fmtH(pb.alt)}</text>`);
  A('<text class="m-place-name" x="16" y="700">Localhost</text>');
  A(`<text class="m-spot" x="16" y="713">${fmtH(c0.alt)}</text>`);
  A("</g>");

  A('<g class="m-marks">');
  const [, tgS] = geo.pointAt(route, 10);
  const ang0 = degrees(Math.atan2(tgS[1], tgS[0]));
  A(
    `<path class="m-start" transform="translate(${fixed1(c0.x)} ${fixed1(c0.y)}) rotate(${fixed1(ang0)})" d="M7.5 0L-5 6.6V-6.6Z"/>`,
  );
  for (const [n, c] of [
    [1, c1],
    [2, c2],
  ]) {
    A(
      `<g class="m-cp" data-cp="${n}" transform="translate(${fixed1(c.x)} ${fixed1(c.y)})"><circle r="9.2"/><text dy="3.7">${n}</text></g>`,
    );
  }
  A(`<text class="m-cp-name" x="${fixed1(c1.x - 16)}" y="${fixed1(c1.y - 22)}" text-anchor="end">Cache Hut</text>`);
  A(`<text class="m-spot" x="${fixed1(c1.x - 16)}" y="${fixed1(c1.y - 9)}" text-anchor="end">${fmtH(c1.alt)}</text>`);
  A(
    `<g class="m-flag" transform="translate(${fixed1(c3.x)} ${fixed1(c3.y)})"><circle class="m-finish" r="4.2"/><circle class="m-finish" r="7.6"/>` +
      '<path class="m-pole" d="M0 0V-27"/><path class="m-pennant" d="M0.4 -27L15 -22.4L0.4 -17.4Z"/></g>',
  );
  A(`<text class="m-cp-name" x="${fixed1(c3.x - 16)}" y="${fixed1(c3.y - 12)}" text-anchor="end">Release Pass</text>`);
  A(`<text class="m-spot" x="${fixed1(c3.x - 16)}" y="${fixed1(c3.y + 1)}" text-anchor="end">${fmtH(c3.alt)}</text>`);
  const runners = {};
  for (const [cls, frac] of [
    ["m-runner wide", 0.032],
    ["m-runner compact", 0.72],
  ]) {
    const run = f.runner(frac);
    const lab = `${run.time} \u00b7 km ${fixed1(run.km)} \u00b7 ${fmtH(run.alt)} m`;
    runners[cls.split(" ")[1]] = { frac, x: run.x, y: run.y, alt: run.alt, km: run.km, time: run.time };
    const extra = cls.endsWith("wide")
      ? `<path class="m-leader" d="M4.5 -8L15 -42h132"/><text class="m-readout" x="19" y="-47">${esc(lab)}</text>`
      : "";
    A(
      `<g class="${cls}" data-frac="${frac}" transform="translate(${fixed1(run.x)} ${fixed1(run.y)})">` +
        `<circle class="m-runner-ring" r="8.5"/><circle class="m-runner-dot" r="4"/>${extra}</g>`,
    );
  }
  A("</g>");

  const totalKm = (rl[rl.length - 1] * M_PER_PX) / 1000;
  const profile = [];
  for (let i = 0; i < route.length; i += 6) {
    profile.push([(rl[i] * M_PER_PX) / 1000, es[i]]);
  }
  profile.push([totalKm, es[es.length - 1]]);
  const data = {
    w: W,
    h: H,
    m_per_px: M_PER_PX,
    total_km: totalKm,
    dplus: t.dplus,
    dminus: t.dminus,
    route_len_px: rl[rl.length - 1],
    cps: f.cps,
    peaks: f.peaks,
    ticks: f.ticks.map(({ km, p }) => ({ km, x: p[0], y: p[1] })),
    profile,
    suns: SUNS,
    runners,
  };
  return { svg: svg.join("\n"), data, features: f };
}
