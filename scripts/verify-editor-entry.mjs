import { SITE_URL } from "../lib/gallery-site.mjs";
import assert from 'node:assert/strict';

const base = process.env.GALLERY_BASE ?? SITE_URL;
const query = '?entry=direct&label=OPF%20editor';
for (const pathname of ['/opf-editor', '/opf-editor/', '/opf-editor/index.html']) {
  const response = await fetch(new URL(pathname + query, base));
  assert.equal(response.status, 200, pathname);
  const finalUrl = new URL(response.url);
  assert.equal(finalUrl.pathname, '/opf-editor/index.html', pathname);
  assert.equal(finalUrl.searchParams.get('entry'), 'direct');
  assert.equal(finalUrl.searchParams.get('label'), 'OPF editor');
  const html = await response.text();
  const script = html.match(/<script\b[^>]*src="([^"]+)"[^>]*>/)?.[1];
  const stylesheet = html.match(/<link\b[^>]*href="([^"]+\.css[^"]*)"[^>]*>/)?.[1];
  assert.ok(script && stylesheet, 'Editor must declare its script and stylesheet');
  for (const [asset, type] of [[script, /javascript/], [stylesheet, /text\/css/]]) {
    const url = new URL(asset, finalUrl);
    assert.equal(url.pathname.startsWith('/opf-editor/'), true, url.href);
    const resource = await fetch(url);
    assert.equal(resource.status, 200, url.href);
    assert.match(resource.headers.get('content-type') ?? '', type, url.href);
  }
}
const wrapper = await fetch(new URL('/editor', base));
assert.equal(wrapper.status, 200);
assert.match(await wrapper.text(), /<iframe\b[^>]*src="\/opf-editor\/index\.html"/);
console.log('Editor entry URLs passed: both directory forms, canonical page, query preservation, JavaScript/CSS loading and public editor iframe.');
