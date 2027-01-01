// The pictures a visitor saved, as names ("lucide:rocket"), newest first. They stay in this browser: no account, nothing is sent.
import { useSyncExternalStore } from "react";

const KEY = "opf-gallery:saved-pictures", CHANGED = "saved-pictures-changed", NONE: string[] = [];
/** /api/pictures answers this many at once, and a longer list is no help in making a deck. */
export const MOST_SAVED = 100;
let text: string | null = null, names = NONE;

function read(): string[] {
  let stored: string | null = null;
  try { stored = localStorage.getItem(KEY); } catch { /* A browser may refuse storage. */ }
  if (stored === text) return names;
  text = stored;
  try {
    const value: unknown = JSON.parse(stored ?? "[]");
    names = Array.isArray(value) ? value.filter((name) => typeof name === "string").slice(0, MOST_SAVED) : NONE;
  } catch { names = NONE; }
  return names;
}
const watch = (changed: () => void) => {
  window.addEventListener("storage", changed);
  window.addEventListener(CHANGED, changed);
  return () => { window.removeEventListener("storage", changed); window.removeEventListener(CHANGED, changed); };
};

export const useSavedPictures = () => useSyncExternalStore(watch, read, () => NONE);
/** Saves the picture, or takes it off the list. False when the browser refuses. */
export function toggleSaved(name: string): boolean {
  const known = read();
  try { localStorage.setItem(KEY, JSON.stringify(known.includes(name) ? known.filter((one) => one !== name) : [name, ...known].slice(0, MOST_SAVED))); } catch { return false; }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}
