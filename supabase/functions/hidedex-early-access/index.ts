import { createClient } from "npm:@supabase/supabase-js@2.57.0";
import { recoverMessageAddress } from "npm:viem@2.38.0";
const URL=Deno.env.get("SUPABASE_URL")!, KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db=createClient(URL,KEY,{auth:{persistSession:false}});
// Owner-approved wallets remain authorized after their old Early Access
// registration details are cleared. Database errors fail closed.
async function ownerApproved(wallet:string):Promise<boolean|null>{
 const {data,error}=await db.from("hidedex_early_access_auto_grants")
  .select("wallet_address").eq("wallet_address",wallet).maybeSingle();
 if(error)return null;
 return !!data;
}
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store"};
const send=(o:unknown,code=200)=>new Response(JSON.stringify(o),{status:code,headers});
const valid=(w:unknown):w is string=>typeof w==="string"&&/^0x[a-f0-9]{40}$/i.test(w);
// Cheap, best-effort isolate-local throttling. No tables, IP history or external calls.
// Each Edge isolate has its own counters; this is NOT a globally distributed WAF.
const RL_WINDOW_MS=10*60*1000;
const RL_MAX_KEYS=4096;
const rlCounters=new Map<string,{hits:number,resetAt:number}>();
let rlChecks=0;
function withinQuota(key:string,max:number,now=Date.now()):boolean {
  if((++rlChecks&63)===0 || rlCounters.size>=RL_MAX_KEYS){
    for(const [k,v] of rlCounters)if(v.resetAt<=now)rlCounters.delete(k);
    // Bound memory if many distinct wallets/IPs hit a single isolate.
    while(rlCounters.size>=RL_MAX_KEYS)rlCounters.delete(rlCounters.keys().next().value!);
  }
  const current=rlCounters.get(key);
  if(!current || current.resetAt<=now){
    rlCounters.set(key,{hits:1,resetAt:now+RL_WINDOW_MS});return true;
  }
  if(current.hits>=max)return false;
  current.hits++;
  return true;
}
// Single durable rate-limit contract: hidedex_check_rate_limit.\n// Small signed-wallet JSON requests are typically < 500 bytes.
const MAX_BODY_BYTES=4096;
async function parseSmallJson(req:Request):Promise<unknown> {
  const claimed=Number(req.headers.get("content-length")||0);
  if(Number.isFinite(claimed) && claimed>MAX_BODY_BYTES)throw new Error("BODY_TOO_LARGE");
  const reader=req.body?.getReader();
  if(!reader)throw new Error("BAD_JSON");
  const decoder=new TextDecoder("utf-8",{fatal:true});
  let bytes=0,raw="";
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    bytes+=value.byteLength;
    if(bytes>MAX_BODY_BYTES){reader.cancel().catch(()=>{});throw new Error("BODY_TOO_LARGE");}
    raw+=decoder.decode(value,{stream:true});
  }
  raw+=decoder.decode();
  const parsed=JSON.parse(raw);
  if(!parsed || typeof parsed!=="object" || Array.isArray(parsed))throw new Error("BAD_JSON");
  return parsed;
}

// Fixed, non-cumulative tiers; exactly ONE award based on total verified USD
// across both exchanges at registration time. Reconnect never adds points.
function score(v:number):number {
 if(v>=50000000)return 12;
 if(v>=30000000)return 8;
 if(v>=20000000)return 7;
 if(v>=15000000)return 6;
 if(v>=10000000)return 5;
 if(v>=5000000)return 3;
 if(v>=1000000)return 2;
 if(v>=100000)return 1;
 return v===0?0:0.1;
}
// Retry transient upstream failures only, with strictly bounded work per invocation.
// A non-2xx or invalid response is UNKNOWN, never a verified zero-volume wallet.
async function verifiedFetch(url:string, init:RequestInit={}, timeoutMs=10000):Promise<Response|null>{
 for(let attempt=0;attempt<2;attempt++){
  try {
   const r=await fetch(url,{...init,signal:AbortSignal.timeout(timeoutMs)});
   if(r.ok)return r;
   if(![429,500,502,503,504].includes(r.status))return null;
  }catch{}
  if(attempt===0)await new Promise(resolve=>setTimeout(resolve,350+Math.floor(Math.random()*300)));
 }
 return null;
}
const cachedVolume=(n:unknown):number|null=>{
 if(n===null||n===undefined)return null;
 const v=Number(n);return Number.isFinite(v)&&v>=0?v:null;
};
async function hl(w:string):Promise<number|null>{
 for(const t of [{type:"portfolio",user:w}]){
  try {const r=await verifiedFetch("https://api.hyperliquid.xyz/info",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(t)},10000);
   if(!r)continue;const d=await r.json();const n=t.type==="referral"?Number(d?.cumVlm):Array.isArray(d)?Number(d.find((x:any)=>Array.isArray(x)&&x[0]==="allTime")?.[1]?.vlm):NaN;
   if(Number.isFinite(n)&&n>=0)return n;
  }catch{}
 }return null;
}
async function lighter(w:string):Promise<number|null>{
 const base="https://mainnet.zklighter.elliot.ai";
 try{
  const r=await verifiedFetch(base+"/api/v1/accountsByL1Address?l1_address="+encodeURIComponent(w),{},10000);
  if(!r)return null;const d=await r.json();if(!Array.isArray(d?.sub_accounts)&&!Array.isArray(d?.accounts))return null;
  const accounts=new Set<number>();
  for(const item of (Array.isArray(d.sub_accounts)?d.sub_accounts:d.accounts)){
   const n=Number(typeof item==="object"?(item?.index??item?.account_index??item?.sub_account_index??item?.accountIndex):item);
   if(Number.isInteger(n)&&n>=0)accounts.add(n);
  }
  if(d.master_account){const n=Number(d.master_account.index??d.master_account.account_index);if(Number.isInteger(n)&&n>=0)accounts.add(n);}
  let total=0;for(const i of accounts){
   const qs=new URLSearchParams({by:"index",value:String(i),resolution:"1d",start_timestamp:"1737072000",end_timestamp:String(Math.floor(Date.now()/1000)),count_back:"0",ignore_transfers:"false"});
   const p=await verifiedFetch(base+"/api/v1/pnl?"+qs.toString(),{},12000);
   if(!p)return null;const data=await p.json();if(!Array.isArray(data?.pnl))return null;
   for(const entry of data.pnl){const v=Number(entry?.volume);if(Number.isFinite(v)&&v>=0)total+=v;}
  }
  return total;
 }catch{return null;}
}
// A user-facing, non-transactional ownership proof. Both endpoints MUST
// use this exact function: even one punctuation change breaks verification.
function earlyAccessOwnershipMessage(wallet:string, nonce:string):string {
 return [
  "HideDex Early Access",
  "",
  "Confirm registration for this wallet.",
  "Wallet: "+wallet,
  "Request ID: "+nonce,
  "",
  "Free signature only. No payment, token approval, or trading permission."
 ].join("\n");
}
// Accept an in-flight challenge signed before the message copy was shortened.
// The exact wallet and nonce must still match; all other checks stay unchanged.
function legacyEarlyAccessOwnershipMessage(wallet:string, nonce:string):string {
 return [
  "HideDex — Verify Wallet Ownership",
  "",
  "Please sign this free message to confirm you control the connected wallet.",
  "This verifies ownership for Early Access registration only.",
  "",
  "Wallet Address: "+wallet,
  "One-Time Verification Code: "+nonce,
  "",
  "No blockchain transaction, token transfer, or trading permission is requested."
 ].join("\n");
}
// Sensitive wallet status is accessible only after an opt-in read-only signature.
const STATUS_TOKEN=/^[0-9a-f]{64}$/;
const statusMessage=(wallet:string,nonce:string)=>[
 "HideDex Points Status","Site: https://hidedex.com",
 "Wallet: "+wallet,"Request ID: "+nonce,
 "Read-only verification. No payment, trading permission, or token approval."
].join("\n");
async function shaHex(raw:string):Promise<string>{
 const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,"0")).join("");
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return send({error:"Method not allowed"},405);
 if(!req.headers.get("content-type")?.toLowerCase().includes("application/json"))return send({error:"JSON content type required"},415);
 // Unsigned wallet addresses are PUBLIC; never apply wallet-only quota pre-auth.
 const forwarded=(req.headers.get("cf-connecting-ip")||
  req.headers.get("x-real-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]||"").trim();
 const clientIp=forwarded.length<=64&&/^[0-9a-fA-F.:]+$/.test(forwarded)?forwarded:"";
 if(!clientIp)return send({error:"Client network identity unavailable"},503);
 const guard=async(scope:string,max:number):Promise<Response|null>=>{
  try{
   const {data,error}=await db.rpc("hidedex_check_rate_limit",{
    p_bucket:await shaHex(scope),p_max:max,p_window_seconds:600
   });
   if(error||typeof data!=="boolean")return send({error:"Request protection temporarily unavailable"},503);
   return data?null:send({error:"Too many requests. Try again later."},429);
  }catch{return send({error:"Request protection temporarily unavailable"},503);}
 };
 if(!withinQuota("ip:"+clientIp,240))return send({error:"Too many requests. Try again later."},429);
 const ipLimit=await guard("ip:"+clientIp,240);if(ipLimit)return ipLimit;
 let d:any;
 try{d=await parseSmallJson(req);}catch(e){return String(e).includes("BODY_TOO_LARGE")?send({error:"Request too large"},413):send({error:"Invalid JSON"},400);}
 if(!valid(d.wallet))return send({error:"Invalid wallet address"},400);
 const wallet=d.wallet.toLowerCase();
 const limits:Record<string,number>={access:120,status:45,status_challenge:12,
  status_authenticate:18,proof:18,challenge:20,join:10,launch_challenge:15,verify_launch:25};
 const action=typeof d.action==="string"?d.action:"";
 const untrusted="ip-wallet:"+clientIp+":"+wallet+":"+action;
 if(!withinQuota(untrusted,limits[action]??20))return send({error:"Too many requests. Try again later."},429);
 const preAuthLimit=await guard(untrusted,limits[action]??20);if(preAuthLimit)return preAuthLimit;
 // Only AFTER signature recovery or an authenticated wallet session.
 const signedGuard=(kind:string,max:number)=>guard("signed-wallet:"+wallet+":"+kind,max);
 // Fast, read-only access decision. Never run exchange volume refresh on a
 // trading launch request: verification can take many seconds for pending points.
 if(d.action==="access"){
  const {data,error}=await db.from("hidedex_early_access")
   .select("access_status").eq("wallet_address",wallet).maybeSingle();
  if(error)return send({error:"Early Access status temporarily unavailable"},503);
  if(data?.access_status==="granted")return send({wallet,access_status:"granted"});
  const grant=await ownerApproved(wallet);
  if(grant===null)return send({error:"Early Access status temporarily unavailable"},503);
  return send({wallet,access_status:grant?"granted":data?.access_status??"none"});
 }
 // A reserved public ID never grants wallet access, points or X verification.
 if(d.action==="proof"){
  const {data:code,error}=await db.rpc("hidedex_reserve_x_proof_code",{p_wallet:wallet});
  if(error||typeof code!=="string")return send({error:"X proof code temporarily unavailable"},503);
  return send({x_verification_code:code});
 }
 if(d.action==="status_challenge"){
   const nonce=crypto.randomUUID(),expires=new Date(Date.now()+5*60*1000).toISOString();
   const {error}=await db.from("hidedex_early_access_status_challenges").insert({wallet_address:wallet,nonce,expires_at:expires});
   if(error)return send({error:"Status challenge unavailable"},503);
   return send({wallet,nonce,message:statusMessage(wallet,nonce),expires_at:expires});
  }
  if(d.action==="status_authenticate"){
   if(typeof d.signature!=="string"||!/^0x[a-fA-F0-9]{130}$/.test(d.signature))
     return send({error:"Signature required"},401);
   if(typeof d.nonce!=="string"||!/^[0-9a-f-]{36}$/i.test(d.nonce))return send({error:"Request nonce required"},401);
   const {data:challenge,error:chError}=await db.from("hidedex_early_access_status_challenges")
     .select("nonce,expires_at").eq("wallet_address",wallet).eq("nonce",d.nonce).maybeSingle();
   if(chError||!challenge||new Date(challenge.expires_at).getTime()<=Date.now())
     return send({error:"Challenge expired"},401);
   try{
    const recovered=(await recoverMessageAddress({
      message:statusMessage(wallet,challenge.nonce),signature:d.signature as `0x${string}`
    })).toLowerCase();
    if(recovered!==wallet)return send({error:"Wrong signer"},401);
   }catch{return send({error:"Invalid signature"},401);}
   const signedStatusLimit=await signedGuard("status_authenticate",12);if(signedStatusLimit)return signedStatusLimit;
   const {data:used,error:consumeError}=await db.from("hidedex_early_access_status_challenges")
     .delete().eq("wallet_address",wallet).eq("nonce",challenge.nonce)
     .gt("expires_at",new Date().toISOString()).select("nonce").maybeSingle();
   if(consumeError||!used)return send({error:"Challenge already used"},409);
   const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),
     b=>b.toString(16).padStart(2,"0")).join("");
   const {error:sessionError}=await db.from("hidedex_early_access_status_sessions")
     .insert({wallet_address:wallet,token_hash:await shaHex(token),
       expires_at:new Date(Date.now()+15*60*1000).toISOString()});
   if(sessionError)return send({error:"Session unavailable"},503);
   return send({wallet,token,expires_in_seconds:900});
  }
  if(d.action==="status"){
   if(typeof d.token!=="string"||!STATUS_TOKEN.test(d.token))
     return send({error:"Signed wallet session required"},401);
   const {data:session,error:sessionError}=await db.from("hidedex_early_access_status_sessions")
     .select("wallet_address").eq("wallet_address",wallet)
     .eq("token_hash",await shaHex(d.token))
     .gt("expires_at",new Date().toISOString()).maybeSingle();
   if(sessionError)return send({error:"Session unavailable"},503);
   if(!session)return send({error:"Wallet session expired"},401);
   const signedStatusRead=await signedGuard("status",45);if(signedStatusRead)return signedStatusRead;
  
  const {data:prior,error:priorError}=await db.from("hidedex_early_access")
   .select("id,points_status,last_volume_attempt_at,volume_retry_count,volume_hyperliquid_usd,volume_lighter_usd")
   .eq("wallet_address",wallet).maybeSingle();
  if(priorError)return send({error:"Status temporarily unavailable"},503);
  if(prior?.points_status==="pending_verification"){
   const prev=prior.last_volume_attempt_at?new Date(prior.last_volume_attempt_at).getTime():0;
   const attempts=Math.max(0,Number(prior.volume_retry_count)||0);
   // Durable per-wallet backoff: 1,2,4,...64 minutes. No polling loop or invented volume.
   const waitMs=Math.min(60000*Math.pow(2,Math.min(attempts,6)),3840000);
   if(!prev||Date.now()-prev>=waitMs){
    let claim=db.from("hidedex_early_access")
      .update({last_volume_attempt_at:new Date().toISOString(),volume_retry_count:Math.min(attempts+1,16)})
      .eq("id",prior.id).eq("points_status","pending_verification").eq("volume_retry_count",attempts);
    claim=prior.last_volume_attempt_at?claim.eq("last_volume_attempt_at",prior.last_volume_attempt_at):claim.is("last_volume_attempt_at",null);
    const {data:lock}=await claim.select("id").maybeSingle();
    if(lock){
     // Persist successful upstream reads, including confirmed 0. Only retry missing exchange data.
     const knownH=cachedVolume(prior.volume_hyperliquid_usd),knownL=cachedVolume(prior.volume_lighter_usd);
     const [a,b]=await Promise.all([knownH!==null?Promise.resolve(knownH):hl(wallet),knownL!==null?Promise.resolve(knownL):lighter(wallet)]);
     const patch:Record<string,unknown>={};
     if(a!==null)patch.volume_hyperliquid_usd=Math.round(a*100)/100;
     if(b!==null)patch.volume_lighter_usd=Math.round(b*100)/100;
     if(a!==null&&b!==null&&Number.isFinite(a+b)&&a+b>=0){
      const total=Math.round((a+b)*100)/100;
      Object.assign(patch,{volume_total_usd:total,points:score(a+b),points_status:"verified",volume_verified_at:new Date().toISOString(),volume_retry_count:0});
     }
     if(Object.keys(patch).length)await db.from("hidedex_early_access").update(patch).eq("id",prior.id).eq("points_status","pending_verification");
    }
   }
  }
  const {data,error}=await db.from("hidedex_early_access").select("id,access_status,points,points_status,volume_total_usd,x_verification_code,x_verification_status,x_username").eq("wallet_address",wallet).maybeSingle();
  if(error)return send({error:"Status temporarily unavailable"},503);
  if(!data){
   // Owner-only manual rewards are separate from exchange-verified lifetime volume.
   // Keep the owner's deleted historical enrollment deleted and preserve whitelist access.
   const {data:grant,error:grantError}=await db.from("hidedex_early_access_auto_grants")
    .select("wallet_address,manual_points,manual_volume_credit_usd,manual_x_username,manual_x_approved_at")
    .eq("wallet_address",wallet).maybeSingle();
   if(grantError)return send({error:"Status temporarily unavailable"},503);
   if(!grant)return send({access_status:"none",registration_complete:false});
   if(grant.manual_points!==null && grant.manual_volume_credit_usd!==null){
    return send({access_status:"granted",registration_complete:false,points:Number(grant.manual_points),
     points_status:"verified",volume_total_usd:Number(grant.manual_volume_credit_usd),
     points_source:"manual_admin_award",volume_source:"promotional_tier_credit",
     verified_exchange_volume:false,
     x_verification_status:(grant.manual_x_username && grant.manual_x_approved_at)?"verified":"pending",
     x_verification_source:(grant.manual_x_username && grant.manual_x_approved_at)?"owner_admin_manual_approval":null,
     x_username:grant.manual_x_username??null,
     x_verified_at:grant.manual_x_approved_at??null});
   }
   return send({access_status:"granted",registration_complete:false});
  }
  const {count}=await db.from("hidedex_early_access").select("id",{count:"exact",head:true}).lte("id",data.id);
  // A wallet can be approved for trading independently of having an enrolled profile.
  // Owner-admin bonuses never modify or masquerade as verified exchange turnover.
  const {data:ownerGrant,error:ownerGrantError}=await db.from("hidedex_early_access_auto_grants")
   .select("manual_points,manual_x_username,manual_x_approved_at").eq("wallet_address",wallet).maybeSingle();
  if(ownerGrantError)return send({error:"Status temporarily unavailable"},503);
  const {data:referralAward,error:refAwardError}=await db.from("hidedex_referral_reward_claims")
   .select("claimed_points").eq("wallet_address",wallet).maybeSingle();
  if(refAwardError)return send({error:"Reward status temporarily unavailable"},503);
  const referralClaimedPoints=Number(referralAward?.claimed_points)||0;
  const hasBonus=ownerGrant?.manual_points!==null && ownerGrant?.manual_points!==undefined;
  const manuallyVerifiedX=!!ownerGrant?.manual_x_approved_at && ownerGrant?.manual_x_username===data.x_username;
  return send({access_status:ownerGrant?"granted":data.access_status,registration_complete:true,
   queue_position:count??null,points:hasBonus?Number(ownerGrant.manual_points):data.points,
   points_source:hasBonus?"manual_admin_award":"exchange_volume",
   points_status:hasBonus?"verified":data.points_status,
   volume_total_usd:data.volume_total_usd,
   x_verification_code:data.x_verification_code,
   x_verification_status:manuallyVerifiedX?"verified":data.x_verification_status,
   x_verification_source:manuallyVerifiedX?"owner_admin_manual_approval":null,
   x_username:data.x_username,
   referral_claimed_points:referralClaimedPoints,
   total_airdrop_points:(hasBonus?Number(ownerGrant.manual_points):data.points)!==null
     ? Number(hasBonus?ownerGrant.manual_points:data.points)+referralClaimedPoints
     : (referralClaimedPoints>0?referralClaimedPoints:null)});
 }
 // A launch approval is an authenticated, short-lived wallet-ownership
 // challenge. Merely reading a granted status or editing localStorage is
 // never sufficient to open the frontend trading app.
 if(d.action==="launch_challenge"){
  const {data:record,error}=await db.from("hidedex_early_access").select("access_status").eq("wallet_address",wallet).maybeSingle();
  if(error)return send({error:"Approval check unavailable"},503);
  if(record?.access_status!=="granted"){
   const grant=await ownerApproved(wallet);
   if(grant!==true)return send({error:grant===null?"Approval check unavailable":"Your wallet has not been approved for trading yet"},grant===null?503:403);
  }
  const nonce=crypto.randomUUID(),expires=new Date(Date.now()+10*60*1000).toISOString();
  const {error:saveError}=await db.from("hidedex_early_access_launch_challenges").insert({wallet_address:wallet,nonce,expires_at:expires});
  if(saveError)return send({error:"Verification challenge unavailable"},503);
  return send({nonce,message:"HideDex Launch App access verification\\nWallet: "+wallet+"\\nNonce: "+nonce+"\\nNo blockchain transaction is requested.",expires_at:expires});
 }
 if(d.action==="verify_launch"){
  if(typeof d.signature!=="string"||!/^0x[a-fA-F0-9]{130}$/.test(d.signature))return send({error:"Wallet signature required"},401);
   if(typeof d.nonce!=="string"||!/^[0-9a-f-]{36}$/i.test(d.nonce))return send({error:"Request nonce required"},401);
  const {data:record,error}=await db.from("hidedex_early_access").select("access_status").eq("wallet_address",wallet).maybeSingle();
  if(error)return send({error:"Approval check unavailable"},503);
  if(record?.access_status!=="granted"){
   const grant=await ownerApproved(wallet);
   if(grant!==true)return send({error:grant===null?"Approval check unavailable":"Your wallet is not approved"},grant===null?503:403);
  }
  const {data:challenge,error:chError}=await db.from("hidedex_early_access_launch_challenges").select("nonce,expires_at").eq("wallet_address",wallet).eq("nonce",d.nonce).maybeSingle();
  if(chError||!challenge||new Date(challenge.expires_at).getTime()<Date.now())return send({error:"Verification expired; try again"},401);
  const message="HideDex Launch App access verification\\nWallet: "+wallet+"\\nNonce: "+challenge.nonce+"\\nNo blockchain transaction is requested.";
  try {
   const recovered=(await recoverMessageAddress({message,signature:d.signature as `0x${string}`})).toLowerCase();
   if(recovered!==wallet)return send({error:"Signature does not match connected wallet"},401);
  }catch{return send({error:"Invalid wallet verification signature"},401);}
   const signedLaunchLimit=await signedGuard("verify_launch",25);if(signedLaunchLimit)return signedLaunchLimit;
  const {data:consumed,error:delError}=await db.from("hidedex_early_access_launch_challenges").delete().eq("wallet_address",wallet).eq("nonce",challenge.nonce).gt("expires_at",new Date().toISOString()).select("nonce").maybeSingle();
  if(delError||!consumed)return send({error:"Verification already used"},409);
  return send({access_status:"granted",wallet});
 }
 if(d.action==="challenge"){
  const nonce=crypto.randomUUID(),expires=new Date(Date.now()+10*60*1000).toISOString();
  // INSERT by request ID, not UPSERT by wallet: a second caller cannot replace this proof.
  const {error}=await db.from("hidedex_early_access_enrollment_challenges")
   .insert({wallet_address:wallet,nonce,expires_at:expires});
  if(error)return send({error:"Challenge unavailable"},503);
  return send({wallet,nonce,message:earlyAccessOwnershipMessage(wallet,nonce),expires_at:expires});
 }
 if(d.action!=="join")return send({error:"Unknown action"},400);
 const x=String(d.x_username||"").trim().toLowerCase().replace(/^@/,""),gmail=String(d.gmail||"").trim().toLowerCase();
 if(!/^[a-z0-9_]{1,15}$/.test(x)||!/^[^\s@]+@gmail\.com$/.test(gmail))return send({error:"Valid X username and Gmail required"},400);
 if(typeof d.signature!=="string"||!/^0x[a-fA-F0-9]{130}$/.test(d.signature))return send({error:"Wallet signature required"},401);
 // The exact request nonce is required; no wallet-wide challenge lookup.
 if(typeof d.nonce!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(d.nonce))
   return send({error:"Request nonce required"},401);
 const {data:existing,error:existingError}=await db.from("hidedex_early_access").select("wallet_address").eq("wallet_address",wallet).maybeSingle();
 if(existingError)return send({error:"Enrollment temporarily unavailable"},503);
 if(existing)return send({error:"This wallet is already enrolled. Reconnect to view status."},409);
 const {data:challenge,error:chErr}=await db.from("hidedex_early_access_enrollment_challenges")
   .select("nonce,expires_at").eq("wallet_address",wallet).eq("nonce",d.nonce).maybeSingle();
 if(chErr||!challenge||new Date(challenge.expires_at).getTime()<=Date.now())
   return send({error:"Challenge expired. Try again."},401);
 const messages=[
  earlyAccessOwnershipMessage(wallet,challenge.nonce),
  legacyEarlyAccessOwnershipMessage(wallet,challenge.nonce)
 ];
 let signatureMatches=false;
 for(const message of messages){
  try{
   const recovered=(await recoverMessageAddress({message,signature:d.signature as `0x${string}`})).toLowerCase();
   if(recovered===wallet){signatureMatches=true;break;}
  }catch{ /* Not signed for this exact message. */ }
 }
 if(!signatureMatches)return send({error:"Invalid wallet signature"},401);
  const signedJoinLimit=await signedGuard("join",10);if(signedJoinLimit)return signedJoinLimit;
 // Consume challenge before any insert; same wallet cannot replay it.
 const {data:consumed,error:delErr}=await db.from("hidedex_early_access_enrollment_challenges")
  .delete().eq("wallet_address",wallet).eq("nonce",challenge.nonce)
  .gt("expires_at",new Date().toISOString()).select("nonce").maybeSingle();
 if(delErr||!consumed)return send({error:"Signature already used"},409);
 // Signed enrollment reuses the pre-signature public ID for this wallet.
 const {data:proofCode,error:proofError}=await db.rpc("hidedex_reserve_x_proof_code",{p_wallet:wallet});
 if(proofError||typeof proofCode!=="string")return send({error:"Unique X proof code unavailable"},503);
 // Look up existing admin-approved access only after the wallet ownership signature succeeds.
 const {data:manualGrant,error:manualGrantError}=await db.from("hidedex_early_access_auto_grants")
  .select("wallet_address,manual_points,manual_x_username,manual_x_approved_at")
  .eq("wallet_address",wallet).maybeSingle();
 if(manualGrantError)return send({error:"Enrollment temporarily unavailable"},503);
 const isApproved=!!manualGrant;
 const matchedManualX=!!manualGrant?.manual_x_approved_at && manualGrant?.manual_x_username==="@"+x;
 const enrollmentData:Record<string,unknown>={wallet_address:wallet,x_username:"@"+x,gmail,x_verification_code:proofCode};
 if(isApproved){enrollmentData.access_status="granted";enrollmentData.granted_at=new Date().toISOString();}
 if(matchedManualX){enrollmentData.x_verification_status="verified";enrollmentData.x_verified_at=manualGrant.manual_x_approved_at;}
 const {data:row,error:insertErr}=await db.from("hidedex_early_access").insert(enrollmentData).select("id,access_status,points_status,x_verification_code,x_verification_status,x_username").single();
 if(insertErr)return send({error:insertErr.code==="23505"?"Wallet, Gmail or X username already registered":"Enrollment temporarily unavailable"},insertErr.code==="23505"?409:503);
 // Optional, authenticated first-enrollment referral: the ownership signature
 // above has already been verified and consumed. The referral is recorded once;
 // a bad link never breaks registration or changes Early Access points.
 let referralApplied=false;
 const inviteCode=typeof d.referral_code==="string"?d.referral_code.trim().toUpperCase():"";
 if(/^(?:[0-9]{6}|[A-Z2-9]{8}|HDX-[A-Z2-9]{8})$/.test(inviteCode)){
  const {data:referrer,error:refFindError}=await db.from("hidedex_referral_codes")
   .select("wallet_address").eq(/^[0-9]{6}$/.test(inviteCode)?"numeric_code":"referral_code",/^[A-Z2-9]{8}$/.test(inviteCode)?"HDX-"+inviteCode:inviteCode).maybeSingle();
  if(!refFindError && referrer && referrer.wallet_address!==wallet){
   const {error:refSaveError}=await db.from("hidedex_referrals")
    .insert({invitee_wallet:wallet,referrer_wallet:referrer.wallet_address,referral_code:inviteCode});
   referralApplied=!refSaveError;
  }
 }
 // The signed Early Access enrollment already proves wallet ownership:
 // issue a limited referral dashboard session now, without a second signature.
 let referralSessionToken:string|null=null;
 try{
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const raw=Array.from(bytes).map(b=>b.toString(16).padStart(2,"0")).join("");
  const digestBytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw)));
  const digest=Array.from(digestBytes).map(b=>b.toString(16).padStart(2,"0")).join("");
  const saved=await db.from("hidedex_referral_sessions").insert({
    token_hash:digest,wallet_address:wallet,expires_at:new Date(Date.now()+12*60*60*1000).toISOString()
  });
  if(!saved.error)referralSessionToken=raw;
 }catch{ /* Registration remains valid if referral sessions are unavailable. */ }
 const [a,b]=await Promise.all([hl(wallet),lighter(wallet)]);
 // Partial verified cache is durable: successful 0 is not a failed fetch.
 const patch:Record<string,unknown>={last_volume_attempt_at:new Date().toISOString(),volume_retry_count:1};
 if(a!==null)patch.volume_hyperliquid_usd=Math.round(a*100)/100;
 if(b!==null)patch.volume_lighter_usd=Math.round(b*100)/100;
 if(a!==null&&b!==null&&Number.isFinite(a+b)&&a+b>=0){
  const total=a+b;
  Object.assign(patch,{volume_total_usd:Math.round(total*100)/100,volume_verified_at:new Date().toISOString(),points_status:"verified",points:score(total),volume_retry_count:0});
 }
 await db.from("hidedex_early_access").update(patch).eq("id",row.id).eq("points_status","pending_verification");
 // A referral must start at the user's verified lifetime trading volume.
 // Any trades before referral linking are baseline and earn NO invite bonus.
 // If either exchange is unavailable, keep baseline unknown and qualification
 // pending until a later first successful verification (fail closed).
 if(referralApplied && (a!==null||b!==null)){
   const stamp=new Date().toISOString();
   const patch:any={baseline_verified_at:stamp,post_referral_volume_usd:0,post_verified_at:stamp};
   // Use only separately verified venue snapshots; an unavailable source
   // is NOT assumed zero, so older trades cannot become referral rewards.
   if(a!==null)patch.baseline_hl_volume_usd=a;
   if(b!==null)patch.baseline_lighter_volume_usd=b;
   if(a!==null&&b!==null)patch.baseline_volume_usd=Math.round((a+b)*100)/100;
   await db.from("hidedex_referrals").update(patch)
     .eq("invitee_wallet",wallet).is("baseline_verified_at",null);
 }
 const {data:record}=await db.from("hidedex_early_access").select("access_status,points,points_status,volume_total_usd,x_verification_code,x_verification_status,x_username").eq("id",row.id).single();
 const {count}=await db.from("hidedex_early_access").select("id",{count:"exact",head:true}).lte("id",row.id);
 const hasManualBonus=manualGrant?.manual_points!==null && manualGrant?.manual_points!==undefined;
 return send({access_status:isApproved?"granted":record?.access_status??"pending",registration_complete:true,
  points:hasManualBonus?Number(manualGrant.manual_points):record?.points??null,
  points_source:hasManualBonus?"manual_admin_award":"exchange_volume",
  points_status:hasManualBonus?"verified":record?.points_status??"pending_verification",
  volume_total_usd:record?.volume_total_usd??null,queue_position:count??null,
  x_verification_code:record?.x_verification_code??row.x_verification_code,
  x_verification_status:matchedManualX?"verified":record?.x_verification_status??"pending",
  x_verification_source:matchedManualX?"owner_admin_manual_approval":null,
  x_username:record?.x_username??row.x_username,referral_applied:referralApplied,
  referral_token:referralSessionToken,referral_token_expires_in_seconds:referralSessionToken?43200:0},201);
});