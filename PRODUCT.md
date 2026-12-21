# OPF Gallery

Find a slide. Make it yours. Pick a layout, add your content and save an editable deck. Developers and AI agents can fetch the same layout as JSON.

[Positioning, ideal customer profiles and StoryBrand messaging](docs/positioning.md)

## The default collection

The OpenPresentation project maintains the default catalog in the OPF monorepo and releases it as `@openpresentation/gallery`. This site ships a pinned version and presents its named design choices with previews. Existing decks retain the catalog source recorded by their publisher. [Catalog contract](docs/opf-catalog.md)

## Organization galleries

A team can clone the gallery, select its name and public origin, add its own design records and decks, and publish to a dedicated domain. A file-based build produces the initial collection. A curator decides which files are included. The resulting OPF documents embed the referenced records so recipients can use them outside the gallery.

The same distribution supports self-hosting and operator-managed instances. Separate deployments allow organizations to control their content, domain and access arrangements. [Hosting options](docs/hosting.md)

## Community publishing

A future hosted publishing service would let authors upload drafts, choose who can see them, and publish reusable work with attribution and an explicit license. That service needs identity, storage, moderation, and a withdrawal process. The file-based gallery already supports publishing through version control and can operate independently of that service.

## The OPF ecosystem

Openpresentation.org documents the open format and tools. Opf.gallery presents reusable examples. Openpresentation.com is the separate hosted developer-platform project for compute, storage, AI, APIs and account-scoped MCP. Pptx.gallery continues as an independent site with a PowerPoint-oriented direction.
