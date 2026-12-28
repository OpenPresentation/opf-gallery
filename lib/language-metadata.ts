import {
  languageNativeNames,
  languageRegionLabels,
} from "@/lib/language-native-names";
import type { LanguageItem } from "@/lib/reference-data";

export type LanguageScriptFamily =
  | "latin"
  | "cyrillic"
  | "cjk"
  | "arabic"
  | "indic"
  | "se-asian"
  | "other";

export const languageScriptGroups = [
  { id: "all", label: "All scripts" },
  { id: "latin", label: "Latin" },
  { id: "cyrillic", label: "Cyrillic" },
  { id: "cjk", label: "CJK" },
  { id: "arabic", label: "Arabic & RTL" },
  { id: "indic", label: "Indic" },
  { id: "se-asian", label: "SE Asian" },
  { id: "other", label: "Other" },
] as const;

const SCRIPT_LABELS: Record<string, string> = {
  Arab: "Arabic",
  Armn: "Armenian",
  Beng: "Bengali",
  Cyrl: "Cyrillic",
  Deva: "Devanagari",
  Ethi: "Ethiopic",
  Geor: "Georgian",
  Grek: "Greek",
  Gujr: "Gujarati",
  Guru: "Gurmukhi",
  Hans: "Simplified Chinese",
  Hant: "Traditional Chinese",
  Hebr: "Hebrew",
  Jpan: "Japanese",
  Khmr: "Khmer",
  Knda: "Kannada",
  Kore: "Korean",
  Latn: "Latin",
  Mlym: "Malayalam",
  Mong: "Mongolian",
  Mymr: "Myanmar",
  Orya: "Odia",
  Sinh: "Sinhala",
  Taml: "Tamil",
  Telu: "Telugu",
  Thai: "Thai",
};

const RTL_SCRIPTS = new Set(["Arab", "Hebr", "Thaa", "Syrc"]);

const SCRIPT_FAMILY_BY_SCRIPT: Record<string, LanguageScriptFamily> = {
  Arab: "arabic",
  Hebr: "arabic",
  Beng: "indic",
  Deva: "indic",
  Gujr: "indic",
  Guru: "indic",
  Knda: "indic",
  Mlym: "indic",
  Orya: "indic",
  Taml: "indic",
  Telu: "indic",
  Hans: "cjk",
  Hant: "cjk",
  Jpan: "cjk",
  Kore: "cjk",
  Khmr: "se-asian",
  Mymr: "se-asian",
  Thai: "se-asian",
  Cyrl: "cyrillic",
  Latn: "latin",
};

export function getLanguageMeta(language: LanguageItem) {
  const locale = getLocale(language.bcp47);
  const maximized = getMaximizedLocale(locale);
  const script = language.script ?? locale?.script ?? maximized?.script ?? "Latn";
  const region = locale?.region ?? maximized?.region;
  const scriptFamily = SCRIPT_FAMILY_BY_SCRIPT[script] ?? "other";
  const direction = language.direction ?? (RTL_SCRIPTS.has(script) ? "rtl" : "ltr");

  return {
    nativeName: languageNativeNames[language.id] ?? language.name,
    script,
    scriptLabel: SCRIPT_LABELS[script] ?? script,
    scriptFamily,
    scriptFamilyLabel: getScriptFamilyLabel(scriptFamily),
    region,
    regionLabel: getRegionLabel(region),
    direction,
    isRtl: direction === "rtl",
  };
}

export function normalizeLanguageSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function getLanguageSearchText(language: LanguageItem) {
  const meta = getLanguageMeta(language);

  return normalizeLanguageSearch(
    [
      language.id,
      language.name,
      language.code,
      language.bcp47,
      language.fontScheme,
      language.googleFontScheme,
      meta.nativeName,
      meta.script,
      meta.scriptLabel,
      meta.scriptFamilyLabel,
      meta.region,
      meta.regionLabel,
      ...(language.keywords ?? []),
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function getScriptFamilyLabel(scriptFamily: LanguageScriptFamily) {
  return (
    languageScriptGroups.find((group) => group.id === scriptFamily)?.label ??
    "Other"
  );
}

function getLocale(bcp47: string) {
  try {
    return new Intl.Locale(bcp47);
  } catch {
    return undefined;
  }
}

function getMaximizedLocale(locale?: Intl.Locale) {
  try {
    return locale?.maximize();
  } catch {
    return undefined;
  }
}

function getRegionLabel(region?: string) {
  if (!region) {
    return "Default locale";
  }

  return languageRegionLabels[region] ?? region;
}
