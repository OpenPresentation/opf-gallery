// Adapt the host's example lists and import hint. Upstream sources, JS and embedded catalogs keep their original bytes.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_GALLERY_NAME, DEFAULT_GALLERY_ORIGIN, SITE_NAME, SITE_URL } from '../lib/gallery-site.mjs';
import { sourcePublicDir } from './gallery-public-dir.mjs';

export async function configureGalleryEditor(dir, name = SITE_NAME, origin = SITE_URL) {
  const manifestFile = path.join(dir, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  const upstreamFiles = manifest.galleryHost?.upstreamFiles ?? {};
  const previousOrigin = manifest.galleryHost?.origin ?? 'https://www.pptx.gallery';
  const previousName = manifest.galleryHost?.name ?? (manifest.galleryHost ? DEFAULT_GALLERY_NAME : 'PPTX.gallery');
  const outputs = new Map();

  for (const file of ['index.html', 'galleries.json', 'gallery.json']) {
    const input = await readFile(path.join(dir, file), 'utf8');
    const before = digest(input);
    assert.equal(before, manifest.files[file], `Verify vendored editor input ${file}`);
    upstreamFiles[file] ??= before;
    let output;
    if (file === 'index.html') {
      output = input.replace('https://www.pptx.gallery/layouts/two-column', origin + '/registry/layouts/two-column.json')
        .replace(previousOrigin + '/registry/layouts/two-column.json', origin + '/registry/layouts/two-column.json')
        .replace('a JSON document, a registry item, or a supported pptx.gallery detail link', 'an OPF document or a gallery registry item by its JSON URL');
    } else if (file === 'galleries.json') {
      const galleries = JSON.parse(input);
      for (const entry of galleries) {
        if (entry.name.startsWith(previousName + ' · ')) entry.name = name + entry.name.slice(previousName.length);
        if (entry.url === previousOrigin + '/registry.json') entry.url = origin + '/registry.json';
      }
      output = JSON.stringify(galleries, null, 2) + '\n';
    } else {
      const snapshot = JSON.parse(input);
      snapshot.name = name + ' · workspace examples';
      snapshot.source = origin;
      for (const { opf } of snapshot.items) {
        if (opf.name.startsWith(previousName + ' — ')) opf.name = name + opf.name.slice(previousName.length);
      }
      output = JSON.stringify(snapshot);
    }
    outputs.set(path.join(dir, file), output);
    manifest.files[file] = digest(output);
  }
  manifest.galleryHost = { origin, ...(name === DEFAULT_GALLERY_NAME ? {} : { name }), upstreamFiles };
  for (const [target, content] of outputs) await writeFile(target, content);
  await writeFile(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await configureGalleryEditor(path.join(sourcePublicDir, 'opf-editor'), DEFAULT_GALLERY_NAME, DEFAULT_GALLERY_ORIGIN);
}
