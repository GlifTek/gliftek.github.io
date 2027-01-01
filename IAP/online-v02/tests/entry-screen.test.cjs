const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'../scripts/dojo.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
function setup(){
 const elements=new Map(),timers=[],calls=[];
 const $=id=>{
  if(!elements.has(id))elements.set(id,{hidden:id==='entry-screen',disabled:id==='enter-dojo',style:{},classList:{add:c=>calls.push('class:'+c)},focus:()=>calls.push('focus:'+id),addEventListener:(name,cb)=>{elements.get(id)[name]=cb}});
  return elements.get(id)
 };
 const body={dataset:{entered:'false'}},roots=[{visible:true},{visible:true},{visible:true}];
 const ctx={$,
  document:{body},worldRoot:roots[0],graftRoot:roots[1],contactShadow:roots[2],
  controls:{target:{set(){}},update:()=>calls.push('camera')},camera:{position:{set(){}}},
  setTimeout:fn=>timers.push(fn),audioUnlock:()=>calls.push('audio'),showSelection:()=>calls.push('selection'),
 };
 const code=script.slice(script.indexOf('function presentDojoEntrance(){'),script.indexOf('function showSelection(){'));
 const api=vm.runInNewContext('let ready=false,entered=false;\n'+code+'\n;({presentDojoEntrance,enterDojo,setReady:()=>ready=true,getEntered:()=>entered})',ctx);
 return {$,timers,calls,body,roots,api};
}
test('the landing button remains unavailable until the complete loader transition',()=>{
 const {$,timers,calls,roots,api}=setup();
 assert($('entry-screen').hidden);assert($('enter-dojo').disabled);
 api.enterDojo();assert(!api.getEntered());api.presentDojoEntrance();assert($('entry-screen').hidden);
 api.setReady();api.presentDojoEntrance();
 assert(!$('entry-screen').hidden);assert(roots.every(r=>!r.visible));assert.equal($('load-fill').style.width,'100%');
 api.enterDojo();assert(!api.getEntered());assert(!calls.includes('audio'));
 timers.shift()();assert(calls.includes('class:done'));assert($('enter-dojo').disabled);
 timers.shift()();assert($('loading').hidden);assert(!$('enter-dojo').disabled);assert(calls.includes('focus:enter-dojo'));
});
test('the Enter Dojo gesture unlocks sound and selection exactly once',()=>{
 const {$,timers,calls,body,api}=setup();api.setReady();api.presentDojoEntrance();while(timers.length)timers.shift()();
 $('enter-dojo').click();$('enter-dojo').click();
 assert(api.getEntered());assert.equal(body.dataset.entered,'true');assert($('entry-screen').hidden);
 assert.equal(calls.filter(x=>x==='audio').length,1);assert.equal(calls.filter(x=>x==='selection').length,1);
 assert(calls.includes('focus:choose-iap'));
});
test('clean IAP index contains the gate and canonical public address',()=>{
 assert.match(html,/<link rel="canonical" href="https:\/\/gliftek\.com\/IAP\/">/);
 assert.match(html,/<section id="entry-screen"[^>]*hidden>/);
 assert.match(html,/<button id="enter-dojo" type="button" disabled>Enter Dojo<\/button>/);
 assert.match(html,/<section id="chooser"[^>]*hidden>/);
 assert.match(script,/function chooseFighter\(id\)\{\s*if\(!ready\|\|!entered/);
 assert.match(script,/function netPresent\(\)\{\s*if\(!ready\|\|!entered\)return/);
});
