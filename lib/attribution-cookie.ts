export const OPF_GALLERY_ATTRIBUTION_COOKIE = "opf_gallery_attribution";
export const OPF_GALLERY_ATTRIBUTION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

export type OpfGalleryUtmKey = (typeof UTM_KEYS)[number];

export type OpfGalleryAttribution = Record<OpfGalleryUtmKey, string | null> & {
  captured_at: string;
  landing_path: string;
};

export function captureOpfGalleryAttribution(): OpfGalleryAttribution | null {
  if (typeof window === "undefined") return null;

  const searchParams = new URLSearchParams(window.location.search);
  if (!UTM_KEYS.some((key) => searchParams.has(key))) {
    return readOpfGalleryAttribution();
  }

  const attribution = buildOpfGalleryAttribution(
    searchParams,
    `${window.location.pathname}${window.location.search}`
  );
  writeOpfGalleryAttribution(attribution);
  return attribution;
}

export function readOpfGalleryAttribution(): OpfGalleryAttribution | null {
  if (typeof document === "undefined") return null;

  const cookie = document.cookie
    .split("; ")
    .find((item) => item.startsWith(`${OPF_GALLERY_ATTRIBUTION_COOKIE}=`));
  if (!cookie) return null;

  try {
    const value = decodeURIComponent(cookie.split("=").slice(1).join("="));
    return JSON.parse(value) as OpfGalleryAttribution;
  } catch {
    return null;
  }
}

function buildOpfGalleryAttribution(
  searchParams: URLSearchParams,
  landingPath: string
): OpfGalleryAttribution {
  return {
    utm_source: cleanUtmValue(searchParams.get("utm_source")),
    utm_medium: cleanUtmValue(searchParams.get("utm_medium")),
    utm_campaign: cleanUtmValue(searchParams.get("utm_campaign")),
    utm_content: cleanUtmValue(searchParams.get("utm_content")),
    utm_term: cleanUtmValue(searchParams.get("utm_term")),
    captured_at: new Date().toISOString(),
    landing_path: landingPath,
  };
}

function writeOpfGalleryAttribution(attribution: OpfGalleryAttribution) {
  const encoded = encodeURIComponent(JSON.stringify(attribution));
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${OPF_GALLERY_ATTRIBUTION_COOKIE}=${encoded}; Max-Age=${OPF_GALLERY_ATTRIBUTION_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;
}

function cleanUtmValue(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
