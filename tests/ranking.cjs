// Tests without network: fake DOM, fetch and Phaser APIs.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

const PID='11111111-2222-4333-8444-555555555555', PENDING='disenoit.olympus.invasion.pending-score.v1';
function fixture({host='invasion.guerrerosdelolimpo.com', edition='own',storage=new Map(),careerMock}={}) {
    const nodes = new Map(), calls = [], windowListeners = {};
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
    let justDown=()=>false, fail=false, entries=[], sceneClass, adAvailable=true, adResult=true;
    const window = {InvasionProfile:careerMock, INVASION_SETTINGS:{edition,productionHost:'invasion.guerrerosdelolimpo.com',
        rankingEndpoint:'https://olimpo-api.example/invasion/scores'},
        addEventListener(t,f){const prev=windowListeners[t];windowListeners[t]=e=>{prev?.(e);f(e)}}, InvasionAds:{available:()=>adAvailable,mode:'demo',
            request:async()=>({completed:adResult})}};
    const context = {crypto:{randomUUID:()=>PID},window,document:doc,location:{hostname:host},
        localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),
            removeItem:k=>storage.delete(k)},AbortController,setTimeout,clearTimeout,
        console,fetch:async(url,opts)=>{
            calls.push({url,method:opts.method||'GET',body:opts.body});
            if(fail) throw Error('offline');
            if(opts.method==='POST') entries.push({...JSON.parse(opts.body),publicId:'ABCDEF012345'});
            return {ok:true,json:async()=>({success:true,scores:entries})};
        },
        Phaser:{Scene:class{},Math:{Vector2:class{},Distance:{Between:()=>200}},
          AUTO:0,Scale:{FIT:0,CENTER_BOTH:0},
          Game:class{constructor(c){sceneClass=c.scene[0]}},
          Input:{Keyboard:{JustDown:k=>justDown(k)}}},
    };
    vm.runInNewContext(read('ranking.js'),context);
    vm.runInNewContext(read('progression.js'),context);
    vm.runInNewContext(read('sanctuary.js'),context);
    vm.runInNewContext(read('boss-shield.js'),context);
vm.runInNewContext(read('scoring.js'),context);
vm.runInNewContext(read('dialogue.js'),context);
vm.runInNewContext(read('transition.js'),context);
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
    return {windowListeners,window,get,calls,storage,makeScene,
      setFail:v=>fail=v,setJustDown:v=>justDown=v,setAd:v=>adAvailable=v,setAdResult:v=>adResult=v,
      posts:()=>calls.filter(c=>c.method==='POST')};
}

(async()=>{
    let f=fixture();await tick();
    assert.equal(f.calls.length,1);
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
        {player:'Guerrero Ñ',character:'Aster',score:450,level:3,playerId:PID});
    s.retry();s.toMenu();s.publishFinalScore();await tick();
    assert.equal(f.posts().length,1);
    assert.equal(f.get('ranking-rows').children[0].children[1].textContent,'Guerrero Ñ · #ABCDEF012345');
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
    console.log('PASS: victory submits immediately');

    s=f.makeScene();s.begin();s.score=900;f.setFail(true);s.end(true);await tick();
    assert.equal(f.get('best').textContent,'0900');
    assert.match(f.get('ranking-submit-status').textContent,/No se pudo confirmar/);
    assert.equal(f.posts().length,4);
    s.retry();await tick();assert.equal(f.posts().length,4);
    console.log('PASS: API offline, local score survives, no duplicate retry');

    // Closing the tab while the revival is offered must not lose the score.
    f=fixture();await tick();f.get('ranking-alias').value='Nereo';
    s=f.makeScene();s.begin();s.score=330;s.wave=2;s.health=0;s.end(false);
    assert.equal(f.posts().length,0);assert.ok(f.storage.has(PENDING));
    f.windowListeners.pagehide();await tick();
    assert.equal(f.posts().length,1);assert.equal(JSON.parse(f.posts()[0].body).score,330);
    assert.equal(f.storage.has(PENDING),false);
    f=fixture();await tick();f.get('ranking-alias').value='Nereo';
    s=f.makeScene();s.begin();s.score=340;s.health=0;s.end(false);
    f.setFail(true);f.windowListeners.pagehide();await tick();assert.ok(f.storage.has(PENDING));
    const next=fixture({storage:f.storage});await tick();
    assert.equal(next.posts().length,1);assert.equal(JSON.parse(next.posts()[0].body).score,340);
    assert.equal(next.storage.has(PENDING),false);
    f=fixture();await tick();f.get('ranking-alias').value='Nereo';
    s=f.makeScene();s.begin();s.score=350;s.health=0;s.end(false);await s.tryRevive();
    assert.equal(f.storage.has(PENDING),false);f.windowListeners.pagehide();await tick();
    assert.equal(f.posts().length,0);
    console.log('PASS: pending score sent on pagehide, resent on next visit, cleared after revival');

    // ESC pauses and resumes, in combat and in the sanctuary between phases.
    for(const [phase,rest] of [['running',null],['sanctuary',{social:false}]]){
        s=f.makeScene();s.phase=phase;s.rest=rest;s.keys={esc:{},enter:{}};let restarted=false;
        s.scene={restart(){restarted=true}};
        f.setJustDown(k=>k===s.keys.esc);
        s.update(0,16);assert.equal(s.phase,'paused');
        s.update(0,16);assert.equal(s.phase,phase);assert.equal(restarted,false);
        f.setJustDown(()=>false);
    }
    console.log('PASS: ESC pauses without abandoning the run');

    f=fixture({host:'localhost'});await tick();
    s=f.makeScene();s.begin();s.end(true);await tick();
    assert.equal(f.calls.length,0);assert.equal(f.get('ranking-profile').hidden,true);
    f=fixture({edition:'portal'});await tick();s=f.makeScene();s.begin();s.end(true);await tick();
    assert.equal(f.calls.length,0);
    console.log('PASS: local and portal builds never contact production endpoint');
    const recorded=[],careerMock={begin:name=>name?{runId:"test"}:null,preview(){},submit:(id,run)=>recorded.push(run)};
    const cf=fixture({careerMock});await tick();cf.get("ranking-alias").value="Guerrero";
    const cs=cf.makeScene();cs.begin();cs.careerKills.soldiers=8;cs.health=0;cs.score=80;cs.end(false);
    assert.equal(recorded.length,0);
    await cs.tryRevive();assert.equal(recorded.length,0);cs.careerKills.bronze=2;cs.health=0;cs.score=120;cs.end(false);await tick();
    assert.equal(recorded.length,1);assert.equal(recorded[0].soldiers,8);assert.equal(recorded[0].bronze,2);assert.equal(recorded[0].revived,true);
    cs.publishCareer();cs.publishFinalScore();assert.equal(recorded.length,1);
    console.log("PASS: career only finalizes after the revive decision; cumulative run stats once");
})().catch(e=>{console.error(e);process.exitCode=1});

