import {describe,expect,it} from 'vitest';
import {composeSlide} from '@openpresentation/opf/composition';
import {resolveSlideContext} from '@openpresentation/opf';
import {gallery} from '@openpresentation/gallery';
import {audienceItems,narrativeItems,contentBlockItems,themeItems} from '@/lib/reference-data';
import {buildContentBlockOpfSnippet} from '@/lib/opf-snippets';
describe('intent layout recommendations',()=>{
 it('all recommendations are distinct canonical package ids',()=>{
  for(const item of [...audienceItems,...narrativeItems,...themeItems] as any[]){
   const ids=item.recommendedLayoutSlugs??item.recommendedLayouts??(item.references?.defaultLayoutSlug?[item.references.defaultLayoutSlug]:[]);
   expect(new Set(ids).size,item.id).toBe(ids.length);
   for(const id of ids)expect(Object.hasOwn(gallery.layouts,id),`${item.id}/${id}`).toBe(true);
  }
 });
 it('uses meaning rather than the historical visual alias for text values, permissioned logos and tables',()=>{
  for(const [slug,id]of [['value-proposition','pillars'],['customer-logo-proof','logos'],['comparison-table','table']]){
   const item=contentBlockItems.find(item=>item.slug===slug)!;
   expect(item.references.layoutSlug,slug).toBe(id);
   const doc=JSON.parse(buildContentBlockOpfSnippet(item));
   expect(doc.slides[0].layout,slug).toBe(id);
   const context=resolveSlideContext(doc,0);
   const geometry=composeSlide(doc.slides[0],{...context.options,width:1280,height:720});
   expect(geometry.diagnostics.filter(f=>f.code==='layout-unplaced'),slug).toEqual([]);
   if(slug==='customer-logo-proof') expect(doc.slides[0].blocks.every((b:any)=>b.image.alt.includes('abstract example mark'))).toBe(true);
   if(slug==='value-proposition') expect(doc.slides[0].blocks).toHaveLength(4);
  }
 });
});
