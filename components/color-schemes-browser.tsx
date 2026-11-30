import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { getColorAccentSwatches, getColorRouteSlug, type ColorPalette } from "@/lib/reference-data";

type Filter = {
  id: string;
  label: string;
  values: string[];
  type: "mood" | "industry";
};

const moodFilters: Filter[] = [
  { id: "mood-professional", label: "Professional", values: ["professional", "corporate", "stable"], type: "mood" },
  { id: "mood-bold", label: "Bold", values: ["bold", "energetic", "vibrant", "impactful"], type: "mood" },
  { id: "mood-calm", label: "Calm", values: ["calm", "zen", "breathable"], type: "mood" },
  { id: "mood-minimal", label: "Minimal", values: ["minimal", "focused", "clean"], type: "mood" },
  { id: "mood-warm", label: "Warm", values: ["warm", "approachable", "friendly"], type: "mood" },
  { id: "mood-premium", label: "Premium", values: ["premium", "luxury", "exclusive", "sophisticated"], type: "mood" },
  { id: "mood-digital", label: "Digital", values: ["digital", "AI-forward", "developer", "innovative"], type: "mood" },
  { id: "mood-healthy", label: "Healthy", values: ["healthy", "fresh", "organic", "sustainable"], type: "mood" },
  { id: "mood-creative", label: "Creative", values: ["creative", "storytelling", "playful", "inspiring"], type: "mood" },
];

const industryFilters: Filter[] = [
  { id: "industry-business", label: "Business", values: ["finance", "banking", "consulting", "government", "B2B", "legal", "executive communications"], type: "industry" },
  { id: "industry-technology", label: "Technology", values: ["technology", "AI", "SaaS", "fintech", "developer tools", "cybersecurity", "deep tech"], type: "industry" },
  { id: "industry-healthcare", label: "Healthcare", values: ["healthcare", "wellness", "fitness", "consumer health", "insurance"], type: "industry" },
  { id: "industry-marketing", label: "Marketing", values: ["marketing", "advertising", "creative agencies", "media", "publishing", "events"], type: "industry" },
  { id: "industry-education", label: "Education", values: ["education", "academic", "nonprofits"], type: "industry" },
  { id: "industry-real-estate", label: "Real Estate", values: ["real estate", "architecture", "travel"], type: "industry" },
  { id: "industry-consumer", label: "Consumer", values: ["consumer brands", "retail", "beauty", "fashion", "entertainment", "food & beverage", "hospitality"], type: "industry" },
  { id: "industry-design", label: "Design", values: ["design", "design agencies", "product design", "artisan brands"], type: "industry" },
];

const filters = [...moodFilters, ...industryFilters];

function normalize(value: string) {
  return value.toLowerCase();
}

function paletteMatchesFilter(palette: ColorPalette, filter: Filter) {
  const source = filter.type === "mood" ? palette.moodTags : palette.industryFit;
  const normalizedSource = source.map(normalize);

  return filter.values.some((value) => normalizedSource.includes(normalize(value)));
}

function FilterButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`tap rounded-full border px-3 py-1.5 text-xs transition-colors ${
        active
          ? "border-accent bg-accent/10 text-accent"
          : "border-border text-muted-foreground hover:border-accent/40 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

export function ColorSchemesBrowser({ palettes }: { palettes: ColorPalette[] }) {
  const [activeFilterId, setActiveFilterId] = useState("all");
  const activeFilter = filters.find((filter) => filter.id === activeFilterId);

  const filteredPalettes = useMemo(() => {
    if (!activeFilter) return palettes;

    return palettes.filter((palette) => paletteMatchesFilter(palette, activeFilter));
  }, [activeFilter, palettes]);

  return (
    <>
      <section
        aria-labelledby="color-filter-heading"
        className="mb-10 rounded-lg border border-border bg-card p-5"
      >
        <div className="mb-5 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 id="color-filter-heading" className="font-medium text-foreground">
              Filter Color Schemes
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {filteredPalettes.length} of {palettes.length} schemes shown
            </p>
          </div>
          {activeFilter && (
            <button
              type="button"
              onClick={() => setActiveFilterId("all")}
              className="self-start text-sm text-muted-foreground underline decoration-accent/40 underline-offset-4 hover:text-foreground hover:decoration-accent md:self-auto"
            >
              Clear filter
            </button>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">Mood</p>
            <div className="flex flex-wrap gap-2">
              <FilterButton active={activeFilterId === "all"} onClick={() => setActiveFilterId("all")}>
                All
              </FilterButton>
              {moodFilters.map((filter) => (
                <FilterButton
                  key={filter.id}
                  active={activeFilterId === filter.id}
                  onClick={() => setActiveFilterId(filter.id)}
                >
                  {filter.label}
                </FilterButton>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">Industry</p>
            <div className="flex flex-wrap gap-2">
              {industryFilters.map((filter) => (
                <FilterButton
                  key={filter.id}
                  active={activeFilterId === filter.id}
                  onClick={() => setActiveFilterId(filter.id)}
                >
                  {filter.label}
                </FilterButton>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
        {filteredPalettes.map((palette) => {
          const routeSlug = getColorRouteSlug(palette);
          const swatches = getColorAccentSwatches(palette);

          return (
            <div key={routeSlug}>
            <a href={`/colors/${routeSlug}`} className="block">
              <article className="bg-card rounded-lg border border-border overflow-hidden group hover:shadow-lg hover:border-accent/20 transition-all duration-300">
                <div className="flex h-24">
                  {swatches.map((swatch, index) => (
                    <div
                      key={index}
                      className="flex-1 transition-all duration-300 group-hover:flex-[1.2] hover:!flex-[2] relative"
                      style={{ backgroundColor: swatch.hex }}
                      title={swatch.label}
                    />
                  ))}
                </div>
                <div className="p-5">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <h2 className="font-medium text-foreground">{palette.name}</h2>
                    <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
                      WCAG {palette.contrastLevel}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{palette.description}</p>
                  <p className="text-xs text-muted-foreground/70 mb-3">
                    {palette.moodTags.slice(0, 3).join(", ")}
                  </p>
                  <p className="text-xs text-muted-foreground/70 uppercase tracking-wide">
                    {palette.usage}
                  </p>
                </div>
              </article>
            </a>
            <CatalogItemActions dimension="color-schemes" slug={routeSlug} />
            </div>
          );
        })}
      </div>
    </>
  );
}
