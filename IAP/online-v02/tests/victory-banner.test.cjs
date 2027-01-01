const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../scripts/',name),'utf8');
function setup(){
 const nodes=new Map();
 const $=id=>{
  if(!nodes.has(id)){const classes=new Set();nodes.set(id,{textContent:'',hidden:false,style:{},classes,classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name)},setAttribute(){}})}
  return nodes.get(id);
 };
 const dojo=read('dojo.js'),hud=dojo.slice(dojo.indexOf('function vHUD('),dojo.indexOf('function vReceiveSnapshot('));
 const api=vm.runInNewContext(read('combat.js')+'\n'+read('ko-presentation.js')+'\n'+hud+'\n;({vHUD,DUEL_FINISH})',{$,document:{querySelectorAll:()=>[]},duelMode:'practice',duelOwn:'iap'});
 return {$,...api};
}
for(const winner of ['iap','graft'])test('arcade victory banner: '+winner,()=>{
 const {$,vHUD,DUEL_FINISH}=setup();
 const other=winner==='iap'?'graft':'iap';
 const s={winner,phase:'knockout',finish:{age:0,defeated:{[winner]:false,[other]:true}},players:{iap:{hp:winner==='iap'?100:0},graft:{hp:winner==='graft'?100:0}}};
 const phase=$('match-phase'),text=$('phase-text'),outline=$('phase-outline');
 vHUD(s);assert.equal(phase.hidden,false);assert.equal(text.textContent,'K.O.');assert(!phase.classes.has('vwinner'));
 s.finish.age=DUEL_FINISH.celebrate-1;vHUD(s);assert.equal(phase.hidden,true);
 s.finish.age++;vHUD(s);assert.equal(phase.hidden,false);assert(phase.classes.has('vwinner'));
 assert.equal(text.textContent,winner.toUpperCase()+' WINS!');assert.equal(outline.textContent,text.textContent);
 s.finish.age=DUEL_FINISH.end-1;vHUD(s);assert(phase.classes.has('vwinner'));assert(!phase.hidden);
 s.phase='over';vHUD(s);assert(!phase.classes.has('vwinner'));assert(phase.hidden);
 s.phase='countdown';s.finish=null;s.count=180;vHUD(s);assert(!phase.classes.has('vwinner'));assert.equal(text.textContent,'3');
});
test('draw does not use the victory stamp class',()=>{
 const {$,vHUD,DUEL_FINISH}=setup();
 const s={winner:'draw',phase:'knockout',finish:{age:DUEL_FINISH.celebrate,defeated:{iap:true,graft:true}},players:{iap:{hp:0},graft:{hp:0}}};
 vHUD(s);assert.equal($('phase-text').textContent,'DOUBLE K.O.');assert(!$('match-phase').classes.has('vwinner'));
});

test('FIGHT! appears in the pixel font at the moment combat is enabled and disappears after 1.2 seconds',()=>{
 const {$,vHUD}=setup();
 const s={winner:null,phase:'countdown',count:1,tick:179,players:{iap:{hp:100},graft:{hp:100}}};
 vHUD(s);assert(!$('match-phase').classes.has('vfight'));
 s.phase='fight';s.tick=180;
 vHUD(s);assert.equal($('match-phase').hidden,false);assert($('match-phase').classes.has('vfight'));assert.equal($('phase-text').textContent,'FIGHT!');assert.equal($('phase-outline').textContent,'FIGHT!');
 s.tick=251;vHUD(s);assert(!$('match-phase').hidden);
 s.tick=252;vHUD(s);assert($('match-phase').hidden);assert(!$('match-phase').classes.has('vfight'));
});

test('all three countdown numbers have the outlined pixel font and correct reset',()=>{
 const {$,vHUD}=setup();
 const s={winner:null,phase:'countdown',tick:0,count:180,players:{iap:{hp:100},graft:{hp:100}}};
 const phase=$('match-phase');
 for(const [count,num] of [[180,'3'],[120,'2'],[60,'1']]){
  s.count=count;vHUD(s);assert(phase.classes.has('vcountdown'));assert(!phase.hidden);
  assert.equal($('phase-text').textContent,num);assert.equal($('phase-outline').textContent,num);
 }
 s.phase='fight';s.tick=180;vHUD(s);assert(!phase.classes.has('vcountdown'));assert(phase.classes.has('vfight'));
});
