// Production stays indexable: after every production upload, the trusted qualify job of cloudflare-deploy.yml checks the
// canonical host (https://opf.gallery) for what would take the site out of search engines:
//   - an X-Robots-Tag with noindex or none on the home page, a catalog page or /robots.txt;
//   - a robots meta (or googlebot meta) with noindex or none on the two pages;
//   - a /robots.txt other than the one live serves (crawling allowed, the canonical sitemap named).
// Cloudflare adds `X-Robots-Tag: noindex` to every *.workers.dev Preview and version URL by itself (not to custom
// domains), so only the canonical host can be checked: a Preview always carries the header.
//
//   node scripts/cf-production-indexable.mjs https://opf.gallery
//
// No dependencies (it runs from the trusted checkout before anything is installed). Exits 1 with every problem listed.
import { fileURLToPath } from "node:url";
import path from "node:path";

export const CANONICAL_ORIGIN = "https://opf.gallery";
/** The home page, a catalog page and robots.txt. */
export const INDEXABLE_PATHS = ["/", "/layouts/cover", "/robots.txt"];
/** /robots.txt exactly as live (the Next.js build) served it on 2026-11-21. */
export const EXPECTED_ROBOTS = `User-Agent: *\nAllow: /\n\nSitemap: ${CANONICAL_ORIGIN}/sitemap.xml\n`;

const BLOCKING = /(?:^|[\s,:])(?:noindex|none)(?:$|[\s,])/i;

function robotsMetas(html) {
	const head = html.split(/<\/head>/i)[0];
	const out = [];
	for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
		const name = /\bname\s*=\s*["']?([^"'\s>]+)/i.exec(tag)?.[1]?.toLowerCase();
		const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
		if (name === "robots" || name === "googlebot") out.push(`${name}=${content?.[1] ?? content?.[2] ?? content?.[3] ?? ""}`);
	}
	return out;
}

/** Every problem found on `base` (an empty list when production is indexable). */
export async function checkIndexable(base, request = fetch) {
	const origin = new URL(base);
	if (origin.href.replace(/\/$/, "") !== CANONICAL_ORIGIN)
		throw new Error(`Only the canonical production host ${CANONICAL_ORIGIN} can be checked (got ${base}); workers.dev hosts always carry X-Robots-Tag: noindex.`);
	const problems = [];
	for (const pathname of INDEXABLE_PATHS) {
		const url = CANONICAL_ORIGIN + pathname;
		let response;
		try {
			response = await request(url, { redirect: "manual", headers: { "User-Agent": "opf-gallery-production-indexable" } });
		} catch (error) {
			problems.push(`${url}: request failed (${error.message})`);
			continue;
		}
		if (response.status !== 200) {
			problems.push(`${url}: status ${response.status}, expected 200`);
			continue;
		}
		const robotsTag = response.headers.get("x-robots-tag");
		if (robotsTag !== null && BLOCKING.test(robotsTag)) problems.push(`${url}: X-Robots-Tag: ${robotsTag}`);
		const body = await response.text();
		if (pathname === "/robots.txt") {
			const text = body.replaceAll("\r\n", "\n");
			if (text !== EXPECTED_ROBOTS) problems.push(`${url}: robots.txt differs from live:\n${JSON.stringify(text)}\nexpected\n${JSON.stringify(EXPECTED_ROBOTS)}`);
		} else {
			for (const meta of robotsMetas(body)) if (BLOCKING.test(meta.split("=")[1])) problems.push(`${url}: <meta ${meta}>`);
		}
	}
	return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const base = process.argv[2] ?? CANONICAL_ORIGIN;
	const problems = await checkIndexable(base);
	if (problems.length) {
		console.error("Production is not indexable:\n- " + problems.join("\n- "));
		process.exit(1);
	}
	console.log(`Production indexable: ${INDEXABLE_PATHS.map((p) => CANONICAL_ORIGIN + p).join(", ")} carry no noindex, and robots.txt is live's.`);
}
