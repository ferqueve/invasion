// Append this module to the olimpo-api Worker (outside export default).
// At the beginning of the existing fetch(request, env, ctx) handler:
//   if (new URL(request.url).pathname === "/invasion/scores/v2") {
//     return handleInvasionRankingV2(request, env);
//   }
// Do NOT replace the existing /invasion/scores and /invasion/heartbeat routes.
const INVASION_V2_ORIGIN = "https://invasion.guerrerosdelolimpo.com";
const INVASION_V2_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INVASION_V2_ALIASES = /^[\p{L}\p{N}_ -]{2,24}$/u;
const INVASION_V2_UPSERT = `
INSERT INTO invasion_records (player_hash, player, character, score, level)
VALUES (?, ?, ?, ?, ?)
ON CONFLICT(player_hash) DO UPDATE SET
 player = excluded.player,
 character = CASE WHEN excluded.score > invasion_records.score
      OR (excluded.score = invasion_records.score AND excluded.level > invasion_records.level)
      THEN excluded.character ELSE invasion_records.character END,
 level = CASE WHEN excluded.score > invasion_records.score
      OR (excluded.score = invasion_records.score AND excluded.level > invasion_records.level)
      THEN excluded.level ELSE invasion_records.level END,
 score = MAX(invasion_records.score, excluded.score),
 updated_at = CURRENT_TIMESTAMP`;
const INVASION_V2_LIST = `
SELECT player, character, score, level, upper(substr(player_hash,1,12)) AS publicId
FROM invasion_records ORDER BY score DESC, level DESC, id ASC LIMIT 10`;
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
     !INVASION_V2_ALIASES.test(player)||!["Aster","Nerea"].includes(character)||
     !Number.isInteger(score)||score<0||score>1000000||
     !Number.isInteger(level)||level<1||level>5)
   return json({success:false,error:"Invalid player or score"},400);
  // The random UUID is a private browser credential, never returned by GET.
  // Only its fixed-length SHA-256 digest is stored. The public tag is a prefix.
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",
   new TextEncoder().encode(playerId.toLowerCase()))),b=>b.toString(16).padStart(2,"0")).join("");
  await env.DB.prepare(INVASION_V2_UPSERT).bind(hash,player,character,score,level).run();
  return json({success:true,publicId:hash.slice(0,12).toUpperCase()});
 }catch(error){
  // Never log request bodies or identifiers.
  console.error("Invasion ranking v2 database error");
  return json({success:false,error:"Ranking unavailable"},503);
 }
}
