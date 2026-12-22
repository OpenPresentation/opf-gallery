import type { ColorPalette } from "@/lib/reference-data";
import { variantColors, variantJson, type ThemeVariant } from "@/lib/theme-variants";

export function ThemeVariants({ themeName, variants, scheme }: { themeName: string; variants?: ThemeVariant[]; scheme?: ColorPalette }) {
  if (!variants?.length) return null;
  return (
    <section aria-labelledby="theme-variants-heading" className="border-t border-border pt-8">
      <h2 id="theme-variants-heading" className="font-display text-2xl text-foreground">
        Variants
      </h2>
      <div className="mt-2 max-w-3xl space-y-2 text-sm leading-relaxed text-muted-foreground">
        <p>
          {themeName} offers {variants.length} variants. Each uses the theme&apos;s color scheme and sets a background slot.
          Some variants also reorder the six accents. Copy a value into <code className="font-mono text-foreground">design.variant</code>{" "}
          to apply it to a deck or an individual slide.
        </p>
      </div>
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {variants.map((variant) => {
          const colors = scheme ? variantColors(variant.variant, scheme) : undefined;
          return (
            <li key={variant.id} className="rounded-lg border border-border bg-card p-4">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h3 className="font-medium text-foreground">{variant.name}</h3>
                <code className="font-mono text-xs text-muted-foreground">{variant.id}</code>
              </div>
              {colors ? (
                <div
                  className="mb-3 flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
                  style={{ backgroundColor: colors.background, color: colors.text }}
                  role="img"
                  aria-label={`${variant.name}: background, text and the accents in order`}
                >
                  <span className="font-serif text-lg">Aa</span>
                  <span className="flex gap-1.5">
                    {colors.accents.map((hex, index) => (
                      <span key={`${hex}-${index}`} className="size-4 rounded-full border border-black/10" style={{ backgroundColor: hex }} />
                    ))}
                  </span>
                </div>
              ) : null}
              <pre className="overflow-x-auto rounded-md bg-muted/40 p-3 font-mono text-xs text-foreground">
                <code>{variantJson(variant.variant)}</code>
              </pre>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
