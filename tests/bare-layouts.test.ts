import {composeSlide} from '@openpresentation/opf/composition';
import {describe,expect,it} from 'vitest';
import {validate,resolveSlideContext} from '@openpresentation/opf';
import layouts from '@/data/layouts.json';
import {buildOpfSnippet} from '@/lib/opf-snippets';
describe('self-contained layout snippets',()=>{
 it('validates and composes every embedded template without any registered catalog',()=>{
  for(const {id} of layouts.items){
   const doc=JSON.parse(buildOpfSnippet('layouts',id));
   expect(validate(doc).findings.filter(f=>f.severity==='error'),id).toEqual([]);
   const context=resolveSlideContext(doc,0);
   expect(context.diagnostics,id).toEqual([]);
   expect(composeSlide(doc.slides[0],{...context.options,width:1280,height:720}).items.length,id).toBeGreaterThan(0);
   expect(doc.slides[0].design?.contentBox,id).toBeUndefined();
  }
 });
 it('honours deck design over embedded layout defaults',()=>{
  const doc=JSON.parse(buildOpfSnippet('layouts','pillars'));
  doc.catalogs.default.layouts.pillars.design={contentBox:true};
  const compose=(deck:any)=>{const context=resolveSlideContext(deck,0);return composeSlide(deck.slides[0],{...context.options,width:1280,height:720});};
  const inherited=compose(doc);expect(inherited.design.contentBox).toBe(true);expect(inherited.design.sources.contentBox).toBe('layout');
  const override=compose({...doc,design:{...doc.design,contentBox:false}});
  expect(override.design.contentBox).toBe(false);expect(override.design.sources.contentBox).toBe('deck');
 });
});
