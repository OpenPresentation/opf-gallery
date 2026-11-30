import { describe, expect, it } from "vitest";
import Footer from "@/src/components/Footer.astro";
import { renderAstro } from "./helpers/astro";
import { relatedSites, siteFamily } from "@/lib/site-family";

describe("site family", () => {
  it("links the format, developer platforms and PowerPoint gallery", () => {
    expect(siteFamily.map((site) => [site.domain, new URL(site.href).hostname])).toEqual([
      ["openpresentation.org", "www.openpresentation.org"],
      ["opf.gallery", "opf.gallery"],
      ["openpresentation.com", "openpresentation.com"],
      ["pptx.dev", "www.pptx.dev"],
      ["pptx.gallery", "www.pptx.gallery"],
    ]);
    expect(relatedSites.map((site) => site.domain)).toEqual(["openpresentation.org", "openpresentation.com", "pptx.dev", "pptx.gallery"]);
  });

  it("renders the related sites in the footer", async () => {
    const html = await renderAstro(Footer);
    const family = html.match(/<nav class="family" aria-label="Related sites">([\s\S]*?)<\/nav>/)?.[1];
    expect(family).toBeDefined();
    const links = [...family!.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
    expect(links).toEqual([
      ["https://www.openpresentation.org", "openpresentation.org"],
      ["https://openpresentation.com", "openpresentation.com"],
      ["https://www.pptx.dev", "pptx.dev"],
      ["https://www.pptx.gallery", "pptx.gallery"],
    ]);
    expect(family).toContain("Open OPF format and tools");
    expect(family).toContain("Hosted developer-platform project");
    expect(html).not.toContain("sponsored\"");
    expect(html).not.toMatch(/utm_/);
    expect(html).not.toMatch(/Tier-1|commercial/i);
  });
});
