import fs from 'node:fs';
import path from 'node:path';
import {expect, it} from 'vitest';
import {validate} from '@openpresentation/opf/validator';
it('keeps complete OPF article examples valid and rejects legacy content wrappers',()=>{
 for(const name of fs.readdirSync('content/how-to').filter(name=>name.endsWith('.md'))){
  const source=fs.readFileSync(path.join('content/how-to',name),'utf8');
  for(const match of source.matchAll(/(?:```json\s*\n|-d ')(\{[\s\S]*?\})(?:\n```|')/g)){
   let doc;try{doc=JSON.parse(match[1]);}catch{continue;}
   if(doc.$schema==='https://openpresentation.org/schema/opf/v1'){
    const result=validate(doc,{only:['format']});expect(result.valid,`${name}: ${JSON.stringify(result.findings)}`).toBe(true);
   }
   for(const slide of doc.slides??[doc])expect(slide.content, name).toBeUndefined();
  }
 }
});
