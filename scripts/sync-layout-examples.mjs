// Prepare complete portable layout examples from the catalog publisher’s authored preview sources.
// node scripts/sync-layout-examples.mjs --gallery <matching gallery checkout>
// Catalog records remain package-owned; guidance is authored in data/layout-example-guidance.json.
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { gallery as publishedGallery } from "@openpresentation/gallery";
import { createRequire } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import { toSvg, resolvePresentation } from "@openpresentation/opf-render/svg";
import { validate } from "@openpresentation/opf";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const at = argv.indexOf("--gallery");
const arg =
	argv.find((x) => x.startsWith("--gallery="))?.slice(10) ??
	(at >= 0 ? argv[at + 1] : undefined);
if (!arg)
	throw new Error(
		"Pass --gallery <gallery source checkout> matching the installed catalog and engines.",
	);
const galleryRoot = path.resolve(arg);
const check = argv.includes("--check");
const refAt = argv.indexOf("--core-ref");
const requestedRef = refAt >= 0 ? argv[refAt + 1] : "HEAD";
const sourceRevision = execFileSync("git", ["rev-parse", "--verify", requestedRef + "^{commit}"], { cwd: galleryRoot, encoding: "utf8" }).trim();
const repositoryRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: galleryRoot, encoding: "utf8" }).trim();
const sourcePrefix = path.relative(repositoryRoot, galleryRoot).split(path.sep).join("/");
execFileSync("git", ["diff", "--exit-code", sourceRevision, "--", sourcePrefix + "/scripts", sourcePrefix + "/catalog"], { cwd: repositoryRoot, stdio: "pipe" });
const sourcePackage = JSON.parse(
	await fs.readFile(path.join(galleryRoot, "package.json"), "utf8"),
);
if (sourcePackage.name !== "@openpresentation/gallery")
	throw new Error("Choose the packages/gallery directory of an OpenPresentation/opf checkout.");
const { editorialDeck } = await import(
	pathToFileURL(path.join(galleryRoot, "scripts/editorial-previews.mjs")).href
);
const { readCatalog } = await import(
	pathToFileURL(path.join(galleryRoot, "scripts/build.mjs")).href
);
const require = createRequire(path.join(root, "package.json"));
const { build } = require("esbuild");
const bundle = path.join(root, "artifacts/layout-examples/portable.mjs");
await fs.mkdir(path.dirname(bundle), { recursive: true });
await build({
	entryPoints: [path.join(root, "lib/opf-snippets.ts")],
	outfile: bundle,
	bundle: true,
	platform: "node",
	format: "esm",
	tsconfig: path.join(root, "tsconfig.json"),
	logLevel: "silent",
	plugins: [
		{
			name: "native-core",
			setup(b) {
				b.onResolve({ filter: /^@openpresentation\/opf(?:$|\/)/ }, (args) =>
					args.path.endsWith("/package.json")
						? { path: require.resolve(args.path) }
						: { path: args.path, external: true },
				);
			},
		},
	],
});
const { galleryOpfDocument } = await import(pathToFileURL(bundle).href);
const { gallery } = await readCatalog(path.join(galleryRoot, "catalog"));
assert.deepEqual(gallery.layouts, publishedGallery.layouts, "Authored preview records must exactly match the installed published layout catalog");
const siteIds = JSON.parse(
	await fs.readFile(path.join(root, "data/layouts.json"), "utf8"),
)
	.items.map((item) => item.id)
	.sort();
assert.deepEqual(
	Object.keys(gallery.layouts).sort(),
	siteIds,
	"Source catalog must cover every site layout exactly.",
);
const guide = JSON.parse(
	await fs.readFile(
		path.join(root, "data/layout-example-guidance.json"),
		"utf8",
	),
);
assert.deepEqual(
	Object.keys(guide).sort(),
	siteIds,
	"Each layout needs exactly one authored use-guidance entry.",
);
for (const id of siteIds)
	assert.ok(
		typeof guide[id] === "string" && guide[id].trim(),
		"Missing use guidance: " + id,
	);
const examples = [],
	proof = [];
const sha = (x) => createHash("sha256").update(x).digest("hex");
async function writeExpected(file, value) {
  if (check) assert.equal(sha(await fs.readFile(file)), sha(value), "Stale portable layout example: " + path.relative(root, file));
  else await fs.writeFile(file, value);
}
for (const [id, record] of Object.entries(gallery.layouts)) {
	const origin = editorialDeck(id, record);
	origin.slides = origin.slides.slice(0, 1);
	const { name, description, design, slides, ...extras } = origin;
	const document = galleryOpfDocument({
		name,
		description,
		design,
		slides,
		extras,
	});
	assert.deepEqual(
		document.catalogs?.default?.layouts?.[id],
		record,
		`${id}: portable document must embed the selected source catalog record exactly`,
	);
	const result = validate(document);
	if (!result.valid)
		throw new Error(`${id}: ${JSON.stringify(result.findings)}`);
	const svg = toSvg(document, 1);
	const expected = await fs.readFile(
		path.join(galleryRoot, "previews/layouts", id + ".svg"),
		"utf8",
	);
	const actual = svg.trimEnd() + "\n";
	const site = await fs.readFile(
		path.join(root, "public/layout-previews", id + ".svg"),
		"utf8",
	);
	const reuse = actual === expected && site === expected;
	let preview = `/layout-previews/${id}.svg`;
	if (!reuse) {
		await fs.mkdir(path.join(root, "public/layout-examples"), {
			recursive: true,
		});
		await writeExpected(
			path.join(root, "public/layout-examples", id + ".svg"),
			actual,
		);
		preview = `/layout-examples/${id}.svg`;
	}
	const bound = resolvePresentation(document).slides[0];
	const w = bound.geometry.width,
		h = bound.geometry.height;
	const regions = [
		...(bound.geometry.headingAreas ?? []),
		...(bound.geometry.regions ?? []),
	]
		// A region whose content core draws elsewhere (a short note as the slide's takeaway band, since 0.33) collapses to no area.
		.filter((r) => !r.collapsed && r.box.width > 0 && r.box.height > 0)
		.map((r) => ({
		name: r.name,
		x: (r.box.x / w) * 100,
		y: (r.box.y / h) * 100,
		width: (r.box.width / w) * 100,
		height: (r.box.height / h) * 100,
	}));
	examples.push({
		id,
		title: record.name,
		description: guide[id],
		document,
		preview,
		regions,
	});
	proof.push({
		id,
		documentSha256: sha(JSON.stringify(document)),
		previewSha256: sha(actual),
		source: "gallery scripts/editorial-previews.mjs",
		portableValidation: result.valid,
		exactPackageSvg: reuse,
		exactSiteSvg: reuse,
		exactDocumentPreview: true,
	});
}
const notice =
	"All people, quotations and business figures in these examples are illustrative.";
await writeExpected(
	path.join(root, "data/layout-examples.json"),
	JSON.stringify({ schemaVersion: 1, notice, examples }, null, 2) + "\n",
);
await fs.writeFile(
	path.join(root, "artifacts/layout-examples/generation-proof.json"),
	JSON.stringify(
		{
			examples: proof,
			sourceRevision,
			registryCatalogVersion: JSON.parse(await fs.readFile(require.resolve("@openpresentation/gallery/package.json"), "utf8")).version,
			originScriptSha256: sha(
				await fs.readFile(
					path.join(galleryRoot, "scripts/editorial-previews.mjs"),
				),
			),
			sourceOnly: true,
			scope:
				"Exact static example/preview correspondence; no native or publication acceptance.",
		},
		null,
		2,
	) + "\n",
);
console.log(
	`${examples.length} portable documents validate with exact document-matching SVGs; existing matching package previews reused`,
);
