import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { CHECKS, GENERATORS, pinFontPackages, pinManifest } from './opf-bump.mjs';

test('pinManifest sets every @openpresentation package, keeps the specifier style and the formatting, and touches nothing else', () => {
  const manifest = `{\n  "dependencies": {\n    "@openpresentation/gallery": "^5.0.0",\n    "@openpresentation/opf": "0.25.0",\n    "react": "19.0.0"\n  },\n  "devDependencies": { "@openpresentation/opf-render": "0.25.0", "@openpresentation/opf-pptx": "~0.25.0" }\n}\n`;
  const next = pinManifest(manifest, '0.26.2');
  assert.equal(next, manifest.replace('^5.0.0', '^0.26.2').replace('"0.25.0"', '"0.26.2"').replace('"0.25.0"', '"0.26.2"').replace('~0.25.0', '~0.26.2'));
  assert.equal(pinManifest(next, '0.26.2'), next, 'idempotent');
  assert.throws(() => pinManifest('{"dependencies":{"@openpresentation/opf":">=0.25.0"}}', '0.26.2'), /only exact versions and \^ or ~ ranges/);
});

test('the font policy is read from the release commit of the tag, never from a sibling checkout\'s origin/main', () => {
  const fonts = GENERATORS.find(([, args]) => args[0] === 'scripts/sync-preview-fonts.mjs');
  assert.deepEqual(fonts[1], ['scripts/sync-preview-fonts.mjs', '--core-repo={core}', '--core-ref={ref}']);
});

test('the font generators use the new catalog on the first bump', () => {
  const steps = GENERATORS.map(([, args]) => args[0]);
  const catalog = steps.indexOf('scripts/sync-package-catalog.mjs');
  const replacements = steps.indexOf('scripts/import-font-replacements.mjs');
  const previews = steps.indexOf('scripts/sync-preview-fonts.mjs');
  assert.ok(catalog >= 0 && catalog < replacements && replacements < previews);
});

test('every generator has a check that reads what it wrote, and the checks end with the published-editor verification', () => {
  const written = GENERATORS.map(([, args]) => args[0]);
  const checked = CHECKS.map(([, args]) => args[0]);
  for (const script of written) assert.ok(checked.includes(script.replace(/^build:/, 'verify:')), `${script} is checked after it ran`);
  assert.deepEqual(CHECKS.at(-1)[1], ['scripts/verify-published-editor.mjs', '--registry']);
});


test('an exact 0.33 gallery host pin stays exact in the 0.34 fixture bump', () => {
  const source = JSON.stringify({
    dependencies: { '@openpresentation/gallery': '0.33.0', '@openpresentation/opf': '0.33.0', react: '^19.3.0' },
    devDependencies: { '@openpresentation/cli': '~0.33.0' },
  });
  const next = JSON.parse(pinManifest(source, '0.34.0'));
  assert.equal(next.dependencies['@openpresentation/gallery'], '0.34.0');
  assert.equal(next.dependencies['@openpresentation/opf'], '0.34.0');
  assert.equal(next.dependencies.react, '^19.3.0');
  assert.equal(next.devDependencies['@openpresentation/cli'], '~0.34.0');
  assert.equal(pinManifest(source, '0.33.0'), source);
});

// The deploy gate (validateMergedPreview in scripts/cf-deployment-proof.mjs) accepts a merge only when the squash commit's tree is the tree
// an accepted Native Preview recorded, so the bump merge waits for that check on the exact head and for a head that contains the default
// branch; the Native Preview completion, usually the last one, wakes it.
test('the merge workflow waits for the exact head\'s Native Preview and a head that contains the default branch', () => {
  const workflow = readFileSync(new URL('../.github/workflows/opf-bump-merge.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const code = workflow.replace(/^\s*#.*$/gm, '');
  assert.match(workflow, /\n {4}workflows: \["Build and smoke", "Validate gallery registry", "Cloudflare Worker build", "Native Worker preview"\]\n {4}types: \[completed\]\n/);
  assert.match(workflow, /\n {2}group: opf-bump-merge-\$\{\{ github\.repository \}\}\n {2}cancel-in-progress: false\n/);
  // Evaluate the job condition the way Actions does, for the contexts it reads.
  const condition = /\n {4}if: \$\{\{ (.*) \}\}\n/.exec(code)[1];
  const runs = (run, vars = { OPF_GALLERY_PRODUCTION_ENABLED: 'true' }, repository = 'OpenPresentation/opf-gallery') =>
    new Function('github', 'vars', 'startsWith', `return ${condition};`)(
      { repository, event: { workflow_run: { ...run, head_repository: { full_name: run.repository } } } },
      vars,
      (value, prefix) => value.startsWith(prefix),
    );
  const ci = { conclusion: 'success', event: 'pull_request', head_branch: 'bot/opf-v0.34.1', path: '.github/workflows/build-and-smoke.yml', repository: 'OpenPresentation/opf-gallery' };
  const preview = { conclusion: 'success', event: 'workflow_run', head_branch: 'main', path: '.github/workflows/cf-native-preview.yml', repository: 'OpenPresentation/opf-gallery' };
  assert.equal(runs(ci), true);
  assert.equal(runs(preview), true);
  for (const vars of [{}, { OPF_GALLERY_PRODUCTION_ENABLED: 'false' }]) {
    assert.equal(runs(ci, vars), false);
    assert.equal(runs(preview, vars), false);
  }
  assert.equal(runs({ ...ci, repository: 'someone/fork' }, undefined, 'someone/fork'), false);
  for (const run of [{ ...ci, conclusion: 'failure' }, { ...preview, conclusion: 'failure' }, { ...ci, head_branch: 'feature/x' }, { ...ci, repository: 'someone/fork' }, { ...preview, repository: 'someone/fork' }, { ...preview, path: '.github/workflows/other.yml' }]) assert.equal(runs(run), false, JSON.stringify(run));
  // A Native Preview run belongs to the default branch and names no pull request: the one open same-repository bump pull request is the candidate.
  assert.match(code, /TRIGGER_PATH: \$\{\{ github\.event\.workflow_run\.path \}\}/);
  assert.match(code, /if \[ "\$TRIGGER_PATH" = \.github\/workflows\/cf-native-preview\.yml \]; then\n/);
  assert.ok(code.includes('select((.headRefName | startswith("bot/opf-v")) and (.isCrossRepository | not))'));
  assert.ok(code.includes('[ "$(jq length <<<"$bumps")" = 1 ] || stop'));
  const merge = code.indexOf('gh pr merge "$number" --repo "$REPO" --squash --delete-branch --match-head-commit "$HEAD_SHA"');
  assert.ok(merge > 0);
  for (const guard of [
    'marker="opf-sites-native-preview-v1:$number:$HEAD_SHA"',
    '.name == "Native Preview" and .app.slug == "github-actions" and .external_id == $marker',
    'if . == null then "missing" elif .status != "completed" then .status else .conclusion end',
    '[ "$preview" = success ] || stop',
    'gh api "repos/$REPO/compare/$DEFAULT_BRANCH...$HEAD_SHA" --jq .behind_by',
    '[ "$behind" = 0 ] || stop',
  ]) {
    const at = code.indexOf(guard);
    assert.ok(at > 0 && at < merge, `${guard} comes before the merge`);
  }
});

test('the merge workflow accepts every file the bump writes and nothing else', () => {
  const workflow = readFileSync(new URL('../.github/workflows/opf-bump-merge.yml', import.meta.url), 'utf8');
  const allowed = new RegExp(/ALLOWED_FILES: '([^']+)'/.exec(workflow)[1]);
  const files = (dir) => readdirSync(new URL(`../${dir}/`, import.meta.url)).map((name) => `${dir}/${name}`);
  const written = [
    'package.json', 'pnpm-lock.yaml', 'data/opf-spec.json', 'data/font-replacements.json', 'data/preview-fonts.json', 'data/preview-font-replacements.json',
    'data/layouts.json', 'data/charts.json', 'data/layout-examples.json', 'public/opf-editor/playground.js', 'public/preview-fonts/LICENSES.txt',
    'styles/preview-fonts/intos.css', 'public/chart-previews/manifest.json', 'public/diagram-previews/manifest.json', 'public/layouts/index.json',
    'media/manifest.json', 'data/catalog-display.json', ...files('public/media/chart-previews'),
    ...files('public/layout-examples'), ...files('public/layout-previews'),
  ];
  for (const file of written) assert.match(file, allowed, `${file} is written by pnpm opf:bump`);
  for (const file of ['scripts/opf-bump.mjs', 'app/page.tsx', 'lib/opf-catalog.mjs', 'media/private.json', 'public/media/chart-previews/a.svg', 'public/media/chart-previews/a.123456789abc.js', 'public/layout-examples/a/b.svg', 'public/layout-examples/x.js', ...files('fonts/upstream/carlito')]) assert.doesNotMatch(file, allowed, `${file} is never written by a bump`);
});

test('pinFontPackages moves the font pins to the versions the renderer names and touches nothing else', () => {
  const manifest = `{
  "dependencies": { "@expo-google-fonts/noto-sans-mongolian": "0.4.1", "@expo-google-fonts/arimo": "0.4.3", "react": "19.0.0" },
  "devDependencies": { "@expo-google-fonts/noto-color-emoji": "0.4.7" }
}
`;
  const renderer = { devDependencies: { '@expo-google-fonts/noto-sans-mongolian': '0.4.2', '@expo-google-fonts/noto-color-emoji': '0.4.8', '@expo-google-fonts/arimo': '0.4.3', react: '19.1.0' }, peerDependencies: { '@expo-google-fonts/noto-sans-mongolian': '0.4.2' } };
  const next = pinFontPackages(manifest, renderer);
  assert.equal(next, manifest.replace('"0.4.1"', '"0.4.2"').replace('"0.4.7"', '"0.4.8"'));
  assert.equal(pinFontPackages(next, renderer), next, 'idempotent');
  assert.equal(pinFontPackages(manifest, {}), manifest, 'a renderer that names none changes nothing');
});
