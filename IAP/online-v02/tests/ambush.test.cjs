const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../scripts/combat.js'),'utf8');
const api=vm.runInNewContext(src+'\n;({createDuelEngine,DUEL_MOVES,DUEL_VER,validateDuelSnapshot,interpolateDuel,DUEL_AMBUSH,DUEL_FINISH,duelKOPose,duelAmbushChomp})');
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
test('holding continues beyond seven bites to knockout without another attack command',()=>{
 const e=start();e.setInput('iap',{special:true});assert(e.attack('iap','ambush'));
 until(e,s=>s.ambush?.bites===9);
 assert.equal(e.state.players.graft.hp,62);
 until(e,s=>s.phase==='knockout',1400);assert.equal(e.state.players.graft.hp,0);
 assert.equal(e.state.winner,'iap');assert.equal(e.state.finish.defeated.graft,true);
});
test('climb reaches the stem, pauses with open jaw before any damage, then contacts on the hop',()=>{
 const e=start(),g=e.state.players.graft;e.setInput('iap',{special:true});e.attack('iap','ambush');
 until(e,s=>s.ambush?.stage==='anticipate');assert.equal(e.state.ambush.lift,1);
 step(e,api.DUEL_AMBUSH.anticipate-3);assert.equal(g.hp,100);
 assert.equal(api.duelAmbushChomp(e.state.ambush).jaw,1);
 until(e,s=>s.ambush?.stage==='bite');step(e,10);assert.equal(api.duelAmbushChomp(e.state.ambush).hop,1);assert.equal(g.hp,100);
 step(e,api.DUEL_AMBUSH.biteContact-10);assert.equal(g.hp,94);
 assert.equal(api.duelAmbushChomp(e.state.ambush).hop,0);assert.equal(api.duelAmbushChomp(e.state.ambush).jaw,0);
});
test('guard also interrupts the wide-jaw anticipation',()=>{
 const e=start();e.setInput('iap',{special:true});e.attack('iap','ambush');until(e,s=>s.ambush?.stage==='anticipate');
 assert(e.counterPractice());until(e,s=>s.ambush?.stage==='counter');assert.equal(e.state.players.graft.hp,100);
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
test('a lethal chomp immediately launches the knockout and IAP leaps clear',()=>{
 const e=start();e.state.players.graft.hp=5;assert(e.attack('iap','ambush'));
 until(e,s=>s.phase==='knockout');assert.equal(e.state.finish.age,0);
 assert.equal(e.state.winner,'iap');assert.equal(e.state.ambush,null);assert(e.state.finish.escape);
 assert.equal(e.attack('iap','ambush'),false);assert.equal(e.counterPractice(),false);
 step(e,api.DUEL_FINISH.land);assert(e.state.events.some(e=>e.type==='land'));assert.equal(e.state.phase,'knockout');
 step(e,api.DUEL_FINISH.celebrate-api.DUEL_FINISH.land);assert(e.state.events.some(e=>e.type==='victory'));
 until(e,s=>s.phase==='over');assert.equal(e.state.finish.age,api.DUEL_FINISH.end);
 assert.equal(api.duelKOPose(42).height,api.duelKOPose(80).height);
 assert.equal(api.duelKOPose(api.DUEL_FINISH.end).height,0);
 assert.equal(api.duelKOPose(api.DUEL_FINISH.end).pitch,-Math.PI/2);
});
test('new round removes latch and queued hold/counter',()=>{
 const e=start();e.setInput('iap',{special:true});e.attack('iap','ambush');until(e,s=>s.ambush?.stage==='bite');
 e.newRound();assert.equal(e.state.ambush,null);assert.equal(e.state.players.iap.move,null);assert.equal(e.state.players.graft.hp,100);
});
test('browser and server engines agree on every synchronized step',()=>{
 assert.equal(api.DUEL_VER,server.DUEL_VER);
 const a=api.createDuelEngine(),b=server.createDuelEngine();for(const e of [a,b]){step(e,180);e.setInput('iap',{special:true});e.attack('iap','ambush')}
 for(let i=0;i<650;i++){
  if(i===175)for(const e of [a,b])e.setInput('graft',{guard:true});
  a.step();b.step();assert.equal(JSON.stringify(a.state),JSON.stringify(b.state));assert(api.validateDuelSnapshot(a.snapshot()));
 }
});

test('server/client finish phase and event stream match through both fighters’ KO',()=>{
 for(const fighter of ['iap','graft']){
  const a=api.createDuelEngine({practiceFighter:fighter}),b=server.createDuelEngine({practiceFighter:fighter});
  for(const e of [a,b]){step(e,180);const target=e.state.players[fighter==='iap'?'graft':'iap'];target.hp=5;e.state.players[fighter].x=target.x+(fighter==='iap'?-1.1:1.1);e.attack(fighter,fighter==='iap'?'kick':'twig')}
  for(let i=0;i<650;i++){a.step();b.step();assert.equal(JSON.stringify(a.state),JSON.stringify(b.state));assert(api.validateDuelSnapshot(a.snapshot()))}
  assert.equal(a.state.phase,'over');assert.equal(a.state.winner,fighter);
 }
});

test('Victory lasts exactly three times the original 132-tick celebration',()=>{
 const e=start(); e.state.players.graft.hp=5; e.state.players.iap.x=e.state.players.graft.x-1.1; e.attack('iap','kick'); until(e,s=>s.phase==='knockout');
 until(e,s=>s.finish.age===api.DUEL_FINISH.celebrate);assert.equal(e.state.phase,'knockout');
 assert.equal(api.DUEL_FINISH.end-api.DUEL_FINISH.celebrate,396);
 step(e,395);assert.equal(e.state.phase,'knockout');step(e,1);assert.equal(e.state.phase,'over');
});

test('anticipation holds the wide-open jaw an additional half second in the client and server engines',()=>{
 assert.equal(api.DUEL_AMBUSH.anticipate,90);assert.equal(server.DUEL_AMBUSH.anticipate,90);
 const e=start();e.attack('iap','ambush');until(e,s=>s.ambush?.stage==='anticipate');
 step(e,89);assert.equal(e.state.ambush.stage,'anticipate');assert.equal(e.state.players.graft.hp,100);
 assert.equal(api.duelAmbushChomp(e.state.ambush).jaw,1);
 step(e,1);assert.equal(e.state.ambush.stage,'bite');
});

test('Scion chomp is wide open for most of each loop, snaps on the damage tick and reopens immediately',()=>{
 const {bitePeriod,biteContact}=api.DUEL_AMBUSH;
 for(const engine of [api,server]){
  for(let cycle=0;cycle<4;cycle++){
   const frames=Array.from({length:bitePeriod},(_,k)=>engine.duelAmbushChomp({stage:'bite',stageTick:cycle*bitePeriod+k}));
   assert(frames.filter(f=>f.jaw===1).length>=26);
   assert.equal(frames[biteContact].jaw,0);
   assert.equal(frames[biteContact].hop,0);
   assert.equal(frames[biteContact+4].jaw,1);
   assert(frames.every(f=>f.turn===1));
  }
  assert.equal(engine.duelAmbushChomp({stage:'anticipate',stageTick:0}).turn,0);
  assert.equal(engine.duelAmbushChomp({stage:'anticipate',stageTick:18}).turn,1);
  assert.equal(engine.duelAmbushChomp({stage:'release',stageTick:18,departTurn:1,departJaw:1}).turn,0);
 }
});
test('each bite uses a dedicated recorded crunch sound that survives a lethal impact',()=>{
 const dojo=fs.readFileSync(path.join(__dirname,'../scripts/dojo.js'),'utf8');
 assert(dojo.includes('ambushCrunch:\'ambush-crunch.mp3\''));
 assert(dojo.includes('if(kind===\'ambush\'&&fxBuffers.ambushCrunch)'));
 assert(dojo.includes("e.move==='ambush'&&Number.isFinite(e.tick)&&e.tick>s.tick"));
 assert(fs.statSync(path.join(__dirname,'../audio/ambush-crunch.mp3')).size>4000);
});
