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
