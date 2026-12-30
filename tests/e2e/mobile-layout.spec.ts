import { expect, test, type Page } from "@playwright/test";

// Mobile layout pass: every route type (and the edge-case instance of each dynamic route: the widest table, the
// longest name, long ids and URLs, right-to-left text) must fit a phone screen, keep controls tappable and keep short
// labels in one piece.
const routes = [
  "/",
  "/spec",
  "/editor",
  "/docs",
  "/docs/api",
  "/how-to",
  "/how-to/type-hierarchy-sizing-presentations", // widest table
  "/how-to/narrative-pyramid-principle", // long tag, ASCII diagram
  "/how-to/color-scheme-innovation-purple", // longest title
  "/layouts",
  "/layouts/dashboard",
  "/colors",
  "/colors/slate-gray",
  "/font-schemes",
  "/font-schemes/century-schoolbook",
  "/font-schemes/gungsuh",
  "/font-schemes/noto-sans-devanagari",
  "/backgrounds",
  "/backgrounds/geometric-pattern",
  "/narratives",
  "/narratives/scqa", // longest name
  "/charts",
  "/charts/stacked-line-with-markers",
  "/themes",
  "/themes/minimal",
  "/audiences",
  "/audiences/regulatory",
  "/tones",
  "/tones/authoritative",
  "/purposes",
  "/purposes/decide",
  "/languages",
  "/languages/persian", // right-to-left
  "/socials",
  "/socials/mastodon", // longest URL pattern
  "/headers-footers",
  "/headers-footers/confidential-legal-footer",
  "/blocks",
  "/blocks/customer-logo-proof",
  "/image-treatments",
  "/image-treatments/image-strip",
  "/this-page-does-not-exist",
];
const widths = [320, 390];

async function noHorizontalOverflow(page: Page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
}

for (const width of widths) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: true });

    for (const route of routes) {
      test(`${route} fits the screen`, async ({ page }) => {
        await page.goto(route);
        await page.waitForLoadState("networkidle").catch(() => {});
        const { scrollWidth, innerWidth } = await noHorizontalOverflow(page);
        expect(scrollWidth, "document scroll width").toBeLessThanOrEqual(innerWidth);
        // Nothing but a scroll container may reach past the right edge.
        const escaped = await page.evaluate(() => {
          const vw = window.innerWidth;
          const out: string[] = [];
          for (const el of document.querySelectorAll<HTMLElement>("body *")) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.right <= vw + 1) continue;
            let clipped = false;
            for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
              if (getComputedStyle(p).overflowX !== "visible") {
                clipped = true;
                break;
              }
            }
            if (!clipped && getComputedStyle(el).position !== "fixed") out.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`);
          }
          return out.slice(0, 5);
        });
        expect(escaped, "elements past the right edge").toEqual([]);
      });
    }
  });
}

test.describe("touch targets and text fields at 390px", () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true });

  for (const route of ["/", "/layouts/dashboard", "/socials/mastodon", "/spec", "/languages", "/how-to/font-pairing-strategies"]) {
    test(`${route}: header, footer, crumbs and fields`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle").catch(() => {});
      const small = await page.evaluate(() => {
        const out: string[] = [];
        const check = (el: Element, label: string) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el, "::after");
          const w = Math.max(r.width, cs.position === "absolute" ? parseFloat(cs.width) || 0 : 0);
          const h = Math.max(r.height, cs.position === "absolute" ? parseFloat(cs.height) || 0 : 0);
          if (r.width > 0 && (w < 43.5 || h < 43.5)) out.push(`${label} ${Math.round(w)}x${Math.round(h)} ${(el.textContent ?? "").trim().slice(0, 30)}`);
        };
        document.querySelectorAll("header .wordmark, header button, footer ul a, footer .bottom a").forEach((el) => check(el, "chrome"));
        document.querySelectorAll("nav[aria-label=Breadcrumb] a").forEach((el) => check(el, "crumb"));
        document.querySelectorAll("button[aria-label^='Copy']").forEach((el) => check(el, "copy"));
        return out;
      });
      expect(small, "controls under 44 px").toEqual([]);

      const fields = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea")]
          .filter((el) => el.getBoundingClientRect().width > 0)
          .map((el) => parseFloat(getComputedStyle(el).fontSize))
          .filter((size) => size < 16),
      );
      expect(fields, "form fields under 16 px (iOS zooms the page on focus)").toEqual([]);
    });
  }

  test("the headline and search fit above the fold, and the design studio fits one screen, at 390px", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".intro h1")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Search the library" })).toBeInViewport({ ratio: 1 });
    await page.locator(".cover").scrollIntoViewIfNeeded();
    await expect(page.locator(".cover")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".studio select")).toHaveCount(4);
    await expect(page.locator(".studio select").last()).toBeInViewport({ ratio: 1 });
    for (const control of await page.locator(".hero-cta a, .hero-cta button, .tries a, .studio select").all()) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("a wide article table scrolls inside the article", async ({ page }) => {
    await page.goto("/how-to/type-hierarchy-sizing-presentations");
    const region = page.locator(".table-scroll").first();
    await expect(region).toHaveAttribute("role", "region");
    const sizes = await region.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.client).toBeLessThanOrEqual(390);
    expect(sizes.scroll).toBeGreaterThan(sizes.client);
  });
});

// Copy-trimming pass: labels are short enough to sit on one line at 320 px without nowrap, ellipsis or a shorter
// label at a breakpoint. Each entry is a route and the selector of the labels that must not wrap or be clipped.
const oneLineLabels: { route: string; selector: string; what: string }[] = [
  { route: "/", selector: ".hero-cta a", what: "hero actions" },
  { route: "/", selector: "header .wordmark", what: "wordmark" },
  { route: "/", selector: ".foot ul a", what: "footer links" },
  { route: "/", selector: ".foot .bottom .credits > span:not(.sep)", what: "footer credits" },
  { route: "/", selector: ".foot .bottom .right a", what: "footer file links" },
  { route: "/layouts/dashboard", selector: "[aria-label='OPF representation'] button", what: "OPF view toggles" },
  { route: "/colors/slate-gray", selector: "[title='Open Presentation Format']", what: "OPF snippet label" },
  { route: "/docs", selector: "main table th", what: "dimension table headers" },
  { route: "/socials", selector: "a[href^='/socials/'] .font-display", what: "platform names" },
  { route: "/themes", selector: "[title='Color scheme'], [title='Font scheme'], [title='Background']", what: "theme card facts" },
  { route: "/font-schemes/arial", selector: "#font-replacements dt", what: "font role labels" },
  { route: "/font-schemes", selector: ".bg-muted\\/30 table th", what: "size guide headers" },
  { route: "/narratives/scqa", selector: "nav[aria-label=Breadcrumb] [aria-current=page]", what: "breadcrumb leaf" },
  { route: "/audiences/regulatory", selector: "p[title^='Attention budget']", what: "audience subtitle" },
  { route: "/layouts/chart-beside", selector: "li[class*='rounded'] span.font-mono.text-xs", what: "region size badges" },
];

test.describe("labels stay on one line at 320px", () => {
  test.use({ viewport: { width: 320, height: 800 }, hasTouch: true });

  for (const { route, selector, what } of oneLineLabels) {
    test(`${route}: ${what}`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle").catch(() => {});
      const result = await page.evaluate((sel) => {
        const els = [...document.querySelectorAll<HTMLElement>(sel)].filter((el) => el.getBoundingClientRect().width > 0);
        const bad: string[] = [];
        for (const el of els) {
          const range = document.createRange();
          const tops = new Set<number>();
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (!n.textContent?.trim() || n.parentElement?.closest('.sr-only')) continue;
            range.selectNodeContents(n);
            for (const rect of range.getClientRects()) if (rect.width > 0) tops.add(Math.round(rect.top / 4));
          }
          const clipped = el.scrollWidth > el.clientWidth + 1;
          if (tops.size > 1 || clipped) bad.push(`${tops.size} lines${clipped ? ", clipped" : ""}: ${(el.textContent ?? "").trim().slice(0, 50)}`);
        }
        return { count: els.length, bad };
      }, selector);
      expect(result.count, `${selector} matches`).toBeGreaterThan(0);
      expect(result.bad, "labels that wrap or are clipped").toEqual([]);
    });
  }
});
