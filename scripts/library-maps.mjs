// Draws the maps of /maps from public-domain map data: Natural Earth (world-atlas) and the US Census Bureau (us-atlas).
// Every map is one color, so one replacement recolors it. Borders between areas are gaps, drawn as white lines.
// scripts/library-maps-combined.mjs adds the maps that join countries or states, and the ones of a single state or province.
// Every area has an id and its name, so the page can color it and write the name on it (lib/map-areas.ts).
// data/maps/ (scripts/build-map-data.mjs) adds Natural Earth's states and provinces, and its maps as 31 countries see them.
import fs from "node:fs";
import { createRequire } from "node:module";
import { geoAlbersUsa, geoArea, geoAzimuthalEqualArea, geoCentroid, geoContains, geoDistance, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature, merge, mesh, neighbors } from "topojson-client";
import { presimplify, simplify } from "topojson-simplify";
import { combinedMaps, countyMaps, provinceMaps } from "./library-maps-combined.mjs";

const require = createRequire(import.meta.url);
const states = require("us-atlas/states-10m.json");
const counties = require("us-atlas/counties-10m.json");
export const MAP_COLOR = "#2f5d8c";
// Land that a view leaves open.
const OPEN_COLOR = "#b8c0ca";

export const slugOf = (name) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "and").replace(/[’'.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ISO 3166-1 alpha-2 codes by continent, as the United Nations groups them (Russia with Europe, Turkey and Cyprus with Asia).
// Somaliland and Northern Cyprus have no code: the maps show who controls an area, as Natural Earth draws it.
const CONTINENTS = {
  Africa: "DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG EH ZM ZW SH SOMALILAND",
  Asia: "AF AM AZ BH BD BT BN KH CN CY GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE NCYPRUS",
  Europe: "AL AD AT BY BE BA BG HR CZ DK EE FO FI FR DE GR GG HU IS IE IM IT JE LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA XK AX",
  "North America": "AI AG AW BS BB BZ BM CA KY CR CU CW DM DO SV GL GD GT HT HN JM MX MS NI PA PR BL KN LC MF PM VC SX TT TC US VG VI",
  "South America": "AR BO BR CL CO EC FK GY PY PE SR UY VE",
  Oceania: "AS AU CK FJ PF GU KI MH FM NR NC NZ NU NF MP PW PG PN WS SB TO VU WF",
};
const SPECIAL = {
  Somaliland: "SOMALILAND", "N. Cyprus": "NCYPRUS",
  "Bosnia and Herz.": "BA", "Central African Rep.": "CF", Congo: "CG", "Dem. Rep. Congo": "CD", "Côte d'Ivoire": "CI", Czechia: "CZ", "Dominican Rep.": "DO",
  "Eq. Guinea": "GQ", eSwatini: "SZ", "Falkland Is.": "FK", Kosovo: "XK", Macedonia: "MK", Myanmar: "MM", Palestine: "PS", "S. Sudan": "SS", "Solomon Is.": "SB",
  "W. Sahara": "EH", "Antigua and Barb.": "AG", "Br. Virgin Is.": "VG", "Cayman Is.": "KY", "Cook Is.": "CK", "Faeroe Is.": "FO", "Fr. Polynesia": "PF", "Hong Kong": "HK",
  Macao: "MO", "Marshall Is.": "MH", "N. Mariana Is.": "MP", "Pitcairn Is.": "PN", "Saint Lucia": "LC", "Saint Helena": "SH", "St-Barthélemy": "BL", "St-Martin": "MF",
  "St. Kitts and Nevis": "KN", "St. Pierre and Miquelon": "PM", "St. Vin. and Gren.": "VC", "São Tomé and Principe": "ST", "Trinidad and Tobago": "TT", "Turks and Caicos Is.": "TC",
  "U.S. Virgin Is.": "VI", "Wallis and Futuna Is.": "WF", Åland: "AX", Turkey: "TR", "United States of America": "US", Vatican: "VA", "Cabo Verde": "CV", "British Virgin Is.": "VG", "Saint Kitts and Nevis": "KN",
};
const display = new Intl.DisplayNames(["en"], { type: "region" });
const byDisplay = new Map(Object.values(CONTINENTS).flatMap((codes) => codes.split(" ")).filter((code) => code.length === 2).map((code) => [display.of(code), code]));
const countryName = (code) => ({ HK: "Hong Kong", MO: "Macao", CD: "Democratic Republic of the Congo", CG: "Republic of the Congo", PS: "Palestine", MM: "Myanmar", TR: "Türkiye", SOMALILAND: "Somaliland", NCYPRUS: "Northern Cyprus" })[code] ?? display.of(code);

/** The countries of one Natural Earth file by ISO code, each with every piece that belongs to it. */
function countriesOf(world) {
  const objects = world.objects.countries.geometries;
  const groups = new Map();
  for (const geometry of objects) {
    const { name } = geometry.properties;
    const code = SPECIAL[name] ?? byDisplay.get(name);
    if (code) groups.set(code, [...(groups.get(code) ?? []), geometry]);
  }
  for (const codes of Object.values(CONTINENTS)) for (const code of codes.split(" ")) if (!groups.has(code)) throw new Error(`No map data for ${code}`);
  return { world, groups, shape: (code) => ({ type: "Feature", properties: {}, geometry: merge(world, groups.get(code)) }) };
}
const atlas = (file, weight) => countriesOf(weight ? simplify(presimplify(structuredClone(require(file))), weight) : structuredClone(require(file)));
const { world, groups, shape } = atlas("world-atlas/countries-50m.json", 0.02);
const outlines = atlas("world-atlas/countries-50m.json");
const detailed = atlas("world-atlas/countries-10m.json");

/** The mainland and what lies near it: overseas parts would make the country itself tiny. */
function near(shapeOf) {
  const polygons = shapeOf.geometry.coordinates.map((coordinates) => ({ type: "Polygon", coordinates }));
  const areas = polygons.map((polygon) => geoArea(polygon));
  const main = areas.indexOf(Math.max(...areas));
  const center = geoCentroid(polygons[main]);
  const radius = Math.max(...polygons[main].coordinates[0].map((point) => geoDistance(center, point)));
  const kept = polygons.filter((polygon, at) => areas[at] > areas[main] * 0.3 || geoDistance(center, geoCentroid(polygon)) < radius * 1.6 + 0.02);
  return { type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: kept.map((polygon) => polygon.coordinates) } };
}

// No outline of their own: scattered atolls and islets draw as specks, and the others have a handful of corners in the data.
const SPECKS = new Set("MV KI FM MH CK PF MP SC SH TO WF VA PN BL SX MF NF NU NR".split(" "));

const escapeXml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const LONG = 800;
/** `shade` steps the one color down for an area; `bold` are the borders between groups of areas. */
function draw(projection, whole, areas, borders, strokeWidth = 1, bold) {
  const pad = 6;
  projection.fitExtent([[pad, pad], [LONG - pad, LONG - pad]], whole);
  const [[x0, y0], [x1, y1]] = geoPath(projection).bounds(whole);
  const width = Math.ceil(x1 - x0 + pad * 2);
  const height = Math.ceil(y1 - y0 + pad * 2);
  const [tx, ty] = projection.translate();
  projection.translate([tx - x0 + pad, ty - y0 + pad]);
  const path = geoPath(projection).digits(1);
  const fills = areas.map(({ id, name, geometry, open, fill = open && OPEN_COLOR, shade }) => {
    const d = path(geometry);
    if (!d) return "";
    const start = `<path${id ? ` id="${id}"` : ""}${fill ? ` fill="${fill}"` : ""}${shade ? ` fill-opacity="${shade}"` : ""} d="${d}"`;
    return id && name ? `${start}><title>${escapeXml(name)}</title></path>` : `${start}/>`;
  }).join("");
  const stroke = (lines, width) => { const d = lines && path(lines); return d ? `<path d="${d}" fill="none" stroke="#fff" stroke-width="${width}" stroke-linejoin="round"/>` : ""; };
  const line = stroke(borders, strokeWidth) + stroke(bold, 2.5);
  return { width, height, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><metadata>Map from https://opf.gallery/maps. Free to use (CC0). A link to opf.gallery is appreciated.</metadata><g fill="${MAP_COLOR}">${fills}</g>${line}</svg>` };
}
const centered = (whole) => { const [x, y] = geoCentroid(whole); return geoAzimuthalEqualArea().rotate([-x, -y]); };

// The part of the earth each continent's map shows: west, south, east, north. A piece of a country is drawn when its middle is
// inside, so Europe's map has Kaliningrad but not the rest of Russia, which would make every other country tiny.
const WINDOWS = { Africa: [-19, -36, 52, 38], Asia: [26, -11, 146, 56], Europe: [-25, 34, 45, 72], "North America": [-168, 7, -10, 84], "South America": [-82, -56, -34, 13], Oceania: [112, -48, 180, 1] };
const inWindow = (continent, coordinates) => {
  const [west, south, east, north] = WINDOWS[continent];
  const [x, y] = geoCentroid({ type: "Polygon", coordinates });
  return x >= west && x <= east && y >= south && y <= north;
};
// Parts of a European country on another continent, by the box they lie in. Without them South America has a hole.
const OVERSEAS = {
  "South America": [["FR", "French Guiana", [-55, 1, -51, 7]]],
  "North America": [["FR", "Guadeloupe", [-62, 15.7, -60.9, 16.6]], ["FR", "Martinique", [-61.4, 14.3, -60.7, 15]]],
  Africa: [["ES", "Canary Islands", [-19, 27, -13, 30]], ["FR", "Mayotte", [44.9, -13.2, 45.4, -12.5]]],
};
const overseas = (continent, shapeOf) => (OVERSEAS[continent] ?? []).map(([code, name, [west, south, east, north]]) => ({ id: slugOf(name), name, geometry: { type: "MultiPolygon",
  coordinates: shapeOf(code).geometry.coordinates.filter((polygon) => { const [x, y] = geoCentroid({ type: "Polygon", coordinates: polygon }); return x > west && x < east && y > south && y < north; }) } }));
const overseasOwners = (continent) => [...new Set((OVERSEAS[continent] ?? []).map(([code]) => code))];
/** `countries` are [code, shape] pairs; the code "" is land that the view leaves open. */
function drawContinent(continent, countries, borders, extra = []) {
  const [west, south, east, north] = WINDOWS[continent];
  const areas = countries.map(([code, { geometry }]) => ({ id: code ? slugOf(countryName(code)) : "", name: code && countryName(code), open: !code, geometry: { type: "MultiPolygon", coordinates: geometry.coordinates.filter((polygon) => inWindow(continent, polygon)) } }))
    .concat(extra).filter((area) => area.geometry.coordinates.length);
  const all = { type: "FeatureCollection", features: areas.map((area) => ({ type: "Feature", properties: {}, geometry: area.geometry })) };
  return draw(geoAzimuthalEqualArea().rotate([-(west + east) / 2, -(south + north) / 2]), all, areas, borders, 1);
}

export function libraryMaps() {
  const maps = [];
  const add = (id, name, kind, tags, drawing) => maps.push({ id, name, kind, tags, ...drawing });
  const land = [...groups.keys()].filter((code) => code !== "AQ");
  const all = land.flatMap((code) => groups.get(code));
  const keyed = new Map(land.flatMap((code) => groups.get(code).map((geometry) => [geometry, code])));
  const countryBorders = (list) => mesh(world, { type: "GeometryCollection", geometries: list }, (a, b) => keyed.get(a) !== keyed.get(b));
  const whole = { type: "Feature", properties: {}, geometry: merge(world, all) };
  add("world", "World", "World and continents", ["globe", "land"], draw(geoNaturalEarth1(), whole, [{ geometry: whole }]));
  add("world-countries", "World with countries", "World and continents", ["globe", "borders"], draw(geoNaturalEarth1(), whole, land.map((code) => ({ id: slugOf(countryName(code)), name: countryName(code), geometry: shape(code) })), countryBorders(all), 0.6));
  for (const [continent, codes] of Object.entries(CONTINENTS)) {
    const present = codes.split(" ");
    add(slugOf(continent), continent, "World and continents", ["continent", "borders"], drawContinent(continent, present.map((code) => [code, shape(code)]), countryBorders([...present, ...overseasOwners(continent)].flatMap((code) => groups.get(code))), overseas(continent, shape)));
  }
  const stateList = states.objects.states.geometries.filter((item) => Number(item.id) <= 56);
  const nation = { type: "Feature", properties: {}, geometry: merge(states, stateList) };
  add("us-states", "United States with states", "United States", ["usa", "america", "borders"], draw(geoAlbersUsa(), nation, stateList.map((item) => ({ id: slugOf(item.properties.name), name: item.properties.name, geometry: feature(states, item) })), mesh(states, { type: "GeometryCollection", geometries: stateList }, (a, b) => a !== b), 1));
  const countyList = counties.objects.counties.geometries.filter((item) => Number(item.id.slice(0, 2)) <= 56);
  const countyNation = { type: "Feature", properties: {}, geometry: merge(counties, countyList) };
  add("us-counties", "United States with counties", "United States", ["usa", "america", "borders", "county"], draw(geoAlbersUsa(), countyNation, [{ geometry: countyNation }], mesh(counties, { type: "GeometryCollection", geometries: countyList }, (a, b) => a !== b), 0.35));
  for (const item of [...stateList].sort((a, b) => a.properties.name.localeCompare(b.properties.name, "en"))) {
    const outline = feature(states, item);
    add(`us-${slugOf(item.properties.name)}`, item.properties.name, "US states", ["usa", "state", "outline"], draw(centered(outline), outline, [{ geometry: outline }]));
  }
  for (const code of [...groups.keys()].sort((a, b) => countryName(a).localeCompare(countryName(b), "en"))) {
    if (SPECKS.has(code)) continue;
    // A small country comes from the detailed file: at 1:50 million it has only a few corners, and Somalia's coast is rough.
    const source = ["SO", "SOMALILAND"].includes(code) || geoArea(shape(code)) < 0.0016 ? detailed : outlines;
    const outline = code === "US" ? nation : near(source.shape(code));
    const continent = Object.entries(CONTINENTS).find(([, codes]) => codes.split(" ").includes(code))?.[0];
    if (!continent) continue;
    add(slugOf(countryName(code)), countryName(code), "Countries", ["country", "outline", continent.toLowerCase(), ...(code.length === 2 ? [code.toLowerCase()] : []), ...(ADJECTIVES[code] ?? [])], draw(code === "US" ? geoAlbersUsa() : centered(outline), outline, [{ geometry: outline }]));
  }
  const help = { tidy, draw, centered, near, slugOf, countryName, CONTINENTS, states, stateList, counties, countyList };
  const { world: combined, business } = combinedMaps(help);
  const from = (kind) => maps.filter((map) => map.kind === kind);
  return [...from("World and continents"), ...combined, ...from("United States"), ...business, ...from("US states"), ...countyMaps(help), ...from("Countries"), ...regionMaps(), ...provinceMaps(help), ...viewMaps()];
}

const data = (name) => JSON.parse(fs.readFileSync(new URL(`../data/maps/${name}.json`, import.meta.url), "utf8"));
const VIEWERS = {
  arg: "Argentina", bdg: "Bangladesh", bra: "Brazil", chn: "China", deu: "Germany", egy: "Egypt", esp: "Spain", fra: "France", gbr: "the United Kingdom", grc: "Greece", idn: "Indonesia",
  ind: "India", isr: "Israel", ita: "Italy", jpn: "Japan", kor: "South Korea", mar: "Morocco", nep: "Nepal", nld: "the Netherlands", pak: "Pakistan", pol: "Poland", prt: "Portugal",
  pse: "Palestine", rus: "Russia", sau: "Saudi Arabia", swe: "Sweden", tur: "Türkiye", twn: "Taiwan", ukr: "Ukraine", usa: "the United States", vnm: "Vietnam",
};
const ownerIn = (view) => ({ properties: { c, v } }) => (view ? v?.[view] ?? c : c);
const EARTH_KM2 = 6371.0088 ** 2;
// Smaller differences can't be seen on a slide.
const VISIBLE_KM2 = 500;
const groupBy = (list, key) => { const groups = new Map(); for (const item of list) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]); return groups; };
const joined = (topology, list) => ({ type: "Feature", properties: {}, geometry: merge(topology, list) });
const view = (map, code) => ({ ...map, id: `${map.id}-view-${code}`, name: `${map.name}, as seen by ${VIEWERS[code]}`, of: map.id, view: VIEWERS[code].replace(/^the /, "") });

/** The maps above as other countries see them, where the difference shows. */
function viewMaps() {
  const topology = data("borders");
  const coarse = simplify(presimplify(structuredClone(topology)), 0.02);
  const areas = topology.objects.areas.geometries;
  const size = areas.map((area) => geoArea(feature(topology, area)) * EARTH_KM2);
  const maps = [];
  // Many views agree on a map: it is drawn once for all of them.
  const drawn = new Map();
  const once = (id, owner, list, make) => {
    const key = `${id} ${list.map(owner).join()}`;
    if (!drawn.has(key)) drawn.set(key, make());
    return drawn.get(key);
  };
  const at = new Map(areas.map((area, index) => [area, index]));
  const disputed = areas.filter(({ properties }) => properties.v);
  const middles = new Map(disputed.map((area) => [area, joined(topology, [area]).geometry.coordinates[0]]));
  const base = (id, name, kind, tags) => ({ id, name, kind, tags });
  for (const code of Object.keys(VIEWERS)) {
    const owner = ownerIn(code);
    const changed = disputed.filter((area) => owner(area) !== area.properties.c);
    const changedKm2 = (test) => changed.reduce((sum, area) => sum + (test(area) ? size[at.get(area)] : 0), 0);
    const land = coarse.objects.areas.geometries.filter((area) => ownerOnMap(owner(area)));
    const byOwner = groupBy(land, owner);
    const lines = (list) => mesh(coarse, { type: "GeometryCollection", geometries: list }, (a, b) => owner(a) !== owner(b));
    if (changedKm2(() => true) > VISIBLE_KM2) {
      const world = base("world-countries", "World with countries", "World and continents", ["globe", "borders"]);
      maps.push(view({ ...world, ...once(world.id, owner, disputed, () => draw(geoNaturalEarth1(), joined(coarse, land), [...byOwner].map(([owned, list]) => ({ id: owned && slugOf(countryName(owned)), name: owned && countryName(owned), open: !owned, geometry: joined(coarse, list).geometry })), lines(land), 0.6)) }, code));
    }
    for (const [continent, codes] of Object.entries(CONTINENTS)) {
      const members = new Set([...codes.split(" "), ""]);
      const inside = (area) => (members.has(owner(area)) || members.has(area.properties.c)) && inWindow(continent, middles.get(area));
      if (changedKm2(inside) <= VISIBLE_KM2) continue;
      const drawing = once(slugOf(continent), owner, disputed, () => {
        // Land the view leaves open belongs on the map of the continent whose country controls it.
        const lists = [...byOwner].map(([owned, list]) => [owned, owned ? list : list.filter((area) => members.has(area.properties.c))]).filter(([owned, list]) => members.has(owned) && list.length);
        return drawContinent(continent, lists.map(([owned, list]) => [owned, joined(coarse, list)]), lines([...lists.flatMap(([, list]) => list), ...overseasOwners(continent).flatMap((owned) => byOwner.get(owned))]), overseas(continent, (owned) => joined(coarse, byOwner.get(owned))));
      });
      maps.push(view({ ...base(slugOf(continent), continent, "World and continents", ["continent", "borders"]), ...drawing }, code));
    }
    for (const country of COUNTRY_CODES) {
      if (SPECKS.has(country) || country === "US" || changedKm2((area) => owner(area) === country || area.properties.c === country) <= VISIBLE_KM2) continue;
      const mine = areas.filter((area) => owner(area) === country);
      if (!mine.length) continue;
      const drawing = once(country, (area) => owner(area) === country, disputed, () => {
        const outline = near(joined(topology, mine));
        return draw(centered(outline), outline, [{ geometry: outline }]);
      });
      maps.push(view({ ...base(slugOf(countryName(country)), countryName(country), "Countries", ["country", "outline"]), ...drawing }, code));
    }
  }
  return maps;
}
const COUNTRY_CODES = Object.values(CONTINENTS).flatMap((codes) => codes.split(" "));
const ownerOnMap = (code) => code !== "AQ" && (code === "" || COUNTRY_CODES.includes(code));

// Natural Earth lists districts for these countries, too many to read on a slide. They are joined into the regions people know.
const REGION_OF = { ...Object.fromEntries("FR IT ES SI LV PH UG AZ HU BF GN XK".split(" ").map((code) => [code, "r"])), GB: "u" };
// Malta and North Macedonia have many small towns and no complete list of regions.
const NO_REGIONS = new Set(["US", "MT", "MK", "SOMALILAND", "NCYPRUS"]);
// Where a country counts land it claims to one of its own provinces, or to a province of its own.
const CLAIMED = {
  chn: { "Arunachal Pradesh": "Tibet", TW: "Taiwan" }, twn: { "Arunachal Pradesh": "Tibet" },
  ind: { "Azad Kashmir": "Jammu and Kashmir", "Gilgit-Baltistan": "Ladakh" },
};
// Islands so far out that they would shrink the country: Svalbard and Jan Mayen, and Chile's islands in the Pacific.
const FAR = { NO: (x, y) => y > 72 || x < 0, CL: (x) => x < -77 };
const PROPER = { "MX Mexico": "Mexico City", "BR Federal": "Federal District", "DE Free Hanseatic Bremen": "Bremen" };
const tidy = (name, country) => PROPER[`${country} ${name}`] ?? name.replace(/ \((Region|CAR|ARMM).*\)$/, "").replace(/ (Economic Region|Voivodeship)$/, "").replace(/^Canary Is\.$/, "Canary Islands");

// What people call the areas of a country. "Regions" for the others.
const WORDS = {
  provinces: "AF AR BE BG CD CN CR CU DO DZ EC ID IR KH KR LA MN MZ NL PA PK PL RW TH TR VN ZA ZM ZW", states: "AT BR DE MX MY NG SD SS VE", "states and territories": "AU IN", "provinces and territories": "CA",
  counties: "EE HR IE LT NO RO SE", prefectures: "JP", cantons: "CH", departments: "BO CO GT HN NI PY SV UY", governorates: "EG IQ JO LB OM SY TN YE", districts: "LK PT", emirates: "AE", parishes: "JM", nations: "GB",
};
const wordOf = (code) => Object.entries(WORDS).find(([, codes]) => codes.split(" ").includes(code))?.[0] ?? "regions";
// "Canadian provinces" finds Canada.
const ADJECTIVES = Object.fromEntries("AR argentine,AU australian,AT austrian,BE belgian,BR brazilian,CA canadian,CL chilean,CN chinese,CO colombian,DK danish,NL dutch,EG egyptian,FI finnish,FR french,DE german,GR greek,HU hungarian,IN indian,ID indonesian,IE irish,IT italian,JP japanese,KE kenyan,KR korean,MY malaysian,MX mexican,NZ zealand,NG nigerian,NO norwegian,PK pakistani,PE peruvian,PH philippine,PL polish,PT portuguese,RO romanian,RU russian,SA saudi,ZA african,ES spanish,SE swedish,CH swiss,TW taiwanese,TH thai,TR turkish turkey,UA ukrainian,GB british uk,VN vietnamese".split(",").map((entry) => [entry.slice(0, 2), entry.slice(3).split(" ")]));

/** The countries with their states, provinces or regions. */
function regionMaps() {
  const topology = data("regions");
  const all = topology.objects.areas.geometries;
  const size = all.map((area) => geoArea(feature(topology, area)) * EARTH_KM2);
  const kmOf = new Map(all.map((area, at) => [area, size[at]]));
  const own = ({ c, n, r, u }) => `${c}|${tidy((REGION_OF[c] === "r" ? r : REGION_OF[c] === "u" ? u : "") || n, c)}`;
  const provinceKm2 = new Map();
  for (const area of all) provinceKm2.set(own(area.properties), (provinceKm2.get(own(area.properties)) ?? 0) + kmOf.get(area));
  const touching = neighbors(all);
  const position = new Map(all.map((area, at) => [area, at]));
  const defaults = groupBy(all, ownerIn());
  const maps = [], open = [];

  /** Which of the country's regions each of its areas belongs to. A cut-off part of a foreign province joins the region it touches. */
  function regionsOf(country, areas, code) {
    const names = new Map();
    const pending = [];
    for (const area of areas) {
      const { c, n } = area.properties;
      const claimed = CLAIMED[code]?.[n] ?? CLAIMED[code]?.[c];
      const key = own(area.properties);
      const name = key.slice(key.indexOf("|") + 1);
      if (c !== country && claimed) names.set(area, claimed);
      else if (c === country || kmOf.get(area) > provinceKm2.get(key) * 0.6) names.set(area, name);
      else pending.push([area, name]);
    }
    for (const [area, name] of pending) {
      const beside = touching[position.get(area)].map((at) => all[at]).filter((other) => names.has(other)).sort((a, b) => kmOf.get(b) - kmOf.get(a))[0];
      names.set(area, beside ? names.get(beside) : name);
    }
    return names;
  }
  const drawn = new Map();
  function drawRegions(country, areas, code) {
    const names = regionsOf(country, areas, code);
    // Views that agree on the country share one drawing.
    const key = `${country} ${areas.map((area) => `${position.get(area)}${names.get(area)}`).join()}`;
    if (!drawn.has(key)) drawn.set(key, drawNames(areas, names, FAR[country]));
    return drawn.get(key);
  }
  function drawNames(areas, names, isFar = () => false) {
    const outline = near(joined(topology, areas));
    outline.geometry.coordinates = outline.geometry.coordinates.filter((polygon) => !isFar(...geoCentroid({ type: "Polygon", coordinates: polygon })));
    const far = joined(topology, areas).geometry.coordinates.filter((polygon) => !outline.geometry.coordinates.some((kept) => String(kept[0][0]) === String(polygon[0][0])));
    const shapes = [...groupBy(areas, (area) => names.get(area))].map(([name, list]) => ({ id: slugOf(name), name, geometry: { type: "MultiPolygon", coordinates: merge(topology, list).coordinates.filter((polygon) => {
      const middle = geoCentroid({ type: "Polygon", coordinates: polygon });
      return !far.some((dropped) => geoContains({ type: "Polygon", coordinates: dropped }, middle));
    }) } })).filter(({ geometry }) => geometry.coordinates.length);
    const lines = mesh(topology, { type: "GeometryCollection", geometries: areas }, (a, b) => a !== b && names.get(a) !== names.get(b));
    return { count: shapes.length, drawing: draw(centered(outline), outline, shapes, lines, shapes.length > 40 ? 0.8 : 1.2) };
  }
  const disputed = all.filter(({ properties }) => properties.v);
  for (const country of [...defaults.keys()].filter((code) => COUNTRY_CODES.includes(code) && !SPECKS.has(code) && !NO_REGIONS.has(code)).sort((a, b) => countryName(a).localeCompare(countryName(b), "en"))) {
    const { count, drawing } = drawRegions(country, defaults.get(country));
    if (count < 3) continue;
    const map = { id: `${slugOf(countryName(country))}-regions`, name: `${countryName(country)} with ${wordOf(country)}`, kind: "Countries with regions", tags: ["country", "regions", "states", "provinces", "borders", country.toLowerCase(), ...(ADJECTIVES[country] ?? [])] };
    maps.push({ ...map, ...drawing });
    for (const code of Object.keys(VIEWERS)) {
      const owner = ownerIn(code);
      const different = disputed.reduce((sum, area) => sum + ((owner(area) === country) !== (area.properties.c === country) ? kmOf.get(area) : 0), 0);
      if (different <= VISIBLE_KM2) continue;
      const areas = all.filter((area) => owner(area) === country);
      if (areas.length) open.push(view({ ...map, ...drawRegions(country, areas, code).drawing }, code));
    }
  }
  return [...maps, ...open];
}
