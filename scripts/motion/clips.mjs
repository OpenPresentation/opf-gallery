// The motion graphics that are drawn in code, with the drawing kit of the graphics and backgrounds (docs/drawing-style.md).
import { drawForFilm, W, H, clamp, ease, mix, range, view, polygon, pen, along, curve } from "../stock-draw.mjs";
const TURNING = [
  [[-60, 800], [260, 850], [620, 720], [1000, 800], [1340, 610], [1680, 640]], [[-60, 860], [260, 740], [620, 830], [1000, 660], [1340, 760], [1680, 480]],
  [[-60, 740], [260, 800], [620, 760], [1000, 830], [1340, 640], [1680, 760]],
];
const io = (t) => { t = clamp(t); return t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; };
const out = (t, p = 4) => 1 - (1 - clamp(t)) ** p;

// Concepts: a flat sheet folds itself into a flight of steps, holds, and lies down again. Loops.
export const growth = {
  seconds: 8, loop: true, still: 4.2,
  draw(p, s) {
    const count = 5, high = 0.245, scale = 385;
    const r = range(count).map((k) => io((s - 0.35 - 0.36 * k) / 1.35) * (1 - io((s - 5.75 - 0.12 * (count - 1 - k)) / 1.55)));
    const tops = r.map((_, i) => r.slice(0, i + 1).reduce((a, b) => a + b, 0) * high), total = tops.at(-1);
    const at = view(W / 2, H / 2 + 12, scale), on = (u, v, z) => at([u - v, u + v - 1, z - total / 2]);
    for (const i of range(count)) {
      const t = i / (count - 1), g = tops[i] / (high * (i + 1)), [front, back] = [1 - i / count, 1 - (i + 1) / count], low = i ? tops[i - 1] : 0, top = tops[i];
      // A soft light walks up the finished flight.
      const light = 0.13 * Math.exp(-(((s - 3.55 - 0.3 * i) / 0.34) ** 2));
      const riser = (u, k) => on(u, front, low + (top - low) * k), tread = (u, k) => on(u, front + (back - front) * k, top);
      for (const [face, tone] of [[riser, 0.45 * t * g], [tread, 0.12 + 0.86 * t * g + light * (1 - 0.5 * t)]]) p.sheet(polygon([face(0, 0), face(1, 0), face(1, 1), face(0, 1)]), clamp(tone));
    }
  },
};

// Openers: a ribbon of fine lines sweeps through and settles into the background "Wave lines". Plays once.
export const ribbon = {
  seconds: 4.5, loop: false, still: 4.5, background: true, ends: "wave-lines",
  draw(p, s) {
    const settle = io((s - 0.55) / 3.35), rest = 1 - settle;
    for (const i of range(46)) {
      const t = i / 45, base = t < 0.5 ? mix(TURNING[0], TURNING[1], ease(t * 2)) : mix(TURNING[1], TURNING[2], ease(t * 2 - 1));
      const points = base.map(([x, y], k) => {
        const mid = 745 + (x / W) * -90, wave = Math.sin(k * 1.25 - s * 1.5 + t * 3.4) * 250 + Math.sin(k * 0.7 + s * 0.9 - t * 1.7) * 120;
        return [x, y + rest * ((mid - y) * 0.8 - (mid - 455) + wave * (0.45 + 0.55 * t))];
      });
      const head = out((s - 0.012 * i) / 1.75, 2.6) * 1.0, tone = 0.75 * Math.sin(Math.PI * (0.06 + 0.88 * t));
      if (head <= 0.004) continue;
      if (head >= 0.9995) p.line(curve(points), tone);
      else { const n = 160, all = along(points, n), cut = head * n, k = Math.floor(cut), f = cut - k, last = all[Math.min(n, k + 1)], tip = [all[k][0] + (last[0] - all[k][0]) * f, all[k][1] + (last[1] - all[k][1]) * f]; p.line(`M${[...all.slice(0, k + 1), tip].map((q) => q.map((v) => v.toFixed(2)).join(" ")).join("L")}`, tone); }
    }
  },
};
drawForFilm();
/** One picture of a clip, `s` seconds in, on the light or the dark background of a color scheme. A frame cuts at its own edge. */
export const frame = (clip, s, scheme, dark) => {
  const p = pen({ dark, trim: (d) => d });
  if (dark && clip.background) p.glow();
  clip.draw(p, s);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${dark ? "{dark2}" : "{light1}"}"/>${p.done(clip.size ?? 12.5)}</svg>`.replace(/\{(\w+)\}/g, (_, slot) => scheme[slot]);
};


export * from "./openers.mjs";
export * from "./concepts.mjs";
