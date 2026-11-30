import { DEFAULT_GALLERY_ORIGIN, SITE_URL } from "../lib/gallery-site.mjs";

/** Redirect the optional www alias to the canonical gallery, preserving the path and query. */
export function redirectWwwToApex(request, origin = SITE_URL) {
  const url = new URL(request.url);
  if (origin !== DEFAULT_GALLERY_ORIGIN || url.hostname !== "www.opf.gallery") return undefined;
  return new Response(null, {
    status: 308,
    headers: { Location: `${origin}${url.pathname}${url.search}` },
  });
}
