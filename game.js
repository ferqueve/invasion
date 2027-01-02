(() => {
"use strict";
const $ = id => document.getElementById(id);
const WIDTH=800, HEIGHT=600, ATTACK_RANGE=300, BEST_KEY="disenoit.olympus.invasion.best.v22";
const settings=window.INVASION_SETTINGS||{};
const heroAccess=window.InvasionHeroes;
const HEROES=heroAccess?.catalog||{
 aster:{name:"Aster",frame:0,projectile:3,speed:185,cooldown:500},
 nerea:{name:"Nerea",frame:5,projectile:5,speed:165,cooldown:350}
};
let selectedHero="aster";
const TYPES={
 soldier:{hp:1,speed:92,damage:12,points:10,size:49,frame:1,tint:0xffffff},
 bronze:{hp:2,speed:115,damage:17,points:20,size:52,frame:2,tint:0xffffff,attack:{kind:"single",interval:5000,warning:400,range:300,damage:6,speed:145}},
 silver:{hp:3,speed:100,damage:22,points:30,size:55,frame:3,tint:0xffffff,attack:{kind:"single",interval:3800,warning:450,range:365,damage:8,speed:165},ranged:true}
};
// Pattern, cooldown and damage are balanced independently from contact damage.
const BOSS_ATTACKS=[
 {kind:"single",interval:3800,warning:750,range:650,damage:8,speed:145},
 {kind:"burst",interval:4200,warning:750,range:650,damage:8,speed:155},
 {kind:"fan",interval:4000,warning:750,range:650,damage:10,speed:160},
 {kind:"radial",interval:4200,warning:850,range:650,damage:10,speed:155},
 {kind:"cycle",interval:3600,warning:750,range:700,damage:12,speed:170}
];
const PHASES=[
 {name:"La guardia del templo",quota:8,pool:["soldier"],boss:{hp:22,speed:76,damage:20,size:68,frame:4,tint:0xffffff,points:80}},
 {name:"La guardia de bronce",quota:12,pool:["soldier","soldier","bronze"],boss:{hp:34,speed:85,damage:24,size:72,frame:4,tint:0xffd6b0,points:120}},
 {name:"La guardia de plata",quota:15,pool:["soldier","bronze","bronze","silver"],boss:{hp:48,speed:95,damage:28,size:75,frame:4,tint:0xc9e4ff,points:160}},
 {name:"El templo dorado",quota:18,pool:["soldier","bronze","silver","silver"],boss:{hp:66,speed:105,damage:32,size:80,frame:4,tint:0xffffff,points:200}},
 {name:"La defensa del Olimpo",quota:22,pool:["soldier","bronze","silver","silver"],boss:{hp:90,speed:112,damage:36,size:86,frame:4,tint:0xffbf70,points:300}}
];
const ad=window.InvasionAds;
const ranking=window.InvasionRanking;
const career=window.InvasionProfile;
const missions=window.InvasionMissions;
const presence=window.InvasionPresence;
const motion=window.InvasionMotion;
const effects=window.InvasionEffects;
const progression=window.InvasionProgression, sanctuary=window.InvasionSanctuary, navigation=window.InvasionNavigation, camera=window.InvasionCamera, room=window.InvasionRoom;
const guard=window.InvasionBossShield, scoring=window.InvasionScoring, dialogue=window.InvasionDialogue, transition=window.InvasionTransition;
const reward=$("reward");
if(settings.edition==="portal")document.querySelectorAll("[data-external]").forEach(x=>x.remove());
else if(/^https:\/\//i.test(settings.projectUrl||"")){const link=$("project-link");link.href=settings.projectUrl;link.hidden=false}

const pad=(n,len=4)=>String(n).padStart(len,"0");
const formatTime=ms=>pad(Math.floor(ms/60000),2)+":"+pad(Math.floor(ms/1000)%60,2);
let best=0;try{const n=Number(localStorage.getItem(BEST_KEY));if(Number.isFinite(n)&&n>=0)best=n}catch{}
$("best").textContent=pad(best);
let scene=null;
// Floating virtual joystick: it centers where the thumb lands and gives any direction.
// While the run is played by touch, energy is launched automatically.
const STICK_RADIUS=48,STICK_DEADZONE=.2;
const touch={x:0,y:0,auto:false},stickZone=$("touch-controls"),stick=$("joystick"),knob=$("joystick-knob");
let stickPointer=null,stickX=0,stickY=0;
function clearTouch(){stickPointer=null;touch.x=touch.y=0;knob.style.transform="";stick.style.left=stick.style.top="";stick.classList.remove("pressed")}
function moveStick(e){
 const dx=e.clientX-stickX,dy=e.clientY-stickY,d=Math.hypot(dx,dy),reach=Math.min(d,STICK_RADIUS);
 const ux=d?dx/d:0,uy=d?dy/d:0,active=d>=STICK_RADIUS*STICK_DEADZONE;
 touch.x=active?ux:0;touch.y=active?uy:0;
 knob.style.transform="translate("+ux*reach+"px,"+uy*reach+"px)";
}
stickZone.addEventListener("pointerdown",e=>{
 if(stickPointer!==null||!["running","sanctuary"].includes(scene?.phase))return;
 e.preventDefault();stickPointer=e.pointerId;touch.auto=true;
 try{stickZone.setPointerCapture(e.pointerId)}catch{}
 const box=stickZone.getBoundingClientRect(),half=stick.offsetWidth/2;
 const x=Math.max(half,Math.min(box.width-half,e.clientX-box.left)),y=Math.max(half,Math.min(box.height-half,e.clientY-box.top));
 stick.style.left=x+"px";stick.style.top=y+"px";stickX=box.left+x;stickY=box.top+y;
 stick.classList.add("pressed");moveStick(e);
});
stickZone.addEventListener("pointermove",e=>{if(e.pointerId===stickPointer)moveStick(e)});
for(const name of ["pointerup","pointercancel","lostpointercapture"])stickZone.addEventListener(name,e=>{if(e.pointerId===stickPointer)clearTouch()});
stickZone.addEventListener("contextmenu",e=>e.preventDefault());
const overlay=$("overlay"),primary=$("primary"),secondary=$("secondary"),pauseBtn=$("pause-btn");
document.querySelectorAll("[data-hero]").forEach(button=>button.addEventListener("click",()=>{
 if(scene?.phase!=="menu"||!Object.hasOwn(HEROES,button.dataset.hero)||heroAccess&&!heroAccess.allowed(button.dataset.hero))return;
 selectedHero=button.dataset.hero;scene.chooseHero();
 document.querySelectorAll("[data-hero]").forEach(b=>{const current=b.dataset.hero===selectedHero;b.classList.toggle("selected",current);b.setAttribute("aria-pressed",String(current))});
}));
function validateHero(){
 if(heroAccess&&!heroAccess.allowed(selectedHero)){
  selectedHero="aster";
  if(scene?.phase==="menu")scene.chooseHero();
  document.querySelectorAll("[data-hero]").forEach(b=>{const current=b.dataset.hero===selectedHero;b.classList.toggle("selected",current);b.setAttribute("aria-pressed",String(current))});
 }
}
window.addEventListener("invasion-heroes-changed",()=>{if(scene?.phase==="menu")validateHero()});
function setOverlay(kicker,title,description,action,secondaryAction=null,results=null){
 $("overlay-kicker").textContent=kicker;$("overlay-title").textContent=title;$("overlay-description").textContent=description;
 $("results").replaceChildren();$("results").hidden=!results;
 if(results)for(const [label,value] of results){const item=document.createElement("div"),labelEl=document.createElement("span"),valueEl=document.createElement("strong");labelEl.textContent=label;valueEl.textContent=value;item.append(labelEl,valueEl);$("results").append(item)}
 $("hero-selector").hidden=true;$("upgrade-options").hidden=true;$("career-result").hidden=true;reward.hidden=true;reward.disabled=false;primary.disabled=false;primary.textContent=action;secondary.hidden=!secondaryAction;secondary.textContent=secondaryAction||"";overlay.hidden=false;
}
const rewardLabel=action=>ad.mode==="free"?action[0].toUpperCase()+action.slice(1)+" gratis":(ad.mode==="demo"?"Probar":"Ver")+" anuncio y "+action;
// While playing only the arena remains, sized to fit the window.
function setPlaying(on){
 if(document.body?.classList.contains("playing")===on)return;
 document.body?.classList.toggle("playing",on);
 window.scrollTo?.(0,0);applyView();
}
// Phones get a close-up that follows the player; elsewhere the whole arena is shown.
let currentView=null;
function applyView(){
 const main=scene?.cameras?.main,stage=$("stage");if(!main||!game.scale)return;
 const touchScreen=Boolean(window.matchMedia?.("(pointer:coarse)").matches);
 const v=camera&&document.body.classList.contains("playing")?camera.view(stage.clientWidth,stage.clientHeight,{touch:touchScreen,ratio:window.devicePixelRatio||1}):null;
 const width=v?.width??WIDTH,height=v?.height??HEIGHT;
 currentView=v;
 // The container may have just changed: measure it now instead of at Phaser's next check.
 game.scale.getParentBounds();
 if(game.scale.width!==width||game.scale.height!==height)game.scale.setGameSize(width,height);else game.scale.refresh();
 main.setZoom(v?.zoom??1);
 if(v)main.setBounds(0,0,WIDTH,HEIGHT).startFollow(scene.player);
 else main.stopFollow().removeBounds().setScroll(0,0);
}
if(typeof ResizeObserver!=="undefined")new ResizeObserver(()=>{if(scene)applyView()}).observe($("stage"));
function syncHud(s){
 $("score").textContent=pad(s.score);$("health-value").textContent=s.health;
 $("health-fill").style.width=s.health+"%";$("health-fill").style.background=s.health>55?"#79c975":s.health>25?"#e2b452":"#ec7166";
 $("health-fill").parentElement.setAttribute("aria-valuenow",String(s.health));
 $("wave").textContent=s.rest?.social?"—":pad(s.wave,2)+"/"+pad(PHASES.length,2);
 const phase=PHASES[s.wave-1],status=phase.name+" · "+(s.bossDefeated?"Jefe derrotado · "+s.enemies.countActive(true)+" enemigos restantes":s.boss?.active?"Jefe: "+s.boss.hp+"/"+s.boss.maxHp+" vida":Math.min(s.kills,phase.quota)+"/"+phase.quota+" enemigos");const displayStatus=s.rest?.social?"Paseo de los Inmortales · Visita libre":["sanctuary","sanctuaryChoice"].includes(s.phase)?"Paseo de los Inmortales · Descanso tras la fase "+s.wave:status;if($("phase-status").textContent!==displayStatus)$("phase-status").textContent=displayStatus;$("time").textContent=s.rest?.social?"—":formatTime(s.elapsed);
 $("best").textContent=pad(best);
}
function rememberBest(score){if(score>best){best=score;try{localStorage.setItem(BEST_KEY,String(best))}catch{}}}
if(typeof Phaser==="undefined"){setOverlay("NO DISPONIBLE","No se pudo cargar Phaser","Comprobá tu conexión y volvé a cargar la página.","Recargar");primary.onclick=()=>location.reload();return}
class InvasionScene extends Phaser.Scene{
 constructor(){super({key:"invasion"})}
 init(data){this.autostart=Boolean(data?.autostart);this.hero=HEROES[selectedHero];this.phase="loading";this.score=0;this.health=100;this.wave=1;this.elapsed=0;this.phaseStartedAt=0;this.phaseBonuses=[];this.speedBonus=0;this.healthBonus=0;this.nextEnemy=850;this.nextHeart=10000;this.nextShot=0;this.lastSteer=0;this.aim=new Phaser.Math.Vector2(1,0);this.finished=false;this.kills=0;this.boss=null;this.bossDefeated=false;this.revived=false;this.lastAd=0;this.invulnerableUntil=0;this.failedAsset=null;this.rankingAlias="";this.rankingSent=false;this.upgrades=progression.fresh();this.sanctuaryObjects=[];this.rest=null;this.roomClient=null;this.roomMoving=false;this.pausedFrom="running";this.walls=[];this.solid=null;this.path=null;this.transit=null;this.eliteDialogue=dialogue.createElite();this.careerId=null;this.careerSent=false;this.missionFrom=null;this.careerKills={soldiers:0,bronze:0,silver:0,bosses:0};this.victory=false;}
 preload(){
   this.load.image("temple","img/temple.webp");
   this.load.spritesheet("warriors","img/warriors.webp",{frameWidth:512,frameHeight:512});
   this.load.spritesheet("warriors-new","img/warriors-new.webp?v=2.16.0",{frameWidth:256,frameHeight:256});
   this.load.image("warriors-poses","img/warriors-poses.webp?v=2.16.0");
   this.load.spritesheet("props","img/props.webp",{frameWidth:512,frameHeight:512});
   sanctuary.preload(this);
   this.load.on("loaderror",file=>{
    if(file.key==="warriors-poses"){console.warn("Atlas de poses no disponible; se usarán animaciones alternativas.");return}
    if(sanctuary.isOptional(file.key)){console.warn("Arte del paseo no disponible: "+file.key+". Se usará el patio alternativo.");return}
    this.failedAsset=file.key;
   });
 }
 create(){
  scene=this;clearTouch();this.events.once("shutdown",()=>{this.closeRoom();this.resetTransition()});this.resetTransition();delete overlay.dataset.mode;$("sanctuary-panel").hidden=true;
  if(this.failedAsset){this.phase="error";setOverlay("ERROR DE RECURSOS","Faltan gráficos","No se pudo cargar: "+this.failedAsset+". Verificá la carpeta img.","Recargar");primary.onclick=()=>location.reload();return}
  this.physics.world.setBounds(0,0,WIDTH,HEIGHT);
  this.add.image(WIDTH/2,HEIGHT/2,"temple").setDisplaySize(WIDTH,HEIGHT).setDepth(-20);
  this.add.rectangle(WIDTH/2,HEIGHT/2,WIDTH,HEIGHT,0x27190b,.12).setDepth(-10);
  this.motionReady=Boolean(motion?.install(this));
  this.player=this.physics.add.sprite(WIDTH/2,HEIGHT/2,this.warriorTexture(this.hero.frame),this.warriorFrame(this.hero.frame)).setDisplaySize(56,56).setCollideWorldBounds(true).setDepth(3);
  this.resetMotion(this.player,this.hero.frame);
  this.player.body.setSize(this.player.width*.53,this.player.height*.64,true);
  this.enemies=this.physics.add.group();this.bullets=this.physics.add.group();this.enemyBullets=this.physics.add.group();this.hearts=this.physics.add.group();this.obstacles=this.physics.add.staticGroup();
  // A distinct purple/white energy orb so hostile shots cannot be confused with Nerea's red energy.
  if(!this.textures.exists("hostile-energy")){
   const art=this.add.graphics();
   art.fillStyle(0x24132c,1).fillCircle(16,16,15);
   art.fillStyle(0xff44d6,1).fillCircle(16,16,12);
   art.fillStyle(0xffc2fa,1).fillCircle(16,16,8);
   art.fillStyle(0xffffff,1).fillCircle(16,16,4);
   art.generateTexture("hostile-energy",32,32);art.destroy();
  }
  this.guides=this.add.graphics().setDepth(7);
  this.shieldArt=this.add.graphics().setDepth(5);
  this.bossFeedback=dialogue.mount(this);this.eliteFeedback=dialogue.mountElite(this);
  this.placeObstacles();
  this.cursors=this.input.keyboard.createCursorKeys();
  const keys=Phaser.Input.Keyboard.KeyCodes;
  this.keys=this.input.keyboard.addKeys({up:keys.W,down:keys.S,left:keys.A,right:keys.D,fire:keys.SPACE,enter:keys.ENTER,esc:keys.ESC});
  this.physics.add.collider(this.player,this.obstacles);this.physics.add.collider(this.enemies,this.obstacles,null,(enemy)=>!enemy.isBoss,this);
  this.physics.add.overlap(this.player,this.enemies,this.hitEnemy,null,this);
  // Cover absorbs a projectile before any enemy occupying the same spot.
  this.physics.add.overlap(this.bullets,this.obstacles,this.hitObstacle,null,this);
  this.physics.add.overlap(this.bullets,this.enemies,this.hitBullet,null,this);
  this.physics.add.overlap(this.enemyBullets,this.obstacles,this.hitObstacle,null,this);
  this.physics.add.overlap(this.player,this.enemyBullets,this.hitEnemyBullet,null,this);
  this.physics.add.overlap(this.player,this.hearts,this.collectHeart,null,this);
  syncHud(this);
  this.phase="menu";setPlaying(false);applyView();presence?.setState("menu");ranking?.openMenu();career?.openMenu();this.physics.pause();pauseBtn.disabled=true;pauseBtn.textContent="Pausa";
  setOverlay("ELEGÍ TU GUERRERO","Invasión","Defendé el Olimpo en cinco fases, o visitá el paseo social. Allí, tu alias y personaje son visibles para quienes estén de visita.","Jugar","Visitar el paseo");
  $("hero-selector").hidden=false;heroAccess?.refresh();validateHero();
  primary.onclick=()=>this.begin();secondary.onclick=()=>this.openSocial();
  $("missions-menu").onclick=()=>this.openMissions();$("missions-sanctuary").onclick=()=>this.openMissions();
  if(this.autostart)this.begin();
 }
 placeObstacles(){
  const positions=[];this.walls=[];
  for(let attempt=0;positions.length<15&&attempt<300;attempt++){
   const x=Phaser.Math.Between(75,WIDTH-75),y=Phaser.Math.Between(75,HEIGHT-75);
   if(Phaser.Math.Distance.Between(x,y,WIDTH/2,HEIGHT/2)<105)continue;
   if(positions.some(p=>Phaser.Math.Distance.Between(x,y,p.x,p.y)<80))continue;
   positions.push({x,y});
  }
  for(const p of positions){
   const frame=Phaser.Math.Between(0,2);this.walls.push({x:p.x,y:p.y,half:frame===2?33:29});
   this.obstacles.create(p.x,p.y,"props",frame).setDisplaySize(frame===2?66:58,frame===2?66:58).refreshBody().setDepth(1);
  }
  this.solid=navigation?.grid(this.walls);
 }
 warriorTexture(id=0){return this.motionReady?motion.KEY:id>=6?"warriors-new":"warriors"}
 warriorFrame(id){return this.motionReady?motion.frame(id,"idle",0):id>=6?id-6:id}
 resetMotion(sprite,id){if(this.motionReady)motion.reset(sprite,id,this.elapsed)}
 animateWarriors(dx,dy){
  if(!this.motionReady)return;
  motion.tick(this.player,this.elapsed,Boolean(dx||dy),dx);
  for(const e of this.enemies.getChildren()){
   if(!e.active)continue;
   const v=e.body.velocity;
   const charging=e.chargeUntil!==null;
   motion.tick(e,this.elapsed,Math.hypot(v.x,v.y)>1,charging?Math.cos(e.chargeAngle):v.x,charging);
  }
 }
 chooseHero(){
  this.hero=HEROES[selectedHero];
  this.player.setTexture(this.warriorTexture(this.hero.frame),this.warriorFrame(this.hero.frame)).setDisplaySize(56,56);
  this.resetMotion(this.player,this.hero.frame);
  this.player.body.setSize(this.player.width*.53,this.player.height*.64,true);
 }
 begin(){
  if(this.phase!=="menu")return;validateHero();const alias=ranking?ranking.begin(): "";if(alias===null)return;this.rankingAlias=alias;this.careerId=career?.begin(alias)||null;presence?.setState("playing");$("hero-selector").hidden=true;setPlaying(true);clearTouch();this.phase="running";this.physics.resume();overlay.hidden=true;pauseBtn.disabled=false;pauseBtn.textContent="Pausa";syncHud(this);
 }
 togglePause(){
  if(this.phase==="running"||this.phase==="sanctuary"&&!this.rest?.social){this.pausedFrom=this.phase;this.roomMoving=false;this.phase="paused";this.physics.pause();this.player.body.setVelocity(0);clearTouch();pauseBtn.textContent="Continuar";setOverlay("EN PAUSA","Pausa","La partida está detenida. Continuá cuando quieras.","Continuar","Volver al menú");primary.onclick=()=>this.togglePause();secondary.onclick=()=>this.toMenu()}
  else if(this.phase==="paused"){clearTouch();this.phase=this.pausedFrom;this.physics.resume();overlay.hidden=true;pauseBtn.textContent="Pausa"}
 }
 toMenu(){if(["ad","transition","missions"].includes(this.phase))return;this.closeRoom();presence?.setState("menu");if(this.phase==="ended")this.publishFinalScore();clearTouch();this.scene.restart({autostart:false})}
 retry(){if(["ad","transition","missions"].includes(this.phase))return;this.closeRoom();if(this.phase==="ended")this.publishFinalScore();clearTouch();this.scene.restart({autostart:true})}
 spawnEnemy(boss=false){
  if(this.bossDefeated||(boss&&this.boss?.active))return;
  const side=Phaser.Math.Between(0,3);let x,y;
  if(side===0){x=12;y=Phaser.Math.Between(35,HEIGHT-35)}else if(side===1){x=WIDTH-12;y=Phaser.Math.Between(35,HEIGHT-35)}else if(side===2){x=Phaser.Math.Between(35,WIDTH-35);y=12}else{x=Phaser.Math.Between(35,WIDTH-35);y=HEIGHT-12}
  if(Phaser.Math.Distance.Between(x,y,this.player.x,this.player.y)<135)return;
  if(this.obstacles.getChildren().some(o=>Phaser.Math.Distance.Between(x,y,o.x,o.y)<(boss?80:43)))return;
  if(this.enemies.countActive(true)>=30)return;
  const config=PHASES[this.wave-1],type=boss?config.boss:TYPES[config.pool[Phaser.Math.Between(0,config.pool.length-1)]];
  const e=this.enemies.create(x,y,this.warriorTexture(type.frame),this.warriorFrame(type.frame)).setDisplaySize(type.size,type.size).setDepth(2).setTint(type.tint);
  this.resetMotion(e,type.frame);
  e.body.setSize(e.width*.56,e.height*.72,true);
  e.hp=e.maxHp=type.hp;e.speed=type.speed+(boss?0:(this.wave-1)*5);e.damage=type.damage;e.points=type.points;e.isBoss=boss;
  e.attack=boss?BOSS_ATTACKS[this.wave-1]:type.attack;
  e.ranged=Boolean(type.ranged);e.eliteKind=type===TYPES.bronze?"bronze":type===TYPES.silver?"silver":null;
  e.baseTint=type.tint;
  e.nextAttack=this.elapsed+(boss?700:Phaser.Math.Between(1800,3600));
  e.chargeUntil=null;e.burstRemaining=0;e.patternIndex=0;
  if(boss){e.guard=null;e.feedback=dialogue.create();this.boss=e;dialogue.announce(e.feedback,"¡JEFE!",this.elapsed)}
  this.physics.moveToObject(e,this.player,e.speed);
 }
 // Silver fighters prefer distance; charged guardians hold still before releasing energy.
 steerEnemy(e){
  if(!e.active)return;
  if(e.isBoss&&(e.chargeUntil!==null||e.burstRemaining>0)){e.body.setVelocity(0);return}
  if(e.ranged){
   const dx=this.player.x-e.x,dy=this.player.y-e.y,d=Math.hypot(dx,dy);
   if(d>260||this.hidden(e)){this.chase(e);return}
   if(d>0&&d<145){e.body.setVelocity(-dx/d*e.speed*.75,-dy/d*e.speed*.75);return}
   e.body.setVelocity(0);return;
  }
  this.chase(e);
 }
 hidden(e){return Boolean(navigation?.blocked(this.player.x,this.player.y,e.x,e.y,this.walls))}
 // Straight to the player when the way is clear; otherwise walk around the obstacles.
 chase(e){
  let to=this.player;
  if(!e.isBoss&&navigation&&this.solid&&navigation.blocked(e.x,e.y,to.x,to.y,this.walls,navigation.BODY)){
   this.path??=navigation.field(to.x,to.y,this.solid,this.walls);
   to=navigation.next(e.x,e.y,this.path,this.solid)||to;
  }
  this.physics.moveToObject(e,to,e.speed);
 }
 fireHostile(e,angle){
  if(this.phase!=="running"||!e.active||this.enemyBullets.countActive(true)>=80)return;
  const dx=Math.cos(angle),dy=Math.sin(angle),offset=18;
  const b=this.enemyBullets.create(e.x+dx*offset,e.y+dy*offset,"hostile-energy").setDisplaySize(24,24).setDepth(4);
  b.body.setCircle(10,6,6);b.body.setVelocity(dx*e.attack.speed,dy*e.attack.speed);
  b.born=this.elapsed;b.damage=e.attack.damage;b.impactColor=effects?.COLORS.hostile;
  if(this.motionReady)motion.attack(e,this.elapsed,dx);
 }
 updateEnemyAttack(e){
  if(this.phase!=="running"||!e.active||!e.attack)return;
  const now=this.elapsed,a=e.attack;
  if(e.burstRemaining>0){
   if(now>=e.nextBurst){
    this.fireHostile(e,e.chargeAngle);e.burstRemaining--;e.nextBurst=now+200;
    if(e.burstRemaining===0)e.nextAttack=now+a.interval;
   }
   return;
  }
  if(e.chargeUntil!==null){
   if(now<e.chargeUntil)return;
   e.chargeUntil=null;e.setTint(e.baseTint);
   const angle=e.chargeAngle,pattern=e.chargedPattern;
   if(pattern==="radial"){
    for(let i=0;i<8;i++)this.fireHostile(e,angle+i*Math.PI/4);
   }else if(pattern==="fan"){
    for(let i=-2;i<=2;i++)this.fireHostile(e,angle+i*.22);
   }else if(pattern==="burst"){
    this.fireHostile(e,angle);e.burstRemaining=2;e.nextBurst=now+200;
   }else this.fireHostile(e,angle);
   e.nextAttack=now+a.interval;
   return;
  }
  if(now<e.nextAttack)return;
  const dx=this.player.x-e.x,dy=this.player.y-e.y;
  if(Math.hypot(dx,dy)>a.range)return;
  // Lock the direction at the beginning of the warning, giving time to dodge.
  e.chargeAngle=Math.atan2(dy,dx);
  e.chargedPattern=a.kind==="cycle"?["fan","radial","burst"][e.patternIndex++%3]:a.kind;
  e.chargeUntil=now+a.warning;e.setTint(0xff92df);
  if(e.isBoss){
   e.body.setVelocity(0);
   const label={single:"¡ENERGÍA!",burst:"¡RÁFAGA!",fan:"¡ABANICO!",radial:"¡RADIAL!"}[e.chargedPattern];
   dialogue.announce(e.feedback??=dialogue.create(),label,this.elapsed,Math.max(850,a.warning),"attack");
  }else if(!this.boss?.active&&!this.hidden(e))dialogue.offerElite(this.eliteDialogue,e,now,this.visibleBounds());
 }
 hitEnemyBullet(player,bullet){
  if(this.phase!=="running"||!bullet.active)return;
  bullet.destroy();
  if(this.elapsed<this.invulnerableUntil)return;
  this.invulnerableUntil=this.elapsed+850;
  const damage=progression.incoming(bullet.damage,this.stats().armor);
  this.health=Math.max(0,this.health-damage);
  if(this.motionReady)motion.hurt(player,this.elapsed);
  syncHud(this);this.floatText(player.x,player.y,"−"+damage,"#ff92df");
  if(this.health===0)this.end(false);
 }
 spawnHeart(){
  if(this.hearts.countActive(true)>=4)return;
  for(let tries=0;tries<25;tries++){const x=Phaser.Math.Between(45,WIDTH-45),y=Phaser.Math.Between(45,HEIGHT-45);
    if(this.obstacles.getChildren().some(o=>Phaser.Math.Distance.Between(x,y,o.x,o.y)<44))continue;
    this.hearts.create(x,y,"props",4).setDisplaySize(34,34).setDepth(2);return}
 }
 stats(){return progression.stats(this.hero,this.upgrades)}
 shoot(manual=false){
  if(this.phase!=="running")return;
  // Both modes prefer visible targets. Manual fire may aim at cover if none
  // are visible; the real obstacle collider still stops the projectile.
  const px=this.player.x,py=this.player.y;
  const range=this.hero.range??ATTACK_RANGE;
  let target=null,nearestSquared=range*range,covered=null,coveredSquared=nearestSquared;
  for(const e of this.enemies.getChildren()){
   if(!e.active)continue;
   const dx=e.x-px,dy=e.y-py,d2=dx*dx+dy*dy;
   if(d2>ATTACK_RANGE*ATTACK_RANGE)continue;
   if(this.hidden(e)){
    if(manual&&d2<=coveredSquared){covered=e;coveredSquared=d2}
   }else if(d2<=nearestSquared){target=e;nearestSquared=d2}
  }
  if(!target&&covered){target=covered;nearestSquared=coveredSquared}
  // Aim independently of movement. Without a target, wait.
  if(!target){this.nextShot=this.elapsed+50;return}
  const distance=Math.sqrt(nearestSquared);
  const dx=distance>0?(target.x-px)/distance:this.aim.x;
  const dy=distance>0?(target.y-py)/distance:this.aim.y;
  // At very short range, don't spawn beyond the target.
  const offset=Math.min(20,distance*.5);
  const stats=this.stats(),angle=Math.atan2(dy,dx);
  for(const spread of stats.twin?[-.11,.11]:[0]){
   const vx=Math.cos(angle+spread),vy=Math.sin(angle+spread);
   const b=this.bullets.create(px+vx*offset,py+vy*offset,"props",this.hero.projectile).setDisplaySize(22,22).setDepth(4);
   b.born=this.elapsed;b.damage=stats.damage;b.approachAngle=Math.atan2(-vy,-vx);b.body.setVelocity(vx*stats.bulletSpeed,vy*stats.bulletSpeed);
   b.impactColor=this.hero.projectile===5?effects?.COLORS.red:effects?.COLORS.blue;
  }
  this.nextShot=this.elapsed+stats.cooldown;
  if(this.motionReady)motion.attack(this.player,this.elapsed,dx);
 }
 hitObstacle(bullet){
  if(this.phase!=="running"||!bullet.active)return;
  effects?.obstacleImpact(this,bullet);
  bullet.destroy();
 }
 removeEnemy(enemy){
  if(!enemy.active)return;
  effects?.eliminate(this,enemy);
  enemy.destroy();
 }
 hitEnemy(player,enemy){
  if(this.phase!=="running"||!enemy.active||this.elapsed<this.invulnerableUntil)return;
  if(!enemy.isBoss)this.removeEnemy(enemy);
  this.invulnerableUntil=this.elapsed+850;
  const damage=progression.incoming(enemy.damage,this.stats().armor);this.health=Math.max(0,this.health-damage);if(this.motionReady)motion.hurt(player,this.elapsed);syncHud(this);this.floatText(player.x,player.y,"−"+damage,"#ff8278");
  if(this.health===0)this.end(false);else this.checkPhaseClear();
 }
 hitBullet(bullet,enemy){
  if(this.phase!=="running"||!bullet.active||!enemy.active)return;
  // The arc faces the arriving projectile, not the movement/aim of the hero.
  const angle=bullet.approachAngle??Math.atan2(this.player.y-enemy.y,this.player.x-enemy.x);
  if(enemy.isBoss){
   enemy.guard=guard.current(enemy.guard,this.elapsed,enemy,this.player);
   if(guard.blocks(enemy.guard,angle,this.elapsed)){
    effects?.obstacleImpact(this,bullet);bullet.destroy();
    dialogue.blocked(enemy.feedback??=dialogue.create(),enemy.guard,this.elapsed);return;
   }
  }
  const damage=Math.min(enemy.hp,bullet.damage??1);
  bullet.destroy();enemy.hp-=bullet.damage??1;
  if(enemy.isBoss)dialogue.damage(enemy.feedback??=dialogue.create(),damage,this.elapsed);
  if(enemy.hp>0){
   if(this.motionReady)motion.hurt(enemy,this.elapsed);
   if(enemy.isBoss){
    enemy.guard=guard.activate(angle,this.elapsed,this.player);
    if(this.motionReady)motion.guard(enemy,this.elapsed,Math.cos(angle));
    dialogue.guard(enemy.feedback,this.elapsed);
   }else this.floatText(enemy.x,enemy.y,String(enemy.hp),"#f6d48e");
   return;
  }
  const boss=enemy.isBoss;
  const category=boss?"bosses":enemy.eliteKind==="bronze"?"bronze":enemy.eliteKind==="silver"?"silver":"soldiers";
  this.careerKills[category]++;this.score+=enemy.points;this.removeEnemy(enemy);rememberBest(this.score);
  if(boss){this.boss=null;this.bossDefeated=true;this.shieldArt?.clear();this.bossFeedback?.clear()}
  else this.kills=Math.min(PHASES[this.wave-1].quota,this.kills+1);
  syncHud(this);this.checkPhaseClear();
 }
 checkPhaseClear(){
  if(this.phase!=="running"||!this.bossDefeated||this.enemies.countActive(true)>0)return;
  this.awardPhaseBonus();
  if(this.wave===PHASES.length)this.end(true);else this.completePhase();
 }
 awardPhaseBonus(){
  if(this.phaseBonuses[this.wave-1])return;
  const bonus=scoring.phaseBonus(this.wave,this.elapsed-this.phaseStartedAt,this.health);
  this.phaseBonuses[this.wave-1]=bonus;
  this.speedBonus+=bonus.speed;this.healthBonus+=bonus.health;this.score+=bonus.total;
  rememberBest(this.score);syncHud(this);
 }
 openSocial(){
  if(this.phase!=="menu")return;validateHero();
  const alias=$("ranking-alias")?.value||"";
  if($("ranking-alias"))$("ranking-alias").disabled=true;
  setPlaying(true);this.enterPaseo(true,alias);
 }
 completePhase(){
  if(this.phase!=="running")return;
  const b=this.phaseBonuses[this.wave-1];
  this.startTransition("¡Fase superada!",b?"Rapidez +"+b.speed+" · Salud +"+b.health+" · Total +"+b.total:"Paseo de los Inmortales","sanctuary",()=>this.enterPaseo(false,this.rankingAlias,true));
 }
 resetTransition(){
  this.transit=null;$("scene-transition").hidden=true;$("scene-transition").style.opacity="0";
 }
 startTransition(title,detail,destination,swap){
  if(this.transit)return;
  this.transit={clock:0,swapped:false,destination,swap};
  this.phase="transition";this.roomMoving=false;this.physics.pause();this.player.body.setVelocity(0);clearTouch();
  pauseBtn.disabled=true;$("sanctuary-action").disabled=true;
  $("scene-transition-title").textContent=title;$("scene-transition-detail").textContent=detail;
  const panel=$("scene-transition");panel.style.opacity="0";panel.hidden=false;
 }
 advanceTransition(delta){
  const t=this.transit;if(!t)return;
  const next=t.clock+Math.max(0,Math.min(delta,100));
  // Guarantee one fully opaque frame even when a frame crosses the swap threshold.
  t.clock=!t.swapped&&next>=transition.SWAP?transition.SWAP:next;
  const f=transition.frame(t.clock);
  const panel=$("scene-transition");panel.style.opacity=String(f.opacity);
  if(f.swap&&!t.swapped){
   t.swapped=true;t.swap();this.phase="transition";this.guides?.clear();$("sanctuary-action").disabled=true;
  }
  if(f.done){
   this.phase=t.destination;this.resetTransition();
   pauseBtn.disabled=this.phase!=="running";
   if(this.phase==="sanctuary")this.updateSanctuaryPanel();
   this.physics.resume();this.drawGuides();syncHud(this);
   if(document.hidden&&this.phase==="running")this.togglePause();
  }
 }
 enterPaseo(social,alias,deferResume=false){
  this.phase="sanctuary";this.rest={social,offered:social?[]:progression.choices(this.upgrades),chosen:null,healed:false,rerollAttempted:false,clock:this.elapsed,notice:"",near:null};
  this.shieldArt?.clear();this.bossFeedback?.clear();this.clearElite();
  const bonus=social?null:this.phaseBonuses[this.wave-1],bonusLabel=$("phase-bonus");
  bonusLabel.hidden=!bonus;
  bonusLabel.textContent=bonus?"Bono de fase: rapidez +"+bonus.speed+" · salud +"+bonus.health+" = +"+bonus.total:"";
  this.enemies.clear(true,true);this.enemyBullets.clear(true,true);this.bullets.clear(true,true);this.hearts.clear(true,true);
  this.obstacles.clear(true,true);this.player.body.reset(400,372);this.player.setAlpha(1);this.resetMotion(this.player,this.hero.frame);
  this.sanctuaryObjects=sanctuary.build(this);
  clearTouch();overlay.hidden=true;pauseBtn.disabled=true;$("sanctuary-panel").hidden=false;
  $("sanctuary-action").onclick=()=>this.interactSanctuary();
  const back=$("sanctuary-exit");back.hidden=!social;back.onclick=()=>{if(this.rest?.social)this.toMenu()};
  this.roomMoving=false;
  try{this.roomClient=room?.mount(this,alias,this.hero.name)||null}
  catch(error){this.roomClient=null;console.warn("Sala social no disponible. El paseo sigue en modo individual.")}
  if(!this.roomClient)$("room-status").textContent="Paseo en modo individual";
  $("career-room").textContent=career?.roomLabel()||"";this.updateSanctuaryPanel();if(!deferResume)this.physics.resume();syncHud(this);
 }
 closeRoom(){
  const connection=this.roomClient;this.roomClient=null;this.roomMoving=false;
  if(connection)connection.close();
 }
 updateSanctuaryPanel(){
  const r=this.rest;if(!r)return;
  const id=sanctuary.nearby(this.player.x,this.player.y);
  r.near=id;
  $("missions-sanctuary").hidden=!missions?.enabled||r.social||id!=="oracle";
  if(r.social){
   const info={fountain:"Fuente de vida · descansá y disfrutá el jardín.",oracle:missions?.enabled?"Oráculo · consultá tus misiones diarias y heroicas.":"Oráculo · las bendiciones están disponibles durante las partidas.",statue:"Guardián sin nombre · en memoria de quienes defendieron el Olimpo.",portal:"El portal te devuelve al menú."}[id]||"Explorá el paseo y encontrate con otros guerreros.";
   $("sanctuary-hint").textContent=r.notice||info;
   $("sanctuary-upgrades").textContent="Visita libre · sin combate ni puntajes";
   const btn=$("sanctuary-action");btn.textContent=id==="oracle"&&missions?.enabled?"Consultar misiones":id==="statue"?"Leer inscripción":id==="portal"?"Volver al menú":"Acercate al monumento o portal";btn.disabled=!(["statue","portal"].includes(id)||id==="oracle"&&missions?.enabled);return;
  }
  const hint={fountain:r.healed?"Ya descansaste en la fuente.":"La fuente restaura hasta 15 puntos de salud.",
   oracle:r.chosen?"Bendición recibida: "+r.chosen.name:"El Oráculo te ofrece una de tres bendiciones.",
   statue:"Guardián sin nombre · En memoria de quienes defendieron el Olimpo. (Leyenda del juego)",
   portal:r.chosen?"El portal te lleva a "+PHASES[this.wave].name+".":"Visitá al Oráculo antes de continuar."}[id]||"Explorá el paseo. No hay enemigos ni corre el tiempo.";
  const action={fountain:r.healed?"Fuente utilizada":"Beber de la fuente",oracle:r.chosen?"Bendición recibida":"Consultar al Oráculo",statue:"Leer inscripción",portal:"Entrar a la siguiente fase"}[id]||"Acercate a un lugar";
  const text=r.notice||hint;
  if($("sanctuary-hint").textContent!==text)$("sanctuary-hint").textContent=text;
  const btn=$("sanctuary-action");btn.textContent=action;btn.disabled=!id||id==="fountain"&&r.healed||id==="oracle"&&Boolean(r.chosen)||id==="portal"&&!r.chosen;
  $("sanctuary-upgrades").textContent=progression.OPTIONS.filter(o=>this.upgrades[o.id]).map(o=>o.name+(o.max>1?" "+this.upgrades[o.id]+"/"+o.max:"")).join(" · ")||"Sin bendiciones todavía";
 }
 healAtFountain(){
  if(!this.rest||this.rest.healed)return;
  const amount=Math.min(15,100-this.health);this.health+=amount;this.rest.healed=true;
  if(amount)this.floatText(this.player.x,this.player.y,"+"+amount,"#d3ef99");
  syncHud(this);
 }
 interactSanctuary(){
  if(this.phase!=="sanctuary")return;
  const id=sanctuary.nearby(this.player.x,this.player.y),r=this.rest;if(!r)return;
  r.notice="";
  if(r.social){
   if(id==="portal"){this.toMenu();return}
   if(id==="oracle"&&missions?.enabled){this.openMissions();return}
   if(id==="statue")r.notice="«Siempre recordaremos a quienes protegieron este lugar». — Guardián sin nombre, personaje ficticio.";
   this.updateSanctuaryPanel();return;
  }
  if(id==="fountain")this.healAtFountain();
  else if(id==="oracle"&&!r.chosen){this.openOracle();return}
  else if(id==="statue")r.notice="«Siempre recordaremos a quienes protegieron este lugar». — Guardián sin nombre, personaje ficticio.";
  else if(id==="portal"&&r.chosen){this.nextPhase();return}
  this.updateSanctuaryPanel();
 }
 openMissions(){
  if(!missions?.enabled||!(this.phase==="menu"||this.phase==="sanctuary"&&sanctuary.nearby(this.player.x,this.player.y)==="oracle"))return;
  const from=this.phase;
  if(!missions.open(()=>this.closeMissions()))return;
  this.missionFrom=from;this.phase="missions";this.roomMoving=false;clearTouch();this.physics.pause();this.player.body.setVelocity(0);
 }
 closeMissions(){
  if(this.phase!=="missions")return;
  this.phase=this.missionFrom||"menu";this.missionFrom=null;clearTouch();if(this.keys){Phaser.Input.Keyboard.JustDown(this.keys.esc);Phaser.Input.Keyboard.JustDown(this.keys.enter)}
  if(this.phase==="sanctuary"){this.physics.resume();$("career-room").textContent=career?.roomLabel()||"";this.updateSanctuaryPanel()}
 }
 openOracle(message){
  if(!["sanctuary","sanctuaryChoice","ad"].includes(this.phase)||!this.rest||this.rest.social||this.rest.chosen)return;
  const r=this.rest;this.phase="sanctuaryChoice";this.physics.pause();this.player.body.setVelocity(0);clearTouch();
  overlay.dataset.mode="oracle";
  setOverlay("ORÁCULO · ELEGÍ UNA","Una bendición",message||"La mejora dura hasta que finalice esta partida.","Volver al paseo");
  const list=$("upgrade-options");list.hidden=false;list.replaceChildren();
  for(const o of r.offered){
   const btn=document.createElement("button"),name=document.createElement("strong"),desc=document.createElement("span");
   btn.type="button";btn.className="upgrade-choice";name.textContent=o.name+(o.max>1?" · "+(this.upgrades[o.id]+1)+"/"+o.max:"");desc.textContent=o.description;btn.append(name,desc);btn.onclick=()=>this.selectUpgrade(o.id);list.append(btn);
  }
  primary.onclick=()=>this.closeOracle();
  if(!r.rerollAttempted&&ad?.available()){
   reward.hidden=false;reward.textContent=rewardLabel("renovar opciones");
   reward.onclick=()=>this.rerollOptions();
  }
 }
 closeOracle(){
  if(this.phase!=="sanctuaryChoice")return;
  this.phase="sanctuary";overlay.hidden=true;delete overlay.dataset.mode;clearTouch();this.physics.resume();this.updateSanctuaryPanel();
 }
 selectUpgrade(id){
  const r=this.rest;if(this.phase!=="sanctuaryChoice"||!r||r.chosen||!progression.apply(this.upgrades,id,r.offered))return false;
  r.chosen=r.offered.find(o=>o.id===id);
  if(id==="vigor")this.health=Math.min(100,this.health+25);
  r.notice="Bendición recibida: "+r.chosen.name+". Ya podés usar el portal.";
  this.closeOracle();syncHud(this);return true;
 }
 async rerollOptions(){
  const r=this.rest;if(this.phase!=="sanctuaryChoice"||!r||r.chosen||r.rerollAttempted||!ad?.available())return;
  // Only one optional request per visit; interruption preserves the original offers.
  r.rerollAttempted=true;this.phase="ad";reward.disabled=true;primary.disabled=true;$("upgrade-options").hidden=true;
  let result;try{result=await ad.request("rewarded","reroll")}catch{result={completed:false}}
  if(this.rest!==r||this.phase!=="ad")return;
  if(result.completed){r.offered=progression.choices(this.upgrades,r.offered);this.lastAd=this.elapsed}
  this.openOracle(result.completed?"Nuevas bendiciones. Elegí una.":"Anuncio no completado. Conservás las opciones originales.");
 }
 nextPhase(){
  if(this.phase!=="sanctuary"||this.rest?.social||!this.rest?.chosen||sanctuary.nearby(this.player.x,this.player.y)!=="portal")return;
  // Guarantee the previous +15 transition recovery even if the fountain was skipped.
  this.healAtFountain();
  this.startTransition("Fase "+(this.wave+1),PHASES[this.wave].name,"running",()=>this.prepareNextPhase());
 }
 prepareNextPhase(){
  this.closeRoom();
  for(const o of this.sanctuaryObjects)o.destroy();this.sanctuaryObjects=[];this.rest=null;
  this.wave++;this.phaseStartedAt=this.elapsed;this.kills=0;this.boss=null;this.bossDefeated=false;
  this.placeObstacles();this.player.body.reset(WIDTH/2,HEIGHT/2);this.resetMotion(this.player,this.hero.frame);this.invulnerableUntil=this.elapsed+1000;
  this.nextEnemy=this.elapsed+950;this.nextHeart=this.elapsed+7000;this.nextShot=this.elapsed;
  this.phase="running";clearTouch();this.clearElite();overlay.hidden=true;delete overlay.dataset.mode;$("sanctuary-panel").hidden=true;syncHud(this);
 }
 async tryRevive(){
  if(this.phase!=="ended"||this.health!==0||this.revived||!ad?.available())return;
  this.phase="ad";reward.disabled=true;primary.disabled=true;secondary.hidden=true;
  const result=await ad.request("rewarded","revive");
  if(!result.completed){this.phase="ended";reward.disabled=false;primary.disabled=false;secondary.hidden=false;
   $("overlay-description").textContent="No se completó el anuncio. Podés volver a intentarlo o empezar otra partida.";
   reward.hidden=!ad.available();if(reward.hidden)this.publishFinalScore();return}
  presence?.setState("playing");ranking?.resumed();this.revived=true;this.finished=false;this.health=50;this.invulnerableUntil=this.elapsed+2500;
  this.player.body.reset(WIDTH/2,HEIGHT/2);this.player.body.setVelocity(0);this.resetMotion(this.player,this.hero.frame);
  for(const e of this.enemies.getChildren().slice())if(e.active&&Phaser.Math.Distance.Between(e.x,e.y,this.player.x,this.player.y)<120){
   if(e.isBoss){e.setPosition(30,30);e.body.updateFromGameObject()}else e.destroy();
  }
  this.bullets.clear(true,true);this.enemyBullets.clear(true,true);
  for(const e of this.enemies.getChildren())if(e.active){e.guard=null;if(e.isBoss)e.feedback=dialogue.create();e.chargeUntil=null;e.burstRemaining=0;e.nextAttack=this.elapsed+2500;e.setTint(e.baseTint??0xffffff)}
  this.nextEnemy=this.elapsed+1200;this.lastAd=this.elapsed;
  this.phase="running";clearTouch();this.physics.resume();overlay.hidden=true;pauseBtn.disabled=false;syncHud(this);this.checkPhaseClear();
 }
 collectHeart(player,heart){if(this.phase!=="running"||!heart.active)return;heart.destroy();this.health=Math.min(100,this.health+20);syncHud(this);this.floatText(player.x,player.y,"+20","#d3ef99")}
 floatText(x,y,word,color){
  const t=this.add.text(x,y-18,word,{fontFamily:"Arial",fontSize:"23px",fontStyle:"bold",color,stroke:"#0b170d",strokeThickness:4}).setOrigin(.5).setDepth(5);
  this.tweens.add({targets:t,y:y-55,alpha:0,duration:650,onComplete:()=>t.destroy()});
 }
 publishFinalScore(){
  if(!this.finished||this.rankingSent)return;
  this.rankingSent=true;
  ranking?.submit(this.finalScore());
  this.publishCareer();
 }
 careerRun(){return {...this.careerKills,character:this.hero.name,score:this.score,phase:this.wave,phases:this.phaseBonuses.filter(Boolean).length,outcome:this.victory?"victory":"defeat",revived:this.revived,health:this.health}}
 publishCareer(){
  if(!this.finished||this.careerSent||!this.careerId)return;
  this.careerSent=true;career?.submit(this.careerId,this.careerRun());
 }
 finalScore(){return {player:this.rankingAlias,character:this.hero.name,score:this.score,level:this.wave}}
 end(victory){
  if(this.finished)return;this.finished=true;this.victory=Boolean(victory);this.phase="ended";this.shieldArt?.clear();this.bossFeedback?.clear();this.clearElite();presence?.setState("menu");this.enemyBullets.clear(true,true);this.physics.pause();this.player.body.setVelocity(0);clearTouch();rememberBest(this.score);syncHud(this);pauseBtn.disabled=true;pauseBtn.textContent="Pausa";
  const tally=" Combate: "+(this.score-this.speedBonus-this.healthBonus)+" · Rapidez: +"+this.speedBonus+" · Salud: +"+this.healthBonus+".";
  setOverlay(victory?"MISIÓN CUMPLIDA":"FIN DE LA PARTIDA",victory?"¡Victoria!":"Has caído",(victory?"Derrotaste a los cinco jefes.":"Los guardianes te superaron.")+tally,"Jugar de nuevo","Volver al menú",[["PUNTOS",pad(this.score)],["TIEMPO",formatTime(this.elapsed)],["RÉCORD",pad(best)]]);
  primary.onclick=()=>this.retry();secondary.onclick=()=>this.toMenu();
  career?.preview(this.careerId,this.careerRun(),!victory&&!this.revived&&ad?.available());
  if(!victory&&!this.revived&&ad?.available()){reward.hidden=false;reward.textContent=rewardLabel("revivir");reward.onclick=()=>this.tryRevive();ranking?.pendingRevival(this.finalScore())}
  else this.publishFinalScore();
 }
 // World-space arc: visible at both camera scales and never a physical obstacle.
 drawBossShield(){
  const g=this.shieldArt,e=this.boss;if(!g)return;
  g.clear();if(!e?.active)return;
  e.guard=guard.current(e.guard,this.elapsed,e,this.player);
  if(!e.guard)return;
  const a=e.guard.angle,r=e.displayWidth/2+9;
  const alpha=Math.min(1,(e.guard.until-this.elapsed)/180);
  for(const [width,color,opacity] of [[10,0x1b9ee3,.22],[5,0x62d8ff,.9],[2,0xe0fbff,1]]){
   g.lineStyle(width,color,opacity*alpha).beginPath().arc(e.x,e.y,r,a-guard.HALF_ANGLE,a+guard.HALF_ANGLE,false).strokePath();
  }
 }
 visibleBounds(){
  const center=currentView?camera.center(this.player.x,this.player.y,currentView):null;
  return dialogue.bounds(currentView,center);
 }
 clearElite(){this.eliteDialogue=dialogue.createElite();this.eliteFeedback?.clear()}
 drawBossFeedback(){
  const v=this.visibleBounds();
  this.bossFeedback?.render(this.boss,this.elapsed,v);
  if(this.boss?.active)this.eliteFeedback?.clear();
  else this.eliteFeedback?.render(this.eliteDialogue,this.elapsed,v);
 }
 // Arrows at the edge of the close-up: enemies, boss, attacks being charged and crystals;
 // during the break, the places to visit.
 drawGuides(){
  const g=this.guides;if(!g)return;
  g.clear();const v=currentView;if(!v)return;
  const c=camera.center(this.player.x,this.player.y,v),found=[];
  const look=(x,y,color,size)=>{const a=camera.arrow(x,y,c,v);if(a)found.push({...a,color,size})};
  if(this.phase==="sanctuary")for(const p of sanctuary.spots)look(p.x,p.y,0x1fb8ad,13);
  else{
   for(const e of this.enemies.getChildren())if(e.active)look(e.x,e.y,e.chargeUntil!==null?0xff92df:e.isBoss?0xffdb69:0xf4cc95,e.isBoss?16:9);
   for(const h of this.hearts.getChildren())if(h.active)look(h.x,h.y,0x79e07a,8);
  }
  // Farthest first, so that the closest threat is drawn on top.
  for(const a of found.sort((p,q)=>q.distance-p.distance)){
   const cos=Math.cos(a.angle),sin=Math.sin(a.angle),at=(f,s)=>[a.x+(cos*f-sin*s)*a.size,a.y+(sin*f+cos*s)*a.size];
   const points=[...at(1,0),...at(-.7,.8),...at(-.7,-.8)];
   g.fillStyle(a.color,.95).fillTriangle(...points).lineStyle(2,0x17100c,.9).strokeTriangle(...points);
  }
 }
 direction(){
  const held=name=>this.cursors[name].isDown||this.keys[name].isDown;
  const dx=Number(held("right"))-Number(held("left")),dy=Number(held("down"))-Number(held("up"));
  // Keyboard has priority, and returns firing to the space bar.
  if(dx||dy){touch.auto=false;return {dx,dy}}
  return {dx:touch.x,dy:touch.y};
 }
 update(_time,delta){
  if(this.phase==="transition"){this.advanceTransition(delta);return}
  if(this.roomClient){
   try{this.roomClient.tick(delta,this.phase==="sanctuary"&&this.roomMoving)}
   catch(error){this.closeRoom();$("room-status").textContent="Paseo en modo individual"}
  }
  if(!this.keys||["ad","missions"].includes(this.phase)||document.activeElement?.id==="ranking-alias")return;
  if(Phaser.Input.Keyboard.JustDown(this.keys.esc)){if(this.phase==="sanctuaryChoice")this.closeOracle();else if(this.phase==="running"||this.phase==="paused"||this.phase==="sanctuary"&&!this.rest?.social)this.togglePause();else if(this.phase!=="menu"&&this.phase!=="error")this.toMenu();return}
  if(Phaser.Input.Keyboard.JustDown(this.keys.enter)&&document.activeElement?.tagName!=="BUTTON"){
   if(this.phase==="menu")this.begin();else if(this.phase==="ended")this.retry();else if(this.phase==="sanctuary")this.interactSanctuary();else if(this.phase==="sanctuaryChoice")this.closeOracle();else this.togglePause();
   return;
  }
  if(this.phase==="sanctuary"){
   const {dx,dy}=this.direction();
   this.roomMoving=Boolean(dx||dy);
   const length=Math.hypot(dx,dy)||1;
   this.player.body.setVelocity(dx/length*this.stats().speed,dy/length*this.stats().speed);
   this.rest.clock+=Math.min(delta,100);if(this.motionReady)motion.tick(this.player,this.rest.clock,Boolean(dx||dy),dx);
   const before=this.rest.near;const next=sanctuary.nearby(this.player.x,this.player.y);if(next!==before)this.rest.notice="";
   this.updateSanctuaryPanel();this.drawGuides();return;
  }
  if(this.phase!=="running")return;
  this.elapsed+=Math.min(delta,100);this.player.setAlpha(this.elapsed<this.invulnerableUntil&&Math.floor(this.elapsed/100)%2===0?.45:1);
  const {dx,dy}=this.direction();
  if(dx||dy){this.aim.set(dx,dy).normalize();this.player.body.setVelocity(this.aim.x*this.stats().speed,this.aim.y*this.stats().speed)}else this.player.body.setVelocity(0);
  if((touch.auto||this.keys.fire.isDown)&&this.elapsed>=this.nextShot)this.shoot(this.keys.fire.isDown);
  if(!this.bossDefeated&&this.elapsed>=this.nextEnemy){
   const quotaReached=this.kills>=PHASES[this.wave-1].quota;
   if(!quotaReached)this.spawnEnemy();else if(!this.boss?.active)this.spawnEnemy(true);
   this.nextEnemy=this.elapsed+Math.max(480,1100-(this.wave-1)*125);
  }
  if(this.elapsed>=this.nextHeart){this.spawnHeart();this.nextHeart=this.elapsed+10000}
  for(const e of this.enemies.getChildren())if(e.active)this.updateEnemyAttack(e);
  if(this.elapsed-this.lastSteer>=100){this.path=null;for(const e of this.enemies.getChildren())this.steerEnemy(e);this.lastSteer=this.elapsed}
  this.animateWarriors(dx,dy);
  for(const b of this.enemyBullets.getChildren().slice())if(b.active&&(b.x<-20||b.x>WIDTH+20||b.y<-20||b.y>HEIGHT+20||this.elapsed-b.born>5000))b.destroy();
  for(const b of this.bullets.getChildren().slice())if(b.active&&(b.x<-20||b.x>WIDTH+20||b.y<-20||b.y>HEIGHT+20||this.elapsed-b.born>2300))b.destroy();
  this.drawBossShield();this.drawBossFeedback();this.drawGuides();syncHud(this);this.checkPhaseClear();
 }
}
pauseBtn.addEventListener("click",()=>scene?.togglePause());
window.addEventListener("blur",()=>{clearTouch();if(scene?.phase==="running")scene.togglePause();else if(scene?.phase==="sanctuary"){scene.roomMoving=false;scene.player.body.setVelocity(0)}});
document.addEventListener("visibilitychange",()=>{
 if(document.hidden){if(scene?.phase==="running")scene.togglePause();scene?.roomClient?.suspend()}
 else scene?.roomClient?.resume();
});
window.addEventListener("pagehide",event=>{if(!event?.persisted)scene?.publishCareer();scene?.closeRoom()});
window.addEventListener("pageshow",event=>{if(event.persisted&&scene?.rest&&!scene.roomClient&&room){try{scene.roomClient=room.mount(scene,scene.rest.social?$("ranking-alias")?.value:scene.rankingAlias,scene.hero.name)}catch{}}});
const game=new Phaser.Game({type:Phaser.AUTO,parent:"game-canvas",width:WIDTH,height:HEIGHT,backgroundColor:"#08120b",scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},physics:{default:"arcade",arcade:{gravity:{x:0,y:0},debug:false}},scene:[InvasionScene],input:{keyboard:{capture:[32,37,38,39,40]}}});
// Tracking is disabled until a dedicated hostname and endpoint are configured.
if(settings.edition!=="portal"&&location.hostname===settings.productionHost&&/^https:\/\/[a-z0-9-]+\.goatcounter\.com\/count$/i.test(settings.goatcounterEndpoint||"")){
 const endpoint=settings.goatcounterEndpoint,script=document.createElement("script");script.async=true;script.src="https://gc.zgo.at/count.js";script.setAttribute("data-goatcounter",endpoint);document.head.append(script);
 if(settings.showPublicCounter)fetch(endpoint.replace(/\/count$/,"/counter/TOTAL.json"),{credentials:"omit"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(typeof data.count==="string"||typeof data.count==="number"){$("visits").textContent="Visitas registradas: "+data.count;$("visits").hidden=false}}).catch(()=>{});
}
})();


