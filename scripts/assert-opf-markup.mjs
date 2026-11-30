import { validate } from '@openpresentation/opf/validator';

const ENTITIES = { quot: '"', apos: "'", amp: '&', lt: '<', gt: '>' };

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|quot|apos|amp|lt|gt);/gi, (_, entity) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(Number(entity.slice(1)));
    return ENTITIES[entity.toLowerCase()];
  });
}

/** The copyable OPF Config block of a catalog detail page: the first `<pre><code>` after the snippet heading. */
function snippetCodeBlock(html) {
  const heading = html.indexOf('id="opf-snippet-heading"');
  const code = heading < 0 ? null : html.slice(heading).match(/<pre\b[^>]*>\s*<code\b[^>]*>([\s\S]*?)<\/code>/i)?.[1];
  return code ? decodeEntities(code) : null;
}

/**
 * The portable-OPF block of a layout detail page. The page renders the document in an inspector with a
 * copy button, and publishes the same complete document as the `text` of its JSON-LD CreativeWork, so the
 * block counts only when the inspector, the copy control and that JSON-LD document are all present.
 */
function portableOpfBlock(html) {
  const inspector = html.match(/aria-label="(?:Complete portable|Compact authoring) OPF inspector"/);
  if (!inspector) return null;
  if (!html.includes('aria-label="Copy OPF config snippet to clipboard"')) return null;
  // The inspector lists the document's own `$schema`, so a page that lost the document renders an empty one.
  if (!/&quot;\$schema&quot;:[\s\S]{0,80}openpresentation\.org\/schema\/opf\/v1/.test(html.slice(inspector.index))) return null;
  for (const [, body] of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      continue;
    }
    if (data?.encodingFormat === 'application/json' && typeof data.text === 'string') return data.text;
  }
  return null;
}

/** Extract the OPF document a gallery detail page shows for copying, or throw. */
export function extractOpfMarkup(html, pageUrl) {
  const text = snippetCodeBlock(html) ?? portableOpfBlock(html);
  if (!text) throw new Error(`${pageUrl}: missing OPF Config code block`);
  return JSON.parse(text);
}

export function assertOpfMarkup(html, pageUrl) {
  const document = extractOpfMarkup(html, pageUrl);
  const result = validate(document, { only: ['format'] });
  if (!result.valid) throw new Error(`${pageUrl}: copied OPF is invalid: ${JSON.stringify(result.findings.filter((finding) => finding.severity === 'error'))}`);
  return document;
}
