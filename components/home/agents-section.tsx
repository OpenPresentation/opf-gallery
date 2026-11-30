import { galleryBrand as site } from "@/lib/gallery-site.mjs";
import { SectionHead } from "./section-head";

export function AgentsSection() {
  return (
    <section className="band agents" id="agents">
      <div className="wrap">
        <SectionHead
          num="08"
          label="For AI agents"
          labelOnDark
          title={
            <>
              The catalog, <em>queryable.</em>
            </>
          }
          meta={
            <>
              Humans browse by sight. Agents query by name. Every dimension is a
              stable OPF id — addressable from{" "}
              <code
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.92em",
                  background: "var(--ink-900)",
                  padding: "1px 6px",
                  borderRadius: 4,
                  border: "1px solid var(--ink-800)",
                  color: "#B2A2FF",
                }}
              >
                llms.txt
              </code>
              , JSON endpoints, and JSON-LD structured data on every item page.
            </>
          }
        />

        <div className="grid">
          <div className="cell">
            <span className="path">/llms.txt</span>
            <h4>Discovery index</h4>
            <p>
              Machine-readable index listing every dimension and endpoint. Agents
              discover the gallery without human curation.
            </p>
          </div>
          <div className="cell">
            <span className="path">
              /api/<i>dimension</i>.json
            </span>
            <h4>Structured JSON</h4>
            <p>
              One endpoint per gallery dimension, with stable schemas and the
              current OpenPresentation gallery records.
            </p>
          </div>
          <div className="cell">
            <span className="path">jsonld @context</span>
            <h4>Per-item structured data</h4>
            <p>
              Schema.org JSON-LD on every item page so crawlers and LLMs can read
              what&apos;s on screen without parsing it.
            </p>
          </div>
        </div>

        <div className="codeblock">
          <span className="c">
            # A typical agent flow: pick by name
          </span>
          {"\n"}
          <span className="k">curl</span> {site.origin}/api/themes.json
          {"\n"}
          <span className="k">curl</span>{" "}
          {site.origin}/api/color-schemes.json
          {"\n"}
          <span className="k">curl</span> {site.origin}/api/narratives.json
          {"\n\n"}
          <span className="c">
            # …then reference the ids in an OPF document and export it locally
          </span>
          {"\n"}
          <span className="k">opf</span> convert{" "}
          <span className="s">deck.opf.json deck.pptx</span>
          {"\n"}
          <span className="c"># → deck.pptx (also PDF, PNG or SVG)</span>
        </div>
      </div>
    </section>
  );
}
