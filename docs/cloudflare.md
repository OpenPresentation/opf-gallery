# Hosting opf.gallery

The Astro build produces the Worker entry in `dist/server` and the pages, API records, editor, fonts and chart images in `dist/client`. GitHub Actions builds and qualifies the exact source before uploading it to the Cloudflare Worker named `opf-gallery`. The canonical URL is `https://opf.gallery`. The optional `www.opf.gallery` alias redirects to the apex and preserves the path and query.

## Local verification

Use Node 24 and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm test
pnpm cf:build
pnpm cf:check-limits
pnpm exec wrangler deploy --dry-run
pnpm test:e2e
```

The Worker serves `/media/<key>` from its own static assets. The bytes in `public/media/chart-previews` are verified against `media/manifest.json`; the photos and SVG graphics in `public/media/photos` and `public/media/graphics` are verified against `media/stock.json`. Preview and production share the same media handling, including ETags, GET/HEAD, content-addressed caching and SVG security headers. The production registry analytics dataset is `opf_gallery_registry_hits`. Previews omit that binding. Files too many or too large for the repository will move to a public store: [docs/picture-store.md](picture-store.md).

## Connecting the new site

1. Provision the dedicated `opf-gallery` parent Worker in the hosting Cloudflare account. Enable Worker version/Preview URLs under that account’s Workers subdomain. The trusted uploader checks the parent name and its immutable ID before each upload.
2. In Cloudflare, create an API token with **Individual Workers Editor** scoped to the **opf-gallery** Worker. Add **Account Settings Read** for its hosting account. Store the token in GitHub under **Settings → Environments → production → Environment secrets** as `CLOUDFLARE_API_TOKEN`. Set the **repository Actions variable** `OPF_GALLERY_WORKER_ID` to the new Worker’s 32-character immutable ID. Set `OPF_GALLERY_ACCOUNT_ID` to the hosting account’s 32-character ID and `OPF_GALLERY_WORKERS_SUBDOMAIN` to its single workers.dev subdomain label. The workflows validate these values when qualifying a native PR Preview. Ordinary CI runs without Cloudflare credentials.
3. Open a same-repository launch PR with a change covered by `Validate gallery registry`. Get green CI and a successful **Native Preview** on the final PR head. Check the gallery, catalog API, chart previews and editor at its immutable Preview URL.
4. Set up the registry analytics binding if the hosting account requires it. Set the repository variable `OPF_GALLERY_PRODUCTION_ENABLED` to `true` and squash-merge the qualified PR. Wait for **Cloudflare deploy → upload** to succeed for the merged commit. Cloudflare requires a first production deployment before it will accept a custom domain, even when a native Preview is already qualified.
5. Immediately after the first production upload succeeds, the domain owner opens the `opf-gallery` Worker in Cloudflare and adds `opf.gallery` under **Settings → Domains & Routes → Add → Custom Domain**. Add `www.opf.gallery` here too if you want the redirect. Cloudflare provisions DNS and the certificate for each hostname. [Cloudflare custom-domain instructions](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
6. Wait for **Cloudflare deploy** to qualify the immutable version and the canonical site. If DNS or the certificate is still propagating when the canonical checks run, confirm that `https://opf.gallery/collection` serves this gallery over HTTPS, then choose **Re-run failed jobs** on that same workflow run. This reuses the successful upload and its production receipt. Both **qualify** and **production-checks** must succeed. GitHub Actions owns deployment. Leave Cloudflare Workers Builds off.

Both upload workflows are scoped to `OpenPresentation/opf-gallery`. Leaving the variables unset keeps uploads dormant. DNS and custom-domain changes are owner actions. The upstream release workflow that opens package-bump PRs uses an explicit repository list; the new gallery can run `pnpm opf:bump X.Y.Z` until it is added there. That command needs no prepared checkout: it clones the release tag and restores the icon-set records Git ignores.

## After a refused production deploy

Check the failed step in **Cloudflare deploy**. A deployment requires a successful push run of **Validate gallery registry** at the current tip of `main` and a merged PR with a successful native Preview of the same tree. The initial root commit cannot supply that proof. Qualify a launch PR, or fix the failing check and qualify the updated PR. After resolving a transient failure with both proofs intact, `pnpm cf:deploy` dispatches the same trusted workflow. Post-upload qualification verifies both the immutable version and the canonical host.

The [shared CI/CD contract](https://github.com/OpenPresentation/opf/blob/main/docs/ci-cd.md) describes the build, upload, qualification and cleanup gates.

## What people use

The Worker counts downloads, copies and searches in the `opf_gallery_registry_hits` dataset ([cloudflare/usage.ts](../cloudflare/usage.ts)). A row holds the page, the file or the words, whether the site or the API was used, and the number of results. It holds no cookie, address or browser, and email addresses, links and long numbers are taken out of the words. Browsers that ask not to be tracked send nothing. Cloudflare keeps the rows for three months. Previews and your own instances have no dataset, so they count nothing.

Ask with the Analytics Engine SQL API. The searches that found nothing come first, because they say what to add next:

```sql
SELECT blob2 AS words, SUM(_sample_interval) AS times FROM opf_gallery_registry_hits
WHERE index1 = 'use:search' AND double1 = 0 AND timestamp > NOW() - INTERVAL '30' DAY
GROUP BY words ORDER BY times DESC LIMIT 50
```

For all searches leave out `double1 = 0`. For downloads and copies use `use:download` and `use:copy`; `blob1` is the page and `blob2` the file or name.

## Self-hosting a dedicated instance

Use a separate checkout for each instance. The operator supplies a canonical URL, display name and distinct Worker name. The Worker serves the gallery, catalog and chart media from its own versioned static assets. A fresh instance needs no database, R2 bucket or analytics dataset. Use an account you control or a dedicated Worker in the account operated for your organization.

```sh
export OPF_GALLERY_ORIGIN=https://slides.example.org
export OPF_GALLERY_NAME='Example Research Slides'
export OPF_GALLERY_WORKER=example-research-gallery
# For deployment, set CLOUDFLARE_ACCOUNT_ID to your account's 32-character ID before configuring.
pnpm install --frozen-lockfile
pnpm gallery:instance configure
pnpm dev
```

Stop the development server, then build and check the Worker locally.

```sh
pnpm build
pnpm gallery:instance dry-run
```

The configuration command writes a git-ignored Wrangler file for this Worker. The dry run checks the built Worker’s name, account, bindings and sitemap origin before packaging it. When ready, use your own Wrangler login or scoped Cloudflare token and run `pnpm gallery:instance deploy` with the same environment. If the account ID changes, configure and build again.

After the first production deployment succeeds, add the hostname from `OPF_GALLERY_ORIGIN` to that Worker under **Settings → Domains & Routes → Add → Custom Domain**. Give DNS and the certificate time to propagate. Open `/collection` over HTTPS on the custom hostname and check the example deck there. If a hostname check ran during propagation, repeat it against the same deployment.

Deploying the public project’s `cf:deploy` workflow is reserved for its maintainers. A dedicated instance uses its own credentials and deployment lifecycle.
