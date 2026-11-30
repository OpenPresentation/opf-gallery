import {test,expect} from '@playwright/test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

// The /diagrams index and detail pages show the real preview of each diagram's OPF snippet (public/diagram-previews), the
// copyable OPF JSON and Markdown fence, and the editor deep link opens the same diagram.

const manifest = JSON.parse(fs.readFileSync('public/diagram-previews/manifest.json','utf8')) as {diagrams: Record<string, {svg: string}>};
const diagrams = (JSON.parse(fs.readFileSync('data/diagrams.json','utf8')) as {items: {id: string; name: string; source: string; syntax: string; alt: string}[]}).items;

test('the /diagrams index lists every diagram with its rendered preview', async ({page}) => {
  expect((await page.goto('/diagrams'))?.status()).toBe(200);
  await expect(page.getByRole('heading', {level: 1})).toContainText('Write the Diagram');
  const images = page.locator('img[data-diagram-preview]');
  await expect(images).toHaveCount(diagrams.length);
  for (const {id, name} of diagrams) {
    const card = page.locator(`[data-diagram-card="${id}"]`);
    const link = card.locator(`a[href="/diagrams/${id}"]`);
    await expect(link, id).toHaveCount(1);
    await expect(link.getByRole('heading', {name, exact: true}), id).toBeVisible();
    const image = card.locator('img[data-diagram-preview]');
    await expect(image, id).toHaveAttribute('src', `/diagram-previews/${id}.svg`);
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth), {message: id}).toBeGreaterThan(0);
    // The bytes the site serves are the committed, manifest-pinned render.
    const response = await page.request.get(`/diagram-previews/${id}.svg`);
    expect(response.status(), id).toBe(200);
    expect(response.headers()['content-type'], id).toContain('image/svg+xml');
    expect(createHash('sha256').update(await response.text()).digest('hex'), id).toBe(manifest.diagrams[id].svg);
  }
  // The layouts whose regions accept a diagram link to their pages.
  await expect(page.locator('a[href="/layouts/chart"]').first()).toBeVisible();
});

for (const id of ['flowchart', 'sequence', 'mindmap', 'dot-pipeline', 'dot-states', 'plantuml-sequence', 'plantuml-activity']) {
  test(`diagram detail ${id} shows its preview, Markdown fence and copyable OPF`, async ({page, context}) => {
    await context.grantPermissions(['clipboard-read','clipboard-write']);
    const diagram = diagrams.find(item => item.id === id)!;
    expect((await page.goto(`/diagrams/${id}`))?.status()).toBe(200);
    const image = page.locator('img[data-diagram-preview]');
    await expect(image).toHaveCount(1);
    await expect(image).toHaveAttribute('src', `/diagram-previews/${id}.svg`);
    await expect(image).toHaveAttribute('alt', diagram.alt);
    await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('[data-diagram-markdown]')).toContainText("```" + diagram.syntax + " alt=");
    await expect(page.locator('[data-diagram-markdown]')).toContainText(diagram.source.split('\n')[0]);
    const copyButton = page.getByRole('button', {name: 'Copy OPF config snippet to clipboard', exact: true});
    await expect(copyButton).toHaveAttribute('data-copy-ready', 'true');
    await copyButton.click();
    const document = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
    expect(document.slides[0].diagram).toEqual({source: diagram.source, syntax: diagram.syntax, alt: diagram.alt});
    await expect(page.getByRole('link', {name: 'Open in visual editor'})).toHaveAttribute('href', `/editor?config=${encodeURIComponent(`diagrams:${id}`)}`);
  });
}

test('the editor deep link opens the diagram and draws it', async ({page}) => {
  await page.goto('/editor?config=diagrams:flowchart');
  const editor = page.frameLocator('iframe[title="OPF visual presentation editor"]');
  const preview = editor.locator('#preview');
  await expect(preview.locator('svg')).toBeVisible({timeout: 30_000});
  await expect(preview).not.toContainText('Preview unavailable');
  await expect(preview.locator('[data-opf-diagram="flowchart"]').first()).toBeAttached({timeout: 30_000});
  await expect(preview.locator('svg').first()).toContainText('Discovery call');
});
