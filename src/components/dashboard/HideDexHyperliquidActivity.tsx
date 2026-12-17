import React, {useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {
  ArrowDownLeft,ArrowUpRight,ArrowLeftRight,CalendarDays,
  Check,ChevronDown,Copy,Download,ExternalLink,History,
  Loader2,RefreshCw,Search,ShieldCheck,X
} from "lucide-react";
import {
  type HyperliquidActivityRow,
  type HyperliquidActivityKind,
  normalizeHyperliquidActivity,
  hyperliquidExplorerUrl,fetchHyperliquidActivityWindow
} from "../../lib/hyperliquidActivity";
// The read-only exchange SDK is imported when history is actually requested.

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const BATCH_SIZE = 20;
type Category = "ALL" | HyperliquidActivityKind;
type Props = {
  walletAddress:string;
  seedLedger?: readonly unknown[];
  seedFunding?: readonly unknown[];
  refreshKey?:number;
  hidden?:boolean;
};
const categories:readonly {key:Category;label:string}[] = [
  {key:"ALL",label:"All"},
  {key:"DEPOSIT",label:"Deposits"},
  {key:"WITHDRAWAL",label:"Withdrawals"},
  {key:"TRANSFER",label:"Transfers"},
  {key:"FUNDING",label:"Funding"},
];

function short(value:string):string {
  return value.length>21 ? value.slice(0,10)+"…"+value.slice(-8) : value;
}
function dateText(ms:number):string {
  return new Date(ms).toLocaleString(undefined,{
    year:"numeric",month:"short",day:"numeric",
    hour:"2-digit",minute:"2-digit",second:"2-digit",timeZoneName:"short"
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
function DetailField({label,value,copyable=false,onCopy,copied}:{
  label:string;value:string|null;copyable?:boolean;
  onCopy?:(v:string)=>void;copied?:boolean
}){
  return <div className="min-w-0 border-b border-brand-border/50 py-2.5 last:border-0">
    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">{label}</p>
    <div className="mt-1 flex items-center justify-between gap-3">
      <span className="min-w-0 break-all font-mono text-xs font-medium text-brand-text">
        {value || "Not provided by Hyperliquid"}
      </span>
      {copyable && value && <button type="button" aria-label={"Copy "+label}
        className="shrink-0 rounded-md border border-brand-border bg-brand-overlay-subtle p-2 text-brand-sub hover:text-brand-text"
        onClick={()=>onCopy?.(value)}>
        {copied?<Check size={14}/>:<Copy size={14}/>}
      </button>}
    </div>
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
  const explorer=hyperliquidExplorerUrl(row.hash);
  return createPortal(
    <div className="fixed inset-0 z-[180] flex items-end justify-center bg-black/75 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
      <section role="dialog" aria-modal="true" aria-labelledby="hl-transaction-detail-heading"
        className="flex max-h-[calc(100dvh-3rem)] w-full max-w-[510px] flex-col overflow-hidden rounded-t-2xl border border-brand-border bg-brand-bg text-brand-text shadow-2xl sm:rounded-2xl"
        id="hyperliquid-transaction-detail">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-brand-border bg-brand-surface px-4 py-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">Hyperliquid · Transaction details</p>
            <h3 id="hl-transaction-detail-heading" className="text-base font-black text-brand-text">{row.label}</h3>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close transaction details"
            className="rounded-lg border border-brand-border bg-brand-overlay-subtle p-2 text-brand-sub hover:text-brand-text">
            <X size={18}/>
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="mb-3 rounded-xl border border-brand-border bg-brand-surface p-3">
            <p className="text-[10px] uppercase tracking-wider text-brand-muted">Recorded amount</p>
            <p className="mt-1 break-words font-mono text-xl font-bold text-brand-text">{amountText(row)}</p>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-brand-sub">
              <ShieldCheck size={14} className="shrink-0 text-brand-primary"/>
              Recorded in exchange ledger · external settlement is not independently confirmed
            </p>
          </div>
          <DetailField label="Activity type" value={row.label}/>
          <DetailField label="Asset / ledger" value={row.asset+" · Hyperliquid"}/>
          <DetailField label="Source wallet" value={row.from} copyable onCopy={v=>copyValue(v,setCopied)} copied={copied===row.from}/>
          <DetailField label="Source account" value={row.fromAccount}/>
          <DetailField label="Destination wallet" value={row.to} copyable onCopy={v=>copyValue(v,setCopied)} copied={copied===row.to}/>
          <DetailField label="Destination account" value={row.toAccount}/>
          <DetailField label="Date and time (device local)" value={dateText(row.timestampMs)}/>
          <DetailField label="UTC timestamp" value={new Date(row.timestampMs).toISOString()}/>
          <DetailField label="Reported exchange fee" value={row.fee===null?null:row.fee+" "+(row.feeAsset||"USDC")}/>
          {row.market && <DetailField label="Perpetual market" value={row.market}/>}
          {row.fundingRate !== null && <DetailField label="Funding rate" value={(Number(row.fundingRate)*100).toFixed(6)+"%"}/>}
          {row.positionSize !== null && <DetailField label="Position size at funding" value={row.positionSize}/>}
          <DetailField label="Hyperliquid ledger hash" value={row.hash} copyable
            onCopy={v=>copyValue(v,setCopied)} copied={copied===row.hash}/>
          <DetailField label="Ledger event type" value={row.sourceType}/>
          <p className="mt-3 text-[11px] leading-relaxed text-brand-muted">
            A Hyperliquid ledger hash is not necessarily an Arbitrum or Ethereum transaction hash.
            Wallet addresses, exchange fees and confirmations are shown only when the source provides them.
          </p>
        </div>
        <footer className="flex shrink-0 flex-wrap gap-2 border-t border-brand-border bg-brand-surface px-4 py-3">
          {explorer && <a href={explorer} target="_blank" rel="noopener noreferrer"
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2.5 text-xs font-bold text-brand-bg hover:opacity-90">
            Open Hyperliquid Explorer <ExternalLink size={14}/>
          </a>}
          <button type="button" onClick={onClose}
            className="rounded-lg border border-brand-border bg-brand-overlay-subtle px-4 py-2.5 text-xs font-bold text-brand-text hover:bg-brand-overlay-normal">
            Close
          </button>
        </footer>
      </section>
    </div>,document.body
  );
}

export default function HideDexHyperliquidActivity({
  walletAddress,seedLedger=[],seedFunding=[],refreshKey=0,hidden=false
}:Props){
  const [ledger,setLedger]=useState<unknown[]>([]);
  const [funding,setFunding]=useState<unknown[]>([]);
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
    [...(Array.isArray(seedFunding)?seedFunding:[]),...funding],
    walletAddress
  ),[seedLedger,seedFunding,ledger,funding,walletAddress]);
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
      const {getUserDepositWithdrawalHistory,getUserFunding}=await import("../../lib/hyperliquid");
      if(serial.current!==requestId)return;
      const result=await fetchHyperliquidActivityWindow(
        (s,e)=>getUserDepositWithdrawalHistory(walletAddress as `0x${string}`,s,e),
        (s,e)=>getUserFunding(walletAddress as `0x${string}`,{startTimeMs:s,endTimeMs:e}),
        start,end
      );
      if(serial.current!==requestId)return;
      setLedger(old=>reset?result.nonFunding:[...old,...result.nonFunding]);
      setFunding(old=>reset?result.funding:[...old,...result.funding]);
      setPartial(v=>reset?result.truncated:v||result.truncated);
      const issues=[result.ledgerError&&"Deposits/transfers: "+result.ledgerError,
        result.fundingError&&"Funding: "+result.fundingError].filter(Boolean);
      setError(issues.join(" · "));
      // Never advance into older ranges if both endpoints failed.
      if(!result.ledgerError && !result.fundingError){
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
    setLedger([]);setFunding([]);setNextOlderEnd(null);setPartial(false);setError("");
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
          <p className="text-[10px] text-brand-muted">Hyperliquid · Deposits, withdrawals, transfers and funding</p>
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
        This period has more activity than the API read budget. Results may be partial; narrow the requested time range on Hyperliquid's explorer for an independent check.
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
        Ledger records are read from Hyperliquid; funding payments are separate from deposits.
        Historical availability depends on exchange API coverage and rate limits.
        A recorded exchange entry does not prove completion of a separate bridge transfer.
      </p>
    </>}
    {selected && !hidden && <TransactionDetail key={selected.id} row={selected} onClose={()=>setSelected(null)}/>}
  </section>;
}
