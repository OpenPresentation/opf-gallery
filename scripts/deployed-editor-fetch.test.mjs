import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fetchDeployedAsset} from './deployed-editor-fetch.mjs';
import {verifyRegistryPackage, verifyDeployedJson, verifyDeployedHash} from './published-editor-read.mjs';
import {createHash} from 'node:crypto';

const noWait = {sleep: async () => {}};

test('deployed fetch binds exact host/path and bounded no-redirect GET/HEAD behavior', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {calls.push({url: url.href, options}); return new Response('exact manifest', {status: 200});});
  for (const method of ['GET', 'HEAD']) {
    const response = await fetchDeployedAsset(new URL('/opf-editor/manifest.json', 'https://review.example'), {method});
    assert.equal(await response.text(), 'exact manifest');
    assert.equal(calls.at(-1).url, 'https://review.example/opf-editor/manifest.json');
    assert.equal(calls.at(-1).options.method, method);
    // A redirect is never followed: it comes back as its own status, which is not 200.
    assert.equal(calls.at(-1).options.redirect, 'manual');
    assert.equal(calls.at(-1).options.cache, 'no-store');
    assert.ok(calls.at(-1).options.signal instanceof AbortSignal);
  }
  assert.equal(calls.length, 2, 'a 200 is not retried');
});

test('matching response bytes do not allow redirects or other non-200 statuses, after every attempt', async t => {
  for (const status of [204, 206, 301, 302, 307, 308, 404, 500]) {
    let calls = 0;
    t.mock.method(globalThis, 'fetch', async () => {
      calls++;
      return new Response(status === 204 ? null : 'exact manifest', {status, headers: status >= 300 && status < 400 ? {location: 'https://other.example/x'} : {}});
    });
    await assert.rejects(fetchDeployedAsset('https://review.example/opf-editor/manifest.json', noWait), new RegExp(`HTTP 200 without redirect; GET saw headers HTTP ${status}`));
    assert.equal(calls, 4, `${status}: four attempts, then the check fails`);
    t.mock.restoreAll();
  }
});

test('the failure names the status and Location each attempt saw', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, {status: 308, headers: {location: '/opf-editor/fonts/a/'}}));
  await assert.rejects(
    fetchDeployedAsset('https://review.example/opf-editor/fonts/a.ttf', {method: 'HEAD', attempts: 2, ...noWait}),
    {message: 'https://review.example/opf-editor/fonts/a.ttf: deployed asset must answer HTTP 200 without redirect; HEAD saw headers HTTP 308 Location /opf-editor/fonts/a/; headers HTTP 308 Location /opf-editor/fonts/a/ (2 attempts)'},
  );
});

test('a transient status or network error is retried with backoff until the asset answers 200', async t => {
  const answers = [() => new Response('busy', {status: 503}), () => { throw new TypeError('fetch failed'); }, () => new Response('font', {status: 200})];
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => answers[calls++]());
  const waits = [];
  const response = await fetchDeployedAsset('https://review.example/opf-editor/fonts/a.ttf', {sleep: async milliseconds => { waits.push(milliseconds); }});
  assert.equal(await response.text(), 'font');
  assert.equal(calls, 3);
  assert.deepEqual(waits, [1000, 2000]);
});

test('fetch refusal and timeout remain failures', async t => {
  t.mock.method(globalThis, 'fetch', async () => {throw new TypeError('redirect or timeout refused');});
  await assert.rejects(fetchDeployedAsset('https://review.example/opf-editor/manifest.json', noWait), /TypeError: redirect or timeout refused/);
});

// A successful header is not a successful asset until its complete body arrives.
test('a 200 body timeout exhausts the original four transport attempts', async t => {
  const timeout = new DOMException('controlled body deadline', 'TimeoutError');
  const controllers = [], waits = [], calls = [];
  t.mock.method(AbortSignal, 'timeout', milliseconds => {
    assert.equal(milliseconds, 30_000);
    const controller = new AbortController(); controllers.push(controller); return controller.signal;
  });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({url: url.href, options});
    const controller = controllers.at(-1);
    return new Response(new ReadableStream({start(body) {
      body.enqueue(new TextEncoder().encode('partial'));
      options.signal.addEventListener('abort', () => body.error(options.signal.reason), {once: true});
      queueMicrotask(() => controller.abort(timeout));
    }}), {status: 200});
  });
  await assert.rejects(fetchDeployedAsset('https://review.example/opf-editor/runtime.js', {sleep: async ms => {waits.push(ms);}}), error => {
    assert.ok(error.message.includes('https://review.example/opf-editor/runtime.js'));
    assert.match(error.message, /GET saw body TimeoutError/);
    assert.match(error.message, /\(4 attempts\)/);
    assert.equal(error.cause, timeout);
    return true;
  });
  assert.equal(calls.length, 4); assert.deepEqual(waits, [1000, 2000, 4000]);
  assert.ok(calls.every(call => call.options.redirect === 'manual' && call.options.cache === 'no-store'));
});

test('a 200 partial-body error retries and returns only complete recovered bytes', async t => {
  let calls = 0; const waits = [];
  t.mock.method(globalThis, 'fetch', async () => {
    if (++calls === 1) return new Response(new ReadableStream({start(body) {
      body.enqueue(new TextEncoder().encode('wrong partial'));
      queueMicrotask(() => body.error(new TypeError('controlled stream reset')));
    }}), {status: 200});
    return new Response('complete exact bytes', {status: 200, headers: {'content-type': 'application/javascript'}});
  });
  const response = await fetchDeployedAsset('https://review.example/opf-editor/runtime.js', {sleep: async ms => {waits.push(ms);}});
  assert.equal(await response.text(), 'complete exact bytes');
  assert.equal(response.headers.get('content-type'), 'application/javascript');
  assert.equal(calls, 2); assert.deepEqual(waits, [1000]);
});

test('HEAD never consumes a response body and unsuccessful bodies are cancelled', async t => {
  let cancelled = 0, calls = 0;
  const head = {status: 200, ok: true, headers: new Headers(), body: null, arrayBuffer() {assert.fail('HEAD has no body read');}};
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    calls++; assert.equal(options.method, 'HEAD'); return head;
  });
  assert.equal(await fetchDeployedAsset('https://review.example/font.ttf', {method: 'HEAD'}), head);
  assert.equal(calls, 1);
  t.mock.restoreAll();
  t.mock.method(globalThis, 'fetch', async () => new Response(new ReadableStream({cancel() {cancelled++;}}), {status: 503}));
  await assert.rejects(fetchDeployedAsset('https://review.example/font.ttf', {attempts: 2, ...noWait}), /HTTP 503/);
  assert.equal(cancelled, 2);
});


test('failed GET bodies retain cancellation and phase-labelled cause', async t => {
  const cause = new TypeError('partial body failed'); let cancelled = 0, calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return {status: 200, body: {async cancel() {cancelled++;}}, async arrayBuffer() {throw cause;}};
  });
  await assert.rejects(fetchDeployedAsset('https://review.example/a.wasm', {attempts: 2, ...noWait}), error => {
    assert.ok(error.message.includes('https://review.example/a.wasm'));
    assert.match(error.message, /GET saw body TypeError: partial body failed/);
    assert.equal(error.cause, cause); return true;
  });
  assert.equal(calls, 2); assert.equal(cancelled, 2);
});

const packageRecord = {name: '@openpresentation/opf', version: '0.33.0', integrity: 'sha512-exact', tarball: 'https://registry.npmjs.org/@openpresentation/opf/-/opf-0.33.0.tgz'};
test('registry header errors name URL/method/phase/cause with unchanged fetch defaults', async t => {
  const cause = new DOMException('controlled registry failure', 'TimeoutError'); let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++; assert.equal(url.href, 'https://registry.npmjs.org/%40openpresentation%2Fopf/0.33.0');
    assert.equal(options, undefined, 'no new signal, deadline, redirect or retry policy'); throw cause;
  });
  await assert.rejects(verifyRegistryPackage(packageRecord), error => {
    assert.ok(error.message.includes('https://registry.npmjs.org/%40openpresentation%2Fopf/0.33.0: GET headers'));
    assert.equal(error.cause, cause); return true;
  });
  assert.equal(calls, 1);
});

test('invalid registry JSON and metadata remain contextual single-request failures', async t => {
  for (const [body, phase] of [['{broken', 'JSON'], [JSON.stringify({dist: {...packageRecord, integrity: 'wrong'}}), 'metadata'], [JSON.stringify({dist: {...packageRecord, tarball: 'https://other.example/wrong.tgz'}}), 'metadata']]) {
    let calls = 0;
    t.mock.method(globalThis, 'fetch', async () => {calls++; return new Response(body);});
    await assert.rejects(verifyRegistryPackage(packageRecord), error => {
      assert.ok(error.message.includes(': GET ' + phase + ' failed:'));
      assert.ok(error.cause instanceof Error); return true;
    });
    assert.equal(calls, 1); t.mock.restoreAll();
  }
});

test('complete deployed invalid JSON and mismatched manifest/hash fail once without transport retries', async t => {
  for (const [body, operation, phase] of [
    ['{broken', () => verifyDeployedJson('https://review.example/manifest.json', {}), 'JSON'],
    ['{"wrong":true}', () => verifyDeployedJson('https://review.example/manifest.json', {exact: true}), 'JSON'],
    ['complete wrong bytes', () => verifyDeployedHash('https://review.example/a.js', '0'.repeat(64), 'a.js'), 'SHA-256'],
  ]) {
    let calls = 0;
    t.mock.method(globalThis, 'fetch', async () => {calls++; return new Response(body);});
    await assert.rejects(operation(), error => {
      assert.ok(error.message.includes('https://review.example/'));
      assert.ok(error.message.includes(': GET ' + phase + ' failed:'));
      assert.ok(error.cause instanceof Error); return true;
    });
    assert.equal(calls, 1, 'complete but invalid content is not a transport retry'); t.mock.restoreAll();
  }
});

test('exact registry metadata, deployed JSON and deployed hash still pass', async t => {
  let calls = 0;
  const exact = 'complete exact bytes';
  t.mock.method(globalThis, 'fetch', async url => {
    calls++;
    return new Response(url.host === 'registry.npmjs.org' ? JSON.stringify({dist: {integrity: packageRecord.integrity, tarball: packageRecord.tarball}}) : url.pathname.endsWith('.json') ? '{"exact":true}' : exact);
  });
  await verifyRegistryPackage(packageRecord);
  await verifyDeployedJson('https://review.example/manifest.json', {exact: true});
  await verifyDeployedHash('https://review.example/a.js', createHash('sha256').update(exact).digest('hex'), 'a.js');
  assert.equal(calls, 3);
});


test('registry HTTP 200 JSON-body timeout is labelled with exact cause and no new request options', async t => {
  const cause = new DOMException('controlled registry JSON body deadline', 'TimeoutError'); let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++; assert.equal(url.href, 'https://registry.npmjs.org/%40openpresentation%2Fopf/0.33.0');
    assert.equal(options, undefined, 'registry transport policy is unchanged');
    return new Response(new ReadableStream({start(body) {
      body.enqueue(new TextEncoder().encode('{"dist":'));
      queueMicrotask(() => body.error(cause));
    }}), {status: 200});
  });
  await assert.rejects(verifyRegistryPackage(packageRecord), error => {
    assert.ok(error.message.includes('https://registry.npmjs.org/%40openpresentation%2Fopf/0.33.0: GET JSON failed: TimeoutError'));
    assert.equal(error.cause, cause); return true;
  });
  assert.equal(calls, 1);
});
