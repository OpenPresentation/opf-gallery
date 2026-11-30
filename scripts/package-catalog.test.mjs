import assert from 'node:assert/strict';
import test from 'node:test';
import { canonicalRedirects, LAYOUT_DISPLAY_FIELDS, mergeDisplayRecords } from '../lib/package-catalog.mjs';

test('site metadata cannot replace the package region list, description or preview contract', () => {
  const records = { cover: { name: 'Cover', direction: 'column', regions: [{ name: 'title' }], description: 'Package copy', preview: { vectorSrc: 'package.svg' } } };
  const items = mergeDisplayRecords(records, { cover: { category: 'Opening' } }, LAYOUT_DISPLAY_FIELDS);
  assert.equal(items[0].category, 'Opening');
  assert.equal(items[0].description, 'Package copy');
  assert.deepEqual(items[0].regions, [{ name: 'title' }]);
  assert.equal(records.cover.category, undefined);
  for (const field of ['direction', 'regions', 'description', 'preview', 'id']) {
    assert.throws(() => mergeDisplayRecords(records, { cover: { [field]: 'override' } }, LAYOUT_DISPLAY_FIELDS), /cannot own record field/);
  }
  assert.throws(() => mergeDisplayRecords(records, { missing: {} }, LAYOUT_DISPLAY_FIELDS), /unknown catalog id/);
  assert.throws(() => mergeDisplayRecords(records, {cover:{name:'Shadow'}}, ['name']), /cannot own record field/);
});

test('historical web links resolve directly without retaining removed catalog ids', () => {
  assert.deepEqual(canonicalRedirects(['cover', 'text'], { title: 'cover', 'text-1x': 'text' }, { 'title-slide': 'title' }), {
    title: 'cover', 'text-1x': 'text', 'title-slide': 'cover',
  });
  assert.throws(() => canonicalRedirects(['cover'], { a: 'b', b: 'a' }), /cycle/);
  assert.throws(() => canonicalRedirects(['cover'], { a: 'missing' }), /no surviving target/);
  assert.deepEqual(canonicalRedirects(['cover'], { cover: 'missing' }), {});
});
