// Display-only correction from immutable canonical OPF source #675; no raw payload mutation.
export const filenameDocumentationSource = "https://github.com/OpenPresentation/opf/blob/0a0935977150d8d466a7ba0e5017454f1027f2d9/spec/schemas/opf.schema.json";
const publishedCore = {
  "name": "@openpresentation/opf",
  "version": "0.20.1",
  "tarball": "https://registry.npmjs.org/@openpresentation/opf/-/opf-0.20.1.tgz",
  "integrity": "sha512-rQdrzEh/wYOtXnOqB0FYTNEkutnR3VCw63WZ5ONgfWBIuWDcTj63dXfR/Ng6CBlQwkdMlWLSKvHsBPaloUeUcw=="
};
const legacyDescription = "Optional base filename for exports (without extension). The opf CLI (render, export) and the editor strip a trailing .pptx, .pdf, .png, or .svg (case-insensitive) and append the target format's extension. When omitted, they slugify name; with no usable name the CLI uses the input file name and the editor uses 'presentation'. See /docs/opf for full validation rules.";
const canonicalDescription = legacyDescription.replace('CLI (render, export)', 'CLI (convert)');

/** Server-page projection; future or unfamiliar payloads retain their authored copy.
 * @template {{schema:string,path:string,name:string,description:string}} Field
 * @param {{fields:Field[],schemas?:{presentation?:{properties?:{filename?:{description?:string}}}}}} reference
 * @param {{packages:{name:string,version:string,tarball:string,integrity:string}[]}} manifest
 * @returns {Field[]}
 */
export function specDocumentationFields(reference, manifest) {
  const cores = manifest.packages.filter(item => item.name === publishedCore.name);
  const core = cores[0];
  if (cores.length !== 1 || !Object.entries(publishedCore).every(([key, value]) => core[key] === value)
      || reference.schemas?.presentation?.properties?.filename?.description !== legacyDescription) return reference.fields;
  const targets = reference.fields.filter(field => field.schema === 'presentation' && field.path === '/properties/filename' && field.name === 'filename');
  if (targets.length !== 1 || targets[0].description !== legacyDescription) return reference.fields;
  return reference.fields.map(field => field === targets[0] ? {...field, description: canonicalDescription} : field);
}
