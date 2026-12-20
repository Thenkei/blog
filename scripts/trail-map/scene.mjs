// The trail plate as the site draws it: the comp's map, re-inked where the
// comp's self-critique asked (lighter hachures kept clear of the lettering,
// larger lettering), cut into the layers the scroll camera needs, and
// written as compact path data.
//
//   map       static: tints, the last sunrise band, grid, contours, rock
//             hachures and scree, water, culture, summits, labels and
//             toponyms
//   shades    the three sunrise bands that lift during the climb, each with
//             its time label, on layers of their own (they fade)
//   data      the route (planned and walked line, kilometre ticks), its
//             checkpoints, profile and camera track, for the journey layer,
//             the legend and the reading device

import { roundHalfEven } from "./format.mjs";
import * as geo from "./geo.mjs";
import { CompactPath } from "./encode.mjs";
import {
  CONTOUR_LABELS,
  SHADOW_LABEL_PROBES,
  SUNS,
  deriveFeatures,
  isoLabel,
  labelOn,
} from "./plate.mjs";
import { defaultRng } from "./random.mjs";
import { H, INTERVAL, LAKE, LAKE_LEVEL, M_PER_PX, PAD, PASS, W, bilinear, xs, ys } from "./terrain.mjs";

/** Lettering sizes in map units: keep in step with scene-trail.css. */
export const LETTERING = {
  clabel: { size: 10.5, tracking: 0 },
  slabel: { size: 10.5, tracking: 0, italic: true },
  coord: { size: 9.5, tracking: 0.04, mono: true },
  water: { size: 14, tracking: 0.06, italic: true },
  ice: { size: 12.5, tracking: 0.08, italic: true },
  area: { size: 13, tracking: 0.3, italic: true },
  far: { size: 11, tracking: 0.46, caps: true, bold: true },
  name: { size: 14.5, tracking: 0, bold: true },
  spot: { size: 11.5, tracking: 0 },
};

/** Approximate advance of a string in Literata, for knock-out boxes only. */
function textWidth(text, { size, tracking = 0, caps = false, bold = false, mono = false }) {
  let em = 0;
  for (const ch of caps ? text.toUpperCase() : text) {
    if (mono) em += 0.6;
    else if (ch === " ") em += 0.25;
    else if (/[0-9]/.test(ch)) em += 0.56;
    else if (/[A-Z]/.test(ch)) em += 0.68;
    else if (/[a-z]/.test(ch)) em += /[ilfjtr]/.test(ch) ? 0.32 : /[mw]/.test(ch) ? 0.8 : 0.52;
    else em += 0.34;
  }
  em += tracking * text.length;
  return em * size * (bold ? 1.05 : 1);
}

// ---------------------------------------------------------------- knock-outs
/** Oriented boxes: the lettering of the plate, which hachures and scree avoid. */
class Knockouts {
  constructor() {
    this.boxes = [];
  }

  /** A box from `along0` to `along1` along unit vector `u` from `o`, `below`/`above` across it. */
  add(o, u, along0, along1, below, above, margin = 2) {
    this.boxes.push({ o, u, a0: along0 - margin, a1: along1 + margin, b0: -above - margin, b1: below + margin });
  }

  /** A single line of text set at (x, y), rotated by `angle` degrees. */
  text(x, y, angle, width, style, anchor = "start", dy = 0) {
    const r = (angle * Math.PI) / 180;
    const u = [Math.cos(r), Math.sin(r)];
    const n = [-u[1], u[0]];
    const shift = anchor === "middle" ? -width / 2 : anchor === "end" ? -width : 0;
    const o = [x + n[0] * dy, y + n[1] * dy];
    this.add(o, u, shift, shift + width, style.size * 0.25, style.size * 0.78);
  }

  /** Text on a guide polyline, from arc length `s0` over `width`. */
  textOnPath(pts, s0, width, style) {
    for (let s = s0; s < s0 + width; s += 6) {
      const [p, tg] = geo.pointAt(pts, s);
      this.add(p, tg, 0, Math.min(6, s0 + width - s), style.size * 0.25, style.size * 0.78);
    }
  }

  hits(p) {
    for (const b of this.boxes) {
      const dx = p[0] - b.o[0];
      const dy = p[1] - b.o[1];
      const a = dx * b.u[0] + dy * b.u[1];
      const c = dx * -b.u[1] + dy * b.u[0];
      if (a >= b.a0 && a <= b.a1 && -c >= b.b0 && -c <= b.b1) return true;
    }
    return false;
  }
}

/**
 * Bounds of a line of lettering set from `o` along the unit vector `u`, from
 * `along0` to `along1`: the ascent above the baseline, the descent below it.
 */
function lineBounds(o, u, along0, along1, style) {
  const n = [-u[1], u[0]]; // across the line, towards the descent
  const xs = [];
  const ys = [];
  for (const a of [along0, along1]) {
    for (const c of [-style.size * 0.78, style.size * 0.25]) {
      xs.push(o[0] + u[0] * a + n[0] * c);
      ys.push(o[1] + u[1] * a + n[1] * c);
    }
  }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Length along a guide that one box of guided lettering covers. */
const GUIDED_PIECE = 18;
/**
 * How far a line of lettering may run past its estimated width (a share of
 * it): "Monolith", in bold, is 18% wider in the site's Literata.
 */
const LETTERING_SLACK = 0.18;
/** The lettering stays on the sheet, with a few units of bleed at the sides (trailJourney.ts, CORE). */
const LETTERING_AREA = [-6, 0, W + 6, H];

/**
 * Weight of a label for the camera's still frames: what cutting it with the
 * window's edge costs (trailJourney.ts). Names and their spot heights first,
 * then water, then the names of areas, then the contour labels, the grid
 * references and the sunrise times.
 */
const LETTERING_WEIGHT = { name: 4, water: 3, area: 2, minor: 1 };

/** Points of a cubic Bezier guide "M x y C x1 y1, x2 y2, x y". */
function cubicPoints(d) {
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const [x0, y0, x1, y1, x2, y2, x3, y3] = n;
  const pts = [];
  for (let k = 0; k <= 64; k += 1) {
    const t = k / 64;
    const a = (1 - t) ** 3;
    const b = 3 * t * (1 - t) ** 2;
    const c = 3 * t * t * (1 - t);
    const e = t ** 3;
    pts.push([a * x0 + b * x1 + c * x2 + e * x3, a * y0 + b * y1 + c * y2 + e * y3]);
  }
  return pts;
}

const fmtH = (v) => String(roundHalfEven(v));
const round1 = (v) => Math.round(v * 10) / 10;

function mergedPath(lines, tol, per = 10, smooth = true) {
  const path = new CompactPath(per);
  let count = 0;
  for (let ln of lines) {
    ln = geo.simplify(ln, tol);
    if (ln.length < 2) continue;
    if (smooth) path.smooth(ln);
    else path.poly(ln);
    count += 1;
  }
  return count ? path.toString() : "";
}

function regionPath(F, level, tol, minlen, per = 10, minPoints = 4) {
  const path = new CompactPath(per);
  let count = 0;
  for (let ln of geo.isolines(F, level, xs, ys, true)) {
    ln = geo.simplify(ln, tol);
    if (ln.length >= minPoints && geo.length(ln) >= minlen) {
      path.smooth(ln);
      count += 1;
    }
  }
  return count ? path.toString() : "";
}

/** Gaussian smoothing of a polyline by arc length (for the camera track). */
function smoothTrack(pts, cum, sigma, step) {
  const total = cum[cum.length - 1];
  const out = [];
  for (let s = 0; s <= total + 1e-9; s += step) {
    let wx = 0;
    let wy = 0;
    let w = 0;
    for (let k = 0; k < pts.length; k += 1) {
      const ds = cum[k] - s;
      if (Math.abs(ds) > 3 * sigma) continue;
      const g = Math.exp(-0.5 * (ds / sigma) ** 2);
      wx += pts[k][0] * g;
      wy += pts[k][1] * g;
      w += g;
    }
    out.push([wx / w, wy / w]);
  }
  return out;
}

/**
 * The plate for the site. Options tune the re-inking; the defaults are the
 * values chosen against the comp at 1440 and 390 pixels.
 */
export function drawScene(t, options = {}) {
  const opt = {
    contourTol: 0.7,
    hachureStep: 6.4,
    hachureLength: 0.66,
    hachureMinSlope: 0.95,
    ...options,
  };
  const f = deriveFeatures(t);
  const { route, rl, es, slope, gx, gy, hz, lakeF } = t;
  const [c0, c1, , c3] = f.cps;
  const pa = f.peaks.a;
  const pb = f.peaks.b;

  // ---------------------------------------------------------------- lettering
  const texts = []; // [className, x, y, text, rotate, anchor, dy]
  const textPaths = []; // [className, id, guide d, text, startOffset]
  const ko = new Knockouts();
  // Each label's extent, for the camera's still frames: a name with its spot
  // height (and a summit's mark) is one label.
  const lettering = []; // { weight, until, boxes: [[x0, y0, x1, y1], ...] }
  const labelEntry = (weight, until = -1) => {
    const entry = { weight, until, boxes: [] };
    lettering.push(entry);
    return entry;
  };
  const addText = (cls, style, x, y, text, { rotate = 0, anchor = "start", dy = 0, into = null, weight = 1 } = {}) => {
    texts.push([cls, round1(x), round1(y), text, round1(rotate), anchor, dy]);
    const width = textWidth(text, style);
    ko.text(x, y, rotate, width, style, anchor, dy);
    const r = (rotate * Math.PI) / 180;
    const u = [Math.cos(r), Math.sin(r)];
    const shift = anchor === "middle" ? -width / 2 : anchor === "end" ? -width : 0;
    const o = [x - u[1] * dy, y + u[0] * dy];
    // The estimate can fall short (a bold "M" is wider than it allows) at the
    // free end of the line: allow for it there.
    const pad = LETTERING_SLACK * width;
    const [before, after] = anchor === "middle" ? [pad / 2, pad / 2] : anchor === "end" ? [pad, 0] : [0, pad];
    (into ?? labelEntry(weight)).boxes.push(lineBounds(o, u, shift - before, shift + width + after, style));
  };
  const addTextPath = (cls, style, id, guide, text, startOffset = 0, weight = LETTERING_WEIGHT.area) => {
    const pts = typeof guide === "string" ? cubicPoints(guide) : guide;
    const d = typeof guide === "string" ? guide : new CompactPath(10).smooth(guide).toString();
    const len = geo.length(pts);
    textPaths.push([cls, id, d, text, startOffset ? `${startOffset}%` : "0"]);
    const s0 = (len * startOffset) / 100;
    const width = textWidth(text, style);
    ko.textOnPath(pts, s0, width, style);
    // A name set on a curve is boxed piece by piece, so the boxes follow it.
    const entry = labelEntry(weight);
    for (let s = s0; s < s0 + width; s += GUIDED_PIECE) {
      const end = Math.min(s + GUIDED_PIECE, s0 + width);
      const [p0, t0] = geo.pointAt(pts, s);
      const [p1, t1] = geo.pointAt(pts, end);
      const a = lineBounds(p0, t0, 0, 0, style);
      const b = lineBounds(p1, t1, 0, 0, style);
      const c = lineBounds(p0, t0, 0, end - s, style);
      entry.boxes.push([
        Math.min(a[0], b[0], c[0]),
        Math.min(a[1], b[1], c[1]),
        Math.max(a[2], b[2], c[2]),
        Math.max(a[3], b[3], c[3]),
      ]);
    }
  };

  // contour labels, written uphill on index contours
  for (const [level, near] of CONTOUR_LABELS) {
    const lab = labelOn(t, f, level, near);
    if (lab) addText("m-clabel", LETTERING.clabel, lab.x, lab.y, lab.text, { rotate: lab.angle, anchor: "middle", dy: 3 });
  }
  // the sheet's grid references, along the top and left edges
  for (let n = 0, x = 60; x < W; n += 1, x += 200) {
    addText("m-coord", LETTERING.coord, x + 4, 13, String(594 + n));
  }
  for (let n = 0, y = 90; y < 600; n += 1, y += 200) {
    addText("m-coord", LETTERING.coord, 6, y - 4, String(121 - n));
  }

  // toponyms: written by hand, positioned on the generated ground
  const streamGuide = geo
    .simplify(
      f.stream.filter((p) => 150 < p[0] && p[0] < 520),
      0.8,
    )
    .map((p) => [p[0] + 7, p[1] + 14]);
  const { name, water, area } = LETTERING_WEIGHT;
  addTextPath("m-water-name", LETTERING.water, "trail-tp-stream", streamGuide, "Event Stream", 18, area);
  addTextPath("m-area-name forest", LETTERING.area, "trail-tp-forest", "M150 566 C 250 520, 350 520, 452 548", "Dependency Forest", 2);
  addTextPath("m-area-name rock", LETTERING.area, "trail-tp-ridge", "M1166 348 C 1210 386, 1262 440, 1306 498", "Backbone Ridge", 0);
  addTextPath("m-area-name far", LETTERING.far, "trail-tp-prod", "M1196 78 C 1240 60, 1290 46, 1340 40", "Production", 0);
  addTextPath("m-area-name", LETTERING.area, "trail-tp-basin", "M800 516 C 850 500, 910 486, 968 470", "Staging Basin", 0);
  addText("m-water-name", LETTERING.water, LAKE[0] - 36, LAKE[1] + 46, "Data Lake", { weight: water });
  addText("m-spot water", LETTERING.spot, LAKE[0] + 1, LAKE[1] + 5, fmtH(LAKE_LEVEL), { anchor: "middle", weight: water });
  const glacier = labelEntry(water);
  addText("m-water-name ice", LETTERING.ice, 1066, 63, "Legacy", { into: glacier });
  addText("m-water-name ice", LETTERING.ice, 1062, 78, "Glacier", { into: glacier });
  // a summit's name and its spot height are one label; its mark counts apart,
  // for less (a frame may show the mark and leave the name out)
  const summit = (peak) => {
    labelEntry(LETTERING_WEIGHT.minor).boxes.push([peak.x - 4.4, peak.y - 4.5, peak.x + 4.4, peak.y + 3.1]);
    return labelEntry(name);
  };
  const monolith = summit(pa);
  const bastion = summit(pb);
  addText("m-peak-name", LETTERING.name, pa.x - 14, pa.y - 3, "Monolith", { anchor: "end", into: monolith });
  addText("m-spot", LETTERING.spot, pa.x - 14, pa.y + 11, fmtH(pa.alt), { anchor: "end", into: monolith });
  addText("m-peak-name", LETTERING.name, pb.x + 9, pb.y - 2, "The Bastion", { into: bastion });
  addText("m-spot", LETTERING.spot, pb.x + 9, pb.y + 12, fmtH(pb.alt), { into: bastion });
  const localhost = labelEntry(name);
  addText("m-place-name", LETTERING.name, 16, 699, "Localhost", { into: localhost });
  addText("m-spot", LETTERING.spot, 16, 713, fmtH(c0.alt), { into: localhost });
  const hut = labelEntry(name);
  addText("m-cp-name", LETTERING.name, c1.x - 21, c1.y - 23, "Cache Hut", { anchor: "end", into: hut });
  addText("m-spot", LETTERING.spot, c1.x - 21, c1.y - 9, fmtH(c1.alt), { anchor: "end", into: hut });
  const pass = labelEntry(name);
  addText("m-cp-name", LETTERING.name, c3.x - 16, c3.y - 13, "Release Pass", { anchor: "end", into: pass });
  addText("m-spot", LETTERING.spot, c3.x - 16, c3.y + 1, fmtH(c3.alt), { anchor: "end", into: pass });

  // the bands' time labels go with their bands (they fade together); the last
  // band stays, so its label is knocked out of the hachures like the rest
  const shadeLabels = f.shadowFields.map(([label, field], n) => {
    const lab = isoLabel(field, SHADOW_LABEL_PROBES[n]);
    if (!lab || geo.dist([lab.x, lab.y], PASS) <= 40) return null;
    const last = n === SUNS.length - 1;
    const width = textWidth(label, LETTERING.slabel);
    if (last) {
      ko.text(lab.x, lab.y, lab.angle, width, LETTERING.slabel, "middle", -3);
    }
    // A time label counts for the camera until its band lifts (at its time).
    const [hours, minutes] = label.split(":").map(Number);
    const r = (round1(lab.angle) * Math.PI) / 180;
    const u = [Math.cos(r), Math.sin(r)];
    const o = [round1(lab.x) + u[1] * 3, round1(lab.y) - u[0] * 3];
    const half = (width * (1 + LETTERING_SLACK)) / 2;
    labelEntry(LETTERING_WEIGHT.minor, last ? -1 : hours * 60 + minutes).boxes.push(
      lineBounds(o, u, -half, half, LETTERING.slabel),
    );
    return [round1(lab.x), round1(lab.y), round1(lab.angle), label];
  });

  // ---------------------------------------------------------------- keep clear
  // The marks on the route that the runner's readout should not cover as it
  // travels: the two checkpoint rings, the start, the pass with its flag, the
  // hut. (The lettering is measured from the drawn plate when it is laid out:
  // see trailJourney.ts.)
  const keepClear = [];
  for (const c of [c1, f.cps[2]]) keepClear.push([c.x - 11, c.y - 11, c.x + 11, c.y + 11]);
  keepClear.push([c0.x - 9, c0.y - 9, c0.x + 9, c0.y + 9]);
  keepClear.push([c3.x - 9, c3.y - 30, c3.x + 17, c3.y + 9]);
  keepClear.push([c1.x - 19, c1.y - 20, c1.x - 7, c1.y - 8]);

  // ---------------------------------------------------------------- hachures, scree
  const r = defaultRng(5);
  const hachures = new CompactPath(10);
  let hachureCount = 0;
  for (const name of ["rock", "rock idx"]) {
    for (const ln of f.groups[name]) {
      for (const p of geo.resample(ln, opt.hachureStep).slice(1, -1)) {
        const s = bilinear(slope, p[0], p[1]);
        const jitter = r.uniform(0.7, 1.05);
        if (s < opt.hachureMinSlope) continue;
        const g = [bilinear(gx, p[0], p[1]), bilinear(gy, p[0], p[1])];
        const n = Math.hypot(g[0], g[1]) || 1;
        const L = Math.min(7.0, (INTERVAL / n) * opt.hachureLength) * jitter;
        const q = [p[0] - (g[0] / n) * L, p[1] - (g[1] / n) * L];
        const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (ko.hits(p) || ko.hits(q) || ko.hits(mid)) continue;
        hachures.moveTo(p);
        hachures.lineBy([(-g[0] / n) * L, (-g[1] / n) * L]);
        hachureCount += 1;
      }
    }
  }
  const scree = new CompactPath(10);
  for (let k = 0; k < 9000; k += 1) {
    const px = r.uniform(0, W);
    const py = r.uniform(0, H);
    const s = bilinear(slope, px, py);
    const z = hz([px, py]);
    if (0.6 < s && s < 0.9 && z > 2080 && !f.icef([px, py]) && bilinear(f.forest, px, py) < -30 && !ko.hits([px, py])) {
      scree.moveTo([px, py]);
      scree.lineBy([0.1, 0]);
    }
  }

  // ---------------------------------------------------------------- the static layer
  const map = []; // [className, d, evenOdd]
  map.push(["m-forest", regionPath(f.forest, 0, 0.9, 50), 1]);
  map.push(["m-ice", regionPath(f.ice, 40, 0.9, 40), 1]);
  map.push(["m-lake", regionPath(lakeF, 0, 0.35, 0), 1]);
  const shadePaths = f.shadowFields.map(([, field]) => {
    const path = new CompactPath(1);
    for (let ln of geo.isolines(field, 0.5, xs, ys, true)) {
      ln = geo.simplify(ln, 1.1);
      if (ln.length >= 5 && geo.length(ln) > 70) path.smooth(ln);
    }
    return path.toString();
  });
  map.push(["m-shadow", shadePaths[SUNS.length - 1], 1]);
  const grid = new CompactPath(1);
  for (let x = 60 - 200; x < W + PAD; x += 200) {
    if (x < -PAD) continue;
    grid.poly([
      [x, -PAD],
      [x, H + PAD],
    ]);
  }
  for (let y = 90 - 200; y < H + PAD; y += 200) {
    if (y < -PAD) continue;
    grid.poly([
      [-PAD, y],
      [W + PAD, y],
    ]);
  }
  map.push(["m-grid", grid.toString(), 0]);
  for (const name of ["soil", "rock", "ice", "soil idx", "rock idx", "ice idx"]) {
    const tol = name.startsWith("soil") ? opt.contourTol : 0.55;
    const d = mergedPath(f.groups[name], tol);
    if (d) map.push([`m-c ${name}`, d, 0]);
  }
  map.push(["m-hachure", hachures.toString(), 0]);
  map.push(["m-scree", scree.toString(), 0]);
  map.push(["m-stream main", mergedPath([f.stream], 0.5), 0]);
  map.push(["m-stream", mergedPath([...f.tribs, f.inlet], 0.7), 0]);
  map.push(["m-lake-edge", mergedPath(f.lakeEdge, 0.3), 0]);
  const falls = new CompactPath(10);
  for (const [p, nrm] of f.falls) {
    falls.poly([
      [p[0] - nrm[0] * 4, p[1] - nrm[1] * 4],
      [p[0] + nrm[0] * 4, p[1] + nrm[1] * 4],
    ]);
  }
  map.push(["m-falls", falls.toString(), 0]);
  map.push(["m-track", "M-10 752C20 748 48 742 70 734S92 724 96 722", 0]);
  const buildings = new CompactPath(10);
  for (const [bx, by, bw, bh, rot] of [
    [84, 708, 7, 5, -14],
    [101, 706, 6, 5, 8],
    [110, 716, 8, 5, -10],
    [78, 724, 6, 5, 20],
    [92, 733, 7, 4.5, -6],
    [121, 706, 5, 4, 12],
  ]) {
    const a = (rot * Math.PI) / 180;
    const corner = (dx, dy) => [bx + dx * Math.cos(a) - dy * Math.sin(a), by + dx * Math.sin(a) + dy * Math.cos(a)];
    buildings.poly([corner(-bw / 2, -bh / 2), corner(bw / 2, -bh / 2), corner(bw / 2, bh / 2), corner(-bw / 2, bh / 2)], true);
  }
  const hx = c1.x - 13;
  const hy = c1.y - 13;
  buildings.poly(
    [
      [hx - 4, hy + 3],
      [hx + 4, hy + 3],
      [hx + 4, hy - 2],
      [hx, hy - 5.4],
      [hx - 4, hy - 2],
    ],
    true,
  );
  map.push(["m-building", buildings.toString(), 0]);

  // the route and its kilometre ticks are not on this layer: the journey
  // layer draws them from trailRoute.ts, so they show before the map arrives
  const kept = geo.simplify(
    route.map((p, i) => [p[0], p[1], i]),
    0.22,
  );
  const routeD = new CompactPath(10).poly(kept).toString();
  const ticks = new CompactPath(10);
  for (const { p, tg } of f.ticks) {
    ticks.poly([
      [p[0] - tg[1] * 4.2, p[1] + tg[0] * 4.2],
      [p[0] + tg[1] * 4.2, p[1] - tg[0] * 4.2],
    ]);
  }
  map.push([
    "m-summit",
    new CompactPath(10)
      .poly(
        [
          [pa.x, pa.y - 4.5],
          [pa.x + 4.4, pa.y + 3.1],
          [pa.x - 4.4, pa.y + 3.1],
        ],
        true,
      )
      .poly(
        [
          [pb.x, pb.y - 4.5],
          [pb.x + 4.4, pb.y + 3.1],
          [pb.x - 4.4, pb.y + 3.1],
        ],
        true,
      )
      .toString(),
    0,
  ]);

  // ---------------------------------------------------------------- route data
  const total = rl[rl.length - 1];
  const routePoints = kept.map(([x, y, i]) => [round1(x), round1(y), round1(rl[i])]);
  const profile = [];
  for (let i = 0; i < route.length; i += 6) profile.push([round1(rl[i]), round1(es[i])]);
  profile.push([round1(total), round1(es[es.length - 1])]);
  const keptCum = kept.map(([, , i]) => rl[i]);
  const track = smoothTrack(
    kept.map(([x, y]) => [x, y]),
    keptCum,
    70,
    12,
  ).map(([x, y]) => [round1(x), round1(y)]);

  const data = {
    unitsPerKm: 1000 / M_PER_PX,
    length: round1(total),
    climb: Math.round(t.dplus),
    descent: Math.round(t.dminus),
    checkpoints: f.cps.map((c) => ({
      id: c.id,
      name: c.name,
      x: round1(c.x),
      y: round1(c.y),
      distance: round1(rl[c.i]),
      altitude: round1(c.alt),
    })),
    peaks: [
      { name: "Monolith", x: pa.x, y: pa.y, altitude: Math.round(pa.alt) },
      { name: "The Bastion", x: pb.x, y: pb.y, altitude: Math.round(pb.alt) },
    ],
    ticks: f.ticks.map(({ km, p }) => ({ km, x: round1(p[0]), y: round1(p[1]) })),
    suns: SUNS.map(([time, azimuth, altitude]) => ({ time, azimuth, altitude })),
    routePath: routeD,
    ticksPath: ticks.toString(),
    routePoints,
    profile,
    track,
    trackStep: 12,
    keepClear: keepClear.map((box) => box.map((v) => Math.round(v))),
    // whole units, rounded outwards, kept on the sheet
    lettering: lettering.map(({ weight, until, boxes }) => ({
      weight,
      until,
      boxes: boxes.flatMap(([x0, y0, x1, y1]) => [
        Math.max(Math.floor(x0), LETTERING_AREA[0]),
        Math.max(Math.floor(y0), LETTERING_AREA[1]),
        Math.min(Math.ceil(x1), LETTERING_AREA[2]),
        Math.min(Math.ceil(y1), LETTERING_AREA[3]),
      ]),
    })),
  };

  return {
    map,
    texts,
    textPaths,
    shades: SUNS.slice(0, -1).map(([time], n) => ({ time, d: shadePaths[n], label: shadeLabels[n] })),
    lastShadeLabel: shadeLabels[SUNS.length - 1],
    data,
    stats: { hachures: hachureCount },
  };
}
