/**
 * Font size for text inside a slide preview (`.slide` is a size container).
 *
 * The preview mockups are drawn for a card about `nominalWidth` px wide. The size is capped at `px` and shrinks with the
 * card (`cqw` is 1% of the `.slide` width, floored at 60% of `px`), so a headline that fits a 300 px card on desktop
 * still fits when the same card is 160 px wide on a phone.
 */
export function slideFont(px: number, nominalWidth = 300): string {
  return `clamp(${(px * 0.6).toFixed(1)}px, ${((px / nominalWidth) * 100).toFixed(2)}cqw, ${px}px)`;
}
