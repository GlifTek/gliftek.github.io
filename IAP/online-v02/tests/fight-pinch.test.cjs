const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
const dojo=read('scripts/dojo.js'),css=read('styles/dojo.css');
const {THREE,OrbitControls,FIGHT_MIN_DISTANCE,fightLensReferencePosition,landscapeFightTopLimit,landscapeCombatTargetY,landscapeCombatFov}=vm.runInNewContext(
 [read('scripts/three-orbit.js'),read('scripts/ko-presentation.js'),';({THREE,OrbitControls,FIGHT_MIN_DISTANCE,fightLensReferencePosition,landscapeFightTopLimit,landscapeCombatTargetY,landscapeCombatFov})'].join('\n'),{console});
function touchSurface(){
 const handlers=new Map();
 return {style:{},clientWidth:844,clientHeight:390,
  addEventListener(type,fn){if(!handlers.has(type))handlers.set(type,new Set());handlers.get(type).add(fn)},
  removeEventListener(type,fn){handlers.get(type)?.delete(fn)},
  getRootNode(){return this},setPointerCapture(){},releasePointerCapture(){},
  getBoundingClientRect(){return {left:0,top:0,width:844,height:390}},
  fire(type,id,x,y){for(const fn of [...(handlers.get(type)||[])])fn({pointerId:id,pointerType:'touch',pageX:x,pageY:y,clientX:x,clientY:y,preventDefault(){}})}
 };
}
test('real OrbitControls pinch reaches half the previous minimum and the auto lens does not cancel it',()=>{
 const el=touchSurface(),cam=new THREE.PerspectiveCamera(42,844/390,.05,40),controls=new OrbitControls(cam,el);
 controls.enablePan=false;controls.enableDamping=true;controls.zoomSpeed=.9;
 controls.minDistance=FIGHT_MIN_DISTANCE;controls.maxDistance=6.1;
 controls.target.set(0,1.1,0);cam.position.set(0,1.1,4.25);controls.update();
 const reference=controls.getDistance(),normal=cam.position.clone(),target=controls.target.clone();
 const points=[new THREE.Vector3(-.5,.2,0),new THREE.Vector3(.6,2.2,0)];
 const fov=landscapeCombatFov(THREE,normal,target,cam.aspect,points,50);
 assert.equal(FIGHT_MIN_DISTANCE,3*.5);
 el.fire('pointerdown',1,360,180);el.fire('pointerdown',2,440,180);
 el.fire('pointermove',1,140,180);el.fire('pointermove',2,680,180);
 el.fire('pointerup',1,140,180);el.fire('pointerup',2,680,180);
 assert(Math.abs(controls.getDistance()-FIGHT_MIN_DISTANCE)<1e-8);
 const fit=fightLensReferencePosition(cam.position,target,reference);
 assert(fit.distanceTo(normal)<1e-8);
 assert(Math.abs(landscapeCombatFov(THREE,fit,target,cam.aspect,points,50)-fov)<1e-8);
 cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 const close=points[1].clone().project(cam).y;
 const wide=new THREE.PerspectiveCamera(fov,cam.aspect,.05,40);wide.position.copy(normal);wide.lookAt(target);wide.updateMatrixWorld(true);
 assert(close>points[1].clone().project(wide).y*2.5,'pinch must visibly magnify the scene');
 el.fire('pointerdown',1,140,180);el.fire('pointerdown',2,680,180);
 el.fire('pointermove',1,320,180);el.fire('pointermove',2,480,180);
 el.fire('pointerup',1,320,180);el.fire('pointerup',2,480,180);
 assert(controls.getDistance()>3,'reverse pinch must zoom back out');
 controls.dispose();
 assert(dojo.includes('controls.minDistance=FIGHT_MIN_DISTANCE'));
 assert(dojo.includes("s.phase==='fight'?fightLensReferencePosition(camera.position,controls.target,fightCameraReferenceDistance):camera.position"));
});
test('short landscape screens reserve top space for toolbar and meters',()=>{
 const points=[new THREE.Vector3(0,0,0),new THREE.Vector3(0,2.2,0)];
 const top=landscapeFightTopLimit(390),desktop=landscapeFightTopLimit(936);
 assert(top<desktop&&desktop===.8);
 assert(landscapeCombatTargetY(points,top)>landscapeCombatTargetY(points,desktop));
 for(const height of [320,360,390,520,936]){
  const topLimit=landscapeFightTopLimit(height),target=new THREE.Vector3(0,landscapeCombatTargetY(points,topLimit),0);
  const position=target.clone().add(new THREE.Vector3(0,.42,4.25));
  const fov=landscapeCombatFov(THREE,position,target,844/height,points,53,topLimit);
  const camera=new THREE.PerspectiveCamera(fov,844/height,.05,40);camera.position.copy(position);camera.lookAt(target);camera.updateMatrixWorld(true);
  assert(points[1].clone().project(camera).y<=topLimit+1e-8);
  assert(points[0].clone().project(camera).y>=-.95);
 }
 assert(css.includes('top:max(36px,calc(env(safe-area-inset-top) + 35px))'));
 assert(css.includes('top:max(3px,calc(env(safe-area-inset-top) + 2px))'));
 assert(css.includes('left:max(7.2px,env(safe-area-inset-left)'));
 assert(css.includes('right:max(7.2px,env(safe-area-inset-right)'));
});
test('ghost controls apply only to the active fight, not countdown or cinematics',()=>{
 const classes=new Set(),controls={hidden:false},$=id=>id==='arena'?{classList:{toggle:(n,on)=>on?classes.add(n):classes.delete(n)}}:controls;
 const code=dojo.slice(dojo.indexOf('function applyMatchCinematic('),dojo.indexOf('function vResetPresentation('));
 const apply=vm.runInNewContext(code+';applyMatchCinematic',{$,DUEL_FINISH:{celebrate:150},DUEL_HZ:60});
 apply({phase:'countdown'});assert(!classes.has('fight-active')&&!controls.hidden);
 apply({phase:'fight'});assert(classes.has('fight-active')&&!controls.hidden);
 apply({phase:'knockout',winner:'graft',finish:{age:230}});assert(!classes.has('fight-active')&&controls.hidden);
 apply({phase:'over'});assert(!classes.has('fight-active')&&controls.hidden);
 apply(null);assert(!classes.has('fight-active')&&controls.hidden);
 assert(css.includes('#arena.fight-active .topbar .small-btn{opacity:.60}'));
 assert(css.includes('#arena.fight-active #match-controls button,'));
});
