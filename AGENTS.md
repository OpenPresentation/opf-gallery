# Working on OPF Gallery

Read the [README](README.md) for local development, [PRODUCT.md](PRODUCT.md) for the project scope, and [CONTRIBUTING.md](CONTRIBUTING.md) before submitting changes. Read [docs/cloudflare.md](docs/cloudflare.md) for hosted operations.

Use Node 24 and the pinned pnpm version. The default records come from the released OPF gallery package. Preserve published catalog IDs and generated assets. Put organization records in `collection/catalog.json` and decks in `collection/decks`. Domain and brand are public build inputs. Keep self-hosted builds independent of the official site's services and credentials.

Run the relevant catalog checks, type checks, build, unit tests and browser checks. Keep secrets, operational receipts and private source material out of the repository.
