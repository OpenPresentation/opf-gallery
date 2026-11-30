import assert from 'node:assert/strict';

const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

/**
 * Require HTTP 200 from the requested host without redirects. A GET succeeds
 * only after its complete body arrives within the original 30-second attempt.
 * Transport failures retry at most four times with 1/2/4-second backoff. JSON,
 * metadata and hash validation stay outside this retry boundary.
 */
export async function fetchDeployedAsset(input, {method = 'GET', attempts = 4, backoff = attempt => 1000 * 2 ** attempt, sleep = wait} = {}) {
  const url = new URL(input);
  const seen = [];
  let lastCause;
  for (let attempt = 0; attempt < attempts; attempt++) {
    let response, phase = 'headers';
    try {
      response = await fetch(url, {method, redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(30_000)});
      if (response.status === 200) {
        if (method === 'HEAD') return response;
        phase = 'body';
        const bytes = await response.arrayBuffer();
        // Return the verified complete transport, detached from its old deadline.
        return new Response(bytes, {status: response.status, statusText: response.statusText, headers: response.headers});
      }
      const location = response.headers.get('location');
      lastCause = new Error('HTTP ' + response.status + (location ? ' Location ' + location : ''));
      seen.push(phase + ' ' + lastCause.message);
      await response.body?.cancel();
    } catch (cause) {
      lastCause = cause;
      seen.push(phase + ' ' + (cause?.name ?? 'Error') + ': ' + (cause?.message ?? cause));
      // Best effort: a failed/locked reader may already have closed the stream.
      try { await response?.body?.cancel(); } catch {}
    }
    if (attempt < attempts - 1) await sleep(backoff(attempt));
  }
  const message = url.href + ': deployed asset must answer HTTP 200 without redirect; ' + method + ' saw ' + seen.join('; ') + ' (' + attempts + ' attempts)';
  const failure = new assert.AssertionError({message});
  failure.cause = lastCause;
  throw failure;
}
