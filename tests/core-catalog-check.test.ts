// Core no longer mirrors the default catalog. The site verifies its dedicated package instead.
import {describe,expect,it} from 'vitest';
import {gallery} from '@openpresentation/gallery';
import overlays from '@/data/catalog-display.json';
import {mergeDisplayRecords,LAYOUT_DISPLAY_FIELDS} from '@/lib/package-catalog.mjs';
describe('catalog display ownership',()=>{
 it('cannot shadow package layout definitions',()=>{
  expect(()=>mergeDisplayRecords(gallery.layouts,overlays.layouts,LAYOUT_DISPLAY_FIELDS)).not.toThrow();
  expect(()=>mergeDisplayRecords(gallery.layouts,{cover:{regions:[{name:'fake'}]}},LAYOUT_DISPLAY_FIELDS)).toThrow(/cannot own record field/);
 });
});
