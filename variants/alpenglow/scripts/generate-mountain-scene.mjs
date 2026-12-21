// Generates the static geometry of the Trail home hero: a mountain at first
// light, seven tonal layers without outlines, one warm trail with a single
// switchback, two checkpoints and a flag at the pass.
//
// Every shape is authored from a handful of hand-placed control points; a
// seeded pass adds roughness (midpoint displacement) and haze (Chaikin corner
// cutting), and the result is written as plain path strings. The output is
// committed, so the app never runs this code: re-run it only to change the art.
//
//   node scripts/generate-mountain-scene.mjs
//
// Coordinate system: a 1920 x 1080 scene anchored bottom-right. Shapes run far
// to the left of x = 0 (ultra-wide windows, landscape phones) and below
// y = 1080 (the camera lifts the ground), so no frame or camera move can
// uncover an edge. The sky runs above y = 0 for the portrait framing.
//
// The ranges, the massif, the trees, the trail and the stars reproduce the
// Alpenglow comp (its seeds and control points, unchanged for x >= -1500).
// What the site adds: the ground continues to x = -2200; the trail is also cut
// into short steps, each lit by its own opacity as the runner passes; the
// checkpoints are placed here rather than in the browser; and each framing
// keeps only the stars clear of its hero text (see COPY_ZONES).

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUTPUT = join(
  dirname(fileURLToPath(import.meta.url)),
  "../src/shared/components/parallax/mountainSceneGeometry.ts",
);

/** The comp's left edge. Everything left of it is the site's extension. */
const LEFT = -1500;
const FAR_LEFT = -2200;
const RIGHT = 2040;
const FLOOR = 1500;

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One decimal for what is drawn small (trees, stars, the trail). */
const r1 = (value) => String(Math.round(value * 10) / 10);
/** Whole units for the large tonal planes: a tenth of a unit is invisible. */
const r0 = (value) => String(Math.round(value));
const pt1 = ([x, y]) => `${r1(x)} ${r1(y)}`;
const pt0 = ([x, y]) => `${r0(x)} ${r0(y)}`;

/** Midpoint displacement that keeps the control points. */
function roughen(control, { iterations = 4, roughness = 0.22, decay = 0.6, seed = 1, xJitter = 0.18 }) {
  const random = mulberry32(seed);
  let points = control.map(([x, y]) => [x, y]);
  let amount = roughness;
  for (let pass = 0; pass < iterations; pass += 1) {
    const next = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const [ax, ay] = points[i];
      const [bx, by] = points[i + 1];
      const length = Math.hypot(bx - ax, by - ay);
      next.push(points[i], [
        (ax + bx) / 2 + (random() - 0.5) * length * amount * xJitter,
        (ay + by) / 2 + (random() - 0.5) * length * amount,
      ]);
    }
    next.push(points[points.length - 1]);
    points = next;
    amount *= decay;
  }
  return points;
}

/** Chaikin corner cutting: haze softens the far ranges. Keeps both ends. */
function soften(points, passes = 1) {
  let current = points;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = [current[0]];
    for (let i = 0; i < current.length - 1; i += 1) {
      const [ax, ay] = current[i];
      const [bx, by] = current[i + 1];
      next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    next.push(current[current.length - 1]);
    current = next;
  }
  return current;
}

/**
 * Drops the points that a straight line would replace within `tolerance`
 * scene units (Ramer-Douglas-Peucker). The softened ranges carry thousands of
 * points a few units apart; at the scene's largest scale (1.4 px per unit) a
 * third of a unit does not show.
 */
function simplify(points, tolerance = 0.35) {
  if (points.length < 3) {
    return points;
  }
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop();
    const [ax, ay] = points[first];
    const [bx, by] = points[last];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    let farthest = -1;
    let distance = tolerance;
    for (let i = first + 1; i < last; i += 1) {
      const [px, py] = points[i];
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length;
      if (d > distance) {
        distance = d;
        farthest = i;
      }
    }
    if (farthest !== -1) {
      keep[farthest] = 1;
      stack.push([first, farthest], [farthest, last]);
    }
  }
  return points.filter((_, index) => keep[index] === 1);
}

const closeDown = (points, floor = FLOOR) => {
  const simple = simplify(points);
  const first = simple[0];
  const last = simple[simple.length - 1];
  return `M${simple.map(pt0).join("L")}L${r0(last[0])} ${floor}L${r0(first[0])} ${floor}Z`;
};
const openLine = (points) => `M${simplify(points, 0.25).map(pt1).join("L")}`;

/** Height of a polyline at x (linear). */
function yAt(points, x) {
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    if (x >= ax && x <= bx) {
      return ay + ((x - ax) / (bx - ax || 1)) * (by - ay);
    }
  }
  return points[points.length - 1][1];
}

/**
 * The site's extension of a range to FAR_LEFT: its own seed, so the comp's
 * part of the range is drawn exactly as in the comp. Both parts share the
 * point at LEFT.
 */
function extend(extensionControl, compPoints, { seed, roughness = 0.18, passes = 0 }) {
  const extension = soften(roughen(extensionControl, { iterations: 4, roughness, seed }), passes);
  return [...extension.slice(0, -1), ...compPoints];
}

/** A conifer as one closed silhouette: a spire of slightly uneven tiers. */
function conifer(x, base, height, random, lean = 0) {
  const tiers = Math.max(4, Math.round(height / 13));
  const right = [];
  const left = [];
  for (let i = 1; i <= tiers; i += 1) {
    const t = i / tiers;
    const y = base - height + t * height;
    const width = Math.pow(t, 0.82) * height * (0.2 + random() * 0.035);
    const tuck = width * (0.42 + random() * 0.12);
    const dx = lean * (1 - t) * height;
    right.push([x + dx + width, y], [x + dx + tuck, y - height * 0.012]);
    left.push([x + dx - width * (0.94 + random() * 0.1), y], [x + dx - tuck, y - height * 0.012]);
  }
  right.pop();
  left.pop();
  const top = [x + lean * height, base - height];
  return `M${pt1(top)}L${right.map(pt1).join("L")}L${left.reverse().map(pt1).join("L")}Z`;
}

// ---------------------------------------------------------------------------
// Far ranges: two hazy silhouettes behind the massif.
// ---------------------------------------------------------------------------

const farA = extend(
  [[FAR_LEFT, 612], [-2010, 590], [-1760, 618], [LEFT, 632]],
  soften(
    roughen(
      [
        [LEFT, 632], [-1180, 596], [-900, 624], [-640, 584], [-380, 616], [-120, 590], [150, 622],
        [400, 596], [640, 626], [880, 600], [1120, 628], [1330, 604], [1560, 624], [1800, 600], [RIGHT, 618],
      ],
      { iterations: 4, roughness: 0.16, seed: 11 },
    ),
    2,
  ),
  { seed: 12, roughness: 0.16, passes: 2 },
);

const farB = extend(
  [[FAR_LEFT, 676], [-1990, 652], [-1740, 682], [LEFT, 690]],
  soften(
    roughen(
      [
        [LEFT, 690], [-1240, 664], [-980, 640], [-760, 676], [-520, 650], [-300, 690], [-60, 648], [130, 630],
        [330, 668], [520, 690], [720, 652], [900, 684], [1080, 704], [RIGHT, 720],
      ],
      { iterations: 4, roughness: 0.2, seed: 23 },
    ),
    1,
  ),
  { seed: 24, roughness: 0.2, passes: 1 },
);

// ---------------------------------------------------------------------------
// The massif: one high summit, a lower twin on each shoulder. Crisp, because
// it is the only range the first light has reached.
// ---------------------------------------------------------------------------

const massifControl = [
  [700, 770], [840, 724], [950, 676], [1040, 646], [1120, 594], [1176, 552], [1230, 500], [1272, 450],
  [1296, 424], [1322, 458], [1350, 436], [1390, 360], [1432, 302], [1460, 264], [1484, 234], [1504, 270],
  [1528, 318], [1550, 352], [1572, 334], [1594, 316], [1618, 362], [1646, 420], [1684, 480], [1730, 534],
  [1790, 590], [1880, 640], [RIGHT, 670],
];
const MASSIF_ITERATIONS = 3;
const massif = roughen(massifControl, { iterations: MASSIF_ITERATIONS, roughness: 0.2, decay: 0.62, seed: 5, xJitter: 0.3 });
const massifIndex = (controlIndex) => controlIndex * 2 ** MASSIF_ITERATIONS;

/**
 * A sunlit face: the silhouette from a summit down its right-hand side, closed
 * by a spine that drops from the summit inside the mountain. Each face lies
 * inside the massif, so it needs no clip.
 */
function litFace(fromControl, toControl, spine) {
  const edge = massif.slice(massifIndex(fromControl), massifIndex(toControl) + 1);
  return `M${edge.map(pt1).join("L")}L${spine.map(pt1).join("L")}Z`;
}
const massifLit = [
  // main summit: the east ridge, down to the notch
  litFace(14, 17, [[1546, 400], [1516, 322], [1494, 262]]),
  // east summit and its long shoulder
  litFace(19, 23, [[1712, 548], [1654, 446], [1608, 346]]),
  // west summit
  litFace(8, 9, [[1334, 520], [1308, 452]]),
];
const SUMMIT = massifControl[14];

const midC = extend(
  [[FAR_LEFT, 748], [-1960, 726], [-1720, 756], [LEFT, 760]],
  soften(
    roughen(
      [
        [LEFT, 760], [-1200, 730], [-940, 752], [-700, 716], [-470, 742], [-250, 700], [-40, 730], [180, 746],
        [380, 708], [560, 688], [730, 724], [900, 752], [1060, 730], [1220, 700], [1360, 672], [1500, 690],
        [1640, 660], [RIGHT, 640],
      ],
      { iterations: 4, roughness: 0.22, seed: 41 },
    ),
    1,
  ),
  { seed: 42, roughness: 0.22, passes: 1 },
);

const midD = extend(
  [[FAR_LEFT, 790], [-1940, 808], [-1700, 784], [LEFT, 800]],
  roughen(
    [
      [LEFT, 800], [-1260, 812], [-1020, 786], [-800, 806], [-560, 770], [-330, 792], [-110, 776], [90, 800],
      [280, 826], [470, 850], [660, 880], [840, 910], [1040, 930], [RIGHT, 940],
    ],
    { iterations: 4, roughness: 0.16, seed: 57 },
  ),
  { seed: 58, roughness: 0.16 },
);

// ---------------------------------------------------------------------------
// The slope the trail climbs. Its crest is the skyline on the right; the pass
// is the shallow saddle where the trail meets it.
// ---------------------------------------------------------------------------

const PASS = { x: 1790, y: 526 };
const slopeControl = [
  [LEFT, 1078], [-900, 1070], [-420, 1058], [-80, 1042], [250, 1012], [520, 968], [800, 926], [1000, 886],
  [1180, 836], [1330, 778], [1440, 720], [1540, 666], [1640, 606], [1716, 556], [1762, 532], [PASS.x, PASS.y],
  [1830, 512], [1880, 480], [1930, 452], [RIGHT, 404],
];
const slopeComp = roughen(slopeControl, { iterations: 3, roughness: 0.1, decay: 0.55, seed: 77, xJitter: 0.1 });
const slope = extend([[FAR_LEFT, 1086], [-1850, 1082], [LEFT, 1078]], slopeComp, { seed: 78, roughness: 0.1 });
const slopeRim = slopeComp.filter(([x]) => x >= 1180);

const foreground = extend(
  [[FAR_LEFT, 1092], [-1850, 1088], [LEFT, 1090]],
  roughen(
    [
      [LEFT, 1090], [200, 1092], [700, 1088], [1040, 1082], [1240, 1066], [1420, 1040], [1580, 1018],
      [1740, 1000], [1880, 978], [RIGHT, 960],
    ],
    { iterations: 3, roughness: 0.12, seed: 91 },
  ),
  { seed: 92, roughness: 0.12 },
);

// ---------------------------------------------------------------------------
// The trail: one path, drawn once. A long, slightly wandering approach, one
// switchback, the last pitch to the pass.
// ---------------------------------------------------------------------------

const TRAIL_START = [-80, 1060];
const TRAIL_CURVES = [
  [[140, 1052], [330, 1040], [500, 1012]],
  [[640, 989], [730, 1000], [880, 978]],
  [[1010, 959], [1090, 936], [1200, 924]],
  [[1380, 904], [1570, 900], [1660, 868]],
  [[1730, 844], [1718, 816], [1650, 806]],
  [[1574, 795], [1500, 790], [1462, 770]],
  [[1430, 753], [1450, 734], [1500, 722]],
  [[1600, 698], [1702, 650], [1750, 590]],
  [[1768, 568], [1780, 546], [PASS.x, PASS.y]],
];
const cubics = TRAIL_CURVES.map((curve, index) => [
  index === 0 ? TRAIL_START : TRAIL_CURVES[index - 1][2],
  ...curve,
]);
const trail = `M${pt1(TRAIL_START)}${TRAIL_CURVES.map((curve) => `C${curve.map(pt1).join(" ")}`).join("")}`;

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function cubicPoint([p0, p1, p2, p3], t) {
  const a = lerp(p0, p1, t);
  const b = lerp(p1, p2, t);
  const c = lerp(p2, p3, t);
  return lerp(lerp(a, b, t), lerp(b, c, t), t);
}
/** De Casteljau: the part of a cubic between t0 and t1, as a cubic. */
function cubicPart(curve, t0, t1) {
  const split = ([p0, p1, p2, p3], t) => {
    const a = lerp(p0, p1, t);
    const b = lerp(p1, p2, t);
    const c = lerp(p2, p3, t);
    const d = lerp(a, b, t);
    const e = lerp(b, c, t);
    const f = lerp(d, e, t);
    return [[p0, a, d, f], [f, e, c, p3]];
  };
  const [head] = split(curve, t1);
  if (t0 <= 0) {
    return head;
  }
  return split(head, t0 / t1)[1];
}

// Arc length of each cubic, finely sampled.
const SAMPLES_PER_CUBIC = 400;
const arc = [];
let trailLength = 0;
cubics.forEach((curve, index) => {
  let previous = cubicPoint(curve, 0);
  if (index === 0) {
    arc.push({ index, t: 0, length: 0, point: previous });
  }
  for (let step = 1; step <= SAMPLES_PER_CUBIC; step += 1) {
    const t = step / SAMPLES_PER_CUBIC;
    const point = cubicPoint(curve, t);
    trailLength += Math.hypot(point[0] - previous[0], point[1] - previous[1]);
    arc.push({ index, t, length: trailLength, point });
    previous = point;
  }
});

/** Curve index and parameter at a distance along the trail. */
function locate(length) {
  const target = Math.min(Math.max(length, 0), trailLength);
  let hi = arc.findIndex((sample) => sample.length >= target);
  if (hi <= 0) {
    return { index: 0, t: 0 };
  }
  const a = arc[hi - 1];
  const b = arc[hi];
  const ratio = (target - a.length) / (b.length - a.length || 1);
  if (a.index !== b.index) {
    return { index: b.index, t: b.t * ratio };
  }
  return { index: a.index, t: a.t + (b.t - a.t) * ratio };
}

function pointAt(fraction) {
  const { index, t } = locate(fraction * trailLength);
  return cubicPoint(cubics[index], t);
}

/** The part of the trail between two distances, as one path of cubics. */
function trailPart(from, to) {
  const start = locate(from);
  const end = locate(to);
  const parts = [];
  for (let index = start.index; index <= end.index; index += 1) {
    const t0 = index === start.index ? start.t : 0;
    const t1 = index === end.index ? end.t : 1;
    if (t1 - t0 > 1e-6) {
      parts.push(cubicPart(cubics[index], t0, t1));
    }
  }
  return `M${pt1(parts[0][0])}${parts.map(([, c1, c2, p3]) => `C${pt1(c1)} ${pt1(c2)} ${pt1(p3)}`).join("")}`;
}

// The walked trace: equal steps, each lit by its own opacity once the runner
// has passed its start (scene-trail.css). A step is shorter than the runner
// is tall, so the trace grows with him without a visible jump.
const STEP = 22;
const stepCount = Math.ceil(trailLength / STEP);
const trailSteps = Array.from({ length: stepCount }, (_, index) => {
  const from = index * STEP;
  const to = Math.min(trailLength, from + STEP);
  return { at: Math.round((from / trailLength) * 1e5) / 1e5, d: trailPart(from, to) };
});

const CHECKPOINT_FRACTIONS = [0.4, 0.735];
const checkpoints = CHECKPOINT_FRACTIONS.map((at) => {
  const [x, y] = pointAt(at);
  return { at, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
});

// The route's profile, for the reading device: the trail at equal distances
// from the trailhead (at 0) to the pass (at 1), so a miniature can draw the
// same climb, or its elevation, without measuring a path in the browser.
const PROFILE_INTERVALS = 48;
const trailProfile = Array.from({ length: PROFILE_INTERVALS + 1 }, (_, index) => {
  const at = index / PROFILE_INTERVALS;
  const [x, y] = pointAt(at);
  return { at: Math.round(at * 1e5) / 1e5, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
});

// ---------------------------------------------------------------------------
// Trees: only where they give scale. A short stand on the near hill, a few in
// the foreground corner (filled with the page colour, like the foreground).
// ---------------------------------------------------------------------------

const treeRandom = mulberry32(303);
const hillTrees = [];
for (const [x, h] of [[-420, 30], [-392, 38], [-368, 27], [96, 30], [120, 40], [141, 33], [166, 26], [372, 36], [398, 46], [420, 31]]) {
  hillTrees.push(conifer(x, yAt(midD, x) + 4, h, treeRandom, 0));
}
const foregroundTrees = [];
for (const [x, h] of [[1748, 132], [1792, 206], [1840, 158], [1898, 262], [1950, 190], [2002, 236]]) {
  foregroundTrees.push(conifer(x, yAt(foreground, x) + 10, h, treeRandom, 0));
}

// ---------------------------------------------------------------------------
// Stars: sparse, three magnitudes, high and to the left. Dawn has already
// washed them out near the sun. One field for the three framings; each
// framing keeps the stars that are clear of its hero text (COPY_ZONES). The
// band under the header needs no zone: the stars' layer starts under the
// header (scene-trail.css).
// ---------------------------------------------------------------------------

/**
 * Where the hero title and tagline can be, in scene units, for each framing:
 * the envelope of their boxes, with 14px of margin, measured in the browser
 * at 42 windows from 320 x 568 to 3440 x 1440, in English and in French
 * (scene-trail.css places the copy; mountainFraming.ts chooses the framing).
 */
const COPY_ZONES = {
  // From the copy's top (23% of the stage, 248 units; 198 at the least, in
  // a 1280 x 560 window) to the end of the tagline (48% of the stage), as far
  // left as the widest window reaches.
  wide: [[-2200, 195, 1240, 560]],
  // Phones, then tablets and near-square windows.
  portrait: [
    [980, -245, 1920, 330],
    [80, -140, 1600, 185],
  ],
  low: [[-2200, -205, 760, 575]],
};

const starRandom = mulberry32(808);
function starField(count, { x0, x1, y0, y1, rMin, rMax, keepOut, random = starRandom }) {
  const dots = [];
  let guard = 0;
  while (dots.length < count && guard < count * 40) {
    guard += 1;
    const x = x0 + random() * (x1 - x0);
    const y = y0 + random() * (y1 - y0);
    if (keepOut(x, y)) {
      continue;
    }
    dots.push({ x, y, r: rMin + random() * (rMax - rMin) });
  }
  return dots;
}
const dawnKeepOut = (x, y) => y > 430 - Math.max(0, x - 900) * 0.42 || (x > 1250 && y > 60);
const farLeftRandom = mulberry32(809);
const starTiers = [
  [
    ...starField(9, { x0: LEFT, x1: 1500, y0: -760, y1: 300, rMin: 1.5, rMax: 2.1, keepOut: dawnKeepOut }),
    ...starField(2, { x0: FAR_LEFT, x1: LEFT, y0: -760, y1: 300, rMin: 1.5, rMax: 2.1, keepOut: dawnKeepOut, random: farLeftRandom }),
  ],
  [
    ...starField(34, { x0: LEFT, x1: 1700, y0: -780, y1: 380, rMin: 0.9, rMax: 1.4, keepOut: dawnKeepOut }),
    ...starField(7, { x0: FAR_LEFT, x1: LEFT, y0: -780, y1: 380, rMin: 0.9, rMax: 1.4, keepOut: dawnKeepOut, random: farLeftRandom }),
  ],
  [
    ...starField(70, { x0: LEFT, x1: 1800, y0: -790, y1: 420, rMin: 0.5, rMax: 0.9, keepOut: dawnKeepOut }),
    ...starField(14, { x0: FAR_LEFT, x1: LEFT, y0: -790, y1: 420, rMin: 0.5, rMax: 0.9, keepOut: dawnKeepOut, random: farLeftRandom }),
  ],
];
const drawStar = ({ x, y, r }) =>
  `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0`;
const visibleStars = (zones) =>
  starTiers.map((tier) =>
    tier.filter(({ x, y }) => !zones.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1)),
  );
const stars = Object.fromEntries(
  Object.entries(COPY_ZONES).map(([framing, zones]) => [
    framing,
    visibleStars(zones).map((tier) => tier.map(drawStar).join("")),
  ]),
);
/** The lowest point of each framing's field: the stars' layer ends there. */
const starsBottom = Object.fromEntries(
  Object.entries(COPY_ZONES).map(([framing, zones]) => [
    framing,
    Math.ceil(Math.max(...visibleStars(zones).flat().map(({ y, r }) => y + r)) + 2),
  ]),
);

// ---------------------------------------------------------------------------

const geometry = {
  bounds: { left: FAR_LEFT, right: RIGHT, floor: FLOOR },
  farA: closeDown(farA),
  farB: closeDown(farB),
  massif: closeDown(massif),
  massifLit,
  summit: { x: SUMMIT[0], y: SUMMIT[1] },
  midC: closeDown(midC),
  midD: closeDown(midD),
  hillTrees: hillTrees.join(""),
  slope: closeDown(slope),
  slopeRim: openLine(slopeRim),
  foreground: closeDown(foreground),
  foregroundTrees: foregroundTrees.join(""),
  trail,
  trailLength: Math.round(trailLength * 10) / 10,
  /** Each step's start, as a share of the whole trail; `stepShare` is one step. */
  trailSteps,
  stepShare: Math.round((STEP / trailLength) * 1e5) / 1e5,
  checkpoints,
  trailProfile,
  pass: PASS,
  sun: { x: 1864, y: 526, r: 46 },
  stars,
  starsBottom,
};

const banner = `// Generated by scripts/generate-mountain-scene.mjs. Do not edit by hand:
// change the control points in the script and re-run it.
`;

/** Writes each small object of numbers (a point, a checkpoint) on one line. */
const onePointPerLine = (json) =>
  json.replace(/\{\n(?:\s+"\w+": -?[\d.]+,?\n)+\s*\}/g, (block) =>
    `{ ${block.slice(1, -1).trim().split(/,?\n\s*/).join(", ")} }`,
  );

writeFileSync(
  OUTPUT,
  `${banner}
export const MOUNTAIN_SCENE_GEOMETRY = ${onePointPerLine(JSON.stringify(geometry, null, 2))} as const;
`,
);

console.log(
  `Wrote ${OUTPUT}: trail ${trailLength.toFixed(1)} units, ${stepCount} steps, checkpoints ${checkpoints
    .map(({ x, y }) => `${x},${y}`)
    .join(" ")}, stars ${Object.entries(stars)
    .map(([framing, tiers]) => `${framing} ${tiers.map((d) => d.split("M").length - 1).join("/")}`)
    .join(", ")}`,
);
