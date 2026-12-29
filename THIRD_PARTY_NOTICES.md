# Third-party notices

OPF.gallery includes software, fonts and artwork from the projects below. Their copyright statements and license terms accompany the corresponding files.

## Catalog and editor

The default catalog and its records come from the published OpenPresentation gallery package. Its icon records include source, attribution and license text for the Lucide and Tabler collections. The OpenPresentation core package includes additional notices for packages compiled into its distribution. [OpenPresentation license](public/licenses/openpresentation.txt) · [Catalog notices](public/licenses/opf-gallery-catalog.md) · [Core notices](public/licenses/opf-core.md)

The browser editor ships with the license companion generated from its JavaScript bundle inputs, including CodeMirror, Lezer, PptxGenJS and the packages used for parsing, compression and fonts. Keep the companion with the bundle when redistributing it. The editor manifest records the published package versions and file checksums. [Editor bundle notices](public/opf-editor/playground.js.LEGAL.txt) · [Editor manifest](public/opf-editor/manifest.json)

The build materializes the editor's HarfBuzz WebAssembly binaries from the version and hashes in its manifest. The native source revision comes from the harfbuzzjs v1.6.4 submodule. [Binary manifest](public/opf-editor/wasm.json) · [harfbuzzjs notice](public/licenses/harfbuzzjs.txt) · [HarfBuzz notice](public/licenses/harfbuzz.txt) · [Native source at 35f656a](https://github.com/harfbuzz/harfbuzz/tree/35f656a1a2bab548ea7f54a6dd3fba2b09680d14)

## Fonts

- The OPF.gallery wordmark uses outlined Figtree lettering from @fontsource-variable/figtree 5.3.0, with custom spacing and a coral dot. [Figtree license and copyright](public/licenses/figtree.OFL.txt)
- The site's interface uses Figtree for headings, Inter for body text, Fraunces for editorial samples and JetBrains Mono for code under the SIL Open Font License. [Fraunces](public/licenses/fraunces.OFL.txt) · [Inter](public/licenses/inter.OFL.txt) · [Figtree](public/licenses/figtree.OFL.txt) · [JetBrains Mono](public/licenses/jetbrains-mono.OFL.txt)
- Gallery preview fonts have a combined notice listing upstream releases, copyright holders and license text by family. The checked-in upstream fonts also include their original notices beside each family. The chart PNG renderer uses Intos from the pinned OPF renderer. [Preview font notices](public/preview-fonts/LICENSES.txt) · [Upstream fonts](fonts/upstream) · [Intos attribution](public/licenses/intos-notice.md) · [Intos license](public/licenses/intos-ofl.txt)
- The editor records copyright and license text for its embedded and base fonts. Its lazy and script font manifests specify the upstream packages and hashes used by the build. The build distributes their licenses in `/opf-editor/fonts/LICENSES.txt` and `/opf-editor/script-fonts/LICENSES.txt`. [Base fonts](public/opf-editor/base-fonts.json) · [Embedded fonts](public/opf-editor/fonts.json) · [Lazy font manifest](public/opf-editor/lazy-fonts.json) · [Script font manifest](public/opf-editor/script-fonts.json)

## Stock photos and graphics

- The photos of `/photos` come from the photo set of OpenPresentation/opf and from Wikimedia Commons. They are not under this project's MIT license: each is dedicated to the public domain with CC0 1.0 or is a work of the United States federal government. `data/photos.json` records the author, source page, license evidence and edits of each one. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) · [Photo records](data/photos.json)
- The SVG graphics and backgrounds are original drawings of this project, dedicated to CC0 1.0. No credit is required; a link to opf.gallery is appreciated. [Drawing source](scripts/stock-artwork.mjs)
- The motion graphics are original clips and 3D models of this project, dedicated to CC0 1.0. The land on the globe comes from Natural Earth, which is in the public domain. [Source](scripts/motion)

## Site assets and runtime

- The site uses Lucide React for interface icons and Simple Icons for brand marks. Trademarks belong to their respective owners. [Lucide React notices](public/licenses/lucide-react.txt) · [Simple Icons notice](public/licenses/simple-icons.md)
- The flags gallery serves Circle Flags, Flag Icons and Flagpack, all under the MIT License. [Circle Flags notice](public/licenses/circle-flags.txt) · [Flag Icons notice](public/licenses/flag-icons.txt) · [Flagpack notice](public/licenses/flagpack.txt)
- The logos gallery serves SVG Logos and Simple Icons, both CC0 1.0, and Devicon under the MIT License. The logos are trademarks of their owners. [SVG Logos notice](public/licenses/svg-logos.txt) · [Devicon notice](public/licenses/devicon.txt) · [Simple Icons notice](public/licenses/simple-icons.md)
- The stickers gallery serves Fluent Emoji (flat and 3D) and Meteocons under the MIT License and Noto Emoji under the Apache License 2.0. [Fluent Emoji notice](public/licenses/fluent-emoji.txt) · [Meteocons notice](public/licenses/meteocons.txt) · [Noto Emoji license](public/licenses/noto-emoji.txt)
- The illustrations gallery serves pictures from Open Peeps and Open Doodles by Pablo Stanley, both CC0 1.0.
- The maps are drawn from Natural Earth and US Census Bureau data, both in the public domain, through the world-atlas and us-atlas packages and data/maps/. [Atlas notices](public/licenses/map-atlases.txt)
- Astro, React, React DOM and Tailwind CSS carry their respective upstream notices. [Astro](public/licenses/astro.txt) · [React](public/licenses/react.txt) · [React DOM](public/licenses/react-dom.txt) · [Tailwind CSS](public/licenses/tailwindcss.txt)
- The social-card renderer uses Satori 0.29.0, Yoga, resvg-js 2.4.1 and Geist. [Satori license](public/licenses/satori.txt) · [Satori source](https://github.com/vercel/satori/tree/0.29.0) · [Yoga license](public/licenses/yoga-layout.txt) · [resvg-js license](public/licenses/resvg-js.txt) · [resvg-js source](https://github.com/thx/resvg-js/tree/v2.4.1) · [Geist font license](public/licenses/geist.txt)
- Chart preview SVGs are rendered from the OPF sample decks, and the PNGs are rasterized from those SVGs. The image-treatment artwork was generated by PPTX.gallery and dedicated to CC0-1.0, as recorded in the sample. [Chart preview generator](scripts/build-chart-previews.mjs) · [Chart media generator](scripts/build-chart-media.mjs) · [Image-treatment sample](data/image-treatment-sample.json)
