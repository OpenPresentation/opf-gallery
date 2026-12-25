#!/usr/bin/env node
// Move this site to a release of the OpenPresentation/opf packages, everything it needs and nothing by hand:
//
//   pnpm opf:bump 0.26.2 [--opf <checkout of OpenPresentation/opf that has the tag v0.26.2>]
//
// 1. package.json: every @openpresentation/* dependency to the version (exact stays exact, ^ stays ^), and every @expo-google-fonts/* pin
//    to the version the renderer of that release names (packages/render/package.json of the checkout), which the script-font manifest checks.
// 2. pnpm-lock.yaml: refreshed by pnpm itself from the registry (no scripts run).
// 3. Everything generated from the packages, in the order the checks read it:
//      build:opf-catalog   data/*.json and public/<kind>/ from the installed Gallery package
//      import:font-replacements  data/font-replacements.json (the open replacement of every font family a font scheme names), same policy source
//      sync:preview-fonts  data/preview-font-replacements.json, data/preview-fonts.json, styles/preview-fonts, the licenses; the font policy
//                          is read from the checkout at the release commit of the tag (--core-ref), never from a sibling checkout's origin/main
//      build:layout-previews  public/layout-previews from the Gallery package (scripts/sync-package-previews.mjs)
//      build:chart-previews   public/chart-previews and public/media/chart-previews rendered by the pinned renderer; refresh the catalog cache
//      build:diagram-previews public/diagram-previews rendered by the pinned renderer
//      vendor-gallery-editor  public/opf-editor and data/opf-spec.json, built from the published packages at the version and the editor
//                          example of the checkout at the tag (OpenPresentation/opf scripts/vendor-gallery-editor.mjs)
// 4. The checks of this repository that read those files (catalog, previews, fonts, published editor), so a bump that would leave CI red
//    fails here, with the reason, instead of in a pull request.
//
// The checkout is --opf, else $OPF_CHECKOUT, else a shallow clone of the tag into a temporary directory. `bump-sites.yml` in
// OpenPresentation/opf runs this on every stable release and opens the "bump to vX.Y.Z" pull request; this script is the single place that
// knows what a bump of THIS repository touches. It is idempotent: a second run with the same version changes nothing. Hand-written prose
// (docs, AGENTS.md) is not touched; a release that needs a code or content change fails this repository's CI instead.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OPF_REPOSITORY = 'https://github.com/OpenPresentation/opf.git';
const PACKAGE = /^@openpresentation\/(opf|cli|opf-render|opf-pptx|opf-editor|gallery)$/;
const SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies'];
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const SPECIFIER = /^([\^~]?)(\d+\.\d+\.\d+)$/;

const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' && command === 'pnpm', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed (${result.status})\n${result.stderr ?? ''}`);
  return result.stdout ?? '';
};
const step = (message) => process.stdout.write(`opf:bump ${message}\n`);

/** Sets every @openpresentation/* specifier of a manifest text to `version`, keeping its style. Returns the new text. */
export function pinManifest(text, version) {
  const manifest = JSON.parse(text);
  let next = text;
  for (const section of SECTIONS) {
    for (const [name, specifier] of Object.entries(manifest[section] ?? {})) {
      if (!PACKAGE.test(name)) continue;
      const match = SPECIFIER.exec(specifier);
      if (!match) throw new Error(`${name} "${specifier}": only exact versions and ^ or ~ ranges are bumped`);
      if (match[2] === version) continue;
      const pattern = new RegExp(`("${name.replace(/[/.-]/g, '\\$&')}"\\s*:\\s*")${specifier.replace(/[.^~]/g, '\\$&')}(")`);
      if (!pattern.test(next)) throw new Error(`could not rewrite ${name} ${specifier}`);
      next = next.replace(pattern, `$1${match[1]}${version}$2`);
    }
  }
  return next;
}

/** Sets every @expo-google-fonts/* pin of a manifest text that the release's renderer manifest pins differently, keeping the formatting. */
export function pinFontPackages(text, rendererManifest) {
  const manifest = JSON.parse(text);
  const named = { ...rendererManifest.peerDependencies, ...rendererManifest.optionalDependencies, ...rendererManifest.devDependencies, ...rendererManifest.dependencies };
  let next = text;
  for (const section of SECTIONS) {
    for (const [name, specifier] of Object.entries(manifest[section] ?? {})) {
      const version = named[name];
      if (!name.startsWith('@expo-google-fonts/') || !VERSION.test(version ?? '') || specifier === version) continue;
      const pattern = new RegExp(`("${name.replace(/[/.-]/g, '\\$&')}"\\s*:\\s*")${specifier.replace(/[.^~]/g, '\\$&')}(")`);
      if (!pattern.test(next)) throw new Error(`could not rewrite ${name} ${specifier}`);
      next = next.replace(pattern, `$1${version}$2`);
    }
  }
  return next;
}

/** The pnpm scripts that regenerate the committed files, in order; `{core}` and `{ref}` are the checkout and the release commit. */
export const GENERATORS = [
  ['node', ['scripts/sync-package-catalog.mjs']],
  ['node', ['scripts/import-font-replacements.mjs', '--core-repo={core}', '--core-ref={ref}']],
  ['node', ['scripts/sync-preview-fonts.mjs', '--core-repo={core}', '--core-ref={ref}']],
  ['node', ['scripts/sync-package-previews.mjs']],
  ['node', ['scripts/sync-layout-examples.mjs', '--gallery', '{core}/packages/gallery', '--core-ref', '{ref}']],
  ['pnpm', ['build:chart-previews']],
  ['node', ['scripts/build-diagram-previews.mjs']],
];
/** What must hold afterwards (the cheap part of this repository's CI), each reading the files above. */
export const CHECKS = [
  ['node', ['scripts/import-font-replacements.mjs', '--check']],
  ['node', ['scripts/sync-preview-fonts.mjs', '--check']],
  ['node', ['scripts/sync-package-catalog.mjs', '--check']],
  ['node', ['scripts/sync-package-previews.mjs', '--check']],
  ['node', ['scripts/sync-layout-examples.mjs', '--gallery', '{core}/packages/gallery', '--core-ref', '{ref}', '--check']],
  ['pnpm', ['verify:chart-previews']],
  ['node', ['scripts/build-diagram-previews.mjs', '--check']],
  ['node', ['scripts/prepare-editor-script-fonts.mjs']],
  ['node', ['scripts/prepare-editor-lazy-fonts.mjs']],
  ['node', ['scripts/prepare-editor-wasm.mjs']],
  ['node', ['scripts/verify-published-editor.mjs', '--registry']],
];

export function main(argv = process.argv.slice(2)) {
  const options = { _: [] };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--opf') options.opf = argv[++index];
    else if (argv[index].startsWith('--')) throw new Error(`unknown option ${argv[index]}`);
    else options._.push(argv[index]);
  }
  const [version] = options._;
  if (!VERSION.test(version ?? '')) throw new Error('usage: pnpm opf:bump <X.Y.Z> [--opf <OpenPresentation/opf checkout>]');
  const tag = `v${version}`;

  let checkout = options.opf ?? process.env.OPF_CHECKOUT;
  let temporary = null;
  try {
    if (checkout) {
      checkout = path.resolve(checkout);
      run('git', ['rev-parse', '--verify', `refs/tags/${tag}^{commit}`], { cwd: checkout });
    } else {
      temporary = mkdtempSync(path.join(os.tmpdir(), 'opf-checkout-'));
      checkout = path.join(temporary, 'opf');
      run('git', ['clone', '--quiet', '--depth', '1', '--branch', tag, OPF_REPOSITORY, checkout], { cwd: temporary });
    }
    // The commit the tag points to (an annotated tag has an object of its own, which is not the release commit).
    const commit = run('git', ['rev-parse', '--verify', `refs/tags/${tag}^{commit}`], { cwd: checkout }).trim();
    step(`${version} is ${commit.slice(0, 12)} (checkout ${checkout})`);

    const manifestPath = path.join(ROOT, 'package.json');
    const renderer = JSON.parse(readFileSync(path.join(checkout, 'packages', 'render', 'package.json'), 'utf8'));
    writeFileSync(manifestPath, pinFontPackages(pinManifest(readFileSync(manifestPath, 'utf8'), version), renderer));
    run('pnpm', ['install', '--no-frozen-lockfile', '--ignore-scripts'], { stdio: 'inherit' });
    step('package.json set (packages and script-font pins), lockfile refreshed');

    // The icon-set records are not in git: the release's own script writes them from its pinned icon packages.
    if (!existsSync(path.join(checkout, 'packages', 'gallery', 'catalog', 'icon-sets', 'lucide.json'))) {
      run('pnpm', ['install', '--frozen-lockfile', '--ignore-scripts', '--filter', '@openpresentation/gallery'], { cwd: checkout, stdio: 'inherit' });
      run('node', ['packages/gallery/scripts/build-icon-sets.mjs', '--restore'], { cwd: checkout, stdio: 'inherit' });
      step('icon-set records of the release restored in the checkout');
    }

    const fill = (args) => args.map((arg) => arg.replace('{core}', checkout).replace('{ref}', commit));
    for (const [command, args] of GENERATORS) {
      step(`${command} ${fill(args).join(' ')}`);
      run(command, fill(args), { stdio: 'inherit' });
    }
    // The editor bundle comes from the published packages at the version and the editor example of the checkout at the tag.
    run('node', [path.join(checkout, 'scripts', 'vendor-gallery-editor.mjs'), '--version', version, '--ref', tag, '--site', ROOT], { cwd: checkout, stdio: 'inherit' });
    run('node', ['scripts/configure-gallery-editor.mjs'], { stdio: 'inherit' });
    step('public/opf-editor configured for opf.gallery and data/opf-spec.json vendored');

    for (const [command, args] of CHECKS) {
      step(`check ${fill(args).join(' ')}`);
      run(command, fill(args), { stdio: 'inherit' });
    }
    step('done');
  } finally {
    if (temporary) rmSync(temporary, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error.message ?? error}\n`);
    process.exitCode = 1;
  }
}
