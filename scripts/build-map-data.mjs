#!/usr/bin/env node
// Writes data/maps/borders.json, regions.json and small-provinces.json, the data behind the maps of /maps that Natural Earth's own
// country views and states and provinces need. Run it by hand when Natural Earth publishes a new version; the results are committed.
//
//   node scripts/build-map-data.mjs <folder for the downloads>
//
// Both files are TopoJSON. Every piece of land has `c`, the country that controls it, and `v`, the country it belongs to in each
// view that sees it otherwise ("" = a view leaves it open). Pieces are cut wherever any two views draw a different line.
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const MAPSHAPER = "mapshaper@0.8.32";
const BASE = "https://naciscdn.org/naturalearth/10m/";
export const VIEWS = "arg bdg bra chn deu egy esp fra gbr grc idn ind isr ita jpn kor mar nep nld pak pol prt pse rus sau swe tur twn ukr usa vnm".split(" ");
const work = process.argv[2];
if (!work) throw new Error("Name a folder for the downloads");
fs.mkdirSync(work, { recursive: true });
const at = (name) => path.join(work, name);
const mapshaper = (...args) => execFileSync("npx", ["--yes", MAPSHAPER, ...args], { stdio: ["ignore", "ignore", "pipe"], maxBuffer: 1 << 28 });
const read = (file) => JSON.parse(fs.readFileSync(at(file), "utf8"));

async function layer(name, out, fields, theme = "cultural") {
  if (!fs.existsSync(at(`${name}.zip`))) {
    const response = await fetch(`${BASE}${theme}/${name}.zip`);
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    fs.writeFileSync(at(`${name}.zip`), Buffer.from(await response.arrayBuffer()));
  }
  if (!fs.existsSync(at(`${name}.shp`))) execFileSync("unzip", ["-qo", at(`${name}.zip`), "-d", work]);
  if (!fs.existsSync(at(out))) mapshaper(at(`${name}.shp`), "encoding=utf8", "-filter-fields", fields, "-o", at(out), "format=geojson");
  return read(out).features;
}

const polygonsOf = ({ geometry }) => (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates);
const inRing = ([x, y], ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const boxOf = ([outer]) => outer.reduce(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [180, 90, -180, -90]);
const contains = ({ polygon, box }, point) => point[0] >= box[0] && point[0] <= box[2] && point[1] >= box[1] && point[1] <= box[3] && inRing(point, polygon[0]) && !polygon.slice(1).some((hole) => inRing(point, hole));

// 1. The polygons of the default file and the 31 views, and who owns each one in each file.
const FIELDS = "ADM0_A3,ISO_A2_EH";
const files = { default: await layer("ne_10m_admin_0_countries", "default.json", FIELDS) };
for (const view of VIEWS) files[view] = await layer(`ne_10m_admin_0_countries_${view}`, `${view}.json`, FIELDS);
// Kosovo, Somaliland and Northern Cyprus have no ISO code of their own; Baikonur is leased land of Kazakhstan.
const CODES = { KOS: "XK", SOL: "SOMALILAND", CYN: "NCYPRUS", KAB: "KZ" };
for (const { properties } of files.default) CODES[properties.ADM0_A3] ??= /^[A-Z]{2}$/.test(properties.ISO_A2_EH) ? properties.ISO_A2_EH : "";
const polygons = new Map();
for (const [file, features] of Object.entries(files)) {
  for (const feature of features) {
    for (const polygon of polygonsOf(feature)) {
      const key = crypto.createHash("md5").update(JSON.stringify(polygon)).digest("hex");
      if (!polygons.has(key)) polygons.set(key, { polygon, box: boxOf(polygon), owners: {} });
      polygons.get(key).owners[file] = CODES[feature.properties.ADM0_A3] ?? "";
    }
  }
}
const names = ["default", ...VIEWS];
// Everybody draws a common polygon and gives it to the same country. The special ones are drawn or given differently.
const common = [], special = [];
for (const item of polygons.values()) (names.every((name) => item.owners[name] !== undefined && item.owners[name] === item.owners.default) ? common : special).push(item);

/** Who owns the piece around a point: the default owner and the views that differ. `fallback` is the owner outside the special polygons. */
function ownership(point, fallback) {
  const around = special.filter((item) => contains(item, point));
  if (!around.length) return { c: fallback };
  const owner = (name) => around.find((item) => item.owners[name] !== undefined)?.owners[name] ?? "";
  const c = owner("default");
  const v = Object.fromEntries(VIEWS.map((view) => [view, owner(view)]).filter(([, code]) => code !== c));
  return Object.keys(v).length ? { c, v } : { c };
}

const collection = (features) => ({ type: "FeatureCollection", features: features.map(({ polygon, properties = {} }) => ({ type: "Feature", properties, geometry: { type: "Polygon", coordinates: polygon } })) });
fs.writeFileSync(at("special.json"), JSON.stringify(collection(special)));

/** Simplifies each piece to about a pixel of a map of its own country, and joins the pieces of one country that share all properties. */
function finish(pieces, out, joined) {
  const area = new Map();
  for (const { properties, km2 } of pieces) area.set(properties.c, (area.get(properties.c) ?? 0) + km2);
  fs.writeFileSync(at("pieces.json"), JSON.stringify(collection(pieces.map((piece) => ({ ...piece, properties: { ...piece.properties, v: piece.properties.v && JSON.stringify(piece.properties.v), s: Math.min(2500, Math.max(60, (Math.sqrt(area.get(piece.properties.c)) * 1000) / 700)) } })))));
  mapshaper(at("pieces.json"), "snap", "-simplify", "weighted", "keep-shapes", "variable", "interval=s", "-dissolve2", joined, "allow-overlaps", "-o", at(out), "format=topojson", "quantization=200000");
  const topology = read(out);
  const [layerName] = Object.keys(topology.objects);
  const geometries = topology.objects[layerName].geometries.filter(({ type }) => type).map((geometry) => ({ ...geometry, properties: Object.fromEntries(Object.entries(geometry.properties).filter(([, value]) => value !== null && value !== undefined).map(([key, value]) => [key, key === "v" ? JSON.parse(value) : value])) }));
  const file = path.join(import.meta.dirname, "..", "data", "maps", out);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ ...topology, objects: { areas: { type: "GeometryCollection", geometries } } })}\n`);
  console.log(`${out}: ${geometries.length} areas, ${fs.statSync(file).size} bytes`);
}
const pieceFields = ["-explode", "-each", "x=this.innerX, y=this.innerY, km2=this.area/1e6"];

// 2. The countries.
mapshaper(at("special.json"), "snap", "-mosaic", ...pieceFields, "-o", at("atoms.json"), "format=geojson");
fs.writeFileSync(at("common.json"), JSON.stringify(collection(common.map(({ polygon, owners }) => ({ polygon, properties: { c: owners.default } })))));
mapshaper(at("common.json"), ...pieceFields, "-o", at("common-area.json"), "format=geojson");
const borders = [
  ...read("common-area.json").features.map((feature) => ({ polygon: feature.geometry.coordinates, properties: { c: feature.properties.c ?? "" }, km2: feature.properties.km2 })),
  ...read("atoms.json").features.map((feature) => ({ polygon: feature.geometry.coordinates, properties: ownership([feature.properties.x, feature.properties.y], ""), km2: feature.properties.km2 })),
];
finish(borders, "borders.json", "c,v");

// 3. The states and provinces, cut by the same lines.
const provinces = await layer("ne_10m_admin_1_states_provinces", "provinces.json", "adm1_code,adm0_a3,name,name_en,region,geonunit");
const byCode = new Map(provinces.map(({ properties }) => [properties.adm1_code, properties]));
const shapes = provinces.flatMap((feature) => polygonsOf(feature).map((polygon) => ({ polygon, box: boxOf(polygon), code: feature.properties.adm1_code })));
fs.writeFileSync(at("cut.json"), JSON.stringify({ type: "FeatureCollection", features: [...provinces, ...collection(special).features] }));
mapshaper(at("cut.json"), "snap", "-mosaic", ...pieceFields, "-o", at("province-atoms.json"), "format=geojson");
const regions = [];
for (const feature of read("province-atoms.json").features) {
  const { x, y, km2 } = feature.properties;
  const shape = shapes.find((item) => contains(item, [x, y]));
  if (!shape) continue;
  const { adm0_a3, name, name_en, region, geonunit } = byCode.get(shape.code);
  const n = (name_en || name || "").trim();
  if (!n) continue;
  const properties = { ...ownership([x, y], CODES[adm0_a3] ?? ""), n, ...(region ? { r: region.trim() } : {}), ...(geonunit ? { u: geonunit } : {}) };
  regions.push({ polygon: feature.geometry.coordinates, properties, km2 });
}
finish(regions, "regions.json", "c,v,n,r,u");

// 4. The Great Lakes are water: without this, Michigan and Wisconsin meet and Ontario has no shore.
await layer("ne_10m_lakes", "lakes.json", "name", "physical");
const GREAT_LAKES = ["Lake Superior", "Lake Michigan", "Lake Huron", "Lake Saint Clair", "Lake Erie", "Lake Ontario"];
fs.writeFileSync(at("great-lakes.json"), JSON.stringify({ type: "FeatureCollection", features: read("lakes.json").features.filter(({ properties }) => GREAT_LAKES.includes(properties.name)) }));
const regionsFile = path.join(import.meta.dirname, "..", "data", "maps", "regions.json");
mapshaper("-i", regionsFile, at("great-lakes.json"), "combine-files", "-erase", "target=areas", "source=great-lakes", "-o", "target=areas", at("regions-shore.json"), "format=topojson", "quantization=200000");
fs.writeFileSync(regionsFile, `${JSON.stringify(read("regions-shore.json"))}\n`);

// 5. Small states and provinces that have a map of their own (scripts/library-maps-combined.mjs), in full detail: beside their
// country they need only a few corners.
const SMALL_KM2 = 60_000;
fs.writeFileSync(at("alone.json"), JSON.stringify({ type: "FeatureCollection", features: provinces.filter(({ properties }) => ["CAN", "MEX", "BRA", "IND", "AUS", "DEU"].includes(properties.adm0_a3)) }));
mapshaper(at("alone.json"), "-each", "n=(name_en || name || '').trim(), c=adm0_a3, km2=this.area/1e6", "-filter", `km2 < ${SMALL_KM2} && n !== ""`, "-each", "s=Math.max(30, Math.sqrt(km2) * 1000 / 900)", "-simplify", "weighted", "keep-shapes", "variable", "interval=s", "-filter-fields", "c,n", "-rename-layers", "areas", "-o", path.join(import.meta.dirname, "..", "data", "maps", "small-provinces.json"), "format=topojson", "quantization=1000000");
