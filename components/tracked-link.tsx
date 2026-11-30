import type { AnchorHTMLAttributes, ReactNode } from "react";

interface TrackedLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** Analytics event name for the click, e.g. "opf_playground_open" (see lib/analytics.ts). */
  event: string;
  dimension?: string;
  slug?: string;
  children: ReactNode;
}

/**
 * A plain link that names its analytics event. It renders no client code: the Next.js site sent these click events to
 * Vercel Analytics only, which the Workers build never shipped, so the link is static HTML (lib/analytics.ts).
 */
export function TrackedLink({ event: _event, dimension: _dimension, slug: _slug, children, ...anchorProps }: TrackedLinkProps) {
  return <a {...anchorProps}>{children}</a>;
}
