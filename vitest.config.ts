import path from "node:path";
import { getViteConfig } from "astro/config";
import type { ViteUserConfig } from "vitest/config";

// Astro's Vite config (getViteConfig), so tests can import .astro components and render them with the Astro container
// (tests/helpers/astro.ts).
const config: ViteUserConfig = {
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "."),
      ...(process.env.OPF_CORE_ROOT ? Object.fromEntries(["catalog", "validator", "schemas", "composition"].map(name => [`@openpresentation/opf/${name}`, path.resolve(process.env.OPF_CORE_ROOT!, "dist", `${name}.js`)])) : {}),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/helpers/prepare-files.ts"],
    // The engine packages always run natively in Node, as they do from a registry install under node_modules, also when a
    // sibling checkout is linked for ecosystem development (its real path is outside node_modules, so Vitest would
    // otherwise inline it). The PPTX exporter's vendored pptxgenjs loads Node built-ins through a dynamic import that
    // only Node's own module loader can run.
    server: { deps: { external: [/[\\/]opf-pptx[\\/]/, /[\\/]opf-render[\\/]/] } },
  },
};

export default getViteConfig(config as Parameters<typeof getViteConfig>[0]);
