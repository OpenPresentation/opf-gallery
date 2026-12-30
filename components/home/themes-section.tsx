import type { CSSProperties } from "react";
import { getColorBySlug, getFontSchemeBySlug, getThemePreview, themeItems } from "@/lib/reference-data";
import { previewFontStack } from "@/lib/preview-fonts";
import { SectionHead } from "./section-head";

// A light, a dark and a colorful one. The page of all themes shows the rest.
const FEATURED = ["studio", "night", "atelier"].map((id) => themeItems.find((theme) => theme.id === id)).filter((theme) => theme !== undefined);

export function ThemesSection() {
  return (
    <section className="band" id="themes">
      <div className="wrap">
        <SectionHead title="Themes" meta="See how each theme carries from the first slide to the last."
          href="/themes" action={`All ${themeItems.length} themes`} />
        <div className="themes-stack">
          {FEATURED.map(theme => {
            const colors = getColorBySlug(theme.colorScheme)!;
            const type = getFontSchemeBySlug(theme.fontScheme)!;
            const preview = getThemePreview(theme);
            const style = {
              "--paper": preview.background,
              "--ink": preview.text,
              "--title-face": previewFontStack(type.headingStack),
              "--title-weight": type.headingWeight,
              fontFamily: previewFontStack(type.bodyStack),
            } as CSSProperties;
            return (
              <div className="theme-row" key={theme.id}>
                <div className="meta">
                  <h3>{theme.name}</h3>
                  <p>{colors.name} · {type.name}<br />Background: {theme.background}</p>
                  <a href={`/themes/${theme.id}`} className="open">Explore {theme.name}</a>
                </div>
                <div className="slides" style={style} role="group" aria-label={`${theme.name} slides`} tabIndex={0}>
                  <div className={`slide s-${theme.id}`}>
                    <span>Exhibition notes</span>
                    <strong>Open<br />studios</strong>
                    <svg viewBox="0 0 100 100" aria-hidden="true">
                      <circle cx="50" cy="50" r="50" fill={colors.accent1} />
                      <path d="M0 50a50 50 0 0 1 100 0Z" fill={colors.accent4} />
                      <path d="M50 0a50 50 0 0 1 0 100Z" fill={colors.accent3} />
                    </svg>
                  </div>
                  <div className={`slide s-${theme.id}`}>
                    <span>Attendance</span>
                    <strong>1,240 visits</strong>
                    <div className="bars" aria-hidden="true">
                      {[24, 58, 49, 70, 92, 82, 100].map((height, i) => (
                        <i key={i} style={{ height: `${height}%`, background: i === 6 ? colors.accent4 : colors.accent1 }} />
                      ))}
                    </div>
                  </div>
                  <div className={`slide s-${theme.id}`}>
                    <span>Next season</span>
                    <strong>Make space<br />for new artists.</strong>
                    <small>Applications open in May</small>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
