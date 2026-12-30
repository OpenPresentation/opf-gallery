// The color tokens of the stock graphics ("{accent1}"): replaced by the colors of an OPF color scheme. Used by the build and the browser.
export const ARTWORK_SLOTS = ["accent1", "accent2", "accent3", "accent4", "light1", "light2", "dark1", "dark2"];

/** @param {string} svg @param {Record<string, unknown>} scheme */
export function colorArtwork(svg, scheme) {
  return svg.replace(/\{(\w+)\}/g, (_, slot) => {
    const color = ARTWORK_SLOTS.includes(slot) ? scheme[slot] : undefined;
    if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) throw new Error(`No color for ${slot}`);
    return color;
  });
}

/** The four background colors of a slide, as PowerPoint names them. OPF's `design.variant` takes the same ids. */
export const GROUNDS = [{ id: "light1", name: "Light 1" }, { id: "light2", name: "Light 2" }, { id: "dark2", name: "Dark 2" }, { id: "dark1", name: "Dark 1" }];
export const isDarkGround = (/** @type {string} */ ground) => ground.startsWith("dark");

/**
 * The drawing for one of those background colors: the light or the dark version, and a background with that color behind it.
 * @param {{ kind: string, svg: string, darkSvg: string }} drawing @param {string} ground
 */
export function artworkOn({ kind, svg, darkSvg }, ground) {
  const text = isDarkGround(ground) ? darkSvg : svg;
  return kind === "background" ? text.replace(/(<rect [^>]*fill=")\{\w+\}/, `$1{${ground}}`) : text;
}

/**
 * The drawing as OPF's `drawing` (0.40): its light and dark version, colored by name, so it follows the color scheme and the background
 * color of its slide. The slide's own background shows behind it, so a background leaves its first rectangle out.
 * @param {{ kind: string, svg: string, darkSvg: string }} drawing
 */
export function themeDrawing({ kind, svg, darkSvg }) {
  const named = (/** @type {string} */ text) => (kind === "background" ? text.replace(/<rect [^>]*fill="\{\w+\}"\/>/, "") : text)
    .replace(/<metadata>.*?<\/metadata>/, "").replace(' id="screen"', "").replace(/\{(\w+)\}/g, "var(--$1)");
  return { light: named(svg), dark: named(darkSvg) };
}
