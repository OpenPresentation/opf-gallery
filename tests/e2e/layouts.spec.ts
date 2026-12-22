import fs from 'node:fs';
import {gallery} from '@openpresentation/gallery';
import {test,expect} from '@playwright/test';

const layoutCount=(JSON.parse(fs.readFileSync('data/layouts.json','utf8')) as {items:unknown[]}).items.length;

for(const width of [1440,390])test(`layout previews and copyable contracts agree at ${width}px`,async({page,context})=>{
  test.setTimeout(90000);
  const {validate}=await import('@openpresentation/opf');
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  const api=await page.request.get('/api/layout-examples.json');
  expect(api.ok()).toBe(true);
  const examples=(await api.json()).examples as {id:string,title:string,document:any}[];
  expect(examples.map(item=>item.id).sort()).toEqual(Object.keys(gallery.layouts).sort());
  expect(new Set(examples.map(item=>item.id)).size).toBe(Object.keys(gallery.layouts).length);
  await page.setViewportSize({width,height:1000});
  const cases=[
    ['metrics','metric',3],['quote','quote',1],['timeline','timeline',1],
    ['gallery','image',3],['table','table',1],['text','text',4],
    ['pyramid',null,0],['matrix',null,0],['cycle',null,0],
    ['chevrons',null,0],['process',null,0],['vertical-process',null,0],
  ] as const;
  for(const [id,field,count] of cases){
    expect((await page.goto(`/layouts/${id}`))?.status()).toBe(200);
    const example=examples.find(item=>item.id===id)!;
    expect(example,id).toBeDefined();
    const preview=page.getByRole('img',{name:`${example.title}: canonical rendered example`,exact:true});
    await preview.scrollIntoViewIfNeeded();await expect(preview).toBeVisible();
    await expect.poll(()=>preview.evaluate(image=>(image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const copyButton=page.getByRole('button',{name:'Copy OPF config snippet to clipboard',exact:true});
    // The copy button is a React island: wait until it has hydrated, or the click reaches server HTML with no handler.
    await expect(copyButton).toHaveAttribute('data-copy-ready','true');
    await copyButton.click();
    await expect(page.getByText('Copied',{exact:true})).toBeVisible();
    const document=JSON.parse(await page.evaluate(()=>navigator.clipboard.readText()));
    expect(document,id).toEqual(example.document);
    expect(validate(document, { only: ["format"] }).valid,id).toBe(true);
    const blocks = document.slides[0].blocks ?? [document.slides[0]];
    if (id === 'text') {
      // The 0.38 text sample has two icon groups, each with a heading and a paragraph.
      expect(blocks).toHaveLength(2);
      for (const group of blocks) {
        expect(group.icon).toBeTruthy();
        expect(group.blocks).toHaveLength(2);
      }
    }
    const content = id === 'text' ? blocks.flatMap((group: {blocks: unknown[]}) => group.blocks) : blocks;
    if (field) expect(content.filter((block: Record<string, unknown>) => field in block), id).toHaveLength(count);
  }
  await page.goto('/');
  await expect(page.getByRole('link',{name:`All ${layoutCount} layouts`,exact:true})).toBeVisible();
  await expect(page.locator('#layouts a[href="/layouts/metrics"]')).toBeVisible();
});
