import { describe, expect, it } from "vitest";
import { buildEditorUrl, buildHeaderFooterOpfSnippet, buildOpfSnippet, buildPlaygroundUrl, buildSocialPlatformOpfSnippet, OPF_SCHEMA, parseEditorConfig } from "@/lib/opf-snippets";
import { catalogDimensions, getCatalogItemRouteSlug, headerFooterItems, socialPlatformItems } from "@/lib/reference-data";
import { getRegistryCategoryConfigs } from "@/lib/registry";

describe("OPF snippets", () => {
  for (const config of getRegistryCategoryConfigs()) {
    const dimension = catalogDimensions.find((d) => d.slug === config.sourceSlug);

    it(`builds parseable OPF JSON for every ${config.sourceSlug} item`, () => {
      expect(dimension).toBeTruthy();

      for (const item of dimension!.items) {
        const slug = getCatalogItemRouteSlug(item as { slug?: string; id?: string });
        const snippet = buildOpfSnippet(config.opfDimension, slug);

        const parsed = JSON.parse(snippet) as Record<string, unknown>;
        expect(parsed.$schema).toBe(OPF_SCHEMA);
        expect(snippet).toContain(slug);
      }
    });
  }

  it("emits a distinct, self-contained OPF background for every background treatment", () => {
    const slugs = ["solid-color", "subtle-gradient", "geometric-pattern", "photography", "abstract-shapes", "minimal-texture"];
    const docs = slugs.map((slug) => JSON.parse(buildOpfSnippet("backgrounds", slug)) as {
      design: { background: { type: string; pattern?: { preset: string }; src?: string } };
      assets?: Record<string, { src: string }>;
    });
    const backgrounds = docs.map((doc) => JSON.stringify(doc.design.background));
    expect(new Set(backgrounds).size).toBe(slugs.length);
    const presets = docs.flatMap((doc) => doc.design.background.pattern?.preset ?? []);
    expect(presets).toEqual(["openDmnd", "wave", "pct5"]);
    for (const doc of docs) {
      const src = doc.design.background.src;
      if (src?.startsWith("asset:")) expect(doc.assets?.[src.slice("asset:".length)]?.src).toMatch(/^data:image\/png;base64,/);
    }
    // OPF 0.15: an image background is flat ({ type: "image", src, fit, ... }).
    expect(docs[slugs.indexOf("photography")].design.background).toEqual({ type: "image", src: "asset:cover", fit: "cover" });
  });

  it("builds playground deep links containing the slug", () => {
    const url = buildPlaygroundUrl("layouts", "hero-split");
    expect(url).toMatch(/^https:\/\//);
    expect(url).toContain("hero-split");
  });

  it("teaches ColorRef named runs on color-scheme snippets", () => {
    const snippet = buildOpfSnippet("color-schemes", "cool-horizon");
    const parsed = JSON.parse(snippet) as {
      slides: Array<{ text?: Array<{ color?: string }> }>;
    };
    const runs = parsed.slides.flatMap((slide) => slide.text ?? []);
    const colors = runs
      .filter((run): run is { color: string } => typeof run === "object" && run !== null && "color" in run)
      .map((run) => run.color);
    expect(colors).toContain("accent1");
    expect(colors).toContain("textSecondary");
  });

  it("renders social snippets through an organization footer zone", () => {
    for (const social of socialPlatformItems) {
      const parsed = JSON.parse(buildSocialPlatformOpfSnippet(social)) as {
        organization: { name: string; socials: Record<string, string> };
        design: { footer: Record<string, Record<string, unknown>> };
      };
      expect(parsed.design.footer.end).toEqual({ socials: true });
      expect(parsed.design.footer.start).toEqual({ text: "{{organization.name}}" });
      expect(Object.keys(parsed.organization.socials)).toEqual([social.id]);
      expect(parsed.organization.name).toBeTruthy();
    }
  });

  it("builds same-origin editor deep links outside nested anchors", () => {
    const url = buildEditorUrl("layouts", "hero-split");
    expect(url).toBe("/editor?config=layouts%3Ahero-split");
    expect(parseEditorConfig("layouts:hero-split")).toEqual({
      dimension: "layouts",
      slug: "hero-split",
    });
    expect(parseEditorConfig("not-a-dimension:x")).toBeNull();
  });

  describe("headers & footers", () => {
    type Zone = Record<string, unknown> & { date?: { value: string; format: string } };
    type Doc = { design?: Record<string, Record<string, Zone>>; slides: { design?: Record<string, unknown>; section?: string }[]; assets?: Record<string, unknown> };
    const items = headerFooterItems;
    const documents = items.map((item) => JSON.parse(buildHeaderFooterOpfSnippet(item)) as Doc);
    const zones = (doc: Doc) => ["header", "footer"].flatMap((kind) => Object.entries(doc.design?.[kind] ?? {}).map(([zone, value]) => ({ slot: `${kind}.${zone}`, value })));

    it("emits a distinct OPF design for every pattern", () => {
      const designs = documents.map((doc) => JSON.stringify(doc.design));
      expect(new Set(designs).size).toBe(items.length);
    });

    it("expresses every gallery setting in the OPF", () => {
      for (const [index, item] of items.entries()) {
        const doc = documents[index]!, config = item.config, all = zones(doc).map((entry) => entry.value);
        const title = doc.slides[0]!.design ?? {};
        for (const kind of Object.keys(doc.design ?? {})) expect(title[kind] === "none", `${item.slug} ${kind}`).toBe(config.hideOnTitleSlide);
        const numbers = all.filter((zone) => typeof zone.text === "string" && zone.text.includes("{{slide.number}}"));
        expect(numbers.length, item.slug).toBe(config.slideNumbers ? 1 : 0);
        if (config.slideNumbers) expect(numbers[0]?.text, item.slug).toBe(config.slideNumberText);
        // FA-31: the zone flags and the {current}/{total} syntax are gone; values are {{ }} variables in `text`.
        for (const zone of all) for (const removed of ["organization", "speaker", "section", "slideNumber", "slideNumberFormat"]) expect(zone, `${item.slug} has no ${removed} flag`).not.toHaveProperty(removed);
        const dates = all.filter((zone) => zone.date !== undefined);
        expect(dates.map((zone) => zone.date?.format), item.slug).toEqual(config.dateFormat ? [config.dateFormat] : []);
        for (const zone of dates) expect(zone.date?.value, item.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        for (const zone of all) expect(zone.date !== undefined && numbers.includes(zone), `${item.slug} keeps date and number apart`).toBe(false);
        const text = JSON.stringify(doc);
        for (const line of [config.legalLine, config.classificationLine]) if (line) expect(text, item.slug).toContain(line);
        expect(text, item.slug).not.toMatch(/(?<!\{)\{\w+\}(?!\})/);
        if (config.logoPosition) {
          // OPF 0.18: the logo lives on the organization and the zone places it by reference.
          expect(all.some((zone) => zone.image === "var:organization.logo.icon"), item.slug).toBe(true);
          expect((doc as { organization?: { logo?: { src?: string } } }).organization?.logo?.src, item.slug).toMatch(/^data:image\/png;base64,/);
          expect((doc as { assets?: unknown }).assets, item.slug).toBeUndefined();
        }
        if (config.headerContent === "{{slide.section}}") expect(doc.slides.every((slide) => typeof slide.section === "string"), item.slug).toBe(true);
      }
    });

    it("places fields in the zones each preview shows", () => {
      const slot = (slug: string, name: string) => zones(documents[items.findIndex((item) => item.slug === slug)]!).find((entry) => entry.slot === name)?.value;
      expect(slot("dated-footer", "footer.start")).toEqual({ date: { value: "2026-04-23", format: "MMM d, yyyy" } });
      expect(slot("client-delivery-footer", "footer.start")).toEqual({ text: "Prepared for Northstar Health" });
      expect(slot("client-delivery-footer", "footer.center")).toEqual({ date: { value: "2026-04-23", format: "MMM yyyy" } });
      expect(slot("classification-banner", "header.center")).toEqual({ text: "Internal Use Only" });
      expect(slot("classification-banner", "footer.start")).toEqual({ text: "Handle according to company policy" });
      expect(slot("version-control-footer", "footer.start")).toEqual({ text: "v0.8" });
      expect(slot("section-marker-header", "header.start")).toEqual({ text: "{{slide.section}}" });
      expect(slot("slide-number-only", "footer.end")).toEqual({ text: "{{slide.number}}" });
      expect(slot("slide-number-progress", "footer.end")).toEqual({ text: "{{slide.number}} / {{deck.slideCount}}" });
      expect(slot("brand-logo-footer", "footer.start")).toEqual({ image: "var:organization.logo.icon", text: "{{organization.name}}" });
      expect(slot("appendix-numbering", "footer.end")).toEqual({ text: "A-{{slide.number}}" });
    });

    it("builds the same pattern document on the editor route", () => {
      for (const item of items) expect(JSON.parse(buildOpfSnippet("headers-footers", item.slug))).toEqual(JSON.parse(buildHeaderFooterOpfSnippet(item)));
    });
  });
});
