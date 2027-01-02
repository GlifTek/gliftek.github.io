// GRAFT's character-specific animation; all inputs come from the match clock.
const GRAFT_TAUNT_START=2.10,GRAFT_TAUNT_DURATION=3.60;
const graftEase=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const GRAFT_SPEECH_ENV=[0, 0, 0, 0, 2, 54, 100, 91, 14, 0, 0, 0, 19, 32, 51, 53, 36, 26, 26, 33, 42, 39, 28, 30, 30, 33, 31, 41, 46, 46, 37, 39, 45, 91, 100, 81, 69, 40, 39, 55, 46, 25, 25, 25, 87, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 89, 78, 70, 54, 48, 48, 40, 30, 25, 29, 29, 27, 6, 0, 0, 10, 6, 6, 7, 9, 8, 8, 9, 8, 9, 7, 7, 5, 4, 5, 6, 6, 5, 5, 6, 5, 4, 4, 4, 4, 4, 3, 2, 3, 2, 2, 1, 0, 0, 0, 0, 0];
function sampleGraftTaunt(seconds,audioTime=null){
 const fold=graftEase(seconds/.46),bow=graftEase((seconds-.46)/.78);
 const close=graftEase((seconds-1.04)/.91),t=audioTime??seconds-GRAFT_TAUNT_START;
 const playing=t>=0&&t<GRAFT_TAUNT_DURATION;
 const i=Math.max(0,Math.min(GRAFT_SPEECH_ENV.length-1,t*30)),j=Math.floor(i),u=i-j;
 const level=playing?(GRAFT_SPEECH_ENV[j]*(1-u)+(GRAFT_SPEECH_ENV[Math.min(j+1,GRAFT_SPEECH_ENV.length-1)]||0)*u)/100:0;
 // Visemes: closed V, IH, K/T, rounded OR, EE, IH/Z, OW and sustained Z.
 const frames=[[0,0,0,0],[.13,.17,0,.25],[.25,.50,0,.42],[.38,.10,0,.22],[.50,.25,.63,0],[.76,.13,.28,.30],[.96,.35,0,.65],[1.10,.08,0,.30],[1.29,.26,0,.42],[1.48,.09,0,.30],[1.62,.8,.88,0],[1.95,.55,.8,0],[2.15,.24,.25,.38],[2.35,.08,.0,.45],[2.75,.065,0,.28],[3.30,0,0,0]];
 let k=0;while(k<frames.length-2&&t>frames[k+1][0])k++;
 const a=frames[k],b=frames[k+1],v=graftEase((t-a[0])/(b[0]-a[0]));
 const lerp=(x,y)=>x+(y-x)*v;
 const voiced=playing?Math.min(1,.10+1.14*level):0;
 return {fold,bow,close,jaw:Math.min(1,lerp(a[1],b[1])*voiced),round:playing?lerp(a[2],b[2])*.85:0,spread:playing?lerp(a[3],b[3])*.9:0,blink:graftEase((seconds-5.85)/.08)*(1-graftEase((seconds-5.96)/.16))};
}
// The Scion itself (not the rootstock's head or lower stalk) is the
// composition subject. Sample the real skinned sculpture, including both
// branch tips, while keeping the per-frame work inexpensive on phones.
function graftScionFramingPoints(THREE,mesh){
 const attr=mesh.geometry.attributes.position;
 let cache=mesh.userData.scionCameraSamples;
 if(!cache){
  const ids=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],lo=[],hi=[];
  for(let i=0;i<attr.count;i++){
   const xyz=[attr.getX(i),attr.getY(i),attr.getZ(i)];
   if(xyz[1]<1.995)continue;
   if(i%24===0)ids.add(i);
   for(let j=0;j<3;j++){if(xyz[j]<min[j]){min[j]=xyz[j];lo[j]=i}if(xyz[j]>max[j]){max[j]=xyz[j];hi[j]=i}}
  }
  [...lo,...hi].forEach(i=>ids.add(i));
  const indices=[...ids];cache=mesh.userData.scionCameraSamples={indices,points:indices.map(()=>new THREE.Vector3())};
 }
 mesh.updateMatrixWorld(true);
 cache.indices.forEach((index,i)=>mesh.getVertexPosition(index,cache.points[i]).applyMatrix4(mesh.matrixWorld));
 return cache.points;
}
function sampleGraftScionShot(THREE,frame,head,forward,aspect,seconds,bounds=[]){
 const k=sampleGraftTaunt(seconds).close,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const dir=forward.clone().normalize(),base=frame.position.clone().sub(frame.target).normalize();
 // Face the real head, with a slow, small orbit rather than looking at the
 // rootstock's previous portrait target.
 const az=Math.atan2(base.x,base.z),frontAz=Math.atan2(dir.x,dir.z);
 const offset=Math.atan2(Math.sin(az-frontAz),Math.cos(az-frontAz));
 const angle=frontAz+Math.max(-.19,Math.min(.19,offset))+.085*Math.sin((seconds-2)*.42);
 const outward=V(Math.sin(angle),.045,Math.cos(angle)).normalize();
 const right=V(0,1,0).cross(outward).normalize(),up=outward.clone().cross(right).normalize();
 const ar=Math.max(.30,aspect),fov=aspect<.85?44:40;
 let target=head.clone().add(V(0,.015,0));
 let radius=aspect<.85?.76:.71;
 if(bounds.length){
  // Center the full face and branching crown in camera-aligned coordinates.
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],d=V();
  for(const p of bounds){d.copy(p).sub(head);const a=[d.dot(right),d.dot(up),d.dot(outward)];
   for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a[j]);hi[j]=Math.max(hi[j],a[j])}}
  target=head.clone().addScaledVector(right,(lo[0]+hi[0])*.5).addScaledVector(up,(lo[1]+hi[1])*.5).addScaledVector(outward,(lo[2]+hi[2])*.5);
  // Bias very slightly toward the eyes and mouth without clipping the tips.
  target.lerp(head,.12);
  const tan=Math.tan(fov*Math.PI/360);radius=.48;
  for(const p of bounds){d.copy(p).sub(target);radius=Math.max(radius,d.dot(outward)+Math.max(Math.abs(d.dot(right))/(tan*ar*.82),Math.abs(d.dot(up))/(tan*.80)))}
  radius+=.025;
 }
 const pos=target.clone().addScaledVector(outward,radius);
 const wideTarget=frame.target.clone().add(V(0,-.22,0)),wideFov=frame.fov+10;
 const position=frame.position.clone().lerp(pos,k),aim=wideTarget.lerp(target,k);
 let fittedFov=wideFov+(fov-wideFov)*k;
 // The transition itself must also keep the moving head inside the frame.
 if(bounds.length){
  const axis=aim.clone().sub(position).normalize(),r=axis.clone().cross(V(0,1,0)).normalize(),u=r.clone().cross(axis),d=V();
  let tan=0;
  for(const p of bounds){d.copy(p).sub(position);const z=Math.max(.08,d.dot(axis));tan=Math.max(tan,Math.abs(d.dot(r))/(z*ar*.87),Math.abs(d.dot(u))/(z*.84))}
  fittedFov=Math.max(fittedFov,360/Math.PI*Math.atan(tan)+1);
  // Leave a dedicated upper strip for the victory lettering. Tilt the
  // lens just enough to move the real animated crown below that strip,
  // then refit the lower and side edges without shrinking the face more
  // than necessary. The strip gets smaller with IAP's 1.84s stamp timing.
  const shrink=graftEase((seconds-1.84)/.25),upper=.53+.16*shrink,lower=.87;
  const distance=aim.distanceTo(position),initialTan=Math.tan(fittedFov*Math.PI/360);
  let highest=-Infinity;
  for(const p of bounds){d.copy(p).sub(position);highest=Math.max(highest,Math.atan2(d.dot(u),Math.max(.08,d.dot(axis))))}
  const pitch=Math.max(0,highest-Math.atan(initialTan*upper));
  if(pitch>0){
   const newAxis=axis.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(u,Math.sin(pitch)).normalize(),newRight=newAxis.clone().cross(V(0,1,0)).normalize(),newUp=newRight.clone().cross(newAxis);
   aim.copy(position).addScaledVector(newAxis,distance);
   let fit=initialTan;
   for(const p of bounds){d.copy(p).sub(position);const z=Math.max(.08,d.dot(newAxis)),y=d.dot(newUp);
    fit=Math.max(fit,Math.abs(d.dot(newRight))/(z*ar*.87),y>=0?y/(z*upper):-y/(z*lower));
   }
   fittedFov=360/Math.PI*Math.atan(fit);
  }
 }
 return {position,target:aim,fov:fittedFov};
}
// Full Bloom: the torso is compressed while only the skull swells.
const BLOOM_POP_TICK=20,BLOOM_POP_END=55;
// The pressure used for animation keeps rising for the entire held power,
// not just the first three seconds. The damage and held timer remain server-owned.
function bloomVisual(state,moveTick=0){
 if(state){
  const release=state.stage==='release',unwind=release?1-graftEase(state.stageTick/34):1;
  const pressure=.36*state.pressure+.64*graftEase(state.heldTicks/798)*unwind;
  const wrap=release?graftEase((state.heldTicks+3)/24)*unwind:graftEase((state.stageTick+3)/24);
  return {wrap,pressure,time:state.heldTicks/60,release,headScale:1+2.0*pressure};
 }
 return {wrap:0,pressure:0,time:moveTick/60,release:false,headScale:1};
}
// A welded-vertex mask from the real original head, eyes, teeth and antenna.
// Unlike a height-only mask, this excludes the raised fists and arm surfaces.
function createBloomHeadMask(rest,geo,facing){
 const n=rest.length/3,material=new Uint8Array(n),weight=new Float32Array(n),idx=geo.geometry.index.array;
 for(const g of geo.geometry.groups)for(let i=g.start;i<g.start+g.count;i++)material[geo.map[idx[i]]]=g.materialIndex;
 for(let i=0;i<n;i++){
  const m=material[i],k=i*3,y=rest[k+1],z=rest[k]*facing.x+rest[k+2]*facing.z;
  weight[i]=m>=1&&m<=8?1:m===0?graftEase((y-.645)/.09)*(1-graftEase((z-.345)/.072)):0;
 }
 return weight;
}
function inflateIAPForBloom(pose,facing,pressure,wrap,time,headMask=null,headScale=1+2*pressure){
 const rx=facing.z,rz=-facing.x,fx=facing.x,fz=facing.z;
 const stretch=Math.max(.12,headScale),compress=Math.max(.52,1-.055*wrap-.35*pressure);
 for(let i=0;i<pose.length;i+=3){
  const y=pose[i+1],x=pose[i]*rx+pose[i+2]*rz,z=pose[i]*fx+pose[i+2]*fz;
  const head=headMask?headMask[i/3]:graftEase((y-.645)/.09)*(1-graftEase((z-.345)/.072));
  const body=graftEase((y-.13)/.12)*(1-graftEase((y-.60)/.12))*(1-head);
  // Pinch the torso inward with the shrinking coil. Feet and head/face
  // points have separate masks; no overall character scale is applied.
  const b=1+(compress-1)*body;
  const nx=-.028+(x+.028)*b, nz=.12+(z-.12)*b;
  const hs=1+(stretch-1)*head;
  const hx=-.007+(nx+.007)*hs,hz=.155+(nz-.155)*hs;
  pose[i]=hx*rx+hz*fx;pose[i+2]=hx*rz+hz*fz;
  pose[i+1]=.69+(y-.69)*hs;
 }
}
// Existing authoritative finish.bloomRelease captures lethal held squeezes.
// An unblocked initial Bloom hit that takes the last health also gets the
// special finish, inferred from the existing authoritative hit event.
function bloomFinisher(s){
 const f=s?.finish;
 if(!f?.defeated.iap||s.winner!=='graft')return null;
 if(f.bloomRelease)return f.bloomRelease;
 const hit=[...(s.events||[])].reverse().find(e=>e.type==='hit'&&e.defender==='iap');
 return hit?.move==='bloom'&&!hit.blocked?{stage:'hold',stageTick:0,heldTicks:0,pressure:0,fromPressure:0}:null;
}
function bloomKnockoutVisual(s){
 const held=bloomFinisher(s);if(!held)return null;
 const age=s.finish.age,t=age-BLOOM_POP_TICK,opening=bloomVisual({...held,stage:'hold',stageTick:held.heldTicks,pressure:held.fromPressure??held.pressure});
 const charge=graftEase(age/BLOOM_POP_TICK),peak=1.14,pre=opening.pressure+(peak-opening.pressure)*charge;
 const burst=graftEase(t/5),after=graftEase((t-5)/15),fall=graftEase((t-10)/48);
 const pressure=t<0?pre:peak*(1-graftEase(t/16)),wrap=t<0?Math.max(opening.wrap,graftEase(age/14)):1-graftEase(t/24);
 // A rubbery instantaneous collapse, slight rebound, then a visibly
 // deflated head stays with the character as he slumps and lies down.
 const headScale=t<0?1+2*pre:(1+2*peak)*(1-burst)+.15*burst+.42*after;
 const pitch=-Math.PI*.5*fall,travel=.48*fall;
 return {held,age,t,pressure,wrap,headScale,fall,pitch,travel,popped:t>=0,flash:Math.max(0,1-Math.abs(t)/5)*.65,time:held.heldTicks/60};
}
function bloomRootPath(THREE,graft,iap,yaw,index,pressure,wrap=1){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),front=V(Math.sin(yaw),0,Math.cos(yaw)),side=V(front.z,0,-front.x);
 const center=iap.clone().addScaledVector(front,.12).addScaledVector(side,-.028);center.y=0;
 const toward=iap.clone().sub(graft);toward.y=0;toward.normalize();
 const lateral=V(toward.z,0,-toward.x),phase=index*Math.PI*2/3;
 const start=graft.clone().addScaledVector(lateral,(index-1)*.34).addScaledVector(toward,.20);start.y=.025;
 const p=Math.min(1.14,Math.max(0,pressure)),scale=Math.max(.58,1-.36*p);
 const radX=.285*scale,radZ=.315*scale;
 const ring=(a,h)=>center.clone().addScaledVector(side,Math.cos(a)*radX).addScaledVector(front,Math.sin(a)*radZ).add(V(0,h,0));
 const first=ring(phase,.22+index*.04),pts=[start,start.clone().lerp(first,.35).add(V(0,.07,0)),start.clone().lerp(first,.72).add(V(0,-.015,0)),first];
 // Three progressively tighter spirals, terminating below the inflated head.
 for(let j=1;j<=30;j++){const u=j/30,a=phase+(index===1?-1:1)*u*Math.PI*2*(1.37+.19*p);
  pts.push(ring(a,.22+index*.04+u*(.37+index*.012)));
 }
 return new THREE.CatmullRomCurve3(pts,false,'centripetal');
}
function createBloomTentacles(THREE,scene){
 const group=new THREE.Group();group.name='Full Bloom – constricting roots';group.visible=false;scene.add(group);
 const rings=72,sides=9,roots=[];
 for(let r=0;r<3;r++){
  const geom=new THREE.BufferGeometry(),pos=new Float32Array((rings+1)*sides*3),colors=new Float32Array(pos.length),indices=[];
  const color=new THREE.Color(r===1?0x81502e:0x69452b);
  for(let i=0;i<=rings;i++)for(let j=0;j<sides;j++){
   const k=(i*sides+j)*3,shade=.76+.30*Math.cos(j*2*Math.PI/sides+i*.22)+.08*Math.sin(i*.9+j*3);
   colors[k]=color.r*shade;colors[k+1]=color.g*shade;colors[k+2]=color.b*shade;
   if(i<rings){const a=i*sides+j,b=i*sides+(j+1)%sides;indices.push(a,b,a+sides,b,b+sides,a+sides)}
  }
  geom.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));geom.setAttribute('color',new THREE.BufferAttribute(colors,3));geom.setIndex(indices);
  const mesh=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,side:THREE.DoubleSide}));mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;group.add(mesh);roots.push(mesh);
 }
 function update(s){
  const f=s?.finish,ko=bloomKnockoutVisual(s);
  const b=s?.bloom||(ko&&ko.wrap>.002?ko.held:null),p=s?.players?.iap,g=s?.players?.graft;
  if(!p||!g||f&&!b){group.visible=false;return}
  const prep=!f&&g.move==='bloom'&&!b&&g.moveTick>=49&&g.moveTick<67&&Math.hypot(p.x-g.x,p.z-g.z)<=2.2;
  if(!b&&!prep){group.visible=false;return}
  group.visible=true;
  const visual=ko||bloomVisual(b,g.moveTick),pressure=visual.pressure;
  const growth=ko?visual.wrap:prep?.20*graftEase((g.moveTick-49)/18):b.stage==='hold'?.20+.80*visual.wrap:visual.wrap;
  for(let r=0;r<roots.length;r++){
   const mesh=roots[r],path=bloomRootPath(THREE,new THREE.Vector3(g.x,0,g.z),new THREE.Vector3(p.x,0,p.z),p.yaw,r,pressure,visual.wrap);
   const progress=Math.max(.002,Math.min(1,growth*(1.05-r*.022))),a=mesh.geometry.attributes.position;
   for(let i=0;i<=rings;i++){
    const u=i/rings,t=u*progress,point=path.getPoint(t),tan=path.getTangent(t).normalize();
    const n=new THREE.Vector3(0,1,0).cross(tan);if(n.lengthSq()<1e-6)n.set(1,0,0);n.normalize();
    const bin=tan.clone().cross(n).normalize(),radius=(.049-.025*u)*(.72+.28*visual.wrap)*(1+.26*pressure)*Math.max(.045,Math.min(1,(1-u)*10));
    for(let j=0;j<sides;j++){const theta=j*2*Math.PI/sides,rr=radius*(1+.08*Math.cos(theta*3+i*.3));const v=point.clone().addScaledVector(n,rr*Math.cos(theta)).addScaledVector(bin,rr*Math.sin(theta));a.setXYZ(i*sides+j,v.x,v.y,v.z)}
   }
   a.needsUpdate=true;mesh.geometry.computeVertexNormals();
  }
 }
 return {group,update,hide:()=>group.visible=false};
}

// A stylized, bloodless balloon burst: white smoke puffs, yellow/white
// radial pop streaks and a rapidly expanding shock ring, centered on
// the head's inflated position rather than the character's feet.
function createBloomPopFX(THREE,scene){
 const group=new THREE.Group();group.name='Full Bloom balloon POP';group.visible=false;scene.add(group);
 const puffs=[],rays=[],puffGeo=new THREE.SphereGeometry(1,9,6),rayGeo=new THREE.ConeGeometry(.07,1,5);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.80,1,40),new THREE.MeshBasicMaterial({color:0xfff2bd,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));group.add(ring);
 for(let i=0;i<16;i++){
  const y=1-2*(i+.5)/16,a=i*2.399963,r=Math.sqrt(1-y*y),dir=new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
  const puff=new THREE.Mesh(puffGeo,new THREE.MeshBasicMaterial({color:i%3===0?0xffefd0:0xfffdf0,transparent:true,depthWrite:false,toneMapped:false}));group.add(puff);puffs.push({mesh:puff,dir});
  const ray=new THREE.Mesh(rayGeo,new THREE.MeshBasicMaterial({color:i%2===0?0xffd347:0xffffff,transparent:true,depthWrite:false,toneMapped:false}));ray.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);group.add(ray);rays.push({mesh:ray,dir});
 }
 function hide(){group.visible=false}
 function update(ko,center,camera){
  if(!ko||ko.t<0||ko.t>BLOOM_POP_END-BLOOM_POP_TICK||!center){hide();return}
  const t=ko.t/60,u=ko.t/(BLOOM_POP_END-BLOOM_POP_TICK),a=graftEase(t/.14);
  group.visible=true;group.position.copy(center);ring.quaternion.copy(camera.quaternion);
  ring.scale.setScalar(.24+1.10*graftEase(t/.35));ring.material.opacity=.95*(1-graftEase(t/.25));
  puffs.forEach(({mesh,dir},i)=>{
   mesh.position.copy(dir).multiplyScalar(.16+.84*graftEase(t/.42));mesh.position.y+=.19*u;
   mesh.scale.setScalar((.19+.13*a)*(.9+.13*Math.sin(i*2.7))*(1-.5*u));
   mesh.material.opacity=.96*(1-graftEase((u-.23)/.77));
  });
  rays.forEach(({mesh,dir},i)=>{
   mesh.position.copy(dir).multiplyScalar(.28+.92*graftEase(t/.24));
   mesh.scale.set(.72,.21+.42*a,.72);mesh.material.opacity=.99*(1-graftEase(t/.23));
  });
 }
 return {group,update,hide};
}
