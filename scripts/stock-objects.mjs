// Device frames that hold a screenshot, and people for a team or quote slide until the photos are there.
// The screen of a device is one <path id="screen">, which the gallery page fills with the visitor's own picture.
// Everything is a path: OPF hands a drawing to PowerPoint as shapes only when it is made of paths and plain rectangles.
const n = (value) => Math.round(value * 10) / 10;
/** A rounded rectangle. components/graphics-browser.tsx reads the place of a screen from it, so it always starts M x+r y. */
const rect = (x, y, w, h, r, fill, more = "") => `<path d="M${n(x + r)} ${n(y)}H${n(x + w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w - r)} ${n(y + h)}H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z" fill="${fill}"${more}/>`;
const disc = (x, y, r, fill) => `<path d="M${n(x - r)} ${y}A${r} ${r} 0 0 1 ${n(x + r)} ${y}A${r} ${r} 0 0 1 ${n(x - r)} ${y}Z" fill="${fill}"/>`;
const screen = (x, y, w, h, r, dark) => rect(x, y, w, h, r, dark ? "{dark2}" : "{light2}", ' id="screen"');
const shell = (dark) => (dark ? "{light1}" : "{dark1}");
const edge = (dark) => ` stroke="${shell(dark)}" stroke-opacity="0.6" stroke-width="3"`;
const device = (id, name, width, height, description, tags, body) => ({ id, name, kind: "device", width, height, description, tags: ["mockup", "screenshot", "frame", "screen", ...tags], body });

const phone = (x, y, w, dark) => {
  const h = w * 2.06, b = w * 0.034;
  return `${rect(x, y, w, h, w * 0.15, shell(dark))}${screen(x + b, y + b, w - 2 * b, h - 2 * b, w * 0.12, dark)}${rect(x + w * 0.36, y + w * 0.07, w * 0.28, w * 0.075, w * 0.0375, shell(dark))}`;
};
const laptop = (x, y, w, dark) => {
  const h = w * 0.625, b = w * 0.018, base = w * 1.2, left = x - w * 0.1, foot = w * 0.03;
  return `${rect(x, y, w, h + b, w * 0.024, shell(dark))}${screen(x + b, y + b, w - 2 * b, h - 2 * b, w * 0.008, dark)}`
    + `<path d="M${n(left)} ${n(y + h)}H${n(left + base)}V${n(y + h + w * 0.012)}A${n(foot)} ${n(foot)} 0 0 1 ${n(left + base - foot)} ${n(y + h + w * 0.012 + foot)}H${n(left + foot)}A${n(foot)} ${n(foot)} 0 0 1 ${n(left)} ${n(y + h + w * 0.012)}Z" fill="${dark ? "{light2}" : "{dark2}"}"/>${rect(x + w * 0.42, y + h, w * 0.16, w * 0.012, w * 0.006, shell(dark), ' fill-opacity="0.45"')}`;
};
const windowBar = (x, y, w, h, bar, dark, address) => {
  const paper = "{light1}", dots = ["accent1", "accent2", "accent3"].map((slot, at) => disc(x + 34 + at * 30, y + bar / 2, 8, `{${slot}}`)).join("");
  return `${rect(x, y, w, h, 18, paper, edge(dark))}${dots}${address ? rect(x + w * 0.2, y + bar * 0.22, w * 0.6, bar * 0.56, bar * 0.28, "{light2}") : ""}${screen(x + 1, y + bar, w - 2, h - bar - 14, 0, false)}`;
};

const devices = [
  device("phone", "Phone", 500, 1000, "A phone, upright, with room for a screenshot. For a mobile app.", ["mobile", "app"], (dark) => phone(20, 26, 460, dark)),
  device("tablet", "Tablet", 1200, 900, "A tablet, lying, with room for a screenshot.", ["ipad", "app"], (dark) => `${rect(20, 20, 1160, 860, 54, shell(dark))}${screen(52, 52, 1096, 796, 26, dark)}`),
  device("laptop", "Laptop", 1200, 700, "A laptop with room for a screenshot. For software or a website.", ["computer", "software", "website"], (dark) => laptop(120, 30, 960, dark)),
  device("monitor", "Monitor", 1200, 960, "A desktop monitor on a stand, with room for a screenshot.", ["desktop", "computer", "display"], (dark) =>
    `<path d="M520 720L680 720L704 890L496 890Z" fill="${dark ? "{light2}" : "{dark2}"}"/>${rect(400, 884, 400, 26, 13, shell(dark))}${rect(20, 30, 1160, 700, 30, shell(dark))}${screen(48, 58, 1104, 644, 8, dark)}`),
  device("browser-window", "Browser window", 1200, 800, "A browser window with an address bar and room for a screenshot of a web page.", ["website", "web page"], (dark) => windowBar(20, 20, 1160, 760, 74, dark, true)),
  device("app-window", "App window", 1200, 800, "A plain window with three dots and room for a screenshot of a program.", ["software", "program", "desktop"], (dark) => windowBar(20, 20, 1160, 760, 48, dark, false)),
];

const R = 290;
/** Shoulders that end at the edge of the circle. PowerPoint turns no clip path into shapes, so the curve itself stops there. */
function shoulders(left, bend, top, spread) {
  const curve = [[left, 640], [left, 640 - bend], [300 - spread, top], [300, top]];
  const cut = (t) => { const mix = (a, b) => a.map((v, i) => v + (b[i] - v) * t), [a, b, c, d] = curve, ab = mix(a, b), bc = mix(b, c), cd = mix(c, d), abc = mix(ab, bc), bcd = mix(bc, cd); return [mix(abc, bcd), bcd, cd, d]; };
  let low = 0, high = 1;
  for (let i = 0; i < 40; i++) { const t = (low + high) / 2, [x, y] = cut(t)[0]; if (Math.hypot(x - 300, y - 300) > R) low = t; else high = t; }
  const half = cut(high).map(([x, y]) => [n(x), n(y)]), [start, b, c, end] = half, right = ([x, y]) => `${n(600 - x)} ${y}`;
  return `M${start.join(" ")}C${b.join(" ")} ${c.join(" ")} ${end.join(" ")}C${right(c)} ${right(b)} ${right(start)}A${R} ${R} 0 0 1 ${start.join(" ")}Z`;
}
const circle = disc(300, 300, R, "{light2}");

/** One person as plain shapes: shoulders, neck, head and hair, in a circle of a deck color. */
/** `tone` darkens the skin: the deck has no skin colors, so the portraits differ by shade. A portrait keeps its light circle on a dark slide. */
const person = (id, name, slot, tone, description, hair) => ({
  id: `person-${id}`, name, kind: "person", width: 600, height: 600, description, tags: ["person", "portrait", "avatar", "team", "profile", "placeholder"],
  body: () => {
    const front = "{dark1}", c = { hair: front };
    const shade = (d) => (tone ? `<path d="${d}" fill="${front}" fill-opacity="${tone}"/>` : ""), neck = "M250 380H350V458C350 486 328 508 300 508C272 508 250 486 250 458Z", face = "M198 262C198 190 242 146 300 146C358 146 402 190 402 262C402 346 356 408 300 408C244 408 198 346 198 262Z";
    return `${circle}${hair.back?.(c) ?? ""}`
      + `<path d="${shoulders(70, 130, 444, 134)}" fill="{${slot}}"/><path d="${neck}" fill="{light1}"/>${shade(neck)}<path d="M250 418C280 440 320 440 350 418V380H250Z" fill="${front}" fill-opacity="0.14"/>`
      + `<path d="${face}" fill="{light1}"/>${shade(face)}${hair.front(c)}`;
  },
});
const people = [
  person("short-hair", "Person with short hair", "accent1", 0.34, "A plain portrait with short hair. For a team or quote slide.", { front: ({ hair }) => `<path d="M188 262C180 170 228 120 302 120C380 120 424 170 412 262C398 256 392 228 384 206C334 214 272 208 234 186C220 208 208 246 188 262Z" fill="${hair}"/>` }),
  person("long-hair", "Person with long hair", "accent2", 0.05, "A plain portrait with long hair. For a team or quote slide.", {
    back: ({ hair }) => `<path d="M168 480C148 360 156 290 168 240C182 162 234 116 300 116C366 116 418 162 432 240C444 290 452 360 432 480Z" fill="${hair}"/>`,
    front: ({ hair }) => `<path d="M192 276C192 186 236 140 300 140C364 140 408 186 408 276C378 264 342 230 324 190C302 232 246 268 192 276Z" fill="${hair}"/>` }),
  person("curly-hair", "Person with curly hair", "accent3", 0.42, "A plain portrait with curly hair. For a team or quote slide.", {
    back: ({ hair }) => [[190, 236, 62], [214, 168, 62], [276, 128, 62], [344, 132, 62], [394, 178, 62], [412, 244, 60], [178, 300, 46], [424, 304, 46]].map(([x, y, r]) => disc(x, y, r, hair)).join(""),
    front: ({ hair }) => [[226, 184, 40], [278, 160, 42], [334, 162, 42], [380, 192, 36]].map(([x, y, r]) => disc(x, y, r, hair)).join("") }),
  person("headscarf", "Person with a headscarf", "accent4", 0.14, "A plain portrait with a headscarf. For a team or quote slide.", {
    back: ({ hair }) => `<path d="M156 500C142 390 150 324 162 264C176 176 228 118 300 118C372 118 424 176 438 264C450 324 458 390 444 500Z" fill="${hair}"/>`,
    front: ({ hair }) => `<path fill-rule="evenodd" d="M172 300C166 190 218 124 300 124C382 124 434 190 428 300C422 390 370 446 300 446C230 446 178 390 172 300ZM212 276C212 348 250 400 300 400C350 400 388 348 388 276C388 216 352 180 300 180C248 180 212 216 212 276Z" fill="${hair}"/><path d="M190 384C250 434 350 434 410 384L426 486C346 532 254 532 174 486Z" fill="${hair}"/>` }),
  person("bald-beard", "Person with a beard", "accent1", 0.24, "A plain portrait, bald with a beard. For a team or quote slide.", { front: ({ hair }) => `<path d="M196 268C206 292 218 312 236 318C270 302 330 302 364 318C382 312 394 292 404 268C412 368 364 436 300 436C236 436 188 368 196 276Z" fill="${hair}"/>` }),
  person("bun", "Person with a bun", "accent2", 0.3, "A plain portrait with the hair in a bun. For a team or quote slide.", {
    back: ({ hair }) => disc(300, 106, 54, hair),
    front: ({ hair }) => `<path d="M190 272C184 184 232 134 300 134C368 134 416 184 410 272C394 220 356 188 300 188C244 188 206 220 190 272Z" fill="${hair}"/>` }),
  person("glasses", "Person with glasses", "accent3", 0, "A plain portrait with gray hair and glasses. For a team or quote slide.", {
    front: ({ hair }) => `<path d="M190 262C180 174 226 124 294 124C374 124 420 170 410 262C400 228 388 210 374 198C334 204 282 196 254 176C236 196 206 222 190 262Z" fill="${hair}" fill-opacity="0.45"/>${[216, 314].map((x) => rect(x, 250, 70, 54, 22, "none", ` stroke="${hair}" stroke-width="9"`)).join("")}<path d="M286 270H314" fill="none" stroke="${hair}" stroke-width="9"/>` }),
  { id: "person-plain", name: "Person", kind: "person", width: 600, height: 600, description: "A plain head and shoulders. For a photo that is still to come.", tags: ["person", "portrait", "avatar", "team", "profile", "placeholder", "anonymous"],
    body: () => `${circle}${disc(300, 236, 104, "{accent1}")}<path d="${shoulders(84, 150, 408, 126)}" fill="{accent1}"/>` },
];

export const objects = [...devices, ...people];
