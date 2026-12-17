import React, {useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {
  ArrowDownLeft,ArrowUpRight,ArrowLeftRight,CalendarDays,
  Check,ChevronDown,Copy,Download,History,
  Loader2,RefreshCw,Search,X,ArrowDown
} from "lucide-react";
import {
  type HyperliquidActivityRow,
  type HyperliquidActivityKind,
  normalizeHyperliquidActivity,fetchHyperliquidActivityWindow
} from "../../lib/hyperliquidActivity";
// Read-only exchange SDK is loaded only when history is requested.

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const BATCH_SIZE = 20;
type Category = "ALL" | Exclude<HyperliquidActivityKind,"FUNDING">;
type Props = {
  walletAddress:string;
  seedLedger?: readonly unknown[];
  refreshKey?:number;
  hidden?:boolean;
};
const categories: readonly {key:Category;label:string}[] = [
  {key:"ALL",label:"All"},
  {key:"DEPOSIT",label:"Deposits"},
  {key:"WITHDRAWAL",label:"Withdrawals"},
  {key:"TRANSFER",label:"Transfers"}
];

function short(value:string):string {
  return value.length>21 ? value.slice(0,10)+"…"+value.slice(-8) : value;
}
function dateText(ms:number):string {
  return new Date(ms).toLocaleString(undefined,{
    year:"numeric",month:"short",day:"numeric",
    hour:"2-digit",minute:"2-digit",timeZoneName:"short"
  });
}
function amountText(row:HyperliquidActivityRow):string {
  if(row.amount===null)return "Amount unavailable";
  const n=Number(row.amount);
  if(!Number.isFinite(n))return "Amount unavailable";
  const prefix=row.direction==="IN"?"+":row.direction==="OUT"?"−":"";
  return prefix+Math.abs(n).toLocaleString(undefined,{maximumFractionDigits:8})+" "+row.asset;
}
function errorText(error:unknown):string {
  return error instanceof Error ? error.message : "Could not load Hyperliquid history.";
}
function copyValue(value:string,setCopied:(v:string|null)=>void) {
  void navigator.clipboard.writeText(value).then(()=>{
    setCopied(value);
  }).catch(()=>setCopied(null));
}

type FlowSide = {heading:string;location:string;address:string|null;description:string};
export function hyperliquidReceiptFlow(row:HyperliquidActivityRow):{source:FlowSide;destination:FlowSide}{
  const account=row.accountWallet;
  const accountSide=(heading:string):FlowSide=>({
    heading,location:"Your Hyperliquid account",address:account,
    description:"Account tied to this ledger history"
  });
  if(row.kind==="DEPOSIT")return {
    source:{heading:"From",location:"External funding wallet",address:row.from,
      description:"Source wallet is not included in this Hyperliquid ledger entry"},
    destination:accountSide("To")
  };
  if(row.kind==="WITHDRAWAL")return {
    source:accountSide("From"),
    destination:{heading:"To",location:"External withdrawal wallet",address:row.to,
      description:"Destination address is not included in this ledger entry"}
  };
  if(row.kind==="TRANSFER"){
    const location=(a:string|null,fallback:string)=>a||fallback;
    return {
      source:{
        heading:"From",
        location:location(row.fromAccount,"Hyperliquid account"),
        address:row.from,
        description:row.from?"Recorded sender":"Source balance, not an external wallet"
      },
      destination:{
        heading:"To",
        location:location(row.toAccount,"Hyperliquid account"),
        address:row.to,
        description:row.to?"Recorded recipient":"Destination balance, not an external wallet"
      }
    };
  }
  return {
    source:{heading:"From",location:"Hyperliquid perpetual",address:null,
      description:"Funding event"},
    destination:{heading:"To",location:"Your Hyperliquid account",address:account,
      description:"Funding ledger"}
  };
}

function ReceiptParty({side,onCopy,copied}:{
  side:FlowSide;onCopy:(v:string)=>void;copied:string|null
}){
  return <div className="flex min-w-0 flex-col gap-1">
    <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-muted">{side.heading}</p>
    <p className="text-xs font-bold leading-snug text-brand-text">{side.location}</p>
    {side.address?
      <div className="flex min-w-0 items-start gap-1.5">
        <span className="min-w-0 flex-1 break-all font-mono text-[11px] leading-relaxed text-brand-sub">{side.address}</span>
        <button type="button" aria-label={"Copy "+(side.heading==="From"?"Source":"Destination")+" wallet"}
          title="Copy wallet address" onClick={()=>onCopy(side.address!)}
          className="shrink-0 rounded-lg border border-brand-border bg-brand-bg p-1.5 text-brand-sub hover:text-brand-text">
          {copied===side.address?<Check size={14}/>:<Copy size={14}/>}
        </button>
      </div>:
      <p className="text-[11px] leading-snug text-brand-muted">{side.description}</p>}
  </div>;
}

export function TransactionDetail({row,onClose}:{
  row:HyperliquidActivityRow;onClose:()=>void
}){
  const [copied,setCopied]=useState<string|null>(null);
  const closeRef=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    const old=document.body.style.overflow;
    document.body.style.overflow="hidden";
    closeRef.current?.focus();
    const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};
    document.addEventListener("keydown",onKey);
    return ()=>{
      document.removeEventListener("keydown",onKey);
      document.body.style.overflow=old;
    };
  },[onClose]);
  const flow=hyperliquidReceiptFlow(row);
  const fee=row.fee!==null?row.fee+" "+(row.feeAsset||"USDC"):null;
  return createPortal(
    <div className="fixed inset-0 z-[180] flex items-center justify-center bg-black/70 p-3 backdrop-blur-[2px] sm:p-5"
      onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
      <section role="dialog" aria-modal="true" aria-labelledby="hl-transaction-detail-heading"
        className="flex max-h-[min(84dvh,690px)] w-full max-w-[480px] flex-col overflow-hidden rounded-2xl border border-brand-border bg-brand-bg text-brand-text shadow-2xl"
        id="hyperliquid-transaction-detail">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-brand-border bg-brand-surface px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-wide text-brand-muted">HideDex · Hyperliquid</p>
            <h3 id="hl-transaction-detail-heading" className="mt-0.5 text-base font-bold text-brand-text">{row.label}</h3>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close transaction details"
            className="rounded-lg border border-brand-border bg-brand-overlay-subtle p-2 text-brand-sub hover:text-brand-text">
            <X size={17}/>
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-border bg-brand-surface px-3 py-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-muted">Amount</p>
              <p className="mt-1 break-words text-xl font-bold tabular-nums text-brand-text">{amountText(row)}</p>
            </div>
            <span className="shrink-0 rounded-md border border-brand-border bg-brand-bg px-2 py-1 text-[10px] font-semibold text-brand-sub">
              Recorded
            </span>
          </div>

          <div className="rounded-xl border border-brand-border bg-brand-surface px-3 py-3">
            <div className="space-y-2">
              <ReceiptParty side={flow.source} copied={copied} onCopy={v=>copyValue(v,setCopied)}/>
              <div className="flex items-center gap-2 py-0.5 text-brand-primary">
                <ArrowDown size={14}/>
                <div className="h-px flex-1 bg-brand-border"/>
              </div>
              <ReceiptParty side={flow.destination} copied={copied} onCopy={v=>copyValue(v,setCopied)}/>
            </div>
            {(row.kind==="DEPOSIT"||row.kind==="WITHDRAWAL") &&
              <p className="mt-2 border-t border-brand-border/60 pt-2 text-[10px] leading-relaxed text-brand-muted">
                This ledger records your Hyperliquid balance movement. The external chain sender/recipient needs separate on-chain verification.
              </p>}
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-brand-border bg-brand-surface px-3 py-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-muted">Date and time</p>
              <p className="mt-1 text-xs font-medium leading-relaxed text-brand-text">{dateText(row.timestampMs)}</p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-muted">Asset</p>
              <p className="mt-1 text-xs font-medium text-brand-text">{row.asset}</p>
              {fee && <p className="mt-1 text-[10px] text-brand-muted">Fee: {fee}</p>}
            </div>
          </div>

          {row.hash&&<div className="rounded-xl border border-brand-border bg-brand-surface px-3 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-muted">Hyperliquid transaction ID</p>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-brand-sub" title={row.hash}>{row.hash}</span>
              <button type="button" aria-label="Copy Hyperliquid ledger hash"
                onClick={()=>copyValue(row.hash!,setCopied)}
                className="shrink-0 rounded-lg border border-brand-border bg-brand-bg p-2 text-brand-sub hover:text-brand-text">
                {copied===row.hash?<Check size={15}/>:<Copy size={15}/>}
              </button>
            </div>
          </div>}

          <details className="rounded-xl border border-brand-border bg-brand-bg text-brand-muted">
            <summary className="cursor-pointer px-3 py-2.5 text-xs font-semibold text-brand-sub">Technical details</summary>
            <div className="space-y-2 border-t border-brand-border px-3 py-3 text-[11px]">
              <p>Event: <span className="font-mono text-brand-text">{row.sourceType}</span></p>
              <p>UTC: <span className="break-all font-mono text-brand-text">{new Date(row.timestampMs).toISOString()}</span></p>
              {row.market&&<p>Market: <span className="font-mono text-brand-text">{row.market}</span></p>}
              {row.fundingRate!==null&&<p>Funding rate: <span className="font-mono text-brand-text">{(Number(row.fundingRate)*100).toFixed(6)}%</span></p>}
              <p>A Hyperliquid ledger ID is not necessarily an Arbitrum/Ethereum transaction hash. No source-chain confirmation is claimed here.</p>
            </div>
          </details>
        </div>
        <footer className="shrink-0 border-t border-brand-border bg-brand-surface px-3.5 py-3 sm:px-4">
          <button type="button" onClick={onClose}
            className="w-full rounded-xl border border-brand-border bg-brand-bg px-4 py-2.5 text-xs font-bold text-brand-text hover:bg-brand-overlay-normal">
            Close
          </button>
        </footer>
      </section>
    </div>,document.body
  );
}

export default function HideDexHyperliquidActivity({
  walletAddress,seedLedger=[],refreshKey=0,hidden=false
}:Props){
  const [ledger,setLedger]=useState<unknown[]>([]);
  const [loading,setLoading]=useState(false);
  const [nextOlderEnd,setNextOlderEnd]=useState<number|null>(null);
  const [partial,setPartial]=useState(false);
  const [error,setError]=useState("");
  const [category,setCategory]=useState<Category>("ALL");
  const [search,setSearch]=useState("");
  const [visibleCount,setVisibleCount]=useState(BATCH_SIZE);
  const [selected,setSelected]=useState<HyperliquidActivityRow|null>(null);
  const serial=useRef(0);
  const walletValid=/^0x[0-9a-fA-F]{40}$/.test(walletAddress);
  // Existing App read-only queries remain useful while the complete bounded
  // time window is loading. Merge by ledger event identity, never by array index.
  const data=useMemo(()=>normalizeHyperliquidActivity(
    [...(Array.isArray(seedLedger)?seedLedger:[]),...ledger],
    [],
    walletAddress
  ),[seedLedger,ledger,walletAddress]);
  const filtered=useMemo(()=>{
    const q=search.trim().toLowerCase();
    return data.filter(item=>{
      if(category!=="ALL"&&item.kind!==category)return false;
      return !q || [
        item.label,item.asset,item.market,item.hash,item.from,item.to,
        item.fromAccount,item.toAccount,item.amount
      ].some(value=>String(value||"").toLowerCase().includes(q));
    });
  },[data,search,category]);
  const visible=filtered.slice(0,visibleCount);
  const readWindow=async(start:number,end:number,reset:boolean,requestId:number)=>{
    setLoading(true);setError("");
    try{
      // Keep the transaction detail drawer importable and the Funds bundle lean;
      // only load the Hyperliquid SDK when actual history reads are required.
      const {getUserDepositWithdrawalHistory}=await import("../../lib/hyperliquid");
      if(serial.current!==requestId)return;
      const result=await fetchHyperliquidActivityWindow(
        (s,e)=>getUserDepositWithdrawalHistory(walletAddress as `0x${string}`,s,e),
        async()=>[], // Funding payments remain in the existing Trading > Funding History tab.
        start,end
      );
      if(serial.current!==requestId)return;
      setLedger(old=>reset?result.nonFunding:[...old,...result.nonFunding]);
      setPartial(v=>reset?result.truncated:v||result.truncated);
      const issues=[result.ledgerError&&"Deposits/transfers: "+result.ledgerError].filter(Boolean);
      setError(issues.join(" · "));
      // Never advance into older ranges if both endpoints failed.
      if(!result.ledgerError){
        setNextOlderEnd(start>0?start-1:null);
      }
    }catch(e){
      if(serial.current===requestId)setError(errorText(e));
    }finally{
      if(serial.current===requestId)setLoading(false);
    }
  };
  useEffect(()=>{
    // A new connected wallet must invalidate prior asynchronous responses.
    serial.current++;
    const id=serial.current;
    setLedger([]);setNextOlderEnd(null);setPartial(false);setError("");
    setSelected(null);setVisibleCount(BATCH_SIZE);
    if(walletValid&&!hidden){
      const end=Date.now();
      void readWindow(Math.max(0,end-MONTH_MS),end,true,id);
    }
    return ()=>{serial.current++;};
  // seed arrays change on polling; do not restart paging for those updates.
  },[walletAddress,refreshKey,hidden,walletValid]);
  const loadEarlier=()=>{
    if(loading||nextOlderEnd===null||!walletValid)return;
    setVisibleCount(BATCH_SIZE);
    const end=nextOlderEnd;
    void readWindow(Math.max(0,end-MONTH_MS),end,false,serial.current);
  };
  const refresh=()=>{
    if(loading||!walletValid)return;
    const end=Date.now();
    serial.current++;
    void readWindow(Math.max(0,end-MONTH_MS),end,true,serial.current);
  };
  const downloadCsv=()=>{
    if(!filtered.length)return;
    const header=["Type","Direction","Asset","Amount","Date UTC","Source wallet","Source account",
      "Destination wallet","Destination account","Ledger hash","Reported fee","Fee asset","Funding market","Funding rate"];
    const csvCell=(value:unknown)=>{
      const str=String(value??"");
      // Never allow wallet/provider data to execute spreadsheet formulae.
      const safe=/^[=+@-]/.test(str)?"'"+str:str;
      return '"'+safe.replace(/"/g,'""')+'"';
    };
    const rows=filtered.map(row=>[
      row.label,row.direction,row.asset,row.amount,new Date(row.timestampMs).toISOString(),row.from,
      row.fromAccount,row.to,row.toAccount,row.hash,row.fee,row.feeAsset,row.market,row.fundingRate
    ]);
    const csv=[header,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="hidedex-hyperliquid-history.csv";
    document.body.appendChild(a);a.click();a.remove();
    URL.revokeObjectURL(url);
  };
  return <section className="mt-4 border-y border-brand-border bg-brand-bg text-brand-text" id="hyperliquid-activity-history">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border bg-brand-surface px-3 py-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <History className="shrink-0 text-brand-primary" size={18}/>
        <div>
          <h2 className="text-xs font-black uppercase tracking-wider text-brand-text sm:text-sm">Transaction history</h2>
          <p className="text-[10px] text-brand-muted">Hyperliquid · Deposits, withdrawals and transfers</p>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={refresh} disabled={!walletValid||loading||hidden}
          aria-label="Refresh Hyperliquid history" title="Refresh transactions"
          className="rounded-lg border border-brand-border bg-brand-bg p-2 text-brand-sub hover:text-brand-text disabled:opacity-40">
          <RefreshCw size={15} className={loading?"animate-spin":""}/>
        </button>
        <button type="button" onClick={downloadCsv} disabled={!filtered.length||hidden}
          className="flex items-center gap-1.5 rounded-lg border border-brand-border bg-brand-bg px-2.5 py-2 text-[10px] font-bold text-brand-text hover:bg-brand-overlay-normal disabled:opacity-40">
          <Download size={14}/> Export CSV
        </button>
      </div>
    </header>
    {hidden ? <p className="px-4 py-5 text-xs text-brand-muted">Transaction history is hidden by your display privacy settings.</p>
    : !walletValid ? <p className="px-4 py-5 text-xs text-brand-muted">Connect a wallet to load verified transaction records.</p>
    : <>
      <div className="space-y-2.5 border-b border-brand-border/60 px-3 py-3 sm:px-4">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {categories.map(option=><button key={option.key} type="button"
            aria-pressed={category===option.key}
            onClick={()=>{setCategory(option.key);setVisibleCount(BATCH_SIZE);}}
            className={"shrink-0 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition-colors "+
              (category===option.key?"border-accent bg-accent text-brand-bg":"border-brand-border bg-brand-surface text-brand-sub hover:text-brand-text")}>
            {option.label}
          </button>)}
        </div>
        <label className="relative flex items-center">
          <Search size={14} className="absolute left-2.5 text-brand-muted"/>
          <input aria-label="Search transaction history" type="search" value={search}
            onChange={e=>{setSearch(e.target.value);setVisibleCount(BATCH_SIZE);}}
            placeholder="Search hash, wallet, asset or market"
            className="w-full rounded-lg border border-brand-border bg-brand-surface py-2 pl-8 pr-3 text-xs text-brand-text outline-none placeholder:text-brand-muted focus:border-accent"/>
        </label>
      </div>
      {error && <div role="status" className="mx-3 mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-brand-text sm:mx-4">
        Some records are unavailable: {error}. Retry using Refresh.
      </div>}
      {partial && <p role="status" className="mx-3 mt-2 text-[11px] text-brand-muted sm:mx-4">
        This period has more activity than the API read budget. Some records may be missing; use smaller time windows or load older records.
      </p>}
      <p className="px-3 pt-3 text-[10px] text-brand-muted sm:px-4">
        {filtered.length} verified ledger {filtered.length===1?"record":"records"} loaded
        {loading?" · Reading exchange history…":""}
        {" · "+(nextOlderEnd!==null?"Older periods available":"Last 30 days requested")}
      </p>
      {filtered.length===0 ? <div className="px-4 py-8 text-center">
        {loading && <Loader2 size={22} className="mx-auto mb-2 animate-spin text-brand-primary"/>}
        <p className="text-xs text-brand-muted">{loading?"Loading Hyperliquid records…":
          error?"History could not be fully loaded.":"No matching transactions in the loaded period."}</p>
      </div> :
      <div className="divide-y divide-brand-border/60">
        {visible.map(row=>{
          const InIcon=row.direction==="IN"?ArrowDownLeft:row.direction==="OUT"?ArrowUpRight:ArrowLeftRight;
          return <button key={row.id} type="button" onClick={()=>setSelected(row)}
            aria-label={"Open "+row.label+" transaction details"}
            className="flex w-full items-center gap-2.5 px-3 py-3 text-left transition-colors hover:bg-brand-overlay-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:px-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-border bg-brand-surface text-brand-primary">
              <InIcon size={17}/>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold text-brand-text">{row.label}</span>
              <span className="mt-1 block truncate text-[10px] text-brand-muted">
                {dateText(row.timestampMs)}
                {row.market?" · "+row.market:""}
              </span>
            </span>
            <span className="max-w-[46%] shrink-0 text-right">
              <span className="block break-all font-mono text-xs font-bold text-brand-text">{amountText(row)}</span>
              <span className="mt-0.5 block truncate text-[10px] text-brand-muted">
                {row.hash?short(row.hash):"No ledger hash provided"}
              </span>
            </span>
            <ChevronDown size={14} className="shrink-0 -rotate-90 text-brand-muted"/>
          </button>;
        })}
      </div>}
      <footer className="flex flex-wrap items-center justify-center gap-2 border-t border-brand-border p-3">
        {visible.length<filtered.length && <button type="button"
          onClick={()=>setVisibleCount(c=>c+BATCH_SIZE)}
          className="rounded-lg border border-brand-border bg-brand-surface px-4 py-2 text-xs font-bold text-brand-text hover:bg-brand-overlay-normal">
          Show more records
        </button>}
        {nextOlderEnd!==null && <button type="button" onClick={loadEarlier} disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-surface px-4 py-2 text-xs font-bold text-brand-text hover:bg-brand-overlay-normal disabled:opacity-40">
          {loading?<Loader2 size={14} className="animate-spin"/>:<CalendarDays size={14}/>}
          Load earlier 30 days
        </button>}
      </footer>
      <p className="px-3 pb-3 text-[10px] leading-relaxed text-brand-muted sm:px-4">
        Ledger records are read from Hyperliquid. Funding payments remain in Trading → Funding History.
        Historical availability depends on exchange API coverage and rate limits.
        A recorded exchange entry does not prove completion of a separate bridge transfer.
      </p>
    </>}
    {selected && !hidden && <TransactionDetail key={selected.id} row={selected} onClose={()=>setSelected(null)}/>}
  </section>;
}
