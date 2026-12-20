import React, { useEffect, useState } from "react";
import { ArrowLeft, Copy, Link2, Users, CheckCircle2, Loader2, Share2, Wallet, Clock3 } from "lucide-react";
import {
  HIDEDEX_INVITE_CODE,
  hidedexReferralCall,
  hidedexReferralOverview,
  hidedexReferralExpire,
  hidedexReferralSession,
  type HideDexReferralOverview,
} from "../../lib/hidedexReferralClient";

type Props={
 walletAddress:string;walletConnected:boolean;onConnectWallet:()=>void;
 onVerifyEarnings:()=>Promise<void>;
 onBack:()=>void;
};
const pendingKey="hidedex_pending_invite_code";
const pendingWalletKey=(w:string)=>"hidedex_referral_pending_wallet_"+w;
const formatUSDC=(value:unknown)=>{
 const n=Number(value);
 return Number.isFinite(n)&&n>=0?n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:4})+" USDC":"—";
};
const dateLabel=(value:string)=>{const d=new Date(value);return Number.isNaN(d.getTime())?"—":d.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});};

/** Read-only invite overview opens directly after wallet connection.
 * No referral-specific wallet signatures are requested, including on Apply.
 * Referrals are only confirmed with a pre-existing authenticated session or
 * the signed Early Access registration flow; otherwise a code stays pending.
 */
export default function HideDexReferralPage({
 walletAddress,walletConnected,onConnectWallet,onVerifyEarnings,onBack
}:Props){
 const wallet=walletAddress.trim().toLowerCase();
 const valid=walletConnected&&/^0x[a-f0-9]{40}$/.test(wallet);
 const [profile,setProfile]=useState<HideDexReferralOverview|null>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [verifyingEarnings,setVerifyingEarnings]=useState(false);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [pendingSaved,setPendingSaved]=useState("");
 const [saveNotice,setSaveNotice]=useState<"pending"|"applied"|null>(null);
 const [input,setInput]=useState(()=>{
  try {
   const param=new URLSearchParams(window.location.search).get("ref")||"";
   const saved=sessionStorage.getItem(pendingKey)||"";
   const code=(param||saved).trim().toUpperCase();
   return HIDEDEX_INVITE_CODE.test(code)?code:"";
  }catch{return "";}
 });

 useEffect(()=>{
  let alive=true;
  setProfile(null);setError("");setMessage("");setSaveNotice(null);setLoading(!!valid);
  try{const code=localStorage.getItem(pendingWalletKey(wallet))||"";
    setPendingSaved(HIDEDEX_INVITE_CODE.test(code)?code:"");}catch{setPendingSaved("");}
  if(valid){
   void hidedexReferralOverview(wallet).then(data=>{
    if(alive)setProfile(data);
   }).catch(err=>{
    if(alive)setError(err instanceof Error?err.message:"Could not load referral.");
   }).finally(()=>{if(alive)setLoading(false);});
  }
  return ()=>{alive=false;};
 },[wallet,valid]);

 const refresh=async()=>{
  hidedexReferralExpire(wallet);
  const result=await hidedexReferralOverview(wallet,true);
  setProfile(result);
  return result;
 };

 const apply=async()=>{
  const code=input.trim().toUpperCase();
  if(!HIDEDEX_INVITE_CODE.test(code)){setError("Enter a valid referral code.");return;}
  if(!valid||busy)return;
  setBusy(true);setError("");setMessage("");
  try{
   // Connecting a wallet is not proof of ownership. Referral pages never
   // request a signature; pending codes are completed on a signed Early Access
   // event or through a verified session that already exists.
   const token=hidedexReferralSession(wallet);
   if(!token){
    try{sessionStorage.setItem(pendingKey,code);localStorage.setItem(pendingWalletKey(wallet),code);}
    catch{setError("Cannot save this code on this device. Please try again with browser storage enabled.");return;}
    setPendingSaved(code);
    setSaveNotice("pending");
    return;
   }
   await hidedexReferralCall({action:"apply",wallet,token,referral_code:code});
   try{sessionStorage.removeItem(pendingKey);localStorage.removeItem(pendingWalletKey(wallet));}catch{}
   setPendingSaved("");
   await refresh();
   setSaveNotice("applied");
  }catch(e){
   setError(e instanceof Error?e.message:"Could not apply referral.");
  }finally{setBusy(false);}
 };


 const earningsLocked=profile?.commission_private===true;
 const earned=(value:unknown)=>earningsLocked?"—":formatUSDC(value);
 const verifyEarnings=async()=>{
  if(!valid||verifyingEarnings)return;
  setVerifyingEarnings(true);setError("");
  try{await onVerifyEarnings();await refresh();}
  catch(err){setError(err instanceof Error?err.message:"Wallet verification unavailable.");}
  finally{setVerifyingEarnings(false);}
 };
 const ownCode=profile?.referral_code??"";
 const shareLink=ownCode?"https://hidedex.com/?ref="+encodeURIComponent(ownCode):"";
 const copy=async(value:string)=>{
  try{await navigator.clipboard.writeText(value);setError("");setMessage("Copied.");}
  catch{setError("Copy unavailable. Long-press to select the code.");}
 };
 const share=async()=>{
  if(!shareLink)return;
  if(typeof navigator.share==="function"){
   try{await navigator.share({title:"HideDex referral",text:"Join HideDex using my referral link.",url:shareLink});return;}
   catch{/* Share unavailable or cancelled. */}
  }
  await copy(shareLink);
 };
 return <section id="hidedex-referrals" className="mx-auto w-full max-w-5xl space-y-4 px-3 py-4 text-brand-text sm:space-y-5 sm:px-6 sm:py-7">
  <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-brand-border bg-brand-surface px-3 py-2 text-xs text-brand-sub"><ArrowLeft size={15}/> Markets</button>
  <header className="flex items-center gap-3">
   <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-brand-primary/20 bg-brand-primary/10 text-brand-primary"><Users size={21}/></span>
   <div><h1 className="text-xl font-bold sm:text-2xl">Referrals</h1><p className="mt-0.5 text-xs text-brand-muted">Invite friends and earn from eligible platform revenue.</p></div>
  </header>
  {!valid?<div className="space-y-3 rounded-2xl border border-brand-border bg-brand-surface p-5">
   <p className="text-sm text-brand-sub">Connect your wallet to view your referral link and commission.</p>
   <button type="button" onClick={onConnectWallet} className="rounded-lg bg-brand-primary px-4 py-2.5 text-xs font-semibold text-brand-bg">Connect Wallet</button>
  </div>:loading?<div role="status" className="flex items-center gap-2 rounded-xl border border-brand-border bg-brand-surface p-5 text-xs text-brand-muted"><Loader2 size={16} className="animate-spin"/> Loading referrals…</div>
  :profile?<>
   <div className="grid gap-3 sm:grid-cols-3">
    <div className="rounded-2xl border border-brand-primary/25 bg-brand-surface p-4 sm:col-span-2 sm:p-5">
     <div className="flex items-center justify-between"><p className="text-xs text-brand-muted">Total commission earned</p><Wallet size={18} className="text-brand-primary"/></div>
     <p className="mt-2 break-all text-2xl font-bold text-brand-primary sm:text-3xl">{earned(profile.total_commission_usdc)}</p>
     <p className="mt-2 text-[11px] text-brand-muted">Credited from verified platform revenue only.</p>
     {earningsLocked&&<button type="button" disabled={verifyingEarnings}
        onClick={()=>void verifyEarnings()}
        className="mt-3 inline-flex items-center gap-2 rounded-lg border border-brand-primary/40 px-3 py-2 text-xs font-semibold text-brand-primary disabled:opacity-60">
        {verifyingEarnings?<Loader2 size={14} className="animate-spin"/>:<Wallet size={14}/>}
        Verify wallet to view earnings
      </button>}
    </div>
    <div className="flex flex-col justify-center rounded-2xl border border-brand-border bg-brand-surface p-4 sm:p-5">
     <p className="text-xs text-brand-muted">Commission rate</p>
     <p className="mt-2 text-3xl font-bold">{profile.commission_rate_percent}%</p>
     <p className="mt-1 text-[11px] text-brand-muted">On eligible revenue from referrals</p>
    </div>
   </div>
   <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
    <div className="rounded-xl border border-brand-border bg-brand-surface p-3 sm:p-4"><p className="text-[11px] text-brand-muted">Referrals</p><p className="mt-2 text-xl font-bold">{profile.total_invited}</p></div>
    <div className="rounded-xl border border-brand-border bg-brand-surface p-3 sm:p-4"><p className="text-[11px] text-brand-muted">Pending commission</p><p className="mt-2 break-all text-sm font-bold sm:text-base">{earned(profile.pending_commission_usdc)}</p></div>
    <div className="rounded-xl border border-brand-border bg-brand-surface p-3 sm:p-4"><p className="text-[11px] text-brand-muted">Paid commission</p><p className="mt-2 break-all text-sm font-bold sm:text-base">{earned(profile.paid_commission_usdc)}</p></div>
    <div className="rounded-xl border border-brand-border bg-brand-surface p-3 sm:p-4"><p className="text-[11px] text-brand-muted">Trading commission</p><p className="mt-2 break-all text-sm font-bold sm:text-base">{earned(profile.trading_commission_usdc)}</p></div>
   </div>
   <div className="space-y-3 rounded-2xl border border-brand-border bg-brand-surface p-4 sm:p-5">
    <h2 className="text-sm font-bold">Your referral link</h2>
    <div className="flex flex-wrap gap-2">
     <div className="min-w-0 flex-1 select-all rounded-lg border border-brand-border bg-brand-bg px-3 py-3 font-mono text-sm font-semibold">{ownCode}</div>
     <button type="button" onClick={()=>void copy(ownCode)} className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-xs font-bold text-brand-bg"><Copy size={14}/> Copy code</button>
    </div>
    <div className="flex flex-wrap gap-2">
     <div className="min-w-0 flex-1 truncate select-all rounded-lg border border-brand-border bg-brand-bg px-3 py-3 font-mono text-xs text-brand-sub">{shareLink}</div>
     <button type="button" onClick={()=>void copy(shareLink)} className="inline-flex items-center gap-2 rounded-lg border border-brand-border px-3 text-xs"><Link2 size={13}/> Copy link</button>
     <button type="button" onClick={()=>void share()} className="inline-flex items-center gap-2 rounded-lg border border-brand-border px-3 text-xs"><Share2 size={13}/> Share</button>
    </div>
   </div>
   <div className="grid gap-3 md:grid-cols-2">
    <div className="space-y-2 rounded-2xl border border-brand-border bg-brand-surface p-4 sm:p-5">
     <h2 className="text-sm font-bold">Commission breakdown</h2>
     <div className="flex items-center justify-between gap-3 border-b border-brand-border/60 py-3 text-xs"><span className="text-brand-sub">Trading activity</span><strong className="font-mono">{earned(profile.trading_commission_usdc)}</strong></div>
     <div className="flex items-center justify-between gap-3 py-3 text-xs"><span className="text-brand-sub">Other eligible revenue</span><strong className="font-mono">{earned(profile.other_commission_usdc)}</strong></div>
     <p className="pt-1 text-[11px] leading-5 text-brand-muted">Commission is based on verified platform revenue, not trading volume or signups.</p>
    </div>
    <div className="space-y-3 rounded-2xl border border-brand-border bg-brand-surface p-4 sm:p-5">
     <h2 className="text-sm font-bold">Apply a referral code</h2>
     {profile.applied_referral_code
      ?<p className="inline-flex items-center gap-2 text-xs text-brand-sub"><CheckCircle2 size={15} className="text-brand-primary"/> Applied: <strong className="font-mono text-brand-text">{profile.applied_referral_code.startsWith("HDX-")?profile.applied_referral_code.slice(4):profile.applied_referral_code}</strong></p>
      :<>
       <p className="text-xs text-brand-muted">{pendingSaved?"Saved locally: "+pendingSaved:"Enter a referral code to link your account."}</p>
       <div className="flex gap-2">
        <input aria-label="Referral code" value={input} onChange={e=>setInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g,"").slice(0,12))} placeholder="Referral code" maxLength={12} className="min-w-0 flex-1 rounded-lg border border-brand-border bg-brand-bg px-3 py-2.5 font-mono text-sm text-brand-text outline-none focus:border-brand-primary"/>
        <button type="button" disabled={busy||!HIDEDEX_INVITE_CODE.test(input.trim().toUpperCase())} onClick={()=>void apply()} className="min-w-16 rounded-lg bg-brand-primary px-3 text-xs font-semibold text-brand-bg disabled:opacity-50">{busy?<Loader2 size={15} className="animate-spin"/>:hidedexReferralSession(wallet)?"Apply":pendingSaved===input.trim().toUpperCase()?"Saved":"Save"}</button>
       </div>
      </>}
    </div>
   </div>
   <div className="grid gap-3 md:grid-cols-2">
    <div className="rounded-2xl border border-brand-border bg-brand-surface p-4 sm:p-5">
     <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">Your referrals</h2><span className="text-xs text-brand-muted">{profile.total_invited} total</span></div>
     {profile.invitees.length===0?<p className="py-4 text-xs text-brand-muted">No registered referrals yet.</p>:<div className="divide-y divide-brand-border/60">{profile.invitees.map((item,i)=><div key={i} className="flex items-center justify-between gap-3 py-3 text-xs"><span className="font-mono text-brand-sub">{item.wallet_masked}</span><span className="text-brand-muted">{dateLabel(item.joined_at)}</span></div>)}</div>}
     {profile.total_invited>profile.shown_invites&&<p className="mt-2 text-[11px] text-brand-muted">Showing latest {profile.shown_invites} referrals.</p>}
    </div>
    <div className="rounded-2xl border border-brand-border bg-brand-surface p-4 sm:p-5">
     <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">Commission history</h2><Clock3 size={16} className="text-brand-muted"/></div>
     {earningsLocked?<p className="py-4 text-xs text-brand-muted">Verify your wallet to view private commission history.</p>:profile.commission_history.length===0?<p className="py-4 text-xs text-brand-muted">No verified commission activity yet.</p>:<div className="divide-y divide-brand-border/60">{profile.commission_history.map((item,i)=><div key={i} className="flex items-center justify-between gap-2 py-3 text-xs"><div><p className="font-medium">{item.revenue_type==="trade_fee"?"Trading commission":"Eligible revenue"}</p><p className="mt-1 text-[10px] text-brand-muted">{item.wallet_masked} · {dateLabel(item.occurred_at)} · {item.settlement_status==="paid"?"Paid":"Pending"}</p></div><span className="shrink-0 font-mono font-semibold text-brand-primary">+{formatUSDC(item.commission_usdc)}</span></div>)}</div>}
    </div>
   </div>
  </>:<div className="space-y-2 rounded-xl border border-brand-border bg-brand-surface p-5">
   <p className="text-xs text-brand-muted">Referral details are temporarily unavailable.</p>
   <button type="button" onClick={()=>{setLoading(true);void refresh().catch(e=>setError(e instanceof Error?e.message:"Could not refresh.")).finally(()=>setLoading(false));}} className="text-xs text-brand-primary">Try again</button>
  </div>}
  {(error||message)&&<p role="status" aria-live="polite" className="rounded-lg border border-brand-border bg-brand-surface px-3 py-2 text-xs text-brand-sub">{error||message}</p>}
  {saveNotice&&<div className="fixed inset-0 z-[175] flex items-center justify-center px-5">
   <button type="button" aria-label="Dismiss referral notice" onClick={()=>setSaveNotice(null)} className="absolute inset-0 bg-black/75 backdrop-blur-sm"/>
   <div role="dialog" aria-modal="true" aria-labelledby="hidedex-referral-save-notice" className="relative w-full max-w-xs rounded-2xl border border-brand-border bg-brand-surface p-5 text-brand-text shadow-2xl">
    <h2 id="hidedex-referral-save-notice" className="text-base font-bold">{saveNotice==="pending"?"Referral saved":"Referral applied"}</h2>
    <p className="mt-2 text-xs leading-5 text-brand-sub">{saveNotice==="pending"?"Referral saved locally. It becomes active only after verified enrollment.":"Your referral is now linked to this wallet."}</p>
    <button type="button" onClick={()=>setSaveNotice(null)} className="mt-4 w-full rounded-lg bg-brand-primary py-2.5 text-xs font-bold text-brand-bg">OK</button>
   </div>
  </div>}
 </section>;
}
