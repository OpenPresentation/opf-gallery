import assert from 'node:assert/strict';

const WORKFLOW = '.github/workflows/cf-native-preview.yml';
const JOBS = new Set(['context', 'build', 'upload', 'qualify', 'report', 'cleanup', 'failed-attempt']);
const ACTIVE = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);
const SHA = /^[a-f0-9]{40}$/;
const owners = new WeakSet();
const positive = value => Number.isSafeInteger(value) && value > 0;
const ref = site => 'refs/heads/' + site.defaultBranch;
const workflowRef = site => site.repository + '/' + WORKFLOW + '@' + ref(site);

function candidate(site, head, check, runId) {
  if (!positive(runId) || !positive(check.id) || check.head_sha !== head || check.app?.slug !== 'github-actions' || !JOBS.has(check.name) || !ACTIVE.has(check.status)) return false;
  const url = 'https://github.com/' + site.repository + '/actions/runs/' + runId + '/job/' + check.id;
  return check.details_url === url && (check.html_url === undefined || check.html_url === url);
}

function trustedEnvironment(site, env) {
  assert.equal(env.GITHUB_REPOSITORY, site.repository);
  assert.equal(env.GITHUB_SERVER_URL, 'https://github.com');
  assert.equal(env.GITHUB_REF, ref(site));
  assert.equal(env.GITHUB_WORKFLOW_REF, workflowRef(site));
  assert.match(env.GITHUB_WORKFLOW_SHA ?? '', SHA);
  assert.match(env.GITHUB_RUN_ID ?? '', /^[1-9][0-9]*$/);
  assert.match(env.GITHUB_RUN_ATTEMPT ?? '', /^[1-9][0-9]*$/);
  assert.ok(JOBS.has(env.GITHUB_JOB), 'Wrong native workflow job');
  assert.ok(['pull_request_target', 'workflow_run', 'workflow_dispatch'].includes(env.GITHUB_EVENT_NAME), 'Wrong native workflow event');
  const id = Number(env.GITHUB_RUN_ID), attempt = Number(env.GITHUB_RUN_ATTEMPT);
  assert.ok(positive(id) && positive(attempt), 'Invalid current run identity');
  return { id, attempt };
}

// The proof is local to this process: an artifact cannot supply a serialized exemption.
export function verifyCurrentNativeRun(site, head, run, env) {
  assert.match(head, SHA);
  const { id, attempt } = trustedEnvironment(site, env);
  assert.equal(run.id, id, 'Foreign workflow run');
  assert.equal(run.run_attempt, attempt, 'Foreign workflow attempt');
  assert.equal(run.path, WORKFLOW, 'Foreign native workflow path');
  assert.equal(run.repository?.full_name, site.repository, 'Foreign native workflow repository');
  assert.equal(run.head_repository?.full_name, site.repository, 'Foreign native head repository');
  assert.equal(run.event, env.GITHUB_EVENT_NAME, 'Foreign native workflow event');
  assert.equal(run.html_url, 'https://github.com/' + site.repository + '/actions/runs/' + id, 'Foreign native run URL');
  assert.equal(run.status, 'in_progress', 'Current native run is not active');
  assert.equal(run.conclusion, null, 'Current native run already concluded');
  assert.ok(positive(run.check_suite_id), 'Missing current workflow check suite');
  const owner = Object.freeze({ repository: site.repository, head, id, suite: run.check_suite_id });
  owners.add(owner);
  return owner;
}

export function ownedCurrentNativeCheck(site, head, check, owner) {
  return owner !== undefined && owners.has(owner) && owner.repository === site.repository && owner.head === head
    && candidate(site, head, check, owner.id) && check.check_suite?.id === owner.suite;
}

// At most one metadata request, only for a possible active self-check. No retries or polling.
export async function currentNativeCheckOwner(site, head, checks, request, env = process.env) {
  assert.match(head, SHA);
  assert.ok(Array.isArray(checks.runs) && checks.runs.length < 100, 'Missing or truncated checks');
  const runId = /^[1-9][0-9]*$/.test(env.GITHUB_RUN_ID ?? '') ? Number(env.GITHUB_RUN_ID) : NaN;
  if (!checks.runs.some(check => candidate(site, head, check, runId))) return undefined;
  // Validate the trusted environment before even reading run metadata.
  trustedEnvironment(site, env);
  return verifyCurrentNativeRun(site, head, await request('repos/' + site.repository + '/actions/runs/' + runId), env);
}