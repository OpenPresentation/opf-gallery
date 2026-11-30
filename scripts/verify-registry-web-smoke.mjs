import { SITE_URL } from "../lib/gallery-site.mjs";
import { assertOpfMarkup } from './assert-opf-markup.mjs';
/**
 * GETs one public detail page per registry-backed dimension (+ SEO alias routes)
 * and checks HTML still embeds the full OPF shell (DAT-2258 deploy smoke).
 *
 *   GALLERY_BASE=https://opf.gallery node scripts/verify-registry-web-smoke.mjs
 */

const base = (process.env.GALLERY_BASE ?? SITE_URL).replace(/\/$/, "");

// Canonical pages must answer 200 themselves: a redirect means the sample is a renamed slug and the check
// would no longer look at the page it names. The SEO aliases are redirects by design and are followed.
const paths = [
  { path: `/themes/minimal` },
  { path: `/layouts/cover` },
  { path: `/colors/corporate-trust` },
  { path: `/color-schemes/corporate-trust`, alias: true },
  { path: `/font-schemes/consolas` },
  { path: `/typography/consolas`, alias: true },
  { path: `/backgrounds/solid-color` },
  { path: `/narratives/problem-solution` },
  { path: `/charts/column` },
];

for (const { path, alias } of paths) {
  const url = `${base}${path}`;
  const res = await fetch(url, { redirect: alias ? "follow" : "manual" });

  if (!res.ok) {
    const moved = res.status >= 300 && res.status < 400 ? ` (redirects to ${res.headers.get("location")}; sample the current URL)` : "";
    console.error(`GET ${url} failed: HTTP ${res.status}${moved}`);
    process.exit(1);
  }

  const html = await res.text();

  try {
    assertOpfMarkup(html, url);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

console.log(`OK — ${paths.length} registry-dimension gallery URLs at ${base} returned 200 with schema-valid OPF.`);
