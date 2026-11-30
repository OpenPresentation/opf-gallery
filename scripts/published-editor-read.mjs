import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fetchDeployedAsset} from './deployed-editor-fetch.mjs';

async function readContext(input, phase, work) {
  const url = new URL(input);
  try { return await work(); }
  catch (cause) {
    throw new Error(`${url.href}: GET ${phase} failed: ${cause?.name ?? 'Error'}: ${cause?.message ?? cause}`, {cause});
  }
}

// Preserve the registry's existing fetch defaults and single-request policy.
export async function verifyRegistryPackage(item) {
  const url = new URL(`https://registry.npmjs.org/${encodeURIComponent(item.name)}/${item.version}`);
  const response = await readContext(url, 'headers', async () => {
    const response = await fetch(url);
    assert.ok(response.ok, `HTTP ${response.status} for ${item.name}`);
    return response;
  });
  const published = await readContext(url, 'JSON', () => response.json());
  await readContext(url, 'metadata', () => {
    assert.equal(published.dist.integrity, item.integrity, item.name);
    assert.equal(published.dist.tarball, item.tarball, item.name);
  });
}

export async function verifyDeployedJson(url, expected, message) {
  const response = await fetchDeployedAsset(url);
  await readContext(url, 'JSON', async () => assert.deepEqual(await response.json(), expected, message));
}

export async function verifyDeployedHash(url, expected, message) {
  const response = await fetchDeployedAsset(url);
  await readContext(url, 'SHA-256', async () => {
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, message);
  });
}
