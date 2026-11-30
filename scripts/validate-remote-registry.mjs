import { SITE_URL } from "../lib/gallery-site.mjs";
/**
 * POSTs the public gallery registry index to pptx.dev / api.pptx.dev validate.
 * Requires PPTX_DEV_API_KEY (Bearer) with permission to call /v1/validate.
 *
 *   PPTX_DEV_API_KEY=... node scripts/validate-remote-registry.mjs
 */

const key = process.env.PPTX_DEV_API_KEY;

if (!key) {
  console.error(
    "Skip: set PPTX_DEV_API_KEY to run remote registry validation. Manual curl: AGENTS.md → \"Registry & CI verification (DAT-2258)\".",
  );
  process.exit(0);
}

const registryUrl =
  process.env.GALLERY_REGISTRY_URL ?? `${SITE_URL}/registry.json`;

const endpoints = [
  ...new Set(
    [
      process.env.PPTX_VALIDATE_URL,
      "https://api.pptx.dev/v1/validate",
      "https://pptx.dev/api/v1/validate",
    ].filter(Boolean),
  ),
];

let lastErr = "";

for (const validateUrl of endpoints) {
  try {
    const res = await fetch(validateUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ registryUrl }),
      redirect: "follow",
    });

    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      lastErr = `${validateUrl}: HTTP ${res.status} non-JSON body`;
      continue;
    }

    if (!res.ok) {
      lastErr = `${validateUrl}: HTTP ${res.status} ${json?.error?.message ?? text.slice(0, 200)}`;
      continue;
    }

    console.log(JSON.stringify({ validateUrl, registryUrl, ...json }, null, 2));
    process.exit(json.valid === true ? 0 : 1);
  } catch (err) {
    lastErr = `${validateUrl}: ${err instanceof Error ? err.message : String(err)}`;
  }
}

console.error(lastErr || "No validate endpoint succeeded.");
process.exit(1);
