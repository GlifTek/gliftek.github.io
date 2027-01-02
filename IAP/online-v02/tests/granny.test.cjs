const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),zlib=require('node:zlib');
const dir=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const server=require('../server/engine.cjs'),browser=vm.runInNewContext(read('scripts/combat.js')+'\n;({DUEL_MOVES,duelRoster,duelCharacter,duelName,duelSlotMoves,createDuelEngine,validateDuelSnapshot})');
function step(e,n){for(let i=0;i<n;i++)e.step()}
test('Granny has IAP’s A/B timing, damage and buffering; no specials or invalid commands',()=>{
 for(const E of [server,browser])for(const other of ['iap','graft']){
  const characters=E.duelRoster('granny',other),slot=characters.iap==='granny'?'iap':'graft',target=slot==='iap'?'graft':'iap',e=E.createDuelEngine({characters,practiceFighter:slot});
  step(e,180);e.state.players[slot].x=slot==='iap'?-.6:.6;e.state.players[target].x=-e.state.players[slot].x;
  assert.equal(E.duelName(slot,e.state),'GRANNY CLAWS');assert.deepEqual(Object.keys(E.duelSlotMoves(e.state,slot)),['quickpunch','quickkick']);
  assert(!e.attack(slot,'ambush'));assert(!e.attack(slot,'bloom'));assert(e.attack(slot,'quickpunch'));step(e,1);assert.equal(e.state.players[target].hp,95);
  assert(e.attack(slot,'quickkick'));assert(!e.attack(slot,'quickkick'));step(e,18);assert.equal(e.state.players[target].hp,90);
  assert(E.validateDuelSnapshot(e.snapshot()));assert.equal(e.newRound().players[slot].character,'granny');
 }
});
test('Mixed opponent cannot execute a species-specific grapple; old pairing unchanged',()=>{
 for(const E of [server,browser]){
  for(const c of [{iap:'iap',graft:'granny'},{iap:'granny',graft:'graft'}]){const e=E.createDuelEngine({characters:c});step(e,180);assert(!e.attack('iap','ambush'));assert(!e.attack('graft','bloom'))}
  const e=E.createDuelEngine();step(e,180);assert(e.attack('iap','ambush'));assert(e.attack('graft','bloom'));
 }
});
test('Actual compressed GLB, Three skeleton, source-timed attacks and exact end of guard',async()=>{
 const bytes=new Uint8Array(fs.readFileSync(path.join(dir,'models/granny.glb.gz'))),anim=JSON.parse(read('animations/granny-attacks.json'));
 assert.equal(anim.fps,60);assert.equal(anim.quickpunch.length,19);assert.equal(anim.quickkick.length,19);
 const context=vm.createContext({console,Blob,URL,Response,DecompressionStream,TextDecoder,fetch:async url=>new Response(url.includes('glb')?bytes:read('animations/granny-attacks.json'))});
 const api=vm.runInContext(read('scripts/three-orbit.js')+'\n'+read('scripts/granny.js')+'\n;({THREE,loadGrannyFighter})',context);
 const T=api.THREE;T.TextureLoader.prototype.loadAsync=async()=>new T.Texture();
 const g=await api.loadGrannyFighter(T,new T.Scene());assert.equal(g.meshes.length,24);assert.equal(g.meshes[0].skeleton.bones.length,59);
 const find=n=>g.root.getObjectByName(n),pos=n=>find(n).getWorldPosition(new T.Vector3());
 const testChain=(move,a,b,c)=>{g.idle(0);g.root.updateMatrixWorld(true);const pre=pos(c),len=pos(a).distanceTo(pos(b))+pos(b).distanceTo(pos(c));g.pose({move,moveTick:2},0);const now=pos(c),newLen=pos(a).distanceTo(pos(b))+pos(b).distanceTo(pos(c));assert(Math.abs(newLen/len-4/3)<.003,`${move} length ${newLen/len}`);assert(now.distanceTo(pre)>.25,`${move} moves endpoint`);g.pose({move,moveTick:18},0);assert(pos(c).distanceTo(pre)<.0001,`${move} end matches idle`);g.idle(0);g.root.updateMatrixWorld(true)};
 testChain('quickpunch','upper_arm.R','forearm.R','hand.R');testChain('quickkick','thigh.L','shin.L','foot.L');
 for(let i=0;i<g.meshes.length;i++){const m=g.meshes[i],v=new T.Vector3();m.getVertexPosition(0,v);assert(v.toArray().every(Number.isFinite))}
});
