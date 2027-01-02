const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../scripts',n),'utf8');
const {THREE,DUEL_FINISH,createDuelEngine,createRoundSideShot,arcadeFightBanner,arcadeAnnouncerCue,IAP_TAUNT_START,IAP_TAUNT_DURATION}=vm.runInNewContext([read('three-orbit.js'),read('combat.js'),read('ko-presentation.js'),';({THREE,DUEL_FINISH,createDuelEngine,createRoundSideShot,arcadeFightBanner,arcadeAnnouncerCue,IAP_TAUNT_START,IAP_TAUNT_DURATION})'].join('\n'),{console});
test('each mode opens true side-on, with both full fighters framed left and right',()=>{
 for(const practiceFighter of [null,'iap','graft'])for(const aspect of [9/16,16/9,21/9,.45]){
  const s=createDuelEngine({practiceFighter}).state;
  const frame=createRoundSideShot(THREE,s.players,aspect);
  const axis=new THREE.Vector3(s.players.graft.x-s.players.iap.x,0,s.players.graft.z-s.players.iap.z);
  const view=frame.position.clone().sub(frame.target);
  assert(Math.abs(view.dot(axis))<1e-8);
  assert(view.z>0&&view.y<.5);
  const c=new THREE.PerspectiveCamera(frame.fov,aspect,.05,40);
  c.position.copy(frame.position);c.lookAt(frame.target);c.updateMatrixWorld(true);
  const left=new THREE.Vector3(s.players.iap.x,1,0).project(c),right=new THREE.Vector3(s.players.graft.x,1,0).project(c);
  assert(left.x<0&&right.x>0);
  for(const p of Object.values(s.players))for(const x of [-.66,.66])for(const z of [-.51,.51])for(const y of [0,p.id==='iap'?1.92:2.58]){
   const v=new THREE.Vector3(p.x+x,y,p.z+z).project(c);
   assert(Math.abs(v.x)<.99&&Math.abs(v.y)<.99,'entire actor bounds fit '+aspect);
  }
 }
});
test('fight and victory announcements follow the visible game phases',()=>{
 const e=createDuelEngine();for(let i=0;i<179;i++){assert.equal(arcadeAnnouncerCue(e.state),null);e.step()}
 assert.equal(arcadeAnnouncerCue(e.state),null);e.step();
 assert(arcadeFightBanner(e.state));assert.equal(arcadeAnnouncerCue(e.state),'announceFight');
 for(let i=0;i<72;i++)e.step();assert.equal(arcadeAnnouncerCue(e.state),null);
 for(const [winner,cue] of [['iap','announceIAP'],['graft','announceGraft'],['draw',null]]){
  assert.equal(arcadeAnnouncerCue({phase:'knockout',winner,finish:{age:DUEL_FINISH.celebrate-1}}),null);
  assert.equal(arcadeAnnouncerCue({phase:'knockout',winner,finish:{age:DUEL_FINISH.celebrate}}),cue);
  assert.equal(arcadeAnnouncerCue({phase:'over',winner}),cue);
 }
});
test('announcer waits for audio readiness, plays once and ducks/restores the preference-aware mix',()=>{
 const starts=[],g=()=>({gain:{value:0,setTargetAtTime(v){this.value=v}}});
 const audioCtx={state:'suspended',currentTime:1,createBufferSource(){return {connect(g){this.bus=g},start(){starts.push(this)},stop(){this.onended?.()}}}};
 const musicGain=g(),fxGain=g(),announcerGain=g(),fxBuffers={};
 const dojo=read('dojo.js');
 const source=dojo.slice(dojo.indexOf('function applyAudioMix('),dojo.indexOf('function playFX('));
 const api=vm.runInNewContext('let soundOn=true,musicOn=true,announcerSource=null,announcerPlayed=new Set();\n'+source+'\n;({updateAnnouncer,stopAnnouncer,applyAudioMix,setSound:x=>soundOn=x,setMusic:x=>musicOn=x,reset:()=>announcerPlayed.clear()})',{audioCtx,musicGain,fxGain,announcerGain,fxBuffers,arcadeAnnouncerCue,console});
 const fight={phase:'fight',tick:180};
 api.updateAnnouncer(fight);assert.equal(starts.length,0);
 audioCtx.state='running';api.updateAnnouncer(fight);assert.equal(starts.length,0);
 fxBuffers.announceFight={duration:1.4};api.updateAnnouncer(fight);api.updateAnnouncer(fight);
 assert.equal(starts.length,1);assert.equal(starts[0].bus,announcerGain);
 assert.equal(musicGain.gain.value,.065);assert.equal(fxGain.gain.value,.4);
 starts[0].onended();assert.equal(musicGain.gain.value,.27);assert.equal(fxGain.gain.value,.86);
 api.updateAnnouncer(fight);assert.equal(starts.length,1);
 const win={phase:'knockout',winner:'graft',finish:{age:DUEL_FINISH.celebrate}};
 fxBuffers.announceGraft={duration:1.8};api.updateAnnouncer(win);assert.equal(starts.length,2);
 api.setMusic(false);api.setSound(false);api.applyAudioMix();assert.equal(announcerGain.gain.value,0);assert.equal(fxGain.gain.value,0);assert.equal(musicGain.gain.value,0);
 api.stopAnnouncer();api.reset();api.setSound(true);api.updateAnnouncer(fight);assert.equal(starts.length,3);assert.equal(musicGain.gain.value,0);
});
test('all three packaged voice files are mapped and nonempty',()=>{
 const dojo=read('dojo.js');
 for(const name of ['fight','iap','graft']){
  const f='announce-'+name+'.mp3';
  assert(dojo.includes('"assets/'+f+'":"online-v02/audio/'+f+'?v='+(name==='graft'?'graft-phonemes3':'arcade-hud2')+'"'));
  assert(fs.statSync(path.join(__dirname,'../audio',f)).size>(name==='fight'?1500:5000));
 }
});

test('IAP taunt on the voice bus follows the announcer, plays once, then restores the mix',()=>{
 const starts=[],g=()=>({gain:{value:0,setTargetAtTime(v){this.value=v}}});
 const audioCtx={state:'running',currentTime:1,createBufferSource(){return {connect(g){this.bus=g},start(){starts.push(this)},stop(){this.onended?.()}}}};
 const musicGain=g(),fxGain=g(),announcerGain=g(),fxBuffers={announceIAP:{duration:1.39},iapTaunt:{duration:3.2}};
 const dojo=read('dojo.js'),source=dojo.slice(dojo.indexOf('function applyAudioMix('),dojo.indexOf('function playFX('));
 const api=vm.runInNewContext('let soundOn=true,musicOn=true,announcerSource=null,announcerPlayed=new Set();\n'+source+'\n;({updateAnnouncer,updateIAPTaunt,stopAnnouncer})',{audioCtx,musicGain,fxGain,announcerGain,fxBuffers,arcadeAnnouncerCue,DUEL_FINISH,IAP_TAUNT_START,IAP_TAUNT_DURATION,console});
 const s={phase:'knockout',winner:'iap',finish:{age:DUEL_FINISH.celebrate}};
 api.updateAnnouncer(s);assert.equal(starts.length,1);
 s.finish.age+=Math.ceil(60*IAP_TAUNT_START);api.updateIAPTaunt(s);assert.equal(starts.length,1);
 starts[0].onended();api.updateIAPTaunt(s);api.updateIAPTaunt(s);assert.equal(starts.length,2);
 assert.equal(starts[1].buffer,fxBuffers.iapTaunt);assert.equal(starts[1].bus,announcerGain);
 assert.equal(musicGain.gain.value,.065);starts[1].onended();assert.equal(musicGain.gain.value,.27);
 api.updateIAPTaunt(s);assert.equal(starts.length,2);
 assert(fs.statSync(path.join(__dirname,'../audio/iap-victory-taunt.mp3')).size>20000);
});
