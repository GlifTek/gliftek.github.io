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
 }
 return {position,target:aim,fov:fittedFov};
}
// Full Bloom pressure is a fixed-foot, local mesh deformation, not an overall
// character scale. Inflate cheeks and belly while the constriction bands pinch.
function bloomVisual(state,moveTick=0){
 if(state){
  const release=state.stage==='release',p=state.pressure,wrap=release?graftEase((state.heldTicks+3)/24)*(1-graftEase(state.stageTick/34)):graftEase((state.stageTick+3)/24);
  return {wrap,pressure:p,time:state.heldTicks/60,release};
 }
 return {wrap:0,pressure:0,time:moveTick/60,release:false};
}
function inflateIAPForBloom(pose,facing,pressure,wrap,time){
 const rx=facing.z,rz=-facing.x,fx=facing.x,fz=facing.z;
 for(let i=0;i<pose.length;i+=3){
  const y=pose[i+1],x=pose[i]*rx+pose[i+2]*rz,z=pose[i]*fx+pose[i+2]*fz;
  const body=graftEase((y-.13)/.18),head=graftEase((y-.65)/.18),pinch=Math.exp(-(((y-.43)/.055)**2))+.55*Math.exp(-(((y-.60)/.045)**2));
  const balloon=1+body*(.13*wrap+pressure*(.76-.19*head))*(1-.55*Math.min(1,pinch));
  const pulse=1+.025*wrap*body*Math.sin(time*20+y*13);
  const nx=-.028+(x+.028)*balloon*pulse,nz=.135+(z-.135)*balloon*pulse;
  pose[i]=nx*rx+nz*fx;pose[i+2]=nx*rz+nz*fz;
  pose[i+1]=y+.060*pressure*body*Math.sin(Math.PI*Math.min(1,y/1.15));
 }
}
function bloomRootPath(THREE,graft,iap,yaw,index,pressure){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),front=V(Math.sin(yaw),0,Math.cos(yaw)),side=V(front.z,0,-front.x);
 const center=iap.clone().addScaledVector(front,.12);center.y=0;
 const toward=iap.clone().sub(graft);toward.y=0;toward.normalize();
 const lateral=V(toward.z,0,-toward.x),phase=index*Math.PI*2/3;
 const start=graft.clone().addScaledVector(lateral,(index-1)*.34).addScaledVector(toward,.20);start.y=.025;
 const radX=.285+.105*pressure,radZ=.315+.13*pressure;
 const ring=(a,h)=>center.clone().addScaledVector(side,Math.cos(a)*radX).addScaledVector(front,Math.sin(a)*radZ).add(V(0,h,0));
 const first=ring(phase,.22+index*.045),pts=[start,start.clone().lerp(first,.35).add(V(0,.07,0)),start.clone().lerp(first,.72).add(V(0,-.015,0)),first];
 // Each root coils around a different part of the body in a continuous spiral.
 for(let j=1;j<=30;j++){const u=j/30,a=phase+(index===1?-1:1)*u*Math.PI*2*1.37;
  pts.push(ring(a,.22+index*.045+u*(.44+index*.055)));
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
  const f=s?.finish,held=f?.bloomRelease;
  const b=s?.bloom||(held&&f.age<34?{...held,stageTick:f.age,pressure:held.fromPressure*(1-graftEase(f.age/34))}:null),p=s?.players?.iap,g=s?.players?.graft;
  if(!p||!g||f&&!b){group.visible=false;return}
  const prep=g.move==='bloom'&&!b&&g.moveTick>=49&&g.moveTick<67&&Math.hypot(p.x-g.x,p.z-g.z)<=2.2;
  if(!b&&!prep){group.visible=false;return}
  group.visible=true;
  const visual=bloomVisual(b,g.moveTick),pressure=visual.pressure;
  const growth=prep?.20*graftEase((g.moveTick-49)/18):b.stage==='hold'?.20+.80*visual.wrap:visual.wrap;
  for(let r=0;r<roots.length;r++){
   const mesh=roots[r],path=bloomRootPath(THREE,new THREE.Vector3(g.x,0,g.z),new THREE.Vector3(p.x,0,p.z),p.yaw,r,pressure);
   const progress=Math.max(.002,Math.min(1,growth*(1.05-r*.022))),a=mesh.geometry.attributes.position;
   for(let i=0;i<=rings;i++){
    const u=i/rings,t=u*progress,point=path.getPoint(t),tan=path.getTangent(t).normalize();
    const n=new THREE.Vector3(0,1,0).cross(tan);if(n.lengthSq()<1e-6)n.set(1,0,0);n.normalize();
    const bin=tan.clone().cross(n).normalize(),radius=(.049-.025*u)*(.72+.28*visual.wrap)*(1+.10*pressure)*Math.max(.045,Math.min(1,(1-u)*10));
    for(let j=0;j<sides;j++){const theta=j*2*Math.PI/sides,rr=radius*(1+.08*Math.cos(theta*3+i*.3));const v=point.clone().addScaledVector(n,rr*Math.cos(theta)).addScaledVector(bin,rr*Math.sin(theta));a.setXYZ(i*sides+j,v.x,v.y,v.z)}
   }
   a.needsUpdate=true;mesh.geometry.computeVertexNormals();
  }
 }
 return {group,update,hide:()=>group.visible=false};
}
