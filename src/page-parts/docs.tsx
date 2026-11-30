// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { OPF_CORE_VERSION } from "@/lib/opf-core-version";
import {
  audienceItems,
  backgroundItems,
  chartItems,
  colorPalettes,
  fontSchemes,
  headerFooterItems,
  legacyFontSchemes,
  themeItems,
  contentBlockItems,
  imageTreatmentItems,
  languageItems,
  layouts,
  narrativeItems,
  purposeItems,
  socialPlatformItems,
  toneItems,
} from "@/lib/reference-data";

export const dimensions = [
  { name: "Layouts", href: "/layouts", note: `${layouts.length} patterns by category` },
  { name: "Color Schemes", href: "/colors", note: `${colorPalettes.length} schemes by mood and industry` },
  { name: "Font Schemes", href: "/font-schemes", note: `${fontSchemes.length} schemes plus ${legacyFontSchemes.length} legacy slugs` },
  { name: "Backgrounds", href: "/backgrounds", note: `${backgroundItems.length} styles with guidance` },
  { name: "Narratives", href: "/narratives", note: `${narrativeItems.length} frameworks with beats` },
  { name: "Charts", href: "/charts", note: `${chartItems.length} chart choices` },
  { name: "Themes", href: "/themes", note: `${themeItems.length} composed references` },
  { name: "Audiences", href: "/audiences", note: `${audienceItems.length} profiles with generation hints` },
  { name: "Tones", href: "/tones", note: `${toneItems.length} voice profiles with cues` },
  { name: "Purposes", href: "/purposes", note: `${purposeItems.length} records with outcomes` },
  { name: "Languages", href: "/languages", note: `${languageItems.length} records with BCP-47 tags` },
  { name: "Socials", href: "/socials", note: `${socialPlatformItems.length} platforms with URL patterns` },
  { name: "Headers & Footers", href: "/headers-footers", note: `${headerFooterItems.length} slide number, date and legal patterns` },
  { name: "Content Blocks", href: "/blocks", note: `${contentBlockItems.length} copyable section snippets` },
  { name: "Image Treatments", href: "/image-treatments", note: `${imageTreatmentItems.length} crop, overlay and mask treatments` },
];
