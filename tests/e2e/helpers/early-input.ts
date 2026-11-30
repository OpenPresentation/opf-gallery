import { expect, type Browser, type Locator, type Page } from "@playwright/test";

// Every interactive part of the site is an Astro island: until its script loads, a visitor acts on server HTML. These
// helpers hold the island scripts, let a test act on that HTML, then release them, to check that what the visitor did
// before hydration is honoured afterwards.

/** Holds every island script (/_astro/*.js) until `release()` is called. */
export async function holdIslands(page: Page): Promise<{ release: () => void }> {
  let release!: () => void;
  const scripts = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/_astro/*.js", async (route) => { await scripts; await route.continue(); });
  return { release };
}

/** Resolves once the island around `field` has hydrated (Astro removes the island's `ssr` attribute). */
export async function islandHydrated(field: Locator) {
  await expect.poll(() => field.evaluate((element) => element.closest("astro-island")?.hasAttribute("ssr") ?? false), { timeout: 30_000 }).toBe(false);
}

export interface EarlyInputCase {
  path: string;
  /** The field the visitor acts on. */
  field: (page: Page) => Locator;
  act: (field: Locator) => Promise<void>;
  /** Run before acting, after loading (to open a disclosure, for example). */
  open?: (page: Page) => Promise<void>;
}

const read = async (field: Locator) => ({
  value: await field.evaluate((element) => (element instanceof HTMLInputElement && element.type === "checkbox" ? String(element.checked) : (element as HTMLInputElement).value)),
  // textContent, not innerText: the island's result can sit in a closed <details> (the composition JSON) or an SVG.
  island: ((await field.evaluate((element) => (element.closest("astro-island") as HTMLElement).textContent)) ?? "").replace(/\s+/g, " "),
});

/**
 * Acts on the field once after hydration and once before it (scripts held, then released), and returns both readings:
 * the field's value and the island's text. Equal readings mean the early input is kept and applied.
 */
export async function earlyAndLate(browser: Browser, base: string | undefined, c: EarlyInputCase) {
  const run = async (early: boolean) => {
    const context = await browser.newContext({ baseURL: base, viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const hold = early ? await holdIslands(page) : undefined;
    await page.goto(c.path, { waitUntil: early ? "domcontentloaded" : "load" });
    await c.open?.(page);
    const field = c.field(page);
    if (!early) await islandHydrated(field);
    await field.scrollIntoViewIfNeeded();
    await c.act(field);
    if (hold) {
      hold.release();
      await islandHydrated(field);
    }
    // The results follow the field's state; give the island a moment to render them.
    await page.waitForTimeout(500);
    const reading = await read(field);
    await context.close();
    return reading;
  };
  return { late: await run(false), early: await run(true) };
}
