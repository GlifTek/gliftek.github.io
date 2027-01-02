const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto'),path=require('node:path');
const root=path.join(__dirname,'../'),read=f=>fs.readFileSync(path.join(root,'scripts',f),'utf8');
const dojo=read('dojo.js'),slice=(a,b)=>dojo.slice(dojo.indexOf(a),dojo.indexOf(b,dojo.indexOf(a)));
const bytes=zlib.gunzipSync(fs.readFileSync(path.join(root,'models/graft.mesh.gz'))),graftBytes=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const script=[read('three-orbit.js'),read('combat.js'),read('graft-idle-v2.js'),read('ko-presentation.js'),read('graft-presentation.js'),`
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const scene=new THREE.Scene();let graftFinish=null,ambushGraft=null,graftBloom=null,versusGraftStep=0,versusGraftPhase=0;
const createGraftEffects=()=>{},gunzip=()=>Promise.resolve(graftBytes);
`,slice('const GD=','let gFx,gFxTime'),slice('function vGraftFloor','const stemContact='),`
async function init(){await loadGraft();duelControl='graft'}
function pose(t,version,move=null){
 graftIdle=t;graftIdleVersion=version;graftAction=move;gPose(0);
 const arms=graftRig.arms.map(a=>rootLocal(a.wrist).toArray()),feet=graftRig.legs.map(a=>rootLocal(a.ankle).toArray());
 return {arms,feet,hip:rootLocal(graftRig.pelvis).toArray(),head:graftRig.head.rotation.toArray().slice(0,3),floor:vGraftFloor()};
}
;({init,pose,sampleGraftIdleV2,GRAFT_IDLE_V2_FRAMES,createDuelEngine})
`].join('\n');
const a=vm.runInNewContext(script,{console,graftBytes,document:{querySelectorAll:()=>[]}});
test('73 captured samples from the actual deployed idle clip are periodic and vary across the loop',()=>{
 const hash=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'animations/idle.motion.gz'))).digest('hex');
 assert(read('graft-idle-v2.js').includes(hash));assert.equal(a.GRAFT_IDLE_V2_FRAMES.length,73);
 assert.deepEqual(a.sampleGraftIdleV2(0),a.sampleGraftIdleV2(3));assert.notDeepEqual(a.sampleGraftIdleV2(0),a.sampleGraftIdleV2(1.2));
 assert(a.GRAFT_IDLE_V2_FRAMES.every(f=>f.length===30&&f.every(Number.isFinite)));
});
test('real Graft has differentiated mocap body and fists, planted ankles, and unchanged attack poses',async()=>{
 await a.init();const rest=a.pose(0,'mocap'),later=a.pose(1.2,'mocap'),old=a.pose(1.2,'original');
 assert.notDeepEqual(rest.hip,later.hip);assert.notDeepEqual(old.arms,later.arms);
 let lo=Infinity,hi=-Infinity;
 for(let i=0;i<=72;i++){const p=a.pose(i/24,'mocap');
  assert(p.arms.flat().every(Number.isFinite));for(let k=0;k<2;k++)assert(Math.hypot(...p.feet[k].map((x,j)=>x-rest.feet[k][j]))<.025);
  lo=Math.min(lo,p.floor);hi=Math.max(hi,p.floor);
 }
 assert(lo>-.04&&hi<.06,JSON.stringify({lo,hi}));
 const move={name:'thorn',time:.65};assert.deepEqual(a.pose(.2,'mocap',move),a.pose(.2,'original',move));
 console.log('Graft mocap floor range:',lo,hi);
});
test('both engines begin and rematch two steps wider in training and online',()=>{
 const server=require('../server/engine.cjs');
 for(const e of [a,server])for(const own of [null,'iap','graft']){
  const engine=e.createDuelEngine({practiceFighter:own}),d=own?.90:1.47;
  const check=()=>{assert.equal(engine.state.players.iap.x,-d);assert.equal(engine.state.players.graft.x,d);assert.equal(engine.state.phase,'countdown')};
  check();engine.state.players.iap.x=0;engine.newRound();check();
 }
});
