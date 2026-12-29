// Concepts: one mark that repeats into one form, and one idea that moves it. Every clip loops without a jump.
import { H, TAU, W, clamp, curve, nearness, polygon, range, view } from "../stock-draw.mjs";
import { io } from "./openers.mjs";
const seg = (s, a, b) => io((s - a) / (b - a));
/** 0, up to 1 between a and b, back to 0 between c and d. */
const hold = (s, a, b, c, d) => seg(s, a, b) * (1 - seg(s, c, d));
const loop = (seconds, still, draw, size = 12.5) => ({ seconds, loop: true, still, draw, size });
const oval = ([x, y], r, k = .5) => `M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r.toFixed(2)} ${(r * k).toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${(r * k).toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0Z`;
const mid = [W / 2, H / 2];

// Flow: many lanes of dots narrow, pass through one gate and open again.
export const flow = loop(6, 0, (p, s) => {
  const lanes = 25, gap = 34;
  for (const i of range(lanes)) {
    const v = (2 * i) / (lanes - 1) - 1, speed = 4 + 2 * (i % 3 === 1), n = Math.ceil(W / gap) + 8, off = ((s / 6) * speed * 3 + ((i * .618) % 1)) % 1;
    for (const k of range(n)) {
      const x = (k + off - 3) * gap, q = (x - W / 2) / 560, open = .13 + .87 * (1 - Math.exp(-q * q * 1.5)), y = H / 2 + v * 300 * open + 26 * Math.sin(x / 330 + v * 1.2 - (s / 6) * TAU) * (open - .1);
      p.dot([x, y], clamp(.27 + .8 * (1 - Math.abs(v)) ** .8 * (.35 + .65 * Math.exp(-q * q * .9)) + .25 * Math.exp(-q * q * 5)));
    }
  }
}, 11);

// Connection: lines leave the lower ring, reach the upper ring and tighten.
export const connection = loop(8, 4.2, (p, s) => {
  const R = 335, n = 72, at = view(W / 2, H / 2, R), high = .82, spin = (s / 8) * TAU / 3, close = seg(s, 2.2, 4.1) * (1 - seg(s, 4.9, 6.6)), twist = 2.05 * close;
  const ring = (z, turn, k) => { const r = .8; return at([r * Math.cos(k + turn), r * Math.sin(k + turn), z]); };
  const all = range(n).map((i) => {
    const a = (i / n) * TAU, reach = seg(s, .25 + .55 * ((i * 7) % n) / n, 1.75 + .55 * ((i * 7) % n) / n) * (1 - seg(s, 6.1 + .4 * ((i * 5) % n) / n, 7.5 + .4 * ((i * 5) % n) / n)), from = ring(-high, spin - twist / 2, a), to = ring(high, spin + twist / 2, a);
    return { a: a + spin, from, to, reach };
  });
  for (const { a, from, to, reach } of all) { const t = clamp(.3 + .35 * Math.sin(a) + .35 * reach * close); if (reach > .002) p.line(`M${from.map((v) => v.toFixed(2)).join(" ")}L${from.map((v, k) => (v + (to[k] - v) * reach).toFixed(2)).join(" ")}`, t); }
  for (const z of [-high, high]) for (const k of range(4)) { const c = at([0, 0, z]), r = R * (.8 + k * .022); const half = (d, t) => p.line(`M${c[0] - r} ${c[1].toFixed(2)}A${r} ${r / 2} 0 0 ${d} ${c[0] + r} ${c[1].toFixed(2)}`, t); half(1, .25); half(0, .85 - .12 * k); }
});

// Cycle: a ring of dots that never stops; a wave of light runs round it.
export const cycle = loop(6, 0, (p, s) => {
  const at = view(...mid, 440), [far, thick] = [.72, .27], turn = s / 6;
  for (const j of range(18)) {
    const b = (j / 18) * TAU, r = far + thick * Math.cos(b), z = thick * Math.sin(b), count = 6 * Math.round(r * 9);
    for (const i of range(count)) {
      const base = (i + (j % 2) / 2) / count, a = (base + turn / 6) * TAU, q = [r * Math.cos(a), r * Math.sin(a), z], away = ((((a / TAU - turn) % 1) + 1.5) % 1) - .5, crest = Math.exp(-((away / .13) ** 2)), k = 1 + .22 * crest, m = [(far + thick * k * Math.cos(b)) * Math.cos(a), (far + thick * k * Math.cos(b)) * Math.sin(a), z * k];
      p.dot(at(m), clamp((q[1] + 1) / 2 * .5 + (z / thick + 1) * .08 + .55 * crest));
    }
  }
}, 10);

// Focus: rings that drift apart find one shared center.
export const focus = loop(8, 4.4, (p, s) => {
  const n = 17, sharp = hold(s, .7, 3.2, 5.4, 7.7), at = view(...mid, 400);
  for (const i of range(n)) {
    const u = i / (n - 1), a = i * 2.4 + (s / 8) * TAU * (i % 2 ? 1 : -1), loose = (1 - sharp) * (.2 + .5 * u), c = at([loose * Math.cos(a), loose * Math.sin(a) * .75, 0]), r = 400 * (1.08 - 1.02 * u) * (1 - .06 * (1 - sharp)), pulse = .25 * sharp * Math.exp(-(((s - 3.4 - 1.4 * (1 - u)) / .22) ** 2));
    for (const [d, k] of [[1, .55], [0, 1]]) p.line(`M${(c[0] - r).toFixed(2)} ${c[1].toFixed(2)}A${r.toFixed(2)} ${(r / 2).toFixed(2)} 0 0 ${d} ${(c[0] + r).toFixed(2)} ${c[1].toFixed(2)}`, clamp((.3 + .3 * u + .4 * u ** 1.5 * sharp + pulse) * k));
  }
  for (const k of range(5)) p.line(oval(at([0, 0, 0]), 4 + k * 3.5), .25 + .75 * sharp);
});

// Balance: a pile of discs sways, and comes to rest exactly upright.
export const balance = loop(8, 5.6, (p, s) => {
  const n = 21, R = 345, at = view(W / 2, H / 2 + 6, R), push = seg(s, 0, .9), sway = .62 * push * Math.exp(-.62 * Math.max(0, s - .6)) * (1 - seg(s, 4.6, 5.8));
  for (const i of range(n)) {
    const u = i / (n - 1), z = 2 * u - 1, r = .16 + .6 * Math.abs(z) ** 1.6, lean = sway * Math.sin((s * .62 - .13 * u) * TAU) * (.15 + u ** 1.5), c = at([lean, 0, z * .82]);
    p.sheet(oval(c, r * R), .02 + .42 * u);
  }
});

// Layers: one block opens into four levels, and a light passes through them.
export const layers = loop(8, 4, (p, s) => {
  const open = hold(s, .3, 2.6, 5.4, 7.7), at = view(...mid, 360);
  for (const i of range(4)) {
    const t = i / 3, z = (2 * t - 1) * (.07 + .6 * open), light = .14 * Math.exp(-(((s - 3.1 - .38 * i) / .3) ** 2)), a = TAU / 8, on = (x, y) => at([x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z]);
    p.sheet(polygon([on(-.71, -.71), on(.71, -.71), on(.71, .71), on(-.71, .71)]), clamp(.06 + .9 * t + light * (1 - .6 * t)));
  }
});

// Change: a square pile turns level by level until it stands square again.
export const change = loop(7, 2.7, (p, s) => {
  const n = 13, at = view(W / 2, H / 2 + 4, 350);
  for (const i of range(n)) {
    const t = i / (n - 1), turn = .25 * seg(s, .2 + 1.9 * (1 - t), 4.0 + 1.9 * (1 - t)), a = (turn + .125) * TAU, size = .74 - .1 * Math.sin(Math.PI * clamp(turn * 4)), on = (x, y) => at([size * .71 * (x * Math.cos(a) - y * Math.sin(a)), size * .71 * (x * Math.sin(a) + y * Math.cos(a)), -.74 + 1.48 * t]);
    p.sheet(polygon([on(-1, -1), on(1, -1), on(1, 1), on(-1, 1)]), .02 + .62 * t);
  }
});

// Spread: one push in the middle travels outward through a field of dots.
export const spread = loop(6, 1.2, (p, s) => {
  const n = 35, at = view(W / 2, H / 2 + 10, 470), beat = (s / 3) % 1;
  for (const i of range(n)) for (const k of range(n)) {
    const [u, v] = [k / (n - 1), i / (n - 1)], [x, y] = [u - v, u + v - 1], r = Math.hypot(u - .5, v - .5) * 2, wave = Math.cos(r * 9.2 - beat * TAU), z = .17 * wave * Math.exp(-r * 1.15);
    p.dot(at([x, y, z]), clamp(.12 + .42 * v + 2.2 * z + .16 * Math.exp(-r * 2.2)));
  }
}, 10);

// Direction: lines that wander on their own fall into step and form one arrow.
export const direction = loop(8, 4.4, (p, s) => {
  const n = 45, one = hold(s, .5, 3.1, 5.3, 7.7), w = (s / 8) * TAU;
  for (const i of range(n)) {
    const v = (2 * i) / (n - 1) - 1, slant = Math.abs(v) * 330, x0 = 640 - slant, x1 = 1330 - slant, loose = 1 - one, amp = loose * (70 + 60 * Math.sin(i * 2.1)), glow = .4 * one * Math.exp(-(((s - 3.3 - .9 * (1 - Math.abs(v))) / .32) ** 2));
    const [a, b] = [x0 + loose * (90 * Math.sin(i * 1.7 + w) + (slant - 165) * .8 - 60), x1 + loose * (110 * Math.sin(i * 2.6 - w) + (slant - 165) * .8 + 30)];
    p.line(curve(range(13).map((k) => { const u = k / 12, x = a + (b - a) * u; return [x, H / 2 + v * (255 + loose * 40) + amp * Math.sin(u * 5.2 + i * .9 + w) * Math.sin(Math.PI * (.12 + .76 * u)) + loose * 46 * Math.sin(u * 9 - w + i * .37)]; })), clamp(.28 + .5 * (1 - Math.abs(v)) * (.5 + .5 * one) + glow));
  }
});
