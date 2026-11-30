// CF-02: checks the Workers build output (`pnpm build`: dist/client for static assets, dist/server for the Worker)
// against the Cloudflare Workers limits that can fail a deploy:
//   - static assets: at most 25 MiB per file and 20,000 files per Worker version (Free; Paid raises the file count)
//   - Worker code: 64 MiB uncompressed on every plan. Cloudflare dropped the compressed limits (10 MB Paid) on 2026-09-04
//     (developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit). This checks the raw size of the
//     Worker modules (dist/server), an upper bound of what Wrangler uploads, against 56 MiB, a margin under the limit. The gzip size is printed for reference only.
// Prints the numbers; exits 1 when a limit is exceeded.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const root = path.resolve(process.argv[2] ?? "dist");
const MiB = 1024 * 1024;
const limits = { assetBytes: 25 * MiB, assetFiles: 20_000, workerRawBytes: 56 * MiB };

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

// _headers, _redirects and .assetsignore are platform configuration, not uploaded assets.
const assets = walk(path.join(root, "client")).filter((file) => !/[\\/](_headers|_redirects|\.assetsignore)$/.test(file));
let largest = { size: 0, file: "" };
let assetBytes = 0;
for (const file of assets) {
  const size = fs.statSync(file).size;
  assetBytes += size;
  if (size > largest.size) largest = { size, file };
}

// The Worker: the server modules and WASM Wrangler uploads (no source maps; the build-time prerender bundle stays local).
const serverDir = path.join(root, "server");
const codeFiles = walk(serverDir).filter(
  (file) => /\.(m?js|wasm)$/.test(file) && !path.relative(serverDir, file).startsWith(".prerender"),
);
let workerRaw = 0;
let workerGzip = 0;
for (const file of codeFiles) {
  const buffer = fs.readFileSync(file);
  workerRaw += buffer.length;
  workerGzip += zlib.gzipSync(buffer, { level: 9 }).length;
}

const mib = (bytes) => `${(bytes / MiB).toFixed(2)} MiB`;
console.log(`static assets: ${assets.length} files, ${mib(assetBytes)}; largest ${path.relative(root, largest.file)} ${mib(largest.size)}`);
console.log(`worker code: ${codeFiles.length} modules, ${mib(workerRaw)} raw, ${mib(workerGzip)} gzip`);

const problems = [];
if (largest.size > limits.assetBytes) problems.push(`${path.relative(root, largest.file)} is ${mib(largest.size)}, over the 25 MiB per-file asset limit`);
if (assets.length > limits.assetFiles) problems.push(`${assets.length} static assets, over the ${limits.assetFiles} file limit of a Free plan`);
if (workerRaw > limits.workerRawBytes) problems.push(`worker code is ${mib(workerRaw)} raw, over the ${mib(limits.workerRawBytes)} guard (64 MiB uncompressed limit)`);
if (problems.length) {
  for (const problem of problems) console.error(`FAIL ${problem}`);
  process.exit(1);
}
console.log("Workers limits OK.");
