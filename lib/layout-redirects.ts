import layoutRedirectData from "../data/layout-redirects.json";

/**
 * Layout slugs removed by FA-16 (the 24 FF-52 deprecated aliases and the two `list-6x-heading` layouts that composed
 * exactly like their `list-6x` siblings) mapped to their replacement slug. OPF core is pre-v1 and keeps no aliases, so the
 * catalog has no record for them; only these web URLs keep working.
 */
export const removedLayoutSlugs: Readonly<Record<string, string>> = layoutRedirectData.redirects;

export interface LayoutRedirect {
  source: string;
  destination: string;
  permanent: true;
  missing?: { type: "header"; key: "accept"; value: string }[];
}

/** Permanent redirects for removed layout pages, registry descriptors and preview images. */
export function layoutRedirects(): LayoutRedirect[] {
  return Object.entries(removedLayoutSlugs).flatMap(([slug, replacement]) => [
    { source: `/layouts/${slug}`, destination: replacement ? `/layouts/${replacement}` : "/layouts", permanent: true as const,
      missing: [{ type: "header" as const, key: "accept", value: ".*application/json.*" }], },
    ...(replacement ? [{
      source: `/registry/layouts/${slug}.json`,
      destination: `/registry/layouts/${replacement}.json`,
      permanent: true as const,
    }, {
      source: `/layout-previews/${slug}.svg`,
      destination: `/layout-previews/${replacement}.svg`,
      permanent: true as const,
    }] : []),

  ]);
}
