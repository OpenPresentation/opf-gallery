import { catalogLinks } from "@/src/page-parts/docs";
import { SectionHead } from "./section-head";

export function CatalogSection() {
  return (
    <section className="band" id="catalog">
      <div className="wrap">
        <SectionHead title="Full catalog" meta={`Explore all ${catalogLinks.length} categories.`} />
        <div className="catalog">
          {catalogLinks.map(c => (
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
