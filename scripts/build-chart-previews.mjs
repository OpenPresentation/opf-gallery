// Renders the real chart previews (see lib/chart-previews.ts) into public/chart-previews/<slug>.svg and their manifest.
//
//   node scripts/build-chart-previews.mjs          write the SVGs and public/chart-previews/manifest.json
//   node scripts/build-chart-previews.mjs --check  fail when any chart lacks a preview or a committed file is stale
//                                                   against the snippet, the pinned renderer or the cropping
//
// Same pattern as scripts/build-layout-previews.mjs: the TypeScript snippet builder is bundled with esbuild and the
// pinned @openpresentation/opf-render renders each snippet. The bundle is written under node_modules/.cache so the
// renderer packages resolve from this checkout.
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const check = process.argv.includes("--check");
const cache = path.join(root, "node_modules", ".cache", "chart-previews");
await fs.mkdir(cache, { recursive: true });
const bundle = path.join(cache, "chart-previews.mjs");
const { build } = await import("esbuild");
await build({
  entryPoints: [path.join(root, "lib/chart-previews.ts")],
  outfile: bundle,
  bundle: true,
  platform: "node",
  format: "esm",
  external: ["@openpresentation/opf-render/*", "@openpresentation/opf-render"],
  // Core's checker reads JSON text with jsonc-parser, whose UMD build (the `main` entry) cannot be bundled into an ES module: take its ES module build.
  mainFields: ["module", "main"],
  tsconfig: path.join(root, "tsconfig.json"),
  logLevel: "error",
});
const lib = await import(pathToFileURL(bundle).href);
const charts = JSON.parse(await fs.readFile(path.join(root, "data/charts.json"), "utf8")).items;

const output = path.join(root, lib.CHART_PREVIEW_DIRECTORY);
const manifest = { contract: lib.CHART_PREVIEW_CONTRACT, renderer: { name: "@openpresentation/opf-render", version: lib.RENDERER_VERSION }, padding: lib.CHART_PREVIEW_PADDING, charts: {} };
const problems = [];
const files = {};
for (const chart of charts) {
  const { opf, svg, diagnostics } = await lib.renderChartPreview(chart);
  const counts = {};
  for (const diagnostic of diagnostics) counts[diagnostic.code] = (counts[diagnostic.code] ?? 0) + 1;
  files[chart.id] = svg;
  // Renderer diagnostics for the snippet are recorded, not hidden: a change in them makes the manifest stale.
  manifest.charts[chart.id] = { opf: lib.sha256(opf), svg: lib.sha256(svg), diagnostics: counts };
}
const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;

if (check) {
  const read = (file) => fs.readFile(file, "utf8").catch(() => null);
  if ((await read(path.join(root, lib.CHART_PREVIEW_MANIFEST))) !== manifestText) problems.push(`${lib.CHART_PREVIEW_MANIFEST} is stale; run pnpm build:chart-previews`);
  for (const [id, svg] of Object.entries(files)) {
    const current = await read(path.join(root, lib.chartPreviewFile(id)));
    if (current === null) problems.push(`${id}: no preview file ${lib.chartPreviewFile(id)}`);
    else if (current !== svg) problems.push(`${id}: ${lib.chartPreviewFile(id)} is stale; run pnpm build:chart-previews`);
  }
  const present = (await fs.readdir(output).catch(() => [])).filter((name) => name.endsWith(".svg"));
  for (const name of present) if (!files[name.slice(0, -4)]) problems.push(`${name} belongs to no chart`);
  if (problems.length) {
    console.error(`Chart previews are not up to date:\n${problems.map((problem) => `  ${problem}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`Chart previews: ${charts.length} of ${charts.length} current (renderer ${lib.RENDERER_VERSION}).`);
} else {
  if (problems.length) {
    console.error(`Chart previews rendered with diagnostics:\n${problems.map((problem) => `  ${problem}`).join("\n")}`);
    process.exit(1);
  }
  await fs.rm(output, { recursive: true, force: true });
  await fs.mkdir(output, { recursive: true });
  for (const [id, svg] of Object.entries(files)) await fs.writeFile(path.join(root, lib.chartPreviewFile(id)), svg);
  await fs.writeFile(path.join(root, lib.CHART_PREVIEW_MANIFEST), manifestText);
  console.log(`Rendered ${charts.length} chart previews from their OPF snippets (renderer ${lib.RENDERER_VERSION}).`);
}
