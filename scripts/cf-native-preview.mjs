import { accountId } from "./cf-host.mjs";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
	receiptFromPreview,
	validateReceipt,
	openPreviewDeployment,
	reportPreviewQualification,
	currentSuccessfulCI,
	mergedPreviewProof,
	cleanupClosedPreview,
	parseProductionOutput,
	recordProductionDeployment,
	reportProductionQualification,
	announcePreviewCheck,
	nativeCheckMarker,
	NATIVE_CHECK,
	siteForPR,
	validateProductionReceipt,
	failPreviewCheck,
	trustedWorkflowRunUrl,
	updatePreviewPrerequisites,
} from "./cf-deployment-proof.mjs";

import {
	readPreviewOutput,
	previewMetadata,
	validatePreviewMetadata,
} from "./cf-preview-output.mjs";

import { previewPrerequisiteState } from "./cf-preview-prerequisites.mjs";
import { currentNativeCheckOwner, ownedCurrentNativeCheck } from "./cf-preview-owned-checks.mjs";

export { siteForPR };
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHA = /^[a-f0-9]{40}$/;
const hash = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const json = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
export const loadSite = (env = process.env) => ({
	...json(path.join(HERE, "cf-native-preview.json")),
	workerId: env.OPF_GALLERY_WORKER_ID,
	accountId: env.OPF_GALLERY_ACCOUNT_ID,
	workersSubdomain: env.OPF_GALLERY_WORKERS_SUBDOMAIN,
});
// Build layouts the trusted pipeline can package. "next" (OpenNext) is the top-level configuration and the layout main
// builds today; "astro" (@astrojs/cloudflare, D-59) is a reviewed alternative in `layouts.astro` of
// cf-native-preview.json. The source tree only selects one of these trusted configurations; it never supplies one.
export const LAYOUTS = Object.freeze({
	next: "open-next.config.ts",
	astro: "astro.config.mjs",
});
// The one rule for a root tree's layout: exactly one of open-next.config.ts and astro.config.mjs must be a regular
// file (mode 100644 or 100755) at the root; links, directories and submodules of those names never count.
export function layoutOfRootEntries(entries) {
	const found = Object.entries(LAYOUTS)
		.filter(([, file]) =>
			entries.some(({ path: p, mode }) => p === file && (mode === "100644" || mode === "100755")),
		)
		.map(([layout]) => layout);
	assert.equal(
		found.length,
		1,
		"Exactly one build layout (open-next.config.ts or astro.config.mjs) is required; found: " +
			(found.join(", ") || "none"),
	);
	return found[0];
}
// The layout of a checkout, read from its committed tree (not the working directory, which the build writes to). Used
// by the build job, which then runs source code: the uploader never trusts what the build job records (trustedLayout).
export function detectLayout(source) {
	return layoutOfRootEntries(
		execFileSync(
			"git",
			["ls-tree", "--format=%(objectmode) %(path)", "HEAD", "--", ...Object.values(LAYOUTS)],
			{ cwd: source, encoding: "utf8" },
		)
			.split("\n")
			.filter(Boolean)
			.map((line) => {
				const at = line.indexOf(" ");
				return { mode: line.slice(0, at), path: line.slice(at + 1) };
			}),
	);
}
// The layout the trusted verifier and uploaders require, derived from trusted data only: the root tree of the exact
// expected head, read from the GitHub Git API with the job's read token. The sealed manifest must name that same tree
// (bound to the head at seal time), so the artifact cannot have been built from a different tree.
export async function trustedLayout(site, head, manifest, get = github) {
	assert.match(head, SHA, "A full expected head SHA is required");
	const commit = await get("repos/" + site.repository + "/git/commits/" + head);
	assert.equal(commit.sha, head, "GitHub returned a different commit");
	assert.match(commit.tree?.sha ?? "", SHA, "Commit tree missing");
	const tree = await get("repos/" + site.repository + "/git/trees/" + commit.tree.sha);
	assert.equal(tree.sha, commit.tree.sha, "GitHub returned a different tree");
	assert.equal(tree.truncated, false, "Truncated tree listing refused");
	assert.ok(Array.isArray(tree.tree), "Tree entries missing");
	assert.equal(manifest.tree, commit.tree.sha, "Artifact sealed tree differs from the expected head's tree");
	return layoutOfRootEntries(tree.tree);
}
// Binds a sealed artifact to its trusted layout: the manifest's own layout claim must equal the layout of the exact
// head's tree (an absent key for Next.js, "astro" for Astro), or nothing is verified, configured or uploaded.
export async function bindArtifactLayout(site, artifact, head, get = github) {
	const manifest = json(path.join(artifact, "manifest.json"));
	const layout = await trustedLayout(site, head, manifest, get);
	assert.equal(
		artifactLayout(manifest),
		layout,
		"Artifact build layout differs from the layout of the expected head's tree",
	);
	return siteForLayout(site, layout);
}
// The trusted configuration of one layout. "next" returns the site unchanged, so the Next.js build, bundle, seal and
// upload are byte-for-byte what they were before layouts existed.
export function siteForLayout(site, layout) {
	assert.ok(Object.hasOwn(LAYOUTS, layout), "Unknown build layout: " + layout);
	if (layout === "next") return site;
	const l = site.layouts?.[layout];
	assert.ok(l, "No trusted configuration for build layout " + layout);
	for (const key of Object.keys(l))
		assert.ok(
			["entry", "assetsDirectory", "assets"].includes(key),
			"Unexpected build layout key: " + key,
		);
	safeRelative(l.entry);
	safeRelative(l.assetsDirectory);
	for (const key of Object.keys(l.assets ?? {}))
		assert.ok(
			["html_handling", "not_found_handling", "run_worker_first"].includes(key),
			"Unexpected build layout asset key: " + key,
		);
	return { ...site, layout, entry: l.entry, assetsDirectory: l.assetsDirectory, assets: l.assets };
}
// The build's static-asset directory: the OpenNext layout by default.
export const assetsDirectory = (site) => site.assetsDirectory ?? ".open-next/assets";
// The layout a sealed artifact was built with (absent in Next.js manifests, which predate layouts).
// Exactly two shapes are accepted: no "layout" key (Next.js) or the string "astro".
export function artifactLayout(manifest) {
	if (!Object.hasOwn(manifest, "layout")) return "next";
	assert.ok(manifest.layout === "astro", "Unknown artifact build layout");
	return "astro";
}
export function wranglerVersion(site) {
	assert.match(site.wranglerVersion, /^4\.\d+\.\d+$/);
	assert.ok(Number(site.wranglerVersion.split(".")[1]) >= 135);
	return site.wranglerVersion;
}
export function validateRequest(site, request, pr, checks, owner) {
	siteForPR(site, site.pr);
	assert.equal(request.repository, site.repository, "Wrong repository");
	assert.equal(
		request.ref,
		"refs/heads/" + site.defaultBranch,
		"Dispatch must use the trusted default branch",
	);
	assert.equal(
		Number(request.pr),
		site.pr,
		"PR is not in the reviewed target allowlist",
	);
	assert.match(request.head, SHA, "Expected head must be a full immutable SHA");
	assert.equal(pr.state, "open", "PR must remain open");
	assert.equal(pr.merged, false, "Merged PR refused");
	assert.equal(pr.draft, false, "Draft PR refused");
	assert.equal(
		pr.base.repo.full_name,
		site.repository,
		"Wrong PR base repository",
	);
	assert.equal(pr.base.ref, site.defaultBranch, "Wrong PR base branch");
	assert.equal(pr.head.repo.full_name, site.repository, "Fork refused");
	assert.equal(pr.head.sha, request.head, "PR head moved");
	assert.ok(
		checks.runs.length > 0 && checks.runs.length < 100,
		"Missing or truncated check runs",
	);
	assert.ok(
		Array.isArray(site.previewChecks) &&
			site.previewChecks.length > 0 &&
			site.previewChecks.length <= 10,
		"Mandatory preview CI/packaging checks are missing",
	);
	for (const name of site.previewChecks) {
		const c = checks.runs.find(
			(r) => r.name === name && r.app?.slug === "github-actions",
		);
		assert.ok(c, "Missing mandatory PR check: " + name);
		assert.equal(
			c.status,
			"completed",
			"Mandatory PR check is pending: " + name,
		);
		assert.equal(
			c.conclusion,
			"success",
			"Mandatory PR check did not succeed: " + name,
		);
	}
	for (const c of checks.runs) {
		if (ownedCurrentNativeCheck(site, request.head, c, owner)) continue;
		if (
			c.name === NATIVE_CHECK &&
			c.app?.slug === "github-actions" &&
			c.external_id === nativeCheckMarker(site, request.head)
		)
			continue;
		assert.equal(c.status, "completed", "Pending check: " + c.name);
		assert.ok(
			["success", "neutral", "skipped"].includes(c.conclusion),
			"Unsuccessful check: " + c.name,
		);
	}
	assert.ok(checks.statuses.length < 100, "Truncated statuses");
	for (const s of checks.statuses)
		assert.equal(s.state, "success", "Unsuccessful status: " + s.context);
	return {
		schema: 1,
		repository: site.repository,
		pr: site.pr,
		head: request.head,
		worker: site.worker,
		preview: site.preview,
		account: accountId(site),
	};
}
export function configuration(site, root, { upload = false } = {}) {
	const c = {
		name: site.worker,
		main: path.resolve(root, upload ? "modules/worker.js" : site.entry),
		compatibility_date: "2026-10-03",
		compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
		upload_source_maps: false,
		minify: !upload && site.minify,
		no_bundle: upload,
		assets: {
			directory: path.resolve(root, upload ? "assets" : assetsDirectory(site)),
			binding: "ASSETS",
			...site.assets,
		},
		observability: { enabled: true },
		previews: site.previews,
	};
	if (upload) {
		c.find_additional_modules = true;
		c.rules = [
			{ type: "CompiledWasm", globs: ["**/*.wasm"], fallthrough: true },
			{ type: "Data", globs: ["**/*.bin"], fallthrough: true },
			{
				type: "Text",
				globs: ["**/*.txt", "**/*.html", "**/*.json"],
				fallthrough: true,
			},
		];
	}
	assert.ok(
		!("routes" in c) &&
			!("route" in c) &&
			!("triggers" in c) &&
			!("env" in c) &&
			!("build" in c) &&
			!("services" in c),
	);
	assert.ok(!c.previews.services, "Preview must not call a production service");
	assert.ok(
		!c.previews.analytics_engine_datasets,
		"No preview analytics writes",
	);
	assert.ok(!c.previews.secrets, "No inherited preview secrets");
	assert.equal(c.previews.r2_buckets, undefined, "Gallery previews serve media from static assets");
	return c;
}
function safeRelative(p) {
	assert.ok(
		typeof p === "string" &&
			p.length > 0 &&
			p.length < 1024 &&
			!p.includes("\\") &&
			!p.startsWith("/") &&
			!p.includes(":") &&
			p.split("/").every((x) => x && x !== "." && x !== ".."),
		"Unsafe artifact path",
	);
	return p;
}
function files(root, prefix = "") {
	const out = [];
	assert.ok(
		fs.lstatSync(root).isDirectory(),
		"Artifact root must be a directory",
	);
	for (const d of fs
		.readdirSync(root, { withFileTypes: true })
		.sort((a, b) => a.name.localeCompare(b.name))) {
		const rel = safeRelative(prefix + d.name);
		const full = path.join(root, d.name);
		const s = fs.lstatSync(full);
		assert.ok(!s.isSymbolicLink(), "Linked artifact refused: " + rel);
		if (s.isDirectory()) out.push(...files(full, rel + "/"));
		else {
			assert.ok(s.isFile(), "Special artifact refused");
			assert.equal(
				fs.realpathSync(full),
				path.resolve(full),
				"Aliased file refused",
			);
			out.push({
				path: rel,
				bytes: s.size,
				sha256: hash(fs.readFileSync(full)),
			});
		}
		assert.ok(out.length <= 100000, "Artifact file count exceeded");
	}
	return out;
}
function copyTree(from, to, { modules = false } = {}) {
	fs.mkdirSync(to, { recursive: true });
	for (const f of files(from)) {
		if (modules && f.path === "README.md") continue;
		if (modules)
			assert.match(
				f.path,
				/\.(?:js|mjs|wasm|bin|txt|html|json)$/,
				"Unexpected executable/module type",
			);
		const target = path.join(to, f.path);
		fs.mkdirSync(path.dirname(target), { recursive: true });
		fs.copyFileSync(path.join(from, f.path), target);
	}
}
export function seal(site, source, out, plan, mode = "preview") {
	assert.ok(["preview", "production"].includes(mode));
	assert.equal(plan.repository, site.repository);
	assert.match(plan.head, SHA);
	assert.ok(!fs.existsSync(out), "Artifact destination must be new");
	assert.equal(
		execFileSync("git", ["rev-parse", "HEAD"], {
			cwd: source,
			encoding: "utf8",
		}).trim(),
		plan.head,
		"Built checkout identity changed",
	);
	const pkg = json(path.join(source, "package.json"));
	const published = Object.entries({
		...pkg.dependencies,
		...pkg.devDependencies,
	}).filter(([k]) => k.startsWith("@openpresentation/"));
	assert.ok(published.length > 0);
	const runtimeVersion = published[0][1];
	assert.match(runtimeVersion, /^\d+\.\d+\.\d+$/);
	for (const [, v] of published)
		assert.equal(
			v,
			runtimeVersion,
			"Exact shared genuine release pins required",
		);
	fs.mkdirSync(out, { recursive: true });
	copyTree(path.join(source, ".cf-preview-bundle"), path.join(out, "modules"), {
		modules: true,
	});
	copyTree(path.join(source, assetsDirectory(site)), path.join(out, "assets"));
	assert.ok(
		fs.statSync(path.join(out, "modules/worker.js")).size > 0,
		"Bundled worker.js required",
	);
	const inventory = files(out);
	const moduleBytes = inventory
		.filter((f) => f.path.startsWith("modules/"))
		.reduce((a, b) => a + b.bytes, 0);
	assert.ok(
		moduleBytes <= 64 * 1024 * 1024,
		"Worker exceeds 64 MiB uncompressed",
	);
	const tree = execFileSync("git", ["rev-parse", "HEAD^{tree}"], {
		cwd: source,
		encoding: "utf8",
	}).trim();
	if (plan.tree !== undefined)
		assert.equal(
			tree,
			plan.tree,
			"Source tree differs from planned immutable tree",
		);
	const applicationFiles = [
		"package.json",
		"pnpm-lock.yaml",
		"astro.config.mjs",
		"open-next.config.ts",
		"next.config.ts",
		"next.config.mjs",
	]
		.filter((f) => fs.existsSync(path.join(source, f)))
		.map((f) => ({
			path: f,
			sha256: hash(fs.readFileSync(path.join(source, f))),
		}));
	const applicationBuildConfigHash = hash(
		JSON.stringify({
			files: applicationFiles,
			publicVariables: plan.publicBuildInputs ?? plan.publicVariables ?? {},
			entry: site.entry,
			compatibility_date: "2026-10-03",
			compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
			wrangler: wranglerVersion(site),
		}),
	);
	const manifest = {
		...plan,
		mode,
		tree,
		runtimeVersion,
		applicationBuildConfigHash,
		wrangler: wranglerVersion(site),
		sourceConfigSha256: hash(
			fs.readFileSync(path.join(source, "wrangler.jsonc")),
		),
		files: inventory,
		moduleBytes,
		inventorySha256: hash(JSON.stringify(inventory)),
	};
	if (site.layout !== undefined) manifest.layout = site.layout;
	fs.writeFileSync(
		path.join(out, "manifest.json"),
		JSON.stringify(manifest, null, 2) + "\n",
	);
	return manifest;
}
export function verifyArtifact(
	site,
	root,
	expectedHead,
	expectedMode = "preview",
) {
	const manifest = json(path.join(root, "manifest.json"));
	assert.equal(manifest.schema, 1);
	assert.equal(manifest.mode, expectedMode, "Artifact role mismatch");
	assert.match(manifest.tree, SHA);
	assert.match(manifest.applicationBuildConfigHash, /^[a-f0-9]{64}$/);
	assert.equal(manifest.repository, site.repository);
	assert.equal(manifest.pr, site.pr);
	assert.equal(manifest.worker, site.worker);
	assert.equal(manifest.preview, site.preview);
	assert.equal(manifest.account, accountId(site));

	assert.match(manifest.head, SHA);
	if (expectedHead !== undefined) {
		assert.match(expectedHead, SHA);
		assert.equal(
			manifest.head,
			expectedHead,
			"Artifact does not match the immutable planned head",
		);
	}
	assert.equal(manifest.wrangler, wranglerVersion(site));
	assert.equal(
		artifactLayout(manifest),
		site.layout ?? "next",
		"Artifact build layout differs from the trusted layout",
	);
	assert.ok(
		Array.isArray(manifest.files) &&
			manifest.files.length > 1 &&
			manifest.files.length <= 100000,
	);
	const seen = new Set();
	for (const f of manifest.files) {
		safeRelative(f.path);
		assert.ok(f.path.startsWith("modules/") || f.path.startsWith("assets/"));
		assert.ok(!seen.has(f.path), "Duplicate path");
		seen.add(f.path);
		assert.ok(Number.isSafeInteger(f.bytes) && f.bytes >= 0);
		assert.match(f.sha256, /^[a-f0-9]{64}$/);
	}
	const current = files(root).filter((x) => x.path !== "manifest.json");
	assert.deepEqual(current, manifest.files, "Artifact bytes/paths changed");
	assert.equal(hash(JSON.stringify(current)), manifest.inventorySha256);
	assert.ok(current.some((x) => x.path === "modules/worker.js" && x.bytes > 0));
	const bytes = current
		.filter((x) => x.path.startsWith("modules/"))
		.reduce((a, b) => a + b.bytes, 0);
	assert.equal(bytes, manifest.moduleBytes);
	assert.ok(bytes <= 64 * 1024 * 1024);
	return manifest;
}
export function nativeCommand(site, config, head) {
	assert.match(head, SHA);
	return [
		"preview",
		"--config",
		path.resolve(config),
		"--worker-name",
		site.worker,
		"--name",
		site.preview,
		"--tag",
		head,
		"--message",
		"Reviewed " + site.repository + "#" + site.pr + " " + head,
		"--ignore-base-config",
	];
}
async function github(url) {
	assert.ok(process.env.GH_TOKEN, "Read-only GH_TOKEN required");
	const r = await fetch("https://api.github.com/" + url, {
		headers: {
			Authorization: "Bearer " + process.env.GH_TOKEN,
			Accept: "application/vnd.github+json",
			"X-GitHub-Api-Version": "2022-11-28",
		},
	});
	assert.ok(r.ok, "GitHub metadata request failed: " + r.status);
	assert.ok(
		!r.headers.get("link")?.includes('rel="next"'),
		"Paginated response refused",
	);
	return r.json();
}
export async function resolvePlan(site, explicitRequest, metadata = github, env = process.env) {
	const request = explicitRequest ?? {
		repository: env.GITHUB_REPOSITORY,
		ref: env.GITHUB_REF,
		pr: env.PREVIEW_PR,
		head: env.PREVIEW_HEAD,
	};
	assert.equal(request.repository, site.repository);
	assert.equal(request.ref, "refs/heads/" + site.defaultBranch);
	assert.equal(Number(request.pr), site.pr);
	assert.match(request.head, SHA);
	const base = "repos/" + site.repository;
	const pr = await metadata(base + "/pulls/" + site.pr);
	const runs = await metadata(
		base + "/commits/" + request.head + "/check-runs?per_page=100",
	);
	const statuses = await metadata(
		base + "/commits/" + request.head + "/status?per_page=100",
	);

	const checks = { runs: runs.check_runs, statuses: statuses.statuses };
	const owner = await currentNativeCheckOwner(site, request.head, checks, metadata, env);
	return validateRequest(site, request, pr, checks, owner);
}
export function prepareBuildConfiguration(site, root) {
	const c = configuration(site, root);
	const dir = path.resolve(root, ".cf-preview-entry");
	fs.mkdirSync(dir, { recursive: true });
	const original = JSON.stringify("../" + site.entry);
	fs.writeFileSync(path.join(dir, "worker.mjs"), `export { default } from ${original};\nexport * from ${original};\n`);
	c.main = path.join(dir, "worker.mjs");
	return c;
}
/**
 * The production build configuration. Wrangler names its bundle after the entry file, and the seal, verify and upload
 * stages expect `worker.js` (the Next.js entry is cloudflare/worker.mjs; the Preview entry is a wrapper named worker.mjs).
 * The Astro entry is dist/server/entry.mjs, so for that layout the bundle goes through a trusted wrapper named worker.mjs
 * that only re-exports the entry: the same default export and any named export (dist/server/entry.mjs has a default
 * export only). The Next.js configuration is unchanged.
 */
export function prepareProductionBuildConfiguration(site, root) {
	const c = productionConfiguration(site, root, { upload: false });
	if (site.layout === "astro") {
		const original = JSON.stringify("../" + site.entry);
		fs.mkdirSync(path.join(root, ".cf-production-entry"), { recursive: true });
		fs.writeFileSync(
			path.join(root, ".cf-production-entry/worker.mjs"),
			`export { default } from ${original};\nexport * from ${original};\n`,
		);
		c.main = path.resolve(root, ".cf-production-entry/worker.mjs");
	}
	return c;
}
export function sealProduction(site, source, out, plan) {
	return seal(site, source, out, plan, "production");
}
export function productionConfiguration(site, root, { upload = true } = {}) {
	const c = configuration(site, root, { upload });
	delete c.previews;
	assert.ok(site.production, "Explicit production bindings required");
	const allowed = new Set([
		"services",
		"analytics_engine_datasets",
		"vars",
	]);
	for (const key of Object.keys(site.production))
		assert.ok(allowed.has(key), "Unexpected production configuration key");
	Object.assign(c, site.production);
	assert.deepEqual(c.services, [
		{ binding: "WORKER_SELF_REFERENCE", service: site.worker },
	]);
	assert.equal(c.r2_buckets, undefined, "Gallery media ships with static assets");
	return c;
}
export function productionCommand(site, config, head) {
	assert.match(head, SHA);
	return [
		"deploy",
		"--config",
		path.resolve(config),
		"--no-bundle",
		"--name",
		site.worker,
		"--tag",
		head,
		"--message",
		site.repository + " " + head,
	];
}
export async function preflight(
	site,
	request = fetch,
	environment = process.env,
) {
	assert.ok(
		environment.CLOUDFLARE_API_TOKEN,
		"Existing GitHub Cloudflare token required",
	);
	assert.equal(environment.CLOUDFLARE_ACCOUNT_ID, accountId(site));
	const response = await request(
		"https://api.cloudflare.com/client/v4/accounts/" +
			accountId(site) +
			"/workers/workers/" +
			site.worker,
		{
			headers: { Authorization: "Bearer " + environment.CLOUDFLARE_API_TOKEN },
		},
	);
	assert.ok(
		response.ok,
		"Existing parent Worker must be readable; refusing automatic parent provisioning",
	);
	const parent = validateParent(site, await response.json());
	return { account: accountId(site), name: parent.name, id: parent.id };
}
export function validateParent(site, info) {
	assert.match(site.workerId ?? "", /^[a-f0-9]{32}$/, "Set OPF_GALLERY_WORKER_ID to the new Worker’s immutable ID");
	assert.equal(info.success, true);
	assert.equal(info.result.name, site.worker);
	assert.equal(info.result.id, site.workerId, "Parent Worker identity changed");
	return info.result;
}
export function dispatchProductionCommand(site) {
	assert.equal(site.repository, "OpenPresentation/opf-gallery");
	assert.ok(["main", "master"].includes(site.defaultBranch));
	return [
		"workflow",
		"run",
		"cloudflare-deploy.yml",
		"--repo",
		site.repository,
		"--ref",
		site.defaultBranch,
	];
}
async function upload(site, artifact, out, wrangler, expectedHead) {
	assert.match(expectedHead, SHA);
	assert.ok(
		process.env.GH_TOKEN,
		"GitHub deployment recording credential required before any upload",
	);
	assert.equal(
		Number(process.env.PREVIEW_PR),
		site.pr,
		"Upload PR differs from trusted event context",
	);
	const manifest = verifyArtifact(site, artifact, expectedHead);
	const requiredCheck = Number(process.env.NATIVE_CHECK_ID);
	assert.ok(
		Number.isSafeInteger(requiredCheck) && requiredCheck > 0,
		"Trusted source-head Native Preview check is required before upload",
	);
	const pkg = json(path.join(path.dirname(wrangler), "../package.json"));
	assert.equal(
		pkg.version,
		wranglerVersion(site),
		"Uploader must use the reviewed trusted Wrangler",
	);
	await preflight(site);
	await resolvePlan(site, {
		repository: site.repository,
		ref: process.env.GITHUB_REF,
		pr: String(site.pr),
		head: expectedHead,
	});
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cf-native-preview-"));
	try {
		const config = path.join(tmp, "wrangler.json");
		fs.writeFileSync(
			config,
			JSON.stringify(configuration(site, artifact, { upload: true })),
		);
		const args = nativeCommand(site, config, manifest.head);
		const outputFile = path.join(tmp, "preview-output.ndjson");
		fs.writeFileSync(outputFile, "", { flag: "wx", mode: 0o600 });
		try {
			execFileSync(process.execPath, [wrangler, ...args], {
				encoding: "utf8",
				maxBuffer: 128 * 1024 * 1024,
				stdio: ["ignore", "pipe", "pipe"],
				env: {
					...process.env,
					WRANGLER_SEND_METRICS: "false",
					CI: "true",
					WRANGLER_OUTPUT_FILE_PATH: outputFile,
				},
			});
		} catch {
			throw new Error(
				"Native Wrangler upload failed; raw output is withheld because it can include runtime secrets. Inspect receipt-bound Cloudflare metadata before retrying.",
			);
		}
		const machine = readPreviewOutput(site, outputFile, args);
		const native = await previewMetadata(site, machine);
		validatePreviewMetadata(
			site,
			manifest,
			machine,
			native,
			configuration(site, artifact, { upload: true }),
		);
		const receipt = receiptFromPreview(site, manifest, native);
		const checkId = Number(process.env.NATIVE_CHECK_ID);
		assert.ok(
			Number.isSafeInteger(checkId) && checkId > 0,
			"Trusted source-head Native Preview check is required",
		);
		receipt.githubCheckId = checkId;
		fs.writeFileSync(out, JSON.stringify(receipt, null, 2) + "\n");
		const recorded = await openPreviewDeployment(site, receipt);
		fs.writeFileSync(out, JSON.stringify(recorded, null, 2) + "\n");
		console.log(JSON.stringify(recorded, null, 2));
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
}
export function dispatchCommand(site, head) {
	assert.match(head, SHA);
	return [
		"workflow",
		"run",
		"cf-native-preview.yml",
		"--repo",
		site.repository,
		"--ref",
		site.defaultBranch,
		"-f",
		"pr=" + site.pr,
		"-f",
		"expect_head=" + head,
	];
}
async function cleanup(site) {
	await preflight(site);
	return cleanupClosedPreview(site, async (command) => {
		const prefix =
			"/accounts/" +
			accountId(site) +
			"/workers/workers/" +
			site.workerId +
			"/previews";
		assert.ok(command.path.startsWith(prefix));
		assert.ok(["GET", "DELETE"].includes(command.method));
		if (command.method === "DELETE")
			assert.match(command.path.slice(prefix.length), /^\/[a-f0-9]{32}$/);
		const url = new URL("https://api.cloudflare.com/client/v4" + command.path);
		for (const [key, value] of Object.entries(command.query ?? {}))
			url.searchParams.set(key, String(value));
		const response = await fetch(url, {
			method: command.method,
			headers: { Authorization: "Bearer " + process.env.CLOUDFLARE_API_TOKEN },
		});
		assert.ok(
			response.ok,
			"Preview lifecycle API request failed: " + response.status,
		);
		return response.json();
	});
}
export function previewEvent(site, event, context) {
	assert.equal(
		context.ref,
		"refs/heads/" + site.defaultBranch,
		"Trusted default workflow required",
	);
	let head,
		number,
		run = false,
		closed = false;
	if (context.name === "workflow_dispatch") {
		head = context.head;
		number = Number(context.pr);
		run = true;
	} else if (context.name === "pull_request_target") {
		if (event.pull_request?.head?.repo?.full_name !== site.repository)
			return { enabled: false };
		number = event.pull_request.number;
		head = event.pull_request.head.sha;
		closed = event.action === "closed";
		run = ["ready_for_review", "reopened"].includes(event.action);
	} else if (context.name === "workflow_run") {
		const r = event.workflow_run;
		if (
			r?.event !== "pull_request" ||
			r.head_repository?.full_name !== site.repository
		)
			return { enabled: false };
		if (r.name === "Native Worker preview controls")
			assert.equal(
				r.path,
				".github/workflows/cf-native-preview-controls.yml",
				"Wrong controls workflow source",
			);
		assert.ok(
			Array.isArray(r.pull_requests) && r.pull_requests.length === 1,
			"Exactly one PR association required",
		);
		number = r.pull_requests[0].number;
		head = r.head_sha;
		run = true;
	} else throw new Error("Unexpected Preview trigger");
	siteForPR(site, number);
	assert.match(head, SHA);
	return {
		pr: number,
		head,
		run,
		closed,
		reopened:
			context.name === "pull_request_target" && event.action === "reopened",
	};
}
export async function previewContext(site) {
	const event = previewEvent(site, json(process.env.GITHUB_EVENT_PATH), {
		name: process.env.GITHUB_EVENT_NAME,
		ref: process.env.GITHUB_REF,
		head: process.env.PREVIEW_HEAD,
		pr: process.env.PREVIEW_PR,
	});
	if (event.enabled === false) return event;
	site = siteForPR(site, event.pr);
	const pr = await github("repos/" + site.repository + "/pulls/" + site.pr);
	assert.equal(pr.head.repo.full_name, site.repository);
	assert.equal(pr.base.repo.full_name, site.repository);
	assert.equal(pr.base.ref, site.defaultBranch);
	assert.equal(pr.head.sha, event.head, "Superseded Preview event");
	if (event.closed) {
		assert.equal(pr.state, "closed");
		return { enabled: false, cleanup: true, head: event.head, pr: site.pr };
	}
	assert.equal(pr.state, "open");
	if (pr.draft) return { enabled: false };
	const detailsUrl = trustedWorkflowRunUrl(site);
	const check = await announcePreviewCheck(site, event.head, undefined, {
		force: event.reopened,
		detailsUrl,
	});
	let enabled = false;
	let reason = check.qualified
		? "already-qualified"
		: "ordinary-ci-registering";
	if (event.run && !check.qualified) {
		let statusUpdateAttempted = false;
		try {
			const base = "repos/" + site.repository;
			const workflows = await github(
				base +
					"/actions/runs?event=pull_request&head_sha=" +
					event.head +
					"&per_page=100",
			);
			const statuses = await github(
				base + "/commits/" + event.head + "/status?per_page=100",
			);
			const checks = { runs: check.runs, statuses: statuses.statuses };
			const owner = await currentNativeCheckOwner(site, event.head, checks, github);
			const state = previewPrerequisiteState(
				site,
				event.head,
				checks,
				workflows,
				owner,
			);
			reason = state.reason;
			if (state.state === "ready")
				validateRequest(
					site,
					{
						repository: site.repository,
						ref: "refs/heads/" + site.defaultBranch,
						pr: site.pr,
						head: event.head,
					},
					pr,
					checks,
					owner,
				);
			statusUpdateAttempted = true;
			const update = await updatePreviewPrerequisites(
				site,
				event.head,
				check.id,
				state.state,
				detailsUrl,
			);
			assert.notEqual(
				state.state,
				"blocked",
				"Native Preview prerequisites blocked: " + state.reason,
			);
			enabled = state.state === "ready" && !update.qualified;
		} catch (error) {
			if (!statusUpdateAttempted)
				await updatePreviewPrerequisites(
					site,
					event.head,
					check.id,
					"blocked",
					detailsUrl,
				);
			throw error;
		}
	}
	return {
		enabled,
		reason,
		head: event.head,
		pr: site.pr,
		check: check.id,
	};
}

async function productionMetadata(site, command) {
	assert.equal(command.method, "GET");
	const base = "/accounts/" + accountId(site) + "/workers/";
	const allowed = [
		base + "workers/" + site.worker,
		base + "scripts/" + site.worker + "/deployments",
	];
	assert.ok(
		allowed.includes(command.path) ||
			command.path.startsWith(base + "scripts/" + site.worker + "/versions/"),
	);
	const url = new URL("https://api.cloudflare.com/client/v4" + command.path);
	for (const [key, value] of Object.entries(command.query ?? {}))
		url.searchParams.set(key, String(value));
	const response = await fetch(url, {
		headers: { Authorization: "Bearer " + process.env.CLOUDFLARE_API_TOKEN },
	});
	assert.ok(
		response.ok,
		"Actual Worker deployment metadata read failed: " + response.status,
	);
	return response.json();
}
async function recordProduction(site, artifact, head, ndjson, out) {
	await preflight(site);
	const manifest = verifyArtifact(site, artifact, head, "production");
	const version = parseProductionOutput(site, fs.readFileSync(ndjson, "utf8"));
	fs.writeFileSync(
		out,
		JSON.stringify(
			{
				owner: "opf-sites-production-unrecorded-v1",
				phase: "actual-cli-upload-awaiting-metadata",
				repository: site.repository,
				worker: site.worker,
				workerId: site.workerId,
				pr: manifest.pr,
				sourceHead: manifest.head,
				sourceTree: manifest.tree,
				cfVersionId: version,
			},
			null,
			2,
		) + "\n",
	);
	const receipt = await recordProductionDeployment(
		site,
		manifest,
		version,
		(command) => productionMetadata(site, command),
		undefined,
		(receipt) => fs.writeFileSync(out, JSON.stringify(receipt, null, 2) + "\n"),
	);
	fs.writeFileSync(out, JSON.stringify(receipt, null, 2) + "\n");
	console.log(JSON.stringify(receipt, null, 2));
}
async function productionUpload(site, artifact, out, wrangler, head) {
	assert.equal(process.env.GITHUB_REF, "refs/heads/" + site.defaultBranch);
	assert.ok(process.env.GH_TOKEN, "GitHub deployment credential is required");
	assert.equal(site.worker, "opf-gallery", "The official deploy workflow targets the OPF Gallery Worker");
	verifyArtifact(site, artifact, head, "production");
	assert.equal(
		json(path.join(path.dirname(wrangler), "../package.json")).version,
		wranglerVersion(site),
	);
	await preflight(site);
	await currentSuccessfulCI(site, head);
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cf-production-upload-"));
	try {
		const config = path.join(tmp, "wrangler.json"),
			ndjson = path.join(tmp, "output.ndjson");
		fs.writeFileSync(
			config,
			JSON.stringify(productionConfiguration(site, artifact)),
			{ mode: 0o600 },
		);
		try {
			execFileSync(
				process.execPath,
				[wrangler, ...productionCommand(site, config, head)],
				{
					stdio: ["ignore", "pipe", "pipe"],
					maxBuffer: 8 * 1024 * 1024,
					env: {
						...process.env,
						WRANGLER_SEND_METRICS: "false",
						CI: "true",
						WRANGLER_OUTPUT_FILE_PATH: ndjson,
					},
				},
			);
		} catch {
			throw new Error(
				"Production Wrangler upload failed; secret-bearing output is withheld. Inspect actual Worker metadata before retrying.",
			);
		}
		await recordProduction(site, artifact, head, ndjson, out);
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
}
async function productionPlan(site, head) {
	assert.equal(process.env.GITHUB_REF, "refs/heads/" + site.defaultBranch);
	await currentSuccessfulCI(site, head);
	const preview = await mergedPreviewProof(site, head);
	return {
		schema: 1,
		repository: site.repository,
		pr: preview.pr,
		worker: site.worker,
		preview: preview.preview,
		account: accountId(site),
		head,
		tree: preview.sourceTree,
		acceptedPreview: preview,
	};
}
if (
	process.argv[1] &&
	path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
	let site = loadSite();
	const [command, ...args] = process.argv.slice(2);
	let targetPR;
	if (["plan", "build-config", "cleanup", "fail-check"].includes(command))
		targetPR = Number(process.env.PREVIEW_PR);
	else if (
		[
			"upload",
			"upload-config",
			"verify",
			"production-config",
			"record-production",
			"production-upload",
		].includes(command)
	)
		targetPR = json(path.join(args[0], "manifest.json")).pr;
	else if (["seal", "seal-production"].includes(command))
		targetPR = json(args[2]).pr;
	else if (
		[
			"preview-url",
			"report-preview",
			"production-url",
			"report-production",
		].includes(command)
	)
		targetPR = json(args[0]).pr;
	else if (command === "qualification-source") targetPR = json(args[1]).pr;
	if (targetPR !== undefined) site = siteForPR(site, targetPR);
	// The build layout. Building and sealing read it from the committed source tree (the build job). Verifying,
	// configuring and uploading never trust the artifact for it: they read the exact expected head's tree from GitHub
	// and refuse an artifact whose manifest names another tree or another layout.
	if (
		["build-config", "production-build-config", "seal", "seal-production"].includes(command)
	)
		site = siteForLayout(site, detectLayout(args[0]));
	else {
		const expectedHead = {
			verify: args[1],
			"upload-config": args[1],
			"record-production": args[1],
			"production-config": args[2],
			upload: args[3],
			"production-upload": args[3],
		};
		if (Object.hasOwn(expectedHead, command)) {
			assert.match(expectedHead[command] ?? "", SHA, "A full expected head SHA is required");
			site = await bindArtifactLayout(site, args[0], expectedHead[command]);
		}
	}
	if (command === "layout") {
		const layout = detectLayout(args[0]);
		if (process.env.GITHUB_OUTPUT)
			fs.appendFileSync(process.env.GITHUB_OUTPUT, "layout=" + layout + "\n");
		console.log(layout);
	} else if (command === "context") {
		const c = await previewContext(site);
		if (process.env.GITHUB_OUTPUT)
			for (const [key, value] of Object.entries(c))
				fs.appendFileSync(
					process.env.GITHUB_OUTPUT,
					key + "=" + String(value) + "\n",
				);
		console.log(JSON.stringify(c));
	} else if (command === "fail-check")
		console.log(
			JSON.stringify(
				await failPreviewCheck(
					site,
					args[0],
					Number(args[1]),
					undefined,
					trustedWorkflowRunUrl(site),
				),
			),
		);
	else if (command === "dispatch-production")
		console.log(
			execFileSync("gh", dispatchProductionCommand(site), { encoding: "utf8" }),
		);
	else if (command === "dispatch")
		console.log(
			execFileSync(
				"gh",
				dispatchCommand(siteForPR(site, Number(args[0])), args[1]),
				{ encoding: "utf8" },
			),
		);
	else if (command === "cleanup")
		console.log(JSON.stringify(await cleanup(site)));
	else if (command === "preview-url") {
		const receipt = validateReceipt(site, json(args[0]));
		if (process.env.GITHUB_OUTPUT)
			fs.appendFileSync(
				process.env.GITHUB_OUTPUT,
				"url=" + receipt.deploymentUrl + "\nhead=" + receipt.sourceHead + "\n",
			);
		console.log(receipt.deploymentUrl);
	} else if (command === "report-preview")
		console.log(
			JSON.stringify(
				await reportPreviewQualification(
					site,
					json(args[0]),
					args[1],
					undefined,
					args[1] === "success" ? undefined : trustedWorkflowRunUrl(site),
				),
			),
		);
	else if (command === "production-plan")
		fs.writeFileSync(
			args[1],
			JSON.stringify(await productionPlan(site, args[0]), null, 2) + "\n",
		);
	else if (command === "record-production")
		await recordProduction(site, args[0], args[1], args[2], args[3]);
	else if (command === "report-production")
		console.log(
			JSON.stringify(
				await reportProductionQualification(site, json(args[0]), args[1]),
			),
		);
	else if (command === "qualification-source") {
		const r =
			args[2] === "production"
				? validateProductionReceipt(site, json(args[1]))
				: validateReceipt(site, json(args[1]));
		assert.equal(
			execFileSync("git", ["rev-parse", "HEAD"], {
				cwd: args[0],
				encoding: "utf8",
			}).trim(),
			r.sourceHead,
		);
		assert.equal(
			execFileSync("git", ["rev-parse", "HEAD^{tree}"], {
				cwd: args[0],
				encoding: "utf8",
			}).trim(),
			r.sourceTree,
		);
		console.log("Exact qualification source head/tree bound");
	} else if (command === "production-url") {
		const r = validateProductionReceipt(site, json(args[0]));
		const key = args[1] === "canonical" ? "productionUrl" : "immutableUrl";
		const u = new URL(r[key]);
		assert.equal(u.protocol, "https:");
		if (process.env.GITHUB_OUTPUT)
			fs.appendFileSync(
				process.env.GITHUB_OUTPUT,
				"url=" + u.origin + "\nhead=" + r.sourceHead + "\n",
			);
		console.log(u.origin);
	} else if (command === "current-head")
		console.log(JSON.stringify(await currentSuccessfulCI(site, args[0])));
	else if (command === "plan") {
		const p = await resolvePlan(site);
		fs.writeFileSync(args[0], JSON.stringify(p, null, 2) + "\n");
		if (process.env.GITHUB_OUTPUT)
			fs.appendFileSync(process.env.GITHUB_OUTPUT, "sha=" + p.head + "\n");
	} else if (command === "build-config")
		fs.writeFileSync(
			args[1],
			JSON.stringify(prepareBuildConfiguration(site, args[0]), null, 2) + "\n",
		);
	else if (command === "seal")
		console.log(
			JSON.stringify(seal(site, args[0], args[1], json(args[2])), null, 2),
		);
	else if (command === "verify")
		console.log(
			JSON.stringify(verifyArtifact(site, args[0], args[1], args[2]), null, 2),
		);
	else if (command === "production-config") {
		verifyArtifact(site, args[0], args[2], "production");
		fs.writeFileSync(
			args[1],
			JSON.stringify(productionConfiguration(site, args[0]), null, 2) + "\n",
		);
	} else if (command === "upload-config") {
		// The exact configuration `upload` hands to Wrangler, without uploading (local and test use).
		verifyArtifact(site, args[0], args[1]);
		fs.writeFileSync(
			args[2],
			JSON.stringify(configuration(site, args[0], { upload: true }), null, 2) + "\n",
		);
	}
	else if (command === "production-build-config")
		fs.writeFileSync(
			args[1],
			JSON.stringify(prepareProductionBuildConfiguration(site, args[0]), null, 2) + "\n",
		);
	else if (command === "seal-production")
		console.log(
			JSON.stringify(
				sealProduction(site, args[0], args[1], json(args[2])),
				null,
				2,
			),
		);
	else if (command === "production-upload")
		await productionUpload(site, args[0], args[1], args[2], args[3]);
	else if (command === "preflight")
		console.log(JSON.stringify(await preflight(site)));
	else if (command === "upload")
		await upload(site, args[0], args[1], args[2], args[3]);
	else
		throw new Error(
			"Unknown operation; only plan/build-config/seal/verify/upload are supported",
		);
}
