/* Private persistent career. The server calculates XP; run IDs make retries safe. */
(function(root){
"use strict";
const ranks=[[100,"Leyenda del Olimpo"],[75,"Inmortal"],[50,"Campeón del Olimpo"],[35,"Guardián de Oro"],[20,"Guardián de Plata"],[10,"Guardián de Bronce"],[5,"Guerrero"],[1,"Aspirante"]];
function level(xp){
 xp=Math.max(0,Number(xp)||0);
 const n=Math.min(100,1+Math.floor(Math.sqrt(xp/100))),floor=100*(n-1)**2,next=100*n*n;
 return {level:n,title:ranks.find(r=>n>=r[0])[1],progress:n===100?1:(xp-floor)/(next-floor),remaining:n===100?0:next-xp};
}
function xp(r){return 2*(r.soldiers+r.bronze+r.silver)+25*r.bosses+40*r.phases+(r.outcome==="victory"?100:0)}
const api={level,xp};
if(typeof module==="object"&&module.exports){module.exports=api;return}
const $=id=>document.getElementById(id),settings=root.INVASION_SETTINGS||{};
const endpoint=(settings.rankingEndpoint||"").replace(/\/scores\/?$/,"/profile/v1");
const enabled=settings.edition!=="portal"&&location.hostname===settings.productionHost&&/^https:\/\/.+\/profile\/v1$/.test(endpoint);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PLAYER_KEY="disenoit.olympus.invasion.player-id.v1",PREFIX="disenoit.olympus.invasion.profile-pending.v1.";
const fields=["xp","runs","victories","phases","soldiers","bronze","silver","bosses","bestScore"];
const alias= $("ranking-alias"),panel=$("career-panel"),status=$("career-status"),refresh=$("career-refresh");
let activeRun=null,flushing=null,lastProfile=null,lastProfileIdentity="",readVersion=0;
const memory=new Map();
function identity(){try{const id=localStorage.getItem(PLAYER_KEY);return UUID.test(id||"")?id.toLowerCase():""}catch{return ""}}
function validAlias(){return /^[\p{L}\p{N}_ -]{2,24}$/u.test(alias?.value.trim()||"")}
function say(msg){if(status)status.textContent=msg}
function result(runId,msg){if(activeRun?.runId===runId&&$("career-result")){$("career-result").textContent=msg;$("career-result").hidden=false}}
function render(p){
 if(!p||!fields.every(k=>Number.isSafeInteger(p[k])&&p[k]>=0))throw Error("Invalid profile");
 const id=identity();if(lastProfileIdentity===id&&lastProfile&&p.xp<lastProfile.xp)return;
 lastProfile=p;lastProfileIdentity=id;const l=level(p.xp);
 $("career-rank").textContent=l.title+" · Nivel "+l.level;
 $("career-xp").textContent=p.xp.toLocaleString("es-UY")+" XP"+(l.remaining?" · "+l.remaining.toLocaleString("es-UY")+" para el próximo nivel":" · Nivel máximo");
 $("career-progress").value=l.progress;
 for(const [id,n] of [["career-runs",p.runs],["career-victories",p.victories],["career-phases",p.phases],["career-kills",p.soldiers+p.bronze+p.silver],["career-bosses",p.bosses],["career-best",p.bestScore]])$(id).textContent=n.toLocaleString("es-UY");
 $("career-stats").hidden=false;$("career-room").textContent=l.title+" · Nivel "+l.level;
}
async function request(payload){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
 try{
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),credentials:"omit",cache:"no-store",signal:controller.signal,keepalive:payload.action==="submit"});
  if(!response.ok){const e=Error("HTTP "+response.status);e.status=response.status;throw e}
  const data=await response.json();if(data.success!==true)throw Error("Invalid response");return data;
 }finally{clearTimeout(timer)}
}
function pending(){
 const items=new Map(memory);
 try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(PREFIX)){try{const p=JSON.parse(localStorage.getItem(key));if(p?.action==="submit"&&UUID.test(p.playerId)&&UUID.test(p.run?.runId))items.set(key,p)}catch{}}}}catch{}
 return items;
}
function remove(key){memory.delete(key);try{localStorage.removeItem(key)}catch{}}
function flush(){
 if(!enabled)return Promise.resolve(false);
 if(flushing)return flushing;
 flushing=(async()=>{
  const attempted=new Set();
  for(;;){
   const item=[...pending()].find(([key])=>!attempted.has(key));if(!item)return true;
   const [key,p]=item;attempted.add(key);
   try{
    const data=await request(p);
    if(!Number.isSafeInteger(data.earned)||data.earned<0)throw Error("Invalid XP");
    // A successfully committed run is removed only after confirmation.
    if(identity()===p.playerId&&validAlias()){root.InvasionHeroes?.apply(p.playerId,data.unlocked);render(data.profile);say("Progreso sincronizado.")}
    remove(key);result(p.run.runId,"+"+data.earned+" XP registrados en tu perfil.");
   }catch(e){
    if(e.status===400||e.status===403){remove(key);result(p.run.runId,"El servidor rechazó los datos de progreso.");say("Una partida no pudo validarse.");continue}
    result(p.run.runId,"XP pendiente de sincronización. Se reintentará al volver al menú o recargar.");
    say("Progreso pendiente. Podés reintentar la sincronización.");return false;
   }
  }
 })().finally(()=>{flushing=null});
 return flushing;
}
async function load(){
 if(!enabled)return;
 const version=++readVersion,id=identity();
 if(!validAlias()||!id){$("career-stats").hidden=true;$("career-room").textContent="";say("Elegí un alias y completá una partida para crear tu perfil.");return}
 refresh.disabled=true;
 try{
  if(!await flush())return;
  const data=await request({action:"read",playerId:id});
  if(version===readVersion&&identity()===id&&validAlias()){root.InvasionHeroes?.apply(id,data.unlocked);render(data.profile);say("Progreso guardado en este navegador.")}
 }catch{if(version===readVersion)say("Perfil no disponible. Podés seguir jugando.")}
 finally{refresh.disabled=false}
}
function begin(name){
 activeRun=null;
 if(!enabled||!name)return null;
 const playerId=identity();if(!playerId)return null;
 try{const runId=crypto.randomUUID();activeRun={playerId,runId};return activeRun}catch{return null}
}
function preview(id,run,revive){
 if(!id)return;
 result(id.runId,"+"+xp(run)+" XP estimados"+(revive?" · se guardarán al finalizar la partida.":" · sincronizando…"));
}
function submit(id,run){
 if(!enabled||!id)return;
 const key=PREFIX+id.runId,p={action:"submit",playerId:id.playerId,run:{...run,runId:id.runId}};
 memory.set(key,p);
 try{localStorage.setItem(key,JSON.stringify(p))}catch{}
 // Start even during pagehide; keepalive is enabled and the persistent queue is retried.
 void flush();
}
function openMenu(){activeRun=null;if(enabled&&pending().size)void flush()}
function roomLabel(){if(!enabled||!validAlias())return "";const l=lastProfile&&level(lastProfile.xp);return l?l.title+" · Nivel "+l.level:""}
function applyMissionProfile(id,p){
 if(enabled&&validAlias()&&identity()===id){try{render(p);say("Progreso sincronizado.")}catch{}}
}
root.InvasionProfile=Object.freeze({...api,begin,preview,submit,openMenu,roomLabel,syncPending:flush,applyMissionProfile});
if(!enabled)return;
panel.hidden=false;refresh.addEventListener("click",load);
alias.addEventListener("input",()=>{readVersion++;if(!validAlias()){$("career-stats").hidden=true;$("career-room").textContent="";say("Elegí un alias para progresar.")}});
void load();
})(typeof window!=="undefined"?window:globalThis);
