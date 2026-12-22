import fs from 'node:fs';
import { apiContext } from "./helpers/astro";
import {describe,expect,it} from 'vitest';
import {validateCatalogRecord} from '@openpresentation/opf';
import {gallery,catalogDisplay,catalogIndexes} from '@openpresentation/gallery';
import {OPF_CATALOG_KINDS,catalogContentSha256,stripExtensions} from '@/lib/opf-catalog.mjs';
import { configHeaders } from "@/cloudflare/site-rules";
import { opfCatalogRewrites } from "@/lib/opf-catalog-routes";
import {GET} from '@/src/pages/api/[dimension]';
describe('package-owned published catalog',()=>{
 it('validates every package record and preserves the index-ordered content hash',()=>{
  for(const config of OPF_CATALOG_KINDS){
   const index=JSON.parse(fs.readFileSync(`public/${config.kind}/index.json`,'utf8'));
   expect(index).toEqual(catalogIndexes[config.catalogKey as keyof typeof catalogIndexes]);
   const owned=(gallery as any)[config.catalogKey] ?? (catalogDisplay as any)[config.catalogKey];
   const records=index.records.map((entry:any)=>{
    const record=JSON.parse(fs.readFileSync(`public/${config.kind}/${entry.file}`,'utf8'));
    expect(validateCatalogRecord(config.catalogKey as any,record).valid,`${config.kind}/${entry.id}`).toBe(true);
    const {$schema,id,...pure}=stripExtensions(record);
    expect(pure,`${config.kind}/${entry.id}`).toEqual(owned[id]);
    return record;
   });
   expect(catalogContentSha256(records),config.kind).toBe(index.contentSha256);
   expect(fs.readdirSync(`public/${config.kind}`).filter(file=>file.endsWith('.json')).length).toBe(records.length+1);
  }
 });
 it('keeps negotiated URLs and CORS headers',async()=>{
  expect(opfCatalogRewrites()).toHaveLength(2);
  const headers=configHeaders;expect(headers.some(route=>route.headers.some(h=>h.key==='Vary'&&h.value==='Accept'))).toBe(true);
  expect(headers.some(route=>route.headers.some(h=>h.key==='Access-Control-Allow-Origin'&&h.value==='*'))).toBe(true);
 });
 it('keeps the API envelope linked to canonical catalog endpoints',async()=>{
  const response=await GET(apiContext('https://opf.gallery/api/layouts.json', { dimension: 'layouts.json' }));
  expect(response.status).toBe(200);expect(response.headers.get('Link')).toContain('/layouts/index.json');
  const body=await response.json();
  expect(body.items).toHaveLength(48);
  expect(body.items.map(({ id }: { id: string }) => id).sort()).toEqual(Object.keys(gallery.layouts).sort());
 });
});
