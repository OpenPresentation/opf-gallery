import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { transformSync } from "esbuild";
import { describe, expect, it } from "vitest";
import { validate } from "@openpresentation/opf/validator";
import { galleryCatalogOptions } from "@/lib/gallery-catalog";

const directory = join(process.cwd(), "content/how-to");
const articles = readdirSync(directory).filter(name => name.endsWith(".md"))
  .map(name => ({ name, source: readFileSync(join(directory, name), "utf8") }));
const canonical = articles.find(article => article.name === "how-to-generate-a-powerpoint-with-the-api.md")!;
const recipe = "/how-to/how-to-generate-a-powerpoint-with-the-api";
function fences(source: string) {
  return [...source.matchAll(/^```([^\n]*)\n([\s\S]*?)^```/gm)]
    .map(match => ({ language: match[1].trim(), source: match[2] }));
}
function checkDocument(document: unknown) {
  const report = validate(document, { only: ["format", "references"], ...galleryCatalogOptions });
  expect(report.findings, JSON.stringify(document)).toEqual([]);
}
async function runSnippet(source: string, bindings: Record<string, unknown>) {
  const code = transformSync(`(async () => {${source}\n})()`, { loader: "ts", target: "node24" }).code;
  return runInNewContext(code, bindings, { timeout: 1_000 });
}

describe("current how-to generation guidance", () => {
  it("has one canonical binary transport recipe and no invented generation endpoint", () => {
    for (const article of articles) {
      expect(article.source, article.name).not.toMatch(/\/v1\/presentations\b|POST \/api\/generate\b|downloadUrl/);
      if (article !== canonical) expect(article.source, article.name).not.toContain("https://api.pptx.dev/v1/generate");
    }
    expect(canonical.source).toContain("--fail-with-body --show-error --output presentation.pptx");
    expect(canonical.source).toContain("Authorization: Bearer $PPTX_API_KEY");
    expect(canonical.source).toContain("402");
    expect(canonical.source).toContain("422");
    for (const name of ["how-to-use-the-pptx-dev-api-with-python.md", "how-to-automate-powerpoint-generation.md"]) {
      expect(articles.find(article => article.name === name)!.source).toContain(recipe);
    }
  });

  it("validates every complete OPF JSON/curl document against the real format and catalog", () => {
    let count = 0;
    for (const article of articles) {
      for (const fence of fences(article.source)) {
        const raw = fence.language === "json" ? fence.source
          : fence.language === "bash" ? /-d '([\s\S]*)'\s*$/.exec(fence.source)?.[1]?.replaceAll("'\\''", "'")
          : undefined;
        if (!raw) continue;
        const document = JSON.parse(raw);
        if (document && Array.isArray(document.slides)) {
          checkDocument(document);
          count += 1;
        }
      }
    }
    expect(count).toBeGreaterThanOrEqual(51);
  });

  it("executes the displayed Node recipe with binary output and refuses HTTP errors", async () => {
    const source = fences(canonical.source).find(fence => fence.language === "typescript")!.source
      .replace(/^import \{ writeFile \} from "node:fs\/promises";\n/m, "");
    for (const status of [200, 401, 402, 422]) {
      const files: { name: string; bytes: number[] }[] = [];
      const calls: { url: string; options: { headers: Record<string, string>; body: string } }[] = [];
      const operation = runSnippet(source, {
        process: { env: { PPTX_API_KEY: "fixture-key" } },
        fetch: async (url: string, options: typeof calls[number]["options"]) => {
          calls.push({ url, options });
          return { ok: status === 200, status, text: async () => "fixture error",
            arrayBuffer: async () => new Uint8Array([80, 75, 3, 4]).buffer };
        },
        writeFile: async (name: string, bytes: Uint8Array) => { files.push({ name, bytes: Array.from(bytes) }); },
      });
      if (status === 200) {
        await operation;
        expect(files).toEqual([{ name: "presentation.pptx", bytes: [80, 75, 3, 4] }]);
      } else {
        await expect(operation).rejects.toThrow(`Generation failed (${status}): fixture error`);
        expect(files).toEqual([]);
      }
      expect(calls).toHaveLength(1);
      expect(calls[0].url).toBe("https://api.pptx.dev/v1/generate");
      expect(calls[0].options.headers).toMatchObject({ Authorization: "Bearer fixture-key", "Content-Type": "application/json" });
      checkDocument(JSON.parse(calls[0].options.body));
    }
  });

  it("executes the displayed data builders as current OPF rather than HTTP shorthand", async () => {
    const automate = articles.find(article => article.name === "how-to-automate-powerpoint-generation.md")!;
    const builder = fences(automate.source).find(fence => fence.language === "typescript")!.source;
    const report = { month: "March", teamName: "Fixture", kpis: [{ value: 24, name: "Growth" }],
      months: ["Jan", "Feb"], revenueByMonth: [10, 12] };
    checkDocument(await runSnippet(`${builder}\nreturn buildDeck(report);`, { report }));
    const qbr = articles.find(article => article.name === "how-to-create-a-quarterly-review-presentation.md")!;
    const qbrBuilder = fences(qbr.source).find(fence => fence.language === "typescript")!.source;
    checkDocument(await runSnippet(`${qbrBuilder}\nreturn document;`, {
      fetchQuarterlyKPIs: async () => [{ value: 24 }], fetchRiskRegister: async () => [],
      buildQBRSlides: () => [{ title: "Fixture report", metric: { value: 24 } }],
    }));
  });

  it("keeps authored how-to cross-links discoverable", () => {
    const slugs = new Set(articles.map(article => article.name.slice(0, -3)));
    for (const article of articles) {
      for (const link of article.source.matchAll(/\]\(\/how-to\/([^#?)]+)[^)]*\)/g)) {
        expect(slugs.has(link[1]), `${article.name}: ${link[1]}`).toBe(true);
      }
    }
  });
});
