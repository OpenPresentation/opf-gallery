import { accountId, workerHost } from "./cf-host.mjs";
import fs from "node:fs";
import { isDeepStrictEqual } from "node:util";
const ID = /^[a-f0-9]{32}$/;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const object = (value) =>
	value !== null && typeof value === "object" && !Array.isArray(value);
function requireValue(ok, code) {
	if (!ok)
		throw new Error(
			"Native Preview metadata refused: " +
				code +
				". Raw output and binding values are withheld.",
		);
}
// Backoff between the attempts of one provider metadata GET: four attempts, about 15 seconds of waiting at most.
const METADATA_RETRY_MS = [1000, 3000, 10000];
function equal(actual, expected, code) {
	requireValue(isDeepStrictEqual(actual, expected), code);
}
export function previewUrls(site, preview, deployment, deploymentId) {
	requireValue(
		typeof deploymentId === "string" && UUID.test(deploymentId),
		"deployment-id",
	);
	const suffix = "-" + workerHost(site);
	const expected = [
		"https://pr-" + site.pr + suffix,
		"https://" + deploymentId.slice(0, 8) + suffix,
	];
	for (const [urls, origin] of [
		[preview, expected[0]],
		[deployment, expected[1]],
	]) {
		requireValue(
			Array.isArray(urls) && urls.length === 1 && urls[0] === origin,
			"exact-unique-worker-url",
		);
	}
	return { previewUrl: expected[0], deploymentUrl: expected[1] };
}
export function parsePreviewOutput(site, text, expectedArgs) {
	requireValue(
		typeof text === "string" &&
			Buffer.byteLength(text) <= 65536 &&
			text.endsWith("\n"),
		"output-size-or-termination",
	);
	const lines = text.split(/\r?\n/);
	lines.pop();
	requireValue(lines.length === 2, "session-then-preview-required");
	const records = lines.map((line) => {
		let value;
		try {
			value = JSON.parse(line);
		} catch {
			requireValue(false, "output-json");
		}
		requireValue(object(value), "output-object");
		equal(line, JSON.stringify(value), "canonical-output-record");
		return value;
	});
	const [session, record] = records;
	equal(
		Object.keys(session)
			.filter((key) => key !== "log_file_path")
			.sort(),
		[
			"type",
			"version",
			"wrangler_version",
			"command_line_args",
			"timestamp",
		].sort(),
		"session-fields",
	);
	equal(session.type, "wrangler-session", "session-type");
	equal(session.version, 1, "session-version");
	equal(session.wrangler_version, site.wranglerVersion, "session-wrangler");
	requireValue(
		Array.isArray(session.command_line_args) &&
			session.command_line_args.length > 0 &&
			session.command_line_args.length <= 64 &&
			session.command_line_args.every(
				(arg) => typeof arg === "string" && arg.length <= 4096,
			) &&
			session.command_line_args[0] === "preview",
		"session-command",
	);
	if (expectedArgs !== undefined)
		equal(session.command_line_args, expectedArgs, "session-invocation");
	requireValue(
		session.log_file_path === undefined ||
			(typeof session.log_file_path === "string" &&
				session.log_file_path.length <= 4096),
		"session-log-path",
	);
	requireValue(
		typeof session.timestamp === "string" &&
			/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(session.timestamp) &&
			Number.isFinite(Date.parse(session.timestamp)) &&
			new Date(session.timestamp).toISOString() === session.timestamp,
		"session-timestamp",
	);
	equal(
		Object.keys(record).sort(),
		[
			"type",
			"version",
			"worker_name",
			"preview_id",
			"preview_name",
			"preview_slug",
			"preview_urls",
			"deployment_id",
			"deployment_urls",
			"timestamp",
		].sort(),
		"output-fields",
	);
	equal(record.type, "preview", "output-type");
	equal(record.version, 1, "output-version");
	equal(record.worker_name, site.worker, "output-worker");
	equal(record.preview_name, "pr-" + site.pr, "output-name");
	equal(record.preview_slug, "pr-" + site.pr, "output-slug");
	requireValue(
		typeof record.preview_id === "string" && ID.test(record.preview_id),
		"output-preview-id",
	);
	requireValue(
		typeof record.timestamp === "string" &&
			/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(record.timestamp) &&
			Number.isFinite(Date.parse(record.timestamp)) &&
			new Date(record.timestamp).toISOString() === record.timestamp,
		"output-timestamp",
	);
	previewUrls(
		site,
		record.preview_urls,
		record.deployment_urls,
		record.deployment_id,
	);
	return record;
}
export function readPreviewOutput(site, file, expectedArgs) {
	const stat = fs.lstatSync(file);
	requireValue(
		stat.isFile() &&
			!stat.isSymbolicLink() &&
			stat.nlink === 1 &&
			stat.size <= 65536,
		"owned-output-file",
	);
	return parsePreviewOutput(site, fs.readFileSync(file, "utf8"), expectedArgs);
}
export async function previewMetadata(
	site,
	output,
	request = fetch,
	environment = process.env,
	sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
) {
	requireValue(
		typeof environment.CLOUDFLARE_API_TOKEN === "string" &&
			environment.CLOUDFLARE_API_TOKEN.length > 0,
		"metadata-credential",
	);
	requireValue(
		environment.CLOUDFLARE_ACCOUNT_ID === accountId(site),
		"metadata-account",
	);
	requireValue(
		ID.test(site.workerId) &&
			ID.test(output.preview_id) &&
			UUID.test(output.deployment_id),
		"metadata-path",
	);
	const base =
		"https://api.cloudflare.com/client/v4/accounts/" +
		accountId(site) +
		"/workers/workers/" +
		site.workerId +
		"/previews/" +
		output.preview_id;
	const results = await Promise.all(
		[base, base + "/deployments/" + output.deployment_id].map(async (url) => {
			// The two GETs follow `wrangler preview` at once and can race the API seeing the new Preview, so a 404, a 5xx or a
			// network failure (no response, timeout, a body cut off; a redirect, never followed, fails the same way) is retried a
			// bounded number of times. Every other status, an oversized body and anything that is not the accepted JSON envelope is
			// refused on the first answer. The error names the failure; no response body or credential is ever included.
			let text;
			for (let attempt = 0; text === undefined; attempt++) {
				let failure, retryable;
				try {
					const response = await request(url, {
						method: "GET",
						redirect: "error",
						signal: AbortSignal.timeout(20000),
						headers: {
							Authorization: "Bearer " + environment.CLOUDFLARE_API_TOKEN,
						},
					});
					if (response.ok) text = await response.text();
					else {
						const status = Number.isSafeInteger(response.status)
							? response.status
							: 0;
						failure = "metadata-http-" + status;
						retryable = status === 404 || (status >= 500 && status <= 599);
					}
				} catch {
					failure = "metadata-network";
					retryable = true;
				}
				if (failure === undefined) break;
				requireValue(
					retryable && attempt < METADATA_RETRY_MS.length,
					failure + " after " + (attempt + 1) + " attempts",
				);
				await sleep(METADATA_RETRY_MS[attempt]);
			}
			requireValue(Buffer.byteLength(text) <= 1048576, "metadata-size");
			let body;
			try {
				body = JSON.parse(text);
			} catch {
				requireValue(false, "metadata-json");
			}
			requireValue(
				body?.success === true &&
					object(body.result) &&
					(body.errors === undefined ||
						(Array.isArray(body.errors) && body.errors.length === 0)),
				"metadata-envelope",
			);
			return body.result;
		}),
	);
	return { preview: results[0], deployment: results[1] };
}
export function validatePreviewMetadata(
	site,
	manifest,
	output,
	result,
	config,
) {
	requireValue(
		object(result) && object(result.preview) && object(result.deployment),
		"provider-result",
	);
	const { preview, deployment } = result;
	equal(preview.id, output.preview_id, "provider-preview-id");
	equal(preview.name, output.preview_name, "provider-name");
	equal(preview.slug, output.preview_slug, "provider-slug");
	equal(deployment.id, output.deployment_id, "provider-deployment-id");
	previewUrls(site, preview.urls, deployment.urls, deployment.id);
	equal(preview.urls, output.preview_urls, "provider-preview-urls");
	equal(deployment.urls, output.deployment_urls, "provider-deployment-urls");
	equal(
		deployment.annotations?.["workers/tag"],
		manifest.head,
		"provider-source-tag",
	);
	equal(
		deployment.annotations?.["workers/message"],
		"Reviewed " + site.repository + "#" + site.pr + " " + manifest.head,
		"provider-source-message",
	);
	// workers/commit_sha records the trusted upload checkout, not the separately built PR.
	equal(deployment.main_module, "worker.js", "provider-entry");
	equal(
		deployment.compatibility_date,
		config.compatibility_date,
		"provider-date",
	);
	equal(
		deployment.compatibility_flags,
		config.compatibility_flags,
		"provider-flags",
	);
	const expected = { ASSETS: { type: "assets" } };
	for (const rate of config.previews.ratelimits ?? [])
		expected[rate.name] = {
			type: "ratelimit",
			namespace_id: rate.namespace_id,
			simple: rate.simple,
		};
	for (const bucket of config.previews.r2_buckets ?? [])
		expected[bucket.binding] = {
			type: "r2_bucket",
			bucket_name: bucket.bucket_name,
		};
	for (const [name, text] of Object.entries(config.previews.vars ?? {}))
		expected[name] = { type: "plain_text", text };
	requireValue(object(deployment.env), "provider-env");
	equal(
		Object.keys(deployment.env).sort(),
		Object.keys(expected).sort(),
		"provider-binding-names",
	);
	for (const [name, policy] of Object.entries(expected)) {
		const actual = deployment.env[name];
		requireValue(object(actual), "provider-binding-object");
		if (policy.type === "secret_text") {
			equal(actual.type, policy.type, "provider-secret-type");
			requireValue(
				Object.keys(actual).every((key) => key === "type" || key === "text"),
				"provider-secret-fields",
			);
		} else {
			const normalized = { ...actual };
			if (normalized.jurisdiction === undefined) delete normalized.jurisdiction;
			equal(normalized, policy, "provider-binding-policy");
		}
	}
	if (deployment.bindings !== undefined) {
		requireValue(
			Array.isArray(deployment.bindings) &&
				deployment.bindings.every(
					(binding) =>
						object(binding) &&
						typeof binding.name === "string" &&
						typeof binding.type === "string",
				),
			"provider-binding-array",
		);
		equal(
			deployment.bindings
				.map((binding) => ({ name: binding.name, type: binding.type }))
				.sort((a, b) => a.name.localeCompare(b.name)),
			Object.entries(expected)
				.map(([name, policy]) => ({ name, type: policy.type }))
				.sort((a, b) => a.name.localeCompare(b.name)),
			"provider-binding-representations",
		);
		for (const binding of deployment.bindings) {
			const { name, ...value } = binding;
			equal(value, deployment.env[name], "provider-binding-values");
		}
	}
	requireValue(
		object(deployment.assets) && object(deployment.assets.config),
		"provider-assets",
	);
	equal(
		deployment.assets.config,
		{
			html_handling: config.assets.html_handling ?? "auto-trailing-slash",
			not_found_handling: config.assets.not_found_handling ?? "none",
			run_worker_first: config.assets.run_worker_first ?? false,
			base_path: config.assets.base_path ?? "/",
		},
		"provider-asset-policy",
	);
	return result;
}
