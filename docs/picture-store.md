# The public picture store

The picture libraries have two halves. The **records** (names, descriptions, licenses, file names) ship in our packages. The **files** sit in one public Cloudflare R2 bucket that every site and tool reads. The bucket does not exist yet; creating it is the owner's decision.

| | |
|---|---|
| Bucket | `opf-gallery-media` (planned) |
| Address | `https://media.opf.gallery/<library>/<picture>.<hash>.<ext>` (planned) |
| Example | `https://media.opf.gallery/opf-photos/team-walking.3f9a1c0be274.jpg` |

- **Libraries:** `opf-photos`, `opf-graphics`, `opf-backgrounds` and `opf-maps`. An outside library uses its own name.
- **Files of one picture share one hash.** A photo, background or map scene has `.jpg` (what PowerPoint reads), `.avif` (web pages) and `-640.avif` (thumbnail). A graphic with a transparent ground has `.png` in place of `.jpg`. A drawing has `.svg` and a 2,000 px `.png`, because our web export cannot turn an SVG into a picture.
- **A file never changes.** Its name holds the start of its hash, so it is cached for a year. A better picture gets a new name, and the old file stays for the decks that use it.
- **Limits:** 8 MB a file, the largest that the web export reads. Pictures are at most 2,560 px long.
- **Access:** anyone may read over https from any site; only the owner's upload may write. The bucket's own `r2.dev` address stays off.
- **Private pictures never go here.** Customers' pictures stay in the platform's private store.

## Records

`scripts/prepare-library-pictures.mjs` writes the files and one `index.json` per library. It checks shape, size, transparency, ids and alt text, and writes the title, page address, CC0 license and, for generated pictures, the "Made with AI" mark into each file. It uploads nothing.

```json
{
  "id": "team-walking", "name": "Team walking", "alt": "Four colleagues walk through a bright hall.",
  "group": "Teams and people", "tags": ["team"], "license": "CC0-1.0", "madeWithAI": true,
  "width": 2560, "height": 1440,
  "files": { "jpg": { "key": "opf-photos/team-walking.3f9a1c0be274.jpg", "bytes": 512000, "sha256": "…" } }
}
```

## Setting it up, after the owner's yes

1. Create the bucket and connect `media.opf.gallery` to it. Leave `r2.dev` access off.
2. Allow `GET` and `HEAD` from any origin (CORS).
3. Upload with `Cache-Control: public, max-age=31536000, immutable`, skipping names that exist.
4. Read every file back and compare its hash with the record before a page or package names it.
