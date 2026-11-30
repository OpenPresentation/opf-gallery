// Regenerate data/font-replacements.json: the open replacement font (if any) for every font family a gallery
// font scheme names.
//
// Source of truth is OPF core's font policy, spec/reference/font-policy.json (font-fidelity-everywhere FF-31,
// rendered as docs/programs/font-fidelity-everywhere/font-licensing.md). The owner's policy:
//
//   - the font the user selected is the source of truth, and a PPTX always writes that name;
//   - a preview uses an open replacement that looks similar and, where one exists, is metric-compatible;
//   - a look-alike that is not metric-compatible is "look-alike only";
//   - licensed fonts are never bundled or embedded; open fonts (OFL, Apache, UFL) are used directly.
//
// This importer joins the families named by data/font-schemes.json (items and legacyItems; heading, body, major
// and minor) with core's policy rows. A family with no policy row is an error (never silently missing). A
// proprietary family whose policy has no open replacement is kept, explicitly, as
// `"replacement": null, "status": "no open replacement"`.
//
//   node scripts/import-font-replacements.mjs [--core-repo=<opf checkout>] [--core-ref=origin/main]
//   node scripts/import-font-replacements.mjs --policy=<font-policy.json> --core-commit=<opf sha>
//   node scripts/import-font-replacements.mjs --check [same source flags]
//
// Without a source flag the policy is read with `git show <ref>:spec/reference/font-policy.json` from a core
// checkout (--core-repo, else $OPF_CORE_REPO, else the sibling ../opf), at --core-ref (default origin/main). The
// resolved commit and the sha256 of the policy file (LF-normalized) are recorded under `source`, so a re-run
// picks up whatever core changed and the diff shows exactly which rows moved.
//
// --check fails (exit 1) when the file is stale. Against a moving --core-ref it compares the policy sha256 (and
// everything derived from it), not the core commit, so unrelated core commits do not report stale.
//   * With a source flag it regenerates from that source and compares byte for byte (use --core-ref=origin/main to
//     detect drift from core).
//   * Without one it regenerates from the commit pinned in the data file (needs a core checkout that has it) and
//     compares byte for byte. When no checkout is available it falls back to an offline coverage check: the
//     families in the file must equal the families the schemes use, with no duplicates or missing rows.
// --out=<file> and --schemes=<file> write/read elsewhere (tests use them).

import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");

export const CORE_REPOSITORY = "https://github.com/OpenPresentation/opf";
export const POLICY_PATH = "spec/reference/font-policy.json";
export const POLICY_SCHEMA_PATH = "spec/reference/font-policy.schema.json";
export const POLICY_DOC = `${CORE_REPOSITORY}/blob/main/docs/font-fidelity.md#font-policy-ff-31`;
export const TABLE_DOC = `${CORE_REPOSITORY}/blob/main/docs/programs/font-fidelity-everywhere/font-licensing.md`;
export const CONTRACT = "opf-gallery-font-replacements/v1";

// Core's policy notes may cite internal program ids ("RR-17: measured against ...", "Symbol-encoded (FF-45): ..."). Those ids are
// never public copy (tests/no-public-support-status.test.ts), so the published note drops them and keeps the sentence.
export function publicNote(note) {
  const text = String(note)
    .replace(/\s*\((?:RR|FF)-\d+[a-z]?\)/g, "")
    // "RR-17: measured against ..." at the start or after a sentence: drop the id, keep the sentence capitalised.
    .replace(/(^|[.;]\s+)(?:RR|FF)-\d+[a-z]?:\s*(\S)/g, (_, lead, first) => lead + first.toUpperCase())
    .trim();
  if (/\b(?:RR|FF)-\d+[a-z]?\b/.test(text)) throw new Error("A font policy note still names a program id: " + text.slice(0, 120));
  return text;
}

// When a PPTX export writes the selected font name (rather than a substitute). opf-pptx 0.9.1 and earlier wrote the
// substitute, so every surface carried a caveat while the gallery pinned them. opf-pptx 0.10.0 and later (this checkout
// pins 0.11.3) export the selected name, so the caveat is retired: set this to a release description again only if a
// pinned engine regresses. The UI, the JSON and llms.txt all read it from the generated file.
export const EXPORT_AVAILABLE_FROM = null;
export const EXPORT_CAVEAT = "from the next opf-pptx release; this site updates with it";

// The statuses a family can have, in the order the UI and counts report them.
export const STATUSES = ["open", "metric-compatible", "visual look-alike", "no open replacement"];
const TIERS = { metric: "metric-compatible", visual: "visual look-alike" };
// Font roles a gallery font scheme names. The PPTX theme's major/minor fonts are the same two names.
export const ROLES = ["heading", "body"];

function arg(name) {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

// LF-normalized text and hash so a checkout with CRLF conversion hashes like the committed blob.
function normalize(text) {
  return text.replace(/^﻿/, "").replaceAll("\r\n", "\n");
}

function sha256(text) {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

/** The families the gallery font schemes name, with how many scheme roles use each. */
export function schemeFamilies(fontSchemes) {
  const records = [...(fontSchemes.items ?? []), ...(fontSchemes.legacyItems ?? [])];
  const used = new Map();
  for (const scheme of records) {
    const id = scheme.id ?? scheme.slug;
    // major/minor are the OOXML names of heading/body; a scheme that lets them differ names both.
    const names = new Set([scheme.heading, scheme.body, scheme.major, scheme.minor]);
    for (const name of names) {
      if (typeof name !== "string" || !name.trim()) throw new Error(`font scheme ${id}: empty font family name`);
      const key = name.trim().toLowerCase();
      const entry = used.get(key) ?? { names: new Set(), schemes: new Set() };
      entry.names.add(name.trim());
      entry.schemes.add(id);
      used.set(key, entry);
    }
  }
  return used;
}

function googleFontsUrl(policyRow, family) {
  const listed = (policyRow.sources ?? []).some((source) =>
    /^https:\/\/github\.com\/google\/fonts\/blob\/main\/(ofl|apache|ufl)\//.test(source),
  );
  return listed ? `https://fonts.google.com/specimen/${encodeURIComponent(family).replaceAll("%20", "+")}` : undefined;
}

// Same resolution as core's applyFontPolicyDecisions: a row naming a provisional decision takes its family and
// compatibility from it, and a measurement recorded for a different family is dropped.
function resolveReplacement(row, decisions) {
  const replacement = row.replacement;
  if (!replacement) return null;
  let { family, compatibility } = replacement;
  let decision = null;
  let metricModeFallback = replacement.metricModeFallback === true;
  if (replacement.decision) {
    const resolved = decisions[replacement.decision];
    if (!resolved) throw new Error(`policy row '${row.family}' names unknown decision '${replacement.decision}'`);
    family = resolved.replacement;
    compatibility = resolved.compatibility;
    metricModeFallback = resolved.metricModeFallback === true;
    decision = replacement.decision;
  }
  if (!family) throw new Error(`policy row '${row.family}': replacement has no family`);
  if (!TIERS[compatibility]) throw new Error(`policy row '${row.family}': unknown compatibility '${compatibility}'`);
  const measured = replacement.measured && replacement.measured.replacement === family ? replacement.measured : null;
  return { family, compatibility, decision, metricModeFallback, measured, weight: replacement.weight, source: replacement.source };
}

function measuredRecord(measured) {
  return {
    meanAbsWidthDelta: measured.meanAbsWidthDelta,
    meanWidthDelta: measured.meanWidthDelta,
    maxAbsWidthDelta: measured.maxAbsWidthDelta,
    styles: measured.styles,
    reference: measured.reference,
  };
}

/**
 * Build the data file's content.
 * @param {object} args
 * @param {object} args.policy parsed font-policy.json
 * @param {string} args.policyText its LF-normalized text (hashed)
 * @param {object} args.fontSchemes parsed data/font-schemes.json
 * @param {string|null} args.commit core commit the policy was read at
 */
export function buildFontReplacements({ policy, policyText, fontSchemes, commit }) {
  if (!Array.isArray(policy.families)) throw new Error("font policy: expected { families: [] }");
  const decisions = policy.provisionalDecisions?.decisions ?? {};
  const rows = new Map();
  for (const row of policy.families) {
    const key = row.family.trim().toLowerCase();
    if (rows.has(key)) throw new Error(`font policy: duplicate family '${row.family}'`);
    rows.set(key, row);
  }

  const used = schemeFamilies(fontSchemes);
  const missing = [...used.values()].filter((entry) => !rows.has([...entry.names][0].toLowerCase()));
  if (missing.length) {
    throw new Error(
      `${missing.length} font scheme family name(s) have no row in ${POLICY_PATH}: ${missing
        .map((entry) => [...entry.names].join("/"))
        .join(", ")}. Add them to core's policy; the gallery never guesses a replacement.`,
    );
  }

  const usedDecisions = new Set();
  const families = [...used.entries()]
    .map(([key, usage]) => {
      const row = rows.get(key);
      const resolved = resolveReplacement(row, decisions);
      const isOpen = row.licenseClass === "open";
      const replacementRow = resolved ? rows.get(resolved.family.toLowerCase()) : undefined;
      if (resolved && !replacementRow) {
        throw new Error(`policy row '${row.family}': replacement '${resolved.family}' has no row of its own (license unknown)`);
      }
      if (replacementRow && replacementRow.licenseClass !== "open") {
        throw new Error(`policy row '${row.family}': replacement '${resolved.family}' is not an open font`);
      }
      if (resolved?.decision) usedDecisions.add(resolved.decision);

      let status;
      if (isOpen) status = "open";
      else if (!resolved) status = "no open replacement";
      else status = TIERS[resolved.compatibility];

      const replacement = resolved
        ? {
            family: resolved.family,
            // For an open family the row's replacement is its renamed successor, not a substitute for a licensed font.
            tier: TIERS[resolved.compatibility],
            ...(resolved.weight ? { weight: resolved.weight } : {}),
            license: replacementRow.license,
            sourceUrl: resolved.source ?? replacementRow.sources?.[0] ?? null,
            ...(googleFontsUrl(replacementRow, resolved.family) ? { googleFontsUrl: googleFontsUrl(replacementRow, resolved.family) } : {}),
            measured: resolved.measured ? measuredRecord(resolved.measured) : null,
            ...(resolved.metricModeFallback ? { metricModeFallback: true } : {}),
            ...(resolved.decision ? { provisionalDecision: resolved.decision } : {}),
          }
        : null;

      const entry = {
        family: row.family,
        licenseClass: isOpen ? "open" : "proprietary",
        licenseDetail: row.license,
        status,
        replacement,
        ...(isOpen
          ? {
              usedDirectly: !resolved,
              sourceUrl: row.sources?.[0] ?? null,
              ...(googleFontsUrl(row, resolved ? resolved.family : row.family)
                ? { googleFontsUrl: googleFontsUrl(row, resolved ? resolved.family : row.family) }
                : {}),
            }
          : {}),
        alternates: row.alternates ?? [],
        availability: row.availability ?? [],
        embeddableByOpf: row.embeddableByOpf === true,
        ...(row.note ? { note: publicNote(row.note) } : {}),
        policySources: row.sources ?? [],
        schemeCount: usage.schemes.size,
      };
      return entry;
    })
    .sort((left, right) => left.family.localeCompare(right.family, "en"));

  // Proprietary families the policy lists with no open replacement that no scheme uses today. They are not counted
  // above, but they are kept so "no open replacement" stays visible if a scheme starts using one.
  const usedKeys = new Set(used.keys());
  const unreplaced = policy.families
    .filter((row) => row.licenseClass !== "open" && !row.replacement && !usedKeys.has(row.family.trim().toLowerCase()))
    .map((row) => ({
      family: row.family,
      licenseClass: "proprietary",
      licenseDetail: row.license,
      status: "no open replacement",
      replacement: null,
      ...(row.note ? { note: publicNote(row.note) } : {}),
      schemeCount: 0,
    }))
    .sort((left, right) => left.family.localeCompare(right.family, "en"));

  const counts = { families: families.length };
  for (const status of STATUSES) counts[status] = families.filter((entry) => entry.status === status).length;

  return {
    $comment:
      "Generated by scripts/import-font-replacements.mjs from OPF core's font policy. Do not edit by hand; re-run the importer.",
    version: 1,
    contract: CONTRACT,
    source: {
      repository: CORE_REPOSITORY,
      commit,
      policy: {
        path: POLICY_PATH,
        sha256: sha256(policyText),
        schema: POLICY_SCHEMA_PATH,
        version: policy.version ?? null,
      },
      docs: { policy: POLICY_DOC, table: TABLE_DOC },
    },
    policy: {
      statement: `The font you select is the source of truth. OPF exports name that font${EXPORT_AVAILABLE_FROM ? ` (${EXPORT_CAVEAT})` : ""}, so PowerPoint shows the real font. Where OPF's font policy identifies an open replacement it is metric-compatible where one exists, otherwise a look-alike only. Licensed fonts are never bundled or embedded; open fonts are used directly. Gallery previews load the bundled replacement fonts (self-hosted, never hotlinked).`,
      pptxExport: {
        writes: "the selected font name",
        availableFrom: EXPORT_AVAILABLE_FROM,
        caveat: EXPORT_AVAILABLE_FROM ? EXPORT_CAVEAT : null,
      },
      statuses: {
        open: "Open license (OFL, Apache or UFL): the font itself is the open font, used directly.",
        "metric-compatible": "Proprietary font; the open replacement has the same character advances, so text is the same size on screen.",
        "visual look-alike": "Proprietary font; the open replacement looks similar but has different advances (a documented layout-fidelity gap).",
        "no open replacement": "Proprietary font with no open replacement in OPF's policy.",
      },
      measurement: policy.measurement ?? null,
      provisionalDecisions: {
        status: policy.provisionalDecisions?.status ?? null,
        decisions: Object.fromEntries(
          [...usedDecisions].sort().map((name) => [name, decisions[name]]),
        ),
      },
    },
    counts,
    families,
    unusedWithoutReplacement: unreplaced,
    schemes: schemeRoles(fontSchemes),
  };
}

/** Which family each scheme uses per role, in catalog order (families are looked up in `families`). */
export function schemeRoles(fontSchemes) {
  return Object.fromEntries(
    [...(fontSchemes.items ?? []), ...(fontSchemes.legacyItems ?? [])].map((scheme) => [
      scheme.id ?? scheme.slug,
      { heading: scheme.heading, body: scheme.body },
    ]),
  );
}

function git(repo, args) {
  return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function coreRepoDir() {
  return path.resolve(arg("core-repo") ?? process.env.OPF_CORE_REPO ?? path.join(root, "..", "opf"));
}

/** Read the policy from a core checkout at a ref. Returns { policyText, commit }. */
export function readPolicyFromGit(repo, ref) {
  const commit = git(repo, ["rev-parse", "--verify", `${ref}^{commit}`]);
  const text = execFileSync("git", ["-C", repo, "show", `${commit}:${POLICY_PATH}`], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
  return { policyText: normalize(text), commit };
}

function loadSource(current) {
  const policyFile = arg("policy");
  if (policyFile) {
    return { policyText: normalize(fs.readFileSync(policyFile, "utf8")), commit: arg("core-commit") ?? null, explicit: true };
  }
  const hasFlag = Boolean(arg("core-repo") || arg("core-ref"));
  if (process.argv.includes("--check") && !hasFlag && current?.source?.commit) {
    // Pinned mode: is the committed file exactly what the pinned core commit produces?
    try {
      return { ...readPolicyFromGit(coreRepoDir(), current.source.commit), explicit: false };
    } catch {
      return null;
    }
  }
  return { ...readPolicyFromGit(coreRepoDir(), arg("core-ref") ?? "origin/main"), explicit: true };
}

/** Offline consistency: the file names exactly the families the schemes use, once each, with valid statuses. */
export function coverageProblems(data, fontSchemes) {
  const problems = [];
  const have = new Map();
  for (const entry of data.families ?? []) {
    const key = entry.family.toLowerCase();
    if (have.has(key)) problems.push(`duplicate family '${entry.family}'`);
    have.set(key, entry);
    if (!STATUSES.includes(entry.status)) problems.push(`'${entry.family}': unknown status '${entry.status}'`);
    if (entry.status === "no open replacement" && entry.replacement !== null) {
      problems.push(`'${entry.family}': status no open replacement needs "replacement": null`);
    }
    if ((entry.status === "metric-compatible" || entry.status === "visual look-alike") && entry.replacement?.tier !== entry.status) {
      problems.push(`'${entry.family}': replacement tier does not match status '${entry.status}'`);
    }
  }
  const used = schemeFamilies(fontSchemes);
  for (const [key, usage] of used) {
    if (!have.has(key)) problems.push(`scheme family '${[...usage.names][0]}' is missing from the file`);
  }
  for (const [key, entry] of have) {
    if (!used.has(key)) problems.push(`'${entry.family}' is in the file but no scheme uses it`);
  }
  return problems;
}

function main() {
  const outFile = path.resolve(arg("out") ?? path.join(root, "data/font-replacements.json"));
  const schemesFile = path.resolve(arg("schemes") ?? path.join(root, "data/font-schemes.json"));
  const shown = path.relative(root, outFile);
  const fontSchemes = readJson(schemesFile);
  const check = process.argv.includes("--check");
  const current = fs.existsSync(outFile) ? readJson(outFile) : null;

  const source = loadSource(current);
  if (!source) {
    // Offline --check: no core checkout has the pinned commit.
    if (!current) {
      console.error(`${shown} does not exist; run scripts/import-font-replacements.mjs.`);
      process.exit(1);
    }
    const problems = coverageProblems(current, fontSchemes);
    if (problems.length) {
      console.error(`${shown} does not cover the font schemes:\n- ${problems.join("\n- ")}`);
      process.exit(1);
    }
    console.log(
      `${shown}: ${current.families.length} families cover every font scheme (offline check; no core checkout with commit ${String(current.source.commit).slice(0, 12)}, so rows were not compared with core).`,
    );
    return;
  }

  const next = `${JSON.stringify(
    buildFontReplacements({ policy: JSON.parse(source.policyText), policyText: source.policyText, fontSchemes, commit: source.commit }),
    null,
    2,
  )}\n`;

  if (check) {
    const now = fs.existsSync(outFile) ? fs.readFileSync(outFile, "utf8").replaceAll("\r\n", "\n") : "";
    // Against a moving ref (--core-ref / --core-repo) drift means the policy file changed, not that core has new
    // commits: compare everything except the commit (the policy sha256 is part of what is compared).
    const ignoreCommit = Boolean(arg("core-ref") || arg("core-repo"));
    const strip = (text) => {
      if (!ignoreCommit || !text) return text;
      const data = JSON.parse(text);
      data.source.commit = null;
      return JSON.stringify(data);
    };
    const sha = JSON.parse(next).source.policy.sha256.slice(0, 12);
    if (strip(now) !== strip(next)) {
      const was = current?.source?.policy?.sha256?.slice(0, 12) ?? "none";
      console.error(`${shown} is stale (policy sha256 ${was} in the file, ${sha} in core); re-run scripts/import-font-replacements.mjs.`);
      process.exit(1);
    }
    console.log(`${shown} is up to date with core ${String(source.commit ?? "policy file").slice(0, 12)} (policy sha256 ${sha}).`);
    return;
  }

  fs.writeFileSync(outFile, next);
  const data = JSON.parse(next);
  const c = data.counts;
  console.log(
    `Wrote ${c.families} families to ${shown} (open ${c.open}, metric-compatible ${c["metric-compatible"]}, visual look-alike ${c["visual look-alike"]}, no open replacement ${c["no open replacement"]}) from core ${String(data.source.commit ?? "policy file").slice(0, 12)}.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
