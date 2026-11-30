import { describe, expect, it } from "vitest";
import { assertOpfMarkup, extractOpfMarkup } from "../scripts/assert-opf-markup.mjs";

const document = {
  $schema: "https://openpresentation.org/schema/opf/v1",
  name: "Smoke",
  slides: [{ layout: "text", title: "Hello", blocks: [{ type: "text", text: "Body" }] }],
};
const json = JSON.stringify(document, null, 2);
const escaped = json.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// The two page shapes the production checks meet: an OPF Config <pre><code> block after the snippet heading,
// and a layout page's portable-OPF block (inspector, copy control, and the same document as JSON-LD text).
const snippetPage = `<h2 id="opf-snippet-heading">OPF Config</h2><pre class="x"><code>${escaped}</code></pre>`;
function layoutPage({ inspector = true, copy = true, jsonLd = true, text = json } = {}) {
  return [
    jsonLd
      ? `<script type="application/ld+json">${JSON.stringify({ "@type": "CreativeWork", encodingFormat: "application/json", text }).replace(/</g, "\\u003c")}</script>`
      : "",
    copy ? `<button aria-label="Copy OPF config snippet to clipboard">Copy</button>` : "",
    inspector
      ? `<div aria-label="Complete portable OPF inspector"><div>&quot;$schema&quot;: <!-- -->&quot;https://openpresentation.org/schema/opf/v1&quot;</div></div>`
      : "",
  ].join("");
}

describe("assertOpfMarkup", () => {
  it("accepts an OPF Config code block", () => {
    expect(assertOpfMarkup(snippetPage, "snippet")).toEqual(document);
  });

  it("accepts a layout page's portable OPF block and returns the document the copy button carries", () => {
    expect(assertOpfMarkup(layoutPage(), "layout")).toEqual(document);
    expect(assertOpfMarkup(layoutPage().replace("Complete portable", "Compact authoring"), "layout")).toEqual(document);
  });

  it("rejects pages without an OPF block", () => {
    expect(() => assertOpfMarkup("<main>nothing</main>", "empty")).toThrow(/missing OPF Config code block/);
    // A page that only carries JSON-LD (or only a pre block with no heading) is not the block users copy.
    expect(() => extractOpfMarkup(layoutPage({ inspector: false }), "no-inspector")).toThrow(/missing OPF/);
    expect(() => extractOpfMarkup(layoutPage({ copy: false }), "no-copy")).toThrow(/missing OPF/);
    expect(() => extractOpfMarkup(layoutPage({ jsonLd: false }), "no-json-ld")).toThrow(/missing OPF/);
    expect(() => extractOpfMarkup(`<pre><code>${escaped}</code></pre>`, "no-heading")).toThrow(/missing OPF/);
  });

  it("rejects a block whose document is not valid OPF", () => {
    expect(() => assertOpfMarkup(layoutPage({ text: JSON.stringify({ name: "no schema" }) }), "invalid")).toThrow(/copied OPF is invalid/);
  });
});
