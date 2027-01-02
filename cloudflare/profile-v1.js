// Append outside export default, AFTER the deployed ranking-v2.js functions.
// At the start of fetch: if (new URL(request.url).pathname === "/invasion/profile/v1") return handleInvasionProfileV1(request, env);
// The UUID is a private browser credential. Do not put it in a URL or log it.
const INVASION_PROFILE_CAPS=[37,78,122,169,220]; // sum of phase quotas + 29 remaining enemies per phase
const INVASION_PROFILE_ZERO=Object.freeze({xp:0,runs:0,victories:0,phases:0,soldiers:0,bronze:0,silver:0,bosses:0,bestScore:0});
const invasionProfileInt=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
function invasionProfileValidate(r){
 if(!r||typeof r.runId!=="string"||!INVASION_V2_UUID.test(r.runId)||!INVASION_HERO_NAMES.includes(r.character)||
  !invasionProfileInt(r.phase,1,5)||!invasionProfileInt(r.score,0,INVASION_V2_MAX_SCORE[r.phase-1])||
  !invasionProfileInt(r.phases,r.phase-1,r.phase)||!invasionProfileInt(r.bosses,r.phases,r.phase)||
  !["victory","defeat"].includes(r.outcome)||typeof r.revived!=="boolean"||!invasionProfileInt(r.health,0,100))return false;
 const k=[r.soldiers,r.bronze,r.silver],cap=INVASION_PROFILE_CAPS[r.phase-1];
 if(!k.every(n=>invasionProfileInt(n,0,cap))||k.reduce((a,b)=>a+b,0)>cap)return false;
 if(r.phase===1&&(r.bronze||r.silver)||r.phase<=2&&r.silver)return false;
 if(r.outcome==="victory"?(r.phase!==5||r.phases!==5||r.bosses!==5||r.health<1):r.health!==0)return false;
 if(r.phases===5&&r.outcome!=="victory")return false;
 // Minimum points from the reported defeats (bonuses can only increase the score).
 const min=r.soldiers*10+r.bronze*20+r.silver*30+[0,80,200,360,560,860][r.bosses];
 return r.score>=min;
}
function invasionProfileXP(r){return 2*(r.soldiers+r.bronze+r.silver)+25*r.bosses+40*r.phases+(r.outcome==="victory"?100:0)}
async function handleInvasionProfileV1(request,env){
 const origin=request.headers.get("Origin"),headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Vary":"Origin"};
 if(origin===INVASION_V2_ORIGIN){headers["Access-Control-Allow-Origin"]=origin;headers["Access-Control-Allow-Methods"]="POST, OPTIONS";headers["Access-Control-Allow-Headers"]="Content-Type"}
 const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&origin!==INVASION_V2_ORIGIN)return json({success:false,error:"Origin not allowed"},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return json({success:false,error:"Method not allowed"},405);
 if(!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))return json({success:false,error:"Invalid content type"},415);
 if(Number(request.headers.get("Content-Length"))>2048)return json({success:false,error:"Body too large"},413);
 let data;
 try{const raw=await request.text();if(raw.length>2048)return json({success:false,error:"Body too large"},413);data=JSON.parse(raw)}
 catch{return json({success:false,error:"Invalid JSON"},400)}
 if(typeof data?.playerId!=="string"||!INVASION_V2_UUID.test(data.playerId)||!["read","submit"].includes(data.action)||
   data.action==="submit"&&!invasionProfileValidate(data.run))return json({success:false,error:"Invalid profile request"},400);
 try{
  // Reuse the existing rate limit, including profile reads; no additional IP data.
  if(await invasionV2Limited(request,env)){headers["Retry-After"]="600";return json({success:false,error:"Too many requests"},429)}
  const hash=await invasionV2Hash(data.playerId.toLowerCase());
  let earned=null;
  if(data.action==="submit"){
   const r=data.run,runHash=await invasionV2Hash(r.runId.toLowerCase()),xp=invasionProfileXP(r);
   if(!await invasionHeroAllowed(env,hash,r.character))return json({success:false,error:"Warrior locked"},403);
   await env.DB.prepare(`INSERT INTO invasion_profile_runs
   (player_hash,run_hash,character,score,phase,phases,soldiers,bronze,silver,bosses,victory,revived,health,xp,hero_name)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(player_hash,run_hash) DO NOTHING`)
   .bind(hash,runHash,r.character==="Nerea"?"Nerea":"Aster",r.score,r.phase,r.phases,r.soldiers,r.bronze,r.silver,r.bosses,Number(r.outcome==="victory"),Number(r.revived),r.health,xp,r.character).run();
   const stored=await env.DB.prepare("SELECT xp FROM invasion_profile_runs WHERE player_hash=? AND run_hash=?").bind(hash,runHash).first();
   earned=stored.xp;
  }
  const row=await env.DB.prepare("SELECT xp,runs,victories,phases,soldiers,bronze,silver,bosses,best_score AS bestScore FROM invasion_profiles WHERE player_hash=?").bind(hash).first();
  return json({success:true,profile:row||INVASION_PROFILE_ZERO,earned,unlocked:await invasionUnlockedHeroes(env,hash)});
 }catch{console.error("Invasion profile database error");return json({success:false,error:"Profile unavailable"},503)}
}
