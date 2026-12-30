import { MAX_HASH_IMPORT_BYTES } from "@/lib/editor-hash-import";

/** The editor's address with a whole deck in its fragment, which never reaches a server (lib/editor-hash-import.ts reads it). */
export async function deckEditorUrl(json: string): Promise<string | undefined> {
  const bytes = new TextEncoder().encode(JSON.stringify(JSON.parse(json)));
  if (bytes.byteLength > MAX_HASH_IMPORT_BYTES) return undefined;
  const packed = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  let binary = "";
  for (const byte of packed) binary += String.fromCharCode(byte);
  return `/editor#opf=${btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
