// Append this module to the olimpo-api Worker (outside export default).
// At the beginning of the existing fetch(request, env, ctx) handler:
//   if (new URL(request.url).pathname === "/invasion/scores/v2") {
//     return handleInvasionRankingV2(request, env);
//   }
// Do NOT replace the existing /invasion/scores and /invasion/heartbeat routes.
const INVASION_V2_ORIGIN = "https://invasion.guerrerosdelolimpo.com";
const INVASION_V2_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INVASION_V2_ALIASES = /^[\p{L}\p{N}_ -]{2,24}$/u;
// Permanent rewards: only the private identity that claimed a heroic mission
// may submit a score/run with its associated warrior.
const INVASION_HERO_UNLOCKS=Object.freeze({Talos:"heroic-no-revive",Selene:"heroic-silver",Orion:"heroic-health"});
const INVASION_HERO_NAMES=Object.freeze(["Aster","Nerea",...Object.keys(INVASION_HERO_UNLOCKS)]);
async function invasionHeroAllowed(env,hash,hero){
 if(hero==="Aster"||hero==="Nerea")return true;
 const mission=INVASION_HERO_UNLOCKS[hero];
 if(!Object.hasOwn(INVASION_HERO_UNLOCKS,hero))return false;
 return Boolean(await env.DB.prepare("SELECT 1 AS allowed FROM invasion_mission_claims WHERE player_hash=? AND mission_id=? AND period='heroic'").bind(hash,mission).first());
}
async function invasionUnlockedHeroes(env,hash){
 const {results}=await env.DB.prepare("SELECT mission_id FROM invasion_mission_claims WHERE player_hash=? AND period='heroic'").bind(hash).all();
 const claimed=new Set(results.map(r=>r.mission_id));
 return INVASION_HERO_NAMES.filter(h=>h==="Aster"||h==="Nerea"||claimed.has(INVASION_HERO_UNLOCKS[h]));
}
const INVASION_V2_UPSERT = `
INSERT INTO invasion_records (player_hash, player, character, score, level, hero_name)
VALUES (?, ?, ?, ?, ?, ?)
ON CONFLICT(player_hash) DO UPDATE SET
 player = excluded.player,
 character = CASE WHEN excluded.score > invasion_records.score
      OR (excluded.score = invasion_records.score AND excluded.level > invasion_records.level)
      THEN excluded.character ELSE invasion_records.character END,
 hero_name = CASE WHEN excluded.score > invasion_records.score
      OR (excluded.score = invasion_records.score AND excluded.level > invasion_records.level)
      THEN excluded.hero_name ELSE invasion_records.hero_name END,
 level = CASE WHEN excluded.score > invasion_records.score
      OR (excluded.score = invasion_records.score AND excluded.level > invasion_records.level)
      THEN excluded.level ELSE invasion_records.level END,
 score = MAX(invasion_records.score, excluded.score),
 updated_at = CURRENT_TIMESTAMP`;
const INVASION_V2_LIST = `
SELECT player, COALESCE(hero_name,character) AS character, score, level, upper(substr(player_hash,1,12)) AS publicId
FROM invasion_records ORDER BY score DESC, level DESC, id ASC LIMIT 10`;
// Highest score reachable at the end of each phase: quota plus the 29 enemies that
// can still be alive, all of the most valuable type, plus bosses and up to
// 300 bonus points per completed phase (2.12). Keep in step with game.js/scoring.js.
const INVASION_V2_MAX_SCORE = [750, 1990, 3770, 5680, 7810];
// Generous on purpose: a whole classroom may share one address.
const INVASION_V2_RATE = {hits: 60, windowMs: 600000};
async function invasionV2Hash(text) {
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",
  new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,"0")).join("");
}
// Counts submissions per address (per /64 network in IPv6). Only a digest is stored,
// and expired rows are removed. If the table is missing, the ranking keeps working.
async function invasionV2Limited(request, env) {
 const ip=request.headers.get("CF-Connecting-IP");
 if(!ip)return false;
 const now=Date.now(),slot=Math.floor(now/INVASION_V2_RATE.windowMs);
 const network=ip.includes(":")?ip.split("::")[0].split(":").slice(0,4).join(":"):ip;
 try{
  const bucket=await invasionV2Hash("invasion|"+slot+"|"+network);
  await env.DB.prepare("DELETE FROM invasion_rate_limits WHERE expires_at < ?").bind(now).run();
  const row=await env.DB.prepare(`INSERT INTO invasion_rate_limits (bucket, hits, expires_at) VALUES (?, 1, ?)
ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1 RETURNING hits`)
   .bind(bucket,(slot+1)*INVASION_V2_RATE.windowMs).first();
  return row.hits>INVASION_V2_RATE.hits;
 }catch{
  console.error("Invasion rate limit unavailable: run cloudflare/03_limites.sql");
  return false;
 }
}
async function handleInvasionRankingV2(request, env) {
 const origin = request.headers.get("Origin");
 // CORS is a browser rule, not authentication or tamper protection.
 const headers = {
  "Content-Type":"application/json; charset=utf-8",
  "Cache-Control":"no-store",
  "Vary":"Origin"
 };
 if(origin === INVASION_V2_ORIGIN) {
  headers["Access-Control-Allow-Origin"] = INVASION_V2_ORIGIN;
  headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
  headers["Access-Control-Allow-Headers"] = "Content-Type";
 }
 const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin && origin !== INVASION_V2_ORIGIN)return json({success:false,error:"Origin not allowed"},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(!["GET","POST"].includes(request.method))return json({success:false,error:"Method not allowed"},405);
 try{
  if(request.method==="GET"){
   const {results}=await env.DB.prepare(INVASION_V2_LIST).all();
   return json({success:true,scores:results});
  }
  if(await invasionV2Limited(request,env)){
   headers["Retry-After"]=String(INVASION_V2_RATE.windowMs/1000);
   return json({success:false,error:"Too many submissions"},429);
  }
  if(!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))
   return json({success:false,error:"Invalid content type"},415);
  if(Number(request.headers.get("Content-Length"))>2048)return json({success:false,error:"Body too large"},413);
  let data;
  try {
   const raw=await request.text();
   if(raw.length>2048)return json({success:false,error:"Body too large"},413);
   data=JSON.parse(raw);
  }catch{return json({success:false,error:"Invalid JSON"},400)}
  const player=typeof data?.player==="string"?data.player.trim():"";
  const playerId=data?.playerId, character=data?.character,score=data?.score,level=data?.level;
  if(typeof playerId!=="string"||!INVASION_V2_UUID.test(playerId)||
     !INVASION_V2_ALIASES.test(player)||!INVASION_HERO_NAMES.includes(character)||
     !Number.isInteger(level)||level<1||level>5||
     !Number.isInteger(score)||score<0||score>INVASION_V2_MAX_SCORE[level-1])
   return json({success:false,error:"Invalid player or score"},400);
  // The random UUID is a private browser credential, never returned by GET.
  // Only its fixed-length SHA-256 digest is stored. The public tag is a prefix.
  const hash=await invasionV2Hash(playerId.toLowerCase());
  if(!await invasionHeroAllowed(env,hash,character))return json({success:false,error:"Warrior locked"},403);
  const legacy=character==="Nerea"?"Nerea":"Aster";
  await env.DB.prepare(INVASION_V2_UPSERT).bind(hash,player,legacy,score,level,character).run();
  return json({success:true,publicId:hash.slice(0,12).toUpperCase()});
 }catch(error){
  // Never log request bodies or identifiers.
  console.error("Invasion ranking v2 database error");
  return json({success:false,error:"Ranking unavailable"},503);
 }
}
