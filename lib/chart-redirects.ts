import chartRedirectData from "../data/chart-redirects.json";

/**
 * Chart slugs removed by FF-22 (the reduction to the chart types
 * OPF renders and exports natively) mapped to their replacement slug.
 */
export const removedChartSlugs: Readonly<Record<string, string>> = chartRedirectData.redirects;

export interface ChartRedirect {
  source: string;
  destination: string;
  permanent: true;
}

/** Permanent redirects for removed chart pages and registry descriptors. */
export function chartRedirects(): ChartRedirect[] {
  return Object.entries(removedChartSlugs).flatMap(([slug, replacement]) => [
    { source: `/charts/${slug}`, destination: `/charts/${replacement}`, permanent: true as const },
    {
      source: `/registry/charts/${slug}.json`,
      destination: `/registry/charts/${replacement}.json`,
      permanent: true as const,
    },
  ]);
}
