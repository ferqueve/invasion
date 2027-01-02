/* Hero definitions and server-confirmed permanent unlocks. */
(function(root){
"use strict";
const catalog=Object.freeze({
 aster:Object.freeze({name:"Aster",frame:0,projectile:3,speed:185,cooldown:500}),
 nerea:Object.freeze({name:"Nerea",frame:5,projectile:5,speed:165,cooldown:350}),
 talos:Object.freeze({name:"Talos",frame:6,projectile:3,speed:150,cooldown:570,armor:.18,mission:"Voluntad inquebrantable"}),
 selene:Object.freeze({name:"Selene",frame:7,projectile:3,speed:170,cooldown:525,range:380,mission:"Azote de la plata"}),
 orion:Object.freeze({name:"Orion",frame:8,projectile:5,speed:145,cooldown:780,damage:2,range:260,mission:"Guerrero intocable"})
});
const base=["Aster","Nerea"],settings=root.INVASION_SETTINGS||{},enabled=settings.edition!=="portal"&&root.location?.hostname===settings.productionHost&&Boolean(settings.productionHost);
let confirmedId="",unlocked=new Set(base);
const identity=()=>{try{return localStorage.getItem("disenoit.olympus.invasion.player-id.v1")||""}catch{return ""}};
const validAlias=()=>/^[\p{L}\p{N}_ -]{2,24}$/u.test(document.getElementById("ranking-alias")?.value.trim()||"");
function allowed(key){
 const h=catalog[key];if(!h)return false;
 return !h.mission||enabled&&validAlias()&&Boolean(confirmedId)&&identity().toLowerCase()===confirmedId&&unlocked.has(h.name);
}
function refresh(){
 if(typeof document==="undefined")return;
 for(const b of document.querySelectorAll("[data-hero]")){
  const h=catalog[b.dataset.hero];if(!h?.mission)continue;
  const ready=allowed(b.dataset.hero);
  b.hidden=!enabled;b.disabled=!ready;b.classList.toggle("locked",!ready);
  const tag=b.querySelector(".hero-lock");if(tag)tag.textContent=ready?"Desbloqueado":"Misión: "+h.mission;
 }
 root.dispatchEvent?.(new Event("invasion-heroes-changed"));
}
function apply(id,names){
 if(!enabled||typeof id!=="string"||identity().toLowerCase()!==id.toLowerCase()||!Array.isArray(names))return;
 // Unlocks are permanent, so a slower response cannot relock a confirmed hero.
 if(confirmedId!==id.toLowerCase()){confirmedId=id.toLowerCase();unlocked=new Set(base)}
 for(const h of names)if(Object.values(catalog).some(x=>x.name===h))unlocked.add(h);
 refresh();
}
const api={catalog,allowed,apply,refresh};
if(typeof module==="object"&&module.exports){module.exports=api;return}
root.InvasionHeroes=Object.freeze(api);
document.getElementById("ranking-alias")?.addEventListener("input",refresh);
refresh();
})(typeof window!=="undefined"?window:globalThis);
