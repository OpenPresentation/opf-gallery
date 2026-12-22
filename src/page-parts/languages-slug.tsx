import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { previewFontStack } from "@/lib/preview-fonts";
import { getSchemeFontSummaries } from "@/lib/font-replacements";
import { previewsUsePhrase } from "@/lib/font-replacements-meta";
import { getLanguageMeta } from "@/lib/language-metadata";
import { buildOgImageMetadata } from "@/lib/og";
import { buildLanguageOpfSnippet } from "@/lib/opf-snippets";
import {
  SITE_URL,
  getFontSchemeBySlug,
  getLanguageBySlug,
  languageItems,
  type FontScheme,
  type LanguageItem,
} from "@/lib/reference-data";

export function getDefaultFontSchemes(language: LanguageItem) {
  return [
    {
      label: "PowerPoint",
      id: language.fontScheme,
      scheme: language.fontScheme
        ? getFontSchemeBySlug(language.fontScheme)
        : undefined,
    },
    {
      label: "Google Slides",
      id: language.googleFontScheme,
      scheme: language.googleFontScheme
        ? getFontSchemeBySlug(language.googleFontScheme)
        : undefined,
    },
  ].filter((entry) => entry.id);
}
export function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-2 text-sm font-medium text-foreground">{title}</h2>
      <p className="break-words text-pretty text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
    </div>
  );
}
export function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <dt className="text-xs uppercase text-muted-foreground">{label}</dt>
      <dd className="mt-2 break-words font-mono text-sm text-foreground">
        {value}
      </dd>
    </div>
  );
}
export function FontSchemePanel({
  label,
  id,
  scheme,
  language,
  direction,
}: {
  label: string;
  id?: string;
  scheme?: FontScheme;
  language: LanguageItem;
  direction: "ltr" | "rtl";
}) {
  const content = (
    <>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <h3 className="mt-2 font-display text-xl text-foreground">
        {scheme?.name ?? id}
      </h3>
      <p className="mt-2 text-xs text-muted-foreground">
        {scheme
          ? `Heading: ${scheme.heading} · Body: ${scheme.body}`
          : "Not published in the gallery catalog."}
      </p>
      <p
        className="mt-4 text-pretty text-lg text-foreground"
        lang={language.bcp47}
        dir={direction}
      >
        {getLanguageMeta(language).nativeName}
      </p>
    </>
  );

  if (!scheme) {
    return (
      <div className="rounded-lg border border-border bg-card p-5">
        {content}
      </div>
    );
  }

  return (
    <a
      href={`/font-schemes/${scheme.id ?? scheme.slug}`}
      className="rounded-lg border border-border bg-card p-5 transition-colors duration-150 hover:border-accent/30"
    >
      {content}
    </a>
  );
}
export function buildLanguageJsonLd(language: LanguageItem) {
  const meta = getLanguageMeta(language);

  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    additionalType: "https://schema.org/Language",
    name: language.name,
    alternateName: [meta.nativeName, language.bcp47, language.code].filter(Boolean),
    description:
      language.summary ??
      language.description ??
      `OPF language record for ${language.name}.`,
    termCode: language.id,
    url: `${SITE_URL}/languages/${language.id}`,
    identifier: [
      {
        "@type": "PropertyValue",
        propertyID: "Gallery language id",
        value: language.id,
      },
      {
        "@type": "PropertyValue",
        propertyID: "BCP-47",
        value: language.bcp47,
      },
    ],
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${site.name} Languages`,
      url: `${SITE_URL}/languages`,
    },
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "Script",
        value: `${meta.scriptLabel} (${meta.script})`,
      },
      {
        "@type": "PropertyValue",
        name: "Direction",
        value: meta.direction,
      },
      {
        "@type": "PropertyValue",
        name: "PowerPoint font scheme",
        value: language.fontScheme ?? "",
      },
      {
        "@type": "PropertyValue",
        name: "Google font scheme",
        value: language.googleFontScheme ?? "",
      },
    ],
  };
}
