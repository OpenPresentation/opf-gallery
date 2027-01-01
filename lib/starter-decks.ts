// The starter decks: finished decks by occasion, in decks/<id>.opf.json. scripts/prepare-decks.mjs writes their files under /decks/<id>/.
// A deck in another language is decks/<id>-<language>.opf.json, with the same slides.
interface DeckSource { name: string; language?: string; narrative: string; design: { theme: string; variant?: string }; slides: { title: string }[] }
const sources = import.meta.glob<DeckSource>("../decks/*.opf.json", { eager: true, import: "default" });

/** In the order of the page: what people ask template sites for most comes first. */
const ABOUT: Record<string, { occasion: string; summary: string }> = {
  "startup-pitch": { occasion: "Pitch", summary: "The problem, the proof and the ask, for investors." },
  "sales-deck": { occasion: "Pitch", summary: "What changes for the customer, with plans and prices." },
  "project-proposal": { occasion: "Pitch", summary: "What you suggest, what it costs and when it is done." },
  "company-profile": { occasion: "Introduce", summary: "Who you are, how you got here and what you make." },
  "product-launch": { occasion: "Introduce", summary: "One product, told from the need to the order button." },
  "quarterly-review": { occasion: "Report", summary: "Results against targets, reasons and next steps." },
  "board-meeting": { occasion: "Report", summary: "Numbers, one hard choice and the vote." },
  "project-update": { occasion: "Report", summary: "Where the work stands, the budget and two risks." },
  "case-study": { occasion: "Report", summary: "The result first, then what changed and what others can copy." },
  "survey-results": { occasion: "Report", summary: "What people answered and what you will do about it." },
  "strategy-roadmap": { occasion: "Plan", summary: "A goal, three things to build and the road there." },
  "marketing-plan": { occasion: "Plan", summary: "Who to reach, where the budget goes and how to measure it." },
  training: { occasion: "Teach", summary: "One skill in one hour, with practice." },
  "conference-talk": { occasion: "Teach", summary: "One idea for a big room, with few words on each slide." },
  explainer: { occasion: "Explain", summary: "What something is, how it works and what people ask about it." },
  history: { occasion: "Explain", summary: "How something came to be, in dates and turning points." },
  comparison: { occasion: "Explain", summary: "Two options side by side, and the one you advise." },
  lesson: { occasion: "School", summary: "Goals, new words, an experiment and a quick check." },
  "research-project": { occasion: "School", summary: "A question, a test, the result and its limits." },
};

/** The languages people write most decks in, after English. */
export const DECK_LANGUAGES = [
  { id: "german", code: "de", name: "German", own: "Deutsch" },
  { id: "russian", code: "ru", name: "Russian", own: "Русский" },
  { id: "french", code: "fr", name: "French", own: "Français" },
  { id: "spanish", code: "es", name: "Spanish", own: "Español" },
  { id: "arabic", code: "ar", name: "Arabic", own: "العربية" },
] as const;
type DeckLanguage = { id: string; code: string; name: string; own: string };
const ENGLISH: DeckLanguage = { id: "", code: "en", name: "English", own: "English" };

export interface StarterDeck {
  /** The deck it translates, or its own id. */
  base: string; language: DeckLanguage;
  id: string; name: string; occasion: string; summary: string; narrative: string; theme: string; titles: string[];
  slides: string[]; files: { opf: string; pptx: string };
}

const byId = new Map(Object.entries(sources).map(([file, deck]) => [file.split("/").pop()!.replace(/\.opf\.json$/, ""), deck]));
const translated = (id: string) => DECK_LANGUAGES.find((language) => id.endsWith(`-${language.id}`) && ABOUT[id.slice(0, -language.id.length - 1)]);
for (const id of byId.keys()) if (!ABOUT[id] && !translated(id)) throw new Error(`Describe decks/${id}.opf.json in lib/starter-decks.ts.`);

function starterDeck(base: string, language: DeckLanguage): StarterDeck {
  const id = language.id ? `${base}-${language.id}` : base, about = ABOUT[base], deck = byId.get(id);
  if (!deck) throw new Error(`decks/${id}.opf.json is missing.`);
  return {
    id, base, language, name: language.id ? `${byId.get(base)!.name} in ${language.name}` : deck.name, ...about, narrative: deck.narrative, theme: deck.design.theme, titles: deck.slides.map(({ title }) => title),
    slides: deck.slides.map((_, at) => `/decks/${id}/${at + 1}.webp`),
    files: { opf: `/decks/${id}/deck.opf.json`, pptx: `/decks/${id}/${id}.pptx` },
  };
}
export const starterDecks = Object.keys(ABOUT).map((id) => starterDeck(id, ENGLISH));
export const translatedDecks = Object.keys(ABOUT).flatMap((id) => DECK_LANGUAGES.filter((language) => byId.has(`${id}-${language.id}`)).map((language) => starterDeck(id, language)));
/** The same deck in every language it has, English first. */
export const deckLanguages = (base: string) => [...starterDecks, ...translatedDecks].filter((deck) => deck.base === base);
export const deckOccasions = [...new Set(starterDecks.map((deck) => deck.occasion))];
export const getStarterDeck = (id: string) => starterDecks.find((deck) => deck.id === id);
export const starterDeckFor = (narrative: string) => starterDecks.find((deck) => deck.narrative === narrative);
