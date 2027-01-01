const assert=require("node:assert/strict"),s=require("../scoring.js");
for(const [i,target] of s.TARGET_SECONDS.entries()){
 const level=i+1;
 assert.deepEqual(s.phaseBonus(level,0,100),{speed:200,health:100,total:300});
 assert.deepEqual(s.phaseBonus(level,target*1000,72),{speed:200,health:72,total:272});
 assert.deepEqual(s.phaseBonus(level,target*1500,49),{speed:100,health:49,total:149});
 assert.deepEqual(s.phaseBonus(level,target*2000,0),{speed:0,health:0,total:0});
 assert.deepEqual(s.phaseBonus(level,target*3000,100),{speed:0,health:100,total:100});
 assert.deepEqual(s.phaseBonus(level,-500,999),{speed:200,health:100,total:300});
 assert.deepEqual(s.phaseBonus(level,0,-5),{speed:200,health:0,total:200});
 for(let t=0;t<=target*3000;t+=137){const b=s.phaseBonus(level,t,87);assert.ok(Number.isInteger(b.total)&&b.total>=87&&b.total<=287)}
}
assert.throws(()=>s.phaseBonus(6,0,100),RangeError);
assert.throws(()=>s.phaseBonus(1,NaN,100),RangeError);
console.log("PASS: phase-specific time targets, linear decay, health, integer bounds, maximum 300 per phase");
