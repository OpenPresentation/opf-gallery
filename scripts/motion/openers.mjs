// Openers: each one starts on an empty slide and ends exactly on one of the gallery's own backgrounds. Plays once.
import * as forms from "../stock-forms.mjs";
import { low, rise } from "../stock-surfaces.mjs";
import { H, TAU, W, clamp, ease, nearness, polygon, range, view } from "../stock-draw.mjs";
export const io = (t) => { t = clamp(t); return t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; };
export const out = (t, p = 3) => 1 - (1 - clamp(t)) ** p;
const num = /-?\d*\.?\d+(?:e-?\d+)?/g;
/** Moves every point of a path that is made of M, L and C. */
const warp = (d, move) => { const v = d.match(num).map(Number); let k = 0; const q = []; for (let i = 0; i < v.length; i += 2) q.push(...move(v[i], v[i + 1])); return d.replace(num, () => { const x = q[k++]; return ` ${x.toFixed(3)}`; }); };
/** Lets a drawing of the gallery run through `move(x, y, i)`, where i counts its marks. */
const moved = (p, move) => { let n = 0; return { sheet: (d, ...a) => { const i = n++; p.sheet(warp(d, (x, y) => move(x, y, i)), ...a); }, line: (d, ...a) => { const i = n++; p.line(warp(d, (x, y) => move(x, y, i)), ...a); }, dot: (q, ...a) => { const i = n++; p.dot(move(q[0], q[1], i), ...a); } }; };
const opener = (background, draw, seconds = 4) => ({ seconds, loop: false, still: seconds, background: true, ends: background, size: background.startsWith("dot-") ? 9 : 12.5, draw });
const oval = ([x, y], r) => { const [a, b] = [r, r / 2].map((v) => Math.round(v * 10) / 10); return `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`; };

// The surface comes up from below, from the left to the right, on a wave that dies out.
const swell = (late, tall, step) => (s) => (x, y, i) => {
  const rest = 1 - io((s - .1 - .9 * (x / W) - step * i) / late);
  return [x, y + rest * (H + 120 - y) - tall * rest * (1 - rest) * 4 * Math.sin(x / 210 - s * 2.2 + i * .06)];
};
export const risingLines = opener("rising-lines", (p, s) => rise(moved(p, swell(2.3, 95, .014)(s + .75)), "line"), 3.6);
export const softFolds = opener("soft-folds", (p, s) => rise(moved(p, swell(2, 60, .16)(s + .75)), "sheet"), 3.6);
export const dotTide = opener("dot-tide", (p, s) => {
  // Rows of dots: the count per row is fixed, so i / 79 is the row.
  const go = swell(2.1, 80, .0003)(s + .35); low(moved(p, (x, y, i) => go(x, y, i)), "dot");
});

export const glassLayers = opener("large-glass-layers", (p, s) => {
  const come = out((s - .1) / 1.7, 4), open = io((s - 1.1) / 1.9);
  forms.squares(4, (t) => ({ height: .54 * (2 * t - 1) * open + (1 - open) * .05 * (2 * t - 1), turn: .25 * (1 - come) }), 12)(p, "sheet", 1340 + 1000 * (1 - come), 520, 520);
}, 3.6);

export const dotGlobe = opener("large-dot-globe", (p, s) => {
  // A flat disc of dots comes in turning and swells into a globe.
  const come = out((s - .05) / 2, 3), swellUp = io((s - .7) / 2.2), at = view(1370 + 950 * (1 - come), 640, 470), count = Math.round(620 * 1.5), spin = -2.4 * (1 - out((s - .05) / 4.1, 3.4));
  for (const i of range(count)) {
    const z = 1 - (2 * i + 1) / count, ball = Math.sqrt(1 - z * z), flat = Math.sqrt((i + .5) / count) * 1.1, r = flat + (ball - flat) * swellUp, a = i * 2.399963 + spin, q = [r * Math.cos(a), r * Math.sin(a), z * swellUp];
    p.dot(at(q), nearness(q));
  }
}, 4.2);

const sweep = (p, [x, y], r, strength) => { const [l, e, h, a, b] = [x - r, x + r, y, r, r / 2].map((v) => Math.round(v * 10) / 10); if (h - b < H - 1) p.line(`M${l} ${h}A${a} ${b} 0 0 1 ${e} ${h}`, .12 * strength); if (h < H - 1) p.line(`M${l} ${h}A${a} ${b} 0 0 0 ${e} ${h}`, .95 * strength); };
export const lineHorizon = opener("line-horizon", (p, s) => {
  const lines = 34;
  for (const i of range(lines)) {
    const u = (i + .5) / lines, a = (.03 + .217 * u) * TAU, r = Math.cos(a), z = Math.sin(a) - .42, e = io((s + .55 - .035 * (lines - i)) / 2.6), wave = 34 * Math.sin(Math.PI * e) * Math.sin(s * 3 - i * .35);
    const at = view(1130, 1130 + (1 - e) * 620 + wave, 1000); sweep(p, at([0, 0, z]), r * 1000, .5 + .5 * u);
  }
}, 4);

export const discRing = opener("large-disc-ring", (p, s) => {
  const [far, thick] = [.67, .33], come = out((s - .05) / 1.9, 4), open = io((s - .9) / 2), at = view(1330 + 1150 * (1 - come), 690, 600), cut = (z) => Math.sqrt(Math.max(0, thick * thick - z * z));
  for (const i of range(8)) { const z = (-.92 + (1.84 * i) / 7) * thick, c = at([0, 0, z * (.12 + .88 * open)]), w = cut(z) * (.55 + .45 * open); p.sheet(oval(c, (far + w) * 600) + oval(c, (far - w) * 600), .03 + (.7 * i) / 7, undefined, "evenodd"); }
}, 3.6);

export const risingPeak = opener("large-dot-peak", (p, s) => {
  // A drop falls on a field of dots; the field answers with a peak.
  const rings = 17, come = io((s + .15) / 1.5), spring = s < .9 ? 0 : 1 - Math.exp(-2.5 * (s - .9)) * Math.cos(4.4 * (s - .9)), settle = io((s - 3.2) / 1), lift = spring + (1 - spring) * settle, at = view(1270, 730 + (1 - come) * 640, 640);
  for (const i of range(rings)) {
    const u = (i + .5) / rings, r = 1 - .97 * u, bump = .95 * Math.exp(-3.1 * r * r), ripple = .07 * Math.sin(r * 11 - (s - .9) * 7) * Math.exp(-1.3 * Math.max(0, s - .9)) * io((s - .8) / .5) * (1 - settle), z = bump * lift + ripple - .32, count = Math.max(1, Math.round(r * 46 * 1.5));
    for (const j of range(count)) { const turn = ((j + (i % 2) / 2) / count) * TAU, q = [r * Math.cos(turn), r * Math.sin(turn), z]; p.dot(at(q), clamp(.14 + .62 * u + .24 * (q[1] / r + 1) / 2)); }
  }
}, 4.4);

export const largeSteps = opener("large-glass-steps", (p, s) => {
  const count = 5, high = .235, come = out((s - .05) / 1.7, 4), r = range(count).map((k) => io((s - .75 - .3 * k) / 1.3)), tops = r.map((_, i) => r.slice(0, i + 1).reduce((a, b) => a + b, 0) * high);
  const at = view(1290 + 1050 * (1 - come), 560, 520), on = (u, v, z) => at([u - v, u + v - 1, z - (count * high) / 2 * (tops.at(-1) / (count * high))]);
  for (const i of range(count)) {
    const t = i / (count - 1), g = tops[i] / (high * (i + 1)), [front, back] = [1 - i / count, 1 - (i + 1) / count], low = i ? tops[i - 1] : 0, top = tops[i];
    const riser = (u, k) => on(u, front, low + (top - low) * k), tread = (u, k) => on(u, front + (back - front) * k, top);
    for (const [face, tone] of [[riser, .45 * t * g], [tread, .12 + .86 * t * g]]) p.sheet(polygon([face(0, 0), face(1, 0), face(1, 1), face(0, 1)]), tone);
  }
}, 3.8);
