// Prepare an isolated Wrangler config for an operator-owned Worker. All media ships in ASSETS.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_GALLERY_ORIGIN, gallerySite } from "../lib/gallery-site.mjs";

export const INSTANCE_CONFIG = ".wrangler.instance.json";

export function instanceConfig(env) {
  const name = env.OPF_GALLERY_WORKER;
  assert.match(name ?? "", /^[a-z0-9][a-z0-9-]{0,62}$/, "Set OPF_GALLERY_WORKER to a distinct Worker name");
  assert.ok(!["pptx-gallery", "opf-gallery"].includes(name), "Choose a Worker name distinct from the managed galleries");
  assert.ok(env.OPF_GALLERY_ORIGIN, "Set OPF_GALLERY_ORIGIN to the instance's URL");
  const { origin } = gallerySite(env.OPF_GALLERY_ORIGIN, env.OPF_GALLERY_NAME);
  assert.notEqual(origin, DEFAULT_GALLERY_ORIGIN, "Use the canonical origin of this instance");
  const config = {
    name,
    main: "./cloudflare/worker.ts",
    compatibility_date: "2026-10-03",
    compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
    assets: {
      binding: "ASSETS",
      directory: "./dist",
      html_handling: "none",
      run_worker_first: ["/*", "!/_astro/*", "!/opf-editor/*.*"],
    },
  };
  if (env.CLOUDFLARE_ACCOUNT_ID) {
    assert.match(env.CLOUDFLARE_ACCOUNT_ID, /^[a-f0-9]{32}$/, "Invalid CLOUDFLARE_ACCOUNT_ID");
    config.account_id = env.CLOUDFLARE_ACCOUNT_ID;
  }
  return config;
}

export function assertInstanceBuild(config, built, robots, origin) {
  assert.equal(built.name, config.name, "Rebuild for the selected instance Worker");
  assert.equal(built.account_id, config.account_id, "Rebuild with the selected account ID");
  assert.equal(built.assets?.binding, "ASSETS");
  for (const key of ["services", "r2_buckets", "analytics_engine_datasets", "routes"])
    assert.equal(built[key]?.length ?? 0, 0, `Unexpected instance binding: ${key}`);
  assert.ok(robots.split(/\r?\n/).includes(`Sitemap: ${origin}/sitemap.xml`), "Rebuild for the selected origin");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  assert.ok(["configure", "dry-run", "deploy"].includes(mode), "Usage: node scripts/cf-instance.mjs configure | dry-run | deploy");
  const config = instanceConfig(process.env);
  if (mode === "configure") {
    writeFileSync(INSTANCE_CONFIG, JSON.stringify(config, null, 2) + "\n");
    console.log(`Prepared ${INSTANCE_CONFIG} for ${config.name}`);
  } else {
    const builtPath = "dist/server/wrangler.json";
    assertInstanceBuild(config, JSON.parse(readFileSync(builtPath, "utf8")), readFileSync("dist/client/robots.txt", "utf8"), new URL(process.env.OPF_GALLERY_ORIGIN).origin);
    if (mode === "deploy") assert.ok(config.account_id, "Set CLOUDFLARE_ACCOUNT_ID and rebuild before deploying");
    const args = ["node_modules/wrangler/bin/wrangler.js", "deploy", "--config", builtPath];
    if (mode === "dry-run") args.push("--dry-run");
    const result = spawnSync(process.execPath, args, { stdio: "inherit" });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  }
}
