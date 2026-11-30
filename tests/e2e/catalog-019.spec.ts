import fs from 'node:fs';
import {test,expect} from '@playwright/test';
import {gallery} from '@openpresentation/gallery';
import {layoutPreviews} from '@openpresentation/gallery/previews';
import redirects from '../../data/layout-redirects.json';

test('actual Next content negotiation preserves retired web links and removed catalog 404',async({request})=>{
 for(const accept of [undefined,'text/html','application/json','application/json;q=0']){
  const response=await request.get('/layouts/title-slide',{headers:accept?{Accept:accept}:{},maxRedirects:0});
  // Existing negotiation matches the JSON media token even when q=0; this migration does not invent a new policy.
  if(accept?.includes('application/json')) expect(response.status(),accept).toBe(404);
  else {expect(response.status(),accept).toBe(308);expect(response.headers().location).toBe('/layouts/cover');}
 }
 expect((await request.get('/layouts/title-slide.json')).status()).toBe(404);
 const descriptor=await request.get('/registry/layouts/title-slide.json',{maxRedirects:0});
 expect(descriptor.status()).toBe(308);expect(descriptor.headers().location).toBe('/registry/layouts/cover.json');
 expect((await request.get('/registry/layouts/cover.json')).status()).toBe(200);
 const preview=await request.get('/layout-previews/title-slide.svg',{maxRedirects:0});
 expect(preview.status()).toBe(308);expect(preview.headers().location).toBe('/layout-previews/cover.svg');
 const blank=await request.get('/layouts/blank',{maxRedirects:0});expect(blank.headers().location).toBe('/layouts');
 expect((await request.get('/layout-previews/blank.svg',{maxRedirects:0})).status()).toBe(404);
 expect((await request.get('/registry/layouts/blank.json',{maxRedirects:0})).status()).toBe(404);
});

test('all published canonical pages, records and public preview URLs use package bytes',async({request})=>{
 const response=await request.get('/api/layouts.json');expect(response.status()).toBe(200);
 const published=(await response.json()).items as {id:string}[];
 expect(published.map(item=>item.id).sort()).toEqual(Object.keys(gallery.layouts).sort());
 for(const [id,record]of Object.entries(gallery.layouts)){
  expect((await request.get(`/layouts/${id}`,{headers:{Accept:'text/html'}})).status(),id).toBe(200);
  const json=await request.get(`/layouts/${id}`,{headers:{Accept:'application/json'}});
  expect(json.status(),id).toBe(200);const {$schema,id:publishedId,'x-gallery':display,...pure}=await json.json();
  expect(publishedId).toBe(id);expect($schema).toBe('https://openpresentation.org/schema/opf-layout/v2');expect(pure).toEqual(record);
  const svg=await request.get(`/layout-previews/${id}.svg`);expect(svg.status(),id).toBe(200);
  const expected=Buffer.from(`${layoutPreviews[id]}\n`);
  expect(await svg.body(),id).toEqual(expected);
  expect(fs.readFileSync(`public/layout-previews/${id}.svg`),id).toEqual(expected);
 }
 for(const [old,target]of Object.entries(redirects.redirects)){
  expect(Object.hasOwn(gallery.layouts,old),old).toBe(false);
  expect(target===''||Object.hasOwn(gallery.layouts,target),old).toBe(true);
 }
});
