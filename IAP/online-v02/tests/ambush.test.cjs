const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../scripts/combat.js'),'utf8');
const api=vm.runInNewContext(src+'\n;({createDuelEngine,DUEL_MOVES,DUEL_VER,validateDuelSnapshot,interpolateDuel})');
const server=require('../server/engine.cjs');
const step=(e,n)=>{for(let i=0;i<n;i++)e.step()};
const until=(e,pred,max=900)=>{for(let i=0;i<max;i++){if(pred(e.state))return;e.step()}throw Error('Expected state not reached')};
const start=(practice=true)=>{
 const e=api.createDuelEngine(practice?{practiceFighter:'iap'}:undefined);step(e,180);assert.equal(e.state.phase,'fight');return e;
};
test('tap runs around GRAFT, climbs and bites once before dismounting',()=>{
 const e=start(),g=e.state.players.graft;const anchor=[g.x,g.z],yaw=g.yaw;
 assert.equal(e.attack('iap','ambush'),true);
 until(e,s=>s.ambush?.stage==='climb');
 const p=e.state.players.iap;
 assert.ok((p.x-g.x)*Math.sin(yaw)+(p.z-g.z)*Math.cos(yaw)<-.7,'IAP is behind GRAFT');
 until(e,s=>s.ambush?.stage==='bite');assert.equal(e.state.ambush.lift,1);
 until(e,s=>!s.ambush);assert.equal(g.hp,94);assert.equal(e.state.players.iap.move,null);
 assert.deepEqual([g.x,g.z],anchor);assert.equal(e.state.events.filter(x=>x.type==='hit'&&x.move==='ambush').length,1);
});
test('hold bites repeatedly; release stops damage and dismounts',()=>{
 const e=start(),g=e.state.players.graft;
 e.setInput('iap',{special:true});assert(e.attack('iap','ambush'));
 until(e,s=>s.ambush?.bites===3);assert.equal(g.hp,86);
 e.setInput('iap',{});until(e,s=>s.ambush?.stage==='release');const hp=g.hp;
 until(e,s=>!s.ambush);step(e,100);assert.equal(g.hp,hp);
});
test('holding is bounded to seven bites and 30 damage',()=>{
 const e=start();e.setInput('iap',{special:true});assert(e.attack('iap','ambush'));
 until(e,s=>s.ambush?.stage==='release');
 assert.equal(e.state.ambush.bites,7);assert.equal(e.state.players.graft.hp,70);
 until(e,s=>!s.ambush);
});
test('practice GRAFT Guard counter works when attached and throws IAP back',()=>{
 const e=start();e.setInput('iap',{special:true});assert(e.attack('iap','ambush'));
 assert.equal(e.counterPractice(),false);until(e,s=>s.ambush?.bites===2);
 const hp=e.state.players.graft.hp,p=e.state.players.iap,g=e.state.players.graft,yaw=g.yaw;
 assert(e.counterPractice());until(e,s=>s.ambush?.stage==='counter');
 step(e,20);assert(e.state.ambush.vault>.15);assert(e.state.ambush.lift<1);
 until(e,s=>!s.ambush);assert(g.hp===hp);assert(p.stun>0);assert(e.state.events.some(e=>e.type==='ambush-counter'));
 assert.ok((p.x-g.x)*Math.sin(yaw)+(p.z-g.z)*Math.cos(yaw)<-1.2);
});
test('the actual GRAFT player can use normal Guard to counter in versus',()=>{
 const e=start(false);e.setInput('iap',{special:true});assert(e.attack('iap','ambush'));
 until(e,s=>s.ambush?.stage==='climb');e.setInput('graft',{guard:true});
 until(e,s=>s.ambush?.stage==='counter');assert.equal(e.state.players.graft.hp,100);
 until(e,s=>!s.ambush);assert.equal(e.state.players.iap.move,null);
});
test('a knockout completes the dismount before ending the round',()=>{
 const e=start();e.state.players.graft.hp=5;assert(e.attack('iap','ambush'));
 until(e,s=>s.ambush?.stage==='release');assert.equal(e.state.phase,'fight');
 until(e,s=>s.phase==='over');assert.equal(e.state.winner,'iap');assert.equal(e.state.ambush,null);
});
test('new round removes latch and queued hold/counter',()=>{
 const e=start();e.setInput('iap',{special:true});e.attack('iap','ambush');until(e,s=>s.ambush?.stage==='bite');
 e.newRound();assert.equal(e.state.ambush,null);assert.equal(e.state.players.iap.move,null);assert.equal(e.state.players.graft.hp,100);
});
test('browser and server engines agree on every synchronized step',()=>{
 assert.equal(api.DUEL_VER,server.DUEL_VER);
 const a=api.createDuelEngine(),b=server.createDuelEngine();for(const e of [a,b]){step(e,180);e.setInput('iap',{special:true});e.attack('iap','ambush')}
 for(let i=0;i<500;i++){
  if(i===175)for(const e of [a,b])e.setInput('graft',{guard:true});
  a.step();b.step();assert.equal(JSON.stringify(a.state),JSON.stringify(b.state));assert(api.validateDuelSnapshot(a.snapshot()));
 }
});
