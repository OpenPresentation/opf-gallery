// The small graphics: corners, dividers, frames and forms, each drawn once in sheets, once in lines and once in dots,
// for light and for dark slides.
import * as forms from "./stock-forms.mjs";
import { along, between, curve, pen, polygon, range } from "./stock-draw.mjs";
import { RISE } from "./stock-surfaces.mjs";

const MARKS = [["sheet", "Disc"], ["line", "Line"], ["dot", "Dot"]];
const madeOf = { sheet: "thin sheets", line: "fine lines", dot: "small dots" };
/** One drawing for each mark. `text` gets the words for the mark. */
function family({ id, name, kind = "form", width = 800, height = 800, sheet = "Disc", text, tags, draw, size }) {
  return MARKS.map(([mark, word]) => {
    const first = mark === "sheet" ? sheet : word;
    const body = (dark) => { const p = pen({ width, height, dark }); draw(p, mark); return p.done(size); };
    return { id: `${first.toLowerCase()}-${id}`, name: `${first} ${name}`, kind, description: text(madeOf[mark]), tags: [`${mark}s`, ...tags], width, height, body };
  });
}
const form = (id, name, draw, text, tags, { sheet, cy = 400, scale = 350 } = {}) => family({ id, name, sheet, text, tags, draw: (p, mark) => draw(p, mark, 400, cy, scale) });

const bodies = [
  form("layers", "layers", forms.layers, (m) => `Four levels of ${m}, one above the other. For a platform, a structure or a stack of services.`, ["platform", "structure", "stack"], { sheet: "Glass", scale: 345 }),
  form("steps", "steps", forms.steps, (m) => `A flight of five stairs in ${m}, rising to the right. For stages, a plan or growth.`, ["stages", "plan", "growth"], { sheet: "Glass", scale: 335 }),
  form("pyramid", "pyramid", forms.pyramid, (m) => `A pyramid of ${m}, level by level. For priorities or a hierarchy.`, ["priorities", "hierarchy", "levels"], { sheet: "Glass", cy: 425, scale: 370 }),
  form("twist", "twist", forms.twist, (m) => `A tower that turns as it rises, in ${m}. For change and transformation.`, ["change", "transformation", "progress"], { sheet: "Glass" }),
  form("globe", "globe", forms.globe, (m) => `A globe of ${m}. For markets, reach or the whole picture.`, ["world", "markets", "global"], { scale: 345 }),
  form("dome", "dome", forms.dome, (m) => `Half a globe of ${m}, resting on its flat side. For protection or a shared roof.`, ["protection", "cover", "shared"], { cy: 415, scale: 360 }),
  form("peak", "peak", forms.cone, (m) => `A peak of ${m}. For a goal, a record or a high point.`, ["goal", "summit", "record"], { cy: 440, scale: 370 }),
  form("funnel", "funnel", forms.funnel, (m) => `A funnel of ${m}, wide at the top and narrow below. For sales stages or a selection.`, ["sales", "selection", "stages"], { cy: 385, scale: 355 }),
  form("hourglass", "hourglass", forms.hourglass, (m) => `An hourglass of ${m}. For time, a deadline or a turning point.`, ["time", "deadline", "balance"], { scale: 360 }),
  form("drum", "drum", forms.drum, (m) => `A level drum of ${m}. For data, storage or a steady base.`, ["data", "storage", "base"], { scale: 380 }),
  form("ring", "ring", forms.ring, (m) => `A lying ring of ${m}. For a cycle, a community or something without an end.`, ["cycle", "community", "loop"], { scale: 370 }),
  form("ripple", "ripple", forms.ripple, (m) => `Ripples that spread from one point, in ${m}. For influence or a wider effect.`, ["influence", "effect", "spread"], { scale: 370 }),
  form("billow", "billow", forms.billow, (m) => `A square of cloth in a slow wave, in ${m}. For movement or flexibility.`, ["movement", "flow", "flexible"], { sheet: "Sheet", scale: 370 }),
  form("ridge", "ridge", forms.ridges, (m) => `A mountain ridge of ${m}, seen from the front corner. For terrain, a market landscape or a long climb.`, ["landscape", "mountain", "climb"], { sheet: "Sheet", cy: 430, scale: 370 }),
];

const corner = RISE.map((points) => points.map(([x, y]) => [(x - 250) * 0.565, y * 0.87]));
const corners = [
  family({ id: "fold-corner", name: "fold corner", kind: "corner", sheet: "Sheet", tags: ["corner", "folds", "lower right"], text: (m) => `Slow folds of ${m} for the lower right corner of a slide.`,
    draw: (p, mark) => {
      if (mark === "sheet") corner.forEach((points, i) => p.sheet(`${curve(points)}L830 840L${points[0][0].toFixed(1)} 840Z`, 0.04 + 0.27 * i, "right"));
      if (mark === "line") for (const i of range(30)) p.line(curve(between(corner, i / 29)), 0.1 + (0.8 * i) / 29);
      if (mark === "dot") for (const i of range(22)) for (const point of along(between(corner, i / 21), 52)) if (point[0] > 2 && point[0] < 806 && point[1] < 806) p.dot(point, 0.12 + (0.8 * i) / 21);
    } }),
  family({ id: "globe-corner", name: "globe corner", kind: "corner", tags: ["corner", "globe", "lower right"], text: (m) => `Part of a large globe of ${m} for the lower right corner of a slide.`, draw: (p, mark) => forms.globe(p, mark, 640, 660, 600, 1.7) }),
  family({ id: "layers-corner", name: "layers corner", kind: "corner", sheet: "Glass", tags: ["corner", "layers", "upper right"], text: (m) => `Part of a large stack of ${m} for the upper right corner of a slide.`, draw: (p, mark) => forms.sideLayers(p, mark, 640, 170, 620, 1.3) }),
];

/** A flat spindle: wide in the middle, pointed at both ends. */
const spindle = (tall) => { const half = (sign) => range(13).map((i) => [20 + (i / 12) * 1160, 60 + sign * tall * Math.sin((i / 12) * Math.PI) ** 1.4]); return [half(-1), half(1)]; };
const strand = (phase, tall) => range(25).map((i) => [20 + (i / 24) * 1160, 60 + tall * Math.sin((i / 24) * Math.PI) ** 0.6 * Math.sin(((i / 24) * 2.5 + phase) * Math.PI * 2)]);
const dividers = [
  family({ id: "wave-divider", name: "wave divider", kind: "divider", width: 1200, height: 120, sheet: "Sheet", size: 8, tags: ["divider", "wave"], text: (m) => `A slow wave of ${m} to part two sections.`,
    draw: (p, mark) => {
      const [a, b] = [strand(0, 40), strand(0.32, 40)];
      if (mark === "sheet") for (const [from, to, t] of [[0, 1, 0.12], [0.18, 0.82, 0.3], [0.36, 0.64, 0.6]]) p.sheet(`${curve(between([a, b], from))}${curve(between([a, b], to).reverse()).replace("M", "L")}Z`, t);
      if (mark === "line") for (const i of range(16)) p.line(curve(between([a, b], i / 15)), 0.3 + 0.6 * Math.sin((i / 15) * Math.PI));
      if (mark === "dot") for (const i of range(5)) for (const [k, point] of along(between([a, b], i / 4), 92).entries()) p.dot(point, (0.35 + 0.65 * Math.sin((i / 4) * Math.PI)) * Math.sin((k / 92) * Math.PI) ** 0.7);
    } }),
  family({ id: "beam-divider", name: "beam divider", kind: "divider", width: 1200, height: 120, sheet: "Sheet", size: 8, tags: ["divider", "straight"], text: (m) => `A straight beam of ${m}, widest in the middle, to part two sections.`,
    draw: (p, mark) => {
      if (mark === "sheet") for (const i of range(4)) { const [a, b] = spindle(34 - i * 9); p.sheet(`${curve(a)}${curve(b.reverse()).replace("M", "L")}Z`, 0.06 + 0.29 * i); }
      if (mark === "line") for (const i of range(15)) p.line(curve(between(spindle(34), i / 14)), 0.2 + 0.7 * Math.sin((i / 14) * Math.PI));
      if (mark === "dot") for (const i of range(5)) for (const [k, point] of along(between(spindle(34), i / 4), 72).entries()) p.dot(point, (0.4 + 0.6 * Math.sin((i / 4) * Math.PI)) * Math.sin((k / 72) * Math.PI));
    } }),
];
const inset = (d) => polygon([[d, d], [1200 - d, d], [1200 - d, 675 - d], [d, 675 - d]]);
const frames = [
  family({ id: "frame", name: "frame", kind: "frame", width: 1200, height: 675, sheet: "Sheet", size: 9, tags: ["frame", "border"], text: (m) => `A border of ${m} with a clear middle, for a quote, a photo or a certificate.`,
    draw: (p, mark) => {
      if (mark === "sheet") for (const i of range(4)) p.sheet(`${inset(8 + i * 13)}${inset(60)}`, 0.05 + 0.24 * i, "left", "evenodd");
      if (mark === "line") for (const i of range(7)) p.line(inset(8 + i * 8), 0.12 + 0.14 * i);
      if (mark === "dot") for (const i of range(4)) { const d = 12 + i * 15, [across, down] = [Math.round((1200 - 2 * d) / 15), Math.round((675 - 2 * d) / 15)]; for (const k of range(across + 1)) for (const y of [d, 675 - d]) p.dot([d + (k / across) * (1200 - 2 * d), y], 0.2 + 0.26 * i); for (const k of range(down - 1)) for (const x of [d, 1200 - d]) p.dot([x, d + ((k + 1) / down) * (675 - 2 * d)], 0.2 + 0.26 * i); }
    } }),
];

export const graphics = [...bodies, ...corners, ...dividers, ...frames].flat();
