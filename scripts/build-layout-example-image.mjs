// Regenerate data/layout-example-image.json: the placeholder raster every layout example uses for its image placeholders
// (and the image-treatment fallback snippet). It is generated here (no photograph, no third-party asset) and dependency-free (zlib only).
//
// Contrast: an edge image or an image background can sit under the theme's light text, so the image is a dark
// navy gradient with a few slightly lighter shapes. Every pixel stays at or below MAX_LUMINANCE, so white and #F0F0F0 text
// keep at least WCAG AA (4.5:1) over any part of it. `--check` fails when the committed file is stale or too light.
//
//   node scripts/build-layout-example-image.mjs [--check]

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const root = path.resolve(import.meta.dirname, "..");
const target = path.join(root, "data/layout-example-image.json");
const WIDTH = 240;
const HEIGHT = 135;
// Contrast of #F0F0F0 (luminance 0.871) against the lightest pixel: (0.871 + 0.05) / (L + 0.05) >= 4.5 -> L <= 0.1547.
export const MAX_LUMINANCE = 0.15;

const linear = (channel) => {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
export const luminance = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

function pixels() {
  const data = Buffer.alloc((WIDTH * 3 + 1) * HEIGHT);
  for (let y = 0; y < HEIGHT; y += 1) {
    const row = y * (WIDTH * 3 + 1);
    data[row] = 0; // PNG filter: none
    for (let x = 0; x < WIDTH; x += 1) {
      const u = x / (WIDTH - 1);
      const v = y / (HEIGHT - 1);
      // Deep navy to indigo diagonal gradient.
      let r = 14 + 22 * (0.6 * u + 0.4 * v);
      let g = 28 + 34 * (0.6 * u + 0.4 * v);
      let b = 72 + 70 * (0.6 * u + 0.4 * v);
      // Two soft diagonal bands and a circle, a few steps lighter than the gradient (a placeholder, not a photograph).
      const band = (offset, width) => Math.max(0, 1 - Math.abs(u - v * 0.9 - offset) / width);
      const lift = 0.5 * band(0.25, 0.08) + 0.35 * band(0.6, 0.05);
      const circle = Math.max(0, 1 - Math.hypot((x - 175) / 45, (y - 47) / 45));
      const boost = 1 + lift * 0.35 + circle * 0.3;
      r *= boost;
      g *= boost;
      b *= boost;
      const at = row + 1 + x * 3;
      // Posterized (steps of 6) so the PNG stays small: it is embedded in every image layout example.
      const step = (value) => Math.min(255, Math.round(value / 6) * 6);
      data[at] = step(r);
      data[at + 1] = step(g);
      data[at + 2] = step(b);
    }
  }
  return data;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, body) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(body.length);
  const typed = Buffer.concat([Buffer.from(type, "latin1"), body]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typed));
  return Buffer.concat([length, typed, crc]);
}

export function build() {
  const raw = pixels();
  let lightest = 0;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const at = y * (WIDTH * 3 + 1) + 1 + x * 3;
      lightest = Math.max(lightest, luminance(raw[at], raw[at + 1], raw[at + 2]));
    }
  }
  if (lightest > MAX_LUMINANCE) throw new Error(`placeholder too light for light text: luminance ${lightest.toFixed(3)} > ${MAX_LUMINANCE}`);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { text: `${JSON.stringify(`data:image/png;base64,${png.toString("base64")}`)}\n`, lightest };
}

if (import.meta.url === `file:///${process.argv[1].replaceAll("\\", "/")}` || process.argv[1] === import.meta.filename) {
  const { text, lightest } = build();
  if (process.argv.includes("--check")) {
    const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
    if (current !== text) {
      console.error("data/layout-example-image.json is stale; run node scripts/build-layout-example-image.mjs.");
      process.exit(1);
    }
    console.log(`Layout example image is current (lightest pixel luminance ${lightest.toFixed(3)}).`);
  } else {
    fs.writeFileSync(target, text);
    console.log(`Wrote data/layout-example-image.json (${text.length} bytes, lightest pixel luminance ${lightest.toFixed(3)}).`);
  }
}
