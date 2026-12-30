import { describe, expect, it } from "vitest";
import { apiContext } from "./helpers/astro";
import { gallery as defaultCatalog } from "@openpresentation/gallery";
import sitemap from "@/lib/sitemap";
import { GET as getCatalogApi } from "@/src/pages/api/[dimension]";
import { GET as getLlmsTxt } from "@/src/pages/llms.txt";
import { buildSearchIndex } from "@/lib/search-index";
import { buildCatalogItemOpfSnippet } from "@/lib/opf-item-snippets";
import { buildOpfSnippet } from "@/lib/opf-snippets";
import { audienceItems, colorPalettes, narrativeItems, purposeItems, themeItems } from "@/lib/reference-data";
import {gallery} from "@openpresentation/gallery";
const narrativeRecords = {items: Object.entries(gallery.narratives).map(([id,record])=>({id,...record}))};
const audienceRecords = {items: Object.entries(gallery.audiences).map(([id,record])=>({id,...record}))};
import { configHeaders, configRedirects } from "@/cloudflare/site-rules";
import { JSON_ACCEPT_PATTERN, renamedFontSchemeRedirects, retiredAudienceRedirects, retiredThemeRedirects } from "@/lib/opf-catalog-routes";

const sitemapUrls = new Set(sitemap().map((entry) => entry.url));
const searchHrefs = new Set(buildSearchIndex().records.map((record) => record.href));
const page = (path: string) => `https://opf.gallery${path}`;

// Core 0.12.1 deprecates the plural audience ids (replacedBy the singular ids). They stay in the catalog JSON and get no page.
const PLURAL_AUDIENCE_IDS = ["executives", "investors", "customers", "sales-team", "marketing-team", "regulators"];

// The pinned snapshot OPF core keeps of the published catalog (records keyed by id).
type SnapshotRecord = Record<string, any> & { id: string };
const snapshot = (kind: "audiences" | "narratives" | "purposes"): SnapshotRecord[] =>
  Object.entries((defaultCatalog[kind] ?? {}) as Record<string, Record<string, unknown>>).map(([id, record]) => ({ ...record, id }));
const coreAudiences = snapshot("audiences");
const coreNarratives = snapshot("narratives");
const corePurposes = snapshot("purposes");

describe("narrative pages", () => {
  it("has a page for every narrative in the OPF core catalog", () => {
    const ids = new Set(narrativeItems.map((item) => item.id));
    for (const record of coreNarratives) expect(ids.has(record.id), record.id).toBe(true);
    expect(narrativeItems).toHaveLength(coreNarratives.length);
  });

  it("keeps the catalog-only narratives identical to their core records", () => {
    const gallery = new Map(narrativeItems.map((item) => [item.id, item]));
    for (const record of narrativeRecords.items) {
      const item = gallery.get(record.id) as unknown as Record<string, unknown>;
      for (const key of ["$schema", "name", "summary", "description", "audienceFit", "duration", "keywords", "beats"]) {
        if (key in record && item.bestFor === undefined) {
          expect(item[key], `${record.id}.${key}`).toEqual((record as Record<string, unknown>)[key]);
        }
      }
    }
  });

  it("lists every narrative in the sitemap and the search index", () => {
    for (const item of narrativeItems) {
      expect(sitemapUrls.has(page(`/narratives/${item.id}`)), item.id).toBe(true);
      expect(searchHrefs.has(`/narratives/${item.id}`), item.id).toBe(true);
    }
  });

  it("builds the same snippet for the page, the editor and the registry", () => {
    for (const item of narrativeItems) {
      const snippet = buildOpfSnippet("narratives", item.id);
      expect(buildCatalogItemOpfSnippet("narratives", item.id)).toBe(snippet);
      expect(JSON.parse(snippet).narrative).toBe(item.id);
    }
  });
});

describe("audience pages", () => {
  it("has a page for every singular core audience", () => {
    const ids = new Set(audienceItems.map((item) => item.id));
    const singular = coreAudiences.map((record) => record.id);
    for (const id of singular) expect(ids.has(id), id).toBe(true);
    expect(singular).toEqual(expect.arrayContaining(["candidates", "engineering-team"]));
  });

  it("does not add pages for the plural audience ids", () => {
    const ids = new Set(audienceItems.map((item) => item.id));
    for (const id of PLURAL_AUDIENCE_IDS) expect(ids.has(id), id).toBe(false);
  });

  it("retires the plural ids in core: no record, no deprecation, and a redirect to a singular page", () => {
    expect(coreAudiences.filter((record) => record.deprecation)).toEqual([]);
    expect(coreAudiences.map((record) => record.id).filter((id) => PLURAL_AUDIENCE_IDS.includes(id))).toEqual([]);
    expect(Object.keys(retiredAudienceRedirects).sort()).toEqual([...PLURAL_AUDIENCE_IDS].sort());
    const ids = new Set(audienceItems.map((item) => item.id));
    for (const [id, replacement] of Object.entries(retiredAudienceRedirects)) expect(ids.has(replacement), id).toBe(true);
  });

  it("redirects browsers from a plural audience page to the singular page and leaves the catalog JSON alone", async () => {
    const redirects = configRedirects;
    for (const [id, replacement] of Object.entries(retiredAudienceRedirects)) {
      const redirect = redirects.find((entry) => entry.source === `/audiences/${id}`);
      expect(redirect, id).toBeTruthy();
      expect(redirect!.destination).toBe(`/audiences/${replacement}`);
      expect(redirect!.missing).toEqual([{ type: "header", key: "accept", value: JSON_ACCEPT_PATTERN }]);
    }
  });

  it("keeps the plural audiences out of the sitemap and the search index", () => {
    for (const id of PLURAL_AUDIENCE_IDS) {
      expect(sitemapUrls.has(page(`/audiences/${id}`)), id).toBe(false);
      expect(searchHrefs.has(`/audiences/${id}`), id).toBe(false);
    }
  });

  it("keeps the new audiences identical to their core records", () => {
    for (const id of ["candidates", "engineering-team"]) {
      const core = audienceRecords.items.find((record) => record.id === id) as unknown as Record<string, unknown>;
      const item = audienceItems.find((entry) => entry.id === id) as unknown as Record<string, unknown>;
      for (const [key, value] of Object.entries(core)) expect(item[key], `${id}.${key}`).toEqual(value);
    }
  });

  it("lists the new audiences in the sitemap and the search index", () => {
    for (const id of ["candidates", "engineering-team"]) {
      expect(sitemapUrls.has(page(`/audiences/${id}`)), id).toBe(true);
      expect(searchHrefs.has(`/audiences/${id}`), id).toBe(true);
    }
  });
});

describe("purpose pages", () => {
  it("has a page for every purpose in the OPF core catalog", () => {
    expect(purposeItems.map((item) => item.id)).toEqual(corePurposes.map((record) => record.id));
  });

  it("lists the index and every purpose in the sitemap and the search index", () => {
    expect(sitemapUrls.has(page("/purposes"))).toBe(true);
    expect(searchHrefs.has("/purposes")).toBe(true);
    for (const item of purposeItems) {
      expect(sitemapUrls.has(page(`/purposes/${item.id}`)), item.id).toBe(true);
      expect(searchHrefs.has(`/purposes/${item.id}`), item.id).toBe(true);
    }
  });

  it("serves the JSON API and llms.txt entries", async () => {
    const response = await getCatalogApi(apiContext("https://opf.gallery/api/purposes.json", { dimension: "purposes.json" }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.dimension).toBe("purposes");
    expect(body.items).toHaveLength(corePurposes.length);
    const llms = await getLlmsTxt().text();
    expect(llms).toContain("https://opf.gallery/purposes");
    expect(llms).toContain("https://opf.gallery/purposes/decide");
  });

  it("builds a snippet that sets the root purpose", () => {
    for (const item of purposeItems) {
      const snippet = buildCatalogItemOpfSnippet("purposes", item.id);
      expect(JSON.parse(snippet as string).purpose).toBe(item.id);
    }
    expect(buildCatalogItemOpfSnippet("purposes", "no-such-purpose")).toBeNull();
  });
});

// OPF 0.35.0 spelled two font scheme ids right and kept no alias.
describe("renamed font schemes", () => {
  it("has a record and a page for the corrected ids only", () => {
    const ids = new Set(Object.keys(defaultCatalog.fontSchemes));
    for (const [id, replacement] of Object.entries(renamedFontSchemeRedirects)) {
      expect(ids.has(id), id).toBe(false);
      expect(ids.has(replacement), replacement).toBe(true);
      expect(sitemapUrls.has(page(`/font-schemes/${id}`)), id).toBe(false);
      expect(sitemapUrls.has(page(`/font-schemes/${replacement}`)), replacement).toBe(true);
    }
  });

  it("redirects browsers from the old page to the corrected one and leaves the catalog JSON alone", () => {
    expect(Object.keys(renamedFontSchemeRedirects).sort()).toEqual(["noto-naksh-arabic", "noto-sans-devangari"]);
    for (const [id, replacement] of Object.entries(renamedFontSchemeRedirects)) {
      const redirect = configRedirects.find((entry) => entry.source === `/font-schemes/${id}`);
      expect(redirect, id).toMatchObject({ destination: `/font-schemes/${replacement}`, permanent: true });
      expect(redirect!.missing).toEqual([{ type: "header", key: "accept", value: JSON_ACCEPT_PATTERN }]);
    }
  });
});

// The retired dark slug still redirects. Night is a separate catalog record.
describe("theme pages", () => {
  it("lists the twelve current themes and omits the retired dark slug", () => {
    expect(Object.keys(defaultCatalog.themes).sort()).toEqual(["atelier", "boardroom", "bold", "classic", "gazette", "keynote", "minimal", "night", "sidebar", "signal", "studio", "swiss"]);
    expect(themeItems.map((item) => item.id).sort()).toEqual(["atelier", "boardroom", "bold", "classic", "gazette", "keynote", "minimal", "night", "sidebar", "signal", "studio", "swiss"]);
    for (const { id } of themeItems) {
      expect(sitemapUrls.has(page(`/themes/${id}`)), id).toBe(true);
      expect(searchHrefs.has(`/themes/${id}`), id).toBe(true);
    }
    expect(sitemapUrls.has(page("/themes/dark"))).toBe(false);
    expect(searchHrefs.has("/themes/dark")).toBe(false);
  });

  it("redirects browsers from /themes/dark to the themes index and leaves the catalog JSON alone", async () => {
    expect(Object.keys(retiredThemeRedirects)).toEqual(["dark"]);
    const redirects = configRedirects;
    const redirect = redirects.find((entry) => entry.source === "/themes/dark");
    expect(redirect).toMatchObject({ destination: "/themes", permanent: true });
    expect(redirect!.missing).toEqual([{ type: "header", key: "accept", value: JSON_ACCEPT_PATTERN }]);
    expect(sitemapUrls.has(page("/themes"))).toBe(true);
  });

  it("shows each theme's named variants and preserves their exact OPF values", () => {
    const standard = ["light", "light-alt", "dark", "dark-alt"];
    const variantIds: Record<string, string[]> = {
      bold: standard,
      classic: standard,
      minimal: standard,
      gazette: ["light", "cream", "accent", "moss"],
      night: ["dark", "panel", "light-break", "light"],
      studio: ["light", "sand", "accent", "ink"],
      boardroom: ["light", "light-alt", "navy", "ink"],
      sidebar: ["light", "petrol", "dark", "ink"],
      keynote: ["dark", "dark-alt", "light", "light-alt"],
      swiss: ["light", "red", "dark", "dark-alt"],
      atelier: ["light", "light-alt", "dark", "ink"],
      signal: ["light", "white", "cobalt", "dark"],
    };
    for (const theme of themeItems) {
      expect(theme.variants?.map((variant) => variant.id), theme.id).toEqual(variantIds[theme.id]);
      expect(theme.variants, theme.id).toEqual(defaultCatalog.themes[theme.id as keyof typeof defaultCatalog.themes].variants);
    }
  });

  it("lists the 25 published color schemes and omits the retired monochrome palette", () => {
    const ids = Object.keys(defaultCatalog.colorSchemes).sort();
    expect(ids).toHaveLength(25);
    expect(ids).toEqual(expect.arrayContaining(["studio", "night", "gazette", "navy-brass", "midnight"]));
    expect(ids).not.toContain("black-and-white");
    expect(colorPalettes.map(({ id }) => id).sort()).toEqual(ids);
    expect(sitemapUrls.has(page("/colors/black-and-white"))).toBe(false);
    expect(searchHrefs.has("/colors/black-and-white")).toBe(false);
  });
});
