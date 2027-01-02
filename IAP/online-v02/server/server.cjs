'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const {randomUUID}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {WebSocketServer,WebSocket}=require('ws');
const {DUEL_HZ,DUEL_VER,DUEL_MOVES,duelRoster,duelOther,createDuelEngine}=require('./engine.cjs');
const NET_VERSION=DUEL_VER;
function createServer(options={}){
 const maxClients=options.maxClients??100, maxMatches=options.maxMatches??40;
 const connections=new Set(), waiting=new Map(), matches=new Map();
 const configuredOrigins=new Set(['https://gliftek.com','https://www.gliftek.com']);
 for(const origin of (process.env.ALLOWED_ORIGINS||'').split(',')){
  try{if(origin.trim())configuredOrigins.add(new URL(origin.trim()).origin)}catch{}
 }
 if(process.env.RENDER_EXTERNAL_URL){try{configuredOrigins.add(new URL(process.env.RENDER_EXTERNAL_URL).origin)}catch{}}
 const publicRoot=options.publicRoot||path.resolve(__dirname,'../..');
 const indexPath=options.indexPath||path.join(publicRoot,'index.html');
 let body=null, compressed=null, etag=null;
 if(fs.existsSync(indexPath)){body=fs.readFileSync(indexPath);compressed=zlib.gzipSync(body,{level:6});etag='"'+require('node:crypto').createHash('sha256').update(body).digest('hex')+'"'}
 const allowedOrigin=(req)=>{
  const origin=req.headers.origin;
  // Non-browser clients have no Origin. This prototype is anonymous/public;
  // websocket rate, payload and capacity limits also apply to these clients.
  if(!origin)return true;
  if(configuredOrigins.has(origin))return true;
  try{
   const u=new URL(origin);
   return (u.protocol==='https:'||u.protocol==='http:')&&u.host===req.headers.host;
  }catch{return false}
 };
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://local');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.headers.origin&&allowedOrigin(req)){res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Vary','Origin, Accept-Encoding')}
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'});return res.end()}
  if(url.pathname==='/health'){
   res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
   return res.end(req.method==='HEAD'?undefined:JSON.stringify({ok:true,service:'gliftek-combat-dojo',version:NET_VERSION,online:connections.size,waiting:[...waiting.values()].reduce((n,q)=>n+q.length,0),matches:matches.size}));
  }
  if((url.pathname==='/'||url.pathname==='/index.html')&&body){
   if(req.headers['if-none-match']===etag){res.writeHead(304,{'ETag':etag,'Cache-Control':'no-cache','Vary':'Accept-Encoding'});return res.end()}
   const gz=/\bgzip\b/i.test(req.headers['accept-encoding']||''),data=gz?compressed:body;
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':data.length,'Cache-Control':'no-cache','Vary':'Accept-Encoding','ETag':etag,...(gz?{'Content-Encoding':'gzip'}:{})});
   return res.end(req.method==='HEAD'?undefined:data)
  }
  // Serve only the game asset directories. Never expose server source or secrets.
  const allowed=/^\/online-v02\/(?:models|animations|textures|audio|effects|scripts|styles|fonts)\/[A-Za-z0-9_.-]+$/;
  if(allowed.test(url.pathname)){
   const filename=path.resolve(publicRoot,'.'+url.pathname);const ext=path.extname(filename).toLowerCase();
   const mime={'.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.mp3':'audio/mpeg','.woff':'font/woff','.gz':'application/octet-stream','.json':'application/json; charset=utf-8'};
   if(filename.startsWith(publicRoot+path.sep)&&Object.hasOwn(mime,ext)){
    try{
     const st=fs.statSync(filename);
     if(st.isFile()){
      res.writeHead(200,{'Content-Type':mime[ext],'Content-Length':st.size,'Cache-Control':'public, max-age=300'});
      if(req.method==='HEAD')return res.end();
      const stream=fs.createReadStream(filename);stream.on('error',()=>res.destroy());return stream.pipe(res);
     }
    }catch{}
   }
  }
  res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Not found');
 });
 const wss=new WebSocketServer({noServer:true,clientTracking:false,maxPayload:8192,perMessageDeflate:false});
 server.on('upgrade',(req,socket,head)=>{
  let p;try{p=new URL(req.url,'http://local').pathname}catch{socket.destroy();return}
  if(p!=='/ws'||!allowedOrigin(req)||connections.size>=maxClients){
   const status=p!=='/ws'?'404 Not Found':!allowedOrigin(req)?'403 Forbidden':'503 Service Unavailable';
   socket.end('HTTP/1.1 '+status+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');return
  }
  wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
 });
 function send(c,message,critical=false){
  if(!c||c.ws.readyState!==WebSocket.OPEN)return false;
  if(c.ws.bufferedAmount>256*1024){if(critical)c.ws.close(1013,'Slow connection');return false}
  try{c.ws.send(JSON.stringify(message),err=>{if(err)c.ws.terminate()});return true}catch{return false}
 }
 function queueNotice(c){
  const q=waiting.get(c.room)||[];
  send(c,{t:'waiting',position:q.indexOf(c)+1},true)
 }
 function removeQueue(c){
  if(!c.room)return;
  const room=c.room,q=waiting.get(room);c.room=null;
  if(!q)return;
  const idx=q.indexOf(c);if(idx>=0)q.splice(idx,1);
  if(!q.length)waiting.delete(room);else for(const member of q)queueNotice(member);
 }
 function removeMatch(c,reason='Opponent disconnected.'){
  const m=c.match;if(!m)return;
  matches.delete(m.id);
  for(const player of m.clients){
   player.match=null;player.fighter=null;player.rematch=false;player.lastInput=0;
   if(player!==c)send(player,{t:'opponent_left',message:reason},true)
  }
  tryPairAll();
 }
 function startMatch(a,b){
  const requestedA=a.preferred,requestedB=b.preferred;
  const pick=(other)=>other==='iap'?'graft':'iap';
  const ca=requestedA|| (requestedB?pick(requestedB):'iap'),cb=requestedB||pick(ca);
  const characters=duelRoster(ca,cb),engine=createDuelEngine({characters}),id=randomUUID();
  const match={id,engine,clients:[a,b],lastBroadcast:0,overAt:0};
  matches.set(id,match);
  a.match=b.match=match;a.fighter=characters.iap===ca?'iap':'graft';b.fighter=duelOther(a.fighter);a.room=b.room=null;a.rematch=b.rematch=false;
  a.lastInput=b.lastInput=performance.now();a.seq=b.seq=0;
  const snapshot=engine.snapshot();
  for(const c of [a,b])send(c,{t:'start',version:NET_VERSION,match:id,fighter:c.fighter,snapshot},true)
 }
 function tryPair(room){
  const q=waiting.get(room);
  if(!q)return;
  while(q.length>=2&&matches.size<maxMatches){
   const first=q.findIndex((x,i)=>q.some((y,j)=>i!==j&&(!x.preferred||!y.preferred||x.preferred!==y.preferred)));
   if(first<0)break;
   const a=q.splice(first,1)[0],second=q.findIndex(y=>!a.preferred||!y.preferred||a.preferred!==y.preferred),b=q.splice(second,1)[0];
   if(a.ws.readyState!==WebSocket.OPEN){a.room=null;if(b.ws.readyState===WebSocket.OPEN)q.unshift(b);else b.room=null;continue}
   if(b.ws.readyState!==WebSocket.OPEN){b.room=null;q.unshift(a);continue}
   startMatch(a,b)
  }
  if(!q.length)waiting.delete(room);else for(const c of q)queueNotice(c)
 }
 function tryPairAll(){for(const room of waiting.keys())tryPair(room)}
 function enqueue(c,requestedRoom){
  if(c.match||c.room)return;
  const room=typeof requestedRoom==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(requestedRoom)?requestedRoom:'public';
  c.room=room;const q=waiting.get(room)||[];q.push(c);waiting.set(room,q);tryPair(room)
 }
 function acceptSequence(c,m){
  if(!Number.isSafeInteger(m.seq)||m.seq<=c.seq||m.seq>Number.MAX_SAFE_INTEGER-1)return false;
  c.seq=m.seq;return true
 }
 function handle(c,m){
  if(!m||Array.isArray(m)||typeof m.t!=='string')return;
  if(m.t==='ping'){if(Number.isFinite(m.at))send(c,{t:'pong',at:m.at});return}
  if(m.t==='join'){
   if(m.version!==NET_VERSION){send(c,{t:'error',message:'Different game version. Refresh both devices.'},true);c.ws.close(1008,'Version mismatch');return}
   c.preferred=['iap','graft','granny'].includes(m.character)?m.character:null;enqueue(c,m.room);return
  }
  if(m.t==='leave'){removeQueue(c);removeMatch(c,'Opponent returned to the menu.');return}
  const match=c.match;if(!match||m.match!==match.id||m.round!==match.engine.state.round)return;
  const engine=match.engine,fighter=c.fighter;
  if(m.t==='input'){
   if(!acceptSequence(c,m))return;
   c.lastInput=performance.now();engine.setInput(fighter,m.input);
  }else if(m.t==='attack'){
   if(!acceptSequence(c,m)||typeof m.move!=='string')return;
   engine.attack(fighter,m.move);
  }else if(m.t==='rematch'&&engine.state.phase==='over'){
   c.rematch=true;
   if(match.clients.every(p=>p.rematch)){
    engine.newRound();match.overAt=0;match.lastBroadcast=0;
    for(const p of match.clients){p.rematch=false;p.lastInput=performance.now();send(p,{t:'round',match:match.id,snapshot:engine.snapshot()},true)}
   }else{
    for(const p of match.clients)send(p,{t:'rematch_status',match:match.id,yours:p.rematch},true)
   }
  }
 }
 wss.on('connection',(ws)=>{
  const c={ws,room:null,match:null,fighter:null,rematch:false,lastInput:0,seq:0,alive:true,lastRate:performance.now(),messages:0};
  connections.add(c);
  ws.on('pong',()=>{c.alive=true});
  ws.on('message',(bytes,binary)=>{
   const now=performance.now();if(now-c.lastRate>1000){c.lastRate=now;c.messages=0}
   if(++c.messages>90){ws.close(1008,'Message rate exceeded');return}
   if(binary)return;let m;try{m=JSON.parse(bytes.toString('utf8'))}catch{return}
   handle(c,m)
  });
  ws.on('error',()=>{});
  ws.on('close',()=>{connections.delete(c);removeQueue(c);removeMatch(c)});
  send(c,{t:'hello',version:NET_VERSION},true)
 });
 // One fixed-step clock for all matches, independent of users' frame rates.
 let last=performance.now(),accumulator=0;
 const timer=setInterval(()=>{
  const now=performance.now();accumulator+=Math.min(150,now-last);last=now;
  while(accumulator>=1000/DUEL_HZ){
   accumulator-=1000/DUEL_HZ;
   for(const match of matches.values()){
    const engine=match.engine;
    for(const c of match.clients)if(now-c.lastInput>750)engine.setInput(c.fighter,null);
    const was=engine.state.phase;
    if(was!=='over')engine.step();
    const state=engine.state;
    if(state.phase==='over'&&!match.overAt)match.overAt=now;
    if(match.overAt&&now-match.overAt>5*60*1000){removeMatch(match.clients[0],'Match expired. Find a new opponent.');send(match.clients[0],{t:'opponent_left',message:'Match expired. Find a new opponent.'},true);continue}
    if(was!==state.phase||(!match.overAt&&state.tick%3===0)||match.overAt&&now-match.lastBroadcast>=500){
     match.lastBroadcast=now;const snapshot=engine.snapshot();
     for(const c of match.clients)send(c,{t:'state',match:match.id,snapshot},was!==state.phase);
    }
   }
  }
 },8);timer.unref();
 const heartbeat=setInterval(()=>{
  for(const c of connections){
   if(!c.alive){c.ws.terminate();continue}
   c.alive=false;try{c.ws.ping()}catch{c.ws.terminate()}
  }
 },15000);heartbeat.unref();
 async function close(){clearInterval(timer);clearInterval(heartbeat);for(const c of connections)c.ws.terminate();await new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.()});wss.close()}
 return {server,wss,close,connections,matches,waiting}
}
if(require.main===module){
 const service=createServer();
 const port=Number(process.env.PORT)||3000;
 service.server.listen(port,'0.0.0.0',()=>console.log('GlifTek Combat Dojo listening on port '+port));
 for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>service.close().then(()=>process.exit(0)));
}
module.exports={createServer,NET_VERSION};

