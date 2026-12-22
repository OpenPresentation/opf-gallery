import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import schemesData from "@/data/font-schemes.json";
import manifest from "@/data/preview-fonts.json";
import replacementData from "@/data/preview-font-replacements.json";
import { previewFontReplacement, previewFontStack } from "@/lib/preview-fonts";
import * as generator from "../scripts/sync-preview-fonts.mjs";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
const sha256 = (buffer: Buffer | string) => crypto.createHash("sha256").update(buffer).digest("hex");
const lf = (text: string) => text.replace(/\r\n/g, "\n");

type Scheme = (typeof schemesData.items)[number] & { legacy?: boolean };
const schemes = [...schemesData.items, ...schemesData.legacyItems] as Scheme[];
type Face = { subset?: string; weight: string; style: string; file: string; unicodeRange: string; bytes: number; sha256: string };
type Entry = {
  family: string;
  kind: "static" | "variable" | "upstream" | "renderer";
  package?: string;
  version: string;
  license: string;
  licenseFile: string;
  licenseSha256: string;
  copyright: string;
  source: string;
  upstream: string;
  usedAs: string[];
  weights: number[];
  coverageGaps: string;
  faces: Face[];
  // upstream families only
  repository?: string;
  commit?: string;
  directory?: string;
  vendoredDir?: string;
  reservedFontNames?: string[];
  unmodifiedUpstream?: { file: string; url: string; sha256: string }[];
  // renderer families only (unmodified faces vendored by the pinned @openpresentation/opf-render)
  fontVersion?: string;
  unmodifiedVendored?: { file: string; upstreamUrl: string; sha256: string }[];
};
const families = manifest.families as Entry[];
const packaged = families.filter((entry) => entry.kind === "static" || entry.kind === "variable");
const upstream = families.filter((entry) => entry.kind === "upstream");
const renderer = families.filter((entry) => entry.kind === "renderer");
const byFamily = new Map(families.map((entry) => [entry.family, entry]));

const ALLOWED = ["OFL-1.1", "Apache-2.0", "MIT", "UFL-1.0"];
// Characters a scheme's own sample text uses that the policy's replacement face does not cover. These are gaps in
// the policy/catalog pairing (Sylfaen's Georgian sample previews with Noto Sans, which has no Georgian; the Mongolian
// scheme's sample is Cyrillic and Noto Sans Mongolian is the traditional script). They fall back to the generic family
// and are recorded in data/preview-fonts.json as coverageGaps. A new gap fails this test.
// The first family of a stack does not always cover the sample's script. The OPF 0.35 language defaults name a Latin-first family
// (Arial, Ebrima, Segoe UI); their stacks name the script face OPF draws next (Noto Naskh Arabic, Noto Sans Ethiopic, Noto Sans Hebrew).
const KNOWN_COVERAGE_GAPS: Record<string, string> = {
  Arimo: "نصواضحبجملتي",
  "Noto Sans": "ესჩმიახლአማርኛቋንእጅግጥሩነው።",
  "Red Hat Display": "זהכתובגפן",
  "Noto Sans Mongolian": "Энэмашсйх",
};

function stackFamilies(stack: string) {
  return stack.split(",").map((part) => part.trim().replace(/^"|"$/g, ""));
}

describe("preview font stacks", () => {
  it("keeps the selected font first and follows it with the policy replacement", () => {
    expect(previewFontStack('"Aptos", sans-serif')).toBe('"Aptos", "Intos", sans-serif');
    expect(previewFontStack('"Aptos Display", sans-serif')).toBe('"Aptos Display", "Intos Display", sans-serif');
    expect(previewFontStack('"Calibri", sans-serif')).toBe('"Calibri", "Carlito", sans-serif');
    expect(previewFontStack('"Arial", sans-serif')).toBe('"Arial", "Arimo", sans-serif');
    expect(previewFontStack("Arial, sans-serif")).toBe('"Arial", "Arimo", sans-serif');
    expect(previewFontStack('"Times New Roman", serif')).toBe('"Times New Roman", "Tinos", serif');
    expect(previewFontStack('"Courier New", monospace')).toBe('"Courier New", "Cousine", monospace');
    expect(previewFontStack('"Georgia", serif')).toBe('"Georgia", "Gelasio", serif');
  });

  it("records the metric-compatible and visual-only tiers from the policy", () => {
    expect(previewFontReplacement("Calibri")).toEqual({ family: "Carlito", compatibility: "metric" });
    expect(previewFontReplacement("Arial")).toEqual({ family: "Arimo", compatibility: "metric" });
    expect(previewFontReplacement("Times New Roman")).toEqual({ family: "Tinos", compatibility: "metric" });
    expect(previewFontReplacement("Courier New")).toEqual({ family: "Cousine", compatibility: "metric" });
    expect(previewFontReplacement("Aptos")).toEqual({ family: "Intos", compatibility: "metric" });
    expect(previewFontReplacement("Aptos Display")).toEqual({ family: "Intos Display", compatibility: "metric" });
  });

  it("keeps an open family's stack and resolves a renamed open family to its successor", () => {
    expect(previewFontStack('"Montserrat", sans-serif')).toBe('"Montserrat", sans-serif');
    expect(previewFontStack('"Source Sans Pro", sans-serif')).toBe('"Source Sans Pro", "Source Sans 3", sans-serif');
  });

  it("leaves an unknown family's stack alone instead of inventing a replacement", () => {
    expect(previewFontStack('"Not A Real Font", serif')).toBe('"Not A Real Font", serif');
  });
});

describe("every font scheme resolves to a bundled face", () => {
  it("covers the 106 upstream schemes and the legacy schemes", () => {
    expect(schemes.length).toBe(schemesData.upstreamCount + schemesData.legacyCount);
  });

  for (const scheme of schemes) {
    const id = scheme.id ?? scheme.name;
    for (const [role, stack, weight] of [
      ["heading", scheme.headingStack, scheme.headingWeight],
      ["body", scheme.bodyStack, scheme.bodyWeight],
    ] as const) {
      it(`${id} ${role}: ${stack}`, () => {
        const preview = previewFontStack(stack);
        const [selected, ...rest] = stackFamilies(preview);
        const replacement = previewFontReplacement(selected);
        expect(replacement, `${selected} has no policy row in data/preview-font-replacements.json`).toBeDefined();
        expect(replacement!.family, `${selected} has no open replacement in the policy`).toBeTruthy();
        const drawn = replacement!.family!;
        // Selected first, then the replacement (unless the family is its own bundled open face), then the generic.
        if (drawn !== selected) expect(rest[0]).toBe(drawn);
        else expect(replacement!.compatibility).toBe("open");
        const entry = byFamily.get(drawn);
        expect(entry, `no bundled face for ${drawn}`).toBeDefined();
        expect(entry!.faces.length).toBeGreaterThan(0);
        expect(entry!.usedAs).toContain(selected);
        expect(entry!.weights).toContain(weight);
      });
    }
  }
});

describe("bundled faces", () => {
  it("never bundle a licensed family under its own name", () => {
    for (const entry of families) {
      const selfRow = previewFontReplacement(entry.family);
      if (selfRow) expect(selfRow.compatibility, `${entry.family} is licensed but bundled`).toBe("open");
    }
  });

  it("records an allowed SPDX license verified from the shipped LICENSE file, plus source, version and sha256", () => {
    const pkg = JSON.parse(read("package.json"));
    const specs = { ...pkg.dependencies, ...pkg.devDependencies } as Record<string, string>;
    expect(packaged.length + upstream.length + renderer.length).toBe(families.length);
    for (const entry of packaged) {
      expect(ALLOWED, entry.family).toContain(entry.license);
      expect(entry.package, entry.family).toMatch(/^@fontsource(-variable)?\//);
      const dir = path.join(root, "node_modules", ...entry.package!.split("/"));
      const licenseText = fs.readFileSync(path.join(dir, "LICENSE"), "utf8");
      expect(generator.spdxFromLicenseText(licenseText), `${entry.package}/LICENSE`).toBe(entry.license);
      expect(sha256(lf(licenseText)), `${entry.package}/LICENSE hash`).toBe(entry.licenseSha256);
      const installed = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
      expect(installed.license, entry.package).toBe(entry.license);
      expect(installed.version).toBe(entry.version);
      expect(specs[entry.package!], `${entry.package} must be pinned exactly`).toBe(entry.version);
      expect(entry.source).toContain(`${entry.package}/v/${entry.version}`);
      expect(entry.upstream).toMatch(/^https:\/\//);
      for (const face of entry.faces) {
        expect(face.sha256).toMatch(/^[0-9a-f]{64}$/);
        expect(sha256(fs.readFileSync(path.join(dir, face.file))), `${entry.package}/${face.file}`).toBe(face.sha256);
      }
    }
  });

  it("serves Intos as the unmodified faces vendored by the exactly pinned opf-render package, verified against its PROVENANCE hashes", () => {
    const pkg = JSON.parse(read("package.json"));
    const specs = { ...pkg.dependencies, ...pkg.devDependencies } as Record<string, string>;
    expect(renderer.map((entry) => entry.family).sort()).toEqual(["Intos", "Intos Display"]);
    const dir = path.join(root, "node_modules", "@openpresentation", "opf-render");
    const installed = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    for (const entry of renderer) {
      expect(entry.package).toBe("@openpresentation/opf-render");
      expect(specs[entry.package!], "the renderer must be pinned exactly").toBe(entry.version);
      expect(installed.version).toBe(entry.version);
      expect(ALLOWED, entry.family).toContain(entry.license);
      expect(entry.license).toBe("OFL-1.1");
      expect(entry.reservedFontNames).toEqual([]);
      expect(entry.directory).toBe("fonts/intos");
      const vendored = path.join(dir, entry.directory!);
      const licenseBytes = fs.readFileSync(path.join(vendored, "OFL.txt"));
      expect(generator.spdxFromLicenseText(licenseBytes.toString("utf8"))).toBe("OFL-1.1");
      expect(sha256(licenseBytes)).toBe(entry.licenseSha256);
      expect(entry.upstream).toMatch(/^https:\/\//);
      expect(entry.faces.length).toBeGreaterThan(0);
      expect(entry.unmodifiedVendored!.map((item) => item.file)).toEqual(entry.faces.map((face) => face.file));
      for (const face of entry.faces) {
        expect(face.style).toBe("normal");
        expect(face.file).toMatch(/\.ttf$/);
        // the served file is the renderer's file byte for byte; only the @font-face rule around it is ours
        expect(sha256(fs.readFileSync(path.join(vendored, face.file))), face.file).toBe(face.sha256);
      }
    }
  });

  it("serves Reserved Font Name families as the unmodified upstream files, verified against the pinned hashes", () => {
    const pkg = JSON.parse(read("package.json"));
    const specs = { ...pkg.dependencies, ...pkg.devDependencies } as Record<string, string>;
    expect(upstream.map((entry) => entry.family).sort()).toEqual(Object.keys(generator.UPSTREAM_FAMILIES).sort());
    for (const entry of upstream) {
      const config = generator.UPSTREAM_FAMILIES[entry.family as keyof typeof generator.UPSTREAM_FAMILIES];
      expect(entry.package, `${entry.family} is not an npm package`).toBeUndefined();
      expect(Object.keys(specs).filter((name) => name.endsWith(`/${generator.familySlug(entry.family)}`)), `${entry.family}: remove its @fontsource package`).toEqual([]);
      expect(entry.repository).toBe("google/fonts");
      expect(entry.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(entry.commit).toBe(generator.UPSTREAM_COMMIT);
      expect(entry.directory).toBe(config.dir);
      expect(entry.source).toBe(`https://github.com/google/fonts/tree/${entry.commit}/${entry.directory}`);
      expect(entry.vendoredDir).toBe(generator.upstreamVendoredDir(entry.family));

      // License: the upstream OFL.txt, byte-identical to the pinned file, detected as the declared SPDX id.
      const license = fs.readFileSync(path.join(root, entry.licenseFile));
      expect(entry.licenseFile).toBe(`${entry.vendoredDir}/OFL.txt`);
      expect(sha256(license), entry.licenseFile).toBe(entry.licenseSha256);
      expect(entry.licenseSha256).toBe(config.license.sha256);
      expect(generator.spdxFromLicenseText(license.toString("utf8")), entry.licenseFile).toBe(entry.license);
      expect(entry.license).toBe("OFL-1.1");
      expect(entry.reservedFontNames).toEqual(generator.reservedFontNamesFrom(license.toString("utf8")));
      expect(entry.reservedFontNames!.length, `${entry.family} reserves a name`).toBeGreaterThan(0);
      expect(entry.copyright).toContain("Copyright");

      // Faces: each served file is the vendored upstream file, byte-identical to the pinned URL's recorded hash.
      expect(entry.faces.map((face) => face.file).sort()).toEqual(config.faces.map((face) => face.file).sort());
      expect(entry.unmodifiedUpstream).toHaveLength(entry.faces.length);
      for (const face of entry.faces) {
        const bytes = fs.readFileSync(path.join(root, entry.vendoredDir!, face.file));
        expect(sha256(bytes), face.file).toBe(face.sha256);
        expect(bytes.length).toBe(face.bytes);
        expect(config.faces.find((item) => item.file === face.file)?.sha256).toBe(face.sha256);
        const font = generator.readSfnt(bytes);
        expect(font.family).toBe(entry.family);
        expect(font.italic).toBe(false);
        expect(face.unicodeRange).toBe(generator.formatRanges(font.codePoints));
        const record = entry.unmodifiedUpstream!.find((item) => item.file === face.file);
        expect(record, face.file).toBeDefined();
        expect(record!.sha256).toBe(face.sha256);
        expect(record!.url).toBe(`https://raw.githubusercontent.com/google/fonts/${entry.commit}/${entry.directory}/${face.file}`);
      }
      for (const weight of entry.weights) {
        expect(
          entry.faces.some((face) => {
            const [lo, hi = lo] = face.weight.split(" ").map(Number);
            return weight >= lo && weight <= hi;
          }),
          `${entry.family} ${weight}`,
        ).toBe(true);
      }
    }
  });

  it("vendors only the upstream files it lists, byte for byte (no line-ending conversion)", () => {
    expect(generator.unlistedUpstreamFiles()).toEqual([]);
    for (const file of generator.upstreamFiles()) expect(sha256(fs.readFileSync(path.join(root, file.path))), file.path).toBe(file.sha256);
    expect(read(".gitattributes")).toMatch(/^fonts\/upstream\/\*\* -text$/m);
  });

  it("ships the license notice for every bundled family", () => {
    const notice = read("public/preview-fonts/LICENSES.txt");
    for (const entry of families) expect(notice, entry.family).toContain(`${entry.family} ${entry.version} - ${entry.license}`);
    expect(notice).toContain("SIL OPEN FONT LICENSE Version 1.1");
  });

  it("covers every character the previews draw, except the recorded gaps", () => {
    const need = new Map<string, Set<string>>();
    for (const scheme of schemes as never[]) {
      for (const run of generator.renderedRuns(scheme) as { selected: string; text: string }[]) {
        const drawn = previewFontReplacement(run.selected)?.family;
        expect(drawn, run.selected).toBeTruthy();
        const chars = need.get(drawn!) ?? new Set<string>();
        for (const char of run.text) chars.add(char);
        need.set(drawn!, chars);
      }
    }
    for (const [family, chars] of need) {
      const ranges = byFamily.get(family)!.faces.flatMap((face) => generator.parseRanges(face.unicodeRange));
      const missing = [...chars].filter((char) => !generator.inRanges(char.codePointAt(0)!, ranges)).join("");
      expect(missing, `${family} lacks glyph coverage`).toBe(KNOWN_COVERAGE_GAPS[family] ?? "");
      expect(byFamily.get(family)!.coverageGaps).toBe(KNOWN_COVERAGE_GAPS[family] ?? "");
    }
  });

  it("has generated CSS whose every url() is a bundled font file (woff2, or an unmodified upstream TTF)", () => {
    for (const entry of families) {
      const css = read(`styles/preview-fonts/${generator.familySlug(entry.family)}.css`);
      const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((match) => match[1].replace(/^"|"$/g, ""));
      expect(urls.length).toBe(entry.faces.length);
      for (const [index, url] of urls.entries()) {
        if (entry.kind === "upstream") {
          // The unmodified upstream TTF, byte for byte; only the @font-face rule around it is ours.
          expect(url).toBe(`../../${entry.vendoredDir}/${entry.faces[index].file}`);
          expect(url).toMatch(/\.ttf$/);
          expect(sha256(fs.readFileSync(path.join(root, "styles/preview-fonts", url))), url).toBe(entry.faces[index].sha256);
        } else if (entry.kind === "renderer") {
          expect(url).toBe(`../../node_modules/@openpresentation/opf-render/${entry.directory}/${entry.faces[index].file}`);
          expect(sha256(fs.readFileSync(path.join(root, "styles/preview-fonts", url))), url).toBe(entry.faces[index].sha256);
        } else {
          expect(url).toMatch(/^\.\.\/\.\.\/node_modules\/@fontsource(-variable)?\/[^/]+\/files\/[^/]+\.woff2$/);
        }
        expect(fs.existsSync(path.join(root, "styles/preview-fonts", url)), url).toBe(true);
      }
      expect(css).toContain(`font-family: "${entry.family}";`);
    }
    const all = read("styles/preview-fonts/all.css");
    for (const entry of families) expect(all).toContain(`./${generator.familySlug(entry.family)}.css`);
  });

  it("is current with core's font policy snapshot, the schemes and the pinned packages", () => {
    const outputs = generator.build({ check: true }) as Map<string, string>;
    expect(outputs.size).toBeGreaterThan(families.length);
    for (const [file, text] of outputs) expect(lf(read(file)), `${file} is stale; run pnpm sync:preview-fonts`).toBe(text);
    const stale = fs
      .readdirSync(path.join(root, "styles/preview-fonts"))
      .map((name) => `styles/preview-fonts/${name}`)
      .filter((file) => !outputs.has(file));
    expect(stale).toEqual([]);
    expect(replacementData.policy.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});

const CDN_HOSTS = [
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "use.typekit.net",
  "p.typekit.net",
  "fonts.adobe.com",
  "fonts.bunny.net",
  "fonts.cdnfonts.com",
  "cdn.jsdelivr.net",
  "cdnjs.cloudflare.com",
  "unpkg.com",
  "kit.fontawesome.com",
  "use.fontawesome.com",
];

function walk(dir: string, accept: (file: string) => boolean, out: string[] = []) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walk(rel, accept, out);
    else if (accept(rel)) out.push(rel);
  }
  return out;
}

describe("no font CDN", () => {
  const sources = ["src", "components", "lib", "styles"].flatMap((dir) => walk(dir, (file) => /\.(css|tsx?|mjs|astro)$/.test(file)));

  it("references no font CDN host or remote url() from any gallery CSS or source", () => {
    expect(sources.length).toBeGreaterThan(50);
    for (const file of sources) {
      const text = read(file);
      for (const host of CDN_HOSTS) expect(text, `${file} references ${host}`).not.toContain(host);
      if (file.endsWith(".css")) {
        expect(text, `${file} loads a remote resource`).not.toMatch(/url\(\s*["']?(https?:)?\/\//);
        expect(text, `${file} imports a remote stylesheet`).not.toMatch(/@import\s+(url\()?["']?(https?:)?\/\//);
      }
    }
  });

  it("never renders the catalog's webFontUrl (upstream metadata that points at a CDN)", () => {
    // The type (lib/reference-data.ts) and the API docs mention the field: it is kept as null for compatibility.
    // lib/opf-catalog.mjs only lists it among the gallery-only fields that move into the record's `x-gallery` member.
    const mentions = ["lib/reference-data.ts", "src/pages/docs/api/index.astro", "lib/opf-catalog.mjs"];
    for (const file of sources.filter((name) => !mentions.some((mention) => name.endsWith(mention)))) {
      expect(read(file), file).not.toMatch(/webFontUrl/);
    }
  });

  it("does not add a preconnect or stylesheet link to a font host", () => {
    for (const file of sources.filter((name) => name.endsWith(".tsx") || name.endsWith(".astro"))) {
      expect(read(file), file).not.toMatch(/rel=["'](preconnect|stylesheet)["'][^>]*href=["']https?:/);
    }
  });
});
