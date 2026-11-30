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
  num: string;
  title: string;
  desc: string;
  href: string;
};

const cells: Cell[] = [
  { count: `${layouts.length} layouts`, num: "01", title: "Layouts", desc: "Slide-level spatial templates with named regions and content flow.", href: "/layouts" },
  { count: `${colorPalettes.length} schemes`, num: "02", title: "Color schemes", desc: "Six-accent palettes with mood, industry fit, and WCAG metadata.", href: "/colors" },
  { count: `${fontSchemes.length} schemes`, num: "03", title: "Font schemes", desc: "Heading + body combinations with weight, family, and readability score.", href: "/font-schemes" },
  { count: `${themeItems.length} themes`, num: "04", title: "Themes", desc: "Color + font + background + default layout composed into one named choice.", href: "/themes" },
  { count: `${narrativeItems.length} arcs`, num: "05", title: "Narratives", desc: "Ordered slide-level intents — hook, problem, stakes, solution, proof, ask.", href: "/narratives" },
  { count: `${chartItems.length} presets`, num: "06", title: "Charts", desc: "OPF chart types, data shape, complexity, sample data, visual guidance.", href: "/charts" },
  { count: `${audienceItems.length} profiles`, num: "07", title: "Audiences", desc: "Executive, technical, sales — each with tone, density, and layout defaults.", href: "/audiences" },
  { count: `${toneItems.length} tones`, num: "08", title: "Tones", desc: "Voice profiles with sample phrasing, anti-patterns, and narrative fit.", href: "/tones" },
  { count: `${purposeItems.length} purposes`, num: "09", title: "Purposes", desc: "What a deck is for — outcome, success criteria, and the narratives and tones that fit.", href: "/purposes" },
  { count: `${contentBlockItems.length} blocks`, num: "10", title: "Content blocks", desc: "Pre-composed slide sections — KPI dashboards, timelines, quotes.", href: "/blocks" },
  { count: `${imageTreatmentItems.length} treatments`, num: "11", title: "Image treatments", desc: "Placement, crop, overlay, mask, caption, and filter recipes.", href: "/image-treatments" },
  { count: `${backgroundItems.length} patterns`, num: "12", title: "Backgrounds", desc: "Solid, gradient, pattern, and image background styles.", href: "/backgrounds" },
  { count: `${headerFooterItems.length} patterns`, num: "13", title: "Headers & footers", desc: "Slide-number, date, logo, and classification patterns.", href: "/headers-footers" },
  { count: `${languageItems.length} records`, num: "14", title: "Languages", desc: "BCP-47 tags and default font-scheme hints for localized decks.", href: "/languages" },
  { count: `${socialPlatformItems.length} platforms`, num: "15", title: "Socials", desc: "Brand colors, handle prefixes, and URL patterns for speaker metadata.", href: "/socials" },
  { count: `${diagramItems.length} families`, num: "16", title: "Diagrams", desc: "Mermaid, DOT and PlantUML samples drawn by the shared engine in the deck's fonts and colors.", href: "/diagrams" },
  { count: `${totalIconCount.toLocaleString("en-US")} icons · ${iconSets.length} sets`, num: "17", title: "Icons", desc: "Search published icon names and tags, then copy the exact set:name reference.", href: "/icons" },
  { count: `${shapeReferenceItems.length} presets`, num: "18", title: "Shapes", desc: "PowerPoint preset outlines with engine-derived frame proportions and adjust values.", href: "/shapes" },
];

const coming = [
  { num: "19", title: "Transitions & motion", desc: "Per-slide transitions and element-level animation tokens." },
];

export function CatalogSection() {
  return (
    <section className="band" id="catalog" style={{ background: "#F8F8FC" }}>
      <div className="wrap">
        <SectionHead
          num="07"
          label="The full catalog"
          title={
            <>
              {referenceDimensions.length} dimensions. <em>One shared vocabulary</em>.
            </>
          }
          meta={
            <>
              Designers browse by sight; agents query by name. Explore the current
              catalog below. OPF catalog records come from OpenPresentation&apos;s
              open-source gallery.
            </>
          }
        />

        <div className="catalog">
          {cells.map((c) => (
            <a key={c.num} href={c.href} className="cat-cell">
              <div className="count">
                {c.count}
                <span className="bar" />
              </div>
              <div className="num">{c.num}</div>
              <h5>{c.title}</h5>
              <p>{c.desc}</p>
              <span className="open">→</span>
            </a>
          ))}
          {coming.map((c) => (
            <div
              key={c.num}
              className="cat-cell"
              style={{ background: "var(--ink-950)", color: "white" }}
            >
              <div className="count" style={{ color: "hsl(var(--accent))" }}>
                Coming
                <span
                  className="bar"
                  style={{ background: "rgba(110,78,255,0.3)" }}
                />
              </div>
              <div className="num" style={{ color: "white" }}>
                {c.num}
              </div>
              <h5 style={{ color: "white" }}>{c.title}</h5>
              <p style={{ color: "var(--ink-300)" }}>{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
