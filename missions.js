/* Mission board: the Worker owns the calendar, progress and rewards. */
(function(root){
"use strict";
const $=id=>document.getElementById(id),settings=root.INVASION_SETTINGS||{};
const endpoint=(settings.rankingEndpoint||"").replace(/\/scores\/?$/,"/missions/v1");
const enabled=settings.edition!=="portal"&&location.hostname===settings.productionHost&&/^https:\/\/.+\/missions\/v1$/.test(endpoint);
let generation=0,activeId=null,onClose=null,board=null,tab="daily",busy=false;
const dialog=$("missions-dialog"),status=$("missions-status"),list=$("missions-list"),reset=$("missions-reset"),refresh=$("missions-refresh");
function say(s){status.textContent=s}
function valid(m){return m&&typeof m.id==="string"&&typeof m.period==="string"&&typeof m.title==="string"&&typeof m.description==="string"&&Number.isInteger(m.target)&&m.target>0&&Number.isInteger(m.progress)&&m.progress>=0&&m.progress<=m.target&&Number.isInteger(m.xp)&&m.xp>0&&typeof m.claimed==="boolean"&&typeof m.complete==="boolean"}
function render(){
 list.replaceChildren();
 for(const name of ["daily","heroic"]){const el=$("missions-tab-"+name);el.setAttribute("aria-pressed",String(tab===name))}
 if(!board){reset.textContent="";return}
 const group=board[tab],done=group.filter(m=>m.claimed).length;
 reset.textContent=tab==="daily"?"Renovación: "+new Date(board.resetAt).toLocaleString("es-UY",{dateStyle:"short",timeStyle:"short"})+" (hora local) · "+done+"/"+group.length+" reclamadas":"Misiones permanentes · "+done+"/"+group.length+" reclamadas";
 for(const m of group){
  const item=document.createElement("article"),name=document.createElement("strong"),desc=document.createElement("p"),progress=document.createElement("progress"),foot=document.createElement("div"),count=document.createElement("small"),btn=document.createElement("button");
  item.className="mission-card";name.textContent=m.title;desc.textContent=m.description+(m.unlock?" · Desbloquea a "+m.unlock+".":"");
  progress.max=m.target;progress.value=m.progress;progress.setAttribute("aria-label",m.title);
  foot.className="mission-foot";count.textContent=m.progress+" / "+m.target+" · +"+m.xp+" XP";
  btn.type="button";btn.className="button "+(m.claimed||!m.complete?"outline":"");btn.disabled=busy||m.claimed||!m.complete;btn.textContent=m.claimed?"Recompensa recibida":m.complete?"Reclamar":"En progreso";btn.onclick=()=>void claim(m);
  foot.append(count,btn);item.append(name,desc,progress,foot);list.append(item);
 }
}
async function request(payload){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),6000);
 try{
  const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",cache:"no-store",signal:ctrl.signal,body:JSON.stringify(payload)});
  if(!r.ok){const e=Error("HTTP "+r.status);e.status=r.status;throw e}
  const data=await r.json();
  if(data.success!==true||!Array.isArray(data.daily)||!Array.isArray(data.heroic)||![...data.daily,...data.heroic].every(valid)||!Number.isFinite(Date.parse(data.resetAt)))throw Error("Invalid missions");
  return data;
 }finally{clearTimeout(timer)}
}
async function run(action,m){
 if(busy||!activeId)return;
 busy=true;refresh.disabled=true;render();
 const g=generation,id=activeId;
 say(action==="claim"?"Reclamando recompensa…":"Consultando al Oráculo…");
 try{
  if(action==="read"){await root.InvasionProfile?.syncPending?.();if(g!==generation)return}
  const data=await request({action,playerId:id,...(m?{missionId:m.id,period:m.period}:{})});
  // Even if the modal closed while a claim was pending, the profile can update.
  root.InvasionProfile?.applyMissionProfile?.(id,data.profile);
  root.InvasionHeroes?.apply(id,data.unlocked);
  if(g!==generation)return;
  board=data;
  say(action==="claim"?"Recompensa registrada en tu trayectoria.":"El Oráculo tiene nuevos desafíos para vos. El progreso se registra al terminar una partida.");
 }catch(e){if(g!==generation)return;say(e.status===409?"La misión cambió o aún no está completa. Actualizá los desafíos.":e.status===429?"Demasiadas consultas. Volvé a intentar más tarde.":"No se pudo contactar al Oráculo. Podés seguir jugando y actualizar después.")}
 finally{if(g===generation){busy=false;refresh.disabled=false;render()}}
}
const claim=m=>run("claim",m);
function open(callback){
 if(!enabled||dialog.open)return false;
 try{dialog.showModal()}catch{return false}
 generation++;onClose=callback;board=null;tab="daily";busy=false;refresh.disabled=false;
 activeId=root.InvasionRanking?.identityForProfile?.()||null;render();
 if(!activeId){say("Elegí un alias en el menú para consultar y guardar tus misiones. No hace falta registrarte.");refresh.disabled=true}
 else void run("read");
 return true;
}
function close(){if(dialog.open)dialog.close()}
root.InvasionMissions=Object.freeze({enabled,open,close});
if(!enabled)return;
for(const event of ["keydown","keyup","keypress"])dialog.addEventListener(event,e=>e.stopPropagation());
dialog.addEventListener("close",()=>{generation++;busy=false;board=null;activeId=null;const cb=onClose;onClose=null;cb?.()});
$("missions-close").addEventListener("click",close);
refresh.addEventListener("click",()=>void run("read"));
for(const name of ["daily","heroic"])$("missions-tab-"+name).addEventListener("click",()=>{tab=name;render()});
$("missions-menu").hidden=false;
})(typeof window!=="undefined"?window:globalThis);
