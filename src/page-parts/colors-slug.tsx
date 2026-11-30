// Helpers of [slug].astro, moved from the Next.js page (static React; no client code).
import { ChartSeriesColors } from "@/components/chart-series-colors";
import {
  SITE_URL,
  colorLegacyAliases,
  colorBestPractices,
  colorPalettes,
  getCanonicalColorSlug,
  getColorBySlug,
  getColorRouteSlug,
  getColorSwatches,
} from "@/lib/reference-data";
import { buildOpfSnippet } from "@/lib/opf-snippets";
import { OPF_CORE_VERSION } from "@/lib/opf-core-version";
import { buildOgImageMetadata } from "@/lib/og";

export function getRelativeLuminance(hex: string) {
  const channels = hex
    .replace("#", "")
    .match(/.{2}/g)
    ?.map((channel) => {
      const value = parseInt(channel, 16) / 255;
      return value <= 0.03928
        ? value / 12.92
        : Math.pow((value + 0.055) / 1.055, 2.4);
    });

  if (!channels) return 0;

  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
export function getContrastRatio(first: string, second: string) {
  const lighter = Math.max(getRelativeLuminance(first), getRelativeLuminance(second));
  const darker = Math.min(getRelativeLuminance(first), getRelativeLuminance(second));

  return (lighter + 0.05) / (darker + 0.05);
}
export function getReadableSwatchTextColor(background: string) {
  return getContrastRatio(background, "#ffffff") >= 4.5 ? "#ffffff" : "#1a202c";
}
