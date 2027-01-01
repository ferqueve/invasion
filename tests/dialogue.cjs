const assert=require("node:assert/strict"),d=require("../dialogue.js");
const state=d.create(),g1={},g2={};
assert.ok(d.guard(state,100));d.damage(state,1,100);
assert.ok(d.blocked(state,g1,150));
assert.equal(d.blocked(state,g1,250),false);
let snap=d.snapshot(state,250);
assert.equal(snap.speech.text,"¡Ya vi esta técnica!");
assert.equal(snap.damage.text,"−1");assert.equal(snap.block.text,"¡Bloqueado!");
assert.equal(snap.block.until,700); // repeated impact did not renew message
d.damage(state,2,300);assert.equal(d.snapshot(state,300).damage.text,"−2");
assert.equal(d.snapshot(state,700).block,null);assert.equal(d.snapshot(state,850).damage,null);
assert.equal(d.guard(state,4999),false);
d.announce(state,"¡RÁFAGA!",5200,850,"attack");assert.equal(d.guard(state,5201),false);
assert.equal(d.snapshot(state,5201).speech.text,"¡RÁFAGA!");
assert.ok(d.guard(state,6050));assert.ok(d.blocked(state,g2,6050));
assert.equal(d.snapshot(state,7150).speech,null);
const desktop=d.bounds(null,null),mobile=d.bounds({w:380,h:420},{x:400,y:300});
for(const [v,x,y] of [[desktop,400,300],[desktop,15,15],[desktop,785,585],[mobile,400,95],[mobile,585,500]]){
 const p=d.layout(x,y,34,v);assert.ok(p);
 assert.ok(p.bar.x-p.bar.w/2>=v.left&&p.bar.x+p.bar.w/2<=v.right);
 assert.ok(p.speech.y>=v.top+14&&p.speech.y<=v.bottom-14);
 assert.ok(p.damage.x-p.block.x>=80); // dedicated lanes
 assert.ok(Math.abs(p.speech.y-p.bar.y)>=15);
}
assert.equal(d.layout(100,300,34,mobile),null);
const shapes=[],texts=[];
const graphics={clear(){shapes.length=0;return this},fillStyle(c,a){this.color=c;return this},fillRoundedRect(x,y,w,h){shapes.push({c:this.color,x,y,w,h});return this},setDepth(){return this},destroy(){this.destroyed=true}};
function text(_x,_y,word,style){
 const o={text:word,style,visible:true,setOrigin(){return this},setDepth(){return this},setVisible(v){this.visible=v;return this},setPosition(x,y){this.x=x;this.y=y;return this},setText(v){this.text=v;return this},destroy(){this.destroyed=true}};texts.push(o);return o
}
const mounted=d.mount({add:{graphics:()=>graphics,text}}),boss={active:true,x:400,y:300,hp:5,maxHp:10,displayHeight:68,feedback:state};
d.damage(state,1,6050);
mounted.render(boss,6050,desktop);
assert.deepEqual(texts.map(t=>t.text),["¡Ya vi esta técnica!","−1","¡Bloqueado!"]);
assert.ok(texts.every(t=>t.visible));
assert.equal(shapes.at(-1).w,40);
mounted.render(boss,8000,desktop);assert.ok(texts.every(t=>!t.visible));assert.equal(shapes.at(-1).w,40);
boss.x=100;mounted.render(boss,8000,mobile);assert.equal(shapes.length,0);
mounted.clear();assert.ok(texts.every(t=>!t.visible));
mounted.destroy();assert.ok(graphics.destroyed&&texts.every(t=>t.destroyed));
console.log("PASS: independent channels, cooldown, attack warning priority, block once per shield, replacing damage, camera edges, health bar and cleanup.");

const elite=d.createElite(),bronze={active:true,eliteKind:"bronze",x:400,y:300},silver={active:true,eliteKind:"silver",x:500,y:300};
assert.equal(d.offerElite(elite,{...bronze,eliteKind:null},0,undefined,()=>0),false);
assert.equal(d.offerElite(elite,{...bronze,x:900},0,undefined,()=>0),false);
assert.equal(d.offerElite(elite,bronze,0,undefined,()=>.9),false);
assert.equal(d.offerElite(elite,bronze,0,undefined,()=>0),true);
assert.ok(d.currentElite(elite,100));
assert.equal(d.offerElite(elite,silver,500,undefined,()=>0),false);
assert.equal(d.currentElite(elite,d.ELITE_DURATION),null);
bronze.active=false;assert.equal(d.currentElite(elite,100),null);
assert.equal(d.offerElite(elite,silver,d.ELITE_COOLDOWN,undefined,()=>0),true);
assert.match(d.currentElite(elite,d.ELITE_COOLDOWN).text,/alcanzarme/);
console.log("PASS: frases de élite visibles, aleatorias y con cooldown global.");
