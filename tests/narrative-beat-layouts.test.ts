import { describe, expect, it } from "vitest";
import narratives from "@/data/narratives.json";
import layouts from "@/data/layouts.json";
import {gallery} from "@openpresentation/gallery";
const narrativeRecords = {items: Object.entries(gallery.narratives).map(([id,record])=>({id,...record}))};

type Beat = { id: string; layout?: string; layoutHint?: string };
const beatLayout = (beat: Beat) => beat.layout ?? beat.layoutHint;

// FA-16: a narrative beat names a published layout id (the catalog resolves it), and the gallery page shows what the
// published narrative record says.
describe("narrative beat layouts", () => {
  const bundled = new Set((layouts.items as { id: string }[]).map((record) => record.id));
  const core = new Map(
    (narrativeRecords.items as { id: string; beats?: Beat[] }[]).map((record) => [record.id, record.beats ?? []]),
  );

  it("names a bundled layout in every core narrative beat", () => {
    for (const [id, beats] of core) {
      for (const beat of beats) {
        const layout = beatLayout(beat);
        if (layout !== undefined) expect(bundled.has(layout), `${id}/${beat.id}: ${layout}`).toBe(true);
      }
    }
  });

  it("names a bundled layout in every gallery narrative beat, equal to the core beat's where core has one", () => {
    for (const narrative of narratives.items as { id: string; beats?: Beat[] }[]) {
      for (const beat of narrative.beats ?? []) {
        const layout = beatLayout(beat);
        if (layout === undefined) continue;
        expect(bundled.has(layout), `${narrative.id}/${beat.id}: ${layout}`).toBe(true);
        const coreBeat = (core.get(narrative.id) ?? []).find((entry) => entry.id === beat.id);
        if (coreBeat && beatLayout(coreBeat) !== undefined) {
          expect(layout, `${narrative.id}/${beat.id}`).toBe(beatLayout(coreBeat));
        }
      }
    }
  });
});
