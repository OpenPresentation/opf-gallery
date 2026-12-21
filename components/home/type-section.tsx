import { fontSchemes, getFontSchemeBySlug } from "@/lib/reference-data";
import { getSchemeFontSummaries } from "@/lib/font-replacements";
import { previewsUsePhrase } from "@/lib/font-replacements-meta";
import { previewFontStack } from "@/lib/preview-fonts";
import { SectionHead } from "./section-head";

const specimens = ["aptos", "tenorite", "seaford", "impact", "calibri", "consolas"].map(id => {
  const scheme = getFontSchemeBySlug(id);
  if (!scheme) throw new Error(`Missing homepage font scheme: ${id}`);
  return { id, scheme, roles: getSchemeFontSummaries(scheme) };
});

export function TypeSection() {
  return (
    <section className="band" id="type">
      <div className="wrap">
        <SectionHead title="Font schemes" meta="Compare heading and body styles. When a typeface is unavailable, the sample uses its bundled replacement."
          href="/font-schemes" action={`All ${fontSchemes.length} font schemes`} />
        <div className="type-grid">
          {specimens.map(({ id, scheme, roles }) => (
            <div className="type-card" key={id} data-font-scheme={id}>
              <div className="head">
                <a className="name" href={`/font-schemes/${id}`}>{scheme.name}</a>
                <span className="typetag">{scheme.typeLabel}</span>
              </div>
              <div className="specimen">
                <p className="h" data-font-role="heading" style={{ fontFamily: previewFontStack(scheme.headingStack), fontWeight: scheme.headingWeight }}>{scheme.heading}</p>
                <p className="b" data-font-role="body" style={{ fontFamily: previewFontStack(scheme.bodyStack), fontWeight: scheme.bodyWeight }}>{scheme.sampleText}</p>
                <small>Heading: {previewsUsePhrase(roles[0])}. Body: {previewsUsePhrase(roles[1])}.</small>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
