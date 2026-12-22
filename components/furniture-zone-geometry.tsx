
interface FurnitureZoneGeometryProps {
  className?: string;
}

/**
 * How header and footer zones are sized (core `layoutFurniture`). Copy only; the
 * previews on these pages draw the patterns, not the geometry.
 */
export function FurnitureZoneGeometry({ className = "" }: FurnitureZoneGeometryProps) {
  return (
    <section
      aria-labelledby="furniture-zone-geometry-heading"
      className={`rounded-lg border border-border bg-card p-6 ${className}`}
    >
      <h2
        id="furniture-zone-geometry-heading"
        className="mb-3 font-display text-2xl text-foreground"
      >
        Zone width and inset
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <p>
          The <code className="font-mono text-foreground">left</code>,{" "}
          <code className="font-mono text-foreground">center</code> and{" "}
          <code className="font-mono text-foreground">right</code> zones of{" "}
          <code className="font-mono text-foreground">design.header</code> and{" "}
          <code className="font-mono text-foreground">design.footer</code> sit on the content
          inset: the slide&apos;s padding, the same left and right edge as the body, so a footer lines
          up with the content above it. They are three columns separated by a small gutter (2% of the
          slide width).
        </p>
        <p>
          A zone with no content (no image, text, socials or date) lends its column to its
          neighbors. A lone zone spans the whole content width, so a long source line stays on
          one line; <code className="font-mono text-foreground">left</code> and{" "}
          <code className="font-mono text-foreground">right</code> together share the free center;
          a <code className="font-mono text-foreground">center</code> zone stays centred on the
          slide and only widens symmetrically. Right-to-left decks mirror the zones.
        </p>
        <p>
          Zone text that still wraps past two lines is reported by the{" "}
          <code className="font-mono text-foreground">opf/furniture-wraps</code> validation warning:
          shorten it, or move sources to a caption or the speaker notes.
        </p>
        <p className="text-xs">Core 0.22.0 behavior.</p>
      </div>
    </section>
  );
}
