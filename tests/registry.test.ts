import { describe, expect, it } from "vitest";
import {
  buildRegistryDescriptor,
  buildRegistryIndex,
  getRegistryCategoryConfigs,
  getRegistryStaticParams,
} from "@/lib/registry";

describe("registry index", () => {
  const index = buildRegistryIndex();

  it("declares the registry schema and OPF version", () => {
    expect(index.$schema).toMatch(/^https:\/\//);
    expect(index.opf_version).toBeTruthy();
    expect(index.items.length).toBeGreaterThan(0);
  });

  it("has unique registry URLs", () => {
    const urls = index.items.map((item) => item.registry_url);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("uses the descriptor URL pattern for every item", () => {
    for (const item of index.items) {
      expect(item.registry_url).toMatch(
        /^https:\/\/opf\.gallery\/registry\/[a-z-]+\/[^/]+\.json$/
      );
      expect(item.type).toMatch(/^registry:/);
    }
  });
});

describe("registry descriptors", () => {
  const paramsByCategory = new Map<string, string[]>();
  for (const params of getRegistryStaticParams()) {
    const slugs = paramsByCategory.get(params.category) ?? [];
    slugs.push(params.slug);
    paramsByCategory.set(params.category, slugs);
  }

  for (const config of getRegistryCategoryConfigs()) {
    it(`builds a valid descriptor for the first ${config.category} item`, () => {
      const [slug] = paramsByCategory.get(config.category) ?? [];
      expect(slug).toBeTruthy();

      const descriptor = buildRegistryDescriptor(config.category, slug!);
      expect(descriptor).toBeTruthy();
      expect(descriptor!.slug).toBe(slug);
      expect(descriptor!.category).toBe(config.category);
      expect(descriptor!.web_url).toMatch(/^https:\/\//);
      expect(descriptor!.opf.length).toBeGreaterThan(0);

      for (const snippet of descriptor!.opf) {
        expect(() => JSON.parse(snippet.source)).not.toThrow();
      }
    });
  }
});
