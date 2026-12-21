import schemes from "@/data/color-schemes.json";
import { SectionHead } from "./section-head";

export const palettes = ["luxury", "cool-horizon", "vibes", "burnt-orange", "forest-green", "deep-purple"].map(id => {
  const item = schemes.items.find(scheme => scheme.id === id)!;
  return {
    id, name: item.name, paper: item.light2, ink: item.dark2,
    colors: [item.accent1, item.accent2, item.accent3, item.accent4, item.accent5, item.accent6],
  };
});

export function ColorSchemesSection() {
  return (
    <section className="band" id="colors">
      <div className="wrap">
        <SectionHead title="Color schemes" meta="Which bar catches your eye? Compare six palettes."
          href="/colors" action={`All ${schemes.items.length} palettes`} />
        <div className="palette-grid">
          {palettes.map(({id, name, paper, ink, colors}) => (
            <a key={id} href={`/colors/${id}`} className="palette-card">
              <div className="chart-proof" aria-hidden="true" style={{background: paper, color: ink}}>
                <strong>Studio visits</strong>
                <div>
                  {[38, 62, 46, 85, 67, 100].map((height, i) => (
                    <i key={i} style={{ height: `${height}%`, background: colors[i] }} />
                  ))}
                </div>
              </div>
              <div className="palette-caption">
                {name}
                <span aria-hidden="true">{colors.map((color, i) => <i key={i} style={{ background: color }} />)}</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
