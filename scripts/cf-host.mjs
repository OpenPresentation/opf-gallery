import assert from "node:assert/strict";

export function accountId(site) {
  assert.match(site.accountId ?? "", /^[0-9a-f]{32}$/, "Configure OPF_GALLERY_ACCOUNT_ID for this repository");
  return site.accountId;
}

export function workerHost(site) {
  assert.match(site.workersSubdomain ?? "", /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/, "Configure the OPF_GALLERY_WORKERS_SUBDOMAIN account label");
  return `${site.worker}.${site.workersSubdomain}.workers.dev`;
}
