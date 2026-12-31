// People at work: a meeting, a presenter and a desk. The people are Open Peeps by Pablo Stanley (CC0, data/illustrations/open-peeps);
// the furniture around them is ours, in the same line. The people keep their ink and white, the rest takes the deck's colors.
import fs from "node:fs";

const n = (value) => Math.round(value * 10) / 10;
const SIZE = { m: 2, l: 2, t: 2, h: 1, v: 1, c: 6, s: 4, q: 4, a: 7, z: 0 };

/** The numbers of a command. The fourth and fifth of an arc are flags, one digit each, often written without a space after them. */
function numbers(text, arc) {
  const found = [];
  for (let rest = text; ;) {
    const flag = arc && [3, 4].includes(found.length % 7);
    const next = rest.match(flag ? /^[\s,]*([01])/ : /^[\s,]*(-?(?:\d*\.\d+|\d+))/);
    if (!next) break;
    found.push(Number(next[1]));
    rest = rest.slice(next[0].length);
  }
  return found;
}

/** A path moved, scaled and mirrored, in absolute points: PowerPoint's shapes take no transform. */
export function placePath(d, x, y, scale, mirror = false) {
  const X = (v) => n(x + (mirror ? -v : v) * scale), Y = (v) => n(y + v * scale);
  let out = "", at = [0, 0], start = [0, 0];
  for (const [, command, text] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const kind = command.toLowerCase(), relative = command === kind;
    if (kind === "z") { out += "Z"; at = start; continue; }
    const values = numbers(text, kind === "a");
    for (let i = 0; i < values.length; i += SIZE[kind]) {
      const v = values.slice(i, i + SIZE[kind]), [ox, oy] = relative ? at : [0, 0];
      if (kind === "h") { at = [ox + v[0], at[1]]; out += `H${X(at[0])}`; continue; }
      if (kind === "v") { at = [at[0], oy + v[0]]; out += `V${Y(at[1])}`; continue; }
      const points = kind === "a" ? [v[5] + ox, v[6] + oy] : v.map((value, k) => value + (k % 2 ? oy : ox));
      at = points.slice(-2);
      const written = points.map((value, k) => (k % 2 ? Y(value) : X(value))).join(" ");
      if (kind === "a") out += `A${n(v[0] * scale)} ${n(v[1] * scale)} ${mirror ? -v[2] : v[2]} ${v[3]} ${mirror ? 1 - v[4] : v[4]} ${written}`;
      else out += (kind === "m" && i ? "L" : kind.toUpperCase()) + written;
      if (kind === "m" && !i) start = at;
    }
  }
  return out;
}

/** One of the people, `height` tall with the left edge at `x`. */
function peep(id, x, y, height, mirror = false) {
  const svg = fs.readFileSync(new URL(`../data/illustrations/open-peeps/${id}.svg`, import.meta.url), "utf8");
  const [, w, h] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number), scale = height / h;
  return [...svg.matchAll(/<path fill="(#000|#fff)" d="([^"]+)"/g)].map(([, fill, d]) =>
    `<path fill-rule="evenodd" d="${placePath(d, mirror ? x + w * scale : x, y, scale, mirror)}" fill="${fill === "#000" ? "{dark1}" : "{light1}"}"/>`).join("");
}

const INK = "{dark1}";
const line = (d, width = 5, color = INK, fill = "none") => `<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const rect = (x, y, w, h, r) => `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${r} ${r} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${r} ${r} 0 0 1 ${n(x + w - r)} ${n(y + h)}H${n(x + r)}A${r} ${r} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}Z`;
const outlined = (d, color, opacity) => (opacity ? `<path d="${d}" fill="{light1}"/><path d="${d}" fill="${color}" fill-opacity="${opacity}"/>${line(d)}` : line(d, 5, INK, color));
/** The soft shape behind a scene. On a dark slide it is a light one, so that the black hair and lines stay visible. */
const ground = (d, dark) => `<path d="${d}" fill="${dark ? "{light2}" : "{accent1}"}"${dark ? "" : ' fill-opacity="0.16"'}/>`;
const chart = (x, y, w, h) => outlined(rect(x, y, w, h, 10), "{light1}") + [0.36, 0.54, 0.48, 0.9].map((share, at) => {
  const gap = w / 7.5, tall = h * 0.75 * share;
  return outlined(`M${n(x + gap * (0.7 + at * 1.7))} ${n(y + h * 0.88 - tall)}H${n(x + gap * (1.7 + at * 1.7))}V${n(y + h * 0.88)}H${n(x + gap * (0.7 + at * 1.7))}Z`, "{accent1}", at === 3 ? 0 : 0.3);
}).join("");
const laptop = (x, y, w) => outlined(`M${x} ${y}V${n(y - w * 0.62 + 12)}A12 12 0 0 1 ${x + 12} ${n(y - w * 0.62)}H${x + w - 12}A12 12 0 0 1 ${x + w} ${n(y - w * 0.62 + 12)}V${y}Z`, "{accent1}")
  + `<path d="${rect(x + w / 2 - 7, n(y - w * 0.31 - 7), 14, 14, 7)}" fill="{light1}"/>${line(`M${x - 24} ${y}H${x + w + 24}`, 11)}`;
const mug = (x, y, color) => line(`M${x + 44} ${y - 42}H${x + 56}A14 14 0 0 1 ${x + 56} ${y - 14}H${x + 44}`) + outlined(`M${x} ${y - 54}H${x + 46}V${y - 8}A8 8 0 0 1 ${x + 38} ${y}H${x + 8}A8 8 0 0 1 ${x} ${y - 8}Z`, color);
/** The legs stand below the soft shape, so on a dark slide they are light. */
const table = (y, left, right, dark) => line(`M${left + 90} ${y + 34}L${left + 60} 790M${right - 90} ${y + 34}L${right - 60} 790`, 9, dark ? "{light1}" : INK) + outlined(rect(left, y, right - left, 34, 8), "{light1}");

const scene = (id, name, description, tags, body) => ({ id, name, kind: "scene", width: 1200, height: 800, description: `${description} People from Open Peeps by Pablo Stanley.`, tags: ["people", "work", "office", "scene", "illustration", ...tags], body });
export const scenes = [
  scene("team-meeting", "Team meeting", "Four people at a table with a laptop, in front of a chart.", ["meeting", "team", "table", "discussion", "workshop"], (dark) =>
    ground("M110 600C40 400 150 150 420 120C640 95 760 40 940 130C1130 225 1180 440 1100 600Z", dark) + chart(430, 60, 340, 210)
    + peep("curly-hair-and-blazer", 70, 232, 430) + peep("beard-and-glasses", 330, 232, 430) + peep("headscarf-and-blazer", 590, 232, 430, true) + peep("short-hair-and-phone", 840, 232, 430, true)
    + `{table}${laptop(515, 600, 170)}${mug(340, 600, "{accent2}")}${mug(800, 600, "{accent3}")}`.replace("{table}", table(600, 60, 1140, dark))),
  scene("presenting-a-chart", "Presenting a chart", "One person stands beside a board and points at a chart.", ["presenter", "presentation", "speaker", "training", "results", "pitch"], (dark) =>
    `${ground("M150 762C40 560 90 230 330 130C560 40 900 20 1050 190C1190 360 1160 600 1080 762Z", dark)}${line("M250 530L200 760M610 530L660 760", 8)}${chart(150, 150, 560, 380)}${peep("pointing-up", 740, 150, 612)}${line("M60 765H1140", 7, dark ? "{light1}" : INK)}`),
  scene("desk-work", "Working at a desk", "One person at a desk with a laptop, a mug and a plant.", ["desk", "laptop", "focus", "remote", "computer", "home office"], (dark) =>
    ground("M130 600C60 420 190 170 430 130C690 80 930 90 1040 280C1120 430 1110 520 1070 600Z", dark) + peep("long-hair-and-shirt", 390, 182, 490) + table(600, 120, 1080, dark)
    + outlined("M280 510C270 420 220 400 190 340C260 340 296 400 282 508C280 420 300 330 330 290C370 370 330 450 284 510Z", "{accent3}") + outlined("M250 600C240 560 243 530 254 510H306C318 530 320 560 310 600Z", "{accent2}")
    + laptop(600, 600, 190) + mug(880, 600, "{accent2}")),
];
