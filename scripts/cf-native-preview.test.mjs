import { fixtureSite, fixtureEnv } from "./fixtures/cf-site.mjs";
import { accountId, workerHost } from "./cf-host.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import {
	previewEvent,
	dispatchProductionCommand,
	wranglerVersion,
	validateParent,
	sealProduction,
	productionConfiguration,
	productionCommand,
	validateRequest,
	configuration,
	nativeCommand,
	seal,
	verifyArtifact,
	detectLayout,
	siteForLayout,
	artifactLayout,
	assetsDirectory,
	prepareBuildConfiguration,
	trustedLayout,
} from "./cf-native-preview.mjs";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
	makeLayoutRepo,
	writeBuildOutput,
	previewPlan,
	portable,
} from "./fixtures/cf-layout-fixture.mjs";
import { siteForPR } from "./cf-deployment-proof.mjs";
const config = fixtureSite();
const site = siteForPR(config, config.bootstrap.pr);
const fixture = () => ({
	request: {
		repository: site.repository,
		ref: "refs/heads/" + site.defaultBranch,
		pr: String(site.pr),
		head: site.bootstrap.head,
	},
	pr: {
		state: "open",
		merged: false,
		draft: false,
		base: { repo: { full_name: site.repository }, ref: site.defaultBranch },
		head: {
			repo: { full_name: site.repository },
			sha: site.bootstrap.head,
		},
	},
	checks: {
		runs: site.previewChecks.map((name) => ({
			name,
			status: "completed",
			conclusion: "success",
			app: { slug: "github-actions" },
		})),
		statuses: [],
	},
});
const check = (f) =>
	validateRequest(site, f.request, f.pr, f.checks, f.comparison);
test("only the current same-repository open PR at its full exact head is accepted", () => {
	const f = fixture();
	assert.equal(check(f).head, site.bootstrap.head);
	for (const mutate of [
		(f) => (f.request.repository = "foreign/repo"),
		(f) => (f.request.ref = "refs/pull/1/merge"),
		(f) => (f.request.pr = "999"),
		(f) => (f.request.head = "abc123"),
		(f) => (f.pr.state = "closed"),
		(f) => (f.pr.merged = true),
		(f) => (f.pr.draft = true),
		(f) => (f.pr.head.repo.full_name = "fork/repo"),
		(f) => (f.pr.base.repo.full_name = "fork/repo"),
		(f) => (f.pr.base.ref = "feature"),
		(f) => (f.pr.head.sha = "f".repeat(40)),
	]) {
		const f = fixture();
		mutate(f);
		assert.throws(() => check(f));
	}
});
test("future same-repository PRs use their own exact source and are not bound to the 033 bootstrap", () => {
	const f = fixture(),
		future = siteForPR(config, site.pr + 10);
	f.request.pr = String(future.pr);
	f.request.head = f.pr.head.sha = "f".repeat(40);
	assert.equal(
		validateRequest(future, f.request, f.pr, f.checks).pr,
		future.pr,
	);
	assert.equal(future.preview, "pr-" + future.pr);
	assert.throws(() => siteForPR(config, 0));
	assert.throws(() => siteForPR(config, 1.2));
	assert.throws(() => siteForPR(site, site.pr + 1));
});

test("pending, red, missing and truncated check sets cannot authorize an upload", () => {
	for (const mutate of [
		(f) => (f.checks.runs = []),
		(f) => (f.checks.runs[0].status = "in_progress"),
		(f) => (f.checks.runs[0].conclusion = "failure"),
		(f) => (f.checks.statuses = [{ context: "third-party", state: "pending" }]),
		(f) =>
			(f.checks.runs = Array.from({ length: 100 }, () => ({
				status: "completed",
				conclusion: "success",
			}))),
	]) {
		const f = fixture();
		mutate(f);
		assert.throws(() => check(f));
	}
});
test("preview configuration has no production routes, build hooks, service traffic or analytics writes", () => {
	const c = configuration(site, "/bundle", { upload: true });
	assert.equal(c.no_bundle, true);
	assert.equal(c.upload_source_maps, false);
	assert.equal(c.assets.binding, "ASSETS");
	assert.equal(c.name, site.worker);
	assert.deepEqual(c.previews, site.previews);
	for (const key of ["route", "routes", "triggers", "build", "env", "services"])
		assert.equal(c[key], undefined);
	assert.equal(c.previews.services, undefined);
	assert.equal(c.previews.analytics_engine_datasets, undefined);
	const bad = structuredClone(site);
	bad.previews.services = [
		{ binding: "WORKER_SELF_REFERENCE", service: site.worker },
	];
	assert.throws(() => configuration(bad, "/bundle"));
	assert.equal(c.previews.r2_buckets, undefined);
});
test("the secret-bearing command can invoke only native preview with explicit target and no inherited base", () => {
	const args = nativeCommand(
		site,
		"/reviewed/wrangler.json",
		site.bootstrap.head,
	);
	assert.equal(args[0], "preview");
	assert.ok(!args.includes("deploy"));
	assert.ok(!args.includes("versions"));
	assert.ok(args.includes("--ignore-base-config"));
	assert.equal(args[args.indexOf("--worker-name") + 1], site.worker);
	assert.equal(args[args.indexOf("--name") + 1], site.preview);
	assert.equal(args[args.indexOf("--tag") + 1], site.bootstrap.head);
	assert.throws(() => nativeCommand(site, "/x", "latest"));
	assert.notEqual(site.worker, "example-other-worker");
	assert.equal(site.accountId, fixtureEnv.OPF_GALLERY_ACCOUNT_ID);
	assert.equal(wranglerVersion(site), site.wranglerVersion);
});
function archiveFixture() {
	const root = fs.mkdtempSync(
		path.join(os.tmpdir(), "cf-native-preview-test-"),
	);
	const source = path.join(root, "source"),
		out = path.join(root, "artifact");
	fs.mkdirSync(source);
	execFileSync("git", ["init", "-q"], { cwd: source });
	execFileSync(
		"git",
		[
			"-c",
			"user.name=Preview Tests",
			"-c",
			"user.email=preview@example.invalid",
			"commit",
			"--allow-empty",
			"-m",
			"fixture",
		],
		{ cwd: source, stdio: "ignore" },
	);
	const head = execFileSync("git", ["rev-parse", "HEAD"], {
		cwd: source,
		encoding: "utf8",
	}).trim();
	fs.writeFileSync(
		path.join(source, "package.json"),
		JSON.stringify({ dependencies: { "@openpresentation/opf": "0.33.0" } }),
	);
	fs.writeFileSync(path.join(source, "wrangler.jsonc"), "{}");
	fs.mkdirSync(path.join(source, ".cf-preview-bundle"));
	fs.writeFileSync(
		path.join(source, ".cf-preview-bundle/worker.js"),
		'export default {fetch(){return new Response("sealed")}}',
	);
	fs.writeFileSync(
		path.join(source, ".cf-preview-bundle/shape.wasm"),
		Buffer.from([0, 97, 115, 109, 1, 0, 0, 0]),
	);
	fs.writeFileSync(
		path.join(source, ".cf-preview-bundle/README.md"),
		"Wrangler dry-run note",
	);
	fs.mkdirSync(path.join(source, ".open-next/assets"), { recursive: true });
	fs.writeFileSync(
		path.join(source, ".open-next/assets/index.html"),
		"<p>sealed assets</p>",
	);
	const plan = {
		schema: 1,
		repository: site.repository,
		pr: site.pr,
		head,
		worker: site.worker,
		preview: site.preview,
		account: site.accountId,
	};
	return { root, source, out, plan };
}
test("actual regular-file sealed bundle and assets verify; source identity, version and destination remain guarded", () => {
	const f = archiveFixture();
	try {
		const m = seal(site, f.source, f.out, f.plan);
		assert.equal(m.files.length, 3);
		assert.equal(verifyArtifact(site, f.out).head, f.plan.head);
		assert.throws(() => seal(site, f.source, f.out, f.plan));
		assert.throws(() =>
			seal(site, f.source, path.join(f.root, "wrong"), {
				...f.plan,
				head: "f".repeat(40),
			}),
		);
		fs.writeFileSync(
			path.join(f.source, "package.json"),
			JSON.stringify({
				dependencies: {
					"@openpresentation/opf": "0.33.0",
					"@openpresentation/gallery": "0.32.0",
				},
			}),
		);
		assert.throws(() =>
			seal(site, f.source, path.join(f.root, "version"), f.plan),
		);
	} finally {
		fs.rmSync(f.root, { recursive: true, force: true });
	}
});
for (const kind of [
	"asset-bytes",
	"worker-bytes",
	"extra-file",
	"removed-file",
	"manifest-traversal",
	"manifest-duplicate",
	"wrong-worker",
	"wrong-repository",
	"wrong-account",
	"wrong-wrangler",
])
	test("sealed artifact refuses " + kind, () => {
		const f = archiveFixture();
		try {
			seal(site, f.source, f.out, f.plan);
			const manifestPath = path.join(f.out, "manifest.json");
			const m = JSON.parse(fs.readFileSync(manifestPath));
			if (kind === "asset-bytes")
				fs.appendFileSync(path.join(f.out, "assets/index.html"), "changed");
			else if (kind === "worker-bytes")
				fs.appendFileSync(path.join(f.out, "modules/worker.js"), "changed");
			else if (kind === "extra-file")
				fs.writeFileSync(path.join(f.out, "assets/extra"), "unsealed");
			else if (kind === "removed-file")
				fs.unlinkSync(path.join(f.out, "modules/shape.wasm"));
			else {
				if (kind === "manifest-traversal") m.files[0].path = "../outside";
				if (kind === "manifest-duplicate") m.files.push(m.files[0]);
				if (kind === "wrong-worker") m.worker = "example-other-worker";
				if (kind === "wrong-repository") m.repository = "foreign/repo";
				if (kind === "wrong-account") m.account = "0".repeat(32);
				if (kind === "wrong-wrangler") m.wrangler = "latest";
				fs.writeFileSync(manifestPath, JSON.stringify(m));
			}
			assert.throws(() => verifyArtifact(site, f.out));
		} finally {
			fs.rmSync(f.root, { recursive: true, force: true });
		}
	});
test("linked directories are refused without needing privileged file links on Windows", () => {
	const f = archiveFixture();
	try {
		const target = path.join(f.root, "outside");
		fs.mkdirSync(target);
		fs.writeFileSync(path.join(target, "outside.txt"), "outside");
		fs.symlinkSync(
			target,
			path.join(f.source, ".open-next/assets/link"),
			process.platform === "win32" ? "junction" : "dir",
		);
		assert.throws(() => seal(site, f.source, f.out, f.plan), /Linked artifact/);
	} finally {
		fs.rmSync(f.root, { recursive: true, force: true });
	}
});

test("parent preflight cannot provision or substitute a different Worker", () => {
	assert.equal(
		validateParent(site, {
			success: true,
			result: { name: site.worker, id: site.workerId },
		}).name,
		site.worker,
	);
	for (const value of [
		{ success: false, result: { name: site.worker, id: site.workerId } },
		{ success: true, result: { name: "example-other-worker", id: site.workerId } },
		{ success: true, result: { name: site.worker, id: "replacement" } },
		{ success: true, result: null },
	])
		assert.throws(() => validateParent(site, value));
});
test("independently planned head is required at artifact verification", () => {
	const f = archiveFixture();
	try {
		seal(site, f.source, f.out, f.plan);
		assert.equal(verifyArtifact(site, f.out, f.plan.head).head, f.plan.head);
		assert.throws(() => verifyArtifact(site, f.out, "f".repeat(40)));
		assert.throws(() => verifyArtifact(site, f.out, "latest"));
	} finally {
		fs.rmSync(f.root, { recursive: true, force: true });
	}
});
test("native preview version must be an exact supported trusted pin", () => {
	for (const version of ["latest", "^4.152.0", "4.134.0", "5.1.0", null])
		assert.throws(() => wranglerVersion({ ...site, wranglerVersion: version }));
});

test("production artifact is role-bound and preserves public-input proof without re-bundling", () => {
	const f = archiveFixture();
	try {
		f.plan.publicBuildInputs = { NEXT_PUBLIC_EXAMPLE: "public-value" };
		const m = sealProduction(site, f.source, f.out, f.plan);
		assert.deepEqual(m.publicBuildInputs, f.plan.publicBuildInputs);
		assert.equal(
			verifyArtifact(site, f.out, f.plan.head, "production").mode,
			"production",
		);
		assert.throws(() => verifyArtifact(site, f.out, f.plan.head));
		assert.throws(() =>
			verifyArtifact(site, f.out, "f".repeat(40), "production"),
		);
		const c = productionConfiguration(site, f.out);
		assert.equal(c.no_bundle, true);
		assert.equal(c.previews, undefined);
		assert.deepEqual(c.services, [
			{ binding: "WORKER_SELF_REFERENCE", service: site.worker },
		]);
		for (const key of ["route", "routes", "build", "env", "triggers"])
			assert.equal(c[key], undefined);
		const cmd = productionCommand(site, "/trusted/config", f.plan.head);
		assert.equal(cmd[0], "deploy");
		assert.ok(cmd.includes("--no-bundle"));
		assert.ok(!cmd.includes("preview"));
		assert.equal(cmd[cmd.indexOf("--name") + 1], site.worker);
	} finally {
		fs.rmSync(f.root, { recursive: true, force: true });
	}
});

test("only the pipeline's exact own Native Preview check is excluded from pre-upload regular CI", () => {
	const f = fixture();
	f.checks.runs.push({
		name: "Native Preview",
		status: "queued",
		external_id:
			"opf-sites-native-preview-v1:" + site.pr + ":" + site.bootstrap.head,
		app: { slug: "github-actions" },
	});
	assert.equal(check(f).head, site.bootstrap.head);
	f.checks.runs.at(-1).external_id = "foreign";
	assert.throws(() => check(f));
	f.checks.runs.at(-1).external_id =
		"opf-sites-native-preview-v1:" + site.pr + ":" + site.bootstrap.head;
	f.checks.runs.at(-1).app.slug = "foreign";
	assert.throws(() => check(f));
});

test("trusted preview events derive any current PR without borrowing mutable workflow association SHAs", () => {
	const context = {
		ref: "refs/heads/" + config.defaultBranch,
		name: "pull_request_target",
	};
	const event = {
		action: "synchronize",
		pull_request: {
			number: site.pr + 40,
			head: { sha: site.bootstrap.head, repo: { full_name: site.repository } },
		},
	};
	assert.deepEqual(previewEvent(config, event, context), {
		pr: site.pr + 40,
		head: site.bootstrap.head,
		run: false,
		closed: false,
		reopened: false,
	});
	assert.equal(
		previewEvent(config, { ...event, action: "closed" }, context).closed,
		true,
	);
	assert.equal(
		previewEvent(config, { ...event, action: "ready_for_review" }, context).run,
		true,
	);
	assert.deepEqual(
		previewEvent(
			config,
			{
				...event,
				pull_request: {
					...event.pull_request,
					head: { repo: { full_name: "fork/repo" } },
				},
			},
			context,
		),
		{ enabled: false },
	);
	assert.throws(() =>
		previewEvent(config, event, { ...context, ref: "refs/pull/1/merge" }),
	);
	const w = {
		workflow_run: {
			event: "pull_request",
			head_repository: { full_name: site.repository },
			head_sha: "f".repeat(40),
			pull_requests: [
				{ number: site.pr + 40, head: { sha: site.bootstrap.head } },
			],
		},
	};
	const result = previewEvent(config, w, { ...context, name: "workflow_run" });
	assert.equal(result.head, "f".repeat(40));
	assert.equal(result.pr, site.pr + 40);
	assert.throws(() =>
		previewEvent(
			config,
			{ workflow_run: { ...w.workflow_run, pull_requests: [] } },
			{ ...context, name: "workflow_run" },
		),
	);
	assert.equal(
		previewEvent(
			config,
			{},
			{
				...context,
				name: "workflow_dispatch",
				pr: String(site.pr + 50),
				head: site.bootstrap.head,
			},
		).pr,
		site.pr + 50,
	);
});
test("mandatory application and packaging checks cannot be absent, skipped, or foreign", () => {
	for (const mutate of [
		(f) => f.checks.runs.shift(),
		(f) => (f.checks.runs[0].conclusion = "skipped"),
		(f) => (f.checks.runs[0].app.slug = "foreign"),
	]) {
		const f = fixture();
		mutate(f);
		assert.throws(() => check(f));
	}
});

test("hosting requires a valid deployment account and Workers subdomain", () => {
 assert.equal(accountId(site), fixtureEnv.OPF_GALLERY_ACCOUNT_ID);
 assert.equal(workerHost(site), "opf-gallery.example-team.workers.dev");
 for (const invalid of [undefined, "", "123", "a".repeat(33)]) assert.throws(() => accountId({ accountId: invalid }));
 for (const invalid of [undefined, "", "-prefix", "suffix-", "two.labels", "a".repeat(64)]) assert.throws(() => workerHost({ workersSubdomain: invalid }));
});
test("production command dispatches only trusted default Actions and cannot upload locally", () => {
	const args = dispatchProductionCommand(site);
	assert.deepEqual(args, [
		"workflow",
		"run",
		"cloudflare-deploy.yml",
		"--repo",
		site.repository,
		"--ref",
		site.defaultBranch,
	]);
	assert.ok(!args.includes("deploy"));
	assert.throws(() =>
		dispatchProductionCommand({ ...site, defaultBranch: "unreviewed" }),
	);
});

// Build layouts: the Next.js (OpenNext) path stays exactly as it was; the Astro path is a second trusted configuration.
function layoutRepo(files, { link = [] } = {}) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "cf-layout-"));
	for (const [file, text] of Object.entries(files)) {
		fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
		fs.writeFileSync(path.join(root, file), text);
	}
	execFileSync("git", ["init", "-q"], { cwd: root });
	execFileSync("git", ["add", "-A"], { cwd: root });
	for (const [file, target] of link)
		execFileSync("git", ["update-index", "--add", "--cacheinfo", "120000," +
			execFileSync("git", ["hash-object", "-w", "--stdin"], { cwd: root, input: target, encoding: "utf8" }).trim() +
			"," + file], { cwd: root });
	execFileSync(
		"git",
		["-c", "user.name=Preview Tests", "-c", "user.email=preview@example.invalid", "commit", "-q", "--allow-empty", "-m", "fixture"],
		{ cwd: root, stdio: "ignore" },
	);
	return root;
}
test("the build layout comes from exactly one committed config file, never from build output or links", () => {
	const roots = [];
	const repo = (...a) => {
		const r = layoutRepo(...a);
		roots.push(r);
		return r;
	};
	try {
		assert.equal(detectLayout(repo({ "open-next.config.ts": "export default {}" })), "next");
		assert.equal(detectLayout(repo({ "astro.config.mjs": "export default {}" })), "astro");
		assert.equal(
			detectLayout(repo({ "astro.config.mjs": "", "docs/open-next.config.ts": "" })),
			"astro",
			"only the root counts",
		);
		assert.throws(() => detectLayout(repo({ "README.md": "" })), /Exactly one build layout/);
		assert.throws(
			() => detectLayout(repo({ "open-next.config.ts": "", "astro.config.mjs": "" })),
			/Exactly one build layout/,
		);
		const untracked = repo({ "open-next.config.ts": "" });
		fs.writeFileSync(path.join(untracked, "astro.config.mjs"), "written by a build");
		assert.equal(detectLayout(untracked), "next", "untracked files never change the layout");
		const nextWithLink = repo({ "open-next.config.ts": "" }, { link: [["astro.config.mjs", "/etc/passwd"]] });
		assert.match(
			execFileSync("git", ["ls-tree", "HEAD", "astro.config.mjs"], { cwd: nextWithLink, encoding: "utf8" }),
			/^120000 /,
			"the fixture really commits a link",
		);
		assert.equal(detectLayout(nextWithLink), "next", "a committed link is not a regular file and never selects a layout");
		const linkedOnly = repo({}, { link: [["astro.config.mjs", "elsewhere.mjs"]] });
		assert.throws(() => detectLayout(linkedOnly), /none/);
	} finally {
		for (const r of roots) fs.rmSync(r, { recursive: true, force: true });
	}
});
test("the Next.js layout is the unchanged top-level configuration", () => {
	assert.equal(siteForLayout(site, "next"), site, "same object: nothing is added or overridden");
	assert.equal(assetsDirectory(site), ".open-next/assets");
	const root = path.resolve("/fixture");
	const c = configuration(site, root);
	assert.equal(c.main, path.resolve(root, "cloudflare/worker.mjs"));
	assert.equal(c.assets.directory, path.resolve(root, ".open-next/assets"));
	assert.deepEqual(c.assets, { directory: path.resolve(root, ".open-next/assets"), binding: "ASSETS", html_handling: "none" });
	const u = configuration(site, root, { upload: true });
	assert.deepEqual(u.assets, { directory: path.resolve(root, "assets"), binding: "ASSETS", html_handling: "none" });
	const f = archiveFixture();
	try {
		const m = seal(site, f.source, f.out, f.plan);
		assert.equal("layout" in m, false, "Next.js manifests keep their shape");
		assert.equal(artifactLayout(m), "next");
		assert.equal(verifyArtifact(site, f.out).head, f.plan.head);
		assert.throws(() => verifyArtifact(siteForLayout(site, "astro"), f.out), /build layout/);
	} finally {
		fs.rmSync(f.root, { recursive: true, force: true });
	}
});
test("the Astro layout seals dist/client and uploads with its trusted routing only", () => {
	const astro = siteForLayout(site, "astro");
	assert.equal(astro.layout, "astro");
	assert.equal(assetsDirectory(astro), "dist/client");
	for (const key of ["repository", "worker", "pr", "preview", "previews", "production", "wranglerVersion", "minify"])
		assert.deepEqual(astro[key], site[key], key + " is shared by every layout");
	const root = path.resolve("/fixture");
	const c = configuration(astro, root);
	assert.equal(c.main, path.resolve(root, "dist/server/entry.mjs"));
	assert.equal(c.assets.directory, path.resolve(root, "dist/client"));
	const u = configuration(astro, root, { upload: true });
	assert.equal(u.main, path.resolve(root, "modules/worker.js"));
	assert.deepEqual(u.assets, {
		directory: path.resolve(root, "assets"),
		binding: "ASSETS",
		html_handling: "none",
		run_worker_first: ["/*", "!/_astro/*", "!/opf-editor/*.*"],
	});
	assert.equal(u.no_bundle, true);
	assert.equal(u.previews.r2_buckets, undefined, "no production media in Preview");
	const p = productionConfiguration(astro, root);
	assert.deepEqual(p.services, [{ binding: "WORKER_SELF_REFERENCE", service: site.worker }]);
	assert.equal(p.previews, undefined);

	const f = archiveFixture();
	try {
		fs.rmSync(path.join(f.source, ".open-next"), { recursive: true });
		fs.mkdirSync(path.join(f.source, "dist/client/_astro"), { recursive: true });
		fs.writeFileSync(path.join(f.source, "dist/client/index.html"), "<p>astro</p>");
		fs.writeFileSync(path.join(f.source, "dist/client/_astro/a.js"), "export{}");
		assert.throws(
			() => seal(site, f.source, path.join(f.root, "as-next"), f.plan),
			/ENOENT/,
			"the Next.js layout cannot seal an Astro build",
		);
		const m = seal(astro, f.source, f.out, f.plan);
		assert.equal(m.layout, "astro");
		assert.deepEqual(
			m.files.filter((x) => x.path.startsWith("assets/")).map((x) => x.path),
			["assets/_astro/a.js", "assets/index.html"],
		);
		assert.equal(verifyArtifact(astro, f.out, f.plan.head).layout, "astro");
		assert.throws(() => verifyArtifact(site, f.out), /build layout/);
		const manifestPath = path.join(f.out, "manifest.json");
		const original = fs.readFileSync(manifestPath, "utf8");
		for (const layout of ["next", "vite", ""]) {
			fs.writeFileSync(manifestPath, JSON.stringify({ ...JSON.parse(original), layout }));
			assert.throws(() => artifactLayout(JSON.parse(fs.readFileSync(manifestPath))));
		}
		const productionOut = path.join(f.root, "production");
		assert.equal(sealProduction(astro, f.source, productionOut, f.plan).layout, "astro");
		assert.equal(verifyArtifact(astro, productionOut, f.plan.head, "production").mode, "production");
	} finally {
		fs.rmSync(f.root, { recursive: true, force: true });
	}
});
test("the Astro build configuration wraps its own entry to serve the sealed assets", () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "cf-layout-build-"));
	try {
		const c = prepareBuildConfiguration(siteForLayout(site, "astro"), root);
		assert.equal(c.main, path.resolve(root, ".cf-preview-entry/worker.mjs"));
		assert.match(
			fs.readFileSync(path.join(root, ".cf-preview-entry/worker.mjs"), "utf8"),
			/export \{ default \} from "\.\.\/dist\/server\/entry\.mjs"/,
		);
		assert.equal(fs.existsSync(path.join(root, ".cf-preview-media-proxy.mjs")), false);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});
test("a layout can only name its entry, asset directory and asset routing", () => {
	for (const extra of [{ previews: { r2_buckets: [] } }, { production: {} }, { wranglerVersion: "4.200.0" }, { worker: "other" }])
		assert.throws(
			() => siteForLayout({ ...site, layouts: { astro: { ...site.layouts.astro, ...extra } } }, "astro"),
			/Unexpected build layout key/,
		);
	assert.throws(() => siteForLayout(site, "vite"), /Unknown build layout/);
	assert.throws(() => siteForLayout({ ...site, layouts: undefined }, "astro"), /No trusted configuration/);
});

// S3: the layout of untrusted manifest JSON is exactly absent (Next.js) or the string "astro".
test("an artifact layout is only an absent key or exactly the string astro", () => {
	assert.equal(artifactLayout({}), "next");
	assert.equal(artifactLayout({ layout: "astro" }), "astro");
	for (const layout of [
		["astro"],
		["next"],
		{ astro: true },
		{ toString: () => "astro" },
		1,
		0,
		true,
		null,
		"",
		"next",
		"Astro",
		"ASTRO",
		" astro",
		"astro ",
		"astro\n",
		"vite",
	])
		assert.throws(() => artifactLayout({ layout }), /Unknown artifact build layout/, JSON.stringify(layout));
});

// S1: the trusted uploader reads the layout from the Git tree of the exact head it binds to, through the GitHub API.
function fakeGit({ head, tree, entries, commitSha = head, treeSha = tree, truncated = false }) {
	return async (url) => {
		if (url === "repos/" + site.repository + "/git/commits/" + head) return { sha: commitSha, tree: { sha: tree } };
		if (url === "repos/" + site.repository + "/git/trees/" + tree) return { sha: treeSha, truncated, tree: entries };
		throw new Error("unexpected " + url);
	};
}
const blob = (p, mode = "100644") => ({ path: p, mode, type: mode === "040000" ? "tree" : mode === "160000" ? "commit" : "blob", sha: "a".repeat(40) });
test("the trusted layout comes from the root tree of the exact head and refuses anything ambiguous", async () => {
	const head = "1".repeat(40), tree = "2".repeat(40);
	const layout = (entries, extra = {}) => trustedLayout(site, head, { tree }, fakeGit({ head, tree, entries, ...extra }));
	assert.equal(await layout([blob("open-next.config.ts"), blob("package.json")]), "next");
	assert.equal(await layout([blob("astro.config.mjs", "100755")]), "astro");
	await assert.rejects(layout([blob("open-next.config.ts"), blob("astro.config.mjs")]), /Exactly one build layout/);
	await assert.rejects(layout([blob("package.json")]), /found: none/);
	for (const mode of ["120000", "040000", "160000"])
		assert.equal(await layout([blob("open-next.config.ts"), blob("astro.config.mjs", mode)]), "next", mode + " never selects a layout");
	await assert.rejects(layout([blob("astro.config.mjs")], { commitSha: "3".repeat(40) }), /commit/);
	await assert.rejects(layout([blob("astro.config.mjs")], { treeSha: "3".repeat(40) }), /tree/);
	await assert.rejects(layout([blob("astro.config.mjs")], { truncated: true }), /truncated/i);
	await assert.rejects(
		trustedLayout(site, head, { tree: "4".repeat(40) }, fakeGit({ head, tree, entries: [blob("astro.config.mjs")] })),
		/sealed tree/,
	);
	await assert.rejects(trustedLayout(site, "not-a-sha", { tree }, fakeGit({ head, tree, entries: [] })));
});

// S2: the CLI end to end, with a fake GitHub API served from the fixture repository.
const SCRIPT = fileURLToPath(new URL("./cf-native-preview.mjs", import.meta.url));
const FAKE_GITHUB = pathToFileURL(fileURLToPath(new URL("./fixtures/fake-github-api.mjs", import.meta.url))).href;
const GOLDEN = JSON.parse(
	fs.readFileSync(new URL("./fixtures/cf-native-preview-next-golden.json", import.meta.url), "utf8"),
);
function cli(repo, ...args) {
	const env = { ...process.env, ...fixtureEnv, GH_TOKEN: "test-token", PREVIEW_PR: "18", CF_FAKE_GITHUB_REPO: repo };
	delete env.GITHUB_OUTPUT;
	return execFileSync(process.execPath, ["--import", FAKE_GITHUB, SCRIPT, ...args], {
		env,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	});
}
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
function layoutWorkspace(layout, configs = [layout === "astro" ? "astro.config.mjs" : "open-next.config.ts"]) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "cf-layout-cli-"));
	const source = path.join(root, "source");
	const { head, tree } = makeLayoutRepo(source, { configs });
	writeBuildOutput(source, layout);
	const plan = path.join(root, "plan.json");
	fs.writeFileSync(plan, JSON.stringify(previewPlan(site, head)));
	return { root, source, head, tree, plan, at: (name) => path.join(root, name) };
}
// Runs every trusted stage of one layout through the CLI; returns what each stage wrote.
function runStages(w) {
	const out = { layout: cli(w.source, "layout", w.source).trim() };
	cli(w.source, "build-config", w.source, path.join(w.source, ".cf-preview-build.json"));
	out.buildConfig = readJson(path.join(w.source, ".cf-preview-build.json"));
	out.entryWrapper = fs.readFileSync(path.join(w.source, ".cf-preview-entry/worker.mjs"), "utf8");
	cli(w.source, "production-build-config", w.source, path.join(w.source, ".cf-production-build.json"));
	out.productionBuildConfig = readJson(path.join(w.source, ".cf-production-build.json"));
	cli(w.source, "seal", w.source, w.at("artifact"), w.plan);
	out.manifest = readJson(w.at("artifact/manifest.json"));
	cli(w.source, "verify", w.at("artifact"), w.head);
	cli(w.source, "upload-config", w.at("artifact"), w.head, w.at("upload.json"));
	out.uploadConfig = readJson(w.at("upload.json"));
	cli(w.source, "seal-production", w.source, w.at("production"), w.plan);
	out.productionManifest = readJson(w.at("production/manifest.json"));
	cli(w.source, "verify", w.at("production"), w.head, "production");
	cli(w.source, "production-config", w.at("production"), w.at("production-upload.json"), w.head);
	out.productionUploadConfig = readJson(w.at("production-upload.json"));
	return portable(out, { source: w.source, artifact: w.at("artifact"), production: w.at("production") });
}
test("CLI: the Next.js fixture produces the expected deployment configuration and sealed inventories", () => {
	const w = layoutWorkspace("next");
	try {
		assert.equal(w.head, GOLDEN.head, "the fixture commit is deterministic");
		const out = runStages(w);
		assert.equal(out.layout, "next");
		for (const key of ["buildConfig", "entryWrapper", "productionBuildConfig", "manifest", "uploadConfig", "productionManifest", "productionUploadConfig"])
			assert.deepEqual(out[key], GOLDEN[key], key + " differs from today's Next.js output");
	} finally {
		fs.rmSync(w.root, { recursive: true, force: true });
	}
});
test("CLI: the Astro layout builds, seals, verifies and configures the upload from dist/", () => {
	const w = layoutWorkspace("astro");
	try {
		const out = runStages(w);
		assert.equal(out.layout, "astro");
		assert.match(out.entryWrapper, /^export \{ default \} from "\.\.\/dist\/server\/entry\.mjs";/);
		assert.equal(out.buildConfig.assets.directory, "<source>/dist/client");
		// Production bundles through a trusted wrapper named worker.mjs (Wrangler names the bundle after the entry; the seal
		// requires modules/worker.js) that only re-exports the Astro entry.
		assert.equal(out.productionBuildConfig.main, "<source>/.cf-production-entry/worker.mjs");
		assert.equal(
			fs.readFileSync(path.join(w.source, ".cf-production-entry/worker.mjs"), "utf8"),
			'export { default } from "../dist/server/entry.mjs";\nexport * from "../dist/server/entry.mjs";\n',
		);
		assert.equal(out.manifest.layout, "astro");
		assert.equal(out.productionManifest.layout, "astro");
		const routing = ["/*", "!/_astro/*", "!/opf-editor/*.*"];
		assert.deepEqual(out.uploadConfig.assets, { directory: "<artifact>/assets", binding: "ASSETS", html_handling: "none", run_worker_first: routing });
		assert.deepEqual(out.productionUploadConfig.assets, { directory: "<production>/assets", binding: "ASSETS", html_handling: "none", run_worker_first: routing });
		// Apart from the layout's own three settings, Astro and Next.js configurations are the same.
		const strip = (c) => ({ ...c, main: undefined, assets: undefined });
		assert.deepEqual(strip(out.uploadConfig), strip(GOLDEN.uploadConfig));
		assert.deepEqual(strip(out.productionUploadConfig), strip(GOLDEN.productionUploadConfig));
	} finally {
		fs.rmSync(w.root, { recursive: true, force: true });
	}
});
test("CLI: a missing, ambiguous or tampered layout fails closed before any upload, in Preview and production", () => {
	const fails = (pattern, ...args) => assert.throws(() => cli(...args), (e) => pattern.test(String(e.stderr)), args.join(" "));
	for (const configs of [[], ["open-next.config.ts", "astro.config.mjs"]]) {
		const w = layoutWorkspace("next", configs);
		try {
			fails(/Exactly one build layout/, w.source, "layout", w.source);
			fails(/Exactly one build layout/, w.source, "build-config", w.source, w.at("b.json"));
			fails(/Exactly one build layout/, w.source, "production-build-config", w.source, w.at("b.json"));
			fails(/Exactly one build layout/, w.source, "seal", w.source, w.at("artifact"), w.plan);
			fails(/Exactly one build layout/, w.source, "seal-production", w.source, w.at("production"), w.plan);
		} finally {
			fs.rmSync(w.root, { recursive: true, force: true });
		}
	}
	for (const layout of ["next", "astro"]) {
		const w = layoutWorkspace(layout);
		try {
			cli(w.source, "seal", w.source, w.at("artifact"), w.plan);
			cli(w.source, "seal-production", w.source, w.at("production"), w.plan);
			for (const [dir, mode] of [["artifact", "preview"], ["production", "production"]]) {
				const file = w.at(dir + "/manifest.json");
				const original = readJson(file);
				const tampered = [
					layout === "next" ? { ...original, layout: "astro" } : { ...original, layout: undefined },
					{ ...original, layout: ["astro"] },
					{ ...original, layout: "next" },
					{ ...original, tree: "0".repeat(40) },
				];
				for (const manifest of tampered) {
					fs.writeFileSync(file, JSON.stringify(manifest));
					const stages =
						mode === "preview"
							? [["verify", w.at(dir), w.head], ["upload-config", w.at(dir), w.head, w.at("u.json")]]
							: [["verify", w.at(dir), w.head, "production"], ["production-config", w.at(dir), w.at("u.json"), w.head]];
					for (const stage of stages) fails(/layout|sealed tree/i, w.source, ...stage);
				}
				fs.writeFileSync(file, JSON.stringify(original));
				fails(/head/i, w.source, "verify", w.at(dir));
				fails(/./, w.source, "verify", w.at(dir), "f".repeat(40), ...(mode === "production" ? ["production"] : []));
			}
		} finally {
			fs.rmSync(w.root, { recursive: true, force: true });
		}
	}
});
