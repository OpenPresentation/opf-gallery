// One search over every picture of the gallery, for agents and the site search: GET /api/pictures?q=sales+regions
// Answered by the Worker on request; the rest of /api is prerendered.
import type { APIRoute } from "astro";
import { pictureIndex } from "@/lib/picture-index";
import { picturesByName, searchPictures } from "@/lib/picture-search";
import { galleryBrand as site } from "@/lib/gallery-site.mjs";
import { PICTURE_SEARCH_HEADERS } from "@/cloudflare/route-headers";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const text = (name: string) => url.searchParams.get(name)?.trim() || undefined;
  const number = (name: string) => (text(name) === undefined ? undefined : Number(text(name)));
  const index = await pictureIndex(url.origin);
  const names = text("names")?.split(",").map((name) => name.trim()).filter(Boolean).slice(0, 100);
  if (names) {
    const pictures = picturesByName(index, names, site.origin);
    return Response.json({ total: pictures.length, count: pictures.length, pictures }, { headers: PICTURE_SEARCH_HEADERS });
  }
  const query = text("q") ?? "";
  const library = text("library"), gallery = text("gallery"), shape = text("shape"), colors = text("colors");
  const galleries = [...new Set(Object.values(index.libraries).map((about) => about.gallery))];
  const wrong = library && !index.libraries[library] ? ["library", Object.keys(index.libraries)] as const
    : gallery && !galleries.includes(gallery) ? ["gallery", galleries] as const
    : shape && !["wide", "tall", "square"].includes(shape) ? ["shape", ["wide", "tall", "square"]] as const
    : colors && !["one", "many"].includes(colors) ? ["colors", ["one", "many"]] as const : undefined;
  if (wrong) return Response.json({ error: "unknown_value", message: `Unknown ${wrong[0]}.`, available: wrong[1] }, { status: 400, headers: { ...PICTURE_SEARCH_HEADERS, "Cache-Control": "no-store" } });
  const limit = number("limit"), offset = number("offset"), perGallery = number("per_gallery");
  const { total, pictures } = searchPictures(index, { query, library, gallery, shape, colors, license: text("license"), limit, offset, perGallery }, site.origin);
  return Response.json({ query, total, count: pictures.length, pictures }, { headers: PICTURE_SEARCH_HEADERS });
};
