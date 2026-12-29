// The maps of /maps that join things people show together (the continents, the US and Canada, sales regions), and the ones of a
// single state or province. library-maps.mjs draws them; everything comes from the same public-domain data.
// These maps show who controls an area, and have no other versions.
import fs from "node:fs";
import { geoAlbersUsa, geoArea, geoAzimuthalEqualArea, geoCentroid, geoNaturalEarth1 } from "d3-geo";
import { feature, merge, mesh } from "topojson-client";
import { presimplify, simplify } from "topojson-simplify";

const OUTSIDE = "#c9cfd7";
const EU = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE";
// Bulgaria is the 21st member of the euro area, since January 2026.
const EURO = "AT BE BG HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES";
const CENTRAL_AMERICA = "BZ CR SV GT HN NI PA";
const CARIBBEAN = "CU DO HT JM BS TT PR LC VC GD BB DM AG KN AW CW KY TC VG VI AI MS";
const MIDDLE_EAST = "TR CY NCYPRUS IL PS LB SY JO IQ IR SA YE OM AE QA BH KW EG";
const NORTH_AFRICA = "MA EH DZ TN LY EG";
const SOUTHEAST_ASIA = "BN KH ID LA MY MM PH SG TH TL VN";
// The four regions and nine divisions of the US Census Bureau, by state code.
const CENSUS = {
  Northeast: { "New England": "09 23 25 33 44 50", "Middle Atlantic": "34 36 42" },
  Midwest: { "East North Central": "17 18 26 39 55", "West North Central": "19 20 27 29 31 38 46" },
  South: { "South Atlantic": "10 11 12 13 24 37 45 51 54", "East South Central": "01 21 28 47", "West South Central": "05 22 40 48" },
  West: { Mountain: "04 08 16 30 32 35 49 56", Pacific: "02 06 15 41 53" },
};

const topology = JSON.parse(fs.readFileSync(new URL("../data/maps/regions.json", import.meta.url), "utf8"));
const weighed = presimplify(structuredClone(topology));
const simplified = (weight) => simplify(structuredClone(weighed), weight);
/** A tiny island that lost its corners turns inside out and would cover the globe. */
const joined = (source, list) => ({ type: "MultiPolygon", coordinates: merge(source, list).coordinates.filter((coordinates) => { const area = geoArea({ type: "Polygon", coordinates }); return area > 0 && area < 6; }) });
const grouped = (list, key) => { const groups = new Map(); for (const item of list) { const name = key(item); if (name) groups.set(name, [...(groups.get(name) ?? []), item]); } return groups; };
const middleOf = (source, item) => geoCentroid(joined(source, [item]));
const inBox = ([x, y], [west, south, east, north]) => x > west && x < east && y > south && y < north;
const DC = "District of Columbia";

export function combinedMaps({ tidy, draw, slugOf, countryName, CONTINENTS, states, stateList }) {
  const continentOf = new Map(Object.entries(CONTINENTS).flatMap(([continent, codes]) => codes.split(" ").map((code) => [code, continent])));
  const areasOf = (source) => source.objects.areas.geometries;
  const codeOf = ({ properties }) => properties.c;
  /** One drawing: the areas of `groups` (name, list, shade or fill), a border between any two, a bold one where `block` changes. */
  function plot(source, projection, groups, { width = 1, block } = {}) {
    const owner = new Map(groups.flatMap(({ name, list }) => list.map((item) => [item, name])));
    const all = { type: "GeometryCollection", geometries: [...owner.keys()] };
    const areas = groups.map(({ name, list, shade, fill }) => ({ id: slugOf(name), name, shade, fill, geometry: joined(source, list) })).filter(({ geometry }) => geometry.coordinates.length);
    const whole = { type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: areas.flatMap(({ geometry }) => geometry.coordinates) } };
    return draw(projection, whole, areas, width ? mesh(source, all, (a, b) => a !== b && owner.get(a) !== owner.get(b)) : null, width, block && mesh(source, all, (a, b) => a !== b && block(a) !== block(b)));
  }
  const flat = (x, y) => geoAzimuthalEqualArea().rotate([-x, -y]);
  const map = (kind) => (id, name, tags, drawing) => ({ id, name, kind, tags, ...drawing });

  const coarse = simplified(0.01), fine = simplified(0.004), detailed = simplified(0.0015);
  const middles = new Map([coarse, fine, detailed].map((source) => [source, new Map()]));
  const middle = (source, item) => { const known = middles.get(source); if (!known.has(item)) known.set(item, middleOf(source, item)); return known.get(item); };

  // The continents. Russia is cut at the Urals, and the overseas parts of France and Spain lie where they lie.
  const continentAt = (source) => (item) => {
    const { c, r } = item.properties;
    if (c === "AQ") return "Antarctica";
    if (c === "RU" && ["Urals", "Siberian", "Far Eastern"].includes(r)) return "Asia";
    if (c === "FR" || c === "ES") {
      const at = middle(source, item);
      if (inBox(at, [-55, 1, -51, 7])) return "South America";
      if (inBox(at, [-64, 14, -60, 19])) return "North America";
      if (inBox(at, [-19, 27, -13, 30]) || inBox(at, [43, -22, 56, -12])) return "Africa";
    }
    return continentOf.get(c);
  };
  const shades = { "North America": 1, "South America": 0.7, Europe: 0.55, Africa: 0.85, Asia: 1, Oceania: 0.7, Antarctica: 0.4 };
  const steps = (groups, shade) => [...groups].map(([name, list]) => ({ name, list, shade: shade(name, list) === 1 ? undefined : shade(name, list) }));
  const world = map("World and continents");
  const isAmerica = (item) => ["US", "CA", "MX"].includes(codeOf(item));
  const stateName = (source) => (item) => (codeOf(item) === "US" && item.properties.n === "Washington" && middle(source, item)[0] > -100 ? DC : tidy(item.properties.n, codeOf(item)));
  const countryShade = { US: 1, CA: 0.65, MX: 0.45 };
  // Hawaii 30 degrees east of its place, west of Mexico: at its place it would make the rest of the map a third smaller. A turn
  // around the pole keeps its shape and its size.
  const nearer = structuredClone(detailed);
  middles.set(nearer, new Map());
  const hawaii = areasOf(nearer).filter((item) => codeOf(item) === "US" && item.properties.n === "Hawaii").flatMap(({ arcs }) => arcs.flat(Infinity)).map((at) => (at < 0 ? ~at : at));
  for (const at of new Set(hawaii)) {
    const arc = nearer.arcs[at];
    if (nearer.transform) arc[0][0] += 30 / nearer.transform.scale[0];
    else for (const point of arc) point[0] += 30;
  }
  const america = (codes, x, y, kept = () => true) => {
    const name = stateName(nearer);
    const list = areasOf(nearer).filter((item) => isAmerica(item) && codes.includes(codeOf(item)) && kept(name(item)));
    return plot(nearer, flat(x, y), steps(grouped(list, name), (_, [item]) => countryShade[codeOf(item)]), { width: 0.8, block: codeOf });
  };
  /** Whole countries together, each its own area. */
  const countries = (source, codes, x, y, { box, among = codes, width = 1.2 } = {}) => {
    const members = new Set(codes.split(" "));
    const list = areasOf(source).filter((item) => among.split(" ").includes(codeOf(item)) && (!box || inBox(middle(source, item), box)));
    return plot(source, flat(x, y), [...grouped(list, codeOf)].map(([code, own]) => ({ name: countryName(code), list: own, fill: members.has(code) ? undefined : OUTSIDE })), { width });
  };
  const americas = `${CONTINENTS["North America"]} ${CONTINENTS["South America"]}`;
  const pacific = areasOf(coarse).filter((item) => continentOf.has(codeOf(item)));
  const worldMaps = [
    world("world-continents", "World with continents", ["globe", "continent", "seven", "antarctica"], plot(coarse, geoNaturalEarth1(), steps(grouped(areasOf(coarse), continentAt(coarse)), (name) => shades[name]), { width: 1.5 })),
    world("world-countries-pacific", "World with countries, Pacific in the middle", ["globe", "borders", "asia"], plot(coarse, geoNaturalEarth1().rotate([-155, 0]), [...grouped(pacific, codeOf)].map(([code, list]) => ({ name: countryName(code), list })), { width: 0.6 })),
    world("us-canada", "United States and Canada with states and provinces", ["usa", "north", "america", "territories", "borders", "together"], america(["US", "CA"], -98, 48)),
    world("north-america-states", "United States, Canada and Mexico with states and provinces", ["usa", "north", "america", "nafta", "usmca", "territories", "borders", "together"], america(["US", "CA", "MX"], -98, 45)),
    world("us-mexico", "United States and Mexico with states, without Alaska and Hawaii", ["usa", "america", "mexican", "borders", "together"], america(["US", "MX"], -100, 37, (name) => name !== "Alaska" && name !== "Hawaii")),
    world("americas", "Americas", ["north", "south", "latin", "continent", "borders", "together"], countries(fine, americas, -80, 15, { box: [-170, -56, -10, 84], width: 0.8 })),
    world("asia-russia", "Asia with Russia", ["continent", "borders", "eurasia", "russian"], countries(fine, `${CONTINENTS.Asia} RU`, 95, 45, { width: 0.8 })),
    world("antarctica", "Antarctica", ["continent", "south", "pole", "outline"], plot(detailed, flat(0, -90), [{ name: "Antarctica", list: areasOf(detailed).filter((item) => codeOf(item) === "AQ") }], { width: 0 })),
  ];

  const latin = new Set(`${CONTINENTS["South America"]} MX ${CENTRAL_AMERICA} ${CARIBBEAN} MF SX BL`.split(" "));
  const middleEast = new Set(MIDDLE_EAST.split(" "));
  const salesRegion = (item) => {
    const code = codeOf(item), continent = continentAt(coarse)(item);
    if (continent === "Antarctica" || !continent) return null;
    if (continent === "South America" || latin.has(code)) return "Latin America (LATAM)";
    if (continent === "North America") return "North America (NA)";
    return ["Europe", "Africa"].includes(continent) || ["RU", "AM", "AZ", "GE"].includes(code) || middleEast.has(code) ? "Europe, Middle East and Africa (EMEA)" : "Asia-Pacific (APAC)";
  };
  const sales = grouped(areasOf(coarse), salesRegion);
  const salesShade = { "North America (NA)": 1, "Latin America (LATAM)": 0.7, "Europe, Middle East and Africa (EMEA)": 0.5, "Asia-Pacific (APAC)": 0.85 };
  const codesIn = (region) => [...new Set(sales.get(region).map(codeOf))];
  /** One sales region with its countries. */
  const salesMap = (region, rotate) => plot(coarse, geoNaturalEarth1().rotate([-rotate, 0]), codesIn(region).map((code) => ({ name: code === "FR" && region.includes("LATAM") ? "French Guiana" : countryName(code), list: sales.get(region).filter((item) => codeOf(item) === code) })), { width: 0.8 });
  const census = (level) => {
    const at = new Map(Object.entries(CENSUS).flatMap(([region, divisions]) => Object.entries(divisions).flatMap(([division, codes]) => codes.split(" ").map((code) => [code, { region, division }]))));
    const shade = { Northeast: 0.5, Midwest: 0.8, West: 0.65, South: 1, "New England": 1, "Middle Atlantic": 0.6, "East North Central": 0.8, "West North Central": 0.55, "South Atlantic": 1, "East South Central": 0.65, "West South Central": 0.85, Mountain: 1, Pacific: 0.7 };
    const groupOf = ({ id }) => at.get(id)[level];
    const areas = stateList.map((item) => ({ id: slugOf(item.properties.name), name: item.properties.name, shade: shade[groupOf(item)] === 1 ? undefined : shade[groupOf(item)], geometry: feature(states, item) }));
    const all = { type: "GeometryCollection", geometries: stateList };
    return draw(geoAlbersUsa(), { type: "Feature", properties: {}, geometry: merge(states, stateList) }, areas, mesh(states, all, (a, b) => a !== b), 0.8, mesh(states, all, (a, b) => a !== b && groupOf(a) !== groupOf(b)));
  };
  const business = map("Business regions");
  const europe = `${CONTINENTS.Europe.replace(/\bRU\b/, "")} CY NCYPRUS`.split(/\s+/).join(" ");
  const mainland = [-25, 34, 45, 71.5];
  const sub = CONTINENTS.Africa.split(" ").filter((code) => !NORTH_AFRICA.split(" ").includes(code)).join(" ");
  return { world: worldMaps, business: [
    business("sales-regions", "Sales regions: NA, LATAM, EMEA, APAC", ["world", "business", "global", "territories"], plot(coarse, geoNaturalEarth1(), steps(sales, (name) => salesShade[name]), { width: 1.5 })),
    business("emea", "EMEA: Europe, Middle East and Africa", ["sales", "business"], salesMap("Europe, Middle East and Africa (EMEA)", 30)),
    business("apac", "APAC: Asia-Pacific", ["sales", "business", "asia", "pacific"], salesMap("Asia-Pacific (APAC)", 120)),
    business("latam", "LATAM: Latin America", ["sales", "business", "south", "central"], salesMap("Latin America (LATAM)", -75)),
    business("us-census-regions", "US census regions", ["usa", "united", "states", "northeast", "midwest", "south", "west", "sales"], census("region")),
    business("us-census-divisions", "US census divisions", ["usa", "united", "states", "new", "england", "mountain", "pacific", "sales"], census("division")),
    business("european-union", "European Union", ["eu", "europe", "members"], countries(fine, EU, 10, 53, { among: europe, box: mainland })),
    business("euro-area", "Euro area", ["eurozone", "eu", "europe", "currency"], countries(fine, EURO, 10, 53, { among: europe, box: mainland })),
    business("uk-ireland", "United Kingdom and Ireland", ["british", "isles", "uki", "europe"], countries(detailed, "GB IE IM", -4, 54.5)),
    business("nordics", "Nordic countries", ["nordics", "scandinavia", "europe"], countries(fine, "DK NO SE FI IS AX", 12, 63, { box: [-25, 54, 32, 71.5] })),
    business("baltics", "Baltic countries", ["baltics", "europe"], countries(detailed, "EE LV LT", 25, 57)),
    business("dach", "DACH: Germany, Austria and Switzerland", ["german", "europe", "liechtenstein"], countries(detailed, "DE AT CH LI", 11, 50)),
    business("benelux", "Benelux", ["belgium", "netherlands", "luxembourg", "europe"], countries(detailed, "BE NL LU", 5, 51, { box: [2, 49, 8, 54] })),
    business("middle-east", "Middle East", ["mena", "gulf", "asia"], countries(fine, MIDDLE_EAST, 44, 28)),
    business("gulf-states", "Gulf states (GCC)", ["middle", "east", "cooperation", "council"], countries(detailed, "SA AE QA BH KW OM", 48, 24)),
    business("north-africa", "North Africa", ["mena", "maghreb"], countries(fine, NORTH_AFRICA, 10, 27)),
    business("sub-saharan-africa", "Sub-Saharan Africa", ["africa"], countries(fine, sub, 20, -3, { box: [-26, -36, 52, 24] })),
    business("south-asia", "South Asia", ["india", "asian"], countries(fine, "AF BD BT IN LK NP PK", 78, 24)),
    business("southeast-asia", "Southeast Asia (ASEAN)", ["asian", "south", "east"], countries(fine, SOUTHEAST_ASIA, 115, 5)),
    business("east-asia", "East Asia", ["asian", "china", "japan", "korea"], countries(fine, "CN HK MO TW JP KR KP MN", 110, 36)),
    business("central-asia", "Central Asia", ["asian"], countries(fine, "KZ KG TJ TM UZ", 67, 43)),
    business("australia-new-zealand", "Australia and New Zealand", ["anz", "oceania"], countries(fine, "AU NZ", 145, -30, { box: [112, -48, 180, -9] })),
    business("central-america", "Central America", ["latin"], countries(detailed, CENTRAL_AMERICA, -85, 13)),
    business("caribbean", "Caribbean", ["islands", "latin"], countries(detailed, CARIBBEAN, -72, 18)),
  ] };
}

/** Every US state with its counties. DC is one county. */
export function countyMaps({ draw, centered, slugOf, counties, countyList, stateList }) {
  const word = { AK: "boroughs", LA: "parishes" };
  const by = grouped(countyList, ({ id }) => id.slice(0, 2));
  return [...stateList].filter(({ id }) => id !== "11").sort((a, b) => a.properties.name.localeCompare(b.properties.name, "en")).map((state) => {
    const list = by.get(state.id);
    const names = grouped(list, ({ properties }) => properties.name);
    // Virginia has a Fairfax County and a city of Fairfax beside it; the Census numbers the cities from 510.
    const nameOf = ({ id, properties: { name } }) => (names.get(name).length > 1 && Number(id.slice(2)) >= 510 ? `${name} (city)` : name);
    const outline = { type: "Feature", properties: {}, geometry: merge(counties, list) };
    const drawing = draw(centered(outline), outline, list.map((item) => ({ id: slugOf(nameOf(item)), name: nameOf(item), geometry: feature(counties, item) })), mesh(counties, { type: "GeometryCollection", geometries: list }, (a, b) => a !== b), 0.8);
    const { name } = state.properties;
    return { id: `us-${slugOf(name)}-counties`, name: `${name} with ${word[{ Alaska: "AK", Louisiana: "LA" }[name]] ?? "counties"}`, kind: "US states with counties", tags: ["usa", "state", "county", "counties", "borders"], ...drawing };
  });
}

const PROVINCES = { CA: ["canadian", "province", "territory"], MX: ["mexican", "state"], BR: ["brazilian", "state"], IN: ["indian", "state", "territory"], AU: ["australian", "state", "territory"], DE: ["german", "state"], GB: ["uk", "british", "nation"] };
// Reefs and islets, and two Indian territories in pieces hundreds of kilometers apart.
const NOT_ALONE = new Set(["Dadra and Nagar Haveli and Daman and Diu", "Puducherry", "Jervis Bay Territory", "Cocos", "Macquarie Island", "Lord Howe Island", "Coral Sea Islands", "Christmas Island", "Ashmore and Cartier Islands", "Lakshadweep"]);
/** The states and provinces of seven countries, one by one. */
export function provinceMaps({ draw, centered, near, slugOf, countryName, tidy }) {
  const list = topology.objects.areas.geometries;
  const small = JSON.parse(fs.readFileSync(new URL("../data/maps/small-provinces.json", import.meta.url), "utf8"));
  const detailed = new Map(small.objects.areas.geometries.map((item) => [`${item.properties.c} ${item.properties.n}`, item]));
  const LONG_CODE = { CA: "CAN", MX: "MEX", BR: "BRA", IN: "IND", AU: "AUS", DE: "DEU" };
  return Object.entries(PROVINCES).flatMap(([code, tags]) => {
    const country = countryName(code);
    return [...grouped(list.filter(({ properties }) => properties.c === code), ({ properties }) => (code === "GB" ? properties.u : tidy(properties.n, code)))]
      .filter(([name]) => !NOT_ALONE.has(name)).sort(([a], [b]) => a.localeCompare(b, "en")).map(([name, own]) => {
        const fine = detailed.get(`${LONG_CODE[code]} ${own[0].properties.n}`);
        const outline = near({ type: "Feature", properties: {}, geometry: fine ? merge(small, [fine]) : merge(topology, own) });
        return { id: `${slugOf(country)}-${slugOf(name)}`, name, kind: "States and provinces", tags: [...slugOf(country).split("-"), ...tags, "outline"], ...draw(centered(outline), outline, [{ geometry: outline }]) };
      });
  });
}
