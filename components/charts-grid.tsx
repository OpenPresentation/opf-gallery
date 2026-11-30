import { useMemo, useState } from "react";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { ChartPreview } from "@/components/chart-preview";
import { SlideCard } from "@/components/slide-card";
import type { ChartCategory, ChartComplexity, ChartItem } from "@/lib/reference-data";

interface ChartsGridProps {
  charts: ChartItem[];
  categories: ChartCategory[];
}

const COMPLEXITY_LABELS: Record<ChartComplexity, string> = {
  simple: "Simple",
  calculated: "Calculated",
  hierarchical: "Hierarchical",
  normalized: "Normalized",
};

export function ChartsGrid({ charts, categories }: ChartsGridProps) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [activeComplexity, setActiveComplexity] = useState<ChartComplexity | "all">("all");

  const categoryMatches = useMemo(
    () =>
      activeComplexity === "all"
        ? charts
        : charts.filter((chart) => chart.complexity === activeComplexity),
    [charts, activeComplexity]
  );

  const categoryCounts = useMemo(() => {
    return categoryMatches.reduce<Record<string, number>>((counts, chart) => {
      const category = categorySlugFor(chart, categories);

      counts[category] = (counts[category] ?? 0) + 1;
      return counts;
    }, {});
  }, [categoryMatches, categories]);

  const complexityMatches = useMemo(
    () =>
      activeCategory === "all"
        ? charts
        : charts.filter((chart) => categorySlugFor(chart, categories) === activeCategory),
    [charts, categories, activeCategory]
  );

  const complexityCounts = useMemo(() => {
    return complexityMatches.reduce<Record<string, number>>((counts, chart) => {
      counts[chart.complexity] = (counts[chart.complexity] ?? 0) + 1;
      return counts;
    }, {});
  }, [complexityMatches]);

  const filteredCharts = charts.filter(
    (chart) =>
      (activeCategory === "all" || categorySlugFor(chart, categories) === activeCategory) &&
      (activeComplexity === "all" || chart.complexity === activeComplexity)
  );

  return (
    <section aria-labelledby="charts-catalog-heading">
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter charts by category">
        <FilterButton
          active={activeCategory === "all"}
          count={categoryMatches.length}
          label="All"
          onClick={() => setActiveCategory("all")}
        />
        {categories.map((category) => (
          <FilterButton
            key={category.slug}
            active={activeCategory === category.slug}
            count={categoryCounts[category.slug] ?? 0}
            label={category.name}
            onClick={() => setActiveCategory(category.slug)}
          />
        ))}
      </div>

      <div
        className="mb-8 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter charts by data complexity"
      >
        <span className="mr-1 text-xs uppercase tracking-widest text-muted-foreground">
          Complexity
        </span>
        <FilterButton
          active={activeComplexity === "all"}
          count={complexityMatches.length}
          label="All"
          onClick={() => setActiveComplexity("all")}
        />
        {(Object.keys(COMPLEXITY_LABELS) as ChartComplexity[]).map((complexity) => (
          <FilterButton
            key={complexity}
            active={activeComplexity === complexity}
            count={complexityCounts[complexity] ?? 0}
            label={COMPLEXITY_LABELS[complexity]}
            onClick={() => setActiveComplexity(complexity)}
          />
        ))}
      </div>

      <h2 id="charts-catalog-heading" className="sr-only">
        Chart Types
      </h2>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
        {filteredCharts.map((chart) => (
          <div key={chart.id}>
            <a
              href={`/charts/${chart.id}`}
              className="chart-card block"
            >
              <SlideCard
                title={chart.name}
                description={chart.description}
                tags={[
                  chart.group,
                  chart.complexity,
                ]}
              >
                <ChartPreview chart={chart} />
              </SlideCard>
            </a>
            <CatalogItemActions dimension="charts" slug={chart.id} />
          </div>
        ))}
      </div>
      {filteredCharts.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No charts match the current filters.
        </p>
      ) : null}
    </section>
  );
}

function FilterButton({
  active,
  count,
  label,
  onClick,
}: {
  active: boolean;
  count: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 py-2 text-sm transition-colors ${
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
      }`}
      aria-pressed={active}
    >
      <span>{label}</span>
      <span className="ml-2 font-mono text-xs opacity-70">{count}</span>
    </button>
  );
}

function categorySlugFor(chart: ChartItem, categories: ChartCategory[]) {
  return categories.find((category) => category.name === chart.group)?.slug ?? chart.group.toLowerCase();
}
