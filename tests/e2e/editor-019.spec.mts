import {test, expect, type Page} from '@playwright/test';
import {gallery} from '@openpresentation/gallery';
import type {Presentation} from '@openpresentation/opf';
import {readFile} from 'node:fs/promises';
import {exportPowerPoint} from './export-powerpoint';

async function explorerDocument(page: Page, id: string) {
  const response = await page.request.get('/api/layout-examples.json');
  expect(response.ok()).toBe(true);
  const data = await response.json();
  expect(data.schemaVersion).toBe(1);
  expect(data.examples.map((item: { id: string }) => item.id).sort()).toEqual(Object.keys(gallery.layouts).sort());
  const item = data.examples.find((item: { id: string }) => item.id === id);
  expect(item, id).toBeDefined();
  return item.document;
}

async function openExplorerDocument(page: Page) {
  const open = page.getByRole('button', { name: 'Open this example in visual editor', exact: true });
  // The explorer is a hydrated island: a click before hydration has no handler yet.
  await expect(open).toHaveAttribute('data-editor-ready', 'true');
  await open.click();
  await expect(page).toHaveURL(/\/editor#opf=[A-Za-z0-9_-]+$/);
}

// Qualifies the actual site handoff, rather than a mock of the iframe DOM.
for (const id of Object.keys(gallery.layouts)) test(`canonical ${id} deep link preserves the complete snippet in the final editor`, async ({page}) => {
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));

  await page.goto(`/layouts/${id}`);
  const expected=await explorerDocument(page,id);
  await openExplorerDocument(page);
  const editor=page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(editor.locator('#preview svg[aria-label="Editable slide"]'),id).toBeVisible({timeout:30_000});
  await expect(editor.locator('#document-name'),id).toHaveValue(expected.name);
  await editor.getByRole('button',{name:'Source',exact:true}).click();
  const source=editor.getByRole('textbox',{name:'Presentation JSON',exact:true});
  expect(JSON.parse(await source.inputValue()),id).toEqual(expected);
  await editor.getByRole('button',{name:'Close source editor'}).click();
  expect(errors).toEqual([]);
});

test('a site layout handoff exports editable PowerPoint with its authored content',async({page})=>{
  await page.goto('/layouts/metrics');
  const expected=await explorerDocument(page,'metrics');
  await openExplorerDocument(page);
  const editor=page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(editor.locator('#preview svg[aria-label="Editable slide"]')).toBeVisible({timeout:30_000});
  await expect(editor.locator('#document-name')).toHaveValue(expected.name);
  const download=await exportPowerPoint(page,editor);
  expect(await download.failure()).toBeNull();
  const {fromPptx}=await import('@openpresentation/opf-pptx');
  const imported=await fromPptx(await readFile((await download.path())!)) as unknown as Presentation;
  const {validate}=await import('@openpresentation/opf');
  expect(validate(imported,{only:['format']}).valid).toBe(true);
  expect(imported.slides[0].title).toBe(expected.slides[0].title);
  const authoredContent=(slide: Record<string,unknown>)=>{
    const metrics:unknown[]=[],texts:unknown[]=[];
    const visit=(block:Record<string,unknown>)=>{
      if (block.metric) metrics.push(block.metric);
      if (block.text !== undefined) texts.push(block.text);
      if (Array.isArray(block.blocks)) for (const child of block.blocks) visit(child);
    };
    visit(slide);
    return {metrics,texts};
  };
  const before=authoredContent(expected.slides[0]);
  expect(before.metrics).toHaveLength(3);
  expect(before.texts.length).toBeGreaterThan(0);
  // Region pins and layout references may change on import; authored content must not.
  expect(authoredContent(imported.slides[0] as unknown as Record<string,unknown>)).toEqual(before);
});

for (const width of [1440,390]) test(`actual clipboard copy preserves the complete layout contract at ${width}px`,async({page,context})=>{
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.setViewportSize({width,height:1000});
  await page.goto('/layouts/metrics');
  const snippet=JSON.stringify(await explorerDocument(page,'metrics'),null,2);
  const copyButton=page.getByRole('button',{name:'Copy OPF config snippet to clipboard',exact:true});
  await expect(copyButton).toHaveAttribute('data-copy-ready','true');
  await copyButton.click();
  await expect(page.getByText('Copied',{exact:true})).toBeVisible();
  // Windows writes CRLF to the system clipboard. Keep every other byte of the authored snippet significant.
  expect((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,'\n')).toBe(snippet);
});
