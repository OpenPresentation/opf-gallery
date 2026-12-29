// Colors single areas of a map and writes their names on it (/maps). Every area of a drawing from scripts/library-maps.mjs is one
// <path id="texas" d="…"><title>Texas</title></path> of straight lines; the result is a drawing of its own, ready to download.
type Point = [number, number];
interface Box { left: number; right: number; top: number; bottom: number }
export interface MapArea { id: string; name: string; rings: Point[][]; box: Box; fill?: string; shade: number }
export interface MapStyle { recolor: string; color: string; picks: ReadonlyMap<string, string>; names: boolean }

const AREA = /<path id="([^"]+)"([^>]*?) d="([^"]*)"><title>([^<]*)<\/title><\/path>/g;
const unescape = (text: string) => text.replace(/&lt;/g, "<").replace(/&amp;/g, "&");
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function mapAreas(svg: string): MapArea[] {
  return [...svg.matchAll(AREA)].map(([, id, attributes, d, name]) => ({ id, attributes, name, rings: d!.split("M").slice(1).map((ring) => ring.replace("Z", "").split("L").map((point) => point.split(",").map(Number) as Point)) })).map(({ id, attributes, name, rings }) => ({
    id: id!, name: unescape(name!), rings, box: bounds(rings.flat()),
    fill: / fill="([^"]+)"/.exec(attributes!)?.[1], shade: Number(/ fill-opacity="([^"]+)"/.exec(attributes!)?.[1] ?? 1),
  }));
}
export function mapSize(svg: string): { width: number; height: number } {
  const [, width, height] = /viewBox="0 0 (\S+) (\S+)"/.exec(svg)!;
  return { width: Number(width), height: Number(height) };
}

/** Where the line at height y runs through the area. */
function spans(rings: Point[][], y: number): Point[] {
  const cuts: number[] = [];
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[j]!, [x2, y2] = ring[i]!;
      if (y1 > y !== y2 > y) cuts.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
    }
  }
  cuts.sort((a, b) => a - b);
  return cuts.flatMap((from, at) => (at % 2 ? [] : [[from, cuts[at + 1]!] as Point]));
}
const covers = (area: MapArea, [x, y]: Point) => x >= area.box.left && x <= area.box.right && y >= area.box.top && y <= area.box.bottom && spans(area.rings, y).some(([from, to]) => x >= from && x <= to);

/** The area at a point, or the nearest one within `reach`, since an island can be smaller than a fingertip. */
export function areaAt(areas: MapArea[], point: Point, reach: number): MapArea | undefined {
  const inside = areas.find((area) => covers(area, point));
  if (inside) return inside;
  let nearest: MapArea | undefined, distance = reach;
  for (const area of areas) for (const ring of area.rings) for (const [x, y] of ring) {
    const away = Math.hypot(x - point[0], y - point[1]);
    if (away < distance) [nearest, distance] = [area, away];
  }
  return nearest;
}

// Short names for maps of the US and Canada, where people know them. Other maps show full names.
const CODES: Record<string, string> = Object.fromEntries(("alabama AL,alaska AK,arizona AZ,arkansas AR,california CA,colorado CO,connecticut CT,delaware DE,district-of-columbia DC,florida FL,georgia GA,hawaii HI,idaho ID,"
  + "illinois IL,indiana IN,iowa IA,kansas KS,kentucky KY,louisiana LA,maine ME,maryland MD,massachusetts MA,michigan MI,minnesota MN,mississippi MS,missouri MO,montana MT,nebraska NE,nevada NV,new-hampshire NH,new-jersey NJ,"
  + "new-mexico NM,new-york NY,north-carolina NC,north-dakota ND,ohio OH,oklahoma OK,oregon OR,pennsylvania PA,rhode-island RI,south-carolina SC,south-dakota SD,tennessee TN,texas TX,utah UT,vermont VT,virginia VA,"
  + "washington WA,west-virginia WV,wisconsin WI,wyoming WY,alberta AB,british-columbia BC,manitoba MB,new-brunswick NB,newfoundland-and-labrador NL,northwest-territories NT,nova-scotia NS,nunavut NU,ontario ON,"
  + "prince-edward-island PE,quebec QC,saskatchewan SK,yukon YT").split(",").map((entry) => entry.split(" ") as [string, string]));

interface Label { area: MapArea; lines: string[]; x: number; y: number; size: number; inside: boolean }
const LINE = 1.15, LETTER = 0.6, SIZES = [14, 12, 10], LISTED = 14;
const widthOf = (lines: string[], size: number) => Math.max(...lines.map((line) => line.length)) * size * LETTER;
const boxOf = ({ lines, x, y, size }: Label): Box => { const w = widthOf(lines, size) / 2, h = (lines.length * size * LINE) / 2; return { left: x - w, right: x + w, top: y - h, bottom: y + h }; };
const meet = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
function bounds(ring: Point[]): Box {
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const [x, y] of ring) { box.left = Math.min(box.left, x); box.right = Math.max(box.right, x); box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y); }
  return box;
}
const sizeOf = ({ left, right, top, bottom }: Box) => (right - left) * (bottom - top);
/** The name on one line, or on two of about the same length. */
function wordings(name: string): string[][] {
  const words = name.split(" ");
  const splits = words.slice(1).map((_, at) => [words.slice(0, at + 1).join(" "), words.slice(at + 1).join(" ")]);
  splits.sort((a, b) => Math.max(...a.map((line) => line.length)) - Math.max(...b.map((line) => line.length)));
  return [[name], ...splits.slice(0, 1)];
}

/** A place inside the area where the words fit, as near its middle as it can be. */
function insideLabel(area: MapArea, box: Box, options: string[][]): Label | undefined {
  for (const size of SIZES) for (const lines of options) {
    const width = widthOf(lines, size), height = lines.length * size * LINE;
    if (width > box.right - box.left || height > box.bottom - box.top) continue;
    let best: Label | undefined, score = -Infinity;
    for (let step = 1; step < 20; step++) {
      const y = box.top + ((box.bottom - box.top) * step) / 20;
      const [above, middle, below] = [-0.4, 0, 0.4].map((part) => spans(area.rings, y + part * height));
      for (const a of above!) for (const b of middle!) for (const c of below!) {
        const from = Math.max(a[0], b[0], c[0]), to = Math.min(a[1], b[1], c[1]);
        if (to - from < width) continue;
        const value = Math.min(to - from, width * 2) - Math.abs(y - (box.top + box.bottom) / 2);
        if (value > score) [best, score] = [{ area, lines, x: (from + to) / 2, y, size, inside: true }, value];
      }
    }
    if (best) return best;
  }
  return undefined;
}

function placeLabels(areas: MapArea[], width: number, height: number) {
  const known = areas.filter(({ id }) => CODES[id]).length > areas.length / 2;
  const labels: Label[] = [], left: { area: MapArea; box: Box; text: string }[] = [];
  const sized = areas.map((area) => ({ area, box: area.rings.map(bounds).sort((a, b) => sizeOf(b) - sizeOf(a))[0]! })).sort((a, b) => sizeOf(b.box) - sizeOf(a.box));
  for (const { area, box } of sized) {
    const code = known ? CODES[area.id] : undefined;
    const label = insideLabel(area, box, code ? [[code]] : wordings(area.name));
    if (label) labels.push(label);
    else left.push({ area, box, text: code ?? area.name });
  }
  // Beside the area, where that is open sea.
  const taken = labels.map(boxOf), listed: typeof left = [];
  const [size, gap] = [12, 4];
  for (const item of left) {
    const { area, box, text } = item, half = widthOf([text], size) / 2, [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
    const beside = ([[box.right + half + gap, y], [box.left - half - gap, y], [x, box.bottom + size], [x, box.top - size]] as Point[]).map(([atX, atY]): Label => ({ area, lines: [text], x: atX, y: atY, size, inside: false })).find((label) => {
      const at = boxOf(label);
      if (at.left < 2 || at.right > width - 2 || at.top < 2 || at.bottom > height - 2 || taken.some((other) => meet(at, other))) return false;
      return [0, 0.25, 0.5, 0.75, 1].every((part) => [at.top, label.y, at.bottom].every((line) => !areas.some((other) => covers(other, [at.left + (at.right - at.left) * part, line]))));
    });
    if (beside) { labels.push(beside); taken.push(boxOf(beside)); } else listed.push(item);
  }
  return { labels, listed };
}

const channel = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
/** White or dark words, whichever reads better on the color as the slide shows it. */
function wordsOn(color: string, shade: number): string {
  const [r, g, b] = [1, 3, 5].map((at) => channel((parseInt(color.slice(at, at + 2), 16) * shade + 255 * (1 - shade)) / 255));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.3 ? "#1d2939" : "#ffffff";
}

/** The map in its colors, and how many areas had no room for their name. */
export function styleMap(svg: string, areas: MapArea[], { recolor, color, picks, names }: MapStyle): { svg: string; unnamed: number } {
  const colored = svg.replace(AREA, (whole, id: string, attributes: string, d: string, name: string) => {
    const pick = picks.get(id);
    return pick ? `<path id="${id}" fill="${pick}"${attributes.replace(/ fill(-opacity)?="[^"]*"/g, "")} d="${d}"><title>${name}</title></path>` : whole;
  }).replaceAll(`fill="${recolor}"`, `fill="${color}"`);
  if (!names) return { svg: colored, unnamed: 0 };
  const { width, height } = mapSize(svg);
  const { labels, listed } = placeLabels(areas, width, height);
  const text = ({ area, lines, x, y, size, inside }: Label) => {
    const pick = picks.get(area.id);
    const fill = inside ? wordsOn(pick ?? area.fill ?? color, pick ? 1 : area.shade) : color;
    return lines.map((line, at) => `<text x="${x.toFixed(1)}" y="${(y + (at - (lines.length - 1) / 2) * size * LINE + size * 0.35).toFixed(1)}" font-size="${size}" fill="${fill}">${escape(line)}</text>`).join("");
  };
  let words = labels.map(text).join(""), wide = width;
  // A few areas without room are listed at the right edge, each with a line to its place. A line from the far side would cross the map.
  const near = listed.filter(({ box }) => box.left + box.right > width * 1.2);
  const short = near.length <= LISTED ? near.sort((a, b) => a.box.top + a.box.bottom - b.box.top - b.box.bottom) : [];
  if (short.length) {
    const size = 12, step = 18;
    const first = Math.max(size, Math.min(height - step * short.length, short.reduce((sum, { box }) => sum + (box.top + box.bottom) / 2, 0) / short.length - (step * (short.length - 1)) / 2));
    wide = Math.ceil(width + 16 + Math.max(...short.map((item) => widthOf([item.text], size))));
    words += short.map(({ box, text: name }, at) => {
      const y = first + at * step;
      return `<path d="M${((box.left + box.right) / 2).toFixed(1)},${((box.top + box.bottom) / 2).toFixed(1)}L${width + 6},${y.toFixed(1)}" fill="none" stroke="#98a2b3" stroke-width="0.8"/><text x="${width + 10}" y="${(y + size * 0.35).toFixed(1)}" font-size="${size}" fill="${color}" text-anchor="start">${escape(name)}</text>`;
    }).join("");
  }
  const group = `<g font-family="Inter, Arial, sans-serif" font-weight="600" text-anchor="middle">${words}</g>`;
  return { svg: colored.replace(`viewBox="0 0 ${width} ${height}"`, `viewBox="0 0 ${wide} ${height}"`).replace(/<\/svg>\s*$/, `${group}</svg>`), unnamed: listed.length - short.length };
}
