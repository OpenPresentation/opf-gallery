import { fixtureSite } from "./fixtures/cf-site.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
	configuration,
	nativeCommand,
} from "./cf-native-preview.mjs";
import {
	siteForPR,
	receiptFromPreview,
	validateReceipt,
} from "./cf-deployment-proof.mjs";
import {
	parsePreviewOutput,
	readPreviewOutput,
	previewUrls,
	previewMetadata,
	validatePreviewMetadata,
} from "./cf-preview-output.mjs";
const config = fixtureSite(),
	site = siteForPR(config, config.bootstrap.pr);
const head = "1".repeat(40),
	id = "12345678-1234-1234-1234-123456789abc";
const sentinel = "PRIVATE-SENTINEL-MUST-NOT-ESCAPE";
function fixture(selected = site) {
	const uploadConfig = configuration(selected, "/owned/artifact", {
		upload: true,
	});
	const manifest = {
		mode: "preview",
		worker: selected.worker,
		pr: selected.pr,
		head,
		tree: "2".repeat(40),
		inventorySha256: "3".repeat(64),
		applicationBuildConfigHash: "4".repeat(64),
	};
	const urls = previewUrls(
		selected,
		[
			"https://pr-" +
				selected.pr +
				"-" +
				selected.worker +
				".example-team.workers.dev",
		],
		["https://12345678-" + selected.worker + ".example-team.workers.dev"],
		id,
	);
	const output = {
		type: "preview",
		version: 1,
		worker_name: selected.worker,
		preview_id: "a".repeat(32),
		preview_name: selected.preview,
		preview_slug: selected.preview,
		preview_urls: [urls.previewUrl],
		deployment_id: id,
		deployment_urls: [urls.deploymentUrl],
		timestamp: "2001-01-02T20:00:00.000Z",
	};
	const env = { ASSETS: { type: "assets" } };
	for (const rate of uploadConfig.previews.ratelimits ?? [])
		env[rate.name] = {
			type: "ratelimit",
			namespace_id: rate.namespace_id,
			simple: structuredClone(rate.simple),
		};
	for (const bucket of uploadConfig.previews.r2_buckets ?? [])
		env[bucket.binding] = {
			type: "r2_bucket",
			bucket_name: bucket.bucket_name,
		};
	for (const [name, text] of Object.entries(uploadConfig.previews.vars ?? {}))
		env[name] = { type: "plain_text", text };
	const assetConfig = {
		html_handling: "auto-trailing-slash",
		not_found_handling: "none",
		run_worker_first: false,
		base_path: "/",
		...uploadConfig.assets,
	};
	delete assetConfig.directory;
	delete assetConfig.binding;
	const provider = {
		preview: {
			id: output.preview_id,
			name: selected.preview,
			slug: selected.preview,
			urls: output.preview_urls,
		},
		deployment: {
			id,
			urls: output.deployment_urls,
			annotations: {
				"workers/tag": head,
				"workers/message":
					"Reviewed " + selected.repository + "#" + selected.pr + " " + head,
				"workers/commit_sha": "9".repeat(40),
			},
			main_module: "worker.js",
			compatibility_date: uploadConfig.compatibility_date,
			compatibility_flags: structuredClone(uploadConfig.compatibility_flags),
			env,
			assets: { config: assetConfig },
		},
	};
	return { uploadConfig, manifest, output, provider };
}
const sessionFixture = () => ({
	type: "wrangler-session",
	version: 1,
	wrangler_version: config.wranglerVersion,
	command_line_args: ["preview"],
	log_file_path: "/owned/" + sentinel,
	timestamp: "2001-01-02T19:59:59.000Z",
});
const ndjson = (record, session = sessionFixture()) =>
	JSON.stringify(session) + "\n" + JSON.stringify(record) + "\n";
function refused(fn) {
	assert.throws(fn, (error) => {
		assert.doesNotMatch(error.stack, new RegExp(sentinel));
		assert.match(error.message, /Native Preview metadata refused/);
		return true;
	});
}
test("exact pinned Wrangler handler and writeOutput emit the supported NDJSON contract without deployment", async () => {
	const packageFile =
		process.env.CF_PREVIEW_TEST_WRANGLER_PACKAGE ??
		fileURLToPath(
			new URL("../node_modules/wrangler/package.json", import.meta.url),
		);
	assert.equal(
		JSON.parse(fs.readFileSync(packageFile)).version,
		config.wranglerVersion,
	);
	const cli = fs.readFileSync(
		path.join(path.dirname(packageFile), "wrangler-dist/cli.js"),
		"utf8",
	);
	const start = cli.indexOf("function writeOutput(entry) {"),
		end = cli.indexOf("\nfunction getOutputFilePath()", start);
	const marker = 'writeOutput({\n          type: "preview",',
		recordStart = cli.indexOf(marker),
		recordEnd = cli.indexOf("\n        });", recordStart) + 12;
	assert.ok(
		start > 0 && end > start && recordStart > 0 && recordEnd > recordStart,
	);
	const writer = cli.slice(start, end),
		f = fixture(),
		writes = [];
	assert.equal(
		crypto.createHash("sha256").update(writer).digest("hex"),
		"0ea2475e93c9fdffdb1d35e44df36bc31c9aeb20bf00d134cf3a3388a9945808",
	);
	const fakeFs = {
		mkdirSync() {},
		appendFileSync(file, text) {
			assert.equal(file, "/owned/output.ndjson");
			writes.push(text);
		},
	};
	const uploadArgs = nativeCommand(
		site,
		path.join(os.tmpdir(), "cf-output-vm-owned", "wrangler.json"),
		head,
	);
	const context = {
		version2: config.wranglerVersion,
		argv: uploadArgs,
		debugLogFilepath: "/owned/" + sentinel,
		fs13: fakeFs,
		fs14: fakeFs,
		path28: { dirname: () => "/owned" },
		path29: { dirname: () => "/owned" },
		outputFilePath: "/owned/output.ndjson",
		args: {},
		previewConfig: {},
		previewResource: f.provider.preview,
		deployment: f.provider.deployment,
		resolveWorkerName: () => site.worker,
	};
	const handlerStart = cli.indexOf("async function previewHandler(");
	const handlerEnd = cli.indexOf('}, "previewHandler")', handlerStart) + 1;
	assert.ok(handlerStart > 0 && handlerEnd > handlerStart);
	Object.assign(context, {
		assertNoCloudflareBuildOutput() {},
		requireAuth: async () => "owned-account",
		getProductionBindingsExpectedInPreview: () => ({}),
		ensurePreviewsConfig: async () => ({ name: site.worker, previews: {} }),
		getEntry: async () => ({ projectRoot: "/owned" }),
		getWranglerTmpDir: () => "/owned",
		buildWorker: async () => ({}),
		getAssetsOptions: () => ({}),
		preview: async (_account, args) => {
			assert.equal(args.json, false);
			return f.provider;
		},
		collectKeyValues: () => ({}),
		cleanupDestination() {},
		getNormalizedContainerOptions() {},
		deployPreviewContainers() {},
		verifyContainersScope() {},
	});
	const sessionStart = cli.indexOf(
		'writeOutput({\n      type: "wrangler-session",',
	);
	const sessionEnd = cli.indexOf("\n    });", sessionStart) + 8;
	const redactStart = cli.indexOf("function redactEventCode(argv) {");
	const redactEnd = cli.indexOf("\nfunction createCLIParser(", redactStart);
	assert.ok(
		sessionStart > 0 &&
			sessionEnd > sessionStart &&
			redactStart > 0 &&
			redactEnd > redactStart,
	);
	await vm.runInNewContext(
		writer +
			"\n" +
			cli.slice(redactStart, redactEnd) +
			"\n" +
			cli.slice(sessionStart, sessionEnd) +
			"\nconst actualHandler = " +
			cli.slice(handlerStart, handlerEnd) +
			"; actualHandler({ json: false }, { config: {} });",
		context,
	);
	assert.equal(writes.length, 2);
	assert.equal(JSON.parse(writes[0]).type, "wrangler-session");
	assert.deepEqual(JSON.parse(writes[0]).command_line_args, uploadArgs);
	assert.equal(uploadArgs[uploadArgs.indexOf("--tag") + 1], head);
	assert.equal(JSON.parse(writes[1]).type, "preview");
	assert.equal(
		parsePreviewOutput(site, writes.join(""), uploadArgs).deployment_id,
		id,
	);
	assert.doesNotMatch(
		JSON.stringify(parsePreviewOutput(site, writes.join(""))),
		/PRIVATE-SENTINEL|secret_text|commit_sha|log_file_path|command_line_args/,
	);
	// This is an explicit reproduction of the old boundary, not captured private stdout.
	assert.throws(
		() => JSON.parse("Uploading files...\n" + JSON.stringify(f.provider)),
		SyntaxError,
	);
});
test("one complete session-to-preview sequence is required; foreign, ambiguous, truncated and error records never leak values", () => {
	const f = fixture();
	assert.equal(
		parsePreviewOutput(site, ndjson(f.output)).preview_id,
		f.output.preview_id,
	);
	for (const mutate of [
		(r) => {
			r.type = "error";
			r.message = sentinel;
		},
		(r) => {
			r.version = 2;
		},
		(r) => {
			r.worker_name = sentinel;
		},
		(r) => {
			r.preview_name = "pr-99";
		},
		(r) => {
			r.preview_slug = "pr-99";
		},
		(r) => {
			r.preview_id = sentinel;
		},
		(r) => {
			r.deployment_id = sentinel;
		},
		(r) => {
			r.timestamp = sentinel;
		},
		(r) => {
			r.env = { SECRET: sentinel };
		},
		(r) => {
			r.deployment_urls.push("https://" + sentinel + ".invalid");
		},
		(r) => {
			r.preview_urls = [];
		},
		(r) => {
			r.deployment_urls[0] =
				"https://deadbeef-" + site.worker + ".example-team.workers.dev";
		},
		(r) => {
			r.preview_urls[0] += "/?secret=" + sentinel;
		},
	]) {
		const r = structuredClone(f.output);
		mutate(r);
		refused(() => parsePreviewOutput(site, ndjson(r)));
	}
	for (const text of [
		ndjson(f.output) + ndjson(f.output),
		ndjson(f.output).trim(),
		'{"secret":"' + sentinel,
		"progress\n" + ndjson(f.output),
		ndjson(f.output) + "\n",
		ndjson(f.output).replace('"type":', '"type":"error","type":'),
		"x".repeat(65537),
	])
		refused(() => parsePreviewOutput(site, text));
});
test("fresh regular machine-output file is accepted; hardlinks and nonfiles are refused", () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cf-output-test-"));
	try {
		const file = path.join(dir, "output.ndjson");
		fs.writeFileSync(file, ndjson(fixture().output), {
			flag: "wx",
			mode: 0o600,
		});
		assert.equal(readPreviewOutput(site, file).deployment_id, id);
		refused(() => readPreviewOutput(site, dir));
		const link = path.join(dir, "hardlink");
		fs.linkSync(file, link);
		refused(() => readPreviewOutput(site, file));
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
test("provider env policy uses observed env shape, not missing bindings or toolchain commit as source", () => {
	const f = fixture();
	assert.equal(f.provider.deployment.bindings, undefined);
	assert.equal(
		validatePreviewMetadata(
			site,
			f.manifest,
			f.output,
			f.provider,
			f.uploadConfig,
		),
		f.provider,
	);
	const receipt = receiptFromPreview(site, f.manifest, f.provider);
	assert.equal(validateReceipt(site, receipt).sourceHead, head);
	assert.doesNotMatch(
		JSON.stringify(receipt),
		/PRIVATE-SENTINEL|secret_text|commit_sha|env|modules/,
	);
	for (const mutate of [
		(f) => {
			f.provider.preview.id = "b".repeat(32);
		},
		(f) => {
			f.provider.deployment.id = "abcdefab-1234-1234-1234-123456789abc";
		},
		(f) => {
			f.provider.deployment.annotations["workers/tag"] =
				f.provider.deployment.annotations["workers/commit_sha"];
		},
		(f) => {
			f.provider.deployment.annotations["workers/message"] = sentinel;
		},
		(f) => {
			f.provider.deployment.main_module = sentinel;
		},
		(f) => {
			f.provider.deployment.compatibility_date = "2026-01-01";
		},
		(f) => {
			f.provider.deployment.compatibility_flags.push(sentinel);
		},
		(f) => {
			delete f.provider.deployment.env;
			f.provider.deployment.bindings = [];
		},
		(f) => {
			f.provider.deployment.env.INHERITED = {
				type: "service",
				service: sentinel,
			};
		},
		(f) => {
			f.provider.deployment.env.ASSETS = {
				type: "secret_text",
				text: sentinel,
			};
		},
		(f) => {
			f.provider.deployment.bindings = [];
		},
		(f) => {
			f.provider.deployment.urls.push("https://foreign.invalid");
		},
		(f) => {
			f.provider.deployment.assets.config = {};
			f.uploadConfig.assets.run_worker_first = true;
		},
	]) {
		const altered = fixture();
		mutate(altered);
		refused(() =>
			validatePreviewMetadata(
				site,
				altered.manifest,
				altered.output,
				altered.provider,
				altered.uploadConfig,
			),
		);
	}
	const badReceipt = {
		...receipt,
		deploymentUrl:
			"https://deadbeef-" + site.worker + ".example-team.workers.dev",
	};
	refused(() => validateReceipt(site, badReceipt));
});
test("Gallery preview metadata refuses unexpected storage and secret bindings", () => {
 for (const extra of [{ type: "r2_bucket", bucket_name: "example-storage" }, { type: "secret_text", text: sentinel }]) {
  const f = fixture();
  f.provider.deployment.env.EXTRA = extra;
  refused(() => validatePreviewMetadata(site, f.manifest, f.output, f.provider, f.uploadConfig));
 }
});
test("only two exact-ID metadata GETs follow the machine record; no latest, module, token or response bodies escape", async () => {
	const f = fixture(),
		calls = [],
		environment = {
			CLOUDFLARE_API_TOKEN: sentinel,
			CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
		};
	const result = await previewMetadata(
		site,
		f.output,
		async (url, options) => {
			calls.push({ url, options });
			return new Response(
				JSON.stringify({
					success: true,
					result: url.includes("/deployments/")
						? f.provider.deployment
						: f.provider.preview,
					errors: [],
				}),
			);
		},
		environment,
	);
	assert.equal(calls.length, 2);
	assert.equal(result.deployment.id, id);
	for (const c of calls) {
		assert.equal(c.options.method, "GET");
		assert.equal(c.options.redirect, "error");
		assert.equal(c.options.headers.Authorization, "Bearer " + sentinel);
		assert.ok(
			c.url.includes(
				"/workers/" + site.workerId + "/previews/" + f.output.preview_id,
			),
		);
		assert.doesNotMatch(c.url, /latest|include|PRIVATE-SENTINEL/);
	}
	assert.ok(calls[1].url.endsWith("/deployments/" + id));
	for (const response of [
		() => new Response(sentinel, { status: 403 }),
		() => new Response(sentinel),
		() =>
			new Response(
				JSON.stringify({
					success: false,
					result: f.provider.preview,
					errors: [{ message: sentinel }],
				}),
			),
		() => new Response("x".repeat(1048577)),
	])
		await assert.rejects(
			() =>
				previewMetadata(site, f.output, async () => response(), environment),
			(error) => {
				assert.doesNotMatch(error.stack, new RegExp(sentinel));
				return true;
			},
		);
});

test("synthetic provider projections bind identity and URL shapes", () => {
	const recorded = JSON.parse(
		fs.readFileSync(
			new URL(
				"./fixtures/cf-provider-shapes.json",
				import.meta.url,
			),
		),
	);
	assert.equal(recorded.resourceGETs, 4);
	for (const entry of recorded.results) {
		assert.ok(entry.deployment.keys.includes("env"));
		assert.ok(!entry.deployment.keys.includes("bindings"));
		const worker =
			entry.site === "org" ? "example-reference" : "example-gallery";
		const number = entry.site === "org" ? 8 : 7;
		const selected = siteForPR(
			{
				...config,
				worker,
				repository:
					"ExampleOrg/" +
					(entry.site === "org" ? "example-reference" : "example-gallery"),
			},
			number,
		);
		const urls = previewUrls(
			selected,
			entry.preview.urls,
			entry.deployment.urls,
			entry.deployment.id,
		);
		assert.equal(urls.deploymentUrl, entry.deployment.urls[0]);
		assert.notEqual(
			entry.deployment.annotations["workers/tag"],
			entry.deployment.annotations["workers/commit_sha"],
		);
		assert.deepEqual(
			Object.fromEntries(
				Object.entries(entry.deployment.envTypes).map(([name, binding]) => [
					name,
					binding.type,
				]),
			),
			entry.site === "org"
				? { ASSETS: "assets", MCP_RATE_LIMITER: "ratelimit" }
				: { ASSETS: "assets" },
		);
	}
});
test("org rate-limit profile and redundant binding representations must agree exactly", () => {
	const org = siteForPR(
		{
			...config,
			worker: "example-reference",
			previews: {
				ratelimits: [
					{
						name: "MCP_RATE_LIMITER",
						namespace_id: "1234567",
						simple: { limit: 600, period: 60 },
					},
				],
			},
		},
		202,
	);
	const f = fixture(org);
	f.provider.deployment.bindings = Object.entries(
		f.provider.deployment.env,
	).map(([name, value]) => ({ name, ...value }));
	validatePreviewMetadata(
		org,
		f.manifest,
		f.output,
		f.provider,
		f.uploadConfig,
	);
	for (const mutate of [
		(f) => {
			f.provider.deployment.env.MCP_RATE_LIMITER.namespace_id = "1234";
		},
		(f) => {
			f.provider.deployment.env.MCP_RATE_LIMITER.simple.limit = 601;
		},
		(f) => {
			f.provider.deployment.env.MCP_RATE_LIMITER.simple.period = 10;
		},
		(f) => {
			f.provider.deployment.bindings = [
				{ name: "ASSETS", type: "assets" },
				{
					name: "MCP_RATE_LIMITER",
					type: "ratelimit",
					namespace_id: "1234",
					simple: { limit: 600, period: 60 },
				},
			];
		},
	]) {
		const altered = fixture(org);
		mutate(altered);
		refused(() =>
			validatePreviewMetadata(
				org,
				altered.manifest,
				altered.output,
				altered.provider,
				altered.uploadConfig,
			),
		);
	}
});

test("native command does not request private deployment/env JSON on its human log channel", () => {
	assert.ok(!nativeCommand(site, "/owned/config", head).includes("--json"));
});

test("session identity/order/arguments are strict and its private paths never survive parsing", () => {
	const f = fixture();
	assert.doesNotMatch(
		JSON.stringify(parsePreviewOutput(site, ndjson(f.output))),
		new RegExp(sentinel),
	);
	for (const mutate of [
		(s) => {
			s.type = "preview";
		},
		(s) => {
			s.version = 2;
		},
		(s) => {
			s.wrangler_version = "4.1.0";
		},
		(s) => {
			s.command_line_args[0] = "deploy";
		},
		(s) => {
			s.command_line_args = [sentinel];
		},
		(s) => {
			s.extra = sentinel;
		},
		(s) => {
			s.log_file_path = null;
		},
		(s) => {
			s.timestamp = sentinel;
		},
	]) {
		const session = sessionFixture();
		mutate(session);
		refused(() => parsePreviewOutput(site, ndjson(f.output, session)));
	}
	refused(() => parsePreviewOutput(site, JSON.stringify(f.output) + "\n"));
	refused(() =>
		parsePreviewOutput(
			site,
			JSON.stringify(f.output) + "\n" + JSON.stringify(sessionFixture()) + "\n",
		),
	);
	refused(() =>
		parsePreviewOutput(site, ndjson(f.output), ["preview", "--unexpected"]),
	);
});

test("normalized assets and public rate config match both synthetic provider deployments", () => {
	const shapes = JSON.parse(
		fs.readFileSync(
			new URL(
				"./fixtures/cf-provider-shapes.json",
				import.meta.url,
			),
		),
	);
	const configs = JSON.parse(
		fs.readFileSync(
			new URL(
				"./fixtures/cf-provider-public-config.json",
				import.meta.url,
			),
		),
	);
	assert.equal(configs.resourceGETs, 2);
	for (const entry of configs.results) {
		const observed = shapes.results.find((value) => value.site === entry.site);
		assert.equal(entry.deploymentId, observed.deployment.id);
		const selected = siteForPR(
			{
				...config,
				worker: entry.site === "org" ? "example-reference" : "example-gallery",
				assets:
					entry.site === "org"
						? { run_worker_first: true }
						: { html_handling: "none" },
				previews:
					entry.site === "org"
						? {
								ratelimits: [
									{
										name: "MCP_RATE_LIMITER",
										namespace_id: "1234567",
										simple: { limit: 600, period: 60 },
									},
								],
							}
						: {},
			},
			entry.site === "org" ? 8 : 7,
		);
		const f = fixture(selected);
		f.provider.deployment.assets.config = entry.assetsConfig;
		if (entry.rate)
			f.provider.deployment.env.MCP_RATE_LIMITER = {
				type: "ratelimit",
				namespace_id: entry.rate.namespace_id,
				simple: entry.rate.simple,
			};
		validatePreviewMetadata(
			selected,
			f.manifest,
			f.output,
			f.provider,
			f.uploadConfig,
		);
		assert.equal(entry.policyEqual.assets, true);
		if (entry.rate) assert.equal(entry.policyEqual.rate, true);
	}
});

test("a metadata GET that races the new Preview is retried with backoff only for 404, 5xx and network failures, and the refusal names the failure", async () => {
	const f = fixture(),
		environment = {
			CLOUDFLARE_API_TOKEN: sentinel,
			CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
		};
	const ok = (url) =>
		new Response(
			JSON.stringify({
				success: true,
				result: url.includes("/deployments/")
					? f.provider.deployment
					: f.provider.preview,
				errors: [],
			}),
		);
	// `answers` is consumed by the preview GET (the URL without /deployments/); the deployment GET always answers.
	const run = async (answers) => {
		const waits = [],
			calls = [];
		const request = async (url) => {
			calls.push(url);
			if (url.includes("/deployments/")) return ok(url);
			const next = answers.shift();
			if (next === "network") throw new TypeError("fetch failed " + sentinel);
			return next ? next() : ok(url);
		};
		const sleep = async (ms) => {
			waits.push(ms);
		};
		let result, error;
		try {
			result = await previewMetadata(site, f.output, request, environment, sleep);
		} catch (caught) {
			error = caught;
		}
		return { result, error, waits, previewGets: calls.filter((u) => !u.includes("/deployments/")).length };
	};
	for (const first of [
		() => new Response(sentinel, { status: 404 }),
		() => new Response(sentinel, { status: 500 }),
		() => new Response(sentinel, { status: 503 }),
		"network",
	]) {
		const { result, error, waits, previewGets } = await run([first, first]);
		assert.equal(error, undefined);
		assert.equal(result.deployment.id, id);
		assert.deepEqual(waits, [1000, 3000]);
		assert.equal(previewGets, 3);
	}
	const exhausted = await run(Array(10).fill(() => new Response(sentinel, { status: 404 })));
	assert.match(exhausted.error.message, /metadata-http-404 after 4 attempts/);
	assert.deepEqual(exhausted.waits, [1000, 3000, 10000]);
	assert.equal(exhausted.previewGets, 4);
	const offline = await run(Array(10).fill("network"));
	assert.match(offline.error.message, /metadata-network after 4 attempts/);
	assert.equal(offline.previewGets, 4);
	for (const [answer, code] of [
		[() => new Response(sentinel, { status: 401 }), /metadata-http-401 after 1 attempts/],
		[() => new Response(sentinel, { status: 403 }), /metadata-http-403 after 1 attempts/],
		[() => new Response(sentinel, { status: 429 }), /metadata-http-429 after 1 attempts/],
		[() => new Response(sentinel), /metadata-json/],
		[() => new Response("x".repeat(1048577)), /metadata-size/],
		[() => new Response(JSON.stringify({ success: false, result: f.provider.preview, errors: [{ message: sentinel }] })), /metadata-envelope/],
	]) {
		const refused = await run([answer, () => ok("preview")]);
		assert.match(refused.error.message, code);
		assert.deepEqual(refused.waits, []);
		assert.equal(refused.previewGets, 1);
		assert.doesNotMatch(refused.error.stack, new RegExp(sentinel));
	}
	assert.doesNotMatch(offline.error.stack, new RegExp(sentinel));
	assert.doesNotMatch(exhausted.error.stack, new RegExp(sentinel));
});
