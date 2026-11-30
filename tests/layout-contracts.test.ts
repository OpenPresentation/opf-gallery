import {composeSlide,layoutEntries} from '@openpresentation/opf/composition';
import { describe, expect, it } from 'vitest';
import {validate, validateCatalogRecord, resolveSlideContext} from '@openpresentation/opf';
import {gallery} from '@openpresentation/gallery';
import layouts from '@/data/layouts.json';
import display from '@/data/catalog-display.json';
import {LAYOUT_DISPLAY_FIELDS} from '@/lib/package-catalog.mjs';
import {buildOpfSnippet} from '@/lib/opf-snippets';

describe('package layout region contracts', () => {
  it('publishes all 38 templates without any v1 fields', () => {
    expect(layouts.items.map(item => item.id).sort()).toEqual(Object.keys(gallery.layouts).sort());
    expect(layouts.items).toHaveLength(38);
    for(const item of layouts.items) {
      // The page cache adds the site's display-only fields to the package record; the record itself must be valid and exact.
      const record=Object.fromEntries(Object.entries(item).filter(([key]) => !(LAYOUT_DISPLAY_FIELDS as readonly string[]).includes(key)));
      expect(validateCatalogRecord('layouts',record).valid,item.id).toBe(true);
      expect(record,item.id).toEqual({$schema:'https://openpresentation.org/schema/opf-layout/v2',id:item.id,...gallery.layouts[item.id]});
      expect(Array.isArray(item.regions),item.id).toBe(true);
      for(const key of ['placeholders','contentType','contentMultiple']) expect(item,item.id).not.toHaveProperty(key);
    }
  });
  it('embeds the package record and binds sample content in every body region', () => {
    for(const item of layouts.items) {
      const doc=JSON.parse(buildOpfSnippet('layouts',item.id));
      expect(validate(doc).findings.filter(f => f.severity === 'error'),item.id).toEqual([]);
      expect(doc.catalogs.default.layouts[item.id],item.id).toEqual(gallery.layouts[item.id]);
      const context=resolveSlideContext(doc,0);
      const geometry=composeSlide(doc.slides[0],{...context.options,width:1280,height:720});
      // Every sample block is drawn. A region may collapse only when core draws its blocks elsewhere (since 0.33 a short
      // supporting note becomes the slide's takeaway band, outside its region).
      const placed=new Set(geometry.items.map(drawn => drawn.path.split('.').slice(0,4).join('.')));
      (doc.slides[0].blocks ?? []).forEach((_block: unknown, index: number) => expect(placed.has(`slides.0.blocks.${index}`),`${item.id}/blocks.${index}`).toBe(true));
      for(const region of geometry.regions ?? []) {
        if(region.collapsed) {
          expect((doc.slides[0].blocks ?? []).some((block: {region?: string}) => block.region === region.name),`${item.id}/${region.name}`).toBe(true);
          continue;
        }
        expect(region.content.length,`${item.id}/${region.name}`).toBeGreaterThan(0);
      }
    }
  });
  it('puts one sample block in each single-block region, so no snippet overflows or leaves a block unplaced', () => {
    for(const item of layouts.items) {
      const doc=JSON.parse(buildOpfSnippet('layouts',item.id));
      expect(validate(doc).findings.filter(f => f.ruleId === 'opf/region-full' || f.ruleId === 'opf/layout-unplaced'),item.id).toEqual([]);
    }
  });
  for (const id of ['two-column', 'three-column'] as const) {
    it(id + ' describes its accepted shape blocks in the gallery metadata', () => {
      const entries = layoutEntries(gallery.layouts[id]);
      expect(entries.some(({region}) => region?.accepts.includes('shape'))).toBe(true);
      const overlay = display.layouts[id];
      expect(overlay.contentTypeTags).toContain('shape');
      expect(overlay.zones).toEqual(entries.flatMap(({name, region}) =>
        region ? [{role: region.role, placeholder: name + ': ' + region.accepts.join(', ')}] : []));
    });
  }

});
