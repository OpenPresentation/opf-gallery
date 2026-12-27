// The ready-made backgrounds, each for light and for dark slides. The form comes in from the right or from below, because the
// title and the text stand on the left.
import * as forms from "./stock-forms.mjs";
import { low, rise } from "./stock-surfaces.mjs";
import { H, W, pen } from "./stock-draw.mjs";

const madeOf = { sheet: "thin sheets", line: "fine lines", dot: "small dots" };
const form = (draw, ...place) => (p, mark) => draw(p, mark, ...place);
const SETS = [
  { names: ["Soft folds", "Rising lines", "Dot rise"], draw: rise, text: (m) => `Slow folds of ${m} that rise to the upper right.`, tags: ["folds", "growth", "calm"] },
  { names: ["Low folds", "Wave lines", "Dot tide"], draw: low, text: (m) => `A low wave of ${m} along the bottom edge. The space above stays clear.`, tags: ["waves", "footer", "calm"] },
  { names: ["Large glass layers", "Large line layers", "Large dot layers"], draw: form(forms.sideLayers, 1340, 520, 520, 1.1), text: (m) => `Four large levels of ${m} at the right edge.`, tags: ["layers", "platform", "structure"] },
  { names: ["Large glass steps", "Large line steps", "Large dot steps"], draw: form(forms.steps, 1290, 560, 520, 1.1), text: (m) => `A large flight of steps in ${m} at the right edge.`, tags: ["steps", "plan", "growth"] },
  { names: ["Large disc globe", "Large line globe", "Large dot globe"], draw: form(forms.globe, 1370, 640, 470, 1.5), text: (m) => `A large globe of ${m} at the lower right.`, tags: ["globe", "world", "markets"] },
  { names: ["Large disc ring", "Large line ring", "Large dot ring"], draw: form(forms.ring, 1330, 690, 600), text: (m) => `A large lying ring of ${m} at the lower right.`, tags: ["ring", "cycle", "community"] },
  { names: ["Disc horizon", "Line horizon", "Dot horizon"], draw: form(forms.horizon, 1130, 1130, 1000, 2.2), text: (m) => `The curve of a very large globe in ${m} along the bottom edge.`, tags: ["horizon", "future", "cover"] },
  { names: ["Large disc peak", "Large line peak", "Large dot peak"], draw: form(forms.cone, 1270, 730, 640, 1.5), text: (m) => `A large peak of ${m} at the lower right.`, tags: ["peak", "goal", "record"] },
];

export const backgrounds = SETS.flatMap(({ names, draw, text, tags }) => ["sheet", "line", "dot"].flatMap((mark, at) => ["light", "dark"].map((appearance) => {
  const dark = appearance === "dark", p = pen({ dark });
  if (dark) p.glow();
  draw(p, mark);
  return {
    id: `${names[at].toLowerCase().replaceAll(" ", "-")}${dark ? "-dark" : ""}`, name: `${names[at]}${dark ? ", dark" : ""}`, kind: "background", appearance,
    description: `${text(madeOf[mark])} For ${appearance} slides.`, tags: [`${mark}s`, ...tags], width: W, height: H,
    body: `<rect width="${W}" height="${H}" fill="${dark ? "{dark2}" : "{light1}"}"/>${p.done(names[at].startsWith("Dot ") ? 9 : 12.5)}`,
  };
})));
