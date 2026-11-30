import assert from 'node:assert/strict';
import { SITE_URL } from '../lib/opf-catalog.mjs';
import {fetchDeployedAsset} from './deployed-editor-fetch.mjs';
import {verifyRegistryPackage, verifyDeployedJson, verifyDeployedHash} from './published-editor-read.mjs';
import {readFile, stat} from 'node:fs/promises';
import {prepareScriptFonts} from './prepare-editor-script-fonts.mjs';
import {prepareLazyFonts} from './prepare-editor-lazy-fonts.mjs';
import {prepareEditorWasm} from './prepare-editor-wasm.mjs';
import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';
import { galleryPublicDir } from './gallery-public-dir.mjs';
import path from 'node:path';
const root = new URL('../', import.meta.url);
const editorRoot = pathToFileURL(path.join(galleryPublicDir, 'opf-editor') + path.sep);
const manifest = JSON.parse(await readFile(new URL('manifest.json', editorRoot), 'utf8'));
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
assert.equal(manifest.source, 'npm');
assert.equal(manifest.galleryHost?.origin, SITE_URL, 'Configure the vendored editor for this gallery');
assert.deepEqual(Object.keys(manifest.galleryHost.upstreamFiles).sort(), ['galleries.json', 'gallery.json', 'index.html']);
for (const hash of Object.values(manifest.galleryHost.upstreamFiles)) assert.match(hash, /^[a-f0-9]{64}$/);
assert.equal(manifest.galleryHost.upstreamFiles['galleries.json'], manifest.editorExamples.files['galleries.json']);
const galleries = JSON.parse(await readFile(new URL('galleries.json', editorRoot), 'utf8'));
assert.ok(galleries.some(({url}) => url === SITE_URL + '/registry.json'), 'The editor can open this site’s live registry');
assert.match(manifest.editorExamples.commit, /^[a-f0-9]{40}$/);
assert.deepEqual(manifest.packages.map(item => item.name).sort(), ['@openpresentation/cli','@openpresentation/opf','@openpresentation/opf-editor','@openpresentation/opf-pptx','@openpresentation/opf-render']);
assert.equal(manifest.packages.find(item => item.name === '@openpresentation/opf').version, pkg.dependencies['@openpresentation/opf']);
for (const name of ['@openpresentation/opf-pptx', '@openpresentation/opf-render']) assert.equal(manifest.packages.find(item => item.name === name).version, pkg.devDependencies[name], `${name} pin matches the bundled editor manifest`);
for (const [file, hash] of Object.entries(manifest.files)) {
  assert.match(file, /^[a-zA-Z0-9.-]+$/);
  const bytes = await readFile(new URL(file, editorRoot));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, file);
}
// FF-19: the script font manifest is committed; the faces are build output copied from pinned npm packages, verified here.
const scriptFonts = 'script-fonts.json' in manifest.files;
if (scriptFonts) {
  const check = prepareScriptFonts({ manifestFile: fileURLToPath(new URL('script-fonts.json', editorRoot)), outDir: fileURLToPath(new URL('script-fonts', editorRoot)), check: true });
  assert.ok(check.verified > 0, 'script fonts were copied and verified');
}
// FF-31: the lazy vendored-font manifest (Intos, the open families) is committed; its faces are copied from the pinned renderer package.
const lazyFonts = 'lazy-fonts.json' in manifest.files;
if (lazyFonts) {
  const lazy = JSON.parse(await readFile(new URL('lazy-fonts.json', editorRoot), 'utf8'));
  assert.equal(lazy.renderer.version, manifest.packages.find(item => item.name === '@openpresentation/opf-render').version, 'lazy-fonts.json names the pinned renderer');
  assert.equal(lazy.renderer.version, pkg.devDependencies['@openpresentation/opf-render'], 'lazy-fonts.json names the renderer this checkout installs');
  const check = prepareLazyFonts({ manifestFile: fileURLToPath(new URL('lazy-fonts.json', editorRoot)), outDir: fileURLToPath(new URL('fonts', editorRoot)), check: true });
  assert.ok(check.verified > 0, 'lazy fonts were copied and verified');
}
// opf-gallery#118: the HarfBuzz WASM manifest (wasm.json) is committed; the modules are copied from the harfbuzzjs the pinned renderer depends on.
if (existsSync(new URL('wasm.json', editorRoot))) {
  const wasm = JSON.parse(await readFile(new URL('wasm.json', editorRoot), 'utf8'));
  assert.equal(wasm.renderer.version, manifest.packages.find(item => item.name === '@openpresentation/opf-render').version, 'wasm.json names the pinned renderer');
  assert.equal(wasm.renderer.version, pkg.devDependencies['@openpresentation/opf-render'], 'wasm.json names the renderer this checkout installs');
  const check = prepareEditorWasm({ manifestFile: fileURLToPath(new URL('wasm.json', editorRoot)), outDir: fileURLToPath(editorRoot), check: true });
  assert.equal(check.verified, 2, 'the HarfBuzz WASM modules were copied and verified');
}
assert.deepEqual(await readFile(new URL('opf-spec.json', editorRoot)), await readFile(new URL('data/opf-spec.json', root)));
if (process.argv.includes('--registry')) for (const item of manifest.packages) await verifyRegistryPackage(item);
if (process.argv.includes('--deployed')) {
  const base = process.env.GALLERY_BASE ?? SITE_URL;
  await verifyDeployedJson(new URL('/opf-editor/manifest.json', base), manifest, 'Deployed editor manifest must match this checkout');
  for (const [file, hash] of Object.entries(manifest.files)) {
    await verifyDeployedHash(new URL('/opf-editor/' + file, base), hash, file);
  }
}
if (process.argv.includes('--deployed') && scriptFonts) {
  const base = process.env.GALLERY_BASE ?? SITE_URL;
  const fontManifest = JSON.parse(await readFile(new URL('script-fonts.json', editorRoot), 'utf8'));
  assert.ok((await fetchDeployedAsset(new URL('/opf-editor/script-fonts/LICENSES.txt', base))).ok, 'script font license notices are deployed');
  for (const item of fontManifest.packages) {
    const sizes = await Promise.all(item.faces.map(async face => (await stat(new URL(`script-fonts/${item.directory}/${face.file}`, editorRoot))).size));
    const smallest = sizes.indexOf(Math.min(...sizes));
    for (const [index, face] of item.faces.entries()) {
      const url = new URL(`/opf-editor/script-fonts/${item.directory}/${face.file}`, base);
      if (index === smallest) {
        await verifyDeployedHash(url, face.sha256, face.file);
      } else assert.ok((await fetchDeployedAsset(url, { method: 'HEAD' })).ok, face.file);
    }
  }
}
if (process.argv.includes('--deployed') && lazyFonts) {
  const base = process.env.GALLERY_BASE ?? SITE_URL;
  const fontManifest = JSON.parse(await readFile(new URL('lazy-fonts.json', editorRoot), 'utf8'));
  assert.ok((await fetchDeployedAsset(new URL('/opf-editor/fonts/LICENSES.txt', base))).ok, 'lazy font license notices are deployed');
  for (const item of fontManifest.packages) {
    const directory = item.directory.slice('fonts/'.length);
    for (const face of item.faces) {
      const url = new URL(`/opf-editor/fonts/${directory}/${face.file}`, base);
      assert.ok((await fetchDeployedAsset(url, { method: 'HEAD' })).ok, face.file);
    }
    const first = item.faces[0];
    await verifyDeployedHash(new URL(`/opf-editor/fonts/${directory}/${first.file}`, base), first.sha256, first.file);
  }
}
console.log(`Published editor verified: ${manifest.packages.map(item => `${item.name}@${item.version}`).join(', ')}; ${Object.keys(manifest.files).length} exact file hashes.`);
