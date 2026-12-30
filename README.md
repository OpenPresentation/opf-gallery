# OPF Gallery

The source code of great slides: themes, colors, fonts, layouts, charts, story outlines and pictures in Open Presentation Format (OPF). Search, copy or download without an account. Developers and AI agents fetch the same pieces by name as JSON. Teams can publish their own collection.

[Who the gallery serves](docs/positioning.md)

## Run a gallery

Use Node 24 and pnpm 10.33.2. From a clone of this repository, run:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. The catalog and the example collection work from files. Local development needs no login, database, API token or Cloudflare account.

## Make it your organization’s gallery

```sh
export OPF_GALLERY_NAME='Example Research Slides'
export OPF_GALLERY_ORIGIN='https://slides.example.org'
pnpm build
pnpm preview
```

Open http://localhost:4322 to preview the built Worker. The public origin controls canonical links, discovery documents, and site-owned asset URLs. Rebuild after changing either value.

- **Browse the defaults.** Themes, layouts, color schemes and font schemes come from the pinned `@openpresentation/gallery` release. Their published JSON and SVG previews are checked into this repository.
- **Extend the defaults.** Edit [collection/catalog.json](collection/catalog.json) to add organization design records. Reference their IDs from a deck in [collection/decks](collection/decks). The build validates the decks, embeds the records they use, and publishes previews and OPF downloads at `/collection`.
- **Host it yourself.** Publish a dedicated build on your own Cloudflare account and domain. The [hosting guide](docs/cloudflare.md#self-hosting-a-dedicated-instance) covers Worker configuration, dry runs, the first deployment and domain setup.
- **Have a gallery hosted for you.** Dedicated managed installations use the same code and file format. The [hosting options](docs/hosting.md) explain how to request an installation, who controls content and infrastructure, and which publishing features are planned.

## Public interfaces

| Path | Contents |
| --- | --- |
| `/collection` | Curated organization presentations, previews and downloads |
| `/collection/catalog.json` | The organization’s design records |
| `/collection/decks/field-notes.json` | A portable example deck with its organization palette embedded |
| `/decks`, `/kits`, `/infographics` | Finished decks and matched kits as PowerPoint files, and slides by what they show |
| `/api/pictures?q=` | One search over every picture |
| `/themes`, `/colors`, `/font-schemes`, `/layouts` | Default design choices and examples |
| `/maps`, `/icons`, `/logos`, `/flags`, `/photos`, `/graphics`, `/backgrounds`, `/illustrations`, `/stickers`, `/motion` | Free pictures for slides, each with its license |
| `/registry.json` and `/api/` | Machine-readable discovery and gallery data |
| `/editor` | In-browser OPF editing, import and export |
| `/llms.txt` | An index for agents |

Choose **Open in editor** on a collection item. To paste a URL into the bundled editor, use the downloadable deck JSON or a registry item such as `/registry/themes/minimal.json` with your gallery’s origin.

## Development and licensing

Read the [product overview](PRODUCT.md), [contributor guide](CONTRIBUTING.md), [catalog contract](docs/opf-catalog.md) and [security policy](SECURITY.md). The source code is [MIT-licensed](LICENSE). Bundled fonts, icons, and libraries retain their own terms in [third-party notices](THIRD_PARTY_NOTICES.md). Each publisher chooses the license for the content they contribute to their own gallery.
