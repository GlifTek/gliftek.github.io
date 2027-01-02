const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const root=path.join(__dirname,'../'),read=f=>fs.readFileSync(path.join(root,'scripts',f),'utf8'),gun=f=>zlib.gunzipSync(fs.readFileSync(path.join(root,f)));
const browser=vm.runInNewContext(read('combat.js')+'\n;({createDuelEngine,DUEL_MOVES,validateDuelSnapshot})'),server=require('../server/engine.cjs');
const step=(e,n)=>{for(let i=0;i<n;i++)e.step()};
test('A starts and hits on first simulation tick; alternating B/A taps use one bounded buffer',()=>{
 for(const E of [browser,server]){
  const e=E.createDuelEngine({practiceFighter:'iap'});step(e,180);const p=e.state.players.iap,g=e.state.players.graft;
  p.x=-.15;g.x=1.15;
  assert(e.attack('iap','quickpunch'));step(e,1);assert.equal(g.hp,95);assert.equal(p.move,'quickpunch');assert.equal(p.moveTick,1);
  assert(e.attack('iap','quickkick'));assert(!e.attack('iap','quickpunch'));step(e,17);assert.equal(p.move,null);
  step(e,1);assert.equal(p.move,'quickkick');assert.equal(g.hp,90);
  assert(e.attack('iap','quickpunch'));step(e,18);assert.equal(p.move,'quickpunch');assert.equal(g.hp,85);step(e,17);assert.equal(p.move,null);
  assert(E.validateDuelSnapshot(e.snapshot()));
 }
});
test('25% faster analog movement on both engines, each fighter, including half-stick',()=>{
 for(const E of [browser,server])for(const id of ['iap','graft']){
  const make=()=>{const e=E.createDuelEngine({practiceFighter:id});step(e,180);return e};
  for(const amount of [.5,1]){
   const e=make();e.setInput(id,{x:0,z:amount});step(e,10);
   const expected=(id==='iap'?1.42:1.13)*1.25*amount*(1-Math.pow(.71,10));
   assert(Math.abs(e.state.players[id].vz-expected)<1e-8);
  }
 }
});
const pad=vm.runInNewContext(read('thumb-pad.js')+'\n;({sampleThumbPad,bindThumbPad})');
test('thumb stick is proportional, circular and has deadzone',()=>{
 assert.equal(pad.sampleThumbPad(4,0,50).x,0);
 assert(Math.abs(pad.sampleThumbPad(28,0,50).x-.5)<1e-9);
 const d=pad.sampleThumbPad(90,90,50);assert(Math.abs(Math.hypot(d.x,d.z)-1)<1e-9);assert(Math.abs(d.x-d.z)<1e-9);
 const u=pad.sampleThumbPad(0,-60,50);assert.equal(u.z,-1);assert.equal(u.x,0);
});
test('thumb uses pointer capture, ignores unrelated touches, releases and cancels without sticky movement',()=>{
 const handlers={},changes=[],style={setProperty(){}},classList={toggle(){}};
 const el={style,classList,addEventListener:(k,f)=>handlers[k]=f,getBoundingClientRect:()=>({left:10,top:20,width:100,height:100}),setPointerCapture(){},hasPointerCapture:()=>false};
 const reset=pad.bindThumbPad(el,(v,n,f)=>changes.push([v.x,v.z,n,f]));
 const event=(id,x,y)=>({pointerId:id,clientX:x,clientY:y,button:0,preventDefault(){}});
 handlers.pointerdown(event(1,97,70));assert.equal(changes.at(-1)[0],1);assert.equal(changes.at(-1)[3],true);
 handlers.pointermove(event(2,60,20));assert.equal(changes.length,1);
 handlers.pointermove(event(1,60,40));assert(changes.at(-1)[1]<0);assert.equal(changes.at(-1)[3],false);
 handlers.pointercancel(event(1,60,40));assert.deepEqual(changes.at(-1),[0,0,true,true]);
 handlers.pointerdown(event(3,97,70));reset(false);assert.deepEqual(changes.at(-1),[0,0,false,true]);
});
const meta=JSON.parse(gun('models/metadata.json.gz')),g=meta.geometry,raw=gun('models/iap.mesh.gz'),map=new Uint32Array(g.renderVertices),indices=new Uint32Array(g.indices);
for(let i=0;i<map.length;i++)map[i]=raw.readUInt32LE(i*4);for(let i=0;i<indices.length;i++)indices[i]=raw.readUInt32LE(g.renderVertices*12+4*i);
const geo={map,geometry:{index:{array:indices},groups:g.groups.map(([start,count,materialIndex])=>({start,count,materialIndex}))}};
const dojo=read('dojo.js'),slice=(a,b)=>dojo.slice(dojo.indexOf(a),dojo.indexOf(b,dojo.indexOf(a)));
const mesh=vm.runInNewContext(read('three-orbit.js')+'\n'+read('ambush-poses.js')+'\n'+read('quick-punch.js')+'\n'+`const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));`+slice('function unpackMotion','async function decodeClip')+'\n'+slice('function sample(clip','async function loadGeo')+'\n;({THREE,unpackMotion,sample,createIAPAmbushRig,createIAPQuickPunch,IAP_JAB_CAPTURE,IAP_QUICK_PUNCH_SOURCE_FRAMES})');
function load(name){const c=meta.clips[name],bytes=gun('animations/'+c.file),stride=g.samples*3,q=mesh.unpackMotion(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),stride);for(let i=stride;i<q.length;i++)q[i]+=q[i-stride];return {...c,q,stride,travel:new mesh.THREE.Vector3(...c.travel)}}
test('actual saved single jab FBX drives IAP mesh, arm length +33.3%, feet planted and recovery exact',()=>{
 const idle=load('idle'),kick=load('kick'),first=new Float32Array(idle.stride),pose=new Float32Array(idle.stride),base=new Float32Array(idle.stride),F=new mesh.THREE.Vector3(.8299025,0,.5514424).normalize();
 mesh.sample(idle,0,first);const rig=mesh.createIAPAmbushRig(mesh.THREE,first,first,geo,F);
 const quick=mesh.createIAPQuickPunch(rig,first,kick),capture=mesh.IAP_JAB_CAPTURE;
 assert.equal(capture.length,72);assert.equal(quick.duration,.30);assert.equal(quick.frames,19);
 const metrics=rig.renderQuickPunch(pose,capture[20],1,1);
 assert(Math.abs(metrics.stretchedLength/metrics.originalLength-4/3)<1e-9);
 assert(metrics.wrist[2]>metrics.shoulder[2]+.35,'jab extends forward');
 assert(pose.every(Number.isFinite));
 for(let i=0;i<first.length;i+=3)if(first[i+1]<.15)for(let k=0;k<3;k++)assert(Math.abs(pose[i+k]-first[i+k])<.000002);
 mesh.sample(quick,.30,pose);assert(pose.every((v,i)=>Math.abs(v-first[i])<.00016));
 mesh.sample(quick,2/60,pose);const fist=geo.geometry.groups.filter(g=>g.materialIndex===10),ids=new Set();
 for(const g of fist)for(let i=g.start;i<g.start+g.count;i++)ids.add(map[indices[i]]);
 let reach=0,rest=0;for(const i of ids){reach+=pose[3*i]*F.x+pose[3*i+2]*F.z;rest+=first[3*i]*F.x+first[3*i+2]*F.z}
 assert((reach-rest)/ids.size>.13,'visible fist should move noticeably forward');
 console.log('Peak punch arm extension', (metrics.stretchedLength/metrics.originalLength).toFixed(3),'fist advance',((reach-rest)/ids.size).toFixed(3));
});
test('header renamed, VS badge hidden, circular controls and A/B enabled for IAP',()=>{
 const html=fs.readFileSync(path.join(root,'../index.html'),'utf8');
 assert(html.includes("<h1>Lots o' Fun</h1>"));assert(!html.includes('Combat Dojo'));assert(dojo.includes("$('brand-mark').hidden=true"));assert(dojo.includes("thumb.className='vhold vthumb'"));assert(!dojo.includes("['up','left','down','right','guard'].forEach"));assert(dojo.includes("move=letter==='A'?'quickpunch':'quickkick'"));
});
