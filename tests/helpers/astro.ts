// Test helpers for the Astro pages and endpoints: render a page or component to HTML with the Astro container (React
// components included, as the build renders them), and call an endpoint's GET with a minimal context.
import { getContainerRenderer } from "@astrojs/react";
import type { APIContext } from "astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { loadRenderers } from "astro:container";

let container: Promise<AstroContainer> | undefined;

function getContainer() {
  container ??= (async () => {
    const renderers = await loadRenderers([getContainerRenderer()]);
    return AstroContainer.create({ renderers });
  })();
  return container;
}

/** Renders an .astro page or component to HTML, with route params and props. */
export async function renderAstro(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: any,
  options: { params?: Record<string, string>; props?: Record<string, unknown>; url?: string } = {},
): Promise<string> {
  return (await getContainer()).renderToString(component, {
    params: options.params,
    props: options.props,
    request: options.url ? new Request(options.url) : undefined,
  });
}

// Astro serializes island props as [type, value] pairs: 0 a plain value (objects hold pairs again), 1 an array of pairs.
function revive(pair: unknown): unknown {
  if (!Array.isArray(pair)) return pair;
  const [type, value] = pair as [number, unknown];
  if (type === 1) return (value as unknown[]).map(revive);
  if (type === 0 && value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, revive(v)]));
  }
  return value;
}

/** The props an island was hydrated with, by a fragment of its component URL (e.g. "layouts-grid"). */
export function islandProps(html: string, component: string): Record<string, unknown> | undefined {
  for (const match of html.matchAll(/<astro-island\b[^>]*>/g)) {
    const tag = match[0];
    if (!tag.includes(component)) continue;
    const raw = /\sprops="([^"]*)"/.exec(tag)?.[1];
    if (raw === undefined) return {};
    const json = raw.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    const parsed = JSON.parse(json) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, revive(v)]));
  }
  return undefined;
}

/** The context an endpoint's GET reads (params, url, request). */
export function apiContext(url: string, params: Record<string, string> = {}): APIContext {
  return { url: new URL(url), request: new Request(url), params, site: new URL("https://opf.gallery") } as unknown as APIContext;
}
