// CF-02: adds the headers of the files the Workers platform serves without running the Worker to the static-assets
// `_headers` file of the Astro build (`pnpm build`, postbuild).
//
// The Worker runs first for every path except the hashed build output (/_astro/*, whose immutable Cache-Control rule
// @astrojs/cloudflare writes into the same file) and the vendored editor bundle (/opf-editor/*). The Worker sets the
// headers of everything it serves itself (cloudflare/worker.ts); these rules cover the editor files, as
// next.config.ts `headers()` did.
//
// Not committed under public/: it is generated from the same rules on every build.
import fs from "node:fs";
import path from "node:path";

const assetsDir = path.resolve(process.argv[2] ?? "dist/client");
const week = "public, max-age=604800, stale-while-revalidate=86400";

const rules = [
  // FF-19 / FF-31: pinned editor fonts, fetched lazily and SHA-256 verified by the loader.
  ["/opf-editor/script-fonts/*", { "Cache-Control": week }],
  ["/opf-editor/fonts/*", { "Cache-Control": week }],
  // opf-gallery#118: the editor's HarfBuzz WASM modules.
  ["/opf-editor/*.wasm", { "Cache-Control": week }],
];

const text = `${rules
  .map(([route, headers]) => `${route}\n${Object.entries(headers).map(([key, value]) => `  ${key}: ${value}`).join("\n")}`)
  .join("\n\n")}\n`;

if (!fs.existsSync(assetsDir)) throw new Error(`${assetsDir} does not exist; run astro build first.`);
const file = path.join(assetsDir, "_headers");
const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
const marker = "# cf-assets-headers.mjs\n";
const kept = existing.includes(marker) ? existing.slice(0, existing.indexOf(marker)) : existing;
fs.writeFileSync(file, `${kept}${kept && !kept.endsWith("\n\n") ? "\n" : ""}${marker}${text}`);
console.log(`Wrote ${rules.length} rules to ${file}.`);
