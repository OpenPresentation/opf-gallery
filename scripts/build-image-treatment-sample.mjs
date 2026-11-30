#!/usr/bin/env node
// Generates the gallery's image-treatment sample assets without third-party
// dependencies or external photographs: a procedural lakeside landscape (RGB PNG)
// and the same lone tree as a transparent cut-out subject (RGBA PNG).
// The output is original PPTX.gallery work dedicated to the public domain (CC0-1.0).
// Run: node scripts/build-image-treatment-sample.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "data/image-treatment-sample.json");
// Byte-identical copies served at https://opf.gallery/samples/ for URL-referenced snippets.
const PUBLIC = path.join(ROOT, "public/samples");

const hex = (value) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((channel, i) => Math.round(channel + (b[i] - channel) * t));
const clamp = (t) => Math.max(0, Math.min(1, t));

// Shapes are tested at 4x4 sub-samples per pixel for smooth edges.
function coverage(inside, x, y) {
  let hits = 0;
  for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) if (inside(x + (sx + 0.5) / 4, y + (sy + 0.5) / 4)) hits++;
  return hits / 16;
}
const circle = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
function ridge(points) {
  // Area below a piecewise-linear skyline.
  return (x, y) => {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      if (x >= ax && x <= bx) return y >= ay + ((x - ax) / (bx - ax)) * (by - ay);
    }
    return false;
  };
}

// Tree geometry relative to its base point.
function tree(bx, by, s) {
  return [
    { shape: rect(bx - 5 * s, by - 70 * s, bx + 5 * s, by), color: hex("#3b2a22") },
    { shape: ellipse(bx, by - 150 * s, 58 * s, 62 * s), color: hex("#1f4d3a") },
    { shape: ellipse(bx - 34 * s, by - 104 * s, 44 * s, 36 * s), color: hex("#24583f") },
    { shape: ellipse(bx + 36 * s, by - 110 * s, 46 * s, 38 * s), color: hex("#2d6a4f") },
    { shape: ellipse(bx + 8 * s, by - 186 * s, 36 * s, 30 * s), color: hex("#40916c") },
  ];
}

function landscape(width, height) {
  const horizon = height * 0.62;
  const sky = [hex("#1d3557"), hex("#e76f51"), hex("#f4a261")];
  const water = [hex("#274c5e"), hex("#14213d")];
  const layers = [
    { shape: circle(width * 0.56, height * 0.5, height * 0.1), color: hex("#ffd166") },
    { shape: ridge([[0, height * 0.5], [width * 0.18, height * 0.36], [width * 0.34, height * 0.52], [width * 0.52, height * 0.4], [width * 0.7, height * 0.56], [width * 0.86, height * 0.44], [width, height * 0.54]]), color: hex("#6d597a") },
    { shape: ridge([[0, height * 0.6], [width * 0.12, height * 0.52], [width * 0.3, height * 0.63], [width * 0.46, height * 0.55], [width * 0.62, height * 0.64], [width, height * 0.58]]), color: hex("#355070") },
    { shape: (x, y) => y >= horizon, color: null },
    { shape: ellipse(width * 0.56, horizon + height * 0.06, width * 0.035, height * 0.012), color: hex("#f4a261") },
    { shape: ellipse(width * 0.56, horizon + height * 0.11, width * 0.05, height * 0.012), color: hex("#e9c46a") },
    { shape: ridge([[0, height * 0.86], [width * 0.4, height * 0.83], [width * 0.7, height * 0.8], [width, height * 0.84]]), color: hex("#1b2b24") },
    ...tree(width * 0.82, height * 0.84, (height / 360) * 0.9),
  ];
  const pixels = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    const t = y / horizon;
    const base = y < horizon
      ? (t < 0.7 ? mix(sky[0], sky[1], t / 0.7) : mix(sky[1], sky[2], (t - 0.7) / 0.3))
      : mix(water[0], water[1], clamp((y - horizon) / (height - horizon)));
    for (let x = 0; x < width; x++) {
      let color = base;
      for (const layer of layers) {
        const a = coverage(layer.shape, x, y);
        if (!a) continue;
        const paint = layer.color ?? mix(water[0], water[1], clamp((y - horizon) / (height - horizon)));
        color = mix(color, paint, a);
      }
      pixels.set(color, (y * width + x) * 3);
    }
  }
  return pixels;
}

function cutout(width, height) {
  const layers = tree(width / 2, height - 4, height / 250);
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let color = [0, 0, 0], alpha = 0;
    for (const layer of layers) {
      const a = coverage(layer.shape, x, y);
      if (!a) continue;
      color = alpha ? mix(color, layer.color, a) : layer.color;
      alpha = alpha + a * (1 - alpha);
    }
    pixels.set([...color, Math.round(alpha * 255)], (y * width + x) * 4);
  }
  return pixels;
}

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(bytes) {
  let c = -1;
  for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}
function png(width, height, channels, pixels) {
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    // PNG "Up" filter: rows of a vertical gradient compress to almost nothing.
    raw[y * (stride + 1)] = y ? 2 : 0;
    for (let i = 0; i < stride; i++) {
      const value = pixels[y * stride + i];
      raw[y * (stride + 1) + 1 + i] = y ? (value - pixels[(y - 1) * stride + i]) & 0xff : value;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, channels === 4 ? 6 : 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const dataUri = (bytes) => `data:image/png;base64,${bytes.toString("base64")}`;
const heroPng = png(640, 360, 3, landscape(640, 360));
const cutoutPng = png(200, 250, 4, cutout(200, 250));
mkdirSync(PUBLIC, { recursive: true });
writeFileSync(path.join(PUBLIC, "image-treatment-hero.png"), heroPng);
writeFileSync(path.join(PUBLIC, "image-treatment-cutout.png"), cutoutPng);
const sample = {
  $comment: "Generated by scripts/build-image-treatment-sample.mjs. Do not edit by hand.",
  license: "CC0-1.0",
  attribution: "Procedurally generated by PPTX.gallery; no photograph or third-party artwork is included.",
  hero: {
    src: dataUri(heroPng),
    alt: "Lakeside sunset with a lone tree on the right and open sky on the left",
    mediaType: "image/png",
  },
  cutout: {
    src: dataUri(cutoutPng),
    alt: "Lone tree isolated on a transparent background",
    mediaType: "image/png",
  },
};
writeFileSync(OUT, `${JSON.stringify(sample, null, 2)}\n`);
console.log(`Wrote ${path.relative(ROOT, OUT)} (${Math.round((sample.hero.src.length + sample.cutout.src.length) / 1024)} KiB of data URIs)`);
