// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { ArrowRight, Share2 } from "lucide-react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { SocialPlatformGlyph } from "@/components/social-platform-glyph";
import { socialPlatformItems, type SocialPlatformItem } from "@/lib/reference-data";

export const orientationCounts = socialPlatformItems.reduce(
  (counts, social) => {
    counts[getAudienceOrientation(social)] += 1;
    return counts;
  },
  { professional: 0, consumer: 0, developer: 0 },
);
export function SummaryMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-background/60 px-2 py-3">
      <dt className="text-foreground">{label}</dt>
      <dd className="mt-1 font-mono tabular-nums text-sm text-foreground">
        {value}
      </dd>
    </div>
  );
}
export function SocialCard({ social }: { social: SocialPlatformItem }) {
  const brandColor = social.brandColor ?? "#1f2937";
  const orientation = getAudienceOrientation(social);

  return (
    <div>
    <a
      href={`/socials/${social.id}`}
      className="group relative flex items-center gap-4 overflow-hidden rounded-lg border border-border bg-card p-5 pl-6 transition-colors hover:border-accent/30"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: brandColor }}
      />
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-md"
        style={{ backgroundColor: `${brandColor}1a` }}
      >
        <SocialPlatformGlyph
          id={social.id}
          name={social.name}
          className="size-6"
          style={{ color: brandColor }}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display font-semibold text-xl text-foreground transition-colors group-hover:text-accent">
          {social.name}
        </span>
        <span className="mt-0.5 block text-pretty text-xs text-muted-foreground">
          {social.summary}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <code className="rounded-full bg-muted px-2 py-0.5 font-mono text-[0.7rem] text-foreground">
            {social.id}
          </code>
          <span
            aria-hidden="true"
            className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[0.65rem] uppercase text-muted-foreground"
          >
            {orientationLabel(orientation)}
          </span>
        </span>
      </span>
    </a>
    <CatalogItemActions dimension="socials" slug={social.id} />
    </div>
  );
}
export function Practice({
  index,
  title,
  description,
}: {
  index: number;
  title: string;
  description: string;
}) {
  return (
    <article className="flex gap-3">
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs text-accent">
        {index}
      </span>
      <div>
        <h3 className="mb-1 font-medium text-foreground">{title}</h3>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </article>
  );
}
export function getAudienceOrientation(social: SocialPlatformItem) {
  const tags = social.keywords ?? [];

  if (tags.includes("developer") || tags.includes("code")) return "developer";
  if (tags.includes("professional")) return "professional";
  return "consumer";
}
export function orientationLabel(orientation: ReturnType<typeof getAudienceOrientation>) {
  if (orientation === "professional") return "Pro";
  if (orientation === "developer") return "Dev";
  return "Consumer";
}
