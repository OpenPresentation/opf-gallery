# Contributing to OPF Gallery

Use Node 24 and the pinned pnpm version. Install with `pnpm install --frozen-lockfile`. Use `pnpm dev` to work locally.

- For a gallery feature, fix or improvement to the public guides, open a pull request with a short explanation and the checks you ran.
- To add your organization’s examples to your own instance, follow [Hosting an organization gallery](docs/hosting.md). Make sure you have the right to share the deck and its media.
- To change a default OPF record or schema, contribute to [OpenPresentation/opf](https://github.com/OpenPresentation/opf). This gallery consumes its published packages and verifies the generated caches against them.
- For a security issue, follow [private reporting instructions](SECURITY.md).

Run `pnpm lint`, `pnpm test` and `pnpm build` before submitting a change. Run `pnpm test:e2e` after building when changing the editor, navigation or browser interactions. A public pull request must contain only file changes that belong in the released project. Keep credentials, local configuration, logs, screenshots with personal information, and unpublished decks out of Git.

Contributions to the project’s own code use the MIT license. Identify the source and license of any third-party asset and preserve its notices. Follow the [community conduct guidelines](CODE_OF_CONDUCT.md).
