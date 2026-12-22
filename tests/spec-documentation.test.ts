import {createHash} from 'node:crypto';
import {describe, expect, it} from 'vitest';
import reference from '../data/opf-spec.json';
import sitePackage from '../package.json';
import corePackage from '@openpresentation/opf/package.json';
import {schemas} from '@openpresentation/opf/schemas';
import currentDescriptions from './fixtures/spec-documentation-current-descriptions.json';
import manifest from '../public/opf-editor/manifest.json';
import authority from './fixtures/spec-documentation-authority.json';
import legacyFinding from './fixtures/spec-documentation-legacy-annotations.json';
import {specDocumentationFields} from '../lib/spec-documentation.mjs';
const stable = (value: unknown) => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

// Restore only the explicitly recorded description changes and annotations. The
// unchanged historical hashes below reject every unrelated schema/field delta.
function applyDescriptions(target: any, key: 'previous' | 'current') {
  for (const change of currentDescriptions.descriptions) {
    // The old listBullet description belongs only to the retired field. Applying
    // it to design.list.bullet would overwrite the new field's own documentation.
    if (change.field?.path === '/$defs/Design/properties/listBullet' &&
        !Object.hasOwn(target.schemas.presentation.$defs.Design.properties, 'listBullet')) continue;
    const parent = change.schemaPath.slice(0, -1).reduce((node, part) => node[part], target.schemas);
    parent[change.schemaPath.at(-1)!] = change[key];
    if (change.field) target.fields.find((field: any) => field.schema === change.field!.schema && field.path === change.field!.path)!.description = change[key];
  }
}
const legacyReference = structuredClone(reference);
legacyReference.schemaDigest = authority.schemaDigest;
applyDescriptions(legacyReference, 'previous');
legacyReference.schemas.presentation.properties.filename.description = authority.description.published;
Object.assign(legacyReference.schemas.finding, legacyFinding);
legacyReference.fields.find(field => field.schema === 'presentation' && field.path === authority.pointer)!.description = authority.description.published;
const legacyManifest = structuredClone(manifest);
Object.assign(legacyManifest.packages.find(item => item.name === authority.published.name)!, authority.published);

describe('one canonical filename documentation display correction', () => {
  it('documents the nested list bullet from the installed 0.38 schema', () => {
    const defs = reference.schemas.presentation.$defs;
    expect(defs.Design.properties).not.toHaveProperty('listBullet');
    expect(defs.Design.properties.list.$ref).toBe('#/$defs/DesignList');
    const fields = reference.fields.filter(field => field.schema === 'presentation');
    expect(fields.some(field => field.path === '/$defs/Design/properties/listBullet')).toBe(false);
    const bullets = fields.filter(field => field.path === '/$defs/DesignList/properties/bullet');
    expect(bullets).toHaveLength(1);
    expect(schemas.presentation.$defs.DesignList).toHaveProperty('properties.bullet.description', bullets[0].description);
  });
  it('leaves the exact declared and installed current Core schema payload unchanged', () => {
    expect(manifest.packages.find(item => item.name === authority.published.name)?.version).toBe(sitePackage.dependencies['@openpresentation/opf']);
    expect(corePackage.version).toBe(sitePackage.dependencies['@openpresentation/opf']);
    expect(reference.schemas).toEqual(schemas);
    expect(specDocumentationFields(reference, manifest)).toBe(reference.fields);
    // Derived from the installed core, not pinned by hand: a core release that changes a schema (0.26.2 added finding suggestions) moves the digest
    // and the field model together with the vendored reference, and `reference.schemas` equals the installed schemas above.
    expect(reference.schemaDigest).toBe(hash(JSON.stringify(schemas)));
    expect(reference.fieldCount).toBe(reference.fields.length);
    expect(reference.schemas.presentation.properties.filename.description).toBe(authority.description.canonical);
    expect(reference.schemas.finding.title).toBe('Validation results');
    expect(reference.schemas.finding.description).toBe('Errors, warnings and suggested fixes.');
    const canonicalReference = structuredClone(legacyReference);
    applyDescriptions(canonicalReference, 'current');
    const canonicalFields = canonicalReference.fields;
    canonicalFields.find(field => field.schema === 'presentation' && field.path === authority.pointer)!.description = authority.description.canonical;
    expect(reference.fields).toEqual(canonicalFields);
    for (const name of Object.keys(authority.schemas)) {
      const expected = structuredClone(canonicalReference.schemas[name as keyof typeof reference.schemas]);
      if (name === 'presentation') (expected as typeof reference.schemas.presentation).properties.filename.description = authority.description.canonical;
      if (name === 'finding') Object.assign(expected, {title: 'Validation results', description: 'Errors, warnings and suggested fixes.'});
      expect(reference.schemas[name as keyof typeof reference.schemas]).toEqual(expected);
    }
  });
  it('changes exactly one displayed description and preserves every raw schema/field/enum', () => {
    const raw = structuredClone(legacyReference), identity = structuredClone(legacyManifest);
    const fields = specDocumentationFields(legacyReference, legacyManifest);
    const changes = fields.flatMap((field, i) => JSON.stringify(field) === JSON.stringify(legacyReference.fields[i]) ? [] : [i]);
    expect(changes).toHaveLength(1);
    const index = changes[0];
    expect(fields[index].schema).toBe('presentation');
    expect(fields[index].path).toBe('/properties/filename');
    expect(fields[index].description).toBe(authority.description.canonical);
    expect({...fields[index], description: authority.description.published}).toEqual(legacyReference.fields[index]);
    expect(legacyReference).toEqual(raw);
    expect(legacyManifest).toEqual(identity);
    for (let i = 0; i < fields.length; i++) if (i !== index) expect(fields[i]).toBe(legacyReference.fields[i]);
  });
  // RR-96: the vendored reference is the core 0.25 payload (791 fields), so the 13-schema/772-field Core 0.20.1 evidence can no
  // longer be rebuilt from it. The recorded hashes stay in fixtures/spec-documentation-authority.json; the correction below
  // still applies to exactly that 0.20.1 identity and to nothing else.
  for (const [label, mutate] of [
    ['future core version', (_r: any, m: any) => m.packages.find((p: any) => p.name === '@openpresentation/opf').version = '0.20.2'],
    ['unknown artifact integrity', (_r: any, m: any) => m.packages.find((p: any) => p.name === '@openpresentation/opf').integrity += 'x'],
    ['duplicate core identity', (_r: any, m: any) => m.packages.push(m.packages.find((p: any) => p.name === '@openpresentation/opf'))],
    ['already canonical raw prose', (r: any) => r.schemas.presentation.properties.filename.description = authority.description.canonical],
    ['unknown raw prose', (r: any) => r.schemas.presentation.properties.filename.description += ' changed'],
    ['missing filename field', (r: any) => r.fields = r.fields.filter((field: any) => field.path !== '/properties/filename')],
    ['duplicate filename field', (r: any) => r.fields.push(r.fields.find((field: any) => field.path === '/properties/filename'))],
  ] as const) {
    it(`leaves ${label} untouched`, () => {
      const raw = structuredClone(legacyReference), identity = structuredClone(legacyManifest);
      mutate(raw, identity);
      expect(specDocumentationFields(raw, identity)).toBe(raw.fields);
    });
  }
  it('leaves unknown field prose and unrelated package versions untouched', () => {
    const raw = structuredClone(legacyReference), identity = structuredClone(legacyManifest);
    const target = raw.fields.find(field => field.schema === 'presentation' && field.path === '/properties/filename')!;
    target.description = 'Future authored field description';
    identity.packages.find(item => item.name === '@openpresentation/opf-editor')!.version = '0.20.1';
    identity.packages.find(item => item.name === '@openpresentation/opf-pptx')!.version = '0.20.2';
    expect(specDocumentationFields(raw, identity)).toEqual(raw.fields);
    expect(specDocumentationFields(legacyReference, identity)).toEqual(specDocumentationFields(legacyReference, legacyManifest));
  });
});
