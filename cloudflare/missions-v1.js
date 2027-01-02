// Append outside export default, AFTER ranking-v2.js and profile-v1.js.
// In fetch: if (new URL(request.url).pathname === "/invasion/missions/v1") return handleInvasionMissionsV1(request, env);
const INVASION_DAILY_MISSIONS=[
 [
  {id:"daily-kills-20",title:"La defensa del templo",description:"Derrotá 20 enemigos normales.",metric:"kills",target:20,xp:80},
  {id:"daily-phases-3",title:"El camino al Olimpo",description:"Completá 3 fases.",metric:"phases",target:3,xp:100},
  {id:"daily-elite-10",title:"El desafío de los guardianes",description:"Derrotá 10 guerreros de bronce o plata.",metric:"elite",target:10,xp:120}
 ],
 [
  {id:"daily-kills-30",title:"La guardia incansable",description:"Derrotá 30 enemigos normales.",metric:"kills",target:30,xp:100},
  {id:"daily-bosses-2",title:"Caída de los guardianes",description:"Derrotá 2 jefes.",metric:"bosses",target:2,xp:100},
  {id:"daily-win",title:"El favor de los dioses",description:"Ganá una partida completa.",metric:"victories",target:1,xp:150}
 ],
 [
  {id:"daily-kills-25",title:"Juramento del templo",description:"Derrotá 25 enemigos normales.",metric:"kills",target:25,xp:90},
  {id:"daily-phases-2",title:"La prueba del valor",description:"Completá 2 fases.",metric:"phases",target:2,xp:80},
  {id:"daily-silver-8",title:"La guardia de plata",description:"Derrotá 8 guerreros de plata.",metric:"silver",target:8,xp:130}
 ]
];
const INVASION_HEROIC_MISSIONS=[
 {id:"heroic-no-revive",title:"Voluntad inquebrantable",description:"Ganá una partida sin revivir.",metric:"noRevive",target:1,xp:250},
 {id:"heroic-aster",title:"El juramento de Aster",description:"Ganá una partida con Aster.",metric:"asterWins",target:1,xp:200},
 {id:"heroic-nerea",title:"El juramento de Nerea",description:"Ganá una partida con Nerea.",metric:"nereaWins",target:1,xp:200},
 {id:"heroic-silver",title:"Azote de la plata",description:"Derrotá 100 guerreros de plata.",metric:"silver",target:100,xp:450},
 {id:"heroic-health",title:"Guerrero intocable",description:"Ganá 3 partidas con 80 o más puntos de salud al finalizar.",metric:"healthyWins",target:3,xp:500},
 {id:"heroic-victories",title:"Campeón del templo",description:"Conseguí 20 victorias.",metric:"victories",target:20,xp:700}
];
const invasionMissionDay=now=>new Date(now).toISOString().slice(0,10);
function invasionMissionCatalog(now){
 const day=invasionMissionDay(now),index=((Math.floor(now/86400000)%3)+3)%3;
 return {day,resetAt:invasionMissionDay(now+86400000)+"T00:00:00.000Z",daily:INVASION_DAILY_MISSIONS[index],heroic:INVASION_HEROIC_MISSIONS};
}
async function invasionMissionState(env,hash,catalog){
 const {day,resetAt,daily,heroic}=catalog;
 const d=await env.DB.prepare(`SELECT COALESCE(SUM(soldiers+bronze+silver),0) kills,
 COALESCE(SUM(bronze+silver),0) elite,COALESCE(SUM(silver),0) silver,
 COALESCE(SUM(phases),0) phases,COALESCE(SUM(bosses),0) bosses,COALESCE(SUM(victory),0) victories
 FROM invasion_profile_runs WHERE player_hash=? AND created_at>=? AND created_at<?`)
 .bind(hash,day+" 00:00:00",resetAt.slice(0,10)+" 00:00:00").first();
 const h=await env.DB.prepare(`SELECT COALESCE(SUM(CASE WHEN revived=0 THEN 1 ELSE 0 END),0) noRevive,
 COALESCE(SUM(CASE WHEN COALESCE(hero_name,character)='Aster' THEN 1 ELSE 0 END),0) asterWins,
 COALESCE(SUM(CASE WHEN COALESCE(hero_name,character)='Nerea' THEN 1 ELSE 0 END),0) nereaWins,
 COALESCE(SUM(CASE WHEN health>=80 THEN 1 ELSE 0 END),0) healthyWins
 FROM invasion_profile_runs WHERE player_hash=? AND victory=1`).bind(hash).first();
 const profile=await env.DB.prepare("SELECT xp,runs,victories,phases,soldiers,bronze,silver,bosses,best_score AS bestScore FROM invasion_profiles WHERE player_hash=?").bind(hash).first()||INVASION_PROFILE_ZERO;
 const claims=await env.DB.prepare("SELECT mission_id,period FROM invasion_mission_claims WHERE player_hash=? AND period IN (?, 'heroic')").bind(hash,day).all();
 const claimed=new Set(claims.results.map(c=>c.period+":"+c.mission_id));
 const state=(m,period,stats)=>{
  const progress=Math.min(m.target,Math.max(0,Number(stats[m.metric])||0));
  const done=claimed.has(period+":"+m.id);
  return {id:m.id,period,title:m.title,description:m.description,target:m.target,progress,xp:m.xp,claimed:done,complete:progress>=m.target,unlock:Object.keys(INVASION_HERO_UNLOCKS).find(h=>INVASION_HERO_UNLOCKS[h]===m.id)||null};
 };
 const unlocked=INVASION_HERO_NAMES.filter(h=>h==="Aster"||h==="Nerea"||claimed.has("heroic:"+INVASION_HERO_UNLOCKS[h]));
 return {day,resetAt,unlocked,daily:daily.map(m=>state(m,day,d)),heroic:heroic.map(m=>state(m,"heroic",{...h,silver:profile.silver,victories:profile.victories})),profile};
}
async function handleInvasionMissionsV1(request,env){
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
 if(typeof data?.playerId!=="string"||!INVASION_V2_UUID.test(data.playerId)||!["read","claim"].includes(data.action))return json({success:false,error:"Invalid request"},400);
 const catalog=invasionMissionCatalog(Date.now());
 if(data.action==="claim"&&(typeof data.missionId!=="string"||typeof data.period!=="string"||data.missionId.length>64))return json({success:false,error:"Invalid mission"},400);
 if(data.action==="claim"&&data.period!==catalog.day&&data.period!=="heroic")return json({success:false,error:"Mission expired"},409);
 try{
  if(await invasionV2Limited(request,env)){headers["Retry-After"]="600";return json({success:false,error:"Too many requests"},429)}
  const hash=await invasionV2Hash(data.playerId.toLowerCase());
  let state=await invasionMissionState(env,hash,catalog);
  if(data.action==="claim"){
   const m=[...state.daily,...state.heroic].find(m=>m.id===data.missionId&&m.period===data.period);
   if(!m)return json({success:false,error:"Mission not found"},404);
   if(!m.claimed&&!m.complete)return json({success:false,error:"Mission incomplete"},409);
   if(!m.claimed){
    // Atomic credit via the trigger; concurrent and retried claims are harmless.
    await env.DB.prepare("INSERT INTO invasion_mission_claims(player_hash,mission_id,period,xp) VALUES(?,?,?,?) ON CONFLICT(player_hash,mission_id,period) DO NOTHING").bind(hash,m.id,m.period,m.xp).run();
    state=await invasionMissionState(env,hash,catalog);
   }
  }
  return json({success:true,...state});
 }catch{console.error("Invasion missions database error");return json({success:false,error:"Missions unavailable"},503)}
}
