const assert=require('node:assert/strict');
const effects=require('../effects.js');
const graphics=[],sprites=[],tweens=[];
const visual=()=>({active:true,scaleX:1,scaleY:1,commands:[],
 setDepth(v){this.depth=v;return this},setDisplaySize(w,h){this.displayWidth=w;this.displayHeight=h;return this},setFlipX(v){this.flipX=v;return this},setAlpha(v){this.alpha=v;return this},setTint(v){this.tint=v;return this},destroy(){this.active=false},clear(){this.commands=[];return this},fillStyle(...a){this.commands.push(['fillStyle',...a]);return this},fillCircle(...a){this.commands.push(['circle',...a]);return this},lineStyle(...a){this.commands.push(['lineStyle',...a]);return this},strokeCircle(...a){this.commands.push(['ring',...a]);return this},lineBetween(...a){this.commands.push(['spark',...a]);return this}});
const scene={add:{graphics(){const g=visual();graphics.push(g);return g},sprite(x,y,key,frame){const s=Object.assign(visual(),{x,y,key,frame});sprites.push(s);return s}},tweens:{add(t){tweens.push(t);return t}}};
function complete(t){if(t.onUpdate){t.targets.p=.5;t.onUpdate();t.targets.p=1;t.onUpdate()}t.onComplete()}
const bullet={active:true,x:100,y:200,body:{velocity:{x:445,y:0}},impactColor:effects.COLORS.red};
effects.obstacleImpact(scene,bullet);
assert.equal(graphics.length,1);assert.equal(tweens.length,1);assert.equal(sprites.length,0);assert.equal(bullet.active,true); // only GameScene removes physics objects
assert.ok(graphics[0].commands.some(c=>c[0]==='fillStyle'&&c[1]===effects.COLORS.red));
assert.equal(graphics[0].commands.filter(c=>c[0]==='spark').length,7);
complete(tweens[0]);assert.equal(graphics[0].active,false);
bullet.active=false;effects.obstacleImpact(scene,bullet);assert.equal(graphics.length,1);
const enemy={active:true,x:350,y:100,depth:2,displayWidth:55,displayHeight:55,texture:{key:'warriors-motion-v1'},frame:{name:'3-walk-2'},baseTint:0xffffff,flipX:true,angle:0,isBoss:false};
effects.eliminate(scene,enemy);assert.equal(enemy.active,true);
assert.equal(sprites[0].key,enemy.texture.key);assert.equal(sprites[0].frame,enemy.frame.name);assert.equal(sprites[0].displayWidth,55);assert.equal(sprites[0].flipX,true);assert.equal(tweens[1].duration,360);assert.equal(tweens[2].duration,320);
complete(tweens[1]);complete(tweens[2]);assert.equal(sprites[0].active,false);assert.equal(graphics[1].active,false);
effects.eliminate(scene,{...enemy,isBoss:true});assert.equal(tweens[3].duration,520);assert.equal(tweens[4].duration,460);
complete(tweens[3]);complete(tweens[4]);
console.log('PASS: colored obstacle ring and sparks, inactive projectile ignored, non-physical death copy, boss effect, cleanup.');
