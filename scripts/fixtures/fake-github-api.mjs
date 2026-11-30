// Test preload (node --import) for the CLI tests of cf-native-preview.mjs: answers the read-only GitHub Git API
// requests the trusted verifier makes (a commit and its root tree) from the local fixture repository named by
// CF_FAKE_GITHUB_REPO, and refuses every other request. Tests only; the workflows never load it.
import { execFileSync } from "node:child_process";

const repo = process.env.CF_FAKE_GITHUB_REPO;
const git = (args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" });
globalThis.fetch = async (input) => {
	const url = new URL(String(input));
	const match = /^\/repos\/([^/]+\/[^/]+)\/git\/(commits|trees)\/([a-f0-9]{40})$/.exec(url.pathname);
	if (url.origin !== "https://api.github.com" || !match) throw new Error("Unexpected network request: " + url);
	const [, , kind, sha] = match;
	let body;
	try {
		if (kind === "commits") {
			git(["cat-file", "-e", sha + "^{commit}"]);
			body = { sha, tree: { sha: git(["rev-parse", sha + "^{tree}"]).trim() } };
		} else {
			git(["cat-file", "-e", sha + "^{tree}"]);
			const tree = git(["ls-tree", "-z", sha])
				.split("\0")
				.filter(Boolean)
				.map((line) => {
					const [meta, path] = line.split("\t");
					const [mode, type, object] = meta.split(" ");
					return { path, mode, type, sha: object };
				});
			body = { sha, truncated: false, tree };
		}
	} catch {
		return new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
	}
	return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
};
