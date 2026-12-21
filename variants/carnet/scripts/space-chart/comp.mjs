// The design comp's own SVG of the chart, written from drawChart() exactly as
// `sky.py` writes it, with its data file (`space.json`). Only used to check
// the port: `generate-space-scene.mjs --catalogue DIR --comp OUT` reproduces
// the comp's data, and its SVG but for 7 ring and band arcs whose vertices
// move by less than 0.17px (see the header of generate-space-scene.mjs).

import { fixed, fixed1, num as f } from "./numeric.mjs";

const SHIP =
  '<path class="fin" d="M-7 -4.2L-17 -11.5L-13.5 -4Z"/><path class="fin" d="M-7 4.2L-17 11.5L-13.5 4Z"/>' +
  '<path class="nozzle" d="M-12 -2.8L-16.5 -4.2V4.2L-12 2.8Z"/>' +
  '<path class="hull" d="M21 0C14 -4.9 1 -5.5 -12 -4.4V4.4C1 5.5 14 4.9 21 0Z"/>' +
  '<path class="band" d="M-3 -5.1V5.1M0 -5.2V5.2"/><circle class="port" cx="8" cy="0" r="1.7"/>';

/** Python's str() of a float that is written as is (the ship's scale). */
const pyFloat = (v) => (Number.isInteger(v) ? `${v}.0` : String(v));

const pathOf = (layer) => {
  if (layer.circle) {
    const { cx, cy, r } = layer.circle;
    return `<circle class="${layer.cls}" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/>`;
  }
  const id = layer.id ? `id="${layer.id}" ` : "";
  const rule = layer.evenOdd ? ' fill-rule="evenodd"' : "";
  return `<path ${id}class="${layer.cls}"${rule} d="${layer.d}"/>`;
};

export function writeComp(chart) {
  const svg = [];
  const A = (s) => svg.push(s);
  const { layers, dso, course } = chart;

  A('<g class="s-far">');
  for (const layer of layers.filter((l) => l.group === "far")) A(pathOf(layer));
  A(
    `<g class="s-dso"><circle cx="${f(dso.m42[0])}" cy="${f(dso.m42[1])}" r="6.5"/>` +
      `<circle cx="${f(dso.m35[0])}" cy="${f(dso.m35[1])}" r="5"/>` +
      `<rect x="${f(dso.m1[0] - 3)}" y="${f(dso.m1[1] - 3)}" width="6" height="6"/></g>`,
  );
  A("</g>");

  A('<g class="s-labels">');
  for (const label of chart.labels) {
    if (label.cls === "s-coord ecl") {
      A(`<text class="s-coord ecl" x="${f(label.x)}" y="${f(label.y)}" text-anchor="middle">${label.text}</text>`);
    } else if (label.xText) {
      A(`<text class="s-coord" x="${label.xText}" y="${f(label.y)}">${label.text}</text>`);
    } else {
      A(`<text class="s-coord" x="${f(label.x)}" y="${label.yText}">${label.text}</text>`);
    }
  }
  const el = chart.eclipticLabel;
  A(`<text class="s-line-name" dy="-6"><textPath href="#${el.href}" startOffset="${el.offsetText}">${el.text}</textPath></text>`);
  for (const c of chart.constellations) {
    A(`<text class="s-const" x="${f(c.x)}" y="${f(c.y)}" text-anchor="middle">${c.text}</text>`);
  }
  for (const s of chart.starLabels) {
    if (s.cls === "s-star-name") {
      A(`<text class="s-star-name" x="${f(s.x)}" y="${f(s.y)}" text-anchor="${s.anchor}">${s.text}</text>`);
    } else {
      A(`<text class="s-bayer" x="${f(s.x)}" y="${f(s.y)}">${s.text}</text>`);
    }
  }
  for (const d of chart.dsoLabels) A(`<text class="s-dso-name" x="${f(d.x)}" y="${f(d.y)}">${d.text}</text>`);
  A("</g>");

  A('<g class="s-planet">');
  for (const layer of layers.filter((l) => l.group === "planet")) A(pathOf(layer));
  A("</g>");

  const pp = course.periapsis;
  A('<g class="s-course">');
  A(`<path class="s-course-halo" d="${course.d}"/>`);
  A(`<path class="s-course-plan" d="${course.d}"/>`);
  A(`<path id="space-course" class="s-course-done wide" d="${course.flown}"/>`);
  A(`<path class="s-course-done compact" d="${course.flownCompact}"/>`);
  A(`<path class="s-course-ticks" d="${course.ticks}"/>`);
  A(`<path class="s-peri" d="${course.periLine}"/>`);
  A(`<circle class="s-peri-dot" cx="${f(pp.x)}" cy="${f(pp.y)}" r="2.6"/>`);
  A(`<text class="s-readout" x="${f(pp.x + 12)}" y="${f(pp.y + 16)}">PERIAPSIS \u00b7 ${fixed(course.periapsisRadius, 2)} R</text>`);
  for (const fix of course.fixes) {
    A(`<g class="s-fix" transform="translate(${f(fix.x)} ${f(fix.y)})"><circle r="9.2"/><text dy="3.7">${fix.n}</text></g>`);
    A(`<text class="s-readout fix" x="${f(fix.x)}" y="${f(fix.y + 25)}" text-anchor="middle">LOG 00${fix.n}</text>`);
  }
  for (const cls of ["wide", "compact"]) {
    const ship = course.ships[cls];
    A(
      `<g class="s-ship ${cls}" transform="translate(${f(ship.x)} ${f(ship.y)}) rotate(${fixed1(ship.angle)}) scale(${pyFloat(ship.scale)})">${SHIP}</g>`,
    );
  }
  const sp = course.ships.wide;
  A(
    `<g class="s-ship-label wide" transform="translate(${f(sp.x)} ${f(sp.y)})"><path class="s-leader" d="M4 -9L16 -27h96"/>` +
      `<text class="s-readout" x="20" y="-32">T+00:00 \u00b7 ${fixed1(course.shipRadius)} R</text></g>`,
  );
  A("</g>");

  const compact = course.ships.compact;
  const data = {
    planet: chart.planet,
    ship: { x: sp.x, y: sp.y, angle: sp.angle },
    periapsis: { x: pp.x, y: pp.y },
    fixes: course.fixes.map((fx) => ({ n: fx.n, x: fx.x, y: fx.y })),
    compact: {
      x: compact.x,
      y: compact.y,
      r: Math.hypot(compact.x - chart.planet.x, compact.y - chart.planet.y) / chart.planet.r,
    },
    ship_r: course.shipRadius,
    peri_r: course.periapsisRadius,
    stars: chart.starCount,
    labelled: chart.starLabels.filter((s) => s.cls === "s-star-name").length,
    // Every twelfth point of the course, as `round(v, 1)` writes it.
    course: course.points.filter((_, i) => i % 12 === 0).map(([x, y]) => [Number(fixed1(x)), Number(fixed1(y))]),
  };
  return { svg: svg.join("\n"), data };
}
