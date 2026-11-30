import {test,expect} from '@playwright/test';

test('font scheme pages show the preview font and the PowerPoint export font per role',async({page})=>{
  // arial: heading Arial Black (look-alike only), body Arial (metric-compatible).
  expect((await page.goto('/font-schemes/arial'))?.status()).toBe(200);
  const panel=page.locator('#font-replacements');
  await expect(panel).toBeVisible();
  const heading=panel.locator('[data-font-role="heading"]');
  await expect(heading).toContainText(/Font:\s*Arial Black/);
  await expect(heading.locator('[data-font-replacement]')).toHaveText('Montserrat');
  await expect(heading).toContainText('look-alike only');
  await expect(heading).toContainText('Arial Black, else');
  await expect(heading.locator('[data-font-export]')).toHaveText('Arial Black');
  const body=panel.locator('[data-font-role="body"]');
  await expect(body.locator('[data-font-replacement]')).toHaveText('Arimo');
  await expect(body).toContainText('metric-compatible');
  await expect(body.locator('[data-font-export]')).toHaveText('Arial');
  await expect(body.locator('[data-font-export-caveat]')).toHaveText('');
  // Badges are described by visible text, not a hover-only title.
  const badge=body.locator('[aria-describedby="font-status-hint-metric-compatible"]');
  await expect(badge).toBeVisible();
  await expect(page.locator('#font-status-hint-metric-compatible')).toBeVisible();
  await expect(badge).not.toHaveAttribute('title',/.+/);
  await expect(panel.getByRole('link',{name:'OPF font policy'})).toHaveAttribute('href',/docs\/font-fidelity\.md#font-policy-ff-31$/);

  // An open font is used directly.
  await page.goto('/font-schemes/roboto');
  await expect(page.locator('[data-font-role="heading"] [data-font-replacement]')).toHaveText('Roboto');
  await expect(page.locator('[data-font-role="heading"]')).toContainText('open font, used directly');
});

test('the font scheme index summarizes replacements and lists them on each card',async({page})=>{
  expect((await page.goto('/font-schemes'))?.status()).toBe(200);
  await expect(page.getByRole('heading',{name:'Open replacement fonts'})).toBeVisible();
  await expect(page.locator('[data-font-preview-lines]').first()).toContainText('if installed, otherwise');
  await page.locator('#font-replacements summary').click();
  await expect(page.locator('tr[data-font-family="Calibri"]')).toContainText('Carlito');
  await expect(page.locator('tr[data-font-family="Calibri"]')).toContainText('metric-compatible');
  const api=await page.request.get('/api/font-replacements.json');
  expect(api.status()).toBe(200);
  const body=await api.json();
  expect(body.source.commit).toMatch(/^[0-9a-f]{40}$/);
  expect(body.items.length).toBe(body.counts.families);
});
