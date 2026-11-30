// Public build inputs shared by Astro, its client islands, the Worker and Node asset generation.
export const DEFAULT_GALLERY_ORIGIN = 'https://opf.gallery';
export const DEFAULT_GALLERY_NAME = 'OPF.gallery';

export function gallerySite(origin = DEFAULT_GALLERY_ORIGIN, name = DEFAULT_GALLERY_NAME) {
  const url = new URL(origin);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) ||
      url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('OPF_GALLERY_ORIGIN must be an HTTPS origin without credentials, a path, query or fragment (HTTP is allowed on localhost).');
  }
  if (!name.trim() || /[\u0000-\u001f\u007f]/u.test(name)) throw new Error('OPF_GALLERY_NAME needs a printable display name.');
  return { origin: url.origin, name: name.trim(), host: url.host };
}

const site = gallerySite(process.env.OPF_GALLERY_ORIGIN, process.env.OPF_GALLERY_NAME);
export const SITE_URL = site.origin;
export const SITE_NAME = site.name;
export const SITE_HOST = site.host;
export const IS_DEFAULT_SITE = SITE_URL === DEFAULT_GALLERY_ORIGIN && SITE_NAME === DEFAULT_GALLERY_NAME;
export { site as galleryBrand };

/** Rebase a site-owned asset; package-owned catalog fields are never passed here. */
export function galleryAssetUrl(value, origin = SITE_URL) {
  if (typeof value !== 'string' || !value.startsWith(DEFAULT_GALLERY_ORIGIN + '/')) return value;
  return origin + value.slice(DEFAULT_GALLERY_ORIGIN.length);
}
