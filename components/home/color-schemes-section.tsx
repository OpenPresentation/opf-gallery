import { colorPalettes } from "@/lib/reference-data";
import { SectionHead } from "./section-head";

type Scheme = {
  id: string;
  name: string;
  summary: string;
  a1: string;
  a2: string;
  a3: string;
  a4: string;
  a5: string;
  a6: string;
  d2: string;
  l2: string;
  industries: string[];
  head: string;
  foot: string;
  stat: string;
};

const schemes: Scheme[] = [
  { id: "cool-horizon", name: "Cool Horizon", summary: "Cool blue-green palette tuned for professional business decks.", a1: "#2874A6", a2: "#1B4F72", a3: "#5499C7", a4: "#7BDBB2", a5: "#3AC67A", a6: "#24A89E", d2: "#011842", l2: "#F0F0F0", industries: ["finance", "consulting", "B2B"], head: "Strategy 2026", foot: "Q3 business review · 06 / 18", stat: "$184M" },
  { id: "corporate-blue", name: "Corporate Blue", summary: "Classic corporate blue with strong contrast — conservative business cues.", a1: "#015DFE", a2: "#0100A6", a3: "#02ACFF", a4: "#94A1B2", a5: "#E3ECF3", a6: "#5A82FC", d2: "#011842", l2: "#F3F7FF", industries: ["banking", "insurance", "enterprise"], head: "Annual report", foot: "FY26 · Board · 01 / 24", stat: "+38%" },
  { id: "steel-blue", name: "Steel Blue", summary: "Steel-blue palette for credible, data-forward presentations.", a1: "#4A66AC", a2: "#629DD1", a3: "#297FD5", a4: "#7F8FA9", a5: "#5AA2AE", a6: "#9D90A0", d2: "#182238", l2: "#EAEDF6", industries: ["healthcare", "insurance", "research"], head: "Operating review", foot: "Operations · 03 / 16", stat: "12.4×" },
  { id: "deep-purple", name: "Deep Purple", summary: "Purple-led palette for innovation and premium positioning.", a1: "#6A1B9A", a2: "#7B1FA2", a3: "#8E24AA", a4: "#9C27B0", a5: "#AB47BC", a6: "#4A148C", d2: "#2B0B3E", l2: "#F8F2FC", industries: ["AI", "SaaS", "design"], head: "The intelligent layer", foot: "AI roadmap · 04 / 18", stat: "$2.1B" },
  { id: "boost", name: "Boost", summary: "High-energy digital accents for demos and launch moments.", a1: "#FD3223", a2: "#0308DB", a3: "#4F4955", a4: "#A1DB30", a5: "#0682FE", a6: "#FC03BE", d2: "#2C2C2C", l2: "#EFEFEF", industries: ["technology", "SaaS", "AI"], head: "Engine v2", foot: "Launch · 01 / 18", stat: "94%" },
  { id: "bold-red", name: "Bold Red", summary: "Confident red and teal accents for urgent, high-salience stories.", a1: "#A41410", a2: "#2693A1", a3: "#EFA517", a4: "#E86D1F", a5: "#324472", a6: "#EFECCA", d2: "#232323", l2: "#DCDCDC", industries: ["marketing", "sales", "retail"], head: "The turnaround", foot: "Plan · 04 / 14", stat: "$74M" },
  { id: "burnt-orange", name: "Burnt Orange", summary: "Warm orange and red accents for energetic commercial decks.", a1: "#F77F00", a2: "#D62828", a3: "#003049", a4: "#FCBF49", a5: "#EAE2B7", a6: "#BFBFBF", d2: "#341B00", l2: "#FFFBF7", industries: ["sales", "consumer", "education"], head: "Sales kickoff", foot: "Vegas · 01 / 20", stat: "$184M" },
  { id: "golden-yellow", name: "Golden Yellow", summary: "Bright yellow and teal accents for optimistic, high-visibility decks.", a1: "#FCC82B", a2: "#44ADAD", a3: "#3E506B", a4: "#E23A59", a5: "#0F5E8C", a6: "#EFECCA", d2: "#3D2E02", l2: "#FEFCF0", industries: ["education", "media", "events"], head: "A bigger room", foot: "Brand · 02 / 16", stat: "+38%" },
  { id: "forest-green", name: "Forest Green", summary: "Organic green palette for growth, health, and sustainability stories.", a1: "#4A7C59", a2: "#68B0AB", a3: "#8FC0A9", a4: "#C8D5B9", a5: "#FAF3DD", a6: "#BFBFBF", d2: "#263F2E", l2: "#EEF5F0", industries: ["sustainability", "healthcare", "wellness"], head: "Impact report", foot: "ESG · 01 / 20", stat: "12.4×" },
  { id: "pastel-red", name: "Pastel Red", summary: "Soft red and blue accents for approachable consumer stories.", a1: "#FE938C", a2: "#E6B89C", a3: "#EAD2AC", a4: "#9CAFB7", a5: "#4281A4", a6: "#BFBFBF", d2: "#0C6268", l2: "#FFEFEE", industries: ["consumer", "hospitality", "HR"], head: "Customer love", foot: "Community · 03 / 12", stat: "$2.1B" },
  { id: "luxury", name: "Luxury", summary: "Muted metallic and deep tones for premium, high-stakes decks.", a1: "#997929", a2: "#C15937", a3: "#951233", a4: "#1D483F", a5: "#4B6977", a6: "#639391", d2: "#2C2C2C", l2: "#EFEFEF", industries: ["luxury", "private equity", "hospitality"], head: "Hartwell Capital", foot: "Investor letter · 01 / 18", stat: "94%" },
  { id: "vibes", name: "Vibes", summary: "Expressive purple, green, and orange accents for creative decks.", a1: "#4A1BE4", a2: "#B8E109", a3: "#95928C", a4: "#E48A1B", a5: "#9E1BE4", a6: "#1BE4A1", d2: "#2C2C2C", l2: "#EFEFEF", industries: ["advertising", "media", "design"], head: "Campaign concepts", foot: "Creative · 02 / 14", stat: "$74M" },
  { id: "slate-gray", name: "Slate Gray", summary: "Neutral gray palette for understated executive communication.", a1: "#424242", a2: "#212121", a3: "#616161", a4: "#757575", a5: "#9E9E9E", a6: "#212121", d2: "#1B1B1B", l2: "#F8F8F8", industries: ["consulting", "legal", "executive"], head: "Executive briefing", foot: "Strategy · 01 / 22", stat: "$184M" },
  { id: "black-and-white", name: "Black & White", summary: "Strict monochrome contrast for formal, document-style decks.", a1: "#212121", a2: "#424242", a3: "#616161", a4: "#9E9E9E", a5: "#000", a6: "#000", d2: "#000", l2: "#fff", industries: ["legal", "finance", "government"], head: "Statement of work", foot: "Legal · 01 / 12", stat: "+38%" },
];

export function ColorSchemesSection() {
  return (
    <section className="band" id="colors" style={{ background: "#F8F8FC" }}>
      <div className="wrap">
        <SectionHead
          num="03"
          label="Color schemes"
          title={
            <>
              14 palettes, each <em>built to argue</em> a different point.
            </>
          }
          meta={
            <>
              Every scheme ships six accents, two lights, two darks, and
              hyperlink + visited tokens — addressable by OPF name. Mood,
              industry fit, and WCAG contrast are part of the metadata so AI
              agents pick well too. <strong>All {colorPalettes.length} schemes</strong> currently
              score AAA on default ink-on-surface.
            </>
          }
        />

        <div className="palette-grid">
          {schemes.map((s) => (
            <a key={s.id} href={`/colors/${s.id}`} className="palette-card">
              <div
                className="preview slide s-scheme"
                style={
                  {
                    "--ssch-bg": s.l2,
                    "--ssch-text": s.d2,
                    "--ssch-a1": s.a1,
                    "--ssch-a2": s.a2,
                    "--ssch-a3": s.a3,
                    "--ssch-a4": s.a4,
                    "--ssch-mut": s.a4,
                    borderRadius: 0,
                    border: 0,
                    boxShadow: "none",
                  } as React.CSSProperties
                }
              >
                <div className="pad">
                  <div className="head">
                    <span className="eye">{s.id.replace(/-/g, " ")}</span>
                    <div className="swatches">
                      <i style={{ background: s.a1 }} />
                      <i style={{ background: s.a2 }} />
                      <i style={{ background: s.a3 }} />
                      <i style={{ background: s.a4 }} />
                    </div>
                  </div>
                  <h6>{s.head}</h6>
                  <div className="bars">
                    {["55%", "80%", "45%", "95%", "65%"].map((h, i) => (
                      <b key={i} style={{ height: h }} />
                    ))}
                  </div>
                  <div className="footer-row">
                    <span className="v">{s.stat}</span>
                    <span className="l">{s.foot}</span>
                  </div>
                </div>
              </div>
              <div className="meta">
                <div className="top">
                  <span className="name">{s.name}</span>
                  <span className="id">color-scheme/{s.id}</span>
                </div>
                <p className="summary">{s.summary}</p>
                <div className="row">
                  <span className="sw" style={{ background: s.a1 }} />
                  <span className="sw" style={{ background: s.a2 }} />
                  <span className="sw" style={{ background: s.a3 }} />
                  <span className="sw" style={{ background: s.a4 }} />
                  <span className="sw" style={{ background: s.a5 }} />
                  <span className="sw" style={{ background: s.a6 }} />
                </div>
                <div className="industries">
                  {s.industries.map((i) => (
                    <span key={i}>{i}</span>
                  ))}
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
