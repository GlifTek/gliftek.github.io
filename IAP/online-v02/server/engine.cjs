// Shared, serializable 60 Hz combat simulation. This is a provisional ruleset:
// damage, hit windows, ranges and movement values can all be replaced later.
const DUEL_HZ=60,DUEL_DT=1/DUEL_HZ,DUEL_VER=12;
// Each beat is authoritative, shared by local practice and the network simulation.
const DUEL_AMBUSH={climb:102,anticipate:90,bitePeriod:34,biteContact:19,release:40,counter:56};
const DUEL_BLOOM={minimum:24,pulse:42,release:34,inflate:180};
const DUEL_FINISH={hover:88,land:120,celebrate:150,end:546};
const DUEL_KO_SETTLED=DUEL_FINISH.land+18,DUEL_KO_IDLE=12;
const DUEL_MOVES={
 iap:{
  beam:    {duration:4.0,hit:[.98,2.71],range:2.65,cone:.49,damage:22,stun:.38,knock:.25},
  kick:    {duration:3.3334,hit:[.86,1.19],range:1.33,cone:.75,damage:13,stun:.30,knock:.20},
  flip:    {duration:2.50,hit:[1.45,1.97],range:1.47,cone:.81,damage:19,stun:.36,knock:.28,dash:.52},
  uppercut:{duration:3.6667,hit:[1.26,1.73],range:1.43,cone:.73,damage:21,stun:.43,knock:.32},
  ambush:  {duration:7.2,hit:[1.5,5.5],range:6.0,cone:Math.PI,damage:6,stun:.25,knock:0},
  quickkick:{duration:.30,hit:[.016,.075],range:1.48,cone:.75,damage:5,stun:.10,knock:.035},
  quickpunch:{duration:.30,hit:[.016,.075],range:1.43,cone:.73,damage:5,stun:.10,knock:.035}
 },
 graft:{
  twig:   {duration:.95,hit:[.28,.37],range:1.21,cone:.67,damage:7,stun:.17,knock:.10},
  thorn:  {duration:1.65,hit:[.60,.79],range:1.50,cone:.70,damage:13,stun:.27,knock:.23,dash:.16},
  crown:  {duration:1.65,hit:[.66,.87],range:1.70,cone:.72,damage:15,stun:.32,knock:.24},
  snare:  {duration:2.2,hit:[.89,1.20],range:1.82,cone:.95,damage:12,stun:.43,knock:.07},
  slam:   {duration:1.95,hit:[.92,1.11],range:1.55,cone:.95,damage:17,stun:.35,knock:.28},
  harvest:{duration:2.15,hit:[.60,.84],range:1.23,cone:.76,damage:19,stun:.46,knock:.18},
  bloom:  {duration:3.5,hit:[1.10,2.40],range:2.20,cone:1.15,damage:24,stun:.40,knock:.36}
 }
};
DUEL_MOVES.granny={quickpunch:{...DUEL_MOVES.iap.quickpunch},quickkick:{...DUEL_MOVES.iap.quickkick},kick:{...DUEL_MOVES.iap.kick},uppercut:{...DUEL_MOVES.iap.uppercut},
 backfist:{duration:70/36,hit:[15/36,22/36],range:1.53,cone:.93,damage:16,stun:.30,knock:.18},
 axekick:{duration:87/30,hit:[51/30,59/30],range:1.54,cone:.85,damage:24,stun:.42,knock:.28},
 capoeira:{duration:71/30,hit:[22/30,28/30],range:1.60,cone:1.05,damage:22,stun:.36,knock:.25},
 reversecrescent:{duration:95/30,hit:[41/30,48/30],range:1.70,cone:1.0,damage:25,stun:.44,knock:.30},
 taunt:{duration:161/30,hit:[0,0],range:0,cone:0,damage:0,stun:0,knock:0}
};
const duelCharacter=(s,id)=>s?.players?.[id]?.character||id;
const duelRoster=(a='iap',b='graft')=>{
 const valid=['iap','graft','granny'];if(!valid.includes(a)||!valid.includes(b)||a===b)return {iap:'iap',graft:'graft'};
 return a==='iap'||b==='iap'?{iap:'iap',graft:a==='iap'?b:a}:{iap:'granny',graft:'graft'};
};
const duelSlotMoves=(s,id)=>{
 const c=duelCharacter(s,id),m=DUEL_MOVES[c]||{};
 if(duelCharacter(s,'iap')==='iap'&&duelCharacter(s,'graft')==='graft')return m;
 const {ambush,bloom,...rest}=m;return rest;
};
const duelLimit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const duelEase=v=>{v=duelLimit(v,0,1);return v*v*(3-2*v)};
const duelIsQuick=m=>m==='quickkick'||m==='quickpunch';
const duelOther=id=>id==='iap'?'graft':'iap';
const duelName=(id,s)=>({iap:'IAP',graft:'GRAFT',granny:'GRANNY CLAWS'}[duelCharacter(s,id)]||'');
const duelMoveName=(id,m)=>({beam:'Arc Torrent',kick:'Whiplash',quickkick:'Quick Kick',quickpunch:'Quick Punch',flip:'Razor Cyclone',uppercut:'Titan Uppercut',ambush:'Scion Ambush',twig:'Twig Jab',thorn:'Thorn Reach',crown:'Crown Whip',snare:'Root Snare',slam:'Orchard Slam',harvest:'Harvest',bloom:'Full Bloom',backfist:'Backfist',axekick:'Axe Kick',capoeira:'Capoeira',reversecrescent:'Reverse Spin Crescent',taunt:'Taunt'}[m]||'Ready');
function duelCleanInput(v){
 const x=typeof v?.x==='number'&&Number.isFinite(v.x)?duelLimit(v.x,-1,1):0;
 const z=typeof v?.z==='number'&&Number.isFinite(v.z)?duelLimit(v.z,-1,1):0;
 const l=Math.max(1,Math.hypot(x,z));return {x:x/l,z:z/l,guard:v?.guard===true,special:v?.special===true};
}
function createDuelEngine({practiceFighter=null,characters=null}={}){
 const roster=characters?duelRoster(characters.iap,characters.graft):duelRoster();
 // Training has one controlled fighter and an anchored, defenseless opponent.
 const practice=Object.hasOwn(DUEL_MOVES,practiceFighter)?practiceFighter:null;
 const target=practice?duelOther(practice):null;
 const input={iap:{x:0,z:0,guard:false},graft:{x:0,z:0,guard:false}};
 const commands={iap:null,graft:null};
 let S,serial=0,eventSerial=0,round=0;
 function newRound(){
  round++;commands.iap=commands.graft=null;input.iap=duelCleanInput(null);input.graft=duelCleanInput(null);
  const make=(id,x,yaw)=>({id,character:roster[id],x,z:0,yaw,hp:100,vx:0,vz:0,guard:false,stun:0,move:null,moveTick:0,moveId:0,hit:false,flash:0,step:0});
  // Add one walking step on either side of the center (two total).
  const startDistance=practice ? .90 : 1.47;
  S={v:DUEL_VER,round,tick:0,phase:'countdown',count:180,remaining:90*DUEL_HZ,winner:null,ambush:null,bloom:null,finish:null,players:{iap:make('iap',-startDistance,Math.PI/2),graft:make('graft',startDistance,-Math.PI/2)},events:[]};
  return S;
 }
 function pushEvent(e){S.events.push({...e,id:++eventSerial,tick:S.tick});if(S.events.length>12)S.events.shift()}
 function setInput(id,v){if(Object.hasOwn(input,id))input[id]=duelCleanInput(id===target?null:v)}
 function attack(id,m){
  if(S.ambush||S.bloom||id===target||!Object.hasOwn(S.players,id)||!Object.hasOwn(duelSlotMoves(S,id),m)||S.phase!=='fight')return false;
  // Quick B accepts one buffered re-tap during recovery, never an unlimited
  // queue, and never restarts mid-air or overrides another power.
  const p=S.players[id];if(p.guard||p.stun>0||commands[id]||input[id].guard)return false;
  if(p.move&&!(duelIsQuick(p.move)&&duelIsQuick(m)))return false;
  commands[id]=m;return true;
 }
 function clearMoves(){for(const p of Object.values(S.players)){p.move=null;p.moveTick=0;p.guard=false;p.vx=p.vz=0;p.stun=0}}
 function over(w){S.phase='over';S.winner=w;S.ambush=null;S.bloom=null;clearMoves();pushEvent({type:'over',winner:w})}
 function beginKO(w){
  const a=S.ambush,b=S.bloom,p=S.players.iap,g=S.players.graft;
  const hero=w==='draw'?null:S.players[w];
  let escape=null;
  if(a){
   // The lethal chomp launches GRAFT immediately. IAP leaps clear simultaneously.
   // Land at the side instead of underneath GRAFT's backward fall.
   const rightX=Math.cos(a.yaw),rightZ=-Math.sin(a.yaw),backX=-Math.sin(a.yaw),backZ=-Math.cos(a.yaw);
   const place=side=>({x:g.x+rightX*1.52*side+backX*.42,z:g.z+rightZ*1.52*side+backZ*.42});
   const cost=q=>Math.abs(q.x)/2.25+Math.abs(q.z)/1.65;
   const left=place(-1),right=place(1),dest=cost(left)<cost(right)?left:right;
   escape={x:p.x,z:p.z,yaw:a.yaw,toX:duelLimit(dest.x,-2.25,2.25),toZ:duelLimit(dest.z,-1.65,1.65)};
   p.x=escape.toX;p.z=escape.toZ;
  }
  // Keep the winner's exact move ID, clock and facing; the other fighter
  // immediately leaves their move for the KO pose. Inputs and damage stop.
  // A held special releases instead of carrying on attacking a defeated foe.
  if(hero&&b&&hero.move==='bloom')hero.moveTick=Math.round(1.35*DUEL_HZ);
  const bloomRelease=b&&w==='graft'?{...b,stage:'release',stageTick:0,fromPressure:b.pressure}:null;
  for(const q of [p,g]){
   if(q!==hero||q.move==='ambush'){q.move=null;q.moveTick=0;q.hit=false}
   q.guard=false;q.vx=q.vz=0;q.stun=0;
  }
  S.phase='knockout';S.winner=w;S.finish={age:0,idleTick:0,defeated:{iap:p.hp<=0,graft:g.hp<=0},escape,bloomRelease};
  S.ambush=null;S.bloom=null;commands.iap=commands.graft=null;
  pushEvent({type:'knockout',winner:w,defeated:S.finish.defeated});
 }
 function finishStep(){
  const f=S.finish,hero=S.winner==='draw'?null:S.players[S.winner];
  if(hero?.move){
   const d=duelSlotMoves(S,hero.id)[hero.move],n=hero.moveTick++;
   if(d.dash){
    const a=duelEase((n/DUEL_HZ-d.hit[0]*.55)/(d.hit[1]-d.hit[0]*.55));
    const b=duelEase((hero.moveTick/DUEL_HZ-d.hit[0]*.55)/(d.hit[1]-d.hit[0]*.55));
    hero.x=duelLimit(hero.x+Math.sin(hero.yaw)*d.dash*(b-a),-2.25,2.25);
    hero.z=duelLimit(hero.z+Math.cos(hero.yaw)*d.dash*(b-a),-1.65,1.65);
   }
   if(hero.moveTick>=Math.ceil(d.duration*DUEL_HZ)){hero.move=null;hero.moveTick=0;hero.hit=false;}
  }else if(hero&&(!f.escape||f.age>=DUEL_AMBUSH.release))f.idleTick++;
  // The loser launches and lands on the original KO clock. If necessary,
  // hold that settled floor pose until the survivor finishes and breathes
  // in idle. Victory, confetti and rematch retain their full original timing.
  if(hero&&f.age===DUEL_KO_SETTLED&&(hero.move||f.idleTick<DUEL_KO_IDLE))return S;
  f.age++;
  if(f.age===DUEL_FINISH.land)pushEvent({type:'land',defeated:f.defeated});
  if(f.age===DUEL_FINISH.celebrate)pushEvent({type:'victory',winner:S.winner});
  if(f.age>=DUEL_FINISH.end)over(S.winner);
  return S;
 }
 // Scion Ambush is a synchronized grab, independent of ordinary hit windows.
 const ambushPhase=(a,stage)=>{a.stage=stage;a.stageTick=0};
 const ambushBehind=(a,dist)=>[S.players.graft.x-Math.sin(a.yaw)*dist,S.players.graft.z-Math.cos(a.yaw)*dist];
 function ambushPosition(p,x,z){p.x=duelLimit(x,-2.85,2.85);p.z=duelLimit(z,-2.65,2.65)}
 const turn=(from,to,k)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*k;
 function beginAmbush(){
  const p=S.players.iap,g=S.players.graft,dx=p.x-g.x,dz=p.z-g.z;
  const yaw=g.yaw,from=Math.atan2(dx,dz),back=yaw+Math.PI;
  let arc=Math.atan2(Math.sin(back-from),Math.cos(back-from));
  // When either path is equally short, use the side with more floor space.
  if(Math.abs(arc)>Math.PI-.15){
   const score=sign=>{const h=from+sign*Math.PI/2;return Math.abs(g.x+Math.sin(h)*1.1)+Math.abs(g.z+Math.cos(h)*1.1)};
   arc=(score(1)<=score(-1)?1:-1)===Math.sign(arc)?arc:arc-Math.sign(arc)*Math.PI*2;
  }
  const radius=Math.max(.96,Math.hypot(dx,dz));
  const runTicks=Math.round(60*duelLimit((Math.max(0,radius-.96)+Math.abs(arc)*1.05)/3.9+.16,.65,2.25));
  S.ambush={stage:'run',stageTick:0,runTicks,yaw,from,arc,radius,bites:0,lift:0,vault:0,fromLift:0,fromX:p.x,fromZ:p.z,counterRequested:false};
  p.move='ambush';p.moveTick=0;p.moveId=++serial;p.hit=false;p.guard=false;p.vx=p.vz=0;
  g.move=null;g.moveTick=0;g.hit=false;g.guard=false;g.vx=g.vz=0;commands.iap=commands.graft=null;
  pushEvent({type:'ambush',stage:'run'});
 }
 function counterPractice(){
  if(practice==='graft'&&S.bloom?.stage==='hold'){S.bloom.counterRequested=true;return true}
  const a=S.ambush;
  if(practice!=='iap'||!a||!['climb','anticipate','bite'].includes(a.stage))return false;
  a.counterRequested=true;return true;
 }
 function leaveAmbush(a,counter){
  const p=S.players.iap,g=S.players.graft;
  a.fromX=p.x;a.fromZ=p.z;a.fromLift=a.lift;
  const chomp=duelAmbushChomp(a);a.departTurn=chomp.turn||0;a.departJaw=chomp.jaw||0;
  const [x,z]=ambushBehind(a,counter?2.15:1.38);
  a.toX=duelLimit(x,-2.25,2.25);a.toZ=duelLimit(z,-1.65,1.65);
  ambushPhase(a,counter?'counter':'release');
  if(counter)pushEvent({type:'ambush-counter',attacker:'graft',defender:'iap',x:g.x,z:g.z});
 }
 function biteAmbush(a){
  const g=S.players.graft,damage=a.bites===0?6:4;
  a.bites++;g.hp=Math.max(0,g.hp-damage);g.stun=15;g.flash=10;
  pushEvent({type:'hit',attacker:'iap',defender:'graft',move:'ambush',blocked:false,damage,x:g.x,z:g.z,y:1.93,bite:a.bites});
 }
 function stepAmbush(){
  const a=S.ambush,p=S.players.iap,g=S.players.graft,oldX=p.x,oldZ=p.z;
  a.stageTick++;p.moveTick++;p.guard=false;g.guard=false;g.yaw=a.yaw;
  p.vx=p.vz=g.vx=g.vz=0;
  for(const q of [p,g]){if(q.stun>0)q.stun--;if(q.flash>0)q.flash--}
  if(a.stage==='run'){
   const u=duelLimit(a.stageTick/a.runTicks,0,1),e=duelEase(u);
   const angle=a.from+a.arc*e,dist=a.radius+(.96-a.radius)*duelEase(Math.min(1,u*1.6));
   ambushPosition(p,g.x+Math.sin(angle)*dist,g.z+Math.cos(angle)*dist);
   const face= Math.hypot(p.x-oldX,p.z-oldZ)>.0001?Math.atan2(p.x-oldX,p.z-oldZ):a.yaw;
   p.yaw=turn(p.yaw,turn(face,a.yaw,duelEase((u-.72)/.28)),.36);
   if(u>=1){p.yaw=a.yaw;ambushPhase(a,'climb');pushEvent({type:'ambush',stage:'climb'})}
  }else if(a.stage==='climb'){
   const u=duelLimit(a.stageTick/DUEL_AMBUSH.climb,0,1),e=duelEase(u);
   const [x,z]=ambushBehind(a,.96-.24*e);ambushPosition(p,x,z);p.yaw=a.yaw;
   a.lift=e;a.vault=.035*Math.sin(Math.PI*Math.min(1,u*2));
   if(a.counterRequested||(!target&&input.graft.guard)){leaveAmbush(a,true)}
   else if(u>=1){a.lift=1;a.vault=0;ambushPhase(a,'anticipate');pushEvent({type:'ambush',stage:'anticipate'})}
  }else if(a.stage==='anticipate'){
   const [x,z]=ambushBehind(a,.72);ambushPosition(p,x,z);p.yaw=a.yaw;a.lift=1;a.vault=0;
   if(a.counterRequested||(!target&&input.graft.guard))leaveAmbush(a,true);
   else if(a.stageTick>=DUEL_AMBUSH.anticipate){ambushPhase(a,'bite');pushEvent({type:'ambush',stage:'bite'})}
  }else if(a.stage==='bite'){
   const [x,z]=ambushBehind(a,.72);ambushPosition(p,x,z);p.yaw=a.yaw;a.lift=1;a.vault=0;
   if(a.counterRequested||(!target&&input.graft.guard))leaveAmbush(a,true);
   else{
    const contact=(a.stageTick-DUEL_AMBUSH.biteContact)%DUEL_AMBUSH.bitePeriod===0&&a.stageTick>=DUEL_AMBUSH.biteContact;
    // A tap guarantees the first chomp. There is no arbitrary cap on the hold.
    if(contact&&(a.bites===0||input.iap.special))biteAmbush(a);
    if(g.hp===0){beginKO('iap');return S}
    if(a.bites>0&&!input.iap.special&&a.stageTick>=DUEL_AMBUSH.biteContact+5)leaveAmbush(a,false);
   }
  }else{
   const counter=a.stage==='counter',u=duelLimit(a.stageTick/(counter?DUEL_AMBUSH.counter:DUEL_AMBUSH.release),0,1),e=duelEase(u);
   ambushPosition(p,a.fromX+(a.toX-a.fromX)*e,a.fromZ+(a.toZ-a.fromZ)*e);
   a.lift=a.fromLift*(1-e);a.vault=(counter?.44:.19)*Math.sin(Math.PI*u);p.yaw=a.yaw;
   if(u>=1){p.move=null;p.moveTick=0;p.stun=counter?18:0;p.hit=false;S.ambush=null;pushEvent({type:'ambush',stage:'end',counter});}
  }
  p.step+=Math.hypot(p.x-oldX,p.z-oldZ)*12;
  if(!practice)S.remaining=Math.max(0,S.remaining-1);
  if(S.remaining===0&&S.ambush&&!['counter','release'].includes(a.stage))leaveAmbush(a,false);
  // Time expiry permits a safe dismount. Lethal contacts enter KO immediately.
  if(!S.ambush&&(p.hp<=0||g.hp<=0))beginKO(p.hp===g.hp?'draw':p.hp>g.hp?'iap':'graft');
  else if(!S.ambush&&S.remaining===0)over(p.hp===g.hp?'draw':p.hp>g.hp?'iap':'graft');
  return S;
 }
 // Full Bloom uses an authoritative held grab, identical in training and online.
 function beginBloom(){
  const p=S.players.iap,g=S.players.graft;
  S.bloom={stage:'hold',stageTick:0,heldTicks:0,pressure:0,fromPressure:0,counterRequested:false,escaped:false};
  p.move=null;p.moveTick=0;p.guard=false;p.stun=0;p.vx=p.vz=0;
  g.vx=g.vz=0;commands.iap=commands.graft=null;
  pushEvent({type:'bloom',stage:'hold'});
 }
 function releaseBloom(escaped=false){
  const b=S.bloom;b.stage='release';b.stageTick=0;b.fromPressure=b.pressure;b.escaped=escaped;
  pushEvent({type:'bloom',stage:'release',escaped});
 }
 function stepBloom(){
  const b=S.bloom,p=S.players.iap,g=S.players.graft;
  b.stageTick++;p.vx=p.vz=g.vx=g.vz=0;p.guard=false;g.guard=false;
  if(p.flash>0)p.flash--;if(g.flash>0)g.flash--;
  if(b.stage==='hold'){
   if(b.counterRequested||(!target&&input.iap.guard)){releaseBloom(true)}
   else {
    b.heldTicks++;b.pressure=duelEase(b.heldTicks/DUEL_BLOOM.inflate);
    // A tap keeps the usual 24 damage. Sustained squeezes add small pulses.
    if(b.heldTicks%DUEL_BLOOM.pulse===0&&input.graft.special){
     p.hp=Math.max(0,p.hp-4);p.flash=7;
     pushEvent({type:'hit',attacker:'graft',defender:'iap',move:'bloom',blocked:false,damage:4,x:p.x,z:p.z,y:.63,squeeze:true});
     if(p.hp===0){beginKO('graft');return S}
    }
    if(!input.graft.special&&b.heldTicks>=DUEL_BLOOM.minimum)releaseBloom(false);
   }
  }else{
   b.pressure=b.fromPressure*(1-duelEase(b.stageTick/DUEL_BLOOM.release));
   if(b.stageTick>=DUEL_BLOOM.release){
    p.stun=0;g.move=null;g.moveTick=0;g.hit=false;S.bloom=null;
    pushEvent({type:'bloom',stage:'end',escaped:b.escaped});
   }
  }
  if(!practice)S.remaining=Math.max(0,S.remaining-1);
  if(S.remaining===0&&S.bloom?.stage==='hold')releaseBloom(false);
  if(!S.bloom&&S.remaining===0)over(p.hp===g.hp?'draw':p.hp>g.hp?'iap':'graft');
  return S;
 }
 function step(){
  S.tick++;
  if(S.phase==='over')return S;
  if(S.phase==='knockout')return finishStep();
  if(S.phase==='countdown'){
   if(--S.count<=0){S.phase='fight';pushEvent({type:'start'})}return S;
  }
  const P=S.players;
  if(S.ambush)return stepAmbush();
  if(S.bloom)return stepBloom();
  if(commands.iap==='ambush'){
   const p=P.iap;commands.iap=null;
   if(!p.move&&!p.stun&&!p.guard&&!input.iap.guard){beginAmbush();return stepAmbush()}
  }
  for(const id of ['iap','graft']){
   const p=P[id],o=P[duelOther(id)],i=input[id],oldx=p.x,oldz=p.z;
   if(p.stun>0)p.stun--;if(p.flash>0)p.flash--;
   if(!p.move)p.yaw=Math.atan2(o.x-p.x,o.z-p.z);
   if(id===target){p.guard=false;p.vx=p.vz=0;commands[id]=null;continue}
   p.guard=!p.move&&!p.stun&&i.guard;
   if(commands[id]){
    const m=commands[id];
    const wait=duelIsQuick(m)&&duelIsQuick(p.move)&&!i.guard&&!p.stun;
    if(!wait){
     commands[id]=null;
     if(!p.move&&!p.guard&&!p.stun){p.move=m;p.moveTick=0;p.moveId=++serial;p.hit=false;p.vx=p.vz=0}
    }
   }
   if(p.move){
    const d=duelSlotMoves(S,id)[p.move],n=p.moveTick;
    p.moveTick++;
    if(d.dash){
     const a=duelEase((n/DUEL_HZ-d.hit[0]*.55)/(d.hit[1]-d.hit[0]*.55));
     const b=duelEase((p.moveTick/DUEL_HZ-d.hit[0]*.55)/(d.hit[1]-d.hit[0]*.55));
     p.x+=Math.sin(p.yaw)*d.dash*(b-a);p.z+=Math.cos(p.yaw)*d.dash*(b-a);
    }
   }else if(!p.stun){
    const speed=(p.character==='graft'?1.13:1.42)*1.25*(p.guard?.35:1),a=.29;
    p.vx+=(i.x*speed-p.vx)*a;p.vz+=(i.z*speed-p.vz)*a;
    p.x+=p.vx*DUEL_DT;p.z+=p.vz*DUEL_DT;
   }else{p.vx*=.82;p.vz*=.82;p.x+=p.vx*DUEL_DT;p.z+=p.vz*DUEL_DT}
   p.x=duelLimit(p.x,-2.25,2.25);p.z=duelLimit(p.z,-1.65,1.65);
   p.step+=Math.hypot(p.x-oldx,p.z-oldz)*9.0;
  }
  function separate(){
   const a=P.iap,b=P.graft,dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
   // Broad-phase body radii: approximate, deliberately adjustable.
   if(l<1.00){const nx=l>.00001?dx/l:1,nz=l>.00001?dz/l:0,k=1.00-l;
    const ak=target==='iap'?0:target==='graft'?k:k/2,bk=target==='graft'?0:target==='iap'?k:k/2;
    a.x=duelLimit(a.x-nx*ak,-2.25,2.25);a.z=duelLimit(a.z-nz*ak,-1.65,1.65);
    b.x=duelLimit(b.x+nx*bk,-2.25,2.25);b.z=duelLimit(b.z+nz*bk,-1.65,1.65);
   }
  }
  separate();
  // Evaluate both attacks before applying either: simultaneous contacts can trade.
  const hits=[];
  for(const id of ['iap','graft']){
   const p=P[id],o=P[duelOther(id)];if(!p.move||p.hit)continue;
   const d=duelSlotMoves(S,id)[p.move],t=p.moveTick/DUEL_HZ;if(d.damage<=0||t<d.hit[0]||t>d.hit[1])continue;
   const dx=o.x-p.x,dz=o.z-p.z,dist=Math.hypot(dx,dz);
   let angle=Math.atan2(dx,dz)-p.yaw;angle=Math.atan2(Math.sin(angle),Math.cos(angle));
   if(dist>d.range||Math.abs(angle)>d.cone)continue;
   p.hit=true;
   const face=Math.cos(o.yaw-Math.atan2(-dx,-dz))>.15,blocked=o.guard&&face;
   hits.push({id,def:o.id,move:p.move,damage:blocked?Math.max(1,Math.round(d.damage*.20)):d.damage,stun:blocked?.11:d.stun,knock:d.knock*(blocked?.35:1),blocked,nx:dx/Math.max(.001,dist),nz:dz/Math.max(.001,dist)});
  }
  let caughtBloom=false;
  for(const h of hits){
   const o=P[h.def];o.hp=Math.max(0,o.hp-h.damage);o.stun=Math.max(o.stun,Math.round(h.stun*DUEL_HZ));o.flash=h.blocked?6:10;
   if(h.move==='bloom'&&!h.blocked){caughtBloom=true;o.vx=o.vz=0}
   else if(o.id!==target){
    o.x=duelLimit(o.x+h.nx*h.knock,-2.25,2.25);o.z=duelLimit(o.z+h.nz*h.knock,-1.65,1.65);
    o.vx=h.nx*(h.blocked?.25:.8);o.vz=h.nz*(h.blocked?.25:.8);
   }else{o.vx=o.vz=0}
   pushEvent({type:'hit',attacker:h.id,defender:h.def,move:h.move,blocked:h.blocked,damage:h.damage,x:o.x,z:o.z});
  }
  separate();
  if(caughtBloom&&P.iap.hp>0&&P.graft.hp>0){beginBloom();return S}
  for(const p of Object.values(P)){
   if(p.move&&p.moveTick>=Math.ceil(duelSlotMoves(S,p.id)[p.move].duration*DUEL_HZ)){p.move=null;p.moveTick=0;p.hit=false;p.vx=p.vz=0}
   if(!p.move){const o=P[duelOther(p.id)];p.yaw=Math.atan2(o.x-p.x,o.z-p.z)}
  }
  if(!practice)S.remaining=Math.max(0,S.remaining-1);
  if(P.iap.hp<=0||P.graft.hp<=0)beginKO(P.iap.hp===P.graft.hp?'draw':P.iap.hp>P.graft.hp?'iap':'graft');
  else if(S.remaining===0)over(P.iap.hp===P.graft.hp?'draw':P.iap.hp>P.graft.hp?'iap':'graft');
  return S;
 }
 newRound();
 return {get state(){return S},newRound,setInput,attack,counterPractice,step,snapshot(){return JSON.parse(JSON.stringify(S))}};
}
function validateDuelSnapshot(s){
 if(s?.bloom&&(!['hold','release'].includes(s.bloom.stage)||!['stageTick','heldTicks','pressure','fromPressure'].every(k=>Number.isFinite(s.bloom[k]))||s.bloom.pressure<0||s.bloom.pressure>1))return false;
 if(s?.ambush&&(!['run','climb','anticipate','bite','release','counter'].includes(s.ambush.stage)||!['stageTick','runTicks','yaw','lift','vault','bites','fromLift'].every(k=>Number.isFinite(s.ambush[k]))))return false;
 if(!s||s.v!==DUEL_VER||!Number.isInteger(s.round)||s.round<1||!Number.isInteger(s.tick)||s.tick<0||!['countdown','fight','knockout','over'].includes(s.phase)||!Number.isFinite(s.remaining)||s.remaining<0||s.remaining>5400||!Array.isArray(s.events)||s.events.length>12)return false;
 if(s.finish&&(!Number.isFinite(s.finish.age)||s.finish.age<0||s.finish.age>DUEL_FINISH.end||typeof s.finish.defeated?.iap!=='boolean'||typeof s.finish.defeated?.graft!=='boolean'||!Number.isFinite(s.finish.idleTick)||s.finish.idleTick<0||s.finish.idleTick>DUEL_FINISH.end))return false;
 if(s.phase==='knockout'&&!s.finish)return false;
 if(!['iap','granny'].includes(duelCharacter(s,'iap'))||!['graft','granny'].includes(duelCharacter(s,'graft'))||duelCharacter(s,'iap')===duelCharacter(s,'graft'))return false;
 return ['iap','graft'].every(id=>{const p=s.players?.[id];return p?.id===id&&['x','z','yaw','hp','vx','vz','moveTick','moveId','stun','flash','step'].every(k=>Number.isFinite(p[k]))&&Math.abs(p.x)<3&&Math.abs(p.z)<3&&p.hp>=0&&p.hp<=100&&(!p.move||Object.hasOwn(duelSlotMoves(s,id),p.move))});
}
function interpolateDuel(a,b,t){
 if(!a)return b;if(!b||a.round!==b.round||b.tick<=a.tick)return a;
 const f=duelLimit((t-a.tick)/(b.tick-a.tick),0,1),s={...a,players:{},events:b.events};
 if(f>=.999)return b;
 const mix=(p,q)=>p+(q-p)*f;
 if(a.bloom&&b.bloom&&a.bloom.stage===b.bloom.stage)s.bloom={...a.bloom,stageTick:mix(a.bloom.stageTick,b.bloom.stageTick),heldTicks:mix(a.bloom.heldTicks,b.bloom.heldTicks),pressure:mix(a.bloom.pressure,b.bloom.pressure)};
 if(a.finish&&b.finish)s.finish={...a.finish,age:mix(a.finish.age,b.finish.age),idleTick:mix(a.finish.idleTick||0,b.finish.idleTick||0)};
 if(a.ambush&&b.ambush&&a.ambush.stage===b.ambush.stage)s.ambush={...a.ambush,stageTick:mix(a.ambush.stageTick,b.ambush.stageTick),lift:mix(a.ambush.lift,b.ambush.lift),vault:mix(a.ambush.vault,b.ambush.vault)};
 for(const id of ['iap','graft']){
  const p=a.players[id],q=b.players[id],r={...p};r.x=mix(p.x,q.x);r.z=mix(p.z,q.z);r.vx=mix(p.vx,q.vx);r.vz=mix(p.vz,q.vz);r.step=mix(p.step,q.step);r.yaw=p.yaw+Math.atan2(Math.sin(q.yaw-p.yaw),Math.cos(q.yaw-p.yaw))*f;
  if(p.move&&p.moveId===q.moveId&&p.move===q.move)r.moveTick=mix(p.moveTick,q.moveTick);
  s.players[id]=r;
 }
 s.remaining=mix(a.remaining,b.remaining);s.count=mix(a.count,b.count);s.tick=t;return s;
}


function duelAmbushChomp(a){
 if(a.stage==='anticipate'){
  const open=duelEase(a.stageTick/18);return {hop:0,jaw:open,wind:0,contact:0,turn:open};
 }
 if(a.stage==='release'||a.stage==='counter'){
  const unroll=1-duelEase(a.stageTick/18);return {hop:0,jaw:(a.departJaw||0)*unroll,wind:0,contact:0,turn:(a.departTurn||0)*unroll};
 }
 if(a.stage!=='bite')return {hop:0,jaw:0,wind:0,contact:0,turn:0};
 const k=a.stageTick%DUEL_AMBUSH.bitePeriod,h=DUEL_AMBUSH.biteContact;
 // Hold wide for most of the cycle; a three-tick snap, one-tick
 // crunch and three-tick reopen, exactly synchronized to damage.
 const hop=k<=10?duelEase(k/10):k<h-3?1:k<=h?1-duelEase((k-(h-3))/3):0;
 const jaw=k<h?1-duelEase((k-(h-3))/3):duelEase((k-(h+1))/3);
 const contact=k>=h&&k<h+8?1-duelEase((k-h)/8):0;
 return {hop,jaw,wind:hop,contact,turn:1};
}
// Smash, slow lift, suspended hover, then fast gravitational plop.
// All values are normalized so the two distinct rigs can use one beat sheet.
function duelKOPose(age){
 const t=duelLimit(age,0,DUEL_FINISH.end);
 const launch=duelEase(t/42),fall=duelLimit((t-DUEL_FINISH.hover)/(DUEL_FINISH.land-DUEL_FINISH.hover),0,1),land=duelEase((t-DUEL_FINISH.land)/18);
 const arch=duelEase(t/20)*(1-.92*duelEase((t-92)/46));
 return {arch,launch,fall,land,height:1.0*launch*(1-fall*fall)+.075*Math.sin(Math.PI*land)*(1-land),pitch:-.48*launch-(Math.PI/2-.48)*duelEase((t-77)/48),flash:t<28?Math.max(0,Math.sin((t+3)*.44))*(1-t/28):0};
}

module.exports={DUEL_HZ,DUEL_DT,DUEL_VER,DUEL_MOVES,duelRoster,duelCharacter,duelSlotMoves,DUEL_AMBUSH,DUEL_BLOOM,DUEL_FINISH,duelLimit,duelEase,duelName,duelMoveName,duelOther,duelCleanInput,createDuelEngine,validateDuelSnapshot,interpolateDuel,duelAmbushChomp,duelKOPose};
