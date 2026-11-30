// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { Globe2, Languages } from "lucide-react";
import { LanguageCatalog } from "@/components/language-catalog";
import {
  getLanguageMeta,
  languageScriptGroups,
  type LanguageScriptFamily,
} from "@/lib/language-metadata";
import { languageItems } from "@/lib/reference-data";

export const scriptCounts = languageItems.reduce<Record<LanguageScriptFamily, number>>(
  (counts, language) => {
    const { scriptFamily } = getLanguageMeta(language);
    counts[scriptFamily] = (counts[scriptFamily] ?? 0) + 1;
    return counts;
  },
  {
    latin: 0,
    cyrillic: 0,
    cjk: 0,
    arabic: 0,
    indic: 0,
    "se-asian": 0,
    other: 0,
  },
);
export const scriptSummary = languageScriptGroups
  .filter((group) => group.id !== "all")
  .map((group) => ({
    label: group.label,
    count: scriptCounts[group.id],
  }))
  .filter((group) => group.count > 0)
  .sort((a, b) => b.count - a.count);
export const uniqueDefaultFontSchemes = new Set(
  languageItems.flatMap((language) =>
    [language.fontScheme, language.googleFontScheme].filter(Boolean),
  ),
);
