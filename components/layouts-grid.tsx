import { useRef, useState } from "react";
import { useEarlyInput } from "@/components/use-early-input";
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { SlideCard } from "@/components/slide-card";
import { OTHER_LAYOUT_NAMES } from "@/lib/layout-names";
import { LayoutPreview } from "@/lib/layout-previews";
import {
  getLayoutDescription,
  getLayoutDetails,
  getLayoutRouteSlug,
  getLayoutContent,
  getLayoutKindLabel,
  getLayoutTags,
  getLayoutTitle,
  type LayoutItem,
} from "@/lib/reference-data";

const CATEGORY_LABELS: Record<string, string> = {
  "opening-closing": "Opening & Closing",
  "openers-navigation": "Openers & Navigation",
  "content-text": "Content & Text",
  "text-explainer": "Text & Explainers",
  "data-analysis": "Data & Analysis",
  "data-evidence": "Data & Evidence",
  "visual-storytelling": "Visual Storytelling",
  "business-strategic": "Business & Strategic",
};

const CONTENT_TYPES = [
  { value: "all", label: "All content" },
  { value: "title", label: "Title" },
  { value: "chart", label: "Chart" },
  { value: "metric", label: "Metric" },
  { value: "table", label: "Table" },
  { value: "list", label: "List" },
  { value: "image", label: "Image" },
  { value: "timeline", label: "Timeline" },
  { value: "diagram", label: "Diagram" },
  { value: "code", label: "Code" },
  { value: "video", label: "Video" },
  { value: "comparison", label: "Comparison" },
  { value: "image-heavy", label: "Image-heavy" },
  { value: "quote", label: "Quote" },
  { value: "section-break", label: "Section break" },
  { value: "agenda", label: "Agenda" },
  { value: "closing", label: "Closing" },
  { value: "data-dense", label: "Data-dense" },
  { value: "text-heavy", label: "Text-heavy" },
  { value: "mixed", label: "Mixed" },
];

interface Props {
  layouts: LayoutItem[];
  previews?: Record<string, string>;
}

export function LayoutsGrid({ layouts, previews = {} }: Props) {
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  useEarlyInput(search, query, (value) => setQuery(String(value)));
  const [activeCategory, setActiveCategory] = useState("all");
  const [activeContentType, setActiveContentType] = useState("all");

  const categoryOptions = [
    { value: "all", label: "All categories" },
    ...Array.from(new Set(layouts.map((layout) => layout.category))).map((category) => ({
      value: category,
      label: CATEGORY_LABELS[category] ?? humanize(category),
    })),
  ];

  const filtered = layouts.filter((layout) => {
    const categoryMatches = activeCategory === "all" || layout.category === activeCategory;
    const contentTypeMatches =
      activeContentType === "all" || getLayoutContentTypes(layout).has(activeContentType);

    const searchText = [getLayoutTitle(layout), getLayoutDescription(layout), getLayoutDetails(layout), getLayoutRouteSlug(layout), OTHER_LAYOUT_NAMES[layout.id] ?? "", ...getLayoutTags(layout)].join(" ").toLowerCase();
    return categoryMatches && contentTypeMatches && searchText.includes(query.trim().toLowerCase());
  });

  return (
    <div data-layouts>
      <div className="mb-8 space-y-4">
        <label className="block text-sm font-medium">
          Find a layout
          <input ref={search} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by name, content, or purpose…" className="mt-2 block w-full rounded-lg border border-border bg-background px-4 py-3 text-base font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
        </label>
        <FilterGroup label="Category">
          {categoryOptions.map((category) => (
            <FilterButton
              key={category.value}
              active={activeCategory === category.value}
              onClick={() => setActiveCategory(category.value)}
            >
              {category.label}
            </FilterButton>
          ))}
        </FilterGroup>

        <FilterGroup label="Content type">
          {CONTENT_TYPES.map((contentType) => (
            <FilterButton
              key={contentType.value}
              active={activeContentType === contentType.value}
              onClick={() => setActiveContentType(contentType.value)}
            >
              {contentType.label}
            </FilterButton>
          ))}
        </FilterGroup>

        <p className="text-sm text-muted-foreground" role="status">
          Showing {filtered.length} of {layouts.length} layouts.
        </p>
      </div>

      {filtered.length === 0 && <div className="mb-6 rounded-lg border border-border bg-muted/30 p-6"><p>No layouts match those choices.</p><button type="button" className="mt-3 text-accent underline underline-offset-4" onClick={() => { setQuery(""); setActiveCategory("all"); setActiveContentType("all"); }}>Clear search and filters</button></div>}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filtered.map((layout) => {
          const routeSlug = getLayoutRouteSlug(layout);

          return (
            <div key={routeSlug}>
              <a href={`/layouts/${routeSlug}`} className="block">
                <SlideCard
                  title={getLayoutTitle(layout)}
                  description={getLayoutDescription(layout)}
                  tags={getLayoutTags(layout)}
                >
                  <LayoutPreview slug={routeSlug} preview={previews[layout.id]} />
                </SlideCard>
              </a>
              <CatalogItemActions dimension="layouts" slug={routeSlug} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
        active
          ? "bg-foreground text-background border-foreground"
          : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function getLayoutContentTypes(layout: LayoutItem) {
  const types = new Set(layout.contentTypeTags ?? []);
  const routeSlug = getLayoutRouteSlug(layout);
  const text = [
    routeSlug,
    getLayoutTitle(layout),
    getLayoutDescription(layout),
    getLayoutDetails(layout),
    layout.category,
    getLayoutKindLabel(layout),
    `${getLayoutContent(layout).count}x`,
    ...getLayoutTags(layout),
  ]
    .join(" ")
    .toLowerCase();

  if (/\b(title|cover|opener)\b/.test(text)) types.add("title");
  if (/\b(chart|graph|sparkline|visualization)\b/.test(text)) types.add("chart");
  if (/\b(diagram|flowchart|mermaid)\b/.test(text)) types.add("diagram");
  if (/\b(compare|comparison|versus|matrix|quadrant|pros|cons|before|after)\b/.test(text)) {
    types.add("comparison");
  }
  if (/\b(image|photo|visual|map|screenshot|full-bleed)\b/.test(text)) {
    types.add("image-heavy");
  }
  if (/\b(quote|testimonial)\b/.test(text)) types.add("quote");
  if (/\b(section|chapter|divider|appendix)\b/.test(text)) types.add("section-break");
  if (/\b(agenda|roadmap|timeline|steps|checklist|action plan|process)\b/.test(text)) {
    types.add("agenda");
  }
  if (/\b(closing|thank|q&a|contact|credits|cta)\b/.test(text)) types.add("closing");
  if (/\b(data|table|dashboard|scorecard|kpi|heatmap|forecast|metric)\b/.test(text)) {
    types.add("data-dense");
  }
  if (/\b(text|bullet|list|definition|summary|explainer|paragraph)\b/.test(text)) {
    types.add("text-heavy");
  }
  if (types.size > 1) types.add("mixed");
  if (types.size === 0) types.add("mixed");

  return types;
}

function humanize(value: string) {
  return value
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
