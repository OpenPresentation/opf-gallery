// Analytics on Cloudflare (D-59: no Vercel).
//
// - Cloudflare Web Analytics (pageviews only): on when PUBLIC_CF_BEACON_TOKEN is set at build time (unset = off).
//   src/layouts/Base.astro adds the beacon.
// - Server-side registry hits go to the REGISTRY_HITS Analytics Engine dataset (cloudflare/registry-hits.ts).
// - Downloads, copies and searches are posted to the Worker, which counts them without anything about the visitor
//   (cloudflare/usage.ts). A browser that asks not to be tracked sends nothing.

export const cfBeaconToken: string | undefined =
  (import.meta.env?.PUBLIC_CF_BEACON_TOKEN as string | undefined)?.trim() || undefined;

type CountUsage = (kind: "download" | "copy" | "search", item: string, results?: number) => void;
/** Set by the inline script of src/layouts/Base.astro, which also counts every link with a `download` name. */
const count: CountUsage = (...usage) => (window as Window & { countUsage?: CountUsage }).countUsage?.(...usage);

export const countDownload = (file: string) => count("download", file);
export const countCopy = (name: string) => count("copy", name);
/** Called once the visitor stops typing (components/use-counted-search.ts). */
export const countSearch = (words: string, results: number) => count("search", words, results);
