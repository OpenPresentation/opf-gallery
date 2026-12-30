import { useEffect } from "react";
import { countSearch } from "@/lib/analytics";

const SETTLED_MS = 1500;

/** Counts what was searched for once the visitor stops typing. `results` is undefined while the answer is still loading. */
export function useCountedSearch(query: string, results: number | undefined) {
  const words = query.trim();
  useEffect(() => {
    if (words.length < 2 || results === undefined) return;
    const timer = setTimeout(() => countSearch(words, results), SETTLED_MS);
    return () => clearTimeout(timer);
  }, [words, results]);
}
