// Node-only logic test. Phaser and browser DOM are mocked; this is not a rendering test.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const element=()=>({hidden:false,disabled:false,dataset:{},style:{},textContent:'',parentElement:{setAttribute(){}},classList:{remove(){},toggle(){}},addEventListener(){},replaceChildren(){},append(){},setAttribute(){},remove(){},click(){return this.onclick?.()},showModal(){this.open=true},close(){this.open=false}});
const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
const doc={getElementById:get,querySelectorAll:()=>[],addEventListener(){},createElement:element,head:{append(){}}};
function sprite(x=0,y=0){return {x,y,width:32,height:32,active:true,body:{setVelocity(){},reset(x,y){},setSize(){},updateFromGameObject(){}},destroy(){this.active=false},setDisplaySize(){return this},setDepth(){return this},setTint(){return this},setAlpha(){return this},setCollideWorldBounds(){return this},refreshBody(){return this},setOrigin(){return this},setPosition(x,y){this.x=x;this.y=y;return this}}}
function group(){let children=[];return {create(x,y,key,frame){const o=sprite(x,y);o.key=key;o.frame=frame;children.push(o);return o},getChildren(){return children},countActive(){return children.filter(o=>o.active).length},clear(){children=[]}}}
let SceneClass, adResult=true,adCalls=[];
const fxCalls={impact:0,death:0};
const Phaser={Scene:class{},Math:{Vector2:class{constructor(x,y){this.x=x;this.y=y}set(x,y){this.x=x;this.y=y;return this}normalize(){return this}},Between:(a,b)=>Math.floor((a+b)/2),Distance:{Between:(a,b,c,d)=>Math.hypot(a-c,b-d)}},AUTO:0,Scale:{FIT:0,CENTER_BOTH:0},Game:class{constructor(config){SceneClass=config.scene[0]}},Input:{Keyboard:{KeyCodes:{},JustDown:()=>false}}};
const ctx={document:doc,window:{INVASION_SETTINGS:{adEveryPhases:2,adMinGameplayMs:0},InvasionAds:{available:()=>true,mode:'demo',request:async kind=>{adCalls.push(kind);return {completed:adResult}}},InvasionEffects:{COLORS:{blue:1,red:2,hostile:3},obstacleImpact(_s,b){assert.ok(b.active);fxCalls.impact++},eliminate(_s,e){assert.ok(e.active);fxCalls.death++}},addEventListener(){}},Phaser,localStorage:{getItem(){return null},setItem(){}},location:{hostname:'localhost'},console,Math};
vm.runInNewContext(read('progression.js'),ctx);
vm.runInNewContext(read('navigation.js'),ctx);
vm.runInNewContext(read('sanctuary.js'),ctx);
ctx.window.InvasionSanctuary={...ctx.window.InvasionSanctuary,build:()=>[{destroy(){}}]};
vm.runInNewContext(read('boss-shield.js'),ctx);
vm.runInNewContext(read('scoring.js'),ctx);
vm.runInNewContext(read('dialogue.js'),ctx);
vm.runInNewContext(read('transition.js'),ctx);
let missionClosed=null;
ctx.window.InvasionMissions={enabled:true,open(cb){missionClosed=cb;return true}};
vm.runInNewContext(read('game.js'),ctx);
const s=new SceneClass();
s.init({});s.player=sprite(400,300);s.enemies=group();s.bullets=group();s.hearts=group();s.enemyBullets=group();s.obstacles=group();s.physics={pause(){s.paused=true},resume(){s.paused=false},moveToObject(){}};s.floatText=()=>{};s.phase='menu';s.begin();
function shoot(e){s.hitBullet(s.bullets.create(0,0),e)}
function at(id){const p=ctx.window.InvasionSanctuary.spots.find(p=>p.id===id);s.player.x=p.x;s.player.y=p.y}
function oracle(){at("oracle");s.interactSanctuary();assert.equal(s.phase,"sanctuaryChoice")}
function finishTransit(destination){
 assert.equal(s.phase,"transition");assert.equal(s.paused,true);assert.equal(get("scene-transition").hidden,false);
 const clock=s.elapsed,score=s.score;
 const fromWave=s.wave;
 for(let i=0;i<14;i++){s.update(0,100);assert.equal(s.phase,"transition");assert.equal(s.paused,true);assert.equal(s.elapsed,clock);
  if(i===8){assert.equal(s.transit.swapped,false);assert.equal(s.wave,fromWave)}
  if(i===9){assert.equal(s.transit.swapped,true);assert.equal(get("scene-transition").style.opacity,"1");assert.equal(s.wave,destination==="running"?fromWave+1:fromWave)}
 }
 s.update(0,100);assert.equal(s.phase,destination);assert.equal(s.paused,false);assert.equal(s.elapsed,clock);assert.equal(s.score,score);assert.equal(get("scene-transition").hidden,true);
}
function leave(){oracle();const choice=s.rest.offered[0];assert.equal(s.selectUpgrade(choice.id),true);at("portal");s.interactSanctuary();finishTransit("running");assert.equal(s.phase,"running")}
function winPhase(){const quota=[8,12,15,18,22][s.wave-1];for(let i=0;i<quota;i++){s.spawnEnemy(false);const e=s.enemies.getChildren().at(-1);assert.ok(e.active);assert.equal(e.key,"warriors");assert.ok([1,2,3].includes(e.frame));while(e.active)shoot(e)}assert.equal(s.kills,quota);s.spawnEnemy(true);assert.ok(s.boss?.active);const boss=s.boss;assert.equal(boss.frame,4);while(boss.active){s.elapsed+=1000;shoot(boss)}if(s.wave<5)finishTransit("sanctuary")}
(async()=>{
 assert.equal(s.phase,'running');assert.equal(s.hero.name,'Aster');s.shoot();assert.equal(s.bullets.countActive(),0);const target=s.enemies.create(510,300);s.shoot();target.destroy();assert.equal(s.bullets.getChildren().at(-1).key,'props');assert.equal(s.bullets.getChildren().at(-1).frame,3);const wallHit=s.bullets.getChildren().at(-1);assert.equal(wallHit.impactColor,1);s.hitObstacle(wallHit);s.hitObstacle(wallHit);assert.equal(wallHit.active,false);assert.equal(fxCalls.impact,1);s.togglePause();assert.equal(s.paused,true);s.togglePause();assert.equal(s.paused,false);
 // Real targeting geometry and shared cooldown for held fire / touch auto-fire.
 s.enemies.clear();s.bullets.clear();s.walls=[];
 const far=s.enemies.create(701,300);s.shoot();assert.equal(s.bullets.countActive(),0);
 s.shoot(true);assert.equal(s.bullets.countActive(),0);
 far.x=700;s.shoot();assert.equal(s.bullets.countActive(),1);assert.equal(s.nextShot,s.elapsed+500);
 s.bullets.clear();far.destroy();s.walls=[{x:450,y:300,half:29}];
 const covered=s.enemies.create(510,300);s.shoot(false);assert.equal(s.bullets.countActive(),0);
 s.shoot(true);assert.equal(s.bullets.countActive(),1);assert.equal(s.bullets.getChildren()[0].x,420);
 s.hitObstacle(s.bullets.getChildren()[0]);assert.equal(s.bullets.countActive(),0);
 s.bullets.clear();
 const visible=s.enemies.create(400,500);s.shoot();assert.equal(s.bullets.countActive(),1);
 assert.equal(s.bullets.getChildren()[0].x,400);assert.equal(s.bullets.getChildren()[0].y,320);
 s.bullets.clear();s.shoot(true);assert.equal(s.bullets.countActive(),1);assert.equal(s.bullets.getChildren()[0].y,320);
 covered.destroy();visible.destroy();s.enemies.clear();s.bullets.clear();s.walls=[];
 s.keys=Object.fromEntries(["up","down","left","right","fire","enter","esc"].map(k=>[k,{isDown:false}]));s.cursors=s.keys;s.keys.fire.isDown=true;
 s.enemies.create(550,300);s.elapsed=0;s.nextShot=0;s.nextEnemy=Infinity;s.nextHeart=Infinity;
 s.update(0,16);assert.equal(s.bullets.countActive(),1);
 for(let i=0;i<4;i++)s.update(0,100);
 assert.equal(s.bullets.countActive(),1);
 s.update(0,100);assert.equal(s.bullets.countActive(),2);
 s.keys.fire.isDown=false;s.enemies.clear();s.bullets.clear();s.elapsed=0;s.nextEnemy=850;s.nextHeart=10000;s.nextShot=0;s.lastSteer=0;
 console.log("PASS: alcance de 300, objetivo visible prioritario, automático espera, manual dispara hacia cobertura, cadencia de 500 ms.");
 // Boss shield integration: first hit damages; repeats are blocked without rearming.
 const shielded=s.enemies.create(500,300);shielded.isBoss=true;shielded.hp=10;shielded.displayWidth=68;s.boss=shielded;
 s.elapsed=100;let bullet=s.bullets.create(480,300);bullet.approachAngle=Math.PI;s.hitBullet(bullet,shielded);
 assert.equal(shielded.hp,9);assert.equal(shielded.guard.until,1100);
 assert.equal(shielded.feedback.damage.text,"−1");assert.equal(shielded.feedback.speech.text,"¡Ya vi esta técnica!");
 s.elapsed=450;bullet=s.bullets.create(480,300);bullet.approachAngle=Math.PI;s.hitBullet(bullet,shielded);
 assert.equal(shielded.hp,9);assert.equal(shielded.guard.until,1100);assert.equal(bullet.active,false);
 assert.equal(shielded.feedback.block.text,"¡Bloqueado!");const blockUntil=shielded.feedback.block.until;
 s.elapsed=600;bullet=s.bullets.create(480,300);bullet.approachAngle=Math.PI;s.hitBullet(bullet,shielded);
 assert.equal(shielded.hp,9);assert.equal(shielded.feedback.block.until,blockUntil);
 // A world-space arc is drawn precisely on the defended side.
 let arcs=[];s.shieldArt={clear(){},lineStyle(){return this},beginPath(){return this},arc(...args){arcs.push(args);return this},strokePath(){return this}};
 s.drawBossShield();assert.equal(arcs.length,3);assert.equal(arcs[0][3],Math.PI-Math.PI/4);assert.equal(arcs[0][4],Math.PI+Math.PI/4);
 // Flanking removes it early, then rearms on the new incoming angle.
 s.player.x=500;s.player.y=200;s.drawBossShield();assert.equal(shielded.guard,null);
 bullet=s.bullets.create(500,280);bullet.approachAngle=-Math.PI/2;s.hitBullet(bullet,shielded);assert.equal(shielded.hp,8);
 assert.equal(shielded.guard.angle,-Math.PI/2);
 s.elapsed=1600;bullet=s.bullets.create(500,280);bullet.approachAngle=-Math.PI/2;s.hitBullet(bullet,shielded);assert.equal(shielded.hp,7);
 s.boss=null;shielded.destroy();s.player.x=400;s.player.y=300;s.elapsed=0;s.enemies.clear();s.bullets.clear();
 console.log("PASS: daño inicial, bloqueo sin extensión, arco visible, flanqueo, reactivación y expiración.");
 winPhase();assert.equal(fxCalls.death,9);assert.equal(s.phase,'sanctuary');assert.equal(s.phaseBonuses[0].health,100);assert.equal(s.phaseBonuses[0].speed,200);assert.equal(s.score,460);assert.match(get('phase-bonus').textContent,/rapidez \+200 · salud \+100/);s.awardPhaseBonus();assert.equal(s.score,460);
 assert.equal(s.enemies.countActive(),0);assert.equal(s.bullets.countActive(),0);assert.equal(s.enemyBullets.countActive(),0);
 s.keys=Object.fromEntries(["up","down","left","right","fire","enter","esc"].map(k=>[k,{isDown:false}]));s.cursors=s.keys;
 const elapsed=s.elapsed;s.update(1000,16);assert.equal(s.elapsed,elapsed);
 s.health=50;at("fountain");s.interactSanctuary();assert.equal(s.health,65);s.interactSanctuary();assert.equal(s.health,65);
 at("portal");s.interactSanctuary();assert.equal(s.phase,"sanctuary");
 at("oracle");s.updateSanctuaryPanel();assert.equal(get("missions-sanctuary").hidden,false);
 s.openMissions();assert.equal(s.phase,"missions");assert.equal(s.paused,true);s.update(1000,100);assert.equal(s.elapsed,elapsed);
 missionClosed();assert.equal(s.phase,"sanctuary");assert.equal(s.paused,false);assert.equal(s.rest.chosen,null);
 console.log("PASS: mission board pauses in sanctuary without replacing blessings or advancing combat");
 oracle();const old=s.rest.offered.map(o=>o.id).join(",");
 adResult=false;await s.rerollOptions();assert.equal(s.phase,"sanctuaryChoice");assert.equal(s.rest.offered.map(o=>o.id).join(","),old);assert.equal(adCalls.pop(),"rewarded");
 await s.rerollOptions();assert.equal(adCalls.length,0);assert.equal(s.selectUpgrade("fake"),false);
 assert.equal(s.selectUpgrade(s.rest.offered[0].id),true);assert.equal(s.selectUpgrade("speed"),false);at("portal");s.interactSanctuary();finishTransit("running");assert.equal(s.wave,2);assert.equal(s.phaseStartedAt,s.elapsed);
 s.health=72;winPhase();assert.equal(s.phase,'sanctuary');assert.equal(s.phaseBonuses[1].health,72);const beforeHeal=s.score;at("fountain");s.interactSanctuary();assert.equal(s.health,87);assert.equal(s.score,beforeHeal);oracle();const prev=s.rest.offered.map(o=>o.id);
 adResult=true;await s.rerollOptions();assert.ok(s.rest.offered.some(o=>!prev.includes(o.id)));assert.equal(adCalls.pop(),"rewarded");assert.equal(s.selectUpgrade(s.rest.offered[0].id),true);at("portal");s.interactSanctuary();finishTransit("running");assert.equal(s.wave,3);
 adResult=false;
 s.health=0;s.end(false);await s.tryRevive();assert.equal(s.health,0);assert.equal(s.phase,'ended');assert.equal(s.revived,false);
 adResult=true;await s.tryRevive();assert.equal(s.health,50);assert.equal(s.revived,true);assert.equal(s.phase,'running');
 winPhase();leave();assert.equal(s.wave,4);winPhase();leave();assert.equal(s.wave,5);winPhase();assert.equal(s.phase,'ended');assert.equal(get('overlay-title').textContent,'¡Victoria!');assert.equal(get('reward').hidden,true);assert.equal(s.phaseBonuses.length,5);assert.equal(s.speedBonus,s.phaseBonuses.reduce((n,b)=>n+b.speed,0));assert.equal(s.healthBonus,s.phaseBonuses.reduce((n,b)=>n+b.health,0));assert.match(get('overlay-description').textContent,/Combate: .+Rapidez: .+Salud:/);
 console.log('PASS: pausa, cinco fases, paseo, fuente, bendiciones, renovación cancelada y completa, reanimación, victoria.');
 // Independently test the real adapter with a fake SDK (never contacts the network).
 const fakeDoc={...doc,head:{append(){}}};const win={INVASION_SETTINGS:{edition:'portal',adMode:'gd',gameId:'test'},gdsdk:{showAd(){return Promise.resolve()}}};
 vm.runInNewContext(read('ads.js'),{window:win,document:fakeDoc,setTimeout,clearTimeout,setInterval,clearInterval,performance});
 const event=name=>win.GD_OPTIONS.onEvent({name});
 assert.equal(win.InvasionAds.available(),false);event('SDK_READY');
 let p=win.InvasionAds.request('rewarded');event('SDK_GAME_START');assert.equal((await p).completed,false);
 p=win.InvasionAds.request('rewarded');event('SDK_REWARDED_WATCH_COMPLETE');event('SDK_GAME_START');assert.equal((await p).completed,true);
 p=win.InvasionAds.request('interstitial');event('AD_ERROR');assert.equal((await p).completed,false);
 console.log('PASS: SDK simulado, disponibilidad, confirmación de recompensa, error sin bloqueo.');
 const adsFor=settings=>{const w={INVASION_SETTINGS:settings};vm.runInNewContext(read('ads.js'),{window:w,document:{getElementById:()=>null},setTimeout,clearTimeout,setInterval,clearInterval,performance});return w.InvasionAds};
 const free=adsFor({edition:'own',adMode:'free'});
 assert.equal(free.available(),true);assert.equal((await free.request('rewarded','revive')).completed,true);assert.equal(free.available(),true);
 assert.equal(adsFor({edition:'portal',adMode:'free'}).available(),false);assert.equal(adsFor({edition:'own',adMode:'off'}).available(),false);
 console.log('PASS: modo gratis en la edición propia, desactivado en portal.');
})().catch(e=>{console.error(e);process.exitCode=1});

