const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../scripts',f),'utf8');
const client=vm.runInNewContext(read('combat.js')+'\n;({createDuelEngine,DUEL_VER,validateDuelSnapshot,interpolateDuel})');
const server=require('../server/engine.cjs');
const rig=vm.runInNewContext(read('three-orbit.js')+'\n'+read('graft-presentation.js')+'\n;({THREE,sampleGraftTaunt,sampleGraftScionShot,inflateIAPForBloom,createBloomTentacles,bloomRootPath,bloomVisual})');
const step=(e,n)=>{for(let i=0;i<n;i++)e.step()};
function begin(e,hold=true){step(e,180);const g=e.state.players.graft,p=e.state.players.iap;g.x=.55;g.yaw=-Math.PI/2;p.x=-.55;p.yaw=Math.PI/2;e.setInput('graft',{special:hold});assert(e.attack('graft','bloom'));for(let i=0;i<150&&!e.state.bloom;i++)e.step();assert.equal(e.state.bloom.stage,'hold');}
for(const [name,engine] of [['browser',client],['server',server]]){
 test(name+' Full Bloom held squeeze inflates, drains more health, and Guard escapes even during the grab',()=>{
  const e=engine.createDuelEngine();begin(e);const p=e.state.players.iap,b=e.state.bloom;assert.equal(p.hp,76);const anchor=[p.x,p.z];
  step(e,80);assert(b.pressure>0&&b.pressure<1);assert(p.hp<76);e.setInput('iap',{x:1,z:1});step(e,60);assert.deepEqual([p.x,p.z],anchor);assert(b.pressure>.6);
  e.setInput('iap',{guard:true});step(e,1);assert.equal(b.stage,'release');assert(b.escaped);const hp=p.hp;step(e,35);assert.equal(e.state.bloom,null);assert.equal(p.hp,hp);assert.equal(e.state.players.graft.move,null);assert(engine.validateDuelSnapshot(e.snapshot()));
 });
 test(name+' Full Bloom tap, release and training guard',()=>{
  const e=engine.createDuelEngine({practiceFighter:'graft'});begin(e,false);step(e,70);assert.equal(e.state.bloom,null);assert.equal(e.state.players.iap.hp,76);
  e.newRound();begin(e,true);step(e,48);assert(e.counterPractice());step(e,1);assert(e.state.bloom.escaped);step(e,40);assert.equal(e.state.bloom,null);e.newRound();assert.equal(e.state.bloom,null);
 });
}
test('browser and server stay synchronized for a sustained lethal Bloom',()=>{
 const a=client.createDuelEngine({practiceFighter:'graft'}),b=server.createDuelEngine({practiceFighter:'graft'});
 begin(a);begin(b);for(let i=0;i<900;i++){a.step();b.step();assert.equal(JSON.stringify(a.snapshot()),JSON.stringify(b.snapshot()));if(a.state.phase==='knockout')break}
 assert.equal(a.state.winner,'graft');assert.equal(a.state.bloom,null);assert.equal(a.state.players.iap.hp,0);
});
test('mouth visemes follow speech and close-up follows real scion position',()=>{
 const {THREE:T,sampleGraftTaunt:f,sampleGraftScionShot:shot}=rig,V=(x,y,z)=>new T.Vector3(x,y,z);
 assert.equal(f(0).fold,0);assert.equal(f(.6).fold,1);assert.equal(f(1.5).bow,1);assert.equal(f(2.1).close,1);assert.equal(f(6.4).jaw,0);
 assert(Array.from({length:100},(_,i)=>f(2.1+i*.03).jaw).some(v=>v>.3));
 const frame={position:V(0,2,3),target:V(0,1.5,0),fov:45},head=V(.2,1.83,.59),front=V(0,0,1);
 for(const aspect of [.5625,1.78]){const close=shot(T,frame,head,front,aspect,2.3);assert(close.target.distanceTo(head)<.03);assert(close.position.distanceTo(head)<.80);}
});
test('three roots tighten around the torso, only the head inflates and feet stay fixed',()=>{
 const {THREE:T,bloomRootPath,path:unused,inflateIAPForBloom,createBloomTentacles,bloomVisual}=rig,V=(x,y,z)=>new T.Vector3(x,y,z);
 const original=new Float32Array([.1,.04,0,.22,.4,.13,.2,.84,.12]),a=original.slice(),b=original.slice();
 inflateIAPForBloom(a,V(0,0,1),.2,1,1);inflateIAPForBloom(b,V(0,0,1),1,1,1);
 assert.equal(a[0],original[0]);assert.equal(b[1],original[1]);assert(b[3]<a[3]&&b[6]>a[6]);assert(b.every(Number.isFinite));
 for(let i=0;i<3;i++){const curve=bloomRootPath(T,V(.55,0,0),V(-.55,0,0),Math.PI/2,i,.8);assert(curve.getPoint(1).y>.57);assert(curve.getPoint(0).y<.05);}
 const scene=new T.Scene(),roots=createBloomTentacles(T,scene),s={players:{iap:{x:-.55,z:0,yaw:Math.PI/2},graft:{x:.55,z:0,yaw:-Math.PI/2}},bloom:{stage:'hold',stageTick:90,heldTicks:90,pressure:.5}};
 roots.update(s);assert(roots.group.visible);assert.equal(roots.group.children.length,3);for(const m of roots.group.children)assert(m.geometry.attributes.position.array.every(Number.isFinite));roots.update({...s,bloom:null});assert(!roots.group.visible);
});
