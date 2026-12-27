// The forms: each one repeats a single mark ("sheet", "line" or "dot") until it becomes one body or surface.
import { TAU, clamp, curve, nearness, polygon, range, view } from "./stock-draw.mjs";

const ellipse = ([x, y], r) => { const [a, b] = [r, r / 2].map((v) => Math.round(v * 10) / 10); return `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`; };
/** A flat circle as a line: its near half stronger than its far half. */
function loop(pen, [x, y], r, strength) {
  const [l, e, h, a, b] = [x - r, x + r, y, r, r / 2].map((v) => Math.round(v * 10) / 10);
  pen.line(`M${l} ${h}A${a} ${b} 0 0 1 ${e} ${h}`, 0.12 * strength);
  pen.line(`M${l} ${h}A${a} ${b} 0 0 0 ${e} ${h}`, 0.95 * strength);
}

/** A round body. `profile(u)` gives [radius, height] from its foot (0) to its top (1). */
export const round = (profile, { sheets = 9, lines = 27, rings = 18, strongest = 0.8, power = 1, light = (u) => u, height = 0.3 } = {}) => (pen, mark, cx, cy, scale, more = 1) => {
  const at = view(cx, cy, scale);
  if (mark === "sheet") for (const i of range(sheets)) { const u = i / (sheets - 1), [r, z] = profile(u); pen.sheet(ellipse(at([0, 0, z]), Math.max(0.02, r) * scale), 0.02 + strongest * u ** power); }
  if (mark === "line") for (const i of range(lines)) { const u = (i + 0.5) / lines, [r, z] = profile(u); loop(pen, at([0, 0, z]), r * scale, 0.5 + 0.5 * light(u)); }
  if (mark === "dot") for (const i of range(rings)) {
    const u = (i + 0.5) / rings, [r, z] = profile(u), count = Math.max(1, Math.round(r * 46 * more));
    for (const j of range(count)) { const turn = ((j + (i % 2) / 2) / count) * TAU, p = [r * Math.cos(turn), r * Math.sin(turn), z]; pen.dot(at(p), clamp(0.14 + height * light(u) + (0.86 - height) * (r ? (p[1] / r + 1) / 2 : 1))); }
  }
};
const angle = (u, from, to) => { const a = from + (to - from) * u; return [Math.cos(a * TAU), Math.sin(a * TAU)]; };
export const dome = round((u) => { const [r, z] = angle(u, 0, 0.245); return [r, z - 0.42]; }, { sheets: 13, lines: 22, rings: 13, strongest: 0.6 });
/** The top of a very large globe. */
export const horizon = round((u) => { const [r, z] = angle(u, 0.03, 0.247); return [r, z - 0.42]; }, { sheets: 11, lines: 34, rings: 34, strongest: 0.3 });
const peak = round((u) => { const r = 1 - 0.97 * u; return [r, 0.95 * Math.exp(-3.1 * r * r) - 0.32]; }, { lines: 27, rings: 17, height: 0.62 });
const terrace = round((u) => [1 - 0.825 * u, -0.3 + 0.85 * u], { sheets: 6, strongest: 0.98 });
export const cone = (pen, mark, ...place) => (mark === "sheet" ? terrace : peak)(pen, mark, ...place);
export const funnel = round((u) => [0.13 + 0.77 * u ** 2.1, -0.95 + 1.65 * u], { sheets: 17, lines: 28, rings: 18, strongest: 0.5 });
export const hourglass = round((u) => { const z = 2 * u - 1; return [0.1 + 0.62 * Math.abs(z) ** 1.5, z * 0.86]; }, { sheets: 23, lines: 34, rings: 21, strongest: 0.42 });
export const drum = round((u) => [0.72, -0.62 + 1.24 * u], { sheets: 5, lines: 20, rings: 13, strongest: 0.92 });
/** Dots of a globe lie on a spiral, so they are evenly spread; its lines and sheets are level cuts. */
export const globe = (pen, mark, cx, cy, scale, more = 1) => {
  if (mark !== "dot") return round((u) => { const z = mark === "sheet" ? (2 * u - 1) * 0.923 : -Math.cos(u * Math.PI); return [Math.sqrt(1 - z * z), z]; }, { sheets: 13, strongest: 0.62, power: 1.3 })(pen, mark, cx, cy, scale);
  const at = view(cx, cy, scale), count = Math.round(620 * more);
  for (const i of range(count)) { const z = 1 - (2 * i + 1) / count, r = Math.sqrt(1 - z * z), p = [r * Math.cos(i * 2.399963), r * Math.sin(i * 2.399963), z]; pen.dot(at(p), nearness(p)); }
};
/** A lying ring with a round section. */
export const ring = (pen, mark, cx, cy, scale) => {
  const at = view(cx, cy, scale), [far, thick] = [0.67, 0.33], cut = (z) => Math.sqrt(Math.max(0, thick * thick - z * z));
  if (mark === "sheet") for (const i of range(8)) { const z = (-0.92 + (1.84 * i) / 7) * thick, c = at([0, 0, z]); pen.sheet(ellipse(c, (far + cut(z)) * scale) + ellipse(c, (far - cut(z)) * scale), 0.03 + (0.7 * i) / 7, undefined, "evenodd"); }
  if (mark === "line") for (const i of range(14)) { const z = -Math.cos(((i + 0.5) / 14) * Math.PI) * thick, c = at([0, 0, z]); loop(pen, c, (far + cut(z)) * scale, 0.5 + i / 28); loop(pen, c, (far - cut(z)) * scale, 0.4 + i / 40); }
  if (mark === "dot") for (const j of range(18)) { const b = (j / 18) * TAU, r = far + thick * Math.cos(b), z = thick * Math.sin(b), count = Math.round(r * 46); for (const i of range(count)) { const a = ((i + (j % 2) / 2) / count) * TAU, p = [r * Math.cos(a), r * Math.sin(a), z]; pen.dot(at(p), clamp((p[1] + 1) / 2 * 0.75 + (z / thick + 1) * 0.12)); } }
};

/** Flat squares. `places(i)` gives each one's size, height and turn; with `rim`, dots mark only the edge. */
export const squares = (count, places, cells = 11, rim = false) => (pen, mark, cx, cy, scale, more = 1) => {
  for (const i of range(count)) {
    const t = i / (count - 1), { size = 1, height = 0, turn = 0 } = places(t);
    const at = view(cx, cy, scale), a = (turn + 0.125) * TAU, side = Math.max(3, Math.round(cells * more * Math.sqrt(size)));
    const on = (u, v) => { const [p, q] = [(2 * u - 1) * size * 0.71, (2 * v - 1) * size * 0.71]; return at([p * Math.cos(a) - q * Math.sin(a), p * Math.sin(a) + q * Math.cos(a), height]); };
    if (mark === "sheet") pen.sheet(polygon([on(0, 0), on(1, 0), on(1, 1), on(0, 1)]), t);
    if (mark === "line") for (const k of range(side * 2 - 1)) { const v = k / (side * 2 - 2); pen.line(polygon([on(0, v), on(1, v)]).slice(0, -1), 0.08 + 0.9 * t); }
    if (mark === "dot") for (const k of range(side)) for (const m of range(side)) if (!rim || !k || !m || k === side - 1 || m === side - 1) pen.dot(on(k / (side - 1), m / (side - 1)), 0.12 + 0.88 * t);
  }
};
export const layers = squares(4, (t) => ({ height: 0.72 * (2 * t - 1) }));
export const sideLayers = squares(4, (t) => ({ height: 0.54 * (2 * t - 1) }), 12);
export const pyramid = squares(6, (t) => ({ size: 1 - 0.82 * t, height: -0.42 + 0.95 * t }), 12);
export const twist = squares(11, (t) => ({ size: 0.72, height: -0.75 + 1.5 * t, turn: 0.21 * t }), 11, true);
/** Stairs toward the upper right: one long strip, folded into treads and risers. */
export const steps = (pen, mark, cx, cy, scale, more = 1) => {
  const at = view(cx, cy, scale), count = 5, high = 0.235, on = (u, v, z) => at([u - v, u + v - 1, z - (count * high) / 2]);
  for (const i of range(count)) {
    const t = i / (count - 1), [front, back, low, top] = [1 - i / count, 1 - (i + 1) / count, i * high, (i + 1) * high];
    const riser = (u, k) => on(u, front, low + (top - low) * k), tread = (u, k) => on(u, front + (back - front) * k, top);
    if (mark === "sheet") for (const [face, tone] of [[riser, 0.45 * t], [tread, 0.12 + 0.86 * t]]) pen.sheet(polygon([face(0, 0), face(1, 0), face(1, 1), face(0, 1)]), tone);
    const rows = Math.round(6 * more), side = Math.round(22 * more), deep = Math.round(4 * more);
    if (mark === "line") for (const [face, tone] of [[riser, 0.06 + 0.3 * t], [tread, 0.25 + 0.72 * t]]) for (const k of range(rows)) pen.line(polygon([face(0, k / rows), face(1, k / rows)]).slice(0, -1), tone);
    if (mark === "dot") for (const [face, tone] of [[riser, 0.1 + 0.2 * t], [tread, 0.3 + 0.7 * t]]) for (const k of range(deep)) for (const j of range(side)) pen.dot(face(j / (side - 1), k / deep), tone);
  }
};

/** A square cloth. `height(u, v)` lifts it; v runs from the far corner to the near one. */
export const cloth = (height, { slices = 9, floor = -0.34, cells = 25 } = {}) => (pen, mark, cx, cy, scale, more = 1) => {
  const at = view(cx, cy, scale), on = (u, v, z = height(u, v)) => at([(u - v) * 1.004, (u + v - 1) * 1.004, z]);
  const row = (v, count = 11) => range(count + 1).map((k) => on(k / count, v));
  if (mark === "sheet") for (const i of range(slices)) { const v = i / (slices - 1); pen.sheet(`${curve(row(v))}L${[on(1, v, floor), on(0, v, floor)].map((p) => p.map((q) => q.toFixed(1)).join(" ")).join("L")}Z`, 0.02 + 0.6 * v); }
  if (mark === "line") for (const i of range(33)) { const v = i / 32; pen.line(curve(row(v)), 0.1 + 0.85 * v); }
  const side = Math.round(cells * more);
  if (mark === "dot") for (const i of range(side)) for (const k of range(side)) { const [u, v] = [k / (side - 1), i / (side - 1)]; pen.dot(on(u, v), clamp(0.1 + 0.62 * v + (height(u, v) - floor) * 0.45)); }
};
const water = (r) => 0.2 * Math.cos(r * 9.5) * Math.exp(-r * 1.1);
const pond = cloth((u, v) => water(Math.hypot(u - 0.5, v - 0.5) * 2));
const pool = (pen, _, cx, cy, scale) => [1, 0.77, 0.54, 0.31].forEach((r, i) => { const c = [cx, cy]; pen.sheet(ellipse(c, r * scale) + ellipse(c, (r - 0.13) * scale), 0.08 + 0.24 * i, undefined, "evenodd"); if (i === 3) pen.sheet(ellipse(c, 0.08 * scale), 1); });
export const ripple = (pen, mark, ...place) => (mark === "sheet" ? pool : pond)(pen, mark, ...place);
export const billow = cloth((u, v) => 0.17 * Math.sin(u * TAU * 1.15 + v * 1.6) * (0.65 + 0.35 * v));
export const ridges = cloth((u, v) => -0.3 + (0.92 - 0.62 * v) * Math.exp(-((u - 0.62 + 0.24 * v) ** 2) / 0.022) + (0.5 - 0.3 * v) * Math.exp(-((u - 0.27 + 0.05 * v) ** 2) / 0.014), { slices: 8 });
