import { SectionHead } from "./section-head";

type Beat = { step: string; label: string; desc: string };
type Narrative = {
  title: string;
  id: string;
  blurb: string;
  stats: React.ReactNode;
  beats: Beat[];
};

const narratives: Narrative[] = [
  {
    title: "Problem · Solution",
    id: "narrative/problem-solution",
    blurb:
      "Classic persuasion structure. Start with a compelling problem, then present your solution as the answer.",
    stats: (
      <>
        <span>
          <b>6–12</b> slides
        </span>
        <span>
          <b>5–30</b> min
        </span>
        <span>4 layouts</span>
      </>
    ),
    beats: [
      { step: "01", label: "Hook", desc: "Open with a striking statistic, story, or question." },
      { step: "02", label: "Problem", desc: "Name the audience problem in concrete terms." },
      { step: "03", label: "Why it matters", desc: "Quantify the cost of leaving it unsolved." },
      { step: "04", label: "Solution", desc: "Reveal the answer and connect to pain." },
      { step: "05", label: "Proof", desc: "Show results, demos, or testimonials." },
      { step: "06", label: "Next step", desc: "A direct CTA the audience can act on." },
    ],
  },
  {
    title: "Investor pitch",
    id: "narrative/investor-pitch",
    blurb: "The canonical Seed → Series A arc. Market, team, traction, ask.",
    stats: (
      <>
        <span>
          <b>10–14</b> slides
        </span>
        <span>
          <b>15</b> min
        </span>
        <span>7 layouts</span>
      </>
    ),
    beats: [
      { step: "01", label: "Title", desc: "Company, tagline, raise." },
      { step: "02", label: "Problem", desc: "Who hurts and how much." },
      { step: "03", label: "Solution", desc: "Why now, why this shape." },
      { step: "04", label: "Market", desc: "TAM / SAM / SOM." },
      { step: "05", label: "Traction", desc: "Numbers that earn the room." },
      { step: "06", label: "Team", desc: "Why this team can ship it." },
      { step: "07", label: "Ask", desc: "Raise size, runway, milestones." },
    ],
  },
  {
    title: "Board update",
    id: "narrative/board-update",
    blurb: "Quarterly reporting arc. State of business, asks of the room.",
    stats: (
      <>
        <span>
          <b>8–12</b> slides
        </span>
        <span>
          <b>30</b> min
        </span>
        <span>5 layouts</span>
      </>
    ),
    beats: [
      { step: "01", label: "Snapshot", desc: "Three numbers that frame the quarter." },
      { step: "02", label: "Wins", desc: "Plan vs. actual on the headline metrics." },
      { step: "03", label: "Misses", desc: "What slipped, what we learned." },
      { step: "04", label: "Pipeline", desc: "Forward-looking commercial picture." },
      { step: "05", label: "Risks", desc: "What could derail the plan." },
      { step: "06", label: "Asks", desc: "Decisions and intros we need." },
    ],
  },
];

export function NarrativesSection() {
  return (
    <section className="band" id="narratives">
      <div className="wrap">
        <SectionHead
          num="06"
          label="Narratives"
          title={
            <>
              Ten story shapes. <em>Pick the arc</em>, fill the beats.
            </>
          }
          meta={
            <>
              A narrative is an ordered sequence of slide-level intents — hook,
              problem, stakes, solution, proof, ask. Each beat declares its own
              layout hint and content type. The result: an AI agent can compose
              a real deck from a single named arc.
            </>
          }
        />

        <div className="narratives">
          {narratives.map((n) => (
            <div className="narrative" key={n.id}>
              <div className="meta">
                <h4>{n.title}</h4>
                <div className="id">{n.id}</div>
                <p>{n.blurb}</p>
                <div className="stats">{n.stats}</div>
              </div>
              <div className="beats">
                {n.beats.map((b) => (
                  <div className="beat" key={b.step}>
                    <div className="step">{b.step}</div>
                    <div className="label">{b.label}</div>
                    <div className="desc">{b.desc}</div>
                    <div className="ico" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "center", marginTop: 36 }}>
          <a className="pill" href="/narratives" style={{ padding: "8px 16px" }}>
            All 10 narrative arcs →
          </a>
        </div>
      </div>
    </section>
  );
}
