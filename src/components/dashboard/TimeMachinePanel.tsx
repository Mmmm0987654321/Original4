import React, { useEffect, useRef, useState } from "react";
import { Activity, BarChart3, AlertTriangle, Clock3, ShieldCheck, RefreshCw, Search, X, HelpCircle, Download, Check } from "lucide-react";
import { getOfficialTokenLogoCandidates, REAL_TOKEN_LOGO_URLS } from "../../lib/tokenLogoData";
import { TimeMachineHistoryPriceCells } from "./TimeMachineHistoryPriceCells";
import { COINBASE_MAX_HISTORY_DAYS, loadCoinbaseHistoricalCandles, loadCoinbaseTimeMachineAssets } from "../../lib/timeMachineCoinbase";
import {
  analyzeTimeMachine, type HistoricalCandle,
  type TimeMachineInputs, type TimeMachineSummary, type TimeMachineMarket,
  type TimeMachineSide, type TimeMachineInterval, type TimeMachineHorizon, type TimeMachineAsset,
  TIME_MACHINE_HORIZONS, TIME_MACHINE_INTERVAL_MS,
} from "../../lib/timeMachine";

const field="w-full min-w-0 rounded-xl border border-brand-border bg-brand-bg px-3 py-3 text-[13px] sm:text-sm text-brand-text outline-none focus:border-accent/60";
const label="block mb-1.5 text-[11px] font-semibold text-brand-sub";
const usd=(v:number|null)=>v===null?"Not available":(v>=0?"+":"−")+"$"+Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(v:number)=>"$"+v.toLocaleString("en-US",{maximumFractionDigits:v<1?6:2});


const utc=(ms:number)=>new Date(ms).toLocaleString("en-GB",{timeZone:"UTC",year:"numeric",month:"short",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false})+" UTC";

type TimeMachineLanguage = "en"|"hi"|"hinglish";
const TM_LABELS = {
  en:{
    subtitle:"Check historical TP/SL outcomes. Read-only, no orders.",
    help:"Help", market:"Market", direction:"Side", coin:"Coin", choose:"Choose coin",
    timeframe:"Timeframe", range:"History", horizon:"Hold time", notional:"Position size (USD)",
    leverage:"Leverage", margin:"Estimated margin", entry:"Entry price", stop:"Stop loss", target:"Take profit",
    advanced:"Advanced settings", fee:"Fee / side (bps)", slip:"Slippage / side (bps)", funding:"Funding % / 8h",
    analyze:"Analyze history", analyzing:"Analyzing candles…", results:"Backtest results",
    empty:"Choose a coin and tap Analyze to see historical results.",
    targetHit:"TP first", stopHit:"SL first", neither:"No hit", both:"Both in bar",
    windows:"Historical windows", avg:"Avg. P&L", marginRoi:"Avg. return on margin",
    historyHeading:"Detailed hit history", historyCount:"entries", csv:"Download all results (CSV)",
    eventTime:"First-touch candle end (UTC)", entryTime:"Entry (UTC)", outcome:"Result",
    entryValue:"Entry", exitValue:"Exit", duration:"Hours", pnl:"Net P&L",
    all:"All", prev:"Prev", next:"Next", loading:"Loading coins…",
    search:"Search coin or market", missing:"No matching market",
    source:"Coinbase USD spot pairs", disclaimer:"Historical estimates only · No trades executed",
    assumptions:"Margin is position size ÷ leverage. Leverage changes estimated margin and return on margin, not TP/SL hit counts. Liquidation is not simulated.",
    method:"Candle high/low cannot tell which price was touched first inside one bar. Overlapping tests are not independent trades.",
    insufficient:"The selected market is temporarily unavailable. Please retry."
  },
  hi:{
    subtitle:"पुराने कैंडल डेटा में TP/SL देखें। कोई ऑर्डर नहीं लगाया जाएगा।",
    help:"जानकारी",market:"मार्केट",direction:"दिशा",coin:"कॉइन",choose:"कॉइन चुनें",
    timeframe:"टाइमफ्रेम",range:"इतिहास",horizon:"ट्रेड अवधि",notional:"पोजीशन साइज (USD)",
    leverage:"लीवरेज",margin:"अनुमानित मार्जिन",entry:"एंट्री कीमत",stop:"स्टॉप लॉस",target:"टेक प्रॉफिट",
    advanced:"एडवांस सेटिंग्स",fee:"फीस / साइड (bps)",slip:"स्लिपेज / साइड (bps)",funding:"फंडिंग % / 8 घंटे",
    analyze:"हिस्ट्री एनालाइज करें",analyzing:"कैंडल जांच जारी…",results:"बैकटेस्ट रिजल्ट",
    empty:"कॉइन चुनें और Analyze दबाएं।",targetHit:"पहले TP",stopHit:"पहले SL",
    neither:"कोई हिट नहीं",both:"एक कैंडल में दोनों",windows:"हिस्ट्री के सैंपल",
    avg:"औसत P&L",marginRoi:"मार्जिन पर औसत रिटर्न",historyHeading:"पूरी हिस्ट्री",
    historyCount:"एंट्री",csv:"सारे रिजल्ट CSV डाउनलोड करें",eventTime:"पहला हिट कैंडल अंत (UTC)",
    entryTime:"एंट्री समय (UTC)",outcome:"रिजल्ट",entryValue:"एंट्री",exitValue:"एग्जिट",
    duration:"घंटे",pnl:"नेट P&L",all:"सभी",prev:"पिछला",next:"अगला",
    loading:"कॉइन लोड हो रहे हैं…",search:"कॉइन खोजें",missing:"कोई कॉइन नहीं मिला",
    source:"Coinbase USD स्पॉट जोड़े",disclaimer:"सिर्फ ऐतिहासिक अनुमान · कोई ट्रेड नहीं",
    assumptions:"मार्जिन = पोजीशन साइज ÷ लीवरेज। लीवरेज मार्जिन रिटर्न बदलता है, TP/SL हिट काउंट नहीं। लिक्विडेशन शामिल नहीं है।",
    method:"एक ही कैंडल में पहले TP या SL किसने छुआ, यह पता नहीं चलता। अलग-अलग बैकटेस्ट ट्रेड स्वतंत्र नहीं हैं।",
    insufficient:"मार्केट उपलब्ध नहीं है। दोबारा कोशिश करें।"
  },
  hinglish:{
    subtitle:"Historical candles par TP/SL check karo. Koi real trade nahi.",
    help:"Help",market:"Market",direction:"Side",coin:"Coin",choose:"Coin chuno",
    timeframe:"Timeframe",range:"History",horizon:"Trade time",notional:"Position size (USD)",
    leverage:"Leverage",margin:"Estimated margin",entry:"Entry price",stop:"Stop loss",target:"Take profit",
    advanced:"Advanced settings",fee:"Fee / side (bps)",slip:"Slippage / side (bps)",funding:"Funding % / 8h",
    analyze:"History analyze karo",analyzing:"Candles check ho rahe…",results:"Backtest result",
    empty:"Coin choose karke Analyze dabao.",targetHit:"TP pehle",stopHit:"SL pehle",
    neither:"Koi hit nahi",both:"Dono ek candle me",windows:"Historical samples",
    avg:"Average P&L",marginRoi:"Margin par avg return",historyHeading:"Detailed history",
    historyCount:"entries",csv:"Saare results CSV me download",eventTime:"First hit candle end (UTC)",
    entryTime:"Entry time (UTC)",outcome:"Result",entryValue:"Entry",exitValue:"Exit",
    duration:"Hours",pnl:"Net P&L",all:"All",prev:"Pichhla",next:"Agla",
    loading:"Coins load ho rahe…",search:"Coin search karo",missing:"Coin nahi mila",
    source:"Coinbase USD spot pairs",disclaimer:"Sirf historical estimate · Koi trade nahi",
    assumptions:"Margin = position size ÷ leverage. Leverage sirf margin aur margin return change karta hai, TP/SL hit counts nahi. Liquidation simulate nahi hoti.",
    method:"Same candle me TP/SL ka exact order unknown hai. Overlapping backtests independent trades nahi hain.",
    insufficient:"Market abhi unavailable hai. Retry karo."
  }
} as const;

const outcomeInfo={
  target:{label:"TP hit first",desc:"Take-profit reached before stop-loss",color:"text-emerald-400"},
  stop:{label:"SL hit first",desc:"Stop-loss reached before take-profit",color:"text-rose-400"},
  neither:{label:"Neither hit",desc:"Neither level reached before the horizon ended",color:"text-sky-400"},
  ambiguous:{label:"Both touched",desc:"TP and SL in the same candle; order unknown",color:"text-amber-400"},
} as const;
// Symbols with an independently documented crypto-logo CDN fallback.
// Never treat HIP-3 sub-DEX tickers as the same asset merely by their symbol.
const VERIFIED_CRYPTO_LOGO_FALLBACKS = new Set([
  "BTC","ETH","USDT","XRP","BNB","SOL","USDC","DOGE","TRX","ADA","HYPE",
  "LINK","XLM","BCH","XMR","ZEC","NEAR","AVAX","DOT","TON","SUI","OP",
  "INJ","TIA","SEI","JUP","ONDO","ENA","PENDLE","KAS","HBAR","ICP",
  "FIL","AAVE","ARB","ALGO","SKY","SHIB","POL","MATIC","UNI","APT","ATOM",
]);
// Reuse the existing verified token artwork used by HideDex's market UI.
// Source-specific exchange identifiers (e.g. BTC-USD) must NOT be sent to an
// unrelated logo API as if they were native token symbols.
const TRUSTED_SHARED_LOGOS=new Set([
  "BTC","ETH","SOL","XRP","BNB","ADA","LTC","LINK","TRX","BCH",
  "AAVE","ARB","AVAX","APT","ENA","HBAR","HYPE","JTO","JUP",
  "NEAR","ONDO","PUMP","PYTH","SUI","TAO","TON","UNI","USDC",
  "USDT","WLD","XLM","XMR","ZEC","ZRO","VIRTUAL","MON","XPL",
]);
const LOCAL_LOGO_SYMBOLS=new Set(["BTC","ETH","SOL","XRP","BNB","DOGE","ADA","LINK","LTC","TRX"]);
function CoinLogo({asset,priority=false}:{asset:TimeMachineAsset;priority?:boolean}){
  const urls=React.useMemo(()=>{
    const verified=TRUSTED_SHARED_LOGOS.has(asset.symbol);
    const official=verified?getOfficialTokenLogoCandidates(asset.symbol).filter(url=>
      url.startsWith("https://app.hyperliquid.xyz/coins/")):[];
    const local=LOCAL_LOGO_SYMBOLS.has(asset.symbol)
      ? ["/tm-logos/"+asset.symbol.toLowerCase()+".svg"]:[];
    // Always try our bundled asset FIRST. Previously remote icons were first,
    // leaving BTC as text initials on networks where that domain is blocked.
    return Array.from(new Set([
      ...local,
      ...(verified&&REAL_TOKEN_LOGO_URLS[asset.symbol]?[REAL_TOKEN_LOGO_URLS[asset.symbol]]:[]),
      ...official,
    ])).slice(0,7);
  },[asset.symbol]);
  const [index,setIndex]=useState(0),[ready,setReady]=useState(false);
  useEffect(()=>{setIndex(0);setReady(false);},[asset.id]);
  return <span className="relative w-9 h-9 shrink-0 rounded-full bg-brand-bg border border-brand-border inline-flex items-center justify-center overflow-hidden text-[10px] font-bold text-brand-sub">
    <span aria-hidden="true">{asset.symbol.slice(0,3)}</span>
    {index<urls.length&&<img key={urls[index]} src={urls[index]} alt="" loading={priority?"eager":"lazy"} decoding="async"
      className={"absolute inset-0 w-full h-full object-contain "+(ready?"opacity-100":"opacity-0")}
      onLoad={()=>setReady(true)} onError={()=>{setReady(false);setIndex(i=>i+1)}}/>}
  </span>;
}

type PickerKey = "market"|"side"|"interval"|"history"|"horizon"|"leverage"|"language";
const COINBASE_HISTORY_OPTIONS = [30,90,180,270,365] as const;
const displayHistory=(days:number)=>({30:"1 month",90:"3 months",180:"6 months",270:"9 months",365:"12 months"} as Record<number,string>)[days]||days+" days";
type PickerChoice={value:string;label:string};
export default function TimeMachinePanel(){
  const [uiLang,setUiLang]=useState<TimeMachineLanguage>(()=>{
    try{
      const saved=typeof window!=="undefined"?localStorage.getItem("hidedex_tm_language"):null;
      return saved==="hi"||saved==="hinglish"?saved:"en";
    }catch{return "en";}
  });
  const t=TM_LABELS[uiLang];
  const [leverage,setLeverage]=useState(5);
  const resultRef=useRef<HTMLDivElement|null>(null);
  const [market,setMarket]=useState<TimeMachineMarket>("perp");
  const [activePicker,setActivePicker]=useState<PickerKey|null>(null);
  const [visibleCoinCount,setVisibleCoinCount]=useState(65);
  const [side,setSide]=useState<TimeMachineSide>("long");
  const [assets,setAssets]=useState<TimeMachineAsset[]>([]);
  const [assetsBusy,setAssetsBusy]=useState(true);
  const [assetsError,setAssetsError]=useState("");
  const [selectedId,setSelectedId]=useState("perp:BTC");
  const [coinPopup,setCoinPopup]=useState(false);
  const [helpPopup,setHelpPopup]=useState(false);
  const [coinSearch,setCoinSearch]=useState("");
  const [eventFilter,setEventFilter]=useState<"all"|"target"|"stop"|"neither"|"ambiguous">("all");
  const [eventPage,setEventPage]=useState(1);
  const [interval,setIntervalValue]=useState<TimeMachineInterval>("1h");
  const [horizon,setHorizon]=useState<TimeMachineHorizon>(4);
  const [lookbackDays,setLookbackDays]=useState(90);
  const [entry,setEntry]=useState("");
  const [stop,setStop]=useState("");
  const [target,setTarget]=useState("");
  // The user's typed Entry/TP/SL are EXACT historical USD prices, never
  // silently reinterpreted as percentage targets at each candle close.
  const priceMode="fixed" as const;
  const [notional,setNotional]=useState("1000");
  const [feeBps,setFeeBps]=useState("5");
  const [slippageBps,setSlippageBps]=useState("1");
  const [fundingPct,setFundingPct]=useState("0");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [summary,setSummary]=useState<TimeMachineSummary|null>(null);
  const [realPrice,setRealPrice]=useState<number|null>(null);
  const [resolved,setResolved]=useState("");
  const [coverageNotice,setCoverageNotice]=useState("");
  const asset=assets.find(a=>a.id===selectedId&&a.market===market)||null;
  const maxLeverage=market==="perp"?Math.max(1,Math.min(100,asset?.maxLeverage||20)):1;
  const leverageOptions=Array.from(new Set([1,2,3,5,10,20,25,50,100,maxLeverage])).filter(x=>x<=maxLeverage).sort((a,b)=>a-b);
  const margin=Number(notional)/(market==="perp"?leverage:1);
  const marginRoi=summary?.meanPnlUsd!=null&&Number.isFinite(margin)&&margin>0
    ? summary.meanPnlUsd/margin*100:null;
  useEffect(()=>{
    if(market==="perp"&&leverage>maxLeverage)setLeverage(maxLeverage);
  },[market,maxLeverage,leverage]);
  useEffect(()=>{
    if(summary)resultRef.current?.scrollIntoView({behavior:"smooth",block:"start"});
  },[summary]);
  const maxHistoryDays=COINBASE_MAX_HISTORY_DAYS[interval];
  const options=COINBASE_HISTORY_OPTIONS.filter(d=>d<=maxHistoryDays&&
    d*86_400_000/TIME_MACHINE_INTERVAL_MS[interval]>=100+Math.ceil(horizon*3_600_000/TIME_MACHINE_INTERVAL_MS[interval]));
  const filteredAssets=assets.filter(a=>a.market===market&&(
    !coinSearch||[a.symbol,a.name,a.venue,a.sourceCoin].some(t=>t.toLowerCase().includes(coinSearch.trim().toLowerCase()))
  ));
  const visibleAssets=filteredAssets.slice(0,visibleCoinCount);
  const filteredEvents=(summary?.history||[]).filter(e=>eventFilter==="all"||e.outcome===eventFilter).slice().reverse();
  const eventPages=Math.max(1,Math.ceil(filteredEvents.length/20));
  const eventRows=filteredEvents.slice((eventPage-1)*20,eventPage*20);
  const loadAssets=()=>{
    const ctrl=new AbortController();setAssetsBusy(true);setAssetsError("");
    void loadCoinbaseTimeMachineAssets(ctrl.signal).then(rows=>{
      if(ctrl.signal.aborted)return;
      setAssets(rows);setSelectedId(old=>rows.some(a=>a.id===old)?old:(rows.find(a=>a.symbol==="BTC"&&a.market==="perp")||rows[0]).id);
    }).catch(e=>{if(!ctrl.signal.aborted)setAssetsError(e instanceof Error?e.message:"Coin list unavailable");})
      .finally(()=>{if(!ctrl.signal.aborted)setAssetsBusy(false);});
    return()=>ctrl.abort();
  };
  const abortRef=useRef<AbortController|null>(null);
  useEffect(()=>()=>{abortRef.current?.abort();},[]);
  useEffect(()=>loadAssets(),[]);
  useEffect(()=>{
    if(!coinPopup&&!helpPopup&&!activePicker)return;
    const old=document.body.style.overflow;document.body.style.overflow="hidden";
    const handle=(e:KeyboardEvent)=>{if(e.key==="Escape"){setCoinPopup(false);setHelpPopup(false);setActivePicker(null);}};
    document.addEventListener("keydown",handle);
    return()=>{document.body.style.overflow=old;document.removeEventListener("keydown",handle);};
  },[coinPopup,helpPopup,activePicker]);
  useEffect(()=>{if(market==="spot")setSide("long");setSummary(null);},[market]);
  const resetOutput=()=>{abortRef.current?.abort();setBusy(false);setSummary(null);setError("");setCoverageNotice("");setEventPage(1);};
  const setMarketMode=(next:TimeMachineMarket)=>{
    setMarket(next);setSide("long");setSelectedId(assets.find(a=>a.market===next&&a.symbol==="BTC")?.id||
      assets.find(a=>a.market===next)?.id||"");
    setEntry("");setStop("");setTarget("");setCoinSearch("");resetOutput();
  };
  const changeInterval=(next:TimeMachineInterval)=>{
    setIntervalValue(next);
    const h=(horizon*3_600_000<TIME_MACHINE_INTERVAL_MS[next]?24:horizon) as TimeMachineHorizon;
    setHorizon(h);
    const maxDays=COINBASE_MAX_HISTORY_DAYS[next];
    const valid=COINBASE_HISTORY_OPTIONS.filter(d=>d<=maxDays&&
      d*86_400_000/TIME_MACHINE_INTERVAL_MS[next]>=100+Math.ceil(h*3_600_000/TIME_MACHINE_INTERVAL_MS[next]));
    if(!valid.some(d=>d===lookbackDays))setLookbackDays(valid.find(d=>d>=lookbackDays)||valid[0]||14);
    resetOutput();
  };
  const exportHistory=()=>{
    if(!summary||!asset)return;
    const enc=(v:unknown)=>'"'+String(v??"").replace(/"/g,'""')+'"';
    const header=["Price symbol","Candle source","Selected research market","Candle","Horizon hours","Entry UTC","Hit or expiry UTC","Outcome","Historical entry","Historical exit","Duration hours","Net assumed PnL USD"];
    const rows=summary.history.map(e=>[resolved||asset.sourceCoin,
      "Coinbase USD spot",market,interval,horizon,
      new Date(e.enteredAt).toISOString(),new Date(e.resolvedAt).toISOString(),e.outcome,
      e.entryPrice,e.exitPrice??"",e.elapsedHours,e.pnlUsd??""]);
    const blob=new Blob([[header,...rows].map(row=>row.map(enc).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");link.href=url;link.download="HideDex-TimeMachine-"+asset.symbol+".csv";
    document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
  };

  const handleAnalyze=async()=>{
    if(busy||!asset)return;
    if(!entry.trim()||!target.trim()||![Number(entry),Number(target)].every(x=>Number.isFinite(x)&&x>0)){
      setError("Enter a valid Entry Price and Take Profit before running analysis.");return;
    }
    if(market==="perp"&&(!Number.isFinite(leverage)||leverage<1||leverage>maxLeverage)){
      setError("Leverage exceeds the selected market limit.");return;
    }
    setError("");setCoverageNotice("");setSummary(null);setBusy(true);
    const controller=new AbortController();
    abortRef.current=controller;
    try{
      const loaded=await loadCoinbaseHistoricalCandles(asset.symbol,interval,lookbackDays,controller.signal);
      if(controller.signal.aborted)return;
      setResolved(loaded.sourceCoin);
      const price=loaded.candles[loaded.candles.length-1]?.c;
      if(typeof price !== "number" || !Number.isFinite(price) || price<=0)throw new Error("No reliable latest completed close for this asset.");
      setRealPrice(price);
      const baseEntry=Number(entry);
      const stopEnabled=stop.trim().length>0;
      const stopValue=stopEnabled?Number(stop):baseEntry;
      const targetValue=Number(target);
      // Blank fields stay automatic. Do not silently freeze old market prices
      // after a run; a later timeframe/asset/range analysis must refresh them.
      const inputs:TimeMachineInputs={
        market,side,entry:baseEntry,stop:stopValue,stopEnabled,target:targetValue,priceMode,
        horizonHours:horizon,interval,notionalUsd:Number(notional),
        feeBpsPerSide:Number(feeBps),slippageBpsPerSide:Number(slippageBps),
        fundingPctPer8h:market==="spot"?0:Number(fundingPct)
      };
      const result=analyzeTimeMachine(loaded.candles,inputs);
      if(controller.signal.aborted)return;
      const observedDays=(loaded.candles[loaded.candles.length-1].T-loaded.candles[0].t)/86_400_000;
      setCoverageNotice(observedDays<lookbackDays*0.8
        ? "Only "+observedDays.toFixed(1)+" days of completed candles were returned for your "+lookbackDays+"-day request (this coin may be newly listed). Results use the available history, not the full requested range."
        : "");
      setSummary(result);setEventFilter("all");setEventPage(1);
    }catch(e){
      if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Unable to analyze real market history.");
    }finally{
      if(abortRef.current===controller){abortRef.current=null;setBusy(false);}
    }
  };
  const pickerButton=(id:string,value:string,key:PickerKey)=>
    <button id={id} type="button" aria-haspopup="dialog" aria-expanded={activePicker===key}
      className={field+" flex items-center justify-between gap-2 text-left"}
      onClick={()=>setActivePicker(key)}>
      <span className="truncate">{value}</span><span className="shrink-0 text-brand-sub">⌄</span>
    </button>;
  const pickerValues:Record<PickerKey,string>={
    market:market==="perp"?"Perpetual":"Spot / USDC",
    side:side==="long"?"Long / Buy":"Short",
    interval, history:displayHistory(lookbackDays),horizon:horizon<24?horizon+"h":horizon/24+"d",
    leverage:leverage+"x",language:uiLang==="hi"?"हिंदी":uiLang==="hinglish"?"Hinglish":"English"
  };
  const pickerTitles:Record<PickerKey,string>={
    market:t.market,side:t.direction,interval:t.timeframe,history:t.range,horizon:t.horizon,
    leverage:t.leverage,language:"Language"
  };
  const pickerChoices:PickerChoice[] = activePicker==="market"
    ?[{value:"perp",label:"Perpetual"},{value:"spot",label:"Spot / USDC"}]
    :activePicker==="side"
      ?[{value:"long",label:"Long / Buy"},...(market==="perp"?[{value:"short",label:"Short"}]:[])]
    :activePicker==="interval"
      ?(["5m","15m","30m","1h","2h","4h","1d"] as const).map(i=>({value:i,label:i}))
    :activePicker==="history"
      ?options.map(d=>({value:String(d),label:displayHistory(d)}))
    :activePicker==="horizon"
      ?TIME_MACHINE_HORIZONS.filter(h=>h*3_600_000>=TIME_MACHINE_INTERVAL_MS[interval]).map(h=>({value:String(h),label:h<24?h+" hours":h/24+" days"}))
    :activePicker==="leverage"
      ?leverageOptions.map(v=>({value:String(v),label:v+"x"}))
    :activePicker==="language"
      ?[{value:"en",label:"English"},{value:"hi",label:"हिंदी"},{value:"hinglish",label:"Hinglish"}]
      :[];
  const selectPicker=(value:string)=>{
    switch(activePicker){
      case "market":setMarketMode(value as TimeMachineMarket);break;
      case "side":setSide(value as TimeMachineSide);setStop("");setTarget("");resetOutput();break;
      case "interval":changeInterval(value as TimeMachineInterval);break;
      case "history":setLookbackDays(Number(value));resetOutput();break;
      case "horizon":{
        const n=Number(value) as TimeMachineHorizon;setHorizon(n);
        const valid=COINBASE_HISTORY_OPTIONS.filter(d=>d<=maxHistoryDays&&
          d*86_400_000/TIME_MACHINE_INTERVAL_MS[interval]>=100+Math.ceil(n*3_600_000/TIME_MACHINE_INTERVAL_MS[interval]));
        if(!valid.some(d=>d===lookbackDays))setLookbackDays(valid.find(d=>d>=lookbackDays)||valid[valid.length-1]||14);
        resetOutput();break;
      }
      case "leverage":setLeverage(Number(value));resetOutput();break;
      case "language":{
        const next=value as TimeMachineLanguage;setUiLang(next);
        try{localStorage.setItem("hidedex_tm_language",next);}catch{}break;
      }
    }
    setActivePicker(null);
  };
  const progress=[
    {label:"Target before stop",value:summary?.targetPct??0,color:"bg-emerald-500"},
    {label:"Stop before target",value:summary?.stopPct??0,color:"bg-rose-500"},
    {label:"Neither in horizon",value:summary?.neitherPct??0,color:"bg-sky-500"},
    {label:"Both touched in one candle (unknown order)",value:summary?.ambiguousPct??0,color:"bg-amber-500"},
  ];

  return <div id="hidedex-time-machine" className="mx-auto w-full max-w-6xl px-3 pt-4 pb-28 sm:px-6 sm:pt-6 lg:pb-8 text-brand-text">
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-black tracking-tight">Trade Time Machine</h1>
        <p className="mt-1 text-xs text-brand-sub max-w-lg">{t.subtitle}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <label className="sr-only" htmlFor="tm-language">Language</label>
        <div className="min-w-[100px]">{pickerButton("tm-language",pickerValues.language,"language")}</div>
        <button type="button" onClick={()=>setHelpPopup(true)} aria-label={t.help}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-brand-border px-2.5 text-xs font-semibold">
          <HelpCircle size={16}/>{t.help}
        </button>
      </div>
    </header>

    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <section className="min-w-0 rounded-2xl border border-brand-border bg-brand-surface p-3.5 sm:p-5" aria-label="Historical simulation setup">
        <div className="mb-3 grid grid-cols-2 gap-2.5">
          <div className="min-w-0"><label className={label} htmlFor="tm-market">{t.market}</label>
            {pickerButton("tm-market",pickerValues.market,"market")}
          </div>
          <div className="min-w-0"><label className={label} htmlFor="tm-side">{t.direction}</label>
            {pickerButton("tm-side",pickerValues.side,"side")}
          </div>
        </div>

        <div className="mb-3">
          <label className={label} htmlFor="tm-coin-picker">{t.coin}</label>
          <button id="tm-coin-picker" type="button" aria-haspopup="dialog" aria-expanded={coinPopup}
            onClick={()=>{setCoinPopup(true);setCoinSearch("");setVisibleCoinCount(65);}}
            className="flex w-full min-w-0 items-center gap-2.5 rounded-xl border border-brand-border bg-brand-bg px-3 py-2.5 text-left hover:border-accent/50">
            {asset?<><CoinLogo asset={asset} priority/><span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{asset.name} <span className="text-brand-sub">({asset.symbol})</span></span>
              <span className="block truncate text-[11px] text-brand-muted">{asset.symbol}/USD</span>
            </span></>:<span className="min-w-0 flex-1 text-xs text-brand-sub">{assetsBusy?t.loading:t.choose}</span>}
            <Search size={17} className="shrink-0 text-brand-muted"/>
          </button>
          {assetsError&&<p role="alert" className="mt-1 text-xs text-amber-400">{assetsError} <button className="underline" onClick={()=>loadAssets()}>Retry</button></p>}
        </div>


        <div className="grid grid-cols-2 gap-x-2.5 gap-y-3">
          <div className="min-w-0"><label className={label} htmlFor="tm-interval">{t.timeframe}</label>
            {pickerButton("tm-interval",pickerValues.interval,"interval")}
          </div>
          <div className="min-w-0"><label className={label} htmlFor="tm-history">{t.range}</label>
            {pickerButton("tm-history",pickerValues.history,"history")}
          </div>
          <div className="min-w-0"><label className={label} htmlFor="tm-horizon">{t.horizon}</label>
            {pickerButton("tm-horizon",pickerValues.horizon,"horizon")}
          </div>
          <div className="min-w-0"><label className={label} htmlFor="tm-notional">{t.notional}</label>
            <input id="tm-notional" className={field} type="number" inputMode="decimal" min="1" max="1000000000" value={notional}
              onChange={e=>{setNotional(e.target.value);resetOutput();}}/>
          </div>
          {market==="perp"&&<div className="col-span-2 rounded-xl border border-brand-border bg-brand-bg p-2.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="text-xs font-semibold text-brand-text" htmlFor="tm-leverage">{t.leverage}</label>
              <span className="text-[11px] text-brand-sub">{t.margin}: {Number.isFinite(margin)&&margin>0?money(margin):"—"}</span>
            </div>
            {pickerButton("tm-leverage",pickerValues.leverage,"leverage")}
            <p className="mt-1 text-[10px] text-brand-muted">Simulated leverage · liquidation not modeled</p>
          </div>}
          <div className="col-span-2 min-w-0"><label className={label} htmlFor="tm-entry">{t.entry}</label>
            <input id="tm-entry" className={field} type="number" required aria-required="true" min="0.00000001" step="any" inputMode="decimal" value={entry} placeholder="Required · entry price"
              onChange={e=>{setEntry(e.target.value);resetOutput();}}/>
          </div>
          <div className="min-w-0"><label className={label} htmlFor="tm-stop">{t.stop}</label>
            <input id="tm-stop" className={field} type="number" min="0.00000001" step="any" inputMode="decimal" value={stop} placeholder="Optional · no SL"
              onChange={e=>{setStop(e.target.value);resetOutput();}}/>
          </div>
          <div className="min-w-0"><label className={label} htmlFor="tm-target">{t.target}</label>
            <input id="tm-target" className={field} type="number" required aria-required="true" min="0.00000001" step="any" inputMode="decimal" value={target} placeholder="Required · TP price"
              onChange={e=>{setTarget(e.target.value);resetOutput();}}/>
          </div>
        </div>
        {maxHistoryDays<365&&<div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand-border px-3 py-2 text-[11px] text-brand-sub">
          <span>{interval} supports up to {displayHistory(maxHistoryDays)} on the free candle feed. For 12 months choose 1h candles.</span>
          <button type="button" onClick={()=>{changeInterval("1h");setLookbackDays(365);}} className="rounded-md border border-brand-border px-2.5 py-1.5 font-bold text-brand-text">Use 1h · 12 months</button>
        </div>}
        <p className="mt-2 text-[11px] text-brand-muted">Exact entry, TP and optional SL prices. A historical entry is counted only when its candle touches your entry price.</p>

        <details className="group mt-4 rounded-xl border border-brand-border p-3" id="tm-advanced">
          <summary className="cursor-pointer text-xs font-semibold text-brand-sub">{t.advanced}</summary>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div><label className={label} htmlFor="tm-fee">{t.fee}</label><input className={field} id="tm-fee" type="number" min="0" max="100" step="0.1" inputMode="decimal" value={feeBps} onChange={e=>{setFeeBps(e.target.value);resetOutput();}}/></div>
            <div><label className={label} htmlFor="tm-slip">{t.slip}</label><input className={field} id="tm-slip" type="number" min="0" max="100" step="0.1" inputMode="decimal" value={slippageBps} onChange={e=>{setSlippageBps(e.target.value);resetOutput();}}/></div>
            {market==="perp"&&<div className="col-span-2"><label className={label} htmlFor="tm-funding">{t.funding}</label><input className={field} id="tm-funding" type="number" min="-10" max="10" step="0.001" inputMode="decimal" value={fundingPct} onChange={e=>{setFundingPct(e.target.value);resetOutput();}}/></div>}
          </div>
        </details>

        <button type="button" disabled={busy||!asset||assetsBusy||options.length===0||!entry.trim()||!target.trim()} onClick={()=>void handleAnalyze()}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-sm font-black text-brand-bg disabled:opacity-50">
          <RefreshCw size={17} className={busy?"animate-spin":""}/>{busy?t.analyzing:t.analyze}
        </button>
        {(!entry.trim()||!target.trim())&&<p className="mt-2 text-center text-[11px] text-brand-muted">Entry price and Take profit are required · Stop loss is optional</p>}
        {error&&<p role="alert" className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
      </section>

      <section ref={resultRef} className="min-w-0 scroll-mt-24 rounded-2xl border border-brand-border bg-brand-surface p-3.5 sm:p-5" aria-label="Trade Time Machine results">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">{t.results}</h2>
          {summary&&<span className="text-[11px] text-brand-muted">{summary.windows.toLocaleString()} eligible entry windows</span>}
        </div>
        {!summary?<p className="py-5 text-center text-xs text-brand-muted">{t.empty}</p>:<>
          <div className="grid grid-cols-2 gap-2.5 mt-3">
            {([
              {title:t.targetHit,n:summary.target,p:summary.targetPct,color:"text-emerald-400"},
              {title:t.stopHit,n:summary.stop,p:summary.stopPct,color:"text-rose-400"},
              {title:t.neither,n:summary.neither,p:summary.neitherPct,color:"text-sky-400"},
              {title:t.both,n:summary.ambiguous,p:summary.ambiguousPct,color:"text-amber-400"},
            ]).map(item=><div key={item.title} className="rounded-xl border border-brand-border bg-brand-bg p-3">
              <span className="text-[11px] text-brand-sub">{item.title}</span>
              <p className={"mt-0.5 text-xl font-black tabular-nums "+item.color}>{item.p.toFixed(1)}%</p>
              <span className="text-[10px] text-brand-muted">{item.n.toLocaleString()} {t.historyCount}</span>
            </div>)}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-brand-border bg-brand-bg p-3">
              <p className="text-[11px] text-brand-sub">Entry touched</p>
              <p className="mt-1 text-base font-bold">{summary.entryTouchedCandles.toLocaleString()} candles</p>
            </div>
            <div className="rounded-xl border border-brand-border bg-brand-bg p-3">
              <p className="text-[11px] text-brand-sub">Target price touched</p>
              <p className="mt-1 text-base font-bold">{summary.targetTouchedCandles.toLocaleString()} candles</p>
            </div>
          </div>
          <p className="mt-1.5 text-[10px] text-brand-muted">These are independent price-level touches, NOT confirmed trades. TP-first requires entry to occur before target within the hold time.</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-brand-border p-3"><p className="text-[11px] text-brand-sub">{t.avg}</p><p className="mt-1 text-base font-bold">{usd(summary.meanPnlUsd)}</p></div>
            <div className="rounded-xl border border-brand-border p-3"><p className="text-[11px] text-brand-sub">{market==="perp"?t.marginRoi:"Risk / reward"}</p><p className="mt-1 text-base font-bold">{market==="perp"?(marginRoi===null?"—":marginRoi.toFixed(2)+"%"):(summary.riskReward===null?"—":summary.riskReward.toFixed(2)+" : 1")}</p></div>
          </div>
          {coverageNotice&&<p role="status" className="mt-2 text-xs text-amber-400">{coverageNotice}</p>}
          <p className="mt-2 text-[11px] text-brand-muted">{summary.candlesCount.toLocaleString()} candles · {resolved} · {interval} · {utc(summary.sampledStart)} – {utc(summary.sampledEnd)}</p>
          <p className="mt-1 text-[11px] text-brand-muted">Historical low {summary.periodLow.toLocaleString("en-US",{maximumFractionDigits:8})} · high {summary.periodHigh.toLocaleString("en-US",{maximumFractionDigits:8})} USD · exact-price method</p>
          {summary.windows<30&&<p role="status" className="mt-2 text-[11px] text-amber-400">Only {summary.windows} qualifying entry windows were found; hit percentages are unreliable with such a small, overlapping sample.</p>}
          <details className="mt-2 text-[11px] text-brand-muted">
            <summary className="cursor-pointer font-semibold">Data source &amp; method</summary>
            <p className="mt-2">Historical candles: Coinbase Exchange USD spot. Hypothetical perpetual positions use spot reference prices, not actual perpetual fills.</p>
            <p className="mt-1">Exact price method: only candles that touch your entered Entry Price qualify. The outcome starts on the next completed candle; TP and SL use the exact dollar prices you entered. Repeated touches and overlapping windows are not independent trades.</p>
            <p className="mt-1">{t.assumptions} {t.method}</p>
          </details>
          <details className="mt-3 rounded-xl border border-brand-border p-3">
            <summary className="cursor-pointer text-xs font-semibold text-brand-sub">Statistics · P&L range</summary>
            <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
              {([["5th percentile",summary.p05PnlUsd],["Median",summary.medianPnlUsd],["95th percentile",summary.p95PnlUsd],["Risk / reward",summary.riskReward]] as const).map(([name,v])=>
                <div key={name} className="rounded-lg bg-brand-bg p-2.5"><p className="text-brand-sub">{name}</p><p className="mt-1 font-semibold">{name==="Risk / reward"?(summary.riskReward===null?"Not set":summary.riskReward.toFixed(2)+" : 1"):usd(v)}</p></div>)}
            </div>
          </details>
        </>}
      </section>
    </div>

    {summary&&<details className="mt-3 min-w-0 rounded-2xl border border-brand-border bg-brand-surface p-3.5 sm:p-5" id="tm-historical-events">
      <summary className="cursor-pointer text-sm font-bold">{t.historyHeading} · {summary.windows.toLocaleString()} {t.historyCount}</summary>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-brand-muted">{t.method}</p>
        <button type="button" onClick={exportHistory} className="flex items-center gap-1.5 rounded-lg border border-brand-border px-3 py-2 text-xs font-semibold"><Download size={14}/> Download all results (CSV)</button>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(["all","target","stop","neither","ambiguous"] as const).map(k=><button key={k} type="button" onClick={()=>{setEventFilter(k);setEventPage(1);}}
          className={"rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold "+(eventFilter===k?"border-accent text-accent bg-accent/10":"border-brand-border text-brand-sub")}>
          {k==="all"?t.all:k==="target"?t.targetHit:k==="stop"?t.stopHit:k==="neither"?t.neither:t.both} · {k==="all"?summary.windows:summary[k]}
        </button>)}
      </div>
      <div className="mt-3 overflow-x-auto rounded-xl border border-brand-border">
        <table className="w-full min-w-[720px] text-left text-[11px]">
          <thead className="bg-brand-bg text-brand-sub"><tr>{[t.entryTime,t.eventTime,t.outcome,t.entryValue,t.exitValue,t.duration,t.pnl].map(h=><th key={h} className="whitespace-nowrap px-2.5 py-2.5">{h}</th>)}</tr></thead>
          <tbody>{eventRows.map((ev,i)=><tr key={ev.enteredAt+":"+i} className="border-t border-brand-border">
            <td className="whitespace-nowrap px-2.5 py-2">{utc(ev.enteredAt)}</td>
            <td className="whitespace-nowrap px-2.5 py-2">{utc(ev.resolvedAt)}</td>
            <td className={"whitespace-nowrap px-2.5 py-2 font-semibold "+outcomeInfo[ev.outcome].color}>{ev.outcome==="target"?t.targetHit:ev.outcome==="stop"?t.stopHit:ev.outcome==="neither"?t.neither:t.both}</td>
            <TimeMachineHistoryPriceCells entry={ev.entryPrice} exit={ev.exitPrice}/>
            <td className="px-2.5 py-2">{ev.elapsedHours.toFixed(2)}</td><td className="px-2.5 py-2">{usd(ev.pnlUsd)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span>{filteredEvents.length.toLocaleString()} {t.historyCount}</span>
        <div className="flex items-center gap-2">
          <button type="button" disabled={eventPage===1} onClick={()=>setEventPage(p=>Math.max(1,p-1))} className="rounded-lg border border-brand-border px-2.5 py-1.5 disabled:opacity-40">{t.prev}</button>
          <span>{eventPage} / {eventPages}</span>
          <button type="button" disabled={eventPage>=eventPages} onClick={()=>setEventPage(p=>Math.min(eventPages,p+1))} className="rounded-lg border border-brand-border px-2.5 py-1.5 disabled:opacity-40">{t.next}</button>
        </div>
      </div>
    </details>}
    <p className="mt-3 text-center text-[10px] text-brand-muted">{t.disclaimer} · <button type="button" onClick={()=>setHelpPopup(true)} className="underline">{t.help}</button></p>

    {coinPopup&&<div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/75 px-3 py-5" onMouseDown={e=>{if(e.target===e.currentTarget)setCoinPopup(false);}}>
      <div role="dialog" aria-modal="true" aria-labelledby="tm-choose-coin" className="flex h-[min(72dvh,620px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-brand-border bg-brand-surface text-brand-text shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-brand-border p-3.5">
          <div className="min-w-0"><h2 id="tm-choose-coin" className="text-sm font-bold">{t.choose}</h2><p className="text-[11px] text-brand-muted">{assets.filter(a=>a.market===market).length} coins</p></div>
          <button type="button" aria-label="Close coin list" className="rounded-lg p-2" onClick={()=>setCoinPopup(false)}><X size={18}/></button>
        </div>
        <div className="border-b border-brand-border p-3"><input autoFocus className={field} aria-label="Search markets" placeholder={t.search} value={coinSearch} onChange={e=>{setCoinSearch(e.target.value);setVisibleCoinCount(65);}}/>
          <p className="mt-1.5 text-[11px] text-brand-muted">Showing {Math.min(filteredAssets.length,visibleCoinCount)} of {filteredAssets.length} coins</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5" onScroll={e=>{
          const node=e.currentTarget;
          if(node.scrollTop+node.clientHeight>=node.scrollHeight-240)
            setVisibleCoinCount(n=>Math.min(filteredAssets.length,n+65));
        }}>
          {!filteredAssets.length&&<p className="p-5 text-center text-xs text-brand-muted">{t.missing}</p>}
          {visibleAssets.map(a=><button key={a.id} type="button"
            onClick={()=>{setSelectedId(a.id);setCoinPopup(false);setCoinSearch("");setEntry("");setStop("");setTarget("");resetOutput();}}
            className={"flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-brand-overlay-subtle "+(a.id===selectedId?"bg-accent/10":"")}>
            <CoinLogo asset={a}/>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{a.name} <span className="text-brand-sub">({a.symbol})</span></span><span className="block truncate text-[11px] text-brand-muted">{a.symbol}/USD</span></span>
            {a.id===selectedId&&<Check size={17} className="text-accent"/>}
          </button>)}
          {visibleCoinCount<filteredAssets.length&&<button type="button" onClick={()=>setVisibleCoinCount(n=>Math.min(filteredAssets.length,n+65))}
            className="mt-2 w-full rounded-lg border border-brand-border py-2.5 text-xs font-bold text-brand-text">
            Show more · {filteredAssets.length-visibleCoinCount} remaining
          </button>}
        </div>
      </div>
    </div>}

    {activePicker&&<div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/75 px-4 py-6"
      onMouseDown={e=>{if(e.target===e.currentTarget)setActivePicker(null);}}>
      <div role="dialog" aria-modal="true" aria-labelledby="tm-picker-heading"
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-brand-border bg-brand-surface p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="tm-picker-heading" className="text-sm font-bold">{pickerTitles[activePicker]}</h2>
          <button type="button" aria-label="Close picker" onClick={()=>setActivePicker(null)}
            className="rounded-lg p-2 text-brand-sub"><X size={19}/></button>
        </div>
        <div className="grid max-h-[min(55dvh,350px)] grid-cols-2 gap-2 overflow-y-auto overscroll-contain">
          {pickerChoices.map(ch=><button type="button" key={ch.value} onClick={()=>selectPicker(ch.value)}
            className={"min-h-[44px] rounded-xl border px-2 py-2 text-center text-xs font-semibold leading-tight "+
              (pickerValues[activePicker]===ch.label||ch.value===(activePicker==="market"?market:activePicker==="side"?side:activePicker==="interval"?interval:activePicker==="history"?String(lookbackDays):activePicker==="horizon"?String(horizon):activePicker==="leverage"?String(leverage):uiLang)
                ?"border-accent bg-accent/10 text-accent":"border-brand-border text-brand-text hover:border-accent/50")}>
            {ch.label}
          </button>)}
        </div>
      </div>
    </div>}

    {helpPopup&&<div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/80 p-3" onMouseDown={e=>{if(e.target===e.currentTarget)setHelpPopup(false);}}>
      <div role="dialog" aria-modal="true" aria-labelledby="tm-help-title" className="w-full max-w-lg max-h-[86dvh] overflow-y-auto rounded-2xl border border-brand-border bg-brand-surface p-4 text-brand-text">
        <div className="flex items-center justify-between"><h2 id="tm-help-title" className="text-base font-bold">Time Machine · {t.help}</h2>
          <button type="button" aria-label="Close help" onClick={()=>setHelpPopup(false)} className="rounded-lg p-2"><X size={18}/></button></div>
        <div className="mt-3 space-y-3 text-xs leading-relaxed text-brand-sub">
          <p>Price source: Coinbase Exchange USD spot candles. Leverage and long/short settings are research simulations, not actual perpetual fills.</p>
          <p>Entry and Take Profit are required; Stop Loss is optional. Blank Stop Loss means no SL limit is applied. Absolute-price mode checks the same USD levels, not a percentage applied to each historical close.</p>
          <p>For 12 months, choose 1-hour candles. Free 5-minute candle history is limited to one month, not 12 months.</p>
          <p>{t.assumptions} {t.method}</p>
          <p>Historical windows overlap. Fees, slippage and funding are assumptions. No wallet transaction or real trading occurs.</p>
        </div>
        <button type="button" className="mt-4 w-full rounded-xl bg-accent py-3 text-sm font-bold text-brand-bg" onClick={()=>setHelpPopup(false)}>OK</button>
      </div>
    </div>}
  </div>;
}
