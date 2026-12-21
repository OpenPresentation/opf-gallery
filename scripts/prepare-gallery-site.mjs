// A dedicated instance gets its own static catalog navigation and editor configuration.
// Package-owned OPF records (including catalog provenance and their hashes) are copied verbatim.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_GALLERY_ORIGIN, IS_DEFAULT_SITE, SITE_URL } from '../lib/gallery-site.mjs';
import { OPF_CATALOG_KINDS } from '../lib/opf-catalog.mjs';
import { configureGalleryEditor } from './configure-gallery-editor.mjs';
import { galleryPublicDir, sourcePublicDir } from './gallery-public-dir.mjs';

if (!IS_DEFAULT_SITE) {
  // A different checkout or earlier customer build may have a different set of records or font faces.
  await rm(galleryPublicDir, { recursive: true, force: true });
  await mkdir(galleryPublicDir, { recursive: true });
  // Some browsers request root icons even without a link in the page head.
  const officialAssets = new Set(['brand', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'site.webmanifest']);
  await cp(sourcePublicDir, galleryPublicDir, {
    recursive: true,
    filter: (source) => !officialAssets.has(path.relative(sourcePublicDir, source)),
  });
  for (const {kind} of OPF_CATALOG_KINDS) {
    const dir = path.join(galleryPublicDir, kind);
    for (const file of await readdir(dir)) {
      if (file === 'index.json' || !file.endsWith('.json')) continue;
      const dest = path.join(dir, file);
      const record = JSON.parse(await readFile(dest, 'utf8'));
      // x-gallery contains the website's page and media links. All other fields come from the installed package.
      const overlay = JSON.stringify(record['x-gallery']).replaceAll(DEFAULT_GALLERY_ORIGIN + '/', SITE_URL + '/');
      record['x-gallery'] = JSON.parse(overlay);
      await writeFile(dest, JSON.stringify(record, null, 2) + '\n');
    }
  }
  await configureGalleryEditor(path.join(galleryPublicDir, 'opf-editor'));
}
