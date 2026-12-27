(() => {
"use strict";
const s=window.INVASION_SETTINGS||{};
const mode=s.edition==="portal"&&s.adMode==="demo"?"off":s.adMode;
const dialog=document.getElementById("ad-dialog");
let pending=null,ready=false,broken=false;
function finish(result){
 if(!pending)return;
 const task=pending;pending=null;clearTimeout(task.timer);clearInterval(task.interval);
 if(dialog.open)dialog.close();
 task.resolve(result);
}
function gdEvent(event){
 switch(event.name){
  case "SDK_READY":ready=true;break;
  case "SDK_ERROR": broken=true;ready=false;finish({completed:false,reason:"error"});break;
  case "SDK_REWARDED_WATCH_COMPLETE":if(pending?.kind==="rewarded")pending.rewarded=true;break;
  case "SDK_GAME_START":if(pending)finish({completed:pending.kind==="rewarded"?pending.rewarded:true,reason:"closed"});break;
  case "AD_ERROR":finish({completed:false,reason:"error"});break;
 }
}
if(mode==="gd"&&s.edition==="portal"&&typeof s.gameId==="string"&&s.gameId.trim()){
 window.GD_OPTIONS={gameId:s.gameId,onEvent:gdEvent};
 const script=document.createElement("script");script.src="https://html5.api.gamedistribution.com/main.min.js";script.async=true;
 script.onerror=()=>{broken=true;ready=false;finish({completed:false,reason:"error"})};document.head.append(script);
}
function available(){return !pending&&(mode==="demo"||mode==="gd"&&s.edition==="portal"&&ready&&!broken&&typeof window.gdsdk?.showAd==="function")}
function request(kind){
 if(!["interstitial","rewarded"].includes(kind)||!available())return Promise.resolve({completed:false,reason:"unavailable"});
 return new Promise(resolve=>{
  pending={kind,resolve,rewarded:false};
  if(mode==="demo"){
   const bar=document.getElementById("ad-progress"),ok=document.getElementById("ad-complete"),cancel=document.getElementById("ad-cancel");
   document.getElementById("ad-description").textContent=kind==="rewarded"?"Completá la simulación para comprobar la reanimación.":"Pausa simulada entre fases. No genera ingresos.";
   bar.value=0;ok.disabled=true;ok.onclick=()=>finish({completed:true,reason:"demo"});cancel.onclick=()=>finish({completed:false,reason:"cancelled"});
   dialog.oncancel=e=>{e.preventDefault();finish({completed:false,reason:"cancelled"})};
   dialog.showModal();
   const started=performance.now();
   pending.interval=setInterval(()=>{bar.value=Math.min(3,(performance.now()-started)/1000);if(bar.value>=3){ok.disabled=false;clearInterval(pending?.interval)}},80);
  }else{
   // A timeout before playback or on a stalled SDK is a no-reward fallback.
   pending.timer=setTimeout(()=>{broken=true;ready=false;finish({completed:false,reason:"timeout"})},120000);
   const task=pending;
   try{Promise.resolve(window.gdsdk.showAd(kind)).catch(()=>{if(pending===task)finish({completed:false,reason:"error"})})}
   catch{finish({completed:false,reason:"error"})}
  }
 });
}
window.InvasionAds=Object.freeze({mode,available,request});
})();
