import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
const $=id=>document.getElementById(id),canvas=$('view'), arena=$('arena');
const actions=[...document.querySelectorAll('[data-action]')];
const label={idle:'Combat Ready',kick:'Whiplash',flip:'Razor Cyclone',uppercut:'Titan Uppercut'};
const descriptions={idle:'Breathing loop',kick:'Roundhouse kick',flip:'Chainsaw aerial flip',uppercut:'Superpower uppercut'};
let toastTimer;
function toast(msg){const e=$('toast');e.textContent=msg;e.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.hidden=true,2200)}
function fail(error){console.error(error);$('loading').hidden=true;$('error').hidden=false;$('error-text').textContent=error.message||String(error)}
window.addEventListener('unhandledrejection',e=>{if(!ready)fail(e.reason)});
let ready=false,paused=false,renderer,scene,camera,controls,meta,body,hand,geom,handGeom,clipData={},bladeData,bladeGroup,bladeObjects=[],baseDistance=3.2;
const clock=new THREE.Clock();const worldRoot=new THREE.Group();const offset=new THREE.Vector3();
const current=new THREE.Vector3(),temp=new THREE.Vector3(),camDelta=new THREE.Vector3(),targetDesired=new THREE.Vector3(),targetNow=new THREE.Vector3();
let action=null,queued=null,idleTime=0,poseNow,poseTmp,poseStart,handPose,firstIdle;let fxSound=null;let loadDone=0;
const totalLoad=13;
function progress(name){loadDone++;$('load-fill').style.width=Math.min(100,loadDone/totalLoad*100)+'%';$('load-text').textContent=name}
function clamp(x,min,max){return Math.max(min,Math.min(max,x))}
function smooth(x){x=clamp(x,0,1);return x*x*(3-2*x)}
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function makeTexture(w,h,draw,colorSpace=THREE.SRGBColorSpace){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');draw(x,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=colorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
function material(color,opts={}){return new THREE.MeshStandardMaterial({color,roughness:.75,...opts})}
function box(w,h,d,mat,x=0,y=0,z=0,parent=scene,cast=false,receive=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=receive;parent.add(m);return m}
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
 const floorMat=material(0xffffff,{map:wood,roughness:.46}), darkWood=material(0x675044,{map:frameTex,roughness:.56}), midWood=material(0xb08454,{map:frameTex,roughness:.62}), paper=material(0xfff4d7,{map:paperTex,roughness:.95,emissive:0xc3ad7b,emissiveIntensity:.16,side:THREE.DoubleSide}), baseMat=material(0x554438,{roughness:.81}), tatami=material(0xadb18a,{map:tatamiTex,roughness:.98}), border=material(0x343f32);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(12,12),floorMat);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 box(12,.15,12,darkWood,0,-.08,0);
 // Quiet tatami perimeter and the low wooden entrance threshold.
 for (let i=0;i<4;i++){
  const wall=new THREE.Group();wall.rotation.y=i*Math.PI/2;scene.add(wall);
  box(12,.04,.72,tatami,0,.023,-5.56,wall,false,true);
  box(12,.05,.065,border,0,.027,-5.20,wall);
  box(12,.24,.18,darkWood,0,.12,-5.94,wall);
  box(12,.20,.25,darkWood,0,3.25,-5.94,wall);
  box(12,.44,.19,baseMat,0,3.65,-5.94,wall);
  // Backlit shoji windows in repeated sliding-door bays, with substantial timber posts.
  for(let b=0;b<7;b++){
   const cx=(b-3)*1.66;
   box(1.55,2.79,.045,paper,cx,1.72,-5.95,wall,false,true);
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
 const alcove=material(0x756e57);box(2.85,2.52,.15,alcove,0,1.72,-5.86);
 box(.14,2.66,.26,darkWood,-1.55,1.65,-5.69);box(.14,2.66,.26,darkWood,1.55,1.65,-5.69);box(3.22,.15,.3,darkWood,0,3.02,-5.69);
 const scrollTex=makeTexture(512,768,(x,w,h)=>{
  const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#ede4c6');g.addColorStop(1,'#cbbf9c');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.fillStyle='#262c25';x.font='bold 285px "Noto Serif CJK JP","Yu Mincho",serif';x.textAlign='center';x.textBaseline='middle';x.fillText('道',w/2,h*.48);
  x.strokeStyle='#646650';x.lineWidth=3;x.beginPath();x.moveTo(60,h*.74);x.lineTo(w-60,h*.74);x.stroke();x.fillStyle='#a74331';x.fillRect(w*.68,h*.78,27,27);
 });
 const scroll=new THREE.Mesh(new THREE.PlaneGeometry(.62,.93),material(0xffffff,{map:scrollTex,roughness:1,side:THREE.DoubleSide}));scroll.position.set(0,2.16,-5.66);scene.add(scroll);
 box(.70,.05,.045,darkWood,0,2.65,-5.64);box(.69,.048,.045,darkWood,0,1.66,-5.64);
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
async function get(url){const r=await fetch(url+(url.includes('?')?'&':'?')+'v=2');if(!r.ok)throw Error('Could not load '+url+' ('+r.status+')');return r}
async function json(url){return (await get(url)).json()}
async function binary(url){return (await get(url)).arrayBuffer()}
async function gunzip(url){const raw=await binary(url);const sig=new Uint8Array(raw,0,2);if(sig[0]===31&&sig[1]===139){if(typeof DecompressionStream==='undefined')throw Error('This browser does not support compressed game assets. Update your browser.');return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}return raw}
async function decodeClip(config,samples,file=config.file){const b=await gunzip('assets/'+file),q=new Int16Array(b),stride=samples*3;
 if(q.length!==config.frames*stride)throw Error('Animation data size mismatch: '+file);
 for(let i=stride;i<q.length;i++)q[i]+=q[i-stride];
 return {q,stride,frames:config.frames,fps:config.fps,duration:config.duration,step:config.step,travel:new THREE.Vector3(...config.travel),config}
}
function sample(clip,t,out){const f=clamp(t*clip.fps,0,clip.frames-1),i=Math.floor(f),j=Math.min(i+1,clip.frames-1),u=f-i,off=i*clip.stride,off2=j*clip.stride,a=clip.q,st=clip.step;for(let k=0;k<out.length;k++)out[k]=(a[off+k]+(a[off2+k]-a[off+k])*u)*st;return out}
async function loadGeo(g,materials){
 const a=await binary('assets/'+g.file),v=new Uint32Array(a,0,g.renderVertices),uv=new Float32Array(a,g.renderVertices*4,g.renderVertices*2),ind=new Uint32Array(a,g.renderVertices*12,g.indices);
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
const closedHandMatIndex=10;
function initRenderer(){renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;scene=new THREE.Scene();scene.background=new THREE.Color(0x9c967e);scene.fog=new THREE.FogExp2(0xa4a18a,.026);camera=new THREE.PerspectiveCamera(35,1,.05,40);controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.10;controls.enablePan=false;controls.minDistance=1.45;controls.maxDistance=4.5;controls.minPolarAngle=.20;controls.maxPolarAngle=Math.PI/2-.025;controls.rotateSpeed=.8;controls.zoomSpeed=.9;controls.target.set(0,.62,.04);camera.position.set(1.14,1.22,3.0);baseDistance=camera.position.distanceTo(controls.target);targetNow.copy(controls.target);controls.update();controls.addEventListener('start',()=>{userCamera=true});controls.addEventListener('end',()=>{baseDistance=clamp(camera.position.distanceTo(controls.target),controls.minDistance,controls.maxDistance);userCamera=false;lastCameraInput=performance.now()});window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);resize();dojo();scene.add(worldRoot);bladeGroup=new THREE.Group();bladeGroup.visible=false;worldRoot.add(bladeGroup);for(let i=0;i<10;i++){let b=bladeMesh();bladeGroup.add(b);bladeObjects.push(b)}}
let userCamera=false,lastCameraInput=0;
function resize(){if(!renderer)return;const rect=arena.getBoundingClientRect();const w=Math.max(1,rect.width),h=Math.max(1,rect.height);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);$('gesture-hint').innerHTML=matchMedia('(pointer:coarse)').matches?'Drag to orbit <span>·</span> Pinch to zoom':'Drag to orbit <span>·</span> Scroll to zoom'}
function resetCamera(){const target=controls.target.clone();const v=new THREE.Vector3(1.14,.60,2.96).normalize();baseDistance=camera.aspect<.8?3.6:3.2;camera.position.copy(target).addScaledVector(v,baseDistance);controls.update();lastCameraInput=performance.now()}
function orbit(side){temp.copy(camera.position).sub(controls.target).applyAxisAngle(new THREE.Vector3(0,1,0),side*Math.PI/9);camera.position.copy(controls.target).add(temp);controls.update();lastCameraInput=performance.now()}
function zoom(f){temp.copy(camera.position).sub(controls.target);baseDistance=clamp(temp.length()*f,controls.minDistance,controls.maxDistance);temp.setLength(baseDistance);camera.position.copy(controls.target).add(temp);controls.update();lastCameraInput=performance.now()}
$('orbit-left').onclick=()=>{if(ready)orbit(-1)};$('orbit-right').onclick=()=>{if(ready)orbit(1)};$('zoom-in').onclick=()=>{if(ready)zoom(.84)};$('zoom-out').onclick=()=>{if(ready)zoom(1.19)};$('reset-camera').onclick=()=>{if(ready)resetCamera()};
$('center-character').onclick=()=>{if(!ready)return;if(action){queued=null;centerOnEnd=true;toast('IAP will return to center after this move.')}else{offset.set(0,0,0);worldRoot.position.copy(offset);idleTime=0;resetCamera();toast('Returned to center.')}};
let centerOnEnd=false;
function updateFull(){const yes=!!(document.fullscreenElement||document.webkitFullscreenElement);$('fullscreen').setAttribute('aria-label',yes?'Exit fullscreen':'Enter fullscreen');$('full-label').textContent=yes?'Exit fullscreen':'Fullscreen';$('full-icon').innerHTML=yes?'<path d="M4 8h4V4m12 4h-4V4M8 20v-4H4m12 4v-4h4"/>':'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>';setTimeout(resize,120)}
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement){await (document.exitFullscreen?.()??document.webkitExitFullscreen?.())}else if(arena.requestFullscreen)await arena.requestFullscreen();else if(arena.webkitRequestFullscreen)arena.webkitRequestFullscreen();else{toast('Fullscreen is not supported by this browser. The arena already fills the viewport.')}}catch(e){toast('Fullscreen was unavailable. Open the arena directly in your browser.')}updateFull()};document.addEventListener('fullscreenchange',updateFull);document.addEventListener('webkitfullscreenchange',updateFull);
let audioCtx=null,musicBuffer=null,musicSource=null,musicGain=null,fxGain=null,musicOn=true,soundOn=true,fxBuffers={},audioLoading=false;
const audioFiles={kick:'kick.mp3',flip:'flip.mp3',uppercut:'uppercut.mp3'};
const audioEncoded={};
function prefetchAudio(){for(const [n,f] of Object.entries({...audioFiles,music:'dojo-groove.mp3'}))audioEncoded[n]=binary('assets/'+f).catch(()=>null)}
async function getAudio(n,f){return (await audioEncoded[n])||await binary('assets/'+f)}
async function setupAudio(){
 if(audioLoading||audioCtx)return;
 try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC) return;audioCtx=new AC();musicGain=audioCtx.createGain();fxGain=audioCtx.createGain();musicGain.gain.value=musicOn?.25:0;fxGain.gain.value=soundOn?.86:0;musicGain.connect(audioCtx.destination);fxGain.connect(audioCtx.destination);audioLoading=true;await audioCtx.resume();
  const jobs=Object.entries(audioFiles).map(async ([name,file])=>{try{fxBuffers[name]=await audioCtx.decodeAudioData(await getAudio(name,file));if(action?.name===name&&!fxSound)playFX(name,action.time)}catch(e){console.warn('Audio clip',name,e)}});
  jobs.push((async()=>{try{musicBuffer=await audioCtx.decodeAudioData(await getAudio('music','dojo-groove.mp3'));startMusic()}catch(e){console.warn('Music failed',e);toast('Music could not be loaded.')}})());await Promise.all(jobs);audioLoading=false;
 }catch(e){console.warn(e);audioLoading=false}
}
function startMusic(){if(!musicBuffer||!audioCtx||musicSource)return;musicSource=audioCtx.createBufferSource();musicSource.buffer=musicBuffer;musicSource.loop=true;musicSource.connect(musicGain);musicSource.start();musicGain.gain.setTargetAtTime(musicOn?.27:0,audioCtx.currentTime,.08)}
function audioUnlock(){if(!audioCtx)setupAudio();else if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{})}
document.addEventListener('pointerdown',audioUnlock,{passive:true});document.addEventListener('keydown',audioUnlock);
$('music').onclick=()=>{musicOn=!musicOn;$('music').setAttribute('aria-pressed',String(musicOn));if(musicGain)musicGain.gain.setTargetAtTime(musicOn?.27:0,audioCtx.currentTime,.08);if(musicOn)audioUnlock();toast(musicOn?'Music on':'Music off')};
$('mute').onclick=()=>{soundOn=!soundOn;$('mute').setAttribute('aria-pressed',String(soundOn));if(fxGain)fxGain.gain.setTargetAtTime(soundOn?.86:0,audioCtx.currentTime,.06);toast(soundOn?'Action sounds on':'Action sounds off')};
function playFX(name,seek=0){if(fxSound)try{fxSound.stop()}catch{};fxSound=null;if(audioCtx&&fxBuffers[name]){fxSound=audioCtx.createBufferSource();fxSound.buffer=fxBuffers[name];fxSound.connect(fxGain);const source=fxSound;if(seek<source.buffer.duration){source.start(0,seek);if(action?.name===name)action.audioStart=audioCtx.currentTime-seek;source.onended=()=>{if(fxSound===source)fxSound=null}}else{fxSound=null}} }
function setState(name){const active=name!=='idle';document.querySelector('.state-box').classList.toggle('active',active);$('state-label').textContent=label[name];$('state-sub').textContent=descriptions[name];actions.forEach(b=>{const selected=b.dataset.action===name;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));b.classList.toggle('queued',b.dataset.action===queued)});$('queued').hidden=!queued;$('queued').textContent=queued?'Next: '+label[queued]:'';}
function trigger(name){
 if(!ready){toast('The character is still loading.');return}
 audioUnlock();
 if(name==='idle'){queued=null;if(action)toast('Returning to ready after the current move.');else{idleTime=0;setState('idle')}setState(action?.name||'idle');return}
 if(action){queued=name;setState(action.name);return}
 const clip=clipData[name];if(!clip)return;const tr=clip.travel.clone();const dest=offset.clone().add(tr);const limited=new THREE.Vector3(clamp(dest.x,-1.8,1.8),0,clamp(dest.z,-1.8,1.8));const correction=limited.sub(dest);
 poseStart.set(poseNow);action={name,clip,time:0,started:performance.now(),correction,dest:offset.clone().add(tr).add(correction)};setState(name);playFX(name);
}
actions.forEach(b=>b.addEventListener('click',()=>trigger(b.dataset.action)));
window.addEventListener('keydown',e=>{if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;if(['1','2','3','4'].includes(e.key)){e.preventDefault();trigger(['idle','kick','flip','uppercut'][Number(e.key)-1])}else if(e.key.toLowerCase()==='r'&&ready)resetCamera()});
function updateBlades(t){if(!action||action.name!=='flip'||!bladeData){bladeGroup.visible=false;return}const f=t*bladeData.fps-bladeData.startFrame;if(f<0||f>bladeData.frames.length-1){bladeGroup.visible=false;return}bladeGroup.visible=true;const i=Math.floor(f),j=Math.min(i+1,bladeData.frames.length-1),u=f-i,a=bladeData.frames[i],b=bladeData.frames[j];for(let k=0;k<bladeObjects.length;k++){const v=a[k],w=b[k],o=bladeObjects[k];o.position.set(v[0]+(w[0]-v[0])*u,v[1]+(w[1]-v[1])*u,v[2]+(w[2]-v[2])*u);o.quaternion.set(...v.slice(3,7)).slerp(new THREE.Quaternion(...w.slice(3,7)),u);o.scale.set(v[7]+(w[7]-v[7])*u,v[8]+(w[8]-v[8])*u,v[9]+(w[9]-v[9])*u);o.position.addScaledVector(action.correction,smooth(t/action.clip.duration));}}
function updateAction(dt){
 let handOpen=false;
 if(!action){idleTime=(idleTime+dt)%clipData.idle.duration;sample(clipData.idle,idleTime,poseNow);$('state-progress-fill').style.width=(idleTime/clipData.idle.duration*100)+'%'}
 else{
  let a=action; const sync=a.audioStart!==undefined&&audioCtx?.state==='running'?audioCtx.currentTime-a.audioStart:a.time+Math.min(dt,Math.max(0,(performance.now()-a.started)/1000));a.time=Math.min(a.clip.duration,Math.max(a.time,sync));sample(a.clip,a.time,poseTmp);
  const en=smooth(a.time/.18),end=smooth((a.time-(a.clip.duration-.20))/.20),shift=smooth(a.time/a.clip.duration);
  const tr=a.clip.travel,c=a.correction;
  for(let i=0;i<poseNow.length;i+=3){
   poseNow[i]=poseStart[i]*(1-en)+poseTmp[i]*en;poseNow[i+1]=poseStart[i+1]*(1-en)+poseTmp[i+1]*en;poseNow[i+2]=poseStart[i+2]*(1-en)+poseTmp[i+2]*en;
   if(end){poseNow[i]=poseNow[i]*(1-end)+(firstIdle[i]+tr.x)*end;poseNow[i+1]=poseNow[i+1]*(1-end)+(firstIdle[i+1]+tr.y)*end;poseNow[i+2]=poseNow[i+2]*(1-end)+(firstIdle[i+2]+tr.z)*end;}
   poseNow[i]+=c.x*shift;poseNow[i+1]+=c.y*shift;poseNow[i+2]+=c.z*shift;
  }
  if(a.name==='uppercut'&&clipData.left){const cf=a.time*a.clip.fps,idx=Math.min(a.clip.frames-1,Math.floor(cf)),next=Math.min(idx+1,a.clip.frames-1),o=a.clip.config.open[idx]+(a.clip.config.open[next]-a.clip.config.open[idx])*(cf-idx);handOpen=o>.42;if(handOpen){sample(clipData.left,a.time,handPose);setGeo(handGeom,handPose)}}
  $('state-progress-fill').style.width=(a.time/a.clip.duration*100)+'%';updateBlades(a.time);
  if(a.time>=a.clip.duration){offset.copy(a.dest);worldRoot.position.copy(offset);poseNow.set(firstIdle);idleTime=0;action=null;bladeGroup.visible=false;handOpen=false;setState('idle');if(centerOnEnd){offset.set(0,0,0);worldRoot.position.copy(offset);centerOnEnd=false;queued=null;resetCamera();toast('Returned to center.')}else if(queued){const q=queued;queued=null;trigger(q)}}
 }
 hand.visible=handOpen;body.material[closedHandMatIndex].visible=!handOpen;
 setGeo(geom,poseNow);
}
function followCamera(dt){
 let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
 for(let i=0;i<poseNow.length;i+=3){const x=poseNow[i],y=poseNow[i+1],z=poseNow[i+2];if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;if(z<minZ)minZ=z;if(z>maxZ)maxZ=z}
 // Follow the character's true geometry, including forward movement and jump height.
 targetDesired.set((minX+maxX)*.5+offset.x,Math.max(.55,(minY+maxY)*.5)+.015,(minZ+maxZ)*.5+offset.z);
 camDelta.copy(targetDesired).sub(controls.target).multiplyScalar(1-Math.exp(-dt*6));controls.target.add(camDelta);camera.position.add(camDelta);
 contactShadow.position.set(targetDesired.x,.006,targetDesired.z);contactShadow.material.opacity=.62*(1-clamp(minY*1.2,0,.78));
 // The user can control distance at any time. Auto-fit only expands during an action.
 const delta=camera.position.clone().sub(controls.target);let ideal=baseDistance;
 if(action&&!userCamera){const narrow=camera.aspect<.85;let boost=action.name==='flip'?1.23:action.name==='uppercut'?1.11:1.09;const u=smooth(action.time/.28)*smooth((action.clip.duration-action.time)/.38);ideal=baseDistance*(1+(boost-1)*u*(narrow?1:.8))}
 if(!userCamera&&performance.now()-lastCameraInput>120){const dist=delta.length();let nd=dist+(clamp(ideal,controls.minDistance,controls.maxDistance)-dist)*(1-Math.exp(-dt*5));delta.setLength(nd);camera.position.copy(controls.target).add(delta)}
 controls.update();
}
let frames=0,fpsTime=0,adaptTime=0;
function render(){requestAnimationFrame(render);const elapsed=clock.getDelta(),dt=Math.min(.4,elapsed);if(ready&&!paused){updateAction(elapsed);followCamera(dt)}renderer.render(scene,camera);frames++;fpsTime+=elapsed;adaptTime+=elapsed;if(fpsTime>1.2){const actual=frames/fpsTime;$('fps').textContent=Math.round(actual)+' FPS';if(ready&&adaptTime>2.5&&actual<29&&renderer.getPixelRatio()>.67){renderer.setPixelRatio(Math.max(.65,renderer.getPixelRatio()*.80));resize();adaptTime=0}frames=0;fpsTime=0}}
document.addEventListener('visibilitychange',()=>{paused=document.hidden;clock.getDelta();if(audioCtx){if(paused)audioCtx.suspend().catch(()=>{});else audioCtx.resume().catch(()=>{})}});
async function boot(){
 initRenderer();render();prefetchAudio();progress('Building the Japanese dojo…');meta=await json('assets/metadata.json');progress('Reading combat motion library…');
 const tl=new THREE.TextureLoader();
 const tex=await Promise.all([tl.loadAsync('assets/skin.webp'),tl.loadAsync('assets/normal.webp')]);tex[0].colorSpace=THREE.SRGBColorSpace;tex.forEach(t=>{t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())});progress('Loading original skin textures…');
 const skin=new THREE.MeshStandardMaterial({map:tex[0],normalMap:tex[1],normalScale:new THREE.Vector2(.76,.76),roughness:.80,metalness:0,color:0xffffff});
 const m=meta.materials.map((v,i)=>{if(i===0)return skin;if(i===9)return new THREE.MeshStandardMaterial({map:tex[0],normalMap:tex[1],normalScale:new THREE.Vector2(.46,.46),color:0xaaa69a,roughness:.85});return new THREE.MeshStandardMaterial({color:new THREE.Color(...v),roughness:i>=5&&i<=8?.25:i===3?.60:.84,metalness:0,side:THREE.DoubleSide})});
 m[10]=m[9].clone();let g=await Promise.all([loadGeo(meta.geometry,m),loadGeo(meta.leftGeometry,m)]);geom=g[0];body=geom.mesh;handGeom=g[1];hand=handGeom.mesh;worldRoot.add(body,hand);hand.visible=false;progress('Loading complete original mesh…');
 const tasks=Object.entries(meta.clips).map(async ([name,c])=>{clipData[name]=await decodeClip(c,meta.geometry.samples);progress('Loading '+label[name]+'…')});
 tasks.push((async()=>{clipData.left=await decodeClip(meta.clips.uppercut,meta.leftGeometry.samples,meta.clips.uppercut.leftFile);progress('Loading articulated hand…')})());
 tasks.push((async()=>{bladeData=await json('assets/blades.json');progress('Loading Razor Cyclone blades…')})());
 await Promise.all(tasks);poseNow=new Float32Array(meta.geometry.samples*3);poseTmp=new Float32Array(poseNow.length);poseStart=new Float32Array(poseNow.length);firstIdle=new Float32Array(poseNow.length);handPose=new Float32Array(meta.leftGeometry.samples*3);sample(clipData.idle,0,firstIdle);poseNow.set(firstIdle);setGeo(geom,poseNow);
 ready=true;window.__IAP_TEST__={get state(){return action?.name||'idle'},get queue(){return queued},get position(){return offset.toArray()},get duration(){return action?.clip.duration??3},get ready(){return ready},trigger};setState('idle');resetCamera();$('load-fill').style.width='100%';$('load-text').textContent='Ready';setTimeout(()=>{$('loading').classList.add('done');setTimeout(()=>$('loading').hidden=true,450)},180);
}
boot().catch(fail);
