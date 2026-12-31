// The gallery's own SVG graphics and backgrounds, drawn in code. A color is written as a token of the OPF color scheme
// ("{accent1}", "{light2}"), so one drawing takes the colors of any scheme. Original work, dedicated to CC0-1.0.
import { backgrounds } from "./stock-backgrounds.mjs";
import { patterns } from "./stock-patterns.mjs";
import { graphics } from "./stock-graphics.mjs";
import { objects } from "./stock-objects.mjs";
import { scenes } from "./stock-scenes.mjs";
import { artworkCredit } from "../lib/stock-credit.mjs";

/** Every drawing as SVG text, for light slides (`svg`) and for dark ones (`darkSvg`); colors are still tokens. */
export const artwork = [...graphics, ...objects, ...scenes, ...backgrounds, ...patterns].map(({ body, ...item }) => {
  const text = (dark) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${item.width} ${item.height}" width="${item.width}" height="${item.height}"><metadata>${artworkCredit(item)} Free to use, CC0 1.0.</metadata>${body(dark)}</svg>`;
  return { ...item, svg: text(false), darkSvg: text(true) };
});
