// Patterns: one small form, repeated over the whole slide. They fade towards the upper left, where the title stands.
import { H, W, clamp, curve, pen, range, TAU } from "./stock-draw.mjs";

/** Strongest in the lower right corner, almost gone where the title is. */
const strength = (x, y) => 0.02 + 0.62 * clamp((x / W) * 0.72 + (y / H) * 0.5 - 0.22) ** 1.5;
const cells = (dx, dy, draw) => { for (let row = -1; row * dy < H + dy; row++) for (let col = -1; col * dx < W + dx; col++) draw(col * dx, row * dy, row, col); };
const open = (points) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
/** The upper half of a circle, in two curves. */
const arch = (cx, cy, r) => { const k = r * 0.5523; return `M${cx - r} ${cy}C${[cx - r, cy - k, cx - k, cy - r, cx, cy - r].map((v) => v.toFixed(1)).join(" ")}C${[cx + k, cy - r, cx + r, cy - k, cx + r, cy].map((v) => v.toFixed(1)).join(" ")}`; };

const PATTERNS = [
  { name: "Grid pattern", text: "A square grid of fine lines.", tags: ["grid", "squares", "blueprint", "technical"],
    draw: (p) => cells(50, 50, (x, y) => p.line(open([[x + 25, y - 25], [x - 25, y - 25], [x - 25, y + 25]]), strength(x, y))) },
  { name: "Dot pattern", text: "Small dots in even rows.", tags: ["dotted", "points", "calm"],
    draw: (p) => cells(40, 40, (x, y) => p.dot([x + 20, y + 20], strength(x, y) * 1.5)) },
  { name: "Diagonal pattern", text: "Slanted fine lines, side by side.", tags: ["stripes", "diagonal", "speed"],
    draw: (p) => cells(40, 40, (x, y) => p.line(open([[x, y + 40], [x + 40, y]]), strength(x, y))) },
  { name: "Wave pattern", text: "Rows of small waves.", tags: ["waves", "water", "calm"],
    draw: (p) => cells(100, 36, (x, y) => p.line(curve(range(9).map((i) => [x + i * 12.5, y + 9 * Math.sin((i / 8) * TAU)])), strength(x, y))) },
  { name: "Zigzag pattern", text: "Rows of zigzag lines.", tags: ["zigzag", "chevron", "energy"],
    draw: (p) => cells(64, 36, (x, y) => p.line(open([[x, y], [x + 32, y + 18], [x + 64, y]]), strength(x, y))) },
  { name: "Honeycomb pattern", text: "Six-sided cells that share their sides.", tags: ["hexagon", "honeycomb", "science", "network"],
    draw: (p) => cells(Math.sqrt(3) * 40, 60, (x, y, row) => { const cx = x + (row % 2 ? Math.sqrt(3) * 20 : 0); p.line(open([-90, -30, 30, 90].map((a) => [cx + 40 * Math.cos((a * TAU) / 360), y + 40 * Math.sin((a * TAU) / 360)])), strength(cx, y)); }) },
  { name: "Triangle pattern", text: "Triangles that fill the slide.", tags: ["triangles", "geometry", "structure"],
    draw: (p) => cells(72, 62.4, (x, y, row) => { const left = x + (row % 2 ? 36 : 0); p.line(open([[left + 72, y], [left, y], [left + 36, y + 62.4], [left + 72, y]]), strength(left, y)); }) },
  { name: "Cube pattern", text: "Stacked cubes, seen from above.", tags: ["cubes", "blocks", "building", "structure"],
    draw: (p) => cells(Math.sqrt(3) * 44, 66, (x, y, row) => { const cx = x + (row % 2 ? Math.sqrt(3) * 22 : 0), r = 44, at = (a) => [cx + r * Math.cos((a * TAU) / 360), y + r * Math.sin((a * TAU) / 360)], t = strength(cx, y); p.line(open([-90, -30, 30, 90].map(at)), t); p.line(open([at(-150), [cx, y], at(-30)]), t); p.line(open([[cx, y], at(90)]), t); }) },
  { name: "Scale pattern", text: "Overlapping arcs, like fish scales.", tags: ["scales", "arcs", "japanese", "waves"],
    draw: (p) => cells(80, 40, (x, y, row) => { const cx = x + (row % 2 ? 40 : 0); for (const r of [40, 26, 12]) p.line(arch(cx, y + 20, r), strength(cx, y)); }) },
  { name: "Plus pattern", text: "Small plus signs in shifted rows.", tags: ["plus", "cross", "health", "swiss"],
    draw: (p) => cells(56, 48, (x, y, row) => { const cx = x + (row % 2 ? 28 : 0), t = strength(cx, y) * 1.2; p.line(open([[cx - 8, y], [cx + 8, y]]), t); p.line(open([[cx, y - 8], [cx, y + 8]]), t); }) },
];

export const patterns = PATTERNS.map(({ name, text, tags, draw }) => ({
  id: name.toLowerCase().replaceAll(" ", "-"), name, kind: "background",
  description: `${text} They fade towards the title.`, tags: ["pattern", "texture", "repeat", ...tags], width: W, height: H,
  body: (dark) => {
    const p = pen({ dark });
    if (dark) p.glow();
    draw(p);
    return `<rect width="${W}" height="${H}" fill="${dark ? "{dark2}" : "{light1}"}"/>${p.done(name.startsWith("Dot") ? 14 : 9)}`;
  },
}));
