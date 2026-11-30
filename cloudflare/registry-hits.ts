// Server-side registry hit analytics (was proxy.ts, the Next.js middleware): every GET of /registry.json, a registry
// descriptor, an /api/*.json endpoint or /llms.txt is logged and written to the REGISTRY_HITS Analytics Engine dataset
// (blobs: path, UA class, referrer host, dimension; index: dimension or path). It never changes or delays the response.
import { classifyUserAgent } from "../lib/ua-class";

export interface AnalyticsEngineDataset {
  writeDataPoint(point: { blobs?: string[]; indexes?: string[]; doubles?: number[] }): void;
}

export interface RegistryHit {
  path: string;
  dimension: string | null;
}

export function getRegistryHit(pathname: string, method: string): RegistryHit | undefined {
  if (method !== "GET") return undefined;
  if (pathname === "/registry.json" || pathname === "/llms.txt") return { path: pathname, dimension: null };
  const apiMatch = pathname.match(/^\/api\/([^/]+)\.json$/);
  if (apiMatch) return { path: pathname, dimension: apiMatch[1] };
  const registryMatch = pathname.match(/^\/registry\/([^/]+)\/[^/]+\.json$/);
  if (registryMatch) return { path: pathname, dimension: registryMatch[1] };
  return undefined;
}

function getReferrerHost(referrer: string | null) {
  if (!referrer) return null;
  try {
    return new URL(referrer).hostname;
  } catch {
    return null;
  }
}

export function recordRegistryHit(request: Request, dataset: AnalyticsEngineDataset | undefined): void {
  const hit = getRegistryHit(new URL(request.url).pathname, request.method);
  if (!hit) return;
  const properties = {
    path: hit.path,
    ua_class: classifyUserAgent(request.headers.get("user-agent")),
    referrer_host: getReferrerHost(request.headers.get("referer")),
    dimension: hit.dimension,
  };
  console.info(`phase_c_registry_hit ${JSON.stringify({ event: "registry_hit", ...properties })}`);
  try {
    dataset?.writeDataPoint({
      blobs: [properties.path, properties.ua_class, properties.referrer_host ?? "", properties.dimension ?? ""],
      indexes: [properties.dimension ?? properties.path],
    });
  } catch {
    // Analytics must never break a response.
  }
}
