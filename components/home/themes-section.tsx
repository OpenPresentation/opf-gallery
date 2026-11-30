import { getThemeBySlug } from "@/lib/reference-data";
import { SectionHead } from "./section-head";
import { slideFont } from "@/lib/slide-scale";

export function ThemesSection() {
  const minimal = getThemeBySlug("minimal")!;
  return (
    <section className="band" id="themes">
      <div className="wrap">
        <SectionHead
          num="02"
          label="Themes"
          title={
            <>
              Three <em>opinions</em> on how a deck should feel.
            </>
          }
          meta={
            <>
              A theme is a complete design system — color + type + background +
              default layout. Pick the one whose mood matches the room. Override
              the rest only when the exception carries meaning.{" "}
              <strong>3 composed references</strong> live today, each linked to
              its constituent palette, font scheme, and layout, and each with
              light and dark variants.
            </>
          }
        />

        <div className="themes-stack">
          {/* MINIMAL */}
          <div className="theme-row">
            <div className="meta">
              <h3>Minimal</h3>
              <div className="id">theme/minimal</div>
              <p className="mood">&quot;Clean, professional, versatile.&quot;</p>
              <div className="pills">
                <span className="pill">
                  <span className="swatch" style={{ background: "var(--minimal-accent)" }} />
                  Cool Horizon
                </span>
                <span className="pill">Aptos</span>
                <span className="pill">Background: {minimal.background}</span>
              </div>
              <div className="best-for">
                <span className="label">Best for</span>
                Strategy and planning decks · Product overviews · Internal team
                comms · Technical reviews.
              </div>
              <a href="/themes/minimal" className="open">
                Open theme
              </a>
            </div>
            <div className="slides">
              <div className="slide s-minimal">
                <div className="pad">
                  <div>
                    <div className="eyebrow-s">01 · Cover</div>
                    <div className="rule" style={{ marginTop: 6 }} />
                  </div>
                  <div>
                    <h6 style={{ fontSize: slideFont(26, 295) }}>
                      Quarterly
                      <br />
                      strategy review.
                    </h6>
                    <p
                      style={{
                        fontSize: 7,
                        lineHeight: 1.5,
                        color: "var(--minimal-accent)",
                        margin: "8px 0 0",
                        fontFamily: "var(--font-body)",
                      }}
                    >
                      Q3 2026 · Internal · v2.1
                    </p>
                  </div>
                  <div className="tag-row">
                    <span>Strategy</span>
                    <span>FY26</span>
                  </div>
                </div>
              </div>
              <div className="slide s-minimal">
                <div className="pad">
                  <div>
                    <div className="eyebrow-s">04 · Where we win</div>
                    <div className="rule" style={{ marginTop: 6 }} />
                  </div>
                  <div className="twocol">
                    <div className="col">
                      <div className="h">Today</div>
                      <div className="l">
                        Manual workflows · Best-in-class but siloed · <b>3 teams</b>{" "}
                        heavy users
                      </div>
                    </div>
                    <div className="col">
                      <div className="h">In 90 days</div>
                      <div className="l">
                        Single source of truth · API-first · <b>12 teams</b>{" "}
                        reachable
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 6,
                      color: "var(--minimal-muted)",
                      fontFamily: "var(--font-body)",
                    }}
                  >
                    <span>Two-column</span>
                    <span>04 / 12</span>
                  </div>
                </div>
              </div>
              <div className="slide s-minimal">
                <div className="pad">
                  <div>
                    <div className="eyebrow-s">08 · Trajectory</div>
                    <div className="rule" style={{ marginTop: 6 }} />
                  </div>
                  <div>
                    <div style={{ display: "flex", gap: 14 }}>
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontSize: slideFont(18, 295),
                            fontWeight: 500,
                            color: "var(--minimal-text)",
                            letterSpacing: "-0.02em",
                            lineHeight: 1,
                            fontFamily: "var(--font-body)",
                          }}
                        >
                          $24M
                        </div>
                        <div
                          style={{
                            fontSize: 6,
                            color: "var(--minimal-muted)",
                            marginTop: 2,
                            fontFamily: "var(--font-body)",
                            letterSpacing: "0.12em",
                            textTransform: "uppercase",
                          }}
                        >
                          Q1 plan
                        </div>
                      </div>
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontSize: slideFont(18, 295),
                            fontWeight: 500,
                            color: "var(--minimal-accent)",
                            letterSpacing: "-0.02em",
                            lineHeight: 1,
                            fontFamily: "var(--font-body)",
                          }}
                        >
                          $31M
                        </div>
                        <div
                          style={{
                            fontSize: 6,
                            color: "var(--minimal-muted)",
                            marginTop: 2,
                            fontFamily: "var(--font-body)",
                            letterSpacing: "0.12em",
                            textTransform: "uppercase",
                          }}
                        >
                          +29% YoY
                        </div>
                      </div>
                    </div>
                    <div
                      style={{
                        height: 28,
                        marginTop: 8,
                        position: "relative",
                        borderBottom: "1px solid rgba(40,116,166,0.25)",
                      }}
                    >
                      <svg
                        viewBox="0 0 200 50"
                        preserveAspectRatio="none"
                        style={{ width: "100%", height: "100%" }}
                      >
                        <polyline
                          points="0,42 30,38 60,30 90,28 120,18 150,16 180,10 200,6"
                          fill="none"
                          stroke="var(--minimal-accent)"
                          strokeWidth={1.5}
                        />
                      </svg>
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 6,
                      color: "var(--minimal-muted)",
                      fontFamily: "var(--font-body)",
                    }}
                  >
                    <span>Data viz</span>
                    <span>08 / 12</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CLASSIC */}
          <div className="theme-row">
            <div className="meta">
              <h3>Classic</h3>
              <div className="id">theme/classic</div>
              <p className="mood">&quot;Timeless, trustworthy, light.&quot;</p>
              <div className="pills">
                <span className="pill">
                  <span className="swatch" style={{ background: "#011842" }} />
                  Cool Horizon
                </span>
                <span className="pill">Tenorite</span>
                <span className="pill">Off-white</span>
              </div>
              <div className="best-for">
                <span className="label">Best for</span>
                Executive briefings · Financial reports · Investor updates ·
                Compliance materials · Formal leave-behinds.
              </div>
              <a href="/themes/classic" className="open">
                Open theme
              </a>
            </div>
            <div className="slides">
              <div className="slide s-classic">
                <div className="pad">
                  <div>
                    <div
                      style={{
                        fontFamily: "var(--font-body)",
                        fontSize: 6,
                        letterSpacing: "0.18em",
                        textTransform: "uppercase",
                        color: "#C19A4B",
                        fontWeight: 600,
                      }}
                    >
                      Hartwell Capital · Investor Letter
                    </div>
                  </div>
                  <div>
                    <h6 style={{ fontSize: slideFont(26, 295), fontWeight: 300 }}>
                      Patience is a
                      <br />
                      <em>position.</em>
                    </h6>
                    <div className="underline" style={{ marginTop: 8 }} />
                  </div>
                  <div className="footer-row">
                    <span>Spring 2026</span>
                    <span>01 / 18</span>
                  </div>
                </div>
              </div>
              <div className="slide s-classic">
                <div className="pad">
                  <div className="head-row">
                    <span className="num">§ 03</span>
                    <h6 style={{ fontSize: slideFont(14, 295) }}>
                      Revenue at <em>constant</em> currency.
                    </h6>
                  </div>
                  <div className="chart" style={{ height: 48 }}>
                    <svg viewBox="0 0 200 60" preserveAspectRatio="none">
                      <polyline
                        points="0,52 25,48 50,44 75,38 100,30 125,26 150,18 175,12 200,6"
                        fill="none"
                        stroke="#011842"
                        strokeWidth={1.2}
                      />
                      <polyline
                        points="0,55 25,52 50,48 75,46 100,42 125,40 150,36 175,32 200,28"
                        fill="none"
                        stroke="#C19A4B"
                        strokeWidth={1}
                        strokeDasharray="2 2"
                      />
                    </svg>
                  </div>
                  <div className="footer-row">
                    <div className="stat">
                      <span className="v">$184M</span>
                      <span className="l">ARR</span>
                    </div>
                    <div className="stat">
                      <span className="v">+38%</span>
                      <span className="l">YoY</span>
                    </div>
                    <div className="stat">
                      <span className="v">93%</span>
                      <span className="l">NRR</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="slide s-classic">
                <div className="pad">
                  <div className="head-row">
                    <span className="num">§ 11</span>
                    <h6 style={{ fontSize: slideFont(14, 295) }}>
                      A point of <em>view</em>.
                    </h6>
                  </div>
                  <div
                    style={{
                      fontFamily: "var(--font-editorial),serif",
                      fontStyle: "italic",
                      fontSize: slideFont(11, 295),
                      lineHeight: 1.45,
                      color: "#011842",
                      fontWeight: 300,
                    }}
                  >
                    &quot;The companies that last build for the next decade, not
                    the next quarter. We invest with that grain.&quot;
                  </div>
                  <div className="footer-row">
                    <span>— Letter from the partners</span>
                    <span>11 / 18</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* BOLD */}
          <div className="theme-row">
            <div className="meta">
              <h3>Bold</h3>
              <div className="id">theme/bold</div>
              <p className="mood">
                &quot;Energetic, warm, attention-grabbing.&quot;
              </p>
              <div className="pills">
                <span className="pill">
                  <span className="swatch" style={{ background: "#F77F00" }} />
                  Burnt Orange
                </span>
                <span className="pill">Impact</span>
                <span className="pill">Warm surface</span>
              </div>
              <div className="best-for">
                <span className="label">Best for</span>
                Sales narratives · Brand strategy · Launch events · Creative
                pitches · Motivational decks.
              </div>
              <a href="/themes/bold" className="open">
                Open theme
              </a>
            </div>
            <div className="slides">
              <div className="slide s-bold">
                <div className="pad">
                  <div className="lead-num">2026.</div>
                  <div>
                    <h6 style={{ fontSize: slideFont(30, 295) }}>
                      Sell the
                      <br />
                      <em>future,</em> not
                      <br />
                      the spec.
                    </h6>
                  </div>
                  <div className="footer-row">
                    <span>Sales kickoff · Vegas</span>
                    <span className="arrow">01 / 20</span>
                  </div>
                </div>
              </div>
              <div className="slide s-bold">
                <div className="pad">
                  <div className="lead-num">04.</div>
                  <div>
                    <h6 style={{ fontSize: slideFont(14, 295) }}>
                      The pipe
                      <br />
                      is <em>full.</em>
                    </h6>
                    <p className="sub" style={{ marginTop: 4 }}>
                      $74M qualified · 312 accounts · 92 in late stage. Time to
                      convert.
                    </p>
                  </div>
                  <div className="bar-row">
                    <span style={{ height: "20%" }} />
                    <span style={{ height: "35%" }} />
                    <span style={{ height: "48%" }} />
                    <span style={{ height: "62%" }} />
                    <span style={{ height: "78%", background: "#D62828" }} />
                    <span style={{ height: "95%", background: "#D62828" }} />
                  </div>
                </div>
              </div>
              <div className="slide s-bold">
                <div className="pad">
                  <div className="lead-num">12.</div>
                  <div>
                    <h6 style={{ fontSize: slideFont(22, 295) }}>
                      Go <em>get</em>
                      <br />
                      them.
                    </h6>
                    <p className="sub" style={{ marginTop: 6 }}>
                      Two weeks. Top 50 accounts. Personal outreach. Report
                      Friday.
                    </p>
                  </div>
                  <div className="footer-row">
                    <span>Burnt Orange · Impact</span>
                    <span className="arrow">12 / 20</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
