// Animation-only frame atlas. Original warrior artwork remains untouched.
// A game-time clock selects the frames, so pause/ads never advance animation.
(function(root){
"use strict";
const CELL=128, COLS=16, KEY="warriors-motion-v2";
const STATES={
 idle:{count:4,fps:4,duration:0},
 walk:{count:6,fps:10,duration:0},
 attack:{count:4,fps:20,duration:200},
 hurt:{count:3,fps:20,duration:150},
 charge:{count:4,fps:8,duration:0}
};
const BOSS_STATES={...STATES,walk:{count:8,fps:9,duration:0},attack:{count:6,fps:20,duration:300},guard:{count:4,fps:12,duration:340},defeat:{count:6,fps:11,duration:550}};
const statesFor=id=>id===4?BOSS_STATES:STATES;
function sourceSlot(id,state,i){
 if(id===4){let n=48;for(const [key,spec] of Object.entries(BOSS_STATES)){if(key===state)break;n+=spec.count}return n+i}
 return state==="walk"?(id<4?id:id-1)*6+i:null;
}
const frame=(id,state,i)=>id+"-"+state+"-"+i;
const poses={
 idle:[0,1,0,-1].map(v=>({breath:v*2.3})),
 walk:[0,1,.7,0,-1,-.7].map((v,i)=>({stride:v*9,bob:[0,-4,-2,0,-4,-2][i],lean:2.6,breath:-1})),
 attack:[{lean:-4,bob:1},{lean:9,bob:-2,lunge:5},{lean:5,lunge:3},{lean:0}],
 hurt:[{lean:-9,bob:2},{lean:-4,bob:1},{lean:0}],
 charge:[{breath:0},{breath:3,lean:-2},{breath:5,lean:-3},{breath:2,lean:-1}]
};
// Draw narrow strips from a single character. The upper body breathes/leans,
// and the two lower halves alternate their step. Clip each cell independently.
function drawPose(ctx,source,f,x,y,pose){
 const pad=5, span=CELL-2*pad, steps=40, w=f.cutWidth,h=f.cutHeight;
 const stride=pose.stride||0,bob=pose.bob||0,lean=pose.lean||0,
       breath=pose.breath||0,lunge=pose.lunge||0;
 const yAt=(t,side)=>pad+t*span+bob*(1-.35*t)-breath*(1-t)
   +side*stride*.52*Math.max(0,(t-.56)/.44);
 ctx.save();ctx.beginPath();ctx.rect(x,y,CELL,CELL);ctx.clip();
 for(let i=0;i<steps;i++){
  const t=i/steps,t1=(i+1)/steps,mid=(t+t1)/2,lower=Math.max(0,(mid-.56)/.44);
  const slide=lunge+lean*(1-mid);
  for(const side of [-1,1]){
   const sx=side===-1?0:w/2, targetX=pad+(side===-1?0:span/2);
   const dy=yAt(t,side),dy1=yAt(t1,side);
   ctx.drawImage(source,f.cutX+sx,f.cutY+t*h,w/2,(t1-t)*h,
      x+targetX+slide+side*stride*.48*lower,y+dy,span/2,Math.max(.5,dy1-dy+.08));
  }
 }
 ctx.restore();
}
function install(scene){
 if(scene.textures.exists(KEY))return true;
 let tex;
 try{
  const original=scene.textures.get("warriors");
  const authored=scene.textures.exists("warriors-poses")?scene.textures.get("warriors-poses").getSourceImage():null;
  const newSheet=scene.textures.exists("warriors-new")?scene.textures.get("warriors-new"):original;
  const total=Array.from({length:9},(_,id)=>Object.values(statesFor(id)).reduce((n,s)=>n+s.count,0)).reduce((a,b)=>a+b,0);
  tex=scene.textures.createCanvas(KEY,COLS*CELL,Math.ceil(total/COLS)*CELL);
  if(!tex)return false;
  const ctx=tex.context;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
  let slot=0;
  for(let id=0;id<9;id++){
   const base=id>=6?newSheet:original, baseSlot=sourceSlot(id,"walk",0);
   const f=authored?{cutX:baseSlot%12*160,cutY:Math.floor(baseSlot/12)*160,cutWidth:160,cutHeight:160}:base.get(id>=6?id-6:id);
   const source=authored||base.getSourceImage();
   for(const [state,spec] of Object.entries(statesFor(id)))for(let i=0;i<spec.count;i++){
    const x=(slot%COLS)*CELL,y=Math.floor(slot/COLS)*CELL;slot++;
    const index=sourceSlot(id,state,i);
    if(authored&&index!==null)ctx.drawImage(authored,index%12*160,Math.floor(index/12)*160,160,160,x,y,CELL,CELL);
    else {
     const variants=poses[state]||poses.hurt;
     // Authored walk and procedural idle/attack share the same character art.
     drawPose(ctx,source,f,x,y,variants[i%variants.length]);
    }
    tex.add(frame(id,state,i),0,x,y,CELL,CELL);
   }
  }
  tex.refresh();return true;
 }catch(error){
  if(tex)scene.textures.remove(KEY);
  console.warn("Animaciones no disponibles; se usan los sprites originales.",error);
  return false;
 }
}
function reset(sprite,id,now=0){
 sprite.motion={id,state:"idle",started:now,attackUntil:0,hurtUntil:0,guardUntil:0};
 sprite.setFlipX(false);sprite.setFrame(frame(id,"idle",0),false,false);
}
function attack(sprite,now,dx){
 if(!sprite.motion)return;
 if(Math.abs(dx)>.08)sprite.setFlipX(dx<0);
 sprite.motion.attackUntil=now+statesFor(sprite.motion.id).attack.duration;
 sprite.motion.state="attack";sprite.motion.started=now;
}
function hurt(sprite,now){
 if(!sprite.motion)return;
 sprite.motion.hurtUntil=now+STATES.hurt.duration;
 sprite.motion.state="hurt";sprite.motion.started=now;
}
function guard(sprite,now,dx=0){
 if(sprite.motion?.id!==4)return;
 if(Math.abs(dx)>.08)sprite.setFlipX(dx<0);
 sprite.motion.guardUntil=now+statesFor(4).guard.duration+statesFor(4).hurt.duration;
}
function tick(sprite,now,moving,dx=0,charging=false){
 const m=sprite.motion;if(!m)return;
 const state=now<m.hurtUntil?"hurt":now<m.attackUntil?"attack":charging?"charge":now<m.guardUntil?"guard":moving?"walk":"idle";
 if(state!==m.state){m.state=state;m.started=now}
 if(state!=="attack"&&state!=="hurt"&&state!=="guard"&&Math.abs(dx)>.08)sprite.setFlipX(dx<0);
 const spec=statesFor(m.id)[state],step=Math.floor(Math.max(0,now-m.started)*spec.fps/1000);
 const i=spec.duration?Math.min(step,spec.count-1):step%spec.count;
 const name=frame(m.id,state,i);
 if(sprite.frame.name!==name)sprite.setFrame(name,false,false);
}
const api={KEY,CELL,STATES,BOSS_STATES,statesFor,sourceSlot,frame,install,reset,attack,hurt,guard,tick};
if(typeof module==="object"&&module.exports)module.exports=api;
else root.InvasionMotion=api;
})(typeof window!=="undefined"?window:globalThis);
