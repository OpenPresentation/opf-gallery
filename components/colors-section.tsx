import { colorPalettes, getColorAccentSwatches, getColorRouteSlug } from "@/lib/reference-data";

export function ColorsSection() {
  return (
    <section id="colors" className="py-20 px-6 lg:px-8 bg-muted/30">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12">
          <p className="text-sm uppercase tracking-widest text-accent mb-2">
            02
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-foreground mb-4">
            Color Schemes
          </h2>
          <p className="text-muted-foreground max-w-2xl">
            Color sets the emotional tone of your presentation. Choose OPF color
            schemes that align with your message and resonate with your audience.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {colorPalettes.map((palette) => {
            const swatches = getColorAccentSwatches(palette);

            return (
              <article
                key={getColorRouteSlug(palette)}
                className="bg-card rounded-lg border border-border overflow-hidden group hover:shadow-lg hover:border-accent/20 transition-all duration-300"
              >
                <div className="flex h-24" role="img" aria-label={`${palette.name} color scheme: ${swatches.map((swatch) => swatch.hex).join(", ")}`}>
                  {swatches.map((swatch, index) => (
                    <div
                      key={index}
                      aria-label={`Color swatch ${swatch.hex}`}
                      className="flex-1 transition-all duration-300 group-hover:flex-[1.2] hover:!flex-[2]"
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ))}
                </div>
                <div className="p-5">
                  <h3 className="font-medium text-foreground mb-1">
                    {palette.name}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    {palette.description}
                  </p>
                  <p className="text-xs text-muted-foreground/70 uppercase tracking-wide">
                    {palette.usage}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
