import fs from "node:fs";
import { apiContext } from "./helpers/astro";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GET as getCatalogApi } from "@/src/pages/api/[dimension]";
import { GET as getComposition } from "@/src/pages/api/composition.json";
import { GET as getFontReplacements } from "@/src/pages/api/font-replacements.json";
import { GET as getPagination } from "@/src/pages/api/pagination.json";
import { GET as getSearchIndex } from "@/src/pages/api/search-index.json";
import { GET as getRegistry } from "@/src/pages/registry.json";
import { GET as getLlmsTxt } from "@/src/pages/llms.txt";
import { catalogDimensions } from "@/lib/reference-data";

// Owner decision 2026-09-30: opf.gallery must not show support or progress status.
// Support measurement stays internal to OpenPresentation/opf. This guard keeps the FF-36
// badges, legends, panels, API fields and llms.txt lines from coming back.

const root = path.resolve(import.meta.dirname, "..");

// Patterns that never belong in any public output, including catalog data and article content.
const COMMON_WORDING = [
  /Measured support/i,
  /Measured parity/i,
  /supportStatus/,
  /support-status/i,
  /support-legend/i,
  /Perfect in preview and PowerPoint/i,
  /Carried into PowerPoint export/i,
  /\bparityOnly\b/,
  // Internal program ids (FF-nn, RR-nn) are never public copy.
  /\b(?:FF|RR)-\d+[a-z]?\b/,
  // Progress and status wording: nothing on the site says what is pending or not yet measured.
  />\s*Pending\s*</,
  /"Pending"/,
  /\b(extension|reconciliation|measurement|support|export) pending\b/i,
  /\bpending (extension|reconciliation|measurement|support)\b/i,
  // Support-tier and gap fields (opfSupport, opfStatus, opfGap, opfGapNote, a "gaps" list) are status data, not catalog facts.
  /"opf(?:Support|Status|Gap|GapNote)"\s*:/,
  /"gaps"\s*:/,
];

// Generated machine surfaces (API bodies, llms.txt) also must not carry per-item status lines.
// Catalog data and article prose are exempt: "pipeline:" is ordinary sales content there, and
// the font policy data legitimately says a width is not measured.
// The one ordinary-prose phrase "sales pipeline:" appears in the OPF core `business-review` narrative beat (published verbatim in
// /api/narratives.json); only a bare "pipeline:" label counts as status wording.
const FORBIDDEN_WORDING = [...COMMON_WORDING, /\bparity:/i, /(?<!\bsales )\bpipeline:/i];

const FORBIDDEN_SOURCE = [
  ...FORBIDDEN_WORDING,
  /\bnot (yet )?measured\b/i,
  // Product roadmap and "what is missing" copy is not public either.
  />\s*Roadmap\s*</,
  /Planned next/,
  /need(s)? further \w+ work/i,
  /\bSupportBadge\b/,
  /\bSupportDisclosure\b/,
  /\bSupportLegend\b/,
  /\bSupportStatusPanel\b/,
  /\bgetSupportBadge(Map)?\b/,
  /\bgetSupportStatus\b/,
  /\bwithSupportStatus\b/,
  // Support-tier labels and counts on the headers-footers and image-treatments pages (RR-18).
  /\bNative OPF\b/,
  /\bComposed OPF\b/,
  /\bOPF extension\b/,
  /\bOPF native\b/,
  /\bopfSupport\b/,
  /\bopfGap(Note)?\b/,
];

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(tsx?|mjs|astro)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function violations(text: string, patterns: RegExp[]) {
  return patterns.filter((pattern) => pattern.test(text)).map(String);
}

describe("no public support status", () => {
  it("has no support-status components, data, or code", () => {
    expect(fs.existsSync(path.join(root, "data/support-status.json"))).toBe(false);
    expect(fs.existsSync(path.join(root, "lib/support-status.ts"))).toBe(false);
    expect(fs.existsSync(path.join(root, "lib/support-status-meta.ts"))).toBe(false);
    const components = fs.readdirSync(path.join(root, "components"));
    expect(components.filter((name) => name.startsWith("support-"))).toEqual([]);
  });

  it("keeps support wording and internal program ids out of the site source", () => {
    const found: string[] = [];
    for (const dir of ["src", "components"]) {
      for (const file of walk(path.join(root, dir))) {
        const bad = violations(fs.readFileSync(file, "utf8"), FORBIDDEN_SOURCE);
        if (bad.length) found.push(`${path.relative(root, file)}: ${bad.join(", ")}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("does not annotate /api/<dimension>.json with supportStatus", async () => {
    for (const dimension of catalogDimensions) {
      const slug = dimension.apiPath.replace(/^\/api\//, "");
      const response = await getCatalogApi(apiContext(`https://opf.gallery${dimension.apiPath}`, { dimension: slug }));
      expect(response.status, dimension.apiPath).toBe(200);
      const text = await response.text();
      expect(violations(text, FORBIDDEN_WORDING), dimension.apiPath).toEqual([]);
    }
  });

  it("keeps the other public JSON endpoints free of status wording and program ids", async () => {
    for (const [name, handler] of Object.entries({
      "/api/composition.json": getComposition,
      "/api/pagination.json": getPagination,
      "/api/font-replacements.json": getFontReplacements,
      "/api/search-index.json": getSearchIndex,
      "/registry.json": getRegistry,
    })) {
      const text = await handler().text();
      expect(violations(text, COMMON_WORDING), name).toEqual([]);
    }
  });

  it("keeps the gallery data files and their notes free of program ids and status wording", () => {
    // These files feed public pages and APIs; their notes and descriptions must read as product facts.
    // preview-fonts.json holds unicode ranges (U+24FF-2500), not copy.
    const found: string[] = [];
    const dataRoot = path.join(root, "data");
    const scan = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) scan(full);
        else if (entry.name.endsWith(".json") && entry.name !== "preview-fonts.json") {
          const bad = violations(fs.readFileSync(full, "utf8"), COMMON_WORDING);
          if (bad.length) found.push(`${path.relative(root, full)}: ${bad.join(", ")}`);
        }
      }
    };
    scan(dataRoot);
    expect(found).toEqual([]);

  });

  it("keeps the published catalog files free of status wording and program ids", () => {
    const found: string[] = [];
    const skip = new Set(["opf-editor", "preview-fonts", "qa", "samples"]);
    const scan = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!(dir === path.join(root, "public") && skip.has(entry.name))) scan(full);
        } else if (entry.name.endsWith(".json")) {
          const bad = violations(fs.readFileSync(full, "utf8"), COMMON_WORDING);
          if (bad.length) found.push(`${path.relative(root, full)}: ${bad.join(", ")}`);
        }
      }
    };
    scan(path.join(root, "public"));
    expect(found).toEqual([]);
  });

  it("does not mention measured support in llms.txt", async () => {
    const text = await getLlmsTxt().text();
    expect(text.length).toBeGreaterThan(1000);
    expect(violations(text, FORBIDDEN_WORDING)).toEqual([]);
    expect(text).not.toMatch(/Measured|Support status/);
  });
});
