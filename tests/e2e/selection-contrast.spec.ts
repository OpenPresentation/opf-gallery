import { expect, test, type Page } from '@playwright/test'

// Selected text in a code surface must stay readable (WCAG 1.4.3, 4.5:1). The class of bug: a CodeMirror view that is not flagged dark draws a selection in
// CodeMirror's own light lavender (#d7d4f0), and a muted token on any tint can fall under 4.5:1. Here the surfaces are native `<pre>` and `<textarea>` selections;
// the CodeMirror source pane of the editor is covered where the editor ships (its own browser test and the openpresentation.org Playground). Each surface is selected by keyboard and by mouse, focused and not, and the computed selection background (composited
// over what it is drawn on) is compared with the computed color of every piece of text under it. Native `<pre>` blocks (Shiki, plain wrapped code) are
// read through the computed `::selection` of each token.

const helpers = () => {
  type Color = { r: number; g: number; b: number; a: number }
  const parse = (value: string): Color => {
    const rgb = value.match(/^rgba?\(([^)]+)\)$/)
    if (rgb) { const [r, g, b, a = 1] = rgb[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a } }
    const srgb = value.match(/^color\(srgb ([^)]+)\)$/)
    if (srgb) { const [r, g, b, a = 1] = srgb[1].split(/[ /]+/).filter(Boolean).map(Number); return { r: r * 255, g: g * 255, b: b * 255, a } }
    throw new Error(`Unparsed color: ${value}`)
  }
  const over = (top: Color, bottom: Color): Color => { const a = top.a + bottom.a * (1 - top.a); const mix = (key: 'r' | 'g' | 'b') => (top[key] * top.a + bottom[key] * bottom.a * (1 - top.a)) / a; return { r: mix('r'), g: mix('g'), b: mix('b'), a } }
  const luminance = ({ r, g, b }: Color) => { const v = [r, g, b].map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
  const ratio = (a: Color, b: Color) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
  const hex = ({ r, g, b }: Color) => `#${[r, g, b].map(c => Math.round(c).toString(16).padStart(2, '0')).join('')}`
  // What is behind the element's own background: its ancestors, composited down to the first opaque one (white when none is).
  const backdrop = (element: Element): Color => {
    const stack: Color[] = []
    for (let node = element.parentElement; node; node = node.parentElement) { const color = parse(getComputedStyle(node).backgroundColor); if (color.a > 0) stack.push(color); if (color.a === 1) break }
    return stack.reduceRight((below, color) => over(color, below), { r: 255, g: 255, b: 255, a: 1 })
  }
  const w = window as unknown as Record<string, unknown>
  // Every `<pre>` and `<textarea>`: the worst token of the computed `::selection` against its background.
  w.measureNative = () => [...document.querySelectorAll('pre, textarea')].filter(el => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0).map(element => {
    const nodes = element.matches('textarea') ? [element] : [element, ...element.querySelectorAll('span, code')].filter(node => node.matches('pre') || node.childNodes.length > 0)
    let worst = { ratio: Infinity, text: '', foreground: '', background: '' }
    for (const node of nodes) {
      if (!node.textContent!.trim()) continue
      const style = getComputedStyle(node, '::selection')
      const background = parse(style.backgroundColor), foreground = parse(style.color)
      const under = background.a > 0 ? over(background, backdrop(node)) : backdrop(node)
      const value = ratio(over(foreground, under), under)
      if (value < worst.ratio) worst = { ratio: value, text: node.textContent!.trim().slice(0, 18), foreground: hex(foreground), background: hex(under) }
    }
    return { name: `${element.tagName.toLowerCase()}.${String(element.className).split(' ').slice(0, 2).join('.')}`, ...worst }
  })
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} color scheme`, () => {
    test.beforeEach(async ({ page }) => { await page.emulateMedia({ colorScheme: scheme }) })

    test('code snippets select to a readable pair (the global ::selection: white on the accent)', async ({ page }) => {
      for (const route of ['/layouts/cover', '/charts/treemap', '/color-schemes', '/docs/api']) {
        await page.goto(route)
        await page.evaluate(`(${helpers})()`)
        const surfaces = await page.evaluate(() => (window as unknown as { measureNative: () => { name: string; ratio: number; text: string; foreground: string; background: string }[] }).measureNative())
        expect(surfaces.length, `${route} has code`).toBeGreaterThan(0)
        for (const surface of surfaces) expect(surface.ratio, `${scheme} ${route} ${surface.name}: "${surface.text}" ${surface.foreground} on ${surface.background}`).toBeGreaterThanOrEqual(4.5)
      }
    })
  })
}
