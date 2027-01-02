(function(){'use strict';
window.__IAP_BOOT_STARTED__=true;
try{

const $=id=>document.getElementById(id),canvas=$('view'), arena=$('arena');
const actions=[...document.querySelectorAll('[data-action]')];
const label={idle:'Combat Ready',kick:'Whiplash',quickkick:'Quick Kick',quickpunch:'Quick Punch',flip:'Razor Cyclone',uppercut:'Titan Uppercut',beam:'Arc Torrent',backfist:'Backfist',axekick:'Axe Kick',capoeira:'Capoeira',reversecrescent:'Reverse Spin Crescent',taunt:'Taunt'};
const descriptions={idle:'Breathing loop',kick:'Roundhouse kick',quickkick:'Fast elastic roundhouse',quickpunch:'Fast elastic left jab',flip:'Chainsaw aerial flip',uppercut:'Superpower uppercut · energy crescent',beam:'Electric antenna sweep',backfist:'Exaggerated left backfist',axekick:'Overhead axe kick',capoeira:'Acrobatic sweeping kick',reversecrescent:'Reverse spinning crescent kick',taunt:'Personality gesture · no damage'};
let toastTimer;
function toast(msg){const e=$('toast');e.textContent=msg;e.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.hidden=true,2200)}
function fail(error){console.error(error);$('loading').hidden=true;$('entry-screen').hidden=true;$('error').hidden=false;$('error-text').textContent=error?.message||String(error)}
window.addEventListener('unhandledrejection',e=>{if(!ready)fail(e.reason)});
let granny=null,grannyPreviewMove=null,grannyPreviewTime=0,grannyIdle=0,grannyLoadError=null,grannySound=null;
let ready=false,entered=false,paused=false,renderer,scene,camera,controls,meta,body,hand,geom,handGeom,clipData={},bladeData,bladeGroup,bladeObjects=[],baseDistance=3.2;
let pointHandAsset=null,thumbHandAsset=null;
let ambushRig=null,ambushGraft=null,graftFinish=null,ambushRoot=null,ambushDeparture=null,battleVoice=null;
let koShot=null,victoryShot=null,victoryFrame=null,victoryConfetti=null,ambushCloseShot=null,fullBloomTentacles=null,graftBloom=null;
let bloomHeadMask=null,bloomPopFX=null,bloomPopPlayed=false,bloomPopLanded=false;
const clock=new THREE.Clock();const worldRoot=new THREE.Group();const offset=new THREE.Vector3();
const current=new THREE.Vector3(),temp=new THREE.Vector3(),camDelta=new THREE.Vector3(),targetDesired=new THREE.Vector3(),targetNow=new THREE.Vector3();
let action=null,queued=null,idleTime=0,poseNow,poseTmp,poseStart,handPose,firstIdle;let fxSound=null;let loadDone=0;
const totalLoad=17;
function progress(name){loadDone++;$('load-fill').style.width=Math.min(100,loadDone/totalLoad*100)+'%';$('load-text').textContent=name}
function clamp(x,min,max){return Math.max(min,Math.min(max,x))}
function smooth(x){x=clamp(x,0,1);return x*x*(3-2*x)}
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function makeTexture(w,h,draw,colorSpace=THREE.SRGBColorSpace){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');draw(x,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=colorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
function material(color,opts={}){return new THREE.MeshStandardMaterial({color,roughness:.75,...opts})}
function box(w,h,d,mat,x=0,y=0,z=0,parent=scene,cast=false,receive=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=receive;parent.add(m);return m}
// Each wall assembly is only rendered from the dojo's inward half-space.
const dojoWalls=[];
const DOJO_WALL_INNER_EDGE=-5.25; // just inside the projecting ceiling trim
function dojoWallVisible(x,z,nx,nz){return x*nx+z*nz>DOJO_WALL_INNER_EDGE}
function updateDojoWalls(){
 for(const {group,nx,nz} of dojoWalls)group.visible=dojoWallVisible(camera.position.x,camera.position.z,nx,nz);
}
function dojo(){
 const r=rng(2887);
 const wood=makeTexture(1024,1024,(ctx,w,h)=>{
  for(let j=0;j<9;j++){
   const y=j*h/9,hh=h/9;const tone=78+Math.floor(r()*20);
   const g=ctx.createLinearGradient(0,y,0,y+hh);g.addColorStop(0,'rgb('+(tone+29)+','+(tone+1)+','+(tone-20)+')');g.addColorStop(.38,'rgb('+(tone+48)+','+(tone+14)+','+(tone-6)+')');g.addColorStop(1,'rgb('+(tone+28)+','+(tone-1)+','+(tone-22)+')');ctx.fillStyle=g;ctx.fillRect(0,y,w,hh);
   for(let i=0;i<110;i++){let yy=y+r()*hh;ctx.lineWidth=.35+r()*1.2;ctx.strokeStyle='rgba('+(40+r()*60|0)+',28,12,'+(.025+r()*.12)+')';ctx.beginPath();ctx.moveTo(0,yy);for(let x=32;x<=w;x+=32)ctx.lineTo(x,yy+Math.sin(x*.012+i)*1.4+Math.sin(x*.005+i*7)*2);ctx.stroke()}
   ctx.fillStyle='rgba(20,12,5,.53)';ctx.fillRect(0,y,w,1.7);
   const joint=(j%3)*341+180;ctx.fillRect(joint,y,1.4,hh);
  }
 });wood.repeat.set(4,4);
 const frameTex=makeTexture(512,512,(x,w,h)=>{x.fillStyle='#483626';x.fillRect(0,0,w,h);for(let i=0;i<430;i++){x.strokeStyle='rgba(190,139,77,'+(.015+r()*.085)+')';x.lineWidth=1+r()*2;x.beginPath();let xx=r()*w;x.moveTo(xx,0);x.bezierCurveTo(xx+2,160,xx-4,320,xx+2,512);x.stroke()}});
 const paperTex=makeTexture(256,256,(x,w,h)=>{x.fillStyle='#eee4c4';x.fillRect(0,0,w,h);for(let i=0;i<7000;i++){let a=r()*.055;x.fillStyle='rgba(90,75,34,'+a+')';x.fillRect(r()*w,r()*h,.3+r()*2,.4+r()*1.5)}});
 const tatamiTex=makeTexture(256,256,(x,w,h)=>{x.fillStyle='#8f9970';x.fillRect(0,0,w,h);for(let j=0;j<h;j+=3){x.fillStyle=j%6?'#748566':'#a4ac83';x.globalAlpha=.35;x.fillRect(0,j,w,1)}x.globalAlpha=1;for(let i=0;i<4000;i++){x.fillStyle='rgba(55,76,42,.12)';x.fillRect(r()*w,r()*h,1+r()*2,1)}});tatamiTex.repeat.set(5,2);
 const floorMat=material(0xffffff,{map:wood,roughness:.46}), darkWood=material(0x675044,{map:frameTex,roughness:.56}), midWood=material(0xb08454,{map:frameTex,roughness:.62}), paper=material(0xfff4d7,{map:paperTex,roughness:.95,emissive:0xc3ad7b,emissiveIntensity:.16,side:THREE.FrontSide}), baseMat=material(0x554438,{roughness:.81}), tatami=material(0xadb18a,{map:tatamiTex,roughness:.98}), border=material(0x343f32);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(12,12),floorMat);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 box(12,.15,12,darkWood,0,-.08,0);
 // Quiet tatami perimeter and the low wooden entrance threshold.
 for (let i=0;i<4;i++){
  const wall=new THREE.Group(),floorTrim=new THREE.Group(),angle=i*Math.PI/2;
  wall.name='Dojo interior wall '+(i+1);wall.rotation.y=floorTrim.rotation.y=angle;scene.add(wall,floorTrim);
  dojoWalls.push({group:wall,nx:Math.sin(angle),nz:Math.cos(angle)});
  // The tatami and its floor edging are not wall surfaces; keep them visible.
  box(12,.04,.72,tatami,0,.023,-5.56,floorTrim,false,true);
  box(12,.05,.065,border,0,.027,-5.20,floorTrim);
  box(12,.24,.18,darkWood,0,.12,-5.94,wall);
  box(12,.20,.25,darkWood,0,3.25,-5.94,wall);
  box(12,.44,.19,baseMat,0,3.65,-5.94,wall);
  // Backlit shoji windows in repeated sliding-door bays, with substantial timber posts.
  for(let b=0;b<7;b++){
   const cx=(b-3)*1.66;
   // Shoji paper is a true one-sided plane with its normal toward the room.
   const panel=new THREE.Mesh(new THREE.PlaneGeometry(1.55,2.79),paper);panel.position.set(cx,1.72,-5.9275);panel.receiveShadow=true;wall.add(panel);
   box(.105,3.17,.21,darkWood,cx-.81,1.68,-5.87,wall,false);
   box(.06,2.76,.09,midWood,cx+.79,1.72,-5.89,wall);
   for(let j=0;j<4;j++)box(.031,2.78,.069,midWood,cx+(-.48+j*.32),1.72,-5.89,wall);
   for(let j=0;j<6;j++)box(1.56,.031,.071,midWood,cx,.54+j*.43,-5.89,wall);
   box(1.57,.13,.13,midWood,cx,.33,-5.88,wall);
   box(1.57,.11,.13,midWood,cx,3.10,-5.88,wall);
  }
  box(.18,3.5,.22,darkWood,5.88,1.76,-5.87,wall);
  box(.18,3.5,.22,darkWood,-5.88,1.76,-5.87,wall);
  // Upper sills and inner ceiling perimeter, open above the orbitable training area.
  box(12,.15,.48,darkWood,0,3.91,-5.75,wall);
  box(12,.08,.75,midWood,0,4.03,-5.66,wall);
 }
 // Raised tokonoma alcove on the far wall, a simple original ink scroll and plant.
 box(3.22,.20,.88,darkWood,0,.12,-5.15,scene,true);
 box(2.96,.035,.73,midWood,0,.23,-5.14);
 const backWall=dojoWalls[0].group;
 const alcove=material(0x756e57);box(2.85,2.52,.15,alcove,0,1.72,-5.86,backWall);
 box(.14,2.66,.26,darkWood,-1.55,1.65,-5.69,backWall);box(.14,2.66,.26,darkWood,1.55,1.65,-5.69,backWall);box(3.22,.15,.3,darkWood,0,3.02,-5.69,backWall);
 const scrollTex=makeTexture(512,768,(x,w,h)=>{
  const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#ede4c6');g.addColorStop(1,'#cbbf9c');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.fillStyle='#262c25';x.font='bold 285px "Noto Serif CJK JP","Yu Mincho",serif';x.textAlign='center';x.textBaseline='middle';x.fillText('道',w/2,h*.48);
  x.strokeStyle='#646650';x.lineWidth=3;x.beginPath();x.moveTo(60,h*.74);x.lineTo(w-60,h*.74);x.stroke();x.fillStyle='#a74331';x.fillRect(w*.68,h*.78,27,27);
 });
 const scroll=new THREE.Mesh(new THREE.PlaneGeometry(.62,.93),material(0xffffff,{map:scrollTex,roughness:1,side:THREE.FrontSide}));scroll.position.set(0,2.16,-5.66);backWall.add(scroll);
 box(.70,.05,.045,darkWood,0,2.65,-5.64,backWall);box(.69,.048,.045,darkWood,0,1.66,-5.64,backWall);
 const clay=material(0x343b32,{roughness:.46});const pot=new THREE.Mesh(new THREE.CylinderGeometry(.16,.11,.19,18),clay);pot.position.set(.93,.33,-5.14);scene.add(pot);
 const leafMat=material(0x59734a);for(let i=0;i<10;i++){
  const ang=r()*6.28,l=.28+r()*.23;const stem=new THREE.Mesh(new THREE.CylinderGeometry(.008,.011,l,5),leafMat);const start=new THREE.Vector3(.93,.41,-5.14),end=new THREE.Vector3(.93+Math.cos(ang)*l*.33,.41+l,-5.14+Math.sin(ang)*l*.33);stem.position.copy(start).lerp(end,.5);stem.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(start).normalize());scene.add(stem);
  const leaf=new THREE.Mesh(new THREE.SphereGeometry(.085,8,5),leafMat);leaf.scale.set(1,.25,.4);leaf.rotation.y=ang;leaf.position.copy(end);scene.add(leaf)
 }
 // Window-like light pools, open overhead to avoid blocking a full orbit.
 const hemi=new THREE.HemisphereLight(0xfff3da,0x49413a,2.1);scene.add(hemi);
 const key=new THREE.DirectionalLight(0xffdeb1,3.4);key.position.set(-3.4,5.8,2.3);key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.camera.near=.1;key.shadow.camera.far=16;key.shadow.normalBias=.025;key.shadow.bias=-.0002;key.shadow.radius=3;scene.add(key);
 const fill=new THREE.DirectionalLight(0xc6def1,1.0);fill.position.set(4,3,-3);scene.add(fill);
 const rim=new THREE.DirectionalLight(0xf4c98b,.75);rim.position.set(-3,2,-4);scene.add(rim);
 // soft contact shadow under IAP, in addition to dynamic geometry shadows.
 const sh=makeTexture(128,128,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);g.addColorStop(0,'rgba(0,0,0,.65)');g.addColorStop(.45,'rgba(0,0,0,.30)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,w,h)});
 contactShadow=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.1),new THREE.MeshBasicMaterial({map:sh,transparent:true,depthWrite:false,opacity:.65}));contactShadow.rotation.x=-Math.PI/2;contactShadow.position.y=.006;scene.add(contactShadow);
}
let contactShadow;
const assetFiles={"assets/iap-thumb-hand.f32.gz":"online-v02/animations/iap-thumb-hand.f32.gz?v=taunt1","assets/iap-point-hand.f32.gz":"online-v02/animations/iap-point-hand.f32.gz?v=taunt1","assets/iap-victory-taunt.mp3":"online-v02/audio/iap-victory-taunt.mp3?v=cute2","assets/announce-fight.mp3":"online-v02/audio/announce-fight.mp3?v=arcade-hud2","assets/announce-iap.mp3":"online-v02/audio/announce-iap.mp3?v=arcade-hud2","assets/graft-victory-taunt.mp3":"online-v02/audio/graft-victory-taunt.mp3?v=bloom1","assets/announce-graft.mp3":"online-v02/audio/announce-graft.mp3?v=graft-phonemes3","assets/ambush-crunch.mp3":"online-v02/audio/ambush-crunch.mp3?v=chomp1","assets/ambush-ah.mp3":"online-v02/audio/ambush-ah.mp3","assets/graft-ko-cry.mp3":"online-v02/audio/graft-ko-cry.mp3","assets/blades.json":"online-v02/effects/blades.json.gz","assets/dojo-groove.mp3":"online-v02/audio/dojo-groove.mp3","assets/flip.motion.gz":"online-v02/animations/flip.motion.gz","assets/flip.mp3":"online-v02/audio/flip.mp3","assets/iap.mesh":"online-v02/models/iap.mesh.gz","assets/idle.motion.gz":"online-v02/animations/idle.motion.gz","assets/kick.motion.gz":"online-v02/animations/kick.motion.gz","assets/kick.mp3":"online-v02/audio/kick.mp3","assets/left-hand.mesh":"online-v02/models/left-hand.mesh.gz","assets/metadata.json":"online-v02/models/metadata.json.gz","assets/normal.webp":"online-v02/textures/normal.webp","assets/skin.webp":"online-v02/textures/skin.webp","assets/uppercut-left.motion.gz":"online-v02/animations/uppercut-left.motion.gz","assets/uppercut.motion.gz":"online-v02/animations/uppercut.motion.gz","assets/uppercut.mp3":"online-v02/audio/uppercut.mp3","assets/beam-core.motion.gz":"online-v02/animations/beam-core.motion.gz","assets/arc-torrent.mp3":"online-v02/audio/arc-torrent.mp3","assets/arc-motion.json":"online-v02/effects/arc-motion.json.gz","assets/neck-transition.gz":"online-v02/animations/neck-transition.gz","assets/graft.mesh.gz":"online-v02/models/graft.mesh.gz"};
async function readAsset(url,kind){
 const file=assetFiles[url];if(!file)throw Error('Unknown dojo asset: '+url);
 const response=await fetch(file,{cache:'default'});
 if(!response.ok)throw Error('Could not load '+url+' (HTTP '+response.status+')');
 const bytes=await response.arrayBuffer();
 if(kind==='json')return JSON.parse(new TextDecoder().decode(bytes));
 return bytes;
}
async function json(url){return JSON.parse(new TextDecoder().decode(await gunzip(url)))}
async function binary(url){return readAsset(url,'binary')}
async function gunzip(url){const raw=await binary(url);const sig=new Uint8Array(raw,0,2);if(sig[0]===31&&sig[1]===139){if(typeof DecompressionStream==='undefined')throw Error('This browser does not support compressed game assets. Update your browser.');return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}return raw}
// Motion compression R06: gzip of byte-shuffled zigzag spatial deltas, then the original frame delta.
function unpackMotion(buffer,stride){
 const bytes=new Uint8Array(buffer),n=bytes.length/2;
 if(bytes.length%2||n%stride)throw Error('Invalid packed motion size');
 const q=new Int16Array(n);
 for(let base=0;base<n;base+=stride){
  for(let i=base;i<base+stride;i++){
   const u=bytes[i]|(bytes[n+i]<<8),r=(u>>>1)^-(u&1);
   q[i]=r+(i>=base+3?q[i-3]:0);
  }
 }
 return q;
}
async function decodeClip(config,samples,file=config.file){const b=await gunzip('assets/'+file),stride=samples*3,q=unpackMotion(b,stride);
 if(q.length!==config.frames*stride)throw Error('Animation data size mismatch: '+file);
 for(let i=stride;i<q.length;i++)q[i]+=q[i-stride];
 return {q,stride,frames:config.frames,fps:config.fps,duration:config.duration,step:config.step,travel:new THREE.Vector3(...config.travel),config}
}
// R10: blend the approved, baked neck contact correction into the edges
// of the existing animations without changing the core attack poses or timing.
function applyNeckEdges(clip,delta,leadingHold,leadingEnd,trailingStart,trailingHold,last=delta,firstFrame=0,lastFrame=clip.frames-1){
 const qs=clip.q,st=clip.stride;
 for(let f=firstFrame;f<=lastFrame;f++){
  const lead=f<=leadingHold?1:f<leadingEnd?1-smooth((f-leadingHold)/(leadingEnd-leadingHold)):0;
  const tail=f>=trailingHold?1:f>trailingStart?smooth((f-trailingStart)/(trailingHold-trailingStart)):0;
  if(!lead&&!tail)continue;
  const at=f*st;
  for(let k=0;k<st;k++)qs[at+k]+=Math.round(delta[k]*lead+last[k]*tail);
 }
}
function sample(clip,t,out){const f=clamp(t*clip.fps,0,clip.frames-1),i=Math.floor(f),j=Math.min(i+1,clip.frames-1),u=f-i,off=i*clip.stride,off2=j*clip.stride,a=clip.q,st=clip.step;for(let k=0;k<out.length;k++)out[k]=(a[off+k]+(a[off2+k]-a[off+k])*u)*st;return out}
async function loadGeo(g,materials){
 const a=await gunzip('assets/'+g.file),v=new Uint32Array(a,0,g.renderVertices),uv=new Float32Array(a,g.renderVertices*4,g.renderVertices*2),ind=new Uint32Array(a,g.renderVertices*12,g.indices);
 const pos=new Float32Array(g.renderVertices*3),norm=new Float32Array(pos.length),geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('normal',new THREE.BufferAttribute(norm,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.setIndex(new THREE.BufferAttribute(ind,1));
 for(let gg of g.groups)geometry.addGroup(...gg);
 const mesh=new THREE.Mesh(geometry,materials);mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;
 // Compute area-weighted normals in the original welded vertex topology.
 // Render vertices duplicated only for UV/material seams share the result.
 const tris=new Uint32Array(ind.length);for(let i=0;i<ind.length;i++)tris[i]=v[ind[i]]*3;
 return {geometry,mesh,map:v,pos,norm,tris,weldedNormals:new Float32Array(g.samples*3),samples:g.samples}
}
function setGeo(g,pose){
 const map=g.map,p=g.pos,N=g.weldedNormals,T=g.tris;N.fill(0);
 for(let k=0;k<T.length;k+=3){
  const i=T[k],j=T[k+1],l=T[k+2],ax=pose[j]-pose[i],ay=pose[j+1]-pose[i+1],az=pose[j+2]-pose[i+2],bx=pose[l]-pose[i],by=pose[l+1]-pose[i+1],bz=pose[l+2]-pose[i+2];
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
  N[i]+=x;N[i+1]+=y;N[i+2]+=z;N[j]+=x;N[j+1]+=y;N[j+2]+=z;N[l]+=x;N[l+1]+=y;N[l+2]+=z;
 }
 for(let i=0;i<N.length;i+=3){const len=Math.hypot(N[i],N[i+1],N[i+2]);if(len>1e-16){N[i]/=len;N[i+1]/=len;N[i+2]/=len}}
 const nr=g.norm;for(let i=0,j=0;i<map.length;i++,j+=3){const n=map[i]*3;p[j]=pose[n];p[j+1]=pose[n+1];p[j+2]=pose[n+2];nr[j]=N[n];nr[j+1]=N[n+1];nr[j+2]=N[n+2]}
 g.geometry.attributes.position.needsUpdate=true;g.geometry.attributes.normal.needsUpdate=true
}
function bladeMesh(){
 const outline=[[-.034,-.116],[.012,-.121],[.059,-.112],[.039,-.080],[.088,-.064],[.044,-.029],[.102,-.013],[.049,.021],[.092,.041],[.036,.073],[.061,.094],[.014,.116],[-.038,.105],[-.056,.065],[-.049,.026],[-.058,-.020],[-.052,-.068]];
 const shape=new THREE.Shape();outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
 const geo=new THREE.ExtrudeGeometry(shape,{depth:.038,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2,steps:1});geo.translate(0,0,-.019);
 const steel=material(0xb5c5cf,{metalness:.85,roughness:.28,emissive:0x25404a,emissiveIntensity:.25}), edge=new THREE.MeshBasicMaterial({color:0x80e8ff});
 const group=new THREE.Group();group.add(new THREE.Mesh(geo,steel));
 const linePoints=outline.map(([x,y])=>new THREE.Vector3(x,y,.023));linePoints.push(linePoints[0].clone());
 const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePoints),new THREE.LineBasicMaterial({color:0x9feeff}));group.add(line);
 const center=new THREE.Mesh(new THREE.BoxGeometry(.013,.145,.004),edge);center.position.set(-.012,0,.024);group.add(center);
 const core=new THREE.Mesh(new THREE.BoxGeometry(.027,.15,.037),material(0x223238,{metalness:.75,roughness:.28}));group.add(core);group.add(center);
 const light=makeTexture(64,64,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(132,235,255,.67)');g.addColorStop(1,'rgba(0,156,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h)});
 const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:light,color:0x93f1ff,transparent:true,opacity:.44,depthWrite:false,blending:THREE.AdditiveBlending}));glow.scale.set(.26,.26,.26);group.add(glow);
 return group
}
// Arc Torrent: genuine 3D cone, white core, plasma shells, moving lightning
// and blue illumination. The entire emitter pose is sampled from the approved attack.
let arcData=null,arcRoot,arcDischarge,arcCharge,arcCore,arcAura,arcStreaks=[],arcMotes,arcLights=[],arcFlash;
let arcContactFX=null,graftElectricity=null;
const arcOrigin=new THREE.Vector3(),arcDirection=new THREE.Vector3(),arcZ=new THREE.Vector3(0,0,1);
let arcStrength=0,arcChargeStrength=0,arcCue=0,arcCameraAngle=null,arcCameraManual=false;
const ARC_LEN=1.65,ARC_SLOPE=Math.tan(13.5*Math.PI/180);
function arcShell(ratio,color,opacity,additive,rough){
 const rings=24,segments=36,positions=[],indices=[];
 for(let i=0;i<=rings;i++){
  const z=ARC_LEN*i/rings;
  for(let j=0;j<segments;j++){
   const phi=j/segments*Math.PI*2,r=(.022+ARC_SLOPE*z)*ratio*(1+(i===0?0:rough*(.6*Math.sin(phi*7+z*26)+.4*Math.cos(phi*11-z*34))));
   positions.push(r*Math.cos(phi),r*Math.sin(phi),z);
  }
 }
 for(let i=0;i<rings;i++)for(let j=0;j<segments;j++){
  const a=i*segments+j,b=i*segments+(j+1)%segments,c=b+segments,d=a+segments;indices.push(a,b,c,a,c,d);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);
 const mat=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,toneMapped:false});
 const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;return mesh;
}
function arcLine(points,color,opacity,parent){
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(points*3),3).setUsage(THREE.DynamicDrawUsage));
 const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
 line.frustumCulled=false;line.renderOrder=9;parent.add(line);return line;
}
function createArcTorrent(){
 arcRoot=new THREE.Group();arcRoot.visible=false;worldRoot.add(arcRoot);
 arcDischarge=new THREE.Group();arcCharge=new THREE.Group();arcRoot.add(arcDischarge,arcCharge);
 for(const cfg of [[1.18,0x1677ff,.20,true,.09],[1,0x0069eb,.30,false,.065],[.72,0x147dfb,.40,false,.07],[.42,0x55d9ff,.54,true,.12],[.28,0xdaf9ff,1,false,.15]]){
  const m=arcShell(...cfg);m.userData.baseOpacity=cfg[2];arcDischarge.add(m);
 }
 for(let j=0;j<22;j++){let line=arcLine(j<14?15:9,j%4===0?0x6cbcff:0xe6fbff,j<14?.98:.78,arcDischarge);arcStreaks.push(line)}
 arcMotes=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xa9eaff,transparent:true,opacity:.86,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
 arcMotes.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(40*6),3).setUsage(THREE.DynamicDrawUsage));arcMotes.frustumCulled=false;arcDischarge.add(arcMotes);
 arcCore=new THREE.Mesh(new THREE.SphereGeometry(.029,16,10),new THREE.MeshBasicMaterial({color:0xeafcff,toneMapped:false}));arcCharge.add(arcCore);
 const tex=makeTexture(128,128,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.12,'rgba(170,240,255,.94)');g.addColorStop(.34,'rgba(40,155,255,.65)');g.addColorStop(1,'rgba(0,90,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h)});
 arcFlash=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,color:0xffffff,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));arcFlash.scale.set(.26,.26,1);arcCharge.add(arcFlash);
 for(let j=0;j<9;j++){let line=arcLine(4,0xbaf4ff,1,arcCharge);line.userData.spark=j;arcStreaks.push(line)}
 for(const [z,power] of [[.015,1.7],[.45,12],[1.1,18]]){
  let light=new THREE.PointLight(0x248bff,0,2.8,2);light.position.z=z;light.userData.power=power;light.userData.baseZ=z;arcRoot.add(light);arcLights.push(light)
 }
 arcContactFX=createArcContactFX(THREE,scene,renderer,arcDischarge);
}
function setArcVisible(on){
 if(!arcRoot)return;
 arcRoot.visible=on;if(!on){arcStrength=0;arcChargeStrength=0;arcLights.forEach(l=>l.intensity=0);arcContactFX?.clear()}
}
function arcLoadSample(t){
 const frame=clamp(t*24,0,arcData.length-1),i=Math.floor(frame),j=Math.min(i+1,arcData.length-1),u=frame-i,a=arcData[i],b=arcData[j];
 const m=k=>a[k]+(b[k]-a[k])*u;
 arcOrigin.set(m(0),m(1),m(2));arcDirection.set(m(3),m(4),m(5)).normalize();
 arcStrength=m(6);arcChargeStrength=m(7);
}
function updateArc(t){
 if(!action||action.name!=='beam'||!arcData){setArcVisible(false);return;}
 arcLoadSample(t);
 const show=arcStrength>.0005||arcChargeStrength>.0005;arcRoot.visible=show;if(!show){arcLights.forEach(l=>l.intensity=0);arcContactFX?.clear();return;}
 arcRoot.position.copy(arcOrigin).addScaledVector(action.correction,smooth(t/action.clip.duration));
 arcRoot.quaternion.setFromUnitVectors(arcZ,arcDirection);
 const f=t*24,pulse=.98+.035*Math.sin(f*2.7)+.022*Math.cos(f*4.1),s=arcStrength;
 const width=pulse*Math.sqrt(Math.max(.08,s)),length=Math.max(.001,Math.min(1,s*1.25));
 arcDischarge.visible=s>.0005;arcDischarge.scale.set(width,width,length);
 arcCharge.visible=arcChargeStrength>.0005;
 const ch=Math.pow(Math.max(.02,arcChargeStrength),.65);
 arcCharge.scale.setScalar(ch*(.97+.09*Math.sin(f*3.1)));arcFlash.material.opacity=.85*arcChargeStrength;
 // A seeded pattern changes as time advances rather than presenting a static bolt.
 const r=rng((Math.floor(f)*479+71583)>>>0);
 for(let j=0;j<arcStreaks.length;j++){
  const line=arcStreaks[j],p=line.geometry.attributes.position,n=p.count;
  let phi=r()*Math.PI*2;const spark=line.userData.spark!==undefined;
  const start=spark?-.005:j<14?.015+r()*.29:.01,end=spark?.10:Math.min(ARC_LEN,start+.65+r()*.95);
  for(let k=0;k<n;k++){
   const u=k/(n-1),z=start+(end-start)*u;
   let rr=spark?[.015,.055,.071,.11][k]:(.022+ARC_SLOPE*z)*(j<14?.82+r()*.42:.47+r()*.44);
   const a=phi+(spark?.17*k:.95*u)+(r()-.5)*.65;
   p.setXYZ(k,rr*Math.cos(a),rr*Math.sin(a),z);
  }
  p.needsUpdate=true;line.visible=spark?arcChargeStrength>.01:(s>.001&&(j+Math.floor(f)*3)%11>1);
 }
 const p=arcMotes.geometry.attributes.position;
 for(let k=0;k<40;k++){
  const z=.04+r()*1.39,phi=r()*Math.PI*2,rr=(.022+ARC_SLOPE*z)*(.8+r()*.65),x=rr*Math.cos(phi),y=rr*Math.sin(phi);
  p.setXYZ(k*2,x,y,z);p.setXYZ(k*2+1,x,y,z+.018+r()*.053);
 }
 p.needsUpdate=true;
 const contact=arcContactFX?.update(arcRoot,width,length,ARC_SLOPE,ARC_LEN,s,duelControl==='versus'&&graftRoot.visible);
 arcLights.forEach((l,i)=>{
  l.position.z=contact?.contact&&i>0?Math.min(l.userData.baseZ,Math.max(.015,contact.near-.065)):l.userData.baseZ;
  l.intensity=l.userData.power*(i===0?Math.max(s,arcChargeStrength):s)*(1+.10*Math.sin(f*2.03))*(contact?.contact&&i>0?.44:1);
 });
}

// Titan Uppercut: R02 approved 3D golden crescent, with the enlarged inward
// profile. Sampled from the actual right-fist trajectory, not a sprite.
const WHOOSH_PATH={"frames":[30,31,32,33,34,35,38],"path":[[0.3695394,0.4595651,0.4106295,0.1291616,-0.9894122,0.0661872,0.0],[0.3817249,0.4605585,0.4016996,0.1160963,-0.9905031,0.0736565,0.0087776],[0.3976216,0.4613146,0.3898928,0.1014426,-0.9914566,0.081996,0.0202663],[0.4165538,0.4619769,0.375762,0.0969926,-0.9916898,0.0845207,0.0339682],[0.4378458,0.4626891,0.3598604,0.0986006,-0.9916085,0.0836089,0.0493807],[0.4608219,0.4635945,0.3427409,0.1048428,-0.9912606,0.0800645,0.0660009],[0.4848065,0.4648368,0.3249566,0.1154748,-0.9905493,0.074011,0.0833268],[0.5091237,0.4665594,0.3070605,0.1310256,-0.989238,0.065119,0.10086],[0.533098,0.468906,0.2896057,0.1528221,-0.986854,0.0525792,0.1181068],[0.5560536,0.4720199,0.2731452,0.1833504,-0.9824291,0.0348638,0.1345828],[0.5773148,0.4760448,0.2582321,0.2271219,-0.9738234,0.009147,0.149819],[0.5962059,0.4811241,0.2454192,0.2926023,-0.955762,-0.0300506,0.1633766],[0.6120513,0.4874015,0.2352599,0.3554101,-0.9321955,-0.0685223,0.1748801],[0.626063,0.4938362,0.2273429,0.3683912,-0.9265108,-0.0765876,0.1849288],[0.6397493,0.4996095,0.2208034,0.3618075,-0.9294301,-0.072492,0.1943384],[0.6528791,0.5051978,0.2155135,0.3824829,-0.9200085,-0.0853892,0.2031616],[0.6652215,0.5110771,0.2113458,0.4354199,-0.8923399,-0.1189076,0.2114478],[0.6765451,0.5177239,0.2081723,0.5220885,-0.8346354,-0.1755206,0.2192794],[0.686619,0.5256144,0.2058654,0.6334355,-0.7315035,-0.2523134,0.2268178],[0.6952119,0.5352247,0.2042974,0.7442175,-0.577309,-0.3359385,0.2343471],[0.7020929,0.5470313,0.2033405,0.8246848,-0.3929358,-0.4068125,0.2422892],[0.7070306,0.5615104,0.202867,0.8645268,-0.2157269,-0.4539332,0.2511626],[0.7097942,0.5791382,0.2027492,0.8745108,-0.0703065,-0.4798832,0.2615076],[0.7101522,0.600391,0.2028593,0.8694845,0.0392142,-0.4924013,0.2738312],[0.7078737,0.6257451,0.2030697,0.8585247,0.1225028,-0.4979242,0.2885903],[0.7028607,0.6570494,0.2042267,0.8468007,0.1822303,-0.4997206,0.3069829],[0.6953028,0.6949607,0.2070083,0.8371205,0.2221332,-0.4998861,0.3294531],[0.6854006,0.7381676,0.2110339,0.8292843,0.2506059,-0.499484,0.3552581],[0.6733547,0.7853585,0.2159234,0.8224499,0.2733698,-0.4988437,0.383637],[0.6593657,0.835222,0.2212963,0.8160202,0.2933674,-0.4980427,0.4138233],[0.643634,0.8864462,0.2267722,0.8095106,0.3124368,-0.4970671,0.4450521],[0.6263603,0.9377199,0.2319708,0.8024371,0.3320107,-0.4958463,0.4765648],[0.6077452,0.9877316,0.2365117,0.7941983,0.353515,-0.4942431,0.507615],[0.5879892,1.0351694,0.2400145,0.7839029,0.3787169,-0.492006,0.5374767],[0.5672929,1.0787219,0.2420988,0.7700251,0.4102273,-0.4886459,0.565459],[0.5458568,1.1170776,0.2423843,0.7495899,0.4524553,-0.4831141,0.590934],[0.5238817,1.1489247,0.2404906,0.7171543,0.5116071,-0.4732313,0.6133936],[0.5000546,1.1753454,0.2359667,0.6732246,0.580323,-0.458251,0.6341865],[0.4733216,1.1984586,0.2289408,0.6253207,0.6442402,-0.4403733,0.655076],[0.4442709,1.218509,0.2199008,0.5750883,0.7018637,-0.4203103,0.6762011],[0.413491,1.235741,0.2093346,0.5238363,0.7527344,-0.3987311,0.6975502],[0.3815702,1.2503992,0.1977304,0.472774,0.7967933,-0.3763045,0.7189973],[0.3490969,1.2627285,0.1855761,0.4229213,0.8343121,-0.3536396,0.7403327],[0.3166595,1.2729732,0.1733598,0.3750697,0.8657922,-0.3312499,0.7612877],[0.2848462,1.2813776,0.1615694,0.3298096,0.8918535,-0.3095528,0.7815523],[0.2542456,1.2881866,0.1506929,0.2875524,0.9131629,-0.2888722,0.8007902],[0.225446,1.2936447,0.1412185,0.248567,0.930382,-0.269451,0.8186501],[0.1990356,1.2979963,0.1336339,0.2130772,0.9441115,-0.2514988,0.8347793],[0.175603,1.3014864,0.1284273,0.1482859,0.9645988,-0.2180839,0.8488423],[0.1545494,1.3029737,0.1254012,0.0158791,0.9889575,-0.1473463,0.8612041],[0.1348518,1.3014657,0.1238973,-0.1412354,0.988201,-0.0592563,0.8726906],[0.1164626,1.2974291,0.1237129,-0.2739966,0.9615465,0.0188216,0.8836064],[0.0993338,1.2913301,0.1246452,-0.3779625,0.9221324,0.0825605,0.8941617],[0.0834176,1.2836359,0.1264915,-0.4553316,0.8805255,0.1317121,0.9044667],[0.0686661,1.2748127,0.129049,-0.5106264,0.8432507,0.1678957,0.9145419],[0.0550316,1.2653272,0.1321148,-0.5480109,0.8139159,0.1929379,0.9243342],[0.0424661,1.2556462,0.1354863,-0.5702103,0.7947152,0.2080576,0.933736],[0.0309219,1.2462362,0.1389606,-0.5779622,0.7876716,0.2133848,0.9426025],[0.020351,1.2375637,0.142335,-0.5691559,0.7956594,0.207335,0.9507676],[0.0107058,1.2300954,0.1454067,-0.5364905,0.8233415,0.1851669,0.9580607],[0.0019383,1.224298,0.1479729,-0.4996017,0.8512371,0.1606037,0.9643336],[-0.0055123,1.2196296,0.1504266,-0.5101749,0.8435835,0.1675963,0.9696258],[-0.0113144,1.2152369,0.1532393,-0.5582689,0.8052179,0.1999001,0.9741492],[-0.0156769,1.211118,0.1563255,-0.6077723,0.7588159,0.2341182,0.9780608],[-0.0188091,1.2072716,0.1595998,-0.6564556,0.7047944,0.2689439,0.9815068],[-0.02092,1.2036963,0.1629771,-0.7014974,0.6452878,0.3024982,0.9846098],[-0.0222189,1.2003902,0.1663718,-0.7398687,0.5848718,0.3324444,0.9874583],[-0.0229147,1.1973524,0.1696987,-0.7689691,0.5307797,0.3563136,0.9901012],[-0.0232166,1.1945809,0.1728723,-0.7868596,0.4926603,0.3716689,0.9925503],[-0.0233338,1.1920745,0.1758074,-0.791518,0.4819677,0.3757746,0.9947891],[-0.0234753,1.1898319,0.1784185,-0.7786663,0.5106608,0.3645606,0.9967863],[-0.0238503,1.187851,0.1806204,-0.7382386,0.5876646,0.3311405,0.9985172],[-0.0246679,1.186131,0.1823276,-0.7057947,0.6390238,0.3057817,1.0]],"view":[0.4849985,0.1212496,0.8660687],"exactPeakFist":[-0.0246679,1.186131,0.1823276]};
const whooshView=new THREE.Vector3(...WHOOSH_PATH.view).normalize();
const whooshEndRef=new THREE.Vector3(...WHOOSH_PATH.exactPeakFist);
let whooshRoot,whooshRibbons=[],whooshFragments,whooshLights=[],whooshFistIDs=[];
let whooshOpacity=0,whooshReveal=0,whooshCue=0;
const whooshFist=new THREE.Vector3(),whooshTip=new THREE.Vector3(),whooshBounds=new THREE.Box3();
const WHOOSH_RINGS=73,WHOOSH_COLS=7;
function whooshColor(stops,v){
 let k=0;while(k<stops.length-2&&v>stops[k+1][0])k++;
 const a=stops[k],b=stops[k+1],f=clamp((v-a[0])/(b[0]-a[0]),0,1);
 return new THREE.Color(a[1]).lerp(new THREE.Color(b[1]),f);
}
const whooshGold=[[0,0xff511f],[.12,0xff8a40],[.34,0xffbb6b],[.48,0xffdf9b],[.65,0xffc365],[.88,0xff8741],[1,0xff4921]];
const whooshWhite=[[0,0xffcd75],[.3,0xfff8df],[.72,0xfffff4],[1,0xffd683]];
const whooshEdge=[[0,0xff6b27],[.5,0xffd581],[1,0xff732e]];
function makeWhooshRibbon(kind,range,palette,alpha,order,additive=false,dist=0){
 const n=WHOOSH_RINGS,c=WHOOSH_COLS,g=new THREE.BufferGeometry(),pos=new Float32Array(n*c*3),colors=new Float32Array(n*c*3),inds=[];
 for(let i=0;i<n;i++)for(let j=0;j<c;j++){const clr=whooshColor(palette,j/(c-1));clr.toArray(colors,3*(i*c+j));}
 for(let i=0;i<n-1;i++)for(let j=0;j<c-1;j++){const a=i*c+j;inds.push(a,a+1,a+c+1,a,a+c+1,a+c)}
 g.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.setIndex(inds);
 const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false,depthTest:true,toneMapped:false,opacity:0,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending});
 const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=order;mesh.name='Titan Uppercut | '+kind;
 whooshRoot.add(mesh);whooshRibbons.push({mesh,kind,range,alpha,dist});return mesh;
}
function createTitanWhoosh(){
 whooshRoot=new THREE.Group();whooshRoot.name='Titan Uppercut | golden crescent';whooshRoot.visible=false;worldRoot.add(whooshRoot);
 // Outer halo is subtle; the opaque-like orange crescent and white core remain distinct.
 makeWhooshRibbon('halo',[0,1],[[0,0x9c2803],[.5,0xff7f1c],[1,0xc83a06]],.15,7,true);
 makeWhooshRibbon('main',[0,1],whooshGold,1,8);
 makeWhooshRibbon('core',[.06,.97],whooshWhite,1,9);
 makeWhooshRibbon('streak',[.08,.86],whooshEdge,.96,10,false,.032);
 makeWhooshRibbon('streak',[.19,.72],whooshEdge,.89,10,false,.081);
 makeWhooshRibbon('streak',[.20,.83],whooshEdge,.94,10,false,-.035);
 const fragG=new THREE.BufferGeometry();fragG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(15*4*3),3).setUsage(THREE.DynamicDrawUsage));const fi=[];
 for(let i=0;i<15;i++){const k=i*4;fi.push(k,k+1,k+2,k,k+2,k+3)}fragG.setIndex(fi);
 whooshFragments=new THREE.Mesh(fragG,new THREE.MeshBasicMaterial({color:0xffc674,transparent:true,opacity:0,toneMapped:false,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));whooshFragments.frustumCulled=false;whooshFragments.renderOrder=11;whooshRoot.add(whooshFragments);
 for(let k=0;k<3;k++){const l=new THREE.PointLight(0xffa337,0,1.9,2);whooshRoot.add(l);whooshLights.push(l)}
}
// Group 9 is the original, sculpted, enlarged right fist; unique welded
// vertex IDs yield the true per-frame fist centre, including intra-frame interpolation.
function prepareTitanWhoosh(){
 const group=meta.geometry.groups.find(g=>g[2]===9);if(!group)throw Error('Titan Uppercut fist geometry missing');
 whooshFistIDs=Array.from(new Set(geom.tris.subarray(group[0],group[0]+group[1])));
 if(whooshFistIDs.length<10)throw Error('Titan Uppercut fist sample data missing');
}
function setWhooshVisible(on){
 if(!whooshRoot)return;
 whooshRoot.visible=on;if(!on){whooshOpacity=0;whooshReveal=0;whooshLights.forEach(l=>l.intensity=0);whooshBounds.makeEmpty();}
}
function titanFistCenter(out){
 out.set(0,0,0);for(const i of whooshFistIDs){out.x+=poseNow[i];out.y+=poseNow[i+1];out.z+=poseNow[i+2];}
 return out.multiplyScalar(1/whooshFistIDs.length);
}
function whooshTimeIndex(f){
 const frames=WHOOSH_PATH.frames;if(f<=frames[0])return 0;if(f>=frames.at(-1))return 1;
 let k=0;while(f>frames[k+1])k++;return (k+(f-frames[k])/(frames[k+1]-frames[k]))/(frames.length-1);
}
function whooshSample(q){
 const p=WHOOSH_PATH.path,f=clamp(q,0,1)*(p.length-1),i=Math.floor(f),j=Math.min(i+1,p.length-1),u=f-i,a=p[i],b=p[j];const c=k=>a[k]+(b[k]-a[k])*u;
 return {p:new THREE.Vector3(c(0),c(1),c(2)),n:new THREE.Vector3(c(3),c(4),c(5)).normalize(),t:c(6)};
}
// Convert normalized distance across the visible part of the trail into a
// sample index. The stored curve itself retains the approved R02 shape.
function whooshQForDistance(t,maxQ,maxT){
 const rows=WHOOSH_PATH.path,x=clamp(t,0,1)*maxT;if(x<=0)return 0;if(t>=1)return maxQ;
 let lo=0,hi=rows.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(rows[m][6]<x)lo=m;else hi=m}
 const d=rows[hi][6]-rows[lo][6];return Math.min(maxQ,(lo+(d>1e-8?(x-rows[lo][6])/d:0))/(rows.length-1));
}
function updateTitanWhoosh(time){
 if(!action||action.name!=='uppercut'||!whooshFistIDs.length){setWhooshVisible(false);return}
 const f=time*action.clip.fps;
 whooshOpacity=smooth((f-29.8)/1.2)*(1-smooth((f-39)/6.7));
 if(whooshOpacity<=.001){setWhooshVisible(false);return;}
 whooshRoot.visible=true;whooshReveal=Math.max(.016,whooshTimeIndex(f));const end=whooshSample(whooshReveal),maxT=Math.max(.0001,end.t);
 titanFistCenter(whooshFist);whooshTip.copy(whooshFist);
 // Growing tail always terminates at the animated fist. At frame 38 the
 // full visible arc is the approved R02 pose; after the peak it dissolves.
 const correction=whooshFist.clone().sub(end.p);
 const widthScale=Math.pow(whooshReveal,.62)*(1-.28*smooth((f-39)/6.7));
 function section(u){
  const q=whooshQForDistance(u,whooshReveal,maxT),a=whooshSample(q);
  const env=Math.pow(Math.max(0,Math.sin(Math.PI*clamp(u,0,1))),.72);
  let outer=(.001+.16*env)*(1+.037*Math.sin(u*Math.PI*16)*env)*widthScale;
  let inner=(.001+(.014+.215*Math.exp(-.5*Math.pow((u-.48)/.24,2)))*env)*widthScale;
  a.p.addScaledVector(a.n,.026*env*widthScale).addScaledVector(whooshView,.010).addScaledVector(correction,smooth((u-.50)/.50));
  return {p:a.p,n:a.n,outer,inner,env};
 }
 whooshBounds.makeEmpty();
 for(const r of whooshRibbons){
  const positions=r.mesh.geometry.attributes.position;
  const a=r.range[0],b=r.range[1];r.mesh.material.opacity=r.alpha*whooshOpacity;
  for(let i=0;i<WHOOSH_RINGS;i++){
   const u=a+(b-a)*i/(WHOOSH_RINGS-1),k=section(u),w=k.outer+k.inner;let lo,hi,depth=0;
   if(r.kind==='main'){lo=-k.inner;hi=k.outer;}
   else if(r.kind==='core'){lo=-k.inner+w*.29;hi=-k.inner+w*.55;depth=.007;}
   else if(r.kind==='halo'){lo=-k.inner-.035*k.env;hi=k.outer+.035*k.env;depth=-.006;}
   else{const taper=Math.pow(Math.max(0,Math.sin(Math.PI*(u-a)/(b-a))),.75);const center=r.dist>0?k.outer+r.dist*widthScale:-k.inner+r.dist*widthScale;lo=center-.011*taper*widthScale;hi=center+.011*taper*widthScale;depth=.011;}
   for(let j=0;j<WHOOSH_COLS;j++){
    const v=j/(WHOOSH_COLS-1),p=k.p.clone().addScaledVector(k.n,lo+(hi-lo)*v).addScaledVector(whooshView,depth);
    positions.setXYZ(i*WHOOSH_COLS+j,p.x,p.y,p.z);if(r.kind==='main')whooshBounds.expandByPoint(p);
   }
  }
  positions.needsUpdate=true;
 }
 // Comic speed slivers drift outward and vanish with the trail.
 const r=rng(71),pos=whooshFragments.geometry.attributes.position;
 for(let k=0;k<15;k++){
  const u=.18+r()*.74,base=section(u),tangent=section(Math.min(1,u+.012)).p.sub(section(Math.max(0,u-.012)).p).normalize();
  const p=base.p.clone().addScaledVector(base.n,(base.outer+(.03+r()*.11)*widthScale)+smooth((f-39)/6.7)*.045);
  const l=(.02+r()*.09)*widthScale,w=(.003+r()*.009)*widthScale;
  const points=[p.clone().addScaledVector(tangent,-l*.5),p.clone().addScaledVector(base.n,w),p.clone().addScaledVector(tangent,l*.5),p.clone().addScaledVector(base.n,-w*.48)];
  points.forEach((v,i)=>pos.setXYZ(k*4+i,v.x,v.y,v.z));
 }
 pos.needsUpdate=true;whooshFragments.material.opacity=whooshOpacity*.90;
 [.32,.60,.84].forEach((u,k)=>{const v=section(u);whooshLights[k].position.copy(v.p).addScaledVector(v.n,.04);whooshLights[k].intensity=(k===1?2.7:1.4)*whooshOpacity*widthScale});
}

const closedHandMatIndex=10;
function initRenderer(){renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;scene=new THREE.Scene();scene.background=new THREE.Color(0x9c967e);scene.fog=new THREE.FogExp2(0xa4a18a,.026);camera=new THREE.PerspectiveCamera(35,1,.05,40);controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.10;controls.enablePan=false;controls.minDistance=1.45;controls.maxDistance=4.5;controls.minPolarAngle=.20;controls.maxPolarAngle=Math.PI/2-.025;controls.rotateSpeed=.8;controls.zoomSpeed=.9;controls.target.set(0,.62,.04);camera.position.set(1.14,1.22,3.0);baseDistance=camera.position.distanceTo(controls.target);targetNow.copy(controls.target);controls.update();controls.addEventListener('start',()=>{userCamera=true;arcCameraManual=true;arcCameraAngle=null});controls.addEventListener('end',()=>{baseDistance=clamp(camera.position.distanceTo(controls.target),controls.minDistance,controls.maxDistance);userCamera=false;lastCameraInput=performance.now()});window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);resize();dojo();scene.add(worldRoot);bladeGroup=new THREE.Group();bladeGroup.visible=false;worldRoot.add(bladeGroup);for(let i=0;i<10;i++){let b=bladeMesh();bladeGroup.add(b);bladeObjects.push(b)}createArcTorrent();createTitanWhoosh()}
let userCamera=false,lastCameraInput=0,fightViewportHeight=0;
let fightCameraReferenceDistance=0,fightCameraRestored=false;
function resize(){if(!renderer)return;const rect=arena.getBoundingClientRect();const w=Math.max(1,rect.width),h=Math.max(1,rect.height);fightViewportHeight=h;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}
function resetCamera(){camera.fov=35;camera.updateProjectionMatrix();controls.minDistance=1.45;controls.maxDistance=4.5;arcCameraManual=false;arcCameraAngle=null;const target=controls.target.clone();const v=new THREE.Vector3(1.14,.60,2.96).normalize();baseDistance=camera.aspect<.8?3.6:3.2;camera.position.copy(target).addScaledVector(v,baseDistance);controls.update();lastCameraInput=performance.now()}
function orbit(side){temp.copy(camera.position).sub(controls.target).applyAxisAngle(new THREE.Vector3(0,1,0),side*Math.PI/9);camera.position.copy(controls.target).add(temp);controls.update();lastCameraInput=performance.now()}
function zoom(f){temp.copy(camera.position).sub(controls.target);baseDistance=clamp(temp.length()*f,controls.minDistance,controls.maxDistance);temp.setLength(baseDistance);camera.position.copy(controls.target).add(temp);controls.update();lastCameraInput=performance.now()}
let centerOnEnd=false;
function updateFull(){const yes=!!(document.fullscreenElement||document.webkitFullscreenElement);$('fullscreen').setAttribute('aria-label',yes?'Exit fullscreen':'Enter fullscreen');$('full-label').textContent=yes?'Exit fullscreen':'Fullscreen';$('full-icon').innerHTML=yes?'<path d="M4 8h4V4m12 4h-4V4M8 20v-4H4m12 4v-4h4"/>':'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>';setTimeout(resize,120)}
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement){await (document.exitFullscreen?.()??document.webkitExitFullscreen?.())}else if(arena.requestFullscreen)await arena.requestFullscreen();else if(arena.webkitRequestFullscreen)arena.webkitRequestFullscreen();else{toast('Fullscreen is not supported by this browser. The arena already fills the viewport.')}}catch(e){toast('Fullscreen was unavailable. Open the arena directly in your browser.')}updateFull()};document.addEventListener('fullscreenchange',updateFull);document.addEventListener('webkitfullscreenchange',updateFull);
let audioCtx=null,musicBuffer=null,musicSource=null,musicGain=null,fxGain=null,announcerGain=null,announcerSource=null,announcerPlayed=new Set(),musicOn=true,soundOn=true,fxBuffers={},audioLoading=false;
const audioFiles={kick:'kick.mp3',flip:'flip.mp3',uppercut:'uppercut.mp3',beam:'arc-torrent.mp3',ambushAh:'ambush-ah.mp3',ambushCrunch:'ambush-crunch.mp3',iapTaunt:'iap-victory-taunt.mp3',graftCry:'graft-ko-cry.mp3',graftTaunt:'graft-victory-taunt.mp3',announceFight:'announce-fight.mp3',announceIAP:'announce-iap.mp3',announceGraft:'announce-graft.mp3'};
const audioEncoded={};
function prefetchAudio(){for(const [n,f] of Object.entries({...audioFiles,music:'dojo-groove.mp3'}))audioEncoded[n]=binary('assets/'+f).catch(()=>null)}
async function getAudio(n,f){return (await audioEncoded[n])||await binary('assets/'+f)}
async function setupAudio(){
 if(audioLoading||audioCtx)return;
 try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC) return;audioCtx=new AC();musicGain=audioCtx.createGain();fxGain=audioCtx.createGain();announcerGain=audioCtx.createGain();musicGain.connect(audioCtx.destination);fxGain.connect(audioCtx.destination);announcerGain.connect(audioCtx.destination);applyAudioMix(true);audioLoading=true;await audioCtx.resume();
  const jobs=Object.entries(audioFiles).map(async ([name,file])=>{try{fxBuffers[name]=await audioCtx.decodeAudioData(await getAudio(name,file));if(action?.name===name&&!fxSound)playFX(name,action.time)}catch(e){console.warn('Audio clip',name,e)}});
  jobs.push((async()=>{try{musicBuffer=await audioCtx.decodeAudioData(await getAudio('music','dojo-groove.mp3'));startMusic()}catch(e){console.warn('Music failed',e);toast('Music could not be loaded.')}})());await Promise.all(jobs);audioLoading=false;
 }catch(e){console.warn(e);audioLoading=false}
}
function startMusic(){if(!musicBuffer||!audioCtx||musicSource)return;musicSource=audioCtx.createBufferSource();musicSource.buffer=musicBuffer;musicSource.loop=true;musicSource.connect(musicGain);musicSource.start();applyAudioMix()}
function audioUnlock(){if(!entered)return;if(!audioCtx)setupAudio();else if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{})}
document.addEventListener('pointerdown',audioUnlock,{passive:true});document.addEventListener('keydown',audioUnlock);
$('music').onclick=()=>{musicOn=!musicOn;$('music').setAttribute('aria-pressed',String(musicOn));applyAudioMix();if(musicOn)audioUnlock();toast(musicOn?'Music on':'Music off')};
$('mute').onclick=()=>{soundOn=!soundOn;$('mute').setAttribute('aria-pressed',String(soundOn));applyAudioMix();if(soundOn)audioUnlock();toast(soundOn?'Action sounds on':'Action sounds off')};
// An independent recorded-voice bus survives hits, battle cries and animation changes.
function applyAudioMix(instant=false){
 if(!audioCtx)return;
 const announcing=!!announcerSource&&soundOn;
 for(const [bus,volume] of [[musicGain,musicOn?(announcing?.065:.27):0],[fxGain,soundOn?(announcing?.40:.86):0],[announcerGain,soundOn?1:0]]){
  if(!bus)continue;
  if(instant)bus.gain.value=volume;else bus.gain.setTargetAtTime(volume,audioCtx.currentTime,.035);
 }
}
function stopAnnouncer(){
 iapTauntAudioStart=null;graftTauntAudioStart=null;
 if(announcerSource){const src=announcerSource;announcerSource=null;try{src.stop()}catch{}}
 applyAudioMix();
}
let iapTauntAudioStart=null,graftTauntAudioStart=null;
function updateAnnouncer(s){
 const cue=arcadeAnnouncerCue(s);
 if(!cue||announcerPlayed.has(cue)||!soundOn||audioCtx?.state!=='running'||!announcerGain||!fxBuffers[cue])return;
 stopAnnouncer();
 const src=audioCtx.createBufferSource();src.buffer=fxBuffers[cue];src.connect(announcerGain);
 announcerSource=src;
 src.onended=()=>{if(announcerSource===src){announcerSource=null;applyAudioMix()}};
 try{src.start();announcerPlayed.add(cue);applyAudioMix()}catch(e){announcerSource=null;applyAudioMix();console.warn('Announcer playback',e)}
}
// Wait for the victory announcement to actually end, not just a guessed delay.
function updateIAPTaunt(s){
 if(s.phase!=='knockout'||s.winner!=='iap'||!s.finish||s.finish.age<DUEL_FINISH.celebrate)return;
 const t=(s.finish.age-DUEL_FINISH.celebrate)/60;
 if(t<IAP_TAUNT_START||t>(DUEL_FINISH.end-DUEL_FINISH.celebrate)/60-IAP_TAUNT_DURATION-1.0||announcerSource||!announcerPlayed.has('announceIAP')||announcerPlayed.has('iapTaunt')||!soundOn||audioCtx?.state!=='running'||!announcerGain||!fxBuffers.iapTaunt)return;
 const src=audioCtx.createBufferSource();src.buffer=fxBuffers.iapTaunt;src.connect(announcerGain);announcerSource=src;
 src.onended=()=>{if(announcerSource===src){announcerSource=null;applyAudioMix()}};
 try{src.start();iapTauntAudioStart=audioCtx.currentTime;announcerPlayed.add('iapTaunt');applyAudioMix()}catch(e){announcerSource=null;applyAudioMix();console.warn('IAP victory taunt',e)}
}
function updateGraftTaunt(s){
 if(s.phase!=='knockout'||s.winner!=='graft'||!s.finish||s.finish.age<DUEL_FINISH.celebrate)return;
 const t=(s.finish.age-DUEL_FINISH.celebrate)/60;
 if(t<GRAFT_TAUNT_START||t>2.95||announcerSource||!announcerPlayed.has('announceGraft')||announcerPlayed.has('graftTaunt')||!soundOn||audioCtx?.state!=='running'||!announcerGain||!fxBuffers.graftTaunt)return;
 const src=audioCtx.createBufferSource();src.buffer=fxBuffers.graftTaunt;src.connect(announcerGain);announcerSource=src;
 src.onended=()=>{if(announcerSource===src){announcerSource=null;applyAudioMix()}};
 try{src.start();graftTauntAudioStart=audioCtx.currentTime;announcerPlayed.add('graftTaunt');applyAudioMix()}catch(e){announcerSource=null;applyAudioMix();console.warn('GRAFT taunt',e)}
}
function playFX(name,seek=0){if(name==='quickkick'||name==='quickpunch'){playQuickAttackFX(name);return}if(fxSound)try{fxSound.stop()}catch{};fxSound=null;if(audioCtx&&fxBuffers[name]){fxSound=audioCtx.createBufferSource();fxSound.buffer=fxBuffers[name];fxSound.connect(fxGain);const source=fxSound;if(seek<source.buffer.duration){source.start(0,seek);if(action?.name===name)action.audioStart=audioCtx.currentTime-seek;source.onended=()=>{if(fxSound===source)fxSound=null}}else{fxSound=null}} }
function playQuickAttackFX(name){
 const buffer=name==='quickpunch'?fxBuffers.uppercut:fxBuffers.kick;
 if(!audioCtx||!soundOn||!fxGain||!buffer)return;
 try{const src=audioCtx.createBufferSource(),gain=audioCtx.createGain(),now=audioCtx.currentTime;
  src.buffer=buffer;src.playbackRate.value=1.35;src.connect(gain);gain.connect(fxGain);
  gain.gain.setValueAtTime(.75,now);gain.gain.setValueAtTime(.75,now+.135);gain.gain.linearRampToValueAtTime(0,now+.19);
  src.start(now,name==='quickpunch'?1.26:.79,.26);
 }catch(e){console.warn('Quick attack sound',e)}
}
 // Battle cries are independent of the attacking fighter's existing animation audio.
function stopBattleVoice(){if(battleVoice){try{battleVoice.stop()}catch{}battleVoice=null}}
function playBattleVoice(name,rate=1){
 if(!audioCtx||!soundOn||!fxBuffers[name])return;
 stopBattleVoice();
 const src=audioCtx.createBufferSource();src.buffer=fxBuffers[name];src.playbackRate.value=rate;src.connect(fxGain);battleVoice=src;
 src.onended=()=>{if(battleVoice===src)battleVoice=null};src.start();
}
function setState(name){const active=name!=='idle';document.querySelector('.state-box').classList.toggle('active',active);$('state-label').textContent=label[name];$('state-sub').textContent=descriptions[name];actions.forEach(b=>{const selected=b.dataset.action===name;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));b.classList.toggle('queued',b.dataset.action===queued)});$('queued').hidden=!queued;$('queued').textContent=queued?'Next: '+label[queued]:'';}
function trigger(name){
 if(duelControl!=='iap')return;
 if(!ready){toast('The character is still loading.');return}
 audioUnlock();
 if(name==='idle'){queued=null;if(action)toast('Returning to ready after the current move.');else{idleTime=0;setState('idle')}setState(action?.name||'idle');return}
 if(action){queued=name;setState(action.name);return}
 const clip=clipData[name];if(!clip)return;const tr=clip.travel.clone();const dest=offset.clone().add(tr);const limited=new THREE.Vector3(clamp(dest.x,-1.8,1.8),0,clamp(dest.z,-1.8,1.8));const correction=limited.sub(dest);
 poseStart.set(poseNow);if(name==='beam'){const v=camera.position.clone().sub(controls.target);arcCameraAngle=arcCameraManual?null:Math.atan2(v.x,v.z)}action={name,clip,time:0,started:performance.now(),correction,dest:offset.clone().add(tr).add(correction)};setState(name);playFX(name);
}
actions.forEach(b=>{
 if(duelIsQuick(b.dataset.action)){
  b.addEventListener('pointerdown',e=>{if(e.button!==0||b.disabled)return;e.preventDefault();trigger(b.dataset.action)});
  b.addEventListener('click',e=>{if(e.detail===0)trigger(b.dataset.action)});
 }else b.addEventListener('click',()=>trigger(b.dataset.action));
});
window.addEventListener('keydown',e=>{if(duelControl==='versus'||!$('net-lobby').hidden||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!ready||!entered)return;const n=Number(e.key);if(duelControl==='select'&&n>=1&&n<=3){e.preventDefault();chooseFighter(['iap','graft','granny'][n-1])}else if(duelControl==='graft'&&n>=1&&n<=7){e.preventDefault();triggerGraft(graftNames[n-1])}else if(duelControl==='iap'&&n>=1&&n<=4){e.preventDefault();trigger(['beam','kick','flip','uppercut'][n-1])}else if(duelControl==='granny'&&n>=1&&n<=7){e.preventDefault();triggerGranny(Object.keys(DUEL_MOVES.granny).filter(m=>!duelIsQuick(m))[n-1])}else if(duelControl==='granny'&&['b','f'].includes(e.key.toLowerCase())){e.preventDefault();triggerGranny(e.key.toLowerCase()==='b'?'quickkick':'quickpunch')}else if(duelControl==='iap'&&['b','f'].includes(e.key.toLowerCase())){e.preventDefault();trigger(e.key.toLowerCase()==='b'?'quickkick':'quickpunch')}else if(e.key.toLowerCase()==='r'){if(duelControl==='graft')graftResetCamera();else if(duelControl==='iap')resetCamera()}else if(e.key==='Escape'&&duelControl!=='select')showSelection()});
function updateBlades(t){if(!action||action.name!=='flip'||!bladeData){bladeGroup.visible=false;return}const f=t*bladeData.fps-bladeData.startFrame;if(f<0||f>bladeData.frames.length-1){bladeGroup.visible=false;return}bladeGroup.visible=true;const i=Math.floor(f),j=Math.min(i+1,bladeData.frames.length-1),u=f-i,a=bladeData.frames[i],b=bladeData.frames[j];for(let k=0;k<bladeObjects.length;k++){const v=a[k],w=b[k],o=bladeObjects[k];o.position.set(v[0]+(w[0]-v[0])*u,v[1]+(w[1]-v[1])*u,v[2]+(w[2]-v[2])*u);o.quaternion.set(...v.slice(3,7)).slerp(new THREE.Quaternion(...w.slice(3,7)),u);o.scale.set(v[7]+(w[7]-v[7])*u,v[8]+(w[8]-v[8])*u,v[9]+(w[9]-v[9])*u);o.position.addScaledVector(action.correction,smooth(t/action.clip.duration));}}
function updateAction(dt){
 let handOpen=false;
 if(!action){idleTime=(idleTime+dt)%clipData.idle.duration;sample(clipData.idle,idleTime,poseNow);$('state-progress-fill').style.width=(idleTime/clipData.idle.duration*100)+'%'}
 else{
  let a=action; const sync=a.audioStart!==undefined&&audioCtx?.state==='running'?audioCtx.currentTime-a.audioStart:a.time+Math.min(dt,Math.max(0,(performance.now()-a.started)/1000));a.time=Math.min(a.clip.duration,Math.max(a.time,sync));sample(a.clip,a.time,poseTmp);
  const en=duelIsQuick(a.name)?1:smooth(a.time/.18),end=duelIsQuick(a.name)?0:smooth((a.time-(a.clip.duration-.20))/.20),shift=smooth(a.time/a.clip.duration);
  const tr=a.clip.travel,c=a.correction;
  for(let i=0;i<poseNow.length;i+=3){
   poseNow[i]=poseStart[i]*(1-en)+poseTmp[i]*en;poseNow[i+1]=poseStart[i+1]*(1-en)+poseTmp[i+1]*en;poseNow[i+2]=poseStart[i+2]*(1-en)+poseTmp[i+2]*en;
   if(end){poseNow[i]=poseNow[i]*(1-end)+(firstIdle[i]+tr.x)*end;poseNow[i+1]=poseNow[i+1]*(1-end)+(firstIdle[i+1]+tr.y)*end;poseNow[i+2]=poseNow[i+2]*(1-end)+(firstIdle[i+2]+tr.z)*end;}
   poseNow[i]+=c.x*shift;poseNow[i+1]+=c.y*shift;poseNow[i+2]+=c.z*shift;
  }
  if(a.name==='uppercut'&&clipData.left){const cf=a.time*a.clip.fps,idx=Math.min(a.clip.frames-1,Math.floor(cf)),next=Math.min(idx+1,a.clip.frames-1),o=a.clip.config.open[idx]+(a.clip.config.open[next]-a.clip.config.open[idx])*(cf-idx);handOpen=o>.42;if(handOpen){sample(clipData.left,a.time,handPose);setGeo(handGeom,handPose)}}
  $('state-progress-fill').style.width=(a.time/a.clip.duration*100)+'%';updateBlades(a.time);updateArc(a.time);updateTitanWhoosh(a.time);
  if(a.time>=a.clip.duration){offset.copy(a.dest);worldRoot.position.copy(offset);poseNow.set(firstIdle);idleTime=0;action=null;bladeGroup.visible=false;setArcVisible(false);setWhooshVisible(false);arcCameraAngle=null;handOpen=false;setState('idle');if(centerOnEnd){offset.set(0,0,0);worldRoot.position.copy(offset);centerOnEnd=false;queued=null;resetCamera();toast('Returned to center.')}else if(queued){const q=queued;queued=null;trigger(q)}}
 }
 hand.visible=handOpen;body.material[closedHandMatIndex].visible=!handOpen;
 setGeo(geom,poseNow);
}
function followCamera(dt){
 let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
 for(let i=0;i<poseNow.length;i+=3){const x=poseNow[i],y=poseNow[i+1],z=poseNow[i+2];if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;if(z<minZ)minZ=z;if(z>maxZ)maxZ=z}
 // Follow the character's true geometry, including forward movement and jump height.
 targetDesired.set((minX+maxX)*.5+offset.x,Math.max(.55,(minY+maxY)*.5)+.015,(minZ+maxZ)*.5+offset.z);
 let beamLead=0;if(action?.name==='beam'){
  beamLead=smooth((action.time-.40)/.57)*smooth((3.34-action.time)/.55);
  const aim=arcData?.[30];if(aim){const bias=(camera.aspect<.85?.18:.40)*beamLead;targetDesired.x+=aim[3]*bias;targetDesired.z+=aim[5]*bias;targetDesired.y-=.08*beamLead*smooth((action.time-1.25)/1.25)}
 }

 let punchFit=null;
 if(action?.name==='uppercut'){
  const f=action.time*action.clip.fps;whooshCue=smooth((f-27.5)/4.5)*(1-smooth((f-43)/9));
  controls.maxDistance=5.6;
  if(!whooshBounds.isEmpty()){
   punchFit=new THREE.Box3(new THREE.Vector3(minX,minY,minZ),new THREE.Vector3(maxX,maxY,maxZ)).union(whooshBounds);
   const combined=punchFit.getCenter(new THREE.Vector3()).add(offset);combined.y+=.03;
   if(!userCamera)targetDesired.lerp(combined,whooshCue*.85);
  }else if(!userCamera)targetDesired.y+=.06*whooshCue;
 }else{whooshCue=0;controls.maxDistance=4.5}
 camDelta.copy(targetDesired).sub(controls.target).multiplyScalar(1-Math.exp(-dt*6));controls.target.add(camDelta);camera.position.add(camDelta);
 contactShadow.position.set((minX+maxX)*.5+offset.x,.006,(minZ+maxZ)*.5+offset.z);contactShadow.material.opacity=.62*(1-clamp(minY*1.2,0,.78));
 // The user can control distance at any time. Auto-fit only expands during an action.
 const delta=camera.position.clone().sub(controls.target);let ideal=baseDistance;
 if(action&&!userCamera){const narrow=camera.aspect<.85;let boost=action.name==='flip'?1.23:action.name==='uppercut'?1.11+.18*whooshCue:action.name==='beam'?1.27:1.09;const u=smooth(action.time/.28)*smooth((action.clip.duration-action.time)/.38);ideal=baseDistance*(1+(boost-1)*u*(narrow?1:.8))}
 if(punchFit&&!userCamera){
  const v=delta.clone().normalize(),r=new THREE.Vector3(0,1,0).cross(v).normalize(),up=v.clone().cross(r).normalize();
  const ty=Math.tan(camera.fov*Math.PI/360)*.91,tx=ty*camera.aspect;
  let need=0;
  for(const x of [punchFit.min.x,punchFit.max.x])for(const y of [punchFit.min.y,punchFit.max.y])for(const z of [punchFit.min.z,punchFit.max.z]){
   const p=new THREE.Vector3(x,y,z).add(offset).sub(controls.target),d=p.dot(v);need=Math.max(need,Math.abs(p.dot(r))/tx+d,Math.abs(p.dot(up))/ty+d);
  }
  ideal=Math.max(ideal,need+.10);
 }
 if(!userCamera&&performance.now()-lastCameraInput>120){
 if(action?.name==='beam'&&arcCameraAngle!==null){const az=arcCameraAngle,side=-.53,diff=Math.atan2(Math.sin(side-az),Math.cos(side-az)),targetAz=az+diff*beamLead,now=Math.atan2(delta.x,delta.z),turn=Math.atan2(Math.sin(targetAz-now),Math.cos(targetAz-now))*(1-Math.exp(-dt*10));delta.applyAxisAngle(new THREE.Vector3(0,1,0),turn);}
 const dist=delta.length();let nd=dist+(clamp(ideal,controls.minDistance,controls.maxDistance)-dist)*(1-Math.exp(-dt*5));delta.setLength(nd);camera.position.copy(controls.target).add(delta)}
 controls.update();
}
let frames=0,fpsTime=0,adaptTime=0;
function render(){requestAnimationFrame(render);const elapsed=clock.getDelta(),dt=Math.min(.4,elapsed);if(ready&&!paused){if(duelControl==='versus'){updateVersus(dt)}else if(duelControl==='iap'){updateAction(elapsed);followCamera(dt)}else if(duelControl==='graft'){updateGraft(dt);graftFollowCamera(dt)}else if(duelControl==='granny'){updateGrannyPreview(dt)}}updateDojoWalls();renderer.render(scene,camera);frames++;fpsTime+=elapsed;adaptTime+=elapsed;if(fpsTime>1.2){const actual=frames/fpsTime;$('fps').textContent=Math.round(actual)+' FPS';if(ready&&adaptTime>2.5&&actual<29&&renderer.getPixelRatio()>.67){renderer.setPixelRatio(Math.max(.65,renderer.getPixelRatio()*.80));resize();adaptTime=0}frames=0;fpsTime=0}}
document.addEventListener('visibilitychange',()=>{paused=document.hidden;clock.getDelta();if(audioCtx){if(paused)audioCtx.suspend().catch(()=>{});else audioCtx.resume().catch(()=>{})}});
async function boot(){
 initRenderer();render();prefetchAudio();progress('Building the Japanese dojo…');meta=await json('assets/metadata.json');progress('Reading combat motion library…');
 const tl=new THREE.TextureLoader();
 const loadTex=async url=>{
 const bytes=await binary(url);
 const blobURL=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
 try{return await tl.loadAsync(blobURL)}
 catch(e){throw Error('Could not decode embedded texture: '+url)}
 finally{URL.revokeObjectURL(blobURL)}
};
 const tex=await Promise.all([loadTex('assets/skin.webp'),loadTex('assets/normal.webp')]);tex[0].colorSpace=THREE.SRGBColorSpace;tex.forEach(t=>{t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())});progress('Loading remapped skin textures…');
 const skin=new THREE.MeshStandardMaterial({map:tex[0],normalMap:tex[1],normalScale:new THREE.Vector2(.76,.76),roughness:.80,metalness:0,color:0xffffff});
 const m=meta.materials.map((v,i)=>{if(i===0)return skin;if(i===9)return new THREE.MeshStandardMaterial({map:tex[0],normalMap:tex[1],normalScale:new THREE.Vector2(.46,.46),color:0xaaa69a,roughness:.85});return new THREE.MeshStandardMaterial({color:new THREE.Color(...v),roughness:i>=5&&i<=8?.25:i===3?.60:.84,metalness:0,side:THREE.DoubleSide})});
 m[10]=m[9].clone();let g=await Promise.all([loadGeo(meta.geometry,m),loadGeo(meta.leftGeometry,m)]);geom=g[0];body=geom.mesh;handGeom=g[1];hand=handGeom.mesh;worldRoot.add(body,hand);hand.visible=false;prepareTitanWhoosh();progress('Loading complete original mesh…');
 const tasks=Object.entries(meta.clips).filter(([name])=>name!=='beam').map(async ([name,c])=>{clipData[name]=await decodeClip(c,meta.geometry.samples);progress('Loading '+label[name]+'…')});
 tasks.push((async()=>{clipData.left=await decodeClip(meta.clips.uppercut,meta.leftGeometry.samples,meta.clips.uppercut.leftFile);progress('Loading articulated hand…')})());
 tasks.push((async()=>{const [pointBytes,thumbBytes]=await Promise.all([gunzip('assets/iap-point-hand.f32.gz'),gunzip('assets/iap-thumb-hand.f32.gz')]);pointHandAsset=new Float32Array(pointBytes);thumbHandAsset=new Float32Array(thumbBytes);if([pointHandAsset,thumbHandAsset].some(a=>a.length!==9+meta.leftGeometry.samples*4))throw Error('Victory hand shape mismatch')})());
 tasks.push((async()=>{bladeData=await json('assets/blades.json');progress('Loading Razor Cyclone blades…')})());
 await Promise.all(tasks);
 const bc=meta.clips.beam,core=await decodeClip({...bc,frames:bc.coreFrames},meta.geometry.samples);
 // Opening/closing breathing samples are exactly the existing idle animation.
 const stride=core.stride,all=new Int16Array(bc.frames*stride),idle=clipData.idle.q;
 const neckBytes=await gunzip('assets/neck-transition.gz'),neckDeltas=new Int16Array(neckBytes);
 if(neckDeltas.length!==3*stride)throw Error('Neck transition data size mismatch');
 const neckIdle=neckDeltas.subarray(0,stride),neckBeamIn=neckDeltas.subarray(stride,2*stride),neckBeamOut=neckDeltas.subarray(2*stride);
 applyNeckEdges(clipData.kick,neckIdle,3,9,74,80);
 applyNeckEdges(clipData.flip,neckIdle,0,4,67,75);
 applyNeckEdges(clipData.uppercut,neckIdle,8,15,71,78);
 // The beam clip reuses the repaired idle at both ends. Blend the small
 // collar morph down and back up within its adjoining core samples.
 applyNeckEdges(core,neckBeamIn,0,7,57,63,neckBeamOut);
 progress('Loading soft-tissue contact transitions…');
 all.set(idle.subarray(0,bc.coreStart*stride),0);all.set(core.q,bc.coreStart*stride);
 all.set(idle.subarray(bc.idleRecoveryFrame*stride,(bc.idleRecoveryFrame+bc.frames-bc.recoveryStart)*stride),bc.recoveryStart*stride);
 clipData.beam={...core,q:all,frames:bc.frames,duration:bc.duration,config:bc};progress('Loading Arc Torrent…');
 arcData=await json('assets/arc-motion.json');if(arcData.length!==bc.frames)throw Error('Arc Torrent emitter data mismatch');progress('Loading electric discharge…');
 poseNow=new Float32Array(meta.geometry.samples*3);poseTmp=new Float32Array(poseNow.length);poseStart=new Float32Array(poseNow.length);firstIdle=new Float32Array(poseNow.length);handPose=new Float32Array(meta.leftGeometry.samples*3);sample(clipData.idle,0,firstIdle);clipData.quickkick=createIAPQuickKick(clipData.kick,firstIdle,geom,GD,sample);poseNow.set(firstIdle);setGeo(geom,poseNow);
 sample(clipData.beam,1.5,poseTmp);sample(clipData.idle,46/24,poseStart);ambushRig=createIAPAmbushRig(THREE,firstIdle,poseTmp,geom,GD,poseStart);bloomHeadMask=createBloomHeadMask(firstIdle,geom,GD);
 clipData.quickpunch=createIAPQuickPunch(ambushRig,firstIdle,clipData.kick);
 await loadGraft();progress('Loading David’s GRAFT…');try{granny=await loadGrannyFighter(THREE,scene);progress('Loading Granny Claws…')}catch(e){grannyLoadError=e;console.error(e);$('choose-granny').disabled=true;$('choose-granny').title='Granny Claws could not be loaded';$('training-opponent').querySelector('[value=granny]').disabled=true;$('online-fighter').querySelector('[value=granny]').disabled=true}
 ready=true;window.__IAP_TEST__={get state(){return action?.name||'idle'},get queue(){return queued},get position(){return offset.toArray()},get duration(){return action?.clip.duration??3},get ready(){return ready},get actionTime(){return action?.time||0},get beamVisible(){return !!arcRoot?.visible},get beamStrength(){return arcStrength},get beamDirection(){return arcDirection.toArray()},get audioLoaded(){return Object.keys(fxBuffers)},get whooshVisible(){return !!whooshRoot?.visible},get whooshOpacity(){return whooshOpacity},get whooshReveal(){return whooshReveal},get whooshTip(){return whooshTip.toArray()},trigger};window.__DOJO_TEST__={get fighter(){return duelControl},get mode(){return duelMode||pickerMode},get controlledFighter(){return duelMode?duelOwn:null},get match(){return duelView?JSON.parse(JSON.stringify(duelView)):null},get graftAction(){return graftAction?.name||'idle'},get graftDuration(){return graftAction?graftDefs[graftAction.name].duration:3},get graftTime(){return graftAction?.time||0},get iapVisible(){return worldRoot.visible},get graftVisible(){return graftRoot.visible},get grannyVisible(){return !!granny?.root.visible},get grannyLoadError(){return grannyLoadError?.message||null},get grannyAction(){return grannyPreviewMove||'idle'},get graftMeshes(){return graftMeshes.map(m=>m.geometry.attributes.position.count)},select:chooseFighter,preview:selectFighter,graft:triggerGraft,showSelection};presentDojoEntrance();
}
// GRAFT — The Orchard Keeper (character design and original model by David).
// Original vertex-coloured blockout, optimized without changing proportions.
// Rig uses independent rootstock, scion, two branches, 4 planted-limb IK chains
// and eight independently hinged talons. All timings are prototype choreography.
const GD=new THREE.Vector3(.8299025,0,.5514424).normalize();
const GV=(x,y,z)=>new THREE.Vector3(x,y,z);
const graftRoot=new THREE.Group();graftRoot.name='GRAFT • The Orchard Keeper';
let graftRig=null,graftMeshes=[],graftAction=null,graftQueue=null,graftIdle=0,graftRecoil=0,graftImpactSerial=0;
let graftIdleVersion='mocap';
let graftShock=0,graftShockClock=0,graftShockSoundAt=-Infinity;
let graftEyelids=[],graftBlinkAmount=0,graftScionBlinkAmount=0;
let duelControl='select',graftRecoilAmt=0,pickerMode='practice';
const graftDefs={
 twig:{name:'Twig Jab',desc:'Long root-fist poke',duration:.95,impact:.30},
 thorn:{name:'Thorn Reach',desc:'Lunging root claw',duration:1.65,impact:.65},
 crown:{name:'Crown Whip',desc:'Scion branch lash',duration:1.65,impact:.71},
 snare:{name:'Root Snare',desc:'Roots sweep from the floor',duration:2.2,impact:.95},
 slam:{name:'Orchard Slam',desc:'Double-handed ground smash',duration:1.95,impact:.96},
 harvest:{name:'Harvest',desc:'Command grab and lift',duration:2.15,impact:.66},
 bloom:{name:'Full Bloom',desc:'Scion superpower',duration:3.5,impact:1.16}
};
const graftNames=Object.keys(graftDefs);
const gbuttons=[...document.querySelectorAll('[data-graft]')];
function gSmooth(a,b,t){return smooth((t-a)/(b-a))}
function envelope(t,a,b,c,d){return gSmooth(a,b,t)*(1-gSmooth(c,d,t))}
function glerp(a,b,t){return a+(b-a)*t}
function easeAmbush(v){return smooth(clamp(v,0,1))}
function createGraftRig(){
 const all=[],rest=[],by={};
 function bone(name,p,parent){
  const b=new THREE.Bone(),index=all.length;b.name=name;b.userData.index=index;b.userData.rest=p.clone();
  b.position.copy(p);if(parent){b.position.sub(parent.userData.rest);parent.add(b)}else graftRoot.add(b);
  all.push(b);rest.push(b.position.clone());by[name]=b;return b;
 }
 const pelvis=bone('Pelvis',GV(0,.64,-.17));
 const chest=bone('Rootstock chest',GV(0,1.14,-.14),pelvis);
 const head=bone('Rootstock head',GV(0,1.29,.025),chest);
 const neck=bone('Scion stalk',GV(0,1.89,.23),head);
 const scion=bone('Scion head',GV(-.025,2.105,.23),neck);
 bone('Branch L',GV(.065,2.245,.25),scion);bone('Branch R',GV(-.095,2.245,.24),scion);
 const arms=[],legs=[];
 for(const s of [1,-1]){
  const suffix=s===1?'L':'R';
  const shoulder=bone('Shoulder '+suffix,GV(s*.29,1.245,-.075),chest);
  const elbow=bone('Elbow '+suffix,GV(s*.646,.90,-.086),shoulder);
  const wrist=bone('Wrist '+suffix,GV(s*.70,.465,.074),elbow);
  let fingers=[],distals=[];
  for(let j=0;j<4;j++){
   const baseX=.64+j*.046,tipX=.56+j*.10;
   const digit=bone('Talon '+suffix+(j+1),GV(s*baseX,.415,.104),wrist);fingers.push(digit);
   distals.push(bone('Talon tip '+suffix+(j+1),GV(s*glerp(baseX,tipX,.62),.289,.106),digit));
  }
  arms.push({s,shoulder,elbow,wrist,fingers,distals,restW:wrist.userData.rest.clone(),pole:elbow.userData.rest.clone()});
  const hip=bone('Hip '+suffix,GV(s*.18,.665,-.16),pelvis);
  const knee=bone('Knee '+suffix,GV(s*.315,.36,.044),hip);
  const ankle=bone('Ankle '+suffix,GV(s*.313,.075,-.036),knee);
  legs.push({s,hip,knee,ankle,restA:ankle.userData.rest.clone(),pole:GV(s*.35,.37,.28)});
 }
 graftRoot.updateMatrixWorld(true);
 const skeleton=new THREE.Skeleton(all);
 return {all,rest,by,arms,legs,skeleton,pelvis,chest,head,neck,scion};
}
function gWeights(v,part){
 const {by,arms,legs,pelvis,chest,head,neck,scion}=graftRig;
 const [x,y,z]=v,ax=Math.abs(x),k=x>=0?0:1,A=arms[k],L=legs[k],ws=[];
 function push(b,w){if(w>.0001)ws.push([b.userData.index,w])}
 if(part===1||part===2){push(head,1)}
 else if(part===3){
  let f=gSmooth(1.94,2.075,y),br=gSmooth(2.245,2.385,y)*gSmooth(.025,.095,Math.abs(x+.025));
  push(neck,1-f);push(scion,f*(1-br));push(by[x>=-.025?'Branch L':'Branch R'],f*br);
 }else {
  // Body's limbs are separated by side, height and the original mesh silhouette.
  const threshold=y<.72?.455:y<.94?glerp(.455,.34,smooth((y-.72)/.22)):y<1.20?glerp(.34,.27,smooth((y-.94)/.26)):glerp(.27,.22,smooth((y-1.20)/.16));
  const transition=y<.87?.045:.13;
  let arm=(y<.165?0:gSmooth(threshold,threshold+transition,ax))*(1-gSmooth(1.30,1.48,y));
  let leg=(1-arm)*(1-gSmooth(.47,.76,y))*glerp(1,gSmooth(.06,.17,ax),gSmooth(.21,.46,y));
  const trunk=Math.max(0,1-arm-leg);
  const toChest=gSmooth(.64,1.025,y);push(pelvis,trunk*(1-toChest));push(chest,trunk*toChest);
  if(leg>0){
   const foot=1-gSmooth(.08,.19,y),upper=gSmooth(.30,.46,y);
   push(L.hip,leg*(1-foot)*upper);push(L.knee,leg*(1-foot)*(1-upper));push(L.ankle,leg*foot);
  }
  if(arm>0){
   const hand=1-gSmooth(.40,.54,y),upper=gSmooth(.79,1.02,y);
   const claw=gSmooth(.42,.33,y),distal=1-gSmooth(.225,.315,y),along=clamp((.415-y)/.210,0,1);
   const fingerX=j=>glerp(.64+j*.046,.56+j*.10,along);
   let nearest=0;for(let j=1;j<4;j++)if(Math.abs(ax-fingerX(j))<Math.abs(ax-fingerX(nearest)))nearest=j;
   push(A.shoulder,arm*(1-hand)*upper);push(A.elbow,arm*(1-hand)*(1-upper));
   push(A.wrist,arm*hand*(1-claw));push(A.fingers[nearest],arm*hand*claw*(1-distal));push(A.distals[nearest],arm*hand*claw*distal);
  }
 }
 ws.sort((a,b)=>b[1]-a[1]);const top=ws.slice(0,4),sum=top.reduce((a,b)=>a+b[1],0);
 return Array.from({length:4},(_,i)=>top[i]?[top[i][0],top[i][1]/sum]:[0,0]);
}

// The original model has sculpted eyes and teeth in its relief mesh. The
// eyelid morph is traced directly from those eye apertures; the original
// carved surface closes over the iris. The jaw morph preserves tooth and lip
// detail, narrowing the resting mouth instead of replacing it.
const GRAFT_LID_DATA=[{"name":"root-left","part":1,"x":[-0.24531,-0.24058,-0.23584,-0.2311,-0.22637,-0.22163,-0.21689,-0.21216,-0.20742,-0.20269,-0.19795,-0.19321,-0.18848,-0.18374,-0.179,-0.17427,-0.16953,-0.16479,-0.16006,-0.15532,-0.15059,-0.14585,-0.14111,-0.13638,-0.13164,-0.1269,-0.12217,-0.11743,-0.1127,-0.10796,-0.10322,-0.09849,-0.09375],"top":[1.55938,1.56463,1.56947,1.57381,1.57771,1.58136,1.58447,1.5868,1.5888,1.59049,1.59174,1.59246,1.59303,1.59346,1.59371,1.59372,1.59348,1.59306,1.59249,1.59169,1.59007,1.58786,1.58541,1.58299,1.58031,1.57737,1.57423,1.57094,1.5674,1.56357,1.55946,1.55495,1.55],"bottom":[1.55938,1.55542,1.5516,1.54794,1.54439,1.54092,1.53768,1.53482,1.53213,1.52964,1.52753,1.52585,1.52423,1.52284,1.522,1.52191,1.52215,1.52258,1.52314,1.52388,1.52521,1.52697,1.52888,1.53077,1.53285,1.5351,1.5374,1.53971,1.5422,1.54468,1.54684,1.54856,1.55],"z":[[0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278,0.4278],[0.43084,0.4308,0.43077,0.43073,0.43069,0.43065,0.43061,0.43057,0.43053,0.4305,0.43046,0.43042,0.43038,0.43034,0.4303,0.43026,0.43023,0.43019,0.43015,0.43011,0.43007],[0.43451,0.43449,0.43462,0.43458,0.43452,0.43444,0.43431,0.43418,0.43388,0.43353,0.43318,0.43287,0.43271,0.43255,0.43241,0.43238,0.43239,0.43296,0.4334,0.43424,0.43546],[0.4377,0.43765,0.43761,0.43758,0.43754,0.43751,0.43745,0.43683,0.43616,0.43544,0.43487,0.4345,0.43422,0.43408,0.43421,0.43462,0.43553,0.43719,0.43883,0.44048,0.44178],[0.44127,0.44209,0.44274,0.44219,0.44119,0.44002,0.43909,0.43813,0.43717,0.43668,0.43621,0.436,0.43587,0.43582,0.43576,0.43609,0.43671,0.43814,0.44029,0.44248,0.44449],[0.44456,0.44501,0.44546,0.44556,0.44405,0.44208,0.44035,0.43926,0.43899,0.43889,0.43879,0.43873,0.43867,0.43868,0.43852,0.43821,0.43844,0.43912,0.44153,0.44412,0.44598],[0.44951,0.45049,0.44999,0.44791,0.44489,0.44278,0.44193,0.44187,0.44265,0.44352,0.44393,0.44369,0.44276,0.44237,0.44186,0.44132,0.44073,0.44104,0.44265,0.44561,0.44739],[0.45466,0.45517,0.45271,0.4485,0.44569,0.44497,0.44569,0.4472,0.44843,0.44936,0.44855,0.44699,0.44541,0.4446,0.44429,0.4438,0.44285,0.44234,0.44368,0.44653,0.44816],[0.4604,0.45843,0.45354,0.44971,0.4486,0.44974,0.45184,0.45326,0.45378,0.45334,0.45192,0.45002,0.44819,0.44701,0.44634,0.44507,0.44392,0.44331,0.444,0.44718,0.44958],[0.46343,0.45884,0.45423,0.45214,0.45318,0.45486,0.45578,0.45522,0.45416,0.4531,0.45203,0.4509,0.44994,0.44887,0.44766,0.44642,0.44537,0.4443,0.44431,0.44715,0.45152],[0.46797,0.46131,0.45605,0.45463,0.45533,0.45473,0.45326,0.45149,0.45009,0.44906,0.4481,0.44753,0.4471,0.4467,0.44638,0.4463,0.4462,0.44547,0.44476,0.44651,0.45154],[0.47093,0.46336,0.45782,0.45542,0.4538,0.45275,0.45246,0.45203,0.4518,0.45132,0.44961,0.44918,0.44815,0.44632,0.44536,0.44546,0.44568,0.4456,0.44533,0.44597,0.45142],[0.47191,0.46386,0.45901,0.45637,0.45494,0.45449,0.45503,0.45556,0.4553,0.4536,0.45089,0.45069,0.45063,0.45008,0.44851,0.44666,0.44578,0.44581,0.44587,0.44672,0.45246],[0.47279,0.46469,0.46045,0.4584,0.45764,0.45766,0.45759,0.45736,0.45613,0.45428,0.45169,0.45122,0.45162,0.45125,0.45046,0.44914,0.44749,0.4462,0.44624,0.44747,0.45345],[0.47319,0.46586,0.46184,0.46023,0.45941,0.45838,0.45682,0.45501,0.45331,0.45161,0.45062,0.45102,0.45144,0.45245,0.45381,0.45269,0.44965,0.44709,0.44649,0.44823,0.45405],[0.47295,0.46671,0.46315,0.46174,0.46106,0.45893,0.45542,0.45186,0.4495,0.44829,0.44769,0.44885,0.45063,0.45223,0.4541,0.45401,0.45161,0.44809,0.44675,0.44835,0.45413],[0.47295,0.46724,0.4643,0.46281,0.46147,0.45854,0.45444,0.45116,0.44943,0.44795,0.44705,0.44715,0.44911,0.45083,0.45246,0.45273,0.4512,0.44852,0.44705,0.4483,0.45396],[0.47276,0.46777,0.46509,0.46371,0.46123,0.45847,0.45474,0.45175,0.44989,0.44821,0.44731,0.44738,0.44949,0.45176,0.45355,0.45368,0.45153,0.44846,0.44702,0.44847,0.45354],[0.4722,0.4678,0.46665,0.46751,0.46477,0.46101,0.45672,0.45291,0.45048,0.44885,0.44804,0.44891,0.45075,0.45169,0.45309,0.45212,0.44972,0.44725,0.44709,0.44854,0.45315],[0.47143,0.46763,0.46836,0.47346,0.47146,0.46344,0.45825,0.45468,0.45251,0.45137,0.45035,0.45129,0.45289,0.45365,0.45299,0.45084,0.44789,0.44652,0.44732,0.44941,0.45332],[0.46953,0.46635,0.46704,0.47329,0.47555,0.46799,0.45974,0.45565,0.45411,0.4527,0.45125,0.45099,0.45089,0.45177,0.45166,0.44933,0.44679,0.44693,0.44857,0.45044,0.45377],[0.46765,0.46561,0.46611,0.47126,0.47284,0.46482,0.45753,0.45457,0.45305,0.45153,0.45,0.44909,0.44828,0.44724,0.4473,0.44726,0.44739,0.44884,0.4504,0.45084,0.45335],[0.46712,0.46619,0.46625,0.46674,0.46304,0.4575,0.45388,0.45213,0.45072,0.44941,0.44812,0.44696,0.44666,0.44667,0.44749,0.44944,0.4511,0.45211,0.45185,0.45137,0.45292],[0.46595,0.46622,0.4657,0.4639,0.46164,0.45885,0.45647,0.45431,0.45259,0.45144,0.45044,0.45063,0.45096,0.45173,0.45278,0.45422,0.45461,0.45407,0.45268,0.45164,0.45251],[0.46446,0.4649,0.46526,0.46492,0.46418,0.46309,0.46201,0.46078,0.45945,0.45851,0.45762,0.45676,0.45659,0.45633,0.45607,0.45572,0.4553,0.45435,0.45324,0.452,0.45265],[0.46163,0.46206,0.46249,0.46292,0.46261,0.46209,0.46153,0.46059,0.45967,0.45877,0.45788,0.45721,0.45639,0.45518,0.45404,0.45319,0.45292,0.45266,0.45251,0.45279,0.45415],[0.45816,0.45852,0.45857,0.45863,0.45878,0.4584,0.45719,0.45611,0.45532,0.45471,0.45422,0.45373,0.45323,0.45274,0.45203,0.45138,0.45073,0.45051,0.45095,0.45209,0.45419],[0.45479,0.45443,0.4542,0.45427,0.45348,0.4526,0.45194,0.4513,0.45098,0.4507,0.4504,0.45005,0.44971,0.44949,0.44954,0.44982,0.44971,0.44982,0.45027,0.4514,0.45309],[0.45179,0.45127,0.45084,0.4504,0.44996,0.44957,0.44933,0.44909,0.44885,0.44862,0.44838,0.44814,0.44795,0.44814,0.44861,0.44911,0.44998,0.45085,0.45172,0.45245,0.45355],[0.45018,0.4498,0.44953,0.44927,0.44904,0.44884,0.44864,0.44845,0.44825,0.44806,0.44789,0.44774,0.44785,0.44803,0.44823,0.4485,0.449,0.44968,0.45053,0.45138,0.45224],[0.4494,0.44924,0.44915,0.44906,0.44897,0.44888,0.44879,0.4487,0.4486,0.4485,0.4484,0.44836,0.44846,0.44856,0.44884,0.44913,0.44955,0.45025,0.45095,0.45165,0.45236],[0.44926,0.44921,0.44919,0.44917,0.44914,0.44917,0.4492,0.44924,0.44927,0.44931,0.44934,0.44938,0.44947,0.44959,0.44971,0.44983,0.44995,0.45018,0.45044,0.45069,0.45094],[0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045,0.45045]]},{"name":"root-right","part":1,"x":[0.05469,0.06021,0.06572,0.07124,0.07676,0.08228,0.08779,0.09331,0.09883,0.10435,0.10986,0.11538,0.1209,0.12642,0.13193,0.13745,0.14297,0.14849,0.154,0.15952,0.16504,0.17056,0.17607,0.18159,0.18711,0.19263,0.19814,0.20366,0.20918,0.2147,0.22021,0.22573,0.23125],"top":[1.53438,1.54042,1.54594,1.55076,1.55493,1.55869,1.56225,1.56581,1.56942,1.57291,1.57607,1.57872,1.58135,1.5839,1.586,1.58728,1.5875,1.5875,1.5875,1.5875,1.58726,1.58539,1.58234,1.57894,1.576,1.57341,1.57074,1.56779,1.564,1.55944,1.55553,1.55313,1.55156],"bottom":[1.53438,1.53142,1.52867,1.52616,1.52383,1.52166,1.51968,1.51786,1.51589,1.51409,1.51283,1.5125,1.5125,1.5125,1.5125,1.5125,1.51259,1.51338,1.51473,1.51633,1.51795,1.51997,1.5223,1.52472,1.52703,1.52915,1.53132,1.53384,1.53729,1.54167,1.54584,1.54899,1.55156],"z":[[0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823,0.44823],[0.44952,0.44955,0.44963,0.44987,0.45012,0.45036,0.4506,0.45084,0.45107,0.45112,0.45114,0.45123,0.45133,0.45143,0.45152,0.45162,0.4517,0.45164,0.45154,0.45132,0.4511],[0.45088,0.45047,0.45005,0.44961,0.44955,0.44955,0.44989,0.45059,0.45158,0.45262,0.45366,0.4547,0.45563,0.4562,0.45653,0.45661,0.45668,0.45652,0.45563,0.45473,0.45384],[0.45193,0.45134,0.45075,0.45015,0.44956,0.44896,0.44894,0.44934,0.45071,0.45262,0.45453,0.45623,0.4563,0.45628,0.45612,0.45573,0.45554,0.45536,0.45496,0.4537,0.45246],[0.4534,0.45257,0.4515,0.45068,0.44991,0.44914,0.44858,0.44867,0.4487,0.44916,0.44963,0.4501,0.45071,0.45136,0.45204,0.45272,0.45344,0.45324,0.45246,0.45142,0.45029],[0.45484,0.45387,0.4526,0.45133,0.45021,0.44946,0.44881,0.44829,0.4485,0.44905,0.45065,0.45207,0.45315,0.45358,0.45399,0.45489,0.45562,0.45528,0.45389,0.45236,0.45026],[0.45717,0.45571,0.454,0.45251,0.4511,0.45002,0.44927,0.44862,0.448,0.44767,0.44765,0.44825,0.4492,0.45067,0.45319,0.45562,0.45787,0.45835,0.45642,0.4533,0.44978],[0.45998,0.45825,0.45618,0.45412,0.45308,0.4521,0.45113,0.45022,0.44963,0.44908,0.44858,0.44793,0.44745,0.44753,0.4488,0.45265,0.45654,0.45807,0.45616,0.45207,0.44813],[0.46276,0.46035,0.45854,0.4574,0.45735,0.45698,0.45648,0.4556,0.45389,0.4527,0.45177,0.45056,0.44919,0.4476,0.44715,0.44958,0.45479,0.45796,0.45623,0.4516,0.44756],[0.46649,0.46297,0.46056,0.45963,0.46014,0.46058,0.45979,0.45896,0.4574,0.456,0.45503,0.45333,0.45135,0.44926,0.44737,0.4482,0.45382,0.45905,0.45773,0.45302,0.44862],[0.47022,0.46586,0.46201,0.45966,0.45822,0.4569,0.45519,0.45361,0.45265,0.45199,0.45176,0.45154,0.45136,0.45041,0.44852,0.44769,0.45082,0.45636,0.45803,0.45453,0.45007],[0.47404,0.46862,0.46361,0.46073,0.45955,0.45859,0.45747,0.45526,0.45306,0.45215,0.45171,0.45093,0.44968,0.44903,0.44839,0.44774,0.44798,0.45193,0.45704,0.45723,0.45253],[0.47713,0.47108,0.46555,0.46311,0.46254,0.4627,0.46245,0.46103,0.45719,0.45426,0.45386,0.45299,0.45188,0.45051,0.44913,0.44772,0.44704,0.44894,0.45494,0.45857,0.45482],[0.48028,0.47325,0.46764,0.46587,0.4659,0.46429,0.46255,0.46092,0.4585,0.4562,0.45514,0.45442,0.45369,0.45318,0.45226,0.44947,0.44731,0.44746,0.45253,0.45833,0.45625],[0.48029,0.47435,0.46879,0.46675,0.46639,0.46456,0.46044,0.45601,0.4526,0.45097,0.45096,0.45194,0.45234,0.4529,0.45284,0.45131,0.44872,0.44701,0.45018,0.45654,0.45571],[0.48257,0.4741,0.46875,0.46752,0.46634,0.46333,0.45809,0.45314,0.45039,0.44856,0.44717,0.4483,0.45131,0.45266,0.45233,0.45135,0.44896,0.44678,0.44924,0.45585,0.45553],[0.48131,0.47292,0.47017,0.4742,0.47268,0.46549,0.45842,0.45294,0.45012,0.44826,0.44697,0.44713,0.44978,0.45097,0.45202,0.4515,0.44763,0.44569,0.44826,0.45464,0.45559],[0.4776,0.47113,0.47053,0.47848,0.47985,0.47147,0.46186,0.45509,0.45113,0.44889,0.44823,0.4496,0.45251,0.45269,0.4511,0.44923,0.44566,0.44441,0.44721,0.45284,0.45579],[0.47608,0.46966,0.46905,0.47642,0.4818,0.47722,0.46764,0.45992,0.45656,0.45372,0.45187,0.45042,0.45121,0.45291,0.45198,0.44857,0.44496,0.44459,0.4473,0.45191,0.4559],[0.47615,0.46931,0.46834,0.47376,0.4797,0.47597,0.46643,0.45859,0.45661,0.45615,0.45423,0.45179,0.44891,0.44792,0.44747,0.44553,0.44409,0.44574,0.44872,0.45246,0.45573],[0.4758,0.46893,0.4683,0.47194,0.47322,0.46644,0.45868,0.45466,0.45293,0.45195,0.45096,0.44957,0.4473,0.44547,0.44461,0.44502,0.44716,0.44943,0.4507,0.45248,0.45482],[0.4707,0.46622,0.46695,0.4701,0.47039,0.46639,0.46174,0.45687,0.45332,0.45126,0.44956,0.44866,0.44814,0.44892,0.45042,0.45198,0.45351,0.45316,0.45199,0.45271,0.45434],[0.46524,0.46352,0.46507,0.46886,0.4715,0.47083,0.46872,0.46578,0.46385,0.46238,0.46084,0.45953,0.45874,0.45786,0.45761,0.45725,0.45522,0.45335,0.45184,0.4528,0.45383],[0.4616,0.46041,0.46215,0.46546,0.46835,0.46866,0.4679,0.46672,0.46549,0.46442,0.46336,0.46222,0.46096,0.45917,0.45764,0.45623,0.45453,0.45209,0.45124,0.4524,0.45498],[0.45887,0.45725,0.45808,0.46005,0.46239,0.4638,0.46393,0.46359,0.4632,0.4621,0.46094,0.45976,0.45839,0.45611,0.45379,0.45245,0.45119,0.44998,0.45015,0.45278,0.45575],[0.45713,0.4548,0.45364,0.45377,0.45509,0.4558,0.45654,0.45715,0.45747,0.45729,0.45651,0.45539,0.4541,0.45281,0.45116,0.44971,0.449,0.44901,0.45046,0.45343,0.4565],[0.45621,0.45332,0.45137,0.45001,0.44946,0.44933,0.44934,0.44991,0.44978,0.44962,0.44946,0.44926,0.44841,0.44796,0.44755,0.44736,0.44753,0.44897,0.4513,0.45432,0.45728],[0.45484,0.45233,0.45002,0.44863,0.44749,0.44657,0.44594,0.4453,0.44478,0.44464,0.44459,0.44478,0.44498,0.44517,0.44561,0.44617,0.44689,0.44763,0.4493,0.45143,0.45356],[0.45291,0.45091,0.44918,0.44792,0.44696,0.44607,0.44534,0.44488,0.44442,0.44399,0.44381,0.44378,0.44436,0.44528,0.44654,0.44851,0.45094,0.45267,0.45378,0.45463,0.45508],[0.45031,0.44921,0.4481,0.44728,0.44651,0.44583,0.44563,0.44548,0.44539,0.44566,0.44631,0.44715,0.44802,0.44921,0.45092,0.45263,0.45434,0.45604,0.45708,0.4578,0.45792],[0.45026,0.44999,0.44984,0.44969,0.45009,0.45049,0.45096,0.45145,0.45216,0.45287,0.45359,0.4543,0.45501,0.45572,0.4565,0.45728,0.45747,0.45758,0.4577,0.4578,0.45767],[0.45301,0.45304,0.45307,0.45311,0.45314,0.45315,0.45319,0.45334,0.45349,0.45364,0.45378,0.45393,0.45393,0.45389,0.45385,0.4538,0.45376,0.45372,0.45367,0.45363,0.45359],[0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025,0.45025]]},{"name":"scion-left","part":3,"x":[-0.1375,-0.13569,-0.13389,-0.13208,-0.13027,-0.12847,-0.12666,-0.12485,-0.12305,-0.12124,-0.11943,-0.11763,-0.11582,-0.11401,-0.11221,-0.1104,-0.10859,-0.10679,-0.10498,-0.10317,-0.10137,-0.09956,-0.09775,-0.09595,-0.09414,-0.09233,-0.09053,-0.08872,-0.08691,-0.08511,-0.0833,-0.08149,-0.07969],"top":[2.17891,2.18219,2.18512,2.18747,2.18908,2.19033,2.19137,2.19229,2.19316,2.19408,2.19506,2.19603,2.19693,2.19772,2.19832,2.19874,2.19914,2.19949,2.19976,2.19994,2.2,2.19982,2.1994,2.19879,2.19807,2.19728,2.19647,2.19546,2.19424,2.19279,2.19111,2.18878,2.18594],"bottom":[2.17891,2.1771,2.17545,2.17401,2.1728,2.17163,2.17055,2.16964,2.16899,2.16867,2.16845,2.16826,2.16812,2.16802,2.16797,2.16803,2.16831,2.16873,2.16926,2.16983,2.17037,2.17096,2.17163,2.17235,2.1731,2.17385,2.17454,2.17508,2.17564,2.17641,2.17761,2.18099,2.18594],"z":[[0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093,0.31093],[0.31523,0.31499,0.31474,0.3145,0.31425,0.31401,0.31376,0.31351,0.31326,0.31301,0.31275,0.3125,0.31225,0.312,0.31175,0.31149,0.31128,0.31114,0.31096,0.31078,0.3106],[0.31825,0.31788,0.3175,0.31712,0.31666,0.31619,0.31572,0.31523,0.31475,0.31426,0.31378,0.31329,0.31281,0.31233,0.31212,0.31188,0.31164,0.31164,0.31164,0.31169,0.31173],[0.32103,0.32039,0.31974,0.31906,0.31825,0.3175,0.31676,0.31603,0.31535,0.31468,0.314,0.31344,0.31294,0.31262,0.31254,0.31238,0.31255,0.31277,0.31322,0.31369,0.314],[0.32309,0.32241,0.32149,0.32049,0.31944,0.31842,0.3175,0.31658,0.31566,0.3149,0.31427,0.31366,0.31332,0.31305,0.31301,0.31327,0.31359,0.31423,0.31487,0.31552,0.31603],[0.32464,0.3238,0.32273,0.32153,0.32034,0.31914,0.31799,0.31712,0.31634,0.31567,0.31508,0.31472,0.31438,0.31415,0.3142,0.31436,0.31498,0.31571,0.31648,0.31726,0.31759],[0.32597,0.32485,0.32344,0.32216,0.32084,0.31958,0.31874,0.31808,0.31758,0.31718,0.31681,0.31653,0.31626,0.31601,0.31587,0.31613,0.31654,0.31721,0.31806,0.31854,0.3184],[0.32707,0.32552,0.32393,0.32254,0.32121,0.32054,0.31997,0.31957,0.31951,0.31952,0.31919,0.31886,0.31853,0.31819,0.31788,0.31787,0.3181,0.31863,0.31922,0.31934,0.31893],[0.32782,0.32616,0.32445,0.32295,0.32192,0.32142,0.32141,0.3216,0.32187,0.32199,0.32184,0.32149,0.32114,0.32065,0.32001,0.31966,0.31961,0.32,0.32035,0.32025,0.31946],[0.3286,0.32689,0.32509,0.32374,0.32296,0.32277,0.32316,0.32378,0.32419,0.32442,0.32433,0.32406,0.32338,0.32271,0.32196,0.32133,0.32107,0.32125,0.3216,0.32155,0.32079],[0.32961,0.32766,0.32581,0.32444,0.32397,0.32424,0.32501,0.32582,0.32626,0.32661,0.32647,0.32605,0.32549,0.3247,0.32386,0.32304,0.32254,0.32262,0.32283,0.32291,0.32225],[0.33071,0.32861,0.32656,0.32528,0.32492,0.32551,0.3265,0.32749,0.32812,0.32834,0.32827,0.32786,0.32719,0.32634,0.32545,0.32451,0.32403,0.32398,0.32418,0.32427,0.32369],[0.33186,0.32984,0.32759,0.32603,0.32579,0.32647,0.3278,0.32883,0.32964,0.3299,0.32966,0.3293,0.32864,0.32775,0.32687,0.32596,0.32531,0.3252,0.3254,0.32528,0.3245],[0.3327,0.33084,0.32859,0.32677,0.32647,0.32743,0.32885,0.33021,0.33089,0.33104,0.33087,0.33045,0.32988,0.32907,0.32814,0.3272,0.32659,0.32642,0.32643,0.32627,0.32519],[0.33298,0.3314,0.32917,0.32757,0.3272,0.32821,0.32992,0.33121,0.33192,0.33215,0.33202,0.33147,0.33086,0.33016,0.32939,0.32844,0.32773,0.3275,0.32745,0.32714,0.32595],[0.33301,0.33154,0.32947,0.3279,0.3277,0.32891,0.33072,0.33208,0.33289,0.33301,0.33286,0.33235,0.33179,0.33118,0.33042,0.32964,0.32885,0.32854,0.32843,0.32806,0.32683],[0.33333,0.33192,0.32986,0.32822,0.32823,0.32958,0.33141,0.33291,0.33382,0.33381,0.33371,0.3332,0.33268,0.33208,0.33138,0.33062,0.3299,0.32964,0.32944,0.32907,0.32794],[0.33362,0.33243,0.33042,0.32875,0.32857,0.32998,0.33181,0.33356,0.33435,0.33455,0.33454,0.33406,0.33356,0.33302,0.33231,0.33161,0.33092,0.3304,0.33023,0.32985,0.32866],[0.33356,0.33269,0.33075,0.32922,0.32896,0.33024,0.33208,0.33383,0.33486,0.3352,0.33515,0.33481,0.33435,0.33382,0.33316,0.33247,0.33183,0.33139,0.331,0.33056,0.32943],[0.33328,0.33258,0.33075,0.32932,0.32919,0.33042,0.3324,0.33413,0.33514,0.33567,0.33562,0.3354,0.33507,0.33454,0.33389,0.33324,0.33258,0.33219,0.33178,0.3312,0.33023],[0.33299,0.33237,0.3308,0.32936,0.32908,0.33033,0.33221,0.33401,0.3352,0.33584,0.33592,0.33581,0.33547,0.33499,0.33438,0.33375,0.33315,0.33267,0.33219,0.33149,0.33054],[0.33274,0.33217,0.33082,0.32942,0.3291,0.33015,0.33189,0.33363,0.33495,0.33568,0.33589,0.33585,0.33566,0.33523,0.33472,0.3342,0.33365,0.33309,0.33253,0.33184,0.33078],[0.33265,0.33204,0.3307,0.32941,0.32906,0.32979,0.33142,0.33305,0.3344,0.33522,0.33561,0.33561,0.33551,0.33523,0.33475,0.33425,0.33385,0.33334,0.33281,0.33209,0.331],[0.33212,0.3316,0.33038,0.32924,0.32892,0.32941,0.33082,0.33225,0.33349,0.33437,0.3349,0.33506,0.33508,0.33482,0.33451,0.33419,0.33393,0.3336,0.33308,0.33235,0.33133],[0.33153,0.33089,0.3298,0.32873,0.3284,0.3288,0.32995,0.33118,0.3324,0.33321,0.33373,0.33407,0.33404,0.3339,0.33379,0.33369,0.33362,0.3335,0.33331,0.33263,0.33168],[0.33056,0.32995,0.32897,0.32818,0.32778,0.32811,0.32883,0.32998,0.33091,0.33161,0.33232,0.33254,0.33271,0.33284,0.33287,0.33295,0.33316,0.33331,0.33326,0.3329,0.33203],[0.32957,0.32898,0.32824,0.32759,0.32725,0.32735,0.32776,0.3285,0.32929,0.32991,0.33043,0.3308,0.33106,0.33127,0.33161,0.33193,0.33246,0.33282,0.33302,0.33288,0.33228],[0.32858,0.32809,0.32741,0.327,0.32672,0.32657,0.32683,0.32715,0.32765,0.32814,0.32863,0.32901,0.32931,0.32975,0.33024,0.3309,0.33149,0.33199,0.33237,0.33229,0.33198],[0.32747,0.32708,0.32664,0.32634,0.32609,0.32602,0.32603,0.32629,0.32656,0.32683,0.32716,0.32754,0.32801,0.32859,0.32922,0.32985,0.33043,0.33097,0.33115,0.33125,0.33099],[0.32649,0.32614,0.32591,0.32563,0.32556,0.32551,0.32548,0.3256,0.32574,0.32594,0.32622,0.32662,0.32713,0.32765,0.32817,0.32872,0.32926,0.32961,0.32976,0.32987,0.32977],[0.32549,0.32539,0.32532,0.32526,0.32521,0.32516,0.32514,0.32528,0.32543,0.3256,0.3259,0.32621,0.32654,0.32693,0.32736,0.32779,0.32808,0.32829,0.32849,0.32855,0.32858],[0.32505,0.32503,0.325,0.32497,0.32494,0.32497,0.32504,0.32511,0.32518,0.32527,0.32536,0.32548,0.32565,0.32583,0.326,0.32617,0.32635,0.32652,0.32669,0.32682,0.32695],[0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492,0.32492]]},{"name":"scion-right","part":3,"x":[-0.02734,-0.02556,-0.02378,-0.022,-0.02021,-0.01843,-0.01665,-0.01487,-0.01309,-0.0113,-0.00952,-0.00774,-0.00596,-0.00417,-0.00239,-0.00061,0.00117,0.00295,0.00474,0.00652,0.0083,0.01008,0.01187,0.01365,0.01543,0.01721,0.01899,0.02078,0.02256,0.02434,0.02612,0.02791,0.02969],"top":[2.18906,2.19374,2.19781,2.20065,2.20238,2.20379,2.20493,2.20589,2.20676,2.20761,2.20848,2.20932,2.21005,2.2106,2.2109,2.21094,2.21094,2.21094,2.21094,2.21094,2.21094,2.2108,2.21034,2.20962,2.20876,2.20782,2.20691,2.20597,2.20488,2.20359,2.202,2.19971,2.19688],"bottom":[2.18906,2.18641,2.18416,2.18285,2.18233,2.18191,2.18158,2.18136,2.18126,2.18125,2.18125,2.18125,2.18125,2.18125,2.18125,2.18128,2.18151,2.18191,2.18241,2.18296,2.18351,2.18404,2.18463,2.18527,2.18599,2.18677,2.18762,2.18859,2.1897,2.19099,2.1925,2.19449,2.19688],"z":[[0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334,0.33334],[0.3297,0.32998,0.33025,0.33043,0.33063,0.33084,0.33099,0.3311,0.33121,0.33132,0.33137,0.33139,0.33141,0.33152,0.33168,0.33185,0.33201,0.33227,0.33254,0.3328,0.33307],[0.32653,0.32684,0.3272,0.3276,0.32808,0.32857,0.32906,0.32958,0.33001,0.33011,0.33023,0.33025,0.33011,0.33011,0.3301,0.33011,0.33045,0.33098,0.33151,0.33205,0.33275],[0.32585,0.32593,0.32605,0.32622,0.3265,0.32692,0.3274,0.32806,0.32871,0.32936,0.32965,0.32982,0.32958,0.32933,0.3289,0.32882,0.32891,0.32937,0.33001,0.33099,0.33211],[0.32616,0.32622,0.32637,0.32645,0.32654,0.32668,0.32692,0.32745,0.32802,0.32867,0.3294,0.32965,0.32961,0.32922,0.32862,0.32809,0.32787,0.32792,0.32851,0.32954,0.33081],[0.32672,0.32694,0.32719,0.32739,0.32746,0.32749,0.32753,0.32763,0.32801,0.32844,0.32902,0.32957,0.32979,0.32956,0.32884,0.32808,0.32731,0.3271,0.32735,0.32813,0.32966],[0.32741,0.32784,0.32828,0.32866,0.32885,0.32878,0.32871,0.32864,0.32865,0.32874,0.32912,0.32963,0.32995,0.32981,0.32914,0.32828,0.32722,0.32661,0.32648,0.3272,0.32851],[0.32815,0.32878,0.32957,0.32998,0.33037,0.33037,0.3303,0.33004,0.32966,0.3294,0.32942,0.32969,0.33003,0.32997,0.32945,0.32851,0.32739,0.32637,0.32599,0.32622,0.32724],[0.32884,0.32978,0.33064,0.33131,0.33176,0.33189,0.33178,0.33133,0.33089,0.3304,0.33005,0.32995,0.33009,0.33013,0.32973,0.32879,0.32764,0.32626,0.32556,0.32549,0.32622],[0.32944,0.33056,0.33165,0.33256,0.33301,0.33307,0.33291,0.33254,0.33206,0.3315,0.33087,0.33056,0.33048,0.3303,0.33001,0.32916,0.32798,0.32629,0.32531,0.32491,0.32521],[0.32978,0.33112,0.33238,0.3334,0.33387,0.334,0.33396,0.33351,0.33296,0.33235,0.33172,0.33114,0.33096,0.33072,0.33039,0.32957,0.3283,0.32651,0.32516,0.32437,0.32445],[0.33,0.33141,0.3328,0.33395,0.33461,0.33479,0.33458,0.33415,0.33366,0.33304,0.33241,0.33176,0.3314,0.33114,0.33086,0.33005,0.32859,0.32669,0.32508,0.32404,0.32374],[0.33021,0.33165,0.33313,0.33444,0.33508,0.33522,0.33513,0.33471,0.33419,0.33361,0.333,0.33238,0.33182,0.33155,0.33128,0.3305,0.32886,0.3269,0.32503,0.3238,0.32323],[0.33033,0.33176,0.33334,0.33476,0.33543,0.33559,0.33543,0.33502,0.33453,0.33396,0.3333,0.33266,0.33208,0.33171,0.33144,0.3307,0.32925,0.3272,0.32515,0.3237,0.32304],[0.33059,0.33199,0.33376,0.33509,0.33571,0.33582,0.33569,0.33523,0.33478,0.33424,0.33358,0.33292,0.33231,0.3319,0.33154,0.33085,0.32956,0.3275,0.32543,0.3238,0.32294],[0.33094,0.33252,0.33432,0.33547,0.336,0.33601,0.33581,0.33535,0.33489,0.33433,0.3337,0.33302,0.33242,0.33204,0.33166,0.33099,0.32981,0.32779,0.32572,0.32402,0.32313],[0.33132,0.3331,0.33491,0.33588,0.33627,0.33621,0.33587,0.33546,0.33488,0.33432,0.33377,0.33315,0.33255,0.33217,0.33188,0.33129,0.33019,0.3283,0.32625,0.32443,0.32341],[0.3319,0.33369,0.33544,0.33625,0.33647,0.33628,0.33594,0.33547,0.33489,0.33434,0.3338,0.33326,0.3327,0.3324,0.33211,0.33165,0.33067,0.32901,0.32698,0.325,0.32376],[0.33219,0.33405,0.33585,0.3366,0.33667,0.33632,0.33588,0.33544,0.33492,0.33439,0.33385,0.33327,0.33272,0.33238,0.33214,0.33183,0.33097,0.3295,0.3275,0.32558,0.32406],[0.33199,0.33388,0.33576,0.33644,0.33669,0.33626,0.33581,0.33537,0.33492,0.33436,0.33379,0.33322,0.33271,0.33223,0.33197,0.33169,0.331,0.32981,0.32802,0.32615,0.32455],[0.33107,0.33291,0.33475,0.33591,0.33612,0.33603,0.33562,0.33518,0.33473,0.33428,0.33373,0.33319,0.3327,0.33222,0.33177,0.33124,0.33059,0.32955,0.32811,0.32637,0.3249],[0.33028,0.33184,0.33344,0.33472,0.33541,0.33545,0.33529,0.33489,0.33448,0.33408,0.33364,0.33315,0.33267,0.33219,0.33169,0.33105,0.33021,0.32926,0.32787,0.32644,0.32513],[0.3295,0.33088,0.33253,0.33371,0.33445,0.33478,0.33473,0.33451,0.33413,0.33375,0.33343,0.33328,0.33296,0.33266,0.33218,0.33141,0.33032,0.32927,0.32792,0.32659,0.3254],[0.32898,0.33022,0.33155,0.33276,0.33357,0.33406,0.33396,0.33383,0.33369,0.33345,0.33331,0.33332,0.33335,0.3332,0.33264,0.33196,0.33088,0.32959,0.32821,0.32695,0.32575],[0.32829,0.32944,0.33071,0.33184,0.33259,0.33288,0.33311,0.333,0.33289,0.33304,0.3332,0.33352,0.33374,0.33357,0.33315,0.33237,0.33131,0.33005,0.32876,0.32747,0.32624],[0.32753,0.32862,0.32958,0.33045,0.33116,0.33163,0.33184,0.33217,0.33235,0.33279,0.3332,0.33352,0.33376,0.33373,0.33318,0.3324,0.33138,0.33017,0.32897,0.32777,0.32656],[0.32649,0.32737,0.32819,0.329,0.32968,0.33029,0.33095,0.33137,0.33194,0.33266,0.33317,0.3335,0.33367,0.33348,0.333,0.33223,0.33117,0.33004,0.32891,0.32779,0.3267],[0.3256,0.32629,0.32711,0.32793,0.32876,0.32958,0.33042,0.33126,0.33208,0.33268,0.33312,0.33331,0.33332,0.33308,0.33257,0.33172,0.33082,0.3298,0.32879,0.32779,0.32687],[0.32599,0.32685,0.32772,0.32859,0.32946,0.33034,0.33107,0.33173,0.33224,0.33258,0.33281,0.33287,0.33271,0.3323,0.33188,0.33128,0.33052,0.32968,0.3288,0.32799,0.32719],[0.3282,0.32886,0.32954,0.33021,0.33083,0.33123,0.33152,0.33187,0.33196,0.33207,0.33201,0.33191,0.33165,0.3314,0.33106,0.33057,0.33007,0.32962,0.32914,0.32854,0.32794],[0.33077,0.33104,0.33125,0.33137,0.33151,0.33155,0.33144,0.33133,0.33125,0.33122,0.33109,0.33088,0.33068,0.33048,0.33031,0.33014,0.32992,0.32967,0.32934,0.32905,0.32884],[0.33093,0.33086,0.3308,0.33073,0.33067,0.3306,0.33054,0.33047,0.33041,0.33034,0.33028,0.33021,0.33015,0.33008,0.33002,0.32995,0.32989,0.32982,0.32976,0.3297,0.32964],[0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997,0.32997]]}];
function gMakeMouthMorph(geo,part){
 const pa=geo.attributes.position,na=geo.attributes.normal,delta=new Float32Array(pa.count*3),target=pa.array.slice();
 for(let i=0;i<pa.count;i++){
  const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i);let dy=0,dz=0;
  if(part===1){
   const w=(1-gSmooth(.133,.255,Math.abs(x+.005)))*gSmooth(.20,.365,z)*gSmooth(1.06,1.095,y)*(1-gSmooth(1.13,1.238,y));
   dy=.033*w;dz=.0015*w;
  }else{
   const w=(1-gSmooth(.04,.083,Math.abs(x+.047)))*gSmooth(.21,.29,z)*gSmooth(2.02,2.05,y)*(1-gSmooth(2.07,2.112,y));
   const around=(1-gSmooth(.065,.108,Math.abs(x+.047)))*gSmooth(.235,.302,z);
   // The sculpted lower lip and chin open independently of the eyes.
   const lower=gSmooth(2.015,2.045,y)*(1-gSmooth(2.065,2.082,y)),upper=gSmooth(2.065,2.078,y)*(1-gSmooth(2.095,2.113,y));
   dy=(-.035*lower+.010*upper)*around;dz=(.009*lower+.002*upper)*around;
  }
  delta[i*3+1]=dy;delta[i*3+2]=dz;target[i*3+1]+=dy;target[i*3+2]+=dz;
 }
 const temp=new THREE.BufferGeometry();temp.setAttribute('position',new THREE.BufferAttribute(target,3));temp.setIndex(geo.index);temp.computeVertexNormals();
 const nd=new Float32Array(na.array.length),norm=temp.attributes.normal.array;
 for(let i=0;i<nd.length;i++)nd[i]=norm[i]-na.array[i];
 geo.morphTargetsRelative=true;geo.morphAttributes.position=[new THREE.BufferAttribute(delta,3)];geo.morphAttributes.normal=[new THREE.BufferAttribute(nd,3)];temp.dispose();
}
// Close the sculpt's actual eye aperture: compress the eyeball region to a
// fine curved crease and draw the surrounding upper/lower skin over it.
function gMakeBlinkMorph(geo,part){
 const pa=geo.attributes.position,na=geo.attributes.normal,delta=new Float32Array(pa.count*3),target=pa.array.slice();
 const eyes=GRAFT_LID_DATA.filter(D=>D.part===part),margin=part===1?.044:.017,shrink=.035;
 for(let i=0;i<pa.count;i++){
  const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i);
  for(const D of eyes){
   if(x<D.x[0]||x>D.x[D.x.length-1])continue;
   const ix=(x-D.x[0])/(D.x[D.x.length-1]-D.x[0])*(D.x.length-1),k=Math.min(D.x.length-2,Math.floor(ix)),u=ix-k;
   const T=glerp(D.top[k],D.top[k+1],u),B=glerp(D.bottom[k],D.bottom[k+1],u);
   if(y>T+margin||y<B-margin||T-B<.0003)continue;
   const seam=glerp(T,B,.79),t0=seam+(T-seam)*shrink,b0=seam+(B-seam)*shrink;
   const front=part===1?gSmooth(.30,.41,z):gSmooth(.24,.30,z);
   const edge=gSmooth(0,part===1?.012:.004,x-D.x[0])*gSmooth(0,part===1?.012:.004,D.x[D.x.length-1]-x);
   let dY=0,dZ=0;
   if(y>=T)dY=(t0-T)*(1-gSmooth(0,margin,y-T));else if(y<=B)dY=(b0-B)*(1-gSmooth(0,margin,B-y));else {
    dY=seam+(y-seam)*shrink-y;
    const row=16,dep=glerp(D.z[k][row],D.z[k+1][row],u);
    dZ=(dep-z)*.68*Math.sin(Math.PI*clamp((y-B)/(T-B),0,1));
   }
   delta[i*3+1]+=dY*edge*front;delta[i*3+2]+=dZ*edge*front;
  }
  target[i*3+1]+=delta[i*3+1];target[i*3+2]+=delta[i*3+2];
 }
 const temp=new THREE.BufferGeometry();temp.setAttribute('position',new THREE.BufferAttribute(target,3));temp.setIndex(geo.index);temp.computeVertexNormals();
 const dn=new Float32Array(na.array.length),norm=temp.attributes.normal.array;for(let i=0;i<dn.length;i++)dn[i]=norm[i]-na.array[i];
 geo.morphAttributes.position.push(new THREE.BufferAttribute(delta,3));geo.morphAttributes.normal.push(new THREE.BufferAttribute(dn,3));temp.dispose();
}
function gMakeScionSpeechMorphs(geo){
 const pa=geo.attributes.position,na=geo.attributes.normal;
 for(const round of [true,false]){
  const delta=new Float32Array(pa.count*3),target=pa.array.slice();
  for(let i=0;i<pa.count;i++){
   const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),w=(1-gSmooth(.068,.115,Math.abs(x+.047)))*gSmooth(2.018,2.045,y)*(1-gSmooth(2.094,2.125,y))*gSmooth(.21,.295,z);
   delta[i*3]=(x+.047)*(round?-.38:.20)*w;delta[i*3+1]=(y-2.069)*(round?.24:-.12)*w;delta[i*3+2]=(round?.017:-.005)*w;
   for(let j=0;j<3;j++)target[i*3+j]+=delta[i*3+j];
  }
  const temp=new THREE.BufferGeometry();temp.setAttribute('position',new THREE.BufferAttribute(target,3));temp.setIndex(geo.index);temp.computeVertexNormals();
  const normals=temp.attributes.normal.array,dn=Float32Array.from(normals,(v,i)=>v-na.array[i]);
  geo.morphAttributes.position.push(new THREE.BufferAttribute(delta,3));geo.morphAttributes.normal.push(new THREE.BufferAttribute(dn,3));temp.dispose();
 }
}
function gBlinkPulse(t,start){
 // Short, natural close, a tiny closed hold, and slower reopening.
 return gSmooth(start,start+.075,t)*(1-gSmooth(start+.112,start+.245,t));
}
function gUpdateFace(){
 const t=graftIdle;
 // Vary the interval and add an occasional double blink; Scion blinks separately.
 const cycle=t%10.4;
 graftBlinkAmount=Math.max(gBlinkPulse(cycle,1.75),gBlinkPulse(cycle,5.30),.92*gBlinkPulse(cycle,5.67),gBlinkPulse(cycle,8.94));
 const sc=t%8.9;graftScionBlinkAmount=Math.max(gBlinkPulse(sc,2.38),gBlinkPulse(sc,6.62));
 if(graftMeshes[1]?.morphTargetInfluences){graftMeshes[1].morphTargetInfluences[0]=.82+.09*Math.sin(t*2.1+.7);graftMeshes[1].morphTargetInfluences[1]=graftBlinkAmount}
 if(graftMeshes[3]?.morphTargetInfluences){graftMeshes[3].morphTargetInfluences[0]=.075+.035*Math.sin(t*2.1+1.2);graftMeshes[3].morphTargetInfluences[1]=graftScionBlinkAmount;graftMeshes[3].morphTargetInfluences[2]=0;graftMeshes[3].morphTargetInfluences[3]=0}
}

async function loadGraft(){
 const data=await gunzip('assets/graft.mesh.gz'),dv=new DataView(data);let at=0;
 const uint=()=>{let v=dv.getUint32(at,true);at+=4;return v};
 const nParts=uint();if(nParts!==4)throw Error('Invalid GRAFT mesh');
 graftRig=createGraftRig();
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:0,side:THREE.DoubleSide});
 const partNames=['Rootstock_Body','Rootstock_Head','Rootstock_Mane','Scion'];
 for(let part=0;part<nParts;part++){
  const n=uint(),f=uint(),pos=new Float32Array(n*3),color=new Float32Array(n*3),ix=new Uint16Array(f*3);
  for(let k=0;k<3;k++){let q=0;for(let i=0;i<n;i++){q+=dv.getInt16(at,true);at+=2;pos[i*3+k]=q/10000}}
  for(let k=0;k<3;k++){let q=0;for(let i=0;i<n;i++){q=(q+dv.getUint8(at++))&255;let c=q/255;color[i*3+k]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}}
  for(let k=0;k<3;k++){let a=0;for(let i=0;i<f;i++){const z=dv.getUint16(at,true);at+=2;const d=(z>>>1)^-(z&1);let q=k===0?(a+=d):ix[i*3]+d;if(q<0||q>=n)throw Error('Broken GRAFT mesh indices');ix[i*3+k]=q}}
  const geom=new THREE.BufferGeometry(),bi=new Uint16Array(n*4),bw=new Float32Array(n*4);
  for(let i=0;i<n;i++){const ww=gWeights(pos.subarray(i*3,i*3+3),part);for(let j=0;j<4;j++){bi[4*i+j]=ww[j][0];bw[4*i+j]=ww[j][1]}}
  geom.setAttribute('position',new THREE.BufferAttribute(pos,3));geom.setAttribute('color',new THREE.BufferAttribute(color,3));geom.setAttribute('skinIndex',new THREE.BufferAttribute(bi,4));geom.setAttribute('skinWeight',new THREE.BufferAttribute(bw,4));geom.setIndex(new THREE.BufferAttribute(ix,1));geom.computeVertexNormals();
  if(part===1||part===3){gMakeMouthMorph(geom,part);gMakeBlinkMorph(geom,part);if(part===3)gMakeScionSpeechMorphs(geom)}
  const m=new THREE.SkinnedMesh(geom,mat);m.name=partNames[part];m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;graftRoot.add(m);graftRoot.updateMatrixWorld(true);m.bind(graftRig.skeleton);m.normalizeSkinWeights();graftMeshes.push(m);
 }
 if(at!==data.byteLength)throw Error('GRAFT data size mismatch');
 graftRoot.position.set(0,.0004,0);graftRoot.rotation.y=Math.atan2(GD.x,GD.z);
 scene.add(graftRoot);graftRoot.updateMatrixWorld(true);graftRig.skeleton.update();createGraftEffects();
 if(typeof arcContactFX!=='undefined')arcContactFX?.attach(graftMeshes);
}
function rootLocal(b){return graftRoot.worldToLocal(b.getWorldPosition(new THREE.Vector3()))}
function aimBone(b,child,p){
 const goal=b.parent.worldToLocal(graftRoot.localToWorld(p.clone())).sub(b.position).normalize();
 const d=child.position.clone().normalize();b.quaternion.setFromUnitVectors(d,goal);
 b.updateMatrixWorld(true);
}
function solveChain(a,b,c,end,pole){
 const start=rootLocal(a);const len1=b.position.length(),len2=c.position.length();
 const delta=end.clone().sub(start);let len=clamp(delta.length(),Math.abs(len1-len2)+.001,len1+len2-.001);
 const dir=delta.normalize();const p=pole.clone().sub(start);p.addScaledVector(dir,-p.dot(dir));
 if(p.lengthSq()<.00001){p.set(0,0,1);p.addScaledVector(dir,-p.dot(dir))}
 p.normalize();
 const d=(len1*len1-len2*len2+len*len)/(2*len);
 const e=start.clone().addScaledVector(dir,d).addScaledVector(p,Math.sqrt(Math.max(0,len1*len1-d*d)));
 const target=start.clone().addScaledVector(dir,len);
 aimBone(a,b,e);aimBone(b,c,target);
}
function setWorldHand(b,desired){
 const parentQ=b.parent.getWorldQuaternion(new THREE.Quaternion());
 const rootQ=graftRoot.getWorldQuaternion(new THREE.Quaternion());
 b.quaternion.copy(parentQ.invert().multiply(rootQ).multiply(desired));
 b.updateMatrixWorld(true);
}
const gDown=GV(0,-1,0);
function clawAim(A,dir,curl=0,guard=0){
 const q=new THREE.Quaternion().setFromUnitVectors(gDown,dir.clone().normalize());
 if(guard>.001){
  // Palm faces back toward the chest; the knuckles face the opponent.
  const Y=dir.clone().normalize().negate(),Z=GV(-A.s*.30,.03,-1);
  Z.addScaledVector(Y,-Z.dot(Y)).normalize();const X=Y.clone().cross(Z).normalize();
  const fistQ=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,Z));q.slerp(fistQ,guard);
 }
 setWorldHand(A.wrist,q);
 for(let j=0;j<4;j++){const dx=A.s*((.56+j*.10)-(.64+j*.046))*.62,adduct=-Math.atan2(dx,.126)*clamp(curl/1.5,0,1);
 A.fingers[j].quaternion.setFromAxisAngle(GV(1,0,0),-curl*(.96+.025*j)).multiply(new THREE.Quaternion().setFromAxisAngle(GV(0,0,1),adduct));
 A.distals[j].quaternion.setFromAxisAngle(GV(1,0,0),-curl*(.86+.035*j+.28*guard)).multiply(new THREE.Quaternion().setFromAxisAngle(GV(0,0,1),adduct*.18))}
}
function gPose(dt){
 if(!graftRig)return;
 const R=graftRig;graftIdle+=dt;let now=graftAction,t=now?.time||0;
 const phase=graftIdle*2.1,breath=Math.sin(phase);
 const guardCrouch=.052+.008*breath;
 let crouch=guardCrouch,lean=.030+.012*breath,twist=.034+.018*Math.sin(phase*.73),headPitch=-.018-.006*breath,neckPitch=.04*Math.sin(phase*.82+.8),headYaw=.025*Math.sin(phase*.71),branch=.05*Math.sin(phase*1.8);
 // Raised, closed fists with one hand slightly ahead. Elbows guard the ribs.
 let armGoals=R.arms.map(A=>({w:GV(A.s*(A.s===1?.505:.510),A.s===1?1.045:1.105,A.s===1?.550:.495).add(GV(A.s*.006*breath,.012*breath,.012*Math.sin(phase+A.s))),pole:GV(A.s*.655,.82,.075),dir:GV(-A.s*.20,.86,.47),curl:1.84,guard:1}));
 const guardLean=lean,guardTwist=twist,guardHeadPitch=headPitch;
 const goal=(i,w,p,d,curl,alpha=1)=>{
  const a=armGoals[i];a.w.lerp(w,alpha);a.pole.lerp(p,alpha);a.dir.lerp(d,alpha);a.curl=glerp(a.curl,curl,alpha);a.guard*=1-alpha;
 };
 if(now){
  const guardMix=1-envelope(t,0,.14,Math.max(.14,graftDefs[now.name].duration-.19),graftDefs[now.name].duration);
  if(now.name==='twig'){
   const w=envelope(t,.01,.13,.15,.30),j=envelope(t,.14,.30,.38,.83);
   lean=-.045*w+.10*j;twist=.15*w-.14*j;neckPitch+=.12*j;
   goal(0,GV(.57,.83,-.18),GV(.77,1.1,-.30),GV(.1,-.2,-1),.5,w);
   goal(0,GV(.23,.92,.73),GV(.53,1.15,.04),GV(.07,0,1),.48,j);
  }else if(now.name==='thorn'){
   const wind=envelope(t,.04,.38,.43,.67),strike=envelope(t,.42,.65,.77,1.35);
   crouch=.12*wind+.055*strike;lean=-.10*wind+.21*strike;twist=-.34*wind+.22*strike;headPitch=-.07*wind+.06*strike;neckPitch+=-.20*wind+.24*strike;branch+=.30*strike;
   goal(1,GV(-.58,.84,-.32),GV(-.83,1.00,-.46),GV(-.32,-.45,-.65),.5,wind);
   goal(1,GV(-.26,1.00,.72),GV(-.48,1.12,.07),GV(-.10,.03,1),.02,strike);
   goal(0,GV(.54,.62,-.10),GV(.65,.93,-.22),GV(.2,-1,.08),.24,Math.max(wind,strike));
  }else if(now.name==='crown'){
   const wind=envelope(t,.03,.37,.45,.70),lash=envelope(t,.40,.71,.84,1.43);
   crouch=.075*wind+.21*lash;lean=-.115*wind+.34*lash;headPitch=-.12*wind+.28*lash;neckPitch+=-.50*wind+.85*lash;branch+=.55*lash;headYaw+=.10*wind-.17*lash;
   for(let i=0;i<2;i++){let s=R.arms[i].s;goal(i,GV(s*.71,.57,-.37),GV(s*.76,.98,-.24),GV(s*.25,-.8,-.5),.26,Math.max(wind,lash))}
  }else if(now.name==='snare'){
   const w=envelope(t,.03,.47,.58,.96),cast=envelope(t,.54,.90,1.43,2.1);
   crouch=.09*w+.14*cast;lean=-.09*w+.20*cast;neckPitch+=.29*cast;branch+=.2*cast;
   for(let i=0;i<2;i++){let s=R.arms[i].s;goal(i,GV(s*.68,1.14,.12),GV(s*.78,1.2,-.15),GV(s*.7,.4,.5),.45,w);goal(i,GV(s*.35,.53,.59),GV(s*.64,1.0,.17),GV(s*.18,-.48,.9),.10,cast)}
  }else if(now.name==='harvest'){
   const w=envelope(t,.03,.32,.42,.65),grab=envelope(t,.35,.65,.88,1.23),lift=envelope(t,.87,1.24,1.52,2.04);
   crouch=.13*grab-.04*lift;lean=.18*grab-.12*lift;headPitch=.08*lift;neckPitch+=.48*lift;
   for(let i=0;i<2;i++){let s=R.arms[i].s;goal(i,GV(s*.68,.9,.03),GV(s*.81,1.05,-.16),GV(s*.5,-.22,.8),.05,w);goal(i,GV(s*.28,.94,.67),GV(s*.61,1.11,.15),GV(-s*.33,.02,.95),.65,grab);goal(i,GV(s*.28,1.62,.52),GV(s*.68,1.44,.02),GV(-s*.25,.72,.65),.58,lift)}
  }else if(now.name==='bloom'){
   const gather=envelope(t,.02,.68,.82,1.18),burst=graftBloom?(graftBloom.stage==='hold'?1:1-graftEase(graftBloom.stageTick/34)):envelope(t,.79,1.18,2.48,3.38);
   crouch=.18*gather-.05*burst;lean=.12*gather-.13*burst;headPitch=-.08*burst;neckPitch+=-.25*gather-.43*burst;branch+=.60*burst;
   for(let i=0;i<2;i++){let s=R.arms[i].s;goal(i,GV(s*.23,.95,.56),GV(s*.59,1.02,.17),GV(-s*.45,.05,.8),.58,gather);goal(i,GV(s*.84,1.55,.25),GV(s*.79,1.40,-.11),GV(s*.65,.45,.5),.02,burst)}
  }else if(now.name==='slam'){
   const wind=envelope(t,.02,.58,.73,.96),smash=envelope(t,.73,.96,1.12,1.7);
   crouch=-.03*wind+.24*smash;lean=-.13*wind+.36*smash;headPitch=-.10*wind+.10*smash;neckPitch+=-.26*wind+.43*smash;branch+=.45*smash;
   for(let i=0;i<2;i++){let s=R.arms[i].s;goal(i,GV(s*.65,1.83,.15),GV(s*.80,1.50,-.02),GV(s*.34,.82,.34),.20,wind);goal(i,GV(s*.37,.48,.58),GV(s*.62,.84,.18),GV(s*.10,-.82,.57),.10,smash)}
  }
  crouch=(crouch===guardCrouch?crouch:crouch+guardCrouch*guardMix);
  if(lean!==guardLean)lean+=guardLean*guardMix;if(twist!==guardTwist)twist+=guardTwist*guardMix;if(headPitch!==guardHeadPitch)headPitch+=guardHeadPitch*guardMix;
 }
 // Scion grab: rootstock strains, the stalk shakes, and a Guard counter
 // throws IAP free. Feet stay planted through the synchronized interaction.
 if(ambushGraft){
  const A=ambushGraft,t=A.stageTick/60;
  if(['climb','anticipate','bite'].includes(A.stage)){
   const b=A.stage==='climb'?easeAmbush(A.stageTick/DUEL_AMBUSH.climb):1,m=duelAmbushChomp(A);
   // Fear: sink into the knees, hunch the rootstock, withdraw the Scion,
   // squeeze both eyes, and raise the hands protectively around the head.
   const tremor=Math.sin(t*19)*b,flinch=m.contact||0;
   crouch+=.14*b+.035*flinch;lean+=.21*b+.045*flinch;twist+=.035*tremor;
   headPitch+=.16*b+.07*flinch;neckPitch+=.17*b+.13*flinch+.025*tremor;headYaw+=.035*tremor;
   branch+=.28*b+.08*tremor;
   for(let i=0;i<2;i++){const side=R.arms[i].s;goal(i,GV(side*.53,1.43,.16),GV(side*.84,1.10,-.05),GV(-side*.45,.70,.22),.45,.86*b)}
  }else if(A.stage==='counter'){
   const u=clamp(A.stageTick/56,0,1),w=Math.sin(Math.PI*u),j=Math.sin(t*25)*w;
   lean+=.28*w;twist+=.52*j;headPitch+=.18*j;neckPitch+=.55*j;headYaw+=.39*j;branch+=.49*j;
   for(let i=0;i<2;i++){const side=R.arms[i].s;goal(i,GV(side*.82,1.27,-.10),GV(side*.72,.94,-.18),GV(side*.5,.3,-.7),.15,w)}
  }
 }
 // Electrical current produces short, involuntary contractions without
 // moving the feet or overriding the knockout/victory animation.
 if(graftShock>.02&&!graftFinish?.defeated&&duelControl==='versus'){
  const sh=graftShock,j=Math.sin(graftShockClock*86)*sh,j2=Math.cos(graftShockClock*113)*sh;
  crouch+=.032*sh+.023*j;lean+=.052*j;twist+=.06*j2;headPitch+=.07*j;neckPitch+=.085*j2;headYaw+=.036*j;branch+=.12*j2;
  for(let i=0;i<2;i++){const side=R.arms[i].s;goal(i,GV(side*(.60+.025*j),1.09+.045*j2,.35),GV(side*.77,1.02,-.08),GV(-side*.25,.32,.84),.80,.32*sh)}
 }
 // Reactive impact and full-body weight transfer while the feet remain on the floor.
 let recoil=graftRecoil>0?Math.sin(Math.min(1,graftRecoil/.44)*Math.PI):0;
 lean-=.17*recoil*graftRecoilAmt;crouch+=.08*recoil;headPitch-=.11*recoil;neckPitch-=.28*recoil;
 for(let i=0;i<2;i++){let s=R.arms[i].s;goal(i,GV(s*.79,.72,-.14),GV(s*.71,1.07,-.19),GV(s*.55,-.7,-.22),.18,recoil*.8)}
 let ko=null,celebration=0,wave=0,graftTaunt=null;
 if(graftFinish?.defeated){
  ko=graftFinish.pose;const a=ko.arch,l=ko.land,z=ko.launch;
  // Full arc: hips thrust forward and the rootstock head and Scion
  // roll far back separately. Knees and talons relax into the final sprawl.
  crouch=-.015*z+.015*l;lean=-.63*a-.015*l;twist=.015*a;headPitch=-.94*a-.07*l;neckPitch=-.62*a-.08*l;headYaw=.03*a;branch=.34*a;
  for(let i=0;i<2;i++){const side=R.arms[i].s;goal(i,GV(side*(.81+.03*l),.86+.26*a-.22*l,-.22-.12*a),GV(side*.84,1.07,-.29),GV(side*.75,.12-.35*l,-.38),.14,Math.max(z,l))}
 }else if(graftFinish?.winner){
  const t=graftFinish.time;graftTaunt=sampleGraftTaunt(t,graftFinish.audioTime);celebration=graftTaunt.fold;
  const {fold,bow}=graftTaunt;
  crouch=.035+.05*bow;lean=.78*bow;twist=.025*fold;headPitch=.10*bow;
  neckPitch=-.87*bow;headYaw=(graftFinish.lookYaw||0)*.70;branch=.06*Math.sin(t*2)*bow;
  // Anatomical right forearm crosses at the waist; other claw opens beside the hip.
  goal(1,GV(.24,.76,.43+.26*bow),GV(-.72,.79,.11+.15*bow),GV(.92,-.05,.17),.55,fold);
  goal(0,GV(.63,.58,.20+.20*bow),GV(.77,.95,.03+.1*bow),GV(.06,-.93,.38),.21,fold);
 }
 const stepping=duelControl==='versus'?versusGraftStep:0;
 // The second guard idle uses the sampled ACCAD motion; retain the original
 // calibrated attack, walking, restraint and cinematic poses unchanged.
 const mocap=!now&&!ambushGraft&&!graftBloom&&!graftFinish&&graftRecoil<=.01&&graftShock<=.02&&stepping<.1&&graftIdleVersion==='mocap'&&typeof sampleGraftIdleV2==='function'?sampleGraftIdleV2(graftIdle):null;
 if(mocap){
  crouch=.052-mocap[1];lean=.030+mocap[6];twist=.034+mocap[7];headPitch=-.018+mocap[9];
  headYaw=mocap[10];
  for(let i=0;i<R.arms.length;i++){const a=R.arms[i],g=armGoals[i],h=12+3*i,e=18+3*i;
   g.w.set(a.s*(a.s===1?.505:.510)+mocap[h],(a.s===1?1.045:1.105)+mocap[h+1],(a.s===1?.550:.495)+mocap[h+2]);
   g.pole.add(GV(mocap[e],mocap[e+1],mocap[e+2]));
  }
 }
 graftRoot.updateMatrixWorld(true);
 for(let i=0;i<R.all.length;i++){let b=R.all[i];b.position.copy(R.rest[i]);b.quaternion.identity();b.scale.setScalar(1)}
 R.pelvis.position.y-=crouch;R.pelvis.position.z+=.045*lean;
 R.pelvis.rotation.set(ko?-.30*ko.arch:0,ko?0:.018*Math.sin(phase),ko?0:.009*breath);R.chest.rotation.set(lean,twist,ko?0:.016*Math.sin(phase*.85));R.head.rotation.set(headPitch,headYaw*.45,ko?0:-.012*Math.sin(phase));
 if(mocap){
  R.pelvis.position.x+=mocap[0];R.pelvis.position.z+=mocap[2];
  R.pelvis.rotation.set(mocap[3],mocap[4],mocap[5]);
  R.chest.rotation.z=mocap[8];R.head.rotation.y=mocap[10];R.head.rotation.z=mocap[11];
 }
 R.neck.rotation.set(neckPitch,headYaw,ko?0:.08*Math.sin(phase*.8));R.scion.rotation.set(ko?-.22*ko.arch:graftTaunt?-(lean+headPitch+neckPitch)+.035*graftTaunt.jaw:-neckPitch*.18,graftTaunt?headYaw*.86:-headYaw*.4,ko?0:.065*Math.sin(phase*1.1+.6));
 R.by['Branch L'].rotation.set(branch*.28,branch*.34,.06*Math.sin(phase*2)-branch*.34);
 R.by['Branch R'].rotation.set(-branch*.18,-branch*.29,-.06*Math.sin(phase*1.8)+branch*.38);
 graftRoot.updateMatrixWorld(true);
 for(const L of R.legs){
   const end=L.restA.clone();const step=Math.max(0,Math.sin((duelControl==='versus'?versusGraftPhase:graftIdle*17)+(L.s===1?0:Math.PI)))*stepping;
   end.y+=.075*step;end.z-=.11*step;
   if(ko){end.x+=L.s*.08*ko.land;end.y+=.09*ko.arch;end.z-=.17*ko.arch;end.z+=.04*ko.land}
   const pole=mocap?L.pole.clone().add(GV(...mocap.slice(L.s===1?24:27,L.s===1?27:30))):L.pole;
   solveChain(L.hip,L.knee,L.ankle,end,pole);
   setWorldHand(L.ankle,new THREE.Quaternion().setFromAxisAngle(GV(1,0,0),-.12*step));
 }
 for(let i=0;i<R.arms.length;i++){
  const A=R.arms[i],g=armGoals[i];solveChain(A.shoulder,A.elbow,A.wrist,g.w,g.pole);
   // In idle the hand follows the forearm, rather than bending sharply at the wrist.
   const forearm=rootLocal(A.wrist).sub(rootLocal(A.elbow)).normalize();
   clawAim(A,g.dir.clone().normalize().lerp(forearm,.73*g.guard).normalize(),g.curl,g.guard);
 }
 graftRoot.updateMatrixWorld(true);R.skeleton.update();gUpdateFace();
 // Rootstock and Scion expressions follow the actual fear and knockout beats.
 if(ambushGraft&&['climb','anticipate','bite'].includes(ambushGraft.stage)){
  const b=ambushGraft.stage==='climb'?easeAmbush(ambushGraft.stageTick/DUEL_AMBUSH.climb):1,m=duelAmbushChomp(ambushGraft);
  for(const part of [1,3]){const v=graftMeshes[part]?.morphTargetInfluences;if(v){v[0]=.45+.30*b+.20*m.contact;v[1]=.79*b+.21*m.contact}}
 }
 if(ko){for(const part of [1,3]){const v=graftMeshes[part]?.morphTargetInfluences;if(v){v[0]=.10+.90*ko.arch;v[1]=Math.max(.35*ko.arch,ko.land)}}}
 if(graftTaunt){const root=graftMeshes[1]?.morphTargetInfluences,v=graftMeshes[3]?.morphTargetInfluences;if(root)root[0]=.12;if(v){v[0]=graftTaunt.jaw;v[1]=Math.max(graftScionBlinkAmount,graftTaunt.blink);v[2]=graftTaunt.round;v[3]=graftTaunt.spread}}

}
let gFx,gFxTime=0,gFxType='wood',rootFX,rootFXMat,graftGlow,gSparks=[],gRing,bloomFX,bloomBranches=[];const gFxCenter=GV(0,0,0);
function createGraftEffects(){
 gFx=new THREE.Group();gFx.name='GRAFT impact effects';scene.add(gFx);gFx.visible=false;
 gRing=new THREE.Mesh(new THREE.RingGeometry(.20,.24,56),new THREE.MeshBasicMaterial({color:0xffc172,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false}));
 gRing.rotation.x=-Math.PI/2;gRing.position.y=.019;gFx.add(gRing);
 const sgeom=new THREE.IcosahedronGeometry(.035,0);
 for(let i=0;i<24;i++){const m=new THREE.Mesh(sgeom,new THREE.MeshBasicMaterial({color:i%3===0?0xe3c795:i%3===1?0x8f542b:0xffb06f,transparent:true,opacity:1,depthWrite:false}));gFx.add(m);gSparks.push(m)}
 graftGlow=new THREE.PointLight(0xffb468,1.5,2.6);gFx.add(graftGlow);
 rootFX=new THREE.Group();rootFX.name='Root Snare';rootFX.visible=false;scene.add(rootFX);
 rootFXMat=new THREE.MeshStandardMaterial({color:0x634028,roughness:.7,metalness:0});
 for(let i=0;i<7;i++){
  const a=i*Math.PI*2/7;const pts=[];for(let j=0;j<7;j++){const u=j/6,r=.60-.28*u;pts.push(GV(Math.cos(a+u*1.4)*r,.02+.53*Math.sin(u*Math.PI*.66),Math.sin(a+u*1.4)*r))}
  const tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),15,.035,6,false),rootFXMat);tube.castShadow=true;rootFX.add(tube);
  const thorn=new THREE.Mesh(new THREE.ConeGeometry(.045,.16,7),new THREE.MeshStandardMaterial({color:0xd3c6a6,roughness:.57}));thorn.position.copy(pts[6]);thorn.quaternion.setFromUnitVectors(GV(0,1,0),pts[6].clone().sub(pts[5]).normalize());thorn.castShadow=true;rootFX.add(thorn);
 }
 // Pale harvested faces on branching roots; cropped from David's own Scion mesh.
 bloomFX=new THREE.Group();bloomFX.name='Full Bloom';bloomFX.visible=false;scene.add(bloomFX);
 const sg=graftMeshes[3].geometry,sp=sg.attributes.position,sc=sg.attributes.color,si=sg.index.array,fp=[],fc=[];
 for(let k=0;k<si.length;k+=3){
  const ids=[si[k],si[k+1],si[k+2]];if(ids.every(i=>sp.getY(i)>2.025&&sp.getY(i)<2.245&&sp.getZ(i)>.20&&Math.abs(sp.getX(i))<.17)){
   for(const i of ids){fp.push((sp.getX(i)+.025)*.90,(sp.getY(i)-2.13)*.90,(sp.getZ(i)-.23)*.90);fc.push(sc.getX(i),sc.getY(i),sc.getZ(i))}
  }
 }
 const fm=new THREE.BufferGeometry();fm.setAttribute('position',new THREE.Float32BufferAttribute(fp,3));fm.setAttribute('color',new THREE.Float32BufferAttribute(fc,3));fm.computeVertexNormals();
 const faceMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,side:THREE.DoubleSide});
 for(let j=0;j<9;j++){
  const b=new THREE.Group();const side=j%2?1:-1,a=(j*.77)%Math.PI*2,h=.80+(j%4)*.37,r=.77+(j%3)*.16,pts=[];
  for(let k=0;k<8;k++){const u=k/7;pts.push(GV(side*(.30+r*u)+Math.sin(u*4+j)*.11*u,h*u,Math.cos(a+u*2)*.26+.13*u))}
  let tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),17,.042-(j%3)*.006,7,false),rootFXMat);tube.castShadow=true;b.add(tube);
  let face=new THREE.Mesh(fm,faceMat);face.position.copy(pts[7]);face.scale.setScalar(1+(j%3)*.24);face.rotation.y=side*.32;face.rotation.z=-side*.17;b.add(face);
  bloomFX.add(b);bloomBranches.push({b,face});
 }

}
function gSound(kind){
 if(!audioCtx||!fxGain||!soundOn)return;
 // Independent one-shot on each authoritative bite event; never cancel
 // the crunch on the lethal bite when the knockout cry begins.
 if(kind==='ambush'&&fxBuffers.ambushCrunch){
  try{const src=audioCtx.createBufferSource();src.buffer=fxBuffers.ambushCrunch;src.connect(fxGain);src.start();return}catch(e){console.warn('Chomp sound',e)}
 }
 try{const ac=audioCtx,t=ac.currentTime,d=kind==='slam'?.40:kind==='snare'?.48:.23;
 const b=ac.createBuffer(1,Math.ceil(ac.sampleRate*d),ac.sampleRate);const v=b.getChannelData(0),rnd=rng(++graftImpactSerial*3187);
 for(let i=0;i<v.length;i++){let u=i/v.length;v[i]=(rnd()*2-1)*Math.pow(1-u,3.5)*(.55+.35*Math.sin(i*.039))}
 const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();src.buffer=b;f.type='lowpass';f.frequency.value=kind==='slam'?650:kind==='snare'?1050:2300;g.gain.value=kind==='slam'?.38:.22;src.connect(f);f.connect(g);g.connect(fxGain);src.start();
 const o=ac.createOscillator(),og=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(kind==='slam'?95:155,t);o.frequency.exponentialRampToValueAtTime(34,t+d*.9);og.gain.setValueAtTime(.001,t);og.gain.linearRampToValueAtTime(.19,t+.022);og.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(og);og.connect(fxGain);o.start(t);o.stop(t+d);
 }catch(e){console.warn('GRAFT sound',e)}
}
function playGraftShockCrackle(strength,tick){
 if(strength<.04||!audioCtx||!fxGain||!soundOn||audioCtx.state!=='running'||tick-graftShockSoundAt<9)return;
 graftShockSoundAt=tick;
 try{
  const ac=audioCtx,d=.115,b=ac.createBuffer(1,Math.ceil(ac.sampleRate*d),ac.sampleRate),data=b.getChannelData(0),rnd=rng((Math.floor(tick)*719+9187)>>>0);
  for(let i=0;i<data.length;i++){const u=i/data.length,pulse=Math.pow(Math.max(0,Math.cos(u*26)),7);data[i]=(rnd()*2-1)*Math.pow(1-u,1.4)*(.17+.83*pulse)}
  const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();
  src.buffer=b;filter.type='highpass';filter.frequency.value=1500;gain.gain.value=.25*strength;src.connect(filter);filter.connect(gain);gain.connect(fxGain);src.start();
 }catch(e){console.warn('Arc contact crackle',e)}
}
function impactFx(p,kind='wood'){
 gFxCenter.copy(p);gFx.position.copy(p);gFxTime=.42;gFxType=kind;gFx.visible=true;gRing.visible=kind==='slam'||kind==='snare';gRing.material.color.set(kind==='snare'?0xe8b16d:0xffc172);gGlowReset();
}
function gGlowReset(){graftGlow.position.set(0,.15,0);graftGlow.color.set(gFxType==='beam'?0x80dfff:0xffb468);gSparks.forEach((m,i)=>m.material.color.set(gFxType==='beam'?0x8cf2ff:i%3===0?0xe3c795:i%3===1?0x8f542b:0xffb06f))}
function stepEffects(dt){
 if(gFxTime>0){gFxTime=Math.max(0,gFxTime-dt);const u=1-gFxTime/.42;gFx.visible=gFxTime>0;gRing.scale.setScalar(1+u*3);gRing.material.opacity=(1-u)*.68;
  graftGlow.intensity=(1-u)*1.4;for(let i=0;i<gSparks.length;i++){const p=gSparks[i],a=i*2.39996,r=u*(.25+(i%5)*.075);p.position.set(Math.cos(a)*r,.13+.48*Math.sin(Math.PI*u)*(1+(i%3)*.2),Math.sin(a)*r);p.rotation.set(u*7+i,u*8,0);p.scale.setScalar(Math.max(.01,1-u));p.material.opacity=1-u}}
 else if(gFx)gFx.visible=false;
 if(rootFX){const t=graftAction?.name==='snare'?graftAction.time:0,show=envelope(t,.72,.98,1.50,1.97);rootFX.visible=show>.001;rootFX.position.copy(graftRoot.position).addScaledVector(gFacing(),.95);rootFX.position.y=.005;rootFX.rotation.y=graftRoot.rotation.y;rootFX.scale.set(1,.02+.98*show,1)}
 if(bloomFX){const t=graftAction?.name==='bloom'?graftAction.time:0,show=graftBloom?(graftBloom.stage==='hold'?1:1-graftEase(graftBloom.stageTick/34)):envelope(t,.90,1.24,2.48,3.34);bloomFX.visible=show>.001;bloomFX.position.copy(graftRoot.position).addScaledVector(gFacing(),.30);bloomFX.rotation.y=graftRoot.rotation.y;for(let j=0;j<bloomBranches.length;j++){const {b,face}=bloomBranches[j];let u=show*gSmooth(.84+j*.026,1.42+j*.026,t);b.scale.set(.4+.6*u,.015+.985*u,.4+.6*u);b.rotation.z=Math.sin(graftIdle*2.8+j)*.045*u;face.scale.setScalar((1+(j%3)*.24)*Math.max(.01,gSmooth(1.3+j*.025,1.75+j*.025,t)))}}
}

function showGraftState(){
 if(duelControl!=='graft')return;
 const name=graftAction?.name,active=!!name;
 document.querySelector('.state-box').classList.toggle('active',active);
 $('state-label').textContent=name?graftDefs[name].name:'GRAFT ready';
 $('state-sub').textContent=name?graftDefs[name].desc:(graftIdleVersion==='mocap'?'ACCAD motion-capture idle':'Rootstock & Scion original idle');
 $('state-progress-fill').style.width=(name?graftAction.time/graftDefs[name].duration*100:(graftIdle%3)/3*100)+'%';
 $('queued').hidden=!graftQueue;$('queued').textContent=graftQueue?'Next: '+graftDefs[graftQueue].name:'';
 gbuttons.forEach(b=>{b.classList.toggle('selected',b.dataset.graft===name);b.classList.toggle('queued',b.dataset.graft===graftQueue);b.setAttribute('aria-pressed',String(b.dataset.graft===name))});
}
function triggerGraft(name){
 if(!ready||!graftRig||!graftDefs[name]||duelControl!=='graft')return;
 audioUnlock();if(graftAction){graftQueue=name;showGraftState();return}
 graftAction={name,time:0,hit:false};graftQueue=null;showGraftState();gSound('wind');
}
function updateGraft(dt){
 if(!graftRig)return;
 if(graftAction){
   const move=graftDefs[graftAction.name];graftAction.time=Math.min(move.duration,graftAction.time+dt);
   if(!graftAction.hit&&graftAction.time>=move.impact){
    graftAction.hit=true;let p=graftRoot.position.clone().addScaledVector(GD,graftAction.name==='bloom'?.37:.92);
    p.y=['slam','snare','bloom'].includes(graftAction.name)?.015:graftAction.name==='crown'?1.58:.90;
    impactFx(p,graftAction.name==='bloom'?'beam':graftAction.name);gSound(graftAction.name);
   }
   if(graftAction.time>=move.duration){graftAction=null;if(graftQueue){let q=graftQueue;graftQueue=null;triggerGraft(q)}}
 }
 gPose(dt);stepEffects(dt);showGraftState();
}
gbuttons.forEach(b=>b.addEventListener('click',()=>triggerGraft(b.dataset.graft)));
function stopFighters(){
 if(grannySound){try{grannySound.stop()}catch{}grannySound=null}if(granny){granny.hair.reset();granny.trail.update(null,0);granny.root.visible=false;granny.root.position.set(0,0,0);granny.root.rotation.set(0,0,0);granny.idle(0)}grannyIdle=grannyPreviewTime=0;grannyPreviewMove=null;
 resetKOShot();victoryConfetti?.hide();
 queued=null;action=null;idleTime=0;offset.set(0,0,0);worldRoot.position.set(0,0,0);worldRoot.rotation.set(0,0,0);worldRoot.scale.setScalar(1);graftRoot.scale.setScalar(1);graftRoot.rotation.set(0,0,0);ambushGraft=null;ambushRoot=null;ambushDeparture=null;graftFinish=null;graftBloom=null;fullBloomTentacles?.hide();bloomPopFX?.hide();bloomPopPlayed=bloomPopLanded=false;stopBattleVoice();stopAnnouncer();announcerPlayed.clear();vFlashFighter('iap',0);vFlashFighter('graft',0);
 if(poseNow){poseNow.set(firstIdle);setGeo(geom,poseNow)}
 if(hand)hand.visible=false;if(body){body.rotation.set(0,0,0);body.material[closedHandMatIndex].visible=true}if(bladeGroup)bladeGroup.visible=false;if(arcRoot)setArcVisible(false);if(whooshRoot)setWhooshVisible(false);
 if(fxSound){try{fxSound.stop()}catch(e){}fxSound=null}
 graftAction=null;graftQueue=null;graftRecoil=0;gFxTime=0;graftShock=graftShockClock=0;graftShockSoundAt=-Infinity;graftElectricity?.clear();
 if(gFx)gFx.visible=false;if(rootFX)rootFX.visible=false;if(bloomFX)bloomFX.visible=false;
}
// Entry is a one-time, intentional activation after the assets have finished loading.
// It also supplies the user gesture browsers require for game music and sound.
function presentDojoEntrance(){
 if(!ready||entered)return;
 worldRoot.visible=graftRoot.visible=contactShadow.visible=false;
 controls.target.set(0,1.25,0);camera.position.set(0,2.4,5.4);controls.update();
 $('entry-screen').hidden=false;
 $('load-fill').style.width='100%';$('load-text').textContent='Ready';
 setTimeout(()=>{
  $('loading').classList.add('done');
  setTimeout(()=>{
   $('loading').hidden=true;
   if(!entered){$('enter-dojo').disabled=false;$('enter-dojo').focus({preventScroll:true})}
  },450);
 },180);
}
function enterDojo(){
 if(!ready||entered||$('entry-screen').hidden||!$('loading').hidden)return;
 entered=true;document.body.dataset.entered='true';$('entry-screen').hidden=true;
 audioUnlock();showSelection();
 $('choose-iap').focus({preventScroll:true});
}
$('enter-dojo').addEventListener('click',enterDojo);

function showSelection(){
 if(!ready||!entered)return;if(duelControl==='versus'||netSocket||!$('net-lobby').hidden)leaveVersus();stopFighters();duelControl='select';document.body.dataset.fighter='select';
 worldRoot.visible=false;graftRoot.visible=false;contactShadow.visible=false;
 $('chooser').hidden=false;$('change-fighter').hidden=true;document.querySelector('.state-box').hidden=true;document.querySelector('.lower-ui').hidden=true;
 $('brand-mark').hidden=false;$('brand-mark').textContent='DOJO';$('brand-sub').textContent='Choose a fighter';setPickerMode('practice');
 // Subdued view of the dojo itself behind the selection panel.
 controls.target.set(0,1.25,0);camera.position.set(0,2.4,5.4);controls.update();
}
function selectFighter(w){
 if(!ready||!entered||!['iap','graft','granny'].includes(w)||w==='granny'&&!granny)return;audioUnlock();stopFighters();duelControl=w;document.body.dataset.fighter=w;
 worldRoot.visible=w==='iap';graftRoot.visible=w==='graft';contactShadow.visible=w==='iap';if(granny)granny.root.visible=w==='granny';
 graftRoot.position.set(0,.0004,0);graftRoot.rotation.y=Math.atan2(GD.x,GD.z);graftIdle=0;gPose(0);
 $('chooser').hidden=true;$('change-fighter').hidden=false;document.querySelector('.state-box').hidden=false;document.querySelector('.lower-ui').hidden=false;
 $('iap-actions').hidden=w!=='iap';$('graft-actions').hidden=w!=='graft';$('granny-actions').hidden=w!=='granny';
 $('graft-idle-mode').hidden=w!=='graft';
 $('brand-mark').hidden=false;$('brand-mark').textContent=duelName(w);$('brand-sub').textContent=w==='iap'?'Intelligent Alien Pachyderm':w==='graft'?'The Orchard Keeper • by David':'Granny Claws';
 if(w==='graft'){showGraftState();graftResetCamera()}else if(w==='granny'){setState('idle');granny.root.rotation.y=.35;camera.fov=42;camera.updateProjectionMatrix();controls.target.set(0,1,0);camera.position.set(1.65,1.65,3.5);controls.minDistance=1.5;controls.maxDistance=6;controls.update()}else{setState('idle');controls.target.set(0,.62,.04);resetCamera()}
}
const grannyMoveDuration=m=>DUEL_MOVES.granny[m]?.duration||.3;
function grannyPlayMove(move,seek=0){
 if(move==='taunt')return;
 if(duelIsQuick(move)){playQuickAttackFX(move);return}
 if(grannySound){try{grannySound.stop()}catch{}grannySound=null}
 if(audioCtx&&fxBuffers[move]&&seek<fxBuffers[move].duration){const src=audioCtx.createBufferSource();src.buffer=fxBuffers[move];src.connect(fxGain);grannySound=src;src.onended=()=>{if(grannySound===src)grannySound=null};src.start(0,seek)}else gSound(move)
}
function triggerGranny(move){if(duelControl!=='granny'||!granny||!DUEL_MOVES.granny[move])return;audioUnlock();grannyPreviewMove=move;grannyPreviewTime=0;setState(move);grannyPlayMove(move)}
function updateGrannyPreview(dt){grannyIdle+=dt;if(grannyPreviewMove){grannyPreviewTime+=dt;if(grannyPreviewTime>=grannyMoveDuration(grannyPreviewMove)){grannyPreviewMove=null;setState('idle')}}granny.pose({move:grannyPreviewMove,moveTick:grannyPreviewTime*60},grannyIdle);$('state-progress-fill').style.width=(grannyPreviewMove?grannyPreviewTime/grannyMoveDuration(grannyPreviewMove):grannyIdle%3/3)*100+'%';const high=grannyPreviewMove==='uppercut'&&grannyPreviewTime>1.12&&grannyPreviewTime<2.5||['axekick','capoeira','reversecrescent'].includes(grannyPreviewMove),desired=high?53:42;camera.fov+=(desired-camera.fov)*(1-Math.exp(-dt*8));camera.updateProjectionMatrix();controls.update()}
function setPickerMode(mode){
 pickerMode=mode;$('opponent-label').hidden=mode!=='practice';
 $('mode-practice').setAttribute('aria-pressed',String(mode==='practice'));
 $('mode-preview').setAttribute('aria-pressed',String(mode==='preview'));
 $('selection-hint').textContent=mode==='practice'?'Choose your fighter. The other fighter stays in place and takes damage.':'Choose a fighter to preview their moves on their own.';
}
function chooseFighter(id){
 if(!ready||!entered||!['iap','graft','granny'].includes(id)||id==='granny'&&!granny)return;
 if(pickerMode==='preview'){selectFighter(id);return}
 let other=$('training-opponent').value;if(other==='auto'||other===id||other==='granny'&&!granny)other=id==='iap'?'graft':'iap';
 const roster=duelRoster(id,other),slot=roster.iap===id?'iap':'graft';startVersus('practice',slot,null,roster);
}
$('mode-practice').addEventListener('click',()=>setPickerMode('practice'));
$('mode-preview').addEventListener('click',()=>setPickerMode('preview'));
$('choose-iap').addEventListener('click',()=>chooseFighter('iap'));
$('choose-graft').addEventListener('click',()=>chooseFighter('graft'));$('choose-granny').addEventListener('click',()=>chooseFighter('granny'));
 document.querySelectorAll('[data-granny]').forEach(b=>b.addEventListener('click',()=>triggerGranny(b.dataset.granny)));
$('change-fighter').addEventListener('click',showSelection);
$('graft-idle-mode').addEventListener('click',()=>{
 if(duelControl!=='graft')return;
 graftIdleVersion=graftIdleVersion==='mocap'?'original':'mocap';
 $('graft-idle-mode').textContent=graftIdleVersion==='mocap'?'Idle: Mocap':'Idle: Original';
 $('graft-idle-mode').setAttribute('aria-pressed',String(graftIdleVersion==='mocap'));
 showGraftState();
});

// GRAFT uses the same orbit controls as IAP, with framing adjusted for his
// 2.6 metre height and branch effects. No camera control panel is displayed.
function graftResetCamera(){
 arcCameraManual=false;arcCameraAngle=null;
 camera.fov=camera.aspect<.85?46:38;camera.updateProjectionMatrix();
 controls.minDistance=1.75;controls.maxDistance=5.68;
 baseDistance=camera.aspect<.85?5.35:5.30;
 controls.target.set(0,1.04,.05);camera.position.copy(controls.target).addScaledVector(GV(1.30,.48,2.96).normalize(),baseDistance);
 controls.update();lastCameraInput=performance.now();
}
function graftFollowCamera(dt){
 const aspect=camera.aspect,narrow=aspect<.85,t=graftAction?.time||0,move=graftAction?.name;
 const bloom=move==='bloom'?envelope(t,.65,1.2,2.5,3.4):0;
 const long=move==='thorn'||move==='snare'||move==='slam'?envelope(t,.3,.7,1.2,1.6):0;
 let desired=GV(0,1.04,.05).addScaledVector(GD,.14*long+.10*bloom);
 if(move==='crown')desired.y-=.12*envelope(t,.40,.71,.84,1.43);
 if(move==='slam')desired.y-=.09*envelope(t,.73,.96,1.12,1.7);
 camDelta.copy(desired).sub(controls.target).multiplyScalar(1-Math.exp(-dt*5));
 controls.target.add(camDelta);camera.position.add(camDelta);
 let fovTarget=(narrow?46:38)+bloom*(narrow?10:6);
 if(Math.abs(camera.fov-fovTarget)>.025){camera.fov+=(fovTarget-camera.fov)*(1-Math.exp(-dt*5));camera.updateProjectionMatrix()}
 controls.maxDistance=5.68;controls.minDistance=1.75;
 if(!userCamera&&performance.now()-lastCameraInput>120){
  const delta=camera.position.clone().sub(controls.target),dist=delta.length();
  const ideal=clamp(baseDistance+.26*bloom+.12*long,controls.minDistance,controls.maxDistance);
  delta.setLength(dist+(ideal-dist)*(1-Math.exp(-dt*5)));camera.position.copy(controls.target).add(delta);
 }
 controls.update();
}

document.getElementById('load-text').textContent='Game engine initialized — loading dojo…';

// Shared combat engine loaded by combat.js.

// Local or authoritative online combat presentation.
let duel=null,duelMode='',duelOwn='iap',duelView=null,duelAccumulator=0,duelLastInput=0,duelLastPing=0,duelEvent=0,duelRound=0,duelMoveSeen={iap:0,graft:0},duelSnapshots=[],duelRecvAt=0,duelRTT=null,versusGraftStep=0,versusGraftPhase=0;
const held={iap:new Set(),graft:new Set()},thumbAxes={iap:{x:0,z:0},graft:{x:0,z:0}},thumbReset={iap:null,graft:null};
const clearHeld=()=>{held.iap.clear();held.graft.clear();for(const id of ['iap','graft']){thumbReset[id]?.(false);thumbAxes[id]={x:0,z:0}};document.querySelectorAll('.vheld').forEach(b=>b.classList.remove('vheld'))};
const vStatus=s=>{$('net-status').textContent=s};
function vInput(id){
 if(duelMode==='practice'&&id!==duelOwn)return duelCleanInput(null);
 const s=held[id];return duelCleanInput({x:thumbAxes[id].x + +s.has('right')-+s.has('left'),z:thumbAxes[id].z + +s.has('down')-+s.has('up'),guard:s.has('guard'),special:s.has('special')});
}
function vInputSend(force=false){
 if(duelMode!=='online')return;
 const n=performance.now();if(!force&&n-duelLastInput<50)return;
 duelLastInput=n;vSend(netSocket,netPacket('input',{seq:++netSeq,input:vInput(duelOwn)}));
}
function vAttack(id,move){
 if(duelControl!=='versus'||duelView?.phase!=='fight'||(duelMode!=='local'&&id!==duelOwn))return;
 audioUnlock();
 if(duelMode==='online')vSend(netSocket,netPacket('attack',{move,seq:++netSeq}));
 else duel?.attack(id,move);
}
function vKey(e,down){
 if(duelControl!=='versus'||e.ctrlKey||e.altKey||e.metaKey)return;
 const k=e.key.toLowerCase(),p1={w:'up',a:'left',s:'down',d:'right',q:'guard',' ':'guard'},p2={arrowup:'up',arrowleft:'left',arrowdown:'down',arrowright:'right',shift:'guard'};
 let id=duelMode==='local'?'iap':duelOwn,dir=p1[k],attackIndex=-1;
 if(duelMode==='local'&&(p2[k]||'jklu iop'.replace(/ /g,'').includes(k)&&k.length===1)){id='graft';dir=p2[k];attackIndex=['j','k','l','u','i','o','p'].indexOf(k)}
 else{if(duelMode!=='local')dir=dir||p2[k];if(/^[1-7]$/.test(k))attackIndex=Number(k)-1}
 if(['b','f'].includes(k)&&duelSlotMoves(duelView,id).quickkick){e.preventDefault();if(down&&!e.repeat)vAttack(id,k==='b'?'quickkick':'quickpunch');return}
 if(k==='g'&&duelMode==='practice'){e.preventDefault();if(down&&!e.repeat)duel?.counterPractice();return}
 if(!dir&&attackIndex<0)return;e.preventDefault();
 if(dir){if(down)held[id].add(dir);else held[id].delete(dir);vInputSend(true)}
 if(attackIndex>=0){
  const move=Object.keys(duelSlotMoves(duelView,id)).filter(m=>!duelIsQuick(m))[attackIndex];
  if(move==='ambush'||move==='bloom'){if(down)held[id].add('special');else held[id].delete('special');vInputSend(true)}
  if(down&&!e.repeat&&move)vAttack(id,move);
 }
}
window.addEventListener('keydown',e=>vKey(e,true));window.addEventListener('keyup',e=>vKey(e,false));
window.addEventListener('blur',()=>{clearHeld();vInputSend(true)});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearHeld();vInputSend(true)}});
function vBuildControls(){
 const root=$('match-controls');for(const id of ['iap','graft']){thumbReset[id]?.(false);thumbReset[id]=null;thumbAxes[id]={x:0,z:0}}root.replaceChildren();
 for(const id of duelMode==='local'?['iap','graft']:[duelOwn]){
  const panel=document.createElement('section');panel.className='vpanel '+id;
  const title=document.createElement('div');title.className='vpaneltitle';const label=document.createElement('span'),name=document.createElement('b');name.className='pixel-fighter';name.textContent=duelName(id,duelView);label.append(name,duelMode==='local'?(id==='iap'?' · P1':' · P2'):' · YOU');title.append(label);
  if(duelMode==='practice'){
   const tools=document.createElement('div');tools.className='vtitle-tools';
   if(id==='iap'||id==='graft'){
    const counter=document.createElement('button');counter.type='button';counter.id=id==='iap'?'graft-counter':'iap-counter';counter.className='vreset vcounter';counter.textContent=id==='iap'?'GRAFT Guard (G)':'IAP Guard (G)';counter.title='Test the opponent’s guard escape';counter.disabled=true;counter.addEventListener('click',()=>duel?.counterPractice());tools.append(counter);
   }
   const reset=document.createElement('button');reset.type='button';reset.className='vreset';reset.textContent='Reset training';reset.addEventListener('click',()=>{if(duelMode==='practice'&&duel)vResetPresentation(duel.newRound())});tools.append(reset);title.append(tools);
  }panel.append(title);
  const row=document.createElement('div');row.className='vpanelrow';
  const pad=document.createElement('div');pad.className='vpad';
  const bindHold=(b,dir)=>{
   const release=e=>{held[id].delete(dir);b.classList.remove('vheld');vInputSend(true)};
   b.addEventListener('pointerdown',e=>{e.preventDefault();audioUnlock();b.setPointerCapture?.(e.pointerId);held[id].add(dir);b.classList.add('vheld');vInputSend(true)});
   for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,release);
  };
  const thumb=document.createElement('button');thumb.className='vhold vthumb';thumb.type='button';thumb.title='Move with the circular thumb pad';thumb.setAttribute('aria-label',duelName(id,duelView)+' movement thumb pad');
  const stick=document.createElement('span');stick.className='vthumb-stick';stick.setAttribute('aria-hidden','true');thumb.append(stick);
  thumbReset[id]=bindThumbPad(thumb,(v,notify,force)=>{thumbAxes[id]=v;if(notify)vInputSend(force)},audioUnlock);pad.append(thumb);
  const guard=document.createElement('button');guard.className='vhold vguard';guard.type='button';guard.textContent='Guard';guard.title='Guard ('+(duelMode==='local'&&id==='graft'?'Shift':'Q')+')';guard.setAttribute('aria-label',duelName(id,duelView)+' guard');bindHold(guard,'guard');pad.append(guard);
  const moves=document.createElement('div');moves.className='vmoves';
  const quick=document.createElement('div');quick.className='vquickrow';
  for(const letter of ['A','B']){
   const b=document.createElement('button'),available=!!duelSlotMoves(duelView,id).quickkick,move=letter==='A'?'quickpunch':'quickkick';b.type='button';b.className='vmove vquick';b.dataset.vid=id;b.textContent=letter;b.dataset.vmove=available?move:'reserved';b.disabled=!available;
   b.title=available?(letter==='A'?'A — Quick Punch (F)':'B — Quick Kick (B)'):'Quick attack '+letter+' — not assigned yet';b.setAttribute('aria-label',b.title);
   if(available){
    b.addEventListener('pointerdown',e=>{if(b.disabled||e.button!==0)return;e.preventDefault();vAttack(id,move)});
    b.addEventListener('click',e=>{if(e.detail===0&&!b.disabled)vAttack(id,move)});
   }
   quick.append(b);
  }
  moves.append(quick);
  Object.keys(duelSlotMoves(duelView,id)).filter(move=>!duelIsQuick(move)).forEach((move,i)=>{
   const b=document.createElement('button');b.type='button';b.dataset.vmove=move;b.dataset.vid=id;b.className='vmove';b.textContent=duelMoveName(id,move);const key=document.createElement('small');key.textContent=duelMode==='local'&&id==='graft'?['J','K','L','U','I','O','P'][i]:i+1;b.append(key);
    if(move==='ambush'||move==='bloom'){
     b.classList.add('vambush');const keyName=move==='ambush'?'5':duelMode==='local'?'P':'7';b.title=move==='ambush'?'Tap for one chomp, hold to keep chomping until release, guard or K.O. (5)':'Hold to wrap and squeeze; opponent can Guard to escape ('+keyName+')';key.textContent='HOLD · '+keyName;b.setAttribute('aria-label',duelMoveName(id,move)+' (hold, '+keyName+')');
     const release=()=>{held[id].delete('special');b.classList.remove('vheld');vInputSend(true)};
     b.addEventListener('pointerdown',e=>{if(b.disabled||e.button!==0)return;e.preventDefault();b.setPointerCapture?.(e.pointerId);held[id].add('special');b.classList.add('vheld');vInputSend(true);vAttack(id,move)});
     for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,release);
     b.addEventListener('click',e=>{if(e.detail===0)vAttack(id,move)});
    }else b.addEventListener('click',()=>vAttack(id,move));
    moves.append(b);
  });
  row.append(pad,moves);panel.append(row);root.append(panel);
 }
}
function applyMatchCinematic(s){
 const ko=s?.phase==='knockout',result=s?.phase==='over';
 const graftVictory=ko&&s.winner==='graft'&&s.finish?.age>=DUEL_FINISH.celebrate;
 const close=graftVictory&&s.finish.age>=DUEL_FINISH.celebrate+Math.ceil(1.04*DUEL_HZ);
 const a=$('arena');
 a.classList.toggle('match-cinematic',ko);
 a.classList.toggle('fight-active',s?.phase==='fight');
 a.classList.toggle('graft-victory',graftVictory);
 a.classList.toggle('scion-closeup',close);
 // Only combat controls are kept hidden on the result screen. Rematch and
 // return-to-menu remain available, and a new countdown restores controls.
 $('match-controls').hidden=!!(ko||result||!s);
}
function vResetPresentation(s){
 duelRound=s.round;duelEvent=0;duelMoveSeen={iap:0,graft:0};duelAccumulator=0;clearHeld();
 stopFighters();graftIdle=0;duelView=s;grannyMatchVisibility(s);for(const id of ['iap','graft'])document.querySelector('.vhealth.'+id+' strong').textContent=duelName(id,s);
 vRoundCamera(s);
 applyMatchCinematic(s);$('match-result').hidden=true;$('match-phase').hidden=false;$('rematch').disabled=false;
}
function startVersus(mode,own='iap',s=null,characters=null){
 if(!ready||!entered)return;if(s&&grannyMixed(s)&&!granny){netFail('Granny Claws could not load. Reload the dojo.');return}
 audioUnlock();duelMode=mode;duelOwn=own;duel=mode==='online'?null:createDuelEngine({characters,practiceFighter:mode==='practice'?own:null});duelSnapshots=[];duelRTT=null;duelLastInput=duelLastPing=0;
 vResetPresentation(s||duel.state);if(mode==='online'){duelSnapshots.push(s);duelRecvAt=performance.now()}
 duelControl='versus';document.body.dataset.fighter='versus';
 grannyMatchVisibility(duelView);
 $('chooser').hidden=true;$('net-lobby').hidden=true;$('change-fighter').hidden=false;
 document.querySelector('.state-box').hidden=true;document.querySelector('.lower-ui').hidden=true;
 $('match-hud').hidden=false;$('match-controls').hidden=false;$('match-status').textContent=mode==='practice'?'TRAINING':mode==='local'?'LOCAL · TWO PLAYERS':'ONLINE · '+duelName(own,duelView);
 $('brand-mark').hidden=true;$('brand-sub').textContent=mode==='practice'?'Training':'Online match';vBuildControls();
 vRoundCamera(duelView);
}
function leaveVersus(){
 applyMatchCinematic(null);resetKOShot();victoryConfetti?.hide();stopAnnouncer();announcerPlayed.clear();
 clearHeld();duel=null;duelView=null;duelMode='';duelSnapshots=[];worldRoot.rotation.y=0;
 $('match-hud').hidden=$('match-controls').hidden=$('match-result').hidden=$('net-lobby').hidden=true;
 closeNetwork();
}
function vRestart(){
 if(duelView?.phase!=='over')return;
 if(duelMode==='online'){if(netRematchWaiting)return;if(vSend(netSocket,netPacket('rematch'))){netRematchWaiting=true;$('rematch').disabled=true;$('rematch').textContent='Waiting for opponent…'}return}
 const s=duel.newRound();vResetPresentation(s);
}
$('rematch').addEventListener('click',vRestart);$('match-exit').addEventListener('click',showSelection);
function vFlashFighter(id,intensity){
 const materials=id==='granny'?(granny?.materials||[]):id==='iap'?(body?.material||[]):graftMeshes.map(m=>m.material);
 for(const mat of new Set(Array.isArray(materials)?materials:[materials])){
  if(!mat?.emissive)continue;
  if(!mat.userData.koBase){mat.userData.koBase={color:mat.emissive.clone(),strength:mat.emissiveIntensity}}
  const base=mat.userData.koBase;mat.emissive.copy(base.color).lerp(new THREE.Color(0xfff4df),intensity);mat.emissiveIntensity=base.strength+2.4*intensity;
 }
}
function vIAPFloor(pose){
 worldRoot.updateMatrixWorld(true);const m=worldRoot.matrixWorld.elements;let low=Infinity;
 for(let i=0;i<pose.length;i+=3)low=Math.min(low,pose[i]*m[1]+pose[i+1]*m[5]+pose[i+2]*m[9]+m[13]);
 return low;
}
function vGraftFloor(){
 graftRoot.updateMatrixWorld(true);let low=Infinity;const v=new THREE.Vector3();
 // Sample the original deformed skin, not a guessed pivot height; keep the
 // body and Scion above the floor as the root rotates into the knockout.
 for(const m of graftMeshes){
  const n=m.geometry.attributes.position.count;
  for(let i=0;i<n;i+=13){m.getVertexPosition(i,v);v.applyMatrix4(m.matrixWorld);low=Math.min(low,v.y)}
 }
 return low;
}
const stemContact=()=>graftRig.neck.localToWorld(new THREE.Vector3(0,.084,-.082));
// Centreline lies inside the actual narrow Scion stalk mesh.
const stemBiteCenter=()=>graftRig.neck.localToWorld(new THREE.Vector3(0,.131,.010));
function vRenderAmbushIAP(p,s){
 const A=s.ambush,t=A.stageTick/60,m=sampleIAPAmbushLook(A,duelAmbushChomp(A)),yaw=p.yaw-Math.atan2(GD.x,GD.z);
 worldRoot.rotation.set(0,yaw,0);worldRoot.scale.setScalar(1);
 // The climb is positioned by individual planted grips, not the old
 // continuous interpolation toward the stem.
 if(A.stage==='climb'){
  vRenderAmbushIAP.lastLook=null;
  const F=sampleIAPClimb(A.stageTick/DUEL_AMBUSH.climb*102),dir=gFacing(),right=new THREE.Vector3(dir.z,0,-dir.x),origin=graftRoot.position.clone().addScaledVector(dir,-.96);
  origin.y=0;
  const end=stemContact().sub(ambushRig.climbAnchor().applyQuaternion(worldRoot.quaternion));
  const tail=end.clone().sub(graftRoot.position),endDepth=tail.dot(dir);
  const depth=glerp(F.depthA??endDepth,F.depthB??endDepth,F.depthMix);
  const shift=tail.dot(right)*F.rise+.013*Math.sin(F.tick*Math.PI/11)*Math.sin(Math.PI*F.tick/102);
  const pos=graftRoot.position.clone().addScaledVector(dir,depth).addScaledVector(right,shift);pos.y=end.y*F.rise;
  worldRoot.position.copy(pos);worldRoot.updateMatrixWorld(true);
  const local=v=>ambushRig.canonical(worldRoot.worldToLocal(v));
  const climbing={frame:F,
   contact:(grip,side,arm)=>{
    const mesh=graftMeshes[grip[2]],point=mesh.getVertexPosition(grip[3],new THREE.Vector3());
    mesh.localToWorld(point);point.addScaledVector(right,side*(arm?.018:.025)).addScaledVector(dir,-.045);
    if(!arm)point.y+=.018;
    return local(point);
   },
   start:(endPoint,index)=>{
    const point=ambushRig.model(endPoint).applyQuaternion(worldRoot.quaternion).add(origin);
    // The trailing left foot makes a short setup step on the floor;
    // the right foot is the first to climb onto GRAFT.
    if(index>=2)point.y+=.013;
    if(index===3){point.addScaledVector(dir,.23*iapClimbEase(F.tick/8));point.y+=.035*Math.sin(Math.PI*Math.min(1,F.tick/8));}
    return local(point);
   }};
  ambushRig.render(poseNow,A,{...m,climb:climbing},s.tick/60);
  // Toe soles should never dip through the tatami during the setup step.
  if(F.tick<12){const penetration=Math.max(0,-vIAPFloor(poseNow));worldRoot.position.y+=penetration;}
  ambushRoot=worldRoot.position.clone();ambushDeparture=null;
 }else {
 // Keep the last visible roll for an early guard interruption, even
 // though the multiplayer server only tracks the original bite clock.
 if(A.stage==='anticipate'||A.stage==='bite')vRenderAmbushIAP.lastLook={turn:m.turn,aimAmount:m.aimAmount,jaw:m.jaw};
 if((A.stage==='counter'||A.stage==='release')&&A.fromLift>=.999&&vRenderAmbushIAP.lastLook){
  const k=1-iapClimbEase(A.stageTick/18);
  m.turn=vRenderAmbushIAP.lastLook.turn*k;m.aimAmount=vRenderAmbushIAP.lastLook.aimAmount*k;m.jaw=vRenderAmbushIAP.lastLook.jaw*k;
 }
 const stemAxis=m.aimAmount?ambushRig.canonical(new THREE.Vector3(0,1,0).applyQuaternion(graftRig.neck.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(worldRoot.quaternion.clone().invert())):null;
 const anchor=ambushRig.render(poseNow,A,{...m,stemAxis},s.tick/60);
 const attach=['anticipate','bite'].includes(A.stage);
 if(attach){
  const focus=stemContact().lerp(stemBiteCenter(),m.turn||0),dir=gFacing(),goal=focus.clone().sub(anchor.clone().applyQuaternion(worldRoot.quaternion));
  // Keep the wide jaw wrapped around the stalk during the slight hop.
  // At the crunch frame the mouth centre is back exactly on the stem.
  goal.addScaledVector(dir,-.024*m.hop);goal.y+=.065*m.hop;
  // During the neck turn, leave the torso at the top of the climb.
  // Only after the head is visibly sideways do we seat the mouth on the
  // stalk. This prevents the body translating around a pinned skull.
  const pos=A.stage==='anticipate'?stemContact().sub(ambushRig.climbAnchor().applyQuaternion(worldRoot.quaternion)).lerp(goal,iapClimbEase((A.stageTick-33)/12)):goal;
  worldRoot.position.copy(pos);ambushRoot=pos.clone();ambushDeparture=null;
 }else if(A.stage==='counter'||A.stage==='release'){
  const counter=A.stage==='counter',u=clamp(A.stageTick/(counter?DUEL_AMBUSH.counter:DUEL_AMBUSH.release),0,1);
  if(!ambushDeparture)ambushDeparture=ambushRoot?.clone()||new THREE.Vector3(A.fromX,Math.max(0,stemContact().y-.58)*A.fromLift,A.fromZ);
  const dest=new THREE.Vector3(A.toX,0,A.toZ);worldRoot.position.copy(ambushDeparture).lerp(dest,easeAmbush(u));
  worldRoot.position.y+=(counter?.58:.25)*Math.sin(Math.PI*u);
  const angle=counter?-2*Math.PI*easeAmbush(u):-.24*Math.sin(Math.PI*u);
  worldRoot.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(GD.z,0,-GD.x),angle));
  worldRoot.position.y+=Math.max(0,-vIAPFloor(poseNow));
 }else{
  worldRoot.position.set(p.x,.036*Math.abs(Math.sin(t*18))*easeAmbush(t/.15),p.z);
  ambushRoot=null;ambushDeparture=null;
 }
 }
 action=null;bladeGroup.visible=false;setArcVisible(false);setWhooshVisible(false);
 hand.visible=false;body.material[closedHandMatIndex].visible=true;setGeo(geom,poseNow);
 contactShadow.position.set(worldRoot.position.x,.006,worldRoot.position.z);contactShadow.material.opacity=.62*(1-.80*A.lift);
}
function playBloomPop(){
 if(!audioCtx||!fxGain||!soundOn||audioCtx.state!=='running')return;
 try{
  const ac=audioCtx,now=ac.currentTime,d=.20,b=ac.createBuffer(1,Math.ceil(ac.sampleRate*d),ac.sampleRate),v=b.getChannelData(0),rnd=rng(815763);
  for(let i=0;i<v.length;i++){const t=i/ac.sampleRate;v[i]=(rnd()*2-1)*Math.exp(-t*51)*(.75+.25*Math.cos(t*2510))}
  const src=ac.createBufferSource(),f=ac.createBiquadFilter(),gain=ac.createGain();src.buffer=b;f.type='bandpass';f.frequency.value=1450;f.Q.value=.6;gain.gain.value=.85;
  src.connect(f);f.connect(gain);gain.connect(fxGain);src.start(now);
  // A descending rubbery balloon note under the sharp air burst.
  const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.setValueAtTime(810,now);o.frequency.exponentialRampToValueAtTime(95,now+.105);g.gain.setValueAtTime(.24,now);g.gain.exponentialRampToValueAtTime(.001,now+.14);o.connect(g);g.connect(fxGain);o.start(now);o.stop(now+.15);
 }catch(e){console.warn('Full Bloom balloon pop',e)}
}
function vRenderFinishIAP(p,s){
 const f=s.finish,t=f.age/60,ko=f.defeated.iap,win=s.winner==='iap'&&!ko,celebrate=win&&f.age>=DUEL_FINISH.celebrate;
 const facing=celebrate&&victoryFrame?victoryFrame.yaw:p.yaw;
 worldRoot.position.set(p.x,0,p.z);worldRoot.rotation.set(0,facing-Math.atan2(GD.x,GD.z),0);worldRoot.scale.setScalar(1);
 action=null;bladeGroup.visible=false;setArcVisible(false);setWhooshVisible(false);hand.visible=false;body.material[closedHandMatIndex].visible=true;
 const bloomKO=ko?bloomKnockoutVisual(s):null;
 if(bloomKO){
  // Remain in the coils until the head bursts, then crumple backward
  // to a grounded, deflated resting pose instead of the ordinary air KO.
  const k=bloomKO,base=((s.tick-f.age)/60)%clipData.idle.duration;
  sample(clipData.idle,Math.max(0,base),poseNow);
  inflateIAPForBloom(poseNow,GD,k.pressure,k.wrap,k.time,bloomHeadMask,k.headScale);
  worldRoot.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(GV(GD.z,0,-GD.x),k.pitch));
  worldRoot.position.addScaledVector(GV(Math.sin(p.yaw),0,Math.cos(p.yaw)),-k.travel);
  worldRoot.position.y+=-vIAPFloor(poseNow)+.008;
  vFlashFighter('iap',k.flash);
 }else if(ko){
  const m=duelKOPose(f.age);
  ambushRig.render(poseNow,{stage:'ko',stageTick:f.age},m,t);
  worldRoot.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(GV(GD.z,0,-GD.x),m.pitch));
  worldRoot.position.addScaledVector(GV(Math.sin(p.yaw),0,Math.cos(p.yaw)),-.52*m.launch);
  worldRoot.position.y+=.72*m.height-vIAPFloor(poseNow)+.008;
  vFlashFighter('iap',m.flash);
 }else if(f.escape&&f.age<DUEL_AMBUSH.release){
  const u=clamp(f.age/DUEL_AMBUSH.release,0,1);
  if(!ambushDeparture)ambushDeparture=ambushRoot?.clone()||new THREE.Vector3(f.escape.x,1.05,f.escape.z);
  const end=new THREE.Vector3(p.x,0,p.z);worldRoot.position.copy(ambushDeparture).lerp(end,easeAmbush(u));
  worldRoot.position.y+=.28*Math.sin(Math.PI*u);
  ambushRig.render(poseNow,{stage:'release',stageTick:f.age,fromLift:1},{},t);
  worldRoot.position.y+=Math.max(0,-vIAPFloor(poseNow));
 }else if(celebrate){
  const k=f.age-DUEL_FINISH.celebrate,sec=k/60,taunt=victoryFrame?.taunt||null;
  if(taunt&&victoryFrame)worldRoot.position.addScaledVector(GV(Math.sin(victoryFrame.az),0,Math.cos(victoryFrame.az)),taunt.advance);
  worldRoot.updateMatrixWorld(true);
  const aim=victoryFrame?ambushRig.canonical(worldRoot.worldToLocal(victoryFrame.position.clone())):null;
  ambushRig.render(poseNow,{stage:'victory',stageTick:k},{lookYaw:victoryFrame?.lookYaw||0,taunt,aim},sec);
  const remaining=(DUEL_FINISH.end-f.age)/60;
  const hop=.19*Math.pow(Math.max(0,Math.sin(sec*6.6)),2)*easeAmbush(sec/.3)*easeAmbush(remaining/.42)*(1-(taunt?.blend||0));
  worldRoot.position.y+=hop-vIAPFloor(poseNow)+.005;
  if(taunt?.point>.56&&pointHandAsset&&aim){
   worldRoot.updateMatrixWorld(true);
   const lens=ambushRig.canonical(worldRoot.worldToLocal(victoryFrame.position.clone()));
   ambushRig.renderTauntHand(handPose,pointHandAsset,thumbHandAsset,lens,taunt.thumb);
   setGeo(handGeom,handPose);hand.visible=true;body.material[closedHandMatIndex].visible=false;
  }
 }else sample(clipData.idle,0,poseNow);
 setGeo(geom,poseNow);contactShadow.position.set(worldRoot.position.x,.006,worldRoot.position.z);contactShadow.material.opacity=.62*Math.exp(-worldRoot.position.y*1.4);
}
function vRenderIAP(p,s){
 // The survivor uses normal attack playback (including blades, arc and hand
 // poses) until the move naturally returns to breathing idle.
 if(s.finish&&(s.finish.defeated.iap||s.finish.age>=DUEL_FINISH.celebrate||s.finish.escape&&s.finish.age<DUEL_AMBUSH.release)){vRenderFinishIAP(p,s);return}
 vFlashFighter('iap',0);
 if(p.move==='ambush'&&s.ambush&&ambushRig){vRenderAmbushIAP(p,s);return}
 if(s.bloom){
  const v=bloomVisual(s.bloom),t=s.bloom.heldTicks/60;worldRoot.position.set(p.x,0,p.z);worldRoot.rotation.set(0,p.yaw-Math.atan2(GD.x,GD.z),0);
  action=null;bladeGroup.visible=false;setArcVisible(false);setWhooshVisible(false);
  sample(clipData.idle,(s.tick/60)%clipData.idle.duration,poseNow);inflateIAPForBloom(poseNow,GD,v.pressure,v.wrap,t,bloomHeadMask,v.headScale);
  hand.visible=false;body.material[closedHandMatIndex].visible=true;setGeo(geom,poseNow);
  contactShadow.position.set(p.x,.006,p.z);contactShadow.material.opacity=.62;
  return;
 }
 worldRoot.position.set(p.x,0,p.z);worldRoot.rotation.set(0,p.yaw-Math.atan2(GD.x,GD.z),0);contactShadow.material.opacity=.62;ambushRoot=null;ambushDeparture=null;
 let open=false;
 if(p.move&&clipData[p.move]){
  const c=clipData[p.move],t=Math.min(c.duration,p.moveTick/DUEL_HZ);
  if(duelMoveSeen.iap!==p.moveId){duelMoveSeen.iap=p.moveId;sample(clipData.idle,(s.tick/60-t+999)%clipData.idle.duration,poseStart);playFX(p.move,t)}
  action={name:p.move,clip:c,time:t,correction:c.travel.clone().negate()};
  sample(c,t,poseTmp);const en=duelIsQuick(p.move)?1:smooth(t/.18),end=duelIsQuick(p.move)?0:smooth((t-c.duration+.20)/.20),shift=smooth(t/c.duration),tr=c.travel;
  for(let i=0;i<poseNow.length;i+=3){
   poseNow[i]=(poseStart[i]*(1-en)+poseTmp[i]*en)*(1-end)+(firstIdle[i]+tr.x)*end-tr.x*shift;
   poseNow[i+1]=(poseStart[i+1]*(1-en)+poseTmp[i+1]*en)*(1-end)+(firstIdle[i+1]+tr.y)*end-tr.y*shift;
   poseNow[i+2]=(poseStart[i+2]*(1-en)+poseTmp[i+2]*en)*(1-end)+(firstIdle[i+2]+tr.z)*end-tr.z*shift;
  }
  if(p.move==='uppercut'&&clipData.left){const cf=t*c.fps,idx=Math.min(c.frames-1,Math.floor(cf)),next=Math.min(c.frames-1,idx+1),o=c.config.open[idx]+(c.config.open[next]-c.config.open[idx])*(cf-idx);open=o>.42;if(open){sample(clipData.left,t,handPose);setGeo(handGeom,handPose)}}
  updateBlades(t);updateArc(t);updateTitanWhoosh(t);
 }else{
  action=null;bladeGroup.visible=false;setArcVisible(false);setWhooshVisible(false);
  sample(clipData.idle,((s.finish?s.finish.idleTick||0:s.tick)/60)%clipData.idle.duration,poseNow);
  const stride=Math.min(1,Math.hypot(p.vx,p.vz)/1.2),guard=p.guard?.035:0;
  // A grounded, upper-body recoil; the feet and target's world position stay fixed.
  const recoil=p.stun?Math.max(Math.sin(Math.PI*clamp(p.stun/28,0,1)),p.flash/12):0;
  for(let i=0;i<poseNow.length;i+=3){
   const y=poseNow[i+1],side=poseNow[i]*GD.z-poseNow[i+2]*GD.x,phase=p.step+(side>0?0:Math.PI),w=Math.max(0,1-y/.42);
   poseNow[i+1]+=stride*w*.055*Math.max(0,Math.sin(phase))-guard*Math.min(1,y/.4);
   const step=stride*w*.045*Math.sin(phase),upper=smooth((y-.18)/.9),lean=.14*upper*recoil;
   poseNow[i]+=(step-lean)*GD.x;poseNow[i+2]+=(step-lean)*GD.z;poseNow[i+1]-=.045*upper*recoil;
  }
 }
 hand.visible=open;body.material[closedHandMatIndex].visible=!open;setGeo(geom,poseNow);
 contactShadow.position.set(p.x,.006,p.z);
}
function gFacing(){return duelControl==='versus'?new THREE.Vector3(Math.sin(graftRoot.rotation.y),0,Math.cos(graftRoot.rotation.y)):GD}
function vRenderGraft(p,s,dt){
 graftRoot.position.set(p.x,.0004,p.z);graftRoot.rotation.set(0,p.yaw,0,'YXZ');graftIdle=s.tick/DUEL_HZ-dt;ambushGraft=s.ambush||null;graftFinish=null;graftBloom=s.bloom||null;
 const bloomKO=s.finish?.defeated.iap?bloomKnockoutVisual(s):null;
 if(bloomKO&&bloomKO.wrap>.002)graftBloom={stage:bloomKO.popped?'release':'hold',stageTick:Math.max(0,bloomKO.t)};
 versusGraftStep=Math.min(1,Math.hypot(p.vx,p.vz)/1.0);versusGraftPhase=p.step;
 graftRecoil=Math.min(.43,p.stun/60);graftRecoilAmt=.85;
 graftAction=p.move?{name:p.move,time:graftBloom?1.35:p.moveTick/60,hit:true}:null;
 if(p.move&&p.moveId!==duelMoveSeen.graft){duelMoveSeen.graft=p.moveId;gSound(p.move)}
 if(s.finish){
  const f=s.finish;
  if(f.defeated.graft){
   graftAction=null;
   const m=duelKOPose(f.age);
   graftFinish={defeated:true,pose:m};graftIdle=f.age/60-dt;graftRecoil=0;versusGraftStep=0;
   graftRoot.rotation.x=m.pitch;
   // Backward travel makes the rootstock fly into the foreground and
   // continue a little farther toward the lens on the downward plop.
   const back=GV(-Math.sin(p.yaw),0,-Math.cos(p.yaw));
   const travel=.72*m.launch+.18*m.fall*m.fall;
   const roomX=Math.abs(back.x)>.001?(5.72-Math.abs(p.x)-2.55)/Math.abs(back.x):Infinity;
   const roomZ=Math.abs(back.z)>.001?(5.72-Math.abs(p.z)-2.55)/Math.abs(back.z):Infinity;
   graftRoot.position.addScaledVector(back,Math.min(travel,Math.max(.30,Math.min(roomX,roomZ))));
   gPose(dt);
   graftRoot.position.y+=1.02*m.height-vGraftFloor()+.01;graftRoot.updateMatrixWorld(true);
   vFlashFighter('graft',m.flash);
  }else{
   const win=s.winner==='graft'&&f.age>=DUEL_FINISH.celebrate;
   graftRecoil=0;versusGraftStep=0;
   if(win){graftAction=null;graftIdle=(f.age-DUEL_FINISH.celebrate)/60-dt;}
   if(win){if(victoryFrame)graftRoot.rotation.y=victoryFrame.yaw;graftFinish={winner:true,time:(f.age-DUEL_FINISH.celebrate)/60,lookYaw:victoryFrame?.lookYaw||0,audioTime:typeof graftTauntAudioStart!=='undefined'&&graftTauntAudioStart!==null&&audioCtx?audioCtx.currentTime-graftTauntAudioStart:null};}
   gPose(dt);vFlashFighter('graft',0);
  }
 }else{gPose(dt);vFlashFighter('graft',0)}
 stepEffects(dt);
}
function resetKOShot(){
 const original=koShot||victoryShot;
 if(original&&camera&&controls){
  camera.position.copy(original.from);controls.target.copy(original.look);camera.fov=original.initialFov;camera.updateProjectionMatrix();
  controls.enabled=true;controls.enableDamping=true;controls.update();
 }else if(ambushCloseShot&&camera&&controls){
  camera.position.copy(controls.target).add(ambushCloseShot.offset);camera.fov=ambushCloseShot.initialFov;camera.updateProjectionMatrix();
  controls.enabled=true;controls.enableDamping=true;controls.update();
 }
 koShot=null;victoryShot=null;victoryFrame=null;ambushCloseShot=null;
}
function prepareWinnerShot(s){
 if(!s.finish||s.finish.age<DUEL_FINISH.celebrate||!['iap','graft'].includes(s.winner))return;
 if(!victoryShot){victoryShot=createWinnerShot(THREE,camera,controls.target,s.players[s.winner],s.winner,camera.aspect);controls.enabled=false;}
 victoryFrame=sampleWinnerShot(THREE,victoryShot,s.finish.age,camera.aspect);
}
function graftKOFramePoints(){
 const bounds=[],heroBounds=[],add=(p,r,arr=bounds)=>{
  arr.push(p.clone().add(GV(r,0,0)),p.clone().add(GV(-r,0,0)),
   p.clone().add(GV(0,r,0)),p.clone().add(GV(0,-r,0)),
   p.clone().add(GV(0,0,r)),p.clone().add(GV(0,0,-r)));
 };
 const bone=b=>b.getWorldPosition(new THREE.Vector3());
 const R=graftRig,head=bone(R.head),hips=bone(R.pelvis),scion=bone(R.scion),graftCenter=head.clone().lerp(hips,.24).lerp(scion,.20);
 add(head,.56);add(hips,.40);add(bone(R.chest),.46);add(bone(R.neck),.15);add(scion,.23);
 add(bone(R.by['Branch L']),.28);add(bone(R.by['Branch R']),.28);
 for(const a of R.arms){add(bone(a.elbow),.18);add(bone(a.wrist),.24)}
 for(const l of R.legs){add(bone(l.knee),.21);add(bone(l.ankle),.16)}
 const iapCenter=worldRoot.position.clone().add(GV(0,.55,0));
 add(iapCenter,.51,heroBounds);add(worldRoot.position.clone().add(GV(0,.88,0)),.30,heroBounds);
 // A finishing kick or uppercut can extend beyond the standing rig's
 // usual framing. Fit the current animated mesh while that move plays.
 if(action&&poseNow){
  const lo=GV(Infinity,Infinity,Infinity),hi=GV(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<poseNow.length;i+=3){
   lo.x=Math.min(lo.x,poseNow[i]);lo.y=Math.min(lo.y,poseNow[i+1]);lo.z=Math.min(lo.z,poseNow[i+2]);
   hi.x=Math.max(hi.x,poseNow[i]);hi.y=Math.max(hi.y,poseNow[i+1]);hi.z=Math.max(hi.z,poseNow[i+2]);
  }
  worldRoot.updateMatrixWorld(true);
  for(const x of [lo.x,hi.x])for(const y of [lo.y,hi.y])for(const z of [lo.z,hi.z])heroBounds.push(worldRoot.localToWorld(GV(x,y,z)));
 }
 bounds.push(...heroBounds);
 return {graftCenter,iapCenter,bounds,heroBounds};
}
function vGraftKOCamera(s){
 if(!koShot){
  koShot=createGraftKOShot(THREE,camera,controls.target,s.players.graft,s.players.iap,camera.aspect);
  controls.enabled=false;
 }
 const frame=sampleGraftKOShot(THREE,koShot,s.finish.age,graftKOFramePoints(),camera.aspect);
 camera.position.copy(frame.position);controls.target.copy(frame.target);
 camera.fov=frame.fov;camera.updateProjectionMatrix();camera.lookAt(frame.target);camera.updateMatrixWorld(true);
}
// The close landscape lens follows the visible meshes, rather than the generous
// fixed collision boxes used by the original portrait/normal-size camera.
const landscapeFitPool=[],landscapeSkinSamples=new WeakMap();
function landscapeFighterPoints(){
 let count=0;const tmp=new THREE.Vector3();
 const push=p=>{(landscapeFitPool[count]||(landscapeFitPool[count]=new THREE.Vector3())).copy(p);count++};
 const posePoints=(data,matrix)=>{
  if(!data?.length)return;
  const lo=[0,1,2],hi=[0,1,2];
  for(let i=0;i<data.length;i+=3)for(let k=0;k<3;k++){
   if(data[i+k]<data[lo[k]])lo[k]=i+k;if(data[i+k]>data[hi[k]])hi[k]=i+k;
  }
  const point=i=>push(tmp.fromArray(data,i).applyMatrix4(matrix));
  for(let i=0;i<data.length;i+=3*59)point(i);
  for(const k of [0,1,2]){point(lo[k]-k);point(hi[k]-k)}
 };
 worldRoot.updateMatrixWorld(true);graftRoot.updateMatrixWorld(true);
 posePoints(poseNow,worldRoot.matrixWorld);
 if(hand?.visible&&handPose){hand.updateMatrixWorld(true);posePoints(handPose,hand.matrixWorld)}
 for(const mesh of graftMeshes){
  const attr=mesh.geometry.attributes.position;
  let ids=landscapeSkinSamples.get(mesh);
  if(!ids){
   ids=new Set();const lo=[0,0,0],hi=[0,0,0];
   for(let i=0;i<attr.count;i++){
    if(i%97===0)ids.add(i);
    for(let k=0;k<3;k++){
     if(attr.getComponent(i,k)<attr.getComponent(lo[k],k))lo[k]=i;
     if(attr.getComponent(i,k)>attr.getComponent(hi[k],k))hi[k]=i;
    }
   }
   for(const i of [...lo,...hi])ids.add(i);landscapeSkinSamples.set(mesh,ids);
  }
  for(const i of ids){mesh.getVertexPosition(i,tmp);push(tmp.applyMatrix4(mesh.matrixWorld))}
 }
 // The pool retains vector instances, avoiding allocation on every animation frame.
 landscapeFitPool.length=count;return landscapeFitPool;
}
// Reset the opening angle for every round, including online rematches.
const grannyMixed=s=>duelCharacter(s,'iap')==='granny'||duelCharacter(s,'graft')==='granny';
function grannyMatchVisibility(s){worldRoot.visible=duelCharacter(s,'iap')==='iap';graftRoot.visible=duelCharacter(s,'graft')==='graft';contactShadow.visible=worldRoot.visible;if(granny)granny.root.visible=grannyMixed(s)}
function grannyMixedCamera(s,dt,reset=false){
 const a=s.players.iap,b=s.players.graft,center=GV((a.x+b.x)/2,1.03,(a.z+b.z)/2),sep=Math.hypot(a.x-b.x,a.z-b.z),tall=Object.values(s.players).some(p=>p.character==='granny'&&(p.move==='uppercut'&&p.moveTick>=60&&p.moveTick<=150||['axekick','capoeira','reversecrescent'].includes(p.move)))?2.85:duelCharacter(s,'graft')==='graft'?2.65:2.05;
 center.y=tall*.48;
 if(reset){const side=GV(b.z-a.z,0,a.x-b.x).normalize();if(side.z<0)side.negate();if(side.lengthSq()<.1)side.set(0,0,1);controls.target.copy(center);camera.position.copy(center).addScaledVector(side,Math.max(3.8,(sep+1.6)/Math.max(.55,camera.aspect))).add(GV(0,.85,0));camera.fov=camera.aspect<.85?60:43;controls.minDistance=1.7;controls.maxDistance=8;controls.enabled=true;controls.update();camera.updateProjectionMatrix();return}
 const delta=center.clone().sub(controls.target).multiplyScalar(1-Math.exp(-dt*5));controls.target.add(delta);camera.position.add(delta);
 const dist=camera.position.distanceTo(controls.target),fov=duelLimit(Math.max(camera.aspect<.85?50:39,2*Math.atan(Math.max(tall*.57,(sep+1.35)*.55/Math.max(.4,camera.aspect))/Math.max(1.4,dist))*180/Math.PI),39,100);camera.fov+=(fov-camera.fov)*(1-Math.exp(-dt*7));camera.updateProjectionMatrix();controls.update()
}
function grannyMixedRender(s,dt){
 grannyMatchVisibility(s);
 // Existing named grapples and species-specific winner closeups are reserved for the original pairing.
 const regular={...s,finish:null,ambush:null,bloom:null};
 for(const id of ['iap','graft']){
  const p=s.players[id],c=duelCharacter(s,id),dead=s.finish?.defeated[id],winner=s.finish&&s.winner===id,pp=dead?{...p,move:null,stun:0,guard:false}:p;
  let r;if(c==='granny'){r=granny.root;r.position.set(p.x,0,p.z);r.rotation.set(0,p.yaw,0,'YXZ');granny.pose(winner&&s.finish.age>=DUEL_FINISH.celebrate?{...pp,move:'taunt',moveTick:Math.min(322,s.finish.age-DUEL_FINISH.celebrate)}:pp,s.tick/60);if(p.move&&duelMoveSeen[id]!==p.moveId){duelMoveSeen[id]=p.moveId;grannyPlayMove(p.move,p.moveTick/60)}vFlashFighter('granny',p.flash/20)}
  else if(c==='iap'){vRenderIAP(pp,regular);r=worldRoot}
  else{vRenderGraft(pp,regular,dt);r=graftRoot}
  if(dead){const m=duelKOPose(s.finish.age);r.rotation.x=m.pitch;r.position.y+=m.height+Math.sin(-m.pitch)*(c==='graft'?.7:.8);r.position.x-=Math.sin(p.yaw)*.55*m.launch;r.position.z-=Math.cos(p.yaw)*.55*m.launch;vFlashFighter(c,m.flash)}
  else if(winner&&s.finish.age>=DUEL_FINISH.celebrate){r.rotation.x=0}
 }
 if(s.phase==='countdown'||s.phase==='fight')updateAnnouncer(s);
 for(const e of s.events){if(!e||e.id<=duelEvent||e.tick>s.tick)continue;duelEvent=e.id;if(e.type==='hit'){impactFx(GV(e.x,.9,e.z),e.blocked?'wood':e.move==='beam'?'beam':'wood');gSound(e.move)}else if(e.type==='land')gSound('slam')}
 if(s.finish&&s.winner!=='draw'&&s.finish.age>=DUEL_FINISH.celebrate){if(!victoryConfetti)victoryConfetti=createVictoryConfetti(THREE,scene);victoryConfetti.update(s)}else victoryConfetti?.hide();
 grannyMixedCamera(s,dt,s.phase==='countdown');vHUD(s)
}
function vRoundCamera(s,animated=false){
 if(grannyMixed(s)){grannyMixedCamera(s,0,true);return}
 const points=animated&&camera.aspect>1?landscapeFighterPoints():null;
 const frame=createRoundSideShot(THREE,s.players,camera.aspect,points,landscapeFightTopLimit(fightViewportHeight));
 fightCameraReferenceDistance=frame.position.distanceTo(frame.target);fightCameraRestored=false;
 controls.enabled=true;controls.enableDamping=false;controls.update();
 controls.minDistance=FIGHT_MIN_DISTANCE;controls.maxDistance=6.1;
 controls.target.copy(frame.target);camera.position.copy(frame.position);
 camera.fov=frame.fov;camera.updateProjectionMatrix();controls.update();controls.enableDamping=true;
 camera.updateMatrixWorld(true);
}
function vAmbushCloseCamera(s,dt){
 const stage=s.ambush?.stage,active=stage==='anticipate'||stage==='bite';
 if(!active&&!ambushCloseShot)return false;
 if(s.finish){const base=ambushCloseShot;if(base){camera.position.copy(controls.target).add(base.offset);camera.fov=base.initialFov;camera.updateProjectionMatrix();}ambushCloseShot=null;controls.enabled=true;return false}
 const facing=gFacing();
 const a=s.players.iap,b=s.players.graft,mid=GV((a.x+b.x)/2,1.18,(a.z+b.z)/2);
 if(!ambushCloseShot){ambushCloseShot=createAmbushCloseShot(THREE,camera,controls.target,facing);ambushCloseShot.wideOffset=controls.target.clone().sub(mid);controls.enabled=false;}
 const P=ambushCloseShot;
 P.weight=P.reverse?(active?1:0):clamp(P.weight+(active?1:-1)*dt/(active?.19:.46),0,1);
 const wideMid=mid.clone().addScaledVector(P.wideOffset,active?1:P.weight);
 // Filter small vertical head jolts so the lens does not shake with each bite.
 const stem=stemBiteCenter(),scion=graftRig.scion.getWorldPosition(new THREE.Vector3()),hero=worldRoot.position.clone();
 if(active||!P.aim){
  if(!P.aim)P.aim={stem:stem.clone(),scion:scion.clone(),hero:hero.clone()};
  const q=1-Math.exp(-dt*13);P.aim.stem.lerp(stem,q);P.aim.scion.lerp(scion,q);P.aim.hero.lerp(hero,q);
 }
 const frame=sampleAmbushCloseShot(THREE,P,P.aim.stem,P.aim.scion,P.aim.hero,facing,wideMid,camera.aspect,P.weight);
 camera.position.copy(frame.position);controls.target.copy(frame.target);camera.fov=frame.fov;camera.updateProjectionMatrix();camera.lookAt(frame.target);camera.updateMatrixWorld(true);
 if(!active&&P.weight<=0){ambushCloseShot=null;controls.enabled=true;controls.enableDamping=true;controls.update();}
 return true;
}
function vCamera(s,dt){
 if(s.phase==='countdown'){ambushCloseShot=null;vRoundCamera(s,true);return}
 if(victoryFrame&&s.finish&&s.finish.age>=DUEL_FINISH.celebrate){
  ambushCloseShot=null;let shot=victoryFrame;
  if(s.winner==='graft'){
   const scion=graftRig.scion,center=scion.localToWorld(GV(0,.035,.075)),dir=GV(0,0,1).applyQuaternion(scion.getWorldQuaternion(new THREE.Quaternion()));
   shot=sampleGraftScionShot(THREE,victoryFrame,center,dir,camera.aspect,(s.finish.age-DUEL_FINISH.celebrate)/60,graftScionFramingPoints(THREE,graftMeshes[3]));
  }
  camera.position.copy(shot.position);controls.target.copy(shot.target);
  camera.fov=shot.fov;camera.updateProjectionMatrix();camera.lookAt(shot.target);camera.updateMatrixWorld(true);return;
 }
 // A deliberate manual close-up is for active combat only. Restore the
 // normal opening dolly once on KO, so the cinematic starts with room.
 if(s.finish&&!fightCameraRestored){
  fightCameraRestored=true;
  if(camera.position.distanceTo(controls.target)<fightCameraReferenceDistance){
   camera.position.copy(fightLensReferencePosition(camera.position,controls.target,fightCameraReferenceDistance));
   camera.lookAt(controls.target);camera.updateMatrixWorld(true);
  }
 }
 if(s.finish?.defeated.graft&&!s.finish.defeated.iap){ambushCloseShot=null;vGraftKOCamera(s);return}
 if(vAmbushCloseCamera(s,dt))return;
 const a=s.players.iap,b=s.players.graft,shoot=!!(s.ambush||s.finish);
 const ga=graftRig.scion.getWorldPosition(new THREE.Vector3());let iapTop=worldRoot.position.y+1.12;
 // Fit the enlarged head to the match camera while the roots are constricting.
 if(s.bloom||bloomKnockoutVisual(s)){
  worldRoot.updateMatrixWorld(true);const q=GV();
  for(let i=0;i<poseNow.length;i+=3*23){q.fromArray(poseNow,i).applyMatrix4(worldRoot.matrixWorld);iapTop=Math.max(iapTop,q.y)}
 }
 const graftTop=shoot?Math.max(ga.y+.42,graftRoot.position.y+.30):2.58;
 const high=Math.max(iapTop,graftTop,2.58);
 const mid=shoot?new THREE.Vector3((worldRoot.position.x+graftRoot.position.x)/2,Math.max(1.08,high*.48),(worldRoot.position.z+graftRoot.position.z)/2):new THREE.Vector3((a.x+b.x)/2,1.18,(a.z+b.z)/2);
 const landscapePoints=camera.aspect>1&&!s.finish?landscapeFighterPoints():null;
 const topLimit=landscapeFightTopLimit(fightViewportHeight);
 if(landscapePoints?.length)mid.y=landscapeCombatTargetY(landscapePoints,topLimit);
 const shift=mid.clone().sub(controls.target).multiplyScalar(1-Math.exp(-dt*5));controls.target.add(shift);camera.position.add(shift);
 // Keep the automatic lens at its reference dolly during live combat.
 // The real camera stays where the player's pinch/scroll placed it.
 const fitPosition=s.phase==='fight'?fightLensReferencePosition(camera.position,controls.target,fightCameraReferenceDistance):camera.position;
 const diff=fitPosition.clone().sub(controls.target),dist=diff.length(),v=diff.normalize(),r=new THREE.Vector3(0,1,0).cross(v).normalize(),up=v.clone().cross(r).normalize();
 let tan=0;for(const p of [a,b])for(const x of [-.66,.66])for(const z of [-.51,.51])for(const y of [0,p.id==='graft'?graftTop:Math.max(1.92,iapTop)]){
  const root=shoot?(p.id==='graft'?graftRoot.position:worldRoot.position):p;
  const q=new THREE.Vector3(root.x+x,y,root.z+z).sub(controls.target),d=Math.max(.7,dist-q.dot(v));tan=Math.max(tan,Math.abs(q.dot(r))/d/Math.max(.35,camera.aspect)/.81,Math.abs(q.dot(up))/d/.74);
 }
 if(s.finish){for(const q of [ga.clone(),graftRig.pelvis.getWorldPosition(new THREE.Vector3()),graftRig.head.getWorldPosition(new THREE.Vector3())]){
  q.sub(controls.target);const d=Math.max(.7,dist-q.dot(v));tan=Math.max(tan,Math.abs(q.dot(r))/d/Math.max(.35,camera.aspect)/.71,Math.abs(q.dot(up))/d/.74);
 }}
 const normalFov=duelLimit(Math.max(camera.aspect<.85?56:39,Math.atan(tan)*360/Math.PI),38,100);
 const fov=landscapePoints?.length?landscapeCombatFov(THREE,fitPosition,controls.target,camera.aspect,landscapePoints,normalFov,topLimit):normalFov;
 // Widen immediately when an attack or retreat requires extra space;
 // ease back into the larger close-up. Portrait and KO retain their old lens.
 camera.fov=landscapePoints?.length&&fov>camera.fov?fov:camera.fov+(fov-camera.fov)*(1-Math.exp(-dt*5));
 camera.updateProjectionMatrix();controls.update();
}
function vHUD(s){
 applyMatchCinematic(s);
 for(const id of ['iap','graft']){
  const p=s.players[id];$('hp-'+id).style.width=p.hp+'%';$('hpnum-'+id).textContent=Math.ceil(p.hp);
  const a=s.ambush;
  let state=p.move?duelMoveName(id,p.move):p.guard?'GUARD':p.stun?'HIT · RECOVERING':'READY';
  if(a&&id==='iap')state=({run:'SCION AMBUSH · RUN',climb:'CLIMBING TO SCION',anticipate:'AH! · READY TO BITE',bite:'CHOMPING · '+a.bites,release:'DISMOUNT',counter:'THROWN OFF'})[a.stage]||state;
  if(a&&id==='graft')state=a.stage==='counter'?'GUARD COUNTER':['climb','anticipate','bite'].includes(a.stage)?'GRABBED · GUARD TO ESCAPE':state;
  if(s.bloom)state=s.bloom.stage==='release'?(s.bloom.escaped?'GUARD ESCAPE':'RELEASING'):id==='iap'?'SQUEEZED · GUARD TO ESCAPE':'FULL BLOOM · HOLD TO SQUEEZE';
  if(s.finish)state=s.finish.defeated[id]?(id==='iap'&&bloomFinisher(s)?(s.finish.age<BLOOM_POP_TICK?'SQUEEZED':'KNOCKED OUT'):s.finish.age>=DUEL_FINISH.land?'KNOCKED OUT':'K.O. · AIRBORNE'):s.winner===id?(s.finish.age>=DUEL_FINISH.celebrate?'VICTORY':p.move?duelMoveName(id,p.move):'READY'):'READY';
  $('move-'+id).textContent=duelMode==='practice'?(id===duelOwn?'YOU · ':'TARGET · ')+state:state;
 }
 $('match-clock').textContent=duelMode==='practice'?'∞':Math.ceil(s.remaining/60);
 $('match-clock').setAttribute('aria-label',duelMode==='practice'?'No time limit':'Time remaining');
 const phase=$('match-phase'),phaseText=$('phase-text');
 const win=s.phase==='knockout'&&s.finish?.age>=DUEL_FINISH.celebrate&&['iap','graft'].includes(s.winner);
 const fight=arcadeFightBanner(s);
 phase.classList.toggle('vpop',s.phase==='knockout'&&!!bloomFinisher(s)&&s.finish.age>=BLOOM_POP_TICK&&s.finish.age<45);phase.classList.toggle('vfinish',!!s.finish);phase.classList.toggle('vwinner',win);phase.classList.toggle('vfight',fight);phase.classList.toggle('vcountdown',s.phase==='countdown');phase.classList.toggle('vtaunt',win&&s.finish.age>=DUEL_FINISH.celebrate+DUEL_HZ*1.84);
 let message;
 if(s.phase==='knockout'){
  const k=s.finish.age;phase.hidden=k>=45&&k<DUEL_FINISH.celebrate;
  message=k>=DUEL_FINISH.celebrate?(s.winner==='draw'?'DOUBLE K.O.':duelName(s.winner,s)+' WINS!'):'K.O.';
  if(bloomFinisher(s)&&k<DUEL_FINISH.celebrate){phase.hidden=k<BLOOM_POP_TICK||k>=45;message='POP!';}
 }else{phase.hidden=(s.phase==='fight'&&!fight)||!!s.finish;message=fight?'FIGHT!':s.phase==='countdown'?String(Math.max(1,Math.ceil(s.count/60))):s.phase==='over'?'TIME':'';}
 if(phaseText.textContent!==message)phaseText.textContent=message;
 if((win||fight||s.phase==='countdown')&&$('phase-outline').textContent!==message)$('phase-outline').textContent=message;
 if(s.phase==='over'){
  if($('match-result').hidden){$('match-result').hidden=false;$('result-title').textContent=s.winner==='draw'?'DRAW':duelName(s.winner,s)+' WINS!';$('rematch').textContent='Rematch'}
 }else $('match-result').hidden=true;
 for(const b of document.querySelectorAll('.vmove')){
  if(b.dataset.vmove==='reserved'){b.disabled=true;continue}
  const p=s.players[b.dataset.vid],quick=duelIsQuick(b.dataset.vmove)&&duelIsQuick(p.move)&&!p.stun&&!p.guard,special=(b.dataset.vmove==='ambush'&&p.move==='ambush'&&s.ambush&&['run','climb','anticipate','bite'].includes(s.ambush.stage))||(b.dataset.vmove==='bloom'&&p.move==='bloom'&&(!s.bloom||s.bloom.stage==='hold'));
  b.disabled=s.phase!=='fight'||(!special&&(!!s.ambush||!!s.bloom||(!quick&&!!p.move)||p.guard||p.stun>0));
 }
 const counter=$('graft-counter');if(counter)counter.disabled=!(s.phase==='fight'&&s.ambush&&['climb','anticipate','bite'].includes(s.ambush.stage));const iapCounter=$('iap-counter');if(iapCounter)iapCounter.disabled=!(s.phase==='fight'&&s.bloom?.stage==='hold');
 $('match-status').textContent=duelMode==='practice'?'TRAINING':duelMode==='local'?'LOCAL · TWO PLAYERS':'ONLINE · '+duelName(duelOwn,s)+(duelRTT===null?'':' · '+Math.round(duelRTT)+' ms');
}
function vReceiveSnapshot(s){
 if(!validateDuelSnapshot(s))return;
 if(duelView&&s.round<duelView.round)return;
 if(!duelView||s.round>duelView.round){duelSnapshots=[];vResetPresentation(s)}
 if(duelSnapshots.length&&s.tick<=duelSnapshots[duelSnapshots.length-1].tick)return;
 duelSnapshots.push(s);if(duelSnapshots.length>20)duelSnapshots.shift();duelRecvAt=performance.now();
}
function updateVersus(dt){
 const now=performance.now();
 if(duelMode==='online'){
  vInputSend();
  const q=duelSnapshots;if(q.length){const last=q[q.length-1],t=Math.min(last.tick,last.tick+(now-duelRecvAt)*.06-5);while(q.length>2&&q[1].tick<=t)q.shift();duelView=interpolateDuel(q[0],q[1],t)}
 }else if(duel){
  duelAccumulator+=Math.min(dt,.15);
  duel.setInput('iap',vInput('iap'));duel.setInput('graft',vInput('graft'));
  while(duelAccumulator>=DUEL_DT){duelAccumulator-=DUEL_DT;duel.step()}
  duelView=duel.state;
 }
 if(duelMode==='online'&&now-duelLastPing>2000){duelLastPing=now;vSend(netSocket,{t:'ping',at:now})}
 const s=duelView;if(!s)return;if(grannyMixed(s)){grannyMixedRender(s,dt);return}
 prepareWinnerShot(s);
 updateAnnouncer(s);updateIAPTaunt(s);updateGraftTaunt(s);
 if(victoryFrame?.taunt&&iapTauntAudioStart!==null&&audioCtx){const speech=audioCtx.currentTime-iapTauntAudioStart;victoryFrame.taunt.face=sampleIAPTauntFace(speech);victoryFrame.taunt.jaw=victoryFrame.taunt.face.jaw;victoryFrame.taunt.thumb=sampleIAPThumb(speech);}
 graftShock=arcShockLevel(s);graftShockClock=s.tick/60;
 vRenderGraft(s.players.graft,s,dt);vRenderIAP(s.players.iap,s);
 if(!graftElectricity&&graftShock>.025)graftElectricity=createGraftElectricity(THREE,scene);
 graftElectricity?.update(graftMeshes,graftShock,s.tick);playGraftShockCrackle(graftShock,s.tick);
 if(!fullBloomTentacles)fullBloomTentacles=createBloomTentacles(THREE,scene);
 fullBloomTentacles.update(s);
 const bloomKO=bloomKnockoutVisual(s);
 if(bloomKO){
  if(!bloomPopFX)bloomPopFX=createBloomPopFX(THREE,scene);
  const p=s.players.iap,front=GV(Math.sin(p.yaw),0,Math.cos(p.yaw)),side=GV(front.z,0,-front.x);
  const burstCenter=GV(p.x,1.17,p.z).addScaledVector(front,.155).addScaledVector(side,-.007);
  bloomPopFX.update(bloomKO,burstCenter,camera);
  if(bloomKO.popped&&!bloomPopPlayed){bloomPopPlayed=true;if(bloomKO.t<26)playBloomPop()}
  if(bloomKO.fall>=1&&!bloomPopLanded){bloomPopLanded=true;if(bloomKO.t<72)gSound('wood')}
 }else{bloomPopFX?.hide();bloomPopPlayed=bloomPopLanded=false}
 for(const e of s.events){
  if(!e||!Number.isInteger(e.id)||e.id<=duelEvent)continue;
  // Online interpolation exposes the next packet's events in advance.
  // Wait until the actual bite tick before playing its crunch.
  if(e.type==='hit'&&e.move==='ambush'&&Number.isFinite(e.tick)&&e.tick>s.tick)break;
  if(e.type==='hit'&&duelIsQuick(e.move)&&Number.isFinite(e.tick)&&e.tick>s.tick)break;
  // The AH starts after the visible neck roll, when the jaw opens.
  if(e.type==='ambush'&&e.stage==='anticipate'&&s.ambush?.stage==='anticipate'&&s.ambush.stageTick<33)break;
  duelEvent=e.id;
  if(e.type==='hit'&&Number.isFinite(e.x)&&Number.isFinite(e.z)){
   impactFx(e.move==='ambush'?stemContact():new THREE.Vector3(e.x,.91,e.z),e.move==='beam'?'beam':e.blocked?'wood':e.move==='slam'?'slam':'wood');gSound(e.blocked?'wood':e.move);
  }else if(e.type==='ambush'&&e.stage==='anticipate'&&s.ambush?.stage==='anticipate')playBattleVoice('ambushAh');
  else if(e.type==='knockout'&&s.finish&&s.finish.age<45){
   if(fxSound&&!(s.winner==='iap'&&s.players.iap.move)){try{fxSound.stop()}catch{}fxSound=null}
   if(!bloomFinisher(s))playBattleVoice(e.defeated.graft?'graftCry':'ambushAh',e.defeated.graft?1:.82);
  }else if(e.type==='land'&&s.finish&&s.finish.age<DUEL_FINISH.land+30&&!bloomFinisher(s)){
   const who=e.defeated.graft?graftRoot:worldRoot;impactFx(new THREE.Vector3(who.position.x,.035,who.position.z),'slam');gSound('slam');
  }
 }

 if(s.finish&&s.winner!=='draw'&&s.finish.age>=DUEL_FINISH.celebrate){
  if(!victoryConfetti)victoryConfetti=createVictoryConfetti(THREE,scene);
  victoryConfetti.update(s);
 }else victoryConfetti?.hide();
 vCamera(s,dt);vHUD(s);
}

// Public matchmaking over one authenticated-by-origin, encrypted WebSocket
// connection per browser. The server, not either player, owns match state.
const ONLINE_VERSION=DUEL_VER, DEFAULT_MULTIPLAYER_SERVER='https://gliftek-combat-dojo.onrender.com';
let netSocket=null,netEpoch=0,netRetryTimer=null,netSeq=0,netMatch=null,netConnectStart=0,netAttempts=0,netRematchWaiting=false;
const vSend=(socket,message)=>{
 try{if(socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<65536){socket.send(JSON.stringify(message));return true}}catch{}
 return false
};
function netURL(){
 const q=new URLSearchParams(location.search);
 const configured=q.get('server')||DEFAULT_MULTIPLAYER_SERVER;
 if(!configured&&(/(^|\.)github\.io$/i.test(location.hostname)||/(^|\.)gliftek\.com$/i.test(location.hostname))){
  throw Error('The multiplayer server has not been configured for this copy. Open the server-hosted dojo link.')
 }
 const u=new URL(configured||location.origin);
 if(u.username||u.password||!['https:','http:','wss:','ws:'].includes(u.protocol))throw Error('Invalid multiplayer server address.');
 u.protocol=u.protocol==='https:'||u.protocol==='wss:'?'wss:':'ws:';
 if(location.protocol==='https:'&&u.protocol!=='wss:')throw Error('Online play requires a secure multiplayer server.');
 u.pathname='/ws';u.search='';u.hash='';return u.toString()
}
function netRoom(){
 const s=new URLSearchParams(location.search).get('room')||'public';
 return /^[A-Za-z0-9_-]{1,64}$/.test(s)?s:'public'
}
function netPacket(t,data={}){
 return {t,match:netMatch,round:duelView?.round,...data}
}
function closeNetwork(){
 netEpoch++;clearTimeout(netRetryTimer);netRetryTimer=null;
 const socket=netSocket;netSocket=null;netMatch=null;netSeq=0;netRematchWaiting=false;
 if(socket){try{if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({t:'leave'}));socket.close()}catch{}}
}
function netFail(message){
 closeNetwork();
 if(duelControl==='versus'){showSelection();toast(message)}
 else{vStatus(message);$('net-retry').hidden=false}
}
function netConnect(epoch){
 if(epoch!==netEpoch)return;
 let url;
 try{url=netURL()}catch(e){netFail(e.message);return}
 const first=++netAttempts===1;
 vStatus(first?'Connecting to the dojo…':'Starting the multiplayer server…');
 const socket=netSocket=new WebSocket(url);let welcomed=false;
 const active=()=>epoch===netEpoch&&socket===netSocket;
 socket.onopen=()=>{
  if(!active())return;
  vStatus('Looking for an opponent…');vSend(socket,{t:'join',version:ONLINE_VERSION,room:netRoom(),character:$('online-fighter').value})
 };
 socket.onmessage=e=>{
  if(!active()||typeof e.data!=='string'||e.data.length>100000)return;
  let m;try{m=JSON.parse(e.data)}catch{return}
  if(!m||typeof m.t!=='string')return;
  if(m.t==='hello'){
   if(m.version!==ONLINE_VERSION){netFail('Different game version. Refresh both devices.');return}
   welcomed=true
  }else if(m.t==='waiting'&&!netMatch){
   welcomed=true;vStatus('Waiting for another player…')
  }else if(m.t==='start'&&!netMatch&&m.version===ONLINE_VERSION&&['iap','graft'].includes(m.fighter)&&typeof m.match==='string'&&validateDuelSnapshot(m.snapshot)){
   netMatch=m.match;netSeq=0;netRematchWaiting=false;
   startVersus('online',m.fighter,m.snapshot);
  }else if((m.t==='state'||m.t==='round')&&netMatch===m.match){
   if(m.t==='round'){netRematchWaiting=false;$('rematch').disabled=false}
   vReceiveSnapshot(m.snapshot);
  }else if(m.t==='rematch_status'&&netMatch===m.match){
   netRematchWaiting=m.yours===true;
   $('rematch').disabled=netRematchWaiting;
   $('rematch').textContent=netRematchWaiting?'Waiting for opponent…':'Opponent wants a rematch';
  }else if(m.t==='opponent_left'&&netMatch){
   netFail(typeof m.message==='string'?m.message:'Opponent disconnected.');
  }else if(m.t==='error'){
   netFail(typeof m.message==='string'?m.message:'Online play unavailable.');
  }else if(m.t==='pong'&&Number.isFinite(m.at)&&m.at<=performance.now()){
   duelRTT=performance.now()-m.at
  }
 };
 socket.onerror=()=>{};
 socket.onclose=()=>{
  if(!active())return;
  netSocket=null;
  if(netMatch||duelMode==='online'){netFail('Connection lost. Press Online Versus to find another match.');return}
  if(!welcomed&&performance.now()-netConnectStart>90000){netFail('Could not reach the multiplayer server. Try again.');return}
  if(welcomed){netConnectStart=performance.now();netAttempts=0}
  vStatus('Connecting… the free server may need a minute to wake up.');
  netRetryTimer=setTimeout(()=>netConnect(epoch),Math.min(5000,800+netAttempts*700))
 };
}
function netPresent(){
 if(!ready||!entered)return;
 closeNetwork();clearHeld();audioUnlock();
 $('chooser').hidden=true;$('net-lobby').hidden=false;$('net-retry').hidden=true;
 netAttempts=0;netConnectStart=performance.now();
 netConnect(netEpoch)
}
$('mode-online').addEventListener('click',netPresent);
$('net-retry').addEventListener('click',netPresent);
$('net-back').addEventListener('click',showSelection);


boot().catch(fail);

}catch(error){console.error(error);const loading=document.getElementById('loading'),panel=document.getElementById('error');if(loading)loading.hidden=true;if(panel)panel.hidden=false;document.getElementById('error-text').textContent='Game initialization failed: '+(error.message||error);}
})();

