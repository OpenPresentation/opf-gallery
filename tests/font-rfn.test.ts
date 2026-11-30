// FF-31: Reserved Font Names. OFL restricts a MODIFIED version from using the reserved name in its name, so the rule is
// "modified AND its name contains the Reserved Font Name", not "a Reserved Font Name is declared" (owner decision,
// 2026-09-29). A subset, instance or woff2 conversion is a modified version. It is fine when the family and served file
// names do not contain the reserved name (Noto Sans JP reserves "Source"). When they do (Carlito, Raleway, Lora, Playfair
// Display) the family must be served as the unmodified files its copyright holder released. A family proves that with
// `unmodifiedUpstream: [{ file, url, sha256 }]` in data/preview-fonts.json, one record per served face, where sha256 equals
// the served face's own hash (byte-identical) and url is a commit-pinned raw file or release asset of an allowlisted repository.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const manifest = JSON.parse(readFileSync(path.join(root, "data", "preview-fonts.json"), "utf8")) as {
  families: {
    family: string;
    kind: string;
    package?: string;
    licenseFile: string;
    faces: { file: string; sha256: string }[];
    unmodifiedUpstream?: { file: string; url: string; sha256: string }[];
  }[];
};

const ALLOWED_UPSTREAM_REPOSITORIES = ["google/fonts"];

function isUnmodifiedUpstreamUrl(url: string) {
  const match =
    /^https:\/\/raw\.githubusercontent\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/[0-9a-f]{40}\/\S+\.(?:ttf|otf)$/.exec(url) ??
    /^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/releases\/download\/\S+\.(?:ttf|otf)$/.exec(url);
  return Boolean(match) && ALLOWED_UPSTREAM_REPOSITORIES.includes(match![1]);
}

/** The copyright block precedes the license title; the OFL's own definition of "Reserved Font Name" is not a declaration. */
function licenseHeader(license: string) {
  const boundary = license.search(/-{10,}\s*\r?\n\s*SIL\s+OPEN\s+FONT\s+LICENSE|\bPREAMBLE\b/i);
  const header = boundary === -1 ? license.slice(0, 4000) : license.slice(0, boundary);
  return header.replace(/["“]?Reserved\s+Font\s+Name["”]?\s+refers\s+to[^]*?(?:\.\s|$)/gi, " ");
}

function mentionsReservedFontName(license: string) {
  return /Reserved\s+Font\s+Names?/i.test(licenseHeader(license));
}

/** Fails closed: a notice that mentions a Reserved Font Name but yields no readable name throws instead of reporting none. */
function reservedFontNames(license: string) {
  const names: string[] = [];
  const clause = /Reserved\s+Font\s+Names?\s*(?:is|are|:|=)?\s*((?:["“'‘][^"”'’\n]+["”'’](?:\s*(?:,|and|&)\s*)?)+|[^\s"“'‘().,;\n][^().,;\n]*)/gi;
  for (const match of licenseHeader(license).matchAll(clause)) {
    const quoted = [...match[1].matchAll(/["“'‘]([^"”'’\n]+)["”'’]/g)].map((item) => item[1].trim());
    names.push(...(quoted.length ? quoted : [match[1].trim()]));
  }
  const result = [...new Set(names.filter(Boolean))];
  if (mentionsReservedFontName(license) && result.length === 0) {
    throw new Error("The notice mentions a Reserved Font Name but no name could be read from it; review the license file.");
  }
  return result;
}

/**
 * Reserved Font Names that the family's upstream OFL.txt declares (google/fonts at 23e54b51ddff, read 2026-09-29) although
 * the license file @fontsource ships omits them. Noto Sans JP, SC, TC and KR: "Source" (Adobe). (Carlito's is now read
 * from the upstream OFL.txt the gallery ships.)
 */
const UPSTREAM_DECLARED_RFN: Record<string, string[]> = {
  "Noto Sans JP": ["Source"],
  "Noto Sans SC": ["Source"],
  "Noto Sans TC": ["Source"],
  "Noto Sans KR": ["Source"],
};

/** Families that use their reserved name in a modified version and must switch to unmodified upstream files. May only shrink. */
const PENDING_UNMODIFIED_UPSTREAM = new Set<string>();

function namesFor(entry: (typeof manifest.families)[number]) {
  // A @fontsource family's license ships in its package; an upstream family's is the vendored upstream OFL.txt.
  const licensePath = entry.package ? path.join(root, "node_modules", entry.package, "LICENSE") : path.join(root, entry.licenseFile);
  const license = readFileSync(licensePath, "utf8");
  return [...new Set([...reservedFontNames(license), ...(UPSTREAM_DECLARED_RFN[entry.family] ?? [])])];
}

function isProvenUnmodified(entry: (typeof manifest.families)[number]) {
  const proof = entry.unmodifiedUpstream ?? [];
  return (
    entry.faces.length > 0 &&
    entry.faces.every((face) =>
      proof.some((record) => record.file === face.file && record.sha256 === face.sha256 && isUnmodifiedUpstreamUrl(record.url)),
    )
  );
}

/** A served family or file name that contains a reserved name (case-insensitive). */
function nameContains(entry: (typeof manifest.families)[number], reserved: string[]) {
  const names = [entry.family, ...entry.faces.map((face) => path.basename(face.file))].map((name) => name.toLowerCase());
  return reserved.some((rfn) => names.some((name) => name.includes(rfn.toLowerCase())));
}

describe("Reserved Font Names: a modified version must not use the reserved name", () => {
  const withRfn = manifest.families.filter((entry) => namesFor(entry).length > 0);

  it("knows the families that reserve a name", () => {
    expect(withRfn.map((entry) => entry.family).sort()).toEqual(
      ["Carlito", "Lora", "Noto Sans JP", "Noto Sans KR", "Noto Sans SC", "Noto Sans TC", "Playfair Display", "Raleway"].sort(),
    );
  });

  it("requires unmodified upstream files when a modified version's name contains the reserved name", () => {
    const violators: string[] = [];
    for (const entry of withRfn) {
      const usesReservedName = nameContains(entry, namesFor(entry));
      if (usesReservedName && !isProvenUnmodified(entry)) violators.push(entry.family);
      if (usesReservedName && isProvenUnmodified(entry)) {
        expect(PENDING_UNMODIFIED_UPSTREAM.has(entry.family), `${entry.family} ships unmodified upstream files now; remove it from PENDING_UNMODIFIED_UPSTREAM`).toBe(false);
      }
    }
    // Every violator is listed as pending, and every pending entry is still a violator (the list may only shrink).
    expect(violators.sort(), "a family serves a modified font under its reserved name; bundle the unmodified upstream file and record unmodifiedUpstream [{ file, url, sha256 }] for every served face").toEqual([...PENDING_UNMODIFIED_UPSTREAM].sort());
  });

  it("does not treat a reserved name that the served names do not contain as a problem", () => {
    const cjk = manifest.families.filter((entry) => /^Noto Sans (JP|SC|TC|KR)$/.test(entry.family));
    expect(cjk).toHaveLength(4);
    for (const entry of cjk) expect(nameContains(entry, ["Source"]), entry.family).toBe(false);
  });

  it("reads Reserved Font Names in any wording and fails closed", () => {
    const divider = "-----------------------------------------------------------\nSIL OPEN FONT LICENSE Version 1.1 - 26 February 2007\n-----------------------------------------------------------\n";
    const header = (text: string) => text + "\n\n" + divider;
    expect(reservedFontNames(header('Copyright 2020 The Z Authors, with Reserved Font Name "Zed".'))).toEqual(["Zed"]);
    expect(reservedFontNames(header("Copyright 2020 The Z Authors, with Reserved Font Name Zed."))).toEqual(["Zed"]);
    expect(reservedFontNames(header('Copyright 2020 The Z Authors (Reserved Font Name "Zed")'))).toEqual(["Zed"]);
    expect(reservedFontNames(header("Copyright 2020 The Z Authors"))).toEqual([]);
    expect(() => reservedFontNames(header("Copyright 2020 The Z Authors. This font has no Reserved Font Name."))).toThrow(/no name could be read/);
    const definitionOnly = 'Copyright 2020 The Z Authors\n\nThis Font Software is licensed under the SIL Open Font License, Version 1.1.\n"Reserved Font Name" refers to any names specified as such after the copyright statement(s).\n';
    expect(reservedFontNames(definitionOnly)).toEqual([]);
  });

  it("only allows commit-pinned URLs from allowlisted upstream repositories", () => {
    const pinned = "https://raw.githubusercontent.com/google/fonts/23e54b51ddffbc7713c583748e3bd86f62b1fa4a/ofl/raleway/Raleway[wght].ttf";
    expect(isUnmodifiedUpstreamUrl(pinned)).toBe(true);
    expect(isUnmodifiedUpstreamUrl(pinned.replace("23e54b51ddffbc7713c583748e3bd86f62b1fa4a", "main"))).toBe(false);
    expect(isUnmodifiedUpstreamUrl(pinned.replace("/google/fonts/", "/someone/else/"))).toBe(false);
    expect(isUnmodifiedUpstreamUrl("https://www.npmjs.com/package/@fontsource/raleway/v/5.3.0")).toBe(false);
  });
});
