/* Close-up view for phones: what part of the arena is shown, and edge arrows. Pure geometry. */
(function(root){
"use strict";
const WORLD=Object.freeze({w:800,h:600});
// CSS pixels per arena unit. Whole arena on a phone: about 0.46.
const CLOSE_UP=.9, MAX_RATIO=2;
// Close-up only on touch screens where the whole arena would look too small.
function view(w,h,{touch=false,ratio=1}={}){
 if(!touch||!(w>0&&h>0)||Math.min(w/WORLD.w,h/WORLD.h)>=.7)return null;
 const scale=Math.max(CLOSE_UP,w/WORLD.w,h/WORLD.h),density=Math.max(1,Math.min(MAX_RATIO,ratio));
 return {width:Math.round(w*density),height:Math.round(h*density),zoom:scale*density,w:w/scale,h:h/scale};
}
// Visible center: follows the player without going past the arena.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function center(x,y,v){return {x:clamp(x,v.w/2,WORLD.w-v.w/2),y:clamp(y,v.h/2,WORLD.h-v.h/2)}}
// Edge position and angle for something out of sight; null if it is visible.
function arrow(x,y,c,v,size=12,margin=16){
 const dx=x-c.x,dy=y-c.y;
 if(Math.abs(dx)<=v.w/2+size&&Math.abs(dy)<=v.h/2+size)return null;
 const k=Math.min((v.w/2-margin)/Math.max(Math.abs(dx),1e-6),(v.h/2-margin)/Math.max(Math.abs(dy),1e-6));
 return {x:c.x+dx*k,y:c.y+dy*k,angle:Math.atan2(dy,dx),distance:Math.hypot(dx,dy)};
}
const api={WORLD,CLOSE_UP,view,center,arrow};
if(typeof module==="object"&&module.exports)module.exports=api;else root.InvasionCamera=api;
})(typeof window!=="undefined"?window:globalThis);
