import type { CSSProperties } from "react";
import {
  siBluesky,
  siFacebook,
  siGithub,
  siInstagram,
  siMastodon,
  siThreads,
  siTiktok,
  siX,
  siYoutube,
  type SimpleIcon,
} from "simple-icons";
import { cn } from "@/lib/utils";

const simpleIcons: Record<string, SimpleIcon | undefined> = {
  bluesky: siBluesky,
  facebook: siFacebook,
  github: siGithub,
  instagram: siInstagram,
  mastodon: siMastodon,
  threads: siThreads,
  tiktok: siTiktok,
  x: siX,
  youtube: siYoutube,
};

const letterMarks: Record<string, string> = {
  linkedin: "in",
};

interface SocialPlatformGlyphProps {
  id: string;
  name?: string;
  className?: string;
  style?: CSSProperties;
}

export function SocialPlatformGlyph({
  id,
  name,
  className,
  style,
}: SocialPlatformGlyphProps) {
  const icon = simpleIcons[id];

  if (!icon) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex items-center justify-center rounded-sm font-serif text-[0.62em] font-semibold leading-none",
          className,
        )}
        style={style}
      >
        {letterMarks[id] ?? (name ?? id).slice(0, 2)}
      </span>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cn("fill-current", className)}
      style={style}
    >
      <path d={icon.path} />
    </svg>
  );
}

interface SocialPlatformSquareGlyphProps {
  id: string;
  name?: string;
  brandColor: string;
  className?: string;
  style?: CSSProperties;
}

export function SocialPlatformSquareGlyph({
  id,
  name,
  brandColor,
  className,
  style,
}: SocialPlatformSquareGlyphProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex items-center justify-center rounded-md", className)}
      style={{ backgroundColor: brandColor, ...style }}
    >
      <SocialPlatformGlyph
        id={id}
        name={name}
        className="size-[58%] text-background"
      />
    </span>
  );
}
