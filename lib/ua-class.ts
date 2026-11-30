export type UserAgentClass = "browser" | "curl" | "npx" | "ai_agent" | "other";

const AI_AGENT_TOKENS = [
  "claudebot",
  "gptbot",
  "perplexitybot",
  "anthropic",
  "openai",
  "cohere-ai",
  "ccbot",
  "google-extended",
  "bytespider",
  "applebot-extended",
];

export function classifyUserAgent(userAgent: string | null): UserAgentClass {
  const normalized = userAgent?.toLowerCase() ?? "";

  if (normalized.includes("curl/")) {
    return "curl";
  }

  if (normalized.includes("npm/") || normalized.includes("node-fetch") || normalized.includes("npx")) {
    return "npx";
  }

  if (AI_AGENT_TOKENS.some((token) => normalized.includes(token))) {
    return "ai_agent";
  }

  if (normalized.includes("mozilla/") && normalized.includes("applewebkit/")) {
    return "browser";
  }

  return "other";
}
