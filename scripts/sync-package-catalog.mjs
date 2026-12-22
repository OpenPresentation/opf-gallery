#!/usr/bin/env node
// Package-owned records + site-owned display overlays. Generated page caches are never authoring inputs.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {validateCatalogRecord} from '@openpresentation/opf';
import { OPF_CATALOG_KINDS, catalogContentSha256 } from '../lib/opf-catalog.mjs';
import { DEFAULT_GALLERY_ORIGIN } from '../lib/gallery-site.mjs';
import { mergeDisplayRecords, LAYOUT_DISPLAY_FIELDS } from '../lib/package-catalog.mjs';
const root = path.resolve(import.meta.dirname, '..');
const local = process.argv.find(value => value.startsWith('--package='))?.slice(10);
const pkg = await import(local ? pathToFileURL(path.resolve(local, 'dist/index.js')).href : '@openpresentation/gallery');
if (pkg.CATALOG_SCHEMA !== 4) throw new Error('Site requires gallery catalog schema 4');
const check = process.argv.includes('--check');
const overlayFile = path.join(root, 'data/catalog-display.json');
const overlays = JSON.parse(await fs.readFile(overlayFile, 'utf8'));
const json = value => `${JSON.stringify(value, null, 2)}\n`;
const outputs = new Map();
for (const config of OPF_CATALOG_KINDS) {
  const records = pkg.gallery[config.catalogKey] ?? pkg.catalogDisplay[config.catalogKey];
  const index = pkg.catalogIndexes[config.catalogKey];
  if (!records || !index) throw new Error(`Package lacks ${config.catalogKey}`);
  const pure = index.records.map(entry => ({$schema: config.recordSchemaId, id: entry.id, ...records[entry.id]}));
  if (catalogContentSha256(pure) !== index.contentSha256) throw new Error(`Package index content hash differs: ${config.kind}`);
  for (const record of pure) {
    const result = validateCatalogRecord(config.catalogKey, record);
    if (!result.valid) throw new Error(`Package record is invalid: ${config.kind}/${record.id}: ${JSON.stringify(result.findings)}`);
  }

  const file = path.join(root, 'data', `${config.dataFile}.json`);
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  if (config.catalogKey === 'fontSchemes') {
    data.upstreamCount = index.records.length;
    data.legacyCount = data.legacyItems.length;
  }
  const fields = config.kind === 'layouts' ? LAYOUT_DISPLAY_FIELDS : config.galleryFields;
  const items = mergeDisplayRecords(records, overlays[config.catalogKey] ?? {}, fields);
  const byId = Object.fromEntries(items.map(item => [item.id, item]));
  data.items = index.records.map(entry => ({$schema: config.kind === 'layouts' ? 'https://openpresentation.org/schema/opf-layout/v2' : config.recordSchemaId, ...byId[entry.id], ...(config.kind === "chart-types" ? {preview: byId[entry.id].pagePreview, description: byId[entry.id].pageDescription ?? byId[entry.id].summary ?? byId[entry.id].name} : {})}));
  data.source = { name: '@openpresentation/gallery', generated: true, instruction: 'Edit OPF records in packages/gallery of OpenPresentation/opf; edit presentation fields in data/catalog-display.json.' };
  outputs.set(file, json(data));
  outputs.set(path.join(root, 'public', config.kind, 'index.json'), json(index));
  for (const entry of index.records) outputs.set(path.join(root, 'public', config.kind, `${entry.id}.json`), json({
    $schema: config.kind === 'layouts' ? 'https://openpresentation.org/schema/opf-layout/v2' : config.recordSchemaId,
    id: entry.id, ...records[entry.id],
    'x-gallery': { page: `${DEFAULT_GALLERY_ORIGIN}${config.pagePath}/${entry.id}`, ...(overlays[config.catalogKey]?.[entry.id] ?? {}) },
  }));
  const dir = path.join(root, 'public', config.kind);
  for (const name of await fs.readdir(dir)) if (name.endsWith('.json') && !outputs.has(path.join(dir, name))) {
    if (check) throw new Error(`Removed package record remains: ${config.kind}/${name}`);
    await fs.rm(path.join(dir, name));
  }
}
for (const [file, content] of outputs) {
  if (check) { if (await fs.readFile(file, 'utf8') !== content) throw new Error(`Stale package catalog cache: ${path.relative(root, file)}`); }
  else await fs.writeFile(file, content);
}
console.log(`${check ? 'Verified' : 'Synchronized'} package-owned catalog records and display-only site overlays${local ? ` from explicit candidate ${path.resolve(local)}` : ''}.`);
