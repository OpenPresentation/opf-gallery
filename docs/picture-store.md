# The public picture store

The picture libraries have two halves. The **records** (names, descriptions, licenses, file names) ship in our packages. The **files** sit in one public Cloudflare R2 bucket that every site and tool reads. The bucket and its address have been live since 2026-12-26; pictures go in once the owner has approved them.

| | |
|---|---|
| Bucket | `opf-gallery-media` |
| Address | `https://media.opf.gallery/<library>/<picture>.<hash>.<ext>` |
| Example | `https://media.opf.gallery/opf-photos/team-walking.3f9a1c0be274.jpg` |

- **Libraries:** `opf-photos`, `opf-graphics`, `opf-backgrounds`, `opf-maps` and `opf-motion-graphics`. An outside library uses its own name.
- **Files of one picture share one hash.** A photo, background or map scene has `.jpg` (what PowerPoint reads), `.avif` (web pages) and `-640.avif` (thumbnail). A graphic with a transparent ground has `.png` in place of `.jpg`. A drawing has `.svg` and a 2,000 px `.png`, for light slides and as `<id>-dark` for dark ones, because our web export cannot turn an SVG into a picture. A map drawing has only its `.svg`. A motion graphic has a 1920 x 1080 `.mp4` and a `.png` still, for light and dark slides alike.
- **A file never changes.** Its name holds the start of its hash, so it is cached for a year. A better picture gets a new name, and the old file stays for the decks that use it.
- **Limits:** 8 MB a file, the largest that the web export reads. Pictures are at most 2,560 px long.
- **Access:** anyone may read over https from any site; only the owner's upload may write. The bucket's own `r2.dev` address stays off.
- **Private pictures never go here.** Customers' pictures stay in the platform's private store.

## Records

`scripts/prepare-library-pictures.mjs` writes the files and one `index.json` per library. It checks shape, size, transparency, ids and alt text, and writes the title, page address, CC0 license and, for generated pictures, the "Made with AI" mark into each file. It uploads nothing. `scripts/motion/store.mjs` does the same for the motion graphics and writes `data/motion.json`.

```json
{
  "id": "team-walking", "name": "Team walking", "alt": "Four colleagues walk through a bright hall.",
  "group": "Teams and people", "tags": ["team"], "license": "CC0-1.0", "madeWithAI": true,
  "width": 2560, "height": 1440,
  "files": { "jpg": { "key": "opf-photos/team-walking.3f9a1c0be274.jpg", "bytes": 512000, "sha256": "…" } }
}
```

## The public lists

`https://opf.gallery/libraries/opf-graphics/index.json` and `.../opf-backgrounds/index.json` list our drawings with the address of each file (`src` the SVG, `png` its copy), so a tool can turn a name such as `opf-graphics:glass-layers` into a picture. The drawing for dark slides is a picture of its own, `glass-layers-dark`. `scripts/prepare-libraries.mjs` writes them in every build. A new drawing goes into the store before the site that lists it is published. The picture for light slides also has a `drawing` (OPF 0.40): both versions as SVG whose colors are names of the color scheme. A deck that takes it gets a drawing that follows its colors and each slide's background, as native shapes in PowerPoint.

## The maps

`pnpm build:maps <empty folder>` draws the maps of `/maps` (`scripts/library-maps.mjs`, `library-maps-combined.mjs`) into `<folder>/opf-maps/` and writes `data/maps/list.json`, the list that the site and its Worker read. The drawings are not in the repository and not on the Worker: about 1,500 files would use up its limit of 20,000. They are SVG only. `tests/maps.test.ts` and `pnpm verify:maps` fail when the code draws something the list does not name.

The lists and the pages name a map's address in the store. The address that decks already use, `https://opf.gallery/libraries/opf-maps/<id>.svg`, keeps answering with the file itself: the Worker reads it from the store (`cloudflare/map-store.ts`). It is not a redirect, because some clients follow none. So upload changed maps before the site that lists them is published, and before its tests in a browser.

## How it is set up

- The bucket has one public address, `media.opf.gallery`, with TLS 1.2 or later. `r2.dev` access is off.
- `GET` and `HEAD` are allowed from any origin (CORS).

## Adding pictures, after the owner's yes

1. Upload with `Cache-Control: public, max-age=31536000, immutable`, skipping names that exist.
2. Read every file back and compare its hash with the record before a page or package names it.
