// Tests without network: fake DOM, fetch and Phaser APIs.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
const {webcrypto}=require('node:crypto');
const PLAYER_KEY='disenoit.olympus.invasion.player-id.v1';

function fixture({host='invasion.guerrerosdelolimpo.com', edition='own', storage=new Map(), blocked=false}={}) {
    const nodes = new Map(), calls = [];
    const element = () => ({
        hidden:false, disabled:false, value:'', textContent:'', children:[], style:{},
        parentElement:{setAttribute(){}}, classList:{remove(){},toggle(){}},
        listeners:{}, addEventListener(t,f){this.listeners[t]=f},
        replaceChildren(){this.children=[]}, append(...v){this.children.push(...v)},
        setAttribute(){}, setCustomValidity(msg){this.invalid=msg},
        reportValidity(){this.reported=true}, focus(){this.focused=true}, blur(){},
    });
    const get = id => {
        if (!nodes.has(id)) nodes.set(id, element());
        return nodes.get(id);
    };
    const doc = {getElementById:get,querySelectorAll:()=>[],addEventListener(){},
        createElement:element,head:{append(){}}};
    let fail=false, entries=[], sceneClass, adAvailable=true, adResult=true;
    const window = {INVASION_SETTINGS:{edition,productionHost:'invasion.guerrerosdelolimpo.com',
        rankingEndpoint:'https://olimpo-api.example/invasion/scores'},
        addEventListener(){}, InvasionAds:{available:()=>adAvailable,mode:'demo',
            request:async()=>({completed:adResult})}};
    const context = {window,document:doc,location:{hostname:host},
        crypto:webcrypto,localStorage:{getItem:k=>{if(blocked)throw Error("blocked");return storage.get(k)||null},setItem:(k,v)=>{if(blocked)throw Error("blocked");storage.set(k,v)},
            removeItem:k=>storage.delete(k)},AbortController,setTimeout,clearTimeout,
        console,fetch:async(url,opts)=>{
            calls.push({url,method:opts.method||'GET',body:opts.body});
            if(fail) throw Error('offline');
            if(opts.method==='POST') {
                const {playerId,...entry}=JSON.parse(opts.body);
                const prior=entries.find(e=>e.playerId===playerId);
                if(!prior)entries.push({...entry,playerId,publicId:"AABBCCDDEEFF"});
                else if(entry.score>prior.score)Object.assign(prior,entry);
            }
            return {ok:true,json:async()=>({success:true,scores:entries,publicId:"AABBCCDDEEFF"})};
        },
        Phaser:{Scene:class{},Math:{Vector2:class{},Distance:{Between:()=>200}},
          AUTO:0,Scale:{FIT:0,CENTER_BOTH:0},
          Game:class{constructor(c){sceneClass=c.scene[0]}},
          Input:{Keyboard:{JustDown:()=>false}}},
    };
    vm.runInNewContext(read('ranking.js'),context);
    vm.runInNewContext(read('progression.js'),context);
    vm.runInNewContext(read('sanctuary.js'),context);
    vm.runInNewContext(read('game.js'),context);
    function makeScene() {
        const s = new sceneClass();
        s.init({});
        const group = () => ({clear(){},getChildren(){return []},countActive(){return 0}});
        s.enemies=group();s.enemyBullets=group();s.bullets=group();s.hearts=group();
        s.physics={pause(){},resume(){}};
        s.player={x:0,y:0,body:{reset(){},setVelocity(){}}};
        s.scene={restart(){}};
        s.phase='menu';
        window.InvasionRanking.openMenu();
        return s;
    }
    return {window,get,calls,storage,makeScene,
      setFail:v=>fail=v,setAd:v=>adAvailable=v,setAdResult:v=>adResult=v,
      posts:()=>calls.filter(c=>c.method==='POST')};
}

(async()=>{
    let f=fixture();await tick();
    assert.equal(f.calls.length,1);
    assert.ok(f.calls[0].url.endsWith('/invasion/scores/v2'));
    assert.equal(f.storage.has(PLAYER_KEY),false);
    assert.match(f.get('ranking-load-status').textContent,/Todavía no/);
    const a=f.get('ranking-alias');
    a.value='!';let s=f.makeScene();s.begin();
    assert.equal(s.phase,'menu');assert.ok(a.reported);
    a.value='Guerrero Ñ';s.begin();
    assert.equal(s.phase,'running');assert.equal(a.disabled,true);
    s.score=120;s.health=0;s.end(false);
    assert.equal(f.posts().length,0); // Revival still possible
    f.setAdResult(false);await s.tryRevive();
    assert.equal(f.posts().length,0);
    f.setAdResult(true);await s.tryRevive();
    assert.equal(s.phase,'running');assert.equal(f.posts().length,0);
    s.score=450;s.wave=3;s.health=0;s.end(false);await tick();
    assert.equal(f.posts().length,1);
    assert.deepEqual(JSON.parse(f.posts()[0].body),
        {player:'Guerrero Ñ',character:'Aster',score:450,level:3,playerId:f.storage.get(PLAYER_KEY)});
    const originalId=f.storage.get(PLAYER_KEY);assert.match(originalId,/^[0-9a-f-]{36}$/);
    s.retry();s.toMenu();s.publishFinalScore();await tick();
    assert.equal(f.posts().length,1);
    assert.equal(f.get('ranking-rows').children[0].children[1].textContent,'Guerrero Ñ · #AABBCCDDEEFF');
    assert.equal(f.get('best').textContent,'0450');
    console.log('PASS: alias, invalid alias, failed revival, successful revival, final death, one POST, top 10 rendering, local best');

    s=f.makeScene();a.value='';s.begin();s.end(true);await tick();
    assert.equal(f.posts().length,1);
    assert.equal(f.storage.has('disenoit.olympus.invasion.alias.v1'),false);
    console.log('PASS: optional alias, private game without POST');

    s=f.makeScene();a.value='Nereo';s.begin();s.score=250;s.health=0;s.end(false);
    assert.equal(f.posts().length,1);s.toMenu();await tick();
    assert.equal(f.posts().length,2);
    console.log('PASS: publication when declining revival through menu');

    s=f.makeScene();s.begin();s.score=700;s.wave=5;s.end(true);await tick();
    assert.equal(f.posts().length,3);
    assert.equal(JSON.parse(f.posts()[2].body).playerId,originalId);
    console.log('PASS: victory submits immediately');

    s=f.makeScene();s.begin();s.score=900;f.setFail(true);s.end(true);await tick();
    assert.equal(f.get('best').textContent,'0900');
    assert.match(f.get('ranking-submit-status').textContent,/No se pudo confirmar/);
    assert.equal(f.posts().length,4);
    s.retry();await tick();assert.equal(f.posts().length,4);
    console.log('PASS: API offline, local score survives, no duplicate retry');

    const reopened=fixture({storage:f.storage});await tick();
    s=reopened.makeScene();reopened.get('ranking-alias').value='Otro alias';s.begin();s.end(true);await tick();
    assert.equal(JSON.parse(reopened.posts()[0].body).playerId,originalId);
    const other=fixture();await tick();s=other.makeScene();other.get('ranking-alias').value='Otro alias';s.begin();s.end(true);await tick();
    assert.notEqual(JSON.parse(other.posts()[0].body).playerId,originalId);
    const blocked=fixture({blocked:true});await tick();s=blocked.makeScene();blocked.get('ranking-alias').value='Guerrero';s.begin();s.end(true);await tick();assert.equal(blocked.posts().length,0);assert.equal(s.phase,'ended');
    console.log('PASS: UUID persisted across runs/reload and aliases, different browser, private fallback for blocked storage');
    f=fixture({host:'localhost'});await tick();
    s=f.makeScene();s.begin();s.end(true);await tick();
    assert.equal(f.calls.length,0);assert.equal(f.get('ranking-profile').hidden,true);
    f=fixture({edition:'portal'});await tick();s=f.makeScene();s.begin();s.end(true);await tick();
    assert.equal(f.calls.length,0);
    console.log('PASS: local and portal builds never contact production endpoint');
})().catch(e=>{console.error(e);process.exitCode=1});


