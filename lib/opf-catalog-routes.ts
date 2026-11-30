// Routing for the published OPF default catalog (see docs/opf-catalog.md).
//
// The catalog itself is static: scripts/sync-package-catalog.mjs writes
// public/<kind>/index.json and public/<kind>/<id>.json, as static assets. This module adds content negotiation on the spec
// URLs and a browser landing for the one kind whose HTML page lives under another route:
//
//   GET /<kind>            Accept: application/json  -> /<kind>/index.json
//   GET /<kind>/<id>       Accept: application/json  -> /<kind>/<id>.json
//   GET /chart-types[/id]  (browser)                 -> /charts[/id]
//

import { OPF_CATALOG_KINDS, SITE_URL } from "./opf-catalog.mjs";

/** Regex for Next.js `has`/`missing` header matching (matched against the whole header value). */
export const JSON_ACCEPT_PATTERN = ".*application/json.*";
export const CATALOG_ID_PATTERN = "[a-z0-9][a-z0-9-]*";
export const CATALOG_KIND_PATTERN = OPF_CATALOG_KINDS.map((entry) => entry.kind).join("|");

const acceptsJson = [{ type: "header" as const, key: "accept", value: JSON_ACCEPT_PATTERN }];

/** The cache policy of the catalog JSON, as files (/<kind>/<id>.json) and as negotiated (/<kind>/<id>, Accept: JSON). */
export const OPF_CATALOG_CACHE_CONTROL = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

export const OPF_CATALOG_CORS_HEADERS = [
  { key: "Access-Control-Allow-Origin", value: "*" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

export function opfCatalogRewrites() {
  return [
    {
      source: `/:kind(${CATALOG_KIND_PATTERN})`,
      has: acceptsJson,
      destination: "/:kind/index.json",
    },
    {
      source: `/:kind(${CATALOG_KIND_PATTERN})/:id(${CATALOG_ID_PATTERN})`,
      has: acceptsJson,
      destination: "/:kind/:id.json",
    },
  ];
}

/**
 * Plural audience ids that OPF core removed before v1 (FA-03), mapped to the singular page that replaces them. The
 * catalog has no record for them and the gallery publishes no page: a browser request for an old plural URL lands on
 * the singular page (the JSON catalog answers 404, as for any unknown id).
 */
export const retiredAudienceRedirects: Readonly<Record<string, string>> = {
  executives: "executive",
  investors: "investor",
  customers: "customer",
  "sales-team": "sales",
  "marketing-team": "marketing",
  regulators: "regulatory",
};

/**
 * Theme ids that gallery 4.0.0 removed (RR-96): dark is a `design.variant` of every theme, no longer a theme. The catalog
 * has no record for them and the gallery publishes no page: a browser request for the old URL lands on the themes index,
 * which explains variants (the JSON catalog answers 404, as for any unknown id).
 */
export const retiredThemeRedirects: Readonly<Record<string, string>> = {
  dark: "/themes",
};

/**
 * Font scheme ids that OPF 0.35.0 spelled right, mapped to the id that replaces them. OPF keeps no alias, so the catalog
 * has no record for the old ids and the gallery publishes no page: a browser request for an old URL lands on the page of
 * the corrected id (the JSON catalog answers 404, as for any unknown id).
 */
export const renamedFontSchemeRedirects: Readonly<Record<string, string>> = {
  "noto-naksh-arabic": "noto-naskh-arabic",
  "noto-sans-devangari": "noto-sans-devanagari",
};

export function opfCatalogRedirects() {
  return [
    ...Object.entries(renamedFontSchemeRedirects).map(([id, replacement]) => ({
      source: `/font-schemes/${id}`,
      destination: `/font-schemes/${replacement}`,
      permanent: true,
      missing: acceptsJson,
    })),
    ...Object.entries(retiredThemeRedirects).map(([id, destination]) => ({
      source: `/themes/${id}`,
      destination,
      permanent: true,
      missing: acceptsJson,
    })),
    ...Object.entries(retiredAudienceRedirects).map(([id, replacement]) => ({
      source: `/audiences/${id}`,
      destination: `/audiences/${replacement}`,
      permanent: false,
      missing: acceptsJson,
    })),
    { source: "/chart-types", destination: "/charts", permanent: false, missing: acceptsJson },
    { source: `/chart-types/:id(${CATALOG_ID_PATTERN})`, destination: "/charts/:id", permanent: false, missing: acceptsJson },
  ];
}

export function opfCatalogHeaders() {
  // The raw and negotiated JSON are representations of the same catalog pages.
  // Keep them fetchable by agents while identifying the HTML search destination.
  const canonicals = OPF_CATALOG_KINDS.flatMap(({ kind, pagePath }) => pagePath ? [
    {
      source: `/${kind}/:id(${CATALOG_ID_PATTERN}).json`,
      headers: [{ key: "Link", value: `<${SITE_URL}${pagePath}/:id>; rel="canonical"` }],
    },
    // Later headers win: index.json represents the category, not an /index item.
    {
      source: `/${kind}/index.json`,
      headers: [{ key: "Link", value: `<${SITE_URL}${pagePath}>; rel="canonical"` }],
    },
    {
      source: `/${kind}/:id(${CATALOG_ID_PATTERN})`,
      has: acceptsJson,
      headers: [{ key: "Link", value: `<${SITE_URL}${pagePath}/:id>; rel="canonical"` }],
    },
    {
      source: `/${kind}`,
      has: acceptsJson,
      headers: [{ key: "Link", value: `<${SITE_URL}${pagePath}>; rel="canonical"` }],
    },
  ] : []);
  return [
    {
      source: `/:kind(${CATALOG_KIND_PATTERN})/:file(${CATALOG_ID_PATTERN}\\.json)`,
      headers: [
        ...OPF_CATALOG_CORS_HEADERS,
        { key: "Cache-Control", value: OPF_CATALOG_CACHE_CONTROL },
      ],
    },
    {
      source: `/:kind(${CATALOG_KIND_PATTERN})`,
      headers: [...OPF_CATALOG_CORS_HEADERS, { key: "Vary", value: "Accept" }],
    },
    {
      source: `/:kind(${CATALOG_KIND_PATTERN})/:id(${CATALOG_ID_PATTERN})`,
      headers: [...OPF_CATALOG_CORS_HEADERS, { key: "Vary", value: "Accept" }],
    },
    ...canonicals,
  ];
}
