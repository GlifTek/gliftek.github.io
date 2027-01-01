// Classic side-on opening composition for both screen orientations.
function createRoundSideShot(THREE,players,aspect){
 const a=players.iap,b=players.graft,V=(x,y,z)=>new THREE.Vector3(x,y,z);
 const dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz)||1;
 const target=V((a.x+b.x)/2,1.18,(a.z+b.z)/2);
 const narrow=aspect<.85,distance=narrow?5.18:4.25;
 // On the starting line (+X), the camera stands directly on +Z: IAP left, GRAFT right.
 const position=target.clone().add(V(-dz/n*distance,.42,dx/n*distance));
 if(Math.hypot(dx,dz)<.001)position.z+=distance;
 const view=position.clone().sub(target),dist=view.length();view.normalize();
 const right=V(0,1,0).cross(view).normalize(),up=view.clone().cross(right);
 let tan=0;
 for(const p of [a,b])for(const x of [-.66,.66])for(const z of [-.51,.51])for(const y of [0,p.id==='graft'?2.58:1.92]){
  const q=V(p.x+x,y,p.z+z).sub(target),d=Math.max(.7,dist-q.dot(view));
  tan=Math.max(tan,Math.abs(q.dot(right))/d/Math.max(.35,aspect)/.81,Math.abs(q.dot(up))/d/.74);
 }
 return {position,target,fov:Math.max(narrow?56:39,Math.min(100,Math.atan(tan)*360/Math.PI))};
}
// Drive text and voice from the displayed match state rather than a one-shot
// packet; the online interpolator may expose events before the visual transition.
function arcadeFightBanner(s){return s.phase==='fight'&&s.tick>=180&&s.tick<252}
function arcadeAnnouncerCue(s){
 if(arcadeFightBanner(s))return 'announceFight';
 if((s.phase==='knockout'&&s.finish?.age>=DUEL_FINISH.celebrate)||s.phase==='over'){
  if(s.winner==='iap')return 'announceIAP';
  if(s.winner==='graft')return 'announceGraft';
 }
 return null;
}
// Cinematic knockout shot and deterministic 3D victory confetti.
// Both are presentation only. The authoritative 60 Hz match clock controls the beats.
function createGraftKOShot(THREE, camera, target, graft, iap, aspect){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const pivot=V(graft.x,0,graft.z),from=camera.position.clone(),look=target.clone();
 const flat=from.clone().sub(look);flat.y=0;flat.normalize();
 const left=V(-flat.z,0,flat.x);
 const back=V(-Math.sin(graft.yaw),0,-Math.cos(graft.yaw));
 const side=V(back.z,0,-back.x);
 // Put the camera behind the direction of the fall, but deliberately
 // off-axis so the smaller IAP remains visible beyond GRAFT's silhouette.
 const winner=V(iap.x,0,iap.z),rel=winner.clone().sub(pivot);
 const sideScore=sign=>{
  const c=pivot.clone().addScaledVector(back,4.15).addScaledVector(side,2.20*sign);
  // Prefer the starting side unless that side puts the distant IAP behind the falling body.
  const wall=Math.max(0,Math.abs(c.x)-5.5)+Math.max(0,Math.abs(c.z)-5.5);
  return wall*1.8+.13*c.distanceTo(from)+Math.max(0,sign*rel.dot(side))*.75;
 };
 const sign=sideScore(1)<=sideScore(-1)?1:-1;
 const final=pivot.clone().addScaledVector(back,4.15).addScaledVector(side,2.20*sign);final.y=1.83;
 const pan=from.clone().addScaledVector(left,.66);
 pan.lerp(pivot.clone().add(from.clone().sub(look)),.12);
 const panLook=look.clone().lerp(pivot.clone().add(V(0,1.28,0)),.67).addScaledVector(left,.17);
 const p0=pan.clone().sub(pivot),p1=final.clone().sub(pivot);
 const theta0=Math.atan2(p0.x,p0.z),theta1=Math.atan2(p1.x,p1.z),delta=Math.atan2(Math.sin(theta1-theta0),Math.cos(theta1-theta0));
 // After the body lands, dolly along the clear side to a closer winner shot.
 // The body may remain at the edge, but IAP and the confetti become the focus.
 const victory=winner.clone().addScaledVector(back,1.95).addScaledVector(side,2.42*sign);victory.y=1.38;
 return {pivot,from,look,initialFov:camera.fov,pan,panLook,final,victory,theta0,delta,r0:Math.hypot(p0.x,p0.z),r1:Math.hypot(p1.x,p1.z),sign,back,side};
}
function sampleGraftKOShot(THREE, plan, age, points, aspect){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const e=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const mix=(x,y,t)=>x+(y-x)*t;
 // Framing target tracks the arched rootstock through its rise, hover and plop.
 const victoryBlend=e((age-DUEL_FINISH.celebrate)/55);
 const body=points.graftCenter,hero=points.iapCenter;
 const aim=body.clone().lerp(hero,.34+.66*victoryBlend);
 aim.y=Math.max(.77+.24*victoryBlend,aim.y+.10+.20*victoryBlend);
 let pos,target;
 if(age<=14){
  const u=e(age/14);pos=plan.from.clone().lerp(plan.pan,u);target=plan.look.clone().lerp(plan.panLook,u);
 }else if(age<=55){
  const u=e((age-14)/41),az=plan.theta0+plan.delta*u,r=mix(plan.r0,plan.r1,u);
  pos=plan.pivot.clone().add(V(Math.sin(az)*r,mix(plan.pan.y,plan.final.y,u),Math.cos(az)*r));
  target=plan.panLook.clone().lerp(aim,u);
 }else{
  pos=plan.final.clone().lerp(plan.victory,victoryBlend);target=aim;
 }
 // The dolly is independent of the actor. Fit the actual raised/fallen mesh
 // landmarks into a perspective shot instead of chasing GRAFT with the camera.
 const forward=target.clone().sub(pos).normalize(),right=forward.clone().cross(V(0,1,0)).normalize(),up=right.clone().cross(forward).normalize();
 // Blend a wide KO composition into the winner's medium shot rather than
 // trying to keep the very near, prone GRAFT in a tight victory portrait.
 const fitFor=arr=>{
  let tangent=0;
  for(const p of arr){
   const d=p.clone().sub(pos),z=Math.max(.35,d.dot(forward));
   tangent=Math.max(tangent,Math.abs(d.dot(right))/z/Math.max(.32,aspect)/.86,Math.abs(d.dot(up))/z/.76);
  }
  return Math.atan(tangent)*360/Math.PI+3;
 };
 const min=aspect<.85?57:40,max=aspect<.85?104:94;
 const limitFov=x=>Math.min(max,Math.max(min,x));
 const wide=limitFov(fitFor(points.bounds)),heroFit=limitFov(Math.max(aspect<.85?57:48,fitFor(points.heroBounds||points.bounds)));
 const fitted=mix(wide,heroFit,victoryBlend);
 const fov=mix(plan.initialFov,fitted,e(age/18));
 return {position:pos,target,fov};
}
// Dedicated hard cut to a face-first winner portrait for BOTH fighters.
 // The angular travel is just 24 degrees over the entire 6.6-second celebration.
function createWinnerShot(THREE,camera,target,hero,winner,aspect){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const pivot=V(hero.x,0,hero.z),from=camera.position.clone(),look=target.clone();
 const large=winner==='graft',radius=large?2.88:1.53;
 const direction=from.clone().sub(pivot);
 const start=Math.atan2(direction.x,direction.z);
 const sweep=24*Math.PI/180;
 // Keep the camera in the dojo; choose the nearest viable opening angle
 // and the orbit direction with the most clearance along the whole arc.
 let best=null;
 for(const offset of [0,-.20,.20,-.40,.40,-.75,.75,-1.2,1.2,Math.PI]){
  const az=start+offset;
  for(const sign of [1,-1]){
   let penalty=0;
   for(let j=0;j<=4;j++){
    const a=az+sign*sweep*j/4,x=pivot.x+radius*Math.sin(a),z=pivot.z+radius*Math.cos(a);
    penalty+=Math.max(0,Math.abs(x)-5.15)+Math.max(0,Math.abs(z)-5.15);
   }
   const score=penalty*10+Math.abs(offset)+ (sign===1?0:.001);
   if(!best||score<best.score)best={az,sign,score};
  }
 }
 return {pivot,from,look,initialFov:camera.fov,large,radius,az:best.az,sweep:sweep*best.sign,winner};
}
function sampleWinnerShot(THREE,plan,age,aspect){
 const elapsed=Math.max(0,Math.min(1,(age-DUEL_FINISH.celebrate)/(DUEL_FINISH.end-DUEL_FINISH.celebrate)));
 const turn=plan.sweep*elapsed,az=plan.az+turn;
 const taunt=plan.winner==='iap'?sampleIAPTaunt(age):null;
 const advance=taunt?.advance||0;
 const dir=new THREE.Vector3(Math.sin(az),0,Math.cos(az));
 const position=plan.pivot.clone().addScaledVector(dir,plan.radius+advance*.16);position.y=plan.large?1.98:.96;
 const target=plan.pivot.clone().addScaledVector(dir,advance);target.y=plan.large?1.83:.77;
 // Upper-body portrait: room for the antenna/Scion, raised hands and jump.
 // Fit the horizontal silhouette on narrow phones without cutting off faces.
 const halfHeight=plan.large?1.00:.57,halfWidth=plan.large?.96:.40;
 const distance=plan.radius-advance*.84;
 const tangent=Math.max(halfHeight/distance,halfWidth/Math.max(.32,aspect)/distance);
 const fov=Math.max(34,Math.min(95,2*Math.atan(tangent)*180/Math.PI+3));
 // Start squarely facing the lens. The body follows approximately half the
 // orbit, and the head independently tracks the remaining angle.
 const yaw=plan.az+turn*.55,lookYaw=turn*.45;
 return {position,target,fov,yaw,lookYaw,az,elapsed,taunt};
}
// IAP's post-announcement victory taunt. All times are relative to the
// authoritative celebration tick; the existing 6.6-second finish is preserved.
const IAP_TAUNT_START=2.18,IAP_TAUNT_DURATION=3.2;
const IAP_TAUNT_ENVELOPE=[0,0,5,10,15,27,69,96,100,98,86,62,45,31,28,30,31,33,32,32,40,83,99,100,99,91,75,53,35,18,13,12,12,11,10,14,49,82,98,100,98,91,79,59,41,22,8,5,3,2,0,0,0,0,5,34,54,61,57,49,45,46,47,52,59,67,73,71,60,49,43,47,68,84,83,64,32,13,18,24,29,44,61,74,79,76,64,41,21,13,23,35,43,47,54,65,72,71,60,43,35,30,22,12,2,0,5,35,78,97,100,100,100,99,88,58,34,21,6,1,0,2,13,39,68,85,91,89,78,68,64,70,76,79,82,86,95,99,100,100,100,100,100,96,76,53,50,53,49,37,40,69,91,99,100,98,85,58,32,28,33,45,54,57,62,83,98,99,96,93,91,91,91,91,92,94,93,91,86,76,65,56,49,41,30,13,2,0,0,0,0,0];
function sampleIAPTauntJaw(seconds){
 if(seconds<0||seconds>=IAP_TAUNT_DURATION)return 0;
 const frame=seconds*60,i=Math.floor(frame),f=frame-i;
 const a=IAP_TAUNT_ENVELOPE[i]||0,b=IAP_TAUNT_ENVELOPE[i+1]||0;
 return .55*(a+(b-a)*f)/100;
}
function sampleIAPThumb(seconds){
 const t=Math.max(0,Math.min(1,(seconds-2.46)/.30));return t*t*(3-2*t);
}
function sampleIAPTaunt(age){
 const t=Math.max(0,(age-DUEL_FINISH.celebrate)/60);
 const e=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
 const walk=e((t-1.48)/.78),gait=e((t-1.48)/.17)*(1-e((t-2.08)/.20));
 const point=e((t-1.84)/.32)*(1-.28*e((t-5.53)/.68));
 return {time:t,advance:.34*walk,blend:e((t-1.42)/.30),walkPhase:(t-1.48)*Math.PI*2/0.43,gait,point,thumb:sampleIAPThumb(t-IAP_TAUNT_START),
  jaw:sampleIAPTauntJaw(t-IAP_TAUNT_START),accent:.50+.50*Math.sin((t-IAP_TAUNT_START)*5.4),speaking:t>=IAP_TAUNT_START&&t<IAP_TAUNT_START+IAP_TAUNT_DURATION};
}
function createVictoryConfetti(THREE,scene){
 const palette=[0xffcb4e,0xff7164,0x4ed2ff,0x94e377,0xeb9aff,0xfff3bc,0x4d82e7];
 const count=216,geo=new THREE.PlaneGeometry(1,1),mat=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,toneMapped:false});
 const mesh=new THREE.InstancedMesh(geo,mat,count);mesh.name='Victory confetti';mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
 const obj=new THREE.Object3D(),pieces=[];
 let r=27183;const rand=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296};
 for(let i=0;i<count;i++){
  const wave=Math.floor(i/36),side=i%2?1:-1;
  const p={wave,side,delay:wave*1.02+rand()*.38,x:.20+rand()*.28,z:(rand()-.5)*.65,vx:side*(.25+rand()*.54),vz:(rand()-.5)*1.18,vy:3.1+rand()*1.35,w:.024+rand()*.025,h:.036+rand()*.046,rx:rand()*6.28,ry:rand()*6.28,rz:rand()*6.28,spin:3+rand()*6,drift:rand()*6.28};
  pieces.push(p);mesh.setColorAt(i,new THREE.Color(palette[i%palette.length]));
 }
 mesh.instanceColor.needsUpdate=true;
 const hide=()=>{mesh.visible=false};
 function update(s){
  const f=s?.finish,w=s?.winner;
  if(!f||s.phase!=='knockout'||!['iap','graft'].includes(w)||f.age<DUEL_FINISH.celebrate){hide();return}
  const t=(f.age-DUEL_FINISH.celebrate)/DUEL_HZ,duration=(DUEL_FINISH.end-DUEL_FINISH.celebrate)/DUEL_HZ,hero=s.players[w];
  mesh.visible=true;const large=w==='graft',size=large?1.16:1,cy=Math.sin(hero.yaw),cz=Math.cos(hero.yaw);
  for(let i=0;i<count;i++){
   const p=pieces[i],u=t-p.delay,vy=p.vy*(large?1.23:1),drag=3.7;
   const y=.12+(large?.38:.05)+vy*u-.5*drag*u*u;
   if(u<0||y<.025){obj.position.set(0,-2,0);obj.scale.setScalar(0)}
   else{
    const fade=Math.min(1,y*8,Math.max(0,(duration-t)*4)),x=p.side*p.x+p.vx*u+.11*Math.sin(u*4+p.drift),z=p.z+p.vz*u+.09*Math.sin(u*5+p.drift);
    obj.position.set(hero.x+x*cz+z*cy,y,hero.z-x*cy+z*cz);
    obj.rotation.set(p.rx+u*p.spin,p.ry+u*p.spin*.63,p.rz+u*p.spin*.41);
    obj.scale.set(p.w*size*fade,p.h*size*fade,1);
   }
   obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;
 }
 return {mesh,update,hide};
}
