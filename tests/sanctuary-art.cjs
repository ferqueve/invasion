const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const sanctuary=require("../sanctuary.js");
const loaded=[];
sanctuary.preload({load:{image:(key,file)=>loaded.push({key,file})}});
assert.equal(loaded.length,5);
assert.equal(new Set(loaded.map(x=>x.key)).size,5);
assert.equal(sanctuary.isOptional("paseo"),true);
assert.equal(sanctuary.isOptional("temple"),false);
for(const a of sanctuary.assets){
 const image=fs.readFileSync(path.join(__dirname,"..","img",a.file));
 assert.equal(image.toString("hex",0,8),"89504e470d0a1a0a");
 assert.equal(image.readUInt32BE(16),a.w);
 assert.equal(image.readUInt32BE(20),a.h);
 if(a.spot)assert.ok([4,6].includes(image[25]),a.file+" must have alpha");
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
console.log("PASS: five PNG dimensions, alpha format, texture loading, original positioning, cleanup and fallback.");
