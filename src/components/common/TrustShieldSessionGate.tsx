import React, { useState } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { hasPrivacyPassword, verifyPrivacyPassword } from "../../lib/privacyPassword";
import { useTrustShield } from "../../lib/TrustShieldManager";

/** Prevent any venue account panel from rendering until this page visit verifies
 * the locally saved display password. No wallet key, signature or API required. */
export default function TrustShieldSessionGate(){
  const {mode,unlockPrivacySession}=useTrustShield();
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const unlock=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(busy)return;
    setError("");setBusy(true);
    try{
      if(!hasPrivacyPassword()){
        setError("Privacy password is unavailable on this device. Open Trust Shield settings to configure one.");
        return;
      }
      const valid=await verifyPrivacyPassword(password);
      if(!valid){setError("Incorrect password. Account details remain hidden.");return;}
      setPassword("");
      unlockPrivacySession();
    }catch{setError("Password verification unavailable. Account details remain hidden.");}
    finally{setBusy(false);}
  };
  return <div className="min-h-[calc(100dvh-150px)] flex items-center justify-center px-4 py-12 text-brand-text" id="trust-shield-session-gate">
    <section className="w-full max-w-md rounded-2xl border border-brand-border bg-brand-surface p-6 sm:p-8 shadow-xl">
      <div className="w-11 h-11 rounded-xl border border-accent/30 bg-accent/10 text-accent flex items-center justify-center mb-4"><LockKeyhole size={22}/></div>
      <h1 className="font-black text-lg">{mode==="ANONYMOUS"?"Anonymous":"Private"} Mode locked</h1>
      <p className="text-sm text-brand-sub leading-relaxed mt-2">Your balances, positions, orders and account details stay hidden until you verify the privacy password on this page visit. Reopening or refreshing the website locks them again.</p>
      <form onSubmit={e=>{void unlock(e);}} className="mt-6 space-y-3">
        <label htmlFor="hidedex-visit-password" className="block text-xs font-bold text-brand-sub">Local privacy password</label>
        <input id="hidedex-visit-password" type="password" autoComplete="off" autoCapitalize="none" value={password} onChange={e=>{setPassword(e.target.value);setError("");}}
          placeholder="Enter privacy password" className="w-full rounded-lg border border-brand-border bg-brand-bg text-brand-text px-3 py-3 text-sm focus:outline-none focus:border-accent" required/>
        {error&&<p role="alert" className="text-xs text-rose-400">{error}</p>}
        <button disabled={busy||!password} type="submit" className="w-full bg-accent text-brand-bg rounded-lg px-4 py-3 text-sm font-black disabled:opacity-40 hover:opacity-90">{busy?"Verifying locally…":"Unlock this page visit"}</button>
      </form>
      <p className="mt-5 text-xs text-brand-muted flex items-start gap-2"><ShieldCheck size={15} className="shrink-0"/>Display privacy only; public blockchain activity cannot be concealed by a website password.</p>
    </section>
  </div>;
}
