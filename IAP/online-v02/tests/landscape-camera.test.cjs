const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,'scripts',f),'utf8');
const dojo=read('dojo.js'),slice=(a,b)=>dojo.slice(dojo.indexOf(a),dojo.indexOf(b,dojo.indexOf(a)));
const unpack=p=>{const b=zlib.gunzipSync(fs.readFileSync(path.join(root,p)));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
const metadata=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'models/metadata.json.gz'))));
const assets={'graft.mesh.gz':unpack('models/graft.mesh.gz')};
for(const move of ['idle','kick','flip','uppercut']){const file=metadata.clips[move].file;assets[file]=unpack('animations/'+file)}
const script=read('three-orbit.js')+'\n'+read('combat.js')+'\n'+read('ko-presentation.js')+'\n'+read('graft-presentation.js')+'\n'+`
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const scene=new THREE.Scene(),worldRoot=new THREE.Group(),hand={visible:false};
let poseNow,handPose,duelMoveSeen={iap:0,graft:0},graftFinish=null,ambushGraft=null,graftBloom=null,versusGraftStep=0,versusGraftPhase=0;
const createGraftEffects=()=>{},gSound=()=>{},stepEffects=()=>{},vFlashFighter=()=>{},gunzip=url=>Promise.resolve(assets[url.replace('assets/','')]);
`+slice('function unpackMotion','// R10:')+'\n'+slice('function sample(clip','async function loadGeo')+'\n'+slice('const GD=','let gFx,gFxTime')+'\n'+slice('function gFacing','function resetKOShot')+'\n'+slice('const landscapeFitPool','// Reset the opening angle')+`
const clips={};
async function init(){await loadGraft();duelControl='versus';for(const m of ['idle','kick','flip','uppercut'])clips[m]=await decodeClip(metadata.clips[m],metadata.geometry.samples);poseNow=new Float32Array(metadata.geometry.samples*3)}
function measure(aspect,own,move,sec,gMove,gSec,spread=0){
 const s=createDuelEngine({practiceFighter:own}).state;s.phase='fight';s.tick=180+sec*60;
 const a=s.players.iap,b=s.players.graft;
 a.x-=spread;b.x+=spread;b.move=gMove;b.moveTick=gSec*60;
 sample(clips[move],Math.min(sec,clips[move].duration),poseNow);
 worldRoot.position.set(a.x,0,a.z);worldRoot.rotation.set(0,a.yaw-Math.atan2(GD.x,GD.z),0);
 worldRoot.updateMatrixWorld(true);vRenderGraft(b,s,1/60);
 const old=createRoundSideShot(THREE,s.players,aspect),frame=createRoundSideShot(THREE,s.players,aspect,landscapeFighterPoints());
 const cam=f=>{const c=new THREE.PerspectiveCamera(f.fov,aspect,.05,40);c.position.copy(f.position);c.lookAt(f.target);c.updateMatrixWorld(true);return c};
 const c=cam(frame),before=cam(old),p=new THREE.Vector3();
 const bounds=(camera,meshOnly=false)=>{
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  const take=()=>{p.project(camera);minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y)};
  if(!meshOnly)for(let i=0;i<poseNow.length;i+=3){p.fromArray(poseNow,i).applyMatrix4(worldRoot.matrixWorld);take()}
  for(const mesh of graftMeshes)for(let i=0;i<mesh.geometry.attributes.position.count;i++){mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);take()}
  return {minX,minY,maxX,maxY};
 };
 const after=bounds(c),oldG=bounds(before,true),newG=bounds(c,true);
 return {after,fov:frame.fov,oldFov:old.fov,scale:(newG.maxY-newG.minY)/(oldG.maxY-oldG.minY)};
}
;({init,measure,LANDSCAPE_FIGHT_ZOOM,landscapeCombatFov,THREE})`;
const api=vm.runInNewContext(script,{console,assets,metadata,document:{querySelectorAll:()=>[]}});
test('landscape zoom is explicitly 70% when fit allows it, with no portrait change',()=>{
 assert.equal(api.LANDSCAPE_FIGHT_ZOOM,1.7);
 const T=api.THREE,position=new T.Vector3(0,1,4.25),target=new T.Vector3(0,1,0);
 const fov=api.landscapeCombatFov(T,position,target,16/9,[target.clone()],50);
 assert(Math.abs(Math.tan(50*Math.PI/360)/Math.tan(fov*Math.PI/360)-1.7)<1e-10);
 assert(dojo.includes('camera.aspect>1&&!s.finish?landscapeFighterPoints():null'));
});
test('actual animated meshes stay in close landscape opening frame, with space for the HUD and floor',async()=>{
 await api.init();
 for(const aspect of [4/3,16/9,844/390,21/9]){
  for(const own of ['iap','graft',null]){
   const r=api.measure(aspect,own,'idle',.5,null,0);
   assert(r.scale>1.25,'Expected visible enlargement: '+JSON.stringify({aspect,own,r}));
   assert(r.after.minX>-.98&&r.after.maxX<.98&&r.after.minY>-.99&&r.after.maxY<.88,JSON.stringify({aspect,own,r}));
   console.log('Landscape',aspect.toFixed(2),own||'online','scale',r.scale.toFixed(2),'fov',r.oldFov.toFixed(1),'→',r.fov.toFixed(1));
  }
 }
 for(const [move,sec,gMove,gSec,spread] of [['uppercut',1.5,null,0,0],['flip',1.7,null,0,0],['kick',1.04,'thorn',.65,.2],['idle',.25,'crown',.74,.6],['idle',.5,null,0,1.3]]){
  const r=api.measure(16/9,'iap',move,sec,gMove,gSec,spread);
  assert(r.after.minX>-.99&&r.after.maxX<.99&&r.after.minY>-.99&&r.after.maxY<.88,JSON.stringify({move,gMove,spread,r}));
 }
});
