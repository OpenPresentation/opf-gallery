// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { ThemeSlideMock } from "@/components/theme-slide-mock";
import { ThemeVariants } from "@/components/theme-variants";
import {
  getColorBySlug,
  getColorRouteSlug,
  getFontSchemeBySlug,
  getFontSchemeRouteSlug,
  getLayoutBySlug,
  getLayoutDescription,
  getLayoutTitle,
  getThemeBySlug,
  getThemeRouteSlug,
  SITE_URL,
  themeItems,
  type ThemeItem,
} from "@/lib/reference-data";
import { buildThemeOpfSnippet } from "@/lib/opf-snippets";
import { buildOgImageMetadata } from "@/lib/og";

export function ThemeHeroPreview({ theme }: { theme: ThemeItem }) {
  return (
    <section className="aspect-[16/9] overflow-hidden rounded-lg border border-border">
      <ThemeSlideMock theme={theme} size="hero" />
    </section>
  );
}
export function ReferenceCard({
  reference,
}: {
  reference: {
    label: string;
    title: string;
    slug: string;
    href?: string;
    description?: string;
  };
}) {
  const content = (
    <>
      <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">
        {reference.label}
      </p>
      <h3 className="mb-1 font-medium text-foreground group-hover:text-accent transition-colors">
        {reference.title}
      </h3>
      <p className="mb-3 text-xs font-mono text-muted-foreground">
        {reference.slug}
      </p>
      {reference.description && (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {reference.description}
        </p>
      )}
    </>
  );

  const className = "group rounded-lg border border-border bg-card p-5 transition-all hover:border-accent/20 hover:shadow-md";

  if (!reference.href) {
    return <div className={className}>{content}</div>;
  }

  return (
    <a href={reference.href} className={className}>
      {content}
    </a>
  );
}
export function Token({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="block text-xs uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      <span className="mt-1 block font-mono text-foreground">{value}</span>
    </p>
  );
}
