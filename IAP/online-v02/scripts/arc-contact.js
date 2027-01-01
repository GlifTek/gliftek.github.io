// Arc Torrent surface interception: world-space clipping plane + the actual
// nearest animated GRAFT surface along each beam ray. No collision rule is
// changed, and no permanent boolean geometry is created on the fighter.
const ARC_TARGET_LAYER=5,ARC_CONTACT_MAP=256,ARC_CONTACT_APERTURE=1.48;
const arcContactClamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function arcContactRandom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function arcShockLevel(s){
 const p=s?.players?.iap;
 if(p?.move!=='beam'||!p.hit||!s.events)return 0;
 const t=p.moveTick/60,start=s.tick-p.moveTick;
 const hit=[...s.events].reverse().find(e=>e.type==='hit'&&e.move==='beam'&&e.defender==='graft'&&e.tick>=start-2&&e.tick<=s.tick);
 if(!hit)return 0;
 const age=(s.tick-hit.tick)/60;
 return (hit.blocked?.35:1)*arcContactClamp((age+.08)/.14,0,1)*arcContactClamp((2.88-t)/.30,0,1);
}
function arcShaderBindings(shader,uniforms,skin){
 Object.assign(shader.uniforms,uniforms);
 // 'transformed' already includes morph targets and skinning in r170.
 shader.vertexShader='varying vec3 vArcContactWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vArcContactWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
 if(!shader.fragmentShader.includes('#include <packing>'))shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n#include <packing>');
 shader.fragmentShader=`
 varying vec3 vArcContactWorld;
 uniform sampler2D arcContactMap;
 uniform mat4 arcContactVP;
 uniform float arcContactActive;
 uniform float arcContactStrength;
 uniform float arcContactNear, arcContactFar, arcContactApex;
 `+shader.fragmentShader;
 // The depth render is from the cone's virtual apex, not the spectator
 // camera, so these tests still work as the spectator circles the fighters.
 const projection=`
 vec4 acClip = arcContactVP * vec4(vArcContactWorld, 1.0);
 vec3 acNdc = acClip.xyz / max(acClip.w, 0.00001);
 vec2 acUv = acNdc.xy * 0.5 + 0.5;
 bool acInside = acClip.w > arcContactApex - 0.006 &&
   acNdc.z > -1.0 && acNdc.z < 1.0 &&
   all(greaterThanEqual(acUv, vec2(0.0))) && all(lessThanEqual(acUv, vec2(1.0)));
 `;
 if(skin){
  const glow=`
   if (arcContactActive > 0.5) {
    ${projection}
    if (acInside) {
     float acDepth = unpackRGBAToDepth(texture2D(arcContactMap, acUv));
     float acSurface = -perspectiveDepthToViewZ(acDepth, arcContactNear, arcContactFar);
     float acRad = length(acNdc.xy) * ${ARC_CONTACT_APERTURE.toFixed(2)};
     // Only the beam-facing surface glows. White fill fades at the cone
     // rim and the back of the fighter keeps its original material.
     float acFoot = 1.0-smoothstep(0.77,1.10,acRad);
     float acFront = 1.0-smoothstep(0.012,0.052,abs(acClip.w-acSurface));
     float acGlow = acFoot*acFront*arcContactStrength;
     outgoingLight = mix(outgoingLight, vec3(3.1,3.15,3.25), acGlow*0.88);
     outgoingLight += vec3(0.10,0.36,0.64)*acGlow*0.38;
    }
   }
  `;
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',glow+'\n#include <opaque_fragment>');
 }else{
  const cut=`
   if (arcContactActive > 0.5) {
    ${projection}
    if (acInside) {
     float acDepth = unpackRGBAToDepth(texture2D(arcContactMap,acUv));
     float acSurface = -perspectiveDepthToViewZ(acDepth,arcContactNear,arcContactFar);
     // Trim the blue cone, white core, lightning and motes at the first
     // real body surface on each ray; the depth epsilon prevents seams.
     if (acDepth < 0.999999 && acClip.w > acSurface + 0.003) discard;
    }
   }
  `;
  shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+cut);
 }
}
// Sample the currently animated silhouette to position the contact plane and
// light. The GPU depth pass below resolves the much finer curved surface.
function sampleArcSurface(THREE,meshes,origin,dir,width,length,slope,maxDist){
 const right=new THREE.Vector3().crossVectors(dir,new THREE.Vector3(0,1,0));
 if(right.lengthSq()<.0001)right.set(1,0,0);right.normalize();
 const up=new THREE.Vector3().crossVectors(right,dir).normalize();
 const cells=new Float32Array(10*10);cells.fill(Infinity);
 const p=new THREE.Vector3(),d=new THREE.Vector3();let near=Infinity,center=Infinity,contact=null,best=Infinity;
 for(const m of meshes){
  m.updateMatrixWorld(true);const a=m.geometry.attributes.position;
  let ids=m.userData.arcSurfaceSamples;
  if(!ids){ids=[];for(let i=0;i<a.count;i+=32)ids.push(i);m.userData.arcSurfaceSamples=ids}
  for(const i of ids){
   m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld);d.copy(p).sub(origin);
   const z=d.dot(dir);if(z<-.005||z>maxDist+.02)continue;
   const r=Math.max(.001,(.022+slope*z/Math.max(.001,length))*width);
   const x=d.dot(right)/r,y=d.dot(up)/r,rr=x*x+y*y;if(rr>1.28*1.28)continue;
   const cx=arcContactClamp(Math.floor((x/2.56+.5)*10),0,9),cy=arcContactClamp(Math.floor((y/2.56+.5)*10),0,9),cell=cx+10*cy;
   cells[cell]=Math.min(cells[cell],z);near=Math.min(near,z);if(rr<.40)center=Math.min(center,z);
   const score=z+.18*rr;if(score<best){best=score;contact=p.clone()}
  }
 }
 let far=0,coverage=0;for(const z of cells)if(Number.isFinite(z)){far=Math.max(far,z);coverage++}
 // A central interception gets a moving distal plane. The depth map trims
 // every individual ray before that plane; a grazing miss retains its range.
 const cap=Number.isFinite(center)||coverage>=24?Math.min(maxDist,Math.max(near+.035,far+.15)):maxDist;
 return {contact,near,far,cap,coverage};
}
function createArcContactFX(THREE,scene,renderer,beamGroup){
 renderer.localClippingEnabled=true;
 const plane=new THREE.Plane(new THREE.Vector3(0,1,0),1000);
 const rt=new THREE.WebGLRenderTarget(ARC_CONTACT_MAP,ARC_CONTACT_MAP,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,format:THREE.RGBAFormat,depthBuffer:true,stencilBuffer:false});
 rt.texture.name='Arc Torrent nearest GRAFT depth';rt.texture.generateMipmaps=false;
 const depthCamera=new THREE.PerspectiveCamera(38,1,.025,2.1);depthCamera.layers.set(ARC_TARGET_LAYER);
 const depthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide,blending:THREE.NoBlending});
 const uniforms={arcContactMap:{value:rt.texture},arcContactVP:{value:new THREE.Matrix4()},arcContactActive:{value:0},arcContactStrength:{value:0},arcContactNear:{value:.025},arcContactFar:{value:2.1},arcContactApex:{value:0}};
 beamGroup.traverse(o=>{if(o.material){
  const m=o.material;m.clippingPlanes=[plane];m.clipIntersection=false;
  m.onBeforeCompile=shader=>arcShaderBindings(shader,uniforms,false);m.customProgramCacheKey=()=> 'arc-contact-depth-v1';m.needsUpdate=true;
 }});
 const contactLight=new THREE.PointLight(0xf1faff,0,1.3,2);scene.add(contactLight);
 const pos=new THREE.Vector3(),dir=new THREE.Vector3(),q=new THREE.Quaternion(),v=new THREE.Vector3(),color=new THREE.Color();
 let targetMeshes=[];
 function attach(meshes){
  targetMeshes=meshes;
  for(const mesh of meshes){
   mesh.layers.enable(ARC_TARGET_LAYER);const m=mesh.material;
   m.onBeforeCompile=shader=>arcShaderBindings(shader,uniforms,true);m.customProgramCacheKey=()=> 'arc-contact-skin-v1';m.needsUpdate=true;
  }
 }
 function clear(){
  uniforms.arcContactActive.value=uniforms.arcContactStrength.value=0;
  contactLight.intensity=0;plane.normal.set(0,1,0);plane.constant=1000;
 }
 function update(root,width,length,slope,nominalLength,strength,targetVisible){
  if(!targetVisible||!targetMeshes.length||strength<.015||length<.015){clear();return null}
  root.updateWorldMatrix(true,false);root.getWorldPosition(pos);root.getWorldQuaternion(q);
  dir.set(0,0,1).applyQuaternion(q).normalize();
  const maxDist=nominalLength*length;
  const found=sampleArcSurface(THREE,targetMeshes,pos,dir,width,length,slope,maxDist);
  const apex=.022*length/slope,tangent=ARC_CONTACT_APERTURE*slope*width/length;
  depthCamera.position.copy(pos).addScaledVector(dir,-apex);
  // Keep the camera stable when the antenna sweeps steeply up/down.
  depthCamera.up.set(0,1,0).applyQuaternion(q);depthCamera.lookAt(v.copy(pos).add(dir));
  depthCamera.near=.012;depthCamera.far=maxDist+apex+.045;
  depthCamera.fov=2*Math.atan(tangent)*180/Math.PI;depthCamera.updateProjectionMatrix();depthCamera.updateMatrixWorld(true);
  uniforms.arcContactVP.value.multiplyMatrices(depthCamera.projectionMatrix,depthCamera.matrixWorldInverse);
  uniforms.arcContactNear.value=depthCamera.near;uniforms.arcContactFar.value=depthCamera.far;uniforms.arcContactApex.value=apex;
  plane.setFromNormalAndCoplanarPoint(v.copy(dir).negate(),pos.clone().addScaledVector(dir,found.cap+.004));
  // The other fighter's actual skinned/morphed meshes alone write depth.
  // Restore *all* renderer and scene state before rendering the match.
  const target=renderer.getRenderTarget(),background=scene.background,override=scene.overrideMaterial,alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.autoUpdate,autoClear=renderer.autoClear;
  renderer.getClearColor(color);
  try{
   scene.background=null;scene.overrideMaterial=depthMaterial;renderer.shadowMap.autoUpdate=false;renderer.autoClear=true;
   renderer.setRenderTarget(rt);renderer.setClearColor(0xffffff,1);renderer.clear(true,true,true);renderer.render(scene,depthCamera);
  }finally{
   scene.background=background;scene.overrideMaterial=override;renderer.setRenderTarget(target);renderer.setClearColor(color,alpha);renderer.shadowMap.autoUpdate=shadow;renderer.autoClear=autoClear;
  }
  uniforms.arcContactActive.value=1;uniforms.arcContactStrength.value=strength;
  if(found.contact){contactLight.position.copy(found.contact).addScaledVector(dir,-.08);contactLight.intensity=2.8*strength}else contactLight.intensity=0;
  return found;
 }
 return {attach,update,clear,plane,uniforms,depthCamera,contactLight};
}

// Surface paths follow the mesh topology, rather than an electrical cage
// floating around a bounding box. Each anchor is re-skinned every frame.
function arcSurfaceGraph(mesh){
 const pos=mesh.geometry.attributes.position,index=mesh.geometry.index.array,neighbors=Array.from({length:pos.count},()=>[]);
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2];
  for(const [x,y] of [[a,b],[b,c],[c,a]]){neighbors[x].push(y);neighbors[y].push(x)}
 }
 const zones=Array.from({length:6},()=>[]);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),zone=mesh.name==='Rootstock_Body'?(y<.44?(x<0?0:1):Math.abs(x)>.36?(x<0?2:3):y<.84?4:5):Math.min(5,Math.floor((y-(mesh.name==='Scion'?1.87:1.04))/(mesh.name==='Scion'?.125:.15)));
  zones[arcContactClamp(zone,0,5)].push(i);
 }
 return {mesh,pos,neighbors,zones};
}
function arcSurfaceWalk(THREE,g,start,random,maxEdges=24){
 const path=[start],visited=new Set(path),d=new THREE.Vector3(),v=new THREE.Vector3(),p=new THREE.Vector3(),previous=new THREE.Vector3();
 let id=start,dist=0;
 for(let k=0;k<maxEdges&&dist<.37;k++){
  p.fromBufferAttribute(g.pos,id);let best=-Infinity,next=-1,edge=0;
  for(const n of g.neighbors[id]){
   if(visited.has(n))continue;v.fromBufferAttribute(g.pos,n).sub(p);const l=v.length();if(l<.0004||l>.12)continue;
   v.divideScalar(l);const score=(k?previous.dot(v)*.62:0)+random()*.85+Math.min(.25,l*5);
   if(score>best){best=score;next=n;edge=l;d.copy(v)}
  }
  if(next<0)break;
  visited.add(next);path.push(next);previous.copy(d);dist+=edge;id=next;
 }
 return path;
}
function createGraftElectricity(THREE,scene){
 const group=new THREE.Group();group.name='GRAFT surface electrocution';group.visible=false;scene.add(group);
 const capacity=720,geo=new THREE.CylinderGeometry(1,1,1,5,1,true),make=(color,opacity)=>{
  const m=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}),capacity);
  m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(m);return m;
 };
 const halo=make(0x369bff,.52),core=make(0xecffff,.98);halo.renderOrder=12;core.renderOrder=13;
 let graphs=[],paths=[],lastFrame=-1,lastMeshes=null;
 const p=new THREE.Vector3(),n=new THREE.Vector3(),r=new THREE.Vector3(),base=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),d=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
 const dummy=new THREE.Object3D();
 function anchor(mesh,i,out,lift){
  const g=mesh.geometry;mesh.getVertexPosition(i,out);
  base.fromBufferAttribute(g.attributes.position,i);n.fromBufferAttribute(g.attributes.normal,i).multiplyScalar(.03).add(base);
  r.copy(base);
  if(mesh.isSkinnedMesh){mesh.applyBoneTransform(i,r);mesh.applyBoneTransform(i,n)}
  n.sub(r).transformDirection(mesh.matrixWorld);out.applyMatrix4(mesh.matrixWorld).addScaledVector(n,lift);
  return out;
 }
 function rebuild(meshes,tick){
  if(lastMeshes!==meshes){graphs=meshes.map(arcSurfaceGraph);lastMeshes=meshes}
  const rand=arcContactRandom((tick*3971+54821)>>>0);paths=[];
  for(let j=0;j<23;j++){
   const g=graphs[j<12?0:j<16?1:j<19?2:3];if(!g)continue;
   const available=g.zones.filter(z=>z.length),zone=available[j%available.length];
   if(!zone)continue;
   const start=zone[Math.floor(rand()*zone.length)],full=arcSurfaceWalk(THREE,g,start,rand,24);
   if(full.length>2){paths.push({g,ids:full});
    if(j%3===0){const split=arcSurfaceWalk(THREE,g,full[Math.floor(full.length*.47)],rand,10);if(split.length>2)paths.push({g,ids:split})}
   }
  }
 }
 function clear(){group.visible=false;halo.count=core.count=0;lastFrame=-1}
 function update(meshes,strength,tick){
  if(strength<.025||!meshes?.length){clear();return}
  const frame=Math.floor(tick/4);if(frame!==lastFrame||lastMeshes!==meshes){rebuild(meshes,frame);lastFrame=frame}
  group.visible=true;let count=0;const r=.0075+.007*strength;
  for(let j=0;j<paths.length;j++){
   const {g,ids}=paths[j],mesh=g.mesh;mesh.updateMatrixWorld(true);
   const lift=.018+.011*strength;
   anchor(mesh,ids[0],a,lift);
   for(let k=1;k<ids.length&&count<capacity;k++){
    anchor(mesh,ids[k],b,lift+.012*Math.sin(k*1.91+frame*1.61+j));
    d.copy(b).sub(a);const len=d.length();if(len>.001&&len<.20){
     dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(up,d.normalize());
     dummy.scale.set(r,len,r);dummy.updateMatrix();halo.setMatrixAt(count,dummy.matrix);
     dummy.scale.set(r*.32,len,r*.32);dummy.updateMatrix();core.setMatrixAt(count,dummy.matrix);count++;
    }a.copy(b);
   }
  }
  halo.count=core.count=count;halo.instanceMatrix.needsUpdate=core.instanceMatrix.needsUpdate=true;
  const flicker=.79+.21*Math.sin(tick*2.13);
  halo.material.opacity=.42*strength*flicker;core.material.opacity=.96*strength*(.88+.12*flicker);
 }
 return {group,core,halo,update,clear,anchor};
}
