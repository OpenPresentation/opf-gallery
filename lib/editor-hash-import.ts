// Hand-off of a whole OPF deck to /editor through the URL fragment: `#opf=<base64url(gzip(JSON))>`.
// The fragment is never sent to a server, so the deck stays in the browser. The format matches the
// pptx.dev Inspector share link and the openpresentation.org "Open in editor" link.

/** Largest decoded deck the editor accepts from a link. */
export const MAX_HASH_IMPORT_BYTES = 2_000_000;

/** Read the `opf` value from a location hash (`#opf=...`), or null. */
export function readOpfHashValue(hash: string): string | null {
  const value = new URLSearchParams(hash.replace(/^#/, "")).get("opf");
  return value && /^[A-Za-z0-9_-]+$/.test(value) ? value : null;
}

/** Decode a fragment value to the deck's JSON text, or null when it is not gzip + base64url text within the size limit. */
export async function decodeOpfHashValue(value: string): Promise<string | null> {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      total += chunk.byteLength;
      if (total > MAX_HASH_IMPORT_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(chunk);
    }
    const joined = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      joined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(joined);
    JSON.parse(text);
    return text;
  } catch {
    return null;
  }
}
