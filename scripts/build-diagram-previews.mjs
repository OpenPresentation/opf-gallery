// Renders the real diagram previews (see lib/diagram-previews.ts) into public/diagram-previews/<slug>.svg and their manifest.
//
//   node scripts/build-diagram-previews.mjs          write the SVGs and public/diagram-previews/manifest.json
//   node scripts/build-diagram-previews.mjs --check  fail when any diagram lacks a preview or a committed file is stale
//                                                     against the snippet, the pinned renderer or the cropping
//
// Same pattern as scripts/build-chart-previews.mjs: the TypeScript snippet builder is bundled with esbuild and the pinned
// @openpresentation/opf-render renders each snippet. The bundle is written under node_modules/.cache so the renderer packages
// resolve from this checkout.
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const check = process.argv.includes("--check");
const cache = path.join(root, "node_modules", ".cache", "diagram-previews");
await fs.mkdir(cache, { recursive: true });
const bundle = path.join(cache, "diagram-previews.mjs");
const { build } = await import("esbuild");
await build({
  entryPoints: [path.join(root, "lib/diagram-previews.ts")],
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
const diagrams = JSON.parse(await fs.readFile(path.join(root, "data/diagrams.json"), "utf8")).items;

const output = path.join(root, lib.DIAGRAM_PREVIEW_DIRECTORY);
const manifest = { contract: lib.DIAGRAM_PREVIEW_CONTRACT, renderer: { name: "@openpresentation/opf-render", version: lib.RENDERER_VERSION }, padding: lib.DIAGRAM_PREVIEW_PADDING, diagrams: {} };
const problems = [];
const files = {};
for (const diagram of diagrams) {
  const { opf, svg, syntax, type, diagnostics } = await lib.renderDiagramPreview(diagram);
  const counts = {};
  for (const diagnostic of diagnostics) counts[diagnostic.code] = (counts[diagnostic.code] ?? 0) + 1;
  files[diagram.id] = svg;
  // Renderer diagnostics for the snippet are recorded, not hidden: a change in them makes the manifest stale.
  manifest.diagrams[diagram.id] = { opf: lib.sha256(opf), svg: lib.sha256(svg), syntax, type, diagnostics: counts };
  if (diagnostics.length) problems.push(`${diagram.id}: ${diagnostics.map((diagnostic) => `${diagnostic.code} ${diagnostic.message ?? ""}`.trim()).join("; ")}`);
}
const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;

if (check) {
  const read = (file) => fs.readFile(file, "utf8").catch(() => null);
  if ((await read(path.join(root, lib.DIAGRAM_PREVIEW_MANIFEST))) !== manifestText) problems.push(`${lib.DIAGRAM_PREVIEW_MANIFEST} is stale; run pnpm build:diagram-previews`);
  for (const [id, svg] of Object.entries(files)) {
    const current = await read(path.join(root, lib.diagramPreviewFile(id)));
    if (current === null) problems.push(`${id}: no preview file ${lib.diagramPreviewFile(id)}`);
    else if (current !== svg) problems.push(`${id}: ${lib.diagramPreviewFile(id)} is stale; run pnpm build:diagram-previews`);
  }
  const present = (await fs.readdir(output).catch(() => [])).filter((name) => name.endsWith(".svg"));
  for (const name of present) if (!files[name.slice(0, -4)]) problems.push(`${name} belongs to no diagram`);
  if (problems.length) {
    console.error(`Diagram previews are not up to date:\n${problems.map((problem) => `  ${problem}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`Diagram previews: ${diagrams.length} of ${diagrams.length} current (renderer ${lib.RENDERER_VERSION}).`);
} else {
  if (problems.length) {
    console.error(`Diagram previews rendered with diagnostics:\n${problems.map((problem) => `  ${problem}`).join("\n")}`);
    process.exit(1);
  }
  await fs.rm(output, { recursive: true, force: true });
  await fs.mkdir(output, { recursive: true });
  for (const [id, svg] of Object.entries(files)) await fs.writeFile(path.join(root, lib.diagramPreviewFile(id)), svg);
  await fs.writeFile(path.join(root, lib.DIAGRAM_PREVIEW_MANIFEST), manifestText);
  console.log(`Rendered ${diagrams.length} diagram previews from their OPF snippets (renderer ${lib.RENDERER_VERSION}).`);
}
