// Astro gallery build and Cloudflare adapter.
import { SITE_URL, SITE_NAME } from "./lib/gallery-site.mjs";
import { galleryPublicDir } from "./scripts/gallery-public-dir.mjs";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwind from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

/**
 * @param {{ site: string, react?: boolean, tailwind?: boolean, astro?: import("astro").AstroUserConfig }} options
 * @returns {import("astro").AstroUserConfig}
 */
function galleryConfig({ site, react: useReact = false, tailwind: useTailwind = false, astro = {} }) {
  const { integrations = [], vite = {}, ...rest } = astro;
  return {
    site,
    trailingSlash: "ignore",
    // Images are optimized at build time; a site that needs on-demand transforms opts in.
    adapter: cloudflare({ configPath: process.env.OPF_GALLERY_WORKER ? ".wrangler.instance.json" : undefined, imageService: "compile" }),
    integrations: [...(useReact ? [react()] : []), ...integrations],
    vite: { ...vite, plugins: [...(useTailwind ? [tailwind()] : []), ...(vite.plugins ?? [])] },
    ...rest,
  };
}

export default defineConfig(
  galleryConfig({
    site: SITE_URL,
    // React 19 islands: the editor, search, the catalog filters and explorers, copy buttons and previews.
    react: true,
    tailwind: true,
    astro: {
      publicDir: galleryPublicDir,
      vite: { define: { "process.env.OPF_GALLERY_ORIGIN": JSON.stringify(SITE_URL), "process.env.OPF_GALLERY_NAME": JSON.stringify(SITE_NAME) } },
      // Prerendering runs in Node, as the Next.js build did: the build reads data/ and content/ from disk and the OPF
      // validator compiles its schemas with code generation, which workerd forbids. Only /editor and /api/og are
      // rendered by the Worker at request time.
      // Vitest renders pages with the Astro container in Node (tests/helpers/astro.ts), without the Workers runtime.
      adapter: process.env.VITEST ? undefined : cloudflare({ configPath: process.env.OPF_GALLERY_WORKER ? ".wrangler.instance.json" : undefined, imageService: "compile", prerenderEnvironment: "node" }),
      // /layouts/cover is written as layouts/cover.html and served without a trailing slash, as the Next.js site did.
      build: { format: "file" },
      // No sessions: the gallery has no accounts, so the adapter must not add a SESSION KV binding.
      session: false,
      // Prefetching was off in the Next.js site (prefetch={false}); keep page loads identical.
      prefetch: false,
      devToolbar: { enabled: false },
      server: { port: 3000 },
    },
  }),
);
