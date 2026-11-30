import { SITE_URL } from "../lib/gallery-site.mjs";
/**
 * Fetches prod gallery detail HTML, extracts the OPF JSON a page offers for copying
 * (scripts/assert-opf-markup.mjs: the OPF Config <pre><code> block, or a layout page's
 * portable OPF; same bytes users copy), and POSTs each document to
 * pptx.dev /api/v1/validate as raw JSON (not registryUrl mode).
 *
 *   PPTX_DEV_API_KEY=... node scripts/validate-remote-gallery-opf.mjs
 *
 * Env:
 *   GALLERY_BASE — default https://opf.gallery
 *   PPTX_VALIDATE_URL — optional override (else api.pptx.dev + pptx.dev fallbacks)
 */

import { extractOpfMarkup } from './assert-opf-markup.mjs';

const key = process.env.PPTX_DEV_API_KEY;

if (!key) {
  console.error(
    "Skip: set PPTX_DEV_API_KEY to validate gallery OPF snippets from prod HTML. Same secret as registry remote validate — see AGENTS.md.",
  );
  process.exit(0);
}

const base = (process.env.GALLERY_BASE ?? SITE_URL).replace(/\/$/, "");

const paths = [
  "/themes/minimal",
  "/layouts/cover",
  "/colors/corporate-trust",
  "/color-schemes/corporate-trust",
  "/font-schemes/consolas",
  "/typography/consolas",
  "/backgrounds/solid-color",
  "/narratives/problem-solution",
  "/charts/column",
];

function extractOpfObjectFromGalleryHtml(html, pageUrl) {
  return extractOpfMarkup(html, pageUrl);
}

const endpoints = [
  ...new Set(
    [
      process.env.PPTX_VALIDATE_URL,
      "https://api.pptx.dev/v1/validate",
      "https://pptx.dev/api/v1/validate",
    ].filter(Boolean),
  ),
];

async function postValidate(document, label) {
  let lastErr = "";
  for (const validateUrl of endpoints) {
    try {
      const res = await fetch(validateUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(document),
        redirect: "follow",
      });
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        lastErr = `${label} @ ${validateUrl}: HTTP ${res.status} non-JSON body`;
        continue;
      }
      if (!res.ok) {
        lastErr = `${label} @ ${validateUrl}: HTTP ${res.status} ${json?.error?.message ?? text.slice(0, 200)}`;
        continue;
      }
      if (json.valid !== true) {
        return {
          ok: false,
          validateUrl,
          body: json,
          label,
        };
      }
      return { ok: true, validateUrl, body: json, label };
    } catch (err) {
      lastErr = `${label} @ ${validateUrl}: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
  return { ok: false, label, error: lastErr || "no endpoint succeeded" };
}

const results = [];

for (const path of paths) {
  const pageUrl = `${base}${path}`;
  const res = await fetch(pageUrl, { redirect: "follow" });
  if (!res.ok) {
    console.error(`GET ${pageUrl} failed: HTTP ${res.status}`);
    process.exit(1);
  }
  const html = await res.text();
  let doc;
  try {
    doc = extractOpfObjectFromGalleryHtml(html, pageUrl);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
  const out = await postValidate(doc, pageUrl);
  results.push({ pageUrl, ...out });
  if (!out.ok) {
    if ("error" in out && out.error) {
      console.error(out.error);
    } else {
      console.error(JSON.stringify({ pageUrl, ...out.body }, null, 2));
    }
    process.exit(1);
  }
}

console.log(
  JSON.stringify(
    {
      galleryBase: base,
      paths: paths.length,
      validateUrl: results[0]?.validateUrl,
      samples: results.map((r) => ({ pageUrl: r.pageUrl, valid: r.body?.valid === true })),
    },
    null,
    2,
  ),
);
