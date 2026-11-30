import { slideFont } from "@/lib/slide-scale";

export function Hero() {
  return (
    <section className="hero">
      <div className="wrap">
        <span className="eyebrow">
          <span className="num">01 / 14</span>
          <span className="eyebrow-rule" aria-hidden="true" />
          <span className="eyebrow-text">OPF catalog</span>
        </span>
        <h1 className="display">
          The design <em>dictionary</em> for presentations.
        </h1>
        <p className="lede">
          Explore the default themes, color schemes, font schemes, and layouts for Open
          Presentation Format. Preview a design, see how it works, and use it in
          your own presentation.
        </p>
        <div className="hero-cta">
          <a href="#themes" className="btn-pill">
            Browse the gallery
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.4}
              aria-hidden="true"
            >
              <path d="M5 12h14M13 5l7 7-7 7" />
            </svg>
          </a>
          <a href="#agents" className="secondary">
            Or query as an agent →
          </a>
        </div>

        <div className="hero-stage">
          <div className="col">
            <div className="slide-wrap">
              <div className="slide s-edit" style={{ aspectRatio: "16/10" }}>
                <div className="slide-tag">Theme · Luxury</div>
                <div className="pad">
                  <div>
                    <div className="eye">Annual Review · 2026</div>
                  </div>
                  <div>
                    <h6 style={{ fontSize: slideFont(42, 480) }}>
                      Quiet <em>conviction</em>
                      <br />
                      over loud claims.
                    </h6>
                    <div
                      style={{
                        marginTop: 14,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "end",
                        gap: 16,
                      }}
                    >
                      <div className="quote">
                        &quot;The design dictionary for presentations —
                        human-readable, machine-queryable.&quot;
                      </div>
                      <div className="sig">— Cover</div>
                    </div>
                  </div>
                </div>
                <div className="slide-num">01 / 24</div>
              </div>
              <div className="slide-meta">
                <span className="name">Editorial</span>
                <span className="dot">·</span>
                <span>Luxury palette · Fraunces / Inter · Hero layout</span>
              </div>
            </div>
          </div>

          <div className="col">
            <div className="slide-wrap">
              <div className="slide s-dark">
                <div className="slide-tag on-dark">Variant · Dark</div>
                <div className="glow" />
                <div className="pad">
                  <div className="badge">● Launch · Q3</div>
                  <div>
                    <h6 style={{ fontSize: slideFont(22, 340) }}>
                      Speed is <span className="grad-text">the only moat</span>{" "}
                      left.
                    </h6>
                    <div className="feat-grid" style={{ marginTop: 10 }}>
                      <div className="feat">
                        <div className="dot" />
                        <div className="h">2.4×</div>
                        <div className="l">faster export</div>
                      </div>
                      <div className="feat">
                        <div className="dot" style={{ background: "#A1DB30" }} />
                        <div className="h">38ms</div>
                        <div className="l">p99 render</div>
                      </div>
                      <div className="feat">
                        <div className="dot" style={{ background: "#0682FE" }} />
                        <div className="h">100%</div>
                        <div className="l">test coverage</div>
                      </div>
                    </div>
                  </div>
                  <div className="footer-row">
                    <span>Launch review</span>
                    <span>04 / 18</span>
                  </div>
                </div>
              </div>
              <div className="slide-meta">
                <span className="name">Boost</span>
                <span className="dot">·</span>
                <span>Dark · KPI feature</span>
              </div>
            </div>

            <div className="slide-wrap">
              <div className="slide s-minimal">
                <div className="slide-tag">Theme · Minimal</div>
                <div className="pad">
                  <div>
                    <div className="eyebrow-s">02 · Strategy</div>
                    <div className="rule" style={{ marginTop: 6 }} />
                  </div>
                  <div>
                    <h6 style={{ fontSize: slideFont(24, 340) }}>
                      Ship the
                      <br />
                      narrow wedge.
                    </h6>
                    <p
                      style={{
                        fontSize: 7,
                        lineHeight: 1.55,
                        color: "var(--minimal-accent)",
                        margin: "8px 0 0",
                        maxWidth: "75%",
                        fontFamily: "var(--font-body)",
                      }}
                    >
                      Pick the smallest deck that proves the thesis. Then iterate
                      against measured response.
                    </p>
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
                    <span>Cool Horizon · Aptos</span>
                    <span>02 / 12</span>
                  </div>
                </div>
              </div>
              <div className="slide-meta">
                <span className="name">Minimal</span>
                <span className="dot">·</span>
                <span>Cool Horizon · Two-column</span>
              </div>
            </div>
          </div>

          <div className="col">
            <div className="slide-wrap">
              <div className="slide s-bold">
                <div className="slide-tag">Theme · Bold</div>
                <div className="pad">
                  <div className="lead-num">01.</div>
                  <div>
                    <h6 style={{ fontSize: slideFont(32, 340) }}>
                      Make
                      <br />
                      them <em>notice.</em>
                    </h6>
                    <p className="sub">
                      A high-energy palette for turnaround stories, launches, and
                      rooms that need waking up.
                    </p>
                  </div>
                  <div className="footer-row">
                    <span>Burnt Orange · Impact</span>
                    <span className="arrow">→</span>
                  </div>
                </div>
              </div>
              <div className="slide-meta">
                <span className="name">Bold</span>
                <span className="dot">·</span>
                <span>Title hero</span>
              </div>
            </div>

            <div className="slide-wrap">
              <div className="slide s-classic">
                <div className="slide-tag">Theme · Classic</div>
                <div className="pad">
                  <div>
                    <div className="head-row">
                      <span className="num">§ 04</span>
                      <h6 style={{ fontSize: slideFont(18, 340) }}>
                        Revenue at <em>constant</em> currency.
                      </h6>
                    </div>
                    <div className="underline" />
                  </div>
                  <div className="chart">
                    <svg viewBox="0 0 200 60" preserveAspectRatio="none">
                      <polyline
                        points="0,50 25,46 50,42 75,38 100,32 125,28 150,20 175,14 200,8"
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
                      <span className="l">ARR Q4</span>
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
              <div className="slide-meta">
                <span className="name">Classic</span>
                <span className="dot">·</span>
                <span>Data viz · Tenorite</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
