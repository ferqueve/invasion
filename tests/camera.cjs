const assert=require("node:assert/strict"),cam=require("../camera.js");
assert.equal(cam.view(368,472),null);                      // Mouse: always the whole arena
assert.equal(cam.view(760,570,{touch:true}),null);         // Tablet: already large enough
const v=cam.view(368,472,{touch:true,ratio:3});
assert.equal(v.width,736);assert.equal(v.height,944);      // Pixel density capped at 2
for(const [w,h] of [[368,472],[338,380],[590,272],[300,700],[540,200]]){
 const a=cam.view(w,h,{touch:true});
 assert.ok(a.w<=800.001&&a.h<=600.001);assert.ok(Math.abs(a.w/a.h-w/h)<.001);
 for(const [x,y] of [[0,0],[800,600],[400,300],[800,0]]){
  const c=cam.center(x,y,a);
  assert.ok(c.x-a.w/2>=-.001&&c.x+a.w/2<=800.001&&c.y-a.h/2>=-.001&&c.y+a.h/2<=600.001);
  assert.equal(cam.arrow(x,y,c,a),null);                   // The player is always in view
 }
}
const c=cam.center(400,300,v),right=cam.arrow(790,300,c,v),up=cam.arrow(400,-300,c,v);
assert.equal(right.angle,0);assert.ok(Math.abs(right.x-(c.x+v.w/2-16))<.001);assert.ok(up.angle<0);
assert.equal(cam.arrow(c.x+v.w/2+5,300,c,v),null);         // Partly visible: no arrow
console.log("PASS: close-up size, arena limits and edge arrows");
