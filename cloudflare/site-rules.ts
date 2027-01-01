// The site's redirects and header rules: the ones next.config.ts declared (from the same lib/ functions), plus the
// redirects that Next.js pages and route handlers performed (the /color-schemes, /typography and /social-platforms
// aliases and the renamed /api endpoints). cloudflare/worker.ts applies them; tests/worker-routing.test.ts pins them.
import { chartRedirects } from "../lib/chart-redirects";
import { graphicRedirects } from "../lib/graphic-redirects";
import { layoutRedirects } from "../lib/layout-redirects";
import { shapeRedirects } from "../lib/shape-redirects";
import { opfCatalogHeaders, opfCatalogRedirects } from "../lib/opf-catalog-routes";
import { indexRedirects, type HeaderRule, type RedirectRule } from "./next-rules";

const WEEK = "public, max-age=604800, stale-while-revalidate=86400";

/** next.config.ts `redirects()`. */
export const configRedirects: RedirectRule[] = [
  // Keep relative editor assets under /opf-editor/ after slash normalization.
  { source: "/opf-editor", destination: "/opf-editor/index.html", permanent: true },
  // FF-22: chart pages outside the native chart-type set point at their replacement.
  ...chartRedirects(),
  // FA-16: layout pages removed with the deprecated aliases point at their replacement.
  ...layoutRedirects(),
  // OPF 0.40 gives 28 shapes a readable name; the pages of the earlier names point at them.
  ...shapeRedirects(),
  // The first drawings point at the ones that replaced them.
  ...graphicRedirects(),
  ...opfCatalogRedirects(),
  // The field reference has one home, with the format itself. /api/opf-spec.json stays.
  { source: "/spec", destination: "https://www.openpresentation.org/spec/objects", permanent: true },
];

/**
 * Redirects the Next.js pages performed: `redirect()` (307) in app/color-schemes and app/typography, `permanentRedirect()`
 * (308) in app/social-platforms. Every slug redirected (the pages rendered unknown slugs on demand), and a page redirect
 * did not carry the query string.
 */
export const pageRedirects: RedirectRule[] = [
  { source: "/color-schemes", destination: "/colors", permanent: false },
  { source: "/color-schemes/:slug", destination: "/colors/:slug", permanent: false },
  { source: "/typography", destination: "/font-schemes", permanent: false },
  { source: "/typography/:slug", destination: "/font-schemes/:slug", permanent: false },
  { source: "/social-platforms", destination: "/socials", permanent: true },
  { source: "/social-platforms/:slug", destination: "/socials/:slug", permanent: true },
];

/** The renamed JSON endpoints app/api/[dimension]/route.ts answered with a 308 and these headers and body. */
export const apiRedirects: Record<string, string> = {
  "/api/colors.json": "/api/color-schemes.json",
  "/api/typography.json": "/api/font-schemes.json",
  "/api/social-platforms.json": "/api/socials.json",
};

export function apiRedirect(pathname: string): Response | undefined {
  const target = apiRedirects[pathname];
  if (!target) return undefined;
  return new Response(`Redirecting to ${target}\n`, {
    status: 308,
    headers: {
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Type": "text/plain; charset=utf-8",
      Location: target,
    },
  });
}

/** next.config.ts `headers()`. The /opf-editor rules are also in _headers, for the files the platform serves directly. */
export const configHeaders: HeaderRule[] = [
  { source: "/opf-editor/script-fonts/:path(.*)", headers: [{ key: "Cache-Control", value: WEEK }] },
  { source: "/opf-editor/fonts/:path(.*)", headers: [{ key: "Cache-Control", value: WEEK }] },
  { source: "/opf-editor/harfbuzz-subset.wasm", headers: [{ key: "Cache-Control", value: WEEK }] },
  { source: "/opf-editor/harfbuzz.wasm", headers: [{ key: "Cache-Control", value: WEEK }] },
  ...opfCatalogHeaders(),
];

export const configRedirectIndex = indexRedirects(configRedirects);
export const pageRedirectIndex = indexRedirects(pageRedirects);
