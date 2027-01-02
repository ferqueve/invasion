const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const {DatabaseSync}=require("node:sqlite"),{webcrypto}=require("node:crypto");
const root=path.join(__dirname,".."),db=new DatabaseSync(":memory:");
db.exec("CREATE TABLE scores(id INTEGER PRIMARY KEY,player TEXT,score INTEGER); INSERT INTO scores VALUES (1,'Fernando',3860),(2,'Fernando',3300),(3,'Viteltone',3140); CREATE TABLE presence(session_id TEXT PRIMARY KEY); INSERT INTO presence VALUES ('legacy-session');");
const schema=fs.readFileSync(path.join(root,"cloudflare/01_schema.sql"),"utf8");
db.exec(schema);db.exec(schema);
for(const f of ["04_perfiles.sql","05_misiones.sql","06_guerreros.sql"])db.exec(fs.readFileSync(path.join(root,"cloudflare",f),"utf8"));
const D1={prepare(sql){const stmt=db.prepare(sql);return {bind(...params){return {run:async()=>stmt.run(...params),first:async()=>stmt.get(...params)??null,all:async()=>({results:stmt.all(...params)})}},all:async()=>({results:stmt.all()})}}};
const ctx={crypto:webcrypto,TextEncoder,URL,Request,Response,console};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root,"cloudflare/ranking-v2.js"),"utf8")+"\nglobalThis.handler=handleInvasionRankingV2;",ctx);
const url="https://olimpo-api.example/invasion/scores/v2",origin="https://invasion.guerrerosdelolimpo.com";
const a=webcrypto.randomUUID(),b=webcrypto.randomUUID();
const post=(id,score,character="Aster",level=5,player="Fernando",host=origin)=>ctx.handler(new Request(url,{method:"POST",headers:{"Content-Type":"application/json",Origin:host},body:JSON.stringify({playerId:id,score,character,level,player})}),{DB:D1});
const list=async()=>{const res=await ctx.handler(new Request(url),{DB:D1});assert.equal(res.status,200);return (await res.json()).scores};
(async()=>{
 let r=await post(a,3300);assert.equal(r.status,200);const tag=(await r.json()).publicId;
 await post(a,3860,"Nerea");await post(a,100,"Aster",1);
 let records=await list();assert.equal(records.length,1);assert.equal(records[0].score,3860);assert.equal(records[0].character,"Nerea");assert.equal(records[0].publicId,tag);assert.equal(records[0].playerId,undefined);assert.equal(records[0].player_hash,undefined);
 await post(b,3140);records=await list();assert.equal(records.length,2);assert.equal(records[0].player,records[1].player);assert.notEqual(records[0].publicId,records[1].publicId);
 await post(a,10,"Aster",1,"Fernando II");records=await list();assert.equal(records[0].player,"Fernando II");assert.equal(records[0].score,3860);
 await post(b,3860,"Nerea",4);await post(b,3860,"Aster",5);records=await list();assert.equal(records.find(x=>x.publicId!==tag).character,"Aster");
 await Promise.all([post(a,3900),post(a,4000),post(a,3500)]);assert.equal((await list())[0].score,4000);
 assert.equal((await post("fake",100)).status,400);assert.equal((await post(a,1000001)).status,400);assert.equal((await post(a,1,"fake")).status,400);assert.equal((await post(a,10,"Aster",5,"ab","https://other.example")).status,403);
 assert.equal(db.prepare("SELECT count(*) AS n FROM scores").get().n,3);assert.equal(db.prepare("SELECT count(*) AS n FROM presence").get().n,1);
 assert.equal(db.prepare("SELECT player_hash FROM invasion_records WHERE score=4000").get().player_hash.length,64);
 // Each phase has its own ceiling.
 for(const [level,max] of [[1,750],[2,1990],[3,3770],[4,5680],[5,7810]]){
  const id=webcrypto.randomUUID();
  assert.equal((await post(id,max+1,"Aster",level)).status,400);assert.equal((await post(id,max,"Aster",level)).status,200);
 }
 // 60 submissions per address and window; others and reads are unaffected.
 const from=(ip,DB=D1)=>ctx.handler(new Request(url,{method:"POST",headers:{"Content-Type":"application/json",Origin:origin,"CF-Connecting-IP":ip},body:JSON.stringify({playerId:b,score:10,character:"Aster",level:1,player:"Fernando"})}),{DB});
 ctx.Date={now:()=>1e12};
 assert.equal((await from("203.0.113.5")).status,200); // Table not created yet: still works
 db.exec(fs.readFileSync(path.join(root,"cloudflare/03_limites.sql"),"utf8"));
 for(let i=0;i<60;i++)assert.equal((await from("203.0.113.5")).status,200);
 const limited=await from("203.0.113.5");assert.equal(limited.status,429);assert.equal(limited.headers.get("Retry-After"),"600");
 assert.equal((await from("203.0.113.6")).status,200);await list();
 for(let i=0;i<60;i++)await from("2001:db8:1:2::"+i.toString(16));
 assert.equal((await from("2001:db8:1:2:aaaa:1:1:1")).status,429);
 assert.ok(db.prepare("SELECT bucket FROM invasion_rate_limits").all().every(x=>/^[0-9a-f]{64}$/.test(x.bucket)));
 ctx.Date={now:()=>1e12+700000};assert.equal((await from("203.0.113.5")).status,200);
 assert.equal(db.prepare("SELECT count(*) AS n FROM invasion_rate_limits").get().n,1);
 const hash=db.prepare("SELECT player_hash FROM invasion_records WHERE score=4000").get().player_hash;
 assert.equal((await post(a,4100,"Talos")).status,403);
 db.prepare("INSERT INTO invasion_mission_claims(player_hash,mission_id,period,xp) VALUES(?,?,?,?)").run(hash,"heroic-no-revive","heroic",250);
 assert.equal((await post(a,4100,"Talos")).status,200);
 assert.equal((await post(a,4000,"Aster")).status,200);
 assert.equal((await list()).find(x=>x.publicId===tag).character,"Talos");
 assert.equal((await post(a,4200,"Selene")).status,403);
 const preflight=await ctx.handler(new Request(url,{method:"OPTIONS",headers:{Origin:origin}}),{DB:D1});assert.equal(preflight.status,204);assert.equal(preflight.headers.get("Access-Control-Allow-Origin"),origin);
 const noDb=await ctx.handler(new Request(url),{DB:{prepare(){throw Error("DB down")}}});assert.equal(noDb.status,503);
 console.log("PASS: real SQLite schema, atomic best score, two same aliases, rename, ties, concurrent submissions, private hashes, validation, phase ceilings, rate limit, CORS, untouched history/presence");
})().catch(e=>{console.error(e);process.exitCode=1});
