// The maps of /maps lie in the public picture store (docs/picture-store.md) under names that hold their hash. Decks, other sites and
// our services know a map as /libraries/opf-maps/<id>.svg, so that address keeps answering with the file: a redirect would
// break clients that follow none, such as openpresentation.com.
import list from "../data/maps/list.json";

const STORE = "https://media.opf.gallery/opf-maps/";
const hashes = new Map(list.map(({ id, hash }) => [id, hash]));

export function storedMapUrl(pathname: string): string | undefined {
  const id = /^\/libraries\/opf-maps\/([a-z0-9-]+)\.svg$/.exec(pathname)?.[1];
  const hash = id && hashes.get(id);
  return hash ? `${STORE}${id}.${hash}.svg` : undefined;
}

export async function serveStoredMap(request: Request, pathname: string, read: typeof fetch = fetch): Promise<Response | undefined> {
  const url = storedMapUrl(pathname);
  if (!url) return undefined;
  const headers = new Headers();
  const known = request.headers.get("If-None-Match");
  if (known) headers.set("If-None-Match", known);
  const stored = await read(url, { method: request.method, headers });
  if (stored.status !== 200 && stored.status !== 304) {
    await stored.body?.cancel();
    return new Response("The map could not be read. Try again.\n", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  // The store's other headers are its own; the Worker adds the ones of every library picture.
  const kept = new Headers();
  for (const name of ["ETag", "Last-Modified", "Content-Length"]) { const value = stored.headers.get(name); if (value) kept.set(name, value); }
  return new Response(stored.body, { status: stored.status, headers: kept });
}
