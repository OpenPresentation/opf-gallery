import {composeSlide} from '@openpresentation/opf/composition';
// V1 placeholder groups were removed; a split nests a region list to express nested-looking arrangements.
import { describe, expect, it } from 'vitest';
import {validateCatalogRecord} from '@openpresentation/opf';
import {gallery} from '@openpresentation/gallery';
describe('region lists replace placeholder groups',()=>{
  it('rejects v1 records rather than retaining a runtime shim',()=>{
    expect(validateCatalogRecord('layouts',{id:'old',name:'Old',placeholders:[{type:'group',placeholders:[{type:'text'}]}]}).valid).toBe(false);
  });
  it('collapses empty body regions without mutating the package template',()=>{
    for(const [id,record] of Object.entries(gallery.layouts)) {
      const before=JSON.stringify(record);
      const geometry=composeSlide({id:'empty',layout:id,title:'Empty'},{layout:record,width:1280,height:720});
      for (const region of geometry.regions ?? []) expect(region.content,`${id}/${region.name}`).toEqual([]);
      expect(geometry.items.every(item=>['title','subtitle','tag'].includes(item.field)),id).toBe(true);
      expect(JSON.stringify(record),id).toBe(before);
    }
  });
});
