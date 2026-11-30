// RR-84: the npm catalog owns OPF records; the site owns presentation metadata only.
// Pure adapter so candidate package exports can be qualified before registry publication.
export const LAYOUT_DISPLAY_FIELDS = Object.freeze([
  'label', 'master', 'masterSlideIndex', 'groupHash', 'groupDefault', 'zones',
  'details', 'category', 'spatialCategory', 'contentTypeTags',
]);

/** Merge display-only metadata without allowing it to change the package's record contract. */
export function mergeDisplayRecords(records, overlay, allowedFields) {
  const allowed = new Set(allowedFields);
  for (const [id, fields] of Object.entries(overlay)) {
    if (!Object.hasOwn(records, id)) throw new Error(`Display overlay names unknown catalog id: ${id}`);
    for (const key of Object.keys(fields)) {
      if (!allowed.has(key) || Object.hasOwn(records[id], key)) throw new Error(`Display overlay ${id} cannot own record field: ${key}`);
    }
  }
  return Object.entries(records).map(([id, record]) => ({ ...record, id, ...(overlay[id] ?? {}) }));
}

/** Resolve historical web redirects directly to surviving package ids, refusing cycles or dangling targets. */
export function canonicalRedirects(currentIds, migration, historical = {}) {
  const current = new Set(currentIds);
  const redirects = { ...historical, ...migration };
  const result = {};
  for (const source of Object.keys(redirects)) {
    if (current.has(source)) continue;
    let target = source;
    const seen = new Set();
    while (!current.has(target)) {
      if (seen.has(target)) throw new Error(`Layout redirect cycle at ${target}`);
      seen.add(target);
      target = redirects[target];
      if (!target) throw new Error(`Layout redirect ${source} has no surviving target`);
    }
    result[source] = target;
  }
  return result;
}
