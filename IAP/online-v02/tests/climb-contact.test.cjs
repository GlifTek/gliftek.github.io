const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const test=require('node:test'),path=require('node:path');
const base=path.join(__dirname,'../')+'/',src=fs.readFileSync(base+'scripts/three-orbit.js','utf8'),combat=fs.readFileSync(base+'scripts/combat.js','utf8'),rigSrc=fs.readFileSync(base+'scripts/ambush-poses.js','utf8'),dojo=fs.readFileSync(base+'scripts/dojo.js','utf8');
const gun=p=>zlib.gunzipSync(fs.readFileSync(base+p));
const meta=JSON.parse(gun('models/metadata.json.gz')),g=meta.geometry,n=g.samples*3;
function pose(file,frame,step){
 const bytes=gun(file),cnt=bytes.length/2,arr=new Int16Array(n),out=new Int16Array(n);
 for(let f=0;f<=frame;f++){const base=f*n;for(let k=0;k<n;k++){let u=bytes[base+k]|bytes[cnt+base+k]<<8,v=(u>>>1)^-(u&1);arr[k]=v+(k>=3?arr[k-3]:0);out[k]+=arr[k]}}
 return Float32Array.from(out,x=>x*step)
}
const rest=pose('animations/idle.motion.gz',0,.00015),blinkPose=pose('animations/idle.motion.gz',46,.00015),beam=pose('animations/beam-core.motion.gz',22,.00015);
const raw=gun('models/iap.mesh.gz'),map=new Uint32Array(g.renderVertices),indices=new Uint32Array(g.indices);
for(let i=0;i<map.length;i++)map[i]=raw.readUInt32LE(i*4);for(let i=0;i<indices.length;i++)indices[i]=raw.readUInt32LE(g.renderVertices*12+i*4);
const geo={map,geometry:{groups:g.groups.map(([start,count,materialIndex])=>({start,count,materialIndex})),index:{array:indices}}};
const slice=(a,b)=>dojo.slice(dojo.indexOf(a),dojo.indexOf(b,dojo.indexOf(a)));
const script=src+'\n'+combat+'\n'+rigSrc+'\n'+fs.readFileSync(base+'scripts/graft-presentation.js','utf8')+'\n'+`
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
let victoryShot=null,victoryFrame=null,ambushRig,ambushGraft=null,graftFinish=null,graftBloom=null,ambushRoot=null,ambushDeparture=null,versusGraftStep=0,versusGraftPhase=0;
const scene=new THREE.Scene(),worldRoot=new THREE.Group(),contactShadow={position:new THREE.Vector3(),material:{opacity:1}},body={material:Array.from({length:12},()=>new THREE.MeshStandardMaterial())},hand={},bladeGroup={},closedHandMatIndex=9;scene.add(worldRoot);
let poseNow=new Float32Array(rest.length),action=null,duelMoveSeen={iap:0,graft:0},geom=geo;
const setGeo=()=>{},setArcVisible=()=>{},setWhooshVisible=()=>{},gSound=()=>{},stepEffects=()=>{},createGraftEffects=()=>{},sample=(clip,t,p)=>p.set(rest),clipData={idle:{}};
const gunzip=()=>Promise.resolve(graftBytes);
`+slice('const GD=','let gFx,gFxTime')+'\n'+slice('function vFlashFighter','function vRenderIAP')+'\n'+slice('function gFacing','function vCamera')+`
async function init(){
 await loadGraft();ambushRig=createIAPAmbushRig(THREE,rest,beam,geo,GD,blinkPose);duelControl='versus';return true;
}
function shot(s){
 vRenderGraft(s.players.graft,s,1/60);
 vRenderAmbushIAP(s.players.iap,s);
 worldRoot.updateMatrixWorld(true);graftRoot.updateMatrixWorld(true);
 const frame=sampleIAPClimb(s.ambush.stageTick),dir=gFacing(),right=new THREE.Vector3(dir.z,0,-dir.x);
 const tips=ambushRig.jointTips().map(v=>worldRoot.localToWorld(v));
 const errors=frame.tracks.map((track,i)=>{
  if(!track.planted||frame.settle||!track.to)return 0;
  const g=track.to,arm=i<2,side=i%2===0?1:-1,mesh=graftMeshes[g[2]];
  const expected=mesh.localToWorld(mesh.getVertexPosition(g[3],new THREE.Vector3()));
  expected.addScaledVector(right,side*(arm?.018:.025)).addScaledVector(dir,-.045);if(!arm)expected.y+=.018;
  return tips[i].distanceTo(expected);
 });
 // Measure the rendered eye centers on the actual original mesh, rather
 // than relying on a bone orientation when skin might still be upright.
 const eyeGroup=geo.geometry.groups.find(g=>g.materialIndex===5);
 const eyeIds=[...new Set(Array.from(geo.geometry.index.array.slice(eyeGroup.start,eyeGroup.start+eyeGroup.count),i=>geo.map[i]))];
 const centers=[new THREE.Vector3(),new THREE.Vector3()],counts=[0,0];
 for(const i of eyeIds){const k=rest[i*3]*.5514424-rest[i*3+2]*.8299025>0?1:0;centers[k].add(new THREE.Vector3().fromArray(poseNow,i*3));counts[k]++}
 for(let k=0;k<2;k++)centers[k].divideScalar(counts[k]);
 const eyes=centers[1].sub(centers[0]).normalize().applyQuaternion(worldRoot.quaternion);
 const headAxis=ambushRig.headAcross().applyQuaternion(worldRoot.quaternion),headUp=ambushRig.headUp().applyQuaternion(worldRoot.quaternion),headForward=ambushRig.headForward().applyQuaternion(worldRoot.quaternion),stemAxis=new THREE.Vector3(0,1,0).applyQuaternion(graftRig.neck.getWorldQuaternion(new THREE.Quaternion()));
 return {errors,finite:poseNow.every(Number.isFinite),floor:vIAPFloor(poseNow),position:worldRoot.position.toArray(),pose:poseNow.slice(),eyeAlignment:Math.abs(eyes.dot(stemAxis)),stemAlignment:Math.abs(headAxis.dot(stemAxis)),jawAxis:Math.abs(headUp.dot(stemAxis)),forwardAxis:Math.abs(headForward.dot(stemAxis))};
}
function expressionArea(wide){
 const p=ambushRig.expressionLipPoints(wide).map(v=>[v.x,v.y]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),h=[];
 for(const v of p){while(h.length>=2&&cross(h.at(-2),h.at(-1),v)<=0)h.pop();h.push(v)}
 const n=h.length;for(const v of p.slice().reverse()){while(h.length>n&&cross(h.at(-2),h.at(-1),v)<=0)h.pop();h.push(v)}
 return Math.abs(h.reduce((sum,v,i)=>{const q=h[(i+1)%h.length];return sum+v[0]*q[1]-v[1]*q[0]},0))/2;
}
function speechPose(face){
 const result=new Float32Array(rest.length);
 ambushRig.render(result,{stage:'victory',stageTick:300},{taunt:{blend:1,point:1,jaw:face.jaw,face}},5);
 return result;
}
function tauntPose(thumb){
 const out=new Float32Array(rest.length),hand=new Float32Array(2121*3),aim=new THREE.Vector3(.1,.95,1.5);
 ambushRig.render(out,{stage:'victory',stageTick:300},{taunt:{blend:1,point:1,thumb,jaw:0,accent:0},aim},5);
 ambushRig.renderTauntHand(hand,pointHand,thumbHand,aim,thumb);
 return {joint:ambushRig.tauntJointFrame(),hand,body:out};
}
;({init,shot,THREE,DUEL_AMBUSH,sampleIAPClimb,IAP_CLIMB_TRACKS,expressionArea,speechPose,tauntPose});
`;
const bytes=gun('models/graft.mesh.gz'),graftBytes=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const arr=n=>{const b=gun('animations/'+n);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const pointHand=arr('iap-point-hand.f32.gz'),thumbHand=arr('iap-thumb-hand.f32.gz');
const api=vm.runInNewContext(script,{console,performance,rest,beam,blinkPose,geo,graftBytes,pointHand,thumbHand,document:{querySelectorAll:()=>[]}});
const p=(id,x,z,yaw)=>({id,x,z,yaw,hp:100,step:0,stun:0,flash:0,vx:0,vz:0,move:null});
const S={tick:500,ambush:null,finish:null,winner:null,players:{iap:p('iap',0,-.72,0),graft:p('graft',0,0,0)}};

test('climb alternates right then left foot with planted periods and distinct release arcs',()=>{
 const tracks=api.IAP_CLIMB_TRACKS;
 const placements=[...tracks[2].map(g=>[g[1],2]),...tracks[3].map(g=>[g[1],3])].sort((a,b)=>a[0]-b[0]);
 assert.equal(placements.length,8);
 assert.deepEqual(placements.map(x=>x[1]),[2,3,2,3,2,3,2,3]);
 for(const k of [10,20,30,40,50,60,70,80,90]){
  const f=api.sampleIAPClimb(k);assert(f.tracks.some(x=>x.planted));
  assert(f.rise>=api.sampleIAPClimb(k-1).rise);
 }
 assert.equal(api.sampleIAPClimb(102).settle,1);
});
test('actual original skinned GRAFT and IAP meshes retain limb contact through the ladder climb',async()=>{
 await api.init();
 // Test two facings and different idle phases, with no reliance on a previous frame.
 let max=0;
 for(const yaw of [0,1.4]){
  S.players.graft.yaw=yaw;S.players.iap.yaw=yaw;
  S.players.iap.x=-.96*Math.sin(yaw);S.players.iap.z=-.96*Math.cos(yaw);
  for(let k=0;k<=102;k+=2){
   S.tick=500+k+(yaw?109:0);
   S.ambush={stage:'climb',stageTick:k,lift:k/102,vault:0};
   const x=api.shot(S);assert(x.finite);assert(x.floor>-.004,'IAP floor penetration at '+k);
   max=Math.max(max,...x.errors);
  }
 }
 assert(max<.037,'maximum planted grip error: '+max);
 // The climb ends at the exact same body-to-stem reference as the preserved bite.
 S.ambush={stage:'climb',stageTick:102,lift:1,vault:0};const end=api.shot(S);
 S.ambush={stage:'anticipate',stageTick:0,lift:1,vault:0};const next=api.shot(S);
 assert(Math.hypot(...end.position.map((x,i)=>x-next.position[i]))<.03);
});

test('ambush trapezoid mouth has approximately twice the old lip opening area',()=>{
 const ratio=api.expressionArea(true)/api.expressionArea(false);
 assert(ratio>1.9&&ratio<2.2,'mouth opening area ratio '+ratio);
});

test('the real eye line rotates 90 degrees visibly before the mouth opens',()=>{
 for(const yaw of [0,1.4]){
  S.players.graft.yaw=yaw;S.players.iap.yaw=yaw;
  const shotAt=k=>{S.tick=850+k;S.ambush={stage:'anticipate',stageTick:k,lift:1,vault:0};return api.shot(S)};
  const upright=shotAt(12),half=shotAt(23),sideways=shotAt(35);
  assert(upright.eyeAlignment<.08,'eyes start perpendicular to stem: '+upright.eyeAlignment);
  assert(half.eyeAlignment>.55&&half.eyeAlignment<.84,'eyes rotate through intermediate angle: '+half.eyeAlignment);
  assert(sideways.eyeAlignment>.99,'actual eye line rolls along stem: '+sideways.eyeAlignment);
  assert(sideways.stemAlignment>.999);
  // The closed jaw head turn should not pull the entire body around the mouth.
  assert(Math.hypot(...upright.position.map((x,i)=>x-sideways.position[i]))<.12);
 }
});

test('the original mesh head rolls across the animated stalk throughout the bite',()=>{
 for(const yaw of [0,1.4]){
  S.players.graft.yaw=yaw;S.players.iap.yaw=yaw;
  for(const [stage,k] of [['anticipate',45],['bite',0],['bite',10],['bite',19],['bite',23],['bite',33]]){
   S.tick=800+k;S.ambush={stage,stageTick:k,lift:1,vault:0};
   const x=api.shot(S);
   assert(x.finite);assert(x.eyeAlignment>.99,'the actual rendered eyes stay on the sideways line');
   assert(x.stemAlignment>.999,'head across-axis aligned with the animated stalk: '+x.stemAlignment);
   assert(x.jawAxis<.001&&x.forwardAxis<.001,'sideways bite, jaw closing direction and view both perpendicular to stalk');
   // Use actual skin points (antenna and top forehead), not just the rig axis.
   const skull=[];for(let i=0;i<rest.length;i+=3)if(rest[i+1]>.92&&i%117===0)skull.push(i);
   const dist=(v,a,b)=>Math.hypot(v[a]-v[b],v[a+1]-v[b+1],v[a+2]-v[b+2]);
   for(let j=1;j<skull.length;j++)assert(Math.abs(dist(rest,skull[0],skull[j])-dist(x.pose,skull[0],skull[j]))<.002,'rigid skull skin');
  }
 }
});

test('victory visemes reshape the original lip geometry, and the original eyelid pose moves face skin',()=>{
 const face={jaw:.26,round:0,spread:0,seal:0,teeth:0,tongue:0,blink:0};
 const neutral=api.speechPose(face),oo=api.speechPose({...face,round:1}),ee=api.speechPose({...face,spread:1}),open=api.speechPose({...face,jaw:0}),blink=api.speechPose({...face,jaw:0,blink:1});
 const lipGroup=geo.geometry.groups.find(g=>g.materialIndex===1);
 const lipIds=[...new Set(Array.from(indices.slice(lipGroup.start,lipGroup.start+lipGroup.count),v=>map[v]))];
 const width=arr=>{const x=lipIds.map(i=>arr[i*3]*.5514424-arr[i*3+2]*.8299025);return Math.max(...x)-Math.min(...x)};
 assert(width(oo)<width(neutral)*.78,'rounded OO should contract mouth corners');
 assert(width(ee)>width(neutral)*1.04,'EE should pull corners wider');
 for(const a of [neutral,oo,ee,open,blink])assert(a.every(Number.isFinite));
 let moved=0;for(let i=0;i<open.length;i+=3)if(Math.hypot(open[i]-blink[i],open[i+1]-blink[i+1],open[i+2]-blink[i+2])>.008)moved++;
 assert(moved>20,'authored eyelid skin must actually move');
});

test('self-pointing thumb bends the elbow while the wrist retains its pointing orientation relative to the forearm',()=>{
 const a=api.tauntPose(0),b=api.tauntPose(1),m=api.tauntPose(.5);
 const first=a.joint,last=b.joint;
 assert(first.elbow.distanceTo(last.elbow)<1e-6,'elbow pivot must stay fixed');
 assert(first.shoulder.distanceTo(last.shoulder)<1e-6,'upper arm unchanged');
 assert(Math.abs(first.wrist.distanceTo(first.elbow)-last.wrist.distanceTo(last.elbow))<1e-6,'forearm length preserved');
 assert(first.wrist.distanceTo(last.wrist)>.035,'wrist moves by elbow flex');
 assert(last.wrist.x*.5514424-last.wrist.z*.8299025<first.wrist.x*.5514424-first.wrist.z*.8299025,'wrist moves inward toward torso');
 const angle=first.forearm.angleTo(last.forearm);assert(angle>.25);
 const hinge=new api.THREE.Quaternion().setFromUnitVectors(first.forearm,last.forearm);
 assert(first.palmAxis.clone().applyQuaternion(hinge).angleTo(last.palmAxis)<1e-5,'no independent wrist rotation');
 assert(Math.abs(first.palmAxis.dot(first.forearm)-last.palmAxis.dot(last.forearm))<1e-6);
 for(const p of [a,b,m])assert(p.hand.every(Number.isFinite)&&p.body.every(Number.isFinite));
});
