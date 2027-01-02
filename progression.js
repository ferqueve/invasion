/* Run-local upgrades. No persistence or network access. */
(function(root){
"use strict";
const OPTIONS=Object.freeze([
 {id:"speed",name:"Sandalias del viento",description:"+12% velocidad de movimiento por rango",max:2},
 {id:"cadence",name:"Pulso celeste",description:"−12% intervalo entre disparos por rango",max:2},
 {id:"twin",name:"Eco astral",description:"Lanzá dos proyectiles en abanico",max:1},
 {id:"damage",name:"Llama sagrada",description:"+1 daño por proyectil",max:1},
 {id:"armor",name:"Égida de piedra",description:"−15% daño recibido por rango",max:2},
 {id:"vigor",name:"Bendición vital",description:"Recuperá 25 puntos de salud al elegirla",max:1},
 {id:"range",name:"Estrella fugaz",description:"+20% velocidad de proyectil",max:1}
].map(Object.freeze));
const fresh=()=>Object.fromEntries(OPTIONS.map(o=>[o.id,0]));
const eligible=levels=>OPTIONS.filter(o=>(levels[o.id]||0)<o.max);
function choices(levels,previous=[],random=Math.random){
 const available=eligible(levels),excluded=new Set(previous.map(o=>o.id));
 const shuffle=list=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const newOptions=shuffle(available.filter(o=>!excluded.has(o.id)));
 return newOptions.concat(shuffle(available.filter(o=>excluded.has(o.id)))).slice(0,3);
}
function apply(levels,id,offered){
 const o=eligible(levels).find(o=>o.id===id);
 if(!o||!offered.some(o=>o.id===id))return false;
 levels[id]=(levels[id]||0)+1;return true;
}
function stats(hero,l){
 return {speed:hero.speed*(1+.12*l.speed),cooldown:hero.cooldown*(1-.12*l.cadence),
  damage:(hero.damage||1)+l.damage,armor:Math.min(.65,(hero.armor||0)+.15*l.armor),twin:Boolean(l.twin),bulletSpeed:445*(1+.2*l.range)};
}
const incoming=(amount,armor)=>Math.max(1,Math.round(amount*(1-armor)));
const api={OPTIONS,fresh,choices,apply,stats,incoming};
if(typeof module==="object"&&module.exports)module.exports=api;else root.InvasionProgression=api;
})(typeof window!=="undefined"?window:globalThis);
