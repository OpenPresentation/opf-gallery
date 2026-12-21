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
  const previews = Object.fromEntries(getLayoutExamples().map(item => [item.id, item]));
  return (
    <section className="band" id="layouts">
      <div className="wrap">
        <SectionHead title="Layouts" meta="Skip the blank slide. Find a place for your numbers, images or ideas."
          href="/layouts" action={`All ${layouts.items.length} layouts`} />

        <label className="layout-switch">
          <input type="checkbox" /> Show wireframes
        </label>
        <div className="layouts-grid">
          {featured.map(([slug, name, category]) => (
            <a key={slug} className="layout-card" href={`/layouts/${slug}`}>
              <div className="diagram">
                <LayoutPreview slug={slug} preview={previews[slug]?.preview} />
                {previews[slug]?.regions?.map(region => (
                  <span key={region.name} aria-hidden="true" className="region" style={{
                    left: `${region.x}%`, top: `${region.y}%`,
                    width: `${region.width}%`, height: `${region.height}%`,
                  }} />
                ))}
              </div>
              <div className="meta"><span className="name">{name}</span><span className="category">{category}</span></div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
