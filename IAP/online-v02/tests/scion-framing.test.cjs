const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../scripts/',f),'utf8');
const dojo=read('dojo.js'),slice=(a,b)=>dojo.slice(dojo.indexOf(a),dojo.indexOf(b,dojo.indexOf(a)));
const bytes=zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../models/graft.mesh.gz'))),graftBytes=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const script=read('three-orbit.js')+'\n'+read('combat.js')+'\n'+read('ko-presentation.js')+'\n'+read('graft-presentation.js')+'\n'+`
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.05,40),controls={target:new THREE.Vector3(0,1.14,0),update(){},enabled:true,enableDamping:true};
let victoryShot=null,victoryFrame=null,koShot=null,ambushCloseShot=null,graftFinish=null,ambushGraft=null,graftBloom=null,versusGraftStep=0,versusGraftPhase=0;
const createGraftEffects=()=>{},gSound=()=>{},stepEffects=()=>{},vFlashFighter=()=>{},gunzip=()=>Promise.resolve(graftBytes);
let duelMoveSeen={iap:0,graft:0};
`+slice('const GD=','let gFx,gFxTime')+'\n'+slice('function gFacing','function resetKOShot')+'\n'+slice('function prepareWinnerShot','function graftKOFramePoints')+'\n'+slice('function vCamera','function vHUD')+`
async function init(){await loadGraft();duelControl='versus'}
function setup(aspect,az,x,z){
 victoryShot=null;victoryFrame=null;camera.aspect=aspect;camera.fov=aspect<.85?64:42;controls.target.set(x,1.14,z);
 camera.position.copy(controls.target).add(new THREE.Vector3(Math.sin(az)*4.5,.45,Math.cos(az)*4.5));camera.lookAt(controls.target);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}
function shot(aspect,sec,az,x,z){
 const p={id:'graft',hp:100,x,z,yaw:az,move:null,step:0,vx:0,vz:0,stun:0,flash:0};
 const s={tick:500+sec*60,winner:'graft',phase:'knockout',finish:{age:DUEL_FINISH.celebrate+sec*60,defeated:{iap:true,graft:false}},players:{graft:p}};
 prepareWinnerShot(s);vRenderGraft(p,s,1/60);vCamera(s,1/60);
 const m=graftMeshes[3],attr=m.geometry.attributes.position,point=new THREE.Vector3(),lo=[Infinity,Infinity],hi=[-Infinity,-Infinity],faceLo=[Infinity,Infinity],faceHi=[-Infinity,-Infinity];
 for(let i=0;i<attr.count;i++){
  if(attr.getY(i)<1.995)continue;
  m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld).project(camera);
  const face=attr.getY(i)<2.31;
  for(let j=0;j<2;j++){const q=point.getComponent(j);lo[j]=Math.min(lo[j],q);hi[j]=Math.max(hi[j],q);if(face){faceLo[j]=Math.min(faceLo[j],q);faceHi[j]=Math.max(faceHi[j],q)}}
 }
 const aim=controls.target.clone().project(camera);
 return {lo,hi,faceLo,faceHi,aim:aim.toArray(),jaw:m.morphTargetInfluences[0],fov:camera.fov};
}
;({init,setup,shot});`;
const api=vm.runInNewContext(script,{console,graftBytes,document:{querySelectorAll:()=>[]}});
test('actual skinned talking Scion including jaw and crown remains framed throughout bow and speech on phones and desktop',async()=>{
 await api.init();let most=0,jaw=0;
 for(const aspect of [360/800,390/844,9/16,4/3,16/9,844/390])for(const az of [-1.45,.9]){
  const x=az<0?.55:-1.3,z=az<0?0:1.1;api.setup(aspect,az,x,z);
  for(const sec of [0,.5,1,1.25,1.5,1.8,1.84,1.95,2,2.1,2.4,2.8,3.15,3.8,4.2,5.7,6.5]){
   const r=api.shot(aspect,sec,az,x,z);assert(Math.abs(r.aim[0])<1e-6&&Math.abs(r.aim[1])<1e-6,'camera must look at the selected Scion shot target');
   const edge=Math.max(...r.lo.map(Math.abs),...r.hi.map(Math.abs));most=Math.max(most,edge);assert(edge<.94,JSON.stringify({aspect,sec,az,r}));const u=Math.max(0,Math.min(1,(sec-1.84)/.25)),top=.53+.16*u*u*(3-2*u);assert(r.hi[1]<top+.038,'crown intrudes into the victory header: '+JSON.stringify({aspect,sec,az,r,top}));
   if(sec>=2.1){const w=r.faceHi[0]-r.faceLo[0],h=r.faceHi[1]-r.faceLo[1];assert(w>.22&&h>.30,'speaking face is too small: '+JSON.stringify({aspect,sec,w,h}));jaw=Math.max(jaw,r.jaw)}
  }
 }
 assert(jaw>.10,'speech mouth animation must still be active');
 console.log('Maximum absolute Scion vertex NDC:',most.toFixed(3));
});
