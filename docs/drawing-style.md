# The style of our own graphics and backgrounds

Every drawing in OPF Graphics and OPF Backgrounds follows seven principles, so that a deck can mix them and still look as if one hand drew it.

1. **One mark per picture.** A thin sheet, a fine line or a small dot. Never two kinds together.
2. **Repeat the mark until it becomes one form:** a globe, a stack, a flight of steps, a wave. Never separate pieces in a row.
3. **Step evenly from light to dark.** Each repeat is one shade stronger. The strongest is the nearest or the top one.
4. **One viewpoint, shared curves.** Everything is seen from 30 degrees above. All folds and waves come from one set of slow curves.
5. **One color, one line width.** The deck's main color (`accent1`) does all the work, with `light1` and `dark2` as the grounds.
6. **Leave room for the words.** Backgrounds come in from the right or from below. The left half stays calm.
7. **Leave out** bars, pill shapes, shapes that fade away at the foot, objects such as boats or buildings, and glossy effects.

## Where it lives

| File | Holds |
|---|---|
| `scripts/stock-draw.mjs` | The marks, tones, viewpoint and line width |
| `scripts/stock-forms.mjs` | The forms, each for all three marks |
| `scripts/stock-surfaces.mjs` | The slow curves of folds and waves |
| `scripts/stock-graphics.mjs`, `scripts/stock-backgrounds.mjs` | The lists, with names, descriptions and tags |

To add a drawing, add a form and list it: it then exists in sheets, lines and dots, and a background also in light and dark. Run `pnpm build:stock-graphics` and look at the results in at least three color schemes. A published drawing that goes away gets a row in `data/graphic-redirects.json`.
