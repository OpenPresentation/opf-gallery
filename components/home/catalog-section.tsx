import { referenceDimensions } from "@/lib/reference-dimensions";
import {
  audienceItems, backgroundItems, chartItems, colorPalettes,
  contentBlockItems, diagramItems, fontSchemes, headerFooterItems, imageTreatmentItems, languageItems,
  layouts, narrativeItems, purposeItems, socialPlatformItems, themeItems, toneItems,
} from "@/lib/reference-data";
import { iconSets, totalIconCount, shapeReferenceItems } from "@/lib/browser-reference-data";
import { SectionHead } from "./section-head";

type Cell = {
  count: string;
  title: string;
  desc: string;
  href: string;
};

const cells: Cell[] = [
  { count: `${layouts.length} layouts`, title: "Layouts", desc: "Slide-level spatial templates with named regions and content flow.", href: "/layouts" },
  { count: `${colorPalettes.length} schemes`, title: "Color schemes", desc: "Six-accent palettes with mood, industry fit, and WCAG metadata.", href: "/colors" },
  { count: `${fontSchemes.length} schemes`, title: "Font schemes", desc: "Heading + body combinations with weight, family, and readability score.", href: "/font-schemes" },
  { count: `${themeItems.length} themes`, title: "Themes", desc: "Color + font + background + default layout composed into one named choice.", href: "/themes" },
  { count: `${narrativeItems.length} arcs`, title: "Narratives", desc: "Ordered slide-level intents — hook, problem, stakes, solution, proof, ask.", href: "/narratives" },
  { count: `${chartItems.length} presets`, title: "Charts", desc: "OPF chart types, data shape, complexity, sample data, visual guidance.", href: "/charts" },
  { count: `${audienceItems.length} profiles`, title: "Audiences", desc: "Executive, technical, sales — each with tone, density, and layout defaults.", href: "/audiences" },
  { count: `${toneItems.length} tones`, title: "Tones", desc: "Voice profiles with sample phrasing, anti-patterns, and narrative fit.", href: "/tones" },
  { count: `${purposeItems.length} purposes`, title: "Purposes", desc: "What a deck is for — outcome, success criteria, and the narratives and tones that fit.", href: "/purposes" },
  { count: `${contentBlockItems.length} blocks`, title: "Content blocks", desc: "Pre-composed slide sections — KPI dashboards, timelines, quotes.", href: "/blocks" },
  { count: `${imageTreatmentItems.length} treatments`, title: "Image treatments", desc: "Placement, crop, overlay, mask, caption, and filter recipes.", href: "/image-treatments" },
  { count: `${backgroundItems.length} patterns`, title: "Backgrounds", desc: "Solid, gradient, pattern, and image background styles.", href: "/backgrounds" },
  { count: `${headerFooterItems.length} patterns`, title: "Headers & footers", desc: "Slide-number, date, logo, and classification patterns.", href: "/headers-footers" },
  { count: `${languageItems.length} records`, title: "Languages", desc: "BCP-47 tags and default font-scheme hints for localized decks.", href: "/languages" },
  { count: `${socialPlatformItems.length} platforms`, title: "Socials", desc: "Brand colors, handle prefixes, and URL patterns for speaker metadata.", href: "/socials" },
  { count: `${diagramItems.length} families`, title: "Diagrams", desc: "Mermaid, DOT and PlantUML samples drawn by the shared engine in the deck's fonts and colors.", href: "/diagrams" },
  { count: `${totalIconCount.toLocaleString("en-US")} icons · ${iconSets.length} sets`, title: "Icons", desc: "Search published icon names and tags, then copy the exact set:name reference.", href: "/icons" },
  { count: `${shapeReferenceItems.length} presets`, title: "Shapes", desc: "PowerPoint preset outlines with engine-derived frame proportions and adjust values.", href: "/shapes" },
];

export function CatalogSection() {
  return (
    <section className="band" id="catalog">
      <div className="wrap">
        <SectionHead title="Full catalog" meta={`Browse all ${referenceDimensions.length} categories in the OpenPresentation gallery.`} />
        <div className="catalog">
          {cells.map(c => (
            <a key={c.href} href={c.href} className="cat-cell">
              <strong>{c.title}</strong>
              <span>{c.count}</span>
              <p>{c.desc}</p>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
