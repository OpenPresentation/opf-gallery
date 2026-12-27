// Cuts a path at the edge of its drawing. A browser hides what lies outside; PowerPoint's "Convert to Shape" brings it back.
const parse = (d) => {
  const parts = [], tokens = d.match(/[a-zA-Z]|-?[\d.]+/g);
  let at = [0, 0], start = at, part, next = 0;
  const read = () => Number(tokens[next++]);
  const add = (...points) => { part.segments.push([at, ...points]); at = points.at(-1); };
  while (next < tokens.length) {
    const command = tokens[next++];
    if (command === "M") { at = start = [read(), read()]; parts.push(part = { segments: [], closed: false }); }
    else if (command === "L") add([read(), read()]);
    else if (command === "C") add([read(), read()], [read(), read()], [read(), read()]);
    else if (command === "Z") { if (Math.hypot(at[0] - start[0], at[1] - start[1]) > 0.05) add(start); part.closed = true; }
    else if (command === "A" || command === "a") {
      // Only half ellipses occur: two quarter curves each.
      const [rx, ry] = [read(), read()]; read(); read();
      const sweep = read(), to = [read(), read()], end = command === "a" ? [at[0] + to[0], at[1] + to[1]] : to;
      const side = Math.sign(end[0] - at[0]), up = sweep ? -side : side, x = (at[0] + end[0]) / 2, y = at[1], k = 0.5523;
      add([at[0], y + up * ry * k], [x - side * rx * k, y + up * ry], [x, y + up * ry]);
      add([x + side * rx * k, y + up * ry], [end[0], y + up * ry * k], end);
    } else throw new Error(`Cannot trim "${command}" in ${d.slice(0, 40)}`);
  }
  return parts;
};
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Both halves of a line or curve that is cut at t. */
function split(points, t) {
  const left = [], right = [];
  for (let row = points; row.length; row = row.slice(1).map((p, i) => lerp(row[i], p, t))) { left.push(row[0]); right.unshift(row.at(-1)); }
  return [left, right];
}
const point = (segment, t) => split(segment, t)[0].at(-1);

export function trimmer(width, height) {
  const out = ([x, y]) => Math.max(-x, x - width, -y, y - height);
  const n = (value) => String(Math.round(value * 10) / 10), text = ([x, y]) => `${n(x)} ${n(y)}`;
  const inside = (segment) => {
    const cuts = [0], steps = 64;
    for (let i = 0; i < steps; i++) {
      let [a, b] = [i / steps, (i + 1) / steps];
      const from = out(point(segment, a)) > 0;
      if (from === out(point(segment, b)) > 0) continue;
      for (let k = 0; k < 24; k++) { const mid = (a + b) / 2; if (out(point(segment, mid)) > 0 === from) a = mid; else b = mid; }
      cuts.push((a + b) / 2);
    }
    cuts.push(1);
    return cuts.slice(1).flatMap((end, i) => {
      const from = cuts[i];
      if (end - from < 1e-6 || out(point(segment, (from + end) / 2)) > 0) return [];
      return [split(split(segment, end)[0], from / end)[1]];
    });
  };
  // Along the edge, clockwise from the upper left corner.
  const corners = [[0, 0], [width, 0], [width, height], [0, height]], round = 2 * (width + height);
  const along = ([x, y]) => { const gaps = [y, width - x, height - y, x], side = gaps.indexOf(Math.min(...gaps)); return [x, width + y, 2 * width + height - x, round - y][side]; };
  const edge = (from, to, clockwise) => {
    const sign = clockwise ? 1 : -1, length = (at) => (((at - along(from)) * sign) % round + round) % round;
    return corners.map((corner) => [length(along(corner)), corner]).filter(([at]) => at > 0.01 && at < length(along(to)) - 0.01).sort((a, b) => a[0] - b[0]).map(([, corner]) => corner);
  };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;
  /** The path within the drawing. `outline` leaves the cut open; without it, a closed shape follows the edge. */
  return (d, outline = false) => {
    const parts = parse(d);
    if (parts.every(({ segments }) => segments.every((segment) => segment.every((p) => out(p) <= 0)))) return d;
    return parts.map(({ segments, closed }) => {
      const flat = segments.flatMap((segment) => Array.from({ length: 16 }, (_, i) => point(segment, i / 16)));
      const kept = segments.flatMap(inside), fill = closed && !outline;
      if (!kept.length) {
        const around = flat.reduce((odd, a, i) => { const b = flat[(i + 1) % flat.length], [x, y] = [width / 2, height / 2]; return (a[1] > y) !== (b[1] > y) && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) ? !odd : odd; }, false);
        return fill && around ? `M${corners.map(text).join("L")}Z` : "";
      }
      const clockwise = flat.reduce((area, a, i) => { const b = flat[(i + 1) % flat.length]; return area + a[0] * b[1] - b[0] * a[1]; }, 0) > 0;
      // Start after a gap, so that an open outline is not cut in two at the first point.
      const gap = closed ? kept.findIndex((segment, i) => !near(kept.at(i - 1).at(-1), segment[0])) : 0, order = gap > 0 ? [...kept.slice(gap), ...kept.slice(0, gap)] : kept;
      let path = `M${text(order[0][0])}`;
      order.forEach((segment, i) => {
        if (i && !near(order[i - 1].at(-1), segment[0])) path += fill ? [...edge(order[i - 1].at(-1), segment[0], clockwise), segment[0]].map((p) => `L${text(p)}`).join("") : `M${text(segment[0])}`;
        path += `${segment.length > 2 ? "C" : "L"}${segment.slice(1).map(text).join(" ")}`;
      });
      return fill ? `${path}${edge(order.at(-1).at(-1), order[0][0], clockwise).map((p) => `L${text(p)}`).join("")}Z` : path + (closed && gap < 0 ? "Z" : "");
    }).join("");
  };
}
