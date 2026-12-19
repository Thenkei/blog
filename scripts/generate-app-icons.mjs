// Renders the install icons of the web app manifest from public/favicon.svg.
// Run by hand when the favicon changes: `npm run generate:icons`. The PNGs are
// committed, like the favicon they come from.
//
// Browsers do not accept an SVG as an install icon everywhere (Android wants a
// 192 and a 512 px PNG, iOS a 180 px one), and a launcher that masks icons to a
// circle needs artwork with nothing important in the outer 10%.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const outDir = path.join(publicDir, "icons");

const favicon = await readFile(path.join(publicDir, "favicon.svg"), "utf8");
const background = /<rect[^>]*fill="(#[0-9a-fA-F]{6})"/.exec(favicon)?.[1];
const defs = /<defs>[\s\S]*<\/defs>/.exec(favicon)?.[0];
const glyph = /<path[^>]*\/>/.exec(favicon)?.[0];
if (!background || !defs || !glyph) {
  throw new Error("public/favicon.svg no longer has the background, gradient and glyph this script reads.");
}

// The favicon's own shape: rounded tile on a transparent square.
const tile = Buffer.from(favicon);

// Full-bleed square, glyph scaled around the centre into the safe zone, for
// launchers that crop the icon themselves (maskable) and for iOS, which
// rounds the corners and fills transparency with black.
const fullBleed = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${defs}` +
    `<rect width="64" height="64" fill="${background}"/>` +
    `<g transform="translate(32 32) scale(0.82) translate(-32 -32)">${glyph}</g></svg>`,
);

const icons = [
  { name: "icon-192.png", source: tile, size: 192 },
  { name: "icon-512.png", source: tile, size: 512 },
  { name: "icon-maskable-512.png", source: fullBleed, size: 512 },
  { name: "apple-touch-icon.png", source: fullBleed, size: 180 },
];

await mkdir(outDir, { recursive: true });
for (const { name, source, size } of icons) {
  // density scales the vector before rasterising, so edges stay sharp.
  const png = await sharp(source, { density: (72 * size) / 64 })
    .resize(size, size)
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
  await writeFile(path.join(outDir, name), png);
  console.log(`${name}: ${size}x${size}, ${(png.length / 1024).toFixed(1)} KB`);
}
