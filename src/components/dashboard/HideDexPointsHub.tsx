import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Trophy, Wallet, CheckCircle2 } from "lucide-react";

type Rewards = {
 access_status?:string;
 registration_complete?:boolean;
 points?:number|string|null;
 points_status?:string|null;
 referral_claimed_points?:number|string|null;
 total_airdrop_points?:number|string|null;
 volume_total_usd?:number|string|null;
};
type Props={walletAddress:string;apiUrl:string;onBack:()=>void;onConnectWallet:()=>void;onSignStatusMessage:(message:string)=>Promise<string>;};
const amount=(x:unknown)=>{
 const v=Number(x);
 return x===null||x===undefined||!Number.isFinite(v)||v<0?0:v;
};

/** Public rewards overview with one status request and no approval lookup.
 *  Unregistered wallets show zero and may still navigate around the app.
 */
export default function HideDexPointsHub({walletAddress,apiUrl,onBack,onConnectWallet,onSignStatusMessage}:Props){
 const wallet=walletAddress.trim().toLowerCase();
 const connected=/^0x[0-9a-f]{40}$/.test(wallet);
 const [data,setData]=useState<Rewards|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const [session,setSession]=useState<string|null>(null);
 const [signing,setSigning]=useState(false);
 const storageKey="hidedex_points_status_v1_"+wallet;
 useEffect(()=>{
  let token:string|null=null;
  try{
   const obj=JSON.parse(sessionStorage.getItem(storageKey)||"null");
   if(typeof obj?.token==="string" && /^[0-9a-f]{64}$/.test(obj.token) &&
      Number(obj.expiresAt)>Date.now()+10000) token=obj.token;
  }catch{}
  setSession(token);setData(null);setError("");
 },[storageKey]);
 const call=useCallback(async(payload:Record<string,unknown>,signal?:AbortSignal)=>{
  const response=await fetch(apiUrl,{
   method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",
   body:JSON.stringify({wallet,...payload}),signal
  });
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(typeof body.error==="string"?body.error:"Private status unavailable.");
  return body;
 },[apiUrl,wallet]);
 useEffect(()=>{
  if(!connected||!session){setData(null);return;}
  const controller=new AbortController();
  setLoading(true);setError("");
  void call({action:"status",token:session},controller.signal)
   .then((body:Rewards)=>{if(!controller.signal.aborted)setData(body);})
   .catch(e=>{if(!controller.signal.aborted){
     setError(e instanceof Error?e.message:"Status unavailable.");
     if(String(e).toLowerCase().includes("session")){
       setSession(null);try{sessionStorage.removeItem(storageKey);}catch{}
     }
   }})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return ()=>controller.abort();
 },[call,connected,session,storageKey]);
 const verify=async()=>{
  if(!connected||signing)return;
  setSigning(true);setError("");
  try{
   const challenge=await call({action:"status_challenge"});
   if(typeof challenge?.nonce!=="string"||!/^[0-9a-f-]{36}$/i.test(challenge.nonce)||typeof challenge?.message!=="string" ||
      (!challenge.message.startsWith("HideDex Points Status\nSite: https://hidedex.com\nWallet: "+wallet+"\nRequest ID: ")||!challenge.message.includes("\nRequest ID: "+challenge.nonce+"\n")))
     throw Error("Unexpected signing message. Refusing to sign.");
   const signature=await onSignStatusMessage(challenge.message);
   if(typeof signature!=="string"||!/^0x[a-fA-F0-9]{130}$/.test(signature))
     throw Error("Valid signature required.");
   const auth=await call({action:"status_authenticate",nonce:challenge.nonce,signature});
   if(auth.wallet!==wallet||typeof auth.token!=="string"||
      !/^[0-9a-f]{64}$/.test(auth.token)||
      !Number.isFinite(Number(auth.expires_in_seconds))||Number(auth.expires_in_seconds)<=0)
     throw Error("Invalid wallet status session.");
   try{sessionStorage.setItem(storageKey,JSON.stringify({
     token:auth.token,expiresAt:Date.now()+Math.min(900,Number(auth.expires_in_seconds))*1000
   }));}catch{}
   setSession(auth.token);
  }catch(e){setError(e instanceof Error?e.message:"Verification unavailable.");}
  finally{setSigning(false);}
 };
 const trading=amount(data?.points);
 const social=amount(data?.referral_claimed_points);
 const total=Math.round((trading+social)*100)/100;
 const registered=!!data?.registration_complete;
 const verified=data?.points_status==="verified";
 const f=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:2,minimumFractionDigits:1});
 return <section id="hidedex-airdrop-points" className="w-full max-w-3xl mx-auto px-2 sm:px-5 py-3 sm:py-6 space-y-3 text-brand-text">
   <button type="button" onClick={onBack} className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-surface px-3 py-2 text-xs text-brand-sub"><ArrowLeft size={15}/> Markets</button>
   <div className="flex items-center gap-2">
    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-border bg-brand-surface text-brand-primary"><Trophy size={18}/></div>
    <div><h1 className="text-lg sm:text-xl font-bold">Airdrop Points</h1>
     <p className="text-[11px] text-brand-muted">Trading + Social Referral</p></div>
   </div>
   {!connected?<div className="rounded-xl border border-brand-border bg-brand-surface p-4 space-y-3">
     <p className="text-xs text-brand-muted">Connect a wallet to view your previously recorded rewards.</p>
     <button type="button" onClick={onConnectWallet} className="inline-flex items-center gap-2 rounded-lg bg-brand-primary text-black font-semibold px-4 py-2.5 text-xs"><Wallet size={14}/> Connect Wallet</button>
    </div>:!session?<div className="rounded-xl border border-brand-border bg-brand-surface p-4 space-y-3">
      <p className="text-xs text-brand-muted">Sign a free read-only wallet message to view your private recorded points. This does not approve token transfers or trading.</p>
      <button type="button" disabled={signing} onClick={()=>void verify()}
       className="inline-flex items-center gap-2 rounded-lg bg-brand-primary text-black font-semibold px-4 py-2.5 text-xs disabled:opacity-50">
       <Wallet size={14}/>{signing?"Verifying wallet…":"Verify wallet & view points"}
      </button>
     </div>:<>
     <div className="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5">
      <p className="text-[10px] uppercase tracking-wide font-semibold text-brand-muted">Total Airdrop Points</p>
      <div className="flex items-center justify-between gap-2 mt-1">
       <div className="text-3xl sm:text-4xl font-mono font-bold tabular-nums">{loading?"…":f(total)}</div>
       {registered?<span className="inline-flex items-center gap-1 text-[10px] text-brand-primary"><CheckCircle2 size={13}/> Recorded</span>:
          <span className="text-[10px] text-brand-muted">No reward record</span>}
      </div>
      <p className="text-[10px] text-brand-muted mt-2 font-mono">{wallet.slice(0,6)}…{wallet.slice(-4)}</p>
     </div>
     <div className="grid grid-cols-2 gap-2">
      <div className="rounded-xl border border-brand-border bg-brand-surface p-4">
       <p className="text-[11px] font-semibold text-brand-muted">Trading Points</p>
       <div className="mt-2 text-2xl font-mono font-bold">{loading?"…":f(trading)}</div>
       <p className="mt-2 text-[10px] text-brand-muted">{registered?(verified?"Verified history":"Verification pending"):"No recorded points"}</p>
      </div>
      <div className="rounded-xl border border-brand-border bg-brand-surface p-4">
       <p className="text-[11px] font-semibold text-brand-muted">Social Referral Points</p>
       <div className="mt-2 text-2xl font-mono font-bold text-brand-primary">{loading?"…":f(social)}</div>
       <p className="mt-2 text-[10px] text-brand-muted">Claimed referral rewards</p>
      </div>
     </div>
     {!registered && !loading && !error && <p className="text-[11px] text-brand-muted">New trading access requires no rewards enrollment. Previously earned points remain visible when available.</p>}
     {!!data?.volume_total_usd && registered && <p className="text-[11px] text-brand-muted">Recorded trading volume: ${amount(data.volume_total_usd).toLocaleString(undefined,{maximumFractionDigits:2})}</p>}
    </>}
   {error&&<p role="status" className="rounded-lg border border-brand-border bg-brand-surface p-3 text-xs text-brand-muted">{error}</p>}
   <p className="text-[10px] text-brand-muted">Programme points are not transferable tokens or guaranteed token allocations.</p>
 </section>;
}
