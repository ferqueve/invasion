/* Original sanctuary art with a procedural fallback for missing assets. */
(function(root){
"use strict";
const spots=Object.freeze([
 {id:"fountain",x:166,y:294,r:75,label:"Fuente de vida"},
 {id:"oracle",x:400,y:200,r:76,label:"Oráculo"},
 {id:"statue",x:634,y:294,r:75,label:"Guardián sin nombre"},
 {id:"portal",x:400,y:465,r:79,label:"Portal de regreso"}
]);
function nearby(x,y){return spots.find(p=>Math.hypot(x-p.x,y-p.y)<=p.r)?.id||null}
const assets=Object.freeze([
 {key:"paseo",file:"paseo.webp",w:1600,h:1200},
 {key:"paseo-fountain",file:"fuente.webp",w:512,h:512,spot:"fountain",size:120},
 {key:"paseo-oracle",file:"oraculo.webp",w:512,h:512,spot:"oracle",size:80},
 {key:"paseo-statue",file:"estatua.webp",w:512,h:512,spot:"statue",size:110},
 {key:"paseo-portal",file:"portal.webp",w:512,h:512,spot:"portal",size:110}
]);
function preload(s){for(const a of assets)s.load.image(a.key,"img/"+a.file+"?v=2.8.2")}
function isOptional(key){return assets.some(a=>a.key===key)}
function build(s){
 if(!assets.every(a=>s.textures?.exists(a.key)))return buildFallback(s);
 const objects=[],add=o=>{objects.push(o);return o};
 // The opaque sanctuary background conceals the combat arena without changing it.
 add(s.add.image(400,300,"paseo").setDisplaySize(800,600).setDepth(-7));
 for(const a of assets.filter(a=>a.spot)){
  const p=spots.find(p=>p.id===a.spot);
  // Preserve the interaction coordinates of the original 2.6 layout.
  // The transparent square contains the complete object, including its base.
  add(s.add.image(p.x,p.y-8,a.key).setDisplaySize(a.size,a.size).setDepth(2));
  add(s.add.text(p.x,p.y+a.size/2+1,p.label,{fontFamily:"Georgia, serif",fontSize:"17px",fontStyle:"bold",color:"#fff0c4",backgroundColor:"#14251eeb",padding:{x:7,y:4}}).setOrigin(.5).setDepth(4));
 }
 add(s.add.text(400,42,"PASEO DE LOS INMORTALES",{fontFamily:"Georgia, serif",fontSize:"21px",fontStyle:"bold",color:"#fff2cc",stroke:"#16291e",strokeThickness:5}).setOrigin(.5).setDepth(4));
 return objects;
}
function buildFallback(s){
 const objects=[],add=o=>{objects.push(o);return o};
 const g=add(s.add.graphics().setDepth(-7));
 // Gardens, warm stone paths and a central circular mosaic.
 g.fillStyle(0x102b24,.92).fillRoundedRect(25,25,750,550,22);
 g.lineStyle(2,0xa28b53,.75).strokeRoundedRect(25,25,750,550,22);
 g.fillStyle(0x54604b,1).fillRoundedRect(330,58,140,484,25).fillRoundedRect(76,240,648,108,25);
 g.fillStyle(0x8c8064,1).fillRoundedRect(346,58,108,484,16).fillRoundedRect(76,254,648,80,16);
 for(let y=64;y<540;y+=29)g.lineStyle(1,0xd9cba0,.27).lineBetween(348,y,452,y);
 for(let x=82;x<720;x+=30)g.lineStyle(1,0xd9cba0,.27).lineBetween(x,255,x,333);
 g.fillStyle(0xaea17b,1).fillCircle(400,294,68);
 g.lineStyle(3,0xe3ca82,.9).strokeCircle(400,294,62).strokeCircle(400,294,48);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;g.lineStyle(2,0x534f43,1).lineBetween(400+Math.cos(a)*13,294+Math.sin(a)*13,400+Math.cos(a)*44,294+Math.sin(a)*44)}
 g.fillStyle(0xe9c475,1).fillCircle(400,294,10);
 // Ornamental planting and existing original columns.
 for(const x of [65,735])for(const y of [90,185,405,510]){
  g.fillStyle(0x0b1f1b,1).fillEllipse(x+3,y+10,67,31);
  g.fillStyle(0x284f35,1).fillCircle(x,y,24);
  g.fillStyle(0x487b48,1).fillCircle(x-9,y-3,14).fillCircle(x+8,y-8,12);
  g.fillStyle(0xc0b15f,1).fillCircle(x-4,y-9,3).fillCircle(x+13,y+2,3);
 }
 for(const x of [255,545])for(const y of [116,470]){
  add(s.add.image(x,y,"props",1).setDisplaySize(68,68).setDepth(1));
 }
 const art=add(s.add.graphics().setDepth(1));
 // Fountain: layered basin and water jets.
 art.fillStyle(0x222f37,1).fillEllipse(166,307,113,57);
 art.fillStyle(0xb7b99e,1).fillEllipse(166,294,115,70);
 art.fillStyle(0x387e8c,1).fillEllipse(166,294,99,55);
 art.lineStyle(2,0xa6e9e0,1).strokeEllipse(166,294,84,40).strokeEllipse(166,294,45,23);
 art.fillStyle(0xb5dcca,1).fillCircle(166,294,9);
 art.lineStyle(3,0xbff8fa,.9).lineBetween(166,290,166,266).lineBetween(166,273,143,287).lineBetween(166,273,189,287);
 // Oracle pedestal. Diamond above the brazier is original geometry.
 art.fillStyle(0x342b41,1).fillEllipse(400,209,86,31);
 art.fillStyle(0xb0a080,1).fillRoundedRect(370,199,60,22,5);
 art.fillStyle(0x644675,1).fillCircle(400,174,29);
 art.lineStyle(2,0xd9aeff,.7).strokeCircle(400,174,29);
 art.fillStyle(0xc5a2f6,1).fillTriangle(400,147,417,174,383,174).fillTriangle(383,174,417,174,400,193);
 // Fictional memorial in a bronze-tinted original warrior frame.
 art.fillStyle(0x3d3b36,1).fillRoundedRect(595,302,78,30,5);
 art.fillStyle(0xae945c,1).fillRoundedRect(600,291,68,25,4);
 art.lineStyle(2,0xe9cd86,1).strokeRoundedRect(600,291,68,25,4);
 add(s.add.image(634,265,"warriors",0).setDisplaySize(76,76).setTint(0xb5a783).setDepth(2));
 // Portal ring.
 art.fillStyle(0x172b36,1).fillEllipse(400,461,100,76);
 art.lineStyle(6,0xb59a5d,1).strokeEllipse(400,461,100,76);
 art.lineStyle(3,0x6bd4d1,1).strokeEllipse(400,461,82,61);
 art.lineStyle(2,0xaaf7e7,.8).strokeEllipse(400,461,56,40);
 art.fillStyle(0x5e9da3,.75).fillEllipse(400,461,38,26);
 for(const p of spots)add(s.add.text(p.x,p.y+48,p.label,{fontFamily:"Georgia, serif",fontSize:"17px",fontStyle:"bold",color:"#f8e4b1",backgroundColor:"#102720e8",padding:{x:7,y:4}}).setOrigin(.5).setDepth(2));
 add(s.add.text(400,42,"PASEO DE LOS INMORTALES",{fontFamily:"Georgia, serif",fontSize:"19px",fontStyle:"bold",color:"#f8e4b1",stroke:"#102720",strokeThickness:4}).setOrigin(.5).setDepth(2));
 return objects;
}
const api={spots,nearby,assets,preload,isOptional,build};
if(typeof module==="object"&&module.exports)module.exports=api;else root.InvasionSanctuary=api;
})(typeof window!=="undefined"?window:globalThis);
