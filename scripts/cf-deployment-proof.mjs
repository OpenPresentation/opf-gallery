import { accountId, workerHost } from "./cf-host.mjs";
import assert from "node:assert/strict";
import { previewUrls } from "./cf-preview-output.mjs";
const SHA = /^[a-f0-9]{40}$/;
const DIGEST = /^[a-f0-9]{64}$/;
const ID = /^[a-f0-9]{32}$/;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export const OWNER = "opf-sites-native-preview-v1";
export function siteForPR(site, number) {
	assert.ok(
		Number.isSafeInteger(number) && number > 0 && number <= 2147483647,
		"A positive integer PR number is required",
	);
	if (site.pr !== undefined)
		assert.equal(site.pr, number, "PR identity changed");
	return { ...site, pr: number, preview: "pr-" + number };
}
export function previewEnvironment(site) {
	siteForPR(site, site.pr);
	return "preview/" + site.worker + "/pr-" + site.pr;
}
function boundUrl(site, value, { immutable = false } = {}) {
	const u = new URL(value);
	assert.equal(u.protocol, "https:");
	assert.equal(u.username, "");
	assert.equal(u.password, "");
	assert.equal(u.port, "");
	assert.ok(["", "/"].includes(u.pathname));
	assert.equal(u.search, "");
	assert.equal(u.hash, "");
	const suffix = "-" + workerHost(site);
	assert.ok(u.hostname.endsWith(suffix), "Wrong Worker URL");
	const prefix = u.hostname.slice(0, -suffix.length);
	assert.ok(prefix.length > 0);
	if (immutable)
		assert.notEqual(prefix, site.preview, "Unique deployment URL required");
	else assert.equal(prefix, site.preview);
	return u.origin;
}
export function receiptFromPreview(site, manifest, result) {
	site = siteForPR(site, manifest.pr);
	assert.equal(manifest.mode, "preview");
	assert.equal(manifest.worker, site.worker);
	assert.equal(manifest.pr, site.pr);
	assert.equal(result.preview.name, site.preview);
	assert.equal(result.preview.slug, site.preview);
	assert.match(result.preview.id, ID);
	assert.match(result.deployment.id, UUID);
	assert.equal(
		result.deployment.annotations?.["workers/tag"],
		manifest.head,
		"Native deployment tag differs from exact planned head",
	);
	assert.equal(
		result.deployment.annotations?.["workers/message"],
		"Reviewed " + site.repository + "#" + site.pr + " " + manifest.head,
	);
	assert.match(manifest.head, SHA);
	assert.match(manifest.tree, SHA);
	assert.match(manifest.inventorySha256, DIGEST);
	assert.match(manifest.applicationBuildConfigHash, DIGEST);
	assert.ok(
		Array.isArray(result.preview.urls) && result.preview.urls.length > 0,
	);
	assert.ok(
		Array.isArray(result.deployment.urls) && result.deployment.urls.length > 0,
	);
	const urls = previewUrls(
		site,
		result.preview.urls,
		result.deployment.urls,
		result.deployment.id,
	);
	return {
		owner: OWNER,
		repository: site.repository,
		pr: site.pr,
		worker: site.worker,
		workerId: site.workerId,
		preview: site.preview,
		previewId: result.preview.id,
		deploymentId: result.deployment.id,
		sourceHead: manifest.head,
		sourceTree: manifest.tree,
		applicationBuildConfigHash: manifest.applicationBuildConfigHash,
		inventorySha256: manifest.inventorySha256,
		...urls,
	};
}
export function validateReceipt(site, r) {
	site = siteForPR(site, r.pr);
	assert.equal(r.owner, OWNER);
	assert.equal(r.repository, site.repository);
	assert.equal(r.pr, site.pr);
	assert.equal(r.worker, site.worker);
	assert.equal(r.workerId, site.workerId);
	assert.equal(r.preview, site.preview);
	assert.match(r.previewId, ID);
	assert.match(r.deploymentId, UUID);
	assert.match(r.sourceHead, SHA);
	assert.match(r.sourceTree, SHA);
	assert.match(r.inventorySha256, DIGEST);
	assert.match(r.applicationBuildConfigHash, DIGEST);
	previewUrls(site, [r.previewUrl], [r.deploymentUrl], r.deploymentId);
	return r;
}
export const CLEANUP_MARKER = "Owned PR Preview removed after close";
export function acceptedQualification(statuses, receipt) {
	assert.ok(
		Array.isArray(statuses) && statuses.length > 0 && statuses.length < 100,
	);
	for (const status of statuses) {
		assert.equal(
			status.creator?.login,
			"github-actions[bot]",
			"Qualification/lifecycle state must come from trusted Actions",
		);
		assert.equal(status.environment_url, receipt.deploymentUrl);
		if (status.state === "success") return status;
		assert.equal(
			status.state,
			"inactive",
			"A later failure or unfinished qualification blocks promotion",
		);
		assert.equal(
			status.description,
			CLEANUP_MARKER,
			"Untrusted inactive marker",
		);
	}
	throw new Error("Inactive Preview has no prior accepted qualification");
}
export function validateMergedPreview(
	site,
	{ head, tip, commit, pr, deployment, status },
) {
	assert.match(head, SHA);
	assert.equal(tip.sha, head, "Default branch moved");
	assert.equal(commit.sha, head);
	assert.equal(pr.number, site.pr);
	assert.equal(pr.merged, true);
	assert.equal(pr.state, "closed");
	assert.equal(pr.base.repo.full_name, site.repository);
	assert.equal(pr.base.ref, site.defaultBranch);
	assert.equal(pr.head.repo.full_name, site.repository);
	assert.equal(
		pr.merge_commit_sha,
		head,
		"Current commit is not this PR merge",
	);
	const r = validateReceipt(
		site,
		typeof deployment.payload === "string"
			? JSON.parse(deployment.payload)
			: deployment.payload,
	);
	assert.equal(deployment.environment, previewEnvironment(site));
	assert.equal(deployment.sha, r.sourceHead);
	assert.equal(pr.head.sha, r.sourceHead);
	assert.equal(
		commit.tree.sha,
		r.sourceTree,
		"Squash tree differs from accepted Preview source",
	);
	assert.equal(status.creator?.login, "github-actions[bot]");
	assert.equal(
		status.state,
		"success",
		"Preview has not passed actual deployed qualification",
	);
	assert.equal(status.environment_url, r.deploymentUrl);
	return r;
}
function validateClosedPR(site, pr) {
	siteForPR(site, site.pr);
	assert.equal(pr.number, site.pr);
	assert.equal(pr.state, "closed", "Open PR cleanup refused");
	assert.equal(pr.base.repo.full_name, site.repository);
	assert.equal(pr.base.ref, site.defaultBranch);
	assert.equal(pr.head.repo.full_name, site.repository);
}
export function validateCleanup(site, { pr, preview, deployments, receipts }) {
	validateClosedPR(site, pr);
	assert.equal(preview.name, site.preview);
	assert.equal(preview.slug, site.preview);
	assert.match(preview.id, ID);
	assert.ok(
		Array.isArray(deployments) &&
			deployments.length > 0 &&
			deployments.length <= 100,
	);
	assert.ok(receipts.length > 0 && receipts.length <= 100);
	const owned = receipts.map((r) => validateReceipt(site, r));
	assert.ok(owned.some((r) => r.previewId === preview.id));
	for (const d of deployments) {
		assert.ok(
			owned.some(
				(r) =>
					r.previewId === preview.id &&
					r.deploymentId === d.id &&
					r.sourceHead === d.annotations?.["workers/tag"],
			),
			"Foreign or unrecorded Preview deployment refused",
		);
	}
	return {
		method: "DELETE",
		path:
			"/accounts/" + accountId(site) + "/workers/workers/" +
			site.workerId +
			"/previews/" +
			preview.id,
	};
}
async function github(method, url, body) {
	assert.ok(process.env.GH_TOKEN, "Scoped GitHub token required");
	const response = await fetch("https://api.github.com/" + url, {
		method,
		headers: {
			Authorization: "Bearer " + process.env.GH_TOKEN,
			Accept: "application/vnd.github+json",
			"X-GitHub-Api-Version": "2022-11-28",
			...(body ? { "Content-Type": "application/json" } : {}),
		},
		...(body ? { body: JSON.stringify(body) } : {}),
	});
	assert.ok(
		response.ok,
		"GitHub deployment metadata request failed: " + response.status,
	);
	assert.ok(
		!response.headers.get("link")?.includes('rel="next"'),
		"Truncated metadata refused",
	);
	return response.json();
}
// Read identities without the paginated changed-files payload of /commits/{ref}.
// Ref and Git commit endpoints are single objects; collection pagination remains
// rejected by github() above.
async function readDefaultTip(site, request) {
	const ref = await request(
		"GET",
		"repos/" +
			site.repository +
			"/git/ref/heads/" +
			encodeURIComponent(site.defaultBranch),
	);
	assert.equal(
		ref.ref,
		"refs/heads/" + site.defaultBranch,
		"Foreign default branch ref",
	);
	assert.equal(
		ref.object?.type,
		"commit",
		"Default branch ref must point to a commit",
	);
	assert.match(ref.object?.sha, SHA, "Invalid default branch commit identity");
	return ref.object;
}
async function readGitCommit(site, head, request) {
	assert.match(head, SHA);
	const commit = await request(
		"GET",
		"repos/" + site.repository + "/git/commits/" + head,
	);
	assert.equal(commit.sha, head, "Foreign Git commit identity");
	assert.match(commit.tree?.sha, SHA, "Invalid Git commit tree identity");
	return commit;
}
export async function openPreviewDeployment(site, receipt, request = github) {
	validateReceipt(site, receipt);
	const base = "repos/" + site.repository;
	const commit = await readGitCommit(site, receipt.sourceHead, request);
	assert.equal(commit.sha, receipt.sourceHead);
	assert.equal(
		commit.tree.sha,
		receipt.sourceTree,
		"Artifact tree is not the actual source commit tree",
	);
	const created = await request("POST", base + "/deployments", {
		ref: receipt.sourceHead,
		environment: previewEnvironment(site),
		auto_merge: false,
		required_contexts: [],
		transient_environment: true,
		production_environment: false,
		description: "Native Preview awaiting deployed qualification",
		payload: receipt,
	});
	assert.ok(Number.isSafeInteger(created.id) && created.id > 0);
	await request("POST", base + "/deployments/" + created.id + "/statuses", {
		state: "in_progress",
		environment_url: receipt.deploymentUrl,
		description: "Uploaded exact artifact; deployed qualification pending",
		auto_inactive: false,
	});
	return { ...receipt, githubDeploymentId: created.id };
}
export async function reportPreviewQualification(
	site,
	receipt,
	result,
	request = github,
	detailsUrl,
) {
	validateReceipt(site, receipt);
	if (detailsUrl) validateWorkflowRunUrl(site, detailsUrl);
	assert.ok(["success", "failure"].includes(result));
	assert.ok(
		Number.isSafeInteger(receipt.githubDeploymentId) &&
			receipt.githubDeploymentId > 0,
	);
	const base = "repos/" + site.repository;
	const recorded = await request(
		"GET",
		base + "/deployments/" + receipt.githubDeploymentId,
	);
	const saved = validateReceipt(
		site,
		typeof recorded.payload === "string"
			? JSON.parse(recorded.payload)
			: recorded.payload,
	);
	const { githubDeploymentId, ...payload } = receipt;
	assert.deepEqual(saved, payload, "Recorded Preview identity proof changed");
	assert.equal(recorded.sha, receipt.sourceHead);
	assert.equal(recorded.environment, previewEnvironment(site));
	let sourceCheck;
	if (receipt.githubCheckId !== undefined) {
		sourceCheck = await request(
			"GET",
			base + "/check-runs/" + receipt.githubCheckId,
		);
		validateNativeCheck(site, receipt, sourceCheck);
	}
	const reported = await request(
		"POST",
		base + "/deployments/" + receipt.githubDeploymentId + "/statuses",
		{
			state: result,
			environment_url: receipt.deploymentUrl,
			description:
				result === "success"
					? "Actual source-bound deployed checks passed"
					: "Actual deployed qualification failed",
			auto_inactive: false,
		},
	);
	if (sourceCheck)
		await request("PATCH", base + "/check-runs/" + receipt.githubCheckId, {
			status: "completed",
			conclusion: result,
			output: {
				title:
					result === "success"
						? "Actual native Preview checks passed"
						: "Actual native Preview checks failed",
				summary:
					"Exact head " +
					receipt.sourceHead +
					"; tree " +
					receipt.sourceTree +
					"; immutable deployment " +
					receipt.deploymentId,
			},
			details_url:
				result === "success"
					? receipt.deploymentUrl
					: detailsUrl
						? validateWorkflowRunUrl(site, detailsUrl)
						: receipt.deploymentUrl,
		});
	return reported;
}
export async function mergedPreviewProof(site, head, request = github) {
	const base = "repos/" + site.repository;
	const tip = await readDefaultTip(site, request);
	assert.equal(tip.sha, head, "Default branch moved");
	const commit = await readGitCommit(site, head, request);
	const prs = await request(
		"GET",
		base + "/commits/" + head + "/pulls?per_page=100",
	);
	assert.ok(prs.length < 100);
	const merged = prs.filter(
		(p) =>
			p.merged_at &&
			p.merge_commit_sha === head &&
			p.base?.repo?.full_name === site.repository &&
			p.base?.ref === site.defaultBranch &&
			p.head?.repo?.full_name === site.repository,
	);
	assert.equal(
		merged.length,
		1,
		"Current commit must have exactly one same-repository merged PR association",
	);
	site = siteForPR(site, merged[0].number);
	const fullPR = await request("GET", base + "/pulls/" + site.pr);
	const list = await request(
		"GET",
		base +
			"/deployments?environment=" +
			encodeURIComponent(previewEnvironment(site)) +
			"&per_page=100",
	);
	assert.ok(list.length < 100);
	const deployment = list.find(
		(d) =>
			d.sha === fullPR.head.sha &&
			(typeof d.payload === "string" ? JSON.parse(d.payload) : d.payload)
				?.owner === OWNER,
	);
	assert.ok(deployment, "No recorded exact-head native Preview");
	const statuses = await request(
		"GET",
		base + "/deployments/" + deployment.id + "/statuses?per_page=100",
	);
	assert.ok(statuses.length > 0 && statuses.length < 100);
	return validateMergedPreview(site, {
		head,
		tip,
		commit,
		pr: fullPR,
		deployment,
		status: acceptedQualification(
			statuses,
			typeof deployment.payload === "string"
				? JSON.parse(deployment.payload)
				: deployment.payload,
		),
	});
}
export async function currentSuccessfulCI(site, head, request = github) {
	assert.match(head, SHA);
	assert.ok(
		Array.isArray(site.productionCI) &&
			site.productionCI.length > 0 &&
			site.productionCI.length <= 10,
		"Missing or unbounded mandatory CI workflow list",
	);
	assert.equal(
		new Set(site.productionCI).size,
		site.productionCI.length,
		"Duplicate CI workflow",
	);
	const base = "repos/" + site.repository;
	const tip = await readDefaultTip(site, request);
	assert.equal(tip.sha, head, "Superseded default commit");
	for (const workflow of site.productionCI) {
		assert.match(workflow, /^[a-zA-Z0-9_.-]+\.ya?ml$/);
		const r = await request(
			"GET",
			base +
				"/actions/workflows/" +
				encodeURIComponent(workflow) +
				"/runs?head_sha=" +
				head +
				"&event=push&per_page=100",
		);
		assert.ok(
			Array.isArray(r.workflow_runs) && r.workflow_runs.length < 100,
			"Missing or truncated CI runs",
		);
		const matches = r.workflow_runs.filter(
			(x) =>
				x.head_sha === head &&
				x.head_branch === site.defaultBranch &&
				x.event === "push",
		);
		assert.ok(
			matches.length > 0,
			"No exact default-commit CI run: " + workflow,
		);
		const starts = new Map();
		for (const run of matches) {
			assert.ok(
				Number.isSafeInteger(run.id) && run.id > 0,
				"Invalid CI run identity",
			);
			assert.equal(
				run.path,
				".github/workflows/" + workflow,
				"Wrong workflow source",
			);
			assert.equal(
				run.head_repository?.full_name,
				site.repository,
				"Wrong CI source repository",
			);
			// A rerun preserves run.id; GitHub's latest attempt has a new run_started_at.
			// Never let any active exact-head attempt hide behind a prior green.
			assert.equal(
				run.status,
				"completed",
				"An exact-head CI attempt is pending: " + workflow,
			);
			assert.ok(
				Number.isSafeInteger(run.run_attempt) && run.run_attempt > 0,
				"Invalid CI attempt identity",
			);
			const started =
				typeof run.run_started_at === "string"
					? Date.parse(run.run_started_at)
					: NaN;
			const updated =
				typeof run.updated_at === "string" ? Date.parse(run.updated_at) : NaN;
			assert.ok(
				Number.isFinite(started) &&
					Number.isFinite(updated) &&
					updated >= started,
				"Invalid CI attempt timestamps",
			);
			starts.set(run, started);
		}
		const newest = Math.max(...starts.values());
		// Equal-resolution attempt starts are ambiguous unless every latest outcome is green.
		for (const run of matches.filter((r) => starts.get(r) === newest))
			assert.equal(
				run.conclusion,
				"success",
				"Newest exact-head CI attempt did not succeed: " + workflow,
			);
	}
	return { head, defaultBranch: site.defaultBranch };
}
export async function cleanupClosedPreview(
	site,
	cloudflareRequest,
	request = github,
) {
	const base = "repos/" + site.repository;
	const pr = await request("GET", base + "/pulls/" + site.pr);
	validateClosedPR(site, pr);
	const root =
		"/accounts/" + accountId(site) + "/workers/workers/" +
		site.workerId +
		"/previews";
	const listed = await cloudflareRequest({
		method: "GET",
		path: root,
		query: { per_page: 100 },
	});
	assert.equal(listed.success, true);
	assert.ok(Array.isArray(listed.result));
	assert.ok((listed.result_info?.total_count ?? listed.result.length) <= 100);
	const preview = listed.result.find((p) => p.name === site.preview);
	const gh = await request(
		"GET",
		base +
			"/deployments?environment=" +
			encodeURIComponent(previewEnvironment(site)) +
			"&per_page=100",
	);
	assert.ok(Array.isArray(gh) && gh.length < 100);
	const owned = [];
	for (const d of gh) {
		let payload = d.payload;
		if (typeof payload === "string") {
			try {
				payload = JSON.parse(payload);
			} catch {
				continue;
			}
		}
		if (payload?.owner !== OWNER) continue;
		const r = validateReceipt(site, payload);
		assert.ok(
			Number.isSafeInteger(d.id) && d.id > 0,
			"Invalid owned GitHub deployment identity",
		);
		assert.equal(
			d.creator?.login,
			"github-actions[bot]",
			"Cleanup receipt must come from trusted Actions",
		);
		assert.equal(d.environment, previewEnvironment(site));
		assert.equal(
			d.sha,
			r.sourceHead,
			"Recorded deployment source differs from its owned receipt",
		);
		owned.push({ deployment: d, receipt: r });
	}
	// Every other receipt-owned ID must also be absent, not renamed elsewhere.
	for (const { receipt: r } of owned)
		if (r.previewId !== preview?.id)
			assert.ok(
				!listed.result.some((p) => p.id === r.previewId),
				"Recorded Preview still exists under a different name",
			);
	let deleted = false;
	if (preview) {
		const ds = await cloudflareRequest({
			method: "GET",
			path: root + "/" + preview.id + "/deployments",
			query: { per_page: 100 },
		});
		assert.equal(ds.success, true);
		assert.ok((ds.result_info?.total_count ?? ds.result.length) <= 100);
		const command = validateCleanup(site, {
			pr,
			preview,
			deployments: ds.result,
			receipts: owned.map((o) => o.receipt),
		});
		const removed = await cloudflareRequest(command);
		assert.equal(removed.success, true, "Preview removal failed");
		deleted = true;
	}

	let reconciled = 0,
		alreadyInactive = 0;
	for (const { deployment: d, receipt: r } of owned) {
		const statuses = await request(
			"GET",
			base + "/deployments/" + d.id + "/statuses?per_page=100",
		);
		assert.ok(
			Array.isArray(statuses) && statuses.length < 100,
			"Missing or truncated lifecycle history",
		);
		for (const status of statuses)
			assert.ok(
				[
					"success",
					"failure",
					"error",
					"pending",
					"queued",
					"in_progress",
					"inactive",
				].includes(status.state),
				"Unexpected lifecycle status",
			);
		const latest = statuses[0];
		if (
			latest?.state === "inactive" &&
			latest.description === CLEANUP_MARKER &&
			latest.creator?.login === "github-actions[bot]" &&
			latest.environment_url === r.deploymentUrl
		) {
			alreadyInactive++;
			continue;
		}
		// Append only the trusted absence marker. Prior qualification/failure history is untouched.
		await request("POST", base + "/deployments/" + d.id + "/statuses", {
			state: "inactive",
			environment_url: r.deploymentUrl,
			description: CLEANUP_MARKER,
			auto_inactive: false,
		});
		reconciled++;
	}
	return {
		deleted,
		worker: site.worker,
		...(preview ? { previewId: preview.id } : {}),
		reconciled,
		alreadyInactive,
		reason: deleted
			? "Owned Preview removed and GitHub lifecycle reconciled"
			: "Provider absence verified; owned GitHub lifecycle reconciled",
		preserved: "Parent Worker, R2 buckets/data, routes and DNS are untouched",
	};
}
export const PRODUCTION_OWNER = "opf-sites-production-v1";
export function parseProductionOutput(site, text) {
	assert.ok(
		typeof text === "string" && Buffer.byteLength(text) <= 2 * 1024 * 1024,
		"Invalid or oversized Wrangler metadata",
	);
	const records = text
		.split(/\r?\n/)
		.filter(Boolean)
		.map((line) => JSON.parse(line));
	const deploys = records.filter((r) => r.type === "deploy");
	assert.equal(
		deploys.length,
		1,
		"Exactly one actual deployment result required",
	);
	const r = deploys[0];
	assert.equal(r.worker_name, site.worker);
	assert.equal(r.worker_tag, site.workerId);
	assert.ok(!r.wrangler_environment, "Named environment is not production");
	assert.match(r.version_id, UUID);
	return r.version_id;
}
export function productionReceipt(
	site,
	manifest,
	worker,
	active,
	version,
	expectedVersion,
) {
	assert.equal(manifest.mode, "production");
	assert.equal(worker.name, site.worker);
	assert.equal(worker.id, site.workerId);
	assert.match(manifest.head, SHA);
	assert.match(manifest.tree, SHA);
	assert.match(manifest.inventorySha256, DIGEST);
	assert.match(manifest.applicationBuildConfigHash, DIGEST);
	assert.match(active.id, UUID);
	assert.equal(active.versions.length, 1);
	assert.equal(
		active.versions[0].percentage,
		100,
		"Partial production rollout refused",
	);
	assert.equal(
		active.versions[0].version_id,
		expectedVersion,
		"Active version differs from this actual CLI deployment",
	);
	assert.equal(version.id, expectedVersion);
	assert.equal(
		version.annotations?.["workers/tag"],
		manifest.head,
		"Live version is not the exact successful default commit",
	);
	assert.equal(
		version.metadata?.has_preview,
		true,
		"Immutable version URL is not enabled",
	);
	const expectedSuffix = "-" + workerHost(site);
	assert.equal(worker.subdomain.preview_url_suffix, expectedSuffix);
	assert.equal(worker.subdomain.previews_enabled, true);
	assert.match(expectedVersion, UUID);
	const immutableUrl = boundUrl(
		site,
		"https://" + expectedVersion.slice(0, 8) + expectedSuffix,
		{ immutable: true },
	);
	const canonical = new URL(site.productionUrl);
	assert.equal(canonical.protocol, "https:");
	assert.equal(site.worker, "opf-gallery");
	assert.equal(canonical.hostname, "opf.gallery");
	return {
		owner: PRODUCTION_OWNER,
		pr: manifest.pr,
		repository: site.repository,
		worker: site.worker,
		workerId: site.workerId,
		sourceHead: manifest.head,
		sourceTree: manifest.tree,
		applicationBuildConfigHash: manifest.applicationBuildConfigHash,
		inventorySha256: manifest.inventorySha256,
		cfDeploymentId: active.id,
		cfVersionId: expectedVersion,
		productionUrl: canonical.origin,
		immutableUrl,
	};
}
export async function recordProductionDeployment(
	site,
	manifest,
	expectedVersion,
	cloudflareRequest,
	request = github,
	persistReceipt = () => {},
) {
	const root = "/accounts/" + accountId(site) + "/workers/";
	const worker = await cloudflareRequest({
		method: "GET",
		path: root + "workers/" + site.worker,
	});
	assert.equal(worker.success, true);
	const active = await cloudflareRequest({
		method: "GET",
		path: root + "scripts/" + site.worker + "/deployments",
		query: { per_page: 1 },
	});
	assert.equal(active.success, true);
	assert.equal(active.result.deployments.length, 1);
	const version = await cloudflareRequest({
		method: "GET",
		path: root + "scripts/" + site.worker + "/versions/" + expectedVersion,
	});
	assert.equal(version.success, true);
	const receipt = productionReceipt(
		site,
		manifest,
		worker.result,
		active.result.deployments[0],
		version.result,
		expectedVersion,
	);
	await persistReceipt(receipt);
	const base = "repos/" + site.repository;
	const current = await readDefaultTip(site, request);
	assert.equal(
		current.sha,
		manifest.head,
		"Default branch moved during upload",
	);
	const created = await request("POST", base + "/deployments", {
		ref: manifest.head,
		environment: "production",
		auto_merge: false,
		required_contexts: [],
		transient_environment: false,
		production_environment: true,
		description: "Exact default artifact uploaded; live qualification pending",
		payload: receipt,
	});
	assert.ok(Number.isSafeInteger(created.id) && created.id > 0);
	await request("POST", base + "/deployments/" + created.id + "/statuses", {
		state: "in_progress",
		environment_url: receipt.immutableUrl,
		description: "Actual Worker/version IDs bound; live checks pending",
		auto_inactive: false,
	});
	return { ...receipt, githubDeploymentId: created.id };
}
export function validateProductionReceipt(site, receipt) {
	siteForPR(site, receipt.pr);
	assert.equal(receipt.owner, PRODUCTION_OWNER);
	assert.equal(receipt.repository, site.repository);
	assert.equal(receipt.worker, site.worker);
	assert.equal(receipt.workerId, site.workerId);
	assert.match(receipt.sourceHead, SHA);
	assert.match(receipt.sourceTree, SHA);
	assert.match(receipt.inventorySha256, DIGEST);
	assert.match(receipt.applicationBuildConfigHash, DIGEST);
	assert.match(receipt.cfDeploymentId, UUID);
	assert.match(receipt.cfVersionId, UUID);
	const canonical = new URL(receipt.productionUrl);
	assert.equal(canonical.href, site.productionUrl + "/");
	const immutable = boundUrl(site, receipt.immutableUrl, { immutable: true });
	assert.equal(
		immutable,
		"https://" +
			receipt.cfVersionId.slice(0, 8) +
			"-" +
			workerHost(site),
	);
	return receipt;
}
export async function reportProductionQualification(
	site,
	receipt,
	result,
	request = github,
) {
	validateProductionReceipt(site, receipt);
	assert.ok(["success", "failure"].includes(result));
	assert.ok(
		Number.isSafeInteger(receipt.githubDeploymentId) &&
			receipt.githubDeploymentId > 0,
	);
	const base = "repos/" + site.repository;
	const recorded = await request(
		"GET",
		base + "/deployments/" + receipt.githubDeploymentId,
	);
	assert.equal(recorded.sha, receipt.sourceHead);
	assert.equal(recorded.environment, "production");
	const saved =
		typeof recorded.payload === "string"
			? JSON.parse(recorded.payload)
			: recorded.payload;
	const { githubDeploymentId, ...payload } = receipt;
	assert.deepEqual(saved, payload, "Production identity proof changed");
	return request(
		"POST",
		base + "/deployments/" + githubDeploymentId + "/statuses",
		{
			state: result,
			environment_url: receipt.immutableUrl,
			description:
				result === "success"
					? "Actual immutable and canonical deployment checks passed"
					: "Actual production qualification failed",
			auto_inactive: result === "success",
		},
	);
}
export const NATIVE_CHECK = "Native Preview";
export function nativeCheckMarker(site, head) {
	assert.match(head, SHA);
	return OWNER + ":" + site.pr + ":" + head;
}
export async function announcePreviewCheck(
	site,
	head,
	request = github,
	{ force = false, detailsUrl } = {},
) {
	assert.match(head, SHA);
	const base = "repos/" + site.repository;
	const result = await request(
		"GET",
		base + "/commits/" + head + "/check-runs?per_page=100",
	);
	assert.ok(Array.isArray(result.check_runs) && result.check_runs.length < 100);
	const marker = nativeCheckMarker(site, head);
	const previous = result.check_runs
		.filter(
			(r) =>
				r.name === NATIVE_CHECK &&
				r.external_id === marker &&
				r.app?.slug === "github-actions",
		)
		.sort((a, b) => b.id - a.id)[0];
	if (previous && ["queued", "in_progress"].includes(previous.status))
		return { id: previous.id, qualified: false, runs: result.check_runs };
	if (
		!force &&
		previous?.status === "completed" &&
		previous.conclusion === "success"
	)
		return { id: previous.id, qualified: true, runs: result.check_runs };
	const created = await request("POST", base + "/check-runs", {
		name: NATIVE_CHECK,
		head_sha: head,
		status: "queued",
		...(detailsUrl
			? { details_url: validateWorkflowRunUrl(site, detailsUrl) }
			: {}),
		external_id: marker,
		output: {
			title: "Native branch Preview qualification queued",
			summary:
				"Regular CI and Worker packaging must pass before the secret-free build and isolated upload.",
		},
	});
	assert.ok(Number.isSafeInteger(created.id) && created.id > 0);
	return { id: created.id, qualified: false, runs: result.check_runs };
}
export function validateNativeCheck(site, receipt, check) {
	assert.equal(check.id, receipt.githubCheckId);
	assert.equal(check.name, NATIVE_CHECK);
	assert.equal(check.head_sha, receipt.sourceHead);
	assert.equal(check.external_id, nativeCheckMarker(site, receipt.sourceHead));
	assert.equal(check.app?.slug, "github-actions");
	return check;
}

export async function failPreviewCheck(
	site,
	head,
	id,
	request = github,
	detailsUrl,
) {
	assert.match(head, SHA);
	assert.ok(Number.isSafeInteger(id) && id > 0);
	const base = "repos/" + site.repository;
	const check = await request("GET", base + "/check-runs/" + id);
	validateNativeCheck(site, { sourceHead: head, githubCheckId: id }, check);
	assert.notEqual(
		check.conclusion,
		"success",
		"A successful qualification cannot be overwritten by a failed duplicate",
	);
	return request("PATCH", base + "/check-runs/" + id, {
		status: "completed",
		conclusion: "failure",
		...(detailsUrl
			? { details_url: validateWorkflowRunUrl(site, detailsUrl) }
			: {}),
		output: {
			title: "Native Preview build or upload failed",
			summary:
				"No deployed qualification was accepted. See this trusted native-preview workflow run for the exact failed stage.",
		},
	});
}

export function validateWorkflowRunUrl(site, value) {
	const prefix = "https://github.com/" + site.repository + "/actions/runs/";
	assert.ok(typeof value === "string" && value.startsWith(prefix));
	assert.match(value.slice(prefix.length), /^[1-9][0-9]*$/);
	return value;
}
export function trustedWorkflowRunUrl(site, env = process.env) {
	assert.equal(env.GITHUB_REPOSITORY, site.repository);
	assert.equal(env.GITHUB_SERVER_URL, "https://github.com");
	return validateWorkflowRunUrl(
		site,
		env.GITHUB_SERVER_URL +
			"/" +
			site.repository +
			"/actions/runs/" +
			env.GITHUB_RUN_ID,
	);
}
export async function updatePreviewPrerequisites(
	site,
	head,
	id,
	state,
	detailsUrl,
	request = github,
) {
	assert.ok(["waiting", "ready", "blocked"].includes(state));
	validateWorkflowRunUrl(site, detailsUrl);
	const base = "repos/" + site.repository;
	const check = await request("GET", base + "/check-runs/" + id);
	validateNativeCheck(site, { sourceHead: head, githubCheckId: id }, check);
	if (check.status === "completed" && check.conclusion === "success")
		return { qualified: true };
	await request("PATCH", base + "/check-runs/" + id, {
		status:
			state === "blocked"
				? "completed"
				: state === "ready"
					? "in_progress"
					: "queued",
		...(state === "blocked" ? { conclusion: "failure" } : {}),
		details_url: detailsUrl,
		output: {
			title:
				state === "waiting"
					? "Waiting for ordinary CI"
					: state === "ready"
						? "Native Preview build eligible"
						: "Native Preview prerequisites failed",
			summary:
				state === "waiting"
					? "Ordinary CI has not completed; no build or upload has been authorized. Existing workflow completion events will recheck this exact head."
					: state === "ready"
						? "All selected ordinary checks are green. Actual native packaging and deployed qualification are still required."
						: "Ordinary CI failed or its mandatory check is missing after completion. No build, upload or deployed qualification was accepted.",
		},
	});
	return { qualified: false };
}
