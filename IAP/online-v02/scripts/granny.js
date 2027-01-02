// Hair card secondary motion. The cap and card roots stay welded to the head;
// 1.20 is a 20% increase in nominal hair-card bending compliance.
function createGrannyHairFlex(THREE,meshes,head){
 const flexible=[],center=new THREE.Vector3(0,1.617,-.071),radial=new THREE.Vector3(),axis=new THREE.Vector3(),bend=new THREE.Vector3(),nominal=.056;
 for(const mesh of meshes){
  if(!mesh.material.name.includes('Black hair cards')&&!mesh.material.name.includes('hair cards'))continue;
  const geo=mesh.geometry,p=geo.attributes.position,n=p.count,targets=[new Float32Array(n*3),new Float32Array(n*3),new Float32Array(n*3)];
  for(let i=0;i<n;i++){
   radial.fromBufferAttribute(p,i).sub(center);const radius=radial.length(),t=Math.max(0,Math.min(1,(radius-.132)/.20)),w=t*t;
   if(!w)continue;radial.normalize();
   for(let k=0;k<3;k++){axis.set(k===0?1:0,k===1?1:0,k===2?1:0);bend.copy(axis).addScaledVector(radial,-axis.dot(radial)).multiplyScalar(nominal*w);bend.toArray(targets[k],i*3)}
  }
  geo.morphTargetsRelative=true;geo.morphAttributes.position=targets.map((a,i)=>{const b=new THREE.BufferAttribute(a,3);b.name=['wig-x','wig-y','wig-z'][i];return b});
  mesh.updateMorphTargets();flexible.push(mesh);
 }
 const state=new THREE.Vector3(),vel=new THREE.Vector3(),target=new THREE.Vector3(),lastPos=new THREE.Vector3(),lastQ=new THREE.Quaternion(),q=new THREE.Quaternion(),inv=new THREE.Quaternion(),deltaQ=new THREE.Quaternion(),pos=new THREE.Vector3(),omega=new THREE.Vector3(),inertia=new THREE.Vector3(),bindQ=head.getWorldQuaternion(new THREE.Quaternion());
 let lastT=null;
 const apply=()=>{for(const m of flexible){m.morphTargetInfluences[0]=state.x*1.20;m.morphTargetInfluences[1]=state.y*1.20;m.morphTargetInfluences[2]=state.z*1.20}};
 function reset(){lastT=null;state.set(0,0,0);vel.set(0,0,0);apply()}
 function update(t){head.getWorldPosition(pos);head.getWorldQuaternion(q);
  const dt=lastT===null?0:t-lastT;
  if(lastT!==null&&dt===0)return;
  if(dt<0||dt>.42||lastT===null){reset();lastPos.copy(pos);lastQ.copy(q);lastT=t;return}
  inv.copy(q).multiply(bindQ.clone().invert()).invert();
  target.copy(pos).sub(lastPos).multiplyScalar(-.56/Math.max(.012,dt)).applyQuaternion(inv);
  deltaQ.copy(q).multiply(lastQ.clone().invert());if(deltaQ.w<0)deltaQ.set(-deltaQ.x,-deltaQ.y,-deltaQ.z,-deltaQ.w);
  omega.set(deltaQ.x,deltaQ.y,deltaQ.z).multiplyScalar(2/Math.max(.012,dt)).applyQuaternion(inv);
  inertia.set(0,1,0).cross(omega).multiplyScalar(.11);target.add(inertia);
  target.x+=.035*Math.sin(t*4.3);target.y+=.025*Math.sin(t*3.7+.6);target.clampLength(0,1.0);
  // Damped spring integrated in short substeps for 60 Hz and slow devices.
  const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
  for(let i=0;i<n;i++){vel.addScaledVector(target.clone().sub(state),95*h);vel.multiplyScalar(Math.exp(-12*h));state.addScaledVector(vel,h);state.clampLength(0,1.05)}
  apply();lastPos.copy(pos);lastQ.copy(q);lastT=t;
 }
 return {update,reset,flexible,state,compliance:1.20};
}
function createGrannyPowerTrail(THREE,root,path){
 const group=new THREE.Group(),begin=30,end=38,count=1+(end-begin)*4,points=[];
 for(let i=0;i<count;i++){const f=begin+i/4,a=Math.floor(f),b=Math.min(end,a+1);points.push(new THREE.Vector3(...path[a]).lerp(new THREE.Vector3(...path[b]),f-a))}
 const ribbons=[];
 for(const [width,color,opacity] of [[.19,0xff943e,.75],[.065,0xffefbf,.92]]){
  const p=[],ids=[];
  for(let i=0;i<count;i++){const v=points[i],d=points[Math.min(i+1,count-1)].clone().sub(points[Math.max(0,i-1)]).normalize(),side=new THREE.Vector3(1,0,0).cross(d).normalize(),u=i/(count-1),w=width*(.25+.75*Math.sin(Math.PI*u))*(1-.35*u);p.push(...v.clone().addScaledVector(side,w).toArray(),...v.clone().addScaledVector(side,-w).toArray());if(i>0){const j=2*i;ids.push(j-2,j-1,j,j,j-1,j+1)}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(ids);const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;m.renderOrder=5;group.add(m);ribbons.push([m,opacity])
 }
 root.add(group);group.visible=false;
 function update(move,t){const frame=t*24;group.visible=move==='uppercut'&&frame>=begin&&frame<46;if(!group.visible)return;const len=Math.max(0,Math.min(count-1,Math.ceil((frame-begin)*4))),fade=1-Math.max(0,Math.min(1,(frame-38)/8));for(const [m,op] of ribbons){m.geometry.setDrawRange(0,len*6);m.material.opacity=op*fade}}
 return {update,group};
}

// Original Granny Claws rig: compressed GLB with an embedded idle animation.
// This compact loader handles the exact glTF layout exported for this fighter.
async function loadGrannyFighter(THREE,scene){
 const fetchBytes=async p=>{const r=await fetch('online-v02/'+p);if(!r.ok)throw Error('Granny Claws asset '+r.status);return r.arrayBuffer()};
 const [gz,motionBytes]=await Promise.all([fetchBytes('models/granny.glb.gz?v=3'),fetchBytes('animations/granny-attacks.json?v=3')]);
 const raw=new Uint8Array(gz,0,2)[0]===31?await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():gz,dv=new DataView(raw);
 if(dv.getUint32(0,true)!==0x46546c67)throw Error('Invalid Granny GLB');
 const n=dv.getUint32(12,true),g=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,n))),bin=28+n,motion=JSON.parse(new TextDecoder().decode(motionBytes));
 const type={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 function accessor(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],T=type[a.componentType],off=bin+(v.byteOffset||0)+(a.byteOffset||0);return new THREE.BufferAttribute(new T(raw,off,a.count*size[a.type]),size[a.type],!!a.normalized)}
 const textures=await Promise.all(g.images.map(async im=>{const v=g.bufferViews[im.bufferView],url=URL.createObjectURL(new Blob([new Uint8Array(raw,bin+(v.byteOffset||0),v.byteLength)],{type:im.mimeType}));try{const t=await new THREE.TextureLoader().loadAsync(url);t.flipY=false;t.colorSpace=THREE.NoColorSpace;t.anisotropy=4;return t}finally{URL.revokeObjectURL(url)}}));
 const tex=(t,color)=>{if(!t)return null;const tx=textures[g.textures[t.index].source].clone();tx.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;tx.needsUpdate=true;return tx};
 const materials=g.materials.map(m=>{const p=m.pbrMetallicRoughness||{},c=p.baseColorFactor||[1,1,1,1],mat=new THREE.MeshStandardMaterial({name:m.name,color:new THREE.Color(...c.slice(0,3)),map:tex(p.baseColorTexture,true),normalMap:tex(m.normalTexture,false),roughness:p.roughnessFactor??1,metalness:p.metallicFactor??0,side:m.doubleSided?THREE.DoubleSide:THREE.FrontSide});if(m.normalTexture)mat.normalScale.setScalar(m.normalTexture.scale??1);return mat});
 const root=new THREE.Group(),joints=new Set(g.skins[0].joints),nodes=g.nodes.map((n,i)=>{const o=joints.has(i)?new THREE.Bone():new THREE.Group();o.name=n.name||'node'+i;if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);if(n.matrix){o.matrix.fromArray(n.matrix);o.matrix.decompose(o.position,o.quaternion,o.scale)}return o});
 g.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));g.scenes[g.scene??0].nodes.forEach(i=>root.add(nodes[i]));root.updateMatrixWorld(true);
 const sk=g.skins[0],inv=accessor(sk.inverseBindMatrices).array,bones=sk.joints.map(i=>nodes[i]),skeleton=new THREE.Skeleton(bones,sk.joints.map((_,i)=>new THREE.Matrix4().fromArray(inv,16*i)));
 const meshes=[];g.nodes.forEach((n,i)=>{if(n.mesh===undefined)return;for(const p of g.meshes[n.mesh].primitives){const geo=new THREE.BufferGeometry();for(const [k,v] of Object.entries(p.attributes)){const attr={POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'}[k];if(attr)geo.setAttribute(attr,accessor(v))}geo.setIndex(accessor(p.indices));geo.computeBoundingSphere();const mesh=new THREE.SkinnedMesh(geo,materials[p.material]);nodes[i].add(mesh);mesh.bind(skeleton,nodes[i].matrixWorld);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;meshes.push(mesh)}});
 const byName=new Map(nodes.map(o=>[o.name,o])),a=g.animations[0],tracks=a.channels.map(c=>{const s=a.samplers[c.sampler];return {node:nodes[c.target.node],path:c.target.path,t:accessor(s.input).array,value:accessor(s.output).array}}),mat0=new THREE.Matrix4(),mat1=new THREE.Matrix4(),vec=new THREE.Vector3(),quat=new THREE.Quaternion(),scale=new THREE.Vector3(),affected=new Set(Object.keys(motion.clipFps).flatMap(name=>Object.keys(motion[name][0])).map(k=>byName.get(k)));
 function idle(t){for(const o of affected)o.matrixAutoUpdate=true;for(const tr of tracks){const v=tr.value,sz=tr.path==='rotation'?4:3,time=Math.max(0,t%3);let i=Math.min(tr.t.length-1,Math.floor(time*24));while(i>0&&tr.t[i]>time)i--;while(i+1<tr.t.length&&tr.t[i+1]<=time)i++;const j=Math.min(i+1,tr.t.length-1),u=i===j?0:(time-tr.t[i])/(tr.t[j]-tr.t[i]);if(tr.path==='rotation'){tr.node.quaternion.fromArray(v,i*sz).slerp(quat.fromArray(v,j*sz),u)}else{const p=tr.path==='translation'?tr.node.position:tr.node.scale;p.fromArray(v,i*sz).lerp(vec.fromArray(v,j*sz),u)}}}
 function attack(name,time){const frames=motion[name];if(!frames)return;idle(0);const f=Math.min(frames.length-1,Math.max(0,time*(motion.clipFps[name]||motion.fps))),i=Math.floor(f),j=Math.min(i+1,frames.length-1),u=f-i;for(const k of Object.keys(frames[i])){const o=byName.get(k);o.matrixAutoUpdate=false;mat0.fromArray(frames[i][k]);mat1.fromArray(frames[j][k]);for(let h=0;h<16;h++)o.matrix.elements[h]=mat0.elements[h]+(mat1.elements[h]-mat0.elements[h])*u;o.matrixWorldNeedsUpdate=true}}
 const hair=createGrannyHairFlex(THREE,meshes,byName.get('head')),trail=createGrannyPowerTrail(THREE,root,motion.uppercutTrail);
 function pose(p,t){idle(t);if(p.move&&motion[p.move])attack(p.move,p.moveTick/60);else {const speed=Math.min(1,Math.hypot(p.vx||0,p.vz||0));for(const [side,phase] of [['L',0],['R',Math.PI]]){const stride=Math.sin((p.step||0)+phase)*speed;byName.get('thigh.'+side).rotateX(stride*.14);byName.get('shin.'+side).rotateX(Math.max(0,stride)*.18)}if(p.guard){byName.get('forearm.R').rotateX(-.13);byName.get('forearm.L').rotateX(-.2)}if(p.stun)byName.get('chest').rotateX(-Math.min(.22,p.stun*.025))}root.updateMatrixWorld(true);hair.update(t);trail.update(p.move,p.moveTick/60)}
 root.visible=false;scene.add(root);idle(0);return {root,meshes,materials,pose,idle,attack,hair,trail};
}
