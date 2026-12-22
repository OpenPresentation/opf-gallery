import {test,expect,type Response} from '@playwright/test';
import {createHash} from 'node:crypto';
import fs from 'node:fs';

// Font-scheme previews name the selected font first and the policy replacement second; the replacement is a bundled,
// self-hosted woff2 file. Chromium on a dev machine may have the selected font installed, so the test drops the
// selected family from the stack to prove the replacement itself loads, from this origin.
const cases=[
  ['aptos','Aptos Display','Intos Display','Aptos','Intos'],
  ['calibri','Calibri','Carlito','Calibri','Carlito'],
  ['georgia','Georgia','Gelasio','Georgia','Gelasio'],
] as const;
const FONT_CDN=/fonts\.(googleapis|gstatic)\.com|typekit|bunny\.net|cdnfonts|jsdelivr|unpkg|cdnjs/;

for(const [slug,heading,headingReplacement,body,bodyReplacement] of cases)test(`${slug} preview stacks name the replacement and load it from this origin`,async({page,baseURL})=>{
  const origin=new URL(baseURL!).origin;
  const requests:string[]=[];
  const fonts:Response[]=[];
  page.on('request',request=>requests.push(request.url()));
  page.on('response',response=>{if(response.request().resourceType()==='font')fonts.push(response)});
  expect((await page.goto(`/font-schemes/${slug}`))?.status()).toBe(200);
  const h2=page.locator('main h2').first();
  const p=page.locator('main section p').filter({hasText:`${body}:`}).first();
  const headingStack=(await h2.evaluate(node=>getComputedStyle(node).fontFamily)).replace(/"/g,'');
  const bodyStack=(await p.evaluate(node=>getComputedStyle(node).fontFamily)).replace(/"/g,'');
  expect(headingStack).toContain(`${heading}, ${headingReplacement}`);
  expect(bodyStack).toContain(`${body}, ${bodyReplacement}`);

  // Drop the selected family so only the bundled replacement can draw the text.
  await h2.evaluate((node,family)=>{(node as HTMLElement).style.fontFamily=`"${family}", sans-serif`},headingReplacement);
  await p.evaluate((node,family)=>{(node as HTMLElement).style.fontFamily=`"${family}", sans-serif`},bodyReplacement);
  await page.evaluate(()=>document.fonts.ready);
  for(const family of new Set([headingReplacement,bodyReplacement])){
    // Fontsource families are woff2; Carlito and Intos are the unmodified TTFs (upstream files, renderer-vendored files).
    const file=new RegExp(`/${family.replace(/ /g,'')}[-.][^/]*\\.(woff2|ttf)$`,'i');
    await expect.poll(()=>fonts.some(response=>file.test(response.url())),family).toBe(true);
    expect(await page.evaluate(name=>[...document.fonts].some(face=>face.family.replace(/"/g,'')===name&&face.status==='loaded'),family),family).toBe(true);
  }
  for(const response of fonts){
    expect(response.url().startsWith(origin),response.url()).toBe(true);
    expect(response.status(),response.url()).toBe(200);
    expect(response.url()).toMatch(/\.(woff2|ttf)$/);
  }
  expect(requests.filter(url=>FONT_CDN.test(url))).toEqual([]);
});

test('the index, an open-family scheme and the composition preview make no font CDN request',async({page,baseURL})=>{
  const requests:string[]=[];
  page.on('request',request=>requests.push(request.url()));
  for(const path of ['/font-schemes','/font-schemes/modern-professional','/layouts/three-column']){
    expect((await page.goto(path))?.status(),path).toBe(200);
    await page.evaluate(()=>document.fonts.ready);
  }
  expect(requests.filter(url=>FONT_CDN.test(url))).toEqual([]);
  expect(requests.some(url=>url.startsWith(new URL(baseURL!).origin)&&url.endsWith('.woff2'))).toBe(true);
});

// FF-41: the editor starts with Roboto Regular in fonts.json (217 KB, it was 12.8 MB) and loads the other eager faces (Roboto's weights, Roboto Mono, the
// Office substitutes) on demand, hash-named and verified, only when a document draws them.
test('editor: the default deck loads Roboto faces only, from a small fonts.json',async({page,baseURL})=>{
  const origin=new URL(baseURL!).origin;
  const served:{url:string;bytes:number}[]=[];
  page.on('response',async response=>{
    const url=response.url();
    if(url.startsWith(origin+'/opf-editor/')&&/(.ttf|fonts.json)$/.test(url))served.push({url,bytes:(await response.body().catch(()=>Buffer.alloc(0))).length});
  });
  await page.goto('/opf-editor/index.html');
  await expect(page.locator('#preview svg')).toBeVisible({timeout:20_000});
  await page.waitForTimeout(1500);
  const startup=served.find(item=>item.url.endsWith('/opf-editor/fonts.json'));
  expect(startup?.bytes??0,'fonts.json carries Roboto Regular only').toBeLessThan(400_000);
  const faces=served.filter(item=>item.url.endsWith('.ttf')).map(item=>item.url.split('/').pop()!.replace(/-[0-9a-f]{12}.ttf$/,''));
  expect(faces.length).toBeGreaterThan(0);
  for(const name of faces)expect(name,`${name} is a Roboto face`).toMatch(/^Roboto(-|$)/);
  expect(served.reduce((sum,item)=>sum+item.bytes,0),'first-load font bytes').toBeLessThan(1_500_000);
});

// FF-41 (renderer 0.11.5): loading is face level, so an Aptos deck fetches Intos Regular and Intos Display Bold only, not the italic faces.
// FF-31/FF-19: the editor fetches the vendored Intos faces and the script fonts lazily, only for the families a document
// uses, from this origin (copied at build time from the pinned renderer and Noto packages), and never from a font CDN.
for(const [name,scheme,title,expected,absent] of [
  ['an Aptos deck loads Intos','aptos','Aptos deck: Intos preview',[/\/opf-editor\/fonts\/intos\/Intos-Regular\.ttf$/,/\/opf-editor\/fonts\/intos\/IntosDisplay-Bold\.ttf$/],[/script-fonts/,/\/opf-editor\/fonts\/intos\/Intos(Display)?-(Italic|BoldItalic)\.ttf$/,/IntosDisplay-Regular\.ttf$/]],
  ['a Raleway deck loads Raleway (FF-43, renderer 0.11.4)','raleway','Raleway deck: own-origin preview',[/\/opf-editor\/fonts\/raleway\/Raleway-Regular\.ttf$/,/\/opf-editor\/fonts\/raleway\/Raleway-Bold\.ttf$/],[/script-fonts/,/\/opf-editor\/fonts\/playfair-display\//,/Raleway-(Italic|BoldItalic)\.ttf$/]],
  ['a Japanese deck loads Noto Sans JP','yu-gothic','日本語のプレゼンテーション',[/\/opf-editor\/script-fonts\/noto-sans-jp\/400Regular\/NotoSansJP_400Regular\.ttf$/],[/\/opf-editor\/fonts\/intos\//]],
] as const)test(`editor: ${name}, same-origin only`,async({page,baseURL})=>{
  const origin=new URL(baseURL!).origin;
  const requests:string[]=[];const lazy:Response[]=[];
  page.on('request',request=>requests.push(request.url()));
  page.on('response',response=>{if(/\/opf-editor\/(fonts|script-fonts)\//.test(response.url()))lazy.push(response)});
  await page.goto('/opf-editor/index.html');
  await expect(page.locator('#preview svg')).toBeVisible({timeout:20_000});
  // The default deck needs neither Intos nor a script font.
  expect(lazy.map(response=>response.url())).toEqual([]);
  await page.getByRole('button',{name:'Source',exact:true}).click();
  await page.locator('#json').fill(JSON.stringify({design:{fontScheme:scheme},slides:[{title,subtitle:'Preview'}]}));
  await expect(page.locator('#json-error')).toBeEmpty();
  await page.getByRole('button',{name:'Apply changes',exact:true}).click();
  for(const pattern of expected)await expect.poll(()=>lazy.some(response=>pattern.test(response.url())),String(pattern)).toBe(true);
  await expect(page.locator('#preview svg')).toContainText(title);
  for(const pattern of absent)expect(lazy.filter(response=>pattern.test(response.url()))).toEqual([]);
  for(const response of lazy){
    expect(response.url().startsWith(origin),response.url()).toBe(true);
    expect(response.status(),response.url()).toBe(200);
    expect(response.url()).toMatch(/\.ttf$/);
  }
  expect(requests.filter(url=>!url.startsWith(origin)&&!/^(data|blob):/.test(url))).toEqual([]);
  expect(requests.filter(url=>FONT_CDN.test(url))).toEqual([]);
});

// FF-41 (editor 0.10.1): the playground loads the fonts a document needs before every render. Before that, applying Japanese text to
// an Aptos deck (the gallery's default scheme) showed "Preview unavailable ... cannot display U+65E5". The gallery hands items to the
// editor through /editor?config=<dimension>:<slug>; this drives that route with an Aptos deck and then applies Japanese text through
// the editor's own source dialog, the way a visitor edits a handed-off deck.
test('editor handoff: an Aptos deck with Japanese text renders, without "Preview unavailable"',async({page,baseURL})=>{
  const origin=new URL(baseURL!).origin;
  const scriptFonts:string[]=[];
  page.on('response',response=>{if(/\/opf-editor\/script-fonts\//.test(response.url())&&response.status()===200)scriptFonts.push(response.url())});
  const pageErrors:string[]=[];page.on('pageerror',error=>pageErrors.push(error.message));
  const requests:string[]=[];page.on('request',request=>requests.push(request.url()));
  await page.goto('/editor?config=font-schemes:aptos');
  const editor=page.frameLocator('iframe[title="OPF visual presentation editor"]');
  const preview=editor.locator('#preview');
  await expect(preview.locator('svg')).toBeVisible({timeout:30_000});
  await expect(preview).not.toContainText('Preview unavailable');
  // The handed-off deck is the Aptos font scheme item.
  await expect(preview).toContainText(/Aptos/i);
  await editor.getByRole('button',{name:'Source',exact:true}).click();
  const source=editor.locator('#json');
  const deck=JSON.parse(await source.inputValue());
  expect(JSON.stringify(deck.design)).toMatch(/aptos/i);
  deck.slides[0].title='日本語のプレゼンテーション';
  deck.slides[0].subtitle='四半期の業績レビュー';
  await source.fill(JSON.stringify(deck));
  await editor.locator('#apply-json').click();
  await expect(preview).toContainText('日本語のプレゼンテーション',{timeout:20_000});
  await expect(preview).not.toContainText('Preview unavailable');
  await expect(editor.locator('#json-error')).toBeEmpty();
  expect(scriptFonts.some(url=>/noto-sans-jp\/.*\.ttf$/.test(url)),'the Japanese script face loads before the render').toBe(true);
  expect(scriptFonts.every(url=>url.startsWith(origin))).toBe(true);
  expect(pageErrors).toEqual([]);
  expect(requests.filter(url=>FONT_CDN.test(url))).toEqual([]);
});

// FF-43 (renderer 0.11.4): Raleway and Playfair Display are bundled as unmodified upstream statics. The gallery serves every
// face the lazy manifest lists (127) from its own origin, byte-identical with the manifest hash, at the path the editor requests.
test('every lazy font face, including Raleway and Playfair Display, is served from this origin with its manifest hash',async({request})=>{
  const manifest=JSON.parse(fs.readFileSync('public/opf-editor/lazy-fonts.json','utf8')) as {renderer:{version:string};packages:{name:string;directory:string;faces:{file:string;sha256:string}[]}[]};
  // The editor bundle's lazy faces come from the renderer the gallery pins (verify:published-editor checks the same pin).
  expect(manifest.renderer.version).toBe(JSON.parse(fs.readFileSync('package.json','utf8')).devDependencies['@openpresentation/opf-render']);
  const faces=manifest.packages.flatMap(pkg=>pkg.faces.map(face=>({...face,directory:pkg.directory})));
  expect(faces).toHaveLength(127);
  for(const family of ['raleway','playfair-display'])expect(manifest.packages.map(pkg=>pkg.name),family).toContain(family);
  for(const face of faces){
    const response=await request.get('/opf-editor/'+face.directory+'/'+face.file);
    expect(response.status(),face.file).toBe(200);
    expect(createHash('sha256').update(await response.body()).digest('hex'),face.file).toBe(face.sha256);
  }
});
