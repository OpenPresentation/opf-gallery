import {test,expect} from '@playwright/test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

// The /charts cards and detail pages show the real preview of each chart's OPF snippet (public/chart-previews), and the
// sticky site header stays opaque and above the filter rows.

const manifest = JSON.parse(fs.readFileSync('public/chart-previews/manifest.json','utf8')) as {charts: Record<string, {svg: string}>};
const ids = Object.keys(manifest.charts);

test('every /charts card image is the rendered preview for its slug', async ({page}) => {
  expect(ids).toHaveLength(28);
  expect((await page.goto('/charts'))?.status()).toBe(200);
  const images = page.locator('img[data-chart-preview]');
  await expect(images).toHaveCount(28);
  for (const id of ids) {
    const card = page.locator(`a.chart-card[href="/charts/${id}"]`);
    await expect(card, id).toHaveCount(1);
    const image = card.locator('img[data-chart-preview]');
    await expect(image, id).toHaveAttribute('src', `/chart-previews/${id}.svg`);
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth), {message: id}).toBeGreaterThan(0);
    // The bytes the site serves are the committed, manifest-pinned render, not a placeholder.
    const response = await page.request.get(`/chart-previews/${id}.svg`);
    expect(response.status(), id).toBe(200);
    expect(response.headers()['content-type'], id).toContain('image/svg+xml');
    expect(createHash('sha256').update(await response.text()).digest('hex'), id).toBe(manifest.charts[id].svg);
  }
  // The hand-made placeholders (positioned CSS bars, dots and conic gradients) are gone: a card preview is one image.
  await expect(page.locator('a.chart-card .absolute, a.chart-card svg')).toHaveCount(0);
});

test('stacked, 100% and clustered columns and bar charts are visibly different previews', async ({page}) => {
  const sources = new Set<string>();
  for (const id of ['column', 'stacked-column', '100pct-stacked-column', 'bar']) {
    const response = await page.request.get(`/chart-previews/${id}.svg`);
    sources.add(await response.text());
  }
  expect(sources.size).toBe(4);
});

for (const id of ['column', 'treemap', 'world', 'histogram', 'pareto', 'box-and-whisker']) {
  test(`chart detail ${id} shows its rendered preview`, async ({page}) => {
    expect((await page.goto(`/charts/${id}`))?.status()).toBe(200);
    const image = page.locator('img[data-chart-preview]');
    await expect(image).toHaveCount(1);
    await expect(image).toHaveAttribute('src', `/chart-previews/${id}.svg`);
    await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  });
}

for (const width of [1440, 390]) {
  test(`the filter rows never show through or overlap the sticky header at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await page.goto('/charts');
    const header = page.locator('header.header');
    const filters = page.getByRole('group', {name: 'Filter charts by category'});
    await expect(filters).toBeVisible();
    // The header is opaque, so nothing scrolling under it can render on top of its text.
    const alpha = await header.evaluate(element => {
      // rgb(r, g, b), rgba(r, g, b, a) and the modern space-separated forms with a '/ a' alpha (oklab(... / 0.8)).
      const color = getComputedStyle(element).backgroundColor;
      const slash = /\/\s*([\d.]+)(%?)\s*\)/.exec(color);
      if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1);
      const legacy = /^rgba\(([^)]+)\)/.exec(color);
      return legacy ? Number(legacy[1].split(',')[3]) : 1;
    });
    expect(alpha).toBe(1);
    const top = await filters.evaluate(element => element.getBoundingClientRect().top + window.scrollY);
    const headerBox = (await header.boundingBox())!;
    for (const offset of [-30, 10, 40, 60]) {
      await page.evaluate(value => window.scrollTo(0, value), top - headerBox.height + offset);
      await page.waitForTimeout(100);
      // Every filter chip that is under the header is covered by it, and every visible chip is below the header.
      const overlaps = await page.evaluate(() => {
        const bar = document.querySelector('header.header')!.getBoundingClientRect();
        const bad: string[] = [];
        for (const button of document.querySelectorAll('[aria-label="Filter charts by category"] button')) {
          const box = button.getBoundingClientRect();
          if (box.bottom <= bar.top || box.top >= bar.bottom) continue;
          const point = document.elementFromPoint(box.left + box.width / 2, Math.min(Math.max(box.top + box.height / 2, bar.top + 1), bar.bottom - 1));
          if (!point?.closest('header.header')) bad.push(button.textContent ?? '');
        }
        return bad;
      });
      expect(overlaps, `scroll offset ${offset}`).toEqual([]);
    }
  });
}

for (const width of [1440, 390]) {
  test(`the sticky language filters sit below the header at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await page.goto('/languages');
    const filters = page.locator('section.sticky').first();
    await expect(filters).toBeVisible();
    const header = page.locator('header.header');
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(150);
    const headerBox = (await header.boundingBox())!;
    const filterBox = (await filters.boundingBox())!;
    expect(filterBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 0.5);
  });
}

// The distribution charts publish samples that draw their chart type, and the editor opens the same data.
// One test per chart. Each opens the whole editor (about 8 s locally). The single test that opened all three took
// 22.7 s locally and ran past the 30 s test budget on the CI runner, so Playwright closed the browser while the third
// chart (box-and-whisker) was still loading ("Protocol error: session closed"). Each chart now has its own budget.
for (const [id, column, drawn] of [
  ['histogram', 'Response time (ms)', /\[29, 39\][^]*\(39, 49\][^]*\(49, 60\][^]*\(60, 70\][^]*\(70, 80\][^]*\(80, 90\]/],
  ['pareto', 'Defects', /Scratches[^]*100%/],
  ['box-and-whisker', 'Delivery time (days)', /North[^]*South[^]*East[^]*West/],
] as const) {
  test(`${id} opens in the editor with the sample the card publishes and draws its type`, async ({page}) => {
    await page.goto(`/charts/${id}`);
    const published=JSON.parse(await page.locator('#opf-snippet-heading').locator('..').locator('..').locator('pre code').innerText());
    await page.goto(`/editor?config=charts:${id}`);
    const editor = page.frameLocator('iframe[title="OPF visual presentation editor"]');
    const preview = editor.locator('#preview');
    await expect(preview.locator('svg'), id).toBeVisible({timeout: 30_000});
    await expect(preview, id).not.toContainText('Preview unavailable');
    await expect(preview.locator('svg'), id).toContainText(drawn);
    await editor.getByRole('button', {name: 'Source', exact: true}).click();
    const source = await editor.locator('#json').inputValue();
    expect(JSON.parse(source).slides[0].chart.data.columns, id).toContain(column);
    expect(JSON.parse(source).slides[0].chart.type, id).toBe(id);
    expect(JSON.parse(source).slides[0].chart,id).toEqual(published.slides[0].chart);
  });
}
