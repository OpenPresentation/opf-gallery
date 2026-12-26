// Draws the maps of /maps from public-domain map data: Natural Earth (world-atlas) and the US Census Bureau (us-atlas).
// Every map is one color, so one replacement recolors it. Borders between areas are gaps, drawn as white lines.
import { createRequire } from "node:module";
import { geoAlbersUsa, geoArea, geoAzimuthalEqualArea, geoCentroid, geoContains, geoDistance, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature, merge, mesh } from "topojson-client";
import { presimplify, simplify } from "topojson-simplify";

const require = createRequire(import.meta.url);
const states = require("us-atlas/states-10m.json");
const counties = require("us-atlas/counties-10m.json");
export const MAP_COLOR = "#2f5d8c";

export const slugOf = (name) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "and").replace(/[’'.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ISO 3166-1 alpha-2 codes by continent, as the United Nations groups them (Russia with Europe, Turkey and Cyprus with Asia).
const CONTINENTS = {
  Africa: "DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG EH ZM ZW SH",
  Asia: "AF AM AZ BH BD BT BN KH CN CY GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE",
  Europe: "AL AD AT BY BE BA BG HR CZ DK EE FO FI FR DE GR GG HU IS IE IM IT JE LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA XK AX",
  "North America": "AI AG AW BS BB BZ BM CA KY CR CU CW DM DO SV GL GD GT HT HN JM MX MS NI PA PR BL KN LC MF PM VC SX TT TC US VG VI",
  "South America": "AR BO BR CL CO EC FK GY PY PE SR UY VE",
  Oceania: "AS AU CK FJ PF GU KI MH FM NR NC NZ NU NF MP PW PG PN WS SB TO VU WF",
};
const SPECIAL = {
  "Bosnia and Herz.": "BA", "Central African Rep.": "CF", Congo: "CG", "Dem. Rep. Congo": "CD", "Côte d'Ivoire": "CI", Czechia: "CZ", "Dominican Rep.": "DO",
  "Eq. Guinea": "GQ", eSwatini: "SZ", "Falkland Is.": "FK", Kosovo: "XK", Macedonia: "MK", Myanmar: "MM", Palestine: "PS", "S. Sudan": "SS", "Solomon Is.": "SB",
  "W. Sahara": "EH", "Antigua and Barb.": "AG", "Br. Virgin Is.": "VG", "Cayman Is.": "KY", "Cook Is.": "CK", "Faeroe Is.": "FO", "Fr. Polynesia": "PF", "Hong Kong": "HK",
  Macao: "MO", "Marshall Is.": "MH", "N. Mariana Is.": "MP", "Pitcairn Is.": "PN", "Saint Lucia": "LC", "Saint Helena": "SH", "St-Barthélemy": "BL", "St-Martin": "MF",
  "St. Kitts and Nevis": "KN", "St. Pierre and Miquelon": "PM", "St. Vin. and Gren.": "VC", "São Tomé and Principe": "ST", "Trinidad and Tobago": "TT", "Turks and Caicos Is.": "TC",
  "U.S. Virgin Is.": "VI", "Wallis and Futuna Is.": "WF", Åland: "AX", Turkey: "TR", "United States of America": "US", Vatican: "VA", "Cabo Verde": "CV", "British Virgin Is.": "VG", "Saint Kitts and Nevis": "KN",
};
const display = new Intl.DisplayNames(["en"], { type: "region" });
const byDisplay = new Map(Object.values(CONTINENTS).flatMap((codes) => codes.split(" ")).map((code) => [display.of(code), code]));
const countryName = (code) => ({ HK: "Hong Kong", MO: "Macao", CD: "Democratic Republic of the Congo", CG: "Republic of the Congo", PS: "Palestine", MM: "Myanmar", TR: "Türkiye" })[code] ?? display.of(code);

const parts = (geometry) => (geometry.type === "Polygon" ? [geometry.arcs] : geometry.arcs);

/** The countries of one Natural Earth file by ISO code, each with every piece that belongs to it. */
function countriesOf(world) {
  const objects = world.objects.countries.geometries;
  const named = (name) => objects.find((item) => item.properties.name === name);
  // Natural Earth draws who controls an area. These follow the borders the United Nations recognizes:
  // Crimea is part of Ukraine, Somaliland of Somalia and northern Cyprus of Cyprus.
  const russia = named("Russia");
  const at = parts(russia).findIndex((arcs) => geoContains(feature(world, { type: "Polygon", arcs }), [34.3, 45.3]));
  if (at < 0) throw new Error("Crimea is no longer a part of its own in the map data");
  const owners = new Map([[named("Somaliland"), "Somalia"], [named("N. Cyprus"), "Cyprus"]]);
  const crimea = { type: "Polygon", arcs: russia.arcs[at], properties: {} };
  russia.arcs = russia.arcs.filter((_, index) => index !== at);
  objects.push(crimea);
  owners.set(crimea, "Ukraine");
  const groups = new Map();
  for (const geometry of objects) {
    const name = owners.get(geometry) ?? geometry.properties.name;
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

const LONG = 800;
function draw(projection, whole, areas, borders, strokeWidth = 1) {
  const pad = 6;
  projection.fitExtent([[pad, pad], [LONG - pad, LONG - pad]], whole);
  const [[x0, y0], [x1, y1]] = geoPath(projection).bounds(whole);
  const width = Math.ceil(x1 - x0 + pad * 2);
  const height = Math.ceil(y1 - y0 + pad * 2);
  const [tx, ty] = projection.translate();
  projection.translate([tx - x0 + pad, ty - y0 + pad]);
  const path = geoPath(projection).digits(1);
  const fills = areas.map(({ id, geometry }) => {
    const d = path(geometry);
    return d ? `<path${id ? ` id="${id}"` : ""} d="${d}"/>` : "";
  }).join("");
  const line = borders ? `<path d="${path(borders)}" fill="none" stroke="#fff" stroke-width="${strokeWidth}" stroke-linejoin="round"/>` : "";
  return { width, height, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><metadata>Map from https://opf.gallery/maps. Free to use (CC0). A link to opf.gallery is appreciated.</metadata><g fill="${MAP_COLOR}">${fills}</g>${line}</svg>` };
}
const centered = (whole) => { const [x, y] = geoCentroid(whole); return geoAzimuthalEqualArea().rotate([-x, -y]); };

export function libraryMaps() {
  const maps = [];
  const add = (id, name, kind, tags, drawing) => maps.push({ id, name, kind, tags, ...drawing });
  const land = [...groups.keys()].filter((code) => code !== "AQ");
  const all = land.flatMap((code) => groups.get(code));
  const keyed = new Map(land.flatMap((code) => groups.get(code).map((geometry) => [geometry, code])));
  const countryBorders = (list) => mesh(world, { type: "GeometryCollection", geometries: list }, (a, b) => keyed.get(a) !== keyed.get(b));
  const whole = { type: "Feature", properties: {}, geometry: merge(world, all) };
  add("world", "World", "World and continents", ["globe", "land"], draw(geoNaturalEarth1(), whole, [{ geometry: whole }]));
  add("world-countries", "World with countries", "World and continents", ["globe", "borders"], draw(geoNaturalEarth1(), whole, land.map((code) => ({ id: slugOf(countryName(code)), geometry: shape(code) })), countryBorders(all), 0.6));
  // The part of the earth each continent's map shows: west, south, east, north. A piece of a country is drawn when its middle is
  // inside, so Europe's map has Kaliningrad but not the rest of Russia, which would make every other country tiny.
  const windows = { Africa: [-19, -36, 52, 38], Asia: [26, -11, 146, 56], Europe: [-25, 34, 45, 72], "North America": [-168, 7, -10, 84], "South America": [-82, -56, -34, 13], Oceania: [112, -48, 180, 1] };
  for (const [continent, codes] of Object.entries(CONTINENTS)) {
    const [west, south, east, north] = windows[continent];
    const inside = (polygon) => { const [x, y] = geoCentroid({ type: "Polygon", coordinates: polygon }); return x >= west && x <= east && y >= south && y <= north; };
    const areas = codes.split(" ").map((code) => {
      const coordinates = shape(code).geometry.coordinates.filter(inside);
      return { id: slugOf(countryName(code)), geometry: { type: "MultiPolygon", coordinates } };
    }).filter((area) => area.geometry.coordinates.length);
    const members = codes.split(" ").flatMap((code) => groups.get(code));
    const allAreas = { type: "FeatureCollection", features: areas.map((area) => ({ type: "Feature", properties: {}, geometry: area.geometry })) };
    add(slugOf(continent), continent, "World and continents", ["continent", "borders"], draw(geoAzimuthalEqualArea().rotate([-(west + east) / 2, -(south + north) / 2]), allAreas, areas, countryBorders(members), 1));
  }
  const stateList = states.objects.states.geometries.filter((item) => Number(item.id) <= 56);
  const nation = { type: "Feature", properties: {}, geometry: merge(states, stateList) };
  add("us-states", "United States with states", "United States", ["usa", "america", "borders"], draw(geoAlbersUsa(), nation, stateList.map((item) => ({ id: slugOf(item.properties.name), geometry: feature(states, item) })), mesh(states, { type: "GeometryCollection", geometries: stateList }, (a, b) => a !== b), 1));
  const countyList = counties.objects.counties.geometries.filter((item) => Number(item.id.slice(0, 2)) <= 56);
  const countyNation = { type: "Feature", properties: {}, geometry: merge(counties, countyList) };
  add("us-counties", "United States with counties", "United States", ["usa", "america", "borders", "county"], draw(geoAlbersUsa(), countyNation, [{ geometry: countyNation }], mesh(counties, { type: "GeometryCollection", geometries: countyList }, (a, b) => a !== b), 0.35));
  for (const item of [...stateList].sort((a, b) => a.properties.name.localeCompare(b.properties.name, "en"))) {
    const outline = feature(states, item);
    add(`us-${slugOf(item.properties.name)}`, item.properties.name, "US states", ["usa", "state", "outline"], draw(centered(outline), outline, [{ geometry: outline }]));
  }
  for (const code of [...groups.keys()].sort((a, b) => countryName(a).localeCompare(countryName(b), "en"))) {
    if (SPECKS.has(code)) continue;
    // A small country comes from the detailed file: at 1:50 million it has only a few corners.
    // Cyprus stays with the other one, where the buffer zone is no hole.
    const source = code !== "CY" && geoArea(shape(code)) < 0.0016 ? detailed : outlines;
    const outline = code === "US" ? nation : near(source.shape(code));
    const continent = Object.entries(CONTINENTS).find(([, codes]) => codes.split(" ").includes(code))?.[0];
    if (!continent) continue;
    add(slugOf(countryName(code)), countryName(code), "Countries", ["country", "outline", continent.toLowerCase(), code.toLowerCase()], draw(code === "US" ? geoAlbersUsa() : centered(outline), outline, [{ geometry: outline }]));
  }
  return maps;
}
