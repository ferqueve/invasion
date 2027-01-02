// Transient visual-only effects. No physics bodies, damage, score or gameplay timers.
(function(root){
"use strict";
const COLORS=Object.freeze({blue:0x6bdcff,red:0xff616b,hostile:0xff65dc,enemy:0xf4cc95,boss:0xffdb69});
const TAU=Math.PI*2;
function safely(draw){
 try{return draw()}catch(error){console.warn("Efecto visual omitido:",error);return null}
}
function burst(scene,x,y,{color,direction=null,size=1,duration=300}){
 return safely(()=>{
  const g=scene.add.graphics().setDepth(6),clock={p:0};
  const count=direction===null?10:7;
  const sparks=Array.from({length:count},(_,i)=>{
   const spread=count===1?0:i/(count-1);
   const angle=direction===null?i/count*TAU:direction+(spread-.5)*Math.PI*1.35;
   return {angle,reach:(12+(i*7%15))*size,weight:(i%3===0?2.5:1.6)*size};
  });
  function draw(){
   const p=clock.p,fade=(1-p)*(1-p),travel=1-Math.pow(1-p,2);
   g.clear();
   // A very brief luminous center, expanding ring, then directional sparks.
   if(p<.35){
    g.fillStyle(color,fade*.65).fillCircle(x,y,(3+5*(1-p))*size);
    g.fillStyle(0xffffff,fade*.9).fillCircle(x,y,(1+2*(1-p))*size);
   }
   g.lineStyle(Math.max(.65,2.2*(1-p))*size,color,fade*.9)
    .strokeCircle(x,y,(5+20*travel)*size);
   for(const s of sparks){
    const dx=Math.cos(s.angle),dy=Math.sin(s.angle);
    const r=(4+s.reach*travel)*size;
    const tail=Math.min(r,5*(1-p)*size);
    g.lineStyle(Math.max(.65,s.weight*(1-p)),color,fade)
     .lineBetween(x+dx*(r-tail),y+dy*(r-tail),x+dx*r,y+dy*r);
   }
  }
  try{
   draw();
   scene.tweens.add({targets:clock,p:1,duration,ease:"Linear",onUpdate:draw,onComplete:()=>g.destroy()});
  }catch(error){g.destroy();throw error}
  return g;
 });
}
function obstacleImpact(scene,bullet){
 if(!bullet?.active)return;
 const v=bullet.body?.velocity,dx=v?.x||0,dy=v?.y||0;
 const direction=dx||dy?Math.atan2(-dy,-dx):null;
 return burst(scene,bullet.x,bullet.y,{color:bullet.impactColor??COLORS.blue,direction,size:1,duration:280});
}
function eliminate(scene,enemy){
 if(!enemy?.active)return;
 // Snapshot a display-only copy before the real enemy is removed immediately.
 // This copy cannot collide, be targeted, count towards the roster or grant points.
 safely(()=>{
  const ghost=scene.add.sprite(enemy.x,enemy.y,enemy.texture.key,enemy.frame.name);
  try{
   ghost.setDepth(enemy.depth??2).setDisplaySize(enemy.displayWidth,enemy.displayHeight)
    .setFlipX(enemy.flipX).setAlpha(.9).setTint(enemy.tintTopLeft??enemy.baseTint??0xffffff);
   if(enemy.isBoss&&enemy.motion?.id===4&&enemy.texture.has?.("4-defeat-0")){
    ghost.setFrame("4-defeat-0",false,false);
    const clock={p:0};
    scene.tweens.add({targets:clock,p:1,duration:550,ease:"Linear",onUpdate:()=>{
     ghost.setFrame("4-defeat-"+Math.min(5,Math.floor(clock.p*6)),false,false);
     ghost.setAlpha(.9*Math.min(1,(1-clock.p)*4));
    },onComplete:()=>ghost.destroy()});
    return ghost;
   }
   const sign=enemy.flipX?1:-1;
   scene.tweens.add({targets:ghost,y:enemy.y+9,angle:(enemy.angle||0)+sign*24,
    scaleX:ghost.scaleX*.76,scaleY:ghost.scaleY*.62,alpha:0,
    duration:enemy.isBoss?520:360,ease:"Cubic.easeOut",onComplete:()=>ghost.destroy()});
  }catch(error){ghost.destroy();throw error}
  return ghost;
 });
 return burst(scene,enemy.x,enemy.y,{color:enemy.isBoss?COLORS.boss:COLORS.enemy,
  size:enemy.isBoss?1.7:1.05,duration:enemy.isBoss?460:320});
}
const api={COLORS,obstacleImpact,eliminate};
if(typeof module==="object"&&module.exports)module.exports=api;
else root.InvasionEffects=api;
})(typeof window!=="undefined"?window:globalThis);
