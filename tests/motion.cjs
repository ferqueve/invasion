const assert=require('node:assert/strict');
const M=require('../motion.js');
const s={frame:{name:''},flipX:false,setFrame(name){this.frame.name=name},setFlipX(flag){this.flipX=flag}};
M.reset(s,0,0);
assert.equal(s.frame.name,'0-idle-0');
M.tick(s,260,false);assert.equal(s.frame.name,'0-idle-1');
M.tick(s,300,true,-1);assert.equal(s.frame.name,'0-walk-0');assert.equal(s.flipX,true);
M.tick(s,410,true,-1);assert.equal(s.frame.name,'0-walk-1');
M.attack(s,420,1);M.tick(s,480,true,-1);assert.equal(s.frame.name,'0-attack-1');assert.equal(s.flipX,false);
M.tick(s,530,true,-1);assert.equal(s.frame.name,'0-attack-2');
M.hurt(s,540);M.tick(s,600,false);assert.equal(s.frame.name,'0-hurt-1');
M.tick(s,710,true,-1);assert.equal(s.frame.name,'0-walk-0');
M.tick(s,810,false,1,true);assert.equal(s.frame.name,'0-charge-0');assert.equal(s.flipX,false);
M.tick(s,940,false,1,true);assert.equal(s.frame.name,'0-charge-1');
M.reset(s,5,1000);assert.equal(s.frame.name,'5-idle-0');assert.equal(s.motion.attackUntil,0);
console.log('PASS: idle, walk, attack, hurt, charge, facing, hero switch and reset');

// Atlas contract: nine characters, stable equal-sized cells, no missing frame names.
const atlasFrames=new Map();
const fakeContext={save(){},beginPath(){},rect(){},clip(){},drawImage(){},restore(){}};
const texture={context:fakeContext,add(name,source,x,y,w,h){assert.equal(source,0);assert.equal(w,M.CELL);assert.equal(h,M.CELL);assert.ok(!atlasFrames.has(name));atlasFrames.set(name,{x,y,w,h})},refresh(){}};
const fakeScene={textures:{exists:()=>false,get:()=>({getSourceImage:()=>({}),get:id=>({cutX:id%3*512,cutY:Math.floor(id/3)*512,cutWidth:512,cutHeight:512})}),createCanvas:(key,w,h)=>{assert.equal(key,M.KEY);assert.ok(w<=2048&&h<=2048);return texture}}};
assert.equal(M.install(fakeScene),true);assert.equal(atlasFrames.size,203);
for(let id=0;id<9;id++)for(const [state,spec] of Object.entries(M.statesFor(id)))for(let i=0;i<spec.count;i++)assert.ok(atlasFrames.has(M.frame(id,state,i)));
assert.equal(M.install({textures:{exists:()=>true}}),true);
assert.equal(M.install({...fakeScene,textures:{...fakeScene.textures,createCanvas:()=>null}}),false);
console.log('PASS: 203 named frames, atlas bounds, reuse and static fallback');

const slots=[];
for(let id=0;id<9;id++)for(const [state,spec] of Object.entries(M.statesFor(id)))for(let i=0;i<spec.count;i++){const slot=M.sourceSlot(id,state,i);if(slot!==null)slots.push(slot)}
assert.deepEqual(slots.sort((a,b)=>a-b),Array.from({length:83},(_,i)=>i));
M.reset(s,4,0);M.hurt(s,100);M.guard(s,100,-1);M.tick(s,160,false);assert.equal(s.frame.name,"4-hurt-1");
M.tick(s,260,false);assert.equal(s.frame.name,"4-guard-0");
M.tick(s,650,true,1);assert.equal(s.frame.name,"4-walk-0");M.tick(s,1430,true,1);assert.equal(s.frame.name,"4-walk-7");
M.attack(s,1450,1);M.tick(s,1700,false);assert.equal(s.frame.name,"4-attack-5");
atlasFrames.clear();let direct=0;fakeContext.drawImage=(...args)=>{if(args[3]===160&&args[4]===160)direct++};
assert.equal(M.install({textures:{...fakeScene.textures,exists:key=>key==="warriors-poses"}}),true);assert.equal(direct,83);
console.log("PASS: 83 authored pose slots, boss guard/attack/walk, authored atlas draw");
