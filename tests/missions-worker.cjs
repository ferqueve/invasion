const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const {DatabaseSync}=require("node:sqlite"),{webcrypto}=require("node:crypto");
const root=path.join(__dirname,".."),db=new DatabaseSync(":memory:"),read=f=>fs.readFileSync(path.join(root,f),"utf8");
for(const f of ["01_schema.sql","03_limites.sql","04_perfiles.sql","05_misiones.sql","05_misiones.sql","06_guerreros.sql"])db.exec(read("cloudflare/"+f));
const DB={prepare(sql){const s=db.prepare(sql);return {bind(...args){return {run:async()=>s.run(...args),first:async()=>s.get(...args)||null,all:async()=>({results:s.all(...args)})}}}}};
let now=Date.UTC(2027,0,2,12);
class Clock extends Date{static now(){return now}}
const ctx={crypto:webcrypto,TextEncoder,URL,Request,Response,console,Date:Clock};vm.createContext(ctx);
vm.runInContext(read("cloudflare/ranking-v2.js")+"\n"+read("cloudflare/profile-v1.js")+"\n"+read("cloudflare/missions-v1.js")+"\nglobalThis.profileHandler=handleInvasionProfileV1;globalThis.missionsHandler=handleInvasionMissionsV1;",ctx);
const origin="https://invasion.guerrerosdelolimpo.com",a=webcrypto.randomUUID(),b=webcrypto.randomUUID();
const call=(handler,data,site=origin)=>ctx[handler](new Request("https://api.example",{method:"POST",headers:{"Content-Type":"application/json",Origin:site},body:JSON.stringify(data)}),{DB});
const get=async id=>(await (await call("missionsHandler",{action:"read",playerId:id})).json());
const claim=(id,m)=>call("missionsHandler",{action:"claim",playerId:id,missionId:m.id,period:m.period,xp:100000});
const win={runId:webcrypto.randomUUID(),character:"Aster",phase:5,phases:5,score:3500,soldiers:35,bronze:20,silver:20,bosses:5,outcome:"victory",health:85,revived:false};
(async()=>{
 const initial=await get(a);assert.equal(initial.daily.length,3);assert.equal(initial.heroic.length,6);assert.equal(initial.daily.every(m=>m.progress===0),true);assert.equal(initial.resetAt,"2027-01-03T00:00:00.000Z");
 assert.equal((await claim(a,initial.daily[0])).status,409);
 assert.equal((await call("profileHandler",{action:"submit",playerId:a,run:win})).status,200);
 // D1 uses the real database clock; pin the fixture row to the simulated day.
 db.prepare("UPDATE invasion_profile_runs SET created_at=?").run("2027-01-02 12:00:00");
 let s=await get(a);assert.ok(s.daily.every(m=>m.complete));assert.equal(s.profile.xp,575);
 const daily=s.daily[0],hero=s.heroic.find(m=>m.id==="heroic-aster");
 assert.equal(hero.complete,true);assert.equal(s.heroic.find(m=>m.id==="heroic-nerea").complete,false);
 await Promise.all([claim(a,daily),claim(a,daily),claim(a,daily)]);
 s=await get(a);assert.equal(s.profile.xp,575+daily.xp);assert.ok(s.daily.find(m=>m.id===daily.id).claimed);
 assert.equal((await claim(a,hero)).status,200);assert.equal((await claim(a,hero)).status,200);
 s=await get(a);assert.equal(s.profile.xp,575+daily.xp+hero.xp);assert.equal(db.prepare("SELECT count(*) n FROM invasion_mission_claims").get().n,2);
 assert.equal(s.profile.runs,1);assert.equal(s.profile.victories,1);
 assert.equal((await claim(b,daily)).status,409);assert.equal((await get(b)).profile.xp,0);
 assert.equal((await claim(a,{id:"invalid",period:"heroic"})).status,404);
 assert.equal((await call("missionsHandler",{action:"read",playerId:"fake"})).status,400);
 assert.equal((await call("missionsHandler",{action:"read",playerId:a},"https://evil.example")).status,403);
 now+=86400000;
 const next=await get(a);assert.notEqual(next.day,s.day);assert.ok(next.daily.every(m=>m.progress===0&&!m.claimed));assert.equal(next.heroic.find(m=>m.id===hero.id).claimed,true);
 assert.equal((await claim(a,daily)).status,409);assert.equal(next.profile.xp,s.profile.xp);
 // The same catalog cycles after three UTC days but has a different claim period.
 now+=2*86400000;
 assert.equal((await get(a)).daily[0].id,daily.id);assert.equal((await get(a)).daily[0].claimed,false);
 // Old runs and claims remain intact; the same run cannot be replayed for new XP.
 await call("profileHandler",{action:"submit",playerId:a,run:win});
 assert.equal((await get(a)).profile.xp,s.profile.xp);assert.equal(db.prepare("SELECT count(*) n FROM invasion_records").get().n,0);
 const unlock=(await get(a)).heroic.find(m=>m.id==="heroic-no-revive");
 assert.equal(unlock.unlock,"Talos");
 assert.equal((await claim(a,unlock)).status,200);
 assert.ok((await get(a)).unlocked.includes("Talos"));
 assert.equal((await call("profileHandler",{action:"submit",playerId:a,run:{...win,runId:webcrypto.randomUUID(),character:"Talos"}})).status,200);
 assert.equal((await get(a)).heroic.find(m=>m.id==="heroic-aster").progress,1);
 assert.ok(!(await get(b)).unlocked.includes("Talos"));
 console.log("PASS: daily UTC rotation, retroactive heroic progress, private identity, atomic claims, server XP, repeat claims, expiration, existing profile intact");
})().catch(e=>{console.error(e);process.exitCode=1});
