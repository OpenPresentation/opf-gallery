# The style of our own graphics and backgrounds

Every drawing in OPF Graphics and OPF Backgrounds follows seven principles, so that a deck can mix them and still look as if one hand drew it.

1. **One mark per picture.** A thin sheet, a fine line or a small dot. Never two kinds together.
2. **Repeat the mark until it becomes one form:** a globe, a stack, a flight of steps, a wave. Never separate pieces in a row.
3. **Step evenly from light to dark.** Each repeat is one shade stronger. The strongest is the nearest or the top one.
4. **One viewpoint, shared curves.** Everything is seen from 30 degrees above. All folds and waves come from one set of slow curves.
5. **One color, one line width.** The deck's main color (`accent1`) does all the work, with `light1` and `dark2` as the grounds.
6. **Leave room for the words.** Backgrounds come in from the right or from below. The left half stays calm.
7. **Leave out** bars, pill shapes, shapes that fade away at the foot, objects such as boats or buildings, and glossy effects.

## Light and dark slides

PowerPoint offers four background colors in every color scheme: Light 1, Light 2, Dark 2 and Dark 1. Every drawing works on all four. It exists twice: the light version (`svg`) for the two light colors, and the dark version (`darkSvg`) for the two dark ones, with lines and dots in `light1`. The first shape of a background is the slide's own background color, so `artworkOn` in `lib/artwork-colors.mjs` can put it on any of the four.

## Convert to Shape

PowerPoint can turn a picture into shapes that people recolor and take apart. A drawing must look the same afterwards. Three things break that, and the drawing kit avoids them:

- **Round glows.** PowerPoint turns a radial gradient into one solid color. The light of a dark background runs from corner to corner instead.
- **Parts outside the picture.** PowerPoint brings them back, so every path is cut at the edge (`scripts/stock-trim.mjs`).
- **Gradients in drawing units.** PowerPoint stretches them over the shape. Ours always run from corner to corner of the shape's own box.

A test checks all three. After a change to the drawing kit, convert the drawings in PowerPoint again and compare.

## Where it lives

| File | Holds |
|---|---|
| `scripts/stock-draw.mjs` | The marks, tones, viewpoint and line width |
| `scripts/stock-trim.mjs` | The cut at the edge of the drawing |
| `scripts/stock-forms.mjs` | The forms, each for all three marks |
| `scripts/stock-surfaces.mjs` | The slow curves of folds and waves |
| `scripts/stock-graphics.mjs`, `scripts/stock-backgrounds.mjs` | The lists, with names, descriptions and tags |

To add a drawing, add a form and list it: it then exists in sheets, lines and dots, each for light and for dark slides. Run `pnpm build:stock-graphics` and look at the results in at least three color schemes. A published drawing that goes away gets a row in `data/graphic-redirects.json`.
