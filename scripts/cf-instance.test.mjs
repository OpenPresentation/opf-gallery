import assert from "node:assert/strict";
import test from "node:test";
import { assertInstanceBuild, instanceConfig } from "./cf-instance.mjs";

const env = { OPF_GALLERY_ORIGIN: "https://slides.example.org", OPF_GALLERY_NAME: "Example", OPF_GALLERY_WORKER: "example-gallery" };

test("a dedicated gallery has a separate Worker and uses only its own assets", () => {
  const config = instanceConfig(env);
  assert.equal(config.name, "example-gallery");
  assert.equal(config.assets.binding, "ASSETS");
  assert.equal(config.account_id, undefined);
  for (const field of ["services", "r2_buckets", "analytics_engine_datasets", "routes"]) assert.equal(config[field], undefined);
  for (const name of ["", "opf-gallery", "pptx-gallery", "other/path"]) assert.throws(() => instanceConfig({ ...env, OPF_GALLERY_WORKER: name }));
  for (const origin of ["", "https://opf.gallery", "https://slides.example.org/path"]) assert.throws(() => instanceConfig({ ...env, OPF_GALLERY_ORIGIN: origin }));
});

test("upload checks match the built Worker, account, assets and origin", () => {
  const config = instanceConfig({ ...env, CLOUDFLARE_ACCOUNT_ID: "a".repeat(32) });
  const robots = "Sitemap: https://slides.example.org/sitemap.xml\n";
  const check = (built, body = robots) => assertInstanceBuild(config, built, body, env.OPF_GALLERY_ORIGIN);
  check(config);
  for (const patch of [{ name: "opf-gallery" }, { account_id: undefined }, { assets: {} }, { routes: ["example.org/*"] }, { services: [{}] }, { r2_buckets: [{}] }, { analytics_engine_datasets: [{}] }])
    assert.throws(() => check({ ...config, ...patch }));
  assert.throws(() => check(config, "Sitemap: https://opf.gallery/sitemap.xml"));
});
