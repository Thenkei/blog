// The star data the chart is drawn from.
//
// The full d3-celestial files (stars.6.json, starnames.json,
// constellations.lines.json, mw.json; https://github.com/ofrohn/d3-celestial,
// BSD 3-Clause, see data/LICENSE) are large; the chart needs a small part of
// them. `extractCatalogue` keeps that part, in the same order, so that the
// chart drawn from the extract is the chart drawn from the full files:
//
// - stars to magnitude 6 that project within 120 units of the sheet (the
//   comp plots them to 12 units, the site to its bleed);
// - their names (name, Bayer letter, constellation) when they have one;
// - the constellation figures with a vertex within 200 units of the sheet
//   (a segment is drawn when one of its ends is near);
// - the Milky Way outlines near the sheet, each with its layer number and
//   whether it is drawn inverted (its even-odd parity is decided on the full
//   outline, so the flag is kept with the rings that remain).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pymod } from "./numeric.mjs";
import { inside, parity, project } from "./sky.mjs";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/** Reads the full d3-celestial files, keeping only the fields the chart uses. */
export function readFullCatalogue(dir) {
  const stars = readJson(join(dir, "stars.6.json")).features.map((feature) => ({
    id: feature.id,
    mag: feature.properties.mag,
    lon: feature.geometry.coordinates[0],
    lat: feature.geometry.coordinates[1],
  }));
  const names = {};
  for (const [id, info] of Object.entries(readJson(join(dir, "starnames.json")))) {
    names[id] = { name: info.name ?? "", bayer: info.bayer ?? "", c: info.c ?? "" };
  }
  const lines = readJson(join(dir, "constellations.lines.json")).features.map((feature) => ({
    id: feature.id,
    lines: feature.geometry.coordinates,
  }));
  const milkyWay = readJson(join(dir, "mw.json")).features.map((feature, layer) => ({
    layer,
    rings: feature.geometry.coordinates.flat(1),
  }));
  return { stars, names, lines, milkyWay };
}

const projectLonLat = ([lon, lat]) => project(pymod(lon, 360), lat);

/** The part of the catalogue the chart draws (see the header). */
export function extractCatalogue(full) {
  const stars = full.stars.filter((star) => star.mag <= 6 && inside(project(pymod(star.lon, 360), star.lat), 120));
  const names = {};
  for (const star of stars) {
    const info = full.names[String(star.id)];
    if (info && (info.name || info.bayer)) names[String(star.id)] = info;
  }
  const lines = full.lines.filter((feature) =>
    feature.lines.some((line) => line.some((point) => inside(projectLonLat(point), 200))),
  );

  const offBand = project(40.0, -2.0);
  const milkyWay = [];
  for (const feature of full.milkyWay) {
    const rings = feature.rings.filter((ring) => ring.every((point) => projectLonLat(point) !== null));
    const projected = rings.map((ring) => ring.map(projectLonLat));
    const flip = parity(projected, offBand);
    const drawn = rings.filter((_, i) => flip || projected[i].some((p) => inside(p, 160)));
    if (drawn.length > 0) milkyWay.push({ layer: feature.layer, flip, rings: drawn });
  }
  return { stars, names, lines, milkyWay };
}

/** Writes the extract as compact JSON: one star, figure or ring per line. */
export function formatExtract(extract, source) {
  const out = [];
  out.push("{");
  out.push(`"source": ${JSON.stringify(source)},`);
  out.push('"stars": [');
  out.push(extract.stars.map((s) => JSON.stringify([s.id, s.mag, s.lon, s.lat])).join(",\n"));
  out.push("],");
  out.push('"names": {');
  out.push(
    Object.entries(extract.names)
      .map(([id, info]) => `${JSON.stringify(id)}: ${JSON.stringify([info.name, info.bayer, info.c])}`)
      .join(",\n"),
  );
  out.push("},");
  out.push('"lines": [');
  out.push(extract.lines.map((feature) => JSON.stringify([feature.id, feature.lines])).join(",\n"));
  out.push("],");
  out.push('"milkyWay": [');
  out.push(
    extract.milkyWay
      .map((feature) =>
        [`{"layer": ${feature.layer}, "flip": ${feature.flip}, "rings": [`, feature.rings.map((ring) => JSON.stringify(ring)).join(",\n"), "]}"].join(
          "\n",
        ),
      )
      .join(",\n"),
  );
  out.push("]");
  out.push("}");
  return `${out.join("\n")}\n`;
}

/** Reads the committed extract back into the shape drawChart takes. */
export function readExtract(path) {
  const raw = readJson(path);
  return {
    stars: raw.stars.map(([id, mag, lon, lat]) => ({ id, mag, lon, lat })),
    names: Object.fromEntries(Object.entries(raw.names).map(([id, [name, bayer, c]]) => [id, { name, bayer, c }])),
    lines: raw.lines.map(([id, lines]) => ({ id, lines })),
    milkyWay: raw.milkyWay,
  };
}
