const assert=require("node:assert/strict"),shield=require("../boss-shield.js");
const boss={x:400,y:300},player={x:300,y:300};
const guard=shield.activate(Math.PI,500,player);
assert.equal(guard.until,1500);
assert.ok(shield.blocks(guard,Math.PI,500));
assert.ok(shield.blocks(guard,-Math.PI+Math.PI/4,1499)); // wraparound
assert.equal(shield.blocks(guard,0,500),false); // reverse side
assert.equal(shield.blocks(guard,Math.PI/2,500),false); // flank
assert.equal(shield.blocks(guard,Math.PI,1500),false);
assert.equal(shield.current(guard,1499,boss,player),guard);
assert.equal(shield.current(guard,1500,boss,player),null);
assert.equal(shield.current(guard,600,boss,{x:290,y:300}),guard); // move on same line
assert.equal(shield.current(guard,600,boss,{x:300,y:350}),guard); // still inside the arc
assert.equal(shield.current(guard,600,boss,{x:400,y:200}),null); // flank cancels immediately
assert.equal(shield.current(guard,600,{x:300,y:400},player),guard); // boss moved, player didn't
assert.equal(shield.current(null,0,boss,player),null);
console.log("PASS: shield arc, wraparound, exact expiry, stationary guard, flank and movement along firing line");
