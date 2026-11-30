import { SITE_HOST, SITE_URL } from "./gallery-site.mjs";

export const siteFamily = [
  { domain: "openpresentation.org", href: "https://www.openpresentation.org", description: "Open OPF format and tools" },
  { domain: SITE_HOST, href: SITE_URL, description: "OPF design catalog and editor" },
  { domain: "openpresentation.com", href: "https://openpresentation.com", description: "Hosted developer-platform project" },
  { domain: "pptx.dev", href: "https://www.pptx.dev", description: "PowerPoint developer tools" },
  { domain: "pptx.gallery", href: "https://www.pptx.gallery", description: "PowerPoint gallery" },
] as const;

export const relatedSites = siteFamily.filter((site) => site.href !== SITE_URL);
