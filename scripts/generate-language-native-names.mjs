// Regenerates lib/language-native-names.ts from data/languages.json.
// Native names are baked at build time because Intl.DisplayNames output
// differs between Node and browser ICU data, which causes hydration
// mismatches if computed at render time.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { items } = JSON.parse(readFileSync(join(root, "data/languages.json"), "utf8"));

const names = {};
const regions = {};
for (const lang of items) {
  let native;
  let region;
  try {
    const locale = new Intl.Locale(lang.bcp47);
    const displayName = new Intl.DisplayNames([lang.bcp47], { type: "language" }).of(
      locale.language,
    );
    if (displayName && displayName !== locale.language) native = displayName;
    region = locale.region ?? locale.maximize().region;
  } catch {
    // fall through to the English catalog name
  }
  names[lang.id] = native ?? lang.name;
  if (region && !(region in regions)) {
    try {
      regions[region] =
        new Intl.DisplayNames(["en"], { type: "region" }).of(region) ?? region;
    } catch {
      regions[region] = region;
    }
  }
}

const entryLines = (record) =>
  Object.entries(record)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},`)
    .join("\n");
const file = `// Language display strings baked at build time so server and client
// markup match. Runtime Intl.DisplayNames output differs between Node and
// browser ICU data (e.g. ff renders Pulaar vs Fulfulde, KR renders
// South Korea vs Korea), which caused hydration mismatches on /languages.
// Regenerate with: node scripts/generate-language-native-names.mjs
export const languageNativeNames: Record<string, string> = {
${entryLines(names)}
};

export const languageRegionLabels: Record<string, string> = {
${entryLines(regions)}
};
`;

writeFileSync(join(root, "lib/language-native-names.ts"), file);
console.log(`Wrote ${Object.keys(names).length} native names`);
