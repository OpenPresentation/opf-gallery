import { describe, expect, it } from "vitest";
import layouts from "@/data/layouts.json";
import { layoutRedirects, removedLayoutSlugs } from "@/lib/layout-redirects";

// FA-16: the gallery-only duplicate and alias layouts are gone; FA-24 (OPF 0.15) removed the full-bleed image layout and the -slideimage
// variants, which only opted in to the deck's slide image. Their web URLs redirect to the layout that replaces them.
describe("removed layout slugs", () => {
  const live = new Set(layouts.items.map((layout) => layout.id));

  // OPF 0.34 made org-chart a live layout again, so its old redirect (to hero) is gone.
  it("redirects 486 removed slugs, each to a live layout, and never shadows a live layout", () => {
    expect(Object.keys(removedLayoutSlugs)).toHaveLength(486);
    expect(removedLayoutSlugs["image-bleed"]).toBe("image");
    // OPF 0.35 removed these three; the gallery has process, vertical-process and agenda (with design.titlePosition "start") instead.
    expect(removedLayoutSlugs.flow).toBe("process");
    expect(removedLayoutSlugs["vertical-flow"]).toBe("vertical-process");
    expect(removedLayoutSlugs["agenda-split"]).toBe("agenda");
    expect(removedLayoutSlugs["title-left-slideimage-left"]).toBe("cover");
    expect(Object.keys(removedLayoutSlugs).filter((slug) => slug.includes("slideimage"))).toHaveLength(187);
    for (const [slug, replacement] of Object.entries(removedLayoutSlugs)) {
      expect(live.has(slug), slug).toBe(false);
      expect(replacement === "" || live.has(replacement), `${slug} -> ${replacement}`).toBe(true);
    }
  });

  it("keeps no deprecation marker on any layout record", () => {
    for (const layout of layouts.items) expect(layout, layout.id).not.toHaveProperty("deprecation");
  });

  it("builds a page, a registry and a preview redirect for each removed slug", () => {
    const redirects = layoutRedirects();
    expect(redirects).toHaveLength(Object.keys(removedLayoutSlugs).length * 3 - 2);
    expect(redirects).toContainEqual({ source: "/layouts/title-left", destination: "/layouts/cover", permanent: true,
      missing: [{ type: "header", key: "accept", value: ".*application/json.*" }], });
    expect(redirects).toContainEqual({
      source: "/registry/layouts/list-6x-heading-title-center.json",
      destination: "/registry/layouts/list.json",
      permanent: true,
    });
    expect(redirects).toContainEqual({
      source: "/layout-previews/text-1x-left.svg",
      destination: "/layout-previews/text.svg",
      permanent: true,
    });
  });
});

// Next redirects run before rewrites: excluding JSON keeps the negotiated catalog URL a 404.
describe("layout content negotiation", () => {
  const page = layoutRedirects().find(route => route.source === "/layouts/title-left")!;
  const matches = (accept?: string) => !page.missing?.some(header =>
    accept !== undefined && new RegExp(`^(?:${header.value})$`).test(accept));
  it("retains permanent browser redirects with absent or HTML Accept", () => {
    expect(matches()).toBe(true);
    expect(matches("text/html,application/xhtml+xml")).toBe(true);
  });
  it("does not redirect negotiated OPF records for removed ids", () => {
    expect(matches("application/json")).toBe(false);
    expect(matches("text/html, application/json;q=0.9")).toBe(false);
    expect(layoutRedirects().find(route => route.source.startsWith("/registry/layouts/"))?.missing).toBeUndefined();
    expect(layoutRedirects().find(route => route.source.startsWith("/layout-previews/"))?.missing).toBeUndefined();
  });
});
