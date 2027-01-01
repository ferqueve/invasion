const assert=require("node:assert/strict"),t=require("../transition.js");
assert.deepEqual(t.frame(0),{opacity:0,swap:false,done:false});
assert.equal(t.frame(t.FADE_IN/2).opacity,.5);
assert.equal(t.frame(t.SWAP-1).swap,false);
assert.deepEqual(t.frame(t.SWAP),{opacity:1,swap:true,done:false});
assert.ok(t.frame(t.SWAP+100).opacity<1);
assert.deepEqual(t.frame(t.DURATION),{opacity:0,swap:true,done:true});
assert.deepEqual(t.frame(100000),t.frame(t.DURATION));
console.log("PASS: fundido, corte oculto y reloj independiente.");
