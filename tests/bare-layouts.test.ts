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
   expect(doc.slides[0].design?.surface,id).toBeUndefined();
  }
 });
 it('resolves surface from the slide, layout, and deck in that order',()=>{
  const doc=JSON.parse(buildOpfSnippet('layouts','pillars'));
  const compose=(deck:any)=>{const context=resolveSlideContext(deck,0);return composeSlide(deck.slides[0],{...context.options,width:1280,height:720});};
  doc.design={...doc.design,surface:'none'};
  const inherited=compose(doc);
  expect(inherited.design.surface).toBe('card');
  expect(inherited.design.sources.surface).toBe('layout');
  doc.slides[0].design={surface:'none'};
  const override=compose(doc);
  expect(override.design.surface).toBe('none');
  expect(override.design.sources.surface).toBe('slide');
  delete doc.slides[0].design;
  delete doc.catalogs.default.layouts.pillars.design.surface;
  const deckDefault=compose(doc);
  expect(deckDefault.design.surface).toBe('none');
  expect(deckDefault.design.sources.surface).toBe('deck');
 });
});
