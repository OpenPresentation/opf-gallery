import { fontSchemes, legacyFontSchemes, getFontSchemeBySlug } from "@/lib/reference-data";
import { getSchemeFontSummaries } from "@/lib/font-replacements";
import { previewsUsePhrase } from "@/lib/font-replacements-meta";
import { previewFontStack } from "@/lib/preview-fonts";
import { SectionHead } from "./section-head";

const specimens = ["aptos", "tenorite", "seaford", "impact", "calibri", "consolas"].map(id => {
  const scheme = getFontSchemeBySlug(id);
  if (!scheme) throw new Error(`Missing homepage font scheme: ${id}`);
  return { id, scheme, roles: getSchemeFontSummaries(scheme) };
});

function Score({ on }: { on: number }) {
  return <div className="score-bar">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < on ? "on" : undefined} />)}</div>;
}

export function TypeSection() {
  return (
    <section className="band" id="type">
      <div className="wrap">
        <SectionHead num="04" label="Font schemes"
          title={<>{fontSchemes.length} type pairings, <em>specimen-first</em>.</>}
          meta={<>A font scheme names a heading and body combination. These specimens use the named fonts when installed, otherwise their bundled open replacements. Browse the full <strong>{fontSchemes.length} catalog schemes</strong> and {legacyFontSchemes.length} legacy pairings.</>}
        />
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
                <p className="b">{scheme.description}</p>
                <p className="b" style={{ fontSize: 11, marginTop: 12 }}>
                  Heading: {previewsUsePhrase(roles[0])}. Body: {previewsUsePhrase(roles[1])}.
                </p>
              </div>
              <div className="meta-row">
                <div className="left"><span>{scheme.languageLabel}</span><span>Heading {scheme.headingWeight} / Body {scheme.bodyWeight}</span></div>
                <div className="score"><Score on={Math.round(scheme.readabilityScore / 2)} /><span>{scheme.readabilityScore}</span></div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 36 }}>
          <a className="pill" href="/font-schemes" style={{ padding: "8px 16px" }}>Browse all {fontSchemes.length} font schemes →</a>
        </div>
      </div>
    </section>
  );
}
