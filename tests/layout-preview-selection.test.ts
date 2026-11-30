import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import path from "node:path";
import { build } from "esbuild";
import { describe, expect, it, vi } from "vitest";
import { LayoutPreview } from "@/lib/layout-previews";
import { LayoutsGrid } from "@/components/layouts-grid";
import { LayoutsSection } from "@/components/home/layouts-section";
import LayoutsPage from "@/src/pages/layouts/index.astro";
import { islandProps, renderAstro } from "./helpers/astro";

// A current engine can render a site example differently from the released
// catalog's prepared preview. Only the server imports these complete documents.
vi.mock("@/data/layout-examples.json", () => ({
  default: {
    notice: "Illustrative examples",
    examples: [
      { id: "scorecard", preview: "/layout-examples/scorecard.svg", document: {name: "Full OPF stays server-side"} },
      { id: "dashboard", preview: "/layout-examples/dashboard.svg", document: {name: "Full OPF stays server-side"} },
      { id: "metrics", preview: "/layout-previews/metrics.svg", document: {name: "Full OPF stays server-side"} },
    ],
  },
}));

const thumbnail = (slug: string, preview?: string) => renderToStaticMarkup(createElement(LayoutPreview, { slug, preview }));
function findElements(node: unknown, type: unknown): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(child => findElements(child, type));
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as ReactElement<Record<string, unknown>>;
  return [...(element.type === type ? [element] : []), ...findElements(element.props.children, type)];
}

describe("human layout thumbnail selection", () => {
  it("passes only id-to-preview strings across the server/client grid boundary", async () => {
    const page = await renderAstro(LayoutsPage);
    const props = islandProps(page, "layouts-grid");
    expect(props).toBeDefined();
    expect(props!.previews).toEqual({
      scorecard: "/layout-examples/scorecard.svg",
      dashboard: "/layout-examples/dashboard.svg",
      metrics: "/layout-previews/metrics.svg",
    });
    const html = renderToStaticMarkup(createElement(LayoutsGrid, props as unknown as Parameters<typeof LayoutsGrid>[0]));
    for (const id of ["scorecard", "dashboard"]) {
      expect(html).toContain(`src="/layout-examples/${id}.svg"`);
      expect(html).not.toContain(`src="/layout-previews/${id}.svg"`);
    }
  });

  it("keeps matching canonical previews and falls back safely for a missing example", () => {
    expect(thumbnail("metrics", "/layout-previews/metrics.svg")).toContain('src="/layout-previews/metrics.svg"');
    expect(thumbnail("missing/layout")).toContain('src="/layout-previews/missing%2Flayout.svg"');
  });

  it("keeps all twelve homepage paths while passing current server-selected previews", () => {
    const home = LayoutsSection();
    const html = renderToStaticMarkup(home);
    const sources = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(match => match[1]);
    expect(sources).toEqual([
      "cover", "two-column", "image", "metrics", "chart", "hero", "quote", "timeline",
      "pillars", "section", "image-beside", "comparison",
    ].map(id => `/layout-previews/${id}.svg`));
    // The homepage's metrics selection is supplied by the server, too.
    expect(findElements(home, LayoutPreview).find(item => item.props.slug === "metrics")?.props.preview).toBe("/layout-previews/metrics.svg");
  });

  it("excludes full OPF examples from the local client grid module graph", async () => {
    const root = path.resolve(import.meta.dirname, "..");
    const result = await build({
      absWorkingDir: root,
      entryPoints: ["components/layouts-grid.tsx"],
      bundle: true,
      write: false,
      platform: "browser",
      format: "esm",
      metafile: true,
      logLevel: "silent",
      plugins: [{name: "external-packages", setup(builder) {
        builder.onResolve({filter: /^[^./]/}, args => args.path.startsWith("@/") ? undefined : {path: args.path, external: true});
      }}],
    });
    const inputs = Object.keys(result.metafile!.inputs).map(file => file.replaceAll("\\", "/"));
    expect(inputs).toContain("lib/layout-previews.tsx");
    expect(inputs).not.toContain("lib/layout-examples.ts");
    expect(inputs).not.toContain("data/layout-examples.json");
  });
});
