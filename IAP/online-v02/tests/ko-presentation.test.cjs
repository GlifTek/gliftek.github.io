const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../scripts/',name),'utf8');
const {THREE,createGraftKOShot,sampleGraftKOShot,createAmbushCloseShot,sampleAmbushCloseShot,createWinnerShot,sampleWinnerShot,createVictoryConfetti,sampleIAPTaunt,sampleIAPThumb,sampleIAPTauntJaw,sampleIAPTauntFace,IAP_TAUNT_START,IAP_TAUNT_DURATION,DUEL_FINISH}=vm.runInNewContext([read('three-orbit.js'),read('combat.js'),read('ko-presentation.js'),';({THREE,createGraftKOShot,sampleGraftKOShot,createAmbushCloseShot,sampleAmbushCloseShot,createWinnerShot,sampleWinnerShot,createVictoryConfetti,sampleIAPTaunt,sampleIAPThumb,sampleIAPTauntJaw,sampleIAPTauntFace,IAP_TAUNT_START,IAP_TAUNT_DURATION,DUEL_FINISH})'].join('\n'),{console});
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const graft={x:.55,z:0,yaw:-Math.PI/2},iap={x:-.55,z:0,yaw:Math.PI/2};
const bounds=(center,r)=>[V(r,0,0),V(-r,0,0),V(0,r,0),V(0,-r,0),V(0,0,r),V(0,0,-r)].map(p=>p.add(center));
function setup(aspect){
 const c=new THREE.PerspectiveCamera(aspect<1?64:42,aspect,.05,40),t=V(0,1.14,0);c.position.set(.75,2.63,4.98);c.lookAt(t);
 return {c,t,plan:createGraftKOShot(THREE,c,t,graft,iap,aspect)};
}
function points(age){
 const iapCenter=V(iap.x,.56,0),graftCenter=V(graft.x+(age>=55?1:0),age>=120?.50:1.9,0);
 const heroBounds=bounds(iapCenter,.45);return {iapCenter,graftCenter,bounds:[...heroBounds,...bounds(graftCenter,.85)],heroBounds};
}
test('KO camera begins at the current view, pans left, then orbits to the falling side',()=>{
 const {c,t,plan}=setup(16/9),f=age=>sampleGraftKOShot(THREE,plan,age,points(age),c.aspect);
 assert(f(0).position.distanceTo(c.position)<1e-9);assert(f(0).target.distanceTo(t)<1e-9);assert.equal(f(0).fov,c.fov);
 assert(f(14).position.x<c.position.x-.3);
 const pos=f(55).position;
 assert(pos.clone().sub(plan.pivot).dot(plan.back)>4);
 assert(Math.abs(pos.clone().sub(plan.pivot).dot(plan.side))>2);
 assert(pos.distanceTo(points(55).graftCenter)<pos.distanceTo(points(55).iapCenter));
 assert(f(120).position.distanceTo(pos)<1e-9,'hold for landing');
 assert(f(DUEL_FINISH.celebrate).position.distanceTo(pos)<1e-9,'hold until victory');
 assert(f(220).position.distanceTo(points(220).iapCenter)<f(120).position.distanceTo(points(220).iapCenter));
});
test('camera stays finite in portrait and landscape, then frames IAP during the victory',()=>{
 for(const aspect of [9/16,16/9]){
  const {c,plan}=setup(aspect);
  for(let a=0;a<=DUEL_FINISH.end;a+=5){
   const p=points(a),f=sampleGraftKOShot(THREE,plan,a,p,aspect);
   assert([...f.position.toArray(),...f.target.toArray(),f.fov].every(Number.isFinite));
   assert(f.fov>=38&&f.fov<=104);
   c.position.copy(f.position);c.lookAt(f.target);c.fov=f.fov;c.updateProjectionMatrix();c.updateMatrixWorld(true);
   if(a>=210)for(const v of p.heroBounds){const q=v.clone().project(c);assert(Math.abs(q.x)<1&&Math.abs(q.y)<1);}
  }
 }
});
test('confetti is emitted only during the victory, for either fighter, and clears on rematch',()=>{
 const scene=new THREE.Scene(),fx=createVictoryConfetti(THREE,scene);
 const s={phase:'knockout',finish:{age:DUEL_FINISH.celebrate-1},winner:'iap',players:{iap,graft}};
 const M=new THREE.Matrix4(),p=V(0,0,0),q=new THREE.Quaternion(),scale=V(0,0,0);
 assert.equal(fx.mesh.visible,false);fx.update(s);assert.equal(fx.mesh.visible,false);
 for(const winner of ['iap','graft']){
  s.winner=winner;s.finish.age=DUEL_FINISH.celebrate+60;fx.update(s);
  assert.equal(fx.mesh.visible,true);let shown=0;
  for(let i=0;i<fx.mesh.count;i++){fx.mesh.getMatrixAt(i,M);M.decompose(p,q,scale);if(scale.x>0){shown++;assert(p.y>0);assert([...p.toArray(),...scale.toArray()].every(Number.isFinite));}}
  assert(shown>10);
 }
 s.phase='over';fx.update(s);assert.equal(fx.mesh.visible,false);
 s.phase='fight';s.finish=null;fx.update(s);assert.equal(fx.mesh.visible,false);
});

test('both winners get a distinct face-first camera cut and a slow 24-degree orbit',()=>{
 for(const winner of ['iap','graft'])for(const aspect of [9/16,16/9]){
  const {c,t}=setup(aspect),hero=winner==='iap'?iap:graft;
  const shot=createWinnerShot(THREE,c,t,hero,winner,aspect);
  const first=sampleWinnerShot(THREE,shot,DUEL_FINISH.celebrate,aspect);
  const last=sampleWinnerShot(THREE,shot,DUEL_FINISH.end,aspect);
  const center=V(hero.x,0,hero.z),dir=first.position.clone().sub(center);dir.y=0;dir.normalize();
  assert(dir.dot(V(Math.sin(first.yaw),0,Math.cos(first.yaw)))>.999);
  assert(first.position.distanceTo(center)<c.position.distanceTo(center));
  assert(Math.abs(Math.abs(last.az-first.az)-24*Math.PI/180)<1e-8);
  assert(Math.abs(last.yaw+last.lookYaw-last.az)<1e-10,'head points at lens');
  const width=winner==='iap'?.40:.96,height=winner==='iap'?.57:1.0;
  for(let a=DUEL_FINISH.celebrate;a<=DUEL_FINISH.end;a+=12){
   const f=sampleWinnerShot(THREE,shot,a,aspect);
   c.position.copy(f.position);c.lookAt(f.target);c.fov=f.fov;c.updateProjectionMatrix();c.updateMatrixWorld(true);
   const side=V(Math.cos(f.az),0,-Math.sin(f.az));
   for(const x of [-width,width])for(const y of [-height,height]){
    const p=f.target.clone().addScaledVector(side,x).add(V(0,y,0)).project(c);
    assert(Math.abs(p.x)<1&&Math.abs(p.y)<1, winner+' camera framing '+aspect);
   }
  }
 }
});

test('IAP approaches, points, then retracts his index and points his thumb at himself on the final word',()=>{
 const at=t=>sampleIAPTaunt(DUEL_FINISH.celebrate+60*t);
 assert.equal(at(1).advance,0);assert.equal(at(1).point,0);
 assert(at(1.9).advance>0);assert.equal(at(IAP_TAUNT_START+.2).point,1);
 assert.equal(sampleIAPThumb(2.40),0);assert(sampleIAPThumb(2.69)>.45);
 assert.equal(sampleIAPThumb(2.8),1);assert.equal(at(5.6).thumb,1);
 assert(at(3).speaking);assert(!at(5.7).speaking);
 assert.equal(sampleIAPTauntJaw(-.01),0);assert.equal(sampleIAPTauntJaw(IAP_TAUNT_DURATION),0);
 assert(Array.from({length:180},(_,i)=>sampleIAPTauntJaw(i/60)).some(x=>x>.22));
 assert(IAP_TAUNT_START+IAP_TAUNT_DURATION<(DUEL_FINISH.end-DUEL_FINISH.celebrate)/60);
});
test('original articulated hand supports distinct pointing-index and closed-index thumb poses',()=>{
 const load=n=>{const b=require('node:zlib').gunzipSync(fs.readFileSync(path.join(__dirname,'../animations',n)));
  return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
 const point=load('iap-point-hand.f32.gz'),thumb=load('iap-thumb-hand.f32.gz');
 assert.equal(point.length,thumb.length);assert.equal(point.length,9+2121*4);
 assert(point.every(Number.isFinite)&&thumb.every(Number.isFinite));
 assert.deepEqual(Array.from(point.slice(0,3)),Array.from(thumb.slice(0,3)));
 let indexRetracted=0,thumbExtended=0;
 for(let i=9;i<point.length;i+=4){
  const p=V(point[i],point[i+1],point[i+2]),t=V(thumb[i],thumb[i+1],thumb[i+2]);
  const indexTip=V(...point.slice(6,9)),thumbTip=V(...thumb.slice(6,9));
  if(p.distanceTo(indexTip)<.022&&t.distanceTo(indexTip)>.035)indexRetracted++;
  if(t.distanceTo(thumbTip)<.022&&p.distanceTo(thumbTip)>.02)thumbExtended++;
 }
 assert(indexRetracted>5);assert(thumbExtended>5);
});

test('acoustic laugh bursts are gentle and separate from the aligned spoken phonemes',()=>{
 const f=sampleIAPTauntFace;
 for(const t of [.14,.40,.66]){
  const x=f(t);assert(x.jaw>.09&&x.jaw<=.17);assert.equal(x.round,0);assert.equal(x.teeth,0);assert(x.smile>.2);
 }
 for(const t of [.30,.53,.85])assert(f(t).jaw<.055,'mouth rests between laughs');
 assert(f(.978).tongue>.3,'first spoken TH follows laughter');
 assert(f(1.64).round>.5&&f(1.64).jaw>.10,'rounded you');
 assert(f(2.09).round>.35,'rounded for');
 assert(f(1.27).teeth>.7&&f(1.27).jaw<.09,'sibilant');
 assert(f(2.77).seal>.9&&f(2.77).jaw<.02,'closed M');
 assert(f(2.98).spread>.55&&f(2.98).jaw>.10,'final EE');
 assert.equal(f(3.57).blink,1);assert.equal(f(3.57).jaw,0);
 assert.equal(f(4.1).blink,0);assert(f(4.1).smile>.2);
 assert((DUEL_FINISH.end-DUEL_FINISH.celebrate)/60-IAP_TAUNT_START-IAP_TAUNT_DURATION>=1);
 const at=t=>sampleIAPTaunt(DUEL_FINISH.celebrate+60*t);
 assert.equal(at(6.5).point,1);assert.equal(at(6.5).thumb,1);
 for(let t=-.1;t<4.5;t+=.01)assert(Object.values(f(t)).every(x=>Number.isFinite(x)&&x>=0&&x<=1));
});
test('stem chomp shot dollies over halfway toward the mouth, retains side and returns to wide shot',()=>{
 for(const aspect of [9/16,16/9])for(const yaw of [0,1.4,Math.PI])for(const side of [-1,1]){
  const facing=V(Math.sin(yaw),0,Math.cos(yaw)),right=V(facing.z,0,-facing.x),target=V(0,1.3,0);
  const camera=new THREE.PerspectiveCamera(42,aspect,.05,40);camera.position.copy(target).addScaledVector(right,4.5*side).add(V(0,.42,0));camera.lookAt(target);
  const plan=createAmbushCloseShot(THREE,camera,target,facing);assert.equal(plan.reverse,side===-1);
  const stem=V(0,1.87,0),scion=V(0,2.13,.12),iap=V(0,1.21,-.23);
  const f=k=>sampleAmbushCloseShot(THREE,plan,stem,scion,iap,facing,target,aspect,k);
  assert(f(0).position.distanceTo(camera.position)<1e-8);assert(f(0).target.distanceTo(target)<1e-8);
  const close=f(1);assert(close.position.distanceTo(close.target)<camera.position.distanceTo(target)*.48);
  assert(close.position.clone().sub(close.target).dot(right)>1.5);
  assert(close.target.distanceTo(stem)<.5);assert(close.fov<96);
  const c=new THREE.PerspectiveCamera(close.fov,aspect,.05,40);c.position.copy(close.position);c.lookAt(close.target);c.updateMatrixWorld(true);
  for(const point of [stem,scion,iap.clone().add(V(0,.75,0))]){
   const p=point.clone().project(c);assert(Math.abs(p.x)<.9&&Math.abs(p.y)<.9);
  }
  for(let k=0;k<=1;k+=.025)assert(f(k).position.toArray().every(Number.isFinite));
 }
});
