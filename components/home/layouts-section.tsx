import layouts from "@/data/layouts.json";
import { LayoutPreview } from "@/lib/layout-previews";
import { SectionHead } from "./section-head";
import { getLayoutExamples } from "@/lib/layout-examples";

const featured = [
 ['cover','Cover','opening'], ['two-column','Two column','content'], ['image','Image','imagery'],
 ['metrics','Metrics','data'], ['chart','Chart','charts'], ['hero','Hero','marketing'],
 ['quote','Quote','narrative'], ['timeline','Timeline','narrative'], ['pillars','Pillars','content'],
 ['section','Section','structure'], ['image-beside','Image beside','imagery'], ['comparison','Comparison','content'],
];

export function LayoutsSection() {
  const previews = Object.fromEntries(getLayoutExamples().map(({id, preview}) => [id, preview]));
  return (
    <section className="band" id="layouts" style={{ background: "#F8F8FC" }}>
      <div className="wrap">
        <SectionHead
          num="05"
          label="Layouts"
          title={
            <>
              {layouts.items.length} named layouts. The <em>structural grammar</em> of a deck.
            </>
          }
          meta={
            <>
              Spatial templates with named regions, content flow, and alignment
              rules. Every layout is OPF-addressable by slug so agents can
              reference{" "}
              <code
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.92em",
                  background: "var(--surface)",
                  padding: "1px 6px",
                  borderRadius: 4,
                  border: "1px solid hsl(var(--border))",
                }}
              >
                "layout": "pillars"
              </code>{" "}
              and mean the same thing across tools. Filter by category, content
              type, or zone count.
            </>
          }
        />

        <div className="layouts-grid">
          {featured.map(([slug, name, category]) => (
            <a key={slug} className="layout-card" href={`/layouts/${slug}`}>
              <div className="diagram"><LayoutPreview slug={slug} preview={previews[slug]} /></div>
              <div className="meta"><span className="name">{name}</span><span className="category">{category}</span></div>
            </a>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "center", marginTop: 36 }}>
          <a className="pill" href="/layouts" style={{ padding: "8px 16px" }}>
            Browse all {layouts.items.length} layouts →
          </a>
        </div>
      </div>
    </section>
  );
}
