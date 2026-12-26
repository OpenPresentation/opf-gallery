// The small graphics: corners, dividers, accents, arrows, frames and pictures.
import { TAU, circle, curve, graphic, leaf, line, n, opacity, path, polar, polygon, range, rect, ring, round, seeded, wave } from "./stock-draw.mjs";

/** The line that a picture stands on. */
const floor = rect(20, 438, 600, 8, "{dark1}", ' rx="4"');
/** A closed shape with a gently uneven edge. */
const contourShape = (cx, cy, r, seed) => curve(range(12).map((i) => polar(cx, cy, r * (1 + 0.12 * Math.sin((i / 12) * TAU * 2 + seed) + 0.07 * Math.sin((i / 12) * TAU * 3 + seed * 2)), i / 12)), true);

export const graphics = [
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
  graphic("corner-leaves", "Corner leaves", "corner", 480, 480, "A spray of leaves that grows out of the lower right corner.", ["leaves", "organic", "nature"],
    [[0.52, 400, "{accent2}", 0.55], [0.565, 440, "{accent1}", 1], [0.61, 390, "{accent4}", 0.8], [0.655, 440, "{accent2}", 1], [0.7, 390, "{accent1}", 0.65], [0.74, 330, "{accent4}", 0.55]].map(([turn, length, fill, o]) => {
      const tip = polar(480, 480, length * 0.86, turn);
      return leaf(480, 480, length, 78, turn, fill, opacity(o)) + line(`M480 480L${n(tip[0])} ${n(tip[1])}`, "{light1}", 3, ' stroke-linecap="round" opacity="0.55"');
    }).join("")),
  graphic("corner-dots", "Corner dots", "corner", 480, 480, "Dots that shrink as they leave the upper right corner.", ["dots", "halftone"],
    range(12).flatMap((column) => range(12).map((row) => {
      const [x, y] = [460 - column * 40, 20 + row * 40];
      const size = 17 * (1 - Math.hypot(480 - x, y) / 470);
      return size > 1.5 ? circle(x, y, size, (column + row) % 4 === 3 ? "{accent2}" : "{accent1}") : "";
    })).join("")),
  graphic("corner-triangles", "Corner triangles", "corner", 480, 480, "Triangles set edge to edge in the lower right corner.", ["triangles", "geometric"],
    range(4).flatMap((column) => range(4).filter((row) => row + column >= 3).map((row) => {
      const [x, y, k] = [column * 120, row * 120, row * 2 + column];
      const lower = polygon([[x + 120, y], [x + 120, y + 120], [x, y + 120]], ["{accent1}", "{accent3}", "{accent2}"][k % 3]);
      return lower + (row + column > 3 ? polygon([[x, y], [x + 120, y], [x, y + 120]], ["{accent2}", "{accent4}", "{accent1}"][k % 3], opacity(0.7)) : "");
    })).join("")),
  graphic("corner-stripes", "Corner stripes", "corner", 480, 480, "Slanted bars of different widths across the upper right corner.", ["stripes", "geometric", "bold"],
    [[20, 60, "{accent2}", 0.45], [104, 16, "{accent4}", 1], [146, 92, "{accent1}", 1], [264, 20, "{accent2}", 1], [308, 172, "{accent3}", 1]].map(([start, width, fill, o]) =>
      polygon([[start, 0], [start + width, 0], [480, 480 - start - width], [480, 480 - start]], fill, opacity(o))).join("")),
  graphic("corner-tiles", "Corner tiles", "corner", 480, 480, "Tiles with quarter circles, stacked into the lower right corner.", ["tiles", "geometric", "circles"],
    [[2, 0, 0], [1, 1, 1], [2, 1, 2], [0, 2, 3], [1, 2, 0], [2, 2, 1]].map(([column, row, turn], at) => {
      const [x, y, s] = [column * 160, row * 160, 160];
      const [ground, front] = [["{accent1}", "{accent2}"], ["{accent4}", "{accent1}"], ["{accent2}", "{light2}"], ["{accent3}", "{accent4}"], ["{light2}", "{accent1}"], ["{accent1}", "{accent4}"]][at];
      const quarter = [`M${x} ${y}H${x + s}A${s} ${s} 0 0 1 ${x} ${y + s}Z`, `M${x + s} ${y}V${y + s}A${s} ${s} 0 0 1 ${x} ${y}Z`, `M${x + s} ${y + s}H${x}A${s} ${s} 0 0 1 ${x + s} ${y}Z`, `M${x} ${y + s}V${y}A${s} ${s} 0 0 1 ${x + s} ${y + s}Z`][turn];
      return rect(x, y, s, s, ground) + path(quarter, front);
    }).join("")),
  graphic("corner-ribbons", "Corner ribbons", "corner", 480, 480, "Ribbons that sweep around the lower right corner side by side.", ["ribbons", "curves"],
    range(6).map((i) => line(`M${70 + i * 58} 480C${130 + i * 52} ${330 + i * 18} ${290 + i * 26} ${330 + i * 12} 480 ${90 + i * 62}`, ["{accent1}", "{accent2}", "{accent4}"][i % 3], 26, opacity(n(0.5 + i * 0.1)))).join("")),
  graphic("corner-sun", "Corner sun", "corner", 480, 480, "A quarter sun with long rays in the upper right corner.", ["sun", "rays", "energy"],
    range(9).map((i) => polygon([polar(480, 0, 190, 0.25 + (i + 0.22) / 36), polar(480, 0, i % 2 ? 370 : 450, 0.25 + (i + 0.5) / 36), polar(480, 0, 190, 0.25 + (i + 0.78) / 36)], i % 2 ? "{accent2}" : "{accent1}")).join("") + circle(480, 0, 160, "{accent4}")),
  graphic("zigzag-divider", "Zigzag divider", "divider", 960, 96, "A crisp zigzag with a lighter echo below it.", ["zigzag", "line"],
    [[58, "{accent2}", 0.6], [34, "{accent1}", 1]].map(([y, stroke, o]) => line(`M12 ${y + 16}${range(26).map((i) => `L${n(48 + i * 36)} ${i % 2 ? y + 16 : y - 16}`).join("")}`, stroke, 7, `${round}${opacity(o)}`)).join("")),
  graphic("leaf-divider", "Leaf divider", "divider", 960, 96, "A stem with leaves on both sides that meet in the middle.", ["leaves", "organic", "line"],
    line("M40 48H920", "{accent1}", 4, round) + range(18).map((i) => { const x = 80 + i * 46 + (i > 8 ? 18 : 0); const out = i > 8; return leaf(x, 48, 46, 17, out ? 0.92 : 0.58, "{accent1}") + leaf(x, 48, 46, 17, out ? 0.08 : 0.42, "{accent2}"); }).join("") + circle(480, 48, 11, "{accent4}")),
  graphic("diamond-divider", "Diamond divider", "divider", 960, 96, "Two thin lines that part for three diamonds.", ["diamonds", "classic", "line"],
    line("M20 48H380M580 48H940", "{accent1}", 4, round) + [[428, 18, "{accent2}"], [480, 32, "{accent1}"], [532, 18, "{accent2}"]].map(([x, r, fill]) => polygon([[x, 48 - r], [x + r, 48], [x, 48 + r], [x - r, 48]], fill)).join("")),
  graphic("ruler-divider", "Ruler divider", "divider", 960, 96, "Tick marks as on a ruler, with a taller one at every fifth step.", ["ticks", "technical", "line"],
    line("M20 76H940", "{accent1}", 4, round) + range(47).map((i) => line(`M${20 + i * 20} 76V${i % 10 === 0 ? 20 : i % 5 === 0 ? 38 : 56}`, i % 10 === 0 ? "{accent2}" : "{accent1}", i % 5 === 0 ? 5 : 3, ' stroke-linecap="round"')).join("")),
  graphic("chevron-divider", "Chevron divider", "divider", 960, 96, "Chevrons that point ahead and grow stronger on the way.", ["arrows", "direction", "progress"],
    range(20).map((i) => line(`M${30 + i * 46} 24L${54 + i * 46} 48L${30 + i * 46} 72`, i % 5 === 4 ? "{accent2}" : "{accent1}", 9, `${round}${opacity(n(0.25 + (i / 19) * 0.75))}`)).join("")),
  graphic("dash-divider", "Dash divider", "divider", 960, 96, "Pills of different lengths in one row.", ["dashes", "playful", "line"],
    (() => { let x = 20; return [90, 30, 150, 60, 30, 120, 30, 90, 60, 120].map((w, i) => { const pill = rect(x, 39, w, 18, ["{accent1}", "{accent4}", "{accent2}"][i % 3], ' rx="9"'); x += w + 15.5; return pill; }).join(""); })()),
  graphic("pulse-divider", "Pulse divider", "divider", 960, 96, "A flat line with one strong beat, as on a heart monitor.", ["pulse", "health", "line"],
    line("M20 48H380L402 34L424 48H444L466 10L496 86L520 30L536 48H562L586 38L606 48H940", "{accent1}", 6, round) + circle(20, 48, 9, "{accent2}") + circle(940, 48, 9, "{accent2}")),
  graphic("link-divider", "Link divider", "divider", 960, 96, "Rings joined as links in a chain.", ["chain", "circles", "together"],
    range(17).map((i) => ring(64 + i * 52, 48, 32, i % 2 ? "{accent2}" : "{accent1}", 7)).join("")),
  graphic("quote-marks", "Quote marks", "accent", 480, 480, "A pair of large quotation marks to open a quote.", ["quote", "testimonial"],
    [[40, "{accent1}"], [256, "{accent2}"]].map(([x, fill]) => path(`M${x + 180} 96C${x + 70} 120 ${x} 200 ${x} 306A92 92 0 1 0 ${x + 92} 214C${x + 96} 180 ${x + 130} 150 ${x + 184} 138Z`, fill)).join("")),
  graphic("sparkles", "Sparkles", "accent", 480, 480, "Four stars with soft points. For something new or improved.", ["stars", "new", "magic"],
    [[200, 260, 180, "{accent1}"], [384, 110, 92, "{accent2}"], [400, 384, 66, "{accent4}"], [84, 82, 50, "{accent2}"]].map(([x, y, r, fill]) => { const k = r * 0.14; return path(`M${x} ${y - r}Q${n(x + k)} ${n(y - k)} ${x + r} ${y}Q${n(x + k)} ${n(y + k)} ${x} ${y + r}Q${n(x - k)} ${n(y + k)} ${x - r} ${y}Q${n(x - k)} ${n(y - k)} ${x} ${y - r}Z`, fill); }).join("")),
  graphic("marker-underline", "Marker underline", "accent", 960, 160, "A quick double stroke of a marker to put under a key word.", ["underline", "hand-drawn", "emphasis"],
    path("M24 66C260 30 610 16 930 34C938 35 940 50 930 52C640 48 300 62 40 92C20 94 12 70 24 66Z", "{accent1}") + path("M210 118C420 92 640 86 846 92C854 93 854 106 846 107C640 106 430 116 226 138C208 140 200 121 210 118Z", "{accent2}")),
  graphic("hand-drawn-ring", "Hand-drawn ring", "accent", 960, 480, "A loose ring, as if drawn with a pen, to circle a number or a word.", ["circle", "hand-drawn", "emphasis"],
    line("M620 52C390 10 90 70 60 230C32 392 330 452 560 436C780 420 916 330 896 214C876 92 640 34 350 62", "{accent1}", 14, round) + line("M700 74C850 112 930 170 918 250", "{accent2}", 7, `${round}${opacity(0.8)}`)),
  graphic("seal", "Seal", "accent", 480, 480, "A round seal with a wavy edge and room for a number or a short word.", ["badge", "award", "label"],
    path(curve(range(96).map((i) => polar(240, 240, i % 4 < 2 ? 218 : 200, i / 96)), true), "{accent1}") + ring(240, 240, 172, "{light1}", 5) + ring(240, 240, 156, "{light1}", 3, ' stroke-dasharray="2 12" stroke-linecap="round"')),
  graphic("laurel-wreath", "Laurel wreath", "accent", 480, 480, "Two laurel branches around an open middle. For awards and results.", ["award", "winner", "leaves"],
    [1, -1].map((side) => {
      const at = (turn) => { const [x, y] = polar(240, 236, 168, turn); return [side > 0 ? x : 480 - x, y]; };
      const turned = (turn) => (side > 0 ? turn : 0.5 - turn);
      const branch = line(curve(range(9).map((i) => at(0.235 - i * 0.049))), "{accent1}", 6, round);
      return branch + range(8).map((i) => { const turn = 0.205 - i * 0.046; const [x, y] = at(turn); return leaf(x, y, 74, 24, turned(turn - 0.18), "{accent1}") + leaf(x, y, 66, 22, turned(turn - 0.36), "{accent2}"); }).join("");
    }).join("")),
  graphic("confetti", "Confetti", "accent", 640, 480, "Loose paper pieces that fall from the top. For good news.", ["celebrate", "party", "launch"],
    (() => { const next = seeded(11); return range(70).map((i) => {
      const [x, y] = [30 + ((i * 0.618034) % 1) * 580, 24 + (i / 70) ** 1.35 * 430];
      const fill = ["{accent1}", "{accent2}", "{accent4}", "{accent3}"][i % 4];
      const turn = Math.round(next() * 180);
      if (i % 5 === 0) return circle(x, y, 7 + next() * 4, fill);
      if (i % 5 === 1) return line(`M${n(x - 20)} ${n(y)}q10 -16 20 0t20 0`, fill, 6, `${round} transform="rotate(${turn} ${n(x)} ${n(y)})"`);
      return rect(x - 11, y - 6, 22, 12, fill, ` rx="2" transform="rotate(${turn} ${n(x)} ${n(y)})"`);
    }).join(""); })()),
  graphic("soft-shape", "Soft shape", "accent", 480, 480, "Two soft shapes, one over the other. A ground for an icon or a number.", ["organic", "shape", "ground"],
    path(contourShape(252, 250, 176, 1.1), "{accent2}", opacity(0.35)) + path(contourShape(226, 232, 164, 3.4), "{accent1}")),
  graphic("curved-arrow", "Curved arrow", "arrow", 480, 480, "An arrow that swings up and over to the right.", ["direction", "next", "pointer"],
    line("M64 396C70 220 190 128 384 146", "{accent1}", 24, round) + line("M306 62L396 147L298 226", "{accent1}", 24, round)),
  graphic("loop-arrow", "Loop arrow", "arrow", 640, 480, "An arrow with one loop on its way. For iteration or a detour.", ["loop", "iterate", "pointer"],
    line("M50 370C230 400 392 320 384 190C378 96 250 92 246 190C242 300 400 356 570 236", "{accent2}", 20, round) + line("M480 214L574 233L546 326", "{accent2}", 20, round) + circle(50, 370, 22, "{accent1}")),
  graphic("bold-arrow", "Bold arrow", "arrow", 640, 480, "A heavy arrow built from three chevrons.", ["direction", "forward", "bold"],
    [[40, "{accent2}", 0.5], [200, "{accent2}", 1], [360, "{accent1}", 1]].map(([x, fill, o]) => polygon([[x, 80], [x + 100, 80], [x + 230, 240], [x + 100, 400], [x, 400], [x + 130, 240]], fill, opacity(o))).join("")),
  graphic("split-arrow", "Split arrow", "arrow", 640, 480, "One line that parts into two arrows. For a choice between options.", ["choice", "options", "decision"],
    line("M230 240C340 240 330 370 440 370H560M506 316L564 370L506 424", "{accent2}", 20, round) + line("M50 240H230C340 240 330 110 440 110H560M506 56L564 110L506 164", "{accent1}", 20, round) + circle(50, 240, 24, "{accent4}")),
  graphic("rising-arrow", "Rising arrow", "arrow", 640, 480, "An arrow that climbs in steps toward the upper right.", ["growth", "up", "progress"],
    line("M50 410L200 290L290 350L430 190L560 80", "{accent1}", 22, round) + line("M452 68L566 74L560 188", "{accent1}", 22, round) + [[200, 290], [290, 350], [430, 190]].map(([x, y]) => circle(x, y, 20, "{accent2}") + circle(x, y, 8, "{light1}")).join("")),
  graphic("bracket-frame", "Bracket frame", "frame", 960, 540, "Four corner brackets around an open middle. For a photo or a key message.", ["brackets", "focus", "photo"],
    line("M20 150V20H150M810 520H940V390", "{accent1}", 16, round) + line("M810 20H940V150M150 520H20V390", "{accent2}", 16, round)),
  graphic("offset-frame", "Offset frame", "frame", 960, 540, "Two thin frames, one shifted behind the other.", ["lines", "photo", "editorial"],
    `<rect x="44" y="44" width="896" height="476" fill="none" stroke="{accent2}" stroke-width="8"/><rect x="20" y="20" width="896" height="476" fill="none" stroke="{accent1}" stroke-width="8"/>`),
  graphic("ticket-frame", "Ticket frame", "frame", 960, 540, "A frame with scooped corners and a dotted line inside.", ["classic", "certificate", "invitation"],
    line("M80 16H880A64 64 0 0 0 944 80V460A64 64 0 0 0 880 524H80A64 64 0 0 0 16 460V80A64 64 0 0 0 80 16Z", "{accent1}", 10) + line("M104 44H856A78 78 0 0 0 916 104V436A78 78 0 0 0 856 496H104A78 78 0 0 0 44 436V104A78 78 0 0 0 104 44Z", "{accent2}", 5, ' stroke-dasharray="0.1 14" stroke-linecap="round"')),
  graphic("arch-frame", "Arch frame", "frame", 480, 600, "Nested arches, open in the middle. For a portrait.", ["arch", "portrait", "photo"],
    [[20, "{accent1}", 14], [52, "{accent2}", 8], [78, "{accent4}", 5]].map(([gap, stroke, width]) => line(`M${gap} 584V240A${240 - gap} ${240 - gap} 0 0 1 ${480 - gap} 240V584`, stroke, width, round)).join("") + line("M12 586H468", "{accent1}", 14, round)),
  graphic("ring-frame", "Ring frame", "frame", 480, 480, "Broken rings around an open middle. For a portrait or one big number.", ["circle", "portrait", "number"],
    [[222, "{accent1}", 16, 0.02, 0.4], [222, "{accent2}", 16, 0.46, 0.74], [222, "{accent4}", 16, 0.8, 0.96], [190, "{accent1}", 5, 0.3, 0.9]].map(([r, stroke, width, from, to]) => { const [a, b] = [polar(240, 240, r, from), polar(240, 240, r, to)]; return line(`M${n(a[0])} ${n(a[1])}A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${n(b[0])} ${n(b[1])}`, stroke, width, round); }).join("")),
  graphic("rising-columns", "Rising columns", "picture", 640, 480, "Five columns, each taller than the last, with a line above them. For growth.", ["chart", "growth", "results"],
    [120, 170, 150 + 80, 290, 350].map((h, i) => rect(56 + i * 110, 438 - h, 78, h, i === 4 ? "{accent1}" : "{accent2}", ` rx="8"${opacity(i === 4 ? 1 : n(0.4 + i * 0.13))}`)).join("") + line("M95 268L205 218L315 158L425 98L520 44", "{accent4}", 9, round) + line("M462 32L526 40L506 100", "{accent4}", 9, round) + floor),
  graphic("ring-chart", "Ring chart", "picture", 640, 480, "A ring in four parts, with one part pulled out. For shares of a whole.", ["chart", "share", "parts"],
    [[0.02, 0.36, "{accent2}"], [0.36, 0.58, "{accent3}"], [0.58, 0.74, "{accent4}"], [0.74, 1.02, "{accent1}"]].map(([from, to, fill], i) => {
      const [cx, cy] = i === 3 ? polar(320, 250, 26, 0.88) : [320, 250];
      const [a, b, c, d] = [polar(cx, cy, 196, from + 0.006), polar(cx, cy, 196, to - 0.006), polar(cx, cy, 104, to - 0.012), polar(cx, cy, 104, from + 0.012)].map(([x, y]) => `${n(x)} ${n(y)}`);
      return path(`M${a}A196 196 0 0 1 ${b}L${c}A104 104 0 0 0 ${d}Z`, fill);
    }).join("")),
  graphic("funnel", "Funnel", "picture", 640, 480, "A funnel in four bands with dots that run in and one that comes out. For sales or hiring.", ["sales", "conversion", "process"],
    range(4).map((i) => polygon([[120 + i * 45, 116 + i * 74], [520 - i * 45, 116 + i * 74], [484 - i * 45, 178 + i * 74], [156 + i * 45, 178 + i * 74]], ["{accent1}", "{accent2}", "{accent3}", "{accent4}"][i])).join("") + [[190, 62], [262, 30], [322, 74], [390, 36], [452, 70]].map(([x, y], i) => circle(x, y, 17, i % 2 ? "{accent2}" : "{accent1}")).join("") + circle(320, 440, 22, "{accent1}")),
  graphic("three-circles", "Three circles", "picture", 640, 480, "Three circles that share a middle. For what different things have in common.", ["venn", "overlap", "together"],
    [[320, 168, "{accent1}"], [234, 308, "{accent2}"], [406, 308, "{accent4}"]].map(([x, y, fill]) => circle(x, y, 148, fill, opacity(0.62))).join("") + circle(320, 262, 34, "{light1}")),
  graphic("hub-and-spokes", "Hub and spokes", "picture", 640, 480, "One large point joined to eight others. For a network or a platform.", ["network", "platform", "connected"],
    range(8).map((i) => { const [x, y] = polar(320, 240, i % 2 ? 182 : 196, i / 8 + 0.02); return line(`M320 240L${n(x)} ${n(y)}`, "{accent3}", 6, opacity(0.6)) + circle(x, y, i % 2 ? 24 : 34, ["{accent2}", "{accent4}", "{accent1}"][i % 3]); }).join("") + circle(320, 240, 74, "{accent1}") + ring(320, 240, 48, "{light1}", 7)),
  graphic("pyramid-layers", "Pyramid layers", "picture", 640, 480, "A pyramid in four layers. For priorities or levels.", ["levels", "hierarchy", "foundation"],
    range(4).map((i) => { const [top, bottom] = [40 + i * 102, 130 + i * 102]; const half = (y) => (y - 40) * 0.66; return polygon([[320 - half(top), top], [320 + half(top), top], [320 + half(bottom), bottom], [320 - half(bottom), bottom]], ["{accent4}", "{accent2}", "{accent1}", "{accent3}"][i]) + polygon([[320, top], [320 + half(top), top], [320 + half(bottom), bottom], [320, bottom]], "{dark1}", opacity(0.12)); }).join("")),
  graphic("cycle-arrows", "Cycle arrows", "picture", 640, 480, "Three arrows that chase each other in a circle. For a process that repeats.", ["cycle", "process", "repeat"],
    range(3).map((i) => {
      const from = i / 3 + 0.02; const to = from + 0.24; const stroke = ["{accent1}", "{accent2}", "{accent4}"][i];
      const [a, b] = [polar(320, 240, 160, from), polar(320, 240, 160, to)];
      return line(`M${n(a[0])} ${n(a[1])}A160 160 0 0 1 ${n(b[0])} ${n(b[1])}`, stroke, 44) + polygon([polar(320, 240, 212, to - 0.004), polar(320, 240, 160, to + 0.075), polar(320, 240, 108, to - 0.004)], stroke);
    }).join("")),
  graphic("team-tree", "Team tree", "picture", 640, 480, "One person above three teams, joined by lines. For structure and roles.", ["organization", "team", "structure"],
    line("M320 176V250M120 306V250H520V306M320 250V306", "{accent3}", 7, round) + [[320, 92, 1.25, "{accent1}"], [120, 366, 1, "{accent2}"], [320, 366, 1, "{accent2}"], [520, 366, 1, "{accent2}"]].map(([x, y, s, fill]) => circle(x, y, 66 * s, fill) + circle(x, y - 16 * s, 19 * s, "{light1}") + path(`M${n(x - 34 * s)} ${n(y + 38 * s)}A34 34 0 0 1 ${n(x + 34 * s)} ${n(y + 38 * s)}Z`, "{light1}")).join("")),
  graphic("milestone-path", "Milestone path", "picture", 640, 480, "A winding path with four stops and a flag at the end. For a plan or a roadmap.", ["roadmap", "plan", "timeline"],
    line("M50 420C260 440 330 380 250 320C170 262 200 214 330 220C490 228 540 172 520 96", "{accent2}", 34, `${round}${opacity(0.45)}`) + line("M50 420C260 440 330 380 250 320C170 262 200 214 330 220C490 228 540 172 520 96", "{accent1}", 5, ' stroke-dasharray="2 18" stroke-linecap="round"') + [[50, 420], [262, 330], [330, 220]].map(([x, y]) => circle(x, y, 26, "{accent1}") + circle(x, y, 11, "{light1}")).join("") + line("M520 100V20", "{dark1}", 8, round) + path("M524 22L604 46L524 72Z", "{accent4}") + circle(520, 104, 20, "{accent1}")),
  graphic("browser-window", "Browser window", "picture", 640, 480, "A plain browser window with a picture, lines of text and a button. For a site or an app.", ["website", "app", "product"],
    rect(40, 50, 560, 380, "{light2}", ' rx="18"') + path("M40 110V68A18 18 0 0 1 58 50H582A18 18 0 0 1 600 68V110Z", "{accent1}") + [74, 102, 130].map((x) => circle(x, 80, 8, "{light1}")).join("") + rect(170, 68, 396, 24, "{light1}", ' rx="12" opacity="0.35"') +
      rect(72, 142, 236, 256, "{accent2}", ' rx="10"') + circle(244, 202, 26, "{accent4}") + path("M72 388V340L146 256L204 326L236 292L308 364V388A10 10 0 0 1 298 398H82A10 10 0 0 1 72 388Z", "{accent1}") + [[150, 220], [188, 220], [226, 180], [264, 120]].map(([y, w], i) => rect(340, y, w, i ? 14 : 22, i ? "{accent3}" : "{dark1}", ` rx="7"${i ? opacity(0.45) : ""}`)).join("") + rect(340, 334, 140, 48, "{accent1}", ' rx="24"')),
  graphic("open-envelope", "Open envelope", "picture", 640, 480, "An open envelope with a letter coming out. For news, invitations and contact.", ["mail", "message", "contact"],
    polygon([[90, 220], [320, 50], [550, 220]], "{accent3}") + rect(150, 84, 340, 280, "{light2}", ' rx="10"') + [[124, 200, "{accent1}", 1], [160, 268, "{accent3}", 0.4], [190, 268, "{accent3}", 0.4], [220, 180, "{accent3}", 0.4]].map(([y, w, fill, o]) => rect(186, y, w, 14, fill, ` rx="7"${opacity(o)}`)).join("") +
      path("M90 220L320 356L550 220V420A16 16 0 0 1 534 436H106A16 16 0 0 1 90 420Z", "{accent1}") + path("M96 432L290 300Q320 282 350 300L544 432A16 16 0 0 1 534 436H106A16 16 0 0 1 96 432Z", "{accent2}")),
  graphic("document-stack", "Document stack", "picture", 640, 480, "Three sheets, one with a chart and lines of text. For reports and research.", ["report", "research", "paper"],
    `<g transform="rotate(-9 300 250)">${rect(170, 56, 280, 380, "{accent2}", ' rx="14"')}</g><g transform="rotate(6 340 250)">${rect(190, 50, 280, 380, "{accent4}", ' rx="14"')}</g>` + rect(178, 48, 284, 388, "{light2}", ' rx="14"') + rect(178, 48, 284, 388, "none", ' rx="14" stroke="{accent1}" stroke-width="6"') + rect(212, 86, 150, 20, "{accent1}", ' rx="8"') +
      [40, 74, 58, 104].map((h, i) => rect(216 + i * 56, 254 - h, 36, h, i === 3 ? "{accent1}" : "{accent2}", ' rx="4"')).join("") + [286, 316, 346, 376].map((y, i) => rect(212, y, i === 3 ? 130 : 216, 12, "{accent3}", ' rx="6" opacity="0.45"')).join("")),
  graphic("skyline", "Skyline", "picture", 640, 480, "A row of city buildings by day. For markets, offices and places.", ["city", "building", "market"],
    circle(500, 110, 48, "{accent4}", opacity(0.8)) + [[40, 200, 90], [470, 220, 80], [240, 90, 80], [560, 280, 60]].map(([x, y, w]) => rect(x, y, w, 440 - y, "{accent2}", opacity(0.45))).join("") + [[100, 270, 96, "{accent1}"], [206, 180, 90, "{accent3}"], [306, 236, 112, "{accent1}"], [428, 150, 84, "{accent2}"], [522, 320, 80, "{accent3}"]].map(([x, y, w, fill]) =>
      rect(x, y, w, 440 - y, fill, ' rx="3"') + range(Math.floor((w - 14) / 24)).flatMap((column) => range(Math.floor((410 - y) / 34)).map((row) => (column * 3 + row * 2 + Math.round(x)) % 5 ? rect(x + 13 + column * 24, y + 18 + row * 34, 12, 18, "{light1}", opacity(0.75)) : "")).join("")).join("") + floor),
  graphic("sailboat", "Sailboat", "picture", 640, 480, "A sailboat on small waves with wind in its sails. For direction and momentum.", ["direction", "journey", "sea"],
    circle(140, 120, 46, "{accent4}", opacity(0.8)) + path("M330 60C440 130 470 230 462 322H330Z", "{accent1}") + path("M308 110C240 180 204 250 196 322H308Z", "{accent2}") + line("M319 40V352", "{dark1}", 9, round) + path("M150 346H500C490 398 450 420 410 420H230C190 420 162 392 150 346Z", "{accent3}") + path(`${curve(wave(600, 414, 11, 4, 0).map(([x, y]) => [x + 20, y]))}V450A14 14 0 0 1 606 464H34A14 14 0 0 1 20 450Z`, "{accent2}") + line(curve(wave(560, 444, 7, 4, 0.5).map(([x, y]) => [x + 40, y])), "{light1}", 5, `${round}${opacity(0.6)}`)),
  graphic("hot-air-balloon", "Hot-air balloon", "picture", 640, 480, "A striped balloon that rises past two clouds. For ambition and a fresh start.", ["rise", "launch", "ambition"],
    [[110, 300, 1], [470, 150, 0.85]].map(([x, y, s]) => path(`M${x} ${y}a${n(30 * s)} ${n(30 * s)} 0 0 1 ${n(20 * s)} ${n(-56 * s)}a${n(42 * s)} ${n(42 * s)} 0 0 1 ${n(78 * s)} ${n(-4 * s)}a${n(31 * s)} ${n(31 * s)} 0 0 1 ${n(16 * s)} ${n(60 * s)}Z`, "{accent2}", opacity(0.35))).join("") +
      path("M320 30C420 30 476 104 476 180C476 256 410 310 366 350H274C230 310 164 256 164 180C164 104 220 30 320 30Z", "{accent1}") + path("M320 30C262 50 232 110 232 180C232 252 268 306 296 350H274C230 310 164 256 164 180C164 104 220 30 320 30Z", "{accent2}") + path("M320 30C378 50 408 110 408 180C408 252 372 306 344 350H366C410 310 476 256 476 180C476 104 420 30 320 30Z", "{accent2}") + path("M320 30C346 60 356 120 356 180C356 250 340 306 332 350H308C300 306 284 250 284 180C284 120 294 60 320 30Z", "{accent4}") +
      line("M280 350L292 400M360 350L348 400", "{dark1}", 5, round) + rect(284, 398, 72, 52, "{accent3}", ' rx="9"')),
  graphic("compass", "Compass", "picture", 480, 480, "A compass with its needle toward the upper right. For strategy and direction.", ["strategy", "direction", "guide"],
    circle(240, 240, 214, "{accent1}") + circle(240, 240, 176, "{light1}") + range(24).map((i) => { const [a, b] = [polar(240, 240, 160, i / 24), polar(240, 240, i % 6 ? 146 : 128, i / 24)]; return line(`M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`, "{accent3}", i % 6 ? 4 : 9, round); }).join("") + polygon([polar(240, 240, 124, 0.875), polar(240, 240, 32, 0.125), polar(240, 240, 32, 0.625)], "{accent4}") + polygon([polar(240, 240, 124, 0.375), polar(240, 240, 32, 0.125), polar(240, 240, 32, 0.625)], "{accent2}") + circle(240, 240, 13, "{dark1}")),
  graphic("tangle-to-line", "Tangle to line", "picture", 960, 480, "A tangled line that becomes straight and clear. For making something simple.", ["clarity", "simplify", "process"],
    line("M40 250C90 70 270 60 300 190C330 330 120 400 110 270C100 150 330 110 390 230C430 330 260 420 200 330C140 230 300 90 380 170C450 250 350 400 270 310C200 220 420 160 470 230C486 252 500 240 530 240H880", "{accent1}", 11, round) + line("M830 184L888 240L830 296", "{accent1}", 11, round) + circle(40, 250, 18, "{accent2}")),
  graphic("iceberg", "Iceberg", "picture", 640, 480, "An iceberg with a small tip above the water and a large body below. For hidden effort or risk.", ["hidden", "risk", "depth"],
    polygon([[250, 170], [306, 60], [352, 96], [404, 170]], "{accent2}") + polygon([[306, 60], [352, 96], [404, 170], [330, 170]], "{accent2}", opacity(0.5)) + polygon([[306, 60], [330, 170], [250, 170]], "{light2}") + rect(20, 170, 600, 280, "{accent1}", ' rx="4" opacity="0.18"') + polygon([[176, 178], [470, 178], [510, 268], [420, 372], [330, 434], [214, 346], [150, 250]], "{accent1}") + polygon([[330, 178], [470, 178], [510, 268], [420, 372], [330, 434], [358, 290]], "{accent3}") + polygon([[176, 178], [330, 178], [358, 290], [214, 346], [150, 250]], "{accent2}", opacity(0.35)) + line(curve(wave(600, 172, 6, 6, 0).map(([x, y]) => [x + 20, y])), "{accent1}", 7, round)),
];
