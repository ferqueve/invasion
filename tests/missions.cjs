const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const read=f=>fs.readFileSync(require("node:path").join(__dirname,"..",f),"utf8"),tick=()=>new Promise(r=>setImmediate(r));
const PID="11111111-2222-4333-8444-555555555555";
const daily={id:"daily",period:"2027-01-02",title:"La defensa",description:"Derrotá 20 enemigos.",target:20,progress:20,xp:80,claimed:false,complete:true};
const heroic={...daily,id:"heroic",period:"heroic",title:"El juramento",target:100,progress:20,complete:false};
function fixture({host="invasion.guerrerosdelolimpo.com",edition="own",id=PID}={}){
 const nodes=new Map(),calls=[],profiles=[];let claimed=false,offline=false,syncs=0,closes=0;
 const element=()=>({hidden:true,open:false,textContent:"",children:[],attrs:{},events:{},addEventListener(k,f){this.events[k]=f},setAttribute(k,v){this.attrs[k]=v},append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},showModal(){this.open=true},close(){this.open=false;this.events.close?.()}});
 const get=k=>{if(!nodes.has(k))nodes.set(k,element());return nodes.get(k)};
 const window={INVASION_SETTINGS:{edition,productionHost:"invasion.guerrerosdelolimpo.com",rankingEndpoint:"https://api.example/invasion/scores"},InvasionRanking:{identityForProfile:()=>id},InvasionProfile:{syncPending:async()=>{syncs++},applyMissionProfile:(id,p)=>profiles.push({id,p})}};
 vm.runInNewContext(read("missions.js"),{window,document:{getElementById:get,createElement:element},location:{hostname:host},AbortController,setTimeout,clearTimeout,fetch:async(url,opts)=>{
  assert.equal(url,"https://api.example/invasion/missions/v1");const p=JSON.parse(opts.body);calls.push(p);if(offline)throw Error("offline");
  if(p.action==="claim"){assert.equal(p.missionId,daily.id);assert.equal(p.period,daily.period);assert.equal(p.xp,undefined);claimed=true}
  return {ok:true,json:async()=>({success:true,daily:[{...daily,claimed}],heroic:[heroic],resetAt:"2027-01-03T00:00:00Z",profile:{xp:claimed?80:0}})};
 }});
 return {get,calls,profiles,api:window.InvasionMissions,open:()=>window.InvasionMissions.open(()=>closes++),closes:()=>closes,syncs:()=>syncs,setOffline:v=>offline=v};
}
(async()=>{
 const f=fixture();assert.equal(f.get("missions-menu").hidden,false);assert.equal(f.open(),true);await tick();
 assert.equal(f.calls.length,1);assert.equal(f.syncs(),1);assert.equal(f.get("missions-list").children.length,1);
 let card=f.get("missions-list").children[0],btn=card.children[3].children[1];assert.equal(btn.disabled,false);assert.equal(btn.textContent,"Reclamar");
 btn.onclick();await tick();assert.equal(f.calls.length,2);card=f.get("missions-list").children[0];assert.equal(card.children[3].children[1].disabled,true);assert.equal(f.profiles.at(-1).p.xp,80);
 f.get("missions-tab-heroic").events.click();card=f.get("missions-list").children[0];assert.equal(card.children[3].children[1].textContent,"En progreso");assert.equal(card.children[3].children[1].disabled,true);
 f.get("missions-close").events.click();assert.equal(f.closes(),1);
 f.setOffline(true);assert.equal(f.open(),true);await tick();assert.match(f.get("missions-status").textContent,/No se pudo/);f.setOffline(false);f.get("missions-refresh").events.click();await tick();assert.equal(f.get("missions-list").children.length,1);
 const none=fixture({id:""});assert.equal(none.open(),true);await tick();assert.equal(none.calls.length,0);assert.match(none.get("missions-status").textContent,/Elegí un alias/);
 for(const opt of [{host:"localhost"},{edition:"portal"}]){const other=fixture(opt);assert.equal(other.open(),false);assert.equal(other.calls.length,0)}
 console.log("PASS: oracle modal, claim, heroic tab, offline retry, close, private/local/portal handling");
})().catch(e=>{console.error(e);process.exitCode=1});
