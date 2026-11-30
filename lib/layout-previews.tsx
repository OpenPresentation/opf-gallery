import * as React from 'react';
import layouts from '@/data/layouts.json';

// Human thumbnails follow the current generated example; package assets remain a fallback.
export function LayoutPreview({slug, preview}: {slug: string; preview?: string}) {
  return <img src={preview ?? `/layout-previews/${encodeURIComponent(slug)}.svg`} alt={`${slug} layout example`} className="h-full w-full object-contain" loading="lazy" width={1280} height={720} />;
}
export const GenericLayoutPreview = LayoutPreview;
export const layoutPreviewSlugs = layouts.items.map(layout => layout.id);
export const layoutPreviewElements: Record<string, React.ReactNode> = Object.fromEntries(layoutPreviewSlugs.map(slug => [slug, <LayoutPreview key={slug} slug={slug} />]));
