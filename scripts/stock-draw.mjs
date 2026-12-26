// Drawing helpers of the gallery's own SVG graphics and backgrounds (stock-graphics.mjs, stock-backgrounds.mjs).
export const n = (value) => String(Math.round(value * 10) / 10);
export const range = (count) => Array.from({ length: count }, (_, at) => at);
export const TAU = Math.PI * 2;
export const polar = (cx, cy, r, turn) => [cx + r * Math.cos(turn * TAU), cy + r * Math.sin(turn * TAU)];

export const rect = (x, y, w, h, fill, extra = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra}/>`;
export const circle = (cx, cy, r, fill, extra = "") => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"${extra}/>`;
export const ring = (cx, cy, r, stroke, width, extra = "") => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="none" stroke="${stroke}" stroke-width="${width}"${extra}/>`;
export const path = (d, fill, extra = "") => `<path d="${d}" fill="${fill}"${extra}/>`;
export const line = (d, stroke, width, extra = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"${extra}/>`;
export const opacity = (value) => ` opacity="${value}"`;

/** A smooth curve through points (Catmull-Rom as cubic Beziers). */
export function curve(points, closed = false) {
  const at = (i) => (closed ? points[(i + points.length) % points.length] : points[Math.max(0, Math.min(points.length - 1, i))]);
  let d = `M${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return closed ? `${d}Z` : d;
}
export const wave = (width, y, height, periods, phase) => range(periods * 8 + 1).map((i) => [(width * i) / (periods * 8), y + height * Math.sin((i / 8 + phase) * TAU)]);
/** A wave with everything below it filled. */
export const waveArea = (width, bottom, y, height, periods, phase) => `${curve(wave(width, y, height, periods, phase))}L${width} ${bottom}L0 ${bottom}Z`;
export const glow = (id, cx, cy, r, color, strength) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${strength}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

/** A straight-sided shape through points. */
export const polygon = (points, fill, extra = "") => path(`M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`, fill, extra);
export const round = ' stroke-linecap="round" stroke-linejoin="round"';
/** A pointed leaf from its foot, turned by a part of a full turn (0 points right, 0.75 up). */
export function leaf(x, y, length, width, turn, fill, extra = "") {
  const tip = polar(x, y, length, turn);
  const [left, right] = [polar(x, y, length * 0.5, turn), polar(x, y, length * 0.5, turn)].map(([cx, cy], at) => polar(cx, cy, width, turn + (at ? 0.25 : -0.25)));
  return path(`M${n(x)} ${n(y)}Q${n(left[0])} ${n(left[1])} ${n(tip[0])} ${n(tip[1])}Q${n(right[0])} ${n(right[1])} ${n(x)} ${n(y)}Z`, fill, extra);
}
/** The same "random" numbers on every run, so a drawing never changes by itself. */
export function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}
/** A linear gradient of one color between two strengths. */
export const fade = (id, [x1, y1], [x2, y2], color, from, to) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${color}" stop-opacity="${from}"/><stop offset="1" stop-color="${color}" stop-opacity="${to}"/></linearGradient>`;

export const W = 1600;
export const H = 900;
export const background = (id, name, appearance, description, tags, body) => ({
  id, name, kind: "background", appearance, description, tags, width: W, height: H, body: rect(0, 0, W, H, appearance === "dark" ? "{dark2}" : "{light1}") + body,
});
export const graphic = (id, name, kind, width, height, description, tags, body) => ({ id, name, kind, description, tags, width, height, body });
