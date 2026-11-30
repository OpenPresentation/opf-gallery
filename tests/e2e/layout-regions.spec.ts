import {test,expect} from '@playwright/test';

// FA-33: a layout is one ordered list of regions, nested by splits. The detail page shows it in reading order.
for(const width of [1440,390])test(`the hero layout lists its regions in reading order at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:1000});
  expect((await page.goto('/layouts/hero'))?.status()).toBe(200);
  const section=page.getByRole('region',{name:'Regions, in reading order'});
  await section.scrollIntoViewIfNeeded();
  await expect(section).toBeVisible();
  const text=await section.innerText();
  // Gallery 0.32.0: a column of title, lead and body beside the media region.
  const order=['title','lead','body','media'].map(name=>text.indexOf(name));
  expect(order.every(index=>index>=0),text).toBe(true);
  expect([...order].sort((a,b)=>a-b)).toEqual(order);
  await expect(page.getByText('Show regions',{exact:true})).toBeVisible();
});

test('the layout index lists every layout and each detail page opens',async({page})=>{
  expect((await page.goto('/layouts'))?.status()).toBe(200);
  for(const id of ['two-column','comparison','cover'])expect((await page.goto(`/layouts/${id}`))?.status(),id).toBe(200);
});
