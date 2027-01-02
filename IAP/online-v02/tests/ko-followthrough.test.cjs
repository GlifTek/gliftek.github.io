const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../scripts/',f),'utf8');
const client=vm.runInNewContext(read('combat.js')+'\n;({createDuelEngine,DUEL_MOVES,DUEL_FINISH,DUEL_HZ,validateDuelSnapshot,interpolateDuel})');
const server=require('../server/engine.cjs'),step=(e,n)=>{for(let i=0;i<n;i++)e.step()};
function lethal(engine,id,move){const e=engine.createDuelEngine({practiceFighter:id});step(e,180);const loser=id==='iap'?'graft':'iap';e.state.players[loser].hp=1;/* Stage the lethal contact at the old in-range spacing. */e.state.players[id].x=e.state.players[loser].x+(id==='iap'?-1.1:1.1);assert(e.attack(id,move));for(let k=0;k<450&&e.state.phase==='fight';k++)e.step();assert.equal(e.state.phase,'knockout');return e;}
for(const id of ['iap','graft'])for(const [move,d] of Object.entries(client.DUEL_MOVES[id])){
 if(move==='ambush')continue;
 test(id+' '+move+': lethal strike continues original animation, then idle, with no further damage',()=>{
  const a=lethal(client,id,move),b=lethal(server,id,move),p=a.state.players[id],other=a.state.players[id==='iap'?'graft':'iap'],f=a.state.finish;
  assert.equal(p.move,move);assert(p.moveTick>0);assert.equal(other.move,null);assert.equal(f.age,0);assert.equal(other.hp,0);
  const initial=p.moveTick,moveId=p.moveId,hits=a.state.events.filter(e=>e.type==='hit').length,remaining=a.state.remaining;
  const ticks=Math.ceil(d.duration*client.DUEL_HZ)-initial;
  for(let i=1;i<=ticks;i++){
   const before=a.snapshot();a.step();b.step();assert.equal(JSON.stringify(a.snapshot()),JSON.stringify(b.snapshot()));assert(client.validateDuelSnapshot(a.snapshot()));
   assert.equal(p.moveId,moveId);assert.equal(other.hp,0);assert.equal(a.state.remaining,remaining);
   assert.equal(a.attack(id,move),false);assert.equal(f.age,Math.min(i,138));
   if(i<ticks){assert.equal(p.move,move);assert.equal(p.moveTick,initial+i);assert.equal(client.interpolateDuel(before,a.snapshot(),before.tick+.5).players[id].moveTick,initial+i-.5);}
  }
  assert.equal(p.move,null);assert.equal(p.moveTick,0);
  let idle=0;while(f.age<client.DUEL_FINISH.celebrate&&idle<200){a.step();b.step();idle++;assert.equal(JSON.stringify(a.snapshot()),JSON.stringify(b.snapshot()));assert.equal(p.move,null)}
  assert.equal(f.age,client.DUEL_FINISH.celebrate);assert(idle>=12);assert(f.idleTick>=12);assert.equal(a.state.events.filter(e=>e.type==='hit').length,hits);assert(a.state.events.some(e=>e.type==='land'));assert(a.state.events.some(e=>e.type==='victory'));
  step(a,client.DUEL_FINISH.end-client.DUEL_FINISH.celebrate-1);assert.equal(a.state.phase,'knockout');step(a,1);assert.equal(a.state.phase,'over');
 });
}
test('held Full Bloom finishes release and attack after a lethal squeeze',()=>{
 const e=server.createDuelEngine({practiceFighter:'graft'});step(e,180);e.setInput('graft',{special:true});e.state.players.iap.hp=25;e.attack('graft','bloom');
 for(let k=0;k<250&&e.state.phase==='fight';k++)e.step();
 const {finish:f,players:P}=e.state;assert.equal(e.state.phase,'knockout');assert.equal(f.age,0);assert(f.bloomRelease);assert.equal(P.graft.move,'bloom');assert.equal(P.graft.moveTick,81);assert.equal(e.state.bloom,null);
 step(e,34);assert(P.graft.moveTick>81);assert.equal(P.iap.hp,0);step(e,95);assert.equal(P.graft.move,null);assert.equal(P.iap.hp,0);
});
test('Scion Ambush keeps its special dismount, then idles through the KO',()=>{
 const e=lethal(client,'iap','ambush'),f=e.state.finish;assert(f.escape);assert.equal(e.state.players.iap.move,null);
 step(e,40);assert.equal(f.idleTick,0);step(e,20);assert(f.idleTick>0);assert(f.age<client.DUEL_FINISH.celebrate);
});
test('simultaneous knockout interrupts both attacks and preserves original presentation timing',()=>{
 const e=server.createDuelEngine();step(e,180);const p=e.state.players.iap,g=e.state.players.graft;p.x=-.55;g.x=.55;p.hp=g.hp=1;
 p.move='kick';p.moveTick=51;g.move='twig';g.moveTick=16;e.step();
 assert.equal(e.state.winner,'draw');assert.equal(p.move,null);assert.equal(g.move,null);step(e,150);assert(e.state.events.some(e=>e.type==='victory'));
});
