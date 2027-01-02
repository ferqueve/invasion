import { DurableObject } from "cloudflare:workers";

const ORIGIN = "https://invasion.guerrerosdelolimpo.com";
const MAX_CONNECTIONS = 12, EXPIRE_MS = 60000, MIN_MOVE_MS = 125;
const ALIAS = /^[\p{L}\p{N}_ -]{2,24}$/u;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,Math.round(n)));
const validPosition=p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&typeof p.moving==="boolean"&&typeof p.left==="boolean";
const actor=s=>({id:s.id,alias:s.alias,hero:s.hero,x:s.x,y:s.y,moving:s.moving,left:s.left});
const send=(ws,body)=>{try{ws.send(JSON.stringify(body));return true}catch{return false}};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
function sameOrigin(request){return request.headers.get("Origin")===ORIGIN}

export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  if(url.pathname==="/health"&&request.method==="GET")return reply({success:true,service:"olimpo-paseo",version:1});
  if(url.pathname!=="/room")return reply({error:"Not found"},404);
  if(request.method!=="GET"||request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return reply({error:"WebSocket required"},426);
  if(!sameOrigin(request))return reply({error:"Origin not allowed"},403);
  return env.ROOM.get(env.ROOM.idFromName("paseo-v1")).fetch(request);
 }
};

export class PaseoRoom extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.state=ctx}
 sockets(){return this.state.getWebSockets()}
 data(ws){try{return ws.deserializeAttachment()}catch{return null}}
 peers(exclude){return this.sockets().filter(w=>w!==exclude).map(w=>this.data(w)).filter(s=>s?.joined&&!s.closed).map(actor)}
 broadcast(body,exclude){for(const w of this.sockets()){const s=this.data(w);if(w!==exclude&&s?.joined&&!s.closed)send(w,body)}}
 remove(ws,code=1000,reason="Leave"){
  const s=this.data(ws);
  if(s&&!s.closed){
   ws.serializeAttachment({...s,closed:true});
   if(s.joined)this.broadcast({type:"leave",id:s.id},ws);
  }
  try{ws.close(code,reason)}catch{}
 }
 prune(now=Date.now()){
  for(const ws of this.sockets()){
   const s=this.data(ws);
   if(s&&!s.closed&&now-s.lastSeen>EXPIRE_MS)this.remove(ws,1000,"Expired");
  }
 }
 async fetch(request){
  if(!sameOrigin(request)||request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return reply({error:"Invalid upgrade"},403);
  this.prune();
  if(this.sockets().filter(ws=>!this.data(ws)?.closed).length>=MAX_CONNECTIONS)return reply({error:"Room full"},503);
  const [client,server]=Object.values(new WebSocketPair());
  this.state.acceptWebSocket(server);
  const now=Date.now();
  // Connection-only identifier; never use the ranking UUID or store positions in D1.
  server.serializeAttachment({id:crypto.randomUUID(),joined:false,closed:false,lastSeen:now,lastMove:0});
  return new Response(null,{status:101,webSocket:client});
 }
 webSocketMessage(ws,message){
  const now=Date.now(),s=this.data(ws);
  if(!s||s.closed)return;
  if(now-s.lastSeen>EXPIRE_MS){this.remove(ws,1000,"Expired");return}
  if(typeof message!=="string"||message.length>512){this.remove(ws,1008,"Invalid message");return}
  let p;try{p=JSON.parse(message)}catch{this.remove(ws,1008,"Invalid JSON");return}
  if(!p||typeof p!=="object"){this.remove(ws,1008,"Invalid message");return}
  if(!s.joined){
   if(p.type!=="join"||!["Aster","Nerea","Talos","Selene","Orion"].includes(p.hero)||!validPosition(p)){this.remove(ws,1008,"Join required");return}
   const raw=typeof p.alias==="string"?p.alias.trim():"";
   const alias=ALIAS.test(raw)?raw:"Visitante";
   const next={...s,joined:true,alias,hero:p.hero,x:clamp(p.x,0,800),y:clamp(p.y,0,600),moving:false,left:p.left,lastSeen:now,lastMove:now};
   ws.serializeAttachment(next);
   this.prune(now);
   send(ws,{type:"welcome",id:next.id,peers:this.peers(ws)});
   this.broadcast({type:"peer",peer:actor(next)},ws);
   return;
  }
  if(p.type==="ping"){
   if(now-s.lastSeen>=1000){ws.serializeAttachment({...s,lastSeen:now});this.prune(now)}
   return;
  }
  if(p.type!=="move"||!validPosition(p)){this.remove(ws,1008,"Invalid movement");return}
  if(now-s.lastMove<MIN_MOVE_MS)return;
  // Display-only avatars: bounded coordinates, bounded rate, no combat authority.
  const next={...s,x:clamp(p.x,0,800),y:clamp(p.y,0,600),moving:p.moving,left:p.left,lastSeen:now,lastMove:now};
  ws.serializeAttachment(next);
  this.prune(now);
  this.broadcast({type:"peer",peer:actor(next)},ws);
 }
 webSocketClose(ws,code,reason,wasClean){this.remove(ws)}
 webSocketError(ws,error){this.remove(ws,1011,"Disconnected")}
}
