import assert from 'node:assert/strict';
import { NATIVE_CHECK, nativeCheckMarker } from './cf-deployment-proof.mjs';
import { ownedCurrentNativeCheck } from './cf-preview-owned-checks.mjs';

// A single bounded metadata snapshot. Waiting never authorizes a build or upload.
export function previewPrerequisiteState(site, head, checks, response, owner) {
  assert.match(head, /^[a-f0-9]{40}$/);
  assert.ok(Array.isArray(checks.runs) && checks.runs.length < 100, 'Missing or truncated checks');
  assert.ok(Array.isArray(checks.statuses) && checks.statuses.length < 100, 'Missing or truncated statuses');
  assert.ok(Array.isArray(response.workflow_runs) && response.workflow_runs.length < 100, 'Missing or truncated workflow runs');
  assert.ok(Array.isArray(site.previewCI) && site.previewCI.length > 0 && site.previewCI.length <= 10, 'Missing mandatory application workflows');
  assert.equal(new Set(site.previewCI).size, site.previewCI.length, 'Duplicate application workflow');
  for (const name of site.previewCI) assert.match(name, /^[A-Za-z0-9_.-]+\.ya?ml$/);
  const pendingStates = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);
  const waiting = reason => ({ state: 'waiting', reason });
  const blocked = reason => ({ state: 'blocked', reason });
  const groups = new Map();
  for (const run of response.workflow_runs) {
    assert.equal(run.head_sha, head, 'Foreign workflow source head');
    assert.equal(run.event, 'pull_request', 'Foreign workflow event');
    assert.equal(run.head_repository?.full_name, site.repository, 'Foreign workflow repository');
    assert.match(run.path, /^\.github\/workflows\/[A-Za-z0-9_.-]+\.ya?ml$/, 'Foreign workflow source');
    assert.ok(run.status === 'completed' || pendingStates.has(run.status), 'Invalid workflow state');
    assert.ok(Number.isSafeInteger(run.id) && run.id > 0, 'Invalid workflow identity');
    assert.ok(Number.isSafeInteger(run.run_attempt) && run.run_attempt > 0, 'Invalid workflow attempt');
    const name = run.path.slice('.github/workflows/'.length);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(run);
  }
  let active = false;
  for (const [name, runs] of groups) {
    const ids = new Set();
    for (const run of runs) { assert.ok(!ids.has(run.id), 'Duplicate workflow identity'); ids.add(run.id); }
    if (runs.some(run => run.status !== 'completed')) { active = true; continue; }
    for (const run of runs) {
      assert.ok(Number.isFinite(Date.parse(run.run_started_at)), 'Missing attempt start');
      assert.ok(Number.isFinite(Date.parse(run.updated_at)) && Date.parse(run.updated_at) >= Date.parse(run.run_started_at), 'Invalid attempt timing');
    }
    runs.sort((a, b) => Date.parse(b.run_started_at) - Date.parse(a.run_started_at));
    if (runs.length > 1) assert.notEqual(Date.parse(runs[0].run_started_at), Date.parse(runs[1].run_started_at), 'Ambiguous workflow attempts');
    const accepted = site.previewCI.includes(name) ? ['success'] : ['success', 'neutral', 'skipped'];
    if (!accepted.includes(runs[0].conclusion)) return blocked('ordinary-workflow-failed');
  }
  const ordinaryChecks = checks.runs.filter(check => !ownedCurrentNativeCheck(site, head, check, owner));
  let pendingChecks = false;
  for (const check of checks.runs) {
    assert.equal(check.head_sha, head, 'Foreign check source head');
    assert.ok(check.status === 'completed' || pendingStates.has(check.status), 'Invalid check state');
    if (ownedCurrentNativeCheck(site, head, check, owner)) continue;
    if (check.name === NATIVE_CHECK) {
      if (check.app?.slug === 'github-actions' && check.external_id === nativeCheckMarker(site, head)) continue;
      return blocked('foreign-native-check');
    }
    if (check.status !== 'completed') pendingChecks = true;
    else if (!['success', 'neutral', 'skipped'].includes(check.conclusion)) return blocked('ordinary-check-failed');
  }
  for (const status of checks.statuses) {
    if (status.state === 'pending') pendingChecks = true;
    else if (status.state !== 'success') return blocked('ordinary-status-failed');
  }
  if (active) return waiting('ordinary-workflow-running');
  if (pendingChecks) return waiting('ordinary-check-running');
  if (groups.size === 0) {
    if (ordinaryChecks.some(check => check.name !== NATIVE_CHECK && check.app?.slug === 'github-actions')) return blocked('mandatory-workflow-missing');
    return waiting('ordinary-workflow-registering');
  }
  if (site.previewCI.some(name => !groups.has(name))) return blocked('mandatory-workflow-missing');
  for (const name of site.previewChecks) {
    const matches = ordinaryChecks.filter(check => check.name === name && check.app?.slug === 'github-actions');
    if (matches.length === 0) return blocked('mandatory-check-missing');
    assert.equal(matches.length, 1, 'Ambiguous mandatory check');
    if (matches[0].conclusion !== 'success') return blocked('mandatory-check-not-successful');
  }
  return { state: 'ready', reason: 'ordinary-ci-green' };
}