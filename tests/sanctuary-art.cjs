const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const sanctuary=require("../sanctuary.js");
// Lossy WebP: simple (VP8) for opaque art, extended (VP8X) for transparency.
function webp(b){
 assert.equal(b.toString("latin1",0,4),"RIFF");assert.equal(b.toString("latin1",8,12),"WEBP");
 const type=b.toString("latin1",12,16);
 if(type==="VP8X")return {w:b.readUIntLE(24,3)+1,h:b.readUIntLE(27,3)+1,alpha:Boolean(b[20]&16)};
 assert.equal(type,"VP8 ");
 return {w:b.readUInt16LE(26)&16383,h:b.readUInt16LE(28)&16383,alpha:false};
}
const loaded=[];
sanctuary.preload({load:{image:(key,file)=>loaded.push({key,file})}});
assert.equal(loaded.length,5);
assert.equal(new Set(loaded.map(x=>x.key)).size,5);
assert.equal(sanctuary.isOptional("paseo"),true);
assert.equal(sanctuary.isOptional("temple"),false);
for(const a of sanctuary.assets){
 const image=fs.readFileSync(path.join(__dirname,"..","img",a.file));
 const info=webp(image);
 assert.equal(info.w,a.w);assert.equal(info.h,a.h);
 if(a.spot)assert.ok(info.alpha,a.file+" must have alpha");
}
const created=[];
function visual(x,y,key){const o={x,y,key,active:true,setDisplaySize(w,h){this.w=w;this.h=h;return this},setDepth(d){this.depth=d;return this},setOrigin(){return this},setTint(){return this},destroy(){this.active=false}};created.push(o);return o}
const scene={textures:{exists:()=>true},add:{image:visual,text:(x,y,label)=>visual(x,y,label)}};
const objects=sanctuary.build(scene);
assert.equal(objects.length,10);assert.equal(objects[0].key,"paseo");assert.equal(objects[0].w,800);assert.equal(objects[0].depth,-7);
for(const a of sanctuary.assets.filter(a=>a.spot)){const p=sanctuary.spots.find(x=>x.id===a.spot),o=created.find(x=>x.key===a.key);assert.equal(o.x,p.x);assert.equal(o.y,p.y-8);assert.equal(o.w,a.size);assert.equal(sanctuary.nearby(p.x,p.y),p.id)}
objects.forEach(o=>o.destroy());assert.ok(objects.every(o=>!o.active));
// Missing optional assets: procedural fallback still renders, with the same spots.
scene.textures.exists=key=>key!=="paseo-fountain";
scene.add.graphics=()=>{let proxy;proxy=new Proxy(visual(0,0,"graphics"),{get(o,p){return p in o?o[p]:(...args)=>proxy}});return proxy};
const fallback=sanctuary.build(scene);assert.ok(fallback.some(o=>o.key==="graphics"));assert.ok(fallback.every(o=>o.active));fallback.forEach(o=>o.destroy());
console.log("PASS: five WebP dimensions, alpha format, texture loading, current positioning, cleanup and fallback.");

assert.equal(sanctuary.nearby(400,294),null);
assert.equal(sanctuary.nearby(400,372),null);
for(const p of sanctuary.spots)for(const q of sanctuary.spots)if(p!==q)assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>p.r+q.r);
assert.ok(sanctuary.spots.find(p=>p.id==="fountain").x<120);
assert.ok(sanctuary.spots.find(p=>p.id==="statue").x>680);
console.log("PASS: centro libre y zonas de interacción separadas.");
