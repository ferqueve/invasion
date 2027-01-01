/* Directional guard. Time is the active combat clock, not wall time. */
(function(root){
"use strict";
const DURATION=1000, HALF_ANGLE=Math.PI/4, MIN_MOVE=12;
const difference=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
function activate(angle,now,player){
 return {angle,until:now+DURATION,px:player.x,py:player.y};
}
// Moving along the same firing line does not bypass the shield; flank the boss.
// A boss moving on its own cannot take the guard down for a stationary player.
function current(shield,now,boss,player){
 if(!shield||now>=shield.until)return null;
 const moved=Math.hypot(player.x-shield.px,player.y-shield.py)>=MIN_MOVE;
 const bearing=Math.atan2(player.y-boss.y,player.x-boss.x);
 return moved&&difference(bearing,shield.angle)>HALF_ANGLE?null:shield;
}
function blocks(shield,incoming,now){
 return Boolean(shield&&now<shield.until&&difference(shield.angle,incoming)<=HALF_ANGLE+1e-9);
}
const api={DURATION,HALF_ANGLE,MIN_MOVE,difference,activate,current,blocks};
if(typeof module==="object"&&module.exports)module.exports=api;else root.InvasionBossShield=Object.freeze(api);
})(typeof window!=="undefined"?window:globalThis);
