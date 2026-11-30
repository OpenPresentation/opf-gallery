import {test,expect,type Page} from '@playwright/test';

// OPF 0.31 (opf#940): the playground header is the editor's own toolbar on one row with priority overflow into "More" (⋯). At desktop
// widths the deck name keeps 200-340px, Save OPF, Export, Present, expand and Source stay in the bar, the autosave line sits beside the
// name, and the lower-priority items (Copy OPF, All properties, the contextual tools, help) sit in the "More" menu. At phone widths the
// old "More" panel shows every action. The /editor page itself carries no second hint about where changes are kept: the editor's autosave
// line says it.
const frameOf=(page:Page)=>page.frameLocator('iframe[title="OPF visual presentation editor"]');
async function open(page:Page,width:number,query='') {
  await page.setViewportSize({width,height:width<500?844:900});
  await page.goto('/editor'+query);
  await expect(frameOf(page).locator('#preview svg')).toBeVisible({timeout:20_000});
  await expect(frameOf(page).locator('#document-name')).toBeVisible();
}
const box=async(page:Page,selector:string)=>{
  const rect=await frameOf(page).locator(selector).first().boundingBox();
  expect(rect,`${selector} is laid out`).not.toBeNull();
  return rect!;
};

for(const width of [1440,1280]) test(`the header is one row at ${width}px, the name is readable, and More holds the lower-priority items`,async({page})=>{
  await open(page,width);
  const frame=frameOf(page);
  const name=await box(page,'#document-name');
  expect(name.width,'the deck name keeps 200-340px at desktop widths').toBeGreaterThanOrEqual(200);
  expect(name.width).toBeLessThanOrEqual(340);
  await expect(frame.locator('#document-name')).toHaveValue(/\S/);
  // One row: the name, the autosave line and every item that stays in the bar share the same band.
  const rows=[name,await box(page,'#autosave-status')];
  for(const label of ['Save OPF','Export','Source']) {
    const button=frame.getByRole('button',{name:new RegExp(`^${label}`)}).first();
    await expect(button,`${label} stays in the bar`).toBeVisible();
    rows.push((await button.boundingBox())!);
  }
  const top=Math.min(...rows.map(rect=>rect.y)),bottom=Math.max(...rows.map(rect=>rect.y+rect.height));
  expect(bottom-top,'the header items share one row').toBeLessThanOrEqual(60);
  await expect(frame.locator('#autosave-status')).toBeVisible();
  // The low-priority items collapse into More.
  const more=frame.getByRole('button',{name:'More',exact:true});
  await expect(more).toBeVisible();
  await expect(frame.getByRole('button',{name:'All properties',exact:true})).toBeHidden();
  await more.click();
  for(const label of ['Copy OPF','All properties']) await expect(frame.getByRole('menuitem',{name:label,exact:true}),`${label} is in More`).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(frame.getByRole('menuitem',{name:'Copy OPF',exact:true})).toBeHidden();
  const widths=await page.evaluate(()=>({outer:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  expect(widths.outer).toBeLessThanOrEqual(widths.client);
});

test('at phone width the name is readable and More reveals the header actions',async({page})=>{
  await open(page,390);
  const frame=frameOf(page);
  const name=await box(page,'#document-name');
  expect(name.width,'the deck name fills the phone width').toBeGreaterThan(250);
  await frame.getByRole('button',{name:'More',exact:true}).first().click();
  await expect(frame.getByRole('button',{name:'Source',exact:true})).toBeVisible();
  const widths=await page.evaluate(()=>({outer:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  expect(widths.outer).toBeLessThanOrEqual(widths.client);
});

test('a gallery deck hands over under its own name at desktop and phone width',async({page})=>{
  for(const width of [1440,390]) {
    await open(page,width,'?dimension=layouts&slug=metrics');
    await expect(frameOf(page).locator('#document-name')).toHaveValue('OPF.gallery — layouts/metrics',{timeout:30_000});
  }
});

test('the page adds no second "where are my changes" hint to the editor\'s own autosave line',async({page})=>{
  await open(page,1440);
  await expect(page.getByText('Local browser session',{exact:false})).toHaveCount(0);
  await expect(frameOf(page).locator('#autosave-status')).toContainText('Save an OPF file to keep your work');
});
