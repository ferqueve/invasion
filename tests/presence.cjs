// Unit tests: mock DOM, deterministic time, and fake API. Never contact production.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname,"..","presence.js"),"utf8");
const uuid = "a1234567-b123-4a23-8b23-123456789abc";
const flush = async () => {for(let i=0;i<5;i++) await Promise.resolve()};

function fixture({host="invasion.guerrerosdelolimpo.com",edition="own",stored=null}={}) {
    let now=1000000,nextTimer=0, failure=false, malformed=false;
    const timers=new Map(), nodes=new Map(), handlers={}, requests=[];
    const get=id=>{if(!nodes.has(id)) nodes.set(id,{hidden:true,textContent:"—",dataset:{}});return nodes.get(id)};
    const document={hidden:false,getElementById:get,addEventListener:(key,fn)=>handlers[key]=fn};
    const window={INVASION_SETTINGS:{edition,productionHost:"invasion.guerrerosdelolimpo.com",presenceEndpoint:"https://example.test/invasion/heartbeat"}};
    const clock={now:()=>now};
    const setTimeoutMock=(fn,ms)=>{const id=++nextTimer;timers.set(id,{at:now+ms,fn});return id};
    const clearTimeoutMock=id=>timers.delete(id);
    let saved=stored,created=0;
    const context={window,document,location:{hostname:host},Date:clock,
        setTimeout:setTimeoutMock,clearTimeout:clearTimeoutMock, AbortController,
        crypto:{randomUUID(){created++;return uuid}},sessionStorage:{getItem:()=>saved,setItem:(_,v)=>saved=v},
        fetch:async(_,opts)=>{
            const payload=JSON.parse(opts.body);requests.push(payload);
            if(failure) throw Error("offline");
            if(malformed) return {ok:true,json:async()=>({success:true,online:20,playing:1,menu:0})};
            return {ok:true,json:async()=>({success:true,online:1,playing:payload.state==="playing"?1:0,menu:payload.state==="menu"?1:0})};
        }};
    vm.runInNewContext(source,context);
    async function advance(ms) {
        const end=now+ms;
        for(;;){
            const due=[...timers.entries()].filter(([_,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
            if(!due)break;
            now=due[1].at;timers.delete(due[0]);due[1].fn();await flush();
        }
        now=end;await flush();
    }
    return {window,get,requests,advance,setHidden(v){document.hidden=v;handlers.visibilitychange?.()},
        setFail(v){failure=v},setMalformed(v){malformed=v},get saved(){return saved},get created(){return created}};
}

(async()=>{
    const f=fixture();
    await f.advance(0);
    assert.deepEqual(f.requests,[{session_id:uuid,state:"menu"}]);
    assert.equal(f.saved,uuid);
    assert.equal(f.get("presence-online").textContent,"1");
    assert.equal(f.get("presence-menu").textContent,"1");
    const presence=f.window.InvasionPresence;
    presence.setState("playing");await f.advance(4999);assert.equal(f.requests.length,1);
    await f.advance(1);
    assert.equal(f.requests[1].state,"playing");
    assert.equal(f.get("presence-playing").textContent,"1");
    presence.setState("playing");await f.advance(59999);assert.equal(f.requests.length,2);
    await f.advance(1);assert.equal(f.requests.length,3);
    assert.equal(f.requests[2].session_id,uuid);
    console.log("PASS: initial heartbeat, state change, 5-second debounce, 60-second interval, stable session");

    f.setHidden(true);await f.advance(180000);assert.equal(f.requests.length,3);
    presence.setState("menu");await f.advance(0);assert.equal(f.requests.length,3);
    f.setHidden(false);await f.advance(0);
    assert.equal(f.requests.length,4);assert.equal(f.requests[3].state,"menu");
    console.log("PASS: hidden tab stops requests, resumes with current state");

    f.setFail(true);await f.advance(60000);
    assert.equal(f.get("presence-online").textContent,"—");
    assert.match(f.get("presence-status").textContent,/no disponible/);
    f.setFail(false);await f.advance(60000);
    assert.equal(f.get("presence-online").textContent,"1");
    f.setMalformed(true);await f.advance(60000);
    assert.equal(f.get("presence-online").textContent,"—");
    console.log("PASS: offline handling, recovery, malformed response rejected");

    const stored=fixture({stored:uuid});await stored.advance(0);
    assert.equal(stored.created,0);assert.equal(stored.requests[0].session_id,uuid);
    for(const config of [{host:"localhost"},{edition:"portal"}]){
        const x=fixture(config);await x.advance(120000);
        assert.equal(x.requests.length,0);assert.equal(x.get("presence-widget").hidden,true);
    }
    console.log("PASS: session persists on reload, local and portal builds disabled");
})().catch(e=>{console.error(e);process.exitCode=1});
