// Counts of what people use: the files they download, the snippets they copy and the words they search for. The pages post
// them to /api/usage (lib/analytics.ts), and a search by an agent is counted from its request to /api/pictures. They go to
// the REGISTRY_HITS dataset with an index that starts with "use:". No cookie, address, browser or visitor id is kept, so
// two counts can never be tied to one person. The queries are in docs/cloudflare.md, "What people use".
import type { AnalyticsEngineDataset } from "./registry-hits";

export const USAGE_PATH = "/api/usage";
const KINDS = ["download", "copy", "search"] as const;
const MAX_BODY = 1024;

export interface Usage { kind: (typeof KINDS)[number]; page: string; item: string; results?: number }

/** The words of a search without what could name a person: addresses, links and long numbers are left out. */
export function searchWords(text: string): string {
  return text.toLowerCase().split(/\s+/).filter((word) => !/@|:\/\/|www\./.test(word)).join(" ")
    .replace(/\+?\d[\d\s().-]{5,}\d/g, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
}

export function readUsage(value: unknown): Usage | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { kind, page, item, results } = value as Record<string, unknown>;
  if (!KINDS.includes(kind as Usage["kind"]) || typeof page !== "string" || typeof item !== "string") return undefined;
  if (!/^\/[\w/.-]{0,150}$/.test(page)) return undefined;
  const name = kind === "search" ? searchWords(item) : /^[\w:./ -]{1,150}$/.test(item) ? item : "";
  if (name.length < 2) return undefined;
  const counted = typeof results === "number" && Number.isInteger(results) && results >= 0 ? results : undefined;
  return { kind: kind as Usage["kind"], page, item: name, results: counted };
}

/** One row: blobs are the page, the file or the words, and who asked (site or api); the double is the number of results, -1 when unknown. */
export function writeUsage(usage: Usage, from: "site" | "api", dataset: AnalyticsEngineDataset | undefined): void {
  try {
    dataset?.writeDataPoint({ blobs: [usage.page, usage.item, from], doubles: [usage.results ?? -1], indexes: [`use:${usage.kind}`] });
  } catch {
    // Counting must never break a response.
  }
}

/** Answers a POST to /api/usage. Only pages of this site may count, and a wrong body is ignored. */
export async function countUsage(request: Request, dataset: AnalyticsEngineDataset | undefined): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { ...headers, Allow: "POST" } });
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403, headers });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return new Response(null, { status: 413, headers });
  const body = await request.text().catch(() => "");
  if (body.length <= MAX_BODY) {
    try {
      const usage = readUsage(JSON.parse(body));
      if (usage) writeUsage(usage, "site", dataset);
    } catch {
      // Not JSON: nothing to count.
    }
  }
  return new Response(null, { status: 204, headers });
}

/** Counts an agent's search. The site's own search box also asks /api/pictures, once for each pause in typing, and counts itself. */
export async function countPictureSearch(request: Request, response: Response, dataset: AnalyticsEngineDataset | undefined): Promise<void> {
  if (!dataset || request.method !== "GET" || response.status !== 200 || request.headers.get("sec-fetch-site") === "same-origin") return;
  const total = await response.json().then((answer) => (answer as { total?: number }).total, () => undefined);
  const usage = readUsage({ kind: "search", page: "/api/pictures", item: new URL(request.url).searchParams.get("q") ?? "", results: total });
  if (usage) writeUsage(usage, "api", dataset);
}
