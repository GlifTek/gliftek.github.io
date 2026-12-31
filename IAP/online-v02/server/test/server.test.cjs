'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {WebSocket}=require('ws');
const {createServer,NET_VERSION}=require('../server.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function peer(url,origin){
 const ws=new WebSocket(url,{origin}),messages=[],waiters=[];
 ws.on('message',data=>{
  const message=JSON.parse(data.toString());messages.push(message);
  for(let i=waiters.length-1;i>=0;i--){const w=waiters[i];if(w.predicate(message)){waiters.splice(i,1);clearTimeout(w.timer);w.resolve(message)}}
 });
 ws.on('error',()=>{});
 const wait=(predicate,ms=7000)=>new Promise((resolve,reject)=>{
  const old=messages.find(predicate);if(old)return resolve(old);
  const w={predicate,resolve,timer:setTimeout(()=>{const i=waiters.indexOf(w);if(i>=0)waiters.splice(i,1);reject(Error('Timed out waiting for message'))},ms)};waiters.push(w)
 });
 return {ws,messages,wait,send:o=>ws.send(JSON.stringify(o)),async open(){await once(ws,'open')},close(){if(ws.readyState===WebSocket.OPEN)ws.close()}};
}
test('real WebSocket matchup, authoritative combat, rematch and disconnect',async(t)=>{
 const app=createServer();
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 t.after(()=>app.close());
 const port=app.server.address().port,origin='http://127.0.0.1:'+port,url='ws://127.0.0.1:'+port+'/ws';
 const health=await fetch(origin+'/health');assert.equal((await health.json()).version,NET_VERSION);
 const html=await fetch(origin+'/');assert.equal(html.status,200);assert.match(await html.text(),/id="mode-online"/);
 // A different allowed room must not be paired into the public match.
 const q=peer(url,origin),a=peer(url,origin),b=peer(url,origin);
 await Promise.all([q.open(),a.open(),b.open()]);
 q.send({t:'join',version:NET_VERSION,room:'unrelated'});
 a.send({t:'join',version:NET_VERSION,room:'public'});
 await a.wait(m=>m.t==='waiting');
 b.send({t:'join',version:NET_VERSION,room:'public'});
 const [ma,mb]=await Promise.all([a.wait(m=>m.t==='start'),b.wait(m=>m.t==='start')]);
 assert.equal(ma.fighter,'iap');assert.equal(mb.fighter,'graft');assert.equal(ma.match,mb.match);
 assert.equal(q.messages.some(m=>m.t==='start'),false);
 const match=ma.match,round=ma.snapshot.round;
 const pkt=(t,data={})=>({t,match,round,...data});
 const fight=await a.wait(m=>m.t==='state'&&m.snapshot.phase==='fight');assert.equal(fight.snapshot.count,0);
 let as=0,bs=0;
 for(let i=0;i<8;i++){
  a.send(pkt('input',{seq:++as,input:{x:1,z:0,guard:false}}));b.send(pkt('input',{seq:++bs,input:{x:-1,z:0,guard:false}}));await delay(70)
 }
 a.send(pkt('input',{seq:++as,input:{x:0,z:0}}));b.send(pkt('input',{seq:++bs,input:{x:0,z:0}}));
 const near=await a.wait(m=>m.t==='state'&&m.snapshot.players.iap.x>-.65&&m.snapshot.players.graft.x<.65);
 assert(near.snapshot.players.iap.x>-1.12);
 // A client cannot choose the other player's move.
 a.send(pkt('attack',{seq:++as,move:'bloom',fighter:'graft'}));
 await delay(90);assert.equal(app.matches.get(match).engine.state.players.graft.move,null);
 // Real attack message, real damage from simulated hit windows.
 a.send(pkt('attack',{seq:++as,move:'kick'}));
 const hit=await b.wait(m=>m.t==='state'&&m.snapshot.players.graft.hp<100);
 assert.equal(hit.snapshot.players.graft.hp,87);
 const same=await a.wait(m=>m.t==='state'&&m.snapshot.players.graft.hp===87);
 assert.equal(same.snapshot.players.graft.hp,hit.snapshot.players.graft.hp);
 // Exercise guarding and knockout through real packets; speed up the end
 // by setting authoritative HP within the test harness, not client messages.
 await delay(2500);
 const engine=app.matches.get(match).engine;
 engine.state.players.iap.x=-.53;engine.state.players.graft.x=.53;engine.state.players.iap.z=engine.state.players.graft.z=0;
 engine.state.players.graft.hp=1;
 b.send(pkt('input',{seq:++bs,input:{guard:true}}));await delay(120);
 a.send(pkt('attack',{seq:++as,move:'kick'}));
 const keepGuard=setInterval(()=>b.send(pkt('input',{seq:++bs,input:{guard:true}})),50);
 const over=await b.wait(m=>m.t==='state'&&m.snapshot.phase==='over').finally(()=>clearInterval(keepGuard));
 assert.equal(over.snapshot.winner,'iap');assert(over.snapshot.events.some(e=>e.blocked));
 a.send(pkt('rematch'));const waiting=await a.wait(m=>m.t==='rematch_status');assert.equal(waiting.yours,true);
 b.send(pkt('rematch'));const next=await a.wait(m=>m.t==='round');assert.equal(next.snapshot.round,round+1);assert.equal(next.snapshot.players.graft.hp,100);
 assert.equal((await b.wait(m=>m.t==='round')).snapshot.round,round+1);
 b.close();await a.wait(m=>m.t==='opponent_left');assert.equal(app.matches.size,0);
 a.close();q.close();
});
test('matchmaking cancellation, origin restriction and protocol mismatch',async(t)=>{
 const app=createServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));t.after(()=>app.close());
 const port=app.server.address().port,origin='http://127.0.0.1:'+port,url='ws://127.0.0.1:'+port+'/ws';
 const bad=new WebSocket(url,{origin:'https://unknown.invalid'});bad.on('error',()=>{});
 const [,res]=await once(bad,'unexpected-response');assert.equal(res.statusCode,403);res.resume();bad.terminate();
 const old=peer(url,origin);await old.open();old.send({t:'join',version:1});assert.match((await old.wait(m=>m.t==='error')).message,/version/i);
 const a=peer(url,'https://gliftek.com');await a.open();a.send({t:'join',version:NET_VERSION});await a.wait(m=>m.t==='waiting');
 a.send({t:'leave'});await delay(60);assert.equal(app.waiting.size,0);a.close();
});
