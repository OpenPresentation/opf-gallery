import { fixtureSite } from "./fixtures/cf-site.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { previewPrerequisiteState } from './cf-preview-prerequisites.mjs';
import {  previewContext, previewEvent, validateRequest } from './cf-native-preview.mjs';
import { nativeCheckMarker, siteForPR, trustedWorkflowRunUrl, updatePreviewPrerequisites } from './cf-deployment-proof.mjs';
const site = siteForPR(fixtureSite(), fixtureSite().bootstrap.pr), head = 'a'.repeat(40);
const fixture = () => ({
  checks: { runs: site.previewChecks.map(name => ({ id: 1, name, head_sha: head, status: 'completed', conclusion: 'success', app: { slug: 'github-actions' } })), statuses: [] },
  workflows: { workflow_runs: site.previewCI.map((name, i) => ({ id: 100 + i, run_attempt: 1, head_sha: head, event: 'pull_request', head_repository: { full_name: site.repository }, path: '.github/workflows/' + name, status: 'completed', conclusion: 'success', run_started_at: '2001-01-02T19:00:00Z', updated_at: '2001-01-02T19:01:00Z' })) },
});
const state = f => previewPrerequisiteState(site, head, f.checks, f.workflows);
const identity = () => ({ state: 'open', merged: false, draft: false, head: { sha: head, repo: { full_name: site.repository } }, base: { ref: site.defaultBranch, repo: { full_name: site.repository } } });
const request = { repository: site.repository, ref: 'refs/heads/' + site.defaultBranch, pr: site.pr, head };

test('missing aggregate while its ordinary workflow runs defers without weakening strict plan', () => {
  const f = fixture(); f.checks.runs = []; f.workflows.workflow_runs[0].status = 'in_progress';
  assert.equal(state(f).state, 'waiting'); assert.throws(() => validateRequest(site, request, identity(), f.checks));
  f.workflows.workflow_runs[0].status = 'completed'; assert.deepEqual(state(f), { state: 'blocked', reason: 'mandatory-check-missing' });
  f.workflows.workflow_runs = []; assert.deepEqual(state(f), { state: 'waiting', reason: 'ordinary-workflow-registering' });
  const completed = fixture(); completed.workflows.workflow_runs = []; assert.deepEqual(state(completed), { state: 'blocked', reason: 'mandatory-workflow-missing' });
});
test('pending verify and third-party status defer; genuinely red checks/statuses stay blocked', () => {
  const f = fixture(); f.checks.runs[0].status = 'in_progress';
  assert.equal(state(f).state, 'waiting'); assert.throws(() => validateRequest(site, request, identity(), f.checks));
  f.checks.runs[0].status = 'completed'; f.checks.runs[0].conclusion = 'failure'; assert.equal(state(f).state, 'blocked');
  const statuses = fixture(); statuses.checks.statuses = [{ state: 'pending' }]; assert.equal(state(statuses).state, 'waiting');
  statuses.checks.statuses[0].state = 'failure'; assert.equal(state(statuses).state, 'blocked');
});
test('all selected actual checks green permits only packaging eligibility, not deployed qualification', () => {
  const f = fixture(); assert.deepEqual(state(f), { state: 'ready', reason: 'ordinary-ci-green' });
  assert.equal(validateRequest(site, request, identity(), f.checks).head, head);
  const missing = fixture(); missing.workflows.workflow_runs[0].path = '.github/workflows/unrelated.yml'; assert.deepEqual(state(missing), { state: 'blocked', reason: 'mandatory-workflow-missing' });
});
test('new attempt start wins over old run ID or later completion; active attempts cannot hide behind green', () => {
  const f = fixture(), old = structuredClone(f.workflows.workflow_runs[0]);
  old.id = 50; old.run_attempt = 2; old.run_started_at = '2001-01-02T19:02:00Z'; old.updated_at = '2001-01-02T19:03:00Z'; old.conclusion = 'failure';
  f.workflows.workflow_runs[0].updated_at = '2001-01-02T19:04:00Z'; f.workflows.workflow_runs.push(old); assert.equal(state(f).state, 'blocked');
  old.status = 'in_progress'; assert.equal(state(f).state, 'waiting'); old.status = 'completed'; old.conclusion = 'success'; assert.equal(state(f).state, 'ready');
  old.run_started_at = f.workflows.workflow_runs[0].run_started_at; assert.throws(() => state(f), /Ambiguous/);
});
test('foreign head/repository/workflow/check identities and truncated snapshots refuse instead of waiting', () => {
  for (const mutate of [
    f => { f.workflows.workflow_runs[0].head_sha = 'b'.repeat(40); },
    f => { f.workflows.workflow_runs[0].head_repository.full_name = 'foreign/repo'; },
    f => { f.workflows.workflow_runs[0].event = 'push'; },
    f => { f.workflows.workflow_runs[0].path = '../foreign.yml'; },
    f => { f.workflows.workflow_runs[0].run_attempt = 0; },
    f => { f.workflows.workflow_runs[0].status = 'unknown'; },
    f => { f.checks.runs[0].status = 'unknown'; },
    f => { f.checks.runs[0].head_sha = 'b'.repeat(40); },
    f => { f.checks.runs = Array(100).fill(f.checks.runs[0]); },
    f => { f.workflows.workflow_runs = Array(100).fill(f.workflows.workflow_runs[0]); },
  ]) { const f = fixture(); mutate(f); assert.throws(() => state(f)); }
  const f = fixture(); f.checks.runs[0].app.slug = 'foreign'; assert.equal(state(f).state, 'blocked');
});
test('optional scope-not-selected Worker job can be absent; a selected pending/red Worker job still blocks', () => {
  const f = fixture(); assert.equal(state(f).state, 'ready');
  f.checks.runs.push({ name: 'Optional Worker build', head_sha: head, status: 'in_progress', app: { slug: 'github-actions' } }); assert.equal(state(f).state, 'waiting');
  f.checks.runs.at(-1).status = 'completed'; f.checks.runs.at(-1).conclusion = 'failure'; assert.equal(state(f).state, 'blocked');
});
test('only exact trusted workflow run links are allowed and a completed successful check cannot be overwritten', async () => {
  const env = { GITHUB_REPOSITORY: site.repository, GITHUB_SERVER_URL: 'https://github.com', GITHUB_RUN_ID: '777' };
  const url = trustedWorkflowRunUrl(site, env); assert.equal(url, 'https://github.com/' + site.repository + '/actions/runs/777');
  for (const change of [e => { e.GITHUB_REPOSITORY = 'foreign/repo'; }, e => { e.GITHUB_SERVER_URL = 'https://foreign.invalid'; }, e => { e.GITHUB_RUN_ID = '777?secret'; }]) { const e = { ...env }; change(e); assert.throws(() => trustedWorkflowRunUrl(site, e)); }
  const own = { id: 22, name: 'Native Preview', head_sha: head, external_id: nativeCheckMarker(site, head), app: { slug: 'github-actions' }, status: 'completed', conclusion: 'success' };
  assert.deepEqual(await updatePreviewPrerequisites(site, head, 22, 'blocked', url, async method => { assert.equal(method, 'GET'); return own; }), { qualified: true });
  for (const change of [c => { c.head_sha = 'b'.repeat(40); }, c => { c.app.slug = 'foreign'; }, c => { c.external_id = 'foreign'; }]) { const c = structuredClone(own); change(c); await assert.rejects(updatePreviewPrerequisites(site, head, 22, 'waiting', url, async () => c)); }
});
test('actual trusted context defers pending snapshots, fails completed missing checks and enables only a later all-green event', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opf-context-')); const eventFile = path.join(dir, 'event.json');
  const previousFetch = globalThis.fetch; const calls = []; const patches = []; let f = fixture(); let pr = identity(); let nextId = 22; let failCheckRead = false;
  let own = { id: 21, name: 'Native Preview', head_sha: head, external_id: nativeCheckMarker(site, head), app: { slug: 'github-actions' }, status: 'completed', conclusion: 'failure' };
  fs.writeFileSync(eventFile, JSON.stringify({ workflow_run: { event: 'pull_request', head_repository: { full_name: site.repository }, head_sha: head, pull_requests: [{ number: site.pr }] } }));
  Object.assign(process.env, { GH_TOKEN: 'public-fixture-token', GITHUB_TOKEN: 'public-fixture-token', GITHUB_EVENT_NAME: 'workflow_run', GITHUB_EVENT_PATH: eventFile, GITHUB_REF: request.ref, GITHUB_REPOSITORY: site.repository, GITHUB_SERVER_URL: 'https://github.com', GITHUB_RUN_ID: '777' });
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(input); assert.equal(url.origin, 'https://api.github.com'); assert.ok(url.pathname.startsWith('/repos/' + site.repository + '/'));
    const method = options.method ?? 'GET'; calls.push({ method, path: url.pathname + url.search }); let value;
    if (url.pathname.endsWith('/pulls/' + site.pr)) value = pr;
    else if (url.pathname.includes('/commits/') && url.pathname.endsWith('/check-runs')) value = { check_runs: [...f.checks.runs, own] };
    else if (url.pathname.endsWith('/actions/runs')) value = f.workflows;
    else if (url.pathname.endsWith('/status')) value = { statuses: f.checks.statuses };
    else if (url.pathname.endsWith('/check-runs') && method === 'POST') { const body = JSON.parse(options.body); own = { ...body, id: nextId++, app: { slug: 'github-actions' } }; value = own; }
    else if (url.pathname.endsWith('/check-runs/' + own.id) && method === 'GET') { if (failCheckRead) throw new Error('Public synthetic metadata outage'); value = own; }
    else if (url.pathname.endsWith('/check-runs/' + own.id) && method === 'PATCH') { const body = JSON.parse(options.body); patches.push(body); own = { ...own, ...body }; value = own; }
    else throw new Error('Unexpected metadata endpoint');
    return { ok: true, headers: { get() { return null; } }, async json() { return structuredClone(value); } };
  };
  try {
    f.checks.runs = []; f.workflows.workflow_runs[0].status = 'in_progress'; const pending = await previewContext(fixtureSite());
    assert.equal(pending.enabled, false); assert.equal(own.status, 'queued'); assert.equal(own.details_url, 'https://github.com/' + site.repository + '/actions/runs/777'); assert.ok(calls.filter(c => c.method === 'GET').length <= 5);
    f = fixture(); calls.length = 0; const ready = await previewContext(fixtureSite()); assert.equal(ready.enabled, true); assert.equal(own.status, 'in_progress'); assert.ok(calls.filter(c => c.method === 'GET').length <= 5);
    f.checks.runs = []; await assert.rejects(previewContext(fixtureSite()), /mandatory-check-missing/); assert.equal(own.conclusion, 'failure'); assert.equal(own.details_url, 'https://github.com/' + site.repository + '/actions/runs/777');
    f = fixture(); calls.length = 0; failCheckRead = true; await assert.rejects(previewContext(fixtureSite()), /metadata outage/); assert.equal(calls.filter(c => c.method === 'GET').length, 5); failCheckRead = false;
    const writes = patches.length; pr = { ...identity(), head: { sha: 'b'.repeat(40), repo: { full_name: site.repository } } }; await assert.rejects(previewContext(fixtureSite()), /Superseded/); assert.equal(patches.length, writes);
    assert.ok(calls.every(c => !/cloudflare|\/jobs/.test(c.path)));
  } finally { globalThis.fetch = previousFetch; fs.rmSync(eventFile); fs.rmdirSync(dir); delete process.env.GH_TOKEN; delete process.env.GITHUB_TOKEN; }
});

test('the separate controls workflow completion can wake qualification, while a spoofed controls path is refused', () => {
 const event={workflow_run:{name:'Native Worker preview controls',path:'.github/workflows/cf-native-preview-controls.yml',event:'pull_request',head_sha:head,head_repository:{full_name:site.repository},pull_requests:[{number:site.pr}]}};
 const context={name:'workflow_run',ref:'refs/heads/'+site.defaultBranch};
 assert.equal(previewEvent(fixtureSite(),event,context).run,true);
 event.workflow_run.path='.github/workflows/foreign.yml';assert.throws(()=>previewEvent(fixtureSite(),event,context),/Wrong controls workflow/);
 event.workflow_run.head_repository.full_name='foreign/repo';assert.deepEqual(previewEvent(fixtureSite(),event,context),{enabled:false});
});
