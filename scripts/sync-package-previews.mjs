#!/usr/bin/env node
// Copy package-owned SVG previews verbatim. --package=<built root> qualifies an explicit local candidate only.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..');
const local = process.argv.find(value => value.startsWith('--package='))?.slice(10);
const check = process.argv.includes('--check');
const catalog = await import(local ? pathToFileURL(path.resolve(local, 'dist/index.js')).href : '@openpresentation/gallery');
const previews = await import(local ? pathToFileURL(path.resolve(local, 'dist/previews.js')).href : '@openpresentation/gallery/previews');
if (catalog.CATALOG_SCHEMA !== 4) throw new Error('Layout preview synchronization requires gallery catalog schema 4');
const ids = Object.keys(catalog.gallery.layouts).sort();
if (ids.length === 0 || JSON.stringify(ids) !== JSON.stringify(Object.keys(previews.layoutPreviews).sort())) {
  throw new Error('Every package layout must have exactly one preview');
}
const output = path.join(root, 'public/layout-previews');
const expected = new Map();
const manifest = { source: '@openpresentation/gallery/previews', examples: {} };
for (const id of ids) {
  // Package exports omit the source file's final newline; restore it to match its byte index.
  const svg = `${previews.layoutPreviews[id]}\n`;
  const indexed = previews.layoutPreviewIndex.records.find(record => record.id === id);
  if (!svg.startsWith('<svg') || !indexed || indexed.file !== `${id}.svg` || indexed.bytes !== Buffer.byteLength(svg)) {
    throw new Error(`Invalid package SVG/index: ${id}`);
  }
  const url = catalog.gallery.layouts[id].preview?.vectorSrc;
  if (url !== `https://www.pptx.gallery/layout-previews/${id}.svg`) throw new Error(`Layout preview URL disagrees: ${id}`);
  expected.set(`${id}.svg`, svg);
  manifest.examples[id] = { svg: createHash('sha256').update(svg).digest('hex'), bytes: Buffer.byteLength(svg), url };
}
expected.set('manifest.json', `${JSON.stringify(manifest, null, 2)}\n`);
await fs.mkdir(output, { recursive: true });
for (const [file, content] of expected) {
  if (check) {
    if (await fs.readFile(path.join(output, file), 'utf8') !== content) throw new Error(`Stale package preview: ${file}`);
  } else await fs.writeFile(path.join(output, file), content);
}
for (const file of await fs.readdir(output)) {
  if (!expected.has(file) && (file.endsWith('.svg') || file === 'manifest.json')) {
    if (check) throw new Error(`Removed layout preview remains: ${file}`);
    await fs.rm(path.join(output, file));
  }
}
console.log(`${check ? 'Verified' : 'Copied'} ${ids.length} exact package SVG bytes and canonical public URLs${local ? ` from explicit candidate ${path.resolve(local)}` : ''}.`);
