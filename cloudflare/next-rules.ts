// Evaluates the routing rules the Next.js site declared in next.config.ts (`redirects()` and `headers()`), with the
// same semantics, so the Worker keeps every redirect and response header without a framework router:
//
// - `source` patterns: literal text plus `:name` or `:name(regex)` parameters (path-to-regexp syntax as Next.js used it).
// - `has` / `missing` header conditions, matched against the whole header value.
// - Redirects: first match wins; `permanent` is 308, otherwise 307; the query string is kept; `:name` in the
//   destination is replaced by the matched value.
// - Headers: every matching rule applies, in order, and a later rule overrides the same header of an earlier one.
//
// The rule lists themselves come from lib/ (cloudflare/site-rules.ts), the same functions next.config.ts called.

export interface HeaderCondition {
  type: "header";
  key: string;
  value?: string;
}

export interface RedirectRule {
  source: string;
  destination: string;
  permanent: boolean;
  has?: HeaderCondition[];
  missing?: HeaderCondition[];
}

export interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
  has?: HeaderCondition[];
  missing?: HeaderCondition[];
}

interface CompiledPattern {
  regex: RegExp;
  names: string[];
}

const patternCache = new Map<string, CompiledPattern>();

/** Compiles a Next.js `source` (literal text, `:name` and `:name(regex)` parameters) to an anchored RegExp. */
export function compileSource(source: string): CompiledPattern {
  const cached = patternCache.get(source);
  if (cached) return cached;
  const names: string[] = [];
  let pattern = "";
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (char === ":" && /[A-Za-z_]/.test(source[index + 1] ?? "")) {
      let end = index + 1;
      while (end < source.length && /\w/.test(source[end])) end += 1;
      names.push(source.slice(index + 1, end));
      let group = "[^/]+?";
      if (source[end] === "(") {
        let depth = 0;
        let close = end;
        for (; close < source.length; close += 1) {
          if (source[close] === "\\") {
            close += 1;
            continue;
          }
          if (source[close] === "(") depth += 1;
          if (source[close] === ")" && --depth === 0) break;
        }
        group = source.slice(end + 1, close);
        end = close + 1;
      }
      pattern += `(${group})`;
      index = end;
      continue;
    }
    pattern += char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    index += 1;
  }
  const compiled = { regex: new RegExp(`^${pattern}$`), names };
  patternCache.set(source, compiled);
  return compiled;
}

export function matchSource(source: string, pathname: string): Record<string, string> | undefined {
  const { regex, names } = compileSource(source);
  const match = regex.exec(pathname);
  if (!match) return undefined;
  return Object.fromEntries(names.map((name, i) => [name, match[i + 1] ?? ""]));
}

function conditionHolds(condition: HeaderCondition, headers: Headers): boolean {
  const value = headers.get(condition.key);
  if (value === null) return false;
  if (condition.value === undefined) return true;
  return new RegExp(`^(?:${condition.value})$`).test(value);
}

function conditionsHold(rule: { has?: HeaderCondition[]; missing?: HeaderCondition[] }, headers: Headers): boolean {
  if (rule.has && !rule.has.every((condition) => conditionHolds(condition, headers))) return false;
  if (rule.missing && rule.missing.some((condition) => conditionHolds(condition, headers))) return false;
  return true;
}

function substitute(destination: string, params: Record<string, string>): string {
  return destination.replace(/:(\w+)/g, (whole, name: string) => (name in params ? params[name] : whole));
}

export interface RedirectIndex {
  exact: Map<string, RedirectRule[]>;
  patterns: RedirectRule[];
}

/** Splits rules into exact-path lookups and patterns, keeping first-match order within each path. */
export function indexRedirects(rules: RedirectRule[]): RedirectIndex {
  const exact = new Map<string, RedirectRule[]>();
  const patterns: RedirectRule[] = [];
  for (const rule of rules) {
    if (rule.source.includes(":")) patterns.push(rule);
    else exact.set(rule.source, [...(exact.get(rule.source) ?? []), rule]);
  }
  return { exact, patterns };
}

/** The redirect response for the first matching rule, or undefined. */
export function applyRedirects(index: RedirectIndex, url: URL, headers: Headers): Response | undefined {
  const candidates = [...(index.exact.get(url.pathname) ?? []), ...index.patterns];
  for (const rule of candidates) {
    const params = rule.source.includes(":") ? matchSource(rule.source, url.pathname) : {};
    if (!params || !conditionsHold(rule, headers)) continue;
    const destination = substitute(rule.destination, params);
    const location = destination + (url.search && !destination.includes("?") ? url.search : "");
    return new Response(null, {
      status: rule.permanent ? 308 : 307,
      headers: { Location: location },
    });
  }
  return undefined;
}

/** The headers every matching rule sets, later rules overriding earlier ones. */
export function collectHeaders(rules: HeaderRule[], pathname: string, headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rule of rules) {
    const params = matchSource(rule.source, pathname);
    if (!params || !conditionsHold(rule, headers)) continue;
    for (const { key, value } of rule.headers) out[key] = substitute(value, params);
  }
  return out;
}
