import {test,expect,type Page} from '@playwright/test';

// RR-22: the bundled editor autosaves to this browser, offers the stored copy after a reload, warns before the page closes with unsaved
// changes, and treats the site's own hand-off (a snippet or a #opf= deck loaded from script) as neither the user's work nor something to
// store. The checks run against /opf-editor/index.html, like the other editor specs, and against the /editor page that embeds it.
const deck=(title:string)=>({name:'Autosaved deck',design:{theme:'classic',fontScheme:'roboto'},slides:[{id:'one',title,text:'First'},{id:'two',title:'Second',text:'Second words'}]});

test.setTimeout(120_000);
test.beforeEach(async({request})=>{
  // The bundled editor must carry autosave (opf-editor 0.11.0 and later); a bundle without it fails here instead of skipping.
  const html=await (await request.get('/opf-editor/index.html')).text();
  expect(html.includes('id="restore-banner"'),'the bundled editor carries the restore prompt').toBe(true);
});

async function open(page:Page,query='') {
  await page.goto('/opf-editor/index.html'+query);
  await expect(page.locator('#preview svg')).toBeVisible({timeout:20_000});
  await page.waitForFunction(()=>!/Loading fonts/.test(document.querySelector('#status')?.textContent??''));
}
async function applySource(page:Page,value:object) {
  await page.getByRole('button',{name:'Source',exact:true}).click();
  await page.locator('#json').fill(JSON.stringify(value));
  await expect(page.locator('#json-error')).toBeEmpty();
  await page.getByRole('button',{name:'Apply changes',exact:true}).click();
  await expect(page.locator('#source-dialog')).not.toBeVisible();
}
const titles=async(page:Page)=>(JSON.parse(await page.locator('#json').inputValue()).slides as {title:string}[]).map(slide=>slide.title);
// The page decides in its beforeunload handler; this reads the decision without leaving.
const warns=(page:Page)=>page.evaluate(()=>{const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event);return event.defaultPrevented;});

test('an edit is stored on this device, offered after a reload, and restored with its undo history',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  const remote:string[]=[];page.on('request',request=>{if(!request.url().startsWith('http://127.0.0.1')&&!request.url().startsWith('data:')&&!request.url().startsWith('blob:'))remote.push(request.url());});
  await open(page);
  const original=await titles(page);
  await expect(page.locator('#restore-banner')).toBeHidden();
  await applySource(page,deck('Edited once'));
  await expect(page.locator('#autosave-status')).toContainText('Saved on this device at',{timeout:10_000});
  expect(await warns(page)).toBe(true);
  await page.reload();
  await expect(page.locator('#preview svg')).toBeVisible({timeout:20_000});
  // A reload starts from the starting deck; the stored copy is only offered, in a labelled region, without taking focus.
  expect(await titles(page)).toEqual(original);
  const banner=page.getByRole('region',{name:'Restore your work'});
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('Restore it?');
  // editor 0.11.0 drew a literal "null" between the question and the buttons (fixed in 0.11.1).
  expect(await banner.innerText(),'the restore prompt has no stray text').not.toMatch(/null/i);
  expect(await warns(page)).toBe(false);
  await banner.getByRole('button',{name:'Restore',exact:true}).click();
  await expect(banner).toBeHidden();
  expect(await titles(page)).toEqual(['Edited once','Second']);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  expect(await titles(page)).toEqual(original);
  expect(errors).toEqual([]);
  expect(remote,'autosave and restore stay in the browser').toEqual([]);
});

test('a document the site hands over is neither stored over the visitor\'s copy nor warned about',async({page})=>{
  await open(page);
  await applySource(page,deck('Real work'));
  await expect(page.locator('#autosave-status')).toContainText('Saved on this device at',{timeout:10_000});
  await page.reload();
  await expect(page.getByRole('region',{name:'Restore your work'})).toBeVisible({timeout:20_000});
  // The same call as components/editor-frame.tsx openDeck: the playground's handle, as a same-origin host reads it.
  await page.evaluate(snippet=>{
    const handle=(window as unknown as {opfEditor:{setDocument(document:unknown):boolean}}).opfEditor;
    if(!handle.setDocument(JSON.parse(snippet)))throw new Error('setDocument refused the deck');
  },JSON.stringify(deck('Gallery layout')));
  await expect(page.locator('#slide-title')).toHaveText('Gallery layout');
  expect(await warns(page),'a handed-over document is not unsaved work').toBe(false);
  await page.waitForTimeout(1500);
  // The visitor's own copy is still the one on offer.
  await page.getByRole('region',{name:'Restore your work'}).getByRole('button',{name:'Restore',exact:true}).click();
  expect(await titles(page)).toEqual(['Real work','Second']);
});

test('the /editor page offers the stored copy after a reload and restores it',async({page})=>{
  const editor=()=>page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await page.goto('/editor');
  await expect(editor().locator('#preview svg')).toBeVisible({timeout:30_000});
  await page.waitForFunction(()=>!/Loading fonts/.test(document.querySelector<HTMLIFrameElement>('iframe')?.contentDocument?.querySelector('#status')?.textContent??''));
  const slides=editor().locator('#slide-list > *');
  const before=await slides.count();
  await editor().locator('#add').click();
  await expect(slides).toHaveCount(before+1);
  await expect(editor().locator('#autosave-status')).toContainText('Saved on this device',{timeout:20_000});
  await page.reload();
  const banner=editor().locator('#restore-banner');
  await expect(banner).toBeVisible({timeout:30_000});
  await expect(banner).toContainText('unsaved work');
  expect(await banner.innerText(),'the restore prompt has no stray text').not.toMatch(/null/i);
  await expect(slides).toHaveCount(before);
  await banner.getByRole('button',{name:'Restore',exact:true}).click();
  await expect(slides).toHaveCount(before+1);
  await expect(banner).toBeHidden();
});
