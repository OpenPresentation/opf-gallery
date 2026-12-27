// The slow curves that every fold, wave and field of dots is made of, for a slide of 1600 by 900.
import { along, between, clamp, curve, ease, mix, range } from "./stock-draw.mjs";

export const RISE = [
  [[260, 960], [640, 820], [980, 530], [1300, 210], [1680, -50]], [[480, 960], [860, 810], [1130, 650], [1390, 405], [1680, 180]],
  [[700, 960], [1030, 870], [1270, 745], [1470, 580], [1680, 410]], [[930, 960], [1200, 920], [1400, 840], [1550, 730], [1680, 625]],
];
const LOW = [
  [[-60, 700], [380, 610], [800, 660], [1240, 560], [1680, 470]], [[-60, 770], [380, 720], [800, 720], [1240, 660], [1680, 590]],
  [[-60, 830], [380, 815], [800, 785], [1240, 760], [1680, 705]], [[-60, 885], [380, 890], [800, 855], [1240, 850], [1680, 815]],
];
const TURNING = [
  [[-60, 800], [260, 850], [620, 720], [1000, 800], [1340, 610], [1680, 640]], [[-60, 860], [260, 740], [620, 830], [1000, 660], [1340, 760], [1680, 480]],
  [[-60, 740], [260, 800], [620, 760], [1000, 830], [1340, 640], [1680, 760]],
];
const surface = (curves, shade) => (pen, mark) => {
  if (mark === "sheet") curves.forEach((points, i) => pen.sheet(`${curve(points)}L1680 960L${points[0][0]} 960Z`, 0.04 + 0.27 * i, shade(i)));
  if (mark === "line") for (const i of range(34)) pen.line(curve(between(curves, i / 33)), 0.12 + (0.8 * i) / 33);
  if (mark === "dot") for (const i of range(24)) {
    const t = i / 23, row = between(curves, t).map(([x, y]) => [x + (i % 2) * 11 + i * 3, y]);
    for (const [k, [x, y]] of along(row, 78).entries()) if (x > -4 && x < 1604 && y < 904) pen.dot([x, y], clamp((0.08 + 0.92 * t) * (0.25 + 0.75 * ease(k / 78))));
  }
};
export const rise = surface(RISE, (i) => [1640, 60 + i * 150, 900 + i * 60, 960]);
const tide = surface(LOW, (i) => [1600, 480 + i * 100, 300, 980]);
export const low = (pen, mark) => {
  if (mark !== "line") return tide(pen, mark);
  for (const i of range(46)) { const t = i / 45; pen.line(curve(t < 0.5 ? mix(TURNING[0], TURNING[1], ease(t * 2)) : mix(TURNING[1], TURNING[2], ease(t * 2 - 1))), 0.75 * Math.sin(Math.PI * (0.06 + 0.88 * t))); }
};
