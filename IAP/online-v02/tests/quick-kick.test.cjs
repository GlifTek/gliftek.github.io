const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const root=path.join(__dirname,'../'),read=f=>fs.readFileSync(path.join(root,'scripts',f),'utf8'),gun=f=>zlib.gunzipSync(fs.readFileSync(path.join(root,f)));
const engine=vm.runInNewContext(read('combat.js')+'\n;({createDuelEngine,DUEL_MOVES,validateDuelSnapshot,DUEL_VER})');
const server=require('../server/engine.cjs'),step=(e,n)=>{for(let i=0;i<n;i++)e.step()};
function ready(E,own='iap'){const e=E.createDuelEngine({practiceFighter:own});step(e,180);e.state.players.iap.x=-.2;e.state.players.graft.x=1.1;return e}
test('B hits on the very first simulation step, recovers in 18 ticks, and has one bounded re-tap buffer',()=>{
 for(const E of [engine,server]){
  const e=ready(E),p=e.state.players.iap,g=e.state.players.graft;
  assert(e.attack('iap','quickkick'));step(e,1);assert.equal(g.hp,95);assert.equal(p.moveTick,1);
  assert(e.attack('iap','quickkick'));assert(!e.attack('iap','quickkick'));assert(!e.attack('iap','beam'));
  step(e,16);assert.equal(p.moveTick,17);assert.equal(g.hp,95);
  step(e,1);assert.equal(p.move,null);
  step(e,1);assert.equal(p.moveTick,1);assert.equal(g.hp,90);
  step(e,17);assert.equal(p.move,null);step(e,60);assert.equal(g.hp,90,'no hold-generated repeated attacks');
  assert(E.validateDuelSnapshot(e.snapshot()));
 }
});
test('quick B has an extended but finite range; guard, restraining special, and KO prevent spam',()=>{
 const e=ready(engine),p=e.state.players.iap,g=e.state.players.graft;
 p.x=-.4;g.x=1.0;assert(e.attack('iap','quickkick'));step(e,18);assert.equal(g.hp,95,'beyond original kick reach');
 p.x=-.9;assert(e.attack('iap','quickkick'));step(e,18);assert.equal(g.hp,95,'far away cannot hit');
 p.x=-.2;g.x=1.0;e.setInput('iap',{guard:true});assert(!e.attack('iap','quickkick'));e.setInput('iap',null);step(e,1);
 g.hp=5;assert(e.attack('iap','quickkick'));step(e,1);assert.equal(e.state.phase,'knockout');assert.equal(p.move,'quickkick');assert(!e.attack('iap','quickkick'));step(e,17);assert.equal(p.move,null);
});
const meta=JSON.parse(gun('models/metadata.json.gz')),geom=meta.geometry,raw=gun('models/iap.mesh.gz'),map=new Uint32Array(geom.renderVertices),indices=new Uint32Array(geom.indices);
for(let i=0;i<map.length;i++)map[i]=raw.readUInt32LE(4*i);
for(let i=0;i<indices.length;i++)indices[i]=raw.readUInt32LE(geom.renderVertices*12+4*i);
const geo={map,geometry:{index:{array:indices},groups:geom.groups.map(([start,count,materialIndex])=>({start,count,materialIndex}))}};
const dojo=read('dojo.js'),slice=(a,b)=>dojo.slice(dojo.indexOf(a),dojo.indexOf(b,dojo.indexOf(a)));
const api=vm.runInNewContext(read('three-orbit.js')+'\n'+read('quick-kick.js')+'\n'+`const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));`+slice('function unpackMotion','async function decodeClip')+'\n'+slice('function sample(clip','async function loadGeo')+'\n;({THREE,unpackMotion,sample,createIAPQuickKick,IAP_QUICK_KICK_SOURCE_FRAMES})');
function load(name){
 const c=meta.clips[name],bytes=gun('animations/'+c.file),stride=geom.samples*3,q=api.unpackMotion(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),stride);
 for(let i=stride;i<q.length;i++)q[i]+=q[i-stride];return {...c,q,stride,travel:new api.THREE.Vector3(...c.travel)};
}
test('actual Whiplash mesh: full mid-kick right from start, one-third axial extension, planted foot, exact return',()=>{
 const idle=load('idle'),kick=load('kick'),first=new Float32Array(idle.stride),base=new Float32Array(idle.stride),pose=new Float32Array(idle.stride),F=new api.THREE.Vector3(.8299025,0,.5514424).normalize();
 api.sample(idle,0,first);const quick=api.createIAPQuickKick(kick,first,geo,F,api.sample);
 assert.equal(quick.fps,60);assert.equal(quick.duration,.30);assert.equal(quick.frames,19);
 const feet=[],hip=[],planted=[];
 for(let i=0;i<first.length;i+=3){
  const x=first[i]*F.z-first[i+2]*F.x,y=first[i+1],z=first[i]*F.x+first[i+2]*F.z;
  if(y<.075&&z<.06)feet.push(i);if(y<.075&&z>.24)planted.push(i);if(y>=.265&&Math.hypot(x+.082,y-.268,z-.022)<.11)hip.push(i);
 }
 const center=(p,ids)=>ids.reduce((a,i)=>a.map((v,k)=>v+p[i+k]/ids.length),[0,0,0]);
 const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
 api.sample(kick,22/24,base);api.sample(quick,3/60,pose);
 const h=center(base,hip),f=center(base,feet),q=center(pose,feet),ratio=distance(h,q)/distance(h,f);
 assert(ratio>1.30&&ratio<1.36,'kick extension '+ratio);
 for(const i of planted)assert(distance(Array.from(base.slice(i,i+3)),Array.from(pose.slice(i,i+3)))<.001);
 api.sample(quick,1/60,pose);assert(center(pose,feet)[1]>.55,'first action tick is already the raised kick');
 api.sample(quick,.30,pose);assert(pose.every((v,i)=>Math.abs(v-first[i])<.00016));
 console.log('Measured extension factor',ratio.toFixed(3));
});
test('A reserved and B dispatched on pointerdown, without changing normal power shortcuts',()=>{
 assert(dojo.includes("b.dataset.vmove=available?'quickkick':'reserved'"));
 assert(dojo.includes("e.preventDefault();vAttack(id,'quickkick')"));
 assert(dojo.includes("filter(m=>m!=='quickkick')[attackIndex]"));
 assert(fs.readFileSync(path.join(root,'../index.html'),'utf8').includes('quick-kick.js?v=quick-kick1'));
});
