// Ported from app/registry/[category]/[descriptor]/route.ts (D-59): one descriptor per registry item, prerendered to
// /registry/<category>/<slug>.json. The Worker serves them with the registry headers and the canonical Link, and an
// unknown descriptor with the JSON 404 (cloudflare/route-headers.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { REGISTRY_HEADERS, buildRegistryDescriptor, getRegistryStaticParams } from "@/lib/registry";

export const prerender = true;

export const getStaticPaths = (() =>
  getRegistryStaticParams().map(({ category, slug }) => ({ params: { category, descriptor: `${slug}.json` } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const descriptorBody = buildRegistryDescriptor(params.category ?? "", params.descriptor ?? "");
  if (!descriptorBody) return new Response(null, { status: 404 });
  return Response.json(descriptorBody, {
    headers: { ...REGISTRY_HEADERS, Link: `<${descriptorBody.web_url}>; rel="canonical"` },
  });
};
