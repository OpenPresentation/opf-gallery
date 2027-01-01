// Searches every picture of the site: the index that scripts/prepare-picture-search.mjs writes, read by the Worker for the site
// search and for /api/pictures. A picture is a line of text until it is among the results.
import { pictureRights, rightsLabels, type PictureRights } from "@/lib/picture-rights";

export interface SearchLibrary { name: string; gallery: string; license: string; licenseUrl: string; author: string; format: string; page: string; file?: string; credit?: string; trademarks?: boolean }
export type PictureShape = "wide" | "tall" | "square";
export interface PictureQuery { query?: string; library?: string; gallery?: string; shape?: string; colors?: string; license?: string; limit?: number; offset?: number; perGallery?: number }
export interface FoundPicture {
  /** What a deck writes: `lucide:rocket`. A clip has none: decks name a video by its address. */
  name: string | null;
  title: string; library: string; gallery: string; shape: PictureShape; colors: "one" | "many"; format: string;
  license: string; licenseUrl: string; rights: PictureRights; use: string; author?: string; credit?: string;
  file: string; page: string; score: number;
}
interface Line { library: string; text: string; words: string; title: string }
export interface PictureIndex { libraries: Record<string, SearchLibrary>; /** The pictures a common word such as "growth" shows first, best first. */ topics: Record<string, string[]>; lines: Line[] }

const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function readPictureIndex(text: string): PictureIndex {
  const end = text.indexOf("\n");
  const lines = text.slice(end + 1).split("\n").filter(Boolean).map((line) => {
    const [library, , , title, words] = line.split("\t", 5);
    return { library: library!, text: line, title: title!, words: ` ${title} ${words}` };
  });
  return { ...(JSON.parse(text.slice(0, end)) as Pick<PictureIndex, "libraries" | "topics">), lines };
}

const LINKING = new Set(["a", "an", "and", "at", "for", "free", "in", "my", "of", "on", "picture", "pictures", "slide", "the", "to", "with"]);
/** "continents" also finds "continent", and "territories" finds "territory". */
const singular = (term: string) => (term.length > 4 && /[^su]s$/.test(term) ? term.replace(/(ie)?s$/, "") : term);

/** What people call a country, beside its name on the picture. */
const NAMES: Record<string, string> = { us: "united states", usa: "united states", america: "united states", uk: "united kingdom", uae: "united arab emirates" };
/** "slack logo" asks for the logos first. */
const NOUNS: Record<string, string> = { map: "maps", logo: "logos", flag: "flags", photo: "photos", icon: "icons", illustration: "illustrations", sticker: "stickers", emoji: "stickers", background: "backgrounds", graphic: "graphics", video: "motion", clip: "motion" };

/** At least `needed` terms must each start a word of the picture. Words of the title count more than its other words. */
function scoreLine({ title, words }: Line, terms: string[], phrase: string, needed: number): number {
  let score = 0, missed = 0;
  for (const term of terms) {
    const at = words.indexOf(` ${term}`);
    if (at < 0) {
      if (++missed > terms.length - needed) return 0;
      continue;
    }
    // `words` starts with the title, one space ahead of it.
    if (at > title.length) score += 30;
    else {
      const next = words[at + term.length + 1];
      score += (at === 0 ? 70 : 55) + (next === " " || next === undefined ? 15 : 0);
    }
  }
  score /= terms.length;
  if (missed) return score / 2;
  return title === phrase ? score + 40 : title.startsWith(phrase) ? score + 10 : score;
}

const clampNumber = (value: number | undefined, low: number, high: number, usual: number) => (Number.isFinite(value) ? Math.min(high, Math.max(low, Math.trunc(value!))) : usual);

/** With fewer pictures than this for all the words, pictures with some of them follow. */
const FEW = 6;

export function searchPictures({ libraries, topics, lines }: PictureIndex, { query = "", library, gallery, shape, colors, license, limit, offset, perGallery }: PictureQuery, origin: string): { total: number; pictures: FoundPicture[] } {
  const wanted = new Set(Object.entries(libraries).filter(([id, about]) => (!library || id === library) && (!gallery || about.gallery === gallery) && (!license || about.license.toLowerCase() === license.toLowerCase())).map(([id]) => id));
  const all = plain(query.slice(0, 200)).split(" ").filter(Boolean).slice(0, 12);
  const fits = (line: Line) => {
    if (!wanted.has(line.library)) return false;
    if (!shape && !colors) return true;
    const fields = line.text.split("\t");
    return (!shape || fields[5] === shape) && (!colors || fields[6] === colors);
  };
  const asked = new Set(all.map((term) => NOUNS[singular(term)] ?? NOUNS[term.replace(/s$/, "")]).filter(Boolean));
  const find = (terms: string[], needed = terms.length) => {
    const words = terms.join(" "), found: { line: Line; score: number; at: number }[] = [];
    lines.forEach((line, at) => {
      const score = terms.length ? scoreLine(line, terms, words, needed) : 1;
      if (score > 0 && fits(line)) found.push({ line, score: asked.has(libraries[line.library]!.gallery) ? score + 35 : score, at });
    });
    // A plain word such as "rocket" means the thing before the company of that name.
    const logo = ({ line }: { line: Line }) => (libraries[line.library]!.trademarks ? 1 : 0);
    // Among pictures that match by their title, the shorter title is nearer to the words. Otherwise the libraries' own order holds.
    return found.sort((a, b) => b.score - a.score || logo(a) - logo(b) || (a.score >= 50 ? a.line.title.length - b.line.title.length : 0) || a.at - b.at);
  };
  let found = find(all);
  const telling = all.filter((term) => !LINKING.has(term)).map(singular);
  const named = telling.flatMap((term) => NAMES[term]?.split(" ") ?? term);
  for (const terms of [telling, named]) {
    if (!terms.length || terms.join(" ") === all.join(" ")) continue;
    const again = find(terms);
    if ((again[0]?.score ?? 0) > (found[0]?.score ?? 0)) found = again;
  }
  // Few pictures have every word ("team meeting"): the ones with most of them follow. A word such as "logo" finds nothing by itself.
  const subject = telling.filter((term) => !NOUNS[term]);
  if (found.length < FEW && subject.length > 1) {
    const have = new Set(found.map(({ line }) => line));
    found = [...found, ...find(subject, Math.ceil(subject.length / 2)).filter(({ line }) => !have.has(line))];
  }
  // "growth" or "growth photo": the pictures picked for that word, then the ones that carry it.
  const picks = subject.length === 1 ? (Object.hasOwn(topics, subject[0]!) ? topics[subject[0]!] : undefined) ?? all.map((term) => (Object.hasOwn(topics, term) ? topics[term] : undefined)).find(Boolean) : undefined;
  if (picks) {
    const place = new Map(picks.map((name, at) => [name, at]));
    const nameOf = ({ text }: Line) => text.split("\t", 2).join(":");
    const first = lines.flatMap((line, at) => (place.has(nameOf(line)) && fits(line) ? [{ line, at, score: asked.has(libraries[line.library]!.gallery) ? 135 : 100 }] : []))
      .sort((a, b) => b.score - a.score || place.get(nameOf(a.line))! - place.get(nameOf(b.line))!);
    const have = new Set(first.map(({ line }) => line));
    found = [...first, ...found.filter(({ line }) => !have.has(line))];
  }
  const total = found.length;
  if (perGallery) {
    const seen = new Map<string, number>();
    found = found.filter(({ line }) => { const about = libraries[line.library]!.gallery, count = seen.get(about) ?? 0; seen.set(about, count + 1); return count < perGallery; });
  }
  const from = clampNumber(offset, 0, 100_000, 0);
  return { total, pictures: found.slice(from, from + clampNumber(limit, 1, 100, 20)).map(({ line, score }) => describe(libraries, line, score, origin)) };
}

/** The pictures with these names ("lucide:rocket"), in the order asked for. A name the gallery does not have is left out. */
export function picturesByName({ libraries, lines }: PictureIndex, names: string[], origin: string): FoundPicture[] {
  const found = new Map<string, FoundPicture>(), wanted = new Set(names);
  for (const line of lines) {
    const name = line.text.split("\t", 2).join(":");
    if (wanted.has(name)) found.set(name, describe(libraries, line, 0, origin));
  }
  return [...wanted].flatMap((name) => found.get(name) ?? []);
}

function describe(libraries: Record<string, SearchLibrary>, { library, text }: Line, score: number, origin: string): FoundPicture {
  const [, id, title, , , shape, colors, file] = text.split("\t");
  const about = libraries[library]!;
  const rights = pictureRights(about);
  const address = (path: string) => (path.startsWith("https://") ? path : origin + path).replace("{id}", () => id!);
  return {
    name: about.format === "mp4" ? null : `${library}:${id}`, title: title!, library: about.name, gallery: about.gallery, shape: shape as PictureShape, colors: (colors || "many") as "one" | "many", format: about.format,
    license: about.license, licenseUrl: about.licenseUrl, rights, use: rightsLabels[rights], ...(about.author ? { author: about.author } : {}), ...(about.credit ? { credit: about.credit } : {}),
    file: address(file || about.file!), page: address(about.page), score: Math.round(score),
  };
}
