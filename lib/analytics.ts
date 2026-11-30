// Analytics on Cloudflare (D-59: no Vercel).
//
// - Cloudflare Web Analytics (pageviews only): on when PUBLIC_CF_BEACON_TOKEN is set at build time (unset = off).
//   src/layouts/Base.astro adds the beacon.
// - Server-side registry hits go to the REGISTRY_HITS Analytics Engine dataset (cloudflare/registry-hits.ts).
// - Client events (copy, search, CTA): `track()` is kept as the one call site the islands use, so a client event sink can
//   be added without touching them. The Workers build of the Next.js site already dropped these (they were recorded on
//   Vercel only), so today it is a no-op.

export const cfBeaconToken: string | undefined =
  (import.meta.env?.PUBLIC_CF_BEACON_TOKEN as string | undefined)?.trim() || undefined;

export type TrackProperties = Record<string, string | number | boolean | null | undefined>;

/** Client-side custom event; a no-op until a client event sink exists. */
export function track(_event: string, _properties?: TrackProperties): void {}
