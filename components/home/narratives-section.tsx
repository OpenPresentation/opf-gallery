import narratives from "@/data/narratives.json";
import { SectionHead } from "./section-head";

const stories = [
  ["problem-solution", "Problem and solution"],
  ["pitch-deck", "Startup pitch"],
  ["board-meeting", "Board meeting"],
];

export function NarrativesSection() {
  return (
    <section className="band" id="narratives">
      <div className="wrap">
        <SectionHead title="Narratives" meta="Plan what to say first, what to prove and what to ask for."
          href="/narratives" action={`All ${narratives.items.length} narratives`} />
        {stories.map(([id, title], i) => {
          const story = narratives.items.find(item => item.id === id)!;
          return (
            <details className="story" key={id} open={i === 0}>
              <summary>{title} <span>{story.beats.length} steps</span></summary>
              <ol>
                {story.beats.map(beat => <li key={beat.id}>{beat.name}</li>)}
              </ol>
              <a href={`/narratives/${id}`}>View {title.toLowerCase()} outline</a>
            </details>
          );
        })}
      </div>
    </section>
  );
}
