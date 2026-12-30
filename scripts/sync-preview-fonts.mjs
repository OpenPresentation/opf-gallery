// Regenerate the self-hosted preview fonts the gallery needs (FF-31).
//
// Owner policy: a font scheme names the font the user selected, and that name is what a PPTX writes. A gallery
// preview draws the family with an open replacement (metric-compatible where one exists, otherwise a visual
// look-alike) from OPF core's font policy, spec/reference/font-policy.json. Licensed fonts are never bundled.
// Open families are bundled as themselves. Nothing is hotlinked: every face is served from this site's own build
// output, from one of three sources:
//   - a pinned @fontsource npm package (subsetted woff2, which is a modified version), or
//   - "renderer": the unmodified TTFs the pinned @openpresentation/opf-render package vendors under fonts/ (Intos, the
//     metric-compatible Aptos replacement), referenced in place from node_modules so Next content-hashes and self-hosts
//     them; each file is verified against the sha256 the renderer's PROVENANCE.json pins, or
//   - "upstream": the unmodified files google/fonts publishes at a pinned commit, vendored byte-for-byte under
//     fonts/upstream/. OFL's Reserved Font Name clause stops a modified version from using the reserved name, so a
//     family that reserves its own name (UPSTREAM_FAMILIES) is served as the upstream TTF, never converted or
//     subsetted. Only its @font-face rule adds font-display, the weight range and unicode-range.
//
// Inputs
//   data/font-schemes.json          the families, weights and characters the previews actually render
//   OPF core font-policy.json       read with `git show <ref>:spec/reference/font-policy.json`
//   node_modules/@fontsource*/      pinned faces (exact versions in package.json)
//   fonts/upstream/<dir>/           vendored upstream TTFs and OFL.txt, checked against UPSTREAM_FAMILIES' sha256s
//
// Outputs (all committed; --check fails when any is stale)
//   data/preview-font-replacements.json   small selected-family -> replacement table the pages import
//   data/preview-fonts.json               full manifest: SPDX license verified from each shipped license file,
//                                         source, version and sha256 for every bundled face (plus
//                                         unmodifiedUpstream { file, url, sha256 } records for upstream faces)
//   styles/preview-fonts/<family>.css     @font-face rules; url() points into node_modules or fonts/upstream so Next
//                                         content-hashes and self-hosts each font file
//   styles/preview-fonts/all.css          imports every family stylesheet
//   public/preview-fonts/LICENSES.txt     copyright lines plus the license text that ships with the fonts
//
//   node scripts/sync-preview-fonts.mjs [--core-repo=<opf checkout>] [--core-ref=origin/main]
//   node scripts/sync-preview-fonts.mjs --policy=<font-policy.json> --core-commit=<opf sha>
//   node scripts/sync-preview-fonts.mjs --check [source flags]
//   node scripts/sync-preview-fonts.mjs --verify-upstream [--check]
//
// --verify-upstream downloads every upstream file again from its commit-pinned URL and fails unless its sha256 equals
// the recorded one and the vendored copy (a missing vendored copy is written from the verified download). The build
// and the other modes never touch the network.
//
// Without a source flag the policy comes from the core checkout at --core-repo (else $OPF_CORE_REPO, else the
// sibling ../opf) at --core-ref (default origin/main). --check without a source flag regenerates from the policy
// snapshot recorded in data/preview-font-replacements.json, so it needs no core checkout.

import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
export const CONTRACT = "opf-gallery-preview-fonts/v1";
export const ALLOWED_LICENSES = ["OFL-1.1", "Apache-2.0", "MIT", "UFL-1.0"];
export const CORE_REPOSITORY = "https://github.com/OpenPresentation/opf";
export const POLICY_PATH = "spec/reference/font-policy.json";
export const PANGRAM = "The quick brown fox jumps over the lazy dog.";

const files = {
  schemes: "data/font-schemes.json",
  replacements: "data/preview-font-replacements.json",
  manifest: "data/preview-fonts.json",
  cssDir: "styles/preview-fonts",
  licenses: "public/preview-fonts/LICENSES.txt",
  upstreamDir: "fonts/upstream",
};

// Families served as the unmodified files their upstream publishes (google/fonts at a pinned commit). Each listed
// file is vendored under fonts/upstream/<basename of dir>/ exactly as published; sha256 is of those bytes. List only
// the faces the previews draw (upright; a variable [wght] file covers every weight). To move the pin, change the
// commit and hashes together and run --verify-upstream.
export const UPSTREAM_REPOSITORY = "google/fonts";
export const UPSTREAM_COMMIT = "23e54b51ddffbc7713c583748e3bd86f62b1fa4a";
export const UPSTREAM_FAMILIES = {
  Carlito: {
    dir: "ofl/carlito",
    license: { file: "OFL.txt", sha256: "58402f82a7c332a700294988fe7554fbb0a63a8d27ccc1ee3bbc640311990a00" },
    faces: [
      { file: "Carlito-Regular.ttf", sha256: "f6418f708baede9789daef5d458c0f53d2a888af9820e8062934e504fedc6595" },
      { file: "Carlito-Bold.ttf", sha256: "bb5d20f79b82599ec72983597437373a80f2d2085fa91fc144fd74e876a594db" },
    ],
  },
  Lora: {
    dir: "ofl/lora",
    license: { file: "OFL.txt", sha256: "1d9a970809ac804b582a6ce7f0ebc4e7fefcbfd7ff6299cad35ee656a21be716" },
    faces: [{ file: "Lora[wght].ttf", sha256: "822a6621ccbe8d97d20ac88c1c41f5615c9c2c202eaa75f272cd452aac6475a7" }],
  },
  "Playfair Display": {
    dir: "ofl/playfairdisplay",
    license: { file: "OFL.txt", sha256: "566be814f8e96e93dfa16101331557eb6b5467e9e03f627c0910fe93ca12300e" },
    faces: [{ file: "PlayfairDisplay[wght].ttf", sha256: "c40f2293766a503bc70cce9e512ef844a4ccb7cbcde792fe2ea31d191917d8d6" }],
  },
  Raleway: {
    dir: "ofl/raleway",
    license: { file: "OFL.txt", sha256: "7e946cf1171784d1015279e7dc35f827957a6b5d1f1f659ae0c98e5f5e37ed9b" },
    faces: [{ file: "Raleway[wght].ttf", sha256: "8bbcc3eb8275c388f4bcd998832f8a4b943eadbaf6a595205312774b5951aefb" }],
  },
};
// Families served as the unmodified TTFs @openpresentation/opf-render vendors (fonts/<directory>/ with OFL.txt and
// PROVENANCE.json). The renderer is pinned to an exact version in package.json; the editor loads the same faces lazily
// (scripts/prepare-editor-lazy-fonts.mjs). Only these four Intos families need it: every other open replacement is
// available as a pinned @fontsource package.
export const RENDERER_PACKAGE = "@openpresentation/opf-render";
export const RENDERER_FAMILIES = { Intos: "intos", "Intos Display": "intos", "Intos Narrow": "intos", "Intos Serif": "intos" };
export const upstreamVendoredDir = (family) => `${files.upstreamDir}/${path.posix.basename(UPSTREAM_FAMILIES[family].dir)}`;
export const upstreamUrl = (family, file) =>
  `https://raw.githubusercontent.com/${UPSTREAM_REPOSITORY}/${UPSTREAM_COMMIT}/${UPSTREAM_FAMILIES[family].dir}/${file}`;

// Which pinned package serves each bundled family. `variable` is a @fontsource-variable package with a wght axis
// (one file per slice covers every weight); `static` is a @fontsource package with one file per weight and slice.
// Chosen per family by comparing the bytes of the slices and weights the previews use.
export const VARIABLE_FAMILIES = new Set([
  "Bitter",
  "DM Sans",
  "EB Garamond",
  "Figtree",
  "Gelasio",
  "Inter",
  "Montserrat",
  "Noto Naskh Arabic",
  "Noto Nastaliq Urdu",
  "Noto Sans Hebrew",
  "Noto Sans JP",
  "Noto Sans KR",
  "Noto Sans SC",
  "Noto Sans TC",
  "Red Hat Display",
  "Roboto",
  "Source Sans 3",
]);
// Display faces that ship a single weight stand in for a heavy proprietary face (Impact, Arial Black), so the
// face declares the whole weight range and the browser never synthesizes a faux bold on top of it.
const SINGLE_WEIGHT_RANGE = "100 900";

export const familySlug = (family) => family.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const sha256 = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex");
const lf = (text) => text.replace(/\r\n/g, "\n");
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
const stable = (value) => `${JSON.stringify(value, null, 2)}\n`;

export function packageFor(family) {
  if (UPSTREAM_FAMILIES[family]) return { kind: "upstream", name: null };
  if (RENDERER_FAMILIES[family]) return { kind: "renderer", name: RENDERER_PACKAGE };
  const kind = VARIABLE_FAMILIES.has(family) ? "variable" : "static";
  return { kind, name: `${kind === "variable" ? "@fontsource-variable" : "@fontsource"}/${familySlug(family)}` };
}

// --- unicode ranges -----------------------------------------------------------------------------------------

export function parseRanges(value) {
  return value.split(",").map((part) => {
    const [lo, hi] = part.trim().replace(/^U\+/i, "").split("-");
    return [Number.parseInt(lo, 16), Number.parseInt(hi ?? lo, 16)];
  });
}
export const inRanges = (codePoint, ranges) => ranges.some(([lo, hi]) => codePoint >= lo && codePoint <= hi);

// --- policy -------------------------------------------------------------------------------------------------

function arg(name) {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

function readPolicySource() {
  const policyFile = arg("policy");
  if (policyFile) {
    const text = lf(fs.readFileSync(policyFile, "utf8").replace(/^﻿/, ""));
    return { text, commit: arg("core-commit") ?? null };
  }
  const repo = path.resolve(arg("core-repo") ?? process.env.OPF_CORE_REPO ?? path.join(root, "..", "opf"));
  const ref = arg("core-ref") ?? "origin/main";
  const text = lf(
    execFileSync("git", ["-C", repo, "show", `${ref}:${POLICY_PATH}`], { encoding: "utf8", maxBuffer: 1 << 26 }).replace(/^﻿/, ""),
  );
  const commit = execFileSync("git", ["-C", repo, "rev-parse", ref], { encoding: "utf8" }).trim();
  return { text, commit };
}

// Resolve a policy row to what a preview draws: the family itself when open (or its named open successor), else
// the replacement (directly or through a provisional decision), else null.
export function resolveReplacement(policy, family) {
  const row = policy.families.find((entry) => entry.family === family);
  if (!row) throw new Error(`Font policy has no row for "${family}"; add it to core's font-policy.json first.`);
  const named = row.replacement;
  let target = null;
  let compatibility = null;
  if (named?.decision) {
    const decision = policy.provisionalDecisions.decisions[named.decision];
    if (!decision) throw new Error(`Font policy row "${family}" names unknown decision "${named.decision}".`);
    target = decision.replacement;
    compatibility = decision.compatibility;
  } else if (named) {
    target = named.family;
    compatibility = named.compatibility;
  }
  if (row.licenseClass === "open") {
    if (!ALLOWED_LICENSES.includes(row.license)) throw new Error(`"${family}" is open but ${row.license} is not an allowed license.`);
    return { family: target ?? family, compatibility: target && target !== family ? compatibility : "open", license: row.license };
  }
  if (!target) return { family: null, compatibility: "none", license: row.license };
  return { family: target, compatibility, license: row.license };
}

// --- what the previews render -----------------------------------------------------------------------------------

export const selectedFamily = (stack) => {
  const match = /^"([^"]+)"/.exec(stack);
  if (!match) throw new Error(`Font stack ${stack} does not start with a quoted family.`);
  return match[1];
};

export function schemeRows(schemes) {
  return [...schemes.items, ...schemes.legacyItems];
}

// The strings each scheme draws in its heading and body stacks (see components/font-schemes-grid.tsx and
// app/font-schemes/[slug]/page.tsx).
export function renderedRuns(scheme) {
  const sample = scheme.sampleText || PANGRAM;
  return [
    { id: scheme.id ?? scheme.slug ?? scheme.name, role: "heading", selected: selectedFamily(scheme.headingStack), weight: scheme.headingWeight, text: scheme.heading },
    { id: scheme.id ?? scheme.slug ?? scheme.name, role: "body", selected: selectedFamily(scheme.bodyStack), weight: scheme.bodyWeight, text: `${scheme.body}: ${sample}` },
  ];
}

// Extra families other gallery surfaces draw (inline SVG previews). They resolve through the same policy.
export const EXTRA_RUNS = [{ id: "dynamic-composition-preview", role: "svg", selected: "Arial", weight: 700, text: "Title" }, { id: "dynamic-composition-preview", role: "svg", selected: "Arial", weight: 400, text: "Body" }];

const ASCII = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join("");

// --- sfnt (TrueType/OpenType) reading, for upstream files -------------------------------------------------------

export function readSfnt(buffer) {
  const version = buffer.readUInt32BE(0);
  if (version !== 0x00010000 && buffer.subarray(0, 4).toString("latin1") !== "OTTO") throw new Error("not a TrueType/OpenType font");
  const tables = new Map();
  for (let index = 0, count = buffer.readUInt16BE(4); index < count; index += 1) {
    const at = 12 + index * 16;
    tables.set(buffer.subarray(at, at + 4).toString("latin1"), { offset: buffer.readUInt32BE(at + 8), length: buffer.readUInt32BE(at + 12) });
  }
  const table = (tag) => {
    const hit = tables.get(tag);
    return hit ? buffer.subarray(hit.offset, hit.offset + hit.length) : null;
  };

  const names = new Map();
  const name = table("name");
  if (name) {
    const stringsAt = name.readUInt16BE(4);
    for (let index = 0, count = name.readUInt16BE(2); index < count; index += 1) {
      const at = 6 + index * 12;
      const [platform, encoding, language, id, length, offset] = [0, 2, 4, 6, 8, 10].map((delta) => name.readUInt16BE(at + delta));
      if (platform !== 3 || (encoding !== 1 && encoding !== 10) || language !== 0x409 || names.has(id)) continue;
      names.set(id, Buffer.from(name.subarray(stringsAt + offset, stringsAt + offset + length)).swap16().toString("utf16le"));
    }
  }
  const os2 = table("OS/2");
  let axes = [];
  const fvar = table("fvar");
  if (fvar) {
    const axesAt = fvar.readUInt16BE(4);
    const axisSize = fvar.readUInt16BE(10);
    axes = Array.from({ length: fvar.readUInt16BE(8) }, (_, index) => {
      const at = axesAt + index * axisSize;
      const fixed = (delta) => fvar.readInt32BE(at + delta) / 65536;
      return { tag: fvar.subarray(at, at + 4).toString("latin1"), min: fixed(4), default: fixed(8), max: fixed(12) };
    });
  }
  return {
    family: names.get(16) ?? names.get(1),
    subfamily: names.get(17) ?? names.get(2),
    version: /Version\s+([0-9.]+)/i.exec(names.get(5) ?? "")?.[1] ?? null,
    weightClass: os2 ? os2.readUInt16BE(4) : null,
    italic: os2 ? (os2.readUInt16BE(62) & 1) === 1 : false,
    axes,
    codePoints: cmapCodePoints(table("cmap")),
  };
}

// Code points the font's Unicode cmap maps to a real glyph (format 12 preferred, else format 4).
function cmapCodePoints(cmap) {
  if (!cmap) throw new Error("font has no cmap table");
  const subtables = Array.from({ length: cmap.readUInt16BE(2) }, (_, index) => ({
    platform: cmap.readUInt16BE(4 + index * 8),
    encoding: cmap.readUInt16BE(6 + index * 8),
    offset: cmap.readUInt32BE(8 + index * 8),
  }));
  const pick = (platform, encoding, format) =>
    subtables.find((entry) => entry.platform === platform && entry.encoding === encoding && cmap.readUInt16BE(entry.offset) === format);
  const points = new Set();
  const full = pick(3, 10, 12) ?? pick(0, 4, 12);
  if (full) {
    const at = full.offset;
    for (let index = 0, count = cmap.readUInt32BE(at + 12); index < count; index += 1) {
      const group = at + 16 + index * 12;
      const [start, end, glyph] = [0, 4, 8].map((delta) => cmap.readUInt32BE(group + delta));
      for (let codePoint = start; codePoint <= end; codePoint += 1) if (glyph + codePoint - start !== 0) points.add(codePoint);
    }
    return points;
  }
  const bmp = pick(3, 1, 4) ?? pick(0, 3, 4);
  if (!bmp) throw new Error("font has no Unicode cmap subtable");
  const at = bmp.offset;
  const segments = cmap.readUInt16BE(at + 6) / 2;
  const ends = at + 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const rangeOffsets = deltas + segments * 2;
  for (let segment = 0; segment < segments; segment += 1) {
    const end = cmap.readUInt16BE(ends + segment * 2);
    const start = cmap.readUInt16BE(starts + segment * 2);
    const delta = cmap.readInt16BE(deltas + segment * 2);
    const rangeOffsetAt = rangeOffsets + segment * 2;
    const rangeOffset = cmap.readUInt16BE(rangeOffsetAt);
    // U+FFFF is skipped on purpose: a cmap format 4 table always ends with a sentinel segment 0xFFFF-0xFFFF that maps to
    // .notdef. It is a Unicode noncharacter and a table terminator, not a character the font draws, so it never appears
    // in a generated unicode-range (each upstream font therefore lists exactly one codepoint fewer than fontkit reports).
    for (let codePoint = start; codePoint <= end && codePoint !== 0xffff; codePoint += 1) {
      let glyph;
      if (rangeOffset === 0) glyph = (codePoint + delta) & 0xffff;
      else {
        glyph = cmap.readUInt16BE(rangeOffsetAt + rangeOffset + (codePoint - start) * 2);
        if (glyph !== 0) glyph = (glyph + delta) & 0xffff;
      }
      if (glyph !== 0) points.add(codePoint);
    }
  }
  return points;
}

// "U+0020-007E,U+00A0-017F,..." for a set of code points.
export function formatRanges(codePoints) {
  const sorted = [...codePoints].sort((a, b) => a - b);
  const hex = (value) => value.toString(16).toUpperCase().padStart(4, "0");
  const parts = [];
  for (let index = 0; index < sorted.length; ) {
    let end = index;
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end] + 1) end += 1;
    parts.push(sorted[index] === sorted[end] ? `U+${hex(sorted[index])}` : `U+${hex(sorted[index])}-${hex(sorted[end])}`);
    index = end + 1;
  }
  return parts.join(",");
}

// Reserved Font Names the copyright header of an OFL notice declares (the OFL's own definition text is not one).
export function reservedFontNamesFrom(licenseText) {
  const text = lf(licenseText);
  const boundary = text.search(/SIL OPEN FONT LICENSE|This Font Software is licensed/i);
  const header = boundary === -1 ? text : text.slice(0, boundary);
  const names = [];
  for (const match of header.matchAll(/Reserved\s+Font\s+Names?\s*((?:["“][^"”\n]+["”](?:\s*(?:,|and|&)\s*)?)+)/gi)) {
    names.push(...[...match[1].matchAll(/["“]([^"”\n]+)["”]/g)].map((item) => item[1].trim()));
  }
  if (/Reserved\s+Font\s+Name/i.test(header) && names.length === 0) throw new Error("license header mentions a Reserved Font Name that could not be read");
  return [...new Set(names)];
}

// --- package inspection --------------------------------------------------------------------------------------

export function spdxFromLicenseText(text) {
  if (/SIL OPEN FONT LICENSE\s+Version 1\.1/i.test(text)) return "OFL-1.1";
  if (/Apache License\s+Version 2\.0/i.test(text)) return "Apache-2.0";
  if (/Ubuntu Font Licen[cs]e,?\s+Version 1\.0/i.test(text)) return "UFL-1.0";
  if (/^MIT License/im.test(text) || /Permission is hereby granted, free of charge, to any person obtaining a copy/i.test(text)) return "MIT";
  return null;
}

function packageDir(name) {
  return path.join(root, "node_modules", ...name.split("/"));
}

function cssMatch(available, wanted) {
  // CSS font matching for a desired weight against the weights a family really has.
  const sorted = [...available].sort((a, b) => a - b);
  if (sorted.includes(wanted)) return wanted;
  if (wanted >= 400 && wanted <= 500) {
    const inBand = sorted.find((weight) => weight >= wanted && weight <= 500);
    if (inBand) return inBand;
  }
  const lighter = [...sorted].reverse().find((weight) => weight < wanted);
  const heavier = sorted.find((weight) => weight > wanted);
  if (wanted <= 500) return lighter ?? heavier;
  return heavier ?? lighter;
}

const subsetFileToken = (subset) => subset.replace(/^\[(\d+)\]$/, "$1");

function readVendored(family, file, expected) {
  const rel = `${upstreamVendoredDir(family)}/${file}`;
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) throw new Error(`${rel} is missing; run node scripts/sync-preview-fonts.mjs --verify-upstream to fetch it.`);
  const buffer = fs.readFileSync(full);
  if (sha256(buffer) !== expected) throw new Error(`${rel} is not the unmodified upstream file (sha256 ${sha256(buffer)}, expected ${expected}).`);
  return buffer;
}

function inspectUpstreamFamily(family, usage) {
  const config = UPSTREAM_FAMILIES[family];
  const dir = upstreamVendoredDir(family);
  const licenseText = readVendored(family, config.license.file, config.license.sha256).toString("utf8");
  const spdx = spdxFromLicenseText(licenseText);
  if (spdx !== "OFL-1.1") throw new Error(`${dir}/${config.license.file} is not the SIL Open Font License 1.1.`);

  const available = config.faces.map((face) => {
    const buffer = readVendored(family, face.file, face.sha256);
    const font = readSfnt(buffer);
    if (font.family !== family) throw new Error(`${dir}/${face.file} names its family "${font.family}", not "${family}".`);
    if (font.italic) throw new Error(`${dir}/${face.file} is italic; the previews draw upright faces only.`);
    const wght = font.axes.find((axis) => axis.tag === "wght");
    return { ...face, buffer, font, lo: wght ? wght.min : font.weightClass, hi: wght ? wght.max : font.weightClass };
  });
  let chosen;
  if (available.some((face) => face.lo !== face.hi)) {
    if (available.length !== 1) throw new Error(`${family}: list one upright variable file only.`);
    const [face] = available;
    for (const weight of usage.weights) if (weight < face.lo || weight > face.hi) throw new Error(`${family} wght ${face.lo}-${face.hi} does not cover ${weight}.`);
    chosen = available;
  } else {
    const wanted = new Set([...usage.weights].map((weight) => cssMatch(available.map((face) => face.lo), weight)));
    chosen = available.filter((face) => wanted.has(face.lo)).sort((a, b) => a.lo - b.lo);
    const unused = available.filter((face) => !wanted.has(face.lo)).map((face) => face.file);
    if (unused.length) throw new Error(`${family}: ${unused.join(", ")} is vendored but no preview draws it; remove it.`);
  }
  const faces = chosen.map((face) => ({
    weight: face.lo === face.hi ? String(face.lo) : `${face.lo} ${face.hi}`,
    file: face.file,
    style: "normal",
    unicodeRange: formatRanges(face.font.codePoints),
    bytes: face.buffer.length,
    sha256: sha256(face.buffer),
  }));
  const versions = [...new Set(chosen.map((face) => face.font.version))];
  if (versions.length !== 1 || !versions[0]) throw new Error(`${family}: faces disagree on their version (${versions.join(", ")}).`);
  const ranges = faces.flatMap((face) => parseRanges(face.unicodeRange));
  const repository = `https://github.com/${UPSTREAM_REPOSITORY}`;
  return {
    family,
    kind: "upstream",
    version: versions[0],
    repository: UPSTREAM_REPOSITORY,
    commit: UPSTREAM_COMMIT,
    directory: config.dir,
    license: spdx,
    licenseFile: `${dir}/${config.license.file}`,
    licenseSha256: config.license.sha256,
    copyright: lf(licenseText).split("\n").find((line) => /copyright/i.test(line))?.trim() ?? "",
    reservedFontNames: reservedFontNamesFrom(licenseText),
    source: `${repository}/tree/${UPSTREAM_COMMIT}/${config.dir}`,
    upstream: repository,
    vendoredDir: dir,
    usedAs: [...usage.usedAs].sort(),
    weights: [...usage.weights].sort((a, b) => a - b),
    coverageGaps: [...usage.chars].filter((char) => !inRanges(char.codePointAt(0), ranges)).join(""),
    faces,
    unmodifiedUpstream: faces.map((face) => ({ file: face.file, url: upstreamUrl(family, face.file), sha256: face.sha256 })),
    licenseText,
  };
}

function inspectRendererFamily(family, usage, packageSpecs) {
  const dir = packageDir(RENDERER_PACKAGE);
  if (!fs.existsSync(dir)) throw new Error(`${RENDERER_PACKAGE} is not installed; add it (exact version) for "${family}" and run pnpm install.`);
  const pkg = readJson(path.join(dir, "package.json"));
  const pinned = packageSpecs[RENDERER_PACKAGE];
  if (!pinned || !/^\d+\.\d+\.\d+$/.test(pinned)) throw new Error(`${RENDERER_PACKAGE} must be pinned to an exact version in package.json (found ${pinned ?? "none"}).`);
  if (pinned !== pkg.version) throw new Error(`${RENDERER_PACKAGE} pinned ${pinned} but ${pkg.version} is installed; run pnpm install.`);
  const directory = `fonts/${RENDERER_FAMILIES[family]}`;
  const vendored = path.join(dir, directory);
  const provenance = readJson(path.join(vendored, "PROVENANCE.json"));
  const licenseBytes = fs.readFileSync(path.join(vendored, "OFL.txt"));
  if (sha256(licenseBytes) !== provenance.licenseSha256) throw new Error(`${RENDERER_PACKAGE}/${directory}/OFL.txt differs from the license hash its PROVENANCE.json pins.`);
  const licenseText = licenseBytes.toString("utf8");
  const spdx = spdxFromLicenseText(licenseText);
  if (spdx !== "OFL-1.1" || provenance.license !== spdx) throw new Error(`${RENDERER_PACKAGE}/${directory}/OFL.txt is not the SIL Open Font License 1.1.`);

  const available = provenance.faces.filter((face) => face.family === family && !face.italic).map((face) => {
    const buffer = fs.readFileSync(path.join(vendored, face.file));
    if (sha256(buffer) !== face.sha256) throw new Error(`${RENDERER_PACKAGE}/${directory}/${face.file} differs from the sha256 its PROVENANCE.json pins.`);
    const font = readSfnt(buffer);
    if (font.family !== family) throw new Error(`${directory}/${face.file} names its family "${font.family}", not "${family}".`);
    return { ...face, buffer, font };
  });
  if (!available.length) throw new Error(`${RENDERER_PACKAGE}/${directory} has no upright ${family} faces.`);
  const wanted = new Set([...usage.weights].map((weight) => cssMatch(available.map((face) => face.weight), weight)));
  const chosen = available.filter((face) => wanted.has(face.weight)).sort((a, b) => a.weight - b.weight);
  const faces = chosen.map((face) => ({
    weight: String(face.weight),
    file: face.file,
    style: "normal",
    unicodeRange: formatRanges(face.font.codePoints),
    bytes: face.buffer.length,
    sha256: face.sha256,
  }));
  const ranges = faces.flatMap((face) => parseRanges(face.unicodeRange));
  return {
    family,
    package: RENDERER_PACKAGE,
    version: pkg.version,
    kind: "renderer",
    fontVersion: provenance.upstream.release,
    directory,
    license: spdx,
    licenseFile: `${RENDERER_PACKAGE}/${directory}/OFL.txt`,
    licenseSha256: provenance.licenseSha256,
    copyright: provenance.copyright,
    reservedFontNames: provenance.reservedFontNames ?? [],
    source: provenance.upstream.source,
    upstream: provenance.upstream.repository,
    usedAs: [...usage.usedAs].sort(),
    weights: [...usage.weights].sort((a, b) => a - b),
    coverageGaps: [...usage.chars].filter((char) => !inRanges(char.codePointAt(0), ranges)).join(""),
    faces,
    unmodifiedVendored: chosen.map((face) => ({ file: face.file, upstreamUrl: face.upstreamUrl, sha256: face.sha256 })),
    licenseText,
  };
}

function inspectFamily(family, usage, packageSpecs) {
  if (UPSTREAM_FAMILIES[family]) return inspectUpstreamFamily(family, usage);
  if (RENDERER_FAMILIES[family]) return inspectRendererFamily(family, usage, packageSpecs);
  const { kind, name } = packageFor(family);
  const dir = packageDir(name);
  if (!fs.existsSync(dir)) throw new Error(`${name} is not installed; add it (exact version) for "${family}" and run pnpm install.`);
  const pkg = readJson(path.join(dir, "package.json"));
  const meta = readJson(path.join(dir, "metadata.json"));
  const unicode = readJson(path.join(dir, "unicode.json"));
  const pinned = packageSpecs[name];
  if (!pinned || !/^\d+\.\d+\.\d+$/.test(pinned)) throw new Error(`${name} must be pinned to an exact version in package.json (found ${pinned ?? "none"}).`);
  if (pinned !== pkg.version) throw new Error(`${name} pinned ${pinned} but ${pkg.version} is installed; run pnpm install.`);
  if (meta.family !== family) throw new Error(`${name} provides "${meta.family}", not "${family}".`);

  const licenseText = fs.readFileSync(path.join(dir, "LICENSE"), "utf8");
  const spdx = spdxFromLicenseText(licenseText);
  if (!spdx) throw new Error(`${name}/LICENSE is not a recognised allowed license text.`);
  if (!ALLOWED_LICENSES.includes(spdx)) throw new Error(`${name} ships ${spdx}; allowed: ${ALLOWED_LICENSES.join(", ")}.`);
  if (pkg.license !== spdx || meta.license?.type !== spdx) {
    throw new Error(`${name} declares ${pkg.license}/${meta.license?.type} but its LICENSE file is ${spdx}.`);
  }

  const codePoints = [...usage.chars].map((char) => char.codePointAt(0));
  // Greedy cover: named subsets (latin, thai, ...) overlap the numbered CJK slices on common characters, so take
  // the slice that covers the most still-uncovered characters, preferring a named subset, then the smaller file.
  const candidates = Object.keys(unicode).map((subset) => {
    const ranges = parseRanges(unicode[subset]);
    return { subset, hits: new Set(codePoints.filter((codePoint) => inRanges(codePoint, ranges))), numbered: /^[d+]$/.test(subset) };
  });
  const covered = new Set();
  const subsets = [];
  for (;;) {
    let best = null;
    for (const candidate of candidates) {
      if (subsets.includes(candidate.subset)) continue;
      const gain = [...candidate.hits].filter((codePoint) => !covered.has(codePoint)).length;
      if (!gain) continue;
      if (!best || gain > best.gain || (gain === best.gain && best.candidate.numbered && !candidate.numbered)) best = { candidate, gain };
    }
    if (!best) break;
    subsets.push(best.candidate.subset);
    for (const codePoint of best.candidate.hits) covered.add(codePoint);
  }
  subsets.sort((x, y) => (Number(/^[d+]$/.test(x)) - Number(/^[d+]$/.test(y))) || x.localeCompare(y, "en", { numeric: true }));
  const gaps = codePoints.filter((codePoint) => !covered.has(codePoint)).map((codePoint) => String.fromCodePoint(codePoint)).join("");

  const faces = [];
  if (kind === "static") {
    const weights = [...new Set([...usage.weights].map((weight) => cssMatch(meta.weights, weight)))].sort((a, b) => a - b);
    for (const subset of subsets) {
      for (const weight of weights) faces.push({ subset, weight: String(weight), file: `files/${familySlug(family)}-${subsetFileToken(subset)}-${weight}-normal.woff2` });
    }
    if (meta.weights.length === 1) for (const face of faces) face.weight = SINGLE_WEIGHT_RANGE;
  } else {
    const axis = meta.variable?.wght;
    if (!axis) throw new Error(`${name} has no wght axis.`);
    const lo = Number(axis.min);
    const hi = Number(axis.max);
    for (const weight of usage.weights) if (weight < lo || weight > hi) throw new Error(`${name} wght ${lo}-${hi} does not cover ${weight}.`);
    for (const subset of subsets) faces.push({ subset, weight: `${lo} ${hi}`, file: `files/${familySlug(family)}-${subsetFileToken(subset)}-wght-normal.woff2` });
  }
  const measured = faces.map((face) => {
    const full = path.join(dir, face.file);
    if (!fs.existsSync(full)) throw new Error(`${name} is missing ${face.file}.`);
    const buffer = fs.readFileSync(full);
    if (buffer.subarray(0, 4).toString("latin1") !== "wOF2") throw new Error(`${name}/${face.file} is not a woff2 file.`);
    return { ...face, style: "normal", unicodeRange: unicode[face.subset], bytes: buffer.length, sha256: sha256(buffer) };
  });

  const copyright = lf(licenseText).split("\n").find((line) => /copyright/i.test(line))?.trim() ?? "";
  return {
    family,
    package: name,
    version: pkg.version,
    kind,
    license: spdx,
    licenseFile: `${name}/LICENSE`,
    licenseSha256: sha256(lf(licenseText)),
    copyright,
    source: `https://www.npmjs.com/package/${name}/v/${pkg.version}`,
    upstream: meta.source,
    usedAs: [...usage.usedAs].sort(),
    weights: [...usage.weights].sort((a, b) => a - b),
    coverageGaps: gaps,
    faces: measured,
    licenseText,
  };
}

// --- generation ------------------------------------------------------------------------------------------------

export function collectUsage(resolve, schemes) {
  const replacements = {};
  const usage = new Map();
  const use = (selected, weight, text, id) => {
    if (!replacements[selected]) {
      const resolved = resolve(selected);
      replacements[selected] = { family: resolved.family, compatibility: resolved.compatibility };
    }
    const draws = replacements[selected].family;
    if (!draws) return;
    let entry = usage.get(draws);
    if (!entry) {
      entry = { chars: new Set(ASCII), weights: new Set(), usedAs: new Set() };
      usage.set(draws, entry);
    }
    entry.weights.add(weight);
    for (const char of text) entry.chars.add(char);
    entry.usedAs.add(selected);
  };
  for (const scheme of schemeRows(schemes)) for (const run of renderedRuns(scheme)) use(run.selected, run.weight, run.text, run.id);
  for (const run of EXTRA_RUNS) use(run.selected, run.weight, run.text, run.id);
  return { replacements, usage };
}

function cssForUpstreamFamily(entry) {
  const lines = [
    `/* ${entry.family} ${entry.version} (${entry.repository}@${entry.commit.slice(0, 12)} ${entry.directory}, unmodified upstream files) - ${entry.license}. Generated by scripts/sync-preview-fonts.mjs; do not edit. */`,
  ];
  for (const face of entry.faces) {
    lines.push(
      "@font-face {",
      `  font-family: "${entry.family}";`,
      `  font-style: ${face.style};`,
      `  font-weight: ${face.weight};`,
      "  font-display: swap;",
      `  src: url("../../${entry.vendoredDir}/${face.file}") format("truetype");`,
      `  unicode-range: ${face.unicodeRange};`,
      "}",
    );
  }
  return `${lines.join("\n")}\n`;
}

function cssForRendererFamily(entry) {
  const lines = [
    `/* ${entry.family} ${entry.fontVersion} (${entry.package}@${entry.version} ${entry.directory}, unmodified files) - ${entry.license}. Generated by scripts/sync-preview-fonts.mjs; do not edit. */`,
  ];
  for (const face of entry.faces) {
    lines.push(
      "@font-face {",
      `  font-family: "${entry.family}";`,
      `  font-style: ${face.style};`,
      `  font-weight: ${face.weight};`,
      "  font-display: swap;",
      `  src: url("../../node_modules/${entry.package}/${entry.directory}/${face.file}") format("truetype");`,
      `  unicode-range: ${face.unicodeRange};`,
      "}",
    );
  }
  return `${lines.join("\n")}\n`;
}

function cssForFamily(entry) {
  if (entry.kind === "upstream") return cssForUpstreamFamily(entry);
  if (entry.kind === "renderer") return cssForRendererFamily(entry);
  const lines = [
    `/* ${entry.family} ${entry.version} (${entry.package}) - ${entry.license}. Generated by scripts/sync-preview-fonts.mjs; do not edit. */`,
  ];
  for (const face of entry.faces) {
    lines.push(
      "@font-face {",
      `  font-family: "${entry.family}";`,
      `  font-style: ${face.style};`,
      `  font-weight: ${face.weight};`,
      "  font-display: swap;",
      `  src: url(../../node_modules/${entry.package}/${face.file}) format("woff2");`,
      `  unicode-range: ${face.unicodeRange};`,
      "}",
    );
  }
  return `${lines.join("\n")}\n`;
}

function licensesText(entries) {
  const bodies = new Map();
  for (const entry of entries) {
    const text = lf(entry.licenseText);
    const start = text.search(/SIL OPEN FONT LICENSE|Apache License|Ubuntu Font Licen|MIT License|Permission is hereby granted/i);
    const body = start >= 0 ? text.slice(start).trim() : text.trim();
    const key = sha256(body);
    if (!bodies.has(key)) bodies.set(key, { license: entry.license, body, families: [] });
    bodies.get(key).families.push(entry.family);
  }
  const out = [
    "Preview fonts bundled with OPF.gallery",
    "",
    "The gallery draws a licensed font (Aptos, Calibri, Arial, ...) with the open replacement from the OPF font policy,",
    "and draws open families as themselves. These faces are served from this site, not a font CDN. Licensed fonts are",
    "never bundled. Each family below is redistributed under the license named, copied from the license file that ships",
    "with it. Families marked \"unmodified upstream files\" are served byte-for-byte as google/fonts publishes them at the",
    "commit named, which is what lets them keep a Reserved Font Name.",
    "",
  ];
  for (const entry of [...entries].sort((a, b) => a.family.localeCompare(b.family))) {
    const from =
      entry.kind === "upstream"
        ? `${entry.repository}@${entry.commit} ${entry.directory} (unmodified upstream files: ${entry.faces.map((face) => face.file).join(", ")})`
        : entry.kind === "renderer"
          ? `${entry.package}@${entry.version} ${entry.directory} (unmodified vendored files: ${entry.faces.map((face) => face.file).join(", ")})`
          : entry.package;
    out.push(`${entry.family} ${entry.version} - ${entry.license} - ${from}`, `  ${entry.copyright}`, "");
  }
  for (const { license, body, families } of bodies.values()) {
    out.push("-".repeat(78), `${license} text (${families.length} families, shipped in each family's license file)`, "-".repeat(78), body, "");
  }
  return `${out.join("\n").replace(/\n+$/, "")}\n`;
}

export function generate({ resolve, policyMeta, schemes, packageSpecs }) {
  const { replacements, usage } = collectUsage(resolve, schemes);
  const entries = [...usage.keys()].sort().map((family) => inspectFamily(family, usage.get(family), packageSpecs));
  for (const [selected, value] of Object.entries(replacements)) {
    if (value.family && !entries.some((entry) => entry.family === value.family)) throw new Error(`No bundled face for ${selected} -> ${value.family}.`);
  }
  const sortedReplacements = Object.fromEntries(Object.entries(replacements).sort(([a], [b]) => a.localeCompare(b)));
  const outputs = new Map();
  outputs.set(
    files.replacements,
    stable({
      $comment: "Generated by scripts/sync-preview-fonts.mjs from OPF core's font policy. Do not edit by hand; re-run the script.",
      contract: CONTRACT,
      policy: policyMeta,
      replacements: sortedReplacements,
    }),
  );
  outputs.set(
    files.manifest,
    stable({
      $comment: "Generated by scripts/sync-preview-fonts.mjs. Every bundled face records its SPDX license (verified from the license file that ships with it), source, version and sha256. Upstream families are the unmodified google/fonts files at a pinned commit, proven by unmodifiedUpstream { file, url, sha256 }.",
      contract: CONTRACT,
      allowedLicenses: ALLOWED_LICENSES,
      policy: policyMeta,
      totals: {
        families: entries.length,
        faces: entries.reduce((sum, entry) => sum + entry.faces.length, 0),
        bytes: entries.reduce((sum, entry) => sum + entry.faces.reduce((inner, face) => inner + face.bytes, 0), 0),
      },
      families: entries.map(({ licenseText, ...rest }) => rest),
    }),
  );
  for (const entry of entries) outputs.set(`${files.cssDir}/${familySlug(entry.family)}.css`, cssForFamily(entry));
  outputs.set(
    `${files.cssDir}/all.css`,
    `/* Generated by scripts/sync-preview-fonts.mjs; do not edit. Every bundled preview family. */\n${entries
      .map((entry) => `@import "./${familySlug(entry.family)}.css";`)
      .join("\n")}\n`,
  );
  outputs.set(files.licenses, licensesText(entries));
  return outputs;
}

function packageSpecsFromDisk() {
  const pkg = readJson(path.join(root, "package.json"));
  return { ...pkg.devDependencies, ...pkg.dependencies };
}

function existingCssFiles() {
  const dir = path.join(root, files.cssDir);
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith(".css")).map((name) => `${files.cssDir}/${name}`) : [];
}

// Where the replacement table comes from: core's policy (explicit source flags, or any non-check run), or the
// snapshot already committed in data/preview-font-replacements.json (--check with no source flag).
export function loadResolver({ check }) {
  const explicit = arg("policy") || arg("core-repo") || arg("core-ref") || process.env.OPF_CORE_REPO;
  if (check && !explicit) {
    const recorded = readJson(path.join(root, files.replacements));
    return {
      policyMeta: recorded.policy,
      resolve(family) {
        const hit = recorded.replacements[family];
        if (!hit) throw new Error(`${family} is not in the recorded replacement table; re-run pnpm sync:preview-fonts.`);
        return hit;
      },
    };
  }
  const { text, commit } = readPolicySource();
  const policy = JSON.parse(text);
  return {
    policyMeta: { repository: CORE_REPOSITORY, commit, path: POLICY_PATH, sha256: sha256(text), version: policy.version ?? null },
    resolve: (family) => resolveReplacement(policy, family),
  };
}

export function build({ check = false } = {}) {
  const schemes = readJson(path.join(root, files.schemes));
  return generate({ ...loadResolver({ check }), schemes, packageSpecs: packageSpecsFromDisk() });
}

// Every file vendored under fonts/upstream: the license file and faces UPSTREAM_FAMILIES lists, with their sha256.
export function upstreamFiles() {
  return Object.entries(UPSTREAM_FAMILIES).flatMap(([family, config]) =>
    [config.license, ...config.faces].map(({ file, sha256: expected }) => ({
      family,
      path: `${upstreamVendoredDir(family)}/${file}`,
      url: upstreamUrl(family, file),
      sha256: expected,
    })),
  );
}

// Vendored files under fonts/upstream that UPSTREAM_FAMILIES does not list.
export function unlistedUpstreamFiles() {
  const listed = new Set(upstreamFiles().map((entry) => entry.path));
  const dir = path.join(root, files.upstreamDir);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .filter((file) => !listed.has(file));
}

// Re-download every upstream file from its commit-pinned URL and compare it with the recorded hash and the vendored copy.
async function verifyUpstream() {
  const problems = [];
  for (const entry of upstreamFiles()) {
    const response = await fetch(entry.url.replace(/\[/g, "%5B").replace(/\]/g, "%5D"));
    if (!response.ok) {
      problems.push(`${entry.url}: HTTP ${response.status}`);
      continue;
    }
    const downloaded = Buffer.from(await response.arrayBuffer());
    if (sha256(downloaded) !== entry.sha256) {
      problems.push(`${entry.url}: sha256 ${sha256(downloaded)}, recorded ${entry.sha256}`);
      continue;
    }
    const full = path.join(root, entry.path);
    if (!fs.existsSync(full)) {
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, downloaded);
      console.log(`Fetched ${entry.path} (${downloaded.length} bytes, sha256 ${entry.sha256}).`);
    } else if (!fs.readFileSync(full).equals(downloaded)) {
      problems.push(`${entry.path} differs from ${entry.url}`);
    } else {
      console.log(`Verified ${entry.path} against ${entry.url}.`);
    }
  }
  if (problems.length) {
    console.error(`Upstream font files do not match their pinned source:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
}

async function main() {
  const check = process.argv.includes("--check");
  if (process.argv.includes("--verify-upstream")) await verifyUpstream();
  const outputs = build({ check });
  const unlisted = unlistedUpstreamFiles();
  if (check) {
    const stale = [];
    for (const [file, text] of outputs) {
      const full = path.join(root, file);
      if (!fs.existsSync(full) || lf(fs.readFileSync(full, "utf8")) !== text) stale.push(file);
    }
    for (const file of existingCssFiles()) if (!outputs.has(file)) stale.push(`${file} (no longer generated)`);
    for (const file of unlisted) stale.push(`${file} (vendored but not listed in UPSTREAM_FAMILIES)`);
    if (stale.length) {
      console.error(`Preview font files are stale; run pnpm sync:preview-fonts:\n  ${stale.join("\n  ")}`);
      process.exit(1);
    }
    console.log(`Preview font files are current (${outputs.size} files).`);
    return;
  }
  for (const file of existingCssFiles()) if (!outputs.has(file)) fs.rmSync(path.join(root, file));
  for (const [file, text] of outputs) {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
  }
  if (unlisted.length) console.warn(`Vendored but not listed in UPSTREAM_FAMILIES (remove them):\n  ${unlisted.join("\n  ")}`);
  const manifest = JSON.parse(outputs.get(files.manifest));
  console.log(`Wrote ${outputs.size} files: ${manifest.totals.families} families, ${manifest.totals.faces} faces, ${(manifest.totals.bytes / 1024).toFixed(0)} KB of font files.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
