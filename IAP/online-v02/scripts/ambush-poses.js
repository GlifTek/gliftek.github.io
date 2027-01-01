// IAP Scion Ambush — original geometry, procedural skeletal blockout.
// All coordinates are in the original cached pose's anatomical frame:
// x = side, y = up, z = forward. Existing attacks retain their baked meshes.
function createIAPAmbushRig(THREE, idle, beam, geo, facing){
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
 const a=basis(rest),b=basis(roast),jaw=new Float32Array(rest.length);
 if(left.length&&rightEye.length&&fore.length){
  for(let i=0;i<n;i++){
   const p=get(rest,i),q=get(roast,i).sub(b.c);
   const aligned=a.c.clone().addScaledVector(a.X,q.dot(b.X)).addScaledVector(a.Y,q.dot(b.Y)).addScaledVector(a.Z,q.dot(b.Z));
   let w=mat[i]>=1&&mat[i]<=4?1:mat[i]===0?ease((.877-p.y)/.155)*ease((p.z-.08)/.10)*ease((p.y-.595)/.073)*(1-ease((p.z-.345)/.06)):0;
   const delta=aligned.sub(p);if(delta.length()>.24)delta.setLength(.24);delta.multiplyScalar(w);
   jaw[i*3]=delta.x;jaw[i*3+1]=delta.y;jaw[i*3+2]=delta.z;
  }
 }
 const transforms=Array.from({length:14},()=>new THREE.Matrix4());
 const torsoPivot=V(-.025,.36,.13),headPivot=V(-.007,.82,.155),mouth=V(.001,.794,.302);
 const unit=V(1,1,1), lastHeadOffset=V();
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
 function render(out, aState, mouthGoal, time){
  const stage=aState.stage,t=aState.stageTick/60;
  const climb=stage==='climb',bite=stage==='bite',run=stage==='run',counter=stage==='counter',leaving=stage==='release'||counter;
  const progress=climb?cap(t):bite?1:leaving?1-cap(aState.stageTick/(counter?56:40)):0;
  const stride=Math.sin(t*18),alt=Math.sin(t*14);
  const hold=climb?ease(progress):bite?1:leaving?ease(progress)*aState.fromLift:0;
  const runBlend=run?ease(t/.12)*(1-ease((t-(aState.runTicks/60-.15))/.15)):0;
  const climbBlend=climb?ease(progress*4):bite?1:leaving?ease(progress):0;
  const pitch=.17*runBlend+.65*climbBlend-(counter?.13:0)*(1-progress);
  const torsoQ=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),pitch);
  transforms[0].copy(pivotMatrix(torsoPivot,torsoQ,V(0,-.025*climbBlend,.018*climbBlend)));
  // Deliberate alternating hand-over-hand pulls; all four limbs tuck in for the latch.
  for(const c of chains){
   const [, ,end]=c.j,sign=c.front?1:-1;
   let goal=end.clone(),pole=c.pole.clone(),fp=0;
   if(run){
    if(c.arm){goal.z+=sign*.12*stride*runBlend;goal.y+=.055*sign*stride*runBlend}
    else{const hip=c.j[0];goal=V(mix(end.x,sign*.10,runBlend),mix(end.y,.055+.105*Math.max(0,sign*stride),runBlend),mix(end.z,hip.z+.145*sign*stride,runBlend));fp=-.25*sign*stride*runBlend}
   }else if(climb||bite||leaving){
    const step=climb?Math.sin(t*17+sign*Math.PI*.5)*(1-ease((t-.72)/.28)):0;
    if(c.arm){
     const x=c.front?.17:-.22;
     const g=V(x,.69+.09*step+.055*hold,.365+.035*step);
     goal.lerp(g,climbBlend);pole.lerp(V(sign*.36,.56,.13),climbBlend);
    }else{
     const g=V(sign*.135,.17+.095*Math.max(0,-sign*step)+.05*hold,.22+.05*hold);
     goal.lerp(g,climbBlend);pole.lerp(V(sign*.26,.22,.19),climbBlend);fp=.72*climbBlend;
    }
    if(leaving){const tuck=Math.sin(Math.PI*(1-progress))*(counter?.9:.45);goal.y+=tuck*(c.arm?.09:.17);goal.z-=tuck*.07}
   }
   chainPose(c,goal,pole,fp);
  }
  // Keep the head rigid, rotate it vigorously during the bite, then use the
  // live Scion stalk contact position instead of an arbitrary global height.
  const shake=bite?Math.sin(t*24)*.18:0;
  const headQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.37*climbBlend,shake,.06*Math.sin(t*24)*(bite?1:0),'YXZ'));
  transforms[1].copy(transforms[0]).multiply(pivotMatrix(headPivot,headQ));
  if((climb||bite)&&mouthGoal&&hold>0){
   const here=mouth.clone().applyMatrix4(transforms[1]);
   const delta=mouthGoal.clone().sub(here);if(delta.length()>.68)delta.setLength(.68);
   // Slight lateral pull makes the bite visibly shake, without moving the feet.
   delta.multiplyScalar(climb?ease((progress-.45)/.55):bite?1:hold);
   if(bite){delta.x+=.035*Math.sin(t*24);delta.z-=.025*(.5+.5*Math.cos(t*24))}
   lastHeadOffset.copy(delta);
   transforms[1].elements[12]+=delta.x;transforms[1].elements[13]+=delta.y;transforms[1].elements[14]+=delta.z;
  }
  else if(leaving){const delta=lastHeadOffset.clone().multiplyScalar(ease(progress));transforms[1].elements[12]+=delta.x;transforms[1].elements[13]+=delta.y;transforms[1].elements[14]+=delta.z}
  else if(run)lastHeadOffset.set(0,0,0);
  const jawOpen=bite?.10+.48*(.5+.5*Math.cos(t*15)):climb?.40*ease((progress-.65)/.35):0;
  const fade=run?ease(t/.12):leaving?ease(progress*2):1;
  // The mesh remains original: weighted bone transforms and retargeted mouth
  // deltas are applied to its existing welded vertices, UVs and materials.
  const E=transforms.map(m=>m.elements);
  for(let i=0;i<n;i++){
   const o=i*3,x=rest[o]+jaw[o]*jawOpen,y=rest[o+1]+jaw[o+1]*jawOpen,z=rest[o+2]+jaw[o+2]*jawOpen;let X=0,Y=0,Z=0;
   for(let j=0;j<skinStride;j++){
    const w=weights[i*skinStride+j];if(!w)continue;const m=E[bones[i*skinStride+j]];
    X+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);Y+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);Z+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);
   }
   X=mix(rest[o],X,fade);Y=mix(rest[o+1],Y,fade);Z=mix(rest[o+2],Z,fade);
   out[o]=X*right.x+Z*fwd.x;out[o+1]=Y;out[o+2]=X*right.z+Z*fwd.z;
  }
 }
 return {render,canonical:p=>V(p.dot(right),p.y,p.dot(fwd))};
}
