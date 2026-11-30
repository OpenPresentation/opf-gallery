import { fixtureSite } from "./fixtures/cf-site.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {currentNativeCheckOwner,ownedCurrentNativeCheck,verifyCurrentNativeRun} from './cf-preview-owned-checks.mjs';
import {previewPrerequisiteState} from './cf-preview-prerequisites.mjs';
import {previewContext,resolvePlan,validateRequest} from './cf-native-preview.mjs';
import {nativeCheckMarker,siteForPR} from './cf-deployment-proof.mjs';
const config=fixtureSite(),site=siteForPR(config,config.bootstrap.pr),head='a'.repeat(40);
const environment=(s=site,job='context',id=777)=>({GITHUB_REPOSITORY:s.repository,GITHUB_SERVER_URL:'https://github.com',GITHUB_REF:'refs/heads/'+s.defaultBranch,GITHUB_WORKFLOW_REF:s.repository+'/.github/workflows/cf-native-preview.yml@refs/heads/'+s.defaultBranch,GITHUB_WORKFLOW_SHA:'c'.repeat(40),GITHUB_RUN_ID:String(id),GITHUB_RUN_ATTEMPT:'1',GITHUB_EVENT_NAME:'pull_request_target',GITHUB_JOB:job});
const run=(s=site,id=777,suite=888)=>({id,run_attempt:1,path:'.github/workflows/cf-native-preview.yml',repository:{full_name:s.repository},head_repository:{full_name:s.repository},event:'pull_request_target',html_url:'https://github.com/'+s.repository+'/actions/runs/'+id,status:'in_progress',conclusion:null,check_suite_id:suite});
const ownCheck=(s=site,h=head,job='context',id=77,runId=777,suite=888)=>({id,name:job,head_sha:h,status:'in_progress',conclusion:null,app:{slug:'github-actions'},check_suite:{id:suite},details_url:'https://github.com/'+s.repository+'/actions/runs/'+runId+'/job/'+id,html_url:'https://github.com/'+s.repository+'/actions/runs/'+runId+'/job/'+id});
const checks=(s=site,h=head)=>({runs:s.previewChecks.map((name,i)=>({id:i+1,name,head_sha:h,status:'completed',conclusion:'success',app:{slug:'github-actions'}})),statuses:[]});
// Minimal ordinary-workflow stand-ins; the synthetic fixture supplies check identities, not API run metadata.
const workflows=(s=site,h=head)=>({workflow_runs:s.previewCI.map((name,i)=>({id:i+100,run_attempt:1,head_sha:h,event:'pull_request',head_repository:{full_name:s.repository},path:'.github/workflows/'+name,status:'completed',conclusion:'success',run_started_at:'2001-01-03T08:25:43Z',updated_at:'2001-01-03T08:40:35Z'}))});
const identity=(s=site,h=head)=>({state:'open',merged:false,draft:false,head:{sha:h,repo:{full_name:s.repository}},base:{ref:s.defaultBranch,repo:{full_name:s.repository}}});
const request=(s=site,h=head)=>({repository:s.repository,ref:'refs/heads/'+s.defaultBranch,pr:s.pr,head:h});
const prerequisite=(c,owner,s=site,h=head,w=workflows(s,h))=>previewPrerequisiteState(s,h,c,w,owner);
const strict=(c,owner,s=site,h=head)=>validateRequest(s,request(s,h),identity(s,h),c,owner);
const refuses=(c,owner)=>{let state;try{state=prerequisite(c,owner).state;}catch{state='refused';}assert.notEqual(state,'ready');assert.throws(()=>strict(c,owner));};
const sample=JSON.parse(fs.readFileSync(new URL('./fixtures/cf-native-own-context.json',import.meta.url)));
const actualConfig={...config,repository:sample.repository,defaultBranch:sample.defaultBranch,previewChecks:['site'],previewCI:['site-ci.yml']},actualSite=siteForPR(actualConfig,sample.pr);

test('retained ready-event context is a sufficient self-blocker; exact current ownership removes only that dependency',async()=>{
 const c={runs:structuredClone(sample.checks),statuses:[]},s=actualSite,h=sample.head;
 assert.equal(c.runs.length,17);assert(sample.contextInterval.started<sample.observedAt&&sample.observedAt<sample.contextInterval.completed);
 assert.deepEqual(prerequisite(c,undefined,s,h),{state:'waiting',reason:'ordinary-check-running'});assert.throws(()=>strict(c,undefined,s,h));
 const env={...environment(s,'context',sample.currentRun),GITHUB_WORKFLOW_SHA:sample.workflowSha};let reads=0;
 const owner=await currentNativeCheckOwner(s,h,c,async p=>{reads++;assert.equal(p,'repos/'+s.repository+'/actions/runs/'+sample.currentRun);return run(s,sample.currentRun,sample.currentSuite);},env);
 assert.equal(reads,1);assert.equal(c.runs.filter(x=>ownedCurrentNativeCheck(s,h,x,owner)).length,1);
 assert.deepEqual(prerequisite(c,owner,s,h),{state:'ready',reason:'ordinary-ci-green'});assert.equal(strict(c,owner,s,h).head,h);
});

for(const job of['context','build','upload'])test(job+' self-check is excluded only inside its verified current native namespace',async()=>{
 const c=checks();c.runs.push(ownCheck(site,head,job));const owner=await currentNativeCheckOwner(site,head,c,async()=>run(),environment(site,job));
 assert.equal(ownedCurrentNativeCheck(site,head,c.runs.at(-1),owner),true);assert.equal(prerequisite(c,owner).state,'ready');assert.equal(strict(c,owner).head,head);
 assert.equal(ownedCurrentNativeCheck(site,head,c.runs.at(-1),structuredClone(owner)),false,'Artifacts cannot serialize an ownership exemption');
});

test('foreign same-name, head, suite, app, canonical URL and check ID remain strict blockers',()=>{
 const owner=verifyCurrentNativeRun(site,head,run(),environment());
 for(const mutate of[c=>{c.check_suite.id=999;},c=>{c.head_sha='b'.repeat(40);},c=>{c.app.slug='foreign';},c=>{c.details_url=c.html_url=c.details_url.replace('/777/','/999/');},c=>{c.details_url=c.html_url=c.details_url.replace(site.repository,'foreign/repo');},c=>{c.details_url+='?query';},c=>{delete c.details_url;},c=>{c.html_url+='?query';},c=>{c.id++;},c=>{delete c.check_suite;},c=>{c.name='site';}]){
  const c=checks(),self=ownCheck();mutate(self);c.runs.push(self);assert.equal(ownedCurrentNativeCheck(site,head,self,owner),false);refuses(c,owner);
 }
 const c=checks();c.runs.push({...ownCheck(),status:'completed',conclusion:'failure'});refuses(c,owner);
});

test('wrong trusted repository/ref/workflow/run/attempt/job/event and incomplete metadata cannot create proof',async()=>{
 for(const mutate of[e=>{e.GITHUB_REF='refs/pull/1/merge';},e=>{e.GITHUB_REPOSITORY='foreign/repo';},e=>{e.GITHUB_SERVER_URL='https://foreign.invalid';},e=>{e.GITHUB_WORKFLOW_REF=e.GITHUB_WORKFLOW_REF.replace('cf-native-preview.yml','foreign.yml');},e=>{e.GITHUB_WORKFLOW_SHA='short';},e=>{e.GITHUB_RUN_ATTEMPT='0';},e=>{e.GITHUB_JOB='ordinary';},e=>{e.GITHUB_EVENT_NAME='pull_request';}]){
  const e=environment();mutate(e);let reads=0;const c=checks();c.runs.push(ownCheck());await assert.rejects(currentNativeCheckOwner(site,head,c,async()=>{reads++;return run();},e));assert.equal(reads,0);
 }
 for(const mutate of[r=>{r.id++;},r=>{r.run_attempt++;},r=>{r.path='.github/workflows/foreign.yml';},r=>{r.repository.full_name='foreign/repo';},r=>{r.head_repository.full_name='foreign/repo';},r=>{r.event='push';},r=>{r.html_url+='?query';},r=>{r.status='completed';},r=>{r.conclusion='failure';},r=>{delete r.check_suite_id;}]){const r=run();mutate(r);assert.throws(()=>verifyCurrentNativeRun(site,head,r,environment()));}
});

test('ordinary checks, workflows, statuses, missing mandatory checks and truncation still block',()=>{
 const owner=verifyCurrentNativeRun(site,head,run(),environment());
 for(const mutate of[c=>{c.runs[0].status='in_progress';},c=>{c.runs[0].conclusion='failure';},c=>{c.runs.shift();},c=>{c.statuses=[{state:'pending'}];},c=>{c.statuses=[{state:'failure'}];},c=>{c.runs=Array(100).fill(c.runs[0]);}]){const c=checks();c.runs.push(ownCheck());mutate(c);refuses(c,owner);}
 const c=checks();c.runs.push(ownCheck());const w=workflows();w.workflow_runs[0].status='in_progress';assert.equal(prerequisite(c,owner,site,head,w).state,'waiting');
 const empty={runs:[ownCheck()],statuses:[]};assert.deepEqual(prerequisite(empty,owner,site,head,{workflow_runs:[]}),{state:'waiting',reason:'ordinary-workflow-registering'});
});

test('only possible self-checks use one metadata read; missing/failed metadata and truncation never retry',async()=>{
 let reads=0;const api=async()=>{reads++;return run();};assert.equal(await currentNativeCheckOwner(site,head,checks(),api,{}),undefined);assert.equal(reads,0);
 const foreign=checks();foreign.runs.push(ownCheck(site,head,'context',77,999));assert.equal(await currentNativeCheckOwner(site,head,foreign,api,environment()),undefined);assert.equal(reads,0);refuses(foreign);
 const c=checks();c.runs.push(ownCheck());await assert.rejects(currentNativeCheckOwner(site,head,c,async()=>{reads++;throw new Error('synthetic metadata outage');},environment()),/metadata outage/);assert.equal(reads,1);
 reads=0;await assert.rejects(currentNativeCheckOwner(site,head,{runs:Array(100).fill(ownCheck()),statuses:[]},api,environment()));assert.equal(reads,0);
});

test('fresh build and upload plan recheck ownership AND ordinary CI each time',async()=>{
 let job='build',red=false,reads=0;const calls=[];const api=async p=>{calls.push(p);if(p.endsWith('/pulls/'+site.pr))return identity();if(p.includes('/check-runs?')){const c=checks();c.runs.push(ownCheck(site,head,job));if(red)c.runs[0].status='in_progress';return{check_runs:c.runs};}if(p.includes('/status?'))return{statuses:[]};if(p.endsWith('/actions/runs/777')){reads++;return run();}throw new Error('Unexpected endpoint');};
 assert.equal((await resolvePlan(site,request(),api,environment(site,job))).head,head);assert.equal(calls.length,4);assert.equal(reads,1);
 job='upload';calls.length=0;assert.equal((await resolvePlan(site,request(),api,environment(site,job))).head,head);assert.equal(calls.length,4);assert.equal(reads,2);
 red=true;calls.length=0;await assert.rejects(resolvePlan(site,request(),api,environment(site,job)),/pending/);assert.equal(calls.length,4);assert.equal(reads,3);
});

test('actual context orchestration shares one proof between prerequisite and strict gates, with a six-GET budget',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cf-own-context-')),eventFile=path.join(dir,'event.json'),previousFetch=globalThis.fetch,oldEnv={...process.env};
 fs.writeFileSync(eventFile,JSON.stringify({action:'ready_for_review',pull_request:{number:sample.pr,head:{sha:sample.head,repo:{full_name:actualSite.repository}}}}));
 const env={...environment(actualSite,'context',sample.currentRun),GITHUB_WORKFLOW_SHA:sample.workflowSha,GITHUB_EVENT_PATH:eventFile,GH_TOKEN:'public-fixture-token'};Object.assign(process.env,env);let gets=0,metadataReads=0,extra=false,own;const patches=[];
 globalThis.fetch=async(input,options={})=>{const url=new URL(input);assert.equal(url.origin,'https://api.github.com');const method=options.method??'GET';if(method==='GET')gets++;let value;
  if(url.pathname.endsWith('/pulls/'+actualSite.pr))value=identity(actualSite,sample.head);
  else if(url.pathname.includes('/commits/')&&url.pathname.endsWith('/check-runs')){const list=structuredClone(sample.checks);if(extra)list.push(ownCheck(actualSite,sample.head,'context',91,999,999));if(own)list.push(own);value={check_runs:list};}
  else if(url.pathname.endsWith('/actions/runs/'+sample.currentRun)){metadataReads++;value=run(actualSite,sample.currentRun,sample.currentSuite);}
  else if(url.pathname.endsWith('/actions/runs'))value=workflows(actualSite,sample.head);
  else if(url.pathname.endsWith('/status'))value={statuses:[]};
  else if(url.pathname.endsWith('/check-runs')&&method==='POST'){own={...JSON.parse(options.body),id:80060,app:{slug:'github-actions'}};value=own;}
  else if(own&&url.pathname.endsWith('/check-runs/'+own.id)&&method==='GET')value=own;
  else if(own&&url.pathname.endsWith('/check-runs/'+own.id)&&method==='PATCH'){const body=JSON.parse(options.body);patches.push(body);own={...own,...body};value=own;}
  else throw new Error('Unexpected endpoint');return{ok:true,headers:{get(){return null;}},async json(){return structuredClone(value);}};
 };
 try{const ready=await previewContext(actualConfig);assert.equal(ready.enabled,true);assert.equal(gets,6);assert.equal(metadataReads,1);assert.equal(own.status,'in_progress');assert.equal(own.external_id,nativeCheckMarker(actualSite,sample.head));extra=true;gets=0;const pending=await previewContext(actualConfig);assert.equal(pending.enabled,false);assert.equal(pending.reason,'ordinary-check-running');assert.equal(gets,6);assert.equal(metadataReads,2);assert.equal(patches.at(-1).status,'queued');}
 finally{globalThis.fetch=previousFetch;for(const k of Object.keys(process.env))if(!(k in oldEnv))delete process.env[k];Object.assign(process.env,oldEnv);fs.rmSync(dir,{recursive:true});}
});