# OPF catalog

This site publishes the default records from its pinned `@openpresentation/gallery` package. The package owns their identifiers, content and preview metadata. A deck can carry the default catalog’s published source URL even when it was downloaded from another gallery. The source identifies the catalog used when the document was authored.

## Publish a default or an organization record

To change a default, contribute the record to [OpenPresentation/opf](https://github.com/OpenPresentation/opf/tree/main/packages/gallery) and consume the new package release. For an organization-specific design, add a record to [collection/catalog.json](../collection/catalog.json) and reference it in an organization deck. The [hosting guide](hosting.md) explains how to publish that collection.

Gallery presentation fields such as descriptions for a page, tags and chart-page preview images belong in [data/catalog-display.json](../data/catalog-display.json). The synchronizer checks each overlay against the fields allowed for its kind. Run `pnpm build:opf-catalog` to update the published records and merged page caches, then `pnpm check:opf-catalog` to verify them.

## Read the records

| Request | Response |
| --- | --- |
| `GET /themes/index.json` | The index of default themes |
| `GET /themes/minimal.json` | The default minimal theme record |
| `GET /themes/minimal` | The gallery page for a browser, or the record with `Accept: application/json` |
| `GET /api/themes.json` | A gallery data envelope with page metadata and items |
| `GET /registry/themes/minimal.json` | The registry descriptor with an OPF example and copy targets |
| `GET /collection/catalog.json` | The organization catalog |
| `GET /collection` | Published organization decks with preview and download links |

The index for each default record kind carries a `contentSha256` hash of its records in index order. The hash excludes top-level `x-*` extensions. Page metadata in `x-gallery` can change without altering the identity of a package record. The API reference at `/docs/api` lists the record kinds and gallery endpoints.

A layout record defines its regions in reading order. A theme selects a color scheme and a font scheme and offers variants. Generated OPF examples embed the records they use, so a downloaded deck carries its design choices. The gallery also documents techniques and engine vocabulary, such as chart types, which have their own presentation data.

## Build the previews

`pnpm build:layout-previews` copies the published package SVGs and verifies their checksums. `pnpm build:chart-previews` renders the OPF chart examples, generates the SVG and PNG media files and refreshes their catalog URLs. Run `pnpm verify:layout-previews` and `pnpm verify:chart-previews` to check the committed previews.
