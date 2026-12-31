// Shared, serializable 60 Hz combat simulation. This is a provisional ruleset:
// damage, hit windows, ranges and movement values can all be replaced later.
const DUEL_HZ=60,DUEL_DT=1/DUEL_HZ,DUEL_VER=3;
const DUEL_MOVES={
 iap:{
  beam:    {duration:4.0,hit:[.98,2.71],range:2.65,cone:.49,damage:22,stun:.38,knock:.25},
  kick:    {duration:3.3334,hit:[.86,1.19],range:1.33,cone:.75,damage:13,stun:.30,knock:.20},
  flip:    {duration:2.50,hit:[1.45,1.97],range:1.47,cone:.81,damage:19,stun:.36,knock:.28,dash:.52},
  uppercut:{duration:3.6667,hit:[1.26,1.73],range:1.43,cone:.73,damage:21,stun:.43,knock:.32}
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
const duelLimit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const duelEase=v=>{v=duelLimit(v,0,1);return v*v*(3-2*v)};
const duelOther=id=>id==='iap'?'graft':'iap';
const duelName=id=>id==='iap'?'IAP':'GRAFT';
const duelMoveName=(id,m)=>({beam:'Arc Torrent',kick:'Whiplash',flip:'Razor Cyclone',uppercut:'Titan Uppercut',twig:'Twig Jab',thorn:'Thorn Reach',crown:'Crown Whip',snare:'Root Snare',slam:'Orchard Slam',harvest:'Harvest',bloom:'Full Bloom'}[m]||'Ready');
function duelCleanInput(v){
 const x=typeof v?.x==='number'&&Number.isFinite(v.x)?duelLimit(v.x,-1,1):0;
 const z=typeof v?.z==='number'&&Number.isFinite(v.z)?duelLimit(v.z,-1,1):0;
 const l=Math.max(1,Math.hypot(x,z));return {x:x/l,z:z/l,guard:v?.guard===true};
}
function createDuelEngine({practiceFighter=null}={}){
 // Training has one controlled fighter and an anchored, defenseless opponent.
 const practice=Object.hasOwn(DUEL_MOVES,practiceFighter)?practiceFighter:null;
 const target=practice?duelOther(practice):null;
 const input={iap:{x:0,z:0,guard:false},graft:{x:0,z:0,guard:false}};
 const commands={iap:null,graft:null};
 let S,serial=0,eventSerial=0,round=0;
 function newRound(){
  round++;commands.iap=commands.graft=null;input.iap=duelCleanInput(null);input.graft=duelCleanInput(null);
  const make=(id,x,yaw)=>({id,x,z:0,yaw,hp:100,vx:0,vz:0,guard:false,stun:0,move:null,moveTick:0,moveId:0,hit:false,flash:0,step:0});
  const startDistance=practice ? .55 : 1.12;
  S={v:DUEL_VER,round,tick:0,phase:'countdown',count:180,remaining:90*DUEL_HZ,winner:null,players:{iap:make('iap',-startDistance,Math.PI/2),graft:make('graft',startDistance,-Math.PI/2)},events:[]};
  return S;
 }
 function pushEvent(e){S.events.push({...e,id:++eventSerial,tick:S.tick});if(S.events.length>12)S.events.shift()}
 function setInput(id,v){if(Object.hasOwn(input,id))input[id]=duelCleanInput(id===target?null:v)}
 function attack(id,m){
  if(id===target||!Object.hasOwn(DUEL_MOVES,id)||!Object.hasOwn(DUEL_MOVES[id],m)||S.phase!=='fight')return false;
  // One pending command per fighter, and no buffered attacks from a blocked/stunned fighter.
  const p=S.players[id];if(p.move||p.guard||p.stun>0||commands[id])return false;
  commands[id]=m;return true;
 }
 function over(w){S.phase='over';S.winner=w;for(const p of Object.values(S.players)){p.move=null;p.moveTick=0;p.guard=false;p.vx=p.vz=0}pushEvent({type:'over',winner:w})}
 function step(){
  S.tick++;
  if(S.phase==='over')return S;
  if(S.phase==='countdown'){
   if(--S.count<=0){S.phase='fight';pushEvent({type:'start'})}return S;
  }
  const P=S.players;
  for(const id of ['iap','graft']){
   const p=P[id],o=P[duelOther(id)],i=input[id],oldx=p.x,oldz=p.z;
   if(p.stun>0)p.stun--;if(p.flash>0)p.flash--;
   if(!p.move)p.yaw=Math.atan2(o.x-p.x,o.z-p.z);
   if(id===target){p.guard=false;p.vx=p.vz=0;commands[id]=null;continue}
   p.guard=!p.move&&!p.stun&&i.guard;
   if(commands[id]){
    const m=commands[id];commands[id]=null;
    if(!p.move&&!p.guard&&!p.stun){p.move=m;p.moveTick=0;p.moveId=++serial;p.hit=false;p.vx=p.vz=0}
   }
   if(p.move){
    const d=DUEL_MOVES[id][p.move],n=p.moveTick;
    p.moveTick++;
    if(d.dash){
     const a=duelEase((n/DUEL_HZ-d.hit[0]*.55)/(d.hit[1]-d.hit[0]*.55));
     const b=duelEase((p.moveTick/DUEL_HZ-d.hit[0]*.55)/(d.hit[1]-d.hit[0]*.55));
     p.x+=Math.sin(p.yaw)*d.dash*(b-a);p.z+=Math.cos(p.yaw)*d.dash*(b-a);
    }
   }else if(!p.stun){
    const speed=(id==='iap'?1.42:1.13)*(p.guard?.35:1),a=.29;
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
   const d=DUEL_MOVES[id][p.move],t=p.moveTick/DUEL_HZ;if(t<d.hit[0]||t>d.hit[1])continue;
   const dx=o.x-p.x,dz=o.z-p.z,dist=Math.hypot(dx,dz);
   let angle=Math.atan2(dx,dz)-p.yaw;angle=Math.atan2(Math.sin(angle),Math.cos(angle));
   if(dist>d.range||Math.abs(angle)>d.cone)continue;
   p.hit=true;
   const face=Math.cos(o.yaw-Math.atan2(-dx,-dz))>.15,blocked=o.guard&&face;
   hits.push({id,def:o.id,move:p.move,damage:blocked?Math.max(1,Math.round(d.damage*.20)):d.damage,stun:blocked?.11:d.stun,knock:d.knock*(blocked?.35:1),blocked,nx:dx/Math.max(.001,dist),nz:dz/Math.max(.001,dist)});
  }
  for(const h of hits){
   const o=P[h.def];o.hp=Math.max(0,o.hp-h.damage);o.stun=Math.max(o.stun,Math.round(h.stun*DUEL_HZ));o.flash=h.blocked?6:10;
   if(o.id!==target){
    o.x=duelLimit(o.x+h.nx*h.knock,-2.25,2.25);o.z=duelLimit(o.z+h.nz*h.knock,-1.65,1.65);
    o.vx=h.nx*(h.blocked?.25:.8);o.vz=h.nz*(h.blocked?.25:.8);
   }else{o.vx=o.vz=0}
   pushEvent({type:'hit',attacker:h.id,defender:h.def,move:h.move,blocked:h.blocked,damage:h.damage,x:o.x,z:o.z});
  }
  separate();
  for(const p of Object.values(P)){
   if(p.move&&p.moveTick>=Math.ceil(DUEL_MOVES[p.id][p.move].duration*DUEL_HZ)){p.move=null;p.moveTick=0;p.hit=false;p.vx=p.vz=0}
   if(!p.move){const o=P[duelOther(p.id)];p.yaw=Math.atan2(o.x-p.x,o.z-p.z)}
  }
  if(!practice)S.remaining=Math.max(0,S.remaining-1);
  if(P.iap.hp<=0||P.graft.hp<=0||S.remaining===0)over(P.iap.hp===P.graft.hp?'draw':P.iap.hp>P.graft.hp?'iap':'graft');
  return S;
 }
 newRound();
 return {get state(){return S},newRound,setInput,attack,step,snapshot(){return JSON.parse(JSON.stringify(S))}};
}
function validateDuelSnapshot(s){
 if(!s||s.v!==DUEL_VER||!Number.isInteger(s.round)||s.round<1||!Number.isInteger(s.tick)||s.tick<0||!['countdown','fight','over'].includes(s.phase)||!Number.isFinite(s.remaining)||s.remaining<0||s.remaining>5400||!Array.isArray(s.events)||s.events.length>12)return false;
 return ['iap','graft'].every(id=>{const p=s.players?.[id];return p?.id===id&&['x','z','yaw','hp','vx','vz','moveTick','moveId','stun','flash','step'].every(k=>Number.isFinite(p[k]))&&Math.abs(p.x)<3&&Math.abs(p.z)<3&&p.hp>=0&&p.hp<=100&&(!p.move||Object.hasOwn(DUEL_MOVES[id],p.move))});
}
function interpolateDuel(a,b,t){
 if(!a)return b;if(!b||a.round!==b.round||b.tick<=a.tick)return a;
 const f=duelLimit((t-a.tick)/(b.tick-a.tick),0,1),s={...a,players:{},events:b.events};
 if(f>=.999)return b;
 const mix=(p,q)=>p+(q-p)*f;
 for(const id of ['iap','graft']){
  const p=a.players[id],q=b.players[id],r={...p};r.x=mix(p.x,q.x);r.z=mix(p.z,q.z);r.vx=mix(p.vx,q.vx);r.vz=mix(p.vz,q.vz);r.step=mix(p.step,q.step);r.yaw=p.yaw+Math.atan2(Math.sin(q.yaw-p.yaw),Math.cos(q.yaw-p.yaw))*f;
  if(p.move&&p.moveId===q.moveId&&p.move===q.move)r.moveTick=mix(p.moveTick,q.moveTick);
  s.players[id]=r;
 }
 s.remaining=mix(a.remaining,b.remaining);s.count=mix(a.count,b.count);s.tick=t;return s;
}
