import { SITE_URL } from "../lib/gallery-site.mjs";
/**
 * Runs Lighthouse against a public gallery URL using Playwright's Chromium
 * from ~/.cache/ms-playwright (no system Chrome required).
 *
 * Usage:
 *   node scripts/lighthouse-prod-sample.mjs [url]
 *   CHROME_PATH=/path/to/chrome node scripts/lighthouse-prod-sample.mjs [url]
 *
 * Optional score floors (exit 1 if below):
 *   LIGHTHOUSE_MIN_ACCESSIBILITY=85 LIGHTHOUSE_MIN_SEO=80 LIGHTHOUSE_MIN_BEST_PRACTICES=75
 *
 * Skip (exit 0):
 *   SKIP_LIGHTHOUSE=1
 *
 * CI summary file (machine-readable scores):
 *   LIGHTHOUSE_SUMMARY_OUT=ci-out/lighthouse-summary.json
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = "/tmp/lighthouse-gallery-last.json";

function findPlaywrightChrome() {
  const base = join(homedir(), ".cache/ms-playwright");
  if (!existsSync(base)) {
    return "";
  }

  let bestPath = "";
  let bestVer = 0;

  for (const name of readdirSync(base)) {
    const match = /^chromium-(\d+)$/.exec(name);
    if (!match) {
      continue;
    }

    const exe = join(base, name, "chrome-linux", "chrome");

    try {
      if (statSync(exe).isFile()) {
        const ver = Number(match[1]);
        if (ver >= bestVer) {
          bestVer = ver;
          bestPath = exe;
        }
      }
    } catch {
      /* skip */
    }
  }

  return bestPath;
}

if (process.env.SKIP_LIGHTHOUSE === "1") {
  console.log("Skip Lighthouse (SKIP_LIGHTHOUSE=1).");
  process.exit(0);
}

const chromePath = process.env.CHROME_PATH || findPlaywrightChrome();

if (!chromePath) {
  console.error(
    "No Chromium found. Install with: npx playwright@1.49.1 install chromium\nOr set CHROME_PATH to a Chrome/Chromium binary.",
  );
  process.exit(1);
}

const url = process.argv[2] ?? `${SITE_URL}/colors/corporate-trust`;

const args = [
  "--yes",
  "lighthouse@11.7.1",
  url,
  "--only-categories=performance,accessibility,best-practices,seo",
  "--output=json",
  `--output-path=${out}`,
  "--chrome-flags=--headless=new --no-sandbox --disable-gpu",
  "--quiet",
];

execFileSync("npx", args, {
  cwd: root,
  env: { ...process.env, CHROME_PATH: chromePath },
  stdio: "inherit",
});

const report = JSON.parse(readFileSync(out, "utf8"));
const c = report.categories;

function pct(score) {
  return score == null ? 0 : Math.round(score * 100);
}

const summary = {
  url: report.finalUrl,
  performance: pct(c.performance?.score),
  accessibility: pct(c.accessibility?.score),
  bestPractices: pct(c["best-practices"]?.score),
  seo: pct(c.seo?.score),
};

const summaryOut = process.env.LIGHTHOUSE_SUMMARY_OUT;

if (summaryOut) {
  mkdirSync(dirname(summaryOut), { recursive: true });
  writeFileSync(summaryOut, `${JSON.stringify(summary, null, 2)}\n`);
}

console.log(JSON.stringify(summary, null, 2));

function minEnv(name) {
  const raw = process.env[name];
  if (raw == null || raw === "") {
    return null;
  }

  const n = Number(raw);

  return Number.isFinite(n) ? n : null;
}

const minA11y = minEnv("LIGHTHOUSE_MIN_ACCESSIBILITY");
const minSeo = minEnv("LIGHTHOUSE_MIN_SEO");
const minBp = minEnv("LIGHTHOUSE_MIN_BEST_PRACTICES");

const failures = [];

if (minA11y != null && summary.accessibility < minA11y) {
  failures.push(`accessibility ${summary.accessibility} < ${minA11y}`);
}

if (minSeo != null && summary.seo < minSeo) {
  failures.push(`seo ${summary.seo} < ${minSeo}`);
}

if (minBp != null && summary.bestPractices < minBp) {
  failures.push(`best-practices ${summary.bestPractices} < ${minBp}`);
}

if (failures.length) {
  console.error(`Lighthouse score floor failed: ${failures.join("; ")}`);
  process.exit(1);
}
