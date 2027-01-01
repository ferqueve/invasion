(() => {
"use strict";
const s=window.INVASION_SETTINGS||{};
const mode=s.edition==="portal"&&["demo","free"].includes(s.adMode)?"off":s.adMode;
const dialog=document.getElementById("simulation-dialog");
let pending=null,ready=false,broken=false;
function finish(result){
 if(!pending)return;
 const task=pending;pending=null;clearTimeout(task.timer);clearInterval(task.interval);
 if(dialog?.open)dialog.close();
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
function available(){return !pending&&(mode==="free"||mode==="demo"&&dialog?.isConnected||mode==="gd"&&s.edition==="portal"&&ready&&!broken&&typeof window.gdsdk?.showAd==="function")}
function request(kind,purpose="revive"){
 if(!["interstitial","rewarded"].includes(kind)||!available())return Promise.resolve({completed:false,reason:"unavailable"});
 // Until real ads exist: the reward is granted at once, with the same limits per run.
 if(mode==="free")return Promise.resolve({completed:true,reason:"free"});
 return new Promise(resolve=>{
  pending={kind,resolve,rewarded:false};
  if(mode==="demo"){
   const task=pending;
   const byId=id=>document.getElementById("simulation-"+id);
   const bar=byId("progress"),ok=byId("complete"),cancel=byId("cancel"),description=byId("description");
   const visible=el=>el?.isConnected&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden";
   const fail=reason=>{if(pending===task)finish({completed:false,reason})};
   if(![dialog,bar,ok,cancel,description].every(el=>el?.isConnected)){fail("simulation-unavailable");return}
   try{
    description.textContent=kind==="rewarded"?(purpose==="reroll"?"Completá la simulación para renovar las bendiciones. No genera ingresos.":"Completá la simulación para comprobar la reanimación."):"Pausa simulada entre fases. No genera ingresos.";
    bar.value=0;ok.disabled=true;
    ok.onclick=()=>{if(pending===task&&!ok.disabled&&bar.value>=3)finish({completed:true,reason:"demo"})};
    cancel.onclick=()=>fail("cancelled");
    dialog.oncancel=e=>{e.preventDefault();fail("cancelled")};
    dialog.onclose=()=>{if(!dialog.open)fail("closed")};
    dialog.showModal();
    const started=performance.now();
    // Local test dialog only: if its controls are hidden or removed, cancel.
    // A real ad blocker is never bypassed and no reward is granted on failure.
    task.timer=setTimeout(()=>fail("simulation-timeout"),30000);
    task.interval=setInterval(()=>{
     if(pending!==task)return;
     if(!dialog.open||![dialog,bar,ok,cancel,description].every(visible)){fail("simulation-hidden");return}
     bar.value=Math.min(3,(performance.now()-started)/1000);
     if(bar.value>=3)ok.disabled=false;
    },100);
   }catch{fail("simulation-error")}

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

