/* Shared sanctuary: entirely optional, no ranking credential, no physics on peers. */
(function(root){
"use strict";
const settings=root.INVASION_SETTINGS||{};
const DEFAULT_ENDPOINT="wss://olimpo-paseo.ferqueve.workers.dev/room";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALIAS=/^[\p{L}\p{N}_ -]{2,24}$/u;
const VALID_HEROES=["Aster","Nerea","Talos","Selene","Orion"];
const HERO_FRAMES={Aster:0,Nerea:5,Talos:6,Selene:7,Orion:8};
const RATE=160, HEARTBEAT=15000, MAX_PEERS=11;
const safeAlias=a=>typeof a==="string"&&ALIAS.test(a.trim())?a.trim():"Visitante";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Math.round(n)));
function validPeer(p){return p&&typeof p.id==="string"&&UUID.test(p.id)&&typeof p.alias==="string"&&ALIAS.test(p.alias)&&VALID_HEROES.includes(p.hero)&&Number.isFinite(p.x)&&p.x>=0&&p.x<=800&&Number.isFinite(p.y)&&p.y>=0&&p.y<=600&&typeof p.moving==="boolean"&&typeof p.left==="boolean"}
class Connection{
 constructor({url,alias,hero,WebSocketClass,now=()=>Date.now(),onStatus=()=>{},onPeer=()=>{},onLeave=()=>{},onClear=()=>{}}){
  Object.assign(this,{url,alias:safeAlias(alias),hero,WebSocketClass,now,onStatus,onPeer,onLeave,onClear});
  this.socket=null;this.active=false;this.suspended=false;this.ready=false;this.self=null;this.peers=new Map();this.retryAt=0;this.attempt=0;this.lastSent=0;this.lastPing=0;this.lastPosition=null;this.position={x:400,y:372,moving:false,left:false};
 }
 status(text){this.onStatus(text,this.ready?this.peers.size+1:null)}
 clear(){this.peers.clear();this.self=null;this.ready=false;this.onClear()}
 detach(){const s=this.socket;this.socket=null;if(s){s.onopen=s.onmessage=s.onclose=s.onerror=null;try{s.close(1000,"Leaving room")}catch{}}this.clear()}
 start(position){if(this.active)return;this.active=true;this.position=position||this.position;this.retryAt=0;this.tick(this.position)}
 stop(){this.active=false;this.detach()}
 suspend(){this.suspended=true;this.detach();this.status("Sala en pausa · pestaña oculta")}
 resume(){if(!this.active||!this.suspended)return;this.suspended=false;this.attempt=0;this.retryAt=0;this.tick(this.position)}
 fail(){
  if(!this.active||this.suspended)return;
  this.detach();
  this.attempt++;
  this.retryAt=this.attempt>=5?Infinity:this.now()+Math.min(30000,1000*2**Math.min(this.attempt,5));
  this.status("Sin conexión al paseo · podés seguir jugando");
 }
 connect(){
  if(!this.WebSocketClass||!this.url){this.retryAt=Infinity;this.status("Paseo sin conexión · modo individual");return}
  let s;try{s=new this.WebSocketClass(this.url)}catch{this.fail();return}
  this.socket=s;this.startedAt=this.now();this.status("Conectando al paseo…");
  s.onopen=()=>{if(this.socket===s)this.send({type:"join",alias:this.alias,hero:this.hero,...this.position})};
  s.onmessage=e=>{if(this.socket===s)this.receive(e.data)};
  s.onclose=()=>{if(this.socket===s)this.fail()};
  s.onerror=()=>{if(this.socket===s)this.fail()};
 }
 send(message){
  if(this.socket?.readyState!==1||this.socket.bufferedAmount>32768)return false;
  try{this.socket.send(JSON.stringify(message));return true}catch{this.fail();return false}
 }
 receive(raw){
  if(typeof raw!=="string"||raw.length>20000)return;
  let p;try{p=JSON.parse(raw)}catch{return}
  if(p?.type==="welcome"&&!this.ready&&UUID.test(p.id||"")&&Array.isArray(p.peers)&&p.peers.length<=MAX_PEERS){
   this.clear();this.self=p.id;this.ready=true;this.attempt=0;this.lastSent=this.lastPing=this.now();this.lastPosition=null;
   for(const peer of p.peers)this.accept(peer);
   this.status("Paseo compartido");return;
  }
  if(!this.ready)return;
  if(p?.type==="peer"){this.accept(p.peer);this.status("Paseo compartido")}
  else if(p?.type==="leave"&&this.peers.delete(p.id)){this.onLeave(p.id);this.status("Paseo compartido")}
 }
 accept(peer){
  if(!validPeer(peer)||peer.id===this.self||(!this.peers.has(peer.id)&&this.peers.size>=MAX_PEERS))return;
  this.peers.set(peer.id,peer);this.onPeer(peer);
 }
 tick(position){
  if(!this.active||this.suspended)return;
  const now=this.now();this.position={x:clamp(position.x,0,800),y:clamp(position.y,0,600),moving:!!position.moving,left:!!position.left};
  if(!this.socket){if(now>=this.retryAt)this.connect();return}
  if(!this.ready){if(now-this.startedAt>8000)this.fail();return}
  const prev=this.lastPosition,p=this.position;
  const changed=!prev||p.x!==prev.x||p.y!==prev.y||p.moving!==prev.moving||p.left!==prev.left;
  if(changed&&now-this.lastSent>=RATE){if(this.send({type:"move",...p})){this.lastSent=this.lastPing=now;this.lastPosition={...p}}}
  else if(now-this.lastPing>=HEARTBEAT){if(this.send({type:"ping"}))this.lastPing=now}
 }
}
function mount(scene,alias,hero){
 const visuals=new Map(),get=id=>document.getElementById(id),label=get("room-status");
 const remove=id=>{const visual=visuals.get(id);if(visual){visual.sprite.destroy();visual.label.destroy();visuals.delete(id)}};
 const clear=()=>{for(const id of [...visuals.keys()])remove(id)};
 const status=(text,count)=>{if(label){const next=text+(count===null?"":" · "+count+" visitante"+(count===1?"":"s"));if(label.textContent!==next)label.textContent=next}};
 const upsert=p=>{
  let v=visuals.get(p.id);
  if(!v){
   const frame=HERO_FRAMES[p.hero];
   const sprite=scene.add.sprite(p.x,p.y,scene.warriorTexture(frame),scene.warriorFrame(frame)).setDisplaySize(56,56).setDepth(2.9).setAlpha(.83);
   scene.resetMotion(sprite,frame);
   const name=scene.add.text(p.x,p.y-34,p.alias+" #"+p.id.slice(0,4).toUpperCase(),{fontFamily:"Arial, sans-serif",fontSize:"12px",color:"#fff6cf",stroke:"#14251e",strokeThickness:3}).setOrigin(.5).setDepth(5);
   v={sprite,label:name,target:p,clock:scene.rest?.clock||0};visuals.set(p.id,v);
  }
  v.target=p;
 };
 const allowed=settings.edition!=="portal"&&root.location?.hostname===settings.productionHost;
 const url=allowed?(settings.roomEndpoint===undefined?DEFAULT_ENDPOINT:settings.roomEndpoint):"";
 const connection=new Connection({url:typeof url==="string"&&/^wss:\/\//i.test(url)?url:"",alias,hero,WebSocketClass:root.WebSocket,onStatus:status,onPeer:upsert,onLeave:remove,onClear:clear});
 const state=moving=>({x:scene.player.x,y:scene.player.y,moving,left:!!scene.player.flipX});
 connection.start(state(false));
 if(document.hidden)connection.suspend();
 return {
  tick(delta,moving){
   connection.tick(state(moving));
   for(const v of visuals.values()){
    const {sprite,target:t}=v,blend=1-Math.exp(-Math.min(Math.max(delta,0),100)/75);
    const dx=t.x-sprite.x,dy=t.y-sprite.y;
    sprite.setPosition(sprite.x+dx*blend,sprite.y+dy*blend);
    const animate=t.moving&&(Math.abs(dx)+Math.abs(dy)>0.7);
    v.clock+=Math.min(Math.max(delta,0),100);
    if(scene.motionReady&&root.InvasionMotion)root.InvasionMotion.tick(sprite,v.clock,animate,t.left?-1:1);
    else sprite.setFlipX(t.left);
    v.label.setPosition(sprite.x,sprite.y-34);
   }
  },
  suspend(){connection.suspend()},resume(){connection.resume()},close(){connection.stop();clear()}
 };
}
const api={Connection,mount,safeAlias,validPeer};
if(typeof module==="object"&&module.exports)module.exports=api;else root.InvasionRoom=api;
})(typeof window!=="undefined"?window:globalThis);
