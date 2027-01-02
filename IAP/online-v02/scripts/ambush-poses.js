// Climb choreography in 60 Hz ticks. The engine still owns the original
// run/climb/anticipation/bite timings; only this visual climb is changed.
// Each entry is [reachStart, plantTick, GRAFT mesh part, welded skin vertex].
// Grip vertices were fitted to the posed original GRAFT mesh, not a ladder prop.
// Right hand, left hand, right foot, left foot respectively.
const IAP_CLIMB_TRACKS=[
 [[0,10,0,2917],[22,32,2,1556],[44,54,2,5577],[66,76,1,11017],[83,94,1,10974]],
 [[5,16,0,1033],[33,43,2,37],[55,65,1,5931],[77,87,1,8783]],
 [[8,19,0,658],[30,41,0,2911],[52,63,1,3531],[74,85,0,13021]],
 [[19,30,0,859],[41,52,0,991],[63,74,1,1329],[85,94,2,1986]]
];
const IAP_CLIMB_BEATS=[
 [0,0,-.96],[10,.025,-.71],[18,.13,-.60],[29,.28,-.62],
 [40,.41,-.61],[51,.55,-.56],[62,.69,-.49],[73,.81,-.39],
 [84,.91,-.30],[94,.98,-.22],[102,1,null]
];
function iapClimbEase(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
function sampleIAPClimb(stageTick){
 const tick=Math.max(0,Math.min(102,stageTick));
 let i=0;while(i<IAP_CLIMB_BEATS.length-2&&tick>IAP_CLIMB_BEATS[i+1][0])i++;
 const a=IAP_CLIMB_BEATS[i],b=IAP_CLIMB_BEATS[i+1],u=iapClimbEase((tick-a[0])/(b[0]-a[0]));
 const settle=iapClimbEase((tick-94)/8);
 const tracks=IAP_CLIMB_TRACKS.map(track=>{
  let prev=null;
  for(const grip of track){
   if(tick<grip[0])return {from:prev,to:prev,u:1,arc:0,planted:!!prev};
   if(tick<grip[1]){
    const phase=(tick-grip[0])/(grip[1]-grip[0]);
    return {from:prev,to:grip,u:iapClimbEase(phase),arc:Math.sin(Math.PI*phase)**2,planted:false};
   }
   prev=grip;
  }
  return {from:prev,to:prev,u:1,arc:0,planted:!!prev};
 });
 return {tick,rise:a[1]+(b[1]-a[1])*u,depthA:a[2],depthB:b[2],depthMix:u,blend:iapClimbEase(tick/86),settle,tracks};
}
// IAP Scion Ambush — original geometry, length-preserving climb, chomp and knockout choreography.
// All coordinates are in the original cached pose's anatomical frame:
// x = side, y = up, z = forward. Existing attacks retain their baked meshes.
// Separate aiming at the stem from rolling the skull. The camera arrives
// before this deliberate 90-degree roll begins; all damage timings stay intact.
function sampleIAPAmbushLook(a,m){
 if(a.stage==='anticipate'){
  const aim=iapClimbEase(a.stageTick/12);
  const turn=iapClimbEase((a.stageTick-12)/23);
  const jaw=iapClimbEase((a.stageTick-33)/12);
  return {...m,aimAmount:aim,turn,jaw};
 }
 return {...m,aimAmount:m.turn||0};
}
function createIAPAmbushRig(THREE, idle, beam, geo, facing, blinkPose=null){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const right=V(facing.z,0,-facing.x), fwd=facing.clone(), up=V(0,1,0);
 const cap=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const ease=v=>{v=cap(v);return v*v*(3-2*v)};
 const mix=(a,b,t)=>a+(b-a)*t;
 const rest=new Float32Array(idle.length), roast=new Float32Array(beam.length);
 for(let i=0;i<idle.length;i+=3){
  rest[i]=idle[i]*right.x+idle[i+2]*right.z;rest[i+1]=idle[i+1];rest[i+2]=idle[i]*fwd.x+idle[i+2]*fwd.z;
  roast[i]=beam[i]*right.x+beam[i+2]*right.z;roast[i+1]=beam[i+1];roast[i+2]=beam[i]*fwd.x+beam[i+2]*fwd.z;
 }
 const n=rest.length/3,mat=new Uint8Array(n),indices=geo.geometry.index.array;
 for(const group of geo.geometry.groups)for(let i=group.start;i<group.start+group.count;i++)mat[geo.map[indices[i]]]=group.materialIndex;
 const get=(a,i)=>V(a[i*3],a[i*3+1],a[i*3+2]);
 // Calibrated against the actual 35,015 welded sample positions in the user's mesh.
 const chains=[
  {id:2,j:[V(.105,.60,.185),V(.102,.588,.377),V(-.006,.672,.441)],arm:true,front:true,pole:V(.26,.48,.26)},
  {id:5,j:[V(-.145,.596,.025),V(-.202,.522,-.098),V(-.265,.563,-.062)],arm:true,front:false,pole:V(-.38,.46,-.08)},
  {id:8,j:[V(.027,.267,.226),V(.029,.135,.359),V(-.038,.053,.424)],front:true,pole:V(.20,.12,.42)},
  {id:11,j:[V(-.082,.268,.022),V(-.10,.138,-.060),V(-.093,.05,-.107)],front:false,pole:V(-.22,.13,.09)}
 ];
 const segDist=(p,a,b)=>{const v=b.clone().sub(a),u=cap(p.clone().sub(a).dot(v)/Math.max(1e-7,v.lengthSq()));return p.distanceTo(a.clone().addScaledVector(v,u))};
 const skinStride=6,weights=new Float32Array(n*skinStride), bones=new Uint8Array(n*skinStride), rawWeights=new Float32Array(n*14);
 function chainWeights(out,c,p,w,forcedHand=false){
  if(w<.00001)return;
  const [a,b,d]=c.j;
  if(forcedHand){out.push([c.id+2,w]);return}
  const du=segDist(p,a,b),dl=segDist(p,b,d),lo=ease((du-dl+.038)/.076);
  const tip=c.arm?ease((p.distanceTo(b)-b.distanceTo(d)*.70)/.055)*ease((.105-p.distanceTo(d))/.070):1-ease((p.y-.045)/.075);
  out.push([c.id,w*(1-tip)*(1-lo)],[c.id+1,w*(1-tip)*lo],[c.id+2,w*tip]);
 }
 for(let i=0;i<n;i++){
  const p=get(rest,i),m=mat[i],{x,y,z}=p,vals=[];
  if(m===9||m===10)chainWeights(vals,chains[m===10?0:1],p,1,true);
  else if(m>=1&&m<=8)vals.push([1,1]);
  else{
   // Smooth masks keep the belly, head, and hand seams continuous.
   let fa=ease((z-.245)/.10)*ease((y-.47)/.09)*(1-ease((y-.70)/.105))*ease((.145-Math.min(segDist(p,chains[0].j[0],chains[0].j[1]),segDist(p,chains[0].j[1],chains[0].j[2])))/.115+.35);
   let ra=ease((-x-.132)/.081)*ease((y-.47)/.075)*(1-ease((y-.61)/.115))*(1-ease((z-.06)/.13));
   fa=cap(fa);ra=cap(ra)*(1-fa);
   let remaining=1-fa-ra;
   const head=remaining*ease((y-.600)/.115)*(1-ease((z-.35)/.085));
   remaining-=head;
   const legs=remaining*(1-ease((y-.175)/.115)),front=ease((z-.105)/.12);
   vals.push([0,remaining-legs],[1,head]);
   chainWeights(vals,chains[0],p,fa);chainWeights(vals,chains[1],p,ra);
   chainWeights(vals,chains[2],p,legs*front);chainWeights(vals,chains[3],p,legs*(1-front));
  }
  const sum=vals.reduce((x,v)=>x+v[1],0)||1;
  for(const [bone,w] of vals)rawWeights[i*14+bone]+=w/sum;
 }
 // Diffuse the initial geometric masks over welded mesh edges so transitions
 // between the hand, arm, body and head are continuous instead of hard seams.
 const neighbours=Array.from({length:n},()=>[]);
 const link=(a,b)=>{if(a!==b&&!neighbours[a].includes(b))neighbours[a].push(b)};
 for(let i=0;i<indices.length;i+=3){const a=geo.map[indices[i]],b=geo.map[indices[i+1]],c=geo.map[indices[i+2]];link(a,b);link(b,a);link(b,c);link(c,b);link(c,a);link(a,c)}
 let w0=rawWeights,w1=new Float32Array(rawWeights.length);
 for(let it=0;it<10;it++){
  for(let i=0;i<n;i++){
   const list=neighbours[i],off=i*14,k=.68/Math.max(1,list.length);
   for(let b=0;b<14;b++){let v=w0[off+b]*.32;for(const j of list)v+=w0[j*14+b]*k;w1[off+b]=list.length?v:w0[off+b]}
  }
  const tmp=w0;w0=w1;w1=tmp;
 }
 for(let i=0;i<n;i++){
  const vals=[];for(let b=0;b<14;b++)vals.push([b,w0[i*14+b]]);
  vals.sort((a,b)=>b[1]-a[1]);const top=vals.slice(0,skinStride),sum=top.reduce((x,v)=>x+v[1],0)||1;
  for(let j=0;j<skinStride;j++){bones[i*skinStride+j]=top[j][0];weights[i*skinStride+j]=top[j][1]/sum}
 }
 // Retarget the actual previously authored open-mouth expression. Fit the
 // rigid eye/forehead frame before extracting jaw/lip/teeth displacement.
 const left=[],rightEye=[],fore=[];
 for(let i=0;i<n;i++){
  const x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2];
  if(mat[i]>=5&&mat[i]<=8)(x<0?left:rightEye).push(i);
  if(mat[i]===0&&Math.abs(x)<.11&&y>.904&&y<.951&&z>.07&&z<.29)fore.push(i);
 }
 const avg=(a,arr)=>{const p=V();for(const i of arr)p.add(get(a,i));return p.multiplyScalar(1/Math.max(1,arr.length))};
 const basis=a=>{
  const l=avg(a,left),r=avg(a,rightEye),c=l.clone().lerp(r,.5),X=r.clone().sub(l).normalize();
  const Y=avg(a,fore).sub(c).addScaledVector(X,-avg(a,fore).sub(c).dot(X)).normalize(),Z=X.clone().cross(Y).normalize();
  return {c,X,Y,Z};
 };
 const a=basis(rest),b=basis(roast),jaw=new Float32Array(rest.length),alignedFace=new Float32Array(rest.length);
 if(left.length&&rightEye.length&&fore.length){
  for(let i=0;i<n;i++){
   const p=get(rest,i),q=get(roast,i).sub(b.c);
   const aligned=a.c.clone().addScaledVector(a.X,q.dot(b.X)).addScaledVector(a.Y,q.dot(b.Y)).addScaledVector(a.Z,q.dot(b.Z));
   let w=mat[i]>=1&&mat[i]<=4?1:mat[i]===0?ease((.877-p.y)/.155)*ease((p.z-.08)/.10)*ease((p.y-.595)/.073)*(1-ease((p.z-.345)/.06)):0;
   aligned.toArray(alignedFace,i*3);
   const delta=aligned.sub(p);if(delta.length()>.24)delta.setLength(.24);delta.multiplyScalar(w);
   jaw[i*3]=delta.x;jaw[i*3+1]=delta.y;jaw[i*3+2]=delta.z;
  }
 }
 // The original idle animation contains a true eyelid closure at frame 46.
 // Extract that expression in the rigid eye frame, leaving the neck and head
 // pose untouched so it can play while the winner looks at the orbiting lens.
 const blinkDelta=new Float32Array(rest.length),blinkMask=new Float32Array(n);
 if(blinkPose){
  const blinkCanonical=new Float32Array(rest.length);
  for(let i=0;i<rest.length;i+=3){blinkCanonical[i]=blinkPose[i]*right.x+blinkPose[i+2]*right.z;blinkCanonical[i+1]=blinkPose[i+1];blinkCanonical[i+2]=blinkPose[i]*fwd.x+blinkPose[i+2]*fwd.z;}
  const hi=[],lo=[];
  for(let i=0;i<n;i++)if(mat[i]===5){if(rest[i*3+1]>.872)hi.push(i);if(rest[i*3+1]<.855)lo.push(i);}
  const eyeBasis=arr=>{
   const l=avg(arr,left),r=avg(arr,rightEye),c=l.clone().lerp(r,.5),X=r.clone().sub(l).normalize();
   const Y=avg(arr,hi).sub(avg(arr,lo));Y.addScaledVector(X,-Y.dot(X)).normalize();
   return {l,r,c,X,Y,Z:X.clone().cross(Y).normalize()};
  };
  const A=eyeBasis(rest),B=eyeBasis(blinkCanonical);
  for(let i=0;i<n;i++){
   const p=get(rest,i),m=mat[i];
   if(m!==0&&(m<5||m>8))continue;
   const d=Math.min(p.distanceTo(A.l),p.distanceTo(A.r));
   const mask=(1-ease((d-.047)/.096))*ease((p.y-.798)/.033);
   if(!mask)continue;
   const q=get(blinkCanonical,i).sub(B.c);
   const aligned=A.c.clone().addScaledVector(A.X,q.dot(B.X)).addScaledVector(A.Y,q.dot(B.Y)).addScaledVector(A.Z,q.dot(B.Z));
   const delta=aligned.sub(p).multiplyScalar(mask);if(delta.length()>.085)delta.setLength(.085);
   delta.toArray(blinkDelta,i*3);blinkMask[i]=mask;
  }
 }
 // An enlarged, flared trapezoid for the ambush alone. Apply the same
 // continuous warp to the lips, oral cavity, teeth and tongue, and taper it
 // into the cheeks. The eyes, forehead, neck and all other moves stay intact.
 const jawTrapezoid=new Float32Array(rest.length),faceSeal=new Float32Array(n),lipIds=[];
 for(let i=0;i<n;i++)if(mat[i]===1)lipIds.push(i);
 for(let i=0;i<n;i++){
  const o=i*3,p=get(rest,i),m=mat[i],open=p.clone().add(get(jaw,i)),mouthPart=m>=1&&m<=4;
  if(!mouthPart&&(m!==0||p.y<.54||p.y>.88||p.z<.055))continue;
  // The skin immediately surrounding the original lip shares the same
  // displacement as the lip itself. Blend gradually farther into the cheek.
  let seal=1;
  if(!mouthPart){
   let d2=Infinity;for(const j of lipIds){const k=j*3,dx=rest[k]-p.x,dy=rest[k+1]-p.y,dz=rest[k+2]-p.z;d2=Math.min(d2,dx*dx+dy*dy+dz*dz)}
   seal=(1-ease((Math.sqrt(d2)-.012)/.135))*(1-ease((p.y-.825)/.046));
  }
  if(!seal)continue;
  const full=mouthPart?open:get(alignedFace,i);
  const down=cap((.858-full.y)/.210),flare=1.16+.28*down;
  const target=V(-.004+(full.x+.004)*flare,.858+(full.y-.858)*(full.y<.858?1.60:1.12),full.z+.064*down*down);
  const d=target.sub(open).multiplyScalar(seal);
  jawTrapezoid[o]=d.x;jawTrapezoid[o+1]=d.y;jawTrapezoid[o+2]=d.z;faceSeal[i]=seal;
 }
 // Smooth cheek displacement over the actual welded triangles, pinning all
 // oral geometry. This avoids a visible seam at the enlarged lip outline.
 let faceA=jawTrapezoid,faceB=new Float32Array(rest.length);
 for(let k=0;k<4;k++){
  for(let i=0;i<n;i++){
   const o=i*3,ns=neighbours[i],fraction=mat[i]===0&&faceSeal[i]>0?.45*(1-.45*faceSeal[i]):0;
   for(let j=0;j<3;j++){
    let sum=0;for(const v of ns)sum+=faceA[v*3+j];
    faceB[o+j]=ns.length?mix(faceA[o+j],sum/ns.length,fraction):faceA[o+j];
   }
  }
  [faceA,faceB]=[faceB,faceA];
 }
 jawTrapezoid.set(faceA);
 // The exaggerated jaw opens below the normal chin. Retract the small
 // front throat surface behind the inside of the mouth, so it cannot poke
 // through the tongue/teeth. This is a local facial clearance morph, not
 // a neck scale or a translation of the head.
 for(let i=0;i<n;i++)if(mat[i]===0){
  const o=i*3,x=rest[o],y=rest[o+1],z=rest[o+2];
  const w=ease((y-.535)/.085)*(1-ease((y-.705)/.045))*ease((z-.10)/.09)*(1-ease((z-.295)/.09))*(1-ease((Math.abs(x)-.10)/.075));
  jawTrapezoid[o+1]-=.095*w;jawTrapezoid[o+2]-=.175*w;
 }

 // A big sideways turn needs the skull to remain rigid. The lower neck
 // has its own soft transition; arms, torso and the antenna are not pulled
 // by separate face weights.
 const headTurnMask=new Float32Array(n);
 for(let i=0;i<n;i++){
  const m=mat[i],o=i*3,y=rest[o+1],z=rest[o+2];
  if(m>=1&&m<=8){headTurnMask[i]=1;continue;}
  if(m!==0)continue;
  headTurnMask[i]=ease((y-.665)/.061)*(1-ease((z-.345)/.056));
 }
 const transforms=Array.from({length:14},()=>new THREE.Matrix4());
 const torsoPivot=V(-.025,.36,.13),headPivot=V(-.007,.82,.155),biteNeckPivot=V(-.007,.752,.145),mouth=V(.001,.794,.302);
 const unit=V(1,1,1);
 function pivotMatrix(p,q,shift=V()){
  return new THREE.Matrix4().compose(p.clone().add(shift).sub(p.clone().applyQuaternion(q)),q,unit);
 }
 function limbTransform(a,b,newA,newB){
  const q=new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(),newB.clone().sub(newA).normalize());
  return new THREE.Matrix4().compose(newA.clone().sub(a.clone().applyQuaternion(q)),q,unit);
 }
 function chainPose(c,target,pole,footPitch=0){
  const [a,b,d]=c.j,aa=a.clone().applyMatrix4(transforms[0]),u=b.distanceTo(a),l=d.distanceTo(b);
  const delta=target.clone().sub(aa);let len=cap(delta.length(),Math.abs(u-l)+.001,u+l-.001);
  const axis=delta.lengthSq()>.000001?delta.normalize():V(0,-1,0);
  let poleDir=pole.clone().sub(aa);poleDir.addScaledVector(axis,-poleDir.dot(axis));if(poleDir.lengthSq()<1e-6)poleDir=V(1,0,0).addScaledVector(axis,-axis.x);poleDir.normalize();
  const along=(u*u-l*l+len*len)/(2*len);
  const bb=aa.clone().addScaledVector(axis,along).addScaledVector(poleDir,Math.sqrt(Math.max(0,u*u-along*along)));
  const dd=aa.clone().addScaledVector(axis,len);
  transforms[c.id].copy(limbTransform(a,b,aa,bb));transforms[c.id+1].copy(limbTransform(b,d,bb,dd));
  if(c.arm)transforms[c.id+2].copy(transforms[c.id+1]);
  else{const q=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),footPitch);transforms[c.id+2].compose(dd.clone().sub(d.clone().applyQuaternion(q)),q,unit)}
 }
 // Keep the wrist's local orientation fixed throughout the point-to-thumb
 // move. The original pointing pose is kept, then the same forearm and
 // palm are flexed rigidly about the elbow without pronating the wrist.
 const foreRest=chains[0].j[2].clone().sub(chains[0].j[1]).normalize();
 const pointHeader=[.02919714,.66858673,.46841869,-.03962874,.7418103,.53257155,-.07420822,.77276164,.57163632];
 const thumbHeader=[.02919714,.66858673,.46841869,-.02204786,.74290866,.48897788,-.05283273,.77268356,.48635352];
 let tauntArm=null,lastBodyOut=null,wristSeamCache=null;
 const wristEdges=new Map(),wristRing=[];
 for(const group of geo.geometry.groups)if(group.materialIndex===10)for(let j=group.start;j<group.start+group.count;j+=3){
  const tri=[geo.map[indices[j]],geo.map[indices[j+1]],geo.map[indices[j+2]]];
  for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3],key=Math.min(a,b)*n+Math.max(a,b),edge=wristEdges.get(key);if(edge)edge[2]++;else wristEdges.set(key,[a,b,1]);}
 }
 const ringIds=new Set();for(const [a,b,count] of wristEdges.values())if(count===1){ringIds.add(a);ringIds.add(b);}
 for(const i of ringIds)wristRing.push(i);
 function wristSeam(asset){
  if(wristSeamCache)return wristSeamCache;
  const rows=[];
  for(let j=9;j<asset.length;j+=4){
   const p=V(asset[j],asset[j+1],asset[j+2]);let id=-1,d=Infinity;
   if(asset[j+3]<.96)for(const q of wristRing){const dx=p.x-rest[q*3],dy=p.y-rest[q*3+1],dz=p.z-rest[q*3+2],ds=dx*dx+dy*dy+dz*dz;if(ds<d){d=ds;id=q;}}
   rows.push({id,weight:id<0?0:(1-ease((Math.sqrt(d)-.006)/.042))*(1-asset[j+3])});
  }
  return wristSeamCache=rows;
 }
 function pointingRotation(M,asset,aim){
  const read=i=>V(asset[i],asset[i+1],asset[i+2]).applyMatrix4(M);
  const origin=read(0),knuckle=read(3),tip=read(6),axis=tip.clone().sub(knuckle).normalize();
  const q=new THREE.Quaternion(),next=V();
  for(let j=0;j<5;j++){
   next.copy(knuckle).sub(origin).applyQuaternion(q).add(origin);
   q.setFromUnitVectors(axis,aim.clone().sub(next).normalize());
  }
  return {q,origin};
 }
 function tauntArmPose(c,point,thumb,aim){
  const [a,b,d]=c.j,M=transforms[c.id+1].clone();
  const elbow=b.clone().applyMatrix4(M),wrist=d.clone().applyMatrix4(M);
  const fore=wrist.clone().sub(elbow).normalize(),chest=V(.025,.655,.280).applyMatrix4(transforms[0]);
  const {q,origin}=pointingRotation(M,pointHeader,aim);
  const pointTransform=p=>p.applyMatrix4(M).sub(origin).applyQuaternion(q).add(origin);
  const thumbBase=pointTransform(V(...thumbHeader.slice(3,6)));
  const thumbTip=pointTransform(V(...thumbHeader.slice(6,9)));
  let best=null;const candidates=[];
  // Fit an inward elbow flex whose unchanged palm/thumb naturally points
  // toward his chest; no wrist reorientation is permitted in this solution.
  for(const x of [-.13,-.10,-.075,-.05])for(const y of [.015,.035,.055,.075])for(const z of [-.035,.01,.05,.095,.14]){
   const desired=V(x,y,z).transformDirection(transforms[0]);
   const hinge=new THREE.Quaternion().setFromUnitVectors(fore,desired);
   const rotate=v=>v.clone().sub(elbow).applyQuaternion(hinge).add(elbow);
   const w=rotate(wrist),base=rotate(thumbBase),tip=rotate(thumbTip),dir=tip.clone().sub(base).normalize();
   const alignment=dir.dot(chest.clone().sub(base).normalize());
   // Keep the wrist itself outside the belly (the thumb may touch chest).
   const localW=w.clone().applyMatrix4(transforms[0].clone().invert());
   const score=alignment*2.5-tip.distanceTo(chest)*2.4-Math.max(0,.337-localW.z)*15-Math.max(0,localW.y-.70)*12-Math.max(0,.53-localW.y)*8-Math.max(0,.125-localW.x)*15;
   candidates.push({desired,score});
   if(!best||score>best.score)best={score,desired};
  }
  const direction=V();for(const c of candidates)direction.addScaledVector(c.desired,Math.exp((c.score-best.score)*18));
  const hinge=new THREE.Quaternion().setFromUnitVectors(fore,direction.normalize());
  const bend=new THREE.Quaternion().identity().slerp(hinge,thumb*point);
  const rot=pivotMatrix(elbow,bend);
  transforms[c.id+1].copy(rot).multiply(M);
  transforms[c.id+2].copy(transforms[c.id+1]);
  tauntArm={M,elbow,bend,q,origin,fore};
 }
 function render(out, aState, motion={}, time=0){
  tauntArm=null;lastBodyOut=out;
  const stage=aState.stage,t=aState.stageTick/60;
  const climb=stage==='climb',anticipate=stage==='anticipate',bite=stage==='bite',run=stage==='run',counter=stage==='counter',leaving=stage==='release'||counter,ko=stage==='ko',win=stage==='victory';
  const progress=climb?cap(aState.stageTick/(aState.climbTicks||102)):anticipate||bite?1:leaving?1-cap(aState.stageTick/(counter?56:40)):0;
  const stride=Math.sin(t*18),hold=climb?ease(progress):anticipate||bite?1:leaving?ease(progress)*aState.fromLift:0;
  const runBlend=run?ease(t/.12)*(1-ease((t-(aState.runTicks/60-.15))/.15)):0;
  const ladder=climb?motion.climb:null;
  const climbBlend=climb?(ladder?ladder.frame.blend:ease(progress*2.8)):anticipate||bite?1:leaving?ease(progress)*Math.min(1,(aState.fromLift||0)*2):0;
  const hop=motion.hop||0,wind=motion.wind||0,contact=motion.contact||0,arch=motion.arch||0,land=motion.land||0;
  const victory=win?ease(t/.33):0,pump=win?.5+.5*Math.sin(t*7.6):0;
  const taunt=win?motion.taunt:null,show=taunt?.blend||0,point=taunt?.point||0,thumb=taunt?.thumb||0,gait=taunt?.gait||0,walkPhase=taunt?.walkPhase||0;
  // Bend the whole torso toward the stalk. The head shares its torso parent;
  // it can rotate at the neck, but is never translated or scaled to reach.
  const pitch=.15*runBlend+(.88-.18*wind+.07*contact)*climbBlend-(counter?.13:0)*(1-progress)-.42*arch-.10*land+.10*victory*pump*(1-show)+.055*point;
  const torsoQ=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),pitch);
  transforms[0].copy(pivotMatrix(torsoPivot,torsoQ,V(0,-.022*climbBlend-.025*victory*pump*(1-show)-.010*gait*Math.abs(Math.sin(walkPhase)),.012*climbBlend)));
  const inTorso=p=>p.applyMatrix4(transforms[0]);
  for(const [index,c] of chains.entries()){
   const [, ,end]=c.j,sign=c.front?1:-1;
   let goal=end.clone(),pole=c.pole.clone(),fp=0;
   if(run){
    if(c.arm){goal.z+=sign*.12*stride*runBlend;goal.y+=.055*sign*stride*runBlend}
    else{const hip=c.j[0];goal=V(mix(end.x,sign*.10,runBlend),mix(end.y,.055+.105*Math.max(0,sign*stride),runBlend),mix(end.z,hip.z+.145*sign*stride,runBlend));fp=-.25*sign*stride*runBlend}
   }else if(climb||anticipate||bite||leaving){
    // Two distinct reaches in each climbing cycle, followed by both hands
    // grasping up near the stalk and feet scrambling up the rootstock crown.
    const step=climb?Math.sin(t*12+sign*Math.PI*.5)*(1-ease((progress-.83)/.17)):0;
    const grasp=climb?ease(progress*4):climbBlend;
    if(c.arm){
     const x=(c.front?.125:-.155)+sign*.15*wind;
     const g=inTorso(V(x,.695+.12*Math.max(0,step)+.035*hold+.06*hop-.10*wind,.30+.055*step+.035*hold));
     goal.lerp(g,grasp);pole.lerp(inTorso(V(sign*.39,.58,.10)),grasp);
    }else{
     const g=inTorso(V(sign*.12,.125+.115*Math.max(0,-sign*step)+.07*hold+.07*hop,.20+.06*hold));
     goal.lerp(g,grasp);pole.lerp(inTorso(V(sign*.27,.24,.28)),grasp);fp=.52*grasp;
    }
    if(ladder){
     // A fixed point on the animated skin is the goal while planted.
     // The released limb lifts rearward and outward before finding the next grip.
     const F=ladder.frame,step=F.tracks[index];
     const contact=grip=>grip?ladder.contact(grip,sign,c.arm):ladder.start(end,index);
     const from=contact(step.from),to=contact(step.to);
     const target=from.lerp(to,step.u);
     target.x+=sign*(c.arm?.050:.075)*step.arc;
     target.y+=(c.arm?.030:.060)*step.arc;
     target.z-= (c.arm?.075:.090)*step.arc;
     // Keep elbows and knees out to either side; then draw them in during
     // the pull. All joints use the original segment lengths.
     goal.copy(target.lerp(goal,F.settle));
     const bend=inTorso(V(sign*(c.arm?.42:.34),c.arm?.65:.28,c.arm?.12:.18));
     pole.copy(c.pole).lerp(bend,ease(F.tick/12));
     fp=c.arm?0:mix((step.from||step.to?(.65-.42*step.arc)*(!step.from?step.u:1):0),.52,F.settle);
    }
    if(leaving){const tuck=Math.sin(Math.PI*(1-progress))*(counter?.9:.45);goal.y+=tuck*(c.arm?.06:.13);goal.z-=tuck*.045}
   }else if(ko){
    const weight=Math.max(arch,land,Math.min(1,(motion.launch||0)*1.4));
    if(c.arm){
     const g=inTorso(V(sign*(.20+.13*land),.54+.11*arch-.10*land,.08-.15*arch));goal.lerp(g,weight);pole.lerp(inTorso(V(sign*.35,.48,.05)),weight);
    }else{
     const g=inTorso(V(sign*.13,.045+.095*arch,.12-.12*arch));goal.lerp(g,weight);pole.lerp(inTorso(V(sign*.25,.17,.17)),weight);fp=-.22*arch;
    }
   }else if(win){
    if(c.arm){
     const g=inTorso(V(sign*.23,.79+.09*pump,.15+.02*sign));goal.lerp(g,victory);pole.lerp(inTorso(V(sign*.38,.62,.10)),victory);
     if(show){
      // A small arm swing during the approach, then one hand on the hip and
      // the articulated index finger extended straight toward the lens.
      const swing=Math.sin(walkPhase)*sign*gait;
      goal.lerp(inTorso(V(sign*.18,.49+.035*swing,.14+.095*swing)),show);
      if(c.front){
       const aim=motion.aim||V(0,.96,1.4),shoulder=inTorso(c.j[0].clone()),direction=aim.clone().sub(shoulder).normalize();
       const target=shoulder.clone().addScaledVector(direction,.30);target.x+=.035;target.y+=.025+.012*(taunt?.accent||0);
       goal.lerp(target,point);pole.lerp(inTorso(V(.32,.45,.22)),point);
      }else{goal.lerp(inTorso(V(-.22,.49,.095)),point);pole.lerp(inTorso(V(-.39,.48,.03)),point);}
     }
    }else{
     const g=V(sign*.11,.065+.035*pump*(1-show),.15);goal.lerp(g,victory);
     if(show){const swing=Math.sin(walkPhase+sign*Math.PI*.5),lift=Math.max(0,swing);goal.lerp(V(sign*.12,.054+.095*lift*gait,.145+.15*swing*gait),show);fp=-.24*swing*gait;}
    }
   }
   chainPose(c,goal,pole,fp);
   if(win&&c.front&&c.arm&&point>0)tauntArmPose(c,point,thumb,motion.aim||V(0,.96,1.4));
  }
  // Keep the climb's upward look, then roll the complete head sideways
  // around its neck pivot so the jaws close across (not down) the stalk.
  const climbingLook=climb?.40*(Math.PI/2)*ease(progress/.14)*(1-ease((progress-.88)/.12)):0;
  const turn=anticipate||bite||leaving?cap(motion.turn||0):0;
  const headAim=anticipate||bite||leaving?cap(motion.aimAmount??turn):0;
  const headPitch=(-.14-.26*wind+.06*contact)*climbBlend-climbingLook-.72*arch-.12*victory*(1-show)-.035*point+.035*(taunt?.accent||0)*point+.045*thumb;
  const headQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(headPitch,.025*Math.sin(t*22)*contact+(win?(motion.lookYaw||0):0),0,'YXZ'));
  if(headAim){
   // X runs along the actual animated stem; Y is the sideways bite
   // direction. The head's forward vector stays perpendicular to the stem.
   const stem=motion.stemAxis?.clone().normalize()||V(0,Math.cos(.74),Math.sin(.74));
   const approach=V(.44,0,1).normalize();
   const toward=approach.clone().addScaledVector(stem,-approach.dot(stem)).normalize();
   const side=stem.clone().cross(toward).normalize();
   // First look squarely at the stalk with an upright stem-relative frame,
   // THEN roll the entire skull exactly -90 degrees about its forward axis.
   const upright=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side,stem,toward));
   const rolled=upright.multiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1),-Math.PI/2*turn));
   headQ.slerp(torsoQ.clone().invert().multiply(rolled),headAim);
  }
  transforms[1].copy(transforms[0]).multiply(pivotMatrix(headPivot.clone().lerp(biteNeckPivot,headAim),headQ));
  // Leave a small tooth-sized clearance on contact with the solid stalk.
  // The original lips, gums, teeth and tongue all follow the same jaw morph.
  const jawOpen=anticipate||bite||leaving?(motion.jaw||0)+(1-(motion.jaw||0))*.13*turn*(anticipate?iapClimbEase((aState.stageTick-33)/12):1):climb?.16*ease((progress-.82)/.18):ko?.88*arch:win?.40*victory*(.4+.6*pump)*(1-show)+(taunt?.jaw||0):0;
  const trapezoid=anticipate||bite||leaving?jawOpen:0;
  const speech=win?taunt?.face:null,blink=speech?.blink||0;
  const fade=run?ease(t/.12):leaving?ease(progress*2):1;
  const mouthCenter=mouth.clone().lerp(V(.001,.710,.420),jawOpen*turn).add(V(0,0,.032*turn*(1-jawOpen)));
  const anchor=mouthCenter.applyMatrix4(transforms[1]).lerp(mouth,1-fade);
  // The mesh remains original: weighted bone transforms and retargeted mouth
  // deltas are applied to its existing welded vertices, UVs and materials.
  const E=transforms.map(m=>m.elements);
  for(let i=0;i<n;i++){
   const o=i*3;
   let x=rest[o]+jaw[o]*jawOpen+jawTrapezoid[o]*trapezoid+blinkDelta[o]*blink;
   let y=rest[o+1]+jaw[o+1]*jawOpen+jawTrapezoid[o+1]*trapezoid+blinkDelta[o+1]*blink;
   let z=rest[o+2]+jaw[o+2]*jawOpen+jawTrapezoid[o+2]*trapezoid+blinkDelta[o+2]*blink;
   if(speech&&faceSeal[i]){
    // Apply a single continuous viseme warp to every oral mesh and adjacent
    // cheek, preserving the joins between lips, gums, teeth and tongue.
    const oral=mat[i]>=1&&mat[i]<=4,py=rest[o+1];
    // Fade the lip-corner movement before it reaches the eye sockets.
    const w=faceSeal[i]*(oral?1:1-ease((py-.815)/.032)),a=x+.004,corner=cap(Math.abs(a)/.17),mid=.794-.022*jawOpen+.008*corner;
    const round=speech.round||0,spread=(speech.spread||0)+(speech.smile||0),seal=speech.seal||0,teeth=speech.teeth||0;
    x=-.004+a*(1+w*(-.33*round+.095*spread-.035*seal));
    z+=w*(.023*round*(.65+.35*(1-corner))-.007*spread+.005*seal);
    y+=w*((y-mid)*(round*(.25-.66*corner*corner)-.12*seal)+.008*spread*corner+.004*seal*(y<mid?1:-1));
    // Labiodental/sibilant articulation: expose the existing teeth through
    // a thin mouth opening rather than merely flapping the lower jaw.
    if(y<mid)y+=w*.009*teeth*ease((y-.72)/.055);
    // Tip of the existing tongue rises for TH and N, remaining behind lips.
    if(mat[i]===4){const tongue=speech.tongue||0,tip=ease((z-.217)/.055);z+=.024*tongue*tip;y+=.013*tongue*tip;}
   }
   let X=0,Y=0,Z=0;
   for(let j=0;j<skinStride;j++){
    const w=weights[i*skinStride+j];if(!w)continue;const m=E[bones[i*skinStride+j]];
    X+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);Y+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);Z+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);
   }
   if((trapezoid||headAim||speech||blink)&&(faceSeal[i]||blinkMask[i]||headTurnMask[i])){
    const h=E[1],rigid=Math.max(Math.max(trapezoid,headAim)*faceSeal[i],blink*blinkMask[i],headAim*headTurnMask[i]);
    X=mix(X,h[0]*x+h[4]*y+h[8]*z+h[12],rigid);
    Y=mix(Y,h[1]*x+h[5]*y+h[9]*z+h[13],rigid);
    Z=mix(Z,h[2]*x+h[6]*y+h[10]*z+h[14],rigid);
   }
   X=mix(rest[o],X,fade);Y=mix(rest[o+1],Y,fade);Z=mix(rest[o+2],Z,fade);
   out[o]=X*right.x+Z*fwd.x;out[o+1]=Y;out[o+2]=X*right.z+Z*fwd.z;
  }
  // Return the rigid mouth reference in model coordinates. The caller places
  // the ENTIRE character on the stem with this reference, never its neck.
  return V(anchor.x*right.x+anchor.z*fwd.x,anchor.y,anchor.x*right.z+anchor.z*fwd.z);
 }
 // Quick jab: retarget the saved FBX arm directions to the same calibrated
 // mesh skin. Axial bone scaling affects length, not girth; the closed fist
 // uses a separate rigid transform and the two feet stay planted.
 function renderQuickPunch(out,capture,stretch,blend){
  const c=chains[0],[a,b,d]=c.j,scale=1+stretch/3;
  const u=b.clone().sub(a),l=d.clone().sub(b),du=u.clone().normalize(),dl=l.clone().normalize();
  const sourceU=V(...capture.slice(3,6)),sourceL=V(...capture.slice(6,9));
  const nextU=du.clone().lerp(sourceU,blend).normalize(),nextL=dl.clone().lerp(sourceL,blend).normalize();
  const aa=a.clone().addScaledVector(V(...capture.slice(0,3)),.85*blend);
  const bb=aa.clone().addScaledVector(nextU,u.length()*scale),dd=bb.clone().addScaledVector(nextL,l.length()*scale);
  const chest=V(capture[9]*.45,0,capture[11]*.45).multiplyScalar(blend);
  const qTorso=new THREE.Quaternion().setFromAxisAngle(V(0,1,0),capture[12]*.65*blend);
  const torso=pivotMatrix(torsoPivot,qTorso,chest);
  // Keep the head aimed at the opponent while the shoulders twist.
  const headShift=headPivot.clone().applyMatrix4(torso).sub(headPivot);
  const M=Array.from({length:14},()=>new THREE.Matrix4());
  M[0].copy(torso);M[1].makeTranslation(headShift.x,headShift.y,headShift.z);
  for(const j of [5,6,7])M[j].copy(torso);
  const axial=(oldA,newA,oldDir,newDir)=>{
   const q=new THREE.Quaternion().setFromUnitVectors(oldDir,newDir),x=oldDir.x,y=oldDir.y,z=oldDir.z,k=scale-1;
   const S=new THREE.Matrix4().set(1+k*x*x,k*x*y,k*x*z,0,k*x*y,1+k*y*y,k*y*z,0,k*x*z,k*y*z,1+k*z*z,0,0,0,0,1);
   const T=new THREE.Matrix4().makeRotationFromQuaternion(q).multiply(S);
   const shift=newA.clone().sub(oldA.clone().applyMatrix4(T));T.setPosition(shift);return T;
  };
  M[2].copy(axial(a,aa,du,nextU));M[3].copy(axial(b,bb,dl,nextL));
  const handRot=new THREE.Quaternion().setFromUnitVectors(dl,nextL);
  M[4].compose(dd.clone().sub(d.clone().applyQuaternion(handRot)),handRot,unit);
  const E=M.map(m=>m.elements);
  for(let i=0;i<n;i++){
   const o=i*3,x=rest[o],y=rest[o+1],z=rest[o+2];let X=0,Y=0,Z=0;
   for(let j=0;j<skinStride;j++){
    const w=weights[i*skinStride+j];if(!w)continue;const m=E[bones[i*skinStride+j]];
    X+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);Y+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);Z+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);
   }
   const planted=1-ease((y-.16)/.13);
   X=mix(X,x,planted);Y=mix(Y,y,planted);Z=mix(Z,z,planted);
   out[o]=X*right.x+Z*fwd.x;out[o+1]=Y;out[o+2]=X*right.z+Z*fwd.z;
  }
  return {shoulder:aa.toArray(),elbow:bb.toArray(),wrist:dd.toArray(),originalLength:u.length()+l.length(),stretchedLength:aa.distanceTo(bb)+bb.distanceTo(dd)};
 }
 const canonical=p=>V(p.dot(right),p.y,p.dot(fwd));
 const model=p=>V(p.x*right.x+p.z*fwd.x,p.y,p.x*right.z+p.z*fwd.z);
 const climbAnchor=()=>model(mouth.clone().applyMatrix4(pivotMatrix(headPivot,new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-.14))).applyMatrix4(pivotMatrix(torsoPivot,new THREE.Quaternion().setFromAxisAngle(V(1,0,0),.88),V(0,-.022,.012))));
 const jointTips=()=>chains.map(c=>model(c.j[2].clone().applyMatrix4(transforms[c.id+2])));
 const expressionLipPoints=wide=>{
  const points=[];for(let i=0;i<n;i++)if(mat[i]===1){const p=get(rest,i).add(get(jaw,i));if(wide)p.add(get(jawTrapezoid,i));points.push(p)}
  return points;
 };
 // Render the original articulated hand, not a prop finger. The asset
 // folds the other fingers and retains the original wrist topology and UVs.
 function renderPointHand(out,asset,aim,weight=1,rollReference=null){
  const M=transforms[4],read=i=>V(asset[i],asset[i+1],asset[i+2]).applyMatrix4(M);
  const origin=read(0),knuckle=read(3),tip=read(6),axis=tip.clone().sub(knuckle).normalize();
  const q=new THREE.Quaternion(),next=V();
  for(let j=0;j<5;j++){
   next.copy(knuckle).sub(origin).applyQuaternion(q).add(origin);
   const desired=aim.clone().sub(next).normalize();
   q.setFromUnitVectors(axis,desired);
   if(rollReference){
    const fingerBase=V(rollReference[3],rollReference[4],rollReference[5]).applyMatrix4(M).sub(origin).applyQuaternion(q);
    const perpendicular=v=>v.addScaledVector(desired,-v.dot(desired)).normalize();
    const from=perpendicular(fingerBase),to=perpendicular(V(0,-1,.30));
    const roll=Math.atan2(desired.dot(from.clone().cross(to)),from.dot(to));
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(desired,roll));
   }
  }
  const v=V(),target=V();
  for(let i=0,j=9;i<out.length;i+=3,j+=4){
   v.set(asset[j],asset[j+1],asset[j+2]).applyMatrix4(M);
   target.copy(v).sub(origin).applyQuaternion(q).add(origin);
   v.lerp(target,asset[j+3]*weight);model(v).toArray(out,i);
  }
  return {tip:model(tip.sub(origin).applyQuaternion(q).add(origin)),knuckle:model(knuckle.sub(origin).applyQuaternion(q).add(origin))};
 }
 // Both original hand geometries use the identical pointing-frame
 // transformation followed by the forearm hinge. Only the digits morph.
 function renderTauntHand(out,pointAsset,thumbAsset,lens,thumb){
  const k=thumbAsset?cap(thumb):0;
  if(!tauntArm)return renderPointHand(out,pointAsset,lens);
  const {M,elbow,bend}=tauntArm,{q,origin}=pointingRotation(M,pointAsset,lens);
  const p=V(),v=V(),fix=V(),rows=wristSeam(pointAsset);
  for(let i=0,j=9;i<out.length;i+=3,j+=4){
   p.set(pointAsset[j],pointAsset[j+1],pointAsset[j+2]);
   if(k)p.lerp(v.set(thumbAsset[j],thumbAsset[j+1],thumbAsset[j+2]),k);
   p.applyMatrix4(M);
   v.copy(p).sub(origin).applyQuaternion(q).add(origin);
   p.lerp(v,pointAsset[j+3]).sub(elbow).applyQuaternion(bend).add(elbow);
   // The separately articulated palm inherits the real, already-deformed
   // forearm ring so the elbow flex cannot pull the wrist seam apart.
   const seam=rows[i/3];if(lastBodyOut&&seam.weight){
    fix.copy(canonical(get(lastBodyOut,seam.id))).sub(get(rest,seam.id).applyMatrix4(transforms[4]));
    p.addScaledVector(fix,seam.weight);
   }
   model(p).toArray(out,i);
  }
 }
 const tauntJointFrame=()=>{
  const c=chains[0],a=c.j[0].clone().applyMatrix4(transforms[2]),b=c.j[1].clone().applyMatrix4(transforms[2]),d=c.j[2].clone().applyMatrix4(transforms[3]);
  const q=new THREE.Quaternion().setFromRotationMatrix(transforms[4]);
  const palm=tauntArm?V(pointHeader[6]-pointHeader[3],pointHeader[7]-pointHeader[4],pointHeader[8]-pointHeader[5]).transformDirection(tauntArm.M).applyQuaternion(tauntArm.q).applyQuaternion(tauntArm.bend):foreRest.clone().applyQuaternion(q);
  return {shoulder:model(a),elbow:model(b),wrist:model(d),forearm:model(foreRest.clone().applyQuaternion(q)),palmAxis:model(palm)};
 };
 const headForward=()=>model(V(0,0,1).transformDirection(transforms[1]));
 const headUp=()=>model(V(0,1,0).transformDirection(transforms[1]));
 const headAcross=()=>model(V(1,0,0).transformDirection(transforms[1]));
 return {render,renderQuickPunch,canonical,model,climbAnchor,jointTips,expressionLipPoints,headAcross,headForward,headUp,tauntJointFrame,renderPointHand,renderTauntHand};
}
