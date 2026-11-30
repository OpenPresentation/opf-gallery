import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Header } from "@/components/header";
import Footer from "@/src/components/Footer.astro";
import { renderAstro } from "./helpers/astro";

vi.mock("@/components/search-command", () => ({ SearchCommand: () => null }));

// The Next.js site turned link prefetching off (prefetch={false}); the Astro site keeps plain anchors and Astro's
// prefetch is off (astro.config.mjs), so a page load fetches nothing speculatively.
test("Astro link prefetching stays off", () => {
  expect(fs.readFileSync("astro.config.mjs", "utf8")).toMatch(/\bprefetch: false\b/);
});

for (const [name, render] of [
  ["Header", async () => renderToStaticMarkup(createElement(Header))],
  ["Footer", async () => renderAstro(Footer)],
] as const) {
  test(`${name} keeps navigable anchors without speculative prefetch`, async () => {
    const html = await render();
    const anchors = html.match(/<a\s[^>]*href="\/[^"]*"[^>]*>/g) ?? [];
    expect(anchors.length).toBeGreaterThan(0);
    for (const anchor of anchors) expect(anchor).not.toMatch(/data-astro-prefetch|rel="prefetch"/);
  });
}
