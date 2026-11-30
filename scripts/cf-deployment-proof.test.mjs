import { fixtureSite } from "./fixtures/cf-site.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	receiptFromPreview,
	validateReceipt,
	validateMergedPreview,
	mergedPreviewProof,
	validateCleanup,
	openPreviewDeployment,
	reportPreviewQualification,
	previewEnvironment,
	currentSuccessfulCI,
	cleanupClosedPreview,
	acceptedQualification,
	CLEANUP_MARKER,
	parseProductionOutput,
	productionReceipt,
	recordProductionDeployment,
	reportProductionQualification,
	announcePreviewCheck,
	validateNativeCheck,
	nativeCheckMarker,
	siteForPR,
	validateProductionReceipt,
	failPreviewCheck,
} from "./cf-deployment-proof.mjs";
const config = fixtureSite();
const site = siteForPR(config, config.bootstrap.pr);
const tree = "e".repeat(40),
	head = site.bootstrap.head,
	merged = "f".repeat(40),
	previewId = "a".repeat(32),
	deploymentId = "12345678-1234-1234-1234-123456789abc";
function gitRef(sha) {
	return {
		ref: "refs/heads/" + site.defaultBranch,
		object: { type: "commit", sha },
	};
}
function fixture() {
	const manifest = {
		mode: "preview",
		worker: site.worker,
		pr: site.pr,
		head,
		tree,
		inventorySha256: "c".repeat(64),
		applicationBuildConfigHash: "d".repeat(64),
	};
	const result = {
		preview: {
			id: previewId,
			name: site.preview,
			slug: site.preview,
			urls: [
				"https://" +
					site.preview +
					"-" +
					site.worker +
					".example-team.workers.dev",
			],
		},
		deployment: {
			id: deploymentId,
			urls: ["https://12345678-" + site.worker + ".example-team.workers.dev"],
			annotations: {
				"workers/tag": head,
				"workers/message":
					"Reviewed " + site.repository + "#" + site.pr + " " + head,
			},
			env: { SECRET: { type: "secret_text", value: "must-not-be-recorded" } },
			modules: [{ content: "untrusted-module-bytes" }],
		},
	};
	const receipt = receiptFromPreview(site, manifest, result);
	const pr = {
		number: site.pr,
		state: "closed",
		merged: true,
		merge_commit_sha: merged,
		base: { ref: site.defaultBranch, repo: { full_name: site.repository } },
		head: { sha: head, repo: { full_name: site.repository } },
	};
	const deployment = {
		id: 12,
		creator: { login: "github-actions[bot]" },
		sha: head,
		environment: previewEnvironment(site),
		payload: receipt,
	};
	const status = {
		state: "success",
		environment_url: receipt.deploymentUrl,
		creator: { login: "github-actions[bot]" },
	};
	return {
		manifest,
		result,
		receipt,
		pr,
		deployment,
		status,
		head: merged,
		tip: { sha: merged },
		commit: { sha: merged, tree: { sha: tree } },
	};
}
test("modeled receipt identity binds exact worker/preview/deployment and drops all env/module values", () => {
	const f = fixture();
	assert.equal(validateReceipt(site, f.receipt).sourceHead, head);
	assert.ok(!JSON.stringify(f.receipt).includes("must-not-be-recorded"));
	assert.ok(!JSON.stringify(f.receipt).includes("untrusted-module-bytes"));
	for (const change of [
		(f) => (f.result.preview.name = "other"),
		(f) => (f.result.preview.id = "not-id"),
		(f) => (f.result.deployment.id = "not-id"),
		(f) => (f.result.deployment.annotations["workers/tag"] = "f".repeat(40)),
		(f) =>
			(f.result.deployment.urls = [
				"https://" + site.worker + ".example-team.workers.dev",
			]),
		(f) => (f.result.deployment.urls = ["https://elsewhere.invalid"]),
		(f) =>
			(f.result.preview.urls = [
				"https://user:pass@" +
					site.preview +
					"-" +
					site.worker +
					".example-team.workers.dev",
			]),
		(f) => (f.result.deployment.urls = f.result.preview.urls),
	]) {
		const f = fixture();
		change(f);
		assert.throws(() => receiptFromPreview(site, f.manifest, f.result));
	}
});
test("squash qualification requires exact current tip, associated merged PR, full head/tree and accepted immutable URL", () => {
	const f = fixture();
	assert.equal(validateMergedPreview(site, f).sourceTree, tree);
	for (const change of [
		(f) => (f.tip.sha = head),
		(f) => (f.pr.number = 999),
		(f) => (f.pr.merged = false),
		(f) => (f.pr.merge_commit_sha = head),
		(f) => (f.pr.head.sha = merged),
		(f) => (f.pr.head.repo.full_name = "fork/repo"),
		(f) => (f.commit.tree.sha = "0".repeat(40)),
		(f) => (f.status.state = "in_progress"),
		(f) => (f.status.environment_url = f.receipt.previewUrl),
		(f) => (f.deployment.payload.workerId = "different"),
		(f) => (f.deployment.environment = "production"),
	]) {
		const f = fixture();
		change(f);
		assert.throws(() => validateMergedPreview(site, f));
	}
});
test("owned close cleanup can delete only the recorded exact Preview path, never Worker/bucket/routes", () => {
	const f = fixture();
	const input = {
		pr: f.pr,
		preview: f.result.preview,
		deployments: [f.result.deployment],
		receipts: [f.receipt],
	};
	const command = validateCleanup(site, input);
	assert.equal(command.method, "DELETE");
	assert.equal(
		command.path,
		"/accounts/0123456789abcdef0123456789abcdef/workers/workers/" +
			site.workerId +
			"/previews/" +
			previewId,
	);
	assert.ok(!command.path.includes("/scripts/"));
	assert.ok(!command.path.includes("/r2/"));
	for (const change of [
		(v) => (v.pr.state = "open"),
		(v) => (v.pr.number = 999),
		(v) => (v.preview.id = "b".repeat(32)),
		(v) => (v.preview.name = "foreign"),
		(v) => (v.deployments[0].id = "99999999-1234-1234-1234-123456789abc"),
		(v) => (v.deployments[0].annotations["workers/tag"] = merged),
		(v) => (v.receipts = []),
	]) {
		const value = structuredClone(input);
		change(value);
		assert.throws(() => validateCleanup(site, value));
	}
});
test("GitHub deployment opens in_progress only after real Git tree binding and never assumes upload is qualification", async () => {
	const f = fixture(),
		calls = [];
	const api = async (method, url, body) => {
		calls.push({ method, url, body });
		if (method === "GET") return { sha: head, tree: { sha: tree } };
		if (url.endsWith("/deployments")) return { id: 12 };
		return {};
	};
	const r = await openPreviewDeployment(site, f.receipt, api);
	assert.equal(r.githubDeploymentId, 12);
	assert.equal(calls.at(-1).body.state, "in_progress");
	assert.equal(calls[1].body.production_environment, false);
	assert.equal(calls[1].body.auto_merge, false);
	assert.equal(calls[1].body.payload.sourceTree, tree);
	await assert.rejects(
		openPreviewDeployment(site, f.receipt, async (method) => {
			assert.equal(method, "GET");
			return { sha: head, tree: { sha: merged } };
		}),
	);
});
test("qualification status targets only matching recorded deployment and explicit real job outcome", async () => {
	const f = fixture();
	const receipt = { ...f.receipt, githubDeploymentId: 12 },
		calls = [];
	const api = async (method, url, body) => {
		calls.push({ method, url, body });
		return method === "GET" ? f.deployment : {};
	};
	await reportPreviewQualification(site, receipt, "success", api);
	assert.equal(calls.at(-1).body.state, "success");
	assert.equal(calls.at(-1).body.environment_url, f.receipt.deploymentUrl);
	await reportPreviewQualification(site, receipt, "failure", api);
	assert.equal(calls.at(-1).body.state, "failure");
	await assert.rejects(
		reportPreviewQualification(site, receipt, "skipped", api),
	);
	await assert.rejects(
		reportPreviewQualification(site, receipt, "success", async () => ({
			...f.deployment,
			payload: {
				...f.receipt,
				deploymentId: "99999999-1234-1234-1234-123456789abc",
			},
		})),
	);
});
test("automatic and manual production attempts require same current successful default-commit CI without polling", async () => {
	const cfg = { ...site, productionCI: ["ci.yml"] },
		calls = [];
	const api = async (method, url) => {
		assert.equal(method, "GET");
		calls.push(url);
		return url.includes("/git/ref/heads/")
			? gitRef(merged)
			: {
					workflow_runs: [
						{
							id: 1,
							run_attempt: 1,
							run_started_at: "2001-01-02T00:00:01Z",
							updated_at: "2001-01-02T00:00:02Z",
							path: ".github/workflows/ci.yml",
							head_repository: { full_name: site.repository },
							head_sha: merged,
							head_branch: site.defaultBranch,
							event: "push",
							status: "completed",
							conclusion: "success",
						},
					],
				};
	};
	assert.equal((await currentSuccessfulCI(cfg, merged, api)).head, merged);
	assert.equal(calls.length, 2);
	for (const bad of ["failure", "cancelled", null])
		await assert.rejects(
			currentSuccessfulCI(cfg, merged, async (method, url) =>
				url.includes("/git/ref/heads/")
					? gitRef(merged)
					: {
							workflow_runs: [
								{
									id: 1,
									path: ".github/workflows/ci.yml",
									head_repository: { full_name: site.repository },
									head_sha: merged,
									head_branch: site.defaultBranch,
									event: "push",
									status: "completed",
									conclusion: bad,
								},
							],
						},
			),
		);
	await assert.rejects(
		currentSuccessfulCI(cfg, merged, async () => gitRef(head)),
	);
});
test("real cleanup helper records exactly two reads plus Preview-only deletion and refuses foreign resources before mutation", async () => {
	const f = fixture(),
		calls = [];
	const gh = async (method, url) =>
		url.includes("/pulls/")
			? f.pr
			: url.includes("/statuses?")
				? [f.status]
				: [f.deployment];
	const cf = async (command) => {
		calls.push(command);
		if (command.method === "DELETE") return { success: true };
		return command.path.endsWith("/deployments")
			? {
					success: true,
					result: [f.result.deployment],
					result_info: { total_count: 1 },
				}
			: {
					success: true,
					result: [f.result.preview],
					result_info: { total_count: 1 },
				};
	};
	assert.equal((await cleanupClosedPreview(site, cf, gh)).deleted, true);
	assert.equal(calls.filter((c) => c.method === "DELETE").length, 1);
	assert.ok(calls.every((c) => c.path.includes("/previews")));
	const foreign = async (command) => {
		assert.notEqual(command.method, "DELETE");
		return command.path.endsWith("/deployments")
			? {
					success: true,
					result: [
						{
							...f.result.deployment,
							id: "99999999-1234-1234-1234-123456789abc",
						},
					],
				}
			: { success: true, result: [f.result.preview] };
	};
	await assert.rejects(cleanupClosedPreview(site, foreign, gh));
});

test("historical accepted qualification survives only a trusted owned-close inactive marker", () => {
	const f = fixture();
	const inactive = {
		state: "inactive",
		description: CLEANUP_MARKER,
		environment_url: f.receipt.deploymentUrl,
		creator: { login: "github-actions[bot]" },
	};
	assert.equal(
		acceptedQualification([inactive, f.status], f.receipt).state,
		"success",
	);
	for (const states of [
		[inactive],
		[{ ...inactive, description: "manual" }, f.status],
		[{ ...inactive, creator: { login: "someone" } }, f.status],
		[{ ...inactive, state: "failure" }, f.status],
		[inactive, { ...f.status, state: "failure" }, f.status],
		[{ ...f.status, creator: { login: "someone" } }],
	])
		assert.throws(() => acceptedQualification(states, f.receipt));
});

// Independent one-shot CI gate review controls, shared by all sites.
{
	const site = {
			...fixtureSite(),
			productionCI: ["application-ci.yml", "cloudflare-build.yml"],
		},
		head = "a".repeat(40);
	const run = (file, id = 10) => ({
		id,
		run_attempt: 1,
		run_started_at: new Date(Date.UTC(2001, 0, 2, 0, 0, id)).toISOString(),
		updated_at: new Date(Date.UTC(2001, 0, 2, 0, 0, id + 1)).toISOString(),
		event: "push",
		head_sha: head,
		head_branch: site.defaultBranch,
		head_repository: { full_name: site.repository },
		path: ".github/workflows/" + file,
		status: "completed",
		conclusion: "success",
		html_url: "https://github.com/" + site.repository + "/actions/runs/" + id,
	});
	const responses = () =>
		Object.fromEntries(
			site.productionCI.map((f) => [
				f,
				{ total_count: 1, workflow_runs: [run(f)] },
			]),
		);
	const api =
		(data, seen = []) =>
		async (method, url) => {
			assert.equal(method, "GET");
			seen.push(url);
			if (url.endsWith("/git/ref/heads/" + site.defaultBranch))
				return gitRef(head);
			const file = site.productionCI.find((f) =>
				url.includes("/" + f + "/runs?"),
			);
			assert.ok(file, "Only fixed workflow reads are allowed");
			return data[file];
		};
	test("automatic and manual entry points share both same-current-head successful prerequisites", async () => {
		for (const entry of ["automatic", "manual"]) {
			const good = await currentSuccessfulCI(site, head, api(responses()));
			assert.equal(good.head, head, entry);
			const bad = responses();
			bad[site.productionCI[1]].workflow_runs[0].conclusion = "failure";
			await assert.rejects(currentSuccessfulCI(site, head, api(bad)));
		}
	});
	test("missing, pending, skipped, neutral, red and truncated prerequisites fail without green-skip", async () => {
		for (const change of [
			(r) => (r[site.productionCI[0]].workflow_runs = []),
			(r) =>
				(r[site.productionCI[0]].workflow_runs = Array.from(
					{ length: 100 },
					() => run(site.productionCI[0]),
				)),
			(r) => (r[site.productionCI[0]].workflow_runs[0].status = "in_progress"),
			...["skipped", "neutral", "failure", "cancelled", "timed_out"].map(
				(conclusion) => (r) =>
					(r[site.productionCI[0]].workflow_runs[0].conclusion = conclusion),
			),
		]) {
			const r = responses();
			change(r);
			await assert.rejects(currentSuccessfulCI(site, head, api(r)));
		}
	});
	test("foreign workflow source/repository, wrong branch/head and non-push events cannot qualify production", async () => {
		for (const change of [
			(r) => (r.head_sha = "b".repeat(40)),
			(r) => (r.head_branch = "feature"),
			(r) => (r.event = "pull_request"),
			(r) => (r.head_repository.full_name = "fork/repo"),
			(r) => (r.path = ".github/workflows/unrelated.yml"),
			(r) => (r.id = 0),
		]) {
			const r = responses();
			change(r[site.productionCI[0]].workflow_runs[0]);
			await assert.rejects(currentSuccessfulCI(site, head, api(r)));
		}
	});
	test("a newer same-head pending/red run cannot hide behind an older successful run", async () => {
		for (const status of ["in_progress", "completed"]) {
			const r = responses();
			r[site.productionCI[0]].total_count = 2;
			r[site.productionCI[0]].workflow_runs.push({
				...run(site.productionCI[0], 11),
				status,
				conclusion: status === "completed" ? "failure" : null,
			});
			await assert.rejects(currentSuccessfulCI(site, head, api(r)));
		}
	});

	test("a lower-ID rerun pending or red cannot hide behind an earlier higher-ID green", async () => {
		for (const status of ["in_progress", "completed"]) {
			const r = responses();
			r[site.productionCI[0]].workflow_runs.push({
				...run(site.productionCI[0], 9),
				run_attempt: 2,
				status,
				conclusion: status === "completed" ? "failure" : null,
				run_started_at: "2001-01-02T00:00:20Z",
				updated_at: "2001-01-02T00:00:21Z",
			});
			await assert.rejects(currentSuccessfulCI(site, head, api(r)));
		}
	});
	test("historical failures superseded by genuinely later green pass, while ambiguous or malformed attempt metadata refuses", async () => {
		const r = responses();
		r[site.productionCI[0]].workflow_runs.push({
			...run(site.productionCI[0], 9),
			conclusion: "failure",
		});
		await currentSuccessfulCI(site, head, api(r));
		for (const patch of [
			{ run_attempt: 0 },
			{ run_started_at: "invalid" },
			{ updated_at: "invalid" },
			{ updated_at: "2001-01-01T00:00:00Z" },
		]) {
			const r = responses();
			Object.assign(r[site.productionCI[0]].workflow_runs[0], patch);
			await assert.rejects(currentSuccessfulCI(site, head, api(r)));
		}
		const tie = responses();
		tie[site.productionCI[0]].workflow_runs.push({
			...run(site.productionCI[0], 9),
			conclusion: "failure",
			run_started_at: tie[site.productionCI[0]].workflow_runs[0].run_started_at,
			updated_at: tie[site.productionCI[0]].workflow_runs[0].updated_at,
		});
		await assert.rejects(currentSuccessfulCI(site, head, api(tie)));
	});

	test("an older-started long green finishing after a newer-started red cannot authorize production", async () => {
		const r = responses();
		r[site.productionCI[0]].workflow_runs[0].updated_at =
			"2001-01-02T00:00:40Z";
		r[site.productionCI[0]].workflow_runs.push({
			...run(site.productionCI[0], 11),
			conclusion: "failure",
			run_started_at: "2001-01-02T00:00:20Z",
			updated_at: "2001-01-02T00:00:25Z",
		});
		await assert.rejects(currentSuccessfulCI(site, head, api(r)));
	});
	test("one current-head read and exactly one fixed read per workflow; never polling or Cloudflare calls", async () => {
		const seen = [];
		await currentSuccessfulCI(site, head, api(responses(), seen));
		assert.equal(seen.length, 3);
		assert.equal(new Set(seen).size, 3);
		assert.ok(
			seen.every((x) => x.startsWith("repos/" + site.repository + "/")),
		);
	});
	test("moved default branch and an empty required-workflow configuration refuse before a deployment", async () => {
		let calls = 0;
		await assert.rejects(
			currentSuccessfulCI(site, head, async () => {
				calls++;
				return { sha: "b".repeat(40) };
			}),
		);
		assert.equal(calls, 1);
		await assert.rejects(
			currentSuccessfulCI(
				{ ...site, productionCI: [] },
				head,
				api(responses()),
			),
		);
	});
}

function productionFixture() {
	const f = fixture();
	const versionId = "0000002a-0000-4000-8000-00000000002a";
	return {
		...f,
		manifest: { ...f.manifest, mode: "production" },
		versionId,
		worker: {
			id: site.workerId,
			name: site.worker,
			subdomain: {
				preview_url_suffix: "-" + site.worker + ".example-team.workers.dev",
				previews_enabled: true,
			},
		},
		active: {
			id: "0000002b-0000-4000-8000-00000000002b",
			versions: [{ version_id: versionId, percentage: 100 }],
		},
		version: {
			id: versionId,
			metadata: { has_preview: true },
			annotations: { "workers/tag": head },
		},
	};
}
test("production metadata uses actual observed API shape and refuses partial/foreign/stale versions", () => {
	const f = productionFixture();
	const r = productionReceipt(
		site,
		f.manifest,
		f.worker,
		f.active,
		f.version,
		f.versionId,
	);
	assert.equal(r.cfVersionId, f.versionId);
	assert.equal(r.cfDeploymentId, f.active.id);
	assert.equal(r.sourceHead, head);
	for (const change of [
		(f) => (f.worker.id = "different"),
		(f) => (f.active.versions[0].percentage = 50),
		(f) => (f.active.versions[0].version_id = deploymentId),
		(f) => (f.version.annotations["workers/tag"] = merged),
		(f) => (f.version.metadata.has_preview = false),
		(f) => (f.worker.subdomain.preview_url_suffix = "-foreign.example"),
		(f) => (f.manifest.mode = "preview"),
	]) {
		const f = productionFixture();
		change(f);
		assert.throws(() =>
			productionReceipt(
				site,
				f.manifest,
				f.worker,
				f.active,
				f.version,
				f.versionId,
			),
		);
	}
});
test("Wrangler NDJSON must contain exactly one production Worker/tag/version result", () => {
	const f = productionFixture();
	const r = {
		type: "deploy",
		worker_name: site.worker,
		worker_tag: site.workerId,
		version_id: f.versionId,
	};
	assert.equal(
		parseProductionOutput(site, JSON.stringify(r) + "\n"),
		f.versionId,
	);
	for (const value of [
		JSON.stringify({ ...r, worker_name: "example-other-worker" }),
		JSON.stringify({ ...r, worker_tag: "different" }),
		JSON.stringify({ ...r, wrangler_environment: "preview" }),
		JSON.stringify(r) + "\n" + JSON.stringify(r),
		"{}",
		"invalid",
	]) {
		assert.throws(() => parseProductionOutput(site, value));
	}
});
test("production GitHub deployment remains pending until live qualification and binds exact API IDs", async () => {
	const f = productionFixture(),
		calls = [];
	const cf = async (c) => {
		assert.equal(c.method, "GET");
		calls.push(c);
		return {
			success: true,
			result: c.path.includes("/versions/")
				? f.version
				: c.path.includes("/deployments")
					? { deployments: [f.active] }
					: f.worker,
		};
	};
	const gh = async (method, url, body) => {
		calls.push({ method, url, body });
		if (method === "GET") return gitRef(head);
		return url.endsWith("/deployments") ? { id: 13 } : {};
	};
	const r = await recordProductionDeployment(
		site,
		f.manifest,
		f.versionId,
		cf,
		gh,
	);
	assert.equal(r.githubDeploymentId, 13);
	assert.equal(calls.filter((c) => c.path).length, 3);
	assert.equal(calls.at(-1).body.state, "in_progress");
	assert.equal(calls.at(-2).body.production_environment, true);
	const { githubDeploymentId, ...payload } = r;
	const statuses = [];
	await reportProductionQualification(
		site,
		r,
		"success",
		async (method, url, body) => {
			if (method === "GET")
				return { sha: head, environment: "production", payload };
			statuses.push(body);
			return {};
		},
	);
	assert.equal(statuses[0].state, "success");
	assert.equal(statuses[0].environment_url, r.immutableUrl);
	await assert.rejects(reportProductionQualification(site, r, "skipped", gh));
});

test("stable Native Preview check is created on actual PR head and queued while ordinary CI runs", async () => {
	const calls = [];
	const api = async (method, url, body) => {
		calls.push({ method, url, body });
		return method === "GET" ? { check_runs: [] } : { id: 22 };
	};
	const r = await announcePreviewCheck(site, head, api);
	assert.equal(r.id, 22);
	assert.equal(calls.at(-1).body.head_sha, head);
	assert.equal(calls.at(-1).body.name, "Native Preview");
	assert.equal(calls.at(-1).body.status, "queued");
	assert.equal(calls.at(-1).body.external_id, nativeCheckMarker(site, head));
	const existing = {
		id: 22,
		name: "Native Preview",
		head_sha: head,
		external_id: nativeCheckMarker(site, head),
		app: { slug: "github-actions" },
		status: "queued",
	};
	assert.equal(
		(
			await announcePreviewCheck(site, head, async (method) => {
				assert.equal(method, "GET");
				return { check_runs: [existing] };
			})
		).qualified,
		false,
	);
	assert.equal(
		(
			await announcePreviewCheck(site, head, async () => ({
				check_runs: [
					{ ...existing, status: "completed", conclusion: "success" },
				],
			}))
		).qualified,
		true,
	);
	const receipt = { ...fixture().receipt, githubCheckId: 22 };
	assert.equal(validateNativeCheck(site, receipt, existing).id, 22);
	for (const change of [
		(c) => (c.head_sha = merged),
		(c) => (c.app.slug = "foreign"),
		(c) => (c.external_id = "foreign"),
		(c) => (c.id = 23),
	]) {
		const c = structuredClone(existing);
		change(c);
		assert.throws(() => validateNativeCheck(site, receipt, c));
	}
});

test("failed build/upload completes only the exact own source check and never overwrites success", async () => {
	const c = {
		id: 22,
		name: "Native Preview",
		head_sha: head,
		external_id: nativeCheckMarker(site, head),
		app: { slug: "github-actions" },
		status: "queued",
	};
	const calls = [];
	const api = async (method, url, body) => {
		calls.push({ method, url, body });
		return method === "GET" ? c : {};
	};
	await failPreviewCheck(site, head, 22, api);
	assert.equal(calls.at(-1).body.conclusion, "failure");
	for (const change of [
		(c) => (c.head_sha = merged),
		(c) => (c.app.slug = "foreign"),
		(c) => (c.conclusion = "success"),
	]) {
		const f = structuredClone(c);
		change(f);
		await assert.rejects(
			failPreviewCheck(site, head, 22, async (method) => {
				assert.equal(method, "GET");
				return f;
			}),
		);
	}
});
test("production URLs and immutable version identities are fully bound before qualification", () => {
	const f = productionFixture();
	const r = productionReceipt(
		site,
		f.manifest,
		f.worker,
		f.active,
		f.version,
		f.versionId,
	);
	assert.equal(validateProductionReceipt(site, r), r);
	for (const change of [
		(r) => (r.productionUrl = "https://elsewhere.invalid"),
		(r) =>
			(r.immutableUrl =
				"https://other-" + site.worker + ".example-team.workers.dev"),
		(r) => (r.inventorySha256 = "invalid"),
		(r) => (r.cfVersionId = deploymentId),
	]) {
		const t = structuredClone(r);
		change(t);
		assert.throws(() => validateProductionReceipt(site, t));
	}
});

test("reopening a closed PR at the same head queues a fresh qualification after owned cleanup", async () => {
	const previous = {
		id: 22,
		name: "Native Preview",
		external_id: nativeCheckMarker(site, head),
		app: { slug: "github-actions" },
		status: "completed",
		conclusion: "success",
	};
	const calls = [];
	const result = await announcePreviewCheck(
		site,
		head,
		async (method, url, body) => {
			calls.push({ method, url, body });
			return method === "GET" ? { check_runs: [previous] } : { id: 23 };
		},
		{ force: true },
	);
	assert.equal(result.qualified, false);
	assert.equal(result.id, 23);
	assert.equal(calls.at(-1).body.status, "queued");
	assert.equal(calls.at(-1).body.head_sha, head);
});

test("production merge proof discovers a future same-repository PR and its exact inactive-owned qualification without a bootstrap allowlist", async () => {
	const f = fixture(),
		future = siteForPR(config, site.pr + 30);
	const r = {
		...f.receipt,
		pr: future.pr,
		preview: future.preview,
		previewUrl:
			"https://" +
			future.preview +
			"-" +
			future.worker +
			".example-team.workers.dev",
	};
	const pr = { ...f.pr, number: future.pr, merged_at: "2001-01-02T00:00:00Z" };
	const d = {
		...f.deployment,
		environment: previewEnvironment(future),
		payload: r,
	};
	const seen = [];
	const api = async (method, url) => {
		assert.equal(method, "GET");
		seen.push(url);
		if (url.endsWith("/git/ref/heads/" + site.defaultBranch))
			return gitRef(f.tip.sha);
		if (url.endsWith("/git/commits/" + merged)) return f.commit;
		if (url.includes("/pulls?")) return [pr];
		if (url.endsWith("/pulls/" + future.pr)) return pr;
		if (url.includes("/deployments?")) {
			assert.ok(url.includes(encodeURIComponent(previewEnvironment(future))));
			return [d];
		}
		if (url.endsWith("/statuses?per_page=100"))
			return [
				{ ...f.status, state: "inactive", description: CLEANUP_MARKER },
				f.status,
			];
		throw Error("Unexpected metadata request " + url);
	};
	assert.equal((await mergedPreviewProof(config, merged, api)).pr, future.pr);
	assert.equal(seen.length, 6);
	await assert.rejects(
		mergedPreviewProof(config, merged, async (method, url) =>
			url.includes("/pulls?")
				? [pr, { ...pr, number: pr.number + 1 }]
				: api(method, url),
		),
	);
});

test("actual production CF identity is persisted before a GitHub recording failure", async () => {
	const f = productionFixture(),
		saved = [];
	const cf = async (c) => ({
		success: true,
		result: c.path.includes("/versions/")
			? f.version
			: c.path.includes("/deployments")
				? { deployments: [f.active] }
				: f.worker,
	});
	await assert.rejects(
		recordProductionDeployment(
			site,
			f.manifest,
			f.versionId,
			cf,
			async (method) => {
				if (method === "GET") return gitRef(head);
				throw Error("synthetic GH failure");
			},
			(r) => saved.push(structuredClone(r)),
		),
	);
	assert.equal(saved.length, 1);
	assert.equal(saved[0].cfVersionId, f.versionId);
	assert.equal(saved[0].cfDeploymentId, f.active.id);
	assert.equal(saved[0].githubDeploymentId, undefined);
	assert.doesNotThrow(() => validateProductionReceipt(site, saved[0]));
	await assert.rejects(
		reportProductionQualification(site, saved[0], "success", async () => {
			throw Error("must not request without recorded GHdeploymentID");
		}),
	);
});

test("DELETE success then GitHub inactive failure is recovered on verified-absence retry without another provider mutation", async () => {
	const f = fixture();
	let present = true,
		fail = true,
		deletes = 0,
		posts = 0;
	const states = [structuredClone(f.status)];
	const cf = async (c) => {
		if (c.method === "DELETE") {
			assert.equal(present, true);
			present = false;
			deletes++;
			return { success: true };
		}
		return {
			success: true,
			result: c.path.endsWith("/deployments")
				? [f.result.deployment]
				: present
					? [f.result.preview]
					: [],
			result_info: { total_count: present ? 1 : 0 },
		};
	};
	const gh = async (method, url, body) => {
		if (url.includes("/pulls/")) return f.pr;
		if (method === "GET" && url.includes("/statuses?")) return states;
		if (method === "GET") return [f.deployment];
		posts++;
		if (fail) {
			fail = false;
			throw Error("synthetic GH inactive failure");
		}
		states.unshift({ ...body, creator: { login: "github-actions[bot]" } });
		return {};
	};
	await assert.rejects(
		cleanupClosedPreview(site, cf, gh),
		/synthetic GH inactive failure/,
	);
	assert.equal(present, false);
	assert.equal(deletes, 1);
	await cleanupClosedPreview(site, cf, gh);
	assert.equal(states[0].state, "inactive");
	assert.equal(states[0].description, CLEANUP_MARKER);
	assert.equal(posts, 2);
	assert.equal(deletes, 1);
	await cleanupClosedPreview(site, cf, gh);
	assert.equal(posts, 2);
	assert.equal(deletes, 1);
	assert.equal(acceptedQualification(states, f.receipt).state, "success");
	assert.equal(states.at(-1).state, "success");
});

test("verified absence reconciles only validated trusted owned receipts and refuses renamed resources", async () => {
	const f = fixture();
	for (const change of [
		(d) => (d.payload.workerId = "f".repeat(32)),
		(d) => (d.creator.login = "foreign"),
		(d) => (d.sha = "f".repeat(40)),
		(d) => (d.environment = "production"),
	]) {
		const d = structuredClone(f.deployment);
		change(d);
		const cf = async (c) => {
			assert.equal(c.method, "GET");
			return { success: true, result: [] };
		};
		const gh = async (method, url) => {
			assert.equal(method, "GET");
			return url.includes("/pulls/") ? f.pr : [d];
		};
		await assert.rejects(cleanupClosedPreview(site, cf, gh));
	}
	let posts = 0;
	const foreign = {
		...f.deployment,
		payload: { ...f.receipt, owner: "foreign" },
	};
	await cleanupClosedPreview(
		site,
		async (c) => {
			assert.equal(c.method, "GET");
			return { success: true, result: [] };
		},
		async (method, url) => {
			if (method !== "GET") posts++;
			return url.includes("/pulls/") ? f.pr : [foreign];
		},
	);
	assert.equal(posts, 0);
	await assert.rejects(
		cleanupClosedPreview(
			site,
			async (c) => {
				assert.equal(c.method, "GET");
				return {
					success: true,
					result: [{ ...f.result.preview, name: "renamed" }],
				};
			},
			async (method, url) => {
				assert.equal(method, "GET");
				return url.includes("/pulls/") ? f.pr : [f.deployment];
			},
		),
		/different name/,
	);
	const wrongPR = { ...f.pr, base: { ...f.pr.base, ref: "unrelated" } };
	await assert.rejects(
		cleanupClosedPreview(
			site,
			async () => {
				throw Error("provider must not be called for foreign base");
			},
			async () => wrongPR,
		),
	);
});
test("absence reconciliation preserves failed qualification and never manufactures successful history", async () => {
	const f = fixture(),
		states = [{ ...f.status, state: "failure" }];
	await cleanupClosedPreview(
		site,
		async (c) => {
			assert.equal(c.method, "GET");
			return { success: true, result: [] };
		},
		async (method, url, body) => {
			if (url.includes("/pulls/")) return f.pr;
			if (method === "GET")
				return url.includes("/statuses?") ? states : [f.deployment];
			states.unshift({ ...body, creator: { login: "github-actions[bot]" } });
			return {};
		},
	);
	assert.equal(states.length, 2);
	assert.equal(states[0].state, "inactive");
	assert.equal(states[1].state, "failure");
	assert.throws(() => acceptedQualification(states, f.receipt));
});

test("partial inactive writes reconcile old absent and just-deleted owned receipts without repeating completed markers", async () => {
	const f = fixture(),
		old = {
			...f.receipt,
			previewId: "b".repeat(32),
			deploymentId: "87654321-4321-4321-4321-cba987654321",
			deploymentUrl:
				"https://87654321-" + site.worker + ".example-team.workers.dev",
		};
	const ds = [f.deployment, { ...f.deployment, id: 13, payload: old }],
		states = new Map([
			[12, [structuredClone(f.status)]],
			[13, [{ ...f.status, environment_url: old.deploymentUrl }]],
		]);
	let present = true,
		deletes = 0,
		posts = 0,
		fail = true;
	const cf = async (c) => {
		if (c.method === "DELETE") {
			assert.equal(present, true);
			present = false;
			deletes++;
			return { success: true };
		}
		return {
			success: true,
			result: c.path.endsWith("/deployments")
				? [f.result.deployment]
				: present
					? [f.result.preview]
					: [],
		};
	};
	const gh = async (method, url, body) => {
		if (url.includes("/pulls/")) return f.pr;
		if (url.includes("/statuses")) {
			const id = Number(url.match(/deployments\/(\d+)\//)[1]);
			if (method === "GET") return states.get(id);
			posts++;
			if (id === 13 && fail) {
				fail = false;
				throw Error("partial marker failure");
			}
			states
				.get(id)
				.unshift({ ...body, creator: { login: "github-actions[bot]" } });
			return {};
		}
		return ds;
	};
	await assert.rejects(
		cleanupClosedPreview(site, cf, gh),
		/partial marker failure/,
	);
	assert.equal(states.get(12).length, 2);
	assert.equal(states.get(13).length, 1);
	const retry = await cleanupClosedPreview(site, cf, gh);
	assert.equal(retry.alreadyInactive, 1);
	assert.equal(retry.reconciled, 1);
	assert.equal(deletes, 1);
	assert.equal(posts, 3);
	await cleanupClosedPreview(site, cf, gh);
	assert.equal(posts, 3);
	assert.equal(states.get(12).length, 2);
	assert.equal(states.get(13).length, 2);
	assert.equal(acceptedQualification(states.get(13), old).state, "success");
});

test("deployed qualification links the exact trusted run while retaining the actual Preview environment URL", async () => {
	const f = fixture();
	const payload = { ...f.receipt, githubCheckId: 22 };
	const receipt = { ...payload, githubDeploymentId: 12 };
	const calls = [];
	const api = async (method, url, body) => {
		calls.push({ method, url, body });
		if (method === "GET" && url.includes("/check-runs/"))
			return {
				id: 22,
				name: "Native Preview",
				head_sha: head,
				external_id: nativeCheckMarker(site, head),
				app: { slug: "github-actions" },
			};
		if (method === "GET") return { ...f.deployment, payload };
		return {};
	};
	const details = "https://github.com/" + site.repository + "/actions/runs/777";
	await reportPreviewQualification(site, receipt, "failure", api, details);
	assert.equal(calls.at(-1).body.details_url, details);
	assert.equal(
		calls.find((c) => c.method === "POST").body.environment_url,
		f.receipt.deploymentUrl,
	);
	await reportPreviewQualification(site, receipt, "success", api, details);
	assert.equal(calls.at(-1).body.details_url, f.receipt.deploymentUrl);
	const before = calls.length;
	await assert.rejects(
		reportPreviewQualification(
			site,
			receipt,
			"failure",
			api,
			"https://foreign.invalid/run",
		),
	);
	assert.equal(calls.length, before);
});

// Exercise the real HTTP adapter: injected request fixtures cannot expose a Link
// header on GitHub's changed-files response for an otherwise complete commit id.
function useIdentityTransport(t, replies) {
	const previous = process.env.GH_TOKEN;
	process.env.GH_TOKEN = "synthetic-identity-test-token";
	t.after(() => {
		if (previous === undefined) delete process.env.GH_TOKEN;
		else process.env.GH_TOKEN = previous;
	});
	const calls = [];
	t.mock.method(globalThis, "fetch", async (url, options) => {
		const parsed = new URL(url);
		assert.equal(parsed.origin, "https://api.github.com");
		const route =
			options.method + " " + parsed.pathname.slice(1) + parsed.search;
		calls.push(route);
		const reply = replies[route];
		assert.ok(reply, "Unexpected metadata request: " + route);
		return new Response(JSON.stringify(reply.body), {
			status: 200,
			headers: { "content-type": "application/json", ...reply.headers },
		});
	});
	return calls;
}
function identityResponses() {
	const f = fixture(),
		base = "repos/" + site.repository;
	const commitFiles = {
		body: {
			sha: merged,
			commit: { tree: { sha: tree } },
			files: Array.from({ length: 300 }, (_, i) => ({ filename: "file-" + i })),
		},
		headers: {
			link:
				"<https://api.github.com/" +
				base +
				"/commits/" +
				merged +
				'?page=2>; rel="next"',
		},
	};
	const branch = {
		ref: "refs/heads/" + site.defaultBranch,
		object: { type: "commit", sha: merged },
	};
	const commit = { sha: merged, tree: { sha: tree } };
	const run = {
		id: 11,
		run_attempt: 1,
		run_started_at: "2001-01-02T00:00:01Z",
		updated_at: "2001-01-02T00:00:02Z",
		path: ".github/workflows/ci.yml",
		head_repository: { full_name: site.repository },
		head_sha: merged,
		head_branch: site.defaultBranch,
		event: "push",
		status: "completed",
		conclusion: "success",
	};
	return {
		f,
		base,
		branch,
		commit,
		replies: {
			["GET " + base + "/commits/" + site.defaultBranch]: commitFiles,
			["GET " + base + "/commits/" + merged]: commitFiles,
			["GET " + base + "/commits/" + head]: commitFiles,
			["GET " + base + "/git/ref/heads/" + site.defaultBranch]: {
				body: branch,
			},
			["GET " + base + "/git/commits/" + merged]: { body: commit },
			["GET " + base + "/git/commits/" + head]: {
				body: { sha: head, tree: { sha: tree } },
			},
			["GET " +
				base +
				"/actions/workflows/ci.yml/runs?head_sha=" +
				merged +
				"&event=push&per_page=100"]: { body: { workflow_runs: [run] } },
			["GET " + base + "/commits/" + merged + "/pulls?per_page=100"]: {
				body: [{ ...f.pr, merged_at: "2001-01-02T00:00:00Z" }],
			},
			["GET " + base + "/pulls/" + site.pr]: { body: f.pr },
			["GET " +
				base +
				"/deployments?environment=" +
				encodeURIComponent(previewEnvironment(site)) +
				"&per_page=100"]: { body: [f.deployment] },
			["GET " + base + "/deployments/12/statuses?per_page=100"]: {
				body: [f.status],
			},
			["POST " + base + "/deployments"]: { body: { id: 13 } },
			["POST " + base + "/deployments/13/statuses"]: { body: {} },
		},
	};
}
test("unpaginated identity HTTP reads qualify CI for a commit with a second changed-files page", async (t) => {
	const x = identityResponses(),
		calls = useIdentityTransport(t, x.replies);
	assert.equal(
		(await currentSuccessfulCI({ ...site, productionCI: ["ci.yml"] }, merged))
			.head,
		merged,
	);
	assert.deepEqual(calls, [
		"GET " + x.base + "/git/ref/heads/" + site.defaultBranch,
		"GET " +
			x.base +
			"/actions/workflows/ci.yml/runs?head_sha=" +
			merged +
			"&event=push&per_page=100",
	]);
});
test("unpaginated identity HTTP reads bind preview creation to the complete Git commit tree", async (t) => {
	const x = identityResponses(),
		calls = useIdentityTransport(t, x.replies);
	assert.equal(
		(await openPreviewDeployment(site, x.f.receipt)).githubDeploymentId,
		13,
	);
	assert.equal(calls[0], "GET " + x.base + "/git/commits/" + head);
	assert.equal(calls.length, 3);
});
test("unpaginated identity HTTP reads bind a large squash to its accepted Preview without fetching files", async (t) => {
	const x = identityResponses(),
		calls = useIdentityTransport(t, x.replies);
	assert.equal((await mergedPreviewProof(site, merged)).sourceTree, tree);
	assert.equal(
		calls[0],
		"GET " + x.base + "/git/ref/heads/" + site.defaultBranch,
	);
	assert.equal(calls[1], "GET " + x.base + "/git/commits/" + merged);
	assert.equal(calls.length, 6);
});
test("real HTTP collections still refuse a next page before accepting partial CI or PR associations", async (t) => {
	const x = identityResponses(),
		calls = useIdentityTransport(t, x.replies);
	const workflow =
		"GET " +
		x.base +
		"/actions/workflows/ci.yml/runs?head_sha=" +
		merged +
		"&event=push&per_page=100";
	x.replies[workflow].headers = {
		link: '<https://api.github.com/next>; rel="next"',
	};
	await assert.rejects(
		currentSuccessfulCI({ ...site, productionCI: ["ci.yml"] }, merged),
		/Truncated metadata refused/,
	);
	assert.ok(calls.includes(workflow), "the collection refusal must be reached");
	const prs = "GET " + x.base + "/commits/" + merged + "/pulls?per_page=100";
	x.replies[prs].headers = {
		link: '<https://api.github.com/next>; rel="next"',
	};
	await assert.rejects(
		mergedPreviewProof(site, merged),
		/Truncated metadata refused/,
	);
	assert.ok(calls.includes(prs), "the association refusal must be reached");
});
test("real identity HTTP reads refuse foreign refs, object types, heads and trees before mutation", async (t) => {
	const x = identityResponses(),
		calls = useIdentityTransport(t, x.replies);
	const original = structuredClone(x.branch);
	for (const change of [
		(r) => (r.ref = "refs/heads/foreign"),
		(r) => (r.object.type = "tag"),
		(r) => (r.object.sha = head),
		(r) => (r.object.sha = "not-a-sha"),
	]) {
		Object.assign(x.branch, structuredClone(original));
		change(x.branch);
		await assert.rejects(
			currentSuccessfulCI({ ...site, productionCI: ["ci.yml"] }, merged),
		);
	}
	Object.assign(x.branch, original);
	const source = x.replies["GET " + x.base + "/git/commits/" + head].body;
	for (const change of [
		(r) => (r.sha = merged),
		(r) => (r.tree.sha = "not-a-sha"),
		(r) => (r.tree.sha = merged),
	]) {
		Object.assign(source, { sha: head, tree: { sha: tree } });
		change(source);
		await assert.rejects(openPreviewDeployment(site, x.f.receipt));
	}
	assert.ok(
		calls.every((call) => call.startsWith("GET ")),
		"foreign identity never creates a deployment",
	);
});
