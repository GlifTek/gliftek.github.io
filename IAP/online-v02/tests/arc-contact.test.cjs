const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../scripts/',f),'utf8');
const dojo=read('dojo.js'),slice=(a,b)=>dojo.slice(dojo.indexOf(a),dojo.indexOf(b,dojo.indexOf(a)));
const bytes=zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../models/graft.mesh.gz'))),graftBytes=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const source=read('three-orbit.js')+'\n'+read('combat.js')+'\n'+read('ko-presentation.js')+'\n'+read('graft-presentation.js')+'\n'+read('arc-contact.js')+'\n'+`
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const scene=new THREE.Scene(),createGraftEffects=()=>{},gSound=()=>{},stepEffects=()=>{},vFlashFighter=()=>{},gunzip=()=>Promise.resolve(graftBytes);
let graftFinish=null,ambushGraft=null,graftBloom=null,versusGraftStep=0,versusGraftPhase=0;
let duelMoveSeen={iap:0,graft:0};
`+slice('const GD=','let gFx,gFxTime')+'\n'+slice('function gFacing','function resetKOShot')+`
const beam=new THREE.Group(),root=new THREE.Group();root.add(beam);scene.add(root);
const shell=new THREE.Mesh(new THREE.ConeGeometry(.4,1.65),new THREE.MeshBasicMaterial());beam.add(shell);
const line=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial());beam.add(line);
const oldTarget={},oldBG=new THREE.Color(0x123456);scene.background=oldBG;
let current=oldTarget,clearColor=new THREE.Color(0x654321),alpha=.6,draws=0;
const renderer={
 shadowMap:{autoUpdate:true},autoClear:false,getRenderTarget:()=>current,setRenderTarget:t=>{current=t},
 getClearAlpha:()=>alpha,getClearColor:c=>c.copy(clearColor),setClearColor:(c,a)=>{clearColor.set(c);alpha=a},clear(){},
 render(s,c){if(c.layers.mask!==1<<ARC_TARGET_LAYER||s.overrideMaterial.depthPacking!==THREE.RGBADepthPacking||s.background!==null||current===oldTarget||this.shadowMap.autoUpdate)throw Error('Incorrect depth pass');draws++;}
};
const arcContactFX=createArcContactFX(THREE,scene,renderer,beam),electric=createGraftElectricity(THREE,scene);
async function init(){await loadGraft();duelControl='versus'}
function pose(yaw,tx,tz,t,strength){
 graftRoot.position.set(tx,0,tz);graftRoot.rotation.y=yaw;graftIdle=t;graftShock=strength;graftShockClock=t;gPose(1/60);
 const target=new THREE.Vector3(tx,.94,tz);root.position.set(tx-.75,.92,tz-.14);root.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),target.clone().sub(root.position).normalize());
 const before=draws,found=arcContactFX.update(root,1,1,Math.tan(13.5*Math.PI/180),1.65,1,true);
 electric.update(graftMeshes,strength,Math.round(t*60));
 const matrix=new THREE.Matrix4(),vec=new THREE.Vector3();let finite=true;for(let i=0;i<electric.core.count;i++){electric.core.getMatrixAt(i,matrix);finite=finite&&matrix.elements.every(Number.isFinite);}
 const m=graftMeshes[0];const a=electric.anchor(m,330,new THREE.Vector3(),.03),b=m.getVertexPosition(330,vec).applyMatrix4(m.matrixWorld);
 const dir=new THREE.Vector3(0,0,1).applyQuaternion(root.quaternion);
 return {near:found.near,cap:found.cap,coverage:found.coverage,contact:!!found.contact,count:electric.core.count,finite,offset:a.distanceTo(b),before:arcContactFX.plane.distanceToPoint(root.position),after:arcContactFX.plane.distanceToPoint(root.position.clone().addScaledVector(dir,1.8)),draws:draws-before,restored:current===oldTarget&&scene.background===oldBG&&scene.overrideMaterial===null&&renderer.shadowMap.autoUpdate&&!renderer.autoClear&&alpha===.6&&clearColor.getHex()===0x654321};
}
function shaders(){
 const get=(lib,mat)=>{const s={uniforms:{},vertexShader:THREE.ShaderLib[lib].vertexShader,fragmentShader:THREE.ShaderLib[lib].fragmentShader};mat.onBeforeCompile(s);return s};
 const b=get('basic',shell.material),l=get('basic',line.material),g=get('standard',graftMeshes[0].material);
 return {b,l,g,meshMask:graftMeshes.every(m=>m.layers.isEnabled(ARC_TARGET_LAYER)&&m.layers.isEnabled(0)),plane:shell.material.clippingPlanes.length,clipping:renderer.localClippingEnabled};
}
function off(){arcContactFX.clear();electric.clear();return {active:arcContactFX.uniforms.arcContactActive.value,count:electric.core.count,glow:arcContactFX.contactLight.intensity,visible:electric.group.visible}}
function shockTest(){
 const p=createDuelEngine({practiceFighter:'iap'});for(let i=0;i<180;i++)p.step();p.attack('iap','beam');
 let before=0,peak=0,late=0;for(let i=0;i<240;i++){p.step();const k=arcShockLevel(p.state);if(i<50)before=Math.max(before,k);peak=Math.max(peak,k);if(i>178)late=Math.max(late,k);}
 const s={tick:240,players:{iap:{move:'beam',moveTick:120,hit:true}},events:[{type:'hit',move:'beam',defender:'graft',tick:180,blocked:true}]};
 return {before,peak,late,blocked:arcShockLevel(s),miss:arcShockLevel({...s,events:[]})}
}
;({init,pose,shaders,off,shockTest});`;
const api=vm.runInNewContext(source,{console,graftBytes,document:{querySelectorAll:()=>[]}});
test('moving contact plane, exact depth pass, white skin projection, and mesh-attached electricity follow actual skinned GRAFT',async()=>{
 await api.init();
 for(const yaw of [-Math.PI/2,0,Math.PI/2,Math.PI])for(const t of [1.02,1.5,2.1]){
  const r=api.pose(yaw,.55+t,-.3,t,1);
  assert(r.contact&&r.near>0&&r.cap<1.65&&r.coverage>0,JSON.stringify(r));
  assert(r.before>0&&r.after<0&&r.draws===1&&r.restored,JSON.stringify(r));
  assert(r.count>100&&r.finite&&Math.abs(r.offset-.03)<.001,JSON.stringify(r));
 }
 const {b,l,g,meshMask,plane,clipping}=api.shaders();
 for(const shader of [b,l,g]){
  assert(shader.vertexShader.includes('modelMatrix * vec4( transformed'));
  assert(shader.fragmentShader.includes('unpackRGBAToDepth'));assert(shader.uniforms.arcContactMap);
 }
 assert(b.fragmentShader.includes('acClip.w > acSurface + 0.003) discard'));
 assert(l.fragmentShader.includes('acClip.w > acSurface + 0.003) discard'));
 assert(g.fragmentShader.includes('outgoingLight = mix(outgoingLight, vec3(3.1,3.15,3.25)'));
 assert(meshMask&&plane===1&&clipping);
 const off=api.off();assert.equal(off.active,0);assert.equal(off.count,0);assert.equal(off.glow,0);assert.equal(off.visible,false);
});
test('electricity fires on a confirmed beam hit, fades at beam end, and is weaker through Guard',()=>{
 const r=api.shockTest();assert.equal(r.before,0);assert.equal(r.peak,1);assert.equal(r.late,0);assert.equal(r.blocked,.35);assert.equal(r.miss,0);
});
