// Reads a file of the built site while the Worker answers a request. `astro dev` has no ASSETS files, so there it asks its own server.
interface Assets { fetch(input: string | URL): Promise<Response> }

export async function readSiteFile(path: string, origin: string): Promise<string | undefined> {
  let assets: Assets | undefined;
  if (!import.meta.env.DEV) assets = (await import("cloudflare:workers")).env.ASSETS;
  const response = await (assets ? assets.fetch(new URL(path, origin)) : fetch(new URL(path, origin)));
  if (response.status === 200) return response.text();
  await response.body?.cancel();
  return undefined;
}
