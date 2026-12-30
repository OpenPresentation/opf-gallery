# Hosting an organization gallery

OPF.gallery is first a free library for people and AI agents making slides ([positioning](positioning.md)). The code is open source, so an organization can run its own copy. A team that wants accounts, private decks and hosting done for it is better served by [openpresentation.com](https://www.openpresentation.com).

| Choice | Content owner | Infrastructure and updates |
| --- | --- | --- |
| Self-hosted | Your organization reviews its catalog and decks in Git | You build, deploy and maintain the Worker in your own account |
| Dedicated managed installation | Your organization chooses what to publish and its content license | A hosting operator provisions a separate Worker, deploys approved content and agrees on access, updates and support with you |

To discuss a managed installation, [open a project discussion or issue](https://github.com/OpenPresentation/opf-gallery/issues/new) with the desired public site name and whether it needs restricted access. Share private content and infrastructure credentials only through a separately agreed private channel. Managed installations are arranged individually. There is no self-service account signup or billing flow in this release.

## Publish through Git

1. Set the gallery name and public origin in the build environment as shown in the [README](../README.md).
2. Put your design records in `collection/catalog.json`. The sample defines the palette `organization:estuary`. Decks can also embed their own records directly.
3. Add a portable OPF file under `collection/decks/<lowercase-slug>.opf.json`. Use `field-notes.opf.json` as an example. A reviewer should check the deck, its data and author permission before accepting it into the published tree.
4. Build and view `/collection`. Download the JSON or open the deck in the editor. Publish the reviewed build on your dedicated domain. [Cloudflare instructions](cloudflare.md)

The deployed build serves the included files to anyone who can reach it. For a private team gallery, put the entire domain behind your organization’s access control, including JSON and static assets. Keep drafts and confidential inputs outside public Git and public build output. Teams that need authenticated uploads, per-deck permissions, private drafts or moderation will need a publishing service in addition to this file-based release.
