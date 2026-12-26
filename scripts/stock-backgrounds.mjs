// The ready-made backgrounds. The left two thirds stay calm, because the title goes there.
import { H, TAU, W, background, circle, curve, fade, glow, leaf, line, n, opacity, path, polar, polygon, range, rect, ring, round, seeded, wave, waveArea } from "./stock-draw.mjs";

const contour = (cx, cy, r, seed) => curve(range(14).map((i) => {
  const turn = i / 14;
  return polar(cx, cy, r * (1 + 0.13 * Math.sin(turn * TAU * 2 + seed) + 0.07 * Math.sin(turn * TAU * 3 + seed * 2 + r / 160)), turn);
}), true);

export const backgrounds = [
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
  background("orbit", "Orbit", "dark", "Thin rings with a few small planets, set to the right.", ["circles", "space", "cover"],
    [150, 270, 400, 545, 705].map((r) => ring(1240, 450, r, "{light2}", 1.5, opacity(0.32))).join("") + circle(1240, 450, 62, "{accent2}") +
      [[270, 0.63, 20, "{accent1}"], [400, 0.09, 30, "{accent4}"], [545, 0.55, 16, "{light2}"], [705, 0.42, 24, "{accent2}"]].map(([r, turn, size, fill]) => circle(...polar(1240, 450, r, turn), size, fill)).join("")),
  background("side-panel", "Side panel", "light", "A solid panel on the right with one large circle cut into it.", ["panel", "geometric", "bold"],
    rect(1180, 0, 420, H, "{accent1}") + path("M1176 200H1180A250 250 0 0 1 1180 700H1176Z", "{light1}") + path("M1600 640V900H1340A260 260 0 0 1 1600 640Z", "{accent2}")),
  background("low-dawn", "Low dawn", "light", "Color that rises from the bottom edge and fades into a pale sky.", ["gradient", "calm", "plain"],
    `<defs>${fade("a", [0, 900], [0, 380], "{accent2}", 0.5, 0)}${glow("b", 1250, 1000, 700, "{accent1}", 0.5)}</defs>${rect(0, 0, W, H, "url(#a)")}${rect(0, 0, W, H, "url(#b)")}`),
  background("side-glow", "Side glow", "light", "A band of soft color down the right side.", ["gradient", "calm", "plain"],
    `<defs>${fade("a", [1600, 0], [980, 0], "{accent1}", 0.42, 0)}${glow("b", 1640, 820, 620, "{accent4}", 0.6)}</defs>${rect(0, 0, W, H, "url(#a)")}${rect(0, 0, W, H, "url(#b)")}`),
  background("squared-paper", "Squared paper", "light", "Squared paper that fades out toward the title.", ["grid", "pattern", "notes"],
    `<defs>${fade("a", [560, 0], [1300, 0], "{light1}", 1, 0)}</defs>` + line(range(41).map((i) => `M${i * 40} 0V${H}`).join("") + range(22).map((i) => `M0 ${i * 40 + 30}H${W}`).join(""), "{accent1}", 1.5, opacity(0.32)) + rect(0, 0, W, H, "url(#a)")),
  background("plus-signs", "Plus signs", "light", "Rows of small plus signs that grow stronger to the right.", ["pattern", "health", "technology"],
    range(12).map((column) => line(range(11).map((row) => { const [x, y] = [840 + column * 68 + (row % 2) * 34, 44 + row * 82]; return `M${x - 11} ${y}h22M${x} ${y - 11}v22`; }).join(""), column % 4 === 3 ? "{accent2}" : "{accent1}", 5, ` stroke-linecap="round" opacity="${n(0.1 + column * 0.07)}"`)).join("")),
  background("bottom-bands", "Bottom bands", "light", "Four flat bands of color along the bottom edge.", ["stripes", "footer", "plain"],
    [["{accent2}", 806], ["{accent4}", 830], ["{accent3}", 850], ["{accent1}", 866]].map(([fill, y], i) => rect(0, y, W, [16, 12, 8, 34][i], fill)).join("")),
  background("slant-split", "Slant split", "light", "The right side cut off at a slant in two colors.", ["geometric", "bold", "cover"],
    polygon([[1240, 0], [1600, 0], [1600, 900], [940, 900]], "{accent2}", opacity(0.35)) + polygon([[1360, 0], [1600, 0], [1600, 900], [1060, 900]], "{accent1}") + polygon([[1600, 480], [1600, 900], [1460, 900]], "{accent4}")),
  background("soft-circles", "Soft circles", "light", "Large pale circles that overlap on the right.", ["circles", "calm", "overlap"],
    [[1390, 230, 300, "{accent1}", 0.18], [1560, 560, 330, "{accent2}", 0.28], [1220, 700, 210, "{accent4}", 0.24], [1330, 480, 120, "{accent1}", 0.2]].map(([x, y, r, fill, o]) => circle(x, y, r, fill, opacity(o))).join("")),
  background("wave-lines", "Wave lines", "light", "Many thin wave lines that run along the bottom.", ["lines", "waves", "music"],
    range(15).map((i) => line(curve(wave(W, 770 + i * 5, 74 - i * 9.5, 1.5, 0.12 + i * 0.012)), i % 5 === 0 ? "{accent2}" : "{accent1}", i % 5 === 0 ? 3 : 1.6, opacity(0.6))).join("")),
  background("tile-mosaic", "Tile mosaic", "light", "Quarter circles and squares in a mosaic down the right side.", ["tiles", "geometric", "bold"],
    range(6).flatMap((row) => range(3).filter((column) => column + (row % 3) > 0).map((column) => {
      const [x, y, s, k] = [1150 + column * 150, row * 150, 150, (row * 5 + column * 3) % 4];
      const fills = ["{accent1}", "{accent2}", "{light2}", "{accent4}"];
      const shape = [`M${x} ${y}H${x + s}A${s} ${s} 0 0 1 ${x} ${y + s}Z`, `M${x + s} ${y}V${y + s}A${s} ${s} 0 0 1 ${x} ${y}Z`, `M${x + s} ${y + s}H${x}A${s} ${s} 0 0 1 ${x + s} ${y}Z`, `M${x} ${y + s}V${y}A${s} ${s} 0 0 1 ${x + s} ${y + s}Z`][(row + column * 2) % 4];
      return rect(x, y, s, s, fills[k]) + path(shape, fills[(k + 1 + (row % 2)) % 4]);
    })).join("")),
  background("facets", "Facets", "light", "Flat triangles, as on cut glass, that fill the right side.", ["triangles", "geometric", "glass"],
    range(5).flatMap((column) => range(4).flatMap((row) => {
      const p = (c, r) => [1000 + c * 150 + (r % 2 ? 62 : 0) + 24 * Math.sin(c * 2.3 + r * 1.7), r * 225 + (r === 0 || r === 4 ? 0 : 42 * Math.sin(c * 1.9 + r * 2.6))];
      const [a, b, c, d] = [p(column, row), p(column + 1, row), p(column, row + 1), p(column + 1, row + 1)];
      const shade = (k) => [["{accent1}", "{accent2}", "{accent4}"][k % 3], opacity(n(Math.min(0.9, 0.1 + column * 0.13 + (k % 4) * 0.07)))];
      return [polygon([a, b, c], ...shade(column * 2 + row)), polygon([b, d, c], ...shade(column + row * 2 + 1))];
    })).join("")),
  background("long-ribbon", "Long ribbon", "light", "One folded ribbon that crosses the lower right.", ["ribbon", "curves", "flow"],
    path("M560 900C800 900 940 760 1120 610C1300 460 1440 420 1600 440V620C1450 600 1340 640 1200 760C1130 820 1080 860 1040 900Z", "{accent1}") + path("M1040 900C1080 860 1130 820 1200 760C1340 640 1450 600 1600 620V760C1480 740 1400 780 1330 830C1300 852 1276 876 1256 900Z", "{accent2}") + path("M1256 900C1276 876 1300 852 1330 830C1400 780 1480 740 1600 760V900Z", "{accent4}")),
  background("honeycomb", "Honeycomb", "light", "Hexagons that gather in the right corner, some of them filled.", ["hexagons", "science", "pattern"],
    range(8).flatMap((column) => range(8).map((row) => {
      const [x, y] = [930 + column * 99, 24 + row * 114 + (column % 2) * 57];
      const strength = (x - 850) / 800;
      const k = (column * 7 + row * 4) % 9;
      return polygon(range(6).map((i) => polar(x, y, 58, i / 6)), k === 1 && column > 2 ? "{accent1}" : k === 5 && column > 3 ? "{accent2}" : "none", ` stroke="{accent1}" stroke-width="2.5" opacity="${n(Math.max(0.1, strength * 0.8))}"`);
    })).join("")),
  background("fern-side", "Fern side", "light", "Two tall ferns that lean in from the right edge.", ["leaves", "nature", "organic"],
    [[1500, 0, 1, "{accent1}", 0.9], [1330, 170, 0.8, "{accent2}", 0.75]].map(([x, top, s, fill, o]) => {
      const at = (t) => [x + 70 * Math.sin(t * 2.2) * s, H + 20 - t * (H - 60 - top)];
      return `<g opacity="${o}">` + line(curve(range(9).map((i) => at(i / 8))), fill, 6, round) + range(15).map((i) => { const [px, py] = at(0.12 + i * 0.06); const length = 175 * s * Math.sin(Math.PI * (0.25 + 0.72 * (i / 15))); return leaf(px, py, length, 25 * s, 0.9, fill) + leaf(px, py, length, 25 * s, 0.6, fill); }).join("") + "</g>";
    }).join("")),
  background("scattered-shapes", "Scattered shapes", "light", "Small circles, triangles and bars thinly spread along the right.", ["shapes", "playful", "pattern"],
    range(26).map((i) => {
      const [x, y] = [1570 - ((i * 0.754878) % 1) ** 1.3 * 560, 40 + ((i * 0.56984 + 0.13) % 1) * 820];
      const fill = ["{accent1}", "{accent2}", "{accent4}"][i % 3];
      const turn = ` transform="rotate(${(i * 47) % 180} ${n(x)} ${n(y)})"`;
      return [circle(x, y, 17, fill), polygon([[x, y - 22], [x + 20, y + 14], [x - 20, y + 14]], fill, turn), rect(x - 28, y - 6, 56, 12, fill, ` rx="6"${turn}`), ring(x, y, 18, fill, 7)][(i * 5 + (i >> 2)) % 4];
    }).join("")),
  background("pinstripes", "Pinstripes", "light", "Fine upright stripes that draw closer toward the right edge.", ["stripes", "classic", "lines"],
    range(30).map((i) => { const x = W - 8 - 7 * i - 0.62 * i * i; return line(`M${n(x)} 0V${H}`, i % 6 === 0 ? "{accent2}" : "{accent1}", i % 6 === 0 ? 5 : 2, opacity(n(0.75 - i * 0.02))); }).join("")),
  background("growth-bars", "Growth bars", "light", "Bars that climb toward the right edge, like a chart without numbers.", ["bars", "growth", "business"],
    range(11).map((i) => { const h = 50 + i * i * 5.6 + (i % 3) * 26; return rect(850 + i * 69, H - h, 50, h, i % 4 === 3 ? "{accent2}" : "{accent1}", opacity(n(0.18 + i * 0.07))); }).join("")),
  background("inset-frame", "Inset frame", "light", "A thin frame inside the edges with one marked corner.", ["frame", "classic", "certificate"],
    rect(36, 36, W - 72, H - 72, "none", ' stroke="{accent1}" stroke-width="3"') + path("M1420 36H1564V180Z", "{accent1}") + path("M36 720V864H180Z", "{accent2}")),
  background("rising-sun", "Rising sun", "light", "Half a sun with wide rays at the lower right.", ["sun", "rays", "energy"],
    range(13).map((i) => { const r = i < 5 ? 560 : 1100; return polygon([[1220, 900], polar(1220, 900, r, 0.5 + i / 24 - 0.0105), polar(1220, 900, r, 0.5 + i / 24 + 0.0105)], "{accent2}", opacity(i < 5 ? 0.14 : 0.2)); }).join("") + circle(1220, 900, 270, "{light1}") + circle(1220, 900, 240, "{accent4}") + circle(1220, 900, 180, "{accent1}")),
  background("cut-layers", "Cut layers", "light", "Layers of cut paper that curve in from the right.", ["layers", "paper", "organic"],
    [[1090, 60, 0.1, "{accent2}", 0.25], [1200, 66, 0.35, "{accent2}", 0.6], [1310, 56, 0.62, "{accent4}", 1], [1420, 48, 0.9, "{accent1}", 1]].map(([x, height, phase, fill, o]) => path(`${curve(wave(H, x, height, 1.25, phase).map(([a, b]) => [b, a]))}L${W} ${H}L${W} 0Z`, fill, opacity(o))).join("")),
  background("aurora", "Aurora", "dark", "Curtains of light over a dark sky.", ["gradient", "sky", "cover"],
    `<defs>${["{accent1}", "{accent2}"].map((color, at) => `<linearGradient id="a${at}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="0.12" stop-color="${color}" stop-opacity="0.8"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`).join("")}</defs>` +
      [[620, 130, 0.1, 0], [470, 100, 0.55, 1]].map(([y, swing, phase, at]) => range(42).map((i) => { const t = i / 41; const foot = y + swing * Math.sin((t * 1.6 + phase) * TAU) - t * 60; const top = foot - 300 - 130 * Math.sin(i * 0.9) ** 2; return rect(740 + i * 21, top, 21.6, foot - top, `url(#a${at})`, opacity(n(Math.min(1, 0.1 + t * 1.6)))); }).join("")).join("")),
  background("color-mesh", "Color mesh", "dark", "Three soft lights in different colors that melt into the dark.", ["gradient", "modern", "cover"],
    `<defs>${glow("a", 1560, 80, 760, "{accent1}", 0.95)}${glow("b", 1640, 800, 640, "{accent4}", 0.65)}${glow("c", 1020, 980, 620, "{accent2}", 0.55)}</defs>${["a", "b", "c"].map((id) => rect(0, 0, W, H, `url(#${id})`)).join("")}`),
  background("connected-points", "Connected points", "dark", "Points joined by thin lines on the right. For networks and data.", ["network", "data", "technology"],
    (() => {
      const points = range(34).map((i) => [1610 - ((i * 0.754878) % 1) ** 1.35 * 720, 20 + ((i * 0.56984 + 0.21) % 1) * 860]);
      const links = points.flatMap((a, i) => points.slice(i + 1).filter((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 172).map((b) => `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`)).join("");
      return line(links, "{light2}", 1.6, opacity(0.3)) + points.map(([x, y], i) => circle(x, y, i % 6 === 0 ? 13 : 6, i % 6 === 0 ? "{accent2}" : i % 3 === 0 ? "{accent4}" : "{light2}", opacity(i % 6 === 0 ? 1 : 0.8))).join("");
    })()),
  background("circuit-lines", "Circuit lines", "dark", "Lines that bend like the tracks on a circuit board.", ["technology", "lines", "electronics"],
    range(14).map((i) => {
      const y = 70 + i * 58; const bend = 960 + ((i * 5) % 7) * 72; const step = (i % 2 ? 1 : -1) * (i % 3 === 0 ? 58 : 29); const start = bend - 90 - (i % 4) * 34;
      return line(`M${W} ${y}H${bend + Math.abs(step)}L${bend} ${y + step}H${start + 11}`, i % 4 === 1 ? "{accent2}" : "{light2}", 3, opacity(i % 4 === 1 ? 0.9 : 0.3)) + ring(start, y + step, 10, i % 4 === 1 ? "{accent2}" : "{light2}", 3, opacity(i % 4 === 1 ? 0.9 : 0.4));
    }).join("")),
  background("small-stars", "Small stars", "dark", "A scatter of small stars with a faint band of light.", ["stars", "space", "calm"],
    `<defs>${glow("a", 1420, 240, 720, "{accent1}", 0.6)}</defs>${rect(0, 0, W, H, "url(#a)")}` + (() => { const next = seeded(77); return range(130).map((i) => { const x = W * (1 - next() ** 1.7); return circle(x, next() * H, i % 13 === 0 ? 6 : 1.8 + next() * 2, i % 13 === 0 ? "{accent4}" : "{light2}", opacity(n(0.35 + next() * 0.6))); }).join(""); })()),
  background("evening-city", "Evening city", "dark", "City buildings with lit windows along the bottom right.", ["city", "building", "cover"],
    [[820, 760, 90], [930, 690, 110], [1070, 600, 80], [1180, 500, 100], [1310, 380, 90], [1420, 540, 180]].map(([x, y, w]) => rect(x, y, w, H - y, "{accent1}", opacity(0.35))).join("") + [[880, 800, 120], [1010, 720, 100], [1120, 640, 110], [1240, 560, 120], [1370, 470, 100], [1480, 610, 120]].map(([x, y, w], b) => rect(x, y, w, H - y, "{accent1}") + range(Math.floor((w - 16) / 26)).flatMap((column) => range(Math.floor((H - y - 16) / 40)).map((row) => (column * 5 + row * 3 + b) % 4 ? "" : rect(x + 16 + column * 26, y + 20 + row * 40, 12, 20, "{accent4}"))).join("")).join("")),
  background("deep-waves", "Deep waves", "dark", "Slow waves in three depths along the lower half.", ["waves", "organic", "calm"],
    [[600, 60, 0.6, "{accent1}", 0.3], [690, 56, 0.85, "{accent1}", 0.55], [780, 44, 0.15, "{accent2}", 0.45], [850, 26, 0.4, "{accent1}", 1]].map(([y, height, phase, fill, o]) => path(waveArea(W, H, y, height, 1.5, phase), fill, opacity(o))).join("")),
  background("radar", "Radar", "dark", "Radar rings with a sweep of light and three found points.", ["search", "technology", "circles"],
    `<defs>${glow("a", 1300, 500, 560, "{accent2}", 0.75)}</defs>` + path(`M1300 500L${polar(1300, 500, 560, 0.76).map(n).join(" ")}A560 560 0 0 1 ${polar(1300, 500, 560, 0.9).map(n).join(" ")}Z`, "url(#a)") + [140, 280, 420, 560].map((r) => ring(1300, 500, r, "{light2}", 2, opacity(0.3))).join("") + line("M740 500H1600M1300 0V900", "{light2}", 1.5, opacity(0.22)) + [[1430, 300, 13], [1180, 640, 9], [1500, 610, 10]].map(([x, y, r]) => circle(x, y, r, "{accent4}") + ring(x, y, r + 12, "{accent4}", 2.5, opacity(0.6))).join("")),
  background("horizon-grid", "Horizon grid", "dark", "A flat grid that runs to a glowing horizon.", ["grid", "perspective", "technology"],
    `<defs>${glow("a", 1100, 620, 640, "{accent2}", 0.7)}</defs>${rect(0, 0, W, 620, "url(#a)")}` + line(range(41).map((i) => `M${n(1100 + (i - 20) * 34)} 620L${n(1100 + (i - 20) * 230)} ${H}`).join("") + range(9).map((i) => `M0 ${n(620 + 280 * ((i / 8) ** 1.9))}H${W}`).join(""), "{accent2}", 2, opacity(0.55)) + line("M0 620H1600", "{accent4}", 3)),
  background("slant-beams", "Slant beams", "dark", "Broad beams of light that fall from the upper right.", ["light", "rays", "stage"],
    `<defs>${range(4).map((i) => fade(`a${i}`, [1500, 0], [1050 - i * 20, 900], i % 2 ? "{accent2}" : "{accent1}", 0.85, 0.05)).join("")}</defs>` + [[1040, 90], [1180, 170], [1390, 70], [1500, 240]].map(([x, w], i) => polygon([[x, 0], [x + w, 0], [x + w - 420, H], [x - 420, H]], `url(#a${i})`)).join("")),
  background("hexagon-glow", "Hexagon glow", "dark", "Nested hexagons with a glow at their center.", ["hexagons", "science", "cover"],
    `<defs>${glow("a", 1270, 450, 520, "{accent1}", 0.95)}</defs>${rect(0, 0, W, H, "url(#a)")}` + range(7).map((i) => polygon(range(6).map((k) => polar(1270, 450, 90 + i * 92, k / 6 + i * 0.012)), "none", ` stroke="${i % 3 === 0 ? "{accent2}" : "{light2}"}" stroke-width="${i % 3 === 0 ? 5 : 2}" opacity="${n(0.9 - i * 0.11)}"`)).join("")),
  background("spiral-dots", "Spiral dots", "dark", "Dots that wind outward from a point on the right.", ["dots", "spiral", "pattern"],
    range(210).map((i) => { const r = 34 * Math.sqrt(i + 1); const [x, y] = polar(1330, 450, r, i * 0.381966); return x > 780 && x < W + 10 && y > -10 && y < H + 10 ? circle(x, y, 9.5 - r * 0.012, i % 8 === 0 ? "{accent4}" : "{accent2}", opacity(n(Math.max(0.12, 1 - r / 560)))) : ""; }).join("")),
  background("sound-bars", "Sound bars", "dark", "Upright bars of sound across the lower right.", ["audio", "bars", "podcast"],
    range(24).map((i) => { const h = 60 + 250 * Math.abs(Math.sin(i * 0.62) * Math.sin(i * 0.23 + 0.5)) + i * 4; return rect(870 + i * 31, 610 - h / 2, 15, h, i % 5 === 0 ? "{accent4}" : "{accent2}", ` rx="7.5"${opacity(n(0.2 + i * 0.033))}`); }).join("")),
  background("night-chevrons", "Night chevrons", "dark", "Large chevrons that point ahead to the right.", ["arrows", "forward", "geometric"],
    range(5).map((i) => { const x = 820 + i * 170; return polygon([[x, 0], [x + 85, 0], [x + 365, 450], [x + 85, H], [x, H], [x + 280, 450]], i === 3 ? "{accent2}" : "{accent1}", opacity(n(0.15 + i * 0.18))); }).join("")),
  background("moon-over-water", "Moon over water", "dark", "A low moon and its reflection on still water.", ["night", "sea", "calm"],
    `<defs>${glow("a", 1200, 360, 520, "{accent1}", 0.8)}</defs>${rect(0, 0, W, 600, "url(#a)")}` + circle(1200, 360, 110, "{light2}") + rect(0, 600, W, 300, "{accent1}", opacity(0.45)) + [[628, 190], [662, 150], [698, 220], [738, 120], [782, 170], [830, 90]].map(([y, w], i) => rect(1200 - w / 2 + (i % 2 ? 14 : -10), y, w, 9, "{light2}", ` rx="4.5"${opacity(n(0.75 - i * 0.1))}`)).join("")),
  background("sharp-peaks", "Sharp peaks", "dark", "Angular mountains in the lower right with light on one side.", ["mountains", "goal", "cover"],
    [[1010, 560, 300, 0.35], [1480, 400, 420, 0.5], [1240, 480, 390, 0.95]].map(([x, y, half, o]) => `<g opacity="${o}">${polygon([[x, y], [x + half, H], [x - half, H]], "{accent1}")}${polygon([[x, y], [x + half, H], [x + half * 0.12, H], [x - half * 0.08, y + 210], [x + half * 0.1, y + 130]], "{accent2}")}</g>`).join("")),
  background("planet-edge", "Planet edge", "dark", "The lit edge of a planet that fills the lower right.", ["space", "cover", "horizon"],
    `<defs><radialGradient id="a" gradientUnits="userSpaceOnUse" cx="1500" cy="1500" r="1130"><stop offset="0.82" stop-color="{accent2}" stop-opacity="0"/><stop offset="0.885" stop-color="{accent2}" stop-opacity="0.95"/><stop offset="1" stop-color="{accent1}" stop-opacity="0"/></radialGradient></defs>` + rect(0, 0, W, H, "url(#a)") + circle(1500, 1500, 1000, "{dark1}") + ring(1500, 1500, 1000, "{light2}", 3, opacity(0.8))),
  background("wire-globe", "Wire globe", "dark", "A globe drawn only with its lines, half off the right edge.", ["globe", "world", "international"],
    `<defs>${glow("a", 1380, 470, 520, "{accent1}", 0.9)}</defs>${circle(1380, 470, 390, "url(#a)")}<g transform="rotate(-18 1380 470)" opacity="0.7">` + [0.18, 0.42, 0.64, 0.82, 0.94].map((k) => `<ellipse cx="1380" cy="470" rx="${n(390 * k)}" ry="390" fill="none" stroke="{accent2}" stroke-width="2"/>`).join("") + range(9).map((i) => { const y = -312 + i * 78; const half = Math.sqrt(390 ** 2 - y ** 2); return line(`M${n(1380 - half)} ${470 + y}H${n(1380 + half)}`, "{accent2}", 2); }).join("") + "</g>" + ring(1380, 470, 390, "{light2}", 3, opacity(0.8))),
  background("ripples", "Ripples", "dark", "Rings that spread from the lower right corner and fade.", ["circles", "impact", "calm"],
    range(10).map((i) => ring(1380, 720, 70 + i * 80, i % 3 === 0 ? "{accent4}" : "{accent2}", n(9 - i * 0.8), opacity(n(0.95 - i * 0.09)))).join("") + circle(1380, 720, 24, "{accent4}")),
  background("color-blocks", "Color blocks", "dark", "Rectangles of flat color fitted together on the right.", ["blocks", "geometric", "bold"],
    [[1120, 0, 170, 260, "{accent1}"], [1300, 0, 300, 160, "{accent2}"], [1300, 170, 140, 320, "{accent4}"], [1450, 170, 150, 210, "{accent1}"], [1120, 270, 170, 90, "{light2}"], [1200, 370, 90, 260, "{accent2}"], [1450, 390, 150, 300, "{light2}"], [1300, 500, 140, 190, "{accent1}"], [1200, 640, 90, 260, "{accent1}"], [1300, 700, 300, 200, "{accent2}"]].map(([x, y, w, h, fill]) => rect(x, y, w, h, fill)).join("")),
];
