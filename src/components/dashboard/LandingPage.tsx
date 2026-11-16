/**
 * Official public landing and informational pages. No enrollment or waitlist
 * is involved in opening the Spot/Perpetual trading workspace.
 */
import React, {useState} from "react";
import {ActiveTab} from "../../types";
import PublicInfoPage, {type PublicInfoSection} from "./PublicInfoPage";
import HideDexLandingPage from "./HideDexLandingPage";

interface LandingPageProps {
  setActiveTab:(tab:ActiveTab)=>void;
  walletAddress:string;
  onVerifyLaunchApp:(wallet:string)=>Promise<void>;
}
const INFO_ROUTES=new Set([
  "exchange-info","exchange-api","market-info","fees","docs","whitepaper",
  "resources","terms","risk","privacy","about","contact","faq","markets"
]);
export default function LandingPage({setActiveTab,walletAddress,onVerifyLaunchApp}:LandingPageProps){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const path=typeof window==="undefined"?"":window.location.pathname.replace(/^\/+|\/+$/g,"");
  if(INFO_ROUTES.has(path))return <PublicInfoPage section={path as PublicInfoSection}/>;

  const launch=async()=>{
    if(busy)return;
    setBusy(true);setError("");
    try{await onVerifyLaunchApp(walletAddress);}
    catch(e){setError(e instanceof Error?e.message:"Unable to open trading. Please retry.");}
    finally{setBusy(false);}
  };
  return <>
    <HideDexLandingPage onLaunchApp={()=>{void launch();}}
      onOpenPoints={()=>setActiveTab(ActiveTab.Points)}/>
    {error&&<p role="alert" className="mx-auto max-w-lg rounded-lg border border-rose-500/40 px-4 py-3 text-sm text-rose-400">{error}</p>}
  </>;
}
