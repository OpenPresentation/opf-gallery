import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
});

const encoded = (title: string) => gzipSync(JSON.stringify({ name: title, slides: [{ title }] })).toString("base64url");

test("only the latest hash handoff reaches the editor when decompression finishes out of order", async ({ page }) => {
  await page.addInitScript(() => {
    const NativeDecompressionStream = window.DecompressionStream;
    let reads = 0;
    Object.assign(window, { firstDecodeBlocked: false, firstDecodeParsed: false, releaseFirstDecode: () => {} });
    const nativeParse = JSON.parse;
    JSON.parse = (...args: Parameters<typeof JSON.parse>) => {
      const result = nativeParse(...args);
      if (result?.name === "First slow deck") Object.assign(window, { firstDecodeParsed: true });
      return result;
    };
    window.DecompressionStream = class extends NativeDecompressionStream {
      constructor(format: CompressionFormat) {
        super(format);
        const first = ++reads === 1;
        const nativeReadable = this.readable;
        const delayed = nativeReadable.pipeThrough(new TransformStream({
          async transform(chunk, controller) {
            if (first) {
              (window as unknown as { firstDecodeBlocked: boolean }).firstDecodeBlocked = true;
              await new Promise<void>(resolve => Object.assign(window, { releaseFirstDecode: resolve }));
            }
            controller.enqueue(chunk);
          },
        }));
        Object.defineProperty(this, "readable", { value: delayed });
      }
    };
  });
  await page.goto("/editor");
  const editor = page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(editor.locator("#preview svg")).toBeVisible({ timeout: 60_000 });
  await page.evaluate(hash => { location.hash = hash; }, `opf=${encoded("First slow deck")}`);
  await page.waitForFunction(() => (window as unknown as { firstDecodeBlocked: boolean }).firstDecodeBlocked);
  await page.evaluate(hash => { location.hash = hash; }, `opf=${encoded("Latest deck")}`);
  await expect(editor.locator("#slide-title")).toHaveText("Latest deck", { timeout: 20_000 });
  await page.evaluate(() => (window as unknown as { releaseFirstDecode: () => void }).releaseFirstDecode());
  await page.waitForFunction(() => (window as unknown as { firstDecodeParsed: boolean }).firstDecodeParsed);
  // Allow the completed decode's React update to paint; no arbitrary delay or retry of the user action.
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(editor.locator("#slide-title")).toHaveText("Latest deck");
  expect(JSON.parse(await editor.locator("#json").inputValue()).slides[0].title).toBe("Latest deck");
});

test("removing a handoff while the editor is not ready cancels its pending application", async ({ page }) => {
  await page.goto("/editor");
  const editor = page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(editor.locator("#preview svg")).toBeVisible({ timeout: 60_000 });
  const before = await editor.locator("#slide-title").innerText();
  await page.evaluate(() => {
    // The editor is "not ready" while its same-origin handle (window.opfEditor in the frame) is missing.
    const frameWindow = document.querySelector<HTMLIFrameElement>("iframe")!.contentWindow!;
    const handle = frameWindow.opfEditor;
    delete frameWindow.opfEditor;
    Object.assign(window, { restoreEditorReady: () => { frameWindow.opfEditor = handle; }, pendingDecodeParsed: false });
    const nativeParse = JSON.parse;
    JSON.parse = (...args: Parameters<typeof JSON.parse>) => {
      const result = nativeParse(...args);
      if (result?.name === "Cancelled pending deck") Object.assign(window, { pendingDecodeParsed: true });
      return result;
    };
  });
  await page.evaluate(hash => { location.hash = hash; }, `opf=${encoded("Cancelled pending deck")}`);
  await page.waitForFunction(() => (window as unknown as { pendingDecodeParsed: boolean }).pendingDecodeParsed);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(editor.locator("#slide-title")).toHaveText(before);
  await page.evaluate(() => new Promise<void>(resolve => {
    window.addEventListener("hashchange", () => resolve(), { once: true });
    location.hash = "";
  }));
  await page.evaluate(() => (window as unknown as { restoreEditorReady: () => void }).restoreEditorReady());
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(editor.locator("#slide-title")).toHaveText(before);
  // A subsequent frame lifetime must not re-arm the removed input.
  await page.evaluate(() => new Promise<void>(resolve => {
    const iframe = document.querySelector<HTMLIFrameElement>("iframe")!;
    iframe.addEventListener("load", () => resolve(), { once: true });
    iframe.contentWindow!.location.reload();
  }));
  await expect(editor.locator("#preview svg")).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(editor.locator("#slide-title")).toHaveText(before);
});

test("invalid and removed handoffs preserve live edits and a new valid handoff still opens", async ({ page }) => {
  const hash = `opf=${encoded("Imported before edits")}`;
  await page.goto(`/editor#${hash}`);
  const editor = page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(editor.locator("#slide-title")).toHaveText("Imported before edits", { timeout: 60_000 });
  await editor.locator("#add").click();
  await expect(editor.locator("#slide-list > *")).toHaveCount(2);
  const edited = await editor.locator("#json").inputValue();
  expect(JSON.parse(edited).slides).toHaveLength(2);
  for (const replacement of ["opf=not-gzip", ""]) {
    await page.evaluate(next => new Promise<void>(resolve => {
      window.addEventListener("hashchange", () => resolve(), { once: true });
      location.hash = next;
    }), replacement);
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(editor.locator("#json")).toHaveValue(edited);
    await expect(editor.locator("#slide-list > *")).toHaveCount(2);
    await expect(page.getByRole("status")).not.toBeVisible();
  }
  await page.evaluate(next => { location.hash = next; }, hash);
  await expect(editor.locator("#slide-title")).toHaveText("Imported before edits");
  await expect(editor.locator("#slide-list > *")).toHaveCount(1);
});

// RR-98 (editor 0.25.1): a gallery handoff loads a whole document, so it goes through replaceDocument. The same record id with different
// content in the next document (two examples published at different catalog builds) is the new document's record, not an edit of the
// open one, so nothing is forked into catalogs.custom.
test("a second handoff over an open document keeps its gallery records in catalogs.default", async ({ page }) => {
  const response = await page.request.get("/api/layout-examples.json");
  expect(response.ok()).toBe(true);
  type Opf = { name: string; catalogs?: { default?: { layouts?: Record<string, { name?: string }> }; custom?: unknown } };
  const { examples } = await response.json() as { examples: { document: Opf }[] };
  const first = examples.find(item => Object.keys(item.document.catalogs?.default?.layouts ?? {}).length > 0)!.document;
  const recordId = Object.keys(first.catalogs!.default!.layouts!)[0];
  const second = structuredClone(first);
  second.name = "Second handoff";
  second.catalogs!.default!.layouts![recordId].name = "Newer catalog build";
  const hash = (document: Opf) => `opf=${gzipSync(JSON.stringify(document)).toString("base64url")}`;
  await page.goto(`/editor#${hash(first)}`);
  const editor = page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(editor.locator("#document-name")).toHaveValue(first.name, { timeout: 60_000 });
  await page.evaluate(next => { location.hash = next; }, hash(second));
  await expect(editor.locator("#document-name")).toHaveValue("Second handoff", { timeout: 20_000 });
  // #json holds the spelling that was applied, so read the open document back as the file Save OPF writes.
  const pending = page.waitForEvent("download");
  await editor.getByRole("button", { name: "Save OPF", exact: true }).click();
  const download = await pending;
  const opened = JSON.parse(await readFile((await download.path())!, "utf8")) as Opf;
  expect(opened.name).toBe("Second handoff");
  expect(opened.catalogs?.custom).toBeUndefined();
  expect(JSON.stringify(opened)).not.toContain("-custom");
  expect(opened.catalogs?.default?.layouts?.[recordId]?.name).toBe("Newer catalog build");
});
