const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),{webcrypto}=require("node:crypto");
const code=fs.readFileSync(require("node:path").join(__dirname,"../profile.js"),"utf8"),p=require("../profile.js");
assert.equal(p.level(0).level,1);assert.equal(p.level(99).remaining,1);assert.equal(p.level(100).level,2);assert.equal(p.level(1600).title,"Guerrero");assert.equal(p.level(1e9).level,100);
const PID=webcrypto.randomUUID(),key="disenoit.olympus.invasion.player-id.v1",prefix="disenoit.olympus.invasion.profile-pending.v1.";
const initial={xp:0,runs:0,victories:0,phases:0,soldiers:0,bronze:0,silver:0,bosses:0,bestScore:0};
const tick=()=>new Promise(r=>setImmediate(r));
function fixture({host="invasion.guerrerosdelolimpo.com",edition="own",storage=new Map([[key,PID]]),offline=false}={}){
 const nodes=new Map(),calls=[],entries=new Map();let fail=offline;
 const get=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,textContent:"",value:"",disabled:false,events:{},addEventListener(t,f){this.events[t]=f}});return nodes.get(id)};
 get("ranking-alias").value="Guerrero";
 const window={INVASION_SETTINGS:{edition,productionHost:"invasion.guerrerosdelolimpo.com",rankingEndpoint:"https://api.example/invasion/scores"}};
 const context={window,document:{getElementById:get},location:{hostname:host},crypto:webcrypto,AbortController,setTimeout,clearTimeout,
 localStorage:{get length(){return storage.size},key:i=>[...storage.keys()][i],getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
 fetch:async(url,opts)=>{
  const data=JSON.parse(opts.body);calls.push(data);assert.equal(url,"https://api.example/invasion/profile/v1");if(fail)throw Error("offline");
  let earned=null;if(data.action==="submit"){assert.equal(opts.keepalive,true);if(!entries.has(data.run.runId))entries.set(data.run.runId,data.run);earned=p.xp(entries.get(data.run.runId))}
  const profile={...initial,runs:entries.size,xp:[...entries.values()].reduce((a,r)=>a+p.xp(r),0)};
  return {ok:true,json:async()=>({success:true,profile,earned})};
 }};
 vm.runInNewContext(code,context);
 return {api:window.InvasionProfile,get,calls,storage,setFail:v=>fail=v};
}
(async()=>{
 const f=fixture();await tick();assert.equal(f.calls.length,1);assert.equal(f.get("career-rank").textContent,"Aspirante · Nivel 1");
 assert.equal(f.api.begin(""),null);
 const id=f.api.begin("Guerrero"),r={soldiers:8,bronze:0,silver:0,bosses:1,phases:1,outcome:"defeat",character:"Aster",phase:2,score:500,health:0,revived:false};
 assert.equal(p.xp(r),81);f.api.preview(id,r,true);assert.match(f.get("career-result").textContent,/81 XP.*finalizar/);assert.equal(f.calls.length,1);
 f.setFail(true);f.api.submit(id,r);await tick();assert.ok(f.storage.has(prefix+id.runId));assert.match(f.get("career-result").textContent,/pendiente/);
 f.setFail(false);f.api.openMenu();await tick();assert.equal(f.storage.has(prefix+id.runId),false);assert.match(f.get("career-status").textContent,/sincronizado/);assert.equal(f.get("career-runs").textContent,"1");
 f.api.submit(id,r);await tick();assert.equal(f.get("career-runs").textContent,"1");
 const f2=fixture({host:"localhost"});await tick();assert.equal(f2.calls.length,0);assert.equal(f2.api.begin("Guerrero"),null);
 const f3=fixture({edition:"portal"});await tick();assert.equal(f3.calls.length,0);
 console.log("PASS: levels, provisional death, offline queue, retries, duplicate receipt, private and portal game");
})().catch(e=>{console.error(e);process.exitCode=1});
