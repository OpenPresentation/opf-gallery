import assert from "node:assert/strict";
import { test } from "node:test";
import { EXPECTED_ROBOTS, INDEXABLE_PATHS, checkIndexable } from "./cf-production-indexable.mjs";

const BASE = "https://opf.gallery";
const HTML = '<!doctype html><html><head><meta charset="utf-8"><title>x</title></head><body></body></html>';

// A fake fetch serving the live site as it is today; `change` alters one response.
function site(change = () => {}) {
	return async (url, init) => {
		assert.equal(init?.redirect, "manual", "redirects must not be followed");
		const path = new URL(url).pathname;
		const r = {
			status: 200,
			headers: { "content-type": path === "/robots.txt" ? "text/plain" : "text/html; charset=utf-8" },
			body: path === "/robots.txt" ? EXPECTED_ROBOTS : HTML,
		};
		change(path, r);
		return new Response(r.body, { status: r.status, headers: r.headers });
	};
}

test("the live site as it is today passes", async () => {
	assert.deepEqual(INDEXABLE_PATHS, ["/", "/layouts/cover", "/robots.txt"]);
	assert.equal(EXPECTED_ROBOTS, "User-Agent: *\nAllow: /\n\nSitemap: https://opf.gallery/sitemap.xml\n");
	assert.deepEqual(await checkIndexable(BASE, site()), []);
});

test("any noindex or none in X-Robots-Tag on any probed path fails", async () => {
	for (const path of INDEXABLE_PATHS)
		for (const value of ["noindex", "NoIndex", "none", "googlebot: noindex", "nofollow, noindex", "noarchive,noindex"]) {
			const problems = await checkIndexable(BASE, site((p, r) => p === path && (r.headers["x-robots-tag"] = value)));
			assert.equal(problems.length, 1, path + " " + value);
			assert.match(problems[0], /X-Robots-Tag/);
		}
	assert.deepEqual(await checkIndexable(BASE, site((p, r) => (r.headers["x-robots-tag"] = "nosnippet"))), []);
});

test("a robots meta noindex on a page fails", async () => {
	for (const meta of ['<meta name="robots" content="noindex">', "<meta content='noindex,follow' name='ROBOTS'>", '<meta name="googlebot" content="none">'])
		assert.equal((await checkIndexable(BASE, site((p, r) => p === "/" && (r.body = HTML.replace("<title>", meta + "<title>"))))).length, 1, meta);
});

test("robots.txt must allow crawling and name the sitemap exactly as live does", async () => {
	for (const body of [
		"User-Agent: *\nDisallow: /\n\nSitemap: https://opf.gallery/sitemap.xml\n",
		"User-Agent: *\nAllow: /\n",
		"User-Agent: *\nAllow: /\n\nSitemap: https://opf-gallery.example-team.workers.dev/sitemap.xml\n",
		"",
	])
		assert.ok((await checkIndexable(BASE, site((p, r) => p === "/robots.txt" && (r.body = body)))).length >= 1, JSON.stringify(body));
	assert.deepEqual(await checkIndexable(BASE, site((p, r) => p === "/robots.txt" && (r.body = EXPECTED_ROBOTS.replaceAll("\n", "\r\n")))), []);
});

test("a non-200 answer, a redirect or a fetch error fails", async () => {
	assert.equal((await checkIndexable(BASE, site((p, r) => p === "/layouts/cover" && (r.status = 404)))).length, 1);
	assert.equal((await checkIndexable(BASE, site((p, r) => p === "/" && Object.assign(r, { status: 308, body: "", headers: { location: "/x" } })))).length, 1);
	assert.equal((await checkIndexable(BASE, async () => { throw new Error("offline"); })).length, INDEXABLE_PATHS.length);
});

test("only the canonical production host can be checked", async () => {
	for (const base of ["https://01234567-opf-gallery.example-team.workers.dev", "http://opf.gallery", "https://www.opf.gallery", "https://opf.gallery/layouts"])
		await assert.rejects(checkIndexable(base, site()), /canonical/, base);
});
