// Test fixtures for the build layouts of cf-native-preview.mjs: a committed source checkout with a fixed Git identity
// (so its head and tree SHAs are the same on every machine) plus the build output the trusted stages read.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

// Everything that feeds the fixture commit's SHA is pinned, so it is the same on every machine and Git version:
// - Git runs with no user or system configuration (no signing, templates, hooks, filters or line-ending conversion)
//   and with none of the caller's GIT_* variables;
// - blobs are written from exact LF bytes with `hash-object --stdin` (no path, so no filters), the tree with `mktree`
//   and explicit 100644 modes, the commit with `commit-tree` and a fixed identity, raw UTC date and message, so the
//   working directory, umask, file system and time zone never reach the objects;
// - the repository uses the SHA-1 object format and the branch main.
const IDENTITY = {
	GIT_AUTHOR_NAME: "Preview Tests",
	GIT_AUTHOR_EMAIL: "preview@example.invalid",
	GIT_AUTHOR_DATE: "978307200 +0000",
	GIT_COMMITTER_NAME: "Preview Tests",
	GIT_COMMITTER_EMAIL: "preview@example.invalid",
	GIT_COMMITTER_DATE: "978307200 +0000",
};
function isolatedGit(dir) {
	const emptyConfig = path.join(dir, ".git-fixture-empty-config");
	fs.writeFileSync(emptyConfig, "");
	const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
	Object.assign(env, IDENTITY, { GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: emptyConfig, TZ: "UTC" });
	return (args, input) =>
		execFileSync("git", args, { cwd: dir, input, encoding: "utf8", env, stdio: ["pipe", "pipe", "pipe"] }).trim();
}

// The committed files of each layout. `configs` lists the root build config files to commit (none, one or both).
export function makeLayoutRepo(dir, { configs }) {
	fs.mkdirSync(dir, { recursive: true });
	const files = {
		"package.json": JSON.stringify({ dependencies: { "@openpresentation/opf": "0.34.2", "@openpresentation/gallery": "0.34.2" } }) + "\n",
		"wrangler.jsonc": '{ "name": "example-gallery" }\n',
	};
	for (const config of configs) files[config] = "export default {};\n";
	const git = isolatedGit(dir);
	git(["init", "-q", "--object-format=sha1", "--initial-branch=main"]);
	const entries = Object.entries(files).map(([file, text]) => {
		// The working copy the build stages read holds the same bytes as the committed blob.
		fs.writeFileSync(path.join(dir, file), Buffer.from(text, "utf8"));
		return "100644 blob " + git(["hash-object", "-w", "--stdin"], Buffer.from(text, "utf8")) + "\t" + file;
	});
	const tree = git(["mktree"], entries.join("\n") + "\n");
	const head = git(["commit-tree", tree], "fixture\n");
	git(["update-ref", "refs/heads/main", head]);
	git(["read-tree", head]);
	fs.rmSync(path.join(dir, ".git-fixture-empty-config"));
	return { head, tree };
}

// What `wrangler deploy --dry-run --outdir .cf-preview-bundle` and the site build leave behind (untracked).
export function writeBuildOutput(dir, layout) {
	const write = (file, text) => {
		fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
		fs.writeFileSync(path.join(dir, file), text);
	};
	write(".cf-preview-bundle/worker.js", 'export default {fetch(){return new Response("sealed")}}\n');
	write(".cf-preview-bundle/README.md", "Wrangler dry-run note\n");
	if (layout === "astro") {
		write("dist/client/index.html", "<p>astro</p>\n");
		write("dist/client/_astro/a.js", "export{}\n");
	} else write(".open-next/assets/index.html", "<p>next</p>\n");
}

export function previewPlan(site, head) {
	return {
		schema: 1,
		repository: site.repository,
		pr: 18,
		head,
		worker: site.worker,
		preview: "pr-18",
		account: site.accountId,
	};
}

// Replaces absolute fixture paths with stable placeholders so outputs can be compared across machines.
export function portable(value, roots) {
	let text = JSON.stringify(value);
	for (const [name, root] of Object.entries(roots))
		text = text.split(JSON.stringify(path.resolve(root)).slice(1, -1)).join("<" + name + ">");
	// Windows separators after a placeholder (a JSON-escaped backslash) read as "/".
	return JSON.parse(text.replace(/\\\\/g, "/"));
}

// A small but real Worker source for each layout (untracked, as a build leaves it): an ES module entry that imports a
// chunk and a WebAssembly module, plus static assets. The trusted stages bundle it with the real Wrangler.
const WASM = Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]); // the smallest valid module
export function writeRealSource(dir, layout) {
	const write = (file, data) => {
		fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
		fs.writeFileSync(path.join(dir, file), data);
	};
	const entry = layout === "astro" ? "dist/server/entry.mjs" : "cloudflare/worker.mjs";
	const base = path.dirname(entry);
	write(`${base}/chunk.mjs`, 'export const greeting = "sealed";\n');
	write(`${base}/tiny.wasm`, WASM);
	write(
		entry,
		'import { greeting } from "./chunk.mjs";\nimport tiny from "./tiny.wasm";\n' +
			"export default { async fetch(request, env) { return new Response(greeting + (tiny instanceof WebAssembly.Module)); } };\n",
	);
	const assets = layout === "astro" ? "dist/client" : ".open-next/assets";
	write(`${assets}/index.html`, "<p>assets</p>\n");
	write(`${assets}/${layout === "astro" ? "_astro/a.js" : "_next/static/a.js"}`, "export{}\n");
}
