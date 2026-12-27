// The drawing kit of the gallery's own graphics and backgrounds. docs/drawing-style.md holds the principles; the code keeps
// them: three marks (sheet, line, dot), one viewpoint, one color, one scale of tones and one line width.
export const range = (count) => Array.from({ length: count }, (_, at) => at);
export const TAU = Math.PI * 2;
export const W = 1600;
export const H = 900;
export const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
export const clamp = (t) => Math.max(0, Math.min(1, t));
const n = (value) => String(Math.round(value * 10) / 10);
const at = ([x, y]) => `${n(x)} ${n(y)}`;
const LINE = 1.6;

export const polygon = (points) => `M${points.map(at).join("L")}Z`;
/** A smooth curve through points (Catmull-Rom as cubic Beziers). */
export function curve(points) {
  const point = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  let d = `M${at(points[0])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, e] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
    d += `C${at([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${at([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${at(c)}`;
  }
  return d;
}
/** Points along that curve, evenly spread between its own points. */
export const along = (points, count) => range(count + 1).map((k) => {
  const u = (k / count) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(u)), t = u - i;
  const [a, b, c, e] = [i - 1, i, i + 1, i + 2].map((j) => points[Math.max(0, Math.min(points.length - 1, j))]);
  return [0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t ** 3));
});
export const mix = (a, b, t) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);
/** The curve at t (0 to 1) of a surface that is given by a few curves. */
export function between(curves, t) {
  const k = t * (curves.length - 1), i = Math.min(curves.length - 2, Math.floor(k));
  return mix(curves[i], curves[i + 1], k - i);
}
/** The one viewpoint: from 30 degrees above, so a flat square on its corner is twice as wide as it is high. z points up. */
export const view = (cx, cy, scale) => ([x, y, z = 0]) => [cx + scale * x, cy + scale * (y * 0.5 - z * 0.866)];
export const nearness = ([, y, z]) => clamp((y * 0.866 + z * 0.5 + 1) / 2);

const box = (d) => {
  const v = d.match(/-?[\d.]+/g).map(Number), [x, y] = [v.filter((_, i) => i % 2 === 0), v.filter((_, i) => i % 2)];
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
};
/** A sheet of paper-thin glass to draw on. `t` is the tone: 0 is the farthest and lightest, 1 the nearest and strongest. */
export function pen(dark = false) {
  let ids = 0;
  const ink = dark ? "{light1}" : "{accent1}", sheets = [], tones = { line: new Map(), dot: new Map() };
  const stops = (color, from, to) => range(5).map((i) => `<stop offset="${i / 4}" stop-color="${color}" stop-opacity="${clamp(from + (to - from) * ease(i / 4)).toFixed(2)}"/>`).join("");
  const gradient = (id, [x1, y1, x2, y2], color, from, to) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}">${stops(color, from, to)}</linearGradient>`;
  // Lines and dots of one tone share one path, which keeps the files small.
  const collect = (kind, tone, d) => { const key = Math.round(clamp(tone) * 14); tones[kind].set(key, (tones[kind].get(key) ?? "") + d); };
  return {
    /** A soft light behind a dark background's form. */
    glow(x, y, r) { const id = `g${ids++}`; sheets.push(`<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}">${stops("{accent1}", 0.85, 0)}</radialGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/>`); },
    /** `bounds` (left, top, right, bottom) is where its shade runs; without it, the sheet's own box. */
    sheet(d, t, bounds = box(d), rule = "") {
      const id = `s${ids++}`, tone = 0.14 + 0.78 * t ** 1.35 + (dark ? 0.12 : 0), fill = rule && ' fill-rule="evenodd"';
      sheets.push(`<defs>${gradient(id, bounds, "{accent1}", tone, tone * 0.68)}${dark ? gradient(`${id}v`, bounds, "{light1}", 0.05 + 0.3 * t, 0.03 + 0.1 * t) : ""}</defs><path d="${d}" fill="url(#${id})"${fill}/>${dark ? `<path d="${d}" fill="url(#${id}v)"${fill}/>` : ""}<path d="${d}" fill="none" stroke="${ink}" stroke-width="${LINE}" opacity="${((dark ? 0.3 : 0.35) + (dark ? 0.35 : 0.4) * t).toFixed(2)}"/>`);
    },
    line(d, t) { collect("line", t, d); },
    dot(point, t) { collect("dot", t, `M${at(point)}h.1`); },
    /** The finished drawing. `size` is the width of the nearest dot. */
    done(size = 11) {
      const sorted = (kind) => [...tones[kind]].sort((a, b) => a[0] - b[0]).map(([key, d]) => [key / 14, d]);
      const group = (width, opacity, d) => `<path d="${d}" stroke-width="${n(width)}" opacity="${opacity.toFixed(2)}"/>`;
      const [lines, dots] = [sorted("line").map(([t, d]) => group(LINE, 0.2 + 0.7 * t, d)), sorted("dot").map(([t, d]) => group(size * (0.42 + 0.58 * t), 0.12 + 0.83 * t ** 1.4, d))].map((all) => all.join(""));
      return sheets.join("") + (lines && `<g fill="none" stroke="${ink}">${lines}</g>`) + (dots && `<g fill="none" stroke="${ink}" stroke-linecap="round">${dots}</g>`);
    },
  };
}
