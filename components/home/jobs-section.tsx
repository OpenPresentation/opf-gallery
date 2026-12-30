import { buildEditorUrl } from "@/lib/opf-links";
import { SectionHead } from "./section-head";

// The jobs people bring to a stock or template site, each answered by a page that exists.
const jobs: [string, string, string][] = [
  ["A map of my sales regions", "Color the areas and show the names.", "/maps#opf-maps/sales-regions"],
  ["A customer’s logo", "In full color or one color.", "/logos"],
  ["A timeline or roadmap", "Replace the milestones with yours.", buildEditorUrl("layouts", "timeline")],
  ["A chart for my numbers", "A trend, a comparison or a breakdown.", "/charts"],
  ["A process or org chart", "Drawn in your deck’s colors.", "/diagrams"],
  ["An outline for a pitch", "What to say first, prove and ask for.", "/narratives"],
  ["A look for the whole deck", "Colors, fonts and layouts that match.", "/themes"],
  ["A background for a title", "For light and dark slides.", "/backgrounds"],
];

export function JobsSection() {
  return (
    <section className="band" id="jobs">
      <div className="wrap">
        <SectionHead title="What do you need?" meta="Start from the slide you have to make." />
        <div className="catalog jobs">
          {jobs.map(([title, desc, href]) => (
            <a key={title} href={href} className="cat-cell">
              <strong>{title}</strong>
              <p>{desc}</p>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
