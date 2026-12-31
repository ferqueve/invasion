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

// Atlas contract: six characters, stable equal-sized cells, no missing frame names.
const atlasFrames=new Map();
const fakeContext={save(){},beginPath(){},rect(){},clip(){},drawImage(){},restore(){}};
const texture={context:fakeContext,add(name,source,x,y,w,h){assert.equal(source,0);assert.equal(w,M.CELL);assert.equal(h,M.CELL);assert.ok(!atlasFrames.has(name));atlasFrames.set(name,{x,y,w,h})},refresh(){}};
const fakeScene={textures:{exists:()=>false,get:()=>({getSourceImage:()=>({}),get:id=>({cutX:id%3*512,cutY:Math.floor(id/3)*512,cutWidth:512,cutHeight:512})}),createCanvas:(key,w,h)=>{assert.equal(key,M.KEY);assert.ok(w<=2048&&h<=2048);return texture}}};
assert.equal(M.install(fakeScene),true);assert.equal(atlasFrames.size,126);
for(let id=0;id<6;id++)for(const [state,spec] of Object.entries(M.STATES))for(let i=0;i<spec.count;i++)assert.ok(atlasFrames.has(M.frame(id,state,i)));
assert.equal(M.install({textures:{exists:()=>true}}),true);
assert.equal(M.install({...fakeScene,textures:{...fakeScene.textures,createCanvas:()=>null}}),false);
console.log('PASS: 126 named frames, atlas bounds, reuse and static fallback');
