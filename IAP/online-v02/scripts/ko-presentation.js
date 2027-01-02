// Classic side-on opening composition for both screen orientations.
function createRoundSideShot(THREE,players,aspect,landscapePoints=null,topLimit=.80){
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
 const normalFov=Math.max(narrow?56:39,Math.min(100,Math.atan(tan)*360/Math.PI));
 if(aspect>1&&landscapePoints?.length){
  const shift=landscapeCombatTargetY(landscapePoints,topLimit)-target.y;
  target.y+=shift;position.y+=shift;
  return {position,target,fov:landscapeCombatFov(THREE,position,target,aspect,landscapePoints,normalFov,topLimit)};
 }
 return {position,target,fov:normalFov};
}
// Landscape gameplay uses a 1.7x optical zoom, subject to the projected
// animated fighter silhouettes. Reserve the HUD at the top and a thin
// floor margin so a jump, spread-out fighters or a tall crown stays visible.
const LANDSCAPE_FIGHT_ZOOM=1.70;
// Manual fight dolly may reach half the previous 3.0 minimum. The
// automatic lens is fitted at the round's default distance, not the
// current dolly distance, so it cannot cancel an intentional pinch.
const FIGHT_MIN_DISTANCE=1.50;
function fightLensReferencePosition(position,target,referenceDistance){
 const v=position.clone().sub(target);
 if(Number.isFinite(referenceDistance)&&referenceDistance>0&&v.lengthSq()>1e-8)v.setLength(referenceDistance);
 return v.add(target);
}
function landscapeFightTopLimit(height){
 // The compact utility row is now above the health meters. Leave room
 // for both rows on short landscape phones, without wasting desktop space.
 return Number.isFinite(height)&&height>0?Math.max(.44,Math.min(.80,1-152/height)):.80;
}
function landscapeCombatTargetY(points,topLimit=.80){
 let lo=Infinity,hi=-Infinity;
 for(const p of points){lo=Math.min(lo,p.y);hi=Math.max(hi,p.y)}
 return Number.isFinite(lo+hi)?lo+(hi-lo)*(.95/(.95+topLimit)):1.18;
}
function landscapeCombatFov(THREE,position,target,aspect,points,normalFov,topLimit=.80){
 const v=position.clone().sub(target),dist=v.length();v.normalize();
 const right=new THREE.Vector3(0,1,0).cross(v).normalize(),up=v.clone().cross(right);
 const q=new THREE.Vector3();let fitTan=0;
 for(const p of points){
  q.copy(p).sub(target);const depth=Math.max(.35,dist-q.dot(v)),y=q.dot(up);
  fitTan=Math.max(fitTan,Math.abs(q.dot(right))/depth/aspect/.92,
   Math.abs(y)/depth/(y>=0?topLimit:.95));
 }
 const desiredTan=Math.tan(normalFov*Math.PI/360)/LANDSCAPE_FIGHT_ZOOM;
 return Math.max(18,Math.min(110,Math.atan(Math.max(desiredTan,fitTan*1.045))*360/Math.PI));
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
// A dedicated close attack shot. Keep the existing direction from which the
// fight is being viewed, orbit to the side of the stalk, and dolly physically
// closer instead of just changing the lens. Framing is in world coordinates.
function createAmbushCloseShot(THREE,camera,target,facing){
 const offset=camera.position.clone().sub(target);
 const right=new THREE.Vector3(facing.z,0,-facing.x).normalize();
 // The original sideways jaw is authored for this profile. If the fight
 // is being seen from the other side, use a clean cinematic cut instead
 // of exposing the back of the mouth or spinning through the fighters.
 const reverse=offset.dot(right)<0;
 return {offset,initialFov:camera.fov,side:1,reverse,weight:0,aim:null};
}
function sampleAmbushCloseShot(THREE,plan,stem,scion,hero,facing,wideTarget,aspect,weight){
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const k=Math.max(0,Math.min(1,weight)),e=k*k*(3-2*k);
 const right=V(facing.z,0,-facing.x).normalize();
 // Aim near the bite and upper torso, not at GRAFT's feet.
 const closeTarget=stem.clone().lerp(hero.clone().add(V(0,.66,0)),aspect<.85?.35:.42);
 closeTarget.y-=.11;
 const dir=right.multiplyScalar(plan.side).addScaledVector(facing,.23).normalize();
 const wideAz=Math.atan2(plan.offset.x,plan.offset.z),closeAz=Math.atan2(dir.x,dir.z);
 const delta=Math.atan2(Math.sin(closeAz-wideAz),Math.cos(closeAz-wideAz));
 const az=wideAz+delta*e;
 const wideDistance=Math.hypot(plan.offset.x,plan.offset.z),closeDistance=aspect<.85?1.78:1.80;
 const radius=wideDistance+(closeDistance-wideDistance)*e;
 const height=plan.offset.y+(.28-plan.offset.y)*e;
 const target=wideTarget.clone().lerp(closeTarget,e);
 const position=target.clone().add(V(Math.sin(az)*radius,height,Math.cos(az)*radius));
 const closePos=closeTarget.clone().addScaledVector(dir,closeDistance).add(V(0,.28,0));
 const view=closePos.clone().sub(closeTarget),dist=view.length();view.normalize();
 const sideVec=V(0,1,0).cross(view).normalize(),up=view.clone().cross(sideVec);
 let tan=0;
 // Skin landmarks plus clearance around the entire upper IAP silhouette
 // and Scion crown. Deliberately crop GRAFT's lower body in this close-up.
 const narrow=aspect<.85,marks=[[hero.clone().add(V(0,.55,0)),narrow?.29:.40],[stem,narrow?.22:.26],[scion,narrow?.23:.30]];
 for(const [center,r] of marks)for(const p of [V(r,0,0),V(-r,0,0),V(0,r,0),V(0,-r,0),V(0,0,r),V(0,0,-r)]){
  const q=center.clone().add(p).sub(closeTarget),d=Math.max(.40,dist-q.dot(view));
  tan=Math.max(tan,Math.abs(q.dot(sideVec))/d/Math.max(.30,aspect)/(narrow?.91:.83),Math.abs(q.dot(up))/d/.81);
 }
 const closeFov=Math.max(aspect<.85?39:35,Math.min(95,Math.atan(tan)*360/Math.PI+3));
 return {position,target,fov:plan.initialFov+(closeFov-plan.initialFov)*e,weight:k};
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
 const halfHeight=plan.large?1.00:.57,halfWidth=plan.large?.96:.40+(taunt?.point||0)*.035+(taunt?.thumb||0)*.06;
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
const IAP_TAUNT_ENVELOPE=[0,2,4,6,8,15,20,100,100,100,100,92,47,31,16,16,18,20,21,25,23,28,100,100,100,100,100,70,49,18,10,8,8,8,7,6,11,57,100,100,100,100,100,87,63,26,8,5,5,4,4,3,2,2,3,3,57,95,92,65,57,61,67,61,82,91,92,94,88,66,30,23,53,100,100,82,31,11,5,10,13,15,28,75,100,76,88,37,14,6,6,16,29,41,35,44,56,69,72,35,11,11,11,5,2,1,0,4,27,85,100,100,100,100,100,100,46,18,5,3,3,1,2,7,28,94,100,100,100,96,52,56,81,86,90,89,99,100,100,100,100,100,100,100,100,63,30,30,44,33,17,17,56,96,100,100,100,66,26,12,17,20,30,44,38,34,100,100,100,99,100,100,100,100,100,100,100,100,100,99,79,50,36,29,16,12,4,1,0,0,0,0,0];
// The actual 3.2s recording begins with three little "ha ha ha" laughs,
// then the words. The dialogue landmarks were estimated from a phonetic
// forced alignment against the original recording, refined against its
// actual voiced peaks and consonant/silence boundaries.
const IAP_VISEMES={
 REST:[0,0,0,0,0,0],M:[0,0,.04,1,0,0],TH:[.095,0,.10,0,.20,.45],
 AE:[.30,0,.22,0,0,0],AH:[.24,.045,.08,0,0,0],
 T:[.065,0,.13,0,.51,.12],S:[.065,0,.33,0,.82,0],
 W:[.085,.45,0,0,0,0],Y:[.085,0,.33,0,0,0],OO:[.19,.65,0,0,0,0],OH:[.25,.50,0,0,0,0],
 G:[.09,.02,.09,0,.10,.07],EH:[.29,0,.26,0,0,0],
 F:[.065,.03,.08,0,.76,0],R:[.13,.23,.02,0,0,.07],
 IH:[.16,0,.24,0,.06,0],N:[.06,0,.14,0,.22,.20],EE:[.18,0,.67,0,.09,0]
};
// Segment boundaries in seconds of the packaged victory taunt. Adjacent
// mouth targets overlap for about 35ms instead of holding or exaggerating
// an entire syllable. Use the REAL soundtrack envelope for the jaw.
const IAP_SPEECH_TRACK=[
 [.89,'REST'],[.940,'TH'],[1.018,'AE'],[1.159,'T'],[1.218,'S'],
 [1.320,'W'],[1.395,'AH'],[1.463,'T'],[1.535,'Y'],[1.600,'OO'],
 [1.680,'G'],[1.805,'EH'],[1.934,'T'],[1.990,'F'],[2.068,'OH'],
 [2.114,'R'],[2.169,'M'],[2.287,'EH'],[2.425,'S'],[2.533,'IH'],
 [2.588,'N'],[2.636,'W'],[2.670,'IH'],[2.705,'S'],[2.745,'M'],
 [2.793,'EE'],[3.095,'REST'],[3.2,'REST']
];
const iapSpeechEase=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function sampleIAPTauntFace(seconds){
 const empty={jaw:0,round:0,spread:0,seal:0,teeth:0,tongue:0,blink:0,smile:0};
 // A full quiet beat at the end, looking at the orbiting camera.
 if(seconds>=IAP_TAUNT_DURATION){
  const t=seconds-IAP_TAUNT_DURATION;
  return {...empty,smile:.35*iapSpeechEase(t/.22),blink:iapSpeechEase((t-.28)/.075)*(1-iapSpeechEase((t-.395)/.15))};
 }
 if(seconds<0)return empty;
 const frame=seconds*60,j=Math.floor(frame),f=frame-j,amp=((IAP_TAUNT_ENVELOPE[j]||0)*(1-f)+(IAP_TAUNT_ENVELOPE[j+1]||0)*f)/100;
 // Let the laugh just bounce a little open/closed with its actual three
 // audible bursts. No word consonants, forced round lips, or exaggerated AH.
 if(seconds<.89){
  const lift=iapSpeechEase((seconds-.045)/.06)*(1-iapSpeechEase((seconds-.80)/.09));
  return {...empty,jaw:.16*amp*lift,smile:.27*lift,spread:.07*amp*lift};
 }
 let i=0;while(i<IAP_SPEECH_TRACK.length-2&&seconds>=IAP_SPEECH_TRACK[i+1][0])i++;
 const a=IAP_SPEECH_TRACK[i],b=IAP_SPEECH_TRACK[i+1];
 let p=IAP_VISEMES[a[1]];
 const atStart=seconds-a[0],atEnd=b[0]-seconds;
 // Coarticulate around boundaries, but don't force a vowel in gaps.
 const blend=(from,to,u)=>from.map((v,k)=>v+(to[k]-v)*u);
 if(i>0&&atStart<.018)p=blend(IAP_VISEMES[IAP_SPEECH_TRACK[i-1][1]],p,.5+.5*iapSpeechEase(atStart/.018));
 else if(atEnd<.018)p=blend(p,IAP_VISEMES[b[1]],.5*(1-iapSpeechEase(atEnd/.018)));
 const active=.35+.65*amp;
 return {...empty,jaw:p[0]*active*(1-p[3]),round:p[1]*(.82+.18*amp),spread:p[2]*(.88+.12*amp),seal:p[3],teeth:p[4],tongue:p[5]};
}
function sampleIAPTauntJaw(seconds){return sampleIAPTauntFace(seconds).jaw}
function sampleIAPThumb(seconds){
 const t=Math.max(0,Math.min(1,(seconds-2.57)/.215));return t*t*(3-2*t);
}
function sampleIAPTaunt(age){
 const t=Math.max(0,(age-DUEL_FINISH.celebrate)/60);
 const e=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
 const walk=e((t-1.48)/.78),gait=e((t-1.48)/.17)*(1-e((t-2.08)/.20));
 const point=e((t-1.84)/.32);
 return {time:t,advance:.34*walk,blend:e((t-1.42)/.30),walkPhase:(t-1.48)*Math.PI*2/0.43,gait,point,thumb:sampleIAPThumb(t-IAP_TAUNT_START),
  face:sampleIAPTauntFace(t-IAP_TAUNT_START),jaw:sampleIAPTauntJaw(t-IAP_TAUNT_START),accent:.50+.50*Math.sin((t-IAP_TAUNT_START)*5.4),speaking:t>=IAP_TAUNT_START&&t<IAP_TAUNT_START+IAP_TAUNT_DURATION};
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
