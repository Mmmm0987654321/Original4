import assert from "node:assert/strict";
import {readFileSync,writeFileSync,unlinkSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {build} from "esbuild";
import {privateKeyToAccount} from "viem/accounts";

const rows={
 hidedex_early_access_enrollment_challenges:[],
 hidedex_early_access_status_challenges:[],
 hidedex_early_access_launch_challenges:[],
 hidedex_early_access_status_sessions:[],
 hidedex_early_access:[],
 hidedex_early_access_auto_grants:[],
 hidedex_referral_reward_claims:[],
 hidedex_referral_sessions:[]
};
const counters=new Map();
let quotaError=false;
const db={
 from(name){
  assert(rows[name], "Unexpected database table: "+name);
  const q={mode:"read",predicates:[],value:null,wantsCount:false};
  const query={
   select(_fields,options){q.wantsCount=options?.count==="exact";return query;},
   eq(field,value){q.predicates.push(r=>r[field]===value);return query;},
   gt(field,value){q.predicates.push(r=>String(r[field])>String(value));return query;},
   lte(field,value){q.predicates.push(r=>String(r[field])<=String(value));return query;},
   is(field,value){q.predicates.push(r=>r[field]===value);return query;},
   insert(value){q.mode="insert";q.value=value;return query;},
   update(value){q.mode="update";q.value=value;return query;},
   delete(){q.mode="delete";return query;},
   upsert(value){q.mode="upsert";q.value=value;return query;},
   maybeSingle(){return Promise.resolve(execute(true));},
   single(){return Promise.resolve(execute(true));},
   then(ok,bad){return Promise.resolve().then(()=>execute(false)).then(ok,bad);}
  };
  function execute(single){
   const table=rows[name];
   let found=table.filter(r=>q.predicates.every(p=>p(r)));
   if(q.mode==="insert"||q.mode==="upsert"){
    const v={...q.value};
    if(name==="hidedex_early_access") {
      v.id??=crypto.randomUUID();v.access_status??="pending";v.points_status??="pending_verification";
    }
    const sameNonce=table.some(r=>r.nonce!==undefined&&r.nonce===v.nonce);
    if(sameNonce)return {data:null,error:{code:"23505"}};
    table.push(v);found=[v];
   }
   if(q.mode==="delete")for(const record of found)table.splice(table.indexOf(record),1);
   if(q.mode==="update")for(const record of found)Object.assign(record,q.value);
   return {data:single?(found[0]??null):found,error:null,count:q.wantsCount?found.length:null};
  }
  return query;
 },
 async rpc(name,args){
  if(name==="hidedex_reserve_x_proof_code")return {data:"HDX-MOCK1234",error:null};
  assert.equal(name,"hidedex_check_rate_limit","Undeployed or duplicated quota RPC used");
  if(quotaError)return {data:null,error:{message:"simulated database outage"}};
  assert.match(args.p_bucket,/^[a-f0-9]{64}$/);
  const now=Date.now(),entry=counters.get(args.p_bucket);
  const current=entry&&now-entry.start<args.p_window_seconds*1000?entry:{hits:0,start:now};
  current.hits++;counters.set(args.p_bucket,current);
  return {data:current.hits<=args.p_max,error:null};
 }
};
globalThis.__hidedexTestDb=db;
globalThis.Deno={
 env:{get:(name)=>name==="SUPABASE_URL"?"https://example.invalid":"fake-test-key"},
 serve(callback){globalThis.__edgeHandler=callback;}
};
// Bundle the exact versioned entrypoint planned for staging and production rollout.
const edgeFile=resolve("supabase/functions/hidedex-early-access-v2/index.ts");
const built=await build({entryPoints:[edgeFile],write:false,bundle:true,format:"esm",
 platform:"node",target:"es2022",plugins:[{name:"isolated-supabase",setup(bundle){
  bundle.onResolve({filter:/^npm:@supabase\/supabase-js@/},()=>({path:"supabase",namespace:"fake"}));
  bundle.onLoad({filter:/^supabase$/,namespace:"fake"},()=>({
   contents:"export const createClient=()=>globalThis.__hidedexTestDb;",loader:"js"
  }));
  bundle.onResolve({filter:/^npm:viem@/},()=>({path:"viem",external:true}));
 }}]});
const generated=resolve(".hidedex-security-edge-runtime-test-"+process.pid+".mjs");
writeFileSync(generated,built.outputFiles[0].text);
try{await import(pathToFileURL(generated).href);}
finally{unlinkSync(generated);}
assert.equal(typeof globalThis.__edgeHandler,"function","Real Deno.serve callback not registered");

const alice=privateKeyToAccount("0x"+"1".repeat(64));
const bob=privateKeyToAccount("0x"+"2".repeat(64));
const carol=privateKeyToAccount("0x"+"3".repeat(64));
const A=alice.address.toLowerCase(),B=bob.address.toLowerCase(),C=carol.address.toLowerCase();
rows.hidedex_early_access.push({id:"00000000-0000-0000-0000-000000000001",
 wallet_address:A,access_status:"granted",points:8,points_status:"verified",
 volume_total_usd:12000,x_username:"@alice",x_verification_status:"pending",
 x_verification_code:"HDX-12345678"});
async function send(action,wallet,ip,extra={}){
 const req=new Request("https://edge.example/hidedex-early-access",{
  method:"POST",headers:{"content-type":"application/json",...(ip?{"x-forwarded-for":ip}:{})},
  body:JSON.stringify({action,wallet,...extra})
 });
 const res=await globalThis.__edgeHandler(req);
 return {status:res.status,body:await res.json()};
}
const sign=(account,message)=>account.signMessage({message});
let assertions=0;
function check(ok,label){assert(ok,label);assertions++;console.log("PASS",label);}
const publicWallet=A;
const a1=await send("status_challenge",publicWallet,"198.51.100.1");
check(a1.status===200&&typeof a1.body.nonce==="string","status challenge returns independent request UUID");
const another=await send("status_challenge",publicWallet,"198.51.100.2");
check(another.status===200&&a1.body.nonce!==another.body.nonce&&rows.hidedex_early_access_status_challenges.length===2,
 "attacker challenge cannot overwrite first status challenge");
for(let i=0;i<12;i++)await send("status_challenge",publicWallet,"203.0.113.5");
const abusive=await send("status_challenge",publicWallet,"203.0.113.5");
const legit=await send("status_challenge",publicWallet,"198.51.100.3");
check(abusive.status===429&&legit.status===200,
 "unsigned IP+wallet flood does not lock another IP for same wallet");
const signedFirst=await sign(alice,a1.body.message);
const owned=await send("status_authenticate",A,"198.51.100.1",{nonce:a1.body.nonce,signature:signedFirst});
check(owned.status===200&&/^[a-f0-9]{64}$/.test(owned.body.token),"valid personal_sign authenticates exact nonce");
const status=await send("status",A,"198.51.100.1",{token:owned.body.token});
check(status.status===200&&status.body.points===8,"authenticated status reads private recorded points");
const wrongWallet=await send("status",B,"198.51.100.4",{token:owned.body.token});
check(wrongWallet.status===401,"token cannot authorize a different wallet");
const replay=await send("status_authenticate",A,"198.51.100.1",{nonce:a1.body.nonce,signature:signedFirst});
check(replay.status===401||replay.status===409,"consumed signed nonce cannot replay");
const otherSignature=await sign(bob,another.body.message);
const invalidSigner=await send("status_authenticate",A,"198.51.100.2",
 {nonce:another.body.nonce,signature:otherSignature});
check(invalidSigner.status===401,"wrong wallet signature rejected");
const untouched=await send("status_authenticate",A,"198.51.100.2",
 {nonce:another.body.nonce,signature:await sign(alice,another.body.message)});
check(untouched.status===200,"wrong signer did not consume valid request");
const stale=await send("status_challenge",A,"198.51.100.6");
const staleRow=rows.hidedex_early_access_status_challenges.find(x=>x.nonce===stale.body.nonce);
staleRow.expires_at=new Date(Date.now()-60000).toISOString();
const expired=await send("status_authenticate",A,"198.51.100.6",
 {nonce:stale.body.nonce,signature:await sign(alice,stale.body.message)});
check(expired.status===401,"expired nonce rejected");
const la=await send("launch_challenge",A,"192.0.2.10");
const lb=await send("launch_challenge",A,"192.0.2.11");
check(la.status===200&&lb.status===200&&la.body.nonce!==lb.body.nonce&&
 rows.hidedex_early_access_launch_challenges.length===2,"launch challenges cannot overwrite");
const verifiedLaunch=await send("verify_launch",A,"192.0.2.10",
 {nonce:la.body.nonce,signature:await sign(alice,la.body.message)});
check(verifiedLaunch.status===200&&verifiedLaunch.body.access_status==="granted",
 "real signed launch approval survives other challenge");
const launchReplay=await send("verify_launch",A,"192.0.2.10",
 {nonce:la.body.nonce,signature:await sign(alice,la.body.message)});
check(launchReplay.status===401||launchReplay.status===409,"launch nonce replay rejected");
const secondLaunch=await send("verify_launch",A,"192.0.2.11",
 {nonce:lb.body.nonce,signature:await sign(alice,lb.body.message)});
check(secondLaunch.status===200,"second outstanding launch nonce remains valid");
const missingNonce=await send("verify_launch",A,"192.0.2.12",{signature:await sign(alice,lb.body.message)});
check(missingNonce.status===401,"launch requires exact returned request nonce");
let strictlyBlocked=false;
for(let i=0;i<13;i++){
 const ip="192.0.2."+(100+i);
 const c=await send("status_challenge",C,ip);
 assert.equal(c.status,200);
 const response=await send("status_authenticate",C,ip,
  {nonce:c.body.nonce,signature:await sign(carol,c.body.message)});
 if(i===12)strictlyBlocked=response.status===429;
 else assert.equal(response.status,200);
}
check(strictlyBlocked,"strict wallet-wide quota applies only after real signature, across IPs");
quotaError=true;
const unavailable=await send("status_challenge",B,"203.0.113.45");
check(unavailable.status===503,"quota database failure is fail-closed");
quotaError=false;
const noIp=await send("status_challenge",B,null);
check(noIp.status===503,"missing trusted gateway IP fails closed instead of wallet lockout");

// Registration tests exercise the ACTUAL Edge handler, not source-text matches.
// Stub exchange read endpoints so no external API or live DB gets contacted.
const originalFetch=globalThis.fetch;
globalThis.fetch=async (url)=>{
 const u=String(url);
 if(u==="https://api.hyperliquid.xyz/info")
   return new Response(JSON.stringify([["allTime",{vlm:0}]]),{status:200});
 if(u.includes("/api/v1/accountsByL1Address"))
   return new Response(JSON.stringify({sub_accounts:[]}),{status:200});
 throw new Error("Unexpected external call from isolated enrollment test: "+u);
};
try {
 const ch1=await send("challenge",B,"198.51.100.71");
 const ch2=await send("challenge",B,"198.51.100.72");
 check(ch1.status===200&&ch2.status===200&&
   /^[0-9a-f-]{36}$/i.test(ch1.body.nonce)&&ch1.body.nonce!==ch2.body.nonce &&
   rows.hidedex_early_access_enrollment_challenges.filter(x=>x.wallet_address===B).length===2,
   "concurrent enrollment challenges have separate stored UUIDs");
 const firstSignature=await sign(bob,ch1.body.message);
 const wrong=await send("join",B,"198.51.100.73",{
   nonce:ch1.body.nonce,signature:await sign(alice,ch1.body.message),
   x_username:"bobby",gmail:"bobby@gmail.com"
 });
 check(wrong.status===401,"wrong enrollment signer rejected without consuming the challenge");
 const mismatch=await send("join",B,"198.51.100.74",{
   nonce:ch2.body.nonce,signature:firstSignature,x_username:"bobby",gmail:"bobby@gmail.com"
 });
 check(mismatch.status===401,"signed enrollment message cannot authenticate a different request nonce");
 const missing=await send("join",B,"198.51.100.75",{
   signature:firstSignature,x_username:"bobby",gmail:"bobby@gmail.com"
 });
 check(missing.status===401,"enrollment join requires explicit request nonce");
 const matching=await send("join",B,"198.51.100.76",{
   nonce:ch1.body.nonce,signature:firstSignature,x_username:"bobby",gmail:"bobby@gmail.com"
 });
 check(matching.status===201 && matching.body.registration_complete===true,
   "matching signed nonce registers wallet using live Edge handler");
 check(rows.hidedex_early_access_enrollment_challenges.some(x=>x.nonce===ch2.body.nonce) &&
   !rows.hidedex_early_access_enrollment_challenges.some(x=>x.nonce===ch1.body.nonce),
   "consuming one enrollment challenge preserves concurrent challenge");
 const replayJoin=await send("join",B,"198.51.100.77",{
   nonce:ch1.body.nonce,signature:firstSignature,x_username:"bobby",gmail:"bobby@gmail.com"
 });
 check([401,409].includes(replayJoin.status),"enrollment signature cannot create second registration");

 const david=privateKeyToAccount("0x"+"4".repeat(64));
 const D=david.address.toLowerCase();
 const dFirst=await send("challenge",D,"203.0.113.81");
 const dSecond=await send("challenge",D,"203.0.113.82");
 const dJoin=await send("join",D,"203.0.113.83",{
   nonce:dSecond.body.nonce,signature:await sign(david,dSecond.body.message),
   x_username:"david",gmail:"david@gmail.com"
 });
 check(dFirst.status===200&&dSecond.status===200&&dJoin.status===201 &&
   rows.hidedex_early_access_enrollment_challenges.some(x=>x.nonce===dFirst.body.nonce),
   "second overlapping request independently completes enrollment");

 const erin=privateKeyToAccount("0x"+"5".repeat(64));
 const E=erin.address.toLowerCase();
 const exp=await send("challenge",E,"192.0.2.88");
 rows.hidedex_early_access_enrollment_challenges.find(x=>x.nonce===exp.body.nonce).expires_at=
   new Date(Date.now()-60000).toISOString();
 const rejected=await send("join",E,"192.0.2.89",{
   nonce:exp.body.nonce,signature:await sign(erin,exp.body.message),
   x_username:"erin",gmail:"erin@gmail.com"
 });
 check(rejected.status===401,"expired enrollment request rejected");
} finally {globalThis.fetch=originalFetch;}

console.log("Executed",assertions,"real HTTP-handler scenarios with viem sign/recover and isolated DB mock.");
