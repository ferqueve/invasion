/* Pathfinding around obstacles. Pure geometry: no Phaser, no network. */
(function(root){
"use strict";
const WIDTH=800,HEIGHT=600,CELL=20,COLS=WIDTH/CELL,ROWS=HEIGHT/CELL;
// Clearances: half the body of the largest soldier plus a margin, and a projectile.
const BODY=Object.freeze({x:18,y:23}),SHOT=Object.freeze({x:8,y:8});
// Does the straight segment from a to b cross any wall, enlarged by the clearance?
function blocked(ax,ay,bx,by,walls,clear=SHOT){
 return walls.some(w=>{
  let t0=0,t1=1;
  for(const [a,d,c,h] of [[ax,bx-ax,w.x,w.half+clear.x],[ay,by-ay,w.y,w.half+clear.y]]){
   if(Math.abs(d)<1e-6){if(Math.abs(a-c)>=h)return false;continue}
   const p=(c-h-a)/d,q=(c+h-a)/d;
   t0=Math.max(t0,Math.min(p,q));t1=Math.min(t1,Math.max(p,q));
   if(t0>=t1)return false;
  }
  return true;
 });
}
const cellOf=(x,y)=>({c:Math.max(0,Math.min(COLS-1,Math.floor(x/CELL))),r:Math.max(0,Math.min(ROWS-1,Math.floor(y/CELL)))});
const center=i=>({x:(i%COLS+.5)*CELL,y:(Math.floor(i/COLS)+.5)*CELL});
function grid(walls){
 return Uint8Array.from({length:COLS*ROWS},(_,i)=>{
  const p=center(i);
  return walls.some(w=>Math.abs(p.x-w.x)<w.half+BODY.x&&Math.abs(p.y-w.y)<w.half+BODY.y)?1:0;
 });
}
// Walking distance from every cell to the target (Dijkstra by rings of cost 2/3).
function field(x,y,solid,walls=[]){
 const dist=new Float64Array(COLS*ROWS).fill(Infinity),buckets=[[]];
 const push=(i,d)=>{if(d<dist[i]){dist[i]=d;(buckets[d]||=[]).push(i)}};
 // Only free cells with an unobstructed approach may seed the field.
 // Stop the clearance check short of the player: contact with their body
 // is enough, even when they stand immediately against a wall.
 const start=cellOf(x,y);
 for(let r=-2;r<=2;r++)for(let c=-2;c<=2;c++){
  const cc=start.c+c,rr=start.r+r;
  if(cc<0||rr<0||cc>=COLS||rr>=ROWS)continue;
  const i=rr*COLS+cc;if(solid[i])continue;
  const p=center(i),d=Math.hypot(x-p.x,y-p.y);
  if(d>40)continue;
  const t=Math.max(0,1-24/Math.max(d,1));
  if(blocked(p.x,p.y,p.x+(x-p.x)*t,p.y+(y-p.y)*t,walls,BODY))continue;
  // The final approach must also be on the player's side of the obstacle.
  if(blocked(p.x,p.y,x,y,walls,{x:0,y:0}))continue;
  push(i,Math.round(d*2/CELL));
 }
 for(let d=0;d<buckets.length;d++)for(const i of buckets[d]||[]){
  if(dist[i]!==d)continue;
  const c=i%COLS,r=(i-c)/COLS,free=(cc,rr)=>cc>=0&&rr>=0&&cc<COLS&&rr<ROWS&&!solid[rr*COLS+cc];
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
   if(!dr&&!dc||!free(c+dc,r+dr))continue;
   if(dr&&dc&&!(free(c+dc,r)&&free(c,r+dr)))continue;
   push((r+dr)*COLS+c+dc,d+(dr&&dc?3:2));
  }
 }
 return dist;
}
// Next point to walk to: the neighbouring cell closest to the target.
function next(x,y,dist,solid){
 const {c,r}=cellOf(x,y),here=r*COLS+c;
 let best=-1,bestD=solid[here]?Infinity:dist[here];
 for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
  const cc=c+dc,rr=r+dr,i=rr*COLS+cc;
  if(!dr&&!dc||cc<0||rr<0||cc>=COLS||rr>=ROWS||solid[i])continue;
  if(dr&&dc&&!solid[here]&&(solid[r*COLS+cc]||solid[rr*COLS+c]))continue;
  if(dist[i]<bestD){bestD=dist[i];best=i}
 }
 if(best>=0)return center(best);
 // Reach the center of an arrival cell before attempting physical contact.
 const p=center(here);
 return !solid[here]&&Number.isFinite(dist[here])&&Math.hypot(x-p.x,y-p.y)>2?p:null;
}
const api={BODY,SHOT,CELL,blocked,grid,field,next};
if(typeof module==="object"&&module.exports)module.exports=api;else root.InvasionNavigation=api;
})(typeof window!=="undefined"?window:globalThis);
