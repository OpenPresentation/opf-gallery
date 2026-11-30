// Helpers of [set].astro, moved from the Next.js page (static React; no client code).
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { IconBrowser, type IconTile } from "@/components/icon-browser";
import { getIconSet, iconSampleDocument, iconSets, iconSvgAttributes, loadIconSet } from "@/lib/icon-sets";
import { SITE_URL } from "@/lib/reference-data";

export const PREVIEW = 240;
export const SAMPLE_ICONS = ["rocket", "users", "shield-check"] as const;
