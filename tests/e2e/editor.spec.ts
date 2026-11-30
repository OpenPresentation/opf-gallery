import {test,expect,type Locator,type Page} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import manifest from '../../public/opf-editor/manifest.json';
import type {Presentation} from '@openpresentation/opf';
import scriptNames from '../fixtures/script-name-families.json';
import scriptFonts from '../../public/opf-editor/script-fonts.json';
import {exportPowerPoint} from './export-powerpoint';

// OPF 0.15: a saved deck embeds the records it references (catalogs.default), as the editor does on apply.
const rawDeck = {
  name:'Registry editor workflow',
  design:{theme:'classic',fontScheme:'roboto'},
  slides:[{id:'review',title:'A measured decision',composition:{mode:'row',weights:[2,1]},blocks:[
    {text:'Keep the evidence editable.'},
    {table:{columns:['Decision','Owner'],rows:[[{value:'Shared ownership',colSpan:2,style:{fill:'#E9E3FF',align:'center',padding:{top:6,right:6,bottom:6,left:6}}},null],['Review','Team']]}}
  ]}],
};
// Editor 0.10.2: a click on text puts the caret where you click (a double-click also selects the word). Keyboard entry (focus + Enter)
// is the gesture that selects all text, so tests that expect select-all or a caret at the end enter that way.
async function enter(target:Locator) {
  await target.focus();
  await target.page().keyboard.press('Enter');
}
// At phone width the editor (0.11) puts the document's header buttons behind a "More" button and the Edit/Design/Find
// tabs in a bottom bar of buttons.
async function clickHeader(page:Page,name:string) {
  const button=page.getByRole('button',{name,exact:true});
  if(!await button.isVisible())await page.getByRole('button',{name:'More',exact:true}).click();
  await button.click();
}
const openSource=(page:Page)=>clickHeader(page,'Source');

test('Yu Gothic commissioned own-host fixture draws all Japanese corpus samples in pinned real FontFaces',async({page},testInfo)=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  const responses:Promise<{file:string;sha256:string;status:number}>[]=[];
  page.on('response',response=>{
    const match=/\/opf-editor\/script-fonts\/noto-sans-jp\/(.+\.ttf)$/.exec(new URL(response.url()).pathname);
    if(match)responses.push(response.body().then(bytes=>({file:match[1],sha256:createHash('sha256').update(bytes).digest('hex'),status:response.status()})));
  });
  await page.goto('/editor');
  const editor=page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(editor.locator('#preview svg')).toBeVisible({timeout:30_000});
  const samples=scriptNames.families['Yu Gothic'].scripts[0].samples;
  expect(samples).toHaveLength(7);
  const observed=[];
  for(const sample of samples){
    const deck={name:`Yu Gothic ${sample.id}`,language:'ja',design:{fontScheme:{major:'Yu Gothic',minor:'Yu Gothic',eastAsian:{major:'Yu Gothic',minor:'Yu Gothic'},complexScript:{major:'Yu Gothic',minor:'Yu Gothic'}}},slides:[{id:'yu',title:sample.text,text:[{text:sample.text},{text:sample.text,bold:true}]}]};
    await editor.getByRole('button',{name:'Source',exact:true}).click();
    await editor.locator('#json').fill(JSON.stringify(deck));
    await expect(editor.locator('#json-error')).toBeEmpty();
    await editor.getByRole('button',{name:'Apply changes',exact:true}).click();
    await expect(editor.locator('#preview svg')).toBeVisible({timeout:60_000});
    // Since OPF 0.32.0 a long sample with no spaces can wrap across lines: compare the drawn text without line breaks.
    await expect.poll(async()=>(await editor.locator('#preview').innerText()).replace(/\s/g,'')).toContain(sample.text.replace(/\s/g,''));
    const result=await page.locator('iframe[title="OPF visual presentation editor"]').evaluate(element=>{
      const doc=(element as HTMLIFrameElement).contentDocument!;
      const runs=[...doc.querySelectorAll('#preview svg text, #preview svg tspan')].filter(node=>!node.querySelector('tspan')&&node.textContent?.trim()).map(node=>{
        const owner=node.closest('text')!,attr=(name:string)=>node.getAttribute(name)??owner.getAttribute(name);
        return {text:(node.textContent??'').replace(/[⁦-⁩‎‏‪-‮]/g,''),path:node.closest('[data-opf-path]')?.getAttribute('data-opf-path'),family:(attr('font-family')??'').split(',')[0].trim().replace(/^["']|["']$/g,''),weight:Number(attr('font-weight')??400),advance:Number(attr('textLength'))};
      });
      const faces=[...doc.fonts].filter(face=>face.status==='loaded').map(face=>({family:face.family.replace(/^["']|["']$/g,''),weight:Number(face.weight)}));
      return {runs,faces};
    });
    expect(result.runs.length,`${sample.id}: the original deck actually draws`).toBeGreaterThanOrEqual(3);
    expect(result.runs.every(run=>run.family==='Noto Sans JP'&&Number.isFinite(run.advance)&&run.advance>0),`${sample.id}: pinned Japanese runs, no generic substitute`).toBe(true);
    expect(result.runs.map(run=>run.text).join('').replace(/\s/g,'').includes(sample.text.replace(/\s/g,'')),`${sample.id}: complete original corpus sample, allowing wrapped lines`).toBe(true);
    for(const weight of [400,700]){
      expect(result.runs.some(run=>run.weight===weight),`${sample.id}: regular/bold draws`).toBe(true);
      const byPath=new Map<string|null|undefined,string>();
      for(const run of result.runs.filter(run=>run.weight===weight)){
        expect(run.path,`${sample.id}: every run has a traced source path`).toEqual(expect.stringMatching(/\S/));
        byPath.set(run.path,(byPath.get(run.path)??'')+run.text);
      }
      expect([...byPath.values()].some(text=>text.replace(/\s/g,'')===sample.text.replace(/\s/g,'')),`${sample.id}: complete ${weight} sample in one source path, allowing wrapped lines`).toBe(true);
      expect(result.faces.some(face=>face.family==='Noto Sans JP'&&face.weight===weight),`${sample.id}: real loaded FontFace`).toBe(true);
    }
    observed.push({id:sample.id,...result});
  }
  const fetched=await Promise.all(responses),pack=scriptFonts.packages.find(pkg=>pkg.name==='@expo-google-fonts/noto-sans-jp')!;
  expect(fetched).toHaveLength(2);
  for(const face of pack.faces)expect(fetched.find(item=>item.file===face.file)).toEqual({file:face.file,sha256:face.sha256,status:200});
  expect(errors).toEqual([]);
  await writeFile(testInfo.outputPath('yu-gothic.json'),`${JSON.stringify({family:'Yu Gothic',route:'Noto Sans JP',samples:observed,files:fetched,nativeVisualAccepted:false},null,2)}\n`);
  await editor.locator('#preview').screenshot({path:testInfo.outputPath('yu-gothic.png')});
});
async function closeSheet(page:Page) {
  const done=page.getByRole('button',{name:'Done',exact:true});
  if(await done.isVisible())await done.click();
}
async function openDesign(page:Page) {
  const tab=page.getByRole('tab',{name:'Design',exact:true});
  if(await tab.isVisible())await tab.click();
  // 0.30 also has the toolbar's Design quick menu (a button of the same name), so the phone's bottom bar is addressed by its landmark.
  else await page.getByRole('navigation',{name:'Editing tools'}).getByRole('button',{name:'Design',exact:true}).click();
}
async function source(page:Page) {
  await openSource(page);
  const value=JSON.parse(await page.getByRole('textbox',{name:'Presentation JSON',exact:true}).inputValue());
  await page.getByRole('button',{name:'Close source editor'}).click();
  return value;
}

for(const dimensions of [{width:1280,height:720},{width:540,height:960}]) test(`shared code source, selection, pagination and export/reimport remain editable offline at ${dimensions.width}x${dimensions.height}`,async({page})=>{
  await page.setViewportSize(dimensions);
  const original={design:{fontScheme:'roboto',dimensions:{widthInches:dimensions.width/96,heightInches:dimensions.height/96}},slides:[{code:{source:'\tconst value = "two  spaces";  \r\n\r\nreturn value;\r\n',filename:'src/Example.ts',language:'TypeScript'}}]};
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/opf-editor/index.html');await expect(page.locator('#preview svg')).toBeVisible({timeout:20_000});
  await expect(page.locator('.opf-export-trigger')).toBeAttached();await page.context().setOffline(true);
  await openSource(page);await page.locator('#json').fill(JSON.stringify(original));
  await expect(page.locator('#json-error')).toBeEmpty();await expect(page.locator('#source-preview')).toContainText('src/Example.ts');
  await page.getByRole('button',{name:'Apply changes',exact:true}).click();
  const target=page.locator('#preview [data-canvas-target][data-opf-path="slides.0.code.source"]');
  await enter(target);const input=page.getByRole('textbox',{name:'Edit source inline',exact:true});
  const selection=await input.evaluate(node=>({color:getComputedStyle(node).color,selection:getComputedStyle(node,'::selection').color,start:(node as HTMLTextAreaElement).selectionStart,end:(node as HTMLTextAreaElement).selectionEnd,length:(node as HTMLTextAreaElement).value.length}));
  expect(selection.selection).toBe(selection.color);expect(selection.color).not.toBe('rgba(0, 0, 0, 0)');expect(selection.end-selection.start).toBe(selection.length);
  await input.press('Control+Enter');expect(await source(page)).toEqual(original);
  const edited=structuredClone(original);edited.slides[0].code.source=original.slides[0].code.source.replace('const value','const renamed');
  await enter(target);await input.fill(edited.slides[0].code.source);await input.press('Control+Enter');expect(await source(page)).toEqual(edited);
  await page.getByRole('button',{name:'Undo',exact:true}).click();expect(await source(page)).toEqual(original);
  await page.getByRole('button',{name:'Redo',exact:true}).click();
  await enter(target);await input.press('ArrowRight');await input.press('Tab');expect(await input.inputValue()).toMatch(/\t$/);await input.press('Escape');expect(await source(page)).toEqual(edited);
  await openDesign(page);await page.locator('#paginate').click();await closeSheet(page);
  const paginated=await source(page);expect(paginated.slides).toHaveLength(1);expect(paginated.slides[0].composition.minFontSizePx).toBe(24);expect(paginated.slides[0].code).toEqual(edited.slides[0].code);
  await page.getByRole('button',{name:'Undo',exact:true}).click();expect(await source(page)).toEqual(edited);
  await page.getByRole('button',{name:'Redo',exact:true}).click();
  const download=await exportPowerPoint(page);expect(await download.failure()).toBeNull();const bytes=await readFile((await download.path())!);
  const {fromPptx}=await import('@openpresentation/opf-pptx');const imported=await fromPptx(bytes);const {validate}=await import('@openpresentation/opf');expect(validate(imported, { only: ["format"] }).valid).toBe(true);
  // opf-pptx 0.11.7 re-imports a plain export in authored form (slide.code); earlier releases returned slide.blocks[0].code.
  const importedSlide=(imported as unknown as Presentation).slides[0] as unknown as {code?:unknown;blocks?:{type?:string;code?:unknown}[]};expect(importedSlide.code??importedSlide.blocks?.find(block=>block.type==='code')?.code).toEqual(edited.slides[0].code);
  await clickHeader(page,'Import');await page.getByRole('tab',{name:'File',exact:true}).click();
  await page.locator('#opf-file').setInputFiles({name:'code.pptx',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',buffer:bytes});await page.getByLabel('Import as',{exact:true}).selectOption('replace');
  await expect(page.locator('#import-apply')).toBeEnabled();await expect(page.locator('#import-error')).toBeEmpty();await page.locator('#import-apply').click();expect(await source(page)).toEqual(imported);
  await page.getByRole('button',{name:'Undo',exact:true}).click();expect(await source(page)).toEqual(paginated);expect(errors).toEqual([]);
});
test('deployed editor bundle matches the published package manifest',async({request})=>{
  const response=await request.get('/opf-editor/manifest.json');
  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual(manifest);
  for(const [file,hash] of Object.entries(manifest.files)) {
    const resource=await request.get('/opf-editor/'+file);
    expect(resource.ok(),file).toBe(true);
    expect(createHash('sha256').update(await resource.body()).digest('hex'),file).toBe(hash);
  }
});
test('author, preview, edit and undo, export OPF and editable PowerPoint, then reimport offline',async({page})=>{
  const {validate,embed}=await import('@openpresentation/opf');
  const {gallery:defaultCatalog}=await import('@openpresentation/gallery');
  const deck=embed(rawDeck,{catalogs:[defaultCatalog]}).document as unknown as typeof rawDeck;
  const validation=validate(deck,{only:['format']});
  expect(validation.findings.filter(finding=>finding.severity==='error')).toEqual([]);
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/opf-editor/index.html');
  // Initial rendering loads and measures the complete offline font pack.
  await expect(page.locator('#preview svg')).toBeVisible({timeout:20_000});
  await expect(page.locator('.opf-export-trigger')).toBeAttached();
  await page.context().setOffline(true);
  await page.getByRole('button',{name:'Source',exact:true}).click();
  await page.getByRole('textbox',{name:'Presentation JSON',exact:true}).fill(JSON.stringify(deck));
  await expect(page.locator('#json-error')).toBeEmpty();
  await expect(page.locator('#source-preview svg')).toBeVisible();
  await expect(page.locator('#source-preview')).toContainText('A measured decision');
  await expect(page.locator('#json-error')).toBeEmpty();
  await page.getByRole('button',{name:'Apply changes',exact:true}).click();
  await expect(page.locator('#slide-count')).toHaveText('1');
  await expect(page.locator('#preview')).toContainText('Shared ownership');
  expect(await source(page)).toEqual(deck);
  const title=page.locator('#preview [data-canvas-target][data-opf-path="slides.0.title"]');
  await title.dblclick();
  const input=page.getByRole('textbox',{name:'Edit title inline',exact:true});
  await input.fill('Reviewed in the browser');
  await input.press('Control+Enter');
  await expect(page.locator('#preview')).toContainText('Reviewed in the browser');
  const edited=await source(page);
  expect(edited.slides[0].title).toBe('Reviewed in the browser');
  expect(edited.slides[0].blocks).toEqual(deck.slides[0].blocks);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  expect(await source(page)).toEqual(deck);
  await page.getByRole('button',{name:'Redo',exact:true}).click();
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'Save OPF',exact:true}).click();
  const download=await pending;expect(await download.failure()).toBeNull();
  const file=await download.path();expect(file).not.toBeNull();
  expect(JSON.parse(await readFile(file!,'utf8'))).toEqual(edited);
  await page.getByRole('button',{name:'Import',exact:true}).click();
  await page.getByRole('tab',{name:'File',exact:true}).click();
  await page.locator('#opf-file').setInputFiles(file!);
  await page.getByLabel('Import as',{exact:true}).selectOption('replace');
  await expect(page.locator('#import-preview svg')).toBeVisible();
  await expect(page.locator('#import-error')).toBeEmpty();
  await page.locator('#import-apply').click();
  expect(await source(page)).toEqual(edited);
  const pptxDownload=await exportPowerPoint(page);
  expect(await pptxDownload.failure()).toBeNull();
  expect(pptxDownload.suggestedFilename()).toBe('Registry-editor-workflow.pptx');
  const bytes=await readFile((await pptxDownload.path())!);
  const {fromPptx}=await import('@openpresentation/opf-pptx');
  const {createRequire}=await import('node:module');
  const require=createRequire(`${process.cwd()}/package.json`);
  // opf-pptx 0.13 depends on @node-projects/jszip (same API) instead of jszip.
  const pptxRequire=createRequire(require.resolve('@openpresentation/opf-pptx'));
  const JSZip=(()=>{try{return pptxRequire('@node-projects/jszip').default}catch{return pptxRequire('jszip')}})();
  const archive=await JSZip.loadAsync(bytes);
  const {XMLParser}=pptxRequire('fast-xml-parser');
  const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:''});
  const masters=Object.keys(archive.files).filter(path=>/^ppt\/slideMasters\/slideMaster\d+\.xml$/.test(path));
  expect(masters.length).toBeGreaterThan(0);
  for(const path of masters)expect(parser.parse(await archive.file(path).async('string'))['p:sldMaster']['p:cSld'].name).toBe('pptx.gallery');
  expect(parser.parse(await archive.file('ppt/theme/theme1.xml').async('string'))['a:theme'].name).toBe(defaultCatalog.themes.classic.name);
  expect(await archive.file('docProps/core.xml').async('string')).toContain(deck.name);
  await writeFile(test.info().outputPath('registry-editor-0201.pptx'),bytes);
  const slideXml=await archive.file('ppt/slides/slide1.xml').async('string');
  expect(slideXml).toContain('Reviewed in the browser');
  expect(slideXml).toContain('<a:tbl>');
  expect(slideXml).toContain('gridSpan="2"');
  const converted=await fromPptx(bytes);
  expect(validate(converted, { only: ["format"] }).findings.filter((finding) => finding.severity === "error")).toEqual([]);
  expect(await source(page)).toEqual(edited);
  await page.getByRole('button',{name:'Import',exact:true}).click();
  await page.getByRole('tab',{name:'File',exact:true}).click();
  await page.locator('#opf-file').setInputFiles({name:pptxDownload.suggestedFilename(),mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',buffer:bytes});
  await page.getByLabel('Import as',{exact:true}).selectOption('replace');
  await expect(page.locator('#import-apply')).toBeEnabled();
  await expect(page.locator('#import-conversion')).toBeVisible();
  await expect(page.locator('#import-preview')).toContainText('Reviewed in the browser');
  await expect(page.locator('#import-error')).toBeEmpty();
  await page.locator('#import-apply').click();
  expect(await source(page)).toEqual(converted);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  expect(await source(page)).toEqual(edited);
  await page.getByRole('button',{name:'Redo',exact:true}).click();
  expect(await source(page)).toEqual(converted);
  expect(errors).toEqual([]);
});

test('shared quote editing and readable one-page pagination survive export, reimport and undo offline',async({page})=>{
  const quote={design:{fontScheme:'roboto'},slides:[{title:'Shared quote layout',quote:{text:'Original evidence',attribution:'Reviewer',source:'Recorded interview'}}]};
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/opf-editor/index.html');
  // Keep this startup budget separate from the default editing assertions.
  await expect(page.locator('#preview svg')).toBeVisible({timeout:20_000});
  await expect(page.locator('.opf-export-trigger')).toBeAttached();
  await page.context().setOffline(true);
  await page.getByRole('button',{name:'Source',exact:true}).click();
  await page.locator('#json').fill(JSON.stringify(quote));
  await expect(page.locator('#source-preview')).toContainText('Shared quote layout');
  await expect(page.locator('#json-error')).toBeEmpty();
  await page.getByRole('button',{name:'Apply changes',exact:true}).click();
  await page.locator('#preview [data-canvas-target][data-opf-path="slides.0.quote.text"]').dblclick();
  const input=page.getByRole('textbox',{name:'Edit text inline',exact:true});
  await expect(input).toHaveValue('Original evidence');
  await input.fill('Reviewed evidence');await input.press('Control+Enter');
  const edited=await source(page);expect(edited.slides[0].quote.text).toBe('Reviewed evidence');
  await page.getByRole('button',{name:'Undo',exact:true}).click();expect(await source(page)).toEqual(quote);
  await page.getByRole('button',{name:'Redo',exact:true}).click();
  await page.getByRole('tab',{name:'Design',exact:true}).click();await page.locator('#paginate').click();
  const paginated=await source(page);expect(paginated.slides).toHaveLength(1);expect(paginated.slides[0].composition.minFontSizePx).toBe(24);
  await expect(page.locator('#preview g[data-opf-path="slides.0.quote"] > text')).toHaveAttribute('font-size','24');
  await page.locator('#paginate').click();
  await page.getByRole('button',{name:'Undo',exact:true}).click();expect(await source(page)).toEqual(edited);
  await page.getByRole('button',{name:'Redo',exact:true}).click();expect(await source(page)).toEqual(paginated);
  const download=await exportPowerPoint(page);expect(await download.failure()).toBeNull();const bytes=await readFile((await download.path())!);
  const {fromPptx}=await import('@openpresentation/opf-pptx');const {validate}=await import('@openpresentation/opf');
  const imported=await fromPptx(bytes);expect(validate(imported, { only: ["format"] }).valid).toBe(true);
  const validated=imported as unknown as Presentation;
  // opf-pptx 0.10+ imports styled runs (family, size, colour) as rich text; the text itself must be preserved.
  const plain=(text:unknown):string=>Array.isArray(text)?text.map(run=>typeof run==='string'?run:(run as {text:string}).text).join(''):String(text);
  const slide=validated.slides[0] as unknown as {quote?:{text:unknown;attribution?:string;source?:string};blocks?:{type?:string;text?:unknown;quote?:{text:unknown;attribution?:string;source?:string}}[]};
  // opf-pptx 0.11.7 re-imports the authored root form (slide.quote); 0.11.4 to 0.11.6 returned one quote block, and earlier releases two text blocks.
  const quotePayload=slide.quote??slide.blocks?.find(block=>block.type==='quote')?.quote;
  if (quotePayload) {
    expect([plain(quotePayload.text),quotePayload.attribution,quotePayload.source]).toEqual(['Reviewed evidence','Reviewer','Recorded interview']);
  } else {
    expect(slide.blocks!.map(block=>plain(block.text))).toEqual(['"Reviewed evidence"','Reviewer - Recorded interview']);
  }
  await page.getByRole('button',{name:'Import',exact:true}).click();await page.getByRole('tab',{name:'File',exact:true}).click();
  await page.locator('#opf-file').setInputFiles({name:'quote.pptx',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',buffer:bytes});
  await page.getByLabel('Import as',{exact:true}).selectOption('replace');
  await expect(page.locator('#import-apply')).toBeEnabled();await expect(page.locator('#import-error')).toBeEmpty();
  await page.locator('#import-apply').click();expect(await source(page)).toEqual(imported);
  await page.getByRole('button',{name:'Undo',exact:true}).click();expect(await source(page)).toEqual(paginated);
  expect(errors).toEqual([]);
});

// Editor 0.10.2 (opf-editor#48): one click in text enters editing with a collapsed caret at the clicked character, in the real
// /editor page (the editor runs in an iframe). Keyboard entry still selects all.
test('editor: one click in a title puts a collapsed caret at the clicked character',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/editor');
  const editor=page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(editor.locator('#preview svg')).toBeVisible({timeout:30_000});
  const title='Quarterly review of everything';
  await editor.getByRole('button',{name:'Source',exact:true}).click();
  await editor.locator('#json').fill(JSON.stringify({design:{theme:'classic',fontScheme:'roboto'},slides:[{title,subtitle:'A short subtitle'}]}));
  await expect(editor.locator('#json-error')).toBeEmpty();
  await editor.locator('#apply-json').click();
  const target=editor.locator('#preview [data-canvas-target][data-opf-path="slides.0.title"]');
  await expect(target).toBeVisible({timeout:20_000});
  await expect(editor.locator('#source-dialog')).not.toBeVisible();
  await expect(target).toHaveText(title);
  // Finish the setup write: its beforeFlush hook commits whichever canvas draft is active.
  await expect(editor.locator('#autosave-status')).toHaveAttribute('data-state','saved');
  const input=editor.getByRole('textbox',{name:'Edit title inline',exact:true});
  // The fourth character of 'review' ('i'); click its left and right halves, positioned relative to the target box.
  const character=title.indexOf('review')+3;
  for(const [side,expected] of [['left',character],['right',character+1]] as const) {
    const position=await target.evaluate((node,{character,side})=>{
      const text=[...node.querySelectorAll('text')].find(item=>item.firstChild?.nodeType===3)!;
      const range=document.createRange();range.setStart(text.firstChild!,character);range.setEnd(text.firstChild!,character+1);
      const glyph=range.getBoundingClientRect(),box=node.getBoundingClientRect();
      return {x:glyph.left+glyph.width*(side==='left'?.25:.75)-box.left,y:glyph.top+glyph.height/2-box.top};
    },{character,side});
    await target.click({position});
    await expect(input).toBeFocused();
    const selection=await input.evaluate(node=>({start:(node as HTMLTextAreaElement).selectionStart,end:(node as HTMLTextAreaElement).selectionEnd,length:(node as HTMLTextAreaElement).value.length}));
    expect(selection,`one click on the ${side} half puts a collapsed caret at the character, not a select-all`).toEqual({start:expected,end:expected,length:title.length});
    await page.keyboard.press('Escape');
    await expect(input).toHaveCount(0);
  }
  // Typing lands at the caret, and keyboard entry still selects everything.
  const glyph=await target.evaluate((node,character)=>{
    const text=[...node.querySelectorAll('text')].find(item=>item.firstChild?.nodeType===3)!;
    const range=document.createRange();range.setStart(text.firstChild!,character);range.setEnd(text.firstChild!,character+1);
    const rect=range.getBoundingClientRect(),box=node.getBoundingClientRect();
    return {x:rect.left+rect.width*.25-box.left,y:rect.top+rect.height/2-box.top};
  },character);
  await target.click({position:glyph});
  // As above, observe the real iframe editing boundary before sending page-level keys.
  await expect(input).toBeFocused();
  expect(await input.evaluate(node=>[(node as HTMLTextAreaElement).selectionStart,(node as HTMLTextAreaElement).selectionEnd])).toEqual([character,character]);
  await page.keyboard.type('X');
  await expect(input).toHaveValue(title.slice(0,character)+'X'+title.slice(character));
  await page.keyboard.press('Escape');
  await expect(input).toHaveCount(0);
  await enter(target);
  await expect(input).toBeFocused();
  expect(await input.evaluate(node=>[(node as HTMLTextAreaElement).selectionStart,(node as HTMLTextAreaElement).selectionEnd])).toEqual([0,title.length]);
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

// RR-18: the editor page at phone width must not scroll sideways, and a deck handed over as #opf=<gzip base64url JSON> opens in it.
test('editor page reflows at 375px without horizontal scroll',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/editor');
  const frame=page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(frame.locator('#preview svg')).toBeVisible({timeout:20_000});
  const widths=await page.evaluate(()=>{const doc=document.querySelector('iframe')!.contentDocument!.documentElement;return {outer:document.documentElement.scrollWidth,outerClient:document.documentElement.clientWidth,inner:doc.scrollWidth,innerClient:doc.clientWidth};});
  expect(widths.outer).toBeLessThanOrEqual(widths.outerClient);
  expect(widths.inner).toBeLessThanOrEqual(widths.innerClient);
});

test('editor opens a deck handed over in the #opf= fragment',async({page})=>{
  const handoff={name:'Fragment hand-off',slides:[{title:'Opened from a link',text:'Decoded in the browser.'},{title:'Second slide',text:'Two slides arrived.'}]};
  await page.goto('/editor#opf='+gzipSync(Buffer.from(JSON.stringify(handoff))).toString('base64url'));
  const frame=page.frameLocator('iframe[title="OPF visual presentation editor"]');
  await expect(frame.locator('#document-name')).toHaveValue('Fragment hand-off',{timeout:30_000});
  await expect(frame.locator('#page-position')).toContainText('of 2');
});

test('60-slide Source Apply keeps ordered hidden thumbnails and editable PowerPoint download',async({page})=>{
  test.setTimeout(120_000);
  const {embed,validate}=await import('@openpresentation/opf');
  const {gallery}=await import('@openpresentation/gallery');
  const raw={name:'Sixty slide adoption',design:{theme:'classic',fontScheme:'roboto'},slides:Array.from({length:60},(_,index)=>({id:`s${index}`,title:`Slide ${index+1}`,text:'A paragraph measured with the selected font. '.repeat(6),...(index===2?{hidden:true}:{})}))};
  const deck=embed(raw,{catalogs:[gallery]}).document;
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/opf-editor/index.html');await expect(page.locator('#preview svg')).toBeVisible({timeout:30_000});
  const prior=await source(page);
  await openSource(page);await page.getByRole('textbox',{name:'Presentation JSON',exact:true}).fill(JSON.stringify(deck));
  await expect(page.locator('#json-error')).toBeEmpty();await expect(page.getByRole('button',{name:'Apply changes',exact:true})).toBeEnabled();
  const started=Date.now();await page.getByRole('button',{name:'Apply changes',exact:true}).click();
  const cards=page.locator('#slide-list .slide-card');await expect(cards).toHaveCount(60,{timeout:60_000});
  await expect(page.locator('#slide-list .thumbnail svg')).toHaveCount(60);
  expect(await cards.locator('.thumbnail-title').allTextContents()).toEqual(raw.slides.map(slide=>slide.title));
  expect(await cards.nth(2).getAttribute('data-hidden')).toBe('true');expect(await source(page)).toEqual(deck);
  const appliedMs=Date.now()-started;
  const download=await exportPowerPoint(page);expect(await download.failure()).toBeNull();
  const bytes=await readFile((await download.path())!);await writeFile(test.info().outputPath('sixty-slide-0201.pptx'),bytes);
  const {fromPptx}=await import('@openpresentation/opf-pptx');const imported=await fromPptx(bytes);
  expect(validate(imported,{only:['format']}).valid).toBe(true);const presentation=imported as unknown as Presentation;expect(presentation.slides.map(slide=>slide.title)).toEqual(raw.slides.map(slide=>slide.title));expect(presentation.slides[2].hidden).toBe(true);
  await page.getByRole('button',{name:'Undo',exact:true}).click();expect(await source(page)).toEqual(prior);
  await page.getByRole('button',{name:'Redo',exact:true}).click();expect(await source(page)).toEqual(deck);await expect(page.locator('#slide-list .thumbnail svg')).toHaveCount(60);
  expect(errors).toEqual([]);await writeFile(test.info().outputPath('sixty-slide-adoption.json'),JSON.stringify({packages:manifest.packages,example:manifest.editorExamples.commit,slides:60,hiddenIndex:2,appliedMs,downloadBytes:bytes.length,errors},null,2));
});
