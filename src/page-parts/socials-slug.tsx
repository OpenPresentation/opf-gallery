import { galleryBrand as site } from "@/lib/gallery-site.mjs";
// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import {
  SocialPlatformGlyph,
  SocialPlatformSquareGlyph,
} from "@/components/social-platform-glyph";
import { SocialUrlBuilder } from "@/components/social-url-builder";
import { buildOgImageMetadata } from "@/lib/og";
import { buildSocialPlatformOpfSnippet } from "@/lib/opf-snippets";
import {
  SITE_URL,
  getSocialPlatformBySlug,
  socialPlatformItems,
  type SocialPlatformItem,
} from "@/lib/reference-data";

export function InfoPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="mb-2 text-sm font-medium text-foreground">{title}</h2>
      <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
    </div>
  );
}
export function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 border-b border-border pb-3 last:border-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words font-mono text-xs text-foreground">{value}</dd>
    </div>
  );
}
export function IconVariant({
  social,
  label,
  useCase,
  color,
}: {
  social: SocialPlatformItem;
  label: string;
  useCase: string;
  color?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-card p-6">
      <div className="flex size-20 items-center justify-center">
        <SocialPlatformGlyph
          id={social.id}
          name={social.name}
          className="size-16"
          style={color ? { color } : undefined}
        />
      </div>
      <div className="text-center">
        <h3 className="text-sm font-medium text-foreground">{label}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{useCase}</p>
      </div>
      <div className="mt-auto flex w-full items-end justify-center gap-4 border-t border-border pt-3">
        {[16, 24, 32].map((size) => (
          <div key={size} className="flex flex-col items-center gap-1">
            <SocialPlatformGlyph
              id={social.id}
              name={social.name}
              className="shrink-0"
              style={{
                color,
                width: size,
                height: size,
              }}
            />
            <span className="text-[0.6rem] text-muted-foreground">
              {size}px
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
export function SquareIconVariant({
  social,
  brandColor,
}: {
  social: SocialPlatformItem;
  brandColor: string;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-card p-6">
      <div className="flex size-20 items-center justify-center">
        <SocialPlatformSquareGlyph
          id={social.id}
          name={social.name}
          brandColor={brandColor}
          className="size-16"
        />
      </div>
      <div className="text-center">
        <h3 className="text-sm font-medium text-foreground">Square Avatar</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Compact icon chip
        </p>
      </div>
      <div className="mt-auto flex w-full items-end justify-center gap-4 border-t border-border pt-3">
        {[16, 24, 32].map((size) => (
          <div key={size} className="flex flex-col items-center gap-1">
            <SocialPlatformSquareGlyph
              id={social.id}
              name={social.name}
              brandColor={brandColor}
              className="shrink-0"
              style={{ width: size, height: size }}
            />
            <span className="text-[0.6rem] text-muted-foreground">
              {size}px
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
export function CompanionLink({
  href,
  title,
  body,
}: {
  href: string;
  title: string;
  body: string;
}) {
  return (
    <a
      href={href}
      className="rounded-lg border border-border bg-card p-6 transition-colors hover:border-accent/30"
    >
      <h3 className="font-display text-xl text-foreground">{title}</h3>
      <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
    </a>
  );
}
export function displayDescription(social: SocialPlatformItem) {
  return (social.description ?? social.summary ?? `${social.name} social platform.`).replaceAll(
    "â€”",
    "-",
  );
}
export function formatHost(value?: string) {
  if (!value) return "URL pattern";
  return value.replace(/^https?:\/\//, "").replace(/\/$/, "");
}
export function getAudienceOrientation(social: SocialPlatformItem) {
  const tags = social.keywords ?? [];

  if (tags.includes("developer") || tags.includes("code")) return "developer";
  if (tags.includes("professional")) return "professional";
  return "consumer";
}
export function orientationLabel(orientation: ReturnType<typeof getAudienceOrientation>) {
  if (orientation === "professional") return "Professional";
  if (orientation === "developer") return "Developer";
  return "Consumer";
}
export function getPrimaryFormat(social: SocialPlatformItem) {
  const tags = social.keywords ?? [];

  if (tags.includes("video") || tags.includes("short-form")) return "video";
  if (tags.includes("photo")) return "image";
  if (tags.includes("microblog") || tags.includes("text")) return "text";
  return "link";
}
export function primaryFormatLabel(format: ReturnType<typeof getPrimaryFormat>) {
  if (format === "video") return "Video";
  if (format === "image") return "Image";
  if (format === "text") return "Text";
  return "Link";
}
export function bestFor(social: SocialPlatformItem) {
  const orientation = getAudienceOrientation(social);
  const format = getPrimaryFormat(social);

  if (orientation === "developer") {
    return "Developer tools, technical talks, open-source project decks, and recruiting material where code credibility matters.";
  }

  if (orientation === "professional") {
    return "Investor decks, sales decks, founder bios, and executive material where professional credibility matters.";
  }

  if (format === "video") {
    return "Creator, product-launch, media, and brand decks where a video channel is a primary destination.";
  }

  if (format === "image") {
    return "Consumer, lifestyle, retail, and portfolio decks where visual identity matters.";
  }

  return "Public-sector, community, and audience-building decks where a current social handle helps readers follow up.";
}
export function watchOutFor(social: SocialPlatformItem) {
  if (social.id === "mastodon") {
    return "Mastodon handles are instance-scoped. Use a full URL when the instance matters.";
  }

  if (social.id === "linkedin") {
    return "Choose member or company URL patterns deliberately; LinkedIn distinguishes the two.";
  }

  if (social.id === "x") {
    return "X may be recognizable to some audiences as Twitter. Keep copy current and avoid adding both names in a cramped footer.";
  }

  return "Match the platform to the audience. A social handle that feels off-channel reads as noise in a restrained footer.";
}
export function buildExampleUrl(social: SocialPlatformItem) {
  const pattern = social.profileUrlPattern ?? `${social.baseUrl}/{handle}`;
  const handle = (social.handleExample ?? "alice-chen").replace(/^@+/, "");
  return pattern.replace("{handle}", handle);
}
export function buildSocialJsonLd(social: SocialPlatformItem) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    additionalType: "https://schema.org/Brand",
    name: social.name,
    description: social.summary ?? social.description,
    termCode: social.id,
    url: `${SITE_URL}/socials/${social.id}`,
    identifier: {
      "@type": "PropertyValue",
      propertyID: "pptx-social-platform-id",
      value: social.id,
    },
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${site.name} Socials`,
      url: `${SITE_URL}/socials`,
    },
    sameAs: buildExampleUrl(social),
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "Brand color",
        value: social.brandColor ?? "",
      },
      {
        "@type": "PropertyValue",
        name: "Audience orientation",
        value: getAudienceOrientation(social),
      },
      {
        "@type": "PropertyValue",
        name: "Primary format",
        value: getPrimaryFormat(social),
      },
      {
        "@type": "PropertyValue",
        name: "Profile URL pattern",
        value: social.profileUrlPattern ?? "",
      },
      {
        "@type": "PropertyValue",
        name: "Handle prefix",
        value: social.handlePrefix ?? "",
      },
    ],
  };
}
