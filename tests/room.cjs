const assert=require("node:assert/strict"),{Connection,safeAlias}=require("../room.js"),{randomUUID}=require("node:crypto");
let time=1000;
const sockets=[];
class Socket {
 constructor(url){this.url=url;this.readyState=0;this.bufferedAmount=0;this.sent=[];sockets.push(this)}
 open(){this.readyState=1;this.onopen?.()}
 send(s){this.sent.push(JSON.parse(s))}
 message(p){this.onmessage?.({data:JSON.stringify(p)})}
 close(){this.readyState=3;this.onclose?.()}
}
const me=randomUUID(),other=randomUUID(),peer={id:other,alias:"Fernando",hero:"Selene",x:300,y:200,moving:false,left:false};
const events=[],c=new Connection({url:"wss://example.test/room",alias:"Fernando",hero:"Aster",WebSocketClass:Socket,now:()=>time,onStatus:(t,n)=>events.push([t,n]),onPeer:p=>events.push(p),onLeave:id=>events.push(id),onClear:()=>events.push("clear")});
const position={x:400,y:372,moving:false,left:false};
assert.equal(safeAlias("<script>"),"Visitante");
c.start(position);let a=sockets.at(-1);a.open();
assert.deepEqual(a.sent[0],{type:"join",alias:"Fernando",hero:"Aster",...position});
a.message({type:"welcome",id:me,peers:[peer,{...peer,id:me}]});
assert.equal(c.peers.size,1);assert.deepEqual(events.at(-1),["Paseo compartido",2]);
a.message({type:"peer",peer:{...peer,x:8000}});assert.equal(c.peers.get(other).x,300);
time+=160;c.tick({...position,x:420,moving:true});assert.equal(a.sent.at(-1).type,"move");
time+=10;c.tick({...position,x:430,moving:true});assert.equal(a.sent.at(-1).x,420);
time+=160;c.tick({...position,x:440,moving:false});assert.equal(a.sent.at(-1).x,440);
time+=15000;c.tick({...position,x:440,moving:false});assert.equal(a.sent.at(-1).type,"ping");
a.message({type:"leave",id:other});assert.equal(c.peers.size,0);assert.deepEqual(events.at(-1),["Paseo compartido",1]);
a.close();assert.equal(c.ready,false);assert.equal(c.peers.size,0);
time+=2100;c.tick(position);assert.notEqual(sockets.at(-1),a);a=sockets.at(-1);a.open();a.message({type:"welcome",id:me,peers:[peer]});assert.equal(c.peers.size,1);
c.suspend();assert.equal(c.peers.size,0);const n=sockets.length;time+=30000;c.tick(position);assert.equal(sockets.length,n);c.resume();assert.equal(sockets.length,n+1);
c.stop();time+=100000;c.tick(position);assert.equal(sockets.length,n+1);
const off=new Connection({url:"",alias:"",hero:"Aster",WebSocketClass:Socket,now:()=>time});off.start(position);assert.equal(sockets.length,n+1);off.stop();
console.log("PASS: WebSocket join, peer state, validation, 160ms rate, heartbeat, leave, reconnect, hidden tab, stop, offline mode.");

// Rendering integration: remote peers are display sprites, never physics bodies.
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path"),status={textContent:""};
const visual=[];
function object(x,y){const v={x,y,active:true,setDisplaySize(){return this},setDepth(){return this},setAlpha(){return this},setOrigin(){return this},setFlipX(v){this.flipX=v;return this},setPosition(x,y){this.x=x;this.y=y;return this},destroy(){this.active=false}};visual.push(v);return v}
const context={window:{INVASION_SETTINGS:{productionHost:"invasion.guerrerosdelolimpo.com"},location:{hostname:"invasion.guerrerosdelolimpo.com"},WebSocket:Socket},document:{hidden:false,getElementById:()=>status},console,Date:class extends Date{static now(){return time}},Math};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","room.js"),"utf8"),context);
const scene={player:{x:400,y:372},rest:{clock:0},warriorTexture:()=>"warriors",warriorFrame:n=>n,resetMotion(){},add:{sprite:object,text:object}};
const rendered=context.window.InvasionRoom.mount(scene,"Fernando","Aster");
const ws=sockets.at(-1);ws.open();ws.message({type:"welcome",id:me,peers:[peer]});
assert.equal(visual.length,2);assert.match(status.textContent,/2 visitantes/);assert.equal(visual[0].x,300);assert.equal(visual[0].body,undefined);
ws.message({type:"peer",peer:{...peer,x:450,moving:true,left:true}});
time+=160;rendered.tick(16,false);assert.ok(visual[0].x>300&&visual[0].x<450);assert.equal(visual[0].flipX,true);
rendered.close();assert.ok(visual.every(v=>!v.active));
console.log("PASS: avatar and label rendering, interpolation, no physics, removal.");
