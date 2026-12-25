// The gallery's own SVG graphics and backgrounds, drawn in code. A color is written as a token of the OPF color scheme
// ("{accent1}", "{light2}"), so one drawing takes the colors of any scheme. Original work, dedicated to CC0-1.0.
const n = (value) => String(Math.round(value * 10) / 10);
const range = (count) => Array.from({ length: count }, (_, at) => at);
const TAU = Math.PI * 2;
const polar = (cx, cy, r, turn) => [cx + r * Math.cos(turn * TAU), cy + r * Math.sin(turn * TAU)];

const rect = (x, y, w, h, fill, extra = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra}/>`;
const circle = (cx, cy, r, fill, extra = "") => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"${extra}/>`;
const ring = (cx, cy, r, stroke, width, extra = "") => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="none" stroke="${stroke}" stroke-width="${width}"${extra}/>`;
const path = (d, fill, extra = "") => `<path d="${d}" fill="${fill}"${extra}/>`;
const line = (d, stroke, width, extra = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"${extra}/>`;
const opacity = (value) => ` opacity="${value}"`;

/** A smooth curve through points (Catmull-Rom as cubic Beziers). */
function curve(points, closed = false) {
  const at = (i) => (closed ? points[(i + points.length) % points.length] : points[Math.max(0, Math.min(points.length - 1, i))]);
  let d = `M${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return closed ? `${d}Z` : d;
}
const wave = (width, y, height, periods, phase) => range(periods * 8 + 1).map((i) => [(width * i) / (periods * 8), y + height * Math.sin((i / 8 + phase) * TAU)]);
/** A wave with everything below it filled. */
const waveArea = (width, bottom, y, height, periods, phase) => `${curve(wave(width, y, height, periods, phase))}L${width} ${bottom}L0 ${bottom}Z`;
const glow = (id, cx, cy, r, color, strength) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${strength}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

const W = 1600;
const H = 900;
const background = (id, name, appearance, description, tags, body) => ({
  id, name, kind: "background", appearance, description, tags, width: W, height: H, body: rect(0, 0, W, H, appearance === "dark" ? "{dark2}" : "{light1}") + body,
});
const graphic = (id, name, kind, width, height, description, tags, body) => ({ id, name, kind, description, tags, width, height, body });

const contour = (cx, cy, r, seed) => curve(range(14).map((i) => {
  const turn = i / 14;
  return polar(cx, cy, r * (1 + 0.13 * Math.sin(turn * TAU * 2 + seed) + 0.07 * Math.sin(turn * TAU * 3 + seed * 2 + r / 160)), turn);
}), true);

const backgrounds = [
  background("soft-light", "Soft light", "light", "Two faint glows of color on a pale ground. Calm enough for a full slide of text.", ["gradient", "calm", "plain"],
    `<defs>${glow("a", 1500, 60, 900, "{accent1}", 0.24)}${glow("b", 1200, 980, 760, "{accent2}", 0.24)}</defs>${rect(0, 0, W, H, "url(#a)")}${rect(0, 0, W, H, "url(#b)")}`),
  background("night-glow", "Night glow", "dark", "A dark ground with a glow of color from the lower right. For covers and section slides.", ["gradient", "cover", "section"],
    `<defs>${glow("a", 1450, 940, 1000, "{accent2}", 0.6)}${glow("b", 1000, 1050, 700, "{accent1}", 0.75)}</defs>${rect(0, 0, W, H, "url(#a)")}${rect(0, 0, W, H, "url(#b)")}`),
  background("low-waves", "Low waves", "light", "Three layers of waves along the bottom edge. The space above stays clear.", ["waves", "organic", "footer"],
    path(waveArea(W, H, 720, 46, 2, 0.1), "{accent1}", opacity(0.16)) + path(waveArea(W, H, 780, 38, 2, 0.45), "{accent2}", opacity(0.4)) + path(waveArea(W, H, 835, 26, 2, 0.8), "{accent1}")),
  background("far-hills", "Far hills", "dark", "Layered hills under a low sun, with open sky for a title.", ["landscape", "cover", "layers"],
    circle(1230, 430, 120, "{accent2}", opacity(0.9)) + [[560, 60, 0.05, 0.22], [660, 54, 0.42, 0.42], [760, 42, 0.75, 0.7]].map(([y, h, phase, o]) => path(waveArea(W, H, y, h, 2, phase), "{accent1}", opacity(o))).join("") + path(waveArea(W, H, 845, 28, 2, 0.2), "{dark1}")),
  background("dot-fade", "Dot fade", "light", "A grid of dots that grows toward the right edge.", ["dots", "pattern", "technology"],
    range(17).map((column) => line(range(15).map((row) => `M${690 + column * 58} ${44 + row * 58}h0`).join(""), "{accent1}", n(2 + column * 1.44), ` stroke-linecap="round" opacity="${n(Math.min(0.85, 0.15 + column * 0.045))}"`)).join("")),
  background("blueprint", "Blueprint", "dark", "A fine grid with heavier lines at every fifth step. For plans and technical topics.", ["grid", "pattern", "technical"],
    [[40, 1, 0.13], [200, 1.5, 0.28]].map(([step, width, o]) => line(range(W / step + 1).map((i) => `M${i * step} 0V${H}`).join("") + range(Math.floor(H / step) + 1).map((i) => `M0 ${i * step + 50}H${W}`).join(""), "{light2}", width, opacity(o))).join("")),
  background("slant-lines", "Slant lines", "light", "Thin slanted lines gathered in the upper right corner.", ["lines", "pattern", "editorial"],
    range(23).map((i) => line(`M${n(820 + i * 36)} 0L${W} ${n(780 - i * 36)}`, i % 6 === 2 ? "{accent2}" : "{accent1}", i % 6 === 2 ? 7 : 2, opacity(i % 6 === 2 ? 0.9 : 0.45))).join("")),
  background("contour-map", "Contour map", "dark", "Height lines as on a hiking map. A quiet texture for a dark slide.", ["lines", "organic", "map"],
    range(11).map((i) => line(contour(1290, 420, 60 + i * 74, 0.7 + i * 0.09), i % 4 === 0 ? "{accent2}" : "{light2}", i % 4 === 0 ? 2.5 : 1.4, opacity(n(i % 4 === 0 ? 0.75 : 0.3)))).join("")),
  background("big-arcs", "Big arcs", "light", "Broad quarter circles in the lower right corner.", ["circles", "geometric", "bold"],
    [[620, "{accent1}", 1], [480, "{accent2}", 1], [340, "{light1}", 1], [200, "{accent4}", 1]].map(([r, fill]) => circle(W, H, r, fill)).join("")),
  background("mosaic-edge", "Mosaic edge", "light", "Triangles in the deck's colors that thin out toward the text.", ["triangles", "geometric", "pattern"],
    range(8).flatMap((column) => range(9).flatMap((row) => [0, 1].map((half) => {
      const chance = ((column * 37 + row * 61 + half * 23 + column * row * 13) % 100) / 100;
      if (chance > (column + 0.6) / 7.2) return "";
      const [x, y] = [800 + column * 100, row * 100];
      const flip = (column + row) % 2;
      const d = half ? (flip ? `M${x + 100} ${y}V${y + 100}H${x}Z` : `M${x} ${y}L${x + 100} ${y + 100}H${x}Z`) : flip ? `M${x} ${y}H${x + 100}L${x} ${y + 100}Z` : `M${x} ${y}H${x + 100}V${y + 100}Z`;
      return path(d, ["{accent1}", "{accent2}", "{accent3}", "{light2}"][(column + row * 2 + half) % 4], opacity(n(0.35 + 0.08 * column)));
    }))).join("")),
  background("paper-blocks", "Paper blocks", "light", "Overlapping sheets of color on the right third.", ["blocks", "geometric", "editorial"],
    rect(1080, 0, 520, H, "{light2}") + rect(1240, 110, 360, 520, "{accent1}") + rect(1130, 440, 300, 320, "{accent2}", opacity(0.92)) + rect(1390, 690, 210, 210, "{accent4}")),
  background("orbit", "Orbit", "dark", "Thin rings with a few small planets, set to the right.", ["circles", "space", "cover"],
    [150, 270, 400, 545, 705].map((r) => ring(1240, 450, r, "{light2}", 1.5, opacity(0.32))).join("") + circle(1240, 450, 62, "{accent2}") +
      [[270, 0.63, 20, "{accent1}"], [400, 0.09, 30, "{accent4}"], [545, 0.55, 16, "{light2}"], [705, 0.42, 24, "{accent2}"]].map(([r, turn, size, fill]) => circle(...polar(1240, 450, r, turn), size, fill)).join("")),
];

const graphics = [
  graphic("corner-wave", "Corner wave", "corner", 480, 480, "Three soft waves for the lower right corner of a slide.", ["waves", "organic"],
    path("M480 40C390 90 420 200 320 250C210 305 230 400 60 480H480Z", "{accent1}", opacity(0.2)) + path("M480 150C410 190 430 280 340 325C250 370 260 430 150 480H480Z", "{accent2}", opacity(0.7)) + path("M480 280C430 300 440 350 380 385C320 420 330 455 270 480H480Z", "{accent1}")),
  graphic("corner-rings", "Corner rings", "corner", 480, 480, "Quarter rings that open from the upper right corner.", ["circles", "geometric"],
    [430, 330, 230].map((r, at) => line(`M${480 - r} 0A${r} ${r} 0 0 0 480 ${r}`, ["{accent1}", "{accent2}", "{accent4}"][at], 44)).join("") + path("M350 0A130 130 0 0 0 480 130V0Z", "{accent1}")),
  graphic("corner-steps", "Corner steps", "corner", 480, 480, "Square steps that climb into the lower right corner.", ["squares", "geometric"],
    range(6).flatMap((column) => range(6).filter((row) => row + column >= 5).map((row) => rect(column * 80 + 4, row * 80 + 4, 72, 72, ["{accent1}", "{accent2}", "{accent1}", "{accent3}"][(column * 2 + row) % 4], opacity(n(0.35 + 0.11 * (row + column - 5)))))).join("")),
  graphic("wave-divider", "Wave divider", "divider", 960, 96, "A double wave to part two sections.", ["waves", "line"],
    line(curve(wave(960, 48, 24, 6, 0)), "{accent1}", 6, ' stroke-linecap="round"') + line(curve(wave(960, 48, 24, 6, 0.5)), "{accent2}", 6, ' stroke-linecap="round" opacity="0.7"')),
  graphic("dot-divider", "Dot divider", "divider", 960, 96, "A row of dots that swells in the middle.", ["dots", "line"],
    range(25).map((i) => circle(36 + i * 37, 48, 3 + 13 * Math.sin((i / 24) * Math.PI) ** 2, i % 3 === 0 ? "{accent2}" : "{accent1}")).join("")),
  graphic("ribbon-divider", "Ribbon divider", "divider", 960, 96, "Slanted bands of color in a strip.", ["bands", "bold"],
    range(20).map((i) => path(`M${i * 48 + 24} 24H${i * 48 + 48}L${i * 48 + 24} 72H${i * 48}Z`, ["{accent1}", "{accent2}", "{accent1}", "{accent4}"][i % 4])).join("")),
  graphic("soft-blob", "Soft blob", "accent", 480, 480, "A rounded shape to sit behind a photo, an icon or a number.", ["organic", "shape"],
    path(curve(range(8).map((i) => polar(246, 246, [214, 176, 206, 190, 218, 172, 200, 186][i], i / 8 + 0.03)), true), "{accent2}", opacity(0.35)) +
      path(curve(range(8).map((i) => polar(236, 232, [182, 168, 196, 158, 176, 188, 160, 184][i], i / 8 + 0.08)), true), "{accent1}")),
  graphic("dot-burst", "Dot burst", "accent", 480, 480, "Dots in a spiral, larger toward the rim.", ["dots", "spiral"],
    range(130).map((i) => { const r = 19 * Math.sqrt(i + 0.5); return circle(...polar(240, 240, r, i * 0.381966), 2.2 + r * 0.034, i % 5 === 0 ? "{accent2}" : "{accent1}"); }).join("")),
  graphic("sunburst", "Sunburst", "accent", 480, 480, "Rays around a disc, to announce a launch or a win.", ["rays", "celebrate"],
    range(24).map((i) => { const r = i % 2 ? 176 : 222; const [a, b] = [polar(240, 240, 118, i / 24), polar(240, 240, r, i / 24)]; return line(`M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`, i % 2 ? "{accent2}" : "{accent1}", 13, ' stroke-linecap="round"'); }).join("") + circle(240, 240, 84, "{accent1}")),
  graphic("summit", "Summit", "picture", 640, 480, "A flag on a mountain top. For goals and milestones.", ["goal", "mountain", "milestone"],
    circle(490, 130, 52, "{accent4}", opacity(0.8)) + path("M20 440L210 190L300 300L360 230L620 440Z", "{accent2}", opacity(0.45)) + path("M90 440L310 120L530 440Z", "{accent1}") + path("M310 120L372 210L338 236L312 208L284 238L248 210Z", "{light2}") +
      line("M310 124V44", "{dark1}", 7, ' stroke-linecap="round"') + path("M313 46L384 68L313 92Z", "{accent4}") + rect(20, 438, 600, 8, "{dark1}", ' rx="4"')),
  graphic("sprout", "Sprout", "picture", 640, 480, "Three plants, each taller than the last. For growth over time.", ["growth", "plant", "progress"],
    [[150, 300, 0.62], [315, 225, 0.8], [500, 130, 0.98]].map(([x, top, s]) => {
      const leaf = (y, side) => path(`M${x} ${n(y)}C${n(x + side * 20 * s)} ${n(y - 62 * s)} ${n(x + side * 72 * s)} ${n(y - 74 * s)} ${n(x + side * 100 * s)} ${n(y - 66 * s)}C${n(x + side * 92 * s)} ${n(y - 18 * s)} ${n(x + side * 50 * s)} ${n(y + 8 * s)} ${x} ${n(y)}Z`, side > 0 ? "{accent1}" : "{accent2}");
      const stem = line(`M${x} 430V${top}`, "{dark1}", 7, ' stroke-linecap="round"');
      return stem + leaf(top + 6, 1) + leaf(top + 6, -1) + (s > 0.7 ? leaf(top + 100 * s, 1) + leaf(top + 130 * s, -1) : "");
    }).join("") + rect(20, 428, 600, 8, "{dark1}", ' rx="4"')),
  graphic("bridge", "Bridge", "picture", 640, 480, "A cable bridge from shore to shore. For partnerships and change.", ["bridge", "partnership", "transition"],
    circle(320, 190, 96, "{accent4}", opacity(0.45)) + path("M0 330H96V440H0ZM544 330H640V440H544Z", "{accent2}") +
      line("M20 318Q110 290 190 118Q320 372 450 118Q530 290 620 318", "{accent1}", 9) +
      range(11).map((i) => { const x = 210 + i * 22; const t = (x - 190) / 260; const y = (1 - t) ** 2 * 118 + 2 * t * (1 - t) * 372 + t * t * 118; return line(`M${x} ${n(y)}V322`, "{accent1}", 4); }).join("") +
      rect(182, 104, 16, 336, "{dark1}") + rect(442, 104, 16, 336, "{dark1}") + rect(0, 318, 640, 16, "{dark1}") +
      line(curve(wave(640, 452, 8, 6, 0)), "{accent2}", 6, ' stroke-linecap="round"')),
];

/** Every drawing with its complete SVG text; colors are still tokens. */
export const artwork = [...graphics, ...backgrounds].map(({ body, ...item }) => ({
  ...item, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${item.width} ${item.height}" width="${item.width}" height="${item.height}">${body}</svg>`,
}));
