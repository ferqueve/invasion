// Simulated Cloudflare WebSocketPair and hibernation attachments; no live network.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),{webcrypto}=require("node:crypto");
let clock=10000;
class WS{
 constructor(){this.sent=[];this.closed=false}
 serializeAttachment(a){this.attachment=structuredClone(a)}
 deserializeAttachment(){return structuredClone(this.attachment)}
 send(s){if(this.closed)throw Error("closed");this.sent.push(JSON.parse(s))}
 close(){this.closed=true}
}
const sockets=[];
const state={getWebSockets:()=>sockets,acceptWebSocket:ws=>sockets.push(ws)};
class Pair {constructor(){this[0]=new WS();this[1]=new WS()}}
class FakeResponse{constructor(body,init){this.body=body;Object.assign(this,init)}}
const ctx={DurableObject:class{},Response:FakeResponse,crypto:webcrypto,WebSocketPair:Pair,Date:class extends Date{static now(){return clock}},URL,console};
vm.createContext(ctx);
const raw=fs.readFileSync(path.join(__dirname,"..","src/index.js"),"utf8");
vm.runInContext(raw.replace(/^import[^\n]*\n/,"").replace("export default {","globalThis.worker={").replace("export class PaseoRoom","globalThis.PaseoRoom=class PaseoRoom"),ctx);
const req=(origin="https://invasion.guerrerosdelolimpo.com",route="/room",upgrade="websocket")=>({url:"https://example.test"+route,method:"GET",headers:{get:n=>n==="Origin"?origin:n==="Upgrade"?upgrade:null}});
const env={ROOM:{idFromName:n=>n,get:id=>({fetch:r=>room.fetch(r)})}};
let room=new ctx.PaseoRoom(state,env);
const msg=(ws,p)=>room.webSocketMessage(ws,JSON.stringify(p));
const join=(ws,alias="Fernando",hero="Aster")=>msg(ws,{type:"join",alias,hero,x:400,y:372,moving:false,left:false});
(async()=>{
 assert.equal((await ctx.worker.fetch(req("https://evil.example"),env)).status,403);
 assert.equal((await ctx.worker.fetch(req(undefined,"/health"),env)).status,200);
 assert.equal((await ctx.worker.fetch(req(undefined,"/room","http"),env)).status,426);
 assert.equal((await ctx.worker.fetch(req(),env)).status,101);const a=sockets.at(-1);join(a);
 assert.equal(a.sent.at(-1).type,"welcome");assert.equal(a.sent.at(-1).peers.length,0);
 await ctx.worker.fetch(req(),env);const b=sockets.at(-1);join(b,"Fernando","Nerea");
 assert.equal(b.sent[0].peers.length,1);assert.notEqual(a.attachment.id,b.attachment.id);assert.equal(a.sent.at(-1).peer.hero,"Nerea");
 const before=a.sent.length;msg(b,{type:"move",x:450,y:400,moving:true,left:false});assert.equal(a.sent.length,before);
 clock+=160;msg(b,{type:"move",x:999,y:-5,moving:true,left:false});
 assert.equal(a.sent.at(-1).peer.x,800);assert.equal(a.sent.at(-1).peer.y,0);
 // Hibernation/reconstruction: attachments are the source of truth.
 room=new ctx.PaseoRoom(state,env);clock+=200;msg(a,{type:"move",x:380,y:300,moving:true,left:true});
 assert.equal(b.sent.at(-1).peer.x,380);assert.equal(b.sent.at(-1).peer.left,true);
 room.webSocketClose(b,1000,"",true);assert.equal(a.sent.at(-1).type,"leave");
 assert.equal(a.sent.at(-1).id,b.attachment.id);
 await ctx.worker.fetch(req(),env);const bad=sockets.at(-1);room.webSocketMessage(bad,"bad");assert.ok(bad.closed);
 for(let i=0;i<11;i++){assert.equal((await ctx.worker.fetch(req(),env)).status,101);join(sockets.at(-1),"Visitante")}
 assert.equal((await ctx.worker.fetch(req(),env)).status,503);
 clock+=61000;assert.equal((await ctx.worker.fetch(req(),env)).status,101);
 assert.ok(a.closed);
 console.log("PASS: origin, upgrade, two same-alias visitors, movement bounds/rate, hibernation state, departure, invalid data, capacity and stale cleanup.");
})().catch(e=>{console.error(e);process.exitCode=1});
