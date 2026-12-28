// OPF records are authored and released from packages/gallery of OpenPresentation/opf; this site consumes them.
import { embed, type Catalog, type CatalogKind } from "@openpresentation/opf";
import { gallery } from "@openpresentation/gallery";
import { galleryIconSets } from "@openpresentation/gallery/icon-sets";

/** Package-owned catalog; display overlays never participate in engine resolution. */
export const GALLERY_CATALOG_SOURCE = gallery.source;
export const GALLERY_CONTENT_KINDS: readonly CatalogKind[] = [
  "layouts", "themes", "colorSchemes", "fontSchemes", "narratives", "audiences", "purposes", "tones",
];
export const galleryCatalog = gallery as Catalog;

/**
 * The gallery's icon sets (Lucide, Tabler, Phosphor, Material Symbols, Health Icons), a catalog of their own registered beside the gallery. `galleryIconSets()` reads the
 * installed package's icon files (`@openpresentation/gallery/icons/*`), only the icons a deck names (`ensureIcons`). Node is the one
 * runtime on this site that draws icons: the build and generation scripts (chart, diagram and layout example previews) and the
 * tests, and the statically generated /icons pages (lib/icon-sets.ts). Server code that runs on the Worker (pages and API routes
 * rendered on request) only embeds records with these catalogs and draws nothing, so it reads no icon file. The browser editor under
 * /opf-editor registers its own sets over the files served at /opf-editor/opf-icons/, the /icons browser fetches /icon-sets/.
 */
const iconSetCatalog = galleryIconSets();
/** The loaders of the gallery's icon sets, by set id. */
export const galleryIconSetLoaders = iconSetCatalog.iconSets;
export const galleryIconSetsCatalog = iconSetCatalog as Catalog;

/** Every catalog this site registers: the gallery's records and its icon sets. */
export const siteCatalogs: readonly Catalog[] = [galleryCatalog, galleryIconSetsCatalog];

/** The catalog options every core and engine call on this site passes. */
export const galleryCatalogOptions = { catalogs: siteCatalogs };

/**
 * Embeds every record a generated document references from the gallery catalog (core `embed`): each once, under
 * `catalogs.default` with the gallery as its source, together with the records they reference. Throws when a
 * reference resolves nowhere, so the site never publishes a document that depends on a registered catalog.
 */
export function embedGalleryRecords<T extends Record<string, unknown>>(document: T): T {
  const result = embed(document, { catalogs: [...siteCatalogs] });
  if (result.unresolved.length > 0) {
    throw new Error(
      `Gallery document ${String(document.name ?? "")} references records the gallery catalog does not hold: ${result.unresolved
        .map((diagnostic) => `${diagnostic.path} ${diagnostic.reference}`)
        .join(", ")}`,
    );
  }
  return result.document as unknown as T;
}
