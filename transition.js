/* Frame-driven fade; combat time is deliberately independent of this clock. */
(function(root){
"use strict";
const FADE_IN=300,SWAP=1000,DURATION=1450;
function frame(ms){
 const t=Math.max(0,Math.min(DURATION,ms));
 const opacity=t<FADE_IN?t/FADE_IN:t<=SWAP?1:1-(t-SWAP)/(DURATION-SWAP);
 return {opacity,swap:t>=SWAP,done:t>=DURATION};
}
const api={FADE_IN,SWAP,DURATION,frame};
if(typeof module==="object"&&module.exports)module.exports=api;else root.InvasionTransition=Object.freeze(api);
})(typeof window!=="undefined"?window:globalThis);
