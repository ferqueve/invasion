const assert=require('node:assert/strict');
const p=require('../progression.js'),s=require('../sanctuary.js');
let levels=p.fresh(),hero={speed:185,cooldown:245};
assert.equal(p.stats(hero,levels).damage,1);
for(let i=0;i<4;i++){
 const o=p.choices(levels);assert.equal(o.length,3);assert.equal(new Set(o.map(x=>x.id)).size,3);
 const next=p.choices(levels,o);assert.equal(next.length,3);assert.ok(next.some(x=>!o.some(y=>y.id===x.id)));
 assert.ok(p.apply(levels,o[0].id,o));assert.equal(p.apply(levels,"invalid",o),false);
}
levels=p.fresh();
const speed=p.OPTIONS.find(o=>o.id==="speed");
assert.ok(p.apply(levels,"speed",[speed]));assert.ok(p.apply(levels,"speed",[speed]));assert.equal(p.apply(levels,"speed",[speed]),false);
assert.equal(p.stats(hero,levels).speed,185*1.24);
levels.armor=2;levels.twin=1;levels.damage=1;levels.cadence=2;levels.range=1;
const stats=p.stats(hero,levels);assert.equal(stats.damage,2);assert.equal(stats.twin,true);assert.equal(stats.cooldown,245*.76);assert.equal(p.incoming(20,stats.armor),14);assert.equal(stats.bulletSpeed,534);
for(const spot of s.spots)assert.equal(s.nearby(spot.x,spot.y),spot.id);
assert.equal(s.nearby(0,0),null);
console.log("PASS: ofertas distintas, renovación, límites, estadísticas y proximidad.");
