/* Phase bonuses: bounded, run-local and calculated before sanctuary healing. */
(function(root){
"use strict";
const MAX_SPEED=200,MAX_HEALTH=100;
const TARGET_SECONDS=Object.freeze([35,50,65,80,100]);
function phaseBonus(level,elapsedMs,health){
 const target=TARGET_SECONDS[level-1];
 if(!target||!Number.isFinite(elapsedMs)||!Number.isFinite(health))throw new RangeError("Invalid phase bonus");
 const seconds=Math.max(0,elapsedMs)/1000;
 const speed=Math.floor(MAX_SPEED*Math.max(0,Math.min(1,(2*target-seconds)/target)));
 const remaining=Math.floor(Math.max(0,Math.min(MAX_HEALTH,health)));
 return {speed,health:remaining,total:speed+remaining};
}
const api={MAX_SPEED,MAX_HEALTH,TARGET_SECONDS,phaseBonus};
if(typeof module==="object"&&module.exports)module.exports=api;else root.InvasionScoring=Object.freeze(api);
})(typeof window!=="undefined"?window:globalThis);
