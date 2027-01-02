const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const base=path.join(__dirname,'../'),read=f=>fs.readFileSync(path.join(base,'scripts',f),'utf8'),gun=f=>zlib.gunzipSync(fs.readFileSync(path.join(base,f)));
const meta=JSON.parse(gun('models/metadata.json.gz')),g=meta.geometry,n=g.samples*3,bytes=gun('animations/idle.motion.gz'),half=bytes.length/2;
const q=new Int16Array(n);for(let k=0;k<n;k++){let u=bytes[k]|bytes[half+k]<<8;q[k]=((u>>>1)^-(u&1))+(k>=3?q[k-3]:0)}
const rest=Float32Array.from(q,x=>x*meta.clips.idle.step);
const raw=gun('models/iap.mesh.gz'),map=new Uint32Array(g.renderVertices),indices=new Uint32Array(g.indices);
for(let i=0;i<map.length;i++)map[i]=raw.readUInt32LE(i*4);for(let i=0;i<indices.length;i++)indices[i]=raw.readUInt32LE(g.renderVertices*12+i*4);
const geo={map,geometry:{index:{array:indices},groups:g.groups.map(([start,count,materialIndex])=>({start,count,materialIndex}))}};
const dojo=read('dojo.js'),slice=(a,b)=>dojo.slice(dojo.indexOf(a),dojo.indexOf(b,dojo.indexOf(a)));
const script=[read('three-orbit.js'),read('combat.js'),read('graft-presentation.js'),`
const GD=new THREE.Vector3(.8299025,0,.5514424).normalize(),bloomHeadMask=createBloomHeadMask(rest,geo,GD),GV=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const worldRoot=new THREE.Group(),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.05,40);scene.add(worldRoot);
const poseNow=new Float32Array(rest.length),body={material:Array.from({length:11},()=>({visible:true}))},hand={},bladeGroup={},closedHandMatIndex=9,geom=geo,contactShadow={position:GV(),material:{opacity:1}},clipData={idle:{duration:3}},sample=(clip,t,pose)=>pose.set(rest);
let victoryFrame=null,action=null,flash=0;
const setArcVisible=()=>{},setWhooshVisible=()=>{},setGeo=()=>{},vFlashFighter=(id,v)=>{flash=v};
`,slice('function vIAPFloor','function vGraftFloor'),slice('function vRenderFinishIAP','function vRenderIAP'),`
const fx=createBloomPopFX(THREE,scene),roots=createBloomTentacles(THREE,scene);
function pose(pressure){
 const p=rest.slice();inflateIAPForBloom(p,GD,pressure,1,1,bloomHeadMask);
 return p;
}
function finish(s,age){
 s.finish.age=age;s.tick=1100+age;
 const ko=bloomKnockoutVisual(s);vRenderFinishIAP(s.players.iap,s);
 roots.update(s);fx.update(ko,GV(0,1.17,0),camera);
 worldRoot.updateMatrixWorld(true);
 let min=Infinity,max=-Infinity;const v=GV();
 for(let k=0;k<poseNow.length;k+=3){v.fromArray(poseNow,k).applyMatrix4(worldRoot.matrixWorld);min=Math.min(min,v.y);max=Math.max(max,v.y)}
 return {ko,min,max,root:worldRoot.position.toArray(),pose:poseNow.slice(),rotation:worldRoot.quaternion.toArray(),fx:fx.group.visible,roots:roots.group.visible,flash};
}
;({THREE,GD,bloomHeadMask,bloomVisual,bloomFinisher,bloomKnockoutVisual,bloomRootPath,createDuelEngine,pose,finish,BLOOM_POP_TICK});
`].join('\n');
const api=vm.runInNewContext(script,{rest,geo,console}),step=(e,n)=>{for(let i=0;i<n;i++)e.step()};
test('actual IAP mesh: isolated head and face get larger while waist shrinks and feet do not move',()=>{
 const {GD,pose,bloomHeadMask}=api,mid=pose(.4),full=pose(1);
 let feet=0,head=0,waist=0;
 for(let k=0;k<rest.length;k+=3){
  const y=rest[k+1],x=rest[k]*GD.z-rest[k+2]*GD.x,z=rest[k]*GD.x+rest[k+2]*GD.z;
  if(y<.13){feet++;for(let j=0;j<3;j++)assert(Math.abs(full[k+j]-rest[k+j])<1e-6);}
  if(bloomHeadMask[k/3]===1&&y>.8){head++;assert(full[k+1]>mid[k+1]&&mid[k+1]>y);}
  if(y>.32&&y<.46&&Math.abs(x+.028)>.12){waist++;const r=(p)=>Math.hypot(p[k]*GD.z-p[k+2]*GD.x+.028,p[k]*GD.x+p[k+2]*GD.z-.12);assert(r(full)<r(mid)&&r(mid)<r(rest));assert(Math.abs(full[k+1]-y)<1e-6);}
 }
 assert(feet>100&&head>500&&waist>100,JSON.stringify({feet,head,waist}));
 assert(full.every(Number.isFinite));
 // The actual raised fists are not accidentally classified as part of the head.
 const hands=geo.geometry.groups.filter(g=>g.materialIndex>=9);
 for(const g of hands)for(let i=g.start;i<g.start+g.count;i++)assert.equal(bloomHeadMask[geo.map[indices[i]]],0);
});
test('coil centerlines contract and head pressure keeps growing past the old three-second saturation point',()=>{
 const {THREE:T,bloomVisual,bloomRootPath}=api,V=(x,y,z)=>new T.Vector3(x,y,z);
 const early=bloomVisual({stage:'hold',heldTicks:180,stageTick:180,pressure:1}),later=bloomVisual({stage:'hold',heldTicks:720,stageTick:720,pressure:1});
 assert(later.pressure>early.pressure);assert(later.headScale>early.headScale);
 const center=V(-.55+.12,0,.028);
 for(let i=0;i<3;i++){
  const a=bloomRootPath(T,V(.55,0,0),V(-.55,0,0),Math.PI/2,i,early.pressure).getPoint(1),b=bloomRootPath(T,V(.55,0,0),V(-.55,0,0),Math.PI/2,i,later.pressure).getPoint(1);
  assert(Math.hypot(b.x-center.x,b.z-center.z)<Math.hypot(a.x-center.x,a.z-center.z));
 }
});
function lethal(hp,move='bloom',hold=true){
 const e=api.createDuelEngine({practiceFighter:'graft'});step(e,180);e.state.players.iap.hp=hp;e.state.players.graft.x=e.state.players.iap.x+1.1;e.setInput('graft',{special:hold});assert(e.attack('graft',move));for(let k=0;k<1100&&e.state.phase==='fight';k++)e.step();
 assert.equal(e.state.phase,'knockout');return e.snapshot();
}
test('lethal held and initial root strikes select the unique POP, other moves retain normal KO',()=>{
 const s=lethal(100);assert(s.finish.bloomRelease);assert(api.bloomFinisher(s));assert(api.bloomFinisher(lethal(1)));
 assert.equal(api.bloomFinisher(lethal(1,'twig')),null);
 const phases=[0,10,19,20,25,35,44,55,78,120,149].map(t=>api.finish(s,t));
 const [start,build,peak,pop,flat,rebound,loose,fade,land,floor,next]=phases;
 assert(peak.ko.headScale>=build.ko.headScale&&build.ko.headScale>=start.ko.headScale);
 assert(!peak.fx&&pop.fx&&flat.fx);assert(peak.roots&&pop.roots&&!loose.roots);
 assert(flat.ko.headScale<.3&&rebound.ko.headScale<.7);assert(land.ko.fall===1&&floor.ko.fall===1);
 for(const r of phases){assert(Math.abs(r.min-.008)<.001,'keep the lowest mesh vertex grounded');assert(r.pose.every(Number.isFinite));}
 assert(!floor.fx&&!floor.roots);assert.deepEqual(land.rotation,floor.rotation);assert.deepEqual(floor.rotation,next.rotation);
 assert.equal(land.ko.headScale,floor.ko.headScale);assert(Math.abs(floor.max-land.max)<.001);
});
