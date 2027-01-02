const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),zlib=require('node:zlib');
const dir=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const server=require('../server/engine.cjs'),browser=vm.runInNewContext(read('scripts/combat.js')+'\n;({DUEL_MOVES,duelRoster,duelCharacter,duelName,duelSlotMoves,createDuelEngine,validateDuelSnapshot})');
function step(e,n){for(let i=0;i<n;i++)e.step()}
test('Granny has IAP’s A/B timing, damage and buffering; only assigned powers or valid commands',()=>{
 for(const E of [server,browser])for(const other of ['iap','graft']){
  const characters=E.duelRoster('granny',other),slot=characters.iap==='granny'?'iap':'graft',target=slot==='iap'?'graft':'iap',e=E.createDuelEngine({characters,practiceFighter:slot});
  step(e,180);e.state.players[slot].x=slot==='iap'?-.6:.6;e.state.players[target].x=-e.state.players[slot].x;
  assert.equal(E.duelName(slot,e.state),'GRANNY CLAWS');assert.deepEqual(Object.keys(E.duelSlotMoves(e.state,slot)),['quickpunch','quickkick','kick','uppercut','backfist','axekick','capoeira','reversecrescent','taunt']);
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
 assert.equal(anim.fps,60);assert.equal(anim.quickpunch.length,19);assert.equal(anim.quickkick.length,19);assert.equal(anim.kick.length,81);assert.equal(anim.uppercut.length,89);assert.equal(anim.powerFps,24);for(const [name,count] of Object.entries({backfist:71,axekick:88,capoeira:72,reversecrescent:96,taunt:162})){assert.equal(anim[name].length,count);assert(anim.source[name].sha256);assert.equal(anim.source[name].license,'CC BY 3.0')}
 const context=vm.createContext({console,Blob,URL,Response,DecompressionStream,TextDecoder,fetch:async url=>new Response(url.includes('glb')?bytes:read('animations/granny-attacks.json'))});
 const api=vm.runInContext(read('scripts/three-orbit.js')+'\n'+read('scripts/granny.js')+'\n;({THREE,loadGrannyFighter})',context);
 const T=api.THREE;T.TextureLoader.prototype.loadAsync=async()=>new T.Texture();
 const g=await api.loadGrannyFighter(T,new T.Scene());assert.equal(g.meshes.length,24);assert.equal(g.meshes[0].skeleton.bones.length,59);
 const find=n=>g.root.getObjectByName(n),pos=n=>find(n).getWorldPosition(new T.Vector3());
 const testChain=(move,a,b,c)=>{g.idle(0);g.root.updateMatrixWorld(true);const pre=pos(c),len=pos(a).distanceTo(pos(b))+pos(b).distanceTo(pos(c));g.pose({move,moveTick:2},0);const now=pos(c),newLen=pos(a).distanceTo(pos(b))+pos(b).distanceTo(pos(c));assert(Math.abs(newLen/len-4/3)<.003,`${move} length ${newLen/len}`);assert(now.distanceTo(pre)>.25,`${move} moves endpoint`);g.pose({move,moveTick:18},0);assert(pos(c).distanceTo(pre)<.0001,`${move} end matches idle`);g.idle(0);g.root.updateMatrixWorld(true)};
 testChain('quickpunch','upper_arm.R','forearm.R','hand.R');testChain('quickkick','thigh.L','shin.L','foot.L');
 // The original roundhouse plants its front foot. The Titan clip crouches,
 // lifts both feet and magnifies the rising rear fist before the exact guard.
 const originalFoot=pos('foot.R'),originalHand=pos('hand.L'),originalHip=pos('hips');
 g.pose({move:'kick',moveTick:23*60/24},.96);assert(pos('foot.L').y>1.0);assert(pos('foot.R').distanceTo(originalFoot)<.015);
 g.pose({move:'uppercut',moveTick:19*60/24},1.1);assert(pos('hips').y<originalHip.y-.05);
 for(let f=27;f<=40;f++)g.pose({move:'uppercut',moveTick:f*60/24},f/24);assert(pos('hand.L').y>2.0);assert(pos('foot.R').y>originalFoot.y+.15);
 assert(g.trail.group.visible);assert(g.hair.flexible.length>0);assert.equal(g.hair.compliance,1.2);
 const hair=g.hair.flexible[0],weights=hair.geometry.morphAttributes.position[0].array;
 assert(weights.some(x=>Math.abs(x)>.01));assert(weights.some(x=>x===0));assert(hair.morphTargetInfluences.some(i=>Math.abs(i)>0.001));
 g.pose({move:'uppercut',moveTick:220},3.67);assert(pos('hand.L').distanceTo(originalHand)<.0001);assert(!g.trail.group.visible);
 // Source-accurate new clips: all return to guard, high kicks and spinning body.
 for(const [move,frames] of Object.entries({backfist:71,axekick:88,capoeira:72,reversecrescent:96,taunt:162})){
  const fps=anim.clipFps[move];g.idle(0);g.root.updateMatrixWorld(true);const before=pos('hips'),footL=pos('foot.L'),footR=pos('foot.R'),handR=pos('hand.R');let peak=0,handDisplacement=0;
  for(let i=0;i<frames;i++){g.pose({move,moveTick:i*60/fps},i/fps);peak=Math.max(peak,pos('foot.L').y,pos('foot.R').y);handDisplacement=Math.max(handDisplacement,pos('hand.R').distanceTo(handR));assert(pos('hips').toArray().every(Number.isFinite))}
  assert(pos('hips').distanceTo(before)<.0001);assert(pos('foot.L').distanceTo(footL)<.0001);assert(pos('foot.R').distanceTo(footR)<.0001);assert(handDisplacement>.1);
  if(['axekick','capoeira','reversecrescent'].includes(move))assert(peak>1.0,move+' kick height '+peak)
 }
 // A connected human back/scalp is included in the skin primitive.
 const skin=g.meshes.find(m=>m.material.name.includes('Male skin'));assert(skin);const skinPos=skin.geometry.attributes.position;let scalp=0;for(let i=0;i<skinPos.count;i++)if(skinPos.getY(i)>1.49&&skinPos.getZ(i)<-.10)scalp++;
 assert(scalp>100,'rear head skin geometry must be present');

 for(let i=0;i<g.meshes.length;i++){const m=g.meshes[i],v=new T.Vector3();m.getVertexPosition(0,v);assert(v.toArray().every(Number.isFinite))}
});

test('Both power moves inherit IAP damage, duration and hit windows',()=>{
 for(const E of [browser,server])for(const move of ['kick','uppercut'])for(const target of ['iap','graft']){
  const c=E.duelRoster('granny',target),slot=c.iap==='granny'?'iap':'graft',other=slot==='iap'?'graft':'iap',e=E.createDuelEngine({characters:c,practiceFighter:slot});step(e,180);
  const p=e.state.players[slot],q=e.state.players[other];p.x=slot==='iap'?-.60:.60;q.x=-p.x;
  assert.deepEqual(JSON.parse(JSON.stringify(E.DUEL_MOVES.granny[move])),JSON.parse(JSON.stringify(E.DUEL_MOVES.iap[move])));
  assert(e.attack(slot,move));step(e,Math.ceil(E.DUEL_MOVES.granny[move].duration*60));assert.equal(q.hp,100-E.DUEL_MOVES.granny[move].damage);assert.equal(p.move,null);assert(E.validateDuelSnapshot(e.snapshot()));
 }
});

test('ACCAD specials hit once and D11 is never damaging',()=>{
 for(const E of [browser,server])for(const move of ['backfist','axekick','capoeira','reversecrescent','taunt']){
  const e=E.createDuelEngine({characters:E.duelRoster('granny','iap'),practiceFighter:'graft'});step(e,180);
  const p=e.state.players.graft,q=e.state.players.iap;p.x=.6;q.x=-.6;
  assert(e.attack('graft',move));step(e,Math.ceil(E.DUEL_MOVES.granny[move].duration*60));assert.equal(q.hp,100-E.DUEL_MOVES.granny[move].damage);assert.equal(p.move,null);assert(E.validateDuelSnapshot(e.snapshot()));
 }
});
