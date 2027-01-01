const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../scripts/',name),'utf8');
const {THREE,createGraftKOShot,sampleGraftKOShot,createVictoryConfetti,DUEL_FINISH}=vm.runInNewContext([read('three-orbit.js'),read('combat.js'),read('ko-presentation.js'),';({THREE,createGraftKOShot,sampleGraftKOShot,createVictoryConfetti,DUEL_FINISH})'].join('\n'),{console});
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
