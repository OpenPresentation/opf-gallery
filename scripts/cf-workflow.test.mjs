import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { loadSite, wranglerVersion } from "./cf-native-preview.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const packageFile =
	process.env.CF_PREVIEW_TEST_WRANGLER_PACKAGE ??
	path.join(root, "node_modules/wrangler/package.json");
const require = createRequire(fs.realpathSync(packageFile));
const { parseDocument } = require("yaml");
const site = loadSite();
assert.equal(
	JSON.parse(fs.readFileSync(packageFile)).version,
	wranglerVersion(site),
);
function workflow(name) {
	const d = parseDocument(
		fs.readFileSync(path.join(root, ".github/workflows", name), "utf8"),
		{ uniqueKeys: true },
	);
	assert.deepEqual(d.errors, []);
	return d.toJS();
}
const validate = workflow("validate-gallery-registry.yml"),
	native = workflow("cf-native-preview.yml"),
	controls = workflow("cf-native-preview-controls.yml"),
	production = workflow("cloudflare-deploy.yml");
const text = (x) => JSON.stringify(x);
// The build layout is read by trusted tools from the committed tree before any source code runs, and only selects
// whether the OpenNext cache step runs; the build itself still runs without secrets.
function assertLayoutAware(job) {
	const steps = job.steps;
	const detect = steps.findIndex((s) => s.id === "layout");
	assert.ok(detect >= 0, "Trusted layout detection is required");
	assert.equal(steps[detect].run, "node trusted/scripts/cf-native-preview.mjs layout source");
	assert.equal(steps[detect].env, undefined);
	const build = steps.findIndex((s) => /pnpm install --frozen-lockfile/.test(s.run ?? ""));
	assert.ok(build > detect, "Layout is detected before any source code runs");
	for (const s of steps.slice(0, detect)) {
		assert.doesNotMatch(s.run ?? "", /pnpm|source\/scripts/);
		assert.ok(!s.uses || /^[\w.-]+\/[\w.-]+@[a-f0-9]{40}$/.test(s.uses), "No local or source action before detection");
	}
	assert.equal(steps[build].env.BUILD_LAYOUT, "${{ steps.layout.outputs.layout }}");
	assert.doesNotMatch(steps[build].run, /\$\{\{/, "No expression interpolation into the build shell");
	assert.match(
		steps[build].run,
		/if \[ "\$BUILD_LAYOUT" = next \]; then pnpm exec opennextjs-cloudflare populateCache local; fi/,
	);
	assert.doesNotMatch(
		steps[build].run.replace(/if \[ "\$BUILD_LAYOUT" = next \]; then [^\n]*; fi/, ""),
		/opennextjs-cloudflare/,
		"The OpenNext step runs only for the Next.js layout",
	);
}
function ownTrusted(job) {
	for (const step of job.steps ?? [])
		if (step.uses?.startsWith("actions/checkout@")) {
			assert.equal(step.with.ref, "${{ github.workflow_sha }}");
			assert.equal(step.with["persist-credentials"], false);
		}
	assert.doesNotMatch(
		text(job),
		/needs\.(?:build|gate)\.outputs\.(?:head|sha).*path.{0,15}source/,
	);
}
// Every step that verifies or uploads an artifact derives the layout from the exact head's tree through the GitHub
// API, so it must hold the job's read token, never a secret.
function assertTrustedLayoutBinding(job, pattern) {
	const steps = job.steps.filter((s) => pattern.test(s.run ?? ""));
	assert.ok(steps.length > 0, "Missing verify/upload step");
	for (const s of steps) assert.equal(s.env?.GH_TOKEN, "${{ github.token }}", "Layout binding needs the read token");
}
const layoutMutations = [
	(w) => (w.jobs.build.steps = w.jobs.build.steps.filter((s) => s.id !== "layout")),
	(w) => {
		const b = w.jobs.build.steps.find((s) => s.run?.includes("pnpm cf:build"));
		b.run = b.run.replace(/if \[[^\n]*fi/, "pnpm exec opennextjs-cloudflare populateCache local");
	},
	(w) => {
		const b = w.jobs.build.steps.find((s) => s.run?.includes("pnpm cf:build"));
		b.run = b.run.replace('"$BUILD_LAYOUT"', '"${{ steps.layout.outputs.layout }}"');
	},
	(w) => {
		const steps = w.jobs.build.steps;
		const [d] = steps.splice(steps.findIndex((s) => s.id === "layout"), 1);
		steps.push(d);
	},
	(w) => (w.jobs.build.steps.find((s) => s.id === "layout").run = "node source/scripts/cf-native-preview.mjs layout source"),
	(w) => w.jobs.build.steps.splice(0, 0, { uses: "./source/.github/actions/setup" }),
	(w) => {
		const b = w.jobs.build.steps.find((s) => s.run?.includes("pnpm cf:build"));
		delete b.env.BUILD_LAYOUT;
	},
	(w) => {
		for (const s of w.jobs.upload.steps) if (/ verify /.test(s.run ?? "")) delete s.env?.GH_TOKEN;
	},
	(w) => {
		for (const s of w.jobs.upload.steps) if (/ verify /.test(s.run ?? "")) s.env = { ...s.env, GH_TOKEN: "${{ secrets.CLOUDFLARE_API_TOKEN }}" };
	},
];
function assertNative(w) {
	assert.equal(w.on.pull_request, undefined);
	assert.equal(w.jobs.controls, undefined);
	assert.ok(w.on.workflow_run.workflows.includes(controls.name));
	assert.ok(!w.on.workflow_run.workflows.includes(w.name));
	assert.equal(w.jobs.context.permissions.actions, "read");
	assert.equal(w.jobs.build.permissions.actions, "read");
	assert.equal(w.jobs.upload.permissions.actions, "read");
	assert.match(text(controls), /cf-preview-owned-checks.test.mjs/);
	assert.equal(w.jobs.context.permissions.statuses, "read");
	assert.ok(
		w.on.pull_request_target && w.on.workflow_run && w.on.workflow_dispatch,
	);
	assert.deepEqual(w.on.pull_request_target.types, [
		"opened",
		"synchronize",
		"reopened",
		"ready_for_review",
		"closed",
	]);
	assert.ok(w.concurrency.group.includes("github.event.pull_request.number"));
	assert.ok(w.concurrency.group.includes("inputs.pr"));
	assert.equal(w.concurrency["cancel-in-progress"], false);
	assert.equal(w.jobs.context.if, "github.repository == 'OpenPresentation/opf-gallery' && vars.OPF_GALLERY_WORKER_ID != '' && (github.event_name != 'pull_request')");
	assert.equal(w.jobs.context.outputs.pr, "${{ steps.context.outputs.pr }}");
	assert.match(text(w.jobs.context), /cf-native-preview.mjs context/);
	for (const name of ["build", "qualify"]) {
		const j = w.jobs[name];
		assert.doesNotMatch(
			text(j),
			/secrets\.|CLOUDFLARE_API_TOKEN|CLERK_SECRET_KEY|CONVEX_DEPLOY_KEY/,
		);
		assert.notEqual(j.permissions?.deployments, "write");
		assert.notEqual(j.permissions?.checks, "write");
	}
	for (const name of ["upload", "report", "cleanup", "failed-attempt"])
		ownTrusted(w.jobs[name]);
	assert.ok(
		w.jobs.upload.needs.includes("build"),
		"Upload requires the actual native packaging job",
	);
	assert.match(text(w.jobs.build), /pnpm cf:build/);
	assertLayoutAware(w.jobs.build);
	assert.match(text(w.jobs.build), /--dry-run/);
	assert.match(text(w.jobs.build), /cf-native-preview.mjs seal/);
	assert.match(text(w.jobs.upload), /--ignore-scripts/);
	assertTrustedLayoutBinding(w.jobs.upload, / (verify|upload) preview-artifact /);
	assert.match(text(w.jobs.upload), /NATIVE_CHECK_ID/);
	assert.match(text(w.jobs.upload), /needs.context.outputs.pr/);
	assert.ok(w.jobs.report.needs.includes("qualify"));
	assert.match(text(w.jobs.report), /needs.qualify.result == 'success'/);
	assert.match(text(w.jobs.report), /report-preview/);
	assert.equal(w.jobs.report.permissions.checks, "write");
	assert.match(
		text(w.jobs.qualify),
		/qualification-source source receipt\/preview-receipt.json/,
	);
	assert.match(text(w.jobs.cleanup), /needs.context.outputs.cleanup == 'true'/);
	assert.match(text(w.jobs.cleanup), /cf-native-preview.mjs cleanup/);
	assert.doesNotMatch(text(w.jobs.cleanup), /pnpm|deploy --|cf:build|source\//);
	assert.match(text(w.jobs["failed-attempt"]), /fail-check/);
	for (const [name, job] of Object.entries(w.jobs)) {
		if (/CLOUDFLARE_API_TOKEN/.test(text(job)))
			assert.ok(["upload", "cleanup"].includes(name));
		for (const step of job.steps ?? [])
			if (step.uses) assert.match(step.uses, /@[a-f0-9]{40}$/);
	}
}
function assertProduction(w) {
	assert.ok(w.on.workflow_run && Object.hasOwn(w.on, "workflow_dispatch"));
	assert.equal(w.on.pull_request, undefined);
	assert.equal(w.concurrency["cancel-in-progress"], false);
	assert.match(w.jobs.gate.if, /OPF_GALLERY_PRODUCTION_ENABLED == 'true'/);
	assert.match(text(w.jobs.gate), /production-plan/);
	assert.match(text(w.jobs.gate), /workflow_run.event == 'push'/);
	assert.match(text(w.jobs.build), /needs.gate.outputs.head/);
	assert.match(text(w.jobs.build), /production-build-config/);
	assertLayoutAware(w.jobs.build);
	assert.match(text(w.jobs.build), /cf-check-limits.mjs/);
	assert.match(text(w.jobs.build), /seal-production/);
	assert.doesNotMatch(
		text(w.jobs.build),
		/secrets\.|CLOUDFLARE_API_TOKEN|CLERK_SECRET_KEY/,
	);
	assert.match(text(w.jobs.upload), /verify production-artifact/);
	assertTrustedLayoutBinding(w.jobs.upload, / (verify|production-upload) production-artifact /);
	assert.match(text(w.jobs.upload), /production-upload production-artifact/);
	assert.match(text(w.jobs.upload), /--ignore-scripts/);
	ownTrusted(w.jobs.upload);
	ownTrusted(w.jobs.report);
	assert.doesNotMatch(text(w.jobs.qualify), /secrets\.|CLOUDFLARE_API_TOKEN/);
	assert.match(
		text(w.jobs.qualify),
		/qualification-source source receipt\/production-receipt.json production/,
	);
	assert.match(text(w.jobs.qualify), /production-immutable/);
	// Production stays indexable: the trusted check probes the canonical host after every production upload.
	const indexable = w.jobs.qualify.steps.find((s) => /cf-production-indexable\.mjs/.test(s.run ?? ""));
	assert.ok(indexable, "Production indexability check required");
	assert.equal(indexable.run, 'node trusted/scripts/cf-production-indexable.mjs "$GALLERY_BASE"');
	assert.equal(indexable.env.GALLERY_BASE, "${{ steps.canonical.outputs.url }}");
	assert.equal(indexable["working-directory"], undefined);
	assert.equal(indexable["continue-on-error"], undefined);
	assert.equal(indexable.if, undefined);
	assert.ok(
		w.jobs.qualify.steps.indexOf(indexable) > w.jobs.qualify.steps.findIndex((s) => s.id === "canonical"),
		"Indexability is checked on the resolved canonical URL",
	);
	assert.match(text(controls), /cf-production-indexable\.test\.mjs/);
	// The real-Wrangler bundle, seal and upload dry run of both layouts in both modes runs on both operating systems.
	assert.match(text(controls), /cf-native-preview-bundle\.test\.mjs/);
	assert.match(text(w.jobs.qualify), /production-canonical/);
	assert.ok(w.jobs.report.needs.includes("qualify"));
	assert.match(text(w.jobs.report), /needs.qualify.result == 'success'/);
	assert.match(text(w.jobs.report), /report-production/);
	assert.doesNotMatch(
		text(w),
		/enabled=false|Cloudflare deploy skipped|pnpm cf:deploy/,
	);
	for (const [name, job] of Object.entries(w.jobs))
		if (/CLOUDFLARE_API_TOKEN/.test(text(job))) assert.equal(name, "upload");
}
test("native source graph separates untrusted build/live tests from trusted secret and reporting jobs", () =>
	assertNative(native));
test("production auto/manual graph mandates current qualification, fresh exact build and one sealed upload", () =>
	assertProduction(production));
test("native graph guards refuse credential leakage, source execution in uploader and bypassed qualification", () => {
	const mutations = [
		(w) =>
			(w.jobs.build.env = {
				CLOUDFLARE_API_TOKEN: "${{ secrets.CLOUDFLARE_API_TOKEN }}",
			}),
		(w) => (w.jobs.upload.steps[0].with.ref = "${{ needs.build.outputs.sha }}"),
		(w) => (w.jobs.report.needs = ["upload"]),
		(w) => (w.jobs.qualify.permissions = { contents: "read", checks: "write" }),
		(w) => w.jobs.cleanup.steps.push({ run: "pnpm cf:build" }),
		(w) => w.jobs.upload.steps.push({ uses: "actions/checkout@main" }),
		(w) => (w.jobs.upload.needs = ["context"]),
		(w) =>
			(w.jobs.build.steps = w.jobs.build.steps.filter(
				(s) => !s.run?.includes("pnpm cf:build"),
			)),
		...layoutMutations,
	];
	for (const change of mutations) {
		const w = structuredClone(native);
		change(w);
		assert.throws(() => assertNative(w));
	}
});
test("production graph refuses old credential skips, missing mandatory packaging and untrusted uploader source", () => {
	const mutations = [
		(w) => (w.jobs.gate.steps = []),
		(w) =>
			(w.jobs.build.steps = w.jobs.build.steps.filter(
				(s) => !s.run?.includes("cf-check-limits.mjs"),
			)),
		(w) => (w.jobs.upload.steps[0].with.ref = "${{ needs.gate.outputs.head }}"),
		(w) => (w.jobs.report.needs = ["upload"]),
		(w) => (w.jobs.qualify.env = { CLOUDFLARE_API_TOKEN: "secret" }),
		(w) => w.jobs.upload.steps.push({ run: "echo enabled=false" }),
		(w) => (w.jobs.qualify.steps = w.jobs.qualify.steps.filter((s) => !/cf-production-indexable/.test(s.run ?? ""))),
		(w) => (w.jobs.qualify.steps.find((s) => /cf-production-indexable/.test(s.run ?? ""))["continue-on-error"] = true),
		(w) => (w.jobs.qualify.steps.find((s) => /cf-production-indexable/.test(s.run ?? "")).run = 'node source/scripts/cf-production-indexable.mjs "$GALLERY_BASE"'),
		(w) => (w.jobs.qualify.steps.find((s) => /cf-production-indexable/.test(s.run ?? "")).env.GALLERY_BASE = "${{ steps.immutable.outputs.url }}"),
		...layoutMutations,
	];
	for (const change of mutations) {
		const w = structuredClone(production);
		change(w);
		assert.throws(() => assertProduction(w));
	}
});


test("separate two-OS controls are narrowly scoped, read-only and can wake native qualification without recursion", () => {
 assert.equal(controls.name,"Native Worker preview controls");assert.equal(controls.on.workflow_run,undefined);assert.deepEqual(controls.permissions,{contents:"read"});
 assert.ok(controls.on.pull_request.paths.includes(".github/workflows/cf-native-preview-controls.yml"));
 assert.deepEqual(controls.jobs.controls.strategy.matrix.os,["ubuntu-24.04","windows-2025"]);
 assert.doesNotMatch(text(controls),/secrets\.|CLOUDFLARE_API_TOKEN|deployments:write|actions:write/);
 assert.match(text(controls.jobs.controls),/cf-preview-prerequisites.test.mjs/);
 assert.equal(native.on.pull_request,undefined);assert.equal(native.jobs.controls,undefined);
 assert.ok(native.on.workflow_run.workflows.includes(controls.name));assert.ok(!native.on.workflow_run.workflows.includes(native.name));
});

test("collection-only changes select the Worker PR build and the production validation workflow", () => {
	const worker = workflow("cloudflare-worker.yml");
	for (const file of ["collection/catalog.json", "collection/decks/new-example.opf.json"]) {
		assert.ok(worker.on.pull_request.paths.some((pattern) => path.posix.matchesGlob(file, pattern)), file);
		assert.ok(validate.on.push.paths.some((pattern) => path.posix.matchesGlob(file, pattern)), file);
	}
	assert.deepEqual(validate.on.push.branches, ["main"]);
	assert.ok(production.on.workflow_run.workflows.includes(validate.name));
});

// A change to the trusted pipeline must reach production through its own merge: Validate runs on the push to main and
// wakes the production deploy, which then runs the changed scripts on unchanged content.
const PIPELINE_PATHS = [
	"scripts/cf-*.mjs",
	"scripts/cf-native-preview.json",
	"scripts/fixtures/cf-*",
	".github/workflows/cloudflare-deploy.yml",
	".github/workflows/cf-native-preview.yml",
	".github/workflows/production-checks.yml",
];
function assertPipelineTriggersValidate(w) {
	assert.deepEqual(w.on.push.branches, ["main"]);
	for (const p of PIPELINE_PATHS) assert.ok(w.on.push.paths.includes(p), "Validate must run on pushes that change " + p);
	assert.ok(production.on.workflow_run.workflows.includes(w.name), "the production deploy follows Validate");
	assert.deepEqual(production.on.workflow_run.branches, ["main"]);
}
test("a pipeline change on main runs Validate and then the production deploy", () => {
	assertPipelineTriggersValidate(validate);
	for (const p of PIPELINE_PATHS) {
		const w = structuredClone(validate);
		w.on.push.paths = w.on.push.paths.filter((x) => x !== p);
		assert.throws(() => assertPipelineTriggersValidate(w), undefined, p);
	}
});
