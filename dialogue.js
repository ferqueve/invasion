/* Run-local boss dialogue and non-overlapping visual feedback channels. */
(function(root){
"use strict";
const GUARD_PHRASE="¡Ya vi esta técnica!",GUARD_COOLDOWN=5000;
const create=()=>({speech:null,damage:null,block:null,lastGuardAt:-Infinity,lastBlockedGuard:null});
const live=(message,now)=>message&&now<message.until?message:null;
function guard(state,now){
 if(now-state.lastGuardAt<GUARD_COOLDOWN||live(state.speech,now)?.kind==="attack")return false;
 state.lastGuardAt=now;
 state.speech={kind:"guard",text:GUARD_PHRASE,until:now+1100};return true;
}
function announce(state,text,now,duration=850,kind="announcement"){
 state.speech={kind,text,until:now+duration};
}
function damage(state,amount,now){
 state.damage={text:"−"+amount,at:now,until:now+550};
}
// A shield object has a stable identity until its next activation.
function blocked(state,shield,now){
 if(!shield||state.lastBlockedGuard===shield)return false;
 state.lastBlockedGuard=shield;
 state.block={text:"¡Bloqueado!",until:now+550};return true;
}
function snapshot(state,now){
 if(!state)return {speech:null,damage:null,block:null};
 return {speech:live(state.speech,now),damage:live(state.damage,now),block:live(state.block,now)};
}
const clamp=(n,a,b)=>a>b?(a+b)/2:Math.max(a,Math.min(b,n));
const WORLD=Object.freeze({left:0,right:800,top:0,bottom:600});
function bounds(view,center){
 return view&&center?{left:center.x-view.w/2,right:center.x+view.w/2,top:center.y-view.h/2,bottom:center.y+view.h/2}:WORLD;
}
// UI stays near the boss but avoids the camera edge. Dialogue and health are
// on one side of the body; damage and block use separate opposite-side lanes.
function layout(x,y,r,v=WORLD){
 if(x<v.left||x>v.right||y<v.top||y>v.bottom)return null;
 const side=y-v.top>=r+59||v.bottom-y<r+59?-1:1;
 const center=clamp(x,v.left+76,v.right-76);
 return {
  bar:{x:clamp(x,v.left+43,v.right-43),y:clamp(y+side*(r+9),v.top+5,v.bottom-5),w:80,h:7},
  speech:{x:clamp(x,v.left+100,v.right-100),y:clamp(y+side*(r+34),v.top+14,v.bottom-14)},
  damage:{x:center+48,y:clamp(y-side*(r+17),v.top+12,v.bottom-12)},
  block:{x:center-36,y:clamp(y-side*(r+17),v.top+12,v.bottom-12)}
 };
}
function mount(scene){
 const art=scene.add.graphics().setDepth(6);
 const text=(style)=>scene.add.text(0,0,"",style).setOrigin(.5).setDepth(8).setVisible(false);
 const speech=text({fontFamily:"Arial",fontSize:"14px",fontStyle:"bold",color:"#f5e5bb",backgroundColor:"#211c18",padding:{x:7,y:5},wordWrap:{width:186}});
 const hit=text({fontFamily:"Arial",fontSize:"21px",fontStyle:"bold",color:"#ffe0a0",stroke:"#12100d",strokeThickness:4});
 const block=text({fontFamily:"Arial",fontSize:"15px",fontStyle:"bold",color:"#8ee8ff",stroke:"#101918",strokeThickness:4});
 function show(object,message,point){
  if(!message){object.setVisible(false);return}
  if(object.text!==message.text)object.setText(message.text);
  object.setPosition(point.x,point.y).setVisible(true);
 }
 function clear(){art.clear();speech.setVisible(false);hit.setVisible(false);block.setVisible(false)}
 function render(boss,now,v=WORLD){
  if(!boss?.active){clear();return}
  const radius=(boss.displayHeight||boss.displayWidth||60)/2;
  const p=layout(boss.x,boss.y,radius,v);
  if(!p){clear();return}
  const {x,y,w,h}=p.bar,ratio=clamp(boss.hp/Math.max(1,boss.maxHp||1),0,1);
  art.clear().fillStyle(0x17110d,.94).fillRoundedRect(x-w/2-1,y-1,w+2,h+2,3)
     .fillStyle(0x6b3031,1).fillRoundedRect(x-w/2,y,w,h,2);
  if(ratio>0)art.fillStyle(ratio>.35?0x85d07c:0xff855c,1).fillRoundedRect(x-w/2,y,w*ratio,h,Math.min(2,w*ratio/2));
  const feedback=snapshot(boss.feedback,now);
  show(speech,feedback.speech,p.speech);
  show(hit,feedback.damage,{x:p.damage.x,y:clamp(p.damage.y-Math.min(8,Math.max(0,(now-(feedback.damage?.at??now))/60)),v.top+12,v.bottom-12)});
  show(block,feedback.block,p.block);
 }
 return {render,clear,destroy(){art.destroy();speech.destroy();hit.destroy();block.destroy()}};
}
// At most one elite speaks at a time; boss announcements retain priority.
const ELITE_PHRASES=Object.freeze({
 bronze:Object.freeze(["¡No pasarás de aquí!","¡Protejo este templo!","¡Resistiré hasta el final!"]),
 silver:Object.freeze(["¡No podrás alcanzarme!","¡Mi energía te alcanzará!","¡No te acerques más!"])
});
const ELITE_COOLDOWN=5000,ELITE_DURATION=1100;
const createElite=()=>({message:null,lastAt:-Infinity});
function currentElite(state,now,v=WORLD){
 const m=state?.message;
 if(!m||now>=m.until||!m.speaker.active)return null;
 const point=layout(m.speaker.x,m.speaker.y,(m.speaker.displayHeight||52)/2,v)?.speech;
 return point?{text:m.text,point}:null;
}
function offerElite(state,enemy,now,v=WORLD,random=Math.random){
 const lines=ELITE_PHRASES[enemy.eliteKind];
 if(!enemy.active||!lines||now-state.lastAt<ELITE_COOLDOWN||
    !layout(enemy.x,enemy.y,(enemy.displayHeight||52)/2,v)||random()>=.35)return false;
 state.lastAt=now;
 state.message={speaker:enemy,text:lines[Math.min(lines.length-1,Math.floor(random()*lines.length))],until:now+ELITE_DURATION};
 return true;
}
function mountElite(scene){
 const speech=scene.add.text(0,0,"",{fontFamily:"Arial",fontSize:"13px",fontStyle:"bold",color:"#f5e5bb",backgroundColor:"#211c18",padding:{x:6,y:4},wordWrap:{width:180}}).setOrigin(.5).setDepth(8).setVisible(false);
 function clear(){speech.setVisible(false)}
 function render(state,now,v){
  const m=currentElite(state,now,v);
  if(!m){clear();return}
  if(speech.text!==m.text)speech.setText(m.text);
  speech.setPosition(m.point.x,m.point.y).setVisible(true);
 }
 return {render,clear,destroy(){speech.destroy()}};
}
const api={create,guard,announce,damage,blocked,snapshot,bounds,layout,mount,createElite,currentElite,offerElite,mountElite,ELITE_COOLDOWN,ELITE_DURATION};
if(typeof module==="object"&&module.exports)module.exports=api;else root.InvasionDialogue=Object.freeze(api);
})(typeof window!=="undefined"?window:globalThis);
