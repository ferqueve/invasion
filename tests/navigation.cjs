const assert=require("node:assert/strict"),nav=require("../navigation.js");
const wall={x:400,y:300,half:29};
assert.equal(nav.blocked(300,300,500,300,[wall]),true);
assert.equal(nav.blocked(300,200,500,200,[wall]),false);
assert.equal(nav.blocked(300,300,340,300,[wall]),false); // Ends before the wall
console.log("PASS: line of sight");
// Same placement rules as the game, 300 random arenas: every soldier arrives.
let seed=7;const rnd=(a,b)=>{seed=(seed*16807)%2147483647;return a+seed/2147483647*(b-a)};
let walks=0;
for(let arena=0;arena<300;arena++){
 const walls=[];
 for(let i=0;walls.length<15&&i<300;i++){
  const x=rnd(75,725),y=rnd(75,525);
  if(Math.hypot(x-400,y-300)<105||walls.some(w=>Math.hypot(x-w.x,y-w.y)<80))continue;
  walls.push({x,y,half:rnd(0,3)<1?33:29});
 }
 const solid=nav.grid(walls),dist=nav.field(400,300,solid,walls);
 for(const [sx,sy] of [[12,300],[788,300],[400,12],[400,588],[12,40],[788,560]]){
  let x=sx,y=sy,steps=0;
  while(Math.hypot(400-x,300-y)>40&&steps++<400){
   const to=nav.blocked(x,y,400,300,walls,nav.BODY)?nav.next(x,y,dist,solid):{x:400,y:300};
   assert.ok(to,"no path");
   const d=Math.hypot(to.x-x,to.y-y)||1,step=Math.min(10,d);x+=(to.x-x)/d*step;y+=(to.y-y)/d*step;
  }
  assert.ok(steps<400,"stuck in arena "+arena);walks++;
 }
}
console.log("PASS: "+walks+" walks reach the player in 300 random arenas");

// Regression: the player is off-center, near a wall. Approach from multiple sides.
const walls=[wall],solid=nav.grid(walls);
let nearWalks=0;
for(let px=340;px<=460;px+=5)for(let py=240;py<=360;py+=5){
 // Skip positions intersecting the obstacle with the player's own body.
 if(Math.abs(px-400)<44&&Math.abs(py-300)<47)continue;
 const dist=nav.field(px,py,solid,walls);
 for(const [sx,sy] of [[300,300],[500,300],[400,200],[400,400]]){
  let x=sx,y=sy,steps=0;
  while(Math.hypot(px-x,py-y)>40&&steps++<400){
   const to=nav.blocked(x,y,px,py,walls,nav.BODY)?nav.next(x,y,dist,solid):{x:px,y:py};
   assert.ok(to,`no path: player ${px},${py}, enemy ${x},${y}`);
   const d=Math.hypot(to.x-x,to.y-y)||1,step=Math.min(10,d);x+=(to.x-x)/d*step;y+=(to.y-y)/d*step;
  }
  assert.ok(steps<400,`stuck near wall: ${px},${py}`);nearWalks++;
 }
}
console.log("PASS: player near wall, "+nearWalks+" approach routes");
