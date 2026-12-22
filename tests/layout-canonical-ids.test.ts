import {readFileSync,existsSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {gallery} from '@openpresentation/gallery';
import redirects from '@/data/layout-redirects.json';
import layouts from '@/data/layouts.json';
describe('canonical intent layout ids',()=>{
 it('serves exactly the package ids and never removed JSON records',()=>{
  expect(layouts.items).toHaveLength(48);
  expect(layouts.items.map(({ id }) => id).sort()).toEqual(Object.keys(gallery.layouts).sort());
  for(const item of layouts.items) {
   const record=JSON.parse(readFileSync(`public/layouts/${item.id}.json`,'utf8'));
   const {$schema,id,'x-gallery':display,...pure}=record;
   expect($schema).toBe('https://openpresentation.org/schema/opf-layout/v2');
   expect(pure).toEqual(gallery.layouts[id]);
   expect(display.page).toBe(`https://opf.gallery/layouts/${id}`);
  }
  for(const old of Object.keys(redirects.redirects)) expect(existsSync(`public/layouts/${old}.json`),old).toBe(false);
 });
});
