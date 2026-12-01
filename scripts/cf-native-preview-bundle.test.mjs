// The trusted stages with the real Wrangler, for both build layouts in both modes, on a small but real Worker source:
// build configuration, `wrangler deploy --dry-run --outdir` (the bundle step of both workflows), seal, verify (the Git
// API served from the fixture repository), upload configuration, and a Wrangler dry run of the exact upload. A stage
// that only runs in production cannot fail there first: the seal needs modules/worker.js, which the Astro production
// bundle did not have until it bundled through a wrapper named worker.mjs (Wrangler names the bundle after the entry).
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fixtureEnv, fixtureSite } from "./fixtures/cf-site.mjs";
import { nativeCommand, productionCommand } from "./cf-native-preview.mjs";
import { makeLayoutRepo, portable, previewPlan, writeRealSource } from "./fixtures/cf-layout-fixture.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SCRIPT = path.join(ROOT, "scripts/cf-native-preview.mjs");
const WRANGLER = path.join(ROOT, "node_modules/wrangler/bin/wrangler.js");
const FAKE_GITHUB = pathToFileURL(path.join(ROOT, "scripts/fixtures/fake-github-api.mjs")).href;
const GOLDEN_FILE = path.join(ROOT, "scripts/fixtures/cf-native-preview-astro-golden.json");
const site = fixtureSite();

function run(cwd, file, args, env = {}) {
	const environment = { ...process.env, ...fixtureEnv, GH_TOKEN: "test-token", PREVIEW_PR: "18", WRANGLER_SEND_METRICS: "false", CI: "true", ...env };
	delete environment.GITHUB_OUTPUT;
	return execFileSync(process.execPath, file === WRANGLER ? [WRANGLER, ...args] : ["--import", FAKE_GITHUB, SCRIPT, ...args], {
		cwd,
		env: environment,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	});
}

/** Every stage of one layout and mode, as the workflows run them; returns what the stages wrote. */
function stages(layout, mode) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), `cf-bundle-${layout}-${mode}-`));
	const source = path.join(root, "source");
	const { head } = makeLayoutRepo(source, { configs: [layout === "astro" ? "astro.config.mjs" : "open-next.config.ts"] });
	writeRealSource(source, layout);
	const plan = path.join(root, "plan.json");
	fs.writeFileSync(plan, JSON.stringify(previewPlan(site, head)));
	const cli = (...args) => run(root, SCRIPT, args, { CF_FAKE_GITHUB_REPO: source });
	const production = mode === "production";
	const buildConfig = production ? ".cf-production-build.json" : ".cf-preview-build.json";
	const artifactDir = production ? "production-artifact" : "preview-artifact";
	const artifact = path.join(root, artifactDir);
	const upload = path.join(root, "upload.json");
	try {
		assert.equal(cli("layout", "source").trim(), layout);
		cli(production ? "production-build-config" : "build-config", "source", path.join("source", buildConfig));
		const bundled = run(source, WRANGLER, ["deploy", "--dry-run", "--config", buildConfig, "--outdir", ".cf-preview-bundle"]);
		assert.match(bundled, /--dry-run: exiting now/);
		const bundle = fs.readdirSync(path.join(source, ".cf-preview-bundle")).sort();
		cli(production ? "seal-production" : "seal", "source", artifactDir, "plan.json");
		const manifest = JSON.parse(fs.readFileSync(path.join(artifact, "manifest.json"), "utf8"));
		cli("verify", artifactDir, head, ...(production ? ["production"] : []));
		if (production) cli("production-config", artifactDir, "upload.json", head);
		else cli("upload-config", artifactDir, head, "upload.json");
		const config = JSON.parse(fs.readFileSync(upload, "utf8"));
		// The uploader's exact arguments, as a dry run (production: `wrangler deploy --no-bundle`; Preview: `wrangler
		// preview`, whose upload configuration is the same no-bundle one, checked here with `wrangler deploy --dry-run`).
		const args = production ? [...productionCommand(site, upload, head), "--dry-run"] : ["deploy", "--config", upload, "--dry-run"];
		if (!production) assert.equal(nativeCommand({ ...site, pr: 18, preview: "pr-18" }, upload, head)[0], "preview");
		const uploaded = run(root, WRANGLER, args);
		assert.match(uploaded, /Total Upload/);
		assert.match(uploaded, /--dry-run: exiting now/);
		return { head, bundle, manifest, config, roots: { source, artifact } };
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
}

for (const layout of ["next", "astro"])
	for (const mode of ["preview", "production"])
		test(`real Wrangler: the ${layout} layout bundles, seals, verifies and dry-runs its ${mode} upload`, { timeout: 120_000 }, () => {
			const { bundle, manifest, config, roots } = stages(layout, mode);
			assert.ok(bundle.includes("worker.js"), `the bundle is worker.js (got ${bundle.join(", ")})`);
			assert.ok(bundle.some((file) => file.endsWith(".wasm")), "the WebAssembly module is bundled beside it");
			const modules = manifest.files.filter((file) => file.path.startsWith("modules/")).map((file) => file.path).sort();
			assert.ok(modules.includes("modules/worker.js"));
			assert.deepEqual(modules, bundle.filter((file) => file !== "README.md").map((file) => "modules/" + file).sort(), "the sealed modules are the bundle");
			assert.equal(config.main, path.join(roots.artifact, "modules/worker.js"), "the upload entry is the sealed worker.js");
			assert.equal(config.no_bundle, true);
			assert.equal(manifest.layout, layout === "astro" ? "astro" : undefined);
		});

// Any change to the Astro configurations is a visible diff (as the Next.js ones are pinned by the golden from main).
test("the Astro build and upload configurations match their golden", { timeout: 240_000 }, () => {
	const out = {};
	for (const mode of ["preview", "production"]) {
		const { config, roots } = stages("astro", mode);
		out[mode + "UploadConfig"] = portable(config, { artifact: roots.artifact });
	}
	if (process.env.UPDATE_ASTRO_GOLDEN === "1") fs.writeFileSync(GOLDEN_FILE, JSON.stringify(out, null, "\t") + "\n");
	assert.deepEqual(out, JSON.parse(fs.readFileSync(GOLDEN_FILE, "utf8")));
});
