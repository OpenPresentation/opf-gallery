import { spawnSync } from "node:child_process";
import { apiContext } from "./helpers/astro";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fontSchemesData from "@/data/font-schemes.json";
import fontReplacementsData from "@/data/font-replacements.json";
import { GET as getCatalogApi } from "@/src/pages/api/[dimension]";
import { GET as getFontReplacementsApi } from "@/src/pages/api/font-replacements.json";
import { GET as getLlmsTxt } from "@/src/pages/llms.txt";
import {
  fontReplacements,
  getFontReplacement,
  getPreviewFamily,
  getSchemeFontRoles,
  previewsUsePhrase,
  replacementPhrase,
  exportCaveat,
} from "@/lib/font-replacements";
import { previewFontReplacement } from "@/lib/preview-fonts";
import { allFontSchemes, getFontSchemeRouteSlug } from "@/lib/reference-data";
import { buildRegistryDescriptor, getRegistryStaticParams } from "@/lib/registry";
import { buildFontReplacements, coverageProblems, schemeFamilies, STATUSES } from "@/scripts/import-font-replacements.mjs";

const root = path.resolve(import.meta.dirname, "..");
const importer = path.join(root, "scripts/import-font-replacements.mjs");
const fixtureDir = path.join(root, "tests/fixtures");

function usedFamilyNames(): string[] {
  const names = new Set<string>();
  for (const scheme of [...fontSchemesData.items, ...fontSchemesData.legacyItems]) {
    for (const name of [scheme.heading, scheme.body, scheme.major, scheme.minor]) names.add(name);
  }
  return [...names];
}

describe("data/font-replacements.json covers every font scheme", () => {
  it("has a row for every family a scheme names, and no others", () => {
    const rows = new Set(fontReplacements.families.map((entry) => entry.family.toLowerCase()));
    const used = new Set(usedFamilyNames().map((name) => name.toLowerCase()));
    expect([...used].filter((name) => !rows.has(name))).toEqual([]);
    expect([...rows].filter((name) => !used.has(name))).toEqual([]);
    expect(rows.size).toBe(fontReplacements.families.length);
  });

  it("reports no coverage problems (the importer's offline check)", () => {
    expect(coverageProblems(fontReplacementsData, fontSchemesData)).toEqual([]);
  });

  it("resolves every scheme role, and a PPTX export always names the selected font", () => {
    for (const scheme of allFontSchemes) {
      const roles = getSchemeFontRoles(scheme);
      expect(roles.map((role) => role.role)).toEqual(["heading", "body"]);
      for (const role of roles) {
        expect(role.selected).toBe(scheme[role.role]);
        expect(role.entry.family.toLowerCase()).toBe(scheme[role.role].toLowerCase());
      }
    }
  });

  it("maps every scheme to its heading and body family", () => {
    const expected = Object.fromEntries(
      allFontSchemes.map((scheme) => [getFontSchemeRouteSlug(scheme), { heading: scheme.heading, body: scheme.body }]),
    );
    expect(fontReplacements.schemes).toEqual(expected);
  });

  it("gives every row a valid status with the data that status needs", () => {
    for (const entry of fontReplacements.families) {
      expect(STATUSES).toContain(entry.status);
      expect(entry.licenseDetail).toBeTruthy();
      if (entry.status === "open") {
        expect(entry.licenseClass).toBe("open");
        expect(entry.sourceUrl).toMatch(/^https:\/\//);
      } else {
        expect(entry.licenseClass).toBe("proprietary");
        expect(entry.embeddableByOpf).toBe(false);
      }
      if (entry.status === "metric-compatible" || entry.status === "visual look-alike") {
        expect(entry.replacement?.tier).toBe(entry.status);
        expect(entry.replacement?.license).toBeTruthy();
        expect(entry.replacement?.sourceUrl).toMatch(/^https:\/\//);
        // A replacement is itself an open font: its own row says so.
      }
      if (entry.status === "no open replacement") expect(entry.replacement).toBeNull();
    }
  });

  it("only calls a replacement metric-compatible when it was measured", () => {
    for (const entry of fontReplacements.families) {
      if (entry.status !== "metric-compatible") continue;
      expect(entry.replacement?.measured?.meanAbsWidthDelta).toBeLessThan(0.001);
    }
  });

  it("counts the statuses and records the core source", () => {
    const counted = Object.fromEntries(STATUSES.map((status: string) => [status, 0]));
    for (const entry of fontReplacements.families) counted[entry.status] += 1;
    expect(fontReplacements.counts).toEqual({ families: fontReplacements.families.length, ...counted });
    expect(fontReplacements.source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(fontReplacements.source.policy.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(fontReplacements.source.policy.path).toBe("spec/reference/font-policy.json");
  });

  it("names the same replacement font the previews load (data/preview-font-replacements.json)", () => {
    // Both files are generated from core's font policy; the preview stacks must agree with what the pages say.
    for (const entry of fontReplacements.families) {
      const loaded = previewFontReplacement(entry.family);
      expect(loaded, entry.family).toBeTruthy();
      expect(loaded?.family ?? null, entry.family).toBe(getPreviewFamily(entry));
    }
  });

  it("throws for a family that has no data instead of guessing", () => {
    expect(() => getFontReplacement("Definitely Not A Font")).toThrow(/No font replacement data/);
  });

  it("previews with the open font itself, or the open replacement", () => {
    expect(getPreviewFamily(getFontReplacement("Roboto"))).toBe("Roboto");
    expect(getPreviewFamily(getFontReplacement("Arial"))).toBe("Arimo");
    expect(replacementPhrase({ status: "metric-compatible", previewFamily: "Arimo", usedDirectly: true })).toBe(
      "Arimo (metric-compatible)",
    );
    expect(replacementPhrase({ status: "no open replacement", previewFamily: null, usedDirectly: true })).toBe(
      "no open replacement",
    );
    const aptos = { selected: "Aptos", status: "visual look-alike" as const, previewFamily: "Roboto", usedDirectly: true };
    expect(previewsUsePhrase(aptos)).toBe("Aptos if installed, otherwise Roboto (look-alike only)");
    expect(previewsUsePhrase({ selected: "Roboto", status: "open", previewFamily: "Roboto", usedDirectly: true })).toBe(
      "Roboto (open font, used directly)",
    );
  });
});

describe("importer", () => {
  let dir: string;
  const policy = path.join(fixtureDir, "core-font-policy.excerpt.json");
  const schemes = path.join(fixtureDir, "font-schemes.excerpt.json");

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "font-replacements-"));
  });
  afterAll(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  function run(args: string[], env: Record<string, string> = {}) {
    return spawnSync(process.execPath, [importer, ...args], {
      encoding: "utf8",
      env: { ...process.env, OPF_CORE_REPO: path.join(dir, "no-such-core-checkout"), ...env },
    });
  }

  it("builds the fixture: decisions, measurement rules, no open replacement, renamed open family", () => {
    const out = path.join(dir, "fixture.json");
    const result = run([`--policy=${policy}`, "--core-commit=" + "a".repeat(40), `--schemes=${schemes}`, `--out=${out}`]);
    expect(result.status, result.stderr).toBe(0);
    const data = JSON.parse(fs.readFileSync(out, "utf8"));
    const byName = Object.fromEntries(data.families.map((entry: { family: string }) => [entry.family, entry]));

    expect(Object.keys(byName).sort()).toEqual(
      ["Aptos", "Arial", "Arimo", "Cambria", "Roboto", "Segoe UI Emoji", "Source Sans Pro"].sort(),
    );
    expect(data.source.commit).toBe("a".repeat(40));
    expect(data.source.policy.sha256).toBe(
      // Hash of the LF-normalized policy text.
      crypto.createHash("sha256").update(fs.readFileSync(policy, "utf8").replaceAll("\r\n", "\n")).digest("hex"),
    );

    // metric row
    expect(byName.Arial.status).toBe("metric-compatible");
    expect(byName.Arial.replacement).toMatchObject({ family: "Arimo", tier: "metric-compatible", license: "OFL-1.1" });
    expect(byName.Arial.replacement.googleFontsUrl).toBe("https://fonts.google.com/specimen/Arimo");
    expect(byName.Arial.alternates).toEqual(["Liberation Sans"]);
    // a decision supplies family and tier; a measurement of another family is dropped
    expect(byName.Aptos.replacement).toMatchObject({ family: "Roboto", tier: "visual look-alike", provisionalDecision: "aptos-preview" });
    expect(byName.Aptos.replacement.measured).toBeNull();
    expect(byName.Cambria.replacement).toMatchObject({ family: "Caladea", metricModeFallback: true });
    expect(byName.Cambria.replacement.measured.meanAbsWidthDelta).toBe(0.0269);
    // a font with no open replacement is explicit
    expect(byName["Segoe UI Emoji"]).toMatchObject({ status: "no open replacement", replacement: null, licenseClass: "proprietary" });
    // open used directly, and an open family whose preview uses its renamed successor
    expect(byName.Roboto).toMatchObject({ status: "open", replacement: null, usedDirectly: true });
    expect(byName["Source Sans Pro"]).toMatchObject({ status: "open", usedDirectly: false });
    expect(byName["Source Sans Pro"].replacement.family).toBe("Source Sans 3");
    // policy rows with no replacement that no scheme uses stay visible, uncounted
    expect(data.unusedWithoutReplacement.map((entry: { family: string }) => entry.family)).toEqual(["Cambria Math"]);
    expect(data.counts).toEqual({
      families: 7,
      open: 3,
      "metric-compatible": 1,
      "visual look-alike": 2,
      "no open replacement": 1,
    });
    expect(data.schemes["legacy-pair"]).toEqual({ heading: "Source Sans Pro", body: "Arimo" });
    expect(data.policy.provisionalDecisions.decisions["aptos-preview"].replacement).toBe("Roboto");
    // the export caveat is owned by the importer, in one place
    // opf-pptx 0.10.0+ exports the selected name, so no caveat is carried
    expect(data.policy.pptxExport).toEqual({
      writes: "the selected font name",
      availableFrom: null,
      caveat: null,
    });
    expect(data.policy.statement).not.toContain("opf-pptx release");
  });

  it("fails when a scheme names a family the policy has no row for", () => {
    const withMissing = path.join(dir, "missing-schemes.json");
    fs.writeFileSync(
      withMissing,
      JSON.stringify({ items: [{ id: "x", heading: "Comic Sans MS", body: "Arial", major: "Comic Sans MS", minor: "Arial" }] }),
    );
    const result = run([`--policy=${policy}`, `--schemes=${withMissing}`, `--out=${path.join(dir, "missing.json")}`]);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/Comic Sans MS/);
    expect(fs.existsSync(path.join(dir, "missing.json"))).toBe(false);
  });

  it("--check passes on fresh output and fails when the file or the schemes drift", () => {
    const out = path.join(dir, "check.json");
    const base = [`--policy=${policy}`, "--core-commit=" + "b".repeat(40), `--schemes=${schemes}`, `--out=${out}`];
    expect(run(base).status).toBe(0);
    expect(run([...base, "--check"]).status).toBe(0);

    const edited = JSON.parse(fs.readFileSync(out, "utf8"));
    edited.families[0].licenseDetail = "edited by hand";
    fs.writeFileSync(out, `${JSON.stringify(edited, null, 2)}\n`);
    const stale = run([...base, "--check"]);
    expect(stale.status).toBe(1);
    expect(stale.stderr).toMatch(/stale/);

    expect(run(base).status).toBe(0);
    const more = path.join(dir, "more-schemes.json");
    const grown = JSON.parse(fs.readFileSync(schemes, "utf8"));
    grown.items.push({ id: "extra", heading: "Roboto", body: "Aptos", major: "Roboto", minor: "Aptos" });
    fs.writeFileSync(more, JSON.stringify(grown));
    const drifted = run([`--policy=${policy}`, "--core-commit=" + "b".repeat(40), `--schemes=${more}`, `--out=${out}`, "--check"]);
    expect(drifted.status).toBe(1);
    expect(drifted.stderr).toMatch(/stale/);
  });

  it("--check against a core ref compares the policy sha256, not the core commit", () => {
    const repo = path.join(dir, "core-repo");
    fs.mkdirSync(path.join(repo, "spec/reference"), { recursive: true });
    const git = (...args: string[]) =>
      spawnSync("git", ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { encoding: "utf8" });
    git("init", "-q");
    fs.copyFileSync(policy, path.join(repo, "spec/reference/font-policy.json"));
    git("add", "-A");
    expect(git("commit", "-q", "-m", "policy").status).toBe(0);

    const out = path.join(dir, "drift.json");
    const base = [`--core-repo=${repo}`, "--core-ref=HEAD", `--schemes=${schemes}`, `--out=${out}`];
    expect(run(base).status).toBe(0);
    expect(run([...base, "--check"]).status).toBe(0);

    // An unrelated core commit does not make the file stale.
    fs.writeFileSync(path.join(repo, "unrelated.txt"), "x");
    git("add", "-A");
    expect(git("commit", "-q", "-m", "unrelated").status).toBe(0);
    const unrelated = run([...base, "--check"]);
    expect(unrelated.status, unrelated.stderr).toBe(0);
    expect(unrelated.stdout).toMatch(/policy sha256/);

    // A changed policy does.
    const changed = JSON.parse(fs.readFileSync(policy, "utf8"));
    changed.families.find((row: { family: string }) => row.family === "Arial").license = "proprietary (changed)";
    fs.writeFileSync(path.join(repo, "spec/reference/font-policy.json"), JSON.stringify(changed, null, 2));
    git("add", "-A");
    expect(git("commit", "-q", "-m", "policy change").status).toBe(0);
    const stale = run([...base, "--check"]);
    expect(stale.status).toBe(1);
    expect(stale.stderr).toMatch(/policy sha256/);
  });

  it("offline --check (no core checkout) detects a family missing from the file", () => {
    const out = path.join(dir, "offline.json");
    expect(run([`--policy=${policy}`, "--core-commit=" + "c".repeat(40), `--schemes=${schemes}`, `--out=${out}`]).status).toBe(0);
    expect(run([`--schemes=${schemes}`, `--out=${out}`, "--check"]).status).toBe(0);

    const trimmed = JSON.parse(fs.readFileSync(out, "utf8"));
    trimmed.families = trimmed.families.filter((entry: { family: string }) => entry.family !== "Aptos");
    fs.writeFileSync(out, JSON.stringify(trimmed));
    const result = run([`--schemes=${schemes}`, `--out=${out}`, "--check"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/Aptos.*missing/);
  });

  it("schemeFamilies reads heading, body, major and minor from items and legacyItems", () => {
    const families = schemeFamilies(JSON.parse(fs.readFileSync(schemes, "utf8")));
    expect([...families.keys()].sort()).toEqual(
      ["aptos", "arial", "arimo", "cambria", "roboto", "segoe ui emoji", "source sans pro"].sort(),
    );
    expect(() => buildFontReplacements({ policy: { families: [] }, policyText: "", fontSchemes: { items: [{ id: "x", heading: "A", body: "A", major: "A", minor: "A" }] }, commit: null })).toThrow(/no row/);
  });
});

describe("API and page data", () => {
  it("serves /api/font-replacements.json with the source and every family", async () => {
    const response = getFontReplacementsApi();
    const body = await response.json();
    expect(body.dimension).toBe("font-replacements");
    expect(body.source.commit).toBe(fontReplacements.source.commit);
    expect(body.items).toHaveLength(fontReplacements.families.length);
    expect(body.counts.families).toBe(fontReplacements.families.length);
  });

  it("adds fontReplacements to /api/font-schemes.json without touching the scheme records", async () => {
    const response = await getCatalogApi(apiContext("https://opf.gallery/api/font-schemes.json", { dimension: "font-schemes.json" }));
    const body = await response.json();
    expect(body.items).toEqual(fontSchemesData.items);
    expect(body.legacyItems).toEqual(fontSchemesData.legacyItems);
    const arialScheme = allFontSchemes.find((scheme) => scheme.heading === "Arial Black" && scheme.body === "Arial");
    expect(arialScheme).toBeTruthy();
    const arial = body.fontReplacements.bySlug[getFontSchemeRouteSlug(arialScheme!)];
    expect(arial.body).toMatchObject({
      selected: "Arial",
      status: "metric-compatible",
      openReplacement: { family: "Arimo" },
      powerpointExport: { family: "Arial" },
    });
    // the export caveat is retired with opf-pptx 0.10.0+: no availableFrom on the API
    expect(arial.body.powerpointExport).not.toHaveProperty("availableFrom");
    expect(arial.heading).toMatchObject({
      selected: "Arial Black",
      status: "visual look-alike",
      openReplacement: { family: "Montserrat", tier: "visual look-alike" },
      powerpointExport: { family: "Arial Black" },
    });
    expect(Object.keys(body.fontReplacements.bySlug)).toHaveLength(allFontSchemes.length);
    // other dimensions are unchanged
    const layouts = await (
      await getCatalogApi(apiContext("https://opf.gallery/api/layouts.json", { dimension: "layouts.json" }))
    ).json();
    expect(layouts.fontReplacements).toBeUndefined();
  });

  it("adds metadata.font_replacements to font-scheme registry descriptors only", () => {
    const arialScheme = allFontSchemes.find((scheme) => scheme.heading === "Arial Black" && scheme.body === "Arial");
    const descriptor = buildRegistryDescriptor("font-schemes", getFontSchemeRouteSlug(arialScheme!));
    const metadata = descriptor?.metadata as { font_replacements?: { body: { openReplacement: { family: string } } } };
    expect(metadata.font_replacements?.body.openReplacement.family).toBe("Arimo");
    const [layoutParams] = getRegistryStaticParams().filter((params) => params.category === "layouts");
    const layout = buildRegistryDescriptor("layouts", layoutParams.slug);
    expect((layout?.metadata as Record<string, unknown>).font_replacements).toBeUndefined();
  });

  it("lists the replacements in llms.txt", async () => {
    const text = await getLlmsTxt().text();
    expect(text).toContain("## Open replacement fonts");
    expect(text).toContain(fontReplacements.source.commit);
    expect(text).toContain(`- ${fontReplacements.counts.families} families:`);
    expect(text).toContain(exportCaveat().slice(2, -1));
    // a short summary, not one line per family
    expect(text).not.toContain("- Arial: licensed");
    expect(text).toContain("/api/font-replacements.json");
  });
});
